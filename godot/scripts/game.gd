class_name Game
extends Control
## Chef d'orchestre : enchaîne les écrans (accueil, héros, carrefour, combat, butin, événement,
## marchand, autel, trésor, fin) et garde la partie en cours (RunState).
## Les règles vivent dans scripts/core ; ici, seulement le déroulé et l'affichage.

var run: RunState
var screen: Control
var _layer_screen: Control
var _layer_overlay: Control
var _fade: ColorRect
var _toast_box: VBoxContainer
var _busy := false


func _ready() -> void:
	Db.ensure()
	theme = UiTheme.build()
	Kit.full_rect(self)
	var bg := _Backdrop.new()
	add_child(Kit.full_rect(bg))
	_layer_screen = Kit.full_rect(Control.new())
	_layer_screen.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_layer_screen)
	_layer_overlay = Kit.full_rect(Control.new())
	_layer_overlay.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_layer_overlay)
	_toast_box = VBoxContainer.new()
	_toast_box.position = Vector2(660, 90)
	_toast_box.size = Vector2(600, 10)
	_toast_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_toast_box)
	_fade = ColorRect.new()
	_fade.color = Kit.VOID
	_fade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(Kit.full_rect(_fade))
	var args := OS.get_cmdline_user_args()
	var demo := ""
	for a in args:
		if a.begins_with("--demo="):
			demo = a.trim_prefix("--demo=")
		elif a.begins_with("--shot="):
			_take_screenshot(a.trim_prefix("--shot="))
		elif a.begins_with("--autopilot="):
			var pilot := Autopilot.new()
			pilot.game = self
			pilot.runs_wanted = int(a.trim_prefix("--autopilot="))
			add_child(pilot)
	if demo != "":
		_demo(demo)
	else:
		show_title()
	var t := create_tween()
	t.tween_property(_fade, "color:a", 0.0, 0.6)


## Outil de vérification : capture l'écran après un délai, puis quitte (--shot=chemin.png).
func _take_screenshot(path: String) -> void:
	var delay := 3.0
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--shot-delay="):
			delay = float(a.trim_prefix("--shot-delay="))
	await get_tree().create_timer(delay).timeout
	var img := get_viewport().get_texture().get_image()
	img.save_png(path)
	print("Capture : ", path)
	get_tree().quit()


# ------------------------------------------------------------------ écrans
## Remplace l'écran courant (fondu au noir, comme la rosace du jeu web).
func go(next: Control) -> void:
	if screen != null and is_inside_tree():
		_fade.mouse_filter = Control.MOUSE_FILTER_STOP
		var t := create_tween()
		t.tween_property(_fade, "color:a", 1.0, 0.22)
		await t.finished
		screen.queue_free()
	screen = next
	_layer_screen.add_child(Kit.full_rect(next))
	var t2 := create_tween()
	t2.tween_property(_fade, "color:a", 0.0, 0.3)
	await t2.finished
	_fade.mouse_filter = Control.MOUSE_FILTER_IGNORE


func show_title() -> void:
	go(TitleScreen.make(self))


func show_heroes() -> void:
	go(HeroSelectScreen.make(self))


func start_run(hero: String) -> void:
	run = RunState.new()
	run.new_run(hero)
	show_map()


func show_map() -> void:
	go(MapScreen.make(self))


func enter_door(i: int) -> void:
	var d := run.choose_door(i)
	match d.type:
		"combat", "elite", "boss":
			go(CombatScreen.make(self, RunState.door_spec(d), d.type, d.get("mod", "")))
		"event":
			go(EventScreen.make(self, run.next_event()))
		"merchant":
			go(ShopScreen.make(self, run.make_stock()))
		"altar":
			go(AltarScreen.make(self))
		"treasure":
			go(TreasureScreen.make(self, run.make_treasure()))


## Étage terminé : retour au carrefour.
func complete_node() -> void:
	if run.finish_step():
		show_map()


func combat_won(c: Combat, type: String, mod: String) -> void:
	var reward := run.combat_won(c, type, mod)
	go(RewardScreen.make(self, reward, type))


## Après le butin d'un gardien : acte suivant, ou victoire finale.
func next_act() -> void:
	if run.is_last_act():
		end_run(true)
		return
	run.start_next_act()
	await go(MapScreen.make(self))
	toast("Acte %s · %s — PV restaurés" % [Kit.ROMAN[int(run.data.act)], Db.act_pool(run.data.act).name])


func end_run(won: bool) -> void:
	go(EndScreen.make(self, won))


# ------------------------------------------------------------------ fenêtres modales
func toast(text: String) -> void:
	var p := Kit.panel(Kit.GOLD)
	var l := Kit.label(text, Kit.label_font(500), 22, Kit.PARCH, HORIZONTAL_ALIGNMENT_CENTER)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	p.add_child(l)
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_toast_box.add_child(p)
	var t := create_tween()
	p.modulate.a = 0.0
	t.tween_property(p, "modulate:a", 1.0, 0.2)
	t.tween_interval(2.2)
	t.tween_property(p, "modulate:a", 0.0, 0.4)
	t.tween_callback(p.queue_free)


func open_overlay(o: Control) -> void:
	_layer_overlay.add_child(Kit.full_rect(o))


## Choisir une carte du paquet. Renvoie la carte choisie, ou {} si annulé.
func pick_from_deck(title: String, filter: Callable, cancelable: bool = true) -> Dictionary:
	var cards: Array = run.data.deck.filter(filter)
	if cards.is_empty():
		toast("Aucune carte ne s’y prête.")
		return {}
	var o := DeckOverlay.make(title, cards, true, cancelable)
	open_overlay(o)
	var picked: Dictionary = await o.picked
	return picked


