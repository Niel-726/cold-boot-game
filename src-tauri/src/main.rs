#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    cold_boot_lib::run();
}
