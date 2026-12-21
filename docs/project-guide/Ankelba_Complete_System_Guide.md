# Ankelba — Complete System and Logic Guide

## About this book

This book explains the Ankelba project in plain English, from the buttons a parent or caregiver uses to the services, database rules and background workers that support those buttons. It is intended for the project team, an examiner, a future maintainer and a reader who understands the daycare problem but is not yet comfortable reading the source code.

The source snapshot was inspected on 12 December 2026. The guide describes the files in the project workspace, including working files that may differ from an earlier report. It is an implementation study guide, not a claim that every feature has passed a live demonstration or that the application has been certified for production use. A source implementation, a passing automated test, a successful hardware test and acceptance by real daycare users are four different forms of evidence.

The main chapters explain the feature families and their important decisions, state changes, checks and failure paths. The appendices inventory the source files, route declarations, migration history, schema declarations, named functions and test declarations so that smaller features remain discoverable. Generated inventories are navigational references; they are not a substitute for the explanations or proof of complete runtime coverage. Third-party package internals, generated builds, secrets, customer records and dependency source code are deliberately outside this project guide.

Read chapters 1–6 first for the overall model. Read the feature chapters for the workflows you will demonstrate. Use the technical chapters to explain why the design behaves as it does. Use the appendices to find the exact implementation. A source reference is relative to the project root. Configuration variable names are shown where useful, but no configured passwords, access tokens or API keys are included.

## Evidence labels used throughout

- Implemented: the current source contains the behavior. This does not assert that a live provider or device was exercised.
- Conditional: the behavior depends on an environment setting, an active subscription, an external service or suitable hardware.
- Preview or legacy: code exists, but it is a separate, older or restricted path. Its existence must not be described as the active production workflow without checking how it is mounted.
- Unavailable: the current service deliberately refuses the operation.
- Not verified here: this documentation task did not execute the relevant end-to-end scenario.

## Snapshot checks

The preceding readiness assessment in this chat executed the frontend test command and observed 34 passing tests with zero failures. The TypeScript check completed successfully. Saved verification logs in the repository record earlier backend and browser checks, but they are historical evidence. This guide does not turn those logs into a fresh full-suite result. No new daycare user study, real fingerprint enrollment, live payment, live email delivery or production deployment was performed to prepare this book.

# 0. Start here: technical ideas with daycare examples

## 0.1 Software, system and feature

Software is a set of instructions that a computer follows. A system is the connected arrangement of software, stored information, devices and people that performs a job. A feature is one useful ability within that system, such as recording arrival or sending a message. Logic means the rules and sequence of decisions that make a feature behave correctly. For example: if a child is not checked in, reject checkout; otherwise check the collecting adult and staff permission before saving.

Think of Ankelba as a daycare office with several desks. The reception desk accepts requests, the records clerk checks and stores information, the filing room keeps records, and a messenger delivers notices. In software these roles resemble the frontend, backend, database and notification workers. They cooperate, but they do different jobs.

## 0.2 Frontend and backend

The frontend is the part the user sees and touches: screens, forms, buttons, menus and messages. A parent's daily report screen is frontend work. The backend is the program running on the server that receives requests, checks permissions, applies rules and reads or changes stored records. It is like the office clerk who checks whether a person is entitled to a file before handing it over.

Hiding a button in the frontend is not a sufficient security rule. A person can send a request without using that button. The backend therefore checks permissions again. If a parent asks for another family's report, the server should reject the request even if the person knows the report's number.

## 0.3 Server, client, request and response

A client is a program asking for a service, such as the parent app. A server is a program providing that service. A request is the message sent by the client: for example, “Give me child 12's reports.” A response is the server's reply: the permitted reports or an error. The internet or a local network carries those messages.

A server does not have to be a large physical machine. It can be a process on your laptop during development or on a hosting platform after deployment. Running the frontend alone does not create the database or automatically start the backend.

## 0.4 API, endpoint, HTTP and JSON

An API is an agreed way for programs to communicate. An endpoint is one address in that API, such as /api/reports. HTTP is the request/response protocol used here. GET usually reads information; POST usually creates a record or starts an action; PATCH changes selected information; PUT commonly replaces a defined representation; DELETE requests removal or revocation according to the endpoint's contract.

JSON is a structured text format used to send values. A report request can contain child_id, session and a list of meals. JSON is not a database and is not automatically trusted. The backend must check the values. A field saying role: admin does not make a parent an administrator.

## 0.5 Database, table, row and key

A database is an organized store of information. A table is a collection of one kind of record, similar to a carefully structured spreadsheet. A row is one record, such as one child. A column is one kind of value, such as the child's name or date of birth. A primary key identifies a row. A foreign key connects that row to another table, such as a report's child_id referring to a child.

A query asks the database to read or change information. SQL is the language used for those queries. PostgreSQL is the database software. An index helps the database find relevant rows efficiently, rather like a book index. An index is not a substitute for access control or proof that a screen is fast under heavy load.

## 0.6 Multi-tenant SaaS, explained slowly

SaaS means Software as a Service. Instead of each daycare owning a completely separate copy of the application and maintaining it alone, the platform provides the software as an ongoing service. A tenant is one organization using that service. Multi-tenant means several organizations use the same platform while keeping their information separated.

Imagine one apartment building. The building is Ankelba, each apartment is a daycare and the people inside are that daycare's users. Sharing the building does not mean one apartment's key should open another apartment. In Ankelba, daycare_id is part of identifying which organization a record belongs to. Verified account context and database policies help keep the apartment doors separate.

For example, Center A and Center B both use attendance. They do not need two completely unrelated attendance programs. They use the same program, but a Center A request is restricted to Center A records. Inside Center A, a parent still needs permission for their own child. Multi-tenancy separates organizations; parent-child authorization separates families within an organization.

## 0.7 Authentication, authorization and RBAC

Authentication asks, “Who are you?” Login with valid credentials answers that question. Authorization asks, “What are you allowed to do?” RBAC means Role-Based Access Control: a person's role grants a category of permissions. An administrator may create events; a parent may read them. Ownership and assignment checks then narrow access to the correct records.

A session is the continuing authenticated relationship after login. A token is a credential the app presents on later requests. JWT is the signed token format used by the active authentication path. Signed means the server can detect tampering; it does not mean the token's contents are secret or that a stolen token is harmless.

## 0.8 Validation, business rule and constraint

Validation checks whether input has the required shape and allowed values. A date of birth must be a valid date; a quantity must be positive. A business rule checks whether the operation makes sense in the daycare workflow. A child must be checked in before checkout. A database constraint enforces a condition when records are saved, such as uniqueness of a report session.

These checks overlap on purpose. The frontend helps the user correct a form. The backend protects the operation even when the frontend is bypassed. Database constraints protect stored consistency even when two requests arrive together.

## 0.9 Transaction, race condition and idempotency

A transaction is an all-or-nothing group of database operations. If family enrollment creates the child but fails to link the parent, the transaction can undo the partial change. A race condition occurs when simultaneous operations interfere: two workers both believe a child is still checked in and attempt checkout. Locks and constraints help ensure one valid transition wins.

Idempotency means that retrying the same logical request does not create a second effect. Imagine a parent taps Place order, the network briefly drops and they tap again. An idempotency key identifies the original action so the server can return the existing order. It must also reject using the same key for different order details.

## 0.10 Synchronous work and background work

Synchronous request work is performed while the server prepares the immediate response. Background work happens separately, often on a repeating timer. An email may first be saved in an outbox table; a worker sends it afterward. This lets the record save survive a temporary email outage and gives delivery its own retry process.

A queue is a list of pending work. A worker processes that work. A retry is another attempt after failure. A lease temporarily reserves a job so two workers do not perform it at the same time. A notification can therefore be queued, being attempted, sent to a provider or failed; these states are not all equivalent to “the parent read it.”

## 0.11 Integration, hardware and AI

An integration connects Ankelba to another system. SMTP connects to email delivery. A receipt-verification service supplies evidence about a bank transaction. An AI provider generates text from a prompt. Hardware means a physical device, such as the fingerprint sensor and Arduino board.

OCR means Optical Character Recognition: extracting text from an image. It is like reading the numbers printed on a receipt. Reading a receipt does not prove that it is genuine. Likewise, AI text generation is not the same as a verified medical answer, and a browser-reported fingerprint slot is not the same as authenticated capture evidence.

## 0.12 How to explain a feature in your defense

Use this five-part pattern: “The user does X. The frontend sends Y. The backend checks Z. The database saves these records. If a check fails, the system does this instead.” You can use that pattern for a report, a payment, a new guardian or an event. It shows understanding without requiring you to recite source code.

When a technical term is confusing, return to the real operation. Tenant isolation means the wrong daycare cannot read the child. A transaction means checkout and its evidence stay together. Idempotency means retrying does not create another order. A version conflict means someone changed the record while your form was open.

# 1. The project and the problem it solves

## 1.1 What Ankelba is

Ankelba is a shared platform through which daycare centers manage child information and communicate with parents. A daycare records attendance, daily meals and activities, care instructions, health observations and pickup decisions. A parent sees the information permitted for their linked children. The same system also provides events, messaging, payments, daycare product ordering and an AI guide for everyday parenting questions.

The system has a second layer: management of the platform itself. A platform operator reviews daycare applications, manages subscription packages, monitors service information and handles platform support. This is separate from administering the private records inside a daycare. The project is therefore both a daycare application and a multi-tenant software service.

The practical problem is fragmented information. Paper attendance, separate messages, verbal instructions and informal payment records make it difficult to establish what happened, who recorded it and who is allowed to see it. Ankelba connects these records through authenticated accounts and structured relationships. It does not prove that every information problem has disappeared; that outcome would need evaluation with real users.

## 1.2 A complete day in the system

An administrator registers a child and links a parent. The parent completes the permitted care profile and emergency contacts. A caregiver assigned to that child or an authorized front-desk worker records arrival. During the day, the caregiver records meals, play, sleep and observations. Health or incident information can be recorded separately because its urgency and visibility are different from a routine activity report.

The parent opens the app and selects a child. The home screen, reports, attendance history and messages use that account and child context. A report notification can bring the parent back to the saved report. At pickup, staff establish which approved adult is collecting the child, perform the required identity confirmation and save checkout. The system records the attendance transition and related verification evidence. Separately, the daycare may issue an invoice, receive a payment record or fulfill an order.

## 1.3 What the project does not automatically establish

A stored health observation is not a medical diagnosis. A scanner slot is not authenticated proof of a fresh fingerprint scan. A receipt image is not, by itself, proof of payment. A message saved in the database is not proof that a phone displayed a notification. A subscription payment record is not an instruction to transfer money. A software setting called a reminder does not necessarily create a scheduled device alarm.

These distinctions matter in a defense. They make the explanation more accurate and help identify what the team built: workflow design, access control, transactional record handling, user interfaces and integrations. External AI generation, optical character recognition libraries and fingerprint matching inside the sensor should be attributed to their respective providers or components.

## 1.4 Project boundaries and terminology

A tenant means one daycare organization. A workspace means the account context currently selected by the user. A guardian link connects an application user to a child. A pickup guardian request describes an additional collecting adult and has an approval lifecycle. A subscription pays for access to Ankelba; a care invoice pays the daycare for a child's care; a shop order buys a product. These are different records and must not be merged in an explanation.

Sources: README.md; Ankelba_Updated_Senior_Project_Proposal.docx; backend/src/app.js; backend/src/modules/saas; backend/src/modules/children.

# 2. Roles, workspaces and permissions

## 2.1 Platform operator

The super administrator manages the platform: applications, daycare activation and suspension, package settings, platform revenue, payment review, support messages, platform audit information and system health. The operator is not automatically a daycare caregiver. The application places a shared guard in front of private daycare APIs that requires an admin, caregiver or parent account belonging to a daycare, and rejects impersonation.

This means an examiner should not be told that the highest role can browse every child's private record through normal daycare routes. Platform governance needs selected aggregate and administrative information; it does not imply unrestricted access to operational child data. Some service files retain older branches for super administrators, but the mounted route guards determine whether callers can reach those branches.

## 2.2 Daycare administrator

The daycare administrator manages their center's staff, children, classrooms, guardian relationships, reports, events, communications, finances and settings. They also perform approval actions such as reviewing pickup contacts and payment evidence. Their authority is still limited by daycare ownership, record state, subscription features and concurrency checks. Being an administrator of Center A never makes a Center B child valid input.

## 2.3 Caregiver and front-desk worker

A caregiver records information for children within the permitted assignment scope. Front-desk duty is an additional time-bounded permission: it names a staff member, an optional classroom, a start and end time, and whether attendance and pickup are allowed. A person can therefore be authenticated as a caregiver yet not have permission to release a particular child at that time.

The direct child assignment and the front-desk duty model solve different operational needs. A classroom caregiver knows the children they care for. A desk worker may cover arrivals or collections for a wider group during a defined shift. Permission is rechecked on the server when recording the action, not inferred solely from whether a button is visible.

## 2.4 Parent and authorized collecting adult

A parent account is provisioned through daycare administration. The public registration endpoint does not offer unrestricted self-registration as a parent. A parent can see their linked children, manage permitted care information, contact staff, read reports and events, use the AI guide, review bills and use the store when available.

An authorized collecting adult may be an application user with a guardian link, or an approved pickup contact without an application account. Merely writing a person's name in registration details does not create a login or authorize pickup. A request can remain pending, be rejected, be approved or later be revoked.

## 2.5 Multiple daycare workspaces

The current project supports a parent having separate accounts in multiple daycares. Matching email text alone is not sufficient to switch into another account. Login establishes which account credentials were verified. The switch operation checks the target account, active daycare and proof that the parent has verified that workspace; it can ask for the target workspace password when needed.

Switching returns a token and profile for the target account. The frontend must replace the active account context and clear information that belonged to the old one, including the cart and selected child. This is why account identity includes both user and daycare identifiers. A parent's children at different centers are not silently combined into a single unrestricted database view.

