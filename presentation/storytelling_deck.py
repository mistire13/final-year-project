from pathlib import Path
from zipfile import ZipFile
import json
from PIL import Image, ImageDraw
from pptx import Presentation

BASE=Path(__file__).resolve().parent
ns={'__file__':str(BASE/'build_deck.py')}
exec((BASE/'build_deck.py').read_text(encoding='utf-8').split('# 01 — Opening')[0],ns)
Page=ns['Page'];prs=ns['prs'];I=ns['inch']
CREAM='FFFBED';NAVY='061224';WHITE='FFFFFF';MUTED='5A6679';GOLD='F4B400'
CYAN='E6F8F9';PURPLE='F3EEF9';GREEN='EDF7ED';PINK='FDECEE';BORDER='ECE7DD'
A='frontend/assets/landing/';S='screenshots/'

def heading(title,section='LIYA’S DAY',dark=False):
 p=Page(title,section,dark);p.titlebox();return p
def tag(p,t,x,y,w=220,fill=WHITE,color=NAVY):
 p.box(x,y,w,48,fill,r=24);p.text(t,x+12,y+8,w-24,36,16,color,True,align='center')
def stage(p,active):
 names=['Prepare','Record','Share','Collect']
 for i,n in enumerate(names):
  x=56+i*146;tag(p,n,x,599,130,NAVY if i==active else WHITE,WHITE if i==active else MUTED)
def tile(p,x,y,w,h,label,sub='',fill=WHITE):
 p.box(x,y,w,h,fill)
 p.text(label,x+22,y+23,w-44,80,25,NAVY,True)
 if sub:p.text(sub,x+22,y+h-77,w-44,56,17,MUTED)
def arrow(p,x1,y1,x2,y2):p.line(x1,y1,x2,y2,NAVY,2,True)
def screenshot(p,path):p.browser(path,140,165,1000,493)

# 1. Preserve the established title and original project branding.
p=Page('Ankelba','FINAL-YEAR PROJECT DEFENSE / 2026')
p.image('frontend/assets/ankelba-artwork.jpg',49,78,420,170,crop=(25,42,455,220))
p.text('Connecting Parents\nand Daycare Centers',56,267,765,150,37,NAVY,True)
p.text('Stay connected to their day.',58,430,720,50,23,MUTED)
p.text('HiLCoE School of Computer Science and Technology',58,512,760,30,16,NAVY,True)
p.text('Arsema Alemayehu • Helina Fikru\nMelat Hailu • Mistire Tilahun',58,556,760,58,17,MUTED)
p.text('Advisor: [name to confirm]',58,627,760,23,12,MUTED)
p.phone(A+'app-home.png',916,112,505)

# 2. One fictional family, three visual questions.
p=heading('Liya is at daycare. Hana is at work.')
p.text('Hana + Liya / a fictional family',59,153,900,30,16,MUTED)
p.image('frontend/assets/design/04-export-0.jpg',55,219,390,368)
for i,(t,b,c) in enumerate([('Morning','Settled in?',CYAN),('Midday','Ate and rested?',PURPLE),('Pickup','Collected by whom?',GREEN)]):
 tile(p,490+i*246,267,226,220,t,b,c)
p.text('What is happening in Liya’s day?',490,544,718,69,29,NAVY,True)

# 3. The visual gap, rather than paragraphs about the problem.
p=heading('One day. Pieces of information.','THE COMMUNICATION GAP')
for x,y,t,c in [(72,221,'Notebook',CYAN),(72,453,'Phone call',PURPLE),(960,221,'Chat message',PINK),(960,453,'Pickup update',GREEN)]:
 tag(p,t,x,y,248,c)
for x1,y1,x2,y2 in [(320,245,480,331),(320,477,480,399),(960,245,800,331),(960,477,800,399)]:p.line(x1,y1,x2,y2,BORDER,2)
p.box(478,276,324,220,NAVY);p.text('?',500,290,280,115,70,WHITE,True,align='center');p.text('Liya’s whole day',495,423,292,48,23,WHITE,True,align='center')
p.text('The proposal’s problem: scattered records, incomplete context.',58,603,1160,44,20,MUTED,align='center')

# 4. Product reveal.
p=Page('One child. One connected story.','INTRODUCING ANKELBA',True)
p.text('One child.\nOne connected\nstory.',56,147,600,230,44,WHITE,True)
p.text('Caregiver records.\nParent stays informed.',60,433,560,110,25,'C2CBD7')
p.phone(A+'app-home.png',709,112,501);p.phone(A+'app-report.png',987,112,501)

