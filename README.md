# Ghost of Tsushima — Nature, Wind, Grass, Sky & Lighting Reverse Engineering

Reverse-engineering inventory, extracted engine parameters, shader/render pass references, and a Three.js/WebGL prototype built from inspecting **Ghost of Tsushima Director's Cut (PC)** (`GhostOfTsushima.exe`, `default.pso`, and `cache_pc/psarc/*.psarc`).

> **Note:** No copyrighted game binaries, meshes, or textures (`.exe`, `.psarc`, `.pso`, `.dll`) are included in this repository. Only reverse-engineered symbol inventories, parameter descriptions, inspection scripts, and an original WebGL prototype are stored here.

---

## Repository Contents

- [`docs/got_exact_inventory.txt`](./docs/got_exact_inventory.txt) — Categorized full inventory of `CFx*`/`FX_*` render passes, `C*`/`S*` engine classes, GPU shader debug labels (`Sky::*`, `VolFog::*`, `Clouds::*`), biome/foliage identifiers, and wind/sky/moon/grass parameters.
- [`docs/got_nature_dump.txt`](./docs/got_nature_dump.txt) — Grouped raw symbol dump across grass/reeds, wind/sway, trees/leaves/flowers, sun/moon/rays, clouds/sky/volfog, and weather/particles.
- [`docs/got_param_descs.txt`](./docs/got_param_descs.txt) — Developer parameter descriptions recovered directly from `GhostOfTsushima.exe`.
- [`docs/got_foliage_sprig.txt`](./docs/got_foliage_sprig.txt) — Foliage, flower sets, pampas/reed biomes, and `.sprig` asset references.
- [`docs/got_windows_utf8.txt`](./docs/got_windows_utf8.txt) & [`docs/got_rtti_dump.txt`](./docs/got_rtti_dump.txt) — Additional string & RTTI extraction logs.
- [`scripts/`](./scripts/) — Read-only Python scripts used to scan `GhostOfTsushima.exe`, `default.pso`, and `DSAR` `.psarc` archive headers locally.
- [`tsushima-nature-engine/`](./tsushima-nature-engine/) — Experimental Three.js WebGL nature scene implementing dual-frequency wind gusts, swaying grass/pampas reeds, 3-level tree wind sway, sunset/sun rays, and nocturnal moon rays + Purkinje shift.

---

## 1. Original Game Directory Structure (PC Build)

- **Main Engine Binary**: `GhostOfTsushima.exe` (`29,413,840` bytes)
- **Precompiled DX12 Shader Pipelines (PSO Cache)**: `default.pso` (`3,303,180` bytes)
- **3D Meshes Archive (`DSAR` v3.1 DirectStorage GDeflate)**: `cache_pc/psarc/gapack_meshes.psarc`
- **Textures / Bitmaps Archives**: `cache_pc/psarc/gapack_bitmaps_a.psarc` .. `gapack_bitmaps_y.psarc` (+ `gapack_bitmaps_h_armor_0.psarc`, `gapack_bitmaps_h_armor_1.psarc`, `gapack_bitmaps_h_masks.psarc`)
- **Misc Entities / Materials / Foliage Archives**: `cache_pc/psarc/gapack_misc_a.psarc` .. `gapack_misc_y.psarc`
- **Middleware DLLs**: `amd_fidelityfx_dx12.dll`, `GFSDK_SSAO_D3D12.win64.dll`, `dstorage.dll`, `dstoragecore.dll`, `D3D12/D3D12Core.dll`
- **Embedded `.dds` & `.sprig` References inside `.exe`**:
  - `1bluenoisemono64.dds`, `ambspecbrdflut.dds`, `color_calibration.dds`
  - `game.sprig`, `game_e3.sprig`, `beta.sprig`, `pulse.sprig`, `downloaded.sprig`, `common_sound.sprig`, `init_sound.sprig`, `legends_mode_sound.sprig`, `m_lm_training.sprig`, `single_player_sound.sprig`

---

## 2. Internal Engine C++ Paths Recovered (`d:\g1\...`)

- `d:\g1\code\ne\psysnew.cpp` (Particle system)
- `d:\g1\code\ne\mtlprops.cpp` (Material properties)
- `d:\g1\code\ne\water.cpp`, `d:\g1\code\ne\wave.cpp` (Water & waves)
- `d:\g1\code\ne\ambsound.cpp`, `d:\g1\code\ne\soundtweak.cpp` (Ambient & wind audio)
- `d:\g1\code\ne\polycut.cpp` (Cutscene / environment overrides)
- `d:\g1\code\bin\ship_steam.pdb` (PDB reference)
- Compiler string: `Microsoft (R) HLSL Shader Compiler 10.1`

---

## 3. Exact Engine Classes, Shaders & Parameters by Category

