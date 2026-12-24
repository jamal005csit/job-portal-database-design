# Job Portal: Normalization (1NF, 2NF, 3NF)

Every relation from the mapping, with its functional dependencies and normal-form result. PK is underlined.

| Module | Relation | Functional dependencies | 1NF | 2NF | 3NF |
|---|---|---|---|---|---|
| A | User(<u>user_id</u>, email, password_hash, phone, status, created_at) | FD1: {user_id} → {email, password_hash, phone, status, created_at} | ✓ | ✓ | ✓ |
| A | Role(<u>role_id</u>, name, description, parent_role_id) | FD1: {role_id} → {name, description, parent_role_id} | ✓ | ✓ | ✓ |
| A | Permission(<u>permission_id</u>, name, description) | FD1: {permission_id} → {name, description} | ✓ | ✓ | ✓ |
| A | Notification(<u>notification_id</u>, type, message, is_read, created_at, user_id) | FD1: {notification_id} → {type, message, is_read, created_at, user_id} | ✓ | ✓ | ✓ |
| A | Admin(<u>admin_id</u>, department, access_level, user_id) | FD1: {admin_id} → {department, access_level, user_id} | ✓ | ✓ | ✓ |
| A | Audit_Log(<u>audit_id</u>, action, table_name, record_id, occurred_at, user_id) | FD1: {audit_id} → {action, table_name, record_id, occurred_at, user_id} | ✓ | ✓ | ✓ |
| A | Login_History(<u>log_id</u>, ip_address, device, login_time, <u>user_id</u>) | FD1: {log_id, user_id} → {ip_address, device, login_time} | ✓ | ✓ | ✓ |
| A | User_Role(<u>user_id</u>, role_id) | FD1: {user_id} → {role_id} | ✓ | ✓ | ✓ |
| A | Role_Permission(<u>role_id</u>, <u>permission_id</u>, granted_at) | FD1: {role_id, permission_id} → {granted_at} | ✓ | ✓ | ✓ |
| B | Country(<u>country_id</u>, name, iso_code, phone_code) | FD1: {country_id} → {name, iso_code, phone_code} | ✓ | ✓ | ✓ |
| B | City(<u>city_id</u>, name, country_id) | FD1: {city_id} → {name, country_id} | ✓ | ✓ | ✓ |
| B | Address(<u>address_id</u>, street, postal_code, city_id) | FD1: {address_id} → {street, postal_code, city_id} | ✓ | ✓ | ✓ |
| B | Currency(<u>currency_id</u>, code, symbol, name) | FD1: {currency_id} → {code, symbol, name} | ✓ | ✓ | ✓ |
| B | Language(<u>language_id</u>, name, iso_code) | FD1: {language_id} → {name, iso_code} | ✓ | ✓ | ✓ |
| B | Industry(<u>industry_id</u>, name, parent_industry_id) | FD1: {industry_id} → {name, parent_industry_id} | ✓ | ✓ | ✓ |
| B | Employment_Type(<u>type_id</u>, name) | FD1: {type_id} → {name} | ✓ | ✓ | ✓ |
| B | Experience_Level(<u>level_id</u>, name, min_years, max_years) | FD1: {level_id} → {name, min_years, max_years} | ✓ | ✓ | ✓ |
| C | Candidate(<u>candidate_id</u>, first_name, last_name, birth_date, gender, headline, summary, expected_salary, availability_date, user_id) | FD1: {candidate_id} → {first_name, last_name, birth_date, gender, headline, summary, expected_salary, availability_date, user_id} | ✓ | ✓ | ✓ |
| C | Institution(<u>institution_id</u>, name, type) | FD1: {institution_id} → {name, type} | ✓ | ✓ | ✓ |
| C | Degree_Level(<u>degree_level_id</u>, name) | FD1: {degree_level_id} → {name} | ✓ | ✓ | ✓ |
| C | Skill_Category(<u>category_id</u>, name, parent_category_id) | FD1: {category_id} → {name, parent_category_id} | ✓ | ✓ | ✓ |
| C | Skill(<u>skill_id</u>, name) | FD1: {skill_id} → {name} | ✓ | ✓ | ✓ |
| C | Certification(<u>certification_id</u>, name, issuing_organization) | FD1: {certification_id} → {name, issuing_organization} | ✓ | ✓ | ✓ |
| C | Resume(<u>resume_id</u>, file_path, title, is_primary, uploaded_at, candidate_id) | FD1: {resume_id} → {file_path, title, is_primary, uploaded_at, candidate_id} | ✓ | ✓ | ✓ |
| C | Job_Alert(<u>alert_id</u>, frequency, candidate_id) | FD1: {alert_id} → {frequency, candidate_id} | ✓ | ✓ | ✓ |
| C | Education(<u>education_id</u>, field_of_study, start_date, end_date, gpa, <u>candidate_id</u>, institution_id, degree_level_id) | FD1: {education_id, candidate_id} → {field_of_study, start_date, end_date, gpa, institution_id, degree_level_id} | ✓ | ✓ | ✓ |
| C | Work_Experience(<u>experience_id</u>, company_name, job_title, start_date, end_date, description, <u>candidate_id</u>) | FD1: {experience_id, candidate_id} → {company_name, job_title, start_date, end_date, description} | ✓ | ✓ | ✓ |
| C | Project(<u>project_id</u>, title, description, url, start_date, end_date, <u>candidate_id</u>) | FD1: {project_id, candidate_id} → {title, description, url, start_date, end_date} | ✓ | ✓ | ✓ |
| C | Reference(<u>reference_id</u>, name, relationship, email, phone, <u>candidate_id</u>) | FD1: {reference_id, candidate_id} → {name, relationship, email, phone} | ✓ | ✓ | ✓ |
| C | Job_Alert_Keyword(<u>alert_id</u>, <u>keyword</u>) | all-key relation, no non-key attribute | ✓ | ✓ | ✓ |
| C | Candidate_Address(<u>candidate_id</u>, address_id) | FD1: {candidate_id} → {address_id} | ✓ | ✓ | ✓ |
| C | Candidate_Country(<u>candidate_id</u>, nationality_id) | FD1: {candidate_id} → {nationality_id} | ✓ | ✓ | ✓ |
| C | Institution_City(<u>institution_id</u>, city_id) | FD1: {institution_id} → {city_id} | ✓ | ✓ | ✓ |
| C | Skill_Skill_Category(<u>skill_id</u>, category_id) | FD1: {skill_id} → {category_id} | ✓ | ✓ | ✓ |
| C | Job_Alert_Job_Category(<u>alert_id</u>, category_id) | FD1: {alert_id} → {category_id} | ✓ | ✓ | ✓ |
| C | Job_Alert_City(<u>alert_id</u>, city_id) | FD1: {alert_id} → {city_id} | ✓ | ✓ | ✓ |
| C | Candidate_Skill(<u>candidate_id</u>, <u>skill_id</u>, proficiency, years_of_experience) | FD1: {candidate_id, skill_id} → {proficiency, years_of_experience} | ✓ | ✓ | ✓ |
| C | Candidate_Certification(<u>candidate_id</u>, <u>certification_id</u>, issue_date, expiry_date, credential_url) | FD1: {candidate_id, certification_id} → {issue_date, expiry_date, credential_url} | ✓ | ✓ | ✓ |
| C | Candidate_Language(<u>candidate_id</u>, <u>language_id</u>, proficiency_level) | FD1: {candidate_id, language_id} → {proficiency_level} | ✓ | ✓ | ✓ |
| C | Candidate_Connection(<u>candidate_id</u>, <u>connected_candidate_id</u>, status, connected_at) | FD1: {candidate_id, connected_candidate_id} → {status, connected_at} | ✓ | ✓ | ✓ |
| C | Saved_Job(<u>candidate_id</u>, <u>job_id</u>, saved_at) | FD1: {candidate_id, job_id} → {saved_at} | ✓ | ✓ | ✓ |
| C | Follow_Company(<u>candidate_id</u>, <u>company_id</u>, followed_at) | FD1: {candidate_id, company_id} → {followed_at} | ✓ | ✓ | ✓ |
| D | Company(<u>company_id</u>, name, size, website, logo, description, founded_year, parent_company_id) | FD1: {company_id} → {name, size, website, logo, description, founded_year, parent_company_id} | ✓ | ✓ | ✓ |
| D | Branch(<u>branch_id</u>, name, is_headquarters, company_id, address_id) | FD1: {branch_id} → {name, is_headquarters, company_id, address_id} | ✓ | ✓ | ✓ |
| D | Department(<u>department_id</u>, name, company_id, parent_department_id) | FD1: {department_id} → {name, company_id, parent_department_id} | ✓ | ✓ | ✓ |
| D | Recruiter(<u>recruiter_id</u>, job_title, user_id, company_id, mentor_id, supervisor_id) | FD1: {recruiter_id} → {job_title, user_id, company_id, mentor_id, supervisor_id} | ✓ | ✓ | ✓ |
| D | Benefit(<u>benefit_id</u>, name, description) | FD1: {benefit_id} → {name, description} | ✓ | ✓ | ✓ |
| D | Company_Review(<u>review_id</u>, rating, title, comment, created_at, company_id, candidate_id) | FD1: {review_id} → {rating, title, comment, created_at, company_id, candidate_id} | ✓ | ✓ | ✓ |
| D | Company_Verification(<u>verification_id</u>, document_path, status, verified_at, company_id) | FD1: {verification_id} → {document_path, status, verified_at, company_id} | ✓ | ✓ | ✓ |
| D | Talent_Pool(<u>pool_id</u>, name, description, company_id) | FD1: {pool_id} → {name, description, company_id} | ✓ | ✓ | ✓ |
| D | Company_Industry(<u>company_id</u>, industry_id) | FD1: {company_id} → {industry_id} | ✓ | ✓ | ✓ |
| D | Recruiter_Department(<u>recruiter_id</u>, department_id) | FD1: {recruiter_id} → {department_id} | ✓ | ✓ | ✓ |
| D | Company_Verification_Admin(<u>verification_id</u>, verified_by) | FD1: {verification_id} → {verified_by} | ✓ | ✓ | ✓ |
| D | Talent_Pool_Recruiter(<u>pool_id</u>, created_by) | FD1: {pool_id} → {created_by} | ✓ | ✓ | ✓ |
| D | Company_Benefit(<u>company_id</u>, <u>benefit_id</u>) | all-key relation, no non-key attribute | ✓ | ✓ | ✓ |
| D | Talent_Pool_Candidate(<u>pool_id</u>, <u>candidate_id</u>, added_by, added_at) | FD1: {pool_id, candidate_id} → {added_by, added_at} | ✓ | ✓ | ✓ |
| E | Job_Category(<u>category_id</u>, name, parent_category_id) | FD1: {category_id} → {name, parent_category_id} | ✓ | ✓ | ✓ |
| E | Job_Posting(<u>job_id</u>, title, description, salary_min, salary_max, vacancies, posted_date, deadline, status, company_id, reposted_from_job_id) | FD1: {job_id} → {title, description, salary_min, salary_max, vacancies, posted_date, deadline, status, company_id, reposted_from_job_id} | ✓ | ✓ | ✓ |
| E | Tag(<u>tag_id</u>, name) | FD1: {tag_id} → {name} | ✓ | ✓ | ✓ |
| E | Job_View(<u>view_id</u>, viewed_at, job_id, candidate_id) | FD1: {view_id} → {viewed_at, job_id, candidate_id} | ✓ | ✓ | ✓ |
| E | Job_Report(<u>report_id</u>, reason, status, job_id, reporter_id) | FD1: {report_id} → {reason, status, job_id, reporter_id} | ✓ | ✓ | ✓ |
| E | Job_Question(<u>question_id</u>, question_text, question_type, is_required, <u>job_id</u>) | FD1: {question_id, job_id} → {question_text, question_type, is_required} | ✓ | ✓ | ✓ |
| E | Job_Posting_Recruiter(<u>job_id</u>, recruiter_id) | FD1: {job_id} → {recruiter_id} | ✓ | ✓ | ✓ |
| E | Job_Posting_Branch(<u>job_id</u>, branch_id) | FD1: {job_id} → {branch_id} | ✓ | ✓ | ✓ |
| E | Job_Posting_Job_Category(<u>job_id</u>, category_id) | FD1: {job_id} → {category_id} | ✓ | ✓ | ✓ |
| E | Job_Posting_Employment_Type(<u>job_id</u>, type_id) | FD1: {job_id} → {type_id} | ✓ | ✓ | ✓ |
| E | Job_Posting_Experience_Level(<u>job_id</u>, level_id) | FD1: {job_id} → {level_id} | ✓ | ✓ | ✓ |
| E | Job_Posting_Currency(<u>job_id</u>, currency_id) | FD1: {job_id} → {currency_id} | ✓ | ✓ | ✓ |
| E | Job_Report_Admin(<u>report_id</u>, reviewed_by) | FD1: {report_id} → {reviewed_by} | ✓ | ✓ | ✓ |
| E | Job_Skill(<u>job_id</u>, <u>skill_id</u>, is_required, min_proficiency) | FD1: {job_id, skill_id} → {is_required, min_proficiency} | ✓ | ✓ | ✓ |
| E | Job_Benefit(<u>job_id</u>, <u>benefit_id</u>) | all-key relation, no non-key attribute | ✓ | ✓ | ✓ |
| E | Job_Tag(<u>job_id</u>, <u>tag_id</u>) | all-key relation, no non-key attribute | ✓ | ✓ | ✓ |
| F | Application(<u>application_id</u>, cover_letter, applied_at, job_id, candidate_id, status_id, previous_application_id) | FD1: {application_id} → {cover_letter, applied_at, job_id, candidate_id, status_id, previous_application_id} | ✓ | ✓ | ✓ |
| F | Application_Status(<u>status_id</u>, name, sort_order) | FD1: {status_id} → {name, sort_order} | ✓ | ✓ | ✓ |
| F | Application_Source(<u>source_id</u>, name) | FD1: {source_id} → {name} | ✓ | ✓ | ✓ |
| F | Rejection_Reason(<u>reason_id</u>, reason_text, application_id) | FD1: {reason_id} → {reason_text, application_id} | ✓ | ✓ | ✓ |
| F | Recruiter_Note(<u>note_id</u>, note_text, created_at, application_id, recruiter_id) | FD1: {note_id} → {note_text, created_at, application_id, recruiter_id} | ✓ | ✓ | ✓ |
| F | Background_Check(<u>check_id</u>, provider, status, result, checked_at, application_id) | FD1: {check_id} → {provider, status, result, checked_at, application_id} | ✓ | ✓ | ✓ |
| F | Referral(<u>referral_id</u>, status, created_at, referrer_id, referred_id, job_id) | FD1: {referral_id} → {status, created_at, referrer_id, referred_id, job_id} | ✓ | ✓ | ✓ |
| F | Application_Status_History(<u>history_id</u>, changed_at, note, <u>application_id</u>, status_id) | FD1: {history_id, application_id} → {changed_at, note, status_id} | ✓ | ✓ | ✓ |
| F | Application_Answer(<u>answer_id</u>, answer_text, <u>application_id</u>, question_id) | FD1: {answer_id, application_id} → {answer_text, question_id}; FD2: {application_id} → {job_id} (partial). After 2NF: job_id moved out; application_id → job_id is kept in APPLICATION | ✓ | ✗ → ✓ after decomposition | ✓ |
| F | Application_Resume(<u>application_id</u>, resume_id) | FD1: {application_id} → {resume_id} | ✓ | ✓ | ✓ |
| F | Application_Application_Source(<u>application_id</u>, source_id) | FD1: {application_id} → {source_id} | ✓ | ✓ | ✓ |
| F | Application_Status_History_User(<u>history_id</u>, <u>application_id</u>, changed_by) | FD1: {history_id, application_id} → {changed_by} | ✓ | ✓ | ✓ |
| F | Rejection_Reason_Recruiter(<u>reason_id</u>, rejected_by) | FD1: {reason_id} → {rejected_by} | ✓ | ✓ | ✓ |
| G | Assessment_Template(<u>assessment_id</u>, assessment_title, description, duration_minutes, total_marks, passing_score, created_at, is_active, company_id) | FD1: {assessment_id} → {assessment_title, description, duration_minutes, total_marks, passing_score, created_at, is_active, company_id} | ✓ | ✓ | ✓ |
| G | Candidate_Assessment_Attempt(<u>attempt_id</u>, started_at, submitted_at, attempt_status, attempt_number, assessment_id, application_id) | FD1: {attempt_id} → {started_at, submitted_at, attempt_status, attempt_number, assessment_id, application_id} | ✓ | ✓ | ✓ |
| G | Assessment_Result(<u>result_id</u>, evaluated_at, evaluation_status, attempt_id) | FD1: {result_id} → {evaluated_at, evaluation_status, attempt_id} | ✓ | ✓ | ✓ |
| G | Assessment_Question(<u>question_id</u>, question_text, question_type, difficulty_level, marks, correct_answer, created_at, <u>assessment_id</u>) | FD1: {question_id, assessment_id} → {question_text, question_type, difficulty_level, marks, correct_answer, created_at} | ✓ | ✓ | ✓ |
| G | Assessment_Answer(<u>answer_id</u>, answer_text, marks_awarded, is_correct, submitted_at, <u>attempt_id</u>, question_id) | FD1: {answer_id, attempt_id} → {answer_text, marks_awarded, is_correct, submitted_at, question_id}; FD2: {attempt_id} → {assessment_id} (partial). After 2NF: assessment_id moved out; attempt_id → assessment_id is kept in CANDIDATE_ASSESSMENT_ATTEMPT | ✓ | ✗ → ✓ after decomposition | ✓ |
| G | Assessment_Template_User(<u>assessment_id</u>, created_by) | FD1: {assessment_id} → {created_by} | ✓ | ✓ | ✓ |
| H | Interview_Round(<u>round_id</u>, name, round_order) | FD1: {round_id} → {name, round_order} | ✓ | ✓ | ✓ |
| H | Interview(<u>interview_id</u>, scheduled_at, mode, meeting_link, status, application_id, round_id, previous_interview_id) | FD1: {interview_id} → {scheduled_at, mode, meeting_link, status, application_id, round_id, previous_interview_id} | ✓ | ✓ | ✓ |
| H | Offer(<u>offer_id</u>, offered_salary, start_date, expiry_date, status, application_id) | FD1: {offer_id} → {offered_salary, start_date, expiry_date, status, application_id} | ✓ | ✓ | ✓ |
| H | Employment_Contract(<u>contract_id</u>, contract_type, start_date, end_date, signed_at, offer_id) | FD1: {contract_id} → {contract_type, start_date, end_date, signed_at, offer_id} | ✓ | ✓ | ✓ |
| H | Interview_Feedback(<u>feedback_id</u>, rating, comments, recommendation, <u>interview_id</u>, recruiter_id) | FD1: {feedback_id, interview_id} → {rating, comments, recommendation, recruiter_id} | ✓ | ✓ | ✓ |
| H | Interview_Branch(<u>interview_id</u>, branch_id) | FD1: {interview_id} → {branch_id} | ✓ | ✓ | ✓ |
| H | Offer_Currency(<u>offer_id</u>, currency_id) | FD1: {offer_id} → {currency_id} | ✓ | ✓ | ✓ |
| H | Offer_Recruiter(<u>offer_id</u>, issued_by) | FD1: {offer_id} → {issued_by} | ✓ | ✓ | ✓ |
| H | Interview_Panel(<u>interview_id</u>, <u>recruiter_id</u>, panel_role) | FD1: {interview_id, recruiter_id} → {panel_role} | ✓ | ✓ | ✓ |
| I | Message(<u>message_id</u>, body, sent_at, is_read, sender_id, receiver_id, parent_message_id) | FD1: {message_id} → {body, sent_at, is_read, sender_id, receiver_id, parent_message_id} | ✓ | ✓ | ✓ |
| I | Email_Template(<u>template_id</u>, name, subject, body, company_id) | FD1: {template_id} → {name, subject, body, company_id} | ✓ | ✓ | ✓ |
| I | Support_Ticket(<u>ticket_id</u>, subject, status, priority, created_at, user_id) | FD1: {ticket_id} → {subject, status, priority, created_at, user_id} | ✓ | ✓ | ✓ |
| I | Career_Article(<u>article_id</u>, title, body, category, published_at, author_id) | FD1: {article_id} → {title, body, category, published_at, author_id} | ✓ | ✓ | ✓ |
| I | Article_Comment(<u>comment_id</u>, body, created_at, article_id, user_id, parent_comment_id) | FD1: {comment_id} → {body, created_at, article_id, user_id, parent_comment_id} | ✓ | ✓ | ✓ |
| I | Ticket_Reply(<u>reply_id</u>, body, sent_at, <u>ticket_id</u>, user_id) | FD1: {reply_id, ticket_id} → {body, sent_at, user_id} | ✓ | ✓ | ✓ |
| I | Message_Attachment(<u>message_id</u>, <u>file_path</u>, <u>file_type</u>) | all-key relation, no non-key attribute | ✓ | ✓ | ✓ |
| I | Message_Application(<u>message_id</u>, application_id) | FD1: {message_id} → {application_id} | ✓ | ✓ | ✓ |
| I | Support_Ticket_Admin(<u>ticket_id</u>, assigned_admin_id) | FD1: {ticket_id} → {assigned_admin_id} | ✓ | ✓ | ✓ |
| J | Subscription_Plan(<u>plan_id</u>, name, price, duration_days, max_job_posts) | FD1: {plan_id} → {name, price, duration_days, max_job_posts} | ✓ | ✓ | ✓ |
| J | Company_Subscription(<u>subscription_id</u>, start_date, end_date, status, company_id, plan_id) | FD1: {subscription_id} → {start_date, end_date, status, company_id, plan_id} | ✓ | ✓ | ✓ |
| J | Payment(<u>payment_id</u>, amount, method, paid_at, transaction_ref, subscription_id) | FD1: {payment_id} → {amount, method, paid_at, transaction_ref, subscription_id} | ✓ | ✓ | ✓ |
| J | Invoice(<u>invoice_id</u>, invoice_number, issued_at, tax_amount, payment_id) | FD1: {invoice_id} → {invoice_number, issued_at, tax_amount, payment_id} | ✓ | ✓ | ✓ |
| J | Subscription_Plan_Currency(<u>plan_id</u>, currency_id) | FD1: {plan_id} → {currency_id} | ✓ | ✓ | ✓ |
