#!/usr/bin/env python3
"""Build one offline HTML from local source. No network or npm required."""
from pathlib import Path
import re, json, base64

ROOT = Path(__file__).resolve().parent
three = (ROOT / 'vendor/three.module.js').read_text()
exports = re.search(r'export \{ (.*?) \};\s*$', three, re.S)
if not exports:
    raise RuntimeError('Unexpected Three.js module export format')
three_global = 'var THREE = (function(){\n' + three[:exports.start()] + '\nreturn { ' + exports.group(1) + ' };\n})();'
controls = (ROOT / 'vendor/OrbitControls.js').read_text()
controls = re.sub(r"import\s*\{(.*?)\}\s*from 'three';", r'const {\1} = THREE;', controls, count=1, flags=re.S)
controls = controls.replace('export { OrbitControls };', 'THREE.OrbitControls = OrbitControls;')
controls = '(function(){\n' + controls + '\n})();'
app = (ROOT / 'src/model.js').read_text()
app = '''try {\n''' + app + '''\n} catch (error) {
  console.error(error);
  const loading = document.getElementById('loading');
  if (loading) { loading.classList.add('error'); loading.textContent = 'Не удалось запустить 3D. Откройте файл в современном браузере с включённым WebGL. ' + error.message; }
}'''
assets = {p.stem: 'data:image/png;base64,' + base64.b64encode(p.read_bytes()).decode() for p in sorted((ROOT / 'assets').glob('*.png')) if p.stem != 'floor_projection'}
assets_js = 'window.OFFICE_ASSETS = ' + json.dumps(assets) + ';'
sounds = {key: 'data:audio/wav;base64,' + base64.b64encode((ROOT / 'assets' / 'audio' / (key + '.wav')).read_bytes()).decode() for key in ('history', 'engineering')}
assets_js += '\nwindow.OFFICE_AUDIO = ' + json.dumps(sounds) + ';'
modules = ['cabinet-screen.js', 'floor-show.js', 'seating.js', 'ceiling-light.js', 'audio-fixtures.js', 'zone-audio.js', 'exhibition.js']
exhibition = '\n'.join((ROOT / 'src' / name).read_text() for name in modules)
html = (ROOT / 'src/index.html').read_text()
for marker, content in [('STYLES', (ROOT / 'src/style.css').read_text()), ('THREE', three_global), ('CONTROLS', controls), ('ASSETS', assets_js), ('EXHIBITION', exhibition), ('APP', app)]:
    html = html.replace('/* ' + marker + ' */', content.replace('</script', '<\\/script'))
out = ROOT / 'karbyshev-office.html'
out.write_text(html)
print(f'Built: {out.name} ({out.stat().st_size:,} bytes)')
