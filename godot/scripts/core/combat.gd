class_name Combat
extends RefCounted
## Règles de combat, transposées fidèlement de la classe Combat de js/engine.js.
## Aucun affichage ici : l'interface écoute le signal `event` (mêmes événements que le jeu web :
## hit, block, status, draw, victory…) et lit l'état (p, enemies, hand…).
## Héros p et ennemis sont des Dictionary sérialisables (sauvegarde, tests dorés).

signal event(ev: Dictionary)

const HAND_MAX := 10

var run: RunState
var rng: Rng
var mod: String = ""
var spec: Array = []
var enemies: Array = []
var target := 0
var p: Dictionary = {}
var pile: Array = []
var hand: Array = []
var discard: Array = []
var exhausted: Array = []
var ink := 0
var turn := 0
var stats: Dictionary = {}
var killed: Array = []  ## uid des ennemis tombés
var hidden := false
var stolen := 0
var over := false
var won := false
var hp_low_used := false
var last_atk: Variant = null  ## { id, dmg } : dernière attaque jouée (le Lecteur sans yeux la recopie)
var reform: Variant = null  ## { uid, turns } : éclats d'une gardienne brisée
var bonus_relic := 0
var events_log: Array = []  ## tous les événements émis (utile aux tests et au débogage)
var log_events := false


## spec : identifiant d'ennemi, ou liste [{ id, minion: "pack2" | "pack3" | "escort" }]
func _init(run_state: RunState, enemy_spec: Variant, door_mod: String = "") -> void:
	Db.ensure()
	run = run_state
	rng = run_state.rng
	mod = door_mod
	var list: Array = [{"id": enemy_spec}] if typeof(enemy_spec) == TYPE_STRING else enemy_spec
	for s in list:
		spec.append((s as Dictionary).duplicate())
	for i in list.size():
		var s: Dictionary = list[i]
		var scale: Variant = Db.rules.minion.get(s.minion) if s.has("minion") else null
		var e := make_enemy(s.id, i, scale)
		if s.has("spawned"):
			e.spawnedBy = s.spawned
		enemies.append(e)
	p = {"uid": "p", "hp": int(run.data.hp), "maxHp": int(run.data.maxHp), "block": 0, "st": {}}
	for c in run.data.deck:
		pile.append((c as Dictionary).duplicate())
	rng.shuffle(pile)
	stats = {"played": 0, "dealt": 0, "atkTurn": 0, "playedTurn": 0, "burn": 0, "paid": 0, "maxBlock": 0, "hpLost": 0, "cards": {}}
	hidden = mod == "brume"
	for e in enemies:
		effect_hook("enemySpawn", e)


func make_enemy(id: String, idx: int, scale: Variant) -> Dictionary:
	var def: Dictionary = Db.enemies[id]
	var lo := float(def.hp[0])
	var hi := float(def.hp[1])
	var hp := int(_js_round(lo + rng.next_float() * (hi - lo)))
	if scale != null:
		hp = maxi(6, int(_js_round(hp * float(scale.hp))))
	if mod == "cuirasse":
		hp = int(_js_round(hp * 1.15))
	var pal := int(run.data.get("palier", 0))
	if pal >= 1:
		hp = int(_js_round(hp * 1.1))
	if pal >= 5 and def.get("boss", false):
		hp = int(_js_round(hp * 1.2))
	var st: Dictionary = {}
	for k in def.get("start", {}):
		st[k] = int(def.start[k])
	var e := {
		"uid": "e%d" % idx, "id": id, "name": def.name, "hp": hp, "maxHp": hp, "block": 0,
		"st": st, "intent": null, "turn": idx, "moveKey": null,
		"minion": scale != null, "dmgMul": float(scale.dmg) if scale != null else 1.0,
		"away": false, "splitDone": false, "spawnedBy": null,
	}
	if mod == "fervent":
		st.force = int(st.get("force", 0)) + (1 if scale != null else 2)
	if pal >= 2 and def.get("elite", false):
		st.force = int(st.get("force", 0)) + 2
	if pal >= 5 and def.get("boss", false):
		st.force = int(st.get("force", 0)) + 1
	if mod == "cuirasse":
		e.block = 5 if scale != null else 10
	return e


