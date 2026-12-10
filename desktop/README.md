# Enveloppe de bureau (Steam)

Squelette préparé pour l'audit 10.2. **Il n'a pas encore été lancé** : ni Electron ni Steam ne
tournent dans l'environnement où il a été écrit. À tester sur une machine avec Steam ouvert.

## Ce qu'il fait

- `main.js` ouvre le jeu (copie préparée dans `app/`) dans une fenêtre Electron.
- Steam, par [steamworks.js](https://github.com/ceifa/steamworks.js) : les succès du jeu
  (`js/meta.js`) sont transmis à Steam avec le **même identifiant** (`premier`, `gardien`,
  `victoire`…), à déclarer tels quels dans Steamworks ; la surcouche Steam est activée.
- `preload.js` expose au jeu `window.GrimoireNative` (lu par `js/platform.js`) : succès,
  ouverture d'un lien, et `saveFile` / `loadFile` pour les sauvegardes (audit 6.4). Le jeu
  recopie sa progression dans `saves/meta.json` et la partie en cours dans `saves/run.json`, une
  seconde après chaque sauvegarde (tout de suite quand la fenêtre se ferme). Au lancement, il relit
  ces fichiers et fusionne ce qu'ils ont de plus récent : acquis cumulés, partie la plus récente.
  Une partie finie laisse dans `run.json` la date de sa fin, pour ne pas revivre sur un autre
  ordinateur. Chaque fichier est écrit en deux temps (`.tmp`, puis renommé).
- Dossier des sauvegardes, fixé par `main.js` quel que soit le nom du paquet :
  - Windows : `%APPDATA%/Grimoire de Vitrail/saves/`
  - macOS : `~/Library/Application Support/Grimoire de Vitrail/saves/`
  - Linux : `~/.config/Grimoire de Vitrail/saves/`
- Sans Steam (ou sans numéro d'application), le jeu tourne normalement, sans succès Steam.

## Préparer et lancer

```sh
cd desktop
npm install                 # fige ensuite les versions (package-lock.json)
echo 480 > steam_appid.txt  # 480 = application d'essai de Valve ; mettre le vrai numéro
npm run game                # jeu complet dans app/  (ou : npm run game:demo pour la démo)
npm start
```

`npm run game:demo` prépare la **démo** (acte I, puis un bouton vers la page Steam) :
remplacer `APP_ID` dans `package.json` par le numéro de la page du jeu complet.

## Reste à faire (demande l'auteur)

- Créer l'application et sa démo dans Steamworks (numéros d'application, dépôts, prix).
- Déclarer les 24 succès avec leurs identifiants, icônes et textes.
- Régler le nuage automatique (Steam Auto-Cloud) dans Steamworks : racine `WinAppDataRoaming`,
  sous-dossier `Grimoire de Vitrail/saves`, motif `*.json` (pas les `.tmp`), avec les
  équivalences de racine `MacAppSupport` (macOS) et `LinuxXdgConfigHome` (Linux) ; un quota de
  10 Mo et 10 fichiers suffit largement. Puis vérifier sur deux ordinateurs qu'une partie
  commencée sur l'un se reprend sur l'autre.
- Construire et signer pour Windows, macOS et Linux (`npm run dist`), puis tester Steam Deck.
- Vérifier l'API de steamworks.js au moment de l'installation (noms des fonctions, surcouche).
