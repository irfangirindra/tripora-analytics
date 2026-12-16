# 02 · Search availability and inventory

**Question.** Why did more successful searches return no offers?

| Search month | Successful | Empty | Empty share | At least one full night | Fragmented | Restored in sensitivity check |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| January | 4,394 | 124 | 2.82% | 106 | 18 | 0 |
| February | 5,351 | 921 | 17.21% | 815 | 106 | 845 |
| March | 6,293 | 1,599 | 25.41% | 1,440 | 159 | 1,528 |

Start each room-night at sellable capacity. Replay holds and releases through the search timestamp in movement order. A hold becoming an allocation leaves free capacity unchanged. Count both rate plans only when one eligible room type covers every night. This reproduces all 16,038 successful result counts. The 157 technical search failures are excluded.

A full night means every eligible room type in the city is unavailable on at least one requested night. Fragmentation means there is some availability each night but no single room type spans the stay. Full nights account for 90.06% of March misses. Allowing room changes would address only the smaller category and would change the product.

For the sensitivity check, temporarily restore capacity occupied by orders submitted before the search month. Keep all observed searches and same-month orders fixed. This restores at least one offer for 1,528 of 1,599 March misses. It measures overlap with earlier reservations. It cannot predict incremental bookings because newly available rooms could be sold again. January begins with no advance reservations. A longer warm-up would be needed to estimate a steady-state trend.

Excluding revisions, initial searches with zero offers grew from 115/4,355 to 1,420/5,790. The increase appears in all six cities. March ranged from 16.35% in Yogyakarta to 31.97% in Bandung.

[Stock replay](evidence/02_stock.csv) · [City and retry counts](evidence/02_city_retry.csv) · [Initial searches](first_searches.csv)
