/**
 * Ghost of Tsushima Reverse-Engineered GLSL Shaders
 * Symbols & formulas reconstructed from GhostOfTsushima.exe (.rdata / CFx* / CGrassParameters / CTreeWindPreset / CCloudsSim):
 *  - CFxSky + CCloudsSim + SUN_LIGHT_Z_BIAS + MOON_*
 *  - CGrassParameters + Dual-Frequency GUST_* + CParticleWindSphere displacement
 *  - CTreeWindPreset 3-level hierarchy (Trunk -> Branch -> SubBranch) + CSprigSet translucency
 *  - CFxVolumetric Crepuscular Sun/Moon Rays + CFxFlare + Purkinje Nocturnal Shift
 */

export const SHARED_NOISE_GLSL = /* glsl */ `
  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash12(i + vec2(0.0, 0.0));
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm2(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += amp * valueNoise(p);
      p = rot * p * 2.03 + vec2(17.1, 31.7);
      amp *= 0.5;
    }
    return v;
  }

  float worleyBillow(vec2 p) {
    vec2 n = floor(p);
    vec2 f = fract(p);
    float minD = 1.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 o = vec2(hash12(n + g), hash12(n + g + vec2(37.2, 91.7)));
        vec2 diff = g + o - f;
        minD = min(minD, dot(diff, diff));
      }
    }
    return 1.0 - clamp(sqrt(minD), 0.0, 1.0);
  }

  // Dual-Frequency Gust Wave Sampler (WIND_* + GUST_* + GUST_*_HIGH_FREQ)
  vec3 sampleTsushimaWind(
    vec2 worldXZ,
    float uTime,
    vec2 uWindDir,
    float uWindSpeed,
    float uGustAmplitude,
    float uGustTravelSpeed,
    float uGustDensity,
    float uGustScale,
    float uGustVarianceRate,
    float uGustAmpHF,
    float uGustTravelHF,
    float uGustScaleHF,
    float uGustRotHF
  ) {
    // Low-frequency rolling ocean wave gusts across landscape
    vec2 uvLF = worldXZ / max(1.0, uGustScale) - uWindDir * (uTime * uWindSpeed * uGustTravelSpeed * 0.12);
    float nLF = valueNoise(uvLF * uGustDensity + vec2(uTime * uGustVarianceRate * 0.08, -uTime * 0.05));
    float wavePulse = smoothstep(0.18, 0.88, nLF);
    float gustLF = wavePulse * uGustAmplitude;

    // High-frequency shivering gusts with rotated map
    float cr = cos(uGustRotHF);
    float sr = sin(uGustRotHF);
    vec2 rotDir = vec2(uWindDir.x * cr - uWindDir.y * sr, uWindDir.x * sr + uWindDir.y * cr);
    vec2 uvHF = worldXZ / max(0.5, uGustScaleHF) - rotDir * (uTime * uWindSpeed * uGustTravelHF * 0.25);
    float nHF = valueNoise(uvHF * 2.1 + vec2(0.0, uTime * 0.35));
    float gustHF = (nHF - 0.35) * uGustAmpHF;

    float totalStrength = uWindSpeed * (0.45 + gustLF + gustHF);
    return vec3(uWindDir * totalStrength, wavePulse);
  }
`;

