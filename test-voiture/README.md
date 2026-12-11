# Vivant — essai automobile

## Version fluide — révision 15

La version courante privilégie l’équilibre entre netteté et fluidité. Les matériaux, le modèle automobile détaillé, la croissance progressive et la couverture verte complète sont conservés.

- Résolution native plafonnée à 1,5 et à environ 1,6 million de pixels ; réduction supplémentaire automatique si la cadence reste insuffisante. Aucun suréchantillonnage forcé à 2×.
- Le rendu s’arrête dès que la scène est immobile. Une interaction, une croissance en cours, un zoom ou un changement de taille le réveille ; l’inertie de caméra continue jusqu’à stabilisation. Le compteur affiche « au repos » lorsque l’image ne change pas.
- Environ 53 % de triangles de feuillage en moins : 1 084 670 au lieu de 2 299 844 dans la configuration de référence. La couverture reste dense grâce à des feuilles légèrement plus larges et au tapis de mousse continu.
- Ciel WebP 4096 × 2048 de 2 168 762 octets, issu du panorama NASA 8K conservé, au lieu du JPEG 8K de 14 949 335 octets. Texture chargée en mémoire environ quatre fois moins volumineuse.
- Réfraction à demi-résolution, masque de croissance 80³ ou 96³, bruit de mousse précalculé dans une petite texture 3D et calcul de la brosse seulement lorsque le curseur se déplace. La pousse continue ensuite sans maintenir la souris immobile.

Le réglage adaptatif vise une manipulation fluide sans imposer une cadence garantie à tous les appareils. Les valeurs ci-dessous consacrées à la révision haute définition documentent la version 14 précédente.

Prototype local du 28 octobre 2026 : une voiture de sport existante et gratuite, recouverte progressivement de végétation au passage du curseur.

## Utiliser

Ouvrir http://127.0.0.1:8768/test-voiture/ pendant que le serveur local sert site-github/.

Survoler la carrosserie pour faire pousser les plantes. Glisser pour tourner autour de la voiture ; molette pour zoomer. **Voir pousser** remet la scène à zéro et lance un parcours automatique sur le capot, le toit et les côtés. **Tout couvrir** déclenche la couverture complète des surfaces accessibles. **Recommencer** retrouve le modèle initial. Le lien en haut permet de revenir à l’essai sur cube.

## Modèle gratuit téléchargé

**Car Concept — Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH, CC BY 4.0.**

- Source officielle : https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept
- Licence : https://creativecommons.org/licenses/by/4.0/
- Original téléchargé : assets/CarConcept.glb, 11 778 688 octets.
- SHA-256 : c272098089d78c5cd9fd9f24ff50ee8acf8d932c55f2d55fc10adb6c8998966b.
- Crédits, modifications de présentation et notices : assets/CREDITS.txt, assets/LICENSE-CarConcept.md et assets/Khronos-trademark.txt.

Le fichier GLB est conservé sans modification. Ce modèle externe n’est pas une création de l’utilisateur. Le projet source Khronos documente son origine dans Free Concept Car 004 de Unity Fan, CC0. Les logos restent sous leur notice distincte.

## Présentation

### Révision haute définition — version 14 précédente

Panorama NASA 8192 × 4096 provenant du véritable EXR 8K, sans agrandissement du fichier 2K. La source 8K est conservée séparément. Rendu à deux pixels par pixel CSS au minimum, plafonné à 2,5 ; anti-crénelage matériel, textures anisotropes et réfraction du vitrage à pleine résolution. Peinture métallisée rouge sombre, vernis plus précis, verre et sellerie retravaillés, éclairage moins surexposé. Le modèle Car Concept et sa géométrie restent ceux de la ressource externe téléchargée.

Croissance calculée en temps écoulé, masque volumétrique plus fin (96³ ou 112³), interpolation continue et activation des petites plantes avant leur apparition visible. La couverture totale progresse de l’avant vers l’arrière sur environ 7,5 secondes d’animation active. Les tiges et les feuilles grandissent de façon distincte ; le tapis vert s’installe par transparence progressive, sans frontière opaque instantanée. La démonstration utilise des pas fixes de 1/30 s pour éviter de sauter des zones selon la cadence.

Les rayons de la souris sont testés contre les pièces d’origine et leurs volumes englobants, au lieu d’un seul gros maillage fusionné. Le ciel 8K est échantillonné directement par une seule surface plein écran, sans créer une seconde copie cubique de grande taille. Les plantes restent fixes une fois poussées et sont dessinées après le verre.

Vérification locale : environ 62 images/s relevées avec la couverture complète, dans une fenêtre d’environ 599 × 680 pixels CSS et un rendu 1198 × 1360. Cette observation ne garantit pas la même cadence sur tous les appareils ; la version privilégie ici la qualité demandée. Le fichier JPEG 8K fait environ 15 Mo et augmente le premier chargement.

