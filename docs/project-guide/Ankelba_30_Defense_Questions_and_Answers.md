# Ankelba | 30 project defense questions and answers

## The project and its purpose

Hana, Liya, Sara and Abel are fictional examples. Leon Daycare is the center in the research visit.

### 1. What is Ankelba, and why did you choose that name?

Ankelba is a daycare management and parent communication system. Staff use a web portal to record a child’s day, and parents use a mobile app to follow their own children’s care. Several daycare centers can use the same platform while keeping their records separate.

The name comes from the traditional Ethiopian baby carrier that lets a parent keep a child close while working. We borrowed that idea of closeness. For example, Hana can check when her daughter Liya arrived, read what she ate and see who collected her, even when Hana cannot come to the center herself.

### 2. What problem did you identify during your research?

We wanted to understand how information gets from a caregiver to a parent. During our visit to Leon Daycare in Addisu Gebeya, we examined examples of registration documents, care arrangements and the daily schedule. These helped us identify what the center plans and what it needs to record.

A schedule can show that lunch takes place at noon. It cannot tell Hana whether Liya ate. If Abel collects Liya, Hana may also miss the verbal update. That is the communication gap we designed for. Our visit provided a local example. We would need more centers and parent feedback to establish how widespread the problem is.

### 3. How does Ankelba improve on paper records, calls and chat?

Paper can preserve a signature, a phone call can reach someone quickly, and chat can carry a photo. The difficulty comes when a parent or administrator needs to reconstruct one child’s day from several different places. Ankelba organizes those updates around the child, the date and the people involved.

Suppose Hana sends a message saying Abel will collect Liya. Staff still need to establish whether Abel is approved. In Ankelba they can consult the approved list, check his identity and record the handover. Later, the center can review who collected Liya, when it happened and which staff member confirmed it.

## Objectives and development

A useful requirement describes who can act, what should happen and how the team can check the result.

### 4. What are the main objectives and scope of the project?

Our main objective is to give authorized parents a reliable record of their child’s day while helping staff manage care. The specific objectives include recording arrival and departure, sharing reports and incidents, supporting two-way communication and documenting pickup. Keeping each daycare’s records separate is part of that goal.

The supporting features include enrollment, staff duties, subscriptions, invoices and shop orders. We drew the scope around daycare operations. For example, the center can record a fee and verify evidence of payment. Full accounting, payroll, GPS tracking, live camera monitoring and direct money transfers are outside the current implementation.

### 5. What are functional and non-functional requirements?

A functional requirement describes an action the system must support. Examples include letting a caregiver submit a report, a parent request an additional pickup contact and a daycare administrator review that request. Each one names a user and an observable result.

A non-functional requirement describes a quality the system must maintain, such as privacy, reliability, usability or performance. For example, a failed checkout must leave attendance consistent. We can test this by forcing an error before the save finishes. To evaluate speed, we would measure report loading during a busy pickup period and compare the results with an agreed target.

### 6. Which development methodology did you use?

We used iterative and incremental development. Incremental means building the system in working parts. For example, family enrollment gives attendance and daily reporting a child record to use. Iterative means revisiting a feature after checking how well it handles the real workflow.

Daily reporting illustrates the difference. Recording a report adds a capability. Refining it to handle midday and end-of-day sessions improves that capability. We also used object-oriented analysis to identify actors and concepts such as Child, Guardian and Report. A use case describes what the actor needs to do, and the data model shows how the related records fit together.

## Users and enrollment

A person’s role, daycare, relationship to a child and current duty can all affect what they may do.

### 7. Who are the four main users of Ankelba?

The Super Admin operates the platform, reviews daycare applications and manages subscription terms. The Daycare Admin runs one center, enrolls families, organizes classrooms, assigns staff and reviews guardian requests. The Caregiver records attendance, reports and observations for children they are permitted to serve. The Parent follows linked children and communicates with the center.

Front-desk work is a duty that a staff member can receive for a period of time. It does not require a fifth account role. An approved collecting adult can also be listed for pickup without having a parent account or access to the child’s daily reports.

### 8. How does a new daycare join the platform?

A center starts on the public website, selects a package and submits its daycare and administrator information. Ankelba keeps the submission as an application while the platform checks the details, accepted terms and payment status. The applicant can follow its progress.

