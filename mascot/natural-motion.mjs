// Coordinated poses, fixed-length limbs and a ballistic centre-of-mass path.
export const clamp = (n, min = 0, max = 1) => Math.min(max, Math.max(min, n));
const mix = (a, b, t) => a + (b - a) * t;
const rad = Math.PI / 180;
const rot = ([x, y], a) => [x * Math.cos(a * rad) - y * Math.sin(a * rad), x * Math.sin(a * rad) + y * Math.cos(a * rad)];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const rotationEase = (t) => { t = clamp(t); return t * t * t * (10 + t * (-15 + 6 * t)); };
const clean = (v) => Math.abs(v) < 1e-9 ? 0 : v;
const base = { body: 0, torso: 0, head: 0, 'arm-back': 0, 'forearm-back': 0, 'arm-front': 0, 'forearm-front': 0,
  'thigh-back': 0, 'shin-back': 0, 'shoe-back': 0, 'thigh-front': 0, 'shin-front': 0, 'shoe-front': 0,
  'sleeve-back': 0, 'sleeve-front': 0, hem: 0, seat: 0, hands: 0, grip: 0, footLock: 0, soleHeight: 186,
  hangAngle: 0, scaleX: 1, scaleY: 1, pivotY: -72, gaze: 0, blink: 0 };
const poseKeys = Object.keys(base);

function bodyPoint(point, p) { return add(rot([point[0], point[1] - p.pivotY], p.body), [0, p.pivotY]); }
function inverseBody(point, p) { return add(rot([point[0], point[1] - p.pivotY], -p.body), [0, p.pivotY]); }

export function solveTwoBone(origin, target, upper, lower, bend = -1) {
  const dx = target[0] - origin[0], dy = target[1] - origin[1];
  const distance = clamp(Math.hypot(dx, dy), Math.abs(upper - lower) + 1e-6, upper + lower);
  const elbow = Math.acos(clamp((distance * distance - upper * upper - lower * lower) / (2 * upper * lower), -1, 1)) * bend;
  const shoulder = Math.atan2(dy, dx) - Math.atan2(lower * Math.sin(elbow), upper + lower * Math.cos(elbow));
  return [clean(shoulder / rad - 90), clean(elbow / rad)];
}

function armTo(p, side, target, bend, weight) {
  const x = side === 'front' ? -53 : 53;
  const tipX = side === 'front' ? -2 : 10;
  const local = rot(inverseBody(target, p), -p.torso);
  const [upper, lower] = solveTwoBone([x, -125], local, 55, Math.hypot(tipX, 91), bend);
  const offset = Math.atan2(-tipX, 91) / rad;
  p[`arm-${side}`] = mix(p[`arm-${side}`], upper, weight);
  p[`forearm-${side}`] = mix(p[`forearm-${side}`], lower - offset, weight);
}

export function constrainPose(input) {
  const p = { ...base, ...input, scaleX: 1, scaleY: 1 };
  p.seat = clamp(p.seat); p.hands = clamp(p.hands); p.footLock = clamp(p.footLock);
  for (const side of ['front', 'back']) {
    const x = side === 'front' ? -23 : 23;
    if (p.footLock) {
      const ankle = inverseBody([x, p.soleHeight - 22], p);
      const [thigh, knee] = solveTwoBone([x, 0], ankle, 82, 82, -1);
      p[`thigh-${side}`] = mix(p[`thigh-${side}`], thigh, p.footLock);
      p[`shin-${side}`] = mix(p[`shin-${side}`], knee, p.footLock);
      p[`shoe-${side}`] = mix(p[`shoe-${side}`], -p.body - thigh - knee, p.footLock);
    }
    // Both palms brace the ledge during the seated push, instead of drifting.
    if (p.seat && !p.hands) armTo(p, side, [side === 'front' ? -60 : 25, 12], side === 'front' ? -1 : 1, p.seat);
    if (p.hands) {
      const angle = p.hangAngle * rad;
      const hipX = 266 * Math.sin(angle), hipY = 266 * Math.cos(angle);
      armTo(p, side, [(side === 'front' ? -48 : 48) - hipX, -hipY], side === 'front' ? 1 : -1, p.hands);
    }
  }
  return p;
}

