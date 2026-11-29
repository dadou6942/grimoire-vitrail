class_name RunState
extends RefCounted
## Partie en cours (une ascension), transposée de G.Run (js/engine.js) et des règles de fin de combat,
## marchand, autel et trésor (js/ui.js). Toutes les données vivent dans `data` (Dictionary
## sérialisable en JSON) : c'est ce qui sera sauvegardé pour reprendre exactement la partie.

const POTION_MAX := 3
const MAX_PALIER := 5

var data: Dictionary = {}
var rng: Rng
## Progression entre les parties : succès (verrous « lock »), collection, statistiques.
var meta: MetaState


func _init(seed_value: int = -1, meta_state: MetaState = null) -> void:
	Db.ensure()
	rng = Rng.new(seed_value if seed_value >= 0 else randi())
	meta = meta_state if meta_state != null else MetaState.new()


# ------------------------------------------------------------------ nouvelle partie
func new_run(hero_id: String, palier: int = 0, pacts: Array = [], skills: Variant = null) -> void:
	if skills == null:
		skills = meta.hero(hero_id).alloc.duplicate()
	var h: Dictionary = Db.heroes[hero_id]
	data = {
		"v": 2, "hero": hero_id, "palier": palier, "pacts": pacts.filter(func(id): return Db.pacts.has(id)),
		"skills": skills.filter(func(id): return Db.skills.has(id)),
		"hp": int(h.hp), "maxHp": int(h.hp), "gold": 60, "deck": [], "relics": [h.relic],
		"act": 1, "step": 0, "doors": [], "pending": null, "history": [], "actSeen": {},
		"potions": ["larme"], "floor": 0, "stats": {"kills": 0, "elites": 0, "bosses": 0, "cards": 0, "time": 0},
		"removeCost": 75, "seenEvents": [], "bosses": {}, "lastEnemy": null, "uidNext": 1, "resume": null,
		"seed": rng.get_state(),
	}
	for id in h.deck:
		data.deck.append(new_card(id))
	if palier >= 3:
		data.deck.append(new_card("doute"))
	if palier >= 4:
		data.potions = []
	for fx in effects():
		var hooks: Dictionary = fx.get("hooks", {})
		if hooks.has("runStart"):
			Effects.run_ops(hooks.runStart, Effects.make_ctx(null, self))
	meta.see_all("c", data.deck.map(func(c): return c.id))
	meta.see_all("r", data.relics)
	meta.see_all("p", data.potions)
	data.doors = make_doors()
	meta.data.runs = int(meta.data.runs) + 1


func new_card(id: String, up: bool = false) -> Dictionary:
	var n := int(data.get("uidNext", 1))
	data.uidNext = n + 1
	return {"id": id, "up": up, "uid": "c%d" % n}


func has(relic_id: String) -> bool:
	return data.relics.has(relic_id)


func locked(lock: Variant) -> bool:
	return meta.locked(lock)


# ------------------------------------------------------------------ effets permanents
## Reliques, pactes choisis et compétences apprises (avec leurs crochets).
func effects() -> Array:
	var out: Array = []
	for id in data.relics:
		var r: Dictionary = (Db.relics[id] as Dictionary).duplicate()
		r.relic = id
		out.append(r)
	for id in data.get("pacts", []):
		out.append(Db.pacts[id])
	for id in data.get("skills", []):
		out.append(Db.skills[id])
	return out


func fx_sum(key: String) -> float:
	var s := 0.0
	for fx in effects():
		s += float(fx.get(key, 0))
	return s


func fx_any(key: String) -> bool:
	for fx in effects():
		if fx.get(key, false):
			return true
	return false


func energy_per_turn() -> int:
	return 3 + int(fx_sum("energy"))


func draw_per_turn() -> int:
	return maxi(2, 5 + int(fx_sum("drawMod")))


# ------------------------------------------------------------------ PV, or, paquet
func heal(n: int) -> void:
	data.hp = mini(int(data.maxHp), int(data.hp) + n)


func hurt(n: int) -> void:
	data.hp = maxi(1, int(data.hp) - n)


func add_max_hp(n: int) -> void:
	data.maxHp = int(data.maxHp) + n
	data.hp = int(data.hp) + n


