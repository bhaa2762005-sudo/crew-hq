/* عاصمة الطاقم — city layer + free camera for the crew HQ scene (loaded by index.html) */
(function () {
  var H = window.__hq, THREE = window.THREE;
  if (!H || !THREE) return;
  if (new URLSearchParams(location.search).get('record') === '1') return;
  var scene = H.scene, camera = H.camera, orbit = H.orbit;
  var seed = 77123;
  function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
  var R = 170; // city radius

  camera.near = 0.5; camera.far = 1800; camera.updateProjectionMatrix();
  scene.fog.density = 0.0024; scene.fog.color.set(0x1a2d5c); scene.background = new THREE.Color(0x1a2d5c);
  scene.traverse(function (o) {
    if (o.isHemisphereLight) { o.color.set(0xb4d2ff); o.groundColor.set(0x5a3a28); o.intensity = 1.6; }
    if (o.isDirectionalLight) { o.color.set(0xffd9a8); o.intensity = 2.0; }
    if (o.isAmbientLight) { o.color.set(0x6f8fd6); o.intensity = 1.1; }
  });
  if (H.renderer) { H.renderer.toneMapping = THREE.LinearToneMapping; H.renderer.toneMappingExposure = 1.35; scene.traverse(function (o) { if (o.material) [].concat(o.material).forEach(function (m) { m.needsUpdate = true; }); }); }
  if (H.ground) H.ground.visible = false;
  if (H.grid) H.grid.visible = false;

  var big = new THREE.Mesh(new THREE.CircleGeometry(900, 48),
    new THREE.MeshStandardMaterial({ color: 0x0b1530, roughness: 1, metalness: 0 }));
  big.rotation.x = -Math.PI / 2; big.position.y = -0.62; scene.add(big);

  // ---- window texture ----
  function winTex() {
    var cv = document.createElement('canvas'); cv.width = cv.height = 512;
    var x = cv.getContext('2d'); x.scale(2, 2); x.fillStyle = '#0b1222'; x.fillRect(0, 0, 256, 256);
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
      var lit = rnd() < 0.62;
      x.fillStyle = lit ? (rnd() < 0.5 ? '#cfeaff' : (rnd() < 0.5 ? '#ffd98a' : '#8fd0ff')) : '#121c33';
      x.fillRect(c * 32 + 7, r * 32 + 8, 18, 16);
    }
    var t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 16;
    return t;
  }
  var wt = winTex();

  // ---- merged buildings ----
  var P = [], N = [], U = [], Cc = [];
  function vtx(x, y, z, nx, ny, nz, u, v, c) {
    P.push(x, y, z); N.push(nx, ny, nz); U.push(u, v); Cc.push(c[0], c[1], c[2]);
  }
  function side(ax, az, bx, bz, nx, nz, y0, y1, us, u0, vs, c) {
    vtx(ax, y0, az, nx, 0, nz, u0, 0, c); vtx(bx, y0, bz, nx, 0, nz, u0 + us, 0, c); vtx(bx, y1, bz, nx, 0, nz, u0 + us, vs, c);
    vtx(ax, y0, az, nx, 0, nz, u0, 0, c); vtx(bx, y1, bz, nx, 0, nz, u0 + us, vs, c); vtx(ax, y1, az, nx, 0, nz, u0, vs, c);
  }
  function box(cx, cz, w, d, y0, y1, c) {
    var x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    var f = [0.7, 1, 1, 1.45][Math.floor(rnd() * 4)], h = y1 - y0, vs = h / 16 * f, u0 = Math.floor(rnd() * 8) / 8;
    side(x0, z1, x1, z1, 0, 1, y0, y1, w / 16 * f, u0, vs, c);
    side(x1, z0, x0, z0, 0, -1, y0, y1, w / 16 * f, u0, vs, c);
    side(x1, z1, x1, z0, 1, 0, y0, y1, d / 16 * f, u0, vs, c);
    side(x0, z0, x0, z1, -1, 0, y0, y1, d / 16 * f, u0, vs, c);
    var e = 0.01;
    vtx(x0, y1, z1, 0, 1, 0, e, e, c); vtx(x1, y1, z1, 0, 1, 0, e, e, c); vtx(x1, y1, z0, 0, 1, 0, e, e, c);
    vtx(x0, y1, z1, 0, 1, 0, e, e, c); vtx(x1, y1, z0, 0, 1, 0, e, e, c); vtx(x0, y1, z0, 0, 1, 0, e, e, c);
  }

  // ---- flat things (roads, parks, lanes) ----
  var FP = [], FC = [], LP = [], LC = [];
  function seg(arrP, arrC, ax, az, bx, bz, wd, y, c) {
    var dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz); if (L < 0.01) return;
    var px = -dz / L * wd / 2, pz = dx / L * wd / 2;
    var q = [[ax + px, az + pz], [ax - px, az - pz], [bx - px, bz - pz], [bx + px, bz + pz]];
    var idx = [0, 1, 2, 0, 2, 3];
    for (var i = 0; i < 6; i++) { arrP.push(q[idx[i]][0], y, q[idx[i]][1]); arrC.push(c[0], c[1], c[2]); }
  }
  var ROAD = [0.07, 0.1, 0.2], AVE = [0.11, 0.16, 0.3], LANE = [0.25, 0.75, 1.0], PARK = [0.05, 0.38, 0.2];
  var CELL = 36, AV = [];
  for (var ai = 0; ai < 7; ai++) AV.push(ai * (Math.PI * 2 / 7) + Math.PI / 2);

  // street grid
  var streets = [];
  for (var k = -5; k <= 4; k++) {
    var c0 = (k + 0.5) * CELL; if (Math.abs(c0) >= R) continue;
    var half = Math.sqrt(R * R - c0 * c0), gap = Math.abs(c0) < 52 ? Math.sqrt(52 * 52 - c0 * c0) : 0;
    var ivs = gap ? [[-half, -gap], [gap, half]] : [[-half, half]];
    streets.push({ c: c0, half: half, gap: gap });
    for (var a = 0; a < 2; a++) ivs.forEach(function (iv) {
      if (a === 0) { seg(FP, FC, c0, iv[0], c0, iv[1], 7, -0.45, ROAD); }
      else { seg(FP, FC, iv[0], c0, iv[1], c0, 7, -0.45, ROAD); }
    });
  }
  // avenues from the HQ platform outward
  AV.forEach(function (an) {
    seg(FP, FC, Math.cos(an) * 49, Math.sin(an) * 49, Math.cos(an) * (R + 15), Math.sin(an) * (R + 15), 10, -0.40, AVE);
    seg(LP, LC, Math.cos(an) * 49, Math.sin(an) * 49, Math.cos(an) * (R + 15), Math.sin(an) * (R + 15), 0.5, -0.33, [1.0, 0.62, 0.25]);
  });
  // ring roads
  [58, 112].forEach(function (rr) {
    var n = Math.round(rr / 3);
    for (var i = 0; i < n; i++) {
      var a0 = i / n * Math.PI * 2, a1 = (i + 1.05) / n * Math.PI * 2;
      seg(FP, FC, Math.cos(a0) * rr, Math.sin(a0) * rr, Math.cos(a1) * rr, Math.sin(a1) * rr, rr === 58 ? 8 : 8, -0.42, AVE);
      seg(LP, LC, Math.cos(a0) * rr, Math.sin(a0) * rr, Math.cos(a1) * rr, Math.sin(a1) * rr, 0.35, -0.34, [1.0, 0.75, 0.35]);
    }
  });

  var treeSpots = [];
  var capPts = [];
  function nearAvenue(x, z, ext) {
    for (var i = 0; i < 7; i++) {
      var ux = Math.cos(AV[i]), uz = Math.sin(AV[i]);
      if (x * ux + z * uz > 0 && Math.abs(x * uz - z * ux) < 5.5 + ext) return true;
    }
    return false;
  }
  var tints = [[1.15, 1.15, 1.2], [0.75, 0.95, 1.3], [1.3, 1.0, 0.8], [0.9, 1.2, 1.1]];
  var nb = 0, blds = [];
  for (var i = -5; i <= 5; i++) for (var j = -5; j <= 5; j++) {
    var cx = i * CELL, cz = j * CELL, r = Math.hypot(cx, cz);
    if (r < 73 || r > R - 6) continue;
    var park = r < 84 || rnd() < 0.05;
    if (park) {
      seg(FP, FC, cx - 14, cz, cx + 14, cz, 28, -0.5, PARK);
      if (!nearAvenue(cx, cz, 14)) for (var t = 0; t < 7; t++) treeSpots.push([cx + (rnd() - 0.5) * 22, cz + (rnd() - 0.5) * 22, 0.8 + rnd() * 0.8]);
      continue;
    }
    for (var li = 0; li < 3; li++) for (var lj = 0; lj < 3; lj++) {
      if (rnd() < 0.06) continue;
      var bx = cx + (li - 1) * 9.6, bz = cz + (lj - 1) * 9.6;
      var w = 6.2 + rnd() * 2.6, d = 6.2 + rnd() * 2.6, br = Math.hypot(bx, bz);
      if (nearAvenue(bx, bz, Math.max(w, d) * 0.71 - 1)) continue;
      if (Math.abs(br - 112) < 6 + 5) continue;
      var h = br < 100 ? 7 + rnd() * 13 : 9 + rnd() * 22;
      if (br > 85 && rnd() < 0.09) h += 14 + rnd() * 22;
      h = Math.min(h, 70);
      var tc = tints[Math.floor(rnd() * 4)], sh = 0.95 + rnd() * 0.6, col = [tc[0] * sh, tc[1] * sh, tc[2] * sh];
      box(bx, bz, w, d, -0.3, h, col); nb++;
      var topY = h, tW = w, tD = d;
      if (h > 28) { box(bx, bz, w * 0.6, d * 0.6, h, h * 1.22, col); topY = h * 1.22; tW = w * 0.6; tD = d * 0.6; if (h > 46) capPts.push([bx, h * 1.22 + 1.2, bz]); }
      blds.push([bx, bz, w, d, h, topY, tW, tD, br]);
    }
  }

  var bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  bg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  bg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  bg.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
  var bm = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({
    map: wt, emissiveMap: wt, emissive: 0xffffff, emissiveIntensity: 1.7, vertexColors: true, roughness: 0.5, metalness: 0.1
  }));
  bm.frustumCulled = false; scene.add(bm);

  function flatMesh(pa, ca, basic, order) {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(ca, 3));
    var m = basic ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
      : new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    var mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh);
  }
  flatMesh(FP, FC, false, 1);
  flatMesh(LP, LC, true, 2);

  // trees
  if (treeSpots.length) {
    var tm = new THREE.InstancedMesh(new THREE.ConeGeometry(1.3, 4.5, 6), new THREE.MeshStandardMaterial({ color: 0x178a4f, emissive: 0x06402a, roughness: 0.8 }), treeSpots.length);
    var mx = new THREE.Matrix4();
    treeSpots.forEach(function (s, n) { mx.makeScale(s[2], s[2], s[2]); mx.setPosition(s[0], 2 * s[2], s[1]); tm.setMatrixAt(n, mx); });
    tm.frustumCulled = false; scene.add(tm);
  }

  // glow dots
  function dotTex() {
    var cv = document.createElement('canvas'); cv.width = cv.height = 64; var x = cv.getContext('2d');
    var g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.4)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv);
  }
  var dt = dotTex();
  function points(arr, color, size, op, vc) {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    var pm = new THREE.PointsMaterial({ map: dt, color: color, size: size, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
    var p = new THREE.Points(g, pm); p.frustumCulled = false; scene.add(p); return p;
  }
  var lights = [];
  streets.forEach(function (s) {
    for (var q = -s.half; q <= s.half; q += 12) {
      if (Math.abs(q) < s.gap) continue;
      if (Math.hypot(s.c, q) > 52) { lights.push(s.c + 4.2, 3.6, q); lights.push(q, 3.6, s.c + 4.2); }
    }
  });
  points(lights, 0xffb457, 2.0, 0.9);
  var caps = []; capPts.forEach(function (c) { caps.push(c[0], c[1], c[2]); });
  if (caps.length) points(caps, 0xff4444, 3.2, 0.95);

  // traffic
  var NC = 90, cars = [], cp = new Float32Array(NC * 3), cc2 = [];
  for (var n = 0; n < NC; n++) {
    var st = streets[Math.floor(rnd() * streets.length)], sd = rnd() < 0.5 ? -1 : 1;
    cars.push({ ax: rnd() < 0.5 ? 0 : 1, c: st.c + sd * 1.3, dir: sd, s: 6 + rnd() * 16, p: (rnd() * 2 - 1) * st.half, half: st.half });
  }
  var cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.BufferAttribute(cp, 3));
  var carPts = new THREE.Points(cg, new THREE.PointsMaterial({ map: dt, color: 0xfff2cc, size: 2, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
  carPts.frustumCulled = false; scene.add(carPts);
  var lastT = performance.now();
  function tick(now) {
    var dtt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
    for (var n = 0; n < NC; n++) {
      var c = cars[n]; c.p += c.dir * c.s * dtt;
      if (c.p > c.half) c.p = -c.half; else if (c.p < -c.half) c.p = c.half;
      var x = c.ax ? c.c : c.p, z = c.ax ? c.p : c.c;
      var hide = Math.hypot(x, z) < 53;
      cp[n * 3] = x; cp[n * 3 + 1] = hide ? -50 : 0.5; cp[n * 3 + 2] = z;
    }
    cg.attributes.position.needsUpdate = true;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // HQ beacon beam + capital label
  var beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 2.8, 170, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x7ee0ff, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 27 + 85; scene.add(beam);
  (function () {
    var cv = document.createElement('canvas'); cv.width = 2048; cv.height = 640; var x = cv.getContext('2d'); x.scale(2, 2);
    x.textAlign = 'center'; x.direction = 'rtl'; x.shadowColor = '#39c6ff'; x.shadowBlur = 24; x.fillStyle = '#fff';
    x.font = "800 130px 'Noto Kufi Arabic','Noto Sans Arabic',Tahoma,sans-serif"; x.fillText('عاصمة الطاقم', 512, 140);
    x.shadowBlur = 12; x.fillStyle = '#ffd98a'; x.font = "700 56px 'Noto Kufi Arabic','Noto Sans Arabic',Tahoma,sans-serif"; x.fillText('👆 المس الشعاع ← لوحة الطاقم', 512, 250);
    var t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
    sp.scale.set(30, 9.4, 1); sp.position.set(0, 46, 0); scene.add(sp);
  })();

  // ---- free camera ----
  function clampTarget() {
    var t = orbit.target, m = 260; t.x = Math.max(-m, Math.min(m, t.x)); t.z = Math.max(-m, Math.min(m, t.z));
    t.y = Math.max(-2, Math.min(300, t.y));
  }
  window.__hqPan = function (dx, dy) {
    var k = 1.04 * orbit.radius / Math.max(300, window.innerHeight);
    var s = Math.sin(orbit.theta), c = Math.cos(orbit.theta);
    orbit.target.x += -c * dx * k - s * dy * k;
    orbit.target.z += (s * dx) * k + (-c) * dy * k;
    clampTarget();
  };
  var lastMid = null, lastMidT = 0;
  window.__hqPinch = function (ptrs, d0, d) {
    var ks = Object.keys(ptrs), a = ptrs[ks[0]], b = ptrs[ks[1]];
    var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, now = performance.now();
    if (d0 > 0 && d > 0) orbit.radius = Math.max(2, Math.min(500, orbit.radius * (d0 / d)));
    if (lastMid && now - lastMidT < 150) window.__hqPan(mx - lastMid[0], my - lastMid[1]);
    lastMid = [mx, my]; lastMidT = now;
  };
  window.__hqSync = function () {
    var o = camera.position.clone().sub(orbit.target), r = o.length();
    if (r < 1) return;
    orbit.radius = Math.max(2, Math.min(500, r));
    orbit.phi = Math.max(0.05, Math.min(1.5, Math.acos(Math.max(-1, Math.min(1, o.y / r)))));
    orbit.theta = Math.atan2(o.x, o.z);
  };
  window.addEventListener('contextmenu', function (e) { if (e.target && e.target.id === 'c') e.preventDefault(); });
  window.addEventListener('keydown', function (e) {
    var tg = e.target && e.target.tagName; if (tg === 'INPUT' || tg === 'TEXTAREA') return;
    var m = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key];
    if (m) { window.__hqPan(m[0], m[1]); e.preventDefault(); }
  });


  // ---- tap the beam ("المنقار") to open لوحة الطاقم ----
  var tapS = null;
  function beamHit(cx, cy) {
    var W = window.innerWidth, Hh = window.innerHeight, v = new THREE.Vector3(), prev = null, best = 1e9;
    for (var y = 27; y <= 200; y += 8) {
      v.set(0, y, 0).project(camera);
      var cur = v.z > 1 ? null : [(v.x + 1) / 2 * W, (1 - v.y) / 2 * Hh];
      if (cur && prev) {
        var dx = cur[0] - prev[0], dy = cur[1] - prev[1], L2 = dx * dx + dy * dy, t = L2 ? ((cx - prev[0]) * dx + (cy - prev[1]) * dy) / L2 : 0;
        t = Math.max(0, Math.min(1, t)); best = Math.min(best, Math.hypot(prev[0] + t * dx - cx, prev[1] + t * dy - cy));
      }
      prev = cur;
    }
    return best < 44;
  }
  window.addEventListener('pointerdown', function (e) { if (e.target && e.target.id === 'c' && e.isPrimary) tapS = { x: e.clientX, y: e.clientY, t: performance.now() }; else tapS = null; }, true);
  window.addEventListener('pointerup', function (e) {
    var s0 = tapS; tapS = null; if (!s0 || !e.isPrimary) return;
    if (Math.hypot(e.clientX - s0.x, e.clientY - s0.y) > 10 || performance.now() - s0.t > 1200) return;
    if (H.hitMeshes && H.hitMeshes.length) {
      var rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(e.clientX / window.innerWidth * 2 - 1, -e.clientY / window.innerHeight * 2 + 1), camera);
      if (rc.intersectObjects(H.hitMeshes).length) return;
    }
    if (beamHit(e.clientX, e.clientY)) { var b = document.getElementById('ccOpen'); if (b) b.click(); }
  });

  // start wide enough to see the city
  orbit.radius = 125; orbit.phi = 0.95; orbit.theta = 0.6;
  var h1 = document.querySelector('#title h1'), p1 = document.querySelector('#title p'), hint = document.getElementById('hint');
  if (h1) h1.textContent = 'عاصمة الطاقم';
  if (p1) p1.textContent = 'مقر الطاقم في قلب العاصمة — يعمل على مدار الساعة';
  if (hint) hint.textContent = 'اسحب للتدوير • بإصبعين: قرّب وحرّك • عجلة الفأرة للتقريب • زر الفأرة الأيمن للتحريك';
  window.__city = { blds: blds, streets: streets, R: R, CELL: CELL, AV: AV, dt: dt, rnd: rnd, lights: lights, carPts: carPts, beam: beam, capPts: capPts };
  var ds = document.createElement('script'); ds.src = 'detail.js?v=1'; document.body.appendChild(ds);
  window.__cityStats = { buildings: nb, verts: P.length / 3 };
})();
