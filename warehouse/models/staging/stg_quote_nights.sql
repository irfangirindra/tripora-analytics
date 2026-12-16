select
    "quote_id",
    "night"::date as "night",
    "base_idr"
from {{ source('hotels', 'quote_nights') }}