func gain_gold(n: int) -> int:
	if n > 0 and has("bourse"):
		n = int(Combat._js_round(n * 1.5))
	if n > 0:
		n = maxi(1, int(Combat._js_round(n * (1.0 + fx_sum("goldMul")))))
	data.gold = maxi(0, int(data.gold) + n)
	return n


func add_card(id: String, up: bool = false, count: int = 1) -> void:
	for i in count:
		data.deck.append(new_card(id, up))


func find_card(uid: String) -> Variant:
	for c in data.deck:
		if c.uid == uid:
			return c
	return null


func remove_card(uid: String) -> void:
	data.deck = data.deck.filter(func(c): return c.uid != uid)


func upgrade_card(uid: String) -> void:
	var c: Variant = find_card(uid)
	if c != null:
		c.up = true


func upgrade_random(n: int) -> String:
	var pool: Array = rng.shuffle(data.deck.filter(func(c): return not c.up and Db.card_def(c).type != "curse"))
	var done := pool.slice(0, n)
	for c in done:
		c.up = true
	if done.is_empty():
		return "Aucune carte à améliorer."
	return "Améliorées : %s." % ", ".join(done.map(func(c): return Db.card_def(c).name))


## Transforme une carte du paquet (bénédiction ou malédiction).
func enchant(uid: String, ench_id: String) -> bool:
	var c: Variant = find_card(uid)
	if c == null or not Db.ench.has(ench_id):
		return false
	c.ench = ench_id
	var st := meta.stats()
	st.ench = int(st.ench) + 1
	meta.check({"k": "tick"}, data)
	return true


## Transformations possibles pour une carte (kind : "bless" ou "curse").
func ench_options(card: Dictionary, kind: String) -> Array:
	var def := Db.card_def(card)
	if def.type == "curse" or card.get("ench", "") != "":
		return []
	var out: Array = []
	for k in Db.ench:
		var en: Dictionary = Db.ench[k]
		if en.kind != kind:
			continue
		if en.has("ok") and not Effects.truthy(en.ok, Effects.make_ctx(null, self, {}, card)):
			continue
		out.append(k)
	return out


# ------------------------------------------------------------------ reliques et fioles
func gain_relic(id: Variant) -> void:
	if id == null or not Db.relics.has(id) or has(id):
		return
	data.relics.append(id)
	meta.see("r", id)
	var hooks: Dictionary = Db.relics[id].get("hooks", {})
	if hooks.has("onGain"):
		Effects.run_ops(hooks.onGain, Effects.make_ctx(null, self))


func relic_pool(rarities: Array) -> Array:
	var out: Array = []
	for id in Db.relics:
		var r: Dictionary = Db.relics[id]
		if rarities.has(r.rarity) and not has(id) and not locked(r.get("lock")):
			out.append(id)
	return out


func random_relic() -> Variant:
	var roll := rng.next_float()
	var rar := ["c"] if roll < 0.5 else (["u"] if roll < 0.85 else ["r"])
	var pool := relic_pool(rar)
	if pool.is_empty():
		pool = relic_pool(["c", "u", "r"])
	return rng.pick(pool) if not pool.is_empty() else null


func gain_random_relic() -> Variant:
	var id: Variant = random_relic()
	if id != null:
		gain_relic(id)
	return id


func add_potion(id: Variant = null) -> bool:
	if data.potions.size() >= POTION_MAX:
		return false
	if id == null:
		id = rng.pick(Db.potions.keys())
	data.potions.append(id)
	meta.see("p", id)
	return true


## Fiole bue hors combat (seules les fioles « anywhere » le permettent).
func use_potion_outside(idx: int) -> bool:
	if idx < 0 or idx >= data.potions.size():
		return false
	var id: String = data.potions[idx]
	if not Db.potions[id].get("anywhere", false):
		return false
	data.potions.remove_at(idx)
	heal(18)
	return true


# ------------------------------------------------------------------ cartes proposées
func card_pool(rarity: String) -> Array:
	var out: Array = []
	for id in Db.cards:
		var d: Dictionary = Db.cards[id]
		if d.get("hero", "") == data.hero and d.rarity == rarity and not locked(d.get("lock")):
			out.append(id)
	return out


