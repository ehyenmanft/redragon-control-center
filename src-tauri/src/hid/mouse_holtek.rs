use crate::hid::win_hid::{get_feature_report, set_feature_report};
use crate::models::{
    ButtonMapping, DpiStage, MacroStep, MouseConfig, MouseLighting, MouseProfile,
};
use std::thread;
use std::time::Duration;

const TABLE_LOW: [u8; 50] = [
    0x02, 0x04, 0x06, 0x08, 0x0b, 0x0d, 0x0f, 0x12, 0x14, 0x16,
    0x19, 0x1b, 0x1d, 0x20, 0x22, 0x24, 0x27, 0x29, 0x2b, 0x2e,
    0x30, 0x32, 0x34, 0x37, 0x39, 0x3b, 0x3e, 0x40, 0x42, 0x45,
    0x47, 0x49, 0x4c, 0x4e, 0x50, 0x53, 0x55, 0x57, 0x5a, 0x5c,
    0x5e, 0x61, 0x63, 0x65, 0x68, 0x6a, 0x6c, 0x6f, 0x71, 0x73,
];

const TABLE_HIGH: [u8; 11] = [
    0x3b, 0x3e, 0x40, 0x42, 0x45, 0x47, 0x49, 0x4c, 0x4e, 0x50, 0x53,
];

const BUTTON_NAMES: [&str; 11] = [
    "button_left",
    "button_right",
    "button_middle",
    "button_forward",
    "button_backward",
    "button_dpi_up",
    "button_dpi_down",
    "button_lightmode",
    "button_profile",
    "scroll_up",
    "scroll_down",
];

pub fn parse_hex_color(hex: &str) -> [u8; 3] {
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

pub fn encode_dpi_bytes(dpi: u32) -> [u8; 2] {
    let clamped = dpi.clamp(100, 12400);
    if clamped <= 5000 {
        let idx = ((clamped + 50) / 100).clamp(1, 50) as usize;
        [TABLE_LOW[idx - 1], 0x00]
    } else if clamped <= 7200 {
        let idx = (((clamped - 5200) + 100) / 200).clamp(0, 10) as usize;
        [TABLE_HIGH[idx], 0x01]
    } else {
        let scaled = (((clamped - 5200) * 89) / 7200 + 0x3B).clamp(0x3B, 0x94) as u8;
        [scaled, 0x01]
    }
}

pub fn decode_dpi_bytes(b0: u8, b1: u8) -> u32 {
    if b1 == 0x00 {
        let mut best_idx = 7usize; // default 800 DPI
        let mut best_diff = u8::MAX;
        for (i, &val) in TABLE_LOW.iter().enumerate() {
            let diff = val.abs_diff(b0);
            if diff < best_diff {
                best_diff = diff;
                best_idx = i;
            }
        }
        ((best_idx as u32) + 1) * 100
    } else if b1 == 0x02 && b0 == 0x30 {
        // Factory M607 bytecode for 7200 DPI
        7200
    } else if b1 == 0x01 && b0 <= 0x53 {
        let mut best_idx = 0usize;
        let mut best_diff = u8::MAX;
        for (i, &val) in TABLE_HIGH.iter().enumerate() {
            let diff = val.abs_diff(b0);
            if diff < best_diff {
                best_diff = diff;
                best_idx = i;
            }
        }
        5200 + (best_idx as u32) * 200
    } else {
        let delta = (b0.saturating_sub(0x3B)) as u32;
        ((delta * 7200) / 89 + 5200).clamp(7200, 12400)
    }
}

pub fn encode_lightmode(mode: &str) -> [u8; 2] {
    match mode {
        "off" => [0x00, 0x00],
        "breathing_rainbow" => [0x01, 0x01],
        "static" => [0x01, 0x02],
        "breathing" => [0x01, 0x04],
        "rainbow" => [0x01, 0x08],
        "flashing" => [0x01, 0x10],
        "wave" => [0x02, 0x00],
        "reactive_button" => [0x03, 0x00],
        "random" => [0x04, 0x00],
        "alternating" => [0x06, 0x00],
        "reactive" => [0x07, 0x00],
        _ => [0x01, 0x02],
    }
}

pub fn decode_lightmode(b0: u8, b1: u8) -> &'static str {
    match [b0, b1] {
        [0x00, 0x00] => "off",
        [0x01, 0x01] => "breathing_rainbow",
        [0x01, 0x02] => "static",
        [0x01, 0x04] => "breathing",
        [0x01, 0x08] => "rainbow",
        [0x01, 0x10] => "flashing",
        [0x02, 0x00] => "wave",
        [0x03, 0x00] => "reactive_button",
        [0x04, 0x00] => "random",
        [0x06, 0x00] => "alternating",
        [0x07, 0x00] => "reactive",
        _ => "static",
    }
}

pub fn encode_report_rate(hz: u16) -> u8 {
    match hz {
        1000 => 0x01,
        500 => 0x02,
        250 => 0x04,
        125 => 0x08,
        _ => 0x01,
    }
}

pub fn decode_report_rate(byte: u8) -> u16 {
    match byte {
        0x01 => 1000,
        0x02 => 500,
        0x04 => 250,
        0x08 => 125,
        _ => 1000,
    }
}

