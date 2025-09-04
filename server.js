// server.js
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static("public"));

// Health
app.get("/api/health", (req, res) => {
  res.json({ ok: true, provider: "itunes" });
});

// Search (iTunes)
app.get("/api/search", async (req, res) => {
  try {
    const q = (req.query.q || "").trim();
    if (!q) return res.json({ tracks: [] });

    const u = new URL("https://itunes.apple.com/search");
    u.searchParams.set("term", q);
    u.searchParams.set("media", "music");
    u.searchParams.set("entity", "song");
    u.searchParams.set("limit", "25");

    const r = await fetch(u);
    if (!r.ok) throw new Error("itunes search failed");
    const data = await r.json();

    const tracks = (data.results || []).map((t) => {
      const art100 = t.artworkUrl100 || "";
      const art300 = art100.replace("100x100bb.jpg", "300x300bb.jpg");
      return {
        id: String(t.trackId || t.collectionId || `${t.artistName}-${t.trackName}`),
        title: t.trackName || t.collectionName || "Unknown",
        artist: t.artistName || "Unknown",
        albumArt: art300 || art100 || "",
        previewUrl: t.previewUrl || ""
      };
    });

    res.json({ tracks });
  } catch (e) {
    res.status(500).json({ error: "search_failed", details: e.message });
  }
});

// Home (genres + curated popular)
app.get("/api/home", async (req, res) => {
  try {
    
// Note: iTunes API does not provide genre list, so using a fixed set
    async function fetchSeed(q) {
      const u = new URL("https://itunes.apple.com/search");
      u.searchParams.set("term", q);
      u.searchParams.set("media", "music");
      u.searchParams.set("entity", "song");
      u.searchParams.set("limit", "3");
      const r = await fetch(u);
      if (!r.ok) return [];
      const j = await r.json().catch(() => ({ results: [] }));
      return (j.results || []).map((t) => {
        const art100 = t.artworkUrl100 || "";
        const art300 = art100.replace("100x100bb.jpg", "300x300bb.jpg");
        return {
          title: t.trackName || t.collectionName || "Unknown",
          artist: t.artistName || "Unknown",
          cover: art300 || art100 || "",
          previewUrl: t.previewUrl || "",
          query: `${t.trackName || ""} ${t.artistName || ""}`.trim(),
          tag: q
        };
      });
    }

    const batches = await Promise.all(seeds.map((s) => fetchSeed(s.q)));
    const flat = batches.flat();

    const seen = new Set();
    const popular = [];
    for (const item of flat) {
      const key = `${item.title}::${item.artist}`;
      if (!seen.has(key)) {
        seen.add(key);
        popular.push(item);
      }
      if (popular.length >= 24) break;
    }

    res.json({popular
    });
  } catch (e) {
    res.status(500).json({ error: "home_failed", details: e.message });
  }
});

const PORT = process.env.PORT || 2000;
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});

