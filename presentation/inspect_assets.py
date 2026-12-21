from PIL import Image,ImageOps,ImageDraw
from pathlib import Path
from docx import Document
root=Path.cwd(); out=root/'presentation'
files=list((root/'screenshots').glob('0*.png'))+[root/'screenshots/demo-report-capture.png',root/'screenshots/landing-real-app-desktop.png',root/'frontend/assets/ankelba-artwork.jpg',root/'frontend/assets/design/24-logo-0.jpg']+list((root/'frontend/assets/landing').glob('*.png'))
w=1400; cellw=280; cellh=300
sheet=Image.new('RGB',(w,((len(files)+4)//5)*cellh),'#eeeeee'); d=ImageDraw.Draw(sheet)
for i,p in enumerate(files):
 im=Image.open(p); print(p.relative_to(root), im.size)
 thumb=ImageOps.contain(im,(264,260)); x=(i%5)*cellw+(cellw-thumb.width)//2;y=(i//5)*cellh
 sheet.paste(thumb,(x,y));d.text(((i%5)*cellw+6,y+264),p.name,fill='black')
sheet.save(out/'asset-contact-sheet.jpg')
doc=Document(root/'Ankelba_Updated_Senior_Project_Proposal.docx')
for i,p in enumerate(doc.paragraphs):
 if 'objective' in p.text.lower() or 'advisor' in p.text.lower() or 'adviser' in p.text.lower():
  print('\nPROPOSAL:', '\n'.join(x.text for x in doc.paragraphs[max(0,i-1):i+14]))
