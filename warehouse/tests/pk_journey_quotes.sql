select "journey_id", "quote_id" from {{ ref('stg_journey_quotes') }} group by all having count(*) <> 1 or "journey_id" is null or "quote_id" is null
