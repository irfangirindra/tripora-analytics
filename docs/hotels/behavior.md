# Hotels · User behavioral simulation design

**Phase 0 · Baseline v1.** All numbers are synthetic design inputs or illustrative calculations. They are configurable and carry no claim about observed Indonesian travel behavior. [Business rules](rules.md) govern eligibility and state changes. [Analytics](analytics.md) defines observable events, cohorts and denominators.

The [simulation method](simulation.md) defines how to sample, schedule and validate these decisions. All behavioral probabilities below are synthetic inputs. Realized rates depend on the opportunities visitors encounter.

## 1. Visitor mix and trip intent

Draw one persistent persona per visitor from the mix below. The 10,000 visitors are simulated people entering Hotels over 90 Jakarta calendar days. A visitor can have several sessions, journeys and contact addresses. Keep the visitor key and persona in simulation diagnostics only. Use profile_id for customer reporting.

| Persona | Mix | Return | Short gap | Two adults | Flex preference | Typical behavior |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Explorer | 40% | 35% | 50% | 65% | 40% | Compares options, often leaves before checkout |
| Leisure planner | 30% | 60% | 35% | 85% | 70% | Plans longer stays and revisits a shortlist |
| Business traveler | 15% | 75% | 20% | 10% | 80% | Books frequent short trips and often signs in |
| Last-minute traveler | 15% | 25% | 80% | 45% | 20% | Searches close to arrival and decides quickly |

After each shopping visit, draw a Bernoulli return using the persona rate, up to six shopping visits including the first. On return, use the short-gap probability to choose a uniform delay of 1–12 hours, otherwise 2–21 days, from the last foreground action. Stop new shopping visits at the reporting boundary. Late entrants have less opportunity to return. Registration, voucher and review activity do not trigger another return draw. Derive actual sessions from foreground timestamps under H04.

For a fresh search, choose a destination uniformly from configured domestic cities. Draw occupancy and preferred policy independently given persona. Choose the cheapest available matching offer by all-in IDR, breaking ties by offer ID. If the preferred policy is absent, use the cheapest eligible alternative. Keep preferences fixed on a repeat search for the same trip.

| Persona | Lead days 0 / 1–3 / 4–14 / 15–60 / 61–180 | Nights 1 / 2–3 / 4–7 / 8–30 |
| --- | --- | --- |
| Explorer | 5 / 15 / 35 / 35 / 10 | 30 / 45 / 20 / 5 |
| Leisure planner | 2 / 8 / 25 / 50 / 15 | 10 / 50 / 35 / 5 |
| Business traveler | 10 / 45 / 35 / 9 / 1 | 55 / 35 / 8 / 2 |
| Last-minute traveler | 55 / 40 / 5 / 0 / 0 | 60 / 35 / 5 / 0 |

Each cell is a categorical distribution in percent. Draw nights uniformly within the selected band. For lead time, divide each band's mass equally among its days before applying calendar weights. Remove same-day candidates at or after 18:00 property time and normalize across all remaining days. Recheck H03 at submission.

### Variation within a persona

Draw price sensitivity once per visitor. Draw purchase intent and a nightly room budget once per new trip at discovery. Sample these three traits independently conditional on persona. Keep them through date retries, quote refreshes and draft resumes. A return that starts fresh discovery starts a new trip. Keep these latent traits in simulation diagnostics only.

| Persona | Intent, low / medium / high (%) | Nightly budget, low / middle / high (%) | Probability of high price sensitivity |
| --- | --- | --- | ---: |
| Explorer | 55 / 35 / 10 | 50 / 40 / 10 | 75% |
| Leisure planner | 20 / 50 / 30 | 30 / 50 / 20 | 60% |
| Business traveler | 10 / 35 / 55 | 10 / 45 / 45 | 25% |
| Last-minute traveler | 10 / 30 / 60 | 40 / 45 / 15 | 45% |

Use provisional all-in nightly budgets of IDR 400,000 / 800,000 / 1,500,000 for the three bands. Multiply by nights for the whole room. Compare the quoted total including taxes and fees with this stay budget. Match budget bands against the future catalog before locking them.

