/* Contenus publics uniquement. Ce fichier peut être édité sans modifier la scène 3D. */
window.BUREAU_CONFIG = {
  modelUrl: 'scene.glb',
  embeddedDataScript: 'scene-data.js',
  poster: 'poster.jpg',
  bakedLighting: true,
  idleMotion: { enabled: true, angleDegrees: 2, periodSeconds: 40 },
  initialCamera: { position: [0.2, 2, 3.385], target: [0.02, 1.51, -0.455], fov: 45 },
  hotspots: [
    { id: 'controller', title: 'Manette', anchor: [-0.88, 0.83, 0.295], camera: { position: [-0.88, 1.22, 0.885], target: [-0.88, 0.82, 0.295], fov: 34 }, content: {"title": "La manette", "description": "La manette est reconstruite en géométrie 3D à partir des références fournies. Ce point d’intérêt permet d’approcher sa forme et ses détails dans la scène.", "links": []} },
    { id: 'monitor', title: 'Écran', anchor: [-0.10, 1.30, -0.3675], camera: { position: [-0.12, 1.53, 0.9725], target: [-0.10, 1.29, -0.3575], fov: 38, fitAspect: 1.02 }, content: {"title": "L’écran et la visite", "description": "La visite utilise un véritable modèle 3D et un éclairage précalculé pour conserver l’ambiance du bureau dans le navigateur. Quatre points d’intérêt déplacent la caméra vers les objets.", "links": []} },
    { id: 'keyboard', title: 'Clavier', anchor: [-0.11, 0.83, -0.145], camera: { position: [-0.10, 1.16, 0.685], target: [-0.11, 0.815, -0.145], fov: 34, fitAspect: 1.28 }, content: {"title": "Le plan de travail", "description": "Le clavier mécanique compact est accompagné d’une souris sans fil, d’un tapis de découpe quadrillé, de feuilles et d’un stylo-plume noir et doré. Les objets sont disposés pour limiter les chevauchements.", "links": []} },
    { id: 'camera', title: 'Appareil photo', anchor: [0.42, 1.3522, -0.305], camera: { position: [0.35, 1.5422, 0.295], target: [0.42, 1.3322, -0.365], fov: 32 }, content: {"title": "L’appareil photo", "description": "Le boîtier et son objectif sont reconstruits en 3D à partir de la référence fournie. Les parties invisibles sur les photographies restent estimées.", "links": []} }
  ]
};