### Wind & Rolling Gusts
- **Systems / Passes**: `CFxDebugWind`, `CParticleWindSphere` (`SParticleWindSphereData`), `GuidingWind`, `u_action_guidingwind`, `CLOTH_WIND_FACTOR`, `CLOTH_WIND_MULTIPLIER`, `CLOTH_WIND_VECTOR_LOCAL`, `CLOTH_FLUTTER_WINDSPEED_LIMITS`, `FPWINDK`, `PWINDK`, `Wind Records CPU` / `In` / `Out`
- **Global Wind**: `WIND_DIRECTION`, `WIND_SPEED`, `WIND_VECTOR`, `WIND_SCALE`, `WIND_SCALE_HIGH_FREQ`, `WIND_Z_VELOCITY`, `WIND_AXIS`, `WIND_INNER_RADIUS`, `WIND_OUTER_RADIUS`, `WIND_KIND`, `WIND_TIME_OVERRIDE`
- **Low- & High-Frequency Gusts**: `GUST_AMPLITUDE`, `GUST_TRAVEL_SPEED`, `GUST_DENSITY`, `GUST_MAP_SCALE`, `GUST_VARIANCE_RATE`, `GUST_AMPLITUDE_HIGH_FREQ`, `GUST_TRAVEL_SPEED_HIGH_FREQ`, `GUST_MAP_SCALE_HIGH_FREQ`, `GUST_MAP_ROTATION_HIGH_FREQ`, `GUST_MINIMUM_HIGH_FREQ`, `GUST_SCALE_AMOUNT_HIGH_FREQ`, `GUST_SCALE_RANGE_HIGH_FREQ`, `GUST_OFFSET_OVERRIDE`, `GUST_OFFSET_HIGH_FREQ_OVERRIDE`, `GUST_TIME_OVERRIDE`

### Grass & Pampas Reeds
- **Classes / Buffers / Shader Semantics**:
  - `CGrassParameters` (`SGrassParametersData`), `GRASSK`, `GRASS_KIND`, `GRASS_DEPTH`, `INCLUDE_GRASS_IN_SHADOW_MAP`
  - Vertex/shader attributes: `posGrass_uHeight`, `sWidth_gTilt_gBend_grassk`, `normalFacing_rSideCurve_uWind`, `uVoronoi_uWindPrev_uClumpColor_uHash`
  - GPU buffer: `Grass Indirect Args`
  - Interaction: `PsysGrassDisplacement`, `DISPLACEMENT_BEND_SCALE`, `DISPLACEMENT_SCALE_FOR_GEOM`, `DISPLACEMENT_TWIST_SCALE`, `CAMERA_DISPLACEMENT_*`
- **Blade & Shading Params**: `BASE_WIDTH`, `BASE_TILT`, `BASE_BEND`, `CLUMP_SIZE`, `CLUMP_DENSITY`, `CLUMP_ALT_COLOR_FREQUENCY`, `HEIGHT_CLUMPING`, `FACE_WINDWARD`, `FACE_CLUMP_DIRECTIONAL`, `FACE_CLUMP_OUTWARD`, `AO_SHORT`, `AO_TALL`, `TRANSLUCENCY_SCALE`
- **Terrain Grass Specularity**: `TERRAIN_GRASS_SPEC_NEAR_VALUE`, `TERRAIN_GRASS_SPEC_FAR_VALUE`, `TERRAIN_GRASS_SPEC_FADE_START`, `TERRAIN_GRASS_SPEC_FADE_END`
- **Grass & Pampas Biomes/Assets**: `Izu_pampas`, `Kam_pampas`, `Toy_pampas`, `Pampas`, `Dec_reeds`, `Grass_Green`, `Grass_RedFlower`, `Grass_YellowBrown`, `Kam_dry_grass`, `Countryside_grassland`, `StealthGrass`

### Trees, Bark, Sprigs, Leaves & Flowers
- **Hierarchical Tree Wind**: `CTreeWindPreset` (`STreeWindPresetData`), `TGBRANCHK`, `FTGBRANCHK`, `TRUNKCAPSK`
  - Shader layers: `TreeWind`, `TreeWindTrunk`, `TreeWindBranch`, `TreeWindSubBranch`, `TreeWindHighFreq`, `TreeWindUseOceanWaves`, `TreeWindClampVertsToOcean`
  - Params: `TRUNK_SWAY_*`, `TRUNK_STIFFNESS`, `BRANCH_SWAY_*`, `BRANCH_SWAY_ANGLE_MAXIMUM`, `BRANCH_STIFFNESS`, `SUBBRANCH_SWAY_*`, `SUBBRANCH_SWAY_ANGLE_MAXIMUM`, `SUBBRANCH_STIFFNESS`
- **Bark & Foliage Sprigs**: `CBark` (`SBarkData`), `CSprigSet`, `CSprigStaticSet`, `CSprigDynamicSet`, `EDIT_SPRIG_FILE`, `Leaf`, `Leaves`, `LeafTint`
- **Flowers & Biomes**: `FlowerSet01`..`05`, `Flowers_Vibrant`, `StrawFlowers`, `LotusFlower`, `NGPFlowers`, `Dec_weed_whiteflower`, `Toy_white_flower`, `Dec_fern`, `Dec_moss`, `RiverMoss`, `Toy_moss`, `Forest_Red`, `Forest_Yellow`, `Forest_YellowOrange`, `Forest_Green`, `Forest_Purple`, `Forest_Bamboo`, `Izu_bamboo`, `Kam_bamboo`, `Toy_bamboo`

