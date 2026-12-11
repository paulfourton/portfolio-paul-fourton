import * as THREE from '../../tools/node_modules/three/build/three.module.js';
import {createEndlessRibbon} from './endless-ribbon.js';
import {createGalleryPreview, PREVIEW_RATIO} from './gallery-preview.js';

/** Independent surfaces preserve each gallery's geometry and pointer handling. */
export function createMotionGallery(host,initialItems,callbacks){
  let items=initialItems,active=null,activeMode='slats',paused=callbacks.reduced,visible=true,selection=0;
  const engines=new Map(),surfaces=new Map();
  const readyModes=new Set();
  for(const name of ['ribbon','curve']){
    const surface=document.createElement('div');
    Object.assign(surface.style,{position:'absolute',inset:'0',display:'none'});
    host.append(surface);surfaces.set(name,surface);
  }
  return {
    setMode(mode){
      engines.forEach(engine=>engine.setMode('slats'));
      surfaces.forEach((surface,name)=>surface.style.display=name===mode?'block':'none');
      active=null;activeMode=mode;if(mode==='slats')return true;
      if(!engines.has(mode)){
        const onReady=ready=>{
          if(ready)readyModes.add(mode);else readyModes.delete(mode);
          if(activeMode===mode)callbacks.onReady?.(ready);
        };
        const onError=()=>{
          readyModes.delete(mode);
          if(activeMode===mode)callbacks.onError?.();
        };
        const engine=(mode==='ribbon'?createEndlessRibbon:createCurveGallery)(
          surfaces.get(mode),items,{...callbacks,get reduced(){return callbacks.reduced;},onReady,onError}
        );
        if(!engine)return false;
        engines.set(mode,engine);
      }
      active=engines.get(mode);
      if(active.contextLost())return false;
      active.pause(paused);active.visible(visible);active.setMode(mode);
      active.select(selection);callbacks.onReady?.(readyModes.has(mode));return true;
    },
    select(index){selection=index;active?.select(index);},
    pause(value){paused=value;engines.forEach(e=>e.pause(value));},
    visible(value){visible=value;engines.forEach(e=>e.visible(value));},
    setItems(next){items=next;selection=0;engines.forEach(e=>e.setItems(next));}
  };
}

