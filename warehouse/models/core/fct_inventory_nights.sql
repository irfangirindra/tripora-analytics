-- Final snapshot, not as-of-search availability.
select n.*, r.property_id, r.category, r.capacity,
       n.sellable - n.held - n.allocated - n.consumed as remaining_units
from {{ ref('stg_inventory_nights') }} n
left join {{ ref('stg_room_types') }} r using (room_type_id)
