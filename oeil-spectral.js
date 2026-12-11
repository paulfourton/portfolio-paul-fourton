/* Browser port of oeil_spectral.py. The still and tissue map come from its renderer. */
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const columns = 152;
const rows = 68;
const cellWidth = 6;
const cellHeight = 8;
const background = [8, 7, 13];
const palettes = [
  [[44, 13, 37], [222, 42, 66], [255, 166, 115], [255, 239, 216]],
  [[10, 34, 41], [4, 154, 129], [125, 248, 179], [223, 255, 231]],
  [[30, 15, 54], [119, 62, 251], [228, 143, 255], [247, 234, 255]],
];
const bitmaps = [
  [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 4, 0], [0, 0, 4, 0, 0, 4, 0],
  [0, 0, 0, 14, 0, 0, 0], [0, 0, 4, 14, 4, 0, 0], [0, 0, 17, 10, 4, 10, 17],
  [0, 14, 17, 17, 17, 14, 0], [21, 14, 4, 31, 4, 14, 21], [2, 2, 31, 10, 31, 8, 8],
  [14, 17, 23, 21, 23, 16, 14], [31, 17, 29, 21, 23, 17, 31],
];
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const bell = (value, center, width) => Math.exp(-(((value - center) / width) ** 2));
const rgba = ([r, g, b]) => r | (g << 8) | (b << 16) | (255 << 24);

function makeShades(palette) {
  const tones = [...palettes[palette], [31, 187, 217], [248, 38, 101]];
  return tones.map(tone => Array.from({ length: 32 }, (_, step) => {
    const mix = weight => rgba(background.map((component, index) =>
      Math.round(component + (tone[index] - component) * weight)));
    return [mix((step / 31) ** .68), mix(step / 31 * .23)];
  }));
}

