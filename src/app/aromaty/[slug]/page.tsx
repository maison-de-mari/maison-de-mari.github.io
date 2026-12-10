import type { Metadata } from "next";
import { PHOTO } from "@/data/photos";
import { notFound } from "next/navigation";
import { PerfumeShelf } from "@/components/ui/perfume-shelf";
import { aromas, getAroma } from "@/data/aromas";

/** Своя страница у каждого аромата: та же витрина-полки, но окно аромата открыто сразу — этой ссылкой делятся */
export function generateStaticParams() {
  return aromas.map((a) => ({ slug: a.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const a = getAroma(slug);
  if (!a) return {};
  const title = `${a.brand} ${a.name} — Maison De Mari`;
  const description = a.description.ru;
  const image = PHOTO.has(slug) ? `/photos/${slug}.webp` : `/models/${slug}-front.webp`;
  return {
    title,
    description,
    alternates: { canonical: `/aromaty/${slug}/` },
    openGraph: { title, description, url: `/aromaty/${slug}/`, siteName: "Maison De Mari", locale: "ru_RU", type: "website", images: [{ url: image, alt: `${a.brand} ${a.name}` }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function AromaPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!getAroma(slug)) notFound();
  return (
    <main id="main" tabIndex={-1} className="pt-10 outline-none sm:pt-14">
      <PerfumeShelf initial={slug} />
    </main>
  );
}
