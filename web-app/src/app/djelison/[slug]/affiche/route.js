import { ImageResponse } from "next/og";
import { getPublicTrack } from "@/modules/catalog/data";

const site = "https://djelis.com";

// Le générateur d'images lit PNG et JPEG. L'optimiseur convertit les autres formats.
async function cover(track) {
  if (!track.image.startsWith("https://")) return null;
  try {
    const url = track.image.startsWith("https://i.ytimg.com/")
      ? track.image
      : `${site}/_next/image?url=${encodeURIComponent(track.image)}&w=1080&q=75`;
    const res = await fetch(url, { headers: { Accept: "image/jpeg" }, signal: AbortSignal.timeout(8000) });
    const type = res.headers.get("content-type");
    if (!res.ok || !["image/png", "image/jpeg"].includes(type)) return null;
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

// Affiche verticale publiée sur TikTok, où les liens ne sont pas cliquables.
export async function GET(_request, { params }) {
  const found = await getPublicTrack(decodeURIComponent((await params).slug));
  if (!found) return new Response("Titre introuvable", { status: 404 });
  const { track } = found;
  const image = await cover(track);
  // Les vignettes YouTube ont des bandes noires, masquées par un cadre 16:9.
  const height = track.youtubeId ? 518 : 920;
  const long = track.title.length > 34;

  return new ImageResponse(
    <div style={{
      width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", gap: 64, padding: 80, color: "white", backgroundColor: "#101010",
      backgroundImage: "linear-gradient(180deg, #3a2705 0%, #101010 45%, #101010 100%)",
    }}>
      <div style={{ display: "flex", fontSize: 60, color: "#ffc044", fontWeight: 700 }}>Nouveau sur Djeli’S</div>
      {image && (
        <img src={image} alt="" width={920} height={height} style={{ objectFit: "cover", borderRadius: 40 }} />
      )}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 20, textAlign: "center" }}>
        <div style={{ display: "flex", fontSize: long ? 64 : 88, fontWeight: 700, lineHeight: 1.15, justifyContent: "center" }}>{track.title.slice(0, 90)}</div>
        {track.artist && <div style={{ display: "flex", fontSize: 50, color: "#d7d6d3" }}>{track.artist.slice(0, 60)}</div>}
      </div>
      <div style={{ display: "flex", fontSize: 54, fontWeight: 700, color: "#1d1507", background: "#ffc044", padding: "26px 64px", borderRadius: 80 }}>
        djelis.com
      </div>
    </div>,
    { width: 1080, height: 1920, headers: { "Cache-Control": "public, max-age=300" } },
  );
}