The Super Admin reviews the application and can approve or reject it. When the conditions for approval are met, the system creates the daycare and its administrator account together. This keeps an incomplete application from becoming an active workspace. The new administrator can then set up classrooms, register staff and begin enrolling families.

### 9. How do you register a child and connect the family to a caregiver?

The Daycare Admin selects an existing parent account or creates a new one, enters the child’s details and chooses a classroom and caregiver. The enrollment can also include emergency contacts, care instructions, registration details and a monthly fee. The server checks that the selected records belong to the center and that enrollment is allowed.

The system saves the related records together. If creating the parent link fails, the enrollment rolls back. When Hana signs in, her relationship to Liya controls which child records she can open. Sara’s assignment separately determines which children she can write reports for.

## A child’s day

The schedule describes the plan. A daily report records what a caregiver observed for one child.

### 10. How does attendance work from arrival to departure?

An authorized staff member records a child as checked in or absent. Ankelba looks at the child’s latest attendance event for the day using Addis Ababa time. This prevents a second ordinary check-in from replacing or duplicating the first one. A child recorded as absent cannot go straight to checkout.

For example, Sara records Liya’s arrival at 8:04 a.m. At 4:30 p.m., staff use the pickup process to record departure. The system checks that Liya is still checked in and the collecting adult is authorized. Once checkout succeeds, the same child cannot be checked out again that day.

### 11. What information does a daily report contain?

A daily report records the child, caregiver, date and reporting session. It can include meals and portions, activities, mood, sleep duration, observations and optional photos. Ankelba allows one midday report and one end-of-day report for the same child on the same date. A second submission for the same session is rejected.

Sara might record that Liya ate part of her lunch, painted and slept for 75 minutes. Hana can open the report and review earlier entries. A meal plan shows what the center intended to serve. The report tells Hana what Sara recorded about Liya’s own meal.

### 12. How are health observations and incidents handled?

An authorized caregiver records an observation against the child, chooses a health or incident entry and describes what happened. Staff can add a severity level and record whether they contacted the parent. The separate history helps the center find incidents that still require follow-up without searching through routine meal and activity notes.

For example, if Liya falls during play, Sara can record the event and the contact made with Hana. An in-app alert may draw attention to the record, but a saved alert cannot confirm that Hana has read it. The current workflow still relies on direct staff contact for urgent communication.

## Pickup and fingerprint verification

Approval gives an adult permission to collect a child. Staff still need to confirm who arrived.

### 13. How does the daycare decide who can collect a child?

A linked parent can request an additional pickup contact by entering the adult’s details and relationship to the child. The Daycare Admin reviews the request and approves or rejects it. A pending request gives no pickup permission. The administrator can also revoke an approval if circumstances change.

Suppose Hana requests Abel as a pickup contact. When he arrives, Sara checks his current approval for Liya. In the manual process, she compares his identification with the approved record, confirms the checks and enters a note. The system records the adult, staff member, verification method and time in an audit log so the center can review the handover.

### 14. How do the R307S fingerprint sensor and Arduino Uno work together?

During enrollment, the R307S creates a fingerprint template and stores it in a numbered slot on the sensor. On a later scan, the sensor compares the finger with its templates and returns a matching slot and confidence score. The Arduino receives the result through UART, a serial communication link, and passes it to the web portal through USB.

The portal uses the slot to suggest a guardian for the selected child. The server cannot establish from a slot number alone that a fresh scan occurred. Staff therefore compare the adult with the registered photo and explicitly confirm identity. Manual ID verification remains available.

### 15. What happens if checkout fails or two staff members try at once?

Ankelba groups the checkout changes into a database transaction. It locks the child’s row, checks the latest attendance and permissions, then records the departure and verification details. A commit saves the changes together. If a required step fails before commit, a rollback undoes the changes, leaving the earlier attendance state intact.

The lock handles the second problem. If two staff members submit at once, the second request waits. After the first commits, the second sees that Liya has already left and rejects another checkout. If the screen loses its connection after submission, staff should check the saved history before trying again.

## Architecture and data

Follow a report from the staff portal through the API to PostgreSQL, then back to the parent app.

