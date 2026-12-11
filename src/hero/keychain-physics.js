import {Group, MathUtils, Matrix4, Quaternion, Ray, Vector3} from '../../../tools/node_modules/three/build/three.module.js';
import {OBB} from '../../../tools/node_modules/three/examples/jsm/math/OBB.js';

const hook = new Vector3(0,2.56,0);
const parts = [
  {name:'Clé | acier', pin:[-.593,1.51,-.008], spring:13, inverseInertia:[.76,2.1,.78], boxes:[
    [[0,-.34,0],[.27,.41,.048]], [[0,-1.62,0],[.087,.83,.048]]
  ]},
  {name:'Plaque | OPEN TO WORK', chain:'Maillons de la plaque', pin:[.16,1.32,.08], spring:17, inverseInertia:[1.58,2.3,1.25], boxes:[
    [[0,0,0],[.73,.445,.077]]
  ]},
  {name:'Logo | Paul', chain:'Chaîne du logo', pin:[-.17,1.31,-.10], spring:10, inverseInertia:[.50,1.65,.43], boxes:[
    [[-.52,.11,0],[.24,.24,.064]], [[-.08,.01,0],[.23,.25,.064]], [[.40,-.01,0],[.25,.23,.064]]
  ]},
  {name:'Figurine | Spider-Man', chain:'Chaîne de la figurine', pin:[.64,1.67,-.025], spring:12, inverseInertia:[.61,1.4,.51], boxes:[
    [[0,-.54,0],[.284,.245,.28]], [[0,-1.22,.01],[.37,.27,.177]],
    [[-.49,-1.24,.015],[.12,.218,.094]], [[.49,-1.24,.015],[.12,.218,.094]],
    [[-.56,-1.60,.06],[.115,.115,.076]], [[.56,-1.60,.06],[.115,.115,.076]],
    [[0,-1.89,0],[.36,.28,.16]]
  ]}
];

const clamp = MathUtils.clamp;
const nodeName = node => node.userData.name || node.name;
const up = new Vector3(0,1,0);
const limit = new Vector3(.80,1.20,.85);
const low = limit.clone().negate();
const slop = .002;

function makeVolume(center,half) {
  return {
    center:new Vector3(...center),
    box:new OBB(new Vector3(),new Vector3(...half)),
    axes:[new Vector3(),new Vector3(),new Vector3()]
  };
}

function radius(volume, normal) {
  const {axes,box:{halfSize:h}} = volume;
  return h.x*Math.abs(axes[0].dot(normal)) + h.y*Math.abs(axes[1].dot(normal)) + h.z*Math.abs(axes[2].dot(normal));
}

