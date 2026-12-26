// RAKA AND THE WAKING VALLEY
// One connected open world: village -> pinewood -> lake -> cave ruins -> summit gate.
// World rule: the valley sleeps in frozen dusk. Lighting each of the 5 shrine
// lanterns thaws and blooms its region (ice melts, colour returns, warm light
// spreads) and opens the route onward to the Summit Gate.
(function () {
'use strict';
var SHOT = new URLSearchParams(location.search).get('shot') || '';
var SEED = 20261224;
function rng() { SEED = (SEED * 1664525 + 1013904223) >>> 0; return SEED / 4294967296; }
function rr(a, b) { return a + rng() * (b - a); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function smooth(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
function dist2(ax, az, bx, bz) { var dx = ax - bx, dz = az - bz; return Math.sqrt(dx * dx + dz * dz); }

// ---------- renderer / scene / camera ----------
var canvas = document.getElementById('c');
var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
var scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xa8c8e8, 80, 230);
var camera = new THREE.PerspectiveCamera(55, 1, 0.1, 420);
function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize); resize();

// dusk sky dome: deep blue above, apricot band at the horizon (one warm source)
(function sky() {
  var cv = document.createElement('canvas'); cv.width = 32; cv.height = 512;
  var g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#1663c4'); gr.addColorStop(0.42, '#3f9be0');
  gr.addColorStop(0.68, '#bfe0f2'); gr.addColorStop(0.86, '#ffe0ae');
  gr.addColorStop(1, '#fff0c8');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 512);
  var tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  var dome = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false }));
  scene.add(dome);
  // low sun disc + early stars
  var sun = new THREE.Mesh(new THREE.CircleGeometry(13, 32),
    new THREE.MeshBasicMaterial({ color: 0xffd9a0, fog: false }));
  sun.position.set(-150, 74, -240); sun.lookAt(0, 10, 0); scene.add(sun);
  var moon = new THREE.Mesh(new THREE.CircleGeometry(11, 32),
    new THREE.MeshBasicMaterial({ color: 0xf6efdc, fog: false }));
  moon.position.set(-46, 122, -250); moon.visible=false; moon.lookAt(0, 8, 0); scene.add(moon);
  var moonHalo = new THREE.Mesh(new THREE.CircleGeometry(21, 32),
    new THREE.MeshBasicMaterial({ color: 0xcfd8ff, fog: false, transparent: true, opacity: 0.22 }));
  moonHalo.position.set(-46, 122, -252); moonHalo.visible=false; moonHalo.lookAt(0, 8, 0); scene.add(moonHalo);
  var starGeo = new THREE.BufferGeometry(), pts = [];
  for (var i = 0; i < 420; i++) {
    var th = rng() * Math.PI * 2, ph = rr(0.12, 1.15);
    pts.push(Math.sin(ph) * Math.cos(th) * 285, Math.cos(ph) * 285, Math.sin(ph) * Math.sin(th) * 285);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial(
    { color: 0xfff4d6, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.0 })));
  // puffy dawn clouds
  for (var ci2 = 0; ci2 < 16; ci2++) {
    var cg = new THREE.Group();
    var cx3 = rr(-190, 190), cy3 = rr(52, 92), cz3 = rr(-210, 60);
    for (var cp2 = 0; cp2 < 5; cp2++) {
      var puff = new THREE.Mesh(new THREE.SphereGeometry(rr(5, 11), 12, 9),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88, fog: false }));
      puff.position.set(cp2 * rr(5, 8) - 14, rr(-1.5, 1.5), rr(-2, 2)); puff.scale.y = 0.42; cg.add(puff);
    }
    cg.position.set(cx3, cy3, cz3); scene.add(cg);
  }
})();

var hemi = new THREE.HemisphereLight(0xd8ecff, 0x7a9a6e, 1.05); scene.add(hemi);
var sunLight = new THREE.DirectionalLight(0xffe2b0, 2.6);
sunLight.position.set(-55, 62, -80); sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.left = -85; sunLight.shadow.camera.right = 85;
sunLight.shadow.camera.top = 85; sunLight.shadow.camera.bottom = -85;
sunLight.shadow.camera.far = 260; sunLight.shadow.bias = -0.0006;
scene.add(sunLight);
scene.add(new THREE.AmbientLight(0xcfe4ff, 0.35));

// ---------- small builders ----------
function mat(color, opt) {
  var m = new THREE.MeshStandardMaterial({ color: color, roughness: 0.88, metalness: 0.02 });
  if (opt) for (var k in opt) { if (k === 'emissive') m.emissive.setHex(opt[k]); else m[k] = opt[k]; }
  return m;
}
function part(parent, geo, material, x, y, z) {
  var m = new THREE.Mesh(geo, material);
  m.position.set(x || 0, y || 0, z || 0);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}
function labelSprite(text, scale, fg, bg) {
  var cv = document.createElement('canvas'); cv.width = 512; cv.height = 112;
  var g = cv.getContext('2d');
  g.fillStyle = bg || 'rgba(26,22,48,0.72)';
  var w = Math.min(500, 44 + text.length * 27);
  g.beginPath(); g.roundRect((512 - w) / 2, 18, w, 72, 34); g.fill();
  g.strokeStyle = 'rgba(255,215,110,0.9)'; g.lineWidth = 4; g.stroke();
  g.fillStyle = fg || '#fff3d0'; g.font = '800 44px Georgia,serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 56);
  var tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(3.9 * (scale || 1), 0.85 * (scale || 1), 1);
  return sp;
}

// ---------- world layout ----------
var REGIONS = [
  { name: 'Ember Village', x: 0, z: 40 },
  { name: 'Pinewood', x: -13, z: 10 },
  { name: 'Mirror Lake', x: 16, z: -8 },
  { name: 'Cave Ruins', x: -13, z: -32 },
  { name: 'Summit Gate', x: 0, z: -52 }
];
var LANTERN_POS = [[7, 31], [-4, 15], [16, -8], [-11, -30], [3.4, -48]];
var ROUTE = [[0, 47], [5, 38], [7, 31], [2, 23], [-4, 15], [-3, 6], [3, -2],
  [6, -8], [16, -8], [8, -17], [-2, -24], [-11, -30], [-6, -40], [0, -46], [0, -55]];
var state = {
  talked: false, jellies: 0, lanterns: [false, false, false, false, false],
  wardenDown: false, gateOpen: false, seeds: 0, hp: 100, maxHp: 100, startTime: performance.now(),
  finished: false, objective: 0,
  landmarks: {}, talkedTo: {}, rodeCart: false, dist: 0, speedKmh: 0
};
function landmarkCount() { return Object.keys(state.landmarks).length; }
function litCount() { return state.lanterns.filter(Boolean).length; }

// thaw factor at a point: 0 frozen, 1 blooming (lit lanterns warm a wide radius)
function thawAt(x, z) {
  var t = 0.16 * smooth(1 - dist2(x, z, 0, 40) / 22); // village hearths keep a little warmth
  for (var i = 0; i < 5; i++) {
    if (!state.lanterns[i]) continue;
    var d = dist2(x, z, LANTERN_POS[i][0], LANTERN_POS[i][1]);
    t = Math.max(t, smooth(1 - d / 30));
  }
  return clamp(t, 0, 1);
}

// ---------- ground with thawing vertex colours ----------
var groundGeo = new THREE.PlaneGeometry(190, 190, 110, 110);
groundGeo.rotateX(-Math.PI / 2);
var FROZEN = new THREE.Color(0x93a9d8), BLOOM = new THREE.Color(0x2f8a3e),
    BLOOM2 = new THREE.Color(0x53b84a), ROCK = new THREE.Color(0x6a6e96),
    SAND = new THREE.Color(0xe3b96e), tmpC = new THREE.Color();
function paintGround() {
  var pos = groundGeo.attributes.position, colors = new Float32Array(pos.count * 3);
  for (var i = 0; i < pos.count; i++) {
    var x = pos.getX(i), z = pos.getZ(i);
    var t = thawAt(x, z);
    tmpC.copy(FROZEN).lerp((Math.sin(x * 0.55) + Math.cos(z * 0.5) > 0.4) ? BLOOM2 : BLOOM, t);
    var rockiness = smooth((dist2(x, z, -18, -34) < 16 ? 1 - dist2(x, z, -18, -34) / 16 : 0)) * 0.7
      + smooth(clamp((-z - 44) / 18, 0, 1)) * 0.55
      + smooth(clamp((Math.sqrt(x * x + z * z) - 62) / 26, 0, 1)) * 0.8;
    tmpC.lerp(ROCK, clamp(rockiness, 0, 0.85));
    var lakeD = dist2(x, z, 16, -8);
    if (lakeD < 14.5) tmpC.lerp(SAND, smooth(1 - Math.abs(lakeD - 12.6) / 2.4) * 0.8);
    var patch = Math.sin(x * 0.32 + Math.sin(z * 0.21) * 2.1) * Math.cos(z * 0.27 + Math.sin(x * 0.19) * 1.7);
    tmpC.offsetHSL(patch * 0.012, patch * 0.05, patch * 0.035);
    var n = 0.9 + 0.16 * Math.abs(Math.sin(x * 12.9898 + z * 78.233));
    colors[i * 3] = tmpC.r * n; colors[i * 3 + 1] = tmpC.g * n; colors[i * 3 + 2] = tmpC.b * n;
  }
  groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  groundGeo.attributes.color.needsUpdate = true;
}
paintGround();
var ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
ground.receiveShadow = true; scene.add(ground);

// route path: sandy ribbon segments + stepping stones, always readable
(function path() {
  var pathMat = mat(0xbfa071);
  for (var i = 0; i < ROUTE.length - 1; i++) {
    var a = ROUTE[i], b = ROUTE[i + 1];
    var len = dist2(a[0], a[1], b[0], b[1]);
    var seg = new THREE.Mesh(new THREE.PlaneGeometry(2.2, len + 1.6), pathMat);
    seg.rotation.x = -Math.PI / 2;
    seg.rotation.z = Math.atan2(b[0] - a[0], b[1] - a[1]);
    seg.position.set((a[0] + b[0]) / 2, 0.04, (a[1] + b[1]) / 2);
    seg.receiveShadow = true; scene.add(seg);
    var steps = Math.floor(len / 2.2);
    for (var s = 0; s <= steps; s++) {
      var t = steps ? s / steps : 0;
      var st = part(scene, new THREE.CylinderGeometry(rr(0.42, 0.6), rr(0.5, 0.68), 0.14, 7),
        mat(0x9a93a8), a[0] + (b[0] - a[0]) * t + rr(-0.5, 0.5), 0.07, a[1] + (b[1] - a[1]) * t + rr(-0.5, 0.5));
      st.rotation.y = rng() * 3;
    }
  }
})();

// mountain ring + summit backdrop, snow caps that stay white
(function mountains() {
  var rockM = mat(0x848bb4, { flatShading: true }),
      rockFar = mat(0x5d6494, { flatShading: true }),
      rockNear = mat(0x6d739e, { flatShading: true }),
      snowM = mat(0xf8faff, { flatShading: true, emissive: 0x8d9cc8, emissiveIntensity: 0.38 });
  // far ridge ring behind the near one: layered silhouettes, not single cones
  for (var fi = 0; fi < 24; fi++) {
    var fang = (fi / 24) * Math.PI * 2 + 0.13 + rr(-0.05, 0.05);
    var frad = rr(122, 140), fh = rr(30, 46);
    var fm2 = part(scene, new THREE.ConeGeometry(rr(24, 34), fh, 7), rockFar,
      Math.cos(fang) * frad, fh / 2 - 3, Math.sin(fang) * frad - 8);
    fm2.rotation.y = rng() * 3; fm2.castShadow = false;
    var fcap = part(scene, new THREE.ConeGeometry(rr(8, 12), fh * 0.36, 7), snowM,
      fm2.position.x, fh - 3 - fh * 0.18, fm2.position.z);
    fcap.rotation.y = fm2.rotation.y; fcap.castShadow = false;
  }
  for (var i = 0; i < 30; i++) {
    var ang = (i / 30) * Math.PI * 2 + rr(-0.06, 0.06);
    var rad = rr(92, 112), h = rr(16, 30);
    var x = Math.cos(ang) * rad, z = Math.sin(ang) * rad - 6;
    var m = part(scene, new THREE.ConeGeometry(rr(15, 24), h, 6), i % 2 ? rockNear : rockM, x, h / 2 - 2, z);
    m.rotation.y = rng() * 3; m.castShadow = false;
    var cap = part(scene, new THREE.ConeGeometry(rr(5.5, 8.5), h * 0.34, 6), snowM, x, h - 2 - h * 0.17, z);
    cap.rotation.y = m.rotation.y; cap.castShadow = false;
  }
  // twin summit peaks framing the gate
  [[-19, -72, 34], [20, -74, 38], [0, -86, 46]].forEach(function (p) {
    var m = part(scene, new THREE.ConeGeometry(17, p[2], 6), rockM, p[0], p[2] / 2 - 2, p[1]);
    m.castShadow = false;
    var cap = part(scene, new THREE.ConeGeometry(6.4, p[2] * 0.34, 6), snowM, p[0], p[2] - 2 - p[2] * 0.17, p[1]);
    cap.castShadow = false;
  });
})();

// ---------- vegetation that changes with thaw ----------
var regionFoliage = [], flowerGroups = [], snowPatches = [];
for (var ri = 0; ri < 5; ri++) {
  regionFoliage.push(mat(0x7e93b4, { flatShading: true }));
  var fg = new THREE.Group(); fg.visible = false; scene.add(fg); flowerGroups.push(fg);
}
var trunkMat = mat(0x6b4630);
function pine(x, z, s, region) {
  var g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s);
  g.rotation.y = rng() * Math.PI * 2; scene.add(g);
  part(g, new THREE.CylinderGeometry(0.22, 0.34, 1.7, 7), trunkMat, 0, 0.85, 0);
  var fm = regionFoliage[region];
  part(g, new THREE.ConeGeometry(1.75, 3.1, 8), fm, 0, 3.0, 0);
  part(g, new THREE.ConeGeometry(1.35, 2.6, 8), fm, 0, 4.7, 0);
  part(g, new THREE.ConeGeometry(0.9, 2.0, 8), fm, 0, 6.2, 0);
  var snow = part(g, new THREE.ConeGeometry(0.55, 0.9, 8), mat(0xf4f7ff, { flatShading: true }), 0, 6.9, 0);
  snowPatches.push({ mesh: snow, region: region });
  return g;
}
function roundTree(x, z, s, region) {
  var g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
  part(g, new THREE.CylinderGeometry(0.26, 0.42, 2.4, 7), trunkMat, 0, 1.2, 0);
  var fm = regionFoliage[region];
  part(g, new THREE.IcosahedronGeometry(1.9, 1), fm, 0, 3.9, 0);
  part(g, new THREE.IcosahedronGeometry(1.3, 1), fm, 1.15, 3.1, 0.4);
  part(g, new THREE.IcosahedronGeometry(1.15, 1), fm, -1.1, 3.3, -0.35);
  return g;
}
function nearestRegion(x, z) {
  var best = 0, bd = 1e9;
  REGIONS.forEach(function (r, i) { var d = dist2(x, z, r.x, r.z); if (d < bd) { bd = d; best = i; } });
  return best;
}
function clearOfRoute(x, z, pad) {
  for (var i = 0; i < ROUTE.length; i++) if (dist2(x, z, ROUTE[i][0], ROUTE[i][1]) < pad) return false;
  for (var li2 = 0; li2 < 5; li2++) if (dist2(x, z, LANTERN_POS[li2][0], LANTERN_POS[li2][1]) < 8) return false;
  if (dist2(x, z, 4, 25) < 10 || dist2(x, z, 11, -3) < 8 || dist2(x, z, 0, -64) < 11 || dist2(x, z, -1, -16) < 10 || dist2(x, z, 6, -8) < 7) return false;
  return dist2(x, z, 0, 40) > 11 && dist2(x, z, 16, -8) > 14 && Math.abs(x) < 58 && z > -64 && z < 58;
}
(function forest() {
  var placed = 0, guard = 0;
  while (placed < 285 && guard++ < 6000) {
    var x, z;
    if (placed < 105) { x = rr(-36, 4); z = rr(-6, 28); }        // dense pinewood
    else if (placed < 150) { x = rr(-40, -2); z = rr(-50, -16); } // cave woods
    else if (placed < 190) { x = rr(2, 40); z = rr(-30, 18); }   // lake east shore woods
    else { x = rr(-52, 52); z = rr(-60, 56); }
    if (!clearOfRoute(x, z, 5.6)) continue;
    var region = nearestRegion(x, z);
    if (rng() < 0.7) pine(x, z, rr(0.95, 1.5), region);
    else roundTree(x, z, rr(0.9, 1.3), region);
    placed++;
  }
  // flowers wait under the snow in each region; they appear when it blooms
  var petalCols = [0xff8fb3, 0xffd76e, 0xb79aff, 0xff9a6e, 0xffffff];
  for (var r = 0; r < 5; r++) {
    for (var i = 0; i < 90; i++) {
      var fx = REGIONS[r].x + rr(-17, 17), fz = REGIONS[r].z + rr(-15, 15);
      if (dist2(fx, fz, 16, -8) < 12.5) continue;
      var pc = petalCols[(rng() * petalCols.length) | 0];
      var f = part(flowerGroups[r], new THREE.IcosahedronGeometry(rr(0.15, 0.25), 0),
        mat(pc, { emissive: pc, emissiveIntensity: 0.5 }), fx, 0.34, fz);
      f.castShadow = false;
      var stem = part(flowerGroups[r], new THREE.CylinderGeometry(0.03, 0.03, 0.34, 5),
        mat(0x3f8a3a), fx, 0.15, fz);
      stem.castShadow = false;
    }
  }
  // scattered rocks + frozen grass tufts
  for (var j = 0; j < 70; j++) {
    var rx = rr(-56, 56), rz = rr(-62, 56);
    if (!clearOfRoute(rx, rz, 2.4)) continue;
    var rock = part(scene, new THREE.IcosahedronGeometry(rr(0.4, 1.3), 0),
      mat(0x8388a0, { flatShading: true }), rx, rr(0.1, 0.4), rz);
    rock.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    rock.scale.y = 0.65;
  }
})();

var FROZEN_LEAF = new THREE.Color(0x5f7fb8), BLOOM_LEAF = new THREE.Color(0x1e7a38),
    BLOOM_LEAF2 = new THREE.Color(0x35a047);
function refreshThaw() {
  paintGround();
  for (var r = 0; r < 5; r++) {
    var t = thawAt(REGIONS[r].x, REGIONS[r].z);
    regionFoliage[r].color.copy(FROZEN_LEAF).lerp(r % 2 ? BLOOM_LEAF2 : BLOOM_LEAF, t);
    flowerGroups[r].visible = state.lanterns[r];
  }
  snowPatches.forEach(function (sp) { sp.mesh.visible = !state.lanterns[sp.region]; });
  if (typeof lakeIce !== 'undefined' && lakeIce) {
    lakeIce.material.opacity = state.lanterns[2] ? 0.10 : 0.82;
  }
}

// ---------- village: houses (doors taller than Raka), fountain, stalls ----------
var colliders = []; // {x,z,r} simple circle blockers
function house(x, z, ry, wallCol, roofCol, s) {
  var g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(s || 1);
  scene.add(g);
  part(g, new THREE.BoxGeometry(5.4, 3.9, 4.6), mat(wallCol), 0, 1.95, 0);
  // timber frame strips
  [-2.62, 2.62].forEach(function (tx) {
    part(g, new THREE.BoxGeometry(0.22, 3.9, 0.22), mat(0x6b4630), tx, 1.95, 2.32);
    part(g, new THREE.BoxGeometry(0.22, 3.9, 0.22), mat(0x6b4630), tx, 1.95, -2.32);
  });
  part(g, new THREE.BoxGeometry(5.6, 0.24, 4.8), mat(0x6b4630), 0, 3.95, 0);
  var roof = part(g, new THREE.ConeGeometry(4.35, 2.7, 4), mat(roofCol, { flatShading: true }), 0, 5.4, 0);
  roof.rotation.y = Math.PI / 4; roof.scale.set(1.06, 1, 0.92);
  var snowCap = part(g, new THREE.ConeGeometry(2.2, 1.35, 4), mat(0xf4f7ff, { flatShading: true }), 0, 6.25, 0);
  snowCap.rotation.y = Math.PI / 4; snowCap.scale.set(1.06, 1, 0.92);
  snowPatches.push({ mesh: snowCap, region: 0 });
  // door 3.1 tall: taller than Raka (2.7), human scale
  part(g, new THREE.BoxGeometry(1.25, 3.1, 0.14), mat(0x5a3a26), 0, 1.55, 2.34);
  part(g, new THREE.BoxGeometry(1.45, 0.2, 0.2), mat(0x8a5a34), 0, 3.18, 2.34);
  var knob = part(g, new THREE.SphereGeometry(0.09, 8, 8), mat(0xe8c97a, { metalness: 0.6, roughness: 0.35 }), 0.42, 1.5, 2.45);
  knob.castShadow = false;
  // warm windows
  [-1.7, 1.7].forEach(function (wx) {
    var win = part(g, new THREE.BoxGeometry(0.95, 1.05, 0.1),
      mat(0xffc46e, { emissive: 0xff9a3c, emissiveIntensity: 1.5 }), wx, 2.25, 2.33);
    win.castShadow = false;
    part(g, new THREE.BoxGeometry(1.1, 0.14, 0.16), mat(0x6b4630), wx, 2.85, 2.34);
    part(g, new THREE.BoxGeometry(0.1, 1.05, 0.12), mat(0x6b4630), wx, 2.25, 2.36);
  });
  part(g, new THREE.BoxGeometry(0.55, 1.5, 0.55), mat(0x8d8296), 1.6, 5.6, -0.8); // chimney
  colliders.push({ x: x, z: z, r: 3.6 * (s || 1) });
  return g;
}
house(-10, 34, 0.5, 0xf2dfc2, 0xb5503c);
house(11, 37, -0.7, 0xe8d8f0, 0x5a6ab0);
house(-12, 46, 2.6, 0xd8ecd8, 0x3f7d5a);
house(12, 48, -2.4, 0xf6e3c8, 0xc47a34);
house(-4, 52, 3.1, 0xf0d4d4, 0x8a4a6e, 1.12);
house(18, 28, -1.2, 0xdce8f6, 0x4a6e9e, 0.92);

// fountain: stone ring, glowing water, crystal spout
var fountainWater;
(function fountain() {
  var g = new THREE.Group(); g.position.set(0, 0, 40); scene.add(g);
  part(g, new THREE.CylinderGeometry(3.1, 3.4, 0.85, 18), mat(0x9a93a8), 0, 0.42, 0);
  fountainWater = part(g, new THREE.CylinderGeometry(2.75, 2.75, 0.16, 18),
    mat(0x5ec8e8, { emissive: 0x1a5a7a, emissiveIntensity: 0.7, transparent: true, opacity: 0.92 }), 0, 0.82, 0);
  fountainWater.castShadow = false;
  part(g, new THREE.CylinderGeometry(0.32, 0.5, 1.9, 10), mat(0x8d8296), 0, 1.5, 0);
  var crystal = part(g, new THREE.OctahedronGeometry(0.62),
    mat(0x8fe8ff, { emissive: 0x2a9ac8, emissiveIntensity: 1.6, transparent: true, opacity: 0.95 }), 0, 2.85, 0);
  crystal.name = 'fountainCrystal';
  colliders.push({ x: 0, z: 40, r: 3.7 });
})();

function stall(x, z, ry, canopyCol) {
  var g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  part(g, new THREE.BoxGeometry(3.2, 0.9, 1.5), mat(0x8a5a34), 0, 0.85, 0);
  [[-1.5, -0.65], [1.5, -0.65], [-1.5, 0.65], [1.5, 0.65]].forEach(function (p) {
    part(g, new THREE.CylinderGeometry(0.08, 0.08, 2.9, 6), mat(0x6b4630), p[0], 1.45, p[1]);
  });
  var canopy = part(g, new THREE.BoxGeometry(3.7, 0.14, 2.1), mat(canopyCol), 0, 2.95, 0);
  canopy.rotation.x = 0.16;
  for (var i = 0; i < 5; i++) { // striped canopy edge
    var stripe = part(g, new THREE.BoxGeometry(0.36, 0.5, 0.06), mat(i % 2 ? 0xfff3d0 : canopyCol),
      -1.44 + i * 0.72, 2.62, 1.02);
    stripe.castShadow = false;
  }
  var goods = [0xff8a5e, 0xffd76e, 0x9ee86e, 0xff8fb3, 0xb79aff];
  for (var j = 0; j < 7; j++) {
    part(g, new THREE.SphereGeometry(0.21, 10, 8), mat(goods[j % goods.length]),
      -1.25 + j * 0.42, 1.48, rr(-0.35, 0.35));
  }
  colliders.push({ x: x, z: z, r: 2.1 });
}
stall(-6.5, 37.5, 0.35, 0xc44a5e);
stall(7.5, 44, -2.2, 0x3f7d9e);

