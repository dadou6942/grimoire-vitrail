# Grimoire de Vitrail — version PC (Godot 4)

Portage du jeu web (branche `main`, version 1.8.2, données de `equilibrage-1.9`) vers Godot 4.7,
en GDScript, rendu **Compatibility** (OpenGL : fonctionne sur presque tous les PC, Mac et Linux).
Écran de référence : 1920×1080 en paysage, mis à l'échelle sur tout écran.

## Où en est-on ?

| Étape | Contenu | État |
|---|---|---|
| 1 | Squelette, données, combat jouable à la souris | fait |
| 2 | Ascension complète : portes, butin, événements, marchand, autel, trésor, gardiens, 3 actes | fait |
| 3 | Méta-progression (pactes, paliers, arbres, succès, collection, statistiques), sauvegardes avec reprise exacte, code de transfert web ↔ PC | fait |
| 4 | Finitions visuelles et sonores | à faire |
| 5 | Export Windows (puis Mac, Linux) | à faire |

## Jouer

1. Installer Godot 4.7 (ou plus récent) depuis godotengine.org (version standard, pas .NET).
2. Ouvrir Godot, « Importer », choisir `godot/project.godot`. Le premier import prend une minute.
3. Appuyer sur F5 (ou le bouton ▶ en haut à droite).

Commandes en combat :
- survoler une carte la soulève ; **clic** la sélectionne, **second clic** (ou clic sur un ennemi) la joue ;
- on peut aussi **glisser** une carte vers un ennemi ou vers le haut ;
- **clic droit** sur une carte : l'agrandir ; **clic sur un ennemi** : le viser ;
- clavier : **1 à 9** (0 = 10e carte), **← →** changer de cible, **Entrée/Espace** fin du tour, **Échap** annuler.
- fioles : clic dans la barre du haut.

Accueil à onglets, comme le jeu web : **Collection · Héros · Jouer · Succès · Profil**.
- **Héros** : choix du porteur (la Sorcière s'éveille après 1 gardien vaincu, le Saigneur après 3), palier,
  pactes, arbre de compétences (un point par niveau, appris dans l'ordre de chaque branche).
- **Profil** : statistiques, dernières ascensions et **code de transfert** `GV2-…` : le même que la version web.
  Copie ton code dans le navigateur (menu Compte du jeu web) et colle-le ici pour retrouver ta progression, ou l'inverse.

## Sauvegardes

Tout est enregistré automatiquement après chaque action (chaque carte jouée, chaque achat, chaque choix).
Si le jeu est fermé, même brutalement, « Continuer » reprend exactement au même endroit, au même tour de combat.
Fichiers : `%APPDATA%\Godotpp_userdata\Grimoire de Vitrail\` (`meta.json` pour la progression, `run.json`
pour la partie en cours, chacun avec une copie de secours `.bak`).

## Organisation

```
godot/
  project.godot          le projet (à ouvrir dans Godot)
  data/*.json            données exportées du jeu web (ne pas modifier à la main)
  assets/art/            vitraux pré-rendus depuis le jeu web (×3)
  assets/fonts/          Grenze Gotisch, Grenze, EB Garamond (licence OFL)
  scripts/core/          moteur de règles, sans affichage : combat.gd, run_state.gd, effects.gd, rng.gd, db.gd, bot.gd
  scripts/ui/            composants : carte, ennemi, barre de PV, bouton « plaque de plomb »…
  scripts/screens/       écrans : accueil, héros, carrefour, combat, butin, événement, marchand, autel, trésor, fin
  shaders/               lumière sur le verre, bris de vitrail
  tests/                 tests du moteur (comparés au moteur JS) et bot d'équilibrage
  tools/                 scripts Node : export des données, tests dorés, rendu des vitraux
```

### Principes

- **Le jeu web reste la référence.** `tools/export-data.js` lit `js/data.js`, `js/engine.js` et `js/meta.js`
  et écrit `data/*.json`. Les effets (cartes, reliques, pactes, compétences, fioles, événements) sont décrits
  de façon déclarative dans `tools/effects.js` ; l'export échoue si un effet du jeu web n'a pas de traduction.
  L'IA des ennemis (cycles de coups) est détectée et vérifiée automatiquement.
- **Moteur séparé de l'affichage.** `scripts/core` ne connaît aucun écran ; les écrans écoutent le signal
  `event` du combat (hit, block, status, victory…), exactement comme le jeu web.
- **Même hasard que le web.** Générateur mulberry32 identique au bit près : une même graine rejoue la même partie.

## Vérifier

```
godot --headless --path godot -s tests/run_tests.gd           # 1700 vérifications contre le moteur JS
godot --headless --path godot -s tests/balance.gd -- 300      # taux de victoire du bot, par héros
godot --headless --path godot -- --autopilot=3                # 3 ascensions jouées à travers l'interface
godot --path godot -- --demo=combat --shot=capture.png        # capture d'un écran (combat, boss, map, shop, event, altar, reward, home, heroes, collection, ach, profile, end)
```

Le pilote automatique et les démonstrations utilisent un dossier de sauvegarde à part (`essais`) :
ta vraie progression n'est jamais touchée.

Les tests dorés comparent le moteur Godot au moteur JS : chaque carte (normale et améliorée) dans trois
situations, et dix combats complets tour par tour (meutes, élites escortées, la Mère-Verrière qui se brise, Aldric).
Ils vérifient aussi la méta : niveaux, expérience, succès (traduits en conditions et comparés au JS
sur 4 000 situations), et un vrai code de transfert produit par le jeu web, importé puis repris en plein combat.
Le bot donne les mêmes taux que `tools/balance.js` (600 parties : Chevalier 32,0 % contre 32,8 % en JS,
Sorcière 25,5 % contre 26,3 %, Saigneur 28,2 % contre 28,5 %).

## Mettre à jour après une modification du jeu web

```
cd godot/tools
npm install            # une seule fois (playwright-core, utilise Chrome ou Edge déjà installé)
node export-data.js    # données → godot/data
node make-golden.js    # nouvelles références pour les tests
node render-art.js 3   # vitraux → godot/assets/art (×3)
```
