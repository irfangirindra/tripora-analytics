# Tripora Analytics

**Why did hotel searches rise 43% while confirmed bookings grew just 6%?** I built a synthetic hotel booking platform to trace that gap from room availability through checkout, payment and supplier confirmation.

[**Explore the case study**](https://irfangirindra.github.io/tripora-analytics/) · [**Try the interactive demo**](https://irfangirindra.github.io/tripora-analytics/offline.html) · [Read the analysis](eda/REPORT.md)

The project follows 10,000 simulated visitors across 18 hotels in six Indonesian cities from January through March 2027. All transactions and behavioral assumptions are synthetic.

## Where the gap opened

![From January to March, empty searches rose from 2.82% to 25.41%. Confirmations per search fell from 17.66% to 13.00%, while confirmations per form fell from 51.80% to 49.49%.](eda/figures/search.svg)

March had 1,899 more successfully processed searches than January. Only 424 of that increase came from searches with an available offer. The checkout dashboard missed most of the change because travelers with no available room never reached a booking form.

I replayed inventory holds and releases at the time of each search. The reconstructed offer counts matched **all 16,038 successful searches**. Of the 1,599 empty results in March, 1,440 included at least one fully booked night. The other 159 had rooms each night but no single room type available for the entire stay.

**What I would test first:** start the simulation with existing reservations to account for January's unusually open inventory. If shortages persist, test additional rooms on high-demand dates and track both empty searches and confirmations per search. [Inventory evidence](eda/02-inventory.md) · [Funnel analysis](eda/03-funnel.md)

## Explore the data

Open the [browser demo](https://irfangirindra.github.io/tripora-analytics/offline.html) and try `$booking_conversion weekly by platform`. Compare Android, iOS and Web, inspect the weekly denominators or download the result as CSV. Type `$` to browse all 46 metrics. The demo supports English and Indonesian and runs without an account or API key.

The [optional local assistant](ask/API.md) uses a language model to select a metric from the catalog. A Python backend validates the request and runs a read-only DuckDB query. The HTTP integration has been tested with a mock provider. Live model accuracy remains unverified.

## How the project works

| Stage | Implementation | Evidence |
| --- | --- | --- |
| Simulate | Node.js generates event histories and bookings against shared nightly inventory in SQLite. | [Business rules](docs/hotels/rules.md) · [25 scenarios](docs/hotels/scenarios.md) |
| Analyze | Python and pandas reconstruct availability, payment retries, repeat purchases and cash settlements. | [Seven investigations](eda/INDEX.md) · [Analysis code](eda/investigate.py) |
| Model | dbt Core builds 41 DuckDB models with 62 data tests. | [Warehouse design](warehouse/README.md) · [Daily mart](warehouse/models/marts/mart_daily_performance.sql) |
| Define metrics | A YAML catalog sets the grain, date anchor, aggregation and permitted breakdowns for each metric. | [Catalog](warehouse/semantic/metrics.yml) · [Query examples](warehouse/semantic/README.md) |
| Deliver | A static chat interface explores aggregate data. The optional backend adds a model and a curated knowledge base. | [Interface](ask/README.md) · [Knowledge base](knowledge_base/hotels.md) |

The daily mart matched the [independent SQLite query](metrics.sql) across 90 dates and 35 columns. One example shows why date anchors matter. January had 776 journeys that eventually converted and 774 bookings confirmed during the month. The first measure follows the form opening date. The second follows the confirmation date.

## Reproduce the baseline

Use Node.js 24.24.0 for the recorded seed. From a fresh checkout, generate the local databases and run the source checks.

```sh
node build.mjs data 271828 baseline
node verify.mjs data
node --test scenarios.test.mjs
```

Continue with the [full reproduction guide](REPRODUCE.md) for Python 3.13, dbt, the EDA exports and the offline demo. Generated databases, credentials and local environments stay outside version control.

## Design references

Traveloka's public [hotel booking guide](https://www.traveloka.com/en-id/help/hotel/accommodation-booking/pre-booking/hotel-room-information/how-do-i-book-a-hotel-through-traveloka) and [refund policy](https://www.traveloka.com/en-id/refund/hotel) informed the user journey. Tripora's rules, rates and results are fictional.