// street lamps along the route
var lampGlows = [];
function streetLamp(x, z) {
  var g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  part(g, new THREE.CylinderGeometry(0.09, 0.13, 3.4, 7), mat(0x4a3a52), 0, 1.7, 0);
  var bulb = part(g, new THREE.OctahedronGeometry(0.34),
    mat(0xffd98a, { emissive: 0xffa63c, emissiveIntensity: 2.2 }), 0, 3.65, 0);
  bulb.castShadow = false; lampGlows.push(bulb);
  part(g, new THREE.ConeGeometry(0.55, 0.45, 6), mat(0x4a3a52, { flatShading: true }), 0, 4.15, 0);
}
[[3.5, 44], [-3.5, 35], [5.5, 27.5], [ -8.5, 20.5], [-8.5, 9], [1, 2], [9, -4], [2, -20], [-7, -27], [-3, -43]]
  .forEach(function (p) { streetLamp(p[0], p[1]); });

// ---------- lake, ice, bridge, dock ----------
var lakeIce, lakeWater;
(function lake() {
  lakeWater = part(scene, new THREE.CircleGeometry(12.4, 36),
    mat(0x0f7fc4, { emissive: 0x0d4a7e, emissiveIntensity: 0.55, roughness: 0.25 }), 16, 0.10, -8);
  lakeWater.rotation.x = -Math.PI / 2; lakeWater.castShadow = false;
  lakeIce = part(scene, new THREE.CircleGeometry(12.1, 36),
    mat(0xdceeff, { transparent: true, opacity: 0.82, roughness: 0.35 }), 16, 0.17, -8);
  lakeIce.rotation.x = -Math.PI / 2; lakeIce.castShadow = false;
  // island under the lake lantern
  part(scene, new THREE.CylinderGeometry(3.4, 4.1, 0.55, 14), mat(0x8a9a72), 16, 0.22, -8);
  // arched plank bridge from the west shore to the island
  var plankM = mat(0x9a6e42), railM = mat(0x6b4630);
  for (var i = 0; i <= 12; i++) {
    var t = i / 12, bx = 4.6 + t * 8.6, by = 0.35 + Math.sin(t * Math.PI) * 1.05;
    var plank = part(scene, new THREE.BoxGeometry(0.78, 0.16, 2.7), plankM, bx, by, -8);
    plank.rotation.z = Math.cos(t * Math.PI) * 0.34;
    if (i % 2 === 0) [-1.25, 1.25].forEach(function (side) {
      part(scene, new THREE.CylinderGeometry(0.07, 0.07, 1.05, 6), railM, bx, by + 0.5, -8 + side);
    });
  }
  [-1.25, 1.25].forEach(function (side) {
    for (var s = 0; s < 6; s++) {
      var t0 = s / 6, t1 = (s + 1) / 6;
      var x0 = 4.6 + t0 * 8.6, x1 = 4.6 + t1 * 8.6;
      var y0 = 1.42 + Math.sin(t0 * Math.PI) * 1.05, y1 = 1.42 + Math.sin(t1 * Math.PI) * 1.05;
      var rail = part(scene, new THREE.CylinderGeometry(0.06, 0.06, dist2(x0, y0, x1, y1), 6), railM,
        (x0 + x1) / 2, (y0 + y1) / 2, -8 + side);
      rail.rotation.z = Math.PI / 2 - Math.atan2(y1 - y0, x1 - x0);
    }
  });
  // dock + rowboat on the south shore
  for (var d = 0; d < 5; d++) part(scene, new THREE.BoxGeometry(1.9, 0.14, 0.8), plankM, 11.5, 0.42, 2.6 - d * 0.85);
  var boat = new THREE.Group(); boat.position.set(13.4, 0.28, 0.6); boat.rotation.y = 0.5; scene.add(boat);
  var hull = part(boat, new THREE.BoxGeometry(1.5, 0.55, 3.4), mat(0x7a4a2e), 0, 0.28, 0);
  hull.scale.set(1, 1, 1);
  part(boat, new THREE.ConeGeometry(0.75, 1.1, 4), mat(0x7a4a2e, { flatShading: true }), 0, 0.3, 2.1)
    .rotation.set(Math.PI / 2, Math.PI / 4, 0);
  part(boat, new THREE.BoxGeometry(1.3, 0.12, 0.5), mat(0x9a6e42), 0, 0.62, -0.4);
  part(boat, new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), mat(0x6b4630), 0, 1.7, 0.2);
  var sail = part(boat, new THREE.ConeGeometry(0.85, 2.0, 3), mat(0xfff3d0, { flatShading: true }), 0.1, 1.9, 0.2);
  sail.scale.z = 0.18;
})();

// ---------- cave cliff + stone ruins ----------
(function caveRuins() {
  var cliffM = mat(0x6d7194, { flatShading: true });
  var cliff = part(scene, new THREE.IcosahedronGeometry(11, 1), cliffM, -24, 4.5, -34);
  cliff.scale.set(1.15, 0.95, 0.9);
  var cliff2 = part(scene, new THREE.IcosahedronGeometry(7.5, 1), cliffM, -17, 3, -42);
  cliff2.scale.set(1, 0.9, 1);
  var cap = part(scene, new THREE.ConeGeometry(5.5, 3.4, 7), mat(0xf4f7ff, { flatShading: true }), -24, 13.4, -34);
  snowPatches.push({ mesh: cap, region: 3 });
  // dark cave mouth with stone arch + glowing crystals inside
  var mouth = part(scene, new THREE.CircleGeometry(3.1, 20), mat(0x14102a, { roughness: 1 }), -16.2, 2.9, -31.5);
  mouth.rotation.y = 0.95; mouth.castShadow = false;
  for (var i = 0; i < 7; i++) {
    var a = (i / 6) * Math.PI;
    var stone = part(scene, new THREE.BoxGeometry(1.15, 1.5, 1.0), mat(0x8d8296, { flatShading: true }),
      -16.2 + Math.cos(a) * 3.5 * Math.cos(0.95), 0.6 + Math.sin(a) * 3.9, -31.5 - Math.cos(a) * 3.5 * Math.sin(0.95));
    stone.rotation.y = 0.95; stone.rotation.z = a - Math.PI / 2;
  }
  [[-14.6, -29.2], [-17.6, -28.6], [-15.4, -34.6]].forEach(function (p) {
    var cr = part(scene, new THREE.OctahedronGeometry(rr(0.5, 0.8)),
      mat(0xb79aff, { emissive: 0x6a3ad8, emissiveIntensity: 1.5 }), p[0], 0.9, p[1]);
    cr.scale.y = 1.9;
  });
  // ruined pillars + broken arch
  [[-8, -36, 5.2], [-5.5, -33, 3.4], [-8.5, -27, 4.4], [-4.5, -38.5, 2.2]].forEach(function (p) {
    part(scene, new THREE.CylinderGeometry(0.62, 0.72, p[2], 10), mat(0xb8b0c4), p[0], p[2] / 2, p[1]);
    part(scene, new THREE.BoxGeometry(1.7, 0.45, 1.7), mat(0x9a93a8), p[0], p[2] + 0.22, p[1]);
    part(scene, new THREE.BoxGeometry(1.8, 0.5, 1.8), mat(0x9a93a8), p[0], 0.25, p[1]);
    colliders.push({ x: p[0], z: p[1], r: 1.1 });
  });
  var fallen = part(scene, new THREE.CylinderGeometry(0.62, 0.62, 4.6, 10), mat(0xb8b0c4), -6.4, 0.62, -30.5);
  fallen.rotation.z = Math.PI / 2; fallen.rotation.y = 0.5;
  colliders.push({ x: -24, z: -34, r: 9 });
})();

// ---------- summit gate ----------
var gateDoors = [], gateGlow;
(function summitGate() {
  var g = new THREE.Group(); g.position.set(0, 0, -56); scene.add(g);
  var stoneM = mat(0x8d8296, { flatShading: true }), trimM = mat(0xe8c97a, { metalness: 0.45, roughness: 0.4 });
  [-4.6, 4.6].forEach(function (px) {
    part(g, new THREE.BoxGeometry(2.0, 11.5, 2.0), stoneM, px, 5.75, 0);
    part(g, new THREE.BoxGeometry(2.7, 0.8, 2.7), stoneM, px, 0.4, 0);
    part(g, new THREE.ConeGeometry(1.9, 1.7, 4), mat(0x5a4a7a, { flatShading: true }), px, 12.3, 0)
      .rotation.y = Math.PI / 4;
    var orb = part(g, new THREE.OctahedronGeometry(0.55),
      mat(0xffd98a, { emissive: 0xffa63c, emissiveIntensity: 1.8 }), px, 10.4, 1.15);
    orb.castShadow = false; lampGlows.push(orb);
    colliders.push({ x: px, z: -56, r: 1.7 });
  });
  part(g, new THREE.BoxGeometry(12.6, 1.5, 2.3), stoneM, 0, 11.6, 0);
  part(g, new THREE.BoxGeometry(10.4, 0.9, 1.9), stoneM, 0, 9.9, 0);
  part(g, new THREE.BoxGeometry(12.9, 0.32, 2.5), trimM, 0, 12.5, 0);
  // stone courses on the pillars so they are not flat slabs
  [-4.6, 4.6].forEach(function (px) {
    for (var cr2 = 0; cr2 < 6; cr2++) {
      [-1.03, 1.03].forEach(function (fz) {
        var course = part(g, new THREE.BoxGeometry(2.06, 0.16, 0.08),
          mat(cr2 % 2 ? 0x7d7288 : 0x9d93a8), px, 1.5 + cr2 * 1.75, fz);
        course.castShadow = false;
      });
    }
  });
  // festival banners + hanging lanterns under the beam, both faces
  [-3.4, 3.4].forEach(function (bx, bi) {
    [-1.25, 1.25].forEach(function (fz) {
      var banner = part(g, new THREE.BoxGeometry(1.15, 3.4, 0.08),
        mat(bi ? 0x3f8a9e : 0xc44a5e), bx, 8.1, fz);
      banner.castShadow = false;
      var stripeB = part(g, new THREE.BoxGeometry(1.15, 0.4, 0.1), mat(0xffd76e), bx, 9.55, fz);
      stripeB.castShadow = false;
      var gemB = part(g, new THREE.OctahedronGeometry(0.3),
        mat(0xfff3d0, { emissive: 0xffc46e, emissiveIntensity: 0.9 }), bx, 7.9, fz + (fz > 0 ? 0.08 : -0.08));
      gemB.castShadow = false;
    });
  });
  [-1.7, 0, 1.7].forEach(function (lx) {
    [-1.3, 1.3].forEach(function (fz) {
      part(g, new THREE.CylinderGeometry(0.035, 0.035, 0.9, 5), mat(0x4a3a52), lx, 9.35, fz);
      var lampB = part(g, new THREE.OctahedronGeometry(0.42),
        mat(0xffd98a, { emissive: 0xffa63c, emissiveIntensity: 2.4 }), lx, 8.65, fz);
      lampB.scale.y = 1.35; lampB.castShadow = false; lampGlows.push(lampB);
    });
  });
  var crest = part(g, new THREE.OctahedronGeometry(0.72),
    mat(0xffd76e, { emissive: 0xffa63c, emissiveIntensity: 1.4 }), 0, 13.6, 0);
  crest.scale.y = 1.5; lampGlows.push(crest);
  // two heavy doors on hinges at the pillars
  [-1, 1].forEach(function (side) {
    var hinge = new THREE.Group(); hinge.position.set(side * 3.6, 0, 0); g.add(hinge);
    var door = part(hinge, new THREE.BoxGeometry(3.6, 8.6, 0.42), mat(0x7a5230), -side * 1.8, 4.3, 0);
    var plankCols = [0xa06a38, 0x5e3c22, 0xb57a42, 0x6e4a2c, 0x96683c];
    for (var pl = 0; pl < 5; pl++) { // vertical planks, varied warm browns, both faces
      [-0.24, 0.24].forEach(function (fz) {
        var plank = part(hinge, new THREE.BoxGeometry(0.66, 8.5, 0.07),
          mat(plankCols[pl]), -side * 1.8 + (pl - 2) * 0.71, 4.3, fz);
        plank.castShadow = false;
      });
    }
    for (var st2 = 0; st2 < 6; st2++) { // gold studs down the meeting edge
      var stud = part(hinge, new THREE.SphereGeometry(0.13, 8, 8), trimM,
        -side * 0.32, 1.1 + st2 * 1.35, 0.3);
      stud.castShadow = false;
    }
    for (var i = 0; i < 4; i++) {
      part(hinge, new THREE.BoxGeometry(3.6, 0.34, 0.5), mat(0x4a3a52), -side * 1.8, 1.4 + i * 2.1, 0);
    }
    var ring = part(hinge, new THREE.TorusGeometry(0.5, 0.09, 8, 18), trimM, -side * 0.75, 4.4, 0.35);
    ring.castShadow = false;
    gateDoors.push({ hinge: hinge, side: side });
  });
  gateGlow = new THREE.PointLight(0xffb45e, 0, 34, 1.6);
  gateGlow.position.set(0, 5, -59); scene.add(gateGlow);
  // warm light sheet behind the doors, revealed when they open
  var sheet = part(g, new THREE.PlaneGeometry(7.4, 9.2),
    new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0 }), 0, 4.6, -1.6);
  sheet.castShadow = false; sheet.name = 'gateSheet';
  // stone steps up to the gate
  for (var s = 0; s < 4; s++) {
    part(scene, new THREE.BoxGeometry(9 - s * 0.7, 0.32, 1.5), mat(0x9a93a8), 0, 0.16 + s * 0.1, -51.6 - s * 1.1);
  }
})();

// ---------- the five giant shrine lanterns ----------
var lanterns = [];
var LANTERN_NAMES = ['Village Lantern', 'Pinewood Lantern', 'Lake Lantern', 'Ruins Lantern', 'Summit Lantern'];
function shrineLantern(i) {
  var x = LANTERN_POS[i][0], z = LANTERN_POS[i][1];
  var g = new THREE.Group(); g.position.set(x, i === 2 ? 0.5 : 0, z); scene.add(g);
  var stoneM = mat(0x8d8296, { flatShading: true });
  part(g, new THREE.CylinderGeometry(1.25, 1.55, 0.7, 8), stoneM, 0, 0.35, 0);
  part(g, new THREE.CylinderGeometry(0.42, 0.58, 2.5, 8), stoneM, 0, 1.95, 0);
  part(g, new THREE.BoxGeometry(2.15, 0.42, 2.15), stoneM, 0, 3.4, 0);
  // glass chamber with flame
  var glass = part(g, new THREE.BoxGeometry(1.65, 1.9, 1.65),
    mat(0xbfd4e8, { transparent: true, opacity: 0.20, roughness: 0.15, emissive: 0x223a55, emissiveIntensity: 0.5, depthWrite: false }),
    0, 4.55, 0);
  glass.castShadow = false;
  var flame = part(g, new THREE.OctahedronGeometry(0.66),
    mat(0xffc46e, { emissive: 0xff8a2a, emissiveIntensity: 2.6, transparent: true, opacity: 0.95 }), 0, 4.55, 0);
  flame.scale.set(0.8, 1.55, 0.8); flame.visible = false; flame.castShadow = false; flame.renderOrder = 3;
  [[-0.92, -0.92], [0.92, -0.92], [-0.92, 0.92], [0.92, 0.92]].forEach(function (p) {
    part(g, new THREE.BoxGeometry(0.2, 2.1, 0.2), mat(0x4a3a52), p[0], 4.55, p[1]);
  });
  var roof = part(g, new THREE.ConeGeometry(1.95, 1.25, 4), mat(0x5a4a7a, { flatShading: true }), 0, 6.1, 0);
  roof.rotation.y = Math.PI / 4;
  var snow = part(g, new THREE.ConeGeometry(1.1, 0.7, 4), mat(0xf4f7ff, { flatShading: true }), 0, 6.55, 0);
  snow.rotation.y = Math.PI / 4;
  var finial = part(g, new THREE.OctahedronGeometry(0.3),
    mat(0xe8c97a, { metalness: 0.55, roughness: 0.35, emissive: 0x664411, emissiveIntensity: 0.6 }), 0, 7.0, 0);
  finial.castShadow = false;
  var haloCv = document.createElement('canvas'); haloCv.width = haloCv.height = 128;
  var hg = haloCv.getContext('2d');
  var hgrad = hg.createRadialGradient(64, 64, 4, 64, 64, 64);
  hgrad.addColorStop(0, 'rgba(255,214,130,0.95)');
  hgrad.addColorStop(0.4, 'rgba(255,160,60,0.45)');
  hgrad.addColorStop(1, 'rgba(255,140,40,0)');
  hg.fillStyle = hgrad; hg.fillRect(0, 0, 128, 128);
  var haloTex = new THREE.CanvasTexture(haloCv);
  var halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  halo.scale.set(6.4, 6.4, 1); halo.position.y = 4.55; halo.renderOrder = 4; g.add(halo);
  var light = new THREE.PointLight(0xffb45e, 0, 30, 1.7);
  light.position.set(x, 4.8, z); scene.add(light);
  var beam = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.05, 46, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffd76e, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  beam.position.set(x, 27, z); beam.renderOrder = 5; scene.add(beam);
  var label = labelSprite((i + 1) + ' · ' + LANTERN_NAMES[i], 0.92);
  label.position.set(x, 8.35, z); scene.add(label);
  colliders.push({ x: x, z: z, r: 1.55 });
  lanterns.push({ group: g, flame: flame, light: light, snow: snow, halo: halo, beam: beam, label: label, x: x, z: z, kindle: 0 });
}
for (var li = 0; li < 5; li++) shrineLantern(li);

// region name signs on posts beside the route
var regionSigns = [];
[['Ember Village', 4.5, 45.5], ['Pinewood', -8.5, 17], ['Mirror Lake', 3.2, -3.5],
 ['Cave Ruins', -6, -25.5], ['Summit Gate', -5.5, -50.5]].forEach(function (s) {
  part(scene, new THREE.CylinderGeometry(0.11, 0.14, 3.6, 7), mat(0x6b4630), s[1], 1.8, s[2]);
  var sp = labelSprite(s[0], 1.05, '#ffe9a3');
  sp.position.set(s[1], 4.25, s[2]); scene.add(sp); regionSigns.push(sp);
});

// glowing seeds to collect along the route
var seeds = [];
(function makeSeeds() {
  var spots = [[-3, 31], [6, 22], [-9, 8], [0, 4], [9, -13], [21, -3], [4, -18],
    [-6, -29], [-15, -25], [-2, -38], [5, -44], [-8, 44]];
  spots.forEach(function (p) {
    var g = new THREE.Group(); g.position.set(p[0], 1.0, p[1]); scene.add(g);
    var core = part(g, new THREE.OctahedronGeometry(0.34),
      mat(0xffe98a, { emissive: 0xffb42a, emissiveIntensity: 2.0 }), 0, 0, 0);
    core.scale.y = 1.6; core.castShadow = false;
    var halo = part(g, new THREE.SphereGeometry(0.62, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffd76e, transparent: true, opacity: 0.20 }), 0, 0, 0);
    halo.castShadow = false;
    seeds.push({ group: g, x: p[0], z: p[1], taken: false, phase: rng() * 6 });
  });
})();

// ---------- foreground dressing: no flat empty ground in any view ----------
// Flower clusters, grass tufts, rocks and path stones near the hero's route,
// ice cracks in the frozen north, static fireflies in the blooming south.
(function foreground() {
  var seed2 = 987654321;
  function r2() { seed2 = (seed2 * 1664525 + 1013904223) >>> 0; return seed2 / 4294967296; }
  function rr2(a, b) { return a + r2() * (b - a); }
  var petalCols = [0xff8fb3, 0xffd76e, 0xb79aff, 0xff9a6e, 0xffffff, 0xff6e8a];
  var tuftM = mat(0x3f9a4a, { flatShading: true }), tuftM2 = mat(0x63b558, { flatShading: true });
  function cluster(cx, cz, spread, count, snowy) {
    for (var i = 0; i < count; i++) {
      var x = cx + rr2(-spread, spread), z = cz + rr2(-spread * 0.75, spread * 0.75);
      var kind = r2();
      if (kind < 0.42 && !snowy) { // flower cluster of 3-5 heads
        var heads = 3 + (r2() * 3 | 0);
        for (var h = 0; h < heads; h++) {
          var fx = x + rr2(-0.45, 0.45), fz = z + rr2(-0.45, 0.45);
          var pc = petalCols[(r2() * petalCols.length) | 0];
          var f = part(scene, new THREE.IcosahedronGeometry(rr2(0.1, 0.17), 0),
            mat(pc, { emissive: pc, emissiveIntensity: 0.55 }), fx, rr2(0.3, 0.44), fz);
          f.castShadow = false;
          var stem = part(scene, new THREE.CylinderGeometry(0.035, 0.045, 0.45, 5),
            mat(0x2e7d46), fx, 0.2, fz);
          stem.castShadow = false;
        }
      } else if (kind < 0.78 && !(snowy && kind > 0.52)) { // grass tuft: three crossed blades
        for (var b = 0; b < 3; b++) {
          var blade = part(scene, new THREE.ConeGeometry(snowy ? 0.2 : 0.13, snowy ? rr2(0.24, 0.4) : rr2(0.42, 0.72), 5),
            snowy ? mat(0xb4c4dc, { flatShading: true }) : (b % 2 ? tuftM : tuftM2),
            x + rr2(-0.22, 0.22), 0.32, z + rr2(-0.22, 0.22));
          blade.rotation.set(rr2(-0.28, 0.28), r2() * 3, rr2(-0.28, 0.28));
          blade.castShadow = false;
        }
      } else { // rock, snow-capped in the frozen zone
        var rock = part(scene, new THREE.IcosahedronGeometry(rr2(0.22, 0.55), 0),
          mat(snowy ? 0x9399b4 : 0x8388a0, { flatShading: true }), x, rr2(0.1, 0.32), z);
        rock.rotation.set(r2() * 3, r2() * 3, r2() * 3); rock.scale.y = 0.62;
        if (snowy) {
          var capR = part(scene, new THREE.SphereGeometry(rock.geometry.parameters.radius * 0.72, 10, 8),
            mat(0xf4f7ff, { flatShading: true }), x, rock.position.y + rock.geometry.parameters.radius * 0.42, z);
          capR.scale.y = 0.35; capR.castShadow = false;
        }
      }
    }
  }
  cluster(0, 21, 9, 46, false);      // cover foreground around Pinewood lantern
  cluster(-6, 13, 7, 30, false);
  cluster(4, 30, 8, 30, false);     // village approach
  cluster(1, -14, 8, 40, true);      // combat snowfield
  cluster(-6, -22, 7, 28, true);
  cluster(0, -58, 8, 34, false);     // summit celebration ground
  cluster(0, -49, 7, 24, false);
  cluster(10, -3, 6, 22, false);     // lake shore
  // ice cracks: thin bright seams across the frozen ground and lake edge
  for (var ci = 0; ci < 34; ci++) {
    var cx2 = rr2(-16, 14), cz2 = rr2(-30, -6);
    var crack = part(scene, new THREE.BoxGeometry(rr2(0.8, 2.2), 0.025, 0.045),
      mat(0xcfe0f0, { emissive: 0x7aa8c8, emissiveIntensity: 0.25 }), cx2, 0.05, cz2);
    crack.rotation.y = r2() * Math.PI; crack.castShadow = false; crack.receiveShadow = false;
    var branch = part(scene, new THREE.BoxGeometry(rr2(0.4, 1.0), 0.025, 0.04),
      crack.material, cx2 + rr2(-0.8, 0.8), 0.06, cz2 + rr2(-0.8, 0.8));
    branch.rotation.y = crack.rotation.y + rr2(0.5, 1.1);
    branch.castShadow = false; branch.receiveShadow = false;
  }
  // extra path stones edging the route where the camera looks
  for (var pi = 0; pi < ROUTE.length - 1; pi++) {
    var a = ROUTE[pi], b = ROUTE[pi + 1];
    for (var t = 0; t <= 1; t += 0.16) {
      [-1.35, 1.35].forEach(function (side) {
        var st = part(scene, new THREE.IcosahedronGeometry(rr2(0.2, 0.34), 0),
          mat(0xa8a0b8, { flatShading: true }),
          a[0] + (b[0] - a[0]) * t + side * 0.8 + rr2(-0.2, 0.2), 0.12,
          a[1] + (b[1] - a[1]) * t + side * 0.45 + rr2(-0.2, 0.2));
        st.scale.y = 0.6; st.rotation.y = r2() * 3;
      });
    }
  }
  // static fireflies hanging in the blooming air (cover + summit)
  var ffGeo = new THREE.BufferGeometry(), ffPts = [];
  for (var fi2 = 0; fi2 < 220; fi2++) {
    var zone = fi2 < 140 ? [0, 20] : [0, -56];
    ffPts.push(zone[0] + rr2(-13, 13), rr2(0.5, 4.2), zone[1] + rr2(-10, 10));
  }
  ffGeo.setAttribute('position', new THREE.Float32BufferAttribute(ffPts, 3));
  scene.add(new THREE.Points(ffGeo, new THREE.PointsMaterial({ color: 0xffe98a,
    size: 0.1, transparent: true, opacity: 0.85, depthWrite: false })));
})();

