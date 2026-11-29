class_name TitleScreen
extends Control
## Accueil : rosace, titre, nouvelle ascension.

var game: Game


static func make(g: Game) -> TitleScreen:
	var s := TitleScreen.new()
	s.game = g
	return s


func _ready() -> void:
	var rose := TextureRect.new()
	rose.texture = Kit.art("misc", "title")
	rose.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	rose.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	rose.size = Vector2(460, 460)
	rose.position = Vector2(730, 90)
	rose.pivot_offset = rose.size / 2
	rose.material = GlassFx.light_material(0.4)
	add_child(rose)
	var spin := create_tween().set_loops()
	spin.tween_property(rose, "rotation", TAU, 240.0).from(0.0)
	var t := Kit.shadowed(Kit.label("Grimoire de Vitrail", Kit.display(600), 110, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER), 12)
	t.position = Vector2(0, 560)
	t.size = Vector2(1920, 140)
	add_child(t)
	var sub := Kit.label("Une ascension en trois actes, de verre et de plomb.", Kit.body_italic(), 30, Kit.PARCH_DIM, HORIZONTAL_ALIGNMENT_CENTER)
	sub.position = Vector2(0, 690)
	sub.size = Vector2(1920, 44)
	add_child(sub)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 18)
	col.position = Vector2(810, 780)
	col.size = Vector2(300, 200)
	add_child(col)
	var play := PlateButton.make("Nouvelle ascension", "gold", 28)
	play.custom_minimum_size = Vector2(300, 70)
	play.pressed.connect(game.show_heroes)
	col.add_child(play)
	var quit := PlateButton.make("Quitter", "ghost", 24)
	quit.custom_minimum_size = Vector2(300, 60)
	quit.pressed.connect(func(): get_tree().quit())
	col.add_child(quit)
	var ver := Kit.label("Version PC %s — moteur fidèle à la version web 1.9" % ProjectSettings.get_setting("application/config/version", ""), Kit.body(500), 18, Kit.PARCH_DIM.darkened(0.3), HORIZONTAL_ALIGNMENT_RIGHT)
	ver.position = Vector2(1220, 1040)
	ver.size = Vector2(680, 30)
	add_child(ver)
