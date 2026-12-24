// Filters shared by the dashboard, Market Insights and the report builder.
// Browser input is checked here and then only ever travels as a bound parameter ($1, $2 …).

/** The request itself is wrong. The message is safe to show. */
export class RequestError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
const isId = v => /^[1-9]\d{0,8}$/.test(v);

/** Filter key → column of v_job_facts. `from` / `to` apply to a date chosen by each query. */
export const FILTER_COLUMNS = Object.freeze({
  company: 'company_id', industry: 'industry_id', city: 'city_id',
  type: 'type_id', level: 'level_id', category: 'category_id',
});
export const FILTER_LABELS = Object.freeze({ from: 'From', to: 'To', company: 'Company', industry: 'Industry',
  city: 'City', type: 'Employment type', level: 'Experience level', category: 'Job category' });

/** Returns only the filters in `allowed`. Empty values mean "no filter"; anything unexpected is refused. */
export function parseFilters(input, allowed) {
  if (input === undefined || input === null) return {};
  if (typeof input !== 'object' || Array.isArray(input)) throw new RequestError('Filters must be an object.');
  const out = {};
  for (const [key, raw] of Object.entries(input)) {
    if (!allowed.includes(key)) throw new RequestError('One of the filters is not available here.');
    if (raw === '' || raw === null || raw === undefined) continue;
    if (typeof raw !== 'string' && typeof raw !== 'number') throw new RequestError(`${FILTER_LABELS[key]} is not valid.`);
    const value = String(raw);
    if (key === 'from' || key === 'to') {
      if (!isDate(value)) throw new RequestError(`${FILTER_LABELS[key]} must be a valid date (YYYY-MM-DD).`);
      out[key] = value;
    } else {
      if (!isId(value)) throw new RequestError(`${FILTER_LABELS[key]} is not valid.`);
      out[key] = Number(value);
    }
  }
  if (out.from && out.to && out.from > out.to) throw new RequestError('The start date must not be after the end date.');
  return out;
}

/** Smallest group shown to users, e.g. "jobs in this city". PUBLIC_MIN_GROUP_SIZE, never below 2. */
export function minGroupSize() {
  const n = Number(process.env.PUBLIC_MIN_GROUP_SIZE);
  return Number.isInteger(n) && n >= 2 && n <= 1000 ? n : 5;
}
