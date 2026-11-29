class_name Storage
extends RefCounted
## Sauvegardes durables dans user:// (sous Windows : %APPDATA%\Godot\app_userdata\Grimoire de Vitrail).
## Comme le jeu web : chaque écriture est doublée d'une copie de secours (.bak) ; une sauvegarde
## illisible n'est jamais effacée, on se rabat sur la copie. Écriture atomique (fichier temporaire, puis renommage).
## Code de transfert « GV2-… » identique au jeu web : la progression passe du navigateur au PC et inversement.

const RUN_FILE := "run.json"
const META_FILE := "meta.json"
const BAK := ".bak"
const SCHEMA := 2

static var dir := "user://"


static func _path(name: String) -> String:
	return dir.path_join(name)


static func read_json(name: String) -> Variant:
	for p in [_path(name), _path(name + BAK)]:
		if not FileAccess.file_exists(p):
			continue
		var text := FileAccess.get_file_as_string(p)
		if text.is_empty():
			continue
		var parser := JSON.new()
		if parser.parse(text) == OK and typeof(parser.data) == TYPE_DICTIONARY:
			return parser.data
	return null


static func write_json(name: String, value: Dictionary) -> bool:
	var raw := JSON.stringify(value)
	var ok := true
	for p in [_path(name), _path(name + BAK)]:
		var tmp: String = p + ".tmp"
		var f := FileAccess.open(tmp, FileAccess.WRITE)
		if f == null:
			push_error("Sauvegarde impossible : %s (%s)" % [p, error_string(FileAccess.get_open_error())])
			ok = false
			continue
		f.store_string(raw)
		f.close()
		var err := DirAccess.rename_absolute(tmp, p)
		if err != OK:
			push_error("Sauvegarde impossible : %s (%s)" % [p, error_string(err)])
			ok = false
	return ok


static func drop(name: String) -> void:
	for p in [_path(name), _path(name + BAK)]:
		if FileAccess.file_exists(p):
			DirAccess.remove_absolute(p)


# ------------------------------------------------------------------ méta et partie
static func load_meta() -> MetaState:
	return MetaState.new(read_json(META_FILE))


static func save_meta(meta: MetaState) -> void:
	meta.data.updatedAt = int(Time.get_unix_time_from_system() * 1000)
	write_json(META_FILE, meta.data)


static func has_run() -> bool:
	return load_run(MetaState.new()) != null


## Partie sauvegardée (adaptée si elle vient d'une ancienne version), ou null.
static func load_run(meta: MetaState) -> RunState:
	var raw: Variant = read_json(RUN_FILE)
	if raw == null:
		return null
	var run := RunState.from_save(raw, meta)
	return run


static func save_run(run: RunState) -> void:
	if run == null or run.data.is_empty():
		return
	run.data.rngState = run.rng.get_state()
	run.data.updatedAt = int(Time.get_unix_time_from_system() * 1000)
	write_json(RUN_FILE, run.data)


static func clear_run() -> void:
	drop(RUN_FILE)


# ------------------------------------------------------------------ code de transfert (GV2)
static func _checksum(json: String) -> String:
	var sum := 0
	for i in json.length():
		sum = (sum * 31 + json.unicode_at(i)) & 0xFFFFFFFF
	return _base36(sum)


static func _base36(n: int) -> String:
	if n == 0:
		return "0"
	var digits := "0123456789abcdefghijklmnopqrstuvwxyz"
	var out := ""
	while n > 0:
		out = digits[n % 36] + out
		n /= 36
	return out


static func export_code(meta: MetaState) -> String:
	var data := {"v": SCHEMA, "meta": meta.data, "run": read_json(RUN_FILE)}
	var json := JSON.stringify(data)
	return "GV2-%s-%s" % [_checksum(json), Marshalls.utf8_to_base64(json)]


## Importe un code (du PC ou du jeu web). Renvoie un message d'erreur, ou "" si tout s'est bien passé.
static func import_code(code: String, meta: MetaState) -> String:
	var clean := code.strip_edges().replace(" ", "").replace("\n", "").replace("\r", "").replace("\t", "")
	var re := RegEx.create_from_string("^GV2-([a-z0-9]+)-(.+)$")
	var m := re.search(clean)
	if m == null:
		return "Ce code n’est pas un code de transfert du Grimoire."
	var json := Marshalls.base64_to_utf8(m.get_string(2))
	if json.is_empty() or _checksum(json) != m.get_string(1):
		return "Le code est incomplet ou abîmé. Recopie-le en entier."
	var parser := JSON.new()
	var data: Variant = parser.data if parser.parse(json) == OK else null
	if typeof(data) != TYPE_DICTIONARY:
		return "Le code est incomplet ou abîmé. Recopie-le en entier."
	if typeof(data.get("meta")) == TYPE_DICTIONARY:
		meta.merge_from(data.meta)
		save_meta(meta)
	if typeof(data.get("run")) == TYPE_DICTIONARY:
		var run := RunState.from_save(data.run, meta)
		if run != null:
			save_run(run)
	return ""
