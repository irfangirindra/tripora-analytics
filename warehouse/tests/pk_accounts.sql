select "account_id" from {{ ref('stg_accounts') }} group by all having count(*) <> 1 or "account_id" is null
