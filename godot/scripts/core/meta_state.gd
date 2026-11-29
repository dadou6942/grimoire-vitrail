class_name MetaState
extends RefCounted
## Progression entre les ascensions, transposée de js/meta.js et de la partie « méta » de js/engine.js :
## héros éveillés (gardiens vaincus), paliers, expérience et arbres de compétences, pactes, succès,
## collection, statistiques. Le format de `data` est celui du jeu web (code de transfert compatible).

const SCHEMA := 2
const HISTORY_MAX := 20

var data: Dictionary = {}
## Succès obtenus depuis le dernier appel à take_new_achievements() (pour les annoncer à l'écran).
var _new_ach: Array = []


func _init(raw: Variant = null) -> void:
	Db.ensure()
	data = migrate(raw)


static func migrate(raw: Variant) -> Dictionary:
	var m: Dictionary = {
		"wins": 0, "runs": 0, "best": 0, "guardians": 0, "palier": {}, "winsBy": {}, "updatedAt": 0,
		"ach": {}, "seen": {"c": {}, "r": {}, "e": {}, "p": {}}, "heroes": {}, "stats": {},
	}
	if typeof(raw) == TYPE_DICTIONARY:
		m.merge(Combat._ints(raw), true)
	for k in ["palier", "winsBy", "ach", "heroes", "stats"]:
		if typeof(m[k]) != TYPE_DICTIONARY:
			m[k] = {}
	if typeof(m.seen) != TYPE_DICTIONARY:
		m.seen = {}
	for k in ["c", "r", "e", "p"]:
		if typeof(m.seen.get(k)) != TYPE_DICTIONARY:
			m.seen[k] = {}
	# un joueur qui a déjà gagné a forcément vaincu des gardiens (sauvegardes d'avant les déblocages)
	if int(m.wins) > 0 and int(m.guardians) < int(m.wins) * 3:
		m.guardians = int(m.wins) * 3
	m.v = SCHEMA
	return m


# ------------------------------------------------------------------ héros et paliers
func hero_unlocked(id: String) -> bool:
	var h: Dictionary = Db.heroes[id]
	return not h.has("unlock") or int(data.guardians) >= int(h.unlock)


func max_palier(id: String) -> int:
	return mini(Db.rules.paliers.size() - 1, int(data.palier.get(id, 0)))


## Un gardien vaincu ; renvoie les héros nouvellement éveillés.
func record_guardian() -> Array:
	var before: Array = Db.heroes.keys().filter(hero_unlocked)
	data.guardians = int(data.guardians) + 1
	return Db.heroes.keys().filter(func(id): return hero_unlocked(id) and not before.has(id))


## Victoire : débloque le palier suivant pour ce héros. Renvoie le nouveau palier, ou -1.
func record_win(run: Dictionary) -> int:
	var hero: String = run.hero
	data.winsBy[hero] = int(data.winsBy.get(hero, 0)) + 1
	var mp := max_palier(hero)
	if int(run.get("palier", 0)) >= mp and mp < Db.rules.paliers.size() - 1:
		data.palier[hero] = int(run.get("palier", 0)) + 1
		return int(data.palier[hero])
	return -1


# ------------------------------------------------------------------ expérience et compétences
static func need(level: int) -> int:
	return 60 + level * 40


static func level_of(xp: int) -> Dictionary:
	var lvl := 0
	var rest := xp
	var max_level := int(Db.rules.get("maxLevel", 15))
	while lvl < max_level and rest >= need(lvl):
		rest -= need(lvl)
		lvl += 1
	return {"level": lvl, "into": rest, "next": need(lvl) if lvl < max_level else 0}


func hero(h: String) -> Dictionary:
	if not data.heroes.has(h):
		data.heroes[h] = {"xp": 0, "alloc": []}
	var st: Dictionary = data.heroes[h]
	st.xp = int(st.get("xp", 0))
	if typeof(st.get("alloc")) != TYPE_ARRAY:
		st.alloc = []
	return st


func points(h: String) -> int:
	return int(level_of(hero(h).xp).level) - hero(h).alloc.size()


func can_learn(h: String, id: String) -> bool:
	var st := hero(h)
	if st.alloc.has(id) or points(h) <= 0:
		return false
	for br in Db.trees.get(h, []):
		var i: int = br.nodes.find(id)
		if i >= 0:
			return i == 0 or st.alloc.has(br.nodes[i - 1])
	return false


func learn(h: String, id: String) -> bool:
	if not can_learn(h, id):
		return false
	hero(h).alloc.append(id)
	return true


func reset_tree(h: String) -> void:
	hero(h).alloc = []


func pact_available(id: String) -> bool:
	var lock: Variant = Db.pacts[id].get("lock")
	return lock == null or data.ach.has(lock)


