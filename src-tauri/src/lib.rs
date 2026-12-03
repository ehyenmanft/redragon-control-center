pub mod automation;
pub mod hid;
pub mod models;
pub mod storage;
pub mod win_system;

use crate::hid::device_db::{known_device_catalog, scan_redragon_devices, DetectedDevice, KnownDeviceSpec, ProtocolFamily};
use crate::hid::keyboard_sinowealth;
use crate::hid::mouse_holtek;
use crate::hid::win_hid::{enumerate_hid_devices, get_feature_report, set_feature_report, HidInterfaceInfo};
use crate::models::{
    AppState, GameModeConfig, KeyboardHardwareState, KeyboardLighting, MacroStep, MouseConfig,
    MouseLighting, RgbSyncConfig,
};
use std::sync::{Arc, Mutex};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, State, WindowEvent};

struct SharedState(Arc<Mutex<AppState>>);

fn emit_state_sync(app: &AppHandle, state: &AppState) {
    let _ = app.emit("app-state-updated", state);
}

fn find_holtek_mouse_interface(vid: Option<u16>, pid: Option<u16>) -> Result<(String, usize), String> {
    let devs = scan_redragon_devices()?;
    let target = devs.into_iter().find(|d| {
        d.protocol == ProtocolFamily::HoltekMouse
            && vid.map_or(true, |v| d.vid == v)
            && pid.map_or(true, |p| d.pid == p)
    });

    let dev = target.ok_or_else(|| "No compatible Redragon Holtek mouse connected".to_string())?;
    let iface = dev
        .interfaces
        .into_iter()
        .find(|i| i.usage_page >= 0xFF00 && i.feature_len > 0)
        .ok_or_else(|| "Mouse vendor HID interface (0xFFA0) not found".to_string())?;
    Ok((iface.path, iface.feature_len as usize))
}

fn find_sinowealth_vid_pid(vid: Option<u16>, pid: Option<u16>) -> Result<(u16, u16), String> {
    if let (Some(v), Some(p)) = (vid, pid) {
        return Ok((v, p));
    }
    let devs = scan_redragon_devices()?;
    devs.into_iter()
        .find(|d| d.protocol == ProtocolFamily::SinowealthKeyboard)
        .map(|d| (d.vid, d.pid))
        .ok_or_else(|| "No Sinowealth / Redragon keyboard connected".to_string())
}

#[tauri::command]
fn scan_devices() -> Result<Vec<DetectedDevice>, String> {
    scan_redragon_devices()
}

#[tauri::command]
fn get_device_catalog() -> Vec<KnownDeviceSpec> {
    known_device_catalog()
}

#[tauri::command]
fn get_app_state(state: State<'_, SharedState>) -> Result<AppState, String> {
    let guard = state.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    Ok(guard.clone())
}

#[tauri::command]
fn save_app_state(
    app: AppHandle,
    new_state: AppState,
    state: State<'_, SharedState>,
) -> Result<(), String> {
    win_system::update_game_mode_flags(&new_state.game_mode);
    storage::save_state(&new_state)?;
    let mut guard = state.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    *guard = new_state.clone();
    emit_state_sync(&app, &guard);
    Ok(())
}

#[tauri::command]
fn apply_mouse_config(
    app: AppHandle,
    vid: Option<u16>,
    pid: Option<u16>,
    config: MouseConfig,
    state: State<'_, SharedState>,
) -> Result<(), String> {
    let (path, feat_len) = find_holtek_mouse_interface(vid, pid)?;
    mouse_holtek::apply_full_config(&path, feat_len, &config)?;
    let mut guard = state.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    guard.mouse = config;
    storage::save_state(&guard)?;
    emit_state_sync(&app, &guard);
    Ok(())
}

#[tauri::command]
fn switch_mouse_profile(
    app: AppHandle,
    vid: Option<u16>,
    pid: Option<u16>,
    profile: u8,
    state: State<'_, SharedState>,
) -> Result<(), String> {
    let (path, feat_len) = find_holtek_mouse_interface(vid, pid)?;
    mouse_holtek::switch_profile(&path, feat_len, profile)?;
    let mut guard = state.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    guard.mouse.active_profile = profile.min(4);
    storage::save_state(&guard)?;
    emit_state_sync(&app, &guard);
    Ok(())
}