## Math.round du JavaScript (les demis vont vers +∞).
static func _js_round(x: float) -> float:
	return floor(x + 0.5)


static func def_of(e: Dictionary) -> Dictionary:
	return Db.enemies[e.id]


static func is_elite_or_boss(e: Dictionary) -> bool:
	var d := def_of(e)
	return d.get("elite", false) or d.get("boss", false)


func emit(ev: Dictionary) -> void:
	if log_events:
		events_log.append(ev)
	event.emit(ev)


# ------------------------------------------------------------------ ennemis et cible
## Cible courante (ou premier ennemi debout).
func e() -> Dictionary:
	if target < enemies.size():
		var t: Dictionary = enemies[target]
		if t.hp > 0 and not t.away:
			return t
	for x in enemies:
		if x.hp > 0 and not x.away:
			return x
	return enemies[0]


func alive() -> Array:
	return enemies.filter(func(x): return x.hp > 0 and not x.away)


func set_target(uid: String) -> void:
	for i in enemies.size():
		var x: Dictionary = enemies[i]
		if x.uid == uid and x.hp > 0 and not x.away:
			target = i
			return


func start() -> void:
	effect_hook("combatStart")
	start_turn()


# ------------------------------------------------------------------ crochets (reliques, pactes, compétences)
func effect_hook(name: String, arg: Variant = null) -> void:
	for fx in run.effects():
		var hooks: Dictionary = fx.get("hooks", {})
		if not hooks.has(name):
			continue
		var ctx := Effects.make_ctx(self, run, {}, arg if name == "cardPlayed" else {})
		if name == "enemySpawn" or name == "enemyKilled":
			ctx.enemy = arg
		var before := _signature() if fx.has("relic") else ""
		Effects.run_ops(hooks[name], ctx)
		if fx.has("relic") and _signature() != before:
			emit({"t": "relic", "id": fx.relic})


func _signature() -> String:
	return var_to_str([p.block, p.st, e().st, ink, hand.size()])


# ------------------------------------------------------------------ API des cartes, reliques et fioles
## Renvoie les dégâts réellement infligés (hors Armure) ; drain = part rendue en PV.
func attack(base: int, hits: int = 1, drain: float = 0.0) -> int:
	var before: int = stats.dealt
	var tgt := e()
	for i in hits:
		if tgt.hp <= 0:
			break
		damage(p, tgt, base, true, i)
	var dealt: int = stats.dealt - before
	if drain > 0.0 and dealt > 0 and p.hp > 0:
		heal(int(floor(dealt * drain)))
	return dealt


func attack_all(base: int, hits: int = 1) -> void:
	for x in alive():
		for i in hits:
			if x.hp > 0:
				damage(p, x, base, true, i)


func pay_hp(n: int) -> void:
	if n <= 0:
		return
	p.hp = maxi(0, p.hp - n)
	stats.paid += n
	stats.hpLost += n
	emit({"t": "pay", "n": n})
	if p.st.get("soif", 0):
		self_status("force", p.st.soif)
	check_low()
	check_end()


func add_to_hand(id: String, n: int = 1) -> void:
	for i in n:
		if hand.size() >= HAND_MAX:
			break
		var c := run.new_card(id)
		c.temp = true
		hand.append(c)
		emit({"t": "draw", "card": c})


func burn() -> int:
	return int(e().st.get("brulure", 0))


func pierce(n: int) -> void:
	hit(e(), n, false, "pierce")


func block(n: int) -> void:
	if n <= 0:
		return
	p.block += n
	stats.maxBlock = maxi(stats.maxBlock, p.block)
	emit({"t": "block", "who": "p", "n": n})
	if p.st.get("banniere", 0) and e().hp > 0:
		hit(e(), p.st.banniere, false, "banner")


func apply(st: String, n: int, tgt: Variant = null) -> void:
	var x: Dictionary = tgt if tgt != null else e()
	if x.hp <= 0:
		return
	x.st[st] = int(x.st.get(st, 0)) + n
	emit({"t": "status", "who": "e", "uid": x.uid, "st": st, "n": n})