pub fn hid_usage_from_key_name(name: &str) -> Option<u8> {
    let key = name.trim();
    match key.to_ascii_lowercase().as_str() {
        "a" => Some(0x04), "b" => Some(0x05), "c" => Some(0x06), "d" => Some(0x07),
        "e" => Some(0x08), "f" => Some(0x09), "g" => Some(0x0a), "h" => Some(0x0b),
        "i" => Some(0x0c), "j" => Some(0x0d), "k" => Some(0x0e), "l" => Some(0x0f),
        "m" => Some(0x10), "n" => Some(0x11), "o" => Some(0x12), "p" => Some(0x13),
        "q" => Some(0x14), "r" => Some(0x15), "s" => Some(0x16), "t" => Some(0x17),
        "u" => Some(0x18), "v" => Some(0x19), "w" => Some(0x1a), "x" => Some(0x1b),
        "y" => Some(0x1c), "z" => Some(0x1d),
        "1" => Some(0x1e), "2" => Some(0x1f), "3" => Some(0x20), "4" => Some(0x21),
        "5" => Some(0x22), "6" => Some(0x23), "7" => Some(0x24), "8" => Some(0x25),
        "9" => Some(0x26), "0" => Some(0x27),
        "enter" | "return" => Some(0x28),
        "esc" | "escape" => Some(0x29),
        "backspace" => Some(0x2a),
        "tab" => Some(0x2b),
        "space" => Some(0x2c),
        "-" | "minus" => Some(0x2d),
        "=" | "equal" => Some(0x2e),
        "[" | "lbracket" => Some(0x2f),
        "]" | "rbracket" => Some(0x30),
        "\\" | "backslash" => Some(0x31),
        ";" | "semicolon" => Some(0x33),
        "'" | "quote" => Some(0x34),
        "`" | "grave" => Some(0x35),
        "," | "comma" => Some(0x36),
        "." | "period" => Some(0x37),
        "/" | "slash" => Some(0x38),
        "capslock" => Some(0x39),
        "f1" => Some(0x3a), "f2" => Some(0x3b), "f3" => Some(0x3c), "f4" => Some(0x3d),
        "f5" => Some(0x3e), "f6" => Some(0x3f), "f7" => Some(0x40), "f8" => Some(0x41),
        "f9" => Some(0x42), "f10" => Some(0x43), "f11" => Some(0x44), "f12" => Some(0x45),
        "prtsc" | "printscreen" => Some(0x46),
        "scrlk" | "scrolllock" => Some(0x47),
        "pause" => Some(0x48),
        "insert" => Some(0x49),
        "home" => Some(0x4a),
        "pageup" | "pgup" => Some(0x4b),
        "delete" | "del" => Some(0x4c),
        "end" => Some(0x4d),
        "pagedown" | "pgdn" => Some(0x4e),
        "right" | "arrowright" => Some(0x4f),
        "left" | "arrowleft" => Some(0x50),
        "down" | "arrowdown" => Some(0x51),
        "up" | "arrowup" => Some(0x52),
        "numlock" => Some(0x53),
        "lctrl" | "ctrl" | "controlleft" => Some(0xe0),
        "lshift" | "shift" | "shiftleft" => Some(0xe1),
        "lalt" | "alt" | "altleft" => Some(0xe2),
        "lwin" | "super" | "metaleft" => Some(0xe3),
        "rctrl" | "controlright" => Some(0xe4),
        "rshift" | "shiftright" => Some(0xe5),
        "ralt" | "altright" => Some(0xe6),
        "rwin" | "metaright" => Some(0xe7),
        _ => None,
    }
}

fn key_name_from_hid_usage(code: u8) -> &'static str {
    match code {
        0x04 => "a", 0x05 => "b", 0x06 => "c", 0x07 => "d", 0x08 => "e", 0x09 => "f",
        0x0a => "g", 0x0b => "h", 0x0c => "i", 0x0d => "j", 0x0e => "k", 0x0f => "l",
        0x10 => "m", 0x11 => "n", 0x12 => "o", 0x13 => "p", 0x14 => "q", 0x15 => "r",
        0x16 => "s", 0x17 => "t", 0x18 => "u", 0x19 => "v", 0x1a => "w", 0x1b => "x",
        0x1c => "y", 0x1d => "z",
        0x1e => "1", 0x1f => "2", 0x20 => "3", 0x21 => "4", 0x22 => "5",
        0x23 => "6", 0x24 => "7", 0x25 => "8", 0x26 => "9", 0x27 => "0",
        0x28 => "Enter", 0x29 => "Esc", 0x2a => "Backspace", 0x2b => "Tab", 0x2c => "Space",
        0x3a => "F1", 0x3b => "F2", 0x3c => "F3", 0x3d => "F4", 0x3e => "F5", 0x3f => "F6",
        0x40 => "F7", 0x41 => "F8", 0x42 => "F9", 0x43 => "F10", 0x44 => "F11", 0x45 => "F12",
        _ => "a",
    }
}

