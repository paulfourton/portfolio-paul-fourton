import * as THREE from '../../tools/node_modules/three/build/three.module.js';
import {createGalleryPreview, PREVIEW_RATIO} from './gallery-preview.js';

// Original Three.js implementation of the continuous, serpentine conveyor seen
// in Shakuro's Endless Ribbon Gallery. Only Paul's local project images are used.
export function createEndlessRibbon(host, initialItems, callbacks) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({alpha:true, antialias:true, powerPreference:'low-power'}); }
  catch { return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, .1, 160);
  const rig = new THREE.Group(); scene.add(rig);
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
  const mod = (x,n) => ((x%n)+n)%n;
  const path = new THREE.CatmullRomCurve3([
    [38,1.65,-9],[16,1.65,-9],[-8,1.65,-9],[-11,1.65,-5],
    [-7,1.6,-1],[3,1.55,2],[8,1.5,5],[7,1.45,9],
    [-3,1.4,12],[-15,1.4,11],[-29,1.4,7]
  ].map(p=>new THREE.Vector3(...p)), false, 'centripetal');
  const length = path.getLength(), ribbonHeight = 2.65, tileWidth = ribbonHeight * PREVIEW_RATIO;
  const steps = 720, overscan = 32, positions=[], uvs=[], indices=[], baseline=[];
  // Extend the straight ends beyond the frame without changing the existing curve.
  for(let i=-1;i<=steps+1;i++) {
    const u=THREE.MathUtils.clamp(i/steps,0,1);
    const p=path.getPointAt(u), tangent=path.getTangentAt(u);
    const extension=i<0?-overscan:i>steps?overscan:0;
    p.addScaledVector(tangent,extension);
    const normal=new THREE.Vector3(-tangent.z,0,tangent.x).normalize();
    const roll=THREE.MathUtils.smoothstep(u,.78,1)*Math.PI*.24;
    for(let side=0;side<2;side++) {
      const across=(side-.5)*ribbonHeight;
      positions.push(p.x-normal.x*Math.sin(roll)*across,p.y+Math.cos(roll)*across,p.z-normal.z*Math.sin(roll)*across);
      baseline.push(p.y-Math.cos(roll)*ribbonHeight*.5);
      uvs.push((u*length+extension)/tileWidth,side);
    }
    if(i<=steps){const a=(i+1)*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.setAttribute('aBaseline',new THREE.Float32BufferAttribute(baseline,1));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  const atlasCanvas=document.createElement('canvas');
  const atlas=new THREE.CanvasTexture(atlasCanvas); atlas.colorSpace=THREE.SRGBColorSpace;
  atlas.minFilter=THREE.LinearFilter; atlas.magFilter=THREE.LinearFilter;
  atlas.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4);
  const uniforms={uAtlas:{value:atlas},uGrid:{value:new THREE.Vector2(1,1)},uInset:{value:new THREE.Vector2()},uCount:{value:1},uOffset:{value:0},uMirror:{value:0}};
  const material=new THREE.ShaderMaterial({uniforms,side:THREE.DoubleSide,
    vertexShader:`attribute float aBaseline;
      uniform float uMirror;
      varying vec2 vUv; varying vec3 vNormal;
      void main(){
        vUv=uv;
        vec3 point=position;
        vec3 surfaceNormal=normal;
        if(uMirror>.5){point.y=2.*aBaseline-point.y-.018;surfaceNormal.y=-surfaceNormal.y;}
        vNormal=normalize(normalMatrix*surfaceNormal);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
      }`,
    fragmentShader:`uniform sampler2D uAtlas;uniform vec2 uGrid,uInset;uniform float uCount,uOffset,uMirror;
      varying vec2 vUv;varying vec3 vNormal;
      vec3 sampleTile(vec2 cell,vec2 local){
        vec2 tex=(cell+mix(uInset,1.-uInset,clamp(local,0.,1.)))/uGrid;
        return texture2D(uAtlas,vec2(tex.x,1.-tex.y)).rgb;
      }
      void main(){
        float phase=mod(vUv.x+uOffset,uCount),tile=floor(phase);
        bool front=uMirror>.5?!gl_FrontFacing:gl_FrontFacing;
        float localX=front?1.-fract(phase):fract(phase);
        vec2 local=vec2(localX,1.-vUv.y);
        vec2 cell=vec2(mod(tile,uGrid.x),floor(tile/uGrid.x));
        vec3 color=sampleTile(cell,local);
        if(uMirror>.5){vec2 d=vec2(.008,.015);color=(color*2.+sampleTile(cell,local+d)+sampleTile(cell,local-d)+sampleTile(cell,local+vec2(d.x,-d.y))+sampleTile(cell,local+vec2(-d.x,d.y)))/6.;}
        vec3 n=normalize(vNormal)*(gl_FrontFacing?1.:-1.);
        float light=.82+.18*abs(dot(n,normalize(vec3(-.4,.8,1.))));
        float rim=smoothstep(.975,1.,abs(vUv.y*2.-1.));
        color=color*light+rim*.12;
        float alpha=uMirror>.5?.27*pow(1.-vUv.y,1.1):1.;
        gl_FragColor=vec4(color,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const ribbon=new THREE.Mesh(geometry,material);rig.add(ribbon);
  const mirrorMaterial=material.clone();
  mirrorMaterial.uniforms.uMirror.value=1;
  mirrorMaterial.transparent=true;
  mirrorMaterial.depthWrite=false;
  mirrorMaterial.forceSinglePass=true;
  const reflection=new THREE.Mesh(geometry,mirrorMaterial);
  rig.add(reflection);
  let items=initialItems, active=false, visible=true, paused=callbacks.reduced;
  let frame=0, previous=0, offset=0, target=0, velocity=0, drag=null, hover=-1, selected=-1;
  let px=0,py=0,rx=0,ry=0, generation=0,desiredSelection=0;
  const focusPhase=length*.79/tileWidth;
  let atlasReady=false,reportedReady=false;
  async function updateAtlas(next) {
    const generationId=++generation;items=next;atlasReady=false;reportedReady=false;
    callbacks.onReady?.(false);
    const columns=Math.ceil(Math.sqrt(items.length)),rows=Math.ceil(items.length/columns);
    const size=Math.min(768,Math.floor(renderer.capabilities.maxTextureSize/Math.max(columns,rows)));
    atlasCanvas.width=columns*size;atlasCanvas.height=rows*Math.round(size/PREVIEW_RATIO);
    const ctx=atlasCanvas.getContext('2d'),height=Math.round(size/PREVIEW_RATIO);
    ctx.fillStyle='#202320';ctx.fillRect(0,0,atlasCanvas.width,atlasCanvas.height);
    await Promise.all(items.map((item,index)=>new Promise(resolve=>{
      const img=new Image();img.onload=()=>{
        if(generationId!==generation){resolve();return;}
        const x=index%columns*size,y=Math.floor(index/columns)*height;
        ctx.drawImage(createGalleryPreview(img,item.trimVideoBorders),x,y,size,height);resolve();
      };img.onerror=resolve;img.src=item.image;
    })));
    if(generationId!==generation)return;
    atlas.needsUpdate=true;
    [material,mirrorMaterial].forEach(m=>{
      m.uniforms.uGrid.value.set(columns,rows);
      m.uniforms.uInset.value.set(.5/size,.5/height);
      m.uniforms.uCount.value=items.length;
    });
    offset=target=-focusPhase+desiredSelection+.5;selected=-1;atlasReady=true;start();
  }
  function resize(){
    const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();start();
  }
  function draw(time){
    frame=0;if(!active||!visible||document.hidden)return;
    const dt=Math.min((time-previous)/1000||1/60,.05);previous=time;
    const moving=!paused&&!callbacks.reduced&&!document.body.classList.contains('modal-open');
    if(moving&&!drag&&hover<0){target+=dt*.14+velocity*dt;velocity*=Math.exp(-dt*5);}
    offset+=(target-offset)*(1-Math.exp(-dt*10));
    rx+=(px-rx)*.045;ry+=(py-ry)*.045;
    const zoom=1;
    camera.position.set(-1+rx*.55,5.6*zoom-ry*.3,26*zoom);camera.lookAt(-2,-1.3,2);
    rig.rotation.set(ry*.012,rx*.022,-.018);
    // Keep the tiles' proportions on phones; the ribbon continues beyond the viewport.
    rig.scale.setScalar(1);
    material.uniforms.uOffset.value=mirrorMaterial.uniforms.uOffset.value=offset;
    const index=mod(Math.floor(focusPhase+offset),items.length);
    if(index!==selected&&hover<0&&atlasReady){selected=index;callbacks.select(index);}
    renderer.render(scene,camera);
    if(atlasReady&&!reportedReady){reportedReady=true;callbacks.onReady?.(true);}
    if(moving||drag||Math.abs(target-offset)>.0001||Math.abs(px-rx)+Math.abs(py-ry)>.001)frame=requestAnimationFrame(draw);
  }
  function start(){if(!frame&&active&&visible&&!document.hidden){previous=performance.now();frame=requestAnimationFrame(draw);}}
  function pick(e){
    if(!atlasReady)return -1;
    const r=host.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);
    rig.updateMatrixWorld(true);camera.updateMatrixWorld(true);raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObject(ribbon)[0];
    return hit?mod(Math.floor(hit.uv.x+offset),items.length):-1;
  }
  host.addEventListener('pointerdown',e=>{if(!active||e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,offset:target,moved:false};host.setPointerCapture(e.pointerId);});
  host.addEventListener('pointermove',e=>{
    if(!active)return;const rect=host.getBoundingClientRect();
    px=callbacks.reduced?0:(e.clientX-rect.left)/rect.width*2-1;py=callbacks.reduced?0:(e.clientY-rect.top)/rect.height*2-1;
    if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(Math.hypot(dx,dy)>7)drag.moved=true;
      if(drag.moved&&Math.abs(dx)>Math.abs(dy)){target=drag.offset-dx/150;hover=-1;callbacks.hover(false);host.closest('.gallery-viewport').classList.add('is-dragging');}
    }else{hover=pick(e);callbacks.hover(hover>=0);if(hover>=0)callbacks.select(hover);}
    start();
  });
  host.addEventListener('pointerup',e=>{if(!active||!drag)return;const moved=drag.moved;drag=null;host.closest('.gallery-viewport').classList.remove('is-dragging');if(host.hasPointerCapture(e.pointerId))host.releasePointerCapture(e.pointerId);if(!moved){const index=pick(e);if(index>=0)callbacks.open(index);}start();});
  host.addEventListener('pointercancel',()=>{drag=null;host.closest('.gallery-viewport').classList.remove('is-dragging');});
  host.addEventListener('pointerleave',()=>{px=py=0;hover=-1;callbacks.hover(false);start();});
  // Page scrolling remains native and gives the conveyor a short inertial push.
  host.addEventListener('wheel',e=>{if(!active||paused)return;velocity+=Math.max(-3,Math.min(3,(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)*.007));start();},{passive:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;}else start();});
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();active=false;cancelAnimationFrame(frame);frame=0;callbacks.onError?.();});
  new ResizeObserver(resize).observe(host);updateAtlas(items);resize();
  return {
    contextLost:()=>renderer.getContext().isContextLost(),
    setMode(mode){active=mode==='ribbon';renderer.domElement.hidden=!active;if(active){resize();start();}else{cancelAnimationFrame(frame);frame=0;}},
    select(index){desiredSelection=index;const current=mod(Math.floor(focusPhase+target),items.length);target+=mod(index-current+items.length/2,items.length)-items.length/2;hover=-1;start();},
    pause(value){
      if(value&&!paused&&!drag){
        target=offset;
        px=rx;py=ry;
      }
      paused=value;velocity=0;start();
    },
    visible(value){visible=value;if(value)start();else{cancelAnimationFrame(frame);frame=0;}},
    setItems(next){desiredSelection=0;hover=-1;updateAtlas(next);}
  };
}
