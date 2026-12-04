import { defineConfig } from 'vite'

// Eigenständiger Editor: eine einzige editor.js (klassisches Script, läuft auch per Doppelklick). Aufruf: npm run build:editor
export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'editor-standalone', emptyOutDir: true, minify: true, target: 'es2020',
    lib: { entry: 'src/bau/editor.ts', name: 'BauEditor', formats: ['iife'], fileName: () => 'editor.js' },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
