class_name Rng
extends RefCounted
## Générateur pseudo-aléatoire mulberry32, identique bit à bit à G.rng du jeu web (js/engine.js).
## Le moteur de règles ne tire jamais au sort ailleurs : une même graine rejoue la même partie.

const MASK := 0xFFFFFFFF

var _state: int = 0


func _init(seed_value: int = 0) -> void:
	_state = seed_value & MASK


## Multiplication 32 bits façon Math.imul (sans débordement des entiers 64 bits de Godot).
static func _imul(a: int, b: int) -> int:
	var lo := (a & 0xFFFF) * b
	var hi := (((a >> 16) & 0xFFFF) * b) & 0xFFFF
	return (lo + (hi << 16)) & MASK


## Nombre réel dans [0, 1[.
func next_float() -> float:
	_state = (_state + 0x6D2B79F5) & MASK
	var t := _state
	t = _imul(t ^ (t >> 15), t | 1)
	t = (t ^ ((t + _imul(t ^ (t >> 7), t | 61)) & MASK)) & MASK
	return float((t ^ (t >> 14)) & MASK) / 4294967296.0


## Élément au hasard d'un tableau (null si vide).
func pick(arr: Array) -> Variant:
	if arr.is_empty():
		return null
	return arr[int(floor(next_float() * arr.size()))]


## Mélange de Fisher-Yates en place, dans le même ordre de tirages que le jeu web. Renvoie le tableau.
func shuffle(arr: Array) -> Array:
	var i := arr.size() - 1
	while i > 0:
		var j := int(floor(next_float() * (i + 1)))
		var tmp: Variant = arr[i]
		arr[i] = arr[j]
		arr[j] = tmp
		i -= 1
	return arr


func get_state() -> int:
	return _state


func set_state(value: int) -> void:
	_state = value & MASK
