import Link from "next/link";
import { RevealText } from "./reveal-text";
import { aromas } from "@/data/aromas";
import { MOODS, MOOD_OF, MOOD_TITLE } from "@/data/moods";

/**
 * Конец главной — тихое приглашение к полкам (они на отдельной странице /aromaty, чтобы главная была лёгкой):
 * подпись, заголовок «чернилами», настроения курсивом со счётчиком (золотая линия прочерчивается при наведении)
 * и тёмная кнопка, которую при наведении снизу заливает золото — как в окне аромата.
 */
/** 1 аромат, 2 аромата, 5 ароматов */
const plural = (n: number) => {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return "аромат";
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "аромата";
  return "ароматов";
};

export function AromasInvite() {
  const count = (m: string) => aromas.filter((a) => MOOD_OF[a.slug] === m).length;
  const total = aromas.filter((a) => MOOD_OF[a.slug]).length;
  return (
    <section aria-labelledby="invite-title" className="relative mx-auto max-w-[900px] px-6 pt-24 pb-32 text-center text-ink sm:pt-32">
      <RevealText as="p" text="Все ароматы бутика" className="text-[11px] font-medium uppercase tracking-[0.32em] text-soft" />
      <h2 id="invite-title" className="mt-4 font-serif text-[clamp(2.2rem,4.6vw,3.4rem)] font-light leading-[1.05]">
        <RevealText text="Полки по настроениям" delay={0.2} />
      </h2>
      <p className="mx-auto mt-5 max-w-[44ch] font-serif text-[18px] italic leading-relaxed text-soft">
        {total} {plural(total)} на стеклянных полках — выберите, каким вы хотите быть сегодня.
      </p>

      <ul className="mt-10 flex flex-wrap justify-center gap-x-9 gap-y-4">
        {MOODS.map((m) => (
          <li key={m}>
            <Link href={`/aromaty/#mood-${m}`} className="group relative inline-flex items-baseline gap-1.5 pb-1.5 font-serif text-[22px] italic text-ink/85 transition-colors duration-300 hover:text-ink">
              {MOOD_TITLE[m]}
              <sup className="font-sans text-[10px] not-italic tracking-[0.1em] text-gold">{count(m)}</sup>
              <span aria-hidden className="absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-gold transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-x-100" />
            </Link>
          </li>
        ))}
      </ul>

      <Link
        href="/aromaty/"
        className="group relative mt-12 inline-flex h-[52px] items-center gap-3 overflow-hidden rounded-full bg-ink px-9 text-[11px] font-medium uppercase tracking-[0.28em] text-night transition-colors duration-500 hover:text-ink"
      >
        <span aria-hidden className="absolute inset-0 translate-y-full bg-[linear-gradient(180deg,#d4b072,#a57d3c)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0" />
        <span className="relative">Смотреть все ароматы</span>
        <svg aria-hidden viewBox="0 0 24 24" className="relative size-4 transition-transform duration-500 group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 12h15M14 7l5 5-5 5" />
        </svg>
      </Link>
    </section>
  );
}