pub fn encode_button_mapping(mapping: &ButtonMapping) -> [u8; 4] {
    match mapping.action_type.as_str() {
        "raw" => {
            let clean = mapping.value.trim().trim_start_matches("0x").trim_start_matches("0X");
            if clean.len() == 8 {
                if let (Ok(b0), Ok(b1), Ok(b2), Ok(b3)) = (
                    u8::from_str_radix(&clean[0..2], 16),
                    u8::from_str_radix(&clean[2..4], 16),
                    u8::from_str_radix(&clean[4..6], 16),
                    u8::from_str_radix(&clean[6..8], 16),
                ) {
                    return [b0, b1, b2, b3];
                }
            }
            [0x00, 0x00, 0x00, 0x00]
        }
        "key" => {
            let code = hid_usage_from_key_name(&mapping.value).unwrap_or(0x04);
            [0x8F, mapping.modifiers, code, 0x00]
        }
        "fire" => {
            let kc = match mapping.value.as_str() {
                "mouse_right" | "right" => 0x82,
                "mouse_middle" | "middle" => 0x83,
                "mouse_backward" | "backward" => 0x84,
                "mouse_forward" | "forward" => 0x85,
                _ => 0x81,
            };
            [0x99, kc, mapping.fire_repeats.max(1), mapping.fire_delay]
        }
        "macro" => {
            let slot_idx = mapping.macro_slot.saturating_sub(1).min(14);
            let rep = mapping.macro_repeats.max(1).to_le_bytes();
            [0x90, slot_idx, rep[0], rep[1]]
        }
        "none" => [0x00, 0x00, 0x00, 0x00],
        _ => match mapping.value.as_str() {
            "left" => [0x81, 0x00, 0x00, 0x00],
            "right" => [0x82, 0x00, 0x00, 0x00],
            "middle" => [0x83, 0x00, 0x00, 0x00],
            "backward" => [0x84, 0x00, 0x00, 0x00],
            "forward" => [0x85, 0x00, 0x00, 0x00],
            "dpi-cycle" => [0x88, 0x00, 0x00, 0x00],
            "dpi-" => [0x89, 0x00, 0x00, 0x00],
            "dpi+" => [0x8A, 0x00, 0x00, 0x00],
            "scroll_up" => [0x8B, 0x00, 0x00, 0x00],
            "scroll_down" => [0x8C, 0x00, 0x00, 0x00],
            "profile_switch" => [0x8D, 0x00, 0x00, 0x00],
            "profile+" => [0x94, 0x00, 0x00, 0x00],
            "profile-" => [0x95, 0x00, 0x00, 0x00],
            "report_rate+" => [0x97, 0x00, 0x00, 0x00],
            "report_rate-" => [0x98, 0x00, 0x00, 0x00],
            "dpi_led_toggle" => [0x9B, 0x01, 0x00, 0x00],
            "reset_settings" => [0x9B, 0x02, 0x00, 0x00],
            "led_mode_switch" => [0x9B, 0x04, 0x00, 0x00],
            "media_play" => [0x8E, 0x01, 0xCD, 0x00],
            "media_stop" => [0x8E, 0x01, 0xB7, 0x00],
            "media_previous" => [0x8E, 0x01, 0xB6, 0x00],
            "media_next" => [0x8E, 0x01, 0xB5, 0x00],
            "media_volume_up" => [0x8E, 0x01, 0xE9, 0x00],
            "media_volume_down" => [0x8E, 0x01, 0xEA, 0x00],
            "media_mute" => [0x8E, 0x01, 0xE2, 0x00],
            "compatibility_cut" => [0x8E, 0x01, 0xFF, 0x11],
            "compatibility_copy" => [0x8E, 0x01, 0xFF, 0x12],
            "compatibility_paste" => [0x8E, 0x01, 0xFF, 0x13],
            "compatibility_select_all" => [0x8E, 0x01, 0xFF, 0x14],
            "compatibility_find" => [0x8E, 0x01, 0xFF, 0x15],
            "compatibility_save" => [0x8E, 0x01, 0xFF, 0x18],
            "compatibility_show_desktop" => [0x8E, 0x01, 0xFF, 0x1D],
            "compatibility_open_explorer" => [0x8E, 0x01, 0xFF, 0x1B],
            "compatibility_browser_home" => [0x8E, 0x01, 0xFF, 0x1F],
            _ => [0x81, 0x00, 0x00, 0x00],
        },
    }
}

