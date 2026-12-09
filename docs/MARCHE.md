# Grimoire de Vitrail — positionnement, modèle d'achat, tests

Ce document répond aux recommandations 10.1, 10.2 et 10.3 de l'audit. Il dit ce qui est prêt
dans le jeu, et ce qui demande l'auteur : une page Steam, des comptes de boutique, un prix,
des joueurs à observer. **Aucun chiffre de marché n'a été mesuré** pour ce document : les prix
cités sont des hypothèses à valider, et chaque test décrit comment les valider.

---

## 1. Le pitch (audit 10.1)

### La phrase

> **Un deckbuilder court, pensé pour le téléphone, où l'on sertit des vitraux pour déclencher des Éclats.**

> *A short deckbuilder made for your phone, where you set stained-glass panes to trigger Radiance.*

Elle dit, dans l'ordre, ce qui distingue le jeu : des parties **courtes**, un jeu **pensé pour
le téléphone** (on joue d'une main, en portrait), et sa mécanique propre, les **vitraux** sertis
dans la rosace et l'**Éclat** quand ses trois couleurs s'allument dans le même tour.

Elle remplace « un jeu de cartes dark fantasy en vitrail » dans la description de la page
(`index.html`), le manifeste de l'application et le README.

### À ne pas dire

- **« Un Slay the Spire »**, « comme Slay the Spire », « le Balatro du… » : la comparaison
  installe le jeu dans l'ombre d'un plus grand, et promet ce qu'il ne cherche pas à être.
  Les étiquettes Steam (*Deckbuilding*, *Roguelike Deckbuilder*, *Card Game*) suffisent pour
  être trouvé par les amateurs du genre.
- Les mots du jeu sans les expliquer (« Fêlure », « Encre dormante ») : la page doit parler à
  quelqu'un qui n'a pas joué.

### Trois pitchs à comparer

| | Français | English | Ce qu'il met en avant |
|---|---|---|---|
| **A** | Un deckbuilder court, pensé pour le téléphone, où l'on sertit des vitraux pour déclencher des Éclats. | A short deckbuilder made for your phone, where you set stained-glass panes to trigger Radiance. | le format et la mécanique |
| **B** | Allume les trois couleurs de ta rosace dans le même tour : l'Éclat se déclenche. Un deckbuilder où chaque vitrail serti change tes règles. | Light all three colours of your rose window in one turn and unleash Radiance. A deckbuilder where every pane you set bends the rules. | la mécanique seule |
| **C** | Une cathédrale de verre s'est brisée. Recompose sa rosace, carte après carte, dans un deckbuilder dark fantasy en vitrail. | A cathedral of glass lies shattered. Rebuild its rose window, card by card, in a dark-fantasy stained-glass deckbuilder. | l'univers |

### Description courte pour Steam (300 caractères au plus)

> Un deckbuilder court, pensé pour le téléphone comme pour l'ordinateur. Sertis des vitraux dans ta rosace, allume ses trois couleurs dans le même tour pour déclencher un Éclat, et gravis trois actes gardés par des êtres de verre, de cire et de plomb.

> A short deckbuilder made for phone and PC alike. Set stained-glass panes in your rose window, light its three colours in a single turn to trigger Radiance, and climb three acts guarded by beings of glass, wax and lead.

(Texte anglais à faire relire par une personne de langue maternelle anglaise.)

### Comment comparer les pitchs sur une page Steam « à venir »

Steam ne propose pas de test A/B des textes d'une page. Deux méthodes, à combiner :

1. **En parallèle, par la source du trafic** (la plus propre). Chaque pitch devient le texte
   d'une même petite campagne (publication sur un réseau, annonce payante à petit budget,
   message dans une communauté), avec le même visuel ; chaque lien vers la page Steam porte
   son propre paramètre `utm_campaign=pitch-a`, `pitch-b`, `pitch-c`. Le rapport UTM de
   Steamworks donne, par campagne, les visites et les ajouts en liste de souhaits.
2. **En série, sur la page elle-même**. La description courte et l'accroche de la capsule
   portent un pitch pendant deux semaines, puis le suivant. Plus simple, mais le trafic varie
   d'une période à l'autre (soldes, festivals) : à n'utiliser que pour confirmer.

**Lecture des résultats.** Pour chaque pitch, le taux de conversion est
`p = ajouts en liste de souhaits ÷ visites`, et sa marge à 95 % vaut environ
`± 1,96 × √(p × (1 − p) ÷ visites)`. Tant que les marges de deux pitchs se recouvrent
largement, l'écart n'est pas établi : on continue à collecter avant de choisir.

---

