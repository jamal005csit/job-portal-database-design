-- ============================================================================
-- Job Portal & Recruitment System — Seed data (demo dataset)
-- Run after schema.sql:
--     psql -d job_portal -f db/seed.sql
-- ============================================================================

-- ── Lookup tables ─────────────────────────────────────────────────────────

INSERT INTO Country (country_id, name, iso_code, phone_code) VALUES
  (1, 'Egypt',        'EG', '+20'),
  (2, 'Saudi Arabia', 'SA', '+966'),
  (3, 'United Arab Emirates', 'AE', '+971'),
  (4, 'United Kingdom', 'GB', '+44'),
  (5, 'Germany',      'DE', '+49'),
  (6, 'India',        'IN', '+91');

INSERT INTO City (city_id, country_id, name) VALUES
  (1, 1, 'Cairo'), (2, 1, 'Alexandria'), (3, 1, 'Giza'),
  (4, 2, 'Riyadh'), (5, 2, 'Jeddah'),
  (6, 3, 'Dubai'),  (7, 3, 'Abu Dhabi'),
  (8, 4, 'London'),
  (9, 5, 'Berlin'),
  (10,6, 'Bangalore');

INSERT INTO Address (address_id, city_id, street, postal_code) VALUES
  (1, 1, '15 El Tahrir St',  '11511'),
  (2, 2, '42 Corniche Rd',   '21500'),
  (3, 6, '101 Sheikh Zayed', '00000'),
  (4, 4, '88 Olaya St',      '12221'),
  (5, 1, '3 Smart Village',  '12577');

INSERT INTO Currency (currency_id, code, symbol, name) VALUES
  (1, 'EGP', '£',  'Egyptian Pound'),
  (2, 'SAR', '﷼',  'Saudi Riyal'),
  (3, 'AED', 'د.إ','UAE Dirham'),
  (4, 'USD', '$',  'US Dollar'),
  (5, 'EUR', '€',  'Euro');

INSERT INTO Language (language_id, name, iso_code) VALUES
  (1, 'Arabic',  'ar'), (2, 'English', 'en'),
  (3, 'French',  'fr'), (4, 'German',  'de'), (5, 'Hindi', 'hi');

INSERT INTO Industry (industry_id, name, parent_industry_id) VALUES
  (1, 'Information Technology', NULL),
  (2, 'Finance & Banking',      NULL),
  (3, 'Healthcare',             NULL),
  (4, 'Construction',           NULL),
  (5, 'Software Development',    1),
  (6, 'Data Science & AI',       1),
  (7, 'Cybersecurity',           1);

INSERT INTO Employment_Type (type_id, name) VALUES
  (1, 'Full-time'), (2, 'Part-time'), (3, 'Contract'), (4, 'Internship'), (5, 'Remote');

INSERT INTO Experience_Level (level_id, name, min_years, max_years) VALUES
  (1, 'Entry',      0, 2),
  (2, 'Mid-Level',  2, 5),
  (3, 'Senior',     5, 10),
  (4, 'Lead',       8, NULL),
  (5, 'Executive', 10, NULL);

INSERT INTO Degree_Level (degree_level_id, name) VALUES
  (1, 'High School'), (2, 'Associate'), (3, 'Bachelor''s'),
  (4, 'Master''s'),   (5, 'PhD'),       (6, 'MBA');

INSERT INTO Certification (certification_id, name, issuing_organization) VALUES
  (1, 'AWS Solutions Architect',       'Amazon'),
  (2, 'PMP',                           'PMI'),
  (3, 'CISSP',                         'ISC2'),
  (4, 'Google Data Analytics',         'Google'),
  (5, 'CPA',                           'AICPA');

INSERT INTO Benefit (benefit_id, name, description) VALUES
  (1, 'Health Insurance',  'Comprehensive medical coverage'),
  (2, 'Remote Work',       'Work from anywhere'),
  (3, 'Gym Membership',    'Free gym access'),
  (4, 'Stock Options',     'Equity as part of compensation'),
  (5, 'Annual Bonus',      'Performance-based yearly bonus');

INSERT INTO Tag (tag_id, name) VALUES
  (1, 'Urgent'), (2, 'Featured'), (3, 'Remote-First'),
  (4, 'Startup'), (5, 'Enterprise');

