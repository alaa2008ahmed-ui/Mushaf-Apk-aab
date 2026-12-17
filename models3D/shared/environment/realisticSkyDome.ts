import * as THREE from 'three';

export type LightingPreset = 'day' | 'sunset' | 'night';

export interface RealisticSkySystem {
  group: THREE.Group;
  setPreset: (preset: LightingPreset, lightPos?: THREE.Vector3) => void;
  update: (elapsed: number, cameraPos?: THREE.Vector3) => void;
  horizonColors: Record<LightingPreset, number>;
}

const _defaultSunDirs: Record<LightingPreset, THREE.Vector3> = {
  day: new THREE.Vector3(135, 118, -95).normalize(),
  sunset: new THREE.Vector3(-155, 22, -75).normalize(),
  night: new THREE.Vector3(-95, 132, -165).normalize(),
};

const _moonDir = new THREE.Vector3(-95, 132, -165).normalize();
const _tmpDir = new THREE.Vector3();

function createRadialGlowTexture(
  track: <T extends { dispose: () => void }>(item: T) => T,
  innerHex: string,
  midHex: string
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerHex);
  grad.addColorStop(0.28, midHex);
  grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.06)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return track(tex);
}

function createLunarSurfaceTexture(
  track: <T extends { dispose: () => void }>(item: T) => T
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d')!;

  g.fillStyle = '#edeae0';
  g.fillRect(0, 0, size, size);

  // Dark basaltic lunar maria (organic patches)
  const maria: Array<[number, number, number, number, number]> = [
    [160, 190, 95, 68, 0.24],
    [265, 175, 76, 58, 0.22],
    [220, 290, 110, 74, 0.20],
    [350, 240, 82, 62, 0.23],
    [125, 315, 68, 52, 0.18],
    [390, 155, 58, 44, 0.17],
  ];
  maria.forEach(([cx, cy, rx, ry, alpha]) => {
    const gr = g.createRadialGradient(cx, cy, 4, cx, cy, Math.max(rx, ry));
    gr.addColorStop(0, `rgba(118, 122, 130, ${alpha})`);
    gr.addColorStop(0.7, `rgba(142, 146, 152, ${alpha * 0.55})`);
    gr.addColorStop(1, 'rgba(180, 180, 180, 0)');
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, 0.3, 0, Math.PI * 2);
    g.fill();
  });

  // Craters with soft highland rims
  for (let i = 0; i < 65; i++) {
    const x = ((Math.sin(i * 71.3) * 43758.5) % 1 + 1) % 1 * size;
    const y = ((Math.cos(i * 29.7) * 19432.1) % 1 + 1) % 1 * size;
    const r = 4 + (i % 7) * 3.5;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = 'rgba(130, 134, 142, 0.16)';
    g.fill();
    g.strokeStyle = 'rgba(255, 252, 244, 0.24)';
    g.lineWidth = 1.5;
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return track(tex);
}

