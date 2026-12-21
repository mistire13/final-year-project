from pathlib import Path
import re,html,json
from reportlab.pdfgen import canvas
from reportlab.platypus import BaseDocTemplate,PageTemplate,Frame,Paragraph,Spacer,PageBreak,Table,TableStyle,Flowable,KeepTogether
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

HERE=Path(__file__).resolve().parent
PDF=HERE/'Ankelba_Complete_Defense_Guide.pdf'
SOURCE=HERE/'Ankelba_Complete_Defense_Guide_Full.md'
for name,file in [('Body','arial.ttf'),('Bold','arialbd.ttf'),('Italic','ariali.ttf'),('Mono','consola.ttf')]:
 pdfmetrics.registerFont(TTFont(name,str(Path('C:/Windows/Fonts')/file)))
pdfmetrics.registerFontFamily('Body',normal='Body',bold='Bold',italic='Italic',boldItalic='Bold')
NAVY=colors.HexColor('#142D3B');GREEN=colors.HexColor('#256D5B');INK=colors.HexColor('#263640');MUTED=colors.HexColor('#63747E');LIGHT=colors.HexColor('#F1F5F3');LINE=colors.HexColor('#D5DFDA');GOLD=colors.HexColor('#D29B4A')
W,H=A4;M=48;WIDTH=W-M*2
styles={
'body':ParagraphStyle('body',fontName='Body',fontSize=10.2,leading=15.1,textColor=INK,spaceAfter=8,allowWidows=0,allowOrphans=0),
'h1':ParagraphStyle('h1',fontName='Bold',fontSize=23,leading=29,textColor=NAVY,spaceBefore=7,spaceAfter=19,keepWithNext=True),
'h2':ParagraphStyle('h2',fontName='Bold',fontSize=13.4,leading=18,textColor=GREEN,spaceBefore=14,spaceAfter=8,keepWithNext=True),
'indexh2':ParagraphStyle('indexh2',fontName='Bold',fontSize=10.5,leading=14.4,textColor=GREEN,spaceBefore=12,spaceAfter=5,keepWithNext=True),
'source':ParagraphStyle('source',fontName='Body',fontSize=8.4,leading=12,textColor=MUTED,spaceBefore=5,spaceAfter=10),
'small':ParagraphStyle('small',fontName='Body',fontSize=9.1,leading=13.2,textColor=INK,spaceAfter=6),
'bullet':ParagraphStyle('bullet',fontName='Body',fontSize=10.2,leading=15.1,textColor=INK,leftIndent=13,firstLineIndent=0,bulletIndent=0,spaceAfter=6),
'table':ParagraphStyle('table',fontName='Body',fontSize=8.3,leading=11.8,textColor=INK,spaceAfter=0,splitLongWords=True),
'th':ParagraphStyle('th',fontName='Bold',fontSize=8.4,leading=11.8,textColor=colors.white,spaceAfter=0),
'answer':ParagraphStyle('answer',fontName='Body',fontSize=10.4,leading=15.7,textColor=NAVY,backColor=LIGHT,borderPadding=10,spaceBefore=9,spaceAfter=15),
'toc':ParagraphStyle('toc',fontName='Body',fontSize=9.7,leading=13.5,leftIndent=0,firstLineIndent=0,spaceBefore=3,textColor=INK),
}
def markup(s):
 s=html.escape(s)
 s=re.sub(r'\*\*(.+?)\*\*',r'<b>\1</b>',s)
 s=re.sub(r'`([^`]+)`',r'<font name="Mono">\1</font>',s)
 return s

