use crate::models::{GameModeConfig, MacroStep};
use std::collections::BTreeSet;
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::Duration;
use windows_sys::Win32::Foundation::{CloseHandle, LPARAM, LRESULT, WPARAM};
use windows_sys::Win32::System::Diagnostics::ToolHelp::{
    CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS,
};
use windows_sys::Win32::System::Registry::{
    RegCloseKey, RegDeleteValueW, RegOpenKeyExW, RegQueryValueExW, RegSetValueExW, HKEY_CURRENT_USER,
    KEY_READ, KEY_WRITE, REG_SZ,
};
use windows_sys::Win32::System::Threading::{
    OpenProcess, QueryFullProcessImageNameW, PROCESS_QUERY_LIMITED_INFORMATION,
};
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
    GetAsyncKeyState, SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, INPUT_MOUSE, KEYBDINPUT,
    KEYEVENTF_KEYUP, MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP, MOUSEEVENTF_MIDDLEDOWN,
    MOUSEEVENTF_MIDDLEUP, MOUSEEVENTF_RIGHTDOWN, MOUSEEVENTF_RIGHTUP, MOUSEINPUT, VK_F4,
    VK_LWIN, VK_MENU, VK_RWIN, VK_TAB,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    CallNextHookEx, DispatchMessageW, GetForegroundWindow, GetMessageW,
    GetWindowThreadProcessId, SetWindowsHookExW, TranslateMessage, KBDLLHOOKSTRUCT, MSG,
    WH_KEYBOARD_LL, WM_KEYDOWN, WM_SYSKEYDOWN,
};

static GAME_MODE_ACTIVE: AtomicBool = AtomicBool::new(false);
static BLOCK_WIN_KEY: AtomicBool = AtomicBool::new(true);
static BLOCK_ALT_TAB: AtomicBool = AtomicBool::new(false);
static BLOCK_ALT_F4: AtomicBool = AtomicBool::new(false);
static HOOK_STARTED: AtomicBool = AtomicBool::new(false);