export const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform vec3 uMoonDir;
  uniform vec3 uSunColor;
  uniform vec3 uMoonColor;
  uniform float uSunBrightness;
  uniform float uMoonBrightness;
  uniform float uSunSize;
  uniform float uMoonSize;
  uniform float uSunLightZBias;
  uniform float uCloudDensity;
  uniform float uCloudSpeed;
  uniform float uCloudShadowSharpening;
  uniform float uRayleighStrength;
  uniform float uMieStrength;
  uniform float uMiePhase;
  uniform float uSkyPolarization;
  uniform float uStarEmissiveBias;
  uniform float uOcclusionPass;

  varying vec3 vWorldDir;

  ${SHARED_NOISE_GLSL}

  float hgPhase(float cosTheta, float g) {
    float g2 = g * g;
    return (1.0 - g2) / (4.0 * 3.14159 * pow(max(0.001, 1.0 + g2 - 2.0 * g * cosTheta), 1.5));
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float horizon = clamp(dir.y, -0.15, 1.0);
    float sunElev = uSunDir.y;
    float moonElev = uMoonDir.y;

    float dayFactor = smoothstep(-0.08, 0.22, sunElev);
    float twilightFactor = exp(-pow((sunElev - 0.04) * 5.2, 2.0));
    float nightFactor = 1.0 - smoothstep(-0.18, 0.08, sunElev);

    // Light direction biased by SUN_LIGHT_Z_BIAS ("Makes sunrise/sunset colors more reddish-pink")
    float sunCos = max(-1.0, dot(dir, uSunDir));
    float moonCos = max(-1.0, dot(dir, uMoonDir));

    // Rayleigh atmospheric sky gradient
    vec3 zenithDay = vec3(0.11, 0.34, 0.72);
    vec3 horizonDay = vec3(0.58, 0.76, 0.94);
    vec3 zenithSunset = vec3(0.14, 0.18, 0.42);
    // Reddish-pink horizon tint controlled by SUN_LIGHT_Z_BIAS
    vec3 horizonSunset = mix(vec3(0.95, 0.50, 0.22), vec3(0.96, 0.32, 0.44), clamp(uSunLightZBias, 0.0, 1.0));
    vec3 zenithNight = vec3(0.010, 0.020, 0.055);
    vec3 horizonNight = vec3(0.035, 0.068, 0.145);

    vec3 zenithCol = mix(zenithNight, mix(zenithDay, zenithSunset, twilightFactor), clamp(dayFactor + twilightFactor * 0.8, 0.0, 1.0));
    vec3 horizonCol = mix(horizonNight, mix(horizonDay, horizonSunset, twilightFactor), clamp(dayFactor + twilightFactor * 0.9, 0.0, 1.0));

    float skyCurve = pow(1.0 - clamp(horizon, 0.0, 1.0), mix(2.8, 1.85, twilightFactor));
    vec3 skyCol = mix(zenithCol, horizonCol, skyCurve) * uRayleighStrength;

    // Sky Polarization darkening at 90 degrees from Sun (SKY_POLARIZATION)
    float polAngle = 1.0 - abs(sunCos);
    skyCol *= (1.0 - 0.28 * uSkyPolarization * polAngle * clamp(dir.y, 0.0, 1.0) * dayFactor);

    // Forward Mie Atmospheric Glow around Sun & Moon
    float sunMie = hgPhase(sunCos, uMiePhase) * uMieStrength * smoothstep(-0.14, 0.15, sunElev);
    float moonMie = hgPhase(moonCos, 0.72) * 0.22 * uMoonBrightness * smoothstep(-0.1, 0.12, moonElev);
    vec3 sunGlowTint = mix(uSunColor, vec3(1.0, 0.36, 0.34), twilightFactor * clamp(uSunLightZBias, 0.0, 1.0));
    skyCol += sunGlowTint * sunMie * (1.2 + twilightFactor * 1.4);
    skyCol += uMoonColor * moonMie * 0.42;

    // Sun Disk & Corona (SUN_SIZE / SUN_BRIGHTNESS)
    float sunAngRad = radians(max(0.4, uSunSize * 3.8));
    float sunDisk = smoothstep(cos(sunAngRad * 1.15), cos(sunAngRad * 0.72), sunCos) * smoothstep(-0.08, 0.04, sunElev);
    float sunHalo = pow(max(0.0, sunCos), 36.0) * smoothstep(-0.12, 0.06, sunElev);

    // Moon Disk & Crater Texture (MOON_SIZE / MOON_BRIGHTNESS)
    float moonAngRad = radians(max(0.5, uMoonSize * 4.5));
    float moonDiskMask = smoothstep(cos(moonAngRad * 1.08), cos(moonAngRad * 0.92), moonCos) * smoothstep(-0.05, 0.06, moonElev);
    float moonHalo = pow(max(0.0, moonCos), 56.0) * smoothstep(-0.08, 0.08, moonElev) * 0.34;

    // Compute local UV on Moon disc for lunar craters & maria
    vec3 moonUp = normalize(cross(vec3(0.0, 0.0, 1.0), uMoonDir + vec3(0.001, 0.0, 0.0)));
    vec3 moonRight = cross(uMoonDir, moonUp);
    vec2 moonUV = vec2(dot(dir, moonRight), dot(dir, moonUp)) / max(0.001, sin(moonAngRad));
    float lunarNoise = fbm2(moonUV * 3.8 + vec2(2.4, 1.7));
    float maria = smoothstep(0.38, 0.68, lunarNoise);
    vec3 moonSurface = mix(vec3(0.76, 0.83, 0.94), vec3(1.0, 1.0, 0.98), maria) * uMoonColor * (1.8 + uMoonBrightness * 1.6);

    // Starfield (STAR_EMISSIVE_BIAS) visible at night above horizon
    float stars = 0.0;
    if (nightFactor > 0.05 && dir.y > 0.02) {
      vec2 starGrid = dir.xz / (dir.y + 0.35) * 95.0;
      float h = hash12(floor(starGrid));
      if (h > 0.991) {
        vec2 f = fract(starGrid) - 0.5;
        float d = length(f);
        float twinkle = 0.7 + 0.3 * sin(uTime * 2.5 + h * 120.0);
        stars = smoothstep(0.28, 0.02, d) * twinkle * uStarEmissiveBias;
      }
    }

    // Volumetric Procedural Clouds (CCloudsSim: layered FBM cumulus + directional light self-shadow)
    float cloudCover = 0.0;
    vec3 cloudLitColor = vec3(0.0);
    if (dir.y > 0.015) {
      float planeDist = (1.0 / (dir.y + 0.16));
      vec2 windScroll = vec2(uTime * uCloudSpeed * 0.014, uTime * uCloudSpeed * 0.006);
      vec2 cloudUV = dir.xz * planeDist * 0.58 + windScroll;
      float warp = fbm2(cloudUV * 0.85) * 0.35;
      float fbmMain = fbm2(cloudUV * 1.45 + warp);
      float fbmFine = fbm2(cloudUV * 3.6 - windScroll * 0.7) * 0.32;
      float worley = worleyBillow(cloudUV * 1.9 + warp) * 0.25;
      float cloudNoise = fbmMain * 0.72 + fbmFine + worley;

      float edgeSmooth = mix(0.24, 0.09, clamp(uCloudShadowSharpening, 0.0, 1.0));
      float thresh = 0.72 - uCloudDensity * 0.40;
      cloudCover = smoothstep(thresh, thresh + edgeSmooth, cloudNoise) * smoothstep(0.015, 0.17, dir.y);

      // Directional cloud self-shadow toward Sun/Moon instead of flat center darkening
      vec3 activeLDir = normalize(mix(uMoonDir, uSunDir, clamp(dayFactor + twilightFactor * 0.75, 0.0, 1.0)));
      vec2 sampleStep = activeLDir.xz * 0.12;
      float sunSideNoise = fbm2((cloudUV + sampleStep) * 1.45 + warp) * 0.72 + fbm2((cloudUV + sampleStep) * 3.6) * 0.32;
      float litSide = clamp(0.55 + (cloudNoise - sunSideNoise) * 3.5, 0.0, 1.0);

      float primaryCos = mix(moonCos, sunCos, dayFactor);
      float fwdScatter = pow(max(0.0, primaryCos), 5.0) * 1.45;
      vec3 primaryCol = mix(uMoonColor * 0.82, mix(uSunColor, vec3(1.0, 0.45, 0.34), twilightFactor), clamp(dayFactor + twilightFactor * 0.7, 0.0, 1.0));
      vec3 shadowCol = mix(vec3(0.05, 0.08, 0.15), mix(vec3(0.28, 0.32, 0.44), vec3(0.30, 0.17, 0.26), twilightFactor), dayFactor);
      cloudLitColor = mix(shadowCol, primaryCol * (1.0 + fwdScatter), litSide);
      cloudLitColor += vec3(1.0, 0.38, 0.26) * twilightFactor * (1.0 - litSide * 0.4) * 0.38;
    }

    if (uOcclusionPass > 0.5) {
      // Pass 1: Godrays occlusion emitter mask! Sun/Moon + clear cloud gaps emit crisp volumetric rays.
      float cloudTransmittance = 1.0 - cloudCover * mix(0.55, 0.94, clamp(uCloudShadowSharpening, 0.0, 1.0));
      float wideSunHalo = pow(max(0.0, sunCos), 18.0) * smoothstep(-0.10, 0.08, sunElev);
      float wideMoonHalo = pow(max(0.0, moonCos), 34.0) * smoothstep(-0.08, 0.08, moonElev);
      vec3 sunEmitter = sunGlowTint * (sunDisk * 2.5 + wideSunHalo * 0.95) * cloudTransmittance;
      vec3 moonEmitter = uMoonColor * (moonDiskMask * 1.75 + wideMoonHalo * 0.62) * cloudTransmittance;
      vec3 emitter = mix(moonEmitter, sunEmitter, clamp(dayFactor + twilightFactor * 0.72, 0.0, 1.0));
      gl_FragColor = vec4(emitter, 1.0);
      return;
    }

    vec3 finalSky = skyCol;
    finalSky += vec3(0.85, 0.90, 1.0) * stars * (1.0 - cloudCover * 0.9);
    finalSky += sunGlowTint * (sunDisk * (4.0 + uSunBrightness * 2.5) + sunHalo * 1.25) * (1.0 - cloudCover * 0.82);
    finalSky = mix(finalSky, moonSurface, moonDiskMask * (1.0 - cloudCover * 0.75));
    finalSky += uMoonColor * moonHalo * (1.0 - cloudCover * 0.8);
    finalSky = mix(finalSky, cloudLitColor, cloudCover * 0.92);

    gl_FragColor = vec4(finalSky, 1.0);
  }