class ProcessDiagram(Flowable):
 def __init__(self,title,steps,note):
  Flowable.__init__(self);self.title=title;self.steps=steps;self.note=note;self.width=WIDTH;self.height=56+len(steps)*49+32
 def draw(self):
  c=self.canv;c.setFillColor(GREEN);c.setFont('Bold',11);c.drawString(0,self.height-15,self.title)
  y=self.height-59
  for i,(label,detail) in enumerate(self.steps):
   c.setFillColor(LIGHT);c.setStrokeColor(LINE);c.roundRect(0,y,WIDTH,36,6,fill=1,stroke=1)
   c.setFillColor(GREEN);c.circle(17,y+18,10,fill=1,stroke=0);c.setFillColor(colors.white);c.setFont('Bold',9);c.drawCentredString(17,y+15,str(i+1))
   c.setFillColor(NAVY);c.setFont('Bold',9.5);c.drawString(34,y+22,label)
   c.setFillColor(MUTED);c.setFont('Body',8.3);c.drawString(34,y+9,detail)
   if i<len(self.steps)-1:
    c.setStrokeColor(GREEN);c.line(WIDTH/2,y-2,WIDTH/2,y-10);c.line(WIDTH/2,y-10,WIDTH/2-3,y-7);c.line(WIDTH/2,y-10,WIDTH/2+3,y-7)
   y-=49
  p=Paragraph(markup(self.note),styles['source']);pw,ph=p.wrap(WIDTH,50);p.drawOn(c,0,4)

diagrams={
'architecture':('Figure 1. A request travels through the system',[
('User interface','Parent app, caregiver terminal, daycare portal or operator console'),('API and middleware','Readiness, authentication, validation, role and tenant checks'),('Feature service','Business rules, relationships, state transitions and transactions'),('PostgreSQL','Persistent records, constraints, row-level security and queued work'),('Workers and external services','Email, push, scheduled jobs, AI or receipt evidence as applicable')],'The scanner attaches to the staff browser; it is not a trusted database credential.'),
'attendance':('Figure 2. The normal daily attendance decision',[
('No event for the local day','Authorized staff may record checkin or absent'),('Checkin recorded','The child is eligible for the controlled pickup workflow'),('Pickup checks','Current staff scope, approved adult and required identity confirmation'),('Checkout committed','Attendance, verification and audit evidence are saved'),('Repeated checkout','Rejected because the latest state is no longer checkin')],'Absent is an alternative initial record. The ordinary path does not silently rewrite it.'),
'ai':('Figure 3. AI guide response paths',[
('Authenticated question','Check session ownership, selected child linkage and language'),('Safety classification','Matching concern: prepared redirection; otherwise continue'),('Provider context','Consent controls structured age/allergy/diet context'),('Provider and output checks','Timeout, failure or unusable output: prepared-guidance fallback'),('Response and history','Return source label, disclaimer and the owned chat context')],'Provider fallback requires a reachable backend; it is not general offline operation.'),
'orders':('Figure 4. Order fulfillment and payment are separate',[
('Placed','Stock and historical unit prices recorded transactionally'),('Confirmed','Administrator accepts the order'),('Ready for pickup','Goods prepared; payment still checked separately'),('Collected','Allowed only with the required paid state'),('Cancellation / cash return','Use allowed state transitions, retained evidence and stock rules')],'A refund records an attested cash return; the application does not transfer money.'),
'receipts':('Figure 5. Receipt verification protects the payment record',[
('Create request','Freeze current target, balance, receiver, provider and validity'),('Submit proof','A reference or a validated image; OCR only extracts candidates'),('Verify evidence','Compare transaction facts and prevent reference reuse'),('Apply or reconcile','Apply once if target still matches; otherwise retain review state'),('Display result','Differentiate applied, review, rejection and verified-unapplied')],'Cancellation is for eligible unpaid/unsubmitted requests, not reversal of verified money.'),
'background':('Figure 6. Stored work and realtime notifications',[
('Business action saved','Commit the record and relevant durable delivery work'),('Worker claims queued work','Coordination, state and lease prevent conflicting processing'),('Eligibility rechecked','Account, tenant, session, preferences and record state'),('Provider attempt','Send/check delivery; retry or record failure as appropriate'),('Client refresh','Authorized live hints plus reload on reconnect/foreground')],'Queueing, provider acceptance and a person reading the item are different outcomes.'),
}

