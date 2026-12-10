import { HomeHero } from "@/components/ui/home-hero";
import { FamilyShelf } from "@/components/ui/family-shelf";
import { aromas } from "@/data/aromas";

/**
 * Главная — обычная страница бутика: первый экран (слоган, кнопки, арка с кадром 3D-витрины),
 * как заказать в три шага, бренды бутика и выбор по семейству ароматов.
 * 3D-витрина — отдельная страница /vitrina, все полки — /aromaty.
 */
const BRANDS = [...new Set(aromas.map((a) => a.brand))].sort((a, b) => a.localeCompare(b, "en"));

const STEPS = [
  { t: "Выберите аромат", d: "На 3D-витрине, на полках по настроению или по семейству ниже — у каждого аромата есть ноты и цена." },
  { t: "Выберите объём", d: "Распив 5 или 10 мл. Полный флакон — под заказ: цену и срок уточним." },
  { t: "Отправьте заказ", d: "Корзина соберёт сообщение в Telegram @Maisondemari — менеджер подтвердит наличие, доставку и оплату." },
];

export default function Home() {
  return (
    <main id="main" tabIndex={-1} className="outline-none">
      <HomeHero count={aromas.length} brands={BRANDS.length} />

      {/* как заказать */}
      <section aria-labelledby="how-title" className="mx-auto max-w-[1280px] px-5 py-20 sm:px-8 sm:py-24">
        <h2 id="how-title" className="text-center font-serif text-[clamp(2rem,4vw,3rem)] font-light leading-tight text-ink">
          Как заказать
        </h2>
        <span aria-hidden className="mx-auto mt-6 block h-px w-16 bg-gold/70" />
        <ol className="mt-14 grid gap-10 sm:grid-cols-3 sm:gap-8">
          {STEPS.map((s, i) => (
            <li key={s.t} className="rounded-t-[999px] rounded-b-3xl bg-card/70 px-7 pb-9 pt-14 text-center ring-1 ring-ink/[0.06] backdrop-blur-[2px]">
              <span aria-hidden className="font-serif text-[44px] italic leading-none text-gold">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-5 font-serif text-[24px] leading-tight text-ink">{s.t}</h3>
              <p className="mx-auto mt-3 max-w-[18rem] text-[15px] leading-relaxed text-soft">{s.d}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* бренды */}
      <section aria-labelledby="brands-title" className="border-y border-gold/25 bg-card/40 py-16 backdrop-blur-[2px]">
        <div className="mx-auto max-w-[1100px] px-5 text-center sm:px-8">
          <h2 id="brands-title" className="text-[11px] font-medium uppercase tracking-[0.32em] text-soft">
            Бренды в бутике
          </h2>
          <ul className="mt-8 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 font-serif text-[clamp(1.15rem,2vw,1.5rem)] leading-tight text-ink">
            {BRANDS.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* выбор по семейству: арки-ниши, под ними ароматы выбранного */}
      <FamilyShelf />
    </main>
  );
}