## 2. Le modèle d'achat (audit 10.2)

### Le principe

- **Un achat unique.** Ni publicité, ni abonnement, ni monnaie à acheter, ni contenu payant
  ajouté au jeu.
- **Steam : le jeu complet**, avec une **démo** (l'acte I) pour les festivals.
- **Mobile : l'application est gratuite avec l'acte I**, puis **un seul achat** débloque le jeu
  complet. L'ascension en cours reprend là où elle s'est arrêtée.

### Le prix

Hypothèse de départ : **sous le prix de Balatro** (14,99 $ aux États-Unis à sa sortie ;
vérifier le prix local actuel sur sa page Steam), parce que le jeu est court, sans
notoriété, et fait par une personne. Un ordre de grandeur de travail est la tranche
**7,99 – 9,99 €** sur Steam, et un déblocage mobile **plus bas** que sur Steam, comme le veut
ce marché. Ce ne sont que des hypothèses :

- le prix **ne s'affiche pas** sur une page « à venir » : on ne peut pas le tester avec les
  pitchs ;
- on le valide par les **comparables** (jeux de cartes courts récents, même ampleur), par les
  **questions de prix** posées aux testeurs (méthode de Van Westendorp, section 3), et par les
  retours de la démo ;
- les boutiques prennent une **commission** (30 % sur Steam ; 15 % pour les petits éditeurs
  sur l'App Store et Google Play, sous conditions) : à revérifier au moment de fixer le prix.

### Une décision à prendre : la version web

Le jeu est aujourd'hui **complet et gratuit** dans le navigateur. Une fois en vente, cette
version ferait concurrence à la version payante. Trois choix possibles, à trancher par
l'auteur : la laisser complète (vitrine, bouche-à-oreille), la passer en **édition démo**
(une ligne dans `js/config.js`), ou la retirer.

### Ce qui est prêt dans le jeu

| | |
|---|---|
| **Éditions** | `js/config.js` → `GRIMOIRE_EDITION.kind` : `complete` (par défaut, rien ne change), `essai` (mobile) ou `demo` (Steam). `?edition=essai` ou `?edition=demo` dans l'adresse permet de les essayer dans le navigateur. |
| **Fin de l'essai / de la démo** | Après le gardien de l'acte I, un écran « Fin de l'essai » ou « Fin de la démo » remplace l'acte II : achat et restauration (essai), lien vers la liste de souhaits (démo), « Terminer l'ascension » (qui compte la partie et donne l'expérience), « Accueil » (la partie reste en suspens). |
| **Pont natif** | `js/platform.js` lit `window.GrimoireNative` : `buy`, `owned`, `restore`, `achievement`, `openUrl`. Les 24 succès du jeu sont transmis à Steam avec leur identifiant. |
| **Préparer une édition** | `node tools/edition.js <complete\|essai\|demo> <dossier> [--wishlist=URL] [--telemetry=URL] [--native=fichier.js]` copie le jeu et règle son édition, sans toucher au dépôt. |
| **Enveloppe Steam** | `desktop/` : Electron et steamworks.js (succès, surcouche, sauvegardes en fichiers pour le nuage automatique de Steam). **Non testée.** Voir `desktop/README.md`. |
| **Enveloppe mobile** | `mobile/` : Capacitor, achat intégré par RevenueCat (exemple). **Non testée.** Voir `mobile/README.md`. |

### Ce qui demande l'auteur

- Steamworks : inscription (Steam Direct), numéros d'application du jeu et de la démo, page
  « à venir », capsules, bande-annonce, captures, déclaration des 24 succès.
- Apple et Google : comptes développeur, fiches, produit « jeu complet », clés de la
  bibliothèque d'achat.
- Le prix, et le sort de la version web.
- Construire, signer et tester les deux enveloppes sur de vraies machines.

---

## 3. Tester avant de montrer (audit 10.3)

### 15 à 20 sessions filmées, avant toute démo publique

**Qui.** Moitié sur téléphone (iPhone et au moins un Android d'entrée de gamme), moitié sur
ordinateur. Un tiers qui n'a jamais joué à un deckbuilder, un tiers qui en joue parfois, un
tiers d'habitués. Aucun proche qui connaît déjà le jeu.

**Avant.** Consentement écrit à l'enregistrement (voix et écran ; pas de mineur sans accord
parental). Profil vierge : navigateur privé ou application fraîchement installée. Dans les
réglages, activer **« Bilans anonymes »** avec l'accord du joueur.

**Pendant (45 à 60 minutes).** Aucune explication des règles : « Joue comme tu le ferais chez
toi, et dis à voix haute ce que tu penses. » L'animateur n'aide que si le joueur est bloqué
plus de deux minutes, et le note. Enregistrer l'écran et la voix (sur téléphone :
l'enregistrement d'écran du système, et si possible une caméra au-dessus des mains).

