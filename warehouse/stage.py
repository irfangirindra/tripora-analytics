"""Generate the staging contract once. Review changes when the upstream schema changes."""
import sqlite3
from pathlib import Path

root = Path(__file__).resolve().parent
db = sqlite3.connect((root.parent / 'data/hotels.sqlite').as_uri()+'?mode=ro', uri=True)
folder = root / 'models/staging'
sources = ['version: 2', 'sources:', '  - name: hotels', '    schema: raw', '    tables:']
for (name,) in db.execute("select name from sqlite_master where type='table' order by name"):
    sources.append('      - name: '+name)
    columns, keys = [], []
    for _, col, kind, _, _, key, _ in db.execute(f'pragma table_xinfo("{name}")'):
        expr = f'"{col}"'
        if col.endswith('_at') or col in ('at','cutoff','cancel_before','payment_deadline'):
            expr += f'::timestamptz as "{col}"'
        elif col in ('night','arrival','departure'):
            expr += f'::date as "{col}"'
        if key:
            keys.append(f'"{col}"')
        columns.append(expr)
    source = "{{ source('hotels', '" + name + "') }}"
    sql = 'select\n    '+',\n    '.join(columns)+'\nfrom '+source+'\n'
    (folder / f'stg_{name}.sql').write_text(sql,encoding='utf8')
    ref = "{{ ref('stg_"+name+"') }}"
    test = ('select '+', '.join(keys)+' from '+ref+' group by all having count(*) <> 1 or '+
            ' or '.join(k+' is null' for k in keys)+'\n')
    (root/'tests'/f'pk_{name}.sql').write_text(test,encoding='utf8')
(folder/'sources.yml').write_text('\n'.join(sources)+'\n',encoding='utf8')
db.close()