`;

export const GRASS_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aOffset;
  attribute vec4 aParams; // x=scaleHeight, y=rotAngle, z=tintNoise, w=isPampas (0 or 1)

  uniform float uTime;
  uniform vec2 uWindDir;
  uniform float uWindSpeed;
  uniform float uGustAmplitude;
  uniform float uGustTravelSpeed;
  uniform float uGustDensity;
  uniform float uGustScale;
  uniform float uGustVarianceRate;
  uniform float uGustAmpHF;
  uniform float uGustTravelHF;
  uniform float uGustScaleHF;
  uniform float uGustRotHF;

  uniform float uGrassHeight;
  uniform float uBaseTilt;
  uniform float uBaseBend;
  uniform float uWindScale;
  uniform float uWindScaleHF;
  uniform vec3 uWindSpherePos;
  uniform float uDispBendScale;
  uniform float uPampasDensity;

  varying float vHeightT;
  varying float vTintNoise;
  varying float vIsPampas;
  varying float vWavePulse;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  ${SHARED_NOISE_GLSL}

  void main() {
    vUv = uv;
    vHeightT = uv.y;
    vTintNoise = aParams.z;
    vIsPampas = aParams.w;

    // Dynamic Pampas culling scale if slider reduces pampas density
    float visibilityScale = 1.0;
    if (vIsPampas > 0.5 && aParams.z > uPampasDensity) {
      visibilityScale = 0.0;
    }

    float h = aParams.x * uGrassHeight * (vIsPampas > 0.5 ? 1.55 : 1.0) * visibilityScale;
    float wScale = (vIsPampas > 0.5 ? 2.8 : 1.0) * visibilityScale;

    vec3 localPos = position;
    localPos.x *= wScale;
    localPos.y *= h;

    // Rotate blade naturally around Y (FACE_WINDWARD blend + random clump angle)
    float windAngle = atan(uWindDir.x, uWindDir.y);
    float ang = mix(aParams.y, windAngle, 0.25);
    float ca = cos(ang), sa = sin(ang);
    vec3 rotPos = vec3(
      localPos.x * ca - localPos.z * sa,
      localPos.y,
      localPos.x * sa + localPos.z * ca
    );

    vec3 worldBase = aOffset;

    // Sample Ghost of Tsushima Dual-Frequency Gust Field
    vec3 windSample = sampleTsushimaWind(
      worldBase.xz, uTime, uWindDir, uWindSpeed,
      uGustAmplitude, uGustTravelSpeed, uGustDensity, uGustScale, uGustVarianceRate,
      uGustAmpHF, uGustTravelHF, uGustScaleHF, uGustRotHF
    );
    vWavePulse = windSample.z;

    float t = clamp(uv.y, 0.0, 1.0);
    float bendFactor = pow(t, 1.65);

    // Base Tilt & Bend (CGrassParameters)
    vec2 leanDir = windSample.xy * uWindScale;
    float flutter = sin(uTime * (4.5 + uWindSpeed * 1.4) + worldBase.x * 1.7 + worldBase.z * 2.1 + aParams.z * 6.28) * 0.14 * uWindScaleHF * uWindSpeed;
    leanDir += vec2(-uWindDir.y, uWindDir.x) * flutter;
    leanDir += normalize(vec2(ca, sa)) * (uBaseTilt + uBaseBend * t);

    // Interactive Hero / Pointer Wind Sphere (CParticleWindSphere + DISPLACEMENT_BEND_SCALE)
    vec2 toBlade = worldBase.xz - uWindSpherePos.xz;
    float dist = length(toBlade);
    float sphereRadius = 4.2;
    if (dist < sphereRadius && dist > 0.001) {
      float push = (1.0 - dist / sphereRadius);
      leanDir += normalize(toBlade) * push * push * uDispBendScale * 2.4;
    }

    vec3 displaced = worldBase + rotPos;
    displaced.x += leanDir.x * bendFactor * h * 0.42;
    displaced.z += leanDir.y * bendFactor * h * 0.42;
    // Slight realistic vertical arc drop when wind bends blade far sideways
    float bendMag = length(leanDir) * bendFactor;
    displaced.y -= clamp(bendMag * bendMag * 0.06 * h, 0.0, h * 0.35);

    vWorldPos = displaced;
    gl_Position = projectionMatrix * viewMatrix * vec4(displaced, 1.0);
  }
`;

