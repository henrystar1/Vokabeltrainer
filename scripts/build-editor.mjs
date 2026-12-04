// Baut den Bau-Editor als eigenständiges Paket (editor-standalone/): index.html + editor.js. Funktioniert per Doppelklick und auf GitHub Pages.
import { execSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
execSync('npx vite build -c vite.editor.config.ts', { stdio: 'inherit' })
const html = readFileSync('editor.html', 'utf8').replace('<script type="module" src="/src/bau/editor.ts"></script>', '<script src="editor.js"></script>')
writeFileSync('editor-standalone/index.html', html)
writeFileSync('editor-standalone/.nojekyll', '')
writeFileSync('editor-standalone/README.md', `# Bau-Editor\n\nÖffnen: \`index.html\` per Doppelklick (oder auf GitHub Pages: Settings → Pages → Branch main, Ordner / (root)).\nDatei \`editor.js\` muss neben \`index.html\` liegen. Anleitung: welt-modelle/EDITOR.md im Spiel-Repository.\n`)
