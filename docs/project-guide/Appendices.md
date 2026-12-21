# Appendix A. Feature coverage and source map

This coverage map accounts for every backend module directory in the inspected snapshot. Chapter numbers point to the plain-English explanations. A module directory can contain active, shared, older or preview code; the mounted routes and environment decide runtime reachability. It is not valid to infer a production feature solely from a filename.



| Module | Chapters | Responsibility |
| --- | --- | --- |
| account-recovery | 5 | Preview/recovery account security and recovery workflow helpers. |
| ai-guide | 17 | Question validation, safety redirection, provider calls, prepared guidance and private chat history. |
| analytics | 26 | Plus management reports, comparisons, stock and occupancy evidence, and CSV output. |
| attendance | 10 | Scoped child attendance history, lists and summary calculations. |
| audit | 31 | Audit writing and role/tenant-scoped retrieval. |
| auth | 5 | Mounted login, JWT state, logout, password changes, language and workspace switching. |
| auth-security | 5, 31 | Shared authentication security primitives and preview-session support. |
| billing-automation | 24, 28 | Reviewed recurring fees, previews, generation runs, reminders and delivery worker. |
| biometric | 11, 12 | Enrollment metadata, slot ownership, candidate lookup, revocation and unavailable standalone verification. |
| children | 8, 9 | Family registration, child/guardian relationships, assignments and atomic care-profile management. |
| communication | 15 | Direct messages, read state, oversight, audiences, announcements, meal plans and alerts. |
| dashboard | 26 | Operational dashboard aggregate queries. |
| daycare-auth | 5 | Restricted development/test authentication preview; not automatically the production login path. |
| daycare-payments | 21 | Parent payment requests, image extraction, evidence verification, review and reconciliation. |
| daycare-users | 7 | Separate daycare-user repository/service/controller implementation associated with the preview architecture. |
| email | 5, 28 | Email challenges, encrypted outbox, portal links, SMTP transport and delivery processing. |
| events | 16 | Calendar events, edits, cancellation and scoped retrieval. |
| finances | 20 | Care-fee invoices, cash receipts, parent bills, overview and due-notice worker. |
| groups | 7 | Classroom/group listing, creation, versioned edits and deletion checks. |
| health | 14 | Health/incident observations, scoped history and parent-notified status. |
| mfa-auth | 5 | OTP/MFA primitives in the alternative authentication design. |
| notifications | 27 | Aggregated inbox, user preferences, push device association and push processing. |
| payments | 19 | Explicitly unavailable direct gateway, conditional development demo and order payment lookup. |
| platform-auth | 5 | Alternative platform authentication/session operations; activation must be checked separately. |
| portal | 7, 10, 11 | Admin/staff snapshots, timed desk duties, attendance, transactional pickup and center settings. |
| realtime | 15, 28 | Authenticated WebSockets, PostgreSQL event bus and coarse resource invalidation. |
| reports | 13 | Daily report headers, meals, activities, photos, history and completion views. |
| saas | 6, 22, 23, 29 | Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support. |
| search | 26 | Bounded cross-entity search with role, tenant and feature filtering. |
| staff-scheduling | 25 | Templates, conflict preview, publication, availability, leave and substitution. |
| store | 18, 19 | Categories, products, stock, orders, cash settlement and recorded refunds. |
| users | 7, 30 | Mounted account directory, creation, edits, status and personal profile. |



## Small and easily missed features

| Capability | Where it is explained |
| --- | --- |
| Multi-daycare parent switch and password confirmation | 2.5, 5.1 |
| Atomic parent care profile and completion | 8.4 |
| Second-parent details versus separate account | 8.2 |
| Pickup contacts versus emergency contacts | 8.3, 9 |
| Registered photo revision at pickup | 11.3 |
| Existing sensor-template recovery and slot cleanup | 12.4–12.5 |
| Meal, activity and sleep photos | 13 |
| Message oversight and typing indicators | 15 |
| Meal-plan announcement versus consumption report | 15.5 |
| Personal event-reminder preference | 16.2 |
| AI session titles, history, consent and deletion | 17 |
| Product categories, availability and picture replacement | 18 |
| Zero-charge products and development demo | 18.5, 19.5 |
| Full cash return and stock disposition | 19.4 |
| Partial invoice settlement and parent receipts | 20 |
| Payment request cancellation and interrupted verification | 21 |
| Scheduled package changes and overdue restart | 22–23 |
| Automation preview expiry and roster hash | 24 |
| Leave approval conflict and substitution | 25 |
| Current-assignment analytics and history limits | 26 |
| Read markers, device expiry and notification preferences | 27 |
| SMTP configuration and worker coordination | 28 |
| Support messages, broadcast persistence and soft deletion | 29 |
| App download routes, image handling and wakeup retries | 3.4, 30, 32 |
| Export versus backup/restore | 26.6, 32.4 |



# Appendix B. API route declaration reference

This is an AST-derived inventory of static HTTP route declarations, not a claim that every declaration is active in every configuration. Paths in module rows are relative to their router mount. Array paths create aliases. Shared middleware and service checks may add authentication, tenant, role, state and feature restrictions not repeated on the route line. Use the feature chapters for those rules. A route whose handler deliberately returns an error is still listed because explaining unavailable/legacy behavior is part of understanding the system.



## Main application mounts

Read each module-local path together with its prefix below. Shared guards run before the feature router; they are listed alongside the mounted routers to make those boundaries visible.

| Prefix | Mounted router or guard | Line |
| --- | --- | --- |
| /api | Shared middleware/guard; inspect app.js at the listed line. | 42 |
| /api | limiter | 177 |
| /api/saas | saasRoutes | 234 |
| /api | saasRoutes | 235 |
| /api/portal, /api/children, /api/parent, /api/attendance, /api/reports, /api/health, /api/communication, /api/announcements, /api/messages, /api/contacts, /api/alerts, /api/ai, /api/biometric, /api/store, /api/events, /api/groups, /api/dashboard, /api/notifications, /api/search, /api/users, /api/audit, /api/finances, /api/plus, /api/billing-automation, /api/staff-scheduling, /api/daycare-payments | Shared middleware/guard; inspect app.js at the listed line. | 237 |
| /api/portal | require('./modules/portal/portal.routes') | 253 |
| /api/auth | authLimiter, authRoutes | 254 |
| /api/email | require('./modules/email/routes') | 255 |
| /api/users | usersRoutes | 256 |
| /api/children | childrenRoutes | 257 |
| /api/parent | parentRoutes | 258 |
| /api/attendance | attendanceRoutes | 259 |
| /api/reports | reportsRoutes | 260 |
| /api/health | healthRoutes | 261 |
| /api/communication | communicationRoutes | 262 |
| /api | communicationRoutes | 263 |
| /api/ai | aiGuideRoutes | 264 |
| /api/biometric | biometricRoutes | 265 |
| /api/store | storeRoutes | 266 |
| /api/payments | Shared middleware/guard; inspect app.js at the listed line. | 269 |
| /api/finances | financesRoutes | 278 |
| /api/daycare-payments | require('./modules/daycare-payments/routes') | 279 |
| /api/plus/analytics | require('./modules/analytics/plus-analytics.routes') | 280 |
| /api/billing-automation | require('./modules/billing-automation/routes') | 281 |
| /api/staff-scheduling | require('./modules/staff-scheduling/staff-scheduling.routes') | 282 |
| /api/events | eventsRoutes | 283 |
| /api/audit | auditRoutes | 284 |
| /api/groups | groupsRoutes | 285 |
| /api/dashboard | dashboardRoutes | 286 |
| /api/notifications | notificationsRoutes | 287 |
| /api/search | searchRoutes | 288 |



The SaaS router is mounted at both /api/saas and /api, and includes subscription payment routes. Communication routes have /api/communication and /api aliases. The daycare-auth/platform-auth preview may be delegated through authentication controllers; inspect the selection logic before treating its declarations as direct public paths. /health and /healthz are liveness aliases; /readyz is readiness.

## backend/src/app.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /readyz | Inline handler; see source line | 41 |
| GET | /health | Inline handler; see source line | 205 |
| GET | /healthz | Inline handler; see source line | 205 |
| GET | / | Inline handler; see source line | 209 |
| GET | /favicon.ico | Inline handler; see source line | 228 |



## backend/src/middleware/frontend.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /app-release.json | Inline handler; see source line | 39 |
| GET | /download/apk | Inline handler; see source line | 56 |
| GET | * | Inline handler; see source line | 84 |



## backend/src/modules/ai-guide/ai-guide.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| POST | /guide | getGuidance; explicit roles: parent | 15 |
| GET | /history | getHistory; explicit roles: parent | 16 |
| GET | /sessions | listSessions; explicit roles: parent | 17 |
| POST | /sessions | createSession; explicit roles: parent | 18 |
| DELETE | /sessions/:id | deleteSession; explicit roles: parent | 19 |



## backend/src/modules/analytics/plus-analytics.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | / | report | 10 |
| GET | /export.csv | report | 11 |



## backend/src/modules/attendance/attendance.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | / | listAttendance; explicit roles: admin | 14 |
| GET | /summary | getAttendanceSummary; explicit roles: admin, caregiver, parent | 15 |
| GET | /child/:id | getChildAttendance; explicit roles: admin, caregiver, parent | 16 |
| POST | / | recordAttendance; explicit roles: admin, caregiver | 17 |



## backend/src/modules/audit/audit.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | / | listAuditLogs; explicit roles: admin | 10 |



## backend/src/modules/auth/auth.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| POST | /login | login | 15 |
| POST | /switch-daycare | switchDaycare | 18 |
| POST | /register | register | 21 |
| POST | /logout | logout | 24 |
| GET | /me | me | 27 |
| POST | /forgot-password | forgotPassword | 30 |
| POST | /reset-password | resetPassword | 33 |
| PATCH | /change-password | changePassword | 36 |
| PATCH | /language | updateLanguage | 39 |



## backend/src/modules/billing-automation/routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /settings | settings; explicit roles: admin | 12 |
| POST | /preview | preview; explicit roles: admin | 17 |
| PUT | /settings | save; explicit roles: admin | 18 |
| GET | /history | Inline handler; see source line; explicit roles: admin | 19 |
| POST | /run | settings, generate, enqueue; explicit roles: admin | 29 |
| GET | /my-reminders | parentReminders; explicit roles: parent | 38 |
| GET | /my-reminders/preferences | parentPreferences; explicit roles: parent | 39 |
| PATCH | /my-reminders/preferences | emailPreference; explicit roles: parent | 40 |
| PATCH | /my-reminders/:id/read | readReminder; explicit roles: parent | 41 |



## backend/src/modules/biometric/biometric.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /slots | getSlots; explicit roles: admin | 15 |
| POST | /identify | identify; explicit roles: admin, caregiver | 16 |
| POST | /device-enroll | enroll; explicit roles: admin | 17 |
| POST | /enroll | enroll; explicit roles: admin | 19 |
| POST | /verify | verify; explicit roles: admin, caregiver | 20 |
| GET | /guardian/:id | getGuardianBiometric; explicit roles: admin | 21 |
| DELETE | /guardian/:id | revokeGuardianBiometric; explicit roles: admin | 22 |
| POST | /guardian/:id/revoke | revokeGuardianBiometric; explicit roles: admin | 23 |



## backend/src/modules/children/children.parent.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /children/:id/care-profile | get | 15 |
| PATCH | /children/:id/care-profile | save | 16 |
| GET | /children | listMyChildren | 19 |
| GET | /children/:id | getMyChild | 22 |
| PUT | /children/:id/profile | Inline handler; see source line | 26 |
| PUT | /children/:id/care | Inline handler; see source line | 27 |
| PUT | /children/:id/emergency-contacts | Inline handler; see source line | 28 |
| PATCH | /profile-complete | Inline handler; see source line | 29 |



## backend/src/modules/children/children.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | / | listChildren; explicit roles: admin, caregiver | 19 |
| POST | / | createChild; explicit roles: admin | 20 |
| POST | /enroll-family | enrollFamily; explicit roles: admin | 21 |
| POST | /assign-caregiver | assignCaregiver; explicit roles: admin | 22 |
| GET | /:id | getChild; explicit roles: admin, caregiver, parent | 23 |
| PATCH | /:id | updateChild; explicit roles: admin | 24 |
| POST | /:id/guardians | addGuardian; explicit roles: admin | 25 |
| GET | /:id/guardians | getGuardians; explicit roles: admin, parent | 26 |
| DELETE | /:id/guardians/:gid | removeGuardian; explicit roles: admin | 27 |
| GET | /:id/pickup-guardians | Inline handler; see source line; explicit roles: admin,parent | 28 |
| POST | /:id/pickup-guardians | Inline handler; see source line; explicit roles: admin,parent | 29 |
| PATCH | /:id/pickup-guardians/:requestId | Inline handler; see source line; explicit roles: admin | 30 |
| POST | /:id/contacts | addContact; explicit roles: admin | 33 |
| PATCH | /contacts/:cid | updateContact; explicit roles: admin | 34 |
| DELETE | /contacts/:cid | deleteContact; explicit roles: admin | 35 |
| POST | /:id/instructions | addInstruction; explicit roles: admin | 38 |
| PATCH | /instructions/:iid | updateInstruction; explicit roles: admin | 39 |
| DELETE | /instructions/:iid | deleteInstruction; explicit roles: admin | 40 |



## backend/src/modules/communication/communication.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /announcements/meal-plan | listMealPlans | 19 |
| GET | /announcements | listAnnouncements | 20 |
| GET | /announcements/:id | Inline handler; see source line | 21 |
| POST | /announcements | createAnnouncement; explicit roles: admin | 32 |
| GET | /messages/oversight | Inline handler; see source line; explicit roles: admin | 35 |
| GET | /messages | listMessages | 39 |
| POST | /messages | sendMessage | 40 |
| PATCH | /messages/:id/read | markMessageRead | 41 |
| GET | /contacts | listContacts | 42 |
| GET | /alerts | listAlerts | 46 |
| POST | /alerts | createAlert; explicit roles: admin | 47 |



## backend/src/modules/dashboard/dashboard.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | / | getStats; explicit roles: admin | 12 |



## backend/src/modules/daycare-auth/index.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| POST | /login | Inline handler; see source line | 39 |
| GET | /me | Inline handler; see source line | 40 |
| POST | /logout | Inline handler; see source line | 41 |
| POST | /register | Inline handler; see source line | 42 |
| POST | /mfa/setup | Inline handler; see source line | 54 |
| POST | /mfa/verify | Inline handler; see source line | 55 |
| PATCH | /language | Inline handler; see source line | 57 |
| PATCH | /change-password | Inline handler; see source line | 70 |
| POST | /change-password | Inline handler; see source line | 71 |



## backend/src/modules/daycare-payments/routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /settings | settings; explicit roles: admin | 10 |
| PUT | /settings | saveSettings; explicit roles: admin | 11 |
| GET | /receiving-accounts | receivingAccounts | 12 |
| GET | /requests | list | 13 |
| POST | /requests | create; explicit roles: parent | 14 |
| GET | /requests/:id | get | 15 |
| POST | /requests/:id/cancel | cancel; explicit roles: parent | 16 |
| POST | /requests/:id/verify | verify; explicit roles: parent | 17 |
| POST | /requests/:id/review | review; explicit roles: admin | 18 |
| POST | /requests/:id/resolve | resolve; explicit roles: admin | 19 |



## backend/src/modules/daycare-users/index.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /profile/me | Inline handler; see source line | 21 |
| PATCH | /profile/me | Inline handler; see source line | 22 |
| GET | / | Inline handler; see source line | 23 |
| POST | / | Inline handler; see source line | 24 |
| GET | /:id | Inline handler; see source line | 25 |
| PATCH | /:id | Inline handler; see source line | 26 |
| PATCH | /:id/status | Inline handler; see source line | 27 |



## backend/src/modules/email/routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /status | Inline handler; see source line | 12 |
| POST | /request-code | request | 18 |
| POST | /confirm-code | confirm | 20 |



## backend/src/modules/events/events.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | / | listEvents | 18 |
| POST | / | createEvent; explicit roles: "admin" | 19 |
| PATCH | /:id | updateEvent; explicit roles: "admin" | 26 |
| DELETE | /:id | cancelEvent; explicit roles: "admin" | 33 |



## backend/src/modules/finances/finances.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /overview | getOverview; explicit roles: admin | 26 |
| GET | /invoices | listInvoices; explicit roles: admin | 34 |
| GET | /invoices/:id | getInvoice; explicit roles: admin | 42 |
| POST | /invoices | createInvoice; explicit roles: admin | 50 |
| POST | /invoices/generate-monthly | generateMonthlyInvoices; explicit roles: admin | 59 |
| POST | /invoices/:id/payments | recordPayment; explicit roles: admin | 68 |
| GET | /parent/my-bills | getParentBills; explicit roles: parent | 77 |



## backend/src/modules/groups/groups.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | / | listGroups | 12 |
| POST | / | createGroup; explicit roles: admin | 13 |
| PATCH | /:id | updateGroup; explicit roles: admin | 14 |
| DELETE | /:id | deleteGroup; explicit roles: admin | 15 |



## backend/src/modules/health/health.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /child/:id | getChildHealth; explicit roles: admin, caregiver, parent | 14 |
| POST | / | createRecord; explicit roles: admin, caregiver | 15 |
| PATCH | /:id/notify | markNotified; explicit roles: admin, caregiver | 16 |



## backend/src/modules/notifications/notifications.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | / | getNotifications | 11 |
| GET | /preferences | Inline handler; see source line | 12 |
| PATCH | /preferences | Inline handler; see source line | 13 |
| POST | /devices | Inline handler; see source line | 14 |
| DELETE | /devices | Inline handler; see source line | 15 |



## backend/src/modules/payments/payments.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /capabilities | Inline handler; see source line; explicit roles: parent | 18 |
| POST | /demo | Inline handler; see source line; explicit roles: parent | 19 |
| POST | /initiate | initiatePayment; explicit roles: parent | 23 |
| POST | /webhook | handleWebhook | 25 |
| GET | /order/:id | getPaymentByOrder; explicit roles: admin, parent | 26 |



## backend/src/modules/platform-auth/index.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| POST | /login | login | 42 |
| POST | /mfa/setup | setup | 48 |
| POST | /mfa/verify | verify | 54 |
| GET | /me | Inline handler; see source line | 69 |
| POST | /logout | logout | 71 |
| POST | /register | Inline handler; see source line | 81 |



## backend/src/modules/portal/portal.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /snapshot | Inline handler; see source line; explicit roles: admin | 13 |
| GET | /workspace | Inline handler; see source line; explicit roles: admin,caregiver | 14 |
| POST | /assignments | saveDuty; explicit roles: admin | 15 |
| PATCH | /assignments/:id/revoke | revokeDuty; explicit roles: admin | 16 |
| POST | /attendance | recordAttendance; explicit roles: admin,caregiver | 17 |
| POST | /checkout | checkout; explicit roles: admin,caregiver | 18 |
| PATCH | /settings | updateSettings; explicit roles: admin | 19 |
| POST | /renew-plan | renewPlan; explicit roles: admin | 20 |



## backend/src/modules/reports/reports.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /daily | listReports; explicit roles: admin | 14 |
| GET | /daily/child/:id | getChildReports; explicit roles: admin, caregiver, parent | 15 |
| POST | /daily | createReport; explicit roles: caregiver, admin | 16 |
| GET | /daily/:id | getReport; explicit roles: admin, caregiver, parent | 17 |



