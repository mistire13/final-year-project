# Final practice: 10 likely examiner questions and answers

These are preparation questions inferred from the project's scope and the supplied marking rubric. They are not a prediction of a particular examiner's wording. Practise the short spoken answer first, then use the explanation to understand it. Replace statements about your personal contribution or user study with your team's actual facts.

## Question 1. What problem does Ankelba solve, and what is your contribution?

Short spoken answer: “Ankelba organizes daycare information that would otherwise be spread across paper records and informal messages. It connects staff and parents through attendance, daily reports, health observations, communication and controlled pickup. Our contribution is the integrated workflow, interfaces, access control, database design and supporting services, with additional billing, store and platform-management features.”

Explanation: A problem statement should identify the affected people and the operational difficulty. A parent wants reliable child information; staff need consistent records; administrators need oversight. Explain which needs were actually established through your evidence. The current corrected report does not substantiate a completed user-acceptance trial, so do not claim measured satisfaction or time savings without a real record.

Original work versus integration: The team built the application logic and integration boundaries. PostgreSQL provides database machinery, React/Expo provide UI infrastructure, the sensor/library performs fingerprint matching and an external provider generates AI text. Integrating those responsibly is a contribution; claiming to have invented them is not.

Demonstration evidence: Show registration → attendance → report → parent view → pickup as one connected workflow. Then show the matching source modules or test evidence if asked.

## Question 2. What does multi-tenant SaaS mean, and how does your system separate daycares?

Short spoken answer: “SaaS means Software as a Service. Multi-tenant means multiple daycare organizations use the same application while their records remain separated. Each verified account has a daycare context, operational records carry daycare ownership, and our backend and PostgreSQL security rules enforce that context. We also check parent-child and caregiver relationships inside each daycare.”

Explanation: Think of one building with separate apartments. Sharing the building does not make every apartment accessible with one key. daycare_id identifies the organization, authentication supplies the trusted context, and the tenant database pool establishes that context for queries. Row-level security restricts database rows under the runtime role.

Important follow-up: Tenant isolation alone does not prevent one parent seeing another family's records inside the same center. That needs guardian-link and object-authorization checks. Platform control queries have different privileges and must be governed separately. Do not say that a frontend filter is the security boundary.

Demonstration evidence: Use two tenant accounts and two parent accounts in the same tenant to show both kinds of denied access. Refer to middleware/auth.js, db/tenant-pool.js and the relevant child/report service.

## Question 3. Explain what happens when a caregiver submits a daily report.

Short spoken answer: “The frontend gathers the selected child, date, session, meals, activities and notes. It sends them to the API with the user's session. The backend validates input and checks that the caregiver is assigned to that child in the same daycare. It saves the report header and detail rows in a transaction, then returns the result. The linked parent can retrieve it, and notification/refresh work helps make it visible.”

Explanation: Frontend means the visible form. API means the communication contract. Validation checks the shape of values. Authorization checks permission. A transaction makes related writes succeed together or roll back. The database uniqueness rule is child + date + session, allowing a midday and an end-of-day report but rejecting a duplicate in the same session.

Important follow-up: A meal plan announcement is not proof of what a child ate. A report meal is the child's recorded consumption/observation. Photo fields exist for meals, activities, sleep and the overall report, and require the relevant migrated schema.

Demonstration evidence: Submit a valid report, retrieve it as the linked parent and attempt the duplicate session or unauthorized-child case. Refer to reports.validator.js and reports.service.js.

## Question 4. Why did you choose this architecture and technology stack?

Short spoken answer: “We use React/React Native with Expo for the user interfaces, Express on Node.js for the API and PostgreSQL for related records and transactions. The backend is modular, so authentication, reports, payments and other responsibilities are organized separately while remaining in one application. This fits a project with tightly related daycare records and shared workflows.”

Explanation: A modular monolith is one deployable backend organized into internal modules. It is easier to coordinate a transaction across child, guardian and attendance records than if each were an independent service. PostgreSQL supports relationships, constraints, transactions and row-level security. TypeScript helps detect certain frontend mistakes before runtime.

Tradeoff: One process shares resources; heavy OCR and provider failures need bounds and isolation. Scaling to many instances requires more than changing a replica count because some state and limits are process-local. React/Expo sharing also does not mean every web-only feature works on every phone: Web Serial scanner use is a browser-specific workflow.

Demonstration evidence: Draw client → API → service → database, plus workers and external providers. Explain one request without naming every library.

## Question 5. How do you protect child pickup, and is fingerprint verification complete?

Short spoken answer: “Checkout checks current staff permission, child attendance state and an approved guardian. The manual path requires explicit identity/ID confirmation and a note. The fingerprint-assisted path uses the reported slot to find a candidate and still requires staff confirmation against the registered photo. We do not claim that the server independently authenticates a fresh fingerprint scan.”

Explanation: The sensor can match a stored template, but the server receives a browser claim. That claim could be forged without an authenticated device path. The service therefore checks authorization and requires staff photo confirmation. It also rejects stale photo revisions, ambiguous slots, revoked guardians and invalid attendance transitions. Checkout and its evidence are committed together.

Important follow-up: The standalone biometric verification service remains unavailable pending a trusted scanner provider. A future bridge needs device credentials, a fresh challenge bound to the pickup and one-use verification. A numeric match score or an audit log alone does not create that trust.

