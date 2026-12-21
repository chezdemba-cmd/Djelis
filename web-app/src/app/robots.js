export default function robots() {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/profile", "/browse", "/mylist", "/djaasoo", "/djelison", "/search"] },
    sitemap: "https://djelis.com/sitemap.xml",
  };
}
