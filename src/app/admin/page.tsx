import type { Metadata } from "next";
import { AdminApp } from "@/components/admin/admin-app";

export const metadata: Metadata = {
  title: "Админка — Maison De Mari",
  robots: { index: false, follow: false },
};

/** админка: на весь экран поверх сайта (шапка, снег и фон на /admin скрыты) */
export default function AdminPage() {
  return <AdminApp />;
}
