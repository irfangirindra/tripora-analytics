# Hotels · Baseline results and reproducibility

All data are synthetic. These counts describe seed 271828 with generator version 1.0 and the [physical assumptions](physical.md). The reporting window is 1 January through 31 March 2027 in Jakarta. Sessions, reviews, cash and inventory tables also contain follow-up. The final snapshot is 330 days from the start. Use the timestamps in runs for exact boundaries.

## Data access

Open [hotels.sqlite](../../data/hotels.sqlite) with a SQLite client. Run [metrics.sql](../../metrics.sql) for 90 daily cohorts. Use the [schema](../../schema.sql) for columns and foreign keys. The four views are journey_funnel, confirmed_orders, login_flows and cash_movements. Keep [diagnostics.sqlite](../../data/diagnostics.sqlite) out of customer-facing analysis. It holds config (1 row), visitors (10,000), visits (18,291) and decisions (71,248). The latter includes probabilities, outcomes and budget exposures for calibration.

| Table | One row per | Rows |
| --- | --- | ---: |
| runs | Reporting window and seed | 1 |
| users | Email-based profile | 3,542 |
| accounts | Verified account | 2,612 |
| sessions | Foreground session | 18,943 |
| events | Client or auth event, context stored as JSON | 136,575 |
| properties | Synthetic hotel | 18 |
| room_types | Property room category | 36 |
| rate_plans | Sellable plan | 72 |
| inventory_nights | Room type and local night at cutoff | 10,980 |
| searches | Search request including failures and revisions | 16,195 |
| quotes | Offer snapshot including refreshes | 4,955 |
| quote_nights | Quoted nightly price | 14,454 |
| journeys | First rendered form for an intent | 4,691 |
| journey_quotes | Quote attached to a journey | 4,868 |
| orders | Accepted booking submission | 3,155 |
| booking_nights | Booked night and final allocation state | 8,659 |
| inventory_movements | Nightly allocation change | 23,546 |
| booking_transitions | Effective booking state change | 13,005 |
| payment_attempts | Initiated payment | 3,072 |
| captures | Provider charge including late charges | 2,692 |
| refunds | Requested full return | 570 |
| refund_transitions | Refund status change | 1,164 |
| vouchers | Confirmation document | 2,316 |
| messages | Outbound voucher or reminder | 3,783 |
| message_events | Delivery or engagement step | 14,310 |
| reviews | Accepted review | 460 |

## Reconciliation

- Of 4,691 rendered journeys, 3,155 submitted, 2,393 funded and 2,316 confirmed (49.37% of renders). Payment success uses 2,393 funded attempts out of 3,072. The other 299 captures arrived late.
- The 2,316 confirmations comprise 2,007 completed stays, 194 cancellations, 94 no-shows and 21 unresolved stays. All 77 supplier failures and 299 late captures were refunded alongside the 194 cancellations. The 762 expired bookings include unpaid and late-paid orders.
- First-confirmation GMV is IDR 4,835,202,800. Net cash through March is IDR 4,456,425,200. Later settlements bring lifetime net cash to IDR 4,348,311,200. Never sum order amounts after joining to individual attempts or nights.
- 1,529 confirmations were guest checkouts. Across funded guest purchases, 142 profiles purchased in separate origin sessions. 271 guest-created profiles later registered. Prior guest snapshots retain null account IDs.
- The population contains 4,084 Explorers, 2,905 Leisure planners, 1,503 Business travelers and 1,508 Last-minute travelers. At rate selection, ordinary sensitivity saw 2,691 within-budget and 2,037 over-budget offers. High sensitivity saw 2,737 and 2,508 respectively. Every property received orders.

## Build and verification

Use Node.js 24 with built-in SQLite from the project directory. No external packages or Python environment are required. Build into a new directory. Existing database files are protected from replacement.

~~~sh
node build.mjs scratch/fresh 271828 baseline
node verify.mjs data scratch/fresh
node --test scenarios.test.mjs
node compare.mjs scratch/replication
~~~

The scenario tests target the published seed by default. They combine isolated decision tests and queries against actual records. They do not inject every boundary into a full production-like payment service. The verifier checks all supplied databases for integrity, relationships, time windows, stock, cash, identity, calibration and outcome evidence. The comparison script reuses existing runs in its output directory. Use a new path after generator changes. A full comparison creates ten pairs of files, roughly 600 MB. The primary database SHA-256 is `63f0e21334a8f9ae3e455d03fb18cd267555c7a3ecf13c3dc0640df9deef1f86` on Node 24.24.0. A second build matched both database files byte for byte.

## Review and iteration

The first audit found 195 sessions where auth events recorded an account but the session snapshot omitted it. Login now updates the account independently of foreground activity. The revised data passed the event-to-session checks. Both sensitivity groups saw both price conditions, so the first calibration retained the proposed budget bands.

Controlled runs modify one condition at a time. The incident window covers reporting days 41–54 inclusive. These experimental results and the diagnostic configuration belong outside an analytics agent's inputs.

| Intervention | Baseline | Controlled run |
| --- | --- | --- |
| Reject 70% of Android 2.1 submit clicks in the window | 152/228 submitted by first render | 40/229 |
| Deliver provider B codes after 310 seconds | 118/135 verified by request time | 0/143 |
| Delay confirmation ingestion by three days | 382/382 visible at window close | 310/382 visible, 382/382 after backfill |

Shared stock propagates changes across users. The differences below are peak minus baseline with matched seeds. Arrival counts refer to searches requesting arrival on days 43–49. Only the arrival weights change. Empty searches and confirmations cover the entire run.

| Seed | Peak-week arrival requests | Empty searches | Sold-out submissions | Confirmations |
| --- | ---: | ---: | ---: | ---: |
| 271828 | +600 | +106 | −4 | −7 |
| 271829 | +668 | +114 | 0 | −47 |
| 271830 | +607 | +279 | +5 | −39 |

The increase in empty searches was consistent across these three pairs. Sold-out submissions moved in both directions. Three seeds are insufficient to estimate a population effect.

## Interpretation limits

The baseline models a small online allotment, uniform destination choice and one preferred offer per successful comparison. It tracks up to three visible impressions. Direct property entry, multi-device switches, shared inbox collisions and duplicate provider charges are outside ordinary traffic. Some are exercised only in fixtures. The service clock uses whole seconds with inclusive integer delay endpoints. Cancellation requires at least 20 seconds for preview and commit. Registration is represented by account verification timestamps. A verified booking link is an assumed authorization outcome. No raw email, OTP, real traveler or external hotel data is included. Forecasts and real-world causal claims would require separate evidence.
