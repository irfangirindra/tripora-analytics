"""Publish an offline aggregate-only prompt explorer from the semantic catalog."""
import json
from pathlib import Path
import subprocess
import sys
import duckdb

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "warehouse"))
from semantic.query import DEFAULT_DB, METRICS, query


def snapshot():
    result = {}
    with duckdb.connect(str(DEFAULT_DB), read_only=True) as db:
        for name, spec in METRICS.items():
            data = {}
            period = 'month' if spec['source'] == 'cohorts' else 'day'
            for dim in [None, *spec['dimensions']]:
                _, rows = query(db, name, period, dim)
                data[dim or 'all'] = [[r[0].isoformat(), r[1] if dim else '', int(r[-3]),
                                       int(r[-2]) if r[-2] is not None else None] for r in rows]
            result[name] = dict(spec, data=data)
    return result


if __name__ == '__main__':
    data = json.dumps(snapshot(), separators=(',', ':')).replace('<', r'\u003c')
    script = (HERE/'engine.js').read_text(encoding='utf8')
    page = (HERE/'template.html').read_text(encoding='utf8')
    html = page.replace('/*ENGINE*/', script).replace('/*SNAPSHOT*/', data)
    subprocess.run(['node', str(HERE/'test.js')], input=html, text=True, encoding='utf8', check=True)
    (HERE.parent/'Ask-Tripora.html').write_text(html, encoding='utf8')
    chat = (HERE/'chat.html').read_text(encoding='utf8')
    chat = chat.replace('/*ENGINE*/', script).replace('/*CHAT*/', (HERE/'timeline.js').read_text(encoding='utf8') + '\n' + (HERE/'chat.js').read_text(encoding='utf8'))
    chat = chat.replace('/*CSS*/', (HERE/'chat.css').read_text(encoding='utf8'))
    chat = chat.replace('/*PICKER*/', (HERE/'picker.js').read_text(encoding='utf8'))
    chat = chat.replace('/*SNAPSHOT*/', data)
    (HERE.parent/'docs/offline.html').write_text(chat, encoding='utf8')

    live = chat.replace("default-src 'none';", "default-src 'none'; connect-src 'self';")
    live = live.replace('const liveMode=false','const liveMode=true')
    live = live.replace('Rule-based answers, no live AI','Questions go to the configured model')
    (HERE.parent/'docs/llm.html').write_text(live, encoding='utf8')