## 2.6 The four access questions

For any feature, ask: Is the person authenticated? Does their role allow this action? Does the record belong to their daycare and their permitted child or financial relationship? Is the action valid in the record's current state? Subscription feature checks may add a fifth question. Passing only the first check is never enough.

Sources: backend/src/app.js; backend/src/middleware/auth.js; backend/src/middleware/rbac.js; backend/src/modules/auth/auth.service.js; backend/src/modules/portal/portal.service.js; frontend/src/context/ChildContext.tsx.

# 3. Architecture: the frontend, backend and database

## 3.1 The main components

The frontend uses React, React Native, Expo and TypeScript. Browser-specific components provide the public website and management portals. Native screens provide the parent experience and some staff screens. The backend is a Node.js Express application. PostgreSQL stores the operational and platform records. Knex migration files define the sequence of database changes.

The backend is organized into modules rather than a collection of independent microservices. A module usually separates routing, validation, controller behavior and service logic. Some modules use a compact factory that combines several operations in one service file. The fact that modules share a process and database is important: transactions can protect changes across related records without a distributed transaction protocol.

{{diagram:architecture}}

## 3.2 What happens after a button is pressed

Consider Save report. The screen gathers the selected child, date, session, meals, activities and notes. The API client attaches the user's authentication and sends JSON. Express applies shared request controls. Authentication establishes the current account and daycare. Route-level validation rejects invalid fields. The service checks whether this person may report on that child. Database work inserts the header and related detail rows inside a transaction. The response returns the saved result, and the frontend updates or reloads its view.

If validation fails, no successful record should be displayed. If a uniqueness check rejects a duplicate session, the UI must show the conflict. If the network drops after the server commits, the result may be uncertain to the client; blindly repeating every write is not safe. Some workflows use idempotency keys to recover from this uncertainty.

## 3.3 Request pipeline

The application has a readiness gate, security headers, CORS handling, general rate limiting, body parsing, request logging and cookie parsing. It mounts public and authenticated routes, adds shared daycare restrictions, and ends with static frontend handling when configured, a not-found response and a centralized error handler. JSON request bodies have a configured 12 MB limit in the current app.

Readiness and liveness are separate. The health endpoints can show that the process responds, while readiness indicates whether the application is activated for traffic. During startup the API can return 503 with a retry hint. In production, database runtime verification and the instance coordination mechanism are part of activation.

## 3.4 Browser routing versus native routing

PortalGate.web.tsx selects the browser surface using the URL: landing, pricing, application status, contact, password/email access, operator, daycare admin, caregiver terminal, recovery or download pages. The current /app and /parent browser families lead to the download experience. Do not assume an old README screenshot means the native parent application is currently embedded at every browser route.

The native RootNavigator handles authentication, profile completion and the registered application screens. MainTabNavigator changes tabs according to role and effective package features. A hidden tab is a usability decision, while backend role and ownership checks enforce security.

## 3.5 External dependencies

The system can use an AI inference endpoint, SMTP email delivery, Expo push delivery and receipt-verification services. The fingerprint sensor connects to a staff browser through an Arduino and Web Serial. None of these dependencies should be confused with PostgreSQL itself. A failure in one external service must be interpreted according to the affected feature: an unavailable AI answer is different from an unavailable database.

Sources: frontend/App.tsx; frontend/src/portal/PortalGate.web.tsx; frontend/src/navigation; backend/src/app.js; backend/server.js.

# 4. The database and tenant isolation

## 4.1 Why records are related

Children belong to daycares and may belong to groups. Users have roles and daycare accounts. Guardian links connect users to children. Attendance, reports and health records refer to children. A report has meal and activity rows. An order has order items and payment information. An invoice has payment entries. These relationships allow the application to retrieve a coherent history and prevent records from referring to unrelated objects.

The relationship is more than a diagram. A guardian ID that exists in another center cannot be accepted merely because it is a valid integer. The database and service checks must preserve ownership across parent and child records. Composite ownership constraints and tenant integrity migrations support that requirement.

## 4.2 Tenant context

Authentication obtains the daycare from the verified account. The backend uses AsyncLocalStorage to carry that context through asynchronous request work. The tenant pool sets PostgreSQL transaction-local configuration values, including app.daycare_id and app.current_daycare_id. Row-level security policies can use that context to restrict rows.

The context is established for explicit transactions and for automatically wrapped standalone queries. The pool serializes operations on a client so that transaction setup and statements cannot accidentally interleave. It does not return an open or aborted transaction to the pool as a healthy reusable connection.

## 4.3 Separate database privileges

The project separates migration/provisioning credentials, the tenant application runtime and the control runtime used for authentication and governed platform operations. This separation matters because a row security policy is only effective within the privileges under which queries actually run. The startup verification checks runtime boundaries before serving normally.

Application authorization remains necessary. Database tenant separation does not distinguish every parent from every other parent in the same daycare. The service still checks guardian links, assigned caregivers, message recipients and invoice or order ownership. Tenant isolation and object authorization work together.

## 4.4 Transactions in everyday language

A transaction means that related database changes succeed together or are rolled back together. Family enrollment should not leave a child half-connected to a parent. Checkout should not save attendance without its verification evidence. A payment should not be recorded twice because two requests arrive at the same time. These are concrete reasons to use transactions, locks and unique constraints.

FOR UPDATE locks a selected record while a transaction decides and changes its state. Advisory locks coordinate logical operations such as a tenant-specific order key or schedule publication. A unique constraint is the final database guard against duplicate relationships or identities even when application checks race.

## 4.5 Versions and stale forms

Many edit requests include a version. Suppose two administrators open the same product at version 4. One saves and the record advances. The second request still says version 4, so the service can reject it instead of overwriting the first change. The user should reload and review the new data. This is optimistic concurrency control.

The same principle appears in child profiles, groups, events, orders, payment requests and settings. A 409 response often means the record or workflow changed. It is not automatically a server crash. A 428 on an older care-profile endpoint means the caller must use the newer versioned operation.

## 4.6 Migration history and normalization

The snapshot contains 80 migration files, including the 012a prerequisite and changes through 079. This is a source-file count, not proof of which migrations are applied to a deployed database. Migrations create and later alter tables, add constraints, functions, security policies, notification triggers and supporting indexes.

Using numeric IDs does not by itself prove normalization. The design must distinguish independent facts and their dependencies. For example, an order item's charged price records the price agreed at purchase; it is not interchangeable with the product's current catalog price. Keeping that historical value is necessary for correct invoices and reporting. Some migrations have intentionally constrained rollback behavior, so recovery should not be described as universally reversible.

Sources: backend/src/db/tenant-pool.js; backend/src/config/db.js; backend/src/db/runtime-policy.js; backend/src/db/tenant-integrity.js; backend/src/db/migrations.

# 5. Authentication, sessions and account recovery

## 5.1 Signing in

The active /api/auth/login route validates input and calls the authentication service. The service normalizes email, finds candidate accounts, compares the supplied password with stored bcrypt hashes and rejects inactive accounts or daycares. It signs a JWT with the user, role, daycare and authentication state. For verified multi-daycare parent accounts, the token also carries workspace proof.

The server does not accept a role from the login form as authority. On later requests, middleware verifies the token, obtains the current account and checks whether the authentication state remains valid. Changes to account state can therefore invalidate previously issued credentials. The historical shared operator credential is explicitly rejected by the source; it is not a supported deployment account.

## 5.2 Token lifetimes and client storage

The service default is 30 days for parents and 24 hours for other roles unless JWT_EXPIRES_IN changes it. These are source defaults, not a statement of the currently deployed setting. The frontend separates operator, portal and parent token storage keys to avoid accidentally reusing a session for the wrong surface. Native token handling uses SecureStore through the API client.

Browser code also stores tokens in script-readable storage. An HttpOnly cookie does not protect a separate token copy in localStorage. The correct defense explanation is that cookies and bearer tokens are supported by the implementation, with the browser-storage exposure still relevant. It would be inaccurate to claim that all browser credentials are inaccessible to JavaScript.

## 5.3 Logout and password changes

Logout calls the server and clears the client session. Server-side authentication state is important because clearing one browser's storage alone would not invalidate a copied token. Password change requires the current password, validates the new password and updates the account with security-state handling. New passwords have a minimum of eight characters and a maximum of 72 UTF-8 bytes; bytes matter because bcrypt has an input-length boundary and Ethiopic text may use more than one byte per character.

The account/profile screen and security forms translate errors into messages appropriate to the user. Invalid credentials during login should be presented as invalid credentials, rather than as an expired session that the person never established.

## 5.4 Email verification and reset codes

The email module handles code requests, verification and password reset. It creates a challenge record with a hash, expiry, account-state binding and attempt controls, and queues the message through the transactional email outbox. Confirming a code checks the stored challenge and current account before consuming it. A failed attempt is committed to the attempt counter so that rollback does not erase the protection.

Password reset can invalidate sessions and other reset challenges. The current multi-daycare behavior handles matching parent accounts carefully rather than treating every identical email as unlimited authority. The externally visible request response avoids simply revealing whether a particular address has an eligible account. Actual delivery depends on configured SMTP service; a queued message is not proof of inbox delivery.

## 5.5 Preview authentication, MFA and legacy recovery

The repository also contains daycare-auth, platform-auth, auth-security, mfa-auth and account-recovery modules. They implement a newer session/challenge model, OTP helpers, recovery controls and related tests. DAYCARE_AUTH_ENABLED is restricted by configuration to development or test; production activation of that preview is deliberately blocked until its remaining checkpoints are complete.

This means MFA-related source files must not be presented as evidence that every normal user currently signs in with MFA. A defense should first show the mounted route and configuration that selects a path. Likewise, the legacy forgot-password service includes development/test inbox delivery, while the active user-facing email-code screens use the email routes. These are related but distinct mechanisms.

Sources: backend/src/modules/auth; backend/src/middleware/auth.js; backend/src/config/daycare-auth.js; backend/src/modules/email/auth-codes.js; backend/src/modules/mfa-auth; frontend/src/api/client.ts; frontend/src/portal/api.ts.

# 6. Public website and daycare onboarding

## 6.1 Public pages

The public web surface introduces the product and its workspaces. PricingJourney presents the subscription selection and payment/application journey. ApplicationStatus allows a prospective center to check the application process. ContactAdminPage submits support inquiries. DownloadPage directs people toward the intended parent application experience. Language selection changes the displayed copy between English and Amharic.

Decorative animation and layout components belong to presentation; they do not change account authorization or payment decisions. The browser gate also provides explicit forbidden, not-found, session-expired, subscription-ended and payment-unavailable views. Those pages help explain a failure without pretending that a failed action succeeded.

## 6.2 Application staging

Registering a daycare creates an application workflow, not immediate unrestricted access to a live daycare. The service validates submitted center and administrator information and uses staging records so that review, payment and provisioning can be coordinated. Application status and platform approval are separate from logging into a provisioned daycare account.

The operator can inspect, approve, reject and, under the allowed state checks, purge applications. Approval uses a transactional provisioning path that creates the daycare and administrator from the reviewed application and accepted payment/terms. The state checks prevent a rejected or already-processed application being treated as a fresh independent request.

## 6.3 Accepted terms versus current advertising

A package catalog can change. An application or payment must preserve the terms accepted at the time: package, billing period, currency, price and included features. The system stores those terms with the subscription/payment workflow. Changing a catalog row is not the same as rewriting an existing customer's paid promise.

Older documentation talks broadly about automatic 30-day trials. The current subscription action explicitly rejects extending a trial with “Free trials are no longer offered,” and direct renewal is redirected to verified subscription payment. In a demonstration, explain the current paid application/payment behavior and effective subscription record. Legacy trial-state support remains in compatibility logic, but it does not mean new applicants are promised a free trial.

## 6.4 Status checks and support

Public application and payment status requests use their defined identifying information or session token rather than granting access based on a guessed record number. Public actions have rate limits. Support inquiries are stored for operator follow-up and may include an authenticated daycare context when available. Creating a support message does not itself email another person from this documentation task; it describes the application's own feature.

Sources: frontend/src/landing; backend/src/modules/saas/saas.routes.js; backend/src/modules/saas/saas.service.js; backend/src/modules/saas/subscription-payments.service.js.

# 7. Daycare administration, staff and classrooms

## 7.1 The administrator workspace

The admin surface brings together a dashboard, child and family registration, staff, classrooms, daily operations, communications, reports, finances and center settings. Some pages use a combined portal snapshot; others call their feature-specific APIs. A snapshot is a prepared bundle of related information for a screen, not an independent source of truth. The database remains authoritative.

DashboardAttention and SetupChecklist help the administrator notice incomplete setup or outstanding work. Charts summarize stored records. A chart is a view of selected data, not a separate calculation of who is authorized to act. Clicking into the underlying feature still goes through its server checks.

## 7.2 Staff account management

The users module lists and filters accounts, creates permitted accounts, reads details, updates allowed fields and changes status. The backend derives daycare scope from the administrator. Passwords are hashed before storage. Portraits and profile information are separate from password credentials. Status changes affect the account's ability to act, rather than erasing every historical record authored by that person.

Administrators cannot treat the staff screen as a way to manufacture a platform super administrator. Role creation and account editing are constrained by the service and validator. The current code also contains a separate daycare-users preview implementation; its test coverage should not be confused with the mounted users path without checking configuration.

## 7.3 Classroom creation and editing

A group represents a classroom or care grouping. The group service supports listing, creating, updating and deleting under the applicable checks. A lead caregiver can be associated with a classroom. Child assignment and group membership allow the UI to organize lists and allow announcement audiences to target an appropriate group.

Edits use current versions to avoid silently overwriting another administrator's work. A group cannot safely disappear while dependent records require it; the service checks its current relationships and uses the allowed deletion behavior. The exact database foreign keys remain the final reference for what can be removed or must be retained.

## 7.4 Assigning children to caregivers

