from docx import Document
from docx.shared import RGBColor
from pathlib import Path
import re

root = Path(__file__).resolve().parent
d = Document(r'C:\Users\Mistire\Desktop\Ankelba_Final_Documentation_FINAL_v3h_TOC.docx')
p = list(d.paragraphs)
updates = {
307: 'The R307S matches fingerprints locally. Browser-reported slots are used only for guardian lookup. Fingerprint-only release is rejected by the server with HTTP 503; staff must independently check identity and complete the manual release workflow.',
308: 'The current shared password policy requires at least eight characters and at most 72 UTF-8 bytes. Existing account passwords are not retroactively changed by this validation rule.',
310: 'The frontend contains automated tests. The correction review executed 33 tests successfully. These do not establish complete UI, accessibility or end-to-end coverage.',
311: 'Unpaid pending subscription payment sessions can be cancelled through the cancellation endpoint. Cancellation is not a refund or reversal of a verified payment.',
312: 'Deployment configuration exists, including Docker and production startup instructions. Production availability, TLS and backup restoration require separate operational evidence.',
656: 'The active AI guide screen calls /ai/guide directly and displays an error when the request fails. An unused aiService.ts contains an obsolete hard-coded fallback; that file must not be described as the active user-visible behavior.',
670: 'The active password recovery screen uses /email/request-code and /email/confirm-code. Delivery requires configured email transport. Codes are stored through the protected email outbox; plaintext reset-code console logging was removed in the correction revision. Legacy recovery code remains separate.',
676: 'The browser-controlled scanner result cannot prove a fresh fingerprint scan. The identification endpoint may return a candidate guardian after tenant, staff and guardian checks, but release requires independent manual identity confirmation. Both standalone biometric verification and fingerprint-only checkout return HTTP 503. A future managed scanner gateway must authenticate the device and bind a fresh, single-use server challenge to the child, daycare and staff session. This is future work, not a completed integration.',
712: 'Second normal form must be assessed using functional dependencies and candidate keys, including composite candidate keys. A surrogate primary key alone does not prove normalization. For each principal relation, identify the domain dependencies before concluding which normal form it satisfies.',
714: 'order_items.unit_price records the price actually charged on that order line; products.price records the current catalog price. These are different facts. A product can have different charged prices across orders, so storing the historical price is not automatically a third-normal-form violation.',
715: 'Carrying daycare_id on child records supports simple row-level tenant predicates and composite foreign keys enforcing ownership consistency. PostgreSQL policies can consult other tables through subqueries or functions; row-local policies are a design choice rather than a mandatory database restriction.',
949: 'Release is completed only through the manual identity workflow. The server requires identity_confirmed=true and a justification of at least twelve characters, rechecks authorization and attendance, and writes attendance, verification and audit records in one transaction. A fingerprint-only request fails closed with HTTP 503 and creates no successful release.',
1095: 'The demonstration sensor is an R307S. The sensor matches locally, while the Arduino and browser transport its reported slot for guardian lookup. This does not constitute server-authenticated scan evidence. Staff complete an independent manual identity check before release.',
1173: 'The identification service returns a candidate only when its current guardian, child, tenant and staff checks succeed. It requires manual verification; a candidate is not a release authorization token. Checkout independently repeats the relevant authorization checks.',
1176: 'The current server refuses fingerprint-only checkout with HTTP 503. The scanner remains a lookup convenience; an independently checked manual identity procedure authorizes release. Moving a slot or numeric score check to the server would not authenticate capture. A trusted gateway, authenticated channel and atomically consumed challenge are future work.',
1218: 'Testing uses several levels: pure unit tests do not require a database; integration tests create isolated PostgreSQL databases; HTTP tests exercise application routes. Frontend tests and physical scanner trials are distinct forms of evidence and must not be conflated.',
1222: 'The historical environment and results below were reported for 22 November 2026. Their referenced raw logs were not available in the reviewed workspace. Current correction-run logs are supplied separately under reviews/verification; they are a focused regression run, not a rerun of the entire historical suite.',
1225: 'Table 4.6 preserves historical reported counts. The referenced raw logs were unavailable during correction, so these counts are not independently reverified and must not be presented as current submission-build results.',
1238: 'Security evidence must be scoped to the assertions executed. The route sweep selects legacy authentication and discovers direct route layers and route-level role metadata. It does not establish every service-level permission, ownership check, authentication mode or nested route.',
1246: 'Historical pass counts do not prove absence of defects. Current frontend regression evidence comprises 33 passing tests. Full UI acceptance, load evaluation, physical scanner validation and a substantiated daycare trial remain outstanding. Focused correction-run results are supplied separately.',
1259: 'Tenant isolation combines restricted runtime roles, row-level policies, ownership constraints and application authorization. Governance queries use a separate controlled path. These mechanisms reduce cross-tenant access risk but do not remove every dependency on correct application code or privileged configuration.',
1261: 'The historical test record reports 344 tests with 341 passes, excluding a diagnostic rerun. The original logs were unavailable for independent verification. Classifying particular failures as fixture or cleanup problems does not establish that the application has no correctness defects.',
1270: 'The submission must distinguish implemented mechanisms, executed tests and remaining assumptions. Browser scanner claims are not trusted release evidence. Outstanding user acceptance, hardware, performance and deployment evaluation must be reported explicitly.',
1421: 'This appendix is a historical route-file summary, not a complete current endpoint contract. Static generated summaries can drift. Regenerate method/path, authorization, request and response details from the frozen submission build before final submission.',
1577: 'A substantiated user-trial record was not supplied for this revision. No conclusion about observed staff acceptance is drawn. A future trial must record date, anonymized setting, participant roles, tasks, outcomes, feedback and resulting changes.',
1580: 'User acceptance remains unverified. No participants, observations or outcomes have been invented to fill the missing evidence. A genuine recorded evaluation is required before claiming suitability demonstrated by daycare staff.'
}
for index, text in updates.items():
    p[index-1].text = text