// ---------- dense world dressing (26 Dec night, ranked-example pattern) ----------
// The visible 51-100 examples are saturated and packed: big towers, ships,
// festival bunting, giant mushrooms, a creature in the sky, no empty ground.
// This layer adds that density to the real playable world, not just photos.
var skyKoi = null, skyKoiTail = null, windmillBlades = null, lakeShip = null;
(function denseWorld() {
  var seed3 = 42424242;
  function r3() { seed3 = (seed3 * 1664525 + 1013904223) >>> 0; return seed3 / 4294967296; }
  function rr3(a, b) { return a + r3() * (b - a); }
  var woodM = mat(0x7a5230), wood2M = mat(0x9a6e42), stoneM = mat(0x8d8296, { flatShading: true });
  var flagCols = [0xc44a5e, 0xffd76e, 0x3fae8a, 0x5a8ae8, 0xff8a5e, 0xb79aff];

  function disc(x, z, r, color, y) {
    var d = part(scene, new THREE.CircleGeometry(r, 22),
      mat(color, { roughness: 1 }), x, y || 0.03, z);
    d.rotation.x = -Math.PI / 2; d.castShadow = false; d.scale.y = 0.78;
    return d;
  }
  function bush(x, z, s, color) {
    var g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
    var m = mat(color || 0x2e8a46, { flatShading: true });
    part(g, new THREE.IcosahedronGeometry(0.85, 1), m, 0, 0.62, 0).scale.y = 0.78;
    part(g, new THREE.IcosahedronGeometry(0.58, 1), m, 0.62, 0.48, 0.25).scale.y = 0.78;
    part(g, new THREE.IcosahedronGeometry(0.5, 1), m, -0.6, 0.45, -0.2).scale.y = 0.78;
    for (var i = 0; i < 5; i++) {
      var pc = flagCols[(r3() * flagCols.length) | 0];
      var f = part(g, new THREE.IcosahedronGeometry(0.11, 0),
        mat(pc, { emissive: pc, emissiveIntensity: 0.6 }), rr3(-0.8, 0.8), rr3(0.7, 1.15), rr3(-0.5, 0.6));
      f.castShadow = false;
    }
    g.scale.setScalar(s || 1);
    return g;
  }
  function crate(x, z, ry) {
    var g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; scene.add(g);
    part(g, new THREE.BoxGeometry(0.95, 0.95, 0.95), wood2M, 0, 0.48, 0);
    part(g, new THREE.BoxGeometry(1.02, 0.16, 1.02), woodM, 0, 0.95, 0);
    part(g, new THREE.CylinderGeometry(0.42, 0.48, 1.05, 10), mat(0x8a5a34), 1.05, 0.53, 0.2);
    part(g, new THREE.TorusGeometry(0.46, 0.05, 6, 14), mat(0x4a3a52), 1.05, 0.85, 0.2).rotation.x = Math.PI / 2;
    colliders.push({ x: x, z: z, r: 1.0 });
  }
  function bunting(x1, z1, x2, z2, h) {
    // two poles, a sagging rope of triangle flags: festival density that
    // reads instantly at thumbnail size
    [[x1, z1], [x2, z2]].forEach(function (p) {
      part(scene, new THREE.CylinderGeometry(0.09, 0.13, h, 7), woodM, p[0], h / 2, p[1]);
      var orb = part(scene, new THREE.OctahedronGeometry(0.24),
        mat(0xffd98a, { emissive: 0xffa63c, emissiveIntensity: 1.8 }), p[0], h + 0.25, p[1]);
      orb.castShadow = false; lampGlows.push(orb);
    });
    var n = 11;
    for (var i = 0; i <= n; i++) {
      var t = i / n;
      var x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
      var y = h - Math.sin(t * Math.PI) * 0.85;
      if (i < n) {
        var t2 = (i + 1) / n;
        var mx = x1 + (x2 - x1) * (t + t2) / 2, mz = z1 + (z2 - z1) * (t + t2) / 2;
        var my = h - Math.sin((t + t2) / 2 * Math.PI) * 0.85;
        var flag = part(scene, new THREE.ConeGeometry(0.34, 0.78, 4),
          mat(flagCols[i % flagCols.length], { flatShading: true }), mx, my - 0.42, mz);
        flag.rotation.x = Math.PI; flag.rotation.y = Math.atan2(x2 - x1, z2 - z1);
        flag.scale.z = 0.22; flag.castShadow = false;
      }
      if (i > 0 && i < n && i % 2 === 0) {
        var lamp = part(scene, new THREE.OctahedronGeometry(0.2),
          mat(0xffd98a, { emissive: 0xffa63c, emissiveIntensity: 2.0 }), x, y - 0.32, z);
        lamp.scale.y = 1.35; lamp.castShadow = false; lampGlows.push(lamp);
      }
    }
  }
  function mushroom(x, z, s, capCol) {
    var g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
    part(g, new THREE.CylinderGeometry(0.55, 0.85, 2.6, 10), mat(0xf2e3c8), 0, 1.3, 0);
    var cap = part(g, new THREE.SphereGeometry(1.9, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      mat(capCol, { flatShading: true }), 0, 2.45, 0);
    cap.scale.y = 0.72;
    for (var i = 0; i < 6; i++) {
      var a = r3() * Math.PI * 2, rad = rr3(0.5, 1.45);
      var spot = part(g, new THREE.SphereGeometry(rr3(0.18, 0.34), 8, 8), mat(0xfff6e0),
        Math.cos(a) * rad, 2.45 + Math.sqrt(Math.max(0, 1.9 * 1.9 - rad * rad)) * 0.72, Math.sin(a) * rad);
      spot.scale.y = 0.35; spot.castShadow = false;
    }
    var glow = part(g, new THREE.OctahedronGeometry(0.3),
      mat(0x9affd8, { emissive: 0x2ac88a, emissiveIntensity: 1.7 }), 0.8, 1.5, 0.55);
    glow.castShadow = false; lampGlows.push(glow);
    colliders.push({ x: x, z: z, r: 1.1 * s });
  }
  function crystals(x, z, s, color) {
    var g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s || 1); scene.add(g);
    [[0, 1.5, 0, 0], [0.8, 1.0, 0.4, 0.4], [-0.75, 0.85, 0.3, -0.45], [0.35, 0.65, -0.6, 0.25]].forEach(function (p) {
      var cr = part(g, new THREE.OctahedronGeometry(0.55),
        mat(color, { emissive: color, emissiveIntensity: 1.15, flatShading: true }), p[0], p[1] * 0.62, p[2]);
      cr.scale.y = p[1] * 1.7; cr.rotation.z = p[3];
    });
    part(g, new THREE.IcosahedronGeometry(0.9, 0), stoneM, 0, 0.25, 0).scale.y = 0.5;
    colliders.push({ x: x, z: z, r: 1.1 * (s || 1) });
  }
  function statue(x, z, ry, s) {
    var g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(s || 1);
    scene.add(g);
    part(g, new THREE.BoxGeometry(1.9, 0.7, 1.9), stoneM, 0, 0.35, 0);
    part(g, new THREE.IcosahedronGeometry(1.05, 1), mat(0x9aa0ba, { flatShading: true }), 0, 1.75, 0).scale.set(1, 1.15, 0.9);
    part(g, new THREE.IcosahedronGeometry(0.68, 1), mat(0xa8aec6, { flatShading: true }), 0, 3.25, 0.1);
    [-1, 1].forEach(function (side) {
      var eye = part(g, new THREE.SphereGeometry(0.11, 8, 8),
        mat(0xffe98a, { emissive: 0xffa63c, emissiveIntensity: 2.2 }), side * 0.26, 3.35, 0.68);
      eye.castShadow = false; lampGlows.push(eye);
      part(g, new THREE.ConeGeometry(0.22, 0.85, 6), stoneM, side * 0.55, 3.95, 0).rotation.z = -side * 0.35;
      part(g, new THREE.IcosahedronGeometry(0.5, 0), stoneM, side * 1.05, 1.9, 0.15);
    });
    var moss = part(g, new THREE.SphereGeometry(0.55, 10, 8), mat(0x4da653, { flatShading: true }), -0.5, 2.6, 0.4);
    moss.scale.set(1.15, 0.4, 0.9);
    colliders.push({ x: x, z: z, r: 1.5 * (s || 1) });
  }

  // ---- saturated ground patches: meadows, plaza, snow drifts, dirt ----
  var meadowCols = [0x3fae4e, 0x63c95e, 0x8ad84e, 0x2e9a5e];
  [[-8, 22, 7], [6, 18, 6], [-14, 8, 8], [2, 30, 7], [-6, 2, 6], [12, 8, 6],
   [-20, 20, 7], [18, 24, 7], [-24, -2, 8], [26, -22, 7], [8, -30, 7], [-2, -44, 7]
  ].forEach(function (p, i) { disc(p[0], p[1], p[2], meadowCols[i % 4], 0.025 + (i % 3) * 0.012); });
  disc(0, 40, 8.6, 0xd8b878, 0.045);           // village plaza
  disc(0, 40, 6.4, 0xc49a5e, 0.055);
  [[-4, -14, 8], [8, -20, 7], [-12, -26, 8], [4, -36, 7], [-18, -38, 7], [12, -42, 6]
  ].forEach(function (p, i) { disc(p[0], p[1], p[2], i % 2 ? 0xbdd2f2 : 0xa9c2ec, 0.03 + (i % 3) * 0.012); });
  disc(0, -56, 9.5, 0x53b84a, 0.04);           // summit celebration lawn
  disc(0, -61, 7.5, 0x63c95e, 0.05);

  // ---- village: clock tower, extra houses, stalls, bunting, crates ----
  (function clockTower() {
    var g = new THREE.Group(); g.position.set(-17, 0, 39); g.rotation.y = 0.5; scene.add(g);
    part(g, new THREE.BoxGeometry(4.4, 13.5, 4.4), mat(0xf2dfc2), 0, 6.75, 0);
    [-2.05, 2.05].forEach(function (tx) {
      part(g, new THREE.BoxGeometry(0.34, 13.5, 0.34), woodM, tx, 6.75, 2.05);
      part(g, new THREE.BoxGeometry(0.34, 13.5, 0.34), woodM, tx, 6.75, -2.05);
    });
    part(g, new THREE.BoxGeometry(5.2, 0.6, 5.2), woodM, 0, 13.8, 0);
    var roof = part(g, new THREE.ConeGeometry(3.9, 4.4, 4), mat(0x3f6ab0, { flatShading: true }), 0, 16.3, 0);
    roof.rotation.y = Math.PI / 4;
    var fin = part(g, new THREE.OctahedronGeometry(0.5),
      mat(0xffd76e, { emissive: 0xffa63c, emissiveIntensity: 1.6 }), 0, 18.9, 0);
    fin.castShadow = false; lampGlows.push(fin);
    var clock = part(g, new THREE.CylinderGeometry(1.65, 1.65, 0.24, 24),
      mat(0xfff6e0, { emissive: 0xffd98a, emissiveIntensity: 0.55 }), 0, 11.4, 2.28);
    clock.rotation.x = Math.PI / 2; clock.castShadow = false;
    var rim = part(g, new THREE.TorusGeometry(1.65, 0.16, 8, 28), mat(0xe8c97a, { metalness: 0.5, roughness: 0.4 }), 0, 11.4, 2.42);
    rim.castShadow = false;
    var hand1 = part(g, new THREE.BoxGeometry(0.16, 1.25, 0.08), mat(0x33241a), 0, 11.95, 2.46);
    hand1.rotation.z = -0.7; hand1.castShadow = false;
    var hand2 = part(g, new THREE.BoxGeometry(0.13, 0.9, 0.08), mat(0xc44a5e), 0.3, 11.15, 2.46);
    hand2.rotation.z = 1.9; hand2.castShadow = false;
    for (var wy = 0; wy < 3; wy++) {
      var win = part(g, new THREE.BoxGeometry(0.95, 1.25, 0.12),
        mat(0xffc46e, { emissive: 0xff9a3c, emissiveIntensity: 1.6 }), 0, 3.2 + wy * 2.9, 2.24);
      win.castShadow = false;
    }
    part(g, new THREE.BoxGeometry(1.5, 3.2, 0.16), mat(0x5a3a26), 0, 1.6, 2.24);
    colliders.push({ x: -17, z: 39, r: 3.6 });
  })();
  house(-19, 29, 0.9, 0xf6e3c8, 0xc44a5e, 0.95);
  house(20, 45, -2.1, 0xd8ecd8, 0x3f7d5a, 1.0);
  house(-16, 52, 2.9, 0xe8d8f0, 0x8a4a6e, 0.92);
  house(22, 33, -1.4, 0xf0d4d4, 0xb5503c, 0.88);
  stall(-8.5, 44.5, 2.4, 0xe8a63c);
  stall(9, 34.5, -0.5, 0x8a5ae8);
  bunting(-7, 36, 7, 36, 5.6);
  bunting(-7, 45, 7, 45, 5.6);
  bunting(-10, 40.5, -3, 47, 5.2);
  crate(-4.5, 33.5, 0.4); crate(5.5, 47.5, 1.1); crate(12.5, 41, 0.2); crate(-11, 42, 0.8);
  bush(-6, 31, 1.2); bush(9.5, 30, 1.1, 0x3fae5e); bush(-13, 36, 1.3); bush(14, 50, 1.2, 0x2e9a5e);
  bush(-3, 50, 1.0); bush(6, 52, 1.15, 0x63b558);

  // ---- pinewood: windmill, giant mushrooms, colourful trees, bunting ----
  (function windmill() {
    var g = new THREE.Group(); g.position.set(-19, 0, 17); g.rotation.y = 0.85; scene.add(g);
    part(g, new THREE.CylinderGeometry(2.1, 3.0, 9.5, 12), mat(0xf2dfc2), 0, 4.75, 0);
    part(g, new THREE.CylinderGeometry(2.35, 2.35, 0.5, 12), woodM, 0, 9.6, 0);
    part(g, new THREE.ConeGeometry(3.0, 3.2, 10), mat(0xc44a5e, { flatShading: true }), 0, 11.4, 0);
    var win = part(g, new THREE.BoxGeometry(0.9, 1.15, 0.12),
      mat(0xffc46e, { emissive: 0xff9a3c, emissiveIntensity: 1.6 }), 0, 6.4, 2.42);
    win.castShadow = false;
    part(g, new THREE.BoxGeometry(1.4, 3.0, 0.16), mat(0x5a3a26), 0, 1.5, 2.85);
    windmillBlades = new THREE.Group(); windmillBlades.position.set(0, 10.1, 2.9); g.add(windmillBlades);
    for (var i = 0; i < 4; i++) {
      var blade = new THREE.Group(); blade.rotation.z = i * Math.PI / 2 + 0.4; windmillBlades.add(blade);
      part(blade, new THREE.BoxGeometry(0.22, 5.6, 0.14), woodM, 0, 2.8, 0);
      var sailB = part(blade, new THREE.BoxGeometry(1.7, 4.4, 0.08), mat(0xfff3d0), 0.95, 3.1, 0);
      sailB.castShadow = false;
      part(blade, new THREE.BoxGeometry(1.7, 0.5, 0.1), mat(0xc44a5e), 0.95, 5.05, 0).castShadow = false;
    }
    var hub = part(windmillBlades, new THREE.SphereGeometry(0.55, 12, 10), mat(0xe8c97a, { metalness: 0.5, roughness: 0.4 }), 0, 0, 0.15);
    hub.castShadow = false;
    colliders.push({ x: -19, z: 17, r: 3.4 });
  })();
  mushroom(-16, 6, 1.5, 0xc44a5e);
  mushroom(-12.5, 10.5, 1.05, 0x8a5ae8);
  mushroom(-20, 2, 0.9, 0xe86a3c);
  mushroom(7, 12, 0.85, 0x3fae8a);
  mushroom(-9, 24, 0.95, 0xe86aa8);
  mushroom(13, 20, 0.8, 0xc44a5e);
  crystals(-7.5, 19, 1.1, 0x5ec8e8);
  crystals(4.5, 8, 0.9, 0xb79aff);
  crystals(-15, 14, 0.8, 0x9affd8);
  bunting(-9.5, 17, -2.5, 23.5, 5.4);
  bush(-2, 12, 1.25); bush(5, 22, 1.1, 0xe88a3c); bush(-11, 20, 1.2, 0x3fae5e);
  bush(9, 4, 1.15); bush(-18, 11, 1.3, 0x2e9a5e); bush(1, 5, 1.0, 0xe86aa8);
  // autumn round trees for colour blocks
  [[-13, 25, 0xe8763c], [10, 16, 0xe8a63c], [-22, 8, 0xd84a6e], [15, 2, 0xe8763c], [-5, 27, 0xf2c94c]
  ].forEach(function (p) {
    var g = new THREE.Group(); g.position.set(p[0], 0, p[1]); scene.add(g);
    part(g, new THREE.CylinderGeometry(0.3, 0.48, 2.8, 7), trunkMat, 0, 1.4, 0);
    var m = mat(p[2], { flatShading: true });
    part(g, new THREE.IcosahedronGeometry(2.2, 1), m, 0, 4.6, 0);
    part(g, new THREE.IcosahedronGeometry(1.5, 1), m, 1.35, 3.7, 0.4);
    part(g, new THREE.IcosahedronGeometry(1.3, 1), m, -1.3, 3.9, -0.4);
    colliders.push({ x: p[0], z: p[1], r: 0.9 });
  });

  // ---- lake: big sail ship, sunken bell, reeds, lily pads, buoys ----
  (function ship() {
    var g = new THREE.Group(); g.position.set(25.5, 0, -15); g.rotation.y = -0.65; scene.add(g);
    lakeShip = g;
    var hull = part(g, new THREE.BoxGeometry(3.4, 1.7, 10.5), mat(0x7a4a2e), 0, 1.0, 0);
    hull.scale.set(1, 1, 1);
    part(g, new THREE.BoxGeometry(3.7, 0.5, 10.9), mat(0x9a6e42), 0, 1.95, 0);
    var bow = part(g, new THREE.ConeGeometry(1.75, 3.4, 4), mat(0x7a4a2e, { flatShading: true }), 0, 1.15, 6.6);
    bow.rotation.set(Math.PI / 2, Math.PI / 4, 0); bow.scale.y = 1;
    part(g, new THREE.BoxGeometry(2.8, 1.6, 2.6), mat(0xf2dfc2), 0, 2.9, -3.6); // stern cabin
    part(g, new THREE.ConeGeometry(2.2, 1.3, 4), mat(0xc44a5e, { flatShading: true }), 0, 4.35, -3.6).rotation.y = Math.PI / 4;
    [-1.5, 2.2].forEach(function (mz, mi) {
      part(g, new THREE.CylinderGeometry(0.14, 0.18, 10.5 - mi * 1.6, 8), woodM, 0, 6.4 - mi * 0.8, mz);
      var sail = part(g, new THREE.ConeGeometry(2.5 - mi * 0.4, 6.4 - mi * 0.9, 3),
        mat(mi ? 0xfff3d0 : 0xe84a5e, { flatShading: true }), 0.15, 6.6 - mi * 0.7, mz);
      sail.scale.z = 0.16; sail.rotation.y = Math.PI / 2;
      var flag = part(g, new THREE.ConeGeometry(0.42, 1.5, 4), mat(0xffd76e, { flatShading: true }),
        0.75, 11.9 - mi * 1.6, mz);
      flag.rotation.z = -Math.PI / 2; flag.scale.z = 0.2; flag.castShadow = false;
    });
    for (var i = 0; i < 4; i++) { // glowing portholes
      [-1.76, 1.76].forEach(function (sx) {
        var ph = part(g, new THREE.CylinderGeometry(0.3, 0.3, 0.1, 12),
          mat(0xffc46e, { emissive: 0xff9a3c, emissiveIntensity: 1.7 }), sx, 1.15, -3.4 + i * 2.2);
        ph.rotation.z = Math.PI / 2; ph.castShadow = false;
      });
    }
    var lampS = part(g, new THREE.OctahedronGeometry(0.42),
      mat(0xffd98a, { emissive: 0xffa63c, emissiveIntensity: 2.2 }), 0, 3.4, 5.6);
    lampS.castShadow = false; lampGlows.push(lampS);
    colliders.push({ x: 25.5, z: -15, r: 5.2 });
  })();
  (function sunkenBell() {
    var g = new THREE.Group(); g.position.set(23.5, 0, -4.5); g.rotation.set(0.35, 0.6, 0.5); scene.add(g);
    var bell = part(g, new THREE.CylinderGeometry(0.75, 1.65, 2.5, 16, 1, true),
      mat(0xe8c97a, { metalness: 0.65, roughness: 0.35, side: THREE.DoubleSide }), 0, 1.15, 0);
    part(g, new THREE.SphereGeometry(0.75, 14, 10), mat(0xe8c97a, { metalness: 0.65, roughness: 0.35 }), 0, 2.4, 0).scale.y = 0.7;
    part(g, new THREE.TorusGeometry(1.65, 0.17, 8, 22), mat(0xc49a3c, { metalness: 0.65, roughness: 0.35 }), 0, -0.05, 0)
      .rotation.x = Math.PI / 2;
  })();
  for (var ri2 = 0; ri2 < 42; ri2++) { // reeds + lily pads around the shore
    var a2 = r3() * Math.PI * 2, rad2 = rr3(10.6, 12.3);
    var rx = 16 + Math.cos(a2) * rad2, rz = -8 + Math.sin(a2) * rad2;
    if (rx < 13.5 && Math.abs(rz + 8) < 2.2) continue; // keep the bridge clear
    for (var b2 = 0; b2 < 3; b2++) {
      var reed = part(scene, new THREE.ConeGeometry(0.07, rr3(1.1, 1.9), 5),
        mat(0x2e9a5e, { flatShading: true }), rx + rr3(-0.3, 0.3), 0.75, rz + rr3(-0.3, 0.3));
      reed.rotation.z = rr3(-0.16, 0.16); reed.castShadow = false;
    }
    if (ri2 % 2 === 0) {
      var pad = disc(16 + Math.cos(a2) * rr3(6.5, 10), -8 + Math.sin(a2) * rr3(6.5, 10),
        rr3(0.55, 0.95), 0x35a047, 0.21);
      var fl = part(scene, new THREE.IcosahedronGeometry(0.17, 0),
        mat(0xff8fb3, { emissive: 0xd84a8a, emissiveIntensity: 0.7 }), pad.position.x, 0.34, pad.position.z);
      fl.castShadow = false;
    }
  }
  [[9, -1], [22, -18.5], [7, -15], [26, -8]].forEach(function (p) { // buoy lanterns
    part(scene, new THREE.CylinderGeometry(0.42, 0.55, 0.6, 9), mat(0xc44a5e), p[0], 0.32, p[1]);
    var bl = part(scene, new THREE.OctahedronGeometry(0.34),
      mat(0xffd98a, { emissive: 0xffa63c, emissiveIntensity: 2.1 }), p[0], 1.05, p[1]);
    bl.scale.y = 1.35; bl.castShadow = false; lampGlows.push(bl);
  });
  bush(6, 1, 1.2); bush(28, 2, 1.3, 0x3fae5e); bush(30, -20, 1.2); crate(10.5, 4.5, 0.7);
  bunting(5, -2.5, 12, 3.5, 5.2);

  // ---- cave ruins: statues, big crystals, banners, mushrooms ----
  statue(-14, -25, 0.7, 1.25);
  statue(7, -29, -0.5, 1.1);
  statue(-16, -22, 1.1, 0.95);
  crystals(-13, -27, 1.7, 0xb79aff);
  crystals(-4, -34, 1.4, 0x5ec8e8);
  crystals(6, -33, 1.15, 0x9affd8);
  crystals(-19, -27, 1.2, 0xff9ad8);
  mushroom(-2, -29, 1.0, 0x5a8ae8);
  mushroom(-14, -36, 0.85, 0x8a5ae8);
  bunting(-8, -27, -5.5, -33, 6.2);
  bush(-1, -23, 1.1, 0x5f7fb8); bush(8, -28, 1.15, 0x3f9a7a); bush(-17, -31, 1.2, 0x5f7fb8);

  // ---- summit: festival rows, statues, flower beds ----
  statue(-7.5, -52, 0.35, 1.35);
  statue(7.5, -52, -0.35, 1.35);
  statue(-8.5, -60, 0.2, 1.15);
  statue(8.5, -60, -0.2, 1.15);
  bunting(-7, -49, 7, -49, 6.4);
  bunting(-8, -57.5, -8, -63, 5.6);
  bunting(8, -57.5, 8, -63, 5.6);
  crystals(-6.5, -45, 1.2, 0xffd76e);
  crystals(6.5, -45, 1.2, 0xff9ad8);
  mushroom(-13.5, -50, 0.9, 0xe86aa8);
  mushroom(13.5, -50, 0.9, 0x3fae8a);
  bush(-7.5, -62, 1.15); bush(7.5, -62, 1.15, 0x3fae5e); bush(-10, -49, 1.2); bush(10, -49, 1.2, 0x3fae5e);
  crate(-6, -47.5, 0.5); crate(6, -47.5, 1.2);

  // ---- sky koi: one big friendly creature circling the valley ----
  (function makeSkyKoi() {
    var g = new THREE.Group(); scene.add(g); skyKoi = g;
    var bodyM = mat(0x1a9ab8, { flatShading: true, emissive: 0x0d4a66, emissiveIntensity: 0.5 });
    var bellyM = mat(0xfff3d0, { flatShading: true });
    var finM = mat(0xe86aa8, { flatShading: true, emissive: 0x8a2a5e, emissiveIntensity: 0.45 });
    var body = part(g, new THREE.SphereGeometry(2.0, 18, 14), bodyM, 0, 0, 0);
    body.scale.set(0.92, 0.95, 2.6);
    var belly = part(g, new THREE.SphereGeometry(1.72, 16, 12), bellyM, 0, -0.72, 0.5);
    belly.scale.set(0.82, 0.72, 2.15);
    var head = part(g, new THREE.SphereGeometry(1.72, 18, 14), bodyM, 0, 0.25, 4.35);
    head.scale.set(1.02, 0.95, 1.05);
    [-1, 1].forEach(function (side) {
      var eyeW = part(g, new THREE.SphereGeometry(0.42, 12, 10), mat(0xffffff), side * 1.28, 0.72, 5.15);
      eyeW.scale.set(0.55, 1.1, 0.85); eyeW.castShadow = false;
      var pupil = part(g, new THREE.SphereGeometry(0.21, 10, 8), mat(0x14202e), side * 1.5, 0.72, 5.3);
      pupil.castShadow = false;
      var blush = part(g, new THREE.SphereGeometry(0.34, 10, 8), mat(0xffa8c8), side * 1.5, -0.05, 4.95);
      blush.scale.set(0.4, 0.7, 1); blush.castShadow = false;
      var fin = part(g, new THREE.ConeGeometry(1.05, 3.4, 6), finM, side * 2.7, -0.35, 1.1);
      fin.rotation.z = side * 1.85; fin.scale.z = 0.32;
      var horn = part(g, new THREE.ConeGeometry(0.3, 1.7, 6),
        mat(0xe8c97a, { metalness: 0.5, roughness: 0.4, flatShading: true }), side * 0.85, 1.95, 3.9);
      horn.rotation.z = -side * 0.4; horn.rotation.x = -0.35;
      // whisker
      var wh = part(g, new THREE.TorusGeometry(1.05, 0.07, 6, 16, Math.PI * 0.85),
        mat(0xfff3d0), side * 1.15, -0.25, 5.75);
      wh.rotation.set(0.4, side * 0.9, side * 2.2); wh.castShadow = false;
    });
    var mouth = part(g, new THREE.TorusGeometry(0.52, 0.09, 6, 16, Math.PI), mat(0x8a2a4a), 0, -0.35, 5.95);
    mouth.rotation.z = Math.PI; mouth.castShadow = false;
    var dorsal = part(g, new THREE.ConeGeometry(1.15, 2.6, 6), finM, 0, 2.15, -0.6);
    dorsal.scale.z = 0.3; dorsal.rotation.x = -0.35;
    skyKoiTail = new THREE.Group(); skyKoiTail.position.set(0, 0, -4.6); g.add(skyKoiTail);
    var tailBase = part(skyKoiTail, new THREE.SphereGeometry(1.25, 14, 10), bodyM, 0, 0, -0.9);
    tailBase.scale.set(0.8, 0.85, 1.5);
    [-1, 1].forEach(function (side) {
      var fluke = part(skyKoiTail, new THREE.ConeGeometry(1.35, 3.6, 6), finM, side * 1.25, 0.35, -3.1);
      fluke.rotation.set(Math.PI / 2 + 0.25, 0, side * 0.55); fluke.scale.z = 0.3;
    });
    for (var i = 0; i < 7; i++) { // glowing spots along the back
      var spot = part(g, new THREE.SphereGeometry(0.3, 10, 8),
        mat(0xffe98a, { emissive: 0xffb42a, emissiveIntensity: 1.9 }),
        (i % 2 ? 0.85 : -0.85), 1.55, 3.2 - i * 1.25);
      spot.scale.y = 0.5; spot.castShadow = false; lampGlows.push(spot);
    }
    g.traverse(function (o) { if (o.isMesh) o.castShadow = false; });
    g.scale.setScalar(1.35);
  })();
})();

