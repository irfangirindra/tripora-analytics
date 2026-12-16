# Hotels · Data and metrics

[Journey](journey.md) · [Rules](rules.md) · [Scenarios](scenarios.md)

This is a logical contract for the generator. The transactional record establishes what happened to a booking. Client events establish what the traveler saw. Keep the two independently observable so a tracking outage can be diagnosed.

## Relationships

```mermaid
erDiagram
    PROPERTY ||--o{ ROOM_TYPE : offers
    ROOM_TYPE ||--o{ RATE_PLAN : prices
    ROOM_TYPE ||--o{ INVENTORY_NIGHT : supplies
    RATE_PLAN ||--o{ QUOTE : generates
    JOURNEY ||--|{ JOURNEY_QUOTE : references
    QUOTE ||--o| JOURNEY_QUOTE : links
    SESSION ||--o{ EVENT : contains
    JOURNEY o|--o{ EVENT : groups
    ACCOUNT o|--o{ BOOKING : submits
    PROFILE o|--o{ BOOKING : groups
    PROFILE ||--o| ACCOUNT : links
    JOURNEY ||--o| BOOKING : creates
    BOOKING ||--|{ BOOKING_NIGHT : reserves
    BOOKING ||--|{ BOOKING_TRANSITION : records
    BOOKING ||--o{ PAYMENT_ATTEMPT : receives
    PAYMENT_ATTEMPT ||--o{ CAPTURE : produces
    CAPTURE ||--o| REFUND : reverses
    BOOKING ||--o{ MESSAGE : triggers
    BOOKING ||--o| REVIEW : earns
```

## Record grain and required keys

| Record | One row per | Required links or attributes |
| --- | --- | --- |
| Profile (users) | Email-based customer | Unique profile_id, unique email_key, immutable profile_creation_source, created_at, nullable account_id and registered_at |
| Account / session | Account / activity session | Account ID when known, anonymous ID, device ID, platform, version, channel and first activity time on sessions |
| Property / room type / rate plan | Hotel / room category / commercial offer | Property zone, room capacity, breakfast flag and policy code at their respective levels |
| Inventory night | Room type × local date | Sellable units, active holds and allocated units as of simulation time |
| Quote | Offer snapshot | Quote ID, rate plan, dates, occupancy, line items, issue and expiry times |
| Journey / journey quote | Checkout intent / quote associated with that intent | Origin session, first render time, journey ID, quote ID and attachment time |
| Booking / booking night | Submitted order / night in that order | Booking ID, journey ID, origin session ID, contact email key, checkout type, nullable profile ID and account ID, accepted quote, frozen terms, payment deadline and per-night room allocation |
| Booking transition | Accepted status change | Transition ID, booking ID, prior and next states, reason, effective time |
| Attempt / capture | Payment initiation / distinct provider charge | Attempt ID, booking ID, method, outcome, provider capture ID, verified time, amount, currency and funding decision |
| Refund / refund transition | Return request / status change | Refund ID, capture ID, reason, requested amount and timestamped state history |
| Message / message event | Outbound communication / delivery or engagement update | Message ID, booking ID, purpose, channel, status and event time |
| Review | Accepted submission | Review ID, unique booking ID, nullable account ID, rating and submission time |

## Identity fields

| Field | Definition |
| --- | --- |
| `users.profile_creation_source` | First creation event, either `guest_purchase` or `registration`. Never overwrite it. |
| `users.is_registered` | Current flag derived from `users.account_id IS NOT NULL`. Use `registered_at` to reconstruct status at a historical cutoff. |
| `orders.is_logged_in` | Boolean captured at submission. True only when the order has an authenticated account ID. |
| `orders.checkout_type` | Derive `authenticated` when logged in and `guest` otherwise. |
| `orders.profile_id` | Signed-in profile at submission, or matching guest profile at eligible capture. The profile is independent of the current session. |

The logical orders table uses `booking_id` as its order key. For profile counts, never join anonymous sessions by email or device. Trace the purchase through its journey.

## Worked example · Repeat guest purchases

Each order is one booking. Both orders below were confirmed. The second visitor used a different browser and the same booking contact email.

| booking_id | origin_session_id | journey_id | contact_email_key | profile_id | account_id | is_logged_in | checkout_type |
| --- | --- | --- | --- | --- | --- | --- | --- |
| B101 | S01 | J01 | E42 | P07 | null | false | guest |
| B102 | S02 | J02 | E42 | P07 | null | false | guest |

