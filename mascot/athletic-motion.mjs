// The drawing's joint coordinates are in SVG units. Only the hip translates;
// each limb moves about the pivot shared with its parent.
const RAD = Math.PI / 180;
const FLOOR = 670;
const GRAVITY = 2380;
const SOLE = 23;
const SIDES = ['front', 'back'];
const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const add = ([x, y], [u, v]) => [x + u, y + v];
const sub = ([x, y], [u, v]) => [x - u, y - v];
const rotate = ([x, y], degrees) => {
  const angle = degrees * RAD;
  return [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)];
};
const direction = ([x, y]) => Math.atan2(-x, y) / RAD;
const length = ([x, y]) => Math.hypot(x, y);
const center = [0, -68];
const wrapAngle = degrees => ((degrees % 360 + 540) % 360) - 180;
const legPivot = { front: [-23, 0], back: [23, 0] };
const shoulderPivot = { front: [-53, -125], back: [53, -125] };
const palmOffset = { front: [-2, 91], back: [10, 91] };

const limits = {
  torso: [-32, 35], head: [-33, 33],
  arm: [-192, 53], forearm: [-145, 4],
  thigh: [-115, 32], shin: [0, 144], shoe: [-56, 60],
};
const neutral = {
  body: 0, torso: 0, head: 0,
  'arm-front': -3, 'forearm-front': -14, 'arm-back': 2, 'forearm-back': -11,
  'thigh-front': -5, 'shin-front': 10, 'shoe-front': -5,
  'thigh-back': -5, 'shin-back': 10, 'shoe-back': -5,
  'sleeve-front': 0, 'sleeve-back': 0, hem: 0, gaze: 0, blink: 0,
};
const pose = (values = {}) => ({ ...neutral, ...values, pivotY: 0, scaleX: 1, scaleY: 1 });
const arms = (front, elbow, back = front, backElbow = elbow) => ({
  'arm-front': front, 'forearm-front': elbow, 'arm-back': back, 'forearm-back': backElbow,
});
const legs = (front, knee, back = front, backKnee = knee) => ({
  'thigh-front': front, 'shin-front': knee, 'shoe-front': clamp(-front - knee, ...limits.shoe),
  'thigh-back': back, 'shin-back': backKnee, 'shoe-back': clamp(-back - backKnee, ...limits.shoe),
});

function bounded(p) {
  const result = { ...p };
  for (const [joint, bounds] of Object.entries(limits)) {
    const names = joint in neutral ? [joint] : SIDES.map(side => `${joint}-${side}`);
    for (const name of names) result[name] = clamp(result[name], ...bounds);
  }
  return result;
}

// PCHIP joins the authored poses without overshoot or forcing speed to zero
// at every key. Direction reversals still ease to a stop before changing sign.
function interpolate(keys, requested, ends = {}) {
  const t = clamp(requested, keys[0][0], keys.at(-1)[0]);
  const right = keys.findIndex(([at]) => at >= t);
  if (right <= 0) return { ...keys[Math.max(0, right)][1] };
  const left = right - 1;
  const span = keys[right][0] - keys[left][0];
  const u = (t - keys[left][0]) / span;
  const u2 = u * u, u3 = u2 * u;
  const result = {};
  for (const name of Object.keys(keys[left][1])) {
    const value = index => keys[index][1][name];
    const slope = index => (value(index + 1) - value(index)) / (keys[index + 1][0] - keys[index][0]);
    const tangent = index => {
      if (index === 0 || index === keys.length - 1) {
        const first = index === 0;
        const speed = (first ? ends.start : ends.end)?.[name] || 0;
        const adjacent = slope(first ? 0 : index - 1);
        return speed * adjacent > 0 ? Math.sign(speed) * Math.min(Math.abs(speed), 2.7 * Math.abs(adjacent)) : 0;
      }
      const a = slope(index - 1), b = slope(index);
      return a * b > 0 ? 2 * a * b / (a + b) : 0;
    };
    result[name] = (2 * u3 - 3 * u2 + 1) * value(left)
      + (u3 - 2 * u2 + u) * span * tangent(left)
      + (-2 * u3 + 3 * u2) * value(right)
      + (u3 - u2) * span * tangent(right);
  }
  return result;
}

