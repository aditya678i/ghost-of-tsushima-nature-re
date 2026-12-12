import re, pathlib

game_dir = pathlib.Path(r'C:\Users\adity\Downloads\Ghost-of-Tsushima-AnkerGames\Ghost of Tsushima DIRECTORS CUT')
exe = (game_dir / 'GhostOfTsushima.exe').read_bytes()
strs = [s.decode('ascii', 'ignore') for s in re.findall(rb'[\x20-\x7e]{4,180}', exe)]
uniq = sorted(set(strs))

categories = {
    '1_RENDER_PASSES_FX': lambda s: s.startswith('CFx') or s.startswith('FX_'),
    '2_ENGINE_CLASSES_STRUCTS': lambda s: bool(re.fullmatch(r'(?:C|S)[A-Z][A-Za-z0-9_]{2,64}', s)) and any(k in s.lower() for k in ('grass', 'wind', 'gust', 'tree', 'branch', 'sprig', 'leaf', 'leaves', 'flower', 'pampas', 'cloud', 'sky', 'sun', 'moon', 'purkinje', 'flare', 'volfog', 'volumetric', 'particle', 'weather', 'terrain', 'fog', 'bark', 'reed', 'moss', 'water', 'ocean', 'blur', 'bloom', 'exposure', 'shadow')),
    '3_SHADER_DEBUG_LABELS': lambda s: ('::' in s or s.endswith('.dds') or s.endswith('.sprig') or '.hlsl' in s.lower()) and any(k in s.lower() for k in ('sky', 'cloud', 'volfog', 'wind', 'grass', 'tree', 'particle', 'moon', 'sun', 'noise', 'purkinje', 'lut', 'terrain', 'shadow', 'water', 'rain', 'snow', 'fog', 'sprig', 'flare', 'bloom', 'bluenoise', 'brdf', 'calibration')),
    '4_MOON_SUN_SKY_CLOUDS_PURKINJE_VARS': lambda s: bool(re.fullmatch(r'[A-Z][A-Z0-9_]{3,64}', s)) and any(k in s.lower() for k in ('moon', 'sun', 'sky', 'cloud', 'volfog', 'volumetric', 'purkinje', 'rayleigh', 'mie', 'flare', 'star', 'twilight', 'horizon', 'bloom_max_sky', 'bloom_scale_sky', 'bloom_threshold_sky', 'bloom_toe_sky')),
    '5_GRASS_TREE_WIND_GUST_VARS': lambda s: bool(re.fullmatch(r'[A-Z][A-Z0-9_]{3,64}', s)) and any(k in s.lower() for k in ('grass', 'wind', 'gust', 'tree', 'branch', 'subbranch', 'trunk', 'sprig', 'leaf', 'leaves', 'pampas', 'flower', 'foliage', 'translucency', 'clump', 'displacement', 'face_windward', 'ao_short', 'ao_tall')),
    '6_BIOMES_PLANTS_SPRIGS_NAMES': lambda s: any(k in s.lower() for k in ('pampas', 'flower', 'bamboo', 'fern', 'moss', 'reed', 'grass_', 'forest_', 'countryside_', 'azu_', 'kam_', 'izu_', 'toy_', 'otsuna', 'akashima', 'sprig', 'leaftint', 'particlesystem', 'guidingwind')) and len(s) < 60 and ' ' not in s,
    '7_PARTICLE_WEATHER_TERRAIN_VARS': lambda s: bool(re.fullmatch(r'[A-Z][A-Z0-9_]{3,64}', s)) and any(k in s.lower() for k in ('particle', 'weather', 'rain', 'snow', 'wetness', 'puddle', 'terrain_grass', 'terrain_pom', 'fog_'))
}

out_path = pathlib.Path(r'C:\Users\adity\.gemini\antigravity\brain\51466ae8-899d-4a64-b139-c81b8969195e\scratch\got_exact_inventory.txt')
with out_path.open('w', encoding='utf-8') as f:
    for title, fn in categories.items():
        items = [s for s in uniq if fn(s)]
        f.write(f'=== {title} ({len(items)}) ===\n')
        for item in items:
            f.write(f'  {item}\n')
        f.write('\n')

print('Wrote inventory to', out_path)
