import EverydayClient from "@/components/EverydayClient";
import { getEverydayTechTips } from "@/lib/everyday-feed";

export const revalidate = 300;

export default async function DailyPage() {
  const { items } = await getEverydayTechTips().catch(() => ({ items: [] }));

  return (
    <main className="mx-auto max-w-6xl px-5 sm:px-8">
      <EverydayClient initialItems={items.length > 0 ? items : undefined} />
    </main>
  );
}
