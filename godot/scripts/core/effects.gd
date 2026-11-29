class_name Effects
extends RefCounted
## Interpréteur des effets déclaratifs (cartes, reliques, pactes, compétences, fioles, événements).
## Le format est décrit dans tools/effects.js. Contexte (Dictionary) :
##   c : Combat (ou null hors combat) · run : RunState · vals : valeurs de la carte · card : carte jouée
##   enemy : ennemi visé par « ctx » (crochet enemySpawn) · did : vrai si une opération a agi
##   texts : phrases produites (événements) · pending : choix à faire par le joueur (événements)


static func make_ctx(c: Combat, run: RunState, vals: Dictionary = {}, card: Dictionary = {}) -> Dictionary:
	return {"c": c, "run": run, "vals": vals, "card": card, "enemy": null, "did": false, "texts": [], "pending": []}


# ------------------------------------------------------------------ expressions
static func num(x: Variant, ctx: Dictionary) -> int:
	var v: Variant = value(x, ctx)
	if typeof(v) == TYPE_BOOL:
		return 1 if v else 0
	return int(v)


static func value(x: Variant, ctx: Dictionary) -> Variant:
	match typeof(x):
		TYPE_INT, TYPE_BOOL:
			return x
		TYPE_FLOAT:
			return int(x) if x == floor(x) else x
		TYPE_STRING:
			var s: String = x
			if s.begins_with("$"):
				return ctx.vals.get(s.substr(1), 0)
			return s
		TYPE_ARRAY:
			return _eval_list(x, ctx)
	return 0


static func _eval_list(x: Array, ctx: Dictionary) -> Variant:
	var op: String = x[0]
	match op:
		"var":
			return _var(x[1], ctx)
		"+":
			var s: Variant = 0
			for i in range(1, x.size()):
				s += value(x[i], ctx)
			return s
		"-":
			return value(x[1], ctx) - value(x[2], ctx)
		"*":
			return value(x[1], ctx) * value(x[2], ctx)
		"div":
			return int(floor(float(value(x[1], ctx)) / float(value(x[2], ctx))))
		"%":
			return posmod(num(x[1], ctx), num(x[2], ctx))
		"min":
			return min(value(x[1], ctx), value(x[2], ctx))
		"max":
			return max(value(x[1], ctx), value(x[2], ctx))
		"?":
			return value(x[2], ctx) if truthy(x[1], ctx) else value(x[3], ctx)
		"<":
			return value(x[1], ctx) < value(x[2], ctx)
		"<=":
			return value(x[1], ctx) <= value(x[2], ctx)
		">":
			return value(x[1], ctx) > value(x[2], ctx)
		">=":
			return value(x[1], ctx) >= value(x[2], ctx)
		"==":
			return value(x[1], ctx) == value(x[2], ctx)
		"!=":
			return value(x[1], ctx) != value(x[2], ctx)
		"and":
			for i in range(1, x.size()):
				if not truthy(x[i], ctx):
					return false
			return true
		"or":
			for i in range(1, x.size()):
				if truthy(x[i], ctx):
					return true
			return false
		"not":
			return not truthy(x[1], ctx)
		"enemyAttacks":
			return ctx.c.enemy_attacks()
		"anyEliteBoss":
			for e in ctx.c.enemies:
				if Combat.is_elite_or_boss(e):
					return true
			return false
		"over":
			return ctx.c.over
	push_error("Effets : opérateur inconnu %s" % op)
	return 0


static func truthy(x: Variant, ctx: Dictionary) -> bool:
	var v: Variant = value(x, ctx)
	if typeof(v) == TYPE_BOOL:
		return v
	return v != 0


static func _var(name: String, ctx: Dictionary) -> Variant:
	if ctx.has("vars") and ctx.vars.has(name):
		return ctx.vars[name]
	var c: Combat = ctx.c
	match name:
		"pBlock":
			return c.p.block
		"pHp":
			return c.p.hp
		"pMaxHp":
			return c.p.maxHp
		"missingHp":
			return c.p.maxHp - c.p.hp
		"eHp":
			return c.e().hp
		"eMaxHp":
			return c.e().maxHp
		"eBlock":
			return c.e().block
		"burn":
			return c.burn()
		"hand":
			return c.hand.size()
		"atkTurn", "playedTurn", "played", "paid":
			return c.stats[name]
		"turn":
			return c.turn
		"intentDmg":
			return c.intent_damage(c.e())
		"cardCost":
			return Db.card_cost(ctx.card)
		"gold":
			return ctx.run.data.gold
		"defCost":
			return int(Db.card_def(ctx.card).get("cost", 0))
		"defType":
			return Db.card_def(ctx.card).get("type", "")
		"defVals":
			return (Db.card_def(ctx.card).get("v", {}) as Dictionary).size()
	push_error("Effets : variable inconnue %s" % name)
	return 0


