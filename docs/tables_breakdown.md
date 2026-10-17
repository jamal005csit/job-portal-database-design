# Job Portal & Recruitment System: ERD Entities

This design has **84 tables** (71 core entities + 13 associative/junction tables) across 8 modules, over 100 relationships, and 15 recursive (self-referencing) relationships.  
**Key:**

* **(PK)** \= Primary Key  
* **(FK)** \= Foreign Key  
* **(FK→self)** \= Recursive Relationship

## **A. Users & Access (8)**

| Entity | Attributes |
| :---- | :---- |
| **User** | user\_id (PK), email, password\_hash, phone, status, created\_at, role\_id (FK) |
| **Role** | role\_id (PK), name, description, parent\_role\_id (FK→self) |
| **Permission** | permission\_id (PK), name, description |
| **Role\_Permission** | role\_id (FK), permission\_id (FK), granted\_at |
| **Login\_History** | log\_id (PK), user\_id (FK), ip\_address, device, login\_time |
| **Notification** | notification\_id (PK), user\_id (FK), type, message, is\_read, created\_at |
| **Admin** | admin\_id (PK/FK→User), department, access\_level |
| **Audit\_Log** | audit\_id (PK), user\_id (FK), action, table\_name, record\_id, timestamp |

## **B. Lookup & Location (8)**

| Entity | Attributes |
| :---- | :---- |
| **Country** | country\_id (PK), name, iso\_code, phone\_code |
| **City** | city\_id (PK), country\_id (FK), name |
| **Address** | address\_id (PK), city\_id (FK), street, postal\_code |
| **Currency** | currency\_id (PK), code, symbol, name |
| **Language** | language\_id (PK), name, iso\_code |
| **Industry** | industry\_id (PK), name, parent\_industry\_id (FK→self) |
| **Employment\_Type** | type\_id (PK), name (full-time, part-time, contract, internship) |
| **Experience\_Level** | level\_id (PK), name, min\_years, max\_years |

## **C. Candidate Profile (18)**

| Entity | Attributes |
| :---- | :---- |
| **Candidate** | candidate\_id (PK/FK→User), first\_name, last\_name, birth\_date, gender, headline, summary, expected\_salary, availability\_date, address\_id (FK), nationality\_id (FK→Country) |
| **Education** | education\_id (PK), candidate\_id (FK), institution\_id (FK), degree\_level\_id (FK), field\_of\_study, start\_date, end\_date, gpa |
| **Institution** | institution\_id (PK), name, city\_id (FK), type |
| **Degree\_Level** | degree\_level\_id (PK), name (BSc, MSc, PhD…) |
| **Work\_Experience** | experience\_id (PK), candidate\_id (FK), company\_name, job\_title, start\_date, end\_date, description, is\_current |
| **Skill\_Category** | category\_id (PK), name, parent\_category\_id (FK→self) |
| **Skill** | skill\_id (PK), name, category\_id (FK) |
| **Candidate\_Skill** | candidate\_id (FK), skill\_id (FK), proficiency, years\_of\_experience |
| **Certification** | certification\_id (PK), name, issuing\_organization |
| **Candidate\_Certification** | candidate\_id (FK), certification\_id (FK), issue\_date, expiry\_date, credential\_url |
| **Candidate\_Language** | candidate\_id (FK), language\_id (FK), proficiency\_level |
| **Resume** | resume\_id (PK), candidate\_id (FK), file\_path, title, is\_primary, uploaded\_at |
| **Project** | project\_id (PK), candidate\_id (FK), title, description, url, start\_date, end\_date |
| **Reference** | reference\_id (PK), candidate\_id (FK), name, relationship, email, phone |
| **Candidate\_Connection** | candidate\_id (FK), connected\_candidate\_id (FK→self), status, connected\_at |
| **Saved\_Job** | candidate\_id (FK), job\_id (FK), saved\_at |
| **Job\_Alert** | alert\_id (PK), candidate\_id (FK), keywords, category\_id (FK), city\_id (FK), frequency |
| **Follow\_Company** | candidate\_id (FK), company\_id (FK), followed\_at |

## **D. Company / Employer (10)**

