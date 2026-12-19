#!/usr/bin/env python3
"""
Realistic 3-month job-portal dataset (Egypt / Gulf / MENA) -> SQL seed file.

    python db/generate_data.py                      # writes db/seed_realistic.sql
    python db/generate_data.py --today 2026-12-02   # pin the "today" anchor

All platform activity (jobs, views, applications, interviews, offers, messages...)
falls in the last 90 days before the anchor date. Dates are generated in causal
order: job posted -> viewed -> applied -> screened -> interviewed -> offered ->
contract signed, so days-to-hire is never negative.
Salaries are MONTHLY, in the job's local currency. Candidate.expected_salary is
MONTHLY in USD (the column has no currency).
"""
import argparse, random, re, datetime as dt

ap = argparse.ArgumentParser()
ap.add_argument('--today', default=None, help='anchor date YYYY-MM-DD (default: today)')
ap.add_argument('--out', default='db/seed_realistic.sql')
ap.add_argument('--candidates', type=int, default=150)
args = ap.parse_args()

TODAY = dt.date.fromisoformat(args.today) if args.today else dt.date.today()
NOW = dt.datetime.combine(TODAY, dt.time(12, 0))
START = NOW - dt.timedelta(days=90)
R = random.Random(2026)
N_CAND = args.candidates


# ------------------------------------------------------------------ helpers
def pick(seq):
    return R.choice(seq)

def wpick(pairs):
    return R.choices([p[0] for p in pairs], [p[1] for p in pairs])[0]

def chance(p):
    return R.random() < p

def work_dt(day, lo=8, hi=18):
    return dt.datetime.combine(day, dt.time(R.randint(lo, hi), R.choice([0, 15, 30, 45])))

def rand_dt(a, b):
    if b <= a:
        return a
    return a + dt.timedelta(seconds=R.randint(0, int((b - a).total_seconds())))

def clean(s):
    return re.sub(r'[^a-z0-9]', '', s.lower())

OUT = []
SEQS = []

def q(v):
    if v is None:
        return 'NULL'
    if isinstance(v, bool):
        return 'TRUE' if v else 'FALSE'
    if isinstance(v, int):
        return str(v)
    if isinstance(v, float):
        return repr(round(v, 2))
    if isinstance(v, dt.datetime):
        return "'" + v.strftime('%Y-%m-%d %H:%M:%S') + "'"
    if isinstance(v, dt.date):
        return "'" + v.isoformat() + "'"
    return "'" + str(v).replace("'", "''") + "'"

def ins(table, cols, rows, serial=None, chunk=400):
    rows = list(rows)
    if not rows:
        return
    for i in range(0, len(rows), chunk):
        part = rows[i:i + chunk]
        body = ",\n".join("  (" + ", ".join(q(x) for x in r) + ")" for r in part)
        OUT.append(f"INSERT INTO {table} ({', '.join(cols)}) VALUES\n{body};\n")
    if serial:
        SEQS.append((table, serial))


# ------------------------------------------------------------ geography
COUNTRIES = [
    (1, 'Egypt', 'EG', '+20'), (2, 'Saudi Arabia', 'SA', '+966'),
    (3, 'United Arab Emirates', 'AE', '+971'), (4, 'Qatar', 'QA', '+974'),
    (5, 'Kuwait', 'KW', '+965'), (6, 'Oman', 'OM', '+968'),
    (7, 'Bahrain', 'BH', '+973'), (8, 'Jordan', 'JO', '+962'),
    (9, 'Morocco', 'MA', '+212'), (10, 'Lebanon', 'LB', '+961'),
    (11, 'Sudan', 'SD', '+249'), (12, 'Tunisia', 'TN', '+216'),
    (13, 'Pakistan', 'PK', '+92'), (14, 'India', 'IN', '+91'),
    (15, 'Syria', 'SY', '+963'),
]
CTRY = {c[0]: c[1] for c in COUNTRIES}

# country_id -> [(city, postal range or None, [streets])]
GEO = {
    1: [('Cairo', (11511, 11865), ['Road 9, Maadi', 'Abbas El Akkad St, Nasr City', 'El Korba, Heliopolis', '90th Street, New Cairo', '26th of July St, Zamalek', 'Smart Village, Km 28 Cairo-Alex Desert Rd']),
        ('Alexandria', (21500, 21615), ['Fawzy Moaz St, Smouha', 'Corniche Rd, San Stefano', 'Mostafa Kamel St, Sidi Gaber', 'Borg El Arab Industrial Zone']),
        ('Giza', (12511, 12655), ['Tahrir St, Dokki', 'Gamaet El Dowal St, Mohandessin', 'Central Axis, 6th of October', 'Arkan Plaza, Sheikh Zayed']),
        ('Port Said', (42511, 42525), ['El Gomhoreya St', 'El Salam District'])],
    2: [('Riyadh', (11411, 12999), ['Olaya St', 'King Fahd Rd', 'Takhassusi St', 'King Abdullah Financial District', 'Tahlia St']),
        ('Jeddah', (21411, 23999), ['Tahlia St', 'Palestine Rd', 'Corniche Rd', 'Al Rawdah District']),
        ('Dammam', (31411, 34999), ['King Saud St', 'Prince Mohammed Bin Fahd Rd', 'Al Faisaliyah District'])],
    3: [('Dubai', None, ['Sheikh Zayed Rd', 'Dubai Internet City', 'Bay Square, Business Bay', 'Dubai Marina Walk', 'Gate Avenue, DIFC', 'Al Khail Rd, Al Barsha']),
        ('Abu Dhabi', None, ['Al Maryah Island', 'Corniche Rd', 'Al Raha, Khalifa City', 'Masdar City']),
        ('Sharjah', None, ['Buhaira Corniche, Al Majaz', 'University City Rd', 'Al Khan St'])],
    4: [('Doha', None, ['Corniche St, West Bay', 'Lusail Boulevard', 'Hamad Bin Khalifa St, Al Sadd', 'Msheireb Downtown'])],
    5: [('Kuwait City', (10001, 15999), ['Al Shuhada St', 'Fahad Al-Salem St, Salhiya', 'Arabian Gulf St, Sharq'])],
    6: [('Muscat', (111, 133), ['Sultan Qaboos St, Al Khuwair', 'Way 3201, Qurum', 'Al Burj St, Ruwi'])],
    7: [('Manama', (301, 340), ['Road 2825, Seef District', 'Bahrain Financial Harbour', 'Diplomatic Area'])],
    8: [('Amman', (11118, 11195), ['Abdali Boulevard', 'Wasfi Al-Tal St', 'Mecca St', 'King Hussein Business Park'])],
    9: [('Casablanca', (20000, 20250), ["Boulevard d'Anfa", 'Casablanca Finance City', 'Technopark, Sidi Maarouf']),
        ('Rabat', (10000, 10170), ['Avenue Mohammed V', 'Technopolis, Sale'])],
}
CITIES = []            # (city_id, country_id, name)
CITY_BY_COUNTRY = {}   # country_id -> [city_id]
CITY_META = {}         # city_id -> (postal range, streets, name, country_id)
for cid, cities in GEO.items():
    for name, postal, streets in cities:
        city_id = len(CITIES) + 1
        CITIES.append((city_id, cid, name))
        CITY_BY_COUNTRY.setdefault(cid, []).append(city_id)
        CITY_META[city_id] = (postal, streets, name, cid)

ADDRESSES = []  # (address_id, city_id, street, postal)
def new_address(city_id):
    postal, streets, _, _ = CITY_META[city_id]
    aid = len(ADDRESSES) + 1
    street = f"{R.randint(1, 140)} {pick(streets)}" if chance(0.6) else pick(streets)
    ADDRESSES.append((aid, city_id, street, str(R.randint(*postal)) if postal else None))
    return aid

CURRENCIES = [
    (1, 'EGP', 'E£', 'Egyptian Pound'), (2, 'SAR', '﷼', 'Saudi Riyal'),
    (3, 'AED', 'د.إ', 'UAE Dirham'), (4, 'QAR', 'ر.ق', 'Qatari Riyal'),
    (5, 'KWD', 'د.ك', 'Kuwaiti Dinar'), (6, 'OMR', 'ر.ع.', 'Omani Rial'),
    (7, 'BHD', '.د.ب', 'Bahraini Dinar'), (8, 'JOD', 'د.ا', 'Jordanian Dinar'),
    (9, 'MAD', 'د.م.', 'Moroccan Dirham'), (10, 'USD', '$', 'US Dollar'),
]
CUR_OF_COUNTRY = {i: i for i in range(1, 10)}            # country id -> currency id
USD_PER = {1: 0.02, 2: 0.2667, 3: 0.2723, 4: 0.2747, 5: 3.25, 6: 2.6, 7: 2.65, 8: 1.41, 9: 0.107, 10: 1.0}
WAGE_FACTOR = {1: 0.17, 2: 0.95, 3: 1.05, 4: 1.05, 5: 1.0, 6: 0.85, 7: 0.85, 8: 0.45, 9: 0.35}
# monthly USD bands for a Gulf-level market, by experience level id
USD_BAND = {6: (600, 1000), 1: (1800, 2800), 2: (2800, 5000), 3: (5000, 8000), 4: (7500, 11000), 5: (11000, 18000)}

def nice(x):
    step = 1000 if x >= 20000 else 500 if x >= 5000 else 100 if x >= 1000 else 50
    return int(round(x / step) * step)

def salary_band(level_id, country_id, currency_id):
    lo, hi = USD_BAND[level_id]
    f = WAGE_FACTOR[country_id]
    mn_usd = (lo + R.random() * (hi - lo) * 0.45) * f
    mx_usd = min(hi * f, mn_usd * R.uniform(1.3, 1.55))
    k = USD_PER[currency_id]
    return nice(mn_usd / k), nice(mx_usd / k)

LANGUAGES = [(1, 'Arabic', 'ar'), (2, 'English', 'en'), (3, 'French', 'fr'), (4, 'Hindi', 'hi'), (5, 'Urdu', 'ur'), (6, 'German', 'de')]

INDUSTRIES = [
    (1, 'Information Technology', None), (2, 'Finance & Banking', None), (3, 'Healthcare', None),
    (4, 'Construction', None), (5, 'Design & Creative', None), (6, 'Software Development', 1),
    (7, 'Data Science & AI', 1), (8, 'Cybersecurity', 1), (9, 'Cloud Infrastructure', 1),
    (10, 'Telecommunications', None), (11, 'Retail & E-commerce', None), (12, 'Education', None),
    (13, 'Logistics & Supply Chain', None), (14, 'Energy & Utilities', None), (15, 'Legal Services', None),
    (16, 'Professional Services', None), (17, 'Pharmaceuticals', 3), (18, 'Medical Devices', 3),
]
EMP_TYPES = [(1, 'Full-time'), (2, 'Part-time'), (3, 'Contract'), (4, 'Internship'), (5, 'Remote'), (6, 'Freelance')]
LEVELS = [(1, 'Entry', 0, 2), (2, 'Mid-Level', 2, 5), (3, 'Senior', 5, 10), (4, 'Lead', 8, 15), (5, 'Executive', 10, None), (6, 'Intern', 0, 1)]
DEGREES = [(1, 'High School'), (2, 'Associate'), (3, "Bachelor's"), (4, "Master's"), (5, 'PhD'), (6, 'MBA'), (7, 'Diploma')]
CERTS = [
    (1, 'AWS Solutions Architect Associate', 'Amazon Web Services'), (2, 'Azure Data Engineer Associate (DP-203)', 'Microsoft'),
    (3, 'Databricks Certified Data Engineer Associate', 'Databricks'), (4, 'Google Professional Data Engineer', 'Google Cloud'),
    (5, 'Power BI Data Analyst (PL-300)', 'Microsoft'), (6, 'PMP', 'PMI'), (7, 'CISSP', 'ISC2'), (8, 'CEH', 'EC-Council'),
    (9, 'CCNA', 'Cisco'), (10, 'ITIL 4 Foundation', 'Axelos'), (11, 'CKA', 'CNCF'), (12, 'ACCA', 'ACCA Global'),
    (13, 'CMA', 'IMA'), (14, 'CFA Level I', 'CFA Institute'), (15, 'Professional Scrum Master I', 'Scrum.org'),
    (16, 'Health Authority Licence (DHA / SCFHS / MOH)', 'Health Regulator'),
]
BENEFITS = [
    (1, 'Health Insurance', 'Medical cover for the employee, often extended to family.'),
    (2, 'Annual Flight Ticket', 'Return flight to home country once a year.'),
    (3, 'Housing Allowance', 'Monthly or annual allowance towards accommodation.'),
    (4, 'Transportation Allowance', 'Monthly allowance for commuting.'),
    (5, 'End-of-Service Gratuity', 'Statutory end-of-service benefit.'),
    (6, 'Annual Bonus', 'Performance-linked yearly bonus.'),
    (7, 'Remote Work', 'Work from home on agreed days.'),
    (8, 'Learning Budget', 'Yearly budget for courses and certifications.'),
    (9, 'Flexible Hours', 'Flexible start and finish times.'),
    (10, 'Relocation Support', 'Assistance with moving and visa processing.'),
    (11, 'Life Insurance', 'Group life cover.'),
    (12, "Children's Education Allowance", 'Contribution to school fees.'),
    (13, 'Meal Allowance', 'Daily or monthly meal allowance.'),
    (14, 'Social Insurance', 'Social security contributions.'),
]
TAGS = [(1, 'Urgent'), (2, 'Featured'), (3, 'Remote-First'), (4, 'Startup'), (5, 'Enterprise'), (6, 'Immediate Start'),
        (7, 'Hybrid'), (8, 'New Grad'), (9, 'Competitive Salary'), (10, 'Fast-Growing'), (11, 'Visa Sponsored'), (12, 'Relocation Offered')]
ROLES = [(1, 'Super Admin', 'Unrestricted platform access', None), (2, 'Admin', 'Platform administration', 1),
         (3, 'Support Admin', 'Handles tickets and content moderation', 2), (4, 'Candidate', 'Job seeker account', None),
         (5, 'Recruiter', 'Company recruiter account', None), (6, 'Hiring Manager', 'Reviews applicants for a department', 5)]
PERMS = ['manage_users', 'manage_roles', 'post_job', 'edit_job', 'apply_job', 'view_applications', 'shortlist_candidates',
         'schedule_interview', 'manage_billing', 'view_analytics', 'manage_company', 'moderate_content', 'handle_tickets', 'manage_assessments']
ROLE_PERMS = {1: range(1, 15), 2: [1, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14], 3: [12, 13], 4: [5],
              5: [3, 4, 6, 7, 8, 10, 14], 6: [6, 7, 8]}
STATUSES = [(1, 'Applied', 1), (2, 'Screening', 2), (3, 'Assessment', 3), (4, 'Interview', 4), (5, 'Offer', 5),
            (6, 'Hired', 6), (7, 'Rejected', 7), (8, 'Withdrawn', 8), (9, 'On Hold', 9)]
SOURCES = [(1, 'Website'), (2, 'LinkedIn'), (3, 'Referral'), (4, 'Bayt'), (5, 'GulfTalent'), (6, 'Wuzzuf'), (7, 'Career Fair')]
ROUNDS = [(1, 'HR Screening', 1), (2, 'Technical', 2), (3, 'Managerial', 3), (4, 'Culture Fit', 4), (5, 'Final', 5)]
HASH = '$2b$10$u2ZWAmq0.SVEZMcCstkLLeAWaTbRqbDjeLS3aInHPLvcXA/ChaK5O'   # demo password: DemoPass123!

