class_name PlateButton
extends Button
## Bouton « plaque de plomb » du jeu web : octogone aux coins taillés, cadre doré, deux losanges.
## variant : "" (sombre), "gold", "blue", "ghost".

const CUT := 12.0

var variant := ""
var _hover := 0.0
var _bg: _Plate


## Fond dessiné derrière le texte du bouton (le _draw d'un script passerait par-dessus).
class _Plate:
	extends Control
	var button: PlateButton

	func _draw() -> void:
		button.paint(self)


static func make(text_value: String, variant_value: String = "", font_size: int = 24) -> PlateButton:
	var b := PlateButton.new()
	b.text = text_value
	b.variant = variant_value
	b.add_theme_font_size_override("font_size", font_size)
	return b


func _init() -> void:
	flat = true
	focus_mode = Control.FOCUS_NONE
	custom_minimum_size = Vector2(220, 58)
	add_theme_font_override("font", Kit.label_font(500))
	add_theme_font_size_override("font_size", 24)
	for state in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color", "font_hover_pressed_color"]:
		add_theme_color_override(state, Kit.PARCH)
	add_theme_color_override("font_disabled_color", Kit.PARCH_DIM.darkened(0.3))
	var pad := StyleBoxEmpty.new()
	pad.content_margin_left = 36
	pad.content_margin_right = 36
	for st in ["normal", "hover", "pressed", "disabled", "focus"]:
		add_theme_stylebox_override(st, pad)
	mouse_entered.connect(func(): _tween_hover(1.0))
	mouse_exited.connect(func(): _tween_hover(0.0))
	mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	_bg = _Plate.new()
	_bg.button = self
	_bg.show_behind_parent = true
	_bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_bg)
	Kit.full_rect(_bg)


func _tween_hover(to: float) -> void:
	var t := create_tween()
	t.tween_method(func(v): _hover = v; _bg.queue_redraw(), _hover, to, 0.12)


func _octagon(r: Rect2, c: float) -> PackedVector2Array:
	var a := r.position
	var b := r.end
	return PackedVector2Array([
		Vector2(a.x + c, a.y), Vector2(b.x - c, a.y), Vector2(b.x, a.y + c), Vector2(b.x, b.y - c),
		Vector2(b.x - c, b.y), Vector2(a.x + c, b.y), Vector2(a.x, b.y - c), Vector2(a.x, a.y + c),
	])


func paint(ci: CanvasItem) -> void:
	var r := Rect2(Vector2.ZERO, size)
	var fill_top := Color("#2a1a22")
	var fill_bot := Color("#0f0a0e")
	match variant:
		"gold":
			fill_top = Color("#9a6d1a")
			fill_bot = Color("#4d330a")
		"blue":
			fill_top = Color("#1d3f86")
			fill_bot = Color("#0c1c44")
		"ghost":
			fill_top = Color(0.08, 0.06, 0.08, 0.6)
			fill_bot = Color(0.03, 0.02, 0.03, 0.6)
	var dim := 0.45 if disabled else 1.0
	var glow := _hover * (0.0 if disabled else 1.0)
	# cadre doré (dégradé or clair → or sombre)
	var outer := _octagon(r, CUT)
	var frame_cols := PackedColorArray()
	for p in outer:
		var k := p.y / maxf(1.0, size.y)
		frame_cols.append(Kit.GOLD_HI.lerp(Kit.GOLD_LO, k).lerp(Kit.GOLD_HI, glow * 0.5) * Color(dim, dim, dim, 1))
	ci.draw_polygon(outer, frame_cols)
	# remplissage
	var inner := _octagon(r.grow(-2.5), CUT - 1)
	var cols := PackedColorArray()
	for p in inner:
		var k := p.y / maxf(1.0, size.y)
		cols.append(fill_top.lerp(fill_bot, k).lightened(glow * 0.12) * Color(dim, dim, dim, 1))
	ci.draw_polygon(inner, cols)
	# fines stries de verre
	for i in range(8, int(size.x), 14):
		ci.draw_line(Vector2(i, 4), Vector2(i - 6, size.y - 4), Color(1, 1, 1, 0.025), 1.0)
	# losanges ornementaux
	for x in [14.0, size.x - 14.0]:
		var c := Vector2(x, size.y / 2)
		ci.draw_colored_polygon(PackedVector2Array([c + Vector2(0, -4.5), c + Vector2(4.5, 0), c + Vector2(0, 4.5), c + Vector2(-4.5, 0)]), Kit.GOLD * Color(dim, dim, dim, 1))


func _notification(what: int) -> void:
	if what == NOTIFICATION_RESIZED or what == NOTIFICATION_VISIBILITY_CHANGED:
		if _bg:
			_bg.queue_redraw()


func set_disabled_state(value: bool) -> void:
	disabled = value
	_bg.queue_redraw()
