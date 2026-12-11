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
  STRIDE: 0.62,        // мах бедра на бегу, рад
  KNEE: 1.0,           // сгиб колена на заносе, рад
  ARM_SWING: 0.55,     // мах рук на бегу, рад
  LEAN: 0.14,          // наклон корпуса вперёд на бегу, рад
};
function makeRigAnim(root, instance){
  const bones = {}; root.traverse((o) => { if (o.isBone) bones[o.name.replace(/^mixamorig[:_]?/i, '')] = o; });
  if (!bones.Hips || !bones.Spine) return null;
  const qC = new THREE.Quaternion(), qCi = new THREE.Quaternion(), qW = new THREE.Quaternion(), info = {};
  function measure(){
    root.updateMatrixWorld(true); root.getWorldQuaternion(qC); qCi.copy(qC).invert();
    for (const k in bones){ const b = bones[k]; b.getWorldQuaternion(qW); const rel = qCi.clone().multiply(qW); info[k] = { b, bind: b.quaternion.clone(), rel, reli: rel.clone().invert() }; }
  }
  measure();
  const AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) }, qa = new THREE.Quaternion(), qd = new THREE.Quaternion();
  const turnQ = (k, q) => { const I = info[k]; if (!I) return; qd.copy(I.reli).multiply(q).multiply(I.rel); I.b.quaternion.multiply(qd); };
  const turn = (k, ax, ang) => { if (!ang || !info[k]) return; qa.setFromAxisAngle(AX[ax], ang); turnQ(k, qa); };
  // направление кости (от неё к ребёнку) в осях корня
  const inv = new THREE.Matrix4(), pa = new THREE.Vector3(), pb = new THREE.Vector3();
  function dirOf(a, b){ if (!bones[a] || !bones[b]) return null; inv.copy(root.matrixWorld).invert(); pa.setFromMatrixPosition(bones[a].matrixWorld).applyMatrix4(inv); pb.setFromMatrixPosition(bones[b].matrixWorld).applyMatrix4(inv); return pb.sub(pa).normalize(); }
  // --- база позы ---
  for (const [arm, fore, side] of [['LeftArm', 'LeftForeArm', 1], ['RightArm', 'RightForeArm', -1]]){
    const d = dirOf(arm, fore); if (!d) continue;
    const want = new THREE.Vector3(side * RIG.ARM_OUT, -1, 0.06).normalize();
    turnQ(arm, new THREE.Quaternion().setFromUnitVectors(d, want));
    root.updateMatrixWorld(true);
  }
  turn('LeftForeArm', 'x', -RIG.ELBOW); turn('RightForeArm', 'x', -RIG.ELBOW);
  measure();                                          // база становится новой привязкой
  const env = k => Math.sin(Math.PI * Math.max(0, Math.min(1, k)));
  const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  const seed = () => (instance.userData.seed >>> 0);
  let carrying = false;
  function reset(){ for (const key in info) info[key].b.quaternion.copy(info[key].bind); }
  function legs(ph, amp, lift){
    const sn = Math.sin(ph), cs = Math.cos(ph);
    turn('LeftUpLeg', 'x', -RIG.STRIDE * amp * sn); turn('RightUpLeg', 'x', RIG.STRIDE * amp * sn);
    // колено гнётся на заносе (нога идёт вперёд)
    turn('LeftLeg', 'x', RIG.KNEE * (lift || 1) * amp * Math.max(0, cs) ); turn('RightLeg', 'x', RIG.KNEE * (lift || 1) * amp * Math.max(0, -cs));
    turn('LeftFoot', 'x', -0.3 * amp * Math.max(0, -cs)); turn('RightFoot', 'x', -0.3 * amp * Math.max(0, cs));
    turn('Hips', 'y', 0.1 * amp * sn);
  }
  function armsSwing(ph, amp, which){
    const sn = Math.sin(ph);
    if (which !== 'right'){ turn('LeftArm', 'x', RIG.ARM_SWING * amp * sn); turn('LeftForeArm', 'x', -0.35 * amp * Math.max(0, -sn)); }
    if (which !== 'left'){ turn('RightArm', 'x', -RIG.ARM_SWING * amp * sn); turn('RightForeArm', 'x', -0.35 * amp * Math.max(0, sn)); }
  }
  // Замах битой: k 0..1 за время удара. Корпус опережает руку; рука с битой заносится выше плеча справа и рубит
  // по диагонали к левому боку — заканчивается сбоку, видна и с камеры сверху-сзади. Обычный ~185°, сильный ~220° с доворотом.
  function batSwing(k, heavy){
    const a0 = heavy ? -1.6 : -1.3, a1 = heavy ? 2.25 : 1.9, tw = heavy ? 0.85 : 0.55;   // дуга справа-сзади → к левому боку: ~185° / ~220°
    const body = ease(k / 0.5), arm = ease((k - 0.1) / 0.55), back = k > 0.75 ? ease((k - 0.75) / 0.25) : 0, up = env(Math.min(1, k * 1.15)) * (1 - back * 0.7);
    turn('Spine', 'y', (-tw + 2 * tw * body) * (1 - back)); turn('Spine1', 'y', (-tw * 0.45 + tw * 0.9 * body) * (1 - back));
    turn('Spine', 'z', (heavy ? 0.18 : 0.1) * (arm - 0.5) * up);
    // дуга вокруг вертикали (внешний поворот) поверх подъёма: в начале рука выше (заброс над плечом), к концу ниже
    turnQ('RightArm', qa.setFromAxisAngle(AX.y, (a0 + (a1 - a0) * arm) * (1 - back)));
    turn('RightArm', 'x', -(1.25 + 0.75 * (1 - arm)) * up);
    turn('RightForeArm', 'x', (-0.6 + 0.85 * arm) * up);   // в замахе локоть согнут, в ударе распрямляется
    turn('RightHand', 'x', 0.7 * up);
    turn('LeftArm', 'x', -0.5 * up); turn('LeftArm', 'y', 0.4 * up * (1 - body));
  }
  function carryArm(){ turn('LeftArm', 'x', -0.65); turn('LeftForeArm', 'x', -0.95); }
  // --- позы героя: всё одним вызовом за кадр ---
  // o: { ph — фаза шага, amp — 0..1 от скорости, swing — 0..1 или null, heavy, t — время (дыхание) }
  function hero(o){
    reset(); const amp = o.amp || 0, t = o.t || 0;
    turn('Spine', 'x', RIG.LEAN * amp); turn('Spine1', 'x', 0.025 * Math.sin(t * 2.4) * (1 - amp));
    if (amp > 0.02) legs(o.ph, amp);
    if (o.swing != null){ batSwing(o.swing, o.heavy); if (amp > 0.02) armsSwing(o.ph, amp * 0.6, 'left'); }
    else { armsSwing(o.ph, amp, carrying ? 'right' : 'both'); turn('RightArm', 'x', -0.12); }   // правая чуть вперёд — бита наготове
    if (carrying) carryArm();
    // топор: замах перед ударом (windup 0..1) — топор над правым плечом, корпус скручен назад
    if (o.windup != null && o.swing == null){ const k = ease(o.windup); turn('Spine', 'y', -0.7 * k); turn('Spine1', 'y', -0.3 * k); turn('Spine', 'x', -0.12 * k); turn('RightArm', 'x', -2.4 * k); turn('RightArm', 'y', -0.6 * k); turn('RightForeArm', 'x', -0.9 * k); turn('LeftArm', 'x', -1.0 * k); }
    // гвоздомёт у плеча: правая вперёд по прицелу, левая поддерживает; отдача — кисть вверх
    if (o.weapon === 'nailer' && o.aim > 0 && o.swing == null){ const a = Math.min(1, o.aim * 2), rc = o.recoil || 0; turn('RightArm', 'x', -1.45 * a + 0.3 * rc); turn('RightForeArm', 'x', 0.15 * a); turn('LeftArm', 'x', -1.25 * a + 0.15 * rc); turn('LeftArm', 'y', 0.45 * a); turn('Spine', 'x', -0.08 * rc); }
    turn('Head', 'y', 0.08 * Math.sin(t * 0.9) * (1 - amp));
  }
  // --- позы зомби: kind walker|runner|loader; ph — фаза шага; lunge/recoil — 0..1 или null; heavy — сильный удар ---
  function zombie(o){
    reset(); const s = seed(), bias = Math.sin(s * 2.4), amp = o.amp == null ? 1 : o.amp, ph = o.ph || 0, kind = o.kind || 'walker';
    if (o.idle){                                      // спящий: сгорблен, голова вниз, колени подогнуты, руки висят
      turn('Spine', 'x', 0.55); turn('Spine1', 'x', 0.25); turn('Head', 'x', 0.45); turn('Head', 'z', 0.15 * bias);
      turn('LeftUpLeg', 'x', -0.25); turn('RightUpLeg', 'x', -0.25); turn('LeftLeg', 'x', 0.45); turn('RightLeg', 'x', 0.45);
      turn('Spine1', 'z', 0.06 * Math.sin((o.t || 0) * 0.9 + s));
      return;
    }
    // Походки утрированы под экран телефона (герой ≈ 1/10 кадра): движение должно читаться с 40 px.
    const off = (s % 7) * 0.9;                        // сдвиг фаз рук и головы по сиду — орда не в ногу
    if (kind === 'runner'){                           // бегун: сильный наклон, высокие колени, размашистые руки
      turn('Spine', 'x', 0.5); turn('Head', 'x', -0.35); turn('Spine1', 'y', 0.25 * Math.sin(ph) * amp);
      legs(ph, amp * 1.35, 1.4); armsSwing(ph, amp * 1.8, 'both');
      turn('LeftArm', 'x', -0.3); turn('RightArm', 'x', -0.3);
      turn('Head', 'z', 0.15 * Math.sin(ph * 2 + off));
    } else if (kind === 'loader'){                    // грузчик: тяжёлый перевал с плеча на плечо, широкий шаг
      turn('Hips', 'z', -0.2 * Math.sin(ph) * amp); turn('Spine', 'z', 0.32 * Math.sin(ph) * amp); turn('Spine', 'x', 0.2);
      turn('Spine1', 'y', 0.18 * Math.sin(ph) * amp);
      legs(ph, amp * 0.75, 0.7);
      turn('LeftArm', 'x', -0.5 + 0.35 * Math.sin(ph)); turn('RightArm', 'x', -0.5 - 0.35 * Math.sin(ph));
      turn('LeftArm', 'z', 0.2); turn('RightArm', 'z', -0.2);
      turn('Head', 'x', 0.1 + 0.1 * Math.sin(ph * 2));
    } else if (kind === 'screamer'){                  // крикун: дёрганый, прямой, голова мотается; держит дистанцию
      turn('Spine', 'x', 0.12); legs(ph, amp * 0.9, 1.1); armsSwing(ph, amp * 0.7, 'both');
      turn('LeftArm', 'z', 0.25); turn('RightArm', 'z', -0.25);
      turn('Head', 'z', 0.3 * Math.sin(ph * 3 + off)); turn('Head', 'x', -0.15 + 0.1 * Math.sin(ph * 2));
    } else if (kind === 'bloater'){                   // пухляк: переваливается с боку на бок, короткий шаг, руки в стороны
      turn('Hips', 'z', -0.28 * Math.sin(ph) * amp); turn('Spine', 'z', 0.22 * Math.sin(ph) * amp); turn('Spine', 'x', -0.08);
      legs(ph, amp * 0.5, 0.5);
      turn('LeftArm', 'z', 0.55); turn('RightArm', 'z', -0.55); turn('LeftArm', 'x', -0.3 + 0.2 * Math.sin(ph)); turn('RightArm', 'x', -0.3 - 0.2 * Math.sin(ph));
      turn('Head', 'z', 0.12 * Math.sin(ph * 2 + off));
    } else if (kind === 'foreman' || kind === 'driver'){   // боссы: тяжёлый шаг вразвалку, плечи вперёд
      turn('Hips', 'z', -0.16 * Math.sin(ph) * amp); turn('Spine', 'z', 0.22 * Math.sin(ph) * amp); turn('Spine', 'x', 0.22);
      turn('Spine1', 'y', 0.16 * Math.sin(ph) * amp); legs(ph, amp * 0.7, 0.7);
      turn('LeftArm', 'x', -0.35 + 0.3 * Math.sin(ph)); turn('RightArm', 'x', -0.35 - 0.3 * Math.sin(ph)); turn('LeftArm', 'z', 0.3); turn('RightArm', 'z', -0.3);
      turn('Head', 'x', -0.1);
    } else {                                          // ходок: раскачивается, волочит ногу, руки впереди вразнобой, голова болтается
      const sway = Math.sin(ph), drag = 0.6 + 0.3 * Math.abs(bias);
      turn('Hips', 'z', 0.16 * sway * amp); turn('Spine', 'z', -0.28 * sway * amp); turn('Spine', 'x', 0.28 + 0.06 * bias);
      turn('Spine1', 'y', 0.2 * Math.sin(ph + 0.6) * amp);
      turn('LeftUpLeg', 'x', -0.75 * amp * Math.sin(ph)); turn('RightUpLeg', 'x', 0.75 * amp * drag * Math.sin(ph));
      turn('LeftLeg', 'x', 0.85 * amp * Math.max(0, Math.cos(ph))); turn('RightLeg', 'x', 0.35 * amp * drag * Math.max(0, -Math.cos(ph)));
      turn('RightFoot', 'x', 0.35 * amp);             // волочащаяся стопа носком вниз
      turn('LeftArm', 'x', -1.15 + 0.4 * Math.sin(ph * 1.3 + off) + 0.12 * bias); turn('RightArm', 'x', -1.0 - 0.4 * Math.sin(ph * 1.1 + off + 1.7) - 0.12 * bias);
      turn('LeftArm', 'y', -0.2 + 0.1 * Math.sin(ph)); turn('RightArm', 'y', 0.2 + 0.1 * Math.sin(ph));
      turn('LeftForeArm', 'x', -0.3 - 0.25 * Math.sin(ph * 1.3 + off)); turn('RightForeArm', 'x', -0.3 + 0.25 * Math.sin(ph * 1.1 + off));
      turn('Head', 'z', 0.25 * bias + 0.32 * Math.sin(ph * 2 + off)); turn('Head', 'x', 0.15 + 0.15 * Math.sin(ph * 2 + off + 1));
    }
    // замах особого приёма (z.cast ядра): k 0..1 до удара; castHit — удар идёт
    if (o.cast != null){
      const k = ease(o.cast), ck = o.castKind, tr = Math.sin((o.t || 0) * 40) * 0.06 * k;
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
    if (o.lunge != null){                             // выпад: корпус и руки вперёд
      const e = env(o.lunge); turn('Spine', 'x', 0.45 * e); turn('LeftArm', 'x', -0.5 * e); turn('RightArm', 'x', -0.5 * e); turn('Head', 'x', -0.2 * e);
    }
    if (o.recoil != null){                            // отдача от удара: откидывает назад, сильный — сгибает
      const e = env(o.recoil), hv = o.heavy;
      turn('Spine', 'x', (hv ? 0.75 : -0.4) * e); turn('Spine1', 'x', (hv ? 0.35 : -0.2) * e); turn('Head', 'x', (hv ? 0.4 : -0.35) * e);
      turn('LeftArm', 'x', 0.4 * e); turn('RightArm', 'x', 0.4 * e);
    }
  }
  return {
    hero, zombie,
    carry(on){ carrying = Boolean(on); },
    // прежний набор (стенд qa/chars-test.html и оболочки до 3B)
    idle(t){ hero({ t, amp: 0 }); },
    walk(t, speed = 1){ hero({ t, ph: t * 6 * speed, amp: Math.min(1, Math.abs(speed)) }); },
    shamble(t, speed = 1){ zombie({ t, ph: t * speed * (4 + 0.6 * Math.sin(seed() * 2.4)) + seed() % 13, amp: 1 }); },
    swing(k){ hero({ amp: 0, swing: k }); },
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
async function loadAll(url, onProgress){
  const manifestURL = new URL(url, document.baseURI);
  const response = await fetch(manifestURL);
  if (response.status === 404){ models = new Map(); return; }
  if (!response.ok) throw new Error('Manifest ' + response.status + ': ' + manifestURL);
  const entries = Object.entries(await response.json()), loaded = new Map();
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
    controllers.set(obj, makeRigAnim(raw, obj));
  }
  obj.updateMatrixWorld(true);
  return obj;
}
return {loadAll, has: id => models.has(id), spawn, rig: obj => controllers.get(obj) || null};
})();