SKILL_GROUPS = {
    'Programming Languages': ['Python', 'SQL', 'Java', 'JavaScript', 'TypeScript', 'C#', 'Scala', 'Go', 'PHP', 'Kotlin'],
    'Data Engineering': ['PySpark', 'Apache Spark', 'Airflow', 'dbt', 'Kafka', 'Databricks', 'Azure Data Factory', 'ETL', 'Data Modeling', 'Snowflake', 'Hadoop'],
    'Cloud & DevOps': ['AWS', 'Azure', 'Google Cloud', 'Docker', 'Kubernetes', 'Terraform', 'CI/CD', 'Linux', 'Git', 'Jenkins'],
    'Databases': ['PostgreSQL', 'MySQL', 'SQL Server', 'MongoDB', 'Oracle', 'Redis'],
    'Data Analysis & BI': ['Power BI', 'Tableau', 'Excel', 'Data Visualization', 'Statistics', 'Machine Learning', 'Pandas'],
    'Web & Mobile Development': ['React', 'Angular', 'Vue.js', 'Node.js', 'Django', 'Spring Boot', '.NET', 'HTML/CSS', 'REST APIs', 'Flutter', 'React Native'],
    'Cybersecurity': ['Network Security', 'SIEM', 'Penetration Testing', 'ISO 27001', 'Incident Response'],
    'Finance & Accounting': ['Financial Reporting', 'IFRS', 'Budgeting', 'Auditing', 'SAP FI', 'Tax Compliance', 'Financial Modeling'],
    'Healthcare': ['Patient Care', 'Clinical Documentation', 'Infection Control', 'Pharmacology', 'Laboratory Techniques'],
    'Logistics & Operations': ['Supply Chain Planning', 'Inventory Management', 'Procurement', 'Warehouse Management', 'ERP Systems'],
    'Project Management': ['Agile', 'Scrum', 'Project Planning', 'Stakeholder Management', 'Risk Management'],
    'Marketing & Sales': ['SEO', 'Social Media Marketing', 'Content Writing', 'B2B Sales', 'CRM', 'Google Analytics'],
    'Engineering': ['AutoCAD', 'Primavera P6', 'Site Supervision', 'Quantity Surveying', 'Structural Design'],
    'Soft Skills': ['Communication', 'Leadership', 'Problem Solving', 'Teamwork', 'Bilingual Communication'],
}
SKILL_CATS = []
SKILLS = []
SKILL_ID = {}
for ci, (cat, names) in enumerate(SKILL_GROUPS.items(), 1):
    SKILL_CATS.append((ci, cat, None))
    for n in names:
        sid = len(SKILLS) + 1
        SKILLS.append((sid, n, ci))
        SKILL_ID[n] = sid


# ------------------------------------------------------------------ names
M_AR = ['Ahmed', 'Mohamed', 'Mahmoud', 'Omar', 'Ali', 'Hassan', 'Youssef', 'Khaled', 'Mostafa', 'Ibrahim', 'Tarek', 'Karim', 'Amr', 'Hossam',
        'Sherif', 'Walid', 'Ziad', 'Fadi', 'Rami', 'Bassem', 'Hany', 'Samer', 'Yasser', 'Adel', 'Waleed', 'Abdullah', 'Faisal', 'Nasser', 'Saad',
        'Turki', 'Majed', 'Salman', 'Hamad', 'Rashid', 'Saeed', 'Anas', 'Moaz', 'Eslam', 'Mazen', 'Marwan', 'Ramy', 'Ayman', 'Osama', 'Ehab',
        'Wael', 'Nader', 'Haitham', 'Abdelrahman', 'Seif', 'Hazem']
F_AR = ['Fatma', 'Mariam', 'Nour', 'Salma', 'Yasmin', 'Heba', 'Dina', 'Rania', 'Aya', 'Sara', 'Laila', 'Hanan', 'Reem', 'Mona', 'Noha', 'Amira',
        'Esraa', 'Menna', 'Farah', 'Rawan', 'Jana', 'Lina', 'Shahd', 'Dalia', 'Nada', 'Hala', 'Maha', 'Abeer', 'Huda', 'Samar', 'Rasha', 'Doaa',
        'Asmaa', 'Alaa', 'Ghada', 'Lamia', 'Basma', 'Nermeen', 'Shaimaa', 'Rehab']
M_MAG = ['Youssef', 'Amine', 'Hicham', 'Reda', 'Soufiane', 'Yassine', 'Mehdi', 'Anass']
F_MAG = ['Imane', 'Salma', 'Meryem', 'Houda', 'Kenza', 'Sanaa', 'Ghita', 'Lamia']
M_IN = ['Arjun', 'Rahul', 'Vikram', 'Sanjay', 'Rohan', 'Karthik', 'Amit']
F_IN = ['Priya', 'Ananya', 'Neha', 'Pooja', 'Kavya', 'Divya', 'Meera']
M_PK = ['Imran', 'Bilal', 'Usman', 'Hamza', 'Faizan', 'Asad', 'Saad']
F_PK = ['Ayesha', 'Fatima', 'Sana', 'Zainab', 'Hira', 'Maryam', 'Iqra']
LAST = {
    'eg': ['Hassan', 'Ibrahim', 'Mostafa', 'Abdelrahman', 'Farouk', 'Salem', 'Nasser', 'Fathy', 'Mansour', 'Soliman', 'Hegazy', 'Gamal', 'Saleh',
           'Zaki', 'Elsayed', 'Abdelaziz', 'Shawky', 'Khalil', 'Metwally', 'Radwan', 'Helmy', 'Kamel', 'Fahmy', 'Barakat', 'Darwish', 'Ismail',
           'Taha', 'Sabry', 'Lotfy', 'Morsi'],
    'gulf': ['Al-Qahtani', 'Al-Otaibi', 'Al-Harbi', 'Al-Dosari', 'Al-Shehri', 'Al-Ghamdi', 'Al-Zahrani', 'Al-Mansoori', 'Al-Nuaimi', 'Al-Kuwari',
             'Al-Mutairi', 'Al-Balushi', 'Al-Khalifa', 'Al-Shamsi'],
    'lev': ['Haddad', 'Khoury', 'Nasrallah', 'Abu Zaid', 'Al-Masri', 'Saadeh', 'Hamdan', 'Qasem', 'Abdallah', 'Salameh'],
    'mag': ['Benali', 'El Idrissi', 'Bennani', 'Alaoui', 'Tazi', 'Chraibi', 'Lahlou', 'Berrada', 'Fassi', 'Amrani'],
    'in': ['Sharma', 'Nair', 'Iyer', 'Patel', 'Menon', 'Reddy', 'Gupta', 'Pillai'],
    'pk': ['Khan', 'Ahmed', 'Malik', 'Siddiqui', 'Raza', 'Chaudhry', 'Qureshi', 'Butt'],
}

def make_name(nat, female):
    if nat == 13:
        return pick(F_PK if female else M_PK), pick(LAST['pk'])
    if nat == 14:
        return pick(F_IN if female else M_IN), pick(LAST['in'])
    if nat in (9, 12):
        return pick((F_MAG + F_AR[:8]) if female else (M_MAG + M_AR[:8])), pick(LAST['mag'])
    if nat in (2, 3, 4, 5, 6, 7):
        return pick(F_AR if female else M_AR), pick(LAST['gulf'])
    if nat in (8, 10, 15):
        return pick(F_AR if female else M_AR), pick(LAST['lev'])
    return pick(F_AR if female else M_AR), pick(LAST['eg'])

def make_phone(country):
    d = lambda n: ''.join(str(R.randint(0, 9)) for _ in range(n))
    return {1: lambda: '+20' + pick(['10', '11', '12', '15']) + d(8),
            2: lambda: '+9665' + pick(['0', '3', '5', '4', '9']) + d(7),
            3: lambda: '+9715' + pick(['0', '2', '4', '5', '6', '8']) + d(7),
            4: lambda: '+974' + pick(['3', '5', '6', '7']) + d(7),
            5: lambda: '+965' + pick(['5', '6', '9']) + d(7),
            6: lambda: '+9689' + d(7),
            7: lambda: '+973' + pick(['3', '6']) + d(7),
            8: lambda: '+9627' + pick(['7', '8', '9']) + d(7),
            9: lambda: '+212' + pick(['6', '7']) + d(8)}[country]()


# ------------------------------------------------------------- users
USERS = []   # dicts: id, email, phone, status, created, role
def new_user(email, phone, role, created, status='active'):
    uid = len(USERS) + 1
    USERS.append(dict(id=uid, email=email, phone=phone, status=status, created=created, role=role))
    return uid

ADMINS = [('Nabil', 'Hassan', 1, 'Platform', 'super'), ('Huda', 'Mansour', 2, 'Operations', 'senior'),
          ('Rania', 'Fathy', 3, 'Support', 'standard'), ('Karim', 'Zaki', 3, 'Support', 'standard')]
ADMIN_ROWS = []
for fn, ln, role, dept, lvl in ADMINS:
    uid = new_user(f"{fn.lower()}.{ln.lower()}@jobportal.com", make_phone(1), role, START - dt.timedelta(days=R.randint(1, 20)))
    ADMIN_ROWS.append((uid, dept, lvl))
ADMIN_IDS = [a[0] for a in ADMIN_ROWS]


# ----------------------------------------------------- job categories
JOB_CATS = [(1, 'Information Technology', None), (2, 'Data & Analytics', 1), (3, 'Software Engineering', 1), (4, 'Cloud & DevOps', 1),
            (5, 'Cybersecurity', 1), (6, 'Finance & Accounting', None), (7, 'Healthcare', None), (8, 'Logistics & Supply Chain', None),
            (9, 'Engineering & Construction', None), (10, 'Sales & Marketing', None), (11, 'Human Resources', None), (12, 'Education', None),
            (13, 'Product & Project Management', None)]
JCAT = {c[1]: c[0] for c in JOB_CATS}


# ------------------------------------------------------ track definitions
# key: (category, weight, hiring industries, duty phrase, study fields, cert ids, templates)
# template: (title, level_id, core skills, extra skills)
T = {}
T['data_eng'] = ('Data & Analytics', 15, [1, 6, 7, 9, 2, 10, 13, 14, 11], 'build and maintain reliable data pipelines and the warehouse behind our analytics',
    ['Computer Science', 'Information Systems', 'Software Engineering', 'Computer Engineering'], [2, 3, 4, 1], [
    ('Data Engineering Intern', 6, ['Python', 'SQL'], ['Git', 'Pandas', 'ETL']),
    ('Junior Data Engineer', 1, ['Python', 'SQL', 'ETL', 'PostgreSQL'], ['Airflow', 'Git', 'Pandas']),
    ('Data Engineer', 2, ['Python', 'SQL', 'PySpark', 'Airflow', 'ETL'], ['dbt', 'Azure Data Factory', 'Docker', 'Git']),
    ('Analytics Engineer', 2, ['SQL', 'dbt', 'Data Modeling', 'Python'], ['Snowflake', 'Power BI', 'Git']),
    ('Senior Data Engineer', 3, ['Python', 'SQL', 'PySpark', 'Databricks', 'Data Modeling'], ['Airflow', 'Kafka', 'Azure', 'AWS', 'Terraform']),
    ('Lead Data Engineer', 4, ['Python', 'PySpark', 'Data Modeling', 'Airflow', 'Leadership'], ['Databricks', 'Kafka', 'Azure', 'Stakeholder Management'])])
T['data_analyst'] = ('Data & Analytics', 14, [1, 2, 3, 10, 11, 13, 14, 12], 'turn operational data into dashboards and decisions for business teams',
    ['Statistics', 'Business Information Systems', 'Computer Science', 'Commerce'], [5], [
    ('Data Analyst Intern', 6, ['Excel', 'SQL'], ['Power BI', 'Communication']),
    ('Junior Data Analyst', 1, ['SQL', 'Excel', 'Power BI'], ['Data Visualization', 'Python']),
    ('Data Analyst', 2, ['SQL', 'Power BI', 'Excel', 'Data Visualization'], ['Python', 'Tableau', 'Statistics']),
    ('BI Developer', 2, ['Power BI', 'SQL', 'Data Modeling'], ['Excel', 'Azure', 'SQL Server']),
    ('Senior BI Analyst', 3, ['SQL', 'Power BI', 'Data Modeling', 'Data Visualization'], ['Tableau', 'Python', 'Stakeholder Management'])])
T['data_sci'] = ('Data & Analytics', 7, [1, 6, 7, 2, 10], 'design, train and ship machine-learning models that move business metrics',
    ['Computer Science', 'Artificial Intelligence', 'Statistics', 'Applied Mathematics'], [1, 4], [
    ('Junior Data Scientist', 1, ['Python', 'Statistics', 'Machine Learning'], ['SQL', 'Pandas']),
    ('Data Scientist', 2, ['Python', 'Machine Learning', 'Statistics', 'SQL'], ['Pandas', 'Docker', 'AWS']),
    ('Machine Learning Engineer', 3, ['Python', 'Machine Learning', 'Docker', 'AWS'], ['Kubernetes', 'Git', 'CI/CD']),
    ('Senior Data Scientist', 3, ['Python', 'Machine Learning', 'Statistics', 'Pandas'], ['Docker', 'Git', 'Google Cloud', 'Leadership'])])
T['backend'] = ('Software Engineering', 14, [1, 6, 2, 10, 11, 13], 'design and build the APIs and services that power our products',
    ['Computer Science', 'Software Engineering', 'Computer Engineering', 'Information Technology'], [1, 15], [
    ('Junior Backend Developer', 1, ['Python', 'Django', 'PostgreSQL', 'REST APIs'], ['Git', 'Docker']),
    ('Python Developer', 2, ['Python', 'Django', 'PostgreSQL', 'REST APIs'], ['Docker', 'Redis', 'Git']),
    ('Java Backend Developer', 2, ['Java', 'Spring Boot', 'PostgreSQL', 'REST APIs'], ['Docker', 'Kafka', 'Git']),
    ('.NET Developer', 2, ['C#', '.NET', 'SQL Server', 'REST APIs'], ['Azure', 'Git']),
    ('Node.js Developer', 2, ['Node.js', 'TypeScript', 'MongoDB', 'REST APIs'], ['Docker', 'Redis', 'Git']),
    ('Senior Backend Engineer', 3, ['Java', 'Spring Boot', 'PostgreSQL', 'Docker'], ['Kubernetes', 'Kafka', 'AWS', 'Redis'])])
T['frontend'] = ('Software Engineering', 8, [1, 6, 2, 11, 12], 'build fast, accessible web interfaces for our customers',
    ['Computer Science', 'Software Engineering', 'Information Technology'], [15], [
    ('Junior Frontend Developer', 1, ['JavaScript', 'HTML/CSS', 'React'], ['Git', 'TypeScript']),
    ('Frontend Developer', 2, ['React', 'TypeScript', 'HTML/CSS', 'JavaScript'], ['Git', 'REST APIs', 'Node.js']),
    ('Angular Developer', 2, ['Angular', 'TypeScript', 'HTML/CSS'], ['REST APIs', 'Git']),
    ('Senior Frontend Engineer', 3, ['React', 'TypeScript', 'JavaScript', 'HTML/CSS'], ['Node.js', 'CI/CD', 'Leadership'])])
T['fullstack'] = ('Software Engineering', 6, [1, 6, 11, 12], 'own features end to end across the web client and the API',
    ['Computer Science', 'Software Engineering', 'Information Technology'], [1], [
    ('Junior Full Stack Developer', 1, ['JavaScript', 'React', 'Node.js'], ['MySQL', 'Git']),
    ('Full Stack Developer', 2, ['JavaScript', 'React', 'Node.js', 'PostgreSQL'], ['TypeScript', 'Docker', 'Git', 'REST APIs']),
    ('Senior Full Stack Engineer', 3, ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'AWS'], ['Docker', 'CI/CD', 'Redis'])])
