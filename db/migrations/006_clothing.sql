-- Clothing, sarees and shoes. Listings now carry a category; clothing gets its own product types.
-- Rebuilds both read models (same as 003/004, plus the clothing type).

-- Dam Koto clothing: product types for the clothing category (sarees, kurtas, shoes ...), read from the
-- title and the shop's category path. Order matters: shoes and bags win over "for kids".
create or replace function dk_ctype(title text, path text[]) returns text
language sql immutable as $$
  select case
    when t ~ '(saree|sari\y|sharee)' then 'saree'
    when (t || ' ' || p) ~ '(shoe|sneaker|sandal|loafer|slipper|\yboots?\y|heel|ballerina|wedge|flip.?flop|pump|moccasin|oxford|brogue|footwear|\yslides?\y)' then 'shoes'
    when (t || ' ' || p) ~ '(bag\y|wallet|backpack|purse|clutch|handbag|\ybelt\y|luggage|trolley|pouch)' then 'bags'
    when t ~ '(\ykids?\y|\yboys?\y|\ygirls?\y|girl.s|boy.s|baby|junior|infant|toddler|children)' or p ~ '(\ykids?\y|\yboys?\y|\ygirls?\y|girl.s|boy.s|baby|children)' then 'kids_wear'
    when t ~ '(salwar|kameez|three.?piece|3.?piece|two.?piece|unstitched|lehenga|gown|anarkali|abaya|burka|borka|hijab)' then 'three_piece'
    when t ~ '(kurta|kurti|tunic|panjabi|punjabi|fatua|kaftan|sherwani|poncho)' then 'kurta'
    when t ~ '(jacket|hoodie|sweater|sweatshirt|cardigan|coat|blazer|shawl|jumper|pullover|\yvest\y)' then 'outerwear'
    when t ~ '(pant|trouser|jeans|chino|palazzo|skirt|\yshorts\y|legging|pajama|pyjama|jogger|lungi|salvar|culotte|cargo)' then 'bottoms'
    when t ~ '(shirt|t.?shirt|\ytee\y|polo|\ytop\y|blouse|tank|crop|kurti|singlet|camisole|dress)' then 'tops'
    when t ~ '(scarf|dupatta|stole|odhna|brooch|jewel|earring|necklace|bangle|bracelet|\yring\y|\ycap\y|\yhat\y|sock|\ytie\y|mask|watch|sunglass|glove|hair ?band|scrunchie|accessor)' or p ~ 'accessor' then 'accessories'
    else 'clothing_other'
  end
  from (select lower(coalesce(title,'')) t, lower(coalesce(array_to_string(path,' '),'')) p) x
$$;

drop materialized view if exists site_item;
drop materialized view if exists site_listing;
create materialized view site_listing as
with daily as (
  select distinct on (listing_id, taken_at::date)
         listing_id, taken_at::date d, dk_price(regular_price, sale_price) price, regular_price, in_stock
  from price_snapshots
  where taken_at > now() - interval '92 days'
  order by listing_id, taken_at::date, taken_at desc
), ranked as (
  select *, row_number() over (partition by listing_id order by d desc) rn from daily where price is not null
), hist as (
  select listing_id,
    count(*) days_tracked,
    min(d) first_day,
    min(price) filter (where d > current_date - 30) low30,
    percentile_disc(0.5) within group (order by price) filter (where d > current_date - 30) med30,
    max(price) filter (where rn = 2) prev_price,
    min(regular_price) filter (where d > current_date - 30) reg_min30
  from ranked group by listing_id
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
