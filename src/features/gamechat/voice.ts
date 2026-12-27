import type { MediaConnection, Peer } from 'peerjs'

/** Sprachanruf direkt von Gerät zu Gerät (PeerJS). Jeder Anruf bekommt eine eigene Kennung, unabhängig von der Verbindung des Spiels. */
export class Voice {
  id = ''
  hasMic = false
  onLive: () => void = () => undefined
  onEnd: () => void = () => undefined
  private peer: Peer | null = null
  private conn: MediaConnection | null = null
  private own: MediaStream | null = null
  private ctx: AudioContext | null = null
  private out: HTMLAudioElement | null = null
  private from = ''
  private closed = false
  /** Bereitet alles vor; true = Mikrofon läuft. Ohne Mikrofon wird Stille gesendet, zuhören geht trotzdem. */
  async open(mic: boolean): Promise<boolean> {
    // gleich beim Tippen anlegen, sonst sperrt das iPad die Wiedergabe
    this.out = new Audio(); this.out.autoplay = true; this.out.setAttribute('playsinline', '')
    if (mic) try { this.own = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); this.hasMic = true } catch { this.own = null }
    if (!this.own) { this.ctx = new AudioContext(); this.own = this.ctx.createMediaStreamDestination().stream }
    if (this.closed) { this.stopOwn(); return this.hasMic }
    const { Peer: P } = await import('peerjs'), dev = import.meta.env.DEV ? (window as unknown as { __peerOpts?: object }).__peerOpts : undefined
    const id = `vt${Array.from(crypto.getRandomValues(new Uint8Array(22)), (b) => (b % 36).toString(36)).join('')}`, p = new P(id, { debug: 0, ...dev }); this.peer = p; this.id = id
    await new Promise<void>((ok, no) => { const t = window.setTimeout(() => no(new Error('Zeit')), 9000); p.on('open', () => { window.clearTimeout(t); ok() }); p.on('error', (e) => { window.clearTimeout(t); no(e) }) }).catch((e: unknown) => { this.close(); throw e })
    p.on('error', () => { if (!this.closed && !this.conn?.open) this.onEnd() })
    p.on('call', (c) => { if (this.conn || (c.metadata as { u?: unknown } | undefined)?.u !== this.from) { c.close(); return } c.answer(this.own!); this.wire(c) })
    return this.hasMic
  }
  /** Nur dieser Mensch darf durchkommen */
  expect(u: string): void { this.from = u }
  dial(id: string, me: string): void { const c = this.peer?.call(id, this.own!, { metadata: { u: me } }); if (c) this.wire(c); else this.onEnd() }
  private wire(c: MediaConnection): void {
    this.conn = c
    c.on('stream', (s) => { if (!this.out || this.out.srcObject === s) return; this.out.srcObject = s; void this.out.play().catch(() => undefined); this.onLive() })
    c.on('close', () => { if (!this.closed) this.onEnd() }); c.on('error', () => { if (!this.closed) this.onEnd() })
  }
  setMic(on: boolean): void { this.own?.getAudioTracks().forEach((t) => { t.enabled = on }) }
  private stopOwn(): void { this.own?.getTracks().forEach((t) => t.stop()); void this.ctx?.close().catch(() => undefined); this.ctx = null }
  close(): void { if (this.closed) return; this.closed = true; this.stopOwn(); if (this.out) { this.out.pause(); this.out.srcObject = null } try { this.conn?.close(); this.peer?.destroy() } catch { /* egal */ } }
}
