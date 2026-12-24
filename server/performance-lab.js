// Database Performance Lab: real EXPLAIN ANALYZE plans for approved queries only.
//
// The browser sends an id and a row limit, never SQL. EXPLAIN ANALYZE *executes* the statement, so
// it runs in a read-only transaction with a timeout, and each statement is checked with
// PostgreSQL's own parser first (assertExplainable) in case a bad entry is ever added to a catalog.
import { parseSync } from 'libpg-query';
import { FUNCTIONS } from './chatbot-sql-validator.js';   // also loads the parser
import { ROLES } from './auth.js';
import { QUERIES } from './queries.js';
import { ADMIN_PANELS, adminParams } from './analytics.js';
import { REPORTS, buildReport } from './report-builder.js';
import { readOnly } from './db.js';
import { RequestError } from './filters.js';

const TIMEOUT_MS = 10_000, MAX_RUNS = 5, MAX_HISTORY = 60;

// ── What may be explained ──────────────────────────────────────────────────
const APPROVED_RELATIONS = new Set(`user country city address industry employment_type experience_level currency
  company branch company_review follow_company job_posting job_category job_skill job_view skill skill_category
  candidate candidate_skill application application_status application_source application_status_history
  interview offer employment_contract
  v_job_facts v_application_facts v_job_skill_facts v_job_funnel v_skill_demand_supply v_company_activity
  v_active_jobs v_hiring_funnel v_time_to_hire v_application_pipeline v_company_engagement`.trim().split(/\s+/));
const EXTRA_FUNCTIONS = new Set(['int4', 'date']);

/** Throws unless `sql` is one plain SELECT over approved tables, views and functions. */
export function assertExplainable(sql) {
  let tree;
  try { tree = parseSync(sql); } catch { throw new Error('Not valid SQL'); }
  if (tree.stmts?.length !== 1) throw new Error('Exactly one statement is allowed');
  if (!tree.stmts[0].stmt.SelectStmt) throw new Error('Only SELECT is allowed');
  const relations = new Set(), ctes = new Set();
  const walk = node => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== 'object') return;
    for (const [key, child] of Object.entries(node)) {
      if (/^(Insert|Update|Delete|Merge)Stmt$/.test(key)) throw new Error('Only SELECT is allowed');
      if (key === 'intoClause') throw new Error('SELECT INTO is not allowed');
      if (key === 'lockingClause') throw new Error('Row locks are not allowed');
      if (key === 'RangeVar') {
        if (child.schemaname || child.catalogname) throw new Error('Schema-qualified names are not allowed');
        relations.add(child.relname.toLowerCase());
      }
      if (key === 'CommonTableExpr') ctes.add(child.ctename.toLowerCase());
      if (key === 'FuncCall') {
        const name = child.funcname.map(n => n.String?.sval).filter(n => n !== 'pg_catalog').join('.');
        if (!FUNCTIONS.has(name) && !EXTRA_FUNCTIONS.has(name)) throw new Error(`Function ${name} is not allowed`);
      }
      walk(child);
    }
  };
  walk(tree.stmts[0].stmt);
  // A CTE must not hide a table it does not own: WITH pg_authid AS (…) … FROM pg_authid
  for (const c of ctes) if (/^(pg_|information_schema)/.test(c)) throw new Error('System catalogs are not allowed');
  for (const r of relations) if (!ctes.has(r) && !APPROVED_RELATIONS.has(r)) throw new Error(`Table ${r} is not approved`);
  return [...relations].filter(r => !ctes.has(r));
}

const strip = sql => sql.replace(/;\s*$/, '');
const viewQuery = (id, title, description, sql, extra = {}) => ({ id: `view-${id}`, group: 'Views', title, description, sql, params: l => [l], ...extra });
const defaultReport = id => {
  const r = REPORTS[id];
  return buildReport(ROLES.ADMIN, { report: id, metrics: Object.keys(r.metrics).slice(0, 4), dimension: Object.keys(r.dimensions)[0] });
};

/** Every statement the lab can run. `params(limit)` gives its bound values. */
export const LAB_QUERIES = [
  viewQuery('hiring-funnel', 'Hiring funnel: joined first, counted later', 'v_hiring_funnel joins views, applications, interviews and offers, then uses COUNT(DISTINCT …) to undo the multiplied rows.',
    'SELECT * FROM v_hiring_funnel LIMIT $1', { compareWith: 'view-job-funnel' }),
  viewQuery('job-funnel', 'Hiring funnel: counted first, joined later', 'v_job_funnel counts every child table on its own before joining, so rows never multiply.',
    'SELECT * FROM v_job_funnel LIMIT $1', { compareWith: 'view-hiring-funnel' }),
  viewQuery('company-activity', 'Company activity', 'v_company_activity, built on top of v_job_funnel.', 'SELECT * FROM v_company_activity LIMIT $1'),
  ...QUERIES.map(q => ({ id: `saved-${q.id}`, group: 'SQL Playground', title: q.title, description: q.description, sql: strip(q.sql), params: l => [l] })),
  ...Object.entries(ADMIN_PANELS).map(([id, sql]) => ({ id: `dashboard-${id}`, group: 'Dashboard', title: `Dashboard: ${id.replace(/[A-Z]/g, c => ` ${c.toLowerCase()}`)}`,
    description: 'As run by the dashboard without filters.', sql, params: () => adminParams({}), fixedLimit: true })),
  ...Object.keys(REPORTS).map(id => ({ id: `report-${id}`, group: 'Smart SQL Reports', title: `Report: ${REPORTS[id].title}`,
    description: 'As run by the report builder with its default choices.', get sql() { return defaultReport(id).sql; }, params: () => defaultReport(id).params, fixedLimit: true })),
];

