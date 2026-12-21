from pathlib import Path
import json,re

HERE=Path(__file__).resolve().parent
ROOT=HERE.parent.parent
inventory=json.loads((HERE/'source-inventory.json').read_text(encoding='utf-8'))
files=inventory['files']
module_info={
'account-recovery':('5','Preview/recovery account security and recovery workflow helpers.'),
'ai-guide':('17','Question validation, safety redirection, provider calls, prepared guidance and private chat history.'),
'analytics':('26','Plus management reports, comparisons, stock and occupancy evidence, and CSV output.'),
'attendance':('10','Scoped child attendance history, lists and summary calculations.'),
'audit':('31','Audit writing and role/tenant-scoped retrieval.'),
'auth':('5','Mounted login, JWT state, logout, password changes, language and workspace switching.'),
'auth-security':('5, 31','Shared authentication security primitives and preview-session support.'),
'billing-automation':('24, 28','Reviewed recurring fees, previews, generation runs, reminders and delivery worker.'),
'biometric':('11, 12','Enrollment metadata, slot ownership, candidate lookup, revocation and unavailable standalone verification.'),
'children':('8, 9','Family registration, child/guardian relationships, assignments and atomic care-profile management.'),
'communication':('15','Direct messages, read state, oversight, audiences, announcements, meal plans and alerts.'),
'dashboard':('26','Operational dashboard aggregate queries.'),
'daycare-auth':('5','Restricted development/test authentication preview; not automatically the production login path.'),
'daycare-payments':('21','Parent payment requests, image extraction, evidence verification, review and reconciliation.'),
'daycare-users':('7','Separate daycare-user repository/service/controller implementation associated with the preview architecture.'),
'email':('5, 28','Email challenges, encrypted outbox, portal links, SMTP transport and delivery processing.'),
'events':('16','Calendar events, edits, cancellation and scoped retrieval.'),
'finances':('20','Care-fee invoices, cash receipts, parent bills, overview and due-notice worker.'),
'groups':('7','Classroom/group listing, creation, versioned edits and deletion checks.'),
'health':('14','Health/incident observations, scoped history and parent-notified status.'),
'mfa-auth':('5','OTP/MFA primitives in the alternative authentication design.'),
'notifications':('27','Aggregated inbox, user preferences, push device association and push processing.'),
'payments':('19','Explicitly unavailable direct gateway, conditional development demo and order payment lookup.'),
'platform-auth':('5','Alternative platform authentication/session operations; activation must be checked separately.'),
'portal':('7, 10, 11','Admin/staff snapshots, timed desk duties, attendance, transactional pickup and center settings.'),
'realtime':('15, 28','Authenticated WebSockets, PostgreSQL event bus and coarse resource invalidation.'),
'reports':('13','Daily report headers, meals, activities, photos, history and completion views.'),
'saas':('6, 22, 23, 29','Applications, provisioning, platform governance, packages, subscriptions, payment intents, reminders and support.'),
'search':('26','Bounded cross-entity search with role, tenant and feature filtering.'),
'staff-scheduling':('25','Templates, conflict preview, publication, availability, leave and substitution.'),
'store':('18, 19','Categories, products, stock, orders, cash settlement and recorded refunds.'),
'users':('7, 30','Mounted account directory, creation, edits, status and personal profile.'),
}

out=[]
def add(s=''):out.append(s)
def table(headers,rows):
 lines=['| '+' | '.join(headers)+' |','| '+' | '.join(['---']*len(headers))+' |']
 for row in rows:lines.append('| '+' | '.join(str(v).replace('|',' / ').replace('\n',' ') for v in row)+' |')
 add('\n'.join(lines));add()

