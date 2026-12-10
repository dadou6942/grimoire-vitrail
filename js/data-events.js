/* Grimoire de Vitrail — données : les événements et les nouveautés */
(function (G) {
  'use strict';
  const { T, L } = G;

  // ------------------------------------------------------------------ règles de l'acte (audit 4.4)
  // Posées par un choix d'événement, elles valent jusqu'à la fin de l'acte : un gain et un prix, qui changent la façon
  // de jouer chaque combat. Mêmes crochets que les reliques (combatStart, turnStart, enemyKilled, drawMod, goldMul…).
  const foes = (c, f) => c.alive().forEach(f);
  const ACT_RULES = {
    carillon: { name: 'Carillon', desc: 'Tu pioches 1 carte de plus par tour. Chaque combat glisse un Doute dans ta pioche.', drawMod: 1, combatStart: (c) => c.pile.splice(Math.floor(c.rng() * (c.pile.length + 1)), 0, G.newCard('doute')) },
    trempe: { name: 'Trempe du verre', desc: 'Chaque combat commence avec 1 Force et 2 Fêlures sur toi.', combatStart: (c) => (c.self('force', 1), c.self('fel', 2)) },
    reflets: { name: 'Reflets', desc: 'Chaque récompense de carte propose 1 choix de plus. Les ennemis commencent chaque combat avec 5 Armure.', rewardChoices: 1, combatStart: (c) => foes(c, (e) => (e.block += 5)) },
    cartographe: { name: 'La carte du cartographe', desc: 'Les élites te laissent choisir leur relique parmi 2, mais commencent avec 1 Force de plus.', eliteChoice: 1, combatStart: (c) => foes(c, (e) => e.def.elite && (e.st.force = (e.st.force || 0) + 1)) },
    veillee: { name: 'Veillée des cierges', desc: 'Chaque combat commence avec 2 Brûlures sur chaque ennemi, et 1 sur toi.', combatStart: (c) => (foes(c, (e) => (e.st.brulure = (e.st.brulure || 0) + 2)), c.self('brulure', 1)) },
    habits: { name: 'Habits sacrés', desc: 'Chaque combat commence avec 6 Armure. Tu gagnes 25 % d’or en moins.', goldMul: -0.25, turnStart: (c) => c.turn === 1 && c.block(6) },
    rosaceFelee: { name: 'Rosace fêlée', desc: 'L’Éclat donne à la fois +1 Encre et +4 Armure. L’Encre dormante ne se dépose plus.', eclatBoth: 1, noDormant: 1 },
    revenant: { name: 'Promesse du revenant', desc: 'Chaque ennemi vaincu te soigne 3 PV. Chaque combat commence par une perte de 3 PV.', enemyKilled: (c) => c.heal(3), combatStart: (c) => c.p.hp > 3 && c.payHp(3) },
    silence: { name: 'Vœu de silence', desc: '+1 Encre au premier tour de chaque combat. Les autels ne soignent plus.', noAltarHeal: true, turnStart: (c) => c.turn === 1 && c.gainInk(1) },
  };
  G.ACT_RULES = ACT_RULES;

  // ------------------------------------------------------------------ événements
  // Chaque choix coûte quelque chose et rapporte quelque chose : plus aucune sortie « il ne se passe rien ».
  // rep : +1 = geste de Lumière, -1 = geste d'Ombre (la réputation change ce que le monde t'offre).
  // Les suites (requires) répondent à un choix passé, quelques étages plus tard.
  const EVENTS = [
    {
      id: 'reliquaireVerre', title: 'Le Reliquaire de verre', art: 'chalice', pal: 'saphir',
      text: 'Sous une cloche de cristal, un coussin de velours attend une offrande. La lumière y tombe en colonne, comme sur un saint.',
      choices: [
        { label: 'Y déposer une carte', detail: 'Bénis une carte de ton choix.', rep: 1, act: (R) => R.chooseEnchant('bless') },
        { label: 'Briser la cloche', detail: 'Gagne 45 or. Perds 6 PV.', rep: -1, act: (R) => (R.gainGold(45), R.hurt(6), T('Le cristal chante en éclatant. Les éclats te mordent la main.')) },
      ],
    },
    {
      id: 'forgeNoire', title: 'La Forge noire', art: 'flame', pal: 'nuit',
      text: 'Un four où brûle un feu sans couleur. Ce qu’on y trempe en ressort plus fort, et plus avide.',
      choices: [
        { label: 'Tremper une carte', detail: 'Maudis une carte : plus puissante, mais avec un prix.', rep: -1, act: (R) => R.chooseEnchant('curse') },
        { label: 'Remplir une fiole de feu noir', detail: 'Perds 5 PV. Gagne un Feu grégeois (ou 25 or si ta ceinture est pleine).', act: (R) => (R.hurt(5), R.addPotion('feu') ? T('Le feu sans couleur se laisse enfermer, à regret.') : (R.gainGold(25), T('Ta ceinture est pleine : le forgeron rachète le feu pour 25 or.'))) },
      ],
    },
    {
      id: 'confessionnal', title: 'Le Confessionnal', art: 'hand', pal: 'nuit',
      text: 'Derrière la grille de bois, quelqu’un respire. Une voix sans âge murmure : « Dis-moi ce que tu portes, et je t’en délivrerai. »',
      choices: [
        { label: 'Avouer', detail: 'Perds 6 PV. Retire une carte de ton paquet.', rep: 1, act: (R) => R.hurt(6) || R.chooseRemove() },
        { label: 'Mentir', detail: 'Gagne 30 or (la voix paie les beaux mensonges). Ajoute un Doute à ton paquet.', rep: -1, act: (R) => (R.gainGold(30), R.addCard('doute'), T('La voix rit, longtemps, et glisse une bourse sous la grille.')) },
      ],
    },
    {
      id: 'fontaine', title: 'La Fontaine de cire', art: 'chalice', pal: 'ambre',
      text: 'Une vasque déborde de cire tiède. Elle a la couleur du miel et l’odeur des cierges éteints.',
      choices: [
        { label: 'S’y baigner les mains', detail: 'Soigne 20 PV.', act: (R) => R.heal(20) && T('La chaleur remonte jusqu’au cœur.') },
        { label: 'Fouiller le fond', detail: 'Gagne une relique. Ajoute un Doute à ton paquet.', act: (R) => (R.gainRandomRelic(), R.addCard('doute'), T('Tes doigts se referment sur quelque chose de froid.')) },
      ],
    },
    {
      id: 'orgue', title: 'L’Orgue silencieux', art: 'tower', pal: 'or',
      text: 'Les tuyaux montent dans l’ombre comme une forêt d’argent. Les touches sont tachées de sang séché.',
      choices: [
        { label: 'Jouer', detail: 'Perds 7 PV. Améliore 2 cartes au hasard.', act: (R) => (R.hurt(7), R.upgradeRandom(2)) },
        { label: 'Écouter le silence', detail: 'Soigne 8 PV.', rep: 1, act: (R) => R.heal(8) && T('Le silence, parfois, guérit.') },
      ],
    },
    {
      id: 'gisant', title: 'Le Gisant', art: 'sword', pal: 'os',
      text: 'Un chevalier de pierre dort sur son tombeau, les mains jointes sur une épée qui, elle, n’est pas de pierre.',
      choices: [
        { label: 'Prendre l’épée', detail: 'Perds 10 PV. Gagne une carte rare.', rep: -1, act: (R) => (R.hurt(10), R.gainRandomCard('r')) },
        { label: 'Prier à ses côtés', detail: 'Soigne 12 PV.', rep: 1, act: (R) => R.heal(12) && T('Il te semble l’entendre respirer.') },
      ],
    },
    {
      id: 'vitrailPleure', title: 'Le Vitrail qui pleure', art: 'eye', pal: 'saphir',
      text: 'Le visage d’une sainte, sur le vitrail, verse des larmes de verre bleu qui s’amassent au sol.',
      choices: [
        { label: 'Recueillir les larmes', detail: '+6 PV maximum.', rep: 1, act: (R) => (R.addMaxHp(6), T('Elles ont le goût du sel et de la pluie.')) },
        { label: 'Briser le vitrail', detail: 'Gagne 75 or. Ajoute une Plaie à ton paquet.', rep: -1, act: (R) => (R.gainGold(75), R.addCard('blessure'), T('Le verre te mord en tombant.')) },
      ],
    },
    {
      id: 'pelerin', title: 'Le Pèlerin', art: 'feather', pal: 'nuit',
      text: 'Un vieil homme sans yeux tend une main ouverte. « Une pièce, voyageur, et je te dirai ce que j’ai vu avant de perdre la vue. »',
      choices: [
        { label: 'Donner 40 or', detail: 'Gagne une relique.', cond: (R) => R.run.gold >= 40, rep: 1, act: (R) => (R.gainGold(-40), R.gainRandomRelic(), R.setFlag('pelerin', 'aide'), T('Il te glisse un objet dans la paume. « Je me souviendrai de toi. »')) },
        { label: 'Lui prendre sa bourse', detail: 'Gagne 35 or. Perds 7 PV : il n’est pas si faible.', rep: -1, act: (R) => (R.gainGold(35), R.hurt(7), R.setFlag('pelerin', 'vol'), T('Sa canne te frappe aux côtes. Tu t’enfuis, la bourse en main. Il crie un nom, le tien.')) },
      ],
    },
    {
      id: 'cloches', title: 'La Chambre des cloches', art: 'bell', pal: 'ambre',
      text: 'Des cordes pendent du plafond, chacune reliée à une cloche invisible. L’une d’elles est tressée d’or.',
      choices: [
        { label: 'Tirer la corde d’or', detail: '50 % : une relique. 50 % : perds 12 PV.', act: (R) => (Math.random() < 0.5 ? (R.gainRandomRelic(), T('Un tintement clair. Quelque chose tombe à tes pieds.')) : (R.hurt(12), T('Le bourdon s’abat. Tes oreilles saignent.'))) },
        { label: 'Tirer une corde ordinaire', detail: 'Gagne 20 or, sans risque.', act: (R) => (R.gainGold(20), T('Une cloche sourde, et quelques pièces dans le creux de la corde.')) },
        { label: 'Sonner le carillon entier', detail: 'Jusqu’à la fin de l’acte, tu pioches 1 carte de plus par tour, mais chaque combat glisse un Doute dans ta pioche.', act: (R) => R.addActRule('carillon') },
      ],
    },
    {
      id: 'bibliotheque', title: 'La Bibliothèque engloutie', art: 'book', pal: 'emeraude',
      text: 'L’eau monte jusqu’aux genoux. Sur les étagères, des grimoires gonflés d’humidité murmurent leurs pages.',
      choices: [
        { label: 'Lire', detail: 'Choisis 1 carte parmi 5.', act: (R) => R.chooseCard(5) },
        { label: 'Dormir', detail: 'Soigne 15 PV.', act: (R) => R.heal(15) && T('Tu rêves de lettres enluminées.') },
      ],
    },
    {
      id: 'pacte', title: 'Le Pacte', art: 'skull', pal: 'rubis',
      text: 'Sur un lutrin, un parchemin et une plume trempée dans quelque chose de trop rouge pour être de l’encre.',
      choices: [
        { label: 'Signer', detail: 'Gagne 120 or. Ajoute 2 Doutes à ton paquet.', rep: -1, act: (R) => (R.gainGold(120), R.addCard('doute', false, 2), R.setFlag('pacte', 'signe'), T('Ton nom brûle un instant, puis disparaît. Quelqu’un, quelque part, vient de le lire.')) },
        { label: 'Brûler le parchemin', detail: 'Perds 6 PV (la flamme est rouge aussi). Améliore une carte de ton choix.', rep: 1, act: (R) => (R.hurt(6), R.chooseUpgrade()) },
      ],
    },
    {
      id: 'forge', title: 'La Forge des verriers', art: 'flame', pal: 'ambre',
      text: 'Le four ronfle encore. Des cannes de souffleur attendent, et des moules en forme de saints.',
      choices: [
        { label: 'Retremper une carte', detail: 'Améliore une carte de ton choix.', act: (R) => R.chooseUpgrade() },
        { label: 'Se réchauffer', detail: 'Soigne 10 PV.', act: (R) => R.heal(10) && T('Le feu chasse le froid des cryptes.') },
        { label: 'Tremper tout ton paquet', detail: 'Jusqu’à la fin de l’acte, chaque combat commence avec 1 Force et 2 Fêlures sur toi.', act: (R) => R.addActRule('trempe') },
      ],
    },
    {
      id: 'miroir', title: 'Le Miroir sans tain', art: 'eye', pal: 'saphir',
      text: 'Un miroir de plomb et de verre noir. Ton reflet te regarde une seconde trop tard, et il tient entre ses doigts une carte que tu connais déjà.',
      choices: [
        { label: 'Se regarder', detail: 'Perds 8 PV. Duplique une carte de ton choix.', cond: (R) => R.run.hp > 8, act: (R) => (R.hurt(8), R.chooseCopy()) },
        { label: 'Briser le miroir', detail: 'Gagne 45 or. Ajoute une Plaie à ton paquet.', rep: -1, act: (R) => (R.gainGold(45), R.addCard('blessure'), T('Sept ans de malchance, peut-être. Tu empoches les éclats d’argent.')) },
        { label: 'Passer de l’autre côté', detail: 'Jusqu’à la fin de l’acte, chaque récompense de carte propose 1 choix de plus, mais les ennemis commencent chaque combat avec 5 Armure.', act: (R) => R.addActRule('reflets') },
      ],
    },
    {
      id: 'apothicaire', title: 'L’Apothicaire', art: 'flask', pal: 'emeraude',
      text: 'Dans une niche, un apothicaire sans âge aligne des fioles de verre soufflé. « Ce qui guérit, ce qui brûle, ce qui rend lucide. Tout se vend. »',
      choices: [
        { label: 'Acheter une fiole', detail: 'Paie 35 or. Gagne une fiole au hasard.', cond: (R) => R.run.gold >= 35 && R.run.potions.length < 3, act: (R) => (R.gainGold(-35), R.addPotion(), T('Il glisse la fiole dans ta ceinture sans te regarder.')) },
        { label: 'Boire un remède sur place', detail: 'Paie 20 or. Soigne 16 PV.', cond: (R) => R.run.gold >= 20, act: (R) => (R.gainGold(-20), R.heal(16), T('C’est amer, et ça marche.')) },
        { label: 'Voler une fiole', detail: 'Gagne une fiole au hasard. Perds 8 PV.', cond: (R) => R.run.potions.length < 3, rep: -1, act: (R) => (R.hurt(8), R.addPotion(), T('Une fiole se casse sur ton épaule en guise d’avertissement. Tu pars avec l’autre.')) },
      ],
    },
    {
      id: 'scriptorium', title: 'Le Scriptorium', art: 'book', pal: 'amethyste',
      text: 'Des pupitres alignés, des plumes encore humides. Un moine mort copie toujours le même manuscrit, et t’invite d’un geste à en prendre une page.',
      choices: [
        { label: 'Copier un manuscrit', detail: 'Paie 50 or. Choisis 1 carte peu commune parmi 3.', cond: (R) => R.run.gold >= 50, act: (R) => (R.gainGold(-50), R.chooseScribe()) },
        { label: 'Lire par-dessus son épaule', detail: 'Améliore 1 carte au hasard.', act: (R) => R.upgradeRandom(1) },
      ],
    },
    {
      id: 'puits', title: 'Le Puits aux vœux', art: 'drop', pal: 'ciel',
      text: 'Au fond d’un puits sec brillent des centaines de pièces. On dit que l’eau est revenue, un jour, pour qui savait demander.',
      choices: [
        { label: 'Jeter 25 or', detail: '4 chances sur 10 : une relique. Sinon, rien.', cond: (R) => R.run.gold >= 25, act: (R) => (R.gainGold(-25), Math.random() < 0.4 ? (R.gainRandomRelic(), T('Le puits rend ce qu’on lui donne, parfois.')) : T('Un écho lointain. Rien d’autre.')) },
        { label: 'Descendre boire', detail: 'Une chance sur deux : +6 PV maximum. Sinon, perds 8 PV.', act: (R) => (Math.random() < 0.5 ? (R.addMaxHp(6), T('Une eau claire, venue de très loin.')) : (R.hurt(8), T('L’eau est noire. Tu remontes en crachant.'))) },
        { label: 'Repêcher des pièces', detail: 'Gagne 30 or. Perds 4 PV.', rep: -1, act: (R) => (R.gainGold(30), R.hurt(4), T('Les pierres du fond sont glissantes. Les pièces, elles, sont à toi.')) },
      ],
    },
    {
      id: 'reclus', title: 'La Cellule du reclus', art: 'hand', pal: 'os',
      text: 'Un ermite emmuré ne montre que ses mains par la fente. Il murmure une bénédiction, mais tu sens qu’elle laisse un goût de doute.',
      choices: [
        { label: 'Recevoir sa bénédiction', detail: 'Bénis une carte. Ajoute un Doute à ton paquet.', act: (R) => (R.addCard('doute'), R.chooseEnchant('bless')) },
        { label: 'Lui laisser 30 or', detail: 'Améliore 1 carte au hasard.', cond: (R) => R.run.gold >= 30, rep: 1, act: (R) => (R.gainGold(-30), R.setFlag('reclus', 'don'), R.upgradeRandom(1)) },
      ],
    },
    {
      id: 'banquet', title: 'Le Banquet funèbre', art: 'skull', pal: 'ambre',
      text: 'Une longue table dressée pour des convives absents. Le pain est encore chaud. Sur les chaises, des ossements en habits de fête attendent le premier toast.',
      choices: [
        { label: 'S’attabler', detail: 'Perds 25 or. Soigne 22 PV.', cond: (R) => R.run.gold >= 25, act: (R) => (R.gainGold(-25), R.heal(22), T('Le festin est excellent. Les convives ne disent rien.')) },
        { label: 'Piller la table', detail: 'Gagne 50 or. Perds 8 PV.', rep: -1, act: (R) => (R.gainGold(50), R.hurt(8), T('Une main d’os se referme sur ton poignet, puis te lâche.')) },
        { label: 'Boire seulement', detail: 'Soigne 8 PV.', act: (R) => R.heal(8) && T('Un seul toast, aux absents.') },
      ],
    },
    // ---- nouveaux : vitraux et réputation
    {
      id: 'atelier', title: 'L’Atelier du maître verrier', art: 'flask', pal: 'or',
      text: 'Sous la verrière, un vieux maître trie des éclats de couleur sur une table de plomb. « Chaque pièce attend sa rosace. Dis-moi ce qui te manque. »',
      cond: (R) => R.vitrailPool().length > 0 || R.run.vitraux.some((v) => !v.lvl),
      choices: [
        { label: 'Commander un vitrail', detail: 'Paie 70 or. Choisis 1 vitrail parmi 2.', cond: (R) => R.run.gold >= 70 && R.vitrailPool().length > 0, act: (R) => (R.gainGold(-70), R.chooseVitrail(2, T('Commander un vitrail'))) },
        { label: 'Raviver un vitrail', detail: 'Perds 8 PV (le feu est vif). Améliore un vitrail au niveau supérieur.', cond: (R) => R.run.vitraux.some((v) => !v.lvl), act: (R) => (R.hurt(8), R.chooseRevive()) },
        { label: 'Ramasser des éclats', detail: 'Gagne 25 or, sans risque.', act: (R) => (R.gainGold(25), T('Le maître hausse les épaules : « Ce ne sont que des chutes. »')) },
      ],
    },
    {
      id: 'rosaceBrisee', title: 'La Rosace brisée', art: 'rose', pal: 'amethyste',
      text: 'Une rosace gît au sol en mille morceaux. Au centre, un éclat vibre encore, comme s’il attendait une main. Il est tranchant.',
      cond: (R) => R.vitrailPool().length > 0,
      choices: [
        { label: 'Prendre l’éclat vibrant', detail: 'Gagne un vitrail au hasard. Perds 8 PV.', rep: -1, act: (R) => (R.hurt(8), R.gainRandomVitrail()) },
        { label: 'Réparer la rosace', detail: 'Paie 40 or. Soigne 12 PV, et +1 Lumière.', cond: (R) => R.run.gold >= 40, rep: 1, act: (R) => (R.gainGold(-40), R.heal(12), T('Le verre se ressoude sous tes doigts. Une chaleur douce te traverse.')) },
        { label: 'Sertir l’éclat dans ta rosace', detail: 'Jusqu’à la fin de l’acte, l’Éclat donne à la fois +1 Encre et +4 Armure, mais l’Encre dormante ne se dépose plus.', act: (R) => R.addActRule('rosaceFelee') },
      ],
    },
    {
      id: 'mendiant', title: 'Le Mendiant des marches', art: 'hand', pal: 'os',
      text: 'Un mendiant s’est assis sur les marches du chœur. Il ne demande rien. Il regarde ta bourse, puis tes mains.',
      choices: [
        { label: 'Lui donner 20 or', detail: 'Soigne 10 PV (sa gratitude te réchauffe).', cond: (R) => R.run.gold >= 20, rep: 1, act: (R) => (R.gainGold(-20), R.heal(10), T('Il murmure une prière que tu ne connais pas. Elle te fait du bien.')) },
        { label: 'Le fouiller', detail: 'Gagne 25 or. Perds 4 PV.', rep: -1, act: (R) => (R.gainGold(25), R.hurt(4), T('Il ne se défend pas. Ses yeux, eux, te suivent longtemps.')) },
      ],
    },
    // ---- événements ajoutés en 2.9
    {
      id: 'sacristie', title: 'La Sacristie', art: 'door', pal: 'ambre',
      text: 'Des armoires de chêne ciré, remplies d’étoles et de flacons. Personne n’est venu les vider depuis la dernière messe.',
      choices: [
        { label: 'Prendre une fiole', detail: 'Gagne une Brume d’argent (ou 20 or si ta ceinture est pleine).', act: (R) => (R.addPotion('brume') ? T('Le flacon est tiède, comme tenu longtemps dans une main.') : (R.gainGold(20), T('Ta ceinture est pleine : tu emportes plutôt quelques pièces oubliées.'))) },
        { label: 'Prendre l’argenterie', detail: 'Gagne 45 or. Perds 5 PV : l’alarme sonne.', rep: -1, act: (R) => (R.gainGold(45), R.hurt(5), T('Une cloche s’éveille derrière le mur. Tu cours, les poches lourdes.')) },
        { label: 'Revêtir les habits sacrés', detail: 'Jusqu’à la fin de l’acte, chaque combat commence avec 6 Armure, mais tu gagnes 25 % d’or en moins.', rep: 1, act: (R) => R.addActRule('habits') },
      ],
    },
    {
      id: 'hospice', title: 'L’Hospice des verriers', art: 'heart', pal: 'saphir',
      text: 'Des lits alignés sous une verrière en lambeaux. Les verriers y soignent ceux que le plomb et le feu ont mordus.',
      choices: [
        { label: 'Se faire soigner', detail: 'Paie 30 or. Soigne 25 PV.', cond: (R) => R.run.gold >= 30, act: (R) => (R.gainGold(-30), R.heal(25), T('Une main rugueuse et sûre referme tes plaies.')) },
        { label: 'Veiller les malades', detail: 'Perds 5 PV. Gagne 6 PV maximum.', rep: 1, act: (R) => (R.hurt(5), R.addMaxHp(6), T('Au matin, l’un d’eux te serre la main. Tu te sens plus solide qu’avant.')) },
      ],
    },
    {
      id: 'chandelier', title: 'Le Chandelier géant', art: 'candle', pal: 'or',
      text: 'Un chandelier de bronze, haut comme un arbre, pend de la voûte. Mille bougies, dont certaines brûlent encore.',
      choices: [
        { label: 'Allumer toutes les bougies', detail: 'Gagne 20 or (les fidèles laissent des offrandes) et soigne 6 PV.', rep: 1, act: (R) => (R.gainGold(20), R.heal(6), T('La nef entière s’éclaire. Des pièces tintent dans le tronc.')) },
        { label: 'Souffler la plus vive', detail: 'Perds 4 PV. Améliore 1 carte au hasard.', act: (R) => (R.hurt(4), R.upgradeRandom(1)) },
        { label: 'Rallumer la veillée', detail: 'Jusqu’à la fin de l’acte, chaque combat commence avec 2 Brûlures sur chaque ennemi, et 1 sur toi.', act: (R) => R.addActRule('veillee') },
      ],
    },
    {
      id: 'echo', title: 'La Voûte aux échos', art: 'bell', pal: 'ciel',
      text: 'Sous la voûte, chaque mot revient décuplé. Un enfant, jadis, y a crié son nom ; on l’entend encore.',
      choices: [
        { label: 'Crier ton nom', detail: 'Perds 6 PV. Choisis 1 carte parmi 3.', act: (R) => (R.hurt(6), R.chooseCard(3)) },
        { label: 'Murmurer une prière', detail: 'Soigne 9 PV.', rep: 1, act: (R) => R.heal(9) && T('La voûte te la rend, mille fois plus douce.') },
        { label: 'Faire vœu de silence', detail: 'Jusqu’à la fin de l’acte, +1 Encre au premier tour de chaque combat, mais les autels ne soignent plus.', rep: 1, act: (R) => R.addActRule('silence') },
      ],
    },
    {
      id: 'ossuaire', title: 'L’Ossuaire', art: 'skull', pal: 'os',
      text: 'Des crânes rangés par centaines, front contre front, dans une crypte tapissée d’ossements. Certains portent encore leur couronne de plomb.',
      choices: [
        { label: 'Emporter un crâne couronné', detail: 'Gagne une relique. Ajoute un Doute à ton paquet.', rep: -1, act: (R) => (R.gainRandomRelic(), R.addCard('doute'), T('Les orbites te suivent jusqu’à la porte.')) },
        { label: 'Déposer un fardeau', detail: 'Gagne 15 or. Retire une carte de ton paquet.', act: (R) => (R.gainGold(15), R.chooseRemove()) },
        { label: 'Prier pour les morts', detail: 'Soigne 10 PV.', rep: 1, act: (R) => R.heal(10) && T('Un souffle froid t’effleure, puis s’éloigne, apaisé.') },
      ],
    },
    {
      id: 'serre', title: 'La Serre de verre', art: 'rose', pal: 'emeraude',
      text: 'Sous un dôme de verre fêlé, des plantes pâles ont poussé à travers le dallage. Un fruit rouge pend au bout d’une tige.',
      choices: [
        { label: 'Cueillir le fruit', detail: 'Soigne 16 PV. Ajoute un Doute à ton paquet (le goût t’obsède).', act: (R) => (R.heal(16), R.addCard('doute'), T('Il est sucré, et laisse un arrière-goût de fer.')) },
        { label: 'Arroser les racines', detail: 'Paie 15 or. Gagne 5 PV maximum.', cond: (R) => R.run.gold >= 15, rep: 1, act: (R) => (R.gainGold(-15), R.addMaxHp(5), T('La serre soupire. Une tige se redresse, et te frôle la main.')) },
      ],
    },
    {
      id: 'colporteur', title: 'Le Colporteur de reliques', art: 'coin', pal: 'or',
      text: 'Un homme voûté marche sous un étal de bois accroché à son dos. « De vrais morceaux de saints, voyageur, rien que du vrai ! »',
      choices: [
        { label: 'Marchander', detail: 'Paie 60 or. Gagne une relique.', cond: (R) => R.run.gold >= 60, act: (R) => (R.gainGold(-60), R.gainRandomRelic(), T('Il crache dans sa paume et scelle l’affaire.')) },
        { label: 'Acheter une fiole', detail: 'Paie 25 or. Gagne un Soufre pur.', cond: (R) => R.run.gold >= 25 && R.run.potions.length < 3, act: (R) => (R.gainGold(-25), R.addPotion('soufre'), T('Il l’enveloppe dans un chiffon. « Ne la secoue pas. »')) },
        { label: 'Voler un colis', detail: 'Gagne une relique. Perds 12 PV.', rep: -1, act: (R) => (R.hurt(12), R.gainRandomRelic(), T('Il hurle au voleur, et ses deux cannes ne sont pas que des cannes.')) },
      ],
    },
    {
      id: 'cartographe', title: 'Le Cartographe aveugle', art: 'eye', pal: 'ciel',
      text: 'Un vieillard dessine, du bout des doigts, des cartes d’une cathédrale qu’il n’a jamais vue. Elles sont exactes, pourtant.',
      choices: [
        { label: 'Étudier ses cartes', detail: 'Perds 6 PV. Améliore 1 carte de ton choix.', act: (R) => (R.hurt(6), R.chooseUpgrade()) },
        { label: 'Dessiner à ses côtés', detail: 'Soigne 8 PV. Gagne 20 or.', rep: 1, act: (R) => (R.heal(8), R.gainGold(20), T('Il corrige ton trait sans te voir. Il vend le dessin, et partage.')) },
        { label: 'Acheter sa carte', detail: 'Paie 20 or. Jusqu’à la fin de l’acte, les élites te laissent choisir leur relique parmi 2, mais commencent avec 1 Force de plus.', cond: (R) => R.run.gold >= 20, act: (R) => (R.gainGold(-20), R.addActRule('cartographe')) },
      ],
    },
    {
      id: 'cenotaphe', title: 'Le Cénotaphe', art: 'sword', pal: 'os',
      text: 'Un tombeau vide, sans nom. On a gravé sur la pierre : « Ici repose celui qui reviendra. » Une offrande y brille déjà.',
      choices: [
        { label: 'Graver ton nom', detail: 'Perds 6 PV. Bénis une carte de ton choix.', rep: 1, act: (R) => (R.hurt(6), R.chooseEnchant('bless')) },
        { label: 'Piller l’offrande', detail: 'Gagne 50 or. Ajoute un Doute à ton paquet.', rep: -1, act: (R) => (R.gainGold(50), R.addCard('doute'), T('L’or est lourd, et froid, et il pèse plus à chaque pas.')) },
        { label: 'Promettre de revenir', detail: 'Jusqu’à la fin de l’acte, chaque ennemi vaincu te soigne 3 PV, mais chaque combat commence par une perte de 3 PV.', act: (R) => R.addActRule('revenant') },
      ],
    },
    {
      id: 'fonts', title: 'Les Fonts baptismaux', art: 'drop', pal: 'saphir',
      text: 'Une cuve de pierre emplie d’une eau trop claire. Elle ne reflète ni la voûte ni ton visage, seulement une lumière lointaine.',
      choices: [
        { label: 'S’y plonger entièrement', detail: 'Perds 7 PV. Retire une carte de ton paquet.', act: (R) => (R.hurt(7), R.chooseRemove()) },
        { label: 'Boire', detail: 'Soigne 14 PV.', act: (R) => R.heal(14) && T('L’eau a le goût de la première pluie.') },
        { label: 'Remplir une fiole', detail: 'Gagne une Larme de sainte (ou 25 or si ta ceinture est pleine).', rep: 1, act: (R) => (R.addPotion('larme') ? T('Tu la scelles à la cire, avec précaution.') : (R.gainGold(25), T('Ta ceinture est pleine : une pèlerine te rachète l’eau pour 25 or.'))) },
      ],
    },
    {
      id: 'fondeur', title: 'Le Fondeur de cloches', art: 'bell', pal: 'ambre',
      text: 'Une fosse emplie de bronze liquide, et un moule fendu en deux. Le fondeur, couvert de suie, te regarde sans cesser de touiller.',
      choices: [
        { label: 'Commander une cloche', detail: 'Paie 70 or. Gagne la Cloche de bronze.', cond: (R) => R.run.gold >= 70 && !R.has('clocheBronze'), act: (R) => (R.gainGold(-70), R.gainRelic('clocheBronze'), T('Elle sonne faux, et pourtant tu ne voudrais pas la voir sonner juste.')) },
        { label: 'Écouter le glas', detail: 'Soigne 7 PV.', act: (R) => R.heal(7) && T('Le bronze chante une note que tu connais depuis toujours.') },
        { label: 'Se réchauffer au four', detail: 'Soigne 5 PV. Gagne 15 or (il paie qui l’aide à tourner).', act: (R) => (R.heal(5), R.gainGold(15), T('Tu tournes la manivelle jusqu’à l’aube.')) },
      ],
    },
    {
      id: 'mosaiste', title: 'La Mosaïste', art: 'shard', pal: 'amethyste',
      text: 'Une jeune femme recolle des éclats sur un panneau de plâtre. Il lui manque un morceau pour que le visage prenne vie.',
      choices: [
        { label: 'Offrir un éclat de toi', detail: 'Perds 12 PV. Choisis 1 vitrail parmi 2.', cond: (R) => R.vitrailPool().length > 0, act: (R) => (R.hurt(12), R.chooseVitrail(2, T('Le don de la mosaïste'))) },
        { label: 'L’aider à recoller', detail: 'Gagne 30 or. Soigne 6 PV.', rep: 1, act: (R) => (R.gainGold(30), R.heal(6), T('Le visage s’éclaire. Elle te sourit, et c’est le premier sourire de la journée.')) },
      ],
    },
    // ---- suites : elles répondent à un choix passé
    {
      id: 'pelerinGratitude', title: 'Le Pèlerin revient', art: 'feather', pal: 'or',
      text: 'Une silhouette t’attend au carrefour, une canne à la main, les yeux toujours fermés. « Je t’avais dit que je me souviendrais. »',
      requires: (R) => R.flag('pelerin') === 'aide',
      choices: [
        { label: 'Accepter son présent', detail: 'Choisis 1 vitrail parmi 2 (ou une relique, s’il n’en reste plus).', rep: 1, act: (R) => (R.clearFlag('pelerin'), R.vitrailPool().length ? R.chooseVitrail(2, T('Le présent du Pèlerin')) : (R.gainRandomRelic(), T('Il te tend une relique, sans un mot.'))) },
        { label: 'Lui demander la route', detail: 'Soigne 15 PV. Gagne 30 or.', act: (R) => (R.clearFlag('pelerin'), R.heal(15), R.gainGold(30), T('Il te dit où dormir, où payer, où ne pas aller.')) },
        { label: 'Marcher avec lui jusqu’à l’aube', detail: 'Lumière 2 ou plus : soigne tous tes PV.', cond: (R) => (R.run.rep || 0) >= 2, rep: 1, act: (R) => (R.clearFlag('pelerin'), R.heal(R.run.maxHp), T('Il connaît des chemins que seule ta lumière éclaire. Au matin, tu n’as plus mal nulle part.')) },
      ],
    },
    {
      id: 'pelerinTraque', title: 'Les Frères du Pèlerin', art: 'skull', pal: 'nuit',
      text: 'Trois capuches te barrent la route. « Le vieux a dit ton nom. Il n’a pas dit que tu paierais. Mais tu vas payer. »',
      requires: (R) => R.flag('pelerin') === 'vol',
      choices: [
        { label: 'Les affronter', detail: 'Perds 14 PV. Gagne 60 or sur leurs corps.', rep: -1, act: (R) => (R.clearFlag('pelerin'), R.hurt(14), R.gainGold(60), T('Ce fut sale et bref. Leurs bourses sont lourdes.')) },
        { label: 'Rendre la bourse et s’excuser', detail: 'Paie 40 or. Soigne 10 PV (ils partagent leur pain).', cond: (R) => R.run.gold >= 40, rep: 1, act: (R) => (R.clearFlag('pelerin'), R.gainGold(-40), R.heal(10), T('Ils comptent les pièces, soupirent, et te laissent passer.')) },
        { label: 'Soutenir leur regard', detail: 'Ombre 2 ou plus : ils reconnaissent l’un des leurs. Gagne 50 or et une fiole, sans combat.', cond: (R) => (R.run.rep || 0) <= -2, rep: -1, act: (R) => (R.clearFlag('pelerin'), R.gainGold(50), R.addPotion() ? T('Le plus grand baisse les yeux le premier. Ils te laissent leur butin, et la route.') : T('Le plus grand baisse les yeux le premier. Ils te laissent leur or, et la route.')) },
      ],
    },
    {
      id: 'creancier', title: 'Le Créancier', art: 'skull', pal: 'rubis',
      text: 'Un homme tout en noir tient ton parchemin à bout de bras. Ta signature y brille encore. « L’échéance est venue. Comment comptes-tu régler ? »',
      requires: (R) => R.flag('pacte') === 'signe',
      choices: [
        { label: 'Payer 60 or', detail: 'La dette est soldée.', cond: (R) => R.run.gold >= 60, rep: 1, act: (R) => (R.clearFlag('pacte'), R.gainGold(-60), T('Il déchire le parchemin avec un soin presque tendre.')) },
        { label: 'Payer en sang', detail: 'Perds 12 PV. Retire une carte de ton paquet.', act: (R) => (R.clearFlag('pacte'), R.hurt(12), R.chooseRemove()) },
        { label: 'Refuser de payer', detail: 'Ajoute un Doute à ton paquet. Gagne 40 or (il n’emporte rien de ta bourse).', rep: -1, act: (R) => (R.clearFlag('pacte'), R.addCard('doute'), R.gainGold(40), T('Il sourit. « Alors la dette te suivra. » Il te laisse pourtant une bourse, pour la route.')) },
        { label: 'Lui montrer ta lumière', detail: 'Lumière 2 ou plus : la signature s’efface d’elle-même. Soigne 10 PV.', cond: (R) => (R.run.rep || 0) >= 2, rep: 1, act: (R) => (R.clearFlag('pacte'), R.heal(10), T('L’encre de ton nom pâlit, puis disparaît. Il range le parchemin vierge sans un mot.')) },
      ],
    },
    {
      id: 'reclusLibere', title: 'Le Reclus libéré', art: 'hand', pal: 'or',
      text: 'La cellule est ouverte. Un vieil homme t’attend sur le seuil, enfin visible. « Ton or a brisé le mur. Je ne l’oublierai pas. »',
      requires: (R) => R.flag('reclus') === 'don',
      choices: [
        { label: 'Prendre son livre', detail: 'Choisis 1 carte parmi 4.', act: (R) => (R.clearFlag('reclus'), R.chooseCard(4)) },
        { label: 'Recevoir sa bénédiction', detail: 'Bénis une carte, sans contrepartie.', rep: 1, act: (R) => (R.clearFlag('reclus'), R.chooseEnchant('bless')) },
        { label: 'Exiger davantage', detail: 'Ombre 2 ou plus : il te cède sa dernière relique, en tremblant.', cond: (R) => (R.run.rep || 0) <= -2, rep: -1, act: (R) => (R.clearFlag('reclus'), R.gainRandomRelic(), T('Il fouille sous sa paillasse et te tend un objet enveloppé de lin. Il ne te regarde plus.')) },
      ],
    },
  ];


  /** Fenêtre « Nouveautés » : la plus récente en premier. */

  // ------------------------------------------------------------------ journal du verrier
  // Pages du grimoire qui se remplissent au fil des ascensions. when : la condition qui débloque la page
  // (start, hero, runs, act, foe, wins, cycle, ach) ; hint : l'indice affiché tant qu'elle est blanche.
  const JOURNAL = [
    { id: 'prologue', title: 'Page blanche', when: { k: 'start' }, text: 'On dit que la cathédrale fut bâtie pour garder une seule lumière, et que les verriers, l’un après l’autre, y ont enfermé leurs peurs. Le grimoire s’ouvre sur une page blanche. Tu as quelques cartes, une relique, et la nef devant toi.' },
    { id: 'h_chevalier', title: 'Le Chevalier', when: { k: 'hero', id: 'chevalier' }, hint: 'Pars avec le Chevalier.', text: 'Il montait la garde avant que les vitraux ne se mettent à parler. Son pavois porte autant d’entailles que de prières : il ne les compte plus, il tient.' },
    { id: 'h_sorciere', title: 'La Sorcière', when: { k: 'hero', id: 'sorciere' }, hint: 'Pars avec la Sorcière.', text: 'Elle lit l’avenir dans la cendre des cierges. On l’a chassée de la nef ; elle y revient, parce que les flammes sont les seules à lui répondre.' },
    { id: 'h_saigneur', title: 'Le Saigneur', when: { k: 'hero', id: 'saigneur' }, hint: 'Pars avec le Saigneur.', text: 'Prêtre d’un culte que la cathédrale a oublié, il paie chaque miracle de sa propre chair. Il dit que le verre rouge n’est pas une couleur : c’est une dette.' },
    { id: 'a1', title: 'Les Cryptes', when: { k: 'runs', n: 1 }, hint: 'Termine une ascension.', text: 'Sous la nef, la pierre est tiède et l’air sent la cire. Les morts y attendent d’être rappelés, et ceux qui les gardent ne dorment jamais.' },
    { id: 'a2', title: 'La Nef', when: { k: 'act', n: 2 }, hint: 'Atteins l’acte II.', text: 'Les vitraux y racontent des histoires que personne n’a vécues. Les fidèles, eux, n’ont jamais quitté leurs bancs : ils prient encore, sans savoir à qui.' },
    { id: 'a3', title: 'Le Sanctuaire', when: { k: 'act', n: 3 }, hint: 'Atteins l’acte III.', text: 'Plus on monte, plus la lumière est belle, et plus elle est froide. Au bout, la grande rosace, et quelqu’un qui la regarde depuis trop longtemps.' },
    { id: 'g_mereOs', title: 'La Mère des Os', when: { k: 'foe', id: 'mereOs' }, hint: 'Rencontre la Mère des Os.', text: 'Elle recoud les squelettes avec des fils de prière. Quand l’un d’eux se brise, elle le remplace par un autre : la crypte ne se vide jamais.' },
    { id: 'g_fossoyeur', title: 'Le Fossoyeur', when: { k: 'foe', id: 'fossoyeur' }, hint: 'Rencontre le Fossoyeur.', text: 'Il creuse depuis toujours. La fosse était prête avant ta naissance, et il l’a élargie à ta mesure sans jamais te l’avouer.' },
    { id: 'g_veuveCire', title: 'La Veuve de cire', when: { k: 'foe', id: 'veuveCire' }, hint: 'Rencontre la Veuve de cire.', text: 'Elle pleure des cierges, et chacun porte un nom. Si tu en reconnais un, ne le lui dis pas : elle l’éteindrait.' },
    { id: 'g_choeur', title: 'Le Chœur Brisé', when: { k: 'foe', id: 'choeur' }, hint: 'Rencontre le Chœur Brisé.', text: 'Douze voix, un seul souffle, et pas un mot juste. Ce qui sonnait comme une louange n’est plus qu’une plainte qui s’obstine.' },
    { id: 'g_mereVerriere', title: 'La Mère-Verrière', when: { k: 'foe', id: 'mereVerriere' }, hint: 'Rencontre la Mère-Verrière.', text: 'Chaque vitrail de la cathédrale est sorti de ses mains. Elle les reprend un à un quand ils ne lui obéissent plus.' },
    { id: 'g_verrierFou', title: 'Le Verrier fou', when: { k: 'foe', id: 'verrierFou' }, hint: 'Rencontre le Verrier fou.', text: 'Il souffle dans la braise depuis si longtemps qu’il ne sait plus ce qu’il façonne. Ses éclats coupent, mais ils sont beaux, et il le sait.' },
    { id: 'g_rosaceNoire', title: 'La Rosace noire', when: { k: 'foe', id: 'rosaceNoire' }, hint: 'Rencontre la Rosace noire.', text: 'Elle regarde la nef depuis l’envers du jour. Ce qu’elle montre n’est pas un mensonge : c’est la même lumière, à l’envers.' },
    { id: 'g_jugePlomb', title: 'Le Juge de plomb', when: { k: 'foe', id: 'jugePlomb' }, hint: 'Rencontre le Juge de plomb.', text: 'La balance penche toujours du côté de la cendre. Il n’a jamais été cruel, seulement exact, et c’est pire.' },
    { id: 'g_eveque', title: 'Aldric, l’Évêque de verre', when: { k: 'foe', id: 'eveque' }, hint: 'Rencontre l’Évêque.', text: 'Il fut le premier à croire que la lumière pouvait se posséder. Sa mitre s’est faite verre pour que plus personne ne voie à travers lui.' },
    { id: 'win', title: 'La rosace est sauve', when: { k: 'wins', n: 1 }, hint: 'Remporte une ascension.', text: 'Le dernier gardien tombe, et le jour revient dans la nef, couleur de rubis et de saphir. Personne ne t’applaudit. Les vitraux, eux, sont enfin silencieux.' },
    { id: 'cycle', title: 'Plus bas', when: { k: 'cycle', n: 1 }, hint: 'Descends plus bas dans l’ascension sans fin.', text: 'La cathédrale ne s’arrête pas où l’on croit. Sous le sanctuaire, il y en a un autre, puis un autre, et chaque fois les gardiens te reconnaissent un peu mieux.' },
    { id: 'g_verrierPremier', title: 'Le Verrier premier', when: { k: 'foe', id: 'verrierPremier' }, hint: 'Complète ta rosace avant le dernier gardien.', text: 'Il a soufflé la toute première rosace. Il n’a jamais fini de la regarder : à ses yeux, elle n’a jamais été assez claire pour mériter d’être achevée.' },
    { id: 'vraiefin', title: 'La première rosace', when: { k: 'ach', id: 'vraiefin' }, hint: 'Vaincs le Verrier premier.', text: 'Il lâche sa canne et regarde enfin la rosace sans y chercher de défaut. Puis il s’efface dans la lumière, et les cloches sonnent un jour que personne n’avait vu.' },
  ];
  G.JOURNAL = JOURNAL;

  G.NEWS = [
    {
      v: '3.0.0',
      title: 'La grande refonte',
      items: [
        'Le jeu a du son : une musique par lieu et un effet pour chaque geste, réglables dans Son.',
        'L’Éclat devient fréquent : l’Encre non dépensée se dépose dans la rosace et l’éveille au tour suivant, et de nouveaux Pouvoirs y répondent.',
        'Une piste de déblocage par héros : chaque niveau ouvre des cartes, des reliques (21 reliques de héros) ou des vitraux ; l’arbre de compétences donne des choix plutôt que de la puissance.',
        '26 cartes de rosace et de vitraux, et un vitrail unique pour chaque carte.',
        'Neuf ennemis à mécanique, dont une élite par acte : l’Abbesse de cendres, le Maître de chapelle et le Chancelier de verre.',
        'Meutes rudes, événements qui posent une règle pour tout l’acte, et une réputation qui change leurs suites.',
        'Carte de l’acte avec pictogrammes et légende ; les portes annoncent les PV en jeu.',
        'Le jeu existe en anglais (Langue, dans le menu).',
        'Clavier et manette dans tous les menus, focus bien visible, libellés pour lecteur d’écran, option Grands textes ; au clavier, E finit le tour.',
        'Nef de nuit devient le thème par défaut ; Verrière de jour reste dans Apparence.',
        'Équilibrage : Fêlure et Faiblesse comptées en coups, paliers 5 et 8 adoucis, héros plus proches à chaque palier, et l’Armure gagnée en début de combat n’est plus perdue.',
        'Sur le web, le code de transfert t’est proposé après chaque palier gagné ; l’accueil se souvient de ton dernier héros et de son palier.',
      ],
    },
    {
      v: '2.12.0',
      title: 'Plus de clarté',
      items: [
        'Combat : chaque carte de la main affiche sa valeur clé (épée 7, bouclier 5) même quand les cartes se chevauchent.',
        'L’Encre porte son nom, et les piles sont légendées « Pioche » et « Défausse ».',
        'Le guide du premier combat est plus court et ne masque plus ta vie, ton Encre ni le bouton de fin de tour.',
        'Accueil allégé pour un premier lancement : plus de Palier, Pactes ni Voie tant que tu n’as pas terminé une partie.',
        'Carte de l’acte : le nom de chaque salle accessible (Combat, Mystère…) s’affiche au-dessus d’elle.',
        'Récompenses : « vitrail à équiper » remplace « sertir », avec une explication, et le bouton annonce ce que tu prends vraiment.',
      ],
    },
    {
      v: '2.11.1',
      title: 'Combat plus lisible',
      items: [
        'Ennemis doubles et triples : les vitraux gardent leurs proportions au lieu d’être écrasés, même sur les écrans courts.',
        'Fin de tour automatique : quand tu n’as plus de carte jouable (plus d’Encre), le tour se termine tout seul après un instant, sauf si tu annules ta dernière carte. Réglable dans Apparence.',
      ],
    },
    {
      v: '2.11.0',
      title: 'Récit et profondeur',
      items: [
        'Voies de départ : après une victoire avec un héros, deux autres façons de commencer (écran Jouer, bouton « Voie »).',
        'Journal du verrier et Verrière des gardiens (Collection) : un vitrail se brise à chaque nouveau gardien vaincu, et vingt pages de récit se remplissent.',
        'Premier combat guidé : la première partie t’accompagne pas à pas, et attend que tu fasses vraiment chaque geste.',
        'Nouveau succès : la Verrière complète (les dix gardiens vaincus).',
      ],
    },
    {
      v: '2.10.0',
      title: 'Rejouabilité',
      items: [
        'Ascension sans fin : après le dernier gardien, tu peux descendre plus bas. L’acte I se reforme, plus dur à chaque boucle.',
        'Huit mutateurs (un par ascension) qui changent une règle du jeu, avec un défi à réussir pour chacun.',
        'Un gardien se cache derrière la rosace complète… et une vraie fin t’attend.',
        'Correctifs : la carte levée ne recouvre plus le texte, et « Touche encore pour jouer » est encadré pour rester lisible.',
      ],
    },
    {
      v: '2.9.0',
      title: 'Beaucoup de contenu',
      items: [
        '14 nouvelles reliques (dont 3 de gardien), 6 vitraux sertis, 12 événements et 12 cartes incolores proposées aux trois héros.',
        'Un troisième gardien par acte : la Veuve de cire, le Verrier fou et le Juge de plomb.',
        'Chaque carte a désormais sa propre composition de vitrail.',
      ],
    },
    {
      v: '2.8.0',
      title: 'Fiabilité et confort',
      items: [
        'Nouveau : le Journal du combat (menu pause ou touche J) rappelle ce qui s’est passé ces derniers tours.',
        'Les paliers 1 à 3 sont plus doux ; au palier 7, les marchands sont bien plus chers, comme annoncé.',
        'La main est limitée à 8 cartes, mieux disposées en éventail ; le type et les compteurs des cartes sont plus lisibles.',
        'Profil : « Copier mes statistiques » pour partager un résumé court.',
      ],
    },
    {
      v: '2.7.2',
      title: 'Une carte plus lisible',
      items: ['Sur la carte, les salles où tu peux aller sont plus grandes, plus vives et entourées d’un halo qui pulse ; les autres s’estompent.'],
    },
    {
      v: '2.7.1',
      title: 'L’éventail revient',
      items: ['La main se dispose de nouveau en éventail : toutes les cartes tiennent sur un seul écran, sans défilement.'],
    },
    {
      v: '2.7.0',
      title: 'Plus de lumière',
      items: [
        'Un vitrail serti dans la rosace s’allume : éclat, halo et petite vibration.',
        'Les cartes deviennent holographiques : un reflet irisé et une légère inclinaison suivent ton doigt ou ta souris.',
        'Chacun des 25 événements a maintenant sa propre verrière illustrée (orgue, confessionnal, fontaine, banquet…).',
        'Une courte introduction au premier lancement, à revoir depuis le menu.',
      ],
    },
    {
      v: '2.6.0',
      title: 'Plus de profondeur',
      items: [
        'Paliers 6 à 10 avec cinq nouveaux fléaux (Cœurs de plomb, Marchands avides, Plaies mal fermées, Gardiens furieux, Dernier verre).',
        'Les gardiens changent de manière de se battre à mi-vie : cinq d’entre eux ont un nouveau jeu de coups.',
        'L’Éclat se choisit : +1 Encre ou +4 Armure.',
        'Chaque carte a maintenant deux voies d’amélioration à la forge : renforcée ou variante.',
        'Le Sanctuaire accueille quatre nouveaux ennemis (dont une élite) et quatre nouvelles fioles.',
      ],
    },
    {
      v: '2.5.0',
      title: 'Plus fluide, plus lisible',
      items: [
        'Les vitraux ne sont plus redessinés à chaque lancement : le jeu s’ouvre plus vite.',
        'La main se lit en pleine taille : fais-la glisser du doigt (ou à la molette) pour voir toutes tes cartes.',
        'L’annulation n’est plus proposée quand la pioche vient d’être mélangée : le hasard ne se rejoue pas.',
        'Textes plus grands, contrastes corrigés, écran de lancement clair comme le jeu.',
        'Sur ordinateur : cartes plus grandes, et elles se redressent au survol.',
        'Cette fenêtre « Nouveautés » apparaît après chaque mise à jour.',
      ],
    },
    {
      v: '2.4.0',
      title: 'Profondeur et partage',
      items: [
        'Fléaux de palier, améliorations de cartes à choix, rosace du tour et Éclat.',
        'La Verrière du jour : une partie identique pour tous, une tentative par jour.',
        'Bilan de partie à partager.',
      ],
    },
  ];

  G.EVENTS = EVENTS;
})(typeof window !== 'undefined' ? (window.G = window.G || {}) : module.exports);
