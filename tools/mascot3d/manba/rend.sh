# $1 = v|s
s=vanim.py;[ $1 = s ] && s=sanim.py
for n in $(../b3/g/bin/python -c "import $([ $1 = s ] && echo safar || echo vivi) as K;print(*K.NAMES)");do ../b3/v/bin/python $s frames $n 560 15 >/dev/null 2>fr/$1.err;done;echo tayyor > fr/$1.done
