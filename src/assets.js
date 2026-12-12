// Один набор изингов на весь рейд (0.3.2, «всё деревянное без изингов»): JS — EASE.*, CSS — те же кривые в raidx.css
// (--ez-out, --ez-back, --ez-in, --ez-io). Линейных переходов в мире и HUD рейда нет: появление — outBack (с перелётом),
// уход — inCubic, движение — outCubic/inOutSine, втягивание — inBack (замах назад и рывок), приземление — outBounce.
const EASE = (() => {
  const c = u => u < 0 ? 0 : u > 1 ? 1 : u, B = 1.70158;
  return {
    clamp: c,
    out: u => { u = c(u); return 1 - (1 - u) ** 3; },                       // outCubic
    in: u => { u = c(u); return u * u * u; },                                // inCubic
    io: u => { u = c(u); return -(Math.cos(Math.PI * u) - 1) / 2; },          // inOutSine
    back: (u, s) => { u = c(u) - 1; const k = s || B; return 1 + (k + 1) * u * u * u + k * u * u; },   // outBack
    inBack: (u, s) => { u = c(u); const k = s || B; return (k + 1) * u * u * u - k * u * u; },
    bounce: u => { u = c(u); const n = 7.5625, d = 2.75; if (u < 1 / d) return n * u * u; if (u < 2 / d) return n * (u -= 1.5 / d) * u + 0.75; if (u < 2.5 / d) return n * (u -= 2.25 / d) * u + 0.9375; return n * (u -= 2.625 / d) * u + 0.984375; },
    elastic: u => { u = c(u); return u === 0 || u === 1 ? u : Math.pow(2, -10 * u) * Math.sin((u * 10 - 0.75) * (2 * Math.PI) / 3) + 1; },
    // подлёт-«пружина»: 0 → 1 с затухающим перелётом (появление объектов, чипы)
    pop: u => { u = c(u); return 1 - Math.exp(-6 * u) * Math.cos(9 * u); },
    // мягкое следование: доля шага за dt при скорости rate 1/с (экспонента — ease-out без рывка)
    damp: (rate, dt) => 1 - Math.exp(-rate * dt),
    // squash & stretch: k — сила, u — фаза 0..1 удара/приземления → [sxz, sy] с сохранением объёма
    squash: (u, k) => { const v = 1 - k * Math.sin(Math.PI * c(u)) * (1 - c(u)); return [1 / Math.sqrt(v), v]; },
  };
})();
window.Assets = (() => {
'use strict';
async function loadGLB(url){
  const res = await fetch(url); if (!res.ok) throw new Error('нет файла ' + url);
  const buf = await res.arrayBuffer(), dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('не GLB: ' + url);
  let off = 12, json = null, bin = null;
  while (off < buf.byteLength){
    const len = dv.getUint32(off, true), typ = dv.getUint32(off + 4, true); off += 8;
    if (typ === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, off, len)));
    else if (typ === 0x004E4942) bin = buf.slice(off, off + len);
    off += len;
  }
  const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const acc = (i) => {
    const a = json.accessors[i], bv = json.bufferViews[a.bufferView], T = CT[a.componentType], n = NC[a.type];
    const start = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride;
    if (!stride || stride === n * T.BYTES_PER_ELEMENT) return { arr: new T(bin, start, a.count * n), n };
    const out = new T(a.count * n), src = new T(bin, bv.byteOffset || 0, ((bv.byteLength) / T.BYTES_PER_ELEMENT) | 0), st = stride / T.BYTES_PER_ELEMENT, o0 = (a.byteOffset || 0) / T.BYTES_PER_ELEMENT;
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = src[o0 + k * st + c];
    return { arr: out, n };
  };
  const texCache = {};
  const tex = async (ti, srgb) => {
    if (texCache[ti]) return texCache[ti];
    const im = json.images[json.textures[ti].source], bv = json.bufferViews[im.bufferView];
    const blob = new Blob([new Uint8Array(bin, bv.byteOffset || 0, bv.byteLength)], { type: im.mimeType || 'image/png' });
    const bmp = await createImageBitmap(blob, { imageOrientation: 'none' });
    const t = new THREE.CanvasTexture(bmp); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4;
    return (texCache[ti] = t);
  };
  const mats = [];
  for (const m of (json.materials || [{}])){                 // PBR как в Tripo: цвет, нормали, шероховатость/металл (ORM)
    const pbr = m.pbrMetallicRoughness || {}, f = pbr.baseColorFactor || [1, 1, 1, 1];
    const opt = { color: new THREE.Color(f[0], f[1], f[2]), roughness: pbr.roughnessFactor !== undefined ? pbr.roughnessFactor : 1, metalness: pbr.metallicFactor !== undefined ? pbr.metallicFactor : 1, envMapIntensity: 0.9 };
    if (pbr.baseColorTexture) opt.map = await tex(pbr.baseColorTexture.index, true);
    if (pbr.metallicRoughnessTexture){ const orm = await tex(pbr.metallicRoughnessTexture.index, false); opt.roughnessMap = orm; opt.metalnessMap = orm; }
    if (m.normalTexture) opt.normalMap = await tex(m.normalTexture.index, false);
    if (f[3] < 1){ opt.transparent = true; opt.opacity = f[3]; }
    mats.push(new THREE.MeshStandardMaterial(opt));
  }
  const jointSet = new Set(); for (const s of (json.skins || [])) for (const j of s.joints) jointSet.add(j);
  const toFloat = (a) => { if (a.arr instanceof Float32Array) return a.arr; const d = a.arr instanceof Uint8Array ? 255 : a.arr instanceof Uint16Array ? 65535 : a.arr instanceof Int8Array ? 127 : a.arr instanceof Int16Array ? 32767 : 1; return Float32Array.from(a.arr, (x) => Math.max(-1, x / d)); };
  const buildMesh = (mi, skinned) => {
    const grp = new THREE.Group();
    for (const pr of json.meshes[mi].primitives){
      const geo = new THREE.BufferGeometry(), at_ = pr.attributes;
      geo.setAttribute('position', new THREE.BufferAttribute(toFloat(acc(at_.POSITION)), 3));
      if (at_.NORMAL !== undefined) geo.setAttribute('normal', new THREE.BufferAttribute(toFloat(acc(at_.NORMAL)), 3));
      if (at_.TEXCOORD_0 !== undefined) geo.setAttribute('uv', new THREE.BufferAttribute(toFloat(acc(at_.TEXCOORD_0)), 2));
      if (pr.indices !== undefined){ const ix = acc(pr.indices); geo.setIndex(new THREE.BufferAttribute(ix.arr, 1)); }
      if (at_.NORMAL === undefined) geo.computeVertexNormals();
      let mesh;
      if (skinned && at_.JOINTS_0 !== undefined){
        const j = acc(at_.JOINTS_0); geo.setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from(j.arr), 4));
        geo.setAttribute('skinWeight', new THREE.BufferAttribute(toFloat(acc(at_.WEIGHTS_0)), 4));
        mesh = new THREE.SkinnedMesh(geo, mats[pr.material || 0] || mats[0]); mesh.frustumCulled = false;
      } else mesh = new THREE.Mesh(geo, mats[pr.material || 0] || mats[0]);
      mesh.castShadow = true; mesh.receiveShadow = true; grp.add(mesh);
    }
    return grp;
  };
  // узлы: сначала объекты (суставы — Bone), потом иерархия; имена — как у three (для клипов)
  const objs = json.nodes.map((nd, i) => {
    const o = nd.mesh !== undefined ? buildMesh(nd.mesh, nd.skin !== undefined) : jointSet.has(i) ? new THREE.Bone() : new THREE.Group();
    o.name = THREE.PropertyBinding.sanitizeNodeName(nd.name || ('node_' + i));
    if (nd.matrix) new THREE.Matrix4().fromArray(nd.matrix).decompose(o.position, o.quaternion, o.scale);
    if (nd.translation) o.position.fromArray(nd.translation);
    if (nd.rotation) o.quaternion.fromArray(nd.rotation);
    if (nd.scale) o.scale.fromArray(nd.scale);
    return o;
  });
  json.nodes.forEach((nd, i) => { for (const c of (nd.children || [])) objs[i].add(objs[c]); });
  const sc = json.scenes[json.scene || 0], root = new THREE.Group(); root.userData.glbRoot = true;
  for (const n of sc.nodes) root.add(objs[n]);
  root.updateMatrixWorld(true);
  json.nodes.forEach((nd, i) => {
    if (nd.skin === undefined) return;
    const sk = json.skins[nd.skin], bones = sk.joints.map((jj) => objs[jj]), ibm = sk.inverseBindMatrices !== undefined ? toFloat(acc(sk.inverseBindMatrices)) : null;
    const inv = bones.map((bb, k) => (ibm ? new THREE.Matrix4().fromArray(ibm, k * 16) : new THREE.Matrix4()));
    objs[i].traverse((m) => { if (m.isSkinnedMesh) m.bind(new THREE.Skeleton(bones, inv), new THREE.Matrix4()); });   // glTF: матрица узла сетки к скину не применяется
  });
  root.animations = (json.animations || []).map((an, ai) => {
    const tracks = [];
    for (const ch of an.channels){
      const smp = an.samplers[ch.sampler], node = objs[ch.target.node]; if (!node) continue;
      const times = toFloat(acc(smp.input)), out = acc(smp.output); let vals = toFloat(out); const n = out.n;
      if (smp.interpolation === 'CUBICSPLINE'){ const v2 = new Float32Array(times.length * n); for (let k = 0; k < times.length; k++) for (let c = 0; c < n; c++) v2[k * n + c] = vals[k * n * 3 + n + c]; vals = v2; }
      const interp = smp.interpolation === 'STEP' ? THREE.InterpolateDiscrete : THREE.InterpolateLinear;
      if (ch.target.path === 'rotation') tracks.push(new THREE.QuaternionKeyframeTrack(node.name + '.quaternion', times, vals, interp));
      else if (ch.target.path === 'translation') tracks.push(new THREE.VectorKeyframeTrack(node.name + '.position', times, vals, interp));
      else if (ch.target.path === 'scale') tracks.push(new THREE.VectorKeyframeTrack(node.name + '.scale', times, vals, interp));
    }
    return new THREE.AnimationClip(an.name || ('anim_' + ai), -1, tracks);
  });
  return root;
}
// Клон модели: со скелетом — с перевязкой костей (как SkeletonUtils.clone), без — обычный.
function cloneModel(src){
  let skinned = false; src.traverse((o) => { if (o.isSkinnedMesh) skinned = true; });
  const clone = src.clone(true); clone.animations = src.animations;
  if (!skinned) return clone;
  const map = new Map(); (function walk(a, b){ map.set(a, b); for (let i = 0; i < a.children.length; i++) walk(a.children[i], b.children[i]); })(src, clone);
  src.traverse((a) => { if (!a.isSkinnedMesh) return; const b = map.get(a); b.bind(new THREE.Skeleton(a.skeleton.bones.map((x) => map.get(x)), a.skeleton.boneInverses.map(m => m.clone())), a.bindMatrix); });
  return clone;
}
// Риг кодом (владелец — оболочка). Оси исходной модели: вперёд +Z, влево +X, вверх +Y (замер: носки в +Z, LeftArm в +X).
// 1) База позы строится один раз: руки из A-позы опускаются вдоль корпуса, локти чуть в стороны, лёгкий сгиб в локте;
//    затем «привязка» костей пересчитывается от базы — все позы накладываются поверх неё (без поправок в оболочке).
// 2) turn(bone, ось, угол): поворот вокруг оси корня в положении базы; дочерние повороты считаются раньше родительских,
//    поэтому сгиб локтя едет вместе с плечом, а мах ноги — вместе с наклоном таза.
// Знаки (проверено замером): X<0 — конечность вперёд; наклон корпуса вперёд — Spine X>0; разворот вокруг Y>0 — к левому боку.
const RIG = {
  ARM_OUT: 0.3,        // руки в базе: доля «в сторону» у направления плеча (0 — по шву, 1 — 45°)
  ELBOW: 0.32,         // сгиб локтя в базе, рад
  // Два цикла героя: шаг (малый наклон джойстика, двор) и бег (полный наклон). Между ними — плавный переход по доле скорости
  // RUN_FROM..RUN_TO. stride — мах бедра; knee/kneeSt — сгиб колена на заносе и под весом; foot — носок; hipYaw/hipRoll —
  // таз; lean — наклон корпуса; bounce — подскок таза (доля высоты таза; у шага верх — на скрещении ног, у бега — в полёте);
  // arm/elbow/elbowDyn — мах свободной руки и сгиб локтя (у бега локоть ~70°); counter — встречный поворот плеч.
  WALK: { stride: 0.42, knee: 0.62, kneeSt: 0.05, foot: 0.22, hipYaw: 0.08, hipRoll: 0.05, lean: 0.05, bounce: 0.022, arm: 0.5, elbow: 0.2, elbowDyn: 0.18, counter: 0.09, head: 0.03, sway: 0.035 },
  // 0.3.2 «бег тяжёлый»: чаще шаг (render.js STEP_RAD), короче мах бедра, выше подскок с «полётом», корпус покачивается (sway)
  RUN:  { stride: 0.74, knee: 1.55, kneeSt: 0.16, foot: 0.5,  hipYaw: 0.15, hipRoll: 0.06, lean: 0.3,  bounce: 0.085, arm: 0.95, elbow: 1.12, elbowDyn: 0.22, counter: 0.26, head: 0.06, sway: 0.06 },
  RUN_FROM: 0.5, RUN_TO: 0.88,
  WALK_MIN: 0.55,      // размах шага при самой малой скорости (доля полного): шаг заметен, частота шагов — от скорости
  ARM_W: 19,           // пружина свободной руки: собственная частота, рад/с (инерция: рука догоняет позу, чуть перелетает)
  ARM_Z: 0.45,         // её затухание (1 — без перелёта); 0.3.2: 0,55 → 0,45 — при остановке рука доезжает с затуханием
  // 0.3.2: свободная рука в кадре сверху-сзади. Вперёд-назад камера почти не видит (кисть уходит за корпус), поэтому мах
  // идёт по дуге: назад — наружу и с прямым локтем (кисть выходит из-за бедра), вперёд — к середине груди с острым локтем.
  ARM_OUT: 0.42,       // отвод назад-наружу на бегу, рад
  ARM_IN: 0.5,         // заведение вперёд к середине, рад
  ARM_ELB: [0.55, 1.75], // сгиб локтя: сзади → спереди, рад
  ARM_BRAKE: 0.9,      // торможение бросает руку вперёд: рад на рад наклона тела
  HAND_W: 11,          // кисть и предплечье мягче — запаздывают за плечом
  HAND_LAG: 0.55,      // запаздывание кисти по фазе шага, рад
  FADE_S: 0.1,         // перетекание между действиями (конец удара → бег, прицел ↔ перезарядка), с
  FADE_SWING_S: 0.035, // вход в новый удар (поза удара сама стартует с готовности — переход короткий, заброс не съедается)
  HURT_S: 0.32,        // реакция на попадание, с
};
// Позы ударов — ключевые кадры по доле длительности удара (0..1), между ними — кубический сплайн. Параметры (рад, оси корня):
// sy/sx/sz — разворот, наклон вперёд, боковой наклон корпуса; hy — разворот таза; ry — правая рука вокруг вертикали (+ к левому
// боку), rl — подъём вперёд-вверх, ro — в сторону, rf — сгиб локтя, rh/rhz — кисть; ly/ll/lo/lf/lh — то же у свободной левой;
// st — шаг левой вперёд, cr — присед; hx/hyw — голова; ik — левая кисть на рукояти (0..1, двуручный хват).
// Корпус опережает руку, удар идёт с шагом и разворотом таза, свободная рука уходит в противовес и доводит после удара.
const READY = { rl: 0.28, rf: 0.75, rh: 0.55, ry: -0.1, ll: 0, lf: 0.25 };
// Оружие в кулаке под углом к предплечью (render.js attachBat, «хват»): rt — скручивание кисти вокруг предплечья (+ — бита
// ложится влево, − — вправо), rh — наклон кисти (+ — бита вперёд по руке, − — назад за голову). Горизонтальные удары кладут
// биту в горизонталь скручиванием, вертикальные — наклоном кисти.
const SWINGS = {
  bat: [
    // 0 · справа налево: бита отведена вправо-назад → проходит перед собой → уходит к левому боку, левая рука — в противовес
    [[0, {}], [0.1, { sy: -0.6, hy: -0.15, ry: -1.45, rl: 1.45, ro: 0.1, rf: 0.5, rt: -1.2, rh: -0.3, ll: 0.8, ly: 0.6, lf: 0.8, st: 0.12, hyw: 0.3 }],
     [0.3, { sy: 0.25, hy: 0.1, sx: 0.12, ry: 0.05, rl: 1.35, rf: 0.12, rt: -0.2, rh: 1.2, ll: 0.3, ly: -0.2, lo: 0.35, lf: 0.5, st: 0.3 }],
     [0.52, { sy: 0.8, hy: 0.25, sx: 0.15, sz: -0.12, ry: 1.7, rl: 1.05, rf: 0.4, rt: 1.2, rh: 0.5, ll: -0.4, ly: -0.5, lo: 0.75, lf: 0.95, st: 0.3, hyw: -0.35 }],
     [0.78, { sy: 0.35, hy: 0.1, ry: 0.8, rl: 0.6, rf: 0.7, rt: 0.6, rh: 0.5, ll: -0.1, lo: 0.35, lf: 0.6, st: 0.15 }], [1, {}]],
    // 1 · слева направо (наотмашь): бита у левого плеча, левая прижата к груди → вправо, левая отлетает назад-в сторону
    [[0, {}], [0.12, { sy: 0.62, hy: 0.15, ry: 1.2, rl: 1.45, ro: -0.1, rf: 1.4, rt: 1.2, rh: -0.2, ll: 1.0, ly: -0.4, lf: 1.45, st: 0.1, hyw: -0.3 }],
     [0.32, { sy: -0.2, sx: 0.1, ry: 0, rl: 1.4, ro: 0.3, rf: 0.2, rt: 0.2, rh: 1.2, ll: 0.2, ly: 0.4, lo: 0.5, lf: 0.6, st: 0.28 }],
     [0.54, { sy: -0.72, hy: -0.2, sz: 0.12, ry: -1.65, rl: 1.15, ro: 0.55, rf: 0.3, rt: -1.2, rh: 0.5, ll: -0.35, ly: 0.6, lo: 0.9, lf: 0.85, st: 0.28, hyw: 0.35 }],
     [0.8, { sy: -0.3, ry: -0.8, rl: 0.7, ro: 0.3, rf: 0.6, rt: -0.5, rh: 0.5, ll: -0.1, lo: 0.4, lf: 0.5, st: 0.12 }], [1, {}]],
    // 2 · сверху: бита за головой, левая вверх для равновесия → рубит вниз с наклоном и приседом
    [[0, {}], [0.14, { sx: -0.18, rl: 2.9, ro: 0.12, rf: 1.2, rh: -0.9, ll: 1.6, lo: 0.4, lf: 0.5, cr: 0.05, hx: -0.2 }],
     [0.34, { sx: 0.4, rl: 1.1, rf: 0.1, rh: 1.3, ll: 0.1, lo: 0.5, lf: 0.6, st: 0.38, cr: 0.3, hx: 0.2 }],
     [0.54, { sx: 0.45, rl: 0.35, rf: 0.25, rh: 1.1, ll: -0.5, lo: 0.55, lf: 0.85, st: 0.38, cr: 0.32, hx: 0.25 }],
     [0.8, { sx: 0.15, rl: 0.4, rf: 0.6, rh: 0.6, ll: -0.1, lo: 0.3, cr: 0.1, st: 0.15 }], [1, {}]],
    // 3 · снизу вверх (обратный): бита опущена назад, присел → апперкот вверх-вперёд, корпус распрямляется, левая назад
    [[0, {}], [0.14, { sx: 0.2, sy: -0.35, ry: -0.3, rl: -0.6, ro: 0.15, rf: 0.4, rh: 1.0, cr: 0.25, ll: 0.7, ly: 0.3, lf: 0.9, st: 0.05 }],
     [0.34, { sx: 0, sy: 0.15, ry: 0, rl: 1.4, rf: 0.1, rh: 0.6, cr: 0.1, st: 0.35, ll: -0.3, lo: 0.4, lf: 0.5 }],
     [0.54, { sx: -0.15, sy: 0.25, ry: 0.25, rl: 2.6, rf: 0.3, rh: -0.2, st: 0.3, ll: -0.5, lo: 0.6, lf: 0.8, hx: -0.2 }],
     [0.8, { sx: -0.05, rl: 1.0, rf: 0.6, rh: 0.5, st: 0.12 }], [1, {}]],
  ],
  // сильный: двуручный, длинный заброс с отклоном назад → удар по диагонали с выпадом и приседом, долгий довод
  batHeavy: [[0, {}], [0.2, { sy: -0.95, sx: -0.15, hy: -0.3, ry: -1.2, rl: 2.4, ro: 0.2, rf: 1.1, rt: -0.8, rh: -0.6, ik: 0.85, cr: 0.12, hyw: 0.4 }],
    [0.42, { sy: 0.45, sx: 0.45, hy: 0.3, ry: 0.3, rl: 1.0, rf: 0.1, rt: 0.2, rh: 1.3, ik: 0.9, st: 0.55, cr: 0.45 }],
    [0.62, { sy: 0.9, sx: 0.5, hy: 0.4, sz: -0.1, ry: 1.4, rl: 0.55, rf: 0.3, rt: 0.9, rh: 0.9, ik: 0.45, ll: -0.2, lo: 0.6, st: 0.55, cr: 0.42, hyw: -0.3 }],
    [0.85, { sy: 0.4, sx: 0.2, ry: 0.7, rl: 0.5, rf: 0.6, rt: 0.3, rh: 0.6, ik: 0, st: 0.25, cr: 0.15 }], [1, {}]],
  // топор: замах (windup ядра) у своего варианта, затем широкий двуручный взмах; добивание — сверху вниз с приседом
  axeWind: [
    { sy: -0.95, hy: -0.2, ry: -1.5, rl: 1.5, ro: 0.2, rf: 0.8, rt: -1.2, rh: -0.3, ik: 0.9, st: 0.1, cr: 0.15, hyw: 0.3 },
    { sy: 0.9, hy: 0.2, ry: 1.4, rl: 1.45, rf: 1.3, rt: 1.2, rh: -0.2, ik: 0.9, st: 0.1, cr: 0.15, hyw: -0.3 },
    { sy: -0.8, sx: 0.2, ry: -1.4, rl: 0.3, ro: 0.3, rf: 0.4, rt: -0.6, rh: 0.8, ik: 0.9, cr: 0.35 },
  ],
  axe: [
    [[0.3, { sy: 0.2, sx: 0.15, ry: 0, rl: 1.35, rf: 0.15, rt: -0.2, rh: 1.2, ik: 0.9, st: 0.35, cr: 0.3 }],
     [0.55, { sy: 0.95, sx: 0.12, hy: 0.3, sz: -0.12, ry: 1.85, rl: 1.1, rf: 0.3, rt: 1.2, rh: 0.6, ik: 0.6, st: 0.35, cr: 0.3, hyw: -0.3 }],
     [0.8, { sy: 0.5, ry: 1.0, rl: 0.7, rf: 0.6, rt: 0.5, rh: 0.5, ik: 0.3, st: 0.15, cr: 0.1 }], [1, {}]],
    [[0.3, { sy: -0.2, sx: 0.15, ry: 0, rl: 1.35, ro: 0.2, rf: 0.15, rt: 0.2, rh: 1.2, ik: 0.9, st: 0.35, cr: 0.3 }],
     [0.55, { sy: -0.9, sx: 0.12, hy: -0.3, sz: 0.12, ry: -1.8, rl: 1.15, ro: 0.4, rf: 0.3, rt: -1.2, rh: 0.6, ik: 0.6, st: 0.35, cr: 0.3, hyw: 0.3 }],
     [0.8, { sy: -0.45, ry: -0.9, rl: 0.7, ro: 0.2, rf: 0.6, rt: -0.5, rh: 0.5, ik: 0.3, st: 0.15, cr: 0.1 }], [1, {}]],
    [[0.3, { sy: 0.1, sx: 0.1, ry: -0.1, rl: 1.4, rf: 0.2, rt: -0.3, rh: 0.9, ik: 0.9, st: 0.3, cr: 0.15 }],
     [0.55, { sy: 0.8, sx: -0.15, hy: 0.25, ry: 1.4, rl: 2.3, rf: 0.5, rt: 0.8, rh: 0, ik: 0.6, st: 0.3, hx: -0.2 }],
     [0.8, { sy: 0.4, ry: 0.8, rl: 1.2, rf: 0.7, rt: 0.3, rh: 0.4, ik: 0.3, st: 0.12 }], [1, {}]],
  ],
  axeExec: [[0.18, { sx: -0.2, sy: -0.1, ry: 0, rl: 2.9, rf: 1.2, rh: -0.9, ik: 0.95, cr: 0.05, hx: -0.25 }],
    [0.4, { sx: 0.55, rl: 0.9, rf: 0.05, rh: 1.4, ik: 0.95, st: 0.5, cr: 0.55, hx: 0.3 }],
    [0.7, { sx: 0.5, rl: 0.6, rf: 0.1, rh: 1.4, ik: 0.8, st: 0.5, cr: 0.5, hx: 0.25 }], [1, {}]],
  // гвоздомёт: у плеча по прицелу, левая держит цевьё; отдача — ствол вверх, плечо назад; перезарядка — к поясу, левой за
  // магазином к бедру, вставить, хлопок, обратно к плечу
  nailAim: { sy: -0.15, ry: 0.05, rl: 1.5, rf: 0.15, rh: 0, ik: 0.85, hyw: 0.1 },
  nailKick: { rl: -0.45, rf: 0.35, rh: -0.5, sy: -0.14, sx: -0.12, hx: -0.1 },
  nailReload: [[0, { sy: -0.15, ry: 0.05, rl: 1.5, rf: 0.15, ik: 0.85 }], [0.18, { sy: 0.1, ry: 0.35, rl: 0.75, rf: 1.35, rh: 0.5, ik: 0, ll: -0.2, lo: 0.3, lf: 0.6 }],
    [0.36, { sy: 0.15, sx: 0.08, ry: 0.35, rl: 0.75, rf: 1.35, rh: 0.5, ik: 0, ll: -0.25, lo: 0.45, lf: 0.9, ly: -0.3, hx: 0.25 }],
    [0.55, { sy: 0.1, sx: 0.08, ry: 0.35, rl: 0.8, rf: 1.3, rh: 0.5, ik: 1, hx: 0.3 }],
    [0.66, { sy: 0.05, sx: 0.14, ry: 0.3, rl: 0.95, rf: 1.2, rh: 0.45, ik: 1, hx: 0.25 }],
    [0.85, { sy: -0.1, ry: 0.15, rl: 1.25, rf: 0.6, ik: 0.6 }], [1, { sy: -0.15, ry: 0.05, rl: 1.5, rf: 0.15, ik: 0.85 }]],
};
const PKEYS = ['sy', 'sx', 'sz', 'hy', 'ry', 'rl', 'ro', 'rf', 'rh', 'rhz', 'rt', 'ly', 'll', 'lo', 'lf', 'lh', 'st', 'cr', 'hx', 'hyw', 'ik'];
const ARMKEYS = ['ly', 'll', 'lo', 'lf', 'lh'];
// кубический сплайн по ключам [[t, {p}], …]; пропуск параметра — значение базы (READY)
function sampleKeys(keys, k, base, out){
  base = base || READY;
  let i = 0; while (i < keys.length - 2 && k > keys[i + 1][0]) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[Math.min(keys.length - 1, i + 1)], k3 = keys[Math.min(keys.length - 1, i + 2)];
  const t1 = k1[0], t2 = k2[0], u = t2 > t1 ? Math.max(0, Math.min(1, (k - t1) / (t2 - t1))) : 1, u2 = u * u, u3 = u2 * u;
  for (const p of PKEYS){
    const v = q => (q[1][p] !== undefined ? q[1][p] : base[p] || 0);
    const p0 = v(k0), p1 = v(k1), p2 = v(k2), p3 = v(k3), d = t2 - t1;
    const m1 = k0 === k1 ? 0 : (p2 - p0) / Math.max(1e-3, t2 - k0[0]) * d, m2 = k3 === k2 ? 0 : (p3 - p1) / Math.max(1e-3, k3[0] - t1) * d;
    out[p] = (2 * u3 - 3 * u2 + 1) * p1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2 + (u3 - u2) * m2;
  }
  return out;
}
// Детерминированный шум по сиду: h(s, k) ∈ [0, 1)
const hash01 = (s, k) => { let x = Math.imul((s | 0) ^ Math.imul(k | 0, 0x9e3779b1), 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
// Индивидуальность зомби по сиду (= id): темп и размах шага, походка, асимметрия рук, подёргивания, взгляд
function zombieTraits(s){
  const h = k => hash01(s, k);
  return { amp: 0.82 + 0.36 * h(1), drag: h(2) < 0.5 ? -1 : 1, dragK: 0.45 + 0.45 * h(3), armL: 0.75 + 0.5 * h(4), armR: 0.75 + 0.5 * h(5),
    fL: 0.85 + 0.35 * h(6), fR: 0.85 + 0.35 * h(7), oL: h(8) * 6.28, oR: h(9) * 6.28, arms: (h(10) * 4) | 0, sway: 0.7 + 0.6 * h(11),
    tw: 1.2 + 2.2 * h(12), twOff: h(13) * 9, look: 0.25 + 0.35 * h(14), lookF: 0.25 + 0.4 * h(15), tilt: (h(16) - 0.5) * 0.5, lean: (h(17) - 0.5) * 0.16 };
}
function makeRigAnim(root, instance, cache){
  const bones = {}; root.traverse((o) => { if (o.isBone) bones[o.name.replace(/^mixamorig[:_]?/i, '')] = o; });
  if (!bones.Hips || !bones.Spine) return null;
  const qC = new THREE.Quaternion(), qCi = new THREE.Quaternion(), qW = new THREE.Quaternion(), info = {};
  function measure(){
    root.updateMatrixWorld(true); root.getWorldQuaternion(qC); qCi.copy(qC).invert();
    for (const k in bones){ const b = bones[k]; b.getWorldQuaternion(qW); const rel = qCi.clone().multiply(qW); info[k] = { b, bind: b.quaternion.clone(), rel, reli: rel.clone().invert(), pos0: b.position.clone(), scl0: b.scale.clone() }; }
  }
  measure();
  const AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) }, qa = new THREE.Quaternion(), qd = new THREE.Quaternion();
  const turnQ = (k, q) => { const I = info[k]; if (!I) return; qd.copy(I.reli).multiply(q).multiply(I.rel); I.b.quaternion.multiply(qd); };
  const turn = (k, ax, ang) => { if (!ang || !info[k]) return; qa.setFromAxisAngle(AX[ax], ang); turnQ(k, qa); };
  // направление кости (от неё к ребёнку) в осях корня
  const inv = new THREE.Matrix4(), pa = new THREE.Vector3(), pb = new THREE.Vector3();
  const rootPos = (b, out) => { inv.copy(root.matrixWorld).invert(); return out.setFromMatrixPosition(b.matrixWorld).applyMatrix4(inv); };
  function dirOf(a, b){ if (!bones[a] || !bones[b]) return null; rootPos(bones[a], pa); rootPos(bones[b], pb); return pb.sub(pa).normalize(); }
  // --- база позы ---
  for (const [arm, fore, side] of [['LeftArm', 'LeftForeArm', 1], ['RightArm', 'RightForeArm', -1]]){
    const d = dirOf(arm, fore); if (!d) continue;
    const want = new THREE.Vector3(side * RIG.ARM_OUT, -1, 0.06).normalize();
    turnQ(arm, new THREE.Quaternion().setFromUnitVectors(d, want));
    root.updateMatrixWorld(true);
  }
  turn('LeftForeArm', 'x', -RIG.ELBOW); turn('RightForeArm', 'x', -RIG.ELBOW);
  measure();                                          // база становится новой привязкой
  // Подскок таза: смещение «вверх по корню» в осях родителя Hips; единица — высота таза над стопами
  const hipsUp = new THREE.Vector3(), hipsH = (() => { const hp = rootPos(bones.Hips, new THREE.Vector3()); let lo = hp.y; for (const k of ['LeftFoot', 'RightFoot', 'LeftToeBase']) if (bones[k]) lo = Math.min(lo, rootPos(bones[k], pa).y); return Math.max(1e-4, hp.y - lo); })();
  { const par = bones.Hips.parent; par.updateMatrixWorld(true); const m = new THREE.Matrix4().copy(par.matrixWorld).invert().multiply(root.matrixWorld); const o0 = new THREE.Vector3().applyMatrix4(m); hipsUp.set(0, hipsH, 0).applyMatrix4(m).sub(o0); }
  const env = k => Math.sin(Math.PI * Math.max(0, Math.min(1, k)));
  const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const seed = () => (instance.userData.seed >>> 0);
  let carrying = false, hunch = 0;
  function reset(){ for (const key in info) info[key].b.quaternion.copy(info[key].bind); info.Hips.b.position.copy(info.Hips.pos0); }
  function hips(up){ if (up) info.Hips.b.position.addScaledVector(hipsUp, up); }

  // ---------- герой ----------
  const lerpG = (a, b, k) => { const o = {}; for (const p in a) o[p] = a[p] + (b[p] - a[p]) * k; return o; };
  const arm = { x: {}, v: {} };                       // пружина свободной руки: положение и скорость по параметру
  for (const p of ARMKEYS){ arm.x[p] = 0; arm.v[p] = 0; }
  let lastT = null, actKey = null, fadeAt = -9, swingFrom = 0, preK = 0;
  const prev = {}, outP = {}, tgt = {};
  for (const p of PKEYS){ prev[p] = outP[p] = READY[p] || 0; }
  function spring(p, target, dt, w){
    const z = RIG.ARM_Z; let x = arm.x[p], v = arm.v[p];
    for (let s = dt; s > 1e-6; s -= 1 / 120){ const h = Math.min(s, 1 / 120); v += (w * w * (target - x) - 2 * z * w * v) * h; x += v * h; }
    arm.x[p] = x; arm.v[p] = v; return x;
  }
  // двуручный хват: левая кисть тянется к точке на рукояти выше правой (ИК двух звеньев, полюс локтя — вниз-наружу)
  const vS = new THREE.Vector3(), vE = new THREE.Vector3(), vH = new THREE.Vector3(), vT = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), vN = new THREE.Vector3(), qP = new THREE.Quaternion(), qQ = new THREE.Quaternion(), qR = new THREE.Quaternion();
  function rotateWorld(b, q){ b.parent.getWorldQuaternion(qP); b.getWorldQuaternion(qQ); qR.copy(q).multiply(qQ); b.quaternion.copy(qP.invert().multiply(qR)); b.updateMatrixWorld(true); }
  let gripObj = null;
  function ikLeft(w, along, onHand){
    const A = bones.LeftArm, F = bones.LeftForeArm, Hd = bones.LeftHand, RH = bones.RightHand; if (!A || !F || !Hd || !RH || w <= 0.01) return;
    const qa0 = A.quaternion.clone(), qf0 = F.quaternion.clone();
    instance.updateMatrixWorld(true);
    A.getWorldPosition(vS); F.getWorldPosition(vE); Hd.getWorldPosition(vH);
    if (gripObj && !onHand){ gripObj.updateMatrixWorld(true); vT.set(0, along || 0.16, 0); gripObj.localToWorld(vT); }      // на рукояти в хвате правой
    else { RH.getWorldPosition(vT); const e = RH.matrixWorld.elements; v1.set(e[4], e[5], e[6]).normalize(); vT.addScaledVector(v1, (along || 0.16) * instance.getWorldScale(v2).x); }
    const a = vS.distanceTo(vE), b = vE.distanceTo(vH), c = clamp(vS.distanceTo(vT), Math.abs(a - b) + 1e-3, a + b - 1e-3);
    v1.copy(vS).sub(vE); v2.copy(vH).sub(vE); const th0 = v1.angleTo(v2), th1 = Math.acos(clamp((a * a + b * b - c * c) / (2 * a * b), -1, 1));
    vN.crossVectors(v1, v2); if (vN.lengthSq() < 1e-10) vN.set(1, 0, 0); vN.normalize();
    rotateWorld(F, qR.setFromAxisAngle(vN, th1 - th0));
    Hd.getWorldPosition(vH); v1.copy(vH).sub(vS).normalize(); v2.copy(vT).sub(vS).normalize();
    rotateWorld(A, new THREE.Quaternion().setFromUnitVectors(v1, v2));
    if (w < 0.999){ const qa1 = A.quaternion.clone(), qf1 = F.quaternion.clone(); A.quaternion.copy(qa0).slerp(qa1, w); F.quaternion.copy(qf0).slerp(qf1, w); }
  }
  function applyUpper(P){
    const sy = P.sy || 0;
    turn('Hips', 'y', P.hy || 0); turn('Spine', 'y', sy * 0.5 - (P.hy || 0) * 0.5); turn('Spine1', 'y', sy * 0.3); turn('Spine2', 'y', sy * 0.2);
    turn('Spine', 'x', (P.sx || 0) * 0.6); turn('Spine1', 'x', (P.sx || 0) * 0.4); turn('Spine', 'z', P.sz || 0);
    turn('Head', 'y', (P.hyw || 0) - sy * 0.35); turn('Head', 'x', P.hx || 0);
    turn('RightArm', 'y', P.ry || 0); turn('RightArm', 'x', -(P.rl || 0)); turn('RightArm', 'z', -(P.ro || 0));
    turn('RightForeArm', 'x', -(P.rf || 0)); turn('RightHand', 'y', P.rt || 0); turn('RightHand', 'x', P.rh || 0); turn('RightHand', 'z', P.rhz || 0);
  }
  function applyLeftArm(P){
    turn('LeftArm', 'y', P.ly || 0); turn('LeftArm', 'x', -(P.ll || 0)); turn('LeftArm', 'z', P.lo || 0);
    turn('LeftForeArm', 'x', -(P.lf || 0)); turn('LeftHand', 'x', P.lh || 0);
  }
  function legsHero(ph, G, amp, run, st, cr){
    const sn = Math.sin(ph), cs = Math.cos(ph), csl = Math.cos(ph - 0.35);
    const s = G.stride * amp;
    turn('LeftUpLeg', 'x', -s * sn - st * 0.55 - cr * 0.5); turn('RightUpLeg', 'x', s * sn + st * 0.35 - cr * 0.5);
    turn('LeftLeg', 'x', (G.knee * Math.max(0, csl) + G.kneeSt * Math.max(0, -cs)) * amp + cr * 0.95 + st * 0.15);
    turn('RightLeg', 'x', (G.knee * Math.max(0, -csl) + G.kneeSt * Math.max(0, cs)) * amp + cr * 0.95 + st * 0.35);
    turn('LeftFoot', 'x', -G.foot * amp * Math.max(0, -cs) - cr * 0.45); turn('RightFoot', 'x', -G.foot * amp * Math.max(0, cs) - cr * 0.45);
    turn('Hips', 'y', G.hipYaw * amp * sn); turn('Hips', 'z', G.hipRoll * amp * cs);
    turn('Spine', 'z', -(G.sway || 0) * amp * cs);                                 // перенос веса с ноги на ногу: плечи качаются
    // подскок: шаг — выше всего на скрещении ног, бег — в полёте (ниже всего под весом)
    const cross = Math.abs(cs) - 0.64;
    hips(G.bounce * amp * (cross * (1 - run) - cross * run) - cr * 0.16 - st * 0.03);
  }
  // o: { ph — фаза шага, amp — 0..1 от скорости, t — визуальное время; swing 0..1 | null, swingVar, heavy, exec, weapon,
  //      windup 0..1 | null, windVar, aim 0..1, recoil 0..1, reload 0..1 | null, hurt — с после попадания, calm — reduced motion }
  function hero(o){
    reset();
    const t = o.t || 0, dt = lastT === null ? 1 / 60 : clamp(t - lastT, 0, 0.1); lastT = t;
    const amp0 = clamp(o.amp || 0, 0, 1), run = ease((amp0 - RIG.RUN_FROM) / (RIG.RUN_TO - RIG.RUN_FROM)), ph = o.ph || 0;
    const amp = amp0 < 0.02 ? amp0 / 0.02 * RIG.WALK_MIN * 0.02 : RIG.WALK_MIN + (1 - RIG.WALK_MIN) * amp0;   // идёт — значит шагает: размах не падает до нуля, медленнее — реже
    const G = lerpG(RIG.WALK, RIG.RUN, run), sn = Math.sin(ph);
    // --- действие оружия: ключевые позы ---
    let key = null, P = tgt;
    for (const p of PKEYS) P[p] = READY[p] || 0;
    const w = o.weapon || 'bat';
    if (o.pose){ for (const p of PKEYS) P[p] = o.pose[p] !== undefined ? o.pose[p] : READY[p] || 0; key = 'd'; }   // стенд: поза параметрами
    else if (o.swing != null){
      let k = clamp(o.swing, 0, 1);
      if (w === 'axe'){ const v = (o.swingVar || 0) % 3, keys = [[0, SWINGS.axeWind[v]]].concat(o.exec ? SWINGS.axeExec : SWINGS.axe[v]); sampleKeys(keys, k, READY, P); key = 'a' + o.swingId; }
      else {
        const keys = o.heavy ? SWINGS.batHeavy : SWINGS.bat[(o.swingVar || 0) % 4]; key = 's' + o.swingId;
        // удар после предзамаха продолжается от заброса (не возвращается к готовности)
        if (key !== actKey) swingFrom = actKey === 'p' && preK > 0.5 ? keys[1][0] * Math.min(1, preK) : 0;
        k = swingFrom + (1 - swingFrom) * k; sampleKeys(keys, k, READY, P);
      }
    } else if (o.pre > 0 && w !== 'axe' && w !== 'nailer'){
      // предзамах: кулдаун почти прошёл, цель в досягаемости — заброс следующего варианта (render.js: RCFG.PRE_S)
      const keys = o.preHeavy ? SWINGS.batHeavy : SWINGS.bat[(o.preVar || 0) % 4]; sampleKeys(keys, keys[1][0] * clamp(o.pre, 0, 1), READY, P); key = 'p'; preK = o.pre;
    } else if (o.windup != null && w === 'axe'){
      const W0 = SWINGS.axeWind[(o.windVar || 0) % 3], k = ease(o.windup); for (const p of PKEYS) P[p] = (READY[p] || 0) + ((W0[p] || 0) - (READY[p] || 0)) * k; key = 'w';
    } else if (w === 'nailer' && o.reload != null){ sampleKeys(SWINGS.nailReload, clamp(o.reload, 0, 1), SWINGS.nailAim, P); key = 'r'; }
    else if (w === 'nailer' && o.aim > 0){
      const a = Math.min(1, o.aim * 2), rc = o.recoil || 0, A = SWINGS.nailAim, K = SWINGS.nailKick;
      for (const p of PKEYS) P[p] = (READY[p] || 0) + ((A[p] || 0) - (READY[p] || 0)) * a + (K[p] || 0) * rc;
      key = 'n';
    }
    const acting = key !== null;
    if (key !== actKey){ for (const p of PKEYS) prev[p] = outP[p] !== undefined ? outP[p] : P[p]; fadeAt = t; actKey = key; }
    const fk = ease((t - fadeAt) / (key && (key[0] === 's' || key[0] === 'a' || key === 'p') ? RIG.FADE_SWING_S : RIG.FADE_S));
    for (const p of PKEYS){ const v = prev[p] + (P[p] - prev[p]) * fk; outP[p] = v === v ? v : P[p]; }   // NaN не пропускаем
    const O = outP;
    // --- корпус и ноги: локомоция + шаг/присед удара (на бегу удар идёт «с ходу», шаг меньше) ---
    const hurt = o.hurt != null && o.hurt >= 0 && o.hurt < RIG.HURT_S ? env(o.hurt / RIG.HURT_S) : 0;
    const still = 1 - amp, br = Math.sin(t * 2.4), wsh = Math.sin(t * 0.75);            // покой: дыхание и медленный перенос веса
    turn('Spine', 'x', G.lean * amp - 0.16 * hurt); turn('Spine1', 'x', 0.03 * br * still);
    if (!o.calm && still > 0.01){ turn('Hips', 'z', 0.045 * wsh * still); turn('Spine', 'z', -0.05 * wsh * still); hips(-0.012 * Math.abs(wsh) * still); }
    turn('Spine1', 'y', -G.counter * amp * sn * (acting ? 0.3 : 1)); turn('Head', 'y', G.counter * amp * sn * 0.6 + 0.08 * Math.sin(t * 0.9) * (1 - amp));
    turn('Head', 'x', -G.head * amp - 0.22 * hurt);
    if (!o.calm) turn('Spine', 'y', 0.12 * hurt);
    const stepK = 1 - amp * 0.75;
    legsHero(ph, G, amp, run, (O.st || 0) * stepK, (O.cr || 0) * (1 - amp * 0.5));
    applyUpper(O);
    // правая рука с оружием на ходу: без действия — лёгкий мах в такт, локоть согнут
    if (!acting){ turn('RightArm', 'x', -G.arm * 0.35 * amp * sn); turn('RightForeArm', 'x', -0.25 * run); }
    // --- свободная левая: противоход с согнутым локтем, баланс и довод при ударе, реакция на попадание; пружина ---
    const armW = acting ? Math.min(1, fk * 1.2) : 0, snL = Math.sin(ph - RIG.HAND_LAG);
    // мах по дуге (см. RIG.ARM_OUT): fw 0..1 — рука впереди, bk 0..1 — сзади; на шаге дуга мельче (amp и run)
    const sw2 = -sn, fw = Math.max(0, sw2), bk = Math.max(0, -sw2), ak = amp * (0.55 + 0.45 * run), brake = clamp(o.brake || 0, -0.2, 0.2);
    const loco = { ly: -RIG.ARM_IN * fw * ak + 0.06 * amp, ll: G.arm * amp * sw2 * (sw2 > 0 ? 1 : 0.8) + RIG.ARM_BRAKE * Math.max(0, -brake) * 4 + 0.05 * br * still,
      lo: 0.08 + 0.1 * run + RIG.ARM_OUT * bk * ak + 0.04 * still * (1 + wsh),
      lf: (RIG.ARM_ELB[0] + (RIG.ARM_ELB[1] - RIG.ARM_ELB[0]) * (0.5 + 0.5 * sw2)) * (0.3 + 0.7 * ak) + 0.2 * (1 - ak) + 0.06 * br * still, lh: 0.25 * amp * snL };
    if (carrying){ loco.ll = 0.65; loco.lf = 0.95; loco.ly = 0; loco.lo = 0.05; }
    for (const p of ARMKEYS){
      let v = loco[p] + ((O[p] || 0) - loco[p]) * armW;
      if (p === 'll') v += 0.65 * hurt; if (p === 'lo') v += 0.45 * hurt; if (p === 'lf') v += 0.9 * hurt;
      const sv = spring(p, v, dt, p === 'lf' || p === 'lh' ? RIG.HAND_W : RIG.ARM_W);
      tgt[p] = o.calm ? v : sv;
    }
    applyLeftArm(tgt);
    // подъём рук при попадании (правая чуть), голова назад — выше
    if (hurt) turn('RightArm', 'x', -0.2 * hurt);
    const ik = clamp(O.ik || 0, 0, 1);
    if (ik > 0.01 && !carrying) ikLeft(ik, w === 'nailer' ? 0.3 : w === 'axe' ? 0.2 : 0.1, w === 'nailer');
  }

  // ---------- зомби ----------
  let zs = -1, Z = null;
  // походки утрированы под экран телефона (герой ≈ 1/10 кадра): движение должно читаться с 40 px. k — вес позы (смешение шаг/бег).
  function legsZ(ph, amp, lift, k){
    const sn = Math.sin(ph), cs = Math.cos(ph);
    turn('LeftUpLeg', 'x', -0.62 * amp * sn * k); turn('RightUpLeg', 'x', 0.62 * amp * sn * k);
    turn('LeftLeg', 'x', 1.0 * lift * amp * Math.max(0, cs) * k); turn('RightLeg', 'x', 1.0 * lift * amp * Math.max(0, -cs) * k);
    turn('LeftFoot', 'x', -0.3 * amp * Math.max(0, -cs) * k); turn('RightFoot', 'x', -0.3 * amp * Math.max(0, cs) * k);
    turn('Hips', 'y', 0.1 * amp * sn * k);
  }
  // руки зомби: у каждой своя частота, фаза и размах — не зеркально и не в такт
  function armsZ(ph, base, swingA, k, out){
    const L = Math.sin(ph * Z.fL + Z.oL), R_ = Math.sin(ph * Z.fR + Z.oR);
    const st = Z.arms;                                 // 0 — обе вперёд, 1 — левая висит, 2 — правая висит, 3 — обе болтаются
    const fl = st === 1 || st === 3 ? 0.25 : 1, fr = st === 2 || st === 3 ? 0.25 : 1;
    turn('LeftArm', 'x', (-base * fl + swingA * Z.armL * L) * k); turn('RightArm', 'x', (-base * fr - swingA * Z.armR * R_) * k);
    turn('LeftArm', 'z', (out + 0.08 * Z.armL) * k); turn('RightArm', 'z', -(out + 0.08 * Z.armR) * k);
    turn('LeftForeArm', 'x', (-0.25 - 0.3 * Math.max(0, L) * Z.armL) * k); turn('RightForeArm', 'x', (-0.4 - 0.25 * Math.max(0, -R_)) * k);
    turn('LeftHand', 'x', 0.25 * Math.sin(ph * Z.fL + Z.oL - 0.8) * k); turn('RightHand', 'x', 0.25 * Math.sin(ph * Z.fR + Z.oR - 0.8) * k);
  }
  function walkerWalk(ph, amp, k){                    // ходок: раскачивается, волочит ногу, руки вперёд вразнобой
    const sway = Math.sin(ph), dL = Z.drag < 0 ? Z.dragK : 1, dR = Z.drag > 0 ? Z.dragK : 1;
    turn('Hips', 'z', 0.16 * sway * amp * Z.sway * k); turn('Spine', 'z', -0.28 * sway * amp * Z.sway * k); turn('Spine', 'x', (0.28 + Z.lean) * k);
    turn('Spine1', 'y', 0.2 * Math.sin(ph + 0.6) * amp * k);
    turn('LeftUpLeg', 'x', -0.75 * amp * dL * Math.sin(ph) * k); turn('RightUpLeg', 'x', 0.75 * amp * dR * Math.sin(ph) * k);
    turn('LeftLeg', 'x', 0.85 * amp * dL * Math.max(0, Math.cos(ph)) * k); turn('RightLeg', 'x', 0.85 * amp * dR * Math.max(0, -Math.cos(ph)) * k);
    turn(Z.drag > 0 ? 'RightFoot' : 'LeftFoot', 'x', 0.35 * amp * k);            // волочащаяся стопа носком вниз
    armsZ(ph, 1.1, 0.4, k, 0.05);
    turn('Head', 'z', (0.25 * Z.tilt + 0.46 * Math.sin(ph * 2 + Z.oL)) * k); turn('Head', 'x', (0.12 + 0.22 * Math.sin(ph * 2 + Z.oR)) * k);   // голова болтается
  }
  function lurchRun(ph, amp, k, lean){               // бег зомби (бегун; ходок и прочие на ускорении от крика): наклон, колени, руки тянутся
    turn('Spine', 'x', lean * k); turn('Head', 'x', -0.35 * k); turn('Spine1', 'y', 0.25 * Math.sin(ph) * amp * k);
    legsZ(ph, amp * 1.35, 1.4, k);
    armsZ(ph, 0.55, 0.9, k, 0.12);
    turn('Head', 'z', 0.15 * Math.sin(ph * 2 + Z.oL) * k);
  }
  function heavyWalk(ph, amp, k, roll){              // грузчик и боссы: тяжёлый перевал с плеча на плечо
    turn('Hips', 'z', -roll * 0.6 * Math.sin(ph) * amp * k); turn('Spine', 'z', roll * Math.sin(ph) * amp * k); turn('Spine', 'x', (0.2 + Z.lean) * k);
    turn('Spine1', 'y', 0.18 * Math.sin(ph) * amp * k);
    legsZ(ph, amp * 0.75, 0.7, k);
    armsZ(ph, 0.5, 0.35, k, 0.2);
    turn('Head', 'x', (0.1 + 0.1 * Math.sin(ph * 2)) * k);
  }
  // o: { kind, ph, amp (доля своей скорости), run 0..1 (ускорение — бег), idle, t, calm, cast…, lunge, recoil, heavy }
  function zombie(o){
    reset(); const s = seed(); if (s !== zs){ zs = s; Z = zombieTraits(s); }
    const amp0 = o.amp == null ? 1 : o.amp, amp = clamp(amp0, 0, 1.4) * Z.amp, ph = o.ph || 0, kind = o.kind || 'walker', t = o.t || 0, calm = !!o.calm;
    if (o.idle){                                      // спящий: сгорблен, голова вниз, колени подогнуты, руки висят
      turn('Spine', 'x', 0.55); turn('Spine1', 'x', 0.25); turn('Head', 'x', 0.45); turn('Head', 'z', 0.15 * Math.sin(s * 2.4));
      turn('LeftUpLeg', 'x', -0.25); turn('RightUpLeg', 'x', -0.25); turn('LeftLeg', 'x', 0.45); turn('RightLeg', 'x', 0.45);
      turn('Spine1', 'z', 0.06 * Math.sin(t * 0.9 + s)); turn('LeftArm', 'x', 0.05 * Math.sin(t * 0.7 + s)); turn('RightArm', 'z', -0.05 * Math.sin(t * 0.6 + s * 1.3));
      return;
    }
    const run = clamp(o.run || 0, 0, 1), wk = 1 - run;
    if (hunch){ turn('Spine1', 'x', hunch); turn('Head', 'x', -hunch * 0.7); }
    if (kind === 'runner'){                           // бегун: бежит с наклоном; медленно (затёрт в толпе) — трусцой
      const jog = clamp(amp0 * 1.4, 0.35, 1);
      lurchRun(ph, amp, 1, 0.42 + 0.12 * run + Z.lean); turn('Spine', 'x', -0.12 * (1 - jog));
    } else if (kind === 'loader'){
      heavyWalk(ph, amp, wk, 0.32); if (run) { heavyWalk(ph, amp * 1.2, run * 0.6, 0.4); lurchRun(ph, amp * 0.7, run * 0.5, 0.3); }
      turn('LeftArm', 'z', 0.15); turn('RightArm', 'z', -0.15);
    } else if (kind === 'screamer'){                  // крикун: дёрганый, прямой, голова мотается; держит дистанцию
      turn('Spine', 'x', (0.12 + Z.lean) * wk); legsZ(ph, amp * 0.9, 1.1, wk); armsZ(ph, 0.2, 0.55, wk, 0.25);
      turn('Head', 'z', 0.3 * Math.sin(ph * 3 + Z.oL) * wk); turn('Head', 'x', (-0.15 + 0.1 * Math.sin(ph * 2)) * wk);
      if (run) lurchRun(ph, amp, run, 0.38);
    } else if (kind === 'bloater'){                   // пухляк: переваливается с боку на бок, короткий шаг, руки в стороны
      const k = 1 + run * 0.4;
      turn('Hips', 'z', -0.28 * Math.sin(ph) * amp * k); turn('Spine', 'z', 0.22 * Math.sin(ph) * amp * k); turn('Spine', 'x', -0.08 + 0.1 * run);
      legsZ(ph, amp * 0.5 * k, 0.5, 1);
      armsZ(ph, 0.3, 0.25 * k, 1, 0.55);
      turn('Head', 'z', 0.12 * Math.sin(ph * 2 + Z.oL));
    } else if (kind === 'foreman' || kind === 'driver'){   // боссы: тяжёлый шаг вразвалку, плечи вперёд
      heavyWalk(ph, amp, 1, 0.22 + 0.06 * run); turn('Spine', 'x', 0.02 + 0.2 * run); turn('LeftArm', 'z', 0.1); turn('RightArm', 'z', -0.1);
      turn('Head', 'x', -0.2);
    } else {                                          // ходок: шаркает; на ускорении от крика — переходит в бег
      if (wk > 0.01) walkerWalk(ph, amp, wk);
      if (run > 0.01) lurchRun(ph, amp, run, 0.5);
    }
    // взгляд и подёргивания: у каждого свой ритм (толпа не в ногу)
    if (kind !== 'foreman' && kind !== 'driver'){
      const lk = calm ? 0.4 : 1;
      turn('Head', 'y', Z.look * Math.sin(t * Z.lookF + Z.oL) * lk);
      if (!calm){
        const slot = Math.floor((t + Z.twOff) / Z.tw), u = ((t + Z.twOff) / Z.tw) - slot, h = hash01(s, slot + 101);
        if (h < 0.55 && u < 0.14){
          const e = Math.sin(u / 0.14 * Math.PI) * (0.5 + h), which = (h * 7) | 0;
          if (which % 3 === 0){ turn('Head', 'z', 0.55 * e * (h < 0.27 ? -1 : 1)); turn('Head', 'x', -0.2 * e); }
          else if (which % 3 === 1){ turn('Spine1', 'z', 0.22 * e * (h < 0.27 ? -1 : 1)); turn('LeftArm', 'z', 0.35 * e); }
          else { turn('RightArm', 'x', -0.5 * e); turn('Spine1', 'y', 0.25 * e); turn('Head', 'y', 0.35 * e); }
        }
      }
    }
    // замах особого приёма (z.cast ядра): k 0..1 до удара; castHit — удар идёт
    if (o.cast != null){
      const k = ease(o.cast), ck = o.castKind, tr = Math.sin(t * 40) * 0.06 * k;
      if (ck === 'scream'){                           // крик: запрокинул голову, руки в стороны
        turn('Spine', 'x', -0.35 * k); turn('Head', 'x', -0.7 * k); turn('LeftArm', 'z', 1.0 * k); turn('RightArm', 'z', -1.0 * k); turn('Spine1', 'z', tr);
      } else if (ck === 'burst'){                     // запал пухляка: трясётся, руки к животу
        turn('Spine', 'z', tr * 2); turn('Spine1', 'x', 0.2 * k); turn('LeftArm', 'x', -0.6 * k); turn('RightArm', 'x', -0.6 * k); turn('Head', 'x', -0.3 * k);
      } else if (ck === 'charge'){                    // рывок: пригнулся, руки назад; в рывке — корпус вперёд
        const h = o.castHit ? 1 : k; turn('Spine', 'x', 0.55 * h); turn('Head', 'x', -0.4 * h); turn('LeftArm', 'x', 0.6 * h); turn('RightArm', 'x', 0.6 * h);
        turn('LeftUpLeg', 'x', -0.35 * h); turn('RightUpLeg', 'x', -0.35 * h); turn('LeftLeg', 'x', 0.6 * h); turn('RightLeg', 'x', 0.6 * h);
      } else if (ck === 'log'){                       // бросок бревна: обе руки над головой, корпус назад; удар — вперёд
        const h = o.castHit ? -0.5 : k; turn('Spine', 'x', -0.35 * h); turn('LeftArm', 'x', -2.6 * Math.max(0, h)); turn('RightArm', 'x', -2.6 * Math.max(0, h)); turn('Spine', 'x', o.castHit ? 0.5 : 0);
      } else if (ck === 'punch' || ck === 'rails'){   // компостер / разряд: правая рука высоко, левая в упор; удар — сверху вниз
        if (o.castHit){ turn('Spine', 'x', 0.55); turn('RightArm', 'x', -0.4); turn('RightForeArm', 'x', -0.2); }
        else { turn('Spine', 'x', -0.2 * k); turn('RightArm', 'x', -2.5 * k); turn('RightArm', 'z', -0.3 * k); turn('LeftArm', 'x', -0.8 * k); turn('Spine1', 'z', tr); }
      } else { turn('Spine', 'x', -0.3 * k); turn('Head', 'x', -0.5 * k); }   // свисток и прочее: выпрямился
    }
    if (o.lunge != null){                             // выпад: корпус и руки вперёд, руки не в такт
      const e = env(o.lunge), e2 = env(o.lunge * 1.15 - 0.1); turn('Spine', 'x', 0.45 * e); turn('LeftArm', 'x', -0.6 * e); turn('RightArm', 'x', -0.6 * e2); turn('Head', 'x', -0.2 * e);
    }
    if (o.recoil != null){                            // отдача от удара: откидывает назад, сильный — сгибает; руки болтаются вразнобой
      const e = env(o.recoil), e2 = env(o.recoil * 1.2 - 0.1), hv = o.heavy;
      turn('Spine', 'x', (hv ? 0.75 : -0.4) * e); turn('Spine1', 'x', (hv ? 0.35 : -0.2) * e); turn('Head', 'x', (hv ? 0.4 : -0.35) * e);
      turn('LeftArm', 'x', 0.45 * e); turn('RightArm', 'x', 0.35 * e2); turn('LeftArm', 'z', 0.3 * e2); turn('RightArm', 'z', -0.2 * e);
    }
  }

  // ---------- облик (пропорции через кости) и аксессуары ----------
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), mA = new THREE.Matrix4();
  // смещение кости на d (оси корня) — в осях её родителя
  function shiftRoot(k, dx, dy, dz){ const I = info[k]; if (!I) return; const par = I.b.parent; par.updateMatrixWorld(true); mA.copy(par.matrixWorld).invert().multiply(root.matrixWorld); vA.set(0, 0, 0).applyMatrix4(mA); vB.set(dx, dy, dz).applyMatrix4(mA).sub(vA); I.b.position.add(vB); }
  // L: { head — масштаб головы, sh — плечи шире (доля ширины плеч), belly — живот (доля), hunch — сутулость, рад, arm — длина рук }
  function look(L){
    for (const k in info){ info[k].b.position.copy(info[k].pos0); info[k].b.scale.copy(info[k].scl0); }
    L = L || {}; hunch = L.hunch || 0; root.updateMatrixWorld(true);
    if (L.head && info.Head) info.Head.b.scale.copy(info.Head.scl0).multiplyScalar(L.head);
    if (L.sh && bones.LeftShoulder && bones.RightShoulder){
      const w = Math.abs(rootPos(bones.LeftShoulder, vA).x - rootPos(bones.RightShoulder, vB).x) * L.sh / 2;
      shiftRoot('LeftShoulder', w, 0, 0); shiftRoot('RightShoulder', -w, 0, 0);
    }
    if (L.belly && info.Spine && info.Spine1){       // живот: Spine толще по горизонтали, Spine1 возвращает масштаб выше
      const b = 1 + L.belly; info.Spine.b.scale.set(info.Spine.scl0.x * b, info.Spine.scl0.y, info.Spine.scl0.z * b);
      info.Spine1.b.scale.set(info.Spine1.scl0.x / b, info.Spine1.scl0.y, info.Spine1.scl0.z / b);
    }
    if (L.arm && info.LeftForeArm && info.RightForeArm){ for (const k of ['LeftForeArm', 'RightForeArm']) info[k].b.position.copy(info[k].pos0).multiplyScalar(L.arm); }
    reset(); root.updateMatrixWorld(true);
  }
  // коробка вершин, привязанных к кости или к группе костей (суммарный вес ≥ 0,5), в осях корня, на позе базы; y0..y1 —
  // срез по высоте (например, макушка: вершины головы выше top − 0,08). Кэш на модель.
  function boneBox(ks, y0, y1){
    ks = [].concat(ks); const key = ks.join('+') + (y0 !== undefined ? ':' + y0.toFixed(3) + ':' + (y1 === undefined ? '' : y1.toFixed(3)) : '');
    if (cache && cache[key] !== undefined) return cache[key];
    let box = null;
    root.updateMatrixWorld(true); inv.copy(root.matrixWorld).invert();
    root.traverse(m => {
      if (!m.isSkinnedMesh) return; const ix = ks.map(k => m.skeleton.bones.indexOf(bones[k])).filter(i => i >= 0); if (!ix.length) return;
      const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight, n = m.geometry.attributes.position.count;
      for (let i = 0; i < n; i++){ let wsum = 0; for (let c = 0; c < 4; c++) if (ix.includes(si.getComponent(i, c))) wsum += sw.getComponent(i, c); if (wsum < 0.5) continue;
        m.getVertexPosition(i, vA).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
        if (y0 !== undefined && (vA.y < y0 || (y1 !== undefined && vA.y > y1))) continue;
        (box || (box = new THREE.Box3().makeEmpty())).expandByPoint(vA); }
    });
    if (cache) cache[key] = box; return box;
  }
  // повесить объект на кость: mtx — его положение в осях корня (на позе базы)
  function attach(k, obj, mtx){
    const b = bones[k]; if (!b) return false;
    root.updateMatrixWorld(true);
    mA.copy(b.matrixWorld).invert().multiply(root.matrixWorld).multiply(mtx);
    mA.decompose(obj.position, obj.quaternion, obj.scale); b.add(obj); return true;
  }
  // Скелетная поза для парной сцены или слой поверх текущего шага. Величины в осях корня.
  function pose(p, layer = false){
    if (!layer) reset();
    applyUpper(p); applyLeftArm(p);
    const crouch = p.cr || 0, stride = p.st || 0;
    for (const [prefix, sign, key] of [['Left', 1, 'l'], ['Right', -1, 'r']]){
      turn(prefix + 'UpLeg', 'x', -0.62 * crouch - stride * sign + (p[key+'th'] || 0));
      turn(prefix + 'UpLeg', 'z', sign * (p[key+'out'] || 0));
      turn(prefix + 'Leg', 'x', crouch * 1.12 + (p[key+'k'] || 0));
      turn(prefix + 'Foot', 'x', -crouch * 0.53 + (p[key+'ft'] || 0));
    }
    turn('Hips', 'z', p.hipZ || 0); turn('Head', 'z', p.hz || 0);
    hips(-crouch * .155 - Math.abs(stride) * .035 + (p.dy || 0));
  }
  return {
    hero, zombie, pose, look, boneBox, attach, bonePos: (k) => bones[k] ? rootPos(bones[k], new THREE.Vector3()) : null,
    carry(on){ carrying = Boolean(on); },
    setGrip(g){ gripObj = g || null; },
    // прежний набор (стенд qa/chars-test.html и оболочки до 3B)
    idle(t){ hero({ t, amp: 0 }); },
    walk(t, speed = 1){ hero({ t, ph: t * 6 * speed, amp: Math.min(1, Math.abs(speed)) }); },
    shamble(t, speed = 1){ zombie({ t, ph: t * speed * (4 + 0.6 * Math.sin(seed() * 2.4)) + seed() % 13, amp: 1 }); },
    swing(k){ hero({ amp: 0, swing: k, swingId: 0, t: lastT === null ? 0 : lastT + 1 / 60 }); },
    flinch(k){ zombie({ amp: 0, recoil: k }); },
    // замер для приёмки: угол кости от базы, рад
    angle(k){ const I = info[k]; if (!I) return 0; return 2 * Math.acos(Math.min(1, Math.abs(I.b.quaternion.dot(I.bind)))); },
  };
}