const legs = (thigh, knee, offset = 4) => ({ 'thigh-front': thigh, 'shin-front': knee, 'shoe-front': -thigh - knee,
  'thigh-back': thigh - offset, 'shin-back': knee + offset, 'shoe-back': -thigh - knee });
const arms = (front, fore, back = front - 12, lower = fore + 6) => ({ 'arm-front': front, 'forearm-front': fore, 'arm-back': back, 'forearm-back': lower });
const P = (values) => Object.freeze(constrainPose({ ...base, ...values }));
const stand = P({ ...arms(5, -10, -5, 10), footLock: 1 });
const sit = P({ ...legs(76, -76, 5), seat: 1, torso: -3, head: 3 });
const look = P({ ...legs(74, -74, 5), seat: 1, torso: -7, head: 9 });
const brace = P({ ...legs(68, -67, 5), seat: 1, torso: -14, head: 11, hem: 2 });
const crouch = P({ body: -3, torso: -12, head: 12, ...arms(-24, -15, -18, -9), footLock: 1, soleHeight: 153, hem: -2 });
const deep = P({ body: -5, torso: -17, head: 17, ...arms(-32, -16, -24, -10), footLock: 1, soleHeight: 137, hem: -3 });
const launch = P({ body: -9, torso: -5, head: 10, ...arms(83, 18, 62, 15), ...legs(19, -30, 5), hem: 1 });
const drop = P({ body: -5, torso: -3, head: 6, ...arms(37, -22, -25, 21), ...legs(18, -33, 5), hem: 3 });
const flight = P({ body: -9, torso: -4, head: 10, ...arms(57, -26, 33, -17), ...legs(44, -68, 7), hem: 3 });
const tuck = P({ body: -9, torso: -8, head: 8, ...arms(67, 49, 51, 42), ...legs(76, -112, 5), hem: 0 });
const tight = P({ body: -8, torso: -10, head: 6, ...arms(78, 62, 64, 51), ...legs(92, -130, 4), hem: -2 });
const reach = P({ body: -5, torso: -7, head: 10, ...arms(29, -19, -19, 16), ...legs(13, -24, 3), hem: 3 });
const touch = P({ body: -3, torso: -7, head: 8, ...arms(40, 13, 27, 15), footLock: 1, soleHeight: 176, hem: 2 });
const absorb = P({ body: -5, torso: -15, head: 15, ...arms(52, 10, 38, 13), footLock: 1, soleHeight: 141, hem: -3, blink: .15 });
const recover = P({ body: -2, torso: -7, head: 8, ...arms(22, -3, 12, 5), footLock: 1, soleHeight: 172, hem: 1 });
const hang = P({ hands: 1, ...legs(12, -22, 4), head: -3 });
const swingBack = P({ hands: 1, hangAngle: -4, body: 3, torso: -1, head: -2, ...legs(-6, -19, 4), hem: 2 });
const swingFront = P({ hands: 1, hangAngle: 4, body: -3, torso: -1, head: 3, ...legs(23, -36, 4), hem: -2 });
const catchPose = P({ hands: 1, body: -2, head: -2, ...legs(18, -32, 5), hem: 3 });
const handReach = P({ body: -4, head: -3, ...arms(170, 4, -170, -5), ...legs(25, -40, 5), hem: 2 });
const release = P({ body: -5, torso: -3, head: 5, ...arms(113, -14, -116, 14), ...legs(24, -39, 4), hem: 3 });
// Authored counterweights: each movement has a purpose, not ambient wobble.
const lookAhead = P({ ...look, head: 13, torso: -5, gaze: .35 });
const softBrace = P({ ...brace, torso: -10, head: 8, hem: 1 });
const windup = P({ ...crouch, body: -2, torso: -9, head: 13, ...arms(-35, -12, -10, -8), soleHeight: 159 });
const stepFlight = P({ ...drop, body: -7, torso: -5, ...arms(43, -25, -38, 22),
  'thigh-front': 35, 'shin-front': -57, 'shoe-front': 22, 'thigh-back': 5, 'shin-back': -24, 'shoe-back': 19 });
const strideFlight = P({ ...flight, body: -11, torso: -5, head: 13, ...arms(49, -27, -39, 25),
  'thigh-front': 55, 'shin-front': -78, 'shoe-front': 23, 'thigh-back': -12, 'shin-back': -24, 'shoe-back': 36 });