pub fn decode_button_mapping(button_index: usize, b: [u8; 4]) -> ButtonMapping {
    let button_name = BUTTON_NAMES.get(button_index).copied().unwrap_or("button").to_string();
    let mut m = ButtonMapping {
        button_index,
        button_name,
        action_type: "mouse".to_string(),
        value: "left".to_string(),
        modifiers: 0,
        fire_repeats: 3,
        fire_delay: 20,
        macro_slot: 1,
        macro_repeats: 1,
    };

    match b {
        [0x00, 0x00, 0x00, 0x00] => {
            m.action_type = "none".into();
            m.value = "none".into();
        }
        [0x81, 0x00, 0x00, 0x00] => { m.action_type = "mouse".into(); m.value = "left".into(); }
        [0x82, 0x00, 0x00, 0x00] => { m.action_type = "mouse".into(); m.value = "right".into(); }
        [0x83, 0x00, 0x00, 0x00] => { m.action_type = "mouse".into(); m.value = "middle".into(); }
        [0x84, 0x00, 0x00, 0x00] => { m.action_type = "mouse".into(); m.value = "backward".into(); }
        [0x85, 0x00, 0x00, 0x00] => { m.action_type = "mouse".into(); m.value = "forward".into(); }
        [0x8B, 0x00, 0x00, 0x00] => { m.action_type = "mouse".into(); m.value = "scroll_up".into(); }
        [0x8C, 0x00, 0x00, 0x00] => { m.action_type = "mouse".into(); m.value = "scroll_down".into(); }
        [0x88, 0x00, 0x00, 0x00] => { m.action_type = "special".into(); m.value = "dpi-cycle".into(); }
        [0x89, 0x00, 0x00, 0x00] => { m.action_type = "special".into(); m.value = "dpi-".into(); }
        [0x8A, 0x00, 0x00, 0x00] => { m.action_type = "special".into(); m.value = "dpi+".into(); }
        [0x8D, 0x00, 0x00, 0x00] => { m.action_type = "special".into(); m.value = "profile_switch".into(); }
        [0x94, 0x00, 0x00, 0x00] => { m.action_type = "special".into(); m.value = "profile+".into(); }
        [0x95, 0x00, 0x00, 0x00] => { m.action_type = "special".into(); m.value = "profile-".into(); }
        [0x97, 0x00, 0x00, 0x00] => { m.action_type = "special".into(); m.value = "report_rate+".into(); }
        [0x98, 0x00, 0x00, 0x00] => { m.action_type = "special".into(); m.value = "report_rate-".into(); }
        [0x9B, 0x01, 0x00, 0x00] => { m.action_type = "special".into(); m.value = "dpi_led_toggle".into(); }
        [0x9B, 0x02, 0x00, 0x00] => { m.action_type = "special".into(); m.value = "reset_settings".into(); }
        [0x9B, 0x04, 0x00, 0x00] => { m.action_type = "special".into(); m.value = "led_mode_switch".into(); }
        [0x8E, 0x01, 0xCD, 0x00] => { m.action_type = "media".into(); m.value = "media_play".into(); }
        [0x8E, 0x01, 0xB7, 0x00] => { m.action_type = "media".into(); m.value = "media_stop".into(); }
        [0x8E, 0x01, 0xB6, 0x00] => { m.action_type = "media".into(); m.value = "media_previous".into(); }
        [0x8E, 0x01, 0xB5, 0x00] => { m.action_type = "media".into(); m.value = "media_next".into(); }
        [0x8E, 0x01, 0xE9, 0x00] => { m.action_type = "media".into(); m.value = "media_volume_up".into(); }
        [0x8E, 0x01, 0xEA, 0x00] => { m.action_type = "media".into(); m.value = "media_volume_down".into(); }
        [0x8E, 0x01, 0xE2, 0x00] => { m.action_type = "media".into(); m.value = "media_mute".into(); }
        [0x8E, 0x01, 0xFF, 0x11] => { m.action_type = "media".into(); m.value = "compatibility_cut".into(); }
        [0x8E, 0x01, 0xFF, 0x12] => { m.action_type = "media".into(); m.value = "compatibility_copy".into(); }
        [0x8E, 0x01, 0xFF, 0x13] => { m.action_type = "media".into(); m.value = "compatibility_paste".into(); }
        [0x8E, 0x01, 0xFF, 0x1D] => { m.action_type = "media".into(); m.value = "compatibility_show_desktop".into(); }
        [0x8F, mods, code, 0x00] => {
            m.action_type = "key".into();
            m.modifiers = mods;
            m.value = key_name_from_hid_usage(code).to_string();
        }
        [0x99, kc, reps, delay] => {
            m.action_type = "fire".into();
            m.value = match kc {
                0x82 => "mouse_right",
                0x83 => "mouse_middle",
                0x84 => "mouse_backward",
                0x85 => "mouse_forward",
                _ => "mouse_left",
            }
            .to_string();
            m.fire_repeats = reps.max(1);
            m.fire_delay = delay;
        }
        [0x90, slot_idx, r0, r1] => {
            m.action_type = "macro".into();
            m.macro_slot = (slot_idx + 1).min(15);
            m.macro_repeats = u16::from_le_bytes([r0, r1]).max(1);
            m.value = format!("macro{}", m.macro_slot);
        }
        other => {
            m.action_type = "raw".into();
            m.value = format!(
                "0x{:02X}{:02X}{:02X}{:02X}",
                other[0], other[1], other[2], other[3]
            );
        }
    }
    m
}

fn write_pkt(path: &str, feat_len: usize, addr: u16, data: &[u8]) -> Result<(), String> {
    let mut pkt = [0u8; 16];
    pkt[0] = 0x02;
    pkt[1] = 0xF3;
    pkt[2] = (addr & 0xFF) as u8;
    pkt[3] = (addr >> 8) as u8;
    pkt[4] = data.len() as u8;
    let copy_len = data.len().min(8);
    pkt[8..8 + copy_len].copy_from_slice(&data[..copy_len]);
    set_feature_report(path, &pkt, feat_len)
}

