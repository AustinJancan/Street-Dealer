// GPU memory helpers. three.js frees VRAM only on dispose(), so anything a
// rebuilt world or a removed kart owned is released here. Shared resources
// (cached GLB models, the turntable, banked materials) are passed in "keep"
// and never touched. Render-target textures belong to their target and are
// skipped; sprites share one geometry inside three.js and are skipped too.
export function texturesOf(m) {
  const out = [];
  if (!m) return out;
  for (const k in m) { const v = m[k]; if (v && v.isTexture) out.push(v); }
  const u = m.uniforms;
  if (u) for (const k in u) {
    const v = u[k] && u[k].value;
    if (v && v.isTexture) out.push(v);
    else if (Array.isArray(v)) for (const x of v) if (x && x.isTexture) out.push(x);
  }
  return out;
}

// Every geometry, material and texture reachable from the given roots.
export function collectGpu(roots, into = new Set()) {
  for (const root of [roots].flat()) {
    if (!root) continue;
    if (root.isMaterial) { into.add(root); for (const t of texturesOf(root)) into.add(t); continue; }
    if (root.isTexture || root.isBufferGeometry) { into.add(root); continue; }
    if (!root.traverse) continue;
    root.traverse(o => {
      if (o.geometry) into.add(o.geometry);
      for (const m of [o.material].flat()) {
        if (!m) continue;
        into.add(m);
        for (const t of texturesOf(m)) into.add(t);
      }
    });
  }
  return into;
}

// Dispose what root owns. Returns counts so QA can see what was freed.
export function disposeObject3D(root, keep = new Set(), onMaterial) {
  const n = {geometries: 0, materials: 0, textures: 0};
  if (!root || !root.traverse) return n;
  const geos = new Set(), mats = new Set(), texs = new Set(), inst = [];
  root.traverse(o => {
    if (o.isInstancedMesh) inst.push(o);
    if (o.geometry && !o.isSprite && !keep.has(o.geometry)) geos.add(o.geometry);
    for (const m of [o.material].flat()) {
      if (!m || keep.has(m)) continue;
      mats.add(m);
      for (const t of texturesOf(m)) if (!keep.has(t) && !t.isRenderTargetTexture) texs.add(t);
    }
  });
  for (const g of geos) { try { g.dispose(); n.geometries++; } catch (e) {} }
  for (const t of texs) { try { t.dispose(); n.textures++; } catch (e) {} }
  for (const m of mats) { try { m.dispose(); n.materials++; if (onMaterial) onMaterial(m); } catch (e) {} }
  for (const o of inst) { try { o.dispose(); } catch (e) {} }
  return n;
}
