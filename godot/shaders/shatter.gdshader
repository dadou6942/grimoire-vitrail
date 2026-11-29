// Bris de vitrail : le verre se fend en éclats (Voronoï), qui glissent, pâlissent puis disparaissent
// chacun à son tour. progress va de 0 (intact) à 1 (disparu).
shader_type canvas_item;

uniform float progress : hint_range(0.0, 1.0) = 0.0;
uniform float cells = 7.0;

vec2 hash2(vec2 p) {
	p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
	return fract(sin(p) * 43758.5453);
}

// renvoie (centre de la cellule, distance au bord)
vec3 voronoi(vec2 x) {
	vec2 n = floor(x);
	vec2 f = fract(x);
	vec2 best = vec2(0.0);
	vec2 best_r = vec2(0.0);
	float md = 8.0;
	for (int j = -1; j <= 1; j++)
	for (int i = -1; i <= 1; i++) {
		vec2 g = vec2(float(i), float(j));
		vec2 o = hash2(n + g);
		vec2 r = g + o - f;
		float d = dot(r, r);
		if (d < md) { md = d; best = n + g + o; best_r = r; }
	}
	float edge = 8.0;
	for (int j = -2; j <= 2; j++)
	for (int i = -2; i <= 2; i++) {
		vec2 g = vec2(float(i), float(j));
		vec2 o = hash2(n + g);
		vec2 r = g + o - f;
		if (dot(best_r - r, best_r - r) > 0.00001)
			edge = min(edge, dot(0.5 * (best_r + r), normalize(r - best_r)));
	}
	return vec3(best, edge);
}

void fragment() {
	vec2 grid = UV * vec2(cells, cells * 1.25);
	vec3 v = voronoi(grid);
	vec2 rnd = hash2(v.xy);
	float delay = rnd.x * 0.45;
	float p = clamp((progress - delay) / 0.55, 0.0, 1.0);
	// l'éclat glisse vers le bas et s'écarte du centre
	vec2 dir = normalize(v.xy / vec2(cells, cells * 1.25) - vec2(0.5, 0.45) + vec2(0.001));
	vec2 offset = (dir * 0.06 + vec2(0.0, 0.25 * p)) * p;
	vec4 c = texture(TEXTURE, UV - offset);
	// fêlures dorées qui apparaissent d'abord
	float crack = smoothstep(0.06, 0.0, v.z) * smoothstep(0.0, 0.08, progress);
	c.rgb = mix(c.rgb, vec3(1.0, 0.86, 0.55), crack * (1.0 - p));
	c.rgb += vec3(0.6, 0.55, 0.5) * p * 0.6;
	c.a *= (1.0 - p) * (1.0 - crack * p);
	COLOR = c * COLOR;
}