Demonstration evidence: Show the current photo/manual workflow, a rejected unauthorized guardian and duplicate checkout. State clearly whether the physical sensor was actually tested in your demonstration.

## Question 6. How do payments work, and how do you prevent fake or duplicate payments?

Short spoken answer: “We separate parent-to-daycare payments from daycare-to-platform subscriptions. The server freezes the expected target, amount and receiving details. Receipt extraction finds a reference; verification checks the evidence against those expectations. Reference claims and transaction checks prevent counting the same transfer twice. If verification succeeds but the target changed, the record goes to reconciliation instead of being applied incorrectly.”

Explanation: OCR only reads an image. It does not prove authenticity. Evidence comparison checks the supported transaction status, amount, currency, receiver, reference and timing; the daycare flow checks payer identity too. Request versions and locks prevent concurrent changes from being ignored. Review requires explicit evidence and an accountable decision.

Important follow-up: Direct online gateway initiation/webhooks are currently unavailable. Cash records and receipt-based verification are separate paths. Demo payments are development-only and labeled as simulated. Recording a refund or resolution does not cause the application to transfer money.

Demonstration evidence: Show valid payment application once, a reused reference rejection and a pending/review state. Explain why “do not pay again; review existing evidence” is appropriate after uncertainty.

## Question 7. What happens when two people act at the same time or a request is retried?

Short spoken answer: “We use transactions, row/advisory locks, unique constraints, version checks and idempotency keys according to the workflow. Locks coordinate current changes, versions reject stale forms and idempotency keys let the server return an earlier result instead of creating the same order or action again.”

Explanation: Two administrators can open the same event. The first saves; the second's version is stale and is rejected. Two checkout requests cannot both transition the same child from checked in to checked out. An order retry with the same request key should return the original order rather than reduce stock twice. A reused key with different content is rejected.

Important follow-up: These mechanisms solve different problems. A transaction does not make a physical sensor write atomic with a database save. Idempotency works only for implemented paths and correctly reused keys. A frontend-disabled button does not eliminate server races.

Demonstration evidence: Use the duplicate order, stale edit, concurrent pickup or scheduling preview tests. Explain the old state, attempted change and rejected conflict.

## Question 8. How does the AI guide work, and what are its limitations?

Short spoken answer: “The backend checks the parent's session and child linkage, applies a rule-based safety classifier and either redirects the question or calls the configured AI provider. Consent controls whether limited structured child context is included. Provider timeouts or unusable responses lead to clearly labeled prepared guidance. We did not train the language model, and the guide is not a medical service.”

Explanation: The provider receives the question and permitted recent conversation history. Structured context is minimized to age/allergy/diet information when consent allows it; child names/IDs are excluded from that constructed context. Free-text questions can still contain personal information, so minimization is not a guarantee that every prompt is anonymous.

Important follow-up: Provider fallback is not full offline mode. If the app cannot reach the backend, prepared guidance on that backend is also unreachable. Safety patterns and output checks have limits and are not clinical validation.

Demonstration evidence: Show a normal response, a safety redirect and a provider-unavailable fallback with different source labels. Refer to provider.js, safety-classifier.js and ai-guide.service.js.

## Question 9. What happens in the background after the user saves something?

Short spoken answer: “The main request validates and saves the record. Separate workers process email, push delivery, due-bill reminders, automatic invoicing and scheduled subscription changes. Realtime events tell authorized clients to refresh. Jobs use stored state, coordination and retries so a temporary provider failure does not have to erase the saved business record.”

Explanation: A queue is pending work; a worker processes it; a lease reserves it temporarily. Email runs on a five-second source interval when configured, push on ten seconds, scheduled package changes on one minute and billing/reminder checks on fifteen-minute intervals. These are polling schedules, not delivery guarantees.

Important follow-up: A saved message, queued push, accepted provider ticket and parent reading the message are different states. Realtime events can be missed during disconnects, so clients reload database state when reconnecting. The database is the durable history, not the socket event stream.

Demonstration evidence: Trace one saved report/message to its queue and authorized recipient, and show the relevant status/error path without exposing secrets or private records.

## Question 10. How do you know the system works, and what remains unfinished?

Short spoken answer: “We use unit, integration and selected UI tests for the implemented workflows, including negative authorization and duplicate-action cases. The recent frontend run passed 34 tests and the TypeScript check passed. That does not prove the whole deployed system, every provider or the physical scanner. We separate executed evidence from source inspection and openly identify remaining hardware, provider and user-evaluation work.”

Explanation: A meaningful test states a requirement, inputs, expected result and observed result. Link requirements to exact assertions and saved run artifacts. Historical backend logs are useful when labeled with their run context, but do not claim they were rerun today. A test using synthetic records or mocked provider responses must be identified as such.

Remaining preparation: Synchronize the final academic report with the current code, establish a submission snapshot, execute the intended demo paths, verify the actual device/provider configuration and record any genuine daycare evaluation. The corrected report currently leaves user acceptance unverified. Each team member must also demonstrate personal understanding; automated tests cannot establish oral competence.

Closing answer to practise: “We can explain the implemented system and its evidence. Where something is conditional or incomplete, we state the exact boundary and the next validation needed. We do not claim more than our implementation and results support.”