Count two orders, two origin sessions, two journeys, one purchasing profile and zero authenticated orders. Use distinct profile IDs for purchasers and distinct booking IDs for orders. Never collapse sessions or retroactively mark earlier events as authenticated. A profile can have multiple purchases within one session, and a single journey can span sessions.

## Minimum tracking plan

Client events carry event ID, event name, occurrence and ingestion timestamps, anonymous ID, session ID, platform, version, channel and business unit. Account ID is nullable until login. Carry journey ID from form render and booking ID once known. Server records may lack a session. Deduplicate by source and event ID. Retain the raw copies for quality checks.

| Surface | Event names | Context |
| --- | --- | --- |
| Discovery | `hotels_opened`, `search_submitted`, `results_rendered`, `search_failed` | Entry surface, search ID, parent search ID, city, dates, adults, filters, result count or error |
| Comparison | `offer_impression`, `property_viewed`, `rate_selected` | Property, rank, room type, rate plan, quote ID when selected |
| Checkout | `booking_form_rendered`, `form_load_failed`, `guest_details_validated`, `booking_reviewed` | Quote, journey when created, validation outcome, third-party guest flag |
| Login | `otp_requested`, `otp_delivered`, `otp_rejected`, `login_verified` | Flow ID, challenge ID, provider and reason code. Delivery and verification come from the auth service. |
| Submission | `submit_clicked`, `quote_changed`, `quote_accepted`, `submit_rejected` | Submission key, prior and current quotes, rejection reason |
| Payment | `payment_page_viewed`, `payment_method_selected`, `payment_returned` | Booking, method, attempt when available. Redirects do not prove capture. |
| Post-purchase | `voucher_viewed`, `cancellation_previewed`, `cancellation_requested`, `review_form_viewed` | Booking, surface, policy result when known |

## Metric definitions for the first analysis

Exclude flagged internal, bot and test traffic consistently. Count distinct IDs at the stated grain. Report an empty denominator as null. Group by the cohort anchor in Asia/Jakarta. Recompute rates from counts across groups. Report changes in rates in percentage points.

| Metric | Numerator | Denominator | Cohort anchor |
| --- | --- | --- | --- |
| Zero-result rate | Successful searches returning no offers | Successful searches | Search submission |
| Guest booking share | Confirmed orders submitted as guests | All confirmed orders | First confirmation |
| Login success | Flows verified within ten minutes | Started login flows | First OTP request |
| Form submission rate | Journeys with an accepted booking | Rendered journeys | First form render |
| Booking conversion, primary | Journeys reaching confirmed at least once | Rendered journeys | First form render |
| Same-session booking conversion | Origin sessions with a journey confirmed before that session ended | Sessions starting a journey | First journey start in session |
| Payment success | Attempts funding a booking | Initiated attempts, including retired attempts | Attempt start |
| Fulfillment failure rate | Funded bookings reaching fulfillment_failed | Funded bookings | Funding time |
| Cancellation rate | Ever-confirmed bookings subsequently cancelled | Ever-confirmed bookings | First confirmation |
| Review coverage | Completed bookings reviewed within 14 days | Completed bookings with a fully observed 14-day window | Actual checkout |
| Reminder delivery rate | Distinct reminders delivered | Distinct reminders sent | Send time |

For review coverage, restrict **both** counts to mature stays. For conversion, allow 24 hours for draft submission plus 15 minutes for payment and two minutes for confirmation. Label younger cohorts provisional. Report cancellation as of an explicit cutoff. Preserve pre-period context and simulate follow-up beyond the reporting end or flag incomplete observations.

**Confirmed GMV** sums frozen totals once per first confirmation on the confirmation date. **Net cash movement** sums all captures minus settled refunds on their respective transaction dates. Neither measure represents platform revenue. A subsequent cancellation does not erase historical conversion or confirmed GMV.

## Reconciliation before interpretation

1. Compare first renders with distinct submitted journey IDs. Flag orphan orders and missing client events without inventing views. Only matched journeys can enter the conversion numerator.
2. Compare capture, confirmation and voucher counts by booking ID. Aggregate attempts and messages separately before joining to avoid multiplying monetary values.
3. Inspect ingestion delays by source and platform before interpreting a sudden drop. Compare occurrence time with the warehouse cutoff.
4. Attribute conversion to origin platform and version. Keep the payment device as a separate dimension. Distinguish a shift in traffic mix from a change within a segment.
