# ERD coverage: where each of the 432 columns appears

Every column of the 84-table database appears in the ERD. Foreign keys are drawn as relationships. The 13 link tables are drawn as M:N relationships, and their columns become relationship attributes.

| # | Table | Column | Shown in the ERD as |
|---|---|---|---|
| 1 | Admin | access_level | simple attribute |
| 2 | Admin | admin_id | key attribute; also the "is a" relationship to User |
| 3 | Admin | department | simple attribute |
| 4 | Audit_Log | action | simple attribute |
| 5 | Audit_Log | audit_id | key attribute |
| 6 | Audit_Log | occurred_at | simple attribute |
| 7 | Audit_Log | record_id | simple attribute |
| 8 | Audit_Log | table_name | simple attribute |
| 9 | Audit_Log | user_id | relationship "has" (User 1 : M Audit_Log) |
| 10 | Login_History | device | simple attribute |
| 11 | Login_History | ip_address | simple attribute |
| 12 | Login_History | log_id | partial key |
| 13 | Login_History | login_time | simple attribute |
| 14 | Login_History | user_id | relationship "logs in" (User 1 : M Login_History) |
| 15 | Notification | created_at | simple attribute |
| 16 | Notification | is_read | simple attribute |
| 17 | Notification | message | simple attribute |
| 18 | Notification | notification_id | key attribute |
| 19 | Notification | type | simple attribute |
| 20 | Notification | user_id | relationship "has" (User 1 : M Notification) |
| 21 | Permission | description | simple attribute |
| 22 | Permission | name | simple attribute |
| 23 | Permission | permission_id | key attribute |
| 24 | Role | description | simple attribute |
| 25 | Role | name | simple attribute |
| 26 | Role | parent_role_id | relationship "parent of" (Role 1 : M Role) |
| 27 | Role | role_id | key attribute |
| 28 | Role_Permission | granted_at | relationship attribute of "grants" (simple attribute) |
| 29 | Role_Permission | permission_id | relationship "grants" (Role , Permission) |
| 30 | Role_Permission | role_id | relationship "grants" (Role , Permission) |
| 31 | User | created_at | simple attribute |
| 32 | User | email | simple attribute |
| 33 | User | password_hash | simple attribute |
| 34 | User | phone | simple attribute |
| 35 | User | role_id | relationship "has" (Role 1 : M User) |
| 36 | User | status | simple attribute |
| 37 | User | user_id | key attribute |
| 38 | Address | address_id | key attribute |
| 39 | Address | city_id | relationship "has" (City 1 : M Address) |
| 40 | Address | postal_code | simple attribute |
| 41 | Address | street | simple attribute |
| 42 | City | city_id | key attribute |
| 43 | City | country_id | relationship "has" (Country 1 : M City) |
| 44 | City | name | simple attribute |
| 45 | Country | country_id | key attribute |
| 46 | Country | iso_code | simple attribute |
| 47 | Country | name | simple attribute |
| 48 | Country | phone_code | simple attribute |
| 49 | Currency | code | simple attribute |
| 50 | Currency | currency_id | key attribute |
| 51 | Currency | name | simple attribute |
| 52 | Currency | symbol | simple attribute |
| 53 | Employment_Type | name | simple attribute |
| 54 | Employment_Type | type_id | key attribute |
| 55 | Experience_Level | level_id | key attribute |
| 56 | Experience_Level | max_years | component of composite "years" |
| 57 | Experience_Level | min_years | component of composite "years" |
| 58 | Experience_Level | name | simple attribute |
| 59 | Industry | industry_id | key attribute |
| 60 | Industry | name | simple attribute |
| 61 | Industry | parent_industry_id | relationship "parent of" (Industry 1 : M Industry) |
| 62 | Language | iso_code | simple attribute |
| 63 | Language | language_id | key attribute |
| 64 | Language | name | simple attribute |
| 65 | Candidate | address_id | relationship "has" (Address 1 : M Candidate) |
| 66 | Candidate | availability_date | simple attribute |
| 67 | Candidate | birth_date | simple attribute |
| 68 | Candidate | candidate_id | key attribute; also the "is a" relationship to User |
| 69 | Candidate | expected_salary | simple attribute |
| 70 | Candidate | first_name | component of composite "name" |
| 71 | Candidate | gender | simple attribute |
| 72 | Candidate | headline | simple attribute |
| 73 | Candidate | last_name | component of composite "name" |
| 74 | Candidate | nationality_id | relationship "nationality" (Country 1 : M Candidate) |
| 75 | Candidate | summary | simple attribute |
| 76 | Candidate_Certification | candidate_id | relationship "holds" (Candidate , Certification) |
| 77 | Candidate_Certification | certification_id | relationship "holds" (Candidate , Certification) |
| 78 | Candidate_Certification | credential_url | relationship attribute of "holds" (simple attribute) |
| 79 | Candidate_Certification | expiry_date | relationship attribute of "holds" (component of composite "validity") |
| 80 | Candidate_Certification | issue_date | relationship attribute of "holds" (component of composite "validity") |
| 81 | Candidate_Connection | candidate_id | relationship "connects with" (Candidate , Candidate) |
| 82 | Candidate_Connection | connected_at | relationship attribute of "connects with" (simple attribute) |
| 83 | Candidate_Connection | connected_candidate_id | relationship "connects with" (Candidate , Candidate) |
| 84 | Candidate_Connection | status | relationship attribute of "connects with" (simple attribute) |
| 85 | Candidate_Language | candidate_id | relationship "speaks" (Candidate , Language) |
| 86 | Candidate_Language | language_id | relationship "speaks" (Candidate , Language) |
| 87 | Candidate_Language | proficiency_level | relationship attribute of "speaks" (simple attribute) |
| 88 | Candidate_Skill | candidate_id | relationship "has skill" (Candidate , Skill) |
| 89 | Candidate_Skill | proficiency | relationship attribute of "has skill" (simple attribute) |
| 90 | Candidate_Skill | skill_id | relationship "has skill" (Candidate , Skill) |
| 91 | Candidate_Skill | years_of_experience | relationship attribute of "has skill" (simple attribute) |
| 92 | Certification | certification_id | key attribute |
| 93 | Certification | issuing_organization | simple attribute |
| 94 | Certification | name | simple attribute |
| 95 | Degree_Level | degree_level_id | key attribute |
| 96 | Degree_Level | name | simple attribute |
| 97 | Education | candidate_id | relationship "studied" (Candidate 1 : M Education) |
| 98 | Education | degree_level_id | relationship "has" (Degree_Level 1 : M Education) |
| 99 | Education | education_id | partial key |
| 100 | Education | end_date | component of composite "period" |
| 101 | Education | field_of_study | simple attribute |
| 102 | Education | gpa | simple attribute |
| 103 | Education | institution_id | relationship "has" (Institution 1 : M Education) |
| 104 | Education | start_date | component of composite "period" |
| 105 | Follow_Company | candidate_id | relationship "follows" (Candidate , Company) |
| 106 | Follow_Company | company_id | relationship "follows" (Candidate , Company) |
| 107 | Follow_Company | followed_at | relationship attribute of "follows" (simple attribute) |
| 108 | Institution | city_id | relationship "has" (City 1 : M Institution) |
| 109 | Institution | institution_id | key attribute |
| 110 | Institution | name | simple attribute |
| 111 | Institution | type | simple attribute |
| 112 | Job_Alert | alert_id | key attribute |
| 113 | Job_Alert | candidate_id | relationship "has" (Candidate 1 : M Job_Alert) |
| 114 | Job_Alert | category_id | relationship "has" (Job_Category 1 : M Job_Alert) |
| 115 | Job_Alert | city_id | relationship "has" (City 1 : M Job_Alert) |
| 116 | Job_Alert | frequency | simple attribute |
| 117 | Job_Alert | keywords | multivalued attribute |
| 118 | Project | candidate_id | relationship "built" (Candidate 1 : M Project) |
| 119 | Project | description | simple attribute |
| 120 | Project | end_date | component of composite "period" |
| 121 | Project | project_id | partial key |
| 122 | Project | start_date | component of composite "period" |
| 123 | Project | title | simple attribute |
| 124 | Project | url | simple attribute |
| 125 | Reference | candidate_id | relationship "gives" (Candidate 1 : M Reference) |
| 126 | Reference | email | simple attribute |
| 127 | Reference | name | simple attribute |
| 128 | Reference | phone | simple attribute |
| 129 | Reference | reference_id | partial key |
| 130 | Reference | relationship | simple attribute |
| 131 | Resume | candidate_id | relationship "has" (Candidate 1 : M Resume) |
| 132 | Resume | file_path | simple attribute |
| 133 | Resume | is_primary | simple attribute |
| 134 | Resume | resume_id | key attribute |
| 135 | Resume | title | simple attribute |
| 136 | Resume | uploaded_at | simple attribute |
| 137 | Saved_Job | candidate_id | relationship "saves" (Candidate , Job_Posting) |
| 138 | Saved_Job | job_id | relationship "saves" (Candidate , Job_Posting) |
| 139 | Saved_Job | saved_at | relationship attribute of "saves" (simple attribute) |
| 140 | Skill | category_id | relationship "has" (Skill_Category 1 : M Skill) |
| 141 | Skill | name | simple attribute |
| 142 | Skill | skill_id | key attribute |
| 143 | Skill_Category | category_id | key attribute |
| 144 | Skill_Category | name | simple attribute |
| 145 | Skill_Category | parent_category_id | relationship "parent of" (Skill_Category 1 : M Skill_Category) |
| 146 | Work_Experience | candidate_id | relationship "worked" (Candidate 1 : M Work_Experience) |
| 147 | Work_Experience | company_name | simple attribute |
| 148 | Work_Experience | description | simple attribute |
| 149 | Work_Experience | end_date | component of composite "period" |
| 150 | Work_Experience | experience_id | partial key |
| 151 | Work_Experience | is_current | derived attribute |
| 152 | Work_Experience | job_title | simple attribute |
| 153 | Work_Experience | start_date | component of composite "period" |
| 154 | Benefit | benefit_id | key attribute |
| 155 | Benefit | description | simple attribute |
| 156 | Benefit | name | simple attribute |
| 157 | Branch | address_id | relationship "has" (Address 1 : M Branch) |
| 158 | Branch | branch_id | key attribute |
| 159 | Branch | company_id | relationship "has" (Company 1 : M Branch) |
| 160 | Branch | is_headquarters | simple attribute |
| 161 | Branch | name | simple attribute |
| 162 | Company | company_id | key attribute |
| 163 | Company | description | simple attribute |
| 164 | Company | founded_year | simple attribute |
| 165 | Company | industry_id | relationship "has" (Industry 1 : M Company) |
| 166 | Company | logo | simple attribute |
| 167 | Company | name | simple attribute |
| 168 | Company | parent_company_id | relationship "parent of" (Company 1 : M Company) |
| 169 | Company | size | simple attribute |
| 170 | Company | website | simple attribute |
| 171 | Company_Benefit | benefit_id | relationship "offers" (Company , Benefit) |
| 172 | Company_Benefit | company_id | relationship "offers" (Company , Benefit) |
| 173 | Company_Review | candidate_id | relationship "has" (Candidate 1 : M Company_Review) |
| 174 | Company_Review | comment | simple attribute |
| 175 | Company_Review | company_id | relationship "has" (Company 1 : M Company_Review) |
| 176 | Company_Review | created_at | simple attribute |
| 177 | Company_Review | rating | simple attribute |
| 178 | Company_Review | review_id | key attribute |
| 179 | Company_Review | title | simple attribute |
| 180 | Company_Verification | company_id | relationship "has" (Company 1 : M Company_Verification) |
| 181 | Company_Verification | document_path | simple attribute |
| 182 | Company_Verification | status | simple attribute |
| 183 | Company_Verification | verification_id | key attribute |
| 184 | Company_Verification | verified_at | simple attribute |
| 185 | Company_Verification | verified_by | relationship "verifies" (Admin 1 : M Company_Verification) |
| 186 | Department | company_id | relationship "has" (Company 1 : M Department) |
| 187 | Department | department_id | key attribute |
| 188 | Department | name | simple attribute |
| 189 | Department | parent_department_id | relationship "parent of" (Department 1 : M Department) |
| 190 | Recruiter | company_id | relationship "has" (Company 1 : M Recruiter) |
| 191 | Recruiter | department_id | relationship "has" (Department 1 : M Recruiter) |
| 192 | Recruiter | job_title | simple attribute |
| 193 | Recruiter | mentor_id | relationship "mentors" (Recruiter 1 : M Recruiter) |
| 194 | Recruiter | recruiter_id | key attribute; also the "is a" relationship to User |
| 195 | Recruiter | supervisor_id | relationship "supervises" (Recruiter 1 : M Recruiter) |
| 196 | Talent_Pool | company_id | relationship "has" (Company 1 : M Talent_Pool) |
| 197 | Talent_Pool | created_by | relationship "creates" (Recruiter 1 : M Talent_Pool) |
| 198 | Talent_Pool | description | simple attribute |
| 199 | Talent_Pool | name | simple attribute |
| 200 | Talent_Pool | pool_id | key attribute |
| 201 | Talent_Pool_Candidate | added_at | relationship attribute of "adds to pool" (simple attribute) |
| 202 | Talent_Pool_Candidate | added_by | relationship "adds to pool" (Talent_Pool , Candidate , Recruiter) |
| 203 | Talent_Pool_Candidate | candidate_id | relationship "adds to pool" (Talent_Pool , Candidate , Recruiter) |
| 204 | Talent_Pool_Candidate | pool_id | relationship "adds to pool" (Talent_Pool , Candidate , Recruiter) |
| 205 | Job_Benefit | benefit_id | relationship "includes" (Job_Posting , Benefit) |
| 206 | Job_Benefit | job_id | relationship "includes" (Job_Posting , Benefit) |
| 207 | Job_Category | category_id | key attribute |
| 208 | Job_Category | name | simple attribute |
| 209 | Job_Category | parent_category_id | relationship "parent of" (Job_Category 1 : M Job_Category) |
| 210 | Job_Posting | branch_id | relationship "has" (Branch 1 : M Job_Posting) |
| 211 | Job_Posting | category_id | relationship "has" (Job_Category 1 : M Job_Posting) |
| 212 | Job_Posting | company_id | relationship "has" (Company 1 : M Job_Posting) |
| 213 | Job_Posting | currency_id | relationship "has" (Currency 1 : M Job_Posting) |
| 214 | Job_Posting | deadline | simple attribute |
| 215 | Job_Posting | description | simple attribute |
| 216 | Job_Posting | job_id | key attribute |
| 217 | Job_Posting | level_id | relationship "has" (Experience_Level 1 : M Job_Posting) |
| 218 | Job_Posting | posted_date | simple attribute |
| 219 | Job_Posting | recruiter_id | relationship "has" (Recruiter 1 : M Job_Posting) |
| 220 | Job_Posting | reposted_from_job_id | relationship "reposted as" (Job_Posting 1 : M Job_Posting) |
| 221 | Job_Posting | salary_max | component of composite "salary" |
| 222 | Job_Posting | salary_min | component of composite "salary" |
| 223 | Job_Posting | status | simple attribute |
| 224 | Job_Posting | title | simple attribute |
| 225 | Job_Posting | type_id | relationship "has" (Employment_Type 1 : M Job_Posting) |
| 226 | Job_Posting | vacancies | simple attribute |
| 227 | Job_Question | is_required | simple attribute |
| 228 | Job_Question | job_id | relationship "asks" (Job_Posting 1 : M Job_Question) |
| 229 | Job_Question | question_id | partial key |
| 230 | Job_Question | question_text | simple attribute |
| 231 | Job_Question | question_type | simple attribute |
| 232 | Job_Report | job_id | relationship "has" (Job_Posting 1 : M Job_Report) |
| 233 | Job_Report | reason | simple attribute |
| 234 | Job_Report | report_id | key attribute |
| 235 | Job_Report | reporter_id | relationship "reports" (User 1 : M Job_Report) |
| 236 | Job_Report | reviewed_by | relationship "reviews" (Admin 1 : M Job_Report) |
| 237 | Job_Report | status | simple attribute |
| 238 | Job_Skill | is_required | relationship attribute of "requires" (simple attribute) |
| 239 | Job_Skill | job_id | relationship "requires" (Job_Posting , Skill) |
| 240 | Job_Skill | min_proficiency | relationship attribute of "requires" (simple attribute) |
| 241 | Job_Skill | skill_id | relationship "requires" (Job_Posting , Skill) |
| 242 | Job_Tag | job_id | relationship "tagged with" (Job_Posting , Tag) |
| 243 | Job_Tag | tag_id | relationship "tagged with" (Job_Posting , Tag) |
| 244 | Job_View | candidate_id | relationship "has" (Candidate 1 : M Job_View) |
| 245 | Job_View | job_id | relationship "has" (Job_Posting 1 : M Job_View) |
| 246 | Job_View | view_id | key attribute |
| 247 | Job_View | viewed_at | simple attribute |
| 248 | Tag | name | simple attribute |
| 249 | Tag | tag_id | key attribute |
| 250 | Application | application_id | key attribute |
| 251 | Application | applied_at | simple attribute |
| 252 | Application | candidate_id | relationship "has" (Candidate 1 : M Application) |
| 253 | Application | cover_letter | simple attribute |
| 254 | Application | job_id | relationship "has" (Job_Posting 1 : M Application) |
| 255 | Application | previous_application_id | relationship "reapplied as" (Application 1 : M Application) |
| 256 | Application | resume_id | relationship "has" (Resume 1 : M Application) |
| 257 | Application | source_id | relationship "has" (Application_Source 1 : M Application) |
| 258 | Application | status_id | relationship "has" (Application_Status 1 : M Application) |
| 259 | Application_Answer | answer_id | partial key |
| 260 | Application_Answer | answer_text | simple attribute |
| 261 | Application_Answer | application_id | relationship "answers" (Application 1 : M Application_Answer) |
| 262 | Application_Answer | question_id | relationship "has" (Job_Question 1 : M Application_Answer) |
| 263 | Application_Source | name | simple attribute |
| 264 | Application_Source | source_id | key attribute |
| 265 | Application_Status | name | simple attribute |
| 266 | Application_Status | sort_order | simple attribute |
| 267 | Application_Status | status_id | key attribute |
| 268 | Application_Status_History | application_id | relationship "tracks" (Application 1 : M Application_Status_History) |
| 269 | Application_Status_History | changed_at | simple attribute |
| 270 | Application_Status_History | changed_by | relationship "changes" (User 1 : M Application_Status_History) |
| 271 | Application_Status_History | history_id | partial key |
| 272 | Application_Status_History | note | simple attribute |
| 273 | Application_Status_History | status_id | relationship "has" (Application_Status 1 : M Application_Status_History) |
| 274 | Background_Check | application_id | relationship "has" (Application 1 : M Background_Check) |
| 275 | Background_Check | check_id | key attribute |
| 276 | Background_Check | checked_at | simple attribute |
| 277 | Background_Check | provider | simple attribute |
| 278 | Background_Check | result | simple attribute |
| 279 | Background_Check | status | simple attribute |
| 280 | Recruiter_Note | application_id | relationship "has" (Application 1 : M Recruiter_Note) |
| 281 | Recruiter_Note | created_at | simple attribute |
| 282 | Recruiter_Note | note_id | key attribute |
| 283 | Recruiter_Note | note_text | simple attribute |
| 284 | Recruiter_Note | recruiter_id | relationship "has" (Recruiter 1 : M Recruiter_Note) |
| 285 | Referral | created_at | simple attribute |
| 286 | Referral | job_id | relationship "has" (Job_Posting 1 : M Referral) |
| 287 | Referral | referral_id | key attribute |
| 288 | Referral | referred_id | relationship "referred in" (Candidate 1 : M Referral) |
| 289 | Referral | referrer_id | relationship "refers" (Candidate 1 : M Referral) |
| 290 | Referral | status | simple attribute |
| 291 | Rejection_Reason | application_id | relationship "has" (Application 1 : 1 Rejection_Reason) |
| 292 | Rejection_Reason | reason_id | key attribute |
| 293 | Rejection_Reason | reason_text | simple attribute |
| 294 | Rejection_Reason | rejected_by | relationship "rejects" (Recruiter 1 : M Rejection_Reason) |
| 295 | Assessment_Answer | answer_id | partial key |
| 296 | Assessment_Answer | answer_text | simple attribute |
| 297 | Assessment_Answer | attempt_id | relationship "records" (Candidate_Assessment_Attempt 1 : M Assessment_Answer) |
| 298 | Assessment_Answer | is_correct | simple attribute |
| 299 | Assessment_Answer | marks_awarded | simple attribute |
| 300 | Assessment_Answer | question_id | relationship "has" (Assessment_Question 1 : M Assessment_Answer) |
| 301 | Assessment_Answer | submitted_at | simple attribute |
| 302 | Assessment_Question | assessment_id | relationship "contains" (Assessment_Template 1 : M Assessment_Question) |
| 303 | Assessment_Question | correct_answer | simple attribute |
| 304 | Assessment_Question | created_at | simple attribute |
| 305 | Assessment_Question | difficulty_level | simple attribute |
| 306 | Assessment_Question | marks | simple attribute |
| 307 | Assessment_Question | question_id | partial key |
| 308 | Assessment_Question | question_text | simple attribute |
| 309 | Assessment_Question | question_type | simple attribute |
| 310 | Assessment_Result | attempt_id | relationship "has" (Candidate_Assessment_Attempt 1 : 1 Assessment_Result) |
| 311 | Assessment_Result | evaluated_at | simple attribute |
| 312 | Assessment_Result | evaluation_status | simple attribute |
| 313 | Assessment_Result | passed | derived attribute |
| 314 | Assessment_Result | percentage | derived attribute |
| 315 | Assessment_Result | result_id | key attribute |
| 316 | Assessment_Result | total_score | derived attribute |
| 317 | Assessment_Template | assessment_id | key attribute |
| 318 | Assessment_Template | assessment_title | simple attribute |
| 319 | Assessment_Template | company_id | relationship "has" (Company 1 : M Assessment_Template) |
| 320 | Assessment_Template | created_at | simple attribute |
| 321 | Assessment_Template | created_by | relationship "creates" (User 1 : M Assessment_Template) |
| 322 | Assessment_Template | description | simple attribute |
| 323 | Assessment_Template | duration_minutes | simple attribute |
| 324 | Assessment_Template | is_active | simple attribute |
| 325 | Assessment_Template | passing_score | simple attribute |
| 326 | Assessment_Template | total_marks | simple attribute |
| 327 | Candidate_Assessment_Attempt | application_id | relationship "has" (Application 1 : M Candidate_Assessment_Attempt) |
| 328 | Candidate_Assessment_Attempt | assessment_id | relationship "has" (Assessment_Template 1 : M Candidate_Assessment_Attempt) |
| 329 | Candidate_Assessment_Attempt | attempt_id | key attribute |
| 330 | Candidate_Assessment_Attempt | attempt_number | simple attribute |
| 331 | Candidate_Assessment_Attempt | attempt_status | simple attribute |
| 332 | Candidate_Assessment_Attempt | started_at | simple attribute |
| 333 | Candidate_Assessment_Attempt | submitted_at | simple attribute |
| 334 | Employment_Contract | contract_id | key attribute |
| 335 | Employment_Contract | contract_type | simple attribute |
| 336 | Employment_Contract | end_date | component of composite "period" |
| 337 | Employment_Contract | offer_id | relationship "has" (Offer 1 : 1 Employment_Contract) |
| 338 | Employment_Contract | signed_at | simple attribute |
| 339 | Employment_Contract | start_date | component of composite "period" |
| 340 | Interview | application_id | relationship "has" (Application 1 : M Interview) |
| 341 | Interview | branch_id | relationship "has" (Branch 1 : M Interview) |
| 342 | Interview | interview_id | key attribute |
| 343 | Interview | meeting_link | simple attribute |
| 344 | Interview | mode | simple attribute |
| 345 | Interview | previous_interview_id | relationship "followed by" (Interview 1 : 1 Interview) |
| 346 | Interview | round_id | relationship "has" (Interview_Round 1 : M Interview) |
| 347 | Interview | scheduled_at | simple attribute |
| 348 | Interview | status | simple attribute |
| 349 | Interview_Feedback | comments | simple attribute |
| 350 | Interview_Feedback | feedback_id | partial key |
| 351 | Interview_Feedback | interview_id | relationship "receives" (Interview 1 : M Interview_Feedback) |
| 352 | Interview_Feedback | rating | simple attribute |
| 353 | Interview_Feedback | recommendation | simple attribute |
| 354 | Interview_Feedback | recruiter_id | relationship "has" (Recruiter 1 : M Interview_Feedback) |
| 355 | Interview_Panel | interview_id | relationship "sits on panel" (Interview , Recruiter) |
| 356 | Interview_Panel | panel_role | relationship attribute of "sits on panel" (simple attribute) |
| 357 | Interview_Panel | recruiter_id | relationship "sits on panel" (Interview , Recruiter) |
| 358 | Interview_Round | name | simple attribute |
| 359 | Interview_Round | round_id | key attribute |
| 360 | Interview_Round | round_order | simple attribute |
| 361 | Offer | application_id | relationship "has" (Application 1 : M Offer) |
| 362 | Offer | currency_id | relationship "has" (Currency 1 : M Offer) |
| 363 | Offer | expiry_date | simple attribute |
| 364 | Offer | issued_by | relationship "issues" (Recruiter 1 : M Offer) |
| 365 | Offer | offer_id | key attribute |
| 366 | Offer | offered_salary | simple attribute |
| 367 | Offer | start_date | simple attribute |
| 368 | Offer | status | simple attribute |
| 369 | Article_Comment | article_id | relationship "has" (Career_Article 1 : M Article_Comment) |
| 370 | Article_Comment | body | simple attribute |
| 371 | Article_Comment | comment_id | key attribute |
| 372 | Article_Comment | created_at | simple attribute |
| 373 | Article_Comment | parent_comment_id | relationship "replied by" (Article_Comment 1 : M Article_Comment) |
| 374 | Article_Comment | user_id | relationship "has" (User 1 : M Article_Comment) |
| 375 | Career_Article | article_id | key attribute |
| 376 | Career_Article | author_id | relationship "writes" (Admin 1 : M Career_Article) |
| 377 | Career_Article | body | simple attribute |
| 378 | Career_Article | category | simple attribute |
| 379 | Career_Article | published_at | simple attribute |
| 380 | Career_Article | title | simple attribute |
| 381 | Email_Template | body | simple attribute |
| 382 | Email_Template | company_id | relationship "has" (Company 1 : M Email_Template) |
| 383 | Email_Template | name | simple attribute |
| 384 | Email_Template | subject | simple attribute |
| 385 | Email_Template | template_id | key attribute |
| 386 | Message | application_id | relationship "has" (Application 1 : M Message) |
| 387 | Message | body | simple attribute |
| 388 | Message | is_read | simple attribute |
| 389 | Message | message_id | key attribute |
| 390 | Message | parent_message_id | relationship "replied by" (Message 1 : M Message) |
| 391 | Message | receiver_id | relationship "receives" (User 1 : M Message) |
| 392 | Message | sender_id | relationship "sends" (User 1 : M Message) |
| 393 | Message | sent_at | simple attribute |
| 394 | Message_Attachment | attachment_id | identifies one value of the complex attribute "attachment" of Message |
| 395 | Message_Attachment | file_path | component of complex attribute "attachment" of Message |
| 396 | Message_Attachment | file_type | component of complex attribute "attachment" of Message |
| 397 | Message_Attachment | message_id | links each "attachment" value to its Message (attribute belongs to Message) |
| 398 | Support_Ticket | assigned_admin_id | relationship "handles" (Admin 1 : M Support_Ticket) |
| 399 | Support_Ticket | created_at | simple attribute |
| 400 | Support_Ticket | priority | simple attribute |
| 401 | Support_Ticket | status | simple attribute |
| 402 | Support_Ticket | subject | simple attribute |
| 403 | Support_Ticket | ticket_id | key attribute |
| 404 | Support_Ticket | user_id | relationship "has" (User 1 : M Support_Ticket) |
| 405 | Ticket_Reply | body | simple attribute |
| 406 | Ticket_Reply | reply_id | partial key |
| 407 | Ticket_Reply | sent_at | simple attribute |
| 408 | Ticket_Reply | ticket_id | relationship "replied in" (Support_Ticket 1 : M Ticket_Reply) |
| 409 | Ticket_Reply | user_id | relationship "has" (User 1 : M Ticket_Reply) |
| 410 | Company_Subscription | company_id | relationship "has" (Company 1 : M Company_Subscription) |
| 411 | Company_Subscription | end_date | component of composite "period" |
| 412 | Company_Subscription | plan_id | relationship "has" (Subscription_Plan 1 : M Company_Subscription) |
| 413 | Company_Subscription | start_date | component of composite "period" |
| 414 | Company_Subscription | status | simple attribute |
| 415 | Company_Subscription | subscription_id | key attribute |
| 416 | Invoice | invoice_id | key attribute |
| 417 | Invoice | invoice_number | simple attribute |
| 418 | Invoice | issued_at | simple attribute |
| 419 | Invoice | payment_id | relationship "has" (Payment 1 : 1 Invoice) |
| 420 | Invoice | tax_amount | simple attribute |
| 421 | Payment | amount | simple attribute |
| 422 | Payment | method | simple attribute |
| 423 | Payment | paid_at | simple attribute |
| 424 | Payment | payment_id | key attribute |
| 425 | Payment | subscription_id | relationship "has" (Company_Subscription 1 : M Payment) |
| 426 | Payment | transaction_ref | simple attribute |
| 427 | Subscription_Plan | currency_id | relationship "has" (Currency 1 : M Subscription_Plan) |
| 428 | Subscription_Plan | duration_days | simple attribute |
| 429 | Subscription_Plan | max_job_posts | simple attribute |
| 430 | Subscription_Plan | name | simple attribute |
| 431 | Subscription_Plan | plan_id | key attribute |
| 432 | Subscription_Plan | price | simple attribute |
