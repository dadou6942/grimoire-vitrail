class_name RewardScreen
extends Control
## Butin après une victoire : or, relique, fiole, puis une carte à ajouter (gardien : d'abord une relique).

var game: Game
var reward: Dictionary
var type := "combat"
var _boss_choice: Variant = null  ## null = pas encore choisie ; "" = aucune ; sinon l'identifiant
var _chosen := -1
var _body: VBoxContainer
var _take: PlateButton
var _left := false


static func make(g: Game, reward_value: Dictionary, type_value: String) -> RewardScreen:
	var s := RewardScreen.new()
	s.game = g
	s.reward = reward_value
	s.type = type_value
	return s


func _ready() -> void:
	if reward.has("bossChoice"):
		_boss_choice = reward.bossChoice if reward.bossChoice != null else ""
	add_child(TopBar.make(game, "Butin"))
	var t := Kit.shadowed(Kit.label("Le gardien tombe" if type == "boss" else "Victoire", Kit.display(600), 72, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER), 10)
	t.position = Vector2(0, 84)
	t.size = Vector2(1920, 96)
	add_child(t)
	var sub := Kit.label("La rosace frémit, une page se tourne." if type == "boss" else "Le verre se tait. Ramasse ce qui brille.", Kit.body_italic(), 26, Kit.PARCH_DIM, HORIZONTAL_ALIGNMENT_CENTER)
	sub.position = Vector2(0, 176)
	sub.size = Vector2(1920, 36)
	add_child(sub)
	_body = VBoxContainer.new()
	_body.position = Vector2(160, 230)
	_body.size = Vector2(1600, 740)
	_body.add_theme_constant_override("separation", 14)
	add_child(_body)
	_render()


## Mémorise le choix de relique de gardien (reprise exacte).
func _set_boss_choice(v: Variant) -> void:
	_boss_choice = v
	if v == null:
		reward.erase("bossChoice")
	else:
		reward.bossChoice = v
	game.save_resume({"screen": "reward", "rw": reward, "type": type})
	_render()


func _has_boss() -> bool:
	return reward.bossRelics != null and not (reward.bossRelics as Array).is_empty()


func _render() -> void:
	for ch in _body.get_children():
		ch.queue_free()
	for ch in get_children():
		if ch.has_meta("action"):
			ch.queue_free()
	var loot := HFlowContainer.new()
	loot.alignment = FlowContainer.ALIGNMENT_CENTER
	loot.add_theme_constant_override("h_separation", 24)
	_body.add_child(loot)
	if int(reward.gold):
		loot.add_child(_loot(null, "%d or" % int(reward.gold), "Ajouté à ta bourse."))
	if int(reward.stolen):
		loot.add_child(_loot(null, "%d or récupérés" % int(reward.stolen), "Le voleur rend ce qu’il t’a pris."))
	if reward.relic != null:
		loot.add_child(_loot(Kit.art("relics", reward.relic), Db.relics[reward.relic].name, Db.relics[reward.relic].desc))
	if reward.bonusRelic != null:
		loot.add_child(_loot(Kit.art("relics", reward.bonusRelic), Db.relics[reward.bonusRelic].name, "Le reliquaire ouvert à temps. " + Db.relics[reward.bonusRelic].desc))
	if reward.potion != null:
		loot.add_child(_loot(Kit.art("potions", reward.potion), Db.potions[reward.potion].name, Db.potions[reward.potion].desc))
	if _has_boss() and _boss_choice == null:
		_render_boss_step()
		return
	if _has_boss():
		var name: String = Db.relics[_boss_choice].name if _boss_choice != "" else "Aucune relique de gardien"
		var line := HBoxContainer.new()
		line.alignment = BoxContainer.ALIGNMENT_CENTER
		line.add_child(_loot(Kit.art("relics", _boss_choice) if _boss_choice != "" else null, name, Db.relics[_boss_choice].desc if _boss_choice != "" else "Tu as laissé les reliques au gardien."))
		var change := PlateButton.make("Changer", "ghost", 20)
		change.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		change.pressed.connect(func(): _set_boss_choice(null))
		line.add_child(change)
		_body.add_child(line)
	_body.add_child(Kit.label(("Étape 2 sur 2 · " if _has_boss() else "") + "Ajoute une carte à ton grimoire", Kit.label_font(500), 28, Kit.GOLD, HORIZONTAL_ALIGNMENT_CENTER))
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 40)
	_body.add_child(row)
	var cards: Array = reward.cards
	for i in cards.size():
		var up: bool = reward.upgraded[i] if i < reward.upgraded.size() else false
		var card := {"id": cards[i], "up": up, "uid": "reward_%d" % i}
		var holder := Control.new()
		holder.custom_minimum_size = Vector2(CardView.W, CardView.H + 20)
		var v := CardView.make(card)
		v.position = Vector2(0, 10)
		v.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		v.gui_input.connect(_on_card.bind(i, card, v))
		holder.add_child(v)
		row.add_child(holder)
	var actions := HBoxContainer.new()
	actions.set_meta("action", true)
	actions.alignment = BoxContainer.ALIGNMENT_CENTER
	actions.add_theme_constant_override("separation", 40)
	actions.position = Vector2(0, 990)
	actions.size = Vector2(1920, 70)
	add_child(actions)
	var skip := PlateButton.make("Ne rien prendre", "ghost")
	skip.pressed.connect(_leave)
	actions.add_child(skip)
	_take = PlateButton.make("Choisis une carte", "gold")
	_take.custom_minimum_size = Vector2(380, 62)
	_take.pressed.connect(_take_card)
	actions.add_child(_take)