## backend/src/modules/saas/saas.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| DELETE | /super-admin/daycares/:id | deleteDaycare | 33 |
| GET | /packages | catalog | 34 |
| GET | /features | Inline handler; see source line; explicit roles: admin, caregiver, parent | 35 |
| POST | /application-status | applicationStatus | 36 |
| GET | /super-admin/packages | catalog | 37 |
| PATCH | /super-admin/packages/:code | updatePackage | 38 |
| GET | /super-admin/daycares/:id/subscription | summary | 39 |
| POST | /super-admin/daycares/:id/subscription | action | 40 |
| GET | /subscription | summary | 41 |
| POST | /subscription/cancel | cancelSubscription | 42 |
| POST | /subscription/resume | resumeSubscription | 43 |
| GET | /subscription/export-data | exportDaycareData | 44 |
| POST | /register-daycare | registerDaycare | 47 |
| POST | /applications | registerDaycare | 47 |
| POST | /support-messages | submitSupportMessage | 48 |
| POST | /contact-admin | submitSupportMessage | 48 |
| GET | /super-admin/applications | listApplications; explicit roles: super_admin | 51 |
| GET | /super-admin/applications/:id | getApplication; explicit roles: super_admin | 58 |
| PATCH | /super-admin/applications/:id/approve | approveApplication; explicit roles: super_admin | 65 |
| PATCH | /super-admin/applications/:id/reject | rejectApplication; explicit roles: super_admin | 72 |
| DELETE | /super-admin/applications/:id | purgeApplication; explicit roles: super_admin | 79 |
| GET | /super-admin/stats | getStats; explicit roles: super_admin | 87 |
| GET | /super-admin/revenue | getRevenue; explicit roles: super_admin | 94 |
| GET | /super-admin/daycares | listDaycares; explicit roles: super_admin | 101 |
| GET | /super-admin/daycares/:id | getDaycare; explicit roles: super_admin | 108 |
| PATCH | /super-admin/daycares/:id/approve | approveDaycare; explicit roles: super_admin | 115 |
| PATCH | /super-admin/daycares/:id/reject | rejectDaycare; explicit roles: super_admin | 122 |
| PATCH | /super-admin/daycares/:id/suspend | suspendDaycare; explicit roles: super_admin | 129 |
| PATCH | /super-admin/daycares/:id/activate | activateDaycare; explicit roles: super_admin | 136 |
| PATCH | /super-admin/daycares/:id/plan | Inline handler; see source line; explicit roles: super_admin | 143 |
| GET | /super-admin/users | listUsers; explicit roles: super_admin | 150 |
| GET | /super-admin/audit-logs | listAuditLogs; explicit roles: super_admin | 157 |
| GET | /super-admin/system-health | getSystemHealth; explicit roles: super_admin | 164 |
| GET | /broadcast | getBroadcast | 171 |
| POST | /super-admin/broadcast | setBroadcast; explicit roles: super_admin | 173 |
| GET | /super-admin/support-messages | listSupportMessages; explicit roles: super_admin | 180 |
| PATCH | /super-admin/support-messages/:id | updateSupportMessage; explicit roles: super_admin | 187 |



## backend/src/modules/saas/subscription-payments.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /payment-settings | publicSettings | 18 |
| POST | /payment-intents | create | 19 |
| POST | /payment-intents/:id/status | status | 20 |
| POST | /payment-intents/:id/cancel | cancel | 21 |
| POST | /payment-intents/:id/verify | verify | 22 |
| POST | /payment-intents/:id/ocr | status | 23 |
| POST | /subscription/payment-intents | createRenewal; explicit roles: admin | 28 |
| POST | /subscription/payment-intents/:id/resume | resumeRenewal; explicit roles: admin | 29 |
| POST | /subscription/payment-intents/:id/apply | status, applyVerifiedRenewal; explicit roles: admin | 31 |
| GET | /super-admin/payment-intents | list; explicit roles: super_admin | 36 |
| GET | /super-admin/subscription-payment-settings | getSettings; explicit roles: super_admin | 37 |
| PATCH | /super-admin/subscription-payment-settings | updateSettings; explicit roles: super_admin | 38 |
| POST | /super-admin/payment-intents/:id/resolve | resolve; explicit roles: super_admin | 40 |
| POST | /super-admin/payment-intents/:id/review | review; explicit roles: super_admin | 42 |
| POST | /super-admin/daycares/:id/renewal-restart | authorizeRenewalRestart; explicit roles: super_admin | 44 |
| POST | /super-admin/payment-intents/:id/apply | Inline handler; see source line; explicit roles: super_admin | 46 |
| POST | /super-admin/payment-intents/:id/recover | recover; explicit roles: super_admin | 55 |



## backend/src/modules/search/search.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | / | search | 10 |



## backend/src/modules/staff-scheduling/staff-scheduling.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | / | overview | 11 |
| POST | /templates | createTemplate; explicit roles: admin | 12 |
| PATCH | /templates/:id | setTemplateEnabled; explicit roles: admin | 13 |
| POST | /preview | preview; explicit roles: admin | 14 |
| POST | /publish | publish; explicit roles: admin | 15 |
| PUT | /availability | saveAvailability | 16 |
| POST | /leave | requestLeave | 17 |
| POST | /leave/:id/review | reviewLeave; explicit roles: admin | 18 |
| POST | /assignments/:id/substitute | substitute; explicit roles: admin | 19 |



## backend/src/modules/store/store.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /categories | listCategories | 23 |
| POST | /categories | createCategory; explicit roles: admin | 24 |
| PATCH | /categories/:id | updateCategory; explicit roles: admin | 25 |
| DELETE | /categories/:id | deleteCategory; explicit roles: admin | 26 |
| GET | /products | listProducts | 28 |
| POST | /products | createProduct; explicit roles: admin | 29 |
| PATCH | /products/:id | updateProduct; explicit roles: admin | 30 |
| GET | /orders | listAllOrders; explicit roles: admin | 32 |
| GET | /orders/my | listMyOrders; explicit roles: parent | 33 |
| POST | /orders | placeOrder; explicit roles: parent | 34 |
| PATCH | /orders/:id/status | updateOrderStatus; explicit roles: admin | 35 |
| POST | /orders/:id/refund | Inline handler; see source line; explicit roles: admin | 36 |



## backend/src/modules/users/users.routes.js

| Method | Router-local path | Handler / explicit role hint | Line |
| --- | --- | --- | --- |
| GET | /profile/me | getMyProfile | 15 |
| PATCH | /profile/me | updateMyProfile | 16 |
| GET | / | listUsers | 20 |
| POST | / | createUser | 21 |
| GET | /:id | getUser | 22 |
| PATCH | /:id | updateUser | 23 |
| PATCH | /:id/status | updateStatus | 24 |



# Appendix C. Database migration and schema declaration map

This appendix lists every migration file and its statically detected table/column declarations. A migration is a change history, not the final schema by itself. Declarations may occur in up or down functions, and raw SQL can create additional objects. Repeated names reflect later alterations. This guide does not infer the applied live database schema from filenames. Inspect the migration bodies or the target database for exact current constraints, indexes, RLS policies and SQL functions.



## 001_lookup_tables.js

Change topic: lookup tables. Source: backend/src/db/migrations/001_lookup_tables.js.

Table declarations: roles (createTable, line 14); product_categories (createTable, line 22); groups (createTable, line 29).

Column/type declarations: id (specificType), name (string), id (increments), description (text).



## 002_core_identity.js

Change topic: core identity. Source: backend/src/db/migrations/002_core_identity.js.

Table declarations: users (createTable, line 14); children (createTable, line 30); emergency_contacts (createTable, line 47); care_instructions (createTable, line 58); guardian_links (createTable, line 70).

Column/type declarations: id (increments), name (string), email (string), password_hash (string), role_id (specificType), status (string), created_at (timestamp), updated_at (timestamp), full_name (string), dob (date), gender (string), photo_url (text), group_id (integer), caregiver_id (integer), enrollment_status (string), child_id (integer), relationship (string), phone (string), category (string), instruction_text (text), user_id (integer), pickup_authorized (boolean), created_by (integer).



## 003_attendance.js

Change topic: attendance. Source: backend/src/db/migrations/003_attendance.js.

Table declarations: attendance (createTable, line 17).

Column/type declarations: id (increments), child_id (integer), recorded_by (integer), event_type (string), event_time (timestamp), notes (text), created_at (timestamp).



## 004_reporting.js

Change topic: reporting. Source: backend/src/db/migrations/004_reporting.js.

Table declarations: daily_reports (createTable, line 15); report_meals (createTable, line 35); report_activities (createTable, line 49); health_records (createTable, line 63).

Column/type declarations: id (increments), child_id (integer), caregiver_id (integer), report_date (date), sleep_duration_min (integer), sleep_notes (text), mood (string), behavior_notes (text), general_observations (text), submitted_at (timestamp), report_id (integer), meal_type (string), description (text), portion (string), activity_type (string), location (string), recorded_by (integer), record_type (string), severity (string), parent_notified (boolean), recorded_at (timestamp).



## 005_communication.js

Change topic: communication. Source: backend/src/db/migrations/005_communication.js.

Table declarations: announcements (createTable, line 14); messages (createTable, line 33); alerts (createTable, line 45).

Column/type declarations: id (increments), author_id (integer), title (string), body (text), announcement_type (string), audience (string), target_group_id (integer), expires_at (timestamp), created_at (timestamp), sender_id (integer), recipient_id (integer), subject (string), read_at (timestamp), urgency (string), recipient_scope (string), target_user_id (integer).



## 006_events.js

Change topic: events. Source: backend/src/db/migrations/006_events.js.

Table declarations: events (createTable, line 11).

Column/type declarations: id (increments), created_by (integer), title (string), event_date (date), event_time (time), description (text), event_type (string), cancelled (boolean), updated_at (timestamp).



## 007_biometric.js

Change topic: biometric. Source: backend/src/db/migrations/007_biometric.js.

Table declarations: biometric_references (createTable, line 16); guardian_verification_events (createTable, line 30).

Column/type declarations: id (increments), guardian_link_id (integer), user_id (integer), reference_data (text), enrolled_by (integer), enrolled_at (timestamp), active (boolean), child_id (integer), guardian_user_id (integer), verified_by (integer), result (string), method (string), verified_at (timestamp).



## 008_ecommerce.js

Change topic: ecommerce. Source: backend/src/db/migrations/008_ecommerce.js.

Table declarations: products (createTable, line 13); orders (createTable, line 30); order_items (createTable, line 48); payments (createTable, line 62).

Column/type declarations: id (increments), name (string), description (text), price (decimal), category_id (integer), stock_qty (integer), available (boolean), created_by (integer), updated_at (timestamp), parent_id (integer), total (decimal), order_status (string), payment_status (string), created_at (timestamp), order_id (integer), product_id (integer), quantity (integer), unit_price (decimal), method (string), gateway_ref (text), status (string), verified_at (timestamp).



## 009_audit.js

Change topic: audit. Source: backend/src/db/migrations/009_audit.js.

Table declarations: audit_logs (createTable, line 16).

Column/type declarations: id (increments), actor_id (integer), action (string), target_table (string), target_id (integer), metadata (jsonb), created_at (timestamp).



## 010_indexes.js

Change topic: indexes. Source: backend/src/db/migrations/010_indexes.js.

SQL function/trigger/policy/index names: idx_users_role_id, idx_users_status, idx_users_role_status, idx_children_group_id, idx_children_caregiver_id, idx_children_enrollment, idx_children_caregiver_enr, idx_gl_user_id, idx_gl_child_id, idx_gl_pickup_auth, idx_ci_child_id, idx_ci_allergy, idx_att_child_id, idx_att_event_time, idx_att_child_date, idx_att_date_type, idx_dr_caregiver_id, idx_dr_report_date, idx_dr_date_caregiver, idx_rm_report_id, idx_rm_meal_type, idx_ra_report_id, idx_ra_type, idx_hr_child_id, idx_hr_recorded_at, idx_hr_child_date, idx_hr_unnotified, idx_msg_recipient, idx_msg_sender, idx_msg_unread, idx_ann_created_at, idx_ann_expires_at, idx_ann_type, idx_ord_parent_id, idx_ord_order_status, idx_ord_created_at, idx_ord_parent_status, idx_oi_order_id, idx_oi_product_id, idx_prod_category, idx_prod_available, idx_evt_date, idx_evt_active_future, idx_aud_actor_id, idx_aud_created_at, idx_aud_target, idx_aud_metadata_gin, idx_gve_child_id, idx_gve_verified_at, idx_gve_child_date.



## 011_password_reset.js

Change topic: password reset. Source: backend/src/db/migrations/011_password_reset.js.

Table declarations: password_reset_tokens (createTable, line 11).

Column/type declarations: id (increments), user_id (integer), token_hash (string), expires_at (timestamp), used (boolean), created_at (timestamp).

SQL function/trigger/policy/index names: idx_prt_user, idx_prt_token.



## 012_front_desk.js

Change topic: front desk. Source: backend/src/db/migrations/012_front_desk.js.

Table declarations: front_desk_assignments (createTable, line 2); guardian_verification_events (alterTable, line 11); guardian_verification_events (alterTable, line 13).

Column/type declarations: id (increments), staff_id (integer), group_id (integer), starts_at (timestamp), ends_at (timestamp), can_attendance (boolean), can_pickup (boolean), status (string), assigned_by (integer), created_at (timestamp), revoked_at (timestamp), attendance_id (integer), manual_reason (text).



## 012a_profile_complete_prerequisite.js

Change topic: profile complete prerequisite. Source: backend/src/db/migrations/012a_profile_complete_prerequisite.js.

Table declarations: users (alterTable, line 19).

Column/type declarations: profile_complete (boolean).



## 013_multi_tenant_saas.js

Change topic: multi tenant saas. Source: backend/src/db/migrations/013_multi_tenant_saas.js.

Table declarations: daycares (createTable, line 21).

Column/type declarations: id (increments), name (string), slug (string), contact_email (string), contact_phone (string), address (text), license_number (string), status (string), subscription_plan (string), trial_ends_at (timestamp), max_children (integer), created_at (timestamp), updated_at (timestamp), daycare_id (integer).



## 014_tenant_account_foundation.js

Change topic: tenant account foundation. Source: backend/src/db/migrations/014_tenant_account_foundation.js.

SQL function/trigger/policy/index names: users_daycare_normalized_email_unique, daycares_login_code_unique.



## 015_authentication_storage.js

Change topic: authentication storage. Source: backend/src/db/migrations/015_authentication_storage.js.

Additional CREATE TABLE names detected in SQL: platform_accounts, mfa_factors, mfa_recovery_codes, auth_sessions, auth_challenges, platform_password_reset_tokens.

SQL function/trigger/policy/index names: platform_accounts_normalized_email_unique, mfa_factors_confirmed_user_unique, mfa_factors_confirmed_platform_unique, mfa_recovery_codes_factor_idx, auth_sessions_user_idx, auth_sessions_platform_idx, auth_sessions_expiry_idx, auth_challenges_user_idx, auth_challenges_platform_idx, auth_challenges_expiry_idx, platform_reset_tokens_account_idx.



## 016_invitation_audit_storage.js

Change topic: invitation audit storage. Source: backend/src/db/migrations/016_invitation_audit_storage.js.

Additional CREATE TABLE names detected in SQL: account_invitations, platform_audit_events.

SQL function/trigger/policy/index names: account_invitations_pending_unique, account_invitations_inviter_idx, account_invitations_platform_inviter_idx, platform_audit_events_tenant_time_idx, platform_audit_events_actor_time_idx, platform_audit_events_action_time_idx.



## 017_authentication_security_workflows.js

Change topic: authentication security workflows. Source: backend/src/db/migrations/017_authentication_security_workflows.js.

Additional CREATE TABLE names detected in SQL: daycare_password_reset_tokens, auth_mail_outbox, auth_attempt_buckets.

SQL function/trigger/policy/index names: daycare_reset_account_idx, auth_mail_created_idx, auth_mail_user_idx, auth_mail_platform_idx, auth_attempt_window_idx.



## 018_profile_security_revisions.js

Change topic: profile security revisions. Source: backend/src/db/migrations/018_profile_security_revisions.js.

SQL function/trigger/policy/index names: refresh_user_security_revision, user_security_revision, refresh_daycare_security_revision, daycare_security_revision.



## 019_tenant_relationship_integrity.js

Change topic: tenant relationship integrity. Source: backend/src/db/migrations/019_tenant_relationship_integrity.js.

SQL function/trigger/policy/index names: ti_.



## 020_tenant_product_categories.js

Change topic: tenant product categories. Source: backend/src/db/migrations/020_tenant_product_categories.js.

SQL function/trigger/policy/index names: categories_global_name, categories_tenant_name, check_product_category_tenant, product_category_tenant, immutable_category_owner, category_owner.



## 021_runtime_rls.js

Change topic: runtime rls. Source: backend/src/db/migrations/021_runtime_rls.js.

SQL function/trigger/policy/index names: tenant_scope, category_read, category_insert, category_update, category_delete, control_identity, control_daycares, control_audit_read, control_audit_insert, platform_child_counts.



## 022_group_lead_caregiver.js

Change topic: group lead caregiver. Source: backend/src/db/migrations/022_group_lead_caregiver.js.

Table declarations: groups (alterTable, line 6); groups (alterTable, line 15).

Column/type declarations: lead_caregiver_id (integer).



## 023_runtime_profile_fields.js

Change topic: runtime profile fields. Source: backend/src/db/migrations/023_runtime_profile_fields.js.

This migration uses SQL, data updates or dynamic declarations. Read its up/down logic for the affected objects; absence of a static table list is not absence of behavior.



## 024_runtime_privilege_boundaries.js

Change topic: runtime privilege boundaries. Source: backend/src/db/migrations/024_runtime_privilege_boundaries.js.

SQL function/trigger/policy/index names: auth_control, auth_tenant.



## 025_flow_reliability.js

Change topic: flow reliability. Source: backend/src/db/migrations/025_flow_reliability.js.

SQL function/trigger/policy/index names: bump_edit_version, edit_version, order_retry_identity.



## 026_order_edit_versions.js

Change topic: order edit versions. Source: backend/src/db/migrations/026_order_edit_versions.js.

SQL function/trigger/policy/index names: edit_version.



## 027_pickup_guardian_requests.js

Change topic: pickup guardian requests. Source: backend/src/db/migrations/027_pickup_guardian_requests.js.

Table declarations: pickup_guardians (createTable, line 5).

Column/type declarations: id (increments), daycare_id (integer), child_id (integer), requested_by (integer), name (string), relationship (string), phone (string), email (string), status (string), request_key (string), request_hash (string), reviewed_by (integer), review_note (text), reviewed_at (timestamp), created_at (timestamp), version (integer).

SQL function/trigger/policy/index names: pickup_guardian_open_contact, tenant_scope, edit_version.



## 028_demo_payment_methods.js

Change topic: demo payment methods. Source: backend/src/db/migrations/028_demo_payment_methods.js.

This migration uses SQL, data updates or dynamic declarations. Read its up/down logic for the affected objects; absence of a static table list is not absence of behavior.



## 029_requested_daycare_plan.js

Change topic: requested daycare plan. Source: backend/src/db/migrations/029_requested_daycare_plan.js.

Table declarations: daycares (alterTable, line 4).

Column/type declarations: requested_plan (string).



## 030_announcement_request_keys.js

Change topic: announcement request keys. Source: backend/src/db/migrations/030_announcement_request_keys.js.

Table declarations: announcements (alterTable, line 4).

Column/type declarations: request_key (string), request_hash (string).



## 031_enrollment_quota.js

Change topic: enrollment quota. Source: backend/src/db/migrations/031_enrollment_quota.js.

SQL function/trigger/policy/index names: enforce_active_child_quota, active_child_quota.



## 032_platform_active_child_census.js

Change topic: platform active child census. Source: backend/src/db/migrations/032_platform_active_child_census.js.

SQL function/trigger/policy/index names: platform_child_census.



## 033_child_and_classroom_edit_versions.js

Change topic: child and classroom edit versions. Source: backend/src/db/migrations/033_child_and_classroom_edit_versions.js.

SQL function/trigger/policy/index names: edit_version.



## 034_practical_subscriptions.js

Change topic: practical subscriptions. Source: backend/src/db/migrations/034_practical_subscriptions.js.

Table declarations: subscription_packages (createTable, line 4); daycares (alterTable, line 24); subscription_events (createTable, line 33).

Column/type declarations: code (string), name (string), description (string), max_children (integer), trial_days (integer), monthly_price (decimal), annual_price (decimal), available (boolean), version (integer), updated_at (timestamp), billing_cycle (string), subscription_status (string), subscription_terms (jsonb), subscription_ends_at (timestamp), id (bigIncrements), daycare_id (integer), actor_id (integer), action (string), reason (text), details (jsonb), request_key (string), created_at (timestamp).

SQL function/trigger/policy/index names: edit_version, subscription_control, subscription_tenant.



## 035_tenant_evidence_integrity.js

Change topic: tenant evidence integrity. Source: backend/src/db/migrations/035_tenant_evidence_integrity.js.

SQL function/trigger/policy/index names: ti_, ti_audit_actor, control_audit_read, control_audit_insert.



## 036_daycare_applications_staging.js

Change topic: daycare applications staging. Source: backend/src/db/migrations/036_daycare_applications_staging.js.

Table declarations: daycare_applications (createTable, line 10).

Column/type declarations: id (increments), daycare_name (string), city_subcity (string), contact_email (string), contact_phone (string), license_number (string), admin_name (string), admin_email (string), admin_phone (string), password_hash (string), requested_plan (string), status (string), rejection_reason (text), created_daycare_id (integer), reviewed_by (integer), reviewed_at (timestamp).



