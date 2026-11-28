import http from "node:http";
import { ROUTES } from "./src/router.js";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const routePaths = new Set(ROUTES.map((route) => route.path));
const root = path.dirname(fileURLToPath(import.meta.url));
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".pdf": "application/pdf",
  ".md": "text/plain; charset=utf-8",
  ".png": "image/png",
};
http
  .createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(
        new URL(req.url, "http://localhost").pathname,
      );
      const relative = routePaths.has(pathname.replace(/\/+$/, "") || "/")
        ? "index.html"
        : pathname.slice(1);
      if (
        relative.split("/").some((p) => p.startsWith(".")) ||
        relative.startsWith("node_modules/")
      ) {
        res.writeHead(404).end();
        return;
      }
      const target = path.resolve(root, relative);
      if (
        !target.startsWith(root + path.sep) ||
        !(await stat(target)).isFile()
      ) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, {
        "Content-Type":
          mime[path.extname(target)] || "application/octet-stream",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(await readFile(target));
    } catch {
      res.writeHead(404).end("Ressource introuvable");
    }
  })
  .listen(Number(process.env.PORT || 3000), "0.0.0.0", () =>
    console.log(`Radier Géotech : port ${process.env.PORT || 3000}`),
  );
