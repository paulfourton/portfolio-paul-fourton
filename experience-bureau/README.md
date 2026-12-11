# Bureau végétal interactif

Cette page affiche le véritable modèle 3D exporté depuis Blender. Les déplacements des points d’intérêt sont des déplacements de caméra dans la scène.

## Ouvrir

Ouvrir `index.html` directement dans un navigateur, ou suivre le lien depuis la page du projet. La version locale utilise `scene-data.js` pour charger le modèle sans serveur. En ligne, elle privilégie `scene.glb`. Tout reste dans ce dossier, sans service externe.

La page du projet peut intégrer la visite avec `?embed=1`. Dans ce mode, le lien de retour au projet est masqué pour éviter une navigation en boucle à l’intérieur de la visite.

## Remplir les présentations

Ouvrir `scene-config.js`. Chacun des quatre objets possède une section `content` :

```js
content: {
  title: 'Le titre de votre projet',
  description: 'Votre présentation.\nUne deuxième ligne si nécessaire.',
  links: [
    { label: 'Découvrir le projet', url: '../projets/votre-projet.html' }
  ]
}
```

Remplacer les textes, conserver les guillemets et les virgules, puis enregistrer et recharger la page. Laisser `title`, `description` et `links` vides conserve les emplacements à compléter. Aucun projet ni aucune explication n’a été inventé. Les textes sont traités comme du texte brut, jamais comme du HTML. Les liens locaux, HTTPS et adresses e-mail sont acceptés ; les liens exécutables sont refusés.

Ce fichier fait partie du site public : ne pas y mettre de notes privées, d’adresse de réception ou de données personnelles destinées à l’archive.

## Ajuster les cadrages

Les coordonnées sont celles du modèle glTF, avec Y vertical. `initialCamera` définit la vue d’ensemble ; chaque objet contient un point `anchor` et une caméra avec `position` et `target`. Modifier ces nombres après un nouvel export si nécessaire. Les identifiants attendus sont `controller`, `monitor`, `keyboard` et `camera`. Les objets Blender peuvent recevoir une propriété personnalisée `poi_id` de même valeur pour permettre aussi de cliquer directement sur leur géométrie.

## Fichiers

- `scene.glb` : modèle 3D public.
- `scene-data.js` : copie du modèle encodée pour l’ouverture locale avec `file://`.
- `poster.jpg` : aperçu affiché pendant le chargement et si WebGL est indisponible.
- `experience.css` : présentation responsive.
- `src/experience.js` : code source de l’interaction.
- `experience.bundle.js` : version navigateur contenant Three.js et ses outils nécessaires. Aucune bibliothèque n’est chargée depuis un CDN.

Les boutons de sélection fonctionnent au clavier et sur mobile. Échap, le bouton de fermeture et « Vue d’ensemble » rétablissent la caméra. La préférence de réduction des animations du système est respectée.

## Contrôle de fonctionnement

`window.bureauExperience.getState()` retourne l’état courant, `focus('controller')` sélectionne un point et `reset()` revient à l’ensemble. Cette interface facilite les vérifications ; les réglages publics restent dans `scene-config.js`.

La préparation de ces fichiers ne publie pas le portfolio.

## Mouvement de la vue d’ensemble

Sans interaction, la caméra oscille doucement de deux degrés de chaque côté sur un cycle de 40 secondes. Le mouvement s’arrête à la première interaction, au zoom ou au choix d’un objet. « Vue d’ensemble » le relance après le retour de la caméra. Il est suspendu lorsque la scène est hors champ ou l’onglet masqué, et désactivé lorsque la réduction des animations est demandée par le système. Les valeurs se règlent dans `idleMotion` de `scene-config.js`.
