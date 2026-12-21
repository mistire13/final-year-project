from pathlib import Path
import json, math, textwrap, zipfile
from PIL import Image, ImageDraw, ImageFont, ImageOps
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE, MSO_CONNECTOR
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.oxml.xmlchemy import OxmlElement

ROOT=Path(__file__).resolve().parent.parent
OUT=ROOT/'presentation'; OUT.mkdir(exist_ok=True)
PRE=OUT/'previews'; PRE.mkdir(exist_ok=True)
CREAM='FFFBED'; NAVY='061224'; MUTED='5A6679'; WHITE='FFFFFF'; GOLD='F4B400'
GREEN='EDF7ED'; PURPLE='F3EEF9'; CYAN='E6F8F9'; PINK='FDECEE'; BORDER='ECE7DD'
FONT='Quicksand'
FONTS=ROOT/'frontend/node_modules/@expo-google-fonts/quicksand'
prs=Presentation(); prs.slide_width=Inches(13.333333); prs.slide_height=Inches(7.5)
prs.core_properties.title='Ankelba — Connecting Parents and Daycare Centers'
prs.core_properties.subject='HiLCoE final-year project defense — local implementation'
prs.core_properties.author='Arsema Alemayehu; Helina Fikru; Melat Hailu; Mistire Tilahun'
prs.core_properties.keywords='Ankelba, daycare, final-year defense, editable'
slides=[]; checks=[]; sources=set()
def rgb(v): return RGBColor.from_string(v)
def inch(px): return Inches(px/96)
def font(size,bold=False):
 p=FONTS/('700Bold/Quicksand_700Bold.ttf' if bold else '400Regular/Quicksand_400Regular.ttf')
 return ImageFont.truetype(str(p),round(size*96/72))
def wrap(t,size,width,bold=False):
 f=font(size,bold); rows=[]
 for para in str(t).split('\n'):
  line=''
  for word in para.split(' '):
   test=(line+' '+word).strip()
   if f.getlength(test)>width and line: rows.append(line); line=word
   else: line=test
  rows.append(line)
 return rows
class Page:
 def __init__(self,title,section='THE DAYCARE STORY',dark=False):
  self.s=prs.slides.add_slide(prs.slide_layouts[6]); self.n=len(slides)+1; self.title=title; self.dark=dark
  self.bg=NAVY if dark else CREAM; self.fg=WHITE if dark else NAVY
  self.s.background.fill.solid(); self.s.background.fill.fore_color.rgb=rgb(self.bg)
  self.im=Image.new('RGB',(1280,720),'#'+self.bg); self.d=ImageDraw.Draw(self.im); self.elements=[]
  slides.append(self)
  self.text(section,56,28,1160,25,11,GOLD if dark else MUTED,True)
  self.line(56,675,1224,675,'334051' if dark else BORDER,1)
  self.text('ANKELBA  /  HILCOE SENIOR PROJECT',56,686,850,18,9,'AAB5C5' if dark else MUTED)
  self.text(f'{self.n:02}',1168,683,56,24,11,'AAB5C5' if dark else MUTED,align='right')
  self.notes=''; self.refs=[]
 def titlebox(self,sub=None):
  self.text(self.title,56,77,1165,65,31,self.fg,True)
  if sub: self.text(sub,58,148,1145,50,16,'C2CBD7' if self.dark else MUTED)
 def text(self,t,x,y,w,h,size=18,color=None,bold=False,align='left'):
  color=color or self.fg
  shape=self.s.shapes.add_textbox(inch(x),inch(y),inch(w),inch(h)); tf=shape.text_frame
  tf.clear(); tf.margin_left=tf.margin_right=tf.margin_top=tf.margin_bottom=0
  tf.word_wrap=True
  for i,line in enumerate(str(t).split('\n')):
   p=tf.paragraphs[0] if i==0 else tf.add_paragraph(); p.text=line
   p.font.name=FONT; p.font.size=Pt(size); p.font.bold=bold; p.font.color.rgb=rgb(color)
   p.space_after=Pt(0); p.space_before=Pt(0); p.line_spacing=1.13
   p.alignment={'left':PP_ALIGN.LEFT,'center':PP_ALIGN.CENTER,'right':PP_ALIGN.RIGHT}[align]
  rows=wrap(t,size,w,bold); lh=size*96/72*1.13
  if len(rows)*lh>h+8: checks.append(f'Slide {self.n} text may overflow: {str(t)[:50]} ({len(rows)*lh:.0f}>{h})')
  for j,line in enumerate(rows):
   xx=x if align=='left' else x+(w-font(size,bold).getlength(line))*(.5 if align=='center' else 1)
   self.d.text((xx,y+j*lh),line,font=font(size,bold),fill='#'+color)
  self.elements.append(('text',x,y,w,h,t))
  return shape
 def box(self,x,y,w,h,fill=WHITE,line=None,r=18):
  sh=self.s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE if r else MSO_SHAPE.RECTANGLE,inch(x),inch(y),inch(w),inch(h))
  sh.fill.solid(); sh.fill.fore_color.rgb=rgb(fill)
  sh._element.spPr.append(OxmlElement('a:effectLst'))
  if line: sh.line.color.rgb=rgb(line); sh.line.width=Pt(1)
  else: sh.line.fill.background()
  if r:
   try: sh.adjustments[0]=min(.2,r/min(w,h))
   except: pass
  self.d.rounded_rectangle((x,y,x+w,y+h),radius=r,fill='#'+fill,outline='#'+line if line else None,width=1)
  return sh
 def line(self,x1,y1,x2,y2,color=MUTED,width=1.5,arrow=False):
  sh=self.s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT,inch(x1),inch(y1),inch(x2),inch(y2))
  sh.line.color.rgb=rgb(color); sh.line.width=Pt(width)
  sh._element.spPr.append(OxmlElement('a:effectLst'))
  if arrow:
   ln=sh._element.spPr.find('{http://schemas.openxmlformats.org/drawingml/2006/main}ln')
   end=OxmlElement('a:tailEnd'); end.set('type','triangle'); ln.append(end)
  self.d.line((x1,y1,x2,y2),fill='#'+color,width=max(1,round(width)))
  if arrow:
   ang=math.atan2(y2-y1,x2-x1); self.d.polygon([(x2,y2),(x2-10*math.cos(ang-.45),y2-10*math.sin(ang-.45)),(x2-10*math.cos(ang+.45),y2-10*math.sin(ang+.45))],fill='#'+color)
 def image(self,path,x,y,w,h,crop=None):
  p=ROOT/path; sources.add(str(path)); im=Image.open(p).convert('RGB')
  if crop:
   # Asset extraction only: preserve original pixels within a rectangular source area.
   im=im.crop(crop); ep=OUT/('asset-'+p.stem+'-'+str(crop[1])+'.png'); im.save(ep); p=ep
  ratio=min(w/im.width,h/im.height); ww=im.width*ratio;hh=im.height*ratio;xx=x+(w-ww)/2;yy=y+(h-hh)/2
  self.s.shapes.add_picture(str(p),inch(xx),inch(yy),inch(ww),inch(hh))
  self.im.paste(im.resize((round(ww),round(hh)),Image.Resampling.LANCZOS),(round(xx),round(yy)))
 def phone(self,path,x,y,h=490):
  im=Image.open(ROOT/path); w=h*im.width/im.height
  self.box(x-7,y-7,w+14,h+14,NAVY,r=24); self.image(path,x,y,w,h)
  return w
 def browser(self,path,x,y,w,h):
  self.box(x-2,y-24,w+4,h+28,WHITE,BORDER,12)
  for i,c in enumerate(['E9B6B6','EED797','BDD7C4']):
   self.box(x+13+i*14,y-15,7,7,c,r=3)
  self.text('Ankelba  /  saved local application capture',x+68,y-20,w-80,15,8,MUTED)
  self.image(path,x,y,w,h)
 def card(self,x,y,w,h,num,title,body,fill=WHITE):
  self.box(x,y,w,h,fill)
  self.text(num,x+22,y+18,w-44,32,16,MUTED,True)
  self.text(title,x+22,y+60,w-44,65,22,NAVY,True)
  self.text(body,x+22,y+137,w-44,h-148,16,MUTED)
 def note(self,text,refs=[]):
  self.notes=text; self.refs=refs
  self.s.notes_slide.notes_text_frame.text=text+'\n\nLOCAL EVIDENCE\n'+'\n'.join(refs)
 def finish(self): self.im.save(PRE/f'{self.n:02}.png')

