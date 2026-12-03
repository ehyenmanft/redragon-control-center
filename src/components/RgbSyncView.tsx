import React from 'react';
import { Palette, Sparkles } from 'lucide-react';
import { DetectedDevice, Language, RgbSyncConfig } from '../types';
import { useT } from '../i18n';

interface RgbSyncViewProps {
  sync: RgbSyncConfig;
  devices: DetectedDevice[];
  language: Language;
  busy: boolean;
  onChangeSync: (cfg: RgbSyncConfig) => void;
  onApplySyncAll: (cfg: RgbSyncConfig) => void;
}

const SCENES = [
  { name: 'Redragon Crimson', mode: 'static', color: '#E61E2A', brightness: 3, speed: 3 },
  { name: 'Neon Pulse', mode: 'breathing', color: '#FF007F', brightness: 3, speed: 4 },
  { name: 'Cyber Cyan', mode: 'static', color: '#00E5FF', brightness: 3, speed: 3 },
  { name: 'Rainbow Wave', mode: 'rainbow', color: '#A855F7', brightness: 3, speed: 4 },
  { name: 'Matrix Wave', mode: 'wave', color: '#22C55E', brightness: 3, speed: 4 },
  { name: 'Stealth Off', mode: 'off', color: '#000000', brightness: 1, speed: 1 },
];

export const RgbSyncView: React.FC<RgbSyncViewProps> = ({
  sync,
  devices,
  language,
  busy,
  onChangeSync,
  onApplySyncAll,
}) => {
  const t = useT(language);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
          <Palette className="w-5 h-5 text-[#E61E2A]" />
          {t.rgb.title}
        </h2>
        <p className="text-xs text-slate-400 mt-1">{t.rgb.subtitle}</p>
      </div>

      {/* Presets */}
      <div className="rounded-2xl border border-[#242838] bg-[#12141E] p-5 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">{t.rgb.presets}</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {SCENES.map((sc) => (
            <button
              key={sc.name}
              onClick={() => {
                const next: RgbSyncConfig = {
                  enabled: sc.mode !== 'off',
                  mode: sc.mode,
                  color: sc.color,
                  brightness: sc.brightness,
                  speed: sc.speed,
                };
                onChangeSync(next);
                onApplySyncAll(next);
              }}
              className="p-3 rounded-xl bg-[#181B27] hover:bg-[#202435] border border-[#282D40] text-left transition cursor-pointer group"
            >
              <div
                className="w-full h-8 rounded-lg mb-2 border border-white/10"
                style={{
                  background:
                    sc.mode === 'rainbow'
                      ? 'linear-gradient(90deg, #E61E2A, #FACC15, #22C55E, #00E5FF, #A855F7)'
                      : sc.color,
                }}
              />
              <div className="text-xs font-semibold text-slate-200 group-hover:text-white truncate">
                {sc.name}
              </div>
              <div className="text-[10px] text-slate-500 uppercase">{sc.mode}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Unified Master Control */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl border border-[#242838] bg-[#12141E] p-5 space-y-4">
          <h3 className="text-sm font-bold text-white">{t.rgb.masterControl}</h3>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {['static', 'breathing', 'rainbow', 'wave', 'reactive', 'off'].map((m) => (
              <button
                key={m}
                onClick={() => onChangeSync({ ...sync, mode: m, enabled: m !== 'off' })}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border uppercase cursor-pointer ${
                  sync.mode === m
                    ? 'bg-[#E61E2A]/20 border-[#E61E2A] text-white'
                    : 'bg-[#171B28] border-[#252B3D] text-slate-300'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4 pt-2">
            <input
              type="color"
              value={sync.color}
              onChange={(e) => onChangeSync({ ...sync, color: e.target.value.toUpperCase() })}
              className="w-14 h-11 rounded-lg bg-transparent cursor-pointer"
            />
            <div className="flex-1 space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">{t.common.brightness}</span>
                  <span className="font-mono text-[#E61E2A]">{sync.brightness} / 5</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={sync.brightness}
                  onChange={(e) => onChangeSync({ ...sync, brightness: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">{t.common.speed}</span>
                  <span className="font-mono text-[#E61E2A]">{sync.speed} / 5</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={sync.speed}
                  onChange={(e) => onChangeSync({ ...sync, speed: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
            </div>
          </div>

          <button
            onClick={() => onApplySyncAll(sync)}
            disabled={busy || devices.length === 0}
            className="w-full py-3 rounded-xl bg-[#E61E2A] hover:bg-[#ff2b37] text-sm font-bold text-white transition cursor-pointer disabled:opacity-45 flex items-center justify-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            {busy ? t.common.saving : t.rgb.applyAll}
          </button>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-[#242838] bg-[#12141E] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">Target Peripherals ({devices.length})</h3>
          {devices.map((d) => (
            <div
              key={d.id}
              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#0E1018] border border-[#202434]"
            >
              <div>
                <div className="text-xs font-semibold text-white">{d.model_name}</div>
                <div className="text-[10px] text-slate-500 font-mono">
                  {d.vid_hex}:{d.pid_hex}
                </div>
              </div>
              <span
                className="w-4 h-4 rounded-full border border-white/25"
                style={{
                  backgroundColor: sync.mode === 'off' ? '#252936' : sync.color,
                  boxShadow: sync.mode === 'off' ? 'none' : `0 0 12px ${sync.color}`,
                }}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
