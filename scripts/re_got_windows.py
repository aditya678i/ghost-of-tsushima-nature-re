import re

exe = r'C:\Users\adity\Downloads\Ghost-of-Tsushima-AnkerGames\Ghost of Tsushima DIRECTORS CUT\GhostOfTsushima.exe'
with open(exe, 'rb') as f:
    data = f.read()

# Find all strings around key anchor strings in .rdata (e.g. +- 6KB window around parameter groups)
anchors = [
    b'CGrassParameters',
    b'CTreeWindPreset',
    b'GUST_AMPLITUDE',
    b'VOLFOG_CLOUD_SHADOW_SHARPENING',
    b'SUN_LIGHT_Z_BIAS',
    b'MOON_FLARE_INTENSITY',
    b'PURKINJE_SHIFT_HUE',
    b'SKY_POLARIZATION',
    b'CParticleWindSphere',
    b'WeatherMaker',
]

seen_windows = []
for anc in anchors:
    pos = data.find(anc)
    if pos == -1:
        print(f"Anchor {anc} not found")
        continue
    print(f"\n==================== ANCHOR {anc.decode()} at {pos:#x} ====================")
    start = max(0, pos - 2500)
    end = min(len(data), pos + 3500)
    chunk = data[start:end]
    strs = [m.group(0).decode('ascii') for m in re.finditer(rb'[ -~]{4,240}', chunk)]
    for s in strs:
        print("  ", s)
