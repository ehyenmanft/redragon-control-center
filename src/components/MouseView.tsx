import React, { useState } from 'react';
import { Check, Cpu, Mouse, Palette, RefreshCw, Save, Sliders, Zap } from 'lucide-react';
import {
  ButtonMapping,
  DetectedDevice,
  Language,
  MouseConfig,
  MouseLighting,
  MouseProfile,
} from '../types';
import { useT } from '../i18n';

interface MouseViewProps {
  device?: DetectedDevice;
  config: MouseConfig;
  language: Language;
  busy: boolean;
  onChangeConfig: (cfg: MouseConfig) => void;
  onSwitchProfile: (idx: number) => void;
  onApplyLightingQuick: (profile: number, lighting: MouseLighting) => void;
  onApplyFullConfig: (cfg: MouseConfig) => void;
  onReadHardware: () => void;
  onSelectDpiStage: (profile: number, stage: number) => void;
}

const LIGHT_MODES = [
  { id: 'static', es: 'Estático', en: 'Static' },
  { id: 'breathing', es: 'Respiración', en: 'Breathing' },
  { id: 'rainbow', es: 'Arcoíris', en: 'Rainbow' },
  { id: 'breathing_rainbow', es: 'Respiración Arcoíris', en: 'Breathing Rainbow' },
  { id: 'wave', es: 'Onda RGB', en: 'Wave' },
  { id: 'flashing', es: 'Destello', en: 'Flashing' },
  { id: 'reactive', es: 'Reactivo', en: 'Reactive' },
  { id: 'reactive_button', es: 'Reactivo al Clic', en: 'Reactive Click' },
  { id: 'alternating', es: 'Alternante', en: 'Alternating' },
  { id: 'random', es: 'Aleatorio', en: 'Random' },
  { id: 'off', es: 'Apagado', en: 'Off' },
];

const BUTTON_LABELS: Record<number, { es: string; en: string }> = {
  0: { es: 'Clic Izquierdo', en: 'Left Click' },
  1: { es: 'Clic Derecho', en: 'Right Click' },
  2: { es: 'Rueda (Clic)', en: 'Middle Wheel' },
  3: { es: 'Lateral Adelante', en: 'Side Forward' },
  4: { es: 'Lateral Atrás', en: 'Side Backward' },
  5: { es: 'DPI+ / Ciclar', en: 'DPI+ / Cycle' },
  6: { es: 'DPI-', en: 'DPI-' },
  7: { es: 'Modo LED', en: 'LED Mode' },
  8: { es: 'Perfil (Base)', en: 'Profile (Bottom)' },
  9: { es: 'Scroll Arriba', en: 'Scroll Up' },
  10: { es: 'Scroll Abajo', en: 'Scroll Down' },
};

const MOUSE_FUNCTIONS = [
  { value: 'left', labelEs: 'Clic Izquierdo', labelEn: 'Left Click' },
  { value: 'right', labelEs: 'Clic Derecho', labelEn: 'Right Click' },
  { value: 'middle', labelEs: 'Clic Central', labelEn: 'Middle Click' },
  { value: 'forward', labelEs: 'Adelante (Botón 5)', labelEn: 'Forward (Btn 5)' },
  { value: 'backward', labelEs: 'Atrás (Botón 4)', labelEn: 'Backward (Btn 4)' },
  { value: 'scroll_up', labelEs: 'Scroll Arriba', labelEn: 'Scroll Up' },
  { value: 'scroll_down', labelEs: 'Scroll Abajo', labelEn: 'Scroll Down' },
];

const SPECIAL_FUNCTIONS = [
  { value: 'dpi-cycle', labelEs: 'Ciclar DPI', labelEn: 'DPI Cycle' },
  { value: 'dpi+', labelEs: 'Subir DPI (+)', labelEn: 'DPI +' },
  { value: 'dpi-', labelEs: 'Bajar DPI (-)', labelEn: 'DPI -' },
  { value: 'led_mode_switch', labelEs: 'Cambiar Modo RGB', labelEn: 'Switch LED Mode' },
  { value: 'dpi_led_toggle', labelEs: 'Alternar LED DPI', labelEn: 'Toggle DPI LED' },
  { value: 'profile_switch', labelEs: 'Cambiar Perfil', labelEn: 'Switch Profile' },
  { value: 'profile+', labelEs: 'Siguiente Perfil (+)', labelEn: 'Next Profile' },
  { value: 'profile-', labelEs: 'Perfil Anterior (-)', labelEn: 'Prev Profile' },
  { value: 'report_rate+', labelEs: 'Subir Polling Rate', labelEn: 'Report Rate +' },
];