INSERT INTO Job_Category (category_id, name, parent_category_id) VALUES
  (1, 'Engineering', NULL),
  (2, 'Marketing',   NULL),
  (3, 'Sales',       NULL),
  (4, 'Design',      NULL),
  (5, 'Backend',      1),
  (6, 'Frontend',     1),
  (7, 'Full-Stack',   1),
  (8, 'DevOps',       1),
  (9, 'Data',         1);

-- ── Application pipeline lookup ───────────────────────────────────────────

INSERT INTO Application_Status (status_id, name, sort_order) VALUES
  (1, 'Applied',      1),
  (2, 'Screening',    2),
  (3, 'Interview',    3),
  (4, 'Assessment',   4),
  (5, 'Offer',        5),
  (6, 'Hired',        6),
  (7, 'Rejected',     7),
  (8, 'Withdrawn',    8);

INSERT INTO Application_Source (source_id, name) VALUES
  (1, 'Website'), (2, 'LinkedIn'), (3, 'Referral'),
  (4, 'Indeed'),  (5, 'Career Fair');

INSERT INTO Interview_Round (round_id, name, round_order) VALUES
  (1, 'HR Screening',   1),
  (2, 'Technical',      2),
  (3, 'Managerial',     3),
  (4, 'Final',          4);

-- ── Roles & permissions ───────────────────────────────────────────────────

INSERT INTO Role (role_id, name, description, parent_role_id) VALUES
  (1, 'Super Admin', 'Full system access', NULL),
  (2, 'Admin',       'Platform admin',     1),
  (3, 'Candidate',   'Job seeker',        NULL),
  (4, 'Recruiter',   'Company recruiter', NULL);

INSERT INTO Permission (permission_id, name, description) VALUES
  (1, 'manage_users',        'Create/edit/deactivate users'),
  (2, 'post_job',            'Create and manage job postings'),
  (3, 'apply_job',           'Submit job applications'),
  (4, 'view_applications',   'View candidate applications'),
  (5, 'manage_billing',      'Handle subscriptions and payments'),
  (6, 'view_analytics',      'Access reports and dashboards');

INSERT INTO Role_Permission (role_id, permission_id) VALUES
  (1,1),(1,2),(1,4),(1,5),(1,6),
  (2,2),(2,4),(2,6),
  (3,3),
  (4,2),(4,4);

-- ── Users ─────────────────────────────────────────────────────────────────

INSERT INTO "User" (user_id, email, password_hash, phone, status, role_id) VALUES
  (1,  'admin@jobportal.com',     '$2a$10$xxxxHASHxxxx',  '+201001234567', 'active', 2),
  (2,  'ahmed@email.com',         '$2a$10$xxxxHASHxxxx',  '+201001111111', 'active', 3),
  (3,  'sara@email.com',          '$2a$10$xxxxHASHxxxx',  '+201002222222', 'active', 3),
  (4,  'omar@email.com',          '$2a$10$xxxxHASHxxxx',  '+201003333333', 'active', 3),
  (5,  'layla@email.com',         '$2a$10$xxxxHASHxxxx',  '+201004444444', 'active', 3),
  (6,  'mohamed@email.com',       '$2a$10$xxxxHASHxxxx',  '+966555555555', 'active', 3),
  (7,  'recruiter1@techcorp.com', '$2a$10$xxxxHASHxxxx',  '+201005555555', 'active', 4),
  (8,  'recruiter2@buildit.com',  '$2a$10$xxxxHASHxxxx',  '+201006666666', 'active', 4),
  (9,  'recruiter3@healthplus.com','$2a$10$xxxxHASHxxxx', '+201007777777', 'active', 4),
  (10, 'superadmin@jobportal.com','$2a$10$xxxxHASHxxxx',  '+201008888888', 'active', 1);

INSERT INTO Admin (admin_id, department, access_level) VALUES
  (1, 'Platform Operations', 'senior'),
  (10, 'Executive', 'super');

-- ── Companies ─────────────────────────────────────────────────────────────

INSERT INTO Company (company_id, name, industry_id, size, website, founded_year) VALUES
  (1, 'TechCorp Egypt',     5, '201-1000', 'https://techcorp.eg',   2015),
  (2, 'BuildIT Construction',4, '51-200',   'https://buildit.com',   2010),
  (3, 'HealthPlus',         3, '1001-5000','https://healthplus.com', 2005),
  (4, 'DataViz Analytics',  6, '11-50',    'https://dataviz.io',    2020);