**Grille d'observation** (une ligne par moment, avec l'heure de la vidéo) :

| Moment | À noter |
|---|---|
| Première carte jouée | délai depuis l'écran titre, hésitations |
| Encre | comprend-il le coût des cartes ? quand ? |
| Intentions ennemies | les lit-il avant de jouer ? |
| Rosace et Éclat | remarque-t-il les pastilles ? déclenche-t-il un Éclat exprès ? |
| Vitraux | en sertit-il un ? comprend-il ce qu'il fait ? |
| Carte de l'acte | lit-il le plan de bas en haut ? choisit-il ses salles ? |
| Première défaite | salle, ennemi, ce qu'il en dit |
| Confusions | phrase exacte du joueur |
| Plaisir | phrase exacte du joueur, moment |
| Lassitude ou abandon | moment, cause supposée |

**Après (5 minutes).**

1. Décris le jeu en une phrase à un ami. *(teste le pitch : la réponse ressemble-t-elle au pitch A ?)*
2. Qu'est-ce qui t'a semblé confus ?
3. Ton meilleur moment ?
4. De 0 à 10, quelle envie de rejouer ?
5. Sur quel appareil y jouerais-tu ?
6. Prix (Van Westendorp) : à quel prix ce jeu te semblerait-il… **trop bon marché** pour être
   bon ? **une bonne affaire** ? **cher**, mais encore envisageable ? **trop cher** ?

**Ensuite.** Dans « Bilans anonymes », toucher **Copier** et enregistrer le texte dans un
fichier par session (`session-01.json`…). `node tools/reports.js session-*.json` résume toutes
les sessions : victoires et durée par héros, salles, actes et ennemis des défaites, cartes les
plus prises. Classer les problèmes vus par fréquence et gravité, corriger les premiers, puis
refaire 5 sessions pour vérifier. Les vidéos sont des données personnelles : les garder
privées et les effacer une fois l'analyse faite.

### Les bilans anonymes

À la fin de chaque partie, **si le joueur l'a accepté** (réglage « Bilans anonymes »,
**désactivé par défaut**, dans le profil et dans le menu de pause), le jeu note un court bilan :

| Champ | Contenu |
|---|---|
| `version`, `edition`, `lang`, `input` | version du jeu, édition, langue, tactile ou souris |
| `hero`, `palier`, `mutator`, `pacts`, `daily` | la partie choisie |
| `outcome` | `win`, `loss` ou `trial` (fin de l'essai ou de la démo) |
| `act`, `cycle`, `floor` | jusqu'où la partie est allée |
| `room`, `killer` | salle et ennemi de la défaite (défaites seulement) |
| `minutes` | durée de jeu |
| `taken`, `relics`, `vitraux` | cartes ajoutées au paquet (`+` : améliorée), reliques, vitraux |

**Rien qui identifie le joueur** : ni nom, ni compte, ni identifiant d'appareil, ni date
précise. Les 40 derniers bilans restent sur l'appareil (copiables, effaçables). Ils ne
partent **que si une adresse est réglée** (`GRIMOIRE_TELEMETRY.url` dans `js/config.js`, ou
`--telemetry=URL` avec `tools/edition.js`) : un envoi `POST` d'un JSON en `text/plain`, par
`navigator.sendBeacon`. Le serveur qui les reçoit ne doit **pas conserver les adresses IP** ;
la politique de confidentialité des boutiques doit décrire ces bilans.

### Une démo pour un Steam Next Fest

- **Contenu** : l'acte I, tel qu'il est dans le jeu complet. `cd desktop && npm run game:demo`
  prépare la démo ; à la fin de l'acte I, le bouton « Ajouter à ma liste de souhaits » ouvre la
  page du jeu.
- **Quand** : les Next Fest ont lieu trois fois par an (en général février, juin et octobre) ;
  l'inscription se fait dans Steamworks, des semaines à l'avance. Un jeu n'y participe qu'une
  fois (règle de Valve à revérifier) : y aller **après** les sessions filmées et les corrections.
- **Avant le festival** : page « à venir » en ligne avec le pitch retenu, bande-annonce,
  captures sur téléphone et sur ordinateur ; démo publiée quelques semaines plus tôt pour
  récolter les premiers retours ; adresse des bilans anonymes en service.
- **Pendant** : suivre les ajouts en liste de souhaits par jour, lire les avis de la démo,
  répondre aux joueurs.
