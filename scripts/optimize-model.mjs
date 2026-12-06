import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, flatten, join, weld, simplifyPrimitive, textureCompress, prune, reorder, quantize, normals, metalRough } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
// Optimises the architect's SketchUp export (glTF Binary) for the website.
// Usage (from the project folder):
//   npm i --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer
//   node scripts/optimize-model.mjs "<export>.glb" public/models/house-web.glb 1024 0.5
//   node scripts/optimize-model.mjs "<export>.glb" public/models/house-lite.glb 512 0.3
// Arguments: input, output, texture size in px, and a detail level (below 0.4 = the lighter phone version).
const [,, input, output, texSize, ratio] = process.argv;
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(input);
const root = doc.getRoot();
// SketchUp's exporter writes specular/glossiness materials; three.js reads metal/roughness
await doc.transform(metalRough(), dedup());
// 0. the SketchUp → glTF converter set IOR 1000 (a mirror) on every material: drop it,
//    and the specular override with it, so surfaces reflect like ordinary dielectrics
for (const ext of root.listExtensionsUsed()) {
  if (ext.extensionName === 'KHR_materials_ior' || ext.extensionName === 'KHR_materials_specular') ext.dispose();
}
// 1. solid materials: no alpha cut-out unless the texture really has transparency
let opaque = 0;
for (const m of root.listMaterials()) {
  const t = m.getBaseColorTexture();
  let hasAlpha = false;
  if (t && t.getMimeType() === 'image/png') {
    const st = await sharp(Buffer.from(t.getImage())).stats();
    hasAlpha = st.channels.length === 4 && st.channels[3].min < 250;
  }
  if (!hasAlpha && m.getAlphaMode() !== 'BLEND') { m.setAlphaMode('OPAQUE'); opaque++; }
  if (hasAlpha) { m.setAlphaMode('MASK'); m.setAlphaCutoff(0.5); m.setDoubleSided(true); }
}
console.log('opaque materials', opaque, 'of', root.listMaterials().length);
// remove the two open teak door leaves at the front door, so the doorway reads clear
// (frame and glass stay; found as thin 0.5 x 2.7 x 0.8 m boxes inside the porch opening)
{
  const { getBounds } = await import('@gltf-transform/core');
  let removed = 0;
  for (const n of root.listNodes()) {
    const m = n.getMesh(); if (!m) continue;
    const b = getBounds(n);
    const sx = b.max[0] - b.min[0], sy = b.max[1] - b.min[1], sz = b.max[2] - b.min[2];
    const isLeaf = m.listPrimitives().every((p) => /Wood 01, Brick Bond/.test(p.getMaterial()?.getName() || ''))
      && b.min[0] > 13.5 && b.max[0] < 16 && b.min[2] > -7.6 && b.max[2] < -6.2 && sx < 0.6 && sz > 0.6 && sy > 2.5;
    if (isLeaf) { n.setMesh(null); removed++; }
  }
  console.log('door leaves removed', removed);
  // the courtyard tree (trunk, branches, leaves and its little ground patch): removed so the
  // courtyard is open to the sky. Everything that lies wholly inside the planted bed goes;
  // the courtyard paving, steps and pillars sit outside this box and stay.
  let tree = 0;
  for (const n of root.listNodes()) {
    const m = n.getMesh(); if (!m) continue;
    const b = getBounds(n);
    if (b.min[0] > 12.8 && b.max[0] < 17.0 && b.min[2] > -18.3 && b.max[2] < -12.9 && b.min[1] > -0.7) { n.setMesh(null); tree++; }
  }
  console.log('courtyard tree parts removed', tree);
}
// the two speckled-stone dado panels either side of the front door get their own material
// ("Marble_06_dado"), so the site can darken just them; they share a mesh with the pillars and
// the stone fins, so their triangles are split out by position (model metres)
{
  const { getBounds } = await import('@gltf-transform/core');
  let moved = 0;
  for (const n of root.listNodes()) {
    const m = n.getMesh(); if (!m) continue;
    const b = getBounds(n);
    if (b.max[0] - b.min[0] < 10) continue;
    const W = n.getWorldMatrix();
    for (const p of m.listPrimitives()) {
      const mat = p.getMaterial();
      if (!mat || mat.getName() !== 'Marble_06_1K' || !p.getIndices()) continue;
      const pos = p.getAttribute('POSITION'), idx = p.getIndices();
      const keep = [], dado = [], v = [];
      for (let i = 0; i < idx.getCount(); i += 3) {
        let cx = 0, cy = 0, cz = 0;
        for (let k = 0; k < 3; k++) {
          pos.getElement(idx.getScalar(i + k), v);
          cx += W[0] * v[0] + W[4] * v[1] + W[8] * v[2] + W[12];
          cy += W[1] * v[0] + W[5] * v[1] + W[9] * v[2] + W[13];
          cz += W[2] * v[0] + W[6] * v[1] + W[10] * v[2] + W[14];
        }
        cx /= 3; cy /= 3; cz /= 3;
        const tri = [idx.getScalar(i), idx.getScalar(i + 1), idx.getScalar(i + 2)];
        if (cx > 11.8 && cx < 17.7 && cz > -7.5 && cz < -5.5 && cy < 1.6) dado.push(...tri); else keep.push(...tri);
      }
      if (!dado.length) continue;
      const IA = idx.getArray().constructor;
      idx.setArray(new IA(keep));
      const dp = p.clone().setIndices(doc.createAccessor().setType('SCALAR').setArray(new IA(dado)).setBuffer(idx.getBuffer()));
      // same stone texture, about 45% darker (also keeps it distinct, so it is never merged back)
      const dm = mat.clone().setName('Marble_06_dado');
      const f = dm.getBaseColorFactor();
      dm.setBaseColorFactor([f[0] * 0.55, f[1] * 0.55, f[2] * 0.55, f[3]]);
      dp.setMaterial(dm);
      m.addPrimitive(dp);
      moved += dado.length / 3;
    }
  }
  console.log('dado panel triangles split out', moved);
}
// the porch platform, its steps and the plinth band share a plaster material with the wall
// bands; everything at plinth level and below gets its own Kota-stone material
// ("Plaster_02_stone": grey-green, smoother) so it no longer looks like painted render
{
  let moved = 0;
  for (const n of root.listNodes()) {
    const m = n.getMesh(); if (!m) continue;
    const W = n.getWorldMatrix();
    for (const p of [...m.listPrimitives()]) {
      const mat = p.getMaterial();
      if (!mat || mat.getName() !== 'Plaster_02_1K' || !p.getIndices()) continue;
      const pos = p.getAttribute('POSITION'), idx = p.getIndices();
      const keep = [], low = [], v = [];
      for (let i = 0; i < idx.getCount(); i += 3) {
        let cy = 0;
        for (let k = 0; k < 3; k++) { pos.getElement(idx.getScalar(i + k), v); cy += W[1] * v[0] + W[5] * v[1] + W[9] * v[2] + W[13]; }
        const tri = [idx.getScalar(i), idx.getScalar(i + 1), idx.getScalar(i + 2)];
        (cy / 3 < 0.02 ? low : keep).push(...tri);
      }
      if (!low.length) continue;
      const IA = idx.getArray().constructor;
      idx.setArray(new IA(keep));
      const sp = p.clone().setIndices(doc.createAccessor().setType('SCALAR').setArray(new IA(low)).setBuffer(idx.getBuffer()));
      const sm = mat.clone().setName('Plaster_02_stone');
      sm.setBaseColorFactor([0.44, 0.49, 0.47, 1]).setRoughnessFactor(0.55);
      sp.setMaterial(sm);
      m.addPrimitive(sp);
      moved += low.length / 3;
    }
  }
  console.log('plinth and porch triangles in stone', moved);
}
// keep the names we need for the shrine pieces as separate nodes
const keep = /statue|Earth & Ethos|Deepam/;
for (const n of root.listNodes()) if (keep.test(n.getName())) n.setExtras({ keep: true });
await doc.transform(dedup(), flatten());
// 2. tiny, dense parts (turned pillar rings, statue, lamps) were exported as loose
//    triangles; drop their per-face data so they reconnect, simplify, then re-shade.
//    They take a plain colour averaged from their own texture.
const lite = +ratio < 0.4;
const rule = (mat, name, tris) => {
  if (/Metal_10/.test(mat) && tris > 2000) return lite ? 0.08 : 0.15; // statue and lamps
  if (/Marble_06/.test(mat) && tris > 2000) return lite ? 0.06 : 0.12; // pillar mouldings
  return null;
};
const plain = new Map();
const plainOf = async (m) => {
  if (plain.has(m)) return plain.get(m);
  const c = m.clone().setName(m.getName() + '_plain');
  const t = m.getBaseColorTexture();
  if (t) {
    const st = await sharp(Buffer.from(t.getImage())).stats();
    const f = m.getBaseColorFactor();
    const lin = (v) => Math.pow(v / 255, 2.2);
    c.setBaseColorFactor([lin(st.channels[0].mean) * f[0], lin(st.channels[1].mean) * f[1], lin(st.channels[2].mean) * f[2], 1]);
    c.setBaseColorTexture(null).setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null);
  }
  plain.set(m, c);
  return c;
};
const targets = [];
for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) {
  const t = (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
  const r = rule(p.getMaterial()?.getName() || '', '', t);
  if (!r) continue;
  for (const sem of p.listSemantics()) if (sem !== 'POSITION') p.setAttribute(sem, null);
  p.setMaterial(await plainOf(p.getMaterial()));
  targets.push([p, r]);
}
await doc.transform(weld());
let before = 0, after = 0;
for (const [p, r] of targets) {
  before += p.getIndices().getCount() / 3;
  simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: r, error: 0.01, lockBorder: false });
  after += p.getIndices().getCount() / 3;
}
console.log('detail parts', targets.length, 'tris', before | 0, '->', after | 0);
await doc.transform(normals({ overwrite: false }));
// 3. merge everything that shares a material into one draw call, except the shrine pieces
for (const n of root.listNodes()) if (!n.getExtras().keep) n.setName('');
await doc.transform(
  join({ keepNamed: true }),
  prune(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [+texSize, +texSize], quality: 80 }),
  reorder({ encoder: MeshoptEncoder }),
  quantize(),
);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(output, doc);
let tris = 0; for (const m of root.listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
console.log('meshes', root.listMeshes().length, 'nodes', root.listNodes().length, 'tris', tris | 0);