func _render_boss_step() -> void:
	_body.add_child(Kit.label("Étape 1 sur 2 · choisis une relique de gardien", Kit.label_font(500), 28, Kit.GOLD, HORIZONTAL_ALIGNMENT_CENTER))
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 30)
	_body.add_child(row)
	for id in reward.bossRelics:
		var b := ChoiceButton.create(Db.relics[id].name, Db.relics[id].desc)
		b.custom_minimum_size = Vector2(460, 120)
		b.pressed.connect(func(): _set_boss_choice(id))
		row.add_child(b)
	var actions := HBoxContainer.new()
	actions.set_meta("action", true)
	actions.alignment = BoxContainer.ALIGNMENT_CENTER
	actions.position = Vector2(0, 990)
	actions.size = Vector2(1920, 70)
	add_child(actions)
	var none := PlateButton.make("N’en prendre aucune", "ghost")
	none.pressed.connect(func(): _set_boss_choice(""))
	actions.add_child(none)


func _loot(tex: Texture2D, title: String, desc: String) -> Control:
	var p := Kit.panel(Kit.GOLD_LO)
	p.custom_minimum_size = Vector2(480, 90)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 14)
	p.add_child(row)
	if tex:
		var r := TextureRect.new()
		r.texture = tex
		r.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		r.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		r.custom_minimum_size = Vector2(64, 64)
		row.add_child(r)
	var col := VBoxContainer.new()
	col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(col)
	col.add_child(Kit.label(title, Kit.label_font(600), 24, Kit.GOLD_HI))
	var d := Kit.label(desc, Kit.body(500), 19, Kit.PARCH)
	d.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	col.add_child(d)
	return p


func _on_card(ev: InputEvent, i: int, card: Dictionary, v: CardView) -> void:
	if not (ev is InputEventMouseButton and ev.pressed):
		return
	if ev.button_index == MOUSE_BUTTON_RIGHT or (ev.button_index == MOUSE_BUTTON_LEFT and _chosen == i and ev.double_click):
		game.show_card_zoom(card)
		return
	if ev.button_index != MOUSE_BUTTON_LEFT:
		return
	_chosen = i
	for row_child in v.get_parent().get_parent().get_children():
		var cv: CardView = row_child.get_child(0)
		cv.set_highlight(cv == v)
	_take.text = "Prendre " + Db.card_name(card)


func _take_card() -> void:
	if _chosen < 0:
		game.toast("Clique sur une carte pour la choisir.")
		return
	var up: bool = reward.upgraded[_chosen] if _chosen < reward.upgraded.size() else false
	game.run.add_card(reward.cards[_chosen], up)
	game.toast(Db.cards[reward.cards[_chosen]].name + " rejoint ton grimoire")
	_leave()


func _leave() -> void:
	if _left:
		return
	_left = true
	if _has_boss() and _boss_choice != null and _boss_choice != "":
		game.run.gain_relic(_boss_choice)
	if type == "boss":
		game.next_act()
	else:
		game.complete_node()
