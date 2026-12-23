../b3/g/bin/python vtex.py && timeout 100 ../b3/v/bin/python vr.py vr_ 0,0 -50,0 60,5 180,5 -120,5 2>&1 | grep -iE "error|Traceback|line" ; python3 -c "
from PIL import Image
W=Image.new('RGB',(2200,1650),(40,30,130));a=Image.open('vr_0.png');W.paste(a,(0,0),a);h=Image.open('v_hi.png').resize((1100,1100));W.paste(h,(1100,0),h)
for i in range(1,5): a=Image.open(f'vr_{i}.png');W.paste(a,((i-1)*550,1100),a)
W.save('p.png')"
