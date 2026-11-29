class_name Kit
extends RefCounted
## Boîte à outils visuelle : palette du jeu web (style.css), polices, libellés, icônes vectorielles.

# ------------------------------------------------------------------ palette (variables CSS du jeu web)
const VOID := Color("#07060b")
const NAVE := Color("#0d0b14")
const LEAD := Color("#0f0c0b")
const GOLD := Color("#d9ad52")
const GOLD_HI := Color("#f5dc96")
const GOLD_LO := Color("#7d5a1c")
const PARCH := Color("#ece2c9")
const PARCH_DIM := Color("#a99c80")
const RUBY := Color("#c21f31")
const RUBY_HI := Color("#ff6a6a")
const SAPPHIRE := Color("#2f66d0")
const SAPPHIRE_HI := Color("#8fc0ff")
const AMETHYST := Color("#8247c4")
const EMERALD := Color("#2d9e68")

## Dégradés des cartes par type (haut, bas).
const CARD_TINT := {
	"atk": [Color("#4a0d18"), Color("#1a0509")],
	"skl": [Color("#0f2758"), Color("#050c1f")],
	"pow": [Color("#3b1764"), Color("#12061f")],
	"curse": [Color("#1b1424"), Color("#07050a")],
}
const TYPE_NAME := {"atk": "Attaque", "skl": "Technique", "pow": "Pouvoir", "curse": "Malédiction"}
const ROMAN := ["", "I", "II", "III"]

static var _fonts: Dictionary = {}
static var _tex: Dictionary = {}


# ------------------------------------------------------------------ polices
static func _font(file: String, weight: int) -> Font:
	var key := "%s@%d" % [file, weight]
	if _fonts.has(key):
		return _fonts[key]
	var base: FontFile = load("res://assets/fonts/%s.ttf" % file)
	var f := FontVariation.new()
	f.base_font = base
	f.variation_opentype = {TextServerManager.get_primary_interface().name_to_tag("wght"): weight}
	_fonts[key] = f
	return f


## Grenze Gotisch : titres.
static func display(weight: int = 600) -> Font:
	return _font("GrenzeGotisch", weight)


## Grenze : étiquettes, boutons.
static func label_font(weight: int = 500) -> Font:
	return _font("Grenze", weight)


## EB Garamond : textes.
static func body(weight: int = 500) -> Font:
	return _font("EBGaramond", weight)


static func body_italic(weight: int = 400) -> Font:
	return _font("EBGaramond-Italic", weight)


# ------------------------------------------------------------------ textures
static func tex(path: String) -> Texture2D:
	if _tex.has(path):
		return _tex[path]
	var t: Texture2D = load(path) if ResourceLoader.exists(path) else null
	_tex[path] = t
	return t


## Vitrail pré-rendu (tools/render-art.js) : cards, enemies, heroes, relics, potions, nodes, events, misc.
static func art(category: String, id: String) -> Texture2D:
	return tex("res://assets/art/%s/%s.png" % [category, id])


# ------------------------------------------------------------------ libellés
static func label(text: String, font: Font, size: int, color: Color = PARCH, align := HORIZONTAL_ALIGNMENT_LEFT) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_override("font", font)
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	l.horizontal_alignment = align
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


static func shadowed(l: Label, outline: int = 6) -> Label:
	l.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.85))
	l.add_theme_constant_override("outline_size", outline)
	return l


static func rich(bbcode: String, size: int, align := HORIZONTAL_ALIGNMENT_LEFT) -> RichTextLabel:
	var r := RichTextLabel.new()
	r.bbcode_enabled = true
	r.fit_content = true
	r.scroll_active = false
	r.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	r.horizontal_alignment = align
	r.add_theme_font_override("normal_font", body(500))
	r.add_theme_font_override("bold_font", body(700))
	r.add_theme_font_override("italics_font", body_italic())
	r.add_theme_font_size_override("normal_font_size", size)
	r.add_theme_font_size_override("bold_font_size", size)
	r.add_theme_font_size_override("italics_font_size", size)
	r.add_theme_color_override("default_color", PARCH)
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	r.text = bbcode
	return r


## Panneau sombre cerclé d'or (encadrés, infobulles).
static func panel_style(border: Color = GOLD_LO, bg: Color = Color(0.05, 0.04, 0.07, 0.94), radius: int = 6) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = bg
	s.border_color = border
	s.set_border_width_all(2)
	s.set_corner_radius_all(radius)
	s.set_content_margin_all(14)
	s.shadow_color = Color(0, 0, 0, 0.5)
	s.shadow_size = 8
	return s


static func panel(border: Color = GOLD_LO) -> PanelContainer:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", panel_style(border))
	return p


static func full_rect(c: Control) -> Control:
	c.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	return c


# ------------------------------------------------------------------ texte des cartes (cardText du jeu web)
const KEYWORDS := ["Épines permanentes", "Armure", "Fêlure", "Faiblesse", "Épines", "Force", "Encre", "Épuise", "Injouable", "Brûlure"]


static func card_text(card: Dictionary, c: Combat = null) -> String:
	var def := Db.card_def(card)
	var v := Db.card_vals(card)
	var txt: String = def.textUp if card.get("up", false) and def.has("textUp") else def.text
	if txt.contains("{D}"):
		var d := int(v.get("d", 0))
		var shown := "[b]%d[/b]" % d
		if c != null:
			var pd := c.preview_damage(d)
			var col := "#9fe08a" if pd > d else ("#ff8a7a" if pd < d else "#f5dc96")
			shown = "[b][color=%s]%d[/color][/b]" % [col, pd]
		txt = txt.replace("{D}", shown)
	for k in v:
		txt = txt.replace("{%s}" % k, "[b]%s[/b]" % str(v[k]))
	for kw in KEYWORDS:
		txt = txt.replace(kw, "[color=#f5dc96]%s[/color]" % kw)
	return txt


