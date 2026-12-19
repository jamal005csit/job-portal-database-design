// Groups the raw tables into ~6 domain cards. Matching is case-insensitive;
// tables listed here that don't exist in your DB are simply skipped, and any
// table not in a group lands in an automatic "Other" card.
export const GROUPS = [
  { id: 'jobs', title: 'Jobs', icon: 'briefcase', primary: 'job_posting',
    description: 'Job postings with details and requirements.',
    tables: ['job_posting', 'job_skill', 'job_view', 'experience_level'] },
  { id: 'companies', title: 'Companies', icon: 'building', primary: 'company',
    description: 'Companies that post jobs and hire talent.',
    tables: ['company', 'branch', 'company_review', 'follow_company'] },
  { id: 'users', title: 'Users', icon: 'users', primary: 'user',
    description: 'Registered users and candidates.',
    tables: ['user', 'candidate', 'candidate_skill'] },
  { id: 'applications', title: 'Applications', icon: 'file', primary: 'application',
    description: 'Applications, pipeline stages, interviews, offers and contracts.',
    tables: ['application', 'application_status', 'application_source', 'interview', 'offer', 'employment_contract'] },
  { id: 'skills', title: 'Skills', icon: 'star', primary: 'skill',
    description: 'Skills required by jobs and held by candidates.',
    tables: ['skill', 'job_skill', 'candidate_skill'] },
  { id: 'locations', title: 'Locations', icon: 'pin', primary: 'city',
    description: 'Addresses, cities and countries.',
    tables: ['address', 'city', 'country', 'branch'] },
];
