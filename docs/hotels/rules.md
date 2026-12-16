# Hotels · Business rules

[Journey](journey.md) · [Analytics](analytics.md) · [Scenarios](scenarios.md)

These are version 0.3 simulation choices. All durations and limits should become configurable inputs. Each rule ID is stable so future tests can reference it.

## Scope and time

| ID | Decision |
| --- | --- |
| H01 | Each booking covers one Indonesian property, one room, one rate plan and one to two adults within room capacity. Children, multiple rooms, loyalty points, coupons, pay-at-hotel and partial refunds are outside the first release. |
| H02 | Store instants in UTC. Report by Asia/Jakarta. Interpret arrival, departure and cancellation deadlines in the property's IANA time zone. Keep stay dates as local calendar dates. |
| H03 | Check-in can be today through 180 local days ahead. Same-day submission closes at 18:00 local. A stay spans 1–30 nights. Check-in starts at 14:00 and checkout is at 12:00. Count nights from check-in inclusive to checkout exclusive. |
| H04 | A session ends after 30 minutes of inactivity. A gap of exactly 30 minutes starts a new session. Background events and server callbacks do not extend sessions. |

## Search, price and inventory

- **H05 · Availability.** Every night must accommodate the request. For each property, room type and night, available units equal sellable units minus active holds and allocated units. Rate plans share inventory. A cancellation releases future allocations. Consumed nights remain in history.
- **H06 · Price.** Keep integer IDR amounts. Sum the nightly base prices, then add the quoted tax amount and service fee once per stay. Both charges are synthetic inputs. Display the all-in stay total alongside any nightly estimate. A successful booking freezes the line items, currency, rate terms and local cancellation deadline at submission.
- **H07 · Quote.** A quote expires 10 minutes after issue and never holds inventory. At submission recheck eligibility, stock, price and terms, even for a fresh quote. Refresh an expired quote. Require explicit acceptance of changed price or terms. Preserve the journey when refreshing the same itinerary and rate. If stock is gone, reject the submission without creating an order.
- **H08 · Concurrency.** Acquire all room nights and create the pending booking in one atomic operation. If two requests compete for the last room, order by submission time then request ID. The loser receives a sold-out response and retains no partial hold. Replaying a successful submission key returns the original booking.

## Identity and checkout

- **H09 · Identity.** Anonymous visitors may search and open the form. Guests and members can submit with a valid booking contact email, lead guest and accepted terms. Freeze `is_logged_in` and the optional account ID at submission. Derive `checkout_type` from that snapshot. Signing in during payment does not reclassify the order. The contact receives the voucher even when the lead guest differs. Link anonymous events through an explicit login on the journey. Never merge accounts solely by device.
- **H10 · OTP.** A login flow starts at the first code request. Each code lasts five minutes. Resending after at least 60 seconds replaces the prior code. Three incorrect entries, successful verification or ten elapsed minutes end the flow. A retry after termination starts a new flow. Never retain codes, phone numbers or email addresses in analytics.
- **H11 · Journey identity.** Start on the first rendered booking form. Refreshes, authentication and retries retain the ID. An unsubmitted draft expires after 24 hours. Changing property, dates, occupancy, room type or rate plan starts a new journey at the next form render. Each journey creates at most one booking. A new purchase after expiry of a pending booking requires a new journey.

## Customer profiles

**H29 · Guest purchases.** Use the booking contact email, never the lead guest name, device or session. Trim outer whitespace and lowercase the synthetic address. Preserve dots and plus tags. Map each normalized address to a stable opaque email key. Keep raw addresses out of analytics.

At the first eligible payment capture for a guest order, atomically find or create the profile by unique email key and attach its ID to the order. Concurrent purchases must resolve to the same ID. Unpaid guest orders have no profile ID. Expired orders and late charges do not create profiles. A subsequent refund or supplier rejection does not erase a profile.

