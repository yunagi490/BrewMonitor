import { openUrl } from "@tauri-apps/plugin-opener";
import { brewUpdate, collect, loadSnapshot, saveSnapshot } from "./collect";
import type { Snapshot } from "./types";
import {
  cardsHtml,
  chipsHtml,
  rowsHtml,
  theadHtml,
  type Filter,
  type SortKey,
  type ViewState,
} from "./view";
import "./styles.css";

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} が見つかりません`);
  return el as T;
};

const st: ViewState = { filter: "all", q: "", sort: "status", dir: 1, open: new Set() };
let snap: Snapshot | null = null;
/** 表示中のデータがキャッシュ(=今回の取得に失敗した/まだ取得中)か */
let fromCache = false;

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

function render(): void {
  if (!snap) {
    $("cards").innerHTML = "";
    $("tbody").innerHTML = "";
    $("gen").textContent = "";
    return;
  }
  $("gen").textContent = `取得日時: ${snap.generated}${snap.greedy ? " (--greedy)" : ""}`;
  $("cards").innerHTML = cardsHtml(snap);
  $("chips").innerHTML = chipsHtml(st);
  $("thead").innerHTML = theadHtml(st);
  $("tbody").innerHTML = rowsHtml(snap, st);
  const banner = $("banner");
  banner.hidden = !fromCache;
  if (fromCache) banner.textContent = `前回保存したデータを表示中です (${snap.generated} 時点)`;
}

async function refresh(): Promise<void> {
  $("msg").textContent = "brew から取得中…";
  try {
    const fresh = await collect($<HTMLInputElement>("greedy").checked);
    snap = fresh;
    fromCache = false;
    $("msg").textContent = "";
    await saveSnapshot(fresh).catch(() => undefined); // 保存失敗は表示に影響させない
  } catch (e) {
    $("msg").textContent = `取得に失敗しました: ${errText(e)}`;
  }
  render();
}

async function updateAndRefresh(): Promise<void> {
  const btn = $<HTMLButtonElement>("btnUpdate");
  btn.disabled = true;
  $("msg").textContent = "brew update 実行中…";
  try {
    await brewUpdate();
  } catch (e) {
    // オフライン等で失敗しても、手元にある情報で再取得は続ける
    $("msg").textContent = `brew update に失敗しました (オフラインの可能性): ${errText(e)}`;
  }
  btn.disabled = false;
  await refresh();
}

document.addEventListener("click", (ev) => {
  const t = ev.target as HTMLElement;
  const link = t.closest<HTMLElement>("a[data-url]");
  if (link) {
    ev.preventDefault();
    const url = link.dataset.url ?? "";
    if (/^https?:\/\//i.test(url)) void openUrl(url);
    return;
  }
  if (t.dataset.f) {
    st.filter = t.dataset.f as Filter;
    render();
  } else if (t.dataset.s) {
    const key = t.dataset.s as SortKey;
    st.dir = st.sort === key ? (st.dir === 1 ? -1 : 1) : 1;
    st.sort = key;
    render();
  } else if (t.dataset.copy) {
    void navigator.clipboard.writeText(t.dataset.copy);
    t.textContent = "コピー済み";
  } else {
    const tr = t.closest<HTMLElement>("tr.row");
    const key = tr?.dataset.id;
    if (key) {
      if (st.open.has(key)) st.open.delete(key);
      else st.open.add(key);
      render();
    }
  }
});

$<HTMLInputElement>("q").addEventListener("input", (e) => {
  st.q = (e.target as HTMLInputElement).value.trim().toLowerCase();
  render();
});
$("btnReload").addEventListener("click", () => void refresh());
$("btnUpdate").addEventListener("click", () => void updateAndRefresh());
$("greedy").addEventListener("change", () => void refresh());

// 起動: 保存済みデータを即表示 → brew から再取得
void (async () => {
  const cached = await loadSnapshot().catch(() => null);
  if (cached) {
    snap = cached;
    fromCache = true;
    render();
  }
  await refresh();
})();
