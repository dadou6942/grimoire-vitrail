class_name HomeScreen
extends Control
## Accueil à onglets, comme le jeu web : Collection · Héros · Jouer · Succès · Profil.
## En haut : niveau du porteur, expérience, points de compétence à dépenser.

const TABS := [["collection", "Collection"], ["heroes", "Héros"], ["play", "Jouer"], ["ach", "Succès"], ["profile", "Profil"]]

var game: Game
var tab := "play"
var _body: Control
var _abandon_armed := false


static func make(g: Game, tab_value: String) -> HomeScreen:
	var s := HomeScreen.new()
	s.game = g
	s.tab = tab_value
	return s


func _ready() -> void:
	render()


func meta() -> MetaState:
	return game.meta


func _hero() -> String:
	if tab == "play" and Storage.has_run():
		var r := Storage.load_run(meta())
		if r != null:
			return r.data.hero
	if not meta().hero_unlocked(game.sel_hero):
		game.sel_hero = "chevalier"
	return game.sel_hero


func render() -> void:
	for ch in get_children():
		ch.queue_free()
	_header()
	_body = Control.new()
	_body.position = Vector2(0, 100)
	_body.size = Vector2(1920, 840)
	add_child(_body)
	match tab:
		"play":
			_play()
		"heroes":
			_heroes()
		"collection":
			_collection()
		"ach":
			_achievements()
		_:
			_profile()
	_tabbar()


func _switch(t: String) -> void:
	tab = t
	_abandon_armed = false
	render()


# ------------------------------------------------------------------ en-tête et onglets
func _header() -> void:
	var hero := _hero()
	var lv := MetaState.level_of(int(meta().hero(hero).xp))
	var badge := _LevelBadge.new()
	badge.level = int(lv.level)
	badge.position = Vector2(40, 18)
	badge.size = Vector2(70, 70)
	badge.tooltip_text = "Niveau du porteur"
	add_child(badge)
	var name := Kit.label("%s · %s" % [Db.heroes[hero].name, ("%d / %d exp." % [lv.into, lv.next]) if int(lv.next) > 0 else "niveau maximum"], Kit.label_font(500), 24, Kit.PARCH)
	name.position = Vector2(130, 18)
	add_child(name)
	var bar := _XpBar.new()
	bar.ratio = float(lv.into) / maxf(1.0, float(lv.next)) if int(lv.next) > 0 else 1.0
	bar.position = Vector2(130, 56)
	bar.size = Vector2(420, 14)
	add_child(bar)
	var pts := meta().points(hero)
	if pts > 0:
		var chip := PlateButton.make("%d point%s à dépenser" % [pts, "s" if pts > 1 else ""], "blue", 20)
		chip.position = Vector2(580, 22)
		chip.custom_minimum_size = Vector2(260, 50)
		chip.pressed.connect(func(): game.sel_hero = hero; _switch("heroes"))
		add_child(chip)
	var quit := PlateButton.make("Quitter", "ghost", 20)
	quit.position = Vector2(1720, 24)
	quit.custom_minimum_size = Vector2(160, 50)
	quit.pressed.connect(func(): game._notification(NOTIFICATION_WM_CLOSE_REQUEST))
	add_child(quit)


func _tabbar() -> void:
	var bar := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.03, 0.025, 0.04, 0.95)
	sb.border_color = Kit.GOLD_LO
	sb.border_width_top = 2
	bar.add_theme_stylebox_override("panel", sb)
	bar.position = Vector2(0, 960)
	bar.size = Vector2(1920, 120)
	add_child(bar)
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 26)
	bar.add_child(row)
	for t in TABS:
		var on: bool = t[0] == tab
		var label: String = t[1]
		if t[0] == "heroes" and _any_points():
			label += " •"
		var b := PlateButton.make(label, "gold" if on else ("blue" if t[0] == "play" else ""), 26 if t[0] == "play" else 22)
		b.custom_minimum_size = Vector2(280 if t[0] == "play" else 220, 70 if t[0] == "play" else 58)
		b.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		b.pressed.connect(_switch.bind(t[0]))
		row.add_child(b)


func _any_points() -> bool:
	for h in Db.heroes:
		if meta().hero_unlocked(h) and meta().points(h) > 0:
			return true
	return false


