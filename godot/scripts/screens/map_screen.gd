class_name MapScreen
extends Control
## Carrefour : la piste de l'acte (5 étages + gardien) et les portes à franchir.

const NODE_NAME := {"combat": "Combat", "elite": "Élite", "merchant": "Marchand", "altar": "Autel", "event": "Mystère", "boss": "Gardien", "treasure": "Trésor"}

var game: Game
var _detail: PanelContainer
var _doors: Array = []
var _selected := -1


static func make(g: Game) -> MapScreen:
	var s := MapScreen.new()
	s.game = g
	return s


func _ready() -> void:
	var run := game.run
	var boss: bool = int(run.data.step) >= Db.floors()
	var top := TopBar.make(game, "Acte %s · %s" % [Kit.ROMAN[int(run.data.act)], "Gardien" if boss else "Étage %d" % (int(run.data.step) + 1)])
	top.potion_clicked.connect(_on_potion.bind(top))
	add_child(top)
	var head := Kit.label("Acte %s · %s" % [Kit.ROMAN[int(run.data.act)], "Le gardien" if boss else "Étage %d sur %d" % [int(run.data.step) + 1, Db.floors()]], Kit.label_font(500), 26, Kit.PARCH_DIM, HORIZONTAL_ALIGNMENT_CENTER)
	head.position = Vector2(0, 92)
	head.size = Vector2(1920, 34)
	add_child(head)
	var name := Kit.shadowed(Kit.label(Db.act_pool(run.data.act).name, Kit.display(600), 64, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER), 8)
	name.position = Vector2(0, 122)
	name.size = Vector2(1920, 84)
	add_child(name)
	var track := _Track.new()
	track.run = run
	track.position = Vector2(560, 214)
	track.size = Vector2(800, 70)
	add_child(track)
	var hint := Kit.label("Le gardien t’attend derrière la dernière porte." if boss else "Choisis la porte à franchir.", Kit.body_italic(), 24, Kit.PARCH_DIM, HORIZONTAL_ALIGNMENT_CENTER)
	hint.position = Vector2(0, 290)
	hint.size = Vector2(1920, 34)
	add_child(hint)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 60)
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.position = Vector2(0, 340)
	row.size = Vector2(1920, 470)
	add_child(row)
	for i in run.data.doors.size():
		var d: Dictionary = run.data.doors[i]
		var door := _Door.make(d, door_info(d))
		door.gui_input.connect(_on_door_input.bind(i))
		row.add_child(door)
		_doors.append(door)
	_detail = Kit.panel(Kit.GOLD)
	_detail.position = Vector2(360, 840)
	_detail.custom_minimum_size = Vector2(1200, 170)
	_detail.size = Vector2(1200, 170)
	_detail.visible = false
	add_child(_detail)
	if run.data.doors.size() == 1:
		_select(0)


