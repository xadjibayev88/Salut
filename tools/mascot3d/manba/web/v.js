import * as T from 'three';import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
const el=document.getElementById('c'),r=new T.WebGLRenderer({canvas:el,antialias:true,alpha:true});r.setPixelRatio(Math.min(devicePixelRatio,2));const sc=new T.Scene(),cam=new T.PerspectiveCamera(30,1,.05,50),oc=new OrbitControls(cam,el);oc.enableDamping=true;oc.enablePan=false
const M={};let cur,mx,act,clock=new T.Clock(),hold=null
const Q={vivi:window.CAMS.vivi,safar:window.CAMS.safar}
function size(){const w=el.clientWidth,h=el.clientHeight;r.setSize(w,h,false);cam.aspect=w/h;if(cur){const b=Q[cur].fov,k=Math.min(1,w/h)*(w<h?.86:.94);cam.fov=2*Math.atan(Math.tan(b*Math.PI/360)/k)*180/Math.PI}cam.updateProjectionMatrix()}
addEventListener('resize',size)
async function load(n){if(!M[n]){const l=new GLTFLoader(),src=window.GLB?.[n];const g=src?await l.parseAsync(Uint8Array.from(atob(src),c=>c.charCodeAt(0)).buffer,''):await l.loadAsync(n+'.glb');g.scene.traverse(o=>{o.frustumCulled=false;if(o.name.startsWith('yuz_'))o.renderOrder=2});M[n]=g}return M[n]}
function home(n){const c=Q[n];cam.position.set(...c.pos).multiplyScalar(c.k||1);cam.up.set(0,1,0);oc.target.set(...c.at);size();oc.update()}
async function show(n,clip){const g=await load(n);if(cur!==n){if(cur)sc.remove(M[cur].scene);sc.add(g.scene);cur=n;mx=new T.AnimationMixer(g.scene);act=null;home(n)}const a=mx.clipAction(T.AnimationClip.findByName(g.animations,clip));if(act&&act!==a)act.stop();a.reset().play();act=a}
window.show=show;window.seek=t=>{hold=t;mx.setTime(t*act.getClip().duration);r.render(sc,cam)};window.view=(yaw)=>{home(cur);const a=oc.target,d=cam.position.clone().sub(a).applyAxisAngle(new T.Vector3(0,1,0),yaw);cam.position.copy(a).add(d);oc.update()}
window.names=()=>M[cur].animations.map(a=>a.name)
size();(function f(){requestAnimationFrame(f);const d=clock.getDelta();if(hold===null&&mx)mx.update(d);oc.update();r.render(sc,cam)})();window.ready=1