| Entity | Attributes |
| :---- | :---- |
| **Company** | company\_id (PK), name, industry\_id (FK), size, website, logo, description, founded\_year, parent\_company\_id (FK→self) |
| **Branch** | branch\_id (PK), company\_id (FK), address\_id (FK), name, is\_headquarters |
| **Department** | department\_id (PK), company\_id (FK), name, parent\_department\_id (FK→self) |
| **Recruiter** | recruiter\_id (PK/FK→User), company\_id (FK), department\_id (FK), job\_title, mentor\_id (FK→self) |
| **Benefit** | benefit\_id (PK), name, description |
| **Company\_Benefit** | company\_id (FK), benefit\_id (FK) |
| **Company\_Review** | review\_id (PK), company\_id (FK), candidate\_id (FK), rating, title, comment, created\_at |
| **Company\_Verification** | verification\_id (PK), company\_id (FK), document\_path, status, verified\_by (FK→Admin), verified\_at |
| **Talent\_Pool** | pool\_id (PK), company\_id (FK), name, description, created\_by (FK→Recruiter) |
| **Talent\_Pool\_Candidate** | pool\_id (FK), candidate\_id (FK), added\_by (FK→Recruiter), added\_at |

## **E. Jobs (9)**

| Entity | Attributes |
| :---- | :---- |
| **Job\_Category** | category\_id (PK), name, parent\_category\_id (FK→self) |
| **Job\_Posting** | job\_id (PK), company\_id (FK), recruiter\_id (FK), branch\_id (FK), category\_id (FK), type\_id (FK), level\_id (FK), currency\_id (FK), title, description, salary\_min, salary\_max, vacancies, posted\_date, deadline, status, reposted\_from\_job\_id (FK→self) |
| **Job\_Skill** | job\_id (FK), skill\_id (FK), is\_required, min\_proficiency |
| **Job\_Benefit** | job\_id (FK), benefit\_id (FK) |
| **Job\_Question** | question\_id (PK), job\_id (FK), question\_text, question\_type, is\_required |
| **Tag** | tag\_id (PK), name |
| **Job\_Tag** | job\_id (FK), tag\_id (FK) |
| **Job\_View** | view\_id (PK), job\_id (FK), candidate\_id (FK), viewed\_at |
| **Job\_Report** | report\_id (PK), job\_id (FK), reporter\_id (FK→User), reason, status, reviewed\_by (FK→Admin) |

## **F. Application & Hiring Pipeline (20)**

| Entity | Attributes |
| :---- | :---- |
| **Application** | application\_id (PK), job\_id (FK), candidate\_id (FK), resume\_id (FK), status\_id (FK), source\_id (FK), cover\_letter, applied\_at, previous\_application\_id (FK→self) |
| **Application\_Status** | status\_id (PK), name, sort\_order (Applied, Screening, Interview, Offer, Rejected…) |
| **Application\_Status\_History** | history\_id (PK), application\_id (FK), status\_id (FK), changed\_by (FK→User), changed\_at, note |
| **Application\_Source** | source\_id (PK), name (Website, Referral, LinkedIn…) |
| **Application\_Answer** | answer\_id (PK), application\_id (FK), question\_id (FK), answer\_text |
| **Rejection\_Reason** | reason\_id (PK), application\_id (FK), reason\_text, rejected\_by (FK→Recruiter) |
| **Recruiter\_Note** | note\_id (PK), application\_id (FK), recruiter\_id (FK), note\_text, created\_at |
| **Background\_Check** | check\_id (PK), application\_id (FK), provider, status, result, checked\_at |
| **Referral** | referral\_id (PK), referrer\_id (FK→Candidate), referred\_id (FK→Candidate), job\_id (FK), status, created\_at |
| **Assessment\_Template** | assessment\_id (PK), company\_id (FK→Company), created\_by (FK→User), assessment\_title, description, duration\_minutes, total\_marks, passing\_score, created\_at, is\_active |
| **Assessment\_Question** | question\_id (PK), assessment\_id (FK→Assessment\_Template), question\_text, question\_type, difficulty\_level, marks, correct\_answer, created\_at |
| **Candidate\_Assessment\_Attempt** | attempt\_id (PK), assessment\_id (FK→Assessment\_Template), application\_id (FK→Application), started\_at, submitted\_at, attempt\_status, attempt\_number |
| **Assessment\_Answer** | answer\_id (PK), attempt\_id (FK→Candidate\_Assessment\_Attempt), question\_id (FK→Assessment\_Question), answer\_text, marks\_awarded, is\_correct, submitted\_at |
| **Assessment\_Result** | result\_id (PK), attempt\_id (FK, UNIQUE→Candidate\_Assessment\_Attempt), total\_score, percentage, passed, evaluated\_at, evaluation\_status |
| **Interview\_Round** | round\_id (PK), name, round\_order (HR, Technical, Final…) |
| **Interview** | interview\_id (PK), application\_id (FK), round\_id (FK), scheduled\_at, mode, meeting\_link, branch\_id (FK), status, previous\_interview\_id (FK→self) |
| **Interview\_Panel** | interview\_id (FK), recruiter\_id (FK), panel\_role |
| **Interview\_Feedback** | feedback\_id (PK), interview\_id (FK), recruiter\_id (FK), rating, comments, recommendation |
| **Offer** | offer\_id (PK), application\_id (FK), currency\_id (FK), offered\_salary, start\_date, expiry\_date, status, issued\_by (FK→Recruiter) |
| **Employment\_Contract** | contract\_id (PK), offer\_id (FK), contract\_type, start\_date, end\_date, signed\_at |

