select "event_id" from {{ ref('stg_events') }} group by all having count(*) <> 1 or "event_id" is null
