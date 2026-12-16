select
    "booking_id",
    "room_type_id",
    "night"::date as "night",
    "base_idr",
    "state"
from {{ source('hotels', 'booking_nights') }}
