import { describe, expect, it } from 'vitest'
import sql from '../../../../supabase/migrations/0126_race_roles.sql?raw'
import view from './RaceView.tsx?raw'

describe('KSK und Iron Man pro Nutzer', () => {
  it('SQL: Tabelle gesperrt, Abfrage für mich, Setzen nur als Admin', () => {
    expect(sql).toContain('create table if not exists public.race_roles')
    expect(sql).toContain('revoke all on public.race_roles from anon, authenticated')
    expect(sql).toMatch(/function public\.race_my_roles/)
    expect(sql).toMatch(/admin_race_roles_set[\s\S]*_require_admin/)
  })
  it('Im Spiel wird nichts mehr vergeben, die Rechte kommen aus der Datenbank', () => {
    expect(view).not.toContain('kskGiveRef')
    expect(view).not.toContain('ironGiveRef')
    expect(view).not.toContain("event: 'ig'")
    expect(view).toContain('raceMyRoles')
  })
  it('Start im eigenen Haus und Zielwahl der Lenkraketen sind verdrahtet', () => {
    expect(view).toContain('startAtHome()')
    expect(view).toContain('lockRef.current()')
    expect(view).toContain('rocketTarget(')
  })
})
