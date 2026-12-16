select "capture_id" from {{ ref('stg_captures') }} group by all having count(*) <> 1 or "capture_id" is null
