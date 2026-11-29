class_name EnemyView
extends Control
## Un ennemi : intention au-dessus, fenêtre en ogive (vitrail), nom, barre de PV, états.
## Cliquer dessus le prend pour cible (signal `clicked`).

signal clicked(uid: String)

const WIN := Vector2(240, 300)

var uid := ""
var combat: Combat
var targeted := false
var _window: TextureRect
var _intent: Control
var _name: Label
var _bar: HpBar
var _status_box: Control
var _hover := false


static func make(c: Combat, enemy: Dictionary, scale_factor: float = 1.0) -> EnemyView:
	var v := EnemyView.new()
	v.combat = c
	v.uid = enemy.uid
	v.scale = Vector2(scale_factor, scale_factor)
	return v


func enemy() -> Dictionary:
	for x in combat.enemies:
		if x.uid == uid:
			return x
	return {}


func _ready() -> void:
	var e := enemy()
	custom_minimum_size = Vector2(WIN.x, WIN.y + 170)
	size = custom_minimum_size
	pivot_offset = Vector2(WIN.x / 2, 60 + WIN.y / 2)
	mouse_filter = Control.MOUSE_FILTER_STOP
	mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	_intent = _IntentBadge.new()
	_intent.position = Vector2(0, 0)
	_intent.size = Vector2(WIN.x, 52)
	add_child(_intent)
	_window = TextureRect.new()
	_window.texture = Kit.art("enemies", e.id)
	_window.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_window.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	_window.position = Vector2(0, 58)
	_window.size = WIN
	_window.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_window.pivot_offset = WIN / 2
	_window.material = GlassFx.light_material()
	add_child(_window)
	_name = Kit.shadowed(Kit.label(e.name, Kit.label_font(600), 22, Kit.PARCH, HORIZONTAL_ALIGNMENT_CENTER), 5)
	_name.position = Vector2(-30, 58 + WIN.y + 4)
	_name.size = Vector2(WIN.x + 60, 28)
	add_child(_name)
	_bar = HpBar.new()
	_bar.position = Vector2(20, 58 + WIN.y + 36)
	_bar.size = Vector2(WIN.x - 40, 24)
	add_child(_bar)
	gui_input.connect(_on_input)
	mouse_entered.connect(func(): _hover = true; queue_redraw())
	mouse_exited.connect(func(): _hover = false; queue_redraw())
	refresh(false)


func window_center() -> Vector2:
	return _window.get_global_rect().get_center()


func _on_input(ev: InputEvent) -> void:
	if ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT:
		clicked.emit(uid)
		accept_event()


func refresh(animate: bool = true) -> void:
	var e := enemy()
	if e.is_empty():
		return
	_bar.set_values(e.hp, e.maxHp, e.block, animate)
	(_intent as _IntentBadge).info = combat.intent_info(e)
	_intent.queue_redraw()
	if _status_box:
		_status_box.queue_free()
	_status_box = Kit.status_row(e.st)
	_status_box.position = Vector2(-20, 58 + WIN.y + 68)
	_status_box.size = Vector2(WIN.x + 40, 30)
	add_child(_status_box)
	queue_redraw()


## Secousse quand l'ennemi est frappé.
func shake(strength: float = 10.0) -> void:
	var t := create_tween()
	var base := Vector2(0, 58)
	for i in 4:
		t.tween_property(_window, "position", base + Vector2(randf_range(-strength, strength), randf_range(-strength * 0.4, strength * 0.4)), 0.04)
	t.tween_property(_window, "position", base, 0.05)
	var flash := create_tween()
	_window.modulate = Color(1.8, 1.5, 1.5)
	flash.tween_property(_window, "modulate", Color.WHITE, 0.25)


## Élan avant l'attaque.
func lunge() -> void:
	var t := create_tween()
	t.tween_property(_window, "scale", Vector2(1.08, 1.08), 0.14).set_trans(Tween.TRANS_QUAD)
	t.parallel().tween_property(_window, "position:y", 58 + 26.0, 0.14)
	t.tween_property(_window, "scale", Vector2.ONE, 0.22)
	t.parallel().tween_property(_window, "position:y", 58.0, 0.22)


## Le vitrail se brise (shader d'éclats), puis l'ennemi s'efface.
func shatter() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_window.material = GlassFx.shatter_material()
	var t := create_tween()
	t.tween_method(func(v): (_window.material as ShaderMaterial).set_shader_parameter("progress", v), 0.0, 1.0, 1.1)
	t.parallel().tween_property(_bar, "modulate:a", 0.0, 0.4)
	t.parallel().tween_property(_name, "modulate:a", 0.0, 0.4)
	t.parallel().tween_property(_intent, "modulate:a", 0.0, 0.3)
	if _status_box:
		t.parallel().tween_property(_status_box, "modulate:a", 0.0, 0.3)


func _draw() -> void:
	if targeted:
		var r := Rect2(Vector2(-10, 50), Vector2(WIN.x + 20, WIN.y + 16))
		draw_rect(r, Color(Kit.GOLD_HI, 0.12))
		var c := Vector2(WIN.x / 2, 58 + WIN.y + 2)
		draw_colored_polygon(PackedVector2Array([c + Vector2(-12, 14), c + Vector2(12, 14), c + Vector2(0, 0)]), Kit.GOLD_HI)
	elif _hover:
		draw_rect(Rect2(Vector2(-6, 54), Vector2(WIN.x + 12, WIN.y + 8)), Color(1, 1, 1, 0.05))


## Pastille d'intention : icône + dégâts (12 ×2), nom du coup en infobulle.
class _IntentBadge:
	extends Control
	var info: Variant = null

	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_PASS

	func _draw() -> void:
		tooltip_text = ""
		if info == null:
			return
		var kinds: Array = info.kinds
		var font := Kit.label_font(700)
		var parts: Array = []
		var total_w := 0.0
		for k in kinds:
			var txt := ""
			if k == "atk":
				txt = str(info.dmg) + (" ×%d" % info.hits if info.hits > 1 else "")
			var w := 34.0 + (font.get_string_size(txt, HORIZONTAL_ALIGNMENT_LEFT, -1, 24).x + 4 if txt != "" else 0.0)
			parts.append([k, txt, w])
			total_w += w
		var x := (size.x - total_w) / 2
		var col := {"atk": Kit.RUBY_HI, "def": Kit.SAPPHIRE_HI, "buff": Kit.GOLD_HI, "debuff": Color("#c79cff"), "curse": Color("#b9a6c9"), "hidden": Kit.PARCH_DIM}
		draw_rect(Rect2(x - 10, 6, total_w + 20, 40), Color(0, 0, 0, 0.55))
		draw_rect(Rect2(x - 10, 6, total_w + 20, 40), Kit.GOLD_LO, false, 1.5)
		for p in parts:
			Kit.draw_icon(self, p[0], Vector2(x + 16, 26), 26, col.get(p[0], Kit.PARCH))
			if p[1] != "":
				draw_string_outline(font, Vector2(x + 34, 35), p[1], HORIZONTAL_ALIGNMENT_LEFT, -1, 24, 5, Color(0, 0, 0, 0.9))
				draw_string(font, Vector2(x + 34, 35), p[1], HORIZONTAL_ALIGNMENT_LEFT, -1, 24, Color.WHITE)
			x += p[2]
		tooltip_text = str(info.name)
