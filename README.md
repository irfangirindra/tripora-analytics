# Tripora Analytics

Tripora is a fictional travel platform for studying how business definitions shape answers to questions about product performance. All examples are synthetic. The **Hotels synthetic dataset** includes 26 SQLite source tables, four analytical views and a separate diagnostic database.

**Can booking conversion fall while payment success improves?** Yes. A room can sell out before payment, or a supplier can reject a reservation after payment. A dashboard that counts successful payments as confirmed stays would miss both distinctions.

## Start here

[Live portfolio](https://irfangirindra.github.io/tripora-analytics/) · [Try the offline demo](https://irfangirindra.github.io/tripora-analytics/offline.html)

**[Tripora · Portfolio case study](docs/index.html)**

[Publish the demo and reproduce the full pipeline](PUBLISH.md). The public source package omits local databases. Generate them before opening database links.

Try **Grafik konversi booking mingguan per interface** in Offline. Switch time grains and compare Android, iOS and Web. Drag the timeline slider to inspect pooled results.

**[Tripora Analytics · Chat demo](docs/offline.html)** · [GitHub Pages and LLM setup](ask/API.md)

Use Offline for a standalone demo or [LLM + KB](docs/llm.html) with the [local server](ask/API.md). Type $ to insert a metric. Try 'Konversi booking per bulan'. The offline demo uses a fixed aggregate snapshot and requires no credentials.

**[Ask Tripora · Open the offline prompt explorer](Ask-Tripora.html)** · [Examples and limitations](ask/README.md)

[DuckDB warehouse and build guide](warehouse/README.md) · [Metric catalog and queries](warehouse/semantic/README.md)

**[Read the portfolio report · More searches, fewer matches](eda/REPORT.md)**

Open [the baseline database](data/hotels.sqlite) and run [the daily metrics query](metrics.sql). See [results and reproduction instructions](docs/hotels/results.md) for table counts, test commands, experiments and limitations. The [physical design](docs/hotels/physical.md) explains supply, pricing and the simulation clock.

## Read the design

| Document | Question it answers |
| --- | --- |
| [Hotel journey](docs/hotels/journey.md) | What does a traveler see, and where can they leave or return? |
| [Business rules](docs/hotels/rules.md) | What happens to the room, money and booking at each boundary? |
| [Data and metrics](docs/hotels/analytics.md) | Which records establish the facts, and what counts as conversion? |
| [Acceptance scenarios](docs/hotels/scenarios.md) | How will we check that generated data follows the design? |
| [Simulation method](docs/hotels/simulation.md) | How do we generate correlated decisions, order events and evaluate a run? |
| [Behavioral simulation design](docs/hotels/behavior.md) | Who returns, when do they travel and how do they move through checkout? |
| [Project handoff](HANDOFF.md) | What is settled and what should we design next? |

## Guest checkout

Two paid guest bookings with the same normalized contact email share one customer profile. Each order keeps its original session, journey and login status. Registration can change the profile later without rewriting the orders. This lets us study repeat purchases before registration.

## Scope and roadmap

The baseline covers Indonesian hotels, IDR, one room per booking, prepaid rates and domestic trips. It includes 10,000 synthetic visitors over 90 reporting days plus follow-up. The source, EDA, DuckDB warehouse and semantic metric catalog are implemented. A local prompt explorer uses the catalog and selected EDA findings.

1. **Define Hotels** — document journeys, rules, data relationships and test cases.
2. **Simulate** — generate connected event and transaction histories with a fixed seed, plus controlled incidents.
3. **Model and explore** — use DuckDB and dbt to reconcile facts, build funnels and investigate anomalies.
4. **Capture knowledge** — validate metric definitions against the data and package verified queries and investigation guides for agents.
5. **Build and evaluate** — answer natural language questions through a read-only application and compare answers against independent reference results.

## Design references

Traveloka's public [hotel booking guide](https://www.traveloka.com/en-id/help/hotel/accommodation-booking/pre-booking/hotel-room-information/how-do-i-book-a-hotel-through-traveloka) informed the sequence from search through room choice, contact details, payment and voucher retrieval. Its [accommodation refund policy](https://www.traveloka.com/en-id/refund/hotel) illustrates why rate terms and fulfillment failures matter.

Tripora uses original rules, event names, timings, prices and examples. They do not describe Traveloka's internal systems or measured performance. No employer data, private schemas or customer records are required.


## Python exploration

Open the [interactive trend report](eda/trends.html) or follow the [Python walkthrough](eda/README.md) to reproduce monthly, weekly and rolling metrics.

See [Hotels EDA 01–07](eda/INDEX.md) for the analysis notes and supporting evidence.









