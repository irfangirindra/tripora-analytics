-- One accepted submission. Resolve the itinerary from the frozen quote only.
select o.*, b.* exclude (booking_id),
       q.search_id, q.rate_plan_id, p.room_type_id, r.property_id, h.city, h.tier,
       s.arrival, s.departure, s.departure - s.arrival as nights, s.adults,
       origin.platform, origin.version, origin.channel
from {{ ref('stg_orders') }} o
left join {{ ref('int_booking_status') }} b using (booking_id)
left join {{ ref('stg_quotes') }} q using (quote_id)
left join {{ ref('stg_rate_plans') }} p using (rate_plan_id)
left join {{ ref('stg_room_types') }} r using (room_type_id)
left join {{ ref('dim_hotel') }} h using (property_id)
left join {{ ref('stg_searches') }} s using (search_id)
left join {{ ref('stg_sessions') }} origin on origin.session_id = o.origin_session_id