# ------------------------------------------------------------------ icônes vectorielles
## Dessine une icône simple (épée, bouclier, flèche, fêlure, œil, crâne, pièce, cœur, goutte).
static func draw_icon(ci: CanvasItem, kind: String, center: Vector2, size: float, color: Color) -> void:
	var s := size / 2.0
	var w := maxf(2.0, size * 0.12)
	var dark := Color(0, 0, 0, 0.6)
	match kind:
		"atk":
			ci.draw_line(center + Vector2(-s * 0.7, s * 0.7), center + Vector2(s * 0.8, -s * 0.8), color, w * 1.3)
			ci.draw_line(center + Vector2(-s * 0.55, s * 0.15), center + Vector2(-s * 0.15, s * 0.55), color, w)
			ci.draw_line(center + Vector2(-s * 0.85, s * 0.85), center + Vector2(-s * 0.6, s * 0.6), color, w * 1.6)
		"def":
			var pts := PackedVector2Array([center + Vector2(-s * 0.75, -s * 0.7), center + Vector2(s * 0.75, -s * 0.7), center + Vector2(s * 0.7, s * 0.1), center + Vector2(0, s * 0.85), center + Vector2(-s * 0.7, s * 0.1)])
			ci.draw_colored_polygon(pts, color)
			ci.draw_polyline(pts + PackedVector2Array([pts[0]]), dark, 1.5)
		"buff":
			ci.draw_colored_polygon(PackedVector2Array([center + Vector2(0, -s * 0.85), center + Vector2(s * 0.75, 0), center + Vector2(s * 0.3, 0), center + Vector2(s * 0.3, s * 0.8), center + Vector2(-s * 0.3, s * 0.8), center + Vector2(-s * 0.3, 0), center + Vector2(-s * 0.75, 0)]), color)
		"debuff":
			ci.draw_polyline(PackedVector2Array([center + Vector2(-s * 0.2, -s * 0.85), center + Vector2(s * 0.25, -s * 0.2), center + Vector2(-s * 0.25, s * 0.15), center + Vector2(s * 0.2, s * 0.85)]), color, w * 1.3)
			ci.draw_circle(center, s * 0.95, Color(color, 0.0))
		"hidden":
			ci.draw_arc(center, s * 0.75, PI * 1.15, PI * 1.85, 16, color, w)
			ci.draw_arc(center, s * 0.75, PI * 0.15, PI * 0.85, 16, color, w)
			ci.draw_circle(center, s * 0.28, color)
		"curse":
			ci.draw_circle(center + Vector2(0, -s * 0.15), s * 0.6, color)
			ci.draw_rect(Rect2(center + Vector2(-s * 0.35, s * 0.25), Vector2(s * 0.7, s * 0.5)), color)
			ci.draw_circle(center + Vector2(-s * 0.22, -s * 0.15), s * 0.16, dark)
			ci.draw_circle(center + Vector2(s * 0.22, -s * 0.15), s * 0.16, dark)
		"coin":
			ci.draw_circle(center, s * 0.85, GOLD_LO)
			ci.draw_circle(center, s * 0.68, color)
			ci.draw_arc(center, s * 0.42, 0, TAU, 20, GOLD_LO, w * 0.7)
		"heart":
			ci.draw_circle(center + Vector2(-s * 0.36, -s * 0.2), s * 0.42, color)
			ci.draw_circle(center + Vector2(s * 0.36, -s * 0.2), s * 0.42, color)
			ci.draw_colored_polygon(PackedVector2Array([center + Vector2(-s * 0.76, -s * 0.05), center + Vector2(s * 0.76, -s * 0.05), center + Vector2(0, s * 0.85)]), color)
		"drop":
			ci.draw_circle(center + Vector2(0, s * 0.25), s * 0.55, color)
			ci.draw_colored_polygon(PackedVector2Array([center + Vector2(0, -s * 0.9), center + Vector2(s * 0.52, s * 0.1), center + Vector2(-s * 0.52, s * 0.1)]), color)


## Petite pastille d'état (Force 2, Fêlure 1…) avec infobulle.
static func status_chip(st: String, n: int) -> Control:
	var def: Dictionary = Db.status.get(st, {"name": st, "good": true, "desc": ""})
	var p := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.03, 0.03, 0.05, 0.85)
	sb.border_color = Color("#6fb36a") if def.get("good", true) else Color("#c2574a")
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(10)
	sb.content_margin_left = 8
	sb.content_margin_right = 8
	sb.content_margin_top = 1
	sb.content_margin_bottom = 1
	p.add_theme_stylebox_override("panel", sb)
	p.add_child(label("%s %d" % [def.name, n], label_font(500), 17, PARCH))
	p.tooltip_text = "%s\n%s" % [def.name, str(def.get("desc", "")).replace("{n}", str(n))]
	p.mouse_filter = Control.MOUSE_FILTER_PASS
	return p


static func status_row(st: Dictionary) -> HFlowContainer:
	var row := HFlowContainer.new()
	row.add_theme_constant_override("h_separation", 4)
	row.add_theme_constant_override("v_separation", 4)
	row.alignment = FlowContainer.ALIGNMENT_CENTER
	var keys := st.keys()
	keys.sort()
	for k in keys:
		if int(st[k]) != 0:
			row.add_child(status_chip(k, int(st[k])))
	return row