#[tauri::command]
fn read_mouse_hardware(
    app: AppHandle,
    vid: Option<u16>,
    pid: Option<u16>,
    state: State<'_, SharedState>,
) -> Result<MouseConfig, String> {
    let (path, feat_len) = find_holtek_mouse_interface(vid, pid)?;
    let fallback = {
        let guard = state.0.lock().map_err(|_| "State lock poisoned".to_string())?;
        guard.mouse.clone()
    };
    let live = mouse_holtek::read_mouse_config(&path, feat_len, &fallback)?;
    let mut guard = state.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    guard.mouse = live.clone();
    storage::save_state(&guard)?;
    emit_state_sync(&app, &guard);
    Ok(live)
}

#[tauri::command]
fn set_mouse_dpi_stage(
    app: AppHandle,
    vid: Option<u16>,
    pid: Option<u16>,
    profile: u8,
    stage: u8,
    state: State<'_, SharedState>,
) -> Result<(), String> {
    let (path, feat_len) = find_holtek_mouse_interface(vid, pid)?;
    let p = profile.min(4);
    let s = stage.min(4);
    mouse_holtek::set_active_dpi_stage(&path, feat_len, p, s)?;
    let mut guard = state.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    guard.mouse.active_profile = p;
    if let Some(prof) = guard.mouse.profiles.get_mut(p as usize) {
        prof.active_dpi_stage = s;
    }
    storage::save_state(&guard)?;
    emit_state_sync(&app, &guard);
    Ok(())
}

#[tauri::command]
fn apply_mouse_lighting(
    app: AppHandle,
    vid: Option<u16>,
    pid: Option<u16>,
    profile: u8,
    lighting: MouseLighting,
    state: State<'_, SharedState>,
) -> Result<(), String> {
    let (path, feat_len) = find_holtek_mouse_interface(vid, pid)?;
    mouse_holtek::apply_lighting_quick(&path, feat_len, profile, &lighting)?;
    let mut guard = state.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    guard.mouse.active_profile = profile.min(4);
    if let Some(p) = guard.mouse.profiles.get_mut(profile.min(4) as usize) {
        p.lighting = lighting;
    }
    storage::save_state(&guard)?;
    emit_state_sync(&app, &guard);
    Ok(())
}

#[tauri::command]
fn write_mouse_macro(
    vid: Option<u16>,
    pid: Option<u16>,
    slot: u8,
    steps: Vec<MacroStep>,
) -> Result<(), String> {
    let (path, feat_len) = find_holtek_mouse_interface(vid, pid)?;
    mouse_holtek::write_macro_slot(&path, feat_len, slot, &steps)
}

#[tauri::command]
fn read_keyboard_hardware(vid: Option<u16>, pid: Option<u16>) -> Result<KeyboardHardwareState, String> {
    let (v, p) = find_sinowealth_vid_pid(vid, pid)?;
    keyboard_sinowealth::read_keyboard_state(v, p, &storage::backup_dir())
}

#[tauri::command]
fn apply_keyboard_lighting(
    app: AppHandle,
    vid: Option<u16>,
    pid: Option<u16>,
    lighting: KeyboardLighting,
    state: State<'_, SharedState>,
) -> Result<(), String> {
    let (v, p) = find_sinowealth_vid_pid(vid, pid)?;
    keyboard_sinowealth::apply_keyboard_lighting(v, p, &lighting, &storage::backup_dir())?;
    let mut guard = state.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    guard.keyboard_lighting = lighting;
    storage::save_state(&guard)?;
    emit_state_sync(&app, &guard);
    Ok(())
}

#[tauri::command]
fn apply_keyboard_key_remap(
    vid: Option<u16>,
    pid: Option<u16>,
    slot_index: usize,
    modifier: u8,
    hid_keycode: u8,
) -> Result<(), String> {
    let (v, p) = find_sinowealth_vid_pid(vid, pid)?;
    keyboard_sinowealth::apply_keyboard_keymap_entry(
        v,
        p,
        slot_index,
        modifier,
        hid_keycode,
        &storage::backup_dir(),
    )
}

