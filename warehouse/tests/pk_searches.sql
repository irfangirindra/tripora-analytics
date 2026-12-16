select "search_id" from {{ ref('stg_searches') }} group by all having count(*) <> 1 or "search_id" is null