S='screenshots/'
A='frontend/assets/landing/'
G='docs/project-guide/Ankelba_Complete_System_Guide.md'

# 01 — Opening
p=Page('Ankelba: Connecting Parents and Daycare Centers','FINAL-YEAR PROJECT DEFENSE  /  2026')
p.image('frontend/assets/ankelba-artwork.jpg',49,78,420,170,crop=(25,42,455,220))
p.text('Connecting Parents\nand Daycare Centers',56,267,765,150,37,NAVY,True)
p.text('One child’s day. A shared, trusted picture.',58,430,720,50,21,MUTED)
p.text('HiLCoE School of Computer Science and Technology',58,512,760,30,16,NAVY,True)
p.text('Arsema Alemayehu  •  Helina Fikru\nMelat Hailu  •  Mistire Tilahun',58,556,760,58,17,MUTED)
p.text('Advisor: [name to confirm]',58,627,760,23,12,MUTED)
p.phone(A+'app-home.png',916,112,505)
p.note('Opening: Ankelba connects the people responsible for a child’s day. Introduce the team, then explain that the presentation follows one fictional family from arrival to pickup. The advisor name was not found in the reviewed local materials and must be completed by the team. The title and team names come from the proposal. Existing screenshots are local project assets; their displayed data is illustrative UI content, not measured research or performance evidence.', ['Ankelba_Updated_Senior_Project_Proposal.docx','README.md','frontend/assets/ankelba-artwork.jpg',A+'app-home.png'])

# 02 — Human scenario
p=Page('A day in a child’s life'); p.titlebox('Meet Hana and Liya — a fictional family used throughout this defense.')
p.image('frontend/assets/design/04-export-0.jpg',50,227,365,340)
p.text('Liya is at daycare.\nHana is at work.',472,228,700,99,30,NAVY,True)
for i,(t,b,c) in enumerate([('Morning','Did she settle in?',CYAN),('Midday','Did she eat and rest?',PURPLE),('Pickup','Who collected her?',GREEN)]):
 x=472+i*242;p.box(x,375,220,146,c);p.text(t,x+18,393,190,35,18,NAVY,True);p.text(b,x+18,442,184,65,17,MUTED)