## 037_allow_daycare_applications_audit.js

Change topic: allow daycare applications audit. Source: backend/src/db/migrations/037_allow_daycare_applications_audit.js.

SQL function/trigger/policy/index names: public.ti_audit_actor.



## 038_child_care_fees_and_invoices.js

Change topic: child care fees and invoices. Source: backend/src/db/migrations/038_child_care_fees_and_invoices.js.

Table declarations: children (alterTable, line 17); child_invoices (createTable, line 23); child_payments (createTable, line 45); children (alterTable, line 89).

Column/type declarations: monthly_care_fee (decimal), id (increments), daycare_id (integer), child_id (integer), parent_id (integer), invoice_type (string), billing_period (string), title (string), amount (decimal), amount_paid (decimal), due_date (date), status (string), notes (text), invoice_id (integer), payment_method (string), reference_code (string), receipt_number (string), recorded_by (integer), verified_at (timestamp).

SQL function/trigger/policy/index names: tenant_scope, control_scope.



## 039_child_registration_documents.js

Change topic: child registration documents. Source: backend/src/db/migrations/039_child_registration_documents.js.

Table declarations: children (alterTable, line 14); children (alterTable, line 21); children (alterTable, line 28); children (alterTable, line 35).

Column/type declarations: birth_certificate_url (text), agreement_signed (boolean), terms_accepted (boolean).



## 040_remove_trial_and_capacity_limits.js

Change topic: remove trial and capacity limits. Source: backend/src/db/migrations/040_remove_trial_and_capacity_limits.js.

SQL function/trigger/policy/index names: enforce_active_child_quota, active_child_quota.



## 041_daycare_deletion.js

Change topic: daycare deletion. Source: backend/src/db/migrations/041_daycare_deletion.js.

Table declarations: daycares (alterTable, line 5).

Column/type declarations: deleted_at (timestamp), deletion_reason (text).



## 042_private_financial_records.js

Change topic: private financial records. Source: backend/src/db/migrations/042_private_financial_records.js.

This migration uses SQL, data updates or dynamic declarations. Read its up/down logic for the affected objects; absence of a static table list is not absence of behavior.



## 043_paid_subscriptions.js

Change topic: paid subscriptions. Source: backend/src/db/migrations/043_paid_subscriptions.js.

Table declarations: subscription_packages (alterTable, line 4); daycares (alterTable, line 7); subscription_payment_intents (createTable, line 17).

Column/type declarations: six_month_price (decimal), subscription_started_at (timestamp), id (uuid), secret_hash (text), email (text), terms (jsonb), status (string), amount (decimal), currency (string), recipient (text), provider (string), payment_reference (string), verification (jsonb), review_reason (text), reviewed_by (integer), daycare_id (integer), application_id (integer), expires_at (timestamp), version (integer), created_at (timestamp), updated_at (timestamp).

SQL function/trigger/policy/index names: subscription_payment_reference_unique, payment_intent_control, enforce_active_child_quota, active_child_quota.



## 044_subscription_reminders.js

Change topic: subscription reminders. Source: backend/src/db/migrations/044_subscription_reminders.js.

Table declarations: subscription_reminders (createTable, line 4).

Column/type declarations: id (bigIncrements), daycare_id (integer), user_id (integer), period_end (timestamp), status (string), attempts (integer), next_attempt_at (timestamp), lease_until (timestamp), sent_at (timestamp), last_error (text).

SQL function/trigger/policy/index names: reminder_control.



## 045_subscription_payment_audit.js

Change topic: subscription payment audit. Source: backend/src/db/migrations/045_subscription_payment_audit.js.

SQL function/trigger/policy/index names: public.ti_audit_actor, control_audit_read, control_audit_insert.



## 046_subscription_reconciliation.js

Change topic: subscription reconciliation. Source: backend/src/db/migrations/046_subscription_reconciliation.js.

Table declarations: subscription_payment_settings (createTable, line 3); subscription_payment_resolutions (createTable, line 17).

Column/type declarations: id (integer), institution (string), account_holder (string), account_number (string), version (integer), updated_at (timestamp), id (bigIncrements), intent_id (uuid), outcome (string), reason (text), evidence_reference (string), actor_id (integer), recorded_at (timestamp).

SQL function/trigger/policy/index names: public.ti_audit_actor, control_audit_read, control_audit_insert, payment_settings_control, payment_resolution_control.



## 047_subscription_reference_ledger.js

Change topic: subscription reference ledger. Source: backend/src/db/migrations/047_subscription_reference_ledger.js.

Table declarations: subscription_payment_intents (alterTable, line 4); daycares (alterTable, line 8); subscription_payment_references (createTable, line 11); subscription_payment_attempts (createTable, line 24).

Column/type declarations: created_by (integer), restart_authorization_id (uuid), renewal_restart_authorization (jsonb), id (bigIncrements), provider (string), reference (string), intent_id (uuid), subscription_event_id (bigInteger), source (string), claimed_at (timestamp), outcome (string), created_at (timestamp).

SQL function/trigger/policy/index names: payment_references_control, payment_attempts_control.



## 048_subscription_bank_accounts.js

Change topic: subscription bank accounts. Source: backend/src/db/migrations/048_subscription_bank_accounts.js.

Table declarations: subscription_payment_settings (alterTable, line 6).

Column/type declarations: bank_accounts (jsonb).



## 049_plus_package_features.js

Change topic: plus package features. Source: backend/src/db/migrations/049_plus_package_features.js.

Table declarations: daycares (alterTable, line 3).

Column/type declarations: legacy_shop_access_until (timestamp).



## 050_plus_occupancy_history.js

Change topic: plus occupancy history. Source: backend/src/db/migrations/050_plus_occupancy_history.js.

Table declarations: daycare_occupancy_observations (createTable, line 5).

Column/type declarations: id (bigIncrements), daycare_id (integer), observed_at (timestamp), active_children (integer), capacity (integer), reason (string).

SQL function/trigger/policy/index names: occupancy_tenant_read, public.capture_daycare_occupancy, capture_child_occupancy, capture_capacity_occupancy.



## 051_plus_billing_automation.js

Change topic: plus billing automation. Source: backend/src/db/migrations/051_plus_billing_automation.js.

Additional CREATE TABLE names detected in SQL: billing_automation_settings, billing_automation_previews, billing_automation_runs, billing_automation_reminders.

SQL function/trigger/policy/index names: billing_reminder_delivery, public.billing_automation_tenants, tenant_scope.



## 052_plus_staff_scheduling.js

Change topic: plus staff scheduling. Source: backend/src/db/migrations/052_plus_staff_scheduling.js.

Table declarations: staff_schedule_templates (createTable, line 4); staff_schedule_rules (createTable, line 10); staff_schedule_publications (createTable, line 15); staff_schedule_availability (createTable, line 21); staff_leave_requests (createTable, line 26); front_desk_assignments (alterTable, line 33).

Column/type declarations: id (bigIncrements), daycare_id (integer), name (string), enabled (boolean), version (integer), created_by (integer), created_at (timestamp), template_id (bigInteger), staff_id (integer), group_id (integer), weekday (smallint), start_time (string), end_time (string), can_attendance (boolean), can_pickup (boolean), template_version (integer), week_start (date), weeks (smallint), request_key (string), request_hash (string), published_by (integer), available (boolean), updated_at (timestamp), requested_by (integer), starts_at (timestamp), ends_at (timestamp), reason (string), status (string), reviewed_by (integer), review_reason (string), reviewed_at (timestamp), staff_schedule_publication_id (bigInteger).

SQL function/trigger/policy/index names: tenant_scope.



## 053_plus_stock_movements.js

Change topic: plus stock movements. Source: backend/src/db/migrations/053_plus_stock_movements.js.

Additional CREATE TABLE names detected in SQL: shop_stock_movements.

SQL function/trigger/policy/index names: shop_stock_history, shop_stock_tenant_read, public.capture_shop_stock, capture_product_stock.



## 054_scheduled_subscription_changes.js

Change topic: scheduled subscription changes. Source: backend/src/db/migrations/054_scheduled_subscription_changes.js.

Additional CREATE TABLE names detected in SQL: subscription_package_changes.

SQL function/trigger/policy/index names: subscription_one_open_change, subscription_due_changes, public.protect_scheduled_subscription_terms, protect_scheduled_terms, edit_version, subscription_change_control, subscription_change_tenant.



## 055_shop_cash_refunds.js

Change topic: shop cash refunds. Source: backend/src/db/migrations/055_shop_cash_refunds.js.

Additional CREATE TABLE names detected in SQL: shop_order_refunds.

SQL function/trigger/policy/index names: shop_refund_evidence_unique, shop_refund_history, refund_tenant_read, refund_tenant_insert, public.check_shop_refund_evidence, validate_shop_refund.



## 056_daycare_receipt_verification.js

Change topic: daycare receipt verification. Source: backend/src/db/migrations/056_daycare_receipt_verification.js.

Additional CREATE TABLE names detected in SQL: daycare_payment_settings, daycare_payment_requests, daycare_payment_resolutions, payment_reference_claims.

SQL function/trigger/policy/index names: daycare_one_open_invoice_payment, daycare_one_open_order_payment, daycare_payment_review, tenant_scope, public.protect_daycare_payment_resolution, protect_resolution, public.protect_daycare_payment_terms, protect_daycare_payment_terms, public.protect_global_payment_claim, protect_global_claim, public.payment_reference_key, public.claim_subscription_reference_globally, subscription_global_reference_claim, public.daycare_payment_reference_available, public.claim_daycare_payment_reference.



## 057_push_notifications.js

Change topic: push notifications. Source: backend/src/db/migrations/057_push_notifications.js.

Additional CREATE TABLE names detected in SQL: push_devices, push_message_deliveries.

SQL function/trigger/policy/index names: push_message_deliveries_ready, tenant_scope, public.enqueue_message_push, enqueue_message_push_after_insert, public.push_pending_tenants.



## 058_push_activity.js

Change topic: push activity. Source: backend/src/db/migrations/058_push_activity.js.

Additional CREATE TABLE names detected in SQL: push_activity_deliveries.

SQL function/trigger/policy/index names: push_activity_ready, tenant_scope, public.enqueue_child_activity_push, push_daily_report, push_attendance, public.enqueue_announcement_push, push_announcement, public.push_pending_tenants, push_devices_one_active_token, public.register_push_token.



## 059_health_push_classification.js

Change topic: health push classification. Source: backend/src/db/migrations/059_health_push_classification.js.

This migration uses SQL, data updates or dynamic declarations. Read its up/down logic for the affected objects; absence of a static table list is not absence of behavior.



## 060_ai_interactions.js

Change topic: ai interactions. Source: backend/src/db/migrations/060_ai_interactions.js.

Additional CREATE TABLE names detected in SQL: ai_interactions.

SQL function/trigger/policy/index names: idx_ai_interactions_user_created, tenant_scope.



## 061_user_portrait.js

Change topic: user portrait. Source: backend/src/db/migrations/061_user_portrait.js.

Table declarations: users (alterTable, line 3); users (alterTable, line 6).

Column/type declarations: photo_url (text).



## 062_transactional_email.js

Change topic: transactional email. Source: backend/src/db/migrations/062_transactional_email.js.

Additional CREATE TABLE names detected in SQL: email_challenges, email_outbox.

SQL function/trigger/policy/index names: email_challenges_account, email_outbox_pending, control_scope, tenant_scope, public.invalidate_email_verification, email_address_changed, platform_email_address_changed, public.enqueue_email_events, email_users, email_messages, email_reports, email_attendance, email_health, email_announcements, email_alerts, email_invoices, email_care_receipts, email_orders, public.enqueue_application_email, email_application.



## 063_daily_report_sessions_and_photos.js

Change topic: daily report sessions and photos. Source: backend/src/db/migrations/063_daily_report_sessions_and_photos.js.

Table declarations: daily_reports (alterTable, line 13); daily_reports (alterTable, line 20); daily_reports (alterTable, line 36).

Column/type declarations: session (string), photo_url (text).



## 064_family_registration_details.js

Change topic: family registration details. Source: backend/src/db/migrations/064_family_registration_details.js.

Table declarations: children (alterTable, line 3); children (alterTable, line 6).

Column/type declarations: registration_details (jsonb).



## 065_user_preferred_language.js

Change topic: user preferred language. Source: backend/src/db/migrations/065_user_preferred_language.js.

Table declarations: users (alterTable, line 4); platform_accounts (alterTable, line 13); users (alterTable, line 24); platform_accounts (alterTable, line 31).

Column/type declarations: preferred_language (string).



## 066_remove_oromic_language.js

Change topic: remove oromic language. Source: backend/src/db/migrations/066_remove_oromic_language.js.

This migration uses SQL, data updates or dynamic declarations. Read its up/down logic for the affected objects; absence of a static table list is not absence of behavior.



## 067_report_meal_photos.js

Change topic: report meal photos. Source: backend/src/db/migrations/067_report_meal_photos.js.

Table declarations: report_meals (alterTable, line 12); report_meals (alterTable, line 21).

Column/type declarations: photo_url (text).



## 068_production_reference_roles.js

Change topic: production reference roles. Source: backend/src/db/migrations/068_production_reference_roles.js.

This migration uses SQL, data updates or dynamic declarations. Read its up/down logic for the affected objects; absence of a static table list is not absence of behavior.



## 069_payment_session_cancellation.js

Change topic: payment session cancellation. Source: backend/src/db/migrations/069_payment_session_cancellation.js.

This migration uses SQL, data updates or dynamic declarations. Read its up/down logic for the affected objects; absence of a static table list is not absence of behavior.



## 070_ai_chat_sessions.js

Change topic: ai chat sessions. Source: backend/src/db/migrations/070_ai_chat_sessions.js.

Additional CREATE TABLE names detected in SQL: ai_sessions.

SQL function/trigger/policy/index names: idx_ai_sessions_user_updated, tenant_scope, idx_ai_interactions_session.



## 071_report_activity_and_sleep_photos.js

Change topic: report activity and sleep photos. Source: backend/src/db/migrations/071_report_activity_and_sleep_photos.js.

Table declarations: report_activities (alterTable, line 13); daily_reports (alterTable, line 20); report_activities (alterTable, line 29); daily_reports (alterTable, line 36).

Column/type declarations: photo_url (text), sleep_photo_url (text).



## 072_daycare_payment_session_cancel.js

Change topic: daycare payment session cancel. Source: backend/src/db/migrations/072_daycare_payment_session_cancel.js.

This migration uses SQL, data updates or dynamic declarations. Read its up/down logic for the affected objects; absence of a static table list is not absence of behavior.



## 073_billing_push_and_due_notifications.js

Change topic: billing push and due notifications. Source: backend/src/db/migrations/073_billing_push_and_due_notifications.js.

SQL function/trigger/policy/index names: public.enqueue_child_invoice_push, push_child_invoice, public.due_invoice_tenants.



## 074_daycare_logo_and_scoped_receipt_claims.js

Change topic: daycare logo and scoped receipt claims. Source: backend/src/db/migrations/074_daycare_logo_and_scoped_receipt_claims.js.

SQL function/trigger/policy/index names: public.claim_subscription_reference_globally, public.daycare_payment_reference_available, public.claim_daycare_payment_reference.



## 075_comprehensive_push_notifications.js

Change topic: comprehensive push notifications. Source: backend/src/db/migrations/075_comprehensive_push_notifications.js.

SQL function/trigger/policy/index names: public.fill_push_activity_dedupe, push_activity_fill_dedupe, public.enqueue_child_activity_push, push_health_record, public.enqueue_alert_push, push_alert, public.enqueue_event_push, push_event, public.enqueue_care_receipt_push, push_care_payment, public.enqueue_order_push, push_order, public.enqueue_child_invoice_push, public.enqueue_announcement_push.



## 076_multi_daycare_parents_and_onboarding.js

Change topic: multi daycare parents and onboarding. Source: backend/src/db/migrations/076_multi_daycare_parents_and_onboarding.js.

SQL function/trigger/policy/index names: users_non_parent_email_unique, users_parent_daycare_email_unique, idx_users_parent_normalized_email.



## 077_daycare_business_tin.js

Change topic: daycare business tin. Source: backend/src/db/migrations/077_daycare_business_tin.js.

This migration uses SQL, data updates or dynamic declarations. Read its up/down logic for the affected objects; absence of a static table list is not absence of behavior.



## 078_platform_support_messages.js

Change topic: platform support messages. Source: backend/src/db/migrations/078_platform_support_messages.js.

Additional CREATE TABLE names detected in SQL: platform_support_messages.

SQL function/trigger/policy/index names: idx_platform_support_messages_status_created, idx_platform_support_messages_email, idx_platform_support_messages_daycare_id, platform_support_messages_control, public.ti_audit_actor, control_audit_read, control_audit_insert.



## 079_subscription_alert_kinds.js

Change topic: subscription alert kinds. Source: backend/src/db/migrations/079_subscription_alert_kinds.js.

This migration uses SQL, data updates or dynamic declarations. Read its up/down logic for the affected objects; absence of a static table list is not absence of behavior.



# Appendix D. Complete inspected application-file and named-function index

This index lets you find the source behind every inspected application module, screen, helper, worker and migration. A function is a named reusable operation in code; component functions produce UI, while event handlers react to user actions. Names and line numbers are extracted from the snapshot. Anonymous callbacks, object methods and generated runtime routes may not have standalone entries. The full file list, line counts and SHA-256 fingerprints are also saved in source-inventory.json beside this guide. Function names are a navigation aid, not an assertion that every helper is active or individually tested.



## backend/server.js

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 126 lines.

Named operations: isTransientStartupError (line 23); verifyRuntimeWithRetry (line 24); runEmail (line 56); runPush (line 60); activateChanges (line 62); runBilling (line 66); runDueBilling (line 70); run (line 76).



## backend/src/app.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 306 lines.

Named operations: normalizeConfiguredOrigin (line 80); isSameOriginRequest (line 94); isAllowedOrigin (line 112).



## backend/src/config/database-connection.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 32 lines.

Named operations: databaseConnection (line 5).



## backend/src/config/daycare-auth.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 82 lines.

Named operations: loadDaycareAuthConfig (line 8).



## backend/src/config/db.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 51 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/config/knexfile.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 31 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/config/logger.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 56 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/config/password-policy.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 7 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/config/single-instance.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 55 lines.

Named operations: acquireInstance (line 6); lost (line 10); runCoordinatedJob (line 36).



## backend/src/db/runtime-policy.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 72 lines.

Named operations: verifyRole (line 10); verifyRuntime (line 26).



## backend/src/db/seeds/001_seed_roles.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 22 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/db/seeds/002_seed_test_users.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 92 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/db/seeds/003_seed_groups_and_children.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 116 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/db/tenant-evidence-integrity.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 32 lines.

Named operations: inspectEvidence (line 23).



## backend/src/db/tenant-integrity.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 43 lines.

Named operations: inspect (line 18).



## backend/src/db/tenant-pool.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 93 lines.

Named operations: withTenant (line 4); currentTenant (line 8); createTenantPool (line 11); connect (line 12); establish (line 19); execute (line 23).



## backend/src/i18n/messages.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 278 lines.

Named operations: normalizeLanguage (line 3); fillTemplate (line 10); getMessages (line 267).



## backend/src/middleware/auth-rate-limit.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 15 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/middleware/auth.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 83 lines.

Named operations: auth (line 15).



## backend/src/middleware/errorHandler.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 91 lines.

Named operations: errorHandler (line 14).



## backend/src/middleware/frontend.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 92 lines.

Named operations: resolveExternalApkUrl (line 9); sendApkHeaders (line 22); frontendRouter (line 31).



## backend/src/middleware/rbac.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 40 lines.

Named operations: allowRoles (line 21); middleware (line 22).



## backend/src/middleware/subscription-access.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 61 lines.

Named operations: isCareWrite (line 26); createSubscriptionAccess (line 30).



## backend/src/middleware/tenant.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 50 lines.

Named operations: enforceTenant (line 13).



## backend/src/middleware/validator.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 40 lines.

Named operations: validate (line 21).



## backend/src/modules/account-recovery/index.js

Preview/recovery account security and recovery workflow helpers.

Source length: 234 lines.

Named operations: validate (line 19); validateChange (line 29); recoveryTable (line 36); principalColumns (line 40); mailAad (line 46); createAccountRecovery (line 52); queue (line 60); lockPrincipal (line 69); audit (line 90); consumeAndRevoke (line 102); router (line 195); boundary (line 197).



## backend/src/modules/ai-guide/ai-guide.controller.js

Question validation, safety redirection, provider calls, prepared guidance and private chat history.

