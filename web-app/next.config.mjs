// Le web et ses routes serveur ajoutent déjà /api/v1 à l'origine de l'API.
// Corriger uniquement le domaine de production, sans rediriger les builds locaux.
const apiUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
const isDjelisApi = /^(?:(?:https?:)?\/\/)?api\.djelis\.com(?:\/api\/v1)?\/?$/i.test(apiUrl ?? '');

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "api.djelis.com", port: "", pathname: "/api/v1/media/covers/*", search: "" },
      { protocol: "https", hostname: "i.ytimg.com", port: "", pathname: "/vi/*/hqdefault.jpg", search: "" },
    ],
  },
  env: isDjelisApi ? { NEXT_PUBLIC_API_URL: 'https://api.djelis.com' } : {},
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Djelis-Release', value: '2026-12-22.5' },
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on'
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload'
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block'
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY'
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          {
            key: 'Content-Security-Policy',
            value: "default-src 'self'; media-src 'self' blob: https://api.djelis.com; script-src 'self' 'unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' http://localhost:* http://127.0.0.1:* ws://localhost:* ws://127.0.0.1:* https:; frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com;"
          }
        ],
      },
    ];
  },
};

export default nextConfig;
