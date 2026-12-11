import { constrainPose } from './motion.mjs?v=6';

// Exact critically damped response. The position AND its velocity are continuous
// across wheel events, and elapsed time gives the same result at 30/60/120 Hz.
export function createScrollFollower() {
  let position = null, velocity = 0;
  return {
    reset() { position = null; velocity = 0; },
    update(target, dt, snap = false) {
      if (position === null || snap) { position = target; velocity = 0; }
      else {
        const time = Math.max(0, Math.min(.1, dt));
        const omega = 44, offset = position - target;
        const c = velocity + omega * offset, decay = Math.exp(-omega * time);
        position = target + (offset + c * time) * decay;
        velocity = (velocity - omega * c * time) * decay;
      }
      const moving = Math.abs(target - position) > .025 || Math.abs(velocity) > .45;
      if (!moving) { position = target; velocity = 0; }
      return { position, velocity, moving };
    },
  };
}

export const REST_DURATION = 1450;

// One small recovery breath after an action, then complete rest. No perpetual
// loop; the same contact solver pins the palms/soles as the shoulders relax.
export function restPose(sample, elapsed) {
  if (sample.inFlight || elapsed <= 0 || elapsed >= REST_DURATION) return sample.pose;
  // A half-transferred support is already an authored transition. Re-solving a
  // blended constraint here would pull it further toward the next contact.
  if (Math.max(sample.pose.footLock || 0, sample.pose.seat || 0, sample.pose.hands || 0) < .99999) return sample.pose;
  const t = elapsed / REST_DURATION;
  const breath = Math.sin(Math.PI * t) ** 4;
  const seated = sample.pose.seat > .5;
  const hanging = sample.pose.hands > .5;
  const p = { ...sample.pose };
  p.torso += breath * (hanging ? .35 : .8);
  p.head -= breath * (seated ? 1.8 : 1.25);
  if (!seated && !hanging) {
    p['arm-front'] -= breath * 2.2;
    p['arm-back'] += breath * 1.6;
    p['forearm-front'] += breath * 1.1;
  }
  p.hem += breath * .25;
  return constrainPose(p);
}