func door_info(d: Dictionary) -> Dictionary:
	var run := game.run
	if d.type in ["combat", "elite", "boss"]:
		var e: Dictionary = Db.enemies[d.enemy]
		var m: Dictionary = Db.rules.mods.get(d.get("mod", ""), {})
		var reward := "Relique de gardien · carte rare · PV restaurés" if d.type == "boss" else ("Relique · beaucoup d’or · carte" if d.type == "elite" else "Or · carte · peut-être une fiole")
		var group_txt := ""
		if d.has("group"):
			var names: Array = d.group.map(func(id): return Db.enemies[id].name)
			if d.minion == "escort":
				group_txt = "Escorté par : %s. " % ", ".join(names.slice(1))
			else:
				group_txt = "Une meute : %s. Chacun est plus faible, mais ils frappent ensemble. " % ", ".join(names)
		var kicker := "Combat"
		if d.type == "boss":
			kicker = "Gardien de l’acte"
		elif d.type == "elite":
			kicker = "Élite escortée" if d.has("group") else "Élite"
		elif d.has("group"):
			kicker = "Meute ×%d" % d.group.size()
		return {
			"kicker": kicker,
			"title": "Meute" if d.has("group") and d.minion != "escort" else e.name,
			"art": Kit.art("enemies", d.enemy), "portrait": true,
			"desc": ("%s — %s " % [m.name, m.desc] if not m.is_empty() else "") + (group_txt if group_txt != "" else "%d PV." % int(e.hp[0])),
			"reward": reward + (" · %s" % m.reward if not m.is_empty() else "") + (" · butin plus riche" if d.has("group") else ""),
			"count": d.group.size() if d.has("group") else 0, "mod": m.get("name", ""),
		}
	var heal := run.altar_heal()
	var t: Array = {
		"event": ["Mystère", "Une rencontre inattendue : un choix, un risque, une chance.", "Imprévisible"],
		"merchant": ["Le Marchand", "Cartes, reliques et fioles. Ta bourse : %d or." % int(run.data.gold), "Achats · effacer une carte"],
		"altar": ["L’Autel", "Repose-toi ou grave une rune sur une carte.", ("Soin de %d PV, amélioration ou bénédiction" % heal) if heal > 0 else "Amélioration ou bénédiction (pas de soin)"],
		"treasure": ["Le Trésor", "Un reliquaire oublié, sans gardien.", "Une relique au choix parmi deux"],
	}[d.type]
	return {"kicker": NODE_NAME[d.type], "title": t[0], "art": Kit.art("nodes", d.type), "portrait": false, "desc": t[1], "reward": t[2], "count": 0, "mod": ""}


func _on_door_input(ev: InputEvent, i: int) -> void:
	if ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT:
		if _selected == i or ev.double_click:
			game.enter_door(i)
		else:
			_select(i)


func _select(i: int) -> void:
	_selected = i
	for j in _doors.size():
		_doors[j].selected = j == i
		_doors[j].modulate = Color.WHITE if j == i else Color(0.7, 0.7, 0.75)
		_doors[j].queue_redraw()
	var info := door_info(game.run.data.doors[i])
	for ch in _detail.get_children():
		ch.queue_free()
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 30)
	_detail.add_child(row)
	var col := VBoxContainer.new()
	col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(col)
	col.add_child(Kit.label(info.kicker, Kit.label_font(500), 20, Kit.PARCH_DIM))
	col.add_child(Kit.label(info.title, Kit.display(600), 38, Kit.GOLD_HI))
	var d := Kit.label(info.desc, Kit.body(500), 21, Kit.PARCH)
	d.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	col.add_child(d)
	col.add_child(Kit.label("Récompense : " + info.reward, Kit.body_italic(), 20, Kit.GOLD))
	var go := PlateButton.make("Franchir", "gold", 28)
	go.custom_minimum_size = Vector2(240, 70)
	go.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	go.pressed.connect(game.enter_door.bind(i))
	row.add_child(go)
	_detail.visible = true


func _unhandled_input(ev: InputEvent) -> void:
	if ev is InputEventKey and ev.pressed and not ev.echo:
		var k: int = ev.keycode
		if k >= KEY_1 and k <= KEY_3 and k - KEY_1 < _doors.size():
			_select(k - KEY_1)
		elif (k == KEY_ENTER or k == KEY_SPACE) and _selected >= 0:
			game.enter_door(_selected)


func _on_potion(idx: int, top: TopBar) -> void:
	if game.run.use_potion_outside(idx):
		game.toast("+18 PV")
		top.refresh()
	else:
		game.toast("Cette fiole ne se boit qu’en combat.")


