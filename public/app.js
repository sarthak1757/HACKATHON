
const $ = (sel) => document.querySelector(sel);

const resultsEl = $("#results");
const statusEl = $("#status");
const formEl = $("#search-form");
const queryEl = $("#query");

const playerBar = $("#playerBar");
const audioEl = $("#audio");
const playerArt = $("#playerArt");
const playerTitle = $("#playerTitle");
const playerArtist = $("#playerArtist");

const lyricsModal = $("#lyricsModal");
const closeLyricsBtn = $("#closeLyrics");
const copyLyricsBtn = $("#copyLyrics");
const lyricsTitle = $("#lyricsTitle");
const lyricsArtist = $("#lyricsArtist");
const lyricsText = $("#lyricsText");

// Home elements
const genreChipsEl = document.querySelector("#genreChips");
const popularGridEl = document.querySelector("#popularGrid");

// Recent searches under the top search
const recentEl = document.querySelector("#recent");
const LS_KEY = "mlf_recent_v1";

// Status helpers
function setStatus(text, type = "") {
  statusEl.className = `status${type ? " " + type : ""}`;
  statusEl.innerHTML = text || "";
}
function showSpinnerInStatus(text = "Loading") {
  setStatus(`${text} <span class="spinner" aria-hidden="true"></span>`);
}

// Recent helpers
function getRecents() {
  try { return JSON.parse(localStorage.getItem(LS_KEY) || "[]"); }
  catch { return []; }
}
function rememberRecent(q) {
  const list = getRecents().filter((x) => x.toLowerCase() !== q.toLowerCase());
  list.unshift(q);
  const trimmed = list.slice(0, 8);
  localStorage.setItem(LS_KEY, JSON.stringify(trimmed));
}
function renderRecent() {
  if (!recentEl) return;
  const list = getRecents();
  recentEl.innerHTML = "";
  list.forEach((q) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.textContent = q;
    chip.addEventListener("click", () => {
      queryEl.value = q;
      formEl.dispatchEvent(new Event("submit"));
      window.scrollTo({ top: document.querySelector("#results").offsetTop - 20, behavior: "smooth" });
    });
    recentEl.appendChild(chip);
  });
}
renderRecent();

// SEARCH (single top bar)
formEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  const q = queryEl.value.trim();
  if (!q) return;

  rememberRecent(q);
  renderRecent();

  const submitBtn = formEl.querySelector('button[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;

  showSpinnerInStatus("Searching");
  resultsEl.innerHTML = "";

  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
    if (!res.ok) throw new Error("Search failed");
    const data = await res.json();
    renderResults(data.tracks || []);
    setStatus(data.tracks?.length ? "" : "No results found.");
    // Bring results into view
    const resultsTop = document.querySelector("#results")?.offsetTop ?? 0;
    window.scrollTo({ top: resultsTop - 20, behavior: "smooth" });
  } catch (err) {
    console.error(err);
    setStatus("Something went wrong. Try again.", "error");
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
});