// ---------- code-built people (NPCs) ----------
// Layered code-built townsfolk: human proportions (small head, neck,
// shoulders, waist), readable faces, distinct hair, layered clothes with
// folds/aprons/armour, hands with separate fingers, boots on the ground.
// Still stylised, but no longer plain cone dolls.
function shade(hex, f) {
  var c = new THREE.Color(hex); c.multiplyScalar(f); return mat(c.getHex());
}
function makePerson(o) {
  var g = new THREE.Group(); scene.add(g);
  var H = o.height, s = H / 3.18; g.scale.setScalar(s);
  var skin = mat(o.skin), skinD = shade(o.skin, 0.88);
  var hairM = mat(o.hair), hairL = shade(o.hair, 1.45), hairD = shade(o.hair, 0.72);
  var dressM = mat(o.dress), dressD = shade(o.dress, 0.74), dressL = shade(o.dress, 1.22);
  var trimM = mat(o.trim), pantsM = mat(o.pants || o.dress), pantsD = shade(o.pants || o.dress, 0.78);
  var leather = mat(0x5a3d28), leatherD = mat(0x3f2a1c), cream = mat(0xfff3d8);
  var gold = mat(0xe8c97a, { metalness: 0.55, roughness: 0.35 });
  var steel = mat(0xaab6c8, { metalness: 0.6, roughness: 0.38 });
  var legs = [], arms = [];

  function ball(parent, r, material, x, y, z, sx, sy, sz) {
    var m = part(parent, new THREE.SphereGeometry(r, 14, 11), material, x, y, z);
    m.scale.set(sx || 1, sy || 1, sz || 1); return m;
  }
  function tube(parent, r1, r2, len, material, x, y, z, rx, rz) {
    var m = part(parent, new THREE.CylinderGeometry(r1, r2, len, 10), material, x, y, z);
    m.rotation.x = rx || 0; m.rotation.z = rz || 0; return m;
  }
  function box(parent, w, h, d, material, x, y, z, rx, ry, rz) {
    var m = part(parent, new THREE.BoxGeometry(w, h, d), material, x, y, z);
    m.rotation.set(rx || 0, ry || 0, rz || 0); return m;
  }

  // ----- legs: thigh, knee, shin, boot with toe (feet flat on y=0) -----
  [-1, 1].forEach(function (side) {
    var hip = new THREE.Group(); hip.position.set(side * 0.18, 1.38, 0); g.add(hip);
    var thighM = o.gown ? dressD : pantsM;
    tube(hip, 0.145, 0.115, 0.62, thighM, 0, -0.3, 0);
    ball(hip, 0.115, o.armor ? steel : thighM, 0, -0.62, 0.02, 1, 0.9, 1); // knee
    tube(hip, 0.1, 0.082, 0.56, o.gown ? skin : pantsD, 0, -0.92, 0);
    if (!o.gown) tube(hip, 0.115, 0.125, 0.16, trimM, 0, -1.08, 0); // rolled cuff / greave band
    tube(hip, 0.12, 0.13, 0.2, leather, 0, -1.2, 0); // boot shaft
    box(hip, 0.2, 0.13, 0.4, leatherD, 0, -1.315, 0.09); // boot foot, sole at y=0
    ball(hip, 0.1, leatherD, 0, -1.32, 0.28, 0.95, 0.62, 1); // rounded toe
    legs.push(hip);
  });

  // ----- pelvis, waist, torso (tapered, layered) -----
  ball(g, 0.34, o.gown ? dressM : pantsM, 0, 1.46, 0, 1.08, 0.72, 0.82); // pelvis
  if (o.gown) {
    // layered skirt: main flare ending above the boots, hem trim, fold strips
    var skirt = tube(g, 0.34, 0.64, 1.34, dressM, 0, 1.12, 0); skirt.scale.z = 0.84;
    var hem = part(g, new THREE.TorusGeometry(0.63, 0.045, 8, 24), trimM, 0, 0.47, 0);
    hem.rotation.x = Math.PI / 2; hem.scale.set(1, 0.84, 1);
    for (var fi = -3; fi <= 3; fi++) { // vertical folds, front and sides
      var fa = fi * 0.42, fx = Math.sin(fa) * 0.45, fz = Math.cos(fa) * 0.38;
      var fold = tube(g, 0.022, 0.04, 1.02, fi % 2 ? dressL : dressD, fx, 1.06, fz, Math.cos(fa) * 0.18, -Math.sin(fa) * 0.18);
      fold.castShadow = false;
    }
    // overskirt front panel + apron for the seller
    var panel = box(g, 0.36, 0.84, 0.05, o.apron ? cream : dressL, 0, 1.1, 0.4, 0.16, 0, 0);
    panel.scale.x = 1;
    if (o.apron) {
      box(g, 0.28, 0.24, 0.04, shade(0xfff3d8, 0.92), 0, 0.92, 0.47, 0.16, 0, 0); // apron pocket
      ball(g, 0.065, mat(0xe8a860), -0.09, 1.06, 0.49, 1, 0.8, 0.7); // bun peeking out
      ball(g, 0.065, mat(0xd8944e), 0.09, 1.06, 0.49, 1, 0.8, 0.7);
    }
    var bodice = tube(g, 0.37, 0.29, 0.72, dressM, 0, 2.08, 0); bodice.scale.z = 0.8;
    ball(g, 0.35, dressM, 0, 2.32, 0, 1.12, 0.78, 0.82); // chest/shoulders
    var sash = part(g, new THREE.TorusGeometry(0.32, 0.075, 8, 20), trimM, 0, 1.78, 0);
    sash.rotation.x = Math.PI / 2; sash.scale.set(1, 0.82, 1); // waist sash
    box(g, 0.13, 0.13, 0.06, gold, 0, 1.78, 0.29, 0, 0, Math.PI / 4); // sash brooch
    tube(g, 0.3, 0.36, 0.18, dressL, 0, 2.44, 0).scale.z = 0.8; // collar
  } else {
    var torso = tube(g, 0.4, 0.31, 0.86, dressM, 0, 1.98, 0); torso.scale.z = 0.8;
    ball(g, 0.38, dressM, 0, 2.34, 0, 1.18, 0.8, 0.84); // chest/shoulders
    var belt = part(g, new THREE.TorusGeometry(0.34, 0.07, 8, 20), leather, 0, 1.58, 0);
    belt.rotation.x = Math.PI / 2; belt.scale.set(1, 0.82, 1);
    box(g, 0.16, 0.12, 0.05, gold, 0, 1.58, 0.3); // belt buckle
    box(g, 0.2, 0.26, 0.1, leather, 0.34, 1.44, 0.16, 0, 0.3, 0); // belt pouch
    if (o.armor) { // guard: breastplate, trim cross, tassets
      var plate = ball(g, 0.4, steel, 0, 2.16, 0.05, 1.02, 1.05, 0.78);
      plate.castShadow = true;
      box(g, 0.1, 0.52, 0.05, trimM, 0, 2.18, 0.36);
      box(g, 0.42, 0.1, 0.05, trimM, 0, 2.3, 0.35);
      ball(g, 0.09, mat(0xc44a5e), 0, 2.3, 0.4, 1, 1, 0.6); // chest gem
      [-1, 0, 1].forEach(function (i) {
        box(g, 0.24, 0.34, 0.05, steel, i * 0.26, 1.38, 0.24, 0.22, i * -0.35, 0); // tassets
      });
      var cape = box(g, 0.72, 1.5, 0.05, mat(0xc44a5e), 0, 1.72, -0.36, 0.1, 0, 0);
      cape.castShadow = true;
    } else { // kid: open vest over shirt, scarf, satchel
      box(g, 0.3, 0.62, 0.05, cream, 0, 2.05, 0.3); // shirt front
      [-1, 1].forEach(function (side) {
        box(g, 0.2, 0.72, 0.05, dressD, side * 0.24, 2.02, 0.28, 0, side * -0.18, side * 0.06);
      });
      var scarf = part(g, new THREE.TorusGeometry(0.24, 0.09, 8, 18), trimM, 0, 2.46, 0);
      scarf.rotation.x = Math.PI / 2 - 0.25;
      box(g, 0.16, 0.5, 0.04, trimM, 0.18, 2.14, 0.33, 0.12, 0, -0.14); // scarf tail
      box(g, 0.34, 0.3, 0.14, leather, -0.42, 1.5, 0.05, 0, 0.25, 0); // satchel
      box(g, 0.36, 0.12, 0.15, leatherD, -0.42, 1.62, 0.05, 0, 0.25, 0);
      tube(g, 0.035, 0.035, 0.95, leatherD, -0.1, 2.05, 0.31, 0, 0.72); // satchel strap
    }
  }
  if (o.role === 'mage') { // cloak behind the gown + gem necklace
    box(g, 0.78, 1.7, 0.05, shade(0x7a3a8e, 1), 0, 1.66, -0.4, 0.09, 0, 0);
    var neckl = part(g, new THREE.TorusGeometry(0.2, 0.028, 6, 18), gold, 0, 2.42, 0.1);
    neckl.rotation.x = Math.PI / 2 - 0.5;
    var gem = part(g, new THREE.OctahedronGeometry(0.09),
      mat(0xff9ad8, { emissive: 0xd84aa8, emissiveIntensity: 1.5 }), 0, 2.3, 0.34);
    gem.scale.y = 1.4; gem.castShadow = false; lampGlows.push(gem);
  }

  // ----- arms: shoulder pad, upper arm, elbow, forearm, cuff, hand+fingers -----
  [-1, 1].forEach(function (side) {
    var sh = new THREE.Group(); sh.position.set(side * 0.46, 2.36, 0); g.add(sh);
    ball(sh, 0.15, o.armor ? steel : dressL, side * 0.03, 0.02, 0, 1, 0.9, 1); // shoulder pad / puff sleeve
    tube(sh, 0.105, 0.09, 0.56, dressM, side * 0.07, -0.3, 0, 0, side * 0.12);
    ball(sh, 0.095, dressD, side * 0.1, -0.58, 0.01); // elbow
    tube(sh, 0.085, 0.07, 0.5, o.gown ? dressL : skin, side * 0.13, -0.82, 0.05, -0.16, side * 0.08);
    var cuff = part(sh, new THREE.TorusGeometry(0.095, 0.04, 6, 14), trimM, side * 0.15, -1.02, 0.09);
    cuff.rotation.x = Math.PI / 2 - 0.16;
    var hand = new THREE.Group(); hand.position.set(side * 0.16, -1.12, 0.12); sh.add(hand);
    ball(hand, 0.105, skin, 0, 0, 0, 0.9, 1.05, 0.95); // palm
    for (var fi2 = 0; fi2 < 4; fi2++) { // four separate fingers, slightly curled
      var fx2 = -0.066 + fi2 * 0.044;
      var fing = tube(hand, 0.02, 0.017, 0.17, skin, fx2, -0.13, 0.03, -0.35, 0);
      fing.castShadow = false;
      ball(hand, 0.02, skinD, fx2, -0.21, 0.06).castShadow = false;
    }
    tube(hand, 0.022, 0.018, 0.13, skin, side * -0.1, -0.05, 0.05, -0.3, side * 0.7); // thumb
    arms.push(sh);
  });
  if (o.armor) { // shield on the left forearm, emblem facing out
    var shield = new THREE.Group(); shield.position.set(-0.42, -0.86, 0.1); arms[0].add(shield);
    var shBody = tube(shield, 0.35, 0.25, 0.09, steel, 0, 0, 0, Math.PI / 2, 0);
    shBody.scale.set(0.92, 1, 1.18);
    var shRim = part(shield, new THREE.TorusGeometry(0.335, 0.04, 6, 22), gold, 0, 0, 0.05);
    shRim.scale.set(0.92, 1.18, 1);
    ball(shield, 0.13, mat(0xc44a5e), 0, 0.05, 0.09, 1, 1.25, 0.5);
    ball(shield, 0.07, gold, 0, 0.05, 0.13, 1, 1, 0.6);
  }
  if (o.role === 'seller') { // basket of buns in the left hand
    var basket = new THREE.Group(); basket.position.set(0.2, -1.34, 0.18); arms[1].add(basket); // right hand stays down when celebrating
    tube(basket, 0.3, 0.22, 0.3, mat(0xb07a44), 0, 0, 0);
    var bRim = part(basket, new THREE.TorusGeometry(0.3, 0.04, 6, 18), mat(0x8a5c30), 0, 0.15, 0);
    bRim.rotation.x = Math.PI / 2;
    [[-0.13, 0.05], [0.12, 0.08], [0, -0.12], [-0.05, 0.16]].forEach(function (p) {
      ball(basket, 0.11, mat(0xf0c088), p[0], 0.2, p[1], 1, 0.78, 1);
    });
    var handle = part(basket, new THREE.TorusGeometry(0.28, 0.03, 6, 18, Math.PI), mat(0x8a5c30), 0, 0.14, 0);
    handle.rotation.z = 0;
  }

  // ----- neck + head: smaller, jaw, readable face -----
  tube(g, 0.13, 0.15, 0.3, skinD, 0, 2.52, 0); // neck
  var head = new THREE.Group(); head.position.set(0, 2.84, 0); g.add(head);
  var face = ball(head, 0.34, skin, 0, 0, 0, 0.9, 1.06, 0.94);
  ball(head, 0.24, skin, 0, -0.2, 0.05, 0.92, 0.85, 0.9); // jaw/chin
  [-1, 1].forEach(function (side) {
    ball(head, 0.075, skin, side * 0.31, -0.03, 0, 0.42, 1, 0.68); // ear
    var eyeW = ball(head, 0.068, mat(0xffffff), side * 0.125, 0.03, 0.295, 0.85, 1.18, 0.45);
    eyeW.castShadow = false;
    var iris = ball(head, 0.04, mat(o.eye || 0x3a2a4e), side * 0.125, 0.03, 0.335, 0.85, 1.15, 0.5);
    iris.castShadow = false;
    var pup = ball(head, 0.021, mat(0x18101f), side * 0.125, 0.03, 0.36, 0.85, 1.15, 0.5);
    pup.castShadow = false;
    var glint = ball(head, 0.013, mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 1.2 }),
      side * 0.11, 0.065, 0.375); glint.castShadow = false;
    var lid = part(head, new THREE.TorusGeometry(0.07, 0.016, 5, 12, Math.PI), hairD,
      side * 0.125, 0.075, 0.31);
    lid.rotation.z = 0.15 * side; lid.castShadow = false; // upper eyelid line
    var brow = box(head, 0.14, 0.032, 0.04, hairD, side * 0.125, 0.17, 0.31, 0, side * 0.18, side * -0.14);
    brow.castShadow = false;
    var blush = ball(head, 0.062, mat(0xffa894), side * 0.2, -0.11, 0.26, 1, 0.62, 0.35);
    blush.castShadow = false;
  });
  ball(head, 0.045, skinD, 0, -0.07, 0.33, 0.72, 1.05, 0.8); // nose
  var mouth = part(head, new THREE.TorusGeometry(0.075, 0.02, 6, 14, Math.PI), mat(0xa85050), 0, -0.185, 0.3);
  mouth.rotation.z = Math.PI; mouth.castShadow = false;
  ball(head, 0.045, mat(0xc46a6a), 0, -0.235, 0.29, 1.15, 0.55, 0.5).castShadow = false; // lower lip

  // ----- hair / headgear, distinct per NPC -----
  function hairCap(y, z, sy) {
    var cap = ball(head, 0.365, hairM, 0, y, z, 0.96, sy || 1, 0.98);
    return cap;
  }
  function fringeStrands(n, len) {
    for (var i = 0; i < n; i++) {
      var t = n === 1 ? 0 : (i / (n - 1) - 0.5);
      var st = ball(head, 0.11, i % 2 ? hairL : hairM, t * 0.44, 0.3 - Math.abs(t) * 0.06, 0.24,
        0.85, len || 1.15, 0.62);
      st.rotation.z = -t * 0.55;
    }
  }
  if (o.hairStyle === 'long') { // Nara: long layered waves to the waist
    hairCap(0.1, -0.07, 1.02); fringeStrands(5, 1.25);
    [-0.24, 0, 0.24].forEach(function (hx, hi) { // back hair in three wavy columns
      for (var wi = 0; wi < 4; wi++) {
        ball(head, 0.17 - wi * 0.018, wi % 2 ? hairD : hairM,
          hx + Math.sin(wi * 1.7 + hi) * 0.05, -0.28 - wi * 0.34, -0.3 - wi * 0.015,
          0.92, 1.45, 0.72);
      }
    });
    [-1, 1].forEach(function (side) { // front locks over the shoulders
      for (var li = 0; li < 3; li++) {
        ball(head, 0.105 - li * 0.014, li % 2 ? hairL : hairM,
          side * (0.31 - li * 0.015), -0.3 - li * 0.32, 0.16, 0.72, 1.7, 0.72);
      }
      ball(head, 0.055, gold, side * 0.31, -0.98, 0.16); // lock bead
    });
    var circlet = part(head, new THREE.TorusGeometry(0.345, 0.028, 6, 22), gold, 0, 0.24, -0.01);
    circlet.rotation.x = Math.PI / 2 - 0.32;
    var cgem = part(head, new THREE.OctahedronGeometry(0.085),
      mat(0xffd76e, { emissive: 0xffa63c, emissiveIntensity: 1.5 }), 0, 0.34, 0.3);
    cgem.scale.y = 1.35; cgem.castShadow = false; lampGlows.push(cgem);
  } else if (o.hairStyle === 'hat') { // Sari: braided locks under a woven straw hat
    hairCap(0.09, -0.06, 0.98); fringeStrands(4, 0.95);
    [-1, 1].forEach(function (side) {
      for (var bi = 0; bi < 4; bi++) { // braid beads
        ball(head, 0.085 - bi * 0.01, bi % 2 ? hairL : hairM,
          side * (0.32 + (bi % 2) * 0.03), -0.26 - bi * 0.2, 0.13, 0.85, 1.05, 0.85);
      }
      ball(head, 0.05, mat(0xc44a5e), side * 0.33, -1.12, 0.13); // braid tie
    });
    var brim = tube(head, 0.66, 0.7, 0.055, mat(0xe8cf8a), 0, 0.31, 0);
    brim.rotation.z = 0.05;
    [0.42, 0.56].forEach(function (rr2) { // woven rings on the brim
      var ring = part(head, new THREE.TorusGeometry(rr2, 0.016, 5, 26), mat(0xcfa856), 0, 0.345, 0);
      ring.rotation.x = Math.PI / 2; ring.rotation.z = 0.05; ring.castShadow = false;
    });
    tube(head, 0.35, 0.42, 0.3, mat(0xdec078), 0, 0.47, 0);
    var band = part(head, new THREE.TorusGeometry(0.4, 0.045, 6, 20), mat(0xc44a5e), 0, 0.35, 0);
    band.rotation.x = Math.PI / 2;
    ball(head, 0.065, mat(0xff8ab0), 0.36, 0.38, 0.22, 1, 0.8, 1); // hat flower
    ball(head, 0.038, mat(0xffd76e), 0.36, 0.42, 0.27);
  } else if (o.hairStyle === 'helmet') { // Bimo: steel helm, cheek guards, red crest
    ball(head, 0.37, hairM, 0, -0.02, -0.1, 0.95, 0.95, 0.95); // hair under helm at back
    var helm = ball(head, 0.39, steel, 0, 0.15, -0.03, 0.98, 0.94, 1);
    var hBrim = part(head, new THREE.TorusGeometry(0.37, 0.04, 6, 22), gold, 0, 0.13, -0.02);
    hBrim.rotation.x = Math.PI / 2 - 0.12;
    [-1, 1].forEach(function (side) {
      box(head, 0.05, 0.34, 0.3, steel, side * 0.32, -0.14, 0.05, 0, side * 0.12, 0); // cheek guard
      ball(head, 0.035, gold, side * 0.2, 0.3, 0.3).castShadow = false; // rivets
      ball(head, 0.035, gold, side * 0.33, 0.16, 0.18).castShadow = false;
    });
    box(head, 0.075, 0.3, 0.05, steel, 0, -0.04, 0.345); // nose guard, face still readable
    for (var ci = 0; ci < 5; ci++) { // layered crest fins
      var fin = box(head, 0.09, 0.44 - Math.abs(ci - 2) * 0.06, 0.22, mat(ci % 2 ? 0xa83a4e : 0xc44a5e),
        0, 0.62, 0.24 - ci * 0.15, -0.25 + ci * 0.13, 0, 0);
      fin.castShadow = true;
    }
  } else { // Dito: short spiky hair with a cowlick
    hairCap(0.12, -0.06, 0.94); fringeStrands(4, 0.9);
    [[-0.2, 0.42, -0.05, 0.5], [0, 0.5, -0.08, 0.1], [0.2, 0.44, -0.04, -0.45],
     [-0.3, 0.3, -0.12, 0.8], [0.3, 0.32, -0.12, -0.8]].forEach(function (sp) {
      var spike = part(head, new THREE.ConeGeometry(0.11, 0.34, 7), hairM, sp[0], sp[1], sp[2]);
      spike.rotation.z = sp[3];
    });
    var cow = part(head, new THREE.TorusGeometry(0.11, 0.035, 5, 12, Math.PI * 1.2), hairL, 0.1, 0.52, 0.16);
    cow.rotation.set(0.4, 0, -0.7);
  }

  if (o.staff) { // mage staff gripped in the right hand, orb + ring on top
    var staff = new THREE.Group(); staff.name = 'staff'; staff.position.set(0.16, -1.12, 0.12); arms[1].add(staff);
    tube(staff, 0.04, 0.052, 3.2, mat(0x6b4630), 0, 0.62, 0);
    tube(staff, 0.055, 0.055, 0.34, gold, 0, -0.05, 0); // grip wrap at the hand
    var orb = part(staff, new THREE.OctahedronGeometry(0.27),
      mat(0xff9ad8, { emissive: 0xd84aa8, emissiveIntensity: 1.9 }), 0, 2.42, 0);
    orb.scale.y = 1.5; orb.castShadow = false; lampGlows.push(orb);
    var sring = part(staff, new THREE.TorusGeometry(0.32, 0.04, 6, 18), gold, 0, 2.42, 0);
    sring.rotation.x = 0.5;
    [-1, 1].forEach(function (side) {
      var claw = part(staff, new THREE.ConeGeometry(0.07, 0.42, 6), gold, side * 0.17, 2.12, 0);
      claw.rotation.z = side * -0.5;
    });
  }
  if (o.spear) { // guard spear gripped in the right hand, pennant under the tip
    var spear = new THREE.Group(); spear.name = 'spear'; spear.position.set(0.16, -1.12, 0.12); arms[1].add(spear);
    tube(spear, 0.038, 0.038, 3.7, mat(0x7a5230), 0, 0.78, 0);
    tube(spear, 0.052, 0.052, 0.34, leatherD, 0, -0.05, 0); // grip wrap
    var tip = part(spear, new THREE.ConeGeometry(0.12, 0.62, 6),
      mat(0xdfe8f2, { metalness: 0.65, roughness: 0.3, flatShading: true }), 0, 2.92, 0);
    tip.scale.z = 0.4;
    box(spear, 0.05, 0.34, 0.62, mat(0xc44a5e), 0, 2.42, -0.34, 0.12, 0, 0); // pennant
    box(spear, 0.05, 0.12, 0.62, gold, 0, 2.56, -0.34, 0.12, 0, 0);
  }
  var shadow = new THREE.Mesh(new THREE.CircleGeometry(0.58, 20),
    new THREE.MeshBasicMaterial({ color: 0x10102a, transparent: true, opacity: 0.28 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.05; g.add(shadow);
  return { group: g, head: head, legs: legs, arms: arms, phase: rng() * 6, celebrate: false,
    staff: g.getObjectByName('staff'), spear: g.getObjectByName('spear') };
}


var npcs = [];
function addNpc(o, name, title, x, z, lines, behaviour) {
  var p = makePerson(o);
  p.group.position.set(x, 0, z);
  var label = labelSprite(name + ' · ' + title, 0.62);
  label.position.y = (o.height + 1.3) / p.group.scale.x;
  p.group.add(label);
  p.label = label; p.name = name; p.lines = lines; p.lineIdx = 0; p.behaviour = behaviour;
  p.home = { x: x, z: z }; p.target = { x: x, z: z }; p.wait = rr(0, 3); p.moving = false;
  npcs.push(p); return p;
}
var nara = addNpc({ height: 2.88, skin: 0xf6cfa8, hair: 0x4a2e5e, hairStyle: 'long', gown: true,
    dress: 0xe86aa8, trim: 0xffd76e, staff: true, role: 'mage', eye: 0x6a3a8e },
  'Nara', 'Mage', 3.2, 35.6,
  ['Raka! The valley is asleep under the ice.',
   'Light the 5 shrine lanterns, one region at a time.',
   'First, please chase away the 3 jelly monsters.',
   'Then follow the lantern route to the Summit Gate!'], 'stand');
var bimo = addNpc({ height: 3.02, skin: 0xc98a5e, hair: 0x2e2018, hairStyle: 'helmet',
    dress: 0x5a6ab0, trim: 0xe8c97a, pants: 0x3e4a72, spear: true, armor: true, role: 'guard' },
  'Bimo', 'Guard', 8.5, 40,
  ['I guard Ember Village, Raka.',
   'Jellies hop near the pinewood. Mind your HP bar!',
   'The fountain water heals you. Drink deep.'], 'patrol');
var sari = addNpc({ height: 2.8, skin: 0xe8b088, hair: 0x33241a, hairStyle: 'hat', gown: true,
    dress: 0x3fae8a, trim: 0xfff3d0, apron: true, role: 'seller', eye: 0x4a3220 },
  'Sari', 'Seller', -5.2, 35.9,
  ['Warm buns! Sweet seeds! All for a smile.',
   'Glowing seeds hide along the lantern route.',
   'Pick them up with E. They love the light.'], 'stand');
var dito = addNpc({ height: 1.94, skin: 0xf0be96, hair: 0x24304e, hairStyle: 'short',
    dress: 0xf2a63c, trim: 0xc44a5e, pants: 0x3f7d9e, role: 'kid', eye: 0x2a4a6e },
  'Dito', 'Village kid', 4.6, 42.5,
  ['I ran around the fountain ten times!',
   'When you light a lantern, flowers pop up. Watch!',
   'The Stone Warden is HUGE. Bring your sword!'], 'circle');

// ---------- monsters ----------
// Big monster HP bar: one canvas sprite, thick white rim, dark track, bright
// fill anchored left, and the HP number written inside so it reads at 300px.
function hpBar(w, maxHp) {
  var cv = document.createElement('canvas'); cv.width = 512; cv.height = 104;
  var tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(w, w * 104 / 512, 1); sp.renderOrder = 6;
  var g = new THREE.Group(); g.add(sp);
  g.userData = { cv: cv, tex: tex, maxHp: maxHp };
  setHpBar(g, 1, maxHp);
  return g;
}
function setHpBar(bar, frac, hp) {
  var u = bar.userData, g = u.cv.getContext('2d');
  frac = clamp(frac, 0, 1);
  if (hp === undefined) hp = Math.round(frac * u.maxHp);
  g.clearRect(0, 0, 512, 104);
  function rr(x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  rr(4, 4, 504, 96, 46); g.fillStyle = '#fff8e7'; g.fill();          // thick white rim
  rr(16, 16, 480, 72, 36); g.fillStyle = 'rgba(22,16,42,0.92)'; g.fill(); // dark track
  if (frac > 0.01) {
    g.save(); rr(16, 16, 480, 72, 36); g.clip();
    g.fillStyle = frac > 0.45 ? '#57e85e' : (frac > 0.2 ? '#ffd76e' : '#ff5a5a');
    g.fillRect(16, 16, 480 * frac, 72);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(16, 16, 480 * frac, 26);
    g.restore();
  }
  g.font = '900 52px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 9; g.strokeStyle = 'rgba(22,16,42,0.92)';
  var txt = Math.max(0, Math.round(hp)) + ' / ' + u.maxHp;
  g.strokeText(txt, 256, 55); g.fillStyle = '#ffffff'; g.fillText(txt, 256, 55);
  u.tex.needsUpdate = true;
}
var monsters = [];
function makeJelly(x, z, size) {
  var g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  var bodyM = mat(0x5ed86e, { transparent: true, opacity: 0.78, roughness: 0.25,
    emissive: 0x1a6e2a, emissiveIntensity: 0.55 });
  var body = part(g, new THREE.SphereGeometry(1.05, 22, 16), bodyM, 0, 0.95, 0);
  body.scale.set(1, 0.86, 1);
  var core = part(g, new THREE.SphereGeometry(0.55, 14, 10),
    mat(0xb8ffb0, { emissive: 0x3aa84a, emissiveIntensity: 0.9, transparent: true, opacity: 0.9 }), 0, 0.85, 0);
  core.scale.set(1, 0.85, 1); core.castShadow = false;
  [-1, 1].forEach(function (side) {
    var eyeW = part(g, new THREE.SphereGeometry(0.24, 12, 10), mat(0xffffff), side * 0.38, 1.28, 0.86);
    eyeW.scale.set(0.85, 1.15, 0.5); eyeW.castShadow = false;
    var pupil = part(g, new THREE.SphereGeometry(0.12, 10, 8), mat(0x1a2a1a), side * 0.38, 1.3, 1.04);
    pupil.scale.set(0.8, 1.2, 0.5); pupil.castShadow = false;
    var blush = part(g, new THREE.SphereGeometry(0.16, 8, 8), mat(0xffa8c8), side * 0.68, 0.92, 0.78);
    blush.scale.set(1, 0.62, 0.4); blush.castShadow = false;
  });
  var mouth = part(g, new THREE.TorusGeometry(0.2, 0.045, 6, 14, Math.PI), mat(0x1a5a2a), 0, 0.88, 0.98);
  mouth.rotation.z = Math.PI; mouth.castShadow = false;
  part(g, new THREE.CylinderGeometry(0.05, 0.07, 0.5, 6), mat(0x2e8a3a), 0, 1.95, 0); // sprout stem
  [-1, 1].forEach(function (side) {
    var leaf = part(g, new THREE.SphereGeometry(0.34, 10, 8), mat(0x4dc95e), side * 0.3, 2.28, 0);
    leaf.scale.set(1.25, 0.42, 0.6); leaf.rotation.z = side * 0.55;
  });
  var shadow = new THREE.Mesh(new THREE.CircleGeometry(1.0, 20),
    new THREE.MeshBasicMaterial({ color: 0x10102a, transparent: true, opacity: 0.3 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.05; g.add(shadow);
  g.scale.setScalar(size);
  var bar = hpBar(3.1, 60); bar.position.y = 3.15; g.add(bar);
  var m = { kind: 'jelly', group: g, body: body, core: core, bar: bar, hp: 60, maxHp: 60,
    x: x, z: z, home: { x: x, z: z }, phase: rng() * 6, alive: true, hitFlash: 0, touchCd: 0, size: size };
  monsters.push(m); return m;
}
makeJelly(-9, 6, 1.0);
makeJelly(6, -15, 1.12);
makeJelly(-6, -21, 0.94);

function makeWarden(x, z) {
  var g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  var stoneM = mat(0xa2a7c0, { flatShading: true, emissive: 0x2a2e48, emissiveIntensity: 0.35 }), darkM = mat(0x7c81a0, { flatShading: true }),
      mossM = mat(0x4da653, { flatShading: true });
  var legs = [], arms = [];
  [-1, 1].forEach(function (side) {
    var hip = new THREE.Group(); hip.position.set(side * 0.85, 2.5, 0); g.add(hip);
    part(hip, new THREE.IcosahedronGeometry(0.95, 0), darkM, 0, -1.05, 0).scale.set(0.85, 1.25, 0.9);
    part(hip, new THREE.BoxGeometry(1.15, 0.55, 1.7), stoneM, 0, -2.25, 0.3); // foot
    legs.push(hip);
    var sh = new THREE.Group(); sh.position.set(side * 2.15, 5.1, 0); g.add(sh);
    part(sh, new THREE.IcosahedronGeometry(1.05, 0), stoneM, side * 0.25, -0.3, 0); // shoulder boulder
    part(sh, new THREE.IcosahedronGeometry(0.72, 0), darkM, side * 0.55, -1.9, 0).scale.set(0.8, 1.5, 0.8);
    var fist = part(sh, new THREE.IcosahedronGeometry(0.95, 0), stoneM, side * 0.7, -3.5, 0.1);
    fist.scale.set(1, 0.9, 1.05);
    var moss = part(sh, new THREE.SphereGeometry(0.55, 10, 8), mossM, side * 0.2, 0.45, 0.3);
    moss.scale.set(1.2, 0.4, 0.9);
    arms.push(sh);
  });
  var body = part(g, new THREE.IcosahedronGeometry(2.15, 1), stoneM, 0, 4.1, 0);
  body.scale.set(1.08, 1, 0.92);
  part(g, new THREE.IcosahedronGeometry(1.35, 1), darkM, 0, 3.3, 0.75).scale.set(1, 0.85, 0.55); // belly plate
  var moss1 = part(g, new THREE.SphereGeometry(0.85, 12, 10), mossM, -1.5, 5.2, 0.6);
  moss1.scale.set(1.2, 0.45, 0.9);
  var moss2 = part(g, new THREE.SphereGeometry(0.65, 12, 10), mossM, 1.7, 4.7, -0.4);
  moss2.scale.set(1.1, 0.4, 0.9);
  // purple crystals on the back and shoulders
  [[-1.3, 6.1, -0.9, 1.5], [0.2, 6.6, -1.1, 1.9], [1.5, 6.0, -0.8, 1.3], [-2.4, 5.9, -0.3, 1.0]].forEach(function (p) {
    var cr = part(g, new THREE.OctahedronGeometry(0.72),
      mat(0xcdb4ff, { emissive: 0x8a4aff, emissiveIntensity: 2.4, flatShading: true }), p[0], p[1], p[2]);
    cr.scale.y = p[3]; cr.rotation.z = rr(-0.25, 0.25);
  });
  var head = new THREE.Group(); head.position.set(0, 6.55, 0.25); g.add(head);
  var skull = part(head, new THREE.IcosahedronGeometry(1.25, 1), stoneM, 0, 0, 0);
  skull.scale.set(1.05, 0.92, 0.95);
  part(head, new THREE.BoxGeometry(1.7, 0.42, 0.5), stoneM, 0, 0.52, 0.9); // heavy brow, lifted clear of the eyes
  [-1, 1].forEach(function (side) {
    var eye = part(head, new THREE.SphereGeometry(0.31, 12, 10),
      mat(0xffe98a, { emissive: 0xff8a2a, emissiveIntensity: 3.2 }), side * 0.45, 0.08, 1.08);
    eye.castShadow = false; lampGlows.push(eye);
  });
  part(head, new THREE.BoxGeometry(1.25, 0.5, 0.55), darkM, 0, -0.72, 0.82); // jaw
  for (var t = 0; t < 4; t++) { // stone teeth
    part(head, new THREE.ConeGeometry(0.11, 0.34, 5), mat(0xe8e2d4, { flatShading: true }),
      -0.42 + t * 0.28, -0.38, 1.05).rotation.x = Math.PI;
  }
  var hmoss = part(head, new THREE.SphereGeometry(0.6, 10, 8), mossM, -0.6, 0.85, -0.2);
  hmoss.scale.set(1.2, 0.4, 1);
  var shadow = new THREE.Mesh(new THREE.CircleGeometry(2.7, 24),
    new THREE.MeshBasicMaterial({ color: 0x10102a, transparent: true, opacity: 0.34 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.05; g.add(shadow);
  var bar = hpBar(6.4, 320); bar.position.y = 9.15; g.add(bar);
  var label = labelSprite('Stone Warden', 1.25, '#ffb8a8');
  label.position.y = 10.55; g.add(label);
  var m = { kind: 'warden', group: g, body: body, bar: bar, legs: legs, arms: arms, head: head,
    label: label, hp: 320, maxHp: 320, x: x, z: z, home: { x: x, z: z }, phase: 0, alive: true,
    hitFlash: 0, touchCd: 0, size: 1, slamT: -1 };
  monsters.push(m); return m;
}
var warden = makeWarden(0, -51.5);

// ---------- particles: snow in frozen zones, petals + fireflies when blooming ----------
function makeParticles(count, color, size, opacity) {
  var geo = new THREE.BufferGeometry(), pts = new Float32Array(count * 3);
  for (var i = 0; i < count; i++) {
    pts[i * 3] = rr(-58, 58); pts[i * 3 + 1] = rr(0.4, 15); pts[i * 3 + 2] = rr(-64, 58);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  var p = new THREE.Points(geo, new THREE.PointsMaterial({ color: color, size: size,
    transparent: true, opacity: opacity, depthWrite: false }));
  scene.add(p); return p;
}
var snowPts = makeParticles(650, 0xffffff, 0.16, 0.85);
var petalPts = makeParticles(420, 0xffb8d0, 0.2, 0.0);
var fireflyPts = makeParticles(260, 0xffe98a, 0.22, 0.0);

// floating damage numbers
var damageSprites = [];
function damageNumber(x, y, z, text, color) {
  var cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
  var g = cv.getContext('2d');
  g.font = '900 76px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 12; g.strokeStyle = 'rgba(26,16,40,0.9)';
  g.strokeText(text, 128, 64); g.fillStyle = color || '#ffd76e'; g.fillText(text, 128, 64);
  var tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(3.4, 1.7, 1); sp.position.set(x, y, z); scene.add(sp);
  damageSprites.push({ sp: sp, t: 0 });
}

// ---------- hero: Meshy 3D Raka, colour from a separate image, two layers ----------
// The model's built-in texture alone can render plain white on some phones, so
// colour is loaded from assets/raka-warna.jpg and applied twice at once: as the
// material map AND baked into vertex colours sampled through the UVs (vertex
// colour is the square root of the sampled colour, so map x vertex = original).
var hero = new THREE.Group(); hero.position.set(0, 0, 45); scene.add(hero);
var heroInner = null, heroReady = false, mixer = null, actions = {}, currentAction = null, currentName = '';
var actionLock = false, sitting = false, attackT = -1, drawBlend = 0, sitAmount = 0;
var heroYaw = Math.PI; // facing the village / Nara at start (towards -z)
hero.rotation.y = heroYaw;
var heroShadow = new THREE.Mesh(new THREE.CircleGeometry(0.72, 24),
  new THREE.MeshBasicMaterial({ color: 0x10102a, transparent: true, opacity: 0.3 }));
heroShadow.rotation.x = -Math.PI / 2; heroShadow.position.y = 0.06; hero.add(heroShadow);
var heroLight = new THREE.PointLight(0xffd9a0, 14, 13, 1.8);
heroLight.position.set(1.5, 4.2, 1.5); hero.add(heroLight);

function startAction(name, fade, force) {
  if (!mixer || !actions[name] || (!force && currentName === name)) return;
  var next = actions[name], prev = currentAction;
  next.reset(); next.enabled = true; next.setEffectiveWeight(1);
  if ((name === 'walk' || name === 'run') && prev && (currentName === 'walk' || currentName === 'run')) {
    next.time = (prev.time / prev.getClip().duration) * next.getClip().duration; // keep leg phase
  }
  next.play();
  if (prev && prev !== next) prev.crossFadeTo(next, fade || 0.22, false);
  currentAction = next; currentName = name;
}
function playOnce(name) {
  if (!heroReady || actionLock || sitting) return false;
  actionLock = true;
  if (name === 'attack') attackT = 0;
  startAction(name, 0.16, true);
  return true;
}
// Sit on the floor with the Meshy preset; standing is the same clip reversed,
// so Raka rises the way a person gets up from the floor.
function toggleSit() {
  if (!heroReady || (actionLock && currentName !== 'sit')) return;
  sitting = !sitting; actionLock = true;
  var act = actions.sit, prev = currentAction;
  act.enabled = true; act.paused = false; act.setEffectiveWeight(1);
  act.timeScale = sitting ? 1.25 : -1.25;
  if (sitting) { if (currentName !== 'sit') act.time = 0; }
  else if (currentName !== 'sit') act.time = act.getClip().duration;
  act.play();
  if (prev && prev !== act) prev.crossFadeTo(act, 0.3, false);
  currentAction = act; currentName = 'sit';
}

var colorState = { ready: false, failed: false, canvas: null, data: null };
var colorImg = new Image();
colorImg.onload = function () {
  try {
    var cv = document.createElement('canvas');
    cv.width = colorImg.naturalWidth; cv.height = colorImg.naturalHeight;
    var ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(colorImg, 0, 0);
    colorState.canvas = cv;
    colorState.data = ctx.getImageData(0, 0, cv.width, cv.height).data;
    colorState.ready = true;
  } catch (e) { colorState.failed = true; }
  maybeFinishHero();
};
colorImg.onerror = function () { colorState.failed = true; maybeFinishHero(); };
colorImg.src = 'assets/raka-warna.jpg';
setTimeout(function () {
  if (!colorState.ready && !colorState.failed) { colorState.failed = true; maybeFinishHero(); }
}, 9000);

function applyHeroColors(mesh) {
  var cv = colorState.canvas, data = colorState.data;
  var uv = mesh.geometry.attributes.uv, colors = new Float32Array(uv.count * 3);
  for (var i = 0; i < uv.count; i++) {
    var u = uv.getX(i) % 1; if (u < 0) u += 1;
    var v = uv.getY(i) % 1; if (v < 0) v += 1;
    var px = Math.min(cv.width - 1, (u * cv.width) | 0);
    var py = Math.min(cv.height - 1, (v * cv.height) | 0);
    var o = (py * cv.width + px) * 4;
    for (var c = 0; c < 3; c++) {
      var srgb = data[o + c] / 255;
      var lin = srgb <= 0.04045 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
      colors[i * 3 + c] = Math.pow(lin, 0.45); // root of the colour: map x vertex = original
    }
  }
  mesh.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  var tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 4;
  mesh.material = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true,
    roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
}

// Sword is a separate clean object: scabbard on the left hip, blade sheathed at
// the hip while idle/walking/sitting, held in the right hand during the Attack
// preset. Draw first, then slash; the blade is one rigid straight piece.
var swordGroup = null, scabbardGroup = null, swordBones = {}, swordRest = {};
// Grip transform in RightHand bone space: offset from the wrist bone origin
// into the fist, plus the blade's rotation relative to the hand bone axes.
var GRIP_EULER = [Math.PI, 0, 0], GRIP_OFFSET = [0, 0.08, 0];
var SHEATH_POS = new THREE.Vector3(0.185, 1.005, 0.03); // model units, body height 1.9
// Tilted well back from vertical: a near-vertical scabbard read as a long
// brown rod hanging to the boot in follow-through frames and hid the grip.
var SHEATH_DIR = new THREE.Vector3(0.85, -1, -0.2).normalize();
function buildSword() {
  var steel = new THREE.MeshStandardMaterial({ color: 0xdfe8f2, metalness: 0.65, roughness: 0.28 });
  var gold = new THREE.MeshStandardMaterial({ color: 0xe8c97a, metalness: 0.55, roughness: 0.35 });
  var leather = mat(0x5a3a26);
  swordGroup = new THREE.Group();
  part(swordGroup, new THREE.BoxGeometry(0.105, 0.62, 0.03), steel, 0, 0.42, 0);
  var glowEdge = part(swordGroup, new THREE.BoxGeometry(0.125, 0.62, 0.012),
    new THREE.MeshBasicMaterial({ color: 0xffe98a, transparent: true, opacity: 0.55 }), 0, 0.42, 0);
  glowEdge.castShadow = false;
  part(swordGroup, new THREE.BoxGeometry(0.012, 0.5, 0.016),
    new THREE.MeshStandardMaterial({ color: 0xaebfd2, metalness: 0.6, roughness: 0.35 }), 0, 0.37, 0);
  var tip = part(swordGroup, new THREE.ConeGeometry(0.075, 0.18, 4), steel, 0, 0.82, 0);
  tip.scale.set(0.72, 1, 0.3); tip.rotation.y = Math.PI / 4;
  part(swordGroup, new THREE.BoxGeometry(0.26, 0.04, 0.07), gold, 0, 0.095, 0); // guard
  [-1, 1].forEach(function (side) {
    part(swordGroup, new THREE.SphereGeometry(0.03, 10, 8), gold, side * 0.09, 0.095, 0);
  });
  part(swordGroup, new THREE.CylinderGeometry(0.023, 0.025, 0.17, 12), leather, 0, 0, 0); // grip
  for (var i = 0; i < 4; i++) {
    part(swordGroup, new THREE.TorusGeometry(0.026, 0.007, 8, 16), mat(0x8a5a34), 0, -0.06 + i * 0.04, 0)
      .rotation.x = Math.PI / 2;
  }
  part(swordGroup, new THREE.SphereGeometry(0.034, 12, 10), gold, 0, -0.115, 0); // pommel
  scabbardGroup = new THREE.Group();
  var sheath = part(scabbardGroup, new THREE.CylinderGeometry(0.05, 0.032, 0.64, 4), leather, 0, -0.32, 0);
  sheath.scale.z = 0.48; sheath.rotation.y = Math.PI / 4;
  part(scabbardGroup, new THREE.BoxGeometry(0.095, 0.05, 0.055), gold, 0, -0.01, 0);
  var shoe = part(scabbardGroup, new THREE.ConeGeometry(0.034, 0.1, 4), gold, 0, -0.68, 0);
  shoe.scale.z = 0.48; shoe.rotation.x = Math.PI; shoe.rotation.y = Math.PI / 4;
  part(scabbardGroup, new THREE.TorusGeometry(0.045, 0.012, 8, 16), gold, 0.05, 0.02, 0).rotation.y = Math.PI / 2;
  swordGroup.traverse(function (m) { if (m.isMesh) m.castShadow = true; });
  scabbardGroup.traverse(function (m) { if (m.isMesh) m.castShadow = true; });
  swordGroup.matrixAutoUpdate = false; scabbardGroup.matrixAutoUpdate = false;
}
var _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3(),
    _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(),
    _s1 = new THREE.Vector3(), _s2 = new THREE.Vector3(), _m4 = new THREE.Matrix4();
function blendMatrix(out, a, b, t) {
  a.decompose(_p1, _q1, _s1); b.decompose(_p2, _q2, _s2);
  _p1.lerp(_p2, t); _q1.slerp(_q2, t); _s1.lerp(_s2, t);
  out.compose(_p1, _q1, _s1); return out;
}
function setupSword(parent, skinned) {
  buildSword();
  parent.add(scabbardGroup); parent.add(swordGroup);
  skinned.skeleton.bones.forEach(function (bone) {
    var key = bone.name.replace(/^mixamorig:?/, '');
    if (key === 'Hips' || key === 'LeftUpLeg' || key === 'RightHand') swordBones[key] = bone;
  });
  parent.updateMatrixWorld(true);
  var invParent = new THREE.Matrix4().copy(parent.matrixWorld).invert();
  Object.keys(swordBones).forEach(function (key) {
    var rel = new THREE.Matrix4().multiplyMatrices(invParent, swordBones[key].matrixWorld);
    swordRest[key] = new THREE.Matrix4().copy(rel).invert();
  });
}
var _sheathQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), SHEATH_DIR);
var _bladeQ = _sheathQ.clone().multiply(
  new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI));
function updateSword() {
  if (!swordGroup || !swordBones.Hips || !heroInner) return;
  hero.updateMatrixWorld(true);
  var invParent = _m4.copy(heroInner.matrixWorld).invert();
  function follow(boneKey, out) {
    out.multiplyMatrices(invParent, swordBones[boneKey].matrixWorld);
    out.multiply(swordRest[boneKey]); return out;
  }
  // scabbard follows the hips; while sitting it partly follows the left thigh
  // so its tip never sinks through the floor
  var sheathedBase = blendMatrix(new THREE.Matrix4(),
    follow('Hips', new THREE.Matrix4()), follow('LeftUpLeg', new THREE.Matrix4()), sitAmount * 0.72);
  var sheathLocal = new THREE.Matrix4().compose(SHEATH_POS, _sheathQ, new THREE.Vector3(1, 1, 1));
  scabbardGroup.matrix.multiplyMatrices(sheathedBase, sheathLocal);
  scabbardGroup.matrixWorldNeedsUpdate = true;
  var gripPos = SHEATH_POS.clone().addScaledVector(SHEATH_DIR, -0.1);
  var sheathed = new THREE.Matrix4().multiplyMatrices(sheathedBase,
    new THREE.Matrix4().compose(gripPos, _bladeQ, new THREE.Vector3(1, 1, 1)));
  // Held = the sword parented to the RightHand bone itself (hand transform in
  // model space, then the grip offset/rotation in hand-bone space), so the
  // grip is inside the fist at every point of the slash. The old formula
  // applied the hand's motion delta to the hip/sheath position, which left
  // the sword floating beside the head while both hands were empty.
  var held = new THREE.Matrix4().multiplyMatrices(invParent, swordBones.RightHand.matrixWorld)
    .multiply(new THREE.Matrix4().makeTranslation(GRIP_OFFSET[0], GRIP_OFFSET[1], GRIP_OFFSET[2]))
    .multiply(new THREE.Matrix4().makeRotationFromEuler(
      new THREE.Euler(GRIP_EULER[0], GRIP_EULER[1], GRIP_EULER[2], 'YXZ')));
  blendMatrix(new THREE.Matrix4(), sheathed, held, drawBlend);
  // blendMatrix wrote into a throwaway; redo into the sword matrix directly:
  var m = new THREE.Matrix4();
  blendMatrix(m, sheathed, held, drawBlend);
  swordGroup.matrix.copy(m); swordGroup.matrixWorldNeedsUpdate = true;
}

// True standing idle from the model's rest pose (both feet planted, arms
// relaxed) plus a whisper of breathing. Not a slice of the walk cycle.
function makeIdleClip(bones) {
  var tracks = [];
  bones.forEach(function (bone) {
    var p = bone.position, q = bone.quaternion;
    tracks.push(new THREE.VectorKeyframeTrack(bone.name + '.position', [0, 4],
      [p.x, p.y, p.z, p.x, p.y, p.z]));
    var amp = 0;
    if (bone.name.indexOf('Spine2') >= 0) amp = 0.03;
    else if (bone.name.indexOf('Head') >= 0) amp = -0.018;
    else if ((bone.name.indexOf('LeftArm') >= 0 || bone.name.indexOf('RightArm') >= 0) &&
             bone.name.indexOf('ForeArm') < 0) amp = 0.02;
    if (amp) {
      var dq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), amp);
      var q2 = q.clone().multiply(dq);
      tracks.push(new THREE.QuaternionKeyframeTrack(bone.name + '.quaternion', [0, 2, 4],
        [q.x, q.y, q.z, q.w, q2.x, q2.y, q2.z, q2.w, q.x, q.y, q.z, q.w]));
    } else {
      tracks.push(new THREE.QuaternionKeyframeTrack(bone.name + '.quaternion', [0, 4],
        [q.x, q.y, q.z, q.w, q.x, q.y, q.z, q.w]));
    }
  });
  return new THREE.AnimationClip('Idle', 4, tracks);
}

var heroLoaded = false, heroModel = null, heroClips = null, heroBones = [];
function maybeFinishHero() {
  try { finishHero(); } catch (e) {
    document.getElementById('loading').querySelector('p').textContent =
      'Raka could not load. Please reload the page.';
  }
}
function finishHero() {
  if (!heroLoaded || heroReady) return;
  if (!colorState.ready && !colorState.failed) return;
  var m = heroModel, skinned = null;
  m.traverse(function (o) { if (o.isSkinnedMesh) skinned = o; });
  if (skinned) {
    if (colorState.ready) applyHeroColors(skinned);
    else { skinned.material.metalness = 0; skinned.material.roughness = 0.88; }
  }
  heroInner = m; hero.add(m); m.updateMatrixWorld(true);
  if (skinned) setupSword(m, skinned);
  mixer = new THREE.AnimationMixer(m);
  actions = {
    idle: mixer.clipAction(heroBones.length ? makeIdleClip(heroBones) : heroClips.Walking),
    walk: mixer.clipAction(heroClips.Walking),
    run: mixer.clipAction(heroClips.Running),
    sit: mixer.clipAction(heroClips.Sit_Floor_Natural || heroClips.Sit),
    pickup: mixer.clipAction(heroClips.Pick_Up),
    attack: mixer.clipAction(heroClips.Attack || heroClips.Sword_Draw_Slash)
  };
  ['sit', 'pickup', 'attack'].forEach(function (n) {
    actions[n].setLoop(THREE.LoopOnce, 1); actions[n].clampWhenFinished = true;
  });
  actions.pickup.timeScale = 1.2;
  actions.attack.timeScale = 1.5;
  mixer.addEventListener('finished', function (e) {
    if (e.action === actions.pickup || e.action === actions.attack) {
      actionLock = false; attackT = -1; drawBlend = 0; startAction('idle', 0.25);
    } else if (e.action === actions.sit) {
      actionLock = false;
      if (!sitting) startAction('idle', 0.3);
    }
  });
  heroReady = true; startAction('idle', 0.01); mixer.update(0); updateSword();
  document.getElementById('loading').style.display = 'none';
  if (SHOT) stageShot(SHOT);
}
new THREE.GLTFLoader().load('assets/raka-animasi-kecil.glb', function (g) {
  var m = g.scene;
  var b1 = new THREE.Box3().setFromObject(m), size = b1.getSize(new THREE.Vector3());
  m.scale.setScalar(2.7 / size.y); // Raka is 2.7 tall; house doors (3.1) stand taller
  var b2 = new THREE.Box3().setFromObject(m);
  m.position.set(-(b2.min.x + b2.max.x) / 2, -b2.min.y, -(b2.min.z + b2.max.z) / 2);
  var skinned = null;
  m.traverse(function (o) {
    if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; }
    if (o.isSkinnedMesh) skinned = o;
  });
  heroBones = skinned ? skinned.skeleton.bones : [];
  heroClips = {}; g.animations.forEach(function (c) { heroClips[c.name] = c; });
  heroModel = m; heroLoaded = true; maybeFinishHero();
}, undefined, function () {
  document.getElementById('loading').querySelector('p').textContent =
    'Raka could not load. Please reload the page.';
});


// ---------- wind-cart (rideable vehicle) + 12 named landmarks ----------
var cart = { group: null, wheels: [], sail: null, yaw: Math.PI, speed: 0, riding: false };
(function buildCart() {
  var g = new THREE.Group(); g.position.set(3.2, 0, 43.5); g.rotation.y = Math.PI; scene.add(g);
  var wood = mat(0x9a6e42), wood2 = mat(0x7a5230), red = mat(0xc44a3c);
  part(g, new THREE.BoxGeometry(1.9, 0.22, 3.1), wood, 0, 0.78, 0);            // bed
  part(g, new THREE.BoxGeometry(1.9, 0.55, 0.16), wood2, 0, 1.12, -1.5);       // back board
  [-0.88, 0.88].forEach(function (sx) { part(g, new THREE.BoxGeometry(0.14, 0.5, 3.1), wood2, sx, 1.1, 0); });
  part(g, new THREE.BoxGeometry(1.5, 0.42, 0.7), red, 0, 1.08, -0.85);         // bench cushion
  part(g, new THREE.BoxGeometry(0.62, 0.62, 0.62), mat(0xb5503c), -0.5, 1.2, 1.05); // crates
  part(g, new THREE.BoxGeometry(0.5, 0.5, 0.5), mat(0xe8a33c), 0.42, 1.14, 1.12);
  part(g, new THREE.CylinderGeometry(0.09, 0.11, 4.6, 8), wood2, 0, 3.0, 0.55); // mast
  // triangular sail (canvas texture with sun emblem)
  var scv = document.createElement('canvas'); scv.width = scv.height = 256;
  var sg = scv.getContext('2d'); sg.fillStyle = '#fff3d0'; sg.fillRect(0, 0, 256, 256);
  sg.fillStyle = '#e86a3c'; sg.beginPath(); sg.arc(96, 92, 46, 0, 7); sg.fill();
  sg.fillStyle = '#ffd76e'; sg.beginPath(); sg.arc(96, 92, 30, 0, 7); sg.fill();
  sg.fillStyle = '#2e7d6e'; sg.fillRect(0, 196, 256, 26);
  var stex = new THREE.CanvasTexture(scv); stex.colorSpace = THREE.SRGBColorSpace;
  var sailGeo = new THREE.BufferGeometry();
  sailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
    0, 5.15, 0.55,  0, 1.55, 0.55,  0, 1.85, -1.85]), 3));
  sailGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0]), 2));
  sailGeo.computeVertexNormals();
  cart.sail = new THREE.Mesh(sailGeo, new THREE.MeshStandardMaterial({
    map: stex, side: THREE.DoubleSide, roughness: 0.9 }));
  cart.sail.castShadow = true; g.add(cart.sail);
  part(g, new THREE.CylinderGeometry(0.05, 0.05, 2.6, 7), wood2, 0, 1.72, -0.62).rotation.x = Math.PI / 2.25;
  var flag = part(g, new THREE.ConeGeometry(0.34, 1.15, 4), mat(0xe86a3c, { emissive: 0x883311, emissiveIntensity: 0.5 }), 0, 5.42, 0.1);
  flag.rotation.z = Math.PI / 2; flag.scale.z = 0.25;
  [[-1.02, 1.05], [1.02, 1.05], [-1.02, -1.05], [1.02, -1.05]].forEach(function (wp) {
    var w = new THREE.Group(); w.position.set(wp[0], 0.52, wp[1]); g.add(w);
    var tire = part(w, new THREE.TorusGeometry(0.46, 0.13, 10, 22), mat(0x4a3226));
    tire.rotation.y = Math.PI / 2;
    for (var sp = 0; sp < 3; sp++) {
      var spoke = part(w, new THREE.BoxGeometry(0.07, 0.86, 0.07), mat(0xe8c97a));
      spoke.rotation.x = sp * Math.PI / 3;
    }
    part(w, new THREE.SphereGeometry(0.15, 10, 8), mat(0xc44a3c));
    cart.wheels.push(w);
  });
  var lamp = part(g, new THREE.OctahedronGeometry(0.3),
    mat(0xffd76e, { emissive: 0xffa63c, emissiveIntensity: 2.2 }), 0, 1.55, 1.62);
  lamp.scale.y = 1.5; lamp.castShadow = false;
  var cl = labelSprite('Wind-Cart · F to ride', 0.8, '#ffe9a3');
  cl.position.set(0, 6.15, 0); g.add(cl); cart.label = cl;
  cart.group = g;
})();
var LANDMARKS = [
  ['Ember Fountain', 0, 40], ['Sari’s Market Stall', -6, 37], ['Village Lantern', 7, 31],
  ['Old Pine Arch', -2, 21], ['Pinewood Lantern', -4, 15], ['Mushroom Hollow', -16, 6],
  ['Mirror Bridge', 8, -8], ['Lake Lantern', 16, -8], ['Sunken Bell', 24, -16],
  ['Ruins Lantern', -11, -30], ['Cave Mouth', -19, -33], ['Summit Gate', 0, -52]
];
var landmarkSigns = [];
LANDMARKS.forEach(function (lm) {
  var sign = new THREE.Group(); scene.add(sign); landmarkSigns.push(sign);
  part(sign, new THREE.CylinderGeometry(0.09, 0.12, 2.6, 7), mat(0x6b4630), lm[1] + 2.9, 1.3, lm[2] - 2.3);
  var board = part(sign, new THREE.BoxGeometry(1.7, 0.62, 0.1), mat(0x8a5a34), lm[1] + 2.9, 2.55, lm[2] - 2.3);
  board.rotation.y = 0.5;
  var gem = part(sign, new THREE.OctahedronGeometry(0.2),
    mat(0x5ec8e8, { emissive: 0x2a7ab8, emissiveIntensity: 1.6 }), lm[1] + 2.9, 3.15, lm[2] - 2.3);
  gem.castShadow = false;
});
function taskCount() {
  var t = 0;
  if (state.talked) t++;
  ['Bimo', 'Sari', 'Dito'].forEach(function (n) { if (state.talkedTo[n]) t++; });
  t += Math.min(3, state.jellies);
  t += litCount();
  if (state.wardenDown) t++;
  if (state.gateOpen) t++;
  if (state.seeds >= 6) t++;
  if (state.seeds >= 12) t++;
  if (state.rodeCart) t++;
  if (landmarkCount() >= 12) t++;
  return t; // of 18 (a landmarks>=6 tier as well would make 19)
}
function toggleCart() {
  if (!heroReady || mapOpen || sitting) return;
  if (cart.riding) {
    cart.riding = false; cart.speed = 0;
    hero.position.x += Math.cos(cart.yaw) * 2.2; hero.position.z -= Math.sin(cart.yaw) * 2.2;
    hero.position.y = 0; say('Wind-Cart', 'Parked. The valley road is yours on foot again.');
    refreshHud(); return;
  }
  if (dist2(hero.position.x, hero.position.z, cart.group.position.x, cart.group.position.z) > 4.2) return;
  cart.riding = true; state.rodeCart = true;
  say('Wind-Cart', 'W/S drive · A/D steer · F hop off. Cross the whole valley!');
  refreshHud();
}