## Une porte : ogive avec le vitrail de l'ennemi (ou de la salle), étiquette et nom.
class _Door:
	extends Control
	var d: Dictionary
	var info: Dictionary
	var selected := false

	static func make(door: Dictionary, door_info_value: Dictionary) -> _Door:
		var x := _Door.new()
		x.d = door
		x.info = door_info_value
		return x

	func _ready() -> void:
		custom_minimum_size = Vector2(320, 470)
		mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		var art := TextureRect.new()
		art.texture = info.art
		art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		art.position = Vector2(30, 20) if info.portrait else Vector2(70, 80)
		art.size = Vector2(260, 325) if info.portrait else Vector2(180, 180)
		art.material = GlassFx.light_material(0.3)
		art.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(art)
		var k := Kit.label(info.kicker, Kit.label_font(500), 20, Kit.PARCH_DIM, HORIZONTAL_ALIGNMENT_CENTER)
		k.position = Vector2(0, 360)
		k.size = Vector2(320, 26)
		add_child(k)
		var t := Kit.shadowed(Kit.label(info.title, Kit.display(600), 34, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER), 6)
		t.position = Vector2(-20, 388)
		t.size = Vector2(360, 44)
		add_child(t)
		if info.mod != "":
			var m := Kit.shadowed(Kit.label(info.mod, Kit.label_font(600), 20, Color("#ffb070"), HORIZONTAL_ALIGNMENT_CENTER), 5)
			m.position = Vector2(0, 432)
			m.size = Vector2(320, 26)
			add_child(m)
		if info.count > 0:
			var cnt := Kit.shadowed(Kit.label("×%d" % info.count, Kit.display(600), 40, Kit.PARCH, HORIZONTAL_ALIGNMENT_RIGHT), 6)
			cnt.position = Vector2(200, 290)
			cnt.size = Vector2(100, 50)
			add_child(cnt)
		mouse_entered.connect(func(): scale = Vector2(1.03, 1.03); pivot_offset = size / 2)
		mouse_exited.connect(func(): scale = Vector2.ONE)

	func _draw() -> void:
		var pts := PackedVector2Array()
		for i in 25:
			var a := PI + PI * i / 24.0
			pts.append(Vector2(160 + cos(a) * 150, 120 + sin(a) * 110))
		pts.append(Vector2(310, 352))
		pts.append(Vector2(10, 352))
		draw_colored_polygon(pts, Color(0.02, 0.02, 0.03, 0.8))
		pts.append(pts[0])
		draw_polyline(pts, Kit.GOLD_HI if selected else Kit.GOLD_LO, 4.0 if selected else 2.5, true)


## Piste de l'acte : étages franchis, étage courant, gardien.
class _Track:
	extends Control
	var run: RunState

	func _draw() -> void:
		var n := Db.floors()
		var gap := size.x / n
		for i in n + 1:
			var c := Vector2(i * gap, size.y / 2)
			if i < n:
				draw_line(c, c + Vector2(gap, 0), Kit.GOLD if i < int(run.data.step) else Kit.GOLD_LO.darkened(0.4), 3.0)
		for i in n + 1:
			var c := Vector2(i * gap, size.y / 2)
			var done := i < int(run.data.step)
			var now := i == int(run.data.step)
			var boss := i == n
			var r := 30.0 if boss else 24.0
			draw_circle(c, r + 3, Kit.LEAD)
			draw_circle(c, r, Kit.GOLD_HI if now else (Kit.GOLD if done else Kit.GOLD_LO.darkened(0.3)))
			draw_circle(c, r - 4, Kit.NAVE)
			var t: String = "boss" if boss else (run.data.history[i] if done and i < run.data.history.size() else "")
			if t != "":
				var tex := Kit.art("nodes", t + ("_done" if done and not boss else ""))
				if tex:
					draw_texture_rect(tex, Rect2(c - Vector2(r - 4, r - 4), Vector2(r - 4, r - 4) * 2), false)
			else:
				var f := Kit.label_font(600)
				var s := str(i + 1)
				var w := f.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, 22).x
				draw_string(f, c + Vector2(-w / 2, 8), s, HORIZONTAL_ALIGNMENT_LEFT, -1, 22, Kit.PARCH)