INSERT INTO Benefit (benefit_id, name, description) VALUES
  (6, 'Relocation Support', 'Relocation package for international hires'),
  (7, 'Learning Budget',    'Yearly budget for courses & conferences')
ON CONFLICT (benefit_id) DO NOTHING;

INSERT INTO Company_Benefit (company_id, benefit_id) VALUES
  (1,1),(1,2),(1,5),
  (2,1),(2,3),(2,6),
  (3,1),(3,5),(3,7),
  (4,1),(4,2),(4,4);

INSERT INTO Branch (branch_id, company_id, address_id, name, is_headquarters) VALUES
  (1, 1, 5, 'TechCorp HQ',    TRUE),
  (2, 2, 4, 'BuildIT Riyadh', TRUE),
  (3, 3, 3, 'HealthPlus UAE', TRUE),
  (4, 1, 2, 'TechCorp Alex',  FALSE);

INSERT INTO Department (department_id, company_id, name) VALUES
  (1, 1, 'Engineering'), (2, 1, 'Product'), (3, 1, 'HR'),
  (4, 2, 'Engineering'), (5, 2, 'Operations'),
  (6, 3, 'Medical R&D'), (7, 3, 'IT'),
  (8, 4, 'Data Science');

INSERT INTO Recruiter (recruiter_id, company_id, department_id, job_title) VALUES
  (7, 1, 3, 'Senior Talent Acquisition'),
  (8, 2, 5, 'HR Manager'),
  (9, 3, 7, 'Technical Recruiter');

-- ── Candidates ────────────────────────────────────────────────────────────

INSERT INTO Candidate (candidate_id, first_name, last_name, birth_date, gender, headline, summary, expected_salary, availability_date, address_id, nationality_id) VALUES
  (2, 'Ahmed',  'Hassan',  '1998-05-15', 'male',   'Backend Developer | Node.js & PostgreSQL',
   '3 years building scalable REST APIs. Passionate about clean architecture.',
    30000, '2026-01-01', 1, 1),
  (3, 'Sara',   'Khaled',  '2000-09-22', 'female', 'Full-Stack Developer | React & Python',
   'Full-stack engineer with an eye for UX and performance.',
    35000, '2026-02-01', 1, 1),
  (4, 'Omar',   'Saleh',   '1995-03-10', 'male',   'Data Scientist | ML & NLP',
   '5 years building ML pipelines for production systems.',
    50000, '2025-12-15', 3, 3),
  (5, 'Layla',  'Nour',    '1999-07-08', 'female', 'DevOps Engineer | AWS & Kubernetes',
   'Certified AWS architect. CI/CD, IaC, monitoring.',
    45000, '2026-03-01', 2, 1),
  (6, 'Mohamed','Al-Rasheed','1997-01-20','male',   'Cybersecurity Analyst | SOC & SIEM',
   '2 years in a 24×7 SOC. CEH certified.',
    40000, '2026-01-15', 4, 2);

INSERT INTO Skill_Category (category_id, name, parent_category_id) VALUES
  (1, 'Programming Languages', NULL),
  (2, 'Databases',             NULL),
  (3, 'Cloud & DevOps',        NULL),
  (4, 'AI & Data',             NULL),
  (5, 'Security',              NULL);

INSERT INTO Skill (skill_id, name, category_id) VALUES
  (1, 'JavaScript', 1), (2, 'TypeScript', 1), (3, 'Python', 1), (4, 'Java', 1),
  (5, 'PostgreSQL', 2), (6, 'MongoDB', 2),   (7, 'MySQL', 2),
  (8, 'React',      1), (9, 'Node.js', 1),
  (10, 'AWS',       3), (11, 'Docker', 3),   (12, 'Kubernetes', 3),
  (13, 'TensorFlow',4), (14, 'PyTorch', 4),  (15, 'SQL', 2),
  (16, 'Cybersecurity', 5), (17, 'SIEM', 5);

-- Candidate skills
INSERT INTO Candidate_Skill (candidate_id, skill_id, proficiency, years_of_experience) VALUES
  (2, 1, 'advanced',   3), (2, 9, 'expert',       3), (2, 5,'advanced',    2), (2, 15,'expert',      3),
  (3, 1, 'advanced',   3), (3, 8, 'advanced',     3), (3, 3,'intermediate',2), (3, 5,'intermediate', 2),
  (4, 3, 'expert',     5), (4,13,'advanced',      4), (4,14,'intermediate', 2), (4,15,'expert',      5),
  (5,10, 'expert',     4), (5,11,'expert',        4), (5,12,'advanced',     3), (5, 3,'intermediate', 2),
  (6,16, 'expert',     3), (6,17,'advanced',      2), (6, 3,'intermediate', 2);

