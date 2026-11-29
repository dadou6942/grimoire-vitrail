class_name UiTheme
extends RefCounted
## Thème global : polices, infobulles, barres de défilement, dans les couleurs du jeu.


static func build() -> Theme:
	var t := Theme.new()
	t.default_font = Kit.body(500)
	t.default_font_size = 22
	var tip := Kit.panel_style(Kit.GOLD, Color(0.04, 0.03, 0.05, 0.97), 4)
	tip.set_content_margin_all(10)
	t.set_stylebox("panel", "TooltipPanel", tip)
	t.set_font("font", "TooltipLabel", Kit.body(500))
	t.set_font_size("font_size", "TooltipLabel", 20)
	t.set_color("font_color", "TooltipLabel", Kit.PARCH)
	t.set_color("font_color", "Label", Kit.PARCH)
	var grab := StyleBoxFlat.new()
	grab.bg_color = Kit.GOLD_LO
	grab.set_corner_radius_all(4)
	var track := StyleBoxFlat.new()
	track.bg_color = Color(0, 0, 0, 0.35)
	track.set_corner_radius_all(4)
	for cls in ["VScrollBar", "HScrollBar"]:
		t.set_stylebox("grabber", cls, grab)
		t.set_stylebox("grabber_highlight", cls, grab)
		t.set_stylebox("grabber_pressed", cls, grab)
		t.set_stylebox("scroll", cls, track)
	return t
