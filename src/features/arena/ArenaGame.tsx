import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type * as T from 'three'
import { useAuth } from '../auth/AuthProvider'
import { useFocusMode } from '../koins/focusMode'
import { setSfx, sfxOn } from '../cars/race/sfx'
import { GEAR, GOAL, teamsFor, type Level, type Mode, type Unit } from './arena'
import { ladeMenschen } from '../cars/race/menschDaten'
import { TEAM, buildArena, type View } from './arenaMesh'
import Lobby from './Lobby'
import { openArena, type ArenaNet } from './arenaNet'
import { snd } from './arenaSfx'
import { Match, cfgOf, readCfg, type Cfg, type Ctl, type Fx } from './match'

const INFO: Record<Mode, { title: string; line: string; icon: string; rules: string[] }> = {
  paintball: { title: 'Paintball', line: 'Farbkugeln, Deckungen, zwei Teams', icon: '🎨', rules: ['Ein Treffer und du bist kurz draußen', 'Kugeln fliegen im Bogen: weit weg etwas höher zielen', 'Du spielst mit dem Marker der Halle, deine Waffen bleiben im Spind'] },
  lasertag: { title: 'Lasertag', line: 'Nebel, Neon und Phaser', icon: '🔆', rules: ['Deine Weste hält drei Treffer aus', 'Der Strahl trifft sofort und genau', 'Du spielst mit dem Phaser der Halle, deine Waffen bleiben im Spind'] },
}
const SKEY = 'vt-arena', stats = (): { g: number; w: number; t: number } => { try { return { g: 0, w: 0, t: 0, ...(JSON.parse(localStorage.getItem(SKEY) ?? '{}') as object) } } catch { return { g: 0, w: 0, t: 0 } } }
interface Hud { a: number; b: number; time: number; ammo: number; load: number; life: number; out: number; safe: number; count: number; over: boolean }
const HUD0: Hud = { a: 0, b: 0, time: 300, ammo: 0, load: 0, life: 1, out: 0, safe: 0, count: 0, over: false }

