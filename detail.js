/* عاصمة الطاقم — detail layer: roofs, signs, street life, atmosphere, hero plaza */
(function () {
  var C = window.__city, H = window.__hq, THREE = window.THREE;
  if (!C || !H || !THREE) return;
  var scene = H.scene, camera = H.camera, rnd = C.rnd, blds = C.blds, streets = C.streets, R = C.R, CELL = C.CELL;
  var anims = [];
  var TAU = Math.PI * 2;

  // ---------- tiny geometry builder ----------
  function Geo() { this.p = []; this.n = []; this.c = []; this.u = []; }
  Geo.prototype.tri = function (a, b, c, n, col, uv) {
    var q = [a, b, c];
    for (var i = 0; i < 3; i++) { this.p.push(q[i][0], q[i][1], q[i][2]); this.n.push(n[0], n[1], n[2]); this.c.push(col[0], col[1], col[2]); if (uv) this.u.push(uv[i][0], uv[i][1]); }
  };
  Geo.prototype.quad = function (a, b, c, d, n, col, uv) {
    this.tri(a, b, c, n, col, uv && [uv[0], uv[1], uv[2]]);
    this.tri(a, c, d, n, col, uv && [uv[0], uv[2], uv[3]]);
  };
  Geo.prototype.box = function (cx, y0, cz, w, h, d, col) {
    var x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], col);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], col);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], col);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], col);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], col);
  };
  Geo.prototype.prism = function (cx, y0, cz, r, h, col, sides) {
    sides = sides || 8;
    for (var i = 0; i < sides; i++) {
      var a0 = i / sides * TAU, a1 = (i + 1) / sides * TAU, am = (a0 + a1) / 2;
      var p0 = [cx + Math.cos(a0) * r, y0, cz + Math.sin(a0) * r], p1 = [cx + Math.cos(a1) * r, y0, cz + Math.sin(a1) * r];
      var n = [Math.cos(am), 0, Math.sin(am)];
      this.quad(p1, p0, [p0[0], y0 + h, p0[2]], [p1[0], y0 + h, p1[2]], n, col);
      this.tri([cx, y0 + h, cz], [p1[0], y0 + h, p1[2]], [p0[0], y0 + h, p0[2]], [0, 1, 0], col);
    }
  };
  Geo.prototype.pyramid = function (cx, y0, cz, w, d, h, col) {
    var x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, ap = [cx, y0 + h, cz], k = h / (w / 2 + 1e-6);
    this.tri([x0, y0, z1], [x1, y0, z1], ap, [0, 0.6, 0.8], col);
    this.tri([x1, y0, z0], [x0, y0, z0], ap, [0, 0.6, -0.8], col);
    this.tri([x1, y0, z1], [x1, y0, z0], ap, [0.8, 0.6, 0], col);
    this.tri([x0, y0, z0], [x0, y0, z1], ap, [-0.8, 0.6, 0], col);
  };
  Geo.prototype.mesh = function (mat, order) {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    if (this.n.length) g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.u.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    var m = new THREE.Mesh(g, mat); m.frustumCulled = false; if (order) m.renderOrder = order; scene.add(m); return m;
  };
  function pick(a) { return a[Math.floor(rnd() * a.length)]; }

  // ---------- billboard atlas ----------
  var SIGNS = [['مقهى الطاقم', '#ff7a39', '#2a0f05'], ['فندق العاصمة', '#39c6ff', '#04182a'], ['سوق الشباب', '#7dff8a', '#06200c'], ['استوديو', '#b48cff', '#150a2c'],
    ['إنستنكت', '#39ffb0', '#042016'], ['بنك الوقت', '#ffd24d', '#2a2005'], ['مكتبة', '#ff5fa2', '#2a0716'], ['شحن سريع', '#5a8cff', '#071230']];
  var atlas = document.createElement('canvas'); atlas.width = 1024; atlas.height = 512;
  (function () {
    var x = atlas.getContext('2d');
    SIGNS.forEach(function (s, i) {
      var cx = (i % 4) * 256, cy = Math.floor(i / 4) * 256;
      x.fillStyle = s[2]; x.fillRect(cx, cy, 256, 256);
      x.strokeStyle = s[1]; x.lineWidth = 8; x.strokeRect(cx + 8, cy + 8, 240, 240);
      x.fillStyle = s[1]; x.fillRect(cx + 20, cy + 20, 216, 10); x.fillRect(cx + 20, cy + 226, 216, 10);
      x.textAlign = 'center'; x.direction = 'rtl'; x.shadowColor = s[1]; x.shadowBlur = 18; x.fillStyle = '#fff';
      var fs = s[0].length > 8 ? 46 : 62;
      x.font = '800 ' + fs + "px 'Noto Kufi Arabic','Noto Sans Arabic',Tahoma,sans-serif";
      x.fillText(s[0], cx + 128, cy + 150);
    });
  })();
  var atTex = new THREE.CanvasTexture(atlas); atTex.encoding = THREE.sRGBEncoding; atTex.anisotropy = 8;

  // ---------- rooftops, neon, billboards ----------
  var RG = new Geo(), NG = new Geo(), BG = new Geo(), blink = [], blinkB = [];
  var neonCols = [[0.2, 0.85, 1], [1, 0.35, 0.75], [1, 0.75, 0.2], [0.5, 1, 0.6], [0.7, 0.5, 1]];
  blds.forEach(function (b) {
    var x = b[0], z = b[1], w = b[2], d = b[3], h = b[4], top = b[5], tw = b[6], td = b[7], br = b[8];
    if (rnd() < 0.75) RG.box(x + (rnd() - 0.5) * tw * 0.35, top, z + (rnd() - 0.5) * td * 0.35, tw * 0.3, 1 + rnd() * 1.1, td * 0.3, [0.42, 0.46, 0.52]);
    if (rnd() < 0.4) RG.box(x + (rnd() - 0.5) * tw * 0.4, top, z + (rnd() - 0.5) * td * 0.4, tw * 0.2, 0.8, td * 0.2, [0.55, 0.58, 0.62]);
    if (h > 12 && rnd() < 0.4) { var tx = x + (rnd() < 0.5 ? -1 : 1) * tw * 0.22, tz = z + (rnd() < 0.5 ? -1 : 1) * td * 0.22; RG.box(tx, top, tz, 0.3, 1.2, 0.3, [0.3, 0.3, 0.3]); RG.prism(tx, top + 1.2, tz, Math.min(tw, td) * 0.22, 2.2, [0.75, 0.42, 0.25], 8); }
    if (h > 20 && rnd() < 0.75) {
      var ah = 5 + rnd() * 7; RG.box(x, top, z, 0.28, ah, 0.28, [0.7, 0.72, 0.78]);
      RG.box(x, top + ah * 0.6, z, 1.6, 0.18, 0.18, [0.7, 0.72, 0.78]);
      (rnd() < 0.5 ? blink : blinkB).push(x, top + ah + 0.4, z);
    } else if (h > 14 && rnd() < 0.28) {
      RG.pyramid(x, top, z, tw * 0.94, td * 0.94, 3 + rnd() * 3, pick([[0.2, 0.5, 0.6], [0.55, 0.3, 0.3], [0.35, 0.35, 0.6]]));
    }
    if (h > 16 && rnd() < 0.5) {
      var nc = pick(neonCols), y0 = top - 0.9;
      NG.box(x, y0, z + td / 2 + 0.07, tw + 0.15, 0.4, 0.14, nc); NG.box(x, y0, z - td / 2 - 0.07, tw + 0.15, 0.4, 0.14, nc);
      NG.box(x + tw / 2 + 0.07, y0, z, 0.14, 0.4, td + 0.15, nc); NG.box(x - tw / 2 - 0.07, y0, z, 0.14, 0.4, td + 0.15, nc);
    }
    if (h > 9 && br < 150 && rnd() < 0.3) {
      var f = Math.floor(rnd() * 4), si = Math.floor(rnd() * 8), u0 = (si % 4) / 4, v0 = Math.floor(si / 4) / 2, u1 = u0 + 0.25, v1 = v0 + 0.5;
      var yb = h * (0.35 + rnd() * 0.35), bh = 3.2, bw = Math.min(f < 2 ? w : d, 8) * 0.85, o = 0.14;
      var uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
      if (f === 0) BG.quad([x - bw / 2, yb, z + d / 2 + o], [x + bw / 2, yb, z + d / 2 + o], [x + bw / 2, yb + bh, z + d / 2 + o], [x - bw / 2, yb + bh, z + d / 2 + o], [0, 0, 1], [1, 1, 1], uv);
      else if (f === 1) BG.quad([x + bw / 2, yb, z - d / 2 - o], [x - bw / 2, yb, z - d / 2 - o], [x - bw / 2, yb + bh, z - d / 2 - o], [x + bw / 2, yb + bh, z - d / 2 - o], [0, 0, -1], [1, 1, 1], uv);
      else if (f === 2) BG.quad([x + w / 2 + o, yb, z + bw / 2], [x + w / 2 + o, yb, z - bw / 2], [x + w / 2 + o, yb + bh, z - bw / 2], [x + w / 2 + o, yb + bh, z + bw / 2], [1, 0, 0], [1, 1, 1], uv);
      else BG.quad([x - w / 2 - o, yb, z - bw / 2], [x - w / 2 - o, yb, z + bw / 2], [x - w / 2 - o, yb + bh, z + bw / 2], [x - w / 2 - o, yb + bh, z - bw / 2], [-1, 0, 0], [1, 1, 1], uv);
    }
  });
  RG.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.2, emissive: 0x1a2236, emissiveIntensity: 0.6 }));
  NG.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }));
  BG.mesh(new THREE.MeshBasicMaterial({ map: atTex, vertexColors: true }));
  function blinkPts(arr, color, size) {
    if (!arr.length) return null;
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    var p = new THREE.Points(g, new THREE.PointsMaterial({ map: C.dt, color: color, size: size, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
    p.frustumCulled = false; scene.add(p); return p;
  }
  var bkA = blinkPts(blink, 0xff3030, 3.4), bkB = blinkPts(blinkB, 0xff3030, 3.4);
  anims.push(function (t) {
    if (bkA) bkA.material.opacity = (t % 1.6) < 0.35 ? 1 : 0.08;
    if (bkB) bkB.material.opacity = ((t + 0.8) % 1.6) < 0.35 ? 1 : 0.08;
  });

  // ---------- street markings: crosswalks and dashed lines ----------
  var FP = [], FC = [];
  function qd(arrP, arrC, ax, az, bx, bz, wd, y, c) {
    var dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz); if (L < 0.01) return;
    var px = -dz / L * wd / 2, pz = dx / L * wd / 2;
    var q = [[ax + px, az + pz], [ax - px, az - pz], [bx - px, bz - pz], [bx + px, bz + pz]], idx = [0, 1, 2, 0, 2, 3];
    for (var i = 0; i < 6; i++) { arrP.push(q[idx[i]][0], y, q[idx[i]][1]); arrC.push(c[0], c[1], c[2]); }
  }
  var cs = streets.map(function (s) { return s.c; });
  var ZEB = [0.85, 0.9, 0.95], DASH = [1, 0.8, 0.35];
  function ok(x, z) { var r = Math.hypot(x, z); return r > 55 && r < R - 4; }
  cs.forEach(function (c1) { cs.forEach(function (c2) {
    // intersection at (c1, c2)
    [-1, 1].forEach(function (sg) {
      // across the street x=c1 (runs along z), stripes parallel to z, at z=c2+sg*5.4
      var zz = c2 + sg * 5.6; if (ok(c1, zz)) for (var k = -2; k <= 2; k++) qd(FP, FC, c1 + k * 1.2, zz - 1.2, c1 + k * 1.2, zz + 1.2, 0.6, -0.37, ZEB);
      var xx = c1 + sg * 5.6; if (ok(xx, c2)) for (var k2 = -2; k2 <= 2; k2++) qd(FP, FC, xx - 1.2, c2 + k2 * 1.2, xx + 1.2, c2 + k2 * 1.2, 0.6, -0.37, ZEB);
    });
  }); });
  streets.forEach(function (s) {
    for (var q = -s.half + 3; q < s.half - 3; q += 6.2) {
      var nearCross = cs.some(function (cc) { return Math.abs(q - cc) < 9.5; });
      if (nearCross) continue;
      if (ok(s.c, q)) qd(FP, FC, s.c, q, s.c, q + 2.6, 0.28, -0.36, DASH);
      if (ok(q, s.c)) qd(FP, FC, q, s.c, q + 2.6, s.c, 0.28, -0.36, DASH);
    }
  });
  (function () {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(FP, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(FC, 3));
    var m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
  })();

  // ---------- traffic with head and tail lights ----------
  if (C.carPts) C.carPts.visible = false;
  var cars = [], NC = 170, NR = 56;
  for (var n = 0; n < NC; n++) {
    var st = streets[Math.floor(rnd() * streets.length)], sd = rnd() < 0.5 ? -1 : 1;
    cars.push({ ring: false, ax: rnd() < 0.5 ? 0 : 1, c: st.c + sd * 1.3, dir: sd, s: 6 + rnd() * 14, p: (rnd() * 2 - 1) * st.half, half: st.half });
  }
  [58, 112].forEach(function (rr) { for (var m = 0; m < NR / 2; m++) { var sd2 = m % 2 ? 1 : -1; cars.push({ ring: true, r: rr + sd2 * 1.7, dir: sd2, a: rnd() * TAU, s: 8 + rnd() * 10 }); } });
  var NT = cars.length, hp = new Float32Array(NT * 3), tp = new Float32Array(NT * 3);
  function lightPts(arr, color, size) {
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    var p = new THREE.Points(g, new THREE.PointsMaterial({ map: C.dt, color: color, size: size, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
    p.frustumCulled = false; scene.add(p); return g;
  }
  var hg = lightPts(hp, 0xfff4d0, 2.2), tg = lightPts(tp, 0xff3a2a, 1.7);
  anims.push(function (t, dt) {
    for (var i = 0; i < NT; i++) {
      var c = cars[i], x, z, hx, hz;
      if (c.ring) { c.a += c.dir * c.s / c.r * dt; x = Math.cos(c.a) * c.r; z = Math.sin(c.a) * c.r; hx = -Math.sin(c.a) * c.dir; hz = Math.cos(c.a) * c.dir; }
      else {
        c.p += c.dir * c.s * dt; if (c.p > c.half) c.p = -c.half; else if (c.p < -c.half) c.p = c.half;
        if (c.ax) { x = c.c; z = c.p; hx = 0; hz = c.dir; } else { x = c.p; z = c.c; hx = c.dir; hz = 0; }
      }
      var hide = !c.ring && Math.hypot(x, z) < 54, y = hide ? -50 : 0.55;
      hp[i * 3] = x + hx * 0.9; hp[i * 3 + 1] = y; hp[i * 3 + 2] = z + hz * 0.9;
      tp[i * 3] = x - hx * 0.9; tp[i * 3 + 1] = y; tp[i * 3 + 2] = z - hz * 0.9;
    }
    hg.attributes.position.needsUpdate = true; tg.attributes.position.needsUpdate = true;
  });

  // light pools under street lamps
  (function () {
    var L = C.lights, g = new THREE.BufferGeometry(), arr = [];
    for (var i = 0; i < L.length; i += 3) arr.push(L[i] - 4.2 * (Math.abs(L[i] % CELL) > 1 ? 0 : 1) * 0, 0.1, L[i + 2]);
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    var p = new THREE.Points(g, new THREE.PointsMaterial({ map: C.dt, color: 0xffa640, size: 9, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }));
    p.frustumCulled = false; scene.add(p);
  })();

  // ---------- atmosphere ----------
  (function () {
    var cv = document.createElement('canvas'); cv.width = 8; cv.height = 256; var x = cv.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgba(120,150,255,0)'); g.addColorStop(0.5, 'rgba(110,140,255,0.10)'); g.addColorStop(0.82, 'rgba(255,150,90,0.38)'); g.addColorStop(1, 'rgba(255,205,150,0.6)');
    x.fillStyle = g; x.fillRect(0, 0, 8, 256);
    var t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding;
    var m = new THREE.Mesh(new THREE.CylinderGeometry(900, 900, 260, 48, 1, true), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false }));
    m.position.y = 128; m.renderOrder = -2; scene.add(m);
    var hc = document.createElement('canvas'); hc.width = hc.height = 128; var hx = hc.getContext('2d');
    var rg = hx.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, 'rgba(255,255,255,0.9)'); rg.addColorStop(0.6, 'rgba(255,255,255,0.4)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    hx.fillStyle = rg; hx.fillRect(0, 0, 128, 128); var ht = new THREE.CanvasTexture(hc);
    [[10, 0.075, 0x7fa8ff], [26, 0.06, 0xb0a0ff]].forEach(function (L) {
      var hz = new THREE.Mesh(new THREE.CircleGeometry(230, 32), new THREE.MeshBasicMaterial({ map: ht, color: L[2], transparent: true, opacity: L[1], depthWrite: false, side: THREE.DoubleSide }));
      hz.rotation.x = -Math.PI / 2; hz.position.y = L[0]; hz.renderOrder = 4; scene.add(hz);
    });
  })();

  // beam pulse and tower glass shimmer
  var shaftMat = null;
  scene.traverse(function (o) { if (o.isMesh && o.geometry && o.geometry.type === 'BoxGeometry' && o.material && o.material.emissiveMap && o.material.emissive && o.material.emissive.getHex() === 0x86c8ff) shaftMat = o.material; });
  anims.push(function (t) {
    if (C.beam) C.beam.material.opacity = 0.2 + 0.07 * Math.sin(t * 2.2);
    if (shaftMat) shaftMat.emissiveIntensity = 0.7 + 0.22 * Math.sin(t * 1.3);
  });

  // ---------- hero platform ----------
  (function () {
    // plaza pattern
    var cv = document.createElement('canvas'); cv.width = cv.height = 1024; var x = cv.getContext('2d');
    x.translate(512, 512);
    x.strokeStyle = 'rgba(80,200,255,0.55)'; x.lineWidth = 3;
    [120, 250, 330, 440, 500].forEach(function (r) { x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); });
    x.strokeStyle = 'rgba(255,190,90,0.5)'; x.lineWidth = 2;
    for (var i = 0; i < 28; i++) { var a = i / 28 * TAU; x.beginPath(); x.moveTo(Math.cos(a) * 130, Math.sin(a) * 130); x.lineTo(Math.cos(a) * 245, Math.sin(a) * 245); x.stroke(); }
    for (var j = 0; j < 56; j++) { var b = j / 56 * TAU + 0.05; x.fillStyle = j % 2 ? 'rgba(255,200,110,0.55)' : 'rgba(120,220,255,0.5)'; x.beginPath(); x.arc(Math.cos(b) * 475, Math.sin(b) * 475, 6, 0, TAU); x.fill(); }
    x.fillStyle = 'rgba(40,90,160,0.18)'; x.beginPath(); x.arc(0, 0, 330, 0, TAU); x.arc(0, 0, 250, 0, TAU, true); x.fill();
    var t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
    var d = new THREE.Mesh(new THREE.CircleGeometry(46, 64), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }));
    d.rotation.x = -Math.PI / 2; d.position.y = 2.03; d.renderOrder = 1; scene.add(d);

    // fountain ring
    var pool = new THREE.Mesh(new THREE.RingGeometry(18.2, 21.2, 64), new THREE.MeshBasicMaterial({ color: 0x2aa6ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2; pool.position.y = 2.2; pool.renderOrder = 2; scene.add(pool);
    [18.2, 21.2].forEach(function (rr) { var rim = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.28, 6, 64), new THREE.MeshBasicMaterial({ color: 0x9ff0ff })); rim.rotation.x = Math.PI / 2; rim.position.y = 2.3; scene.add(rim); });
    var NJ = 110, jp = new Float32Array(NJ * 3), jph = [];
    for (var k = 0; k < NJ; k++) jph.push(rnd() * TAU);
    var jg = lightPts(jp, 0xcff6ff, 0.9);
    anims.push(function (tt) {
      for (var k = 0; k < NJ; k++) {
        var ang = k / NJ * TAU, u = Math.abs(Math.sin(tt * 1.7 + jph[k])), rr = 19.7 + Math.sin(tt * 0.9 + k) * 0.5;
        jp[k * 3] = Math.cos(ang) * rr; jp[k * 3 + 1] = 2.4 + u * 4.2 * (0.6 + 0.4 * Math.sin(k * 1.7)); jp[k * 3 + 2] = Math.sin(ang) * rr;
      }
      jg.attributes.position.needsUpdate = true;
    });

    // rim lamps
    var lp = [];
    for (var l = 0; l < 48; l++) { var la = l / 48 * TAU; lp.push(Math.cos(la) * 47.2, 2.9, Math.sin(la) * 47.2); }
    var lgm = new THREE.BufferGeometry(); lgm.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    var lpts = new THREE.Points(lgm, new THREE.PointsMaterial({ map: C.dt, color: 0xffc070, size: 2.6, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    lpts.frustumCulled = false; scene.add(lpts);
    var PG = new Geo();
    for (var l2 = 0; l2 < 48; l2++) { var a2 = l2 / 48 * TAU; PG.box(Math.cos(a2) * 47.2, 2.0, Math.sin(a2) * 47.2, 0.18, 0.9, 0.18, [0.55, 0.6, 0.7]); }
    // flagpoles
    var NF = 14, flagCols = [0x39c6ff, 0x7dff8a, 0xb48cff, 0x39ffb0, 0xff7a39, 0x5a8cff, 0xffd24d];
    for (var f = 0; f < NF; f++) { var fa = (f + 0.5) / NF * TAU; PG.box(Math.cos(fa) * 43.8, 2.0, Math.sin(fa) * 43.8, 0.2, 8, 0.2, [0.8, 0.85, 0.95]); }
    PG.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.6, emissive: 0x223044, emissiveIntensity: 0.5 }));
    var fg = new THREE.PlaneGeometry(3, 1.7, 1, 1); fg.translate(1.5, 0, 0);
    var fm = new THREE.InstancedMesh(fg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), NF);
    var tmpC = new THREE.Color();
    for (var f2 = 0; f2 < NF; f2++) fm.setColorAt(f2, tmpC.setHex(flagCols[f2 % flagCols.length]));
    fm.instanceColor.needsUpdate = true; fm.frustumCulled = false; scene.add(fm);
    var mx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    anims.push(function (tt) {
      for (var f = 0; f < NF; f++) {
        var fa = (f + 0.5) / NF * TAU;
        q.setFromAxisAngle(up, -fa + Math.PI / 2 + Math.sin(tt * 2.2 + f) * 0.35);
        sc.set(0.85 + Math.sin(tt * 3 + f * 1.3) * 0.12, 1, 1); ps.set(Math.cos(fa) * 43.8, 9.1, Math.sin(fa) * 43.8);
        mx.compose(ps, q, sc); fm.setMatrixAt(f, mx);
      }
      fm.instanceMatrix.needsUpdate = true;
    });

    // pulse rings from the HQ
    var rings = [0, 1].map(function (i) {
      var r = new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 80), new THREE.MeshBasicMaterial({ color: 0x7ee0ff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      r.rotation.x = -Math.PI / 2; r.position.y = 2.15; r.renderOrder = 3; scene.add(r); return r;
    });
    anims.push(function (tt) {
      rings.forEach(function (r, i) { var u = ((tt / 4.5) + i * 0.5) % 1, s = 14 + u * 36; r.scale.set(s, s, s); r.material.opacity = (1 - u) * 0.5; });
    });

    // people on the platform
    var NP = 90, pp = new Float32Array(NP * 3), pc = new Float32Array(NP * 3), pe = [];
    for (var p = 0; p < NP; p++) {
      var inner = p < 26; pe.push({ r: inner ? 14.8 + rnd() * 2.6 : 37 + rnd() * 8, a: rnd() * TAU, w: (rnd() < 0.5 ? -1 : 1) * (0.02 + rnd() * 0.05), ph: rnd() * TAU });
      var cc = pick([[1, 0.92, 0.7], [0.6, 0.9, 1], [1, 0.7, 0.5], [0.8, 1, 0.8]]); pc[p * 3] = cc[0]; pc[p * 3 + 1] = cc[1]; pc[p * 3 + 2] = cc[2];
    }
    var pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pc, 3));
    var ppts = new THREE.Points(pg, new THREE.PointsMaterial({ map: C.dt, vertexColors: true, size: 1.1, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
    ppts.frustumCulled = false; scene.add(ppts);
    anims.push(function (tt, dt) {
      for (var p = 0; p < NP; p++) { var e = pe[p]; e.a += e.w * dt * 3 / (e.r / 30); pp[p * 3] = Math.cos(e.a) * e.r; pp[p * 3 + 1] = 2.5 + Math.abs(Math.sin(tt * 5 + e.ph)) * 0.18; pp[p * 3 + 2] = Math.sin(e.a) * e.r; }
      pg.attributes.position.needsUpdate = true;
    });
  })();

  // ---------- loop ----------
  var t0 = performance.now(), last = t0;
  function loop(now) {
    var dt = Math.min(0.1, (now - last) / 1000); last = now; var t = (now - t0) / 1000;
    for (var i = 0; i < anims.length; i++) anims[i](t, dt);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  window.__detailStats = { roof: RG.p.length / 3, neon: NG.p.length / 3, sign: BG.p.length / 3, marks: FP.length / 3, cars: NT };
})();
