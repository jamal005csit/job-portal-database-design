# Reports (DQL) with Relational Algebra

Each report shows the SQL, its relational algebra, and the constructs it demonstrates.
Take screenshots of the Explorer UI output for the printed deliverable.

---

## Report 1 - Core System Metrics

**Constructs:** `UNION ALL`, aggregate functions (`COUNT`), static constants

**SQL:**
```sql
SELECT 'Registered Users' AS metric, COUNT(*) AS value FROM "User"
UNION ALL
SELECT 'Companies', COUNT(*) FROM Company
UNION ALL
SELECT 'Published Jobs', COUNT(*) FROM Job_Posting WHERE status = 'published'
UNION ALL
SELECT 'Applications', COUNT(*) FROM Application
UNION ALL
SELECT 'Interviews Scheduled', COUNT(*) FROM Interview WHERE status = 'scheduled'
UNION ALL
SELECT 'Offers Made', COUNT(*) FROM Offer;
```

**Relational Algebra:**

```
ρ(metric←'Registered Users', value←count) (F COUNT(user_id) (User))
∪
ρ(metric←'Companies', value←count) (F COUNT(company_id) (Company))
∪
ρ(metric←'Published Jobs', value←count) (F COUNT(job_id) (σ status='published' (Job_Posting)))
∪
ρ(metric←'Applications', value←count) (F COUNT(application_id) (Application))
∪
ρ(metric←'Interviews Scheduled', value←count) (F COUNT(interview_id) (σ status='scheduled' (Interview)))
∪
ρ(metric←'Offers Made', value←count) (F COUNT(offer_id) (Offer))
```

---

## Report 2 - Hiring Funnel by Job

**Constructs:** CTE (WITH), multiple `LEFT JOIN`, aggregate functions, scalar subquery, `CASE`

**SQL:**
```sql
WITH funnel AS (
  SELECT jp.job_id, jp.title, c.name AS company,
    (SELECT COUNT(*) FROM Job_View jv WHERE jv.job_id = jp.job_id) AS views,
    COUNT(DISTINCT app.application_id) AS applications,
    COUNT(DISTINCT intv.interview_id) AS interviews,
    COUNT(DISTINCT o.offer_id) AS offers
  FROM Job_Posting jp
  JOIN Company c ON c.company_id = jp.company_id
  LEFT JOIN Application app ON app.job_id = jp.job_id
  LEFT JOIN Interview intv ON intv.application_id = app.application_id
  LEFT JOIN Offer o ON o.application_id = app.application_id
  WHERE jp.status = 'published'
  GROUP BY jp.job_id, jp.title, c.name
)
SELECT *, ROUND(CASE WHEN applications=0 THEN 0 ELSE 100.0*offers/applications END,1) AS offer_pct
FROM funnel ORDER BY applications DESC;
```

**Relational Algebra:**

```
π title, company, views, applications, interviews, offers,
  ROUND(CASE WHEN applications=0 THEN 0 ELSE 100*offers/applications END, 1)
(
  ρ(funnel) (
    F COUNT(DISTINCT app.application_id), COUNT(DISTINCT intv.interview_id), COUNT(DISTINCT o.offer_id) (
      Job_Posting ⋈ Company ⋈ Application ⋈ Interview ⋈ Offer
    )
  )
)
```

---

## Report 3 - Most In-Demand Skills

**Constructs:** `INNER JOIN`, `LEFT JOIN`, multiple `COUNT(DISTINCT)`, `AVG`, `GROUP BY`, `ORDER BY`

**SQL:**
```sql
SELECT s.name AS skill,
  COUNT(DISTINCT js.job_id) AS job_postings,
  ROUND(AVG(js.min_proficiency), 1) AS avg_min_proficiency,
  COUNT(DISTINCT cs.candidate_id) AS candidates_with_skill
FROM Skill s
JOIN Job_Skill js ON js.skill_id = s.skill_id
LEFT JOIN Candidate_Skill cs ON cs.skill_id = s.skill_id
GROUP BY s.skill_id, s.name
ORDER BY job_postings DESC;
```

**Relational Algebra:**

```
π skill, job_postings, avg_min_proficiency, candidates_with_skill (
  τ job_postings↓ (
    F COUNT(DISTINCT js.job_id), AVG(js.min_proficiency), COUNT(DISTINCT cs.candidate_id)
      (Skill ⋈ Job_Skill ⟕ Candidate_Skill)
  )
)
```

---

## Report 4 - Average Salary by City

