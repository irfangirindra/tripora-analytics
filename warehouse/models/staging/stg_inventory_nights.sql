select
    "room_type_id",
    "night"::date as "night",
    "sellable",
    "held",
    "allocated",
    "consumed"
from {{ source('hotels', 'inventory_nights') }}
