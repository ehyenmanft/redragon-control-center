use crate::hid::win_hid::{enumerate_hid_devices, get_feature_report, set_feature_report};
use crate::models::{HardwareBackup, KeyboardHardwareState, KeyboardKeyEntry, KeyboardLighting};
use chrono::Utc;
use std::fs;
use std::path::{Path, PathBuf};

fn backup_file_path(backup_dir: &Path, vid: u16, pid: u16) -> PathBuf {
    backup_dir.join(format!("factory_{:04X}_{:04X}.json", vid, pid))
}

pub fn hid_usage_label(code: u8) -> String {
    match code {
        0x00 => "None".into(),
        0x04 => "A".into(), 0x05 => "B".into(), 0x06 => "C".into(), 0x07 => "D".into(),
        0x08 => "E".into(), 0x09 => "F".into(), 0x0A => "G".into(), 0x0B => "H".into(),
        0x0C => "I".into(), 0x0D => "J".into(), 0x0E => "K".into(), 0x0F => "L".into(),
        0x10 => "M".into(), 0x11 => "N".into(), 0x12 => "O".into(), 0x13 => "P".into(),
        0x14 => "Q".into(), 0x15 => "R".into(), 0x16 => "S".into(), 0x17 => "T".into(),
        0x18 => "U".into(), 0x19 => "V".into(), 0x1A => "W".into(), 0x1B => "X".into(),
        0x1C => "Y".into(), 0x1D => "Z".into(),
        0x1E => "1".into(), 0x1F => "2".into(), 0x20 => "3".into(), 0x21 => "4".into(),
        0x22 => "5".into(), 0x23 => "6".into(), 0x24 => "7".into(), 0x25 => "8".into(),
        0x26 => "9".into(), 0x27 => "0".into(),
        0x28 => "Enter".into(), 0x29 => "Esc".into(), 0x2A => "Backspace".into(),
        0x2B => "Tab".into(), 0x2C => "Space".into(), 0x2D => "-".into(),
        0x2E => "=".into(), 0x2F => "[".into(), 0x30 => "]".into(),
        0x31 => "\\".into(), 0x33 => ";".into(), 0x34 => "'".into(),
        0x35 => "`".into(), 0x36 => ",".into(), 0x37 => ".".into(),
        0x38 => "/".into(), 0x39 => "CapsLock".into(),
        0x3A => "F1".into(), 0x3B => "F2".into(), 0x3C => "F3".into(), 0x3D => "F4".into(),
        0x3E => "F5".into(), 0x3F => "F6".into(), 0x40 => "F7".into(), 0x41 => "F8".into(),
        0x42 => "F9".into(), 0x43 => "F10".into(), 0x44 => "F11".into(), 0x45 => "F12".into(),
        0x46 => "PrtSc".into(), 0x47 => "ScrLk".into(), 0x48 => "Pause".into(),
        0x49 => "Insert".into(), 0x4A => "Home".into(), 0x4B => "PgUp".into(),
        0x4C => "Delete".into(), 0x4D => "End".into(), 0x4E => "PgDn".into(),
        0x4F => "Right".into(), 0x50 => "Left".into(), 0x51 => "Down".into(), 0x52 => "Up".into(),
        0x53 => "NumLock".into(),
        0xE0 => "LCtrl".into(), 0xE1 => "LShift".into(), 0xE2 => "LAlt".into(), 0xE3 => "LWin".into(),
        0xE4 => "RCtrl".into(), 0xE5 => "RShift".into(), 0xE6 => "RAlt".into(), 0xE7 => "RWin".into(),
        other => format!("0x{:02X}", other),
    }
}

pub fn decode_keymap_09(raw: &[u8]) -> Vec<KeyboardKeyEntry> {
    let mut entries = Vec::new();
    let usable = raw.len().saturating_sub(1) / 4;
    for slot in 0..usable {
        let base = 1 + slot * 4;
        let b = [raw[base], raw[base + 1], raw[base + 2], raw[base + 3]];
        let entry_type = b[0];
        let modifier = b[1];
        let hid_keycode = b[2];
        let label = if entry_type == 0x00 && hid_keycode != 0x00 {
            hid_usage_label(hid_keycode)
        } else if b == [0, 0, 0, 0] {
            "Empty".to_string()
        } else {
            format!("T{:02X}:{:02X}", entry_type, hid_keycode)
        };
        entries.push(KeyboardKeyEntry {
            slot_index: slot,
            entry_type,
            modifier,
            hid_keycode,
            label,
            raw_bytes: b,
        });
    }
    entries
}

pub fn parse_hex_rgb(hex: &str) -> [u8; 3] {
    let s = hex.trim().trim_start_matches('#');
    if s.len() >= 6 {
        let r = u8::from_str_radix(&s[0..2], 16).unwrap_or(0xE6);
        let g = u8::from_str_radix(&s[2..4], 16).unwrap_or(0x1E);
        let b = u8::from_str_radix(&s[4..6], 16).unwrap_or(0x2A);
        [r, g, b]
    } else {
        [0xE6, 0x1E, 0x2A]
    }
}