// ---------- HUD / quest ----------
var el = function (id) { return document.getElementById(id); };
var QUEST_STEPS = [
  'Talk to Nara the mage',
  'Defeat the 3 jelly monsters',
  'Light the 5 shrine lanterns',
  'Defeat the Stone Warden',
  'Open the Summit Gate'
];
function objectiveText() {
  if (!state.talked) return 'Talk to Nara the mage';
  if (state.jellies < 3) return 'Defeat the jellies (' + state.jellies + ' / 3)';
  if (litCount() < 5) {
    var next = state.lanterns.indexOf(false);
    return 'Light the ' + LANTERN_NAMES[next] + ' (' + litCount() + ' / 5)';
  }
  if (!state.wardenDown) return 'Defeat the Stone Warden';
  if (!state.gateOpen) return 'Open the Summit Gate';
  return 'The valley is awake!';
}
function refreshHud() {
  el('lanternCount').textContent = litCount() + ' / 5';
  el('jellyCount').textContent = state.jellies + ' / 3';
  el('seeds').textContent = 'Glowing seeds: ' + state.seeds + ' / 12';
  var hpFrac = clamp(state.hp / state.maxHp, 0, 1);
  el('hpfill').style.width = (hpFrac * 100).toFixed(1) + '%';
  el('hpfill').style.background = hpFrac > 0.45
    ? 'linear-gradient(180deg,#ff8a96,#e8324a)'
    : (hpFrac > 0.2 ? 'linear-gradient(180deg,#ffd76e,#e88a1a)' : 'linear-gradient(180deg,#ff5a5a,#a80f22)');
  el('hpnum').textContent = Math.max(0, Math.round(state.hp)) + ' / ' + state.maxHp;
  el('questObj').textContent = objectiveText() + '  ·  TASK ' + taskCount() + ' / 18';
  el('seeds').textContent = 'Seeds ' + state.seeds + ' / 12 · Landmarks ' + landmarkCount() + ' / 12';
  el('speedNum').textContent = String(Math.round(state.speedKmh));
  el('speedMode').textContent = cart.riding ? 'Wind-cart' : 'On foot';
  el('distNum').textContent = Math.round(state.dist) + ' m travelled';
  var done = [state.talked, state.jellies >= 3, litCount() >= 5, state.wardenDown, state.gateOpen];
  var counts = ['', ' ' + state.jellies + '/3', ' ' + litCount() + '/5', '', ''];
  el('questSteps').innerHTML = QUEST_STEPS.map(function (s, i) {
    return '<div class="' + (done[i] ? 'done' : '') + '">' + (done[i] ? '✓ ' : '○ ') + s + counts[i] + '</div>';
  }).join('');
}
var bubbleTimer = 0;
function say(name, text, seconds) {
  el('bubbleName').textContent = name;
  el('bubbleText').textContent = text;
  el('bubble').style.display = 'block';
  bubbleTimer = seconds || 4.5;
}
function fmtTime(ms) {
  var s = Math.floor(ms / 1000);
  return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
}