function createRenderer(context, tissue) {
  const width = columns * cellWidth;
  const image = context.createImageData(width, rows * cellHeight);
  const pixels = new Uint32Array(image.data.buffer);
  const clear = rgba(background);
  const masks = bitmaps.map(bitmap => {
    const lit = [];
    const soft = [];
    bitmap.forEach((bits, y) => {
      for (let x = 0; x < 5; x++) if (bits & (16 >> x)) lit.push(y * width + x);
      if (bits & 1) soft.push(y * width + 5);
    });
    return { lit, soft };
  });
  const geometry = Array.from({ length: columns }, (_, column) => {
    const x = (column / (columns - 1) - .5) * 2.26;
    const lid = Math.max(0, 1 - (x / .96) ** 2);
    return { x, center: .115 * x + .050 * x ** 2 - .025, rise: lid ** .67,
      fall: lid ** .83, sphere: Math.sqrt(Math.max(0, 1 - x * x)) };
  });
  const upper = new Float32Array(columns);
  const lower = new Float32Array(columns);
  const irisX = new Float32Array(columns);
  const { sin, exp, atan2, sqrt } = Math;

  return function render(t, yaw, pitch, blink, glitch, shades) {
    pixels.fill(clear);
    const openness = 1 - .975 * blink;
    const irisWidth = .99 - .19 * Math.abs(yaw);
    const pupil = (.177 + .037 * sin(t * 2.45) + .024 * sin(t * 4.85)) * (1 - .25 * glitch);
    const iris = .471;
    const lightX = .032 * sin(t * 1.2) - .080;
    const scanY = .65 * sin(t * 1.05 - .8);
    for (let col = 0; col < columns; col++) {
      const { x, center, rise, fall } = geometry[col];
      upper[col] = center - .406 * rise * openness;
      lower[col] = center + .341 * fall * openness;
      irisX[col] = (x - .53 * yaw) / irisWidth;
    }
    const bands = [[9, 2, 8], [28, 4, -13], [42, 2, 10], [55, 3, -7]];
    const wobble = Math.floor(t * 24) % 7 - 3;
    for (let row = 0; row < rows; row++) {
      const y = (row / (rows - 1) - .5) * 1.40;
      const dy = y - .43 * pitch;
      const sweep = .094 * bell(y, scanY, .018);
      const band = glitch > .02 && bands.find(([start, count]) => row >= start + wobble && row < start + wobble + count);
      const drift = band ? Math.round(band[2] * glitch) : 0;
      for (let col = 0; col < columns; col++) {
        const idx = clamp(col + drift, 0, columns - 1);
        const { x, rise, sphere } = geometry[idx];
        const offset = (row * columns + idx) * 4;
        const grain = tissue[offset] / 255;
        const opening = Math.min(y - upper[idx], lower[idx] - y);
        let tone;
        let level;
        if (opening > 0 && rise) {
          const dx = irisX[idx];
          const radius = sqrt(dx * dx + dy * dy);
          const edge = Math.min(1, .49 + opening * 13);
          if (radius < pupil) {
            const flare = bell(dx, lightX, .045) * bell(dy, -.088, .042);
            const spark = bell(dx, lightX + .009, .017) * bell(dy, -.099, .018);
            const bounce = bell(dx, .070, .024) * bell(dy, .101, .025);
            level = .37 * flare + .79 * spark + .25 * bounce;
            tone = level > .30 ? 3 : 1;
          } else if (radius < iris) {
            const theta = atan2(dy, dx);
            const twist = theta + .057 * sin(radius * 29 + theta * 5);
            const rays = .5 + .5 * sin(twist * 36 + radius * 9);
            const fine = .5 + .5 * sin(twist * 83 - radius * 16);
            const roots = .72 * rays + .28 * fine;
            const collar = bell(radius, pupil + .080 + .018 * sin(theta * 9), .062);
            const rim = bell(radius, iris - .028, .020);
            const flare = bell(dx, lightX - .09, .11) * bell(dy, -.16, .08);
            level = (.26 + .56 * roots + .20 * collar + .15 * rim + .12 * flare) * (1 - .55 * bell(radius, iris, .011));
            tone = collar + rim * .77 + flare + fine * .15 > .65 ? 2 : 1;
            if (flare > .44 || (collar > .80 && roots > .88)) tone = 3;
          } else {
            const texture = tissue[offset + 1] / 255;
            const socket = bell(radius, iris + .017, .026);
            level = (.46 + .39 * sphere + .16 * texture - .38 * socket) * edge * (.64 + .40 * grain);
            tone = tissue[offset + 3] ? 1 : (Math.abs(x) > .66 || level < .39 ? 2 : 3);
          }
          level *= edge;
        } else {
          const crest = (y - upper[idx] + .095) / .028;
          const tear = (y - lower[idx] - .025) / .018;
          const crease = Math.abs(crest) < 3 ? exp(-(crest ** 2)) * rise : 0;
          const wetEdge = Math.abs(tear) < 3 ? exp(-(tear ** 2)) * rise : 0;
          level = (tissue[offset + 2] / 255 + .24 * crease + .43 * wetEdge) * (.61 + .55 * grain);
          tone = wetEdge * grain > .50 ? 2 : (level > .26 ? 1 : 0);
          if (opening > -.019 && rise) level *= .44;
        }
        if (drift && level > .12) {
          tone = (row + idx) % 4 ? 4 : 5;
          level *= .63 + .54 * glitch;
        }
        level = Math.min(1, level + sweep * (level + .17));
        const shade = Math.round(31 * level);
        if (shade < 2) continue;
        const glyph = Math.round(10 * Math.min(1, level * (.83 + .28 * grain)) ** .84);
        const { lit, soft } = masks[glyph];
        const [ink, trace] = shades[tone][shade];
        const position = row * cellHeight * width + col * cellWidth;
        for (const point of lit) pixels[position + point] = ink;
        for (const point of soft) pixels[position + point] = trace;
      }
    }
    context.putImageData(image, 0, 0);
  };
}

