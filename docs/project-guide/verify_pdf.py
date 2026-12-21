from pathlib import Path
from pypdf import PdfReader
import pypdfium2 as pdfium
from PIL import Image,ImageOps,ImageDraw
import pdfplumber,json,re
HERE=Path(__file__).resolve().parent
path=HERE/'Ankelba_Complete_Defense_Guide.pdf'
reader=PdfReader(str(path))
texts=[p.extract_text() or '' for p in reader.pages]
checks={
 'page_count':len(texts),
 'empty_pages':[i+1 for i,t in enumerate(texts) if len(t.strip())<90],
 'replacement_characters':sum(t.count('\ufffd') for t in texts),
 'question_headings':sum(len(re.findall(r'Question (?:10|[1-9])\.',t)) for t in texts),
 'last_page_contains_final_answer':'We can explain the implemented system' in texts[-1],
 'bookmark_count':len(reader.outline),
 'extracted_characters':sum(map(len,texts)),
}
selected=[0,1,2,3]
for key in ['0. Start here:','Figure 1.','Figure 4.','28. Background workers','Appendix A. Feature','Appendix B. API','Appendix C. Database','Appendix D. Complete','Appendix E. Tests','Question 1.','Question 10.']:
 matches=[i for i,t in enumerate(texts) if key in t and i>3]
 if matches:selected.append(matches[0])
selected.append(len(texts)-1);selected=sorted(set(selected))
render_dir=HERE/'qa';render_dir.mkdir(exist_ok=True)
pdf=pdfium.PdfDocument(str(path))
thumbs=[]
for idx in selected:
 img=pdf[idx].render(scale=1.1).to_pil().convert('RGB')
 img.save(render_dir/f'page-{idx+1:03}.png')
 img.thumbnail((300,425))
 tile=Image.new('RGB',(320,459),'#E4E8E5');tile.paste(img,((320-img.width)//2,10));d=ImageDraw.Draw(tile);d.text((12,438),f'Page {idx+1}',fill='black');thumbs.append(tile)
for start in range(0,len(thumbs),8):
 batch=thumbs[start:start+8];sheet=Image.new('RGB',(320*4,459*((len(batch)+3)//4)),'#CFD8D3')
 for j,t in enumerate(batch):sheet.paste(t,((j%4)*320,(j//4)*459))
 sheet.save(render_dir/f'contact-sheet-{start//8+1}.png')
outside=[]
with pdfplumber.open(path) as p:
 for i,page in enumerate(p.pages):
  for ch in page.chars:
   if ch['x0'] < -1 or ch['x1']>page.width+1 or ch['top'] < -1 or ch['bottom']>page.height+1:
    outside.append({'page':i+1,'text':ch['text'],'box':[ch['x0'],ch['top'],ch['x1'],ch['bottom']]})
checks['characters_outside_page']=outside[:25];checks['outside_count']=len(outside);checks['rendered_sample_pages']=[x+1 for x in selected]
(render_dir/'verification.json').write_text(json.dumps(checks,indent=2),encoding='utf-8')
print(json.dumps(checks))