// Measure the rest pose once, before applying manifest yaw and scale. For a
// SkinnedMesh, getVertexPosition includes bind matrices and bone transforms.
function restBounds(model){
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3(), vertex = new THREE.Vector3();
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    const geometry = mesh.geometry, index = geometry.index;
    const count = geometry.attributes.position.count;
    // Unused vertices in an indexed GLB must not change its rendered height.
    const used = index ? new Uint8Array(count) : null;
    if (index) for (const i of index.array) used[i] = 1;
    for (let i = 0; i < count; i++){
      if (used && !used[i]) continue;
      mesh.getVertexPosition(i, vertex).applyMatrix4(mesh.matrixWorld);
      bounds.expandByPoint(vertex);
    }
  });
  return bounds;
}

let models = new Map(), serial = 0;
const controllers = new WeakMap();
async function loadAll(url, onProgress, include=null){
  const manifestURL = new URL(url, document.baseURI);
  const response = await fetch(manifestURL);
  if (response.status === 404){ models = new Map(); return; }
  if (!response.ok) throw new Error('Manifest ' + response.status + ': ' + manifestURL);
  const entries = Object.entries(await response.json()).filter(([id])=>!include||include.has(id)), loaded = new Map();
  let done = 0;
  await Promise.all(entries.map(async ([id, entry]) => {
    try {
      const model = await loadGLB(new URL(entry.file, manifestURL));
      const bounds = restBounds(model);
      const height = bounds.max.y - bounds.min.y;
      if (!(entry.height > 0 && height > 0)) throw new Error('Invalid height: ' + id);
      model.position.set(-(bounds.min.x + bounds.max.x)/2, -bounds.min.y, -(bounds.min.z + bounds.max.z)/2);
      const pivot = new THREE.Group();
      pivot.scale.setScalar(entry.height / height);
      pivot.rotation.y = entry.yaw || 0;
      pivot.add(model);
      loaded.set(id, {pivot, rig: entry.rig});
    } catch (error){ console.warn('Assets:', id, error.message); }
    onProgress?.(++done, entries.length, id);
  }));
  models = loaded;
}
function spawn(id){
  const entry = models.get(id);
  if (!entry) return null;
  const obj = new THREE.Group(), pivot = cloneModel(entry.pivot);
  obj.add(pivot);
  obj.userData.seed = ++serial;
  if (entry.rig) {
    // Animate in the original model's axes, before manifest yaw.
    const raw = pivot.children[0];
    controllers.set(obj, makeRigAnim(raw, obj, entry.boxes || (entry.boxes = {})));
  }
  obj.updateMatrixWorld(true);
  return obj;
}
return {loadAll, has: id => models.has(id), spawn, rig: obj => controllers.get(obj) || null};
})();