# ------------------------------------------------------------------ Jouer
func _play() -> void:
	var saved := Storage.load_run(meta()) if Storage.has_run() else null
	var hero: String = saved.data.hero if saved != null else _hero()
	var portrait := _portrait(hero, Vector2(790, 110), Vector2(340, 450))
	_body.add_child(portrait)
	if saved != null:
		var d: Dictionary = saved.data
		var card := Kit.panel(Kit.GOLD)
		card.position = Vector2(1240, 150)
		card.custom_minimum_size = Vector2(520, 300)
		var col := VBoxContainer.new()
		col.add_theme_constant_override("separation", 8)
		card.add_child(col)
		col.add_child(Kit.label("Ascension en cours", Kit.label_font(500), 22, Kit.PARCH_DIM))
		col.add_child(Kit.label("Acte %s · %s" % [Kit.ROMAN[int(d.act)], Db.act_pool(d.act).name], Kit.display(600), 40, Kit.GOLD_HI))
		var boss := int(d.step) >= Db.floors()
		col.add_child(Kit.label("Le gardien" if boss else "Étage %d sur %d" % [int(d.step) + 1, Db.floors()], Kit.body(500), 24, Kit.PARCH))
		col.add_child(Kit.label("%d / %d PV · %d or · %d cartes" % [int(d.hp), int(d.maxHp), int(d.gold), d.deck.size()], Kit.body(500), 24, Kit.PARCH))
		col.add_child(Kit.label("Palier %d · Pactes : %s · Reliques : %d" % [int(d.palier), str(d.pacts.size()) if not d.pacts.is_empty() else "aucun", d.relics.size()], Kit.body_italic(), 22, Kit.PARCH_DIM))
		_body.add_child(card)
		_title(Db.heroes[hero].name, 575)
		var go := PlateButton.make("Continuer", "gold", 30)
		go.custom_minimum_size = Vector2(320, 76)
		go.position = Vector2(800, 670)
		go.pressed.connect(game.continue_run)
		_body.add_child(go)
		var ab := PlateButton.make("Cliquer encore : la partie sera perdue" if _abandon_armed else "Abandonner et recommencer", "ghost", 20)
		ab.custom_minimum_size = Vector2(440, 52)
		ab.position = Vector2(740, 770)
		ab.pressed.connect(_abandon)
		_body.add_child(ab)
		return
	var t := Kit.shadowed(Kit.label("Grimoire de Vitrail", Kit.display(600), 84, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER), 10)
	t.position = Vector2(0, -10)
	t.size = Vector2(1920, 110)
	_body.add_child(t)
	portrait.gui_input.connect(func(ev): if ev is InputEventMouseButton and ev.pressed: _switch("heroes"))
	portrait.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	_title(Db.heroes[hero].name, 575)
	var sub := Kit.label(Db.heroes[hero].title, Kit.body_italic(), 26, Kit.PARCH_DIM, HORIZONTAL_ALIGNMENT_CENTER)
	sub.position = Vector2(0, 640)
	sub.size = Vector2(1920, 34)
	_body.add_child(sub)
	var chips := HBoxContainer.new()
	chips.alignment = BoxContainer.ALIGNMENT_CENTER
	chips.add_theme_constant_override("separation", 20)
	chips.position = Vector2(0, 150)
	chips.size = Vector2(700, 60)
	var pal := PlateButton.make("Palier %d" % _palier(hero), "", 22)
	pal.pressed.connect(_switch.bind("heroes"))
	var pacts := PlateButton.make(_pacts_text(), "", 22)
	pacts.pressed.connect(_open_pacts)
	var side := VBoxContainer.new()
	side.add_theme_constant_override("separation", 20)
	side.position = Vector2(1260, 260)
	side.add_child(pal)
	side.add_child(pacts)
	_body.add_child(side)
	var start := PlateButton.make("Nouvelle ascension", "gold", 30)
	start.custom_minimum_size = Vector2(380, 76)
	start.position = Vector2(770, 700)
	start.pressed.connect(func(): game.sel_palier = _palier(hero); game.start_run(hero))
	_body.add_child(start)
	var foot := Kit.label(("Victoires : %d" % int(meta().data.wins)) if int(meta().data.wins) > 0 else "La rosace attend ton retour.", Kit.body_italic(), 22, Kit.PARCH_DIM, HORIZONTAL_ALIGNMENT_CENTER)
	foot.position = Vector2(0, 800)
	foot.size = Vector2(1920, 30)
	_body.add_child(foot)


func _abandon() -> void:
	if not _abandon_armed:
		_abandon_armed = true
		render()
		return
	game.abandon_run()
	_abandon_armed = false
	render()


