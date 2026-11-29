extends SceneTree
## Tests du moteur de règles, sans affichage :
##   godot --headless --path godot -s tests/run_tests.gd
## Compare le moteur Godot au moteur JS de référence (tests/golden.json, généré par
## tools/make-golden.js) : générateur aléatoire, chaque carte, et des combats complets tour par tour.

var failures := 0
var checks := 0


func _init() -> void:
	Db.ensure()
	var golden: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tests/golden.json"))
	test_rng(golden.rng)
	test_cards(golden)
	test_fights(golden.fights)
	test_snapshot()
	test_run_flow()
	test_meta(golden.meta)
	test_saves()
	print("")
	if failures == 0:
		print("TOUS LES TESTS PASSENT (%d vérifications)" % checks)
	else:
		print("ÉCHECS : %d sur %d vérifications" % [failures, checks])
	quit(1 if failures > 0 else 0)


func check(ok: bool, what: String) -> bool:
	checks += 1
	if not ok:
		failures += 1
		if failures <= 25:
			print("  ✗ ", what)
	return ok


# ------------------------------------------------------------------ outils
## Remet les réels entiers en entiers (JSON) pour comparer des structures.
static func norm(v: Variant) -> Variant:
	match typeof(v):
		TYPE_FLOAT:
			return int(v) if v == floor(v) else v
		TYPE_DICTIONARY:
			var out := {}
			var keys: Array = v.keys()
			keys.sort()
			for k in keys:
				out[k] = norm(v[k])
			return out
		TYPE_ARRAY:
			return v.map(func(x): return norm(x))
	return v


static func sorted_st(st: Dictionary) -> Dictionary:
	var out := {}
	for k in st:
		if st[k] != 0:
			out[k] = st[k]
	return out


static func ids(cards: Array) -> Array:
	return cards.map(func(c): return c.id + ("+" if c.up else ""))


static func digest(c: Combat) -> Dictionary:
	return norm({
		"p": {"hp": c.p.hp, "maxHp": c.p.maxHp, "block": c.p.block, "st": sorted_st(c.p.st)},
		"e": c.enemies.map(func(x): return {"hp": x.hp, "block": x.block, "st": sorted_st(x.st), "move": x.moveKey, "away": x.away}),
		"ink": c.ink, "hand": ids(c.hand), "pile": ids(c.pile), "discard": ids(c.discard), "exhausted": ids(c.exhausted),
		"over": c.over, "won": c.won,
	})


static func diff(a: Variant, b: Variant, path: String = "") -> String:
	if typeof(a) == TYPE_DICTIONARY and typeof(b) == TYPE_DICTIONARY:
		for k in a:
			if not b.has(k):
				return "%s.%s absent côté Godot" % [path, k]
			var d := diff(a[k], b[k], path + "." + str(k))
			if d != "":
				return d
		for k in b:
			if not a.has(k):
				return "%s.%s en trop côté Godot (%s)" % [path, k, b[k]]
		return ""
	if a != b:
		return "%s : attendu %s, obtenu %s" % [path, JSON.stringify(a), JSON.stringify(b)]
	return ""


static func base_run(hero: String, relics: Array, deck: Variant, seed_value: int) -> RunState:
	var run := RunState.new(1)
	var h: Dictionary = Db.heroes[hero]
	run.data = {
		"hero": hero, "hp": int(h.hp), "maxHp": int(h.hp), "gold": 100, "palier": 0, "pacts": [], "skills": [],
		"deck": [], "relics": relics.duplicate(), "potions": [], "act": 1, "step": 0, "history": [], "actSeen": {},
		"seenEvents": [], "stats": {"kills": 0, "elites": 0, "bosses": 0, "cards": 0, "time": 0}, "removeCost": 75,
		"bosses": {}, "uidNext": 1,
	}
	for id in (deck if deck != null else h.deck):
		var s: String = id
		run.data.deck.append(run.new_card(s.trim_suffix("+"), s.ends_with("+")))
	run.rng = Rng.new(seed_value)
	return run


