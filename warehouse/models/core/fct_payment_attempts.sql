-- Session attributes describe the payment device. Origin dimensions are on the booking.
select a.*, s.platform, s.version, s.channel, b.payment_deadline, b.checkout_type,
       b.property_id, b.city, b.policy
from {{ ref('int_payment_lifecycle') }} a
left join {{ ref('stg_sessions') }} s using (session_id)
left join {{ ref('fct_bookings') }} b using (booking_id)
