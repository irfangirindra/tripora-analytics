select "quote_id", "night" from {{ ref('stg_quote_nights') }} group by all having count(*) <> 1 or "quote_id" is null or "night" is null
