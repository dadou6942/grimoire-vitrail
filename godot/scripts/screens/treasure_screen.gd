class_name TreasureScreen
extends Control
## Le Trésor : deux reliques, une seule à emporter.

var game: Game
var pool: Array


static func make(g: Game, pool_value: Array) -> TreasureScreen:
	var s := TreasureScreen.new()
	s.game = g
	s.pool = pool_value
	return s


func _ready() -> void:
	game.save_resume({"screen": "treasure", "pool": pool})
	add_child(TopBar.make(game, "Le Trésor"))
	var t := Kit.shadowed(Kit.label("Le Trésor", Kit.display(600), 72, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER), 8)
	t.position = Vector2(0, 120)
	t.size = Vector2(1920, 96)
	add_child(t)
	var sub := Kit.label("Deux reliques dorment sous la poussière. Tu ne pourras en emporter qu’une." if not pool.is_empty() else "Le reliquaire est vide… mais quelques pièces traînent : +60 or.", Kit.body_italic(), 28, Kit.PARCH_DIM, HORIZONTAL_ALIGNMENT_CENTER)
	sub.position = Vector2(0, 220)
	sub.size = Vector2(1920, 40)
	add_child(sub)
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 80)
	row.position = Vector2(0, 340)
	row.size = Vector2(1920, 400)
	add_child(row)
	for id in pool:
		var b := VBoxContainer.new()
		b.add_theme_constant_override("separation", 12)
		var art := TextureButton.new()
		art.texture_normal = Kit.art("relics", id)
		art.ignore_texture_size = true
		art.stretch_mode = TextureButton.STRETCH_KEEP_ASPECT_CENTERED
		art.custom_minimum_size = Vector2(200, 200)
		art.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		art.pressed.connect(_take.bind(id))
		b.add_child(art)
		b.add_child(Kit.label(Db.relics[id].name, Kit.display(600), 40, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER))
		var d := Kit.label(Db.relics[id].desc, Kit.body(500), 24, Kit.PARCH, HORIZONTAL_ALIGNMENT_CENTER)
		d.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		d.custom_minimum_size = Vector2(440, 60)
		b.add_child(d)
		var take := PlateButton.make("Emporter", "gold")
		take.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
		take.pressed.connect(_take.bind(id))
		b.add_child(take)
		row.add_child(b)
	var skip := PlateButton.make("Partir les mains vides" if not pool.is_empty() else "Continuer", "ghost")
	skip.position = Vector2(810, 960)
	skip.pressed.connect(game.complete_node)
	add_child(skip)


func _take(id: String) -> void:
	game.run.gain_relic(id)
	game.toast(Db.relics[id].name + " acquise")
	game.complete_node()