### 16. What architecture and technologies did you choose?

Ankelba has three main layers. The presentation layer includes the staff web portal and parent mobile app. React Native, Expo and TypeScript help us share components and data definitions. The application layer uses Node.js and Express to handle requests and apply rules. PostgreSQL stores the connected records.

The backend is a modular monolith. Attendance, reporting and billing have separate modules, but they run in one deployable application. That simplifies deployment and lets related operations share a database transaction. We can reuse much of the interface code while keeping browser-specific features, such as USB scanner access, in the web portal.

### 17. What is a REST API, and how does a daily report reach the parent?

An API is the interface that lets the portal and app request work from the server. A REST API uses web addresses for resources and HTTP methods for actions. For example, Sara’s portal sends a POST request to /api/reports/daily with Liya’s report details in JSON, a structured text format.

Express checks Sara’s session, validates the data and checks her assignment. The reporting service saves the report, meals and activities together in PostgreSQL. After the save succeeds, the server announces a change. Hana’s app uses a GET request with the report ID. The server checks her link to Liya before returning the details.

### 18. Why did you use PostgreSQL, and how are the tables related?

PostgreSQL is a relational database. Ankelba needs to connect daycares, users, children, reports, meals and activities while preserving those relationships. A primary key identifies one record. A foreign key links a record to another table, such as a meal pointing to the report it belongs to.

One report can contain several meals and activities. We store the shared details once in daily_reports, then link rows in report_meals and report_activities through the report ID. This is a one-to-many relationship. It avoids repeating the caregiver and date for every meal and lets us add activities without adding new columns to the report.

## Accounts and data privacy

A valid login establishes identity. The server still checks each requested action and child record.

### 19. How does login work, and how are passwords protected?

When a user signs in, the app sends the credentials over HTTPS. The server uses bcrypt to compare the supplied password with a stored password hash. It checks the account status and, where applicable, the daycare’s status. On success it issues a signed JSON Web Token, or JWT, that identifies the session.

On later requests, the server checks the signature, expiry and current account and session state. This allows it to reject invalidated sessions. A password reset uses a separate short-lived code with attempt limits. The system can queue a reset email, but delivery to the user’s inbox depends on the configured email service.

### 20. What is the difference between authentication and authorization?

Authentication answers “Who is making the request?” Authorization answers “May this person do this action on this record?” Role-based access control, or RBAC, gives each role a set of permitted actions. The server then checks details such as the daycare, caregiver assignment or parent-child link.

For example, Hana and another parent can both sign in and have the Parent role. Only a parent linked to Liya may read her report. Similarly, Sara can have the Caregiver role without being assigned to every classroom. The API checks those relationships even when a user requests a record directly instead of navigating through the app.

### 21. What is multi-tenancy, and how do you separate daycare records?

Multi-tenancy means that several organizations use one software service. Each daycare is a tenant with its own staff, families and operational records. Ankelba offers that shared application as a subscription service, a model called Software as a Service, or SaaS.

The backend obtains the daycare ID from the verified account and sets it for the current database transaction. PostgreSQL row-level security, or RLS, uses that context to restrict which rows the daycare application can access. The transaction ends before another request reuses the connection. Within the same center, the API still checks individual relationships, because two families can share a daycare ID.

## Communication and the AI guide

Saving a message, delivering a phone alert and a parent reading it are three different events.

### 22. How do parents and daycare staff communicate?

Direct messages let a parent ask an authorized staff member about a particular concern. Administrators can publish announcements to the appropriate audience, including a classroom group. The center can share a meal plan or publish an event, and users can choose reminders. Administrators also have a separate view for reviewing communications within their daycare.

For example, Hana can ask Sara why Liya ate very little. A change to Friday’s opening time belongs in an announcement for the affected families. The server checks the intended audience before showing it. This lets the center send a common update without putting one child’s private details into a group message.

### 23. How do WebSockets and push notifications work?

A WebSocket keeps a connection open while the app is connected, so the server can announce changes without waiting for the user to refresh. For a daily report, the server sends a short change notice. The app then requests the updated record through the API, where access is checked again.

A push notification follows a different route. A background worker can send an alert through Expo to a registered phone, subject to permissions and connectivity. If Hana misses a live update, she can reload the saved report when she reconnects. The database preserves the report even if the phone never displays the notification.