T['mobile'] = ('Software Engineering', 4, [1, 6, 2, 11], 'ship and maintain our iOS and Android apps',
    ['Computer Science', 'Software Engineering', 'Computer Engineering'], [], [
    ('Flutter Developer', 2, ['Flutter', 'REST APIs', 'Git'], ['Kotlin']),
    ('React Native Developer', 2, ['React Native', 'JavaScript', 'REST APIs'], ['TypeScript', 'Git']),
    ('Senior Mobile Engineer', 3, ['Flutter', 'Kotlin', 'REST APIs', 'CI/CD'], ['Git', 'Docker'])])
T['devops'] = ('Cloud & DevOps', 8, [9, 1, 6, 2, 10, 13], 'automate infrastructure, deployments and monitoring on the cloud',
    ['Computer Engineering', 'Computer Science', 'Information Technology'], [1, 11, 10], [
    ('Junior DevOps Engineer', 1, ['Linux', 'Docker', 'Git', 'CI/CD'], ['Jenkins', 'AWS']),
    ('DevOps Engineer', 2, ['Docker', 'Kubernetes', 'CI/CD', 'Linux', 'Git'], ['Terraform', 'AWS', 'Jenkins']),
    ('Cloud Engineer', 2, ['AWS', 'Azure', 'Terraform', 'Linux'], ['Docker', 'Python']),
    ('Senior DevOps Engineer', 3, ['Kubernetes', 'Terraform', 'CI/CD', 'AWS', 'Linux'], ['Azure', 'Docker', 'Python']),
    ('Site Reliability Engineer', 3, ['Linux', 'Kubernetes', 'Python', 'CI/CD'], ['Terraform', 'AWS', 'Go'])])
T['cyber'] = ('Cybersecurity', 5, [8, 1, 2, 9, 10, 14, 3], 'monitor, detect and respond to threats across our systems',
    ['Computer Engineering', 'Information Security', 'Computer Science'], [7, 8, 9], [
    ('Junior SOC Analyst', 1, ['SIEM', 'Network Security'], ['Linux', 'Incident Response']),
    ('Security Analyst (SOC)', 2, ['SIEM', 'Incident Response', 'Network Security'], ['Linux', 'ISO 27001', 'Python']),
    ('Penetration Tester', 3, ['Penetration Testing', 'Network Security', 'Linux'], ['Python', 'Incident Response']),
    ('Information Security Manager', 4, ['ISO 27001', 'Risk Management', 'Incident Response', 'Leadership'], ['Stakeholder Management'])])
T['qa'] = ('Software Engineering', 4, [6, 1, 2, 10, 11], 'keep releases reliable with structured testing and automation',
    ['Computer Science', 'Information Technology', 'Software Engineering'], [], [
    ('Junior QA Tester', 1, ['Problem Solving', 'Git'], ['SQL', 'REST APIs']),
    ('QA Engineer', 2, ['Python', 'REST APIs', 'Git', 'Problem Solving'], ['SQL', 'CI/CD']),
    ('Senior QA Automation Engineer', 3, ['Python', 'CI/CD', 'REST APIs', 'Git'], ['Docker', 'Java'])])
T['pm'] = ('Product & Project Management', 4, [1, 6, 4, 14, 10, 13, 2], 'plan delivery, manage stakeholders and keep teams unblocked',
    ['Business Administration', 'Engineering Management', 'Computer Science'], [6, 15, 10], [
    ('Junior Project Coordinator', 1, ['Project Planning', 'Communication'], ['Excel', 'Teamwork']),
    ('Scrum Master', 2, ['Scrum', 'Agile', 'Communication'], ['Stakeholder Management', 'Project Planning']),
    ('Product Owner', 3, ['Agile', 'Stakeholder Management', 'Communication'], ['Data Visualization', 'SQL']),
    ('Project Manager', 3, ['Project Planning', 'Stakeholder Management', 'Risk Management', 'Agile'], ['Communication', 'Leadership'])])
T['finance'] = ('Finance & Accounting', 10, [2, 1, 4, 11, 13, 14, 16, 3], 'prepare accurate financial reports and support planning and compliance',
    ['Accounting', 'Finance', 'Commerce', 'Business Administration'], [12, 13, 14], [
    ('Junior Accountant', 1, ['Financial Reporting', 'Excel'], ['SAP FI', 'Budgeting']),
    ('Financial Analyst', 2, ['Financial Reporting', 'Excel', 'Financial Modeling', 'Budgeting'], ['IFRS', 'SAP FI', 'Power BI']),
    ('Internal Auditor', 2, ['Auditing', 'IFRS', 'Risk Management'], ['Excel', 'Communication']),
    ('Senior Accountant', 3, ['Financial Reporting', 'IFRS', 'SAP FI', 'Tax Compliance'], ['Excel', 'Budgeting']),
    ('Finance Manager', 4, ['Budgeting', 'Financial Reporting', 'IFRS', 'Leadership'], ['SAP FI', 'Stakeholder Management'])])
T['health'] = ('Healthcare', 7, [3, 17, 18], 'deliver safe, high-quality patient care in line with regulator standards',
    ['Nursing', 'Pharmacy', 'Medical Laboratory Sciences'], [16], [
    ('Staff Nurse', 1, ['Patient Care', 'Clinical Documentation', 'Infection Control'], ['Communication', 'Teamwork']),
    ('Registered Nurse', 2, ['Patient Care', 'Clinical Documentation', 'Infection Control'], ['Communication', 'Teamwork']),
    ('Clinical Pharmacist', 2, ['Pharmacology', 'Patient Care', 'Clinical Documentation'], ['Communication']),
    ('Medical Laboratory Technologist', 2, ['Laboratory Techniques', 'Infection Control', 'Clinical Documentation'], ['Teamwork']),
    ('Senior Nurse', 3, ['Patient Care', 'Infection Control', 'Leadership'], ['Clinical Documentation'])])
T['logistics'] = ('Logistics & Supply Chain', 6, [13, 11, 14, 4], 'keep goods moving: planning, inventory, procurement and supplier follow-up',
    ['Supply Chain Management', 'Business Administration', 'Industrial Engineering'], [10, 6], [
    ('Junior Logistics Coordinator', 1, ['Inventory Management', 'Excel'], ['Communication']),
    ('Supply Chain Analyst', 2, ['Supply Chain Planning', 'Excel', 'ERP Systems', 'Inventory Management'], ['Power BI', 'SQL']),
    ('Procurement Specialist', 2, ['Procurement', 'ERP Systems', 'Communication'], ['Excel', 'Risk Management']),
    ('Warehouse Supervisor', 2, ['Warehouse Management', 'Inventory Management', 'Leadership'], ['ERP Systems']),
    ('Logistics Manager', 4, ['Supply Chain Planning', 'Leadership', 'Stakeholder Management', 'Procurement'], ['Risk Management', 'ERP Systems'])])
T['civil'] = ('Engineering & Construction', 7, [4, 14], 'supervise site works, drawings and quantities to keep projects on schedule',
    ['Civil Engineering', 'Architecture', 'Mechanical Engineering'], [6], [
    ('Junior Civil Engineer', 1, ['AutoCAD', 'Site Supervision'], ['Structural Design']),
    ('Site Engineer', 2, ['Site Supervision', 'AutoCAD', 'Project Planning'], ['Primavera P6', 'Communication']),
    ('Quantity Surveyor', 2, ['Quantity Surveying', 'AutoCAD', 'Budgeting'], ['Primavera P6', 'Excel']),
    ('Senior Civil Engineer', 3, ['Structural Design', 'AutoCAD', 'Primavera P6', 'Site Supervision'], ['Risk Management', 'Leadership'])])
T['marketing'] = ('Sales & Marketing', 8, [11, 1, 2, 10, 12, 13, 5], 'grow pipeline and brand reach across Arabic and English channels',
    ['Marketing', 'Mass Communication', 'Business Administration'], [], [
    ('Content Writer (Arabic/English)', 1, ['Content Writing', 'Bilingual Communication', 'SEO'], ['Social Media Marketing']),
    ('Digital Marketing Specialist', 2, ['SEO', 'Social Media Marketing', 'Google Analytics', 'Content Writing'], ['CRM', 'Excel']),
    ('Account Executive', 2, ['B2B Sales', 'CRM', 'Communication'], ['Stakeholder Management', 'Bilingual Communication']),
    ('Marketing Manager', 3, ['Social Media Marketing', 'SEO', 'Leadership', 'Google Analytics'], ['Budgeting', 'CRM']),
    ('Sales Manager', 4, ['B2B Sales', 'CRM', 'Leadership', 'Stakeholder Management'], ['Budgeting'])])
T['hr'] = ('Human Resources', 3, list(range(1, 19)), 'support hiring, onboarding and employee relations',
    ['Business Administration', 'Psychology', 'Human Resources'], [], [
    ('HR Specialist', 2, ['Communication', 'Stakeholder Management', 'Bilingual Communication'], ['Excel', 'Teamwork']),
    ('Talent Acquisition Specialist', 2, ['Communication', 'CRM', 'Stakeholder Management'], ['Excel', 'Bilingual Communication']),
    ('HR Manager', 4, ['Leadership', 'Stakeholder Management', 'Communication', 'Budgeting'], ['Risk Management'])])
T['education'] = ('Education', 2, [12], 'teach, mentor and support learners in a bilingual environment',
    ['Education', 'English Literature', 'Computer Science'], [], [
    ('English Teacher', 1, ['Communication', 'Teamwork', 'Bilingual Communication'], ['Content Writing']),
    ('IT Instructor', 2, ['Python', 'Communication', 'Problem Solving'], ['JavaScript', 'Teamwork']),
    ('Academic Coordinator', 3, ['Leadership', 'Communication', 'Project Planning'], ['Stakeholder Management'])])
for k, v in T.items():
    for tpl in v[6]:
        for s in tpl[2] + tpl[3]:
            assert s in SKILL_ID, (k, s)

TRACK_SKILLS = {k: sorted({s for t in v[6] for s in t[2] + t[3]}) for k, v in T.items()}


# --------------------------------------------------------- companies
# (name, country, hq city, industry, size, founded, domain)
COMPANY_DEFS = [
    ('Nile Digital Solutions', 1, 'Cairo', 6, '51-200', 2014, 'niledigital.com'),
    ('Pharaoh Data Systems', 1, 'Cairo', 7, '11-50', 2018, 'pharaohdata.io'),
    ('Delta Payments', 1, 'Giza', 2, '201-1000', 2011, 'deltapayments.com.eg'),
    ('Alexandria Logistics Co.', 1, 'Alexandria', 13, '201-1000', 2005, 'alexlogistics.com'),
    ('Sphinx Telecom Services', 1, 'Cairo', 10, '1001-5000', 2001, 'sphinxtelecom.com'),
    ('Cairo Health Network', 1, 'Cairo', 3, '1001-5000', 2008, 'cairohealth.net'),
    ('Mediterranean Energy Partners', 1, 'Alexandria', 14, '201-1000', 2003, 'medenergy.com'),
    ('Zamalek Retail Group', 1, 'Cairo', 11, '201-1000', 2010, 'zamalekretail.com'),
    ('Giza Cloud Labs', 1, 'Giza', 9, '11-50', 2019, 'gizacloud.io'),
    ('Suez Construction & Engineering', 1, 'Cairo', 4, '1001-5000', 1998, 'suezce.com'),
    ('Riyadh Tech Ventures', 2, 'Riyadh', 6, '51-200', 2016, 'riyadhtech.sa'),
    ('Najd Financial Group', 2, 'Riyadh', 2, '1001-5000', 2000, 'najdfinancial.com.sa'),
    ('Red Sea Logistics', 2, 'Jeddah', 13, '201-1000', 2007, 'redsealogistics.sa'),
    ('Eastern Province Energy', 2, 'Dammam', 14, '5000+', 1995, 'epenergy.com.sa'),
    ('Al Noor Medical', 2, 'Jeddah', 3, '1001-5000', 2004, 'alnoormedical.sa'),
    ('Vision Cyber Defense', 2, 'Riyadh', 8, '51-200', 2017, 'visioncyber.sa'),
    ('Gulf Horizon Analytics', 3, 'Dubai', 7, '51-200', 2015, 'gulfhorizon.ae'),
    ('Marina Fintech', 3, 'Dubai', 2, '201-1000', 2013, 'marinafintech.ae'),
    ('Emirates Cloud Services', 3, 'Abu Dhabi', 9, '201-1000', 2012, 'emiratescloud.ae'),
    ('Palm Retail Holding', 3, 'Dubai', 11, '1001-5000', 2002, 'palmretail.ae'),
    ('Desert Rose Construction', 3, 'Abu Dhabi', 4, '1001-5000', 1999, 'desertrose.ae'),
    ('Sharjah Education Group', 3, 'Sharjah', 12, '201-1000', 2006, 'sharjahedu.ae'),
    ('Doha Digital Hub', 4, 'Doha', 1, '51-200', 2018, 'dohadigital.qa'),
    ('Pearl Energy Services', 4, 'Doha', 14, '1001-5000', 2001, 'pearlenergy.qa'),
    ('Kuwait Telecom Partners', 5, 'Kuwait City', 10, '1001-5000', 2000, 'kwtelecom.com.kw'),
    ('Gulf Bank Technology', 5, 'Kuwait City', 2, '201-1000', 2009, 'gulfbanktech.com.kw'),
    ('Muscat Logistics', 6, 'Muscat', 13, '51-200', 2011, 'muscatlogistics.om'),
    ('Manama FinServ', 7, 'Manama', 2, '51-200', 2014, 'manamafinserv.bh'),
    ('Amman Software House', 8, 'Amman', 6, '11-50', 2017, 'ammansoft.jo'),
    ('Atlas Data Studio', 9, 'Casablanca', 7, '11-50', 2020, 'atlasdata.ma'),
]


# ====================================================== companies / staff / jobs
CITY_ID = {m[2]: cid for cid, m in CITY_META.items()}
IND_NAME = {i[0]: i[1] for i in INDUSTRIES}
SIZE_W = {'1-10': 1, '11-50': 2, '51-200': 3, '201-1000': 4, '1001-5000': 5, '5000+': 5}

COMPANIES = []
for i, (name, ctry, city, ind, size, founded, domain) in enumerate(COMPANY_DEFS, 1):
    COMPANIES.append(dict(id=i, name=name, country=ctry, city=CITY_ID[city], industry=ind, size=size,
                          founded=founded, domain=domain, tracks=[k for k, v in T.items() if ind in v[2]],
                          branches=[], depts={}, recruiters=[], jobs=[]))
    assert COMPANIES[-1]['tracks'], name
CO = {c['id']: c for c in COMPANIES}

BRANCH_ROWS, DEPT_ROWS = [], []
for co in COMPANIES:
    hq = new_address(co['city'])
    BRANCH_ROWS.append((len(BRANCH_ROWS) + 1, co['id'], hq, f"{co['name']} - {CITY_META[co['city']][2]} HQ", True))
    co['branches'].append(len(BRANCH_ROWS))
    if co['size'] not in ('1-10', '11-50') or chance(0.3):
        pool = [c for c in CITY_BY_COUNTRY[co['country']] if c != co['city']] or [co['city']]
        city2 = pick(pool)
        BRANCH_ROWS.append((len(BRANCH_ROWS) + 1, co['id'], new_address(city2), f"{co['name']} - {CITY_META[city2][2]}", False))
        co['branches'].append(len(BRANCH_ROWS))
    dnames = ['Human Resources', 'Operations'] + R.sample(['Engineering', 'Data & Analytics', 'Finance', 'Sales & Marketing', 'Information Security'], 3)
    for dn in dnames:
        DEPT_ROWS.append((len(DEPT_ROWS) + 1, co['id'], dn, None))
        co['depts'][dn] = len(DEPT_ROWS)