Source length: 63 lines.

Named operations: getGuidance (line 8); getHistory (line 17); listSessions (line 28); createSession (line 38); deleteSession (line 47).



## backend/src/modules/ai-guide/ai-guide.routes.js

Question validation, safety redirection, provider calls, prepared guidance and private chat history.

Source length: 22 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/ai-guide/ai-guide.service.js

Question validation, safety redirection, provider calls, prepared guidance and private chat history.

Source length: 446 lines.

Named operations: generateRuleBasedAnswer (line 23); deriveSessionTitle (line 61); callNvidiaNIM (line 70); getGuidance (line 124); persistInteraction (line 181); listSessions (line 333); createSession (line 361); deleteSession (line 388); getHistory (line 409).



## backend/src/modules/ai-guide/ai-guide.validator.js

Question validation, safety redirection, provider calls, prepared guidance and private chat history.

Source length: 25 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/ai-guide/provider.js

Question validation, safety redirection, provider calls, prepared guidance and private chat history.

Source length: 141 lines.

Named operations: createProvider (line 5).



## backend/src/modules/ai-guide/safety-classifier.js

Question validation, safety redirection, provider calls, prepared guidance and private chat history.

Source length: 102 lines.

Named operations: normalizeSafetyText (line 16); classifySafetyIntent (line 65).



## backend/src/modules/analytics/plus-analytics.routes.js

Plus management reports, comparisons, stock and occupancy evidence, and CSV output.

Source length: 13 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/analytics/plus-analytics.service.js

Plus management reports, comparisons, stock and occupancy evidence, and CSV output.

Source length: 150 lines.

Named operations: fail (line 2); today (line 3); dateValid (line 4); shift (line 5); range (line 6); groupAttendance (line 19); cents (line 29); money (line 30); change (line 31); bound (line 35); actor (line 36); createAnalyticsService (line 38); policy (line 39); period (line 40); report (line 87); csvCell (line 131); csv (line 132).



## backend/src/modules/attendance/attendance.controller.js

Scoped child attendance history, lists and summary calculations.

Source length: 50 lines.

Named operations: recordAttendance (line 8); getChildAttendance (line 17); listAttendance (line 26); getAttendanceSummary (line 35).



## backend/src/modules/attendance/attendance.routes.js

Scoped child attendance history, lists and summary calculations.

Source length: 20 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/attendance/attendance.service.js

Scoped child attendance history, lists and summary calculations.

Source length: 286 lines.

Named operations: recordAttendance (line 14); getChildAttendance (line 19); listAttendance (line 86); getAttendanceSummary (line 146).



## backend/src/modules/attendance/attendance.validator.js

Scoped child attendance history, lists and summary calculations.

Source length: 18 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/audit/audit.controller.js

Audit writing and role/tenant-scoped retrieval.

Source length: 20 lines.

Named operations: listAuditLogs (line 8).



## backend/src/modules/audit/audit.routes.js

Audit writing and role/tenant-scoped retrieval.

Source length: 13 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/audit/audit.service.js

Audit writing and role/tenant-scoped retrieval.

Source length: 80 lines.

Named operations: logAudit (line 15); listAuditLogs (line 37).



## backend/src/modules/audit/audit.validator.js

Audit writing and role/tenant-scoped retrieval.

Source length: 2 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/auth-security/index.js

Shared authentication security primitives and preview-session support.

Source length: 101 lines.

Named operations: hash (line 5); randomToken (line 6); failure (line 7); safeError (line 8); transaction (line 13); createSecurity (line 27); derive (line 36); decode (line 59); budgetKey (line 71); bounds (line 72).



## backend/src/modules/auth/auth.controller.js

Mounted login, JWT state, logout, password changes, language and workspace switching.

Source length: 144 lines.

Named operations: login (line 11); switchDaycare (line 34); logout (line 59); me (line 76); forgotPassword (line 85); resetPassword (line 94); changePassword (line 103); register (line 112); updateLanguage (line 133).



## backend/src/modules/auth/auth.routes.js

Mounted login, JWT state, logout, password changes, language and workspace switching.

Source length: 42 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/auth/auth.service.js

Mounted login, JWT state, logout, password changes, language and workspace switching.

Source length: 295 lines.

Named operations: failure (line 14); hash (line 17); emailValue (line 19); rejectSharedOperatorCredential (line 26); validateNewPassword (line 31); buildWorkspaceClaims (line 37); signUserToken (line 47); publicProfile (line 64); login (line 82); getCurrentUser (line 116); switchDaycare (line 122); forgotPassword (line 176); resetPassword (line 207); changePassword (line 242); register (line 275); logout (line 279); updatePreferredLanguage (line 287).



## backend/src/modules/auth/auth.validator.js

Mounted login, JWT state, logout, password changes, language and workspace switching.

Source length: 42 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/auth/legacy-inbox.js

Mounted login, JWT state, logout, password changes, language and workspace switching.

Source length: 75 lines.

Named operations: unavailable (line 10); createLegacyInbox (line 12); assertAvailable (line 13); key (line 19); messagePath (line 25); enqueue (line 30); list (line 44); view (line 59).



## backend/src/modules/auth/legacy-security.js

Mounted login, JWT state, logout, password changes, language and workspace switching.

Source length: 121 lines.

Named operations: secret (line 15); authState (line 20); matchesState (line 28); activeAccount (line 33); workspaceSig (line 38); findAccountsByEmail (line 46); findAccount (line 58); verifiedWorkspaces (line 69); lockAccount (line 89); transaction (line 102).



## backend/src/modules/billing-automation/routes.js

Reviewed recurring fees, previews, generation runs, reminders and delivery worker.

Source length: 45 lines.

Named operations: wrap (line 8).



## backend/src/modules/billing-automation/service.js

Reviewed recurring fees, previews, generation runs, reminders and delivery worker.

Source length: 128 lines.

Named operations: fail (line 5); validate (line 15); hash (line 18); configOf (line 19); previewHash (line 20); localDay (line 22); minor (line 23); decimal (line 24); discountedFee (line 25); transaction (line 26); admin (line 27); audit (line 29); roster (line 30); createBillingAutomation (line 40); settings (line 42); preview (line 43); save (line 50); history (line 70).

Named operations: generate (line 78); enqueue (line 100); parentReminders (line 112); readReminder (line 117); parentPreferences (line 118); emailPreference (line 124).



## backend/src/modules/billing-automation/worker.js

Reviewed recurring fees, previews, generation runs, reminders and delivery worker.

Source length: 94 lines.

Named operations: createBillingWorker (line 7); eligible (line 9); deliver (line 28); runDaycare (line 70); run (line 77); fromEnvironment (line 84).



## backend/src/modules/biometric/biometric.controller.js

Enrollment metadata, slot ownership, candidate lookup, revocation and unavailable standalone verification.

Source length: 70 lines.

Named operations: enroll (line 8); getSlots (line 17); identify (line 26); verify (line 35); getGuardianBiometric (line 44); revokeGuardianBiometric (line 53).



## backend/src/modules/biometric/biometric.routes.js

Enrollment metadata, slot ownership, candidate lookup, revocation and unavailable standalone verification.

Source length: 26 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/biometric/biometric.service.js

Enrollment metadata, slot ownership, candidate lookup, revocation and unavailable standalone verification.

Source length: 356 lines.

Named operations: storedSlot (line 13); enroll (line 24); getAvailableSlots (line 123); identifyGuardianBySlot (line 198); verify (line 241); getGuardianBiometric (line 248); revokeGuardianBiometric (line 287).



## backend/src/modules/biometric/biometric.validator.js

Enrollment metadata, slot ownership, candidate lookup, revocation and unavailable standalone verification.

Source length: 36 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/biometric/lookup-limiter.js

Enrollment metadata, slot ownership, candidate lookup, revocation and unavailable standalone verification.

Source length: 15 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/children/children.care.service.js

Family registration, child/guardian relationships, assignments and atomic care-profile management.

Source length: 56 lines.

Named operations: conflict (line 3); careWrite (line 6); addContact (line 31); updateContact (line 35); deleteContact (line 39); addInstruction (line 43); updateInstruction (line 47); deleteInstruction (line 51).



## backend/src/modules/children/children.controller.js

Family registration, child/guardian relationships, assignments and atomic care-profile management.

Source length: 24 lines.

Named operations: listChildren (line 5); createChild (line 6); getChild (line 7); updateChild (line 8); addGuardian (line 9); getGuardians (line 10); removeGuardian (line 11); addContact (line 13); updateContact (line 14); deleteContact (line 15); addInstruction (line 17); updateInstruction (line 18); deleteInstruction (line 19); enrollFamily (line 20); assignCaregiver (line 21).



## backend/src/modules/children/children.parent.routes.js

Family registration, child/guardian relationships, assignments and atomic care-profile management.

Source length: 32 lines.

Named operations: atomicRequired (line 25).



## backend/src/modules/children/children.parent.service.js

Family registration, child/guardian relationships, assignments and atomic care-profile management.

Source length: 371 lines.

Named operations: assertParentOwnsChild (line 17); listMyChildren (line 42); getMyChild (line 67); updateCareInstructions (line 117); updateEmergencyContacts (line 185); markProfileComplete (line 240); updateChildProfile (line 256).



## backend/src/modules/children/children.profile-save.js

Family registration, child/guardian relationships, assignments and atomic care-profile management.

Source length: 106 lines.

Named operations: fail (line 7); authorize (line 35); read (line 47); execute (line 59); handler (line 101).



## backend/src/modules/children/children.routes.js

Family registration, child/guardian relationships, assignments and atomic care-profile management.

Source length: 43 lines.

Named operations: pickupAction (line 17).



## backend/src/modules/children/children.service.js

Family registration, child/guardian relationships, assignments and atomic care-profile management.

Source length: 757 lines.

Named operations: validateAssignment (line 12); isParentLinked (line 33); listChildren (line 44); createChild (line 111); getChild (line 234); updateChild (line 304); addGuardian (line 353); getGuardians (line 413); removeGuardian (line 454); enrollFamily (line 484); assignCaregiver (line 700).



## backend/src/modules/children/children.validator.js

Family registration, child/guardian relationships, assignments and atomic care-profile management.

Source length: 131 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/children/pickup-guardians.service.js

Family registration, child/guardian relationships, assignments and atomic care-profile management.

Source length: 78 lines.

Named operations: fail (line 7); assertChild (line 9); list (line 25); request (line 39); review (line 63).



## backend/src/modules/communication/communication.controller.js

Direct messages, read state, oversight, audiences, announcements, meal plans and alerts.

Source length: 107 lines.

Named operations: createAnnouncement (line 10); listAnnouncements (line 19); sendMessage (line 29); listMessages (line 39); markMessageRead (line 48); createAlert (line 59); listAlerts (line 68); listMealPlans (line 77); listContacts (line 86).



## backend/src/modules/communication/communication.routes.js

Direct messages, read state, oversight, audiences, announcements, meal plans and alerts.

Source length: 50 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/communication/communication.service.js

Direct messages, read state, oversight, audiences, announcements, meal plans and alerts.

Source length: 526 lines.

Named operations: createAnnouncement (line 15); listAnnouncements (line 70); listMealPlans (line 134); sendMessage (line 153); listMessages (line 210); reviewMessages (line 250); markMessageRead (line 281); createAlert (line 306); listAlerts (line 351); listContacts (line 389).



## backend/src/modules/communication/communication.validator.js

Direct messages, read state, oversight, audiences, announcements, meal plans and alerts.

Source length: 38 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/dashboard/dashboard.controller.js

Operational dashboard aggregate queries.

Source length: 5 lines.

Named operations: getStats (line 3).



## backend/src/modules/dashboard/dashboard.routes.js

Operational dashboard aggregate queries.

Source length: 15 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/dashboard/dashboard.service.js

Operational dashboard aggregate queries.

Source length: 101 lines.

Named operations: getStats (line 9).



## backend/src/modules/daycare-auth/controller.js

Restricted development/test authentication preview; not automatically the production login path.

Source length: 72 lines.

Named operations: createController (line 7); authenticated (line 11); disabledProvisioning (line 67).



## backend/src/modules/daycare-auth/errors.js

Restricted development/test authentication preview; not automatically the production login path.

Source length: 17 lines.

Named operations: failure (line 3); unavailable (line 9).



## backend/src/modules/daycare-auth/index.js

Restricted development/test authentication preview; not automatically the production login path.

Source length: 76 lines.

Named operations: createDaycareAuth (line 15); validate (line 48).



## backend/src/modules/daycare-auth/middleware.js

Restricted development/test authentication preview; not automatically the production login path.

Source length: 34 lines.

Named operations: noStore (line 8); createAuthenticate (line 14).



## backend/src/modules/daycare-auth/repository.js

Restricted development/test authentication preview; not automatically the production login path.

Source length: 58 lines.

Named operations: createRepository (line 7).



## backend/src/modules/daycare-auth/runtime.js

Restricted development/test authentication preview; not automatically the production login path.

Source length: 26 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/daycare-auth/service.js

Restricted development/test authentication preview; not automatically the production login path.

Source length: 100 lines.

Named operations: profile (line 13); validPrincipal (line 23); createService (line 28).



## backend/src/modules/daycare-auth/tokens.js

Restricted development/test authentication preview; not automatically the production login path.

Source length: 49 lines.

Named operations: newToken (line 7); hashToken (line 8); csrfToken (line 9); credentials (line 12); checkOrigin (line 29); checkCookieProof (line 36).



## backend/src/modules/daycare-auth/validator.js

Restricted development/test authentication preview; not automatically the production login path.

Source length: 43 lines.

Named operations: validateLogin (line 14); validateLoginInput (line 22); checkTenantSelectors (line 28).



## backend/src/modules/daycare-payments/receipt-evidence.js

Parent payment requests, image extraction, evidence verification, review and reconciliation.

Source length: 90 lines.

Named operations: readReceiptImage (line 7); extractedReceipt (line 25); telebirrDate (line 44); providerReceipt (line 57).



## backend/src/modules/daycare-payments/receipt-extractor-worker.js

Parent payment requests, image extraction, evidence verification, review and reconciliation.

Source length: 35 lines.

Named operations: extract (line 7).



## backend/src/modules/daycare-payments/receipt-extractor.js

Parent payment requests, image extraction, evidence verification, review and reconciliation.

Source length: 78 lines.

Named operations: labelledValues (line 16); unique (line 24); candidate (line 29); cbeCandidate (line 34); receiptFromText (line 39); extractDaycareReceipt (line 56).



## backend/src/modules/daycare-payments/routes.js

Parent payment requests, image extraction, evidence verification, review and reconciliation.

Source length: 21 lines.

Named operations: wrap (line 7).



## backend/src/modules/daycare-payments/service.js

Parent payment requests, image extraction, evidence verification, review and reconciliation.

Source length: 280 lines.

Named operations: fail (line 9); money (line 10); decimal (line 11); name (line 12); nameTokens (line 13); payerMatches (line 14); notifyDaycarePortal (line 23); account (line 24); disabled (line 25); validate (line 45); uuid (line 46); safe (line 47); aliasesFor (line 50); createDaycarePayments (line 52); actor (line 54); tx (line 59); audit (line 60); settings (line 61).

Named operations: saveSettings (line 62); receivingAccounts (line 73); target (line 74); lockTarget (line 78); own (line 79); create (line 82); cancel (line 98); recover (line 111); decorated (line 112); get (line 113); list (line 114); available (line 120); claim (line 121); pending (line 122); settle (line 126); verify (line 148); review (line 247); resolve (line 266).



## backend/src/modules/daycare-users/controller.js

Separate daycare-user repository/service/controller implementation associated with the preview architecture.

Source length: 29 lines.

Named operations: createController (line 3); handle (line 4).



## backend/src/modules/daycare-users/index.js

Separate daycare-user repository/service/controller implementation associated with the preview architecture.

Source length: 33 lines.

Named operations: createDaycareUsers (line 9).



## backend/src/modules/daycare-users/repository.js

Separate daycare-user repository/service/controller implementation associated with the preview architecture.

Source length: 150 lines.

Named operations: createRepository (line 8); transaction (line 9); lockDaycare (line 27); lockUsers (line 34); list (line 46); emailExists (line 63); findProvisionableRole (line 71); insert (line 79); get (line 88); update (line 96); updateStatus (line 104); revokeSessions (line 112); invalidateRecovery (line 125); audit (line 137).



## backend/src/modules/daycare-users/service.js

Separate daycare-user repository/service/controller implementation associated with the preview architecture.

Source length: 150 lines.

Named operations: error (line 8); safeError (line 10); principal (line 20); createService (line 30); run (line 31); context (line 35); targetId (line 55); requireAvailableEmail (line 59); requireManagedTarget (line 65); writeProfile (line 99).



## backend/src/modules/daycare-users/validator.js

Separate daycare-user repository/service/controller implementation associated with the preview architecture.

Source length: 58 lines.

Named operations: positiveInteger (line 5); validateData (line 39); validate (line 46).



## backend/src/modules/email/auth-codes.js

Email challenges, encrypted outbox, portal links, SMTP transport and delivery processing.

Source length: 124 lines.

Named operations: fail (line 7); account (line 10); eligible (line 18); state (line 19); digest (line 23); equal (line 24); createEmailAuth (line 26); request (line 27); confirm (line 58).



## backend/src/modules/email/outbox.js

Email challenges, encrypted outbox, portal links, SMTP transport and delivery processing.

Source length: 26 lines.

Named operations: key (line 3); seal (line 7); open (line 13); enqueue (line 18).



## backend/src/modules/email/portal-url.js

Email challenges, encrypted outbox, portal links, SMTP transport and delivery processing.

Source length: 14 lines.

Named operations: portalUrl (line 2).



## backend/src/modules/email/routes.js

Email challenges, encrypted outbox, portal links, SMTP transport and delivery processing.

Source length: 27 lines.

Named operations: action (line 11).



## backend/src/modules/email/transport.js

Email challenges, encrypted outbox, portal links, SMTP transport and delivery processing.

Source length: 26 lines.

Named operations: createMailer (line 4).



## backend/src/modules/email/worker.js

Email challenges, encrypted outbox, portal links, SMTP transport and delivery processing.

Source length: 143 lines.

Named operations: createEmailWorker (line 7); link (line 10); resolve (line 11); check (line 61); run (line 104).



## backend/src/modules/events/events.controller.js

Calendar events, edits, cancellation and scoped retrieval.

Source length: 50 lines.

Named operations: listEvents (line 8); createEvent (line 17); updateEvent (line 26); cancelEvent (line 35).



## backend/src/modules/events/events.routes.js

Calendar events, edits, cancellation and scoped retrieval.

Source length: 42 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/events/events.service.js

Calendar events, edits, cancellation and scoped retrieval.

Source length: 191 lines.

Named operations: listEvents (line 18); createEvent (line 54); updateEvent (line 79); cancelEvent (line 151).



## backend/src/modules/events/events.validator.js

Calendar events, edits, cancellation and scoped retrieval.

Source length: 53 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/finances/due-worker.js

Care-fee invoices, cash receipts, parent bills, overview and due-notice worker.

Source length: 72 lines.

Named operations: createDueBillingWorker (line 10); processDaycare (line 13); run (line 46).



## backend/src/modules/finances/finances.controller.js

Care-fee invoices, cash receipts, parent bills, overview and due-notice worker.

Source length: 99 lines.

Named operations: getOverview (line 13); listInvoices (line 24); getInvoice (line 35); createInvoice (line 46); generateMonthlyInvoices (line 57); recordPayment (line 68); getParentBills (line 79).



## backend/src/modules/finances/finances.routes.js

Care-fee invoices, cash receipts, parent bills, overview and due-notice worker.

Source length: 85 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/finances/finances.service.js

Care-fee invoices, cash receipts, parent bills, overview and due-notice worker.

Source length: 686 lines.

Named operations: getOverview (line 21); listInvoices (line 121); getInvoiceById (line 200); createInvoice (line 252); generateMonthlyInvoices (line 341); recordPayment (line 469); toMinor (line 474); listParentInvoices (line 626).



## backend/src/modules/groups/groups.controller.js

Classroom/group listing, creation, versioned edits and deletion checks.

Source length: 8 lines.

Named operations: listGroups (line 3); createGroup (line 4); updateGroup (line 5); deleteGroup (line 6).



## backend/src/modules/groups/groups.routes.js

Classroom/group listing, creation, versioned edits and deletion checks.

Source length: 18 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/groups/groups.service.js

Classroom/group listing, creation, versioned edits and deletion checks.

Source length: 184 lines.

Named operations: listGroups (line 11); createGroup (line 30); updateGroup (line 65); deleteGroup (line 153).



