export type Language = 'es' | 'en';

export type NavTab =
  | 'dashboard'
  | 'mouse'
  | 'keyboard'
  | 'rgb'
  | 'macros'
  | 'autoprofiles'
  | 'inspector'
  | 'settings';

export type DeviceCategory = 'mouse' | 'keyboard' | 'headset' | 'unknown';

export type ProtocolFamily =
  | 'holtek_mouse'
  | 'sinowealth_keyboard'
  | 'sonix_keyboard'
  | 'compx_wireless_mouse'
  | 'generic_hid';

export interface HidReportInfo {
  report_id: number;
  bit_size: number;
  report_count: number;
  usage_min: number;
}

export interface HidInterfaceInfo {
  path: string;
  vid: number;
  pid: number;
  version: number;
  manufacturer: string;
  product: string;
  usage_page: number;
  usage: number;
  input_len: number;
  output_len: number;
  feature_len: number;
  feature_reports: HidReportInfo[];
}

export interface DetectedDevice {
  id: string;
  vid: number;
  pid: number;
  vid_hex: string;
  pid_hex: string;
  model_name: string;
  manufacturer: string;
  product: string;
  category: DeviceCategory;
  protocol: ProtocolFamily;
  connected: boolean;
  max_dpi: number;
  buttons: number;
  vendor_paths: string[];
  interfaces: HidInterfaceInfo[];
}

export interface KnownDeviceSpec {
  vid: number;
  pid: number;
  model_name: string;
  category: DeviceCategory;
  protocol: ProtocolFamily;
  max_dpi: number;
  buttons: number;
  layout: string;
  notes: string;
}

export interface DpiStage {
  enabled: boolean;
  dpi: number;
  color: string;
}

export interface MouseLighting {
  mode: string;
  color: string;
  brightness: number;
  speed: number;
}

export interface ButtonMapping {
  button_index: number;
  button_name: string;
  action_type: string;
  value: string;
  modifiers: number;
  fire_repeats: number;
  fire_delay: number;
  macro_slot: number;
  macro_repeats: number;
}

export interface MouseProfile {
  name: string;
  polling_rate: number;
  scroll_speed: number;
  active_dpi_stage: number;
  dpi_stages: DpiStage[];
  lighting: MouseLighting;
  buttons: ButtonMapping[];
}

export interface MouseConfig {
  active_profile: number;
  profiles: MouseProfile[];
}

export interface KeyboardLighting {
  profile: number;
  mode: number;
  speed: number;
  brightness: number;
  direction: number;
  color_index: number;
  color: string;
}

export interface KeyboardKeyEntry {
  slot_index: number;
  entry_type: number;
  modifier: number;
  hid_keycode: number;
  label: string;
  raw_bytes: number[];
}

export interface KeyboardHardwareState {
  vid: number;
  pid: number;
  lighting: KeyboardLighting;
  raw_0a_hex: string;
  keymap: KeyboardKeyEntry[];
  has_factory_backup: boolean;
}

export interface MacroStep {
  kind: 'key_down' | 'key_up' | 'mouse_down' | 'mouse_up' | 'delay';
  target: string;
  delay_ms: number;
}

export interface MacroDefinition {
  id: string;
  slot: number | null;
  name: string;
  repeat_count: number;
  steps: MacroStep[];
}

export interface AutoProfileRule {
  id: string;
  name: string;
  process_name: string;
  mouse_profile: number;
  enable_game_mode: boolean;
  enabled: boolean;
}

export interface GameModeConfig {
  enabled: boolean;
  block_win: boolean;
  block_alt_tab: boolean;
  block_alt_f4: boolean;
}

export interface RgbSyncConfig {
  enabled: boolean;
  mode: string;
  color: string;
  brightness: number;
  speed: number;
}

export interface AppSettings {
  language: Language;
  start_with_windows: boolean;
  minimize_to_tray: boolean;
  auto_profile_enabled: boolean;
  floating_widget_enabled: boolean;
}

export interface AppState {
  mouse: MouseConfig;
  keyboard_lighting: KeyboardLighting;
  macros: MacroDefinition[];
  auto_profiles: AutoProfileRule[];
  game_mode: GameModeConfig;
  rgb_sync: RgbSyncConfig;
  settings: AppSettings;
}

export interface ProfileSwitchedEvent {
  rule_name: string;
  process_name: string;
  mouse_profile: number;
  game_mode_enabled: boolean;
}