Apply modifiers **only at view → select rate** in section 4. This isolates price effects before form render. Use the candidate offer from the cheapest matching offer rule above. Budget is a soft preference. Expensive offers can still be selected.

| Condition | Factor |
| --- | ---: |
| Low / medium / high intent | 0.75 / 1.00 / 1.15 |
| Total at or below stay budget, either sensitivity | 1.00 |
| Total above budget, ordinary sensitivity | 0.85 |
| Total above budget, high sensitivity | 0.55 |

Multiply the persona base by one intent factor and one price factor. Clamp to [0, 1] and draw once. For a high-intent Leisure planner with high sensitivity and two nights at the middle budget, IDR 1,600,000 gives 55% × 1.15 = 63.25%. At IDR 1,700,000 the probability falls to 34.7875%. Use full precision for draws. The later quote-change decision has its own probability. Do not apply these factors again there.

## 2. Seasonality and observation

Use a configurable start date (proposed 1 January 2027). Sample first visits with replacement. Multiply the applicable weights, then divide each candidate weight by the sum over its candidate set. This redistributes a fixed population. Return visits follow their delay draws without another traffic multiplier.

| Calendar effect | Baseline | Adjustment |
| --- | --- | --- |
| First visit, Jakarta | 1 per date | Sat–Sun ×1.30 for Explorer and Leisure, ×0.65 for Business, ×1.10 for Last-minute |
| First visit hour, Jakarta | 00–05 / 06–11 / 12–17 / 18–23 | 5 / 20 / 30 / 45% by block, uniform seconds within block |
| Arrival, property calendar | 1 per candidate day before weighting by lead mass | Fri–Sat ×1.60 for Explorer and Leisure, Mon–Thu ×1.40 for Business, otherwise ×1 |
| Optional synthetic peak | Disabled | Arrival on reporting dates 43–49 inclusive ×2 for all personas |

Use the same calendar dates in the property zone for the peak. Keep arrival candidates beyond day 90. Compare peak on/off with identical supply and seed. More concentrated arrivals can exhaust stock through H05. Do not apply a second conversion penalty. No real holiday calendar is assumed.

Continue open visits and downstream events beyond day 90. Allow at least 24 h 17 min after each first render for conversion maturity. Follow stays through actual checkout and the 14-day review window where evidence exists. Mark incomplete observations at the run cutoff under H28.

## 3. Identity decisions

| Persona | Registered at entry | Choose guest if registered | Reuse previous contact | Register after guest capture |
| --- | ---: | ---: | ---: | ---: |
| Explorer | 10% | 55% | 75% | 8% |
| Leisure planner | 25% | 35% | 90% | 20% |
| Business traveler | 65% | 10% | 95% | 35% |
| Last-minute traveler | 15% | 60% | 80% | 12% |

1. Assign a private synthetic primary address. For registered entrants, seed a verified registration before entry. Start each fresh shopping visit signed out. An unregistered visitor proceeds as a guest. A registered visitor choosing authentication starts one OTP flow at the form. Verification succeeds with probability 92% within 30–240 seconds. Otherwise the flow times out after ten minutes and 60% continue as guests. Apply H10 and refresh stale quotes.
2. At contact entry, use the primary address on first use. On later journeys reuse the last submitted contact with the table probability, otherwise generate a fresh private alias. Keep the contact on draft resume. Model shared inboxes separately in a controlled scenario with two distinct visitors using the same address. Normalize under H29.
3. Freeze login and account at submission. Signed-in bookings retain the account profile even with an alternate contact. Resolve guest profiles only at eligible capture. A registered visitor can therefore buy as a guest using a registered email.
4. At the first eligible guest capture per unregistered email key, draw once for verified registration using the purchaser's rate. Schedule success uniformly 1–72 hours later, rechecking uniqueness at execution. Make that account available to its verified owner for future login. Keep earlier orders unchanged even after refunds. Require booking-scoped verification for guest management under H31.

## 4. Funnel transitions