Assignment verifies that the selected caregiver belongs to the same daycare and has the correct active role. The child also belongs to that daycare. A classroom selection is checked in the same way. These are not cosmetic dropdown restrictions: the service must reject a forged foreign identifier even when the name was never offered in the UI.

Assignment affects report and health access. A caregiver cannot simply enter another child number into a report request. Front-desk permission is separately evaluated for attendance and pickup. This prevents the inaccurate explanation that every caregiver can perform every operation on every child in the center.

## 7.5 Center profile and settings

Daycare profile pages expose center identity and permitted business/profile settings, including logo and the business tax identifier added by a later migration. These settings are distinct from the administrator's personal profile and from platform subscription terms. The portal service validates editable settings; the operator manages platform-level package policy through separate endpoints.

An updated logo can appear in account and workspace views. Upload processing and API validation determine which image formats and sizes are accepted. A profile change can trigger a resource refresh, but it does not authorize the caller to edit another center.

Sources: frontend/src/admin; frontend/src/portal/pages.web.tsx; frontend/src/portal/SetupChecklist.web.tsx; frontend/src/portal/DaycareProfilePage.web.tsx; backend/src/modules/users; backend/src/modules/groups; backend/src/modules/children/children.service.js.

# 8. Family enrollment and child records

## 8.1 Registering a family

The family enrollment form combines information that belongs together operationally: a parent account, child details, classroom/caregiver assignment, care fee, emergency contacts, care instructions and registration details. The backend accepts an existing parent identifier or validates a new parent's required fields and password. It validates the selected group and caregiver before saving the related data.

The enrollment transaction prevents a half-created family. If a required relationship or database operation fails, the transaction rolls back. The administrator receives a failure instead of a misleading success with missing guardian linkage. The server checks accepted subscription terms and enrollment rules where relevant; a client-side counter alone is not authoritative.

## 8.2 Child fields and their meaning

The child record includes name, date of birth, gender, enrollment status, assignment, optional photo, registration-document information, agreement flags and a possible monthly care fee. The enrollment status can be active, inactive or waitlist. These describe participation in care; they are not the same as a parent's account status or a daycare's subscription status.

Registration details can include a preferred name, address, marital-status information, a second parent's details and portrait, up to two pickup-contact descriptions, registration/start dates and office notes. Some of these fields are office information. A second parent's registration entry does not automatically become a second account, and a pickup name in that entry does not replace the approved pickup workflow.

## 8.3 Care instructions and emergency contacts

Care instructions categorize information as allergy, dietary, medical note or general guidance. These help staff identify practical needs. An emergency contact has a name, relationship and telephone number. A contact for emergencies is not necessarily the adult permitted to collect the child. The UI and explanation must preserve that distinction.

An administrator can manage these records through child-care operations. A linked parent has a constrained care-profile path. Parents cannot use it to grant themselves staff status, change the daycare or assign arbitrary caregivers. The server only updates explicitly permitted fields and collections.

## 8.4 Parent profile completion

The parent care-profile API returns the child, parent and a version hash. A hash is a reproducible fingerprint of the loaded data, not a biometric fingerprint. On save, the server locks the current account, child and guardian link, reloads the current data and compares that version. If someone else changed the profile, it returns a conflict so the parent can review the latest information.

When the parent marks the profile complete, the saved data must include child details and an emergency contact. Profile changes and collection replacements are committed atomically. The audit entry records which sections changed. Older replacement endpoints return 428 to direct callers to the versioned care-profile operation rather than silently overwriting another editor's changes.

## 8.5 Viewing and selecting children

ChildContext stores the selected child and the permitted child list. It uses linked children from the profile or fetches them through the parent API. When the account changes, old requests are prevented from updating the new account state and the cart is cleared. If a child is no longer in the allowed list, the app selects an available child or shows an empty state.

The selected child is a convenience for navigation. It is not proof of authorization. Every report, attendance or care request still needs server-side linkage checks. A user changing frontend state in a browser or app debugger must not gain another child's records.

Sources: backend/src/modules/children/children.validator.js; children.service.js; children.care.service.js; children.profile-save.js; frontend/src/screens/auth/ChildProfileWizardScreen.tsx; frontend/src/context/ChildContext.tsx.

# 9. Guardians and pickup authorization

## 9.1 Two guardian representations

A guardian link connects a user account to a child and records relationship and pickup_authorized. An additional pickup guardian request represents a collecting adult whose approval is reviewed separately and who may not have a login. The checkout request specifies one of these identities, not both. That avoids ambiguity about which adult was released with the child.

Seeing a child in the parent app and being authorized to collect the child are related but distinct permissions. The server checks the pickup authorization value and current status at release time. Removing a guardian link or revoking an approved pickup contact changes future access without rewriting old attendance evidence.

## 9.2 Requesting an additional collecting adult

A linked parent or permitted administrator enters the adult's name, relationship, phone and optional email. The service normalizes those values and associates the request with the correct child and daycare. The request uses a key and content hash so retrying the same request returns the original record; reusing that key for different details is a conflict.

A uniqueness check also prevents the same adult from accumulating duplicate pending or approved requests for the child. The created record is pending. It is visible for review, but it cannot be treated as an approved release identity simply because it is displayed in the list.

## 9.3 Review and revocation

An active daycare administrator reviews a current version of the request. Pending requests can become approved or rejected. Approved requests can become revoked. The backend locks the record, checks the version and allowed transition, saves the decision and records the review note and actor.

If another administrator has already changed the request, the old form cannot silently overwrite that decision. If a parent tries to approve their own request through a forged API call, the role check rejects it. At checkout, a formerly approved contact is checked again; yesterday's screenshot is not permission for today's release.

## 9.4 Example to explain orally

“A parent asks that an aunt collect the child. We first store a pending request. An administrator reviews and approves it. At pickup, staff select that approved aunt, perform the manual identity check and save release. The backend verifies that the approval is still active and belongs to that child and daycare. If approval was revoked, checkout fails.”

Sources: backend/src/modules/children/pickup-guardians.service.js; backend/src/modules/children/children.routes.js; frontend/src/screens/profile/AuthorizedGuardiansScreen.tsx; AddGuardianScreen.tsx; GuardianDetailsScreen.tsx.

# 10. Attendance and front-desk operation

## 10.1 Arrivals and absence

Attendance is a sequence of events, not just a checkbox on a child profile. The front desk records checkin or absent. The service requires an active child and a currently authorized staff account. It evaluates the applicable caregiver/duty scope, locks the child and examines the latest attendance event for the local daycare date.

The policy permits an initial checkin or absent. If attendance is already recorded, it rejects another ordinary arrival/absence action and directs the user toward a reviewed correction process. That wording is not proof that a complete correction UI exists. The current normal path deliberately avoids silently rewriting attendance history.

## 10.2 Checkout is a separate workflow

Ordinary attendance cannot be used to send event_type: checkout. The service rejects that and requires the pickup flow. Checkout is only valid when the latest same-day event is checkin. Once checked out, a second release request fails the state transition check. The current policy therefore does not implement unrestricted repeated in/out cycles in one day.

The date calculation uses Africa/Addis_Ababa. This matters near midnight: a UTC date and the daycare's local date can differ. Using a consistent local business day keeps attendance history, daily report dates and billing schedules understandable to users.

## 10.3 Front-desk assignments

An administrator creates a duty with staff member, optional classroom, start, end and attendance/pickup capabilities. The service validates a positive duration of no more than 16 hours, checks staff ownership and conflicts with active duties or approved leave, and saves an audit record. Revocation changes an active assignment to revoked and records when it happened.

Permission is time-sensitive. A staff member with can_pickup false cannot rely on having can_attendance true. A duty for one classroom is not automatically a duty for every classroom. A duty that ended is not a current release permission.

## 10.4 Workspace and history

The caregiver workspace returns the children and operational information permitted for that user. The admin snapshot can aggregate a wider center view and a bounded history window. Attendance endpoints provide child history, filtered lists and summaries; the parent history screen uses the selected linked child.

These displays help staff know who is present and help parents review recorded movements. They are not location tracking. An attendance event means an authorized person recorded an action in the application. Its accuracy also depends on the real procedure at the desk.

{{diagram:attendance}}

Sources: backend/src/modules/portal/policy.js; portal.service.js; portal.routes.js; backend/src/modules/attendance; frontend/src/portal/FrontDeskWorkspace.web.tsx; frontend/src/screens/attendance/AttendanceHistoryScreen.tsx.

# 11. Pickup: manual identity and fingerprint assistance

## 11.1 What a safe software release checks

The pickup service loads and locks the child, checks the current staff account and duty, checks that the child is active, checks the collecting adult's authorization and daycare, and requires a valid attendance state. It then validates the chosen identity-check method. Attendance, verification and audit records are saved together in a database transaction.

This is a good example of layered logic. Matching a name is not enough. Having a fingerprint slot is not enough. Being a caregiver is not enough. Every required condition must still be true when the release is committed.

## 11.2 Manual ID path

Staff choose an approved guardian, compare the person and their identification against the approved record, explicitly confirm identity and ID, and enter a reason or note of at least 12 characters. The backend requires those confirmations. The collecting adult can be an account-linked guardian or an approved non-account pickup contact.

The note explains the staff action. It should not be described as automatic machine verification of an ID document. The system records a human attestation: staff say they performed the check. Staff procedure and training remain part of the real-world workflow.

## 11.3 Fingerprint-assisted photo path

The browser reads a sensor match and obtains a slot number. It asks the server to identify a candidate for the selected child. The server checks active enrollment, authorized guardian linkage, unique slot ownership and daycare context. The dialog shows the registered adult and child photos. Staff must compare the person with the guardian photo and explicitly confirm.

The request includes slot_id, identity_confirmed, photo_confirmed and a photo_revision hash. The server rechecks the registered photo and rejects a stale revision. A missing photo requires the manual ID path. This prevents confirmation against a record that changed after lookup, although a hash of a stored remote image URL does not detect changed image bytes behind the same URL.

## 11.4 The exact trust limitation

The Arduino's messages and the browser's claimed slot are not authenticated evidence of fresh capture. A modified request could claim a slot without a real scan. The current method named biometric in the checkout record means fingerprint-assisted staff photo confirmation. Its audit metadata explicitly distinguishes browser_reported_scanner evidence from staff_photo_confirmation.

The standalone biometric verification service deliberately returns 503 until a trusted scanner provider exists. A future authenticated bridge would need device identity, a short-lived challenge, binding to the child/daycare/staff action and one-use server consumption. That is future design, not implemented proof. Do not describe the prototype as independent server-side fingerprint matching or liveness detection.

## 11.5 After successful release

Only a successful database commit should produce the frontend success state. The backend publishes a pickup event to linked parents after the transaction. Stored notification triggers and the notification inbox also support pickup visibility. A save failure leaves the release unconfirmed in the UI; a network uncertainty should be resolved by checking current attendance rather than assuming success or creating another release.

Sources: backend/src/modules/portal/portal.service.js; backend/src/modules/portal/pickup-photo.js; backend/src/modules/biometric/biometric.service.js; frontend/src/portal/PickupVerification.web.tsx; reviews/PICKUP_WORKFLOW.md.

# 12. Fingerprint hardware, enrollment and maintenance

## 12.1 The physical chain

The R307S sensor captures and matches fingerprints. The Arduino runs a sketch that exchanges commands with the sensor and sends text responses over USB serial. The browser's Web Serial API connects to the Arduino. Ankelba stores an association between a sensor slot and an authorized adult; the current enrollment API does not accept raw fingerprint templates as ordinary reference_data.

The fingerprint template remains in the sensor's storage in this workflow. A slot number is simply a storage position. Slot 7 is not automatically user 7. If the sensor is replaced or reused, its slots and the application's associations must be reconciled.

## 12.2 Connecting and readiness

The browser requests permission to a serial port. It sends STATUS and waits for the expected handshake and sensor-ready information. A port being open is not enough to mark the scanner ready. Unsupported browser features, a busy port, an unplugged cable, sensor errors and timeouts are separate failure states.

The serial manager handles streams, pending responses, cancellation and cleanup so a disconnected port can be reopened. It parses capacity and guards the supported slot range. The current web/backend workflow uses the bounded 1–300 range even when a sensor may report a larger physical capacity. A larger capacity does not automatically expand valid application slots.

## 12.3 New enrollment

An administrator selects an active approved guardian and an available slot. ENROLL asks the adult to place, lift and place the same finger again. The sensor stores the template only after its own enrollment sequence succeeds. The backend then records the slot association, rechecking administrator status, daycare ownership and conflicting active associations.

Occupied slots are not blindly overwritten. If the hardware save may have succeeded but the database association failed, the state is uncertain. Repeating enrollment or deleting the slot without checking can lose information. This is an example of why a transaction in PostgreSQL cannot make a physical sensor operation atomic with the database.

## 12.4 Recovering an existing fingerprint

The enrollment dialog can scan an existing fingerprint and link its returned slot to the selected guardian after an explicit administrative review. Recovery is intended for a template already on the device, not for guessing who owns an arbitrary occupied slot. It rejects conflicting ownership or inappropriate replacement of an active enrollment.

The operator must understand the actual adult and device being used. Database uniqueness inside a daycare does not authenticate which physical sensor supplied a slot or solve every risk from using one sensor across several tenant contexts.

## 12.5 Revoking a link and deleting a template

Revoking the application's biometric reference requires an active daycare administrator and their password. The backend checks the guardian link and marks that adult's active references in the daycare inactive, returning the freed slot information. That is a database operation; it does not by itself erase the physical sensor template.

The ClearSlots page separately offers hardware slot inspection, single-slot deletion, database-only reset and a convenience cleanup of slots in the 1–20 range not listed as occupied in the current daycare. Hardware deletion requires the expected exact acknowledgement. “Unlinked in this daycare” is not proof that a physical slot is unused by another center or old test. The page's cleanup logic therefore needs informed device ownership and reconciliation; it is not a global hardware authorization system.