const openFlight = P({ ...flight, body: -4, torso: -5, head: 9, ...arms(68, -18, -54, 22),
  'thigh-front': 25, 'shin-front': -42, 'shoe-front': 17, 'thigh-back': -5, 'shin-back': -20, 'shoe-back': 25 });
const compactFlight = P({ ...tuck, body: -13, torso: -6, head: 11, ...arms(73, 37, 45, 28),
  'thigh-front': 83, 'shin-front': -115, 'shoe-front': 32, 'thigh-back': 62, 'shin-back': -98, 'shoe-back': 36 });
const softReach = P({ ...reach, body: -2, torso: -5, head: 9, ...arms(38, -15, -28, 18),
  'thigh-front': 14, 'shin-front': -24, 'shoe-front': 10, 'thigh-back': 4, 'shin-back': -19, 'shoe-back': 15 });
const reaching = P({ ...handReach, body: -6, head: -6, ...arms(158, 9, -149, -12),
  'thigh-front': 32, 'shin-front': -49, 'shoe-front': 17, 'thigh-back': 13, 'shin-back': -30, 'shoe-back': 17 });
const softLand = P({ ...absorb, body: -3, torso: -10, head: 11, ...arms(40, 7, 18, 13), soleHeight: 153, blink: .08 });
const deepLand = P({ ...absorb, body: -6, torso: -17, head: 18, ...arms(59, 8, 29, 17), soleHeight: 137 });
const checkLanding = P({ ...recover, body: 1, torso: -5, head: 5, ...arms(24, -7, -7, 9), soleHeight: 174, hem: .6 });
const swingCoil = P({ ...swingBack, hangAngle: -4.6, body: 3.2, ...legs(9, -36, 7), head: -5 });
const swingExtend = P({ ...swingFront, hangAngle: 4.6, body: -3.2, ...legs(30, -45, 8), head: 6 });
// Clear action silhouettes: one guarded arm, one folded knee and a long
// counterweight leg. These are flight poses; planted constraints stay intact.
const ninjaGuard = P({ body: -18, torso: -5, head: 19, ...arms(-56, -103, -76, 25),
  'thigh-front': 95, 'shin-front': -137, 'shoe-front': 42,
  'thigh-back': -26, 'shin-back': -32, 'shoe-back': 58, hem: 3 });
const ninjaCoil = P({ body: -25, torso: -11, head: 23, ...arms(-64, -106, 58, 108),
  'thigh-front': 107, 'shin-front': -143, 'shoe-front': 36,
  'thigh-back': 66, 'shin-back': -116, 'shoe-back': 50, hem: -2 });
const ninjaDive = P({ body: -40, torso: -7, head: 27, ...arms(132, 12, -118, -14),
  'thigh-front': 59, 'shin-front': -88, 'shoe-front': 29,
  'thigh-back': -18, 'shin-back': -22, 'shoe-back': 40, hem: 4 });
const ninjaOpen = P({ body: -12, torso: -6, head: 12, ...arms(82, -22, -80, 32),
  'thigh-front': 44, 'shin-front': -65, 'shoe-front': 21,
  'thigh-back': -25, 'shin-back': -24, 'shoe-back': 49, hem: 3 });
export const POSES = Object.freeze({ stand, sit, look, lean: brace, brace, crouch, deep, launch, release,
  open: flight, split: flight, sail: flight, fall: drop, balance: crouch, tuck, tight, unfurl: reach,
  reachDown: touch, reach: handReach, catch: catchPose, hang, swingBack, swingFront, pull: swingFront,
  land: touch, absorb, recover, overshoot: recover, settle: stand, sitDown: sit, roll: tight,
  runBack: crouch, runFront: crouch, lookAhead, softBrace, windup, stepFlight, strideFlight, openFlight,
  compactFlight, softReach, reaching, softLand, deepLand, checkLanding, swingCoil, swingExtend,
  ninjaGuard, ninjaCoil, ninjaDive, ninjaOpen });

export const VARIANTS = Object.freeze(['step-drop', 'soft-drop', 'open-jump', 'compact-jump', 'reach-catch', 'swing-release', 'somersault']);

