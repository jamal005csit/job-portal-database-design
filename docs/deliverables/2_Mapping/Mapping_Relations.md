# Job Portal: ER-to-Relational Mapping

114 relations, mapped from the ERD. PK is underlined; FK shows the table it references.

## Tables created by each step

### Step 1: Mapping of Regular Entity Types (with composite, multivalued, complex, derived attributes)

- **User**(<u>user_id</u>, email, password_hash, phone, status, created_at)  ·  from strong entity User
- **Role**(<u>role_id</u>, name, description, parent_role_id (FK→Role))  ·  from strong entity Role
- **Permission**(<u>permission_id</u>, name, description)  ·  from strong entity Permission
- **Notification**(<u>notification_id</u>, type, message, is_read, created_at, user_id (FK→User))  ·  from strong entity Notification
- **Admin**(<u>admin_id</u>, department, access_level, user_id (FK→User))  ·  from strong entity Admin
- **Audit_Log**(<u>audit_id</u>, action, table_name, record_id, occurred_at, user_id (FK→User))  ·  from strong entity Audit_Log
- **Country**(<u>country_id</u>, name, iso_code, phone_code)  ·  from strong entity Country
- **City**(<u>city_id</u>, name, country_id (FK→Country))  ·  from strong entity City
- **Address**(<u>address_id</u>, street, postal_code, city_id (FK→City))  ·  from strong entity Address
- **Currency**(<u>currency_id</u>, code, symbol, name)  ·  from strong entity Currency
- **Language**(<u>language_id</u>, name, iso_code)  ·  from strong entity Language
- **Industry**(<u>industry_id</u>, name, parent_industry_id (FK→Industry))  ·  from strong entity Industry
- **Employment_Type**(<u>type_id</u>, name)  ·  from strong entity Employment_Type
- **Experience_Level**(<u>level_id</u>, name, min_years, max_years)  ·  from strong entity Experience_Level
- **Candidate**(<u>candidate_id</u>, first_name, last_name, birth_date, gender, headline, summary, expected_salary, availability_date, user_id (FK→User))  ·  from strong entity Candidate
- **Institution**(<u>institution_id</u>, name, type)  ·  from strong entity Institution
- **Degree_Level**(<u>degree_level_id</u>, name)  ·  from strong entity Degree_Level
- **Skill_Category**(<u>category_id</u>, name, parent_category_id (FK→Skill_Category))  ·  from strong entity Skill_Category
- **Skill**(<u>skill_id</u>, name)  ·  from strong entity Skill
- **Certification**(<u>certification_id</u>, name, issuing_organization)  ·  from strong entity Certification
- **Resume**(<u>resume_id</u>, file_path, title, is_primary, uploaded_at, candidate_id (FK→Candidate))  ·  from strong entity Resume
- **Job_Alert**(<u>alert_id</u>, frequency, candidate_id (FK→Candidate))  ·  from strong entity Job_Alert
- **Company**(<u>company_id</u>, name, size, website, logo, description, founded_year, parent_company_id (FK→Company))  ·  from strong entity Company
- **Branch**(<u>branch_id</u>, name, is_headquarters, company_id (FK→Company), address_id (FK→Address))  ·  from strong entity Branch
- **Department**(<u>department_id</u>, name, company_id (FK→Company), parent_department_id (FK→Department))  ·  from strong entity Department
- **Recruiter**(<u>recruiter_id</u>, job_title, user_id (FK→User), company_id (FK→Company), mentor_id (FK→Recruiter), supervisor_id (FK→Recruiter))  ·  from strong entity Recruiter
- **Benefit**(<u>benefit_id</u>, name, description)  ·  from strong entity Benefit
- **Company_Review**(<u>review_id</u>, rating, title, comment, created_at, company_id (FK→Company), candidate_id (FK→Candidate))  ·  from strong entity Company_Review
- **Company_Verification**(<u>verification_id</u>, document_path, status, verified_at, company_id (FK→Company))  ·  from strong entity Company_Verification
- **Talent_Pool**(<u>pool_id</u>, name, description, company_id (FK→Company))  ·  from strong entity Talent_Pool
- **Job_Category**(<u>category_id</u>, name, parent_category_id (FK→Job_Category))  ·  from strong entity Job_Category
- **Job_Posting**(<u>job_id</u>, title, description, salary_min, salary_max, vacancies, posted_date, deadline, status, company_id (FK→Company), reposted_from_job_id (FK→Job_Posting))  ·  from strong entity Job_Posting
- **Tag**(<u>tag_id</u>, name)  ·  from strong entity Tag
- **Job_View**(<u>view_id</u>, viewed_at, job_id (FK→Job_Posting), candidate_id (FK→Candidate))  ·  from strong entity Job_View
- **Job_Report**(<u>report_id</u>, reason, status, job_id (FK→Job_Posting), reporter_id (FK→User))  ·  from strong entity Job_Report
- **Application**(<u>application_id</u>, cover_letter, applied_at, job_id (FK→Job_Posting), candidate_id (FK→Candidate), status_id (FK→Application_Status), previous_application_id (FK→Application))  ·  from strong entity Application
- **Application_Status**(<u>status_id</u>, name, sort_order)  ·  from strong entity Application_Status
- **Application_Source**(<u>source_id</u>, name)  ·  from strong entity Application_Source
- **Rejection_Reason**(<u>reason_id</u>, reason_text, application_id (FK→Application))  ·  from strong entity Rejection_Reason
- **Recruiter_Note**(<u>note_id</u>, note_text, created_at, application_id (FK→Application), recruiter_id (FK→Recruiter))  ·  from strong entity Recruiter_Note
- **Background_Check**(<u>check_id</u>, provider, status, result, checked_at, application_id (FK→Application))  ·  from strong entity Background_Check
- **Referral**(<u>referral_id</u>, status, created_at, referrer_id (FK→Candidate), referred_id (FK→Candidate), job_id (FK→Job_Posting))  ·  from strong entity Referral
- **Assessment_Template**(<u>assessment_id</u>, assessment_title, description, duration_minutes, total_marks, passing_score, created_at, is_active, company_id (FK→Company))  ·  from strong entity Assessment_Template
- **Candidate_Assessment_Attempt**(<u>attempt_id</u>, started_at, submitted_at, attempt_status, attempt_number, assessment_id (FK→Assessment_Template), application_id (FK→Application))  ·  from strong entity Candidate_Assessment_Attempt
- **Assessment_Result**(<u>result_id</u>, evaluated_at, evaluation_status, attempt_id (FK→Candidate_Assessment_Attempt))  ·  from strong entity Assessment_Result
- **Interview_Round**(<u>round_id</u>, name, round_order)  ·  from strong entity Interview_Round
- **Interview**(<u>interview_id</u>, scheduled_at, mode, meeting_link, status, application_id (FK→Application), round_id (FK→Interview_Round), previous_interview_id (FK→Interview))  ·  from strong entity Interview
- **Offer**(<u>offer_id</u>, offered_salary, start_date, expiry_date, status, application_id (FK→Application))  ·  from strong entity Offer
- **Employment_Contract**(<u>contract_id</u>, contract_type, start_date, end_date, signed_at, offer_id (FK→Offer))  ·  from strong entity Employment_Contract
- **Message**(<u>message_id</u>, body, sent_at, is_read, sender_id (FK→User), receiver_id (FK→User), parent_message_id (FK→Message))  ·  from strong entity Message
- **Email_Template**(<u>template_id</u>, name, subject, body, company_id (FK→Company))  ·  from strong entity Email_Template
- **Support_Ticket**(<u>ticket_id</u>, subject, status, priority, created_at, user_id (FK→User))  ·  from strong entity Support_Ticket
- **Career_Article**(<u>article_id</u>, title, body, category, published_at, author_id (FK→Admin))  ·  from strong entity Career_Article
- **Article_Comment**(<u>comment_id</u>, body, created_at, article_id (FK→Career_Article), user_id (FK→User), parent_comment_id (FK→Article_Comment))  ·  from strong entity Article_Comment
- **Subscription_Plan**(<u>plan_id</u>, name, price, duration_days, max_job_posts)  ·  from strong entity Subscription_Plan
- **Company_Subscription**(<u>subscription_id</u>, start_date, end_date, status, company_id (FK→Company), plan_id (FK→Subscription_Plan))  ·  from strong entity Company_Subscription
- **Payment**(<u>payment_id</u>, amount, method, paid_at, transaction_ref, subscription_id (FK→Company_Subscription))  ·  from strong entity Payment
- **Invoice**(<u>invoice_id</u>, invoice_number, issued_at, tax_amount, payment_id (FK→Payment))  ·  from strong entity Invoice
- **Job_Alert_Keyword**(<u>alert_id</u> (FK→Job_Alert), <u>keyword</u>)  ·  from multivalued attribute "keywords" of Job_Alert
- **Message_Attachment**(<u>message_id</u> (FK→Message), <u>file_path</u>, <u>file_type</u>)  ·  from complex attribute "attachment" of Message