const SKY_VERTEX_SHADER = `
  varying vec3 vLocalDir;
  void main() {
    vLocalDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT_SHADER = `
  precision highp float;

  varying vec3 vLocalDir;

  uniform float uTime;
  uniform vec3 uSunDir;
  uniform vec3 uZenithColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uGroundColor;
  uniform vec3 uSunColor;
  uniform vec3 uCloudLitColor;
  uniform vec3 uCloudShadeColor;
  uniform float uNightFactor;
  uniform float uSunsetFactor;
  uniform float uCloudOpacity;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbmClouds(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 5; i++) {
      v += amp * valueNoise(p);
      p = rot * p * 2.06 + vec2(17.3, 9.2);
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vLocalDir);
    vec3 sunDir = normalize(uSunDir);

    // 1. Physically inspired multi-stop atmospheric sky gradient
    float h = clamp(dir.y, 0.0, 1.0);
    float lowBand = pow(1.0 - h, 5.2);
    vec3 sky = mix(uMidColor, uZenithColor, smoothstep(0.06, 0.64, h));
    sky = mix(sky, uHorizonColor, lowBand);

    // Natural sunset: twilight blue overhead with localized golden-apricot glow only toward setting sun
    float sunDot = max(dot(dir, sunDir), 0.0);
    float azimuthGlow = pow(sunDot, 3.4) * pow(1.0 - h, 3.8);
    float lowHorizonWarm = pow(sunDot, 1.6) * pow(1.0 - h, 7.0);
    sky += vec3(1.0, 0.62, 0.25) * (uSunsetFactor * 0.54 * azimuthGlow);
    sky += vec3(0.92, 0.48, 0.34) * (uSunsetFactor * 0.26 * lowHorizonWarm);

    // 2. Solar disc & tight atmospheric Mie corona (day & sunset; lunar sheen at night)
    float mieWide = pow(sunDot, 7.0) * (0.14 + uSunsetFactor * 0.16);
    float mieTight = pow(sunDot, 56.0) * (0.42 + uSunsetFactor * 0.28);
    float sunDiscMask = smoothstep(0.9989, 0.99968, sunDot) * (1.0 - uNightFactor);
    float sunHaloMask = smoothstep(0.9942, 0.9993, sunDot) * (1.0 - uNightFactor * 0.84);

    sky += uSunColor * (mieWide + mieTight) * (1.0 - uNightFactor * 0.78);
    sky = mix(sky, uSunColor * 1.15, sunHaloMask * 0.52);
    sky = mix(sky, vec3(1.0, 0.97, 0.88) * 1.35, sunDiscMask);

    // 3. Subtle Milky Way band & airglow arc in night mode
    if (uNightFactor > 0.01) {
      float galacticPlane = 1.0 - smoothstep(0.0, 0.42, abs(dot(dir, normalize(vec3(0.45, 0.68, -0.58)))));
      float mwNoise = fbmClouds(dir.xz * 4.5 + dir.xy * 2.5);
      float mwMask = galacticPlane * smoothstep(0.32, 0.78, mwNoise) * smoothstep(0.06, 0.35, dir.y);
      sky += vec3(0.10, 0.16, 0.28) * mwMask * uNightFactor * 0.85;
    }

    // 4. Crisp perspective-projected volumetric cumulus + wispy cirrus clouds
    if (dir.y > 0.008) {
      vec2 projUv = dir.xz / (dir.y + 0.14);
      vec2 windDrift = vec2(uTime * 0.010, uTime * 0.0045);

      float cPrimary = fbmClouds(projUv * 0.78 + windDrift);
      float cDetail = fbmClouds(projUv * 2.15 - windDrift * 1.35);
      float cloudDensity = smoothstep(0.47, 0.71, cPrimary * 0.76 + cDetail * 0.28);

      // Directional self-shading toward the sun/moon for crisp cloud relief
      vec2 sunStep = sunDir.xz * 0.08;
      float cShadowSample = fbmClouds((projUv + sunStep) * 0.78 + windDrift);
      float litWeight = clamp(0.56 + (cPrimary - cShadowSample) * 3.6 + pow(sunDot, 5.0) * 0.28, 0.0, 1.0);
      vec3 cloudCol = mix(uCloudShadeColor, uCloudLitColor, litWeight);

      // Crisp warm sunset rim lighting ONLY on sunward cloud edges (no full-sky orange smear)
      float edgeMask = clamp(1.0 - cloudDensity * 0.65, 0.0, 1.0);
      cloudCol += uSunColor * (uSunsetFactor * 0.22 * pow(sunDot, 5.0) * edgeMask);

      // High-altitude wispy cirrus streaks
      vec2 cirrusUv = vec2(projUv.x * 0.45, projUv.y * 1.75) + windDrift * 1.5;
      float cirrus = smoothstep(0.58, 0.82, fbmClouds(cirrusUv * 1.5)) * 0.32;

      float skyCloudMask = smoothstep(0.01, 0.16, dir.y);
      float combinedCloud = clamp(max(cloudDensity, cirrus) * skyCloudMask * uCloudOpacity, 0.0, 0.94);
      sky = mix(sky, cloudCol, combinedCloud);
    }

    // Above horizon: thin atmospheric mist band; below horizon: earthy ground color fail-safe
    float horizonBlend = 1.0 - smoothstep(0.0, 0.028, max(dir.y, 0.0));
    sky = mix(sky, uHorizonColor, horizonBlend * step(0.0, dir.y));
    float belowMask = smoothstep(-0.002, -0.04, dir.y);
    vec3 lowerColor = mix(uHorizonColor, uGroundColor, belowMask);
    sky = mix(sky, lowerColor, step(dir.y, 0.0));

    gl_FragColor = vec4(sky, 1.0);
  }
