class_name TopBar
extends PanelContainer
## Barre du haut : héros, PV, or, fioles, reliques, étage, grimoire.
## Un clic sur une fiole émet `potion_clicked` (l'écran décide : boire en combat, ou hors combat).

signal potion_clicked(idx: int)

var game: Game
var where := ""
var _hp: Label
var _gold: Label
var _potions: HBoxContainer
var _relics: HBoxContainer
var _relic_icons: Dictionary = {}


static func make(g: Game, where_text: String) -> TopBar:
	var b := TopBar.new()
	b.game = g
	b.where = where_text
	return b


func _ready() -> void:
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.03, 0.025, 0.04, 0.92)
	sb.border_color = Kit.GOLD_LO
	sb.border_width_bottom = 2
	sb.content_margin_left = 24
	sb.content_margin_right = 24
	sb.content_margin_top = 6
	sb.content_margin_bottom = 6
	add_theme_stylebox_override("panel", sb)
	set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	custom_minimum_size = Vector2(1920, 68)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 22)
	add_child(row)
	var h: Dictionary = Db.heroes[game.run.data.hero]
	row.add_child(Kit.label(h.name, Kit.display(600), 32, Kit.GOLD_HI))
	row.add_child(_icon_label("heart", Kit.RUBY_HI))
	_hp = row.get_child(row.get_child_count() - 1).get_child(1)
	row.add_child(_icon_label("coin", Kit.GOLD))
	_gold = row.get_child(row.get_child_count() - 1).get_child(1)
	_potions = HBoxContainer.new()
	_potions.add_theme_constant_override("separation", 4)
	row.add_child(_potions)
	_relics = HBoxContainer.new()
	_relics.add_theme_constant_override("separation", 2)
	_relics.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(_relics)
	var w := Kit.label(where, Kit.label_font(500), 22, Kit.PARCH_DIM)
	w.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	w.size_flags_vertical = Control.SIZE_FILL
	row.add_child(w)
	var deck := PlateButton.make("Grimoire", "", 20)
	deck.custom_minimum_size = Vector2(150, 50)
	deck.pressed.connect(func(): game.show_deck())
	row.add_child(deck)
	refresh()


func _icon_label(kind: String, color: Color) -> HBoxContainer:
	var box := HBoxContainer.new()
	box.add_theme_constant_override("separation", 6)
	var ic := _Icon.new()
	ic.kind = kind
	ic.color = color
	ic.custom_minimum_size = Vector2(30, 56)
	box.add_child(ic)
	var l := Kit.label("", Kit.label_font(600), 26, Kit.PARCH)
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	l.size_flags_vertical = Control.SIZE_FILL
	box.add_child(l)
	return box


func refresh(hp_override: int = -1) -> void:
	var d := game.run.data
	_hp.text = "%d/%d" % [hp_override if hp_override >= 0 else int(d.hp), int(d.maxHp)]
	_gold.text = str(int(d.gold))
	for ch in _potions.get_children():
		ch.queue_free()
	for i in RunState.POTION_MAX:
		var slot := TextureButton.new()
		slot.custom_minimum_size = Vector2(46, 46)
		slot.ignore_texture_size = true
		slot.stretch_mode = TextureButton.STRETCH_KEEP_ASPECT_CENTERED
		slot.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		if i < d.potions.size():
			var id: String = d.potions[i]
			slot.texture_normal = Kit.art("potions", id)
			slot.tooltip_text = "%s\n%s" % [Db.potions[id].name, Db.potions[id].desc]
			slot.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
			var idx := i
			slot.pressed.connect(func(): potion_clicked.emit(idx))
		else:
			slot.modulate = Color(1, 1, 1, 0.25)
			slot.texture_normal = Kit.art("nodes", "event_done")
			slot.disabled = true
		_potions.add_child(slot)
	for ch in _relics.get_children():
		ch.queue_free()
	_relic_icons.clear()
	for id in d.relics:
		var r := TextureRect.new()
		r.texture = Kit.art("relics", id)
		r.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		r.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		r.custom_minimum_size = Vector2(48, 48)
		r.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		r.pivot_offset = Vector2(24, 24)
		r.tooltip_text = "%s\n%s" % [Db.relics[id].name, Db.relics[id].desc]
		_relics.add_child(r)
		_relic_icons[id] = r


## Une relique vient d'agir : elle pulse.
func flash_relic(id: String) -> void:
	var r: Control = _relic_icons.get(id)
	if r == null:
		return
	var t := create_tween()
	t.tween_property(r, "scale", Vector2(1.35, 1.35), 0.12)
	t.tween_property(r, "scale", Vector2.ONE, 0.25)


class _Icon:
	extends Control
	var kind := ""
	var color := Color.WHITE

	func _draw() -> void:
		Kit.draw_icon(self, kind, size / 2, 26, color)
