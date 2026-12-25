import { useEffect, useRef, useState } from 'react'
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'
import { gameClientFor, slotForKey, whenGameDbsReady } from '../../../lib/gameRealtime'
import type { OgView } from '../../../services/online'
import { SEAT_COLORS } from '../ludoBoard'
import { BODY_H, EYE, MAX_HIT_DMG, RESPAWN_S, SHOT_DAMAGE, SPAWNS, SPEED, WEAPONS, collide, lookDir, makeBoxes, pelletDirs, shoot, timeLeft } from './engine'

interface Props {
  view: OgView
  /** Punktestand melden (final = Spielende). */
  onReport: (scores: Record<string, number>, final: boolean) => void
}

interface Remote { id: string; name: string; seat: number; x: number; z: number; yaw: number; hp: number; alive: boolean; hidden: boolean; tx: number; tz: number; vx: number; vz: number; pt: number; mesh?: import('three').Object3D }

/** Sichtfeld beim Zielen: Scharfschütze starkes Zoom, andere leicht. */
const zoomFov = (w: number) => (WEAPONS[w]?.id === 'sniper' ? 16 : 55)

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** Falsche „Lern-Seite“, die sofort alles überdeckt (Panic-Button). */
function FakePage({ onBack }: { onBack: () => void }) {
  const words = [['the apple', 'der Apfel'], ['to remember', 'sich erinnern'], ['the neighbour', 'der Nachbar'], ['to borrow', 'ausleihen'], ['the weather', 'das Wetter'], ['although', 'obwohl']]
  return (
    <div className="fixed inset-0 z-[10000] overflow-auto bg-white p-6 text-slate-900" role="document">
      <div className="mx-auto max-w-xl">
        <h1 className="text-2xl font-bold">Vokabeln – Unit 4 üben</h1>
        <p className="mt-1 text-sm text-slate-500">Übersetze die Wörter. Runde 2 von 3</p>
        <ul className="mt-5 space-y-3">
          {words.map(([en, de]) => (
            <li key={en} className="flex items-center gap-3 border-b border-slate-200 pb-2">
              <span className="w-1/2 font-medium">{en}</span>
              <input aria-label={`Übersetzung von ${en}`} defaultValue="" placeholder={de.slice(0, 1) + '…'} className="w-1/2 rounded border border-slate-300 px-2 py-1" />
            </li>
          ))}
        </ul>
        <p className="mt-6 text-xs text-slate-400">
          <button type="button" onClick={onBack} className="cursor-default select-none text-slate-300 hover:text-slate-400">zurück</button>
        </p>
      </div>
    </div>
  )
}

