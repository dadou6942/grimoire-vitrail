class_name EndScreen
extends Control
## Fin de l'ascension : victoire ou vitrail brisé, statistiques, expérience gagnée, déblocages.

var game: Game
var won := false
var res: Dictionary = {}


static func make(g: Game, won_value: bool, result: Dictionary) -> EndScreen:
	var s := EndScreen.new()
	s.game = g
	s.won = won_value
	s.res = result
	return s


func _ready() -> void:
	var run := game.run
	var rose := TextureRect.new()
	rose.texture = Kit.art("misc", "win" if won else "lose")
	rose.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	rose.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	rose.position = Vector2(810, 40)
	rose.size = Vector2(300, 300)
	rose.material = GlassFx.light_material(0.5)
	add_child(rose)
	var t := Kit.shadowed(Kit.label("La rosace est sauve" if won else "Ton vitrail s’est brisé", Kit.display(600), 86, Kit.GOLD_HI if won else Kit.RUBY_HI, HORIZONTAL_ALIGNMENT_CENTER), 10)
	t.position = Vector2(0, 350)
	t.size = Vector2(1920, 110)
	add_child(t)
	var act := int(run.data.act)
	var txt := "Aldric s’effondre en mille éclats de lumière. Dans la nef, le jour revient, couleur de rubis et de saphir." if won else "Tu es tombé à l’acte %s, %s. Le grimoire se referme, mais il se souviendra." % [Kit.ROMAN[act], str(Db.act_pool(act).name).to_lower()]
	var p := Kit.label(txt, Kit.body_italic(), 28, Kit.PARCH, HORIZONTAL_ALIGNMENT_CENTER)
	p.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	p.position = Vector2(360, 460)
	p.size = Vector2(1200, 80)
	add_child(p)
	var stats := HBoxContainer.new()
	stats.alignment = BoxContainer.ALIGNMENT_CENTER
	stats.add_theme_constant_override("separation", 120)
	stats.position = Vector2(0, 560)
	stats.size = Vector2(1920, 100)
	add_child(stats)
	for pair in [[run.data.floor, "Étages"], [run.data.stats.kills, "Ennemis"], [run.data.stats.cards, "Cartes jouées"]]:
		var col := VBoxContainer.new()
		col.add_child(Kit.label(str(int(pair[0])), Kit.display(600), 56, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER))
		col.add_child(Kit.label(pair[1], Kit.label_font(500), 22, Kit.PARCH_DIM, HORIZONTAL_ALIGNMENT_CENTER))
		stats.add_child(col)
	# expérience et déblocages
	var hero: String = run.data.hero
	var info := VBoxContainer.new()
	info.position = Vector2(460, 680)
	info.size = Vector2(1000, 200)
	info.add_theme_constant_override("separation", 6)
	add_child(info)
	var bonus := ""
	if not run.data.pacts.is_empty():
		bonus = " (pactes : +%d %%)" % int(round(MetaState.pact_xp(run.data.pacts) * 100))
	info.add_child(Kit.label("+%d expérience pour %s%s" % [int(res.get("xp", 0)), str(Db.heroes[hero].name).to_lower(), bonus], Kit.label_font(600), 26, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER))
	var gained := int(res.get("after", 0)) - int(res.get("before", 0))
	var lv := MetaState.level_of(int(game.meta.hero(hero).xp))
	info.add_child(Kit.label("Niveau %d%s" % [int(lv.level), (" — %d point%s de compétence à dépenser" % [gained, "s" if gained > 1 else ""]) if gained > 0 else ""], Kit.body(500), 24, Kit.PARCH, HORIZONTAL_ALIGNMENT_CENTER))
	var np := int(res.get("palier", -1))
	if np > 0:
		info.add_child(Kit.label("Palier %d débloqué pour %s : %s" % [np, str(Db.heroes[hero].name).to_lower(), Db.rules.paliers[np]], Kit.body_italic(), 22, Color("#9fe08a"), HORIZONTAL_ALIGNMENT_CENTER))
	for h in res.get("unlocks", []):
		info.add_child(Kit.label("%s s’est éveillé%s !" % [Db.heroes[h].name, "e" if h == "sorciere" else ""], Kit.body_italic(), 22, Color("#9fe08a"), HORIZONTAL_ALIGNMENT_CENTER))
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 30)
	row.position = Vector2(0, 950)
	row.size = Vector2(1920, 80)
	add_child(row)
	var again := PlateButton.make("Nouvelle ascension", "gold", 26)
	again.pressed.connect(game.show_home.bind("play"))
	row.add_child(again)
	if game.meta.points(hero) > 0:
		var sk := PlateButton.make("Dépenser mes points", "blue", 24)
		sk.pressed.connect(func(): game.sel_hero = hero; game.show_home("heroes"))
		row.add_child(sk)
	game.run = null
