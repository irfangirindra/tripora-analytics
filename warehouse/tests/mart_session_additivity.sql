-- Summing daily distinct origin sessions is valid only if no session starts
-- journeys on multiple reporting dates. Verify this before using pooled rates.
select origin_session_id
from {{ ref('int_booking_journey') }}
group by origin_session_id
having count(distinct cast(timezone('Asia/Jakarta', first_render_at) as date)) > 1