# ---- recruiters
RECRUITER_ROWS = []
USED_EMAILS = set()
def uniq_email(local, domain):
    e, n = f"{local}@{domain}", 1
    while e in USED_EMAILS:
        n += 1
        e = f"{local}{n}@{domain}"
    USED_EMAILS.add(e)
    return e

REC_ROLES = [('Head of Talent Acquisition', 5), ('Senior Recruiter', 5), ('Talent Acquisition Specialist', 5), ('Hiring Manager', 6)]
for co in COMPANIES:
    n = 2 if co['size'] in ('1-10', '11-50') else 3 if co['size'] in ('51-200', '201-1000') else 4
    head = senior = None
    for j in range(n):
        title, role = REC_ROLES[j]
        nat = co['country'] if chance(0.55) else pick([1, 8, 10, 13, 14])
        fn, ln = make_name(nat, chance(0.5))
        uid = new_user(uniq_email(f"{clean(fn)}.{clean(ln)}", co['domain']), make_phone(co['country']), role,
                       work_dt(START.date() + dt.timedelta(days=R.randint(0, 4))))
        if role == 6:
            title = pick(['Engineering Manager', 'Operations Manager', 'Head of Analytics', 'Department Head'])
            dept = pick([d for k, d in co['depts'].items() if k != 'Human Resources'])
        else:
            dept = co['depts']['Human Resources']
        RECRUITER_ROWS.append((uid, co['id'], dept, title, senior if j >= 2 else None, head if j >= 1 else None, fn, ln))
        if j == 0:
            head = uid
        if j == 1:
            senior = uid
        co['recruiters'].append(uid)
REC_COMPANY = {r[0]: r[1] for r in RECRUITER_ROWS}

# ---- jobs
LEVEL_W = {6: 0.6, 1: 1.5, 2: 3.0, 3: 2.0, 4: 0.8}
LEVEL_RANGE = {l[0]: (l[2], l[3]) for l in LEVELS}
JOBS = []

def new_job(co, draft=False):
    track = wpick([(k, T[k][1]) for k in co['tracks']])
    cat, _, _, duty, _, _, tpls = T[track]
    title, level, core, extra = wpick([(t, LEVEL_W[t[1]]) for t in tpls])
    branch = pick(co['branches'])
    bcity = next(b for b in BRANCH_ROWS if b[0] == branch)
    addr = ADDRESSES[bcity[2] - 1]
    country = CITY_META[addr[1]][3]
    etype = 4 if level == 6 else wpick([(1, 78), (3, 9), (5, 6), (6, 3), (2, 4)])
    if etype == 5 and track in ('civil', 'health', 'logistics'):
        etype = 1
    cur = 10 if (etype == 5 and chance(0.4)) else CUR_OF_COUNTRY[country]
    smin, smax = salary_band(level, country, cur)
    if draft:
        posted = TODAY - dt.timedelta(days=R.randint(0, 5))
    else:
        lo = START.date() + dt.timedelta(days=6)
        posted = lo + dt.timedelta(days=R.randint(0, (TODAY - dt.timedelta(days=4) - lo).days))
    deadline = None if chance(0.1) else posted + dt.timedelta(days=R.randint(21, 60))
    if draft:
        status = 'draft'
    elif deadline and deadline < TODAY:
        status = 'closed'
    else:
        status = 'published' if chance(0.92) else 'paused'
    yrs = LEVEL_RANGE[level]
    exp = f"{yrs[0]}-{yrs[1]} years of experience" if yrs[1] else f"{yrs[0]}+ years of experience"
    art = 'an' if title[0].upper() in 'AEIOU' else 'a'
    desc = (f"{co['name']} is hiring {art} {title} in {CITY_META[addr[1]][2]}, {CTRY[country]}. In this role you will {duty}. "
            f"We are looking for {exp} and hands-on knowledge of {', '.join(core[:4])}.")
    return dict(co=co['id'], recruiter=pick(co['recruiters'][:3] if len(co['recruiters']) > 3 else co['recruiters']),
                branch=branch, cat=JCAT[cat], track=track, type=etype, level=level, cur=cur, title=title, desc=desc,
                smin=smin, smax=smax, vac=wpick([(1, 65), (2, 20), (3, 8), (5, 5), (10, 2)]), posted=posted,
                deadline=deadline, status=status, core=core, extra=extra, country=country, city=CITY_META[addr[1]][2])

N_JOBS = 120
for co in COMPANIES:
    JOBS.append(new_job(co))
while len(JOBS) < N_JOBS:
    JOBS.append(new_job(wpick([(c, SIZE_W[c['size']]) for c in COMPANIES]), draft=chance(0.04)))
JOBS.sort(key=lambda j: (j['posted'], j['co']))
for i, j in enumerate(JOBS, 1):
    j['id'] = i
    CO[j['co']]['jobs'].append(j)
JOB = {j['id']: j for j in JOBS}
seen = {}
for j in JOBS:                           # reposts: same company + title, earlier and already closed
    key = (j['co'], j['title'])
    prev = seen.get(key)
    j['repost'] = prev['id'] if prev and prev['deadline'] and prev['deadline'] + dt.timedelta(days=3) <= j['posted'] else None
    seen[key] = j


# ============================================================ candidates
INST_DEFS = [
    ('Cairo University', 1, 'Giza', 'university'), ('Ain Shams University', 1, 'Cairo', 'university'),
    ('Alexandria University', 1, 'Alexandria', 'university'), ('American University in Cairo', 1, 'Cairo', 'university'),
    ('German University in Cairo', 1, 'Cairo', 'university'), ('Egypt-Japan University of Science and Technology', 1, 'Alexandria', 'university'),
    ('Arab Academy for Science, Technology & Maritime Transport', 1, 'Alexandria', 'university'), ('Helwan University', 1, 'Cairo', 'university'),
    ('Zewail City of Science and Technology', 1, 'Giza', 'university'), ('Port Said University', 1, 'Port Said', 'university'),
    ('King Saud University', 2, 'Riyadh', 'university'), ('King Abdulaziz University', 2, 'Jeddah', 'university'),
    ('King Fahd University of Petroleum & Minerals', 2, 'Dammam', 'university'), ('UAE University', 3, 'Abu Dhabi', 'university'),
    ('American University of Sharjah', 3, 'Sharjah', 'university'), ('Khalifa University', 3, 'Abu Dhabi', 'university'),
    ('Qatar University', 4, 'Doha', 'university'), ('Kuwait University', 5, 'Kuwait City', 'university'),
    ('Sultan Qaboos University', 6, 'Muscat', 'university'), ('University of Bahrain', 7, 'Manama', 'university'),
    ('University of Jordan', 8, 'Amman', 'university'), ('Princess Sumaya University for Technology', 8, 'Amman', 'university'),
    ('Mohammed V University', 9, 'Rabat', 'university'), ('Hassan II University', 9, 'Casablanca', 'university'),
    ('American University of Beirut', 10, None, 'university'), ('University of Khartoum', 11, None, 'university'),
    ('University of Tunis', 12, None, 'university'), ('NUST Islamabad', 13, None, 'university'),
    ('Anna University', 14, None, 'university'), ('Damascus University', 15, None, 'university'),
    ('Information Technology Institute (ITI)', 1, 'Giza', 'vocational'), ('Udacity', 4, None, 'online'),
]
INST_ROWS = [(i, n, CITY_ID.get(c) if c else None, t) for i, (n, _, c, t) in enumerate(INST_DEFS, 1)]
INST_BY_COUNTRY = {}
for i, (n, ctry, c, t) in enumerate(INST_DEFS, 1):
    if t == 'university':
        INST_BY_COUNTRY.setdefault(ctry, []).append(i)
ITI_ID = next(i for i, d in enumerate(INST_DEFS, 1) if d[0].startswith('Information Technology Institute'))

EXTRA_EMPLOYERS = ['Orbit Systems', 'Bluewave Technologies', 'Falcon Consulting', 'Lotus Software', 'Oasis Digital', 'Cedar Analytics',
                   'Amber Logistics', 'Horizon Medical Center', 'Crescent Trading', 'Skyline Engineering', 'Sahara Foods', 'Pyramid Marketing',
                   'Zenith Banking Group', 'Compass Retail', 'Falak Software']
EMPLOYERS = [c[0] for c in COMPANY_DEFS] + EXTRA_EMPLOYERS
PROJECTS = {
    'data_eng': ['Batch ETL pipeline with Airflow and PostgreSQL', 'Streaming ingestion with Kafka and Spark', 'Lakehouse on Databricks', 'Job-board scraping and cleaning pipeline'],
    'data_analyst': ['Sales performance dashboard in Power BI', 'Customer churn analysis', 'Retail KPI report automation'],
    'data_sci': ['Demand forecasting model', 'Arabic sentiment classifier', 'Credit risk scoring model'],
    'backend': ['REST API for an e-commerce platform', 'Inventory management service', 'Booking system with role-based access'],
    'frontend': ['Responsive portfolio and design system', 'Real-time dashboard in React', 'Arabic/English bilingual storefront'],
    'fullstack': ['Job board web app', 'Expense tracker with auth', 'Clinic appointment platform'],
    'mobile': ['Food delivery app', 'Prayer times and Quran reader app', 'Fitness tracking app'],
    'devops': ['CI/CD pipeline on GitHub Actions', 'Kubernetes cluster with Terraform', 'Centralised logging stack'],
    'cyber': ['Home-lab SOC with SIEM', 'Vulnerability assessment report', 'Phishing awareness simulation'],
    'qa': ['Test automation framework', 'API regression suite', 'Performance testing study'],
    'pm': ['ERP rollout plan', 'Agile transformation case study'],
    'finance': ['Budget variance model', 'IFRS 16 lease schedule', 'Cash-flow forecast workbook'],
    'health': ['Infection control audit', 'Medication safety poster study'],
    'logistics': ['Warehouse layout optimisation', 'Supplier scorecard', 'Demand planning workbook'],
    'civil': ['Graduation project: reinforced concrete building', 'BOQ and cost estimate for a villa'],
    'marketing': ['Social media campaign for a local brand', 'SEO audit and content plan'],
    'hr': ['Onboarding programme redesign', 'Employee engagement survey'],
    'education': ['Blended-learning lesson plans', 'Coding club curriculum'],
}
TRACK_ORDER = list(T.keys())
CAND_LEVEL_W = [(6, 15), (1, 25), (2, 32), (3, 20), (4, 8)]
CAND_YEARS = {6: (0, 0), 1: (1, 2), 2: (2, 5), 3: (5, 9), 4: (8, 13)}
LIVE_W = [(1, 52), (2, 14), (3, 12), (4, 4), (5, 3), (6, 3), (7, 2), (8, 5), (9, 5)]
LEVEL_FIT = {6: [6, 1], 1: [6, 1, 2], 2: [1, 2, 3], 3: [2, 3, 4], 4: [3, 4, 5]}
EMAIL_DOMAINS = [('gmail.com', 70), ('outlook.com', 12), ('yahoo.com', 8), ('hotmail.com', 6), ('icloud.com', 4)]

CANDS = []
CAND_ROWS, EDU_ROWS, WORK_ROWS, CSKILL_ROWS, CLANG_ROWS = [], [], [], [], []
RESUME_ROWS, PROJ_ROWS, REF_ROWS, CCERT_ROWS = [], [], [], []

def add_months(d, m):
    y, mo = divmod(d.month - 1 + m, 12)
    return dt.date(d.year + y, mo + 1, min(d.day, 28))

