// Local path deformation only: shoulders, knee overlaps and shoe contacts stay fixed.
// No clock, requestAnimationFrame or physics loop is owned by this module.
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const bounded = (value, min, max) => Math.max(min, Math.min(max, finite(value)));
const n = (value) => Math.round(value * 10) / 10;
const pt = (x, y) => `${n(x)} ${n(y)}`;

export function sampleGarments(state = {}) {
  const p = state.pose || {};
  const air = bounded(state.airborne, 0, 1);
  const impact = bounded(state.impact, 0, 1);
  const stretch = bounded(state.stretch, -1, 1);
  const flutter = bounded(state.flutter, -10, 10);
  const velocity = bounded(state.velocity, -2400, 2400);
  const ripple = 0;
  const wind = bounded(flutter * .35, -2, 2);
  const puff = bounded(air * .12 + impact * .18 + Math.abs(flutter) * .02, 0, .45);
  const lift = bounded(-air * 4 - stretch * 2 + impact * 3 + wind * .4, -7, 5);
  const shapes = {};

  // The upper chest and its logo are rigid. Only the empty lower shirt billows.
  shapes.shirt = `M-48 -143Q-5 -139 49 -140L${pt(69 + puff * 4 + wind * .4, -62 + lift * .2)} ${pt(61 + wind * .8 + puff * 2, -12 + lift)}Q${pt(6 + wind * 1.2, 13 + lift * .9)} ${pt(-64 + wind * .7 - puff * 2.5, 28 + lift * .65)}L${pt(-59 + wind * .25 - puff * 2, -56 + lift * .18)} -57 -69`;
  shapes['shirt-folds'] = `M${pt(-57 + wind * .2 - puff, -69)} ${pt(-58 + wind * .4 - puff * 1.5, -34 + lift * .4)}M${pt(57 + wind * .15 + puff, -72)} ${pt(61 + wind * .35 + puff * 1.6, -48 + lift * .3)}`;
  // Both top corners overlap the main shirt even at maximal lift and rotation.
  shapes.hem = `M-57 -7 56 -30 ${pt(60 + wind * .9 + puff * 2, 14 + lift)}Q${pt(6 + wind * 1.5, 38 + lift * 1.1)} ${pt(-52 + wind * .8 - puff * 2, 43 + lift * .65)}L${pt(-61 + wind * .35 - puff, 27 + lift * .35)}Z`;

  const sleeveLift = lift * .45;
  shapes['sleeve-back'] = `M-16 -16Q${pt(-2 + puff * 2, 18)} ${pt(46 + puff * 6 + wind * .6, 70 + sleeveLift)}Q${pt(31 + puff * 4 + wind * .7, 84 + sleeveLift + ripple)} ${pt(-8 + wind * .45, 94 + sleeveLift)}L-24 25Z`;
  shapes['sleeve-front'] = `M16 -18Q${pt(4 - puff * 2, 17)} ${pt(-46 - puff * 6 + wind * .55, 71 + sleeveLift)}Q${pt(-31 - puff * 4 + wind * .7, 85 + sleeveLift - ripple)} ${pt(8 + wind * .45, 95 + sleeveLift)}L24 26Z`;

  for (const side of ['front', 'back']) {
    const bend = Math.abs(Math.sin(bounded(p[`shin-${side}`], -180, 180) * Math.PI / 180));
    const bulge = bend * 2 + air * .6 + impact * 1;
    const sway = wind * (side === 'front' ? .38 : -.3);
    const fold = impact * 1.8 + bend * .8;
    if (side === 'front') {
      shapes['thigh-front'] = `M-25 -14Q1 -20 25 -12L${pt(24 + bulge * .4, 22 - fold)} ${pt(34 + bulge + sway, 35 - fold)} ${pt(23 + bulge * .25 + sway, 58 - fold * .5)} 31 86Q0 94 -30 87L${pt(-38 - bulge * .7 + sway, 61 - fold * .5)} ${pt(-26 - bulge * .4 + sway, 42 - fold)} -32 27Z`;
      const outline = `M29 -8L${pt(37 + puff * 4 + sway, 18)} ${pt(24 + sway, 36 - fold * .3)} ${pt(35 + puff * 5 + sway * 1.2, 59)} 25 83Q-1 89 -30 81L${pt(-39 - puff * 4 + sway, 58)} ${pt(-24 + sway, 38 - fold * .3)} ${pt(-36 - puff * 3 + sway, 21)} -30 -8`;
      shapes['shin-front'] = outline;
      shapes['shin-front-fill'] = `M-30 -8Q-3 -14 29 -8${outline.slice(6)}Z`;
    } else {
      shapes['thigh-back'] = `M-24 -15Q1 -20 24 -13L${pt(27 + bulge * .4, 20 - fold)} ${pt(40 + bulge + sway, 32 - fold)} ${pt(25 + bulge * .25 + sway, 58 - fold * .5)} 30 87Q1 95 -30 87L${pt(-29 - bulge * .3 + sway, 60 - fold * .5)} ${pt(-37 - bulge * .7 + sway, 45 - fold)} -21 22Z`;
      const outline = `M28 -8L${pt(37 + puff * 4 + sway, 21)} ${pt(24 + sway, 34 - fold * .3)} ${pt(38 + puff * 5 + sway * 1.2, 58)} 26 83Q-2 89 -31 81L${pt(-37 - puff * 4 + sway, 55)} ${pt(-25 + sway, 37 - fold * .3)} ${pt(-34 - puff * 3 + sway, 21)} -29 -8`;
      shapes['shin-back'] = outline;
      shapes['shin-back-fill'] = `M-29 -8Q0 -14 28 -8${outline.slice(6)}Z`;
    }
  }

  const blink = bounded(state.blink ?? p.blink, 0, 1);
  if (blink > .001) {
    const bottom = -59 + 16 * (1 - blink);
    const inner = -59 + 15 * (1 - blink);
    shapes.eyes = `M-39 -58Q-25 -58 -10 -59Q${pt(-11, inner)} ${pt(-24, bottom)}Q${pt(-37, bottom)} -39 -58ZM7 -59 40 -59Q${pt(39, inner)} ${pt(25, bottom)}Q${pt(10, bottom)} 7 -59Z`;
  }
  return shapes;
}

export function createGarmentRenderer(svg) {
  const paths = [...svg.querySelectorAll('[data-cloth], [data-face="eyes"]')].map((node) => ({
    node,
    name: node.getAttribute('data-cloth') || 'eyes',
    original: node.getAttribute('d'),
    last: node.getAttribute('d'),
  }));
  return {
    update(state) {
      const shapes = sampleGarments(state);
      let writes = 0;
      for (const item of paths) {
        const value = shapes[item.name] || item.original;
        if (value !== item.last) {
          item.node.setAttribute('d', value);
          item.last = value;
          writes++;
        }
      }
      return writes;
    },
    reset() {
      for (const item of paths) {
        if (item.last !== item.original) item.node.setAttribute('d', item.original);
        item.last = item.original;
      }
    },
  };
}