Read each column as a conditional Bernoulli probability given arrival at that step. Draw once per opportunity. A failed behavioral draw ends shopping for that visit unless a retry is specified. Use independent uniform delays of 15–90 seconds between ordinary foreground actions. Explicit delays override this default.

| Persona | Open → search | Nonempty results → property view | View → select rate | Render → complete details | Review → click submit | Pending → attempt |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Explorer | 70% | 55% | 25% | 45% | 50% | 70% |
| Leisure planner | 90% | 80% | 55% | 75% | 75% | 88% |
| Business traveler | 95% | 85% | 70% | 90% | 90% | 95% |
| Last-minute traveler | 95% | 85% | 75% | 85% | 85% | 92% |

**Search and render.** Search fails technically 1% of the time. Otherwise compute results from eligible inventory. On empty results, 35% try one new search with fresh dates linked to the parent search. On selection issue a quote. Form load fails with probability 2%. Only a successful first render creates a journey and enters the conversion denominator.

**Draft and submission.** Resolve login before details. Completed details pass validation and lead to review. On return with a live unsubmitted draft, 60% resume the same journey at the unfinished step with a new decision draw. Preserve completed steps and recheck authentication. Otherwise start fresh discovery and abandon the old draft. A resume skips the discovery draws. The 24-hour clock runs from first render even across sessions. Changed itinerary or expired draft requires a new render and journey. Revalidate every click under H07–H08. Accept changed terms or price with probability 65%, then revalidate. Rejection or lost stock ends this visit without an order.

**Payment.** An accepted submission creates one pending booking. Show the payment page and draw for the first attempt. Select card / virtual account with probabilities 55 / 45%. Draw one provider outcome per attempt below. Verification delays use uniform integer seconds from attempt start.

| Method | Capture | Decline | Provider error | Capture verification delay |
| --- | ---: | ---: | ---: | --- |
| Card | 90% | 8% | 2% | 2–30 seconds |
| Virtual account | 85% | 10% | 5% | 1–18 minutes |

Decline or error arrives after 5 seconds. After a first failure, 50% switch methods once after 30 seconds if still pending. No attempt or no eligible capture leads to expiry at the original 15-minute deadline. Refund late charges. Only the first eligible capture enters confirmation.

**Supplier.** Draw accept / reject / timeout at 97 / 2 / 1% per funded booking. Responses take 5–90 seconds uniformly. Timeout fires at two minutes. Apply H16–H17. For example, 1,000 funded bookings imply 970 expected confirmations. Booking conversion still requires the full rendered-journey denominator.

**After confirmation.** Among confirmed Flex bookings with time remaining, 12% commit cancellation uniformly between confirmation and the exclusive deadline after owner verification. Recheck H24. Leave 1% of remaining stays unresolved. For reported stays, draw 4% no-show and 96% arrival. Use property reports for arrival, absence and completion. Among completed stays, 15% review within 24 hours. Of those still eligible without a review at 24 hours, 10% review before day 14. Draw times uniformly within each window and ratings 1–5 with weights 3 / 5 / 12 / 40 / 40%. Apply H27 independently of review choice.

## 5. Review checks before implementation

- Validate each categorical row totals 100%, each probability lies in [0, 1] and every weighted candidate set has positive mass. Record seed, configuration and calendar. Separate random draws by visitor, opportunity and decision so scenario changes do not shift unrelated draws.
- Check return draws before truncation separately from observed repeat sessions. Compare sampled probabilities with eligible counts by persona across seeds. Report small denominators and sampling uncertainty. Never force exact realized shares.
- Trace repeat guest purchases across sessions, registration after capture and shared inboxes through [S18–S25](scenarios.md). Verify that a resumed draft contributes one journey and a retry contributes another attempt.
- Reconcile distinct rendered ≥ submitted ≥ funded ≥ ever-confirmed journeys in mature, fully tracked cohorts. Count later cancellations in historical confirmations. Separate technical failures, voluntary exits and missing evidence.
- See the [physical baseline](physical.md) for capacity, prices, timing and messages. Keep outage and boundary fixtures separate from baseline rates.

