import sys
if sys.argv[1]=='v':from vanim import *;c=Vivi(1100,24)
else:from sanim import *;c=Safar(1100,24);
import kit
c.zoom=1.;c.set('salom',0.);c.render(HERE+f'/cmp_{sys.argv[1]}.png')