INSERT INTO Candidate_Language (candidate_id, language_id, proficiency_level) VALUES
  (2,1,'native'), (2,2,'fluent'),
  (3,1,'native'), (3,2,'fluent'), (3,3,'conversational'),
  (4,2,'fluent'), (4,1,'conversational'),
  (5,1,'native'), (5,2,'fluent'), (5,4,'basic'),
  (6,1,'native'), (6,2,'fluent');

INSERT INTO Resume (resume_id, candidate_id, file_path, title, is_primary) VALUES
  (1, 2, '/resumes/2_backend.pdf', 'Ahmed Hassan CV', TRUE),
  (2, 3, '/resumes/3_fullstack.pdf','Sara Khaled CV', TRUE),
  (3, 4, '/resumes/4_ds.pdf',      'Omar Saleh CV',  TRUE),
  (4, 5, '/resumes/5_devops.pdf',  'Layla Nour CV',  TRUE),
  (5, 6, '/resumes/6_cyber.pdf',   'Mohamed Al-Rasheed CV', TRUE);

INSERT INTO Education (education_id, candidate_id, institution_id, degree_level_id, field_of_study, start_date, end_date, gpa) VALUES
  (1, 2, 1, 3, 'Computer Science',    '2016-09-01','2020-06-01', 3.4),
  (2, 3, 1, 3, 'Software Engineering','2017-09-01','2021-06-01', 3.7),
  (3, 4, 2, 4, 'Data Science',        '2018-09-01','2022-06-01', 3.9),
  (4, 5, 1, 3, 'Computer Engineering','2017-09-01','2021-06-01', 3.5),
  (5, 6, 3, 3, 'Information Systems', '2017-09-01','2021-06-01', 3.3);

INSERT INTO Institution (institution_id, name, city_id, type) VALUES
  (1, 'Cairo University',     1, 'university'),
  (2, 'Dubai Institute of Tech', 6, 'university'),
  (3, 'King Saud University', 4, 'university');

INSERT INTO Work_Experience (experience_id, candidate_id, company_name, job_title, start_date, end_date, description, is_current) VALUES
  (1, 2, 'NileSoft',    'Backend Developer',  '2022-01-01', NULL, 'Building REST APIs with Express & PostgreSQL', TRUE),
  (2, 3, 'WebGenix',    'Frontend Developer', '2021-06-01', '2023-12-01', 'React SPA for fintech clients', FALSE),
  (3, 3, 'CodeCraft',   'Full-Stack Engineer','2024-01-01', NULL, 'Next.js + Python microservices', TRUE),
  (4, 4, 'DataVault',   'ML Engineer',        '2020-01-01', '2022-12-01', 'Anomaly detection pipelines', FALSE),
  (5, 4, 'AI Labs',     'Senior Data Scientist','2023-01-01', NULL, 'LLM fine-tuning for Arabic NLP', TRUE),
  (6, 5, 'CloudOps ME', 'DevOps Engineer',    '2022-01-01', NULL, 'AWS infra for 50+ microservices', TRUE),
  (7, 6, 'CyberShield', 'SOC Analyst',        '2023-01-01', NULL, '24×7 security monitoring', TRUE);

-- ── Job Postings ──────────────────────────────────────────────────────────

