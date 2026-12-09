# Applications iPhone et Android (Capacitor)

Squelette préparé pour l'audit 10.2. **Il n'a pas encore été lancé** : aucun appareil ni
compte de boutique n'était disponible. À tester sur de vrais téléphones.

## Modèle

L'application est l'**édition « essai »** du jeu : l'acte I est offert, puis un **achat unique**
(non consommable) débloque le jeu complet, sans publicité ni abonnement. L'ascension en cours
reprend là où elle s'est arrêtée après l'achat. Le bouton « Restaurer un achat », exigé par
l'App Store, est sur l'écran de fin d'essai.

## Ce qu'il fait

- `npm run game` copie le jeu dans `www/` en édition « essai » (`tools/edition.js`) et ajoute
  `native.js`, le pont d'achat chargé avant `js/platform.js`.
- `native.js` : exemple avec RevenueCat (`@revenuecat/purchases-capacitor`), un produit par
  boutique rattaché au droit `full`. Toute autre bibliothèque convient si elle fournit
  `buy()`, `owned()` et `restore()` qui renvoient `true` quand le jeu est acheté.

## Préparer et lancer

```sh
cd mobile
npm install
npx cap add ios && npx cap add android   # une seule fois
npm run ios       # ou : npm run android
```

## Reste à faire (demande l'auteur)

- Comptes développeur Apple et Google, fiches des applications, prix.
- Créer le produit « jeu complet » dans les deux boutiques (et dans RevenueCat, ou autre).
- Remplacer les deux clés publiques dans `native.js`.
- Icônes et écrans de lancement natifs ; test de performance sur un Android d'entrée de gamme.
- Vérifier l'API de la bibliothèque d'achat au moment de l'installation.