for n in range(N_CAND):
    track = wpick([(k, T[k][1]) for k in TRACK_ORDER])
    cat, _, _, _, fields, cert_ids, tpls = T[track]
    level = wpick(CAND_LEVEL_W)
    years = R.randint(*CAND_YEARS[level])
    live = wpick(LIVE_W)
    if live == 1:
        nat = 1 if chance(0.97) else 11
    else:
        nat = wpick([(live, 25), (1, 35), (8, 10), (10, 7), (14, 8), (13, 6), (11, 4), (15, 5)]) if live <= 7 else wpick([(live, 60), (1, 25), (10, 15)])
    female = chance({'health': 0.7, 'hr': 0.7, 'education': 0.65, 'marketing': 0.5, 'finance': 0.45}.get(track, 0.33))
    fn, ln = make_name(nat, female)
    created = work_dt((START + dt.timedelta(days=86 * R.betavariate(1.1, 1.8))).date())
    uid = new_user(uniq_email(f"{clean(fn)}.{clean(ln)}", wpick(EMAIL_DOMAINS)), make_phone(live), 4, created,
                   wpick([('active', 96), ('pending', 2), ('deactivated', 2)]))
    st = next(u for u in USERS if u['id'] == uid)['status']
    # --- education
    fresh = level == 6
    if fresh:
        end = TODAY + dt.timedelta(days=R.randint(30, 300)) if chance(0.5) else TODAY - dt.timedelta(days=R.randint(10, 330))
        grad_year = end.year
    else:
        grad_year = TODAY.year - years - (1 if level == 1 and years == 0 else 0)
        end = dt.date(grad_year, 6, 30)
    study_years = 5 if track in ('civil', 'health') else 4
    field = pick(fields)
    inst_country = nat if nat in INST_BY_COUNTRY else live
    inst = pick(INST_BY_COUNTRY.get(inst_country) or INST_BY_COUNTRY[1])
    EDU_ROWS.append((inst, uid, 3, field, add_months(end, -12 * study_years), end, round(R.uniform(2.4, 3.9), 2)))
    if level >= 2 and years >= 3 and chance(0.2):
        EDU_ROWS.append((inst, uid, 4, field, add_months(end, 12 * R.randint(1, 3)), add_months(end, 12 * R.randint(4, 5)), round(R.uniform(3.0, 3.9), 2)))
    if track in ('logistics', 'qa', 'data_eng') and chance(0.12):
        EDU_ROWS.append((ITI_ID, uid, 7, 'Professional Diploma', add_months(end, 1), add_months(end, 10), None))
    # --- work history
    ladder = sorted(tpls, key=lambda t: t[1])
    cur_idx = max([i for i, t in enumerate(ladder) if t[1] <= level] or [0])
    cur_title = ladder[cur_idx][0]
    if years == 0:
        jobs_n = 1 if chance(0.5) else 0
    else:
        jobs_n = 1 if years <= 1 else R.randint(1, 2) if years <= 3 else R.randint(2, 3) if years <= 6 else R.randint(3, 4)
    career_start = add_months(end, 1)
    total_m = years * 12
    if years == 0 and jobs_n:
        s = TODAY - dt.timedelta(days=R.randint(60, 240))
        WORK_ROWS.append((uid, pick(EMPLOYERS), (ladder[0][0] if ladder[0][1] == 6 else 'Intern - ' + field), s,
                          None if chance(0.4) else s + dt.timedelta(days=R.randint(45, 90)), 'Internship placement.', False))
        WORK_ROWS[-1] = WORK_ROWS[-1][:6] + (WORK_ROWS[-1][4] is None,)
    elif jobs_n:
        cuts = sorted(R.sample(range(1, max(total_m, jobs_n + 1)), jobs_n - 1)) if jobs_n > 1 and total_m > jobs_n else []
        bounds = [0] + cuts + [total_m]
        for k in range(len(bounds) - 1):
            s = add_months(career_start, bounds[k])
            last = k == len(bounds) - 2
            e = None if last and chance(0.75) else (add_months(career_start, bounds[k + 1]) if not last else TODAY - dt.timedelta(days=R.randint(20, 90)))
            ti = ladder[max(0, min(cur_idx, cur_idx - (len(bounds) - 2 - k)))][0]
            if s >= TODAY:
                s = TODAY - dt.timedelta(days=30)
            if e and e <= s:
                e = None
            WORK_ROWS.append((uid, pick(EMPLOYERS), ti, s, e, f"Worked as {ti}.", e is None))
    # --- skills
    core = sorted({s for t in ladder[:cur_idx + 1] for s in t[2]})
    chosen = core[:] if len(core) <= 8 else R.sample(core, 8)
    chosen += R.sample([s for s in TRACK_SKILLS[track] if s not in chosen], min(2, max(0, len(TRACK_SKILLS[track]) - len(chosen))))
    if chance(0.4) and 'Communication' not in chosen:
        chosen.append('Communication')
    prof_pool = ['beginner', 'intermediate'] if level in (6, 1) else ['intermediate', 'advanced'] if level == 2 else ['advanced', 'expert']
    for s in chosen:
        CSKILL_ROWS.append((uid, SKILL_ID[s], pick(prof_pool), min(years, R.randint(0, max(years, 1)))))
    # --- languages
    if nat in (13, 14):
        CLANG_ROWS.append((uid, 5 if nat == 13 else 4, 'native'))
    else:
        CLANG_ROWS.append((uid, 1, 'native'))
    CLANG_ROWS.append((uid, 2, 'fluent' if (live in (2, 3, 4, 5, 6, 7) or level >= 3 or chance(0.35)) else 'conversational'))
    if nat in (9, 12) or (live == 9 and chance(0.5)):
        CLANG_ROWS.append((uid, 3, 'fluent'))
    # --- profile
    usd_lo, usd_hi = USD_BAND[level]
    exp_salary = int(round((usd_lo + usd_hi) / 2 * WAGE_FACTOR[live] * R.uniform(0.9, 1.15) / 50) * 50)
    top = ' · '.join(chosen[:3])
    headline = f"{cur_title} | {top}" if not fresh else f"{field} {'student' if end > TODAY else 'graduate'} | {top}"
    city_id = pick(CITY_BY_COUNTRY[live])
    summary = (f"{years} years of experience as a {cur_title}. Strong in {', '.join(chosen[:4])}." if not fresh else
               f"{'Final-year' if end > TODAY else 'Recent'} {field} {'student' if end > TODAY else 'graduate'} looking for an entry-level role in {cat.lower()}.")
    summary += f" Based in {CITY_META[city_id][2]}, {CTRY[live]}."
    avail = TODAY + dt.timedelta(days=pick([0, 14, 30, 30, 60, 90] if years else [0, 14, 30]))
    CAND_ROWS.append((uid, fn, ln, dt.date(grad_year - 22 - R.randint(0, 3) if not fresh else TODAY.year - (R.randint(22, 24) if end > TODAY else R.randint(22, 25)), R.randint(1, 12), R.randint(1, 28)),
                      'female' if female else 'male', headline[:255], summary, float(exp_salary), avail, new_address(city_id), nat))
    # --- resumes
    for r in range(1 + (1 if chance(0.3) else 0)):
        RESUME_ROWS.append((uid, f"resumes/cand_{uid}_{clean(fn)}_{clean(ln)}_{'cv' if r == 0 else 'tailored'}.pdf",
                            f"{fn} {ln} - CV" if r == 0 else f"{fn} {ln} - {cat} CV", r == 0,
                            min(NOW - dt.timedelta(hours=1), created + dt.timedelta(hours=R.randint(1, 72)))))
    # --- projects, references, certifications
    for pt in R.sample(PROJECTS[track], min(len(PROJECTS[track]), R.randint(1, 3) if level <= 2 else R.randint(0, 2))):
        ps = TODAY - dt.timedelta(days=R.randint(120, 1100))
        PROJ_ROWS.append((uid, pt, f"{pt}. Built with {', '.join(chosen[:3])}.",
                          f"https://github.com/{clean(fn)}{clean(ln)}/{clean(pt)[:24]}" if chance(0.7) else None, ps, ps + dt.timedelta(days=R.randint(20, 120))))
    if chance(0.4):
        for _ in range(R.randint(1, 2)):
            rf, rl = make_name(nat, chance(0.4))
            REF_ROWS.append((uid, f"{rf} {rl}", pick(['Former manager', 'Team lead', 'University supervisor', 'Colleague']),
                             f"{clean(rf)}.{clean(rl)}@{pick(['gmail.com', 'outlook.com'])}", make_phone(live)))
    if cert_ids and level >= 1 and chance(0.3):
        for cid in R.sample(cert_ids, min(len(cert_ids), R.randint(1, 2))):
            iss = TODAY - dt.timedelta(days=R.randint(60, 1000))
            CCERT_ROWS.append((uid, cid, iss, iss + dt.timedelta(days=1095) if cid in (1, 2, 3, 4, 5, 7, 11) else None,
                               f"https://credentials.example.com/{uid}-{cid}"))
    CANDS.append(dict(id=uid, fn=fn, ln=ln, track=track, level=level, years=years, live=live, nat=nat, city=city_id,
                      created=created, status=st, title=cur_title, skills=[SKILL_ID[s] for s in chosen], female=female))
CAND = {c['id']: c for c in CANDS}


# ============================================== applications & hiring pipeline
TECH = {'data_eng', 'data_analyst', 'data_sci', 'backend', 'frontend', 'fullstack', 'mobile', 'devops', 'cyber', 'qa'}
ADJ = {frozenset(p) for p in [('data_eng', 'data_analyst'), ('data_eng', 'data_sci'), ('data_eng', 'backend'), ('data_analyst', 'data_sci'),
       ('backend', 'fullstack'), ('backend', 'frontend'), ('backend', 'mobile'), ('backend', 'devops'), ('backend', 'qa'),
       ('frontend', 'fullstack'), ('frontend', 'mobile'), ('devops', 'cyber'), ('qa', 'fullstack'), ('finance', 'logistics'),
       ('marketing', 'hr'), ('logistics', 'civil'), ('hr', 'education'), ('pm', 'qa'), ('pm', 'logistics')]}
GULF = {2, 3, 4, 5, 6, 7}
for c in CANDS:
    c['act'] = R.lognormvariate(0, 0.55)
for j in JOBS:
    j['speed'] = R.uniform(0.7, 1.9)
    j['assess'] = j['status'] != 'draft' and ((j['track'] in TECH and chance(0.4)) or (j['track'] == 'finance' and chance(0.15)))
    j['core_ids'] = {SKILL_ID[s] for s in j['core']}

def fit_parts(c, j):
    track_fit = 1.0 if c['track'] == j['track'] else 0.5 if frozenset((c['track'], j['track'])) in ADJ else 0.1
    lvl_fit = 1.0 if j['level'] in LEVEL_FIT[c['level']] and (j['level'] == c['level'] or (j['level'], c['level']) in ((6, 1), (1, 6))) else 0.7 if j['level'] in LEVEL_FIT[c['level']] else 0.3
    overlap = len(j['core_ids'] & set(c['skills'])) / max(1, len(j['core_ids']))
    return track_fit, lvl_fit, overlap

def select_weight(c, j):
    tf, lf, ov = fit_parts(c, j)
    track_w = 1.0 if tf == 1.0 else 0.12 if tf == 0.5 else 0.01
    lvl_w = 1.0 if j['level'] in LEVEL_FIT[c['level']] else 0.08
    ctry_w = 1.0 if c['live'] == j['country'] else 0.30 if j['country'] in GULF and c['live'] in (1, 8, 9) else 0.05
    return track_w * lvl_w * ctry_w * c['act'], 0.5 * ov + 0.3 * lf + 0.2 * tf

REJ = {1: ['Profile does not match the core requirements for this role.', 'Insufficient relevant experience for the seniority required.',
           'Position filled by an internal candidate.', 'Salary expectations outside the approved range.'],
       2: ['Did not pass the screening call.', 'Notice period too long for the hiring timeline.', 'Location or visa constraints.'],
       3: ['Assessment score below the passing threshold.'],
       4: ['Another profile was a closer match.', 'Technical depth below the required level.', 'Communication concerns in the managerial round.',
           'Culture-fit concerns raised by the panel.']}
WDR = ['Candidate withdrew: accepted another offer.', 'Candidate withdrew: relocation not possible.', 'Candidate withdrew: salary mismatch.']
NOTES = ['CV reviewed, relevant stack and good project work.', 'Spoke with the candidate, motivated and clear on expectations.',
         'Notice period is 30 days, flexible on start date.', 'Salary expectation is within the range.', 'Needs a follow-up on visa transfer.',
         'Strong communication in Arabic and English.', 'Waiting on references before moving forward.']
QBANK = {
    'data_eng': ['Write a SQL query that returns the top 3 products by revenue for each month.', 'Explain the difference between narrow and wide transformations in Spark.',
                 'How would you make an Airflow DAG idempotent?', 'What is a type 2 slowly changing dimension?', 'Which file format suits columnar analytics best?',
                 'Describe how you would deduplicate a 100M-row table.'],
    'data_analyst': ['Write a SQL query for month-over-month growth.', 'When would you use a median instead of a mean?', 'How do you model a star schema in Power BI?',
                     'What makes a dashboard misleading?', 'Explain a DAX measure you have written.', 'How would you validate a new data source?'],
    'backend': ['Design a REST endpoint for creating an order.', 'What is the difference between optimistic and pessimistic locking?', 'How do you prevent N+1 queries?',
                'Explain JWT authentication.', 'Which index would speed up a filter on two columns?', 'How would you rate-limit an API?'],
}
GENERIC_Q = ['Describe how you used {s} in a recent project.', 'What common mistakes do people make with {s}?', 'How do you keep your {s} skills current?',
             'Explain a trade-off you made when working with {s}.', 'How would you review a colleague\'s work in {s}?', 'Which metrics show good {s} work?']
TEMPLATES = {}     # (company, track) -> dict
def get_template(co_id, track, rec):
    key = (co_id, track)
    if key not in TEMPLATES:
        qs = QBANK.get(track) or [g.format(s=pick(TRACK_SKILLS[track])) for g in GENERIC_Q]
        spec = [('multiple_choice', 'easy'), ('short_answer', 'easy'), ('multiple_choice', 'medium'), ('short_answer', 'medium'),
                ('coding' if track in TECH else 'short_answer', 'medium'), ('short_answer', 'hard')]
        questions = [(qs[i], spec[i][0], spec[i][1], {'easy': 5, 'medium': 10, 'hard': 15}[spec[i][1]]) for i in range(6)]
        TEMPLATES[key] = dict(id=len(TEMPLATES) + 1, co=co_id, by=rec, title=f"{track.replace('_', ' ').title()} Screening Test",
                              minutes=pick([30, 45, 60]), questions=questions, total=sum(q[3] for q in questions),
                              created=work_dt(START.date() + dt.timedelta(days=R.randint(4, 6))))
    return TEMPLATES[key]

APPS = []
APP_BY = {}
SRC_W = {'eg': [(1, 22), (2, 28), (4, 14), (6, 22), (3, 10), (7, 4)], 'gulf': [(1, 22), (2, 30), (4, 22), (5, 14), (3, 9), (7, 3)]}

def decide_outcome():
    return wpick([(7, 78), (8, 17), (9, 5)])

def simulate(app, j, fit):
    rec = j['recruiter']
    spd = j['speed']
    cid = app['cand']
    hist = [(1, app['applied'], cid, 'Application received')]
    app.update(hist=hist, interviews=[], offer=None, contract=None, attempt=None, final=1, reject=None, notes=[], bg=None)

    def fail(from_stage, t_stage, rej_status=None):
        out = rej_status or decide_outcome()
        tdec = t_stage + dt.timedelta(days=R.uniform(2, 10) * spd, hours=R.uniform(0, 5))
        if tdec > NOW:
            return False
        if out == 7:
            reason = pick(REJ[min(from_stage, 4)])
            hist.append((7, tdec, rec, reason))
            app['reject'] = (reason, rec)
        elif out == 8:
            hist.append((8, tdec, cid, pick(WDR)))
        else:
            hist.append((9, tdec, rec, 'Application placed on hold pending headcount approval.'))
        app['final'] = out
        return True

    def go(status, t_prev, dmin, dmax, note):
        tn = t_prev + dt.timedelta(days=R.uniform(dmin, dmax) * spd, hours=R.uniform(0, 5))
        if tn > NOW:
            return None
        hist.append((status, tn, rec, note))
        app['final'] = status
        return tn

    t = app['applied']
    if not chance(0.55 + 0.3 * fit):
        if chance(0.35):          # never reviewed
            return
        fail(1, t)
        return
    t2 = go(2, t, 1, 6, 'Shortlisted after CV review')
    if not t2 or chance(0.08):    # 8% sit in screening without a decision
        return
    if not chance(0.30 + 0.38 * fit):
        fail(2, t2)
        return
    t_prev = t2
    if j['assess']:
        t3 = go(3, t2, 1, 4, 'Online assessment sent')
        if not t3:
            return
        tpl = get_template(j['co'], j['track'], rec)
        target = R.uniform(70, 92) if chance(0.5 + 0.4 * fit) else R.uniform(25, 58)
        awards = [round(min(q[3], max(0, q[3] * (target / 100 + R.uniform(-0.2, 0.2)))) * 2) / 2 for q in tpl['questions']]
        total = sum(awards)
        pct = round(total / tpl['total'] * 100, 2)
        start = t3 + dt.timedelta(hours=R.uniform(2, 36))
        sub = start + dt.timedelta(minutes=R.randint(int(tpl['minutes'] * 0.6), tpl['minutes']))
        tstatus = 'submitted'
        if start > NOW:
            app['attempt'] = None
            return
        if sub > NOW:
            sub, tstatus = None, 'in_progress'
        elif chance(0.04):
            tstatus, awards, total, pct = 'timed_out', [], 0, 0
        app['attempt'] = dict(tpl=tpl, start=start, sub=sub, status=tstatus, awards=awards, total=total, pct=pct,
                              passed=pct >= 60 and tstatus == 'submitted')
        if tstatus == 'in_progress':
            return
        if not app['attempt']['passed']:
            fail(3, sub, 7)
            return
        t_prev = sub
    t4 = go(4, t_prev, 1, 5, 'Moved to interview stage')
    if not t4:
        return
    tech = j['track'] in TECH
    rounds = [1, 2 if tech else 3]
    if j['level'] == 2:
        rounds.append(3 if tech else 4)
    if j['level'] >= 3:
        rounds += [3, 5] if tech else [4, 5]
    offered = chance(0.20 + 0.32 * fit)
    stop_at = len(rounds) if offered else R.randint(1, len(rounds))
    cursor = t4 + dt.timedelta(days=R.uniform(1, 4) * spd)
    last_done = None
    for k, rid in enumerate(rounds[:stop_at]):
        sched = work_dt(cursor.date(), 9, 16)
        if sched > NOW + dt.timedelta(days=7):
            break
        mode = ('phone' if chance(0.4) else 'online') if rid == 1 else ('online' if chance(0.55) or j['country'] != app['live'] else 'in_person')
        rec_pool = CO[j['co']]['recruiters']
        panel = R.sample(rec_pool, min(len(rec_pool), R.randint(1, 3)))
        is_last = k == stop_at - 1
        iv = dict(round=rid, sched=sched, mode=mode, panel=panel, passed=(not is_last) or offered, status='scheduled', cancelled_first=False)
        if sched <= NOW - dt.timedelta(hours=2):
            iv['status'] = 'no_show' if chance(0.03) else 'completed'
        elif sched <= NOW:
            iv['status'] = 'scheduled'
        else:
            iv['status'] = 'scheduled'
        if chance(0.05) and iv['status'] == 'completed':
            iv['cancelled_first'] = True
        app['interviews'].append(iv)
        if iv['status'] != 'completed':
            if iv['status'] == 'no_show':
                last_done = None
                fail(4, sched, 8)
            return
        last_done = sched
        cursor = sched + dt.timedelta(days=R.uniform(3, 8) * spd)
    if last_done is None or len(app['interviews']) < stop_at:
        return
    if not offered:
        fail(4, last_done, 7)
        return
    t5 = go(5, last_done, 2, 8, 'Offer issued')
    if not t5:
        return
    base = (j['smin'] + j['smax']) / 2 * R.uniform(0.95, 1.08)
    off = dict(date=t5, salary=float(nice(base)), start=(t5 + dt.timedelta(days=R.randint(30, 60))).date(),
               expiry=(t5 + dt.timedelta(days=R.randint(7, 14))).date(), by=rec, status='pending')
    decision = t5 + dt.timedelta(days=R.uniform(1, 9) * spd)
    outcome = wpick([('accepted', 70), ('declined', 14), ('expired', 6), ('withdrawn', 10)])
    app['offer'] = off
    if decision > NOW:
        if off['expiry'] < TODAY:
            off['status'] = 'expired'
            hist.append((8, dt.datetime.combine(off['expiry'], dt.time(18, 0)) + dt.timedelta(days=1), cid, 'Offer expired without a response.'))
            app['final'] = 8
        return
    off['status'] = outcome
    if outcome == 'accepted':
        signed = decision + dt.timedelta(days=R.uniform(0, 4))
        ctype = {4: 'internship', 3: 'fixed_term', 6: 'consultancy'}.get(j['type'], 'permanent')
        end = {'fixed_term': add_months(off['start'], 12), 'internship': add_months(off['start'], 3),
               'consultancy': add_months(off['start'], 6)}.get(ctype)
        app['contract'] = dict(type=ctype, start=off['start'], end=end, signed=signed if signed <= NOW else None)
        if signed <= NOW:
            hist.append((6, signed, rec, 'Offer accepted and contract signed.'))
            app['final'] = 6
    elif outcome == 'withdrawn':
        hist.append((7, decision, rec, 'Offer withdrawn by the company.'))
        app['reject'] = ('Offer withdrawn by the company.', rec)
        app['final'] = 7
    else:
        hist.append((8, decision, cid, 'Candidate declined the offer.' if outcome == 'declined' else 'Offer expired without a response.'))
        app['final'] = 8