#[tauri::command]
fn restore_keyboard_backup(vid: Option<u16>, pid: Option<u16>) -> Result<(), String> {
    let (v, p) = find_sinowealth_vid_pid(vid, pid)?;
    keyboard_sinowealth::restore_keyboard_factory_backup(v, p, &storage::backup_dir())
}

#[tauri::command]
fn sync_rgb_all(
    app: AppHandle,
    sync: RgbSyncConfig,
    state: State<'_, SharedState>,
) -> Result<Vec<String>, String> {
    let devs = scan_redragon_devices()?;
    let mut synced = Vec::new();

    for dev in devs {
        match dev.protocol {
            ProtocolFamily::HoltekMouse => {
                if let Some(iface) = dev
                    .interfaces
                    .iter()
                    .find(|i| i.usage_page >= 0xFF00 && i.feature_len > 0)
                {
                    let mouse_mode = match sync.mode.as_str() {
                        "breathing" => "breathing",
                        "rainbow" => "rainbow",
                        "wave" => "wave",
                        "reactive" => "reactive",
                        "off" => "off",
                        _ => "static",
                    };
                    let active = state
                        .0
                        .lock()
                        .map(|g| g.mouse.active_profile)
                        .unwrap_or(0);
                    let ml = MouseLighting {
                        mode: mouse_mode.to_string(),
                        color: sync.color.clone(),
                        brightness: sync.brightness.clamp(1, 3),
                        speed: ((sync.speed as u16 * 8) / 5).clamp(1, 8) as u8,
                    };
                    mouse_holtek::apply_lighting_quick(
                        &iface.path,
                        iface.feature_len as usize,
                        active,
                        &ml,
                    )?;
                    synced.push(dev.model_name);
                }
            }
            ProtocolFamily::SinowealthKeyboard => {
                let kb_mode: u8 = match sync.mode.as_str() {
                    "off" => 0,
                    "static" => 1,
                    "breathing" => 2,
                    "rainbow" => 8,
                    "wave" => 10,
                    "reactive" => 4,
                    _ => 1,
                };
                let kb_color_idx = if sync.mode == "rainbow" || sync.mode == "wave" {
                    8
                } else {
                    keyboard_sinowealth::nearest_color_index(&sync.color)
                };
                let kl = KeyboardLighting {
                    profile: 1,
                    mode: kb_mode,
                    speed: sync.speed.clamp(0, 5),
                    brightness: sync.brightness.clamp(0, 5),
                    direction: 0,
                    color_index: kb_color_idx,
                    color: sync.color.clone(),
                };
                keyboard_sinowealth::apply_keyboard_lighting(
                    dev.vid,
                    dev.pid,
                    &kl,
                    &storage::backup_dir(),
                )?;
                synced.push(dev.model_name);
            }
            _ => {}
        }
    }

    let mut guard = state.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    guard.rgb_sync = sync;
    storage::save_state(&guard)?;
    emit_state_sync(&app, &guard);
    Ok(synced)
}

#[tauri::command]
fn set_game_mode(
    app: AppHandle,
    config: GameModeConfig,
    state: State<'_, SharedState>,
) -> Result<(), String> {
    win_system::update_game_mode_flags(&config);
    let mut guard = state.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    guard.game_mode = config;
    storage::save_state(&guard)?;
    emit_state_sync(&app, &guard);
    Ok(())
}

#[tauri::command]
fn toggle_floating_widget(
    app: AppHandle,
    visible: Option<bool>,
    state: State<'_, SharedState>,
) -> Result<bool, String> {
    let next_visible = {
        let mut guard = state.0.lock().map_err(|_| "State lock poisoned".to_string())?;
        let target = visible.unwrap_or(!guard.settings.floating_widget_enabled);
        guard.settings.floating_widget_enabled = target;
        storage::save_state(&guard)?;
        emit_state_sync(&app, &guard);
        target
    };

    if let Some(win) = app.get_webview_window("widget") {
        if next_visible {
            let _ = win.show();
        } else {
            let _ = win.hide();
        }
    }
    Ok(next_visible)
}

