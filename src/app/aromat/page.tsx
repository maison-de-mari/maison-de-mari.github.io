import type { Metadata } from "next";
import { ExtraAroma } from "@/components/ui/extra-aroma";

export const metadata: Metadata = {
  title: "Аромат — Maison De Mari",
  description: "Новинка бутика: распив 5 и 10 мл и полные флаконы.",
};

/** новые ароматы из админки — данные приходят в браузере (?s=slug) */
export default function ExtraAromaPage() {
  return (
    <main id="main" tabIndex={-1} className="pb-24 pt-28 outline-none sm:pt-36">
      <ExtraAroma />
    </main>
  );
}