function solve(origin, target, upper, lower, minBend, maxBend) {
  const delta = sub(target, origin);
  const distance = length(delta);
  const cosine = (distance ** 2 - upper ** 2 - lower ** 2) / (2 * upper * lower);
  const bend = clamp(Math.acos(clamp(cosine, -1, 1)) / RAD * (minBend < 0 ? -1 : 1), minBend, maxBend);
  const axisOffset = Math.atan2(lower * Math.sin(bend * RAD), upper + lower * Math.cos(bend * RAD)) / RAD;
  const upperAngle = direction(delta) - axisOffset;
  return [wrapAngle(upperAngle), bend];
}

export function jointPositions({ x, y, facing = 1, pose: p }) {
  const world = point => {
    const [u, v] = rotate(point, p.body);
    return [x + facing * u, y + v];
  };
  const result = { hip: [x, y], neck: world(rotate([0, -145], p.torso)) };
  for (const side of SIDES) {
    const hip = legPivot[side];
    const knee = add(hip, rotate([0, 82], p[`thigh-${side}`]));
    const shin = p[`thigh-${side}`] + p[`shin-${side}`];
    const ankle = add(knee, rotate([0, 82], shin));
    const sole = add(ankle, rotate([0, SOLE], shin + p[`shoe-${side}`]));
    const shoulder = shoulderPivot[side];
    const arm = p[`arm-${side}`];
    const elbow = add(shoulder, rotate([0, 55], arm));
    const palm = add(elbow, rotate(palmOffset[side], arm + p[`forearm-${side}`]));
    for (const [name, point] of Object.entries({ hip, knee, ankle, sole })) result[`${name}-${side}`] = world(point);
    for (const [name, point] of Object.entries({ shoulder, elbow, palm })) result[`${name}-${side}`] = world(rotate(point, p.torso));
  }
  return result;
}

function pinFoot(p, origin, side, target) {
  const ankle = rotate(sub([target[0], target[1] - SOLE], origin), -p.body);
  const [thigh, shin] = solve(legPivot[side], ankle, 82, 82, 0, 144);
  p[`thigh-${side}`] = thigh;
  p[`shin-${side}`] = shin;
  p[`shoe-${side}`] = wrapAngle(-p.body - thigh - shin);
}

function pinPalm(p, origin, side, target) {
  const local = rotate(sub(target, origin), -p.body - p.torso);
  const endpoint = palmOffset[side];
  const tipAngle = direction(endpoint);
  const [arm, forearm] = solve(shoulderPivot[side], local, 55, length(endpoint), -145 + tipAngle, tipAngle);
  p[`arm-${side}`] = arm > 80 ? arm - 360 : arm;
  p[`forearm-${side}`] = forearm - tipAngle;
}

function frame(origin, angles, phase, feet = {}, palms = {}) {
  const [x, y] = origin;
  const p = pose(angles);
  const contacts = [];
  for (const side of SIDES) {
    if (feet[side]) {
      pinFoot(p, origin, side, feet[side]);
      contacts.push({ id: `sole-${side}`, x: feet[side][0], y: feet[side][1] });
    }
    if (palms[side]) {
      pinPalm(p, origin, side, palms[side]);
      contacts.push({ id: `palm-${side}`, x: palms[side][0], y: palms[side][1] });
    }
  }
  return { x, y, facing: 1, pose: bounded(p), phase, contacts };
}

const ground = { x: 0, y: FLOOR, width: 1440, height: 150, kind: 'ground' };
const scene = (...surfaces) => ({ width: 1440, height: 820, surfaces: [ground, ...surfaces] });
const platform = (x, y, width, kind = 'ledge') => ({ x, y, width, height: FLOOR - y, kind });
const run = (id, title, category, description, duration, set, sample) => ({ id, title, category, description, duration, scene: set, sample });
const pair = (x, y, stride = 0) => ({ front: [x - 27 + stride, y], back: [x + 27 - stride, y] });
const rest = (x, floor = FLOOR, depth = 177) => [x, floor - depth];

