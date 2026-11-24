# LLM SQL & Data Query Evaluation Benchmark

## Overview
This repository contains a set of **10 benchmark test questions** designed to evaluate Large Language Model (LLM) accuracy in querying and reasoning over a recruitment and HR management database. 

To prevent data leakage or overfitting to pre-existing templates, these questions are completely independent of the 10 embedded website queries found in `server/queries.js`. All ground-truth answers are verified against the current demo dataset located in `db/seed.sql`.

---

## Dataset & Schema Context
* **Source Data:** `db/seed.sql`
* **Excluded Queries:** `server/queries.js` (to ensure zero overlap with hardcoded application logic)
* **Domain:** Recruitment, Applicant Tracking System (ATS), User Management, and SaaS Subscriptions.

---

## Test Questions & Ground Truth

| # | Question | Expected Answer |
| :--- | :--- | :--- |
| **1** | How many applications were submitted in November 2026? | **109 applications** |
| **2** | Among submitted assessment attempts that have an evaluation result, what is the pass rate? | **11 passed out of 57 evaluated attempts = 19.3%** |
| **3** | What is the average interview feedback rating for each interview round? | **Managerial 3.52, HR Screening 3.45, Technical 3.20** |
| **4** | Which candidate has the highest expected salary, and what is it? | **Faisal Hassan — 90,767** |
| **5** | How many registered users have no login history? | **6 users** |
| **6** | How many payments were recorded in November 2026? | **4 payments** |
| **7** | For subscriptions with status `active`, how many are there per plan? | **Enterprise: 5, Annual Business: 3** |
| **8** | Which subscription plan allows the highest maximum number of job posts? | **Annual Business — 250 job posts** |
| **9** | How many published jobs have a deadline before 15 December 2026? | **31 published jobs** |
| **10** | Which candidate applied to the most distinct jobs and how many? | **Hana Khoury — 12 distinct jobs** |

---

## Usage Guidelines
1. **Database Setup:** Ensure your local or test database is freshly seeded using `db/seed.sql` before running evaluations.
2. **Prompting:** Pass the schema structure (without the answers or `server/queries.js` examples) to the target LLM and ask it to generate SQL queries or direct natural language answers.
3. **Verification:** Compare the model's final output against the **Expected Answer** column above. Note that rounding precision (e.g., `19.3%` or `3.52`) should be accounted for during automated grading.