VIEWS = []   # (job_id, cand_id, viewed_at)
LAM_LEVEL = {6: 1.3, 1: 1.2, 2: 1.0, 3: 0.7, 4: 0.4, 5: 0.3}
for j in JOBS:
    if j['status'] == 'draft':
        continue
    co = CO[j['co']]
    open_from = work_dt(j['posted'], 8, 11)
    open_to = min(NOW, dt.datetime.combine(j['deadline'], dt.time(23, 0))) if j['deadline'] else NOW
    days_open = (open_to - open_from).days
    if days_open < 1:
        j['n_apps'] = 0
        continue
    lam = 8.5 * LAM_LEVEL[j['level']] * min(days_open, 45) / 45 * (0.7 + SIZE_W[co['size']] * 0.12)
    n = max(0, int(R.gauss(lam, lam ** 0.5) + 0.5))
    pool = []
    for c in CANDS:
        if c['status'] != 'active' or c['created'] + dt.timedelta(hours=2) >= open_to:
            continue
        w, fit = select_weight(c, j)
        pool.append((R.random() ** (1.0 / max(w, 1e-9)), c, fit))
    pool.sort(key=lambda x: -x[0])
    chosen = pool[:n]
    forced = []
    if j['repost']:      # candidates who were rejected/withdrew on the earlier posting sometimes re-apply
        for a in APPS:
            if a['job'] == j['repost'] and a['final'] in (7, 8) and chance(0.25) and a['cand'] not in {x[1]['id'] for x in chosen}:
                c = CAND[a['cand']]
                if c['created'] + dt.timedelta(hours=2) < open_to:
                    forced.append((0, c, select_weight(c, j)[1]))
    n_views_extra = int(len(chosen) * R.uniform(4, 9))
    viewers = {}
    for _, c, fit in chosen + forced:
        start = max(open_from, c['created'] + dt.timedelta(hours=2))
        if start >= open_to:
            continue
        applied = start + (open_to - start) * R.betavariate(1, 1.8)
        applied = applied.replace(microsecond=0)
        app = dict(job=j['id'], cand=c['id'], live=c['live'], applied=applied,
                   source=wpick(SRC_W['eg'] if j['country'] == 1 else SRC_W['gulf']),
                   prev=None)
        simulate(app, j, fit)
        app['fit'] = fit
        APPS.append(app)
        APP_BY[(c['id'], j['id'])] = app
        VIEWS.append((j['id'], c['id'], max(start, applied - dt.timedelta(minutes=R.randint(3, 2500)))))
        viewers[c['id']] = True
    j['n_apps'] = len([a for a in APPS if a['job'] == j['id']])
    extra = [x for x in pool[len(chosen):] if x[1]['id'] not in viewers][:max(0, n_views_extra)]
    R.shuffle(extra)
    for _, c, _fit in extra[:n_views_extra]:
        start = max(open_from, c['created'] + dt.timedelta(hours=1))
        if start < open_to:
            VIEWS.append((j['id'], c['id'], rand_dt(start, open_to)))

APPS.sort(key=lambda a: a['applied'])
for i, a in enumerate(APPS, 1):
    a['id'] = i
for a in APPS:                              # link re-applications to the earlier attempt
    rp = JOB[a['job']]['repost']
    if rp and (a['cand'], rp) in APP_BY:
        a['prev'] = APP_BY[(a['cand'], rp)]['id']
for j in JOBS:                              # fill status from hires
    hires = sum(1 for a in APPS if a['job'] == j['id'] and a['final'] == 6)
    if hires >= j['vac'] and j['status'] in ('published', 'closed'):
        j['status'] = 'filled'


# ================================================================== emit SQL (core)
ALL_TABLES = ['Country', 'City', 'Address', 'Currency', 'Language', 'Industry', 'Employment_Type', 'Experience_Level', 'Role', 'Permission', '"User"',
    'Role_Permission', 'Admin', 'Login_History', 'Notification', 'Audit_Log', 'Company', 'Branch', 'Department', 'Recruiter', 'Benefit', 'Company_Benefit',
    'Company_Review', 'Company_Verification', 'Talent_Pool', 'Talent_Pool_Candidate', 'Job_Category', 'Job_Posting', 'Job_Skill', 'Job_Benefit',
    'Job_Question', 'Tag', 'Job_Tag', 'Job_View', 'Job_Report', 'Degree_Level', 'Certification', 'Candidate', 'Institution', 'Education', 'Work_Experience',
    'Skill_Category', 'Skill', 'Candidate_Skill', 'Candidate_Certification', 'Candidate_Language', 'Resume', 'Project', 'Reference', 'Candidate_Connection',
    'Follow_Company', 'Saved_Job', 'Job_Alert', 'Application_Status', 'Application_Source', 'Application', 'Application_Status_History', 'Application_Answer',
    'Rejection_Reason', 'Recruiter_Note', 'Background_Check', 'Referral', 'Assessment_Template', 'Assessment_Question', 'Candidate_Assessment_Attempt',
    'Assessment_Answer', 'Assessment_Result', 'Interview_Round', 'Interview', 'Interview_Panel', 'Interview_Feedback', 'Offer', 'Employment_Contract',
    'Message', 'Message_Attachment', 'Email_Template', 'Support_Ticket', 'Ticket_Reply', 'Career_Article', 'Article_Comment', 'Subscription_Plan',
    'Company_Subscription', 'Payment', 'Invoice']
assert len(ALL_TABLES) == 84

OUT.append(f"""-- ============================================================================
-- Job Portal - REALISTIC DEMO DATASET (Egypt / Gulf / MENA), last 90 days
-- Generated by db/generate_data.py (anchor date {TODAY}). Run after db/schema.sql:
--     psql -d job_portal -v ON_ERROR_STOP=1 -f db/seed_realistic.sql
-- Re-runnable: it empties all tables first. Demo password for every user: DemoPass123!
-- Salaries are MONTHLY in the job's local currency; Candidate.expected_salary is MONTHLY USD.
-- ============================================================================
BEGIN;
-- This CHECK compares against CURRENT_DATE, so it breaks any restore or reseed.
ALTER TABLE Offer DROP CONSTRAINT IF EXISTS offer_expiry_date_check;
TRUNCATE {', '.join(ALL_TABLES)} RESTART IDENTITY CASCADE;
""")

# ---- lookups
ins('Country', ['country_id', 'name', 'iso_code', 'phone_code'], COUNTRIES, 'country_id')
ins('City', ['city_id', 'country_id', 'name'], CITIES, 'city_id')
ins('Address', ['address_id', 'city_id', 'street', 'postal_code'], ADDRESSES, 'address_id')
ins('Currency', ['currency_id', 'code', 'symbol', 'name'], CURRENCIES, 'currency_id')
ins('Language', ['language_id', 'name', 'iso_code'], LANGUAGES, 'language_id')
ins('Industry', ['industry_id', 'name', 'parent_industry_id'], INDUSTRIES, 'industry_id')
ins('Employment_Type', ['type_id', 'name'], EMP_TYPES, 'type_id')
ins('Experience_Level', ['level_id', 'name', 'min_years', 'max_years'], LEVELS, 'level_id')
ins('Degree_Level', ['degree_level_id', 'name'], DEGREES, 'degree_level_id')
ins('Certification', ['certification_id', 'name', 'issuing_organization'], CERTS, 'certification_id')
ins('Benefit', ['benefit_id', 'name', 'description'], BENEFITS, 'benefit_id')
ins('Tag', ['tag_id', 'name'], TAGS, 'tag_id')
ins('Role', ['role_id', 'name', 'description', 'parent_role_id'], ROLES, 'role_id')
ins('Permission', ['permission_id', 'name', 'description'], [(i, n, f"Permission to {n.replace('_', ' ')}.") for i, n in enumerate(PERMS, 1)], 'permission_id')
ins('Role_Permission', ['role_id', 'permission_id', 'granted_at'], [(r, p, START - dt.timedelta(days=1)) for r, ps in ROLE_PERMS.items() for p in ps])
ins('Application_Status', ['status_id', 'name', 'sort_order'], STATUSES, 'status_id')
ins('Application_Source', ['source_id', 'name'], SOURCES, 'source_id')
ins('Interview_Round', ['round_id', 'name', 'round_order'], ROUNDS, 'round_id')
ins('Job_Category', ['category_id', 'name', 'parent_category_id'], JOB_CATS, 'category_id')
ins('Skill_Category', ['category_id', 'name', 'parent_category_id'], SKILL_CATS, 'category_id')
ins('Skill', ['skill_id', 'name', 'category_id'], SKILLS, 'skill_id')
ins('Institution', ['institution_id', 'name', 'city_id', 'type'], INST_ROWS, 'institution_id')

# ---- users and staff
ins('"User"', ['user_id', 'email', 'password_hash', 'phone', 'status', 'created_at', 'role_id'],
    [(u['id'], u['email'], HASH, u['phone'], u['status'], u['created'], u['role']) for u in USERS], 'user_id')
ins('Admin', ['admin_id', 'department', 'access_level'], ADMIN_ROWS)
ins('Company', ['company_id', 'name', 'industry_id', 'size', 'website', 'logo', 'description', 'founded_year', 'parent_company_id'],
    [(c['id'], c['name'], c['industry'], c['size'], f"https://www.{c['domain']}", f"logos/{clean(c['name'])}.png",
      f"{c['name']} is a {c['size']}-employee {IND_NAME[c['industry']].lower()} company headquartered in {CITY_META[c['city']][2]}, {CTRY[c['country']]}.",
      c['founded'], None) for c in COMPANIES], 'company_id')
ins('Branch', ['branch_id', 'company_id', 'address_id', 'name', 'is_headquarters'], BRANCH_ROWS, 'branch_id')
ins('Department', ['department_id', 'company_id', 'name', 'parent_department_id'], DEPT_ROWS, 'department_id')
ins('Recruiter', ['recruiter_id', 'company_id', 'department_id', 'job_title', 'mentor_id', 'supervisor_id'], [r[:6] for r in RECRUITER_ROWS])

# ---- jobs
REGION_BEN = {'gulf': [1, 2, 3, 4, 5, 6, 11, 12, 8, 10], 'eg': [1, 14, 6, 4, 13, 8, 7, 9], 'other': [1, 14, 6, 4, 8, 9]}
def ben_region(country):
    return 'gulf' if country in GULF else 'eg' if country == 1 else 'other'
JOB_ROWS, JSKILL, JBEN, JTAG, JQ = [], [], [], [], []
CO_BEN = {c['id']: set() for c in COMPANIES}
JOB_QS = {}
MINPROF = {6: 2, 1: 2, 2: 3, 3: 4, 4: 4, 5: 5}
for j in JOBS:
    JOB_ROWS.append((j['id'], j['co'], j['recruiter'], j['branch'], j['cat'], j['type'], j['level'], j['cur'], j['title'], j['desc'], float(j['smin']),
                     float(j['smax']), j['vac'], j['posted'], j['deadline'], j['status'], j['repost']))
    for s in j['core']:
        JSKILL.append((j['id'], SKILL_ID[s], True, MINPROF[j['level']]))
    for s in R.sample(j['extra'], min(len(j['extra']), R.randint(1, 2))):
        if s not in j['core']:
            JSKILL.append((j['id'], SKILL_ID[s], False, max(1, MINPROF[j['level']] - 1)))
    pool = REGION_BEN[ben_region(j['country'])]
    bens = {1} | set(R.sample(pool, R.randint(3, 5)))
    if j['type'] == 5:
        bens.add(7)
    for b in sorted(bens):
        JBEN.append((j['id'], b))
        CO_BEN[j['co']].add(b)
    tags = set()
    if chance(0.25): tags.add(2)
    if chance(0.12): tags.add(1)
    if j['type'] == 5: tags.add(3)
    if j['level'] in (1, 6) and chance(0.5): tags.add(8)
    if chance(0.2): tags.add(7)
    if CO[j['co']]['size'] in ('1-10', '11-50') and chance(0.5): tags.add(4)
    if CO[j['co']]['size'] in ('1001-5000', '5000+') and chance(0.4): tags.add(5)
    if j['country'] in GULF and j['level'] >= 3 and chance(0.3): tags.add(11)
    if j['country'] in GULF and chance(0.1): tags.add(12)
    if chance(0.1): tags.add(6)
    if chance(0.15): tags.add(9)
    for t in sorted(tags or {9}):
        JTAG.append((j['id'], t))
    qs = [('Are you legally eligible to work in ' + CTRY[j['country']] + '?', 'yesno', True), ('What is your notice period?', 'text', True)]
    if chance(0.7):
        qs.append((f"How many years of experience do you have with {j['core'][0]}?", 'text', True))
    if chance(0.4):
        qs.append((f"What are your monthly salary expectations ({next(c[1] for c in CURRENCIES if c[0] == j['cur'])})?", 'text', False))
    JOB_QS[j['id']] = []
    for text, kind, req in qs:
        JQ.append((len(JQ) + 1, j['id'], text, kind, req))
        JOB_QS[j['id']].append((len(JQ), kind, text))
ins('Job_Posting', ['job_id', 'company_id', 'recruiter_id', 'branch_id', 'category_id', 'type_id', 'level_id', 'currency_id', 'title', 'description',
                    'salary_min', 'salary_max', 'vacancies', 'posted_date', 'deadline', 'status', 'reposted_from_job_id'], JOB_ROWS, 'job_id')
