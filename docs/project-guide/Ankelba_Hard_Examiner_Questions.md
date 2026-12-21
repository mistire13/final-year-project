# Ankelba | Examiner questions

## Member 1 — Background, problem and justification

Slides 1–8

1. Leon Daycare showed you a daily schedule and care forms. Which problem did you observe directly, and which problem did you infer? What evidence would settle the difference?
2. Hana and Liya are fictional. If I remove their story from your presentation, what evidence remains that parents miss important updates?
3. Leon agreed to share its records. How might that willingness make it different from centers you could not study, and how far can you generalize your findings?
4. Suppose Leon adds a signed pickup register and sends each parent a private daily message. Which problem would still justify the cost of adopting Ankelba?
5. A timetable says lunch was served at noon. Sara records that Liya ate nothing. Which decision can Hana now make, and how would you establish whether Sara’s entry is accurate?
6. You describe a market gap. If an existing daycare app already offers reports and approved pickup, which part of your contribution survives, and how would you compare the two systems fairly?
7. The name Ankelba suggests closeness. What design decision reflects that Ethiopian context, and how would you test whether families value it beyond the name?
8. A caregiver says entering reports for 20 children takes time away from care. How would you measure whether Ankelba reduces total work or simply moves it from parents to staff?
9. Hana has unreliable internet and Abel usually collects Liya. Under what conditions could your system leave Hana less informed than before, and how should the center respond?
10. After a month, parent calls fall by half. How would you distinguish better communication from parents giving up, and what result would make you reconsider your original claim?

## Member 2 — Objectives, scope and requirements

Slides 9–16

1. Your objective promises parents a daily record. A caregiver saves it at 11 p.m., long after pickup. Has the system met the objective? Write a measurable acceptance criterion that resolves this case.
2. Your scope includes invoices, receipts and shop orders but excludes accounting and money transfers. As you trace one family payment, where exactly does Ankelba’s responsibility end?
3. Give one example of a feature you added and one you revised after testing. What project evidence would convince me your development was both incremental and iterative?
4. The use-case diagram shows four roles. Sara is a caregiver assigned to the front desk on Friday. Why does that duty need a time limit, and how would you represent it without adding a fifth role?
5. A Super Admin can approve a center and change its subscription. Does that justify reading Liya’s health history? Defend the minimum information each administrator needs.
6. Hana names Abel for pickup, but manager approval is pending. Which actions must remain unavailable even if Abel presents valid ID, and how would you test that rule?
7. A Plus daycare with 85 active children moves to Standard, configured for 50. What policy would you propose for existing families, new enrollments and pickup, and which parts are implemented today?
8. Plus creates four recurring Friday shifts. Sara then receives leave for week three. Which assignments and permissions should change, and what must remain true on the other Fridays?
9. Your slide promises reports will load “promptly” at pickup. What workload, network condition and pass threshold would expose slow experiences hidden by a good average?
10. The parent app supports Amharic and English. How would you test whether parents in both languages can distinguish requesting a guardian from receiving approval? What mistake would count as a failed test?

## Member 3 — Architecture and technology

Slides 17–25

1. You share React Native and Expo code across mobile and web. The staff portal needs USB access to an Arduino. Which parts of that workflow can you share, and where must the implementations diverge?
2. Trace Sara’s report through Express from her POST to Hana’s GET. If the header and lunch row succeed but the activity row fails, what should remain in PostgreSQL, and when may the API announce a change?
3. Hana’s phone misses the WebSocket alert while offline. How can it recover the report, and why must the API check her relationship to Liya again even if the socket was authenticated?
4. A parent has a valid signed token, the correct role and the correct daycare. Why could opening Liya’s report still be forbidden? Identify the check that row-level security alone cannot replace.
5. PostgreSQL reuses a connection for Daycare B immediately after Daycare A’s transaction fails. How does your code prevent A’s context from carrying over, and how would you test that with a pool of one?
6. Two staff members start Liya’s checkout at the same instant. Why might both succeed even if each uses a transaction? Show where the second request must wait and what it must recheck.
7. Your Docker image runs the portal and API on EthioDeploy. If you replace the container while parents are connected, what survives, what disconnects, and how would you verify recovery?
8. The R307S returns slot 7 with high confidence. Trace that result through UART, Arduino and USB. Why can’t the server conclude that Abel just scanned his finger or that he may collect Liya?
9. Veritas confirms a genuine transfer, but the same receipt appears on two subscription requests. Which checks establish who was paid, and what prevents both requests from receiving credit concurrently?
10. Hana declines to share Liya’s dietary details with the AI Parent Guide. Where should the system enforce that choice, and how could you demonstrate exactly what leaves the server without exposing real child data?

## Member 4 — Demo, testing and future work

Slides 26–36

1. Your demo shows Abel collecting Liya successfully. Change just one condition so the system must refuse checkout. What should the examiner see, and which stored record must remain unchanged?
2. A cross-daycare request returned “Not found.” How would you prove the record existed and isolation caused the result? Describe a control request using the same record.
3. A database foreign key rejected a cross-center guardian link. Why does that test tell us little about one parent reading another family’s report inside the same center? Design the missing test.
4. Pick one automated backend test, one manual walkthrough and one task for a real daycare user. What different conclusion can you draw from each, and which results can you substantiate today?
5. The email service accepts a password-reset message, but the code arrives after expiry. At which point would you call this test successful, and what evidence would locate the delay?
6. Sara records an urgent incident. Hana’s phone is offline and there is no SMS provider. Walk me through the response today. What evidence distinguishes a saved alert from a parent who has acknowledged it?
7. The network drops just after Sara clicks checkout. With no offline queue, how would you determine whether the server committed the change before retrying? Demonstrate both possible outcomes.
8. A parent requests live video of Liya, but another child in the same room has no consent. What would make you reject the feature even if the camera and streaming service worked perfectly?
9. You rank a payment gateway ahead of urgent SMS and offline attendance. What evidence supports that order, and what finding from a daycare pilot would make you change it?
10. Your closing slide shows Hana getting answers to all four questions. Which answers can you verify from system records, and what further evidence would you need to claim that care or pickup safety improved?
