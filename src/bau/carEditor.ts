import * as THREE from 'three'
import { SAMPLE_SPEC, parseCarSpec, type CarSpec, type SpecPart } from '../features/cars/customCar'
import { buildPlayer, PLAYER_H } from './vergleich'

/** Auto-Editor: Auto aus Formen bauen (anklicken, mit Pfeilen schieben/skalieren), als JSON für den Admin des Spiels kopieren oder vorhandenes JSON laden. */
type Sel = { kind: 'part' | 'wheel'; i: number } | null
type Mode = 'move' | 'scale'
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const KEY = 'car-editor-spec'
const COLORS = ['paint', 'paint2', 'dark', 'black', 'white', 'glass', 'chrome', 'light', 'tail']
const NAMES: Record<string, string> = { box: 'Quader', cyl: 'Zylinder', sph: 'Kugel', cone: 'Kegel' }

let spec: CarSpec = JSON.parse(SAMPLE_SPEC) as CarSpec
let sel: Sel = null
let mode: Mode = 'move'
let step = 0.05
let showPlayer = true
let carColor = '#ef4444'
let jsonText = ''
let msg = ''
const undo: string[] = [], redo: string[] = []
let ready = false

const fmt = (v: number) => (Math.round(v * 1000) / 1000).toString()
const snapshot = () => { undo.push(JSON.stringify(spec)); if (undo.length > 100) undo.shift(); redo.length = 0 }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(spec)) } catch { /* privat */ } }
function commit(panelToo = true) { store(); jsonText = JSON.stringify(spec); rebuild(); if (panelToo) panel() }
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const cleanSpec = (): CarSpec => {
  const s: CarSpec = { len: spec.len, wid: spec.wid, wheels: spec.wheels.map((w) => ({ x: w.x, z: w.z, r: w.r, w: w.w ?? 0.3 })), parts: spec.parts.map((p) => ({ ...p })) }
  if (spec.bike) s.bike = true
  if (spec.fly) s.fly = true
  for (const k of ['kmh', 'acc', 'turn', 'brake'] as const) if (spec[k] !== undefined) s[k] = spec[k]
  return s
}

// ---------- 3D ----------
let renderer: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera
let controls: { update: () => void; enabled: boolean; target: THREE.Vector3 }
let carGrp: THREE.Group, gizmoGrp: THREE.Group, playerGrp: THREE.Group | null = null
let pickables: THREE.Object3D[] = []
let handles: THREE.Object3D[] = []
const ray = new THREE.Raycaster()
const AX = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)]
const AXC = [0xef4444, 0x22c55e, 0x3b82f6]

function matFor(c: string, cache: Record<string, THREE.Material>): THREE.Material {
  if (cache[c]) return cache[c]
  const base = new THREE.Color(carColor)
  const m: Record<string, () => THREE.Material> = {
    paint: () => new THREE.MeshStandardMaterial({ color: base, roughness: 0.28, metalness: 0.55 }),
    paint2: () => new THREE.MeshStandardMaterial({ color: base.clone().multiplyScalar(0.55), roughness: 0.4, metalness: 0.4 }),
    dark: () => new THREE.MeshStandardMaterial({ color: 0x0d0f14, roughness: 0.7 }), black: () => new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.6 }),
    white: () => new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }), glass: () => new THREE.MeshStandardMaterial({ color: 0x15202e, roughness: 0.05, metalness: 0.9 }),
    chrome: () => new THREE.MeshStandardMaterial({ color: 0xdfe6f0, roughness: 0.15, metalness: 1 }), light: () => new THREE.MeshBasicMaterial({ color: 0xfff6c8 }), tail: () => new THREE.MeshBasicMaterial({ color: 0xff2a2a }),
  }
  return (cache[c] = m[c] ? m[c]() : new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, metalness: 0.3 }))
}
const geoFor = (q: SpecPart): THREE.BufferGeometry => q.t === 'box' ? new THREE.BoxGeometry(q.s[0], q.s[1], q.s[2]) : q.t === 'cyl' ? new THREE.CylinderGeometry(q.s[0], q.s[0], q.s[1], 20) : q.t === 'cone' ? new THREE.CylinderGeometry(0.001, q.s[0], q.s[1], 20) : new THREE.SphereGeometry(1, 20, 14).scale(q.s[0], q.s[1], q.s[2])

