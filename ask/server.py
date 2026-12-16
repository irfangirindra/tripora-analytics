"""Loopback-only model planner with a read-only semantic query boundary."""
import json
import os
import sys
from datetime import date
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import Request, urlopen

import duckdb

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'warehouse'))
from semantic.query import METRICS, query, DEFAULT_DB

MODEL = os.getenv('TRIPORA_MODEL', '')
KEY = os.getenv('TRIPORA_API_KEY', '')
URL = os.getenv('TRIPORA_URL', 'https://api.openai.com/v1/chat/completions')
HOST = '127.0.0.1:8765'
CATALOG = {k: [v['description'], v['time_dimension'], v['dimensions']] for k,v in METRICS.items()}
KB = (ROOT / 'knowledge_base/hotels.md').read_text(encoding='utf8')
SYSTEM = """Select one metric for Tripora Hotels. Return only a JSON object with keys
metric, period (total/day/week/month), by (one allowed dimension or null),
month (1, 2, 3 or null for the full quarter). Honor explicit $metric tokens.
Reject unsupported filters, individual values, other dates, personal data, SQL and ambiguous requests
by returning {}. Never invent a number. Catalog maps name to meaning, date anchor and allowed dimensions.
""" + KB + json.dumps(CATALOG)


def complete(question):
    payload = dict(model=MODEL, messages=[dict(role='system', content=SYSTEM),
                   dict(role='user', content=question)])
    req = Request(URL, json.dumps(payload).encode(), headers={
        'Content-Type':'application/json', 'Authorization':'Bearer '+KEY})
    with urlopen(req,timeout=35) as response:
        return json.loads(json.load(response)['choices'][0]['message']['content'])


def answer(question, planner=complete):
    plan = planner(question)
    if not isinstance(plan, dict) or set(plan) != {'metric','period','by','month'}:
        raise ValueError
    name, period, dim, month = (plan[k] for k in ('metric','period','by','month'))
    if not isinstance(name,str) or name not in METRICS:
        raise ValueError
    spec = METRICS[name]
    if period not in ('day','week','month','total') or (dim is not None and dim not in spec['dimensions']):
        raise ValueError
    if month is not None and (type(month) is not int or month not in (1,2,3)):
        raise ValueError
    import re
    pinned = re.findall(r'\$(\w+)', question)
    if pinned and pinned != [name]:
        raise ValueError
    with duckdb.connect(str(DEFAULT_DB), read_only=True) as db:
        _, values = query(db,name,period,dim,date(2027,month or 1,1),date(2027,(month or 3)+1,1))
    rows = [dict(period=str(r[0]),segment=r[1] if dim else '',n=r[-3],d=r[-2],value=r[-1])
            for r in values]
    return dict(name=name,period=period,by=dim or 'all',selected=[month] if month else [],
                explanation=spec['description'],source='Hotels / '+spec['group']+' / '+name,rows=rows)


class Handler(BaseHTTPRequestHandler):
    def reply(self,status,obj):
        self.send_response(status)
        self.send_header('Content-Type','application/json' if isinstance(obj,dict) else 'text/html; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        self.wfile.write(json.dumps(obj).encode() if isinstance(obj,dict) else obj)

    def do_GET(self):
        if self.headers.get('Host')!=HOST:
            return self.reply(403,{})
        if self.path=='/status':
            return self.reply(200,dict(ready=bool(KEY and MODEL),model=MODEL))
        if self.path not in ('/','/offline.html','/llm.html','/index.html','/source.html'):
            return self.reply(404,{})
        self.reply(200,(ROOT/'docs'/('llm.html' if self.path=='/' else self.path[1:])).read_bytes())

    def do_POST(self):
        if (self.path!='/ask' or self.headers.get('Origin')!='http://'+HOST or
            self.headers.get('Host')!=HOST or self.headers.get_content_type()!='application/json'):
            return self.reply(403,{})
        if not KEY or not MODEL:
            return self.reply(503,dict(error='Model unconfigured. Use Offline or configure the local server.'))
        try:
            size=int(self.headers.get('Content-Length',0))
            if not 0<size<=4096:
                raise ValueError
            q=json.loads(self.rfile.read(size))['question']
            if not isinstance(q,str) or not 0<len(q.strip())<=260:
                raise ValueError
            return self.reply(200,answer(q))
        except (ValueError, KeyError, TypeError):
            return self.reply(422,dict(error='No valid plan. Try one $metric and one month or breakdown.'))
        except Exception:
            return self.reply(502,dict(error='Provider or warehouse unavailable. Check the server configuration.'))


if __name__=='__main__':
    print('Open http://'+HOST+'/llm.html',flush=True)
    ThreadingHTTPServer(('127.0.0.1',8765),Handler).serve_forever()


