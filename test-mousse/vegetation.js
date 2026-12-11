import * as THREE from '../../tools/node_modules/three/build/three.module.js';

// Original procedural geometry inspired by the supplied video's visual result.
// No video images, Blender add-on or third-party plant models are redistributed.
export function createVegetation(scene, cube, volume, extent, options={}) {
 let state=67283;const rng=()=>{state=(state*1664525+1013904223)>>>0;return state/4294967296;};
 const small=matchMedia('(max-width:600px)').matches;
 const material=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,side:THREE.DoubleSide,
  // Surface plants must be drawn after transmissive glass, without entering
  // its low-resolution refraction buffer. They remain opaque and write depth.
  transparent:options.afterGlass??false,depthWrite:true,
  forceSinglePass:options.afterGlass??false,
  blending:options.afterGlass?THREE.NoBlending:THREE.NormalBlending,
  uniforms:{mossVolume:{value:volume},fullCover:options.fullCover||{value:0},time:{value:0},wind:{value:options.wind??(matchMedia('(prefers-reduced-motion:reduce)').matches?0:1)}},
  vertexShader:`precision highp float; precision highp sampler3D;
   uniform sampler3D mossVolume;uniform float fullCover;uniform float time;uniform float wind;
   in vec3 basePoint;in float randomSeed;in vec3 leafOrigin;in float growthPhase;in float part;
   out vec3 vNormal;out vec2 vLeafUV;out float vSeed;out float vPart;out float vAlive;
   void main(){
    float globalCover=${options.coverWave?'clamp(fullCover*1.8-(.5-basePoint.z/5.2)*.8,0.,1.)':'fullCover'};
    float m=max(texture(mossVolume,basePoint/${extent.toFixed(1)}+.5).r,globalCover);
    float stemGrowth=smoothstep(.035+randomSeed*.08,.66+randomSeed*.12,m);
    float delay=growthPhase*.27;
    float open=smoothstep(.13+delay+randomSeed*.06,.63+delay,m);
    if(part>1.5)open=smoothstep(.56+growthPhase*.04,.97,m);
    vec3 p=part<.5?position*stemGrowth:leafOrigin*stemGrowth+(position-leafOrigin)*open;
    p.x+=sin(time*.75+randomSeed*22.+p.y*12.)*.0035*wind*stemGrowth*(p.y/.2);
    vec4 local=instanceMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*modelViewMatrix*local;
    vNormal=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
    vLeafUV=uv;vSeed=randomSeed;vPart=part;vAlive=part<.5?stemGrowth:open;
   }`,
  fragmentShader:`precision highp float;
   in vec3 vNormal;in vec2 vLeafUV;in float vSeed;in float vPart;in float vAlive;
   out vec4 outColor;
   #define gl_FragColor outColor
   void main(){
    if(vAlive<.008)discard;
    vec3 n=normalize(vNormal);if(!gl_FrontFacing)n=-n;
    vec3 sun=normalize(vec3(-.5,1.,.7));float diffuse=max(0.,dot(n,sun));
    float transmitted=max(0.,dot(-n,sun))*.2;
    float vein=exp(-abs(vLeafUV.x-.5)/max(fwidth(vLeafUV.x)*1.4,.0058));
    float secondary=pow(abs(cos((vLeafUV.y*5.-abs(vLeafUV.x-.5)*3.5)*3.14159)),45.);
    vec3 green=mix(vec3(.021,.063,.006),vec3(.095,.235,.018),vSeed);
    float rim=pow(abs(vLeafUV.x-.5)*2.,3.);
    green*=.83+.20*sin(vLeafUV.y*3.14159)-rim*.16;
    green=mix(green,green*1.3,vein*.4+secondary*.09);
    vec3 color=green;
    if(vPart<.5)color=vec3(.038,.091,.013);
    if(vPart>1.5&&vPart<2.5){
     vec3 petal=vSeed>.50?vec3(.85,.78,.018):vec3(.86,.88,.72);
     color=petal*(.8+.20*vLeafUV.y);
    }
    if(vPart>2.5)color=vec3(.76,.39,.009)*(.8+.2*fract(vSeed*13.));
    float lighting=.62+diffuse*.64+transmitted;
    float spec=pow(max(0.,dot(n,normalize(sun+vec3(.1,.6,1.)))),32.)*.055;
    outColor=vec4(color*lighting+spec,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});

 function builder(){
  const positions=[],uvs=[],origins=[],phases=[],parts=[],indices=[];
  function vertex(p,u,v,origin,phase,part){const i=positions.length/3;positions.push(...p);uvs.push(u,v);origins.push(...origin);phases.push(phase);parts.push(part);return i;}
  function leaf(origin,direction,length,width,phase,part=1,heart=false){
   const dir=direction.clone().normalize();let side=dir.clone().cross(new THREE.Vector3(0,1,0));if(side.length()<.1)side.set(1,0,0);side.normalize();const bend=side.clone().cross(dir).normalize();
   const start=positions.length/3,N=options.leafSegments??5;
   for(let j=0;j<=N;j++){
    const t=j/N;let profile=Math.pow(Math.sin(Math.PI*t),.78);
    if(heart)profile=Math.pow(Math.sin(Math.PI*Math.pow(t,.65)),.70)*(1+.12*Math.cos(t*20.));
    for(let k=0;k<3;k++){
     const transverse=k-1;
     const p=origin.clone().addScaledVector(dir,t*length).addScaledVector(side,transverse*width*profile);
     p.addScaledVector(bend,length*(.12*Math.sin(Math.PI*t)-.16*t*t)+Math.abs(transverse)*width*.16*profile);
     vertex(p,k/2,t,origin,phase,part);
    }
   }
   for(let j=0;j<N;j++)for(let k=0;k<2;k++){const a=start+j*3+k;indices.push(a,a+3,a+4,a,a+4,a+1);}
  }
  function tube(points,radius,phase){
   const start=positions.length/3,N=options.tubeSegments??5,zero=new THREE.Vector3();
   for(let j=0;j<points.length;j++){
    const tangent=points[Math.min(j+1,points.length-1)].clone().sub(points[Math.max(0,j-1)]).normalize();let side=new THREE.Vector3(1,0,0).cross(tangent).normalize();if(side.length()<.1)side.set(0,0,1);const other=tangent.clone().cross(side).normalize();const r=radius*(1-.65*j/(points.length-1));
    for(let k=0;k<N;k++){const p=points[j].clone().addScaledVector(side,r*Math.cos(k*Math.PI*2/N)).addScaledVector(other,r*Math.sin(k*Math.PI*2/N));vertex(p,k/N,j/(points.length-1),zero,phase,0);}
   }
   for(let j=0;j<points.length-1;j++)for(let k=0;k<N;k++){const a=start+j*N+k,b=start+j*N+(k+1)%N;indices.push(a,b,b+N,a,b+N,a+N);}
  }
  function center(origin,radius){
   const start=positions.length/3;
   vertex(origin.clone().add(new THREE.Vector3(0,.0025,0)),.5,.5,origin,1,3);
   for(let k=0;k<=12;k++){const a=k*Math.PI*2/12;vertex(origin.clone().add(new THREE.Vector3(Math.cos(a)*radius,0,Math.sin(a)*radius)),Math.cos(a)*.5+.5,Math.sin(a)*.5+.5,origin,1,3);}
   for(let k=0;k<12;k++)indices.push(start,start+1+k,start+2+k);
  }
  function finish(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setAttribute('leafOrigin',new THREE.Float32BufferAttribute(origins,3));g.setAttribute('growthPhase',new THREE.Float32BufferAttribute(phases,1));g.setAttribute('part',new THREE.Float32BufferAttribute(parts,1));g.setIndex(indices);g.computeVertexNormals();return g;}
  return {leaf,tube,center,finish};
 }
 function plant(variant){
  const b=builder();const branches=variant===0?3:2;
  for(let j=0;j<branches;j++){
   const angle=j*2.399+variant*.9,height=.11+j*.025+variant*.012;
   const path=[],steps=options.stemSegments??5;for(let k=0;k<=steps;k++){const t=k/steps;path.push(new THREE.Vector3(Math.cos(angle)*.052*t*t,height*t,Math.sin(angle)*.052*t*t));}b.tube(path,.0016,0);
   for(let k=1;k<=5;k++){
    const t=k/6;const root=new THREE.Vector3(Math.cos(angle)*.052*t*t,height*t,Math.sin(angle)*.052*t*t);
    const sideAngle=angle+(k%2?1.2:-1.2);const length=.038+(1-t)*.022;
    const dir=new THREE.Vector3(Math.cos(sideAngle),.28+variant*.2,Math.sin(sideAngle));
    const petiole=root.clone().addScaledVector(dir,.008);b.tube([root,petiole],.00065,t);
    b.leaf(petiole,dir,length,length*(variant===0?.37:.46),t,1,variant===1);
   }
   b.leaf(path.at(-1),new THREE.Vector3(Math.cos(angle)*.5,1,Math.sin(angle)*.5),.034,.013,1,1,variant===1);
  }
  return b.finish();
 }
 function flowers(){
  const b=builder();const top=new THREE.Vector3(.018,.205,-.013);
  b.tube([new THREE.Vector3(),new THREE.Vector3(.004,.08,.008),new THREE.Vector3(.009,.15,.002),top],.00125,.5);
  for(let j=0;j<3;j++){const a=j*2.399;const root=new THREE.Vector3(.004,.055+j*.039,.004);b.leaf(root,new THREE.Vector3(Math.cos(a),.45,Math.sin(a)),.043,.013,.3+j*.1,1);}
  for(let k=0;k<7;k++){const a=k*Math.PI*2/7;b.leaf(top,new THREE.Vector3(Math.cos(a),.10,Math.sin(a)),.020,.0082,1,2);}
  b.center(top,.0055);return b.finish();
 }

 const pos=cube.geometry.attributes.position,nor=cube.geometry.attributes.normal,index=cube.geometry.index;
 const vi=(t,k)=>index?index.getX(t*3+k):t*3+k;const tris=index?index.count/3:pos.count/3;let area=0;const cdf=[];
 const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
 for(let t=0;t<tris;t++){a.fromBufferAttribute(pos,vi(t,0));b.fromBufferAttribute(pos,vi(t,1));c.fromBufferAttribute(pos,vi(t,2));area+=b.sub(a).cross(c.sub(a)).length()*.5;cdf.push(area);}
 const sampled=[];const meshes=[];const lazy=[];
 function scatter(geometry,count,scaleMin,scaleMax){
  geometry.scale(options.spread??1,options.heightScale??1,options.spread??1);
  const mesh=new THREE.InstancedMesh(geometry,material,count);mesh.frustumCulled=false;mesh.renderOrder=options.renderOrder??0;
  const bases=new Float32Array(count*3),seeds=new Float32Array(count);const dummy=new THREE.Object3D(),normal=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  for(let i=0;i<count;i++){
   do{
    const pick=rng()*area;let lo=0,hi=tris-1;while(lo<hi){const mid=(lo+hi)>>1;if(cdf[mid]<pick)lo=mid+1;else hi=mid;}
    let u=rng(),v=rng();if(u+v>1){u=1-u;v=1-v;}const w=1-u-v;
    a.fromBufferAttribute(pos,vi(lo,0));b.fromBufferAttribute(pos,vi(lo,1));c.fromBufferAttribute(pos,vi(lo,2));dummy.position.copy(a.multiplyScalar(w).add(b.multiplyScalar(u)).add(c.multiplyScalar(v)));
    normal.fromBufferAttribute(nor,vi(lo,0)).multiplyScalar(w).addScaledVector(a.fromBufferAttribute(nor,vi(lo,1)),u).addScaledVector(b.fromBufferAttribute(nor,vi(lo,2)),v).normalize();
   }while(dummy.position.y<(options.floorY??-.76)||(options.minNormalY!==undefined&&normal.y<options.minNormalY));
   dummy.position.addScaledVector(normal,.001);dummy.quaternion.setFromUnitVectors(up,normal);dummy.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(up,rng()*Math.PI*2));dummy.scale.setScalar(scaleMin+rng()*(scaleMax-scaleMin));dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);bases.set(dummy.position.toArray(),i*3);seeds[i]=rng();sampled.push(...dummy.position.toArray());
  }
  geometry.setAttribute('basePoint',new THREE.InstancedBufferAttribute(bases,3));geometry.setAttribute('randomSeed',new THREE.InstancedBufferAttribute(seeds,1));mesh.instanceMatrix.needsUpdate=true;scene.add(mesh);meshes.push(mesh);
  if(options.lazy){
   const matrices=mesh.instanceMatrix.array.slice();const seen=new Uint8Array(count);
   geometry.setAttribute('basePoint',new THREE.InstancedBufferAttribute(new Float32Array(count*3),3));geometry.setAttribute('randomSeed',new THREE.InstancedBufferAttribute(new Float32Array(count),1));mesh.count=0;mesh.visible=false;
   lazy.push({mesh,geometry,matrices,bases,seeds,seen,count});
  }
 }
 const density=options.density??1;
 scatter(plant(0),Math.round((small?740:1500)*density),.70,1.06);
 scatter(plant(1),Math.round((small?570:1150)*density),.63,1.08);
 scatter(flowers(),Math.round((small?280:640)*density),.58,1.03);
 let lastVisibility=0;
 function updateVisibility(sample,now){
  if(!options.lazy||now-lastVisibility<(options.visibilityInterval??100))return;lastVisibility=now;
  for(const batch of lazy){if(batch.mesh.count===batch.count)continue;let changed=false;const baseAttribute=batch.geometry.getAttribute('basePoint'),seedAttribute=batch.geometry.getAttribute('randomSeed');
   for(let i=0;i<batch.count;i++)if(!batch.seen[i]&&sample(batch.bases[i*3],batch.bases[i*3+1],batch.bases[i*3+2])>(options.activationThreshold??.025)){
    const j=batch.mesh.count++;batch.seen[i]=1;batch.mesh.instanceMatrix.array.set(batch.matrices.subarray(i*16,i*16+16),j*16);baseAttribute.array.set(batch.bases.subarray(i*3,i*3+3),j*3);seedAttribute.array[j]=batch.seeds[i];changed=true;
   }
   if(changed){batch.mesh.instanceMatrix.needsUpdate=true;baseAttribute.needsUpdate=true;seedAttribute.needsUpdate=true;batch.mesh.visible=batch.mesh.count>0;}
  }
 }
 function resetVisibility(){for(const batch of lazy){batch.seen.fill(0);batch.mesh.count=0;batch.mesh.visible=false;}lastVisibility=0;}
 return {material,bases:new Float32Array(sampled),count:sampled.length/3,meshes,updateVisibility,resetVisibility};
}