export const GRASS_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D tPampasMap;
  uniform vec3 uSunDir;
  uniform vec3 uMoonDir;
  uniform vec3 uSunColor;
  uniform vec3 uMoonColor;
  uniform float uDayFactor;
  uniform float uTwilightFactor;
  uniform float uTranslucencyScale;
  uniform float uOcclusionPass;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying float vHeightT;
  varying float vTintNoise;
  varying float vIsPampas;
  varying float vWavePulse;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    if (vIsPampas > 0.5) {
      vec4 pTex = texture2D(tPampasMap, vUv);
      if (pTex.a < 0.22) discard;

      if (uOcclusionPass > 0.5) {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
      }

      vec3 pBase = pTex.rgb;
      vec3 sunWarm = mix(uSunColor, vec3(1.0, 0.55, 0.36), uTwilightFactor);
      vec3 primaryDir = normalize(mix(uMoonDir, uSunDir, uDayFactor));
      vec3 primaryCol = mix(uMoonColor * 0.55, sunWarm, clamp(uDayFactor + uTwilightFactor * 0.65, 0.0, 1.0));

      vec3 viewDir = normalize(cameraPosition - vWorldPos);
      float backlit = pow(max(0.0, dot(-viewDir, primaryDir)), 3.0);
      float rootAO = mix(0.32, 1.0, smoothstep(0.0, 0.42, vHeightT));

      vec3 pAmbient = mix(vec3(0.035, 0.055, 0.11), vec3(0.18, 0.21, 0.24), uDayFactor);
      vec3 col = pBase * rootAO * (pAmbient + primaryCol * mix(0.48, 0.80, uDayFactor));
      // Silky backlit silver-gold glow on feathery pampas plumes!
      col += primaryCol * pBase * backlit * uTranslucencyScale * 1.45 * smoothstep(0.25, 0.95, vHeightT);

      float dist = length(cameraPosition - vWorldPos);
      float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 1.6));
      col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
      return;
    }

    // Tapered grass blade edge alpha + midrib vein detail
    if (uOcclusionPass > 0.5) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    // Clump color variation (CLUMP_ALT_COLOR_FREQUENCY + emerald to autumn gold tips)
    vec3 rootCol = mix(vec3(0.04, 0.09, 0.03), vec3(0.07, 0.10, 0.04), vTintNoise);
    vec3 tipGreen = mix(vec3(0.20, 0.42, 0.12), vec3(0.56, 0.52, 0.18), smoothstep(0.55, 0.98, vTintNoise));
    vec3 bladeCol = mix(rootCol, tipGreen, pow(vHeightT, 0.85));

    // Wave crest subtle wind-glint sheen (TerrainGrassSpec + wave pulse)
    bladeCol *= (0.85 + vWavePulse * 0.35 * smoothstep(0.3, 1.0, vHeightT));

    // AO_SHORT / AO_TALL root occlusion
    float ao = mix(0.28, 1.0, smoothstep(0.0, 0.55, vHeightT));

    vec3 sunWarm = mix(uSunColor, vec3(1.0, 0.52, 0.30), uTwilightFactor);
    vec3 primaryDir = normalize(mix(uMoonDir, uSunDir, uDayFactor));
    vec3 primaryCol = mix(uMoonColor * 0.48, sunWarm, clamp(uDayFactor + uTwilightFactor * 0.7, 0.0, 1.0));

    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float backlit = pow(max(0.0, dot(-viewDir, primaryDir)), 3.2);
    float diffuse = max(0.25, primaryDir.y * 0.75 + 0.35);

    vec3 ambient = mix(vec3(0.06, 0.11, 0.18), vec3(0.22, 0.30, 0.24), uDayFactor);
    vec3 lit = bladeCol * ao * (ambient + primaryCol * diffuse * 0.95);
    // Subsurface grass blade translucency
    lit += primaryCol * vec3(0.65, 0.88, 0.32) * backlit * uTranslucencyScale * pow(vHeightT, 1.3) * 1.15;

    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 1.6));
    lit = mix(lit, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(lit, 1.0);
  }