func roll_rarity(boost: float = 0.0) -> String:
	var r := rng.next_float()
	var rare := 0.06 + boost
	if r < rare:
		return "r"
	if r < rare + 0.34:
		return "u"
	return "c"


func card_choices(n: int, boost: float = 0.0, force_rarity: String = "") -> Array:
	var out: Array = []
	var guard := 0
	while out.size() < n and guard < 100:
		guard += 1
		var rar := force_rarity if force_rarity != "" else roll_rarity(boost)
		var id: Variant = rng.pick(card_pool(rar))
		if id != null and not out.has(id):
			out.append(id)
	return out


func gain_random_card(rarity: String) -> String:
	var id: Variant = rng.pick(card_pool(rarity))
	if id == null:
		return "Rien ne se passe."
	add_card(id)
	return "Nouvelle carte : %s." % Db.cards[id].name


func reward_count() -> int:
	return 3 + (1 if has("reliquaire") else 0) + int(fx_sum("rewardChoices"))


# ------------------------------------------------------------------ carrefours (portes)
func _weighted(list: Array) -> String:
	var total := 0.0
	for x in list:
		total += float(x[1])
	var v := rng.next_float() * total
	for x in list:
		v -= float(x[1])
		if v <= 0.0:
			return x[0]
	return list[list.size() - 1][0]


func make_doors() -> Array:
	var step: int = data.step
	var pool := Db.act_pool(data.act)
	var floors := Db.floors()
	if step >= floors:
		return [{"type": "boss", "enemy": boss_of(data.act)}]
	var types: Array = []
	var seen: Dictionary = data.actSeen
	if step == 0:
		types.append_array(["combat", "combat", "event" if rng.next_float() < 0.5 else "combat"])
	elif step == floors - 1:
		types.append("altar")
		types.append("event" if seen.get("merchant", false) else "merchant")
		types.append("elite" if rng.next_float() < 0.5 else "combat")
	else:
		types.append("combat" if rng.next_float() < 0.75 else "elite")
		var opts := [
			["combat", 3.0],
			["elite", 1.4 if step >= 1 else 0.0],
			["event", 2.2],
			["merchant", 0.2 if seen.get("merchant", false) else 1.2],
			["altar", 1.0 if step >= 2 else 0.2],
			["treasure", 0.8 if step >= 2 and not seen.get("treasure", false) else 0.0],
		]
		var guard := 0
		while types.size() < 3 and guard < 40:
			guard += 1
			var t := _weighted(opts)
			if t != "combat" and types.has(t):
				continue
			if t == "combat" and types.count("combat") >= 2:
				continue
			types.append(t)
	var used: Array = []
	var out: Array = []
	var loners: Array = pool.normal.filter(func(x): return not Db.enemies[x].get("pack", false))
	var pack_always := fx_any("packAlways")
	for type in rng.shuffle(types):
		var d := {"type": type}
		if type == "combat" or type == "elite":
			var list: Array = pool.elite if type == "elite" else pool.normal
			var id: String = ""
			var g := 0
			while true:
				id = rng.pick(list)
				var bad: bool = used.has(id) or id == data.get("lastEnemy") or (step == 0 and Db.enemies[id].get("pack", false))
				if not bad or g >= 12:
					break
				g += 1
			used.append(id)
			d.enemy = id
			if type == "combat" and step > 0 and rng.next_float() < 0.4:
				d.mod = rng.pick(Db.rules.mods.keys())
			if Db.enemies[id].get("pack", false):
				d.group = [id, id, id]
				d.minion = "pack3"
			elif type == "combat" and step > 0 and (pack_always or rng.next_float() < 0.3):
				var n := 2 if rng.next_float() < 0.5 else 3
				d.group = [id]
				while d.group.size() < n:
					d.group.append(rng.pick(loners))
				d.minion = "pack%d" % n
			if type == "elite" and rng.next_float() < 0.45:
				d.group = [id]
				var n := 1 if rng.next_float() < 0.8 else 2
				for k in n:
					d.group.append(rng.pick(loners))
				d.minion = "escort"
		out.append(d)
	return out


func choose_door(i: int) -> Dictionary:
	var d: Dictionary = data.doors[i]
	data.pending = d
	if d.has("enemy"):
		data.lastEnemy = d.enemy
	if d.type == "merchant" or d.type == "treasure":
		data.actSeen[d.type] = true
	return d


