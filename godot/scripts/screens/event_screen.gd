class_name EventScreen
extends Control
## Mystère : un vitrail, un texte, des choix ; puis le résultat et « Continuer ».

var game: Game
var ev: Dictionary
var _choices: VBoxContainer
var _top: TopBar


static func make(g: Game, event_value: Dictionary, saved_result: Variant = null) -> EventScreen:
	var s := EventScreen.new()
	s.game = g
	s.ev = event_value
	s._saved = saved_result
	return s


var _saved: Variant = null


func _ready() -> void:
	_top = TopBar.make(game, "Mystère")
	add_child(_top)
	var art := TextureRect.new()
	art.texture = Kit.art("events", ev.id)
	art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	art.position = Vector2(120, 170)
	art.size = Vector2(760, 380)
	art.material = GlassFx.light_material(0.4)
	add_child(art)
	var t := Kit.shadowed(Kit.label(ev.title, Kit.display(600), 64, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER), 8)
	t.position = Vector2(120, 580)
	t.size = Vector2(760, 84)
	add_child(t)
	var col := VBoxContainer.new()
	col.position = Vector2(960, 170)
	col.size = Vector2(840, 800)
	col.add_theme_constant_override("separation", 26)
	add_child(col)
	var txt := Kit.label(ev.text, Kit.body(500), 28, Kit.PARCH)
	txt.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	txt.custom_minimum_size = Vector2(840, 10)
	col.add_child(txt)
	_choices = VBoxContainer.new()
	_choices.add_theme_constant_override("separation", 16)
	col.add_child(_choices)
	for i in ev.choices.size():
		var ch: Dictionary = ev.choices[i]
		var b := ChoiceButton.create(ch.label, ch.detail)
		b.custom_minimum_size = Vector2(840, 92)
		b.disabled = not game.run.event_choice_enabled(ev, i)
		b.pressed.connect(_choose.bind(i))
		_choices.add_child(b)
	game.save_resume({"screen": "event", "id": ev.id, "result": _saved})
	if _saved != null:
		_show_result(str(_saved))


func _choose(i: int) -> void:
	for b in _choices.get_children():
		b.disabled = true
	var res := game.run.event_choose(ev, i)
	_top.refresh()
	if not (res.pending as Array).is_empty():
		await game.resolve_pending(res.pending)
		_top.refresh()
	game.save_resume({"screen": "event", "id": ev.id, "result": res.text})
	game.flush()
	_show_result(res.text)


func _show_result(text: String) -> void:
	for ch in _choices.get_children():
		ch.queue_free()
	var r := Kit.label(text, Kit.body_italic(), 30, Kit.GOLD_HI)
	r.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	r.custom_minimum_size = Vector2(840, 10)
	_choices.add_child(r)
	var ok := PlateButton.make("Continuer", "gold", 26)
	ok.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	ok.pressed.connect(game.complete_node)
	_choices.add_child(ok)
