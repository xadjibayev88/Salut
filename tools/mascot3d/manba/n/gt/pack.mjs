import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS,KHRMeshQuantization,EXTMeshoptCompression} from '@gltf-transform/extensions';import {dedup,prune,weld,simplifyPrimitive,textureCompress,quantize,reorder,meshopt} from '@gltf-transform/functions';import {MeshoptSimplifier,MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';import sharp from 'sharp';import fs from 'fs'
const [,,src,out,ratio,tex,kind]=process.argv;await MeshoptSimplifier.ready;await MeshoptEncoder.ready
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});const d=await io.read(src);await d.transform(dedup(),weld())
let a=0,b=0;for(const m of d.getRoot().listMeshes()){const n=m.getName(),p=m.listPrimitives()[0],c=p.getIndices().getCount()/3;a+=c;let r=1,e=.002
 if(n==='tana'){r=+ratio;e=.0025}else if(n==='bilaklar'){r=.3;e=.002}else if(/^(libos_|cup|mic|gift|mag|bag|cloud|pillow|crown|gear|heart|drop|star|spark|tri|ok|err|book|pointer|bulb|q|note|dot|thumb|ex|z|sw|chiziq|arrow)/.test(n)){r=.3;e=.012}
 if(r<1&&!p.listTargets().length)simplifyPrimitive(p,{simplifier:MeshoptSimplifier,ratio:r,error:e,lockBorder:false});const c2=p.getIndices().getCount()/3;b+=c2;if(c>4000)console.log(n,c,'->',c2)}
console.log('uchburchak',a,'->',b)
await d.transform(textureCompress({encoder:sharp,targetFormat:'webp',resize:[+tex,+tex],quality:86,slots:/baseColor/}),prune({keepExtras:true}))
await d.transform(meshopt({encoder:MeshoptEncoder,level:'high',quantizePosition:14,quantizeWeight:8,quantizeTexcoord:12,quantizeColor:8}))
await io.write(out,d);console.log(out,(fs.statSync(out).size/1e6).toFixed(2),'MB',d.getRoot().listTextures().map(t=>[t.getSize()+'',(t.getImage().length/1e3|0)+'K']).join(' '))
