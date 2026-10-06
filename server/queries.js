// Predefined queries live here only. The client sends an id, never SQL.
// Assumed schema: customers, orders, order_items, products, categories — adjust to yours.
// Every query takes $1 as its row limit.

const rows = (keys, data) => data.map(r => Object.fromEntries(keys.map((k, i) => [k, r[i]])));

export const QUERIES = [
  { id: 'overview', title: 'Overview', description: 'Core metrics across the dataset',
    sql: `SELECT 'Customers' AS metric, COUNT(*) AS value FROM customers
UNION ALL SELECT 'Orders', COUNT(*) FROM orders
UNION ALL SELECT 'Products', COUNT(*) FROM products
UNION ALL SELECT 'Revenue', ROUND(SUM(total), 2) FROM orders
LIMIT $1;`,
    mock: rows(['metric', 'value'], [['Customers', 12480], ['Orders', 48213], ['Products', 1264], ['Revenue', 3918450.75]]) },

  { id: 'top-records', title: 'Top Records', description: 'Largest orders on record',
    sql: `SELECT o.id, c.name AS customer, o.total, o.created_at::date AS date
FROM orders o
JOIN customers c ON c.id = o.customer_id
ORDER BY o.total DESC
LIMIT $1;`,
    mock: rows(['id', 'customer', 'total', 'date'], [
      ['A-10482', 'Nadia Farouk', 18420, '2026-09-02'], ['A-10311', 'Hiro Tanaka', 16975.5, '2026-08-19'],
      ['A-09977', 'Layla Mansour', 15310, '2026-07-30'], ['A-10090', 'Omar Saleh', 14880.25, '2026-08-04'],
      ['A-10555', 'Mei Lin', 13990, '2026-09-11']]) },

  { id: 'customer-analysis', title: 'Customer Analysis', description: 'Distribution and activity by customer',
    sql: `SELECT c.country, COUNT(DISTINCT c.id) AS customers,
       COUNT(o.id) AS orders,
       ROUND(AVG(o.total), 2) AS avg_order
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
GROUP BY c.country
ORDER BY customers DESC
LIMIT $1;`,
    mock: rows(['country', 'customers', 'orders', 'avg_order'], [
      ['Egypt', 3120, 11840, 284.1], ['Saudi Arabia', 2410, 9320, 342.75], ['UAE', 1980, 8110, 371.2],
      ['Japan', 1450, 5230, 298.6], ['Germany', 990, 3410, 310.9]]) },

  { id: 'revenue-analysis', title: 'Revenue Analysis', description: 'Explore revenue by category',
    sql: `SELECT cat.name AS category,
       ROUND(SUM(oi.quantity * oi.unit_price), 2) AS revenue,
       COUNT(DISTINCT oi.order_id) AS orders
FROM order_items oi
JOIN products p ON p.id = oi.product_id
JOIN categories cat ON cat.id = p.category_id
GROUP BY cat.name
ORDER BY revenue DESC
LIMIT $1;`,
    mock: rows(['category', 'revenue', 'orders'], [
      ['Electronics', 1204300.5, 9120], ['Home', 802110, 7420], ['Apparel', 611940.25, 8830],
      ['Books', 298400, 5210], ['Outdoor', 241775.75, 2980]]) },

  { id: 'product-performance', title: 'Product Performance', description: 'Identify the highest-performing products',
    sql: `SELECT p.name AS product, SUM(oi.quantity) AS units,
       ROUND(SUM(oi.quantity * oi.unit_price), 2) AS revenue
FROM order_items oi
JOIN products p ON p.id = oi.product_id
GROUP BY p.name
ORDER BY revenue DESC
LIMIT $1;`,
    mock: rows(['product', 'units', 'revenue'], [
      ['Atlas Laptop 14"', 1840, 2208000], ['Halo Headphones', 6120, 918000], ['Linen Duvet Set', 5210, 468900],
      ['Trail Pack 40L', 3380, 371800], ['Desk Lamp Pro', 7420, 296800]]) },

  { id: 'geographic-analysis', title: 'Geographic Analysis', description: 'Orders and revenue by city',
    sql: `SELECT c.city, c.country, COUNT(o.id) AS orders,
       ROUND(SUM(o.total), 2) AS revenue
FROM orders o
JOIN customers c ON c.id = o.customer_id
GROUP BY c.city, c.country
ORDER BY revenue DESC
LIMIT $1;`,
    mock: rows(['city', 'country', 'orders', 'revenue'], [
      ['Riyadh', 'Saudi Arabia', 3890, 1311200], ['Dubai', 'UAE', 3410, 1198450.25],
      ['Alexandria', 'Egypt', 4120, 1020300.5], ['Tokyo', 'Japan', 2760, 812900], ['Cairo', 'Egypt', 2690, 704110.75]]) },

  { id: 'recent-activity', title: 'Recent Activity', description: 'Latest orders from the past seven days',
    sql: `SELECT o.id, c.name AS customer, o.status, o.total, o.created_at
FROM orders o
JOIN customers c ON c.id = o.customer_id
WHERE o.created_at >= NOW() - INTERVAL '7 days'
ORDER BY o.created_at DESC
LIMIT $1;`,
    mock: rows(['id', 'customer', 'status', 'total', 'created_at'], [
      ['A-10601', 'Youssef Adel', 'shipped', 420, '2026-10-06 09:41'], ['A-10600', 'Aiko Sato', 'paid', 1180.5, '2026-10-06 08:12'],
      ['A-10599', 'Salma Hany', 'paid', 96, '2026-10-05 22:03'], ['A-10598', 'Karim Nabil', 'pending', 640.25, '2026-10-05 17:30'],
      ['A-10597', 'Lena Vogt', 'shipped', 305, '2026-10-05 11:09']]) },
];

export const byId = id => QUERIES.find(q => q.id === id);
export const catalog = () => QUERIES.map(({ id, title, description, sql }) => ({ id, title, description, sql }));
