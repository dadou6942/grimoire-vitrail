class_name Autopilot
extends Node
## Test de fumée de l'interface : joue des ascensions complètes en passant par les vrais écrans
## (portes, combats, butin, événements, marchand, autel, trésor), en accéléré.
##   godot --headless --path godot -- --autopilot=3
## Toute erreur de script s'affiche dans la sortie ; le résumé donne victoires et étages atteints.

var game: Game
var runs_wanted := 1
var runs_done := 0
var wins := 0
var floors: Array = []
var _acted: Object = null
var _tick := 0.0
var _rng := Rng.new(99)


func _ready() -> void:
	Engine.time_scale = 12.0
	process_mode = Node.PROCESS_MODE_ALWAYS


func _process(delta: float) -> void:
	_tick += delta
	if _tick < 0.05:
		return
	_tick = 0.0
	if game._fade.mouse_filter != Control.MOUSE_FILTER_IGNORE:
		return  # transition en cours
	var overlays := game._layer_overlay.get_children()
	if not overlays.is_empty():
		_handle_overlay(overlays[overlays.size() - 1])
		return
	var s := game.screen
	if s == null or not s.is_inside_tree():
		return
	if s is CombatScreen:
		_combat(s)
		return
	if _acted == s:
		return
	_acted = s
	if s is TitleScreen:
		game.show_heroes()
	elif s is HeroSelectScreen:
		game.start_run(Db.heroes.keys()[runs_done % Db.heroes.size()])
	elif s is MapScreen:
		game.enter_door(int(_rng.next_float() * game.run.data.doors.size()))
	elif s is RewardScreen:
		_reward(s)
	elif s is EventScreen:
		_event(s)
	elif s is ShopScreen:
		_shop(s)
	elif s is AltarScreen:
		_altar(s)
	elif s is TreasureScreen:
		var t: TreasureScreen = s
		if t.pool.is_empty():
			game.complete_node()
		else:
			t._take(t.pool[0])
	elif s is EndScreen:
		_end(s)


func _handle_overlay(o: Node) -> void:
	if o.is_queued_for_deletion():
		return
	if o is DeckOverlay:
		var d: DeckOverlay = o
		d._finish(d.cards[0] if d.pickable and not d.cards.is_empty() else {})
	elif o is EnchantOverlay:
		var e: EnchantOverlay = o
		e._finish(e.options[0] if not e.options.is_empty() else "")
	else:
		o.queue_free()


func _combat(s: CombatScreen) -> void:
	if s.busy or s.c.over:
		return
	var c := s.c
	if not game.run.data.potions.is_empty() and c.p.hp < c.p.maxHp * 0.4 and c.turn > 1:
		s._on_potion(0)
		return
	var al := c.alive()
	if al.size() > 1:
		var weakest: Dictionary = al[0]
		for x in al:
			if x.hp + x.block < weakest.hp + weakest.block:
				weakest = x
		c.set_target(weakest.uid)
	var need := maxi(0, c.incoming_raw() - c.p.block)
	var best := -1
	var best_score := -INF
	for i in s._hand_views.size():
		var k: Dictionary = s._hand_views[i].card
		if not c.can_play(k):
			continue
		var sc := Bot.score(c, k, need)
		if sc > best_score:
			best_score = sc
			best = i
	if best >= 0:
		s.play_index(best)
	else:
		s.end_turn()


func _reward(s: RewardScreen) -> void:
	if s._has_boss() and s._boss_choice == null:
		s._boss_choice = s.reward.bossRelics[0]
		s._render()
	if s.reward.cards.is_empty():
		s._leave()
	else:
		s._chosen = 0
		s._take_card()


func _event(s: EventScreen) -> void:
	for i in s.ev.choices.size():
		if game.run.event_choice_enabled(s.ev, i):
			await s._choose(i)
			break
	game.complete_node()


func _shop(s: ShopScreen) -> void:
	for x in s.stock.cards:
		if not x.sold and int(game.run.data.gold) >= int(x.price):
			game.run.data.gold -= int(x.price)
			x.sold = true
			game.run.add_card(x.id)
			break
	if not s.stock.removed and int(game.run.data.gold) >= int(s.stock.remove):
		await s._remove()
	game.complete_node()


func _altar(s: AltarScreen) -> void:
	if game.run.altar_heal() > 0 and game.run.data.hp < game.run.data.maxHp * 0.7:
		game.run.heal(game.run.altar_heal())
		game.complete_node()
	else:
		await s._forge()


func _end(s: EndScreen) -> void:
	runs_done += 1
	if s.won:
		wins += 1
	floors.append(int(game.run.data.floor))
	print("Ascension %d : %s (%s), étage %d, %d ennemis, %d cartes, PV %d/%d" % [runs_done, "victoire" if s.won else "défaite", game.run.data.hero, int(game.run.data.floor), int(game.run.data.stats.kills), game.run.data.deck.size(), int(game.run.data.hp), int(game.run.data.maxHp)])
	if runs_done >= runs_wanted:
		print("PILOTE AUTOMATIQUE TERMINÉ : %d ascension(s), %d victoire(s)" % [runs_done, wins])
		get_tree().quit()
	else:
		game.show_heroes()