One current edge case deserves accurate explanation: the combined reset flow revokes the database association first. If the sensor is disconnected in that path, physical deletion may not run even though its success text refers to both operations. Treat database and hardware outcomes separately when demonstrating or diagnosing this feature. This guide documents that behavior; it does not change it.

## 12.6 Demonstration evidence

Simulated serial tests verify parsing and state handling. They do not measure real sensor accuracy. A hardware demonstration should separately show connection, enrollment, matching, no match, cancellation, disconnect/reconnect and manual pickup fallback with a consenting adult. Neither source inspection nor this PDF performs those physical checks.

Sources: hardware/arduino-fingerprint/ankelba_fingerprint/ankelba_fingerprint.ino; hardware/arduino-fingerprint/README.md; frontend/src/services/biometricSerial.ts; frontend/src/portal/BiometricModals.web.tsx; ClearSlotsPage.web.tsx.

# 13. Daily reports, meals, activities, sleep and photographs

## 13.1 Creating a report

The report composer gathers the child, report date and session, meals, activities and care notes. A caregiver must be assigned to the child. The administrator path can supply the reporting caregiver subject to the stored relationships and validation. The server derives the daycare from the child/account context rather than trusting a daycare ID sent by the form.

The report header stores session, mood, sleep duration, sleep notes, sleep photo, overall photo and observations. Meal rows contain type, description, portion and optional photo. Activity rows contain learning/play type, description, location and optional photo. These related rows are inserted in a transaction so the report is not partially saved.

## 13.2 Two sessions, not one unrestricted daily record

The current sessions are midday and end_of_day. Uniqueness is child + date + session. A child can have one midday report and one end-of-day report on the same date. A duplicate in the same session is rejected. This is a specific correction to older documentation that said simply “one report per day.”

The default date is based on Addis Ababa time and the default session is end_of_day. The UI may emphasize breakfast, lunch and afternoon snack, while the validator also permits morning_snack and dinner. A defense should distinguish the form's convenient presentation from the full allowed data model.

## 13.3 Required content and optional photos

A meal or activity entry needs a meaningful description or a photo; a completely empty entry is rejected. Portions can be good, fair, poor or none. Mood values include happy, calm, fussy, tired and excited. Sleep duration is a non-negative number of minutes. These values standardize reporting enough to read and summarize while still permitting narrative notes.

Photos can belong to meals, activities, sleep or the overall report. Later migrations add these capabilities. The service has compatibility logic for older schemas, but it refuses to silently discard requested capabilities when necessary columns are missing. Missing migrations should produce an explicit unavailable/error response for the affected photo or session operation.

## 13.4 Parent reading experience

The parent home and report lists show concise summaries. FullDailyReportScreen loads the complete report and associated details. Photographs can be expanded for viewing. History screens let the parent choose prior reports. The API checks child linkage and tenant scope; a photo is part of the protected report response, not permission to browse every child's media.

Report lists can return indicators such as has_photos without returning every full image in every summary. This reduces unnecessary payload in the list and lets the detail screen do the heavier work. Parent-facing photos and portraits should come from saved records, with appropriate fallback presentation when absent.

## 13.5 Completion monitoring

Administrators can inspect submitted reports and reporting coverage through the reporting/dashboard views. A missing report means no matching saved report was found for the relevant scope and period; it is not proof that no care occurred. This distinction helps explain why the system supports accountability without claiming to observe the physical daycare automatically.

Sources: backend/src/modules/reports; backend/src/db/migrations/063_daily_report_sessions_and_photos.js; 067_report_meal_photos.js; 071_report_activity_and_sleep_photos.js; frontend/src/portal/DailyReportComposer.web.tsx; frontend/src/screens/profile/NativeDailyReport.tsx; frontend/src/screens/reports.

# 14. Health observations and incidents

## 14.1 Recording an observation

Staff choose health or incident, enter a description, optionally choose low/moderate/high severity and indicate the parent-notified state. The service checks the child and daycare and restricts a caregiver to their assigned child. It saves the observation with the recording user and returns a reporting-only disclaimer.

This feature records what staff observed and communicated. It does not diagnose an illness, prescribe a medicine or replace an emergency response procedure. The application's meaning is operational: “This was recorded for this child by this staff account.”

## 14.2 Parent notification and follow-up

The application can list a child's health history and mark the parent-notified state through the permitted operation. Staff notification counts include records still marked unnotified. Database-triggered push classification and realtime refresh support timely visibility, but parent_notified, push queued, push delivered and parent personally contacted are not identical facts.

The parent health-notices screen displays authorized records. Severity influences presentation and notification handling. Exact device delivery depends on registration, preferences, valid sessions and provider availability. A high-severity saved record does not guarantee that a person saw their phone immediately.

## 14.3 Implementation boundary

The health creation code inserts the record, then writes its audit entry and publishes a resource refresh. It should not be described as using the same single all-or-nothing audit transaction as every checkout or family operation. When discussing reliability, describe the actual operation rather than claiming all modules share identical atomic behavior.

Sources: backend/src/modules/health; backend/src/db/migrations/059_health_push_classification.js; frontend/src/screens/health/HealthNoticesScreen.tsx; backend/src/modules/notifications.

# 15. Messages, announcements, meal plans and urgent alerts

## 15.1 Direct messages

A message has sender, recipient, optional subject, body and timestamps. The service checks that the recipient exists, is active and belongs to the same daycare. Parents may message daycare staff; the current rule is broader than “only the assigned teacher.” It does not offer unrestricted parent-to-parent messaging. Listing messages restricts the account to the appropriate conversation records.

The chat interface groups conversation items, displays registered portraits or fallbacks, tracks unread state and updates when messages arrive. Reading a message uses a server operation that validates the current recipient. A read receipt reflects an application action; it should not be presented as proof of comprehension.

## 15.2 Realtime chat details

WebSocket events provide new-message, read and typing updates. Typing is transient and is authorized against the permitted recipient relationship. Message content is stored through the normal service; a typing event is not a stored message. Reconnecting should reload current data so that a missed live event does not become the only copy of a message.

The system's PostgreSQL notification bus can relay events between backend instances. The current account is reauthenticated before sensitive delivery. A socket opened yesterday must not continue receiving private information after its account or authorization becomes invalid.

## 15.3 Administrator message oversight

The administrator has a separate messages/oversight endpoint and MessageOversight view to review communications within their daycare. This is distinct from a parent's personal inbox. Platform operators do not gain this private daycare access through ordinary platform administration. Explain the oversight feature honestly rather than describing every staff-parent conversation as invisible to the center administrator.

## 15.4 Announcements and audiences

An administrator publishes an announcement with title, body, type, audience, optional group and optional expiry. Audience filtering determines which parents or caregivers can retrieve it. Parent group visibility depends on linked children. Caregiver group visibility considers assignments, leadership and applicable duty records. A direct announcement-detail request uses the same feed visibility policy rather than exposing an item merely because its ID is known.

The request_key and content hash protect repeated submissions. If the same request is retried, the original announcement can be returned. If a key is reused with changed content, the server rejects it. Expired announcements are filtered from normal retrieval.

## 15.5 Meal plans

A meal plan is represented as a particular announcement type, not a separate meal-consumption record. The meal-plan endpoint can filter the authorized feed for a classroom. A plan says what the daycare intends to serve. A report meal says what was recorded for a particular child. Keeping those concepts separate avoids treating a planned lunch as evidence that the child ate it.

## 15.6 Urgent alerts

The current alert creation route is administrator-only. Alerts carry a title, urgency and recipient scope, optionally targeting an individual. The listing service applies audience rules. The notification inbox tracks which authorized alerts a user has marked read. Alert creation may be allowed through subscription-expiry care exceptions, but authentication, role and ownership restrictions still apply.

Sources: backend/src/modules/communication; frontend/src/portal/CommunicationWorkspace.web.tsx; ChatInbox.web.tsx; MessageOversight.web.tsx; frontend/src/screens/messages; backend/src/modules/realtime.

# 16. Calendar, events and reminders

## 16.1 Event lifecycle

An administrator creates a holiday, meeting, activity day, special program or closing date. The event has a title, date, optional time and description. The service stores it in the daycare context. The calendar and detail screens retrieve permitted events and show the relevant information to parents and staff.

Editing requires the current version. Cancellation is a state change with a version check, not an invitation to erase all knowledge of the event. If another administrator changed the event after the form opened, the server can return a conflict. The UI must reload before applying a new decision.

## 16.2 Personal reminder selection

The preferences service can store whether a user enabled a reminder for a particular event. Before doing so, it checks that the event belongs to the daycare and has not been cancelled. It adds or removes the event identifier in that user's preferences. This means the preference is per account, not a global event setting affecting every parent.

Storing a reminder preference is only one part of reminder behavior. Do not claim that every preference creates a scheduled push alarm at a specific time unless that scheduling path is separately shown. Event creation/change notifications and personal reminder selection are related but different features.

## 16.3 Calendar example

“The administrator publishes a parent meeting for Friday. Parents see it because their account belongs to the same center. A parent can open the description and choose the reminder option. If the administrator changes the time, the current event record changes; the system refreshes authorized views. If the event is cancelled, it is treated as cancelled rather than as a normal upcoming meeting.”

Sources: backend/src/modules/events; backend/src/modules/notifications/preferences.js; frontend/src/screens/calendar/CalendarScreen.tsx; EventDetailScreen.tsx.

# 17. AI Parent Guide: questions, context and fallback

## 17.1 What the feature is for

The AI Parent Guide answers everyday questions about daycare preparation, routines, simple play, clothing and food ideas. AI means Artificial Intelligence; here it mainly refers to an external language model generating text from instructions and a question. The team did not train a new language model in this repository. The team's work includes the interface, context controls, session history, provider wrapper, safety redirection and fallback behavior.

The guide is not a pediatric diagnosis service. Its disclaimer and safety handling are part of the product behavior. A reader should distinguish a model-generated answer from prepared guidance selected by application rules.

## 17.2 From question to response

The parent enters a question and may use a selected child and chat session. The server determines English or Amharic from the request and account preferences. It verifies ownership before using a requested chat session. A new conversation can be created and titled from the question. It retrieves up to five recent prior interactions from that user's session to preserve conversational context.

The system classifies the question using a deterministic safety classifier. Deterministic means the code follows defined patterns/rules; it is not a separately trained medical model. Questions matching the medical/safety redirection path receive prepared redirection without calling the external AI provider. The interaction can still be stored with its source label.

## 17.3 Child context and consent

If the requested child is linked to the parent, the service can load age, allergies and dietary instructions. It derives a local child context used in the response/fallback. The external provider context is narrower: age and allergy/dietary information are included only when the saved food.ai_consent setting is true. The constructed provider context excludes the child's name and database identifiers.

This is data minimization, not a promise that no personal information ever leaves the system. The question itself and recent conversation text are sent to the provider on that path, and the parent could type identifying details. Consent-controlled structured context and unrestricted free-text content must be explained separately.

## 17.4 Provider connection and output checks

The current provider wrapper uses NVIDIA configuration variables and a configured model, with an optional fallback model. The source supplies a default model identifier, but the deployed environment can override it. The provider call has a total timeout budget, bounded concurrent requests and temporary failure blocking. It does not cache and share answers between families.

The prompt asks for short practical responses and prohibits medical diagnoses, treatment instructions and medication dosages. The wrapper rejects malformed or truncated results. The service also rejects overly long results and certain unsafe play-material suggestions. These are limited program checks, not proof that every possible answer is safe or factually correct.

## 17.5 Prepared guidance when AI is unavailable

If the key is missing, the provider times out, rate limits, rejects the request or returns an unusable answer, the backend selects prepared topic-based guidance. It has branches for counting, clothes/weather, packing, routines/sleep, meals and play, plus a general fallback. The response labels source as prepared_guidance and provider_connected as false.

This fallback still needs the application backend. It is not proof that the phone can operate with no network. “AI provider unavailable” and “backend unreachable” are different failures. The app's active screen can show a request error if the backend itself cannot be reached.

## 17.6 Sessions, history and deletion

The AI module supports listing sessions, creating a session, retrieving interaction history and deleting an owned session. Queries bind history to daycare and user. Responses record source/model information so the system can distinguish provider output from safety redirects or fallback. Persistence failures are handled by the service; a returned answer should not be assumed to prove every historical write succeeded.

{{diagram:ai}}

Sources: backend/src/modules/ai-guide/ai-guide.service.js; provider.js; safety-classifier.js; ai-guide.routes.js; frontend/src/screens/ai/AIGuideScreen.tsx; backend/src/modules/notifications/preferences.js.

# 18. Store catalog, cart and ordering

## 18.1 Package access and catalog

The store is one of the four Plus features. The effective feature policy is checked by the server and exposed to the frontend. Parents on an account without the shop feature do not receive a working shop simply by opening a hidden screen. Product access and write operations still require the correct daycare and role.

Administrators create categories and products with name, description, price, stock quantity, availability and optional picture. Prices cannot be negative and stock quantities are non-negative integers. Categories belong to the daycare. Editing products requires a version so one administrator cannot silently overwrite another's stock or description changes.

## 18.2 Pictures and availability

The product form uses local image selection, processing and preview. Invalid files produce an error while preserving a previous valid picture. Saving is blocked while image processing is incomplete. The backend validates the image representation instead of trusting the browser preview. Parent product thumbnails and cart views read the saved product image.

Unavailable or out-of-stock products should not become valid orders merely because they remain in an old cart. A cart is temporary frontend state. The authoritative product availability, quantity and price are read again by the server when the order is placed.

## 18.3 Cart behavior

The parent can add products, change quantities and remove items. ChildContext keeps the cart and derives a displayed total and item count. Quantity helpers clamp invalid values. The cart is cleared when the account or daycare changes so that products from Center A are not submitted as Center B purchases.

The displayed total is informative. The backend calculates the actual order total from current product records; it does not accept a client-supplied final price as truth. If an item changed while the parent was browsing, the order process must evaluate the current data.

## 18.4 Placing the order

