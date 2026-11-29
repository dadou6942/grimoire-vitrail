class_name CombatScreen
extends Control
## Écran de combat, jouable à la souris (et au clavier) :
##   - survoler une carte la soulève ; cliquer la sélectionne ; recliquer (ou cliquer un ennemi) la joue ;
##   - glisser une carte vers un ennemi ou vers le haut la joue aussi ;
##   - clic droit sur une carte : l'agrandir ; clic sur un ennemi : le prendre pour cible ;
##   - clavier : 1 à 9 (0 = 10e) choisir/jouer, ← → changer de cible, Entrée/Espace fin du tour, Échap annuler.

const HAND_Y := 738.0
const HAND_SCALE := 0.88
const HAND_CENTER_X := 960.0
const DRAG_PLAY_Y := 640.0

var game: Game
var spec: Variant
var type := "combat"
var mod := ""
var c: Combat
var busy := false
var top: TopBar
var _enemy_layer: Control
var _enemy_views: Dictionary = {}
var _hand_layer: Control
var _hand_views: Array = []  ## [{ card, view }]
var _fx_layer: Control
var _hero_art: TextureRect
var _hero_bar: HpBar
var _hero_status: Control
var _ink: _InkOrb
var _incoming: Label
var _end_btn: PlateButton
var _pile_btn: PlateButton
var _discard_btn: PlateButton
var _exhaust_lbl: Label
var _banner: Label
var _hover_idx := -1
var _selected_idx := -1
var _drag_idx := -1
var _drag_from := Vector2.ZERO
var _dragging := false


## snap / phase : reprise d'un combat sauvegardé (phase « player », « ended » ou « enemy »).
static func make(g: Game, spec_value: Variant, type_value: String, mod_value: String, snap_value: Variant = null, phase_value: String = "player") -> CombatScreen:
	var s := CombatScreen.new()
	s.game = g
	s.spec = spec_value
	s.type = type_value
	s.mod = mod_value if mod_value != null else ""
	s._snap = snap_value
	s._phase = phase_value
	return s


var _snap: Variant = null
var _phase := "player"


func _ready() -> void:
	if _snap != null:
		c = Combat.restore(game.run, _snap)
	else:
		c = Combat.new(game.run, spec, mod)
	c.event.connect(_on_event)
	_build()
	if _snap == null:
		c.start()
		for x in c.enemies:
			game.meta.see("e", x.id)
		_save("player")
		refresh(true)
		_show_banner(_title_text())
		return
	refresh(true)
	# reprise au milieu d'un tour : on termine ce qui était en cours
	if _phase == "ended":
		busy = true
		_enemy_phase()
	elif _phase == "enemy":
		busy = true
		_start_phase()


## Sauvegarde le combat (photo exacte) pour pouvoir le reprendre après fermeture.
func _save(phase: String) -> void:
	if c.over:
		return
	game.run.data.hp = c.p.hp
	game.save_resume({"screen": "combat", "type": type, "mod": mod, "phase": phase, "snap": c.snapshot()})


func _title_text() -> String:
	if type == "boss":
		return "Le gardien : %s" % c.enemies[0].name
	if type == "elite":
		return "Élite : %s" % c.enemies[0].name
	return "Combat" if c.enemies.size() == 1 else "Une meute"


