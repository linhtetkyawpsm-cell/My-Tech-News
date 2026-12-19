import DigestBanner from "@/components/DigestBanner";
import FeedClient from "@/components/FeedClient";

export default function Home() {
  return (
    <main className="mx-auto max-w-6xl px-5 pb-28 sm:px-8 sm:pb-16">
      <DigestBanner />
      <FeedClient />
    </main>
  );
}
