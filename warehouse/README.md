# Tripora Hotels · Warehouse and metric contracts

The generated DuckDB database (`data/tripora.duckdb`) contains the published January–March 2027 synthetic baseline plus follow-up. Phase 3 models the source with dbt Core. Phase 4 provides a local YAML-driven metrics interface. The [catalog](semantic/metrics.yml) and [query guide](semantic/README.md) are the entry points for analytics.

## Quick start

From the project root, use the existing Windows environment. On a new machine with Python 3.13, first run the two setup commands.

~~~powershell
py -3.13 -m venv .venv
.venv/Scripts/python.exe -m pip install -r warehouse/requirements.txt
~~~

~~~powershell
.venv/Scripts/python.exe warehouse/build.py
.venv/Scripts/python.exe warehouse/build.py --verify
.venv/Scripts/python.exe warehouse/semantic/query.py booking_conversion --period month
.venv/Scripts/python.exe warehouse/semantic/query.py payment_success --period month --by method
~~~

Close open database handles before rebuilding on Windows. The [runner](build.py) reads only hotels.sqlite in a single read transaction. It copies typed columns directly through pandas without SQLite extensions. dbt builds in a temporary database under data. The runner replaces the published file only after all checks succeed. The verify option compares the published marts and semantic results without rebuilding. Use a full build to rerun dbt tests.

## Model map

| Layer | Grain and purpose |
| --- | --- |
| raw | 26 physical source tables. No simulator diagnostics or SQLite views. |
| [Staging](models/staging/sources.yml) | 26 main.stg_* views. Preserve source keys and cast instants to TIMESTAMPTZ and hotel calendar dates to DATE. |
| [Intermediate](models/core/core.yml) | int_booking_status collapses transitions by order. int_booking_journey retains unsubmitted forms. int_payment_lifecycle aggregates provider charges per attempt. int_login_flows resolves challenges per flow. |
| Dimensions | dim_customer uses profile_id, dim_hotel uses property_id, dim_date covers reporting and follow-up days. |
| Facts | fct_searches, fct_bookings, fct_payment_attempts, fct_cash_movements, fct_booking_nights and fct_inventory_nights preserve different grains. |
| [Daily mart](models/marts/mart_daily_performance.sql) | One row per Jakarta reporting day. Independent date anchors for each metric family. |
| [Retention mart](models/marts/mart_customer_retention.sql) | First-confirmation month per profile, calendar returns and mature 30-day repeat counts. Unobserved months remain null. |

Use the accepted quote to connect orders and rates. Aggregate payments and nights independently before joining to bookings. Use the historical checkout snapshot for guest share. A subsequent registration changes the customer dimension. A cancellation preserves confirmed GMV. Cash returns enter the ledger on settlement. The inventory fact is a snapshot. Use [movement replay](../eda/02-inventory.md) for historical availability.

## Review record

1. **Grain review.** Separate customer, journey, attempt, booking, night and cash movement grains. Pool ratio components before dividing. Keep follow-up available for maturity while excluding April activity from Q1 attempts.
2. **Integration.** The first dbt run passed but the DuckDB client left a count result open during reconciliation. The runner now drains it before reading marts. Nullable pandas types are normalized on both sides.
3. **Independent checks.** Rebuild passed 41 models and 62 data tests. Raw and staged row counts match SQLite. All 90 × 35 daily cells match [metrics.sql](../metrics.sql), and all 3 × 8 retention cells match [EDA cohorts](../eda/evidence/06_retention.csv). The CLI exercised 46 metrics and 61 metric-dimension pairs. Each monthly value was compared with the EDA exports, deriving retention fractions from the counts.
4. **Interpretation.** January booking conversion was 776 / 1,498 (51.80%). Calendar sales include 774 January confirmations. Their different anchors are intentional. For March only 24 entrants have 30 full days of observation.

## Changing the baseline

This is a full-refresh project for a fixed snapshot. The reporting timezone is Asia/Jakarta. Run [stage.py](stage.py) only when intentionally regenerating the staging SQL and key tests after a schema change. Review the generated diff and remove obsolete models explicitly. The published EDA exports are regression fixtures. Review and regenerate them separately before certifying another dataset. The [EDA report](../eda/REPORT.md) remains specific to the published seed.

The metric CLI supports one dimension at a time, with allowed dimensions defined per group. It returns CSV and SQL for inspection. The YAML is trusted project configuration. Knowledge retrieval, narrative generation and agent access policies remain subsequent phases.
