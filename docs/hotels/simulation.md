# Hotels · Simulation method

**Phase 0 decision · 15 December 2026.** Use hybrid probabilistic simulation. The method and the inclusion of purchase intent, budget and price sensitivity are agreed. The [behavioral design](behavior.md) owns the proposed synthetic values. See [baseline results](results.md) for the executed runs.

## Why this approach

Tripora starts without a training dataset. We want a repeatable explanation for why two similar visitors can behave differently and why an attempted purchase can fail. Independent random rows would lose the connection between sessions, inventory, payments and bookings. A learned generator would require reference data. A small set of conditional decisions and a shared event clock covers the current questions.

| Technique | Responsibility in Hotels |
| --- | --- |
| Probability distributions | Draw categories for personas and trip attributes, Bernoulli outcomes for yes/no decisions and bounded uniform times for delays. Repeated return decisions with a visit cap give a truncated geometric visit count before calendar censoring. |
| Conditional probabilities | Use persona and the current opportunity to choose a base probability. Apply intent and affordability at rate selection. |
| State transitions | Specify the next eligible actions from the current state. This is a Markov-style funnel with explicit memory for drafts, identity, inventory and deadlines. |
| Discrete-event simulation | Process actions and callbacks in time order across all visitors sharing stock. |
| Monte Carlo replication | Repeat the same configuration with different seeds to measure sampling variation. |

## How a run works

1. Record the configuration version, seed, reporting window, observation cutoff, calendar, catalog snapshot and scenario switches. Initialize supply and pre-period accounts. Use stable random streams keyed by seed, entity, decision and occurrence number.
2. Schedule first visits using normalized calendar weights. Draw persistent visitor traits and trip preferences at the points defined in the behavioral design. Schedule later actions only when their prerequisites exist.
3. Advance to the earliest UTC instant across all visitors. Process expirations before callbacks at the same instant. Resolve competing submissions by request ID under [H08 and H22](rules.md). Use stable event IDs for remaining ties after causal prerequisites.
4. Check business eligibility before applying a transition. For example, two visitors may see the last room. The first accepted submission holds it. The second receives a sold-out response even if both chose to submit. A timeout releases the room for future requests.
5. Preserve transaction history and record client observations separately. Continue scheduled follow-up through the cutoff. Derive metrics using the [analytics contract](analytics.md). Never sample a final conversion flag independently.

## How to evaluate the design

| Check | Expected evidence |
| --- | --- |
| Replay | Identical inputs and seed reproduce IDs, timestamps, decisions and totals in stable order. |
| Business integrity | Every run respects inventory, profile, payment and state invariants. Exercise rare boundaries separately using the [acceptance scenarios](scenarios.md). |
| Behavioral calibration | For each decision, compare observed successes with the sum of conditional probabilities across eligible opportunities. Inspect sample size and variation across seeds. Compare budget bands with the actual offers shown. |
| Controlled comparison | Pair baseline and peak runs by seed. Hold supply and behavioral inputs fixed. Compare arrival concentration, empty searches, sold-out submissions and confirmed journeys. Repeat across seeds and report the spread of paired differences. |
| Interpretation | Inspect rate selection and rendered journeys alongside booking conversion. Price can change who enters checkout, so conversion among rendered journeys alone cannot quantify the full effect. |

Keep the baseline free of injected outages. Record scenario overrides and affected periods separately. Simulated differences describe consequences of the chosen assumptions. They provide no empirical estimate of real traveler behavior.


