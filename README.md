# Grimoire de Vitrail

**Un deckbuilder court, pensé pour le téléphone, où l'on sertit des vitraux pour déclencher des Éclats.**

Un jeu de cartes en solo, dans un univers dark fantasy, pensé pour iPhone : en portrait, à une main, en parties de 15 à 20 minutes.
Toutes les images sont des **vitraux générés par le code** : cellules de verre, plomb, grisaille et lumière qui suit le doigt.
Il n'y a aucune image, aucune dépendance et pas d'étape de build ; les polices sont hébergées dans le dépôt (`fonts/`), rien n'est demandé à un serveur extérieur.

## Jouer

Sur iPhone, ouvre la page du jeu dans Safari, puis **Partager → Sur l'écran d'accueil** : le jeu se lance alors en plein écran,
comme une application. Tous ses fichiers sont mis en cache dès la première ouverture : il fonctionne ensuite hors ligne.

En local :

```bash
python3 -m http.server 8000
# puis http://<ip-de-l-ordinateur>:8000 sur le téléphone (même Wi-Fi)
```

Le dossier se publie tel quel sur GitHub Pages (Settings → Pages → branche `main`, dossier racine).

## Sur PC

Sur un grand écran, l'interface s'agrandit pour remplir la hauteur de la fenêtre et s'élargit (cartes, portes,
Grimoire). On joue à la souris (cliquer deux fois une carte, ou la glisser sur un ennemi ; clic droit : la lire en grand)
ou au clavier :

| Touche | Action |
|---|---|
| 1 à 9 (0 = 10e carte) | choisir une carte ; la même touche la joue |
| Entrée ou Espace | jouer la carte choisie ; sans carte choisie, choisir la première jouable |
| E | finir le tour ; s'il reste une carte jouable, un second appui est demandé (audit 2.4) |
| ← → | changer d'ennemi ciblé |
| J | ouvrir le journal du combat |
| Échap | annuler, fermer une fenêtre, ou ouvrir la pause |
| Tab, flèches, Entrée (menus) | se déplacer d'un élément à l'autre (cadre doré), valider |

