import "@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const SITE_URL = (Deno.env.get("SITE_URL") || "https://ibooth.arwndoprtma.space").replace(/\/+$/, "");

const CORE_URLS = [
  { path: "/", changefreq: "weekly", priority: "1.0" },
  { path: "/id", changefreq: "weekly", priority: "0.9" },
  { path: "/booth", changefreq: "weekly", priority: "0.9" },
  { path: "/download", changefreq: "monthly", priority: "0.9" },
  { path: "/id/download", changefreq: "monthly", priority: "0.8" },
  { path: "/products", changefreq: "monthly", priority: "0.8" },
  { path: "/id/products", changefreq: "monthly", priority: "0.7" },
  { path: "/features/online-photobooth", changefreq: "monthly", priority: "0.8" },
  { path: "/features/template-editor", changefreq: "monthly", priority: "0.8" },
  { path: "/features/desktop-printing", changefreq: "monthly", priority: "0.8" },
  { path: "/solutions/wedding", changefreq: "monthly", priority: "0.8" },
  { path: "/solutions/photobooth-business", changefreq: "monthly", priority: "0.8" },
  { path: "/id/solusi/bisnis-photobooth", changefreq: "monthly", priority: "0.8" },
  { path: "/info", changefreq: "monthly", priority: "0.6" },
  { path: "/id/info", changefreq: "monthly", priority: "0.5" },
  { path: "/privacy", changefreq: "yearly", priority: "0.3" },
  { path: "/id/privacy", changefreq: "yearly", priority: "0.3" },
  { path: "/terms", changefreq: "yearly", priority: "0.3" },
  { path: "/id/terms", changefreq: "yearly", priority: "0.3" },
  { path: "/cookies", changefreq: "yearly", priority: "0.3" },
  { path: "/id/cookies", changefreq: "yearly", priority: "0.3" },
  { path: "/security", changefreq: "yearly", priority: "0.3" },
  { path: "/id/security", changefreq: "yearly", priority: "0.3" },
  { path: "/license", changefreq: "yearly", priority: "0.3" },
  { path: "/id/license", changefreq: "yearly", priority: "0.3" }
];

const TEMPLATE_CATEGORY_PATHS = [
  "/templates",
  "/id/template",
  "/templates/2x6-strip",
  "/id/template/strip-2x6",
  "/templates/4r-grid",
  "/id/template/grid-4r",
  "/templates/wedding",
  "/id/template/wedding",
  "/templates/birthday",
  "/id/template/ulang-tahun",
  "/templates/graduation",
  "/id/template/wisuda",
  "/templates/vintage-film",
  "/id/template/retro-vintage",
  "/templates/corporate",
  "/id/template/corporate",
  "/templates/minimalist",
  "/id/template/minimalis"
];

const BLOG_PATHS = [
  "/blog",
  "/id/blog",
  "/id/blog/ukuran-template-photobooth",
  "/id/blog/cara-membuat-photobooth-sendiri",
  "/id/blog/software-photobooth-terbaik",
  "/id/blog/cara-memulai-bisnis-photobooth",
  "/blog/open-source-photo-booth-software",
  "/blog/photo-booth-strip-dimensions"
];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function renderUrlset(items: Array<{ loc: string; lastmod?: string; changefreq?: string; priority?: string }>): string {
  const body = items
    .map((item) => {
      const parts = [`    <loc>${escapeXml(item.loc)}</loc>`];
      if (item.lastmod) parts.push(`    <lastmod>${escapeXml(item.lastmod)}</lastmod>`);
      if (item.changefreq) parts.push(`    <changefreq>${escapeXml(item.changefreq)}</changefreq>`);
      if (item.priority) parts.push(`    <priority>${escapeXml(item.priority)}</priority>`);
      return `  <url>\n${parts.join("\n")}\n  </url>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>`;
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const type = url.searchParams.get("type") || "index";

  let xml = "";

  if (type === "index") {
    const sitemaps = ["sitemap-core.xml", "sitemap-templates.xml", "sitemap-blog.xml", "sitemap-creators.xml"];
    xml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemaps
      .map((s) => `  <sitemap>\n    <loc>${SITE_URL}/${s}</loc>\n  </sitemap>`)
      .join("\n")}\n</sitemapindex>`;
  } else if (type === "core") {
    xml = renderUrlset(
      CORE_URLS.map((u) => ({
        loc: `${SITE_URL}${u.path}`,
        changefreq: u.changefreq,
        priority: u.priority
      }))
    );
  } else if (type === "blog") {
    xml = renderUrlset(
      BLOG_PATHS.map((p) => ({
        loc: `${SITE_URL}${p}`,
        changefreq: "monthly",
        priority: p === "/blog" || p === "/id/blog" ? "0.8" : "0.7"
      }))
    );
  } else {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data: rows } = await supabase
      .from("templates")
      .select("id, name, frame_image_url, slots, updated_at, owner_id")
      .order("usage_count", { ascending: false })
      .limit(500);

    const qualified = (rows || []).filter(
      (t: { name?: string; frame_image_url?: string; slots?: unknown[] }) =>
        Boolean(t.name && t.name.trim()) &&
        Boolean(t.frame_image_url && t.frame_image_url.trim()) &&
        Array.isArray(t.slots) &&
        t.slots.length > 0
    );

    if (type === "templates") {
      const items = [
        ...TEMPLATE_CATEGORY_PATHS.map((p) => ({
          loc: `${SITE_URL}${p}`,
          changefreq: "weekly",
          priority: "0.8"
        })),
        ...qualified.map((t: { id: string; updated_at?: string }) => ({
          loc: `${SITE_URL}/templates/${t.id}`,
          lastmod: t.updated_at ? t.updated_at.slice(0, 10) : undefined,
          changefreq: "weekly",
          priority: "0.7"
        }))
      ];
      xml = renderUrlset(items);
    } else if (type === "creators") {
      const counts = new Map<string, number>();
      qualified.forEach((t: { owner_id?: string }) => {
        if (t.owner_id) counts.set(t.owner_id, (counts.get(t.owner_id) || 0) + 1);
      });
      const creatorItems = Array.from(counts.entries())
        .filter(([, count]) => count >= 2)
        .map(([ownerId]) => ({
          loc: `${SITE_URL}/creators/${ownerId}`,
          changefreq: "weekly",
          priority: "0.6"
        }));

      xml = renderUrlset([
        { loc: `${SITE_URL}/creators`, changefreq: "weekly", priority: "0.7" },
        ...creatorItems
      ]);
    } else {
      xml = renderUrlset([]);
    }
  }

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600"
    }
  });
});
