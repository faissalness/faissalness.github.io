"""Create small visual and silent fixtures for local creative-browser-test.py.
No copyrighted materials, audio synthesis or music: silent audio track only.
Requires Python Pillow, reportlab, ffmpeg; optional pillow-heif to test HEIC.
"""
from pathlib import Path
import os,subprocess,wave
from PIL import Image,ImageDraw,ImageFont
from reportlab.pdfgen.canvas import Canvas
p=Path(os.environ.get('FJ_CREATIVE_FIXTURES',Path(__file__).resolve().parents[1]/'.creative-deps/fixtures'))
p.mkdir(parents=True,exist_ok=True)
im=Image.new('RGB',(512,360),'white');d=ImageDraw.Draw(im)
d.rectangle((20,20,160,160),fill='red');d.rectangle((160,40,300,200),fill='blue')
try: font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',42)
except OSError: font=ImageFont.load_default(size=42)
d.text((20,240),'HELLO FJ OCR',fill='black',font=font)
im.save(p/'sample.png');im.save(p/'sample.webp')
frame=im.crop((0,0,128,128));frame.save(p/'frame.png')
frame.save(p/'sample.gif',save_all=True,append_images=[Image.new('RGB',(128,128),'green')],duration=120,loop=0)
c=Canvas(str(p/'sample.pdf'));c.drawString(40,700,'Hello FJ PDF');c.showPage();c.drawString(40,700,'Page two');c.save()
with wave.open(str(p/'sample.wav'),'wb') as w: w.setnchannels(2);w.setsampwidth(2);w.setframerate(44100);w.writeframes(bytes(44100*4*2))
subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i','color=c=black:s=320x240:r=20:d=2','-f','lavfi','-i','anullsrc=r=44100:cl=stereo','-t','2','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-y',str(p/'sample.mp4')],check=True)
try:
 from pillow_heif import register_heif_opener
 register_heif_opener();im.save(p/'sample.heic',format='HEIF')
except ImportError: print('Optional pillow-heif missing; HEIC fixture skipped.')
