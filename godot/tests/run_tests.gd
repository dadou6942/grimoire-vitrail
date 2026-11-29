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