#[tauri::command]
fn open_main_window(app: AppHandle) -> Result<(), String> {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
    }
    Ok(())
}

#[tauri::command]
fn play_macro(steps: Vec<MacroStep>, repeat_count: u16) -> Result<(), String> {
    win_system::play_software_macro(&steps, repeat_count)
}

#[tauri::command]
fn get_autostart() -> bool {
    win_system::get_autostart_enabled()
}

#[tauri::command]
fn set_autostart(enabled: bool, state: State<'_, SharedState>) -> Result<(), String> {
    win_system::set_autostart_enabled(enabled)?;
    let mut guard = state.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    guard.settings.start_with_windows = enabled;
    storage::save_state(&guard)?;
    Ok(())
}

#[tauri::command]
fn list_processes() -> Vec<String> {
    win_system::list_running_processes()
}

#[tauri::command]
fn hid_enumerate_all() -> Result<Vec<HidInterfaceInfo>, String> {
    enumerate_hid_devices()
}

#[tauri::command]
fn hid_read_feature(path: String, report_id: u8, length: usize) -> Result<Vec<u8>, String> {
    get_feature_report(&path, report_id, length)
}

#[tauri::command]
fn hid_write_feature(
    path: String,
    data: Vec<u8>,
    collection_feature_len: usize,
    unsafe_unlocked: bool,
) -> Result<(), String> {
    if data.is_empty() {
        return Err("Payload cannot be empty".to_string());
    }
    if !unsafe_unlocked {
        return Err("Unlock Advanced HID Write safety switch first".to_string());
    }
    // Block known Sinowealth ISP bootloader/erase Report ID 0x05 even in advanced mode unless user understands risks
    if data[0] == 0x05 && collection_feature_len == 6 {
        return Err("Blocked Report ID 0x05 (Sinowealth ISP/Flash control) for hardware safety".to_string());
    }
    set_feature_report(&path, &data, collection_feature_len)
}

#[tauri::command]
fn export_config_json(state: State<'_, SharedState>) -> Result<String, String> {
    let guard = state.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    serde_json::to_string_pretty(&*guard).map_err(|e| format!("Export error: {}", e))
}