### Moon, Sun, Sunset, Stars & Purkinje
- **Moon**: `MOON_SIZE`, `MOON_BRIGHTNESS`, `MOON_COLOR`, `MOON_LIGHT_COLOR`, `MOON_EMISSIVE_BIAS`, `MOON_BLUR_MIN`, `MOON_DIRECTIONAL_OVERRIDE`, `MOON_HSV_HUE`, `MOON_HSV_SATURATION`, `MOON_HSV_VALUE`, `MOON_FLARE_INTENSITY`, `MOON_FLARE_SIZE`, `MOON_FLARE_TINT`
- **Sun & Sunset**: `SUN_SIZE`, `SUN_BRIGHTNESS`, `SUN_COLOR`, `SUN_LIGHT_COLOR`, `SUN_EMISSIVE_BIAS`, `SUN_BLUR_MIN`, `SUN_BOUNCE_SCALE`, `SUNRISE_HOUR`, `SUNSET_HOUR`, `TODP_START_SUN_ELEVATION`, `SUN_LIGHT_Z_BIAS`, `SUN_LIGHT_Z_BIAS_FADE_IN_RANGE`, `SUN_LIGHT_Z_BIAS_SMOOTH`, `CFxFlare`, `CFlare` (`SFlareData`), `FX_FLARE`, `SUN_FLARE_INTENSITY`, `SUN_FLARE_SIZE`, `SUN_FLARE_TINT`
- **Stars & Purkinje**: `STAR_EMISSIVE_BIAS`, `PURKINJE_STRENGTH`, `PURKINJE_EXPOSURE`, `PURKINJE_EXPOSURE_MAX`, `PURKINJE_SHIFT_HUE`, `PURKINJE_SHIFT_SATURATION`, `motion_blur_pass2_and_purkinje`

### Sky, Volumetric Clouds, Godrays & VolFog
- **Passes**: `CFxSky`, `CFxShSky`, `CFxSkyIbl`, `CFxVolumetric`, `CFxResolveCloudShadow` (`resolve_cloud_shadow`)
- **Sky LUTs**: `Sky::DeltaE`, `Sky::DeltaJM`, `Sky::DeltaJR`, `Sky::DeltaSM`, `Sky::DeltaSR`, `Sky::E`, `Sky::InscatterCur1/2`, `Sky::J1/J2`, `Sky::LightCloudCur1/2`, `Sky::LightCur1/2`, `Sky::S1/S2`, `copy_sky_lut`, `copy_packed_sky_lut_2d`, `copy_packed_sky_lut_3d`
- **Clouds (`CCloudsSim`)**: `Clouds::NoisePerlin%d`, `Clouds::NoiseWorley%d`, `Clouds Ind Args`, `CLOUD_DENSITY`, `CLOUD_SPEED`, `CLOUD_BILLOW_COARSE`, `CLOUD_BILLOW_FINE`, `CLOUD_FORWARD_SCATTER`, `CLOUD_BACKSCATTER`, `CLOUD_MULTI_SCATTER_STRENGTH`, `CLOUD_MIE_STRENGTH`, `CLOUD_UNDERLIGHTING`, `CLOUD_SHADOW_COLOR`, `CLOUD_EARTH_RADIUS`, `CLOUD_EARTH_RADIUS_PARALLAX`, `CLOUD_BANK_*`, `CLOUD_BREAK_*`, `CLOUD_HIGH_*`
- **VolFog & Crepuscular Rays (`VolFog::*`)**: `VolFog::Final`, `VolFog::Light`, `VolFog::LocalAccum0/1`, `VolFog::ShadowAccum0/1`, `VOLFOG_CLOUD_SHADOW_SHARPENING`, `VOLFOG_CLOUD_SHADOW_LIFT_MIN`, `VOLFOG_RAYLEIGH_*`, `VOLFOG_MIE_STRENGTH`, `VOLFOG_SUN_INTENSITY`, `VOLFOG_EXP_HEIGHT_*`, `VOLFOG_HEIGHT_*`

### Particles, Terrain, Weather & Water
- **Particles**: `CParticleSystemNew`, `CParticleEmitterNew`, `CParticleFragment`, `CParticleFragmentSet`, `CParticleMesh`, `GhostParticleSystem`, `CFxParticle*` passes, `Particle DrawIndirectArgs`, `Particle DrawIndexIndirectArgs`
- **Terrain / Weather / Ocean**: `CTerrain`, `CFxTerrain`, `TERRAIN_POM_*`, `CWeatherMaker`, `CWeatherOverride`, `CWeatherPocket`, `WETNESS_*`, `PUDDLE_*`, `COcean`, `CWorldWater`, `CFxWaterOcean`

---

## Running the Local WebGL Prototype

```bash
cd tsushima-nature-engine
python -m http.server 8000
```
Open `http://localhost:8000/` in your browser.