pub fn nearest_color_index(hex: &str) -> u8 {
    let rgb = parse_hex_rgb(hex);
    const PALETTE: [[u8; 3]; 8] = [
        [0xE6, 0x1E, 0x2A], // 0: Red
        [0xFF, 0x6B, 0x00], // 1: Orange
        [0xFA, 0xCC, 0x15], // 2: Yellow
        [0x22, 0xC5, 0x5E], // 3: Green
        [0x00, 0xE5, 0xFF], // 4: Cyan
        [0x3B, 0x82, 0xF6], // 5: Blue
        [0xA8, 0x55, 0xF7], // 6: Purple
        [0xFF, 0xFF, 0xFF], // 7: White
    ];
    let mut best_idx = 0u8;
    let mut best_dist = i32::MAX;
    for (idx, p) in PALETTE.iter().enumerate() {
        let dr = rgb[0] as i32 - p[0] as i32;
        let dg = rgb[1] as i32 - p[1] as i32;
        let db = rgb[2] as i32 - p[2] as i32;
        let dist = dr * dr + dg * dg + db * db;
        if dist < best_dist {
            best_dist = dist;
            best_idx = idx as u8;
        }
    }
    best_idx
}

pub fn color_hex_from_index(idx: u8) -> String {
    match idx {
        0 => "#E61E2A",
        1 => "#FF6B00",
        2 => "#FACC15",
        3 => "#22C55E",
        4 => "#00E5FF",
        5 => "#3B82F6",
        6 => "#A855F7",
        7 => "#FFFFFF",
        8 => "#A855F7",
        _ => "#E61E2A",
    }
    .to_string()
}

pub fn patch_report_0a(existing: &[u8], lighting: &KeyboardLighting) -> Vec<u8> {
    let mut buf = if existing.len() >= 42 {
        existing.to_vec()
    } else {
        let mut v = vec![0u8; 42];
        v[0] = 0x0A;
        v
    };
    let color_idx = if lighting.color_index <= 8 {
        lighting.color_index
    } else {
        nearest_color_index(&lighting.color)
    };
    buf[0] = 0x0A;
    buf[1] = lighting.mode.min(18);
    buf[2] = color_idx;
    buf[3] = lighting.speed.min(5);
    buf[4] = lighting.brightness.min(5);
    buf[5] = lighting.direction.min(1);
    buf
}

fn find_collection_path(vid: u16, pid: u16, feature_len: u16) -> Result<String, String> {
    let devs = enumerate_hid_devices()?;
    devs.into_iter()
        .find(|d| d.vid == vid && d.pid == pid && d.usage_page >= 0xFF00 && d.feature_len == feature_len)
        .map(|d| d.path)
        .ok_or_else(|| {
            format!(
                "No vendor HID collection found for {:04X}:{:04X} with feature_len={}",
                vid, pid, feature_len
            )
        })
}

fn ensure_factory_backup(
    backup_dir: &Path,
    vid: u16,
    pid: u16,
    r0a: Option<Vec<u8>>,
    r09: Option<Vec<u8>>,
) {
    let path = backup_file_path(backup_dir, vid, pid);
    if path.exists() {
        return;
    }
    let _ = fs::create_dir_all(backup_dir);
    let backup = HardwareBackup {
        vid,
        pid,
        created_at: Utc::now().to_rfc3339(),
        report_0a: r0a,
        report_09: r09,
    };
    if let Ok(json) = serde_json::to_string_pretty(&backup) {
        let _ = fs::write(path, json);
    }
}

pub fn read_keyboard_state(
    vid: u16,
    pid: u16,
    backup_dir: &Path,
) -> Result<KeyboardHardwareState, String> {
    let path_0a = find_collection_path(vid, pid, 42)?;
    let raw_0a = get_feature_report(&path_0a, 0x0A, 42)?;

    let raw_09 = find_collection_path(vid, pid, 505)
        .ok()
        .and_then(|p9| get_feature_report(&p9, 0x09, 505).ok());

    ensure_factory_backup(backup_dir, vid, pid, Some(raw_0a.clone()), raw_09.clone());

    let color = color_hex_from_index(raw_0a[2]);

    let lighting = KeyboardLighting {
        profile: 1,
        mode: raw_0a[1],
        speed: raw_0a[3],
        brightness: raw_0a[4],
        direction: raw_0a[5],
        color_index: raw_0a[2],
        color,
    };

    let raw_0a_hex = raw_0a
        .iter()
        .map(|b| format!("{:02X}", b))
        .collect::<Vec<_>>()
        .join(" ");

    let keymap = raw_09
        .as_deref()
        .map(decode_keymap_09)
        .unwrap_or_default();

    let has_factory_backup = backup_file_path(backup_dir, vid, pid).exists();

    Ok(KeyboardHardwareState {
        vid,
        pid,
        lighting,
        raw_0a_hex,
        keymap,
        has_factory_backup,
    })
}

