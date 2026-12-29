import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://upmmjgmvcczomorlohcb.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_mGefKlRpxZc79_9m1gF0ew_00K591EE";
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const grid = document.querySelector("#playlistGrid");
const count = document.querySelector("#playlistCount");
const emptyState = document.querySelector("#emptyState");
const searchInput = document.querySelector("#searchInput");
const modal = document.querySelector("#playlistModal");
const form = document.querySelector("#playlistForm");

let playlists = [];
let realtimeChannel;

async function loadPlaylists() {
  const { data, error } = await supabase
    .from("playlists")
    .select("id,title,author,url,created_at")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("プレイリストの取得に失敗しました:", error);
    alert("プレイリストを読み込めませんでした。しばらくしてから再読み込みしてください。");
    return;
  }

  playlists = data || [];
  realtimeChannel = supabase
    .channel("shared-playlists")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "playlists" },
      (payload) => {
        if (!payload.new) return;
        if (playlists.some((item) => item.id === payload.new.id)) return;
        playlists = [payload.new, ...playlists];
        render();
      }
    )
    .on(
      "postgres_changes",
      { event: "DELETE", schema: "public", table: "playlists" },
      (payload) => {
        if (!payload.old) return;
        playlists = playlists.filter((item) => item.id !== payload.old.id);
        render();
      }
    )
    .subscribe();

  loadPlaylists();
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

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const formData = new FormData(form);
  const item = {
    id: `playlist-${Date.now()}`,
    title: formData.get("title").trim(),
    author: formData.get("author").trim(),
    url: formData.get("url").trim(),
  };

  if (!item.title || !item.author || !item.url) return;

  const { data, error } = await supabase
    .from("playlists")
    .insert({ title: item.title, author: item.author, url: item.url })
    .select()
    .single();

  if (error) {
    console.error("プレイリストの保存に失敗しました:", error);
    alert("プレイリストを保存できませんでした。");
    return;
  }

  if (data) playlists = [data, ...playlists];
  form.reset();
  modal.close();
  searchInput.value = "";
  render();
  document.querySelector("#latest").scrollIntoView({ behavior: "smooth" });
});

render();
