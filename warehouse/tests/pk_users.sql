select "profile_id" from {{ ref('stg_users') }} group by all having count(*) <> 1 or "profile_id" is null