p.text('How can Hana stay connected to Liya’s day?',472,563,720,70,25,NAVY,True)
p.note('Hana and Liya are fictional narrative characters, not research participants. Use the same names orally throughout. The illustration is an original project onboarding asset. Ask the audience to imagine the parent’s information needs without suggesting that the project measured anxiety or proved a social outcome. Transition: the questions are simple; the information often sits in different places.', ['frontend/src/theme/assets.ts','frontend/assets/design/04-export-0.jpg','Ankelba_Updated_Senior_Project_Proposal.docx: statement of the problem'])

# 03 — Problem
p=Page('The communication gap');p.titlebox('The proposal identifies a fragmented information flow.')
for i,(t,b,c) in enumerate([('Scattered channels','Calls, notebooks and messages hold different parts of the day.',CYAN),('Incomplete context','Meals, sleep and care notes are difficult to follow together.',PURPLE),('Unclear handover','Pickup information needs explicit authorization and a record.',PINK)]):
 p.card(56+i*397,223,374,305,f'0{i+1}',t,b,c)
p.box(56,559,1168,76,NAVY);p.text('Design question: can one platform connect the whole care journey?',80,579,1115,44,23,WHITE,True)
p.note('Frame these as the problem described in the local proposal, not as findings from a completed field study. No percentages, respondent counts or claims of measured improvement are asserted. The proposed platform addresses organization, continuity and permissions by linking records to a child and daycare. Transition: Ankelba gives the people involved a shared structure.', ['Ankelba_Updated_Senior_Project_Proposal.docx: §2','Ankelba_SRS_AI_Readable.md: product perspective'])

# 04 — Product reveal
p=Page('Introducing Ankelba','THE SOLUTION',True)
p.text('Introducing\nAnkelba',57,119,510,130,43,WHITE,True)
p.text('A shared view of care,\nfrom arrival to pickup.',60,296,537,100,26,WHITE)
p.text('Child records  /  Daily updates\nParent communication  /  Authorized pickup',60,447,520,90,18,'C2CBD7')
p.text('ACTUAL LOCAL APPLICATION SCREENS',60,609,550,22,10,GOLD,True)
p.phone(A+'app-home.png',709,112,501);p.phone(A+'app-report.png',987,112,501)
p.note('Reveal the product using the saved local home and report screens. Explain the core: authenticated accounts, structured child records, daily reports and communication. The screenshots remain original raster images; the slide’s headings and labels are editable. These stored captures were not newly captured during this presentation task. The implementation was checked against local source and the local system guide.', [A+'app-home.png',A+'app-report.png',G+': chapters 1, 8, 13 and 15'])

# 05 — Objectives
p=Page('What we aim to achieve','OBJECTIVES');p.titlebox()
p.box(56,174,1168,114,NAVY);p.text('Improve how daycare centers and parents record,\nmanage and exchange child-related information.',83,196,1110,80,25,WHITE,True)
for i,(t,b) in enumerate([('Understand & design','Study practices, define requirements and design centralized records.'),('Record & connect','Capture attendance and activities; provide reports and communication.'),('Protect & validate','Apply access rules; evaluate core workflows and supporting features.')]):
 p.card(56+i*397,326,374,284,f'0{i+1}',t,b,[CYAN,PURPLE,GREEN][i])
p.note('This is a concise restatement of the proposal’s general objective. Its full wording also includes centralized data management, AI-assisted guidance, guardian verification, product ordering and simple events. Specific objectives 1–3 concern study, requirements and database design; 4–7 cover secure access and the core daycare workflows; 8–11 add AI, biometric-assisted pickup, shop and calendar; 12 defines testing across functionality, usability, security, reliability and integrations. These are objectives, not a claim that every evaluation is complete.', ['Ankelba_Updated_Senior_Project_Proposal.docx: §3.1–3.2','Ankelba_SRS_AI_Readable.md: §10, OBJ-01–OBJ-12'])

# 06 — Roles
p=Page('Who uses Ankelba?','USERS & RESPONSIBILITIES');p.titlebox('Four roles, each with a different scope of responsibility.')
roles=[('Super Admin','Govern the platform','Daycare applications, subscriptions and platform operations.',NAVY),('Daycare Admin','Run one center','Staff, children, groups, approvals and center records.',CYAN),('Caregiver','Record daily care','Assigned children, reports and permitted attendance duties.',PURPLE),('Parent','Follow their child','Linked children, reports, messages and approved care information.',GREEN)]
for i,(t,cap,b,c) in enumerate(roles):
 x=56+i*297;fg=WHITE if i==0 else NAVY;p.box(x,224,278,359,c);p.text(f'0{i+1}',x+22,247,230,30,16,GOLD if i==0 else MUTED,True);p.text(t,x+22,301,234,74,23,fg,True);p.text(cap,x+22,391,234,43,16,fg,True);p.text(b,x+22,454,234,110,16,'C2CBD7' if i==0 else MUTED)
p.note('Super Admin is platform governance, not unrestricted permission to read private child data through daycare routes. Daycare administrators manage one center. Caregivers require a child assignment or an applicable front-desk duty for relevant actions. Parents require a link to the child. Front-desk duty is a time-bounded permission rather than a fifth user role. Parent accounts are provisioned through administration; do not imply unrestricted public parent signup.', [G+': chapter 2','backend/src/app.js','backend/src/middleware/auth.js','backend/src/middleware/rbac.js'])

# 07 — Features
p=Page('What can Ankelba do?','CORE PRODUCT EXPERIENCE');p.titlebox('Three connected needs: know the day, ask a question, prepare for pickup.')
for i,(path,title) in enumerate([(A+'app-report.png','Daily care reports'),(A+'app-messages.png','Parent–staff messages'),(A+'app-guardians.png','Authorized guardians')]):
 x=168+i*394;p.phone(path,x,220,365);p.text(title,x-85,610,320,45,18,NAVY,True,align='center')
