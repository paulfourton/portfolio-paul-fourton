# Personnage de Paul — parcours au défilement

Version locale pour l’accueil et la page Créations. Aucune publication n’est effectuée par ce module.

## Dessin et mouvement

- `../images/mascot/paul-rig.svg` : dessin vectoriel articulé, extérieur transparent, logo tracé depuis le fichier fourni. Bonnet et mèches conservés.
- `../images/mascot/paul-poses.svg` : première planche de 16 poses, conservée comme référence ; elle n'est pas chargée par la page normale.
- `motion.mjs` : point d'entrée du modèle de mouvement.
- `natural-motion.mjs` : membres à longueur constante, résolution des appuis des pieds et des mains, trajectoire parabolique et pivot du salto autour du centre du corps.
- `organic-motion.mjs` : suivi amorti commun de la progression et brève récupération des épaules et de la tête, avec appuis recalculés.
- `motion-lines.mjs` : trois traits directionnels, arcs de rotation et petites marques de réception, effacés au repos et en réduction des animations.
- `actor.mjs` : corps et membres coordonnés ; court retard secondaire de la tête et du tissu.
- `garments.mjs` : déformation locale des manches, du bas du t-shirt et du pantalon, avec clignement des yeux.
- `parkour.mjs` : lien au défilement et à la mise en page, mouvement secondaire amorti et arrêt au repos.
- `parkour.css` : couche indépendante sans interception des clics ni espace ajouté dans la page.
- `preview.html` : studio de vérification locale, formats et comparaison de performance. Aucun de ses contrôles n'est ajouté aux pages publiques normales.
- `mouvements.html` : démonstration agrandie des six variantes en SVG natif, avec pause, reprise et curseur. Elle charge les mêmes modules regroupés et le même dessin ; la page normale ne la charge pas.

Le dessin mesure 94 px de haut sur ordinateur et 68 px dans les formats compacts. Sur l’accueil, le parcours part du cadre du hero et rejoint la présentation vidéo, la galerie rouge, la retouche et le pied de page. Sur Créations, il suit le ruban ou la liste, puis le slider quadrillé des projets détaillés. Les appuis de sections masquées ou trop proches sont écartés.

La progression suit le défilement avec un amortissement commun qui conserve une vitesse continue entre les événements de molette. Son calcul analytique reste identique à 30, 60 ou 120 mises à jour par seconde. Elle fonctionne aussi en sens inverse et après un saut de page. Le navigateur garde son défilement natif. Le salto accompagne le dernier franchissement.

La quatrième version varie les six franchissements : descente avec jambes décalées, saut ouvert, saut regroupé, prise des mains, balancement puis lâcher, salto. Chaque variante a ses poses d'élan, de vol et de récupération. Le choix reste stable pour un même segment, y compris en remontant la page. Une variante supplémentaire de descente souple est disponible dans le modèle.

La cinquième version ajoute une garde avec un genou replié et la jambe opposée étendue, un repli compact, une plongée diagonale et une ouverture avant réception. Le départ utilise environ 26 px de défilement et la réception arrive au plus 44 px avant l’appui suivant. Le temps physique du vol est remappé sur la distance de défilement : la trajectoire reste parabolique, mais le personnage ne disparaît plus par le haut lors des grands écarts entre blocs. Les appuis debout sont cadrés à 70 % de la hauteur, les prises des mains à 50 %.

Le suivi continue de converger si une image passe momentanément hors écran. Un grand pas de molette se cale directement sur la position demandée. Les traits suivent le sens de déplacement, y compris à rebours ; ils partagent la boucle du personnage, sans minuterie ni calcul permanent supplémentaire. Les modules de cette version utilisent un suffixe de ressource pour éviter un mélange avec des fichiers V4 en cache.

