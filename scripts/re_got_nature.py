import re

exe = r'C:\Users\adity\Downloads\Ghost-of-Tsushima-AnkerGames\Ghost of Tsushima DIRECTORS CUT\GhostOfTsushima.exe'
with open(exe, 'rb') as f:
    data = f.read()

ascii_strs = [m.group(0).decode('ascii') for m in re.finditer(rb'[ -~]{4,350}', data)]

def find_matches(pattern):
    rx = re.compile(pattern, re.I)
    hits = sorted(set(s for s in ascii_strs if rx.search(s)))
    clean = [h for h in hits if not h.startswith('.?AV?$') and not h.startswith('.?AU?$') and 'Windows__C' not in h]
    return clean

sections = {
    '1_GRASS_REEDS': r'(grass|pampas|reed|stealth_grass|lawn|turf|trample|CGrass)',
    '2_WIND_SWAY': r'(wind|gust|sway|flutter|breeze|turbulen|CTreeWind|CFxDebugWind|ParticleWind|Guiding)',
    '3_TREES_LEAVES_PETALS_FLOWERS': r'(leaf|leaves|petal|blossom|sakura|ginkgo|maple|bamboo|canopy|trunk|bark|twig|branch|flower|flora|foliage|moss|fern)',
    '4_SUN_SUNSET_MOON_RAYS': r'(sun|moon|sunset|sunrise|twilight|crepuscular|godray|rayleigh|mie|purkinje|lux|lunar|solar|eclipse|corona|halo|flare|glare)',
    '5_CLOUDS_SKY_VOLFOG_ATMOSPHERE': r'(sky|cloud|volfog|vol_fog|volumetric|atmosphere|scattering|horizon|height_fog|heightfog|fog|haze|mist|aurora|starfield|stars)',
    '6_WEATHER_AMBIENT_PARTICLES': r'(weather|particle|rain|snow|firefly|fireflies|pollen|ash|ember|dust|puddle|wetness|ripple|thunder|lightning|storm)'
}

with open(r'C:\Users\adity\.gemini\antigravity\scratch\got_nature_dump.txt', 'w', encoding='utf-8') as out:
    for name, pat in sections.items():
        clean = find_matches(pat)
        out.write(f'\n==================== {name} (clean={len(clean)}) ====================\n')
        for s in clean:
            out.write(f'  {s}\n')

rtti = sorted(set(m.group(0).decode('ascii') for m in re.finditer(rb'\.\?AV[A-Za-z0-9_@]+', data)))
rx_rtti = re.compile(r'(Fx|Wind|Grass|Sky|Cloud|Vol|Sun|Moon|Particle|Tree|Foliage|Cloth|Weather|Rain|Snow|Fog|Haze|Light|Bloom|Lut|Purkinje|Env|Flora|Water|Shadow|Time|Scatter|Ray|Atmos)', re.I)
rtti_matches = [c for c in rtti if rx_rtti.search(c)]
with open(r'C:\Users\adity\.gemini\antigravity\scratch\got_rtti_dump.txt', 'w', encoding='utf-8') as out:
    out.write(f'Total RTTI: {len(rtti)}, Environment/Render matches: {len(rtti_matches)}\n')
    for c in rtti_matches:
        out.write(f'  {c}\n')

print('Wrote got_nature_dump.txt and got_rtti_dump.txt!')
