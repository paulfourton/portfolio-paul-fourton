import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const config = window.BUREAU_CONFIG || {};
const embedded = new URLSearchParams(window.location.search).get('embed') === '1';
document.documentElement.classList.toggle('is-embedded', embedded);
const $ = (id) => document.getElementById(id);
const root = $('experience');
const canvas = $('scene-canvas');
const panel = $('project-panel');
const hotspotLayer = $('hotspots');
const objectButtons = $('object-buttons');
const progress = $('loading-progress');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const allHotspots = Array.isArray(config.hotspots) ? config.hotspots : [];
const points = allHotspots.filter((point) => point.id && Array.isArray(point.anchor));
const pointMap = new Map(points.map((point) => [point.id, point]));
const hotspotElements = new Map();
const navElements = new Map();
const anchors = new Map(points.map((point) => [point.id, new THREE.Vector3(...point.anchor)]));
const state = { ready: false, modelLoaded: false, modelSource: '', selected: null, animating: false, panelOpen: false, error: null, reducedMotion: reducedMotion.matches };
const iconPaths = {
  controller: '<path d="M7 7h10c2 0 3 2 3.5 4l1 5c.3 2-1.5 3-3 1.5L16 15H8l-2.5 2.5c-1.5 1.5-3.3.5-3-1.5l1-5C4 9 5 7 7 7Z"/><path d="M7 10v4m-2-2h4m6-1h.01M18 13h.01"/>',
  monitor: '<rect x="3" y="4" width="18" height="13" rx="1.5"/><path d="M12 17v4m-4 0h8"/>',
  keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M5 9h.01M8 9h.01M11 9h.01M14 9h.01M17 9h.01M20 9h.01M5 12h.01M8 12h.01M11 12h.01M14 12h.01M17 12h.01M20 12h.01M7 15h10"/>',
  camera: '<path d="M8 6 9.5 4h5L16 6h4a1 1 0 0 1 1 1v12H3V7a1 1 0 0 1 1-1h4Z"/><circle cx="12" cy="12.5" r="3.7"/><path d="M17 9h1"/>'
};
let renderer, scene, camera, controls, model, animation, environmentTarget;
let focusedBeforePanel = null;
let hoveredId = null;
let pointerStart = null;
let renderFrame = 0;
let screenBounds = { width: 1, height: 1 };
let lastRender = 0;
let lastPick = 0;
let needsDraw = true;
let sceneVisible = true;
const idleBase = new THREE.Vector3();
const idleOffset = new THREE.Vector3();
const idleAxis = new THREE.Vector3(0, 1, 0);
let idleEnabled = false;
let idlePhase = 0;
let idleLastTime = 0;
const framing = { x: 0, y: 0 };
const projected = new THREE.Vector3();
const raycaster = new THREE.Raycaster();
const cursor = new THREE.Vector2();
const pickableMeshes = [];

if (config.poster) $('scene-poster').src = config.poster;
window.bureauExperience = {
  getState: () => ({ ...state, camera: camera ? camera.position.toArray() : null, target: controls ? controls.target.toArray() : null, hotspots: points.map((point) => point.id) }),
  focus: (id) => focusPoint(id),
  reset: () => resetScene()
};

