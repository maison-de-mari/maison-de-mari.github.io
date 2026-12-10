import { aromas, type AromaWithImages } from "./aromas";
import { MOOD_OF, type Mood } from "./moods";
import { DETAILS, type Note } from "./notes";

/**
 * Семейства ароматов для раздела «Семейства» на главной. Четыре — те же настроения, что у полок /aromaty
 * (MOOD_OF, подобраны вручную); пряные, мускусные и «кожа и уд» — по нотам пирамиды (notes.ts):
 * аромат входит в семейство, если в его пирамиде есть хоть одна такая нота. Один аромат может быть в нескольких.
 * Картинки — сдержанные натюрморты из сырья этих нот (Higgsfield, GPT Image 2.5) в духе предметной плёночной съёмки:
 * дневной свет из окна, травертин, известковая стена, приглушённые тона, без блеска и «ИИ-эффектов».
 */
export type Family = {
  id: string;
  title: string;
  /** главные ноты — подпись под названием */
  notes: string;
  img: string;
  /** полка на /aromaty, если семейство совпадает с настроением */
  mood?: Mood;
  items: AromaWithImages[];
};

const byMood = (m: Mood) => aromas.filter((a) => MOOD_OF[a.slug] === m);
const byNotes = (ns: Note[]) =>
  aromas.filter((a) => {
    const d = DETAILS[a.slug];
    return !!d && [...d.top, ...d.heart, ...d.base].some((n) => ns.includes(n));
  });

export const FAMILIES: Family[] = [
  { id: "floral", title: "Цветочные", notes: "Пион, роза, жасмин", img: "/families/floral.webp?v=3", mood: "floral", items: byMood("floral") },
  { id: "woody", title: "Древесные", notes: "Сандал, кедр, ветивер", img: "/families/woody.webp?v=3", mood: "woody", items: byMood("woody") },
  { id: "amber", title: "Амбровые", notes: "Амбра, лабданум, бензоин", img: "/families/amber.webp?v=3", items: byNotes(["amber", "ambergris", "ambroxan", "labdanum", "benzoin", "ambrofix", "amberwood"]) },
  { id: "gourmand", title: "Гурманские", notes: "Ваниль, тонка, какао", img: "/families/gourmand.webp?v=3", mood: "gourmand", items: byMood("gourmand") },
  { id: "fresh", title: "Свежие", notes: "Бергамот, лимон, мята", img: "/families/fresh.webp?v=3", mood: "fresh", items: byMood("fresh") },
  { id: "fruity", title: "Фруктовые", notes: "Персик, малина, инжир", img: "/families/fruity.webp?v=3", items: byNotes(["raspberry", "apple", "melon", "peach", "blackcurrant", "apricot", "plum", "pear", "quince", "fig", "driedFruits"]) },
  {
    id: "spicy",
    title: "Пряные",
    notes: "Перец, корица, кардамон",
    img: "/families/spicy.webp?v=3",
    items: byNotes(["pepper", "pinkPepper", "cinnamon", "cardamom", "ginger", "saffron", "nutmeg", "spices", "timut", "chili", "cumin", "pimento", "starAnise", "anise"]),
  },
  { id: "musk", title: "Мускусные", notes: "Мускус, амбретта, кашемир", img: "/families/musk.webp?v=3", items: byNotes(["musk", "whiteMusk", "ambrette", "cashmeran"]) },
  { id: "powdery", title: "Пудровые", notes: "Ирис, фиалка, мимоза", img: "/families/powdery.webp?v=3", items: byNotes(["iris", "orris", "violet", "heliotrope", "aldehydes", "mimosa"]) },
  {
    id: "leather",
    title: "Кожа и уд",
    notes: "Кожа, уд, ладан, табак",
    img: "/families/leather.webp?v=3",
    items: byNotes(["leather", "suede", "oud", "agarwood", "incense", "frankincense", "smoke", "tobacco", "tobaccoLeaf"]),
  },
];
