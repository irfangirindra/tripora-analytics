select "voucher_id" from {{ ref('stg_vouchers') }} group by all having count(*) <> 1 or "voucher_id" is null
