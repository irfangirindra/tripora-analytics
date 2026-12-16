select room_type_id, night
from {{ ref('fct_inventory_nights') }}
group by room_type_id, night
having count(*) <> 1 or min(remaining_units) < 0 or count(property_id) <> 1 or night is null