function jumpClip({ id, title, category = 'Sauts', description, start = 470, end = 735, from = FLOOR, to = FLOOR,
  flight = .65, preparation = .58, recovery = .59, turns = 0, type = 'jump', surfaces = [], stride = 0 }) {
  const before = pair(start, from, stride);
  const after = pair(end, to);
  const anticipation = pose({ body: 8, torso: 9, head: -14, ...arms(34, -20, 27, -15) });
  const takeoff = pose({ body: type === 'drop' ? 6 : turns < 0 ? -10 : 7,
    torso: turns < 0 ? -5 : 0, head: turns < 0 ? 11 : -5, ...arms(-91, -21, -73, -25) });
  const landing = pose({ body: 8 + 360 * turns, torso: 9, head: -13, ...arms(-46, -24, -36, -27) });
  const exit = pose({ body: 360 * turns });
  const reload = pose({ body: 12 + 360 * turns, torso: 14, head: -19, ...arms(-38, -55, -23, -51) });
  const travel = Math.sign(end - start);
  const shift = travel * (type === 'drop' ? 18 : 10);
  const entryX = start + shift;
  const exitX = end - travel * 10;
  const take = frame(rest(entryX, from, type === 'drop' ? 171 : 179), takeoff, 'Impulsion', before);
  const land = frame(rest(exitX, to, 173), landing, 'Contact', after);
  const beginCenter = add([take.x, take.y], rotate(center, take.pose.body));
  const finishCenter = add([land.x, land.y], rotate(center, land.pose.body));
  const lean = turns < 0 ? -8 : 12;
  const tuck = turns ? pose({ body: lean, torso: 26, head: 0, ...arms(-40, -94, -31, -91), ...legs(-102, 126, -96, 128) })
    : pose({ body: type === 'drop' ? 10 : 13, torso: 11, head: -14, ...arms(-54, -58, -32, -47),
      ...legs(type === 'hurdle' ? -88 : -52, 88, type === 'hurdle' ? -28 : -48, type === 'hurdle' ? 104 : 90) });
  const open = pose({ body: turns ? 9 : 11, torso: 5, head: -12, ...arms(-74, -35, -59, -29), ...legs(-24, 47, -13, 39) });
  const airStart = { ...take.pose };
  const airEnd = { ...land.pose, body: land.pose.body - 360 * turns };
  const airKeys = [[0, airStart], [.18, open], [turns < 0 ? .37 : .33, tuck], [.60, tuck], [.84, open], [1, airEnd]];
  const [vx, averageY] = sub(finishCenter, beginCenter).map(value => value / flight);
  const takeoffSpeed = { x: vx * preparation, y: (averageY - .5 * GRAVITY * flight) * preparation };
  const landingSpeed = { x: vx * recovery, y: (averageY + .5 * GRAVITY * flight) * recovery };
  const starting = [[0, { x: start, y: from - 177, ...pose() }],
    [.64, { x: start - travel * (type === 'drop' ? 2 : 12), y: from - (type === 'drop' ? 162 : 139), ...anticipation }],
    [.80, { x: start - travel * 8, y: from - (type === 'drop' ? 165 : 149),
      ...pose({ body: take.pose.body, torso: 6, head: -8, ...arms(-41, -20, -33, -28) }) }],
    [1, { x: take.x, y: take.y, ...take.pose }]];
  const ending = [[0, { x: land.x, y: land.y, ...land.pose }],
    [.24, { x: end + travel * (type === 'drop' ? 10 : 18), y: to - (type === 'drop' ? 138 : 141), ...reload }],
    [.74, { x: end + travel * 5, y: to - 169, ...exit }],
    [1, { x: end, y: to - 177, ...exit }]];

  function sample(time) {
    if (time <= preparation) {
      const u = time / preparation;
      const { x, y, ...angles } = interpolate(starting, u, { end: takeoffSpeed });
      return frame([x, y], angles, u < .75 ? 'Préparation' : 'Impulsion', before);
    }
    if (time >= preparation + flight) {
      const u = (time - preparation - flight) / recovery;
      const { x, y, ...angles } = interpolate(ending, u, { start: landingSpeed });
      return frame([x, y], angles, u < .09 ? 'Contact' : u < .55 ? 'Amorti' : 'Stabilisation', after);
    }
    const elapsed = time - preparation;
    const u = elapsed / flight;
    const angles = interpolate(airKeys, u);
    // Limited angular speed near extension and a quicker middle while grouped.
    const spin = interpolate([[0, { angle: 0 }], [.17, { angle: .075 }], [.46, { angle: .44 }],
      [.72, { angle: .86 }], [1, { angle: 1 }]], u).angle;
    angles.body += 360 * turns * spin;
    const airCenter = [mix(beginCenter[0], finishCenter[0], u),
      mix(beginCenter[1], finishCenter[1], u) - .5 * GRAVITY * elapsed * (flight - elapsed)];
    return frame(sub(airCenter, rotate(center, angles.body)), angles,
      u < .18 ? 'Envol' : u > .73 ? 'Ouverture' : turns ? 'Rotation' : 'En vol');
  }
  return { ...run(id, title, category, description, preparation + flight + recovery, scene(...surfaces), sample), takeoff: preparation, landing: preparation + flight };
}

