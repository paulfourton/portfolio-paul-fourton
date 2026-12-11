import * as THREE from '../../../tools/node_modules/three/build/three.module.js';
import {GLTFLoader} from '../../../tools/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import {buildRig} from './keychain-physics.js';

const poster = document.querySelector('.hero-poster');
const letter = poster.querySelector('[data-keychain-letter]');
const stage = poster.querySelector('[data-hero-keychain]');
const occlusion = stage.querySelector('canvas');
const pen = occlusion.getContext('2d');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = THREE.MathUtils.clamp;
const camera = new THREE.OrthographicCamera(-1,1,1,-1,.1,45);
const input = {grab:null,pose:new THREE.Vector3()};
const raycaster = new THREE.Raycaster();
const screenPoint = new THREE.Vector2();
let hover=null, lastPush=0, keyboardPart=0;
let renderer, scene, rig, frame=0, time=0, active=false, pointer=null;
let width=0, height=0;

function layout() {
  const outer = poster.getBoundingClientRect();
  const rect = letter.getBoundingClientRect();
  const baseline = letter.firstElementChild.getBoundingClientRect().top-outer.top;
  const type = getComputedStyle(letter.parentElement);
  const transform = new DOMMatrix(type.transform);
  const sx = Math.abs(transform.a);
  const sy = Math.abs(transform.d);
  const font = type.fontWeight+' '+type.fontSize+' '+type.fontFamily;
  pen.font = font;
  const ink = pen.measureText('O');
  const top = baseline-ink.actualBoundingBoxAscent*sy;
  const left = rect.left-outer.left-ink.actualBoundingBoxLeft*sx;
  const glyphHeight = (ink.actualBoundingBoxAscent+ink.actualBoundingBoxDescent)*sy;
  const glyphWidth = (ink.actualBoundingBoxLeft+ink.actualBoundingBoxRight)*sx;
  if (!glyphHeight || !glyphWidth) return;

  // Anchor the ring inside the lower curve of the O and keep the figure inside the hero.
  const hookX = left+glyphWidth*.57;
  const hookY = top+glyphHeight*.806;
  const unit = Math.min(glyphHeight*.525, (outer.height-hookY-5)/4.22, (outer.width-hookX-4)/2.31);
  if (unit<=0) return;
  const originX = hookX-3.18*unit;
  const originY = hookY-.98*unit;
  width=6.48*unit;
  height=5.24*unit;
  Object.assign(stage.style,{left:originX+'px',top:originY+'px',width:width+'px',height:height+'px'});
  const dpr=Math.min(devicePixelRatio||1,2);
  occlusion.width=Math.round(width*dpr);
  occlusion.height=Math.round(height*dpr);
  pen.setTransform(dpr,0,0,dpr,0,0);
  pen.font=font;
  pen.fillStyle=type.color;
  pen.save();
  pen.beginPath();
  pen.rect(hookX-originX+.06*unit,top-originY+.65*glyphHeight,1.12*unit,.36*glyphHeight);
  pen.clip();
  pen.translate(rect.left-outer.left-originX,baseline-originY);
  pen.scale(sx,sy);
  pen.fillText('O',0,0);
  pen.restore();

  stage.classList.add('is-positioned');
  if (!renderer) return;
  renderer.setSize(width,height,false);
  camera.left=-3.18;
  camera.right=3.30;
  camera.top=.98;
  camera.bottom=-4.26;
  camera.updateProjectionMatrix();
  start();
}

function neutral() {
  input.grab=null;
  input.pose.set(0,0,0);
}

function hit(event) {
  const box=stage.getBoundingClientRect();
  screenPoint.set((event.clientX-box.left)/box.width*2-1,1-(event.clientY-box.top)/box.height*2);
  raycaster.setFromCamera(screenPoint,camera);
  return rig.pick(raycaster.ray);
}

function connectInput() {
  stage.tabIndex=0;
  stage.addEventListener('pointerdown',event => {
    if (!rig || !event.isPrimary || event.button!==0) return;
    const body=hit(event);
    if (body===null) return;
    const pose=(body===-1?rig.baseRoll:rig.bodies[body].angle).clone();
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY,pose};
    input.grab=body;
    input.pose.copy(pose);
    stage.classList.add('is-grabbed');
    stage.setPointerCapture(event.pointerId);
    start();
  });
  stage.addEventListener('pointermove',event => {
    if (!rig) return;
    if (pointer?.id===event.pointerId) {
      const dx=(event.clientX-pointer.x)/width;
      const dy=(event.clientY-pointer.y)/height;
      const {pose}=pointer;
      const ring=input.grab===-1;
      input.pose.set(
        clamp(pose.x-dy*(ring?.97:2.1),ring?-.37:-.76,ring?.37:.76),
        clamp(pose.y+dx*(ring?3.5:1.55),-1.18,1.18),
        clamp(pose.z+dx*(ring?.48:2.8),ring?-.25:-.82,ring?.25:.82)
      );
      start();
      return;
    }
    if (event.pointerType!=='mouse' || reduce.matches) return;
    const body=hit(event);
    stage.classList.toggle('is-targeted',body!==null);
    const now=performance.now();
    if (body!==null && body>=0 && (!hover || hover.body!==body || now-lastPush>46)) {
      const entered=hover?.body!==body;
      const dx=clamp((event.clientX-(hover?.x??event.clientX-event.movementX))/27,-1,1);
      const dy=clamp((event.clientY-(hover?.y??event.clientY-event.movementY))/27,-1,1);
      rig.tap(body,entered && Math.abs(dx)<.1?(body%2===0?.34:-.34):dx,dy);
      lastPush=now;
      hover={body,x:event.clientX,y:event.clientY};
      start();
    }
    if (body===null || body===-1) hover=null;
  });

  function release() {
    pointer=null;
    hover=null;
    stage.classList.remove('is-grabbed','is-targeted');
    neutral();
    start();
  }
  stage.addEventListener('lostpointercapture',release);
  stage.addEventListener('pointerup',release);
  stage.addEventListener('pointercancel',release);
  stage.addEventListener('pointerleave',() => {
    if (!pointer) release();
  });
  stage.addEventListener('keydown',event => {
    if (!rig) return;
    const turn={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if (event.key==='Escape') neutral();
    else if (/^[1-4]$/.test(event.key)) keyboardPart=Number(event.key)-1;
    else if (turn[event.key]) rig.tap(keyboardPart,...turn[event.key]);
    else return;
    event.preventDefault();
    start();
  });
  stage.addEventListener('blur',release);
}

