use std::collections::HashMap;
use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::process::Command;

use serde::Serialize;
use tauri::Manager;

const BREW_CANDIDATES: [&str; 3] = [
    "/opt/homebrew/bin/brew",              // Apple Silicon
    "/usr/local/bin/brew",                 // Intel
    "/home/linuxbrew/.linuxbrew/bin/brew", // Linux (開発用)
];

/// GUI アプリは PATH が最小限なので brew の場所を自前で探す
fn find_brew() -> Result<PathBuf, String> {
    BREW_CANDIDATES
        .iter()
        .map(PathBuf::from)
        .find(|p| p.exists())
        .ok_or_else(|| "brew が見つかりません。Homebrew がインストールされているか確認してください。".to_string())
}

/// brew を実行して stdout を返す。呼び出せるのはこのファイル内の固定サブコマンドだけ。
fn exec_brew(args: &[&str], auto_update: bool) -> Result<String, String> {
    let brew = find_brew()?;
    let path = format!(
        "/opt/homebrew/bin:/opt/homebrew/sbin:/usr/local/bin:/usr/local/sbin:/usr/bin:/bin:/usr/sbin:/sbin:{}",
        std::env::var("PATH").unwrap_or_default()
    );
    let mut cmd = Command::new(brew);
    cmd.args(args)
        .env("PATH", path)
        .env("HOMEBREW_NO_COLOR", "1")
        .env("HOMEBREW_NO_ANALYTICS", "1");
    if !auto_update {
        // 読み取り系では勝手に brew update を走らせない(オフラインでも速く動く)
        cmd.env("HOMEBREW_NO_AUTO_UPDATE", "1");
    }
    let out = cmd.output().map_err(|e| e.to_string())?;
    if !out.status.success() {
        let err = String::from_utf8_lossy(&out.stderr);
        return Err(err.trim().chars().take(500).collect());
    }
    Ok(String::from_utf8_lossy(&out.stdout).into_owned())
}

#[derive(Serialize)]
struct BrewRaw {
    info: String,
    outdated: String,
    cellar: String,
}

#[tauri::command]
async fn brew_raw(greedy: bool) -> Result<BrewRaw, String> {
    tauri::async_runtime::spawn_blocking(move || -> Result<BrewRaw, String> {
        let info = exec_brew(&["info", "--json=v2", "--installed"], false)?;
        let outdated = if greedy {
            exec_brew(&["outdated", "--json=v2", "--greedy"], false)?
        } else {
            exec_brew(&["outdated", "--json=v2"], false)?
        };
        let cellar = exec_brew(&["--cellar"], false)?.trim().to_string();
        Ok(BrewRaw { info, outdated, cellar })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn brew_update() -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(|| exec_brew(&["update"], true))
        .await
        .map_err(|e| e.to_string())?
}

/// 名前・バージョンがパス区切りを含まない安全な値か
fn safe_segment(s: &str) -> bool {
    !s.is_empty() && s != "." && s != ".." && !s.contains('/') && !s.contains('\\')
}

/// Cellar/<name>/<version>/{bin,sbin} にあるコマンド名を列挙する
#[tauri::command]
fn list_commands(cellar: String, entries: Vec<(String, String)>) -> HashMap<String, Vec<String>> {
    let mut result = HashMap::new();
    for (name, version) in entries {
        if !safe_segment(&name) || !safe_segment(&version) {
            continue;
        }
        let mut cmds: Vec<String> = Vec::new();
        for sub in ["bin", "sbin"] {
            let dir = Path::new(&cellar).join(&name).join(&version).join(sub);
            if let Ok(rd) = fs::read_dir(dir) {
                for e in rd.flatten() {
                    let n = e.file_name().to_string_lossy().into_owned();
                    if !n.starts_with('.') && !cmds.contains(&n) {
                        cmds.push(n);
                    }
                }
            }
        }
        cmds.sort();
        if !cmds.is_empty() {
            result.insert(name, cmds);
        }
    }
    result
}

fn snapshot_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("snapshot.json"))
}

#[tauri::command]
fn load_snapshot(app: tauri::AppHandle) -> Result<Option<String>, String> {
    match fs::read_to_string(snapshot_path(&app)?) {
        Ok(s) => Ok(Some(s)),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
fn save_snapshot(app: tauri::AppHandle, data: String) -> Result<(), String> {
    let path = snapshot_path(&app)?;
    // 書き込み途中で落ちても壊れないよう、一時ファイル経由で置き換える
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, data).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &path).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            brew_raw,
            brew_update,
            list_commands,
            load_snapshot,
            save_snapshot
        ])
        .run(tauri::generate_context!())
        .expect("BrewBoard の起動に失敗しました");
}