/** Paintball- und Lasertag-Halle: Umkleide (Einstellungen, Mitspieler), dann die Runde im Vollbild */
export default function ArenaGame({ mode }: { mode: Mode }) {
  const { user, displayName } = useAuth(), me = user?.id ?? 'ich', name = displayName || 'Du', I = INFO[mode], C = TEAM[mode]
  const [size, setSize] = useState(3), [lv, setLv] = useState<Level>('mittel'), [online, setOnline] = useState(false), [cfg, setCfg] = useState<Cfg | null>(null), [people, setPeople] = useState<Array<{ id: string; name: string; play: boolean; ready: boolean }>>([]), [ready, setReady] = useState(false), [ein, setEin] = useState(0), [running, setRunning] = useState(false), [st, setSt] = useState(stats)
  const net = useRef<ArenaNet | null>(null), recv = useRef<((e: string, p: Record<string, unknown>, f: string) => void) | null>(null), cfgRef = useRef(cfg), want = useRef(false); cfgRef.current = cfg
  const seen = useRef(new Map<string, { name: string; at: number; play: boolean; ready: boolean }>()), readyRef = useRef(ready); readyRef.current = ready
  // Offener Raum: alle zwei Sekunden melden, wer in der Umkleide ist
  useEffect(() => {
    if (!online) return
    const list = seen.current; list.clear()
    const n = (net.current = openArena(mode, me, (e, p, from) => {
      if (e === 'l') { list.set(from, { name: String(p.n ?? 'Spieler').slice(0, 24), at: Date.now(), play: p.g === 1, ready: p.r === 1 }); return }
      if (e === 'x') { list.delete(from); recv.current?.('x', p, from); return }
      if (e === 'w' && !cfgRef.current) { const c = readCfg(p.c); if (!c || p.o) { setRunning(false); return } setRunning(true); if (c.seats.some((s) => s[0] === me) && (want.current || Number(p.t) > 297)) { want.current = false; cfgRef.current = c; setCfg(c); window.setTimeout(() => recv.current?.('w', p, from), 0) } return }
      recv.current?.(e, p, from)
    }))
    const say = () => { n.send('l', { n: name, g: cfgRef.current ? 1 : 0, r: readyRef.current ? 1 : 0 }); const t = Date.now(); for (const [id, q] of list) if (t - q.at > 7000) list.delete(id); setPeople([...list].map(([id, q]) => ({ id, name: q.name, play: q.play, ready: q.ready }))); if (![...list.values()].some((q) => q.play)) setRunning(false) }
    const a = window.setTimeout(say, 600), it = window.setInterval(say, 2000)
    return () => { window.clearTimeout(a); window.clearInterval(it); n.close(); net.current = null; setPeople([]) }
  }, [online, mode, me, name])
  const start = () => { const hum = [{ id: me, name }, ...(online ? people.filter((p) => !p.play) : [])]; setCfg(cfgOf(teamsFor(hum, Math.max(size, Math.ceil(hum.length / 2)), mode), mode, lv, me)) }
  // Sind alle bereit, zählt es herunter; starten tut es das Gerät mit der kleinsten Kennung
  const wartend = people.filter((p) => !p.play), alle = online && !cfg && !running && ready && wartend.length > 0 && wartend.every((p) => p.ready), startRef = useRef(start); startRef.current = start
  useEffect(() => { if (!online) setReady(false) }, [online])
  useEffect(() => { net.current?.send('l', { n: name, g: cfgRef.current ? 1 : 0, r: ready ? 1 : 0 }) }, [ready, name])
  const chef = wartend.every((p) => me < p.id)
  useEffect(() => { if (!alle) { setEin(0); return } setEin(5); const it = window.setInterval(() => setEin((n) => { if (n === 1) { window.clearInterval(it); setReady(false); if (chef) window.setTimeout(() => startRef.current(), 0) } return Math.max(0, n - 1) }), 1000); return () => window.clearInterval(it) }, [alle, chef])
  const join = () => { want.current = true; net.current?.send('j', { n: name }) }
  const done = useCallback((m: Match) => { const u = m.self, s = m.score, o = stats(), n = { g: o.g + 1, w: o.w + (u && s[u.team] > s[u.team ? 0 : 1] ? 1 : 0), t: o.t + (u?.tags ?? 0) }; try { localStorage.setItem(SKEY, JSON.stringify(n)) } catch { /* egal */ } setSt(n) }, [])
  if (cfg) return <Round key={cfg.host + cfg.seats.map((s) => s[0]).join()} cfg={cfg} me={me} net={online ? net.current : null} bind={(f) => { recv.current = f }} onDone={done} onLeave={() => { recv.current = null; if (online) net.current?.send('x', {}); setCfg(null) }} />
  const chip = (on: boolean) => `min-h-[48px] rounded-xl border px-4 text-sm font-bold transition active:scale-95 ${on ? 'border-white/60 bg-white/20 text-white' : 'border-white/10 bg-black/30 text-slate-300 hover:bg-white/10'}`
  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-3xl p-6 sm:p-8" style={{ background: mode === 'paintball' ? 'linear-gradient(115deg,#c2410c,#7c2d12 45%,#1e3a8a)' : 'linear-gradient(115deg,#86198f,#2e1065 50%,#115e59)' }}>
        <span className="absolute -right-3 -top-6 text-[9rem] opacity-25" aria-hidden>{I.icon}</span><h1 className="relative text-3xl font-black italic sm:text-5xl">{I.title}</h1><p className="relative mt-1 text-white/85">{I.line}</p>
        <p className="relative mt-3 text-sm font-bold text-white/80">{st.g ? `${st.g} Runden · ${st.w} Siege · ${st.t} Treffer` : `Wer zuerst ${GOAL} Treffer hat, gewinnt. Eine Runde dauert höchstens 5 Minuten.`}</p>
      </div>
      {online && <div className="space-y-3"><Lobby mode={mode} leute={[{ id: me, name: `${name} (du)`, bereit: ready, spielt: false }, ...people.map((p) => ({ id: p.id, name: p.name, bereit: p.ready, spielt: p.play }))]} />
        <div className="flex flex-wrap items-center gap-3"><p className="min-w-0 flex-1 text-sm font-bold text-slate-200" role="status">{ein > 0 ? `Alle bereit! Los geht es in ${ein} …` : running ? 'Gerade läuft eine Runde. Du kannst einsteigen.' : people.length ? `${people.length + 1} Leute sind da: ${[ready ? 'du' : '', ...people.filter((p) => p.ready).map((p) => p.name)].filter(Boolean).length} bereit` : 'Noch bist du allein. Sobald jemand kommt, siehst du ihn hier.'}</p>
          {!running && people.length > 0 && <button type="button" aria-pressed={ready} onClick={() => setReady(!ready)} className={`min-h-[48px] rounded-xl px-6 font-black ${ready ? 'bg-emerald-600 text-white' : 'bg-white text-slate-950'}`}>{ready ? 'Bereit ✓' : 'Ich bin bereit'}</button>}</div></div>}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="glass space-y-4 p-5"><h2 className="font-black">Deine Runde</h2>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Gegner"><button type="button" aria-pressed={!online} onClick={() => setOnline(false)} className={chip(!online)}>🤖 Gegen Bots</button><button type="button" aria-pressed={online} onClick={() => setOnline(true)} className={chip(online)}>👥 Mit Mitspielern</button></div>
          <div><p className="mb-2 text-sm text-slate-300">Spieler je Team</p><div className="grid grid-cols-5 gap-2">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-pressed={size === n} onClick={() => setSize(n)} className={chip(size === n).replace('px-4', 'px-1')}>{n}</button>)}</div></div>
          <div><p className="mb-2 text-sm text-slate-300">Bots</p><div className="grid grid-cols-3 gap-2">{(['leicht', 'mittel', 'schwer'] as const).map((l) => <button key={l} type="button" aria-pressed={lv === l} onClick={() => setLv(l)} className={chip(lv === l).replace('px-4', 'px-1')}>{l[0].toUpperCase() + l.slice(1)}</button>)}</div></div>
          {running && online ? <button type="button" onClick={join} className="btn-primary w-full">In die laufende Runde einsteigen</button> : <button type="button" onClick={start} className="btn-primary w-full">{online && people.some((p) => !p.play) ? `Mit ${people.filter((p) => !p.play).length + 1} Leuten starten` : 'Runde starten'}</button>}
        </section>
        <section className="glass space-y-3 p-5">{online ? <><h2 className="font-black">In der Umkleide</h2><ul className="space-y-2"><li className="rounded-xl bg-white/10 px-3 py-2 text-sm font-bold">{name} (du)</li>{people.map((p) => <li key={p.id} className="flex rounded-xl bg-white/5 px-3 py-2 text-sm font-bold"><span className="flex-1">{p.name}</span><span className="text-xs text-slate-300">{p.play ? 'spielt gerade' : 'bereit'}</span></li>)}</ul><p className="text-xs text-slate-300">Freunde öffnen einfach auch {I.title} und wählen „Mit Mitspielern“. Freie Plätze füllen Bots.</p></> : <><h2 className="font-black">So geht es</h2><ul className="space-y-2 text-sm text-slate-200">{I.rules.map((r) => <li key={r} className="rounded-xl bg-white/5 px-3 py-2">{r}</li>)}</ul></>}
          <div className="flex gap-2 text-xs font-bold">{C.map((c) => <span key={c.name} className="rounded-full px-3 py-1" style={{ background: `${c.css}33`, color: c.css }}>Team {c.name}</span>)}</div></section>
      </div>
    </div>
  )
}