p.note('Use these actual local screenshots to explain the most important implemented experiences. Reports structure meals, activities, mood, sleep and care notes. Messages connect permitted participants. Guardian management distinguishes approved pickup contacts from merely entered names. Other modules include events, health observations, shop and billing, but keep this slide focused on the family’s immediate care journey. Exact feature availability can depend on package and environment.', [A+'app-report.png',A+'app-messages.png',A+'app-guardians.png','backend/src/modules/reports','backend/src/modules/communication',G+': chapters 9, 13 and 15'])

# 08 — Workflow
p=Page('How information flows','THE CARE JOURNEY');p.titlebox('Follow Liya’s information from setup to a parent’s view.')
steps=[('Daycare Admin','Enroll Liya; link Hana\nand assign a caregiver.',CYAN),('Caregiver','Record arrival, meals,\nactivities and care notes.',PURPLE),('Parent','Read Liya’s report\nand contact staff.',GREEN)]
for i,(t,b,c) in enumerate(steps):
 x=56+i*397;p.card(x,231,374,257,f'0{i+1}',t,b,c)
 if i<2:p.line(x+375,355,x+393,355,NAVY,2,True)
p.box(56,531,570,92,WHITE);p.text('Super Admin',77,548,500,28,17,NAVY,True);p.text('Onboards and governs the daycare workspace.',77,586,520,26,15,MUTED)
p.box(650,531,574,92,NAVY);p.text('Authorized staff complete pickup',671,548,530,30,18,WHITE,True);p.text('Guardian check → checkout record → parent visibility',671,587,530,27,14,'C2CBD7')
p.note('Narrate the complete sequence with Liya. The administrator establishes the records and relationships before reporting is possible. The caregiver’s assignment and daycare limit what can be recorded. Hana’s guardian link governs which reports she may read. Pickup is a separate controlled state transition. The Super Admin supports the organization’s lifecycle rather than participating in each child’s daily reporting.', [G+': chapters 1, 2, 8, 10 and 13','backend/src/modules/reports/reports.service.js'])

# 09 — Architecture
p=Page('Behind the system','SOFTWARE ARCHITECTURE');p.titlebox('A modular backend connects role-specific interfaces to shared records.')
for x,title,body,col in [(56,'Web portals','Admin • Caregiver • Super Admin',CYAN),(659,'Parent mobile app','React Native • Expo • TypeScript',PURPLE)]:
 p.box(x,209,565,85,col);p.text(title,x+20,220,525,30,20,NAVY,True);p.text(body,x+20,260,525,25,14,MUTED)
p.line(339,294,339,335,NAVY,2,True);p.line(942,294,942,335,NAVY,2,True)
p.box(56,337,1168,125,NAVY);p.text('Node.js + Express API',82,352,1090,39,26,WHITE,True);p.text('Authentication  →  validation  →  permissions  →  domain services',83,411,1090,32,19,'C2CBD7')
p.line(335,462,335,511,NAVY,2,True);p.line(946,462,946,511,NAVY,2,True)
p.box(56,514,565,113,WHITE,BORDER);p.text('PostgreSQL + Knex migrations',78,530,520,35,21,NAVY,True);p.text('Related records • tenant policies • transactions',78,579,520,30,15,MUTED)
p.box(659,514,565,113,WHITE,BORDER);p.text('Workers & external services',681,530,520,35,21,NAVY,True);p.text('Email • Expo push • AI • receipt verification',681,579,520,30,15,MUTED)
p.note('The backend is a modular monolith: routes, validators, controllers and services share an Express process and PostgreSQL database. It is not a deployed microservice architecture. The diagram is a simplified logical view, omitting individual routers and worker details for readability. External services require configuration. Browser code handles staff and management portals; the native parent app has its own navigation. The current parent web route leads to the download experience. Fingerprint hardware is explained separately.', ['frontend/package.json','backend/package.json','backend/src/app.js','backend/server.js',G+': chapter 3'])

# 10 — Tenant isolation
p=Page('One platform. Separate daycare records.','ACCESS & TENANT ISOLATION');p.titlebox('An authenticated account establishes the daycare context.')
for x,t,c in [(56,'DAYCARE A',CYAN),(659,'DAYCARE B',PURPLE)]:
 p.box(x,224,565,193,c);p.text(t,x+24,246,510,30,16,MUTED,True);p.text('Users  /  Children  /  Reports',x+24,298,510,42,24,NAVY,True);p.text('The same system, scoped to this daycare.',x+24,363,510,30,16,MUTED)
p.text('Every request must pass',56,463,1168,38,24,NAVY,True)
for i,(t,b) in enumerate([('Identity','Verified account'),('Role','Allowed action'),('Daycare','Tenant context + RLS'),('Relationship','Linked or assigned child')]):
 x=56+i*297;p.box(x,524,278,100,WHITE);p.text(t,x+18,537,242,31,18,NAVY,True);p.text(b,x+18,582,245,25,13,MUTED)
