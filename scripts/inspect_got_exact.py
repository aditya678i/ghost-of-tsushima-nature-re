import re, pathlib

game_dir = pathlib.Path(r'C:\Users\adity\Downloads\Ghost-of-Tsushima-AnkerGames\Ghost of Tsushima DIRECTORS CUT')
exe = (game_dir / 'GhostOfTsushima.exe').read_bytes()

# Fast one-pass extraction of printable ASCII strings
strs = re.findall(rb'[\x20-\x7e]{4,180}', exe)
decoded = [s.decode('ascii', 'ignore') for s in strs]

print('Total ASCII strings:', len(decoded))

print('\n=== ALL d:\\g1 / SOURCE CODE PATHS IN GhostOfTsushima.exe ===')
src_paths = sorted(set(s for s in decoded if ('d:\\g1' in s.lower() or 'g1\\code' in s.lower() or s.endswith('.cpp') or s.endswith('.h') or s.endswith('.fx') or s.endswith('.hlsl'))))
for s in src_paths:
    print(' ', s)

print('\n=== ALL .dds / .sprig / .tree / .pso / .psarc / .png / .tga / SHADER FILES IN EXE ===')
file_pats = ('.dds', '.sprig', '.tree', '.pso', '.psarc', '.cso', '.hlsl', '.fx', '.tga', '.png', '.sp', '.asset', '.lua')
asset_strs = sorted(set(s for s in decoded if any(s.lower().endswith(ext) for ext in file_pats) or 'shader' in s.lower() and ('.' in s or '/' in s or '\\' in s)))
for s in asset_strs[:250]:
    print(' ', s)

print('\n=== ENGINE CLASSES & STRUCTS (CFx*, CClouds*, CGrass*, CTree*, CWind*, CParticle*, CSprig*, S*Data) ===')
nature_kw = ('grass', 'wind', 'gust', 'tree', 'branch', 'sprig', 'leaf', 'leaves', 'flower', 'pampas', 'cloud', 'sky', 'sun', 'moon', 'purkinje', 'flare', 'volfog', 'volumetric', 'particle', 'weather', 'terrain', 'fog', 'rayleigh', 'mie', 'foliage', 'moss', 'reed', 'bamboo')
classes = sorted(set(
    s for s in decoded
    if re.fullmatch(r'(?:CFx|C|S)[A-Z][A-Za-z0-9_]{2,64}', s)
    and any(kw in s.lower() for kw in nature_kw)
))
for c in classes:
    print(' ', c)

print('\n=== EXACT SHADER / PASS NAMES (snake_case & :: labels) ===')
passes = sorted(set(
    s for s in decoded
    if (('::' in s or '_' in s) and len(s) < 70 and any(kw in s.lower() for kw in ('sky', 'cloud', 'volfog', 'volumetric', 'purkinje', 'moon', 'sun', 'flare', 'wind', 'grass', 'tree', 'branch', 'sprig', 'particle', 'rain', 'snow', 'water', 'terrain', 'fog', 'blur')))
    and not 'window' in s.lower()
))
for p in passes[:220]:
    print(' ', p)

print('\n=== default.pso & PSARC MAGIC ===')
pso = (game_dir / 'default.pso').read_bytes()
print('  default.pso magic:', pso[:24], 'size:', len(pso))
for p in sorted((game_dir / 'cache_pc' / 'psarc').glob('*.psarc'))[:8]:
    hdr = p.read_bytes()[:32]
    print(' ', p.name, 'size=', p.stat().st_size, 'magic=', hdr[:16])