add('# Appendix A. Feature coverage and source map')
add('This coverage map accounts for every backend module directory in the inspected snapshot. Chapter numbers point to the plain-English explanations. A module directory can contain active, shared, older or preview code; the mounted routes and environment decide runtime reachability. It is not valid to infer a production feature solely from a filename.')
add()
mods=sorted(p.name for p in (ROOT/'backend/src/modules').iterdir() if p.is_dir())
table(['Module','Chapters','Responsibility'],[(m,*module_info.get(m,('Appendices','See source inventory for this module.'))) for m in mods])
add('## Small and easily missed features')
table(['Capability','Where it is explained'],[
('Multi-daycare parent switch and password confirmation','2.5, 5.1'),('Atomic parent care profile and completion','8.4'),('Second-parent details versus separate account','8.2'),('Pickup contacts versus emergency contacts','8.3, 9'),('Registered photo revision at pickup','11.3'),('Existing sensor-template recovery and slot cleanup','12.4–12.5'),('Meal, activity and sleep photos','13'),('Message oversight and typing indicators','15'),('Meal-plan announcement versus consumption report','15.5'),('Personal event-reminder preference','16.2'),('AI session titles, history, consent and deletion','17'),('Product categories, availability and picture replacement','18'),('Zero-charge products and development demo','18.5, 19.5'),('Full cash return and stock disposition','19.4'),('Partial invoice settlement and parent receipts','20'),('Payment request cancellation and interrupted verification','21'),('Scheduled package changes and overdue restart','22–23'),('Automation preview expiry and roster hash','24'),('Leave approval conflict and substitution','25'),('Current-assignment analytics and history limits','26'),('Read markers, device expiry and notification preferences','27'),('SMTP configuration and worker coordination','28'),('Support messages, broadcast persistence and soft deletion','29'),('App download routes, image handling and wakeup retries','3.4, 30, 32'),('Export versus backup/restore','26.6, 32.4')])

add('# Appendix B. API route declaration reference')
add('This is an AST-derived inventory of static HTTP route declarations, not a claim that every declaration is active in every configuration. Paths in module rows are relative to their router mount. Array paths create aliases. Shared middleware and service checks may add authentication, tenant, role, state and feature restrictions not repeated on the route line. Use the feature chapters for those rules. A route whose handler deliberately returns an error is still listed because explaining unavailable/legacy behavior is part of understanding the system.')
add()
app=next(f for f in files if f['path']=='backend/src/app.js')
add('## Main application mounts')
add('Read each module-local path together with its prefix below. Shared guards run before the feature router; they are listed alongside the mounted routers to make those boundaries visible.')
mounts=[]
for r in app['routes']:
 if r['method']=='USE' and any('/api' in p for p in r['paths']):
  handler=r['handler']
  if len(handler)>160:handler='Shared middleware/guard; inspect app.js at the listed line.'
  mounts.append((', '.join(r['paths']),handler,r['line']))
table(['Prefix','Mounted router or guard','Line'],mounts)
add('The SaaS router is mounted at both /api/saas and /api, and includes subscription payment routes. Communication routes have /api/communication and /api aliases. The daycare-auth/platform-auth preview may be delegated through authentication controllers; inspect the selection logic before treating its declarations as direct public paths. /health and /healthz are liveness aliases; /readyz is readiness.')
for f in files:
 if '/scripts/' in f['path']:continue
 routes=[r for r in f['routes'] if r['method']!='USE']
 if not routes:continue
 add('## '+f['path'])
 rows=[]
 for r in routes:
  names=re.findall(r'\b(?:\w+Controller|authController|saasController|c|service|subscriptions|parentService|profileSave)\.([A-Za-z_]\w*)',r['handler'])
  roles=re.findall(r'allowRoles\(([^)]*)\)',r['handler'])
  detail=', '.join(dict.fromkeys(names)) or 'Inline handler; see source line'
  if roles:detail+='; explicit roles: '+', '.join(roles).replace("'",'')
  for p in r['paths']:rows.append((r['method'],p,detail,r['line']))
 table(['Method','Router-local path','Handler / explicit role hint','Line'],rows)