# ------------------------------------------------------------------ construction
func _build() -> void:
	mouse_filter = Control.MOUSE_FILTER_PASS
	var floor_txt := "Gardien" if type == "boss" else "Étage %d" % (int(game.run.data.step) + 1)
	top = TopBar.make(game, "Acte %s · %s" % [Kit.ROMAN[int(game.run.data.act)], floor_txt])
	top.potion_clicked.connect(_on_potion)
	add_child(top)
	if mod != "":
		var m: Dictionary = Db.rules.mods[mod]
		var ml := Kit.shadowed(Kit.label("%s — %s" % [m.name, m.desc], Kit.label_font(500), 22, Color("#ffb070"), HORIZONTAL_ALIGNMENT_CENTER), 5)
		ml.position = Vector2(560, 74)
		ml.size = Vector2(800, 28)
		add_child(ml)
	_enemy_layer = Control.new()
	_enemy_layer.mouse_filter = Control.MOUSE_FILTER_PASS
	_enemy_layer.position = Vector2(0, 96)
	add_child(_enemy_layer)
	# héros (à gauche)
	var hero_id: String = game.run.data.hero
	_hero_art = TextureRect.new()
	_hero_art.texture = Kit.art("heroes", hero_id)
	_hero_art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_hero_art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	_hero_art.position = Vector2(70, 250)
	_hero_art.size = Vector2(230, 316)
	_hero_art.pivot_offset = _hero_art.size / 2
	_hero_art.material = GlassFx.light_material(0.25)
	_hero_art.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_hero_art)
	_hero_bar = HpBar.new()
	_hero_bar.position = Vector2(85, 590)
	_hero_bar.size = Vector2(200, 26)
	add_child(_hero_bar)
	_incoming = Kit.shadowed(Kit.label("", Kit.label_font(600), 21, Kit.RUBY_HI, HORIZONTAL_ALIGNMENT_CENTER), 5)
	_incoming.position = Vector2(40, 210)
	_incoming.size = Vector2(290, 30)
	add_child(_incoming)
	_ink = _InkOrb.new()
	_ink.position = Vector2(110, 740)
	_ink.size = Vector2(150, 150)
	add_child(_ink)
	_pile_btn = PlateButton.make("Pioche", "", 20)
	_pile_btn.position = Vector2(40, 990)
	_pile_btn.custom_minimum_size = Vector2(200, 54)
	_pile_btn.pressed.connect(func(): if not c.pile.is_empty(): game.show_deck("Pioche (ordre caché)", _sorted(c.pile)))
	add_child(_pile_btn)
	_discard_btn = PlateButton.make("Défausse", "", 20)
	_discard_btn.position = Vector2(1680, 990)
	_discard_btn.custom_minimum_size = Vector2(200, 54)
	_discard_btn.pressed.connect(func(): if not c.discard.is_empty(): game.show_deck("Défausse", c.discard))
	add_child(_discard_btn)
	_exhaust_lbl = Kit.label("", Kit.body_italic(), 19, Kit.PARCH_DIM, HORIZONTAL_ALIGNMENT_CENTER)
	_exhaust_lbl.position = Vector2(1680, 958)
	_exhaust_lbl.size = Vector2(200, 26)
	add_child(_exhaust_lbl)
	_end_btn = PlateButton.make("Fin du tour", "gold", 28)
	_end_btn.position = Vector2(1620, 800)
	_end_btn.custom_minimum_size = Vector2(250, 70)
	_end_btn.pressed.connect(end_turn)
	add_child(_end_btn)
	_hand_layer = Control.new()
	_hand_layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_hand_layer)
	_fx_layer = Control.new()
	_fx_layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_fx_layer)
	_banner = Kit.shadowed(Kit.label("", Kit.display(600), 84, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER), 10)
	_banner.position = Vector2(0, 380)
	_banner.size = Vector2(1920, 120)
	_banner.modulate.a = 0.0
	add_child(_banner)


static func _sorted(cards: Array) -> Array:
	var out := cards.duplicate()
	out.sort_custom(func(a, b): return Db.card_name(a) < Db.card_name(b))
	return out


# ------------------------------------------------------------------ rafraîchissement
func refresh(fresh_hand: bool = false) -> void:
	top.refresh(c.p.hp)
	_hero_bar.set_values(c.p.hp, c.p.maxHp, c.p.block)
	if _hero_status:
		_hero_status.queue_free()
	_hero_status = Kit.status_row(c.p.st)
	_hero_status.position = Vector2(40, 630)
	_hero_status.size = Vector2(290, 60)
	add_child(_hero_status)
	_ink.ink = c.ink
	_ink.max_ink = game.run.energy_per_turn()
	_ink.queue_redraw()
	var inc := c.incoming()
	_incoming.text = ("Attaque annoncée : %d" % inc) if inc > 0 else ("Intentions voilées" if c.hidden else "")
	_pile_btn.text = "Pioche %d" % c.pile.size()
	_discard_btn.text = "Défausse %d" % c.discard.size()
	_exhaust_lbl.text = ("Épuisées : %d" % c.exhausted.size()) if not c.exhausted.is_empty() else ""
	_end_btn.set_disabled_state(busy or c.over)
	_sync_enemies()
	_sync_hand(fresh_hand)


