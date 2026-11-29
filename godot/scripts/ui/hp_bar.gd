class_name HpBar
extends Control
## Barre de PV en verre rubis, avec traînée (les PV perdus s'effacent après un instant) et pastille d'Armure.

var hp := 1
var max_hp := 1
var block := 0
var _shown := 1.0
var _lag := 1.0
var _hp_label: Label


func _ready() -> void:
	custom_minimum_size = Vector2(220, 26)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_hp_label = Kit.shadowed(Kit.label("", Kit.label_font(600), 18, Color.WHITE, HORIZONTAL_ALIGNMENT_CENTER), 4)
	_hp_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	add_child(_hp_label)
	Kit.full_rect(_hp_label)


func set_values(hp_value: int, max_value: int, block_value: int, animate: bool = true) -> void:
	var ratio := clampf(float(hp_value) / maxf(1.0, max_value), 0.0, 1.0)
	hp = hp_value
	max_hp = max_value
	block = block_value
	if _hp_label:
		_hp_label.text = "%d / %d" % [hp, max_hp]
	if not animate or not is_inside_tree():
		_shown = ratio
		_lag = ratio
		queue_redraw()
		return
	var t := create_tween().set_parallel()
	t.tween_method(func(v): _shown = v; queue_redraw(), _shown, ratio, 0.3)
	t.tween_method(func(v): _lag = v; queue_redraw(), _lag, ratio, 0.8).set_delay(0.25)


func _draw() -> void:
	var r := Rect2(Vector2.ZERO, size)
	draw_rect(r.grow(2), Kit.LEAD)
	draw_rect(r, Color("#24060b"))
	if _lag > _shown:
		draw_rect(Rect2(r.position, Vector2(r.size.x * _lag, r.size.y)), Color("#f5dc96", 0.6))
	var fill := Rect2(r.position, Vector2(r.size.x * _shown, r.size.y))
	draw_rect(fill, Kit.RUBY)
	draw_rect(Rect2(fill.position, Vector2(fill.size.x, fill.size.y * 0.4)), Color(1, 0.55, 0.55, 0.25))
	draw_rect(r, Kit.GOLD_LO, false, 1.5)
	if block > 0:
		# pastille d'Armure (hexagone saphir) à gauche de la barre
		var c := Vector2(-4, size.y / 2)
		var hex := PackedVector2Array()
		for i in 6:
			var a := PI / 6 + TAU * i / 6.0
			hex.append(c + Vector2(cos(a), sin(a)) * 21)
		draw_colored_polygon(hex, Kit.LEAD)
		var hex2 := PackedVector2Array()
		for p in hex:
			hex2.append(c + (p - c) * 0.86)
		draw_colored_polygon(hex2, Kit.SAPPHIRE)
		var f := Kit.label_font(700)
		var s := str(block)
		var w := f.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, 19).x
		draw_string_outline(f, c + Vector2(-w / 2, 7), s, HORIZONTAL_ALIGNMENT_LEFT, -1, 19, 4, Color(0, 0, 0, 0.8))
		draw_string(f, c + Vector2(-w / 2, 7), s, HORIZONTAL_ALIGNMENT_LEFT, -1, 19, Color.WHITE)