add('# Appendix C. Database migration and schema declaration map')
add('This appendix lists every migration file and its statically detected table/column declarations. A migration is a change history, not the final schema by itself. Declarations may occur in up or down functions, and raw SQL can create additional objects. Repeated names reflect later alterations. This guide does not infer the applied live database schema from filenames. Inspect the migration bodies or the target database for exact current constraints, indexes, RLS policies and SQL functions.')
add()
migrations=[f for f in files if '/db/migrations/' in f['path']]
for f in migrations:
 source=(ROOT/f['path']).read_text(encoding='utf-8')
 add('## '+Path(f['path']).name)
 stem=Path(f['path']).stem
 add('Change topic: '+re.sub(r'^\d+[a-z]?_','',stem).replace('_',' ')+'. Source: '+f['path']+'.')
 tables=list(dict.fromkeys(t['name']+' ('+t['operation']+', line '+str(t['line'])+')' for t in f['tables']))
 sqltables=list(dict.fromkeys(re.findall(r'CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:public\.)?["\']?([a-zA-Z_][a-zA-Z_0-9]*)',source,re.I)))
 if tables:add('Table declarations: '+'; '.join(tables)+'.')
 if sqltables:add('Additional CREATE TABLE names detected in SQL: '+', '.join(sqltables)+'.')
 columns=list(dict.fromkeys(c['name']+' ('+c['type']+')' for c in f['columns'] if c['type'] not in ['foreign','unique','index','dropColumn','dropForeign','dropUnique','dropIndex']))
 if columns:add('Column/type declarations: '+', '.join(columns)+'.')
 sqlobjects=list(dict.fromkeys(re.findall(r'CREATE\s+(?:OR\s+REPLACE\s+)?(?:FUNCTION|TRIGGER|POLICY|(?:UNIQUE\s+)?INDEX)\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z_][a-zA-Z_0-9.]*)',source,re.I)))
 if sqlobjects:add('SQL function/trigger/policy/index names: '+', '.join(sqlobjects)+'.')
 if not tables and not columns and not sqlobjects:add('This migration uses SQL, data updates or dynamic declarations. Read its up/down logic for the affected objects; absence of a static table list is not absence of behavior.')
 add()

add('# Appendix D. Complete inspected application-file and named-function index')
add('This index lets you find the source behind every inspected application module, screen, helper, worker and migration. A function is a named reusable operation in code; component functions produce UI, while event handlers react to user actions. Names and line numbers are extracted from the snapshot. Anonymous callbacks, object methods and generated runtime routes may not have standalone entries. The full file list, line counts and SHA-256 fingerprints are also saved in source-inventory.json beside this guide. Function names are a navigation aid, not an assertion that every helper is active or individually tested.')
add()
runtime=[f for f in files if '/scripts/' not in f['path'] and '/db/migrations/' not in f['path']]
for f in runtime:
 add('## '+f['path'])
 p=f['path'];parts=p.split('/')
 if p.startswith('backend/src/modules/'):
  add(module_info.get(parts[3],('','Supporting backend logic.'))[1])
 elif p.startswith('frontend/src/screens/'):
  add('User-facing screen/support implementation for '+parts[3].replace('-',' ')+'. Follow its API calls to the matching backend feature; a screen file is not itself authorization.')
 elif p.startswith('frontend/src/portal/'):
  add('Browser portal component, API adapter or shared interface logic. See chapters 7–30 and the feature coverage map for the corresponding workflow.')
 elif p.startswith('frontend/src/landing/'):
  add('Public website, onboarding/pricing journey or supporting presentation logic; chapter 6.')
 elif p.startswith('backend/src/'):
  add('Shared backend infrastructure. See architecture, security and background-operation chapters.')
 elif p.startswith('hardware/'):
  add('Arduino device-side source. See chapter 12; physical behavior requires hardware verification.')
 else:add('Application entry, navigation, context, API or shared client support. See chapters 3, 5 and 30.')
 funcs=f['functions']
 add('Source length: '+str(f['lines'])+' lines.')
 if funcs:
  # Compact lists keep a very large codebase navigable without raw source dumps.
  for start in range(0,len(funcs),18):
   add('Named operations: '+'; '.join(x['name']+' (line '+str(x['line'])+')' for x in funcs[start:start+18])+'.')
 else:add('No standalone named function declaration was detected. The file may contain types, configuration, exports, direct module setup or other declaration forms.')
 add()