func _sync_enemies() -> void:
	var visible: Array = c.enemies.filter(func(x): return x.hp > 0 and not x.away)
	for x in visible:
		if not _enemy_views.has(x.uid):
			var v := EnemyView.make(c, x)
			v.clicked.connect(_on_enemy_clicked)
			_enemy_layer.add_child(v)
			_enemy_views[x.uid] = v
			v.modulate.a = 0.0
			create_tween().tween_property(v, "modulate:a", 1.0, 0.3)
	for uid in _enemy_views.keys():
		var v: EnemyView = _enemy_views[uid]
		var x := v.enemy()
		if x.hp > 0 and not x.away:
			continue
		_enemy_views.erase(uid)
		if x.hp <= 0:
			v.shatter()
			get_tree().create_timer(1.2).timeout.connect(v.queue_free)
		else:
			var t := create_tween()
			t.tween_property(v, "modulate:a", 0.0, 0.3)
			t.tween_callback(v.queue_free)
	# placement : centrés dans la nef, plus petits quand ils sont nombreux
	var n := visible.size()
	var sc := 1.0 if n <= 2 else (0.92 if n == 3 else 0.8)
	var gap := 330.0 * sc
	var x0 := 1080.0 - gap * (n - 1) / 2.0 - EnemyView.WIN.x * sc / 2.0
	var tgt := c.e()
	for i in n:
		var v: EnemyView = _enemy_views[visible[i].uid]
		v.scale = Vector2(sc, sc)
		v.targeted = n > 1 and visible[i].uid == tgt.uid
		var pos := Vector2(x0 + gap * i, 0)
		if v.position == Vector2.ZERO:
			v.position = pos
		else:
			create_tween().tween_property(v, "position", pos, 0.25)
		v.refresh()


func _sync_hand(fresh: bool) -> void:
	var existing := {}
	for hv in _hand_views:
		existing[hv.card.uid] = hv.view
	var next: Array = []
	for card in c.hand:
		var v: CardView = existing.get(card.uid)
		if v == null:
			v = CardView.make(card, c)
			v.gui_input.connect(_on_card_input.bind(v))
			v.mouse_entered.connect(_on_card_hover.bind(v, true))
			v.mouse_exited.connect(_on_card_hover.bind(v, false))
			_hand_layer.add_child(v)
			v.position = Vector2(150, 1100)  # arrive depuis la pioche
			v.scale = Vector2(0.4, 0.4)
			v.rotation = -0.4
		existing.erase(card.uid)
		v.playable = c.can_play(card)
		v.refresh()
		next.append({"card": card, "view": v})
	for uid in existing:
		var v: CardView = existing[uid]
		if is_instance_valid(v):
			v.queue_free()
	_hand_views = next
	if _selected_idx >= _hand_views.size():
		_selected_idx = -1
	_layout_hand(fresh)


## Main en éventail ; la carte survolée ou sélectionnée se lève.
func _layout_hand(_fresh: bool = false) -> void:
	var n := _hand_views.size()
	if n == 0:
		return
	var step := minf(CardView.W * HAND_SCALE * 0.88, 1000.0 / maxf(1, n - 1)) if n > 1 else 0.0
	for i in n:
		var v: CardView = _hand_views[i].view
		if i == _drag_idx and _dragging:
			continue
		var off := i - (n - 1) / 2.0
		var pos := Vector2(HAND_CENTER_X - CardView.W / 2 + off * step, HAND_Y + pow(absf(off), 1.8) * 3.2)
		var rot := deg_to_rad(off * minf(4.5, 22.0 / n))
		var sc := HAND_SCALE
		var lifted := i == _hover_idx or i == _selected_idx
		if lifted:
			pos.y -= 84 if i == _selected_idx else 60
			rot = 0.0
			sc = 1.06
		v.z_index = 50 if lifted else i
		v.set_highlight(i == _selected_idx)
		var t := v.create_tween().set_parallel().set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
		t.tween_property(v, "position", pos, 0.18)
		t.tween_property(v, "rotation", rot, 0.18)
		t.tween_property(v, "scale", Vector2(sc, sc), 0.18)


# ------------------------------------------------------------------ souris et clavier
func _index_of(v: CardView) -> int:
	for i in _hand_views.size():
		if _hand_views[i].view == v:
			return i
	return -1


func _on_card_hover(v: CardView, entered: bool) -> void:
	if _dragging:
		return
	var i := _index_of(v)
	if entered:
		_hover_idx = i
	elif _hover_idx == i:
		_hover_idx = -1
	_layout_hand()