function rebuild() {
  if (!ready) return
  if (carGrp) { scene.remove(carGrp); carGrp.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose() }) }
  carGrp = new THREE.Group(); pickables = []
  const cache: Record<string, THREE.Material> = {}
  const outline = (m: THREE.Object3D, g: THREE.BufferGeometry) => { const l = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0xfacc15, depthTest: false })); l.renderOrder = 998; m.add(l) }
  spec.parts.forEach((q, i) => {
    const g = geoFor(q), m = new THREE.Mesh(g, matFor(q.c ?? 'paint', cache))
    m.position.set(...q.p); if (q.r) m.rotation.set((q.r[0] * Math.PI) / 180, (q.r[1] * Math.PI) / 180, (q.r[2] * Math.PI) / 180)
    m.userData.sel = { kind: 'part', i }; carGrp.add(m); pickables.push(m)
    if (sel?.kind === 'part' && sel.i === i) outline(m, g)
  })
  const tyre = new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.9 }), rim = new THREE.MeshStandardMaterial({ color: 0xcfd6e2, roughness: 0.25, metalness: 0.9 })
  spec.wheels.forEach((w, i) => {
    const wg = new THREE.Group(), ww = w.w ?? 0.3
    const tg = new THREE.CylinderGeometry(w.r, w.r, ww, 20), tr = new THREE.Mesh(tg, tyre); tr.rotation.z = Math.PI / 2
    const rm = new THREE.Mesh(new THREE.CylinderGeometry(w.r * 0.62, w.r * 0.62, ww + 0.02, 12), rim); rm.rotation.z = Math.PI / 2
    wg.add(tr, rm); wg.position.set(w.x, w.r, w.z); wg.userData.sel = { kind: 'wheel', i }; carGrp.add(wg); pickables.push(tr, rm); tr.userData.sel = rm.userData.sel = wg.userData.sel
    if (sel?.kind === 'wheel' && sel.i === i) { const l = new THREE.LineSegments(new THREE.EdgesGeometry(tg), new THREE.LineBasicMaterial({ color: 0xfacc15, depthTest: false })); l.rotation.z = Math.PI / 2; l.renderOrder = 998; wg.add(l) }
  })
  scene.add(carGrp)
  buildGizmo(); buildPlayerGrp()
}
function buildPlayerGrp() {
  if (playerGrp) { scene.remove(playerGrp); playerGrp = null }
  if (!showPlayer) return
  playerGrp = buildPlayer(THREE); playerGrp.position.set(spec.wid / 2 + 0.9, 0, 0); playerGrp.rotation.y = -Math.PI / 2; scene.add(playerGrp)
}
function selPos(): THREE.Vector3 | null {
  if (!sel) return null
  if (sel.kind === 'part') { const q = spec.parts[sel.i]; return q ? new THREE.Vector3(...q.p) : null }
  const w = spec.wheels[sel.i]; return w ? new THREE.Vector3(w.x, w.r, w.z) : null
}
function selQuat(): THREE.Quaternion {
  const q = sel?.kind === 'part' ? spec.parts[sel.i] : null
  return q?.r ? new THREE.Quaternion().setFromEuler(new THREE.Euler((q.r[0] * Math.PI) / 180, (q.r[1] * Math.PI) / 180, (q.r[2] * Math.PI) / 180)) : new THREE.Quaternion()
}
function buildGizmo() {
  if (gizmoGrp) scene.remove(gizmoGrp)
  gizmoGrp = new THREE.Group(); handles = []
  const pos = selPos(); if (!pos) return
  for (let a = 0; a < 3; a++) {
    if (sel?.kind === 'wheel' && mode === 'move' && a === 1) continue
    const mt = new THREE.MeshBasicMaterial({ color: AXC[a], depthTest: false, transparent: true }), g = new THREE.Group()
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 8), mt); shaft.position.y = 0.4
    const tip = new THREE.Mesh(mode === 'move' ? new THREE.ConeGeometry(0.1, 0.25, 12) : new THREE.BoxGeometry(0.16, 0.16, 0.16), mt); tip.position.y = mode === 'move' ? 0.92 : 0.88
    const fat = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.1, 6), new THREE.MeshBasicMaterial({ visible: false })); fat.position.y = 0.55
    ;[shaft, tip, fat].forEach((m) => { m.renderOrder = 999 }); g.add(shaft, tip, fat)
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), AX[a]); g.userData.axis = a; fat.userData.axis = a; handles.push(fat)
    gizmoGrp.add(g)
  }
  gizmoGrp.position.copy(pos)
  if (mode === 'scale') gizmoGrp.quaternion.copy(selQuat())
  scene.add(gizmoGrp)
}
const axisDir = (a: number): THREE.Vector3 => (mode === 'scale' ? AX[a].clone().applyQuaternion(selQuat()) : AX[a].clone())