INSERT INTO Job_Posting (job_id, company_id, recruiter_id, branch_id, category_id, type_id, level_id, currency_id, title, description, salary_min, salary_max, vacancies, posted_date, deadline, status) VALUES
  (1, 1, 7, 1, 5, 1, 2, 1, 'Backend Developer (Node.js)',
   'Build and maintain REST APIs. PostgreSQL experience required. Knowledge of Docker a plus.',
   25000, 40000, 2, '2026-10-01', '2026-11-30', 'published'),
  (2, 1, 7, 1, 6, 1, 2, 1, 'React Frontend Developer',
   'Develop responsive single-page applications. TypeScript experience preferred.',
   25000, 38000, 1, '2026-10-05', '2026-12-15', 'published'),
  (3, 1, 7, 1, 8, 1, 3, 1, 'DevOps Engineer',
   'Manage AWS infrastructure, CI/CD pipelines, and Kubernetes clusters.',
   40000, 60000, 1, '2026-10-10', '2026-12-31', 'published'),
  (4, 2, 8, 2, 5, 1, 2, 2, 'Software Engineer (Java)',
   'Develop enterprise construction management software.',
   120000, 180000, 2, '2026-10-01', '2026-12-01', 'published'),
  (5, 3, 9, 3, 9, 1, 3, 3, 'Senior Data Scientist',
   'Lead ML projects for healthcare predictive analytics. Python & TensorFlow required.',
   180000, 250000, 1, '2026-09-15', '2026-11-15', 'published'),
  (6, 4, NULL, NULL, 9, 2, 1, 4, 'Data Analyst Intern',
   'Six-month internship for fresh graduates. Strong SQL and basic Python required.',
   1000, 1500, 3, '2026-10-15', '2026-11-15', 'published'),
  (7, 1, 7, 1, 7, 5, 4, 4, 'Lead Full-Stack Engineer (Remote)',
   'Remote position. Lead a team of 5 engineers building our SaaS platform.',
   60000, 90000, 1, '2026-10-20', '2027-01-31', 'published'),
  (8, 4, NULL, NULL, 9, 5, 1, 4, 'Junior ML Engineer (Remote)',
   'Entry-level remote role working on computer vision models.',
   24000, 36000, 2, '2026-10-25', '2026-12-01', 'published'),
  (9, 2, 8, 2, 8, 3, 3, 2, 'Senior DevOps Consultant (Contract)',
   '6-month contract to modernize CI/CD. Kubernetes expertise essential.',
   300000, 400000, 1, '2026-11-01', '2026-11-30', 'draft');

INSERT INTO Job_Skill (job_id, skill_id, is_required, min_proficiency) VALUES
  (1, 9, TRUE, 4),  (1, 5, TRUE, 3),  (1, 11, FALSE, 2),
  (2, 8, TRUE, 4),  (2, 2, FALSE, 3),
  (3, 10, TRUE, 4), (3, 11, TRUE, 3), (3, 12, TRUE, 3),
  (4, 4, TRUE, 3),  (4, 5, FALSE, 2),
  (5, 3, TRUE, 4),  (5, 13, TRUE, 3), (5, 15, TRUE, 4),
  (6, 15, TRUE, 3), (6, 3, TRUE, 2),
  (7, 1, TRUE, 4),  (7, 8, TRUE, 4),  (7, 9, TRUE, 4), (7, 5, TRUE, 3),
  (8, 3, TRUE, 3),  (8, 14, FALSE, 2),
  (9, 11, TRUE, 4), (9, 12, TRUE, 4), (9, 10, TRUE, 4);

INSERT INTO Job_Benefit (job_id, benefit_id) VALUES
  (1,1),(1,2),(1,5),(2,1),(2,2),
  (3,1),(3,4),(4,1),(4,3),
  (5,1),(5,5),(5,7),(6,1),(6,7),
  (7,1),(7,2),(7,4);

INSERT INTO Job_Tag (job_id, tag_id) VALUES
  (1,2), (3,3), (5,5), (7,1), (7,3), (8,3), (9,1);

INSERT INTO Job_Question (question_id, job_id, question_text, question_type, is_required) VALUES
  (1, 1, 'How many years of Node.js experience do you have?', 'text', TRUE),
  (2, 1, 'Have you deployed to production?', 'yesno', TRUE),
  (3, 5, 'Describe your most impactful ML project.', 'textarea', TRUE),
  (4, 7, 'Are you comfortable leading a remote team?', 'yesno', TRUE);

-- ── Applications ──────────────────────────────────────────────────────────

