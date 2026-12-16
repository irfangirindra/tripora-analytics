select "rate_plan_id" from {{ ref('stg_rate_plans') }} group by all having count(*) <> 1 or "rate_plan_id" is null
