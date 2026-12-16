# Hotels · Traveler journey

[Project overview](../../README.md) · [Business rules](rules.md) · [Tracking and metrics](analytics.md) · [Test cases](scenarios.md)

**Ayu wants a room in Yogyakarta for two adults, 16–18 May.** She starts on Android without signing in. She wants breakfast and the option to cancel. Her friend will arrive first, so the lead guest differs from the person paying. This example follows her decisions through checkout and review.

## Journey map

```mermaid
flowchart TD
    A[Hotels home] --> B[Search dates and guests]
    B --> C{Matching offers?}
    C -->|No| B
    C -->|Yes| D[Compare properties]
    D --> E[Inspect hotel and select rate]
    E --> F[Enter contact and guest details]
    F --> G{Signed in?}
    G -->|Choose login| H[Verify OTP]
    G -->|Continue as guest| I
    H --> I[Review total and terms]
    G -->|Yes| I
    I --> J{Offer still valid?}
    J -->|Price changed| I
    J -->|Sold out| D
    J -->|Yes| K[Hold room and select payment]
    K --> L{Payment result}
    L -->|Retry while held| K
    L -->|Expired unpaid| X[Release inventory]
    L -->|Captured| M{Supplier accepts?}
    M -->|No or timeout| N[Refund in full]
    M -->|Yes| O[Confirm and issue voucher]
    O --> P{Stay outcome}
    P -->|Eligible cancellation| Q[Cancel and refund]
    P -->|No arrival| R[No-show]
    P -->|Checked out| S[Invite review]
```

## 1 · Find a stay

| Step | Traveler experience | What the system records |
| --- | --- | --- |
| Enter Hotels | Ayu opens Hotels from the homepage. A campaign link could instead open a property directly. | Entry surface, acquisition channel, platform and app version. A direct visit does not invent a search. |
| Set the trip | She picks a city, check-in, checkout, one room and two adults. The form displays two nights. | Validate dates and occupancy before issuing a search ID. Show inline errors for invalid inputs. |
| Compare results | She sorts by total price, filters for breakfast and free cancellation, then switches to map view. | A new search ID for changed criteria. Sorting, pagination and display mode retain the search ID. Track visible offers separately from returned results. |
| Recover from empty results | If no offers qualify, she can clear a filter or change dates. | A successful response with zero matches differs from an unavailable search service. Preserve the previous search ID as the parent of a revision. |

## 2 · Choose a property and rate

Ayu opens two properties in succession. On each detail page she checks photos, location, amenities, guest ratings and check-in restrictions. Going back restores the previous search. A direct visitor must supply valid dates and occupancy before seeing bookable offers.

One property offers the same superior room under two rate plans. Prices below cover both nights including taxes and fees.

| Offer | Breakfast | Cancellation | Total |
| --- | --- | --- | ---: |
| Saver | Excluded | Non-refundable | IDR 1,100,000 |
| Flex | Included | Free before 15 May at 14:00 WIB | IDR 1,300,000 |

She selects Flex. Both offers draw from the same room inventory. Selection creates a quote. The hotel has yet to reserve a room. If she leaves now another traveler can take the last room.

## 3 · Complete the booking form

1. **Open the form.** The page displays property, dates, room, guests, breakfast, refund terms and total. The first successful render starts a checkout journey. A load error is observable separately.
2. **Identify the guests.** Ayu enters her own contact details and selects “Booking for someone else.” She provides her friend's name as lead guest. A late arrival request is optional and subject to hotel availability. Synthetic events retain only validation flags and guest relationship.
3. **Choose how to check out.** The booking contact email is required for voucher delivery. Visitors can continue as guests without an account or sign in. A signed-in traveler skips this choice. Ayu requests a one-time code, verifies it and returns to the same form. A failed code preserves the draft. Closing the prompt leaves the journey open until it expires.
4. **Review.** She checks the final price, guest, dates and cancellation deadline. Editing the guest preserves the journey. Changing dates or room starts a new quote and a new journey when the new form opens.
5. **Submit.** The platform rechecks inventory, amount and terms. If the price rises, Ayu sees both totals and can accept or return to room selection. A sold-out offer returns her to alternatives. Only an accepted submission creates a booking ID and inventory hold.

## 4 · Pay and retrieve the voucher

The payment page shows the booking ID, amount and countdown. Ayu's card fails. She switches to a virtual account and pays before the deadline. Both attempts belong to one booking. As a signed-in traveler, she can safely close the app and reopen the pending order from My Bookings.

For a guest, successful payment creates or reuses a profile using the booking contact email. A second purchase from another device with the same email counts toward the same profile. Guests can retrieve an individual order through a booking-specific link sent to that inbox. If a guest later registers with the same verified email, the profile becomes registered. Both earlier guest orders still count as guest purchases.

After capture, the page displays “Confirming with hotel.” Supplier acceptance makes the booking confirmed. The voucher becomes available in My Bookings and an email is queued. An email bounce does not remove the voucher. If the supplier cannot honor the room, Ayu sees a failed reservation and a refund status instead.

## 5 · Manage the stay

| Decision | Traveler experience | Outcome |
| --- | --- | --- |
| Keep the reservation | Retrieve the voucher, address and check-in instructions. | Present the voucher at arrival. A voucher view alone does not establish arrival. |
| Cancel early | Preview the refund amount and explicitly confirm cancellation. | Invalidate the voucher, release the nights and track the refund to settlement. Closing the preview changes nothing. |
| Cancel too late | See the expired deadline or non-refundable terms. | The self-service request is denied. The original reservation remains valid. |
| Change dates | Search for a replacement and separately decide whether to cancel the original booking. | No automatic transfer of funds or inventory. An unsuccessful new search leaves the original intact. |
| Miss check-in | The property reports a no-show. | No completed stay and no review invitation. |

## 6 · Return after checkout

The hotel reports checkout on 18 May. Ayu can rate the stay from My Bookings immediately. If she has not submitted a review after 24 hours, Tripora sends a reminder. She gives four stars and adds an optional comment. The review belongs to the booking. Guests can review through verified booking access. The lead guest does not get a second review slot.

## Paths worth comparing

- **Guest vs signed-in checkout.** Guests and already signed-in members can both skip login. Comparing all sessions to OTP successes would misrepresent login performance.
- **Search vs direct entry.** A direct property visit can convert without ever appearing in a search funnel.
- **Same-session vs resumed payment.** A new session can complete an existing booking. Credit stays with the originating checkout journey.
- **Payment vs fulfillment.** A traveler can pay successfully and still receive a refund without ever holding a confirmed reservation.
