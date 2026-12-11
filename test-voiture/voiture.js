import * as THREE from '../../tools/node_modules/three/build/three.module.js';
import {GLTFLoader} from '../../tools/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import {OrbitControls} from '../../tools/node_modules/three/examples/jsm/controls/OrbitControls.js';
import {RoomEnvironment} from '../../tools/node_modules/three/examples/jsm/environments/RoomEnvironment.js';
import {mergeGeometries} from '../../tools/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import {createVegetation} from '../test-mousse/vegetation.js';
import {coverAt,coverGLSL,approach} from './growth.js';
import {renderRatio,ResolutionGovernor} from './performance.js';

const $=id=>document.getElementById(id),canvas=$('canvas'),host=$('viewport'),loading=$('loading');
const live=$('status');
main().catch(error=>{console.error(error);loading.classList.remove('hidden');loading.textContent='La voiture n’a pas pu se charger. Rechargez la page pour réessayer.';});
async function main(){
 const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
 const governor=new ResolutionGovernor();
 let pixelRatio=renderRatio(host.clientWidth,host.clientHeight,devicePixelRatio),ready=false,frameRequest=0,inFrame=false,dirty=false,renderedFrames=0,idleReports=0;
 function wake(){
  if(!ready||document.hidden)return;dirty=true;
  if(!frameRequest&&!inFrame){const now=performance.now();lastFrame=now-16.7;lastUpdate=lastFrame;lastMeasure=now;frames=0;warmup=5;$('fps').nextElementSibling.textContent='images / s';frameRequest=requestAnimationFrame(frame);}
 }
 renderer.setPixelRatio(pixelRatio);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
 renderer.transmissionResolutionScale=.5;
 const scene=new THREE.Scene();
 const pmrem=new THREE.PMREMGenerator(renderer);const room=new RoomEnvironment();const environment=pmrem.fromScene(room,.045,0.1,100);scene.environment=environment.texture;scene.environmentIntensity=.85;room.dispose();pmrem.dispose();
 const camera=new THREE.PerspectiveCamera(36,1,.1,60);camera.position.set(3.8,2.35,5.0);
 const orbit=new OrbitControls(camera,canvas);orbit.target.set(0,.60,0);orbit.enableDamping=true;orbit.dampingFactor=.16;orbit.enablePan=false;orbit.rotateSpeed=1.35;orbit.zoomSpeed=.85;orbit.mouseButtons.LEFT=THREE.MOUSE.ROTATE;orbit.mouseButtons.RIGHT=THREE.MOUSE.ROTATE;orbit.minDistance=4.0;orbit.maxDistance=10;orbit.maxPolarAngle=Math.PI*.48;orbit.minPolarAngle=.3;orbit.touches.ONE=null;orbit.touches.TWO=THREE.TOUCH.DOLLY_ROTATE;orbit.update();
 orbit.cursorStyle='grab';
 scene.add(new THREE.HemisphereLight(0xe5efff,0x111520,.65));
 const sun=new THREE.DirectionalLight(0xfff3e3,3.0);sun.position.set(-3,7,5);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-4;sun.shadow.camera.right=4;sun.shadow.camera.top=4;sun.shadow.camera.bottom=-4;sun.shadow.camera.near=.1;sun.shadow.camera.far=20;sun.shadow.normalBias=.015;sun.shadow.bias=-.0001;sun.shadow.radius=2;scene.add(sun);
 const fill=new THREE.DirectionalLight(0xe2eeff,1.2);fill.position.set(4,3,-4);scene.add(fill);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(50,50),new THREE.ShadowMaterial({opacity:.23}));floor.rotation.x=-Math.PI/2;floor.position.y=-.004;floor.receiveShadow=true;scene.add(floor);
 const sh=document.createElement('canvas');sh.width=128;sh.height=128;const ctx=sh.getContext('2d');const grad=ctx.createRadialGradient(64,64,8,64,64,64);grad.addColorStop(0,'rgba(26,35,21,.34)');grad.addColorStop(.55,'rgba(26,35,21,.18)');grad.addColorStop(1,'rgba(26,35,21,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
 const contact=new THREE.Mesh(new THREE.PlaneGeometry(3.2,5.8),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(sh),transparent:true,depthWrite:false}));contact.rotation.x=-Math.PI/2;contact.position.y=.001;scene.add(contact);
 floor.visible=false;contact.visible=false;sun.castShadow=false;renderer.shadowMap.enabled=false;
 const stars=await new THREE.TextureLoader().loadAsync('assets/etoiles-nasa-4k.webp');
 stars.colorSpace=THREE.SRGBColorSpace;stars.wrapS=THREE.RepeatWrapping;
 // A compact 4K panorama keeps stars crisp without retaining an 8K GPU image.
 const skyUniforms={panorama:{value:stars},inverseProjection:{value:camera.projectionMatrixInverse},cameraRotation:{value:new THREE.Matrix3()},skyRotation:{value:new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.35,3.9,.18)))}};
 const sky=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({depthWrite:false,depthTest:false,toneMapped:false,uniforms:skyUniforms,
  vertexShader:`uniform mat4 inverseProjection;uniform mat3 cameraRotation;uniform mat3 skyRotation;varying vec3 skyDirection;
   void main(){skyDirection=skyRotation*cameraRotation*(inverseProjection*vec4(position.xy,1.,1.)).xyz;gl_Position=vec4(position.xy,1.,1.);}`,
  fragmentShader:`uniform sampler2D panorama;varying vec3 skyDirection;
   void main(){vec3 d=normalize(skyDirection);vec2 uv=vec2(atan(d.z,d.x)*.1591549431+.5,asin(clamp(d.y,-1.,1.))*.3183098862+.5);gl_FragColor=vec4(texture2D(panorama,uv).rgb*.9,1.);
    #include <colorspace_fragment>
   }`}));sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky);
 sun.color.set(0xe0eaff);fill.color.set(0x8baaff);
 sun.intensity=1.65;fill.intensity=.9;
 const rim=new THREE.DirectionalLight(0xd8e7ff,1.25);rim.position.set(-4,2,-5);scene.add(rim);
 let fitBounds=null,fitGeometry=null;
 const resize=()=>{
  const w=host.clientWidth,h=host.clientHeight;pixelRatio=renderRatio(w,h,devicePixelRatio,governor.factor);renderer.setPixelRatio(pixelRatio);renderer.setSize(w,h,false);camera.aspect=w/h;camera.setViewOffset(w,h,w>1000?-w*.08:0,w<=1000?-h*.10:0,w,h);camera.updateProjectionMatrix();
  if(fitBounds){
   orbit.update();const inverse=camera.quaternion.clone().invert();const tangent=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));let distance=0;
   if(fitGeometry){const positions=fitGeometry.getAttribute('position'),normals=fitGeometry.getAttribute('normal'),p=new THREE.Vector3(),n=new THREE.Vector3();for(let i=0;i<positions.count;i+=3){p.fromBufferAttribute(positions,i).addScaledVector(n.fromBufferAttribute(normals,i),.18).sub(orbit.target).applyQuaternion(inverse);distance=Math.max(distance,p.z+Math.abs(p.x)/(tangent*camera.aspect),p.z+Math.abs(p.y)/tangent);}}
   else for(const x of [fitBounds.min.x,fitBounds.max.x])for(const y of [fitBounds.min.y,fitBounds.max.y])for(const z of [fitBounds.min.z,fitBounds.max.z]){const p=new THREE.Vector3(x,y,z).sub(orbit.target).applyQuaternion(inverse);distance=Math.max(distance,p.z+Math.abs(p.x)/(tangent*camera.aspect),p.z+Math.abs(p.y)/tangent);}
   distance*=w>1000?1.35:1.18;const dir=camera.position.clone().sub(orbit.target).normalize();camera.position.copy(orbit.target).addScaledVector(dir,distance);orbit.minDistance=distance*.6;orbit.maxDistance=distance*1.8;orbit.update();
  }wake();
 };new ResizeObserver(resize).observe(host);resize();renderer.render(scene,camera);
 const gltf=await new GLTFLoader().loadAsync('assets/CarConcept.glb',event=>{if(event.total)$('load-progress').textContent=Math.round(event.loaded/event.total*100)+' %';});
 function exactBounds(root){
  root.updateMatrixWorld(true);const box=new THREE.Box3(),p=new THREE.Vector3();
  root.traverse(o=>{if(!o.isMesh)return;const position=o.geometry.getAttribute('position'),index=o.geometry.index;const count=index?index.count:position.count;for(let i=0;i<count;i++){p.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(o.matrixWorld);box.expandByPoint(p);}});
  return box;
 }
 const car=gltf.scene;const originalBox=exactBounds(car),size=originalBox.getSize(new THREE.Vector3()),center=originalBox.getCenter(new THREE.Vector3());const scale=4.8/Math.max(size.x,size.z);
 car.scale.setScalar(scale);car.position.set(-center.x*scale,-originalBox.min.y*scale,-center.z*scale);scene.add(car);car.updateMatrixWorld(true);
 fitBounds=exactBounds(car).expandByScalar(.14);resize();

 // A world-space surface proxy joins exterior panels only. It never includes
 // the cabin, underside, mechanical parts or planting geometry itself.
 const parts=[];const selected=[];const pickMeshes=[];const materialSet=new Set();
 car.traverse(o=>{
  if(!o.isMesh)return;
  const materials=Array.isArray(o.material)?o.material:[o.material];o.castShadow=!materials.some(m=>m.transmission>.5);o.receiveShadow=true;
  for(const m of materials)if(!materialSet.has(m)){
   m.envMapIntensity=.4;
   for(const value of Object.values(m))if(value?.isTexture)value.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
   if(/^Paint /.test(m.name)){
    if(m.normalScale)m.normalScale.multiplyScalar(.15);
    m.metalness=.82;m.roughness=.22;m.clearcoat=1;m.clearcoatRoughness=.085;m.iridescence=0;
    m.color.set(/^Paint 1/.test(m.name)?'#a31429':'#101722');
   }
   if(m.transmission>.5){m.roughness=.018;m.ior=1.5;m.thickness=.012;}
   if(/^Interior 3/.test(m.name)){m.color.set('#3d1720');m.roughness=.62;}
   materialSet.add(m);
  }
  const name=o.name.toLowerCase();
  const exterior=name.startsWith('body')&&!/underside|interior|under/.test(name);
  const wheel=materials.some(m=>/^Tire|^Rim/.test(m.name));
  if(!exterior&&!wheel&&name!=='license_plate'&&name!=='license plate')return;
  pickMeshes.push(o);
  const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);
  for(const attribute of Object.keys(g.attributes))if(!['position','normal'].includes(attribute))g.deleteAttribute(attribute);
  if(!g.attributes.normal)g.computeVertexNormals();g.clearGroups();parts.push(g);selected.push(o.name);
 });
 if(!parts.length)throw new Error('Aucune surface extérieure disponible');
 const surfaceGeometry=mergeGeometries(parts,false);parts.forEach(g=>g.dispose());
 fitGeometry=surfaceGeometry;resize();
 const surface=new THREE.Mesh(surfaceGeometry,new THREE.MeshBasicMaterial({visible:false,side:THREE.DoubleSide}));scene.add(surface);
 const extent=6.0,N=matchMedia('(max-width:600px)').matches?80:96,total=N**3;
 const data=new Uint8Array(total),target=new Float32Array(total),current=new Float32Array(total),active=new Set();
 const volume=new THREE.Data3DTexture(data,N,N,N);volume.format=THREE.RedFormat;volume.type=THREE.UnsignedByteType;volume.minFilter=THREE.LinearFilter;volume.magFilter=THREE.LinearFilter;volume.unpackAlignment=1;volume.needsUpdate=true;
 const fullCover={value:0};let allTarget=false;
 // Small seams can expose painted backfaces or red upholstery through a body
 // opening. At complete coverage their original shader also becomes matte
 // green, so those gaps cannot leave isolated red pixels in the green shell.
 for(const material of materialSet){
  if(!material.isMeshStandardMaterial||material.transmission>.05)continue;
  material.onBeforeCompile=shader=>{
   shader.uniforms.completeMoss=fullCover;
   shader.fragmentShader='uniform float completeMoss;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat completeCover=smoothstep(.85,1.,completeMoss);\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.026,.075,.008),completeCover);')
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,1.,completeCover);')
    .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor*=1.-completeCover;')
    .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=1.-completeCover;');
  };
  material.customProgramCacheKey=()=> 'complete-moss-v2';material.needsUpdate=true;
 }
 const vegetation=createVegetation(scene,surface,volume,extent,{floorY:.018,minNormalY:-.28,density:.95,spread:1.48,heightScale:.84,wind:0,afterGlass:true,renderOrder:3,fullCover,lazy:true,coverWave:true,visibilityInterval:32,activationThreshold:.005,leafSegments:4,tubeSegments:3,stemSegments:4});
 const noiseData=new Uint8Array(32**3);let noiseSeed=73129;for(let i=0;i<noiseData.length;i++){noiseSeed=(noiseSeed*1664525+1013904223)>>>0;noiseData[i]=noiseSeed>>>24;}
 const noiseMap=new THREE.Data3DTexture(noiseData,32,32,32);noiseMap.format=THREE.RedFormat;noiseMap.type=THREE.UnsignedByteType;noiseMap.minFilter=noiseMap.magFilter=THREE.LinearFilter;noiseMap.wrapS=noiseMap.wrapT=noiseMap.wrapR=THREE.RepeatWrapping;noiseMap.unpackAlignment=1;noiseMap.needsUpdate=true;
 // An opaque, continuous moss carpet covers every exterior material, including
 // windows, lights and wheel rims. Its geometry is offset from the car so the
 // two surfaces cannot fight for depth. Rendering after glass prevents foliage
 // being captured a second time in the transmission/refraction pass.
 const carpetMaterial=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,side:THREE.FrontSide,
  transparent:true,blending:THREE.NormalBlending,depthWrite:true,
  uniforms:{plantMask:{value:volume},plantFull:fullCover,mossNoiseMap:{value:noiseMap}},
  vertexShader:`precision highp float;
   out vec3 mossWorld;out vec3 mossNormal;
   void main(){mossWorld=position;mossNormal=normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*.0035,1.);
   }`,
  fragmentShader:`precision highp float;precision highp sampler3D;
   uniform sampler3D plantMask;uniform sampler3D mossNoiseMap;uniform float plantFull;
   in vec3 mossWorld;in vec3 mossNormal;out vec4 outColor;
   #define gl_FragColor outColor
   ${coverGLSL}
   float mossNoise(vec3 p){return texture(mossNoiseMap,p/32.).r;}
   void main(){
    float growth=max(texture(plantMask,mossWorld/${extent.toFixed(1)}+.5).r,coverAt(mossWorld,plantFull));
    float mottling=mossNoise(mossWorld*22.);
    float opacity=smoothstep(.04,.85,growth-mottling*.05);if(opacity<.004)discard;
    vec3 green=mix(vec3(.018,.050,.005),vec3(.070,.140,.014),mottling);
    float fine=mossNoise(mossWorld*85.);
    float footprint=max(length(dFdx(mossWorld)),length(dFdy(mossWorld)));
    fine=mix(fine,.5,smoothstep(.003,.018,footprint));
    green*=.82+.36*fine;
    vec3 n=normalize(mossNormal);float light=.68+.55*max(0.,dot(n,normalize(vec3(-.5,1.,.7))));
    outColor=vec4(green*light,opacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});
 const carpet=new THREE.Mesh(surfaceGeometry,carpetMaterial);carpet.renderOrder=2;scene.add(carpet);
 const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2(4,4);let inside=false,drag=false,touch=false,pointerDirty=false,hitPoint=null,lastPoint=null,lastRay=0,orbitBusy=false,plantResumeAt=0;
 let demoStart=null,demoElapsed=0,demoTick=0,lastFrame=performance.now(),lastUpdate=lastFrame,lastHud=0,lastMeasure=lastFrame,frames=0,warmup=20;
 function paint(point,radius=.28){
  const gx=(point.x/extent+.5)*N,gy=(point.y/extent+.5)*N,gz=(point.z/extent+.5)*N,r=radius/extent*N;
  for(let z=Math.max(0,Math.floor(gz-r));z<Math.min(N,Math.ceil(gz+r));z++)for(let y=Math.max(0,Math.floor(gy-r));y<Math.min(N,Math.ceil(gy+r));y++)for(let x=Math.max(0,Math.floor(gx-r));x<Math.min(N,Math.ceil(gx+r));x++){
   const distance=Math.hypot(x+.5-gx,y+.5-gy,z+.5-gz)/r;if(distance>=1)continue;const i=x+y*N+z*N*N;const v=255*Math.pow(1-distance*distance,.45);if(v>target[i]+.05){target[i]=v;active.add(i);}
  }
 }
 function stop(){demoStart=null;$('demo').innerHTML='<span aria-hidden="true">↗</span> Voir pousser';}
 function clear(){data.fill(0);target.fill(0);current.fill(0);active.clear();volume.needsUpdate=true;allTarget=false;fullCover.value=0;vegetation.resetVisibility();lastPoint=null;hitPoint=null;inside=false;pointerDirty=false;$('coverage').innerHTML='0<span>%</span>';$('coverage-bar').style.width='0%';wake();}
 function coord(e){const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);inside=true;pointerDirty=true;wake();}
 canvas.addEventListener('pointermove',coord);canvas.addEventListener('pointerenter',coord);canvas.addEventListener('pointerleave',()=>{inside=false;lastPoint=null;hitPoint=null;});
 canvas.addEventListener('pointerdown',e=>{coord(e);stop();touch=e.pointerType==='touch';drag=!touch;if(touch)canvas.setPointerCapture(e.pointerId);});
 window.addEventListener('pointerup',()=>{drag=false;inside=false;touch=false;lastPoint=null;hitPoint=null;pointerDirty=true;});
 function endManipulation(){inside=false;drag=false;touch=false;orbitBusy=false;hitPoint=null;lastPoint=null;pointerDirty=false;canvas.classList.remove('orbiting');wake();}
 canvas.addEventListener('pointercancel',endManipulation);canvas.addEventListener('lostpointercapture',endManipulation);window.addEventListener('blur',endManipulation);
 orbit.addEventListener('start',()=>{orbitBusy=true;stop();hitPoint=null;lastPoint=null;canvas.classList.add('orbiting');wake();});
 orbit.addEventListener('end',()=>{endManipulation();plantResumeAt=performance.now()+250;});
 orbit.addEventListener('change',()=>{plantResumeAt=performance.now()+120;wake();});
 if(matchMedia('(pointer:coarse)').matches)$('gesture-text').textContent='Dessinez du doigt | Deux doigts pour tourner';
 $('demo').addEventListener('click',()=>{if(demoStart!==null){stop();wake();return;}clear();demoElapsed=0;demoTick=0;demoStart=performance.now();$('demo').innerHTML='<span aria-hidden="true">Ⅱ</span> Arrêter la démo';live.textContent='La nature s’installe progressivement sur la carrosserie.';wake();});
 $('cover').addEventListener('click',()=>{stop();allTarget=true;live.textContent='La végétation couvre progressivement les surfaces extérieures de la voiture.';wake();});
 $('reset').addEventListener('click',()=>{stop();clear();live.textContent='La voiture retrouve sa carrosserie initiale.';});
 // The demonstration sweeps the real surface with rays, rather than guessing
 // attachment points on a box or painting a screen-space image.
 const demoRay=new THREE.Raycaster();const down=new THREE.Vector3(0,-1,0);
 function demonstrate(t){
  let origin,direction;
  if(t<7){const z=2.25-t/7*4.5;origin=new THREE.Vector3(Math.sin(t*2)*.67,3.0,z);direction=down;}
  else if(t<11){origin=new THREE.Vector3(3,.55+(t-7)/4*.20,2.0-(t-7)/4*4.0);direction=new THREE.Vector3(-1,0,0);}
  else{origin=new THREE.Vector3(-3,.62,2.0-(t-11)/4*4.0);direction=new THREE.Vector3(1,0,0);}
  demoRay.set(origin,direction);const hit=demoRay.intersectObjects(pickMeshes,false)[0];if(hit)paint(hit.point,.45);
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frameRequest);frameRequest=0;}else wake();});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();loading.textContent='La session 3D a été interrompue. Rechargez pour reprendre.';loading.classList.remove('hidden');});canvas.addEventListener('webglcontextrestored',()=>location.reload());
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 console.info('CarConcept fluide',JSON.stringify({plants:vegetation.count,plantTriangles:vegetation.meshes.reduce((sum,m)=>sum+m.geometry.index.count/3*m.instanceMatrix.count,0),canvas:[canvas.width,canvas.height],pixelRatio,background:[stars.image.width,stars.image.height],mask:N}));
 loading.classList.add('hidden');for(const id of ['demo','cover','reset'])$(id).disabled=false;live.textContent='La voiture est prête. Survolez sa carrosserie pour faire pousser les plantes.';
 function frame(now){frameRequest=0;if(document.hidden)return;inFrame=true;dirty=false;const elapsed=now-lastFrame,delta=Math.min(.25,elapsed/1000);lastFrame=now;const cameraMoving=orbit.update(delta);
  if(allTarget)fullCover.value=Math.min(1,fullCover.value+delta/7.5);
  if(demoStart!==null){demoElapsed+=delta;while(demoTick<=Math.min(demoElapsed,15)){demonstrate(demoTick);demoTick+=1/30;}if(demoElapsed>15)stop();}
  if(inside&&!drag&&!orbitBusy&&now>plantResumeAt&&pointerDirty&&now-lastRay>32){
   raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects(pickMeshes,false)[0];hitPoint=hit?hit.point.clone():null;pointerDirty=false;lastRay=now;
   if(hitPoint){const steps=lastPoint&&lastPoint.distanceTo(hitPoint)<1?Math.max(1,Math.min(14,Math.ceil(lastPoint.distanceTo(hitPoint)/.06))):1;for(let j=1;j<=steps;j++)paint(lastPoint?lastPoint.clone().lerp(hitPoint,j/steps):hitPoint,.28);lastPoint=hitPoint.clone();}else lastPoint=null;
  }
  if(now-lastUpdate>=16){const seconds=Math.min(.25,(now-lastUpdate)/1000);if(active.size){for(const i of active){current[i]=approach(current[i],target[i],seconds);if(target[i]-current[i]<.15){current[i]=target[i];active.delete(i);}data[i]=Math.round(current[i]);}volume.needsUpdate=true;}lastUpdate=now;}
  vegetation.updateVisibility((px,py,pz)=>{const x=Math.max(0,Math.min(N-1,Math.floor((px/extent+.5)*N))),y=Math.max(0,Math.min(N-1,Math.floor((py/extent+.5)*N))),z=Math.max(0,Math.min(N-1,Math.floor((pz/extent+.5)*N)));return Math.max(data[x+y*N+z*N*N]/255,coverAt(pz,fullCover.value));},now);
  if(!warmup&&governor.observe(elapsed,now)){pixelRatio=renderRatio(host.clientWidth,host.clientHeight,devicePixelRatio,governor.factor);renderer.setPixelRatio(pixelRatio);console.info('Résolution adaptée',pixelRatio);}
  camera.updateMatrixWorld();skyUniforms.cameraRotation.value.setFromMatrix4(camera.matrixWorld);renderer.render(scene,camera);renderedFrames++;
  if(warmup){warmup--;lastMeasure=now;frames=0;}else frames++;
  if(now-lastMeasure>800){$('fps').textContent=Math.round(frames*1000/(now-lastMeasure));frames=0;lastMeasure=now;}
  if(now-lastHud>350){let covered=0,sampled=0;for(let i=0;i<vegetation.count;i+=3){const p=i*3;const x=Math.max(0,Math.min(N-1,Math.floor((vegetation.bases[p]/extent+.5)*N))),y=Math.max(0,Math.min(N-1,Math.floor((vegetation.bases[p+1]/extent+.5)*N))),z=Math.max(0,Math.min(N-1,Math.floor((vegetation.bases[p+2]/extent+.5)*N)));if(Math.max(data[x+y*N+z*N*N]/255,coverAt(vegetation.bases[p+2],fullCover.value))>.57)covered++;sampled++;}const percent=Math.round(covered/sampled*100);$('coverage').innerHTML=percent+'<span>%</span>';$('coverage-bar').style.width=percent+'%';lastHud=now;}
  inFrame=false;
  const pendingBrush=inside&&!drag&&!orbitBusy&&pointerDirty;
  if(cameraMoving||dirty||pendingBrush||active.size||demoStart!==null||(allTarget&&fullCover.value<1))frameRequest=requestAnimationFrame(frame);
  else{
   $('fps').textContent='—';$('fps').nextElementSibling.textContent='au repos';
   if(idleReports++<8)console.info('Scène au repos',JSON.stringify({renderedFrames,pixelRatio,canvas:[canvas.width,canvas.height]}));
  }
 }
 ready=true;wake();
}
