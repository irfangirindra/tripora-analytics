select "booking_id" from {{ ref('stg_orders') }} group by all having count(*) <> 1 or "booking_id" is null
