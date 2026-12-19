import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, "posters.sqlite");

const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA journal_mode=WAL;");
db.exec(`
  CREATE TABLE IF NOT EXISTS asset_reviews (
    asset_id TEXT PRIMARY KEY,
    status TEXT NOT NULL DEFAULT '已核验AI标识',
    note TEXT DEFAULT '',
    updated_at TEXT NOT NULL
  );
`);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".txt": "text/plain; charset=utf-8",
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1");
  if (url.pathname === "/api/reviews" && req.method === "GET") {
    const rows = db.prepare("SELECT * FROM asset_reviews ORDER BY updated_at DESC").all();
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({ db: "data/posters.sqlite", reviews: rows }));
  }
  if (url.pathname === "/api/reviews" && req.method === "POST") {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      try {
        const { asset_id, status = "已核验AI标识", note = "" } = JSON.parse(body || "{}");
        const now = new Date().toISOString();
        db.prepare(
          "INSERT OR REPLACE INTO asset_reviews(asset_id, status, note, updated_at) VALUES(?,?,?,?)"
        ).run(String(asset_id || "poster-01"), String(status), String(note), now);
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: true, updated_at: now }));
      } catch {
        res.writeHead(400);
        res.end("Bad Request");
      }
    });
    return;
  }
  const rel = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
  const full = path.resolve(ROOT, "." + rel);
  if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404);
    return res.end("Not Found");
  }
  const ext = path.extname(full).toLowerCase();
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
  fs.createReadStream(full).pipe(res);
});

const PORT = Number(process.env.PORT || 3120);
server.listen(PORT, "127.0.0.1", () => {
  console.log(`[SAIG-20] SQLite WAL ready: ${DB_PATH}`);
  console.log(`[SAIG-20] Poster & XHS Asset Server listening at http://127.0.0.1:${PORT}`);
});
