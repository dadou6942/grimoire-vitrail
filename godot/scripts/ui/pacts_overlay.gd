class_name PactsOverlay
extends ColorRect
## Choix des pactes pour la prochaine ascension : chaque pacte rend la partie plus dure et donne plus d'expérience.

signal closed

var game: Game


static func make(g: Game) -> PactsOverlay:
	var o := PactsOverlay.new()
	o.game = g
	return o


func _ready() -> void:
	color = Color(0.01, 0.01, 0.02, 0.92)
	mouse_filter = Control.MOUSE_FILTER_STOP
	_render()


func _render() -> void:
	for ch in get_children():
		ch.queue_free()
	var col := VBoxContainer.new()
	col.position = Vector2(260, 60)
	col.size = Vector2(1400, 960)
	col.add_theme_constant_override("separation", 14)
	add_child(col)
	var chosen: Array = game.sel_pacts
	col.add_child(Kit.label("Les pactes", Kit.display(600), 60, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER))
	col.add_child(Kit.label("Plus d’expérience, au prix d’une ascension plus rude. Bonus actuel : +%d %%." % int(round(MetaState.pact_xp(chosen) * 100)), Kit.body_italic(), 24, Kit.PARCH_DIM, HORIZONTAL_ALIGNMENT_CENTER))
	var grid := GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 24)
	grid.add_theme_constant_override("v_separation", 14)
	col.add_child(grid)
	for id in Db.rules.pactOrder:
		var p: Dictionary = Db.pacts[id]
		var ok := game.meta.pact_available(id)
		var on := chosen.has(id)
		var detail := "%s (+%d %% exp.)" % [p.desc, int(round(float(p.xp) * 100))]
		if not ok:
			for a in Db.rules.achievements:
				if a.id == p.get("lock"):
					detail = "Succès « %s » requis : %s" % [a.name, a.desc]
		var b := ChoiceButton.create(("✓ " if on else "") + p.name, detail)
		b.variant = "gold" if on else ""
		b.custom_minimum_size = Vector2(688, 96)
		b.disabled = not ok
		b.pressed.connect(func():
			if on:
				game.sel_pacts.erase(id)
			else:
				game.sel_pacts.append(id)
			_render())
		grid.add_child(b)
	var close := PlateButton.make("Valider", "gold", 26)
	close.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	close.pressed.connect(func(): closed.emit(); queue_free())
	col.add_child(close)
