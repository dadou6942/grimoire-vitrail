class_name ShopScreen
extends Control
## Le Marchand : 5 cartes, 2 reliques, 3 fioles, effacer une carte, bénir une carte.

var game: Game
var stock: Dictionary
var _top: TopBar
var _content: VBoxContainer


static func make(g: Game, stock_value: Dictionary) -> ShopScreen:
	var s := ShopScreen.new()
	s.game = g
	s.stock = stock_value
	return s


func _ready() -> void:
	_top = TopBar.make(game, "Le Marchand")
	add_child(_top)
	var t := Kit.shadowed(Kit.label("Le Marchand", Kit.display(600), 60, Kit.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER), 8)
	t.position = Vector2(0, 76)
	t.size = Vector2(1920, 80)
	add_child(t)
	_content = VBoxContainer.new()
	_content.position = Vector2(80, 160)
	_content.size = Vector2(1760, 840)
	_content.add_theme_constant_override("separation", 16)
	add_child(_content)
	var leave := PlateButton.make("Partir", "gold", 26)
	leave.position = Vector2(1640, 990)
	leave.pressed.connect(game.complete_node)
	add_child(leave)
	_render()


func _gold() -> int:
	return int(game.run.data.gold)


func _render() -> void:
	game.save_resume({"screen": "shop", "stock": stock})
	game.flush()
	_top.refresh()
	for ch in _content.get_children():
		ch.queue_free()
	var cards := HBoxContainer.new()
	cards.alignment = BoxContainer.ALIGNMENT_CENTER
	cards.add_theme_constant_override("separation", 40)
	_content.add_child(cards)
	for x in stock.cards:
		var holder := VBoxContainer.new()
		holder.custom_minimum_size = Vector2(CardView.W, CardView.H + 40)
		var wrap := Control.new()
		wrap.custom_minimum_size = Vector2(CardView.W, CardView.H)
		holder.add_child(wrap)
		if not x.sold:
			var card := {"id": x.id, "up": false, "uid": "shop_" + x.id}
			var v := CardView.make(card)
			v.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
			v.mouse_entered.connect(func(): v.set_highlight(true))
			v.mouse_exited.connect(func(): v.set_highlight(false))
			v.gui_input.connect(_on_card.bind(x, card))
			wrap.add_child(v)
			holder.add_child(_price(int(x.price)))
		cards.add_child(holder)
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 22)
	_content.add_child(row)
	for x in stock.relics:
		if not x.sold:
			var r: Dictionary = Db.relics[x.id]
			row.add_child(_item(Kit.art("relics", x.id), r.name, r.desc, int(x.price), _buy_relic.bind(x)))
	for x in stock.potions:
		if not x.sold:
			var p: Dictionary = Db.potions[x.id]
			row.add_child(_item(Kit.art("potions", x.id), p.name, p.desc, int(x.price), _buy_potion.bind(x)))
	var services := HBoxContainer.new()
	services.alignment = BoxContainer.ALIGNMENT_CENTER
	services.add_theme_constant_override("separation", 30)
	_content.add_child(services)
	var rm := ChoiceButton.create("Effacer une carte — %d or" % int(stock.remove), "Retire définitivement une carte de ton grimoire." if not stock.removed else "Déjà fait.")
	rm.custom_minimum_size = Vector2(560, 86)
	rm.disabled = stock.removed or _gold() < int(stock.remove)
	rm.pressed.connect(_remove)
	services.add_child(rm)
	var bl := ChoiceButton.create("Bénir une carte — %d or" % int(stock.bless), "Économe, Vive, Tenace, Ardente ou Sainte." if not stock.blessed else "Déjà fait.")
	bl.custom_minimum_size = Vector2(560, 86)
	bl.disabled = stock.blessed or _gold() < int(stock.bless)
	bl.pressed.connect(_bless)
	services.add_child(bl)


func _price(p: int) -> Label:
	return Kit.label("%d or" % p, Kit.label_font(600), 24, Kit.GOLD if _gold() >= p else Kit.RUBY_HI, HORIZONTAL_ALIGNMENT_CENTER)


func _item(tex: Texture2D, title: String, desc: String, price: int, on_buy: Callable) -> Control:
	var b := ChoiceButton.create("%s — %d or" % [title, price], desc)
	b.custom_minimum_size = Vector2(330, 120)
	b.disabled = _gold() < price
	b.pressed.connect(on_buy)
	var icon := TextureRect.new()
	icon.texture = tex
	icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	icon.size = Vector2(44, 44)
	icon.position = Vector2(-14, -14)
	icon.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(icon)
	return b


func _on_card(ev: InputEvent, x: Dictionary, card: Dictionary) -> void:
	if not (ev is InputEventMouseButton and ev.pressed):
		return
	if ev.button_index == MOUSE_BUTTON_RIGHT:
		game.show_card_zoom(card)
	elif ev.button_index == MOUSE_BUTTON_LEFT:
		if _gold() < int(x.price):
			game.toast("Pas assez d’or")
			return
		game.run.data.gold -= int(x.price)
		x.sold = true
		game.run.add_card(x.id)
		game.toast(Db.cards[x.id].name + " rejoint ton grimoire")
		_render()


func _buy_relic(x: Dictionary) -> void:
	game.run.data.gold -= int(x.price)
	x.sold = true
	game.run.gain_relic(x.id)
	game.toast(Db.relics[x.id].name + " acquise")
	_render()


func _buy_potion(x: Dictionary) -> void:
	if game.run.data.potions.size() >= RunState.POTION_MAX:
		game.toast("Ta ceinture est pleine.")
		return
	game.run.data.gold -= int(x.price)
	x.sold = true
	game.run.add_potion(x.id)
	_render()


func _remove() -> void:
	var c := await game.pick_from_deck("Effacer une carte", func(_c): return true, true)
	if c.is_empty():
		return
	game.run.remove_card(c.uid)
	game.run.data.gold -= int(stock.remove)
	game.run.data.removeCost = int(game.run.data.removeCost) + 25
	stock.removed = true
	game.toast("%s effacée" % Db.card_name(c))
	_render()


func _bless() -> void:
	if await game.pick_enchant("bless", true):
		game.run.data.gold -= int(stock.bless)
		stock.blessed = true
		_render()