function gaitClip() {
  const duration = 2.7;
  const stepTime = .63;
  const stepLength = 86;
  const start = 460;
  const first = pair(start, FLOOR);
  const easeStep = t => Math.sin(Math.PI * t) ** 2;
  function sample(time) {
    const lead = .18;
    const elapsed = clamp(time - lead, 0, 3 * stepTime);
    const index = Math.min(2, Math.floor(elapsed / stepTime));
    const u = (elapsed - index * stepTime) / stepTime;
    const swing = index % 2 === 0 ? 'front' : 'back';
    const planted = swing === 'front' ? 'back' : 'front';
    const feet = { front: first.front, back: first.back };
    for (let step = 0; step < index; step++) feet[step % 2 === 0 ? 'front' : 'back'] = [start + (step + 1) * stepLength, FLOOR];
    const swingProgress = clamp((u - .065) / .87);
    const swingX = mix(feet[swing][0], start + (index + 1) * stepLength, smooth(swingProgress));
    const swingFoot = [swingX, FLOOR - 35 * easeStep(swingProgress)];
    const hipX = interpolate([[0, { x: start }], [1, { x: 515 }], [2, { x: 591 }], [3, { x: 675 }]], elapsed / stepTime).x;
    const cadence = Math.sin((elapsed / stepTime + .5) * Math.PI);
    const armSwing = cadence * smooth(clamp(elapsed / .27)) * smooth(clamp((3 * stepTime - elapsed) / .24));
    const p = pose({ body: 4, torso: 3, head: -5,
      ...arms(5 + 24 * armSwing, -35, 3 - 21 * armSwing, -30) });
    const origin = [hipX, FLOOR - (158 + 11 * easeStep(u))];
    pinFoot(p, origin, swing, swingFoot);
    if (swingProgress === 0 || swingProgress === 1) feet[swing] = swingFoot;
    else delete feet[swing];
    return frame(origin, p, swingProgress === 0 || swingProgress === 1 ? 'Double appui' : 'Transfert d’appui', feet);
  }
  return run('marche', 'Marche contrôlée', 'Appuis', 'Trois pas avec alternance des appuis, passage du poids et balancement des bras.', duration, scene(), sample);
}

function balanceClip() {
  const duration = 2.25;
  const x = 660, y = FLOOR - 42;
  const level = platform(x - 180, y, 360);
  function sample(time) {
    const t = time / duration;
    const lift = Math.sin(Math.PI * t) ** 4;
    const angles = pose({ body: 6 * lift, torso: 5 * lift, head: -9 * lift,
      ...arms(-9 - 48 * lift, -26 - 32 * lift, 3 + 26 * lift, -15 - 13 * lift) });
    const origin = [x - 18 * lift, y - 172 + 6 * lift];
    const feet = pair(x, y);
    if (lift > .006) {
      pinFoot(angles, origin, 'back', [feet.back[0] + 33 * lift, y - 41 * lift]);
      delete feet.back;
    }
    return frame(origin, angles, lift > .006 ? 'Équilibre' : 'Deux appuis', feet);
  }
  return run('equilibre', 'Équilibre sur un pied', 'Appuis', 'Le bassin se décale au-dessus du pied porteur, puis la jambe libre revient progressivement.', duration, scene(level), sample);
}

