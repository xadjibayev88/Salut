rm -f v_rig.npz; ../b3/g/bin/python -c "import vivi;vivi.body()"; timeout 115 ../b3/v/bin/python vanim.py stills 2>&1 | grep -iE "error|Traceback|File|line" ; ../b3/g/bin/python sheet.py v