# ------------------------------------------------------------------ opérations
static func run_ops(ops: Array, ctx: Dictionary) -> void:
	for op in ops:
		run_op(op, ctx)


static func run_op(op: Dictionary, ctx: Dictionary) -> void:
	var c: Combat = ctx.c
	var run: RunState = ctx.run
	var kind: String = op.op
	if kind != "if" and kind != "chance" and kind != "text":
		ctx.did = true
	match kind:
		# ----- combat
		"attack":
			var tgt: Dictionary = c.e()
			var hits := num(op.get("hits", 1), ctx)
			c.attack(num(op.d, ctx), hits, float(op.get("drain", 0.0)))
			if op.has("onKill") and tgt.hp <= 0:
				run_ops(op.onKill, ctx)
		"attackAll":
			c.attack_all(num(op.d, ctx))
		"block":
			c.block(num(op.n, ctx))
		"apply":
			var st: String = op.st
			var n := num(op.n, ctx)
			match op.get("to", "target"):
				"target":
					c.apply(st, n)
				"all":
					for e in c.alive():
						c.apply(st, n, e)
				"allEliteBoss":
					for e in c.alive():
						if Combat.is_elite_or_boss(e):
							c.apply(st, n, e)
				"ctx":
					var e: Dictionary = ctx.enemy
					e.st[st] = int(e.st.get(st, 0)) + n
		"self":
			c.self_status(op.st, num(op.n, ctx))
		"draw":
			c.draw(num(op.n, ctx))
		"heal":
			c.heal(num(op.n, ctx))
		"ink":
			c.gain_ink(num(op.n, ctx))
		"pierce":
			c.pierce(num(op.n, ctx))
		"addToHand":
			c.add_to_hand(op.id, num(op.n, ctx))
		"maxHp":
			var n := num(op.n, ctx)
			c.p.maxHp += n
			c.p.hp += n
		"hide":
			c.hidden = true
		"repeat":
			for i in num(op.n, ctx):
				run_ops(op["do"], ctx)
		"if":
			if truthy(op.cond, ctx):
				run_ops(op.then, ctx)
			elif op.has("else"):
				run_ops(op["else"], ctx)
		# ----- partie (hors combat)
		"runHeal":
			run.heal(num(op.n, ctx))
		"runHurt":
			run.hurt(num(op.n, ctx))
		"runGold":
			run.gain_gold(num(op.n, ctx))
		"runMaxHp":
			run.add_max_hp(num(op.n, ctx))
		"runMaxHpMul":
			run.data.maxHp = int(round(run.data.maxHp * float(op.f)))
			run.data.hp = run.data.maxHp
		"runAddCard":
			run.add_card(op.id, op.get("up", false), num(op.get("n", 1), ctx))
		"runClearRelics":
			run.data.relics = []
		"runPotion":
			run.add_potion()
		"runRelic":
			var pool := run.relic_pool([op.rarity])
			if not pool.is_empty():
				run.gain_relic(run.rng.pick(pool))
		"runRandomRelic":
			var id: Variant = run.gain_random_relic()
			if id != null:
				ctx.texts.append("Relique : %s." % Db.relics[id].name)
		"runUpgradeRandom":
			ctx.texts.append(run.upgrade_random(num(op.n, ctx)))
		"runRandomCard":
			ctx.texts.append(run.gain_random_card(op.rarity))
		"chance":
			if run.rng.next_float() < float(op.p):
				run_ops(op.then, ctx)
			else:
				run_ops(op["else"], ctx)
		"text":
			ctx.texts.append(op.s)
		"chooseEnchant", "chooseRemove", "chooseUpgrade", "chooseCard":
			ctx.pending.append(op)
		_:
			push_error("Effets : opération inconnue %s" % kind)