// ---------- minimap + world map ----------
function mapXY(x, z, w, h) { // world [-62..62]x[-68..60] -> canvas
  return [(x + 62) / 124 * w, (z + 68) / 128 * h];
}
function drawMinimap() {
  var cv = el('minimap'), g = cv.getContext('2d'), W = cv.width, H = cv.height;
  g.clearRect(0, 0, W, H);
  var mg = g.createLinearGradient(0, 0, 0, H);
  mg.addColorStop(0, '#5f83c4'); mg.addColorStop(0.55, '#3f9a6e'); mg.addColorStop(1, '#2f8a3e');
  g.fillStyle = mg; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(30,90,50,0.85)';
  for (var mt = 0; mt < 60; mt++) { var mq = mapXY(-50 + (mt * 37 % 100), -58 + (mt * 53 % 112), W, H); g.beginPath(); g.arc(mq[0], mq[1], 5, 0, 7); g.fill(); }
  var lake = mapXY(16, -8, W, H);
  g.fillStyle = '#3a8ac8'; g.beginPath(); g.ellipse(lake[0], lake[1], 34, 32, 0, 0, 7); g.fill();
  g.strokeStyle = '#e8cf9a'; g.lineWidth = 5; g.setLineDash([8, 6]); g.beginPath();
  ROUTE.forEach(function (p, i) { var q = mapXY(p[0], p[1], W, H); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); });
  g.stroke(); g.setLineDash([]);
  LANTERN_POS.forEach(function (p, i) {
    var q = mapXY(p[0], p[1], W, H);
    g.fillStyle = state.lanterns[i] ? '#ffd76e' : '#8d9ab8';
    g.beginPath(); g.arc(q[0], q[1], 9, 0, 7); g.fill();
    g.fillStyle = '#33241a'; g.font = '900 13px Georgia'; g.textAlign = 'center';
    g.fillText(String(i + 1), q[0], q[1] + 4.5);
  });
  monsters.forEach(function (m) {
    if (!m.alive) return;
    var q = mapXY(m.group.position.x, m.group.position.z, W, H);
    g.fillStyle = m.kind === 'warden' ? '#ff6e6e' : '#7ee86e';
    g.beginPath(); g.arc(q[0], q[1], m.kind === 'warden' ? 8 : 6, 0, 7); g.fill();
  });
  var hp = mapXY(hero.position.x, hero.position.z, W, H);
  g.save(); g.translate(hp[0], hp[1]); g.rotate(Math.atan2(Math.sin(heroYaw), -Math.cos(heroYaw)) + Math.PI);
  g.fillStyle = '#ffffff'; g.strokeStyle = '#c44a5e'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(-9, 10); g.closePath(); g.fill(); g.stroke();
  g.restore();
  g.fillStyle = '#ffe9a3'; g.font = '800 19px Georgia'; g.textAlign = 'center';
  g.fillText('VALLEY MAP', W / 2, H - 26);
}
var mapOpen = false;
function drawWorldMap() {
  var cv = el('mapcv'), g = cv.getContext('2d'), W = cv.width, H = cv.height;
  var MW = 800; // map area width; quest panel on the right
  var grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#7ea6de'); grad.addColorStop(0.42, '#8fd0a8'); grad.addColorStop(0.72, '#53b84a'); grad.addColorStop(1, '#2f9a44');
  g.fillStyle = '#2a2144'; g.fillRect(0, 0, W, H);
  g.fillStyle = grad; g.beginPath(); g.roundRect(14, 14, MW, H - 28, 22); g.fill();
  g.save(); g.beginPath(); g.roundRect(14, 14, MW, H - 28, 22); g.clip();
  function P(x, z) { var q = mapXY(x, z, MW, H - 28); return [q[0] + 14, q[1] + 14]; }
  // blooming warmth around lit lanterns
  LANTERN_POS.forEach(function (p, i) {
    if (!state.lanterns[i]) return;
    var q = P(p[0], p[1]);
    var rg = g.createRadialGradient(q[0], q[1], 10, q[0], q[1], 165);
    rg.addColorStop(0, 'rgba(255,190,90,0.75)'); rg.addColorStop(1, 'rgba(255,190,90,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(q[0], q[1], 165, 0, 7); g.fill();
  });
  // mountains
  for (var i = 0; i < 46; i++) {
    var ang = rng() * Math.PI * 2, rad = rr(66, 84);
    var mp = P(Math.cos(ang) * rad * 0.82, Math.sin(ang) * rad * 0.82 - 4);
    var mh = rr(26, 52);
    g.fillStyle = '#7d82a8'; g.beginPath();
    g.moveTo(mp[0] - mh * 0.62, mp[1] + mh * 0.4); g.lineTo(mp[0], mp[1] - mh * 0.6);
    g.lineTo(mp[0] + mh * 0.62, mp[1] + mh * 0.4); g.closePath(); g.fill();
    g.fillStyle = '#f4f7ff'; g.beginPath();
    g.moveTo(mp[0] - mh * 0.2, mp[1] - mh * 0.28); g.lineTo(mp[0], mp[1] - mh * 0.6);
    g.lineTo(mp[0] + mh * 0.2, mp[1] - mh * 0.28); g.closePath(); g.fill();
  }
  // pinewood + scattered trees
  for (var t = 0; t < 230; t++) {
    var tx, tz;
    if (t < 70) { tx = rr(-34, 2); tz = rr(-4, 26); } else { tx = rr(-50, 50); tz = rr(-58, 54); }
    if (dist2(tx, tz, 16, -8) < 14 || dist2(tx, tz, 0, 40) < 11) continue;
    var tp = P(tx, tz), th = rr(15, 26);
    var warm = thawAt(tx, tz);
    g.fillStyle = warm > 0.45 ? '#2e7d46' : '#7e93b4';
    g.beginPath(); g.moveTo(tp[0] - th * 0.42, tp[1] + th * 0.4);
    g.lineTo(tp[0], tp[1] - th * 0.65); g.lineTo(tp[0] + th * 0.42, tp[1] + th * 0.4);
    g.closePath(); g.fill();
  }
  // lake + island + bridge
  var lp = P(16, -8);
  g.fillStyle = state.lanterns[2] ? '#3a9ad8' : '#bcd8f2';
  g.beginPath(); g.ellipse(lp[0], lp[1], 82, 76, 0, 0, 7); g.fill();
  g.strokeStyle = '#fff3d0'; g.lineWidth = 4; g.stroke();
  g.fillStyle = '#8a9a72'; g.beginPath(); g.ellipse(lp[0], lp[1], 24, 22, 0, 0, 7); g.fill();
  var bp0 = P(4.6, -8), bp1 = P(13.2, -8);
  g.strokeStyle = '#9a6e42'; g.lineWidth = 9; g.beginPath();
  g.moveTo(bp0[0], bp0[1]); g.lineTo(bp1[0], bp1[1]); g.stroke();
  // village houses + fountain
  [[-10, 34], [11, 37], [-12, 46], [12, 48], [-4, 52], [18, 28]].forEach(function (hpos) {
    var hp2 = P(hpos[0], hpos[1]);
    g.fillStyle = '#f2dfc2'; g.fillRect(hp2[0] - 13, hp2[1] - 8, 26, 18);
    g.fillStyle = '#b5503c'; g.beginPath();
    g.moveTo(hp2[0] - 16, hp2[1] - 8); g.lineTo(hp2[0], hp2[1] - 24); g.lineTo(hp2[0] + 16, hp2[1] - 8);
    g.closePath(); g.fill();
  });
  var fp = P(0, 40);
  g.fillStyle = '#5ec8e8'; g.beginPath(); g.arc(fp[0], fp[1], 13, 0, 7); g.fill();
  g.strokeStyle = '#fff3d0'; g.lineWidth = 3; g.stroke();
  // cave + ruins
  var cp = P(-21, -33);
  g.fillStyle = '#6d7194'; g.beginPath(); g.ellipse(cp[0], cp[1], 52, 42, 0, 0, 7); g.fill();
  g.fillStyle = '#14102a'; g.beginPath(); g.ellipse(cp[0] + 26, cp[1] + 8, 17, 21, 0, 0, 7); g.fill();
  [[-8, -36], [-5.5, -33], [-8.5, -27]].forEach(function (rp2) {
    var q = P(rp2[0], rp2[1]);
    g.fillStyle = '#b8b0c4'; g.fillRect(q[0] - 5, q[1] - 17, 10, 24);
    g.fillRect(q[0] - 8, q[1] - 21, 16, 6);
  });
  // summit gate
  var gp = P(0, -56);
  g.fillStyle = '#8d8296'; g.fillRect(gp[0] - 42, gp[1] - 8, 13, 30); g.fillRect(gp[0] + 29, gp[1] - 8, 13, 30);
  g.fillRect(gp[0] - 48, gp[1] - 20, 96, 13);
  g.fillStyle = state.gateOpen ? '#ffd76e' : '#6e4a30';
  g.fillRect(gp[0] - 28, gp[1] - 6, 56, 28);
  // route
  g.strokeStyle = '#fff3d0'; g.lineWidth = 7; g.setLineDash([13, 9]); g.lineCap = 'round';
  g.beginPath();
  ROUTE.forEach(function (p, i2) { var q = P(p[0], p[1]); i2 ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); });
  g.stroke(); g.setLineDash([]);
  // lanterns numbered
  LANTERN_POS.forEach(function (p, i3) {
    var q = P(p[0], p[1]);
    if (state.lanterns[i3]) {
      g.fillStyle = 'rgba(255,200,90,0.5)'; g.beginPath(); g.arc(q[0], q[1], 30, 0, 7); g.fill();
    }
    g.fillStyle = state.lanterns[i3] ? '#ffb42a' : '#8d9ab8';
    g.strokeStyle = '#33241a'; g.lineWidth = 3;
    g.beginPath(); g.arc(q[0], q[1], 17, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#33241a'; g.font = '900 21px Georgia'; g.textAlign = 'center';
    g.fillText(String(i3 + 1), q[0], q[1] + 7);
    g.font = '800 16px Georgia';
    // Label offsets keep every lantern name clear of the region names and
    // the hero "R" marker: Pinewood Lantern sits right of its circle (the
    // "Pinewood" region name is up-left), Lake Lantern above its circle
    // ("Mirror Lake" is below), Ruins Lantern up-right of the cave.
    var loff = [[0, 38], [92, -6], [-22, -36], [40, -28], [0, 38]][i3];
    var lx = q[0] + loff[0], ly = q[1] + loff[1];
    g.lineWidth = 4; g.strokeStyle = 'rgba(255,248,231,0.85)';
    g.strokeText(LANTERN_NAMES[i3], lx, ly);
    g.fillStyle = '#2a2144'; g.fillText(LANTERN_NAMES[i3], lx, ly);
  });
  // region names
  g.font = '900 27px Georgia'; g.textAlign = 'center';
  [['Ember Village', 0, 56], ['Pinewood', -19, 2], ['Mirror Lake', 17, 3.5],
   ['Cave Ruins', -14, -20], ['Summit Gate', 0, -62.5]].forEach(function (r) {
    var q = P(r[1], r[2]);
    g.lineWidth = 6; g.strokeStyle = 'rgba(255,248,231,0.85)';
    g.strokeText(r[0], q[0], q[1]); g.fillStyle = '#33241a'; g.fillText(r[0], q[0], q[1]);
  });
  // landmark gems
  LANDMARKS.forEach(function (lm) {
    var q = P(lm[1], lm[2]);
    g.fillStyle = state.landmarks[lm[0]] ? '#5ec8e8' : 'rgba(120,140,170,0.75)';
    g.strokeStyle = '#ffffff'; g.lineWidth = 1.6;
    g.save(); g.translate(q[0], q[1]); g.rotate(Math.PI / 4);
    g.fillRect(-6, -6, 12, 12); g.strokeRect(-6, -6, 12, 12); g.restore();
  });
  // ship, windmill, clock tower, sky koi icons: the dense world on the map
  var shp = P(25.5, -15);
  g.fillStyle = '#7a4a2e'; g.beginPath();
  g.moveTo(shp[0] - 26, shp[1] + 10); g.lineTo(shp[0] + 26, shp[1] + 10);
  g.lineTo(shp[0] + 16, shp[1] + 24); g.lineTo(shp[0] - 16, shp[1] + 24); g.closePath(); g.fill();
  g.strokeStyle = '#5a3a26'; g.lineWidth = 4; g.beginPath();
  g.moveTo(shp[0], shp[1] + 10); g.lineTo(shp[0], shp[1] - 34); g.stroke();
  g.fillStyle = '#e84a5e'; g.beginPath();
  g.moveTo(shp[0] + 3, shp[1] - 34); g.lineTo(shp[0] + 3, shp[1] - 4); g.lineTo(shp[0] + 24, shp[1] - 4);
  g.closePath(); g.fill();
  var wmp = P(-19, 17);
  g.strokeStyle = '#fff3d0'; g.lineWidth = 5;
  for (var wb = 0; wb < 4; wb++) {
    var wa = wb * Math.PI / 2 + 0.4;
    g.beginPath(); g.moveTo(wmp[0], wmp[1] - 16);
    g.lineTo(wmp[0] + Math.cos(wa) * 24, wmp[1] - 16 + Math.sin(wa) * 24); g.stroke();
  }
  g.fillStyle = '#f2dfc2'; g.beginPath();
  g.moveTo(wmp[0] - 11, wmp[1] + 22); g.lineTo(wmp[0], wmp[1] - 16); g.lineTo(wmp[0] + 11, wmp[1] + 22);
  g.closePath(); g.fill();
  var ctp = P(-17, 39);
  g.fillStyle = '#f2dfc2'; g.fillRect(ctp[0] - 9, ctp[1] - 26, 18, 42);
  g.fillStyle = '#3f6ab0'; g.beginPath();
  g.moveTo(ctp[0] - 13, ctp[1] - 26); g.lineTo(ctp[0], ctp[1] - 46); g.lineTo(ctp[0] + 13, ctp[1] - 26);
  g.closePath(); g.fill();
  g.fillStyle = '#fff6e0'; g.beginPath(); g.arc(ctp[0], ctp[1] - 16, 7.5, 0, 7); g.fill();
  g.strokeStyle = '#33241a'; g.lineWidth = 2; g.stroke();
  var skp = P(17, -37);
  g.fillStyle = '#1a9ab8'; g.beginPath(); g.ellipse(skp[0], skp[1], 30, 13, -0.5, 0, 7); g.fill();
  g.fillStyle = '#e86aa8'; g.beginPath();
  g.moveTo(skp[0] - 26, skp[1] + 8); g.lineTo(skp[0] - 46, skp[1] - 8); g.lineTo(skp[0] - 42, skp[1] + 18);
  g.closePath(); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(skp[0] + 18, skp[1] - 6, 5, 0, 7); g.fill();
  g.fillStyle = '#14202e'; g.beginPath(); g.arc(skp[0] + 19, skp[1] - 6, 2.4, 0, 7); g.fill();
  // compass rose
  var cmp = [MW - 52, 66];
  g.fillStyle = 'rgba(42,33,68,0.75)'; g.beginPath(); g.arc(cmp[0], cmp[1], 34, 0, 7); g.fill();
  g.strokeStyle = '#ffd76e'; g.lineWidth = 3; g.stroke();
  g.fillStyle = '#ffd76e'; g.beginPath();
  g.moveTo(cmp[0], cmp[1] - 28); g.lineTo(cmp[0] + 8, cmp[1]); g.lineTo(cmp[0] - 8, cmp[1]); g.closePath(); g.fill();
  g.fillStyle = '#fff8e7'; g.font = '900 19px Georgia'; g.textAlign = 'center';
  g.fillText('N', cmp[0], cmp[1] + 24);
  // hero marker
  var hp3 = P(hero.position.x, hero.position.z);
  g.fillStyle = '#c44a5e'; g.strokeStyle = '#ffffff'; g.lineWidth = 3.5;
  g.beginPath(); g.arc(hp3[0], hp3[1], 11, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#ffffff'; g.font = '900 15px Georgia'; g.fillText('R', hp3[0], hp3[1] + 5);
  g.restore();
  g.strokeStyle = '#ffd76e'; g.lineWidth = 4;
  g.beginPath(); g.roundRect(14, 14, MW, H - 28, 22); g.stroke();
  // quest panel
  var px = MW + 38;
  g.fillStyle = '#fff8e7'; g.textAlign = 'left';
  g.font = '900 30px Georgia'; g.fillStyle = '#ffd76e';
  g.fillText('THE WAKING', px, 58); g.fillText('VALLEY', px, 92);
  g.font = 'italic 17px Georgia'; g.fillStyle = '#e8ddff';
  g.fillText('Follow the lantern route.', px, 122);
  var done = [state.talked, state.jellies >= 3, litCount() >= 5, state.wardenDown, state.gateOpen];
  var counts = ['', '  ' + state.jellies + '/3', '  ' + litCount() + '/5', '', ''];
  g.font = '700 20px Georgia';
  QUEST_STEPS.forEach(function (s, i4) {
    var y = 168 + i4 * 52;
    g.fillStyle = done[i4] ? '#7ee86e' : '#8d9ab8';
    g.beginPath(); g.arc(px + 13, y - 7, 12, 0, 7); g.fill();
    g.fillStyle = '#2a2144'; g.font = '900 17px Georgia'; g.textAlign = 'center';
    g.fillText(done[i4] ? '✓' : String(i4 + 1), px + 13, y - 1);
    g.textAlign = 'left'; g.font = '700 19.5px Georgia';
    g.fillStyle = done[i4] ? '#b8ffb0' : '#fff8e7';
    var words = (s + counts[i4]).split(' '), line = '', ly = y;
    words.forEach(function (w) {
      if ((line + ' ' + w).length > 21) { g.fillText(line, px + 36, ly); ly += 24; line = w; }
      else line = line ? line + ' ' + w : w;
    });
    g.fillText(line, px + 36, ly);
  });
  g.font = '900 34px Georgia'; g.fillStyle = '#ffd76e';
  g.fillText('Lanterns ' + litCount() + ' / 5', px, 478);
  g.font = '900 27px Georgia'; g.fillStyle = '#b8ffb0';
  g.fillText('Jellies ' + state.jellies + ' / 3', px, 518);
  g.font = '700 20px Georgia'; g.fillStyle = '#ffe9a3';
  g.fillText('Glowing seeds ' + state.seeds + ' / 12', px, 552);
  g.font = '900 24px Georgia'; g.fillStyle = '#9ad8ff';
  g.fillText('Landmarks ' + landmarkCount() + ' / 12', px, 590);
  g.fillText('Tasks ' + taskCount() + ' / 18 · 5 districts', px, 624);
  g.font = 'italic 16.5px Georgia'; g.fillStyle = '#cfc4ee';
  g.fillText('Warm glow = thawed · ◆ = landmark · M close', px, 654);
}
function toggleMap(force) {
  mapOpen = force !== undefined ? force : !mapOpen;
  el('mapwrap').style.display = mapOpen ? 'flex' : 'none';
  ['title', 'counts', 'quest', 'controls', 'minimap', 'prompt', 'bubble', 'report', 'vignette', 'banner', 'speed']
    .forEach(function (id) {
      if (id === 'report' && !mapOpen) return; // report manages its own display
      if (id === 'bubble' || id === 'prompt') { if (mapOpen) el(id).style.display = 'none'; return; }
      el(id).style.display = mapOpen ? 'none' : '';
    });
  if (mapOpen) drawWorldMap();
}

// ---------- input + camera ----------
var keys = {}, camYaw = 0.38, camPitch = 0.4, camDist = 13;
var dragging = false, dragMoved = 0, lastPX = 0, lastPY = 0;
window.addEventListener('keydown', function (e) {
  var key = e.key.toLowerCase(); keys[key] = true;
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].indexOf(key) >= 0) e.preventDefault();
  if (e.repeat || SHOT) return;
  if (key === ' ') doAttack();
  else if (key === 'e') interact();
  else if (key === 'f') toggleCart();
  else if (key === 'c' && !cart.riding) toggleSit();
  else if (key === 'm') toggleMap();
});
window.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('pointerdown', function (e) {
  dragging = true; dragMoved = 0; lastPX = e.clientX; lastPY = e.clientY;
});
window.addEventListener('pointermove', function (e) {
  if (!dragging) return;
  var dx = e.clientX - lastPX, dy = e.clientY - lastPY;
  lastPX = e.clientX; lastPY = e.clientY;
  dragMoved += Math.abs(dx) + Math.abs(dy);
  camYaw -= dx * 0.005;
  camPitch = clamp(camPitch + dy * 0.004, 0.08, 1.25);
});
window.addEventListener('pointerup', function () {
  if (dragging && dragMoved < 6 && !SHOT) doAttack(); // a clean click attacks
  dragging = false;
});
canvas.addEventListener('wheel', function (e) {
  e.preventDefault();
  camDist = clamp(camDist + e.deltaY * 0.02, 7, 30);
}, { passive: false });