p.note('Authentication loads the daycare from the verified account, not from a client-controlled role field. AsyncLocalStorage carries tenant context. The tenant pool sets transaction-local PostgreSQL settings; row-level security policies restrict rows. Separate migration, tenant and control privileges support these boundaries, and runtime checks reject unsafe roles. RLS separates centers, while application checks distinguish families inside one center. Record state and subscription checks may further restrict actions. This describes implemented safeguards, not a certification or a fresh penetration-test result.', ['backend/src/middleware/auth.js','backend/src/db/tenant-pool.js','backend/src/db/runtime-policy.js','backend/src/db/migrations/021_runtime_rls.js',G+': chapter 4'])

# 11 — ERD
p=Page('The child connects the records','DATABASE DESIGN');p.titlebox('Selected relationships from the implemented schema; fields are simplified.')
def entity(x,y,w,name,fields,col=WHITE):
 p.box(x,y,w,97,col,BORDER);p.text(name,x+15,y+12,w-30,33,18,NAVY,True);p.text(fields,x+15,y+53,w-30,36,12,MUTED)
entity(56,218,246,'users','id  •  daycare_id',CYAN)
entity(385,218,246,'guardian_links','user_id  •  child_id',WHITE)
entity(714,218,246,'children','id  •  daycare_id',GREEN)
p.line(302,264,385,264,NAVY,1.7);p.text('1   →   *',311,234,70,25,11,MUTED)
p.line(631,264,714,264,NAVY,1.7);p.text('*   ←   1',640,234,70,25,11,MUTED)
entity(1010,218,214,'attendance','child_id  •  date',WHITE)
p.line(960,264,1010,264,NAVY,1.7);p.text('1 : *',962,234,51,25,10,MUTED)
entity(714,387,246,'daily_reports','child_id  •  caregiver_id',PURPLE)
p.line(837,315,837,387,NAVY,1.7);p.text('1 : *',849,338,70,25,12,MUTED)
entity(398,535,246,'report_meals','report_id  •  meal_type',WHITE)
entity(932,535,292,'report_activities','report_id  •  activity_type',WHITE)
p.line(780,484,521,535,NAVY,1.7);p.line(893,484,1078,535,NAVY,1.7);p.text('1 : *',627,486,70,25,12,MUTED);p.text('1 : *',1012,486,70,25,12,MUTED)
p.box(56,387,574,99,NAVY);p.text('daycares.id → daycare_id',77,405,525,34,21,WHITE,True);p.text('One daycare has many users, children and reports.',77,450,525,25,14,'C2CBD7')
p.text('One report per child + date + session\nSessions: midday and end_of_day',56,548,323,71,15,MUTED)
p.note('This is a focused ERD, not the complete database. Users and children have a many-to-many relationship through guardian_links. A child has many attendance records and reports. Each report has meal and activity rows. The reporter caregiver_id references users. Daycare foreign keys and later tenant-integrity constraints reinforce ownership; not all composite constraints are drawn. Migration 063 changes report uniqueness from child/date to child/date/session, allowing midday and end_of_day records. The diagram must be read with later migrations rather than only migration 004.', ['backend/src/db/migrations/002_core_identity.js','backend/src/db/migrations/003_attendance.js','backend/src/db/migrations/004_reporting.js','backend/src/db/migrations/013_multi_tenant_saas.js','backend/src/db/migrations/063_daily_report_sessions_and_photos.js'])

# 12 — Trace a write
p=Page('What happens when a caregiver saves?','IMPLEMENTATION WALKTHROUGH');p.titlebox('One action connects the interface, access rules and database.')
for i,(t,b,c) in enumerate([('Compose','Liya’s date, session, meals and activities.',CYAN),('Authorize','Validate input; check daycare and assignment.',PURPLE),('Commit','Save report and detail rows in a transaction.',GREEN),('Read','Hana retrieves reports for her linked child.',PINK)]):
 p.card(56+i*297,239,278,299,f'0{i+1}',t,b,c)
 if i<3:p.line(335+i*297,380,350+i*297,380,NAVY,2,True)
p.text('A successful save is a committed record — notification delivery is a separate step.',57,584,1160,53,20,NAVY,True)
p.note('Trace reports.routes.js to reports.service.js. The route permits caregiver/admin creation, validates the payload and calls the service. The service checks child ownership and caregiver assignment, starts a transaction, writes the header and detail rows, and commits or rolls back. A parent read is separately authorized by linkage. Midday/photos require the relevant migrations; compatibility fallback deliberately refuses unsupported writes. Do not imply that every report instantly reached a device: persisted data, push delivery and the parent reading it are different events.', ['backend/src/modules/reports/reports.routes.js','backend/src/modules/reports/reports.service.js','backend/src/modules/reports/reports.validator.js',G+': chapters 13 and 27'])

# 13 — Implementation
p=Page('Built as one connected application','IMPLEMENTATION');p.titlebox()
p.browser(S+'02_daycare_admin_dashboard.png',56,212,813,454)
for i,(t,b) in enumerate([('Interface','React Native + Expo\nTypeScript + web portals'),('Services','Node.js + Express\nDomain-based modules'),('Persistence','PostgreSQL\nKnex schema migrations')]):
 y=197+i*151;p.box(908,y,316,132,[CYAN,PURPLE,GREEN][i]);p.text(t,929,y+17,270,30,20,NAVY,True);p.text(b,929,y+61,270,60,16,MUTED)
p.note('Use the admin screenshot to tie the technical layers back to a user-facing workspace. Package manifests confirm the stack. The actual project uses Quicksand and Menbere fonts, with cream surfaces, navy text/buttons and category pastels. English and Amharic dictionaries support localization. Dashboard numbers in this existing screenshot are UI sample content, not performance results or project adoption statistics. The screenshot is not evidence of a fresh deployment.', [S+'02_daycare_admin_dashboard.png','frontend/package.json','backend/package.json','frontend/src/theme/tokens.ts',G+': chapters 3 and 30'])