`;

export const TREE_SPRIG_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aTreeWeights; // x=trunkW, y=branchW, z=subBranchW, w=phase

  uniform float uTime;
  uniform vec2 uWindDir;
  uniform float uWindSpeed;
  uniform float uGustAmplitude;
  uniform float uGustTravelSpeed;
  uniform float uGustDensity;
  uniform float uGustScale;
  uniform float uGustVarianceRate;
  uniform float uGustAmpHF;
  uniform float uGustTravelHF;
  uniform float uGustScaleHF;
  uniform float uGustRotHF;

  uniform float uTrunkSwayDist;
  uniform float uTrunkSwaySpeed;
  uniform float uBranchSwayDist;
  uniform float uBranchSwaySpeed;
  uniform float uSubBranchSwayDist;
  uniform float uSubBranchSwaySpeed;

  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying float vPhase;

  ${SHARED_NOISE_GLSL}

  void main() {
    vUv = uv;
    vPhase = aTreeWeights.w;

    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec3 windSample = sampleTsushimaWind(
      wp.xz, uTime, uWindDir, uWindSpeed,
      uGustAmplitude, uGustTravelSpeed, uGustDensity, uGustScale, uGustVarianceRate,
      uGustAmpHF, uGustTravelHF, uGustScaleHF, uGustRotHF
    );

    // 3-Level Hierarchical CTreeWindPreset Sway:
    // Level 1: Trunk
    float trunkWave = sin(uTime * uTrunkSwaySpeed + wp.y * 0.25) * 0.5 + 0.5;
    vec2 trunkOff = (windSample.xy * 0.35 + uWindDir * trunkWave) * uTrunkSwayDist * aTreeWeights.x;

    // Level 2: Primary & Secondary Branches
    float brWave = sin(uTime * uBranchSwaySpeed * 1.4 + aTreeWeights.w * 6.28 + wp.x * 0.4);
    vec2 brOff = (windSample.xy * 0.45 + vec2(-uWindDir.y, uWindDir.x) * brWave * 0.45) * uBranchSwayDist * aTreeWeights.y;

    // Level 3: Sub-branches & Leaf Sprig Shimmer
    float subWave = sin(uTime * uSubBranchSwaySpeed * 3.2 + aTreeWeights.w * 12.5 + wp.z * 1.8);
    float subVert = cos(uTime * uSubBranchSwaySpeed * 2.7 + aTreeWeights.w * 9.0);
    vec3 subOff = vec3(
      (windSample.x * 0.25 + subWave * 0.5) * uSubBranchSwayDist * aTreeWeights.z,
      subVert * 0.25 * uSubBranchSwayDist * aTreeWeights.z,
      (windSample.y * 0.25 + subWave * 0.5) * uSubBranchSwayDist * aTreeWeights.z
    );

    wp.xz += trunkOff + brOff;
    wp.xyz += subOff;

    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const TREE_SPRIG_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D tLeafMap;
  uniform vec3 uLeafTintA;
  uniform vec3 uLeafTintB;
  uniform vec3 uSunDir;
  uniform vec3 uMoonDir;
  uniform vec3 uSunColor;
  uniform vec3 uMoonColor;
  uniform float uDayFactor;
  uniform float uTwilightFactor;
  uniform float uTranslucencyScale;
  uniform float uOcclusionPass;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying float vPhase;

  void main() {
    vec4 tex = texture2D(tLeafMap, vUv);
    if (tex.a < 0.38) discard;

    if (uOcclusionPass > 0.5) {
      // Crisp leaf silhouette occludes sun & moon rays so light shafts pierce between leaves!
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    vec3 tint = mix(uLeafTintA, uLeafTintB, fract(vPhase * 3.7));
    vec3 albedo = tex.rgb * tint;

    vec3 sunWarm = mix(uSunColor, vec3(1.0, 0.50, 0.30), uTwilightFactor);
    vec3 primaryDir = normalize(mix(uMoonDir, uSunDir, uDayFactor));
    vec3 primaryCol = mix(uMoonColor * 0.52, sunWarm, clamp(uDayFactor + uTwilightFactor * 0.7, 0.0, 1.0));

    vec3 n = gl_FrontFacing ? vNormalW : -vNormalW;
    float ndl = max(0.0, dot(n, primaryDir)) * 0.65 + 0.35;
    float canopyAO = smoothstep(1.5, 9.0, vWorldPos.y) * 0.45 + 0.55;

    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float backlit = pow(max(0.0, dot(-viewDir, primaryDir)), 2.8);

    vec3 ambient = mix(vec3(0.05, 0.08, 0.14), vec3(0.24, 0.28, 0.30), uDayFactor);
    vec3 col = albedo * canopyAO * (ambient + primaryCol * ndl);
    // Glowing sunlit leaf/sakura subsurface scattering!
    col += albedo * primaryCol * backlit * uTranslucencyScale * 1.45;

    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 1.6));
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(col, 1.0);
  }
`;