## **G. Communication, Content & Support (7)**

| Entity | Attributes |
| :---- | :---- |
| **Message** | message\_id (PK), sender\_id (FK→User), receiver\_id (FK→User), application\_id (FK), body, sent\_at, is\_read, parent\_message\_id (FK→self) |
| **Message\_Attachment** | attachment\_id (PK), message\_id (FK), file\_path, file\_type |
| **Email\_Template** | template\_id (PK), company\_id (FK), name, subject, body |
| **Support\_Ticket** | ticket\_id (PK), user\_id (FK), assigned\_admin\_id (FK→Admin), subject, status, priority, created\_at |
| **Ticket\_Reply** | reply\_id (PK), ticket\_id (FK), user\_id (FK), body, sent\_at |
| **Career\_Article** | article\_id (PK), author\_id (FK→Admin), title, body, category, published\_at |
| **Article\_Comment** | comment\_id (PK), article\_id (FK), user\_id (FK), body, created\_at, parent\_comment\_id (FK→self) |

## **H. Billing (4)**

| Entity | Attributes |
| :---- | :---- |
| **Subscription\_Plan** | plan\_id (PK), name, price, currency\_id (FK), duration\_days, max\_job\_posts |
| **Company\_Subscription** | subscription\_id (PK), company\_id (FK), plan\_id (FK), start\_date, end\_date, status |
| **Payment** | payment\_id (PK), subscription\_id (FK), amount, method, paid\_at, transaction\_ref |
| **Invoice** | invoice\_id (PK), payment\_id (FK), invoice\_number, issued\_at, tax\_amount |

## **Recursive Relationships (15)**

All of these follow the supervisor-style pattern: one entity relates to itself through a Foreign Key to its own Primary Key.

| \# | Entity | Meaning | Cardinality |
| :---- | :---- | :---- | :---- |
| **1** | Role | parent role / sub-role | 1 : N |
| **2** | Industry | industry → sub-industry | 1 : N |
| **3** | Skill\_Category | category → sub-category | 1 : N |
| **4** | Job\_Category | category → sub-category | 1 : N |
| **5** | Company | parent company → subsidiaries | 1 : N |
| **6** | Department | department → sub-department | 1 : N |
| **7** | Recruiter | mentor → mentees | 1 : N |
| **8** | Job\_Posting | original job → reposted versions | 1 : N |
| **9** | Application | previous application → re-application | 1 : N |
| **10** | Interview | previous round → next round | 1 : 1 |
| **11** | Message | message → replies | 1 : N |
| **12** | Article\_Comment | comment → replies | 1 : N |
| **13** | Candidate\_Connection | candidate connects with candidate | M : N |
| **14** | Referral | candidate refers candidate | M : N |
| **15** | Recruiter (optional) | supervisor → supervised recruiters | 1 : N |