func _palier(hero: String) -> int:
	var mp := meta().max_palier(hero)
	if game.sel_palier < 0 or game.sel_palier > mp:
		game.sel_palier = mp
	return game.sel_palier


func _pacts_text() -> String:
	var ok: Array = game.sel_pacts.filter(func(id): return meta().pact_available(id))
	if ok.is_empty():
		return "Pactes : aucun"
	return "Pactes : %d · +%d %% exp." % [ok.size(), int(round(MetaState.pact_xp(ok) * 100))]


func _open_pacts() -> void:
	var o := PactsOverlay.make(game)
	o.closed.connect(render)
	game.open_overlay(o)


func _title(text: String, y: float) -> void:
	var l := Kit.shadowed(Kit.label(text, Kit.display(600), 56, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER), 8)
	l.position = Vector2(0, y)
	l.size = Vector2(1920, 70)
	_body.add_child(l)


func _portrait(hero: String, pos: Vector2, sz: Vector2) -> TextureRect:
	var art := TextureRect.new()
	art.texture = Kit.art("heroes", hero)
	art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	art.position = pos
	art.size = sz
	art.material = GlassFx.light_material(0.35)
	return art


# ------------------------------------------------------------------ Héros
func _heroes() -> void:
	var hero := game.sel_hero
	var row := HBoxContainer.new()
	row.position = Vector2(60, 10)
	row.add_theme_constant_override("separation", 18)
	_body.add_child(row)
	for id in Db.heroes:
		var open := meta().hero_unlocked(id)
		var b := VBoxContainer.new()
		var pic := TextureButton.new()
		pic.texture_normal = Kit.art("heroes", id)
		pic.ignore_texture_size = true
		pic.stretch_mode = TextureButton.STRETCH_KEEP_ASPECT_CENTERED
		pic.custom_minimum_size = Vector2(170, 230)
		pic.modulate = Color.WHITE if id == hero else (Color(0.6, 0.6, 0.65) if open else Color(0.15, 0.15, 0.18))
		pic.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		pic.pressed.connect(func(): game.sel_hero = id; game.sel_palier = -1; render())
		b.add_child(pic)
		var nm := str(Db.heroes[id].name).trim_prefix("Le ").trim_prefix("La ")
		if open and meta().points(id) > 0:
			nm += " •"
		b.add_child(Kit.label(nm, Kit.label_font(600), 24, Kit.GOLD_HI if id == hero else Kit.PARCH, HORIZONTAL_ALIGNMENT_CENTER))
		if not open:
			b.add_child(Kit.label(_lock_text(id), Kit.body_italic(), 18, Kit.RUBY_HI, HORIZONTAL_ALIGNMENT_CENTER))
		row.add_child(b)
	var h: Dictionary = Db.heroes[hero]
	var info := VBoxContainer.new()
	info.position = Vector2(60, 330)
	info.size = Vector2(610, 500)
	info.add_theme_constant_override("separation", 10)
	_body.add_child(info)
	info.add_child(Kit.label(h.name, Kit.display(600), 50, Kit.GOLD_HI))
	info.add_child(Kit.label(h.title, Kit.body_italic(), 24, Kit.PARCH_DIM))
	var desc := Kit.label(h.desc, Kit.body(500), 23, Kit.PARCH)
	desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	desc.custom_minimum_size = Vector2(610, 10)
	info.add_child(desc)
	if not meta().hero_unlocked(hero):
		info.add_child(Kit.label(_lock_text(hero) + " pour l’éveiller.", Kit.label_font(500), 24, Kit.RUBY_HI))
		return
	var wins := int(meta().data.winsBy.get(hero, 0))
	info.add_child(Kit.label("%d PV · Relique : %s%s" % [int(h.hp), Db.relics[h.relic].name, (" · Victoires : %d" % wins) if wins > 0 else ""], Kit.label_font(500), 22, Kit.PARCH))
	var mp := meta().max_palier(hero)
	var p := _palier(hero)
	var pal_row := HBoxContainer.new()
	pal_row.add_theme_constant_override("separation", 14)
	var minus := PlateButton.make("−", "", 28)
	minus.custom_minimum_size = Vector2(70, 56)
	minus.disabled = p <= 0
	minus.pressed.connect(func(): game.sel_palier = maxi(0, p - 1); render())
	pal_row.add_child(minus)
	var ptxt := VBoxContainer.new()
	ptxt.custom_minimum_size = Vector2(440, 10)
	ptxt.add_child(Kit.label("Palier %d" % p, Kit.label_font(600), 26, Kit.GOLD_HI))
	var pdesc := Kit.label(Db.rules.paliers[p] + ("\nGagne une partie pour débloquer le palier 1." if mp == 0 else ("\nLes paliers s’additionnent." if p > 0 else "")), Kit.body(500), 20, Kit.PARCH)
	pdesc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	ptxt.add_child(pdesc)
	pal_row.add_child(ptxt)
	var plus := PlateButton.make("+", "", 28)
	plus.custom_minimum_size = Vector2(70, 56)
	plus.disabled = p >= mp
	plus.pressed.connect(func(): game.sel_palier = mini(mp, p + 1); render())
	pal_row.add_child(plus)
	info.add_child(pal_row)
	var actions := HBoxContainer.new()
	actions.add_theme_constant_override("separation", 16)
	var pacts := PlateButton.make(_pacts_text(), "", 20)
	pacts.pressed.connect(_open_pacts)
	actions.add_child(pacts)
	var play := PlateButton.make("Jouer", "gold", 24)
	play.pressed.connect(_switch.bind("play"))
	actions.add_child(play)
	info.add_child(actions)
	_tree(hero)