The request sends product identifiers, quantities, a note and an idempotency key. The service locks the relevant data, verifies products and stock in the tenant, combines/handles repeated product references as defined by its logic, calculates prices, reduces stock, inserts the order and order items, creates the payment record and commits the transaction.

Order items preserve the unit price charged at purchase. If a uniform's price changes tomorrow, yesterday's order total must remain explainable. The idempotency mechanism protects a retry from subtracting stock twice. Reusing a key with different content must not create an ambiguous transaction.

## 18.5 Zero-price items and payment state

The product validator allows zero-priced items. The order/payment logic therefore distinguishes no-charge orders from genuine cash or bank receipts. A no-charge record must not be presented as a bank transfer or platform revenue. For positive amounts, the order has a payment state separate from its fulfillment state.

Order history displays the saved order and its progress. Parents see their orders; administrators manage their daycare's orders. The order confirmation screen should be based on the successful API result rather than a locally fabricated success.

Sources: backend/src/modules/store/store.service.js; store.validator.js; store.routes.js; frontend/src/context/ChildContext.tsx; frontend/src/utils/cart.ts; frontend/src/screens/store.

# 19. Order fulfillment, cash payment and refunds

## 19.1 Fulfillment state machine

A state machine is a set of allowed states and transitions. The normal order sequence is placed → confirmed → ready_for_pickup → collected. Cancellation is available from certain uncompleted states. Collected and cancelled are terminal for the normal fulfillment path. The server does not accept arbitrary jumps simply because the form can send a string.

The update includes the current version. The service locks the order and rejects stale or invalid transitions. A refunded order is closed to ordinary status edits. The separation between fulfillment and payment is deliberate: “ready” means the goods are prepared, not necessarily that money has been received.

## 19.2 Recording cash at the daycare

To mark a positive order paid, the administrator confirms the exact amount received and provides the required payment reason/confirmation. The server compares that amount to the order total, rejects unresolved pending-payment conflicts and updates the corresponding payment record with cash-confirmed evidence.

Collection requires paid status. A paid record cannot be turned back into unpaid through the normal edit operation. Reversing a financial event requires an explicit refund workflow with retained evidence. This prevents a casual status change from erasing the meaning of a completed transaction.

## 19.3 Cancellation and stock restoration

When a valid unpaid order is cancelled, its quantities are returned to stock inside the same transaction. Product locking uses a consistent order to reduce deadlock risk. A repeated cancellation must not restore stock again. Paid or pending positive-value orders must have payment/refund issues resolved first.

This is why stock is not changed only in the frontend. Two administrators or concurrent orders can affect the same product. The database transaction establishes which stock change actually occurred.

## 19.4 Recorded cash returns

The refund service records a full cash return for an eligible paid cash order. It requires the order version, amount, original payment reference, refund reference, actual return time, reason, explicit confirmation, stock disposition and an idempotency key. It checks that the amount and original evidence match the order and that a refund is not already recorded.

Stock disposition distinguishes goods not handed over, goods returned to stock and goods not restocked. The record preserves the original payment and creates refund evidence; it does not send money through a bank API. A refunded amount in analytics is based on the recorded return, not proof that Ankelba performed the physical cash handover.

## 19.5 Disabled gateway and development demonstration

The payments module reports online_enabled: false. Direct initiation and webhook processing return PAYMENTS_UNAVAILABLE/503. Therefore the project must not be presented as having a completed live Chapa checkout merely because older text names Chapa or an environment variable exists.

A separate demo payment is allowed only when NODE_ENV is development and ENABLE_DEMO_PAYMENTS is true. It labels the operation simulated and records that no money moved. Analytics excludes demo shop payments from actual collection totals. Receipt-based bank confirmation, described next, is a separate implemented workflow.

{{diagram:orders}}

Sources: backend/src/modules/store/store.service.js; store-refunds.service.js; backend/src/modules/payments/payments.service.js; frontend/src/portal/OrderHistory.web.tsx.

# 20. Care fees, invoices and parent bills

## 20.1 What an invoice means

An invoice is a request for payment. It records what is owed, for which child, why, when it was issued and when it is due. A payment is money recorded against that invoice. The outstanding balance is invoice amount minus payments already applied. An invoice is not proof that money was received.

An administrator can create a one-off care_fee, registration_fee, store_supplies, late_pickup or custom invoice. Input includes child, optional parent, title, positive amount, due date, notes and an optional billing period. The backend checks that the associated child/parent relationships are appropriate for the daycare.

## 20.2 Monthly generation

The administrator can generate monthly care-fee invoices for a YYYY-MM billing period. The service uses the child's care fee or the relevant default according to its logic and avoids duplicate monthly charges for already-invoiced children. The operation is distinct from the Plus automatic scheduler: a manual monthly generation button still requires a person to run it.

The current manual service has a defaultFee fallback of 3500.00 when no value is supplied. That is a software default, not a researched recommended daycare price. In a demonstration, explain the actual configured/input fee and the child's stored fee rather than presenting the default as a universal rate.

## 20.3 Payment entries and receipts

The administrator can record cash_at_daycare payments through the finance route. The service validates the current invoice, amount and remaining balance, saves the payment and updates the invoice state. Partial payments and the outstanding balance are represented separately from the original billed amount. A receipt/reference gives an identifiable record of the payment entry.

Parents can view linked children's bills and associated receipts through the parent billing endpoint. They cannot retrieve an unrelated child's invoice by changing a number. Their bank-receipt payment requests use the separate daycare-payments workflow rather than directly writing arbitrary finance records.

## 20.4 Overview and due notices

The finance overview aggregates billed, collected and outstanding information. A due worker scans for the relevant due/overdue billing conditions and queues notifications. Timing and delivery settings affect when a person sees the notice. An overdue label means the invoice's due date and balance meet the program's condition; it does not authorize a payment withdrawal.

Sources: backend/src/modules/finances/finances.service.js; finances.routes.js; due-worker.js; frontend/src/portal/DaycareFinances.web.tsx; frontend/src/screens/finances/ParentBillsScreen.tsx.

# 21. Receipt-based payments to a daycare

## 21.1 Receiving-account setup

The daycare administrator configures enabled receiving accounts for Telebirr, Commercial Bank of Ethiopia and Bank of Abyssinia. Settings include holder and account number, current version and a reason for change. The service validates complete provider-appropriate values and stores a new settings version. These accounts receive daycare fees/orders; they are not the platform's subscription receiving accounts.

Parents retrieve only the enabled receiving-account information needed to make a transfer. The application does not initiate that transfer on their behalf. The person pays through the external bank/wallet process and returns with evidence.

## 21.2 Creating a payment request

A parent selects an owned invoice or order and a provider. The server locks the target, calculates the amount currently owed and stores a request with an exact amount, currency, payer name, receiving-account snapshot, validity window and request key. Existing active requests are reused or block a conflicting new payment attempt.

The current request window is five minutes. Evidence timing also uses the target's allowed start boundary, including the order-specific tolerance. The stored receiving-account snapshot matters: an administrator changing bank settings later must not silently rewrite the destination against which an earlier transfer is assessed.

## 21.3 Supplying evidence

The parent submits either a reference/link or an image, together with the current request version and any provider-required suffix. The schema requires one proof input, not both. Image handling verifies base64 and actual PNG/JPEG signatures and enforces the size limit. The image parser extracts a candidate receipt reference using OCR/QR support; ambiguous or unreadable content does not become a successful payment.

Provider formats differ. CBE supports the defined receipt links/reference forms. Bank of Abyssinia needs a reference and five-digit suffix. Telebirr uses its reference format and normalized phone account handling. The system does not treat an arbitrary pasted URL as a universally trusted bank receipt.

## 21.4 Verification versus text extraction

OCR reads characters from a picture. Verification compares authoritative/provider evidence with the expected transaction. Checks include completion status, amount, currency, receiving name/account, reference and time. The daycare flow additionally checks the payer against the registered name. Missing or mismatching fields lead to rejection/review rather than a paid result.

The receipt extractor runs expensive work in a worker thread, with a cap of two concurrent scans and a 20-second timeout. This avoids blocking the Node request loop indefinitely. That worker thread is different from the recurring email worker: it is created for a bounded processing job.

## 21.5 State transitions and reconciliation

The request states include awaiting_proof, checking, review_pending, verified_unapplied, applied, rejected, expired, resolved and cancelled. A checking lease allows interrupted verification to be recovered into review rather than remaining stuck forever. applied means verified evidence has been attached to the target payment. verified_unapplied means the receipt was confirmed but the bill/order changed so automatic application was unsafe.

For example, another parent may have paid the invoice balance while this request was being verified. The system should preserve the receipt evidence and require reconciliation; it must not tell the person to pay again or attach the same money twice. Permanent reference claims prevent the same transfer being reused as new money in another request, subject to the scoped ledger rules.

## 21.6 Cancellation, review and resolution

An unpaid request with no submitted/verified proof can be cancelled with explicit acknowledge_unpaid and a current version. Cancellation is not a refund. Once proof exists, the user must use review/resolution rather than erase the uncertain payment.

Administrator approval requires detailed evidence: verified reference, confirmed amount and receiver, payment date, payer/timing confirmations and a reason. Independent resolution records what was decided and preserves reference claims. It does not move money. The user-facing status messages deliberately distinguish “verified but not applied” from “unpaid.”

{{diagram:receipts}}

Sources: backend/src/modules/daycare-payments/service.js; receipt-evidence.js; receipt-extractor.js; receipt-extractor-worker.js; frontend/src/screens/payments/ReceiptPaymentCard.tsx; frontend/src/portal/DaycarePaymentManagement.web.tsx.

# 22. Subscription packages and access after expiry

## 22.1 Standard and Plus

A subscription is the daycare's accepted access agreement with the Ankelba platform. The current feature keys are shop, business_analytics, billing_automation and staff_scheduling. The code uses premium as an internal code for the product displayed as Plus and also recognizes the plus alias. Standard does not acquire those four features merely because the UI contains their components.

Effective features depend on the daycare being active, valid accepted terms, allowed subscription status and the applicable end date. The accepted feature snapshot can further restrict the package defaults. The API returns effective features so the frontend can present appropriate navigation and upgrade messages.

## 22.2 Package catalog and terms

The operator can update package name, description, capacity, monthly/six-month/annual prices and availability using versioned requests and reasons. Existing accepted terms are preserved separately. Currency is ETB in the constructed subscription terms. The exact current commercial prices live in stored configuration, so this guide does not invent or hard-code a price list as a permanent fact.

Capacity values and current active enrollment are part of relevant subscription decisions. Some historical migrations changed capacity policy. Explain the current accepted terms and checks rather than assuming every historical migration name remains the current business rule.

## 22.3 Expiry does not block every care action

The shared subscription middleware permits reads and explicitly identified care/settlement writes after expiry. Examples include attendance, checkout, duty assignment, health records, relevant alerts and selected existing financial settlement operations. It still requires authentication and a valid daycare account. Feature-specific middleware can add further restrictions.

Other writes return SUBSCRIPTION_EXPIRED when the end date has passed. This preserves essential operational paths while requiring renewal for full access. It is inaccurate to say either “expiry locks everything” or “expiry changes nothing.” The safe-write list is the precise implementation reference.

## 22.4 Cancellation and resumption

Cancelling renewal intent is different from deleting a daycare or reversing a completed payment. A cancelled subscription may retain the already-paid term until its end according to effective-feature logic. Resumption changes the permitted renewal state and is recorded with the required reason/version checks. Existing financial obligations and audit history are not simply removed.

## 22.5 Scheduled package changes

A future package change stores the new accepted terms and effective date at the current term boundary. Payment for that future change is bound to the change and period. The activation worker checks when it becomes due. It can mark the change blocked if the center is inactive, cancellation prevents activation, enrollment exceeds accepted capacity or the paid period has already ended.

This protects a paid current term from being rewritten immediately and avoids applying money to the wrong period. Cancelling a future change with submitted or verified money requires reconciliation, not merely deleting a pending row.

Sources: backend/src/modules/saas/package-features.js; subscriptions.service.js; subscription-changes.js; subscription-change-worker.js; backend/src/middleware/subscription-access.js; frontend/src/context/PackageFeaturesContext.tsx; frontend/src/portal/SubscriptionViews.web.tsx.

# 23. Platform subscription payments and renewal

## 23.1 Why this is separate from parent payments

A parent pays the daycare for care or products. A daycare pays the platform for its subscription. These use separate targets, receiving-account settings, permission boundaries and ledgers. Platform revenue is not the sum of all parent invoices. In the defense, draw two arrows: parent → daycare and daycare → platform.

The public pricing journey creates a subscription payment intent for accepted package terms. Renewal intents are created by a daycare administrator for their center. A payment session has its own secret token; knowing its UUID alone is not authorization to inspect or mutate it.

## 23.2 Receipt comparison

The subscription service uses provider-specific reference handling and a Veritas client to obtain/normalize evidence. It evaluates transaction status, currency, transferred amount and fees where relevant, receiving account/name, reference and timing against the intent. Canonical reference handling makes equivalent forms of the same receipt recognizable to the ledger.

The exact matching policy is implemented in evaluateVerifiedPayment and related helpers. A local name-and-amount test mode exists only as a development condition and is warned about at startup. It must not be described as full production verification. A screenshot alone is not sufficient proof of a paid subscription.

## 23.3 Verified and consumed

A verified intent means the evidence passed the necessary verification path. Consumed means that verified payment was applied to provisioning/renewal according to the workflow. Replaying an already-consumed renewal returns its prior result rather than adding another period. Reference claims protect against using one transfer for multiple subscriptions.

Verification can leave a case awaiting review or resolution when evidence or application state is uncertain. Operator review actions require reasons and version checks. Payment recovery can help the user resume an existing session through the implemented recovery flow; it should not create a new financial claim for the same transfer.

## 23.4 Renewal date calculation

addBillingPeriod adds one, six or twelve calendar months, preserving the local time and using the original day anchor where possible. If the target month has fewer days, it clamps to that month's last day. That is different from adding a fixed 30 days for every month.