func self_status(st: String, n: int) -> void:
	p.st[st] = int(p.st.get(st, 0)) + n
	emit({"t": "status", "who": "p", "st": st, "n": n})


func draw(n: int) -> void:
	for i in n:
		if hand.size() >= HAND_MAX:
			break
		if pile.is_empty():
			if discard.is_empty():
				break
			pile = rng.shuffle(discard)
			discard = []
			emit({"t": "reshuffle"})
		var c: Dictionary = pile.pop_back()
		hand.append(c)
		emit({"t": "draw", "card": c})


func gain_ink(n: int) -> void:
	ink += n
	emit({"t": "ink", "n": n})


func heal(n: int) -> void:
	var before: int = p.hp
	p.hp = mini(p.maxHp, p.hp + n)
	emit({"t": "heal", "who": "p", "n": p.hp - before})


func enemy_attacks() -> bool:
	var it: Variant = e().intent
	return it != null and int(it.get("dmg", 0)) > 0


## Dégâts annoncés par un ennemi (tous coups compris), comme dans Parade parfaite.
func intent_damage(x: Dictionary) -> int:
	var it: Variant = x.intent
	if it == null or not it.get("dmg", 0):
		return 0
	return calc_damage(x, p, int(it.dmg), true) * int(it.get("hits", 1))


# ------------------------------------------------------------------ dégâts
func calc_damage(src: Dictionary, tgt: Dictionary, base: int, is_attack: bool) -> int:
	var d := int(_js_round(base * float(src.get("dmgMul", 1.0)))) + (int(src.st.get("force", 0)) if is_attack else 0)
	if is_attack and src.st.get("faib", 0):
		d = int(floor(d * 0.75))
	if tgt.st.get("fel", 0):
		d = int(floor(d * 1.5))
	return maxi(0, d)


func damage(src: Dictionary, tgt: Dictionary, base: int, is_attack: bool, idx: int = 0) -> void:
	var d := calc_damage(src, tgt, base, is_attack)
	hit(tgt, d, is_attack, "", idx)
	if is_attack:
		var th := int(tgt.st.get("epines", 0)) + int(tgt.st.get("epinesP", 0))
		if th > 0 and src.hp > 0:
			hit(src, th, false, "thorns", idx)


func hit(tgt: Dictionary, d: int, _is_attack: bool, kind: String = "", idx: int = 0) -> void:
	if tgt.hp <= 0:
		return
	var blocked := mini(tgt.block, d)
	tgt.block -= blocked
	var dmg := d - blocked
	tgt.hp = maxi(0, tgt.hp - dmg)
	var who := "p" if tgt.uid == "p" else "e"
	if who == "e":
		stats.dealt += dmg
	else:
		stats.hpLost += dmg
	emit({"t": "hit", "who": who, "uid": tgt.uid, "dmg": dmg, "blocked": blocked, "kind": kind, "idx": idx})
	if who == "e" and dmg > 0 and p.st.get("calice", 0) and p.hp > 0 and kind != "burn":
		p.hp = mini(p.maxHp, p.hp + int(p.st.calice))
	if who == "p":
		check_low()
	if who == "e" and tgt.hp > 0 and tgt.st.get("plomb", 0) and d > 0 and kind != "burn" and kind != "self":
		tgt.block += int(tgt.st.plomb)
		emit({"t": "block", "who": "e", "uid": tgt.uid, "n": tgt.st.plomb})
	if who == "e" and tgt.hp > 0 and def_of(tgt).has("split") and not tgt.splitDone and tgt.hp * 2 <= tgt.maxHp:
		split(tgt)
	if who == "e" and tgt.hp <= 0:
		enemy_down(tgt)
	check_end()


