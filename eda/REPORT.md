# Tripora Hotels | More searches, fewer matches

**Exploratory data analysis · Indonesia · January–March 2027 · Synthetic portfolio case study**

[Interactive demo](https://irfangirindra.github.io/tripora-analytics/offline.html) · [Analysis notes and evidence](INDEX.md) · [Metric definitions](../docs/hotels/analytics.md)

## Executive brief

March was the strongest month for confirmed booking value, averaging **IDR 60.34 million per day**. Yet one in four hotel searches returned no offers. Both results can be true. Travelers who booked stayed longer than in February, while a growing share of searches ended before travelers could even open a booking form.

**Decision for the next planning cycle:** prioritize a targeted availability test. Monitor confirmations per search alongside checkout conversion. A checkout dashboard alone would miss the largest deterioration in this quarter.

| Quarter at a glance | Result | How to read it |
| --- | ---: | --- |
| Successful searches | 16,038 | Includes revised searches and empty results |
| Searches with no offers | 2,644 | 16.49% of successful searches |
| Booking forms opened | 4,691 | One count per checkout journey, including resumed drafts only once |
| Confirmed bookings | 2,316 | 49.37% of rendered journeys reached confirmation |
| Purchasing profiles | 1,905 | Customers identified by email-based profile |
| Confirmed gross merchandise value (GMV) | IDR 4.84 billion | Booking value at first confirmation, before subsequent cancellations |

## 1. Where did the additional searches go?

![January to March empty searches rose from 2.82% to 25.41%, while confirmations per search fell from 17.66% to 13.00%.](figures/search.svg)

Between January and March, successful searches increased by **1,899**. Only **424** of that increase came from searches returning at least one offer. The other **1,475** were additional empty searches. These are search requests, so a traveler trying several dates contributes several observations.

| Stage | January | February | March |
| --- | ---: | ---: | ---: |
| Successful searches | 4,394 | 5,351 | 6,293 |
| Searches with an offer | 4,270 | 4,430 | 4,694 |
| Journeys reaching a form | 1,498 | 1,540 | 1,653 |
| Submitted orders | 1,041 | 1,011 | 1,103 |
| Funded orders | 807 | 740 | 846 |
| Journeys reaching confirmation | 776 | 722 | 818 |

The denominator changes the diagnosis. In March, **818 of 1,653** journeys converted after reaching a form. The same 818 confirmations represented just **13 of every 100** successful searches. March checkout conversion recovered from February, but confirmations per search continued to fall.

### What the inventory history revealed

I reconstructed availability at each search by replaying room holds and releases across every requested night. The reconstruction matched all 16,038 successful search results. Of March's 1,599 empty searches:

- **1,440** included at least one night when every eligible room type in the destination was full.
- **159** had rooms available each night, but no single room type covered the entire stay.

Earlier reservations mattered. Temporarily removing inventory commitments from prior months restored at least one offer in 1,528 March misses. This exercise held subsequent searches and reservations fixed. It cannot tell us how many additional bookings would have occurred.

The simulator starts January with no prior reservations. That makes January an unusually favorable comparison point. Even after excluding repeat searches for revised dates, empty results increased in all six cities. In March, the rate ranged from 16.35% in Yogyakarta to 31.97% in Bandung.

[Inventory replay](02-inventory.md) · [Search and checkout funnel](03-funnel.md)

## 2. Why did checkout conversion dip in February?

For every 100 rendered journeys, approximately 52 converted in January, 47 in February and 49 in March. February's decline appeared on Android, iOS and web.

| Conditional step | January | February | March |
| --- | ---: | ---: | ---: |
| Submitted among rendered journeys | 69.49% | 65.65% | 66.73% |
| Funded among submitted orders | 77.52% | 73.19% | 76.70% |
| Hotel confirmed among funded orders | 96.16% | 97.57% | 96.69% |

The first two steps weakened in February. Hotel confirmation improved. Across the quarter, 880 of 1,536 journeys without an order had no recorded validation of guest details. Observing the last recorded step tells us where to investigate. It cannot distinguish confusion, a technical issue or a change of plans.

![Card funding rates were above 88% in all months. Virtual account funding ranged from 62.42% to 65.18%.](figures/payments.svg)

Payment attempts reveal a second issue. Virtual accounts represented 42.25% of January attempts and 49.18% in February. Applying January's method mix to February's success rates gives **77.82%**, compared with the observed **75.98%**. The mix shift accounts for roughly 1.85 percentage points of the 4.24-point decline under this calculation. Success also fell within both methods.

All 298 late charges from attempts started during the quarter came from virtual accounts. In this simulation, verification can take up to 18 minutes while the room hold lasts 15 minutes from order submission. A blanket extension would tie up scarce rooms for longer. Testing faster verification first avoids that trade-off.

[Payment analysis and method mix](04-payment.md)

## 3. Did customers come back?

Among the 1,264 purchasing profiles with a full 30 days of observation, **235 made another confirmed booking**. Each profile belongs to the checkout group of its first observed confirmation.

| First checkout | Eligible profiles | Repeat purchasers | 30-day repeat rate |
| --- | ---: | ---: | ---: |
| Guest | 894 | 133 | 14.88% |
| Signed in | 370 | 102 | 27.57% |
| **Total** | **1,264** | **235** | **18.59%** |

Frequent travelers may be more inclined to sign in. Requiring an account could introduce checkout friction without changing travel frequency. Guest checkout accounted for 1,529 of 2,316 confirmations, so an optional invitation after purchase is a lower-risk experiment.

Only 24 of March's 665 new purchasing profiles had 30 days of observation. Comparing their repeat rate with all January customers would give a misleading impression of retention. A profile represents an email identity and may combine several travelers or split one traveler across addresses.

[Customer segments](05-customers.md) · [Cohorts and observation windows](06-retention.md)

## 4. Why did daily booking value reach a high in March?

![Daily confirmed GMV rose from IDR 49.04 million in February to 60.34 million in March. Nights per booking rose from 2.42 to 2.80.](figures/value.svg)

Daily GMV grew **23.0%** from February to March. Daily confirmations increased only **2.0%**. The larger movement was in the value of each booking.

| Driver | February | March |
| --- | ---: | ---: |
| Confirmations per day | 25.86 | 26.39 |
| Nights per confirmed booking | 2.42 | 2.80 |
| All-in GMV per booked night | IDR 784,567 | IDR 816,067 |
| Average booking value | IDR 1.90 million | IDR 2.29 million |

Multiply the first three rows to reconstruct daily GMV, allowing for rounding. The nightly figure includes taxes and fees and varies with the mix of hotels and rate plans. It cannot establish that individual hotels raised prices.

### From booking value to cash

| Reconciliation across the complete lifecycle | IDR |
| --- | ---: |
| Confirmed booking value | 4,835,202,800 |
| Less value of 194 cancelled bookings | −486,891,600 |
| **Net cash after all settlements** | **4,348,311,200** |

Net cash at March close was IDR 4,456,425,200. Follow-up charges and settlements reduced it by IDR 108,114,000. All 570 refunds settled. Refunds for late payments and hotel rejections reversed charges that never entered confirmed GMV. Deducting them from GMV again would double-count those losses.

All cancellations were under Flex. Among the 1,428 confirmations still eligible for cancellation, 13.59% cancelled. Saver disallows voluntary cancellations. Neither GMV nor net cash measures platform revenue or profit.

[Value, policy and refund reconciliation](07-value.md)

## 5. Recommended decisions

| Priority and owner | Proposed action | How to judge the result |
| --- | --- | --- |
| 1 · Hotel supply | Repeat the simulation with advance reservations before January. If shortages persist, test extra rooms on frequently full Bandung and Denpasar dates against matched dates with unchanged supply. | Look for fewer empty initial searches **and** more confirmations per search. Check cancellations and booking value per night. |
| 2 · Payments | Test faster virtual account verification with the existing hold duration. | Compare late charges per attempt and funding per submitted order. Monitor refund volume and inventory held. |
| 3 · Checkout | Track form field errors and login interruptions before redesigning guest details. | Compare validation and submission rates by platform. Confirm that improvements carry through to bookings. |
| 4 · Customer growth | Randomly offer some first-time guest purchasers an optional registration invitation after confirmation. | Compare 30-day repeat purchases for all assigned profiles after full follow-up. Track opt-outs and cancellations. |

These are proposed experiments. The descriptive analysis does not establish their incremental impact.

## Scope and reproducibility

This portfolio project uses **10,000 synthetic visitors**, six Indonesian cities and 18 fictional hotels. Reporting covers 1 January through 31 March 2027 in Jakarta time. The model supports one prepaid room per order. Results illustrate the behavior of one simulated baseline and should not be used as market benchmarks.

- **Tools:** Python, pandas and SQLite for analysis, Plotly for the interactive report and SVG for the embedded charts.
- **Time:** search metrics follow submission, funnel metrics follow first form render, payment success follows attempt start and GMV follows confirmation. January had 776 eventually confirmed journeys and 774 confirmations dated in January. Both counts are correct for their respective questions.
- **Follow-up:** open bookings mature beyond March. The quarter contains 3,071 payment attempts. One additional attempt during follow-up brings the full count to 3,072. The 21 unresolved stays remain unresolved.
- **Checks:** recompute rates from pooled counts, deduplicate refreshed quotes, reconcile movements to cash and verify cohort eligibility. Use the [reproduction guide](INDEX.md) and then run `.venv/Scripts/python.exe eda/figures.py` from the project root to rebuild the charts.

[Source schema](../schema.sql) · [Daily metrics SQL](../metrics.sql) · [Python analysis](investigate.py) · [Chart source](figures.py)
