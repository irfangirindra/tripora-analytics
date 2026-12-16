select "property_id" from {{ ref('stg_properties') }} group by all having count(*) <> 1 or "property_id" is null