fn send_cmd(path: &str, feat_len: usize, bytes: [u8; 4]) -> Result<(), String> {
    let mut pkt = [0u8; 16];
    pkt[..4].copy_from_slice(&bytes);
    set_feature_report(path, &pkt, feat_len)
}

fn read_mem(path: &str, feat_len: usize, addr: u16, len: u8) -> Result<[u8; 8], String> {
    let mut pkt = [0u8; 16];
    pkt[0] = 0x02;
    pkt[1] = 0xF2;
    pkt[2] = (addr & 0xFF) as u8;
    pkt[3] = (addr >> 8) as u8;
    pkt[4] = len;
    set_feature_report(path, &pkt, feat_len)?;
    thread::sleep(Duration::from_millis(3));
    let resp = get_feature_report(path, 0x02, feat_len.max(16))?;
    if resp.len() < 16 {
        return Err("Mouse HID response too short".to_string());
    }
    let mut out = [0u8; 8];
    out.copy_from_slice(&resp[8..16]);
    Ok(out)
}

pub fn switch_profile(path: &str, feat_len: usize, profile: u8) -> Result<(), String> {
    let p = profile.min(4);
    send_cmd(path, feat_len, [0x02, 0xF5, 0x00, 0x00])?;
    write_pkt(path, feat_len, 0x002C, &[p, 0x00])?;
    for arg in [0x01u8, 0x08, 0x04, 0x02, 0x08] {
        send_cmd(path, feat_len, [0x02, 0xF1, 0x02, arg])?;
    }
    send_cmd(path, feat_len, [0x02, 0xF5, 0x01, 0x00])?;
    thread::sleep(Duration::from_millis(20));
    Ok(())
}

pub fn apply_lighting_quick(
    path: &str,
    feat_len: usize,
    profile: u8,
    lighting: &MouseLighting,
) -> Result<(), String> {
    let p = profile.min(4);
    let rgb = parse_hex_color(&lighting.color);
    let lm = encode_lightmode(&lighting.mode);
    let speed = lighting.speed.clamp(1, 8);
    let brightness = lighting.brightness.clamp(1, 3);

    let color_addr = 0x0449 + (8 * p as u16);
    let bright_addr = 0x044F + (8 * p as u16);

    send_cmd(path, feat_len, [0x02, 0xF5, 0x00, 0x00])?;
    write_pkt(
        path,
        feat_len,
        color_addr,
        &[rgb[0], rgb[1], rgb[2], lm[0], speed, lm[1]],
    )?;
    write_pkt(path, feat_len, bright_addr, &[brightness])?;
    write_pkt(path, feat_len, 0x002C, &[p, 0x00])?;
    for arg in [0x04u8, 0x01, 0x02, 0x08] {
        send_cmd(path, feat_len, [0x02, 0xF1, 0x02, arg])?;
    }
    send_cmd(path, feat_len, [0x02, 0xF5, 0x01, 0x00])?;
    thread::sleep(Duration::from_millis(20));
    Ok(())
}

pub fn set_active_dpi_stage(
    path: &str,
    feat_len: usize,
    profile: u8,
    stage: u8,
) -> Result<(), String> {
    const DPI_INDEX_ADDRS: [u16; 5] = [0x0042, 0x0102, 0x01B2, 0x0262, 0x0312];
    let p = profile.min(4);
    let s = stage.min(4);
    send_cmd(path, feat_len, [0x02, 0xF5, 0x00, 0x00])?;
    write_pkt(path, feat_len, DPI_INDEX_ADDRS[p as usize], &[s, 0x00])?;
    write_pkt(path, feat_len, 0x002C, &[p, 0x00])?;
    for arg in [0x02u8, 0x10, 0x01, 0x08] {
        send_cmd(path, feat_len, [0x02, 0xF1, 0x02, arg])?;
    }
    send_cmd(path, feat_len, [0x02, 0xF5, 0x01, 0x00])?;
    thread::sleep(Duration::from_millis(20));
    Ok(())
}

