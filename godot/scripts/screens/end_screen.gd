class_name EndScreen
extends Control
## Fin de l'ascension : victoire ou vitrail brisé, statistiques, nouvelle ascension.

var game: Game
var won := false


static func make(g: Game, won_value: bool) -> EndScreen:
	var s := EndScreen.new()
	s.game = g
	s.won = won_value
	return s


func _ready() -> void:
	var run := game.run
	var rose := TextureRect.new()
	rose.texture = Kit.art("misc", "win" if won else "lose")
	rose.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	rose.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	rose.position = Vector2(780, 80)
	rose.size = Vector2(360, 360)
	rose.material = GlassFx.light_material(0.5)
	add_child(rose)
	var t := Kit.shadowed(Kit.label("La rosace est sauve" if won else "Ton vitrail s’est brisé", Kit.display(600), 90, Kit.GOLD_HI if won else Kit.RUBY_HI, HORIZONTAL_ALIGNMENT_CENTER), 10)
	t.position = Vector2(0, 460)
	t.size = Vector2(1920, 120)
	add_child(t)
	var act := int(run.data.act)
	var txt := "Aldric s’effondre en mille éclats de lumière. Dans la nef, le jour revient, couleur de rubis et de saphir." if won else "Tu es tombé à l’acte %s, %s. Le grimoire se referme, mais il se souviendra." % [Kit.ROMAN[act], str(Db.act_pool(act).name).to_lower()]
	var p := Kit.label(txt, Kit.body_italic(), 30, Kit.PARCH, HORIZONTAL_ALIGNMENT_CENTER)
	p.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	p.position = Vector2(360, 590)
	p.size = Vector2(1200, 90)
	add_child(p)
	var stats := HBoxContainer.new()
	stats.alignment = BoxContainer.ALIGNMENT_CENTER
	stats.add_theme_constant_override("separation", 120)
	stats.position = Vector2(0, 710)
	stats.size = Vector2(1920, 100)
	add_child(stats)
	for pair in [[run.data.floor, "Étages"], [run.data.stats.kills, "Ennemis"], [run.data.stats.cards, "Cartes jouées"]]:
		var col := VBoxContainer.new()
		col.add_child(Kit.label(str(int(pair[0])), Kit.display(600), 60, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER))
		col.add_child(Kit.label(pair[1], Kit.label_font(500), 22, Kit.PARCH_DIM, HORIZONTAL_ALIGNMENT_CENTER))
		stats.add_child(col)
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 30)
	row.position = Vector2(0, 880)
	row.size = Vector2(1920, 80)
	add_child(row)
	var again := PlateButton.make("Nouvelle ascension", "gold", 26)
	again.pressed.connect(game.show_heroes)
	row.add_child(again)
	var home := PlateButton.make("Accueil", "ghost", 24)
	home.pressed.connect(game.show_title)
	row.add_child(home)