Attribute rules applied:
- Experience_Level: composite "years" mapped to its components min_years, max_years
- Candidate: composite "name" mapped to its components first_name, last_name
- Job_Posting: composite "salary" mapped to its components salary_min, salary_max
- Assessment_Result: derived "total_score" not stored
- Assessment_Result: derived "percentage" not stored
- Assessment_Result: derived "passed" not stored
- Employment_Contract: composite "period" mapped to its components start_date, end_date
- Company_Subscription: composite "period" mapped to its components start_date, end_date
- Education: composite "period" mapped to its components start_date, end_date
- Work_Experience: composite "period" mapped to its components start_date, end_date
- Work_Experience: derived "is_current" not stored
- Project: composite "period" mapped to its components start_date, end_date
- Job_Alert: multivalued "keywords" → separate table Job_Alert_Keyword
- Message: complex "attachment" → separate table Message_Attachment

### Step 2: Mapping of Weak Entity Types

- **Login_History**(<u>log_id</u>, ip_address, device, login_time, <u>user_id</u> (FK→User))  ·  from weak entity Login_History (owner User)
- **Education**(<u>education_id</u>, field_of_study, start_date, end_date, gpa, <u>candidate_id</u> (FK→Candidate), institution_id (FK→Institution), degree_level_id (FK→Degree_Level))  ·  from weak entity Education (owner Candidate)
- **Work_Experience**(<u>experience_id</u>, company_name, job_title, start_date, end_date, description, <u>candidate_id</u> (FK→Candidate))  ·  from weak entity Work_Experience (owner Candidate)
- **Project**(<u>project_id</u>, title, description, url, start_date, end_date, <u>candidate_id</u> (FK→Candidate))  ·  from weak entity Project (owner Candidate)
- **Reference**(<u>reference_id</u>, name, relationship, email, phone, <u>candidate_id</u> (FK→Candidate))  ·  from weak entity Reference (owner Candidate)
- **Job_Question**(<u>question_id</u>, question_text, question_type, is_required, <u>job_id</u> (FK→Job_Posting))  ·  from weak entity Job_Question (owner Job_Posting)
- **Application_Status_History**(<u>history_id</u>, changed_at, note, <u>application_id</u> (FK→Application), status_id (FK→Application_Status))  ·  from weak entity Application_Status_History (owner Application)
- **Application_Answer**(<u>answer_id</u>, answer_text, <u>application_id</u> (FK→Application), question_id (FK→Job_Question), job_id (FK→Job_Question))  ·  from weak entity Application_Answer (owner Application)
- **Assessment_Question**(<u>question_id</u>, question_text, question_type, difficulty_level, marks, correct_answer, created_at, <u>assessment_id</u> (FK→Assessment_Template))  ·  from weak entity Assessment_Question (owner Assessment_Template)
- **Assessment_Answer**(<u>answer_id</u>, answer_text, marks_awarded, is_correct, submitted_at, <u>attempt_id</u> (FK→Candidate_Assessment_Attempt), question_id (FK→Assessment_Question), assessment_id (FK→Assessment_Question))  ·  from weak entity Assessment_Answer (owner Candidate_Assessment_Attempt)
- **Interview_Feedback**(<u>feedback_id</u>, rating, comments, recommendation, <u>interview_id</u> (FK→Interview), recruiter_id (FK→Recruiter))  ·  from weak entity Interview_Feedback (owner Interview)
- **Ticket_Reply**(<u>reply_id</u>, body, sent_at, <u>ticket_id</u> (FK→Support_Ticket), user_id (FK→User))  ·  from weak entity Ticket_Reply (owner Support_Ticket)