**Constructs:** Multiple sequential JOINs, `AVG`, `MIN`, `MAX`, `GROUP BY`, `ORDER BY`

**SQL:**
```sql
SELECT ci.name AS city, co.name AS country,
  COUNT(jp.job_id) AS jobs,
  ROUND(AVG((jp.salary_min + jp.salary_max) / 2.0), 0) AS avg_mid_salary,
  ROUND(MIN(jp.salary_min), 0) AS lowest,
  ROUND(MAX(jp.salary_max), 0) AS highest
FROM Job_Posting jp
JOIN Branch b ON b.branch_id = jp.branch_id
JOIN Address a ON a.address_id = b.address_id
JOIN City ci ON ci.city_id = a.city_id
JOIN Country co ON co.country_id = ci.country_id
WHERE jp.status = 'published' AND jp.salary_min IS NOT NULL
GROUP BY ci.name, co.name
ORDER BY avg_mid_salary DESC;
```

**Relational Algebra:**

```
π city, country, jobs, avg_mid_salary, lowest, highest (
  τ avg_mid_salary↓ (
    F COUNT(job_id), AVG((salary_min+salary_max)/2), MIN(salary_min), MAX(salary_max)
      (σ status='published' ∧ salary_min≠NULL
        (Job_Posting ⋈ Branch ⋈ Address ⋈ City ⋈ Country))
  )
)
```

---

## Report 5 - Applications by Status

**Constructs:** `GROUP BY`, `COUNT`, scalar subquery, percentage derivation

**SQL:**
```sql
SELECT ast.name AS status, ast.sort_order,
  COUNT(app.application_id) AS applications,
  ROUND(100.0 * COUNT(app.application_id) / (SELECT COUNT(*) FROM Application), 1) AS percent
FROM Application app
JOIN Application_Status ast ON ast.status_id = app.status_id
GROUP BY ast.name, ast.sort_order
ORDER BY ast.sort_order;
```

**Relational Algebra:**

```
π status, applications, percent (
  F COUNT(application_id), 100*COUNT(application_id)/N
    (Application ⋈ Application_Status)
)
-- where N = F COUNT(*) (Application)
```

---

## Report 6 - Applications Aging (Window Function)

**Constructs:** `DENSE_RANK()` window function, date arithmetic, subquery in SELECT

**SQL:**
```sql
SELECT app.application_id, jp.title,
  ca.first_name || ' ' || ca.last_name AS candidate,
  app.applied_at::date AS applied,
  CURRENT_DATE - app.applied_at::date AS days_aging,
  ast.name AS status,
  DENSE_RANK() OVER (ORDER BY CURRENT_DATE - app.applied_at::date DESC) AS age_rank
FROM Application app
JOIN Job_Posting jp ON jp.job_id = app.job_id
JOIN Candidate ca ON ca.candidate_id = app.candidate_id
JOIN Application_Status ast ON ast.status_id = app.status_id
WHERE ast.name NOT IN ('Hired', 'Rejected', 'Withdrawn')
ORDER BY days_aging DESC;
```

**Relational Algebra:**

```
π application_id, title, candidate, applied, days_aging, status, age_rank (
  W DENSE_RANK() OVER (ORDER BY (CURRENT_DATE - applied_at) DESC) AS age_rank (
    σ status ∉ {Hired, Rejected, Withdrawn}
      (Application ⋈ Job_Posting ⋈ Candidate ⋈ Application_Status)
  )
)
```

---

## Report 7 - Application Source Effectiveness

**Constructs:** `LEFT JOIN`, `COUNT`, `COUNT(DISTINCT)`, conditional aggregation with `CASE`

**SQL:**
```sql
SELECT src.name AS source,
  COUNT(app.application_id) AS applications,
  COUNT(DISTINCT app.candidate_id) AS unique_candidates,
  COUNT(DISTINCT CASE WHEN ast.name IN ('Interview','Offer','Hired')
    THEN app.application_id END) AS advanced_pipeline
FROM Application_Source src
LEFT JOIN Application app ON app.source_id = src.source_id
LEFT JOIN Application_Status ast ON ast.status_id = app.status_id
GROUP BY src.name
ORDER BY applications DESC;
```

**Relational Algebra:**

```
π source, applications, unique_candidates, advanced_pipeline (
  τ applications↓ (
    F COUNT(app.application_id),
      COUNT(DISTINCT app.candidate_id),
      COUNT(DISTINCT σ status∈{'Interview','Offer','Hired'}(app.application_id))
      (Application_Source ⟕ Application ⟕ Application_Status)
  )
)
```

