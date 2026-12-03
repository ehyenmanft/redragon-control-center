import React from 'react';
import {
  ArrowRight,
  Cpu,
  Keyboard,
  Layers,
  Mouse,
  Palette,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AppState, DetectedDevice, NavTab } from '../types';
import { useT } from '../i18n';

interface DashboardViewProps {
  devices: DetectedDevice[];
  appState: AppState;
  scanning: boolean;
  onRescan: () => void;
  onNavigate: (tab: NavTab) => void;
  onSwitchMouseProfile: (profileIdx: number) => void;
  onToggleGameMode: () => void;
  onQuickRgbSync: (color: string, mode: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  devices,
  appState,
  scanning,
  onRescan,
  onNavigate,
  onSwitchMouseProfile,
  onToggleGameMode,
  onQuickRgbSync,
}) => {
  const t = useT(appState.settings.language);
  const activeProfile = appState.mouse.profiles[appState.mouse.active_profile] ?? appState.mouse.profiles[0];

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-[#262A3C] bg-gradient-to-br from-[#161924] via-[#12141E] to-[#1D0F14] p-6">
        <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-[#E61E2A]/15 blur-3xl pointer-events-none" />
        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E61E2A]/15 border border-[#E61E2A]/35 text-[#FF4D58] text-xs font-semibold mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              Win32 Native HID Engine
            </div>
            <h2 className="text-2xl font-bold text-white tracking-tight">{t.dashboard.heroTitle}</h2>
            <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">{t.dashboard.heroDesc}</p>
          </div>
          <button
            onClick={onRescan}
            disabled={scanning}
            className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1D2130] hover:bg-[#262B3D] border border-[#2E344A] text-sm font-semibold text-white transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 text-[#E61E2A] ${scanning ? 'animate-spin' : ''}`} />
            {t.common.rescan}
          </button>
        </div>
      </div>

      {/* Detected Devices */}
      <div>
        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400 mb-3">
          {t.dashboard.connectedDevices}
        </h3>
        {devices.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#2C3144] bg-[#12141D] p-8 text-center text-slate-400 text-sm">
            {t.dashboard.noDevices}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {devices.map((dev) => {
              const isMouse = dev.category === 'mouse';
              const isKb = dev.category === 'keyboard';
              const glowColor = isMouse
                ? activeProfile?.lighting.color || '#E61E2A'
                : appState.keyboard_lighting.color || '#38BDF8';
              return (
                <div
                  key={dev.id}
                  className="rounded-2xl border border-[#242838] bg-[#131620] p-5 hover:border-[#E61E2A]/45 transition group"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <div
                        className="w-12 h-12 rounded-xl flex items-center justify-center border border-white/10"
                        style={{
                          background: `radial-gradient(circle at center, ${glowColor}33, #191C28)`,
                          boxShadow: `0 0 18px ${glowColor}28`,
                        }}
                      >
                        {isMouse ? (
                          <Mouse className="w-6 h-6" style={{ color: glowColor }} />
                        ) : isKb ? (
                          <Keyboard className="w-6 h-6" style={{ color: glowColor }} />
                        ) : (
                          <Cpu className="w-6 h-6 text-emerald-400" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-base font-bold text-white">{dev.model_name}</h4>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            {t.common.connected}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5 font-mono">
                          VID:{dev.vid_hex} · PID:{dev.pid_hex} · {dev.manufacturer || 'Redragon'}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => onNavigate(isMouse ? 'mouse' : isKb ? 'keyboard' : 'inspector')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E61E2A] hover:bg-[#ff2b37] text-xs font-semibold text-white transition cursor-pointer"
                    >
                      {t.dashboard.configureDevice}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="mt-4 pt-3.5 border-t border-[#1F2332] grid grid-cols-3 gap-2 text-xs">
                    {isMouse ? (
                      <>
                        <div className="bg-[#0F1119] rounded-lg px-3 py-2">
                          <span className="text-slate-500 block text-[10px]">{t.common.profile}</span>
                          <span className="font-semibold text-slate-200">{activeProfile?.name}</span>
                        </div>
                        <div className="bg-[#0F1119] rounded-lg px-3 py-2">
                          <span className="text-slate-500 block text-[10px]">Polling Rate</span>
                          <span className="font-semibold text-slate-200">{activeProfile?.polling_rate} Hz</span>
                        </div>
                        <div className="bg-[#0F1119] rounded-lg px-3 py-2">
                          <span className="text-slate-500 block text-[10px]">Max DPI</span>
                          <span className="font-semibold text-slate-200">{dev.max_dpi} DPI</span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="bg-[#0F1119] rounded-lg px-3 py-2">
                          <span className="text-slate-500 block text-[10px]">HID Collections</span>
                          <span className="font-semibold text-slate-200">{dev.interfaces.length}</span>
                        </div>
                        <div className="bg-[#0F1119] rounded-lg px-3 py-2">
                          <span className="text-slate-500 block text-[10px]">Protocol</span>
                          <span className="font-semibold text-slate-200 truncate block">
                            {dev.protocol.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="bg-[#0F1119] rounded-lg px-3 py-2">
                          <span className="text-slate-500 block text-[10px]">RGB Mode</span>
                          <span className="font-semibold text-slate-200">#{appState.keyboard_lighting.mode}</span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Actions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Quick Mouse Profiles */}
        <div className="rounded-2xl border border-[#242838] bg-[#131620] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-white mb-3">
            <Mouse className="w-4 h-4 text-[#E61E2A]" />
            {t.dashboard.quickProfiles}
          </div>
          <div className="grid grid-cols-5 gap-2">
            {appState.mouse.profiles.map((p, idx) => {
              const active = appState.mouse.active_profile === idx;
              return (
                <button
                  key={idx}
                  onClick={() => onSwitchMouseProfile(idx)}
                  title={p.name}
                  className={`py-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    active
                      ? 'bg-[#E61E2A] border-[#FF4D58] text-white shadow-[0_0_12px_rgba(230,30,42,0.45)]'
                      : 'bg-[#191D2A] border-[#272C3E] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  P{idx + 1}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-slate-400 mt-3 truncate">
            {t.common.active}: <span className="text-white font-semibold">{activeProfile?.name}</span>
          </p>
        </div>

        {/* Quick RGB Sync */}
        <div className="rounded-2xl border border-[#242838] bg-[#131620] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-white mb-3">
            <Palette className="w-4 h-4 text-[#E61E2A]" />
            {t.dashboard.quickRgb}
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            {[
              { color: '#E61E2A', mode: 'static', label: 'Crimson' },
              { color: '#00E5FF', mode: 'breathing', label: 'Cyber' },
              { color: '#A855F7', mode: 'rainbow', label: 'Rainbow' },
              { color: '#10B981', mode: 'wave', label: 'Emerald' },
              { color: '#000000', mode: 'off', label: 'Off' },
            ].map((preset) => (
              <button
                key={preset.label}
                onClick={() => onQuickRgbSync(preset.color, preset.mode)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#191D2A] hover:bg-[#222738] border border-[#272C3E] text-xs text-slate-200 transition cursor-pointer"
              >
                <span
                  className="w-3 h-3 rounded-full border border-white/25"
                  style={{ backgroundColor: preset.color }}
                />
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Game Mode & Auto Profile */}
        <div className="rounded-2xl border border-[#242838] bg-[#131620] p-5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-semibold text-white">
                <ShieldCheck className="w-4 h-4 text-[#E61E2A]" />
                {t.common.gameMode}
              </span>
              <button
                onClick={onToggleGameMode}
                className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                  appState.game_mode.enabled
                    ? 'bg-[#E61E2A] text-white'
                    : 'bg-[#212534] text-slate-400 hover:text-white'
                }`}
              >
                {appState.game_mode.enabled ? t.common.active : t.common.inactive}
              </button>
            </div>
            <p className="text-xs text-slate-400 mt-1.5">{t.dashboard.gameModeDesc}</p>
          </div>
          <button
            onClick={() => onNavigate('autoprofiles')}
            className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0F1119] hover:bg-[#181C28] border border-[#232738] text-xs text-slate-300 transition cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Layers className="w-3.5 h-3.5 text-sky-400" />
              {t.nav.autoprofiles} ({appState.auto_profiles.length})
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
