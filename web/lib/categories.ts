import type { Lang } from "./i18n";

/** Product types come from dk_type() in db/migrations/003_site.sql. Groups are what the site browses by. */
export const GROUPS = [
  { slug: "skincare", en: "Skincare", bn: "ত্বকের যত্ন" },
  { slug: "sunscreen", en: "Sunscreen", bn: "সানস্ক্রিন" },
  { slug: "makeup", en: "Makeup", bn: "মেকআপ" },
  { slug: "hair", en: "Hair", bn: "চুল" },
  { slug: "body", en: "Body", bn: "শরীর" },
  { slug: "fragrance", en: "Fragrance", bn: "সুগন্ধি" },
  { slug: "personal", en: "Personal care", bn: "ব্যক্তিগত যত্ন" },
  { slug: "clothing", en: "Clothing & shoes", bn: "পোশাক ও জুতা" },
] as const;

export type GroupSlug = (typeof GROUPS)[number]["slug"];

export const TYPES: Record<string, { group: GroupSlug; en: string; bn: string }> = {
  cleanser: { group: "skincare", en: "Face wash & cleansers", bn: "ফেসওয়াশ ও ক্লিনজার" },
  toner: { group: "skincare", en: "Toners & essences", bn: "টোনার ও এসেন্স" },
  serum: { group: "skincare", en: "Serums", bn: "সিরাম" },
  moisturizer: { group: "skincare", en: "Moisturisers", bn: "ময়েশ্চারাইজার" },
  mask: { group: "skincare", en: "Masks", bn: "মাস্ক" },
  eyecare: { group: "skincare", en: "Eye care", bn: "চোখের যত্ন" },
  skincare: { group: "skincare", en: "More skincare", bn: "আরও ত্বকের যত্ন" },
  sunscreen: { group: "sunscreen", en: "Sunscreen", bn: "সানস্ক্রিন" },
  lips: { group: "makeup", en: "Lips", bn: "ঠোঁট" },
  face_makeup: { group: "makeup", en: "Face makeup", bn: "ফেস মেকআপ" },
  eyes: { group: "makeup", en: "Eyes", bn: "চোখের মেকআপ" },
  nails: { group: "makeup", en: "Nails", bn: "নখ" },
  shampoo: { group: "hair", en: "Shampoo", bn: "শ্যাম্পু" },
  conditioner: { group: "hair", en: "Conditioner", bn: "কন্ডিশনার" },
  haircare: { group: "hair", en: "Hair oils & care", bn: "চুলের তেল ও যত্ন" },
  body: { group: "body", en: "Body care", bn: "শরীরের যত্ন" },
  fragrance: { group: "fragrance", en: "Fragrance", bn: "সুগন্ধি" },
  personal: { group: "personal", en: "Personal care", bn: "ব্যক্তিগত যত্ন" },
  baby: { group: "personal", en: "Baby", bn: "শিশু" },
  men: { group: "personal", en: "Men", bn: "পুরুষ" },
  saree: { group: "clothing", en: "Sarees", bn: "শাড়ি" },
  three_piece: { group: "clothing", en: "Three-pieces & sets", bn: "থ্রি-পিস ও সেট" },
  kurta: { group: "clothing", en: "Kurtas & panjabis", bn: "কুর্তা ও পাঞ্জাবি" },
  tops: { group: "clothing", en: "Shirts & tops", bn: "শার্ট ও টপস" },
  bottoms: { group: "clothing", en: "Pants & skirts", bn: "প্যান্ট ও স্কার্ট" },
  outerwear: { group: "clothing", en: "Jackets & sweaters", bn: "জ্যাকেট ও সোয়েটার" },
  kids_wear: { group: "clothing", en: "Kids' wear", bn: "শিশুদের পোশাক" },
  shoes: { group: "clothing", en: "Shoes & sandals", bn: "জুতা ও স্যান্ডেল" },
  bags: { group: "clothing", en: "Bags & wallets", bn: "ব্যাগ ও ওয়ালেট" },
  accessories: { group: "clothing", en: "Accessories", bn: "এক্সেসরিজ" },
  clothing_other: { group: "clothing", en: "More clothing", bn: "আরও পোশাক" },
  other: { group: "personal", en: "Other", bn: "অন্যান্য" },
};

export const groupOf = (slug: string) => GROUPS.find((g) => g.slug === slug);
export const typesIn = (group: string) => Object.keys(TYPES).filter((k) => TYPES[k].group === group);
export const groupName = (slug: string, lang: Lang) => groupOf(slug)?.[lang] ?? slug;
export const typeName = (slug: string, lang: Lang) => TYPES[slug]?.[lang] ?? slug;