### 24. What does the AI Parent Guide do, and how does it protect child information?

The guide answers general parenting questions in English or Amharic. We integrated an existing language model through an API. The backend checks the parent’s access and applies rules that redirect certain sensitive questions. For ordinary requests it can call the configured NVIDIA service. If the service times out or the response fails the checks, the app can show labeled, prepared guidance.

Sharing structured details such as age, allergies and dietary instructions requires consent. The system leaves names and database IDs out of that added context. Parents can still type personal details into a question, so we cannot promise complete anonymity. The guide does not diagnose illnesses.

## Subscriptions, billing and orders

A family pays the daycare for care or goods. The daycare pays Ankelba for access to the platform.

### 25. What is the difference between Standard and Plus?

Both plans support the core care workflow, including attendance, reports, messaging and verified pickup. The presentation shows up to 50 active children for Standard and 150 for Plus. Those limits are configurable, so the center’s accepted subscription terms determine its actual capacity.

Plus adds recurring staff schedules and leave cover, automated billing and reminders, business analytics and a daycare shop. For example, a Standard administrator can assign Sara’s Friday duty individually. With Plus, the administrator can generate several Fridays and check for conflicts. The backend enforces access to these extra functions. The staff identity check at pickup applies on both plans.

### 26. How does billing work, and what does Veritas verify?

A daycare invoice records what a family owes for care. A separate subscription records what the daycare owes the platform. Keeping them separate matters because the receiving account and the purpose of the payment differ. An administrator can record cash received, or a payer can submit evidence of a supported external transfer.

Reading a reference from a receipt only identifies the transaction to check. Ankelba uses Veritas to check transfer details against the expected payment, including the amount, recipient and reference. It also checks for a previously used reference. Unresolved evidence may need review. The transfer itself takes place outside Ankelba.

### 27. How does the daycare shop manage orders and stock?

On Plus, the daycare can list products with pictures, prices and stock quantities. A parent adds products to a cart. When the parent places the order, the server checks the current prices, availability and quantities again. It saves the order and reduces available stock together, so a stale cart cannot guarantee the last item.

The order moves from placed to confirmed, ready for pickup and finally collected. Payment has its own status. For example, a prepared order can still be unpaid. For orders with a balance, staff must confirm payment before collection. Canceling an eligible unpaid order restores its quantities to stock once.

## Deployment, testing and next steps

A passed test supports a specific claim. A daycare pilot would tell us how well the system works in daily use.

### 28. How is Ankelba deployed, and how could it handle more users?

The project uses a Docker build for EthioDeploy. The first stage builds the web portal. The final container serves those files and the Express API. The parent app connects to the API over HTTPS. PostgreSQL runs separately, so replacing the application container leaves the stored records in the database.

A health endpoint helps check that the service responds. To plan for growth, we would simulate many centers opening reports at pickup time and measure response times, errors and database load. Those results would guide changes such as improving slow queries, adjusting connection limits or adding server instances. Capacity still needs measurement.

### 29. How did you test Ankelba, and what result can you demonstrate?

A unit test checks a single rule. An integration test checks whether parts such as validation and database storage work together. A manual walkthrough checks what someone sees when using the screens. A user acceptance study would ask real parents and staff to complete tasks and assess whether the workflow meets their needs.

One local integration test passed using a temporary PostgreSQL database and sample records. It saved a report, checked its meals and activities, allowed the linked parent and administrator to read it, denied another parent and rejected a duplicate submission. That result covers the report workflow. It cannot establish live device performance or user satisfaction.

### 30. What are the main limitations, and what would you improve next?

The current system depends on connectivity to save records. It has no offline submission queue, automatic urgent SMS service or direct payment gateway. Production delivery of email codes still needs verification. The fingerprint reader assists staff with identification, and the server cannot independently confirm a fresh scan. Live video is outside the current scope.

The presentation prioritizes a licensed payment gateway. Other improvements include reliable message delivery, offline attendance with checks for conflicting entries and stronger device verification. We would also run a daycare pilot measuring reporting time, missed updates and pickup errors. Those results would show how much the system helps families and staff.
