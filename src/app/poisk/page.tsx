import type { Metadata } from "next";
import { SearchView } from "@/components/ui/search-view";

export const metadata: Metadata = {
  title: "Поиск — Maison De Mari",
  description: "Найдите аромат по бренду, названию или ноте: роза, ваниль, табак, уд и другие.",
  alternates: { canonical: "/poisk/" },
};

/** Поиск по ароматам бутика — открывается кнопкой-лупой в шапке */
export default function SearchPage() {
  return (
    <main id="main" tabIndex={-1} className="pb-24 pt-28 outline-none sm:pt-36">
      <SearchView />
    </main>
  );
}
