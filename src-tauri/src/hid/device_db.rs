use crate::hid::win_hid::{enumerate_hid_devices, HidInterfaceInfo};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum DeviceCategory {
    Mouse,
    Keyboard,
    Headset,
    Unknown,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ProtocolFamily {
    HoltekMouse,
    SinowealthKeyboard,
    SonixKeyboard,
    CompxWirelessMouse,
    GenericHid,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KnownDeviceSpec {
    pub vid: u16,
    pub pid: u16,
    pub model_name: String,
    pub category: DeviceCategory,
    pub protocol: ProtocolFamily,
    pub max_dpi: u32,
    pub buttons: u8,
    pub layout: String,
    pub notes: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DetectedDevice {
    pub id: String,
    pub vid: u16,
    pub pid: u16,
    pub vid_hex: String,
    pub pid_hex: String,
    pub model_name: String,
    pub manufacturer: String,
    pub product: String,
    pub category: DeviceCategory,
    pub protocol: ProtocolFamily,
    pub connected: bool,
    pub max_dpi: u32,
    pub buttons: u8,
    pub vendor_paths: Vec<String>,
    pub interfaces: Vec<HidInterfaceInfo>,
}

pub fn known_device_catalog() -> Vec<KnownDeviceSpec> {
    vec![
        KnownDeviceSpec {
            vid: 0x04D9,
            pid: 0xFC38,
            model_name: "Redragon M607 Griffin RGB".into(),
            category: DeviceCategory::Mouse,
            protocol: ProtocolFamily::HoltekMouse,
            max_dpi: 7200,
            buttons: 9,
            layout: "7 Buttons + Scroll".into(),
            notes: "Full Holtek M607 protocol (DPI 100-7200, 125-1000Hz, RGB, 5 Profiles, 15 Macros)".into(),
        },
        KnownDeviceSpec {
            vid: 0x04D9,
            pid: 0xFC30,
            model_name: "Redragon M711 Cobra / Cobra FPS".into(),
            category: DeviceCategory::Mouse,
            protocol: ProtocolFamily::HoltekMouse,
            max_dpi: 10000,
            buttons: 9,
            layout: "7 Buttons + Scroll".into(),
            notes: "Holtek M711 RGB gaming mouse".into(),
        },
        KnownDeviceSpec {
            vid: 0x04D9,
            pid: 0xFC4D,
            model_name: "Redragon M908 Impact MMO".into(),
            category: DeviceCategory::Mouse,
            protocol: ProtocolFamily::HoltekMouse,
            max_dpi: 12400,
            buttons: 18,
            layout: "18 Buttons MMO".into(),
            notes: "Holtek M908 12-side-button MMO mouse".into(),
        },
        KnownDeviceSpec {
            vid: 0x04D9,
            pid: 0xFC4F,
            model_name: "Redragon M719 Invader".into(),
            category: DeviceCategory::Mouse,
            protocol: ProtocolFamily::HoltekMouse,
            max_dpi: 10000,
            buttons: 9,
            layout: "7 Buttons + Scroll".into(),
            notes: "Holtek M719 optical RGB mouse".into(),
        },
        KnownDeviceSpec {
            vid: 0x04D9,
            pid: 0xFC39,
            model_name: "Redragon M715 Dagger".into(),
            category: DeviceCategory::Mouse,
            protocol: ProtocolFamily::HoltekMouse,
            max_dpi: 10000,
            buttons: 9,
            layout: "7 Buttons + Scroll".into(),
            notes: "Holtek M715 RGB mouse".into(),
        },
        KnownDeviceSpec {
            vid: 0x04D9,
            pid: 0xFC2A,
            model_name: "Redragon M709 Tiger".into(),
            category: DeviceCategory::Mouse,
            protocol: ProtocolFamily::HoltekMouse,
            max_dpi: 3200,
            buttons: 8,
            layout: "6 Buttons + Scroll".into(),
            notes: "Holtek M709 RGB mouse".into(),
        },
        KnownDeviceSpec {
            vid: 0x04D9,
            pid: 0xFC5C,
            model_name: "Redragon M721-Pro Lonewolf 2".into(),
            category: DeviceCategory::Mouse,
            protocol: ProtocolFamily::HoltekMouse,
            max_dpi: 32000,
            buttons: 10,
            layout: "8 Buttons + Scroll".into(),
            notes: "Holtek M721 Pro".into(),
        },
        KnownDeviceSpec {
            vid: 0x04D9,
            pid: 0xFC41,
            model_name: "Redragon M990 Legend Chroma".into(),
            category: DeviceCategory::Mouse,
            protocol: ProtocolFamily::HoltekMouse,
            max_dpi: 24000,
            buttons: 22,
            layout: "16 Side Buttons MMO".into(),
            notes: "Holtek M990 Legend RGB".into(),
        },
        KnownDeviceSpec {
            vid: 0x04D9,
            pid: 0xFC61,
            model_name: "Redragon M612 Predator RGB".into(),
            category: DeviceCategory::Mouse,
            protocol: ProtocolFamily::HoltekMouse,
            max_dpi: 8000,
            buttons: 11,
            layout: "9 Buttons + Scroll".into(),
            notes: "Holtek M612 Predator".into(),
        },
        KnownDeviceSpec {
            vid: 0x04D9,
            pid: 0xFC2F,
            model_name: "Redragon M702-2 Phoenix".into(),
            category: DeviceCategory::Mouse,
            protocol: ProtocolFamily::HoltekMouse,
            max_dpi: 10000,
            buttons: 9,
            layout: "7 Buttons + Scroll".into(),
            notes: "Holtek M702 Phoenix".into(),
        },
        KnownDeviceSpec {
            vid: 0x04D9,
            pid: 0xFC42,
            model_name: "Redragon M909 Emperor / M802".into(),
            category: DeviceCategory::Mouse,
            protocol: ProtocolFamily::HoltekMouse,
            max_dpi: 12400,
            buttons: 9,
            layout: "7 Buttons + Scroll".into(),
            notes: "Holtek M909 / M802".into(),
        },
        KnownDeviceSpec {
            vid: 0x04D9,
            pid: 0xFC5E,
            model_name: "Redragon M901-K-2 Perdition 4".into(),
            category: DeviceCategory::Mouse,
            protocol: ProtocolFamily::HoltekMouse,
            max_dpi: 24000,
            buttons: 18,
            layout: "18 Buttons MMO".into(),
            notes: "Holtek M901 Perdition 4".into(),
        },
        KnownDeviceSpec {
            vid: 0x04D9,
            pid: 0xFC02,
            model_name: "Redragon M901 Perdition".into(),
            category: DeviceCategory::Mouse,
            protocol: ProtocolFamily::HoltekMouse,
            max_dpi: 16400,
            buttons: 18,
            layout: "18 Buttons MMO".into(),
            notes: "Holtek M901 Perdition".into(),
        },
        KnownDeviceSpec {
            vid: 0x258A,
            pid: 0x002A,
            model_name: "Redragon / Sinowealth Mechanical Keyboard".into(),
            category: DeviceCategory::Keyboard,
            protocol: ProtocolFamily::SinowealthKeyboard,
            max_dpi: 0,
            buttons: 104,
            layout: "Mechanical RGB (0xFF00 HID)".into(),
            notes: "Sinowealth 8051 HID Feature Reports (0x0A Lighting, 0x09 Keymap) with Factory Backup".into(),
        },
        KnownDeviceSpec {
            vid: 0x258A,
            pid: 0x0016,
            model_name: "Redragon / Sinowealth RGB Keyboard (0016)".into(),
            category: DeviceCategory::Keyboard,
            protocol: ProtocolFamily::SinowealthKeyboard,
            max_dpi: 0,
            buttons: 87,
            layout: "TKL Mechanical RGB".into(),
            notes: "Sinowealth Keyboard family".into(),
        },
        KnownDeviceSpec {
            vid: 0x258A,
            pid: 0x0049,
            model_name: "Redragon / Sinowealth RGB Keyboard (0049)".into(),
            category: DeviceCategory::Keyboard,
            protocol: ProtocolFamily::SinowealthKeyboard,
            max_dpi: 0,
            buttons: 87,
            layout: "TKL Mechanical RGB".into(),
            notes: "Sinowealth Keyboard family".into(),
        },
        KnownDeviceSpec {
            vid: 0x258A,
            pid: 0x0090,
            model_name: "Sinowealth RGB Keyboard (0090)".into(),
            category: DeviceCategory::Keyboard,
            protocol: ProtocolFamily::SinowealthKeyboard,
            max_dpi: 0,
            buttons: 104,
            layout: "Full Size RGB".into(),
            notes: "Sinowealth 0x0A RGB controller".into(),
        },
        KnownDeviceSpec {
            vid: 0x258A,
            pid: 0x010C,
            model_name: "Sinowealth RGB Keyboard (010C)".into(),
            category: DeviceCategory::Keyboard,
            protocol: ProtocolFamily::SinowealthKeyboard,
            max_dpi: 0,
            buttons: 87,
            layout: "TKL RGB".into(),
            notes: "Sinowealth 10c RGB controller".into(),
        },
        KnownDeviceSpec {
            vid: 0x0C45,
            pid: 0x5004,
            model_name: "Redragon K552 Kumara / K556 (Sonix)".into(),
            category: DeviceCategory::Keyboard,
            protocol: ProtocolFamily::SonixKeyboard,
            max_dpi: 0,
            buttons: 87,
            layout: "TKL Mechanical RGB".into(),
            notes: "EVision / Sonix MCU revision".into(),
        },
        KnownDeviceSpec {
            vid: 0x0C45,
            pid: 0x5104,
            model_name: "Redragon K556 Devarajas / K582 Surara (Sonix)".into(),
            category: DeviceCategory::Keyboard,
            protocol: ProtocolFamily::SonixKeyboard,
            max_dpi: 0,
            buttons: 104,
            layout: "Full Size Mechanical RGB".into(),
            notes: "EVision / Sonix MCU revision".into(),
        },
        KnownDeviceSpec {
            vid: 0x0C45,
            pid: 0x652F,
            model_name: "Redragon K530 Draconic / K617 Fizz".into(),
            category: DeviceCategory::Keyboard,
            protocol: ProtocolFamily::SonixKeyboard,
            max_dpi: 0,
            buttons: 61,
            layout: "60% Compact RGB".into(),
            notes: "EVision / Sonix compact revision".into(),
        },
        KnownDeviceSpec {
            vid: 0x25A7,
            pid: 0xFA07,
            model_name: "Redragon M913 Impact Elite Wireless".into(),
            category: DeviceCategory::Mouse,
            protocol: ProtocolFamily::CompxWirelessMouse,
            max_dpi: 16000,
            buttons: 16,
            layout: "Wireless MMO".into(),
            notes: "Compx 2.4GHz Wireless protocol".into(),
        },
        KnownDeviceSpec {
            vid: 0x25A7,
            pid: 0xFA08,
            model_name: "Redragon M913 Impact Elite Wired".into(),
            category: DeviceCategory::Mouse,
            protocol: ProtocolFamily::CompxWirelessMouse,
            max_dpi: 16000,
            buttons: 16,
            layout: "Wired MMO".into(),
            notes: "Compx Wired protocol".into(),
        },
        KnownDeviceSpec {
            vid: 0x25A7,
            pid: 0xFA34,
            model_name: "Redragon M686 Vampire Elite".into(),
            category: DeviceCategory::Mouse,
            protocol: ProtocolFamily::CompxWirelessMouse,
            max_dpi: 16000,
            buttons: 9,
            layout: "Wireless 8-Button".into(),
            notes: "Compx 2.4GHz Wireless protocol".into(),
        },
    ]
}

pub fn identify_spec(vid: u16, pid: u16, interfaces: &[HidInterfaceInfo]) -> Option<KnownDeviceSpec> {
    let catalog = known_device_catalog();
    if let Some(exact) = catalog.into_iter().find(|s| s.vid == vid && s.pid == pid) {
        return Some(exact);
    }

    if vid == 0x04D9 && (pid & 0xFF00) == 0xFC00 {
        return Some(KnownDeviceSpec {
            vid,
            pid,
            model_name: format!("Redragon Holtek Mouse ({:04X}:{:04X})", vid, pid),
            category: DeviceCategory::Mouse,
            protocol: ProtocolFamily::HoltekMouse,
            max_dpi: 12400,
            buttons: 9,
            layout: "Generic Holtek Redragon".into(),
            notes: "Compatible Holtek 0x04D9:FCxx gaming mouse".into(),
        });
    }

    if vid == 0x258A {
        let has_kbd = interfaces.iter().any(|i| i.usage_page == 0x0001 && i.usage == 0x0006);
        let has_mouse = interfaces.iter().any(|i| i.usage_page == 0x0001 && i.usage == 0x0002);
        let category = if has_kbd {
            DeviceCategory::Keyboard
        } else if has_mouse {
            DeviceCategory::Mouse
        } else {
            DeviceCategory::Unknown
        };
        return Some(KnownDeviceSpec {
            vid,
            pid,
            model_name: format!("Sinowealth Gaming Peripheral ({:04X}:{:04X})", vid, pid),
            category: category.clone(),
            protocol: if category == DeviceCategory::Keyboard {
                ProtocolFamily::SinowealthKeyboard
            } else {
                ProtocolFamily::GenericHid
            },
            max_dpi: 0,
            buttons: 104,
            layout: "Sinowealth HID".into(),
            notes: "Detected Sinowealth USB peripheral".into(),
        });
    }

    if vid == 0x25A7 {
        return Some(KnownDeviceSpec {
            vid,
            pid,
            model_name: format!("Redragon Wireless Mouse ({:04X}:{:04X})", vid, pid),
            category: DeviceCategory::Mouse,
            protocol: ProtocolFamily::CompxWirelessMouse,
            max_dpi: 16000,
            buttons: 9,
            layout: "Compx Wireless".into(),
            notes: "Detected Compx Redragon mouse".into(),
        });
    }

    None
}

pub fn scan_redragon_devices() -> Result<Vec<DetectedDevice>, String> {
    let all = enumerate_hid_devices()?;
    let mut grouped: BTreeMap<(u16, u16), Vec<HidInterfaceInfo>> = BTreeMap::new();
    for iface in all {
        grouped.entry((iface.vid, iface.pid)).or_default().push(iface);
    }

    let mut devices = Vec::new();
    for ((vid, pid), ifaces) in grouped {
        if let Some(spec) = identify_spec(vid, pid, &ifaces) {
            let manufacturer = ifaces
                .iter()
                .find(|i| !i.manufacturer.is_empty())
                .map(|i| i.manufacturer.clone())
                .unwrap_or_else(|| "Redragon / OEM".to_string());
            let product = ifaces
                .iter()
                .find(|i| !i.product.is_empty())
                .map(|i| i.product.clone())
                .unwrap_or_else(|| spec.model_name.clone());

            let vendor_paths = ifaces
                .iter()
                .filter(|i| i.usage_page >= 0xFF00 && i.feature_len > 0)
                .map(|i| i.path.clone())
                .collect();

            devices.push(DetectedDevice {
                id: format!("{:04X}:{:04X}", vid, pid),
                vid,
                pid,
                vid_hex: format!("{:04X}", vid),
                pid_hex: format!("{:04X}", pid),
                model_name: spec.model_name,
                manufacturer,
                product,
                category: spec.category,
                protocol: spec.protocol,
                connected: true,
                max_dpi: spec.max_dpi,
                buttons: spec.buttons,
                vendor_paths,
                interfaces: ifaces,
            });
        }
    }

    Ok(devices)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn identifies_m607_and_sinowealth_002a() {
        let m607 = identify_spec(0x04D9, 0xFC38, &[]).expect("M607 must be identified");
        assert_eq!(m607.category, DeviceCategory::Mouse);
        assert_eq!(m607.protocol, ProtocolFamily::HoltekMouse);
        assert_eq!(m607.max_dpi, 7200);

        let kb = identify_spec(0x258A, 0x002A, &[]).expect("258A:002A must be identified");
        assert_eq!(kb.category, DeviceCategory::Keyboard);
        assert_eq!(kb.protocol, ProtocolFamily::SinowealthKeyboard);
    }

    #[test]
    fn live_scan_detects_connected_devices_readonly() {
        let devs = scan_redragon_devices().expect("HID enumeration should succeed on Windows");
        assert!(
            devs.iter().any(|d| d.vid == 0x04D9 && d.pid == 0xFC38),
            "Expected connected 04D9:FC38 mouse, got: {:?}",
            devs.iter().map(|d| &d.id).collect::<Vec<_>>()
        );
        assert!(
            devs.iter().any(|d| d.vid == 0x258A && d.pid == 0x002A),
            "Expected connected 258A:002A keyboard, got: {:?}",
            devs.iter().map(|d| &d.id).collect::<Vec<_>>()
        );
    }
}