# 5. Objectives reduced to three memorable outcomes.
p=heading('Record. Share. Protect.','PROJECT OBJECTIVES')
for i,(t,b,c) in enumerate([('Record','Organize each child’s day',CYAN),('Share','Connect parents and staff',PURPLE),('Protect','Control who sees and acts',GREEN)]):
 tile(p,56+i*397,253,374,260,t,b,c)
p.text('A centralized platform for daycare information.',58,576,1160,50,24,NAVY,True,align='center')

# 6. Every role connects to the story.
p=heading('Four roles. One connected day.','WHO MAKES THIS POSSIBLE?')
for i,(t,b,c) in enumerate([('Super Admin','Enables the daycare',CYAN),('Daycare Admin','Prepares Liya’s care',GREEN),('Caregiver','Records Liya’s day',PURPLE),('Parent','Follows Liya’s day',PINK)]):
 tile(p,56+i*297,269,278,240,t,b,c)
 if i<3:arrow(p,336+i*297,386,350+i*297,386)
p.text('Platform → daycare → child → family',58,574,1160,50,24,NAVY,True,align='center')

# 7–8. Large authentic portal captures, now part of the narrative.
p=heading('First, a daycare joins Ankelba.','SUPER ADMIN / PLATFORM WORKSPACE')
screenshot(p,S+'super_admin_console.png')
p=heading('The admin prepares Liya’s care.','DAYCARE ADMIN / CENTER WORKSPACE')
screenshot(p,S+'daycare_admin_dashboard.png')