**Note on Diagramming:** Numbers 13 and 14 are M:N recursive relationships. Each must become its own associative entity in the final diagram.

## **Main Relationships**

* **User** 1:1 **Candidate / Recruiter / Admin** (ISA subtype, specialization)  
* **Role** M:N **Permission** via Role\_Permission  
* **Role** 1:N **User**  
* **User** 1:N **Login\_History**  
* **User** 1:N **Notification**  
* **Country** 1:N **City** 1:N **Address**  
* **Candidate** 1:N **Education**, **Work\_Experience**, **Resume**, **Project**, **Reference**, **Job\_Alert**  
* **Candidate** M:N **Skill** via Candidate\_Skill  
* **Candidate** M:N **Certification** via Candidate\_Certification  
* **Candidate** M:N **Language** via Candidate\_Language  
* **Candidate** M:N **Job** via Saved\_Job, Application, and Job\_View  
* **Candidate** M:N **Company** via Follow\_Company and Company\_Review (with attributes)  
* **Education** N:1 **Institution**  
* **Education** N:1 **Degree\_Level**  
* **Company** 1:N **Branch**, **Department**, **Recruiter**, **Job\_Posting**, **Email\_Template**, **Talent\_Pool**  
* **Company** M:N **Benefit** via Company\_Benefit  
* **Company** 1:N **Company\_Verification**  
* **Talent\_Pool** M:N **Candidate** via Talent\_Pool\_Candidate  
* **Recruiter** 1:N **Job\_Posting**  
* **Job\_Posting** M:N **Skill** via Job\_Skill  
* **Job\_Posting** M:N **Benefit** via Job\_Benefit  
* **Job\_Posting** M:N **Tag** via Job\_Tag  
* **Job\_Posting** 1:N **Job\_Question**, **Job\_Report**  
* **Job\_Posting** N:1 **Job\_Category**, **Employment\_Type**, **Experience\_Level**, **Currency**  
* **Application** N:1 **Job\_Posting**, **Candidate**, **Resume**, **Application\_Status**, **Application\_Source**  
* **Application** 1:N **Application\_Answer**, **Status\_History**, **Recruiter\_Note**, **Background\_Check**, **Interview**, **Candidate\_Assessment\_Attempt**  
* **Application** 1:1 **Rejection\_Reason**  
* **Application** 1:N **Offer**  
* **Application\_Answer** N:1 **Job\_Question**  
* **Interview** N:1 **Interview\_Round**  
* **Interview** M:N **Recruiter** via Interview\_Panel (panel\_role attribute)  
* **Interview** 1:N **Interview\_Feedback**  
* **Offer** 1:1 **Employment\_Contract**  
* **Company** 1:N **Assessment\_Template**  
* **User** 1:N **Assessment\_Template** (created\_by)  
* **Assessment\_Template** 1:N **Assessment\_Question**  
* **Assessment\_Template** 1:N **Candidate\_Assessment\_Attempt**  
* **Candidate\_Assessment\_Attempt** 1:N **Assessment\_Answer**  
* **Assessment\_Question** 1:N **Assessment\_Answer**  
* **Candidate\_Assessment\_Attempt** 1:1 (optional) **Assessment\_Result** — enforce UNIQUE(attempt\_id)  
* **Company** 1:N **Company\_Subscription** N:1 **Subscription\_Plan**  
* **Company\_Subscription** 1:N **Payment** 1:1 **Invoice**  
* **Message** 1:N **Message\_Attachment**  
* **User** 1:N **Support\_Ticket**, **Ticket\_Reply**, **Article\_Comment**  
* **Admin** 1:N **Career\_Article** and **Company\_Verification**

## **Tips for the Diagram**

* **Colour-code modules (A–H)** so a large diagram stays visually readable.  
* **Draw the subtype (ISA) triangle** for User → Candidate / Recruiter / Admin, as it counts as extra structure.  
* **Show junction tables as entities** (Candidate\_Skill, Interview\_Panel, etc.). They have their own attributes, so they count as distinct entities.  
* **Use weak entities** where it fits, such as Education (depends on Candidate) and Application\_Answer (depends on Application), marked with a double border.  
* **If 84 is too many for one page**, split it into one diagram per module plus a "master" diagram showing only the main overarching entities.