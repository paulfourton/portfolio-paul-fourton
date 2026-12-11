# Vivant — essai 002 : feuilles, tiges et fleurs

Prototype local autonome sur un cube. Version 02 du 28 octobre 2026, réalisée avec assistance IA à partir de la référence visuelle fournie : [Create a Growing Plants Effect on Any Object — Art of Abhi](https://www.youtube.com/watch?v=zxvII0MfEcM). L’introduction et la miniature montrent une végétation feuillue et fleurie qui colonise progressivement une voiture. La version 01 ressemblait davantage à une mousse rase ; cette révision remplace les brins par des plantes ramifiées.

## Essayer

Ouvrir http://127.0.0.1:8768/test-mousse/?version=2 pendant que le serveur local sert le dossier site-github/.

- Survoler la pierre : les zones colonisées persistent.
- **Voir pousser** : démonstration sur trois faces, interruptible.
- **Tout couvrir** : quantité maximale de végétation prévue.
- **Recommencer** : effacement complet et arrêt de la démonstration.
- Glisser à la souris pour tourner ; molette pour rapprocher la caméra. Sur écran tactile : un doigt peint, deux doigts commandent la caméra.

## Révision

Deux formes de feuillage en volume, feuilles ovales et feuilles plus larges, tiges courbes et pétioles reliés. Les tiges grandissent d’abord, les feuilles se déploient ensuite, puis de petites fleurs à pétales blancs ou jaunes apparaissent. Les verts, tailles et orientations varient. Les pousses sous le cube sont exclues pour éviter leur traversée du sol.

La géométrie est originale et générée dans vegetation.js. Aucun modèle, fichier de projet, image ou plugin de l’auteur du tutoriel n’a été téléchargé ni redistribué. C’est une adaptation visuelle pour le navigateur, avec croissance commandée par la souris ; le système Blender ne s’exécute pas dans la page.

## Fonctionnement et fluidité

Three.js et trois InstancedMesh : 3 290 plantes sur grand écran, 1 590 en disposition mobile. Quantité plafonnée : les passages répétés ne créent pas d’instances supplémentaires. Un masque volumique de 64³ octets mémorise le geste et commande la croissance de chaque partie de plante. Le raycasting vise la pierre pour conserver les points d’attache.

Résolution plafonnée à 1,6 fois la taille CSS ; texture mise à jour au plus environ 30 fois par seconde ; animation suspendue dans l’onglet masqué ; vent désactivé si la préférence de réduction des mouvements est active. Aucun téléchargement externe à l’exécution.

Le compteur estime la fréquence de la boucle d’affichage dans cette fenêtre. Les premières secondes comprennent la préparation graphique. Il ne garantit pas les mêmes performances sur un autre appareil ou avec le bureau complet.

## Contrôles

Rendu, absence d’erreur graphique, démonstration, fleurs après les feuilles, couverture totale et remise à zéro contrôlés dans le navigateur intégré. Le survol est conservé et contrôlé sur le prototype. Aucun essai tactile sur téléphone physique. Captures et observations conservées dans l’archive privée ; l’ancienne version y reste enregistrée.

Ce prototype ne charge pas le bureau et ne modifie pas sa scène Blender. Aucune publication GitHub Pages.

## Construire

Depuis la racine du portfolio :

```powershell
& 'tools/node_modules/@esbuild/win32-x64/esbuild.exe' 'site-github/test-mousse/mousse.js' --bundle --minify --format=iife --target=es2020 --outfile=site-github/test-mousse/mousse.bundle.js
```

La licence MIT de Three.js est conservée dans THIRD_PARTY.txt.
