/* Grimoire de Vitrail — configuration des comptes en ligne.
 * Laisse ces deux valeurs vides pour jouer sans compte (sauvegarde sur l'appareil seulement).
 * Pour activer les comptes, suis le guide COMPTES.md puis colle ici l'adresse du projet
 * Supabase et sa clé « anon public » (elle est faite pour être publique : la sécurité
 * repose sur les règles d'accès de la base, chaque joueur ne voit que sa sauvegarde). */
window.GRIMOIRE_CLOUD = {
  url: '',
  anonKey: '',
};

/* Édition du jeu (audit 10.2). « complete » : tout le jeu, comme la version web. « essai » : l'acte I
 * offert, puis un achat unique débloque la suite (applications mobiles, voir mobile/). « demo » :
 * l'acte I, puis un lien vers la page Steam (démo de Next Fest, voir desktop/). Les enveloppes
 * desktop/ et mobile/ règlent ces valeurs avec tools/edition.js. */
window.GRIMOIRE_EDITION = window.GRIMOIRE_EDITION || {
  kind: 'complete',
  lastAct: 1,
  wishlistUrl: '',
};
/* Bilans de partie anonymes (audit 10.3). Adresse qui reçoit un court bilan JSON à la fin de chaque
 * partie, seulement si le joueur l'a accepté dans les réglages (désactivé par défaut). Vide : rien
 * n'est envoyé, les bilans restent sur l'appareil et peuvent être copiés. Voir docs/MARCHE.md. */
window.GRIMOIRE_TELEMETRY = window.GRIMOIRE_TELEMETRY || {
  url: '',
};
