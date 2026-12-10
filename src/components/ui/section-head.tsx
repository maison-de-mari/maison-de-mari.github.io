"use client";

import { motion, useReducedMotion } from "framer-motion";
import { RevealText } from "./reveal-text";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Общий заголовок разделов сайта: надзаголовок капителью, заголовок Times и фирменный орнамент —
 * две золотые линии с ромбом посередине; при появлении линии прорисовываются от ромба наружу.
 */
export function SectionHead({
  id,
  eyebrow,
  title,
  as: Tag = "h2",
  className = "",
}: {
  id: string;
  eyebrow: string;
  title: string;
  as?: "h1" | "h2";
  className?: string;
}) {
  return (
    <header className={`text-center ${className}`}>
      <RevealText as="p" text={eyebrow} className="text-[11px] font-medium uppercase tracking-[0.32em] text-soft" stagger={0.1} />
      <Tag
        id={id}
        className={`mt-4 font-serif font-light leading-[1.05] text-ink ${
          Tag === "h1" ? "text-[clamp(2.4rem,5vw,3.8rem)]" : "text-[clamp(2.1rem,4.4vw,3.3rem)]"
        }`}
      >
        <RevealText text={title} delay={0.2} />
      </Tag>
      <Ornament className="mt-6" />
    </header>
  );
}

/** орнамент: ─── ◆ ─── */
export function Ornament({ className = "" }: { className?: string }) {
  const reduce = useReducedMotion();
  const line = (origin: string) => ({
    initial: { scaleX: reduce ? 1 : 0 },
    whileInView: { scaleX: 1 },
    viewport: { once: true, amount: 1 },
    transition: { duration: 0.9, delay: 0.35, ease: EASE },
    style: { transformOrigin: origin },
  });
  return (
    <span aria-hidden className={`mx-auto flex w-fit items-center gap-2.5 ${className}`}>
      <motion.span {...line("100% 50%")} className="block h-px w-14 bg-[linear-gradient(90deg,transparent,rgba(138,103,47,0.75))] sm:w-20" />
      <motion.span
        initial={{ scale: reduce ? 1 : 0, rotate: 45 }}
        whileInView={{ scale: 1, rotate: 45 }}
        viewport={{ once: true, amount: 1 }}
        transition={{ duration: 0.5, delay: 0.25, ease: EASE }}
        className="block size-2 border border-gold bg-paper"
      />
      <motion.span {...line("0% 50%")} className="block h-px w-14 bg-[linear-gradient(90deg,rgba(138,103,47,0.75),transparent)] sm:w-20" />
    </span>
  );
}