### Step 3: Mapping of Binary 1:1 Relation Types

- User 1:1 Admin (optional–mandatory) → FK user_id in Admin
- User 1:1 Candidate (optional–mandatory) → FK user_id in Candidate
- User 1:1 Recruiter (optional–mandatory) → FK user_id in Recruiter
- Application 1:1 Rejection_Reason (optional–mandatory) → FK application_id in Rejection_Reason
- Candidate_Assessment_Attempt 1:1 Assessment_Result (optional–mandatory) → FK attempt_id in Assessment_Result
- Offer 1:1 Employment_Contract (optional–mandatory) → FK offer_id in Employment_Contract
- Payment 1:1 Invoice (optional–mandatory) → FK payment_id in Invoice
- No 1:1 relationship in the ERD has both sides mandatory or both sides optional, so no table is merged and no third table is needed.

### Step 4: Mapping of Binary 1:N Relationship Types

- **User_Role**(<u>user_id</u> (FK→User), role_id (FK→Role))  ·  from 1:N "has" Role→User, N side optional
- **Candidate_Address**(<u>candidate_id</u> (FK→Candidate), address_id (FK→Address))  ·  from 1:N "has" Address→Candidate, N side optional
- **Candidate_Country**(<u>candidate_id</u> (FK→Candidate), nationality_id (FK→Country))  ·  from 1:N "nationality" Country→Candidate, N side optional
- **Institution_City**(<u>institution_id</u> (FK→Institution), city_id (FK→City))  ·  from 1:N "has" City→Institution, N side optional
- **Skill_Skill_Category**(<u>skill_id</u> (FK→Skill), category_id (FK→Skill_Category))  ·  from 1:N "has" Skill_Category→Skill, N side optional
- **Job_Posting_Recruiter**(<u>job_id</u> (FK→Job_Posting), recruiter_id (FK→Recruiter))  ·  from 1:N "has" Recruiter→Job_Posting, N side optional
- **Job_Posting_Branch**(<u>job_id</u> (FK→Job_Posting), branch_id (FK→Branch))  ·  from 1:N "has" Branch→Job_Posting, N side optional
- **Job_Posting_Job_Category**(<u>job_id</u> (FK→Job_Posting), category_id (FK→Job_Category))  ·  from 1:N "has" Job_Category→Job_Posting, N side optional
- **Job_Posting_Employment_Type**(<u>job_id</u> (FK→Job_Posting), type_id (FK→Employment_Type))  ·  from 1:N "has" Employment_Type→Job_Posting, N side optional
- **Job_Posting_Experience_Level**(<u>job_id</u> (FK→Job_Posting), level_id (FK→Experience_Level))  ·  from 1:N "has" Experience_Level→Job_Posting, N side optional
- **Job_Posting_Currency**(<u>job_id</u> (FK→Job_Posting), currency_id (FK→Currency))  ·  from 1:N "has" Currency→Job_Posting, N side optional
- **Job_Alert_Job_Category**(<u>alert_id</u> (FK→Job_Alert), category_id (FK→Job_Category))  ·  from 1:N "has" Job_Category→Job_Alert, N side optional
- **Job_Alert_City**(<u>alert_id</u> (FK→Job_Alert), city_id (FK→City))  ·  from 1:N "has" City→Job_Alert, N side optional
- **Company_Industry**(<u>company_id</u> (FK→Company), industry_id (FK→Industry))  ·  from 1:N "has" Industry→Company, N side optional
- **Recruiter_Department**(<u>recruiter_id</u> (FK→Recruiter), department_id (FK→Department))  ·  from 1:N "has" Department→Recruiter, N side optional
- **Company_Verification_Admin**(<u>verification_id</u> (FK→Company_Verification), verified_by (FK→Admin))  ·  from 1:N "verifies" Admin→Company_Verification, N side optional
- **Talent_Pool_Recruiter**(<u>pool_id</u> (FK→Talent_Pool), created_by (FK→Recruiter))  ·  from 1:N "creates" Recruiter→Talent_Pool, N side optional
- **Job_Report_Admin**(<u>report_id</u> (FK→Job_Report), reviewed_by (FK→Admin))  ·  from 1:N "reviews" Admin→Job_Report, N side optional
- **Application_Resume**(<u>application_id</u> (FK→Application), resume_id (FK→Resume))  ·  from 1:N "has" Resume→Application, N side optional
- **Application_Application_Source**(<u>application_id</u> (FK→Application), source_id (FK→Application_Source))  ·  from 1:N "has" Application_Source→Application, N side optional
- **Application_Status_History_User**(<u>history_id</u> (FK→Application_Status_History), <u>application_id</u> (FK→Application_Status_History), changed_by (FK→User))  ·  from 1:N "changes" User→Application_Status_History, N side optional
- **Rejection_Reason_Recruiter**(<u>reason_id</u> (FK→Rejection_Reason), rejected_by (FK→Recruiter))  ·  from 1:N "rejects" Recruiter→Rejection_Reason, N side optional
- **Assessment_Template_User**(<u>assessment_id</u> (FK→Assessment_Template), created_by (FK→User))  ·  from 1:N "creates" User→Assessment_Template, N side optional
- **Interview_Branch**(<u>interview_id</u> (FK→Interview), branch_id (FK→Branch))  ·  from 1:N "has" Branch→Interview, N side optional
- **Offer_Currency**(<u>offer_id</u> (FK→Offer), currency_id (FK→Currency))  ·  from 1:N "has" Currency→Offer, N side optional
- **Offer_Recruiter**(<u>offer_id</u> (FK→Offer), issued_by (FK→Recruiter))  ·  from 1:N "issues" Recruiter→Offer, N side optional
- **Message_Application**(<u>message_id</u> (FK→Message), application_id (FK→Application))  ·  from 1:N "has" Application→Message, N side optional
- **Support_Ticket_Admin**(<u>ticket_id</u> (FK→Support_Ticket), assigned_admin_id (FK→Admin))  ·  from 1:N "handles" Admin→Support_Ticket, N side optional
- **Subscription_Plan_Currency**(<u>plan_id</u> (FK→Subscription_Plan), currency_id (FK→Currency))  ·  from 1:N "has" Currency→Subscription_Plan, N side optional

