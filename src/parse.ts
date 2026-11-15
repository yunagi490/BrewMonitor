// brew の JSON → 画面用データ。Tauri に依存しない純粋関数だけを置く。
import type { Pkg, RawInfo, RawOutdated, Snapshot } from "./types";

const pad = (n: number) => String(n).padStart(2, "0");

export function timestamp(d = new Date()): string {
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  );
}

/** cask の artifacts から .app 名と binary 名を取り出す */
export function caskAppsAndBins(artifacts: unknown[] | undefined): {
  apps: string[];
  bins: string[];
} {
  const apps: string[] = [];
  const bins: string[] = [];
  const push = (bucket: string[], v: string, stripApp: boolean) => {
    let name = v.replace(/\/+$/, "").split("/").pop() ?? "";
    if (stripApp && name.endsWith(".app")) name = name.slice(0, -4);
    if (name && !bucket.includes(name)) bucket.push(name);
  };
  for (const art of artifacts ?? []) {
    if (typeof art !== "object" || art === null) continue;
    const rec = art as Record<string, unknown>;
    for (const [key, bucket] of [
      ["app", apps],
      ["binary", bins],
    ] as const) {
      const list = rec[key];
      if (!Array.isArray(list)) continue;
      for (const v of list) if (typeof v === "string") push(bucket, v, key === "app");
    }
  }
  return { apps, bins };
}

/** commands: formula 名 → 使えるコマンド名 (Rust 側で Cellar を走査して得る) */
export function buildSnapshot(
  info: RawInfo,
  outdated: RawOutdated,
  commands: Record<string, string[]>,
  greedy: boolean,
): Snapshot {
  const outF = new Map((outdated.formulae ?? []).map((o) => [o.name, o]));
  const outC = new Map((outdated.casks ?? []).map((o) => [o.name, o]));
  const items: Pkg[] = [];

  for (const f of info.formulae ?? []) {
    const inst = f.installed ?? [];
    const cur = inst[inst.length - 1];
    const o = outF.get(f.name);
    items.push({
      kind: "formula",
      id: f.name,
      display: f.name,
      aliases: f.aliases ?? [],
      desc: f.desc ?? "",
      homepage: f.homepage ?? "",
      tap: f.tap ?? "",
      installed: cur?.version ?? "",
      latest: o?.current_version ?? f.versions?.stable ?? "",
      outdated: o !== undefined,
      pinned: Boolean(f.pinned || o?.pinned),
      deprecated: Boolean(f.deprecated),
      disabled: Boolean(f.disabled),
      leaf: inst.some((i) => i.installed_on_request),
      asDep: inst.some((i) => i.installed_as_dependency),
      deps: f.dependencies ?? [],
      commands: commands[f.name] ?? [],
      apps: [],
      autoUpdates: false,
    });
  }

  for (const c of info.casks ?? []) {
    const o = outC.get(c.token);
    const { apps, bins } = caskAppsAndBins(c.artifacts);
    const names = c.name ?? [];
    items.push({
      kind: "cask",
      id: c.token,
      display: names[0] ?? c.token,
      aliases: names.slice(1),
      desc: c.desc ?? "",
      homepage: c.homepage ?? "",
      tap: c.tap ?? "",
      installed: c.installed ?? "",
      latest: o?.current_version ?? c.version ?? "",
      outdated: o !== undefined,
      pinned: false,
      deprecated: Boolean(c.deprecated),
      disabled: Boolean(c.disabled),
      leaf: true,
      asDep: false,
      deps: [],
      commands: bins,
      apps,
      autoUpdates: Boolean(c.auto_updates),
    });
  }

  items.sort(
    (a, b) =>
      Number(!a.outdated) - Number(!b.outdated) ||
      a.kind.localeCompare(b.kind) ||
      a.id.localeCompare(b.id),
  );
  return { generated: timestamp(), greedy, items };
}

/** コマンド名の問い合わせ用: インストール済み formula の (名前, バージョン) 一覧 */
export function formulaEntries(info: RawInfo): [string, string][] {
  const out: [string, string][] = [];
  for (const f of info.formulae ?? []) {
    const inst = f.installed ?? [];
    const cur = inst[inst.length - 1];
    if (cur) out.push([f.name, cur.version]);
  }
  return out;
}
