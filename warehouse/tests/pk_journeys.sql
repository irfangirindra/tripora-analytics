select "journey_id" from {{ ref('stg_journeys') }} group by all having count(*) <> 1 or "journey_id" is null
