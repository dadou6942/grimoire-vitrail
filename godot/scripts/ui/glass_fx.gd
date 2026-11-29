class_name GlassFx
extends RefCounted
## Matériaux des vitraux : lumière vivante (shaders/glass_light) et bris (shaders/shatter).

static var _light: Shader
static var _shatter: Shader


static func light_material(intensity: float = 0.35) -> ShaderMaterial:
	if _light == null:
		_light = load("res://shaders/glass_light.gdshader")
	var m := ShaderMaterial.new()
	m.shader = _light
	m.set_shader_parameter("intensity", intensity)
	m.set_shader_parameter("seed", randf())
	return m


static func shatter_material() -> ShaderMaterial:
	if _shatter == null:
		_shatter = load("res://shaders/shatter.gdshader")
	var m := ShaderMaterial.new()
	m.shader = _shatter
	m.set_shader_parameter("progress", 0.0)
	return m
