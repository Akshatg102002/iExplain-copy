
import express from "express";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import cors from "cors";
import { Resend } from "resend";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
import { db, doc, getDoc, collection, query, where, getDocs } from "./firebase.ts";
import {
  resolveSeoForRequest,
  resolveInitialDataForRequest,
  injectSeoIntoHtml,
  injectAppHtml,
} from "./ssr-shared.ts";

// Load environment variables
dotenv.config();

const resendApiKey = process.env.RESEND_API_KEY;
if (!resendApiKey) {
  console.warn("RESEND_API_KEY is not set — contact form emails will fail until it is configured (see .env.example).");
}
const resend = new Resend(resendApiKey);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/api/contact", async (req, res) => {
    try {
      const { name, email, phone, city, course, targetCountry, category, source } = req.body;

      // Construct email content
      const htmlContent = `
        <h2>New Lead from ${source || 'Website Contact Form'}</h2>
        <p><strong>Name:</strong> ${name}</p>
        <p><strong>Email:</strong> ${email}</p>
        <p><strong>Phone:</strong> ${phone}</p>
        ${city ? `<p><strong>City:</strong> ${city}</p>` : ''}
        <p><strong>Category:</strong> ${category}</p>
        <p><strong>Course:</strong> ${course}</p>
        <p><strong>Target Country:</strong> ${targetCountry}</p>
      `;

      // Send email via Resend
      const { data, error } = await resend.emails.send({
        from: 'iExplain Education <onboarding@resend.dev>', // Use verified domain in production
        to: ['iexplaineducation.online@gmail.com'], // Send to the user's email
        subject: `New Lead: ${name} - ${category}`,
        html: htmlContent,
      });

      if (error) {
        console.error("Resend error:", error);
        return res.status(500).json({ error: "Failed to send email" });
      }

      res.status(200).json({ success: true, data });
    } catch (error) {
      console.error("Error processing contact form:", error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  });

  // Media Asset Route
  app.get("/assets/:filename", async (req, res) => {
    try {
      const filename = req.params.filename;
      // Query Firestore for the media document with this filename
      // Note: We need to query by 'url' or 'name'. 
      // Since we are constructing the URL as /assets/filename, we can query by that.
      // Or better, query by the 'name' field if we ensure it matches the filename in URL.

      // However, Firestore query requires importing 'query', 'where', 'getDocs', 'collection'
      // We need to import these at the top level.
      // But wait, server.ts already imports getFirestore, doc, getDoc.
      // We need to add collection, query, where, getDocs to imports.

      // Let's use a simple scan if we can't easily add imports, OR update imports.
      // Updating imports is better.

      // For now, let's assume we can query.
      // Actually, to avoid complex queries without proper indexes, 
      // let's try to find the document.

      // Since we don't have the ID, we must query.
      const mediaRef = collection(db, "media");
      // Query by 'name' field which stores the unique filename
      const q = query(mediaRef, where("name", "==", filename));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        // Fallback: try querying by 'fileURL' field for backward compatibility
        const q2 = query(mediaRef, where("fileURL", "==", `/assets/${filename}`));
        const querySnapshot2 = await getDocs(q2);

        if (querySnapshot2.empty) {
          console.log(`File not found: ${filename}`);
          return res.status(404).send("File not found");
        }

        const docData = querySnapshot2.docs[0].data();
        return serveBase64(res, docData.data);
      }

      const docData = querySnapshot.docs[0].data();
      serveBase64(res, docData.data);

    } catch (error) {
      console.error("Error serving asset:", error);
      res.status(500).send("Internal Server Error");
    }
  });

  function serveBase64(res: any, base64Data: string) {
    if (!base64Data || !base64Data.includes(';base64,')) {
      return res.status(500).send("Invalid file data");
    }

    try {
      // More robust parsing using split instead of regex
      const [header, base64] = base64Data.split(';base64,');
      const type = header.split(':')[1];
      const buffer = Buffer.from(base64, 'base64');

      res.setHeader('Content-Type', type);
      res.setHeader('Cache-Control', 'public, max-age=2592000, immutable'); // Cache for 30 days
      res.send(buffer);
    } catch (error) {
      console.error("Error decoding base64:", error);
      res.status(500).send("Error processing image");
    }
  }

  // Sitemap Route
  app.get("/sitemap.xml", async (req, res) => {
    try {
      const docRef = doc(db, "settings", "sitemap");
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const data = docSnap.data();
        res.header("Content-Type", "application/xml");
        res.setHeader("Cache-Control", "public, max-age=43200");
        res.send(data.content);
      } else {
        // Default sitemap if none exists
        const staticUrls = [
          "/",
          "/about",
          "/services",
          "/blog",
          "/contact",
          "/privacy-policy",
          "/terms-conditions",
        ];
        const currentIso = new Date().toISOString();
        const defaultSitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  ${staticUrls.map((path) => `  <url>
    <loc>https://www.iexplaineducation.in${path}</loc>
    <lastmod>${currentIso}</lastmod>
    <changefreq>${path === "/" ? "daily" : "weekly"}</changefreq>
    <priority>${path === "/" ? "1.0" : "0.8"}</priority>
  </url>`).join('\n')}
</urlset>`;
        res.header("Content-Type", "application/xml");
        res.setHeader("Cache-Control", "public, max-age=43200");
        res.send(defaultSitemap);
      }
    } catch (error) {
      console.error("Error fetching sitemap:", error);
      res.status(500).send("Error generating sitemap");
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    // ── Dev: true SSR via Vite ssrLoadModule ──────────────────────────────
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "custom",
    });
    app.use(vite.middlewares);

    app.use(async (req, res, next) => {
      const requestUrl = req.originalUrl || req.url;
      try {
        const templatePath = path.resolve(__dirname, "index.html");
        const rawTemplate = await fs.readFile(templatePath, "utf-8");
        const template = await vite.transformIndexHtml(requestUrl, rawTemplate);

        const { render } = await vite.ssrLoadModule("/entry-server.tsx");
        const initialData = await resolveInitialDataForRequest(req.path);
        const appHtml = render(requestUrl, initialData);

        let html = injectAppHtml(template, appHtml, initialData);
        const seo = await resolveSeoForRequest(req.path);
        html = injectSeoIntoHtml(html, seo);

        res.status(200).set({ "Content-Type": "text/html" }).end(html);
      } catch (error) {
        vite.ssrFixStacktrace(error as Error);
        console.error(error);
        next(error);
      }
    });
  } else {
    // ── Prod: SSR via the built server bundle ─────────────────────────────
    app.use(express.static("dist", {
      index: false,
      etag: true,
      maxAge: "1y",
      setHeaders: (res, filePath) => {
        if (filePath.endsWith(".html")) {
          res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
        } else {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        }
      }
    }));

    const template = await fs.readFile(path.resolve(__dirname, "dist/index.html"), "utf-8");
    const serverEntryUrl = pathToFileURL(path.resolve(__dirname, "dist-server/entry-server.js")).href;
    const { render } = await import(serverEntryUrl);

    app.get("*", async (req, res) => {
      const requestUrl = req.originalUrl || req.url;
      try {
        const initialData = await resolveInitialDataForRequest(req.path);
        const appHtml = render(requestUrl, initialData);
        let html = injectAppHtml(template, appHtml, initialData);
        const seo = await resolveSeoForRequest(req.path);
        html = injectSeoIntoHtml(html, seo);
        res.status(200).set({ "Content-Type": "text/html" }).send(html);
      } catch (error) {
        console.error("SSR render failed:", error);
        res.status(500).send("Internal Server Error");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