## Voir le paquet (consultation seulement).
func show_deck(title: String = "Ton grimoire", cards: Array = []) -> void:
	open_overlay(DeckOverlay.make(title, cards if not cards.is_empty() else run.data.deck, false, true))


## Choisir une transformation pour une carte du paquet (bénédiction ou malédiction). Vrai si fait.
func pick_enchant(kind: String, cancelable: bool = true) -> bool:
	var title := "Bénir une carte" if kind == "bless" else "Maudire une carte"
	var card := await pick_from_deck(title, func(c): return not run.ench_options(c, kind).is_empty(), cancelable)
	if card.is_empty():
		return false
	var o := EnchantOverlay.make(card, run.ench_options(card, kind), cancelable)
	open_overlay(o)
	var ench: String = await o.picked
	if ench == "":
		return false
	run.enchant(card.uid, ench)
	toast("%s : %s" % [Db.card_name(card), Db.ench[ench].name])
	return true


## Choisir une carte parmi n (bibliothèque). Vrai si une carte a été prise.
func pick_new_card(n: int) -> bool:
	var ids := run.card_choices(n, 0.08)
	var cards: Array = ids.map(func(id): return {"id": id, "up": false, "uid": "offer_" + id})
	var o := DeckOverlay.make("Choisis une carte", cards, true, true)
	open_overlay(o)
	var picked: Dictionary = await o.picked
	if picked.is_empty():
		return false
	run.add_card(picked.id)
	toast("%s rejoint ton grimoire" % Db.cards[picked.id].name)
	return true


## Choix demandés par un événement (retirer, améliorer, transformer, choisir une carte).
func resolve_pending(ops: Array) -> void:
	for op in ops:
		match op.op:
			"chooseRemove":
				var c := await pick_from_deck("Retirer une carte", func(_c): return true, false)
				if not c.is_empty():
					run.remove_card(c.uid)
					toast("%s retirée" % Db.card_name(c))
			"chooseUpgrade":
				var c := await pick_from_deck("Améliorer une carte", func(x): return not x.up and Db.card_def(x).type != "curse", false)
				if not c.is_empty():
					run.upgrade_card(c.uid)
					toast("%s améliorée" % Db.card_name(c))
			"chooseEnchant":
				await pick_enchant(op.kind, false)
			"chooseCard":
				await pick_new_card(int(op.n))


func show_card_zoom(card: Dictionary, c: Combat = null) -> void:
	var o := Kit.full_rect(ColorRect.new())
	(o as ColorRect).color = Color(0, 0, 0, 0.7)
	var v := CardView.make(card, c)
	v.scale = Vector2(1.9, 1.9)
	v.position = Vector2(960 - CardView.W * 0.95, 540 - CardView.H * 0.95)
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	o.add_child(v)
	var q := Kit.label("« %s »" % Db.card_def(card).get("quote", ""), Kit.body_italic(), 24, Kit.PARCH_DIM, HORIZONTAL_ALIGNMENT_CENTER)
	q.position = Vector2(360, 540 + CardView.H * 0.95 + 16)
	q.size = Vector2(1200, 40)
	o.add_child(q)
	o.gui_input.connect(func(ev): if ev is InputEventMouseButton and ev.pressed: o.queue_free())
	open_overlay(o)


# ------------------------------------------------------------------ démonstration (tests visuels)
## Ouvre directement un écran (--demo=combat|boss|map|shop|event|altar|reward|heroes|end).
func _demo(which: String) -> void:
	run = RunState.new(7)
	run.new_run("chevalier" if which != "boss" else "sorciere")
	run.add_card("doubleTaille", true)
	run.add_card("ferContreFer")
	run.data.relics.append("plume")
	run.data.step = 2
	run.data.doors = run.make_doors()
	match which:
		"combat":
			go(CombatScreen.make(self, [{"id": "goule", "minion": "pack3"}, {"id": "acolyte", "minion": "pack3"}, {"id": "essaim", "minion": "pack3"}], "combat", "fervent"))
		"boss":
			go(CombatScreen.make(self, "mereVerriere", "boss", ""))
		"map":
			show_map()
		"shop":
			go(ShopScreen.make(self, run.make_stock()))
		"event":
			go(EventScreen.make(self, run.event_by_id("orgue")))
		"altar":
			go(AltarScreen.make(self))
		"reward":
			go(RewardScreen.make(self, {"gold": 34, "relic": "sablier", "bossRelics": null, "cards": ["chargeSainte", "execution", "rempart"], "upgraded": [false, true, false], "potion": "feu", "stolen": 0, "bonusRelic": null}, "elite"))
		"heroes":
			show_heroes()
		"end":
			go(EndScreen.make(self, true))
		_:
			show_title()


## Fond : nef sombre et grande rosace à peine visible.
class _Backdrop:
	extends Control

	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_IGNORE
		var rose := TextureRect.new()
		rose.texture = Kit.art("misc", "backdrop")
		rose.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		rose.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		rose.size = Vector2(1300, 1300)
		rose.position = Vector2(310, -110)
		rose.modulate = Color(1, 1, 1, 0.07)
		rose.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(rose)

	func _draw() -> void:
		var r := get_rect()
		var cols := PackedColorArray([Kit.NAVE, Kit.NAVE, Kit.VOID, Kit.VOID])
		draw_polygon(PackedVector2Array([Vector2(0, 0), Vector2(r.size.x, 0), Vector2(r.size.x, r.size.y), Vector2(0, r.size.y)]), cols)