fn to_wide_null(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

pub fn update_game_mode_flags(cfg: &GameModeConfig) {
    GAME_MODE_ACTIVE.store(cfg.enabled, Ordering::SeqCst);
    BLOCK_WIN_KEY.store(cfg.block_win, Ordering::SeqCst);
    BLOCK_ALT_TAB.store(cfg.block_alt_tab, Ordering::SeqCst);
    BLOCK_ALT_F4.store(cfg.block_alt_f4, Ordering::SeqCst);
}

unsafe extern "system" fn ll_keyboard_proc(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if code >= 0 && GAME_MODE_ACTIVE.load(Ordering::Relaxed) {
        let wp = wparam as u32;
        if wp == WM_KEYDOWN || wp == WM_SYSKEYDOWN {
            let kb = &*(lparam as *const KBDLLHOOKSTRUCT);
            let vk = kb.vkCode as u16;
            if BLOCK_WIN_KEY.load(Ordering::Relaxed) && (vk == VK_LWIN || vk == VK_RWIN) {
                return 1;
            }
            let alt_down = (GetAsyncKeyState(VK_MENU as i32) as u16 & 0x8000) != 0
                || (kb.flags & 0x20) != 0;
            if alt_down {
                if BLOCK_ALT_TAB.load(Ordering::Relaxed) && vk == VK_TAB {
                    return 1;
                }
                if BLOCK_ALT_F4.load(Ordering::Relaxed) && vk == VK_F4 {
                    return 1;
                }
            }
        }
    }
    CallNextHookEx(std::ptr::null_mut(), code, wparam, lparam)
}

pub fn ensure_game_mode_hook_started() {
    if HOOK_STARTED
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_ok()
    {
        thread::spawn(|| unsafe {
            let hook = SetWindowsHookExW(WH_KEYBOARD_LL, Some(ll_keyboard_proc), std::ptr::null_mut(), 0);
            if !hook.is_null() {
                let mut msg: MSG = std::mem::zeroed();
                while GetMessageW(&mut msg, std::ptr::null_mut(), 0, 0) > 0 {
                    TranslateMessage(&msg);
                    DispatchMessageW(&msg);
                }
            }
        });
    }
}

const RUN_SUBKEY: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Run";
const RUN_VALUE: &str = "RedragonControlCenter";

pub fn get_autostart_enabled() -> bool {
    let sub = to_wide_null(RUN_SUBKEY);
    let val = to_wide_null(RUN_VALUE);
    unsafe {
        let mut hkey = std::ptr::null_mut();
        if RegOpenKeyExW(HKEY_CURRENT_USER, sub.as_ptr(), 0, KEY_READ, &mut hkey) != 0 {
            return false;
        }
        let res = RegQueryValueExW(
            hkey,
            val.as_ptr(),
            std::ptr::null_mut(),
            std::ptr::null_mut(),
            std::ptr::null_mut(),
            std::ptr::null_mut(),
        );
        RegCloseKey(hkey);
        res == 0
    }
}

pub fn set_autostart_enabled(enabled: bool) -> Result<(), String> {
    let sub = to_wide_null(RUN_SUBKEY);
    let val = to_wide_null(RUN_VALUE);
    unsafe {
        let mut hkey = std::ptr::null_mut();
        let open_res = RegOpenKeyExW(HKEY_CURRENT_USER, sub.as_ptr(), 0, KEY_WRITE, &mut hkey);
        if open_res != 0 {
            return Err(format!("Failed to open HKCU Run registry key ({})", open_res));
        }

        let op_res = if enabled {
            let exe = std::env::current_exe()
                .map_err(|e| format!("Failed to locate executable: {}", e))?;
            let quoted = format!("\"{}\" --minimized", exe.display());
            let wide = to_wide_null(&quoted);
            RegSetValueExW(
                hkey,
                val.as_ptr(),
                0,
                REG_SZ,
                wide.as_ptr() as *const u8,
                (wide.len() * 2) as u32,
            )
        } else {
            let del = RegDeleteValueW(hkey, val.as_ptr());
            if del == 2 { 0 } else { del }
        };
        RegCloseKey(hkey);
        if op_res != 0 {
            Err(format!("Failed to update autostart registry value ({})", op_res))
        } else {
            Ok(())
        }
    }
}

pub fn get_foreground_process_name() -> Option<String> {
    unsafe {
        let hwnd = GetForegroundWindow();
        if hwnd.is_null() {
            return None;
        }
        let mut pid: u32 = 0;
        GetWindowThreadProcessId(hwnd, &mut pid);
        if pid == 0 {
            return None;
        }
        let hproc = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        if hproc.is_null() {
            return None;
        }
        let mut buf = [0u16; 512];
        let mut len = buf.len() as u32;
        let ok = QueryFullProcessImageNameW(hproc, 0, buf.as_mut_ptr(), &mut len);
        CloseHandle(hproc);
        if ok == 0 || len == 0 {
            return None;
        }
        let full = String::from_utf16_lossy(&buf[..len as usize]);
        std::path::Path::new(&full)
            .file_name()
            .and_then(|s| s.to_str())
            .map(|s| s.to_string())
    }
}

pub fn list_running_processes() -> Vec<String> {
    let mut set = BTreeSet::new();
    unsafe {
        let snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
        if snap == windows_sys::Win32::Foundation::INVALID_HANDLE_VALUE {
            return vec![];
        }
        let mut pe: PROCESSENTRY32W = std::mem::zeroed();
        pe.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;
        if Process32FirstW(snap, &mut pe) != 0 {
            loop {
                let end = pe.szExeFile.iter().position(|&c| c == 0).unwrap_or(pe.szExeFile.len());
                let name = String::from_utf16_lossy(&pe.szExeFile[..end]).trim().to_string();
                if name.to_ascii_lowercase().ends_with(".exe") {
                    set.insert(name);
                }
                if Process32NextW(snap, &mut pe) == 0 {
                    break;
                }
            }
        }
        CloseHandle(snap);
    }
    set.into_iter().collect()
}

fn key_name_to_vk(name: &str) -> Option<u16> {
    let k = name.trim().to_ascii_lowercase();
    if k.len() == 1 {
        let ch = k.chars().next()?;
        if ch.is_ascii_alphanumeric() {
            return Some(ch.to_ascii_uppercase() as u16);
        }
    }
    match k.as_str() {
        "enter" | "return" => Some(0x0D),
        "esc" | "escape" => Some(0x1B),
        "backspace" => Some(0x08),
        "tab" => Some(0x09),
        "space" => Some(0x20),
        "lctrl" | "ctrl" | "controlleft" => Some(0xA2),
        "rctrl" | "controlright" => Some(0xA3),
        "lshift" | "shift" | "shiftleft" => Some(0xA0),
        "rshift" | "shiftright" => Some(0xA1),
        "lalt" | "alt" | "altleft" => Some(0xA4),
        "ralt" | "altright" => Some(0xA5),
        "lwin" | "super" => Some(0x5B),
        "f1" => Some(0x70), "f2" => Some(0x71), "f3" => Some(0x72), "f4" => Some(0x73),
        "f5" => Some(0x74), "f6" => Some(0x75), "f7" => Some(0x76), "f8" => Some(0x77),
        "f9" => Some(0x78), "f10" => Some(0x79), "f11" => Some(0x7A), "f12" => Some(0x7B),
        "left" | "arrowleft" => Some(0x25),
        "up" | "arrowup" => Some(0x26),
        "right" | "arrowright" => Some(0x27),
        "down" | "arrowdown" => Some(0x28),
        "insert" => Some(0x2D),
        "delete" | "del" => Some(0x2E),
        "home" => Some(0x24),
        "end" => Some(0x23),
        "pageup" | "pgup" => Some(0x21),
        "pagedown" | "pgdn" => Some(0x22),
        _ => None,
    }
}

fn send_vk(vk: u16, key_up: bool) {
    let mut input = INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: vk,
                wScan: 0,
                dwFlags: if key_up { KEYEVENTF_KEYUP } else { 0 },
                time: 0,
                dwExtraInfo: 0,
            },
        },
    };
    unsafe {
        SendInput(1, &mut input, std::mem::size_of::<INPUT>() as i32);
    }
}