pub fn apply_full_config(path: &str, feat_len: usize, config: &MouseConfig) -> Result<(), String> {
    send_cmd(path, feat_len, [0x02, 0xF5, 0x00, 0x00])?;
    write_pkt(path, feat_len, 0x003E, &[0x00, 0x00])?;
    write_pkt(path, feat_len, 0x0446, &[0x00, 0x00])?;

    for i in 0..5 {
        let p = config.profiles.get(i).unwrap_or(&config.profiles[0]);
        let rgb = parse_hex_color(&p.lighting.color);
        let lm = encode_lightmode(&p.lighting.mode);
        let speed = p.lighting.speed.clamp(1, 8);
        let bright = p.lighting.brightness.clamp(1, 3);
        let base = 0x0449u16 + (8 * i as u16);
        write_pkt(path, feat_len, base, &[rgb[0], rgb[1], rgb[2], lm[0], speed, lm[1]])?;
        write_pkt(path, feat_len, base + 6, &[bright])?;
    }

    let rr = |idx: usize| -> u8 {
        encode_report_rate(config.profiles.get(idx).map(|p| p.polling_rate).unwrap_or(1000))
    };
    write_pkt(path, feat_len, 0x0032, &[rr(0), 0x00, rr(1), 0x00, rr(2), 0x00])?;
    write_pkt(path, feat_len, 0x0038, &[rr(3), 0x00, rr(4), 0x00])?;

    let mut scroll_pkt = [0u8; 64];
    scroll_pkt[0] = 0x03;
    scroll_pkt[1] = 0xF3;
    scroll_pkt[2] = 0x20;
    scroll_pkt[4] = 0x0A;
    for i in 0..5 {
        let sp = config
            .profiles
            .get(i)
            .map(|p| p.scroll_speed.clamp(1, 63))
            .unwrap_or(3);
        scroll_pkt[8 + (2 * i)] = sp;
    }
    set_feature_report(path, &scroll_pkt, feat_len)?;

    const DPI_INDEX_ADDRS: [u16; 5] = [0x0042, 0x0102, 0x01B2, 0x0262, 0x0312];
    for i in 0..5 {
        let stage_idx = config
            .profiles
            .get(i)
            .map(|p| p.active_dpi_stage.min(4))
            .unwrap_or(0);
        write_pkt(path, feat_len, DPI_INDEX_ADDRS[i], &[stage_idx, 0x00])?;
    }
    send_cmd(path, feat_len, [0x02, 0xF1, 0x02, 0x02])?;
    send_cmd(path, feat_len, [0x02, 0xF1, 0x02, 0x10])?;

    const PROFILE_DPI_BASES: [u16; 5] = [0x0044, 0x0104, 0x01B4, 0x0264, 0x0314];
    for p_idx in 0..5 {
        let profile = config.profiles.get(p_idx).unwrap_or(&config.profiles[0]);
        for lvl in 0..5 {
            let stage = profile.dpi_stages.get(lvl);
            let enabled = stage.map(|s| if s.enabled { 1u8 } else { 0u8 }).unwrap_or(1);
            let code = encode_dpi_bytes(stage.map(|s| s.dpi).unwrap_or(800));
            let addr = PROFILE_DPI_BASES[p_idx] + (lvl as u16 * 6);
            write_pkt(path, feat_len, addr, &[enabled, code[0], code[1], code[0], code[1]])?;
        }
    }

    // Matches M607 data.cpp rows 32..34 before keymaps
    send_cmd(path, feat_len, [0x02, 0xF1, 0x02, 0x10])?;
    write_pkt(path, feat_len, 0x002C, &[0x00, 0x00])?;
    send_cmd(path, feat_len, [0x02, 0xF1, 0x02, 0x01])?;

    const BTN_OFFSETS: [u16; 11] = [
        0x0082, 0x0086, 0x008A, 0x008E, 0x0092, 0x0096, 0x009A, 0x009E, 0x00A2, 0x00AA, 0x00AE,
    ];
    const PROFILE_BASE_DELTAS: [u16; 5] = [0x0000, 0x00C0, 0x0170, 0x0220, 0x02D0];

    for p_idx in 0..5 {
        let profile = config.profiles.get(p_idx).unwrap_or(&config.profiles[0]);
        for b_idx in 0..11 {
            let addr = BTN_OFFSETS[b_idx] + PROFILE_BASE_DELTAS[p_idx];
            let encoded = profile
                .buttons
                .iter()
                .find(|b| b.button_index == b_idx)
                .map(encode_button_mapping)
                .unwrap_or([0x00, 0x00, 0x00, 0x00]);
            write_pkt(path, feat_len, addr, &encoded)?;
        }
    }

    write_pkt(path, feat_len, 0x002C, &[config.active_profile.min(4), 0x00])?;
    for arg in [0x04u8, 0x01, 0x02, 0x08] {
        send_cmd(path, feat_len, [0x02, 0xF1, 0x02, arg])?;
    }
    send_cmd(path, feat_len, [0x02, 0xF5, 0x01, 0x00])?;
    thread::sleep(Duration::from_millis(25));
    Ok(())
}

