// リリースビルドでは Windows でコンソールを出さない (macOS では無関係)
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    brewboard_lib::run()
}