Normal renewal extends the accepted period. If the subscription is overdue by more than a period and a normal extension would still leave it expired, an explicit operator restart authorization/resolution is required. This prevents the app from silently inventing a new start date after the customer has paid against different expectations.

## 23.5 Operator workbench

The operator can list payment intents by state/provider, review uncertain evidence, record independent resolution, manage receiving accounts, authorize overdue restart, apply eligible payment and recover a session. The old direct plan-change route returns a conflict directing callers to the subscription workbench so accepted terms and reasons are preserved.

Unpaid sessions can be cancelled only under their allowed conditions. Confirmed/submitted money cannot be made to disappear through a cancel button. As with daycare receipts, the application's bookkeeping does not itself initiate a bank transfer or cash refund.

Sources: backend/src/modules/saas/subscription-payments.service.js; subscription-payments.routes.js; subscription-banks.js; veritas-client.js; subscriptions.service.js; frontend/src/landing/PricingJourney.web.tsx; frontend/src/portal/SubscriptionViews.web.tsx.

# 24. Automatic billing and reminders

## 24.1 The purpose of automation

Automatic billing creates scheduled monthly care-fee invoices and reminder work from reviewed settings. It is a Plus feature. Automation means a background process performs a defined operation when conditions are met; it does not mean the app decides arbitrary prices or withdraws funds automatically.

Settings include enabled state, generation day, due day, default fee, discount percentage and reason, reminder days before/after the due date, and in-app/email reminder choices. Generation and due days are limited to 1–28 so every month has those days, with due day not before generation day.

## 24.2 Preview before enabling

The administrator first previews the current configuration and roster. The service identifies active children, their own fee or default fee, the selected parent and existing monthly invoices. It calculates discounted amounts using integer minor units and records a preview with hashes of configuration and roster. The preview expires after ten minutes.

Saving an enabled configuration requires a valid unused preview for that administrator and unchanged relevant data. If a child's fee or roster changed, the old preview no longer authorizes the new charge set. This is a concrete reason for preview logic: it prevents “I reviewed one set of fees but the system generated another” surprises.

## 24.3 Generation and duplicate prevention

The service creates eligible invoices for the billing period and records a run. Existing care-fee invoices for that child/period are skipped. Completed runs and previously issued invoices are not overwritten by a later settings edit. Failed runs retain state and retry timing so a reviewed configuration correction can recover the month without pretending the first attempt succeeded.

Discounts must leave a positive invoice amount. An explanatory reason is required for a recurring discount. For example, 10 percent off a 4,000 ETB base gives 3,600 ETB, but the implementation uses precise minor-unit arithmetic rather than relying on floating-point approximations.

## 24.4 Reminder channels and preferences

The worker can enqueue in-app and email reminders according to configuration, invoice status and timing. Parents have their own reminder/email preferences. They can view reminders and mark them read. History remains accessible under specified conditions even if the daycare no longer has the active feature, because previously generated financial records still matter.

The server starts the automation worker only when its environment enables it. Email additionally requires the email delivery configuration. A setting saved in the database is not evidence that the scheduler is running on a particular deployment. The settings response exposes relevant runtime enabled flags so administrators can distinguish those states.

Sources: backend/src/modules/billing-automation/service.js; routes.js; worker.js; frontend/src/portal/PlusBillingAutomation.web.tsx; frontend/src/screens/finances/BillingReminderPreferences.tsx; backend/server.js.

# 25. Staff scheduling, availability and leave

## 25.1 Templates and dated shifts

A template describes recurring weekday/time rules for caregivers, classrooms and attendance/pickup responsibilities. The administrator selects a Monday start and one to eight weeks. The service expands those rules into dated shifts in Addis Ababa time. Overnight shifts are handled by placing the end on the next day when appropriate, with a maximum duration of 16 hours.

The published result is not just a colorful calendar. It creates front_desk_assignments that the attendance/pickup authorization logic uses. This is why a schedule edit has security implications: it can change who is allowed to release a child at a given time.

## 25.2 Preview, conflicts and publishing

The preview checks active caregivers, valid groups, template overlap, existing active duties, approved leave and shifts in the past. It returns proposed shifts, conflicts and a preview token based on the relevant current state. Publication requires explicit confirmation, that token and a request key.

The server locks the necessary records, recomputes the plan and rejects stale previews. Duplicate publications or retries return an existing result where appropriate. It writes dated assignments, audit evidence and staff notifications. Availability records are stored and shown, but the inspected plan conflict function specifically checks overlapping duties and leave; do not claim it automatically optimizes every preference.

## 25.3 Availability

A caregiver can save their own weekday availability; an administrator can manage permitted staff availability. The time range must end later on the same day. This records planning information. Availability is not itself a front-desk duty and does not independently authorize attendance or pickup.

## 25.4 Leave requests and review

A caregiver requests future leave for their own account, with start, end and reason. The service bounds duration and rejects overlapping pending/approved requests. The administrator reviews a current version. Approval refuses to proceed while active overlapping duties remain unresolved; the system does not silently remove care permissions without an explicit substitute or resolution.

The decision records reviewer, reason and time and notifies the staff member. Rejected leave does not become an active absence in the scheduling permission system. Pending leave is not equivalent to approved leave.

## 25.5 Substitution

An administrator can substitute another active caregiver for an unfinished duty. The service checks the replacement, overlaps, leave and the remaining time window, locks records in a consistent order and records the reason and notification. Substitution is a controlled change of duty, not permission to rewrite past attendance actions.

Sources: backend/src/modules/staff-scheduling/staff-scheduling.service.js; staff-scheduling.routes.js; frontend/src/portal/PlusStaffScheduling.web.tsx; StaffWeekCalendar.web.tsx; backend/src/modules/portal/portal.service.js.

# 26. Dashboards, analytics, search and exports

## 26.1 Operational dashboard

The ordinary dashboard summarizes the information needed for daily work, such as children, attendance, reports and pending items. The portal snapshot also supplies related lists and duty context. A caregiver's view is narrower than the administrator's. Parent home data is tied to linked children and the selected child, not to the whole center's private activity.

The frontend chart models translate returned data into visual series and labels. A chart cannot create missing history. If the database has no recorded attendance for a day, a responsible explanation must distinguish “unmarked” from “absent.” A report count also depends on the session/date definition discussed earlier.

## 26.2 Plus management analytics

The Plus analytics service produces current-period and equal-length previous-period comparisons. It supports a date range, attendance grouping and an optional classroom filter. The service verifies the current administrator and package feature and uses a repeatable-read transaction so the component queries observe a consistent database view during report generation.

The report includes attendance, care-fee billing/collections, shop collections, occupancy observations, best sellers, low stock and stock movements. It distinguishes invoice issue dates from payment collection dates. Outstanding balances are current balances for the selected invoice cohort, rather than an invented historical balance at every past date.

## 26.3 Exact meanings behind the charts

Attendance percentages count recorded present/absent child-days; unmarked days are not inferred absent. Weeks run Monday–Sunday in the relevant local calendar. Classroom filtering uses current child assignments, so moving a child affects how a classroom-filtered historical view is grouped. Shop totals and occupancy remain daycare-wide where stated by the service.

Occupancy history starts at the first recorded observation. The system does not reconstruct unrecorded earlier enrollment. Shop collections exclude demo payments. Net collections subtract recorded cash returns dated by their attested return time. Fully refunded orders are excluded from best sellers. Low stock uses an available product stock quantity of five or fewer. Some detail lists are capped and include truncation flags.

## 26.4 CSV export

CSV means Comma-Separated Values, a text format spreadsheets can open. The analytics export includes report values and context. The exporter quotes cells and handles text that could otherwise be interpreted as a spreadsheet formula. The download is marked no-store to reduce inappropriate caching of sensitive reporting data.

An exported report is a snapshot at generation time. It does not automatically update when another invoice is paid. The exported filename includes the date range to make its scope clearer.

## 26.5 Search

The search service requires at least two characters and returns grouped matches for children, users, products, events and announcements. Each query applies its role and tenant policy; parents see linked children, caregivers see assigned children and shop results depend on access. Results are bounded rather than an unlimited dump of the database.

Search is a convenience across selected entities, not a universal search of every table. A zero result can mean no match, no permission or a feature not included. Announcements must still satisfy expiry/audience conditions, and cancelled events are excluded from normal search results.

## 26.6 Daycare data export

The subscription export-data operation is a daycare-administrator function. It returns selected center information, staff, children with contacts/care instructions, guardians and invoice/payment data. It is not a complete PostgreSQL backup: it does not include every message, report, policy, index or system table.

Some optional export queries catch errors and return empty collections for compatibility. Therefore an empty financial or care collection in this export should not automatically be interpreted as proof that no such data exists. A restore-ready backup and a user-oriented data export have different purposes.

Sources: backend/src/modules/dashboard; backend/src/modules/analytics/plus-analytics.service.js; backend/src/modules/search; backend/src/modules/saas/saas.service.js; frontend/src/portal/PlusAnalytics.web.tsx; PortalCharts.web.tsx; portalChartsModel.ts.

# 27. Notifications: inbox, push and preferences

## 27.1 The in-app inbox

The notification service aggregates unread messages, eligible announcements and alerts, role-specific health follow-up, parent pickup notices, billing items and administrator subscription warnings. It applies the same relevant visibility rules as the underlying feature. A badge is a computed count, not a separate permission to retrieve hidden records.

Read-state preferences include alert, announcement and pickup IDs. Before saving a read marker, the server checks that the item is available to that user. Lists are bounded so stored read-ID arrays do not grow indefinitely. Parent pickup notices can remain visible in the inbox even without successful device push.

## 27.2 Registering a device

A mobile device provides an Expo push token through the authenticated devices endpoint. The backend associates it with the user, daycare and session state/expiry. Unregistering deactivates the appropriate device relationship. A device token is an address for push delivery, not a login credential granting access to the daycare API.

On delivery, the worker checks that the account, daycare, device and authentication state are still valid. A phone previously used by a parent should not continue receiving that parent's notices after its session becomes invalid. Native permission decisions and operating-system notification settings also affect whether the person sees alerts.

## 27.3 How a saved event becomes a push

Database migrations define notification-related triggers and outbox/delivery records for messages and activity categories. A trigger is database code that runs when a specified data change occurs. It can queue delivery work alongside a saved event. The push worker later claims pending work, checks preferences and eligibility, sends to Expo and records the result.

The worker handles provider tickets and receipt checks. A provider receipt describes delivery processing status; it is not a read receipt from the parent. Invalid device registrations are disabled. Temporary errors are retried within bounded attempts and leases. Stale receipts and exhausted retries become failures rather than endlessly pending work.

## 27.4 Preferences and notification copy

Preferences include activity, messages, announcements, billing and email, with additional event-reminder/read markers. The worker chooses the relevant preference and localized text. Notification payloads use concise event information; the app opens the authorized feature to retrieve the full record. Sensitive content should not be assumed to be embedded in every lock-screen message.

The frontend profile and notification screens let users review these choices. Turning a notification category off changes delivery preferences; it does not delete the underlying report, message or invoice. A parent can still retrieve allowed records directly.

## 27.5 Subscription notices

The feature policy can produce an expiring-in-three-days warning or an overdue alert from the subscription end date. Separate reminder work can send subscription messages if enabled and configured. The source supports these states; actual delivery timing on a deployment depends on the worker running and the chosen channel being available.

Sources: backend/src/modules/notifications; backend/src/db/migrations/057_push_notifications.js; 058_push_activity.js; 073_billing_push_and_due_notifications.js; 075_comprehensive_push_notifications.js; 079_subscription_alert_kinds.js; frontend/src/screens/profile/AccountScreens.tsx.

# 28. Background workers and realtime refresh

## 28.1 Why work continues after Save

Some tasks do not need to finish before the user receives the saved result. Email delivery, provider receipt checking and scheduled subscription activation can happen later. A worker reads persisted work and processes it. This design improves responsiveness and makes temporary external outages manageable, provided the queue and retry state are correct.

An event loop is Node.js's mechanism for processing asynchronous work. Heavy image/OCR computation is moved to a worker thread to avoid monopolizing that loop. A repeating worker timer and a separate operating-system process are not necessarily the same thing: most recurring jobs here run from the backend process with coordination.

## 28.2 Current startup schedules

| Work | Source interval | Important condition |
| --- | --- | --- |
| Transactional email | 5 seconds | Started only when the email transport exists |
| Push delivery/receipts | 10 seconds | Valid queued work, devices and provider access still required |
| Scheduled subscription changes | 60 seconds | Change must be eligible and due |
| Billing automation | 15 minutes | Worker enabled through environment and tenant settings |
| Due-bill checks | 15 minutes | Service decides which bills need notification |
| Subscription reminder emails | 15 minutes | Explicitly enabled and SMTP configuration available |

These timers are polling intervals, not a guarantee of delivery within that number of seconds. Provider delays, retries, work limits and process downtime affect completion. Several workers run once at startup before their repeated timer begins.

## 28.3 Coordination and duplicate work

runCoordinatedJob uses database coordination for named worker jobs. Workers also maintain their own busy flags, row states and leases where relevant. SKIP LOCKED lets a worker claim available rows without waiting on another worker's claimed row. Unique keys and idempotent transitions prevent a retry from generating a second invoice or applying a payment twice.

Production normally acquires a single-instance database lease before activating the app. The explicit multi-instance flag changes that path, but its existence is not proof that every process-local limit, broadcast and operational concern is solved across many replicas. The documented deployment uses one replica.

## 28.4 Transactional email outbox

An outbox is a table of messages waiting to be sent. The email code queues the recipient, message type and protected payload as part of the relevant operation. The worker validates eligibility, claims work, decrypts the necessary content and uses SMTP to send it. It records state and retry information instead of treating a failed SMTP attempt as an erased application action.

SMTP means Simple Mail Transfer Protocol. It is the delivery connection to an email service. Missing transport configuration means code delivery/recovery cannot complete through email. Temporary send failures and expired authentication challenges require different treatment; sending an expired reset code later would not make it usable.

