import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@fontsource/outfit/800.css";
import "material-icons/iconfont/round.css";
import "@/app/globals.css";
import { SessionProvider } from "@/shared/session/SessionContext";
import LayoutClient from "@/app/LayoutClient";

export const viewport = {
  themeColor: "#101010",
  width: "device-width",
  initialScale: 1,
};

export const metadata = {
  metadataBase: new URL("https://djelis.com"),
  title: "Djeli’S • Musique et clips d’Afrique de l’Ouest",
  description: "Écoutez les artistes d’Afrique de l’Ouest et retrouvez leurs clips sur DjeliSon.",
  openGraph: {
    type: "website",
    siteName: "Djeli’S",
    locale: "fr_FR",
    images: [{ url: "/assets/partage.jpg", width: 1200, height: 630, alt: "Djeli’S, les voix de l’Afrique de l’Ouest" }],
  },
  twitter: { card: "summary_large_image" },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black",
    title: "Djeli'S",
  },
  icons: {
    icon: { url: "/icons/djelis-192.png", sizes: "192x192", type: "image/png" },
    apple: { url: "/icons/djelis-180.png", sizes: "180x180", type: "image/png" },
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <body>
        <SessionProvider>
          <LayoutClient>
            {children}
          </LayoutClient>
        </SessionProvider>
      </body>
    </html>
  );
}