À la **manette** (API Gamepad, disposition standard) : en combat, la croix ou le stick parcourent la main, A (ou ↑)
joue la carte choisie, B (ou ↓) la repose, Y finit le tour (second appui s'il reste une carte jouable), LB et RB
changent de cible, X lit la carte en grand, Select ouvre le journal, Start met en pause ; dans les menus, la croix
déplace le focus vers l'élément le plus proche, A valide, B revient. Ces commandes sont rappelées dans le Glossaire.

**Accessibilité (audit 9.2)** : tout ce qui se touche est atteignable au clavier (les éléments cliquables qui ne sont
pas des boutons reçoivent `tabindex` et le rôle `button` dès qu'ils apparaissent), Tab reste dans la fenêtre ouverte,
le focus est encadré d'or (d'accent en thème clair) ; cartes, ennemis (PV, Armure, effets, intention), intentions,
effets et jauge de PV ont un libellé pour les lecteurs d'écran. Au premier lancement, la préférence système
« réduire les animations » (`prefers-reduced-motion`) règle les animations sur « réduites ». Option « Grands textes »
dans Apparence (audit 2.2).

À la souris (écran qui survole, `(hover: hover) and (pointer: fine)`), les consignes disent « Clique » au lieu de
« Touche » (« Click » au lieu de « Tap » en anglais) : `G.I18N.clickWords` réécrit le texte traduit, la clé ne change
pas. Au-delà de 1000 px de scène, la main s'étale sur toute la largeur, cartes côte à côte (elles ne se chevauchent
qu'au-delà de 7 à 8 cartes), et la bulle du premier combat se pose à côté des ennemis au lieu de cacher leur vitrail
(audit 2.3).

## Règles

- Tu grimpes **3 actes**. Chaque acte est une **carte à embranchements** de **5 étages** (3 ou 4 salles par étage) puis un gardien (boss).
  La carte se lit **de bas en haut** : chaque salle est reliée par des chemins à celles de l'étage suivant, et l'on ne peut aller que là où le chemin mène.
  Touche une salle (combat, élite, marchand, autel, mystère, trésor) pour voir ce qu'elle cache ; planifie ta route avant de la prendre.
  Certains combats ont une **variante** qui rapporte davantage :
  - **Enragé** : l'ennemi commence avec 2 Force. Tu gagnes plus d'or et des cartes plus rares.
  - **Cuirassé** : l'ennemi est plus robuste. Tu gagnes le double d'or.
  - **Dans la brume** : ses intentions sont cachées. Une fiole t'est garantie.
  - **Meute rude** (2 ou 3 salles par acte, à partir du 3e étage, marquées d'une flamme et d'un halo rouge) : trois ennemis
    aguerris qui frappent ensemble, un vrai danger (de 17 à 28 % des PV max pour le bot, contre 9 à 21 % pour un combat
    ordinaire). Plus d'or et des cartes plus rares. Une au plus par étage : il reste toujours un chemin pour l'éviter (audit 4.3).
- Un combat oppose ton héros à un ennemi, ou à une **meute de 2 ou 3 ennemis** (salle marquée ×2 ou ×3) ; certaines élites viennent **escortées**.
  Pour viser, **fais glisser la carte sur l'ennemi** choisi (ou touche un ennemi pour en faire ta cible).
- Tu disposes de **3 points d'Encre** par tour et tu pioches 5 cartes.
- **Rosace du tour** : sous le médaillon d'Encre, trois pastilles (Attaque, Technique, Pouvoir). Les trois jouées dans le même tour : **Éclat**, au choix +1 Encre ou +4 Armure.
  **Encre dormante** : l'Encre que tu ne dépenses pas se dépose dans la rosace (gouttes bleues au bord du médaillon, 2 au plus). Deux gouttes l'**éveillent** au tour suivant : sa pastille Pouvoir est déjà allumée, une Attaque et une Technique suffisent pour l'Éclat.
  Neuf Pouvoirs, trois par héros, répondent à la rosace (Vœu de verre, Rosace de guerre, Encre de feu, Grimoire ouvert, Cœur de verre, Rite écarlate…).
  **Touche une carte** pour la choisir, puis **touche-la encore** pour la jouer, ou fais-la glisser vers le haut. Un appui long l'affiche en grand.
- Dès que ton doigt se pose sur une carte, les jauges **montrent son effet** : PV retirés à l'ennemi et Armure gagnée.
  La partie claire de ta jauge indique les PV que tu perdras si tu termines ton tour.
- L'icône au-dessus de l'ennemi annonce **son prochain geste** et ses dégâts exacts.
- **Armure** : absorbe les dégâts, et disparaît au début de ton tour. **Épines** : renvoient des dégâts à chaque coup reçu.
- **Fêlure** et **Faiblesse** se comptent en **coups**, pas en tours : chaque coup reçu par une cible fêlée inflige **3 dégâts de plus** et efface une Fêlure ;
  chaque coup porté par un être affaibli inflige **3 dégâts de moins** et efface une Faiblesse. Rien ne s'use avec le temps : le verre cède coup après coup
  (« Fêlure +3 » s'affiche à chaque coup qui en profite). Les attaques en plusieurs coups épuisent vite les charges ; l'intention ennemie annonce chaque coup (« 6+9+6 »).
  Ce sont les deux statuts que le jeu reprenait tels quels de Slay the Spire (+50 % et −25 % pendant des tours) : audit 4.2, avec `G.FEL_HIT` et `G.FAIB_HIT` dans `js/engine.js`.
  Les cartes et reliques du joueur en appliquent une fois et demie plus qu'avant (calibré au bot : victoires inchangées à 2 ou 3 points près) ;
  le Sceptre de plomb (+1 Encre) ne donne plus de Force aux ennemis : il te fêle (3 Fêlure au début de chaque combat) et ta rosace ne garde plus l'Encre dormante.
- Tu portes **3 fioles** au plus à ta ceinture. Touche une fiole pour la boire.
- Après chaque victoire, tu choisis une carte (parfois déjà améliorée). Les élites donnent une relique, les gardiens une relique puissante (à choisir parmi trois, ou aucune). Le dernier gardien met fin à l'ascension.
  Tu récupères tous tes PV entre deux actes.
- Un guide explique les gestes lors de la première partie. Le menu ☰ ouvre un pupitre en bas de l'écran : paquet, animations,
  conseils, compte, sauvegarder et quitter, ou abandonner.

## Sauvegardes et comptes

- La partie est sauvegardée en continu. Si tu quittes (ou si le téléphone ferme l'app), tu reprends **exactement** où tu en étais :
  en plein combat, sur une récompense, chez le marchand… Le bouton « Sauvegarder et quitter » refuse de quitter
  pendant le tour de l'ennemi.
- Les sauvegardes survivent aux mises à jour : les anciennes sont adaptées automatiquement, chaque écriture a une copie
  de secours, et une sauvegarde abîmée n'est jamais effacée (`node tools/test-saves.js` le vérifie).
- **Compte et sauvegarde** (écran titre ou menu ☰) :
  - un **code de transfert** pour passer ta progression d'un appareil à l'autre, sans compte ;
  - des **comptes en ligne** pour synchroniser automatiquement ses appareils. Pour les activer, suis le guide [COMPTES.md](COMPTES.md) (projet Supabase gratuit, une dizaine de minutes).

## Contenu

- **Trois héros**, chacun avec ses cartes et sa relique :
  - **le Chevalier** (36 cartes à gagner, plus 3 de départ) : armure, épines, contre-attaques ;
  - **la Sorcière** (36 cartes à gagner) : la **Brûlure** ronge l'ennemi à chaque tour, à travers l'Armure, et ses sorts s'enchaînent ;
  - **le Saigneur** (36 cartes à gagner) : il **paie en PV** des coups dévastateurs et vole la vie ;
  - **cartes de la rosace et des vitraux** (audit 7.1, 26 cartes : 6 Chevalier, 9 Sorcière, 11 Saigneur) : elles reprennent sous une forme jouable les idées des 17 cartes devenues vitraux, autour de quatre leviers :
    les **cartes doubles** (champ `prism` : Estoc de verre compte aussi comme Technique, Page enluminée comme Pouvoir, Vitrail de sang allume les trois pastilles ; le bandeau de type les nomme),
    l'**Encre dormante versée à la main** (`c.dormantAdd(n)`, plafonnée comme l'Encre gardée), les effets **après l'Éclat** (`c.eclat` : Serment de lumière, Lumière tranchante, Croc de vitrail…)
    et ceux qui **grandissent avec les vitraux sertis** (`c.vitraux()` : Écu serti, Cendre sertie, Suture de plomb, Veine sertie). Écho de verre double la prochaine Attaque ou Technique du tour (état `echoNext`).
    Mesure (bot, 3000 parties, graine fixe) : avec ces cartes dans le tirage, Chevalier 21,1 % (19,0 sans), Sorcière 24,0 % (27,0 sans), Saigneur 27,1 % (23,2 sans) ; aucune n'est hors norme pour `tools/impact.js`. Le bot joue Écho de verre avant une autre carte, pas en dernier.
  - **12 cartes incolores** (coup de sonde, balayage, rosace secrète…) sont proposées aux trois héros, au même titre que leurs propres cartes. Chaque carte a sa composition de vitrail, **unique dans tout le jeu** (audit 8.1) : son motif principal, un second motif selon ce qu'elle fait
    (brûler, soigner, piocher, la rosace…), un cadrage (centré, gros plan incliné, à gauche, à droite, de biais, en blason, sur un sol),
    un ornement dans une seconde teinte (cadre, arche, nimbe, bande, sol, rayons) et le point d'où vient la lumière. La couleur de fond reste
    celle du type et du héros. `G.Art.cardComposition(id)` donne la composition ; `tools/test-content.js` vérifie qu'aucune carte n'en partage
    une autre, et que deux cartes au même motif n'ont jamais le même cadrage avec le même ornement. Les **reliques** sont des silhouettes nettes
    sur fond uni (grandes pièces, plomb épais ; fond clair pour les reliques sombres).
- **Progression entre les parties** : la Sorcière s'éveille après ton premier gardien vaincu, le Saigneur après le troisième.
  Chaque victoire débloque le **palier** suivant (10 paliers de difficulté cumulables, chacun avec un fléau nommé ; les paliers 1 à 3 sont volontairement doux) pour le héros qui l'a remportée.
- **50 ennemis** : 27 ennemis ordinaires, 12 élites, 10 gardiens (dont un caché) et l'Éclat de la Mère, du Rat-moine voleur à Aldric, l'Évêque de verre. Parmi eux :
  - **le Lecteur sans yeux** recopie ta dernière attaque ; **l'Essaim de cierges** vient toujours à trois et te brûle ;
  - nouveaux en 3.0 (audit 7.3), deux ennemis et une élite par acte : acte I, **la Ronce du cloître** (épines : chaque coup
    reçu te blesse), **la Pleureuse des cryptes** (sous la moitié de ses PV, elle se lamente puis frappe fort : à achever
    d'un coup) et **l'Abbesse de cendres** (élite qui te brûle, à travers l'Armure) ; acte II, **le Bedeau de plomb** (se
    cuirasse à chaque coup reçu), **la Quêteuse aux mains vides** (vole ton or et se protège quand elle est blessée) et
    **le Maître de chapelle** (élite qui gagne 1 Force à chaque tour) ; acte III, **l'Encenseur** (glisse des Doutes dans ta
    pioche et brûle), **la Statue-colonne** (cuirassée, annonce un Effondrement) et **le Chancelier de verre** (élite qui
    glisse des Doutes dans ta pioche et, à mi-vie, brise ses sceaux : +3 Force et une couronne d'épines). Chacun a été
    réglé pour coûter au bot autant de PV que les ennemis de son rang (`tools/enemies.js`) ;
  - **la Cloche-qui-pleure** glisse des « Échos » injouables dans ta pioche ;
  - **le Reliquaire ambulant** vole ton or, mais rend une relique de plus s'il tombe vite ;
  - **l'Ange de plomb** se cuirasse à chaque coup reçu ;
  - **la Mère-Verrière**, l'un des trois gardiens possibles de l'acte II, se brise en deux éclats qui se ressoudent s'ils survivent trois tours ;
  - **le Fossoyeur** (acte I) glisse des « Échos » injouables dans ta pioche, et **la Rosace noire** (acte III) te brûle et t'enveloppe de ténèbres ;
  - trois gardiens nouveaux : **la Veuve de cire** (acte I, brûlures et cire qui isole), **le Verrier fou** (acte II, épines de verre et fêlures) et **le Juge de plomb** (acte III, corps de plomb, sentences et malédictions). Chaque acte tire son gardien au sort parmi trois.
- **Vitraux sertis** : les pouvoirs ne sont plus des cartes. Ce sont des vitraux que tu sertis dans ta **rosace** (bouton ✶ en haut de l'écran) :
  **1 alvéole dans l'acte I, 2 dans l'acte II, 3 dans l'acte III**. Un vitrail serti agit **gratuitement au début de chaque combat**.
  On en gagne après le premier combat, contre les élites et les gardiens, parfois après un combat, chez le marchand et dans certains événements.
  Chaque vitrail a **deux niveaux** : l'autel peut le **raviver** ; on peut en changer entre deux combats.
- **Réputation** : tes gestes de **Lumière** (aider, avouer, prier) et d'**Ombre** (voler, piller, mentir) remplissent une jauge de -6 à +6 qui change ce que le monde t'offre
  (Lumière : autels plus généreux, marchand moins cher ; Ombre : plus d'or, une Force de départ).
- **Événements** : plus aucun choix « sans conséquence » ; certains **se répondent** quelques étages plus tard (le pèlerin que tu as aidé ou volé, le pacte signé, le reclus libéré).
  Chaque suite a une issue réservée à ta réputation (2 de Lumière ou 2 d'Ombre), fermée sinon.
- **Règles de l'acte** (audit 4.4) : neuf événements proposent un choix qui change une règle **jusqu'à la fin de l'acte**,
  avec un gain et un prix : Carillon (1 carte de plus par tour, un Doute glissé dans la pioche à chaque combat), Trempe du
  verre (1 Force et 2 Fêlures sur toi), Reflets (1 choix de carte de plus, ennemis à 5 Armure), La carte du cartographe
  (relique d'élite au choix parmi 2, élites à 1 Force de plus), Veillée des cierges (2 Brûlures sur chaque ennemi, 1 sur toi),
  Habits sacrés (6 Armure au premier tour, 25 % d'or en moins), Rosace fêlée (l'Éclat donne +1 Encre et +4 Armure, plus
  d'Encre dormante), Promesse du revenant (3 PV par ennemi vaincu, 3 PV payés à chaque combat), Vœu de silence (+1 Encre au
  premier tour, plus de soin à l'autel). Un drapeau parmi les reliques rappelle la règle en cours (`G.ACT_RULES`,
  `R.addActRule`, `R.actRules`).
- **66 reliques** (dont 10 réservées aux gardiens et 21 propres à un héros), **21 vitraux**, **12 fioles** et **37 événements**.
- **Reliques des héros** (audit 7.2) : 7 par héros, qui ne sortent que pour lui ; 14 sur 21 jouent avec les vitraux sertis,
  la rosace ou l'Éclat. Chevalier : Gorgerin serti (3 Armure par vitrail serti), Fourreau d'or, Étrier d'argent (pastille
  Technique allumée au premier tour), Heaume fendu, Clou de verrier (l'Éclat double ton Armure, au plus +10), Fanal du guet
  (5 Armure quand la rosace s'éveille), Sceau du guet (1 Encre par vitrail ravivé). Sorcière : Soufflet de forge, Chandelle
  d'ambre (1 Encre dormante d'emblée), Mèche de soufre (2 Brûlures à tous par vitrail serti), Prisme de cendre (l'Éclat double
  la Brûlure de la cible), Encrier de braise, Lutrin calciné, Œil de braise. Saigneur : Garrot, Lancette d'argent, Veine de
  plomb, Cilice, Coupe des veilles, Osselet du martyr, Rosace sanglante. Trois nouveaux points d'accroche les portent :
  `eclat` (l'Éclat jaillit), `awake` (la rosace s'éveille), `paid` (tu paies des PV).

## Progression (Grimoire)

Entre deux ascensions, cinq médaillons de verre en bas de l'écran donnent accès à tout :

- **Collection** : cartes, reliques, vitraux, ennemis et fioles rencontrés ;
- **Héros** : choix du porteur, palier, pactes, arbre de compétences et piste de déblocages ;
- **Jouer** (la grande rosace du milieu) : la fiche de l'ascension en cours (acte, étage, PV, or) et « Continuer »,
  ou le porteur choisi et « Nouvelle ascension » ;
- **Succès** ;
- **Profil** : compte et sauvegarde, réglages, statistiques et historique.

En haut, le niveau du héros, son expérience et les points de compétence à dépenser. Pendant une ascension, la barre
disparaît pour laisser toute la place au jeu.

- **Pactes** : avant de partir, signe jusqu'à 3 pactes (9 en tout). Chacun ajoute une contrainte
  (ennemis plus forts, moins d'or, pas de soin à l'autel…) et augmente l'expérience gagnée.
- **Mutateurs** : un seul par ascension, 8 en tout (Verre fin, Main de maître, Banquier, Armée de verre, Paquet épuré, Veillée sanglante, Collectionneur, Sablier pressé). Une règle du jeu change, avec du bon et du moins bon ; chacun rapporte de l'expérience et sa première victoire est un défi coché dans la liste. Les mutateurs se débloquent par des succès.
- **Ascension sans fin** : après le dernier gardien, on peut s'arrêter sur la victoire ou « descendre plus bas » : l'acte I se reforme (PV ×1,4 par boucle, +1 Force par boucle, trois alvéoles de vitraux d'emblée), avec ce qu'on a déjà. La partie ne s'arrête qu'à la défaite ; la victoire est acquise dès la première boucle, et chaque boucle ajoute 10 % d'expérience. Le profil retient la meilleure boucle.
- **Le gardien caché** : rosace complète (trois vitraux sertis dont deux éveillés) au moment de vaincre le dernier gardien, et une fissure s'ouvre sur le **Verrier premier** (300 PV, deux phases). Le vaincre donne la **vraie fin** et débloque la Canne du verrier. Le perdre ne retire pas la victoire. Ni la Verrière du jour ni les boucles n'y mènent.
- **Déblocages** (audit 6.3) : chaque héros a sa piste de 21 déblocages, du niveau 1 au niveau 15 (12 cartes, 7 reliques,
  2 vitraux). Un profil neuf commence avec une réserve plus courte et plus lisible ; chaque niveau y ajoute une ou deux
  pièces. L'écran de fin les montre (« Nouveau dans ta réserve ») et annonce le prochain palier sans le dévoiler (« Prochain
  déblocage au niveau 6 : une carte et une relique ») ; l'onglet Héros affiche toute la piste, la collection dit quel
  niveau ouvre une pièce scellée. Tout se lit dans l'expérience : un héros déjà avancé trouve sa piste ouverte, sans
  migration. La Verrière du jour ouvre toute la réserve (même graine, même contenu pour tous). `G.TRACKS`,
  `Meta.lockedItem`, `Meta.trackNext`.
- **Compétences** : chaque partie rapporte de l'expérience au héros joué (étages, ennemis, élites, gardiens, victoire).
  Chaque niveau (15 au plus) donne un point à placer dans son arbre : 3 branches de 4 compétences. Arbre complet, la
  pastille rouge s'éteint même s'il reste des points (audit 6.2) : les niveaux 13 à 15 n'ouvrent plus que des déblocages.
  On peut tout réinitialiser gratuitement.
  L'arbre donne surtout des **choix**, peu de puissance brute : **Préparatifs** (au départ, échanger une carte de base
  contre une carte commune du héros au choix parmi 3), relance des cartes de récompense une fois par acte, relique d'élite
  au choix parmi 2, relique de gardien au choix parmi 4, vitraux au choix parmi 3, une carte de plus chez le marchand ou
  dans les récompenses, or, fiole, et quelques petits bonus (2 Armure en début de combat d'élite ou de gardien, +3 PV…).
  L'arbre complet ajoute de 8 à 13 points de victoire au bot au palier 0 (second audit 6.1, 1 200 parties par cas :
  Chevalier +10, Sorcière +8, Saigneur +13 ; 14 à 24 en 3.0, 65 à 75 avant la refonte). Les deux nœuds les plus lourds,
  Armurerie (Préparatifs du Chevalier, +12) et Étincelles errantes (1 Brûlure à tous, +9), sont devenus des choix de
  relique de gardien. La CI échoue au-delà de +18. Le correctif de l'Armure de début de combat a rendu Écu renforcé
  effectif, d'où ses 2 Armure réservées aux élites et aux gardiens ;
  `node tools/skills.js 600` le mesure, nœud par nœud, à hasard fixé (SEED=… pour un autre tirage). Il n'agit pas dans la **Verrière du jour**, la même partie pour tous.
- **Cartes transformées** : une carte peut être **bénie** (moins chère, conservée en main, plus forte…)
  à l'autel ou chez le marchand, ou **maudite** (bien plus puissante, mais coûteuse en PV ou épuisée) lors d'événements.
- **Succès** : 24 succès, dont beaucoup débloquent des cartes, des reliques ou des pactes.
- **Collection** : cartes, reliques, ennemis et fioles rencontrés ; ce qui reste à découvrir apparaît en silhouette.
- **Verrière des gardiens et Journal du verrier** : dans la Collection, dix vitraux (un par gardien) se brisent un à un à la première défaite de chaque gardien ; sous eux, 20 pages de récit se remplissent au fil des rencontres, des actes, des victoires et de la vraie fin.
- **Voies de départ** : une fois une partie gagnée avec un héros, deux autres façons de commencer (Voie du rempart ou de la lame, de la braise ou du verbe, du sang vif ou du sacrifice) : deux ou trois cartes du paquet de départ sont remplacées, parfois contre des PV. Se choisissent sur l'écran Jouer.
- **Premier combat guidé** : lors du tout premier combat, la main est choisie pour pouvoir attaquer puis se protéger, et des consignes attendent que tu fasses vraiment chaque geste (attaquer, te protéger, finir le tour). « Conseils » du Profil le rejoue.
- **Statistiques** : générales, par héros, cartes les plus jouées, ennemis les plus vaincus et les plus meurtriers, et les 20 dernières parties.

## Aides en combat

- Touche une carte : elle se redresse en grand et un chiffre net annonce les PV que l’ennemi perdra (ou « Coup fatal »).
- ↶ annule la dernière carte jouée (une fois par tour, pas après une fiole ni une fin de tour).
- Glossaire (menu pause ou Profil) : règles en bref, mots-clés et états.

## Profondeur (v2.4)

- **Fléaux de palier** : chaque palier a un nom (Chair épaisse, Élites enragées, Doute tenace, Autels éteints, Gardiens cuirassés). Ils s'additionnent et sont rappelés dans le menu pause.
- **Améliorations à choix** : à la forge, certaines cartes (17 pour l'instant) offrent deux chemins : renforcée (A) ou variante (B), par exemple Taille+ (10 dégâts) ou Taille vive (8 dégâts, pioche 1). Une variante se déclare dans `js/data-cards.js` par `upB: { name, v, cost?, hp?, text? }` ; les clés `Q A E F W B H` de `v` ajoutent pioche, armure, épines, fêlure, faiblesse, brûlure et soin.
- **Rosace du tour** : trois pastilles (attaque, technique, pouvoir). Les trois jouées dans le même tour : Éclat, +1 Encre.
- **Verrière du jour** : un défi par jour (héros et palier imposés, même carte et mêmes événements pour tous), une seule tentative, série de jours consécutifs. Elle ne débloque pas de palier.
- **Bilan** : à la fin d'une partie, une affiche à partager (image) et un résumé à copier.

## Technique (v2.5)

- **Vitraux en cache** : les images générées sont gardées dans IndexedDB (une copie par version du jeu et par densité d'écran). Au lancement suivant, rien n'est redessiné ; les anciennes copies sont effacées d'elles-mêmes.
- **Interface en six fichiers** : les fichiers `js/ui-*.js` partagent leurs fonctions et leur état par `G.UI.shared`. Un fichier lit en tête ce qu'il emprunte aux fichiers chargés avant lui ; ce qui vient d'un fichier chargé après passe par `S.nom` au moment de l'appel.
- **Vérification automatique** : `.github/workflows/check.yml` lance la syntaxe de tous les scripts, `tools/check-version.js`, `tools/test-saves.js`, un bot d'équilibrage rapide et `tools/e2e.js` (parcours d'interface dans Chromium : combat, annulation, journal, statistiques) à chaque envoi.
- **Main** : disposition en éventail plafonnée à 8 cartes, toutes tiennent sur l'écran (elles se chevauchent si la main est grande) ; toucher une carte la lève et l'agrandit. Un glissement vers le haut joue la carte.
- **Journal du combat** : menu pause → « Journal du combat » (ou touche J) : les derniers tours, ce que chaque coup a fait ; l'annulation retire aussi les lignes annulées.
- **Copier mes statistiques** : en bas de l'onglet Profil, un résumé court et anonyme à coller dans une conversation.
- **Annulation** : refusée quand la pioche vient d'être mélangée (ou qu'un monstre surgit), car le hasard ne se rejouerait pas pareil.
- **Nouveautés** : fenêtre affichée à l'écran titre après une mise à jour (jamais au tout premier lancement) ; texte dans `G.NEWS` de `js/data-events.js`, à compléter à chaque version.

## Profondeur (v2.6)

- **Paliers 6 à 10** : Cœurs de plomb (4 Armure aux ennemis ordinaires), Marchands avides (+20 % de prix, et 7 % de PV de plus aux gardiens), Plaies mal fermées (départ à 90 % des PV ; 85 % jusqu’à la 3.0, mais avec les nouveaux ennemis le pas du palier 7 au palier 8 divisait les victoires de la Sorcière par 1,6 en moyenne, et par plus de deux sur certains tirages), Gardiens furieux (+1 Force à mi-vie), Dernier verre (second Doute ; il ajoutait aussi 10 % de PV aux ennemis, ce qui divisait encore les victoires par deux à quatre). `R.FLEAUX` dans `js/engine.js` : un fléau de plus = un palier de plus.
- **Pente des paliers** : le renfort des gardiens monte par marches (+7 % de PV aux paliers 5 et 7, +1 Force à mi-vie au palier 9) au lieu de +20 % de PV et 1 Force d'un coup au palier 5, qui divisait les victoires du bot par 4 à 6,5. `node tools/paliers.js 1000` mesure le taux de victoire du bot à chaque palier (hasard reproductible) ; la CI échoue si un palier divise par plus de deux celui du précédent et que la chute dépasse nettement le hasard (z > 3).
- **Gardiens à deux phases** : à mi-vie, un gardien passe à `phase2` (nouveaux coups et nouvel enchaînement, déclaré dans `js/data-enemies.js` par `phase2: { cry, buff, moves, ai }`). La Mère-Verrière garde son éclatement.
- **Éclat au choix** : +1 Encre ou +4 Armure (le moteur attend le choix quand `askEclat` est activé ; sans interface, +1 Encre).
- **Variantes pour toutes les cartes** : chaque carte non maudite a un `upB`. Un test de `tools/test-saves.js` refuse toute carte sans variante ou dont le texte cite une valeur absente.
- **Contenu** : le Sanctuaire gagne le Chantre sans voix, l'Ostensoir vivant, le Confessionnal hanté et l'Orgue des damnés (élite) ; quatre fioles (Brume d'argent, Soufre pur, Sang de martyr, Sablier fêlé).
- `PALIER=7 node tools/balance.js 300 chevalier` mesure le bot à un palier donné.

## Lumière (v2.7)

- **Sertissage** : le vitrail qu'on glisse dans la rosace s'allume (éclat, halo, anneau, vibration) ; retirer ne joue rien.
- **Carte holographique** : au survol (souris) ou au toucher, un reflet irisé et une légère inclinaison suivent le pointeur sur la carte levée. Désactivé par « Animations réduites ».
- **Verrières d'événements** : `SCENES` dans `art.js` associe à chaque événement une composition de motifs et de figures (`[nom, x, y, taille]`, préfixe `F:` pour une figure). `render` accepte `o.scene`.
- **Introduction** : trois écrans au tout premier lancement (`UI.maybeNews` → `openIntro`), drapeau `settings.intro` ; revoir via Menu → Introduction. « Déjà vu » (`settings.seen`) n'est noté qu'à la fin de l'introduction ou sur « Passer » : coupée par un rechargement, elle revient (audit 1.4).
- **Dernier choix retenu** : l'accueil rouvre sur le dernier héros choisi et sur le palier choisi pour chacun (`settings.lastHero`, `settings.palierBy`) ; un palier qui vient de s'ouvrir devient le choix suivant (audit 1.5).

## Animations et retours

Les coups ont trois forces (léger, normal, lourd) : plus le coup est fort, plus la verrière tremble, et au-delà de 15 dégâts tout l'écran.
Chaque retour est calé sur l'importance du coup, au même endroit du code (`hitTier`, `IMPACT_STOP` dans `js/ui-combat.js`, audit 3.3) :

| Coup | Dégâts | Secousse | Son | Vibration | Pause d'impact |
|---|---|---|---|---|---|
| léger porté | moins de 7 | vitrail ×0,45, 0,2 s | impact faible | 10 ms | — |
| normal porté | 7 à 14 | vitrail ×1, 0,28 s | impact moyen | 20 ms | — |
| lourd porté | 15 et plus | vitrail ×1,9, 0,4 s, écran ×0,5 | impact fort | 30-30-50 ms | 70 ms |
| coup fatal | tout | au moins « normal », écran ×0,5 | impact, puis verre brisé | au moins 20 ms | 90 ms |
| reçu | moins de 7 / 7 à 14 / 15 et plus | écran ×0,5 / ×1 / ×1,6 | selon la force | 20 / 20 / 30-30-50 ms | 60 ms (lourd) |

Pendant la pause d'impact, le vitrail frappé reste figé et éclairé, puis tremble ; les effets suivants attendent d'autant.
Aucune pause ni secousse avec les animations réduites. Ces réglages n'ont pas encore été vérifiés en filmant un tour sur un vrai téléphone. Menu pause ou Profil > **Animations** : normales, rapides, ou réduites (ni secousses ni décor animé ; suit aussi le réglage « réduire les animations » du système). Apparence > **Vibrations** (appareils qui le permettent). La carte se dévoile nœud par nœud, les récompenses arrivent une à une, et la carte choisie reçoit un reflet.

**Messages** : messages et bandeaux de succès passent par une seule file, un à la fois, texte entier ; chacun se pose là où il ne
couvre ni une boîte de dialogue, ni une consigne, ni la barre du haut, ni la main (un message attend au plus 2,5 s une place libre,
un bandeau attend qu'elle se libère). Les déblocages d'une ascension (héros éveillé, succès, palier) sont réunis sur l'écran de fin.

**Fluidité** : la boucle d'effets s'endort quand rien ne vole (aucun éclat, aucune étincelle) ; les poussières de lumière,
dessinées 20 fois par seconde, sont coupées en combat et quand les animations sont réduites ; sur téléphone, le canevas
des éclats est limité à une densité de 1,5 ; les vitraux générés sont servis en adresses `blob:` (le PNG reste dans le
cache durable), ce qui évite de réanalyser des centaines de kilo-octets de texte à chaque nouvel affichage de la main.
`node tools/perf.js [adresse d'une autre version]` mesure un combat au doigt sur un iPhone 14 simulé, processeur ralenti ×4,
sans GPU (`PERF_CPU`, `PERF_GPU=1`), et compare au besoin deux versions sur la même machine. La CI échoue au-delà de 50 %
d'images lentes : un seuil large, les machines de la CI n'étant pas un téléphone ; rien ne remplace une mesure sur un vrai
Android d'entrée de gamme.

## Son

Musique et bruitages sont **synthétisés par le jeu** (Web Audio) : aucun fichier son, rien à télécharger, le jeu reste jouable hors ligne.

- **Musique** : un thème par acte (les Cryptes en la mineur à la harpe, la Nef en mi phrygien au chœur, le Sanctuaire en fa lydien aux cloches),
  une variante plus vive pour les combats et les élites, un thème propre à chacun des **dix gardiens**, et le thème de l'écran d'accueil.
- **Bruitages** : une quarantaine (carte jouée selon son type, impact selon la force du coup, coup encaissé par l'Armure, Armure gagnée,
  Fêlure, Brûlure, verre brisé, Éclat, or, achat, porte, fin du tour, victoire, défaite, fiole, relique…), calés sur les effets visuels.
- Réglages > **Son** (menu pause ou onglet Profil) : volume de la musique et volume des effets, chacun Coupé, Bas, Moyen ou Fort.
- Le son démarre au premier toucher (règle des navigateurs) et se suspend quand l'app passe en arrière-plan.
  Sur iPhone (Safari 17 et plus), la session audio est « ambiante » : le son suit le bouton silencieux et ne coupe pas la musique d'une autre application.
- `node tools/audio-check.js --verbose` rend chaque bruitage et chaque thème hors ligne dans Chromium et vérifie qu'aucun n'est muet ni ne sature,
  et que la musique reste sous les effets. Les niveaux de chaque son (`LEVEL` dans `js/audio.js`) ont été calés avec cet outil.

## Apparence

Réglages > **Apparence** (menu pause ou onglet Profil) : ambiance **Nef de nuit** (sombre, à la bougie : par défaut depuis la 3.0, audit 8.2, et base des captures de boutique) ou **Verrière de jour** (claire, option de confort ; les joueurs qui l'avaient la gardent), couleur d’accent du thème de jour (rubis, cobalt, émeraude, améthyste, ambre) et police des titres (DM Serif, Fraunces, Gothique). Les choix sont gardés sur l’appareil.

**Lisibilité (2.12)** : en combat, chaque carte de la main porte une puce de valeur clé (épée = dégâts après bonus, bouclier = armure, ×2 pour les coups multiples) visible même quand les cartes se chevauchent ; l'Encre et les piles (Pioche, Défausse) sont nommées ; la carte de l'acte étiquette les salles accessibles ; au premier lancement l'accueil masque Palier, Pactes, Voie et la Verrière du jour jusqu'à la première ascension terminée.

**Taille des textes (audit 2.2)** : aucun texte d'interface sous 13 px (12 px pour les compteurs : PV des ennemis groupés,
pastilles de nombre). Le texte des cartes suit leur taille : sur un iPhone 14, de 8 à 13 px selon sa longueur dans la main et
les grilles, un peu plus sur la carte levée (×1,15), en entier sur la carte en grand (appui long). Apparence > **Grands textes**
agrandit les cartes (main, grilles à deux colonnes, carte en grand), les infobulles, les conseils et les messages : le texte
des cartes atteint alors 12,5 à 13 px sur un iPhone 14 ; sur un iPhone SE (4,7 pouces), la main reste à 116 px de large
(11,4 px de texte, 13 px sur la carte levée) pour laisser la place aux ennemis. Sur les petits écrans, les noms des salles
voisines s'écartent pour ne pas se chevaucher, et l'invite « Touche encore pour jouer » se pose au-dessus des barres de vie.

**Fin de tour automatique** (réglage Apparence, activé par défaut) : après une carte jouée, s’il ne reste aucune carte jouable (plus d’Encre), le tour se termine seul après un court délai. Le bouton « Annuler » reste utilisable pendant ce délai ; la fin de tour n’est jamais automatique au début d’un tour ni pendant le premier combat guidé.

## Langues

Le jeu existe en **français** (langue d'origine) et en **anglais**. Au premier lancement il suit la langue de l'appareil
(français pour un appareil en français, anglais sinon) ; Réglages (menu pause ou onglet Profil) > **Langue** change de langue
et recharge la page (la partie en cours est gardée, et un combat reprend là où il en était).

- Le texte français sert de clé : `T('Nouvelle ascension')`, ou ``L`${n} cartes` `` pour un texte avec des valeurs (clé `{0} cartes`).
  Les données (cartes, ennemis, reliques, événements, états, héros…) sont traduites au chargement, avant que le moteur ne compose ses textes.
- Une langue = un fichier `js/lang/<code>.js` : `G.I18N.add('en', { 'texte français': 'English text', … })`, chargé dans `index.html`
  et précaché dans `sw.js`, puis déclaré dans `NAMES` (`js/i18n.js`). Une traduction garde les marques de carte (`{d}`, `{b}`, `{n}`…),
  peut omettre les `{0}` qui ne servent qu'aux accords du français (pluriels, articles), et n'en ajoute pas.
- `node tools/i18n-check.js en` : chaque texte du code et des données a sa traduction, aux marques correctes (échoue sinon).
  `--todo` écrit les textes manquants, prêts à traduire ; `--keys` les liste tous en JSON.
- `node tools/i18n-play.js en [dossier]` : parcourt 40 écrans dans Chromium en anglais (titre, onglets, menus, carte, combat, récompense,
  marchand, autel, événements, gardien, fin de partie, fin d’essai) et échoue si un texte français reste visible ou si une clé manque ;
  il pose aussi chaque carte, normale et améliorée, dans les deux thèmes à la taille de la collection et vérifie que son texte tient
  dans le cadre et son nom sur sa ligne (`node tools/i18n-play.js fr` fait cette vérification en français). Avec un dossier, il garde une capture par écran.
- Les textes des cartes prennent la plus grande taille qui tient (quatre paliers, mesurés sur la police du thème) :
  une langue aux mots plus longs reste lisible sans toucher à la mise en page.
- Les Nouveautés ne s'affichent dans une autre langue que pour les versions entièrement traduites.
- La traduction anglaise est un premier jet : elle doit être relue par un joueur natif, habitué au genre.

## Éditions, boutiques et bilans de partie

Le positionnement (pitch), le modèle d'achat et le protocole de tests sont dans [docs/MARCHE.md](docs/MARCHE.md) (audit 10.1 à 10.3).

- **Éditions** (`js/config.js`, `GRIMOIRE_EDITION.kind`) : `complete` par défaut (tout le jeu, comme jusqu'ici) ; `essai` pour les
  applications mobiles (l'acte I offert, puis un achat unique débloque la suite, et l'ascension reprend là où elle s'était arrêtée) ;
  `demo` pour Steam (l'acte I, puis un bouton vers la liste de souhaits). `?edition=essai` ou `?edition=demo` dans l'adresse les fait
  essayer dans le navigateur.
- `js/platform.js` lit le pont natif `window.GrimoireNative` (achat, restauration, succès Steam, liens) ; sans lui, rien ne change.
  `node tools/edition.js <complete|essai|demo> <dossier>` prépare une copie du jeu pour une enveloppe.
- `desktop/` (Electron et Steam) et `mobile/` (Capacitor, achat intégré) : squelettes **non testés**, à lancer sur de vraies machines ;
  leurs README disent ce qui reste à faire.
- **Bilans anonymes** (Réglages) : désactivés par défaut. Acceptés, ils notent à la fin de chaque partie le héros, le palier, la salle
  et l'ennemi de la défaite, les cartes, reliques et vitraux pris, sans rien qui identifie le joueur. Ils restent sur l'appareil
  (copiables pour les tests filmés) et ne sont envoyés que si `GRIMOIRE_TELEMETRY.url` est réglée. `node tools/reports.js bilans.json`
  les résume.

## Structure

```
index.html, style.css   écrans et style (thème Nuit, par défaut = style.css seul)
theme.css               thème « Verrière de jour » (au choix), activé par html[data-theme='jour']
fonts/                  polices (DM Serif Display, DM Sans, Fraunces, EB Garamond, Grenze, Grenze Gotisch), hébergées ici
js/i18n.js              langues : détection, T() et L`…`, traduction des données au chargement
js/lang/en.js           dictionnaire anglais (texte français → texte anglais)
js/data.js              cœur : héros, états, enchantements, calcul du coût et du texte des cartes
js/data-cards.js        les cartes (146 dont 12 incolores et 17 devenues vitraux, et 3 malédictions)
js/data-enemies.js      ennemis et listes par acte
js/data-world.js        reliques, fioles, vitraux
js/data-events.js       événements et Nouveautés (`G.NEWS`)
js/engine.js            partie en cours, carte, vitraux, réputation, règles de combat, sauvegardes et migrations
js/meta.js              expérience, compétences, pactes, succès, collection, statistiques
js/cloud.js             comptes en ligne (Supabase) et synchronisation
js/config.js            adresse et clé publique du projet Supabase (vides = sans compte), édition du jeu, adresse des bilans anonymes
js/platform.js          édition (complète, essai, démo), achat unique, pont natif (Steam, mobile), bilans de partie anonymes
js/art.js               générateur de vitraux (Voronoï, plomb, grisaille, motifs et figures)
js/fx.js                éclats de verre (pré-découpés), étincelles, poussières, transition en rosace
js/audio.js             son : bruitages et musique synthétisés (Web Audio), volumes musique et effets
js/ui-core.js           interface : icônes, écrans, infobulles, cartes, barre du haut, menus et réglages (crée `UI.shared`)
js/ui-home.js           accueil et onglets, vitraux, carte des portes
js/ui-combat.js         combat : main en éventail, gestes, tour des ennemis
js/ui-shop.js           récompenses, autel, marchand, événements
js/ui-deck.js           paquet, choix de carte, forge
js/ui-end.js            fin de partie, clavier et manette, démarrage
tools/balance.js        un bot joue des centaines de parties pour mesurer la difficulté
tools/enemies.js        PV perdus par combat avec le paquet de départ
tools/eclat.js          fréquence de l'Éclat de la rosace (pour 100 combats), mesurée par le bot : node tools/eclat.js 300
tools/premier-eclat.js  combat où vient le premier Éclat (profil neuf ; premier combat joué comme le combat guidé, GUIDE=0 sans) : node tools/premier-eclat.js 300
tools/paliers.js        taux de victoire du bot à chaque palier, et chutes de plus de moitié : node tools/paliers.js 1000
tools/impact.js         poids de chaque carte et relique (le bot en part avec, contre sans) : node tools/impact.js all 500, à chaque version
tools/skills.js         poids de l'arbre de compétences (bot, nœud par nœud et arbre complet) : node tools/skills.js 600
tools/make-icons.js     icônes de l’application
tools/perf.js           fluidité d'un combat au doigt (téléphone simulé, processeur ralenti) : node tools/perf.js [autre version]
tools/test-saves.js     vérifie la migration des sauvegardes, le code de transfert et le rejet des données piégées
tools/mock-supabase.js  faux serveur Supabase pour tester les comptes
tools/bump.js           numéro de version (à lancer avant chaque publication : node tools/bump.js X.Y.Z)
tools/test-content.js    vérifie que chaque carte, relique, vitrail, ennemi et événement est complet (motifs, états, coups) et que chaque choix d’événement s’exécute
tools/e2e.js            parcours d’interface dans Chromium (Playwright) : node tools/e2e.js
tools/check-version.js  vérifie que le numéro de version est le même partout et que chaque script est précaché
tools/i18n-check.js     traductions complètes et marques correctes : node tools/i18n-check.js en (--todo : textes à traduire)
tools/i18n-play.js      parcours d’interface dans une langue (textes oubliés, cartes qui débordent, variantes B comprises) : node tools/i18n-play.js en
tools/edition.js        copie du jeu dans une édition donnée, pour une enveloppe native : node tools/edition.js demo desktop/app
tools/reports.js        résumé des bilans de partie anonymes (tests filmés, serveur) : node tools/reports.js bilans.json
tools/actionlint.sh     valide les workflows GitHub (actionlint épinglé) ; un workflow au YAML invalide ne se lance pas, la CI ne peut donc pas le signaler elle-même
.githooks/pre-push      avant chaque envoi : workflows, syntaxe des scripts, version ; à activer une fois : git config core.hooksPath .githooks
desktop/, mobile/       enveloppes Steam (Electron) et mobiles (Capacitor), squelettes non testés
docs/MARCHE.md          pitch, modèle d'achat, protocole de tests filmés, démo de Next Fest
.github/workflows/      vérifications automatiques à chaque envoi (syntaxe, version, sauvegardes, bot, interface)
```

Équilibrage : `node tools/balance.js 500 chevalier` (ou `sorciere`, `saigneur`). Le bot simple gagne de 23 à 32 % de ses parties sans passer par le marchand ni boire de fiole.
Il joue par défaut en **vétéran** (toute la piste de déblocages ouverte) ; `NEWBIE=1` le fait jouer avec un profil neuf. Sur 1 500 parties
par héros : vétéran, Chevalier 26,5 %, Sorcière 23,7 %, Saigneur 31,3 % ; profil neuf, Chevalier 28,7 %, Sorcière 34,9 %, Saigneur 23,3 %.
La Sorcière neuve gagne plus que la vétérane parce que ses trois rares scellées (Écho de verre, Grimoire ouvert, Constellation)
desservent le bot, qui prend toujours la carte la plus rare ; ces trois rares sont à revoir. Correctif de la 3.0 : l'Armure gagnée au
début du combat (Écu de saphir, Écu renforcé, Gourde du verrier, Canne du verrier) disparaissait dès le premier tour ; elle tient
désormais jusqu'au premier coup ennemi. L'Écu de saphir passe de 6 à 4 Armure et le Chevalier de 96 à 92 PV pour compenser
(avec 6 Armure et 96 PV, il montait à 37 %). Le bot croise une meute rude par acte, et l'outil affiche
les **PV perdus par salle** (moyenne, part des PV max, part des salles qui coûtent plus d'un quart des PV max, défaites) pour suivre
la courbe de tension (audit 4.3) : combat ordinaire 9 à 21 % des PV max, meute rude 17 à 28 %, élite 27 à 36 %, gardien 29 à 57 %.
**Gardien imposé** : `ONLY=veuveCire node tools/balance.js 1500 chevalier` force ce gardien (ou cet ennemi, cette élite) dans son acte.
Gardiens d'un même acte (audit 5.3, Chevalier, 1 500 parties par gardien imposé, défaites face au gardien rapportées aux parties
qui l'atteignent) : acte I, Veuve de cire 3,5 %, Mère des Os 2,3 %, Fossoyeur 0,6 % (la Veuve en causait 12,6 %) ; acte II, de
30,5 à 34,3 % (le Chœur Brisé en causait 47 %) ; acte III, de 55,6 à 62,6 % (le Juge de plomb en causait 82 %). Réglages : Veuve de cire
82 PV au lieu de 96, Bûcher à 1 Brûlure, Étreinte à 10 ; Chœur Brisé, Unisson à 20 ; Juge de plomb, une seule Sentence (9 × 2)
par cycle, Verdict 22, Exécution 26 ; et des gardiens des actes II et III un peu moins solides (de 4 à 10 %), pour compenser les meutes rudes.
**Défaites hors gardiens** (second audit 4.2) : `balance.js` affiche la part des défaites subies ailleurs que devant un gardien, et
`HORS_GARDIENS_MIN=20` le fait échouer en dessous de 20 % (contrôle de la CI, 1 500 parties par héros). Pour que le chemin compte, une part
du danger du dernier gardien passe aux élites et aux meutes rudes : PV ×1,05 et dégâts ×1,03 à l'acte II, PV ×1,1 et dégâts ×1,06 à
l'acte III (`G.PRESSURE`), et les gardiens de l'acte III perdent 12 % de PV (`G.LAST_BOSS_HP`). Sur 5 000 parties par héros, les défaites
hors gardiens passent de 26,4 % à 34,6 % (Chevalier 16,5 → 25,1 %, Sorcière 34,8 → 41,2 %, Saigneur 27,8 → 37,3 %), pour des victoires
presque inchangées (Chevalier 22,7 → 23,3 %, Sorcière 21,7 → 20,0 %, Saigneur 21,3 → 22,8 %). Essais : `PRESSURE="2:1.05:1.03,3:1.1:1.06" LAST_BOSS_HP=0.88`.
Rosace : `node tools/eclat.js 300` compte les Éclats pour 100 combats et la part des combats qui en ont au moins un, héros par héros, à hasard fixé (avec les cartes de la rosace de l'audit 7.1 : Chevalier 54 Éclats pour 100 combats, 34 % des combats ; Sorcière 56, 41 % ; Saigneur 96, 52 %, dont les PV payés nourrissent la rosace ; 7 à 13 Éclats pour 100 combats avant l'Encre dormante). La CI suit la cible de l'audit (4.1), un Éclat dans 40 à 60 % des combats, avec une marge parce que le bot ne vise pas l'Éclat : de 30 à 65 % des combats, et de 35 à 120 Éclats pour 100 combats. `ECLAT_HIDE=id,id` retire des cartes du tirage pour voir celles qui rendent l'Éclat trop facile.
Objets : `node tools/impact.js all 500` donne au bot une carte de plus dans son paquet de départ (ou une relique ; une relique de gardien au début de l'acte 2, quand on peut l'obtenir) et compare son taux de victoire à la référence. Au-delà de +25 points ou sous −5, l'objet est remesuré sur 2 000 parties ; s'il reste hors norme, il est à reprendre. `IMPACT_ONLY=id,id` ne mesure que ces objets, `IMPACT_ACT=2` donne l'objet au début de l'acte 2 (cartes qui demandent un paquet déjà construit). À relancer à chaque version (`tools/bump.js` le rappelle). Bilan de la 3.0 : onze reliques au-delà de +25 points (Canne du verrier jusqu’à +38) ; sous −5, Tourbillon, Balayage, Braise en veille et Grimoire ouvert, des cartes de zone ou à effet différé que le bot joue mal. Second audit (5.1) : les onze reliques sont affaiblies (Canne du verrier sans Armure, une goutte un tour sur deux ; Trinité 1 Encre et 1 carte ; Mortier de plomb et Lanterne sourde 1 Armure ; Cendre bénite 1 Faiblesse ; Ex-voto 8 PV ; Osselet du martyr 2 PV ; Mèche de soufre 1 Brûlure par vitrail ; Bastion de verre 4 Armure ; Ostensoir −12 PV max ; Grimoire scellé 4 Doutes). `IMPACT_CHECK=1 node tools/impact.js relics 500` passe ensuite pour les trois héros (la plus forte, l’Armure de verre pour le Chevalier, remesurée à +22,4 ; l’Ex-voto pour la Sorcière à +20,3) et la pente des paliers aussi, sans retoucher les hauts paliers. Le workflow « Poids des reliques » relance cette mesure chaque lundi et à chaque changement de version.
