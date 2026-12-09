/* Grimoire de Vitrail — pont d'achat des applications mobiles (audit 10.2).
 * SQUELETTE NON TESTÉ : à essayer sur un vrai appareil, avec les produits créés dans les boutiques.
 * Chargé avant js/platform.js par « npm run game » (tools/edition.js --native=native.js).
 * Modèle : l'acte I est offert ; un seul achat non consommable débloque le jeu complet, sans
 * publicité ni abonnement. Exemple avec RevenueCat (@revenuecat/purchases-capacitor) : le produit
 * de chaque boutique est rattaché au droit (entitlement) « full » et à l'offre courante.
 * À remplacer : les deux clés publiques RevenueCat ci-dessous. */
(function () {
  'use strict';
  const cap = window.Capacitor;
  const Purchases = cap && cap.Plugins && cap.Plugins.Purchases;
  if (!Purchases) return; // navigateur : pas d'achat, l'édition d'essai reste limitée à l'acte I
  const KEYS = { ios: 'REVENUECAT_PUBLIC_KEY_IOS', android: 'REVENUECAT_PUBLIC_KEY_ANDROID' };
  const ENTITLEMENT = 'full';
  const ready = Purchases.configure({ apiKey: KEYS[cap.getPlatform()] || '' });
  const owns = (res) => {
    const info = res && res.customerInfo ? res.customerInfo : res;
    return !!(info && info.entitlements && info.entitlements.active && info.entitlements.active[ENTITLEMENT]);
  };
  window.GrimoireNative = {
    platform: cap.getPlatform(),
    /** Achat du jeu complet : true si le droit est actif après l'achat. */
    async buy() {
      await ready;
      const offerings = await Purchases.getOfferings();
      const pkg = offerings && offerings.current && offerings.current.availablePackages[0];
      if (!pkg) return false;
      return owns(await Purchases.purchasePackage({ aPackage: pkg }));
    },
    /** Vérification silencieuse au lancement. */
    async owned() {
      await ready;
      return owns(await Purchases.getCustomerInfo());
    },
    /** Bouton « Restaurer un achat » (exigé par l'App Store). */
    async restore() {
      await ready;
      return owns(await Purchases.restorePurchases());
    },
    openUrl: (url) => window.open(url, '_blank'),
  };
})();
