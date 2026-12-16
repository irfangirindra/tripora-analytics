select "review_id" from {{ ref('stg_reviews') }} group by all having count(*) <> 1 or "review_id" is null