## Liste d'ennemis d'une porte (meute, élite escortée) ou identifiant seul.
static func door_spec(d: Dictionary) -> Variant:
	if not d.has("group"):
		return d.enemy
	var out: Array = []
	for i in d.group.size():
		if d.minion == "escort" and i == 0:
			out.append({"id": d.group[i]})
		else:
			out.append({"id": d.group[i], "minion": d.minion})
	return out


func finish_step() -> bool:
	if data.pending == null:
		return false
	data.history.append(data.pending.type)
	data.pending = null
	data.resume = null
	data.step += 1
	data.floor += 1
	data.doors = make_doors()
	return true


func start_next_act() -> void:
	data.act += 1
	data.step = 0
	data.history = []
	data.actSeen = {}
	data.pending = null
	data.resume = null
	data.floor += 1
	data.hp = data.maxHp
	data.doors = make_doors()


func boss_of(act: int) -> String:
	var pool := Db.act_pool(act)
	var list: Array = pool.get("bosses", [pool.boss])
	var key := str(act)
	if not list.has(data.bosses.get(key)):
		data.bosses[key] = rng.pick(list)
	return data.bosses[key]


func next_event() -> Dictionary:
	var pool: Array = Db.events.filter(func(ev): return not data.seenEvents.has(ev.id))
	if pool.is_empty():
		data.seenEvents = []
		pool = Db.events.duplicate()
	var ev: Dictionary = rng.pick(pool)
	data.seenEvents.append(ev.id)
	return ev


func event_by_id(id: String) -> Dictionary:
	for ev in Db.events:
		if ev.id == id:
			return ev
	return {}


## Joue un choix d'événement. Renvoie { text, pending: [choix à faire par le joueur] }.
func event_choose(ev: Dictionary, i: int) -> Dictionary:
	var ch: Dictionary = ev.choices[i]
	var ctx := Effects.make_ctx(null, self)
	Effects.run_ops(ch["do"], ctx)
	var text: String = ctx.texts[ctx.texts.size() - 1] if not ctx.texts.is_empty() else "C’est fait."
	return {"text": text, "pending": ctx.pending}


func event_choice_enabled(ev: Dictionary, i: int) -> bool:
	var ch: Dictionary = ev.choices[i]
	return not ch.has("cond") or Effects.truthy(ch.cond, Effects.make_ctx(null, self))


# ------------------------------------------------------------------ autel et marchand
func altar_heal() -> int:
	if has("ostensoir") or fx_any("noAltarHeal"):
		return 0
	var ratio := 0.15 if int(data.palier) >= 4 else 0.3
	return int(Combat._js_round(data.maxHp * ratio)) + (15 if has("sceau") else 0) + int(fx_sum("altarHeal"))


func make_stock() -> Dictionary:
	var disc := 0.75 if has("cle") else 1.0
	var price := func(base: float) -> int: return int(Combat._js_round(base * (0.9 + rng.next_float() * 0.2) * disc))
	var card_price := {"c": 50.0, "u": 78.0, "r": 145.0}
	var relic_price := {"c": 140.0, "u": 190.0, "r": 250.0}
	var cards: Array = []
	var want := ["c", "c", "c", "u", "u" if rng.next_float() < 0.6 else "r"]
	for rar in want:
		var id: Variant = null
		var guard := 0
		while true:
			id = rng.pick(card_pool(rar))
			if not cards.any(func(x): return x.id == id) or guard >= 20:
				break
			guard += 1
		cards.append({"id": id, "price": price.call(card_price[rar]), "sold": false})
	var relics: Array = []
	for id in rng.shuffle(relic_pool(["c", "u", "r"])).slice(0, 2):
		relics.append({"id": id, "price": price.call(relic_price[Db.relics[id].rarity]), "sold": false})
	var pots: Array = []
	for id in rng.shuffle(Db.potions.keys()).slice(0, 3):
		pots.append({"id": id, "price": price.call(60.0 if id == "larme" else 45.0), "sold": false})
	return {
		"cards": cards, "relics": relics, "potions": pots,
		"remove": int(Combat._js_round(data.removeCost * disc)), "removed": false,
		"bless": int(Combat._js_round(90 * disc)), "blessed": false,
	}


