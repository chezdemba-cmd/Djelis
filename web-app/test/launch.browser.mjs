import { createServer } from "node:http";
import assert from "node:assert/strict";
import test from "node:test";
import next from "next";
import { chromium } from "playwright";

const origin = "http://localhost:3461";
const api = "http://localhost:3001";
const clip = { id: "clip", type: "AUDIO", title: "Test Musique", youtubeId: "testVideo01", ageRating: "G" };
const audio = { id: "audio", type: "AUDIO", title: "Test Audio", genre: { name: "Musique" }, requiresPlaybackToken: true };
const adult = { ...clip, id: "adult", title: "Test Adulte", ageRating: "18+" };
const sections = [
  ["sons", "Sons", ["Tradi", "Rap", "Afrobeat", "Mandé", "Reggae", "Gospel", "Autres"]],
  ["clips", "Clips", ["Tradi", "Rap", "Afrobeat", "Mandé", "Reggae", "Gospel", "Autres"]],
  ["recits", "Récits", ["Contes", "Légendes", "Histoire", "Témoignages", "Autres"]],
  ["podcasts", "Podcasts", ["Culture", "Société", "Interviews", "Actualité", "Sport", "Autres"]],
  ["live", "Live", ["Concerts", "Émissions", "Festivals", "Débats", "Conférences", "Autres"]],
].map(([id, label, categories]) => ({ id, label, categories }));
const catalog = [
  { ...clip, section: "clips", subcategory: "Rap" },
  { ...audio, section: "sons", subcategory: "Tradi" },
  adult,
  { ...audio, id: "recit", title: "Test Conte", section: "recits", subcategory: "Contes" },
  { ...clip, id: "podcast", title: "Test Culture", section: "podcasts", subcategory: "Culture" },
  { ...clip, id: "concert", title: "Test Concert", section: "live", subcategory: "Concerts", youtubeId: "testVideo02" },
  { ...clip, id: "show", title: "Test Radio", section: "live", subcategory: "Émissions", youtubeId: "testVideo03" },
];

// Forme de /catalog/contents, lue par le serveur Next pour les pages publiques.
const publicItem = item => ({
  id: item.id, slug: item.slug || item.id + "-titre", title: item.title, artist: item.artist || "", synopsis: item.synopsis || "",
  poster_url: "", youtube_id: item.youtubeId || null, type: "audio", section: item.section, subcategory: item.subcategory,
  age_rating: item.ageRating || "G", published_at: "2026-09-06T10:00:00.000Z",
});
const fresh = { ...audio, id: "fresh", title: "Test Nouveau", section: "sons", subcategory: "Rap", artist: "Artiste </script>", synopsis: "Une présentation <b>simple</b>." };

function listen(server, port) {
  return new Promise((resolve, reject) => {
    server.once("error", reject).listen(port, "localhost", resolve);
  });
}

