"""Build the narrated evidence deck; requires ffmpeg, Poppler and Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import os,subprocess,re,shutil
root=Path(__file__).parent
ffmpeg=os.environ.get('RECALLOPS_FFMPEG') or shutil.which('ffmpeg')
if not ffmpeg:
 candidate=Path('/private/tmp/recallops-video-deps/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1')
 if candidate.exists():ffmpeg=str(candidate)
if not ffmpeg:raise RuntimeError('Install ffmpeg or set RECALLOPS_FFMPEG')
audio=root/'output/video/narration.aiff'
info=subprocess.run([ffmpeg,'-i',str(audio),'-hide_banner'],capture_output=True,text=True).stderr
h,m,s=map(float,re.search(r'Duration: (\d+):(\d+):([\d.]+)',info).groups());duration=h*3600+m*60+s
if duration>=300:raise RuntimeError('Narration must be shorter than five minutes')
folder=root/'output/video/frames';folder.mkdir(parents=True,exist_ok=True)
subprocess.run(['pdftoppm','-scale-to','1280','-png',str(root/'output/pdf/recallops-pitch.pdf'),str(folder/'deck')],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
images=sorted(folder.glob('deck-*.png'));assert images
font=None
for path in ['DejaVuSans.ttf','/System/Library/Fonts/Helvetica.ttc']:
 try:font=ImageFont.truetype(path,16);break
 except OSError:pass
if font is None:font=ImageFont.load_default()
paragraphs=[p for p in (root/'output/pdf/narration.txt').read_text().split('\n\n') if p.strip()]
assert len(paragraphs)==len(images)
weights=[len(p.split()) for p in paragraphs];total=sum(weights)
listing=[]
for i,path in enumerate(images):
 im=Image.open(path).convert('RGB');im.thumbnail((1280,680));frame=Image.new('RGB',(1280,720),'#101510');frame.paste(im,((1280-im.width)//2,(680-im.height)//2));draw=ImageDraw.Draw(frame);draw.text((25,694),'RecallOps | Recorded evidence presentation | Synthetic narration | No customer action executed',font=font,fill='#a9c58d');target=folder/f'scene-{i:02}.png';frame.save(target);listing.extend([f"file '{target}'",f'duration {duration*weights[i]/total:.4f}'])
listing.append(f"file '{folder/('scene-'+str(len(images)-1).zfill(2)+'.png')}'")
concat=root/'output/video/scenes.txt';concat.write_text('\n'.join(listing));output=root/'output/video/recallops-demo.mp4'
subprocess.run([ffmpeg,'-y','-f','concat','-safe','0','-i',str(concat),'-i',str(audio),'-r','24','-c:v','libx264','-preset','fast','-crf','23','-pix_fmt','yuv420p','-c:a','aac','-b:a','96k','-shortest','-movflags','+faststart',str(output)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
print(f'{output}: {duration:.2f} seconds')