func _on_card_input(ev: InputEvent, v: CardView) -> void:
	var i := _index_of(v)
	if i < 0:
		return
	if ev is InputEventMouseButton:
		if ev.button_index == MOUSE_BUTTON_RIGHT and ev.pressed:
			game.show_card_zoom(_hand_views[i].card, c)
			accept_event()
		elif ev.button_index == MOUSE_BUTTON_LEFT and ev.pressed:
			_drag_idx = i
			_drag_from = ev.global_position
			_dragging = false
			accept_event()
		elif ev.button_index == MOUSE_BUTTON_LEFT and not ev.pressed and _drag_idx == i:
			if _dragging:
				_end_drag(ev.global_position)
			else:
				_drag_idx = -1
				_click_card(i)
			accept_event()
	elif ev is InputEventMouseMotion and _drag_idx == i:
		if not _dragging and ev.global_position.distance_to(_drag_from) > 18 and not busy:
			_dragging = true
			_selected_idx = i
			v.z_index = 100
		if _dragging:
			v.rotation = 0.0
			v.global_position = ev.global_position - Vector2(CardView.W / 2, CardView.H * 0.35) * v.scale
			_hover_enemy_at(ev.global_position)


func _hover_enemy_at(pos: Vector2) -> void:
	for uid in _enemy_views:
		var ev_view: EnemyView = _enemy_views[uid]
		var r := Rect2(ev_view.global_position, ev_view.size * ev_view.scale).grow(20)
		if r.has_point(pos):
			c.set_target(uid)
			for k in _enemy_views:
				_enemy_views[k].targeted = c.alive().size() > 1 and k == uid
				_enemy_views[k].queue_redraw()


func _end_drag(pos: Vector2) -> void:
	var i := _drag_idx
	_dragging = false
	_drag_idx = -1
	var over_enemy := false
	for uid in _enemy_views:
		var v: EnemyView = _enemy_views[uid]
		if Rect2(v.global_position, v.size * v.scale).grow(20).has_point(pos):
			c.set_target(uid)
			over_enemy = true
	if over_enemy or pos.y < DRAG_PLAY_Y:
		play_index(i)
	else:
		_selected_idx = -1
		_layout_hand()


func _click_card(i: int) -> void:
	if busy:
		return
	if _selected_idx == i:
		play_index(i)
	else:
		_selected_idx = i
		_layout_hand()
		if not c.can_play(_hand_views[i].card):
			_explain_unplayable(_hand_views[i].card)


func _explain_unplayable(card: Dictionary) -> void:
	var cost := Db.card_cost(card)
	if cost < 0:
		game.toast("Cette carte est injouable.")
	elif cost > c.ink:
		game.toast("Pas assez d’Encre.")
	elif Db.card_hp(card) >= c.p.hp:
		game.toast("Pas assez de PV pour payer cette carte.")


func _on_enemy_clicked(uid: String) -> void:
	if busy:
		return
	c.set_target(uid)
	if _selected_idx >= 0:
		play_index(_selected_idx)
	else:
		refresh()


func _unhandled_input(ev: InputEvent) -> void:
	if not (ev is InputEventKey and ev.pressed and not ev.echo):
		if ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_RIGHT and _selected_idx >= 0:
			_selected_idx = -1
			_layout_hand()
		return
	var k: int = ev.keycode
	if k >= KEY_1 and k <= KEY_9 or k == KEY_0:
		var i := 9 if k == KEY_0 else k - KEY_1
		if i < _hand_views.size():
			_click_card(i)
	elif k == KEY_ENTER or k == KEY_SPACE or k == KEY_KP_ENTER:
		end_turn()
	elif k == KEY_LEFT or k == KEY_RIGHT:
		_cycle_target(-1 if k == KEY_LEFT else 1)
	elif k == KEY_ESCAPE:
		_selected_idx = -1
		_layout_hand()
	else:
		return
	get_viewport().set_input_as_handled()


func _cycle_target(dir: int) -> void:
	var al := c.alive()
	if al.size() < 2:
		return
	var cur := al.find(c.e())
	c.set_target(al[posmod(cur + dir, al.size())].uid)
	refresh()


# ------------------------------------------------------------------ jouer
func play_index(i: int) -> void:
	if busy or i < 0 or i >= _hand_views.size():
		return
	var card: Dictionary = _hand_views[i].card
	var v: CardView = _hand_views[i].view
	if not c.can_play(card):
		_explain_unplayable(card)
		_selected_idx = -1
		_layout_hand()
		return
	busy = true
	_selected_idx = -1
	_hover_idx = -1
	# la carte s'envole vers sa cible et se dissout en lumière
	_hand_views.remove_at(i)
	var def := Db.card_def(card)
	var dest := v.global_position + Vector2(0, -260)
	if def.type == "atk" and _enemy_views.has(c.e().uid):
		dest = _enemy_views[c.e().uid].window_center() - Vector2(CardView.W / 2, CardView.H / 2) * 0.5
	var t := v.create_tween().set_parallel().set_trans(Tween.TRANS_QUAD)
	t.tween_property(v, "global_position", dest, 0.2)
	t.tween_property(v, "scale", Vector2(0.5, 0.5), 0.2)
	t.tween_property(v, "rotation", 0.14, 0.2)
	t.tween_property(v, "modulate:a", 0.0, 0.2)
	await t.finished
	v.queue_free()
	c.play(card)
	busy = false
	_save("player")
	refresh()
	if c.over:
		_handle_over()


