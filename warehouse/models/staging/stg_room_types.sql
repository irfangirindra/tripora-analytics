select
    "room_type_id",
    "property_id",
    "category",
    "capacity",
    "base_idr"
from {{ source('hotels', 'room_types') }}