ins('Job_Skill', ['job_id', 'skill_id', 'is_required', 'min_proficiency'], JSKILL)
ins('Job_Benefit', ['job_id', 'benefit_id'], JBEN)
ins('Job_Question', ['question_id', 'job_id', 'question_text', 'question_type', 'is_required'], JQ, 'question_id')
ins('Job_Tag', ['job_id', 'tag_id'], JTAG)
ins('Company_Benefit', ['company_id', 'benefit_id'], [(c, b) for c, bs in CO_BEN.items() for b in sorted(bs)])

# ---- candidates
ins('Candidate', ['candidate_id', 'first_name', 'last_name', 'birth_date', 'gender', 'headline', 'summary', 'expected_salary', 'availability_date',
                  'address_id', 'nationality_id'], CAND_ROWS)
ins('Education', ['institution_id', 'candidate_id', 'degree_level_id', 'field_of_study', 'start_date', 'end_date', 'gpa'], EDU_ROWS)

ins('Work_Experience', ['candidate_id', 'company_name', 'job_title', 'start_date', 'end_date', 'description', 'is_current'], WORK_ROWS)
ins('Candidate_Skill', ['candidate_id', 'skill_id', 'proficiency', 'years_of_experience'], CSKILL_ROWS)
ins('Candidate_Language', ['candidate_id', 'language_id', 'proficiency_level'], CLANG_ROWS)
ins('Candidate_Certification', ['candidate_id', 'certification_id', 'issue_date', 'expiry_date', 'credential_url'], CCERT_ROWS)
ins('Resume', ['resume_id', 'candidate_id', 'file_path', 'title', 'is_primary', 'uploaded_at'], [(i, *r) for i, r in enumerate(RESUME_ROWS, 1)], 'resume_id')
ins('Project', ['candidate_id', 'title', 'description', 'url', 'start_date', 'end_date'], PROJ_ROWS)
ins('Reference', ['candidate_id', 'name', 'relationship', 'email', 'phone'], REF_ROWS)
RES_PRIMARY = {r[0]: i for i, r in enumerate(RESUME_ROWS, 1) if r[3]}
SKILL_NAME = {s[0]: s[1] for s in SKILLS}
CAND_EXP = {r[0]: r[7] for r in CAND_ROWS}
CUR_CODE = {c[0]: c[1] for c in CURRENCIES}

# ---- candidate social / saved / alerts
CONN, seen_pairs = [], set()
for _ in range(400):
    if len(CONN) >= 110:
        break
    a = pick(CANDS)
    peers = [c for c in CANDS if c['id'] != a['id'] and (c['track'] == a['track'] or c['live'] == a['live'])]
    b = pick(peers)
    key = frozenset((a['id'], b['id']))
    if key in seen_pairs:
        continue
    seen_pairs.add(key)
    CONN.append((a['id'], b['id'], wpick([('accepted', 70), ('pending', 25), ('removed', 5)]),
                 rand_dt(max(a['created'], b['created']) + dt.timedelta(hours=2), NOW)))
ins('Candidate_Connection', ['candidate_id', 'connected_candidate_id', 'status', 'connected_at'], CONN)

FOLLOW = []
for c in CANDS:
    if c['status'] != 'active':
        continue
    wts = [(co, (3 if co['country'] == c['live'] else 1) * (3 if c['track'] in co['tracks'] else 1)) for co in COMPANIES]
    got = set()
    for _ in range(R.randint(2, 6)):
        got.add(wpick(wts)['id'])
    for cid in got:
        FOLLOW.append((c['id'], cid, rand_dt(c['created'] + dt.timedelta(hours=1), NOW)))
ins('Follow_Company', ['candidate_id', 'company_id', 'followed_at'], FOLLOW)

viewed_by = {}
for jid, cid, t in VIEWS:
    viewed_by.setdefault(cid, []).append((jid, t))
SAVED = []
for c in CANDS:
    opts = [(jid, t) for jid, t in viewed_by.get(c['id'], []) if (c['id'], jid) not in APP_BY]
    for jid, t in R.sample(opts, min(len(opts), R.randint(0, 4))):
        SAVED.append((c['id'], jid, min(NOW, t + dt.timedelta(minutes=R.randint(1, 30)))))
ins('Saved_Job', ['candidate_id', 'job_id', 'saved_at'], list({(s[0], s[1]): s for s in SAVED}.values()))
ALERTS = []
for c in CANDS:
    if c['status'] == 'active' and chance(0.4):
        ALERTS.append((c['id'], c['title'].split(' (')[0][:100], JCAT[T[c['track']][0]], pick(CITY_BY_COUNTRY[c['live']]), wpick([('weekly', 65), ('daily', 35)])))
ins('Job_Alert', ['candidate_id', 'keywords', 'category_id', 'city_id', 'frequency'], ALERTS)

# ---- applications
def cover(c, j):
    sk = ', '.join(SKILL_NAME[s] for s in c['skills'][:3])
    exp = f"With {c['years']} years of experience" if c['years'] else 'As a recent graduate'
    return (f"Dear Hiring Team at {CO[j['co']]['name']}, I am excited to apply for the {j['title']} position. {exp} and hands-on work in {sk}, "
            f"I believe I can contribute quickly. Kind regards, {c['fn']} {c['ln']}")

APP_ROWS, HIST, ANS, REJ_ROWS, NOTE_ROWS = [], [], [], [], []
for a in APPS:
    j, c = JOB[a['job']], CAND[a['cand']]
    APP_ROWS.append((a['id'], a['job'], a['cand'], RES_PRIMARY.get(a['cand']), a['final'], a['source'],
                     cover(c, j) if chance(0.55) else None, a['applied'], a['prev']))
    for st, t, by, note in a['hist']:
        HIST.append((a['id'], st, by, t, note))
    for qid, kind, text in JOB_QS[j['id']]:
        if kind == 'yesno':
            if c['live'] == j['country'] or (j['country'] in GULF and c['live'] in GULF):
                ans = 'Yes'
            elif j['country'] in GULF:
                ans = 'Yes, with employer visa sponsorship' if chance(0.85) else 'No'
            else:
                ans = 'Yes' if c['nat'] == 1 else 'No - requires a work permit'
        elif 'notice' in text:
            ans = pick(['Immediately', '2 weeks', '30 days', '30 days', '60 days', '90 days']) if c['years'] else 'Immediately'
        elif 'years of experience' in text:
            n = max(0, c['years'] - R.randint(0, 2))
            ans = f"{n} years" if n else 'Less than 1 year'
        else:
            ans = f"{nice(CAND_EXP[c['id']] / USD_PER[j['cur']])} {CUR_CODE[j['cur']]}"
        ANS.append((a['id'], qid, ans))
    if a['reject']:
        REJ_ROWS.append((a['id'], a['reject'][0], a['reject'][1]))
    if len(a['hist']) >= 2 and chance(0.55):
        t0 = a['hist'][1][1]
        for _ in range(R.randint(1, 2)):
            NOTE_ROWS.append((a['id'], j['recruiter'], pick(NOTES), min(NOW, t0 + dt.timedelta(hours=R.randint(1, 60)))))
ins('Application', ['application_id', 'job_id', 'candidate_id', 'resume_id', 'status_id', 'source_id', 'cover_letter', 'applied_at', 'previous_application_id'],
    APP_ROWS, 'application_id')
HIST.sort(key=lambda h: (h[0], h[3]))
ins('Application_Status_History', ['application_id', 'status_id', 'changed_by', 'changed_at', 'note'], HIST)
ins('Application_Answer', ['application_id', 'question_id', 'answer_text'], ANS)
ins('Rejection_Reason', ['application_id', 'reason_text', 'rejected_by'], REJ_ROWS)
ins('Recruiter_Note', ['application_id', 'recruiter_id', 'note_text', 'created_at'], NOTE_ROWS)

# ---- assessments
TPL_ROWS, QROWS, TPL_Q = [], [], {}
for key, tpl in sorted(TEMPLATES.items(), key=lambda kv: kv[1]['id']):
    TPL_ROWS.append((tpl['id'], tpl['co'], tpl['by'], tpl['title'], f"Short online screening for {tpl['title'].replace(' Screening Test', '')} candidates.",
                     tpl['minutes'], tpl['total'], round(tpl['total'] * 0.6), tpl['created'], True))
    TPL_Q[tpl['id']] = []
    for text, kind, diff, marks in tpl['questions']:
        QROWS.append((len(QROWS) + 1, tpl['id'], text, kind, diff, marks, 'B' if kind == 'multiple_choice' else 'See rubric', tpl['created']))
        TPL_Q[tpl['id']].append((len(QROWS), marks, kind))
ins('Assessment_Template', ['assessment_id', 'company_id', 'created_by', 'assessment_title', 'description', 'duration_minutes', 'total_marks',
                            'passing_score', 'created_at', 'is_active'], TPL_ROWS, 'assessment_id')
ins('Assessment_Question', ['question_id', 'assessment_id', 'question_text', 'question_type', 'difficulty_level', 'marks', 'correct_answer', 'created_at'],
    QROWS, 'question_id')
ATT, ASNS, ARES = [], [], []
for a in APPS:
    at = a['attempt']
    if not at:
        continue
    aid = len(ATT) + 1
    ATT.append((aid, at['tpl']['id'], a['id'], at['start'], at['sub'], at['status'], 1))
    if at['status'] == 'submitted':
        for (qid, marks, kind), got in zip(TPL_Q[at['tpl']['id']], at['awards']):
            ASNS.append((aid, qid, 'B' if kind == 'multiple_choice' else 'Candidate answer submitted.', got, got >= marks * 0.6, at['sub']))
        ARES.append((aid, at['total'], at['pct'], at['passed'], at['sub'] + dt.timedelta(hours=R.randint(1, 20)), 'completed'))
ins('Candidate_Assessment_Attempt', ['attempt_id', 'assessment_id', 'application_id', 'started_at', 'submitted_at', 'attempt_status', 'attempt_number'],
    ATT, 'attempt_id')
ins('Assessment_Answer', ['attempt_id', 'question_id', 'answer_text', 'marks_awarded', 'is_correct', 'submitted_at'], ASNS)
ins('Assessment_Result', ['attempt_id', 'total_score', 'percentage', 'passed', 'evaluated_at', 'evaluation_status'],
    [(r[0], r[1], r[2], r[3], min(NOW, r[4]), r[5]) for r in ARES])

# ---- interviews
IV, PANEL, FB = [], [], []
GOOD = ['Clear thinking and solid fundamentals.', 'Communicates well and answered with concrete examples.', 'Strong match for the team.']
MID = ['Decent answers but needs more depth.', 'Good attitude, some gaps in the core stack.']
BAD = ['Struggled with the core questions.', 'Experience does not match the seniority of the role.', 'Unclear motivation for the move.']
for a in APPS:
    j = JOB[a['job']]
    for iv in a['interviews']:
        prev = None
        if iv['cancelled_first']:
            IV.append((len(IV) + 1, a['id'], iv['round'], iv['sched'] - dt.timedelta(hours=R.randint(6, 20)), iv['mode'], None, None, 'cancelled', None))
            prev = len(IV)
        link = f"https://meet.example.com/{a['id']}-{iv['round']}-{''.join(R.choices('abcdefghjkmnpqrstuvwxyz23456789', k=6))}" if iv['mode'] == 'online' else None
        IV.append((len(IV) + 1, a['id'], iv['round'], iv['sched'], iv['mode'], link, j['branch'] if iv['mode'] == 'in_person' else None, iv['status'], prev))
        iid = len(IV)
        for k, r in enumerate(iv['panel']):
            PANEL.append((iid, r, 'chair' if k == 0 else 'member'))
            if iv['status'] == 'completed':
                if iv['passed']:
                    rating, rec, com = R.choice([4, 4, 5]), wpick([('hire', 65), ('consider', 35)]), pick(GOOD)
                else:
                    rating = R.choice([1, 2, 2, 3])
                    rec = wpick([('reject', 70), ('consider', 20), ('undecided', 10)])
                    com = pick(BAD if rating <= 2 else MID)
                FB.append((iid, r, rating, com, rec))
ins('Interview', ['interview_id', 'application_id', 'round_id', 'scheduled_at', 'mode', 'meeting_link', 'branch_id', 'status', 'previous_interview_id'],
    IV, 'interview_id')
ins('Interview_Panel', ['interview_id', 'recruiter_id', 'panel_role'], PANEL)
ins('Interview_Feedback', ['interview_id', 'recruiter_id', 'rating', 'comments', 'recommendation'], FB)

# ---- offers / contracts / background checks
OFF, CON, BG = [], [], []
PROVIDERS = ['VerifyPro MENA', 'ClearCheck Gulf', 'TrustLine Screening']
for a in APPS:
    o = a['offer']
    if not o:
        continue
    j = JOB[a['job']]
    OFF.append((len(OFF) + 1, a['id'], j['cur'], o['salary'], o['start'], o['expiry'], o['status'], o['by']))
    oid = len(OFF)
    if a['contract']:
        k = a['contract']
        CON.append((len(CON) + 1, oid, k['type'], k['start'], k['end'], k['signed']))
    if chance(0.6):
        if a['final'] == 6:
            BG.append((a['id'], pick(PROVIDERS), 'passed', 'No adverse findings.', o['date'] + dt.timedelta(days=R.uniform(1, 3))))
        elif o['status'] == 'pending':
            BG.append((a['id'], pick(PROVIDERS), pick(['requested', 'in_progress']), None, None))
        else:
            BG.append((a['id'], pick(PROVIDERS), 'completed', 'Report delivered.', o['date'] + dt.timedelta(days=R.uniform(1, 3))))
ins('Offer', ['offer_id', 'application_id', 'currency_id', 'offered_salary', 'start_date', 'expiry_date', 'status', 'issued_by'], OFF, 'offer_id')
ins('Employment_Contract', ['contract_id', 'offer_id', 'contract_type', 'start_date', 'end_date', 'signed_at'], CON, 'contract_id')
ins('Background_Check', ['application_id', 'provider', 'status', 'result', 'checked_at'], BG)

# ---- referrals
REF2 = []
for a in APPS:
    if a['source'] != 3:
        continue
    c = CAND[a['cand']]
    peers = [p for p in CANDS if p['id'] != c['id'] and p['track'] == c['track'] and p['created'] < a['applied'] - dt.timedelta(hours=3)]
    if not peers:
        continue
    r = pick(peers)
    t = max(a['applied'] - dt.timedelta(hours=R.randint(1, 72)), c['created'] + dt.timedelta(hours=1), r['created'] + dt.timedelta(hours=1))
    REF2.append((r['id'], c['id'], a['job'], 'accepted' if a['final'] in (4, 5, 6) else wpick([('pending', 60), ('accepted', 25), ('expired', 15)]), min(t, a['applied'])))
ins('Referral', ['referrer_id', 'referred_id', 'job_id', 'status', 'created_at'], REF2)
VIEWS.sort(key=lambda v: v[2])
ins('Job_View', ['job_id', 'candidate_id', 'viewed_at'], VIEWS)

# ================================================================== emit SQL (activity, support, billing)
STATUS_NAME = {s[0]: s[1] for s in STATUSES}
REC_NAME = {r[0]: r[6] for r in RECRUITER_ROWS}
def read_flag(t):
    return t < NOW - dt.timedelta(days=3) and chance(0.9) or chance(0.35)

