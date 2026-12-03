use serde::{Deserialize, Serialize};
use std::ffi::c_void;
use windows_sys::Win32::Devices::DeviceAndDriverInstallation::{
    SetupDiDestroyDeviceInfoList, SetupDiEnumDeviceInterfaces, SetupDiGetClassDevsW,
    SetupDiGetDeviceInterfaceDetailW, DIGCF_DEVICEINTERFACE, DIGCF_PRESENT,
    SP_DEVICE_INTERFACE_DATA,
};
use windows_sys::Win32::Foundation::{CloseHandle, GetLastError, HANDLE, INVALID_HANDLE_VALUE};
use windows_sys::Win32::Storage::FileSystem::{
    CreateFileW, FILE_SHARE_READ, FILE_SHARE_WRITE, OPEN_EXISTING,
};

const GENERIC_READ: u32 = 0x8000_0000;
const GENERIC_WRITE: u32 = 0x4000_0000;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HidReportInfo {
    pub report_id: u8,
    pub bit_size: u16,
    pub report_count: u16,
    pub usage_min: u16,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HidInterfaceInfo {
    pub path: String,
    pub vid: u16,
    pub pid: u16,
    pub version: u16,
    pub manufacturer: String,
    pub product: String,
    pub usage_page: u16,
    pub usage: u16,
    pub input_len: u16,
    pub output_len: u16,
    pub feature_len: u16,
    pub feature_reports: Vec<HidReportInfo>,
}

#[repr(C)]
#[derive(Default)]
struct Guid {
    data1: u32,
    data2: u16,
    data3: u16,
    data4: [u8; 8],
}

#[repr(C)]
#[derive(Default)]
struct HiddAttributes {
    size: u32,
    vendor_id: u16,
    product_id: u16,
    version_number: u16,
}

#[repr(C)]
#[derive(Default)]
struct HidpCaps {
    usage: u16,
    usage_page: u16,
    input_report_byte_length: u16,
    output_report_byte_length: u16,
    feature_report_byte_length: u16,
    reserved: [u16; 17],
    number_link_collection_nodes: u16,
    number_input_button_caps: u16,
    number_input_value_caps: u16,
    number_input_data_indices: u16,
    number_output_button_caps: u16,
    number_output_value_caps: u16,
    number_output_data_indices: u16,
    number_feature_button_caps: u16,
    number_feature_value_caps: u16,
    number_feature_data_indices: u16,
}

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct HidpValueCaps {
    usage_page: u16,
    report_id: u8,
    is_alias: u8,
    bit_field: u16,
    link_collection: u16,
    link_usage: u16,
    link_usage_page: u16,
    is_range: u8,
    is_string_range: u8,
    is_designator_range: u8,
    is_absolute: u8,
    has_null: u8,
    reserved: u8,
    bit_size: u16,
    report_count: u16,
    reserved2: [u16; 5],
    units_exp: u32,
    units: u32,
    logical_min: i32,
    logical_max: i32,
    physical_min: i32,
    physical_max: i32,
    usage_min: u16,
    usage_max: u16,
    string_min: u16,
    string_max: u16,
    designator_min: u16,
    designator_max: u16,
    data_index_min: u16,
    data_index_max: u16,
}

#[link(name = "hid")]
extern "system" {
    fn HidD_GetHidGuid(hid_guid: *mut Guid);
    fn HidD_GetAttributes(hid_device_object: HANDLE, attributes: *mut HiddAttributes) -> u8;
    fn HidD_GetManufacturerString(hid_device_object: HANDLE, buffer: *mut u16, buffer_length: u32) -> u8;
    fn HidD_GetProductString(hid_device_object: HANDLE, buffer: *mut u16, buffer_length: u32) -> u8;
    fn HidD_GetPreparsedData(hid_device_object: HANDLE, preparsed_data: *mut *mut c_void) -> u8;
    fn HidD_FreePreparsedData(preparsed_data: *mut c_void) -> u8;
    fn HidD_GetFeature(hid_device_object: HANDLE, report_buffer: *mut c_void, report_buffer_length: u32) -> u8;
    fn HidD_SetFeature(hid_device_object: HANDLE, report_buffer: *const c_void, report_buffer_length: u32) -> u8;
    fn HidP_GetCaps(preparsed_data: *mut c_void, capabilities: *mut HidpCaps) -> i32;
    fn HidP_GetValueCaps(
        report_type: i32,
        value_caps: *mut HidpValueCaps,
        value_caps_length: *mut u16,
        preparsed_data: *mut c_void,
    ) -> i32;
}

const HIDP_FEATURE: i32 = 2;

fn wide_to_string(buf: &[u16]) -> String {
    let end = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
    String::from_utf16_lossy(&buf[..end]).trim().to_string()
}

fn to_wide_null(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

fn open_hid_handle(path: &str, access: u32) -> Result<HANDLE, String> {
    let wide = to_wide_null(path);
    let h = unsafe {
        CreateFileW(
            wide.as_ptr(),
            access,
            FILE_SHARE_READ | FILE_SHARE_WRITE,
            std::ptr::null(),
            OPEN_EXISTING,
            0,
            std::ptr::null_mut(),
        )
    };
    if h == INVALID_HANDLE_VALUE || h.is_null() {
        let err = unsafe { GetLastError() };
        Err(format!("CreateFileW failed (error {}) for {}", err, path))
    } else {
        Ok(h)
    }
}

fn open_hid_for_ioctl(path: &str) -> Result<HANDLE, String> {
    open_hid_handle(path, GENERIC_READ | GENERIC_WRITE).or_else(|_| open_hid_handle(path, 0))
}

pub fn enumerate_hid_devices() -> Result<Vec<HidInterfaceInfo>, String> {
    let mut results = Vec::new();
    let mut hid_guid = Guid::default();
    unsafe { HidD_GetHidGuid(&mut hid_guid) };

    let dev_info = unsafe {
        SetupDiGetClassDevsW(
            &hid_guid as *const Guid as *const _,
            std::ptr::null(),
            std::ptr::null_mut(),
            DIGCF_PRESENT | DIGCF_DEVICEINTERFACE,
        )
    };

    if dev_info == INVALID_HANDLE_VALUE as isize || dev_info == 0 {
        return Err("SetupDiGetClassDevsW failed".to_string());
    }

    let mut index: u32 = 0;
    loop {
        let mut iface: SP_DEVICE_INTERFACE_DATA = unsafe { std::mem::zeroed() };
        iface.cbSize = std::mem::size_of::<SP_DEVICE_INTERFACE_DATA>() as u32;

        let ok = unsafe {
            SetupDiEnumDeviceInterfaces(
                dev_info,
                std::ptr::null(),
                &hid_guid as *const Guid as *const _,
                index,
                &mut iface,
            )
        };
        if ok == 0 {
            break;
        }
        index += 1;

        let mut req_size: u32 = 0;
        unsafe {
            SetupDiGetDeviceInterfaceDetailW(
                dev_info,
                &iface,
                std::ptr::null_mut(),
                0,
                &mut req_size,
                std::ptr::null_mut(),
            );
        }
        if req_size < 6 {
            continue;
        }

        let mut detail_buf = vec![0u8; req_size as usize];
        let cb_detail: u32 = if std::mem::size_of::<usize>() == 8 { 8 } else { 6 };
        detail_buf[..4].copy_from_slice(&cb_detail.to_le_bytes());

        let detail_ok = unsafe {
            SetupDiGetDeviceInterfaceDetailW(
                dev_info,
                &iface,
                detail_buf.as_mut_ptr() as *mut _,
                req_size,
                std::ptr::null_mut(),
                std::ptr::null_mut(),
            )
        };
        if detail_ok == 0 {
            continue;
        }

        let path_u16: Vec<u16> = detail_buf[4..]
            .chunks_exact(2)
            .map(|c| u16::from_le_bytes([c[0], c[1]]))
            .collect();
        let path = wide_to_string(&path_u16);

        if let Ok(handle) = open_hid_handle(&path, 0) {
            let mut attrs = HiddAttributes {
                size: std::mem::size_of::<HiddAttributes>() as u32,
                ..Default::default()
            };

            if unsafe { HidD_GetAttributes(handle, &mut attrs) } != 0 {
                let mut mfr_buf = [0u16; 128];
                let mut prod_buf = [0u16; 128];
                unsafe {
                    HidD_GetManufacturerString(handle, mfr_buf.as_mut_ptr(), 256);
                    HidD_GetProductString(handle, prod_buf.as_mut_ptr(), 256);
                }

                let mut pp: *mut c_void = std::ptr::null_mut();
                let mut caps = HidpCaps::default();
                let mut feature_reports = Vec::new();

                if unsafe { HidD_GetPreparsedData(handle, &mut pp) } != 0 && !pp.is_null() {
                    unsafe {
                        HidP_GetCaps(pp, &mut caps);
                    }
                    if caps.number_feature_value_caps > 0 {
                        let mut count = caps.number_feature_value_caps;
                        let mut vcaps = vec![HidpValueCaps::default(); count as usize];
                        let status = unsafe {
                            HidP_GetValueCaps(HIDP_FEATURE, vcaps.as_mut_ptr(), &mut count, pp)
                        };
                        if status >= 0 {
                            for vc in vcaps.iter().take(count as usize) {
                                feature_reports.push(HidReportInfo {
                                    report_id: vc.report_id,
                                    bit_size: vc.bit_size,
                                    report_count: vc.report_count,
                                    usage_min: vc.usage_min,
                                });
                            }
                        }
                    }
                    unsafe {
                        HidD_FreePreparsedData(pp);
                    }
                }

                results.push(HidInterfaceInfo {
                    path,
                    vid: attrs.vendor_id,
                    pid: attrs.product_id,
                    version: attrs.version_number,
                    manufacturer: wide_to_string(&mfr_buf),
                    product: wide_to_string(&prod_buf),
                    usage_page: caps.usage_page,
                    usage: caps.usage,
                    input_len: caps.input_report_byte_length,
                    output_len: caps.output_report_byte_length,
                    feature_len: caps.feature_report_byte_length,
                    feature_reports,
                });
            }

            unsafe {
                CloseHandle(handle);
            }
        }
    }

    unsafe {
        SetupDiDestroyDeviceInfoList(dev_info);
    }

    Ok(results)
}

pub fn get_feature_report(path: &str, report_id: u8, length: usize) -> Result<Vec<u8>, String> {
    if length == 0 {
        return Err("Feature report length cannot be 0".to_string());
    }
    let handle = open_hid_for_ioctl(path)?;
    let mut buf = vec![0u8; length];
    buf[0] = report_id;

    let ok = unsafe { HidD_GetFeature(handle, buf.as_mut_ptr() as *mut c_void, buf.len() as u32) };
    let err = if ok == 0 { unsafe { GetLastError() } } else { 0 };
    unsafe { CloseHandle(handle) };

    if ok == 0 {
        Err(format!("HidD_GetFeature(0x{:02X}, len={}) failed (WinError {})", report_id, length, err))
    } else {
        Ok(buf)
    }
}

pub fn set_feature_report(
    path: &str,
    data: &[u8],
    collection_feature_len: usize,
) -> Result<(), String> {
    if data.is_empty() {
        return Err("Feature report payload cannot be empty".to_string());
    }
    let handle = open_hid_for_ioctl(path)?;
    let target_len = collection_feature_len.max(data.len());
    let mut buf = vec![0u8; target_len];
    buf[..data.len()].copy_from_slice(data);

    let ok = unsafe { HidD_SetFeature(handle, buf.as_ptr() as *const c_void, buf.len() as u32) };
    if ok != 0 {
        unsafe { CloseHandle(handle) };
        return Ok(());
    }

    let first_err = unsafe { GetLastError() };

    if target_len != data.len() {
        let ok2 = unsafe {
            HidD_SetFeature(handle, data.as_ptr() as *const c_void, data.len() as u32)
        };
        if ok2 != 0 {
            unsafe { CloseHandle(handle) };
            return Ok(());
        }
    }

    let final_err = unsafe { GetLastError() };
    unsafe { CloseHandle(handle) };
    Err(format!(
        "HidD_SetFeature(rid=0x{:02X}, len={}/{}) failed (WinError {}, fallback {})",
        data[0],
        target_len,
        data.len(),
        first_err,
        final_err
    ))
}
