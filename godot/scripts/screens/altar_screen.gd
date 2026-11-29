class_name AltarScreen
extends Control
## L'Autel : se recueillir (soin), graver une rune (amélioration) ou bénir une carte.

var game: Game


static func make(g: Game) -> AltarScreen:
	var s := AltarScreen.new()
	s.game = g
	return s


func _ready() -> void:
	game.save_resume({"screen": "altar"})
	add_child(TopBar.make(game, "L’Autel"))
	var art := TextureRect.new()
	art.texture = Kit.art("events", "altar")
	art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	art.position = Vector2(120, 200)
	art.size = Vector2(760, 380)
	art.material = GlassFx.light_material(0.45)
	add_child(art)
	var t := Kit.shadowed(Kit.label("L’Autel", Kit.display(600), 72, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER), 8)
	t.position = Vector2(120, 600)
	t.size = Vector2(760, 90)
	add_child(t)
	var sub := Kit.label("Les cierges brûlent sans fondre. Une seule grâce t’est accordée.", Kit.body_italic(), 26, Kit.PARCH_DIM, HORIZONTAL_ALIGNMENT_CENTER)
	sub.position = Vector2(120, 690)
	sub.size = Vector2(760, 40)
	add_child(sub)
	var col := VBoxContainer.new()
	col.position = Vector2(1000, 260)
	col.size = Vector2(760, 500)
	col.add_theme_constant_override("separation", 24)
	add_child(col)
	var heal := game.run.altar_heal()
	var rest := ChoiceButton.create("Se recueillir", ("Soigne %d PV." % heal) if heal > 0 else "Ici, nul repos ne t’est accordé.")
	rest.custom_minimum_size = Vector2(760, 100)
	rest.disabled = heal <= 0
	rest.pressed.connect(func():
		game.run.heal(heal)
		game.toast("+%d PV" % heal)
		game.complete_node())
	col.add_child(rest)
	var forge := ChoiceButton.create("Graver une rune", "Améliore une carte de ton grimoire.")
	forge.custom_minimum_size = Vector2(760, 100)
	forge.pressed.connect(_forge)
	col.add_child(forge)
	var bless := ChoiceButton.create("Bénir une carte", "Choisis une bénédiction : Économe, Vive, Tenace, Ardente ou Sainte.")
	bless.custom_minimum_size = Vector2(760, 100)
	bless.pressed.connect(_bless)
	col.add_child(bless)


func _forge() -> void:
	var c := await game.pick_from_deck("Améliorer une carte", func(x): return not x.up and Db.card_def(x).type != "curse", true)
	if c.is_empty():
		return
	game.run.upgrade_card(c.uid)
	game.toast("%s améliorée" % Db.cards[c.id].name)
	game.complete_node()


func _bless() -> void:
	if await game.pick_enchant("bless", true):
		game.complete_node()
