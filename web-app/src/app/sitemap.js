export default function sitemap() {
  return ["/", "/privacy", "/terms", "/delete-account"].map((path) => ({
    url: `https://djelis.com${path}`,
  }));
}
