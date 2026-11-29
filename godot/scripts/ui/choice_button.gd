class_name ChoiceButton
extends PlateButton
## Grand bouton à deux lignes (titre + détail) : choix d'événement, autel, transformation.

var title_text := ""
var detail_text := ""


static func create(title_value: String, detail_value: String) -> ChoiceButton:
	var b := ChoiceButton.new()
	b.title_text = title_value
	b.detail_text = detail_value
	b.custom_minimum_size = Vector2(640, 86)
	return b


func _ready() -> void:
	text = ""
	var col := VBoxContainer.new()
	col.mouse_filter = Control.MOUSE_FILTER_IGNORE
	col.add_theme_constant_override("separation", 0)
	col.alignment = BoxContainer.ALIGNMENT_CENTER
	add_child(col)
	col.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	col.offset_left = 34
	col.offset_right = -34
	var t := Kit.label(title_text, Kit.label_font(600), 26, Kit.GOLD_HI)
	col.add_child(t)
	var d := Kit.label(detail_text, Kit.body(500), 20, Kit.PARCH)
	d.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	col.add_child(d)
	if disabled:
		col.modulate = Color(1, 1, 1, 0.45)
