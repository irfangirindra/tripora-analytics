select "quote_id" from {{ ref('stg_quotes') }} group by all having count(*) <> 1 or "quote_id" is null
