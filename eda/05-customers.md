# 05 · Customer segmentation

Use profile_id for customers. Group each profile once by its first observed confirmed checkout, with booking ID breaking timestamp ties. Keep later orders in that original group. Historical confirmations include later cancellations.

| Initial checkout | Profiles | Confirmations | Repeat profiles | Repeat share | Used both modes | Confirmed GMV, IDR |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Guest | 1,342 | 1,569 | 185 | 13.79% | 57 | 3,476,045,900 |
| Authenticated | 563 | 747 | 138 | 24.51% | 27 | 1,359,156,900 |

Of 1,905 purchasing profiles, 323 had multiple confirmations. The full-window repeat share gives early entrants more time. The [fixed-window comparison](06-retention.md) checks whether the difference persists.

At transaction grain, 1,529 confirmations were guest checkouts across 1,369 profiles. Of those orders, 226 matched an already registered profile, 265 matched one that registered later and 1,038 remained associated with unregistered profiles at cutoff. These are order counts. Changing registration status never reclassifies an order.

Checkout choice, trip frequency and prior registration are related in this simulation. The observed difference cannot establish that requiring login would improve repeat purchase. Shared addresses can combine people and aliases can split one person. No simulator persona or visitor key enters the segmentation.

[First-checkout groups](evidence/05_profiles.csv) · [Guest orders](evidence/05_guest_identity.csv)
