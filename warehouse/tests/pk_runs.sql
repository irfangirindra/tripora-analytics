select "seed" from {{ ref('stg_runs') }} group by all having count(*) <> 1 or "seed" is null