## 28.5 Realtime is a refresh aid

WebSockets keep an open connection so the server can notify a client without waiting for another manual refresh. The hub accepts authentication messages, checks session validity and scopes delivery to the correct daycare and recipients. Resource.changed events are coarse hints such as “reports changed,” intentionally without private record content.

PostgreSQL LISTEN/NOTIFY relays small event messages between processes when configured. It is not a durable history of every event. The frontend reloads server state after reconnecting or when returning to the foreground, because the database is the authoritative history. A brief socket disconnect therefore should not require inventing or losing the underlying records.

{{diagram:background}}

## 28.6 Graceful shutdown

On termination signals, the backend stops timers, closes realtime connections, stops accepting HTTP traffic, closes database pools and releases its instance lease. A graceful shutdown gives in-flight work a controlled end. Unfinished durable work still needs lease expiry/retry recovery; clearing a JavaScript timer does not by itself reconcile a partially completed payment or email.

Sources: backend/server.js; backend/src/config/single-instance.js; backend/src/modules/email; backend/src/modules/notifications/push-worker.js; backend/src/modules/realtime; frontend/src/hooks/useRemoteResource.ts.

# 29. Platform governance, support and lifecycle

## 29.1 Managing daycares

The operator can list and inspect applications and centers, approve or reject the appropriate lifecycle stage, suspend an active center or reactivate it under the service rules. Suspension blocks normal account use for that daycare. It is different from subscription expiry, which has explicit care-operation exceptions.

The platform statistics and health endpoints provide governance information. The account directory is scoped to administrative accounts rather than a general directory of every parent and caregiver. Platform audit and subscription events support explanations of who changed operational access or commercial terms.

## 29.2 Platform revenue

Revenue views inspect subscription/payment records and related status rather than adding every daycare invoice to platform revenue. A pending intent is not the same as received/verified money. A verified payment awaiting application must remain distinguishable from one already consumed for a subscription. Review and reconciliation states are part of the financial story, not noise to hide from the dashboard.

## 29.3 Support inquiries

Public contact and authenticated help flows can submit support messages. The operator inbox filters by status, category, search and optional daycare context, and permits the supported status/note updates. Support is a separate record family from private parent-caregiver chat. A platform support inquiry does not grant the operator authority to enter the tenant's child workspace.

## 29.4 Platform broadcast

The operator can set a global banner with message, level and active state. In the inspected implementation this is held in an in-process variable. It is therefore not equivalent to a persistent database announcement: a process restart can reset it and separate processes can have different values. This is a useful small limitation to mention if asked how platform-wide notices are stored.

## 29.5 Deleting a daycare

The delete operation requires the current version, exact daycare-name confirmation and a substantive reason. It locks the center and marks it suspended/deleted with a timestamp and reason. Historical records are retained, and the audit states that history is retained. This is soft deletion: account access is blocked without physically erasing all related rows.

Soft deletion is not a complete privacy retention/deletion policy. A future operational policy must specify which records are kept for how long and how approved irreversible erasure would work. The current button's behavior should be described exactly as implemented.

Sources: backend/src/modules/saas/saas.service.js; saas.routes.js; frontend/src/portal/SuperAdmin.web.tsx; SuperAdminRevenue.web.tsx; SuperAdminMessages.web.tsx; frontend/src/screens/profile/HelpSupportScreen.tsx.

# 30. Frontend behavior beyond the main features

## 30.1 Providers and shared state

React context providers make shared information available to screens without passing it through every intermediate component. AuthContext holds account state, ChildContext holds selected children/cart, LanguageContext holds language and PackageFeaturesContext holds effective feature information. Design and motion providers supply shared presentation behavior.

These are frontend state holders, not independent authorities. A context can decide which button to show, but the server still checks the action. Switching accounts must reset identity-dependent state so old child, cart or permission information does not remain visible as if it belonged to the next account.

## 30.2 Loading, errors and stale responses

useRemoteResource tracks loading, refreshing, loaded data and errors for a resource key. A revision counter prevents an earlier request from overwriting a newer screen/context. During a same-resource refresh it can retain already-loaded data while reporting an error. A resource-key change should show the correct empty/loading state rather than display another child's records.

Realtime invalidation, socket reconnection and app foreground events can trigger refresh. This is reconciliation: fetching the current server truth after something may have changed. It is not a guarantee of continuous offline synchronization.

## 30.3 API retries and backend wakeup

The retry/wakeup helpers handle startup-style 503 responses and selected safe retrieval failures. A backend on a hosting service may need time to become ready. Retrying a GET is usually different from retrying a money-changing POST after a network failure. The code avoids blindly repeating unsafe writes where the first result may already have committed.

The host helper resolves the correct API address for web/native development. A phone's localhost is the phone, not the developer's laptop. The mobile LAN-host handling solves that common setup problem. Production mobile builds need the correct absolute HTTPS API URL.

## 30.4 Image processing

The image helper reads selected files, checks supported types and size, decodes them, resizes large dimensions and encodes a bounded output. It preserves an appropriate transparency format and reports failures. Document fields can have separate PDF acceptance; that does not mean every product/photo upload accepts PDFs.

The form tracks processing so Save cannot submit an unfinished image. API validation checks the stored representation. Existing image URLs, data URLs, portraits and registration documents have field-specific rules. It would be inaccurate to say every image uses the same cloud storage pipeline; substantial image data in this project can be stored in PostgreSQL fields.

## 30.5 English and Amharic

The dictionaries define parallel language keys. Helpers translate statuses/errors and format dates/currency. Quicksand and Menbere provide Latin/Ethiopic typography. The language preference can be stored on the account through PATCH /api/auth/language. Backend messages, AI behavior, email and push use localized catalogs where implemented.

Dictionary parity tests prove matching key structure and nonempty entries for the checked catalogs. They do not prove that every sentence is an ideal translation, that every dynamic provider response is correct, or that every screen has passed a native-device accessibility review. The active product languages are English and Amharic; old references to other language support should not be repeated as current coverage.

## 30.6 Profile, security and preferences screens

Parents can review their personal and child profiles, guardian requests, invoices, orders, notifications and security settings. The profile UI includes notification-category preferences and food/diet/AI-context choices. SecurityScreen performs password-change validation and calls the server. Email verification/recovery cards use the appropriate email routes and show their status.

Staff native screens include home, reports, compose/detail and account/workspace views. The screen registered under a navigation name may wrap a shared component; the appendix lists the source locations. A Register navigation entry does not imply public parent self-registration is enabled—the backend explicitly controls provisioning.

## 30.7 Error boundaries and recovery views

SurfaceBoundary catches rendering failures at the surface level, while SurfaceRecovery presents known access/session/subscription/not-found states. This improves recovery from a broken screen without treating an authorization failure as permission. Unsaved-navigation handling can prevent route changes while a form needs attention. Reduced-motion handling changes animation presentation without changing business rules.

Sources: frontend/App.tsx; frontend/src/context; frontend/src/api; frontend/src/hooks; frontend/src/utils; frontend/src/portal/SurfaceBoundary.web.tsx; SurfaceRecovery.web.tsx; imageUpload.ts; frontend/src/i18n; frontend/src/navigation.

# 31. Security, integrity and failure handling

## 31.1 A request must earn permission

The security model combines token verification, active-account checks, role checks, tenant context, record ownership, assignment checks and current-state checks. The browser must not decide those facts by itself. A parent sending admin fields or a foreign child ID should encounter backend validation/authorization rather than a successful save.

RLS means Row-Level Security: database rules restrict rows according to context. It provides a tenant boundary under the configured runtime roles. It does not replace parent-child authorization or make a privileged control connection harmless. Explain restricted runtime queries and governed control queries as different trust boundaries.

## 31.2 Passwords, hashing and encryption

A hash is a one-way derived value used for comparisons; it is not ordinary reversible storage. Passwords use bcrypt. Some workflows hash tokens, content or state to detect a match/change. Encryption is reversible with a key and is used where a background process must later recover protected content, such as an email payload. Encoding, including base64, is merely a representation and is not encryption.

A secret belongs in private runtime configuration, not in the report, screenshots or source appendix. This book lists relevant variable names only. It also avoids copying test/demo credential values even when a test fixture contains them.

## 31.3 Rate limits and input bounds

The backend applies a general API rate limiter and stricter/auth-specific limits. Scanner lookups, public registration/status and receipt verification also have bounded request controls. Rate limiting reduces repeated abuse or accidental overload, but process-local limits are not automatically shared across replicas.

Validators check required fields, lengths, allowed enum values, IDs, dates, images and monetary values. Validation rejects malformed input; authorization rejects forbidden operations; a state conflict rejects an otherwise valid request that no longer fits current records. These are different failure categories.

## 31.4 Error vocabulary

| Code | Plain meaning | Typical action |
| --- | --- | --- |
| 400 | The request is not understandable for this operation | Correct the request |
| 401 | Authentication is missing, invalid or expired | Sign in or renew the session |
| 403 | The account is known but this action is not permitted | Review role, scope, daycare or feature access |
| 404 | The requested item is unavailable in this view | Check the record and permitted context |
| 409 | The state changed or the transition conflicts | Reload and review before retrying |
| 422 | Submitted values fail validation | Correct the highlighted fields |
| 428 | A required safer/versioned operation is needed | Use the current API workflow |
| 429 | Too many requests | Wait for the allowed retry window |
| 503 | A service/capability is temporarily or deliberately unavailable | Check readiness/configuration or use the documented fallback |

## 31.5 Audit evidence

An audit record identifies an actor, action, target, time and selected metadata. It helps explain changes such as guardian review, pickup, invoice/payment decisions, subscription actions and settings edits. Audit content should distinguish a machine observation from a staff claim. “Staff confirmed identity” is not “the server independently authenticated a fingerprint.”

The code uses audit helpers and, in critical workflows, writes audit data in the same transaction. Not every module performs identical atomic audit behavior. Audit visibility is tenant/platform scoped. Retained audit records support accountability but do not magically prove that a real-world action happened exactly as described.

## 31.6 Known limits to state clearly

The scanner trust boundary, unavailable direct gateway, preview authentication activation, browser token storage, process-local broadcast state, optional delivery configuration and incomplete real-user/physical-device evidence remain important limits. The correct response is to describe what is implemented and how failure is handled. Avoid claiming absolute security, complete offline operation, guaranteed notification delivery or clinical AI accuracy.

Sources: backend/src/middleware; backend/src/db/runtime-policy.js; backend/src/utils/auditedWrite.js; backend/src/modules/audit; backend/src/modules/auth/legacy-security.js; backend/src/modules/email; reviews/PICKUP_WORKFLOW.md.

# 32. Startup, deployment, backups and maintenance

## 32.1 Development setup

Development requires the frontend dependencies, backend dependencies, a PostgreSQL database and appropriate private configuration. Migrations establish the schema. Runtime-role setup prepares the restricted tenant/control database accounts. The backend listens on the configured port; the Expo development server serves the frontend/native development bundle.

Demo seeds are development data, not required production accounts. A seed script can create convenient examples; it does not prove that the platform has real customer use. Do not confuse successful TypeScript compilation with a running database or a successful API call.

## 32.2 Production build

The repository's Docker deployment builds an Expo web export and serves it with Express in one container, with PostgreSQL separate. A container is a packaged application environment. The startup wrapper selects the production startup path, which handles migrations/provisioning according to its configuration before launching the HTTP process under restricted runtime credentials.

The hosting configuration defines the public origin, database connection, secret variables and optional external-service credentials. A domain appearing in source is not proof of today's availability. This documentation task did not contact the live deployment or verify its current release.

## 32.3 Readiness and database retry

The backend retries selected transient database startup errors before failing. Once runtime verification passes, it starts listening and acquires the required production instance lease. Readiness is set only after activation. Requests arriving while standby/not-ready receive 503 and Retry-After rather than using an unverified database state.

Liveness answers “Is the process responding?” Readiness answers “Should this instance receive normal application traffic?” Those two checks help a hosting system distinguish a dead process from one that is starting or waiting for the active instance to stop.

## 32.4 Backup and restore

A backup is a copy suitable for recovery; restore is the act of reconstructing data from that copy. The project contains a backup verification script that locates PostgreSQL tools, takes a dump and restores/checks a separate test database according to its implementation. This is different from the selected daycare export described in chapter 26.

The existence of the script is not proof of a scheduled operational backup, off-site retention or a recent successful production restore. A defense should show an actual dated test artifact if claiming recovery was demonstrated. The source database and generated restore target must be understood before executing administrative scripts.

## 32.5 Logs and maintenance

The backend uses request/application logging and stores workflow-specific evidence in database tables. Logs help diagnose startup, worker and provider failures. They should not contain passwords, reset codes or API secrets. Source fixes and old reviews can differ; the current email-code source should be inspected rather than repeating an already-corrected historical finding as an active defect.

Deployment maintenance includes applying the intended migrations, monitoring worker failures, reconciling uncertain payments, updating device registrations and reviewing storage growth. Base64 image data in PostgreSQL persists across a container restart but uses database space. A local APK not included in the deployed image requires a separately configured download location.

Sources: Dockerfile; ETHIODEPLOY.md; backend/scripts/start.cjs; start-production.cjs; setup-runtime-roles.cjs; verify-backup.cjs; backend/server.js; backend/src/config.

# 33. Testing, evidence and what a test result means

## 33.1 Different test layers

A unit test checks a small function or behavior with controlled inputs. An integration test checks cooperating components, such as a service saving and reading a real test database. A browser test exercises UI actions. A hardware test uses the actual sensor. A user-acceptance evaluation asks intended users to perform tasks and records their outcomes.

These layers answer different questions. A mocked serial stream can prove the parser rejects NO_MATCH, but it cannot measure an R307S sensor's false-match rate. A database receipt test can prove duplicate references are rejected, but it cannot prove a live bank/provider is reachable today. A translation-key test can prove matching dictionaries, but it cannot prove every translation is natural.