Foreign keys added to existing tables by this step:
- User 1:N Notification (N side mandatory) → FK user_id in Notification
- User 1:N Audit_Log (N side mandatory) → FK user_id in Audit_Log
- Country 1:N City (N side mandatory) → FK country_id in City
- City 1:N Address (N side mandatory) → FK city_id in Address
- Institution 1:N Education (N side mandatory) → FK institution_id in Education
- Degree_Level 1:N Education (N side mandatory) → FK degree_level_id in Education
- Candidate 1:N Resume (N side mandatory) → FK candidate_id in Resume
- Company 1:N Job_Posting (N side mandatory) → FK company_id in Job_Posting
- Candidate 1:N Job_Alert (N side mandatory) → FK candidate_id in Job_Alert
- Company 1:N Branch (N side mandatory) → FK company_id in Branch
- Address 1:N Branch (N side mandatory) → FK address_id in Branch
- Company 1:N Department (N side mandatory) → FK company_id in Department
- Company 1:N Recruiter (N side mandatory) → FK company_id in Recruiter
- Company 1:N Company_Review (N side mandatory) → FK company_id in Company_Review
- Candidate 1:N Company_Review (N side mandatory) → FK candidate_id in Company_Review
- Company 1:N Company_Verification (N side mandatory) → FK company_id in Company_Verification
- Company 1:N Talent_Pool (N side mandatory) → FK company_id in Talent_Pool
- Job_Posting 1:N Job_View (N side mandatory) → FK job_id in Job_View
- Candidate 1:N Job_View (N side mandatory) → FK candidate_id in Job_View
- Job_Posting 1:N Job_Report (N side mandatory) → FK job_id in Job_Report
- User 1:N Job_Report (N side mandatory) → FK reporter_id in Job_Report
- Job_Posting 1:N Application (N side mandatory) → FK job_id in Application
- Candidate 1:N Application (N side mandatory) → FK candidate_id in Application
- Application_Status 1:N Application (N side mandatory) → FK status_id in Application
- Application_Status 1:N Application_Status_History (N side mandatory) → FK status_id in Application_Status_History
- Job_Question 1:N Application_Answer (N side mandatory) → FK question_id in Application_Answer
- Application 1:N Recruiter_Note (N side mandatory) → FK application_id in Recruiter_Note
- Recruiter 1:N Recruiter_Note (N side mandatory) → FK recruiter_id in Recruiter_Note
- Application 1:N Background_Check (N side mandatory) → FK application_id in Background_Check
- Candidate 1:N Referral (N side mandatory) → FK referrer_id in Referral
- Candidate 1:N Referral (N side mandatory) → FK referred_id in Referral
- Job_Posting 1:N Referral (N side mandatory) → FK job_id in Referral
- Company 1:N Assessment_Template (N side mandatory) → FK company_id in Assessment_Template
- Assessment_Template 1:N Candidate_Assessment_Attempt (N side mandatory) → FK assessment_id in Candidate_Assessment_Attempt
- Application 1:N Candidate_Assessment_Attempt (N side mandatory) → FK application_id in Candidate_Assessment_Attempt
- Assessment_Question 1:N Assessment_Answer (N side mandatory) → FK question_id in Assessment_Answer
- Application 1:N Interview (N side mandatory) → FK application_id in Interview
- Interview_Round 1:N Interview (N side mandatory) → FK round_id in Interview
- Recruiter 1:N Interview_Feedback (N side mandatory) → FK recruiter_id in Interview_Feedback
- Application 1:N Offer (N side mandatory) → FK application_id in Offer
- User 1:N Message (N side mandatory) → FK sender_id in Message
- User 1:N Message (N side mandatory) → FK receiver_id in Message
- Company 1:N Email_Template (N side mandatory) → FK company_id in Email_Template
- User 1:N Support_Ticket (N side mandatory) → FK user_id in Support_Ticket
- User 1:N Ticket_Reply (N side mandatory) → FK user_id in Ticket_Reply
- Admin 1:N Career_Article (N side mandatory) → FK author_id in Career_Article
- Career_Article 1:N Article_Comment (N side mandatory) → FK article_id in Article_Comment
- User 1:N Article_Comment (N side mandatory) → FK user_id in Article_Comment
- Company 1:N Company_Subscription (N side mandatory) → FK company_id in Company_Subscription
- Subscription_Plan 1:N Company_Subscription (N side mandatory) → FK plan_id in Company_Subscription
- Company_Subscription 1:N Payment (N side mandatory) → FK subscription_id in Payment

