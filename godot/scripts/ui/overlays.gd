class_name DeckOverlay
extends ColorRect
## Fenêtre modale qui montre des cartes en grille. Si `pickable`, un clic choisit une carte :
## le signal `picked` renvoie la carte, ou {} si l'on annule. Clic droit : agrandir la carte.

signal picked(card: Dictionary)

var title := ""
var cards: Array = []
var pickable := false
var cancelable := true
var _done := false


static func make(title_value: String, cards_value: Array, pickable_value: bool, cancelable_value: bool) -> DeckOverlay:
	var o := DeckOverlay.new()
	o.title = title_value
	o.cards = cards_value
	o.pickable = pickable_value
	o.cancelable = cancelable_value
	return o


func _ready() -> void:
	color = Color(0.01, 0.01, 0.02, 0.9)
	mouse_filter = Control.MOUSE_FILTER_STOP
	var col := VBoxContainer.new()
	col.position = Vector2(120, 40)
	col.size = Vector2(1680, 1000)
	col.add_theme_constant_override("separation", 18)
	add_child(col)
	var head := Kit.label(title, Kit.display(600), 52, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER)
	col.add_child(head)
	var sub := Kit.label("%d carte%s%s" % [cards.size(), "s" if cards.size() > 1 else "", " — clique pour choisir, clic droit pour agrandir" if pickable else " — clic droit pour agrandir"], Kit.body_italic(), 22, Kit.PARCH_DIM, HORIZONTAL_ALIGNMENT_CENTER)
	col.add_child(sub)
	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	col.add_child(scroll)
	var center := CenterContainer.new()
	center.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(center)
	var grid := GridContainer.new()
	grid.columns = 6
	grid.add_theme_constant_override("h_separation", 34)
	grid.add_theme_constant_override("v_separation", 30)
	center.add_child(grid)
	var sorted := cards.duplicate()
	sorted.sort_custom(func(a, b): return _order(a) < _order(b))
	for c in sorted:
		var holder := Control.new()
		holder.custom_minimum_size = Vector2(CardView.W, CardView.H)
		var v := CardView.make(c)
		holder.add_child(v)
		v.mouse_entered.connect(func(): v.set_highlight(true))
		v.mouse_exited.connect(func(): v.set_highlight(false))
		v.gui_input.connect(_on_card_input.bind(c))
		if pickable:
			v.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		grid.add_child(holder)
	var actions := HBoxContainer.new()
	actions.alignment = BoxContainer.ALIGNMENT_CENTER
	col.add_child(actions)
	if cancelable:
		var close := PlateButton.make("Annuler" if pickable else "Fermer", "ghost")
		close.pressed.connect(_finish.bind({}))
		actions.add_child(close)


static func _order(c: Dictionary) -> String:
	var def := Db.card_def(c)
	var t := {"atk": "0", "skl": "1", "pow": "2", "curse": "3"}
	return "%s%s%s" % [t.get(def.get("type", ""), "4"), def.get("name", ""), "1" if c.get("up", false) else "0"]


func _on_card_input(ev: InputEvent, c: Dictionary) -> void:
	if not (ev is InputEventMouseButton and ev.pressed):
		return
	if ev.button_index == MOUSE_BUTTON_RIGHT:
		_zoom(c)
	elif ev.button_index == MOUSE_BUTTON_LEFT and pickable:
		_finish(c)


func _zoom(c: Dictionary) -> void:
	var game := _game()
	if game:
		game.show_card_zoom(c)


func _game() -> Game:
	var n: Node = self
	while n != null and not (n is Game):
		n = n.get_parent()
	return n as Game


func _unhandled_input(ev: InputEvent) -> void:
	if ev.is_action_pressed("ui_cancel") and cancelable:
		_finish({})
		get_viewport().set_input_as_handled()


func _finish(c: Dictionary) -> void:
	if _done:
		return
	_done = true
	picked.emit(c)
	queue_free()