export const labCatalog = () => LAB_QUERIES.map(({ id, group, title, description, sql, compareWith, fixedLimit }) =>
  ({ id, group, title, description, sql, compareWith: compareWith || null, fixedLimit: !!fixedLimit }));

// ── Reading a plan ─────────────────────────────────────────────────────────
const SMALL_TABLE_BLOCKS = 32;   // 32 x 8 kB = 256 kB
const fmt = n => n.toLocaleString('en-US');

/** Flattens EXPLAIN's JSON into rows for display. Row counts and times are totals over all loops. */
export function readPlan(json, tables = {}) {
  const nodes = [], notes = [], small = [];
  const add = (level, text) => { if (!notes.some(n => n.text === text)) notes.push({ level, text }); };
  const visit = (p, depth) => {
    const loops = p['Actual Loops'] ?? 0;
    const time = (p['Actual Total Time'] ?? 0) * loops;
    const children = (p.Plans || []).reduce((sum, c) => sum + (c['Actual Total Time'] ?? 0) * (c['Actual Loops'] ?? 0), 0);
    const node = {
      depth, type: p['Node Type'], joinType: p['Join Type'] || null, relation: p['Relation Name'] || null,
      index: p['Index Name'] || null, condition: p['Index Cond'] || p['Hash Cond'] || p['Merge Cond'] || p['Join Filter'] || null,
      filter: p.Filter || null, rowsRemoved: (p['Rows Removed by Filter'] ?? 0) * Math.max(loops, 1),
      estimatedRows: p['Plan Rows'], actualRows: Math.round(p['Actual Rows'] ?? 0), loops,
      totalMs: +time.toFixed(3), selfMs: +Math.max(0, time - children).toFixed(3),
      sharedHit: p['Shared Hit Blocks'] ?? 0, sharedRead: p['Shared Read Blocks'] ?? 0, estimatedCost: p['Total Cost'],
    };
    nodes.push(node);

    if (/Disk/.test(p['Sort Space Type'] || '') || (p['Temp Written Blocks'] ?? 0) > 0)
      add('warn', `${node.type} did not fit in memory and used temporary files.`);
    const t = node.type === 'Seq Scan' && loops ? tables[node.relation] : null;
    if (t && loops > 5 && t.blocks * loops > 100)
      add('warn', `${node.relation} was read from start to end ${loops} times. An index on the column being matched could help; measure before keeping it.`);
    else if (t && t.blocks > SMALL_TABLE_BLOCKS && node.rowsRemoved > 10 * Math.max(node.actualRows, 1))
      add('warn', `The scan of ${node.relation} threw away ${fmt(node.rowsRemoved)} rows to keep ${fmt(node.actualRows)}. An index on the filtered column could help; measure before keeping it.`);
    else if (t && t.blocks <= SMALL_TABLE_BLOCKS) small.push(`${node.relation} (${t.blocks} page${t.blocks === 1 ? '' : 's'})`);
    for (const c of p.Plans || []) visit(c, depth + 1);
  };
  visit(json.Plan, 0);
  // Only "more rows than expected" counts: a node under a LIMIT stops early and always looks overestimated.
  const off = nodes.filter(n => n.loops && (n.relation || n.joinType) && n.actualRows >= 100)
    .map(n => ({ n, factor: n.actualRows / Math.max(n.estimatedRows, 1) })).sort((a, b) => b.factor - a.factor)[0];
  if (off?.factor >= 5) add('warn', `${off.n.type}${off.n.relation ? ` on ${off.n.relation}` : ''} returned ${fmt(off.n.actualRows)} rows, ${Math.round(off.factor)} times the planner's estimate of ${fmt(off.n.estimatedRows)}. `
    + (off.n.relation ? 'Running ANALYZE may improve the estimate.' : 'The planner assumes independent columns and cannot foresee how joins multiply rows.'));

  // Steps that ran once. Repeated steps (cached re-reads, lookups per row) are covered by the note above.
  const widest = Math.max(...nodes.filter(n => n.loops <= 1).map(n => n.actualRows)), widestScan = Math.max(0, ...nodes.filter(n => n.relation).map(n => n.actualRows));
  if (widest > 1000 && widest > 5 * widestScan)
    add('warn', `The largest step handled ${fmt(widest)} rows, but no table contributes more than ${fmt(widestScan)}. The joins multiplied them; counting each table before joining avoids that.`);
  if (small.length) add('info', `Reading these small tables completely is reasonable, an index would not read less: ${[...new Set(small)].join(', ')}.`);
  return {
    planningMs: json['Planning Time'], executionMs: json['Execution Time'], returnedRows: nodes[0].actualRows, largestStepRows: widest,
    // Buffers of the top node already include its children
    sharedHit: nodes[0].sharedHit, sharedRead: nodes[0].sharedRead, nodes, notes,
    indexesUsed: [...new Set(nodes.map(n => n.index).filter(Boolean))],
  };
}