Décor spatial : **Deep Star Maps 2020**, Ernie Wright / NASA Goddard Scientific Visualization Studio, données Gaia DR2 ESA/Gaia/DPAC. Source : https://svs.gsfc.nasa.gov/4851/ ; règles d’usage : https://www.nasa.gov/nasa-brand-center/images-and-media/. Les EXR 4K et 8K originaux sont conservés dans l’archive privée. Panorama à 360° qui suit la direction de la caméra, sans sol ni ombre de contact ; voiture en suspension, éclairage de présentation conservé avec teintes froides. Crédits dans assets/CREDITS-ESPACE.txt et dans la page. Le décor ne contient pas de simulation physique de l’espace ni de modèles de planètes.

Matériaux PBR, textures, vitrage transmissif, intérieur et vernis du modèle conservés. Éclairage de présentation froid et reflets locaux générés avec RoomEnvironment ; voiture en suspension sans sol ni ombre de contact. Taille et placement normalisés à l’exécution ; intensité du microrelief de la peinture réduite pour son affichage à cette échelle. Le cadrage suit les véritables points de la carrosserie et s’adapte à la largeur de la fenêtre.

La végétation originale du test précédent est distribuée sur un assemblage des surfaces extérieures, avec un tapis de mousse opaque et continu sous les feuilles. Le support inclut le vitrage, les joints, les essuie-glaces, les feux, les pneus et les jantes. Les éléments de cabine, le dessous du châssis et les pièces mécaniques restent exclus du support de pousse. Les points orientés vers le dessous sont écartés. En couverture totale, les surfaces extérieures sont vertes ; les rares coutures qui laissent apercevoir de la peinture ou de la sellerie rouge reçoivent également une teinte verte. Recommencer retrouve l’affichage initial.

## Révision — couverture dense et rendu stable

Les feuilles sont plus larges, plus rapprochées et légèrement plus basses. Leur oscillation est désactivée : seuls la croissance et les déplacements de caméra demandés par l’utilisateur les font changer d’aspect. La couche de mousse est décalée de 3,5 mm par rapport aux panneaux pour éviter les conflits de profondeur.

Le tapis et les feuilles sont opaques, écrivent dans le tampon de profondeur et sont dessinés après le vitrage transmissif. Ils ne sont donc pas capturés dans son image de réfraction à demi-résolution, ce qui évite les petites images dédoublées et instables des feuilles et fleurs sur le pare-brise. Le rendu des feuilles utilise une seule passe ; aucun scintillement aléatoire ni animation continue n’est appliqué.

## Fluidité

Rotation simplifiée : clic gauche ou droit maintenu puis glisser pour tourner, molette pour zoomer. Rotation 35 % plus sensible et inertie plus courte. Le curseur prend la forme d’une main ; la végétation est suspendue pendant la manipulation et l’inertie, et reprend au prochain déplacement de souris. La capture du pointeur permet de poursuivre un glisser en dehors du modèle.

Plantes regroupées dans trois InstancedMesh ; quantité plafonnée. Seules les instances des zones touchées entrent dans le rendu. La couverture totale utilise un paramètre graphique commun plutôt qu’une modification de chaque cellule du masque. Les ombres sont désactivées dans le décor spatial. Le panorama n’ajoute pas de géométrie détaillée ni de particules animées. La version fluide utilise la réfraction à demi-résolution et le budget de pixels décrit plus haut.

Le compteur mesure la boucle d’affichage locale, pas un engagement de cadence sur tous les appareils. Il ne prédit pas la fluidité de la scène complète du bureau. La densité est réduite dans la disposition mobile ; aucun test sur téléphone physique n’est revendiqué.

## Source et construction

Three.js et ses composants GLTFLoader, OrbitControls, RoomEnvironment et BufferGeometryUtils : MIT, licence dans THIRD_PARTY.txt. Aucun plugin Blender, service payant, calcul distant ou appel d’API n’est nécessaire au fonctionnement de la page. Le chargement du modèle et des textures est local.

Depuis la racine du portfolio :

```powershell
& 'tools/node_modules/@esbuild/win32-x64/esbuild.exe' 'site-github/test-voiture/voiture.js' --bundle --minify --format=iife --target=es2020 --outfile=site-github/test-voiture/voiture.bundle.js
```

Le module de végétation est partagé avec le source de l’essai sur cube ; le fichier distribué le contient entièrement. Le bureau natif et les pages du portfolio existantes ne sont pas remplacés. Aucune publication GitHub Pages n’a été demandée pour ce test.
