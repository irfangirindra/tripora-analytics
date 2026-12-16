"""Build a standalone reader from an explicit list of portfolio source files."""
from html import escape
from pathlib import Path

root = Path(__file__).resolve().parent
paths = [
    'metrics.sql','schema.sql','generate.mjs','rules.mjs','eda/investigate.py',
    'warehouse/models/core/fct_bookings.sql','warehouse/models/marts/mart_daily_performance.sql',
    'warehouse/semantic/metrics.yml','warehouse/semantic/query.py','knowledge_base/hotels.md',
    'ask/engine.js','ask/timeline.js','ask/server.py','ask/test_agent.py'
]
html = """<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Tripora | Source code</title>
<style>
*{box-sizing:border-box}body{background:#121414;color:#f5f5ef;font:16px/1.5 system-ui;margin:4vw auto;width:min(1160px,92%)}
nav{display:flex;gap:20px;flex-wrap:wrap}a{color:#96f0cf;display:inline-flex;align-items:center;min-height:44px}
h1{letter-spacing:-1px;margin-bottom:8px}p{color:#b6bfbd}
select{font:inherit;background:#242b29;color:white;width:100%;min-height:48px;border:1px solid #57635e;padding:8px}
pre{tab-size:4;overflow:auto;max-height:65vh;padding:18px;background:#1d2221;color:#e5eee9;font:14px/1.65 Consolas,monospace}
[hidden]{display:none}</style></head><body>
<nav><a href="index.html">← Case study</a><a href="offline.html">Offline demo</a><a id="repo" hidden>Full GitHub repository ↗</a></nav>
<h1>Source code</h1><p>Selected files from the simulation, analytics warehouse and chat application.</p>
<select aria-label="Source file">"""
html += ''.join(f'<option>{path}</option>' for path in paths) + '</select>'
for i, path in enumerate(paths):
    contents = escape((root/path).read_text(encoding='utf-8-sig'))
    hidden = ' hidden' if i else ''
    html += f'<pre tabindex="0"{hidden}><code>{contents}</code></pre>'
html += r"""
<script>
const select=document.querySelector('select')
select.onchange=()=>document.querySelectorAll('pre').forEach((el,i)=>el.hidden=i!==select.selectedIndex)
const owner=location.hostname.match(/^([a-z0-9-]+)\.github\.io$/i)
const project=location.pathname.split('/')[1]
if(owner && /^[a-z0-9_.-]+$/i.test(project)){
 const link=document.querySelector('#repo')
 link.href='https://github.com/'+owner[1]+'/'+(project==='source.html'?location.hostname:project)
 link.hidden=false
}
</script></body></html>"""
(root/'docs/source.html').write_text(html, encoding='utf8')