`;

const STAR_VERTEX_SHADER = `
  attribute float aSize;
  attribute float aPhase;
  varying vec3 vColor;
  varying float vPhase;
  void main() {
    vColor = color;
    vPhase = aPhase;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * (420.0 / max(-mvPos.z, 1.0)), 1.5, 6.5);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const STAR_FRAGMENT_SHADER = `
  precision mediump float;
  uniform float uTime;
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vPhase;
  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    float core = smoothstep(0.5, 0.04, dist);
    float twinkle = 0.72 + 0.28 * sin(uTime * 1.85 + vPhase);
    float alpha = core * core * twinkle * uOpacity;
    gl_FragColor = vec4(vColor, alpha);
  }
`;

export function createRealisticSkyDome(
  track: <T extends { dispose: () => void }>(item: T) => T,
  radius = 680
): RealisticSkySystem {
  const group = new THREE.Group();
  group.name = 'realisticSkyDomeGroup';

  const horizonColors: Record<LightingPreset, number> = {
    day: 0xd0e6fa,
    sunset: 0xb88678,
    night: 0x0e1b33,
  };

  // 1. Atmospheric Scattering Sky Dome + Animated Volumetric Clouds + Sun
  const skyGeo = track(new THREE.SphereGeometry(radius, 40, 28));
  const skyUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: _defaultSunDirs.day.clone() },
    uZenithColor: { value: new THREE.Color(0x1858b4) },
    uMidColor: { value: new THREE.Color(0x5ca3e6) },
    uHorizonColor: { value: new THREE.Color(horizonColors.day) },
    uGroundColor: { value: new THREE.Color(0xa88f6e) },
    uSunColor: { value: new THREE.Color(0xfff4cf) },
    uCloudLitColor: { value: new THREE.Color(0xffffff) },
    uCloudShadeColor: { value: new THREE.Color(0xa9c0dc) },
    uNightFactor: { value: 0 },
    uSunsetFactor: { value: 0 },
    uCloudOpacity: { value: 0.84 },
  };

  const skyMat = track(
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
  );
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.frustumCulled = false;
  skyMesh.renderOrder = -100;
  group.add(skyMesh);

  // 2. Twinkling Multi-Color Pinpoint Starfield (1,200 stars)
  const starCount = 1200;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);
  const starPhases = new Float32Array(starCount);
  const starRadius = radius * 0.94;
  const cTmp = new THREE.Color();

  for (let i = 0; i < starCount; i++) {
    const u = ((Math.sin(i * 12.9898 + 4.1414) * 43758.5453) % 1 + 1) % 1;
    const v = ((Math.cos(i * 78.233 + 1.732) * 28471.31) % 1 + 1) % 1;
    const theta = u * Math.PI * 2;
    const phi = 0.08 + Math.pow(v, 0.82) * (Math.PI * 0.44);

    starPositions[i * 3] = Math.cos(theta) * Math.cos(phi) * starRadius;
    starPositions[i * 3 + 1] = Math.sin(phi) * starRadius;
    starPositions[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * starRadius;

    // Subtle natural stellar color temperatures (blue-white, pure white, warm gold)
    const tempRoll = i % 10;
    if (tempRoll < 3) cTmp.setHex(0xcfe4ff);
    else if (tempRoll < 8) cTmp.setHex(0xffffff);
    else cTmp.setHex(0xffe8b8);

    starColors[i * 3] = cTmp.r;
    starColors[i * 3 + 1] = cTmp.g;
    starColors[i * 3 + 2] = cTmp.b;

    starSizes[i] = 1.6 + ((i * 17) % 10) * 0.24;
    starPhases[i] = (i * 0.6180339) % (Math.PI * 2);
  }

  const starGeo = track(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));

  const starUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
  };
  const starMat = track(
    new THREE.ShaderMaterial({
      uniforms: starUniforms,
      vertexShader: STAR_VERTEX_SHADER,
      fragmentShader: STAR_FRAGMENT_SHADER,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    })
  );
  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.frustumCulled = false;
  starPoints.renderOrder = -95;
  starPoints.visible = false;
  group.add(starPoints);

  // 3. Textured 3D Luminous Moon + Soft Atmospheric Moonlight Halo
  const moonGroup = new THREE.Group();
  const moonDist = radius * 0.86;
  moonGroup.position.copy(_moonDir).multiplyScalar(moonDist);

  const lunarTex = createLunarSurfaceTexture(track);
  const moonMat = track(
    new THREE.MeshStandardMaterial({
      map: lunarTex,
      color: 0xfaf6e8,
      emissive: 0xdbeafe,
      emissiveMap: lunarTex,
      emissiveIntensity: 0.92,
      roughness: 0.85,
      metalness: 0.0,
      fog: false,
    })
  );
  const moonSphere = new THREE.Mesh(track(new THREE.SphereGeometry(radius * 0.026, 24, 18)), moonMat);
  moonSphere.frustumCulled = false;
  moonSphere.renderOrder = -90;

  const haloTex = createRadialGlowTexture(
    track,
    'rgba(244, 248, 255, 0.72)',
    'rgba(186, 214, 255, 0.24)'
  );
  const moonHaloMat = track(
    new THREE.SpriteMaterial({
      map: haloTex,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    })
  );
  const moonHalo = new THREE.Sprite(moonHaloMat);
  moonHalo.scale.setScalar(radius * 0.14);
  moonHalo.frustumCulled = false;
  moonHalo.renderOrder = -92;

  moonGroup.add(moonHalo, moonSphere);
  moonGroup.visible = false;
  group.add(moonGroup);

  const setPreset = (preset: LightingPreset, lightPos?: THREE.Vector3) => {
    if (lightPos && lightPos.lengthSq() > 0.01 && preset !== 'night') {
      _tmpDir.copy(lightPos).normalize();
      const minElev = preset === 'sunset' ? 0.13 : 0.24;
      if (_tmpDir.y < minElev) _tmpDir.y = minElev;
      _tmpDir.normalize();
      skyUniforms.uSunDir.value.copy(_tmpDir);
    } else {
      skyUniforms.uSunDir.value.copy(_defaultSunDirs[preset]);
    }

    if (preset === 'day') {
      skyUniforms.uZenithColor.value.setHex(0x1858b4);
      skyUniforms.uMidColor.value.setHex(0x5ca3e6);
      skyUniforms.uHorizonColor.value.setHex(horizonColors.day);
      skyUniforms.uGroundColor.value.setHex(0xa88f6e);
      skyUniforms.uSunColor.value.setHex(0xfff3c4);
      skyUniforms.uCloudLitColor.value.setHex(0xffffff);
      skyUniforms.uCloudShadeColor.value.setHex(0xa9c0dc);
      skyUniforms.uNightFactor.value = 0;
      skyUniforms.uSunsetFactor.value = 0;
      skyUniforms.uCloudOpacity.value = 0.84;

      starPoints.visible = false;
      starUniforms.uOpacity.value = 0;
      moonGroup.visible = false;
    } else if (preset === 'sunset') {
      skyUniforms.uZenithColor.value.setHex(0x132b57);
      skyUniforms.uMidColor.value.setHex(0x4b6b99);
      skyUniforms.uHorizonColor.value.setHex(horizonColors.sunset);
      skyUniforms.uGroundColor.value.setHex(0x3d302a);
      skyUniforms.uSunColor.value.setHex(0xffb35c);
      skyUniforms.uCloudLitColor.value.setHex(0xffdfb8);
      skyUniforms.uCloudShadeColor.value.setHex(0x3b4261);
      skyUniforms.uNightFactor.value = 0.18;
      skyUniforms.uSunsetFactor.value = 1.0;
      skyUniforms.uCloudOpacity.value = 0.86;

      starPoints.visible = true;
      starUniforms.uOpacity.value = 0.22;
      moonGroup.visible = true;
      moonMat.emissiveIntensity = 0.50;
      moonHaloMat.opacity = 0.32;
    } else {
      skyUniforms.uZenithColor.value.setHex(0x020611);
      skyUniforms.uMidColor.value.setHex(0x0a1630);
      skyUniforms.uHorizonColor.value.setHex(horizonColors.night);
      skyUniforms.uGroundColor.value.setHex(0x141720);
      skyUniforms.uSunColor.value.setHex(0xcbe0ff);
      skyUniforms.uCloudLitColor.value.setHex(0x4c628a);
      skyUniforms.uCloudShadeColor.value.setHex(0x13203b);
      skyUniforms.uNightFactor.value = 1.0;
      skyUniforms.uSunsetFactor.value = 0;
      skyUniforms.uCloudOpacity.value = 0.44;

      starPoints.visible = true;
      starUniforms.uOpacity.value = 0.96;
      moonGroup.visible = true;
      moonMat.emissiveIntensity = 0.96;
      moonHaloMat.opacity = 0.88;
    }
  };

  const update = (elapsed: number, cameraPos?: THREE.Vector3) => {
    const t = elapsed % 3600;
    skyUniforms.uTime.value = t;
    starUniforms.uTime.value = t;
    if (cameraPos) {
      group.position.set(cameraPos.x, 0, cameraPos.z);
    }
  };

  return {
    group,
    setPreset,
    update,
    horizonColors,
  };
}
