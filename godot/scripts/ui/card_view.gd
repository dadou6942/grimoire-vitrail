class_name CardView
extends Control
## Carte du grimoire : ogive cerclée de plomb et d'or, vitrail dans l'arc, coût en Encre, nom, texte.

const W := 220.0
const H := 330.0
const ART_BOTTOM := 0.47

var card: Dictionary = {}
var combat: Combat = null
var highlight := false
var playable := true
var _name_label: Label
var _type_label: Label
var _text: RichTextLabel
var _cost_label: Label
var _ench_label: Label


static func make(card_value: Dictionary, combat_value: Combat = null) -> CardView:
	var v := CardView.new()
	v.card = card_value
	v.combat = combat_value
	return v


func _ready() -> void:
	custom_minimum_size = Vector2(W, H)
	size = Vector2(W, H)
	pivot_offset = Vector2(W / 2, H)
	mouse_filter = Control.MOUSE_FILTER_STOP
	var def := Db.card_def(card)
	_name_label = Kit.label(Db.card_name(card), Kit.label_font(600), 22, Kit.GOLD_HI if card.get("up", false) else Kit.PARCH, HORIZONTAL_ALIGNMENT_CENTER)
	_name_label.position = Vector2(8, H * ART_BOTTOM + 4)
	_name_label.size = Vector2(W - 16, 28)
	_name_label.clip_text = true
	Kit.shadowed(_name_label, 4)
	add_child(_name_label)
	_type_label = Kit.label(Kit.TYPE_NAME.get(def.get("type", ""), ""), Kit.body_italic(), 15, Kit.PARCH_DIM, HORIZONTAL_ALIGNMENT_CENTER)
	_type_label.position = Vector2(8, H * ART_BOTTOM + 30)
	_type_label.size = Vector2(W - 16, 20)
	add_child(_type_label)
	_text = Kit.rich("", 17, HORIZONTAL_ALIGNMENT_CENTER)
	_text.position = Vector2(16, H * ART_BOTTOM + 54)
	_text.size = Vector2(W - 32, H * (1.0 - ART_BOTTOM) - 64)
	_text.fit_content = false
	_text.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	add_child(_text)
	var cost := Db.card_cost(card)
	_cost_label = Kit.shadowed(Kit.label(str(cost) if cost >= 0 else "", Kit.label_font(700), 26, Color.WHITE, HORIZONTAL_ALIGNMENT_CENTER), 4)
	_cost_label.position = Vector2(8, 10)
	_cost_label.size = Vector2(36, 34)
	_cost_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	add_child(_cost_label)
	var en: Dictionary = Db.ench.get(card.get("ench", ""), {})
	if not en.is_empty():
		_ench_label = Kit.shadowed(Kit.label(en.name, Kit.label_font(600), 15, Color("#9fe08a") if en.kind == "bless" else Color("#ff8a7a"), HORIZONTAL_ALIGNMENT_CENTER), 4)
		_ench_label.position = Vector2(0, H * ART_BOTTOM - 24)
		_ench_label.size = Vector2(W, 20)
		add_child(_ench_label)
		tooltip_text = "%s : %s" % [en.name, en.desc]
	refresh()


## Met à jour le texte (dégâts modifiés par Force, Faiblesse, Fêlure…) et l'état jouable.
func refresh() -> void:
	if _text == null:
		return
	_text.text = Kit.card_text(card, combat)
	var hp := Db.card_hp(card)
	if hp > 0 and not Db.card_def(card).get("text", "").begins_with("Paie"):
		_text.text = "[color=#ff8a7a]Paie %d PV.[/color] %s" % [hp, _text.text]
	modulate = Color(1, 1, 1, 1) if playable else Color(0.62, 0.6, 0.62, 1)
	queue_redraw()


func set_highlight(value: bool) -> void:
	highlight = value
	queue_redraw()


func _shape(inset: float) -> PackedVector2Array:
	var pts := PackedVector2Array()
	var arch := W * 0.34
	var cx := W / 2
	var rx := W / 2 - inset
	var ry := arch - inset * 0.6
	for i in 25:
		var a := PI + PI * i / 24.0
		pts.append(Vector2(cx + cos(a) * rx, arch + sin(a) * ry + inset * 0.4))
	pts.append(Vector2(W - inset, H - inset - 10))
	pts.append(Vector2(W - inset - 10, H - inset))
	pts.append(Vector2(inset + 10, H - inset))
	pts.append(Vector2(inset, H - inset - 10))
	return pts


func _draw() -> void:
	var def := Db.card_def(card)
	var tint: Array = Kit.CARD_TINT.get(def.get("type", "curse"), Kit.CARD_TINT.curse)
	if highlight:
		var glow := _shape(-6)
		draw_colored_polygon(glow, Color(Kit.GOLD_HI, 0.35))
	# plomb
	draw_colored_polygon(_shape(0), Kit.LEAD)
	# fond teinté
	var inner := _shape(4)
	var cols := PackedColorArray()
	for p in inner:
		cols.append((tint[0] as Color).lerp(tint[1], p.y / H))
	draw_polygon(inner, cols)
	# vitrail découpé dans l'arc
	var tex := Kit.art("cards", card.get("id", ""))
	var art_pts := PackedVector2Array()
	for p in _shape(9):
		if p.y <= H * ART_BOTTOM:
			art_pts.append(p)
	art_pts.append(Vector2(W - 9, H * ART_BOTTOM))
	art_pts.append(Vector2(9, H * ART_BOTTOM))
	if tex:
		var top := 9.0
		var region := Rect2(9, top, W - 18, H * ART_BOTTOM - top)
		var uvs := PackedVector2Array()
		var tex_ratio := tex.get_width() / float(tex.get_height())
		var reg_ratio := region.size.x / region.size.y
		var uv_w := 1.0
		var uv_h := 1.0
		if reg_ratio < tex_ratio:
			uv_w = reg_ratio / tex_ratio
		else:
			uv_h = tex_ratio / reg_ratio
		for p in art_pts:
			var u := (p - region.position) / region.size
			uvs.append(Vector2(0.5 - uv_w / 2 + u.x * uv_w, 0.5 - uv_h / 2 + u.y * uv_h))
		draw_colored_polygon(art_pts, Color.WHITE, uvs, tex)
	draw_polyline(art_pts + PackedVector2Array([art_pts[0]]), Kit.LEAD, 3.0, true)
	# filet d'or
	var filet := _shape(6)
	filet.append(filet[0])
	draw_polyline(filet, Kit.GOLD if not highlight else Kit.GOLD_HI, 1.6, true)
	draw_line(Vector2(14, H * ART_BOTTOM + 2), Vector2(W - 14, H * ART_BOTTOM + 2), Kit.GOLD_LO, 1.2)
	# disque de coût (saphir)
	if Db.card_cost(card) >= 0:
		var c := Vector2(26, 27)
		draw_circle(c, 19, Kit.LEAD)
		draw_circle(c, 17, Kit.GOLD)
		draw_circle(c, 15, Color("#1f53bd") if playable else Color("#3a3a4a"))
		draw_arc(c, 11, PI * 1.1, PI * 1.6, 8, Color(1, 1, 1, 0.35), 2.0)
	if card.get("up", false):
		draw_colored_polygon(PackedVector2Array([Vector2(W - 30, 18), Vector2(W - 22, 10), Vector2(W - 14, 18), Vector2(W - 22, 26)]), Kit.GOLD_HI)