## backend/src/modules/health/health.controller.js

Health/incident observations, scoped history and parent-notified status.

Source length: 40 lines.

Named operations: createRecord (line 8); getChildHealth (line 17); markNotified (line 26).



## backend/src/modules/health/health.routes.js

Health/incident observations, scoped history and parent-notified status.

Source length: 19 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/health/health.service.js

Health/incident observations, scoped history and parent-notified status.

Source length: 196 lines.

Named operations: createRecord (line 16); getChildHealth (line 79); markNotified (line 135).



## backend/src/modules/health/health.validator.js

Health/incident observations, scoped history and parent-notified status.

Source length: 20 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/mfa-auth/index.js

OTP/MFA primitives in the alternative authentication design.

Source length: 281 lines.

Named operations: principalFields (line 14); principalScope (line 19); failureKey (line 25); challengePrincipal (line 29); createMfaAuth (line 39); now (line 48); audit (line 54); factorsForUpdate (line 67); revokeOutstanding (line 74); insertChallenge (line 82); lockPrincipal (line 93); discover (line 111); lockedChallenge (line 123); checkBudget (line 143); failedProof (line 147); run (line 159).



## backend/src/modules/mfa-auth/otp.js

OTP/MFA primitives in the alternative authentication design.

Source length: 29 lines.

Named operations: createTotp (line 5); verifiedStep (line 12); factorAad (line 23).



## backend/src/modules/notifications/notifications.controller.js

Aggregated inbox, user preferences, push device association and push processing.

Source length: 19 lines.

Named operations: getNotifications (line 7).



## backend/src/modules/notifications/notifications.routes.js

Aggregated inbox, user preferences, push device association and push processing.

Source length: 18 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/notifications/notifications.service.js

Aggregated inbox, user preferences, push device association and push processing.

Source length: 185 lines.

Named operations: getNotifications (line 11).



## backend/src/modules/notifications/preferences.js

Aggregated inbox, user preferences, push device association and push processing.

Source length: 136 lines.

Named operations: get (line 27); save (line 38).



## backend/src/modules/notifications/push-devices.js

Aggregated inbox, user preferences, push device association and push processing.

Source length: 25 lines.

Named operations: checkedToken (line 5); register (line 12); unregister (line 19).



## backend/src/modules/notifications/push-worker.js

Aggregated inbox, user preferences, push device association and push processing.

Source length: 250 lines.

Named operations: request (line 7); createPushWorker (line 25); provider (line 27); validSession (line 28); retry (line 48); deliver (line 56); deliverActivities (line 132); run (line 236).



## backend/src/modules/payments/payments.controller.js

Explicitly unavailable direct gateway, conditional development demo and order payment lookup.

Source length: 40 lines.

Named operations: initiatePayment (line 8); handleWebhook (line 17); getPaymentByOrder (line 26).



## backend/src/modules/payments/payments.routes.js

Explicitly unavailable direct gateway, conditional development demo and order payment lookup.

Source length: 29 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/payments/payments.service.js

Explicitly unavailable direct gateway, conditional development demo and order payment lookup.

Source length: 105 lines.

Named operations: demoEnabled (line 12); capabilities (line 13); simulatePayment (line 16); paymentUnavailable (line 47); initiatePayment (line 54); handleWebhook (line 62); getPaymentByOrder (line 69).



## backend/src/modules/payments/payments.validator.js

Explicitly unavailable direct gateway, conditional development demo and order payment lookup.

Source length: 17 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/platform-auth/index.js

Alternative platform authentication/session operations; activation must be checked separately.

Source length: 86 lines.

Named operations: createPlatformAuth (line 12); authenticate (line 26).



## backend/src/modules/platform-auth/service.js

Alternative platform authentication/session operations; activation must be checked separately.

Source length: 120 lines.

Named operations: profile (line 10); createService (line 12); transaction (line 13).



## backend/src/modules/platform-auth/tokens.js

Alternative platform authentication/session operations; activation must be checked separately.

Source length: 46 lines.

Named operations: hashToken (line 7); csrfToken (line 8); credentials (line 11); checkOrigin (line 26); checkCookieProof (line 33).



## backend/src/modules/platform-auth/validator.js

Alternative platform authentication/session operations; activation must be checked separately.

Source length: 50 lines.

Named operations: validate (line 23); validateLoginInput (line 28); validateSetupInput (line 29); validateVerifyInput (line 30); validateBootstrapInput (line 31); jsonInput (line 39).



## backend/src/modules/portal/pickup-photo.js

Admin/staff snapshots, timed desk duties, attendance, transactional pickup and center settings.

Source length: 5 lines.

Named operations: photoRevision (line 3).



## backend/src/modules/portal/policy.js

Admin/staff snapshots, timed desk duties, attendance, transactional pickup and center settings.

Source length: 5 lines.

Named operations: failure (line 1); shiftError (line 2); transitionError (line 3).



## backend/src/modules/portal/portal.routes.js

Admin/staff snapshots, timed desk duties, attendance, transactional pickup and center settings.

Source length: 22 lines.

Named operations: wrap (line 7); snapshot (line 11).



## backend/src/modules/portal/portal.service.js

Admin/staff snapshots, timed desk duties, attendance, transactional pickup and center settings.

Source length: 371 lines.

Named operations: queryRows (line 6); transaction (line 7); audit (line 12); activeActor (line 17); assertScope (line 26); pickupChild (line 38); saveDuty (line 48); revokeDuty (line 71); recordAttendance (line 82); checkout (line 94); snapshot (line 152); attachReportDetails (line 194); updateSettings (line 327); renewPlan (line 366).



## backend/src/modules/realtime/hub.js

Authenticated WebSockets, PostgreSQL event bus and coarse resource invalidation.

Source length: 242 lines.

Named operations: authenticateToken (line 14); done (line 20); mayType (line 28); createPgRealtimeBus (line 39); listen (line 45); scheduleReconnect (line 58); createHub (line 96); authorized (line 102); send (line 113); deliverLocal (line 117); publish (line 138); upgrade (line 184); attachRealtime (line 214); buildMessageEvent (line 215); eventFor (line 226); publishMessage (line 231); publishRead (line 232); publishPickup (line 233).

Named operations: publishResource (line 238).



## backend/src/modules/realtime/resource-invalidation.js

Authenticated WebSockets, PostgreSQL event bus and coarse resource invalidation.

Source length: 40 lines.

Named operations: resourceForMutation (line 23); notifySuccessfulMutation (line 29).



## backend/src/modules/reports/reports.controller.js

Daily report headers, meals, activities, photos, history and completion views.

Source length: 50 lines.

Named operations: createReport (line 8); getReport (line 17); getChildReports (line 26); listReports (line 35).



## backend/src/modules/reports/reports.routes.js

Daily report headers, meals, activities, photos, history and completion views.

Source length: 20 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/reports/reports.service.js

Daily report headers, meals, activities, photos, history and completion views.

Source length: 434 lines.

Named operations: createReport (line 15); getReport (line 208); getChildReports (line 304); listReports (line 400).



## backend/src/modules/reports/reports.validator.js

Daily report headers, meals, activities, photos, history and completion views.

Source length: 52 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/saas/package-features.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 157 lines.

Named operations: catalogFeatures (line 6); featureTerms (line 10); sameFeatureTerms (line 17); effectiveFeatures (line 24); getDaycareFeatures (line 60); requireFeature (line 71); requirePackageFeature (line 87); subscriptionAlertOf (line 112).



## backend/src/modules/saas/saas.controller.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 315 lines.

Named operations: registerDaycare (line 12); getStats (line 22); getRevenue (line 32); listDaycares (line 42); getDaycare (line 52); approveDaycare (line 62); rejectDaycare (line 76); suspendDaycare (line 90); activateDaycare (line 100); listUsers (line 110); listAuditLogs (line 120); getSystemHealth (line 130); getBroadcast (line 140); setBroadcast (line 150); listApplications (line 160); getApplication (line 170); approveApplication (line 180); rejectApplication (line 194).

Named operations: purgeApplication (line 208); exportDaycareData (line 218); cancelSubscription (line 229); resumeSubscription (line 242); submitSupportMessage (line 255); listSupportMessages (line 265); updateSupportMessage (line 275).



## backend/src/modules/saas/saas.routes.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 195 lines.

Named operations: optionalAuth (line 17); run (line 29).



## backend/src/modules/saas/saas.service.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 2090 lines.

Named operations: slugify (line 29); registerDaycare (line 42); getPlatformStats (line 305); getPlatformRevenue (line 397); listDaycares (line 627); listApplications (line 778); getApplicationById (line 823); provisionDaycareFromApplicationLocked (line 853); approveApplication (line 974); rejectApplication (line 1061); purgeApplication (line 1122); getDaycareById (line 1147); approveDaycare (line 1243); rejectDaycare (line 1260); changeDaycareStatus (line 1273); suspendDaycare (line 1297); activateDaycare (line 1304); deleteDaycare (line 1308).

Named operations: getBroadcast (line 1336); setBroadcast (line 1338); listUsers (line 1354); listAuditLogs (line 1410); getSystemHealth (line 1448); exportDaycareData (line 1488); runScoped (line 1489); cancelDaycareSubscription (line 1605); resumeDaycareSubscription (line 1686); submitSupportMessage (line 1767); listSupportMessages (line 1893); updateSupportMessage (line 1987).



## backend/src/modules/saas/subscription-banks.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 78 lines.

Named operations: isBankAccount (line 8); cbeReceipt (line 9); invalid (line 10); receiptInput (line 42); referenceMatches (line 59).



## backend/src/modules/saas/subscription-change-worker.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 13 lines.

Named operations: createSubscriptionChangeWorker (line 3); run (line 5).



## backend/src/modules/saas/subscription-changes.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 65 lines.

Named operations: fail (line 4); sameTime (line 5); openChange (line 6); conflictingPayment (line 7); event (line 9); scheduleLocked (line 13); cancelLocked (line 25); applyScheduledLocked (line 36).



## backend/src/modules/saas/subscription-payments.ocr.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 73 lines.

Named operations: failure (line 7); candidates (line 9); add (line 11); runTesseractJs (line 26); extract (line 41); finish (line 56).



## backend/src/modules/saas/subscription-payments.routes.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 58 lines.

Named operations: id (line 15); run (line 17).



## backend/src/modules/saas/subscription-payments.service.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 822 lines.

Named operations: fail (line 13); validate (line 14); secretHash (line 19); verifySecret (line 20); telebirrPhone (line 25); verificationSummary (line 82); verificationMessage (line 89); safeIntent (line 103); canonicalReference (line 112); cents (line 118); parseMoneyCents (line 124); formatCents (line 133); cleanField (line 139); addisDate (line 144); addisDateTime (line 147); isDateOnlyValue (line 151); extractFeeCents (line 152); account (line 166).

Named operations: accountsMatch (line 167); personName (line 181); nameMatches (line 182); providerData (line 186); evaluateVerifiedPayment (line 197); matchesVerifiedPayment (line 398); transaction (line 401); claimReferences (line 407); authoritativeReference (line 426); recoveryMailer (line 430); createPaymentService (line 449); getRecoverySender (line 456); blankAccounts (line 462); configuredAccounts (line 463); receivingAccount (line 468); getSettings (line 477); updateSettings (line 478); publicSettings (line 495).

Named operations: create (line 500); createRenewal (line 521); cancel (line 555); status (line 567); resumeRenewal (line 585); verify (line 592); list (line 665); resolve (line 731); review (line 758); recover (line 794).



## backend/src/modules/saas/subscription-reminders.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 92 lines.

Named operations: createReminderWorker (line 4); run (line 5); fromEnvironment (line 84).



## backend/src/modules/saas/subscriptions.service.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 301 lines.

Named operations: fail (line 7); validate (line 8); termsFor (line 30); addBillingPeriod (line 33); stateOf (line 45); matchesRenewalTerms (line 50); applyRenewalLocked (line 59); transaction (line 96); createSubscriptions (line 101); catalog (line 102); updatePackage (line 103); summary (line 115); authorizeRenewalRestart (line 140); applicationStatus (line 173); action (line 236); applyVerifiedRenewal (line 279); activateDueChange (line 289).



## backend/src/modules/saas/veritas-client.js

Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.

Source length: 129 lines.

Named operations: messageFor (line 22); failure (line 23); readJson (line 25); lookupVeritas (line 40).



## backend/src/modules/search/search.controller.js

Bounded cross-entity search with role, tenant and feature filtering.

Source length: 19 lines.

Named operations: search (line 7).



## backend/src/modules/search/search.routes.js

Bounded cross-entity search with role, tenant and feature filtering.

Source length: 13 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/search/search.service.js

Bounded cross-entity search with role, tenant and feature filtering.

Source length: 170 lines.

Named operations: globalSearch (line 9).



## backend/src/modules/staff-scheduling/staff-scheduling.routes.js

Templates, conflict preview, publication, availability, leave and substitution.

Source length: 21 lines.

Named operations: run (line 8); numberId (line 9).



## backend/src/modules/staff-scheduling/staff-scheduling.service.js

Templates, conflict preview, publication, availability, leave and substitution.

Source length: 167 lines.

Named operations: fail (line 4); valid (line 5); dayPlus (line 17); today (line 18); hash (line 19); overlaps (line 20); expandRules (line 21); shiftProblems (line 34); createStaffScheduling (line 43); transaction (line 47); actor (line 48); lockStaff (line 57); audit (line 63); notify (line 64); overview (line 67); createTemplate (line 80); setTemplateEnabled (line 88); plan (line 92).

Named operations: preview (line 106); publish (line 107); saveAvailability (line 124); requestLeave (line 129); reviewLeave (line 138); substitute (line 149).



## backend/src/modules/store/store-refunds.service.js

Categories, products, stock, orders, cash settlement and recorded refunds.

Source length: 59 lines.

Named operations: fail (line 4); cents (line 16); publicRefund (line 17); createRefundService (line 18); record (line 19).



## backend/src/modules/store/store.controller.js

Categories, products, stock, orders, cash settlement and recorded refunds.

Source length: 120 lines.

Named operations: listProducts (line 8); createProduct (line 17); updateProduct (line 26); placeOrder (line 35); listMyOrders (line 44); listAllOrders (line 53); updateOrderStatus (line 62); listCategories (line 71); createCategory (line 80); updateCategory (line 89); deleteCategory (line 98).



## backend/src/modules/store/store.routes.js

Categories, products, stock, orders, cash settlement and recorded refunds.

Source length: 41 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/store/store.service.js

Categories, products, stock, orders, cash settlement and recorded refunds.

Source length: 709 lines.

Named operations: assertShop (line 10); listProducts (line 22); createProduct (line 59); updateProduct (line 89); placeOrder (line 173); listMyOrders (line 351); listAllOrders (line 396); updateOrderStatus (line 426); failure (line 449); categoryActor (line 591); assertCategory (line 602); listCategories (line 612); createCategory (line 623); updateCategory (line 642); deleteCategory (line 667).



## backend/src/modules/store/store.validator.js

Categories, products, stock, orders, cash settlement and recorded refunds.

Source length: 76 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/users/portrait.schema.js

Mounted account directory, creation, edits, status and personal profile.

Source length: 7 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/users/users.controller.js

Mounted account directory, creation, edits, status and personal profile.

Source length: 13 lines.

Named operations: listUsers (line 4); createUser (line 5); getUser (line 6); updateUser (line 7); updateStatus (line 8); getMyProfile (line 9); updateMyProfile (line 10).



## backend/src/modules/users/users.routes.js

Mounted account directory, creation, edits, status and personal profile.

Source length: 27 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/modules/users/users.service.js

Mounted account directory, creation, edits, status and personal profile.

Source length: 320 lines.

Named operations: listUsers (line 10); getUserById (line 52); createUser (line 77); updateUser (line 133); updateStatus (line 198); getMyProfile (line 218); updateMyProfile (line 260).



## backend/src/modules/users/users.validator.js

Mounted account directory, creation, edits, status and personal profile.

Source length: 48 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## backend/src/utils/auditedWrite.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 47 lines.

Named operations: writeAudit (line 6); auditedWrite (line 18); run (line 24).



## backend/src/utils/editVersions.js

Shared backend infrastructure. See architecture, security and background-operation chapters.

Source length: 13 lines.

Named operations: conflict (line 2); assertChildVersions (line 3).



## frontend/App.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 77 lines.

Named operations: App (line 21).



## frontend/src/admin/DaycareAdmin.web.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 7 lines.

Named operations: DaycareAdmin (line 4).



## frontend/src/api/client.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 239 lines.

Named operations: onSessionExpired (line 13); compactUserSnapshot (line 26); normalizedPath (line 52); isPublicAuthPath (line 56); isCredentialCheck401 (line 61).



## frontend/src/api/daycarePayments.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 26 lines.

Named operations: receivingAccounts (line 3); receiptRequests (line 4); createReceiptRequest (line 5); getReceiptRequest (line 6); cancelDaycareReceipt (line 7); verifyDaycareReceipt (line 8).



## frontend/src/api/parentApi.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 460 lines.

Named operations: getMyChildren (line 34); getMyChild (line 48); updateCareInstructions (line 62); updateEmergencyContacts (line 74); markProfileComplete (line 86); getChildAttendance (line 106); getChildReports (line 126); getDailyReport (line 151); getDaycareEvents (line 168); getDirectMessages (line 190); sendDirectMessage (line 196); markMessageAsRead (line 205); getCommunicationContacts (line 220); getStoreProducts (line 240); guardianRecordKey (line 266); getChildGuardians (line 268); requestPickupGuardian (line 276); getAnnouncements (line 291).

Named operations: placeStoreOrder (line 324); getMyOrders (line 329); getPaymentCapabilities (line 334); simulateDemoPayment (line 336); getGroups (line 346); updateChildProfile (line 363); getChildHealth (line 391); updateMyProfile (line 404); getMyBills (line 441); switchDaycareWorkspace (line 446).



## frontend/src/api/retry.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 56 lines.

Named operations: isRetryableWakeupError (line 11); installWakeupRetry (line 28).



## frontend/src/caregiver/CaregiverTerminal.web.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 930 lines.

Named operations: CaregiverTerminal (line 35); initSession (line 82); fetchWorkspace (line 101); handleLogin (line 122); handleSignOut (line 141); handleCheckIn (line 245); handleMarkAbsent (line 264); hasPickupShift (line 284); openPickupModal (line 291); handleCompletePickup (line 310).



## frontend/src/components/ConnectedTimelineNode.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 203 lines.

Named operations: ConnectedTimelineNode (line 23); getNodeColor (line 32).



## frontend/src/components/design/Motion.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 220 lines.

Named operations: MotionProvider (line 25); useReducedMotion (line 52); MotionView (line 54); MotionPressable (line 112); play (line 126); CaringBloom (line 145); pulse (line 153).



## frontend/src/components/design/System.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 1007 lines.

Named operations: Text (line 46); SoftBackground (line 112); CardGlow (line 188); BrandMark (line 204); IconButton (line 212); Header (line 251); Page (line 400); Card (line 525); Button (line 549); Field (line 616); Avatar (line 660); Badge (line 700); Section (line 730); MenuRow (line 756); Notice (line 794); tabsForRole (line 832); BottomNavigation (line 838).



## frontend/src/components/EmailVerificationCard.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 36 lines.

Named operations: EmailVerificationCard (line 7).



## frontend/src/components/HighlightCard.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 180 lines.

Named operations: HighlightCard (line 28); getCategoryConfig (line 35).



## frontend/src/components/LanguageSwitcher.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 143 lines.

Named operations: LanguageSwitcher (line 13).



## frontend/src/components/PillButton.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 141 lines.

Named operations: PillButton (line 28); getContainerStyle (line 41); getTextStyle (line 69).



## frontend/src/components/SafetyDisclaimer.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 108 lines.

Named operations: SafetyDisclaimer (line 17); getDisclaimerConfig (line 22).



## frontend/src/components/StatusBadge.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 73 lines.

Named operations: StatusBadge (line 14); getBadgeStyle (line 16).



## frontend/src/components/TopBar.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 180 lines.

Named operations: TopBar (line 17); getInitials (line 26).



## frontend/src/context/AuthContext.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 348 lines.

Named operations: extractErrorMessage (line 40); AuthProvider (line 70); clearAuthNotice (line 79); refreshUser (line 105); initializeAuth (line 123); login (line 194); logout (line 257); switchDaycare (line 275); enablePreview (line 312); useAuth (line 341).



## frontend/src/context/ChildContext.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 179 lines.

Named operations: ChildProvider (line 29); addToCart (line 86); removeFromCart (line 113); updateQuantity (line 117); clearCart (line 138); useChild (line 172).