class Book(BaseDocTemplate):
 def __init__(self,path):
  BaseDocTemplate.__init__(self,str(path),pagesize=A4,rightMargin=M,leftMargin=M,topMargin=55,bottomMargin=47,title='Ankelba — Complete System and Defense Guide',author='Ankelba Project Study Guide',subject='Beginner-friendly feature logic, frontend, backend, workers and defense preparation',pageCompression=1)
  self.addPageTemplates(PageTemplate(id='book',frames=[Frame(M,47,WIDTH,H-102,id='normal',leftPadding=0,rightPadding=0,topPadding=0,bottomPadding=0)],onPage=self.decorate))
 def decorate(self,c,doc):
  if doc.page==1:return
  c.saveState();c.setFillColor(MUTED);c.setFont('Body',8);c.drawString(M,H-30,'ANKELBA  /  COMPLETE SYSTEM & DEFENSE GUIDE');c.drawRightString(W-M,H-30,'12 DECEMBER 2026')
  c.setStrokeColor(LINE);c.line(M,H-38,W-M,H-38);c.line(M,34,W-M,34)
  c.setFont('Body',8);c.drawString(M,22,'Implementation snapshot • Plain-English study edition');c.drawRightString(W-M,22,str(doc.page));c.restoreState()
 def afterFlowable(self,f):
  if isinstance(f,Paragraph) and hasattr(f,'bookmark'):
   self.canv.bookmarkPage(f.bookmark)
   self.canv.addOutlineEntry(f.getPlainText(),f.bookmark,0,False)
   self.notify('TOCEntry',(0,f.getPlainText(),self.page,f.bookmark))

class Cover(Flowable):
 def __init__(self):Flowable.__init__(self);self.width=WIDTH;self.height=H-106
 def draw(self):
  c=self.canv
  c.setFillColor(NAVY);c.rect(-M,-47,W,H,fill=1,stroke=0)
  c.setFillColor(GREEN);c.rect(-M,35,12,self.height-40,fill=1,stroke=0)
  c.setFillColor(GOLD);c.setFont('Bold',11);c.drawString(0,self.height-45,'DEFENSE PREPARATION  /  STUDY EDITION')
  c.setFillColor(colors.white);c.setFont('Bold',47);c.drawString(0,self.height-130,'ANKELBA')
  c.setFont('Bold',26);c.drawString(0,self.height-183,'The complete system');c.drawString(0,self.height-217,'and defense guide')
  intro=Paragraph('Understand the visible features, the rules behind them, and the background processes that keep the application working.',ParagraphStyle('coverintro',fontName='Body',fontSize=14,leading=21,textColor=colors.HexColor('#D9E5E0')))
  _,ph=intro.wrap(WIDTH-35,120);intro.drawOn(c,0,self.height-255-ph)
  c.setStrokeColor(colors.HexColor('#43616B'));c.line(0,225,WIDTH,225)
  c.setFont('Body',12);c.setFillColor(colors.white)
  for i,t in enumerate(['Beginner definitions and daycare examples','Every backend module mapped to the source','Frontend • API • Database • Workers • Hardware','Presentation walkthrough and 10 examiner Q&As']):c.drawString(0,193-i*27,t)
  c.setFillColor(GOLD);c.setFont('Bold',10);c.drawString(0,48,'SOURCE SNAPSHOT: 12 DECEMBER 2026')
  c.setFillColor(colors.HexColor('#CADBD5'));c.setFont('Body',9);c.drawString(0,25,'Based on the project workspace. Implementation and verification are distinguished.')