const MEDIA_FUNCTIONS = [
  { value: 'media_play', labelEs: 'Reproducir / Pausa', labelEn: 'Play / Pause' },
  { value: 'media_stop', labelEs: 'Detener', labelEn: 'Stop' },
  { value: 'media_previous', labelEs: 'Pista Anterior', labelEn: 'Previous Track' },
  { value: 'media_next', labelEs: 'Siguiente Pista', labelEn: 'Next Track' },
  { value: 'media_volume_up', labelEs: 'Subir Volumen', labelEn: 'Volume Up' },
  { value: 'media_volume_down', labelEs: 'Bajar Volumen', labelEn: 'Volume Down' },
  { value: 'media_mute', labelEs: 'Silenciar (Mute)', labelEn: 'Mute' },
  { value: 'compatibility_copy', labelEs: 'Copiar (Ctrl+C)', labelEn: 'Copy' },
  { value: 'compatibility_paste', labelEs: 'Pegar (Ctrl+V)', labelEn: 'Paste' },
  { value: 'compatibility_cut', labelEs: 'Cortar (Ctrl+X)', labelEn: 'Cut' },
  { value: 'compatibility_show_desktop', labelEs: 'Mostrar Escritorio', labelEn: 'Show Desktop' },
];

const KEY_CHOICES = [
  'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z',
  '1', '2', '3', '4', '5', '6', '7', '8', '9', '0',
  'Space', 'Enter', 'Esc', 'Tab', 'Backspace', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12',
];

