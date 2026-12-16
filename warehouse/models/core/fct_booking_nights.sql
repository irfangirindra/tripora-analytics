-- Base amounts only. Tax and fees are charged once at the booking grain.
select n.*, b.property_id, b.policy, b.confirmed_at, b.cancelled_at
from {{ ref('stg_booking_nights') }} n
left join {{ ref('fct_bookings') }} b using (booking_id)