func _lock_text(id: String) -> String:
	var need := int(Db.heroes[id].get("unlock", 0))
	var g := int(meta().data.guardians)
	return "Bats %d gardien%s (%d/%d)" % [need, "s" if need > 1 else "", mini(g, need), need]


## Arbre de compétences : 3 branches de 4 nœuds, appris dans l'ordre.
func _tree(hero: String) -> void:
	var pts := meta().points(hero)
	var head := Kit.label("Compétences — %d point%s à dépenser" % [pts, "s" if pts > 1 else ""], Kit.label_font(600), 28, Kit.GOLD)
	head.position = Vector2(720, 10)
	_body.add_child(head)
	var cols := HBoxContainer.new()
	cols.position = Vector2(720, 60)
	cols.add_theme_constant_override("separation", 22)
	_body.add_child(cols)
	var alloc: Array = meta().hero(hero).alloc
	for br in Db.trees[hero]:
		var col := VBoxContainer.new()
		col.add_theme_constant_override("separation", 12)
		col.add_child(Kit.label(br.name, Kit.display(600), 34, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER))
		for id in br.nodes:
			var n: Dictionary = Db.skills[id]
			var learned := alloc.has(id)
			var b := ChoiceButton.create(("✓ " if learned else "") + n.name, n.desc)
			b.variant = "gold" if learned else ""
			b.custom_minimum_size = Vector2(360, 140)
			b.disabled = not learned and not meta().can_learn(hero, id)
			if not learned:
				b.pressed.connect(func():
					if meta().learn(hero, id):
						Storage.save_meta(meta())
						game.toast("%s apprise" % n.name)
						render())
			col.add_child(b)
		cols.add_child(col)
	if not alloc.is_empty():
		var reset := PlateButton.make("Réinitialiser l’arbre", "ghost", 20)
		reset.position = Vector2(720, 740)
		reset.pressed.connect(func(): meta().reset_tree(hero); Storage.save_meta(meta()); render())
		_body.add_child(reset)
	var hint := Kit.label("Les compétences valent pour les prochaines ascensions. On gagne de l’expérience à chaque partie, même perdue.", Kit.body_italic(), 20, Kit.PARCH_DIM)
	hint.position = Vector2(1000, 750)
	hint.size = Vector2(880, 60)
	hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_body.add_child(hint)


# ------------------------------------------------------------------ Collection
func _collection() -> void:
	var col := meta().collection()
	var head := Kit.label("Collection — %d / %d (%d %%)" % [col.found, col.total, col.pct], Kit.display(600), 44, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER)
	head.size = Vector2(1920, 60)
	_body.add_child(head)
	var scroll := ScrollContainer.new()
	scroll.position = Vector2(80, 70)
	scroll.size = Vector2(1760, 770)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_body.add_child(scroll)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 14)
	v.custom_minimum_size = Vector2(1740, 10)
	scroll.add_child(v)
	var seen: Dictionary = meta().data.seen
	var sections := [["Cartes", "c", "cards", Vector2(150, 104)], ["Reliques", "r", "relics", Vector2(72, 72)], ["Ennemis", "e", "enemies", Vector2(96, 120)], ["Fioles", "p", "potions", Vector2(64, 64)]]
	for sec in sections:
		var ids: Array = col.lists[sec[1]]
		var n := ids.filter(func(id): return seen[sec[1]].has(id)).size()
		v.add_child(Kit.label("%s — %d / %d" % [sec[0], n, ids.size()], Kit.label_font(600), 28, Kit.GOLD))
		var flow := HFlowContainer.new()
		flow.add_theme_constant_override("h_separation", 10)
		flow.add_theme_constant_override("v_separation", 10)
		for id in ids:
			var known: bool = seen[sec[1]].has(id)
			var tr := TextureRect.new()
			tr.texture = Kit.art(sec[2], id)
			tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			tr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
			tr.custom_minimum_size = sec[3]
			tr.modulate = Color.WHITE if known else Color(0.06, 0.06, 0.08)
			tr.tooltip_text = _describe(sec[1], id) if known else "Pas encore rencontré."
			flow.add_child(tr)
		v.add_child(flow)