function faceToward(x, z) { heroYaw = Math.atan2(x - hero.position.x, z - hero.position.z); }

// ---------- actions: attack, talk, light, pick up, open ----------
var slashArc = null;
(function makeSlash() {
  var geo = new THREE.TorusGeometry(1.85, 0.24, 8, 24, 1.9);
  slashArc = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    color: 0xfff3c8, transparent: true, opacity: 0, depthWrite: false }));
  slashArc.visible = false; scene.add(slashArc);
})();
var attackHitDone = false;
function doAttack() {
  if (sitting || mapOpen || cart.riding) return;
  if (playOnce('attack')) attackHitDone = false;
}
function applyAttackHit() {
  var fx = Math.sin(heroYaw), fz = Math.cos(heroYaw);
  monsters.forEach(function (m) {
    if (!m.alive) return;
    var dx = m.group.position.x - hero.position.x, dz = m.group.position.z - hero.position.z;
    var d = Math.sqrt(dx * dx + dz * dz);
    var reach = m.kind === 'warden' ? 5.2 : 3.6;
    if (d > reach) return;
    if (d > 0.5 && (dx * fx + dz * fz) / d < 0.25) return; // must be in front
    var dmg = m.kind === 'warden' ? 26 : 30;
    m.hp -= dmg; m.hitFlash = 1;
    setHpBar(m.bar, m.hp / m.maxHp, m.hp);
    damageNumber(m.group.position.x, m.kind === 'warden' ? 8.2 : 3.6, m.group.position.z,
      '-' + dmg, '#ffd76e');
    if (m.kind === 'jelly') { // knockback hop
      m.group.position.x += (dx / (d || 1)) * 1.4;
      m.group.position.z += (dz / (d || 1)) * 1.4;
    }
    if (m.hp <= 0) killMonster(m);
  });
}
function killMonster(m) {
  m.alive = false; m.bar.visible = false;
  damageNumber(m.group.position.x, m.kind === 'warden' ? 8.6 : 4.0, m.group.position.z,
    m.kind === 'warden' ? 'WARDEN DOWN!' : 'POP!', '#b8ffb0');
  if (m.kind === 'jelly') {
    state.jellies++;
    say('Raka', state.jellies >= 3
      ? 'All 3 jellies are gone. Now light the lanterns!'
      : 'One jelly down! ' + (3 - state.jellies) + ' to go.');
  } else {
    state.wardenDown = true;
    say('Stone Warden', '…the valley… wakes… you may pass…', 6);
  }
  refreshHud();
}
function lightLantern(i) {
  if (state.lanterns[i]) return;
  state.lanterns[i] = true;
  var L = lanterns[i];
  L.flame.visible = true; L.snow.visible = false;
  refreshThaw(); refreshHud();
  say(LANTERN_NAMES[i], litCount() >= 5
    ? 'All 5 lanterns burn! Face the Stone Warden!'
    : 'Warm light blooms across ' + REGIONS[i].name + '! (' + litCount() + ' / 5)', 5.5);
  for (var s = 0; s < 3; s++) {
    damageNumber(L.x + rr(-1.4, 1.4), 6.4 + s * 0.7, L.z + rr(-1.4, 1.4), '✦', '#ffd76e');
  }
}
function openGate() {
  if (state.gateOpen) return;
  state.gateOpen = true; refreshHud();
  say('Summit Gate', 'The great doors swing open. The valley is awake!', 6);
  setTimeout(showReport, 2600);
}
function showReport() {
  el('rLanterns').textContent = litCount() + ' / 5';
  el('rMonsters').textContent = String(state.jellies + (state.wardenDown ? 1 : 0));
  el('rSeeds').textContent = state.seeds + ' / 12';
  el('rLandmarks').textContent = landmarkCount() + ' / 12';
  el('rTasks').textContent = taskCount() + ' / 18';
  el('rTime').textContent = SHOT ? '6:42' : fmtTime(performance.now() - state.startTime);
  el('report').style.display = 'block';
  el('banner').style.display = 'none'; el('speed').style.display = 'none';
  var mm = el('minimap');
  mm.style.right = 'auto'; mm.style.left = '20px'; mm.style.bottom = '18px';
  state.finished = true;
}
var pendingPickup = null;
function interact() {
  if (!heroReady || sitting || actionLock || mapOpen) return;
  var hx = hero.position.x, hz = hero.position.z;
  // gate first when close
  if (dist2(hx, hz, 0, -54) < 4.6) {
    if (state.gateOpen) { say('Summit Gate', 'Beyond the gate, dawn is coming.'); return; }
    if (!state.wardenDown) { say('Summit Gate', 'The Stone Warden bars the way. Defeat him first!'); return; }
    if (litCount() < 5) { say('Summit Gate', 'The doors are frozen shut. Light all 5 lanterns first!'); return; }
    faceToward(0, -56); openGate(); return;
  }
  // lanterns
  for (var i = 0; i < 5; i++) {
    if (dist2(hx, hz, lanterns[i].x, lanterns[i].z) < 3.4) {
      if (state.lanterns[i]) { say(LANTERN_NAMES[i], 'It burns warm and bright. This region is awake.'); return; }
      if (!state.talked) { say('Raka', 'I should talk to Nara the mage first.'); return; }
      if (state.jellies < 3) { say('Raka', 'The jellies must go first. Nara asked me.'); return; }
      faceToward(lanterns[i].x, lanterns[i].z);
      if (playOnce('pickup')) pendingPickup = { kind: 'lantern', index: i, t: 0 };
      return;
    }
  }
  // seeds
  for (var s = 0; s < seeds.length; s++) {
    if (!seeds[s].taken && dist2(hx, hz, seeds[s].x, seeds[s].z) < 2.4) {
      faceToward(seeds[s].x, seeds[s].z);
      if (playOnce('pickup')) pendingPickup = { kind: 'seed', index: s, t: 0 };
      return;
    }
  }
  // people
  var best = null, bd = 4.2;
  npcs.forEach(function (n) {
    var d = dist2(hx, hz, n.group.position.x, n.group.position.z);
    if (d < bd) { bd = d; best = n; }
  });
  if (best) {
    faceToward(best.group.position.x, best.group.position.z);
    best.group.rotation.y = Math.atan2(hx - best.group.position.x, hz - best.group.position.z);
    say(best.name, best.lines[best.lineIdx % best.lines.length], 5);
    best.lineIdx++;
    state.talkedTo[best.name] = true;
    if (best === nara && !state.talked) { state.talked = true; }
    refreshHud();
  }
}
function promptText() {
  if (!heroReady || sitting || actionLock) return '';
  if (cart.riding) return 'F — Hop off the wind-cart';
  if (dist2(hero.position.x, hero.position.z, cart.group.position.x, cart.group.position.z) < 4.2)
    return 'F — Ride the wind-cart';
  var hx = hero.position.x, hz = hero.position.z;
  if (dist2(hx, hz, 0, -54) < 4.6) return state.gateOpen ? '' : 'E — Open the Summit Gate';
  for (var i = 0; i < 5; i++) {
    if (!state.lanterns[i] && dist2(hx, hz, lanterns[i].x, lanterns[i].z) < 3.4) {
      return 'E — Light the ' + LANTERN_NAMES[i];
    }
  }
  for (var s = 0; s < seeds.length; s++) {
    if (!seeds[s].taken && dist2(hx, hz, seeds[s].x, seeds[s].z) < 2.4) return 'E — Pick up the glowing seed';
  }
  var best = null, bd = 4.2;
  npcs.forEach(function (n) {
    var d = dist2(hx, hz, n.group.position.x, n.group.position.z);
    if (d < bd) { bd = d; best = n; }
  });
  if (best) return 'E — Talk to ' + best.name;
  if (dist2(hx, hz, 0, 40) < 5.2 && state.hp < state.maxHp) return 'The fountain heals your HP';
  return '';
}
function hurtHero(fromX, fromZ) {
  if (state.hp <= 0) return;
  state.hp = Math.max(0, state.hp - 18); refreshHud();
  damageNumber(hero.position.x, 3.6, hero.position.z, '-18', '#ff8a9a');
  var dx = hero.position.x - fromX, dz = hero.position.z - fromZ, d = Math.sqrt(dx * dx + dz * dz) || 1;
  hero.position.x += dx / d * 1.6; hero.position.z += dz / d * 1.6;
  if (state.hp <= 0) {
    say('Nara', 'Raka! Rest by the fountain and try again.', 6);
    hero.position.set(0, 0, 45); heroYaw = Math.PI; state.hp = state.maxHp; refreshHud();
  }
}