---

## Report 8 - Candidate–Job Skill Match (NOT EXISTS anti-join)

**Constructs:** Correlated subquery with `NOT EXISTS`, nested subqueries

**SQL:**
```sql
SELECT jp.title, jp.job_id,
  COUNT(DISTINCT js.skill_id) AS required_skills,
  (SELECT COUNT(DISTINCT ca.candidate_id)
   FROM Candidate ca
   WHERE NOT EXISTS (
     SELECT 1 FROM Job_Skill js2
     WHERE js2.job_id = jp.job_id AND js2.is_required = TRUE
       AND js2.skill_id NOT IN (
         SELECT cs2.skill_id FROM Candidate_Skill cs2
         WHERE cs2.candidate_id = ca.candidate_id
       )
   )) AS matching_candidates
FROM Job_Posting jp
LEFT JOIN Job_Skill js ON js.job_id = jp.job_id
WHERE jp.status = 'published'
GROUP BY jp.job_id, jp.title
ORDER BY matching_candidates DESC;
```

**Relational Algebra:**

```
For each job j: matching_candidates = |Candidate ∖ π candidate_id (
  σ is_required=TRUE (Job_Skill ⋈ (Candidate × Skill ∖ Candidate_Skill))
)|
```

---

## Report 9 - Company Engagement

**Constructs:** Multiple `LEFT JOIN` with aggregate functions

**SQL:**
```sql
SELECT c.name AS company,
  COUNT(DISTINCT cr.review_id) AS reviews,
  ROUND(AVG(cr.rating), 2) AS avg_rating,
  COUNT(DISTINCT fc.candidate_id) AS followers,
  COUNT(DISTINCT jp.job_id) AS active_jobs
FROM Company c
LEFT JOIN Company_Review cr ON cr.company_id = c.company_id
LEFT JOIN Follow_Company fc ON fc.company_id = c.company_id
LEFT JOIN Job_Posting jp ON jp.company_id = c.company_id AND jp.status = 'published'
GROUP BY c.company_id, c.name
ORDER BY active_jobs DESC;
```

**Relational Algebra:**

```
π company, reviews, avg_rating, followers, active_jobs (
  τ active_jobs↓ (
    F COUNT(DISTINCT review_id), AVG(rating), COUNT(DISTINCT fc.candidate_id), COUNT(DISTINCT job_id)
      (Company ⟕ Company_Review ⟕ Follow_Company ⟕ (σ status='published'(Job_Posting)))
  )
)
```

---

## Report 10 - Salary vs. Experience Level

**Constructs:** `JOIN`, aggregate functions, column arithmetic in `AVG`

**SQL:**
```sql
SELECT el.name AS experience_level,
  COUNT(jp.job_id) AS jobs,
  ROUND(AVG(jp.salary_min), 0) AS avg_min,
  ROUND(AVG(jp.salary_max), 0) AS avg_max,
  ROUND(AVG((jp.salary_min + jp.salary_max) / 2.0), 0) AS avg_midpoint
FROM Experience_Level el
JOIN Job_Posting jp ON jp.level_id = el.level_id
WHERE jp.salary_min IS NOT NULL AND jp.status = 'published'
GROUP BY el.level_id, el.name
ORDER BY el.level_id;
```

**Relational Algebra:**

```
π experience_level, jobs, avg_min, avg_max, avg_midpoint (
  F COUNT(job_id), AVG(salary_min), AVG(salary_max), AVG((salary_min+salary_max)/2)
    (σ salary_min≠NULL ∧ status='published'
      (Experience_Level ⋈ Job_Posting))
)
```

---

## Reports built in the application

The queries above are fixed. **Smart SQL Reports** builds further ones from approved parts in `server/report-builder.js` and shows the exact SQL with each result. They read the views in `db/duckdb/intelligence_views.sql`:

| Report | For | Source |
|---|---|---|
| Job demand, Advertised salaries | everyone | `v_job_facts` |
| Requested skills | everyone | `v_job_skill_facts`, `v_job_facts` |
| Hiring funnel, Source effectiveness, Time to hire, Pipeline aging | admin | `v_application_facts`, `v_job_facts` |
| Recruiter workload | admin | `v_job_funnel`, `v_job_facts` |
| Skill demand and supply | admin | `v_skill_demand_supply` |
| Company engagement | admin | `v_company_activity` |

Reports 4 and 10 average salaries across currencies, so their amounts are not comparable when a group contains more than one currency. The application's own salary report and the playground query "Advertised Salary by Currency" keep currencies apart.
