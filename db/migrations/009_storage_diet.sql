-- Storage diet: a snapshot row now means "price, sale or stock changed", so history needs far fewer rows.
-- The read models expand each change into daily values, so 30-day low, median, previous price,
-- days tracked and the price chart give the same answers. Also drops old duplicate snapshots and unused raw payloads.
delete from price_snapshots p using (
  select id, row_number() over (partition by listing_id order by taken_at, id) rn,
         (regular_price, sale_price, in_stock) cur,
         lag((regular_price, sale_price, in_stock)) over (partition by listing_id order by taken_at, id) prev
  from price_snapshots) x
where p.id = x.id and x.rn > 1 and x.cur is not distinct from x.prev;
update listings set raw = null where raw is not null;
drop materialized view if exists site_item;
drop materialized view if exists site_listing;
create materialized view site_listing as
with lod as (
  select distinct on (listing_id, taken_at::date)
         listing_id, taken_at::date d, dk_price(regular_price, sale_price) price, regular_price, in_stock
  from price_snapshots
  order by listing_id, taken_at::date, taken_at desc
), spans as (
  -- A snapshot row now means "the price changed". It holds until the next change, or until the listing was last seen.
  select s.listing_id, s.d, s.price, s.regular_price, s.in_stock,
         case when s.nd is null then greatest(s.ls, s.d) else s.nd - 1 end e
  from (select lod.*, lead(lod.d) over (partition by lod.listing_id order by lod.d) nd, l.last_seen::date ls
        from lod join listings l on l.id = lod.listing_id) s
  where s.price is not null
), daily as (
  select sp.listing_id, (greatest(sp.d, current_date - 35) + n) d, sp.price, sp.regular_price, sp.in_stock
  from spans sp, lateral generate_series(0, sp.e - greatest(sp.d, current_date - 35)) n
), ranked as (
  select *, row_number() over (partition by listing_id order by d desc) rn from daily
), tr as (
  select listing_id, min(greatest(d, current_date - 92)) first_day,
         sum(e - greatest(d, current_date - 92) + 1) days_tracked
  from spans where e >= greatest(d, current_date - 92) group by listing_id
), hist as (
  select r.listing_id, t.days_tracked, t.first_day,
    min(r.price) filter (where r.d > current_date - 30) low30,
    percentile_disc(0.5) within group (order by r.price) filter (where r.d > current_date - 30) med30,
    max(r.price) filter (where r.rn = 2) prev_price,
    min(r.regular_price) filter (where r.d > current_date - 30) reg_min30
  from ranked r join tr t using (listing_id) group by r.listing_id, t.days_tracked, t.first_day
), latest as (
  select * from ranked where rn = 1
), live as (
  select l.* from listings l
  join (select shop_id, max(last_seen) m from listings group by shop_id) s on s.shop_id = l.shop_id
  where l.last_seen > s.m - interval '3 days'
)
select l.id, l.shop_id, sh.slug shop_slug, sh.name shop_name, l.url, l.title, l.brand, l.image_url,
  coalesce(l.size_value, sz.v) size_value, coalesce(l.size_unit, sz.u) size_unit,
  case when cat.slug = 'clothing' then dk_ctype(l.title, l.shop_category_path) else dk_type(l.title, l.shop_category_path) end ptype,
  m.product_id,
  lt.price, case when lt.regular_price > lt.price then lt.regular_price end was,
  coalesce(lt.in_stock, true) in_stock, lt.d price_day,
  h.days_tracked, h.first_day, h.low30, h.med30, h.prev_price, h.reg_min30,
  l.seller_status,
  (l.attributes->>'free_shipping')::boolean free_shipping
from live l
join shops sh on sh.id = l.shop_id
left join categories cat on cat.id = l.category_id
join latest lt on lt.listing_id = l.id
join hist h on h.listing_id = l.id
left join matches m on m.listing_id = l.id
left join lateral dk_size(l.title) sz on true;

create unique index site_listing_id on site_listing (id);
create index site_listing_product on site_listing (product_id);
create index site_listing_ptype on site_listing (ptype);

create materialized view site_item as
with g as (
  select coalesce('p' || product_id, 'l' || id) key, * from site_listing where ptype <> 'nonbeauty'
), best as (
  select distinct on (key) key, id best_listing, shop_slug best_shop, price best_price, was best_was,
         title, brand, ptype, size_value, size_unit, image_url
  from g order by key, (not in_stock), price, id
), agg as (
  select key, count(distinct shop_id) shop_count, bool_or(in_stock) any_stock,
         max(prev_price - price) filter (where prev_price > price) drop_amt,
         max(coalesce(case when days_tracked >= 7 then med30 end, was) - price) filter (where was > price) saving,
         min(low30) low30, max(days_tracked) days_tracked,
         string_agg(distinct lower(title), ' ') titles,
         array_agg(distinct shop_slug order by shop_slug) shops,
         array_agg(distinct shop_slug order by shop_slug) filter (where was > price and in_stock) sale_shops
  from g group by key
)
select b.key, coalesce(p.name, b.title) name, coalesce(nullif(b.brand,''), p.brand) brand, b.ptype,
  coalesce(p.size_value, b.size_value) size_value, coalesce(p.size_unit, b.size_unit) size_unit,
  b.best_listing, b.best_shop, b.best_price, b.best_was, b.image_url,
  a.shop_count, a.any_stock, a.drop_amt, greatest(a.saving, 0) saving, a.low30, a.days_tracked,
  case when coalesce(p.size_value, b.size_value) > 0 and coalesce(p.size_unit, b.size_unit) in ('ml','g')
       then round(b.best_price * 100.0 / coalesce(p.size_value, b.size_value), 2)
       when coalesce(p.size_value, b.size_value) > 0 then round(b.best_price * 1.0 / coalesce(p.size_value, b.size_value), 2) end per_unit,
  lower(coalesce(b.brand,'') || ' ' || coalesce(p.name,'') || ' ' || a.titles) search_text,
  a.shops, coalesce(a.sale_shops, '{}') sale_shops,
  nullif(lower(trim(coalesce(nullif(b.brand,''), p.brand))), '') brand_key,
  case when b.best_was > b.best_price then round((b.best_was - b.best_price) * 100.0 / b.best_was) end off_pct
from best b join agg a using (key)
left join products p on b.key = 'p' || p.id;

create unique index site_item_key on site_item (key);
create index site_item_ptype on site_item (ptype, best_price);
create index site_item_search on site_item using gin (search_text gin_trgm_ops);
create index site_item_shops on site_item using gin (shops);
create index site_item_brand on site_item (brand_key);