def make_table(lines):
 rows=[[x.strip() for x in l.strip().strip('|').split('|')] for l in lines]
 rows=[r for r in rows if not all(re.fullmatch(r'[:\- ]+',v or '-') for v in r)]
 n=len(rows[0]);rows=[r+['']*(n-len(r)) for r in rows]
 if n==2:widths=[WIDTH*.31,WIDTH*.69]
 elif n==3:widths=[WIDTH*.24,WIDTH*.20,WIDTH*.56]
 elif n==4:widths=[WIDTH*.11,WIDTH*.34,WIDTH*.47,WIDTH*.08]
 else:widths=[WIDTH/n]*n
 if rows[0]==['Prefix','Mounted router or guard','Line']:widths=[WIDTH*.43,WIDTH*.49,WIDTH*.08]
 if rows[0]==['Module','Chapters','Responsibility']:widths=[WIDTH*.23,WIDTH*.14,WIDTH*.63]
 if rows[0]==['Segment','What to show','What to explain']:widths=[WIDTH*.20,WIDTH*.32,WIDTH*.48]
 cells=[[Paragraph(markup(v),styles['th'] if i==0 else styles['table']) for v in r] for i,r in enumerate(rows)]
 t=Table(cells,colWidths=widths,repeatRows=1,hAlign='LEFT',splitByRow=1)
 t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),NAVY),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,LIGHT]),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),7),('RIGHTPADDING',(0,0),(-1,-1),7),('TOPPADDING',(0,0),(-1,-1),6),('BOTTOMPADDING',(0,0),(-1,-1),6),('LINEBELOW',(0,0),(-1,0),.6,GREEN),('LINEBELOW',(0,1),(-1,-1),.3,LINE)]))
 return t

story=[Cover(),PageBreak(),Paragraph('Contents',styles['h1'])]
story.append(Paragraph('Read the plain-English chapters first. Use the source appendices when you need exact files, routes, migrations or test names. The final section contains the ten examiner questions and answers.',styles['body']))
toc=TableOfContents();toc.levelStyles=[styles['toc']];toc.dotsMinLevel=0;story.extend([toc,PageBreak()])
lines=SOURCE.read_text(encoding='utf-8').splitlines();i=0;chapter=0;indexmode=False
while i<len(lines):
 line=lines[i].strip()
 if not line:i+=1;continue
 if i==0 and line.startswith('# '):i+=1;continue
 if line.startswith('# '):
  if chapter or len(story)>6:story.append(PageBreak())
  title=line[2:];chapter+=1;indexmode=title.startswith('Appendix')
  p=Paragraph(markup(title),styles['h1']);p.bookmark=f'chapter-{chapter}';story.append(p);i+=1;continue
 if line.startswith('## '):
  p=Paragraph(markup(line[3:]),styles['indexh2'] if indexmode else styles['h2']);story.append(p);i+=1;continue
 if line.startswith('{{diagram:'):
  key=line[len('{{diagram:'):-2];story.extend([Spacer(1,7),ProcessDiagram(*diagrams[key]),Spacer(1,12)]);i+=1;continue
 if line.startswith('|'):
  block=[]
  while i<len(lines) and lines[i].strip().startswith('|'):block.append(lines[i].strip());i+=1
  story.extend([make_table(block),Spacer(1,10)]);continue
 if line.startswith('- '):
  story.append(Paragraph(markup(line[2:]),styles['bullet'] if not indexmode else ParagraphStyle('smallbullet',parent=styles['small'],leftIndent=12,bulletIndent=0),bulletText='•'));i+=1;continue
 text=line;i+=1
 while i<len(lines) and lines[i].strip() and not re.match(r'^(#|\||- |\{\{)',lines[i].strip()):text+=' '+lines[i].strip();i+=1
 sty=styles['source'] if text.startswith('Sources:') else styles['answer'] if text.startswith('Short spoken answer:') else styles['small'] if indexmode else styles['body']
 story.append(Paragraph(markup(text),sty))

doc=Book(PDF);doc.multiBuild(story)
from pypdf import PdfReader
reader=PdfReader(str(PDF));print(json.dumps({'pdf':str(PDF),'pages':len(reader.pages),'bytes':PDF.stat().st_size,'chapters':chapter}))