/** 3D-Online-Shooter: Ego-Perspektive, Hitscan, 2–4 Personen. Bewegung/Schüsse laufen als Broadcast über die Spiel-Datenbanken. */
export default function ShooterGame({ view, onReport }: Props) {
  const mount = useRef<HTMLDivElement>(null)
  const panicRef = useRef(false)
  const [hitFlash, setHitFlash] = useState(0)
  const [weapon, setWeapon] = useState(0)
  const weaponRef = useRef(0)
  const cycleWeapon = useRef<(d: number) => void>(() => undefined)
  const mouseHeld = useRef(false)
  const aimRef = useRef(false)
  const [aiming, setAiming] = useState(false)
  const setAim = useRef<(on: boolean) => void>(() => undefined)
  const joy = useRef({ x: 0, y: 0 })
  const look = useRef({ dx: 0, dy: 0 })
  const fireHeld = useRef(false)
  const touch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
  const [panic, setPanic] = useState(false)
  const [hud, setHud] = useState({ hp: 100, alive: true, left: 0, scores: {} as Record<string, number>, locked: !!touch, respawn: 0 })
  const report = useRef(onReport)
  report.current = onReport

  const me = view.me
  const mySeat = me.seat ?? 0
  const players = view.players.filter((p) => p.seat !== null && p.join_state === 'joined')

  function togglePanic(on: boolean) {
    panicRef.current = on
    setPanic(on)
    if (on) document.exitPointerLock?.()
    document.title = on ? 'Vokabeltrainer' : document.title
  }

  useEffect(() => {
    if (!mount.current) return
    const host = mount.current
    let dead = false
    let raf = 0
    let ch: RealtimeChannel | null = null
    let client: SupabaseClient | null = null
    const cleanups: Array<() => void> = []

    void (async () => {
      const THREE = await import('three')
      if (dead) return
      const boxes = makeBoxes(view.id)
      const t0 = Number(view.state && (view.state as unknown as { t0?: number }).t0) || Date.now()
      const minutes = Number((view.state as unknown as { minutes?: number }).minutes) || 5
      const toWin = Number((view.state as unknown as { to_win?: number }).to_win) || 10

      const scene = new THREE.Scene()
      scene.background = new THREE.Color(0x0b1226)
      scene.fog = new THREE.Fog(0x0b1226, 15, 70)
      const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 120)
      camera.rotation.order = 'YXZ'
      const renderer = new THREE.WebGLRenderer({ antialias: true })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      host.appendChild(renderer.domElement)
      renderer.domElement.style.width = '100%'
      renderer.domElement.style.height = '100%'
      renderer.domElement.style.display = 'block'
      const resize = () => { const w = host.clientWidth || 800; const h = host.clientHeight || 500; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix() }
      resize()
      const ro = new ResizeObserver(resize)
      ro.observe(host)

      scene.add(new THREE.HemisphereLight(0xbcd2ff, 0x1a2036, 1.1))
      const sun = new THREE.DirectionalLight(0xffffff, 1.2)
      sun.position.set(10, 30, 8)
      scene.add(sun)
      // Prozedurale Texturen (Canvas): Betonboden mit Fugen, Ziegelwand, Kisten mit Rahmen
      const rnd = (() => { let a = 12345; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296 } })()
      const mkTex = (size: number, draw: (g: CanvasRenderingContext2D, n: number) => void, rx: number, ry: number) => {
        const c = document.createElement('canvas'); c.width = size; c.height = size
        const g = c.getContext('2d')
        if (g) draw(g, size)
        const t = new THREE.CanvasTexture(c)
        t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry)
        t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
        t.colorSpace = THREE.SRGBColorSpace
        return t
      }
      const noise = (g: CanvasRenderingContext2D, n: number, count: number, a: number) => {
        for (let i = 0; i < count; i++) { const v = Math.floor(rnd() * 255); g.fillStyle = `rgba(${v},${v},${v},${a})`; g.fillRect(rnd() * n, rnd() * n, 1 + rnd() * 2, 1 + rnd() * 2) }
      }
      const floorTex = mkTex(256, (g, n) => {
        g.fillStyle = '#2a3350'; g.fillRect(0, 0, n, n); noise(g, n, 2600, 0.07)
        g.strokeStyle = '#141a2c'; g.lineWidth = 3; g.strokeRect(0, 0, n, n)
        g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1; g.strokeRect(3, 3, n - 6, n - 6)
      }, 30, 30)
      const wallTex = mkTex(256, (g, n) => {
        g.fillStyle = '#3a4466'; g.fillRect(0, 0, n, n)
        const bh = n / 8; const bw = n / 4
        for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) {
          const x = c * bw + (r % 2 ? bw / 2 : 0); const sh = 0.85 + rnd() * 0.3
          g.fillStyle = `rgb(${Math.floor(70 * sh)},${Math.floor(82 * sh)},${Math.floor(120 * sh)})`; g.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4)
        }
        noise(g, n, 1500, 0.08)
      }, 12, 1)
      const crateTex = mkTex(128, (g, n) => {
        g.fillStyle = '#8a8fa8'; g.fillRect(0, 0, n, n)
        for (let y = 0; y < n; y += 16) { g.fillStyle = y % 32 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.07)'; g.fillRect(0, y, n, 16) }
        noise(g, n, 700, 0.1)
        g.strokeStyle = '#2a2f45'; g.lineWidth = 8; g.strokeRect(4, 4, n - 8, n - 8)
        g.lineWidth = 5; g.beginPath(); g.moveTo(8, 8); g.lineTo(n - 8, n - 8); g.moveTo(n - 8, 8); g.lineTo(8, n - 8); g.stroke()
      }, 1, 1)
      const sky = mkTex(256, (g, n) => {
        const gr = g.createLinearGradient(0, 0, 0, n); gr.addColorStop(0, '#050a1c'); gr.addColorStop(1, '#2b3a6e'); g.fillStyle = gr; g.fillRect(0, 0, n, n)
        for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.7})`; g.fillRect(rnd() * n, rnd() * n * 0.7, 1.5, 1.5) }
      }, 1, 1)
      scene.background = sky
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9 }))
      floor.rotation.x = -Math.PI / 2
      scene.add(floor)
            const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.85 })
      for (const [x, z, w, d] of [[0, -30, 60, 0.6], [0, 30, 60, 0.6], [-30, 0, 0.6, 60], [30, 0, 0.6, 60]] as const) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, 4, d), wallMat)
        m.position.set(x, 2, z)
        scene.add(m)
      }
      const palette = [0xc8d4ff, 0xe0c8ff, 0xb8ffe8, 0xffd2bd]
      boxes.forEach((b, i) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), new THREE.MeshStandardMaterial({ map: crateTex, color: palette[i % palette.length], roughness: 0.7 }))
        m.position.set(b.x, b.h / 2, b.z)
        scene.add(m)
      })

      const label = (text: string, color: string) => {
        const c = document.createElement('canvas'); c.width = 256; c.height = 64
        const g = c.getContext('2d')!
        g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#000a'; g.fillText(text, 129, 46); g.fillStyle = color; g.fillText(text, 128, 44)
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }))
        s.scale.set(2.4, 0.6, 1); s.position.y = BODY_H + 0.55
        return s
      }
      const remotes = new Map<string, Remote>()
      for (const p of players) {
        if (p.user_id === me.user_id) continue
        const seat = p.seat ?? 0
        const grp = new THREE.Group()
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 0.95, 4, 10), new THREE.MeshStandardMaterial({ color: SEAT_COLORS[seat] }))
        body.position.y = 0.9
        const bar = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x34d399, depthTest: false }))
        bar.position.y = BODY_H + 0.25; bar.scale.set(1.2, 0.12, 1); bar.name = 'hpbar'
        grp.add(body, label(p.name, SEAT_COLORS[seat]), bar)
        const sp = SPAWNS[seat % 4]
        grp.position.set(sp[0], 0, sp[1])
        scene.add(grp)
        remotes.set(p.user_id, { id: p.user_id, name: p.name, seat, x: sp[0], z: sp[1], yaw: 0, hp: 100, alive: true, hidden: false, tx: sp[0], tz: sp[1], vx: 0, vz: 0, pt: performance.now(), mesh: grp })
      }
      const seatOf = new Map(players.map((p) => [p.user_id, p.seat ?? 0]))
      const scores: Record<string, number> = {}
      for (const p of players) scores[String(p.seat)] = Number((view.state as unknown as { scores?: Record<string, number> }).scores?.[String(p.seat)] ?? 0)

      // eigener Zustand
      const sp0 = SPAWNS[mySeat % 4]
      const st = { x: sp0[0], z: sp0[1], yaw: Math.atan2(sp0[0], sp0[1]), pitch: 0, hp: 100, alive: true, respawnAt: 0, invuln: Date.now() + 2000, cool: 0, ended: false }
      const keys = new Set<string>()
      const tracers: Array<{ line: import('three').Line; until: number }> = []

      // Netz
      void whenGameDbsReady().then(() => {
        if (dead) return
        client = gameClientFor(slotForKey(view.id))
        ch = client.channel(`sh-${view.id}`, { config: { broadcast: { self: false } } })
        ch.on('broadcast', { event: 'p' }, ({ payload }) => {
          const r = remotes.get(payload.u as string)
          if (!r) return
          const nowT = performance.now()
          const dtp = (nowT - r.pt) / 1000
          if (dtp > 0.01 && dtp < 0.5) { r.vx = Math.max(-12, Math.min(12, (payload.x - r.tx) / dtp)); r.vz = Math.max(-12, Math.min(12, (payload.z - r.tz) / dtp)) } else { r.vx = 0; r.vz = 0 }
          r.pt = nowT
          r.tx = payload.x; r.tz = payload.z; r.yaw = payload.yaw; r.hp = payload.hp; r.alive = payload.alive; r.hidden = !!payload.hidden
        })
        ch.on('broadcast', { event: 'h' }, ({ payload }) => {
          if (payload.to !== me.user_id || !st.alive || panicRef.current || Date.now() < st.invuln) return
          st.hp -= Math.min(Number(payload.dmg) || SHOT_DAMAGE, MAX_HIT_DMG)
          if (st.hp <= 0) {
            st.hp = 0; st.alive = false; st.respawnAt = Date.now() + RESPAWN_S * 1000
            const killerSeat = seatOf.get(payload.from as string)
            if (killerSeat !== undefined) scores[String(killerSeat)] = (scores[String(killerSeat)] ?? 0) + 1
            void ch?.send({ type: 'broadcast', event: 'k', payload: { killer: payload.from, victim: me.user_id } })
          }
        })
        ch.on('broadcast', { event: 'k' }, ({ payload }) => {
          const s = seatOf.get(payload.killer as string)
          if (s !== undefined) scores[String(s)] = (scores[String(s)] ?? 0) + 1
        })
        ch.on('broadcast', { event: 's' }, ({ payload }) => { for (const e of (payload.es as number[][] | undefined) ?? [payload.e as number[]]) if (e) addTracer(payload.o, e, 0xfff1a8) })
        ch.subscribe((status) => { if (status === 'SUBSCRIBED') { ready = true; sendPos() } })
      })
      let ready = false
      const send = (event: string, payload: Record<string, unknown>) => { if (!ready) return; void ch?.send({ type: 'broadcast', event, payload }).catch(() => undefined) }
      const sendPos = () => send('p', { u: me.user_id, x: st.x, z: st.z, yaw: st.yaw, hp: st.hp, alive: st.alive, hidden: panicRef.current })

      function addTracer(o: number[], e: number[], color: number) {
        const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(o[0], o[1] - 0.15, o[2]), new THREE.Vector3(e[0], e[1], e[2])])
        const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color }))
        scene.add(line)
        tracers.push({ line, until: performance.now() + 90 })
      }

      function fire() {
        const now = performance.now() / 1000
        if (!st.alive || panicRef.current || now < st.cool || st.ended) return
        const w = WEAPONS[weaponRef.current]
        st.cool = now + w.cooldown
        const o = { x: st.x, y: EYE, z: st.z }
        const d = lookDir(st.yaw, st.pitch)
        const targets = [...remotes.values()].filter((r) => r.alive && !r.hidden).map((r) => ({ id: r.id, x: r.x, z: r.z }))
        const dmgTo = new Map<string, number>()
        const ends: number[][] = []
        for (const dir of pelletDirs(d, w)) {
          const hit = shoot(o, dir, boxes, targets)
          const t = hit ? hit.t : 60
          const end = [o.x + dir.x * t, o.y + dir.y * t, o.z + dir.z * t]
          ends.push(end)
          addTracer([o.x, o.y, o.z], end, w.pellets > 1 ? 0xffd27f : 0xffffff)
          if (hit) dmgTo.set(hit.id, (dmgTo.get(hit.id) ?? 0) + w.dmg)
        }
        send('s', { o: [o.x, o.y, o.z], es: ends })
        for (const [id, dmg] of dmgTo) { send('h', { to: id, from: me.user_id, dmg }); setHitFlash((n) => n + 1) }
      }

      const el = renderer.domElement
      const aimOn = (on: boolean) => { aimRef.current = on; setAiming(on) }
      setAim.current = aimOn
      const onDown = (e: MouseEvent) => {
        if (panicRef.current || touch) return
        if (document.pointerLockElement !== el) { void el.requestPointerLock?.(); return }
        if (e.button === 0) { mouseHeld.current = true; fire() }
        if (e.button === 2) aimOn(true)
      }
      const onUp = (e: MouseEvent) => { if (e.button === 0) mouseHeld.current = false; if (e.button === 2) aimOn(false) }
      const onCtx = (e: Event) => e.preventDefault()
      el.addEventListener('contextmenu', onCtx)
      const onMove = (e: MouseEvent) => {
        if (document.pointerLockElement !== el || panicRef.current) return
        const k = 0.0025 * (aimRef.current ? zoomFov(weaponRef.current) / 75 : 1)
        st.yaw -= e.movementX * k
        st.pitch = Math.max(-1.4, Math.min(1.4, st.pitch - e.movementY * k))
      }
      const onKey = (e: KeyboardEvent) => {
        if (e.code === 'KeyP' || e.code === 'Backquote') { e.preventDefault(); if (e.type === 'keydown' && !e.repeat) togglePanic(!panicRef.current); return }
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault()
        if (e.type === 'keydown' && !e.repeat) {
          const m = /^Digit([1-4])$/.exec(e.code)
          if (m) selectWeapon(Number(m[1]) - 1)
          else if (e.code === 'KeyQ') selectWeapon((weaponRef.current + WEAPONS.length - 1) % WEAPONS.length)
          else if (e.code === 'KeyE') selectWeapon((weaponRef.current + 1) % WEAPONS.length)
        }
        if (e.type === 'keydown') keys.add(e.code); else keys.delete(e.code)
      }
      const selectWeapon = (i: number) => { weaponRef.current = i; setWeapon(i) }
      const onKeyAim = (e: KeyboardEvent) => { if (e.code === 'KeyF' && !e.repeat && !panicRef.current) aimOn(!aimRef.current) }
      window.addEventListener('keydown', onKeyAim)
      cleanups.push(() => window.removeEventListener('keydown', onKeyAim))
      cycleWeapon.current = (dlt) => selectWeapon((weaponRef.current + dlt + WEAPONS.length) % WEAPONS.length)
      const onLock = () => { /* HUD liest den Lock-Zustand im Tick */ }
      el.addEventListener('mousedown', onDown)
      window.addEventListener('mouseup', onUp)
      document.addEventListener('mousemove', onMove)
      window.addEventListener('keydown', onKey)
      window.addEventListener('keyup', onKey)
      document.addEventListener('pointerlockchange', onLock)
      cleanups.push(() => {
        el.removeEventListener('mousedown', onDown); el.removeEventListener('contextmenu', onCtx); window.removeEventListener('mouseup', onUp); document.removeEventListener('mousemove', onMove)
        window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey)
        document.removeEventListener('pointerlockchange', onLock)
      })

      let last = performance.now()
      let sendAcc = 0
      let hudAcc = 0
      let reportAcc = 0
      const frame = (nowMs: number) => {
        raf = requestAnimationFrame(frame)
        const dt = Math.min((nowMs - last) / 1000, 0.1)
        last = nowMs
        const now = Date.now()
        const paused = panicRef.current
        if (!paused) {
          if (look.current.dx || look.current.dy) {
            const k = 0.006 * (aimRef.current ? zoomFov(weaponRef.current) / 75 : 1)
            st.yaw -= look.current.dx * k
            st.pitch = Math.max(-1.4, Math.min(1.4, st.pitch - look.current.dy * k))
            look.current.dx = 0; look.current.dy = 0
          }
          if (!st.alive && aimRef.current) aimOn(false)
          if (fireHeld.current || mouseHeld.current || keys.has('Space')) fire()
          if (keys.has('ArrowLeft')) st.yaw += 2.4 * dt
          if (keys.has('ArrowRight')) st.yaw -= 2.4 * dt
          if (keys.has('ArrowUp')) st.pitch = Math.min(1.4, st.pitch + 1.6 * dt)
          if (keys.has('ArrowDown')) st.pitch = Math.max(-1.4, st.pitch - 1.6 * dt)
          if (!st.alive && now >= st.respawnAt) {
            const s = SPAWNS[(mySeat + Math.floor(Math.random() * 3)) % 4]
            st.x = s[0]; st.z = s[1]; st.hp = 100; st.alive = true; st.invuln = now + 2000
          }
          if (st.alive) {
            let fx = 0; let fz = 0
            if (keys.has('KeyW')) fz -= 1
            if (keys.has('KeyS')) fz += 1
            if (keys.has('KeyA')) fx -= 1
            if (keys.has('KeyD')) fx += 1
            fx += joy.current.x; fz += joy.current.y
            const len = Math.max(1, Math.hypot(fx, fz))
            const sp = SPEED * (keys.has('ShiftLeft') ? 1.4 : 1) * dt
            const dx = (fx * Math.cos(st.yaw) + fz * Math.sin(st.yaw)) / len * sp
            const dz = (-fx * Math.sin(st.yaw) + fz * Math.cos(st.yaw)) / len * sp
            ;[st.x, st.z] = collide(st.x + dx, st.z + dz, 0.5, boxes)
          }
        }
        const tf = aimRef.current && st.alive ? zoomFov(weaponRef.current) : 75
        if (Math.abs(camera.fov - tf) > 0.2) { camera.fov += (tf - camera.fov) * Math.min(1, dt * 16); camera.updateProjectionMatrix() }
        camera.position.set(st.x, st.alive ? EYE : 0.5, st.z)
        camera.rotation.set(st.alive ? st.pitch : -0.9, st.yaw, 0)
        for (const r of remotes.values()) {
          const age = Math.min((performance.now() - r.pt) / 1000, 0.12)
          const gx = r.tx + r.vx * age; const gz = r.tz + r.vz * age
          r.x += (gx - r.x) * Math.min(1, dt * 22); r.z += (gz - r.z) * Math.min(1, dt * 22)
          const bar = r.mesh?.getObjectByName('hpbar') as import('three').Sprite | undefined
          if (bar) { const f = Math.max(0.02, Math.min(1, r.hp / 100)); bar.scale.x = 1.2 * f; (bar.material as import('three').SpriteMaterial).color.set(f > 0.5 ? 0x34d399 : f > 0.25 ? 0xfbbf24 : 0xef4444) }
          if (r.mesh) { r.mesh.position.set(r.x, 0, r.z); r.mesh.rotation.y = r.yaw; r.mesh.visible = r.alive && !r.hidden }
        }
        for (let i = tracers.length - 1; i >= 0; i--) if (performance.now() > tracers[i].until) { scene.remove(tracers[i].line); tracers[i].line.geometry.dispose(); tracers.splice(i, 1) }
        if (!paused) renderer.render(scene, camera)

        sendAcc += dt
        if (sendAcc > 0.05) { sendAcc = 0; sendPos() }
        hudAcc += dt
        if (hudAcc > 0.2) {
          hudAcc = 0
          const left = timeLeft(t0, minutes, now)
          setHud({ hp: st.hp, alive: st.alive, left, scores: { ...scores }, locked: touch || document.pointerLockElement === el, respawn: st.alive ? 0 : Math.max(0, Math.ceil((st.respawnAt - now) / 1000)) })
          const top = Math.max(0, ...Object.values(scores))
          if (!st.ended && (top >= toWin || left === 0)) {
            st.ended = true
            const isHost = view.host_id === me.user_id
            window.setTimeout(() => report.current(scores, true), isHost ? 0 : 3500)
          }
        }
        reportAcc += dt
        if (reportAcc > 15 && view.host_id === me.user_id && !st.ended) { reportAcc = 0; report.current(scores, false) }
      }
      raf = requestAnimationFrame(frame)
      cleanups.push(() => {
        cancelAnimationFrame(raf); ro.disconnect()
        renderer.dispose(); host.removeChild(renderer.domElement)
        if (document.pointerLockElement === el) document.exitPointerLock()
      })
    })()

    return () => {
      dead = true
      for (const c of cleanups) c()
      if (ch && client) void client.removeChannel(ch)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.id, touch])

  return (
    <div className="relative">
      <div ref={mount} className={`relative min-h-[300px] w-full overflow-hidden rounded-2xl border border-white/10 bg-black ${touch ? 'touch-none overscroll-none' : ''}`} style={{ height: touch ? 'calc(100 * var(--vh, 1dvh) - 260px)' : 'calc(70 * var(--vh, 1vh))' }} />
      {hitFlash > 0 && <HitMarker key={hitFlash} />}
      {!panic && (
        <>
          {aiming && WEAPONS[weapon].id === 'sniper' && hud.alive && (
            <div className="pointer-events-none absolute inset-0" aria-hidden data-testid="scope">
              <div className="absolute inset-0" style={{ background: 'radial-gradient(circle at center, transparent 0, transparent 30%, rgba(0,0,0,.92) 31%)' }} />
              <span className="absolute left-0 top-1/2 h-px w-full bg-black/70" /><span className="absolute left-1/2 top-0 h-full w-px bg-black/70" />
              <span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rose-500" />
            </div>
          )}
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2" aria-hidden>
            <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-white/80" /><span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-white/80" />
          </div>
          <div className="pointer-events-none absolute left-3 top-3 space-y-1 rounded-lg bg-black/50 p-2 text-xs text-white">
            <p className="font-mono text-sm">{mmss(hud.left)}</p>
            {players.map((p) => (
              <p key={p.user_id} className="flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-full" style={{ background: SEAT_COLORS[p.seat ?? 0] }} />{p.name}{p.user_id === me.user_id ? ' (du)' : ''}: <b>{hud.scores[String(p.seat)] ?? 0}</b></p>
            ))}
          </div>
          <div className="pointer-events-none absolute bottom-3 left-3 w-40">
            <div className="h-3 overflow-hidden rounded bg-black/60"><div className="h-full bg-emerald-400 transition-[width]" style={{ width: `${hud.hp}%`, background: hud.hp > 50 ? '#34d399' : hud.hp > 25 ? '#fbbf24' : '#ef4444' }} /></div>
            <p className="mt-0.5 text-xs text-white">{hud.alive ? `${hud.hp} Leben` : `Du bist raus – zurück in ${hud.respawn} s`}</p>
          </div>
          {!hud.locked && <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/40 text-center text-white"><p className="max-w-xs text-sm">Klicke ins Bild, um zu spielen.<br />WASD bewegen · Maus oder Pfeiltasten zielen · Klick oder Leertaste schießen<br />1–4 oder Q/E Waffe wechseln · Rechtsklick/F zielen (Zoom) · Shift rennen · P = Panik</p></div>}
          <div className="pointer-events-none absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1 text-xs" aria-label="Waffen">
            {WEAPONS.map((w, i) => <span key={w.id} className={`rounded-md px-2 py-1 ${i === weapon ? 'bg-white text-slate-900 font-bold' : 'bg-black/50 text-white/80'}`}>{i + 1} {w.name}</span>)}
          </div>
          {touch && hud.alive && <TouchControls joy={joy} look={look} fireHeld={fireHeld} onWeapon={() => cycleWeapon.current(1)} weaponName={WEAPONS[weapon].name} aiming={aiming} onAim={() => setAim.current(!aimRef.current)} />}
          <button type="button" onClick={() => togglePanic(true)} className="absolute right-3 top-3 min-h-[40px] rounded-lg bg-rose-600 px-3 text-sm font-bold text-white shadow hover:bg-rose-500" aria-label="Panik-Knopf: Spiel sofort verstecken">PANIK (P)</button>
        </>
      )}
      {panic && <FakePage onBack={() => togglePanic(false)} />}
    </div>
  )
}

type XY = { current: { x: number; y: number } }

/** Touch-Steuerung (iPad/Tablet): links Joystick (erscheint dort, wo der Finger aufsetzt), rechts wischen zum Zielen, FEUER und Waffenwechsel. */
function TouchControls({ joy, look, fireHeld, onWeapon, weaponName, aiming, onAim }: { aiming: boolean; onAim: () => void; joy: XY; look: { current: { dx: number; dy: number } }; fireHeld: { current: boolean }; onWeapon: () => void; weaponName: string }) {
  const [knob, setKnob] = useState<{ x: number; y: number; ox: number; oy: number } | null>(null)
  const joyId = useRef<number | null>(null)
  const joyOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const lookId = useRef<{ id: number; x: number; y: number } | null>(null)
  const R = 55
  const stopJoy = () => { joyId.current = null; joy.current.x = 0; joy.current.y = 0; setKnob(null) }
  return (
    <>
      <div
        className="absolute bottom-0 left-0 top-1/3 w-1/2 touch-none select-none"
        onPointerDown={(e) => {
          if (joyId.current !== null) return
          joyId.current = e.pointerId
          e.currentTarget.setPointerCapture(e.pointerId)
          const r = e.currentTarget.getBoundingClientRect()
          joyOrigin.current = { x: e.clientX, y: e.clientY }
          setKnob({ x: 0, y: 0, ox: e.clientX - r.left, oy: e.clientY - r.top })
        }}
        onPointerMove={(e) => {
          if (e.pointerId !== joyId.current) return
          let dx = e.clientX - joyOrigin.current.x
          let dy = e.clientY - joyOrigin.current.y
          const m = Math.hypot(dx, dy)
          if (m > R) { dx = (dx / m) * R; dy = (dy / m) * R }
          joy.current.x = dx / R; joy.current.y = dy / R
          setKnob((k) => (k ? { ...k, x: dx, y: dy } : k))
        }}
        onPointerUp={(e) => { if (e.pointerId === joyId.current) stopJoy() }}
        onPointerCancel={stopJoy}
        aria-label="Joystick zum Laufen"
      >
        {knob && (
          <div className="pointer-events-none absolute h-[110px] w-[110px] rounded-full border-2 border-white/40 bg-white/10" style={{ left: knob.ox - R, top: knob.oy - R }}>
            <div className="absolute h-12 w-12 rounded-full bg-white/60" style={{ left: R - 24 + knob.x, top: R - 24 + knob.y }} />
          </div>
        )}
        {!knob && <p className="pointer-events-none absolute bottom-16 left-4 text-xs text-white/60">Laufen: Finger links ziehen</p>}
      </div>
      <div
        className="absolute right-0 top-14 h-[55%] w-1/2 touch-none select-none"
        onPointerDown={(e) => { if (lookId.current) return; lookId.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId) }}
        onPointerMove={(e) => {
          const l = lookId.current
          if (!l || e.pointerId !== l.id) return
          look.current.dx += e.clientX - l.x; look.current.dy += e.clientY - l.y
          l.x = e.clientX; l.y = e.clientY
        }}
        onPointerUp={(e) => { if (lookId.current?.id === e.pointerId) lookId.current = null }}
        onPointerCancel={() => { lookId.current = null }}
        aria-label="Zielen: Finger bewegen"
      >
        <p className="pointer-events-none absolute right-4 top-2 text-xs text-white/60">Zielen: Finger rechts bewegen</p>
      </div>
      <button type="button" onClick={onAim} className={`absolute bottom-32 right-6 min-h-[56px] touch-none select-none rounded-xl border-2 px-3 text-sm font-bold text-white ${aiming ? 'border-amber-300 bg-amber-600/80' : 'border-white/50 bg-slate-800/80'}`} aria-pressed={aiming} aria-label="Zielen (Zoom)">ZIELEN</button>
      <button type="button" onClick={onWeapon} className="absolute bottom-6 right-36 min-h-[56px] touch-none select-none rounded-xl border-2 border-white/50 bg-slate-800/80 px-3 text-sm font-bold text-white active:bg-slate-700" aria-label="Waffe wechseln">{weaponName}<span className="block text-[10px] font-normal text-white/60">tippen = wechseln</span></button>
      <button
        type="button"
        className="absolute bottom-6 right-6 h-24 w-24 touch-none select-none rounded-full border-4 border-white/60 bg-rose-600/80 text-lg font-extrabold text-white active:bg-rose-500"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); fireHeld.current = true }}
        onPointerUp={() => { fireHeld.current = false }}
        onPointerCancel={() => { fireHeld.current = false }}
        onContextMenu={(e) => e.preventDefault()}
        aria-label="Schießen"
      >
        FEUER
      </button>
    </>
  )
}

/** Kurzes rotes „X“ in der Bildmitte, wenn ein Schuss trifft. */
function HitMarker() {
  const [on, setOn] = useState(true)
  useEffect(() => { const t = window.setTimeout(() => setOn(false), 220); return () => window.clearTimeout(t) }, [])
  if (!on) return null
  return <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-2xl font-black text-rose-500" aria-hidden>✕</div>
}
