-- Clothing types, round 2: books, toys and home goods (Kay Kraft, Yellow, Bata) are not clothing, so they
-- become 'nonbeauty' and leave the site. Bata's shoe shelves (closed, mule, sabot, slip-on, thongs) count
-- as shoes, "Bags" counts as bags, and "baby pink" is a colour, not kids' wear.
create or replace function dk_ctype(title text, path text[]) returns text
language sql immutable as $$
  select case
    when p ~ '(gifts? & home|home decor|\ybooks?\y|toys|playful learning|house ?hold|water bottle|^card$|fridge magnet|miniature|wall hanging|table runner|rugs)'
      or t ~ '(bed ?sheet|table runner|cushion|door ?mat|floor ?mat|gift card|water bottle|key ?ring|fridge magnet|\ytoys?\y|flash card|uno card)' then 'nonbeauty'
    when t ~ '(saree|sari\y|sharee)' then 'saree'
    when (t || ' ' || p) ~ '(shoe|sneaker|sandal|loafer|slipper|\yboots?\y|heel|ballerina|wedge|flip.?flop|pump|moccasin|oxford|brogue|footwear|\yslides?\y)'
      or p ~ '(closed|\ymules?\y|sabot|slip.?on|\ythongs?\y|^flats?$|^sports$)' then 'shoes'
    when (t || ' ' || p) ~ '(\ybags?\y|wallet|backpa|purse|clutch|handbag|\ybelts?\y|luggage|trolley|pouch|tote)' then 'bags'
    when t ~ '(\ykids?\y|\yboys?\y|\ygirls?\y|girl.s|boy.s|baby(?! ?(pink|blue))|junior|infant|toddler|children|newborn)' or p ~ '(\ykids?\y|\yboys?\y|\ygirls?\y|girl.s|boy.s|baby|children)' then 'kids_wear'
    when t ~ '(salwar|kameez|three.?piece|3.?piece|two.?piece|unstitched|lehenga|gown|anarkali|abaya|burka|borka|hijab|co.?ord|kabli)' then 'three_piece'
    when t ~ '(kurta|kurti|tunic|panjabi|punjabi|fatua|kaftan|sherwani|poncho)' then 'kurta'
    when t ~ '(jacket|hoodie|sweater|sweatshirt|cardigan|coat|blazer|shawl|jumper|pullover|\yvest\y|shacket)' then 'outerwear'
    when (t ~ 'denim' and t !~ 'shirt') or t ~ '(pant|trouser|jeans|chino|palazzo|skirt|\yshorts\y|legging|pajama|pyjama|jogger|lungi|salvar|culotte|cargo)' then 'bottoms'
    when t ~ '(shirt|t.?shirt|\ytee\y|polo|\ytop\y|blouse|tank|crop|kurti|singlet|camisole|dress)' and p !~ 'closed' then 'tops'
    when t ~ '(scarf|dupatta|stole|odhna|brooch|jewel|earring|necklace|bangle|bracelet|\yring\y|\ycap\y|\yhat\y|sock|\ytie\y|mask|watch|sunglass|glove|hair ?band|scrunchie|accessor|beanie|muffler|brief)' or p ~ 'accessor' then 'accessories'
    else 'clothing_other'
  end
  from (select lower(coalesce(title,'')) t, lower(coalesce(array_to_string(path,' '),'')) p) x
$$;
