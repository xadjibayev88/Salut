timeout 100 node web/back.cjs ${1:-vivi}; python3 -c "
from PIL import Image
W=Image.new('RGB',(1600,1600))
for i in range(4):W.paste(Image.open('web/B%d.png'%i).convert('RGB'),(i%2*800,i//2*800))
W.save('p1.png')"
