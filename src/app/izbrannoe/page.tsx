import type { Metadata } from "next";
import { FavoritesView } from "@/components/ui/favorites-view";

export const metadata: Metadata = {
  title: "Избранное — Maison De Mari",
  description: "Ароматы, которые вы отложили.",
  robots: { index: false },
};

export default function FavoritesPage() {
  return (
    <main id="main" tabIndex={-1} className="pb-24 pt-28 outline-none sm:pt-36">
      <FavoritesView />
    </main>
  );
}
