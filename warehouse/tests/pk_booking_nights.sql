select "booking_id", "night" from {{ ref('stg_booking_nights') }} group by all having count(*) <> 1 or "booking_id" is null or "night" is null
