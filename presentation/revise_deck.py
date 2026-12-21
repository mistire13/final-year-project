from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from lxml import etree
from pptx import Presentation
from pptx.util import Inches
root=Path.cwd(); base=root/'presentation'
# Reuse the existing presentation design helpers without rebuilding the original deck.
helper=(base/'build_deck.py').read_text(encoding='utf-8').split('# 01 — Opening')[0]
namespace={'__file__':str(base/'build_deck.py')};exec(helper,namespace)
prs=Presentation(base/'Ankelba_Final_Year_Defense.pptx');namespace['prs']=prs
Page=namespace['Page'];inch=namespace['inch']
for title,section,asset in [
 ('Daycare Admin: a clear view of daily care','DAYCARE ADMIN WORKSPACE','screenshots/daycare_admin_dashboard.png'),
 ('Super Admin: overseeing the platform','SUPER ADMIN WORKSPACE','screenshots/super_admin_console.png')]:
 p=Page(title,section);p.titlebox();p.browser(asset,140,165,1000,493)
# Insert the two dedicated screenshot slides directly after the four-role overview.
ids=prs.slides._sldIdLst
new=list(ids)[-2:]
for item in new:ids.remove(item)
for i,item in enumerate(new):ids.insert(6+i,item)
# Replace the older admin overview graphic in the implementation slide with the actual local portal capture.
for s in prs.slides:
 texts=' '.join(sh.text for sh in s.shapes if sh.has_text_frame)
 if 'Built as one connected application' in texts:
  for sh in list(s.shapes):
   if sh.shape_type==13:
    el=sh._element;el.getparent().remove(el)
  from PIL import Image
  path=root/'screenshots/daycare_admin_dashboard.png';im=Image.open(path)
  w,h=813,454;scale=min(w/im.width,h/im.height);pw,ph=im.width*scale,im.height*scale
  s.shapes.add_picture(str(path),inch(56+(w-pw)/2),inch(212+(h-ph)/2),inch(pw),inch(ph))
# Renumber all slide footers.
for number,s in enumerate(prs.slides,1):
 for sh in s.shapes:
  if sh.has_text_frame and sh.left>inch(1100) and sh.top>inch(675):
   if sh.text.strip().isdigit():
    sh.text_frame.paragraphs[0].runs[0].text=f'{number:02}'
out=base/'Ankelba_Defense_No_Notes.pptx';prs.save(out)
# Remove notes from the package, including notes slides, notes masters and relationships.
with ZipFile(out) as z:parts={n:z.read(n) for n in z.namelist() if not n.startswith(('ppt/notesSlides/','ppt/notesMasters/'))}
for name,data in list(parts.items()):
 if name.endswith('.rels'):
  xml=etree.fromstring(data)
  for item in list(xml):
   if item.get('Type','').endswith(('/notesSlide','/notesMaster')):xml.remove(item)
  parts[name]=etree.tostring(xml,xml_declaration=True,encoding='UTF-8',standalone=True)
 elif name=='[Content_Types].xml':
  xml=etree.fromstring(data)
  for item in list(xml):
   if item.get('PartName','').startswith(('/ppt/notesSlides/','/ppt/notesMasters/')):xml.remove(item)
  parts[name]=etree.tostring(xml,xml_declaration=True,encoding='UTF-8',standalone=True)
 elif name=='ppt/presentation.xml':
  xml=etree.fromstring(data)
  for item in list(xml):
   if etree.QName(item).localname=='notesMasterIdLst':xml.remove(item)
  parts[name]=etree.tostring(xml,xml_declaration=True,encoding='UTF-8',standalone=True)
with ZipFile(out,'w',ZIP_DEFLATED) as z:
 for name,data in parts.items():z.writestr(name,data)
r=Presentation(out)
with ZipFile(out) as z:
 assert not any(n.startswith(('ppt/notesSlides/','ppt/notesMasters/')) for n in z.namelist())
 for source in ['daycare_admin_dashboard.png','super_admin_console.png']:
  payload=(root/'screenshots'/source).read_bytes(); assert any(z.read(n)==payload for n in z.namelist() if n.startswith('ppt/media/'))
print('Created:',out)
print('Slides:',len(r.slides),'Notes parts: 0; both requested local screenshots embedded.')