# 14 — Pickup
p=Page('Pickup is an authorized state change','CHILD-PICKUP WORKFLOW');p.titlebox('Identity assistance supports a staff decision and an auditable checkout.')
p.phone(S+'08_parent_guardian_pickup.png',952,215,411)
for i,(t,b) in enumerate([('Check permission','Staff duty, child status and approved collecting adult.'),('Confirm identity','Manual ID check, or fingerprint-assisted photo confirmation.'),('Save together','Attendance, verification evidence and audit record.')]):
 y=218+i*132;p.box(56,y,826,113,[CYAN,PURPLE,GREEN][i]);p.text(f'0{i+1}',77,y+21,57,40,23,NAVY,True);p.text(t,147,y+15,708,38,22,NAVY,True);p.text(b,147,y+65,701,36,16,MUTED)
p.note('Be precise about the prototype. The R307S sensor and Arduino report a slot through Web Serial. The server checks the enrolled, approved adult and daycare context, then staff confirm the registered photo; a photo revision protects against some stale confirmations. Browser-reported slots are not authenticated proof of a fresh scan. Standalone biometric verification deliberately returns 503 until a trusted provider exists. Do not claim liveness detection, independent server fingerprint matching or measured biometric accuracy. Manual ID confirmation remains a controlled alternative. No real hardware test was run for this deck.', ['backend/src/modules/portal/portal.service.js','backend/src/modules/portal/pickup-photo.js','backend/src/modules/biometric/biometric.service.js','frontend/src/portal/PickupVerification.web.tsx',G+': chapters 11–12',S+'08_parent_guardian_pickup.png'])

# 15 — Tests
p=Page('Testing: evidence with a clear boundary','VERIFICATION');p.titlebox('A fresh local frontend run, supported by broader test suites in the project.')
p.box(56,224,412,376,NAVY);p.text('34',87,239,344,122,79,WHITE,True);p.text('tests passed',89,385,340,46,28,WHITE,True);p.text('0 failed  •  0 skipped',89,458,340,35,18,'C2CBD7');p.text('npm test  /  frontend\n16 December 2026',89,531,340,54,14,'C2CBD7')
p.text('The executed suite checks',514,226,690,43,25,NAVY,True)
for i,t in enumerate(['Authentication and session behavior','Serial parsing and fingerprint presentation','Language completeness and image processing','Payment-session eligibility']):
 y=299+i*63;p.box(515,y+4,8,8,GOLD,r=4);p.text(t,543,y,670,48,19,NAVY)
p.text('Backend, live-provider, hardware and user-acceptance\nresults are not asserted by this frontend run.',515,567,686,64,16,MUTED)
p.note('The exact command executed was npm.cmd test in frontend, which runs node --experimental-strip-types --test scripts/*.test.cjs. It completed with 34 tests passed, zero failed, zero cancelled and zero skipped. The preserved output is presentation/frontend-test-results.txt. Tests include mocks and source-level harnesses; this is not a browser E2E pass or hardware validation. Backend test scripts are present for isolation, child safety, reports, communication and payments, but were not executed for this deck because this task does not modify application databases. Existing historical logs are separate evidence, not fresh results.', ['presentation/frontend-test-results.txt','frontend/package.json','frontend/scripts/*.test.cjs','backend/package.json',G+': chapter 33'])

# 16 — Challenges
p=Page('Engineering challenges and responses','DESIGN DECISIONS');p.titlebox('The difficult work lies in preserving meaning and permissions across workflows.')
rows=[('Many centers, private records','Tenant context + database policies + relationship checks'),('Retries and concurrent changes','Transactions, version checks and request keys'),('Unreliable integrations','Separate saved records from delivery; controlled fallbacks'),('Different users and languages','Role-specific screens; English and Amharic resources')]
for i,(a,b) in enumerate(rows):
 y=215+i*103;p.box(56,y,1168,86,WHITE);p.text(a,78,y+20,435,55,19,NAVY,True);p.line(514,y+43,559,y+43,MUTED,1.7,True);p.text(b,585,y+20,611,58,18,MUTED)
p.note('These are technical design challenges inferred from the implemented mechanisms, not an invented chronology of team incidents. Use concrete examples: tenancy blocks another center; version checks reject a stale form; idempotency returns the same logical order after retry; email/push delivery has independent status. Different workflows use different controls, so do not claim every endpoint implements identical idempotency or version semantics. Localization completeness tests do not replace language review with users.', [G+': chapters 4, 27, 30, 31 and 34','backend/src/db/tenant-pool.js','frontend/scripts/i18n-completeness.test.cjs'])

# 17 — Achievements
p=Page('What the project has achieved','PROJECT CONTRIBUTION',True);p.titlebox('A connected implementation of the daycare information journey.')
for i,(t,b) in enumerate([('Structured care records','Attendance, daily reports, health observations and child profiles.'),('Scoped participation','Four roles, daycare boundaries and child-level relationships.'),('Connected operations','Communication, pickup workflows, events, shop and billing modules.')]):
 y=221+i*132;p.text(f'0{i+1}',59,y,90,60,29,GOLD,True);p.text(t,160,y,1020,45,27,WHITE,True);p.text(b,160,y+62,1020,43,19,'C2CBD7')