func _describe(kind: String, id: String) -> String:
	match kind:
		"c":
			var card := {"id": id, "up": false}
			return "%s\n%s" % [Db.cards[id].name, Kit.card_text(card).replace("[b]", "").replace("[/b]", "").replace("[color=#f5dc96]", "").replace("[/color]", "")]
		"r":
			return "%s\n%s" % [Db.relics[id].name, Db.relics[id].desc]
		"e":
			var e: Dictionary = Db.enemies[id]
			return "%s\n%d PV · Acte %s%s" % [e.name, int(e.hp[0]), Kit.ROMAN[int(e.act)], " · Gardien" if e.get("boss", false) else (" · Élite" if e.get("elite", false) else "")]
		"p":
			return "%s\n%s" % [Db.potions[id].name, Db.potions[id].desc]
	return id


# ------------------------------------------------------------------ Succès
func _achievements() -> void:
	var list: Array = Db.rules.achievements
	var got := list.filter(func(a): return meta().has_ach(a.id)).size()
	var head := Kit.label("Succès — %d / %d" % [got, list.size()], Kit.display(600), 44, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER)
	head.size = Vector2(1920, 60)
	_body.add_child(head)
	var scroll := ScrollContainer.new()
	scroll.position = Vector2(120, 70)
	scroll.size = Vector2(1680, 770)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_body.add_child(scroll)
	var grid := GridContainer.new()
	grid.columns = 3
	grid.add_theme_constant_override("h_separation", 18)
	grid.add_theme_constant_override("v_separation", 14)
	scroll.add_child(grid)
	for a in list:
		var ok := meta().has_ach(a.id)
		var p := Kit.panel(Kit.GOLD if ok else Color(0.3, 0.27, 0.25))
		p.custom_minimum_size = Vector2(540, 120)
		var c := VBoxContainer.new()
		p.add_child(c)
		c.add_child(Kit.label(("✓ " if ok else "") + a.name, Kit.label_font(600), 26, Kit.GOLD_HI if ok else Kit.PARCH_DIM))
		var d := Kit.label(a.desc, Kit.body(500), 20, Kit.PARCH if ok else Kit.PARCH_DIM)
		d.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		c.add_child(d)
		var u := MetaState.unlock_text(a.get("unlock"))
		if u != "":
			c.add_child(Kit.label(u, Kit.body_italic(), 18, Kit.GOLD if ok else Kit.PARCH_DIM.darkened(0.2)))
		grid.add_child(p)