function createCurveGallery(host,initialItems,callbacks){
  let renderer;
  try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});}catch{return null;}
  host.append(renderer.domElement);renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  renderer.setClearColor(0x171917,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(30,1,.1,100);
  camera.position.set(0,0,11);camera.lookAt(0,0,0);
  const group=new THREE.Group(),mirror=new THREE.Group();mirror.scale.y=-1;mirror.position.y=-3.1;scene.add(group,mirror);
  const geometry=new THREE.PlaneGeometry(1,1,32,12),textures=new Map(),loader=new THREE.TextureLoader();
  const dummy=new THREE.DataTexture(new Uint8Array([62,68,57,255]),1,1);dummy.needsUpdate=true;
  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2(-20,-20),targetQuaternion=new THREE.Quaternion(),targetEuler=new THREE.Euler();
  const targetCamera=new THREE.Vector3(),targetLook=new THREE.Vector3();
  let items=initialItems,meshes=[],reflections=[],mode='slats',current=0,target=0,lastSelection=-1;
  let paused=callbacks.reduced,visible=true,frame=0,lastTime=0,dirty=true,drag=null,hovered=null,ready=false;
  const mod=(n,m)=>((n%m)+m)%m;
  const wrap=(n,length)=>mod(n+length*.5,length)-length*.5;
  const vertex=`varying vec2 vUv;uniform float uVelocity;uniform float uBend;void main(){vUv=uv;vec3 p=position;p.z+=sin(uv.x*3.14159265)*sin(uv.y*3.14159265)*abs(uVelocity)*uBend*.3;p.x-=sin(uv.y*3.14159265)*uVelocity*.04;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`;
  const fragment=`varying vec2 vUv;uniform sampler2D uTexture;uniform float uImageRatio;uniform float uPlaneRatio;uniform float uOpacity;uniform float uHover;uniform float uVelocity;uniform float uReflection;void main(){vec2 s=uPlaneRatio>uImageRatio?vec2(1.,uImageRatio/uPlaneRatio):vec2(uPlaneRatio/uImageRatio,1.);vec2 uv=(vUv-.5)*s*(1.-uHover*.04)+.5;float shift=uVelocity*.0015;vec3 c=vec3(texture2D(uTexture,uv+vec2(shift,0.)).r,texture2D(uTexture,uv).g,texture2D(uTexture,uv-vec2(shift,0.)).b);c*=mix(.8,1.,uHover);float opacity=uOpacity;if(uReflection>.5)opacity*=smoothstep(0.,1.,vUv.y)*.12;gl_FragColor=vec4(c,opacity);#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`.replace(';#include',';\n#include');
  function texture(src,trimVideoBorders){
    if(textures.has(src))return textures.get(src);
    const holder={texture:dummy,ratio:PREVIEW_RATIO};textures.set(src,holder);
    loader.load(src,t=>{t.image=createGalleryPreview(t.image,trimVideoBorders);t.needsUpdate=true;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4);holder.texture=t;holder.ratio=PREVIEW_RATIO;meshes.forEach(m=>{if(m.userData.src===src){m.material.uniforms.uTexture.value=t;m.material.uniforms.uImageRatio.value=holder.ratio;}});reflections.forEach(m=>{if(m.userData.src===src){m.material.uniforms.uTexture.value=t;m.material.uniforms.uImageRatio.value=holder.ratio;}});dirty=true;start();},undefined,()=>{dirty=true;start();});return holder;
  }
  function build(){
    ready=false;callbacks.onReady?.(false);
    [...meshes,...reflections].forEach(m=>{m.parent.remove(m);m.material.dispose();});meshes=[];reflections=[];
    const count=mode==='ribbon'?Math.max(items.length,Math.ceil(20/items.length)*items.length):items.length;
    for(let slot=0;slot<count;slot++){
      const index=slot%items.length,item=items[index],map=texture(item.image,item.trimVideoBorders);
      const material=new THREE.ShaderMaterial({uniforms:{uTexture:{value:map.texture},uImageRatio:{value:map.ratio},uPlaneRatio:{value:PREVIEW_RATIO},uOpacity:{value:1},uHover:{value:0},uVelocity:{value:0},uBend:{value:1},uReflection:{value:0}},vertexShader:vertex,fragmentShader:fragment,transparent:true,side:THREE.DoubleSide});
      const mesh=new THREE.Mesh(geometry,material);mesh.userData={index,slot,src:item.image};group.add(mesh);meshes.push(mesh);
      const reflected=new THREE.Mesh(geometry,material.clone());reflected.userData={...mesh.userData};reflected.material.uniforms.uReflection.value=1;mirror.add(reflected);reflections.push(reflected);
    }
    dirty=true;
  }
  function resize(){const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();dirty=true;start();}
  function setMode(next){
    if(next!==mode){mode=next;if(mode!=='slats')build();}
    dirty=true;start();
  }
  function render(time){
    frame=0;if(!visible||document.hidden||mode==='slats')return;
    const dt=Math.min((time-lastTime)/1000||1/60,.05);lastTime=time;
    if(mode==='ribbon'&&!paused&&!drag)target+=dt*items.length*.004;
    const before=current;current+=(target-current)*(1-Math.pow(.87,dt*60));
    targetCamera.set(0,mode==='ribbon'?3.5:0,mode==='ribbon'?11.8:11);
    const cameraMoving=camera.position.distanceTo(targetCamera)>.002;
    const hoverMoving=meshes.some(m=>Math.abs(m.material.uniforms.uHover.value-(m===hovered?1:0))>.001);
    if(!dirty&&Math.abs(current-before)<.00001&&!cameraMoving&&!hoverMoving&&(mode!=='ribbon'||paused)){
    return;
    }
    const velocity=Math.max(-1,Math.min(1,(current-before)*4));
    const n=items.length,slotCount=meshes.length;
    const isRibbon=mode==='ribbon';
    targetCamera.set(0,isRibbon?3.5:0,isRibbon?11.8:11);
    camera.position.lerp(targetCamera,.12);targetLook.set(0,isRibbon?-.25:0,0);camera.lookAt(targetLook);
    meshes.forEach((mesh,i)=>{
      let x,y,z,ry,w,h;
      if(isRibbon){
        const angle=(mesh.userData.slot-current)/slotCount*Math.PI*2;
        x=Math.sin(angle)*6.25;z=Math.cos(angle)*2.85;y=Math.sin(angle*2)*.35;
        ry=Math.atan2(Math.sin(angle)/6.25,Math.cos(angle)/2.85);
        w=30.8/slotCount;h=w/PREVIEW_RATIO;
        mesh.visible=true;
      }else{
        const offset=wrap(mesh.userData.index-current,n);
        x=offset*5.25;y=0;z=Math.min(x*x*.025,3.5);ry=-x*.055;w=4.9;h=w/PREVIEW_RATIO;
        mesh.visible=Math.abs(x)<16;
      }
      mesh.position.set(x,y,z);mesh.scale.set(w,h,1);
      targetEuler.set(0,ry,isRibbon?Math.sin((mesh.userData.slot-current)/slotCount*Math.PI*2)*.025:0);targetQuaternion.setFromEuler(targetEuler);mesh.quaternion.copy(targetQuaternion);
      const uniforms=mesh.material.uniforms;uniforms.uPlaneRatio.value=w/h;uniforms.uVelocity.value=callbacks.reduced?0:velocity;
      uniforms.uHover.value+=((hovered===mesh?1:0)-uniforms.uHover.value)*.12;
      const reflection=reflections[i];reflection.visible=isRibbon;reflection.position.copy(mesh.position);reflection.scale.copy(mesh.scale);reflection.quaternion.copy(mesh.quaternion);reflection.material.uniforms.uPlaneRatio.value=w/h;
    });
    const active=mod(Math.round(current),n);
    if(active!==lastSelection&&!drag&&hovered===null){lastSelection=active;callbacks.select(active);}
    renderer.render(scene,camera);dirty=false;
    if(!ready&&meshes.some(mesh=>mesh.material.uniforms.uTexture.value!==dummy)){
      ready=true;callbacks.onReady?.(true);
    }
    frame=requestAnimationFrame(render);
  }
  function start(){if(!frame&&visible&&!document.hidden&&mode!=='slats'){lastTime=performance.now();frame=requestAnimationFrame(render);}}
  function hit(event){
    const rect=host.getBoundingClientRect();pointer.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);
    scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);raycaster.setFromCamera(pointer,camera);
    const intersection=raycaster.intersectObjects(meshes.filter(m=>m.visible),false)[0];return intersection?.object||null;
  }
  host.addEventListener('pointerdown',e=>{if(e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:target,moved:false};host.setPointerCapture(e.pointerId);});
  host.addEventListener('pointermove',e=>{
    if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)>6&&Math.abs(dx)>Math.abs(dy))drag.moved=true;if(drag.moved){target=drag.start-dx/(mode==='ribbon'?100:220);host.parentElement.classList.add('is-dragging');callbacks.hover(false);hovered=null;dirty=true;}}
    else{hovered=hit(e);callbacks.hover(Boolean(hovered));if(hovered)callbacks.select(hovered.userData.index);dirty=true;}
    start();
  });
  host.addEventListener('pointerup',e=>{if(!drag)return;if(!drag.moved){const mesh=hit(e);if(mesh)callbacks.open(mesh.userData.index);}else if(mode==='curve')target=Math.round(target);drag=null;host.parentElement.classList.remove('is-dragging');if(host.hasPointerCapture(e.pointerId))host.releasePointerCapture(e.pointerId);});
  host.addEventListener('pointercancel',()=>{drag=null;host.parentElement.classList.remove('is-dragging');});
  host.addEventListener('pointerleave',()=>{hovered=null;callbacks.hover(false);dirty=true;start();});
  host.addEventListener('wheel',e=>{if(Math.abs(e.deltaX)>Math.abs(e.deltaY)||e.shiftKey){e.preventDefault();target+=(e.shiftKey?e.deltaY:e.deltaX)/300;dirty=true;start();}},{passive:false});
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(frame);frame=0;callbacks.onError?.();});
  const ro=new ResizeObserver(resize);ro.observe(host);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;}else start();});
  resize();
  return {setMode,contextLost:()=>renderer.getContext().isContextLost(),select(index){target=current+wrap(index-mod(current,items.length),items.length);dirty=true;start();},pause(value){paused=value;dirty=true;start();},visible(value){visible=value;if(!value){cancelAnimationFrame(frame);frame=0;}else start();},setItems(next){items=next;current=target=0;lastSelection=-1;hovered=null;if(mode!=='slats')build();dirty=true;start();}};
}
