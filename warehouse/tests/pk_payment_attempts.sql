select "attempt_id" from {{ ref('stg_payment_attempts') }} group by all having count(*) <> 1 or "attempt_id" is null