# ------------------------------------------------------------------ fin de combat
## Victoire : butin (or, relique, fiole, cartes proposées), comme onCombatWon (js/ui.js).
func combat_won(c: Combat, type: String, mod_id: String) -> Dictionary:
	c.finish()
	data.stats.kills += c.enemies.filter(func(x): return not (x.away and x.spawnedBy != null)).size()
	for fx in effects():
		var hooks: Dictionary = fx.get("hooks", {})
		if hooks.has("combatEnd"):
			Effects.run_ops(hooks.combatEnd, Effects.make_ctx(null, self))
	meta.record_combat(c, type, data)
	var group := c.enemies.size() > 1
	var mod: Dictionary = Db.rules.mods.get(mod_id, {})
	var reward := {"gold": 0, "relic": null, "bossRelics": null, "cards": [], "upgraded": [], "potion": null, "stolen": c.stolen, "bonusRelic": null}
	if c.bonus_relic:
		reward.bonusRelic = gain_random_relic()
	if c.stolen:
		data.gold += c.stolen
	var gm := float(mod.get("gold", 1.0))
	if type == "combat":
		reward.gold = gain_gold(int(Combat._js_round((14 + floor(rng.next_float() * 8)) * gm * (1.3 if group else 1.0))))
	if type == "elite":
		data.stats.elites += 1
		reward.gold = gain_gold(30 + int(floor(rng.next_float() * 8)) + (15 if group else 0))
		reward.relic = gain_random_relic()
	if type == "boss":
		data.stats.bosses += 1
		var woke := meta.record_guardian()
		if not woke.is_empty():
			data.unlocks = data.get("unlocks", []) + woke
			reward.woke = woke
		reward.gold = gain_gold(70)
		reward.bossRelics = rng.shuffle(relic_pool(["boss"])).slice(0, 3)
	var pot_chance := 0.0 if type == "boss" else (1.0 if mod.get("potion", false) else (0.6 if type == "elite" else 0.4))
	if rng.next_float() < pot_chance:
		var id: Variant = rng.pick(Db.potions.keys())
		if add_potion(id):
			reward.potion = id
	var n := reward_count()
	var boost := (0.12 if type == "elite" else 0.0) + float(mod.get("rare", 0.0)) + (0.05 if group else 0.0)
	reward.cards = card_choices(n, 0.0, "r") if type == "boss" else card_choices(n, boost)
	reward.upgraded = reward.cards.map(func(_id): return rng.next_float() < (0.35 if type == "elite" else 0.15))
	meta.see_all("c", reward.cards)
	if reward.bossRelics != null:
		meta.see_all("r", reward.bossRelics)
	meta.check({"k": "tick"}, data)
	return reward


## Trésor : deux reliques au choix (60 or s'il n'en reste aucune).
func make_treasure() -> Array:
	var pool: Array = rng.shuffle(relic_pool(["c", "u", "r"])).slice(0, 2)
	if pool.is_empty():
		gain_gold(60)
	return pool


func is_last_act() -> bool:
	return int(data.act) >= 3


## Fin de l'ascension : palier débloqué, expérience, statistiques, succès.
## Renvoie { xp, before, after, palier (nouveau palier ou -1), unlocks (héros éveillés) }.
func end_run(won: bool, killer: Variant = null) -> Dictionary:
	var new_palier := meta.record_win(data) if won else -1
	var res := meta.record_run(data, won, killer)
	res.palier = new_palier
	res.unlocks = data.get("unlocks", [])
	return res