export const POSTPROCESS_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const POSTPROCESS_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D tBeauty;
  uniform sampler2D tOcclusion;
  uniform vec2 uLightScreenPos;
  uniform float uLightVisible;
  uniform float uRayStrength;
  uniform float uFlareIntensity;
  uniform vec3 uRayTint;
  uniform float uPurkinjeStrength;
  uniform float uPurkinjeShiftHue;
  uniform float uPurkinjeShiftSat;
  uniform float uNightFactor;
  uniform float uAspect;

  varying vec2 vUv;

  vec3 acesFilmic(vec3 x) {
    float a = 2.51;
    float b = 0.03;
    float c = 2.43;
    float d = 0.59;
    float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  void main() {
    vec3 beauty = texture2D(tBeauty, vUv).rgb;

    // 1. CFxVolumetric Crepuscular Sun & Moon Rays (64-tap screen-space radial raymarch)
    vec3 godrays = vec3(0.0);
    if (uLightVisible > 0.01 && uRayStrength > 0.01) {
      const int SAMPLES = 64;
      vec2 deltaUV = (vUv - uLightScreenPos);
      // Scale step distance so rays spread dramatically across the frame
      vec2 stepUV = deltaUV * (0.92 / float(SAMPLES));
      vec2 coord = vUv;
      float illuminationDecay = 1.0;
      float density = 1.0;
      float decay = 0.968;

      for (int i = 0; i < SAMPLES; i++) {
        coord -= stepUV;
        if (coord.x >= 0.0 && coord.x <= 1.0 && coord.y >= 0.0 && coord.y <= 1.0) {
          vec3 occSample = texture2D(tOcclusion, coord).rgb;
          godrays += occSample * illuminationDecay * 0.048;
        }
        illuminationDecay *= decay;
      }
      godrays *= uRayStrength * uLightVisible;
    }

    // 2. CFxFlare (SUN_FLARE_* / MOON_FLARE_* gentle lens halo & anamorphic streak)
    vec3 flare = vec3(0.0);
    if (uLightVisible > 0.05 && uFlareIntensity > 0.01) {
      vec2 d = (vUv - uLightScreenPos) * vec2(uAspect, 1.0);
      float dist = length(d);
      // Sample center visibility around the light source to attenuate flare when occluded by trunk
      float centerOcc = length(texture2D(tOcclusion, clamp(uLightScreenPos, 0.01, 0.99)).rgb);
      float occFade = clamp(centerOcc * 0.9, 0.0, 1.0);
      float glow = exp(-dist * 5.0) * 0.45;
      float streak = exp(-abs(d.y) * 52.0) * exp(-abs(d.x) * 3.2) * 0.42;
      flare = uRayTint * (glow + streak) * uFlareIntensity * uLightVisible * occFade;
    }

    vec3 hdrCol = beauty + godrays + flare;

    // 3. Purkinje Night Vision Shift (PURKINJE_STRENGTH / PURKINJE_SHIFT_HUE / PURKINJE_SHIFT_SATURATION)
    if (uNightFactor > 0.05 && uPurkinjeStrength > 0.01) {
      float lum = dot(hdrCol, vec3(0.2126, 0.7152, 0.0722));
      float rodWeight = (1.0 - smoothstep(0.04, 0.42, lum)) * uNightFactor * uPurkinjeStrength;
      vec3 scotopicBlue = vec3(0.36, 0.56, 0.92) * lum * 1.25;
      hdrCol = mix(hdrCol, scotopicBlue, clamp(rodWeight * 0.75, 0.0, 0.85));
    }

    // 4. ACES Filmic Tonemapping + Gamma + Subtle Cinema Vignette
    vec3 mapped = acesFilmic(hdrCol);
    mapped = pow(mapped, vec3(1.0 / 2.2));

    float vig = 1.0 - dot(vUv - 0.5, vUv - 0.5) * 0.38;
    mapped *= clamp(vig, 0.72, 1.0);

    gl_FragColor = vec4(mapped, 1.0);
  }
`;