pub fn apply_keyboard_lighting(
    vid: u16,
    pid: u16,
    lighting: &KeyboardLighting,
    backup_dir: &Path,
) -> Result<(), String> {
    let path_0a = find_collection_path(vid, pid, 42)?;
    let current = get_feature_report(&path_0a, 0x0A, 42)?;
    let raw_09 = find_collection_path(vid, pid, 505)
        .ok()
        .and_then(|p9| get_feature_report(&p9, 0x09, 505).ok());
    ensure_factory_backup(backup_dir, vid, pid, Some(current.clone()), raw_09);

    let patched = patch_report_0a(&current, lighting);
    set_feature_report(&path_0a, &patched, 42)
}

pub fn apply_keyboard_keymap_entry(
    vid: u16,
    pid: u16,
    slot_index: usize,
    modifier: u8,
    hid_keycode: u8,
    backup_dir: &Path,
) -> Result<(), String> {
    if slot_index >= 126 {
        return Err("Keymap slot index out of range (0..125)".to_string());
    }
    let path_09 = find_collection_path(vid, pid, 505)?;
    let mut current = get_feature_report(&path_09, 0x09, 505)?;
    let raw_0a = find_collection_path(vid, pid, 42)
        .ok()
        .and_then(|p0a| get_feature_report(&p0a, 0x0A, 42).ok());
    ensure_factory_backup(backup_dir, vid, pid, raw_0a, Some(current.clone()));

    let base = 1 + slot_index * 4;
    current[base] = 0x00;
    current[base + 1] = modifier;
    current[base + 2] = hid_keycode;
    current[base + 3] = 0x00;

    set_feature_report(&path_09, &current, 505)
}

pub fn restore_keyboard_factory_backup(
    vid: u16,
    pid: u16,
    backup_dir: &Path,
) -> Result<(), String> {
    let path = backup_file_path(backup_dir, vid, pid);
    let data = fs::read_to_string(&path)
        .map_err(|_| "No factory backup found for this keyboard yet".to_string())?;
    let backup: HardwareBackup = serde_json::from_str(&data)
        .map_err(|e| format!("Invalid backup file: {}", e))?;

    if let Some(r0a) = backup.report_0a {
        if let Ok(p0a) = find_collection_path(vid, pid, 42) {
            set_feature_report(&p0a, &r0a, 42)?;
        }
    }
    if let Some(r09) = backup.report_09 {
        if let Ok(p09) = find_collection_path(vid, pid, 505) {
            set_feature_report(&p09, &r09, 505)?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decodes_09_keymap_slots_accurately() {
        let mut fake = vec![0u8; 505];
        fake[0] = 0x09;
        // Slot 0 = 0, Slot 1 = Grave (0x35), Slot 2 = Tab (0x2B), Slot 6 = Esc (0x29)
        fake[1 + 4 + 2] = 0x35;
        fake[1 + 8 + 2] = 0x2B;
        fake[1 + 24 + 2] = 0x29;
        let entries = decode_keymap_09(&fake);
        assert_eq!(entries.len(), 126);
        assert_eq!(entries[1].label, "`");
        assert_eq!(entries[2].label, "Tab");
        assert_eq!(entries[6].label, "Esc");
    }

    #[test]
    fn safe_rmw_preserves_unmodified_bytes_in_0a() {
        let mut orig = vec![0u8; 42];
        orig[0] = 0x0A;
        orig[1] = 0x01;
        orig[2] = 0x08;
        orig[15] = 0xAA;
        orig[41] = 0x55;
        let lighting = KeyboardLighting {
            profile: 1,
            mode: 5,
            speed: 2,
            brightness: 4,
            direction: 1,
            color_index: 3,
            color: "#112233".into(),
        };
        let patched = patch_report_0a(&orig, &lighting);
        assert_eq!(patched[1], 5);
        assert_eq!(patched[2], 3);
        assert_eq!(patched[3], 2);
        assert_eq!(patched[4], 4);
        assert_eq!(patched[5], 1);
        assert_eq!(patched[15], 0xAA);
        assert_eq!(patched[41], 0x55);
    }

    #[test]
    fn live_readonly_keyboard_state_succeeds() {
        let tmp = std::env::temp_dir().join("redragon_cc_test_backups");
        let state = read_keyboard_state(0x258A, 0x002A, &tmp)
            .expect("Reading 258A:002A state should succeed");
        assert!(state.lighting.mode <= 18);
        assert_eq!(state.keymap.len(), 126);
        assert!(state.keymap.iter().any(|k| k.label == "Esc"));
        let _ = fs::remove_dir_all(tmp);
    }
}