static func pact_xp(ids: Array) -> float:
	var s := 0.0
	for id in ids:
		s += float(Db.pacts.get(id, {}).get("xp", 0.0))
	return s


## Expérience gagnée par une ascension.
static func run_xp(run: Dictionary, won: bool) -> int:
	var s: Dictionary = run.stats
	var base := int(run.get("floor", 0)) * 8 + int(s.get("kills", 0)) * 4 + int(s.get("elites", 0)) * 12 + int(s.get("bosses", 0)) * 35 + (80 if won else 0)
	var mul := 1.0 + pact_xp(run.get("pacts", [])) + int(run.get("palier", 0)) * 0.1
	return int(Combat._js_round(base * mul))


# ------------------------------------------------------------------ succès
func has_ach(id: String) -> bool:
	return data.ach.has(id)


func locked(lock: Variant) -> bool:
	return lock != null and str(lock) != "" and not has_ach(lock)


## Vérifie les succès après un événement { k: "combat" | "run" | "tick", … } ; renvoie ceux obtenus.
func check(ev: Dictionary, run: Dictionary = {}) -> Array:
	var st := stats()
	var max_level := 0
	for h in data.heroes:
		max_level = maxi(max_level, int(level_of(int(data.heroes[h].get("xp", 0))).level))
	var trio := true
	for h in Db.heroes:
		if int(st.heroes.get(h, {}).get("wins", 0)) <= 0:
			trio = false
	var c: Combat = ev.get("c")
	var vars := {
		"k": ev.get("k", "tick"), "type": ev.get("type", ""), "won": ev.get("won", false),
		"pacts": run.get("pacts", []).size(), "palier": int(run.get("palier", 0)),
		"enemies": c.enemies.size() if c else 0, "maxBlock": int(c.stats.maxBlock) if c else 0,
		"burn": int(c.stats.burn) if c else 0, "paid": int(c.stats.paid) if c else 0,
		"hpLost": int(c.stats.hpLost) if c else -1, "cturn": c.turn if c else 0,
		"kills": int(st.kills), "potions": int(st.potions), "ench": int(st.ench),
		"gold": int(run.get("gold", 0)), "maxLevel": max_level, "trio": trio,
	}
	var ctx := {"c": null, "run": null, "vals": {}, "card": {}, "vars": vars}
	var got: Array = []
	for a in Db.rules.achievements:
		if data.ach.has(a.id):
			continue
		if Effects.truthy(a.cond, ctx):
			data.ach[a.id] = int(Time.get_unix_time_from_system() * 1000)
			got.append(a)
	_new_ach.append_array(got)
	return got


func take_new_achievements() -> Array:
	var out := _new_ach
	_new_ach = []
	return out


static func unlock_text(u: Variant) -> String:
	if typeof(u) != TYPE_DICTIONARY:
		return ""
	if u.has("card"):
		return "Débloque la carte « %s »" % Db.cards[u.card].name
	if u.has("relic"):
		return "Débloque la relique « %s »" % Db.relics[u.relic].name
	if u.has("pact"):
		return "Débloque le « %s »" % Db.pacts[u.pact].name
	return ""


# ------------------------------------------------------------------ collection
func see(kind: String, id: Variant) -> void:
	if id == null or str(id) == "":
		return
	data.seen[kind][str(id)] = 1


func see_all(kind: String, ids: Array) -> void:
	for id in ids:
		see(kind, id)


func collection() -> Dictionary:
	var cards: Array = Db.cards.keys().filter(func(id): return Db.cards[id].has("hero"))
	var lists := {"c": cards, "r": Db.relics.keys(), "e": Db.enemies.keys(), "p": Db.potions.keys()}
	var total := 0
	var found := 0
	for k in lists:
		total += lists[k].size()
		for id in lists[k]:
			if data.seen[k].has(id):
				found += 1
	return {"lists": lists, "total": total, "found": found, "pct": int(round(100.0 * found / maxf(1, total)))}


# ------------------------------------------------------------------ statistiques
func stats() -> Dictionary:
	if typeof(data.get("stats")) != TYPE_DICTIONARY:
		data.stats = {}
	var s: Dictionary = data.stats
	var d := {"runs": 0, "wins": 0, "time": 0, "streak": 0, "bestStreak": 0, "bestPalier": -1, "kills": 0, "elites": 0, "guardians": 0, "potions": 0, "ench": 0, "cards": {}, "enemies": {}, "killers": {}, "heroes": {}, "history": []}
	for k in d:
		if not s.has(k):
			s[k] = d[k]
	return s


## Un combat gagné : ennemis vaincus, cartes jouées, succès.
func record_combat(c: Combat, type: String, run: Dictionary) -> void:
	var s := stats()
	for x in c.enemies:
		if x.away and x.spawnedBy != null:
			continue  # éclats ressoudés : pas vaincus
		s.enemies[x.id] = int(s.enemies.get(x.id, 0)) + 1
		s.kills = int(s.kills) + 1
	if type == "elite":
		s.elites = int(s.elites) + 1
	if type == "boss":
		s.guardians = int(s.guardians) + 1
	for id in c.stats.cards:
		s.cards[id] = int(s.cards.get(id, 0)) + int(c.stats.cards[id])
	check({"k": "combat", "c": c, "type": type}, run)