export function buildRig(model) {
  const root = model.children[0];
  const art = new Group();
  const pivot = new Group();
  pivot.add(art);
  art.position.copy(hook).negate();
  art.add(model);

  const bodies = parts.map(part => {
    const piece = root.children.find(node => nodeName(node) === part.name);
    if (!piece) throw new Error('Pièce introuvable : '+part.name);
    const links = part.chain ? root.children.filter(node => nodeName(node).startsWith(part.chain)) : [];
    const hinge = new Group();
    hinge.position.fromArray(part.pin);
    root.add(hinge);
    for (const node of [piece,...links]) hinge.attach(node);
    return {
      piece,hinge,spring:part.spring,inverseInertia:new Vector3(...part.inverseInertia),
      angle:new Vector3(),speed:new Vector3(),previous:new Vector3(),
      links:links.map(link => ({link,rest:link.quaternion.clone()})),
      volumes:part.boxes.map(([center,half]) => makeVolume(center,half))
    };
  });

  const baseRoll = new Vector3();
  const baseSpeed = new Vector3();
  const previousBaseSpeed = new Vector3();
  const acceleration = new Vector3();
  const inverseArt = new Matrix4();
  const local = new Matrix4();
  const rotation = new Matrix4();
  const delta = new Vector3();
  const axis = new Vector3();
  const normal = new Vector3();
  const point = new Vector3();
  const jacA = new Vector3();
  const jacB = new Vector3();
  const invA = new Vector3();
  const invB = new Vector3();
  const target = new Vector3();
  const twist = new Quaternion();
  const ray = new Ray();
  const rayHit = new Vector3();
  const ringCenter = new Vector3();
  const hitBox = new OBB();
  const zero = new Vector3();
  let elapsed=0, impacts=0, largestImpulse=0, maxOverlap=0;

  function update(body) {
    body.hinge.rotation.set(body.angle.x,body.angle.y,body.angle.z,'ZXY');
    body.hinge.updateWorldMatrix(true,true);
    local.multiplyMatrices(inverseArt,body.piece.matrixWorld);
    rotation.extractRotation(local);
    for (const v of body.volumes) {
      v.box.center.copy(v.center).applyMatrix4(local);
      v.box.rotation.setFromMatrix4(rotation);
      v.box.rotation.extractBasis(...v.axes);
    }
  }

  // Separating-axis contact with the shortest translation and a point on the contact plane.
  function manifold(a,b) {
    if (!a.box.intersectsOBB(b.box,1e-6)) return 0;
    delta.subVectors(b.box.center,a.box.center);
    let depth=Infinity;
    function axisDepth(direction) {
      const penetration=radius(a,direction)+radius(b,direction)-Math.abs(delta.dot(direction));
      if (penetration<depth) {
        depth=penetration;
        normal.copy(direction).multiplyScalar(delta.dot(direction)<0?-1:1);
      }
    }
    for (const direction of a.axes) axisDepth(direction);
    for (const direction of b.axes) axisDepth(direction);
    for (const aa of a.axes) {
      for (const bb of b.axes) {
        axis.crossVectors(aa,bb);
        if (axis.lengthSq()>1e-6) axisDepth(axis.normalize());
      }
    }
    if (depth<=0 || !Number.isFinite(depth)) return 0;
    point.addVectors(a.box.center,b.box.center).multiplyScalar(.5)
      .addScaledVector(normal,(radius(a,normal)-radius(b,normal))*.5);
    return depth;
  }

  function solvePair(a,b,respond) {
    let deepest=0;
    for (const va of a.volumes) {
      for (const vb of b.volumes) {
        const depth=manifold(va,vb);
        deepest=Math.max(deepest,depth);
        if (depth<=slop || !respond) continue;
        jacA.subVectors(point,a.hinge.position).cross(normal);
        jacB.subVectors(point,b.hinge.position).cross(normal);
        invA.copy(jacA).multiply(a.inverseInertia);
        invB.copy(jacB).multiply(b.inverseInertia);
        const denominator=jacA.dot(invA)+jacB.dot(invB);
        if (denominator<1e-5) continue;
        const closing=b.speed.dot(jacB)-a.speed.dot(jacA);
        if (closing<-.025) {
          const impulse=Math.min(-1.32*closing/denominator,2.5);
          a.speed.addScaledVector(invA,-impulse);
          b.speed.addScaledVector(invB,impulse);
          largestImpulse=Math.max(largestImpulse,impulse);
          impacts++;
        }
        const correction=Math.min((depth-slop)*.82/denominator,.23);
        a.angle.addScaledVector(invA,-correction).clamp(low,limit);
        b.angle.addScaledVector(invB,correction).clamp(low,limit);
        update(a);
        update(b);
      }
    }
    return deepest;
  }

  function solve(respond) {
    let error=0;
    for (let i=0;i<bodies.length;i++) {
      for (let j=i+1;j<bodies.length;j++) error=Math.max(error,solvePair(bodies[i],bodies[j],respond));
    }
    return error;
  }

  function pick(worldRay) {
    inverseArt.copy(art.matrixWorld).invert();
    ray.copy(worldRay).applyMatrix4(inverseArt);
    let nearest=Infinity;
    let selected=null;
    for (const [i,body] of bodies.entries()) {
      for (const {box} of body.volumes) {
        hitBox.copy(box);
        hitBox.halfSize.addScalar(.037);
        if (!hitBox.intersectRay(ray,rayHit)) continue;
        const distance=ray.origin.distanceToSquared(rayHit);
        if (distance<nearest) {
          selected=i;
          nearest=distance;
        }
      }
    }
    if (Math.abs(ray.direction.z)>.001) {
      const distance=-ray.origin.z/ray.direction.z;
      ray.at(distance,ringCenter);
      const radial=Math.hypot(ringCenter.x/.70,(ringCenter.y-2.02)/.755);
      if (distance>0 && Math.abs(radial-1)<.20 && distance*distance<nearest) selected=-1;
    }
    return selected;
  }

  function tap(index,dx,dy) {
    if (!Number.isInteger(index) || index<0 || index>=bodies.length) return;
    const body=bodies[index];
    body.speed.z+=clamp(dx,-1,1)*1.28;
    body.speed.x+=clamp(-dy,-1,1)*.92;
    body.speed.y+=clamp(dx,-1,1)*.64;
  }

  pivot.updateMatrixWorld(true);
  inverseArt.copy(art.matrixWorld).invert();
  for (const body of bodies) update(body);

  function step(dt,input,reduced=false) {
    elapsed+=dt;
    const ambient=reduced?0:1;
    previousBaseSpeed.copy(baseSpeed);
    const holdRing=input.grab===-1;
    target.set(.012*Math.sin(elapsed*.86)*ambient,.025*Math.sin(elapsed*.83)*ambient,
      .027*Math.sin(elapsed*1.17)*ambient);
    if (holdRing) target.add(input.pose);
    baseSpeed.addScaledVector(target.sub(baseRoll), (holdRing?53:15)*dt)
      .multiplyScalar(Math.exp(-(holdRing?9:5.5)*dt));
    baseRoll.addScaledVector(baseSpeed,dt);
    acceleration.subVectors(baseSpeed,previousBaseSpeed).divideScalar(dt).clampScalar(-36,36);
    pivot.rotation.set(clamp(baseRoll.x,-.42,.42),clamp(baseRoll.y,-1.22,1.22),
      clamp(baseRoll.z,-.29,.29),'ZXY');
    pivot.updateMatrixWorld(true);
    inverseArt.copy(art.matrixWorld).invert();

    for (const [i,body] of bodies.entries()) {
      const held=input.grab===i;
      target.set(.027*Math.sin(elapsed*(1.60+i*.20)+i)*ambient,
        .025*Math.sin(elapsed*(1.01+i*.13)+i*.5)*ambient,
        .028*Math.sin(elapsed*(1.53+i*.17)+i*.9)*ambient);
      if (held) target.add(input.pose);
      body.previous.copy(body.angle);
      const spring=held?72:body.spring;
      body.speed.addScaledVector(target.sub(body.angle),spring*dt)
        .addScaledVector(acceleration,-.28*dt)
        .multiplyScalar(Math.exp(-(held?9:3.4)*dt))
        .clampScalar(-8,8);
      body.angle.addScaledVector(body.speed,dt).clamp(low,limit);
      update(body);
    }

    for (let pass=0;pass<15;pass++) {
      if (solve(true)<=slop) break;
    }
    let error=solve(false);
    if (error>.016) {
      // A fast twist can cross several contacts between steps. Keep the last safe pose.
      for (const body of bodies) {
        body.angle.copy(body.previous);
        body.speed.multiplyScalar(.52);
        update(body);
      }
      error=solve(false);
    }
    maxOverlap=Math.max(maxOverlap,error);
    for (const [i,body] of bodies.entries()) {
      for (const [j,{link,rest}] of body.links.entries()) {
        const flex=clamp(body.speed.y*.019+body.speed.z*.014,-.15,.15);
        twist.setFromAxisAngle(up,flex*Math.sin(j*.73+i));
        link.quaternion.copy(rest).multiply(twist);
      }
    }
  }

  return {pivot,step,pick,tap,bodies,baseRoll,
    overlaps:() => solve(false),
    impacts:() => ({count:impacts,largestImpulse,maxOverlap}),
    isMoving:input => baseSpeed.lengthSq()>.0001 ||
      baseRoll.distanceToSquared(input.grab===-1?input.pose:zero)>.0001 ||
      bodies.some((b,i) => b.speed.lengthSq()>.0001 ||
        b.angle.distanceToSquared(input.grab===i?input.pose:zero)>.0001)
  };
}


