select "refund_id" from {{ ref('stg_refunds') }} group by all having count(*) <> 1 or "refund_id" is null
