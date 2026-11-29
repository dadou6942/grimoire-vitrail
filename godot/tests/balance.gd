extends SceneTree
## Bot d'équilibrage, transposé de tools/balance.js : joue des ascensions complètes (3 actes)
## et mesure le taux de victoire par héros, à comparer avec la version web.
##   godot --headless --path godot -s tests/balance.gd -- [parties] [héros]
## Exemple : ... -s tests/balance.gd -- 400 sorciere


func _init() -> void:
	Db.ensure()
	var args := OS.get_cmdline_user_args()
	var n := int(args[0]) if args.size() > 0 else 300
	var heroes: Array = [args[1]] if args.size() > 1 else Db.heroes.keys()
	var rng := Rng.new(int(Time.get_unix_time_from_system()))
	for hero in heroes:
		var wins := 0
		var deaths := {}
		for i in n:
			var r := run_once(hero, int(rng.next_float() * 1e9))
			if r.won:
				wins += 1
			else:
				var k := "acte %d (%s)" % [r.act, r.step]
				deaths[k] = int(deaths.get(k, 0)) + 1
		print("Héros : %s — victoires %d/%d (%.1f %%)" % [hero, wins, n, 100.0 * wins / n])
		var keys := deaths.keys()
		keys.sort()
		for k in keys:
			print("  morts en %s : %d" % [k, deaths[k]])
	quit(0)


## Un tour : couvre l'attaque annoncée, puis frappe (même score que tools/balance.js).
static func play_turn(c: Combat) -> void:
	var guard := 0
	while not c.over and guard < 30:
		guard += 1
		var al := c.alive()
		if not al.is_empty():
			var weakest: Dictionary = al[0]
			for x in al:
				if x.hp + x.block < weakest.hp + weakest.block:
					weakest = x
			c.set_target(weakest.uid)
		var playable: Array = c.hand.filter(func(k): return c.can_play(k))
		if playable.is_empty():
			break
		var need := maxi(0, c.incoming_raw() - c.p.block)
		var best: Dictionary = {}
		var best_score := -INF
		for k in playable:
			var s := score(c, k, need)
			if s > best_score:
				best_score = s
				best = k
		c.play(best)


static func score(c: Combat, k: Dictionary, need: int) -> float:
	var d := Db.card_def(k)
	var v := Db.card_vals(k)
	var cost := maxf(0.5, Db.card_cost(k))
	var s := 0.0
	if d.type == "pow":
		s += 30
	if v.get("d", 0):
		s += c.preview_damage(v.d) * (2 if k.id == "doubleTaille" else 1) / cost
	if v.get("b", 0):
		s += (mini(v.b, need) * 1.4 if need > 0 else v.b * 0.2) / cost
	if v.get("n", 0) or k.id == "lameVitrail" or k.id == "bastion":
		s += 4
	if k.id == "ferContreFer":
		s += c.preview_damage(c.p.block) / cost
	if k.id == "echoCloche":
		s += c.p.block if need > 0 else 0
	if k.id == "lumiereChoeur":
		s += 8 if c.p.hp < c.p.maxHp * 0.6 else 0
	if v.get("u", 0):
		s += v.u * 1.6 / cost
	if v.get("h", 0):
		s += v.h / cost if c.p.hp < c.p.maxHp * 0.7 else 0.0
	var hp_cost := Db.card_hp(k)
	if hp_cost:
		s -= 50.0 if c.p.hp < c.p.maxHp * 0.35 else hp_cost * 0.6
	if v.get("d", 0) and c.preview_damage(v.d) >= c.e().hp + c.e().block:
		s += 100
	return s


static func fight(run: RunState, spec: Variant) -> bool:
	var c := Combat.new(run, spec)
	c.start()
	var turns := 0
	while not c.over and turns < 60:
		turns += 1
		play_turn(c)
		if c.over:
			break
		c.end_turn()
		c.enemy_turn()
		if c.over:
			break
		c.start_turn()
	c.finish()
	return c.won


static func reward(run: RunState, boost: float) -> void:
	var ch := run.card_choices(3, boost)
	var rank := {"r": 3, "u": 2, "c": 1}
	ch.sort_custom(func(a, b): return rank.get(Db.cards[a].rarity, 0) > rank.get(Db.cards[b].rarity, 0))
	if run.rng.next_float() < 0.85 and not ch.is_empty():
		run.add_card(ch[0])


static func run_once(hero: String, seed_value: int) -> Dictionary:
	var run := RunState.new(seed_value)
	run.new_run(hero)
	for act in [1, 2, 3]:
		run.data.act = act
		var pool := Db.act_pool(act)
		var loners: Array = pool.normal.filter(func(x): return not Db.enemies[x].get("pack", false))
		var plan := ["combat", "combat", "event" if run.rng.next_float() < 0.5 else "combat", "elite", "altar", "boss"]
		for step in plan:
			if step in ["combat", "elite", "boss"]:
				var id: String = run.boss_of(act) if step == "boss" else (run.rng.pick(pool.elite) if step == "elite" else run.rng.pick(pool.normal))
				var spec: Variant = id
				if step == "combat" and Db.enemies[id].get("pack", false):
					spec = [{"id": id, "minion": "pack3"}, {"id": id, "minion": "pack3"}, {"id": id, "minion": "pack3"}]
				elif step == "combat" and run.rng.next_float() < 0.3:
					var n := 2 if run.rng.next_float() < 0.5 else 3
					spec = []
					for i in n:
						spec.append({"id": run.rng.pick(loners), "minion": "pack%d" % n})
				elif step == "elite" and run.rng.next_float() < 0.45:
					spec = [{"id": id}]
					for i in (1 if run.rng.next_float() < 0.8 else 2):
						spec.append({"id": run.rng.pick(loners), "minion": "escort"})
				if not fight(run, spec):
					return {"won": false, "act": act, "step": step}
				run.gain_gold(30 if step == "elite" else (60 if step == "boss" else 15))
				for fx in run.effects():
					var hooks: Dictionary = fx.get("hooks", {})
					if hooks.has("combatEnd"):
						Effects.run_ops(hooks.combatEnd, Effects.make_ctx(null, run))
				reward(run, 0.1 if step == "elite" else (1.0 if step == "boss" else 0.0))
				if step == "elite":
					run.gain_random_relic()
				if step == "boss":
					run.gain_relic(run.rng.pick(run.relic_pool(["boss"])))
					run.heal(run.data.maxHp)
			elif step == "altar":
				if run.data.hp < run.data.maxHp * 0.7 and not run.has("ostensoir"):
					run.heal(int(Combat._js_round(run.data.maxHp * 0.3)) + (15 if run.has("sceau") else 0))
				else:
					run.upgrade_random(1)
			elif step == "event":
				run.heal(10)
			if run.rng.next_float() < 0.15:
				run.upgrade_random(1)
	return {"won": true, "act": 3, "step": "fin"}