## 33.2 Tests present in this project

Backend test files cover authentication/security, tenant isolation, child safety, attendance/pickup, reports, health, communication, payments and receipts, subscription state, Plus features, email/push, realtime behavior, deployment and backup-related operations. Frontend tests cover auth/session behavior, serial handling, fingerprint presentation, language completeness, image processing and payment-session eligibility.

The appendix lists detected test declarations and source locations. Those declarations are not a fresh execution count: some tests create nested cases dynamically and file inventories can include supporting scripts. The observed frontend execution in the preceding assessment was 34 passing tests and a successful TypeScript check.

## 33.3 Meaningful negative cases

Negative tests ask whether a forbidden or invalid operation is rejected. Examples are a parent opening another family's report, a caregiver outside assignment attempting pickup, a duplicate checkout, stale photo confirmation, a reused receipt reference, a second invoice for the same period, a mismatched payment amount or a stale schedule preview.

Positive tests are also necessary: the rightful parent should receive the report, the authorized staff member should complete a valid release, and a valid payment should apply once. Passing only rejection tests does not establish that the successful workflow works.

## 33.4 Reproducible defense evidence

For each important requirement, record the source snapshot, test command, test name, result, timestamp and saved output. For a manual demonstration, record the steps, expected behavior, observed behavior and environment. Clearly label simulated external services. A table with every row marked Pass is not persuasive if its referenced test checks a different behavior.

The existing corrected report explicitly leaves user acceptance unverified. Do not invent participant counts, dates, feedback or outcomes. If the team performs a real evaluation later, preserve the actual tasks, roles, observations and resulting changes and update the submission evidence.

Sources: backend/scripts/*.test.cjs; frontend/scripts/*.test.cjs; reviews/verification; reviews/Ankelba_Documentation_Examiner_Review_2026-12-01.md; reviews/Ankelba_Documentation_CORRECTED_REVIEW.docx.

# 34. Important algorithms, explained with examples

## 34.1 The request decision sequence

Start with a request. Validate its format. Identify the current account. Check role and daycare. Load the target under the correct tenant context. Check the relationship and current state. Lock or compare versions when concurrent changes matter. Save related changes in the appropriate transaction. Return the result and trigger later refresh/delivery. This is the repeated structure behind many features, although each service has its own exact ordering.

Example: a parent cannot pay an invoice by supplying a child_id and amount alone. The service loads the owned target, derives the actual balance and creates a bound request. The number typed by a caller is not accepted as evidence that the debt exists.

## 34.2 Duplicate-request detection

The client sends a request key. The server derives a hash from the meaningful request content. Under a logical/database lock, it looks for an existing operation with the key. If none exists, it performs the operation. If an equivalent operation exists, it returns the original result. If the same key has different content, it rejects the conflict.

This appears in orders, guardian requests, announcements, schedule publication and financial workflows. Think of it as a receipt number for the request itself. It is useful when a user retries because the response was lost, but it is only reliable if the client reuses the same key for the same logical action.

## 34.3 Money in minor units

Floating-point numbers can produce small rounding surprises. Several financial services parse decimal money into integer minor units, such as 100.50 ETB becoming 10,050 cents. They compare or calculate using integers and format the result back into a decimal string. This helps exact-amount comparison and discounts behave predictably.

Not every arithmetic line in the repository uses the identical helper, so do not claim a universal money library exists. Explain the precise helpers in the billing, receipt and analytics services. Their purpose is to avoid accepting a mismatched transfer or generating an imprecise charge.

## 34.4 State transitions

A state transition changes a record only from an allowed old state to an allowed new state. An approved guardian can be revoked; a pending guardian can be approved or rejected. A placed order can be confirmed; a collected order cannot simply be moved back to placed. A verified receipt can need reconciliation before application.

These rules prevent impossible histories. A dropdown alone cannot enforce them because the form might be stale or bypassed. The server reads the actual current state inside the relevant operation and rejects a transition that no longer applies.

## 34.5 Schedule overlap

Two time ranges overlap when the first starts before the second ends and the first ends after the second starts. This detects conflicts without treating a shift ending exactly when another begins as an overlap. The scheduling service uses this idea for generated shifts, existing duties and approved leave.

It then hashes the preview inputs and relevant current records. Publishing recomputes the plan. If another duty appeared in the meantime, the earlier preview token no longer proves the proposed plan was reviewed in its current form.

## 34.6 Receipt evidence matching

Normalize the provider's reference and supported date/account representations. Compare the evidence to the frozen expected transaction. Reject incomplete, wrong-receiver, wrong-amount, wrong-currency or out-of-window proof according to the policy. Claim the canonical reference so the same transfer cannot be counted again. Apply the payment only if the target still matches.

An OCR result is an input to this process, not the final yes/no decision. Human review is a separate attested evidence path and must retain who reviewed, what was checked and why.

## 34.7 Circuit breaking for AI

A circuit breaker temporarily stops repeated calls to a failing dependency. The AI wrapper tracks failures and rate-limit/backoff conditions, caps in-flight requests and uses deadlines. While calls are blocked or unavailable, the service can return prepared guidance. It does not keep hammering a rejected key for every parent's question.

The failure state is shared within that provider instance; answers are not shared across families. A fallback response is marked as fallback, so a demonstration can explain why an answer appeared even when the model was unavailable.

# 35. Glossary for a first-time technical reader

| Term | Definition and Ankelba example |
| --- | --- |
| Account | A user's identity and stored permissions/profile in the application. A parent can have separate daycare accounts. |
| Actor | The person/account performing an operation, such as the administrator approving a guardian. |
| API | The agreed request interface between programs. The app calls the backend API. |
| API endpoint | A method/address combination for an operation, such as POST /api/reports. |
| Audit trail | Recorded evidence of who changed what, when and with what relevant metadata. |
| Authentication | Establishing identity through valid credentials/session. |
| Authorization | Deciding whether that identity may perform this action on this record. |
| Backend | Server-side code that checks rules, stores records and coordinates services. |
| Background worker | Code that processes queued/scheduled work outside the immediate screen action. |
| Bcrypt | A password-hashing algorithm used to compare passwords without storing ordinary plaintext passwords. |
| Cache | A temporary saved copy used for convenience or performance; it may become stale. |
| Callback/webhook | A request from another service notifying the application of an event. The current direct payment webhook is unavailable. |
| Client | The app/browser asking the server for a service. |
| Commit | Make a database transaction's changes permanent. |
| Concurrency | More than one operation happening during overlapping time. |
| Constraint | A database rule, such as a unique child/date/session report. |
| Context | Information carried with a request or screen, such as the verified daycare. |
| Controller | A backend layer that translates HTTP input/output around service calls. |
| Cookie | Browser-managed information sent with requests under cookie rules. |
| CORS | Browser rules and server headers controlling cross-origin API access; not a replacement for login. |
| CRUD | Create, Read, Update and Delete; the basic record operations. |
| CSV | A text table format used for spreadsheet export. |
| Database | Organized persistent storage; PostgreSQL is the project's database system. |
| Deadlock | Operations waiting on each other's locks so none can proceed; consistent lock ordering helps reduce it. |
| Deployment | Installing/running the built application in its intended hosting environment. |
| Environment variable | Runtime configuration supplied outside ordinary source code, such as a database connection or feature flag. |
| Enum | A fixed set of allowed values, such as midday/end_of_day. |
| Error boundary | A frontend component that catches rendering failures and shows recovery UI. |
| Expo | The React Native tooling/platform used for this application's mobile/web development. |
| Express | The Node.js web framework routing backend HTTP requests. |
| Feature flag | A configuration condition enabling/selecting behavior, such as a development-only auth preview. |
| Foreign key | A database relationship connecting one record to another. |
| Frontend | Screens and interaction code used by the parent, caregiver or administrator. |
| Hash | A derived one-way value used for comparison, change detection or credential protection. |
| HTTP | The request/response protocol used by the API. |
| Idempotency | Repeating the same logical request does not create another effect. |
| Index | A database structure that helps find rows efficiently. |
| Integration | Connection to an external system, such as email delivery or receipt verification. |
| JSON | Structured text carrying fields and lists between app and server. |
| JWT | A signed token format used by the active session path. |
| Lease | Temporary ownership of a job/operation, allowing recovery after an interrupted worker. |
| Legacy | An older implementation retained for compatibility or transition. |
| Middleware | Code that checks/processes a request before or around its feature handler. |
| Migration | An ordered script changing database structure or rules. |
| Multi-tenancy | Several organizations use the platform with separated data contexts. |
| Node.js | The JavaScript runtime executing the backend. |
| OCR | Reading text from an image; it does not independently prove the image's authenticity. |
| Outbox | Persisted pending delivery work, such as email messages. |
| Payload | The data carried by a request, response or event. |
| Polling | Repeated checks at intervals, such as a worker looking for queued jobs. |
| Primary key | The identifier of a table row. |
| Provisioning | Creating the resources/accounts needed to activate a reviewed daycare. |
| RBAC | Role-Based Access Control; role permissions combined with finer scope checks. |
| React context | A frontend mechanism for sharing state across components. |
| Reconciliation | Resolving mismatched/uncertain state against authoritative records, especially after payment or network interruptions. |
| RLS | Row-Level Security, database rules restricting row access. |
| Rollback | Undo uncommitted transaction changes after a failure. |
| Route | A configured request path or frontend navigation destination. |
| SaaS | Software as a Service: an ongoing hosted application used by customer organizations. |
| Schema | The structure of stored data or a validation definition for allowed input. |
| Session | The continuing authenticated state after login. |
| SMTP | The email delivery protocol used by the configured mail transport. |
| Snapshot | Data captured/prepared for a particular moment or view. |
| Soft deletion | Marking a record unavailable/deleted while retaining historical rows. |
| SQL | The language used to query and modify relational database data. |
| State machine | Defined states and allowed transitions for a workflow. |
| Tenant | One daycare organization using the shared platform. |
| Transaction | A group of database changes committed or rolled back together. |
| Trigger | Database code automatically run by a specified record change. |
| TypeScript | JavaScript with static types checked during development. |
| Validation | Checking that input has acceptable shape, values and required fields. |
| Version | A number/hash identifying the record state a user last loaded. |
| WebSocket | A persistent connection for live events such as chat and refresh hints. |
| Web Serial | Browser access to a permitted serial device such as the Arduino connection. |
| Workspace | The current account/daycare context and its permitted application surface. |

# 36. Preparing your defense presentation

## 36.1 Your core explanation

Practise this opening in your own words: “Ankelba connects daycare staff and parents through structured child records, attendance, reports, communication and controlled pickup. It supports multiple daycare organizations on one platform while keeping their records separated. We built the workflows, interfaces, access checks and record-handling logic, and integrated selected external services. Some integrations and real-world validation remain limited, and we identify those clearly.”

Then explain one complete daily workflow before listing extra modules. Examiners can understand the project faster when they first see how a child moves from registration to arrival, reporting and pickup. The additional store, billing, AI and platform modules should connect to specific objectives rather than appear as an unrelated feature collection.

## 36.2 Suggested presentation sequence

| Segment | What to show | What to explain |
| --- | --- | --- |
| Problem and users | One daycare communication/record problem | Why structured shared information is useful; actual evidence collected |
| System overview | Architecture and four roles | Frontend, backend, database and tenant boundaries |
| Setup | Administrator registers a family | Relationships, permitted fields and atomic save |
| Daily operation | Caregiver arrival and daily report | Assignment, attendance state and report session rule |
| Parent experience | Linked child's report, message and health/event view | Ownership, readability and notification behavior |
| Pickup | Approved adult, staff identity check and checkout | Current authorization, transaction and scanner trust limitation |
| Financial workflow | Invoice or shop order with receipt/cash status | Owed versus paid, verification, duplicate prevention and reconciliation |
| Platform | Package/access and operator view | Separate tenant operations from platform governance |
| Evidence and limits | Selected meaningful tests and known gaps | What was executed, simulated, inspected or not verified |

Allocate time according to your school's actual presentation limit. A practical rehearsal can use about fifteen minutes, but this is a suggested practice duration, not an official requirement. Each member should own a coherent segment and be able to explain the overall architecture.

## 36.3 How to narrate a demonstration

For registration: “The administrator enters the family details. The frontend checks the form, then sends it to the API. The backend checks the administrator, daycare and selected staff/group. The database transaction saves the related records together. If a required step fails, it rolls back so we do not leave a half-registered child.”

For a report: “The caregiver chooses the child and session. The server checks assignment. It saves the report header, meals and activities together. The parent sees it only through a linked-child relationship. Another report for the same child/date/session is rejected.”

For payment: “The application calculates the current balance and freezes expected receiving details. Receipt text extraction helps locate evidence; verification compares the evidence to the request. The reference cannot be counted twice. If the target changes, we keep a reconciliation state instead of incorrectly declaring the balance paid.”

## 36.4 When you do not know an answer

Explain the part you know and identify the boundary. For example: “The database enforces tenant scope and our service checks parent linkage. I would check the specific policy before claiming this query has an additional exception.” That is stronger than saying “It is completely secure” without understanding the mechanism.

For external components say what the team implemented and what the provider supplies. For unfinished work say “The source contains this path, but we have not demonstrated it on the physical device/live provider.” Do not turn an incomplete capability into a completed one to sound more confident.

## 36.5 A beginner's study order

- First pass: read chapter 0, roles and architecture. Explain frontend/backend/database without notes.
- Second pass: follow one family from registration through pickup. Draw the records and decisions.
- Third pass: study invoices, store orders and the two separate payment domains.
- Fourth pass: study notifications, background workers, concurrency and the security boundaries.
- Fifth pass: rehearse your segment with the actual build and answer the ten questions at the end aloud.

Keep a small list of precise limitations next to your demo plan: scanner evidence, direct gateway availability, provider-dependent delivery, actual test scope and missing user evaluation. Knowing these prevents inconsistent answers between team members.