points.forEach((point, index) => {
  const dot = document.createElement('button');
  dot.type = 'button';
  dot.className = 'hotspot';
  dot.id = `hotspot-${point.id}`;
  dot.dataset.point = point.id;
  dot.setAttribute('aria-label', `S’approcher : ${point.title}`);
  dot.setAttribute('aria-controls', 'project-panel');
  dot.setAttribute('aria-expanded', 'false');
  dot.setAttribute('aria-pressed', 'false');
  dot.disabled = true;
  dot.hidden = true;
  const label = document.createElement('span');
  label.className = 'hotspot-label';
  label.textContent = point.title;
  dot.appendChild(label);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'object-button';
  button.id = `object-${point.id}`;
  button.dataset.point = point.id;
  button.disabled = true;
  button.setAttribute('aria-controls', 'project-panel');
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-pressed', 'false');
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${iconPaths[point.id] || '<circle cx="12" cy="12" r="7"/>'}</svg>`;
  const title = document.createElement('span');
  title.textContent = point.title;
  button.appendChild(title);
  [dot, button].forEach((element) => {
    element.addEventListener('click', () => focusPoint(point.id, element));
    element.addEventListener('pointerenter', () => setHovered(point.id));
    element.addEventListener('pointerleave', () => setHovered(null));
    element.addEventListener('focus', () => setHovered(point.id));
    element.addEventListener('blur', () => setHovered(null));
  });
  hotspotLayer.appendChild(dot);
  objectButtons.appendChild(button);
  hotspotElements.set(point.id, dot);
  navElements.set(point.id, button);
});

$('overview-button').addEventListener('click', () => resetScene());
$('close-panel').addEventListener('click', () => resetScene());
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && (state.selected || state.panelOpen || state.animating)) {
    event.preventDefault();
    resetScene();
  }
});
reducedMotion.addEventListener('change', () => {
  state.reducedMotion = reducedMotion.matches;
  if (reducedMotion.matches) stopIdleMotion();
  if (animation && reducedMotion.matches) finishCameraAnimation();
});

function stopIdleMotion() {
  idleEnabled = false;
}

function startIdleMotion() {
  if (reducedMotion.matches || config.idleMotion?.enabled === false) return;
  idleBase.copy(camera.position).sub(controls.target);
  idlePhase = 0;
  idleLastTime = performance.now();
  idleEnabled = true;
}

function updateIdleMotion(now) {
  const elapsed = Math.min(Math.max((now - idleLastTime) / 1000, 0), .1);
  idleLastTime = now;
  if (!idleEnabled || !state.ready || state.selected || pointerStart || reducedMotion.matches) return false;
  const period = Math.max(20, Number(config.idleMotion?.periodSeconds || 40));
  const amplitude = THREE.MathUtils.degToRad(Math.min(4, Math.max(0, Number(config.idleMotion?.angleDegrees ?? 2))));
  idlePhase = (idlePhase + elapsed * Math.PI * 2 / period) % (Math.PI * 2);
  idleOffset.copy(idleBase).applyAxisAngle(idleAxis, Math.sin(idlePhase) * amplitude);
  camera.position.copy(controls.target).add(idleOffset);
  camera.lookAt(controls.target);
  return true;
}

root.addEventListener('pointerdown', stopIdleMotion, { capture: true });

function setProgress(value, message) {
  progress.value = Math.max(Number(progress.value), Math.min(100, value));
  if (message) $('loading-message').textContent = message;
}

function fail(error) {
  state.error = String(error && error.message ? error.message : error);
  root.classList.add('has-error');
  root.classList.remove('is-ready');
  $('loading-card').hidden = false;
  $('loading-title').textContent = 'La vue 3D est indisponible';
  $('loading-message').textContent = 'La vue d’ensemble reste disponible. Essayez de recharger cette page dans un navigateur avec WebGL activé.';
  $('scene-status').textContent = 'Le modèle 3D n’a pas pu être chargé. La vue d’ensemble est affichée.';
  console.error('Bureau 3D :', error);
}

function safeLink(value) {
  try {
    if (typeof value !== 'string' || !value.trim()) return null;
    const url = new URL(value, window.location.href);
    if (!['https:', 'http:', 'mailto:', 'file:'].includes(url.protocol)) return null;
    if (url.protocol === 'file:' && window.location.protocol !== 'file:') return null;
    return url;
  } catch { return null; }
}

function fillPanel(point) {
  const content = point.content || {};
  const title = typeof content.title === 'string' ? content.title.trim() : '';
  const description = typeof content.description === 'string' ? content.description.trim() : '';
  $('panel-object').textContent = point.title;
  $('panel-number').textContent = String(points.indexOf(point) + 1).padStart(2, '0');
  $('panel-title').textContent = title || 'Votre projet ici';
  $('panel-description').textContent = description || 'Ajoutez votre présentation.';
  $('panel-links').replaceChildren();
  (Array.isArray(content.links) ? content.links : []).forEach((link) => {
    const url = safeLink(link.url);
    if (!url) return;
    const element = document.createElement('a');
    element.href = url.href;
    element.textContent = String(link.label || 'Découvrir le projet');
    if (embedded) element.target = '_top';
    if (url.origin !== window.location.origin && url.protocol !== 'mailto:' && url.protocol !== 'file:') {
      element.target = '_blank';
      element.rel = 'noopener noreferrer';
    }
    $('panel-links').appendChild(element);
  });
  $('empty-note').hidden = Boolean(title || description || $('panel-links').childElementCount);
}

function updateSelection() {
  root.classList.toggle('has-selection', Boolean(state.selected));
  points.forEach((point) => {
    const selected = point.id === state.selected;
    [hotspotElements.get(point.id), navElements.get(point.id)].forEach((element) => {
      element.setAttribute('aria-pressed', String(selected));
      element.setAttribute('aria-expanded', String(selected && state.panelOpen));
    });
  });
}

function closePanel() {
  panel.hidden = true;
  state.panelOpen = false;
  updateSelection();
}

function openPanel(point) {
  if (state.selected !== point.id) return;
  fillPanel(point);
  panel.hidden = false;
  state.panelOpen = true;
  updateSelection();
  $('panel-title').focus({ preventScroll: true });
  $('scene-status').textContent = `${point.title}. Présentation ouverte.`;
}

function focusPoint(id, trigger) {
  if (!state.ready || !pointMap.has(id)) return false;
  const point = pointMap.get(id);
  if (state.selected === id && state.panelOpen) {
    $('panel-title').focus({ preventScroll: true });
    return true;
  }
  focusedBeforePanel = trigger || navElements.get(id);
  closePanel();
  state.selected = id;
  updateSelection();
  setHovered(null);
  $('scene-status').textContent = `Déplacement vers ${point.title.toLocaleLowerCase('fr')}.`;
  animateCamera(point.camera || {}, () => openPanel(point));
  return true;
}

function resetScene() {
  if (!state.ready) return false;
  const targetFocus = focusedBeforePanel;
  closePanel();
  state.selected = null;
  updateSelection();
  setHovered(null);
  animateCamera(config.initialCamera || {}, () => {
    controls.enabled = true;
    startIdleMotion();
    if (targetFocus && targetFocus.isConnected) targetFocus.focus({ preventScroll: true });
    $('scene-status').textContent = 'Vue d’ensemble du bureau.';
  });
  return true;
}

function animateCamera(view, onComplete) {
  stopIdleMotion();
  controls.enabled = false;
  const position = Array.isArray(view.position) ? new THREE.Vector3(...view.position) : camera.position.clone();
  const target = Array.isArray(view.target) ? new THREE.Vector3(...view.target) : controls.target.clone();
  animation = {
    start: performance.now(),
    duration: reducedMotion.matches ? 0 : 1350,
    startPosition: camera.position.clone(),
    startTarget: controls.target.clone(),
    endPosition: position,
    endTarget: target,
    startFov: camera.fov,
    endFov: responsiveFov(view.fov || config.initialCamera?.fov || 45),
    startFraming: { ...framing },
    endFraming: desiredFraming(),
    onComplete
  };
  state.animating = true;
  if (animation.duration === 0) finishCameraAnimation();
}

function finishCameraAnimation() {
  if (!animation) return;
  const completed = animation;
  animation = null;
  camera.position.copy(completed.endPosition);
  controls.target.copy(completed.endTarget);
  camera.fov = completed.endFov;
  Object.assign(framing, completed.endFraming);
  applyFraming();
  camera.updateProjectionMatrix();
  camera.lookAt(controls.target);
  needsDraw = true;
  state.animating = false;
  completed.onComplete?.();
}

function setHovered(id) {
  hoveredId = id;
  canvas.style.cursor = id ? 'pointer' : 'grab';
  points.forEach((point) => {
    const hovered = point.id === id;
    hotspotElements.get(point.id).classList.toggle('is-hovered', hovered);
    navElements.get(point.id).classList.toggle('is-hovered', hovered);
  });
}

function findPointId(object) {
  for (let item = object; item; item = item.parent) {
    const id = item.userData?.poi_id || item.userData?.poiId;
    if (pointMap.has(id)) return id;
  }
  return null;
}

function pickPoint(event) {
  if (!state.ready || state.animating) return null;
  const bounds = canvas.getBoundingClientRect();
  cursor.set((event.clientX - bounds.left) / bounds.width * 2 - 1, -(event.clientY - bounds.top) / bounds.height * 2 + 1);
  raycaster.setFromCamera(cursor, camera);
  const intersections = raycaster.intersectObjects(pickableMeshes, false);
  return intersections.length ? findPointId(intersections[0].object) : null;
}

canvas.addEventListener('pointermove', (event) => {
  if (pointerStart && Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 5) pointerStart.dragged = true;
  if (!pointerStart && event.pointerType !== 'touch' && performance.now() - lastPick > 45) {
    lastPick = performance.now();
    setHovered(pickPoint(event));
  }
});
canvas.addEventListener('pointerleave', () => setHovered(null));
canvas.addEventListener('pointerdown', (event) => { pointerStart = { x: event.clientX, y: event.clientY, dragged: false }; });
canvas.addEventListener('pointerup', (event) => {
  const click = pointerStart && !pointerStart.dragged;
  pointerStart = null;
  if (!click) return;
  const id = pickPoint(event);
  if (id) focusPoint(id, navElements.get(id));
});
canvas.addEventListener('pointercancel', () => { pointerStart = null; });

function updateHotspots() {
  for (const point of points) {
    const element = hotspotElements.get(point.id);
    projected.copy(anchors.get(point.id)).project(camera);
    const visible = projected.z >= -1 && projected.z <= 1 && Math.abs(projected.x) < .94 && Math.abs(projected.y) < .92;
    element.hidden = !visible;
    if (visible) element.style.transform = `translate(${(projected.x * .5 + .5) * screenBounds.width}px, ${(-projected.y * .5 + .5) * screenBounds.height}px)`;
  }
}

function resize() {
  if (!renderer) return;
  const bounds = root.getBoundingClientRect();
  screenBounds = { width: bounds.width, height: bounds.height };
  renderer.setSize(bounds.width, bounds.height, false);
  camera.aspect = bounds.width / bounds.height;
  const view = state.selected ? pointMap.get(state.selected)?.camera : config.initialCamera;
  if (!state.animating) camera.fov = responsiveFov(view?.fov || 45);
  else {
    animation.endFov = responsiveFov(view?.fov || 45);
    animation.endFraming = desiredFraming();
  }
  if (state.selected && !state.animating) Object.assign(framing, desiredFraming());
  applyFraming();
  camera.updateProjectionMatrix();
  needsDraw = true;
}

function responsiveFov(value) {
  const aspect = screenBounds.width / screenBounds.height;
  const vertical = THREE.MathUtils.degToRad(Number(value));
  const referenceAspect = Number(pointMap.get(state.selected)?.camera?.fitAspect || .8);
  return THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(vertical / 2) * Math.max(1, referenceAspect / aspect)));
}

function desiredFraming() {
  if (!state.selected) return { x: 0, y: 0 };
  if (screenBounds.width <= 760) return { x: 0, y: .22 };
  return { x: Math.min(195 / screenBounds.width, .22), y: 0 };
}

function applyFraming() {
  camera.setViewOffset(screenBounds.width, screenBounds.height, framing.x * screenBounds.width, framing.y * screenBounds.height, screenBounds.width, screenBounds.height);
}

function render(now) {
  renderFrame = requestAnimationFrame(render);
  if (document.hidden || !sceneVisible) { idleLastTime = now; return; }
  // Cap drawing at 45 fps on high refresh screens to keep the visit comfortable.
  if (now - lastRender < 1000 / 45) return;
  lastRender = now;
  let draw = needsDraw;
  if (animation) {
    draw = true;
    const t = Math.min((now - animation.start) / Math.max(animation.duration, 1), 1);
    const eased = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    camera.position.lerpVectors(animation.startPosition, animation.endPosition, eased);
    controls.target.lerpVectors(animation.startTarget, animation.endTarget, eased);
    camera.fov = THREE.MathUtils.lerp(animation.startFov, animation.endFov, eased);
    framing.x = THREE.MathUtils.lerp(animation.startFraming.x, animation.endFraming.x, eased);
    framing.y = THREE.MathUtils.lerp(animation.startFraming.y, animation.endFraming.y, eased);
    applyFraming();
    camera.updateProjectionMatrix();
    camera.lookAt(controls.target);
    if (t === 1) finishCameraAnimation();
  } else if (controls.enabled) {
    draw = controls.update() || draw;
    draw = updateIdleMotion(now) || draw;
  }
  if (!draw) return;
  needsDraw = false;
  camera.updateMatrixWorld();
  updateHotspots();
  renderer.render(scene, camera);
}

function loadEmbedded() {
  return new Promise((resolve, reject) => {
    if (window.BUREAU_MODEL_BASE64) { resolve(window.BUREAU_MODEL_BASE64); return; }
    const script = document.createElement('script');
    script.src = config.embeddedDataScript || 'scene-data.js';
    script.onload = () => window.BUREAU_MODEL_BASE64 ? resolve(window.BUREAU_MODEL_BASE64) : reject(new Error('Le modèle local est vide.'));
    script.onerror = () => reject(new Error('Le modèle local est introuvable.'));
    document.head.appendChild(script);
  });
}

function decodeBase64(value) {
  const base64 = (Array.isArray(value) ? value.join('') : String(value)).replace(/^data:[^,]*,/, '');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

async function loadModel() {
  const loader = new GLTFLoader();
  let buffer;
  if (window.location.protocol !== 'file:') {
    try {
      const response = await fetch(config.modelUrl || 'scene.glb');
      if (!response.ok) throw new Error(`Modèle inaccessible (${response.status}).`);
      const size = Number(response.headers.get('content-length'));
      if (response.body?.getReader) {
        const reader = response.body.getReader();
        const chunks = [];
        let loaded = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          loaded += value.byteLength;
          setProgress(size ? 10 + loaded / size * 65 : 25, 'Chargement du bureau…');
        }
        const bytes = new Uint8Array(loaded);
        let offset = 0;
        chunks.forEach((chunk) => { bytes.set(chunk, offset); offset += chunk.byteLength; });
        buffer = bytes.buffer;
      } else buffer = await response.arrayBuffer();
      state.modelSource = 'glb';
    } catch (error) {
      console.info('Chargement du modèle intégré au dossier.', error.message);
    }
  }
  if (!buffer) {
    setProgress(15, 'Chargement du bureau…');
    const encoded = await loadEmbedded();
    setProgress(58, 'Préparation des matières…');
    // Yield before decoding so the loading indicator is painted on local opening.
    await new Promise((resolve) => requestAnimationFrame(resolve));
    buffer = decodeBase64(encoded);
    state.modelSource = 'embedded';
  }
  setProgress(78, 'Mise en place de la lumière…');
  const baseUrl = new URL('./', window.location.href).href;
  const gltf = await new Promise((resolve, reject) => loader.parse(buffer, baseUrl, resolve, reject));
  return gltf.scene;
}

async function initialize() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = config.bakedLighting ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = Number(config.exposure || 1.05);
    renderer.shadowMap.enabled = !config.bakedLighting;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    scene = new THREE.Scene();
    scene.background = new THREE.Color(config.background || '#29231e');
    const view = config.initialCamera || {};
    camera = new THREE.PerspectiveCamera(view.fov || 45, 1, .015, 80);
    camera.position.fromArray(view.position || [.2, 2, 3.75]);
    controls = new OrbitControls(camera, canvas);
    controls.addEventListener('start', stopIdleMotion);
    controls.target.fromArray(view.target || [.02, 1.51, -.09]);
    controls.enableDamping = true;
    controls.dampingFactor = .065;
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.minDistance = 1.7;
    controls.maxDistance = 6.3;
    controls.minPolarAngle = .35;
    controls.maxPolarAngle = Math.PI * .51;
    const initialAzimuth = Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
    controls.minAzimuthAngle = initialAzimuth - .95;
    controls.maxAzimuthAngle = initialAzimuth + .95;
    controls.enabled = false;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const environmentRoom = new RoomEnvironment();
    environmentTarget = pmrem.fromScene(environmentRoom, .04);
    scene.environment = environmentTarget.texture;
    scene.environmentIntensity = Number(config.environmentIntensity ?? .32);
    environmentRoom.dispose();
    pmrem.dispose();
    scene.add(new THREE.HemisphereLight(0xd4d8e3, 0x745137, Number(config.ambientIntensity ?? 1.1)));
    const key = new THREE.DirectionalLight(0xffe7c8, Number(config.keyIntensity ?? 2.0));
    key.position.set(-3, 5, -4);
    key.castShadow = !config.bakedLighting;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -3; key.shadow.camera.right = 3;
    key.shadow.camera.top = 4; key.shadow.camera.bottom = -2;
    key.shadow.normalBias = .012;
    key.shadow.bias = -.00008;
    key.shadow.camera.near = .1;
    key.shadow.camera.far = 15;
    scene.add(key);
    const warm = new THREE.PointLight(0xff852c, Number(config.warmIntensity ?? 9), 4, 2);
    warm.position.set(0, 1.05, .38);
    scene.add(warm);
    const shelfWarm = new THREE.PointLight(0xffb052, Number(config.shelfIntensity ?? 5), 2.2, 2);
    shelfWarm.position.set(.1, 2.13, .2);
    scene.add(shelfWarm);
    resize();
    new ResizeObserver(resize).observe(root);
    new IntersectionObserver(([entry]) => {
      sceneVisible = entry.isIntersecting;
      if (sceneVisible) needsDraw = true;
    }).observe(root);
    canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); fail(new Error('La session graphique a été interrompue.')); });
    setProgress(8, 'Chargement du bureau…');
    renderFrame = requestAnimationFrame(render);
    model = await loadModel();
    model.traverse((object) => {
      if (!object.isMesh) return;
      object.castShadow = !config.bakedLighting;
      object.receiveShadow = !config.bakedLighting;
      pickableMeshes.push(object);
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => {
        if (material.map) material.map.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
      });
    });
    scene.add(model);
    renderer.shadowMap.needsUpdate = true;
    state.modelLoaded = true;
    state.ready = true;
    // Set camera exactly before the first visible frame; controls stay paused until reset.
    camera.lookAt(controls.target);
    camera.updateMatrixWorld();
    updateHotspots();
    renderer.render(scene, camera);
    setProgress(100, 'Le bureau est prêt.');
    root.classList.add('is-ready');
    $('loading-card').hidden = true;
    $('overview-button').disabled = false;
    hotspotElements.forEach((element) => { element.disabled = false; });
    navElements.forEach((element) => { element.disabled = false; });
    $('scene-status').textContent = 'Le bureau 3D est prêt. Choisissez un objet pour explorer.';
    controls.enabled = true;
    startIdleMotion();
  } catch (error) { fail(error); }
}

window.addEventListener('pagehide', () => { cancelAnimationFrame(renderFrame); renderFrame = 0; });
window.addEventListener('pageshow', () => { if (renderer && !renderFrame) renderFrame = requestAnimationFrame(render); });
initialize();
