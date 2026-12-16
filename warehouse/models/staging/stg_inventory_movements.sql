select
    "movement_id",
    "booking_id",
    "night"::date as "night",
    "at"::timestamptz as "at",
    "from_state",
    "to_state"
from {{ source('hotels', 'inventory_movements') }}
