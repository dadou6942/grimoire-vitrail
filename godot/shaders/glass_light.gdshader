// Lumière vivante sur un vitrail : un rayon chaud glisse lentement sur le verre,
// les cellules scintillent un peu, le plomb reste sombre.
shader_type canvas_item;

uniform float intensity : hint_range(0.0, 1.0) = 0.35;
uniform float speed = 0.12;
uniform vec4 light_color : source_color = vec4(1.0, 0.92, 0.75, 1.0);
uniform float seed = 0.0;

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void fragment() {
	vec4 c = texture(TEXTURE, UV);
	float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
	// le rayon : une bande diagonale qui traverse le vitrail puis revient
	float t = fract(TIME * speed + seed);
	float band = smoothstep(0.22, 0.0, abs((UV.x + UV.y * 0.6) - (t * 2.6 - 0.5)));
	// scintillement doux par petites zones
	float flicker = 0.92 + 0.08 * sin(TIME * 1.7 + hash(floor(UV * 18.0)) * 6.28);
	float glass = smoothstep(0.06, 0.18, lum); // le plomb (très sombre) n'est pas éclairé
	c.rgb = c.rgb * flicker + light_color.rgb * band * intensity * glass * (0.4 + lum);
	COLOR = c * COLOR;
}
