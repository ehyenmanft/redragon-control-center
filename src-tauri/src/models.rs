use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DpiStage {
    pub enabled: bool,
    pub dpi: u32,
    pub color: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MouseLighting {
    pub mode: String,
    pub color: String,
    pub brightness: u8, // 1..=3
    pub speed: u8,      // 1..=8
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ButtonMapping {
    pub button_index: usize, // 0..=8
    pub button_name: String,
    pub action_type: String, // "mouse" | "special" | "media" | "shortcut" | "key" | "fire" | "macro" | "raw" | "none"
    pub value: String,       // e.g. "left", "dpi-cycle", "a", "slot:1", "0x81000000"
    pub modifiers: u8,       // bitmask: 1=LCtrl, 2=LShift, 4=LAlt, 8=LWin, 16=RCtrl, 32=RShift, 64=RAlt, 128=RWin
    pub fire_repeats: u8,
    pub fire_delay: u8,
    pub macro_slot: u8,      // 1..=15
    pub macro_repeats: u16,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MouseProfile {
    pub name: String,
    pub polling_rate: u16, // 125 | 250 | 500 | 1000
    pub scroll_speed: u8,  // 1..=63
    #[serde(default)]
    pub active_dpi_stage: u8, // 0..=4
    pub dpi_stages: Vec<DpiStage>,
    pub lighting: MouseLighting,
    pub buttons: Vec<ButtonMapping>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MouseConfig {
    pub active_profile: u8, // 0..=4
    pub profiles: Vec<MouseProfile>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KeyboardLighting {
    pub profile: u8,
    pub mode: u8,       // 0..=18
    pub speed: u8,      // 0..=5
    pub brightness: u8, // 0..=5
    pub direction: u8,  // 0..=1
    pub color_index: u8,
    pub color: String,  // "#RRGGBB"
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KeyboardKeyEntry {
    pub slot_index: usize,
    pub entry_type: u8,
    pub modifier: u8,
    pub hid_keycode: u8,
    pub label: String,
    pub raw_bytes: [u8; 4],
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KeyboardHardwareState {
    pub vid: u16,
    pub pid: u16,
    pub lighting: KeyboardLighting,
    pub raw_0a_hex: String,
    pub keymap: Vec<KeyboardKeyEntry>,
    pub has_factory_backup: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MacroStep {
    pub kind: String,  // "key_down" | "key_up" | "mouse_down" | "mouse_up" | "delay"
    pub target: String,
    pub delay_ms: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MacroDefinition {
    pub id: String,
    pub slot: Option<u8>, // 1..=15 for mouse onboard macro
    pub name: String,
    pub repeat_count: u16,
    pub steps: Vec<MacroStep>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AutoProfileRule {
    pub id: String,
    pub name: String,
    pub process_name: String, // e.g. "valorant.exe"
    pub mouse_profile: u8,    // 0..=4
    pub enable_game_mode: bool,
    pub enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GameModeConfig {
    pub enabled: bool,
    pub block_win: bool,
    pub block_alt_tab: bool,
    pub block_alt_f4: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RgbSyncConfig {
    pub enabled: bool,
    pub mode: String, // "static" | "breathing" | "rainbow" | "wave" | "reactive" | "off"
    pub color: String,
    pub brightness: u8, // 1..=5
    pub speed: u8,      // 1..=5
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppSettings {
    pub language: String, // "es" | "en"
    pub start_with_windows: bool,
    pub minimize_to_tray: bool,
    pub auto_profile_enabled: bool,
    #[serde(default = "default_true")]
    pub floating_widget_enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppState {
    pub mouse: MouseConfig,
    pub keyboard_lighting: KeyboardLighting,
    pub macros: Vec<MacroDefinition>,
    pub auto_profiles: Vec<AutoProfileRule>,
    pub game_mode: GameModeConfig,
    pub rgb_sync: RgbSyncConfig,
    pub settings: AppSettings,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HardwareBackup {
    pub vid: u16,
    pub pid: u16,
    pub created_at: String,
    pub report_0a: Option<Vec<u8>>,
    pub report_09: Option<Vec<u8>>,
}

impl Default for MouseProfile {
    fn default() -> Self {
        Self::default_with_index(0)
    }
}

impl MouseProfile {
    pub fn default_with_index(idx: usize) -> Self {
        let names = ["FPS Pro", "MOBA / MMO", "Desktop", "Trabajo / CAD", "Custom 5"];
        let colors = ["#E61E2A", "#3B82F6", "#10B981", "#F59E0B", "#A855F7"];
        let default_dpis = [800, 1600, 2400, 3200, 5000];
        let dpi_colors = ["#FF3B30", "#38BDF8", "#22C55E", "#FACC15", "#C084FC"];

        let dpi_stages = default_dpis
            .iter()
            .enumerate()
            .map(|(i, &d)| DpiStage {
                enabled: true,
                dpi: d,
                color: dpi_colors[i].to_string(),
            })
            .collect();

        let button_defaults = [
            (0, "button_left", "mouse", "left"),
            (1, "button_right", "mouse", "right"),
            (2, "button_middle", "mouse", "middle"),
            (3, "button_forward", "mouse", "forward"),
            (4, "button_backward", "mouse", "backward"),
            (5, "button_dpi_up", "special", "dpi-cycle"),
            (6, "button_dpi_down", "special", "dpi-"),
            (7, "button_lightmode", "special", "led_mode_switch"),
            (8, "button_profile", "special", "profile_switch"),
            (9, "scroll_up", "mouse", "scroll_up"),
            (10, "scroll_down", "mouse", "scroll_down"),
        ];

        let buttons = button_defaults
            .iter()
            .map(|&(i, name, atype, val)| ButtonMapping {
                button_index: i,
                button_name: name.to_string(),
                action_type: atype.to_string(),
                value: val.to_string(),
                modifiers: 0,
                fire_repeats: 3,
                fire_delay: 20,
                macro_slot: 1,
                macro_repeats: 1,
            })
            .collect();

        Self {
            name: names.get(idx).copied().unwrap_or("Profile").to_string(),
            polling_rate: if idx == 2 { 500 } else { 1000 },
            scroll_speed: 3,
            active_dpi_stage: 0,
            dpi_stages,
            lighting: MouseLighting {
                mode: if idx == 0 { "static" } else { "breathing" }.to_string(),
                color: colors.get(idx).copied().unwrap_or("#E61E2A").to_string(),
                brightness: 3,
                speed: 4,
            },
            buttons,
        }
    }
}

impl Default for AppState {
    fn default() -> Self {
        let profiles = (0..5).map(MouseProfile::default_with_index).collect();
        let macros = vec![
            MacroDefinition {
                id: "macro-1".to_string(),
                slot: Some(1),
                name: "Ráfaga / Burst".to_string(),
                repeat_count: 1,
                steps: vec![
                    MacroStep { kind: "mouse_down".to_string(), target: "mouse_left".to_string(), delay_ms: 0 },
                    MacroStep { kind: "delay".to_string(), target: "".to_string(), delay_ms: 25 },
                    MacroStep { kind: "mouse_up".to_string(), target: "mouse_left".to_string(), delay_ms: 0 },
                ],
            },
            MacroDefinition {
                id: "macro-2".to_string(),
                slot: Some(2),
                name: "Copiar + Pegar".to_string(),
                repeat_count: 1,
                steps: vec![
                    MacroStep { kind: "key_down".to_string(), target: "LCtrl".to_string(), delay_ms: 0 },
                    MacroStep { kind: "key_down".to_string(), target: "c".to_string(), delay_ms: 0 },
                    MacroStep { kind: "delay".to_string(), target: "".to_string(), delay_ms: 20 },
                    MacroStep { kind: "key_up".to_string(), target: "c".to_string(), delay_ms: 0 },
                    MacroStep { kind: "key_up".to_string(), target: "LCtrl".to_string(), delay_ms: 0 },
                ],
            },
        ];

        Self {
            mouse: MouseConfig {
                active_profile: 0,
                profiles,
            },
            keyboard_lighting: KeyboardLighting {
                profile: 1,
                mode: 8,
                speed: 3,
                brightness: 3,
                direction: 0,
                color_index: 0,
                color: "#E61E2A".to_string(),
            },
            macros,
            auto_profiles: vec![],
            game_mode: GameModeConfig {
                enabled: false,
                block_win: true,
                block_alt_tab: false,
                block_alt_f4: false,
            },
            rgb_sync: RgbSyncConfig {
                enabled: false,
                mode: "static".to_string(),
                color: "#E61E2A".to_string(),
                brightness: 3,
                speed: 3,
            },
            settings: AppSettings {
                language: "es".to_string(),
                start_with_windows: false,
                minimize_to_tray: true,
                auto_profile_enabled: true,
                floating_widget_enabled: true,
            },
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn app_settings_defaults_floating_widget_true_when_omitted() {
        let legacy_json = r#"{"language":"es","start_with_windows":false,"minimize_to_tray":true,"auto_profile_enabled":true}"#;
        let parsed: AppSettings = serde_json::from_str(legacy_json).expect("legacy AppSettings JSON should parse");
        assert!(parsed.floating_widget_enabled);
    }
}