// ---------- per-frame updates ----------
var clock = new THREE.Clock(), elapsed = 0, minimapTimer = 0;
function updateHero(dt) {
  if (!heroReady) return;
  var prevX = hero.position.x, prevZ = hero.position.z;
  if (cart.riding && !SHOT && dt > 0) {
    var gas = (keys['w'] || keys['arrowup'] ? 1 : 0) - (keys['s'] || keys['arrowdown'] ? 1 : 0);
    var steer = (keys['a'] || keys['arrowleft'] ? 1 : 0) - (keys['d'] || keys['arrowright'] ? 1 : 0);
    cart.speed += gas * 13 * dt;
    cart.speed -= cart.speed * (gas ? 0.35 : 1.15) * dt;
    cart.speed = clamp(cart.speed, -5, 17);
    if (Math.abs(cart.speed) > 0.4) cart.yaw += steer * dt * 1.35 * Math.sign(cart.speed);
    cart.group.position.x += Math.sin(cart.yaw) * cart.speed * dt;
    cart.group.position.z += Math.cos(cart.yaw) * cart.speed * dt;
    cart.group.position.x = clamp(cart.group.position.x, -56, 56);
    cart.group.position.z = clamp(cart.group.position.z, state.gateOpen ? -60 : -52.5, 56);
    var cld = dist2(cart.group.position.x, cart.group.position.z, 16, -8);
    var conBridge = cart.group.position.x > 4 && cart.group.position.x < 14.5 && Math.abs(cart.group.position.z + 8) < 1.8;
    if (cld < 12.6 && cld > 3.8 && !conBridge) {
      var clx = cart.group.position.x - 16, clz = cart.group.position.z + 8, cll = Math.sqrt(clx * clx + clz * clz) || 1;
      var ctr = cld < 8 ? 3.8 : 12.6;
      cart.group.position.x = 16 + clx / cll * ctr; cart.group.position.z = -8 + clz / cll * ctr;
      cart.speed *= 0.55;
    }
    cart.group.rotation.y = cart.yaw;
    cart.group.position.y = conBridge ? Math.sin(clamp((cart.group.position.x - 4.6) / 8.6, 0, 1) * Math.PI) * 1.05 + 0.42 : 0;
    cart.wheels.forEach(function (w) { w.rotation.x += cart.speed * dt / 0.52; });
    if (cart.sail) cart.sail.rotation.y = Math.sin(elapsed * 2.2) * 0.05 + steer * 0.08;
    hero.position.set(cart.group.position.x + Math.sin(cart.yaw) * 0.55 + Math.cos(cart.yaw) * -0.5,
      cart.group.position.y + 0.9, cart.group.position.z + Math.cos(cart.yaw) * 0.55 - Math.sin(cart.yaw) * -0.5);
    heroYaw = cart.yaw; hero.rotation.y = cart.yaw;
    if (!actionLock) startAction('idle', 0.2); // stands on the cart bed, feet planted, holding the mast
    state.speedKmh = Math.abs(cart.speed) * 3.6;
    state.dist += Math.abs(cart.speed) * dt;
    if ((elapsed * 4 | 0) !== ((elapsed - dt) * 4 | 0)) refreshHud();
  }
  var fwd = (keys['w'] || keys['arrowup'] ? 1 : 0) - (keys['s'] || keys['arrowdown'] ? 1 : 0);
  var side = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
  var moving = (fwd || side) && !sitting && !actionLock && !mapOpen && !SHOT && !cart.riding;
  if (moving) {
    var run = keys['shift'];
    var speed = run ? 9.2 : 5.4;
    var moveYaw = Math.atan2(side, fwd) + camYaw + Math.PI;
    // camera looks along -sin/-cos of camYaw; convert input to world direction
    var wx = Math.sin(camYaw) * -fwd + Math.cos(camYaw) * side;
    var wz = Math.cos(camYaw) * -fwd - Math.sin(camYaw) * side;
    var wl = Math.sqrt(wx * wx + wz * wz) || 1;
    heroYaw = Math.atan2(wx / wl, wz / wl);
    hero.position.x += (wx / wl) * speed * dt;
    hero.position.z += (wz / wl) * speed * dt;
    startAction(run ? 'run' : 'walk', 0.18);
  } else if (!actionLock && !sitting && !cart.riding) {
    startAction('idle', 0.25);
  }
  if (!cart.riding && dt > 0) {
    var movedD = dist2(hero.position.x, hero.position.z, prevX, prevZ);
    state.dist += movedD;
    state.speedKmh = dt > 0 ? (movedD / dt) * 3.6 : 0;
    if (movedD > 0 && (elapsed * 2 | 0) !== ((elapsed - dt) * 2 | 0)) refreshHud();
    if (!moving) state.speedKmh = 0;
  }
  // landmark discovery
  if (!SHOT) LANDMARKS.forEach(function (lm) {
    if (!state.landmarks[lm[0]] && dist2(hero.position.x, hero.position.z, lm[1], lm[2]) < 6.5) {
      state.landmarks[lm[0]] = true;
      say('Landmark ' + landmarkCount() + ' / 12', lm[0] + ' discovered!');
      refreshHud();
    }
  });
  // keep inside the valley and out of solid things; the lake is crossed by bridge/island
  hero.position.x = clamp(hero.position.x, -58, 58);
  hero.position.z = clamp(hero.position.z, state.gateOpen ? -62 : -54.2, 58);
  colliders.forEach(function (c) {
    var dx = hero.position.x - c.x, dz = hero.position.z - c.z;
    var d = Math.sqrt(dx * dx + dz * dz);
    if (d < c.r && d > 0.001) {
      hero.position.x = c.x + dx / d * c.r;
      hero.position.z = c.z + dz / d * c.r;
    }
  });
  var lakeD = dist2(hero.position.x, hero.position.z, 16, -8);
  var onBridge = hero.position.x > 4 && hero.position.x < 14.5 && Math.abs(hero.position.z + 8) < 1.6;
  if (lakeD < 12.2 && lakeD > 3.6 && !onBridge) {
    var lx = hero.position.x - 16, lz = hero.position.z + 8, ll = Math.sqrt(lx * lx + lz * lz) || 1;
    var targetR = lakeD < 8 ? 3.6 : 12.2;
    hero.position.x = 16 + lx / ll * targetR;
    hero.position.z = -8 + lz / ll * targetR;
  }
  hero.position.y = cart.riding ? hero.position.y : (onBridge ? Math.sin(clamp((hero.position.x - 4.6) / 8.6, 0, 1) * Math.PI) * 1.05 + 0.42 : 0);
  // smooth facing
  var dy = heroYaw - hero.rotation.y;
  while (dy > Math.PI) dy -= Math.PI * 2;
  while (dy < -Math.PI) dy += Math.PI * 2;
  hero.rotation.y += dy * Math.min(1, dt * 12);
  // fountain healing
  if (dist2(hero.position.x, hero.position.z, 0, 40) < 5.2 && state.hp < state.maxHp && !SHOT) {
    state.hp = state.maxHp; refreshHud();
    say('Fountain', 'Warm water mends your HP. 100 / 100');
  }
  // attack timing: draw, slash, sheathe
  if (attackT >= 0 && actions.attack) {
    attackT += dt;
    var dur = actions.attack.getClip().duration / actions.attack.timeScale;
    var p = clamp(attackT / dur, 0, 1);
    drawBlend = p < 0.28 ? smooth(p / 0.28) : (p > 0.82 ? 1 - smooth((p - 0.82) / 0.18) : 1);
    if (p > 0.45 && !attackHitDone) { attackHitDone = true; applyAttackHit(); }
    slashArc.visible = p > 0.34 && p < 0.78;
    if (slashArc.visible) {
      slashArc.position.set(hero.position.x, 1.9, hero.position.z);
      slashArc.rotation.set(0.4, hero.rotation.y, 2.4 - (p - 0.34) * 5.2);
      slashArc.material.opacity = 0.75 * Math.sin((p - 0.34) / 0.44 * Math.PI);
    }
  } else {
    if (!SHOT) slashArc.visible = false;
    if (!SHOT) drawBlend = Math.max(0, drawBlend - dt * 4);
  }
  if (actions.sit) sitAmount = clamp(actions.sit.time / actions.sit.getClip().duration, 0, 1);
  // pending pickup / lantern lighting lands mid-animation
  if (pendingPickup) {
    pendingPickup.t += dt;
    if (pendingPickup.t > 0.55) {
      if (pendingPickup.kind === 'seed') {
        var sd = seeds[pendingPickup.index];
        if (!sd.taken) {
          sd.taken = true; sd.group.visible = false; state.seeds++; refreshHud();
          damageNumber(sd.x, 2.2, sd.z, '+1 seed', '#ffe98a');
        }
      } else {
        lightLantern(pendingPickup.index);
      }
      pendingPickup = null;
    }
  }
}
function updateNpcs(dt) {
  npcs.forEach(function (n) {
    var hx = hero.position.x, hz = hero.position.z;
    var dHero = dist2(hx, hz, n.group.position.x, n.group.position.z);
    var speed = 0;
    if (n.celebrate) {
      n.group.position.y = Math.abs(Math.sin(elapsed * 5 + n.phase)) * 0.16;
      n.arms[0].rotation.z = 2.35 + Math.sin(elapsed * 6 + n.phase) * 0.25; // left arm waves, clear of the face
      n.arms[0].rotation.x = 0;
      n.arms[1].rotation.z = -0.22; // right arm down: staff/spear/basket stay upright
      n.arms[1].rotation.x = -0.12;
      if (n.staff) n.staff.rotation.z = 0.22;
      if (n.spear) n.spear.rotation.z = 0.22;
      n.head.rotation.y = Math.sin(elapsed * 2.2 + n.phase) * 0.12;
      n.legs[0].rotation.x = n.legs[1].rotation.x = 0;
      return;
    }
    if (dHero < 4.6 && !SHOT) { // stop and face Raka
      n.group.rotation.y = Math.atan2(hx - n.group.position.x, hz - n.group.position.z);
    } else if (n.behaviour === 'patrol') {
      var tx = n.home.x, tz = n.home.z + Math.sin(elapsed * 0.22 + n.phase) * 6.5;
      speed = moveNpcToward(n, tx, tz, 1.7, dt);
    } else if (n.behaviour === 'circle') {
      var a = elapsed * 0.55 + n.phase;
      speed = moveNpcToward(n, Math.cos(a) * 5.4, 40 + Math.sin(a) * 5.4, 3.4, dt);
    } else {
      n.group.rotation.y += Math.sin(elapsed * 0.4 + n.phase) * dt * 0.25;
    }
    var swing = speed > 0.1 ? Math.sin(elapsed * (speed > 2.4 ? 11 : 7.5) + n.phase) * 0.62 : 0;
    n.legs[0].rotation.x = swing; n.legs[1].rotation.x = -swing;
    var idleSway = speed > 0.1 ? 0 : Math.sin(elapsed * 1.6 + n.phase) * 0.07;
    n.arms[0].rotation.x = -swing * 0.8 + idleSway; n.arms[1].rotation.x = swing * 0.8 - idleSway;
    n.arms[0].rotation.z = 0.14; n.arms[1].rotation.z = -0.14;
    n.group.position.y = speed > 0.1 ? Math.abs(Math.cos(elapsed * 7.5 + n.phase)) * 0.07 : 0;
    n.head.rotation.y = Math.sin(elapsed * 0.6 + n.phase) * 0.14;
  });
}
function moveNpcToward(n, tx, tz, speed, dt) {
  var dx = tx - n.group.position.x, dz = tz - n.group.position.z;
  var d = Math.sqrt(dx * dx + dz * dz);
  if (d < 0.15) return 0;
  var step = Math.min(d, speed * dt);
  n.group.position.x += dx / d * step;
  n.group.position.z += dz / d * step;
  n.group.rotation.y = Math.atan2(dx, dz);
  return speed;
}
function updateMonsters(dt) {
  monsters.forEach(function (m) {
    if (!m.alive) {
      m.group.scale.multiplyScalar(Math.max(0, 1 - dt * 2.4));
      m.group.position.y -= dt * 0.6;
      if (m.group.scale.x < 0.02) m.group.visible = false;
      return;
    }
    m.touchCd = Math.max(0, m.touchCd - dt);
    m.hitFlash = Math.max(0, m.hitFlash - dt * 5);
    var hx = hero.position.x, hz = hero.position.z;
    var dx = hx - m.group.position.x, dz = hz - m.group.position.z;
    var d = Math.sqrt(dx * dx + dz * dz);
    if (m.kind === 'jelly') {
      var hop = Math.abs(Math.sin(elapsed * 3.4 + m.phase));
      var squash = 0.78 + hop * 0.34;
      m.body.scale.set(2 - squash > 1.14 ? 1.14 : 1 / Math.sqrt(squash), 0.86 * squash, 1 / Math.sqrt(squash));
      m.core.scale.copy(m.body.scale);
      m.group.position.y = hop * 0.55;
      m.body.material.emissiveIntensity = 0.55 + m.hitFlash * 2.2;
      if (d < 13 && d > 1.7 && !SHOT) {
        var sp = 2.1 * dt * (0.4 + hop);
        m.group.position.x += dx / d * sp;
        m.group.position.z += dz / d * sp;
        m.group.rotation.y = Math.atan2(dx, dz);
      } else if (!SHOT) {
        m.group.rotation.y += Math.sin(elapsed * 0.7 + m.phase) * dt * 0.5;
      }
      if (d < 1.9 && m.touchCd <= 0 && !SHOT) { m.touchCd = 1.4; hurtHero(m.group.position.x, m.group.position.z); }
    } else { // Stone Warden stomps toward Raka and slams
      var walking = d < 26 && d > 4.4 && !SHOT;
      if (walking) {
        var wsp = 1.55 * dt;
        m.group.position.x += dx / d * wsp;
        m.group.position.z += dz / d * wsp;
        m.group.rotation.y = Math.atan2(dx, dz);
      } else if (!SHOT) {
        m.group.rotation.y = Math.atan2(dx, dz);
      }
      var stomp = walking ? Math.sin(elapsed * 3.1) : Math.sin(elapsed * 1.1) * 0.25;
      m.legs[0].rotation.x = stomp * 0.5; m.legs[1].rotation.x = -stomp * 0.5;
      if (m.slamT >= 0) {
        m.slamT += dt;
        var sp2 = m.slamT / 1.15;
        var raise = sp2 < 0.45 ? smooth(sp2 / 0.45) : 1 - smooth((sp2 - 0.45) / 0.3);
        m.arms[0].rotation.x = m.arms[1].rotation.x = -raise * 2.5;
        if (sp2 >= 0.72 && sp2 - dt / 1.15 < 0.72 && d < 5.6 && !SHOT) {
          hurtHero(m.group.position.x, m.group.position.z);
          damageNumber(hx, 4.2, hz, 'SLAM!', '#ff8a9a');
        }
        if (sp2 >= 1) m.slamT = -1;
      } else {
        m.arms[0].rotation.x = -stomp * 0.4; m.arms[1].rotation.x = stomp * 0.4;
        if (d < 6.2 && m.touchCd <= 0 && !SHOT) { m.slamT = 0; m.touchCd = 2.6; }
      }
      m.group.position.y = walking ? Math.abs(Math.cos(elapsed * 3.1)) * 0.16 : 0;
      m.body.material.emissive.setHex(m.hitFlash > 0.05 ? 0xff5a3c : 0x2a2e48);
      m.body.material.emissiveIntensity = 0.35 + m.hitFlash * 0.55; // rim base + hit flash
    }
  });
}
function updateWorld(dt) {
  lanterns.forEach(function (L, i) {
    var lit = state.lanterns[i];
    var kindle = L.kindle > 0;
    L.flame.visible = lit || kindle;
    var base = lit ? 1 : (kindle ? L.kindle : 0);
    var flicker = 1 + Math.sin(elapsed * 9 + i * 2.4) * 0.1 + Math.sin(elapsed * 23 + i) * 0.05;
    L.flame.scale.set(0.8 * base * flicker, 1.55 * base * flicker, 0.8 * base * flicker);
    L.flame.rotation.y = elapsed * 1.6 + i;
    L.light.intensity = (lit ? 95 : (kindle ? 80 * L.kindle : 0)) * flicker;
    if (L.halo) L.halo.material.opacity = base * 0.85;
    if (L.beam) L.beam.material.opacity = base * 0.24;
  });
  lampGlows.forEach(function (b, i) {
    var s = 1 + Math.sin(elapsed * 3.2 + i * 1.7) * 0.13;
    b.scale.set(s, s, s);
  });
  seeds.forEach(function (sd) {
    if (sd.taken) return;
    sd.group.position.y = 1.0 + Math.sin(elapsed * 2.4 + sd.phase) * 0.22;
    sd.group.rotation.y = elapsed * 2 + sd.phase;
  });
  var crystal = scene.getObjectByName('fountainCrystal');
  if (crystal) { crystal.rotation.y = elapsed * 1.4; crystal.position.y = 2.85 + Math.sin(elapsed * 2) * 0.12; }
  if (fountainWater) fountainWater.position.y = 0.82 + Math.sin(elapsed * 2.6) * 0.03;
  // gate doors swing open
  gateDoors.forEach(function (d) {
    var target = state.gateOpen ? -d.side * 1.85 : 0;
    d.hinge.rotation.y += (target - d.hinge.rotation.y) * Math.min(1, dt * 1.1);
  });
  gateGlow.intensity += ((state.gateOpen ? 95 : 0) - gateGlow.intensity) * Math.min(1, dt * 1.4);
  var sheet = scene.getObjectByName('gateSheet');
  if (sheet) sheet.material.opacity += ((state.gateOpen ? 0.5 : 0) - sheet.material.opacity) * Math.min(1, dt * 1.2);
  if (skyKoi) {
    var ka = elapsed * 0.05 - 2.365;
    skyKoi.position.set(Math.cos(ka) * 24, 18.5 + Math.sin(elapsed * 0.55) * 1.1, -6 + Math.sin(ka) * 24);
    skyKoi.rotation.y = -ka; // head (+z local) along the circle tangent
    skyKoi.rotation.z = Math.sin(elapsed * 0.55) * 0.07;
    if (skyKoiTail) skyKoiTail.rotation.y = Math.sin(elapsed * 2.6) * 0.34;
  }
  if (windmillBlades) windmillBlades.rotation.z = elapsed * 0.55;
  if (lakeShip) { lakeShip.position.y = Math.sin(elapsed * 0.9) * 0.14; lakeShip.rotation.z = Math.sin(elapsed * 0.7) * 0.018; }
  // weather follows the thaw
  var warm = litCount() / 5;
  snowPts.material.opacity = 0.85 * (1 - warm * 0.85);
  petalPts.material.opacity = warm * 0.75;
  fireflyPts.material.opacity = 0.25 + warm * 0.65;
  [snowPts, petalPts, fireflyPts].forEach(function (p, idx) {
    p.position.y = -((elapsed * (idx === 0 ? 1.5 : 0.55)) % 15);
    p.position.x = Math.sin(elapsed * 0.24 + idx * 2) * 2.2;
  });
  // damage numbers float up and fade
  for (var i = damageSprites.length - 1; i >= 0; i--) {
    var ds = damageSprites[i]; ds.t += dt;
    ds.sp.position.y += dt * 1.7;
    ds.sp.material.opacity = clamp(1.25 - ds.t * 0.85, 0, 1);
    if (ds.t > 1.5) { scene.remove(ds.sp); damageSprites.splice(i, 1); }
  }
  if (bubbleTimer > 0) {
    bubbleTimer -= dt;
    if (bubbleTimer <= 0) el('bubble').style.display = 'none';
  }
  var prompt = SHOT ? '' : promptText();
  el('prompt').style.display = prompt ? 'block' : 'none';
  if (prompt) el('prompt').textContent = prompt;
  minimapTimer -= dt;
  if (minimapTimer <= 0) { minimapTimer = 0.25; drawMinimap(); }
}
function updateCamera(dt) {
  if (SHOT) return; // staged cameras are fixed
  var tx = hero.position.x, ty = hero.position.y + 2.6, tz = hero.position.z;
  var cx = tx + Math.sin(camYaw) * Math.cos(camPitch) * camDist;
  var cy = ty + Math.sin(camPitch) * camDist;
  var cz = tz + Math.cos(camYaw) * Math.cos(camPitch) * camDist;
  camera.position.lerp(new THREE.Vector3(cx, Math.max(cy, 1.6), cz), Math.min(1, dt * 7));
  camera.lookAt(tx, ty, tz);
}

// ---------- staged screenshot scenes (?shot=1..4, deterministic) ----------
function setClipPose(name, frac) {
  if (!actions[name]) return;
  Object.keys(actions).forEach(function (k) { actions[k].stop(); });
  var act = actions[name];
  act.reset(); act.enabled = true; act.setEffectiveWeight(1); act.play();
  act.time = act.getClip().duration * frac;
  act.paused = true;
  currentAction = act; currentName = name;
  if (mixer) mixer.update(0);
}
function stageShot(n) {
  // Counter ledger (26 Dec audit fix): every counter only rises across
  // photos 1-2-3-4 and quest checkmarks match the counters in the same
  // photo. Lanterns 2,2,2,5 · jellies 1,1,1,3 (two alive in the combat
  // shot) · tasks 7,8,9,18 · seeds 4,6,7,12 · landmarks 5,7,8,12.
  // Photo 4 is 18/18, so seeds and landmarks must be complete there too.
  elapsed = 12.3;
  el('bubble').style.display = 'none';
  el('controls').style.display = 'none'; // controls box never appears in photos
  regionSigns.forEach(function (sp) { sp.visible = false; });
  if (n === '1') {
    // Cover: Raka on foot, big in the foreground, sword raised beside the
    // just-lit Pinewood Lantern, its beam in the sky. Blooming green behind
    // him, frozen lake/bridge/ruins/summit ahead: before/after in one picture.
    // The wind-cart is parked small in the background, not ridden.
    state.talked = true; state.talkedTo = { Bimo: true, Sari: true };
    state.jellies = 1; state.seeds = 4; state.hp = 100;
    state.lanterns = [true, true, false, false, false];
    state.rodeCart = true; state.speedKmh = 0; state.dist = 1240;
    LANDMARKS.slice(0, 5).forEach(function (lm) { state.landmarks[lm[0]] = true; });
    monsters.forEach(function (m) { if (m.kind === 'jelly') { m.alive = false; m.group.visible = false; } });
    cart.riding = false; cart.speed = 0;
    cart.group.visible = false; // cart stays in the game, off the cover
    if (cart.label) cart.label.visible = false;
    el('speed').style.display = 'none'; // no speed box: he is on foot here
    if (lanterns[1] && lanterns[1].label) lanterns[1].label.visible = false; // would clip the HP bar
    landmarkSigns[3].visible = false; // blank sign backs near the hero read as brown boards
    landmarkSigns[4].visible = false;
    hero.position.set(0.1, 0, 21.2);
    heroYaw = 0.45; hero.rotation.y = heroYaw; // face three-quarter to camera
    // Ready-to-strike pose from the Attack clip (sword raised, grip in both
    // fists). The run clip with a drawn sword read wrong: the grip rotation
    // is calibrated for the attack motion, so while running the blade
    // crossed in front of his legs parallel to the scabbard, grip unreadable.
    setClipPose('attack', parseFloat(new URLSearchParams(location.search).get('frac') || '0.22'));
    drawBlend = 1; attackT = -1; sitAmount = 0; // sword drawn and raised
    slashArc.visible = false;
    seeds.forEach(function (sd) { if (sd.z > 10) sd.group.visible = false; });
    camera.position.set(2.35, 3.05, 27.4);
    camera.lookAt(-3.2, 2.9, 5);
  } else if (n === '2') {
    state.talked = true; state.talkedTo = { Bimo: true, Sari: true };
    state.jellies = 1; state.seeds = 6; state.hp = 100; state.rodeCart = true; state.dist = 1610;
    state.lanterns = [true, true, false, false, false];
    LANDMARKS.slice(0, 7).forEach(function (lm) { state.landmarks[lm[0]] = true; });
    monsters.forEach(function (m) { if (m.kind === 'jelly') { m.alive = false; m.group.visible = false; } });
    hero.position.set(-4, 0, 18.5); heroYaw = Math.PI; hero.rotation.y = heroYaw;
    setClipPose('idle', 0.3);
    camera.position.set(6, 9, 34); camera.lookAt(-4, 3, 8);
    toggleMap(true);
  } else if (n === '3') {
    // Lake-shore combat: mid-slash, jellies in front, Warden and cave behind.
    state.talked = true; state.talkedTo = { Bimo: true, Sari: true, Dito: true }; state.jellies = 1; state.seeds = 7; state.hp = 82; // one -18 hit taken
    el('speed').style.display = 'none'; // on foot mid-fight: a 0 km/h box only confuses
    state.rodeCart = true; state.dist = 1980; LANDMARKS.slice(0, 8).forEach(function (lm) { state.landmarks[lm[0]] = true; });
    state.lanterns = [true, true, false, false, false];
    hero.position.set(1.35, 0, -12.4);
    heroYaw = Math.atan2(-0.75, -1); hero.rotation.y = heroYaw;
    setClipPose('attack', parseFloat(new URLSearchParams(location.search).get('frac') || '0.35'));
    drawBlend = 1; attackT = -1;
    slashArc.visible = true;
    slashArc.position.set(hero.position.x - 0.85, 2.75, hero.position.z - 0.85);
    slashArc.rotation.set(0.3, hero.rotation.y, 0.75);
    slashArc.material.opacity = 0.5; slashArc.scale.setScalar(0.82);
    var j = monsters.filter(function (m) { return m.kind === 'jelly'; });
    j[0].group.position.set(-1.5, 0.35, -15.9); j[0].group.rotation.y = 0.75; j[0].group.scale.setScalar(1.14);
    j[0].hp = 30; setHpBar(j[0].bar, 0.5, 30); // one -30 hit taken
    j[1].group.position.set(2.3, 0.2, -17.3); j[1].group.rotation.y = 0.4; j[1].group.scale.setScalar(1.2);
    j[1].hp = 30; setHpBar(j[1].bar, 0.5, 30);
    j[2].alive = false; j[2].group.visible = false;
    warden.group.position.set(5.6, 0, -31.5); warden.group.scale.setScalar(1.05);
    warden.group.rotation.y = Math.atan2(hero.position.x - 5.6, hero.position.z + 31.5);
    warden.hp = 268; setHpBar(warden.bar, 268 / 320, 268); // two -26 hits taken
    // Bar and name sit high above his head; from this off-axis camera their
    // projection lands left of his body, so shift both right until they
    // centre over him in the frame.
    warden.bar.position.set(0, 8.1, 0);
    if (warden.label) warden.label.position.set(0, 9.25, 0);
    warden.arms[0].rotation.x = -2.2; warden.arms[1].rotation.x = -2.2; // about to slam
    damageNumber(-2.0, 6.4, -15.9, '-30', '#ffd76e'); // above the jelly, clear of its HP bar and the slash arc
    damageNumber(2.3, 5.7, -17.3, '-30', '#ffe98a');
    camera.position.set(5.6, 3.9, -7.0);
    camera.lookAt(-2.6, 3.1, -19);
  } else if (n === '4') {
    // Summit Gate open, whole valley blooming behind the celebrating friends.
    state.talked = true; state.talkedTo = { Bimo: true, Sari: true, Dito: true }; state.jellies = 3; state.seeds = 12; state.hp = 100; state.rodeCart = true; state.dist = 3420; LANDMARKS.forEach(function (lm) { state.landmarks[lm[0]] = true; });
    state.lanterns = [true, true, true, true, true];
    state.wardenDown = true; state.gateOpen = true;
    monsters.forEach(function (m) {
      if (m.kind === 'jelly') { m.alive = false; m.group.visible = false; }
    });
    warden.alive = false; warden.bar.visible = false; if (warden.label) warden.label.visible = false;
    warden.group.position.set(11.5, -0.4, -47);
    warden.group.rotation.set(0.16, -0.7, 0.1); // slumped, defeated
    gateDoors.forEach(function (d) { d.hinge.rotation.y = -d.side * 1.85; });
    gateGlow.intensity = 38; // warm, not flat orange
    var sheet = scene.getObjectByName('gateSheet');
    if (sheet) sheet.material.opacity = 0.30;
    hero.position.set(0.7, 0, -61.8); heroYaw = Math.PI; hero.rotation.y = Math.PI; // closer to camera: Raka reads larger than the friends
    setClipPose('idle', 0.3);
    drawBlend = 0;
    npcs.forEach(function (n) { if (n.label) n.label.visible = false; });
    // Summit Lantern label sits behind the gate post from this camera and
    // read as clipped text ("…mit Lantern"); hide just that one label.
    if (lanterns[4] && lanterns[4].label) lanterns[4].label.visible = false;
    var spots = [[nara, -3.35, -60.0], [bimo, 1.85, -59.8], [sari, 3.45, -60.8], [dito, -1.75, -60.9]];
    spots.forEach(function (s) {
      s[0].group.position.set(s[1], 0, s[2]);
      s[0].group.rotation.y = Math.PI; // face the camera beyond the gate
      s[0].celebrate = true;
    });
    camera.position.set(0.7, 4.7, -71.6);
    camera.lookAt(0.2, 3.0, -52);
    showReport();
  }
  refreshThaw(); refreshHud();
  updateNpcs(0); updateMonsters(0); updateWorld(0);
  if (mixer) mixer.update(0);
  updateSword();
  drawMinimap();
  window.__shotReady = true;
}

// ---------- main loop ----------
refreshThaw(); refreshHud(); drawMinimap();
camera.position.set(hero.position.x, 9, hero.position.z + 16);
camera.lookAt(hero.position.x, 2.6, hero.position.z);
if (SHOT) {
  setTimeout(function () { if (!heroReady) stageShot(SHOT); }, 12000);
}
var firstFrame = true;
var shotFrames = 0;
function animate() {
  if (!(SHOT && window.__shotReady && heroReady && ++shotFrames > 6)) requestAnimationFrame(animate);
  var dt = Math.min(clock.getDelta(), 0.05);
  if (SHOT) dt = 0; // staged scenes are frozen and deterministic
  else elapsed += dt;
  if (mixer && heroReady && dt > 0) mixer.update(dt);
  updateHero(dt);
  updateNpcs(dt);
  updateMonsters(dt);
  updateWorld(dt);
  updateCamera(dt);
  if (heroReady) updateSword();
  renderer.render(scene, camera);
  if (firstFrame) { firstFrame = false; window.__ready = true; }
}
animate();
window.__game = { hero: hero, npcs: npcs, monsters: monsters, state: state, cart: cart, tasks: taskCount, landmarks: landmarkCount, action: function () { return currentName; },
  sitting: function () { return sitting; } };
})();
