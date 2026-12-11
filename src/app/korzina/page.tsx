import type { Metadata } from "next";
import { CartView } from "@/components/ui/cart-view";

export const metadata: Metadata = {
  title: "Корзина — Maison De Mari",
  description: "Ваш заказ: распив 5 и 10 мл. Оформление — сообщением в Telegram.",
  robots: { index: false },
};

export default function CartPage() {
  return (
    <main id="main" tabIndex={-1} className="pb-24 pt-28 outline-none sm:pt-36">
      <CartView />
    </main>
  );
}
