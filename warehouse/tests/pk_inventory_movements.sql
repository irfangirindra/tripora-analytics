select "movement_id" from {{ ref('stg_inventory_movements') }} group by all having count(*) <> 1 or "movement_id" is null