function lineParam(O: THREE.Vector3, A: THREE.Vector3, r: THREE.Ray): number {
  const w0 = O.clone().sub(r.origin), b = A.dot(r.direction), d = A.dot(w0), e = r.direction.dot(w0), den = 1 - b * b
  return Math.abs(den) < 1e-4 ? 0 : (b * e - d) / den
}
let dragH: { a: number; t0: number; O: THREE.Vector3; A: THREE.Vector3; base: string } | null = null
let down: { x: number; y: number } | null = null
function setRay(e: PointerEvent) { const r = renderer.domElement.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), cam) }
function onDown(e: PointerEvent) {
  setRay(e)
  if (handles.length) {
    const h = ray.intersectObjects(handles, false)[0]
    if (h) {
      e.stopPropagation(); controls.enabled = false
      const a = h.object.userData.axis as number, O = selPos()!, A = axisDir(a)
      snapshot(); dragH = { a, t0: lineParam(O, A, ray.ray), O, A, base: JSON.stringify(spec) }
      try { renderer.domElement.setPointerCapture(e.pointerId) } catch { /* egal */ } return
    }
  }
  down = { x: e.clientX, y: e.clientY }
}
function onMove(e: PointerEvent) {
  if (!dragH || !sel) return
  setRay(e)
  let d = lineParam(dragH.O, dragH.A, ray.ray) - dragH.t0
  if (!e.altKey && step > 0) d = Math.round(d / step) * step
  const b = JSON.parse(dragH.base) as CarSpec, a = dragH.a
  if (sel.kind === 'part') {
    const q = spec.parts[sel.i], q0 = b.parts[sel.i]
    if (mode === 'move') q.p[a] = clamp(Math.round((q0.p[a] + d) * 1000) / 1000, -8, 8)
    else if (q.t === 'box') q.s[a] = clamp(Math.round((q0.s[a] + 2 * d) * 1000) / 1000, 0.01, 12)
    else if (q.t === 'sph') q.s[a] = clamp(Math.round((q0.s[a] + d) * 1000) / 1000, 0.01, 12)
    else if (a === 1) q.s[1] = clamp(Math.round((q0.s[1] + 2 * d) * 1000) / 1000, 0.01, 12)
    else { const r = clamp(Math.round((q0.s[0] + d) * 1000) / 1000, 0.01, 12); q.s[0] = r; q.s[2] = r }
  } else {
    const w = spec.wheels[sel.i], w0 = b.wheels[sel.i]
    if (mode === 'move') { if (a === 0) w.x = clamp(Math.round((w0.x + d) * 1000) / 1000, -3, 3); if (a === 2) w.z = clamp(Math.round((w0.z + d) * 1000) / 1000, -6, 6) }
    else if (a === 1) w.r = clamp(Math.round((w0.r + d) * 1000) / 1000, 0.12, 1.2)
    else if (a === 0) w.w = clamp(Math.round(((w0.w ?? 0.3) + 2 * d) * 1000) / 1000, 0.05, 1)
  }
  store(); jsonText = JSON.stringify(spec); rebuild(); refreshValues()
}
function onUp(e: PointerEvent) {
  if (dragH) { dragH = null; controls.enabled = true; commit(); return }
  if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && e.target === renderer.domElement) {
    setRay(e)
    const h = ray.intersectObjects(pickables, false)[0]
    sel = h ? ((h.object.userData.sel as Sel) ?? null) : null
    commit()
  }
  down = null
}