pub fn read_mouse_config(
    path: &str,
    feat_len: usize,
    fallback: &MouseConfig,
) -> Result<MouseConfig, String> {
    const DPI_INDEX_ADDRS: [u16; 5] = [0x0042, 0x0102, 0x01B2, 0x0262, 0x0312];
    const PROFILE_DPI_BASES: [u16; 5] = [0x0044, 0x0104, 0x01B4, 0x0264, 0x0314];
    const BTN_OFFSETS: [u16; 11] = [
        0x0082, 0x0086, 0x008A, 0x008E, 0x0092, 0x0096, 0x009A, 0x009E, 0x00A2, 0x00AA, 0x00AE,
    ];
    const PROFILE_BASE_DELTAS: [u16; 5] = [0x0000, 0x00C0, 0x0170, 0x0220, 0x02D0];

    send_cmd(path, feat_len, [0x02, 0xF5, 0x00, 0x00])?;

    let prof_bytes = read_mem(path, feat_len, 0x002C, 2)?;
    let active_profile = prof_bytes[0].min(4);

    let rr_low = read_mem(path, feat_len, 0x0032, 6)?;
    let rr_high = read_mem(path, feat_len, 0x0038, 4)?;
    let poll_rates = [
        decode_report_rate(rr_low[0]),
        decode_report_rate(rr_low[2]),
        decode_report_rate(rr_low[4]),
        decode_report_rate(rr_high[0]),
        decode_report_rate(rr_high[2]),
    ];

    let mut profiles = Vec::with_capacity(5);
    for p_idx in 0..5 {
        let base_profile = fallback
            .profiles
            .get(p_idx)
            .cloned()
            .unwrap_or_else(|| MouseProfile::default_with_index(p_idx));

        let led_bytes = read_mem(path, feat_len, 0x0449 + (8 * p_idx as u16), 8)?;
        let lighting = MouseLighting {
            mode: decode_lightmode(led_bytes[3], led_bytes[5]).to_string(),
            color: format!("#{:02X}{:02X}{:02X}", led_bytes[0], led_bytes[1], led_bytes[2]),
            speed: led_bytes[4].clamp(1, 8),
            brightness: led_bytes[6].clamp(1, 3),
        };

        let dpi_idx_bytes = read_mem(path, feat_len, DPI_INDEX_ADDRS[p_idx], 2)?;
        let active_dpi_stage = dpi_idx_bytes[0].min(4);

        let mut dpi_stages = Vec::with_capacity(5);
        for lvl in 0..5 {
            let addr = PROFILE_DPI_BASES[p_idx] + (lvl as u16 * 6);
            let db = read_mem(path, feat_len, addr, 5)?;
            let fallback_color = base_profile
                .dpi_stages
                .get(lvl)
                .map(|s| s.color.clone())
                .unwrap_or_else(|| "#E61E2A".to_string());
            dpi_stages.push(DpiStage {
                enabled: db[0] != 0,
                dpi: decode_dpi_bytes(db[1], db[2]),
                color: fallback_color,
            });
        }

        let mut buttons = Vec::with_capacity(11);
        for b_idx in 0..11 {
            let addr = BTN_OFFSETS[b_idx] + PROFILE_BASE_DELTAS[p_idx];
            let bb = read_mem(path, feat_len, addr, 4)?;
            buttons.push(decode_button_mapping(b_idx, [bb[0], bb[1], bb[2], bb[3]]));
        }

        profiles.push(MouseProfile {
            name: base_profile.name,
            polling_rate: poll_rates[p_idx],
            scroll_speed: base_profile.scroll_speed,
            active_dpi_stage,
            dpi_stages,
            lighting,
            buttons,
        });
    }

    let _ = send_cmd(path, feat_len, [0x02, 0xF5, 0x01, 0x00]);

    Ok(MouseConfig {
        active_profile,
        profiles,
    })
}

pub fn encode_macro_buffer(slot: u8, steps: &[MacroStep]) -> [u8; 256] {
    let mut buf = [0u8; 256];
    let slot_idx = slot.saturating_sub(1).min(14) as u16;
    // Verified M607 macro table: slot 1 = 0x0478, slot 2 = 0x0540, ..., stride = 0x00C8 (200 bytes)
    let mem_addr = 0x0478u16 + (slot_idx * 0x00C8u16);
    buf[0] = 0x04;
    buf[1] = 0xF3;
    buf[2] = (mem_addr & 0xFF) as u8;
    buf[3] = (mem_addr >> 8) as u8;
    buf[4] = 0xC8;

    let mut offset = 8usize;
    for step in steps {
        if offset > 212 {
            break;
        }
        match step.kind.as_str() {
            "key_down" => {
                if let Some(kc) = hid_usage_from_key_name(&step.target) {
                    buf[offset] = 0x84;
                    buf[offset + 1] = kc;
                    offset += 3;
                }
            }
            "key_up" => {
                if let Some(kc) = hid_usage_from_key_name(&step.target) {
                    buf[offset] = 0x04;
                    buf[offset + 1] = kc;
                    offset += 3;
                }
            }
            "mouse_down" => {
                let code = match step.target.as_str() {
                    "mouse_right" | "right" => 0x82,
                    "mouse_middle" | "middle" => 0x83,
                    "mouse_backward" | "backward" => 0x84,
                    "mouse_forward" | "forward" => 0x85,
                    _ => 0x81,
                };
                buf[offset] = code;
                offset += 3;
            }
            "mouse_up" => {
                let code = match step.target.as_str() {
                    "mouse_right" | "right" => 0x02,
                    "mouse_middle" | "middle" => 0x03,
                    "mouse_backward" | "backward" => 0x04,
                    "mouse_forward" | "forward" => 0x05,
                    _ => 0x01,
                };
                buf[offset] = code;
                offset += 3;
            }
            "delay" => {
                let mut rem = step.delay_ms.max(1);
                while rem > 0 && offset <= 212 {
                    let chunk = rem.min(255) as u8;
                    buf[offset] = 0x06;
                    buf[offset + 1] = chunk;
                    offset += 3;
                    rem -= chunk as u32;
                }
            }
            _ => {}
        }
    }
    buf
}