// ── Running ────────────────────────────────────────────────────────────────
const history = [];
export const labHistory = () => history.slice().reverse();
const median = list => { const s = [...list].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

export async function explain({ id, limit = 25, runs = 3 } = {}) {
  const q = LAB_QUERIES.find(x => x.id === id);
  if (!q) throw new RequestError('Unknown query.', 404);
  if (!Number.isInteger(limit) || limit < 1 || limit > 1000) throw new RequestError('The row limit must be between 1 and 1000.');
  if (!Number.isInteger(runs) || runs < 1 || runs > MAX_RUNS) throw new RequestError(`Choose between 1 and ${MAX_RUNS} runs.`);
  assertExplainable(q.sql);

  const { plans, tables } = await readOnly(async query => {
    const plans = [];
    for (let i = 0; i < runs; i++)
      plans.push((await query(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${q.sql}`, q.params(limit))).rows[0]['QUERY PLAN'][0]);
    const { rows } = await query(`SELECT relname, (pg_relation_size(oid) / current_setting('block_size')::int)::int AS blocks FROM pg_class
      WHERE relnamespace = 'public'::regnamespace AND relkind = 'r'`);
    return { plans, tables: Object.fromEntries(rows.map(r => [r.relname, { blocks: r.blocks }])) };
  }, { timeoutMs: TIMEOUT_MS });

  const times = plans.map(p => p['Execution Time']);
  const plan = readPlan(plans[times.indexOf([...times].sort((a, b) => a - b)[times.length >> 1])], tables);
  const measured = { id: q.id, title: q.title, at: new Date().toISOString(), runs, limit: q.fixedLimit ? null : limit,
    medianMs: +median(times).toFixed(3), fastestMs: Math.min(...times), slowestMs: Math.max(...times),
    planningMs: plan.planningMs, largestStepRows: plan.largestStepRows, sharedHit: plan.sharedHit, sharedRead: plan.sharedRead };
  history.push(measured);
  if (history.length > MAX_HISTORY) history.shift();
  return { ...measured, sql: q.sql, plan, source: 'postgres' };
}

// ── Indexes ────────────────────────────────────────────────────────────────
/** Existing indexes with usage, redundant ones, and foreign keys nothing indexes. Suggestions only. */
export async function indexReport() {
  return readOnly(async query => {
    const indexes = (await query(`SELECT s.relname AS "table", s.indexrelname AS "index", s.idx_scan::int AS scans,
        pg_size_pretty(pg_relation_size(s.indexrelid)) AS size, i.indisunique AS "unique", x.indexdef AS definition
      FROM pg_stat_user_indexes s
      JOIN pg_index i ON i.indexrelid = s.indexrelid
      JOIN pg_indexes x ON x.schemaname = s.schemaname AND x.indexname = s.indexrelname
      WHERE s.schemaname = 'public' ORDER BY s.relname, s.indexrelname`)).rows;
    const redundant = (await query(`SELECT a.indexrelid::regclass::text AS "index", a.indrelid::regclass::text AS "table", b.indexrelid::regclass::text AS covered_by
      FROM pg_index a JOIN pg_index b ON b.indrelid = a.indrelid AND b.indexrelid <> a.indexrelid
      JOIN pg_class c ON c.oid = a.indrelid AND c.relnamespace = 'public'::regnamespace
      WHERE NOT a.indisunique AND a.indpred IS NULL AND b.indpred IS NULL AND a.indexprs IS NULL AND b.indexprs IS NULL
        AND (string_to_array(b.indkey::text, ' '))[1:a.indnatts] = string_to_array(a.indkey::text, ' ')
        AND (b.indisunique OR a.indnatts < b.indnatts)
      ORDER BY 2, 1`)).rows;
    const unindexed = (await query(`SELECT c.conrelid::regclass::text AS "table", a.attname AS "column", c.confrelid::regclass::text AS "references",
        t.n_live_tup::int AS rows
      FROM pg_constraint c
      JOIN pg_stat_user_tables t ON t.relid = c.conrelid
      JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
      WHERE c.contype = 'f' AND c.connamespace = 'public'::regnamespace AND cardinality(c.conkey) = 1
        AND NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indrelid = c.conrelid AND i.indkey[0] = c.conkey[1])
      ORDER BY t.n_live_tup DESC, 1, 2 LIMIT 15`)).rows
      .map(r => ({ ...r, suggestion: `CREATE INDEX IF NOT EXISTS idx_${r.table.replace(/\W/g, '').toLowerCase()}_${r.column} ON ${r.table} (${r.column});` }));
    return { source: 'postgres', indexes, redundant, unindexed };
  });
}
