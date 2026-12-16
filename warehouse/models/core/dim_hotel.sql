select property_id, name, city, zone, tier
from {{ ref('stg_properties') }}