pub fn write_macro_slot(
    path: &str,
    feat_len: usize,
    slot: u8,
    steps: &[MacroStep],
) -> Result<(), String> {
    if !(1..=15).contains(&slot) {
        return Err("Macro slot must be between 1 and 15".to_string());
    }
    let macro_buf = encode_macro_buffer(slot, steps);
    send_cmd(path, feat_len, [0x02, 0xF5, 0x00, 0x00])?;
    set_feature_report(path, &macro_buf, feat_len)?;
    send_cmd(path, feat_len, [0x02, 0xF1, 0x02, 0x04])?;
    send_cmd(path, feat_len, [0x02, 0xF5, 0x01, 0x00])?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::hid::device_db::{scan_redragon_devices, ProtocolFamily};
    use crate::models::AppState;

    #[test]
    fn dpi_bytecode_matches_m607_table_and_roundtrips() {
        assert_eq!(encode_dpi_bytes(100), [0x02, 0x00]);
        assert_eq!(encode_dpi_bytes(800), [0x12, 0x00]);
        assert_eq!(encode_dpi_bytes(1300), [0x1d, 0x00]);
        assert_eq!(encode_dpi_bytes(1600), [0x24, 0x00]);
        assert_eq!(encode_dpi_bytes(5000), [0x73, 0x00]);
        assert_eq!(encode_dpi_bytes(5200), [0x3b, 0x01]);
        assert_eq!(encode_dpi_bytes(7200), [0x53, 0x01]);

        assert_eq!(decode_dpi_bytes(0x1d, 0x00), 1300);
        assert_eq!(decode_dpi_bytes(0x2b, 0x00), 1900);
        assert_eq!(decode_dpi_bytes(0x53, 0x01), 7200);
        assert_eq!(decode_dpi_bytes(0x30, 0x02), 7200);
    }

    #[test]
    fn lightmode_and_report_rate_encodings_are_exact() {
        assert_eq!(encode_lightmode("off"), [0x00, 0x00]);
        assert_eq!(encode_lightmode("static"), [0x01, 0x02]);
        assert_eq!(encode_lightmode("breathing"), [0x01, 0x04]);
        assert_eq!(encode_lightmode("rainbow"), [0x01, 0x08]);
        assert_eq!(encode_lightmode("wave"), [0x02, 0x00]);
        assert_eq!(decode_lightmode(0x01, 0x04), "breathing");
        assert_eq!(decode_lightmode(0x07, 0x00), "reactive");
        assert_eq!(encode_report_rate(125), 0x08);
        assert_eq!(encode_report_rate(250), 0x04);
        assert_eq!(encode_report_rate(500), 0x02);
        assert_eq!(encode_report_rate(1000), 0x01);
        assert_eq!(decode_report_rate(0x02), 500);
    }

    #[test]
    fn button_and_macro_encodings_use_verified_addresses() {
        let map = ButtonMapping {
            button_index: 3,
            button_name: "button_forward".into(),
            action_type: "key".into(),
            value: "c".into(),
            modifiers: 1,
            fire_repeats: 3,
            fire_delay: 20,
            macro_slot: 1,
            macro_repeats: 1,
        };
        let encoded = encode_button_mapping(&map);
        assert_eq!(encoded, [0x8F, 0x01, 0x06, 0x00]);
        let decoded = decode_button_mapping(3, encoded);
        assert_eq!(decoded.action_type, "key");
        assert_eq!(decoded.modifiers, 1);
        assert_eq!(decoded.value, "c");

        let steps = vec![
            MacroStep { kind: "key_down".into(), target: "a".into(), delay_ms: 0 },
            MacroStep { kind: "delay".into(), target: "".into(), delay_ms: 25 },
            MacroStep { kind: "key_up".into(), target: "a".into(), delay_ms: 0 },
        ];
        let buf1 = encode_macro_buffer(1, &steps);
        assert_eq!(&buf1[0..5], &[0x04, 0xF3, 0x78, 0x04, 0xC8]);
        assert_eq!(&buf1[8..17], &[0x84, 0x04, 0x00, 0x06, 25, 0x00, 0x04, 0x04, 0x00]);

        let buf2 = encode_macro_buffer(2, &steps);
        assert_eq!(&buf2[0..5], &[0x04, 0xF3, 0x40, 0x05, 0xC8]);
    }

    #[test]
    fn live_read_mouse_config_succeeds() {
        let devs = scan_redragon_devices().expect("scan should succeed");
        let mouse = devs
            .into_iter()
            .find(|d| d.protocol == ProtocolFamily::HoltekMouse)
            .expect("connected Holtek mouse required");
        let iface = mouse
            .interfaces
            .into_iter()
            .find(|i| i.usage_page >= 0xFF00 && i.feature_len > 0)
            .expect("vendor interface required");

        let fallback = AppState::default().mouse;
        let live = read_mouse_config(&iface.path, iface.feature_len as usize, &fallback)
            .expect("live read_mouse_config should succeed");
        assert_eq!(live.profiles.len(), 5);
        assert!(live.active_profile <= 4);
        assert!(live.profiles[0].dpi_stages[0].dpi >= 100);
        assert_eq!(live.profiles[0].buttons.len(), 11);
        assert!(live.profiles[0].active_dpi_stage <= 4);
    }
}