INSERT INTO Application (application_id, job_id, candidate_id, resume_id, status_id, source_id, cover_letter, applied_at) VALUES
  (1, 1, 2, 1, 3, 1, 'I am excited about the Node.js role at TechCorp. I have 3 years experience building REST APIs with Express and PostgreSQL.', '2026-10-15 09:30:00'),
  (2, 2, 3, 2, 2, 1, 'React developer with 3 years of experience building fintech dashboards.', '2026-10-16 11:00:00'),
  (3, 3, 5, 4, 1, 2, 'Certified AWS architect with 4 years DevOps experience.', '2026-10-18 14:00:00'),
  (4, 5, 4, 3, 3, 2, 'Senior data scientist with 5 years building ML pipelines.', '2026-10-20 08:00:00'),
  (5, 1, 3, 2, 1, 1, 'I also know Node.js. Here is my application.', '2026-10-22 16:00:00'),
  (6, 4, 2, 1, 1, 3, 'Referred by Ahmed. Java backend experience.', '2026-10-23 10:00:00'),
  (7, 7, 5, 4, 2, 1, 'Remote team lead with DevOps background.', '2026-10-25 09:00:00'),
  (8, 8, 6, 5, 1, 1, 'Entry-level ML role — excited to learn.', '2026-10-28 12:00:00'),
  (9, 3, 6, 5, 7, 1, 'Applying for DevOps — background is cybersecurity.', '2026-10-30 15:00:00'),
  (10,5, 6, 5, 7, 2, 'DS role — cybersecurity background. Different focus.', '2026-11-01 10:00:00');

INSERT INTO Application_Status_History (history_id, application_id, status_id, changed_by, changed_at) VALUES
  (1,  1, 1, 2, '2026-10-15 09:30:00'),
  (2,  1, 2, 7, '2026-10-16 10:00:00'),
  (3,  1, 3, 7, '2026-10-20 14:00:00'),
  (4,  2, 1, 3, '2026-10-16 11:00:00'),
  (5,  2, 2, 7, '2026-10-18 09:00:00'),
  (6,  4, 1, 4, '2026-10-20 08:00:00'),
  (7,  4, 2, 9, '2026-10-22 10:00:00'),
  (8,  4, 3, 9, '2026-10-25 11:00:00'),
  (9,  9, 1, 6, '2026-10-30 15:00:00'),
  (10, 9, 7, 7, '2026-10-31 09:00:00'),
  (11,10, 1, 6, '2026-11-01 10:00:00'),
  (12,10, 7, 9, '2026-11-02 08:00:00');

INSERT INTO Recruiter_Note (note_id, application_id, recruiter_id, note_text) VALUES
  (1, 1, 7, 'Strong backend candidate. Moving to technical interview.'),
  (2, 2, 7, 'Good React portfolio. Schedule HR screening.');

INSERT INTO Rejection_Reason (reason_id, application_id, reason_text, rejected_by) VALUES
  (1, 9,  'Lacks DevOps experience — mostly cybersecurity. Not a fit.', 7),
  (2, 10, 'Cybersecurity background — not the data science profile needed.', 9);

INSERT INTO Interview (interview_id, application_id, round_id, scheduled_at, mode, status) VALUES
  (1, 1, 2, '2026-11-05 10:00:00', 'online', 'scheduled'),
  (2, 4, 2, '2026-11-08 14:00:00', 'online', 'scheduled'),
  (3, 2, 1, '2026-11-06 11:00:00', 'phone',  'scheduled');

INSERT INTO Interview_Panel (interview_id, recruiter_id, panel_role) VALUES
  (1, 7, 'member'), (1, 9, 'member'),
  (2, 9, 'chair'),  (2, 7, 'observer');

INSERT INTO Interview_Feedback (feedback_id, interview_id, recruiter_id, rating, comments, recommendation) VALUES
  (1, 1, 9, 4, 'Solid Node.js and PostgreSQL knowledge. Good system design thinking.', 'consider');

INSERT INTO Assessment_Template (assessment_id, company_id, created_by, assessment_title, description, duration_minutes, total_marks, passing_score) VALUES
  (1, 1, 7, 'Backend Coding Challenge', 'Node.js + PostgreSQL problem solving.', 60, 100, 70),
  (2, 3, 9, 'Data Science Assessment',   'ML concepts, statistics, and a mini coding exercise.', 90, 100, 65);

INSERT INTO Assessment_Question (question_id, assessment_id, question_text, question_type, difficulty_level, marks) VALUES
  (1, 1, 'Write a SQL query to find duplicate records.', 'coding', 'medium', 30),
  (2, 1, 'Explain the event loop in Node.js.', 'short_answer', 'medium', 20),
  (3, 2, 'What is the bias-variance tradeoff?', 'short_answer', 'medium', 25),
  (4, 2, 'Implement a function to compute precision & recall.', 'coding', 'hard', 35);

-- ── Billing ───────────────────────────────────────────────────────────────

