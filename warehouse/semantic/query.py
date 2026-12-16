"""Read-only query interface to Tripora's certified Hotels metrics."""
import argparse
import csv
from datetime import date, timedelta
import json
from math import isclose, isfinite
from pathlib import Path
import sys

import duckdb
import yaml

HERE = Path(__file__).resolve().parent
DEFAULT_DB = HERE.parents[1] / "data/tripora.duckdb"
SPEC = yaml.safe_load((HERE / "metrics.yml").read_text(encoding="utf-8"))
PERIODS = ("total", "month", "week", "day")


def catalog():
    """Expand inherited group metadata into individual metric definitions."""
    result = {}
    for group_name, group in SPEC["groups"].items():
        members = [*group["measures"], *group.get("ratios", {})]
        for name in members:
            if name in result:
                raise ValueError(f"Duplicate metric {name}")
            if name in group["measures"]:
                num, den = name, None
                unit = group.get("units", {}).get(name, "count")
                description = group["measures"][name]
            else:
                num, den, unit, description = group["ratios"][name]
            result[name] = {
                "group": group_name, "description": description, "unit": unit,
                "owner": SPEC["owner"], "timezone": SPEC["timezone"],
                "numerator": num, "denominator": den,
                "aggregation": "ratio" if den else "sum",
                "related": group.get("related", [m for m in members if m != name]),
                "checks": ["finite", "null_if_zero_denominator"] if den else ["finite"],
                **{k: group[k] for k in ("grain", "time_dimension", "exclusions",
                                          "interpretation", "dimensions", "source")},
            }
            if name != "net_cash_idr":
                result[name]["checks"].append("nonnegative")
            if unit == "fraction":
                result[name]["checks"].append("at_most_one")
    return result


METRICS = catalog()


def compile_sql(name, period="total", by=None):
    """Only catalog-defined identifiers enter the SQL. Filter bounds are bound values."""
    info = METRICS[name]
    group = SPEC["groups"][info["group"]]
    src = SPEC["sources"][info["source"]]
    if period not in src["periods"]:
        raise ValueError(f"Use one of {src['periods']} for {name}")
    if by and by not in info["dimensions"]:
        raise ValueError(f"Unsupported dimension for {name}. Available {info['dimensions']}")
    relation, anchor, selection = src["table"], src["date"], "true"
    expressions = group.get("expressions", {})
    if by:
        detail = group["detail"]
        relation, selection = detail["table"], detail["filter"]
        anchor = f"cast(timezone('{SPEC['timezone']}', {info['time_dimension']}) as date)"
        expressions = detail["measures"]

    def measure(key):
        if key is None:
            return "NULL::bigint"
        return expressions.get(key, SPEC["aggregation"]["measure"].format(column=key))

    bucket = "'total'" if period == "total" else f"cast(date_trunc('{period}', {anchor}) as date)"
    dimension = f", {by}" if by else ""
    value = SPEC["aggregation"]["ratio"] if info["denominator"] else "numerator"
    return f"""with pooled as (
    select {bucket} as period{dimension},
           {measure(info['numerator'])} as numerator,
           {measure(info['denominator'])} as denominator
    from {relation}
    where ({selection}) and {anchor} >= ? and {anchor} < ?
    group by all
)
select *, {value} as value from pooled order by period{dimension}"""


def query(db, name, period="total", by=None, start=None, end=None):
    lo, hi = db.execute("select min(d), max(d) + 1 from main.mart_daily_performance").fetchone()
    start, end = start or lo, end or hi
    if not lo <= start < end <= hi:
        raise ValueError(f"Select a nonempty reporting interval within [{lo}, {hi})")
    if METRICS[name]["source"] == "cohorts" and (start.day != 1 or end.day != 1):
        raise ValueError("Retention filters require whole months")
    cursor = db.execute(compile_sql(name, period, by), [start, end])
    columns = [col[0] for col in cursor.description]
    return columns, cursor.fetchall()


def check(db):
    """Test all periods, then pool segmented components back to monthly values."""
    tested = 0
    for name, spec in METRICS.items():
        for related in spec["related"]:
            if related not in METRICS:
                raise ValueError(f"Invalid related metric {related}")
        for period in SPEC["sources"][spec["source"]]["periods"]:
            _, rows = query(db, name, period)
            if not rows:
                raise ValueError(f"Missing data for {name}")
            for bucket, num, den, value in rows:
                if den == 0:
                    valid = value is None and num == 0
                else:
                    valid = value is not None and isfinite(value)
                    if "nonnegative" in spec["checks"]:
                        valid = valid and value >= 0
                    if "at_most_one" in spec["checks"]:
                        valid = valid and value <= 1
                if not valid:
                    raise ValueError(f"Invalid {name} in {bucket}")
        for by in spec["dimensions"]:
            _, base = query(db, name, "month")
            _, split = query(db, name, "month", by)
            for month, num, den, _ in base:
                for i, expected in [(2, num), (3, den)]:
                    if expected is not None:
                        actual = sum(r[i] for r in split if r[0] == month)
                        if not isclose(actual, expected):
                            raise ValueError(f"{name}/{by} in {month}: {actual} != {expected}")
            tested += 1
    print(f"PASS {len(METRICS)} metrics, {tested} metric-dimension pairs")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("name", nargs="?", choices=sorted(METRICS))
    parser.add_argument("--period", choices=PERIODS, default="total")
    parser.add_argument("--by")
    parser.add_argument("--start", type=date.fromisoformat)
    parser.add_argument("--end", type=date.fromisoformat, help="exclusive end date")
    parser.add_argument("--db", type=Path, default=DEFAULT_DB)
    modes = parser.add_mutually_exclusive_group()
    for option in ("list", "describe", "check", "sql"):
        modes.add_argument("--" + option, action="store_true")
    args = parser.parse_args()
    if args.list:
        for key, metric in sorted(METRICS.items()):
            print(f"{key}\t{metric['unit']}\t{metric['description']}")
        return
    if not args.name and not args.check:
        parser.error("Select a metric or use --list or --check")
    try:
        if args.describe or args.sql:
            sql = compile_sql(args.name, args.period, args.by)
            print(sql if args.sql else json.dumps({**METRICS[args.name], "sql": sql}, indent=2))
            return
        with duckdb.connect(str(args.db), read_only=True) as db:
            if args.check:
                check(db)
            else:
                cols, rows = query(db, args.name, args.period, args.by, args.start, args.end)
                writer = csv.writer(sys.stdout, lineterminator="\n")
                writer.writerow(cols)
                writer.writerows(rows)
    except (ValueError, duckdb.Error) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
