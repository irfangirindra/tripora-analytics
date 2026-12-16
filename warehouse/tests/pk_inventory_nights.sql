select "room_type_id", "night" from {{ ref('stg_inventory_nights') }} group by all having count(*) <> 1 or "room_type_id" is null or "night" is null
