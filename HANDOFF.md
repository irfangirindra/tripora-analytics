# Tripora handoff · 16 December 2026

Both chat editions now use a dark, text-only brand and centered composer. The offline evaluation passed on 16 December 2026. Chrome smoke tests passed at 504 and 1264 pixels. Live provider checks remain open. Discuss the project in Indonesian and write repository content in English. Start with [Next session](NEXT_STEPS.md) before making changes.

## Current state

| Area | Evidence and limits |
| --- | --- |
| Synthetic Hotels data | [Generation results](docs/hotels/results.md) cover 26 source tables, four views and a separate diagnostic database. The reporting window is January–March 2027. |
| EDA | [Portfolio report](eda/REPORT.md) and [seven investigations](eda/INDEX.md) include reproducible evidence and interpretation limits. |
| Warehouse | [DuckDB and dbt](warehouse/README.md) passed 62 data tests. Daily values matched SQLite and retention matched EDA. |
| Metrics | [Semantic interface](warehouse/semantic/README.md) covers 46 metrics and 61 metric-dimension combinations. Preserve [metric grains and cohort anchors](docs/hotels/analytics.md). |
| Offline chat | [Open the demo](docs/offline.html). Type $, select a metric and add a month or breakdown. The browser uses embedded aggregates. [Ask Tripora](Ask-Tripora.html) is the earlier explorer. |
| LLM chat | [Live interface](docs/llm.html) requires the [local server](ask/server.py). It sends the [Hotels KB](knowledge_base/hotels.md) and selected catalog metadata to a model. DuckDB computes the answer. The HTTP flow passed with a mock provider only. |
| Release | [Portfolio](https://irfangirindra.github.io/tripora-analytics/) and [offline demo](https://irfangirindra.github.io/tripora-analytics/offline.html) are live on GitHub Pages from main /docs. The local backend is intended for loopback use only. |

## Working conventions

Use Node.js 24 for the generator and Python 3.13 for analysis, dbt and the local server. The current Windows .venv depends on scratch/cpython. Keep that directory intact. For another checkout follow the [environment guide](warehouse/README.md).

Edit chat sources under ask and rebuild with the [documented workflow](ask/API.md). Both HTML editions are generated. History lasts until reload and each question is interpreted independently. Keep diagnostics, intervention settings and credentials out of the published site and model context.

## Settled decisions

- Simulate 10,000 visitors over 90 reporting days. Start with one prepaid room per Indonesian hotel order, IDR and Asia/Jakarta reporting.
- Guest checkout is allowed. At first eligible capture, reuse or create one profile per trimmed, lowercased contact email. Preserve dots and plus tags. Two separate sessions and paid guest orders can share one profile.
- Use profile_id as the customer key. No separate identity mapping table. A shared email can represent multiple people. Matching never grants booking access.
- Preserve profile creation source, current registration status and login status at order submission separately. Registration never rewrites old transactions.
- Booking conversion counts confirmed journeys over rendered journeys. Payment success and hotel confirmation are separate events.

- Use [hybrid probabilistic simulation](docs/hotels/simulation.md) with purchase intent, budget and price sensitivity. The method is agreed. The first baseline uses configurable synthetic assumptions documented in the physical design.


## Public release · 16 December 2026

[Release guide](PUBLISH.md) covers both local archives. Weekly platform charts passed Chrome smoke checks on two widths. All four deployed pages returned HTTP 200 without credentials and matched local HTML. Offline prompt tests passed on the deployed file. Physical device testing and live provider validation remain open.