// RENDER RESULTS to display track on ui
function renderResults(tracks) {
  resultsEl.innerHTML = "";
  tracks.forEach((t) => {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <img src="${t.albumArt || ""}" alt="${escapeHtml(t.title)}" onerror="this.src='';" />
      <div style="flex:1">
        <div class="title">${escapeHtml(t.title)}</div>
        <div class="artist">${escapeHtml(t.artist)}</div>
        <div class="actions">
          <button ${t.previewUrl ? "" : "disabled"} data-action="play">Play</button>
          <button class="secondary" data-action="lyrics">Lyrics</button>
        </div>
      </div>
    `;
    card.querySelector('[data-action="play"]').addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      playTrack(t);
    });
    card.querySelector('[data-action="lyrics"]').addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      openLyrics(t);
    });
    resultsEl.appendChild(card);
  });
}

// PLAYER
function playTrack(t) {
  playerBar.hidden = false;
  playerArt.src = t.albumArt || "";
  playerArt.onerror = () => (playerArt.src = "");
  playerTitle.textContent = t.title || "";
  playerArtist.textContent = t.artist || "";

  if (t.previewUrl) {
    audioEl.src = t.previewUrl;
    audioEl.play().catch(() => {});
  } else {
    audioEl.removeAttribute("src");
  }
  // removed auto-scroll to bottom
}

// LYRICS MODAL
async function openLyrics(t) {
  if (!t || (!t.title && !t.artist)) return;

  lyricsTitle.textContent = t.title || "";
  lyricsArtist.textContent = t.artist || "";
  lyricsText.textContent = "";
  lyricsText.innerHTML = 'Loading lyrics <span class="spinner" aria-hidden="true"></span>';
  if (copyLyricsBtn) copyLyricsBtn.disabled = true;
  showLyricsModal(true);

  try {
    const url = `https://api.lyrics.ovh/v1/${encodeURIComponent(t.artist)}/${encodeURIComponent(t.title)}`;
    const res = await fetch(url);
    if (!res.ok) {
      lyricsText.textContent = "No lyrics found.";
      return;
    }
    const data = await res.json();
    lyricsText.textContent = data.lyrics || "No lyrics found.";
  } catch (e) {
    lyricsText.textContent = "Failed to fetch lyrics.";
  } finally {
    if (copyLyricsBtn) copyLyricsBtn.disabled = false;
  }
}

function showLyricsModal(open) {
  lyricsModal.hidden = !open;
}

if (closeLyricsBtn) {
  closeLyricsBtn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    showLyricsModal(false);
  });
}

if (copyLyricsBtn) {
  copyLyricsBtn.addEventListener("click", async (e) => {
    e.preventDefault();
    const text = lyricsText.textContent || "";
    if (!text || text.startsWith("Loading")) return;
    try {
      await navigator.clipboard.writeText(text);
      copyLyricsBtn.textContent = "Copied!";
      setTimeout(() => (copyLyricsBtn.textContent = "Copy"), 1200);
    } catch {
      copyLyricsBtn.textContent = "Copy failed";
      setTimeout(() => (copyLyricsBtn.textContent = "Copy"), 1200);
    }
  });
}

// Click outside to close
lyricsModal.addEventListener("click", (e) => {
  if (e.target === lyricsModal) showLyricsModal(false);
});

// ESC to close
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !lyricsModal.hidden) showLyricsModal(false);
});

// HOME: genres + popular
async function loadHome() {
  try {
    const r = await fetch("/api/home");
    if (!r.ok) throw new Error("home failed");
    const data = await r.json();

    if (genreChipsEl) {
      genreChipsEl.innerHTML = "";
      (data.genres || []).forEach((g) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "chip";
        btn.textContent = g;
        btn.addEventListener("click", () => {
          queryEl.value = g;
          formEl.dispatchEvent(new Event("submit"));
          window.scrollTo({ top: document.querySelector("#results").offsetTop - 20, behavior: "smooth" });
        });
        genreChipsEl.appendChild(btn);
      });
    }

    if (popularGridEl) {
      popularGridEl.innerHTML = "";
      (data.popular || []).forEach((p) => {
        const card = document.createElement("div");
        card.className = "card";
        card.innerHTML = `
          <img src="${p.cover || ""}" alt="${escapeHtml(p.title)}" onerror="this.src='';" />
          <div style="flex:1">
            <div class="title">${escapeHtml(p.title)}</div>
            <div class="artist">${escapeHtml(p.artist)}</div>
            <div class="actions">
              <button ${p.previewUrl ? "" : "disabled"} data-action="play">Play</button>
              <button class="secondary" data-action="open">Open</button>
            </div>
          </div>
        `;
        card.querySelector('[data-action="play"]').addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          playTrack({ title: p.title, artist: p.artist, albumArt: p.cover, previewUrl: p.previewUrl });
        });
        card.querySelector('[data-action="open"]').addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          const q = (p.query || `${p.title} ${p.artist}`).trim();
          queryEl.value = q;
          formEl.dispatchEvent(new Event("submit"));
          window.scrollTo({ top: document.querySelector("#results").offsetTop - 20, behavior: "smooth" });
        });
        popularGridEl.appendChild(card);
      });
    }
  } catch (e) {
    console.error("home error", e);
  }
}
loadHome();

// UTIL
function escapeHtml(s) {
  return (s || "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}