INSERT INTO Subscription_Plan (plan_id, name, price, currency_id, duration_days, max_job_posts) VALUES
  (1, 'Starter',   299,   1, 30, 5),
  (2, 'Business',  999,   1, 30, 25),
  (3, 'Enterprise',2999,  1, 365, 100),
  (4, 'GCC Starter', 999, 2, 30, 5);

INSERT INTO Company_Subscription (subscription_id, company_id, plan_id, start_date, end_date, status) VALUES
  (1, 1, 2, '2026-10-01', '2026-10-31', 'active'),
  (2, 2, 1, '2026-10-01', '2026-10-31', 'active'),
  (3, 3, 3, '2026-01-01', '2026-12-31', 'active'),
  (4, 4, 1, '2026-11-01', '2026-11-30', 'active');

INSERT INTO Payment (payment_id, subscription_id, amount, method, transaction_ref) VALUES
  (1, 1, 999, 'Credit Card', 'TXN-EG-001'),
  (2, 2, 299, 'Bank Transfer', 'TXN-SA-002'),
  (3, 3, 2999, 'Credit Card', 'TXN-AE-003'),
  (4, 4, 299, 'PayPal', 'TXN-US-004');

INSERT INTO Invoice (invoice_id, payment_id, invoice_number, tax_amount) VALUES
  (1, 1, 'INV-2026-0001', 139.86),
  (2, 2, 'INV-2026-0002', 41.86),
  (3, 3, 'INV-2026-0003', 419.86),
  (4, 4, 'INV-2026-0004', 41.86);

-- ── Job views ─────────────────────────────────────────────────────────────

INSERT INTO Job_View (view_id, job_id, candidate_id, viewed_at) VALUES
  (1, 1, 2, '2026-10-14 10:00:00'),
  (2, 1, 3, '2026-10-15 08:00:00'),
  (3, 2, 3, '2026-10-15 09:00:00'),
  (4, 3, 5, '2026-10-17 11:00:00'),
  (5, 5, 4, '2026-10-19 13:00:00'),
  (6, 1, 5, '2026-10-20 09:00:00'),
  (7, 3, 6, '2026-10-25 16:00:00'),
  (8, 7, 5, '2026-10-24 10:00:00'),
  (9, 8, 6, '2026-10-27 14:00:00'),
  (10,4, 2, '2026-10-22 11:00:00');

-- ── Misc: job alerts, saved jobs, follows, referrals, notifications ─────

INSERT INTO Job_Alert (alert_id, candidate_id, keywords, category_id, city_id, frequency) VALUES
  (1, 2, 'Node.js OR PostgreSQL', 5, 1, 'weekly'),
  (2, 4, 'Data Scientist OR ML Engineer', 9, 6, 'daily');

INSERT INTO Saved_Job (candidate_id, job_id) VALUES (2, 4), (3, 1), (5, 7);

INSERT INTO Follow_Company (candidate_id, company_id) VALUES (2, 1), (3, 1), (4, 4), (5, 1);

INSERT INTO Referral (referral_id, referrer_id, referred_id, job_id, status) VALUES
  (1, 2, 3, 1, 'accepted');

INSERT INTO Notification (notification_id, user_id, type, message, is_read) VALUES
  (1, 2, 'interview', 'Your interview for Backend Developer has been scheduled.', FALSE),
  (2, 3, 'status',    'Your React Frontend application moved to Screening.', TRUE),
  (3, 5, 'rejection', 'Your DevOps Engineer application was not selected.', FALSE),
  (4, 6, 'rejection', 'Your Senior Data Scientist application was not selected.', FALSE);

INSERT INTO Login_History (log_id, user_id, ip_address, device, login_time) VALUES
  (1, 2, '41.30.0.1',     'Chrome / Windows', '2026-10-15 09:00:00'),
  (2, 3, '41.36.0.2',     'Safari / Mac',     '2026-10-16 10:30:00'),
  (3, 7, '10.0.1.25',     'Chrome / Windows', '2026-10-16 09:45:00');

-- ── Messages ──────────────────────────────────────────────────────────────

INSERT INTO Message (message_id, sender_id, receiver_id, application_id, body, sent_at) VALUES
  (1, 7, 2, 1, 'Hi Ahmed, we would like to schedule your technical interview. Are you available next week?', '2026-10-20 14:05:00'),
  (2, 2, 7, 1, 'Yes, I am available Monday through Wednesday. Looking forward to it!', '2026-10-20 15:30:00');

-- done