function draw(now) {
  frame=0;
  if (!active || document.hidden || !rig || !width) return;
  const dt=clamp((now-time)/1000 || 1/60,1/144,1/30);
  time=now;
  for (let i=0;i<2;i++) rig.step(dt/2,input,reduce.matches);
  renderer.render(scene,camera);
  if (!reduce.matches || input.grab!==null || rig.isMoving(input)) frame=requestAnimationFrame(draw);
}

function start() {
  if (active && !document.hidden && rig && !frame) {
    time=performance.now();
    frame=requestAnimationFrame(draw);
  }
}

function studioReflection(renderer) {
  const reflectionScene=new THREE.Scene();
  reflectionScene.background=new THREE.Color(0x656e7a);
  const geometry=new THREE.PlaneGeometry(1,1);
  // Off-axis softboxes form distinct highlights on the silver when it turns.
  const cards=[
    {position:[-5,1.4,3.0],size:[2.0,7.0],tint:0xc9dfff,brightness:3.0},
    {position:[5,2.0,1.2],size:[2.8,5.3],tint:0xffddc5,brightness:2.1},
    {position:[-.8,6.1,-2.5],size:[6.2,3.8],tint:0xe9efff,brightness:2.7},
    {position:[2.0,-2.2,-5.1],size:[4.1,4.0],tint:0xb6cae2,brightness:1.55}
  ];
  for (const {position,size,tint,brightness} of cards) {
    const material=new THREE.MeshBasicMaterial({color:new THREE.Color(tint).multiplyScalar(brightness),toneMapped:false});
    const card=new THREE.Mesh(geometry,material);
    card.position.fromArray(position);
    card.scale.set(...size,1);
    card.lookAt(0,0,0);
    reflectionScene.add(card);
  }
  const pmrem=new THREE.PMREMGenerator(renderer);
  const reflection=pmrem.fromScene(reflectionScene,.055);
  pmrem.dispose();
  for (const card of reflectionScene.children) card.material.dispose();
  geometry.dispose();
  return reflection;
}

async function prepare() {
  let environment;
  try {
    renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=.94;
    scene=new THREE.Scene();
    environment=studioReflection(renderer);
    scene.environment=environment.texture;
    scene.environmentIntensity=.84;
    const key=new THREE.DirectionalLight(0xffeddb,1.03);
    key.position.set(-5.3,3.2,2.4);
    const fill=new THREE.DirectionalLight(0xe4eeff,.31);
    fill.position.set(4.0,.8,2.3);
    const rim=new THREE.DirectionalLight(0xd0e2ff,.68);
    rim.position.set(1.7,3.3,-4.0);
    scene.add(key,fill,rim);
    camera.position.set(0,0,10);

    const data=await new GLTFLoader().loadAsync(stage.dataset.model);
    rig=buildRig(data.scene);
    scene.add(rig.pivot);
    renderer.domElement.setAttribute('aria-hidden','true');
    stage.prepend(renderer.domElement);
    renderer.domElement.addEventListener('webglcontextlost',event => {
      event.preventDefault();
      cancelAnimationFrame(frame);
      frame=0;
      rig=null;
      stage.classList.remove('has-3d');
      stage.removeAttribute('tabindex');
      environment.dispose();
    });
    connectInput();
    layout();
    renderer.render(scene,camera);
    stage.classList.add('has-3d');
    start();
  } catch (error) {
    environment?.dispose();
    renderer?.dispose();
    rig=null;
    console.warn('Porte-clés 3D : aperçu fixe affiché.',error);
  }
}

layout();
new ResizeObserver(layout).observe(poster);
document.fonts.ready.then(layout);
reduce.addEventListener('change',() => { neutral(); start(); });
document.addEventListener('visibilitychange',start);
let requested=false;
new IntersectionObserver(([entry]) => {
  active=entry.isIntersecting;
  if (!active) {
    cancelAnimationFrame(frame);
    frame=0;
    neutral();
    return;
  }
  if (!requested) {
    requested=true;
    prepare();
  }
  start();
}).observe(poster);



