import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { CheckCircle2, XCircle } from 'lucide-react';
import {
  AppSettings,
  AppState,
  DetectedDevice,
  GameModeConfig,
  HidInterfaceInfo,
  KeyboardHardwareState,
  KeyboardLighting,
  KnownDeviceSpec,
  MacroStep,
  MouseConfig,
  MouseLighting,
  NavTab,
  ProfileSwitchedEvent,
  RgbSyncConfig,
} from './types';
import { useT } from './i18n';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { MouseView } from './components/MouseView';
import { KeyboardView } from './components/KeyboardView';
import { RgbSyncView } from './components/RgbSyncView';
import { MacroView } from './components/MacroView';
import { AutoProfileView } from './components/AutoProfileView';
import { HidInspectorView } from './components/HidInspectorView';
import { SettingsView } from './components/SettingsView';

interface ToastMessage {
  id: number;
  kind: 'ok' | 'err';
  text: string;
}

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [devices, setDevices] = useState<DetectedDevice[]>([]);
  const [catalog, setCatalog] = useState<KnownDeviceSpec[]>([]);
  const [appState, setAppState] = useState<AppState | null>(null);
  const [kbHwState, setKbHwState] = useState<KeyboardHardwareState | null>(null);
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = (kind: 'ok' | 'err', text: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, kind, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((x) => x.id !== id));
    }, 4200);
  };

  const scanDevices = async () => {
    setScanning(true);
    try {
      const devs = await invoke<DetectedDevice[]>('scan_devices');
      setDevices(devs);
      const mouse = devs.find((d) => d.category === 'mouse');
      if (mouse) {
        try {
          const liveMouse = await invoke<MouseConfig>('read_mouse_hardware', {
            vid: mouse.vid,
            pid: mouse.pid,
          });
          setAppState((prev) => (prev ? { ...prev, mouse: liveMouse } : prev));
        } catch {
          // Non-fatal if mouse does not support Holtek readback
        }
      }
      const kb = devs.find((d) => d.category === 'keyboard');
      if (kb) {
        try {
          const hw = await invoke<KeyboardHardwareState>('read_keyboard_hardware', {
            vid: kb.vid,
            pid: kb.pid,
          });
          setKbHwState(hw);
          setAppState((prev) => (prev ? { ...prev, keyboard_lighting: hw.lighting } : prev));
        } catch {
          // Non-fatal if keyboard does not expose 0x0A
        }
      }
    } catch (e) {
      notify('err', String(e));
    } finally {
      setScanning(false);
    }
  };

  useEffect(() => {
    const init = async () => {
      try {
        const [loadedState, cat, autostart] = await Promise.all([
          invoke<AppState>('get_app_state'),
          invoke<KnownDeviceSpec[]>('get_device_catalog'),
          invoke<boolean>('get_autostart'),
        ]);
        loadedState.settings.start_with_windows = autostart;
        setAppState(loadedState);
        setCatalog(cat);
      } catch (e) {
        notify('err', String(e));
      }
      await scanDevices();
    };
    void init();

    const unlistenStatePromise = listen<AppState>('app-state-updated', (ev) => {
      setAppState(ev.payload);
    });

    const unlistenPromise = listen<ProfileSwitchedEvent>('profile-auto-switched', (ev) => {
      setAppState((prev) =>
        prev
          ? {
              ...prev,
              mouse: { ...prev.mouse, active_profile: ev.payload.mouse_profile },
              game_mode: { ...prev.game_mode, enabled: ev.payload.game_mode_enabled },
            }
          : prev
      );
      notify(
        'ok',
        `Auto-Profile: ${ev.payload.rule_name} (${ev.payload.process_name}) -> P${ev.payload.mouse_profile + 1}`
      );
    });

    return () => {
      void unlistenStatePromise.then((fn) => fn());
      void unlistenPromise.then((fn) => fn());
    };
  }, []);

  if (!appState) {
    return (
      <div className="h-screen w-screen bg-[#0B0C10] flex items-center justify-center text-slate-400 text-sm">
        Redragon Control Center...
      </div>
    );
  }

  const t = useT(appState.settings.language);
  const mouseDev = devices.find((d) => d.category === 'mouse');
  const kbDev = devices.find((d) => d.category === 'keyboard');

  const persistState = async (next: AppState) => {
    setAppState(next);
    try {
      await invoke('save_app_state', { newState: next });
    } catch (e) {
      notify('err', String(e));
    }
  };

  const handleSwitchMouseProfile = async (idx: number) => {
    const next: AppState = {
      ...appState,
      mouse: { ...appState.mouse, active_profile: idx },
    };
    setAppState(next);
    try {
      await invoke('switch_mouse_profile', {
        vid: mouseDev?.vid ?? null,
        pid: mouseDev?.pid ?? null,
        profile: idx,
      });
      notify('ok', `${t.common.profile} ${idx + 1} ${t.common.active}`);
    } catch (e) {
      notify('err', String(e));
    }
  };

  const handleApplyMouseLighting = async (profile: number, lighting: MouseLighting) => {
    setBusy(true);
    try {
      await invoke('apply_mouse_lighting', {
        vid: mouseDev?.vid ?? null,
        pid: mouseDev?.pid ?? null,
        profile,
        lighting,
      });
      notify('ok', t.common.saved);
    } catch (e) {
      notify('err', String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleApplyMouseFull = async (config: MouseConfig) => {
    setBusy(true);
    try {
      await invoke('apply_mouse_config', {
        vid: mouseDev?.vid ?? null,
        pid: mouseDev?.pid ?? null,
        config,
      });
      notify('ok', t.common.saved);
    } catch (e) {
      notify('err', String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleReadMouse = async () => {
    if (!mouseDev) return;
    setBusy(true);
    try {
      const liveMouse = await invoke<MouseConfig>('read_mouse_hardware', {
        vid: mouseDev.vid,
        pid: mouseDev.pid,
      });
      setAppState((prev) => (prev ? { ...prev, mouse: liveMouse } : prev));
      notify('ok', t.common.saved);
    } catch (e) {
      notify('err', String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleSelectDpiStage = async (profile: number, stage: number) => {
    setBusy(true);
    try {
      await invoke('set_mouse_dpi_stage', {
        vid: mouseDev?.vid ?? null,
        pid: mouseDev?.pid ?? null,
        profile,
        stage,
      });
      notify('ok', `DPI ${stage + 1} ${t.common.active}`);
    } catch (e) {
      notify('err', String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleReadKeyboard = async () => {
    if (!kbDev) return;
    setBusy(true);
    try {
      const hw = await invoke<KeyboardHardwareState>('read_keyboard_hardware', {
        vid: kbDev.vid,
        pid: kbDev.pid,
      });
      setKbHwState(hw);
      setAppState((prev) => (prev ? { ...prev, keyboard_lighting: hw.lighting } : prev));
      notify('ok', t.common.saved);
    } catch (e) {
      notify('err', String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleApplyKeyboardLighting = async (lighting: KeyboardLighting) => {
    setBusy(true);
    try {
      await invoke('apply_keyboard_lighting', {
        vid: kbDev?.vid ?? null,
        pid: kbDev?.pid ?? null,
        lighting,
      });
      setAppState((prev) => (prev ? { ...prev, keyboard_lighting: lighting } : prev));
      notify('ok', t.common.saved);
    } catch (e) {
      notify('err', String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleRemapKey = async (slotIndex: number, modifier: number, hidKeycode: number) => {
    setBusy(true);
    try {
      await invoke('apply_keyboard_key_remap', {
        vid: kbDev?.vid ?? null,
        pid: kbDev?.pid ?? null,
        slotIndex,
        modifier,
        hidKeycode,
      });
      await handleReadKeyboard();
    } catch (e) {
      notify('err', String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreKeyboardBackup = async () => {
    setBusy(true);
    try {
      await invoke('restore_keyboard_backup', {
        vid: kbDev?.vid ?? null,
        pid: kbDev?.pid ?? null,
      });
      await handleReadKeyboard();
    } catch (e) {
      notify('err', String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleSyncRgbAll = async (sync: RgbSyncConfig) => {
    setBusy(true);
    try {
      const synced = await invoke<string[]>('sync_rgb_all', { sync });
      setAppState((prev) => (prev ? { ...prev, rgb_sync: sync } : prev));
      notify('ok', `${t.rgb.syncedSuccess}: ${synced.join(', ') || 'OK'}`);
    } catch (e) {
      notify('err', String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateGameMode = async (cfg: GameModeConfig) => {
    setAppState((prev) => (prev ? { ...prev, game_mode: cfg } : prev));
    try {
      await invoke('set_game_mode', { config: cfg });
    } catch (e) {
      notify('err', String(e));
    }
  };

  const handleWriteMouseMacro = async (slot: number, steps: MacroStep[]) => {
    setBusy(true);
    try {
      await invoke('write_mouse_macro', {
        vid: mouseDev?.vid ?? null,
        pid: mouseDev?.pid ?? null,
        slot,
        steps,
      });
      notify('ok', `Macro -> Mouse Slot ${slot}`);
    } catch (e) {
      notify('err', String(e));
    } finally {
      setBusy(false);
    }
  };

  const handlePlaySoftwareMacro = async (steps: MacroStep[], repeatCount: number) => {
    try {
      await invoke('play_macro', { steps, repeatCount });
    } catch (e) {
      notify('err', String(e));
    }
  };

  const handleToggleAutostart = async (enabled: boolean) => {
    try {
      await invoke('set_autostart', { enabled });
      setAppState((prev) =>
        prev ? { ...prev, settings: { ...prev.settings, start_with_windows: enabled } } : prev
      );
      notify('ok', t.common.saved);
    } catch (e) {
      notify('err', String(e));
    }
  };

  const handleToggleWidget = async (visible?: boolean) => {
    try {
      const next = await invoke<boolean>('toggle_floating_widget', {
        visible: visible ?? null,
      });
      setAppState((prev) =>
        prev
          ? { ...prev, settings: { ...prev.settings, floating_widget_enabled: next } }
          : prev
      );
    } catch (e) {
      notify('err', String(e));
    }
  };

  return (
    <div className="flex h-screen w-screen bg-[#0B0C10] text-slate-100 overflow-hidden">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        devices={devices}
        scanning={scanning}
        onRescan={() => void scanDevices()}
        language={appState.settings.language}
        onToggleLanguage={() => {
          const nextLang = appState.settings.language === 'es' ? 'en' : 'es';
          void persistState({
            ...appState,
            settings: { ...appState.settings, language: nextLang },
          });
        }}
        gameMode={appState.game_mode}
        onToggleGameMode={() =>
          void handleUpdateGameMode({ ...appState.game_mode, enabled: !appState.game_mode.enabled })
        }
        widgetEnabled={appState.settings.floating_widget_enabled}
        onToggleWidget={() => void handleToggleWidget()}
      />

      <main className="flex-1 overflow-y-auto p-6 lg:p-8 relative">
        {activeTab === 'dashboard' && (
          <DashboardView
            devices={devices}
            appState={appState}
            scanning={scanning}
            onRescan={() => void scanDevices()}
            onNavigate={setActiveTab}
            onSwitchMouseProfile={(idx) => void handleSwitchMouseProfile(idx)}
            onToggleGameMode={() =>
              void handleUpdateGameMode({ ...appState.game_mode, enabled: !appState.game_mode.enabled })
            }
            onQuickRgbSync={(color, mode) =>
              void handleSyncRgbAll({
                ...appState.rgb_sync,
                enabled: mode !== 'off',
                color,
                mode,
              })
            }
          />
        )}

        {activeTab === 'mouse' && (
          <MouseView
            device={mouseDev}
            config={appState.mouse}
            language={appState.settings.language}
            busy={busy}
            onChangeConfig={(mouse) => void persistState({ ...appState, mouse })}
            onSwitchProfile={(idx) => void handleSwitchMouseProfile(idx)}
            onApplyLightingQuick={(p, l) => void handleApplyMouseLighting(p, l)}
            onApplyFullConfig={(cfg) => void handleApplyMouseFull(cfg)}
            onReadHardware={() => void handleReadMouse()}
            onSelectDpiStage={(p, s) => void handleSelectDpiStage(p, s)}
          />
        )}

        {activeTab === 'keyboard' && (
          <KeyboardView
            device={kbDev}
            lighting={appState.keyboard_lighting}
            hwState={kbHwState}
            gameMode={appState.game_mode}
            language={appState.settings.language}
            busy={busy}
            onChangeLighting={(keyboard_lighting) =>
              setAppState((prev) => (prev ? { ...prev, keyboard_lighting } : prev))
            }
            onReadHardware={() => void handleReadKeyboard()}
            onApplyLighting={(l) => void handleApplyKeyboardLighting(l)}
            onRemapKey={(slot, mod, code) => void handleRemapKey(slot, mod, code)}
            onRestoreBackup={() => void handleRestoreKeyboardBackup()}
            onUpdateGameMode={(gm) => void handleUpdateGameMode(gm)}
          />
        )}

        {activeTab === 'rgb' && (
          <RgbSyncView
            sync={appState.rgb_sync}
            devices={devices}
            language={appState.settings.language}
            busy={busy}
            onChangeSync={(rgb_sync) => setAppState((prev) => (prev ? { ...prev, rgb_sync } : prev))}
            onApplySyncAll={(s) => void handleSyncRgbAll(s)}
          />
        )}

        {activeTab === 'macros' && (
          <MacroView
            macros={appState.macros}
            mouseDevice={mouseDev}
            language={appState.settings.language}
            busy={busy}
            onChangeMacros={(macros) => void persistState({ ...appState, macros })}
            onWriteMouseMacro={(slot, steps) => void handleWriteMouseMacro(slot, steps)}
            onPlaySoftwareMacro={(steps, rep) => void handlePlaySoftwareMacro(steps, rep)}
          />
        )}

        {activeTab === 'autoprofiles' && (
          <AutoProfileView
            enabled={appState.settings.auto_profile_enabled}
            rules={appState.auto_profiles}
            mouseProfiles={appState.mouse.profiles}
            language={appState.settings.language}
            onToggleEnabled={(auto_profile_enabled) =>
              void persistState({
                ...appState,
                settings: { ...appState.settings, auto_profile_enabled },
              })
            }
            onChangeRules={(auto_profiles) => void persistState({ ...appState, auto_profiles })}
            onListProcesses={() => invoke<string[]>('list_processes')}
          />
        )}

        {activeTab === 'inspector' && (
          <HidInspectorView
            language={appState.settings.language}
            onEnumerateAll={() => invoke<HidInterfaceInfo[]>('hid_enumerate_all')}
            onReadFeature={(path, reportId, length) =>
              invoke<number[]>('hid_read_feature', { path, reportId, length })
            }
            onWriteFeature={(path, data, collectionFeatureLen, unsafeUnlocked) =>
              invoke<void>('hid_write_feature', {
                path,
                data,
                collectionFeatureLen,
                unsafeUnlocked,
              })
            }
            onExportJson={() => invoke<string>('export_config_json')}
            onImportJson={async (json) => {
              try {
                const imported = await invoke<AppState>('import_config_json', { json });
                setAppState(imported);
                notify('ok', t.common.saved);
              } catch (e) {
                notify('err', String(e));
              }
            }}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={appState.settings}
            catalog={catalog}
            onChangeSettings={(settings: AppSettings) => void persistState({ ...appState, settings })}
            onToggleAutostart={(en) => void handleToggleAutostart(en)}
            onToggleWidget={(en) => void handleToggleWidget(en)}
          />
        )}
      </main>

      {/* Toast Notifications */}
      <div className="fixed bottom-5 right-5 z-50 space-y-2 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-xl border shadow-2xl text-xs font-semibold ${
              toast.kind === 'ok'
                ? 'bg-[#121923] border-emerald-500/45 text-emerald-200'
                : 'bg-[#1F1216] border-[#E61E2A]/60 text-rose-200'
            }`}
          >
            {toast.kind === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <XCircle className="w-4 h-4 text-[#E61E2A] shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