## La gardienne se brise : elle s'efface et laisse place à ses éclats.
func split(x: Dictionary) -> void:
	x.splitDone = true
	x.away = true
	x.block = 0
	var sp: Dictionary = def_of(x).split
	var made: Array = []
	for id in sp.into:
		var idx := enemies.size()
		spec.append({"id": id, "spawned": x.uid})
		var n := make_enemy(id, idx, null)
		n.spawnedBy = x.uid
		n.hp = maxi(8, int(ceil(float(x.hp) / sp.into.size())))
		n.maxHp = n.hp
		enemies.append(n)
		made.append(n)
		effect_hook("enemySpawn", n)
		n.st.force = maxi(int(n.st.get("force", 0)), int(x.st.get("force", 0)))
		n.moveKey = choose_move(n)
		n.intent = def_of(n).moves[n.moveKey]
	reform = {"uid": x.uid, "turns": int(sp.turns)}
	if enemies[target] == x:
		target = enemies.find(made[0])
	emit({"t": "split", "uid": x.uid, "ids": made.map(func(m): return m.uid), "turns": sp.turns})


## Fin du tour ennemi : les éclats encore debout se ressoudent au bout de quelques tours.
func tick_reform() -> void:
	if reform == null or over:
		return
	reform.turns -= 1
	var shards := enemies.filter(func(s): return s.spawnedBy == reform.uid and s.hp > 0 and not s.away)
	if shards.is_empty():
		reform = null
		return
	if reform.turns > 0:
		return
	var m: Dictionary = {}
	for x in enemies:
		if x.uid == reform.uid:
			m = x
	var total := 0
	for s in shards:
		total += int(s.hp)
		s.away = true
	m.away = false
	m.hp = mini(m.maxHp, total + 10)
	m.block = 0
	reform = null
	target = enemies.find(m)
	emit({"t": "reform", "uid": m.uid, "from": shards.map(func(s): return s.uid)})


## Le Lecteur sans yeux annonce la copie de ta dernière attaque.
func refresh_copy() -> void:
	for x in alive():
		var m: Variant = def_of(x).moves.get(x.moveKey)
		if m == null or not m.has("copy"):
			continue
		var dmg := maxi(int(m.get("min", 3)), int(_js_round(last_atk.dmg * float(m.copy))) if last_atk != null else 0)
		var it: Dictionary = (m as Dictionary).duplicate()
		it.dmg = dmg
		if last_atk != null and Db.cards.has(last_atk.id):
			it.name = "%s : %s" % [m.name, Db.cards[last_atk.id].name]
		x.intent = it


func check_low() -> void:
	if hp_low_used or p.hp <= 0 or p.hp * 2 >= p.maxHp:
		return
	hp_low_used = true
	effect_hook("hpLow")


func enemy_down(x: Dictionary) -> void:
	if killed.has(x.uid):
		return
	killed.append(x.uid)
	emit({"t": "enemyDeath", "uid": x.uid, "id": x.id})
	if def_of(x).get("quickRelic", false) and int(x.st.get("scelle", 0)) > 0:
		bonus_relic += 1
		emit({"t": "opened", "uid": x.uid})
	for o in alive():
		if o.st.get("veillee", 0):
			o.st.force = int(o.st.get("force", 0)) + int(o.st.veillee)
			emit({"t": "status", "who": "e", "uid": o.uid, "st": "force", "n": o.st.veillee})
	effect_hook("enemyKilled", x)


func check_end() -> void:
	if over:
		return
	if alive().is_empty():
		over = true
		won = true
		emit({"t": "victory"})
	elif p.hp <= 0:
		over = true
		won = false
		emit({"t": "playerDeath"})


func preview_damage(base: int) -> int:
	return calc_damage(p, e(), base, true)


