class_name Db
extends RefCounted
## Données du jeu, exportées depuis la version web par tools/export-data.js (dossier data/).
## Accès statique : Db.cards, Db.enemies… Le chargement se fait une seule fois, à la première demande.

const DATA_DIR := "res://data/"

static var cards: Dictionary = {}
static var heroes: Dictionary = {}
static var status: Dictionary = {}
static var enemies: Dictionary = {}
static var acts: Dictionary = {}
static var relics: Dictionary = {}
static var potions: Dictionary = {}
static var events: Array = []
static var ench: Dictionary = {}
static var pacts: Dictionary = {}
static var skills: Dictionary = {}
static var trees: Dictionary = {}
static var rules: Dictionary = {}
static var _loaded := false


static func ensure() -> void:
	if _loaded:
		return
	cards = _read("cards")
	heroes = _read("heroes")
	status = _read("status")
	enemies = _read("enemies")
	acts = _read("acts")
	relics = _read("relics")
	potions = _read("potions")
	events = _read("events")
	ench = _read("ench")
	pacts = _read("pacts")
	var sk: Dictionary = _read("skills")
	skills = sk.get("nodes", {})
	trees = sk.get("trees", {})
	rules = _read("rules")
	_loaded = true


static func _read(name: String) -> Variant:
	var path := DATA_DIR + name + ".json"
	var text := FileAccess.get_file_as_string(path)
	if text.is_empty():
		push_error("Données introuvables : %s" % path)
		return {}
	var data: Variant = JSON.parse_string(text)
	if data == null:
		push_error("Données illisibles : %s" % path)
		return {}
	return data


static func floors() -> int:
	ensure()
	return int(rules.get("floors", 5))


static func act_pool(act: Variant) -> Dictionary:
	ensure()
	return acts.get(str(int(act)), {})


# ------------------------------------------------------------------ cartes
static func card_def(card: Dictionary) -> Dictionary:
	return cards.get(card.get("id", ""), {})


## Coût en Encre (-1 = injouable), comme G.cardCost.
static func card_cost(card: Dictionary) -> int:
	var def := card_def(card)
	if def.get("unplayable", false):
		return -1
	var cost := int(def.get("cost", 0))
	if card.get("up", false) and def.has("upCost"):
		cost = int(def["upCost"])
	if card.get("ench", "") == "eco":
		cost = maxi(0, cost - 1)
	return cost


## PV à payer pour jouer la carte, comme G.cardHp.
static func card_hp(card: Dictionary) -> int:
	var def := card_def(card)
	var hp := 0
	if def.has("hp"):
		hp = int(def["upHp"]) if card.get("up", false) and def.has("upHp") else int(def["hp"])
	var e: Dictionary = ench.get(card.get("ench", ""), {})
	if e.has("hp"):
		hp += int(e["hp"])
	return hp


## Valeurs de la carte (v, ou v complété par up), transformations comprises, comme G.cardVals.
static func card_vals(card: Dictionary) -> Dictionary:
	var def := card_def(card)
	var v: Dictionary = (def.get("v", {}) as Dictionary).duplicate()
	if card.get("up", false):
		v.merge(def.get("up", {}), true)
	var e: Dictionary = ench.get(card.get("ench", ""), {})
	if e.has("mul"):
		for k in v.keys():
			if (typeof(v[k]) == TYPE_FLOAT or typeof(v[k]) == TYPE_INT) and v[k] > 0:
				v[k] = int(ceil(float(v[k]) * float(e["mul"])))
	for k in v.keys():
		if typeof(v[k]) == TYPE_FLOAT and v[k] == floor(v[k]):
			v[k] = int(v[k])
	return v


static func card_name(card: Dictionary) -> String:
	return str(card_def(card).get("name", "?")) + ("+" if card.get("up", false) else "")