## frontend/src/context/DesignContext.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 132 lines.

Named operations: DesignProvider (line 39); persist (line 71); markAnnouncementRead (line 72); saveGuardian (line 76); useDesign (line 127).



## frontend/src/context/LanguageContext.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 177 lines.

Named operations: hasExplicitStoredLocale (line 32); hydrateLocaleIfUnset (line 44); readStoredLocale (line 51); writeStoredLocale (line 63); applyLocaleSideEffects (line 73); syncLocaleToBackend (line 86); LanguageProvider (line 103); useLanguage (line 159).



## frontend/src/context/PackageFeaturesContext.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 21 lines.

Named operations: PackageFeaturesProvider (line 8); usePackageFeatures (line 20).



## frontend/src/hooks/useEmailAccount.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 30 lines.

Named operations: emailError (line 3); useEmailAccount (line 4); action (line 15); send (line 16); verify (line 20); toggle (line 24).



## frontend/src/hooks/useRealtime.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 11 lines.

Named operations: useRealtime (line 5).



## frontend/src/hooks/useRemoteResource.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 91 lines.

Named operations: relevantResource (line 6); useRemoteResource (line 21).



## frontend/src/i18n/dictionaries/am.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 1356 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/i18n/dictionaries/en.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 1354 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/i18n/helpers.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 273 lines.

Named operations: hasEthiopicScript (line 5); interpolate (line 9); getNestedString (line 20); translateWithDict (line 37); formatLocalizedDate (line 60); formatLocalizedTime (line 84); formatCurrencyETB (line 98); translateStatus (line 110); translateRelationship (line 151); translateMealType (line 178); translatePortion (line 192); translateMood (line 205); translateApiError (line 219).



## frontend/src/i18n/index.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 44 lines.

Named operations: normalizeLocale (line 13); getActiveLocale (line 20); setActiveLocale (line 24); getDictionary (line 28); tStatic (line 32).



## frontend/src/i18n/types.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 31 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/landing/amharic-sky-glyphs.ts

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 19 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/landing/AmharicSkyLetters.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 39 lines.

Named operations: AmharicSkyLetters (line 5).



## frontend/src/landing/ApplicationStatus.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 256 lines.

Named operations: ApplicationStatus (line 12); check (line 22).



## frontend/src/landing/AppShowcase.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 29 lines.

Named operations: AppShowcase (line 6).



## frontend/src/landing/ContactAdminModal.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 481 lines.

Named operations: supportCategoryOptions (line 29); defaultSubjectFor (line 40); ContactAdminForm (line 57); handleSubmit (line 88); ContactAdminModal (line 377); onKeyDown (line 392).



## frontend/src/landing/ContactAdminPage.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 83 lines.

Named operations: ContactAdminPage (line 10).



## frontend/src/landing/DownloadPage.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 204 lines.

Named operations: formatApkSize (line 8); DownloadPage (line 13).



## frontend/src/landing/EnrollmentCheckout.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 396 lines.

Named operations: EnrollmentCheckout (line 28); beforeUnload (line 74); preventRouteChange (line 75); preventNavigation (line 76); validateForm (line 89); persistDraft (line 113); handleContinueToPayment (line 120); finalizeRegistration (line 133).



## frontend/src/landing/HeroAtmosphere.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 143 lines.

Named operations: Cloud (line 7); HeroAtmosphere (line 20); onVisibility (line 34).



## frontend/src/landing/LandingExperience.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 118 lines.

Named operations: FeatureExplorer (line 7); onTabKey (line 20); DayRoadmap (line 52); AudienceCarousel (line 79); move (line 92); PhotoStory (line 104); LandingExperience (line 115).



## frontend/src/landing/LandingFooter.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 27 lines.

Named operations: LandingFooter (line 8).



## frontend/src/landing/LandingPage.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 218 lines.

Named operations: NurseryBackdrop (line 15); LandingPage (line 27); alignSection (line 37); update (line 51); schedule (line 56); navigateTo (line 69); openPricing (line 73).



## frontend/src/landing/LottieVerified.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 198 lines.

Named operations: LottieVerified (line 8).



## frontend/src/landing/paymentSession.ts

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 5 lines.

Named operations: canCancelPaymentSession (line 2).



## frontend/src/landing/PricingJourney.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 47 lines.

Named operations: PricingJourney (line 7).



## frontend/src/landing/PricingPage.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 203 lines.

Named operations: amount (line 29); birr (line 35); PlanArtwork (line 39); PricingPage (line 49).



## frontend/src/landing/PublicNavMenu.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 32 lines.

Named operations: PublicNavMenu (line 7).



## frontend/src/landing/SubscriptionPayment.web.tsx

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 849 lines.

Named operations: clearApplicationPayment (line 34); SubscriptionPayment (line 41); computeSeconds (line 153); onKeyDown (line 184); save (line 196); copyToClipboard (line 201); start (line 215); refresh (line 261); restart (line 290); cancelSession (line 325).



## frontend/src/landing/subscriptionRecovery.ts

Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.

Source length: 15 lines.

Named operations: consumeSubscriptionRecovery (line 2).



## frontend/src/mobile/MobileShell.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 37 lines.

Named operations: MobileShell (line 14).



## frontend/src/navigation/MainTabNavigator.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 60 lines.

Named operations: MainTabNavigator (line 23).



## frontend/src/navigation/RootNavigator.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 200 lines.

Named operations: RootNavigator (line 91); routeNotification (line 95).



## frontend/src/navigation/types.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 3 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/notifications/notificationService.native.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 367 lines.

Named operations: resolvedProjectId (line 33); ensureChannels (line 42); permission (line 53); run (line 55); getNotificationStatus (line 74); requestNotificationPermissionsOnLaunch (line 98); setupNotifications (line 106); register (line 120); unregisterNotifications (line 158); subscribeNotificationResponses (line 181); notifyIncomingMessage (line 189); seenBillingKeys (line 217); markBillingKeySeen (line 227); notifyBillingEvent (line 240); syncBillingNotifications (line 271); notifyChildActivity (line 295); reminderId (line 334); scheduleEventReminder (line 338).

Named operations: cancelEventReminder (line 358); clearAccountReminders (line 362).



## frontend/src/notifications/notificationService.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 33 lines.

Named operations: getNotificationStatus (line 13); requestNotificationPermissionsOnLaunch (line 16); setupNotifications (line 17); unregisterNotifications (line 18); subscribeNotificationResponses (line 19); notifyIncomingMessage (line 20); notifyChildActivity (line 21); notifyBillingEvent (line 26); syncBillingNotifications (line 27); scheduleEventReminder (line 28); cancelEventReminder (line 31); clearAccountReminders (line 32).



## frontend/src/portal/AccountSecurity.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 154 lines.

Named operations: AccountSecurity (line 16); handleSubmit (line 37).



## frontend/src/portal/api.ts

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 368 lines.

Named operations: currentPath (line 7); apiError (line 358).



## frontend/src/portal/ApplicationStatus.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 92 lines.

Named operations: ApplicationStatus (line 8); check (line 17); statusText (line 32).



## frontend/src/portal/auditUtils.ts

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 221 lines.

Named operations: formatTargetEntity (line 9); formatAuditAction (line 63); formatAuditDetails (line 72).



## frontend/src/portal/BiometricModals.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 952 lines.

Named operations: resolveUserName (line 52); BiometricScanVisualizer (line 55); BiometricStatusBadge (line 316); handleConnect (line 343); BiometricPickupModal (line 408); BiometricEnrollModal (line 432); handleConfirmReenrollDelete (line 547); handleStartEnroll (line 593); handleConnect (line 693); clearOccupiedSlot (line 704); scanExisting (line 736); linkExisting (line 766).



## frontend/src/portal/CaregiverPages.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 455 lines.

Named operations: CaregiverPage (line 9); submitReport (line 34); send (line 51).



## frontend/src/portal/ChatInbox.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 218 lines.

Named operations: initials (line 9); roleLabel (line 10); timeLabel (line 12); dayLabel (line 13); ChatInbox (line 15); load (line 44); openConversation (line 97); updateDraft (line 114); send (line 124).



## frontend/src/portal/chatThreads.ts

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 51 lines.

Named operations: buildChatConversations (line 18).



## frontend/src/portal/ClearSlotsPage.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 603 lines.

Named operations: ClearSlotsPage (line 19); handleConnect (line 79); handleRefreshHardware (line 102); handleScanCheck (line 118); clearHardwareSlot (line 153); revokeDbOnly (line 216); clearUnlinkedSlots (line 241); resetAllTestSlots (line 278).



## frontend/src/portal/CommunicationWorkspace.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 53 lines.

Named operations: matches (line 7); CommunicationWorkspace (line 9).



## frontend/src/portal/DailyReportComposer.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 652 lines.

Named operations: defaultWebMeals (line 20); defaultWebActivities (line 26); DailyReportPhotoGallery (line 31); DailyReportComposer (line 82); setChild (line 111); trackProcessing (line 131); resetForm (line 137); handleSubmit (line 148).



## frontend/src/portal/DashboardAttention.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 98 lines.

Named operations: DashboardAttention (line 16).



## frontend/src/portal/DaycareFinances.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 1038 lines.

Named operations: escapeHtml (line 10); formatPaymentMethodLabel (line 19); buildCareReceiptHtml (line 40); printCareReceiptDocument (line 196); DaycareFinances (line 273); loadData (line 314); handleSearch (line 339); handleGenerate (line 344); openPayModal (line 369); handleRecordPayment (line 379); openInvoiceBreakdown (line 403).



## frontend/src/portal/DaycarePaymentManagement.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 128 lines.

Named operations: getBanks (line 9); emptyBanks (line 14); emptyReview (line 15); DaycarePaymentManagement (line 18); loadSettings (line 40); loadRequests (line 41); action (line 58); update (line 59); select (line 60); decide (line 61).



## frontend/src/portal/DaycareProfilePage.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 510 lines.

Named operations: getInitials (line 70); FormField (line 81); DaycareProfilePage (line 101).



## frontend/src/portal/DeskPages.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 391 lines.

Named operations: DeskPage (line 26); close (line 113); checkIn (line 118).



## frontend/src/portal/EmailAccess.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 83 lines.

Named operations: EmailAccess (line 17); perform (line 30); send (line 31); verify (line 35); EmailSettings (line 64).



## frontend/src/portal/fingerprintPresentation.ts

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 111 lines.

Named operations: isFingerprintNotRecognized (line 1); fingerprintFailureMessage (line 11); pickupRequestError (line 61); unresolvedPickupSlot (line 73).



## frontend/src/portal/FrontDeskWorkspace.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 64 lines.

Named operations: FrontDeskWorkspace (line 8).



## frontend/src/portal/imageUpload.ts

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 52 lines.

Named operations: prepareImageUpload (line 7); readErr (line 22).



## frontend/src/portal/MessageOversight.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 52 lines.

Named operations: MessageOversight (line 7).



## frontend/src/portal/model.ts

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 480 lines.

Named operations: emptyDataset (line 35); today (line 36); dayOf (line 43); addDays (line 44); money (line 48); label (line 50); initials (line 58); localDay (line 64); localTime (line 73); attendanceStatus (line 81); metrics (line 89); count (line 99); dutyState (line 117); allowedDuty (line 124); dutyError (line 139); exportCsv (line 168); cell (line 169); makePreview (line 177).

Named operations: allowedAttendance (line 468); allowedPickup (line 475).



## frontend/src/portal/OrderHistory.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 52 lines.

Named operations: OrderHistory (line 9).



## frontend/src/portal/PackageCards.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 69 lines.

Named operations: PackageCards (line 6).



## frontend/src/portal/pages.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 2183 lines.

Named operations: find (line 39); userName (line 41); childName (line 42); groupName (line 44); search (line 45); Stat (line 49); CareAlertsCell (line 83); Overview (line 117); Analytics (line 558); Caregivers (line 744); Children (line 903); Groups (line 1098); Duties (line 1181); Attendance (line 1251); Reports (line 1449); Monitoring (line 1537); DaycareSettings (line 2003).



## frontend/src/portal/PickupVerification.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 277 lines.

Named operations: PickupVerification (line 24); run (line 103); scan (line 128); complete (line 194); switchMode (line 202); PickupPortrait (line 268).



## frontend/src/portal/PlusAnalytics.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 119 lines.

Named operations: localDay (line 17); shiftDay (line 18); reportPreset (line 19); attendanceRows (line 26); reportMoney (line 27); timestamp (line 28); escapeHtml (line 29); printableAnalytics (line 30); table (line 32); comparison (line 47); PlusAnalytics (line 49); download (line 62); print (line 66).



## frontend/src/portal/PlusBillingAutomation.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 81 lines.

Named operations: money (line 15); time (line 16); PlusBillingAutomation (line 18); loadHistory (line 28); update (line 30); body (line 31); action (line 32); check (line 33); save (line 34); run (line 35); number (line 46).



## frontend/src/portal/PlusStaffScheduling.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 90 lines.

Named operations: getWeekdays (line 13); localDay (line 14); plusDays (line 15); nextMonday (line 16); stamp (line 17); key (line 18); PlusStaffScheduling (line 20); load (line 33); perform (line 36); clearPreview (line 37); previewSchedule (line 38); publishSchedule (line 39); staffName (line 40); staffSelect (line 45).



## frontend/src/portal/Portal.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 4 lines.

Named operations: Portal (line 1).



## frontend/src/portal/Portal.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 1907 lines.

Named operations: num (line 130); options (line 131); Brand (line 133); Portal (line 161); refreshSubscription (line 216); go (line 307); change (line 318); refresh (line 367); syncPortal (line 438); submitLogin (line 453); login (line 485); signOut (line 493); open (line 504); close (line 521); mutate (line 524); upsert (line 555); save (line 563); download (line 1345).



## frontend/src/portal/PortalCharts.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 719 lines.

Named operations: areaFill (line 56); sharedPlugins (line 68); sharedScales (line 114); buildLineOptions (line 142); buildBarOptions (line 158); ModeToggle (line 174); MetricStat (line 205); ChartView (line 222); AttendanceChart (line 261); tooltipBreakdown (line 346); CenterOverviewChart (line 388).



## frontend/src/portal/portalChartsModel.ts

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 248 lines.

Named operations: normalizeDay (line 63); buildDayWindow (line 73); buildEnrollmentGrowthSeries (line 97); buildAttendanceSeries (line 176); buildReportsSeries (line 215).



## frontend/src/portal/PortalFormPage.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 774 lines.

Named operations: calcAgeDetailed (line 11); DaycareTermsPanel (line 43); FamilyEnrollmentPage (line 105); trackUpload (line 126); handleChange (line 181); handleGroupSelect (line 185); submitFamily (line 206); handleSubmit (line 239); AssignCaregiverPage (line 416); handleGroupSelect (line 424); toggleChild (line 435); AssignChildPage (line 478); AssignGroupCaregiverPage (line 499); PortalFormPage (line 521); options (line 540); field (line 541).



## frontend/src/portal/PortalGate.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 5 lines.

Named operations: PortalGate (line 2).



## frontend/src/portal/PortalGate.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 173 lines.

Named operations: GateContent (line 20); change (line 25); GateForbiddenPreview (line 91); registerWebFonts (line 97); PortalGate (line 125); synchronizeAccount (line 131).



## frontend/src/portal/previewPolicy.ts

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 11 lines.

Named operations: isPortalPreviewPath (line 2); assertLivePortalRequest (line 6).



## frontend/src/portal/ProfileDetailPage.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 754 lines.

Named operations: parseProfileFragment (line 12); FormField (line 19); PortraitHeader (line 29); ProfileDetailPage (line 79).



## frontend/src/portal/ReceiptReference.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 59 lines.

Named operations: ReceiptReference (line 5); read (line 9).



## frontend/src/portal/SetupChecklist.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 145 lines.

Named operations: getSetupSteps (line 16); SetupChecklist (line 85).



## frontend/src/portal/StaffWeekCalendar.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 47 lines.

Named operations: shiftCalendarDay (line 7); mondayOf (line 8); dateLabel (line 9); timeLabel (line 10); dutiesOnDay (line 11); StaffWeekCalendar (line 17).



## frontend/src/portal/styles.d.ts

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 7 lines.

Named operations: createPortal (line 5).



## frontend/src/portal/subscriptions.ts

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 104 lines.

Named operations: cycleLabel (line 3); offerPrice (line 7); priceLabel (line 8); dateLabel (line 9); shouldEmbedStaffScheduling (line 21); adminNavigationForFeatures (line 26); subscriptionDisplayState (line 38); packageBenefits (line 53); packageComparisonValue (line 73); featureKeyLabel (line 91); packageTierSummary (line 94).



## frontend/src/portal/SubscriptionViews.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 1079 lines.

Named operations: History (line 13); ScheduledPackageSummary (line 19); renewalResultNotice (line 34); Summary (line 41); escapeHtml (line 85); buildDaycareReportHtml (line 94); printDaycareRecords (line 208); SubscriptionNotice (line 247); DaycareSubscription (line 308); load (line 324); saveIntent (line 349); create (line 350); check (line 351); apply (line 364); restart (line 365); handleExportData (line 387); handleCancelSubscription (line 427); handleResumeSubscription (line 453).

Named operations: cancelIntent (line 480); PackageEditor (line 607); submit (line 612); PaymentReview (line 641); load (line 661); open (line 676); perform (line 686); providerLabel (line 697); PaymentSettings (line 962); save (line 969); change (line 976); ManageSubscription (line 989); submit (line 1007); OperatorSubscriptions (line 1060); loadOffers (line 1071); refreshSubscription (line 1074).



## frontend/src/portal/SuperAdmin.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 2789 lines.

Named operations: SuperAdmin (line 104); loadUserDirectory (line 153); clearSubViews (line 213); openApproveFor (line 224); navigateTo (line 238); showToast (line 243); checkSession (line 254); loadAllPlatformData (line 275); onVisible (line 319); handleLogin (line 337); handleLogout (line 361); handleSaveBroadcast (line 373); handleApproveConfirm (line 398); handleRejectConfirm (line 426); handleToggleSuspend (line 443); calculateDaysLeft (line 469); formatUptime (line 476); getInitials (line 485).

Named operations: isExpiringOrOverdue (line 495); toApplicationRecord (line 525).



## frontend/src/portal/SuperAdminMessages.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 502 lines.

Named operations: SuperAdminMessages (line 59); loadMessages (line 95); startEdit (line 129); handleSave (line 136).



## frontend/src/portal/SuperAdminRevenue.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 580 lines.

Named operations: providerLabel (line 82); cycleLabel (line 91); kindLabel (line 97); csvCell (line 104); SuperAdminRevenue (line 109); exportCsv (line 147).



## frontend/src/portal/SurfaceBoundary.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 18 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/portal/SurfaceRecovery.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 53 lines.

Named operations: recoveryWorkspace (line 8); SurfaceRecovery (line 15).



## frontend/src/portal/ui.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 921 lines.

Named operations: Icon (line 56); Button (line 73); PasswordInput (line 107); Badge (line 174); Person (line 216); Card (line 231); Empty (line 255); Table (line 276); Modal (line 385); close (line 400); openDataUrlSafe (line 452); ImageDropzone (line 482); processFile (line 518); handleDrop (line 535); handlePaste (line 545); RecordForm (line 748); trackProcessing (line 769); change (line 774).

Named operations: downloadRecords (line 894); formatCell (line 898).



## frontend/src/portal/VeritasReceiptDetails.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 111 lines.

Named operations: VeritasReceiptDetails (line 43).



## frontend/src/portal/WebMotion.web.tsx

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 45 lines.

Named operations: WebMotionProvider (line 9); PageTransition (line 19).



## frontend/src/portal/workspaceRoutes.ts

Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.

Source length: 12 lines.

Named operations: workspaceRouteFailure (line 1).



## frontend/src/screens/ai/AIGuideScreen.tsx

User-facing screen/support implementation for ai. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 586 lines.

Named operations: AIGuideScreen (line 49); mapHistoryToMessages (line 83); startNewChat (line 169); handleDeleteSession (line 180); ask (line 192).



## frontend/src/screens/attendance/AttendanceHistoryScreen.tsx

User-facing screen/support implementation for attendance. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 398 lines.

Named operations: AttendanceHistoryScreen (line 33); formatDate (line 78); formatTime (line 81); getEventBadge (line 83); getEventIcon (line 96).



## frontend/src/screens/auth/ChildProfileWizardScreen.tsx

User-facing screen/support implementation for auth. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 2103 lines.

