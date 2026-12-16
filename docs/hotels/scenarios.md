# Hotels · Acceptance scenarios

[Journey](journey.md) · [Rules](rules.md) · [Metrics](analytics.md)

The [scenario tests](../../scenarios.test.mjs) exercise decision boundaries and check baseline evidence. See [results](results.md) for coverage limits. Each case starts independently unless a sequence is explicit.

## A worked booking

Use a synthetic Yogyakarta hotel in Asia/Jakarta. All times below are local in May 2025. Ayu chooses Flex for 16–18 May. Nightly base prices are IDR 550,000 and 600,000. The quoted tax is IDR 115,000 and the service fee is IDR 35,000. The total is **IDR 1,300,000**.

| Time | Action | Expected observation |
| --- | --- | --- |
| 10 May 09:00 | Select Flex | Quote issued. No inventory held. |
| 09:01 | Open form, then refresh | Two renders, one journey. |
| 09:03 | Verify login after one rejected code | One successful login flow. Anonymous checkout retains its ID. |
| 09:05 | Submit twice with the same key | One pending booking. Hold nights of 16 and 17 May until 09:20. |
| 09:06 | Card declined | One failed attempt. No cash captured. |
| 09:10 | Virtual account payment verified | Second attempt funds the booking. Supplier confirmation due before 09:12. |
| 09:11 | Hotel accepts | One confirmation and one voucher. Both nights allocated. |
| 16 May 15:00 | Hotel reports arrival | Booking enters checked_in. |
| 18 May 11:00 | Hotel reports departure | Booking enters completed. Review window opens. |
| 19 May 11:00 | Send reminder | One eligible message if opted in. |
| 19 May 12:00 | Submit four-star review | One accepted review. |

After 1 June at 11:00, the mature cohort contains one completed stay and one review. Booking conversion is 1/1, payment success is 1/2 and confirmed GMV is IDR 1,300,000. Joining the booking directly to two attempts before summing would incorrectly double GMV.

## Boundary cases

| Case | Rules | Input | Expected result |
| --- | --- | --- | --- |
| S01 | H01–H03 | Checkout matches arrival, or three adults request one room | Reject before search. |
| S02 | H05 | Only the second night is sold out | Neither rate plan appears for the two-night stay. |
| S03 | H06–H07 | A ten-minute-old quote refreshes at a higher price | Require consent. Declining creates no booking or hold. |
| S04 | H08 | Saver and Flex compete for the last room at the same instant | Lowest request ID wins. One hold per night. |
| S05 | H09–H10 | Request a replacement code at 60 seconds, then enter the original | Reject the old code. Keep one flow and preserve the form. |
| S06 | H04, H11 | Leave a draft idle for 35 minutes, return, submit and pay | Two sessions, one journey. Primary conversion 1/1 and same-session conversion 0/1. |
| S07 | H11 | Return to an unsubmitted draft exactly 24 hours later | Start a new journey. Original journey remains unconverted. |
| S08 | H12–H15, H22 | Capture verified at 09:20 for a 09:05 hold | Expire, release both nights and request a full refund. Zero confirmed GMV. |
| S09 | H16–H17 | Capture at 09:10 and supplier acceptance at 09:12 | Confirmation times out. Refund even on Saver. No voucher. |
| S10 | H23 | Replay one capture callback three times, then receive a different charge | Keep two actual captures. Fund once and refund the extra charge once. |
| S11 | H18, H24 | Preview Flex cancellation at 13:59 and commit at 14:00 on 15 May | Deny cancellation. Preserve voucher and allocation. |
| S12 | H18, H25 | Cancel at 13:59 on 15 May. Refund fails, then settles on 17 May | One cancellation, one refund ID. Record negative cash movement on 17 May. Historical conversion remains 1/1. |
| S13 | H02, H24 | Bali arrival on 16 May. Attempt cancellation at 13:15 Jakarta time on 15 May | Local time is 14:15 in Bali. The deadline has passed. |
| S14 | H19–H21, H28 | Scheduled checkout passes without an arrival or outcome report | Flag unresolved. Do not generate a review invitation. An explicit no-show also remains ineligible. |
| S15 | H26–H27 | Submit a rating 23 hours after checkout | Accept once. Suppress the reminder and reject another rating. |
| S16 | H26 | First submission exactly 14 days after actual checkout | Reject. Include stay in mature denominator only. |
| S17 | H16, H28 | Voucher email bounces | Booking stays confirmed. Voucher remains accessible in My Bookings. |
| S18 | H29 | Two guest orders from separate sessions use " Ayu@example.com " and "ayu@example.com" | Two bookings, two sessions, one profile, no account. |
| S19 | H29 | Two guest captures for the same new email arrive simultaneously | One profile row. Both orders reference it. |
| S20 | H29 | Guest payment fails and the order expires | No new profile. A late charge is refunded without creating one. |
| S21 | H30 | Guest registers with the same verified address, then orders while signed in | Reuse the profile. Creation source stays guest_purchase. Only the second order is authenticated. |
| S22 | H30–H31 | Guest enters an existing member email | Attribute the paid order to that profile. No account session or access to other bookings. |
| S23 | H29 | Same device, two guest purchases with different contact emails | Two profiles even if lead guest names match. |
| S24 | H09, H29–H30 | Submit as a guest, sign in before payment, then pay | Keep is_logged_in false and order account_id null. Resolve the profile from the contact email. |
| S25 | H30 | Signed-in member sends the voucher to a different email | Keep the member profile and authenticated checkout. No guest profile is created for the recipient. |

## First three controlled incidents

| Intervention | Expected signal | Evidence needed before assigning cause |
| --- | --- | --- |
| Reduce successful submissions on one Android version | Fewer accepted bookings per rendered journey. Payment success among remaining attempts may stay stable. | Version exposure, submit errors and unaffected versions over the same dates |
| Delay OTP delivery for one provider | More expired codes and fewer verified flows among exposed visitors | Delivery latency, provider assignment and signed-in visitor comparison |
| Delay warehouse ingestion of confirmation records | Recent conversion appears low and recovers after backfill | Source confirmations, ingestion lag and identical cohorts queried at two cutoffs |

Run each against the same seeded baseline. Preserve unaffected user draws where possible. Keep the intervention manifest outside the agent's accessible files. A plausible segment association alone does not establish a specific bug.