def all_paragraphs():
    yield from d.paragraphs
    for table in d.tables:
        for row in table.rows:
            for cell in row.cells:
                yield from cell.paragraphs

for para in all_paragraphs():
    old = para.text
    new = re.sub(r'(?<!\d)4\.3\.(\d+)', r'4.1.3.\1', old)
    new = new.replace('Sections 3.5.6 and', 'Sections 3.1.5.2 and')
    new = new.replace('one daily report per child per day', 'one daily report per child per date per session (midday or end_of_day)')
    new = new.replace('one report per child per day', 'one report per child per date per session')
    new = new.replace('A child may have only one daily report per day.', 'A child may have one daily report per date per session: midday or end_of_day.')
    new = new.replace('verbatim excerpts', 'illustrative excerpts requiring comparison with the final source')
    if new != old: para.text = new

# Remove obsolete fingerprint pseudocode and substitute the current trust boundary.
p[1466].text = '  IF method = biometric THEN RAISE 503; BEGIN TRANSACTION otherwise'
for index in range(1483,1489):
    p[index-1].text = ''
p[1488].text = '  IF method <> manual OR identity not confirmed OR justification shorter than 12 characters THEN RAISE 422'

for table in d.tables:
    for row in table.rows:
        cells = row.cells
        key = cells[0].text.strip()
        if key == 'NFR-17':
            cells[-1].text = 'Migrations are ordered. Some are intentionally irreversible; migration 058 requires forward retirement. Rollback of report sessions requires resolving incompatible data. A subset rollback test does not establish whole-schema reversibility.'
        if key == 'NFR-30':
            cells[-1].text = 'Current email-code recovery requires configured delivery. The legacy local recovery outbox is a separate implementation. Test unavailable delivery, expiry, attempt limits and single use.'
        if key in ['FR-10, FR-11, FR-13','FR-14','FR-15','FR-24']:
            cells[-1].text = 'Partially verified; direct requirement-specific execution evidence required'
        if key in ['TC-06','TC-62']:
            cells[-1].text = 'Requires corrected scope and direct execution evidence'
        if key == 'Frontend unit and component':
            cells[-1].text = '33 frontend tests passed in the correction review. Full screen and end-to-end coverage are not established.'
        if key == 'User acceptance':
            cells[-1].text = 'Not substantiated; see Appendix F. No acceptance conclusion is claimed.'
        for cell in cells:
            if cell.text.strip().startswith('[') and any(term in cell.text for term in ['TRIAL','DAYCARE','PEOPLE','OPERATIONS','FEEDBACK','AFTERWARDS']):
                cell.text = 'Not supplied; no result claimed.'

# Explicit editorial status prevents remaining historical material being mistaken for revalidated evidence.
notice = d.paragraphs[0].insert_paragraph_before('CORRECTION REVISION — 1 December 2026. This is a review copy, not yet a submission-ready final. Current pickup is scanner-assisted lookup followed by independent manual identity verification. Historical diagrams, implementation excerpts, inventories and test tables not explicitly updated remain subject to synchronization with the submission build. The accompanying examiner review identifies outstanding items. User-trial evidence, full backend rerun, physical hardware validation and production validation must not be inferred from this revision.')
notice.runs[0].bold = True
notice.runs[0].font.color.rgb = RGBColor.from_string('9C5700')
d.save(root / 'Ankelba_Documentation_CORRECTED_REVIEW.docx')
print('Saved corrected review copy; targeted paragraphs:', len(updates))
