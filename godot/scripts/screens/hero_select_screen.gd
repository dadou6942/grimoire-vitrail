class_name HeroSelectScreen
extends Control
## Choix du porteur du grimoire (les déblocages par gardiens vaincus arriveront avec la méta, étape 3).

var game: Game


static func make(g: Game) -> HeroSelectScreen:
	var s := HeroSelectScreen.new()
	s.game = g
	return s


func _ready() -> void:
	var t := Kit.shadowed(Kit.label("Choisis ton porteur", Kit.display(600), 72, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER), 10)
	t.position = Vector2(0, 50)
	t.size = Vector2(1920, 100)
	add_child(t)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 50)
	row.position = Vector2(150, 190)
	row.size = Vector2(1620, 760)
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	add_child(row)
	for id in Db.heroes:
		row.add_child(_hero_card(id))
	var back := PlateButton.make("Retour", "ghost")
	back.position = Vector2(60, 990)
	back.pressed.connect(game.show_title)
	add_child(back)


func _hero_card(id: String) -> Control:
	var h: Dictionary = Db.heroes[id]
	var p := Kit.panel(Kit.GOLD_LO)
	p.custom_minimum_size = Vector2(500, 760)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 10)
	p.add_child(col)
	var art := TextureRect.new()
	art.texture = Kit.art("heroes", id)
	art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	art.custom_minimum_size = Vector2(300, 400)
	art.material = GlassFx.light_material(0.3)
	col.add_child(art)
	col.add_child(Kit.label(h.name, Kit.display(600), 48, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER))
	col.add_child(Kit.label("%s · %d PV" % [h.title, int(h.hp)], Kit.label_font(500), 24, Kit.PARCH_DIM, HORIZONTAL_ALIGNMENT_CENTER))
	var d := Kit.label(h.desc, Kit.body(500), 22, Kit.PARCH, HORIZONTAL_ALIGNMENT_CENTER)
	d.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	d.custom_minimum_size = Vector2(440, 100)
	col.add_child(d)
	var relic: String = h.relic
	var rl := Kit.label("Relique : %s" % Db.relics[relic].name, Kit.body_italic(), 20, Kit.GOLD, HORIZONTAL_ALIGNMENT_CENTER)
	rl.tooltip_text = Db.relics[relic].desc
	rl.mouse_filter = Control.MOUSE_FILTER_PASS
	col.add_child(rl)
	var b := PlateButton.make("Partir", "gold", 26)
	b.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	b.pressed.connect(game.start_run.bind(id))
	col.add_child(b)
	return p