### Step 5: Mapping of Binary M:N Relationship Types

- **Role_Permission**(<u>role_id</u> (FK→Role), <u>permission_id</u> (FK→Permission), granted_at)  ·  from M:N "grants" (Role, Permission)
- **Candidate_Skill**(<u>candidate_id</u> (FK→Candidate), <u>skill_id</u> (FK→Skill), proficiency, years_of_experience)  ·  from M:N "has skill" (Candidate, Skill)
- **Candidate_Certification**(<u>candidate_id</u> (FK→Candidate), <u>certification_id</u> (FK→Certification), issue_date, expiry_date, credential_url)  ·  from M:N "holds" (Candidate, Certification)
- **Candidate_Language**(<u>candidate_id</u> (FK→Candidate), <u>language_id</u> (FK→Language), proficiency_level)  ·  from M:N "speaks" (Candidate, Language)
- **Saved_Job**(<u>candidate_id</u> (FK→Candidate), <u>job_id</u> (FK→Job_Posting), saved_at)  ·  from M:N "saves" (Candidate, Job_Posting)
- **Follow_Company**(<u>candidate_id</u> (FK→Candidate), <u>company_id</u> (FK→Company), followed_at)  ·  from M:N "follows" (Candidate, Company)
- **Company_Benefit**(<u>company_id</u> (FK→Company), <u>benefit_id</u> (FK→Benefit))  ·  from M:N "offers" (Company, Benefit)
- **Job_Skill**(<u>job_id</u> (FK→Job_Posting), <u>skill_id</u> (FK→Skill), is_required, min_proficiency)  ·  from M:N "requires" (Job_Posting, Skill)
- **Job_Benefit**(<u>job_id</u> (FK→Job_Posting), <u>benefit_id</u> (FK→Benefit))  ·  from M:N "includes" (Job_Posting, Benefit)
- **Job_Tag**(<u>job_id</u> (FK→Job_Posting), <u>tag_id</u> (FK→Tag))  ·  from M:N "tagged with" (Job_Posting, Tag)
- **Interview_Panel**(<u>interview_id</u> (FK→Interview), <u>recruiter_id</u> (FK→Recruiter), panel_role)  ·  from M:N "sits on panel" (Interview, Recruiter)