#[tauri::command]
fn import_config_json(json: String, state: State<'_, SharedState>) -> Result<AppState, String> {
    let parsed: AppState =
        serde_json::from_str(&json).map_err(|e| format!("Invalid JSON config: {}", e))?;
    win_system::update_game_mode_flags(&parsed.game_mode);
    storage::save_state(&parsed)?;
    let mut guard = state.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    *guard = parsed.clone();
    Ok(parsed)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let initial_state = storage::load_state();
    win_system::update_game_mode_flags(&initial_state.game_mode);
    win_system::ensure_game_mode_hook_started();

    let shared_arc = Arc::new(Mutex::new(initial_state));
    let watcher_arc = Arc::clone(&shared_arc);
    let tray_arc = Arc::clone(&shared_arc);

    tauri::Builder::default()
        .manage(SharedState(Arc::clone(&shared_arc)))
        .setup(move |app| {
            let show_item = MenuItem::with_id(app, "show", "Abrir Redragon Control Center", true, None::<&str>)?;
            let widget_item = MenuItem::with_id(app, "widget", "Mostrar / Ocultar Widget Flotante", true, None::<&str>)?;
            let p1 = MenuItem::with_id(app, "p1", "Mouse Perfil 1", true, None::<&str>)?;
            let p2 = MenuItem::with_id(app, "p2", "Mouse Perfil 2", true, None::<&str>)?;
            let p3 = MenuItem::with_id(app, "p3", "Mouse Perfil 3", true, None::<&str>)?;
            let gm = MenuItem::with_id(app, "gamemode", "Toggle Game Mode (Bloqueo Win)", true, None::<&str>)?;
            let sep = PredefinedMenuItem::separator(app)?;
            let quit = MenuItem::with_id(app, "quit", "Salir / Exit", true, None::<&str>)?;

            let menu = Menu::with_items(app, &[&show_item, &widget_item, &sep, &p1, &p2, &p3, &gm, &sep, &quit])?;

            let _tray = TrayIconBuilder::with_id("main-tray")
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("Redragon Control Center")
                .menu(&menu)
                .on_menu_event(move |app_handle, event| {
                    let id = event.id().as_ref();
                    match id {
                        "show" => {
                            if let Some(win) = app_handle.get_webview_window("main") {
                                let _ = win.show();
                                let _ = win.unminimize();
                                let _ = win.set_focus();
                            }
                        }
                        "widget" => {
                            let target = if let Ok(mut g) = tray_arc.lock() {
                                let next = !g.settings.floating_widget_enabled;
                                g.settings.floating_widget_enabled = next;
                                let _ = storage::save_state(&g);
                                emit_state_sync(app_handle, &g);
                                next
                            } else {
                                true
                            };
                            if let Some(win) = app_handle.get_webview_window("widget") {
                                if target {
                                    let _ = win.show();
                                } else {
                                    let _ = win.hide();
                                }
                            }
                        }
                        "p1" | "p2" | "p3" => {
                            let prof = match id {
                                "p1" => 0,
                                "p2" => 1,
                                _ => 2,
                            };
                            if let Ok((path, fl)) = find_holtek_mouse_interface(None, None) {
                                let _ = mouse_holtek::switch_profile(&path, fl, prof);
                            }
                            if let Ok(mut g) = tray_arc.lock() {
                                g.mouse.active_profile = prof;
                                let _ = storage::save_state(&g);
                                emit_state_sync(app_handle, &g);
                            }
                        }
                        "gamemode" => {
                            if let Ok(mut g) = tray_arc.lock() {
                                g.game_mode.enabled = !g.game_mode.enabled;
                                win_system::update_game_mode_flags(&g.game_mode);
                                let _ = storage::save_state(&g);
                                emit_state_sync(app_handle, &g);
                            }
                        }
                        "quit" => {
                            app_handle.exit(0);
                        }
                        _ => {}
                    }
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app_handle = tray.app_handle();
                        if let Some(win) = app_handle.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.unminimize();
                            let _ = win.set_focus();
                        }
                    }
                })
                .build(app)?;

            // Respect persisted floating widget visibility on startup
            let show_widget = shared_arc
                .lock()
                .map(|g| g.settings.floating_widget_enabled)
                .unwrap_or(true);
            if !show_widget {
                if let Some(w) = app.get_webview_window("widget") {
                    let _ = w.hide();
                }
            }

            // Start minimized if launched with --minimized from Windows autostart
            if std::env::args().any(|a| a == "--minimized") {
                if let Some(win) = app.get_webview_window("main") {
                    let _ = win.hide();
                }
            }

            automation::start_auto_profile_watcher(app.handle().clone(), watcher_arc);
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "widget" {
                    api.prevent_close();
                    let _ = window.hide();
                    let state = window.state::<SharedState>();
                    if let Ok(mut g) = state.0.lock() {
                        g.settings.floating_widget_enabled = false;
                        let _ = storage::save_state(&g);
                        emit_state_sync(window.app_handle(), &g);
                    }
                    return;
                }
                let state = window.state::<SharedState>();
                let min_to_tray = state
                    .0
                    .lock()
                    .map(|g| g.settings.minimize_to_tray)
                    .unwrap_or(true);
                if min_to_tray {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            scan_devices,
            get_device_catalog,
            get_app_state,
            save_app_state,
            apply_mouse_config,
            read_mouse_hardware,
            switch_mouse_profile,
            set_mouse_dpi_stage,
            apply_mouse_lighting,
            write_mouse_macro,
            read_keyboard_hardware,
            apply_keyboard_lighting,
            apply_keyboard_key_remap,
            restore_keyboard_backup,
            sync_rgb_all,
            set_game_mode,
            toggle_floating_widget,
            open_main_window,
            play_macro,
            get_autostart,
            set_autostart,
            list_processes,
            hid_enumerate_all,
            hid_read_feature,
            hid_write_feature,
            export_config_json,
            import_config_json,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