# ------------------------------------------------------------------ tours
func start_turn() -> void:
	turn += 1
	if not p.st.get("rempart", 0):
		p.block = 0
	p.st.epines = 0
	ink = run.energy_per_turn()
	if p.st.get("veille", 0):
		ink += int(p.st.veille)
		p.st.veille = 0
	stats.atkTurn = 0
	stats.playedTurn = 0
	if p.st.get("martyre", 0):
		block(p.st.martyre)
	if p.st.get("brasier", 0):
		apply("brulure", p.st.brasier)
	if p.st.get("pacte", 0):
		pay_hp(p.st.pacte)
		gain_ink(1)
	if int(p.st.get("brulure", 0)) > 0 and not over:
		var b := int(p.st.brulure)
		var dmg := mini(p.hp, b)
		p.hp -= dmg
		stats.hpLost += dmg
		p.st.brulure = b - 1
		emit({"t": "hit", "who": "p", "uid": "p", "dmg": dmg, "blocked": 0, "kind": "burn", "idx": 0})
		check_low()
		check_end()
	if over:
		return
	draw(maxi(1, run.draw_per_turn() + int(p.st.get("vigilance", 0))))
	effect_hook("turnStart")
	choose_intents()
	emit({"t": "turnStart", "turn": turn})


## IA déclarative : cycle de coups, ou tirage au sort (voir tools/effects.js).
func choose_move(x: Dictionary) -> String:
	var ai: Dictionary = def_of(x).ai
	var t: int = x.turn
	if ai.type == "cycle":
		return ai.seq[t % ai.seq.size()]
	if t == 0 and ai.has("first"):
		return ai.first
	return ai.yes if rng.next_float() < float(ai.p) else ai.no


func choose_intents() -> void:
	for x in alive():
		x.moveKey = choose_move(x)
		x.intent = def_of(x).moves[x.moveKey]
	refresh_copy()


func can_play(card: Dictionary) -> bool:
	var cost := Db.card_cost(card)
	var hp := Db.card_hp(card)
	return not over and cost >= 0 and cost <= ink and (hp == 0 or p.hp > hp)


func play(card: Dictionary) -> bool:
	if not can_play(card):
		return false
	var def := Db.card_def(card)
	ink -= Db.card_cost(card)
	hand.erase(card)
	stats.played += 1
	stats.cards[card.id] = int(stats.cards.get(card.id, 0)) + 1
	run.data.stats.cards = int(run.data.stats.get("cards", 0)) + 1
	if def.type == "atk":
		stats.atkTurn += 1
	var hp := Db.card_hp(card)
	if hp:
		pay_hp(hp)
	var vals := Db.card_vals(card)
	if def.type == "atk" and vals.get("d", 0):
		last_atk = {"id": card.id, "dmg": int(vals.d)}
	var ctx := Effects.make_ctx(self, run, vals, card)
	Effects.run_ops(def.effects, ctx)
	if p.st.get("echo", 0) and stats.playedTurn == 0 and def.type != "pow" and not over:
		emit({"t": "echo", "card": card})
		Effects.run_ops(def.effects, ctx)
	stats.playedTurn += 1
	var en: Dictionary = Db.ench.get(card.get("ench", ""), {})
	if en.has("onPlay") and not over:
		Effects.run_ops(en.onPlay, Effects.make_ctx(self, run, vals, card))
	if def.type == "skl" and p.st.get("braise", 0) and not over:
		apply("brulure", p.st.braise)
	if def.type == "pow":
		emit({"t": "power", "card": card})
	elif def.get("exhaust", false) or card.get("temp", false) or en.get("exhaust", false):
		exhausted.append(card)
		emit({"t": "exhaust", "card": card})
	else:
		discard.append(card)
	if not over:
		effect_hook("cardPlayed", card)
	refresh_copy()
	return true


func end_turn() -> void:
	for c in hand:
		if c.id == "blessure":
			hit(p, 2, false, "curse")
	var keep := hand.filter(func(c): return c.get("ench", "") == "tenace")
	for c in hand:
		if c.get("ench", "") != "tenace":
			discard.append(c)
	hand = keep
	decay(p)


func decay(who: Dictionary) -> void:
	for k in ["faib", "fel"]:
		if who.st.get(k, 0):
			who.st[k] = maxi(0, int(who.st[k]) - 1)


func enemy_turn() -> void:
	if over:
		return
	# liste parcourue « vivante », comme le jeu web : des éclats nés pendant ce tour agissent aussi
	var i := 0
	while i < enemies.size():
		var x: Dictionary = enemies[i]
		i += 1
		if x.hp <= 0 or x.away or over:
			continue
		enemy_act(x)
	tick_reform()


