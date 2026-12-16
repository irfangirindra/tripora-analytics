# Hotels semantic layer

The [catalog](metrics.yml) defines metrics for the published synthetic baseline. Use the read-only [query interface](query.py) after the warehouse build. Run commands from the Tripora project root.

~~~powershell
.venv/Scripts/python.exe warehouse/semantic/query.py --list
.venv/Scripts/python.exe warehouse/semantic/query.py booking_conversion --describe
.venv/Scripts/python.exe warehouse/semantic/query.py booking_conversion --period month
.venv/Scripts/python.exe warehouse/semantic/query.py payment_success --by method --period month
.venv/Scripts/python.exe warehouse/semantic/query.py zero_result_rate --by city --start 2027-03-01 --end 2027-04-01
.venv/Scripts/python.exe warehouse/semantic/query.py repeat30_rate --period month
.venv/Scripts/python.exe warehouse/semantic/query.py confirmed_gmv_idr --by policy --sql
.venv/Scripts/python.exe warehouse/semantic/query.py --check
~~~

## Reading the output

Each CSV row gives a period, optional dimension, numerator, denominator and value. Counts and money totals have an empty denominator. Ratios use pooled counts. For example, the January booking conversion is 776 confirmed journeys divided by 1,498 rendered journeys, or 0.518024. Multiply fractional rates by 100 for display. A zero denominator returns an empty value. A day with no activity contributes zero additive volume. Segmented queries return only observed groups.

- Date bounds are Jakarta calendar dates, inclusive start and exclusive end. Omitting both selects the full reporting window. Follow-up is available to mature outcomes. The payment attempt count excludes one attempt after March.
- The default period is total. Day, week and month return bucket start dates. Weeks begin Monday, including partial weeks at the edges. The EDA weekly CSV labels the same intervals by their last observed day.
- A retention cohort contains profiles grouped by the month of first observed confirmation. Use whole-month boundaries and either total or month. Repeat rates use profiles with 30 full days of shopping observation. March has only 24 mature entrants. The mart's pct30 is a rounded percentage. The catalog returns the underlying fraction.
- Confirmed journeys follow first form render. Confirmations and confirmed GMV follow first confirmation. Funded journeys follow first render, funded attempts follow attempt initiation, and funded orders follow funding time. Keep those cohorts separate.
- A single dimension may be requested per query. Use --describe to inspect allowed dimensions, expected grain, time anchor, interpretation, validation checks and related metrics. The SQL shown uses two date placeholders in start/end order. Parameter values are bound separately.

## Maintenance

Each YAML group inherits the proposed product analytics owner and reporting timezone. Measure keys map to additive mart columns unless an explicit expression is supplied. Ratio tuples identify numerator, denominator, unit and business definition. Sales velocity reuses the sales group's columns with a calendar-day denominator. A detail mapping declares the fact model, filter and aggregations used when grouping by dimension. Keep this file under source control as trusted SQL configuration. Query callers can choose only catalog names, periods and allowed dimensions.

Run --check after a change. It evaluates every supported period, validates numeric bounds and zero denominators, and compares segmented component totals with their monthly mart equivalents. The warehouse build separately checks marts against the source metrics and retention analysis. See [metric contracts](../../docs/hotels/analytics.md) and [EDA results](../../eda/INDEX.md).

Platform breakdowns include search sessions, payment attempts and origin checkout platforms for sales. The current catalog validates 61 metric-dimension pairs.