La sixième version ajoute des rotations aux chutes qui offrent assez de place : un tour avant ou arrière à partir de 560 px de dénivelé et 400 px de défilement entre appuis. Le sens alterne selon le segment. Les écarts d’au moins 1 200 px et 900 px de défilement peuvent enchaîner un tour dans chaque sens. Les petits rebonds restent libres de rotation. Les bras et genoux se regroupent au milieu du tour, puis retrouvent les poses d’ouverture. L’accélération et la décélération angulaires sont continues. Les arcs suivent le sens réel du tour.

Les angles complets sont conservés pendant le vol. Au contact, les coordonnées partagées de repos peuvent reprendre leur valeur canonique ; le suivi d’orientation évite tout tour inverse ou retour visuel. La trajectoire et les appuis restent indépendants du regroupement.

Les coefficients de transition et les supports sont calculés une fois par segment, puis réutilisés pendant le défilement. Après l'arrêt, une discrète récupération des épaules et de la tête dure 1,45 seconde ; elle garde les appuis fermes et ne s'applique pas aux poses en vol ou au transfert d'un contact. Elle s'arrête ensuite complètement. Le tissu suit désormais la vitesse amortie du personnage, avec des sous-pas pour stabiliser sa réaction quand une image est retardée.

La troisième version corrige l'effet de pantin : les deux genoux plient dans le même sens, les semelles restent à plat pendant la flexion et les paumes restent sur la bordure pendant la poussée et la suspension. Le balancement suspendu est court et garde les deux prises. Les membres suivent une seule chronologie, sans retard séparé des jambes qui ferait glisser les pieds. En vol, le centre du corps suit une parabole, sans attirer progressivement les pieds vers la réception. Le regroupement précède le salto et l'ouverture prépare l'atterrissage.

Les vêtements réagissent faiblement au mouvement et à l'impact ; leur ondulation artificielle permanente a été retirée. Les proportions du corps restent constantes et le logo garde son tracé. Le tissu demeure une approximation graphique, sans simulation physique lourde. L’aperçu agrandi `../../apercus/personnage-mouvements-v6.html` permet de figer les poses et leurs traits pour les inspecter. Il n’est pas chargé par la page normale. Les aperçus antérieurs restent conservés.

## Adaptations

- À 820 px de large ou moins : parcours animé compact de 68 px.
- Réduction des animations demandée par le système : pose statique et aucun trait de mouvement.
- Menus/modales ouverts et document masqué : dessin suspendu et calcul arrêté.
- Quand les petits mouvements se stabilisent : aucune boucle d'animation permanente.
- Le bouton discret du pied de page permet de masquer le personnage ; ce choix reste local au navigateur.
- Si l'asset ne peut pas être chargé, le portfolio fonctionne sans la décoration.

## Vérification

Depuis le dossier du portfolio :

```text
python -m http.server 8766 --bind 127.0.0.1 --directory site-github
```

Ouvrir `http://127.0.0.1:8766/mascot/preview.html`. Les modules JavaScript nécessitent un serveur HTTP ; ouvrir directement la page d'accueil en `file://` ne constitue pas un test valide.

Le studio permet de vérifier chaque appui, les formats 1280/820/390/320 px et deux traces identiques de 120 images avec puis sans personnage. La préférence et la position de départ sont restaurées. Le test est à lancer dans un onglet visible. Un onglet suspendu ou masqué ne fournit pas de mesure de cadence exploitable.

Les diagnostics `?mascot-debug=1` sont facultatifs. Le temps de calcul affiché mesure uniquement le code du personnage, pas le rendu complet du navigateur ni celui des vidéos. Aucune promesse universelle de 60 images/s ne découle de cette mesure.

Tests de trajectoire :

```text
node --test tools/tests/parkour.test.mjs tools/tests/mascot-expression.test.mjs tools/tests/mascot-natural.test.mjs tools/tests/mascot-variants.test.mjs tools/tests/mascot-organic.test.mjs tools/tests/mascot-ninja.test.mjs tools/tests/mascot-visibility.test.mjs tools/tests/mascot-flips.test.mjs
```

Les originaux sont conservés dans l'archive privée, en dehors du site. Aucun chemin de réception ou registre privé n'est embarqué dans ces fichiers publics.
