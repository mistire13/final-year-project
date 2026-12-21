from PIL import Image,ImageDraw
from pathlib import Path
import re
base=Path('presentation');files=sorted((base/'powerpoint-render').glob('*.PNG'),key=lambda p:int(re.search(r'(\d+)',p.stem)[1]))
sheet=Image.new('RGB',(1600,6*250),'#ddd');d=ImageDraw.Draw(sheet)
for i,p in enumerate(files):
 im=Image.open(p);im.thumbnail((392,221));x=(i%4)*400;y=(i//4)*250;sheet.paste(im,(x,y));d.text((x+8,y+225),str(i+1),fill='black')
sheet.save(base/'powerpoint-contact-sheet.jpg');print('Rendered slides:',len(files))
