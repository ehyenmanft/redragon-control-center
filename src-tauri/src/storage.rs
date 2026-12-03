use crate::models::AppState;
use directories::BaseDirs;
use std::fs;
use std::path::PathBuf;

pub fn app_data_dir() -> PathBuf {
    if let Some(base) = BaseDirs::new() {
        base.data_dir().join("RedragonControlCenter")
    } else {
        PathBuf::from("RedragonControlCenterData")
    }
}

pub fn backup_dir() -> PathBuf {
    app_data_dir().join("backups")
}

pub fn config_file_path() -> PathBuf {
    app_data_dir().join("config.json")
}

pub fn load_state() -> AppState {
    let path = config_file_path();
    if let Ok(raw) = fs::read_to_string(&path) {
        if let Ok(state) = serde_json::from_str::<AppState>(&raw) {
            return state;
        }
    }
    let default_state = AppState::default();
    let _ = save_state(&default_state);
    default_state
}

pub fn save_state(state: &AppState) -> Result<(), String> {
    let dir = app_data_dir();
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create config dir: {}", e))?;
    let json = serde_json::to_string_pretty(state)
        .map_err(|e| format!("Failed to serialize state: {}", e))?;
    fs::write(config_file_path(), json).map_err(|e| format!("Failed to write config: {}", e))
}
