import React, { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { Maximize2, Mouse, ShieldCheck, X } from 'lucide-react';
import { AppState, DetectedDevice, ProfileSwitchedEvent } from '../types';
import { useT } from '../i18n';

export const FloatingWidget: React.FC = () => {
  const [appState, setAppState] = useState<AppState | null>(null);
  const [devices, setDevices] = useState<DetectedDevice[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const [st, devs] = await Promise.all([
          invoke<AppState>('get_app_state'),
          invoke<DetectedDevice[]>('scan_devices'),
        ]);
        setAppState(st);
        setDevices(devs);
      } catch {
        // Ignore transient init errors
      }
    };
    void load();

    const unlistenState = listen<AppState>('app-state-updated', (ev) => {
      setAppState(ev.payload);
    });
    const unlistenAuto = listen<ProfileSwitchedEvent>('profile-auto-switched', (ev) => {
      setAppState((prev) =>
        prev
          ? {
              ...prev,
              mouse: { ...prev.mouse, active_profile: ev.payload.mouse_profile },
              game_mode: { ...prev.game_mode, enabled: ev.payload.game_mode_enabled },
            }
          : prev
      );
    });

    return () => {
      void unlistenState.then((fn) => fn());
      void unlistenAuto.then((fn) => fn());
    };
  }, []);

  if (!appState) {
    return null;
  }

  const t = useT(appState.settings.language);
  const activeProfileIdx = appState.mouse.active_profile;
  const activeProfile = appState.mouse.profiles[activeProfileIdx] ?? appState.mouse.profiles[0];
  const mouseDev = devices.find((d) => d.category === 'mouse');

  const switchProfile = async (idx: number) => {
    setBusy(true);
    try {
      await invoke('switch_mouse_profile', {
        vid: mouseDev?.vid ?? null,
        pid: mouseDev?.pid ?? null,
        profile: idx,
      });
    } finally {
      setBusy(false);
    }
  };

  const switchDpiStage = async (stage: number) => {
    setBusy(true);
    try {
      await invoke('set_mouse_dpi_stage', {
        vid: mouseDev?.vid ?? null,
        pid: mouseDev?.pid ?? null,
        profile: activeProfileIdx,
        stage,
      });
    } finally {
      setBusy(false);
    }
  };

  const toggleGameMode = async () => {
    setBusy(true);
    try {
      await invoke('set_game_mode', {
        config: { ...appState.game_mode, enabled: !appState.game_mode.enabled },
      });
    } finally {
      setBusy(false);
    }
  };

  const syncRgb = async (color: string, mode: string) => {
    setBusy(true);
    try {
      await invoke('sync_rgb_all', {
        sync: {
          ...appState.rgb_sync,
          enabled: mode !== 'off',
          color,
          mode,
        },
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-screen h-screen p-1 bg-transparent select-none overflow-hidden">
      <div className="w-full h-full rounded-2xl bg-[#0D0F16]/95 border border-[#E61E2A]/60 shadow-[0_10px_28px_rgba(0,0,0,0.75)] flex flex-col justify-between p-2.5">
        {/* Draggable Top Bar */}
        <div
          data-tauri-drag-region
          className="flex items-center justify-between gap-2 cursor-move pb-1.5 border-b border-[#222636]"
        >
          <div data-tauri-drag-region className="flex items-center gap-2 min-w-0">
            <div
              data-tauri-drag-region
              className="w-5 h-5 rounded-md bg-gradient-to-br from-[#E61E2A] to-[#8F0E16] flex items-center justify-center text-[11px] font-black text-white shrink-0"
            >
              R
            </div>
            <span data-tauri-drag-region className="text-[11px] font-bold tracking-wider text-white truncate">
              {t.widget.title}
            </span>
            <span
              data-tauri-drag-region
              className="px-1.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[9px] font-semibold text-emerald-300 shrink-0"
            >
              {devices.length} USB
            </span>
          </div>

          <div
            className="flex items-center gap-1 shrink-0"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => void invoke('open_main_window')}
              title={t.widget.openApp}
              className="p-1 rounded-lg bg-[#171B27] hover:bg-[#23283A] text-slate-300 hover:text-white transition cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
            <button
              onClick={() => void invoke('toggle_floating_widget', { visible: false })}
              title={t.widget.hide}
              className="p-1 rounded-lg bg-[#171B27] hover:bg-[#E61E2A] text-slate-300 hover:text-white transition cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Mouse Profiles P1..P5 */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] text-slate-400 px-0.5">
            <span className="flex items-center gap-1 truncate">
              <Mouse className="w-3 h-3 text-[#E61E2A]" />
              {activeProfile?.name}
            </span>
            <span className="font-mono text-slate-300">{activeProfile?.polling_rate}Hz</span>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {appState.mouse.profiles.map((p, idx) => {
              const active = activeProfileIdx === idx;
              return (
                <button
                  key={idx}
                  disabled={busy}
                  title={p.name}
                  onClick={() => void switchProfile(idx)}
                  className={`py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer disabled:opacity-50 ${
                    active
                      ? 'bg-[#E61E2A] border-[#FF4D58] text-white shadow-[0_0_10px_rgba(230,30,42,0.45)]'
                      : 'bg-[#171B27] border-[#262B3D] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  P{idx + 1}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-5 gap-1 pt-0.5">
            {(activeProfile?.dpi_stages ?? []).slice(0, 5).map((st, idx) => {
              const activeDpi = (activeProfile?.active_dpi_stage ?? 0) === idx;
              return (
                <button
                  key={idx}
                  disabled={busy || !st.enabled}
                  title={`DPI ${idx + 1}: ${st.dpi}`}
                  onClick={() => void switchDpiStage(idx)}
                  className={`py-0.5 rounded-md text-[10px] font-mono border transition cursor-pointer disabled:opacity-35 ${
                    activeDpi
                      ? 'bg-sky-500/25 border-sky-400 text-sky-200 font-bold'
                      : 'bg-[#121520] border-[#23283A] text-slate-400 hover:text-white'
                  }`}
                >
                  {st.dpi}
                </button>
              );
            })}
          </div>
        </div>

        {/* Game Mode + Quick RGB Sync */}
        <div className="flex items-center justify-between gap-1.5 pt-1">
          <button
            disabled={busy}
            onClick={() => void toggleGameMode()}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
              appState.game_mode.enabled
                ? 'bg-[#E61E2A]/25 border-[#E61E2A] text-white'
                : 'bg-[#171B27] border-[#262B3D] text-slate-400 hover:text-white'
            }`}
          >
            <ShieldCheck className={`w-3 h-3 ${appState.game_mode.enabled ? 'text-[#E61E2A]' : 'text-slate-500'}`} />
            GAME {appState.game_mode.enabled ? 'ON' : 'OFF'}
          </button>

          <div className="flex items-center gap-1">
            {[
              { color: '#E61E2A', mode: 'static', title: 'Crimson' },
              { color: '#00E5FF', mode: 'static', title: 'Cyber' },
              { color: '#A855F7', mode: 'rainbow', title: 'Rainbow' },
              { color: '#000000', mode: 'off', title: 'Off' },
            ].map((sw) => (
              <button
                key={sw.title}
                disabled={busy}
                title={`RGB: ${sw.title}`}
                onClick={() => void syncRgb(sw.color, sw.mode)}
                className="w-6 h-6 rounded-lg border border-white/20 hover:scale-105 transition cursor-pointer flex items-center justify-center"
                style={{
                  background:
                    sw.mode === 'rainbow'
                      ? 'linear-gradient(135deg, #E61E2A, #FACC15, #22C55E, #00E5FF, #A855F7)'
                      : sw.color,
                }}
              >
                {sw.mode === 'off' && <span className="text-[8px] font-bold text-slate-300">OFF</span>}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
