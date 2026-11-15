import type { Pkg, Snapshot } from "./types";

export type Filter = "all" | "outdated" | "formula" | "cask" | "leaf" | "old";
export type SortKey = "status" | "kind" | "id" | "soft" | "desc" | "ver";

export interface ViewState {
  filter: Filter;
  q: string;
  sort: SortKey;
  dir: 1 | -1;
  open: Set<string>;
}

export const FILTERS: [Filter, string][] = [
  ["all", "すべて"],
  ["outdated", "更新あり"],
  ["formula", "formula"],
  ["cask", "cask"],
  ["leaf", "直接導入のみ"],
  ["old", "非推奨/無効"],
];

export const COLS: [SortKey, string][] = [
  ["status", "状態"],
  ["kind", "種別"],
  ["id", "パッケージ"],
  ["soft", "割り当てソフト名"],
  ["desc", "内容"],
  ["ver", "バージョン"],
];

const ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
export const esc = (s: unknown): string =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ENTITIES[c] ?? c);

export const rowKey = (p: Pkg) => `${p.kind}:${p.id}`;

/** 「割り当てソフト名」: cask はアプリ名、formula はコマンド名 */
export const softNames = (p: Pkg): string[] =>
  p.kind === "cask"
    ? [p.display, ...p.apps.filter((a) => a !== p.display)]
    : p.commands;

const haystack = (p: Pkg) =>
  [p.id, p.display, ...p.aliases, p.desc, ...softNames(p), ...p.commands, ...p.apps]
    .join(" ")
    .toLowerCase();

export function visible(snap: Snapshot, st: ViewState): Pkg[] {
  const rows = snap.items.filter((p) => {
    switch (st.filter) {
      case "outdated": if (!p.outdated) return false; break;
      case "formula": if (p.kind !== "formula") return false; break;
      case "cask": if (p.kind !== "cask") return false; break;
      case "leaf": if (!p.leaf) return false; break;
      case "old": if (!(p.deprecated || p.disabled)) return false; break;
      default: break;
    }
    return !st.q || haystack(p).includes(st.q);
  });
  const key = (p: Pkg): string => {
    switch (st.sort) {
      case "status": return `${p.outdated ? 0 : 1}${p.deprecated ? "a" : "b"}`;
      case "kind": return p.kind;
      case "id": return p.id.toLowerCase();
      case "soft": return (softNames(p)[0] ?? "").toLowerCase();
      case "desc": return p.desc.toLowerCase();
      case "ver": return p.installed;
    }
  };
  return rows.sort((a, b) => {
    const x = key(a);
    const y = key(b);
    return (x < y ? -1 : x > y ? 1 : a.id.localeCompare(b.id)) * st.dir;
  });
}

const card = (n: number, label: string, cls = "") =>
  `<div class="card ${cls}"><b>${n}</b><span>${label}</span></div>`;

export function cardsHtml(snap: Snapshot): string {
  const it = snap.items;
  return (
    card(it.length, "導入済み合計") +
    card(it.filter((p) => p.kind === "formula").length, "formula") +
    card(it.filter((p) => p.kind === "cask").length, "cask") +
    card(it.filter((p) => p.outdated).length, "更新あり", "warn") +
    card(it.filter((p) => p.deprecated || p.disabled).length, "非推奨/無効")
  );
}

export const chipsHtml = (st: ViewState) =>
  FILTERS.map(
    ([k, l]) => `<button class="chip ${st.filter === k ? "on" : ""}" data-f="${k}">${l}</button>`,
  ).join(" ");

export const theadHtml = (st: ViewState) =>
  COLS.map(
    ([k, l]) =>
      `<th data-s="${k}">${l}${st.sort === k ? (st.dir > 0 ? " ▲" : " ▼") : ""}</th>`,
  ).join("");

function detailHtml(p: Pkg): string {
  const cmd = p.kind === "cask" ? `brew upgrade --cask ${p.id}` : `brew upgrade ${p.id}`;
  const install =
    p.kind === "cask"
      ? "直接導入"
      : [p.leaf ? "直接導入" : "", p.asDep ? "他パッケージの依存として導入" : ""]
          .filter(Boolean)
          .join(" / ");
  const home = p.homepage
    ? `<a href="${esc(p.homepage)}" data-url="${esc(p.homepage)}">${esc(p.homepage)}</a>`
    : "—";
  const auto =
    p.kind === "cask"
      ? p.autoUpdates
        ? "アプリ自身が自動更新 (brew outdated では --greedy が必要)"
        : "なし"
      : "—";
  const kv: [string, string, boolean][] = [
    ["種別", p.kind === "cask" ? "cask (アプリ)" : "formula (CLI/ライブラリ)", false],
    ["表示名", p.display, false],
    ["別名", p.aliases.join(", ") || "—", false],
    ["tap", p.tap, false],
    ["ホームページ", home, true],
    ["導入方法", install, false],
    ["依存", p.deps.join(", ") || "—", false],
    ["アプリ", p.apps.join(", ") || "—", false],
    ["コマンド", p.commands.join(", ") || "—", false],
    ["自己更新", auto, false],
  ];
  const grid = kv
    .map(([k, v, raw]) => `<div>${k}</div><div>${raw ? v : esc(v)}</div>`)
    .join("");
  const upgrade = p.outdated
    ? `<p>更新コマンド: <code class="mono">${esc(cmd)}</code><button class="copy" data-copy="${esc(cmd)}">コピー</button></p>`
    : "";
  return `<tr class="detail"><td colspan="6"><div class="kv">${grid}</div>${upgrade}</td></tr>`;
}

export function rowsHtml(snap: Snapshot, st: ViewState): string {
  const rows = visible(snap, st);
  if (rows.length === 0) return '<tr><td colspan="6" class="sub">該当なし</td></tr>';
  return rows
    .map((p) => {
      const tags =
        (p.outdated ? '<span class="tag warn">更新あり</span>' : '<span class="tag ok">最新</span>') +
        (p.pinned ? '<span class="tag">pin</span>' : "") +
        (p.deprecated ? '<span class="tag warn">非推奨</span>' : "") +
        (p.disabled ? '<span class="tag warn">無効</span>' : "");
      const soft =
        softNames(p)
          .map((x) => `<span class="tag mono">${esc(x)}</span>`)
          .join("") || '<span class="sub">—</span>';
      const ver = p.outdated
        ? `${esc(p.installed)} <span class="arrow">→</span> <b>${esc(p.latest)}</b>`
        : esc(p.installed || p.latest);
      const key = rowKey(p);
      const main =
        `<tr class="row" data-id="${esc(key)}"><td>${tags}</td><td>${p.kind}</td>` +
        `<td class="pkg">${esc(p.id)}</td><td>${soft}</td>` +
        `<td>${esc(p.desc) || '<span class="sub">説明なし</span>'}</td>` +
        `<td class="ver mono">${ver}</td></tr>`;
      return st.open.has(key) ? main + detailHtml(p) : main;
    })
    .join("");
}
