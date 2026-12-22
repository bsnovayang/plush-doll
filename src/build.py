# 打包成單一 HTML（雙擊就能開）：python build.py → ../index.html
import base64, json, pathlib
here = pathlib.Path(__file__).resolve().parent; root = here.parent; read = lambda p: p.read_text(encoding='utf8')
mods = [('./three.core.js', root/'vendor/three.core.js'), ('three', root/'vendor/three.module.js'), ('orbit', root/'vendor/OrbitControls.js')] + [(f'./{n}.js', here/f'{n}.js') for n in ('unpack', 'soft', 'stitch', 'material', 'main')]
data = json.dumps([[n, read(p)] for n, p in mods], ensure_ascii=False).replace('</', '<\\/')
loader = '<script type="text/plain" id="doll">' + base64.b64encode((here/'doll.bin').read_bytes()).decode() + '</script>\n' + '''<script type="application/json" id="mods">%s</script>
<script type="module">
const urls = {};
for (let [name, code] of JSON.parse(document.getElementById('mods').textContent)) {
  code = code.replace(/(from\\s*|import\\s*)(['"])([^'"\\n]+)\\2/g, (m, a, b, s) => urls[s] ? `${a}"${urls[s]}"` : m);
  urls[name] = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
}
import(urls['./main.js']).catch((e) => { const w = document.getElementById('wait'); if (w) w.textContent = '載入失敗：' + e.message; throw e; });
</script>''' % data
out = root/'index.html'; out.write_text(read(here/'page.html').replace('%SCRIPTS%', loader), encoding='utf8'); print(out, round(out.stat().st_size/1e6, 2), 'MB')