Named operations: uid (line 116); ageFromDOB (line 118); Chip (line 148); InlineField (line 173); StepIndicator (line 216); StepHeader (line 280); StepChildInfo (line 319); StepAllergies (line 888); isSelected (line 900); toggleAllergen (line 904); addCustomAllergy (line 917); setNoAllergies (line 929); allergenDisplayText (line 941); StepMedical (line 1296); addMed (line 1308); StepEmergency (line 1440); addContact (line 1443); removeContact (line 1451).

Named operations: updateContact (line 1455); StepCareNotes (line 1539); ChildProfileWizardScreen (line 1600); scrollTop (line 1684); validateStep (line 1687); handleNext (line 1708); handleBack (line 1720); handleFinish (line 1726); renderStep (line 1817).



## frontend/src/screens/auth/ForgotPasswordScreen.tsx

User-facing screen/support implementation for auth. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 124 lines.

Named operations: ForgotPasswordScreen (line 17); submit (line 27).



## frontend/src/screens/auth/LoginScreen.tsx

User-facing screen/support implementation for auth. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 244 lines.

Named operations: LoginScreen (line 26); handleSignIn (line 36); RegisterScreen (line 222).



## frontend/src/screens/auth/OnboardingScreen.tsx

User-facing screen/support implementation for auth. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 151 lines.

Named operations: OnboardingScreen (line 10).



## frontend/src/screens/auth/OTPScreen.tsx

User-facing screen/support implementation for auth. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 235 lines.

Named operations: OTPScreen (line 14); handleResetPassword (line 30).



## frontend/src/screens/auth/SplashScreen.tsx

User-facing screen/support implementation for auth. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 100 lines.

Named operations: SplashScreen (line 10).



## frontend/src/screens/calendar/CalendarScreen.tsx

User-facing screen/support implementation for calendar. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 251 lines.

Named operations: CalendarScreen (line 23); change (line 45).



## frontend/src/screens/calendar/EventDetailScreen.tsx

User-facing screen/support implementation for calendar. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 144 lines.

Named operations: EventDetailScreen (line 26).



## frontend/src/screens/finances/BillingReminderPreferences.tsx

User-facing screen/support implementation for finances. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 98 lines.

Named operations: BillingReminderPreferences (line 10); save (line 46).



## frontend/src/screens/finances/ParentBillsScreen.tsx

User-facing screen/support implementation for finances. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 381 lines.

Named operations: ParentBillsScreen (line 25).



## frontend/src/screens/health/HealthNoticesScreen.tsx

User-facing screen/support implementation for health. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 328 lines.

Named operations: HealthNoticesScreen (line 33); formatDateTime (line 81); getSeverityTone (line 84).



## frontend/src/screens/home/HomeScreen.tsx

User-facing screen/support implementation for home. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 937 lines.

Named operations: HomeScreen (line 66); formatAge (line 79); formatEventTime (line 110); localDay (line 125); report (line 221); HomeDaycareSwitcher (line 824); handleSelect (line 841).



## frontend/src/screens/messages/AnnouncementDetailScreen.tsx

User-facing screen/support implementation for messages. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 67 lines.

Named operations: AnnouncementDetailScreen (line 15).



## frontend/src/screens/messages/CaregiverChatScreen.tsx

User-facing screen/support implementation for messages. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 351 lines.

Named operations: CaregiverChatScreen (line 30); changeInput (line 122); handleSend (line 135); formatMessageTime (line 162).



## frontend/src/screens/messages/MessagesScreen.tsx

User-facing screen/support implementation for messages. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 286 lines.

Named operations: MessagesScreen (line 40); formatTime (line 100).



## frontend/src/screens/payments/ReceiptPaymentCard.tsx

User-facing screen/support implementation for payments. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 248 lines.

Named operations: failure (line 10); requestKey (line 19); amount (line 20); ReceiptPaymentCard (line 23); calc (line 59); cancelSession (line 68); action (line 90); chooseScreenshot (line 111).



## frontend/src/screens/profile/AccountScreens.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 750 lines.

Named operations: OrdersScreen (line 35); paymentDisplayLabel (line 63); getStatusTone (line 74); formatStatus (line 91); NotificationsScreen (line 344); SecurityScreen (line 609); save (line 622).



## frontend/src/screens/profile/AddGuardianScreen.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 141 lines.

Named operations: AddGuardianScreen (line 23); save (line 37).



## frontend/src/screens/profile/AuthorizedGuardiansScreen.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 167 lines.

Named operations: AuthorizedGuardiansScreen (line 23).



## frontend/src/screens/profile/ChildProfileScreen.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 361 lines.

Named operations: ChildProfileScreen (line 32); formatAge (line 64).



## frontend/src/screens/profile/GuardianDetailsScreen.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 130 lines.

Named operations: GuardianDetailsScreen (line 23).



## frontend/src/screens/profile/HelpSupportScreen.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 14 lines.

Named operations: HelpSupportScreen (line 5).



## frontend/src/screens/profile/NativeDailyReport.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 760 lines.

Named operations: label (line 26); emptyMeal (line 27); defaultMeals (line 33); emptyActivity (line 38); defaultActivities (line 47); pickReportImage (line 51); OptionalPhotoPicker (line 67); Choices (line 117); NativeDailyReportScreen (line 145); reset (line 172); save (line 185); NativeReportHistory (line 573); StaffReportDetailScreen (line 640).



## frontend/src/screens/profile/ParentProfileScreen.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 234 lines.

Named operations: ParentProfileScreen (line 28); handleSave (line 45); handleExportData (line 76).



## frontend/src/screens/profile/PickupVerificationScreen.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 177 lines.

Named operations: PickupVerificationScreen (line 26).



## frontend/src/screens/profile/ProfileScreen.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 422 lines.

Named operations: ProfileScreen (line 41); handleEnablePush (line 72).



## frontend/src/screens/profile/reportDraft.ts

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 99 lines.

Named operations: reportToday (line 23); reportPayload (line 30).



## frontend/src/screens/profile/StaffScreens.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 437 lines.

Named operations: useAssigned (line 29); StaffHomeScreen (line 38); StaffReportsScreen (line 249); StaffHistory (line 270); StaffComposeScreen (line 279); StaffHealthComposeScreen (line 286); StaffAccountScreen (line 404).



## frontend/src/screens/profile/WorkspaceScreen.tsx

User-facing screen/support implementation for profile. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 51 lines.

Named operations: WorkspaceScreen (line 10).



## frontend/src/screens/reports/data.ts

User-facing screen/support implementation for reports. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 223 lines.

Named operations: filterReports (line 211).



## frontend/src/screens/reports/FullDailyReportScreen.tsx

User-facing screen/support implementation for reports. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 530 lines.

Named operations: FullDailyReportScreen (line 42); formatDate (line 71).



## frontend/src/screens/reports/ReportsHistoryScreen.tsx

User-facing screen/support implementation for reports. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 241 lines.

Named operations: ReportsHistoryScreen (line 26); formatDate (line 53).



## frontend/src/screens/reports/ReportsScreen.tsx

User-facing screen/support implementation for reports. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 281 lines.

Named operations: ReportsScreen (line 24); formatDate (line 103).



## frontend/src/screens/store/catalog.ts

User-facing screen/support implementation for store. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 5 lines.

Named operations: formatMoney (line 3).



## frontend/src/screens/store/CheckoutScreen.tsx

User-facing screen/support implementation for store. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 608 lines.

Named operations: CheckoutScreenContent (line 37); chooseScreenshot (line 95); handlePlaceOrder (line 116); CheckoutScreen (line 605).



## frontend/src/screens/store/DaycareStoreScreen.tsx

User-facing screen/support implementation for store. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 310 lines.

Named operations: formatMoney (line 30); DaycareStoreScreenContent (line 33); inCart (line 45); DaycareStoreScreen (line 309).



## frontend/src/screens/store/OrderConfirmationScreen.tsx

User-facing screen/support implementation for store. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 203 lines.

Named operations: OrderConfirmationScreen (line 22).



## frontend/src/screens/store/PaymentVerificationScreen.tsx

User-facing screen/support implementation for store. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 56 lines.

Named operations: PaymentVerificationScreen (line 8); pay (line 16).



## frontend/src/screens/store/ProductThumbnail.tsx

User-facing screen/support implementation for store. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 60 lines.

Named operations: ProductThumbnail (line 5).



## frontend/src/screens/store/ShopAccess.tsx

User-facing screen/support implementation for store. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 13 lines.

Named operations: ShopAccess (line 5).



## frontend/src/screens/store/ShoppingCartScreen.tsx

User-facing screen/support implementation for store. Follow its API calls to the matching backend feature; a screen file is not itself authorization.

Source length: 143 lines.

Named operations: ShoppingCartScreenContent (line 21); ShoppingCartScreen (line 142).



## frontend/src/services/aiService.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 37 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/services/authService.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 82 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/services/biometricSerial.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 606 lines.

Named operations: serialMsg (line 10); nextAvailableSlot (line 31).



## frontend/src/services/childrenService.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 110 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/services/eventsService.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 49 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/services/messagesService.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 64 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/services/realtime.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 157 lines.

Named operations: realtimeUrl (line 31); url (line 41); publish (line 45); connect (line 49); schedule (line 110); subscribeRealtime (line 116); sendTyping (line 152).



## frontend/src/services/reportsService.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 82 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/services/storeService.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 23 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/super-admin/SuperAdmin.web.tsx

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 7 lines.

Named operations: SuperAdmin (line 4).



## frontend/src/theme/assets.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 14 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/theme/logoArtwork.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 2 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/theme/tokens.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 147 lines.

Named operations: getFontFamily (line 69).



## frontend/src/types/daycarePayments.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 32 lines.

Named operations: receiptStatusLabel (line 20); paymentProvenanceLabel (line 26).



## frontend/src/types/index.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 311 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/types/svg.d.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 6 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



## frontend/src/utils/backendWakeup.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 70 lines.

Named operations: resolveHealthUrl (line 10); pingBackendWakeup (line 15); initFrontendBackendWakeup (line 32); handleVisibility (line 43).



## frontend/src/utils/billingDates.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 13 lines.

Named operations: addisCalendarDay (line 1); invoiceIsOverdue (line 8).



## frontend/src/utils/cart.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 14 lines.

Named operations: clampQuantity (line 2).



## frontend/src/utils/contact.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 19 lines.

Named operations: contactError (line 3).



## frontend/src/utils/host.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 109 lines.

Named operations: getDevServerHost (line 14); getApiBaseUrl (line 59); getWebPortalUrl (line 94).



## frontend/src/utils/password.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 40 lines.

Named operations: utf8ByteLength (line 3); validatePasswordChange (line 15).



## frontend/src/utils/pickup.ts

Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.

Source length: 16 lines.

Named operations: pickupSteps (line 3).



## hardware/arduino-fingerprint/ankelba_fingerprint/ankelba_fingerprint.ino

Arduino device-side source. See chapter 12; physical behavior requires hardware verification.

Source length: 180 lines.

No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.



# Appendix E. Tests and operational scripts

Test names below are source declarations, not newly executed results. Dynamically generated/nested cases can make a test runner report a different total. Test helpers, UI fixtures, seeds and maintenance scripts are listed too, because they explain development and operational behavior. Do not execute destructive maintenance, seed or database scripts against production merely because they appear in this index.

## backend/scripts/account-recovery.test.cjs

- account recovery uses encrypted local delivery and independent tenant credentials — line 83.



## backend/scripts/ai-privacy.test.cjs

- AI external context honors consent and excludes child/classroom identifiers — line 4.



## backend/scripts/ai-provider-reliability.test.cjs

- invalid primary model is quarantined while fallback succeeds and next request skips it — line 18.

- rate limit respects cooldown without retrying or fanning out; recovers after cooldown — line 32.

- auth rejection stops all attempts and changing credentials resets the circuit — line 49.

- malformed JSON, empty content and truncated responses never become successful guidance — line 66.

- timeout budget bounds all attempts and concurrent callers cannot flood the provider — line 94.



## backend/scripts/ai-sessions.test.cjs

- AI saved sessions persist threads, feed multi-turn context, enforce parent isolation, and support deletion — line 6.



## backend/scripts/auth-rate-limit.test.cjs

- production credential throttling does not count or block authenticated session checks and logout — line 5.



## backend/scripts/auth-security.test.cjs

- preview fails closed for missing, malformed or unselected encryption keys — line 11.

- reset links use an exact trusted origin with no path, query, fragment or credentials — line 22.

- key rotation decrypts existing ciphertext only while its old key is retained — line 32.

- authenticated encryption rejects altered principals, purposes and noncanonical envelopes — line 46.

- local inbox rejects unsafe environments and accepts only explicit metadata or message commands — line 60.



## backend/scripts/auth-test-inbox.cjs

Operational/helper script. File topic: auth test inbox. Inspect its input/environment and target selection before execution.

Named operations: parseArguments (line 5); assertLocalPreview (line 14); main (line 23).



## backend/scripts/backup-restore.test.cjs

- CLI binaries pg_dump and pg_restore are discoverable — line 13.

- database backup, isolated restoration, and multi-tenant reconciliation pass completely — line 20.



## backend/scripts/biometric-device-integration.test.cjs

- Biometric device management: slots, R307S enrollment, and pickup identification — line 23.



## backend/scripts/biometric-multidaycare-reset.test.cjs

- Multi-daycare shared sensor slot linking and guardian biometric revocation — line 24.



## backend/scripts/biometric-security.test.cjs

- enrollment accepts slot metadata but rejects raw reference data and invalid identifiers — line 9.

- scanner lookup is rate limited independently per authenticated staff account — line 23.



## backend/scripts/bootstrap-platform-owner.cjs

Operational/helper script. File topic: bootstrap platform owner. Inspect its input/environment and target selection before execution.

Named operations: parseArguments (line 8); main (line 21).



## backend/scripts/cleanup-interrupted-ui-fixture.cjs

Operational/helper script. File topic: cleanup interrupted ui fixture. Inspect its input/environment and target selection before execution.

Named operations: run (line 7).



## backend/scripts/daycare-auth-app.test.cjs

- application wiring enforces single unified authentication and ignores retired preview toggle — line 113.



## backend/scripts/daycare-auth-config.test.cjs

- preview remains off without an explicit opt-in — line 8.

- only explicit development and test environments may enable the preview — line 17.

- session lifetime accepts only bounded integer seconds — line 30.

- preview origins are canonical exact origins with no wildcard or URL credentials — line 38.



## backend/scripts/daycare-auth-races.test.cjs

- login and deactivation serialize so a new session cannot escape revocation — line 80.

- login waiting behind deactivation cannot issue a session after the account is disabled — line 102.

- login audit failure rolls back its session and returns no database details — line 121.

- missing preview storage fails safely without issuing a legacy session — line 140.



## backend/scripts/daycare-auth.test.cjs

- authentication database guard refuses application, maintenance and unowned database names — line 101.

- authentication preview defaults off and rejects unsafe activation or origin configuration — line 108.

- daycare authentication and provisioning isolate accounts and revoke access — line 123.



## backend/scripts/daycare-deletion.test.cjs

- operator deletion retains history, denies tenant actors and prevents resurrection — line 9.



## backend/scripts/daycare-export-data.test.cjs

- Daycare exportData returns full archive with valid schema columns — line 8.



## backend/scripts/daycare-lifecycle-qa.test.cjs

- SaaS exact paid-through boundary preserves care and existing debt resolution without inventing renewal — line 7.

- care invoice overdue state follows Addis Ababa dates, not the connection timezone, and is read-only — line 30.



## backend/scripts/daycare-receipt-extractor.test.cjs

- CBE reads the complete official QR link, including an embedded legacy suffix — line 8.

- CBE QR pointing to a different domain and invalid image data produce no proof — line 17.

- Telebirr transaction reference is read by local OCR from a JPEG screenshot — line 24.

- OCR prioritizes labelled references and leaves ambiguous receipts for manual entry — line 37.

- Abyssinia uses an explicitly labelled or entered suffix, never an unrelated number — line 44.



## backend/scripts/daycare-receipts-independent-qa.test.cjs

- new physical cash receipts preserve cash provenance and cannot impersonate bank evidence — line 23.

- concurrent first receiving settings saves preserve one reviewed version instead of silently overwriting — line 44.

- Standard existing care fees use captured daycare receiver and invoice timing; local SaaS test mode cannot weaken receipt checks — line 55.

- a concurrent cash balance change preserves confirmed bank money for reconciliation without double settlement or intra-tenant claim reuse — line 82.



## backend/scripts/daycare-receipts-ledger-qa.test.cjs

- shared-ledger migration preserves legacy manual provenance and hides cross-purpose claims from runtime roles — line 36.

- shared-ledger migration refuses cross-purpose historical reuse and rolls back without rewriting payment evidence — line 63.



## backend/scripts/daycare-receipts-service.test.cjs

- daycare receipts use strict evidence, preserve money through races and share permanent claims — line 8.



## backend/scripts/daycare-users-unit.test.cjs

- failed user transaction discards a connection when rollback also fails — line 23.

- successful user transaction commits and releases a reusable connection — line 35.

- failed user transaction preserves the work error after successful rollback — line 49.

- failed commit discards the connection when its cleanup rollback fails — line 60.



## backend/scripts/deploy-neon.cjs

Operational/helper script. File topic: deploy neon. Inspect its input/environment and target selection before execution.

Named operations: main (line 19).



## backend/scripts/deployment-database.test.cjs

- fresh production migrations create required roles without a default admin password — line 6.

- provisionSuperAdmin inserts an initial active super_admin once and skips duplicates — line 21.



## backend/scripts/deployment.test.cjs

- addon URL credentials are never used for tenant/control runtime pools — line 11.

- split local database settings remain supported — line 27.

- website deep links work while missing API/assets stay 404 — line 34.

- package start script uses production bootstrap when NODE_ENV=production — line 58.

- production CORS allows same-origin web assets/API and rejects foreign API origins with 403 — line 66.

- Android APK download streams with attachment, no-transform, and Range support — line 136.



## backend/scripts/email-delivery.test.cjs

- SMTP requires TLS, uses server sender, and rejects unaccepted mail — line 11.

- Email codes, transactional events, recipient authorization, retries and restricted roles — line 19.



## backend/scripts/endpoint-authorization.test.cjs

- every mounted legacy API route rejects missing/invalid sessions and forbidden roles — line 11.



## backend/scripts/essential-security.test.cjs

- essential security with separate restricted PostgreSQL logins — line 12.



## backend/scripts/family-registration-portrait.test.cjs

- registration retains parent portraits and the selected care fee through validation — line 11.

- family portrait persists, enrollment uses the saved guardian, and failed registration rolls back — line 27.



## backend/scripts/financial-authorization.test.cjs

- private invoices require child-linked parents and cannot cross daycare/database boundaries — line 4.



## backend/scripts/foundation.test.cjs

- database guard rejects application, maintenance and unowned targets — line 198.

- historical chain without the repair reproduces the original clean-install failure — line 207.

- fresh standard setup installs onboarding and scoped security storage without manual preparation — line 219.

- upgrade and rollback preserve all legacy rows, credentials, ownership and migration history — line 407.

- repair and security storage preserve an existing 016 database and append only new history — line 431.

- repair fills a missing onboarding column and its targeted rollback retains the values — line 452.

- incompatible legacy onboarding columns stop the repair without rewriting data — line 473.

- normalized-email conflicts stop upgrades atomically without rewriting accounts — line 497.



## backend/scripts/health-realtime-notification.test.cjs

Operational/helper script. File topic: health realtime notification.test. Inspect its input/environment and target selection before execution.



## backend/scripts/helpers/auth-app-worker.cjs

Operational/helper script. File topic: auth app worker. Inspect its input/environment and target selection before execution.

Named operations: shutdown (line 18).



## backend/scripts/helpers/auth-security-fixtures.cjs

Operational/helper script. File topic: auth security fixtures. Inspect its input/environment and target selection before execution.

Named operations: securityConfig (line 11); finishMfa (line 17).



## backend/scripts/helpers/auth-test-database.cjs

Operational/helper script. File topic: auth test database. Inspect its input/environment and target selection before execution.

Named operations: assertTestDatabaseName (line 39); assertTestConnection (line 46); withIsolatedDatabase (line 52); withOperationalDatabase (line 96); withCurrentDatabase (line 97).



## backend/scripts/helpers/strict-test-environment.cjs

Operational/helper script. File topic: strict test environment. Inspect its input/environment and target selection before execution.



## backend/scripts/legacy-auth-inbox.cjs

Operational/helper script. File topic: legacy auth inbox. Inspect its input/environment and target selection before execution.

Named operations: main (line 6).



## backend/scripts/mfa-auth.test.cjs