export function mountSpectralEye(host) {
  const stage = document.createElement('div');
  stage.className = 'spectral-eye';
  stage.innerHTML = `
    <div class="spectral-eye-controls" hidden>
      <label>Palette <select aria-label="Palette de l’œil"><option value="0">Carmin</option><option value="1">Jade</option><option value="2">Améthyste</option></select></label>
      <button type="button" data-eye-glitch>Glitch</button>
    </div>
    <button class="spectral-eye-view" type="button" aria-label="Œil spectral en ASCII" disabled>
      <img src="images/optimized/oeil-spectral.webp" width="912" height="544" alt="">
      <canvas width="912" height="544" aria-hidden="true" hidden></canvas>
    </button>`;
  host.replaceChildren(stage);
  const button = stage.querySelector('.spectral-eye-view');
  const canvas = stage.querySelector('canvas');
  const poster = stage.querySelector('img');
  const controls = stage.querySelector('.spectral-eye-controls');
  const palette = stage.querySelector('select');
  const context = canvas.getContext('2d', { alpha: false });
  const lifetime = new AbortController();
  const { signal } = lifetime;
  let visible = false;
  let ready;
  let render;
  let frame = 0;
  let lastFrame = 0;
  let blinkTime = -10;
  let glitchTime = -10;
  let point;
  let x = 0;
  let y = 0;
  let shades = makeShades(0);
  const elapsed = () => performance.now() / 1000;

  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (now - lastFrame < 1000 / 28 - 3) return;
    lastFrame = now;
    const t = now / 1000;
    const [targetX, targetY] = point || [.36 * Math.sin(t * .81) + .11 * Math.sin(t * 2.30), .19 * Math.sin(t * 1.56)];
    x += .24 * (targetX - x);
    y += .24 * (targetY - y);
    const blink = Math.max(bell(t % 5.2, 3.9, .091), bell(t, blinkTime, .088));
    const glitch = Math.max(.79 * bell(t % 10.2, 7.30, .105), bell(t, glitchTime, .16));
    render(t, x, y, blink, glitch, shades);
  }

  async function update() {
    const active = () => !signal.aborted && context && visible && !document.hidden && !reduced.matches;
    if (active() && !ready) {
      ready = fetch(new URL('./images/optimized/oeil-spectral-tissu.bin', import.meta.url), { signal }).then(async response => {
        if (!response.ok) return;
        const tissue = new Uint8Array(await response.arrayBuffer());
        if (tissue.length === columns * rows * 4) render = createRenderer(context, tissue);
      }).catch(() => {});
    }
    await ready;
    if (signal.aborted) return;
    const playing = Boolean(active() && render);
    if (playing && !frame) {
      render(elapsed(), x, y, 0, 0, shades);
      frame = requestAnimationFrame(tick);
    } else if (!playing && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    canvas.hidden = !playing;
    poster.hidden = playing;
    const interactive = Boolean(!reduced.matches && render);
    controls.hidden = !interactive;
    button.disabled = !interactive;
    button.setAttribute('aria-label', interactive ? 'Faire cligner l’œil spectral' : 'Œil spectral en ASCII');
  }

  function track(event) {
    const bounds = button.getBoundingClientRect();
    point = [clamp(((event.clientX - bounds.left) / bounds.width - .5) * 1.65, -.79, .79),
      clamp(((event.clientY - bounds.top) / bounds.height - .5) * 1.10, -.58, .58)];
  }
  button.addEventListener('pointermove', track, { passive: true });
  button.addEventListener('pointerdown', track, { passive: true });
  button.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') point = undefined; });
  button.addEventListener('pointercancel', () => { point = undefined; });
  button.addEventListener('click', () => { blinkTime = elapsed() + .083; });
  button.addEventListener('keydown', event => {
    if (event.key.toLowerCase() === 'g') glitchTime = elapsed() + .24;
    if (['1', '2', '3'].includes(event.key)) {
      palette.value = String(Number(event.key) - 1);
      shades = makeShades(Number(palette.value));
    }
  });
  palette.addEventListener('change', () => { shades = makeShades(Number(palette.value)); });
  stage.querySelector('[data-eye-glitch]').addEventListener('click', () => { glitchTime = elapsed() + .24; });
  reduced.addEventListener('change', update, { signal });
  document.addEventListener('visibilitychange', update, { signal });
  const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); });
  observer.observe(stage);
  return () => {
    lifetime.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    stage.remove();
  };
}
