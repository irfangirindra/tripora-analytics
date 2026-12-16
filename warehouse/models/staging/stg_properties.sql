select
    "property_id",
    "name",
    "city",
    "zone",
    "tier"
from {{ source('hotels', 'properties') }}