func enemy_act(x: Dictionary) -> void:
	x.block = 0
	if int(x.st.get("brulure", 0)) > 0:
		var b := int(x.st.brulure)
		var dmg := mini(x.hp, b)
		x.hp = maxi(0, x.hp - b)
		stats.dealt += dmg
		stats.burn += dmg
		emit({"t": "hit", "who": "e", "uid": x.uid, "dmg": b, "blocked": 0, "kind": "burn", "idx": 0})
		x.st.brulure = b - 1
		if x.hp <= 0:
			enemy_down(x)
		check_end()
		if over or x.hp <= 0:
			return
	var m: Variant = x.intent
	if m == null:
		return
	emit({"t": "enemyMove", "uid": x.uid, "move": m})
	if m.get("selfDmg", 0):
		hit(x, int(m.selfDmg), false, "self")
	if over or x.hp <= 0:
		return
	if m.get("block", 0):
		x.block += int(m.block)
		emit({"t": "block", "who": "e", "uid": x.uid, "n": m.block})
	for k in m.get("buff", {}):
		x.st[k] = int(x.st.get(k, 0)) + int(m.buff[k])
		emit({"t": "status", "who": "e", "uid": x.uid, "st": k, "n": m.buff[k]})
	if m.get("dmg", 0):
		for i in int(m.get("hits", 1)):
			if over:
				break
			damage(x, p, int(m.dmg), true, i)
	if over:
		return
	for k in m.get("debuff", {}):
		p.st[k] = int(p.st.get(k, 0)) + int(m.debuff[k])
		emit({"t": "status", "who": "p", "st": k, "n": m.debuff[k]})
	if m.get("steal", 0) and run.data.gold > 0:
		var n := mini(int(run.data.gold), int(m.steal))
		run.data.gold -= n
		stolen += n
		emit({"t": "steal", "n": n})
	if m.has("curse"):
		var count := int(m.get("n", 1))
		for i in count:
			var k := run.new_card(m.curse)
			if m.get("curseTo", "") == "pile":
				pile.insert(int(floor(rng.next_float() * (pile.size() + 1))), k)
			else:
				discard.append(k)
		emit({"t": "curse", "id": m.curse, "n": count, "to": m.get("curseTo", "discard")})
	if x.st.get("rituel", 0):
		x.st.force = int(x.st.get("force", 0)) + int(x.st.rituel)
	if x.st.get("scelle", 0):
		x.st.scelle = int(x.st.scelle) - 1
	decay(x)
	x.turn += 1


func use_potion(idx: int) -> bool:
	if idx < 0 or idx >= run.data.potions.size() or over:
		return false
	var id: String = run.data.potions[idx]
	run.data.potions.remove_at(idx)
	var ms := run.meta.stats()
	ms.potions = int(ms.potions) + 1
	emit({"t": "potion", "id": id})
	Effects.run_ops(Db.potions[id].effects, Effects.make_ctx(self, run))
	return true


## Dégâts que le héros va subir ce tour si l'Armure ne change pas.
func incoming(extra_block: int = 0) -> int:
	if hidden:
		return 0
	return maxi(0, incoming_raw() - p.block - extra_block)


func incoming_raw() -> int:
	var total := 0
	for x in alive():
		total += intent_damage(x)
	return total


## Résumé de l'intention d'un ennemi pour l'affichage.
func intent_info(x: Dictionary) -> Variant:
	var m: Variant = x.intent
	if m == null or x.hp <= 0:
		return null
	if hidden:
		return {"name": "Intention voilée", "kinds": ["hidden"]}
	var out := {"name": m.name, "kinds": []}
	if m.get("dmg", 0):
		out.kinds.append("atk")
		out.dmg = calc_damage(x, p, int(m.dmg), true)
		out.hits = int(m.get("hits", 1))
	if m.get("block", 0):
		out.kinds.append("def")
	if m.has("buff"):
		out.kinds.append("buff")
	if m.has("debuff") or m.get("steal", 0):
		out.kinds.append("debuff")
	if m.has("curse"):
		out.kinds.append("curse")
	return out


