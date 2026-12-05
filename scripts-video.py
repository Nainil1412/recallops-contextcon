from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import subprocess,re
root=Path(__file__).parent
ffmpeg=Path('/private/tmp/recallops-video-deps/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1')
audio=root/'output/video/narration.aiff'
info=subprocess.run([str(ffmpeg),'-i',str(audio),'-hide_banner'],capture_output=True,text=True).stderr
h,m,s=map(float,re.search(r'Duration: (\d+):(\d+):([\d.]+)',info).groups());duration=h*3600+m*60+s
paragraphs=[p for p in (root/'docs/DEMO-SCRIPT.txt').read_text().split('\n\n') if p.strip()]
e=root/'output/evidence'
images=[Path('/private/tmp/recallops-video-slide-1.png'),Path('/private/tmp/recallops-video-slide-2.png'),e/'01-workspace.png',e/'06-first-resolution.png',e/'04-approved-memory.png',e/'02-reuse.png',e/'05-after-revocation.png',Path('/private/tmp/recallops-video-slide-7.png'),Path('/private/tmp/recallops-video-slide-9.png')]
assert len(images)==len(paragraphs)
weights=[len(p.split()) for p in paragraphs];total=sum(weights)
folder=root/'output/video/frames';folder.mkdir(parents=True,exist_ok=True)
font=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',16)
listing=[]
for i,(path,weight) in enumerate(zip(images,weights)):
 im=Image.open(path).convert('RGB');im.thumbnail((1280,680))
 frame=Image.new('RGB',(1280,720),'#101510');frame.paste(im,((1280-im.width)//2,(680-im.height)//2))
 draw=ImageDraw.Draw(frame);draw.text((25,694),'RecallOps | Actual app screenshots | Edited walkthrough | Synthetic narration',font=font,fill='#a9c58d')
 target=folder/f'{i:02}.png';frame.save(target)
 listing.extend([f"file '{target}'",f'duration {duration*weight/total:.4f}'])
listing.append(f"file '{folder/(str(len(images)-1).zfill(2)+'.png')}'")
concat=root/'output/video/scenes.txt';concat.write_text('\n'.join(listing))
output=root/'output/video/recallops-demo.mp4'
subprocess.run([str(ffmpeg),'-y','-f','concat','-safe','0','-i',str(concat),'-i',str(audio),'-r','24','-c:v','libx264','-preset','fast','-crf','23','-pix_fmt','yuv420p','-c:a','aac','-b:a','96k','-shortest','-movflags','+faststart',str(output)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
print(f'{output}: {duration:.2f} seconds')
