export type Kind = "formula" | "cask";

/** 画面に出す1パッケージ分の情報 */
export interface Pkg {
  kind: Kind;
  id: string;
  /** cask は表示名(Visual Studio Code)、formula はパッケージ名 */
  display: string;
  aliases: string[];
  desc: string;
  homepage: string;
  tap: string;
  installed: string;
  latest: string;
  outdated: boolean;
  pinned: boolean;
  deprecated: boolean;
  disabled: boolean;
  /** 直接導入したか(依存としてのみ入ったものは false) */
  leaf: boolean;
  asDep: boolean;
  deps: string[];
  /** formula: 使えるコマンド名 / cask: binary artifact 名 */
  commands: string[];
  /** cask の .app 名 */
  apps: string[];
  autoUpdates: boolean;
}

/** オフライン表示用に保存するスナップショット */
export interface Snapshot {
  generated: string;
  greedy: boolean;
  items: Pkg[];
}

// ---- brew の JSON (必要な項目だけ) ----

export interface RawFormula {
  name: string;
  aliases?: string[];
  desc?: string | null;
  homepage?: string | null;
  tap?: string;
  versions?: { stable?: string | null };
  installed?: {
    version: string;
    installed_on_request?: boolean;
    installed_as_dependency?: boolean;
  }[];
  dependencies?: string[];
  pinned?: boolean;
  deprecated?: boolean;
  disabled?: boolean;
}

export interface RawCask {
  token: string;
  name?: string[];
  desc?: string | null;
  homepage?: string | null;
  tap?: string;
  version?: string | null;
  installed?: string | null;
  auto_updates?: boolean | null;
  deprecated?: boolean;
  disabled?: boolean;
  artifacts?: unknown[];
}

export interface RawInfo {
  formulae?: RawFormula[];
  casks?: RawCask[];
}

export interface RawOutdated {
  formulae?: { name: string; current_version: string; pinned?: boolean }[];
  casks?: { name: string; current_version: string }[];
}

/** Rust 側 `brew_raw` の戻り値 */
export interface BrewRaw {
  info: string;
  outdated: string;
  cellar: string;
}