export function footContacts(p) {
  return ['front', 'back'].map((side) => {
    const thigh = p[`thigh-${side}`], shin = p[`shin-${side}`];
    return bodyPoint(add([side === 'front' ? -23 : 23, 0], add(rot([0, 82], thigh), add(rot([0, 82], thigh + shin), rot([0, 22], thigh + shin + p[`shoe-${side}`])))), p).map(clean);
  });
}
export function handContacts(p) {
  return ['front', 'back'].map((side) => bodyPoint(rot(add([side === 'front' ? -53 : 53, -125],
    add(rot([0, 55], p[`arm-${side}`]), rot([side === 'front' ? -2 : 10, 91], p[`arm-${side}`] + p[`forearm-${side}`]))), p.torso), p).map(clean));
}
export function supportPoint(p) {
  const feet = footContacts(p);
  let point = [(feet[0][0] + feet[1][0]) / 2, Math.max(feet[0][1], feet[1][1])];
  const seat = bodyPoint([0, 12], p);
  point = point.map((value, i) => mix(value, seat[i], p.seat));
  if (p.hands) {
    const palms = handContacts(p), weight = clamp((p.grip + 1) / 2);
    point = point.map((value, i) => mix(value, mix(palms[0][i], palms[1][i], weight), p.hands));
  }
  return point.map(clean);
}
export function blendPose(a, b, t) {
  const p = {};
  for (const key of poseKeys) p[key] = mix(a[key] ?? base[key], b[key] ?? base[key], clamp(t));
  return constrainPose(p);
}

// Monotone Hermite interpolation: joints keep moving through related keys,
// without overshooting into a backwards knee or stopping at every drawing.
function compileKeys(keys) {
  const tangent = (index, key) => {
    if (index <= 0 || index >= keys.length - 1) return 0;
    const l = keys[index][0] - keys[index - 1][0], r = keys[index + 1][0] - keys[index][0];
    const dl = (keys[index][1][key] - keys[index - 1][1][key]) / l, dr = (keys[index + 1][1][key] - keys[index][1][key]) / r;
    if (dl * dr <= 0) return 0;
    const w1 = 2 * r + l, w2 = r + 2 * l;
    return (w1 + w2) / (w1 / dl + w2 / dr);
  };
  return keys.slice(0, -1).map(([start, first], index) => {
    const [end, last] = keys[index + 1], duration = end - start;
    const coefficients = poseKeys.map((key) => {
      const a = first[key], b = last[key], m = duration * tangent(index, key), n = duration * tangent(index + 1, key);
      return [a, m, 3 * (b - a) - 2 * m - n, 2 * (a - b) + m + n];
    });
    return { start, end, first, last, coefficients };
  });
}
function keyPose(intervals, t) {
  if (t <= intervals[0].start) return { ...intervals[0].first };
  if (t >= intervals.at(-1).end) return { ...intervals.at(-1).last };
  let index = 0;
  while (index < intervals.length - 1 && t > intervals[index].end) index++;
  const part = intervals[index], u = clamp((t - part.start) / (part.end - part.start));
  const p = {};
  for (let i = 0; i < poseKeys.length; i++) {
    const [a, b, c, d] = part.coefficients[i];
    p[poseKeys[i]] = ((d * u + c) * u + b) * u + a;
  }
  return constrainPose(p);
}
export function buildRoute(points, viewportHeight, documentHeight) {
  const maxScroll = Math.max(0, documentHeight - viewportHeight), result = [];
  for (const point of points) {
    if (![point.x, point.y].every(Number.isFinite)) continue;
    const framing = point.rest === 'hang' ? .50 : .70;
    const scroll = result.length ? clamp(point.y - viewportHeight * framing, 0, maxScroll) : 0;
    if (result.length && scroll <= result.at(-1).scroll + 12) continue;
    result.push({ ...point, scroll, rest: POSES[point.rest] ? point.rest : 'stand', move: point.move || 'jump' });
  }
  if (result.length > 1) result.at(-1).scroll = maxScroll;
  return result;
}
function planFlips(a, b, index, kind) {
  if (b.flip === 'none') return [];
  if (kind === 'somersault') return [{ start: .12, end: .86, direction: -1 }];
  const height = b.y - a.y, span = b.scroll - a.scroll;
  const forced = ['front', 'back', 'combo'].includes(b.flip);
  if (!forced && (height < 560 || span < 400)) return [];
  const first = b.flip === 'front' ? -1 : b.flip === 'back' ? 1 : index % 2 ? 1 : -1;
  if (b.flip === 'combo' || !forced && height >= 1200 && span >= 900) {
    return [{ start: .13, end: .43, direction: first }, { start: .49, end: .79, direction: -first }];
  }
  return [{ start: .18, end: .73, direction: first }];
}