function Round({ cfg, me, net, bind, onDone, onLeave }: { cfg: Cfg; me: string; net: ArenaNet | null; bind: (f: (e: string, p: Record<string, unknown>, from: string) => void) => void; onDone: (m: Match) => void; onLeave: () => void }) {
  const box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), [hud, setHud] = useState<Hud>(HUD0), [feed, setFeed] = useState<Array<{ k: number; a: string; ac: string; b: string; bc: string }>>([]), [table, setTable] = useState<Unit[]>([]), [locked, setLocked] = useState(false), [ready, setReady] = useState(0), [sound, setSound] = useState(sfxOn), [hitK, setHitK] = useState(0), [hurtK, setHurtK] = useState(0), [err, setErr] = useState(false)
  const [neu, setNeu] = useState<{ k: number; t: string; c: string } | null>(null)
  const touch = useRef(typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches).current, mode = cfg.mode, C = TEAM[mode], ctl = useRef<Ctl>({ f: 0, s: 0, run: false, jump: false, low: false, fire: false, load: false, h: 0, p: 0 }), zoom = useRef(false), stick = useRef<HTMLDivElement>(null), leave = useRef(onLeave), doneRef = useRef(onDone); leave.current = onLeave; doneRef.current = onDone
  useFocusMode(!hud.over)
  useEffect(() => {
    let dead = false, raf = 0, stop = () => {}
    void Promise.all([import('three'), ladeMenschen()]).then(([THREE]) => {
      if (dead || !cv.current || !box.current) return
      const c = ctl.current, lite = touch, view: View = buildArena(THREE, mode, lite); let gl: T.WebGLRenderer
      try { gl = new THREE.WebGLRenderer({ canvas: cv.current, antialias: !lite, powerPreference: 'high-performance' }) } catch { setErr(true); return }
      gl.shadowMap.enabled = !lite; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = mode === 'paintball' ? 1.05 : 1.25
      let ratio = Math.min(devicePixelRatio || 1, lite ? 1.5 : 2)
      const fit = () => { const r = box.current?.getBoundingClientRect(); if (!r || !r.width) return; gl.setPixelRatio(ratio); gl.setSize(r.width, r.height, false); view.camera.aspect = r.width / r.height; view.camera.updateProjectionMatrix() }
      fit(); const ro = new ResizeObserver(fit); ro.observe(box.current)
      const dist = (x: number, z: number) => { const s = match.self; return s ? Math.hypot(x - s.x, z - s.z) : 10 }; let key = 0, low = 0, bob = 0, count = net && cfg.host !== me ? 0 : 3.2, beep = 4, slow = 0, last = 0, uiT = 0, ended = false, leute: Map<string, string> | null = null, neuT = 0
      const fx: Fx = {
        shot: (u, x, y, z, dx, dy, dz, len) => { view.shot(u, x, y, z, dx, dy, dz, len, u.id === me); snd(mode === 'paintball' ? 'pop' : 'zap', u.id === me ? 0 : dist(x, z) + 4) },
        splat: (x, y, z, nx, ny, nz, t) => { view.splat(x, y, z, nx, ny, nz, t); snd(mode === 'paintball' ? 'splat' : 'spark', dist(x, z) + 3) }, body: (u, x, y, z, t) => { view.body(u, x, y, z, t); snd('splat', dist(x, z)) },
        out: (u, by) => { snd('out', u.id === me ? 0 : dist(u.x, u.z) + 6); const e = { k: key++, a: by?.name ?? '', ac: C[by?.team ?? 0].css, b: u.name, bc: C[u.team].css }; setFeed((l) => [...l.slice(-3), e]); window.setTimeout(() => { if (!dead) setFeed((l) => l.filter((q) => q.k !== e.k)) }, 4500) },
        back: (u) => { view.clean(u.id); if (u.id === me) { c.h = u.h; c.p = 0 } }, hurt: () => { setHurtK((k) => k + 1); snd('hurt') }, tagged: () => { setHitK((k) => k + 1); snd('hit') }, dry: () => snd('dry'), load: () => snd('load'),
      }
      const match = new Match(cfg, me, fx, net ? net.send : null, 5); bind((e, p, from) => { if (e === 'j') match.join(from, String(p.n ?? 'Spieler')); else if (e === 'x') match.leave(from); else match.recv(e, p, from) }); if (net && match.hosting) match.world()
      c.h = match.self?.h ?? 0; c.p = 0
      const frame = (now: number, dt: number) => {
        if (count > 0) { count -= dt; const n = Math.ceil(count - 0.2); if (n < beep) { beep = n; if (n > 0) snd('beep'); else if (n === 0) snd('start') } }
        match.rate = net?.direct() ? 15 : 5; const go = count <= 0.2 && !match.over
        match.step(go || match.over ? dt : 0, go ? c : { ...c, f: 0, s: 0, fire: false, jump: false })
        const s = match.self, spec = null; low += ((c.low ? 1 : 0) - low) * Math.min(1, dt * 12); if (s) { if (count > 0) { s.h = c.h; s.p = c.p } bob += dt * s.v * 1.9 }
        view.frame({ units: match.units, balls: match.balls, me, dt, now, low, bob, load: match.loading > 0 ? 1 - match.loading / GEAR[mode].reload : 0, zoom: zoom.current && !!s && s.life > 0, spec }); c.load = false
        if (now - uiT > 90) {
          const da = new Map(match.units.filter((u) => !u.bot && u.id !== me).map((u) => [u.id, u] as const)); if (leute) { for (const [id, u] of da) if (!leute.has(id)) { snd('start'); neuT = now; setNeu({ k: now, t: `${u.name} ist dabei!`, c: C[u.team].css }) } for (const [id, n] of leute) if (!da.has(id)) { neuT = now; setNeu({ k: now, t: `${n} ist gegangen`, c: '#94a3b8' }) } } leute = new Map([...da].map(([id, u]) => [id, u.name])); if (now - neuT > 3600 && neuT) { neuT = 0; setNeu(null) }
        }
        if (now - uiT > 90) { uiT = now; const [a, b] = match.score; setHud((o) => { const n: Hud = { a, b, time: Math.ceil(match.time), ammo: match.ammo, load: match.loading > 0 ? Math.round((1 - match.loading / GEAR[mode].reload) * 20) / 20 : 0, life: s?.life ?? 0, out: Math.ceil(s && s.life <= 0 ? s.out : 0), safe: s && s.safe > 0 && s.life > 0 ? 1 : 0, count: count > 0.2 ? Math.ceil(count - 0.2) : 0, over: match.over }; return JSON.stringify(n) === JSON.stringify(o) ? o : n }) }
        if (match.over && !ended) { ended = true; setTable([...match.units].sort((p, q) => q.tags - p.tags || p.outs - q.outs)); if (document.pointerLockElement) document.exitPointerLock(); snd('win'); doneRef.current(match) }
      }
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop); const raw = last ? (now - last) / 1000 : 0.016, dt = Math.min(0.05, raw); last = now; frame(now, dt); gl.render(view.scene, view.camera)
        // zu langsam: erst Auflösung, dann Schatten herunter
        if (document.visibilityState === 'visible' && raw < 0.5) { slow = Math.max(0, slow + (raw > 0.024 ? 1 : -0.6)); if (slow > 70) { slow = 0; if (ratio > 0.8) { ratio = Math.max(0.75, ratio * 0.8); fit() } else if (gl.shadowMap.enabled) { gl.shadowMap.enabled = false; view.scene.traverse((o) => { const m = (o as T.Mesh).material as T.Material | undefined; if (m && !Array.isArray(m)) m.needsUpdate = true }) } } }
      }
      if (import.meta.env.DEV) (window as unknown as { __arena?: unknown }).__arena = { match, view, gl, frame, c, stop: () => cancelAnimationFrame(raf), go: () => { count = 0 } }
      gl.compile(view.scene, view.camera); setReady(1); raf = requestAnimationFrame(loop)

      // ── Steuerung ──
      const canvas = cv.current, down = new Set<string>()
      const keys = () => { c.f = (down.has('KeyW') || down.has('ArrowUp') ? 1 : 0) - (down.has('KeyS') || down.has('ArrowDown') ? 1 : 0); c.s = (down.has('KeyD') || down.has('ArrowRight') ? 1 : 0) - (down.has('KeyA') || down.has('ArrowLeft') ? 1 : 0); c.run = down.has('ShiftLeft') || down.has('ShiftRight'); c.jump = down.has('Space'); c.low = down.has('KeyC') || down.has('ControlLeft') }
      const kd = (e: KeyboardEvent) => { if (e.metaKey || match.over) return; if (/^(Key[WASDCR]|Arrow|Shift|Space|ControlLeft)/.test(e.code)) { e.preventDefault(); e.stopPropagation() } if (e.code === 'KeyR') c.load = true; down.add(e.code); keys() }, ku = (e: KeyboardEvent) => { down.delete(e.code); keys() }, blur = () => { down.clear(); keys(); c.fire = false }
      const look = (dx: number, dy: number, k: number) => { const z = zoom.current ? 0.55 : 1; c.h -= dx * k * z; c.p = Math.max(-1.45, Math.min(1.45, c.p - dy * k * z)) }
      const isLock = () => document.pointerLockElement === canvas, lock = () => { setLocked(isLock()); if (!isLock()) { c.fire = false; zoom.current = false } }
      const md = (e: MouseEvent) => { if (touch) return; if (!isLock()) { if (e.target === canvas && !match.over) { const r = canvas.requestPointerLock?.() as unknown as Promise<void> | undefined; r?.catch?.(() => undefined) } return } if (e.button === 0) c.fire = true; if (e.button === 2) zoom.current = true }, mu = (e: MouseEvent) => { if (e.button === 0) c.fire = false; if (e.button === 2) zoom.current = false }, mm = (e: MouseEvent) => { if (isLock() && Math.abs(e.movementX) < 400) look(e.movementX, e.movementY, 0.0023) }, cm = (e: Event) => e.preventDefault()
      // Touch: linke Hälfte = laufen, rechte Hälfte = umsehen
      const ps = new Map<number, { l: boolean; x: number; y: number; ox: number; oy: number }>()
      const pd = (e: PointerEvent) => { if (e.pointerType === 'mouse') return; const r = canvas.getBoundingClientRect(), l = e.clientX - r.left < r.width * 0.45; if (l && [...ps.values()].some((q) => q.l)) return; canvas.setPointerCapture(e.pointerId); ps.set(e.pointerId, { l, x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY }); if (l && stick.current) { stick.current.style.left = `${e.clientX - r.left}px`; stick.current.style.top = `${e.clientY - r.top}px`; stick.current.style.opacity = '1' } }
      const pm = (e: PointerEvent) => { const q = ps.get(e.pointerId); if (!q) return; if (q.l) { const dx = (e.clientX - q.ox) / 52, dy = (e.clientY - q.oy) / 52, n = Math.max(1, Math.hypot(dx, dy)); c.s = dx / n; c.f = -dy / n; c.run = Math.hypot(dx, dy) > 0.92 && c.f > 0.4; const k = stick.current?.firstElementChild as HTMLElement | null; if (k) k.style.transform = `translate(${(dx / n) * 40}px,${(dy / n) * 40}px)` } else look(e.clientX - q.x, e.clientY - q.y, 0.0062); q.x = e.clientX; q.y = e.clientY }
      const pu = (e: PointerEvent) => { const q = ps.get(e.pointerId); ps.delete(e.pointerId); if (q?.l) { c.f = c.s = 0; c.run = false; if (stick.current) { stick.current.style.opacity = '0.35'; const k = stick.current.firstElementChild as HTMLElement | null; if (k) k.style.transform = '' } } }
      window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true); window.addEventListener('blur', blur); document.addEventListener('pointerlockchange', lock); window.addEventListener('mousedown', md); window.addEventListener('mouseup', mu); window.addEventListener('mousemove', mm); canvas.addEventListener('contextmenu', cm); canvas.addEventListener('pointerdown', pd); canvas.addEventListener('pointermove', pm); canvas.addEventListener('pointerup', pu); canvas.addEventListener('pointercancel', pu)
      stop = () => { window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); window.removeEventListener('blur', blur); document.removeEventListener('pointerlockchange', lock); window.removeEventListener('mousedown', md); window.removeEventListener('mouseup', mu); window.removeEventListener('mousemove', mm); if (isLock()) document.exitPointerLock(); ro.disconnect(); cancelAnimationFrame(raf); view.dispose(); gl.dispose(); gl.forceContextLoss() }
    }).catch(() => { if (!dead) setErr(true) })
    return () => { dead = true; stop() }
    // eine Runde = ein Aufbau
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const hold = (k: 'fire' | 'jump' | 'low', tog = false) => tog ? { onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); ctl.current[k] = !ctl.current[k]; e.currentTarget.classList.toggle('bg-white/50', ctl.current[k]) } } : { onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); ctl.current[k] = true }, onPointerUp: () => { ctl.current[k] = false }, onPointerCancel: () => { ctl.current[k] = false } }
  const my = cfg.seats.find((s) => s[0] === me)?.[2] ?? 0, sc = [hud.a, hud.b], won = sc[my] > sc[my ? 0 : 1], even = hud.a === hud.b, btn = 'grid place-items-center rounded-full border border-white/40 bg-black/40 text-sm font-black text-white select-none touch-none active:bg-white/40'
  return createPortal(
    <div ref={box} className="fixed inset-0 z-[80] select-none overflow-hidden bg-black text-white" role="dialog" aria-label={INFO[mode].title} style={{ overscrollBehavior: 'none' }}>
      <canvas ref={cv} className="absolute inset-0 h-full w-full touch-none" />
      {hurtK > 0 && <div key={`h${hurtK}`} className="arena-hurt pointer-events-none absolute inset-0" style={{ '--c': C[my ? 0 : 1].css } as React.CSSProperties} />}
      {/* Punkte und Zeit */}
      <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center"><div className="flex items-stretch overflow-hidden rounded-2xl bg-black/60 font-black tabular-nums shadow-xl"><span className="min-w-[64px] px-4 py-2 text-center text-2xl" style={{ background: `${C[0].css}cc` }}>{hud.a}</span><span className="px-4 py-2 text-center"><span className="block text-lg leading-tight">{Math.floor(hud.time / 60)}:{String(hud.time % 60).padStart(2, '0')}</span><span className="block text-[10px] font-bold text-white/70">bis {GOAL}</span></span><span className="min-w-[64px] px-4 py-2 text-center text-2xl" style={{ background: `${C[1].css}cc`, color: mode === 'lasertag' ? '#04211f' : undefined }}>{hud.b}</span></div></div>
      <ul className="pointer-events-none absolute right-3 top-20 space-y-1 text-right text-sm font-bold sm:top-3">{feed.map((f) => <li key={f.k} className="rounded-lg bg-black/55 px-2 py-1"><span style={{ color: f.ac }}>{f.a}</span> ▸ <span style={{ color: f.bc }}>{f.b}</span></li>)}</ul>
      {neu && <p key={neu.k} role="status" className="arena-neu pointer-events-none absolute left-1/2 top-24 rounded-2xl bg-black/75 px-6 py-3 text-xl font-black" style={{ color: neu.c }}>{neu.t}</p>}
      {/* Fadenkreuz */}
      {hud.life > 0 && !hud.over && <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"><span className="block h-1.5 w-1.5 rounded-full" style={{ background: C[my].css, boxShadow: '0 0 0 1.5px #000a' }} />{[0, 90, 180, 270].map((a) => <span key={a} className="absolute left-1/2 top-1/2 h-0.5 w-2.5 bg-white/90 shadow" style={{ transform: `rotate(${a}deg) translateX(9px)`, transformOrigin: '0 50%' }} />)}{hitK > 0 && <span key={hitK} className="arena-hit absolute left-1/2 top-1/2 text-3xl font-black">✕</span>}</div>}
      {/* Munition und Weste */}
      {hud.life > 0 && !hud.over && <div className={`pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-2xl bg-black/55 px-4 py-2 text-center font-black tabular-nums ${touch ? 'top-20' : 'bottom-4'}`}><span className="text-2xl">{hud.load ? 'Lädt' : hud.ammo}</span>{!hud.load && <span className="text-sm text-white/60"> / {GEAR[mode].mag}</span>}<span className="mt-1 block h-1 w-28 overflow-hidden rounded bg-white/20"><span className="block h-full" style={{ width: `${(hud.load || hud.ammo / GEAR[mode].mag) * 100}%`, background: C[my].css }} /></span>{mode === 'lasertag' && <span className="mt-1.5 flex justify-center gap-1" aria-label={`Weste: ${hud.life} von 3`}>{[1, 2, 3].map((i) => <span key={i} className="h-2 w-7 rounded" style={{ background: i <= hud.life ? C[my].css : '#fff3' }} />)}</span>}{hud.safe > 0 && <span className="mt-1 block text-xs text-emerald-300">kurz geschützt</span>}</div>}
      {hud.out > 0 && !hud.over && <div className="pointer-events-none absolute inset-0 grid place-items-center bg-black/45"><div className="text-center"><p className="text-4xl font-black italic">{mode === 'paintball' ? 'Getroffen!' : 'Weste aus!'}</p><p className="mt-1 text-lg font-bold">Zurück im Spiel in {hud.out}</p></div></div>}
      {hud.count > 0 && ready > 0 && <div className="pointer-events-none absolute inset-0 grid place-items-center"><div className="text-center"><p className="text-xl font-bold" style={{ color: C[my].css }}>Du bist im Team {C[my].name}</p><p key={hud.count} className="arena-count text-8xl font-black italic">{hud.count}</p></div></div>}
      {!ready && <div className="absolute inset-0 grid place-items-center bg-slate-950"><p className="text-lg font-bold">{err ? 'Die 3D-Ansicht startet auf diesem Gerät nicht.' : 'Die Halle wird vorbereitet …'}</p></div>}
      {!touch && ready > 0 && !locked && !hud.over && <div className="pointer-events-none absolute inset-x-0 bottom-28 text-center"><p className="mx-auto w-fit rounded-2xl bg-black/70 px-5 py-3 text-sm font-bold">Klick ins Bild zum Spielen<span className="mt-1 block text-xs font-semibold text-white/75">WASD laufen · Shift rennen · Leertaste springen · C ducken · R nachladen · rechte Maustaste zielen · Esc Maus frei</span></p></div>}
      <div className="absolute left-3 top-3 flex gap-2"><button type="button" onClick={onLeave} className="min-h-[44px] rounded-xl bg-black/60 px-4 text-sm font-bold hover:bg-rose-600">Verlassen</button><button type="button" aria-label={sound ? 'Ton aus' : 'Ton an'} onClick={() => { setSfx(!sound); setSound(!sound) }} className="min-h-[44px] w-11 rounded-xl bg-black/60">{sound ? '🔊' : '🔇'}</button></div>
      {touch && !hud.over && <>
        <div ref={stick} className="pointer-events-none absolute left-24 top-[72%] h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/40 bg-black/25 opacity-35"><div className="absolute left-1/2 top-1/2 -ml-6 -mt-6 h-12 w-12 rounded-full bg-white/60" /></div>
        <button type="button" aria-label="Schießen" {...hold('fire')} className={`${btn} absolute bottom-20 right-6 h-24 w-24 text-3xl`} style={{ background: `${C[my].css}99` }}>{INFO[mode].icon}</button>
        <button type="button" {...hold('jump')} className={`${btn} absolute bottom-48 right-4 h-14 w-14`}>Hoch</button><button type="button" {...hold('low', true)} className={`${btn} absolute bottom-6 right-32 h-14 w-14`}><span className="text-xs">Ducken</span></button><button type="button" onPointerDown={(e) => { e.preventDefault(); ctl.current.load = true }} className={`${btn} absolute bottom-24 right-36 h-14 w-14`}>Laden</button><button type="button" onPointerDown={(e) => { e.preventDefault(); zoom.current = !zoom.current }} className={`${btn} absolute bottom-48 right-24 h-14 w-14`}>Zoom</button>
      </>}
      {hud.over && <div className="absolute inset-0 grid place-items-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"><div className="w-full max-w-lg rounded-3xl border border-white/15 bg-slate-950/90 p-6 text-center">
        <h2 className="text-4xl font-black italic" style={{ color: even ? '#fff' : won ? '#4ade80' : '#fb7185' }}>{even ? 'Unentschieden' : won ? 'Gewonnen!' : 'Verloren'}</h2><p className="mt-1 text-2xl font-black tabular-nums"><span style={{ color: C[0].css }}>{hud.a}</span> : <span style={{ color: C[1].css }}>{hud.b}</span></p>
        <table className="mt-4 w-full text-sm"><thead className="text-xs text-slate-400"><tr><th className="text-left font-semibold">Name</th><th className="font-semibold">Treffer</th><th className="font-semibold">Draußen</th></tr></thead><tbody>{table.map((u) => <tr key={u.id} className={u.id === me ? 'bg-white/10 font-black' : ''}><td className="rounded-l-lg px-2 py-1.5 text-left" style={{ color: C[u.team].css }}>{u.name}</td><td className="tabular-nums">{u.tags}</td><td className="rounded-r-lg tabular-nums">{u.outs}</td></tr>)}</tbody></table>
        <button type="button" autoFocus onClick={onLeave} className="btn-primary mt-5 w-full">Zurück in die Umkleide</button></div></div>}
    </div>, document.body)
}
