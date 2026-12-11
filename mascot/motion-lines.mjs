const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const f = (n) => Number(n.toFixed(1));
const point = (x, y) => `${f(x)} ${f(y)}`;

export function sampleMotionLines(sample, velocity = 0, reduced = false) {
  if (reduced || !sample || (!sample.inFlight && !sample.impact)) return { path: '', opacity: 0 };
  const speed = clamp(Math.abs(velocity) / 650);
  if (speed < .025) return { path: '', opacity: 0 };
  const t = sample.flightTime ?? .5;
  let path = '';
  if (sample.inFlight) {
    const direction = sample.direction || [0, 1];
    const length = Math.hypot(...direction) || 1;
    const sign = Math.sign(velocity) || 1;
    const dx = sign * direction[0] / length, dy = sign * direction[1] / length;
    for (const [side, trail] of [[-115, 74], [116, 92], [147, 46]]) {
      const x = -dy * side, y = -65 + dx * side;
      path += `M${point(x - dx * trail, y - dy * trail)}Q${point(x + dy * 5 - dx * trail * .5, y - dx * 5 - dy * trail * .5)} ${point(x - dx * 12, y - dy * 12)}`;
    }
    if (sample.spin) {
      const angle = sample.flipAngle * Math.PI / 180;
      for (const offset of [0, Math.PI]) {
        const p = (a, radius = 153) => point(Math.cos(a) * radius, -72 + Math.sin(a) * radius);
        const turn = -sample.spin * sign;
        path += `M${p(angle + offset)}Q${p(angle + offset + turn * .42, 164)} ${p(angle + offset + turn * .84)}`;
      }
    }
  } else {
    const floor = sample.pose?.soleHeight || 176;
    path = `M-34 ${f(floor - 3)}l-24 -10M34 ${f(floor - 3)}l24 -10M-45 ${f(floor + 1)}h-20M45 ${f(floor + 1)}h20`;
  }
  const intensity = sample.inFlight ? Math.sin(Math.PI * clamp(t)) ** .6 : sample.impact;
  return { path, opacity: Number(clamp(intensity * speed * .7, 0, .7).toFixed(3)) };
}

export function createMotionLines(svg) {
  const ns = 'http://www.w3.org/2000/svg';
  const group = document.createElementNS(ns, 'g');
  group.setAttribute('class', 'mascot-motion-lines');
  group.setAttribute('aria-hidden', 'true');
  group.setAttribute('fill', 'none');
  group.setAttribute('stroke-linecap', 'round');
  group.setAttribute('opacity', '0');
  const paths = ['#17141d', '#f5efff'].map((color, i) => {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('stroke', color); path.setAttribute('stroke-width', i ? '1.05' : '2.8');
    path.setAttribute('vector-effect', 'non-scaling-stroke'); group.append(path); return path;
  });
  svg.prepend(group);
  let previous = { path: '', opacity: 0 };
  return {
    update(sample, velocity, reduced) {
      const next = sampleMotionLines(sample, velocity, reduced);
      let writes = 0;
      if (next.path !== previous.path) { paths.forEach(p => p.setAttribute('d', next.path)); writes += 2; }
      if (next.opacity !== previous.opacity) { group.setAttribute('opacity', String(next.opacity)); writes++; }
      previous = next; return writes;
    },
  };
}
