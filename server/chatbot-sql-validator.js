// Checks SQL written by the LLM and rewrites it so it can only reach permitted data.
//
// 1. The SQL is parsed with PostgreSQL's own grammar (libpg-query). Only known-safe
//    syntax, functions and types pass; everything else is refused.
// 2. Every table name is then shadowed by a CTE holding only the permitted columns:
//
//      WITH "User" AS (SELECT "user_id", "status" FROM public."User")
//      SELECT * FROM ( …LLM query… ) AS q LIMIT 25
//
//    Inside that query "User" no longer has a phone column, so SELECT *, aliases,
//    joins, sub-queries and WHERE conditions cannot reach it. PostgreSQL enforces
//    this, not pattern matching.
import { loadModule, parseSync } from 'libpg-query';

await loadModule();

/** The SQL is wrong but harmless: the LLM may try again. */
export class InvalidSqlError extends Error {}
/** The SQL asks for something this role may not have: refuse, no retry. */
export class RestrictedDataError extends Error {}

const MAX_SQL = 6000;
const words = s => new Set(s.trim().split(/\s+/));

const NODES = words(`SelectStmt ResTarget ColumnRef A_Star A_Const String Integer Float Boolean List
  A_Expr BoolExpr NullTest BooleanTest CaseExpr CaseWhen CoalesceExpr MinMaxExpr SubLink
  FuncCall NamedArgExpr TypeCast TypeName SQLValueFunction A_ArrayExpr A_Indirection A_Indices
  SortBy WindowDef GroupingSet GroupingFunc
  RangeVar RangeSubselect RangeFunction JoinExpr CommonTableExpr`);

export const FUNCTIONS = words(`count sum avg min max stddev stddev_pop stddev_samp variance var_pop var_samp corr
  percentile_cont percentile_disc mode string_agg array_agg bool_and bool_or every
  round ceil ceiling floor abs mod power sqrt trunc sign
  lower upper initcap btrim ltrim rtrim length char_length character_length substring substr left right
  concat concat_ws replace split_part position strpos like_escape
  to_char to_date to_number to_timestamp date_trunc date_part extract age now make_date make_interval
  justify_days justify_hours justify_interval timezone overlaps generate_series
  row_number rank dense_rank percent_rank cume_dist ntile lag lead first_value last_value nth_value
  array_length cardinality unnest`);

const TYPES = words(`int2 int4 int8 numeric float4 float8 text varchar bpchar bool
  date time timetz timestamp timestamptz interval`);

const DATE_VALUES = /^SVFOP_(CURRENT_DATE|CURRENT_TIME|CURRENT_TIMESTAMP|LOCALTIME|LOCALTIMESTAMP)(_N)?$/;

/** The SQL text inside an LLM reply. */
export function extractSql(reply) {
  const fenced = reply.match(/```(?:sql)?\s*([\s\S]*?)```/i);
  const text = (fenced ? fenced[1] : reply).trim();
  const start = text.search(/\b(with|select)\b/i);
  if (start === -1) throw new InvalidSqlError('No SELECT found in reply');
  return text.slice(start).replace(/[;\s]+$/, '');
}

const strings = list => (list || []).map(n => n.String?.sval);

// "pg_catalog" is how the parser spells built-ins such as EXTRACT; any other schema is refused.
function builtinName(list, allowed, kind) {
  const parts = strings(list);
  const name = parts.at(-1);
  if (parts.length > 2 || (parts.length === 2 && parts[0] !== 'pg_catalog') || !allowed.has(name))
    throw new InvalidSqlError(`${kind} ${parts.join('.')} is not allowed`);
}

/** Collects the names used in the query; throws on any syntax that is not allowed. */
function inspect(tree) {
  const found = { relations: new Set(), ctes: new Set(), columns: new Set(), aliases: new Set() };

  const walk = value => {
    if (Array.isArray(value)) return value.forEach(walk);
    if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
      if (/^[A-Z]/.test(key)) {
        if (!NODES.has(key)) throw new InvalidSqlError(`${key} is not allowed; write one plain SELECT`);
        if (key === 'RangeVar') {
          if (child.schemaname === 'public') throw new InvalidSqlError('Do not prefix tables with a schema');
          if (child.schemaname || child.catalogname) throw new RestrictedDataError(`schema ${child.schemaname}`);
          found.relations.add(child.relname);
        }
        if (key === 'CommonTableExpr') found.ctes.add(child.ctename);
        if (key === 'ColumnRef') found.columns.add(strings(child.fields).at(-1));
        if (key === 'ResTarget' && child.name) found.aliases.add(child.name);
        if (key === 'FuncCall') builtinName(child.funcname, FUNCTIONS, 'Function');
        if (key === 'TypeName') builtinName(child.names, TYPES, 'Type');
        if (key === 'SQLValueFunction' && !DATE_VALUES.test(child.op))
          throw new InvalidSqlError('Session functions are not allowed; the users table is "User" in double quotes');
      }
      if (key === 'intoClause') throw new InvalidSqlError('SELECT INTO is not allowed');
      if (key === 'typeName') builtinName(child.names, TYPES, 'Type');
      if (key === 'aliascolnames' || key === 'colnames') strings(child).forEach(n => found.aliases.add(n));
      walk(child);
    }
  };
  walk(tree);
  return found;
}

const quote = name => `"${name.replace(/"/g, '""')}"`;

/**
 * Validates LLM SQL for one role. Returns the guarded statement to run and the tables it uses.
 * `access` comes from buildAccess() in chatbot-data-policy.js.
 */
export function guardSql(sql, access, limit = 25) {
  if (sql.length > MAX_SQL) throw new InvalidSqlError('The query is too long');
  let tree;
  try { tree = parseSync(sql); } catch (e) { throw new InvalidSqlError(e.message); }
  if (tree.stmts?.length !== 1) throw new InvalidSqlError('Exactly one statement is allowed');
  if (!tree.stmts[0].stmt.SelectStmt) throw new InvalidSqlError('Only SELECT is allowed');

  const { relations, ctes, columns, aliases } = inspect(tree.stmts[0].stmt);

  const shadows = [], tables = [];
  for (const name of new Set([...relations, ...ctes])) {
    const visible = access.tables.get(name);
    if (visible) {
      if (relations.has(name)) tables.push(name);
      shadows.push(`${quote(name)} AS NOT MATERIALIZED (SELECT ${visible.map(quote).join(', ')} FROM public.${quote(name)})`);
    } else if (ctes.has(name)) {
      // The query defines this name itself. Outside the scope of that definition the name would
      // fall through to a real table (WITH admin AS … elsewhere: FROM admin), so block that path.
      shadows.push(`${quote(name)} AS (SELECT WHERE false)`);
    } else if (access.restrictedTables.has(name) || /^(pg_|information_schema)/.test(name)) {
      throw new RestrictedDataError(`table ${name}`);
    } else {
      throw new InvalidSqlError(`Table ${name} does not exist`);
    }
  }

  // The shadowing above already makes these unreachable. Checking here gives a clear
  // refusal instead of a "column does not exist" error.
  for (const c of columns)
    if (access.restrictedColumns.has(c) && !aliases.has(c)) throw new RestrictedDataError(`column ${c}`);

  const prefix = shadows.length ? `WITH ${shadows.join(',\n')}\n` : '';
  return { text: `${prefix}SELECT * FROM (\n${sql}\n) AS q LIMIT ${Math.min(limit, 25)}`, tables };
}