### Step 6: Mapping of N-ary Relationship Types

- **Talent_Pool_Candidate**(<u>pool_id</u> (FK→Talent_Pool), <u>candidate_id</u> (FK→Candidate), added_by (FK→Recruiter), added_at)  ·  from ternary "adds to pool" (Talent_Pool, Candidate, Recruiter)

### Step 7: Mapping of Unary Relationship

- **Candidate_Connection**(<u>candidate_id</u> (FK→Candidate), <u>connected_candidate_id</u> (FK→Candidate), status, connected_at)  ·  from unary M:N "connects with" (Candidate, Candidate)

Foreign keys added to existing tables by this step:
- Role: unary "parent of" → recursive FK parent_role_id
- Industry: unary "parent of" → recursive FK parent_industry_id
- Skill_Category: unary "parent of" → recursive FK parent_category_id
- Job_Posting: unary "reposted as" → recursive FK reposted_from_job_id
- Job_Category: unary "parent of" → recursive FK parent_category_id
- Company: unary "parent of" → recursive FK parent_company_id
- Department: unary "parent of" → recursive FK parent_department_id
- Recruiter: unary "mentors" → recursive FK mentor_id
- Recruiter: unary "supervises" → recursive FK supervisor_id
- Application: unary "reapplied as" → recursive FK previous_application_id
- Interview: unary "followed by" → recursive FK previous_interview_id
- Message: unary "replied by" → recursive FK parent_message_id
- Article_Comment: unary "replied by" → recursive FK parent_comment_id

