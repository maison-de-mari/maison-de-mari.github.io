/**
 * Студийные фото флаконов (белый фон вырезан) для полок, карточек, корзины и страницы аромата:
 * public/photos/<slug>.webp (1400 px по высоте) и public/photos/thumb/<slug>.webp (640 px).
 * У кого фото нет — берётся прежнее public/models/<slug>-front.webp. 3D-колесо витрины их не использует.
 */
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const PHOTO = new Set<string>([
  "amouage-purpose-50",
  "byredo-animalique",
  "clive-christian-matsukita",
  "clive-christian-out-of-the-blue",
  "creed-iris-debonair",
  "creed-spring-flower",
  "creed-wild-vetiver",
  "mfk-724",
  "prada-paradoxe-set",
  "tom-ford-tobacco-vanille",
  "ysl-libre-berry-crush",
  "zielinski-rozen-tobacco-cedarwood-pepper",
]);

/** фото флакона спереди: новое студийное, если есть, иначе прежнее */
export const photoSrc = (slug: string) => (PHOTO.has(slug) ? `${BASE}/photos/${slug}.webp` : `${BASE}/models/${slug}-front.webp`);
/** облегчённое фото (640 px) — для полки, где флакон небольшой */
export const thumbSrc = (slug: string) => (PHOTO.has(slug) ? `${BASE}/photos/thumb/${slug}.webp` : `${BASE}/ring/${slug}-front.webp`);

/**
 * Атмосферные фото для карточек: при наведении флакон сменяется этим снимком.
 * Это снимки из постов бутика (public/products), обрезанные под арку 4:5: public/hover/<slug>.webp.
 */
export const HOVER = new Set<string>([
  "amouage-purpose-50",
  "bleu-de-chanel-parfum",
  "bvlgari-le-gemme-tygar",
  "byredo-animalique",
  "creed-spring-flower",
  "creed-wild-vetiver",
  "essential-parfums-bois-imperial",
  "gritti-tutu",
  "guerlain-nerolia-vetiver-set",
  "hormone-paris-this-is-not-caffeine",
  "louis-vuitton-lv-lovers",
  "louis-vuitton-moon-tale",
  "maison-crivelli-cuir-infrarouge",
  "mfk-724",
  "orto-parisi-boccanera",
  "parfums-de-marly-althair",
  "phlur-vanilla-skin",
  "reservation-riviera-californienne",
  "tom-ford-tobacco-vanille",
  "versace-cedrat-de-diamante",
  "ysl-libre-berry-crush",
  "zielinski-rozen-bergamot-green-tea-sandalwood",
  "zielinski-rozen-tobacco-cedarwood-pepper",
]);
export const hoverSrc = (slug: string) => (HOVER.has(slug) ? `${BASE}/hover/${slug}.webp` : null);