export const MouseView: React.FC<MouseViewProps> = ({
  device,
  config,
  language,
  busy,
  onChangeConfig,
  onSwitchProfile,
  onApplyLightingQuick,
  onApplyFullConfig,
  onReadHardware,
  onSelectDpiStage,
}) => {
  const t = useT(language);
  const [subTab, setSubTab] = useState<'dpi' | 'buttons' | 'rgb'>('dpi');
  const [selectedBtnIdx, setSelectedBtnIdx] = useState<number>(5);
  const [dirty, setDirty] = useState(false);

  const activeIdx = config.active_profile;
  const profile = config.profiles[activeIdx] ?? config.profiles[0];
  const maxDpi = device?.max_dpi || 7200;

  const updateProfile = (updater: (p: MouseProfile) => MouseProfile) => {
    setDirty(true);
    const nextProfiles = config.profiles.map((p, i) => (i === activeIdx ? updater(p) : p));
    onChangeConfig({ ...config, profiles: nextProfiles });
  };

  const selectedBtn: ButtonMapping =
    profile.buttons.find((b) => b.button_index === selectedBtnIdx) ?? profile.buttons[0];

  const updateButton = (patch: Partial<ButtonMapping>) => {
    updateProfile((p) => ({
      ...p,
      buttons: p.buttons.map((b) => (b.button_index === selectedBtnIdx ? { ...b, ...patch } : b)),
    }));
  };

  const rgbColor = profile.lighting.mode === 'off' ? '#252936' : profile.lighting.color;
  const animClass =
    profile.lighting.mode === 'breathing' || profile.lighting.mode === 'breathing_rainbow'
      ? 'rgb-breathing'
      : profile.lighting.mode === 'rainbow' || profile.lighting.mode === 'wave'
      ? 'rgb-rainbow'
      : '';

  const buttonCallouts = [
    { idx: 0, label: '1 · LMB', x: 76, y: 80 },
    { idx: 1, label: '2 · RMB', x: 164, y: 80 },
    { idx: 2, label: '3 · Wheel', x: 120, y: 95 },
    { idx: 3, label: '4 · Fwd', x: 46, y: 140 },
    { idx: 4, label: '5 · Back', x: 46, y: 186 },
    { idx: 5, label: '6 · DPI+', x: 120, y: 138 },
    { idx: 6, label: '7 · DPI-', x: 120, y: 166 },
    { idx: 7, label: '8 · LED', x: 120, y: 194 },
    { idx: 8, label: '9 · Prof', x: 120, y: 282 },
  ];

  return (
    <div className="space-y-5">
      {/* Header + Profile Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <Mouse className="w-5 h-5 text-[#E61E2A]" />
            {device ? device.model_name : t.mouse.title}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5 font-mono">
            {device
              ? `VID:${device.vid_hex} · PID:${device.pid_hex} · Max ${maxDpi} DPI`
              : t.common.disconnected}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {config.profiles.map((p, idx) => (
            <button
              key={idx}
              onClick={() => onSwitchProfile(idx)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                activeIdx === idx
                  ? 'bg-[#E61E2A] border-[#FF4D58] text-white shadow-[0_0_12px_rgba(230,30,42,0.4)]'
                  : 'bg-[#151824] border-[#252A3B] text-slate-300 hover:border-slate-500'
              }`}
            >
              P{idx + 1}: {p.name}
            </button>
          ))}

          <button
            onClick={() => {
              setDirty(false);
              onReadHardware();
            }}
            disabled={busy || !device}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#191D2A] hover:bg-[#23283A] border border-[#2C3246] text-xs font-semibold text-white transition cursor-pointer disabled:opacity-45"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-sky-400 ${busy ? 'animate-spin' : ''}`} />
            {t.mouse.readHardware}
          </button>

          <button
            onClick={() => {
              setDirty(false);
              onApplyFullConfig(config);
            }}
            disabled={busy || !device}
            className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-xl text-xs font-bold text-white transition cursor-pointer disabled:opacity-45 ${
              dirty
                ? 'bg-amber-500 hover:bg-amber-400 text-black shadow-[0_0_14px_rgba(245,158,11,0.45)]'
                : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            <Save className="w-3.5 h-3.5" />
            {busy ? t.common.saving : t.mouse.saveAllProfiles}
          </button>
        </div>
      </div>

      {dirty && (
        <div className="flex items-center justify-between px-4 py-2 rounded-xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-200">
          <span>{t.mouse.unsavedNotice}</span>
          <button
            onClick={() => {
              setDirty(false);
              onApplyFullConfig(config);
            }}
            disabled={busy || !device}
            className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold cursor-pointer"
          >
            {t.mouse.applyToMouse}
          </button>
        </div>
      )}

      {/* Main Split Layout: SVG Visualizer + Tabs */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Interactive SVG Mouse Visualizer */}
        <div className="xl:col-span-4 rounded-2xl border border-[#242838] bg-[#12141E] p-5 flex flex-col items-center justify-between">
          <div className="w-full flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>{t.common.profile} {activeIdx + 1}</span>
            <div className="flex items-center gap-2 font-mono">
              <span className="px-2 py-0.5 rounded-md bg-[#E61E2A]/20 border border-[#E61E2A]/45 text-[#FF858C] font-bold">
                {profile.dpi_stages[profile.active_dpi_stage ?? 0]?.dpi ?? 800} DPI
              </span>
              <span className="text-slate-300">{profile.polling_rate} Hz</span>
            </div>
          </div>

          <svg viewBox="0 0 240 360" className={`w-56 h-80 drop-shadow-2xl ${animClass}`}>
            <defs>
              <radialGradient id="mouseGlow" cx="50%" cy="60%" r="55%">
                <stop offset="0%" stopColor={rgbColor} stopOpacity="0.45" />
                <stop offset="100%" stopColor={rgbColor} stopOpacity="0" />
              </radialGradient>
            </defs>
            <ellipse cx="120" cy="200" rx="95" ry="140" fill="url(#mouseGlow)" />
            {/* Mouse Body */}
            <path
              d="M65,90 C65,40 175,40 175,90 L184,225 C186,295 155,328 120,328 C85,328 54,295 56,225 Z"
              fill="#171A25"
              stroke={rgbColor}
              strokeWidth="2.5"
            />
            {/* Split Left / Right Clicks */}
            <line x1="120" y1="48" x2="120" y2="125" stroke="#2D3348" strokeWidth="2" />
            <path d="M58,125 Q120,136 182,125" fill="none" stroke="#2D3348" strokeWidth="2" />

            {/* RGB Side Strips */}
            <path d="M58,150 Q50,220 65,280" fill="none" stroke={rgbColor} strokeWidth="3.5" strokeLinecap="round" />
            <path d="M182,150 Q190,220 175,280" fill="none" stroke={rgbColor} strokeWidth="3.5" strokeLinecap="round" />

            {/* Scroll Wheel */}
            <rect x="111" y="75" width="18" height="40" rx="7" fill="#0B0C10" stroke={rgbColor} strokeWidth="2" />

            {/* DPI & LED Buttons */}
            <rect x="113" y="136" width="14" height="16" rx="4" fill="#23283A" stroke="#3E4661" />
            <rect x="113" y="168" width="14" height="16" rx="4" fill="#23283A" stroke="#3E4661" />

            {/* Side Forward / Backward */}
            <rect x="50" y="132" width="10" height="26" rx="4" fill="#272D42" stroke={rgbColor} strokeWidth="1.2" />
            <rect x="50" y="172" width="10" height="28" rx="4" fill="#272D42" stroke={rgbColor} strokeWidth="1.2" />

            {/* Redragon Logo Crest */}
            <circle cx="120" cy="245" r="20" fill={rgbColor} fillOpacity="0.2" stroke={rgbColor} strokeWidth="1.8" />
            <text x="120" y="251" textAnchor="middle" fill="#FFFFFF" fontSize="16" fontWeight="900">
              R
            </text>

            {/* Clickable Callouts */}
            {buttonCallouts.map((c) => {
              const active = selectedBtnIdx === c.idx && subTab === 'buttons';
              return (
                <g
                  key={c.idx}
                  onClick={() => {
                    setSelectedBtnIdx(c.idx);
                    setSubTab('buttons');
                  }}
                  className="cursor-pointer"
                >
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={active ? 10 : 7}
                    fill={active ? '#E61E2A' : '#0F121B'}
                    stroke={active ? '#FFFFFF' : '#E61E2A'}
                    strokeWidth="2"
                  />
                  <text x={c.x} y={c.y + 3} textAnchor="middle" fill="#FFF" fontSize="8" fontWeight="bold">
                    {c.idx + 1}
                  </text>
                </g>
              );
            })}
          </svg>

          <div className="w-full pt-3 border-t border-[#1F2332] flex items-center justify-between text-xs">
            <span className="text-slate-400">Profile Name</span>
            <input
              type="text"
              value={profile.name}
              onChange={(e) => updateProfile((p) => ({ ...p, name: e.target.value }))}
              className="bg-[#0C0E14] border border-[#262B3D] rounded-lg px-2.5 py-1 text-right text-slate-200 text-xs w-36 focus:outline-none focus:border-[#E61E2A]"
            />
          </div>
        </div>

        {/* Right Panel: Sub-tabs */}
        <div className="xl:col-span-8 rounded-2xl border border-[#242838] bg-[#12141E] p-5 space-y-5">
          {/* Sub-tab selector */}
          <div className="flex flex-wrap gap-2 border-b border-[#222636] pb-3">
            {[
              { id: 'dpi' as const, label: t.mouse.tabDpi, icon: <Sliders className="w-4 h-4" /> },
              { id: 'buttons' as const, label: t.mouse.tabButtons, icon: <Zap className="w-4 h-4" /> },
              { id: 'rgb' as const, label: t.mouse.tabRgb, icon: <Palette className="w-4 h-4" /> },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  subTab === tab.id
                    ? 'bg-[#E61E2A] text-white'
                    : 'bg-[#181B27] text-slate-300 hover:text-white'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>

          {/* DPI & Performance Tab */}
          {subTab === 'dpi' && (
            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <h3 className="text-sm font-bold text-white">{t.mouse.dpiStages}</h3>
                  <div className="flex gap-1.5">
                    {[
                      { label: 'FPS (400/800/1600)', vals: [400, 800, 1200, 1600, 3200] },
                      { label: 'All-Round', vals: [800, 1600, 2400, 3200, 5000] },
                    ].map((pr) => (
                      <button
                        key={pr.label}
                        onClick={() =>
                          updateProfile((p) => ({
                            ...p,
                            dpi_stages: p.dpi_stages.map((s, i) => ({
                              ...s,
                              dpi: Math.min(maxDpi, pr.vals[i] ?? s.dpi),
                            })),
                          }))
                        }
                        className="px-2.5 py-1 rounded-lg bg-[#1A1E2B] hover:bg-[#23283A] border border-[#2A3045] text-[11px] text-slate-300 cursor-pointer"
                      >
                        {pr.label}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-slate-400 mb-3">{t.mouse.dpiHint}</p>

                <div className="space-y-2.5">
                  {profile.dpi_stages.map((stage, idx) => {
                    const isActiveStage = (profile.active_dpi_stage ?? 0) === idx;
                    return (
                    <div
                      key={idx}
                      className={`flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-xl border transition ${
                        isActiveStage
                          ? 'bg-[#E61E2A]/10 border-[#E61E2A]/60'
                          : 'bg-[#0E1018] border-[#202434]'
                      }`}
                    >
                      <div className="flex items-center gap-2 w-48 shrink-0">
                        <button
                          onClick={() => {
                            const enabledCount = profile.dpi_stages.filter((s) => s.enabled).length;
                            if (stage.enabled && enabledCount <= 1) return;
                            updateProfile((p) => ({
                              ...p,
                              dpi_stages: p.dpi_stages.map((s, i) =>
                                i === idx ? { ...s, enabled: !s.enabled } : s
                              ),
                            }));
                          }}
                          className={`w-5 h-5 rounded-md flex items-center justify-center border cursor-pointer shrink-0 ${
                            stage.enabled
                              ? 'bg-[#E61E2A] border-[#FF4D58] text-white'
                              : 'bg-[#191D2A] border-[#2C3246] text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onSelectDpiStage(activeIdx, idx)}
                          disabled={!stage.enabled || busy || !device}
                          title={t.mouse.setActiveDpi}
                          className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border transition cursor-pointer disabled:opacity-40 ${
                            isActiveStage
                              ? 'bg-[#E61E2A] border-[#FF4D58] text-white'
                              : 'bg-[#171B28] border-[#292F42] text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {t.mouse.stage} {idx + 1} {isActiveStage ? '★' : ''}
                        </button>
                      </div>

                      <input
                        type="range"
                        min={100}
                        max={maxDpi}
                        step={100}
                        value={stage.dpi}
                        disabled={!stage.enabled}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          updateProfile((p) => ({
                            ...p,
                            dpi_stages: p.dpi_stages.map((s, i) => (i === idx ? { ...s, dpi: val } : s)),
                          }));
                        }}
                        className="flex-1 disabled:opacity-35"
                      />

                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="number"
                          min={100}
                          max={maxDpi}
                          step={100}
                          value={stage.dpi}
                          onChange={(e) => {
                            const val = Math.max(100, Math.min(maxDpi, Number(e.target.value) || 100));
                            updateProfile((p) => ({
                              ...p,
                              dpi_stages: p.dpi_stages.map((s, i) => (i === idx ? { ...s, dpi: val } : s)),
                            }));
                          }}
                          className="w-20 bg-[#171A26] border border-[#292F42] rounded-lg px-2 py-1 text-right text-xs font-mono text-white"
                        />
                        <span className="text-[11px] text-slate-500">DPI</span>
                      </div>
                    </div>
                    );
                  })}
                </div>
              </div>

              {/* Polling Rate & Scroll Speed */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#0E1018] border border-[#202434]">
                  <h4 className="text-xs font-bold text-white mb-1">{t.mouse.pollingRate}</h4>
                  <p className="text-[11px] text-slate-400 mb-3">{t.mouse.pollingHint}</p>
                  <div className="grid grid-cols-4 gap-2">
                    {[125, 250, 500, 1000].map((hz) => (
                      <button
                        key={hz}
                        onClick={() => updateProfile((p) => ({ ...p, polling_rate: hz }))}
                        className={`py-2 rounded-lg text-xs font-bold border transition cursor-pointer ${
                          profile.polling_rate === hz
                            ? 'bg-[#E61E2A] border-[#FF4D58] text-white'
                            : 'bg-[#171B28] border-[#262B3D] text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {hz} Hz
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#0E1018] border border-[#202434]">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-bold text-white">{t.mouse.scrollSpeed}</h4>
                    <span className="text-xs font-mono text-[#E61E2A] font-bold">{profile.scroll_speed}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={20}
                    value={profile.scroll_speed}
                    onChange={(e) =>
                      updateProfile((p) => ({ ...p, scroll_speed: Number(e.target.value) }))
                    }
                    className="w-full mt-3"
                  />
                </div>
              </div>

              <button
                onClick={() => {
                  setDirty(false);
                  onApplyFullConfig(config);
                }}
                disabled={busy || !device}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white transition cursor-pointer disabled:opacity-45 flex items-center justify-center gap-2"
              >
                <Save className="w-4 h-4" />
                {busy ? t.common.saving : t.mouse.applyToMouse}
              </button>
            </div>
          )}

          {/* Buttons Tab */}
          {subTab === 'buttons' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-5 space-y-1.5 max-h-96 overflow-y-auto pr-1">
                <p className="text-xs text-slate-400 mb-2">{t.mouse.selectButtonHint}</p>
                {profile.buttons.map((b) => {
                  const active = b.button_index === selectedBtnIdx;
                  return (
                    <button
                      key={b.button_index}
                      onClick={() => setSelectedBtnIdx(b.button_index)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs border transition cursor-pointer ${
                        active
                          ? 'bg-[#E61E2A]/20 border-[#E61E2A] text-white'
                          : 'bg-[#0E1018] border-[#202434] text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <span className="font-semibold">
                        {b.button_index + 1}.{' '}
                        {BUTTON_LABELS[b.button_index]?.[language] ??
                          b.button_name.replace('button_', '').replace('_', ' ')}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {b.action_type}:{b.action_type === 'macro' ? `S${b.macro_slot}` : b.value}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="md:col-span-7 p-4 rounded-xl bg-[#0E1018] border border-[#202434] space-y-4">
                <div className="flex items-center justify-between border-b border-[#1E2231] pb-2">
                  <span className="text-sm font-bold text-white">
                    #{selectedBtn.button_index + 1} ·{' '}
                    {BUTTON_LABELS[selectedBtn.button_index]?.[language] ?? selectedBtn.button_name}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">{selectedBtn.action_type}</span>
                </div>

                <div>
                  <label className="text-xs text-slate-400 block mb-1.5">{t.mouse.actionCategory}</label>
                  <select
                    value={selectedBtn.action_type}
                    onChange={(e) => {
                      const nextType = e.target.value;
                      let nextVal = selectedBtn.value;
                      if (nextType === 'mouse') nextVal = 'left';
                      if (nextType === 'special') nextVal = 'dpi-cycle';
                      if (nextType === 'media') nextVal = 'media_play';
                      if (nextType === 'key') nextVal = 'a';
                      if (nextType === 'fire') nextVal = 'mouse_left';
                      updateButton({ action_type: nextType, value: nextVal });
                    }}
                    className="w-full bg-[#171A26] border border-[#292F42] rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option value="mouse">Mouse Button</option>
                    <option value="special">DPI / Profile / LED</option>
                    <option value="media">Multimedia & Shortcuts</option>
                    <option value="key">Keyboard Key + Modifiers</option>
                    <option value="fire">Rapid Fire</option>
                    <option value="macro">Onboard Mouse Macro (Slot 1-15)</option>
                    <option value="none">Disabled (None)</option>
                  </select>
                </div>

                {selectedBtn.action_type === 'mouse' && (
                  <div>
                    <label className="text-xs text-slate-400 block mb-1.5">{t.mouse.actionValue}</label>
                    <select
                      value={selectedBtn.value}
                      onChange={(e) => updateButton({ value: e.target.value })}
                      className="w-full bg-[#171A26] border border-[#292F42] rounded-xl px-3 py-2 text-xs text-white"
                    >
                      {MOUSE_FUNCTIONS.map((f) => (
                        <option key={f.value} value={f.value}>
                          {language === 'es' ? f.labelEs : f.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {selectedBtn.action_type === 'special' && (
                  <div>
                    <label className="text-xs text-slate-400 block mb-1.5">{t.mouse.actionValue}</label>
                    <select
                      value={selectedBtn.value}
                      onChange={(e) => updateButton({ value: e.target.value })}
                      className="w-full bg-[#171A26] border border-[#292F42] rounded-xl px-3 py-2 text-xs text-white"
                    >
                      {SPECIAL_FUNCTIONS.map((f) => (
                        <option key={f.value} value={f.value}>
                          {language === 'es' ? f.labelEs : f.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {selectedBtn.action_type === 'media' && (
                  <div>
                    <label className="text-xs text-slate-400 block mb-1.5">{t.mouse.actionValue}</label>
                    <select
                      value={selectedBtn.value}
                      onChange={(e) => updateButton({ value: e.target.value })}
                      className="w-full bg-[#171A26] border border-[#292F42] rounded-xl px-3 py-2 text-xs text-white"
                    >
                      {MEDIA_FUNCTIONS.map((f) => (
                        <option key={f.value} value={f.value}>
                          {language === 'es' ? f.labelEs : f.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {selectedBtn.action_type === 'key' && (
                  <div className="space-y-3">
                    <div>
                      <label className="text-xs text-slate-400 block mb-1.5">{t.mouse.actionValue}</label>
                      <select
                        value={selectedBtn.value}
                        onChange={(e) => updateButton({ value: e.target.value })}
                        className="w-full bg-[#171A26] border border-[#292F42] rounded-xl px-3 py-2 text-xs text-white"
                      >
                        {KEY_CHOICES.map((k) => (
                          <option key={k} value={k}>
                            {k.toUpperCase()}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-slate-400 block mb-1.5">{t.mouse.modifiers}</label>
                      <div className="flex flex-wrap gap-2">
                        {[
                          { bit: 1, label: 'Ctrl' },
                          { bit: 2, label: 'Shift' },
                          { bit: 4, label: 'Alt' },
                          { bit: 8, label: 'Win' },
                        ].map((m) => {
                          const active = (selectedBtn.modifiers & m.bit) !== 0;
                          return (
                            <button
                              key={m.bit}
                              onClick={() => updateButton({ modifiers: selectedBtn.modifiers ^ m.bit })}
                              className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                                active
                                  ? 'bg-[#E61E2A] border-[#FF4D58] text-white'
                                  : 'bg-[#171B28] border-[#292F42] text-slate-300'
                              }`}
                            >
                              {m.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {selectedBtn.action_type === 'fire' && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-slate-400 block mb-1">{t.mouse.fireRepeats}</label>
                      <input
                        type="number"
                        min={1}
                        max={255}
                        value={selectedBtn.fire_repeats}
                        onChange={(e) =>
                          updateButton({ fire_repeats: Math.max(1, Number(e.target.value) || 1) })
                        }
                        className="w-full bg-[#171A26] border border-[#292F42] rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-slate-400 block mb-1">{t.mouse.fireDelay}</label>
                      <input
                        type="number"
                        min={1}
                        max={255}
                        value={selectedBtn.fire_delay}
                        onChange={(e) =>
                          updateButton({ fire_delay: Math.max(1, Number(e.target.value) || 10) })
                        }
                        className="w-full bg-[#171A26] border border-[#292F42] rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>
                  </div>
                )}

                {selectedBtn.action_type === 'macro' && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-slate-400 block mb-1">{t.mouse.macroSlot}</label>
                      <select
                        value={selectedBtn.macro_slot}
                        onChange={(e) => updateButton({ macro_slot: Number(e.target.value) })}
                        className="w-full bg-[#171A26] border border-[#292F42] rounded-xl px-3 py-2 text-xs text-white"
                      >
                        {Array.from({ length: 15 }, (_, i) => i + 1).map((s) => (
                          <option key={s} value={s}>
                            Slot {s}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-slate-400 block mb-1">{t.mouse.macroRepeats}</label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={selectedBtn.macro_repeats}
                        onChange={(e) =>
                          updateButton({ macro_repeats: Math.max(1, Number(e.target.value) || 1) })
                        }
                        className="w-full bg-[#171A26] border border-[#292F42] rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-[#1E2231]">
                  <button
                    onClick={() => {
                      setDirty(false);
                      onApplyFullConfig(config);
                    }}
                    disabled={busy || !device}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white transition cursor-pointer disabled:opacity-45 flex items-center justify-center gap-2"
                  >
                    <Save className="w-4 h-4" />
                    {busy ? t.common.saving : t.mouse.applyToMouse}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* RGB Lighting Tab */}
          {subTab === 'rgb' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#0E1018] border border-[#202434] space-y-3">
                  <label className="text-xs font-semibold text-slate-300 block">{t.common.mode}</label>
                  <div className="grid grid-cols-2 gap-2">
                    {LIGHT_MODES.map((m) => (
                      <button
                        key={m.id}
                        onClick={() =>
                          updateProfile((p) => ({ ...p, lighting: { ...p.lighting, mode: m.id } }))
                        }
                        className={`px-3 py-2 rounded-lg text-xs font-medium border text-left transition cursor-pointer ${
                          profile.lighting.mode === m.id
                            ? 'bg-[#E61E2A]/20 border-[#E61E2A] text-white'
                            : 'bg-[#171B28] border-[#252B3D] text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {language === 'es' ? m.es : m.en}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#0E1018] border border-[#202434] space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-2">
                      {t.common.color} ({profile.lighting.color})
                    </label>
                    <div className="flex items-center gap-3">
                      <input
                        type="color"
                        value={profile.lighting.color}
                        onChange={(e) =>
                          updateProfile((p) => ({
                            ...p,
                            lighting: { ...p.lighting, color: e.target.value.toUpperCase() },
                          }))
                        }
                        className="w-12 h-10 rounded-lg bg-transparent cursor-pointer border-0"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {['#E61E2A', '#FF6B00', '#FACC15', '#22C55E', '#00E5FF', '#3B82F6', '#A855F7', '#FFFFFF'].map(
                          (sw) => (
                            <button
                              key={sw}
                              onClick={() =>
                                updateProfile((p) => ({ ...p, lighting: { ...p.lighting, color: sw } }))
                              }
                              className="w-6 h-6 rounded-full border border-white/25 cursor-pointer"
                              style={{ backgroundColor: sw }}
                            />
                          )
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-300">{t.common.brightness}</span>
                      <span className="font-mono text-[#E61E2A]">{profile.lighting.brightness} / 3</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={3}
                      value={profile.lighting.brightness}
                      onChange={(e) =>
                        updateProfile((p) => ({
                          ...p,
                          lighting: { ...p.lighting, brightness: Number(e.target.value) },
                        }))
                      }
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-300">{t.common.speed}</span>
                      <span className="font-mono text-[#E61E2A]">{profile.lighting.speed} / 8</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={8}
                      value={profile.lighting.speed}
                      onChange={(e) =>
                        updateProfile((p) => ({
                          ...p,
                          lighting: { ...p.lighting, speed: Number(e.target.value) },
                        }))
                      }
                      className="w-full"
                    />
                  </div>

                  <button
                    onClick={() => onApplyLightingQuick(activeIdx, profile.lighting)}
                    disabled={busy || !device}
                    className="w-full py-2.5 rounded-xl bg-[#E61E2A] hover:bg-[#ff2b37] text-xs font-bold text-white transition cursor-pointer disabled:opacity-45 flex items-center justify-center gap-2"
                  >
                    <Cpu className="w-4 h-4" />
                    {t.mouse.applyLightingQuick}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