- TOTP follows RFC 6238 SHA1 vectors with six digits and accepts delta zero — line 82.

- MFA encryption authenticates the factor, principal, tenant, purpose, key and ciphertext — line 98.

- MFA enrollment, challenges, proof limits and sessions use isolated databases — line 118.



## backend/scripts/multi-daycare-parent-isolation.test.cjs

- multi-daycare parent email works seamlessly with strict tenant data isolation — line 43.



## backend/scripts/multilingual-ai-and-notifications.test.cjs

- backend i18n message catalog supports en and am with matching keys and rejects om fallback to en — line 20.

- AI Guide enforces medical safety redirect and plain-language fallback in Amharic and English — line 37.

- Localized Amharic subscription reminder and billing email templates render without unreplaced placeholders — line 112.



## backend/scripts/native-report-flow.test.cjs

- native report draft survives validation, database save and parent/admin read with all care entries — line 20.



## backend/scripts/phase1-legacy-auth.test.cjs

- phase one legacy authentication closes public bypasses and revokes stale access at migration013 — line 124.



## backend/scripts/phase1-payments.test.cjs

- existing payment status remains readable by its parent — line 87.

- reading a payment still rejects another parent — line 93.

- mounted endpoints return unavailable instead of acknowledging a payment — line 99.



## backend/scripts/phase2-daycare-isolation.test.cjs

- phase two: daycare isolation and permission enforcement — line 137.



## backend/scripts/phase3-child-safety.test.cjs

- Phase 3: Child Profile Protection & Safety Record Integrity — line 159.



## backend/scripts/phase4-attendance-frontdesk.test.cjs

- Phase 4: Attendance, Front-Desk Shifts & Verified Pickup Transitions — line 153.



## backend/scripts/phase5-reports-health-metrics.test.cjs

- Phase 5: Daily Reporting, Health Observations & Metrics Reconciliation — line 156.



## backend/scripts/phase6-communication-audiences.test.cjs

- Phase 6 — Communication, Announcements, Alerts & Audiences (B12, F07, F13) — line 129.



## backend/scripts/platform-auth.test.cjs

- platform credential parsing rejects legacy/daycare namespaces and conflicting cookies — line 85.

- bootstrap input is explicit and rejects unsafe credential lengths — line 96.

- first platform owner bootstrap is serialized, audited and never overwrites existing accounts — line 107.

- owner bootstrap rolls back the account if mandatory audit persistence fails — line 135.

- platform HTTP authentication requires MFA, isolates its namespace and rechecks live status — line 149.



## backend/scripts/platform-support-and-daycare-profile.test.cjs

- daycare full profile details and platform support messages enforce runtime isolation and end-to-end inbox updates — line 8.



## backend/scripts/plus-analytics.test.cjs

- analytics validates real calendar dates, bounds ranges and keeps monetary comparisons exact — line 6.

- attendance groups actual recorded child-days across calendar weeks and months with clipped edges — line 16.

- Plus analytics reconcile actual periods, isolate tenants and record genuine occupancy changes — line 27.



## backend/scripts/plus-billing-automation.test.cjs

- billing fee calculations use exact cents, require positive fees and Addis Ababa calendar dates — line 7.

- Plus billing previews, concurrent invoice runs, reminders, opt-in, retries and isolation persist correctly — line 15.



## backend/scripts/plus-billing-preferences.test.cjs

- billing email preference is private to an active parent in the authenticated daycare and preserves other notification choices — line 5.



## backend/scripts/plus-package-access.test.cjs

- Plus capabilities are explicit, paid-period aware and cannot be added to Standard terms — line 7.

- Standard cannot create shop sales; existing orders retain audited cash settlement after downgrade — line 23.



## backend/scripts/plus-release-readiness.cjs

Operational/helper script. File topic: plus release readiness. Inspect its input/environment and target selection before execution.

Named operations: present (line 7); all (line 8); run (line 9).



## backend/scripts/plus-shop-refunds.test.cjs

- cash refund records preserve original receipts, isolate tenants and restore stock once — line 6.



## backend/scripts/plus-staff-scheduling.test.cjs

- weekly shifts use Addis Ababa time, bound overnight duration and detect conflicts — line 7.

- reviewed schedules, leave and substitutions preserve scoped duties and reject duplicate or cross-tenant changes — line 20.



## backend/scripts/plus-ui-acceptance-check.cjs

Operational/helper script. File topic: plus ui acceptance check. Inspect its input/environment and target selection before execution.

Named operations: run (line 4); request (line 9); expect (line 10).



## backend/scripts/plus-ui-acceptance-fixture.cjs

Operational/helper script. File topic: plus ui acceptance fixture. Inspect its input/environment and target selection before execution.

Named operations: run (line 20); replace (line 68); stop (line 93).



## backend/scripts/portal.test.cjs

- duty assignment rejects overlap, invalid duration and inactive staff — line 37.

- staff is limited to active shift scope and simultaneous check-in is serialized — line 43.

- checkout requires authorization and actual manual identity confirmation — line 48.

- concurrent pickups create one checkout, verification and audit record — line 59.

- snapshot forbids parents and does not expose password or biometric reference data — line 66.

- revocation and expired shifts immediately prevent desk operations — line 72.

- HTTP routes reject unauthenticated, parent and deactivated accounts — line 78.



## backend/scripts/production-hardening.test.cjs

- new passwords require eight characters without bcrypt UTF-8 truncation — line 10.

- cancellation authenticates the owner and cannot erase submitted money — line 18.

- only one instance can hold the database lease; release allows takeover — line 42.



## backend/scripts/profile-reliability.test.cjs

- Backend phase 1: security revisions and atomic profile saves — line 6.



## backend/scripts/provision-super-admin.cjs

Operational/helper script. File topic: provision super admin. Inspect its input/environment and target selection before execution.

Named operations: provisionSuperAdmin (line 9); main (line 47).



## backend/scripts/push-notifications.test.cjs

- push events are transactionally queued for intended guardians and never cross daycares — line 6.

- 059 adds health classification when 058 was already installed and is safe to reapply — line 103.

- in-app pickup notifications appear for linked parents and clear on read_pickup_id — line 116.

- 075 delivers pushes across health, attendance absent, alerts, events, care receipts, orders, multi-day due reminders, and respects billing preferences and tenant RLS — line 197.



## backend/scripts/realtime.test.cjs

- message invalidations never include message or health record contents — line 12.

- live events are authenticated, tenant-scoped and contain no message body — line 25.

- only relevant successful-write domains are considered for tenant refresh — line 86.

- a socket without valid authentication cannot subscribe — line 98.

- externalized realtime bus fans out pickup and message events across hubs and runCoordinatedJob locks workers — line 112.



## backend/scripts/seed_demo_accounts.js

Operational/helper script. File topic: seed demo accounts. Inspect its input/environment and target selection before execution.

Named operations: seed (line 6).



## backend/scripts/seed_parent_data.js

Operational/helper script. File topic: seed parent data. Inspect its input/environment and target selection before execution.

Named operations: seedParentData (line 6).



## backend/scripts/setup-runtime-roles.cjs

Operational/helper script. File topic: setup runtime roles. Inspect its input/environment and target selection before execution.

Named operations: identifier (line 15); setupRuntimeRoles (line 19); main (line 36).



## backend/scripts/shop-product-images.test.cjs

- create/update accept uploaded pictures, old web pictures and removal — line 8.

- create/update reject unsafe, malformed and excessive image values — line 15.

- product image persists through create, catalog reload, replacement and removal — line 22.



## backend/scripts/start-production.cjs

Operational/helper script. File topic: start production. Inspect its input/environment and target selection before execution.

Named operations: isTransientDbError (line 21); sleep (line 22); resolveIpv4Fallback (line 24); logDnsDiagnostics (line 44); applyResolvedHost (line 56); tryConnectSelectOne (line 67); waitForDatabase (line 79); runStepWithRetry (line 114); boot (line 126).



## backend/scripts/start.cjs

Operational/helper script. File topic: start. Inspect its input/environment and target selection before execution.



## backend/scripts/stop-plus-ui-acceptance.cjs

Operational/helper script. File topic: stop plus ui acceptance. Inspect its input/environment and target selection before execution.

Named operations: run (line 9).



## backend/scripts/subscription-access.test.cjs

- expired subscriptions block operational writes while preserving safety and reads — line 15.

- active and legacy subscriptions can write; expiry is evaluated at request time — line 27.



## backend/scripts/subscription-bank-switch.test.cjs

- bank adapter uses correct suffix fields, preserves case, and rejects unsafe receipt URLs — line 12.

- each bank requires complete matching evidence and CBE URLs must bind the returned reference — line 30.

- separate bank settings, immutable sessions, legacy review and reference reuse work in persisted records — line 48.

- SaaS verification preserves distinct modern CBE case while blocking exact and historical aliases before lookup — line 112.

- Telebirr remains configurable with a normalized phone and strict receipt matching — line 143.

- local name-and-amount matching still claims receipt aliases and prevents transaction reuse — line 173.



## backend/scripts/subscription-ledger-migration.test.cjs

- ledger migration refuses conflicting historical claims and preserves verified evidence — line 8.

- ledger migration refuses confirmed historical payments without a reference — line 34.

- legacy references are protected across formatting while modern CBE identifiers remain case sensitive — line 49.

- ambiguous normalized historical aliases abort migration instead of selecting a payment — line 104.



## backend/scripts/subscription-operations-integration.test.cjs

- numeric receipt references are extracted for independent verification — line 10.

- reminder queue and platform statistics use persisted subscription state — line 14.



## backend/scripts/subscription-overdue-restart.test.cjs

- overdue restart is bound to one tenant and stays restricted until payment — line 18.



## backend/scripts/subscription-paid-flow-integration.test.cjs

- paid signup, approval and verified renewal use durable isolated records — line 14.



## backend/scripts/subscription-payments-unit.test.cjs

- payment session secret is a high entropy bearer checked against its hash — line 8.

- preserves case sensitive CBE receipt tokens and URLs — line 15.

- only complete matching provider evidence can verify a payment — line 22.

- Veritas uses provider-specific endpoint and failed envelopes stay unverified — line 34.

- receipt OCR provides candidate references, never treats them as verified — line 43.

- reconciliation records evidence and does not process a transfer — line 65.

- reconciliation refuses payments on active applications — line 76.

- recovery sends the secret only to the stored email and does not return it to the operator — line 83.

- failed recovery email rolls back the secret rotation — line 95.

- payment sessions snapshot the operator-configured account and package terms — line 103.

- renewal recovery requires the original token and matching daycare — line 124.



## backend/scripts/subscription-reminders.test.cjs

- reminders are queued once per period (3-day warning + overdue alert) and sent to the current admin — line 6.

- delivery failure is retried and stale period is not sent — line 38.

- delivery failure marks reminder as failed when attempts reach cap — line 51.

- email worker is unavailable without complete SMTP settings — line 67.



## backend/scripts/subscription-runtime-roles.test.cjs

- restricted runtime roles enforce child capacity and record subscription payment reviews — line 8.



## backend/scripts/subscription-scheduled-changes.test.cjs

- next-period terms preserve paid access, bind verified money, and activate once with current capacity/status checks — line 9.



## backend/scripts/subscription-verification-match.test.cjs

- automatic verification requires trusted success, amount, receiver name, account, reference and date — line 6.

- name-and-amount testing is explicit, development-only and never accepts provider failure — line 23.

- modern CBE receiver/amount fields match without inventing missing status or currency — line 38.

- live verification excludes bank fees, enforces session timeframe, and reports explicit mismatch reasons + extracted data — line 51.



## backend/scripts/tenant-integrity-audit.cjs

Operational/helper script. File topic: tenant integrity audit. Inspect its input/environment and target selection before execution.



## backend/scripts/tenant-integrity.test.cjs

- Tenant relationship constraints reject direct SQL cross-tenant writes — line 6.



## backend/scripts/tenant-pool.test.cjs

- automatic transactions on one checked-out client cannot interleave — line 19.

- failed rollback destroys the pooled connection — line 32.

- context failure rolls back before returning the connection — line 38.

- open transactions and premature release destroy connections — line 45.

- work without tenant context explicitly clears both database settings — line 59.



## backend/scripts/ui-acceptance-fixture.cjs

Operational/helper script. File topic: ui acceptance fixture. Inspect its input/environment and target selection before execution.

Named operations: finish (line 173).



## backend/scripts/verify-backup.cjs

Operational/helper script. File topic: verify backup. Inspect its input/environment and target selection before execution.

Named operations: findBinary (line 20); runBackupVerification (line 66).



## backend/scripts/verify-email.cjs

Operational/helper script. File topic: verify email. Inspect its input/environment and target selection before execution.



## backend/scripts/veritas-client.test.cjs

- HTTP failures are classified before parsing HTML and never expose secrets — line 7.

- successful JSON needs explicit success; malformed responses remain unverified — line 16.

- client retains complete provider evidence and does not retry or follow redirects — line 26.

- timeouts and connection errors are distinct, safe failures — line 38.



## frontend/scripts/auth-session.test.cjs

- translateApiError maps 401 credential failures to invalidCredentials instead of session expired — line 51.

- translateApiError keeps session-expired 401 mapped to unauthorized — line 61.

- apiClient skips bearer token on login, avoids session expiry on credential 401, and caches native SecureStore reads — line 67.

- validatePasswordChange enforces current password, length, UTF-8 byte limit, difference, and match in en and am — line 150.

- installWakeupRetry retries 503 wakeup errors and GET network drops without retrying unsafe POST network drops — line 162.

- realtimeUrl converts https/http API URLs cleanly without mutating URL setters — line 188.

- translateApiError maps 503 wakeup errors and 429 rate-limit errors cleanly in en and am — line 198.



## frontend/scripts/biometric-serial.test.cjs

- clearing a slot sends only that slot and requires its exact acknowledgment — line 13.

- slot suggestions skip database and sensor occupancy without overwriting — line 30.

- multiple previously authorized ports require an explicit scanner selection — line 35.

- serial lines are buffered across chunks and multiple fast responses — line 47.

- timed out listeners do not consume the next response — line 54.

- disconnect immediately rejects a pending scanner operation — line 61.

- failed port cleanup is reported instead of claiming a clean disconnect — line 67.

- an immediate scanner response is not lost and enrollment must confirm the correct slot — line 72.

- malformed matches fail and connection loss is not reported as ready — line 81.

- unmatched, cancelled and sensor errors do not become successful scans — line 89.

- a port is ready only after the sensor responds to STATUS — line 98.

- scanner capacity limits enrollment and invalid capacity fails connection — line 114.

- disconnect releases the read stream before closing so the same port can reconnect — line 124.

- openPort recovers already-open ports and exposes clear diagnostics on busy COM errors — line 158.



## frontend/scripts/fingerprint-presentation.test.cjs

- scanner communication failures are distinguished from fingerprint quality — line 15.

- unauthorized pickup requests identify the session rather than the scanner — line 26.

- pickup offers existing-fingerprint recovery only for an unlinked slot — line 35.



## frontend/scripts/i18n-completeness.test.cjs

- en and am dictionaries have identical key structure with non-empty translations — line 70.

- Amharic dictionary uses genuine Ethiopic script and system excludes Oromic — line 96.

- Menbere font TTF assets and LanguageContext storage isolation exist on disk — line 107.

- i18n helpers localize statuses, ETB currency, dates, and API errors for en and am — line 129.



## frontend/scripts/image-upload.test.cjs

- local images are resized and encoded; transparency uses WebP — line 30.

- small pictures are not enlarged and narrow images retain nonzero dimensions — line 37.

- unsupported, empty and oversized files are rejected before decoding — line 43.

- read, decode, dimensions and canvas failures never return unprocessed content — line 50.

- PDF acceptance remains restricted to document fields — line 55.



## frontend/scripts/payment-session.test.cjs

- only unpaid pending sessions offer visitor cancellation — line 4.



## frontend/scripts/pickup-ui.browser.cjs

Operational/helper script. File topic: pickup ui.browser. Inspect its input/environment and target selection before execution.

Named operations: add (line 6); transpile (line 22); main (line 29); mount (line 33).



# Appendix F. Configuration names and snapshot scope

The following names are read in the inspected source. Values are deliberately omitted. A variable can select behavior, configure a provider, define a limit or support a test. A name appearing here does not prove it is set or enabled on any deployment. Production should keep credentials private. Chapter 32 explains the primary setup variables; feature chapters identify conditional behavior.

| Variable name | Example source |
| --- | --- |
| ANDROID_APK_URL | backend/src/middleware/frontend.js |
| APK_DOWNLOAD_URL | backend/src/middleware/frontend.js |
| BILLING_AUTOMATION_EMAIL_ENABLED | backend/src/modules/billing-automation/routes.js (and 1 more files) |
| BILLING_AUTOMATION_ENABLED | backend/src/modules/billing-automation/routes.js (and 1 more files) |
| ENABLE_DEMO_PAYMENTS | backend/src/modules/payments/payments.service.js |
| EXPO_ACCESS_TOKEN | backend/src/modules/notifications/push-worker.js |
| EXPO_PUBLIC_API_URL | frontend/src/utils/host.ts |
| EXPO_PUBLIC_EAS_PROJECT_ID | frontend/src/notifications/notificationService.native.ts |
| EXPO_PUBLIC_LAN_HOST | frontend/src/utils/host.ts |
| FRONTEND_DIST | backend/src/app.js |
| FRONTEND_URL | backend/src/app.js (and 2 more files) |
| JWT_EXPIRES_IN | backend/src/modules/auth/auth.service.js |
| JWT_SECRET | backend/src/middleware/auth.js (and 5 more files) |
| LOG_TO_FILE | backend/src/config/logger.js |
| MULTI_INSTANCE_ENABLED | backend/server.js |
| NODE_ENV | backend/server.js (and 10 more files) |
| NVIDIA_API_KEY | backend/src/modules/ai-guide/ai-guide.service.js (and 1 more files) |
| NVIDIA_BASE_URL | backend/src/modules/ai-guide/provider.js |
| NVIDIA_FALLBACK_MODEL | backend/src/modules/ai-guide/provider.js |
| NVIDIA_MODEL | backend/src/modules/ai-guide/provider.js |
| PORT | backend/server.js |
| SUBSCRIPTION_NAME_AMOUNT_TEST_MODE | backend/server.js (and 2 more files) |
| SUBSCRIPTION_OCR_COMMAND | backend/src/modules/saas/subscription-payments.ocr.js |
| SUBSCRIPTION_REMINDERS_ENABLED | backend/server.js |
| TRUST_PROXY_HOPS | backend/src/app.js |
| VERITAS_API_KEY | backend/src/modules/saas/veritas-client.js |
| VERITAS_API_URL | backend/src/modules/saas/veritas-client.js |



## Inventory boundaries

The generated snapshot inventory covers 524 code files under backend/src, frontend/src, backend/scripts, frontend/scripts and hardware, plus backend/server.js and frontend/App.tsx. It detects 248 static HTTP route call declarations and 80 migration files. These are source-inventory counts, not a number of verified live endpoints or applied migrations.

Supporting deployment files and project documentation were also inspected for the explanations. node_modules, build output, screenshots of private records, .env values, secret credentials and third-party internals are excluded. The guide is frozen to this snapshot; later code edits require regeneration and review. It cannot guarantee that every possible runtime branch has been executed or every defect discovered.

## Corrections to older project descriptions

| Older/generalized description | Current explanation |
| --- | --- |
| One report per child per day | One report per child/date/session; midday and end_of_day. |
| Completed live Chapa checkout | Direct gateway initiation/webhook deliberately unavailable; receipt and cash flows are separate. |
| Fingerprint alone proves identity | Browser-reported slot plus staff photo confirmation; standalone trusted verification unavailable. |
| Parent belongs to only one daycare | Separate verified parent workspaces can be switched with appropriate proof. |
| Every new center automatically gets a trial | Current paid onboarding and accepted terms must be inspected; legacy trial support is not a universal new-center promise. |
| Platform operator can enter all private records | Private daycare APIs require a daycare account and reject impersonation. |
| Every migration can safely be rolled back | Some rollback paths are intentionally restricted or data-dependent. |
| Passing tests prove real user acceptance | User acceptance requires actual participants/tasks/results; it remains unverified in the supplied corrected report. |
| Push sent means parent read it | Queue, provider ticket, provider receipt and user read state are different. |
| Export is a complete restore backup | Selected daycare export differs from a PostgreSQL backup/restore process. |
| Global broadcast is persisted for all replicas | Current broadcast state is process-local. |
| AI fallback means the whole app is offline-capable | Prepared guidance still requires a reachable backend. |