func end_turn() -> void:
	if busy or c.over:
		return
	busy = true
	_selected_idx = -1
	_hover_idx = -1
	refresh()
	# la main glisse vers la défausse
	for hv in _hand_views:
		var v: CardView = hv.view
		var t := v.create_tween().set_parallel()
		t.tween_property(v, "position", Vector2(1760, 1000), 0.25)
		t.tween_property(v, "scale", Vector2(0.3, 0.3), 0.25)
		t.tween_property(v, "modulate:a", 0.0, 0.25)
	c.end_turn()
	_save("ended")
	await _wait(0.3)
	refresh()
	if c.over:
		_handle_over()
		return
	_enemy_phase()


func _enemy_phase() -> void:
	await _wait(0.15)
	var hits := 0
	for x in c.alive():
		if x.intent != null and x.intent.get("dmg", 0):
			hits += int(x.intent.get("hits", 1))
			if _enemy_views.has(x.uid):
				_enemy_views[x.uid].lunge()
	if hits:
		await _wait(0.2)
	c.enemy_turn()
	_save("enemy")
	refresh()
	await _wait(0.4 + hits * 0.12 + (c.enemies.size() - 1) * 0.1)
	if c.over:
		_handle_over()
		return
	_start_phase()


func _start_phase() -> void:
	c.start_turn()
	_save("player")
	busy = false
	refresh(true)
	if c.over:
		_handle_over()


func _handle_over() -> void:
	busy = true
	refresh()
	if c.won:
		_show_banner("Victoire")
		await _wait(1.6)
		game.combat_won(c, type, mod)
	else:
		_show_banner("Ton vitrail se brise")
		_shake_screen()
		await _wait(1.8)
		c.finish()
		var killer: Variant = null
		var al := c.alive()
		if not al.is_empty():
			killer = al[0].id
		game.end_run(false, killer)


func _on_potion(idx: int) -> void:
	if busy or c.over:
		return
	var id: String = game.run.data.potions[idx]
	if c.use_potion(idx):
		game.toast(Db.potions[id].name)
		_save("player")
		refresh()
		if c.over:
			_handle_over()


# ------------------------------------------------------------------ effets visuels
func _wait(sec: float) -> void:
	await get_tree().create_timer(sec).timeout


func _target_pos(ev: Dictionary) -> Vector2:
	if ev.get("who", "p") == "p":
		return _hero_art.get_global_rect().get_center()
	var v: EnemyView = _enemy_views.get(ev.get("uid", ""))
	if v and is_instance_valid(v):
		return v.window_center()
	return Vector2(1080, 300)


func _on_event(ev: Dictionary) -> void:
	match ev.t:
		"hit":
			var pos := _target_pos(ev) + Vector2(randf_range(-40, 40), randf_range(-30, 10))
			var delay: float = ev.get("idx", 0) * 0.12
			if ev.dmg > 0:
				var col := Color("#ffb070") if ev.kind == "burn" else (Kit.RUBY_HI if ev.who == "p" else Color.WHITE)
				_float_text("-%d" % ev.dmg, pos, col, 54, delay)
			elif ev.blocked > 0:
				_float_text("Bloqué", pos, Kit.SAPPHIRE_HI, 34, delay)
			if ev.who == "e" and _enemy_views.has(ev.uid) and ev.dmg + ev.blocked > 0:
				var v: EnemyView = _enemy_views[ev.uid]
				get_tree().create_timer(delay).timeout.connect(func(): if is_instance_valid(v): v.shake(6 + mini(ev.dmg, 30) * 0.4))
			elif ev.who == "p" and ev.dmg > 0:
				_hurt_hero()
		"block":
			_float_text("+%d Armure" % int(ev.n), _target_pos(ev) + Vector2(0, 60), Kit.SAPPHIRE_HI, 30)
		"heal":
			if ev.n > 0:
				_float_text("+%d PV" % ev.n, _target_pos(ev), Color("#9fe08a"), 40)
		"status":
			var def: Dictionary = Db.status.get(ev.st, {"name": ev.st})
			_float_text("%s %s%d" % [def.name, "+" if ev.n > 0 else "", int(ev.n)], _target_pos(ev) + Vector2(0, -80), Kit.GOLD_HI, 26, 0.1)
		"relic":
			top.flash_relic(ev.id)
		"steal":
			_float_text("-%d or" % ev.n, Vector2(380, 90), Kit.GOLD, 34)
		"curse":
			game.toast("%s ajouté%s à ton paquet" % [Db.cards[ev.id].name, "s" if ev.n > 1 else ""])
		"split":
			_show_banner("Elle se brise !")
		"reform":
			_show_banner("Les éclats se ressoudent")
		"opened":
			game.toast("Le reliquaire s’ouvre : une relique en plus !")
		"echo":
			_float_text("Écho", Vector2(960, 640), Kit.GOLD_HI, 40)


