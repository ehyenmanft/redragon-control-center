use crate::hid::device_db::{scan_redragon_devices, ProtocolFamily};
use crate::hid::mouse_holtek;
use crate::models::AppState;
use crate::win_system::{get_foreground_process_name, update_game_mode_flags};
use serde::Serialize;
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize)]
pub struct ProfileSwitchedEvent {
    pub rule_name: String,
    pub process_name: String,
    pub mouse_profile: u8,
    pub game_mode_enabled: bool,
}

pub fn start_auto_profile_watcher(app: AppHandle, state: Arc<Mutex<AppState>>) {
    thread::spawn(move || {
        let mut last_rule_id: Option<String> = None;

        loop {
            thread::sleep(Duration::from_millis(1500));

            let snapshot = {
                let guard = match state.lock() {
                    Ok(g) => g,
                    Err(_) => continue,
                };
                if !guard.settings.auto_profile_enabled || guard.auto_profiles.is_empty() {
                    continue;
                }
                (guard.auto_profiles.clone(), guard.game_mode.clone())
            };

            let Some(fg) = get_foreground_process_name() else {
                continue;
            };
            let fg_lower = fg.to_ascii_lowercase();

            if let Some(matched) = snapshot
                .0
                .into_iter()
                .find(|r| r.enabled && r.process_name.trim().to_ascii_lowercase() == fg_lower)
            {
                if last_rule_id.as_deref() == Some(matched.id.as_str()) {
                    continue;
                }
                last_rule_id = Some(matched.id.clone());

                {
                    if let Ok(mut guard) = state.lock() {
                        guard.mouse.active_profile = matched.mouse_profile.min(4);
                        guard.game_mode.enabled = matched.enable_game_mode;
                        update_game_mode_flags(&guard.game_mode);
                        let _ = app.emit("app-state-updated", &*guard);
                    }
                }

                if let Ok(devs) = scan_redragon_devices() {
                    for dev in devs {
                        if dev.protocol == ProtocolFamily::HoltekMouse {
                            if let Some(iface) = dev
                                .interfaces
                                .iter()
                                .find(|i| i.usage_page >= 0xFF00 && i.feature_len > 0)
                            {
                                let _ = mouse_holtek::switch_profile(
                                    &iface.path,
                                    iface.feature_len as usize,
                                    matched.mouse_profile,
                                );
                            }
                        }
                    }
                }

                let _ = app.emit(
                    "profile-auto-switched",
                    ProfileSwitchedEvent {
                        rule_name: matched.name,
                        process_name: fg,
                        mouse_profile: matched.mouse_profile,
                        game_mode_enabled: matched.enable_game_mode,
                    },
                );
            } else {
                last_rule_id = None;
            }
        }
    });
}