# ------------------------------------------------------------------ relecture d'une sauvegarde
## Adapte une partie sauvegardée (par cette version, une plus ancienne, ou le jeu web). null si inutilisable.
static func from_save(raw: Variant, meta_state: MetaState) -> RunState:
	if typeof(raw) != TYPE_DICTIONARY:
		return null
	var d: Dictionary = (raw as Dictionary).duplicate(true)
	if not Db.heroes.has(d.get("hero", "")) or typeof(d.get("deck")) != TYPE_ARRAY:
		return null
	var run := RunState.new(0, meta_state)
	var deck: Array = []
	var max_uid := 0
	for c in d.deck:
		if typeof(c) != TYPE_DICTIONARY or not Db.cards.has(c.get("id", "")):
			continue
		var card := {"id": c.id, "up": bool(c.get("up", false)), "uid": str(c.get("uid", ""))}
		if Db.ench.has(c.get("ench", "")):
			card.ench = c.ench
		var u: String = card.uid
		if u.begins_with("c") and u.substr(1).is_valid_int():
			max_uid = maxi(max_uid, int(u.substr(1)))
		deck.append(card)
	if deck.is_empty():
		return null
	d.deck = deck
	d.uidNext = maxi(int(d.get("uidNext", 0)), max_uid + 1)
	for c in d.deck:
		if c.uid == "":
			c.uid = "c%d" % int(d.uidNext)
			d.uidNext = int(d.uidNext) + 1
	d.pacts = (d.get("pacts", []) as Array).filter(func(id): return Db.pacts.has(id))
	d.skills = (d.get("skills", []) as Array).filter(func(id): return Db.skills.has(id))
	d.relics = (d.get("relics", []) as Array).filter(func(id): return Db.relics.has(id))
	d.potions = (d.get("potions", []) as Array).filter(func(id): return Db.potions.has(id)).slice(0, POTION_MAX)
	var st := {"kills": 0, "elites": 0, "bosses": 0, "cards": 0, "time": 0}
	st.merge(Combat._ints(d.get("stats", {})), true)
	d.stats = st
	for k in ["history", "seenEvents"]:
		if typeof(d.get(k)) != TYPE_ARRAY:
			d[k] = []
	for k in ["actSeen", "bosses"]:
		if typeof(d.get(k)) != TYPE_DICTIONARY:
			d[k] = {}
	d.palier = int(d.get("palier", 0))
	d.removeCost = int(d.get("removeCost", 75))
	d.act = clampi(int(d.get("act", 1)), 1, 3)
	d.maxHp = maxi(1, int(d.get("maxHp", Db.heroes[d.hero].hp)))
	d.hp = clampi(int(d.get("hp", 1)), 1, int(d.maxHp))
	d.gold = int(d.get("gold", 0))
	d.floor = int(d.get("floor", 0))
	d.step = clampi(int(d.get("step", 0)), 0, Db.floors())
	if not d.has("lastEnemy"):
		d.lastEnemy = null
	run.data = d
	# le hasard reprend exactement où il en était (ou repart de la graine d'une partie du jeu web)
	run.rng.set_state(int(d.get("rngState", d.get("seed", randi()))))
	var doors_ok := typeof(d.get("doors")) == TYPE_ARRAY and not (d.doors as Array).is_empty()
	if doors_ok:
		for door in d.doors:
			doors_ok = doors_ok and _door_ok(door)
	if not doors_ok:
		d.pending = null
		d.doors = run.make_doors()
	if d.get("pending") != null and not _door_ok(d.pending):
		d.pending = null
	if d.get("resume") != null and not _resume_ok(d.resume):
		d.resume = null
	return run


static func _door_ok(door: Variant) -> bool:
	if typeof(door) != TYPE_DICTIONARY or not door.has("type"):
		return false
	if door.has("enemy") and not Db.enemies.has(door.enemy):
		return false
	if door.get("mod") != null and not Db.rules.mods.has(door.mod):
		return false
	if door.has("group"):
		for id in door.group:
			if not Db.enemies.has(id):
				return false
	return true


static func _resume_ok(st: Variant) -> bool:
	if typeof(st) != TYPE_DICTIONARY:
		return false
	match st.get("screen", ""):
		"combat":
			var snap: Variant = st.get("snap")
			if typeof(snap) != TYPE_DICTIONARY or typeof(snap.get("spec")) != TYPE_ARRAY:
				return false
			for x in snap.spec:
				if not Db.enemies.has(x.get("id", "")):
					return false
			for pile in ["hand", "pile", "discard", "exhausted"]:
				for c in snap.get(pile, []):
					if typeof(c) != TYPE_DICTIONARY or not Db.cards.has(c.get("id", "")):
						return false
			return true
		"event":
			for ev in Db.events:
				if ev.id == st.get("id", ""):
					return true
			return false
		"reward", "shop", "altar", "treasure":
			return true
	return false