func finish() -> void:
	run.data.hp = maxi(1 if won else 0, p.hp)
	run.data.maxHp = p.maxHp


# ------------------------------------------------------------------ photo du combat (reprise exacte)
func snapshot() -> Dictionary:
	var ens: Array = []
	for x in enemies:
		ens.append({"hp": x.hp, "maxHp": x.maxHp, "block": x.block, "st": x.st.duplicate(), "turn": x.turn, "moveKey": x.moveKey, "away": x.away, "splitDone": x.splitDone, "spawnedBy": x.spawnedBy})
	return {
		"v": 2, "spec": spec.duplicate(true), "mod": mod, "target": target,
		"p": p.duplicate(true), "enemies": ens, "killed": killed.duplicate(),
		"pile": pile.duplicate(true), "hand": hand.duplicate(true), "discard": discard.duplicate(true), "exhausted": exhausted.duplicate(true),
		"ink": ink, "turn": turn, "stats": stats.duplicate(true), "hidden": hidden, "stolen": stolen,
		"hpLowUsed": hp_low_used, "lastAtk": last_atk, "reform": reform, "bonusRelic": bonus_relic,
	}


static func restore(run_state: RunState, snap: Dictionary) -> Combat:
	var saved_rng := run_state.rng.get_state()
	var c := Combat.new(run_state, snap.spec, snap.get("mod", ""))
	run_state.rng.set_state(saved_rng)  # la reconstruction ne doit pas consommer de hasard
	c.p = snap.p.duplicate(true)
	c.p.uid = "p"
	for i in mini(c.enemies.size(), snap.enemies.size()):
		var s: Dictionary = snap.enemies[i]
		var x: Dictionary = c.enemies[i]
		for k in ["hp", "maxHp", "block", "turn", "moveKey", "away", "splitDone", "spawnedBy"]:
			x[k] = s.get(k)
		x.hp = int(x.hp)
		x.maxHp = int(x.maxHp)
		x.block = int(x.block)
		x.turn = int(x.turn)
		x.st = _ints(s.st)
		x.away = bool(s.get("away", false)) if s.get("away") != null else false
		x.splitDone = bool(s.get("splitDone", false)) if s.get("splitDone") != null else false
		x.intent = def_of(x).moves.get(s.moveKey) if s.moveKey != null else null
	if snap.has("killed"):
		c.killed = snap.killed.duplicate()
	else:  # photo du jeu web : indices des ennemis tombés
		c.killed = (snap.get("killedIdx", []) as Array).map(func(i): return "e%d" % int(i))
	c.target = int(snap.get("target", 0))
	c.pile = snap.pile.duplicate(true)
	c.hand = snap.hand.duplicate(true)
	c.discard = snap.discard.duplicate(true)
	c.exhausted = snap.exhausted.duplicate(true)
	c.ink = int(snap.ink)
	c.turn = int(snap.turn)
	c.stats = _ints(snap.stats)
	c.hidden = snap.get("hidden", false)
	c.stolen = int(snap.get("stolen", 0))
	c.hp_low_used = snap.get("hpLowUsed", false)
	c.last_atk = snap.get("lastAtk")
	if c.last_atk != null:
		c.last_atk.dmg = int(c.last_atk.dmg)
	c.reform = snap.get("reform")
	if c.reform != null:
		c.reform.turns = int(c.reform.turns)
	c.bonus_relic = int(snap.get("bonusRelic", 0))
	c.p.hp = int(c.p.hp)
	c.p.maxHp = int(c.p.maxHp)
	c.p.block = int(c.p.block)
	c.p.st = _ints(c.p.st)
	c.refresh_copy()
	return c


## Les nombres relus en JSON sont des réels : on les remet en entiers.
static func _ints(d: Dictionary) -> Dictionary:
	var out := {}
	for k in d:
		var v: Variant = d[k]
		if typeof(v) == TYPE_FLOAT and v == floor(v):
			out[k] = int(v)
		elif typeof(v) == TYPE_DICTIONARY:
			out[k] = _ints(v)
		else:
			out[k] = v
	return out