# ------------------------------------------------------------------ 1. générateur
func test_rng(g: Dictionary) -> void:
	print("Générateur mulberry32…")
	var r := Rng.new(int(g.seed))
	var ok := true
	for v in g.values:
		var x := r.next_float()
		if absf(x - float(v)) > 1e-12:
			ok = false
	check(ok, "les tirages du générateur diffèrent du jeu web")


# ------------------------------------------------------------------ 2. cartes une à une
func test_cards(golden: Dictionary) -> void:
	print("Cartes (%d cas)…" % golden.cards.size())
	var sits := {}
	for s in golden.situations:
		sits[s.name] = s
	for case in golden.cards:
		var s: Dictionary = sits[case.situation]
		var run := base_run("chevalier", ["gantFer", "clocheBronze"], null, 1)
		var spec: Array = s.e.map(func(x): return {"id": x.id, "minion": x.minion} if x.has("minion") else {"id": x.id})
		var c := Combat.new(run, spec)
		c.p = Combat._ints(s.p.duplicate(true))
		c.p.uid = "p"
		for i in s.e.size():
			var x: Dictionary = s.e[i]
			var en: Dictionary = c.enemies[i]
			en.hp = int(x.hp)
			en.maxHp = 60
			en.block = int(x.block)
			en.st = Combat._ints(x.st)
			en.moveKey = x.move
			en.turn = 1
			en.intent = Combat.def_of(en).moves[x.move]
		c.pile = golden.pile.map(func(id): return run.new_card(id))
		c.hand = golden.hand.map(func(id): return run.new_card(id))
		c.discard = [run.new_card("taille")]
		c.turn = 2
		for k in s.stats:
			c.stats[k] = int(s.stats[k])
		var card := run.new_card(case.card, case.up)
		c.hand.append(card)
		c.refresh_copy()
		c.ink = 5
		var played := c.play(card)
		var label := "%s%s (%s)" % [case.card, "+" if case.up else "", case.situation]
		if not check(played == case.played, label + " : jouable différent"):
			continue
		var d := diff(norm(case.after), digest(c))
		check(d == "", label + " " + d)
		var st: Variant = norm({"atkTurn": c.stats.atkTurn, "playedTurn": c.stats.playedTurn, "paid": c.stats.paid, "played": c.stats.played, "dealt": c.stats.dealt})
		var d2 := diff(norm(case.stats), st)
		check(d2 == "", label + " statistiques" + d2)


# ------------------------------------------------------------------ 3. combats complets
## Bot déterministe identique à celui de tools/make-golden.js.
static func bot_turn(c: Combat) -> void:
	var guard := 0
	while not c.over and guard < 30:
		guard += 1
		var best: Variant = null
		for x in c.alive():
			if best == null or x.hp + x.block < best.hp + best.block:
				best = x
		if best != null:
			c.set_target(best.uid)
		var k: Variant = null
		for x in c.hand:
			if c.can_play(x):
				k = x
				break
		if k == null:
			break
		c.play(k)


func test_fights(fights: Array) -> void:
	print("Combats complets (%d)…" % fights.size())
	for f in fights:
		var run := base_run(f.hero, f.relics, f.deck, int(f.seed))
		var spec: Variant = f.spec if typeof(f.spec) == TYPE_STRING else (f.spec as Array).map(func(x): return Combat._ints(x))
		var c := Combat.new(run, spec)
		c.start()
		var trace: Array = [digest(c)]
		var turns := 0
		while not c.over and turns < 40:
			turns += 1
			bot_turn(c)
			trace.append(digest(c))
			if c.over:
				break
			c.end_turn()
			c.enemy_turn()
			if c.over:
				trace.append(digest(c))
				break
			c.start_turn()
			trace.append(digest(c))
		var label := "combat %s/%s (graine %d)" % [f.hero, f.spec if typeof(f.spec) == TYPE_STRING else f.spec[0].id, f.seed]
		var expected: Array = f.trace
		var ok := check(trace.size() == expected.size(), "%s : %d états au lieu de %d" % [label, trace.size(), expected.size()])
		for i in mini(trace.size(), expected.size()):
			var d := diff(norm(expected[i]), trace[i])
			if not check(d == "", "%s, état %d %s" % [label, i, d]):
				ok = false
				break
		check(int(run.data.gold) == int(f.gold), label + " : or différent")
		if ok:
			print("  ✓ %s (%s)" % [label, "victoire" if c.won else "défaite"])


