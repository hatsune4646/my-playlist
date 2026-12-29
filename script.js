const grid = document.querySelector("#playlistGrid");
const count = document.querySelector("#playlistCount");
const emptyState = document.querySelector("#emptyState");
const searchInput = document.querySelector("#searchInput");
const modal = document.querySelector("#playlistModal");
const form = document.querySelector("#playlistForm");

let playlists = loadPlaylists();

function loadPlaylists() {
  try {
    const parsed = JSON.parse(localStorage.getItem("shared-playlists") || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) =>
      item &&
      typeof item.title === "string" &&
      typeof item.author === "string" &&
      typeof item.url === "string"
    );
  } catch {
    return [];
  }
}

function getSpotifyEmbedUrl(url) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("spotify.com")) {
      const match = parsed.pathname.match(/\/(playlist|album|track)\/([a-zA-Z0-9]+)/);
      if (match) {
        return `https://open.spotify.com/embed/${match[1]}/${match[2]}?utm_source=generator&theme=0`;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function createCard(item) {
  const card = document.createElement("article");
  card.className = "playlist-card";

  const embedUrl = getSpotifyEmbedUrl(item.url);
  const cover = document.createElement("div");
  cover.className = "playlist-cover chill";
  cover.innerHTML = `
    <div class="cover-decor" aria-hidden="true"></div>
    <strong class="cover-label">${escapeHtml(item.title)}</strong>
  `;

  const info = document.createElement("div");
  info.className = "playlist-info";

  const meta = document.createElement("div");
  meta.className = "playlist-meta";
  meta.innerHTML = `
    <span class="author-tag">投稿：${escapeHtml(item.author)}</span>
    <button class="open-link" type="button">開く ↗</button>
  `;
  meta.querySelector(".open-link").addEventListener("click", () => {
    window.open(item.url, "_blank", "noopener,noreferrer");
  });

  const title = document.createElement("h3");
  title.className = "playlist-title";
  title.textContent = item.title;

  info.append(meta, title);

  if (embedUrl) {
    const iframe = document.createElement("iframe");
    iframe.className = "player";
    iframe.src = embedUrl;
    iframe.title = `${item.title} のプレイヤー`;
    iframe.allow = "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
    iframe.loading = "lazy";
    iframe.style.width = "100%";
    info.append(iframe);
  }

  card.append(cover, info);
  return card;
}

function escapeHtml(value) {
  const element = document.createElement("span");
  element.textContent = value;
  return element.innerHTML;
}

function render() {
  const query = searchInput.value.trim().toLowerCase();
  const filtered = playlists.filter((item) => {
    return (
      item.title.toLowerCase().includes(query) ||
      item.author.toLowerCase().includes(query)
    );
  });

  grid.replaceChildren(...filtered.map(createCard));
  count.textContent = `${filtered.length} PLAYLIST${filtered.length === 1 ? "" : "S"}`;
  emptyState.hidden = filtered.length !== 0;
}

searchInput.addEventListener("input", render);

document.querySelector("#openModal").addEventListener("click", () => {
  modal.showModal();
});

document.querySelector("#closeModal").addEventListener("click", () => {
  modal.close();
});

modal.addEventListener("click", (event) => {
  if (event.target === modal) modal.close();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const formData = new FormData(form);
  const item = {
    id: `playlist-${Date.now()}`,
    title: formData.get("title").trim(),
    author: formData.get("author").trim(),
    url: formData.get("url").trim(),
  };

  if (!item.title || !item.author || !item.url) return;

  let saved = [];
  try {
    const parsed = JSON.parse(localStorage.getItem("shared-playlists") || "[]");
    if (Array.isArray(parsed)) saved = parsed;
  } catch {
    saved = [];
  }

  saved.unshift(item);
  try {
    localStorage.setItem("shared-playlists", JSON.stringify(saved));
  } catch {
    alert("プレイリストを保存できませんでした。ブラウザの保存設定を確認してください。");
    return;
  }

  playlists = saved.filter((playlist) =>
    playlist &&
    typeof playlist.title === "string" &&
    typeof playlist.author === "string" &&
    typeof playlist.url === "string"
  );
  form.reset();
  modal.close();
  searchInput.value = "";
  render();
  document.querySelector("#latest").scrollIntoView({ behavior: "smooth" });
});

render();
