import { invoke } from "@tauri-apps/api/core";
import { buildSnapshot, formulaEntries } from "./parse";
import type { BrewRaw, RawInfo, RawOutdated, Snapshot } from "./types";

/** brew から最新状態を取得する (Rust 側コマンドを呼ぶ) */
export async function collect(greedy: boolean): Promise<Snapshot> {
  const raw = await invoke<BrewRaw>("brew_raw", { greedy });
  const info = JSON.parse(raw.info) as RawInfo;
  const outdated = JSON.parse(raw.outdated) as RawOutdated;
  const commands = await invoke<Record<string, string[]>>("list_commands", {
    cellar: raw.cellar,
    entries: formulaEntries(info),
  });
  return buildSnapshot(info, outdated, commands, greedy);
}

export const brewUpdate = () => invoke<string>("brew_update");

/** 前回保存したスナップショット(無ければ null) */
export async function loadSnapshot(): Promise<Snapshot | null> {
  const s = await invoke<string | null>("load_snapshot");
  if (!s) return null;
  try {
    return JSON.parse(s) as Snapshot;
  } catch {
    return null;
  }
}

export const saveSnapshot = (snap: Snapshot) =>
  invoke<void>("save_snapshot", { data: JSON.stringify(snap) });