# ------------------------------------------------------------------ 4. photo et reprise d'un combat
func test_snapshot() -> void:
	print("Photo et reprise d'un combat…")
	var run := base_run("sorciere", ["cendrier"], null, 77)
	var c := Combat.new(run, [{"id": "goule", "minion": "pack2"}, {"id": "essaim", "minion": "pack2"}])
	c.start()
	bot_turn(c)
	var snap := c.snapshot()
	var json := JSON.stringify(snap)
	var c2 := Combat.restore(run, JSON.parse_string(json))
	check(diff(digest(c), digest(c2)) == "", "la reprise d'un combat ne restitue pas l'état exact")


# ------------------------------------------------------------------ 5. parcours d'une ascension
func test_run_flow() -> void:
	print("Parcours d'une ascension (portes, butin, marchand)…")
	for hero in Db.heroes:
		var run := RunState.new(4242)
		run.new_run(hero)
		check(run.data.deck.size() == 10, hero + " : paquet de départ")
		check(run.data.doors.size() == 3, hero + " : 3 portes au premier étage")
		var stock := run.make_stock()
		check(stock.cards.size() == 5 and stock.potions.size() == 3, hero + " : étal du marchand")
		var ok := true
		for act in [1, 2, 3]:
			for step in Db.floors() + 1:
				var doors: Array = run.data.doors
				if step == Db.floors():
					ok = ok and doors.size() == 1 and doors[0].type == "boss"
				else:
					ok = ok and doors.size() >= 1
				run.choose_door(0)
				if step < Db.floors():
					run.finish_step()
			if act < 3:
				run.start_next_act()
		check(ok, hero + " : un gardien au bout de chaque acte")
	var r := RunState.new(5)
	r.new_run("chevalier")
	var c := Combat.new(r, "goule")
	c.start()
	c.enemies[0].hp = 0
	c.check_end()
	var rw := r.combat_won(c, "combat", "")
	check(int(rw.gold) >= 14 and rw.cards.size() == 3, "butin d'un combat ordinaire")


