# Job Portal & Recruitment System: ERD Entities

This design has **84 tables** (71 core entities + 13 associative/junction tables) across 8 modules, over 100 relationships, and 15 recursive relationships (12 direct self-references, 1 optional one-to-one self-reference, 2 recursive many-to-many via associative tables).  
**Key:**

* **(PK)** \= Primary Key  
* **(FK)** \= Foreign Key  
* **(FK→self)** \= Recursive Relationship (FK to the same table's PK)
* **NOT NULL** \= mandatory FK: the row cannot exist without an existing referenced row
* **NULL** \= optional FK: the row may exist without a referenced row (FK left NULL)
* Every FK below is marked NOT NULL or NULL as declared in db/duckdb/schema.sql. Every PK column is NOT NULL. Nullability of non-key attributes is listed in data\_dictionary.md.

## **A. Users & Access (8)**

| Entity | Attributes |
| :---- | :---- |
| **User** | user\_id (PK), email, password\_hash, phone, status, created\_at, role\_id (FK, NULL) |
| **Role** | role\_id (PK), name, description, parent\_role\_id (FK→self, NULL) |
| **Permission** | permission\_id (PK), name, description |
| **Role\_Permission** | role\_id (PK/FK, NOT NULL), permission\_id (PK/FK, NOT NULL), granted\_at |
| **Login\_History** | log\_id (PK), user\_id (FK, NOT NULL), ip\_address, device, login\_time |
| **Notification** | notification\_id (PK), user\_id (FK, NOT NULL), type, message, is\_read, created\_at |
| **Admin** | admin\_id (PK/FK→User, NOT NULL), department, access\_level |
| **Audit\_Log** | audit\_id (PK), user\_id (FK, NOT NULL), action, table\_name, record\_id, occurred\_at |

## **B. Lookup & Location (8)**

| Entity | Attributes |
| :---- | :---- |
| **Country** | country\_id (PK), name, iso\_code, phone\_code |
| **City** | city\_id (PK), country\_id (FK, NOT NULL), name |
| **Address** | address\_id (PK), city\_id (FK, NOT NULL), street, postal\_code |
| **Currency** | currency\_id (PK), code, symbol, name |
| **Language** | language\_id (PK), name, iso\_code |
| **Industry** | industry\_id (PK), name, parent\_industry\_id (FK→self, NULL) |
| **Employment\_Type** | type\_id (PK), name (full-time, part-time, contract, internship) |
| **Experience\_Level** | level\_id (PK), name, min\_years, max\_years |

## **C. Candidate Profile (18)**

| Entity | Attributes |
| :---- | :---- |
| **Candidate** | candidate\_id (PK/FK→User, NOT NULL), first\_name, last\_name, birth\_date, gender, headline, summary, expected\_salary, availability\_date, address\_id (FK, NULL), nationality\_id (FK→Country, NULL) |
| **Education** | education\_id (PK), candidate\_id (FK, NOT NULL), institution\_id (FK, NOT NULL), degree\_level\_id (FK, NOT NULL), field\_of\_study, start\_date, end\_date, gpa |
| **Institution** | institution\_id (PK), name, city\_id (FK, NULL), type |
| **Degree\_Level** | degree\_level\_id (PK), name (BSc, MSc, PhD…) |
| **Work\_Experience** | experience\_id (PK), candidate\_id (FK, NOT NULL), company\_name, job\_title, start\_date, end\_date, description, is\_current |
| **Skill\_Category** | category\_id (PK), name, parent\_category\_id (FK→self, NULL) |
| **Skill** | skill\_id (PK), name, category\_id (FK, NULL) |
| **Candidate\_Skill** | candidate\_id (PK/FK, NOT NULL), skill\_id (PK/FK, NOT NULL), proficiency, years\_of\_experience |
| **Certification** | certification\_id (PK), name, issuing\_organization |
| **Candidate\_Certification** | candidate\_id (PK/FK, NOT NULL), certification\_id (PK/FK, NOT NULL), issue\_date, expiry\_date, credential\_url |
| **Candidate\_Language** | candidate\_id (PK/FK, NOT NULL), language\_id (PK/FK, NOT NULL), proficiency\_level |
| **Resume** | resume\_id (PK), candidate\_id (FK, NOT NULL), file\_path, title, is\_primary, uploaded\_at |
| **Project** | project\_id (PK), candidate\_id (FK, NOT NULL), title, description, url, start\_date, end\_date |
| **Reference** | reference\_id (PK), candidate\_id (FK, NOT NULL), name, relationship, email, phone |
| **Candidate\_Connection** | candidate\_id (PK/FK, NOT NULL), connected\_candidate\_id (PK/FK→Candidate, NOT NULL), status, connected\_at |
| **Saved\_Job** | candidate\_id (PK/FK, NOT NULL), job\_id (PK/FK, NOT NULL), saved\_at |
| **Job\_Alert** | alert\_id (PK), candidate\_id (FK, NOT NULL), keywords, category\_id (FK, NULL), city\_id (FK, NULL), frequency |
| **Follow\_Company** | candidate\_id (PK/FK, NOT NULL), company\_id (PK/FK, NOT NULL), followed\_at |

## **D. Company / Employer (10)**

| Entity | Attributes |
| :---- | :---- |
| **Company** | company\_id (PK), name, industry\_id (FK, NULL), size, website, logo, description, founded\_year, parent\_company\_id (FK→self, NULL) |
| **Branch** | branch\_id (PK), company\_id (FK, NOT NULL), address\_id (FK, NOT NULL), name, is\_headquarters |
| **Department** | department\_id (PK), company\_id (FK, NOT NULL), name, parent\_department\_id (FK→self, NULL) |
| **Recruiter** | recruiter\_id (PK/FK→User, NOT NULL), company\_id (FK, NOT NULL), department\_id (FK, NULL), job\_title, mentor\_id (FK→self, NULL), supervisor\_id (FK→self, NULL) |
| **Benefit** | benefit\_id (PK), name, description |
| **Company\_Benefit** | company\_id (PK/FK, NOT NULL), benefit\_id (PK/FK, NOT NULL) |
| **Company\_Review** | review\_id (PK), company\_id (FK, NOT NULL), candidate\_id (FK, NOT NULL), rating, title, comment, created\_at |
| **Company\_Verification** | verification\_id (PK), company\_id (FK, NOT NULL), document\_path, status, verified\_by (FK→Admin, NULL), verified\_at |
| **Talent\_Pool** | pool\_id (PK), company\_id (FK, NOT NULL), name, description, created\_by (FK→Recruiter, NULL) |
| **Talent\_Pool\_Candidate** | pool\_id (PK/FK, NOT NULL), candidate\_id (PK/FK, NOT NULL), added\_by (FK→Recruiter, NULL), added\_at |

## **E. Jobs (9)**

| Entity | Attributes |
| :---- | :---- |
| **Job\_Category** | category\_id (PK), name, parent\_category\_id (FK→self, NULL) |
| **Job\_Posting** | job\_id (PK), company\_id (FK, NOT NULL), recruiter\_id (FK, NULL), branch\_id (FK, NULL), category\_id (FK, NULL), type\_id (FK, NULL), level\_id (FK, NULL), currency\_id (FK, NULL), title, description, salary\_min, salary\_max, vacancies, posted\_date, deadline, status, reposted\_from\_job\_id (FK→self, NULL) |
| **Job\_Skill** | job\_id (PK/FK, NOT NULL), skill\_id (PK/FK, NOT NULL), is\_required, min\_proficiency |
| **Job\_Benefit** | job\_id (PK/FK, NOT NULL), benefit\_id (PK/FK, NOT NULL) |
| **Job\_Question** | question\_id (PK), job\_id (FK, NOT NULL), question\_text, question\_type, is\_required |
| **Tag** | tag\_id (PK), name |
| **Job\_Tag** | job\_id (PK/FK, NOT NULL), tag\_id (PK/FK, NOT NULL) |
| **Job\_View** | view\_id (PK), job\_id (FK, NOT NULL), candidate\_id (FK, NOT NULL), viewed\_at |
| **Job\_Report** | report\_id (PK), job\_id (FK, NOT NULL), reporter\_id (FK→User, NOT NULL), reason, status, reviewed\_by (FK→Admin, NULL) |

## **F. Application & Hiring Pipeline (20)**

| Entity | Attributes |
| :---- | :---- |
| **Application** | application\_id (PK), job\_id (FK, NOT NULL), candidate\_id (FK, NOT NULL), resume\_id (FK, NULL), status\_id (FK, NOT NULL), source\_id (FK, NULL), cover\_letter, applied\_at, previous\_application\_id (FK→self, NULL) |
| **Application\_Status** | status\_id (PK), name, sort\_order (Applied, Screening, Interview, Offer, Rejected…) |
| **Application\_Status\_History** | history\_id (PK), application\_id (FK, NOT NULL), status\_id (FK, NOT NULL), changed\_by (FK→User, NULL), changed\_at, note |
| **Application\_Source** | source\_id (PK), name (Website, Referral, LinkedIn…) |
| **Application\_Answer** | answer\_id (PK), application\_id (FK, NOT NULL), question\_id (FK, NOT NULL), answer\_text |
| **Rejection\_Reason** | reason\_id (PK), application\_id (FK, NOT NULL), reason\_text, rejected\_by (FK→Recruiter, NULL) |
| **Recruiter\_Note** | note\_id (PK), application\_id (FK, NOT NULL), recruiter\_id (FK, NOT NULL), note\_text, created\_at |
| **Background\_Check** | check\_id (PK), application\_id (FK, NOT NULL), provider, status, result, checked\_at |
| **Referral** | referral\_id (PK), referrer\_id (FK→Candidate, NOT NULL), referred\_id (FK→Candidate, NOT NULL), job\_id (FK, NOT NULL), status, created\_at |
| **Assessment\_Template** | assessment\_id (PK), company\_id (FK→Company, NOT NULL), created\_by (FK→User, NULL), assessment\_title, description, duration\_minutes, total\_marks, passing\_score, created\_at, is\_active |
| **Assessment\_Question** | question\_id (PK), assessment\_id (FK→Assessment\_Template, NOT NULL), question\_text, question\_type, difficulty\_level, marks, correct\_answer, created\_at |
| **Candidate\_Assessment\_Attempt** | attempt\_id (PK), assessment\_id (FK→Assessment\_Template, NOT NULL), application\_id (FK→Application, NOT NULL), started\_at, submitted\_at, attempt\_status, attempt\_number |
| **Assessment\_Answer** | answer\_id (PK), attempt\_id (FK→Candidate\_Assessment\_Attempt, NOT NULL), question\_id (FK→Assessment\_Question, NOT NULL), answer\_text, marks\_awarded, is\_correct, submitted\_at |
| **Assessment\_Result** | result\_id (PK), attempt\_id (FK, UNIQUE→Candidate\_Assessment\_Attempt, NOT NULL), total\_score, percentage, passed, evaluated\_at, evaluation\_status |
| **Interview\_Round** | round\_id (PK), name, round\_order (HR, Technical, Final…) |
| **Interview** | interview\_id (PK), application\_id (FK, NOT NULL), round\_id (FK, NOT NULL), scheduled\_at, mode, meeting\_link, branch\_id (FK, NULL), status, previous\_interview\_id (FK→self, NULL) |
| **Interview\_Panel** | interview\_id (PK/FK, NOT NULL), recruiter\_id (PK/FK, NOT NULL), panel\_role |
| **Interview\_Feedback** | feedback\_id (PK), interview\_id (FK, NOT NULL), recruiter\_id (FK, NOT NULL), rating, comments, recommendation |
| **Offer** | offer\_id (PK), application\_id (FK, NOT NULL), currency\_id (FK, NULL), offered\_salary, start\_date, expiry\_date, status, issued\_by (FK→Recruiter, NULL) |
| **Employment\_Contract** | contract\_id (PK), offer\_id (FK, NOT NULL), contract\_type, start\_date, end\_date, signed\_at |

## **G. Communication, Content & Support (7)**

| Entity | Attributes |
| :---- | :---- |
| **Message** | message\_id (PK), sender\_id (FK→User, NOT NULL), receiver\_id (FK→User, NOT NULL), application\_id (FK, NULL), body, sent\_at, is\_read, parent\_message\_id (FK→self, NULL) |
| **Message\_Attachment** | attachment\_id (PK), message\_id (FK, NOT NULL), file\_path, file\_type |
| **Email\_Template** | template\_id (PK), company\_id (FK, NOT NULL), name, subject, body |
| **Support\_Ticket** | ticket\_id (PK), user\_id (FK, NOT NULL), assigned\_admin\_id (FK→Admin, NULL), subject, status, priority, created\_at |
| **Ticket\_Reply** | reply\_id (PK), ticket\_id (FK, NOT NULL), user\_id (FK, NOT NULL), body, sent\_at |
| **Career\_Article** | article\_id (PK), author\_id (FK→Admin, NOT NULL), title, body, category, published\_at |
| **Article\_Comment** | comment\_id (PK), article\_id (FK, NOT NULL), user\_id (FK, NOT NULL), body, created\_at, parent\_comment\_id (FK→self, NULL) |

## **H. Billing (4)**

| Entity | Attributes |
| :---- | :---- |
| **Subscription\_Plan** | plan\_id (PK), name, price, currency\_id (FK, NULL), duration\_days, max\_job\_posts |
| **Company\_Subscription** | subscription\_id (PK), company\_id (FK, NOT NULL), plan\_id (FK, NOT NULL), start\_date, end\_date, status |
| **Payment** | payment\_id (PK), subscription\_id (FK, NOT NULL), amount, method, paid\_at, transaction\_ref |
| **Invoice** | invoice\_id (PK), payment\_id (FK, NOT NULL), invoice\_number, issued\_at, tax\_amount |

## **Recursive Relationships (15)**

These 15 recursive relationships do not all follow the same pattern. There are three kinds:

1. **Direct self-referencing one-to-many (#1–9, #11, #12, #15):** a nullable foreign key points to the primary key of the same table. Each referencing row has zero or one parent: the FK is NULL for a root, top-level or original row (a top-level role, a root industry, an original job posting, a new message that is not a reply). A parent may have zero or many children. Recruiter has two independent self-references of this kind: mentor\_id (#7) and supervisor\_id (#15).
2. **Optional self-referencing one-to-one (#10):** Interview.previous\_interview\_id is a nullable FK to Interview. An interview has zero or one previous round, and the design intends each interview to have zero or one next round. Enforcement gap: schema.sql does not declare previous\_interview\_id UNIQUE, so the database itself would accept two interviews that name the same previous round; the "zero or one next round" side is a design rule, not a constraint.
3. **Recursive many-to-many through associative tables (#13, #14):** Candidate relates to Candidate through Candidate\_Connection (candidate\_id, connected\_candidate\_id) and Referral (referrer\_id, referred\_id). Both FKs in each table are NOT NULL and reference Candidate, and a CHECK stops a row from pointing at the same candidate twice. These are not self-referencing FKs: neither table references itself.

| \# | Entity | Meaning | Cardinality |
| :---- | :---- | :---- | :---- |
| **1** | Role | parent role / sub-role (parent\_role\_id) | 1 : N (0..1 parent : 0..N children) |
| **2** | Industry | industry → sub-industry (parent\_industry\_id) | 1 : N (0..1 parent : 0..N children) |
| **3** | Skill\_Category | category → sub-category (parent\_category\_id) | 1 : N (0..1 parent : 0..N children) |
| **4** | Job\_Category | category → sub-category (parent\_category\_id) | 1 : N (0..1 parent : 0..N children) |
| **5** | Company | parent company → subsidiaries (parent\_company\_id) | 1 : N (0..1 parent : 0..N children) |
| **6** | Department | department → sub-department (parent\_department\_id) | 1 : N (0..1 parent : 0..N children) |
| **7** | Recruiter | mentor → mentees (mentor\_id) | 1 : N (0..1 parent : 0..N children) |
| **8** | Job\_Posting | original job → reposted versions (reposted\_from\_job\_id) | 1 : N (0..1 parent : 0..N children) |
| **9** | Application | previous application → re-application (previous\_application\_id) | 1 : N (0..1 parent : 0..N children) |
| **10** | Interview | previous round → next round (previous\_interview\_id) | 1 : 1, optional both sides (0..1 : 0..1); UNIQUE not enforced in SQL |
| **11** | Message | message → replies (parent\_message\_id) | 1 : N (0..1 parent : 0..N children) |
| **12** | Article\_Comment | comment → replies (parent\_comment\_id) | 1 : N (0..1 parent : 0..N children) |
| **13** | Candidate\_Connection | candidate connects with candidate (associative table, 2 FKs → Candidate) | M : N via associative table |
| **14** | Referral | candidate refers candidate (associative table, 2 FKs → Candidate) | M : N via associative table |
| **15** | Recruiter | supervisor → supervised recruiters (supervisor\_id) | 1 : N (0..1 parent : 0..N children) |

**Note on Diagramming:** Numbers 13 and 14 are M:N recursive relationships, so each is its own associative entity (Candidate\_Connection, Referral) rather than a foreign key to its own table.

## **Main Relationships**

Ratios below show maximum cardinality, not mandatory participation. For each FK, NULL above means zero or one referenced row; NOT NULL means exactly one. A unique FK permits at most one referencing row.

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
* **Candidate** M:N **Job\_Posting** via Saved\_Job, Application, and Job\_View  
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
* **Application** 1:N **Application\_Answer**, **Application\_Status\_History**, **Recruiter\_Note**, **Background\_Check**, **Interview**, **Candidate\_Assessment\_Attempt**  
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