p.note('The contribution is the integration of roles, workflows, records, interfaces and integrity rules within one application. These are implementation achievements supported by source, not measured effects on anxiety, efficiency, safety incidents or real daycare adoption. The team implemented the application logic; external AI generation, receipt services and sensor matching should be attributed to their providers/components. Transition: explain what is ready to show and where additional validation is needed.', [G+': chapters 1–34','backend/src/app.js','frontend/src/portal','frontend/src/screens'])

# 18 — Limits & next steps
p=Page('What still needs validation','LIMITATIONS & NEXT STEPS');p.titlebox('Implementation, external readiness and real-world evaluation are separate milestones.')
for i,(t,b,c) in enumerate([('External readiness','Verify configured AI, email, push and receipt providers in a controlled environment.',CYAN),('Pickup assurance','Test the physical scanner; add an authenticated device-to-server trust path.',PURPLE),('User evaluation','Run documented daycare tasks, usability sessions and representative load tests.',GREEN)]):
 p.card(56+i*397,224,374,302,f'0{i+1}',t,b,c)
p.box(56,558,1168,73,NAVY);p.text('Current boundary: the direct online shop-payment gateway is disabled.',80,578,1122,42,21,WHITE,True)
p.note('AI, push, SMTP and receipt verification depend on configuration and service availability. Shop direct online payment initiation/webhooks return PAYMENTS_UNAVAILABLE; do not present live Chapa checkout as complete. Cash and receipt workflows are distinct. Fingerprint assistance currently relies on staff photo confirmation, with no trusted fresh-capture proof. The guide leaves user acceptance unverified, and no new study or load benchmark was conducted for this presentation. Next steps are recommendations, not implemented promises.', ['backend/src/modules/payments/payments.service.js',G+': chapters 11, 17, 19, 21, 27 and 33'])

# 19 — Demo
p=Page('Live demonstration: follow Liya’s day','DEMONSTRATION PLAN');p.titlebox('Use an existing demonstration family and preserve the same narrative.')
p.browser(S+'03_caregiver_frontdesk_attendance.png',56,225,768,429)
for i,(t,b) in enumerate([('01  Prepare','Admin: show child, parent link and assigned caregiver.'),('02  Record','Caregiver: show attendance and the daily report workflow.'),('03  Read','Parent: open the matching report and messages.')]):
 y=221+i*142;p.text(t,915,y,307,34,21,NAVY,True);p.text(b,915,y+45,304,85,16,MUTED)
p.note('Preparation: use authorized demonstration accounts and safe sample records, not real families. Open relevant role sessions before presenting; confirm API availability and existing data. Narrate Hana and Liya even if the saved sample names differ. Show admin linkage, caregiver report and parent read in sequence. If write actions are needed, use a designated demo environment. This deck creation did not create records or change accounts. If the live app is unavailable, use these local screenshots and explicitly label the walkthrough as recorded UI evidence.', [S+'03_caregiver_frontdesk_attendance.png',G+': chapter 36','frontend/src/portal','frontend/src/screens'])

# 20 — Demo checkpoint
p=Page('Can Hana answer her original questions?','DEMONSTRATION CHECKPOINT');p.titlebox('Return to the same child and the same day.')
p.phone(A+'app-report.png',916,211,420)
for i,(t,b,c) in enumerate([('Did Liya eat?','Open the meals section in the saved report.',CYAN),('How did her day go?','Show activities, rest and caregiver observations.',PURPLE),('Is pickup accounted for?','Show an approved guardian and the attendance outcome.',GREEN)]):
 y=221+i*131;p.box(56,y,799,113,c);p.text(t,80,y+17,749,35,23,NAVY,True);p.text(b,80,y+68,749,30,17,MUTED)
p.note('Use the actual parent report to answer the opening questions. Scroll during a live demo to the report’s additional sections rather than pretending a single screenshot shows all details. A pickup flow must show approved authorization and the recorded attendance transition; do not assert a fresh fingerprint scan unless physical hardware was actually used. Close the demonstration by connecting the user experience to the database and permissions already explained.', [A+'app-report.png',G+': chapters 10, 11 and 13'])

# 21 — Closing
p=Page('Connected care. Clearer communication.','THANK YOU  /  QUESTIONS',True)
p.text('Connected care.\nClearer communication.',56,144,795,160,43,WHITE,True)
p.text('One child’s day, connected through\nrecords, roles and shared information.',61,370,769,100,26,'C2CBD7')
p.text('Questions & discussion',61,564,740,56,27,WHITE,True)
p.phone(A+'app-home.png',966,137,467)
p.note('Closing: Ankelba brings the daily care journey into a structured, role-aware application. Invite questions about architecture, database relationships, access control and verification. If asked for impact metrics or acceptance results, distinguish implemented functionality from evaluation that has not yet been conducted. The appendix provides implementation status, test traceability and local sources.', [G,'presentation/frontend-test-results.txt'])

# 22 — Scope appendix
p=Page('Feature status at this local snapshot','APPENDIX A  /  IMPLEMENTATION SCOPE');p.titlebox('Status refers to source inspection, unless a specific execution result is stated.')
rows=[('Core care, reports and communication','Implemented','Role and child scope still apply.'),('Events, store, billing and scheduling','Implemented','Some capabilities depend on package.'),('AI, email, push and receipt checks','Conditional','Configured providers and workers required.'),('Fingerprint-assisted pickup','Conditional','Hardware + staff confirmation; no trusted fresh-scan proof.'),('Direct online shop-payment gateway','Unavailable','Initiation and webhook processing return 503.'),('Usability, field impact and load targets','Not verified','No new acceptance study or performance benchmark.')]
for i,(f,status,b) in enumerate(rows):
 y=208+i*71;p.box(56,y,1168,63,WHITE if i%2==0 else 'F6F4EE',r=8);p.text(f,72,y+14,449,46,15,NAVY,True);p.text(status,536,y+14,173,40,14,NAVY,True);p.text(b,727,y+14,477,45,13,MUTED)