# ------------------------------------------------------------------ 6. méta-progression et code de transfert
func test_meta(g: Dictionary) -> void:
	print("Méta-progression et code de transfert du jeu web…")
	for x in g.levels:
		check(diff(norm(x.lv), norm(MetaState.level_of(int(x.xp)))) == "", "niveau pour %d exp." % int(x.xp))
	for x in g.runXp:
		check(MetaState.run_xp(Combat._ints(x.run), x.won) == int(x.xp), "expérience d'une ascension")
	Storage.dir = "user://tests"
	DirAccess.make_dir_recursive_absolute(Storage.dir)
	Storage.drop(Storage.META_FILE)
	Storage.drop(Storage.RUN_FILE)
	var meta := MetaState.new()
	var err := Storage.import_code(g.transfer.code, meta)
	check(err == "", "import du code web : " + err)
	check(int(meta.hero("chevalier").xp) == int(g.transfer.xp), "expérience importée")
	check(meta.hero("chevalier").alloc == ["ch_a1", "ch_b1"], "compétences importées")
	check(int(meta.data.guardians) == int(g.transfer.guardians) and meta.hero_unlocked("saigneur"), "gardiens et héros éveillés")
	check(int(meta.stats().kills) == int(g.transfer.kills), "statistiques importées")
	check(meta.max_palier("chevalier") == 1 and meta.has_ach("victoire"), "paliers et succès importés")
	var run := Storage.load_run(meta)
	if check(run != null, "partie importée"):
		check(run.data.hero == g.transfer.hero and run.data.deck.size() == int(g.transfer.deck), "paquet importé")
		check(run.data.resume != null and run.data.resume.screen == "combat", "combat en cours importé")
		var c := Combat.restore(run, run.data.resume.snap)
		var d := diff(norm(g.transfer.combat), digest(c))
		check(d == "", "reprise du combat venu du web " + d)
		c.end_turn()
		c.enemy_turn()
		check(not c.over or c.p.hp >= 0, "le combat repris se poursuit")
	check(Storage.import_code("n’importe quoi", meta) != "", "un code invalide est refusé")
	var broken: String = g.transfer.code.substr(0, g.transfer.code.length() - 8)
	check(Storage.import_code(broken, meta) != "", "un code tronqué est refusé")
	# aller-retour : export depuis Godot, import dans une progression vierge
	var code := Storage.export_code(meta)
	var fresh := MetaState.new()
	check(Storage.import_code(code, fresh) == "" and int(fresh.hero("chevalier").xp) == 700, "aller-retour du code de transfert")
	# succès et éveil
	var m2 := MetaState.new()
	var r2 := RunState.new(11, m2)
	r2.new_run("chevalier")
	var cb := Combat.new(r2, "goule")
	cb.start()
	for x in cb.enemies:
		x.hp = 0
	cb.check_end()
	r2.combat_won(cb, "boss", "")
	check(m2.has_ach("premier") and m2.has_ach("gardien"), "succès « Premier sang » et « Briseur de gardien »")
	check(m2.hero_unlocked("sorciere") and not m2.hero_unlocked("saigneur"), "la Sorcière s'éveille après un gardien")
	check(not r2.card_pool("u").has("tourbillon"), "carte verrouillée absente des récompenses")
	m2.data.ach.meute = 1
	check(r2.card_pool("u").has("tourbillon"), "carte débloquée par un succès")
	var res := r2.end_run(true)
	check(int(res.palier) == 1 and int(m2.data.wins) == 1 and int(res.xp) > 0, "victoire : palier 1 et expérience")
	check(m2.points("chevalier") >= 1 and m2.learn("chevalier", "ch_a1") and not m2.learn("chevalier", "ch_a3"), "arbre : on apprend dans l'ordre de la branche")


# ------------------------------------------------------------------ 7. sauvegarde et relecture d'une partie
func test_saves() -> void:
	print("Sauvegarde et relecture d'une partie…")
	Storage.dir = "user://tests"
	var meta := MetaState.new()
	var run := RunState.new(321, meta)
	run.new_run("saigneur", 0, ["fer"])
	run.choose_door(0)
	run.finish_step()
	Storage.save_run(run)
	var back := Storage.load_run(meta)
	check(back != null and diff(norm(run.data), norm(back.data)) == "", "la partie relue est identique")
	if back != null:
		check(back.rng.get_state() == run.rng.get_state(), "le hasard reprend au même point")
		check(diff(norm(run.make_doors()), norm(back.make_doors())) == "", "mêmes portes après relecture")
	# une sauvegarde abîmée : on se rabat sur la copie de secours
	var f := FileAccess.open(Storage.dir.path_join(Storage.RUN_FILE), FileAccess.WRITE)
	f.store_string("{ abîmé")
	f.close()
	check(Storage.load_run(meta) != null, "copie de secours utilisée si la sauvegarde est abîmée")
	Storage.save_meta(meta)
	check(Storage.load_meta().data.runs == meta.data.runs, "méta relue")
	Storage.clear_run()
	check(not Storage.has_run(), "partie effacée")
	Storage.dir = "user://"
