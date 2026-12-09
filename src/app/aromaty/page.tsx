import type { Metadata } from "next";
import { PerfumeShelf } from "@/components/ui/perfume-shelf";

export const metadata: Metadata = {
  title: "Все ароматы — Maison De Mari",
  description: "Полки бутика по настроениям: цветочные, гурманские, древесные и свежие ароматы. Распив 5 и 10 мл и флаконы под заказ.",
  openGraph: {
    title: "Все ароматы — Maison De Mari",
    description: "Полки бутика по настроениям: цветочные, гурманские, древесные и свежие ароматы.",
    url: "/aromaty/",
    siteName: "Maison De Mari",
    locale: "ru_RU",
    type: "website",
  },
};

/** Все ароматы бутика — стеклянные полки по настроениям (отдельно от 3D-витрины, чтобы главная была лёгкой) */
export default function Aromas() {
  return (
    <main id="main" tabIndex={-1} className="pt-10 outline-none sm:pt-14">
      <PerfumeShelf />
    </main>
  );
}