// ---------- Panel ----------
const num = (id: string, label: string, v: number, st = 0.05, w = 70) => `<label class="cl">${label}<input type="number" id="${id}" step="${st}" value="${fmt(v)}" style="width:${w}px"></label>`
function selHtml(): string {
  if (!sel) return '<small>Nichts ausgewählt – ein Teil im Bild anklicken oder in der Liste wählen.</small>'
  if (sel.kind === 'wheel') {
    const w = spec.wheels[sel.i]; if (!w) return ''
    return `<h2>Rad ${sel.i + 1}</h2><div class="row">${num('w_x', 'x', w.x)}${num('w_z', 'z', w.z)}</div><div class="row">${num('w_r', 'Radius', w.r)}${num('w_w', 'Breite', w.w ?? 0.3)}</div><small>Das Rad liegt immer auf dem Boden (Mitte = Radius). z &gt; 0 = vorne.</small>${selButtons()}`
  }
  const q = spec.parts[sel.i]; if (!q) return ''
  const sLab = q.t === 'box' ? ['Breite', 'Höhe', 'Länge'] : q.t === 'sph' ? ['rx', 'ry', 'rz'] : ['Radius', 'Höhe', '(=Radius)']
  return `<h2>${NAMES[q.t]} ${sel.i + 1}</h2>
  <div class="row">${num('p_0', 'x', q.p[0])}${num('p_1', 'y', q.p[1])}${num('p_2', 'z', q.p[2])}</div>
  <div class="row">${num('s_0', sLab[0], q.s[0], 0.05, 60)}${num('s_1', sLab[1], q.s[1], 0.05, 60)}${num('s_2', sLab[2], q.s[2], 0.05, 60)}</div>
  <div class="row">${num('r_0', 'Dreh x°', q.r?.[0] ?? 0, 5, 56)}${num('r_1', 'y°', q.r?.[1] ?? 0, 5, 56)}${num('r_2', 'z°', q.r?.[2] ?? 0, 5, 56)}</div>
  <div class="row"><label class="cl">Farbe<select id="c_sel" style="width:110px">${COLORS.map((c) => `<option ${c === q.c ? 'selected' : ''}>${c}</option>`).join('')}<option value="#" ${q.c?.startsWith('#') ? 'selected' : ''}>eigene…</option></select></label><input type="color" id="c_hex" value="${q.c?.startsWith('#') ? q.c : '#888888'}"></div>${selButtons()}`
}
const selButtons = () => `<div class="row"><button id="b_dup">Duplizieren</button><button id="b_mir">↔ Spiegelkopie</button><button id="b_del">Löschen</button></div>`
function panel() {
  const side = $('cside')
  const tb = (m: Mode, l: string) => `<button data-mode="${m}" class="${mode === m ? 'on' : ''}">${l}</button>`
  side.innerHTML = `<h1>🚗 Auto-Editor</h1>
  <fieldset><h2>Form hinzufügen</h2><div class="tools"><button data-add="box">Quader</button><button data-add="cyl">Zylinder</button><button data-add="sph">Kugel</button><button data-add="cone">Kegel</button><button data-add="wheel">Rad</button></div><small>${spec.parts.length} Teile · ${spec.wheels.length} Räder (max. 160 / 8)</small></fieldset>
  <fieldset><h2>Bewegen / Skalieren</h2><div class="row">${tb('move', '↔ Pfeile: Bewegen')}${tb('scale', '⤢ Würfel: Skalieren')}</div><div class="row">${num('g_step', 'Raster (m, 0 = aus)', step, 0.01, 60)}</div><small>Teil anklicken, dann an den farbigen Pfeilen (rot x, grün y, blau z) ziehen. Alt = ohne Raster. Skalieren wirkt entlang der Teil-Achsen.</small></fieldset>
  <fieldset id="csel">${selHtml()}</fieldset>
  <fieldset><h2>Teile</h2><div class="plist">${spec.wheels.map((w, i) => `<button data-sel="wheel,${i}" class="${sel?.kind === 'wheel' && sel.i === i ? 'on' : ''}">Rad ${i + 1} (x ${fmt(w.x)}, z ${fmt(w.z)})</button>`).join('')}${spec.parts.map((q, i) => `<button data-sel="part,${i}" class="${sel?.kind === 'part' && sel.i === i ? 'on' : ''}">${i + 1} · ${NAMES[q.t]} · ${q.c ?? 'paint'}</button>`).join('')}</div></fieldset>
  <fieldset><h2>Auto</h2><div class="row">${num('a_len', 'Länge', spec.len, 0.1, 60)}${num('a_wid', 'Breite', spec.wid, 0.1, 60)}<button id="a_auto" title="aus den Teilen berechnen">auto</button></div>
  <div class="row"><label class="cl" style="flex-direction:row;gap:6px"><input type="checkbox" id="a_bike" ${spec.bike ? 'checked' : ''}> Motorrad</label><label class="cl" style="flex-direction:row;gap:6px"><input type="checkbox" id="a_fly" ${spec.fly ? 'checked' : ''}> fliegt</label></div>
  <div class="row"><label class="cl">Lackfarbe (nur Vorschau)<input type="color" id="a_col" value="${carColor}"></label><label class="cl" style="flex-direction:row;gap:6px"><input type="checkbox" id="a_ply" ${showPlayer ? 'checked' : ''}> Spieler (${PLAYER_H} m) daneben</label></div></fieldset>
  <fieldset><h2>JSON (für den Admin im Spiel)</h2>
  <div class="row"><button id="j_copy">📋 JSON kopieren</button><button id="j_load">⬆ Eingefügtes laden</button></div>
  <textarea id="j_text" rows="7" spellcheck="false" placeholder="Hier ein vorhandenes Auto-JSON einfügen (z. B. aus dem Admin „Export“) und „Eingefügtes laden“ drücken."></textarea>
  <div class="row"><button id="j_sample">Beispielauto</button><button id="j_empty">Leer</button><button id="j_save">⬇ .car.json</button><button id="j_file">⬆ Datei</button></div>
  <div class="row"><button id="u_undo">↶ Zurück</button><button id="u_redo">↷ Vor</button></div>
  <small id="j_msg">${msg}</small></fieldset>`
  ;($('j_text') as HTMLTextAreaElement).value = jsonText
  wire()
}
function refreshValues() {
  if (!sel) return
  const set = (id: string, v: number) => { const el = document.getElementById(id) as HTMLInputElement | null; if (el && document.activeElement !== el) el.value = fmt(v) }
  if (sel.kind === 'part') { const q = spec.parts[sel.i]; if (!q) return; q.p.forEach((v, k) => set(`p_${k}`, v)); q.s.forEach((v, k) => set(`s_${k}`, v)) }
  else { const w = spec.wheels[sel.i]; if (!w) return; set('w_x', w.x); set('w_z', w.z); set('w_r', w.r); set('w_w', w.w ?? 0.3) }
  ;($('j_text') as HTMLTextAreaElement).value = jsonText
}
const val = (id: string) => parseFloat(($(id) as HTMLInputElement).value)
const on = (id: string, fn: (el: HTMLInputElement) => void, ev = 'change') => { const el = document.getElementById(id) as HTMLInputElement | null; if (el) el.addEventListener(ev, () => fn(el)) }
const say = (m: string) => { msg = m; const el = document.getElementById('j_msg'); if (el) el.textContent = m }
function addPart(t: SpecPart['t']) {
  if (spec.parts.length >= 160) return say('Maximal 160 Teile.')
  snapshot()
  spec.parts.push({ t, p: [0, 0.6, 0], s: t === 'box' ? [0.6, 0.4, 0.6] : t === 'sph' ? [0.3, 0.3, 0.3] : [0.25, 0.5, 0.25], c: 'paint' })
  sel = { kind: 'part', i: spec.parts.length - 1 }; commit()
}
function wire() {
  const side = $('cside')
  side.querySelectorAll<HTMLButtonElement>('[data-add]').forEach((b) => b.addEventListener('click', () => {
    const t = b.dataset.add as string
    if (t === 'wheel') { if (spec.wheels.length >= 8) return say('Maximal 8 Räder.'); snapshot(); spec.wheels.push({ x: 0.9, z: 0, r: 0.35, w: 0.3 }); sel = { kind: 'wheel', i: spec.wheels.length - 1 }; commit() } else addPart(t as SpecPart['t'])
  }))
  side.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) => b.addEventListener('click', () => { mode = b.dataset.mode as Mode; panel(); buildGizmo() }))
  side.querySelectorAll<HTMLButtonElement>('[data-sel]').forEach((b) => b.addEventListener('click', () => { const [k, i] = (b.dataset.sel as string).split(','); sel = { kind: k as 'part', i: Number(i) }; commit() }))
  on('g_step', (el) => { const v = parseFloat(el.value); step = isFinite(v) && v >= 0 ? v : 0.05 })
  if (sel?.kind === 'part') {
    const q = spec.parts[sel.i]
    const S = (id: string, fn: (v: number) => void) => on(id, () => { const v = val(id); if (!isFinite(v)) return; snapshot(); fn(v); commit() })
    for (let k = 0; k < 3; k++) { S(`p_${k}`, (v) => (q.p[k] = clamp(v, -8, 8))); S(`s_${k}`, (v) => (q.s[k] = clamp(v, 0.01, 12))); S(`r_${k}`, (v) => { q.r = q.r ?? [0, 0, 0]; q.r[k] = clamp(v, -360, 360) }) }
    on('c_sel', (el) => { snapshot(); q.c = el.value === '#' ? ($('c_hex') as HTMLInputElement).value : el.value; commit() })
    on('c_hex', (el) => { snapshot(); q.c = el.value; commit() })
  } else if (sel?.kind === 'wheel') {
    const w = spec.wheels[sel.i]
    const S = (id: string, fn: (v: number) => void) => on(id, () => { const v = val(id); if (!isFinite(v)) return; snapshot(); fn(v); commit() })
    S('w_x', (v) => (w.x = clamp(v, -3, 3))); S('w_z', (v) => (w.z = clamp(v, -6, 6))); S('w_r', (v) => (w.r = clamp(v, 0.12, 1.2))); S('w_w', (v) => (w.w = clamp(v, 0.05, 1)))
  }
  const b = (id: string, fn: () => void) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn) }
  b('b_dup', () => {
    if (!sel) return; snapshot()
    if (sel.kind === 'part') { if (spec.parts.length >= 160) return say('Maximal 160 Teile.'); const c = JSON.parse(JSON.stringify(spec.parts[sel.i])) as SpecPart; c.p[0] = clamp(c.p[0] + 0.2, -8, 8); spec.parts.push(c); sel = { kind: 'part', i: spec.parts.length - 1 } }
    else { if (spec.wheels.length >= 8) return say('Maximal 8 Räder.'); spec.wheels.push({ ...spec.wheels[sel.i], z: spec.wheels[sel.i].z - 0.5 }); sel = { kind: 'wheel', i: spec.wheels.length - 1 } }
    commit()
  })
  b('b_mir', () => {
    if (!sel) return; snapshot()
    if (sel.kind === 'part') { if (spec.parts.length >= 160) return say('Maximal 160 Teile.'); const c = JSON.parse(JSON.stringify(spec.parts[sel.i])) as SpecPart; c.p[0] = -c.p[0]; if (c.r) c.r = [c.r[0], -c.r[1], -c.r[2]]; spec.parts.push(c); sel = { kind: 'part', i: spec.parts.length - 1 } }
    else { if (spec.wheels.length >= 8) return say('Maximal 8 Räder.'); const w = { ...spec.wheels[sel.i] }; w.x = -w.x; spec.wheels.push(w); sel = { kind: 'wheel', i: spec.wheels.length - 1 } }
    commit()
  })
  b('b_del', () => {
    if (!sel) return
    if (sel.kind === 'wheel' && spec.wheels.length <= 2) return say('Mindestens 2 Räder nötig.')
    if (sel.kind === 'part' && spec.parts.length <= 1) return say('Mindestens 1 Teil nötig.')
    snapshot(); if (sel.kind === 'part') spec.parts.splice(sel.i, 1); else spec.wheels.splice(sel.i, 1); sel = null; commit()
  })
  on('a_len', (el) => { snapshot(); spec.len = clamp(parseFloat(el.value) || 4, 1.5, 12); commit() }); on('a_wid', (el) => { snapshot(); spec.wid = clamp(parseFloat(el.value) || 2, 0.5, 4); commit() })
  on('a_bike', (el) => { snapshot(); spec.bike = el.checked; commit(false) }); on('a_fly', (el) => { snapshot(); spec.fly = el.checked; commit(false) })
  on('a_col', (el) => { carColor = el.value; rebuild() }); on('a_ply', (el) => { showPlayer = el.checked; buildPlayerGrp() })
  b('a_auto', () => {
    const bx = new THREE.Box3().setFromObject(carGrp), sz = bx.getSize(new THREE.Vector3()); snapshot()
    spec.len = clamp(Math.round(sz.z * 10) / 10, 1.5, 12); spec.wid = clamp(Math.round(sz.x * 10) / 10, 0.5, 4); commit()
  })
  b('j_copy', () => { const r = parseCarSpec(JSON.stringify(cleanSpec())); if (!r.ok) return say('Noch nicht gültig: ' + r.error); const txt = JSON.stringify(cleanSpec()); jsonText = txt; const ta = $('j_text') as HTMLTextAreaElement; ta.value = txt; void (navigator.clipboard?.writeText(txt).then(() => say('JSON kopiert – im Spiel unter Admin → Neues Auto einfügen.'), () => { ta.select(); say('Kopieren nicht erlaubt – Text ist markiert, bitte mit Strg+C / „Kopieren“ übernehmen.') }) ?? (ta.select(), say('Text markiert – bitte kopieren.'))) })
  b('j_load', () => {
    const r = parseCarSpec(($('j_text') as HTMLTextAreaElement).value)
    if (!r.ok) return say('Fehler: ' + r.error)
    snapshot(); spec = r.spec; sel = null; commit(); say(`Geladen: ${spec.parts.length} Teile, ${spec.wheels.length} Räder.`)
  })
  b('j_sample', () => { snapshot(); spec = JSON.parse(SAMPLE_SPEC) as CarSpec; sel = null; commit() })
  b('j_empty', () => { if (!confirm('Alles löschen?')) return; snapshot(); spec = { len: 4.2, wid: 1.8, wheels: [{ x: -0.85, z: 1.3, r: 0.35, w: 0.28 }, { x: 0.85, z: 1.3, r: 0.35, w: 0.28 }, { x: -0.85, z: -1.3, r: 0.35, w: 0.28 }, { x: 0.85, z: -1.3, r: 0.35, w: 0.28 }], parts: [{ t: 'box', p: [0, 0.55, 0], s: [1.7, 0.5, 4.0], c: 'paint' }] }; sel = null; commit() })
  b('j_save', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(cleanSpec(), null, 1)], { type: 'application/json' })); a.download = 'auto.car.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000) })
  b('j_file', () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = () => { void i.files?.[0]?.text().then((t) => { const r = parseCarSpec(t); if (!r.ok) return say('Fehler: ' + r.error); snapshot(); spec = r.spec; sel = null; commit() }) }; i.click() })
  b('u_undo', doUndo); b('u_redo', doRedo)
}
function doUndo() { const s = undo.pop(); if (s) { redo.push(JSON.stringify(spec)); spec = JSON.parse(s) as CarSpec; sel = null; commit() } }
function doRedo() { const s = redo.pop(); if (s) { undo.push(JSON.stringify(spec)); spec = JSON.parse(s) as CarSpec; sel = null; commit() } }