fn send_mouse_btn(flag: u32) {
    let mut input = INPUT {
        r#type: INPUT_MOUSE,
        Anonymous: INPUT_0 {
            mi: MOUSEINPUT {
                dx: 0,
                dy: 0,
                mouseData: 0,
                dwFlags: flag,
                time: 0,
                dwExtraInfo: 0,
            },
        },
    };
    unsafe {
        SendInput(1, &mut input, std::mem::size_of::<INPUT>() as i32);
    }
}

pub fn play_software_macro(steps: &[MacroStep], repeat_count: u16) -> Result<(), String> {
    let owned = steps.to_vec();
    let repeats = repeat_count.clamp(1, 20);
    thread::spawn(move || {
        for _ in 0..repeats {
            for step in &owned {
                match step.kind.as_str() {
                    "key_down" => {
                        if let Some(vk) = key_name_to_vk(&step.target) {
                            send_vk(vk, false);
                        }
                    }
                    "key_up" => {
                        if let Some(vk) = key_name_to_vk(&step.target) {
                            send_vk(vk, true);
                        }
                    }
                    "mouse_down" => match step.target.as_str() {
                        "mouse_right" | "right" => send_mouse_btn(MOUSEEVENTF_RIGHTDOWN),
                        "mouse_middle" | "middle" => send_mouse_btn(MOUSEEVENTF_MIDDLEDOWN),
                        _ => send_mouse_btn(MOUSEEVENTF_LEFTDOWN),
                    },
                    "mouse_up" => match step.target.as_str() {
                        "mouse_right" | "right" => send_mouse_btn(MOUSEEVENTF_RIGHTUP),
                        "mouse_middle" | "middle" => send_mouse_btn(MOUSEEVENTF_MIDDLEUP),
                        _ => send_mouse_btn(MOUSEEVENTF_LEFTUP),
                    },
                    "delay" => {
                        thread::sleep(Duration::from_millis(step.delay_ms.clamp(1, 5000) as u64));
                    }
                    _ => {}
                }
            }
        }
    });
    Ok(())
}
