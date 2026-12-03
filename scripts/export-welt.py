"""Exportiert die Spielwelt als GLB-Teile nach welt-modelle/ (braucht: npm run dev in einem zweiten Terminal ODER dieses Skript startet vite selbst; python + playwright)."""
import base64, os, subprocess, sys, time
from playwright.sync_api import sync_playwright
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
port = 5199
vite = subprocess.Popen(['npx', 'vite', '--port', str(port)], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(6)
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page()
        pg.goto(f'http://localhost:{port}/export-welt.html')
        pg.wait_for_function('window.__done === true', timeout=240000)
        txt = pg.inner_text('#out')
        if txt != 'fertig': sys.exit(txt)
        files = pg.evaluate('window.__files')
        os.makedirs(os.path.join(root, 'welt-modelle'), exist_ok=True)
        for name, b64 in files.items():
            data = base64.b64decode(b64)
            os.makedirs(os.path.dirname(os.path.join(root, 'welt-modelle', name)), exist_ok=True)
            open(os.path.join(root, 'welt-modelle', name), 'wb').write(data)
            print(name, round(len(data) / 1e6, 2), 'MB')
        b.close()
finally:
    vite.terminate()
