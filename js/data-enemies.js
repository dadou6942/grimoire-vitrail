/* Grimoire de Vitrail — données : les ennemis, les élites, les gardiens et les actes */
(function (G) {
  'use strict';

  // ------------------------------------------------------------------ ennemis
  // moves : { name, dmg, hits, block, buff:{}, debuff:{}, curse, n }
  const ENEMIES = {
    // Acte I — les cryptes
    goule: {
      name: 'Goule affamée', act: 1, hp: [40, 44], art: 'ghoul', pal: 'emeraude',
      moves: { morsure: { name: 'Morsure', dmg: 11 }, griffes: { name: 'Griffes', dmg: 6, debuff: { faib: 1 } } },
      ai: (e, t, r) => (t === 0 ? 'griffes' : r() < 0.55 ? 'morsure' : 'griffes'),
    },
    acolyte: {
      name: 'Acolyte creux', act: 1, hp: [36, 40], art: 'hooded', pal: 'ambre',
      moves: { chant: { name: 'Chant creux', block: 6, buff: { force: 2 } }, fouet: { name: 'Fouet de corde', dmg: 5, hits: 2 } },
      ai: (e, t) => (t % 3 === 0 ? 'chant' : 'fouet'),
    },
    essaim: {
      name: 'Essaim de cendres', act: 1, hp: [28, 32], art: 'swarm', pal: 'rubis',
      moves: { nuee: { name: 'Nuée', dmg: 3, hits: 3 }, tourbillon: { name: 'Tourbillon', buff: { force: 2 }, block: 4 } },
      ai: (e, t) => (t % 3 === 2 ? 'tourbillon' : 'nuee'),
    },
    gargouille: {
      name: 'Gargouille du porche', act: 1, hp: [46, 50], art: 'gargoyle', pal: 'amethyste',
      moves: { petrifier: { name: 'Se pétrifier', block: 12 }, ecraser: { name: 'Écrasement', dmg: 15 } },
      ai: (e, t) => (t % 2 === 0 ? 'petrifier' : 'ecraser'),
    },
    ratMoine: {
      name: 'Rat-moine', act: 1, hp: [32, 36], art: 'rat', pal: 'ambre',
      moves: { larcin: { name: 'Larcin', dmg: 6, steal: 12 }, morsure: { name: 'Morsure', dmg: 8 } },
      ai: (e, t) => (t % 2 === 0 ? 'larcin' : 'morsure'),
    },
    lecteur: {
      name: 'Le Lecteur sans yeux', act: 1, hp: [42, 46], art: 'reader', pal: 'amethyste',
      quote: 'Il n’a plus d’yeux, mais il n’oublie aucune page.',
      moves: {
        reliure: { name: 'Coup de reliure', dmg: 8 },
        recopie: { name: 'Recopie', copy: 0.5, min: 6, dmg: 6 },
        lecture: { name: 'Lecture à voix basse', block: 8, buff: { force: 2 } },
      },
      ai: (e, t) => ['reliure', 'recopie', 'lecture', 'recopie'][t % 4],
    },
    cierges: {
      name: 'Essaim de cierges', act: 1, pack: true, hp: [34, 38], art: 'candles', pal: 'os', palB: 'ambre', start: { veillee: 1 },
      quote: 'Une veillée qui ne veut pas finir.',
      moves: {
        cire: { name: 'Cire brûlante', dmg: 5, debuff: { brulure: 1 } },
        flamme: { name: 'Flamme vive', dmg: 9 },
      },
      ai: (e, t) => (t % 2 ? 'flamme' : 'cire'),
    },
    // ---- audit 7.3 : deux ennemis à mécanique et une élite de plus par acte
    ronce: {
      name: 'Ronce du cloître', act: 1, hp: [38, 42], art: 'bramble', pal: 'emeraude', palB: 'os', start: { epinesP: 2 },
      quote: 'Elle a poussé entre les dalles, puis entre les os.',
      moves: { lacere: { name: 'Lacération', dmg: 7 }, enlace: { name: 'Enlacer', block: 6, debuff: { faib: 1 } } },
      ai: (e, t) => (t % 3 === 1 ? 'enlace' : 'lacere'),
    },
    pleureuse: {
      name: 'Pleureuse des cryptes', act: 1, hp: [40, 44], art: 'mourner', pal: 'os', palB: 'amethyste',
      quote: 'Ses larmes ont creusé la pierre. Sa colère, plus encore.',
      moves: {
        sanglot: { name: 'Sanglot', dmg: 6, debuff: { faib: 1 } },
        voile: { name: 'Voile de deuil', block: 9 },
        lamento: { name: 'Lamento', block: 10, buff: { force: 3 } },
        cri: { name: 'Cri de deuil', dmg: 12 },
      },
      // sous la moitié de ses PV, elle se lamente (+3 Force) puis frappe fort : mieux vaut l'achever d'un coup
      ai: (e, t) => (e.hp * 2 <= e.maxHp ? ((e.st.force || 0) < 3 ? 'lamento' : 'cri') : t % 2 ? 'voile' : 'sanglot'),
    },
    abbesse: {
      name: 'L’Abbesse de cendres', act: 1, elite: true, hp: [70, 74], art: 'abbess', pal: 'rubis', palB: 'or',
      quote: 'Elle a béni le premier bûcher. Elle veille encore sur ses braises.',
      moves: {
        encensoir: { name: 'Encensoir ardent', dmg: 7, debuff: { brulure: 2 } },
        cendres: { name: 'Pluie de cendres', dmg: 4, hits: 2, debuff: { brulure: 1 } },
        bucher: { name: 'Bûcher', block: 12, buff: { force: 1 } },
      },
      ai: (e, t) => ['encensoir', 'cendres', 'bucher'][t % 3],
    },
    sentinelle: {
      name: 'Sentinelle d’ossements', act: 1, elite: true, hp: [68, 72], art: 'skeleton', pal: 'os',
      moves: {
        garde: { name: 'Garde', block: 12 },
        pique: { name: 'Double pique', dmg: 7, hits: 2 },
        hurle: { name: 'Hurlement d’os', debuff: { faib: 2 }, buff: { force: 1 } },
      },
      ai: (e, t) => ['pique', 'garde', 'hurle', 'pique'][t % 4],
    },
    chevalierCreux: {
      name: 'Chevalier creux', act: 1, elite: true, hp: [64, 68], art: 'knightFoe', pal: 'nuit',
      moves: {
        charge: { name: 'Charge', dmg: 9, debuff: { fel: 2 } },
        lance: { name: 'Lance rouillée', dmg: 12 },
        parade: { name: 'Parade', block: 10, buff: { force: 1 } },
      },
      ai: (e, t) => ['charge', 'lance', 'parade'][t % 3],
    },
    mereOs: {
      name: 'La Mère des Os', act: 1, boss: true, hp: [100, 100], art: 'boneMother', pal: 'os',
      moves: {
        pluie: { name: 'Pluie d’os', dmg: 4, hits: 3 },
        lamentation: { name: 'Lamentation', debuff: { faib: 2 }, curse: 'doute', n: 1 },
        ossature: { name: 'Ossature', block: 12, buff: { force: 1 } },
        etreinte: { name: 'Étreinte', dmg: 16 },
      },
      ai: (e, t) => ['pluie', 'lamentation', 'ossature', 'etreinte'][t % 4],
      // à mi-vie : elle se reconstruit autrement
      phase2: {
        cry: 'Les os se rassemblent',
        buff: {},
        moves: {
          cage: { name: 'Cage d’os', dmg: 5, hits: 2, debuff: { fel: 1 } },
          charnier: { name: 'Charnier', dmg: 17 },
        },
        ai: (e, t) => ['cage', 'lamentation', 'ossature', 'charnier'][t % 4],
      },
    },

    fossoyeur: {
      name: 'Le Fossoyeur', act: 1, boss: true, hp: [92, 92], art: 'gravedigger', pal: 'ambre', palB: 'os',
      quote: 'Il creuse depuis toujours. La fosse était prête avant ta naissance.',
      moves: {
        pelle: { name: 'Coup de pelle', dmg: 10 },
        ensevelir: { name: 'Ensevelir', dmg: 6, curse: 'glasEcho', n: 2, curseTo: 'pile' },
        fosse: { name: 'Fosse ouverte', block: 10, buff: { force: 1 } },
        creuser: { name: 'Creuser', dmg: 4, hits: 3, debuff: { faib: 1 } },
      },
      ai: (e, t) => ['pelle', 'ensevelir', 'fosse', 'creuser'][t % 4],
      phase2: {
        cry: 'La fosse est assez profonde',
        buff: {},
        moves: {
          linceul: { name: 'Linceul', dmg: 4, hits: 2, curse: 'glasEcho', n: 1, curseTo: 'pile' },
          fosseCommune: { name: 'Fosse commune', dmg: 12, debuff: { faib: 1 } },
        },
        ai: (e, t) => ['fosseCommune', 'linceul', 'fosse', 'pelle'][t % 4],
      },
    },

    veuveCire: {
      name: 'La Veuve de cire', act: 1, boss: true, hp: [82, 82], art: 'waxWidow', pal: 'ambre', palB: 'os',
      quote: 'Elle pleure des cierges. Chacun porte un nom.',
      moves: {
        gouttes: { name: 'Gouttes brûlantes', dmg: 6, hits: 2, debuff: { brulure: 1 } },
        voile: { name: 'Voile de cire', block: 12, buff: { force: 1 } },
        etreinte: { name: 'Étreinte tiède', dmg: 10, debuff: { faib: 1 } },
        fonte: { name: 'Fonte lente', dmg: 4, hits: 3, debuff: { fel: 1 } },
      },
      ai: (e, t) => ['gouttes', 'voile', 'etreinte', 'fonte'][t % 4],
      phase2: {
        cry: 'La cire se met à couler',
        buff: {},
        moves: {
          bucher: { name: 'Bûcher de cierges', dmg: 8, hits: 2, debuff: { brulure: 1 } },
          suaire: { name: 'Suaire', block: 14, curse: 'doute', n: 1 },
        },
        ai: (e, t) => ['bucher', 'suaire', 'etreinte', 'gouttes'][t % 4],
      },
    },

    // Acte II — la nef
    penitent: {
      name: 'Pénitent flagellant', act: 2, hp: [56, 60], art: 'penitent', pal: 'rubis',
      moves: { flagellation: { name: 'Flagellation', buff: { force: 2 }, selfDmg: 4 }, discipline: { name: 'Discipline', dmg: 9 } },
      ai: (e, t) => (t % 3 === 0 ? 'flagellation' : 'discipline'),
    },
    vitrailPossede: {
      name: 'Vitrail possédé', act: 2, hp: [58, 62], art: 'mask', pal: 'saphir', start: { epinesP: 2 },
      moves: { eclats: { name: 'Éclats', dmg: 6, hits: 2 }, reflet: { name: 'Reflet', block: 13 } },
      ai: (e, t, r) => (t === 0 || r() < 0.6 ? 'eclats' : 'reflet'),
    },
    soeur: {
      name: 'Sœur sans visage', act: 2, hp: [50, 54], art: 'nun', pal: 'amethyste',
      moves: {
        regard: { name: 'Regard vide', debuff: { fel: 2, faib: 1 } },
        ongles: { name: 'Ongles', dmg: 13 },
        murmure: { name: 'Murmure', dmg: 7, curse: 'blessure', n: 1 },
      },
      ai: (e, t) => ['regard', 'ongles', 'murmure', 'ongles'][t % 4],
    },
    chien: {
      name: 'Chien du chapitre', act: 2, hp: [48, 52], art: 'hound', pal: 'ambre',
      moves: { curee: { name: 'Curée', dmg: 4, hits: 3 }, hurlement: { name: 'Hurlement', dmg: 5, buff: { force: 1 } } },
      ai: (e, t) => (t % 3 === 1 ? 'hurlement' : 'curee'),
    },
    cierge: {
      name: 'Cierge vivant', act: 2, hp: [42, 46], art: 'candleFoe', pal: 'or', start: { rituel: 1 },
      moves: { flamme: { name: 'Flamme', dmg: 7 }, cire: { name: 'Cire brûlante', dmg: 4, hits: 2 } },
      ai: (e, t) => (t % 2 ? 'cire' : 'flamme'),
    },
    clochePleure: {
      name: 'La Cloche-qui-pleure', act: 2, hp: [58, 62], art: 'weepingBell', pal: 'or',
      quote: 'Elle sonne pour chacun de ceux qui sont tombés ici.',
      moves: {
        sanglot: { name: 'Sanglot de bronze', dmg: 8, debuff: { faib: 1 } },
        battant: { name: 'Battant', dmg: 12 },
        glas: { name: 'Glas funèbre', block: 8, curse: 'glasEcho', n: 2, curseTo: 'pile' },
      },
      ai: (e, t) => ['sanglot', 'battant', 'glas'][t % 3],
    },
    bedeau: {
      name: 'Bedeau de plomb', act: 2, hp: [52, 56], art: 'beadle', pal: 'nuit', palB: 'or', start: { plomb: 2 },
      quote: 'Il garde la nef. Chaque coup l’alourdit un peu plus.',
      moves: { baton: { name: 'Bâton de procession', dmg: 11 }, ronde: { name: 'Ronde', block: 9, debuff: { fel: 1 } } },
      ai: (e, t) => (t % 3 === 2 ? 'ronde' : 'baton'),
    },
    queteuse: {
      name: 'Quêteuse aux mains vides', act: 2, hp: [46, 50], art: 'almoner', pal: 'ambre', palB: 'os',
      quote: 'Elle tend la main. Elle ne la retire jamais vide.',
      moves: {
        quete: { name: 'Quête', dmg: 6, steal: 15 },
        aumone: { name: 'Aumône forcée', dmg: 9, debuff: { faib: 1 } },
        repli: { name: 'Repli', block: 16 },
      },
      // blessée, elle se protège un tour sur deux : il faut la finir vite pour reprendre ton or
      ai: (e, t) => (e.hp * 2 <= e.maxHp && t % 2 === 0 ? 'repli' : t % 2 ? 'aumone' : 'quete'),
    },
    maitreChapelle: {
      name: 'Le Maître de chapelle', act: 2, elite: true, hp: [86, 92], art: 'choirmaster', pal: 'or', palB: 'amethyste', start: { rituel: 1 },
      quote: 'Il bat la mesure. À chaque temps, la nef chante plus fort.',
      moves: {
        baguette: { name: 'Baguette', dmg: 4, hits: 2 },
        mesure: { name: 'Battre la mesure', block: 10 },
        fortissimo: { name: 'Fortissimo', dmg: 12, debuff: { faib: 1 } },
      },
      ai: (e, t) => ['baguette', 'mesure', 'fortissimo'][t % 3],
    },
    reliquaireAmb: {
      name: 'Le Reliquaire ambulant', act: 2, elite: true, hp: [100, 106], art: 'reliquary', pal: 'ambre', start: { scelle: 4 }, quickRelic: true,
      quote: 'Les saints y dorment. Lui ne dort jamais.',
      moves: {
        avaler: { name: 'Avaler ton or', dmg: 7, hits: 2, steal: 20 },
        couvercle: { name: 'Couvercle clos', block: 14, buff: { force: 1 } },
        charniere: { name: 'Charnière', dmg: 16 },
      },
      ai: (e, t) => ['avaler', 'couvercle', 'charniere', 'avaler'][t % 4],
    },
    bourreau: {
      name: 'Le Bourreau', act: 2, elite: true, hp: [96, 100], art: 'executioner', pal: 'rubis',
      moves: {
        chaine: { name: 'Chaîne', dmg: 6, debuff: { fel: 2 } },
        hache: { name: 'Hache', dmg: 17 },
        aiguiser: { name: 'Aiguiser', block: 10, buff: { force: 2 } },
      },
      ai: (e, t) => ['chaine', 'hache', 'aiguiser'][t % 3],
    },
    inquisiteur: {
      name: 'L’Inquisiteur', act: 2, elite: true, hp: [96, 102], art: 'inquisitor', pal: 'rubis',
      moves: {
        question: { name: 'La Question', dmg: 6, debuff: { fel: 1 } },
        sentence: { name: 'Sentence', dmg: 16 },
        aveu: { name: 'Aveu', block: 12, buff: { force: 2 } },
      },
      ai: (e, t) => ['question', 'sentence', 'aveu', 'sentence'][t % 4],
    },
    choeur: {
      name: 'Le Chœur Brisé', act: 2, boss: true, hp: [152, 152], art: 'choir', pal: 'or',
      moves: {
        cantique: { name: 'Cantique', dmg: 7, hits: 2 },
        dissonance: { name: 'Dissonance', debuff: { fel: 1, faib: 2 } },
        crescendo: { name: 'Crescendo', block: 16, buff: { force: 2 } },
        unisson: { name: 'Unisson', dmg: 20 },
      },
      ai: (e, t) => ['cantique', 'dissonance', 'crescendo', 'unisson', 'cantique'][t % 5],
      phase2: {
        cry: 'Le Chœur se fracture',
        buff: {},
        moves: {
          requiem: { name: 'Requiem', dmg: 6, hits: 3 },
          silence: { name: 'Silence', debuff: { faib: 2 }, curse: 'doute', n: 1 },
        },
        ai: (e, t) => ['requiem', 'silence', 'crescendo', 'unisson'][t % 4],
      },
    },

    mereVerriere: {
      name: 'La Mère-Verrière', act: 2, boss: true, hp: [160, 160], art: 'glassMother', pal: 'saphir', palB: 'ciel',
      quote: 'Chaque vitrail de la cathédrale est sorti de ses mains.',
      split: { into: ['eclat', 'eclat'], turns: 3 },
      moves: {
        verriere: { name: 'Pluie de verre', dmg: 5, hits: 3 },
        souffle: { name: 'Souffle du four', dmg: 8, debuff: { brulure: 2 } },
        sertir: { name: 'Sertir', block: 14, buff: { force: 1 } },
        cathedrale: { name: 'Cathédrale de lumière', dmg: 22 },
      },
      ai: (e, t) => ['verriere', 'souffle', 'sertir', 'cathedrale'][t % 4],
    },
    eclat: {
      name: 'Éclat de la Mère', act: 2, spawnOnly: true, hp: [40, 40], art: 'shard', pal: 'saphir', palB: 'ciel',
      quote: 'Il cherche l’autre moitié de lui-même.',
      moves: {
        tranchant: { name: 'Tranchant', dmg: 7 },
        reflet: { name: 'Reflet', block: 8, debuff: { fel: 1 } },
      },
      ai: (e, t) => (t % 2 ? 'reflet' : 'tranchant'),
    },

    // Acte III — le sanctuaire
    angeDechu: {
      name: 'Ange déchu', act: 3, hp: [68, 72], art: 'angel', pal: 'or',
      moves: { plumes: { name: 'Plumes de plomb', dmg: 3, hits: 4 }, aureole: { name: 'Auréole', block: 12, buff: { force: 1 } } },
      ai: (e, t) => (t % 3 === 2 ? 'aureole' : 'plumes'),
    },
    cloche: {
      name: 'Cloche maudite', act: 3, hp: [74, 78], art: 'bellFoe', pal: 'ambre',
      moves: {
        glas: { name: 'Glas', dmg: 18 },
        resonance: { name: 'Résonance', dmg: 8, debuff: { faib: 2 } },
        silence: { name: 'Silence', block: 18 },
      },
      ai: (e, t) => ['resonance', 'silence', 'glas'][t % 3],
    },
    scribe: {
      name: 'Scribe de l’Évêque', act: 3, hp: [62, 66], art: 'scribe', pal: 'amethyste',
      moves: {
        rature: { name: 'Rature', dmg: 6, curse: 'doute', n: 2 },
        plume: { name: 'Plume acérée', dmg: 14 },
        annotation: { name: 'Annotation', buff: { force: 2 }, block: 8 },
      },
      ai: (e, t) => ['plume', 'rature', 'annotation', 'plume'][t % 4],
    },
    gisant: {
      name: 'Gisant éveillé', act: 3, hp: [82, 86], art: 'effigy', pal: 'os',
      moves: { sommeil: { name: 'Sommeil de pierre', block: 20 }, reveil: { name: 'Réveil', dmg: 22 }, poids: { name: 'Poids des siècles', dmg: 10, debuff: { fel: 2 } } },
      ai: (e, t) => ['sommeil', 'reveil', 'poids'][t % 3],
    },
    heraut: {
      name: 'Héraut du glas', act: 3, hp: [70, 74], art: 'herald', pal: 'nuit',
      moves: { appel: { name: 'Appel', block: 12, buff: { force: 1 } }, echo: { name: 'Écho', dmg: 10 }, glas: { name: 'Grand Glas', dmg: 22 } },
      ai: (e, t) => ['appel', 'echo', 'glas'][t % 3],
    },
    cantor: {
      name: 'Chantre sans voix', act: 3, hp: [58, 62], art: 'cantor', pal: 'amethyste', palB: 'or',
      quote: 'Il ouvre la bouche. Le silence devient un cri.',
      moves: {
        plain: { name: 'Plain-chant', dmg: 6, hits: 2 },
        silence: { name: 'Silence forcé', debuff: { faib: 1 }, curse: 'doute', n: 1 },
        cri: { name: 'Cri muet', dmg: 14 },
      },
      ai: (e, t) => ['plain', 'silence', 'cri'][t % 3],
    },
    ostensoir: {
      name: 'Ostensoir vivant', act: 3, hp: [62, 68], art: 'monstrance', pal: 'or', palB: 'rubis',
      quote: 'On l’adorait. Il a appris à regarder en retour.',
      moves: {
        rayons: { name: 'Rayons', dmg: 4, hits: 3 },
        eblouir: { name: 'Éblouir', debuff: { fel: 2, faib: 1 } },
        adoration: { name: 'Adoration', block: 14, buff: { force: 1 } },
      },
      ai: (e, t) => ['rayons', 'eblouir', 'adoration', 'rayons'][t % 4],
    },
    confessionnal: {
      name: 'Confessionnal hanté', act: 3, hp: [70, 76], art: 'booth', pal: 'ambre', palB: 'os',
      quote: 'Dis-lui tes péchés. Il les garde tous.',
      moves: {
        aveu: { name: 'Aveu forcé', dmg: 8, curse: 'doute', n: 1, curseTo: 'pile' },
        grille: { name: 'Grille close', block: 16 },
        penitence: { name: 'Pénitence', dmg: 12, debuff: { faib: 1 } },
      },
      ai: (e, t) => ['aveu', 'grille', 'penitence'][t % 3],
    },
    orgue: {
      name: 'Orgue des damnés', act: 3, elite: true, hp: [110, 116], art: 'organ', pal: 'nuit', palB: 'or',
      quote: 'Chaque tuyau garde le cri de quelqu’un.',
      moves: {
        tuyaux: { name: 'Grandes orgues', dmg: 4, hits: 4 },
        fugue: { name: 'Fugue', dmg: 12, debuff: { fel: 2 } },
        tutti: { name: 'Tutti', block: 14, buff: { force: 2 } },
        toccata: { name: 'Toccata', dmg: 22 },
      },
      ai: (e, t) => ['tuyaux', 'fugue', 'tutti', 'toccata'][t % 4],
    },
    reflet: {
      name: 'Reflet du Chevalier', act: 3, elite: true, hp: [118, 124], art: 'knightFoe', pal: 'saphir',
      moves: {
        taille: { name: 'Taille', dmg: 11 },
        egide: { name: 'Égide', block: 16, buff: { force: 1 } },
        heurt: { name: 'Heurt du pavois', dmg: 12, debuff: { fel: 2 } },
      },
      ai: (e, t) => ['heurt', 'taille', 'egide', 'taille'][t % 4],
    },
    angePlomb: {
      name: 'L’Ange de plomb', act: 3, elite: true, hp: [118, 124], art: 'leadAngel', pal: 'os', start: { plomb: 2 },
      quote: 'On l’a coulé dans le métal des vitraux brisés.',
      moves: {
        glaive: { name: 'Glaive', dmg: 10 },
        ailes: { name: 'Ailes pesantes', dmg: 5, hits: 2, debuff: { faib: 1 } },
        jugement: { name: 'Jugement', dmg: 30 },
      },
      ai: (e, t) => ['glaive', 'ailes', 'glaive', 'jugement'][t % 4],
    },
    encenseur: {
      name: 'Encenseur du sanctuaire', act: 3, hp: [62, 66], art: 'censer', pal: 'amethyste', palB: 'or',
      quote: 'Sa fumée entre dans les pages et y laisse le doute.',
      moves: {
        balancier: { name: 'Balancier', dmg: 8, hits: 2 },
        fumee: { name: 'Fumée lourde', debuff: { faib: 2 }, curse: 'doute', n: 1, curseTo: 'pile' },
        braises: { name: 'Braises d’encens', dmg: 6, debuff: { brulure: 3 } },
      },
      ai: (e, t) => ['balancier', 'fumee', 'braises'][t % 3],
    },
    colonne: {
      name: 'Statue-colonne', act: 3, hp: [76, 82], art: 'pillar', pal: 'os', palB: 'saphir', start: { plomb: 2 },
      quote: 'Un saint pris dans la pierre, qui porte la voûte depuis mille ans.',
      moves: {
        eclats: { name: 'Éclats de pierre', dmg: 9, debuff: { fel: 1 } },
        ebranle: { name: 'Ébranlement', block: 12 },
        effondre: { name: 'Effondrement', dmg: 21 },
      },
      ai: (e, t) => ['eclats', 'ebranle', 'effondre'][t % 3],
    },
    chancelier: {
      name: 'Le Chancelier de verre', act: 3, elite: true, hp: [120, 126], art: 'chancellor', pal: 'ciel', palB: 'or',
      quote: 'Il scelle les décrets de l’Évêque. Brisé, il en tranche lui-même.',
      moves: {
        verdict: { name: 'Verdict', dmg: 8, hits: 2 },
        decret: { name: 'Décret', dmg: 12, curse: 'doute', n: 1, curseTo: 'pile' },
        sceau: { name: 'Sceau de verre', block: 18, buff: { force: 1 } },
        bris: { name: 'Bris des sceaux', buff: { force: 3, epinesP: 2 } },
      },
      // sous la moitié de ses PV, il brise ses sceaux une fois : +3 Force et une couronne d'épines
      ai: (e, t) => (e.hp * 2 <= e.maxHp && !e.st.epinesP ? 'bris' : ['verdict', 'decret', 'sceau'][t % 3]),
    },
    seraphin: {
      name: 'Séraphin noir', act: 3, elite: true, hp: [124, 130], art: 'seraph', pal: 'nuit',
      moves: {
        ailes: { name: 'Six ailes', dmg: 4, hits: 4 },
        jugement: { name: 'Jugement', dmg: 18 },
        gloire: { name: 'Gloire', block: 16, buff: { force: 2 } },
      },
      ai: (e, t) => ['ailes', 'gloire', 'jugement'][t % 3],
    },
    verrierFou: {
      name: 'Le Verrier fou', act: 2, boss: true, hp: [154, 154], art: 'glassblower', pal: 'rubis', palB: 'or',
      quote: 'Il souffle dans la braise depuis si longtemps qu’il ne sait plus ce qu’il façonne.',
      moves: {
        souffle: { name: 'Souffle de four', dmg: 10, debuff: { brulure: 1 } },
        trempe: { name: 'Trempe', block: 14, buff: { epinesP: 1 } },
        eclats: { name: 'Gerbe d’éclats', dmg: 4, hits: 4 },
        fendre: { name: 'Fendre', debuff: { fel: 2, faib: 1 } },
      },
      ai: (e, t) => ['souffle', 'trempe', 'eclats', 'fendre', 'eclats'][t % 5],
      phase2: {
        cry: 'Le four s’emballe',
        buff: {},
        moves: {
          cassure: { name: 'Cassure', dmg: 6, hits: 3, debuff: { fel: 1 } },
          verreFondu: { name: 'Verre fondu', dmg: 17, curse: 'blessure', n: 1 },
        },
        ai: (e, t) => ['cassure', 'verreFondu', 'trempe', 'souffle'][t % 4],
      },
    },
    rosaceNoire: {
      name: 'La Rosace noire', act: 3, boss: true, hp: [186, 186], art: 'blackRose', pal: 'amethyste', palB: 'rubis',
      quote: 'Elle regarde la nef depuis l’envers du jour.',
      moves: {
        rayon: { name: 'Rayon noir', dmg: 8, hits: 3 },
        tenebres: { name: 'Vitrail de ténèbres', debuff: { fel: 1, faib: 2 }, curse: 'doute', n: 1 },
        eclipse: { name: 'Éclipse', block: 18, buff: { force: 2 } },
        inverse: { name: 'Lumière inversée', dmg: 22, debuff: { brulure: 2 } },
      },
      ai: (e, t) => ['rayon', 'tenebres', 'eclipse', 'inverse', 'rayon'][t % 5],
      phase2: {
        cry: 'L’envers du jour',
        buff: {},
        moves: {
          croises: { name: 'Rayons croisés', dmg: 6, hits: 4 },
          eclipseTotale: { name: 'Éclipse totale', block: 14, debuff: { fel: 2 } },
        },
        ai: (e, t) => ['croises', 'eclipseTotale', 'inverse', 'tenebres'][t % 4],
      },
    },
    jugePlomb: {
      name: 'Le Juge de plomb', act: 3, boss: true, hp: [195, 195], art: 'leadJudge', pal: 'nuit', palB: 'or',
      quote: 'La balance penche toujours du côté de la cendre.',
      start: { plomb: 2 },
      moves: {
        sentence: { name: 'Sentence', dmg: 9, hits: 2 },
        balance: { name: 'Balance faussée', block: 16, buff: { force: 1 } },
        verdict: { name: 'Verdict', dmg: 22 },
        chaines: { name: 'Chaînes de plomb', debuff: { fel: 1, faib: 2 }, curse: 'doute', n: 1 },
      },
      ai: (e, t) => ['sentence', 'chaines', 'balance', 'verdict', 'balance'][t % 5],
      phase2: {
        cry: 'Le plomb fond et le juge se lève',
        buff: {},
        moves: {
          requisitoire: { name: 'Réquisitoire', dmg: 8, hits: 3, debuff: { fel: 1 } },
          execution: { name: 'Exécution', dmg: 26 },
        },
        ai: (e, t) => ['requisitoire', 'chaines', 'execution', 'balance'][t % 4],
      },
    },
    verrierPremier: {
      name: 'Le Verrier premier', act: 3, boss: true, secret: true, hp: [300, 300], art: 'firstGlazier', pal: 'ambre', palB: 'ciel', start: { force: 1 },
      quote: 'Il a soufflé la toute première rosace. Il n’a jamais fini de la regarder.',
      moves: {
        souffle: { name: 'Souffle premier', dmg: 9, hits: 3, debuff: { brulure: 1 } },
        verreVivant: { name: 'Verre vivant', block: 18, buff: { force: 2 } },
        fissure: { name: 'Fissure', dmg: 22, curse: 'blessure', n: 1 },
        recuit: { name: 'Recuit', debuff: { fel: 1, faib: 2 }, curse: 'doute', n: 1 },
      },
      ai: (e, t) => ['souffle', 'recuit', 'verreVivant', 'fissure', 'souffle'][t % 5],
      phase2: {
        cry: 'La première rosace se rallume',
        buff: {},
        moves: {
          refonte: { name: 'Refonte', dmg: 7, hits: 4, debuff: { fel: 1 } },
          rosaceFinale: { name: 'Rosace finale', dmg: 30 },
        },
        ai: (e, t) => ['refonte', 'recuit', 'rosaceFinale', 'verreVivant'][t % 4],
      },
    },
    eveque: {
      name: 'Aldric, l’Évêque de verre', act: 3, boss: true, hp: [198, 198], art: 'bishop', pal: 'saphir',
      moves: {
        rosace: { name: 'Rosace', dmg: 7, hits: 3 },
        hostie: { name: 'Hostie noire', debuff: { faib: 2, fel: 1 }, curse: 'doute', n: 1 },
        ostensoir: { name: 'Ostensoir', block: 20, buff: { force: 2 } },
        lumiereMorte: { name: 'Lumière morte', dmg: 26 },
      },
      ai: (e, t) => ['rosace', 'hostie', 'ostensoir', 'lumiereMorte', 'rosace'][t % 5],
      phase2: {
        cry: 'Le verre se brise sur sa mitre',
        buff: {},
        moves: {
          brise: { name: 'Vitrail brisé', dmg: 8, hits: 3, debuff: { fel: 1 } },
          jugement: { name: 'Jugement dernier', dmg: 28 },
        },
        ai: (e, t) => ['brise', 'hostie', 'jugement', 'ostensoir'][t % 4],
      },
    },
  };

  const ACT_POOLS = {
    1: { normal: ['goule', 'acolyte', 'essaim', 'gargouille', 'ratMoine', 'lecteur', 'cierges', 'ronce', 'pleureuse'], elite: ['chevalierCreux', 'sentinelle', 'abbesse'], boss: 'mereOs', bosses: ['mereOs', 'fossoyeur', 'veuveCire'], name: 'Les Cryptes', pal: 'emeraude' },
    2: { normal: ['penitent', 'vitrailPossede', 'soeur', 'chien', 'cierge', 'clochePleure', 'bedeau', 'queteuse'], elite: ['inquisiteur', 'bourreau', 'reliquaireAmb', 'maitreChapelle'], boss: 'choeur', bosses: ['choeur', 'mereVerriere', 'verrierFou'], name: 'La Nef', pal: 'rubis' },
    3: { normal: ['angeDechu', 'cloche', 'scribe', 'gisant', 'heraut', 'cantor', 'ostensoir', 'confessionnal', 'encenseur', 'colonne'], elite: ['seraphin', 'reflet', 'angePlomb', 'orgue', 'chancelier'], boss: 'eveque', bosses: ['eveque', 'rosaceNoire', 'jugePlomb'], name: 'Le Sanctuaire', pal: 'saphir' },
  };

  G.ENEMIES = ENEMIES;
  G.ACT_POOLS = ACT_POOLS;
})(typeof window !== 'undefined' ? (window.G = window.G || {}) : module.exports);