# ------------------------------------------------------------------ Profil
func _profile() -> void:
	var s := meta().stats()
	var head := Kit.label("Profil", Kit.display(600), 44, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER)
	head.size = Vector2(1920, 60)
	_body.add_child(head)
	var grid := GridContainer.new()
	grid.columns = 3
	grid.position = Vector2(100, 80)
	grid.add_theme_constant_override("h_separation", 50)
	grid.add_theme_constant_override("v_separation", 10)
	_body.add_child(grid)
	var minutes := int(s.time) / 60
	var items := [
		["Ascensions", s.runs], ["Victoires", s.wins], ["Meilleure série", s.bestStreak],
		["Ennemis vaincus", s.kills], ["Élites", s.elites], ["Gardiens", s.guardians],
		["Fioles bues", s.potions], ["Cartes transformées", s.ench], ["Temps de jeu", "%d h %02d" % [minutes / 60, minutes % 60]],
	]
	for it in items:
		var box := VBoxContainer.new()
		box.custom_minimum_size = Vector2(220, 10)
		box.add_child(Kit.label(str(it[1]), Kit.display(600), 40, Kit.GOLD_HI))
		box.add_child(Kit.label(it[0], Kit.label_font(500), 20, Kit.PARCH_DIM))
		grid.add_child(box)
	var hist := VBoxContainer.new()
	hist.position = Vector2(100, 430)
	hist.add_theme_constant_override("separation", 4)
	_body.add_child(hist)
	hist.add_child(Kit.label("Dernières ascensions", Kit.label_font(600), 26, Kit.GOLD))
	for r in (s.history as Array).slice(0, 8):
		var txt := "%s %s — acte %s, étage %d, palier %d, +%d exp." % ["✓" if r.won else "✗", Db.heroes.get(r.hero, {"name": r.hero}).name, Kit.ROMAN[clampi(int(r.act), 1, 3)], int(r.floor), int(r.palier), int(r.xp)]
		hist.add_child(Kit.label(txt, Kit.body(500), 21, Kit.PARCH if r.won else Kit.PARCH_DIM))
	if (s.history as Array).is_empty():
		hist.add_child(Kit.label("Aucune pour l’instant.", Kit.body_italic(), 21, Kit.PARCH_DIM))
	# code de transfert (compatible avec le jeu web)
	var tr := VBoxContainer.new()
	tr.position = Vector2(1040, 80)
	tr.size = Vector2(780, 600)
	tr.add_theme_constant_override("separation", 12)
	_body.add_child(tr)
	tr.add_child(Kit.label("Code de transfert", Kit.label_font(600), 30, Kit.GOLD))
	var expl := Kit.label("Le même code que la version web : copie-le ici et colle-le dans le navigateur, ou l’inverse, pour retrouver héros, paliers, succès et partie en cours.", Kit.body(500), 21, Kit.PARCH)
	expl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	expl.custom_minimum_size = Vector2(780, 10)
	tr.add_child(expl)
	var copy := PlateButton.make("Copier mon code", "", 22)
	copy.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	copy.pressed.connect(func():
		DisplayServer.clipboard_set(Storage.export_code(meta()))
		game.toast("Code copié dans le presse-papiers."))
	tr.add_child(copy)
	var input := LineEdit.new()
	input.placeholder_text = "Colle ici un code GV2-…"
	input.custom_minimum_size = Vector2(780, 52)
	input.add_theme_font_override("font", Kit.body(500))
	input.add_theme_font_size_override("font_size", 20)
	tr.add_child(input)
	var imp := PlateButton.make("Importer ce code", "blue", 22)
	imp.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	imp.pressed.connect(func():
		var err := Storage.import_code(input.text, meta())
		if err == "":
			game.toast("Progression importée.")
			render()
		else:
			game.toast(err))
	tr.add_child(imp)
	var where := Kit.label("Sauvegardes : %s" % ProjectSettings.globalize_path("user://"), Kit.body_italic(), 17, Kit.PARCH_DIM)
	where.autowrap_mode = TextServer.AUTOWRAP_ARBITRARY
	where.custom_minimum_size = Vector2(780, 10)
	tr.add_child(where)
	var ver := Kit.label("Version PC %s" % ProjectSettings.get_setting("application/config/version", ""), Kit.body(500), 18, Kit.PARCH_DIM)
	tr.add_child(ver)


class _LevelBadge:
	extends Control
	var level := 0

	func _draw() -> void:
		var c := size / 2
		var hex := PackedVector2Array()
		for i in 6:
			var a := -PI / 2 + TAU * i / 6.0
			hex.append(c + Vector2(cos(a), sin(a)) * size.x * 0.5)
		draw_colored_polygon(hex, Kit.GOLD)
		var inner := PackedVector2Array()
		for p in hex:
			inner.append(c + (p - c) * 0.86)
		draw_colored_polygon(inner, Color("#143a92"))
		var f := Kit.display(600)
		var s := str(level)
		var w := f.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, 34).x
		draw_string(f, c + Vector2(-w / 2, 12), s, HORIZONTAL_ALIGNMENT_LEFT, -1, 34, Color.WHITE)


class _XpBar:
	extends Control
	var ratio := 0.0

	func _draw() -> void:
		draw_rect(Rect2(Vector2.ZERO, size), Color(0, 0, 0, 0.6))
		draw_rect(Rect2(Vector2.ZERO, Vector2(size.x * ratio, size.y)), Kit.GOLD)
		draw_rect(Rect2(Vector2.ZERO, size), Kit.GOLD_LO, false, 1.5)
