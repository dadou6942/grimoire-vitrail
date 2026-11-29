class_name EnchantOverlay
extends ColorRect
## Choix d'une transformation (Économe, Vive, Tenace…) pour une carte. `picked` renvoie l'identifiant, ou "".

signal picked(ench: String)

var card: Dictionary = {}
var options: Array = []
var cancelable := true
var _done := false


static func make(card_value: Dictionary, options_value: Array, cancelable_value: bool) -> EnchantOverlay:
	var o := EnchantOverlay.new()
	o.card = card_value
	o.options = options_value
	o.cancelable = cancelable_value
	return o


func _ready() -> void:
	color = Color(0.01, 0.01, 0.02, 0.92)
	mouse_filter = Control.MOUSE_FILTER_STOP
	var row := HBoxContainer.new()
	row.position = Vector2(260, 200)
	row.size = Vector2(1400, 700)
	row.add_theme_constant_override("separation", 80)
	add_child(row)
	var holder := Control.new()
	holder.custom_minimum_size = Vector2(CardView.W * 1.5, CardView.H * 1.5)
	var v := CardView.make(card)
	v.scale = Vector2(1.5, 1.5)
	v.pivot_offset = Vector2.ZERO
	holder.add_child(v)
	row.add_child(holder)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 14)
	col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(col)
	col.add_child(Kit.label("Choisis une transformation", Kit.display(600), 46, Kit.GOLD_HI))
	for id in options:
		var en: Dictionary = Db.ench[id]
		var b := ChoiceButton.create(en.name, en.desc)
		b.pressed.connect(_finish.bind(id))
		col.add_child(b)
	if cancelable:
		var c := PlateButton.make("Annuler", "ghost")
		c.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
		c.pressed.connect(_finish.bind(""))
		col.add_child(c)


func _finish(id: String) -> void:
	if _done:
		return
	_done = true
	picked.emit(id)
	queue_free()