# 9. One report, easy to understand categories.
p=heading('Meals, rest and play become a report.','CAREGIVER / DAILY REPORTING')
p.phone(A+'app-report.png',850,176,465)
for i,(t,c) in enumerate([('Meals',CYAN),('Rest',PURPLE),('Activities',GREEN),('Care notes',PINK)]):
 x=56+(i%2)*335;y=231+(i//2)*132;tag(p,t,x,y,292,c)
p.text('Liya’s day, recorded in one place.',57,520,711,48,25,NAVY,True)
stage(p,1)

# 10. Parent benefit visible in two real screens.
p=heading('Hana can see the day — and ask.','PARENT / REPORTS & MESSAGES')
p.phone(A+'app-home.png',668,188,452);p.phone(A+'app-messages.png',970,188,452)
p.text('What happened?',59,259,552,56,30,NAVY,True)
p.text('Read Liya’s update.',60,330,530,48,22,MUTED)
p.text('Need more detail?',59,423,552,56,30,NAVY,True)
p.text('Message the caregiver.',60,494,530,48,22,MUTED)
stage(p,2)

# 11. End-to-end workflow as a simple storyboard.
p=heading('One record moves the story forward.','HOW INFORMATION FLOWS')
for i,(t,b,c) in enumerate([('Prepare','Admin links Hana + Liya',CYAN),('Record','Caregiver saves the day',PURPLE),('Share','Hana reads the report',GREEN),('Collect','Staff confirms pickup',PINK)]):
 tile(p,56+i*297,252,278,260,t,b,c)
 if i<3:arrow(p,336+i*297,380,350+i*297,380)
p.text('The child stays at the center of every step.',57,578,1160,48,24,NAVY,True,align='center')

# 12. Architecture grounded in the report, reduced to primary layers.
p=heading('What connects the caregiver to Hana?','SYSTEM ARCHITECTURE')
tile(p,56,204,417,146,'Staff web portal','React + TypeScript',CYAN)
tile(p,807,204,417,146,'Parent mobile app','React Native + Expo',PURPLE)
arrow(p,265,350,265,403);arrow(p,1015,350,1015,403)
p.box(56,406,1168,94,NAVY);p.text('Express API',82,428,400,44,28,WHITE,True);p.text('Authenticate → authorize → save / read',501,435,680,42,21,'C2CBD7')
arrow(p,640,500,640,544)
p.box(320,548,640,94,WHITE);p.text('PostgreSQL',343,562,593,38,25,NAVY,True,align='center');p.text('Shared database • scoped records',343,608,593,30,16,MUTED,align='center')

# 13. Distinguish tenant and family access visually.
p=heading('Hana sees Liya’s records.','ACCESS CONTROL / TENANT ISOLATION')
p.box(56,202,738,355,CYAN);p.text('LIYA’S DAYCARE',80,223,660,28,14,MUTED,True)
tile(p,82,283,264,188,'Hana','Verified parent',WHITE)
tile(p,468,283,300,188,'Liya’s reports','Linked child',WHITE)
arrow(p,348,377,461,377)
p.box(856,202,368,355,PURPLE);p.text('ANOTHER DAYCARE',881,223,319,28,14,MUTED,True);p.text('Separate\nrecords',882,306,313,116,31,NAVY,True)
p.line(820,249,820,515,NAVY,3)
p.text('Account → role → daycare → child relationship',56,593,1168,49,24,NAVY,True,align='center')

# 14. Focused ERD; retain exact table names and explicit cardinalities.
p=heading('Liya connects the database records.','DATABASE DESIGN / SELECTED RELATIONSHIPS')
def entity(x,y,w,t,fill):
 p.box(x,y,w,78,fill,BORDER);p.text(t,x+14,y+22,w-28,40,21,NAVY,True,align='center')
entity(56,241,246,'users',CYAN);entity(385,241,246,'guardian_links',WHITE);entity(714,241,246,'children',GREEN)
p.line(302,279,385,279,NAVY,2);p.text('1 : many',307,245,78,25,11,MUTED)
p.line(631,279,714,279,NAVY,2);p.text('many : 1',636,245,80,25,11,MUTED)
entity(714,403,246,'daily_reports',PURPLE);p.line(837,319,837,403,NAVY,2);p.text('1 : many',851,348,110,28,14,MUTED)
entity(396,555,246,'report_meals',WHITE);entity(932,555,292,'report_activities',WHITE)
p.line(780,481,519,555,NAVY,2);p.line(893,481,1078,555,NAVY,2);p.text('1 : many',613,503,115,28,14,MUTED);p.text('1 : many',996,503,116,28,14,MUTED)
p.text('Parent ↔ child\nChild → reports\nReport → details',56,421,540,149,27,NAVY,True)
p.text('Daycare ownership applies across these records.',56,594,318,55,15,MUTED)

# 15. Transaction implementation without a paragraph.
p=heading('Save the whole report — or save none.','IMPLEMENTATION / TRANSACTIONS')
tag(p,'Caregiver taps Save',56,230,326,CYAN)
arrow(p,384,254,478,254)
p.box(484,200,740,308,NAVY);p.text('ONE TRANSACTION',510,224,680,28,14,GOLD,True)
for i,t in enumerate(['Report','Meals','Activities']):tag(p,t,514+i*232,299,209,WHITE)
p.text('COMMIT',514,406,250,47,28,WHITE,True);p.text('All related records saved',790,414,394,42,20,'C2CBD7')
p.text('If any step fails → roll back.',58,562,1160,66,30,NAVY,True,align='center')

# 16. Pickup as the conclusion of the child's day.
p=heading('Pickup closes Liya’s day.','AUTHORIZED PICKUP')
p.phone(A+'app-guardians.png',943,176,465)
for i,(t,b,c) in enumerate([('Approved adult','Guardian authorization',CYAN),('Identity confirmed','Staff confirmation',PURPLE),('Checkout saved','Attendance + audit record',GREEN)]):
 y=200+i*122;p.box(56,y,807,98,c);p.text(f'0{i+1}',77,y+26,73,47,24,NAVY,True);p.text(t,168,y+15,660,41,25,NAVY,True);p.text(b,169,y+61,650,29,16,MUTED)
p.text('Manual ID or fingerprint-assisted photo confirmation.',57,590,809,59,18,MUTED)

# 17. Tests: preserve measured evidence while reducing the read burden.
p=heading('Did the tested behaviors hold?','TESTING / RECORDED LOCAL RUN')
p.box(56,210,458,386,NAVY);p.text('34',89,222,390,148,86,WHITE,True);p.text('passed',91,392,381,53,32,WHITE,True);p.text('0 failed • 0 skipped',91,492,381,43,21,'C2CBD7')
for i,(t,c) in enumerate([('Sessions',CYAN),('Serial + pickup UI',PURPLE),('Language + images',GREEN),('Payment-session rules',PINK)]):
 tag(p,t,570,228+i*86,654,c)
p.text('Frontend npm test • 16 Dec 2026 • excludes backend, hardware and user acceptance',57,617,1166,37,15,MUTED)

# 18. Difficulties presented as pairs.
p=heading('Keep the day consistent, even when…','CHALLENGES / DESIGN RESPONSES')
for i,(left,right) in enumerate([('A request crosses daycares','Tenant + child access checks'),('A save is repeated or stale','Transactions + request/version checks'),('A delivery service is offline','Separate record saving from delivery')]):
 y=229+i*132;p.box(56,y,1168,108,[CYAN,PURPLE,GREEN][i]);p.text(left,79,y+26,495,64,23,NAVY,True);arrow(p,582,y+54,642,y+54);p.text(right,670,y+27,524,65,22,NAVY)

# 19. Achievement closes the opening questions.
p=heading('The questions now have a place to turn.','WHAT ANKELBA CONNECTS',True)
for i,(q,a) in enumerate([('Did Liya eat?','Daily report'),('How was her day?','Activities + caregiver messages'),('Who can collect her?','Approved guardian + checkout')]):
 y=232+i*129;p.text(q,59,y,520,73,29,WHITE,True);p.line(576,y+35,638,y+35,GOLD,2,True);p.text(a,679,y+9,533,75,25,'C2CBD7')

# 20. Honest limits, readable without the removed presenter notes.
p=heading('Built today. Validate next.','LIMITATIONS & NEXT STEPS')
for i,(t,b,c) in enumerate([('Providers','Verify live AI, email,\npush and receipt services.',CYAN),('Pickup trust','Test hardware; authenticate\nfresh scanner evidence.',PURPLE),('Real users','Evaluate usability,\nacceptance and load.',GREEN)]):
 tile(p,56+i*397,242,374,264,t,b,c)
p.box(56,560,1168,77,NAVY);p.text('Direct online shop payments remain disabled.',79,581,1120,43,23,WHITE,True,align='center')

# 21. One live-demo storyboard, same family.
p=heading('Now, follow Liya’s day in the app.','LIVE DEMONSTRATION')
p.image('frontend/assets/design/04-export-0.jpg',56,190,315,315)
for i,(t,b,c) in enumerate([('Prepare','Admin → family + caregiver',CYAN),('Record','Caregiver → daily report',PURPLE),('Read','Hana → report + message',GREEN),('Collect','Staff → approved pickup',PINK)]):
 y=186+i*106;p.box(427,y,797,90,c);p.text(f'0{i+1}',449,y+23,66,43,22,NAVY,True);p.text(t,536,y+11,250,41,24,NAVY,True);p.text(b,537,y+53,655,31,17,MUTED)
p.text('Same family.\nSame child.\nSame day.',59,528,320,104,23,NAVY,True)

# 22. Closing.
p=Page('Stay connected to their day.','THANK YOU / QUESTIONS',True)
p.text('Stay connected\nto their day.',56,178,812,166,47,WHITE,True)
p.text('Hana. Liya. Their daycare.',60,420,794,65,27,'C2CBD7')
p.text('Questions & discussion',60,576,795,58,25,WHITE,True)
p.phone(A+'app-home.png',966,137,467)

# 23–24. Concise academic backup, outside the main story.
p=heading('Implementation boundaries','APPENDIX / AVAILABLE FOR QUESTIONS')
for i,(t,b) in enumerate([('Core care + communication','Implemented; role and child permissions apply.'),('Shop, events, billing + scheduling','Implemented; package rules may apply.'),('AI, push, email + receipt checks','Depend on configured providers and workers.'),('Fingerprint-assisted pickup','Staff photo confirmation; no trusted fresh-scan proof.'),('Online shop gateway','Disabled; live payment success is not claimed.')]):
 y=212+i*84;p.box(56,y,1168,72,WHITE);p.text(t,78,y+17,471,46,18,NAVY,True);p.text(b,580,y+18,621,45,17,MUTED)
p=heading('Local evidence behind the story','APPENDIX / SOURCE MAP')
for i,(t,b) in enumerate([('Requirements','Project proposal + Ankelba_SRS_AI_Readable.md'),('Implementation','frontend/src + backend/src + database migrations'),('System guide','docs/project-guide/Ankelba_Complete_System_Guide.md'),('Visuals','screenshots/ + frontend/assets/ + theme tokens'),('Recorded test result','presentation/frontend-test-results.txt')]):
 y=215+i*82;p.text(t,57,y,322,46,22,NAVY,True);p.text(b,405,y+4,819,49,17,MUTED);p.line(405,y+61,1224,y+61,BORDER,1)

slides=ns['slides']
out=BASE/'Ankelba_Storytelling_Defense.pptx';prs.save(out)
with ZipFile(out) as z:assert not any(n.startswith('ppt/notesSlides/') for n in z.namelist())
for p in slides:p.finish()
thumb=Image.new('RGB',(1600,1500),'#ddd');d=ImageDraw.Draw(thumb)
for i,p in enumerate(slides):
 im=p.im.resize((392,221));x=(i%4)*400;y=(i//4)*250;thumb.paste(im,(x,y));d.text((x+5,y+224),str(i+1),fill='black')
thumb.save(BASE/'storytelling-contact-sheet.jpg')
def words(deck,count):
 return sum(len(s.text.split()) for p in list(deck.slides)[:count] for s in p.shapes if s.has_text_frame and s.top>I(70) and s.top<I(670))
old=Presentation(BASE/'Ankelba_Defense_No_Notes.pptx');ow=words(old,23);nw=words(prs,22)
stats={'slides':len(slides),'main_slides':22,'old_main_words':ow,'new_main_words':nw,'reduction_percent':round(100*(ow-nw)/ow),'notes':0,'layout_warnings':ns['checks']}
(BASE/'storytelling-validation.json').write_text(json.dumps(stats,indent=2),encoding='utf-8')
print(json.dumps(stats,indent=2))
