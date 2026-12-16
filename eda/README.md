# Hotels EDA 01 · Reading a trend

Open [the offline report](trends.html) in a browser. Switch between daily observations and trailing seven-day windows. The report is tied to the published synthetic baseline. All dates use Asia/Jakarta.

## Run locally

The current Windows workspace has a project-local Python 3.13.7 environment. Its base interpreter lives in scratch/cpython/tools. Keep that directory while using the current environment. On another checkout with Python 3.13 installed, run the first two commands to create the environment. On this machine start with the third command from the project root.

~~~powershell
py -3.13 -m venv .venv
.venv/Scripts/python.exe -m pip install -r eda/requirements.txt
.venv/Scripts/python.exe eda/explore.py
.venv/Scripts/python.exe eda/test_metrics.py
.venv/Scripts/python.exe -i eda/metrics.py
~~~

## Reproduce the reasoning

1. Read [metrics.sql](../metrics.sql) and the [cohort definitions](../docs/hotels/analytics.md). The query retains numerator and denominator counts. Python sums the counts before dividing. A missing denominator yields a missing rate. The database opens read-only.
2. In the interactive Python session inspect [monthly.csv](monthly.csv). Follow a single group from first render to funding and confirmation. January had 776 eventual confirmations among its rendered journeys and 774 confirmations recorded during the calendar month. A journey can cross midnight.
3. Compare [daily.csv](daily.csv) with [rolling7.csv](rolling7.csv). The 84 overlapping windows smooth volatility. For independent calendar buckets use [weekly.csv](weekly.csv) and filter complete_week. Weekly dates mark the last observed day, monthly dates mark the first. The first and last weeks contain only three days each.

~~~python
m = frames["monthly"]
print(m[["rendered", "submitted", "funded", "confirmed"]])
print((100 * m.booking_conversion.diff()).round(2))  # percentage points
w = frames["weekly"].query("complete_week")
print(w[["attempts", "payment_success", "booking_conversion"]].round(3))
print(m[["submission_rate", "funding_per_submission", "confirmation_per_funded"]])
~~~

## Findings and limits

- Booking conversion fell 4.92 percentage points in February. Submission declined from 69.49% to 65.65% and funding per submitted order fell from 77.52% to 73.19%. The supplier confirmation fraction improved. Multiply the three stage rates to reproduce booking conversion. Payment success uses attempts, so it cannot replace funding per submission.
- Empty searches increased from 2.82% to 25.41% across the quarter. [Initial searches by city](first_searches.csv) exclude revisions and service errors. The rise persists in every city. The simulator begins with no advance bookings and accumulates returning traffic. Check inventory at search time and requested arrival dates before attributing the trend to demand or seasonality. The final inventory snapshot cannot reconstruct earlier availability on its own.
- March daily GMV reached IDR 60.34 million versus IDR 49.04 million in February. [Booking value](booking_value.csv) decomposes it into confirmations per day × nights per confirmation × all-in GMV per night. The last factor includes taxes and fees. GMV measures confirmed value, while cash reflects captures and settlements.

The tests check calendar boundaries, pooled rates, empty denominators, money totals and the funnel identity. The report uses mature outcomes observed through the simulation cutoff. Live dashboards would need provisional cohort labels.

Continue with the [complete EDA findings and reproduction guide](INDEX.md).