function sequence(a, b, index) {
  const kind = a.rest === 'hang' ? 'swing-release' : b.rest === 'hang' ? 'hand-catch' : ['vault', 'flip'].includes(b.move) ? 'somersault' : b.move === 'drop' ? 'controlled-drop' : 'precision-jump';
  const choices = kind === 'controlled-drop' ? ['step-drop', 'soft-drop'] : kind === 'precision-jump' ? ['compact-jump', 'open-jump']
    : kind === 'hand-catch' ? ['reach-catch'] : [kind];
  const variant = choices.includes(b.variant) ? b.variant : choices[index % choices.length];
  const soft = variant === 'soft-drop' || variant === 'open-jump';
  const departure = a.rest === 'sit' ? soft ? softBrace : brace : a.rest === 'hang' ? swingExtend : soft ? windup : deep;
  const arrival = b.rest === 'hang' ? catchPose : touch;
  const span = Math.max(1, b.scroll - a.scroll);
  const takeoff = Math.min(.16, 26 / span);
  const contact = 1 - Math.min(.18, 44 / span);
  const keys = [[0, POSES[a.rest]]];
  if (a.rest === 'hang') keys.push([takeoff * .40, swingCoil], [takeoff, departure]);
  else if (a.rest === 'sit') keys.push([takeoff * .32, lookAhead], [takeoff, departure]);
  else keys.push([takeoff * .38, windup], [takeoff, departure]);
  const f = (t, p) => [mix(takeoff, contact, t), p];
  if (variant === 'step-drop') keys.push(f(.11, stepFlight), f(.31, ninjaGuard), f(.53, ninjaDive), f(.71, ninjaOpen), f(.85, reach));
  else if (variant === 'soft-drop') keys.push(f(.15, drop), f(.38, ninjaGuard), f(.62, ninjaOpen), f(.82, softReach));
  else if (variant === 'reach-catch') keys.push(f(.14, launch), f(.35, ninjaCoil), f(.55, ninjaOpen), f(.72, reaching), f(.87, handReach));
  else if (variant === 'somersault') keys.push(f(.13, launch), f(.31, ninjaCoil), f(.51, tight), f(.69, compactFlight), f(.87, reach));
  else if (variant === 'swing-release') keys.push(f(.12, release), f(.33, ninjaDive), f(.55, ninjaGuard), f(.75, ninjaOpen), f(.88, softReach));
  else if (variant === 'open-jump') keys.push(f(.16, launch), f(.42, openFlight), f(.66, ninjaOpen), f(.84, softReach));
  else keys.push(f(.14, launch), f(.40, ninjaCoil), f(.62, compactFlight), f(.82, reach));
  keys.push([contact, arrival]);
  const compression = soft ? softLand : variant === 'somersault' ? deepLand : absorb;
  const landed = (t, pose) => [mix(contact, 1, t), pose];
  if (b.rest === 'hang') keys.push(landed(.36, swingCoil), landed(.77, swingBack), [1, hang]);
  else if (b.rest === 'sit') keys.push(landed(.30, compression), landed(.62, recover), landed(.86, softBrace), [1, sit]);
  else keys.push(landed(soft ? .38 : .28, compression), landed(.72, recover), landed(.9, checkLanding), [1, stand]);
  return { intervals: compileKeys(keys), kind, variant, takeoff, contact, first: supportPoint(departure), last: supportPoint(arrival), lift: soft ? 43 : variant === 'compact-jump' ? 58 : 52,
    flips: planFlips(a, b, index, kind) };
}

