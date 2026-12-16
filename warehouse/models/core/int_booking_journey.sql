-- Preserve rendered journeys even when no booking exists.
select j.*, s.platform, s.version, b.booking_id, b.submitted_at, b.checkout_type,
       b.funded_at, b.confirmed_at, b.confirmation_ingested_at,
       case when b.confirmed_at < s.last_at + interval '30 minutes' then 1 else 0 end as confirmed_in_session,
       s.channel
from {{ ref('stg_journeys') }} j
left join {{ ref('stg_sessions') }} s on j.origin_session_id = s.session_id
left join {{ ref('fct_bookings') }} b on b.journey_id = j.journey_id