**H30 · Registration.** A verified registration reuses the profile for that email or creates one. Preserve the original profile_creation_source (guest_purchase or registration) and record `registered_at` separately. Derive current `is_registered` from the presence of a linked account. Use `profile_id` alone as the MVP customer identifier. Authenticated orders use the signed-in profile even if the voucher goes to another address. A guest order matching a registered address stays a guest order with no authenticated account on that transaction.

**H31 · Access.** A profile represents an email-based customer for reporting. Shared inboxes can combine several people and multiple addresses can split one person. A match never signs a visitor in or reveals order history. To manage, cancel or review a guest booking, require a verified link scoped to that booking. Members manage orders placed through their account.

## Booking and money

Booking status, payment attempts, refunds and message delivery have separate histories. Preserve every transition with its effective time and reason.

| ID | Current booking | Trigger | Next booking | Side effect |
| --- | --- | --- | --- | --- |
| H12 | No record | Accepted submission | `pending_payment` | Hold every night for 15 minutes from submission. |
| H13 | `pending_payment` | Decline or provider error | `pending_payment` | Record failed attempt. Allow another method without resetting the deadline. |
| H14 | `pending_payment` | Verified full capture before deadline | `confirming` | Resolve the guest profile under H29. Preserve the hold during supplier confirmation. Stop accepting attempts. |
| H15 | `pending_payment` | Deadline reached without verified capture | `expired` | Release all nights. Refund any subsequent capture without reopening. |
| H16 | `confirming` | Supplier accepts within the confirmation window | `confirmed` | Convert hold to allocation, issue one voucher and enqueue email. |
| H17 | `confirming` | Supplier rejects or two minutes elapse | `fulfillment_failed` | Release all nights and request a full refund. Ignore late acceptance. |
| H18 | `confirmed` | Eligible cancellation committed | `cancelled` | Void voucher, release allocation and request a full refund. |
| H19 | `confirmed` | Property reports arrival | `checked_in` | Record actual arrival. |
| H20 | `confirmed` | Property marks absence after the arrival night | `no_show` | Retain payment, release remaining unused nights and suppress review invitation. |
| H21 | `checked_in` | Property reports checkout | `completed` | Record actual departure and open review eligibility. |

**H22 · Clock boundaries.** Use half-open windows. Events at the deadline are late. Use server verification time for payment eligibility, not browser redirects or warehouse ingestion time. Process expirations before callbacks with identical timestamps. No transition out of expired, fulfillment_failed, cancelled, completed or no_show is allowed.

**H23 · Payment attempts.** Support card and virtual account. Each new attempt has its own ID and must match the frozen amount and currency. A method switch retires the previous pending attempt. Store distinct provider captures even if unexpected. Only the first eligible capture funds the reservation. Return late, duplicate-charge or mismatched captures in full. A replay of the same provider event is a duplicate message, not a second charge.

**H24 · Cancellation.** Flex allows free cancellation strictly before 14:00 property time on the day before arrival. Saver never allows voluntary cancellation. Display a passed Flex deadline before purchase. Validate the policy again when the owner commits, even if the preview was eligible. Supplier failure and payment corrections override voluntary restrictions.

**H25 · Refunds.** One full refund request per returned capture. Track pending, failed and settled states. Retry failures under the original refund ID. A failed refund does not restore a reservation. Total settled refunds cannot exceed the captured amount. A cancellation and a cash return may land on different reporting days.

## Reviews and messaging

**H26 · Eligibility.** Only completed bookings qualify. The owner can submit one integer rating from 1 to 5, with optional text, from checkout until exactly 14 elapsed days later, exclusive. Reject duplicates and late submissions. Use synthetic rating values only in analytics.

**H27 · Reminders.** At checkout plus 24 hours, enqueue one reminder if a review is still missing and an opted-in channel exists. Prefer push, then email. Recheck before sending. Delivery failure does not change eligibility. Track queued, sent, delivered, opened and clicked independently from the review. A user may review without clicking.

**H28 · Missing evidence.** A missing callback, failed email or missing tracking event must remain distinguishable from a traveler decision. An unresolved stay remains unresolved until a property outcome arrives. Never infer a completed stay from a scheduled checkout date.