// Routes are replaced when layout changes; the weak cache retains no dead page.
// Only authored coefficients and endpoint supports are cached, never poses or
// playback history, so reversing or restoring scroll gives the same sample.
const routeClips = new WeakMap();
function clipFor(route, index) {
  let clips = routeClips.get(route);
  if (!clips) { clips = []; routeClips.set(route, clips); }
  const a = route[index], b = route[index + 1];
  const signature = [a.y, a.scroll, a.rest, b.y, b.scroll, b.rest, b.move, b.variant, b.flip].join('|');
  if (clips[index]?.signature !== signature) clips[index] = { signature, clip: sequence(a, b, index) };
  return clips[index].clip;
}
export function sampleRoute(route, scroll, viewportHeight = 800) {
  if (!route.length) return null;
  if (route.length === 1 || scroll <= route[0].scroll) return { ...route[0], pose: { ...POSES[route[0].rest] }, segment: 0, progress: 0, airborne: 0, impact: 0, stretch: 0, energy: 0, clip: 'rest', action: route[0].rest, inFlight: false };
  let index = 0;
  while (index < route.length - 2 && scroll > route[index + 1].scroll) index++;
  const a = route[index], b = route[index + 1], progress = clamp((scroll - a.scroll) / Math.max(1, b.scroll - a.scroll));
  const clip = clipFor(route, index), u = clamp((progress - clip.takeoff) / (clip.contact - clip.takeoff));
  // Scroll controls distance along the fall, rather than linear physical time.
  // This keeps an accelerating trajectory in view while the page moves past it.
  const span = (b.scroll - a.scroll) * (clip.contact - clip.takeoff);
  const lead = clamp(4 * viewportHeight * .055 / Math.max(1, span), .04, .20);
  const t = b.y > a.y ? 2 * u / (lead + Math.sqrt(lead * lead + 4 * (1 - lead) * u)) : u;
  const inFlight = progress > clip.takeoff && progress < clip.contact;
  let pose = keyPose(clip.intervals, inFlight ? mix(clip.takeoff, clip.contact, t) : progress);
  const activeFlip = inFlight ? clip.flips.find((flip) => t > flip.start && t < flip.end) : null;
  let rotation = 0, spin = 0;
  for (const flip of clip.flips) rotation += flip.direction * 360 * rotationEase((t - flip.start) / (flip.end - flip.start));
  if (activeFlip) {
    const phase = (t - activeFlip.start) / (activeFlip.end - activeFlip.start);
    const weight = Math.sin(Math.PI * phase) ** 2;
    // Arms and knees collect around the centre before opening again. The
    // ballistic path and the planted supports do not take part in the rotation.
    const tucked = { ...tight, body: pose.body, torso: -10, head: 7 };
    pose = blendPose(pose, tucked, weight);
    spin = activeFlip.direction;
  }
  const { first, last } = clip;
  const support = inFlight ? first.map((v, axis) => mix(v, last[axis], t)) : supportPoint(pose);
  // Completed turns stay unwrapped in flight. At contact an integer turn can
  // return to the common rest coordinates; the actor preserves visual rotation.
  const flipAngle = inFlight || clip.kind === 'somersault' ? rotation : 0;
  pose.body += flipAngle;
  const dropping = clip.kind === 'controlled-drop' || clip.kind === 'swing-release';
  // Match gravity to the height of the fall. A fixed arc on a tall section
  // would launch the character downward at full speed straight off the ledge.
  const lift = Math.min(viewportHeight * .08, dropping ? 6 : clip.lift);
  const arc = Math.max(0, b.y - a.y) / 4 + lift;
  // Linear horizontal travel and a quadratic vertical curve: no steering,
  // sine-wave gravity, last-second magnetic landing or lateral wobble in air.
  const x = mix(a.x, b.x, t), y = mix(a.y, b.y, t) - 4 * arc * t * (1 - t);
  const recovery = clamp((progress - clip.contact) / (1 - clip.contact));
  const impact = progress >= clip.contact && recovery < .8 ? Math.sin(Math.PI * recovery / .8) ** 2 : 0;
  const action = progress < clip.takeoff ? a.rest === 'hang' ? 'swing' : a.rest === 'sit' ? 'push-off' : 'anticipation' : inFlight ? clip.kind : recovery < .8 ? b.rest === 'hang' ? 'catch' : 'absorb' : b.rest;
  return { x, y, pose, support, segment: index, progress, inFlight, airborne: inFlight ? Math.sin(Math.PI * t) : 0,
    impact, stretch: inFlight ? .12 : -impact * .12, energy: Math.max(inFlight ? .5 : 0, impact), clip: clip.kind, variant: clip.variant, action,
    flightTime: t, flightStart: clip.takeoff, flightEnd: clip.contact,
    direction: [b.x - a.x, b.y - a.y - 4 * arc * (1 - 2 * t)],
    spin, flipAngle, flipCount: clip.flips.length,
    flipSequence: clip.flips.map(flip => flip.direction < 0 ? 'front' : 'back') };
}