# ---- notifications and audit log
NOTIF, AUDIT = [], []
for a in APPS:
    j, c = JOB[a['job']], CAND[a['cand']]
    for st, t, by, note in a['hist'][1:]:
        NOTIF.append((c['id'], 'application_status', f"Your application for {j['title']} at {CO[j['co']]['name']} is now: {STATUS_NAME[st]}.", read_flag(t), t))
        if by != c['id'] and chance(0.4):
            AUDIT.append((by, 'update_status', 'application', a['id'], t))
    if chance(0.5):
        NOTIF.append((j['recruiter'], 'new_application', f"{c['fn']} {c['ln']} applied for {j['title']}.", read_flag(a['applied']), a['applied'] + dt.timedelta(minutes=1)))
    for iv in a['interviews']:
        t = max(a['applied'] + dt.timedelta(hours=1), min(NOW, iv['sched']) - dt.timedelta(days=1))
        NOTIF.append((c['id'], 'interview_scheduled', f"Interview scheduled for {j['title']} on {iv['sched']:%d %b %Y at %H:%M}.", read_flag(t), t))
for j in JOBS:
    AUDIT.append((j['recruiter'], 'create', 'job_posting', j['id'], work_dt(j['posted'], 8, 11)))
ins('Notification', ['user_id', 'type', 'message', 'is_read', 'created_at'], NOTIF)

# ---- login history
DEVICES = ['Chrome on Windows 11', 'Safari on iPhone', 'Chrome on Android', 'Firefox on Windows 10', 'Edge on Windows 11', 'Safari on macOS']
LOGINS = []
for u in USERS:
    n = {1: 8, 2: 8, 3: 10, 4: R.randint(2, 8), 5: R.randint(8, 16), 6: R.randint(8, 16)}[u['role']]
    start = max(u['created'], START)
    for _ in range(n):
        LOGINS.append((u['id'], f"{pick(['203.0.113', '198.51.100', '192.0.2'])}.{R.randint(1, 254)}", pick(DEVICES), rand_dt(start, NOW)))
ins('Login_History', ['user_id', 'ip_address', 'device', 'login_time'], LOGINS)

# ---- company verification, reviews, talent pools
VER = []
for c in COMPANIES:
    ok = chance(0.92)
    VER.append((c['id'], f"verification/{clean(c['name'])}_commercial_registration.pdf", 'approved' if ok else 'pending',
                pick(ADMIN_IDS[:2]) if ok else None, work_dt(START.date() + dt.timedelta(days=R.randint(1, 4))) if ok else None))
    if ok:
        AUDIT.append((VER[-1][3], 'approve', 'company_verification', len(VER), VER[-1][4]))
ins('Company_Verification', ['company_id', 'document_path', 'status', 'verified_by', 'verified_at'], VER)
ins('Audit_Log', ['user_id', 'action', 'table_name', 'record_id', 'occurred_at'], sorted(AUDIT, key=lambda x: x[4]))

CQ = {c['id']: R.uniform(2.9, 4.4) for c in COMPANIES}
REV_T = {5: 'Great place to grow', 4: 'Good culture and a fair process', 3: 'Average experience', 2: 'Disappointing hiring process', 1: 'Would not recommend'}
REV_C = {5: 'Professional recruiters, clear feedback and a fast process.', 4: 'Interviewers were prepared and respectful of my time.',
         3: 'Process was fine but communication was slow at times.', 2: 'Long gaps between rounds and little feedback.', 1: 'Unclear process and no response after the interview.'}
REVIEWS = []
for a in APPS:
    done = [iv for iv in a['interviews'] if iv['status'] == 'completed']
    if done and chance(0.22):
        j = JOB[a['job']]
        t = done[-1]['sched'] + dt.timedelta(days=R.uniform(1, 10))
        if t <= NOW:
            r = max(1, min(5, int(round(CQ[j['co']] + R.gauss(0, 0.8)))))
            REVIEWS.append((j['co'], a['cand'], r, REV_T[r], REV_C[r], t))
ins('Company_Review', ['company_id', 'candidate_id', 'rating', 'title', 'comment', 'created_at'], REVIEWS)

POOLS, POOL_C = [], []
for c in COMPANIES:
    if len(c['jobs']) < 3:
        continue
    pid = len(POOLS) + 1
    head = c['recruiters'][0]
    POOLS.append((pid, c['id'], pick(['Silver Medalists', 'Future Hires', 'Strong Pipeline Q4']), 'Candidates who interviewed well and could fit later openings.', head))
    cands = {}
    for a in APPS:
        if JOB[a['job']]['co'] == c['id'] and a['final'] in (7, 8, 9) and any(iv['status'] == 'completed' for iv in a['interviews']):
            cands.setdefault(a['cand'], a['hist'][-1][1])
    for cid, t in list(cands.items())[:6]:
        POOL_C.append((pid, cid, head, min(NOW, t + dt.timedelta(days=1))))
ins('Talent_Pool', ['pool_id', 'company_id', 'name', 'description', 'created_by'], POOLS, 'pool_id')
ins('Talent_Pool_Candidate', ['pool_id', 'candidate_id', 'added_by', 'added_at'], POOL_C)

pub = [j for j in JOBS if j['status'] == 'published']
REPORTS = [(j['id'], pick([c['id'] for c in CANDS if c['status'] == 'active']), reason, st, rv)
           for j, (reason, st, rv) in zip(R.sample(pub, 4), [('Asks applicants to pay a registration fee.', 'dismissed', ADMIN_IDS[2]),
            ('Duplicate of another posting.', 'resolved', ADMIN_IDS[3]), ('Salary range looks misleading.', 'investigating', ADMIN_IDS[2]),
            ('Job description copied from another company.', 'pending', None)])]
ins('Job_Report', ['job_id', 'reporter_id', 'reason', 'status', 'reviewed_by'], REPORTS)

# ---- messages
MSG, ATTACH = [], []
def add_msg(sender, receiver, app, body, t, parent=None):
    if t > NOW:
        return None
    MSG.append((len(MSG) + 1, sender, receiver, app, body, t, not (t > NOW - dt.timedelta(days=2) and chance(0.5)), parent))
    return len(MSG)
for a in APPS:
    if len(a['hist']) < 2 or not chance(0.6):
        continue
    j, c = JOB[a['job']], CAND[a['cand']]
    rec = j['recruiter']
    m1 = add_msg(rec, c['id'], a['id'], f"Hello {c['fn']}, thank you for applying for the {j['title']} role at {CO[j['co']]['name']}. We would like to arrange a short introductory call. Are you available this week?",
                 a['hist'][1][1] + dt.timedelta(hours=R.randint(1, 5)))
    if not m1:
        continue
    m2 = add_msg(c['id'], rec, a['id'], f"Hello {REC_NAME[rec]}, thank you for getting back to me. I am available on most afternoons, please let me know what suits you.",
                 MSG[m1 - 1][5] + dt.timedelta(hours=R.randint(1, 20)), m1) if chance(0.8) else None
    if m2:
        m3 = add_msg(rec, c['id'], a['id'], 'Great, I have sent a calendar invite. Please confirm when you can.', MSG[m2 - 1][5] + dt.timedelta(hours=R.randint(1, 10)), m2) if chance(0.5) else None
        if m3 and chance(0.2):
            pass
    if a['offer']:
        mo = add_msg(rec, c['id'], a['id'], 'Please find the offer letter attached. Let us know if you have any questions.', a['offer']['date'] + dt.timedelta(hours=1))
        if mo:
            ATTACH.append((mo, f"attachments/offer_letter_{a['id']}.pdf", 'application/pdf'))
    elif m2 and chance(0.08):
        ATTACH.append((m2, f"attachments/cv_updated_{c['id']}.pdf", 'application/pdf'))
ins('Message', ['message_id', 'sender_id', 'receiver_id', 'application_id', 'body', 'sent_at', 'is_read', 'parent_message_id'], MSG, 'message_id')
ins('Message_Attachment', ['message_id', 'file_path', 'file_type'], ATTACH)

TEMPL = []
for c in COMPANIES:
    TEMPL += [(c['id'], 'Application Received', 'We received your application',
               'Hello {{candidate_name}}, thank you for applying for {{job_title}} at ' + c['name'] + '. Our team will review your profile and get back to you.'),
              (c['id'], 'Interview Invitation', 'Interview invitation: {{job_title}}',
               'Hello {{candidate_name}}, we would like to invite you to an interview on {{date}}. Please confirm your availability.'),
              (c['id'], 'Not Moving Forward', 'Update on your application',
               'Hello {{candidate_name}}, thank you for your time. We have decided to move forward with other candidates for {{job_title}}.')]
ins('Email_Template', ['company_id', 'name', 'subject', 'body'], TEMPL)

# ---- support tickets and replies
SUBJ = ['Cannot upload my CV', 'Verification email not received', 'How do I withdraw an application?', 'Job posting shows the wrong salary currency',
        'Update company logo', 'Interview link not working', 'Change my registered phone number', 'Invoice request for last payment']
TICKETS, REPLIES = [], []
for _ in range(25):
    u = pick([u for u in USERS if u['role'] in (4, 5) and u['status'] == 'active'])
    created = rand_dt(u['created'] + dt.timedelta(hours=2), NOW - dt.timedelta(hours=2))
    age = (NOW - created).days
    st = 'open' if age < 3 else wpick([('in_progress', 20), ('resolved', 40), ('closed', 40)])
    admin = pick(ADMIN_IDS[2:]) if st != 'open' or chance(0.5) else None
    TICKETS.append((len(TICKETS) + 1, u['id'], admin, pick(SUBJ), st, wpick([('low', 20), ('normal', 55), ('high', 20), ('urgent', 5)]), created))
    if admin and st != 'open':
        t1 = created + dt.timedelta(hours=R.randint(1, 30))
        REPLIES.append((len(TICKETS), admin, 'Thanks for reaching out. We are looking into this and will update you shortly.', t1))
        if st in ('resolved', 'closed'):
            REPLIES.append((len(TICKETS), admin, 'This should now be fixed. Please let us know if you still see the problem.', t1 + dt.timedelta(hours=R.randint(2, 48))))
ins('Support_Ticket', ['ticket_id', 'user_id', 'assigned_admin_id', 'subject', 'status', 'priority', 'created_at'], TICKETS, 'ticket_id')
ins('Ticket_Reply', ['ticket_id', 'user_id', 'body', 'sent_at'], [r for r in REPLIES if r[3] <= NOW])

# ---- career articles
ARTS = [('How to prepare for a data engineering interview', 'Data & Analytics', 'Review SQL joins, window functions and pipeline design, and be ready to explain one project end to end.'),
        ('Writing a bilingual Arabic and English CV', 'CV Tips', 'Keep one clear English CV for most Gulf employers and add an Arabic version when the role requires it.'),
        ('Understanding end-of-service benefits in the Gulf', 'Careers in the Gulf', 'Ask your employer how end-of-service benefits are calculated and confirm it in writing in your contract.'),
        ('Negotiating a job offer', 'Salary', 'Compare the full package, including housing, flights and insurance, not only the monthly salary.'),
        ('Working remotely for a Gulf employer from Egypt', 'Remote Work', 'Agree on working hours, payment currency and equipment before accepting a remote role.'),
        ('Preparing for an online technical assessment', 'Interviews', 'Read each question twice, manage your time and test your code with edge cases before submitting.'),
        ('Moving countries for work: a checklist', 'Relocation', 'Confirm visa sponsorship, medical checks and start dates before resigning from your current job.'),
        ('Building a portfolio that recruiters read', 'CV Tips', 'Lead with two strong projects, explain your role clearly and link to working code.')]
ART_ROWS, COMMENTS = [], []
for i, (title, cat, body) in enumerate(ARTS, 1):
    ART_ROWS.append((i, pick(ADMIN_IDS[1:]), title, body + ' This guide gives general advice only.', cat, work_dt((START + dt.timedelta(days=R.randint(3, 85))).date())))
ins('Career_Article', ['article_id', 'author_id', 'title', 'body', 'category', 'published_at'], ART_ROWS, 'article_id')
CTXT = ['Very helpful, thank you!', 'Could you write about interviews in Saudi Arabia next?', 'This matches what I saw in my last interview.', 'Great tips for fresh graduates.']
for _ in range(20):
    art = pick(ART_ROWS)
    c = pick(CANDS)
    t = rand_dt(max(art[5], c['created']) + dt.timedelta(hours=1), NOW)
    parent = None
    if COMMENTS and chance(0.25):
        p = pick([x for x in COMMENTS if x[1] == art[0]] or [None])
        if p and p[4] < t:
            parent = p[0]
    COMMENTS.append((len(COMMENTS) + 1, art[0], c['id'], pick(CTXT), t, parent))
ins('Article_Comment', ['comment_id', 'article_id', 'user_id', 'body', 'created_at', 'parent_comment_id'],
    [(x[0], x[1], x[2], x[3], x[4], x[5]) for x in COMMENTS], 'comment_id')

# ---- billing
PLANS = [(1, 'Starter', 99.0, 10, 30, 5), (2, 'Growth', 299.0, 10, 90, 25), (3, 'Enterprise', 899.0, 10, 365, 100)]
ins('Subscription_Plan', ['plan_id', 'name', 'price', 'currency_id', 'duration_days', 'max_job_posts'], PLANS, 'plan_id')
VAT = {1: 0.14, 2: 0.15, 3: 0.05, 4: 0.0, 5: 0.0, 6: 0.05, 7: 0.10, 8: 0.16, 9: 0.20}
PAY_M = {1: ['Credit Card', 'Bank Transfer', 'Fawry'], 2: ['Credit Card', 'Mada', 'Bank Transfer'], 'other': ['Credit Card', 'Bank Transfer', 'Apple Pay']}
SUBS, PAYS, INVS = [], [], []
for c in COMPANIES:
    plan = PLANS[0] if len(c['jobs']) <= 5 else PLANS[1] if len(c['jobs']) <= 25 else PLANS[2]
    s0 = START.date() + dt.timedelta(days=R.randint(0, 4))
    s = s0
    while s <= TODAY:
        end = s + dt.timedelta(days=plan[4])
        SUBS.append((len(SUBS) + 1, c['id'], plan[0], s, end, 'active' if end >= TODAY else 'expired'))
        paid = work_dt(s)
        PAYS.append((len(SUBS), plan[2], pick(PAY_M.get(c['country'], PAY_M['other'])), paid, f"TXN-{TODAY.year}-{R.randint(10**7, 10**8 - 1)}"))
        INVS.append((len(PAYS), f"INV-{TODAY.year}-{len(PAYS):05d}", paid + dt.timedelta(minutes=5), round(plan[2] * VAT.get(c['country'], 0), 2)))
        s = end
ins('Company_Subscription', ['subscription_id', 'company_id', 'plan_id', 'start_date', 'end_date', 'status'], SUBS, 'subscription_id')
ins('Payment', ['payment_id', 'subscription_id', 'amount', 'method', 'paid_at', 'transaction_ref'], [(i, *p) for i, p in enumerate(PAYS, 1)], 'payment_id')
ins('Invoice', ['payment_id', 'invoice_number', 'issued_at', 'tax_amount'], INVS)

# ---- finish
for table, col in SEQS:
    OUT.append(f"SELECT setval(pg_get_serial_sequence('{table}', '{col}'), COALESCE(MAX({col}), 1)) FROM {table};")
OUT.append('\nCOMMIT;\n')
with open(args.out, 'w', encoding='utf-8', newline='\n') as f:
    f.write('\n'.join(OUT))
print(f"Wrote {args.out}  (anchor {TODAY}, window {START.date()} -> {TODAY})")
print(f"  companies {len(COMPANIES)} | recruiters {len(RECRUITER_ROWS)} | candidates {len(CANDS)} | jobs {len(JOBS)} | "
      f"applications {len(APPS)} | interviews {len(IV)} | offers {len(OFF)} | hires {len(CON)} | views {len(VIEWS)}")
