// The compass and the map behind the window: three.js (MIT, vendored), real geometry, no pictures.
// It only draws. The window (src/) puts what to show in `window.ccStage` and fires `cc-stage`;
// a tapped town comes back as `cc-pick`. Without WebGL the window works the same, without this.
// nl.json: provinces, coast and rivers from Natural Earth (public domain).
import * as THREE from './three.module.min.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
let S = { view: 'home', clear: [], companies: [], at: 0, wide: false, home: '', mine: null }, here = null;
const allClear = () => S.view === 'check' || S.view === 'mine' || S.view === 'companies';
const isClear = i => allClear() || S.clear.includes(i + 1);
try {
  const canvas = document.createElement('canvas'); canvas.id = 'stage'; canvas.setAttribute('aria-hidden', 'true'); document.body.prepend(canvas);
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  gl.setPixelRatio(Math.min(devicePixelRatio, 2));
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15;
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .1, 80);
  const TAU = Math.PI * 2, rad = d => d * Math.PI / 180;
  const put = (o, p, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); (p || scene).add(o); return o; };

  /* a dark room with three soft lamps: what the metal and glass reflect */
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: 0x0a3540, side: THREE.BackSide })));
  for (const [c, k, x, y, z, w, h] of [[0xffe7c0, 9, -7, 9, 5, 7, 3], [0xcdefff, 7, 9, 6, -5, 3, 9], [0xffffff, 5, 0, 12, 0, 5, 5], [0xff4f93, 3, 8, 1, 8, 3, 3], [0x5fd0dc, 3, -10, 1, -6, 3, 6]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  }
  const pm = new THREE.PMREMGenerator(gl); scene.environment = pm.fromScene(room, .03).texture;

  const key = put(new THREE.DirectionalLight(0xfff0d8, 2.6), scene, -4, 8, 3);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -.0006; key.shadow.normalBias = .02;
  Object.assign(key.shadow.camera, { left: -3.6, right: 3.6, top: 3.6, bottom: -3.6, near: 2, far: 16 });

  const brass = new THREE.MeshStandardMaterial({ color: 0xe0ad5c, metalness: 1, roughness: .24 });
  const brassSoft = new THREE.MeshStandardMaterial({ color: 0xc89a55, metalness: 1, roughness: .42 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xdfe9ea, metalness: 1, roughness: .2 });
  const enamel = new THREE.MeshPhysicalMaterial({ color: 0x06333f, metalness: .1, roughness: .42, clearcoat: 1, clearcoatRoughness: .12 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xfff3d6, roughness: .5, emissive: 0xffe9bd, emissiveIntensity: .22 });

  const ship = new THREE.Group(); scene.add(ship);           /* everything that the finger can turn */
  const lathe = (pts, m, n = 160) => { const o = new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n), m); o.castShadow = o.receiveShadow = true; return o; };

  /* bowl, bezel, grip ribs */
  ship.add(lathe([[0, -.62], [1.2, -.6], [1.75, -.46], [2.12, -.16], [2.2, .06], [2.2, .1]], brassSoft));
  ship.add(lathe([[2.2, .06], [2.3, .08], [2.34, .14], [2.34, .34], [2.3, .41], [2.22, .44], [2.08, .44], [2.02, .4], [1.98, .3], [1.98, .2]], brass));
  const rib = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.022, .13, 3, 6), brass, 120), M = new THREE.Matrix4();
  for (let i = 0; i < 120; i++) { const a = i / 120 * TAU; M.makeTranslation(Math.sin(a) * 2.345, .24, Math.cos(a) * 2.345); rib.setMatrixAt(i, M); }
  ship.add(rib);

  /* dial */
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(1.99, 1.99, .06, 128), enamel); dial.receiveShadow = true; put(dial, ship, 0, .17, 0);
  ship.add(lathe([[1.70, .2], [1.70, .235], [1.725, .235], [1.725, .2]], brass));
  const tick = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), cream, 72), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 72; i++) {
    const a = i / 72 * TAU, big = i % 6 === 0, L = big ? .17 : i % 2 ? .06 : .1, r = 1.67 - L / 2;
    tick.setMatrixAt(i, M.compose(new THREE.Vector3(Math.sin(a) * r, .208, -Math.cos(a) * r), Q.setFromAxisAngle(Y, -a), new THREE.Vector3(big ? .03 : .013, .014, L)));
  }
  ship.add(tick);

  /* flat layers on the dial, drawn once: the letters */
  const layer = (draw, y) => {
    const c = document.createElement('canvas'); c.width = c.height = 1536; const g = c.getContext('2d'); g.translate(768, 768); g.scale(768 / 2, 768 / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const o = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); o.rotation.x = -Math.PI / 2; return put(o, ship, 0, y, 0);
  };
  const face = '"Atkinson Hyperlegible Next",Verdana,sans-serif';
  const word = (g, t, x, y, px, c) => { g.save(); g.translate(x, y); g.scale(.01, .01); g.font = `700 ${px}px ${face}`; g.fillStyle = c; g.fillText(t, 0, 0); g.restore(); };
  let letters;
  /* N, E, S, W; or on her own compass a sentence of hers, engraved around the star */
  const print = () => {
    if (letters) { ship.remove(letters); letters.material.map.dispose(); letters.material.dispose(); }
    const say = S.view === 'mine' && S.mine?.sentence;
    letters = layer(g => {
      if (!say) return ['N', 'E', 'S', 'W'].forEach((t, i) => word(g, t, Math.sin(i * TAU / 4) * 1.36, -Math.cos(i * TAU / 4) * 1.36, 24, i ? '#f6ead0' : '#ff8bb6'));
      g.font = `600 15px ${face}`; const chars = [...say], wide = chars.map(c => g.measureText(c).width * .01), all = wide.reduce((a, c) => a + c, 0), k = Math.min(1.25, 7.6 / all); let a = -all * k / 2 / 1.33;
      chars.forEach((c, i) => { const t = a + wide[i] * k / 2 / 1.33; a += wide[i] * k / 1.33; g.save(); g.rotate(t); g.translate(0, -1.33); g.scale(.01 * k, .01 * k); g.fillStyle = '#ffe6b0'; g.fillText(c, 0, 0); g.restore(); });
    }, .215);
  };
  print(); document.fonts?.load(`700 24px ${face}`).then(print, () => {});

  /* the star: every point has a lit and a shaded side, folded from flat metal */
  const star = new THREE.Group(); put(star, ship, 0, .2, 0);
  const facet = (r, w, turn, side) => {
    const g = new THREE.BufferGeometry(), a = [0, .1, 0], tip = [0, .012, -r], hip = [side * w, .012, -w];
    g.setAttribute('position', new THREE.Float32BufferAttribute(side > 0 ? [...a, ...hip, ...tip] : [...a, ...tip, ...hip], 3)); g.computeVertexNormals();
    const o = new THREE.Mesh(g, side > 0 ? brass : steel); o.rotation.y = -rad(turn); o.receiveShadow = true; star.add(o); return o;
  };
  const arms = [];
  for (let i = 0; i < 4; i++) { arms.push([-1, 1].map(d => facet(1.16, .2, i * 90, d))); for (const d of [-1, 1]) facet(.82, .15, 45 + i * 90, d); }

  /* lights in the rim: one for each thing Kompas hopes to know */
  const TOPICS = 7;
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(.25, '#ffffff80'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const halo = (size, color) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); o.scale.setScalar(size); return o; };
  const arc = (r0, r1, a, b, soft) => {
    const g = new THREE.RingGeometry(r0, r1, b > 3 ? 180 : 40, soft ? 6 : 1, a, b); g.rotateX(-Math.PI / 2);
    if (soft) { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const r = Math.hypot(g.attributes.position.getX(i), g.attributes.position.getZ(i)), v = 1 - Math.min(1, Math.abs(r - (r0 + r1) / 2) / ((r1 - r0) / 2)); c.fill(v * v, i * 3, i * 3 + 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    return g;
  };
  const lamps = Array.from({ length: TOPICS }, (_, i) => {
    const gap = .035, from = Math.PI / 2 - (i + 1) * TAU / TOPICS + gap, len = TAU / TOPICS - 2 * gap;
    const core = new THREE.Mesh(arc(1.79, 1.9, from, len), new THREE.MeshBasicMaterial({ toneMapped: false }));
    const mist = new THREE.Mesh(arc(1.55, 2.14, from, len, true), new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
    put(core, ship, 0, .212, 0); put(mist, ship, 0, .225, 0); return { core, mist, v: 0, flash: 0 };
  });
  const lampOff = new THREE.Color(0x11505c), lampOn = new THREE.Color(0xf0a94a), lampNow = new THREE.Color(0xff3d86), T = new THREE.Color();

  /* needle: two long four-sided blades on a steel pin */
  const needle = new THREE.Group(); put(needle, ship, 0, .4, 0);
  const blade = (len, mat) => {
    const w = .13, h = .045, o = [0, 0, -len], L = [-w, 0, 0], R = [w, 0, 0], U = [0, h, 0], D = [0, -h, 0];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([o, L, U, o, U, R, o, R, D, o, D, L].flat(), 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.castShadow = true; return m;
  };
  needle.add(blade(1.5, new THREE.MeshPhysicalMaterial({ color: 0xff2f7f, metalness: .35, roughness: .22, clearcoat: 1, emissive: 0xff1f6f, emissiveIntensity: .75 })));
  const tail = blade(1.12, steel); tail.rotation.y = Math.PI; needle.add(tail);
  const tipGlow = put(halo(.7, 0xff3f8a), needle, 0, .03, -1.36);
  ship.add(lathe([[0, .52], [.05, .515], [.095, .48], [.11, .44], [.11, .36], [.06, .34], [.05, .2]], brass, 48));

  /* glass */
  const dome = []; for (let i = 0; i <= 20; i++) { const t = i / 20; dome.push([2.02 * Math.sin(t * Math.PI / 2), .4 + .34 * Math.cos(t * Math.PI / 2)]); }
  const glass = new THREE.Mesh(new THREE.LatheGeometry(dome.map(p => new THREE.Vector2(...p)), 96), new THREE.MeshPhysicalMaterial({ color: 0xbfeef2, metalness: 0, roughness: .03, transparent: true, opacity: .1, envMapIntensity: 2.2, clearcoat: 1, clearcoatRoughness: .02, depthWrite: false, side: THREE.DoubleSide }));
  ship.add(glass);

  /* two gimbal rings, hinged the way a ship's compass really is */
  const ring = (r, w, h) => lathe([[r - w, -h], [r + w, -h], [r + w + .02, 0], [r + w, h], [r - w, h], [r - w - .02, 0], [r - w, -h]], brass, 200);
  const pinAt = (p, x, z, len) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(.055, .055, len, 20), steel); o.rotation.set(z ? Math.PI / 2 : 0, 0, x ? Math.PI / 2 : 0); o.castShadow = true; put(o, p, x, 0, z); };
  const inner = new THREE.Group(), outer = new THREE.Group(); put(inner, ship, 0, .14, 0); inner.add(outer);
  inner.add(ring(2.72, .05, .075)); outer.add(ring(3.12, .045, .075));
  for (const d of [-1, 1]) { pinAt(inner, d * 2.52, 0, .42); pinAt(outer, 0, d * 2.92, .42); }

  /* rings on the water, and the waves of a voice */
  const water = new THREE.Group(), waterLines = []; put(water, scene, 0, -1.15, 0);
  for (let i = 0; i < 9; i++) { const r = 3.4 + i * 1.15 + i * i * .07, o = new THREE.Mesh(arc(r, r + .018, 0, TAU), new THREE.MeshBasicMaterial({ color: 0x8fdde4, transparent: true, opacity: .2 * (1 - i / 9), depthWrite: false })); water.add(o); waterLines.push([o.material, o.material.opacity]); }
  const waves = [0, 1, 2, 3].map(() => { const o = new THREE.Mesh(arc(.9, 1.1, 0, TAU, true), new THREE.MeshBasicMaterial({ color: 0xff5f9c, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, toneMapped: false })); return put(o, scene, 0, -.1, 0); });

  /* ---------- The Netherlands, 1 unit = 35 km ---------- */
  const KM = 111.2 / 35, FLOOR = -1.15, TOP = .2;
  const at = (lon, lat, y = 0) => new THREE.Vector3((lon - 5.35) * Math.cos(rad(52.2)) * KM, y, -(lat - 52.15) * KM);
  const map = new THREE.Group(); map.visible = false; put(map, scene, 0, FLOOR, 0);
  const lands = [], edge = new THREE.MeshStandardMaterial({ color: 0xd9a04e, metalness: .55, roughness: .4, emissive: 0x9a5f1c, emissiveIntensity: .55 });
  const CENTRE = at(5.35, 52.15, TOP); let sites = [], lights = [], base = CENTRE, pins = [];
  const additive = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity, side: THREE.DoubleSide, toneMapped: false });

  /* flat ribbon along a line on the map, for coast, borders and rivers */
  const ribbon = (lines, w, y) => {
    const pos = [], idx = [];
    for (const l of lines) {
      const p = l.map(q => at(q[0], q[1])), n0 = pos.length / 3;
      p.forEach((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, k = w / 2 / (Math.hypot(dx, dz) || 1); pos.push(q.x - dz * k, y, q.z + dx * k, q.x + dz * k, y, q.z - dx * k); if (i) { const j = n0 + i * 2; idx.push(j - 2, j - 1, j, j, j - 1, j + 1); } });
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
  };
  const inside = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  /* towns that light up at night: longitude, latitude, thousands of people */
  const towns = [[4.90, 52.37, 1100, "Amsterdam"], [4.48, 51.92, 1000, "Rotterdam"], [4.30, 52.07, 800, "Den Haag"], [5.12, 52.09, 550, "Utrecht"], [5.48, 51.44, 400, "Eindhoven"], [6.57, 53.22, 235, "Groningen"], [5.09, 51.56, 225, "Tilburg"], [5.22, 52.37, 220, "Almere"], [4.78, 51.59, 185, "Breda"], [5.86, 51.84, 180, "Nijmegen"], [5.91, 51.98, 165, "Arnhem"], [6.89, 52.22, 160, "Enschede"], [5.97, 52.21, 165, "Apeldoorn"], [5.39, 52.16, 160, "Amersfoort"], [4.64, 52.38, 230, "Haarlem"], [5.31, 51.70, 160, "'s-Hertogenbosch"], [6.09, 52.51, 130, "Zwolle"], [4.49, 52.16, 200, "Leiden"], [5.69, 50.85, 125, "Maastricht"], [4.69, 51.81, 230, "Dordrecht"], [4.49, 52.06, 125, "Zoetermeer"], [5.79, 53.20, 125, "Leeuwarden"], [4.75, 52.63, 110, "Alkmaar"], [5.18, 52.22, 170, "Hilversum"], [6.17, 51.37, 102, "Venlo"], [6.90, 52.78, 107, "Emmen"], [6.16, 52.25, 101, "Deventer"], [5.66, 51.48, 93, "Helmond"], [4.46, 51.53, 77, "Roosendaal"], [5.98, 50.89, 180, "Heerlen"], [4.71, 52.01, 75, "Gouda"], [5.06, 52.64, 75, "Hoorn"], [4.76, 52.96, 56, "Den Helder"], [3.57, 51.45, 90, "Vlissingen"], [3.83, 51.33, 54, "Terneuzen"], [5.47, 52.51, 80, "Lelystad"], [5.66, 52.04, 118, "Ede"], [5.52, 51.77, 92, "Oss"], [6.79, 52.27, 81, "Hengelo"], [6.66, 52.36, 73, "Almelo"], [5.99, 51.19, 58, "Roermond"], [5.87, 51.00, 92, "Sittard"], [6.10, 53.11, 45, "Drachten"], [5.66, 53.03, 34, "Sneek"], [5.92, 52.96, 50, "Heerenveen"], [5.62, 52.34, 48, "Harderwijk"], [5.43, 51.89, 42, "Tiel"], [6.19, 52.70, 34, "Meppel"], [6.48, 52.72, 55, "Hoogeveen"], [6.56, 53.00, 68, "Assen"], [4.29, 51.50, 67, "Bergen op Zoom"], [4.66, 52.46, 160, "Beverwijk"], [7.03, 53.14, 25, "Winschoten"], [6.29, 51.96, 58, "Doetinchem"], [6.72, 51.97, 29, "Winterswijk"], [5.70, 51.25, 50, "Weert"]];
  const beads = [];
  fetch(new URL('nl.json', import.meta.url)).then(x => x.json()).then(data => {
    const get = k => data.filter(d => d.kind === k), shapes = [];
    for (const d of get('province')) {
      const g = new THREE.Group(), top = new THREE.MeshPhysicalMaterial({ color: 0x052a34, metalness: .3, roughness: .55, clearcoat: .45, clearcoatRoughness: .35, emissive: 0x0b6472, emissiveIntensity: .12 }), mid = new THREE.Vector3(); let n = 0;
      for (const r of d.shapes) {
        shapes.push(r); const v = r.map(q => at(q[0], q[1])); v.forEach(q => { mid.add(q); n++; });
        const o = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(v.map(q => new THREE.Vector2(q.x, -q.z))), { depth: TOP, bevelEnabled: false }), [top, edge]);
        o.rotation.x = -Math.PI / 2; o.receiveShadow = true; g.add(o);
      }
      map.add(g); lands.push({ g, top, wait: 0, mid: mid.divideScalar(n), shapes: d.shapes });
    }
    lands.forEach(l => l.wait = l.mid.distanceTo(CENTRE) * .13);
    /* light on the sea around the coast */
    const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'), px = v => [512 + v.x * 75, 512 + v.z * 75];
    g.shadowColor = '#58d7e2'; g.fillStyle = '#0a3a44';
    for (const blur of [90, 40, 14]) { g.shadowBlur = blur; g.beginPath(); for (const r of shapes) { r.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...px(at(q[0], q[1])))); g.closePath(); } g.fill(); }
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(1024 / 75, 1024 / 75), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); sea.rotation.x = -Math.PI / 2; put(sea, map, 0, .002, 0); beads.push([sea.material, .5]);
    /* coast, borders, rivers */
    for (const [k, w, color, o, y] of [['border', .012, 0xf0c679, .5, .004], ['river', .034, 0x59d3e6, .95, .006], ['coast', .03, 0xffdf9c, 1, .008]]) {
      const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }); map.add(new THREE.Mesh(ribbon(get(k).map(d => d.line), w, TOP + y), m)); beads.push([m, o]);
    }
    /* town lights, scattered on land only, the same every time */
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, small = [], large = [];
    for (const [x, y, k] of towns) {
      large.push(...at(x, y, TOP + .03));
      for (let i = 0; i < 6 + k * .11; i++) { const a = rnd() * TAU, d = Math.pow(rnd(), 1.7) * (.05 + Math.sqrt(k) * .0085), q = [x + Math.cos(a) * d * 1.6, y + Math.sin(a) * d]; if (shapes.some(r => inside(q, r))) small.push(...at(q[0], q[1], TOP + .015 + rnd() * .02)); }
    }
    for (let i = 0; i < 900; i++) { const q = [3.4 + rnd() * 3.8, 50.75 + rnd() * 2.75]; if (shapes.some(r => inside(q, r))) small.push(...at(q[0], q[1], TOP + .015)); }
    for (const [list, z, color, o] of [[small, .1, 0xffcf80, 1], [large, .5, 0xffa943, .42]]) {
      const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
      const m = new THREE.PointsMaterial({ size: z, map: glowTex, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); map.add(new THREE.Points(b, m)); beads.push([m, o]);
    }
    take(window.ccStage || {});
  }).catch(console.error);

  /* names lying in the air above the bigger towns */
  const plate = (t, v, color) => { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d'); g.font = `600 52px ${face}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = '#03191fd0'; g.strokeText(t, 256, 48); g.fillStyle = color; g.fillText(t, 256, 48);
    const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; const m = new THREE.SpriteMaterial({ map: x, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), o = new THREE.Sprite(m); o.scale.set(1.7, .32, 1); o.renderOrder = 5; put(o, map, v.x, v.y + .2, v.z); beads.push([m, .92]); return o; };
  for (const [t, x, y] of [['Rotterdam', 4.48, 51.92], ['Groningen', 6.57, 53.22], ['Maastricht', 5.72, 50.85], ['Den Helder', 4.76, 52.96], ['Middelburg', 3.75, 51.5], ['Enschede', 6.75, 52.22]]) plate(t, at(x, y, TOP), '#cfe6e6');
  const homePlate = plate('Home', CENTRE, '#ffd98a'), homeGlow = put(halo(.75, 0xffc45a), map); homeGlow.material.opacity = .8;

  /* a light for every company, a button at each, and her home town if it is on the list */
  const pinBox = document.createElement('div'); document.body.append(pinBox);
  const place = () => {
    lights.forEach(l => { map.remove(l.g); l.g.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); });
    const town = towns.find(t => t[3] && t[3].toLowerCase() === (S.home || '').trim().toLowerCase());
    base = town ? at(town[0], town[1], TOP) : CENTRE; homePlate.visible = homeGlow.visible = !!town; homePlate.position.set(base.x, base.y + .32, base.z); homeGlow.position.set(base.x, base.y + .05, base.z);
    sites = S.companies.map(c => at(c.lon, c.lat, TOP));
    lights = sites.map(p => {
      const g = put(new THREE.Group(), map, p.x, p.y, p.z), m = new THREE.MeshBasicMaterial({ color: 0xffe2a0, toneMapped: false });
      const stem = put(new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 1, 8), m), g), ball = put(new THREE.Mesh(new THREE.SphereGeometry(.06, 20, 14), m), g), h = put(halo(.6, 0xffc45a), g);
      const pulse = [0, 1].map(() => put(new THREE.Mesh(arc(.86, 1, 0, TAU, true), additive(0xff5f9c, 0)), g, 0, .02, 0));
      return { g, stem, ball, h, m, pulse, up: 0 };
    });
    pins = S.companies.map((c, i) => { const b = document.createElement('button'); b.className = 'pin'; b.textContent = c.city || c.name; b.setAttribute('aria-label', c.name + (c.city ? ' in ' + c.city : '')); b.onclick = () => dispatchEvent(new CustomEvent('cc-pick', { detail: i })); return b; });
    pinBox.replaceChildren(...pins);
  };
  /* the light the compass shines down, and the road travelled from home */
  const coneG = new THREE.CylinderGeometry(.1, .42, 1, 48, 6, true), cc = new Float32Array(coneG.attributes.position.count * 3); for (let i = 0; i < cc.length / 3; i++) cc.fill(Math.pow(coneG.attributes.position.getY(i) + .5, 1.6), i * 3, i * 3 + 3); coneG.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  const cone = put(new THREE.Mesh(coneG, additive(0xffcf7a, 0)), scene);
  let road = null;
  const pave = p => {
    if (road) { map.remove(road); road.geometry.dispose(); road.material.dispose(); }
    road = null; if (base.distanceTo(p) < .05) return;
    const d = base.distanceTo(p), curve = new THREE.QuadraticBezierCurve3(base.clone(), base.clone().lerp(p, .5).setY(TOP + d * .42), p.clone());
    road = new THREE.Mesh(new THREE.TubeGeometry(curve, 90, .017, 8), new THREE.MeshBasicMaterial({ color: 0xff6aa4, toneMapped: false })); road.geometry.setDrawRange(0, 0); map.add(road);
  };

  /* ---------- Where things go ---------- */
  /* height and turn of the camera in degrees, distance, how far the gimbals are folded out */
  const shots = {
    home: { up: 33, turn: -24, far: 13.6, in: 24, out: -34 },
    talk: { up: 50, turn: 8, far: 13.4, in: 9, out: 12 },
    listen: { up: 42, turn: 0, far: 12.8, in: 0, out: 0 },
    check: { up: 68, turn: 0, far: 14.6, in: 0, out: 0 },
    mine: { up: 60, turn: 0, far: 15.2, in: 0, out: 0 },
    companies: { up: 46, turn: -8, far: 11.6, in: 24, out: -34 },
    wide: { up: 58, turn: 0, far: 21.5, in: 24, out: -34 }
  };
  const now = { ...shots.home, needle: 0, spin: 0, ring: 0, voice: 0, mid: 240, tx: 0, ty: .1, tz: 0 }, want = { ...shots.home, needle: 0, ring: 0, voice: 0, tx: 0, ty: .1, tz: 0 };
  /* one flight: from, to, size before and after, seconds, height of the arc */
  const fly = { a: new THREE.Vector3(), b: new THREE.Vector3(), za: 1, zb: 1, t: 1, dur: 1, arc: 0, to: 'compass' }, spot = new THREE.Vector3(), size0 = { v: 1 }; let rise = 0;
  const depart = (to, b, z, dur, arc) => { if (fly.to === to) return; fly.to = to; fly.a.copy(spot); fly.b.copy(b); fly.za = size0.v; fly.zb = z; fly.t = 0; fly.dur = dur; fly.arc = arc; };
  const aim = () => {
    const over = S.view === 'companies' && sites.length > 0;
    Object.assign(want, shots[over ? (S.wide ? 'wide' : 'companies') : shots[S.view] && S.view !== 'companies' ? S.view : 'home']);
    want.ring = over ? 1 : 0; want.voice = S.view === 'listen' ? 1 : 0;
    let t = S.view === 'check' || S.view === 'mine' ? 360 : S.view === 'talk' || S.view === 'listen' ? 20 + S.clear.length * 47 : 38;
    if (over) {
      const p = sites[S.at], id = 'site' + S.companies[S.at].id, b = new THREE.Vector3(p.x, FLOOR + TOP + 1.25, p.z), first = !fly.to.startsWith('site'), d = first ? base : spot;
      Object.assign(want, S.wide ? { tx: narrow ? -.28 : 0, ty: FLOOR, tz: .1 } : { tx: p.x > 0 && !narrow ? p.x * .4 : p.x, ty: FLOOR + .75, tz: p.z });
      if (fly.to !== id) { t = Math.atan2(p.x - d.x, -(p.z - d.z)) * 180 / Math.PI; pave(p); depart(id, b, .27, first ? 3 : 1.5 + spot.distanceTo(b) * .22, first ? 1 : .35 + spot.distanceTo(b) * .16); } else t = want.needle;
    } else { Object.assign(want, { tx: 0, ty: .1, tz: 0 }); depart('compass', new THREE.Vector3(), 1, 1.7, .6); }
    want.mid = S.wide && !S.none ? H * .5 + 20 : Math.max(236, H * .285) + Math.max(0, (document.querySelector('.bar')?.offsetHeight || 0) - 110);
    want.needle = t + 360 * Math.round((now.needle - t) / 360);
    if (calm.matches) settle();
  };
  const settle = () => { for (const k in want) now[k] = want[k]; now.spin = 0; lamps.forEach((l, i) => { l.v = isClear(i) ? 1 : 0; l.flash = 0; }); fly.t = 1; rise = want.ring ? 9 : 0; draw(0, 0); };

  let W = 0, H = 0, narrow = false;
  const size = () => { W = document.documentElement.clientWidth; H = innerHeight; narrow = W <= 860; gl.setSize(W, H, false); cam.aspect = W / H; if (calm.matches) draw(0, 0); };

  let drag = null, twist = 0, twistV = 0, nod = 0;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!drag) return; twistV = (e.clientX - drag.x) * .007; twist += twistV; nod = Math.max(-.35, Math.min(.35, nod + (e.clientY - drag.y) * .003)); drag = { x: e.clientX, y: e.clientY }; if (calm.matches) draw(0, 0); });
  for (const x of ['pointerup', 'pointercancel']) canvas.addEventListener(x, () => drag = null);

  const V = new THREE.Vector3(), lean = new THREE.Vector3(); scene.add(key.target);
  function draw(t, dt) {
    const e = 1 - Math.exp(-dt * 2.6);
    const slow = want.ring ? 1 - Math.exp(-dt * 1.5) : e;
    for (const k of ['up', 'turn', 'far', 'in', 'out', 'ring', 'voice', 'mid', 'tx', 'ty', 'tz']) now[k] += (want[k] - now[k]) * ('ring voice in out'.includes(k) ? e : slow);
    fly.t = Math.min(1, fly.t + dt / fly.dur); rise = want.ring ? rise + dt : Math.max(0, Math.min(rise, 1.6) - dt * 2.4);
    const f = fly.t * fly.t * fly.t * (fly.t * (fly.t * 6 - 15) + 10), hop = Math.sin(Math.PI * f), was = spot.clone();
    spot.lerpVectors(fly.a, fly.b, f); spot.y += hop * fly.arc; size0.v = fly.za + (fly.zb - fly.za) * f; const small = size0.v < .6;
    /* the needle swings past its mark and comes to rest, like a real one */
    const n = Math.min(dt, .033); now.spin += ((want.needle - now.needle) * 22 - now.spin * 3.4) * n; now.needle += now.spin * n;
    if (!drag) { twistV *= Math.exp(-dt * 2); twist += twistV * dt * 30; twist *= Math.exp(-dt * .9); nod *= Math.exp(-dt * 1.5); }
    const live = calm.matches ? 0 : 1, sway = live * (1 - now.ring * .5);

    ship.rotation.set(nod + Math.sin(t * .6) * .025 * sway, twist + Math.sin(t * .23) * .06 * sway, Math.sin(t * .47 + 1) * .03 * sway);
    if (dt) { V.copy(spot).sub(was).divideScalar(dt); lean.x += (V.z * .13 - lean.x) * e; lean.z += (-V.x * .13 - lean.z) * e; }
    if (small) { ship.rotation.x += lean.x; ship.rotation.z += lean.z; }
    ship.scale.setScalar(size0.v); ship.position.copy(spot); ship.position.y += Math.sin(t * .8) * .05 * (small ? 1.2 * live : sway);
    key.position.set(spot.x - 4, spot.y + 8, spot.z + 3); key.target.position.copy(spot);
    inner.rotation.x = rad(now.in + Math.sin(t * .5) * 7 * live * (now.in / 24)); outer.rotation.z = rad(now.out + Math.sin(t * .38) * 9 * live * (now.out / -34));
    needle.rotation.y = -rad(now.needle + Math.sin(t * 2.1) * .7 * live);

    const speak = now.voice * (live ? .5 + .5 * Math.abs(Math.sin(t * 5.3) * Math.sin(t * 2.1 + 1)) : .6);
    lamps.forEach((l, i) => {
      const goal = isClear(i) ? 1 : 0; if (goal && l.v < .02 && S.view !== 'check' && S.view !== 'mine') l.flash = 1;
      l.v += (goal - l.v) * (1 - Math.exp(-dt * (allClear() ? 6 / (1 + i * .55) : 4))); l.flash *= Math.exp(-dt * .5);
      const p = l.flash * (live ? .7 + .3 * Math.sin(t * 3) : 1);
      T.copy(lampOff).lerp(lampOn, l.v); T.lerp(lampNow, Math.max(p, speak * .8)); l.core.material.color.copy(T);
      l.mist.material.color.copy(T).multiplyScalar(Math.max(l.v * .07, p * .4, speak * .45));
    });
    tipGlow.material.opacity = .55 + .25 * speak; tipGlow.scale.setScalar(.7 + speak * .5);
    waves.forEach((w, i) => { const f = live ? (t * .42 + i / 4) % 1 : i / 4; w.scale.setScalar(2.4 + f * 5); w.material.opacity = now.voice * (1 - f) * .5 * (.5 + speak * .6); });

    /* the map comes up province by province, starting around home */
    map.visible = rise > 0; for (const [m, o] of waterLines) m.opacity = o * (1 - now.ring);
    const glow = Math.max(0, Math.min(1, (rise - 1) / 1.1)); for (const [m, o] of beads) m.opacity = o * glow * (m.isPointsMaterial && live ? .88 + .12 * Math.sin(t * 1.7 + o * 9) : 1);
    for (const l of lands) { const q = Math.max(0, Math.min(1, (rise - l.wait) / 1.1)), k = 1 - Math.pow(1 - q, 3), on = l === here ? 1 : 0; l.g.visible = q > 0; l.g.scale.y = Math.max(.001, k); l.g.position.y = -1.6 * (1 - k); l.hot = (l.hot ?? 0) + (on - (l.hot ?? 0)) * (dt ? e : 1); l.top.emissiveIntensity = .12 + l.hot * .75; }
    const land = fly.to.startsWith('site') ? Math.max(0, (f - .8) / .2) : 0;
    lights.forEach((l, i) => {
      const on = i === S.at; l.up += ((on ? .12 : .42) - l.up) * (dt ? e : 1); const h = Math.max(.001, glow * l.up);
      l.stem.scale.y = h; l.stem.position.y = h / 2; l.ball.position.y = l.h.position.y = h; l.ball.scale.setScalar(on ? 1.3 : 1);
      l.m.color.set(on ? 0xfff1c9 : 0x9fe6ea); l.h.material.color.set(on ? 0xffc45a : 0x4fc4d0); l.h.material.opacity = glow * (on ? .95 : .6);
      l.pulse.forEach((w, j) => { const u = live ? (t * .45 + j / 2) % 1 : .4 + j * .4; w.scale.setScalar(.12 + u * .75); w.material.opacity = on ? land * (1 - u) : 0; });
    });
    const drop = ship.position.y - .1 - (FLOOR + TOP); cone.visible = land > .01; cone.material.opacity = land * .55; cone.position.set(spot.x, FLOOR + TOP + drop / 2, spot.z); cone.scale.set(1, Math.max(.01, drop), 1);
    if (road) road.geometry.setDrawRange(0, 90 * 48 * (fly.to.startsWith('site') ? Math.max(0, Math.min(1, f * 1.05)) : 0));

    /* the compass sits right of the words, or above them on a phone */
    const yaw = twist * now.ring; if (now.ring > .5) ship.rotation.y -= twist;
    const u = rad(narrow && now.ring < .5 ? Math.min(now.up, 40) : now.up), a = rad(now.turn) - yaw, fit = narrow ? Math.max(1, .86 / (W / (H * .5))) * (1.7 + .22 * now.in / 24) : Math.max(1, 1.5 / (W / H)) * 1.06, gap = narrow ? Math.max(1.32, .62 * H / W) : Math.max(1, 1.55 / (W / H)), D = now.far * (fit + (gap - fit) * now.ring);
    cam.position.set(now.tx + Math.sin(a) * Math.cos(u) * D, now.ty + Math.sin(u) * D, now.tz + Math.cos(a) * Math.cos(u) * D); cam.lookAt(now.tx, now.ty, now.tz);
    if (narrow) cam.setViewOffset(W, H, 0, H * .5 - (240 + (now.mid - 240) * now.ring), W, H); else cam.setViewOffset(W, H, -W * (.255 - .02 * now.ring), -H * .02, W, H);
    cam.updateProjectionMatrix();
    canvas.style.transform = narrow ? `translateY(${-Math.min(scrollY * .35, 160)}px)` : '';
    gl.render(scene, cam);

    words.forEach((b, i) => { const q = i * TAU / 4; V.set(Math.sin(q) * 2.5, .5, -Math.cos(q) * 2.5).applyMatrix4(ship.matrixWorld).project(cam); const w = b.offsetWidth, h = b.offsetHeight; b.style.transform = `translate(${Math.max(8, Math.min(W - w - 8, (V.x * .5 + .5) * W - w / 2))}px,${Math.max((-V.y * .5 + .5) * H - h / 2, document.querySelector('.bar')?.offsetHeight + 8 || 8) - (narrow ? Math.min(scrollY * .35, 160) : 0)}px)`; b.style.visibility = narrow && (scrollY > 120 || document.querySelector('.bar')?.offsetHeight > 120) ? 'hidden' : ''; });
    arms.forEach((a, i) => { const k = S.view === 'mine' && S.mine?.words?.[i] ? .62 + .1 * S.mine.words[i].rank : 1; a.forEach(o => { o.scale.z += (k - o.scale.z) * (dt ? e : 1); }); });
    if (S.view === 'companies') lights.forEach((l, i) => {
      l.ball.getWorldPosition(V).project(cam); const b = pins[i], w = b.offsetWidth, x = (V.x * .5 + .5) * W, y = (-V.y * .5 + .5) * H - (narrow ? Math.min(scrollY * .35, 160) : 0);
      b.style.transform = `translate(${x - w / 2}px,${i === S.at && !S.none ? y + 20 : y - 56}px)`; b.style.opacity = i === S.at ? land : glow; b.style.visibility = x < (narrow ? 20 : W * .5) || x > W - 20 || y < (narrow ? 172 : 130) || (narrow && (scrollY > 150 || y > H * (S.wide && !S.none ? .84 : .5))) || glow < .05 ? 'hidden' : '';
    });
  }
  let last = 0;
  const loop = ms => { const t = ms / 1000; draw(t, Math.min(.1, t - last)); last = t; };
  const run = () => { const off = S.view === 'off'; canvas.hidden = off; gl.setAnimationLoop(calm.matches || document.hidden || off || window.__still ? null : loop); if (calm.matches && !off) settle(); };
  addEventListener('resize', size); document.addEventListener('visibilitychange', run); calm.addEventListener('change', run);
  addEventListener('scroll', () => { if (calm.matches) draw(0, 0); }, { passive: true });
  /* the four things she is strongest at, set at the four points of her own compass */
  let words = [];
  const wordBox = document.createElement('div'); document.body.append(wordBox);

  /* the window says what to show: `cc-stage` with { view, clear, companies, at, wide, home, mine } */
  let was = {};
  const take = next => {
    S = { view: 'home', clear: [], companies: [], at: 0, wide: false, home: '', mine: null, ...next };
    S.at = Math.min(S.at, Math.max(0, S.companies.length - 1));
    const list = JSON.stringify([S.companies, S.home]), own = JSON.stringify([S.view === 'mine', S.mine]);
    if (list !== was.list) { was.list = list; if (fly.to.startsWith('site')) fly.to = 'site?'; place(); }
    if (own !== was.own) { was.own = own; print(); words = S.view === 'mine' ? (S.mine?.words || []).slice(0, 4).map(w => { const b = document.createElement('div'); b.className = 'pin word'; b.textContent = w.text; return b; }) : []; wordBox.replaceChildren(...words); }
    const c = S.view === 'companies' && !S.none && S.companies[S.at]; here = c ? lands.find(l => l.shapes.some(r => inside([c.lon, c.lat], r))) : null;
    pins.forEach((p, i) => { p.hidden = S.view !== 'companies'; p.setAttribute('aria-pressed', i === S.at && !S.none); });
    aim(); run();
  };
  size(); take(window.ccStage || {}); addEventListener('cc-stage', () => take(window.ccStage));
  window.ccCompass = { draw, now, want, settle, fly, lands };
} catch (err) { console.error(err); document.getElementById('stage')?.remove(); }