// ---------- Start ----------
export async function initCarEditor() {
  if (ready) return
  ready = true
  try { const s = localStorage.getItem(KEY); if (s) { const r = parseCarSpec(s); if (r.ok) spec = r.spec } } catch { /* privat */ }
  jsonText = JSON.stringify(spec)
  const host = $('cview')
  renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(2, devicePixelRatio)); host.appendChild(renderer.domElement); renderer.domElement.style.touchAction = 'none'
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x1e293b)
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.5)); const dl = new THREE.DirectionalLight(0xffffff, 1.8); dl.position.set(6, 10, 5); scene.add(dl)
  const grid = new THREE.GridHelper(12, 24, 0x64748b, 0x334155); scene.add(grid)
  cam = new THREE.PerspectiveCamera(45, 1, 0.05, 200); cam.position.set(5, 2.8, 6)
  panel(); rebuild()
  const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js')
  const oc = new OrbitControls(cam, renderer.domElement); oc.target.set(0, 0.7, 0); controls = oc as unknown as typeof controls
  host.addEventListener('pointerdown', onDown, true); window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp)
  $('cfab').innerHTML = '<button id="cf_undo">↶</button><button id="cf_redo">↷</button><button id="cf_side">☰</button>'
  $('cf_undo').addEventListener('click', doUndo); $('cf_redo').addEventListener('click', doRedo)
  $('cf_side').addEventListener('click', () => { const s = $('cside'); s.style.display = s.style.display === 'none' ? '' : 'none'; resizeCarEditor() })
  $('chint').textContent = 'Ziehen = drehen · Rad/Pinch = zoomen · 2 Finger = verschieben · Teil antippen = auswählen, dann Pfeile ziehen.'
  const loop = () => {
    requestAnimationFrame(loop)
    if ($('carApp').style.display === 'none') return
    controls.update()
    if (gizmoGrp && sel) { const d = cam.position.distanceTo(gizmoGrp.position); gizmoGrp.scale.setScalar(d * 0.22) }
    renderer.render(scene, cam)
  }
  loop(); resizeCarEditor()
}
export function resizeCarEditor() {
  if (!ready) return
  const r = $('cview').getBoundingClientRect(); if (!r.width) return
  renderer.setSize(r.width, r.height); cam.aspect = r.width / r.height; cam.updateProjectionMatrix()
}
