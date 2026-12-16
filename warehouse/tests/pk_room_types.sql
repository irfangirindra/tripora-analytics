select "room_type_id" from {{ ref('stg_room_types') }} group by all having count(*) <> 1 or "room_type_id" is null
