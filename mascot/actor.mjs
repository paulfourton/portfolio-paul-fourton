import { createGarmentRenderer } from './garments.mjs';

const angular = /^(body|torso|head|arm-|forearm-|thigh-|shin-|shoe-|sleeve-|hem)/;
const deltaAngle = (a, b) => ((b - a) % 360 + 540) % 360 - 180;

export function contactSupport(sample, actualSupport) {
  const free = sample.support || actualSupport;
  if (typeof sample.inFlight === 'boolean') return sample.inFlight ? free : actualSupport;
  const proximity = 1 - Math.max(0, Math.min(1, (sample.airborne || 0) / .30));
  const weight = proximity * proximity * (3 - 2 * proximity);
  return free.map((value, axis) => value + (actualSupport[axis] - value) * weight);
}

// One coordinated body pose. Only the gaze and loose cloth may trail it;
// delaying knees, palms and pelvis independently breaks planted contacts.
export function followPose(previous, target, dt, snap = false) {
  if (!previous || snap) return { pose: { ...target }, unsettled: false };
  const pose = { ...target };
  let unsettled = false;
  for (const [key, value] of Object.entries(target)) {
    if (typeof value !== 'number') continue;
    const isAngle = angular.test(key);
    const isScale = key === 'scaleX' || key === 'scaleY';
    if (!isAngle && !isScale) continue;
    const old = Number.isFinite(previous[key]) ? previous[key] : value;
    const delta = key === 'body' ? deltaAngle(old, value) : value - old;
    if (key === 'body') { pose[key] = old + delta; continue; }
    if (!/^(head|hem|sleeve-)/.test(key)) continue;
    const epsilon = isScale ? .0004 : .07;
    const rate = key === 'head' ? 16 : /arm|sleeve/.test(key) ? 22 : 27;
    pose[key] = Math.abs(delta) <= epsilon ? old + delta : old + delta * (1 - Math.exp(-Math.min(.05, dt) * rate));
    if (Math.abs(delta) > epsilon) unsettled = true;
  }
  return { pose, unsettled };
}

export function createActor(svg, { deformClothing = true } = {}) {
  const parts = [...svg.querySelectorAll('[data-part]')].map((node) => ({
    node, name: node.dataset.part, origin: node.getAttribute('transform') || '', last: '',
  }));
  const garments = deformClothing ? createGarmentRenderer(svg) : null;
  const f = (v, fallback = 0) => (Number.isFinite(v) ? v : fallback).toFixed(3);
  return {
    update(pose, state = {}) {
      let writes = 0;
      const flutter = state.flutter || 0;
      for (const part of parts) {
        let angle = pose[part.name] || 0;
        if (part.name === 'hem') angle += flutter * .18;
        if (part.name.startsWith('sleeve')) angle += flutter * (part.name.endsWith('front') ? .20 : -.16);
        const pivot = pose.pivotY ?? -72;
        const body = `translate(0 ${f(pivot)}) rotate(${f(angle)}) scale(${f(pose.scaleX, 1)} ${f(pose.scaleY, 1)}) translate(0 ${f(-pivot)})`;
        const transform = `${part.origin} ${part.name === 'body' ? body : `rotate(${f(angle)})`}`;
        if (transform !== part.last) {
          part.node.setAttribute('transform', transform);
          part.last = transform;
          writes++;
        }
      }
      return writes + (garments?.update({ ...state, pose }) ?? 0);
    },
    reset() {
      garments?.reset();
      for (const part of parts) { part.node.setAttribute('transform', part.origin); part.last = ''; }
    },
  };
}
