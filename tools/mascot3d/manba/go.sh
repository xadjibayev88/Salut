../b3/g/bin/python sbake.py | tail -1 && ../b3/g/bin/python stex.py | tail -1 && timeout 100 ../b3/v/bin/python sr.py sr_ 0,0 -50,0 60,10 -30,60 -90,-35 2>&1 | grep -iE "error|Traceback" ; python3 -c "
from PIL import Image
W=Image.new('RGB',(2200,1250),(40,30,130));
a=Image.open('sr_0.png').crop((0,270,1100,830));W.paste(a,(0,0),a);h=Image.open('s_hi.png').resize((1100,1100)).crop((0,270,1100,830));W.paste(h,(1100,0),h)
for i in range(1,5): a=Image.open(f'sr_{i}.png').crop((0,75,700,625)).resize((550,432));W.paste(a.resize((700,550)).crop((75,0,625,550)),((i-1)*550,620),a.resize((700,550)).crop((75,0,625,550)))
W.save('p.png')"
