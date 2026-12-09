# Enveloppe de bureau (Steam)

Squelette préparé pour l'audit 10.2. **Il n'a pas encore été lancé** : ni Electron ni Steam ne
tournent dans l'environnement où il a été écrit. À tester sur une machine avec Steam ouvert.

## Ce qu'il fait

- `main.js` ouvre le jeu (copie préparée dans `app/`) dans une fenêtre Electron.
- Steam, par [steamworks.js](https://github.com/ceifa/steamworks.js) : les succès du jeu
  (`js/meta.js`) sont transmis à Steam avec le **même identifiant** (`premier`, `gardien`,
  `victoire`…), à déclarer tels quels dans Steamworks ; la surcouche Steam est activée.
- `preload.js` expose au jeu `window.GrimoireNative` (lu par `js/platform.js`) : succès,
  ouverture d'un lien, et `saveFile` / `loadFile` pour écrire les sauvegardes dans
  `<dossier utilisateur>/saves/`, dossier à confier au **nuage automatique de Steam**
  (Steam Auto-Cloud, réglé dans Steamworks). Le jeu n'appelle pas encore ces deux fonctions :
  c'est l'objet de l'audit 6.4.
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
- Régler le nuage automatique sur le dossier `saves/` (après l'audit 6.4).
- Construire et signer pour Windows, macOS et Linux (`npm run dist`), puis tester Steam Deck.
- Vérifier l'API de steamworks.js au moment de l'installation (noms des fonctions, surcouche).