add('# Appendix E. Tests and operational scripts')
add('Test names below are source declarations, not newly executed results. Dynamically generated/nested cases can make a test runner report a different total. Test helpers, UI fixtures, seeds and maintenance scripts are listed too, because they explain development and operational behavior. Do not execute destructive maintenance, seed or database scripts against production merely because they appear in this index.')
for f in files:
 if '/scripts/' not in f['path']:continue
 add('## '+f['path'])
 if f['tests']:
  for t in f['tests']:add('- '+t['name']+' — line '+str(t['line'])+'.')
 else:
  add('Operational/helper script. File topic: '+Path(f['path']).stem.replace('-',' ').replace('_',' ')+'. Inspect its input/environment and target selection before execution.')
  if f['functions']:add('Named operations: '+'; '.join(x['name']+' (line '+str(x['line'])+')' for x in f['functions'])+'.')
 add()

add('# Appendix F. Configuration names and snapshot scope')
add('The following names are read in the inspected source. Values are deliberately omitted. A variable can select behavior, configure a provider, define a limit or support a test. A name appearing here does not prove it is set or enabled on any deployment. Production should keep credentials private. Chapter 32 explains the primary setup variables; feature chapters identify conditional behavior.')
env={}
for f in files:
 if '/scripts/' in f['path'] or '/migrations/' in f['path']:continue
 s=(ROOT/f['path']).read_text(encoding='utf-8')
 for key in set(re.findall(r'process\.env\.([A-Z][A-Z_0-9]+)',s)):env.setdefault(key,[]).append(f['path'])
table(['Variable name','Example source'],[(k,env[k][0]+(' (and '+str(len(env[k])-1)+' more files)' if len(env[k])>1 else '')) for k in sorted(env)])
add('## Inventory boundaries')
add(f'The generated snapshot inventory covers {len(files)} code files under backend/src, frontend/src, backend/scripts, frontend/scripts and hardware, plus backend/server.js and frontend/App.tsx. It detects {sum(len([r for r in f["routes"] if r["method"]!="USE"]) for f in files)} static HTTP route call declarations and {len(migrations)} migration files. These are source-inventory counts, not a number of verified live endpoints or applied migrations.')
add('Supporting deployment files and project documentation were also inspected for the explanations. node_modules, build output, screenshots of private records, .env values, secret credentials and third-party internals are excluded. The guide is frozen to this snapshot; later code edits require regeneration and review. It cannot guarantee that every possible runtime branch has been executed or every defect discovered.')
add('## Corrections to older project descriptions')
table(['Older/generalized description','Current explanation'],[
('One report per child per day','One report per child/date/session; midday and end_of_day.'),
('Completed live Chapa checkout','Direct gateway initiation/webhook deliberately unavailable; receipt and cash flows are separate.'),
('Fingerprint alone proves identity','Browser-reported slot plus staff photo confirmation; standalone trusted verification unavailable.'),
('Parent belongs to only one daycare','Separate verified parent workspaces can be switched with appropriate proof.'),
('Every new center automatically gets a trial','Current paid onboarding and accepted terms must be inspected; legacy trial support is not a universal new-center promise.'),
('Platform operator can enter all private records','Private daycare APIs require a daycare account and reject impersonation.'),
('Every migration can safely be rolled back','Some rollback paths are intentionally restricted or data-dependent.'),
('Passing tests prove real user acceptance','User acceptance requires actual participants/tasks/results; it remains unverified in the supplied corrected report.'),
('Push sent means parent read it','Queue, provider ticket, provider receipt and user read state are different.'),
('Export is a complete restore backup','Selected daycare export differs from a PostgreSQL backup/restore process.'),
('Global broadcast is persisted for all replicas','Current broadcast state is process-local.'),
('AI fallback means the whole app is offline-capable','Prepared guidance still requires a reachable backend.')])

appendix='\n\n'.join(out)
(HERE/'Appendices.md').write_text(appendix,encoding='utf-8')
full=(HERE/'Ankelba_Complete_System_Guide.md').read_text(encoding='utf-8')+'\n\n'+appendix+'\n\n'+(HERE/'Defense_Questions.md').read_text(encoding='utf-8')
(HERE/'Ankelba_Complete_Defense_Guide_Full.md').write_text(full,encoding='utf-8')
print(json.dumps({'words':len(full.split()),'characters':len(full),'modules':len(mods),'configuration_names':len(env),'main_words':len((HERE/'Ankelba_Complete_System_Guide.md').read_text(encoding='utf-8').split())}))
