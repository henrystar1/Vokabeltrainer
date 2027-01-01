import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { APP_UPDATE } from './src/version'

// VITE_BASE wird beim GitHub-Pages-Build gesetzt (z. B. "/vokabeltrainer/"); lokal gilt "/".
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_'), bau = Date.now()
  return {
    base: env.VITE_BASE || '/',
    define: { __BAU__: mode === 'test' ? 0 : bau },
    // version.json sagt jeder offenen Seite, was die neueste Version ist (src/lib/neueste.ts)
    plugins: [react(), { name: 'version-json', apply: 'build', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ nr: APP_UPDATE, bau }) }) } }],
    build: { rollupOptions: { input: { main: 'index.html', editor: 'editor.html' } } },
    test: {
      environment: 'node',
      include: ['src/**/*.test.{ts,tsx}', 'supabase/functions/**/*.test.ts'],
    },
  }
})