func _float_text(text: String, pos: Vector2, color: Color, size_px: int, delay: float = 0.0) -> void:
	var l := Kit.shadowed(Kit.label(text, Kit.label_font(700), size_px, color, HORIZONTAL_ALIGNMENT_CENTER), 7)
	l.size = Vector2(320, size_px + 10)
	l.position = pos - Vector2(160, size_px / 2.0)
	l.modulate.a = 0.0
	_fx_layer.add_child(l)
	var t := l.create_tween()
	t.tween_interval(delay)
	t.tween_property(l, "modulate:a", 1.0, 0.08)
	t.parallel().tween_property(l, "position:y", l.position.y - 70, 0.9).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	t.tween_property(l, "modulate:a", 0.0, 0.3)
	t.tween_callback(l.queue_free)


func _hurt_hero() -> void:
	var t := create_tween()
	_hero_art.modulate = Color(2.0, 0.8, 0.8)
	t.tween_property(_hero_art, "modulate", Color.WHITE, 0.35)
	var base := Vector2(70, 250)
	var s := create_tween()
	for i in 4:
		s.tween_property(_hero_art, "position", base + Vector2(randf_range(-8, 8), randf_range(-4, 4)), 0.04)
	s.tween_property(_hero_art, "position", base, 0.05)


func _shake_screen() -> void:
	var t := create_tween()
	for i in 8:
		t.tween_property(self, "position", Vector2(randf_range(-14, 14), randf_range(-10, 10)), 0.05)
	t.tween_property(self, "position", Vector2.ZERO, 0.08)


func _show_banner(text: String) -> void:
	_banner.text = text
	var t := create_tween()
	_banner.modulate.a = 0.0
	_banner.scale = Vector2.ONE
	t.tween_property(_banner, "modulate:a", 1.0, 0.25)
	t.tween_interval(0.9)
	t.tween_property(_banner, "modulate:a", 0.0, 0.45)


## Réserve d'Encre : une grande goutte d'encre bleue avec « encre / maximum ».
class _InkOrb:
	extends Control
	var ink := 0
	var max_ink := 3

	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_PASS
		tooltip_text = "Encre : chaque carte coûte de l’Encre. Elle revient au début de chaque tour."

	func _draw() -> void:
		var c := size / 2
		draw_circle(c, 64, Kit.LEAD)
		draw_circle(c, 60, Kit.GOLD)
		draw_circle(c, 56, Color("#0c1c44") if ink == 0 else Color("#143a92"))
		draw_circle(c + Vector2(-14, -16), 22, Color(1, 1, 1, 0.08))
		var f := Kit.display(600)
		var s := "%d/%d" % [ink, max_ink]
		var w := f.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, 50).x
		draw_string_outline(f, c + Vector2(-w / 2, 16), s, HORIZONTAL_ALIGNMENT_LEFT, -1, 50, 8, Color(0, 0, 0, 0.85))
		draw_string(f, c + Vector2(-w / 2, 16), s, HORIZONTAL_ALIGNMENT_LEFT, -1, 50, Color.WHITE)
		var l := Kit.label_font(500)
		var cap := "Encre"
		var w2 := l.get_string_size(cap, HORIZONTAL_ALIGNMENT_LEFT, -1, 20).x
		draw_string(l, c + Vector2(-w2 / 2, 88), cap, HORIZONTAL_ALIGNMENT_LEFT, -1, 20, Kit.PARCH_DIM)
