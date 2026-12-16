"""Build, reconcile and publish the local Tripora warehouse."""
import argparse
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
from tempfile import TemporaryDirectory

import duckdb
import pandas as pd

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
DB = ROOT / "data/tripora.duckdb"


def source():
    return sqlite3.connect((ROOT / "data/hotels.sqlite").as_uri() + "?mode=ro", uri=True)


def ingest(path):
    src = source()
    try:
        src.execute("begin")
        if src.execute("pragma foreign_key_check").fetchone():
            raise ValueError("SQLite foreign key violation")
        tables = [r[0] for r in src.execute("select name from sqlite_master where type='table'")]
        if set(tables) != {p.stem[4:] for p in (HERE/"models/staging").glob("stg_*.sql")}:
            raise ValueError("Staging contract differs from SQLite")
        with duckdb.connect(str(path)) as db:
            db.execute("create schema raw")
            for table in tables:
                types = {col: "Int64" if kind == "INTEGER" else "string"
                         for _, col, kind, *_ in src.execute(f'pragma table_xinfo("{table}")')}
                frame = pd.read_sql_query(f'select * from "{table}"', src, dtype=types)
                db.register("incoming", frame)
                db.execute(f'create table raw."{table}" as select * from incoming')
                db.unregister("incoming")
    finally:
        src.close()


def check(path):
    src = source()
    try:
        with duckdb.connect(str(path), read_only=True) as db:
            for (name,) in src.execute("select name from sqlite_master where type='table'"):
                count = src.execute(f'select count(*) from "{name}"').fetchone()[0]
                for relation in ("raw."+name, "stg_"+name):
                    if db.execute("select count(*) from "+relation).fetchall()[0][0] != count:
                        raise ValueError("Row count mismatch: "+relation)
            expected = pd.read_sql_query((ROOT/"metrics.sql").read_text(encoding="utf-8-sig"), src)
            daily = db.sql("select * replace (cast(d as varchar) as d) from mart_daily_performance order by d").df()
            retention = db.sql("select * from mart_customer_retention order by cohort").df()
            for left, right in [(expected, daily), (pd.read_csv(ROOT/"eda/evidence/06_retention.csv"), retention)]:
                pd.testing.assert_frame_equal(left.convert_dtypes(), right.convert_dtypes(), check_dtype=False, rtol=0, atol=1e-12)
                print(f"Matched {len(left)} rows x {len(left.columns)} columns")
    finally:
        src.close()


def build():
    with TemporaryDirectory(dir=DB.parent) as folder:
        candidate = Path(folder)/DB.name
        ingest(candidate)
        env = dict(os.environ, TRIPORA_DB=candidate.as_posix(), DBT_SEND_ANONYMOUS_USAGE_STATS="false")
        exe = Path(sys.executable).with_name("dbt.exe" if os.name == "nt" else "dbt")
        subprocess.run([str(exe), "build", "--profiles-dir", ".", "--no-partial-parse",
                        "--no-use-colors"], cwd=HERE, env=env, check=True)
        results = json.loads((HERE/"target/run_results.json").read_text(encoding="utf8"))["results"]
        if any(r["status"] not in ("success","pass") for r in results):
            raise RuntimeError("Unclean dbt results")
        check(candidate)
        semantic(candidate)
        os.replace(candidate, DB)
        print("Published", DB)


def compare_metrics(path):
    """Compare every monthly KPI against the independent EDA exports."""
    from math import isclose
    from semantic.query import METRICS, query
    monthly = pd.read_csv(ROOT/"eda/monthly.csv", index_col="d")
    retention = pd.read_csv(ROOT/"eda/evidence/06_retention.csv", index_col="cohort")
    retention["repeat30_rate"] = retention.repeat30 / retention.mature30
    retention["same_month_repeat_rate"] = retention.same_month_repeat / retention.profiles
    with duckdb.connect(str(path), read_only=True) as db:
        for name, spec in METRICS.items():
            frame = monthly if spec["source"] == "daily" else retention
            rows = query(db, name, "month")[1]
            if len(rows) != len(frame):
                raise ValueError("Incomplete months for "+name)
            for month, _, _, value in rows:
                key = month.isoformat() if frame is monthly else month.strftime("%Y-%m")
                expected = frame.loc[key, name]
                if not isclose(float(value), expected, rel_tol=1e-14, abs_tol=1e-9):
                    raise ValueError(f"{key} {name}: {value} vs {expected}")
    print("All monthly semantic values matched EDA exports")


def semantic(path):
    compare_metrics(path)
    subprocess.run([sys.executable, str(HERE/"semantic/query.py"), "--check", "--db", str(path)],
                   check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--verify", action="store_true", help="Check the published database without rebuilding")
    if parser.parse_args().verify:
        check(DB)
        semantic(DB)
    else:
        build()


