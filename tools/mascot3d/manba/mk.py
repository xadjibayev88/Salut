import base64,json
h=open('web/index.src.html').read();g=lambda n:base64.b64encode(open(n+'-lite.glb','rb').read()).decode()
h=h.replace('/*CAMS*/',open('web/cams.js').read()).replace('/*GLB*/','window.GLB='+json.dumps(dict(vivi=g('vivi'),safar=g('safar')))).replace('/*JS*/',open('web/b.js').read().replace('</script','<\\/script'));open('vivi-safar-3d.html','w').write(h);print(len(h)/1e6)
