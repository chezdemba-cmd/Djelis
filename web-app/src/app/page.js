import { connection } from "next/server";
import { getPublicTracks } from "@/modules/catalog/data";
import Home from "@/app/components/Home";

export const metadata = { alternates: { canonical: "/" } };

const site = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Djeli’S",
  alternateName: "Djelis",
  url: "https://djelis.com/",
});

export default async function Page() {
  await connection();
  let titles = [];
  try {
    const covers = new Set();
    titles = (await getPublicTracks()).tracks
      .filter(({ coverKey }) => coverKey && !covers.has(coverKey) && covers.add(coverKey))
      .slice(0, 5);
  } catch {
    // La page publique reste utilisable pendant une panne du catalogue.
  }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: site }} />
      <Home titles={titles} />
    </>
  );
}
