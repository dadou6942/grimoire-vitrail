class_name Bot
extends RefCounted
## Bot d'équilibrage (même logique que tools/balance.js) : couvre l'attaque annoncée, puis frappe.
## Utilisé par tests/balance.gd et par le pilote automatique de l'interface.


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
