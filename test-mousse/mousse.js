import {createVegetation} from './vegetation.js';
import * as THREE from '../../tools/node_modules/three/build/three.module.js';
import {OrbitControls} from '../../tools/node_modules/three/examples/jsm/controls/OrbitControls.js';
import {RoundedBoxGeometry} from '../../tools/node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';

const $=id=>document.getElementById(id), canvas=$('canvas'), host=$('viewport');
const loading=$('loading'), status=$('status');
window.addEventListener('error',()=>{loading.textContent='Le test n’a pas pu démarrer. Rechargez la page pour réessayer.';loading.classList.remove('hidden');});
try { init(); } catch(error){console.error(error);loading.textContent='La 3D n’est pas disponible dans cette fenêtre. Essayez un navigateur avec l’accélération graphique activée.';}
function init(){
 const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.22;
 const scene=new THREE.Scene();const camera=new THREE.PerspectiveCamera(35,1,.1,40);camera.position.set(3.3,2.6,4.1);
 const orbit=new OrbitControls(camera,canvas);orbit.target.set(0,-.05,0);orbit.enableDamping=true;orbit.dampingFactor=.08;orbit.enablePan=false;orbit.minDistance=3.5;orbit.maxDistance=7;orbit.maxPolarAngle=Math.PI*.49;orbit.minPolarAngle=.3;orbit.touches.ONE=null;orbit.touches.TWO=THREE.TOUCH.DOLLY_ROTATE;orbit.update();
 scene.add(new THREE.HemisphereLight(0xf6ffe9,0x6b6559,3));
 const sun=new THREE.DirectionalLight(0xfff1d9,3.7);sun.position.set(-3,6,4);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-3;sun.shadow.camera.right=3;sun.shadow.camera.top=3;sun.shadow.camera.bottom=-3;sun.shadow.normalBias=.025;sun.shadow.bias=-.0002;sun.shadow.radius=3;scene.add(sun);
 const fill=new THREE.DirectionalLight(0xdbedff,1.4);fill.position.set(3,2,-3);scene.add(fill);
 const volumeSize=64, extent=2.1, total=volumeSize**3;
 const mask=new Uint8Array(total), target=new Uint8Array(total), active=new Set();
 const volume=new THREE.Data3DTexture(mask,volumeSize,volumeSize,volumeSize);volume.format=THREE.RedFormat;volume.type=THREE.UnsignedByteType;volume.minFilter=THREE.LinearFilter;volume.magFilter=THREE.LinearFilter;volume.unpackAlignment=1;volume.needsUpdate=true;
 const common=`uniform highp sampler3D mossVolume;
 float hash31(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z);}
 float mossAt(vec3 p){return texture(mossVolume,p/${extent.toFixed(1)}+.5).r;}`;
 const stone=new THREE.MeshStandardMaterial({color:0xb0aaa0,roughness:.94});
 stone.onBeforeCompile=shader=>{
  shader.uniforms.mossVolume={value:volume};
  shader.vertexShader='varying vec3 mossPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmossPoint=position;');
  shader.fragmentShader='varying vec3 mossPoint;\n'+common+'\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float coarse=noise3(mossPoint*8.);float grain=noise3(mossPoint*175.);
   vec3 rock=mix(vec3(.38,.365,.33),vec3(.65,.62,.55),coarse*.6+grain*.4);
   float coverAmount=smoothstep(.12,.73,mossAt(mossPoint)-noise3(mossPoint*24.)*.20);
   vec3 moss=mix(vec3(.017,.038,.006),vec3(.085,.125,.018),noise3(mossPoint*60.));
   diffuseColor.rgb=mix(rock,moss,coverAmount);
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   float micro=noise3(mossPoint*180.)*.0007+noise3(mossPoint*32.)*.002;
   vec3 q0=dFdx(vViewPosition),q1=dFdy(vViewPosition);
   vec3 r1=cross(q1,normal),r2=cross(normal,q0);
   normal=normalize(normal+(r1*dFdx(micro)+r2*dFdy(micro))/max(abs(dot(q0,r1)),.000001));
  `);
 };
 const cube=new THREE.Mesh(new RoundedBoxGeometry(1.85,1.85,1.85,5,.075),stone);cube.castShadow=true;cube.receiveShadow=true;scene.add(cube);
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.ShadowMaterial({opacity:.15}));ground.rotation.x=-Math.PI/2;ground.position.y=-.95;ground.receiveShadow=true;scene.add(ground);
 // A soft contact shadow, generated locally; no downloaded image or asset.
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=128;shadowCanvas.height=128;const ctx=shadowCanvas.getContext('2d');const grad=ctx.createRadialGradient(64,64,8,64,64,64);grad.addColorStop(0,'rgba(35,42,25,.2)');grad.addColorStop(.5,'rgba(35,42,25,.12)');grad.addColorStop(1,'rgba(35,42,25,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
 const shadow=new THREE.Mesh(new THREE.PlaneGeometry(3.5,3.5),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=-.947;scene.add(shadow);
 const vegetation=createVegetation(scene,cube,volume,extent);
 const {bases,count}=vegetation;
 const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2(3,3);let pointerInside=false,dragging=false,touchPaint=false,lastPoint=null,demoStart=null,lastTexture=0,lastHud=0,frameCount=0,lastFrame=performance.now(),lastMeasure=lastFrame;
 function paint(point,radius=.23,strength=190){
  const gx=(point.x/extent+.5)*volumeSize,gy=(point.y/extent+.5)*volumeSize,gz=(point.z/extent+.5)*volumeSize,rr=radius/extent*volumeSize;
  for(let z=Math.max(0,Math.floor(gz-rr));z<Math.min(volumeSize,Math.ceil(gz+rr));z++)for(let y=Math.max(0,Math.floor(gy-rr));y<Math.min(volumeSize,Math.ceil(gy+rr));y++)for(let x=Math.max(0,Math.floor(gx-rr));x<Math.min(volumeSize,Math.ceil(gx+rr));x++){
   const d=Math.hypot(x+.5-gx,y+.5-gy,z+.5-gz)/rr;if(d>=1)continue;const id=x+y*volumeSize+z*volumeSize*volumeSize;const value=Math.min(255,target[id]+Math.ceil(strength*(1-d*d)));if(value>target[id]){target[id]=value;active.add(id);}
  }
 }
 function stopDemo(){demoStart=null;$('demo').innerHTML='<span aria-hidden="true">↗</span> Voir pousser';}
 function coordinates(e){const rect=canvas.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);pointerInside=true;}
 canvas.addEventListener('pointermove',e=>{coordinates(e);if(e.pointerType==='touch'&&touchPaint)e.preventDefault();});
 canvas.addEventListener('pointerenter',coordinates);canvas.addEventListener('pointerleave',()=>{pointerInside=false;lastPoint=null;});
 canvas.addEventListener('pointerdown',e=>{coordinates(e);stopDemo();dragging=e.pointerType!=='touch';touchPaint=e.pointerType==='touch';if(touchPaint)canvas.setPointerCapture(e.pointerId);});
 window.addEventListener('pointerup',()=>{dragging=false;touchPaint=false;lastPoint=null;});canvas.addEventListener('pointercancel',()=>{dragging=false;touchPaint=false;pointerInside=false;});
 $('demo').addEventListener('click',()=>{if(demoStart!==null){stopDemo();return;}demoStart=performance.now();$('demo').innerHTML='<span aria-hidden="true">Ⅱ</span> Arrêter la démo';status.textContent='La végétation pousse sur les faces du cube.';});
 $('cover').addEventListener('click',()=>{stopDemo();target.fill(255);for(let i=0;i<total;i++)if(mask[i]<255)active.add(i);status.textContent='Toute la surface se couvre de feuilles et de fleurs. Vous pouvez faire tourner le cube.';});
 $('reset').addEventListener('click',()=>{stopDemo();mask.fill(0);target.fill(0);active.clear();volume.needsUpdate=true;lastPoint=null;pointerInside=false;$('coverage').innerHTML='0<span>%</span>';$('coverage-bar').style.width='0%';status.textContent='Le cube est revenu à son état initial.';});
 if(matchMedia('(pointer: coarse)').matches){$('gesture-text').textContent='Dessinez du doigt | Deux doigts pour tourner';}
 const resize=()=>{const w=host.clientWidth,h=host.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();};new ResizeObserver(resize).observe(host);resize();
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();loading.textContent='La session 3D a été interrompue. Rechargez la page pour reprendre.';loading.classList.remove('hidden');});canvas.addEventListener('webglcontextrestored',()=>location.reload());
 document.addEventListener('visibilitychange',()=>{lastFrame=performance.now();lastMeasure=lastFrame;frameCount=0;});
 function frame(now){requestAnimationFrame(frame);if(document.hidden)return;const delta=Math.min(.06,(now-lastFrame)/1000);lastFrame=now;orbit.update();
  if(demoStart!==null){const t=(now-demoStart)/1000;const p=new THREE.Vector3();if(t<3.5)p.set(-.78+1.56*t/3.5,-.48+Math.sin(t*1.6)*.30,.925);else if(t<7)p.set(.925,-.5+(t-3.5)/3.5*1.1,.65-Math.sin((t-3.5)*.7)*.5);else if(t<10.5)p.set(.78-(t-7)/3.5*1.56,.925,.45-Math.sin(t)*.3);else stopDemo();if(demoStart!==null)paint(p,.29,90);}
  if(pointerInside&&!dragging){raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObject(cube,false)[0];if(hit){const p=hit.point;if(lastPoint&&lastPoint.distanceTo(p)<.7){const steps=Math.min(12,Math.ceil(lastPoint.distanceTo(p)/.055));for(let j=1;j<steps;j++)paint(lastPoint.clone().lerp(p,j/steps),.23,90);}paint(p,.23,90);lastPoint=p.clone();}else lastPoint=null;}
  if(now-lastTexture>33&&active.size){const fraction=1-Math.exp(-delta*12);for(const id of active){const gap=target[id]-mask[id];if(gap<=1){mask[id]=target[id];active.delete(id);}else mask[id]+=Math.max(1,Math.round(gap*fraction));}volume.needsUpdate=true;lastTexture=now;}
  vegetation.material.uniforms.time.value=now*.001;renderer.render(scene,camera);frameCount++;
  if(now-lastMeasure>650){const fps=Math.round(frameCount*1000/(now-lastMeasure));$('fps').textContent=fps;lastMeasure=now;frameCount=0;}
  if(now-lastHud>350){let covered=0;for(let i=0;i<count;i+=4){const x=Math.max(0,Math.min(63,Math.floor((bases[i*3]/extent+.5)*64))),y=Math.max(0,Math.min(63,Math.floor((bases[i*3+1]/extent+.5)*64))),z=Math.max(0,Math.min(63,Math.floor((bases[i*3+2]/extent+.5)*64)));if(mask[x+y*64+z*4096]>145)covered++;}const percent=Math.round(covered/Math.ceil(count/4)*100);$('coverage').innerHTML=percent+'<span>%</span>';$('coverage-bar').style.width=percent+'%';lastHud=now;}
 }
 renderer.render(scene,camera);loading.classList.add('hidden');status.textContent='Le cube est prêt. Passez la souris sur ses faces pour faire pousser la végétation.';requestAnimationFrame(frame);
}