function barClip(pull) {
  const duration = pull ? 2.4 : 2.7;
  const x = 680, y = 211;
  const bar = { x: x - 115, y, width: 230, height: 10, kind: 'bar' };
  const palms = { front: [x - 48, y], back: [x + 48, y] };
  function sample(time) {
    const t = time / duration;
    const lift = pull ? Math.sin(Math.PI * t) ** 3 : 0;
    const angle = pull ? 3 * lift : 12 * Math.sin(2 * Math.PI * t) * Math.sin(Math.PI * t);
    const radius = 261 - 55 * lift;
    const origin = [x + radius * Math.sin(angle * RAD), y + radius * Math.cos(angle * RAD)];
    const angles = pose({ body: -angle, torso: -4 * lift, head: 6 * lift + angle * .25,
      ...legs(-6 - 14 * lift - angle * .5, 15 + 23 * lift, -4 - 12 * lift - angle * .5, 21 + 20 * lift) });
    return frame(origin, angles, pull ? lift > .18 ? 'Traction' : 'Suspension' : 'Balancement', {}, palms);
  }
  return run(pull ? 'traction' : 'balancement', pull ? 'Traction suspendue' : 'Balancement suspendu', 'Prises',
    pull ? 'Les paumes restent fixes sur la barre pendant la montée et la descente contrôlée.'
      : 'Les paumes restent sur la barre et le bassin suit le mouvement pendulaire.', duration, scene(bar), sample);
}

export const clips = [
  gaitClip(),
  balanceClip(),
  jumpClip({ id: 'vertical', title: 'Saut vertical', description: 'Flexion, extension des jambes et retour sur les mêmes appuis.', start: 640, end: 640, flight: .59 }),
  jumpClip({ id: 'longueur', title: 'Saut en longueur', description: 'Bras lancés vers l’avant, jambes ramenées sous le bassin avant le contact.', start: 445, end: 745, flight: .66 }),
  jumpClip({ id: 'precision', title: 'Saut de précision', description: 'Le regard vise un appui étroit, puis les deux pieds se posent sur la plateforme.', start: 475, end: 729, to: 602, flight: .63,
    surfaces: [platform(664, 602, 134)] }),
  jumpClip({ id: 'contrebas', title: 'Réception en contrebas', description: 'Quitter un rebord bas puis absorber la descente en fléchissant les genoux.', start: 486, end: 723, from: 554, flight: .43, type: 'drop',
    surfaces: [platform(250, 554, 299)] }),
  jumpClip({ id: 'obstacle', title: 'Franchissement bas', description: 'Un genou passe devant l’autre au-dessus de l’obstacle. Les deux jambes s’ouvrent avant la réception.', start: 404, end: 905, flight: .75, type: 'hurdle',
    surfaces: [platform(622, 605, 76, 'obstacle')] }),
  jumpClip({ id: 'decale', title: 'Saut avec appuis décalés', description: 'Les deux pieds partent d’une position décalée, puis se regroupent pour la réception.', start: 484, end: 746, stride: -25, flight: .64 }),
  jumpClip({ id: 'salto-avant', title: 'Salto avant', category: 'Rotations', description: 'Impulsion verticale, regroupement en rotation et ouverture avant l’amorti.', start: 475, end: 708, flight: .78, turns: 1 }),
  jumpClip({ id: 'salto-arriere', title: 'Salto arrière', category: 'Rotations', description: 'Le bassin monte avant le regroupement. L’ouverture ralentit la rotation avant la réception.', start: 730, end: 647, flight: .8, turns: -1 }),
  barClip(false),
  barClip(true),
];

const byId = new Map(clips.map(clip => [clip.id, clip]));

export function sampleClip(clip, time) {
  const item = typeof clip === 'string' ? byId.get(clip) : clip;
  if (!item) return null;
  return item.sample(clamp(Number.isFinite(time) ? time : 0, 0, item.duration));
}