## Fin d'une ascension : historique, séries, expérience. Renvoie { xp, before, after }.
func record_run(run: Dictionary, won: bool, killer: Variant) -> Dictionary:
	var s := stats()
	s.runs = int(s.runs) + 1
	if won:
		s.wins = int(s.wins) + 1
		s.streak = int(s.streak) + 1
		s.bestStreak = maxi(int(s.bestStreak), int(s.streak))
		s.bestPalier = maxi(int(s.bestPalier), int(run.get("palier", 0)))
	else:
		s.streak = 0
	if killer != null:
		s.killers[killer] = int(s.killers.get(killer, 0)) + 1
	s.time = int(s.time) + int(run.stats.get("time", 0))
	if not s.heroes.has(run.hero):
		s.heroes[run.hero] = {"runs": 0, "wins": 0, "bestAct": 0}
	var hs: Dictionary = s.heroes[run.hero]
	hs.runs = int(hs.runs) + 1
	if won:
		hs.wins = int(hs.wins) + 1
	hs.bestAct = maxi(int(hs.bestAct), 4 if won else int(run.act))
	var st := hero(run.hero)
	var before := int(level_of(st.xp).level)
	var xp := run_xp(run, won)
	st.xp = int(st.xp) + xp
	var after := int(level_of(st.xp).level)
	s.history.push_front({
		"date": int(Time.get_unix_time_from_system() * 1000), "hero": run.hero, "palier": int(run.get("palier", 0)),
		"pacts": run.get("pacts", []), "act": int(run.act), "floor": int(run.get("floor", 0)), "won": won,
		"killer": killer, "xp": xp, "kills": int(run.stats.get("kills", 0)), "time": int(run.stats.get("time", 0)),
	})
	s.history = s.history.slice(0, HISTORY_MAX)
	if won:
		data.wins = int(data.wins) + 1
	data.best = maxi(int(data.best), int(run.act))
	check({"k": "run", "won": won}, run)
	return {"xp": xp, "before": before, "after": after}


# ------------------------------------------------------------------ fusion (code de transfert)
## Fusionne une progression venue d'ailleurs : on garde le meilleur de chaque côté (comme Meta.merge).
func merge_from(raw: Variant) -> void:
	var b := migrate(raw)
	var a := data
	var newer := int(b.get("updatedAt", 0)) > int(a.get("updatedAt", 0))
	for k in ["wins", "runs", "best", "guardians"]:
		a[k] = maxi(int(a[k]), int(b[k]))
	for k in ["palier", "winsBy"]:
		for id in b[k]:
			a[k][id] = maxi(int(a[k].get(id, 0)), int(b[k][id]))
	for id in b.ach:
		if not a.ach.has(id):
			a.ach[id] = b.ach[id]
	for k in ["c", "r", "e", "p"]:
		for id in b.seen[k]:
			a.seen[k][id] = 1
	for h in b.heroes:
		var x := hero(h)
		var y: Dictionary = b.heroes[h]
		x.xp = maxi(int(x.xp), int(y.get("xp", 0)))
		if newer:
			x.alloc = (y.get("alloc", []) as Array).duplicate()
	var sa := stats()
	var sb: Dictionary = b.stats
	for k in ["runs", "wins", "time", "bestStreak", "bestPalier", "kills", "elites", "guardians", "potions", "ench"]:
		sa[k] = maxi(int(sa.get(k, 0)), int(sb.get(k, 0)))
	if newer:
		sa.streak = int(sb.get("streak", 0))
	for k in ["cards", "enemies", "killers"]:
		for id in sb.get(k, {}):
			sa[k][id] = maxi(int(sa[k].get(id, 0)), int(sb[k][id]))
	for h in sb.get("heroes", {}):
		var x: Dictionary = sa.heroes.get(h, {"runs": 0, "wins": 0, "bestAct": 0})
		var y: Dictionary = sb.heroes[h]
		sa.heroes[h] = {"runs": maxi(int(x.runs), int(y.runs)), "wins": maxi(int(x.wins), int(y.wins)), "bestAct": maxi(int(x.bestAct), int(y.bestAct))}
	var seen_dates := {}
	var hist: Array = []
	for r in sa.history + sb.get("history", []):
		var d := int(r.get("date", 0))
		if not seen_dates.has(d):
			seen_dates[d] = true
			hist.append(r)
	hist.sort_custom(func(x, y): return int(x.date) > int(y.date))
	sa.history = hist.slice(0, HISTORY_MAX)