p.note('Use this appendix when examiners ask whether a feature is complete. Source inspection proves implementation exists, not successful provider delivery or field acceptance. The local guide was written for a 12 December 2026 snapshot and was cross-checked here against key source files on 16 December. Existing screenshots are saved assets whose capture dates were not independently established.', [G,'backend/src/modules/payments/payments.service.js','backend/src/modules/biometric/biometric.service.js','presentation/frontend-test-results.txt'])

# 23 — Test traceability
p=Page('How requirements connect to verification','APPENDIX B  /  TEST TRACEABILITY');p.titlebox('Examples of relevant suites; presence is not a claim of a fresh backend pass.')
rows=[('Authentication & sessions','frontend/scripts/auth-session.test.cjs','Fresh frontend run: passed'),('Fingerprint UI / serial parsing','biometric-serial + fingerprint-presentation','Fresh frontend run: passed'),('Daycare separation','phase2-daycare-isolation.test.cjs','Backend suite present; not rerun'),('Attendance & reporting','phase4-attendance + phase5-reports','Backend suites present; not rerun'),('Communication audience rules','phase6-communication-audiences.test.cjs','Backend suite present; not rerun')]
for i,(f,t,b) in enumerate(rows):
 y=214+i*81;p.box(56,y,1168,73,WHITE);p.text(f,73,y+14,352,50,16,NAVY,True);p.text(t,430,y+15,439,46,12,MUTED);p.text(b,886,y+15,319,46,13,NAVY)
p.note('Full backend paths begin backend/scripts/. Exact names for abbreviated entries: phase4-attendance-frontdesk.test.cjs and phase5-reports-health-metrics.test.cjs. Full frontend paths for serial/UI entries are frontend/scripts/biometric-serial.test.cjs and frontend/scripts/fingerprint-presentation.test.cjs. The frontend run also includes image-upload, i18n-completeness and payment-session. This is a selection for discussion, not exhaustive requirement coverage.', ['frontend/package.json','backend/package.json','presentation/frontend-test-results.txt','Ankelba_SRS_AI_Readable.md: §10–11'])

# 24 — Sources
p=Page('Local sources behind this presentation','APPENDIX C  /  SOURCE MAP');p.titlebox('All application visuals and implementation evidence came from the opened project.')
blocks=[('Requirements','Ankelba_Updated_Senior_Project_Proposal.docx\nAnkelba_SRS_AI_Readable.md'),('Implementation','frontend/src  •  backend/src  •  package manifests\nDatabase migrations and report / payment / access services'),('System explanation','docs/project-guide/Ankelba_Complete_System_Guide.md\nCross-checked against the local implementation'),('Visuals & verification','screenshots/  •  frontend/assets/  •  frontend/src/theme/\npresentation/frontend-test-results.txt')]
for i,(t,b) in enumerate(blocks):
 y=214+i*100;p.text(t,58,y,282,54,19,NAVY,True);p.text(b,358,y,850,68,15,MUTED);p.line(358,y+83,1224,y+83,BORDER,1)
p.note('The presentation uses only local project content, not GitHub retrieval, stock screenshots or generated UI. Notes on each slide name its evidence. The scenario is explicitly fictional. Screenshot counts and dashboard numbers are illustrative interface data, not research statistics. The accompanying outline and source file make the deck reviewable. Native PowerPoint text, shapes, connectors and notes are editable; screenshots and original artwork remain images.', ['presentation/slide-outline.md','presentation/build_deck.py','presentation/asset-manifest.json'])

for p in slides: p.finish()
deck=OUT/'Ankelba_Final_Year_Defense.pptx'; prs.save(deck)
outline=['# Ankelba — final defense presentation','', '21 main slides + 3 appendix slides. Prepared from the local workspace on 16 December 2026.','', 'Advisor name remains a clearly marked placeholder. Existing screenshots are local saved captures; no application data was changed.','']
for p in slides:
 outline.extend([f'## {p.n:02} — {p.title}','',p.notes,'','Local evidence:']+['- '+s for s in p.refs]+[''])
(OUT/'slide-outline.md').write_text('\n'.join(outline),encoding='utf-8')
(OUT/'asset-manifest.json').write_text(json.dumps({'source':'local opened project','screenshots_are_saved_captures':True,'application_modified':False,'assets':sorted(sources)},indent=2),encoding='utf-8')
(OUT/'layout-checks.txt').write_text('\n'.join(checks) if checks else 'No estimated text overflow detected.',encoding='utf-8')
thumb=Image.new('RGB',(1280,6*198),'#e4e4e4')
for i,p in enumerate(slides):
 im=p.im.resize((312,176)); x=(i%4)*320;y=(i//4)*198;thumb.paste(im,(x,y));ImageDraw.Draw(thumb).text((x+5,y+178),f'{i+1:02}  {p.title[:39]}',fill='black')
thumb.save(OUT/'slide-contact-sheet.jpg')
print(json.dumps({'file':str(deck),'slides':len(slides),'size_bytes':deck.stat().st_size,'warnings':checks},indent=2))