test("Lancement web, profils et contrôle de lecture", { timeout: 90000 }, async t => {
  // Les requêtes serveur Next et celles du navigateur restent locales.
  process.env.NEXT_PUBLIC_API_URL = api;
  let access;
  let favorite = false;
  let refuseEdit = false;
  let streams = 0;
  let adminCalls = 0;
  let deleteCalls = 0;
  let registrations = 0;
  let allowDeletion = false;
  const mock = createServer(async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    res.setHeader("Content-Type", "application/json");
    if (req.method === "OPTIONS") return res.end();
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw || "{}");
    const { pathname, searchParams } = new URL(req.url, api);
    const send = (payload, status = 200) => {
      res.statusCode = status;
      res.end(JSON.stringify(payload));
    };

    if (pathname.endsWith("/catalog/home")) return send({ djelison: { sections, contents: catalog } });
    if (pathname.endsWith("/catalog/contents")) {
      // Deux pages, pour vérifier que toutes sont lues.
      const page = Number(searchParams.get("page"));
      const data = page === 1 ? catalog.slice(0, 4) : catalog.slice(4);
      return send({ data: data.map(publicItem), sections, meta: { total: catalog.length, page, lastPage: 2 } });
    }
    if (pathname.includes("/catalog/contents/")) {
      const item = [...catalog, fresh].map(publicItem).find(({ slug }) => pathname.endsWith("/" + slug));
      return item ? send(item) : send({ message: "Contenu introuvable" }, 404);
    }
    if (pathname.endsWith("/auth/register")) {
      registrations++;
      const payload = { role: "USER", exp: Math.floor(Date.now() / 1000) + 600 };
      access = "local." + Buffer.from(JSON.stringify(payload)).toString("base64url") + ".test";
      return send({ access_token: access, refresh_token: "mock" });
    }
    if (access && pathname.endsWith("/auth/refresh") && body.refresh_token === "mock") {
      return send({ access_token: access, refresh_token: "mock" });
    }
    if (!access || req.headers.authorization !== "Bearer " + access) return send({}, 401);
    if (pathname === "/api/v1/users/me" && req.method === "DELETE") {
      deleteCalls++;
      return allowDeletion ? send({ success: true }) : send({ message: "Suppression refusée" }, 403);
    }
    if (pathname.endsWith("/profiles")) return send([
      { id: "primary", name: "Principal" }, { id: "child", name: "Junior", isChild: true },
    ]);
    if (pathname.includes("/admin/")) adminCalls++;
    if (pathname.endsWith("/catalog/search")) {
      return send({ data: catalog.filter(item => item.title.includes(searchParams.get("q"))).map(item => ({
        id: item.id, title: item.title, youtube_id: item.youtubeId, type: "audio", age_rating: item.ageRating,
      })) });
    }
    if (pathname.endsWith("/stream/token")) {
      streams++;
      // Le serveur refuse un titre réservé aux adultes sans le profil.
      assert.equal(body.profile_id, "primary");
      return send({}, 403);
    }
    if (pathname.includes("/favorites")) {
      const id = body.profile_id || searchParams.get("profile_id");
      if (req.method === "GET") return send(favorite && id === "primary" ? [clip] : []);
      if (id !== "primary" || refuseEdit) return send({ success: false });
      favorite = req.method === "POST";
      return send({ success: true });
    }
    return send([]);
  });
  await listen(mock, 3001);
  t.after(() => mock.close());
  const app = next({ dev: false, hostname: "localhost", port: 3461 });
  await app.prepare();
  const server = createServer(app.getRequestHandler());
  await listen(server, 3461);
  t.after(async () => { server.close(); await app.close(); });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(10000);
  await page.addInitScript(() => {
    window.shared = [];
    window.copied = [];
    navigator.share = async data => { window.shared.push(data); };
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async text => { window.copied.push(text); } } });
  });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.hostname === "www.youtube-nocookie.com") return route.fulfill({ body: "test" });
    if (url.hostname !== "localhost" || url.searchParams.get("url")?.startsWith("https:")) return route.abort();
    return route.continue();
  });
  const button = name => page.getByRole("button", { name, exact: true });
  const nav = path => page.locator(`.mobile-bottom-nav a[href="/${path}"]`).click();
  const checkClip = async () => {
    await button("Lire Test Musique").click();
    const frame = page.locator("iframe");
    await frame.waitFor();
    assert.match(await frame.getAttribute("src"), /youtube-nocookie\.com\/embed\/testVideo01\?/);
    await button("Fermer le lecteur").click();
    assert.equal(streams, 0);
  };

  // Référencement : le contenu utile figure dans le HTML du serveur.
  const read = async (path, agent = "Googlebot") => {
    const res = await fetch(origin + path, { headers: { "User-Agent": agent } });
    return { status: res.status, html: await res.text() };
  };
  const list = await read("/djelison");
  assert.match(list.html, /href="\/djelison\/audio-titre"/);
  assert.match(list.html, /href="\/djelison\/show-titre"/);
  assert.doesNotMatch(list.html, /Test Adulte/);
  const card = await read("/djelison/fresh-titre", "WhatsApp/2.23");
  assert.equal(card.status, 200);
  const head = card.html.slice(0, card.html.indexOf("</head>"));
  assert.match(head, /<title>Test Nouveau – Artiste &lt;\/script&gt; \| Djeli’S<\/title>/);
  assert.match(head, /rel="canonical" href="https:\/\/djelis\.com\/djelison\/fresh-titre"/);
  assert.match(head, /property="og:image" content="https:\/\/djelis\.com\/assets\/partage\.jpg"/);
  const data = JSON.parse(card.html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
  assert.equal(data["@graph"][0]["@type"], "MusicRecording");
  assert.equal(data["@graph"][0].byArtist.name, "Artiste </script>");
  assert.equal((await read("/djelison/inconnu")).status, 404);
  assert.equal((await read("/djelison/adult-titre")).status, 404);
  // Affiche des réseaux sociaux, demandée par l'API au format WebP.
  assert.equal((await read("/djelison/adult-titre/affiche")).status, 404);
  const poster = await fetch(origin + "/_next/image?w=1080&q=75&url=" + encodeURIComponent("/djelison/audio-titre/affiche"), { headers: { Accept: "image/webp" } });
  assert.equal(poster.status, 200);
  assert.equal(poster.headers.get("content-type"), "image/webp");
  const plan = await read("/sitemap.xml");
  assert.match(plan.html, /https:\/\/djelis\.com\/djelison\/clip-titre</);
  assert.doesNotMatch(plan.html, /adult/);

  // Un visiteur voit la fiche mais aucun lecteur et aucun appel de lecture.
  await page.goto(origin + "/djelison/audio-titre");
  await page.getByRole("heading", { name: "Test Audio" }).waitFor();
  await page.getByRole("article").getByRole("link", { name: "Se connecter" }).waitFor();
  assert.equal(await button("Écouter").count(), 0);
  assert.equal(streams, 0);
  // Le partage transmet l'adresse de la fiche, sans lien de lecture.
  await button("Partager").click();
  assert.deepEqual(await page.evaluate(() => window.shared), [{
    title: "Test Audio", text: "Découvre « Test Audio » sur Djeli’S", url: origin + "/djelison/audio-titre",
  }]);
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    assert.ok(await page.locator("main").evaluate(el => el.scrollWidth <= el.clientWidth));
  }
  await page.setViewportSize({ width: 390, height: 844 });

  // Politique de sécurité livrée et récupération sans envoi d'e-mail.
  const headers = (await fetch(origin + "/login")).headers;
  assert.doesNotMatch(headers.get("content-security-policy"), /unsafe-eval|ws:/);
  assert.equal(headers.get("x-powered-by"), null);
  await page.goto(origin + "/forgot-password");
  await page.locator("input[type=email]").fill("test@example.org");
  await button("Recevoir le lien").click();
  await page.getByText("Service indisponible", { exact: false }).waitFor();
  assert.equal(await page.locator('.login-card a[href^="mailto:"]').count(), 1);

  await page.goto(origin + "/privacy");
  assert.doesNotMatch(await page.getByRole("article").innerText(), /À DÉFINIR/);
  await page.locator('article section a[href="/delete-account"]').click();
  await page.locator('article section a[href="/login"]').waitFor();
  assert.equal(await page.locator('article section a[href="/profile"]').count(), 1);
  await page.goto(origin);
  assert.equal(await page.locator('footer a[href^="https://www.facebook.com/"]').count(), 1);
  assert.equal(await page.locator('footer a[href="https://www.tiktok.com/@djelisprod"]').count(), 1);
  await page.getByRole("link", { name: "Créer un compte gratuit" }).click();
  await page.locator("input[type=password]").waitFor();
  assert.equal(await button("Téléphone").count(), 0);
  await page.locator("input[type=email]").fill("test@example.org");
  await page.locator("input[type=password]").fill("ExamplePassword123");
  // Sans acceptation des conditions, aucun compte n'est demandé au serveur.
  const consent = page.getByRole("checkbox", { name: /conditions d’utilisation/ });
  assert.equal(await consent.isChecked(), false);
  assert.equal(await page.locator('form a[href="/terms"][target="_blank"]').count(), 1);
  await page.locator("button[type=submit]").click();
  await page.getByText("Acceptez les conditions d’utilisation", { exact: false }).waitFor();
  assert.equal(registrations, 0);
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(await page.locator(".login-card").evaluate(el => el.scrollWidth <= el.clientWidth));
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await consent.check();
  await page.locator("button[type=submit]").click();
  await button("Principal").click();
  assert.equal(registrations, 1);
  await nav("djelison");
  await button("Lire Test Audio").waitFor();
  // Menus déroulants jusqu'à 790 px, boutons au-delà.
  const tabs = page.getByRole("group", { name: "Rubriques DjeliSon" });
  const section = page.getByRole("combobox", { name: "Rubrique", exact: true });
  const category = page.getByRole("combobox", { name: "Catégorie", exact: true });
  // Réseaux sociaux à côté de la recherche, sans chevaucher le logo ni les liens.
  const social = page.locator('.navbar-right a[target="_blank"]');
  for (const width of [320, 390, 480, 768, 769, 900, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    assert.equal(await social.filter({ visible: true }).count(), width < 390 ? 0 : 2);
    assert.ok(await page.locator(".netflix-navbar").evaluate(el => {
      const box = q => el.querySelector(q).getBoundingClientRect();
      const end = Math.max(...[...el.querySelectorAll(".djelis-brand, .navbar-links a")].map(a => a.getBoundingClientRect().right));
      return end <= box(".navbar-right").left && box(".navbar-right").right <= el.clientWidth;
    }), `Barre trop étroite à ${width} px`);
    assert.ok(await page.locator(".app-content").evaluate(el =>
      el.querySelector(".active section > div").getBoundingClientRect().top >=
      document.querySelector(".netflix-navbar").getBoundingClientRect().bottom), `Contenu sous la barre à ${width} px`);
  }
  for (const width of [320, 390, 768, 790]) {
    await page.setViewportSize({ width, height: 800 });
    assert.equal(await tabs.count(), 0);
    assert.equal(await section.locator("option").count(), 5);
    for (const menu of [section, category]) {
      const box = await menu.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width && box.height >= 44);
    }
  }
  for (const width of [791, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    assert.equal(await section.count(), 0);
    assert.equal(await tabs.getByRole("button").count(), 5);
    assert.ok(await tabs.evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
      [...el.querySelectorAll("button")].every(b => b.scrollWidth <= b.clientWidth + 1)));
  }
  // Le choix fait avec les boutons reste sélectionné dans les menus.
  await button("Récits").click();
  await button("Contes").click();
  await button("Lire Test Conte").waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await section.inputValue(), "recits");
  assert.equal(await category.inputValue(), "Contes");
  await section.selectOption("Sons");
  assert.equal(await category.inputValue(), "");
  assert.equal(await button("Lire Test Musique").count(), 0);
  await category.selectOption("Rap");
  await button("Tout afficher").click();
  await category.selectOption("Tradi");
  await button("Lire Test Audio").waitFor();
  await section.selectOption("Podcasts");
  await category.selectOption("Culture");
  await button("Lire Test Culture").waitFor();
  await section.selectOption("Live");
  assert.equal(await category.inputValue(), "");
  await category.selectOption("Concerts");
  await button("Lire Test Concert").waitFor();
  assert.equal(await button("Lire Test Radio").count(), 0);
  await category.selectOption("Émissions");
  await button("Lire Test Radio").click();
  assert.match(await page.locator("iframe").getAttribute("src"), /embed\/testVideo03\?/);
  await button("Fermer le lecteur").click();
  await section.selectOption("Clips");
  await category.selectOption("Rap");
  await button("Lire Test Musique").waitFor();
  await category.selectOption("Tout");
  await page.setViewportSize({ width: 1280, height: 800 });
  const prev = await page.locator(".carousel-nav-btn.prev").boundingBox();
  const title = await page.locator(".hero-carousel-title").boundingBox();
  assert.ok(prev.x + prev.width < title.x, "La flèche doit laisser le titre lisible");
  await page.setViewportSize({ width: 390, height: 844 });
  await checkClip();
  // Fiche publique : partage possible. Titre pour adultes : aucun bouton.
  await button("Lire Test Adulte").waitFor();
  assert.equal(await button("Partager · Test Adulte").count(), 0);
  // Annuler le menu du téléphone ne copie rien. Sans ce menu, le lien est copié.
  await page.evaluate(() => { navigator.share = async () => { throw new DOMException("", "AbortError"); }; });
  await button("Partager · Test Musique").click();
  assert.deepEqual(await page.evaluate(() => window.copied), []);
  await page.evaluate(() => { navigator.share = undefined; });
  await button("Partager · Test Musique").click();
  await page.getByText("Lien copié", { exact: true }).waitFor();
  assert.match((await page.evaluate(() => window.copied)).join(), /^http:\/\/localhost:3461\/djelison\/clip$/);
  await button("Ajouter aux favoris · Test Musique").click();
  await button("Retirer des favoris · Test Musique").waitFor();
  await nav("mylist");
  await checkClip();
  refuseEdit = true;
  await button("Retirer des favoris · Test Musique").click();
  await page.getByRole("alert").filter({ hasText: "Impossible de modifier" }).waitFor();
  assert.equal(favorite, true);
  refuseEdit = false;
  await button("Retirer des favoris · Test Musique").click();
  await page.getByText("Pour ajouter", { exact: false }).waitFor();
  assert.equal(favorite, false);

  await nav("search");
  await page.getByRole("searchbox").fill("Musique");
  await checkClip();
  await page.getByRole("searchbox").fill("Audio");
  await button("Lire Test Audio").click();
  await page.getByRole("alert").filter({ hasText: "Lecture indisponible" }).waitFor();
  assert.equal(streams, 1);
  assert.equal(await page.locator("audio").count(), 0);

  // La fiche partagée lance la lecture, sous le même contrôle du serveur.
  await page.goto(origin + "/djelison/clip-titre");
  await button("Regarder").click();
  assert.match(await page.locator("iframe").getAttribute("src"), /embed\/testVideo01\?/);
  await button("Fermer le lecteur").click();
  await page.goto(origin + "/djelison/audio-titre");
  await button("Écouter").click();
  await page.getByRole("alert").filter({ hasText: "Lecture indisponible" }).waitFor();
  assert.equal(streams, 2);

  // Les confirmations ci-dessous ne concernent que le serveur local de test.
  await page.goto(origin + "/delete-account");
  await page.locator('article section a[href="/profile"]').click();
  const remove = page.getByRole("button", { name: /Supprimer mon compte/ });
  const dialogs = [];
  let confirm = false;
  page.on("dialog", async dialog => {
    dialogs.push(dialog.message());
    if (dialog.type() === "confirm" && confirm) await dialog.accept();
    else await dialog.dismiss();
  });
  await remove.click();
  assert.equal(dialogs.length, 1);
  assert.equal(deleteCalls, 0);
  confirm = true;
  const refusal = page.waitForEvent("dialog", dialog => dialog.type() === "alert");
  await remove.click();
  assert.equal((await refusal).message(), "Suppression refusée");
  await remove.waitFor();
  assert.equal(deleteCalls, 1);

  await nav("browse");
  await button("Menu du profil").click();
  await page.getByText("Changer de profil", { exact: false }).click();
  await button("Junior Jeunesse").or(button("Jeunesse Junior")).first().click();
  await nav("djelison");
  await section.selectOption("Clips");
  await button("Lire Test Musique").waitFor();
  assert.equal(await button("Lire Test Adulte").count(), 0);
  await nav("search");
  await page.getByRole("searchbox").fill("Adulte");
  await page.getByText("Aucun résultat", { exact: false }).waitFor();
  await page.goto(origin + "/admin");
  await page.waitForURL(origin + "/browse");
  assert.equal(adminCalls, 0);
  await nav("profile");
  allowDeletion = true;
  await remove.click();
  await page.waitForURL(origin + "/");
  assert.equal(deleteCalls, 2);
  assert.equal(await page.evaluate(() => localStorage.getItem("currentProfile")), null);
  assert.deepEqual(errors, []);
});
