class_name RunState
extends RefCounted
## Partie en cours (une ascension), transposée de G.Run (js/engine.js) et des règles de fin de combat,
## marchand, autel et trésor (js/ui.js). Toutes les données vivent dans `data` (Dictionary
## sérialisable en JSON) : c'est ce qui sera sauvegardé pour reprendre exactement la partie.

const POTION_MAX := 3
const MAX_PALIER := 5

var data: Dictionary = {}
var rng: Rng
## Succès débloqués (méta-progression, étape 3) : déverrouille cartes et reliques « lock ».
var achievements: Dictionary = {}


func _init(seed_value: int = -1) -> void:
	Db.ensure()
	rng = Rng.new(seed_value if seed_value >= 0 else randi())


# ------------------------------------------------------------------ nouvelle partie
func new_run(hero_id: String, palier: int = 0, pacts: Array = [], skills: Array = []) -> void:
	var h: Dictionary = Db.heroes[hero_id]
	data = {
		"v": 2, "hero": hero_id, "palier": palier, "pacts": pacts.filter(func(id): return Db.pacts.has(id)),
		"skills": skills.filter(func(id): return Db.skills.has(id)),
		"hp": int(h.hp), "maxHp": int(h.hp), "gold": 60, "deck": [], "relics": [h.relic],
		"act": 1, "step": 0, "doors": [], "pending": null, "history": [], "actSeen": {},
		"potions": ["larme"], "floor": 0, "stats": {"kills": 0, "elites": 0, "bosses": 0, "cards": 0, "time": 0},
		"removeCost": 75, "seenEvents": [], "bosses": {}, "lastEnemy": null, "uidNext": 1, "resume": null,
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
	data.doors = make_doors()


func new_card(id: String, up: bool = false) -> Dictionary:
	var n := int(data.get("uidNext", 1))
	data.uidNext = n + 1
	return {"id": id, "up": up, "uid": "c%d" % n}


func has(relic_id: String) -> bool:
	return data.relics.has(relic_id)


func locked(lock: Variant) -> bool:
	return lock != null and str(lock) != "" and not achievements.has(lock)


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
	return reward


## Trésor : deux reliques au choix (60 or s'il n'en reste aucune).
func make_treasure() -> Array:
	var pool: Array = rng.shuffle(relic_pool(["c", "u", "r"])).slice(0, 2)
	if pool.is_empty():
		gain_gold(60)
	return pool


func is_last_act() -> bool:
	return int(data.act) >= 3
