import React, { useState } from 'react';
import { Keyboard, Palette, RefreshCw, RotateCcw, ShieldAlert, ShieldCheck, Zap } from 'lucide-react';
import {
  DetectedDevice,
  GameModeConfig,
  KeyboardHardwareState,
  KeyboardKeyEntry,
  KeyboardLighting,
  Language,
} from '../types';
import { useT } from '../i18n';

interface KeyboardViewProps {
  device?: DetectedDevice;
  lighting: KeyboardLighting;
  hwState: KeyboardHardwareState | null;
  gameMode: GameModeConfig;
  language: Language;
  busy: boolean;
  onChangeLighting: (l: KeyboardLighting) => void;
  onReadHardware: () => void;
  onApplyLighting: (l: KeyboardLighting) => void;
  onRemapKey: (slotIndex: number, modifier: number, hidKeycode: number) => void;
  onRestoreBackup: () => void;
  onUpdateGameMode: (cfg: GameModeConfig) => void;
}

const KB_MODES = [
  { id: 0, es: 'Apagado', en: 'Off' },
  { id: 1, es: 'Estático', en: 'Static' },
  { id: 2, es: 'Respiración', en: 'Breathing' },
  { id: 3, es: 'Neón / Espectro', en: 'Neon / Spectrum' },
  { id: 4, es: 'Reactivo (Tecla)', en: 'Reactive Key' },
  { id: 5, es: 'Onda Lateral', en: 'Side Wave' },
  { id: 6, es: 'Onda Diagonal', en: 'Diagonal Wave' },
  { id: 7, es: 'Cascada', en: 'Waterfall' },
  { id: 8, es: 'Flujo Arcoíris', en: 'Rainbow Flow' },
  { id: 9, es: 'Estrellas', en: 'Stars / Twinkle' },
  { id: 10, es: 'Onda Expansiva', en: 'Ripple' },
  { id: 11, es: 'Serpiente', en: 'Snake' },
  { id: 12, es: 'Personalizado / Juego', en: 'Custom / Game' },
  { id: 13, es: 'Pulso', en: 'Pulse' },
  { id: 14, es: 'Brillo Constante', en: 'Glow' },
  { id: 15, es: 'Matriz', en: 'Matrix' },
  { id: 16, es: 'Resplandor', en: 'Blossom' },
  { id: 17, es: 'Barrido', en: 'Sweep' },
  { id: 18, es: 'Espectro Pro', en: 'Spectrum Pro' },
];

const KEY_ROWS = [
  ['Esc', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12'],
  ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'Backspace'],
  ['Tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', '\\'],
  ['CapsLock', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'", 'Enter'],
  ['LShift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', 'RShift'],
  ['LCtrl', 'LWin', 'LAlt', 'Space', 'RAlt', 'FN', 'RCtrl'],
];

const REMAP_HID_CODES = [
  { code: 0x04, label: 'A' }, { code: 0x05, label: 'B' }, { code: 0x06, label: 'C' },
  { code: 0x07, label: 'D' }, { code: 0x08, label: 'E' }, { code: 0x09, label: 'F' },
  { code: 0x1A, label: 'W' }, { code: 0x16, label: 'S' }, { code: 0x28, label: 'Enter' },
  { code: 0x29, label: 'Esc' }, { code: 0x2B, label: 'Tab' }, { code: 0x2C, label: 'Space' },
  { code: 0x39, label: 'CapsLock' }, { code: 0x3A, label: 'F1' }, { code: 0x3B, label: 'F2' },
  { code: 0x4C, label: 'Delete' }, { code: 0xE0, label: 'LCtrl' },
];

export const KeyboardView: React.FC<KeyboardViewProps> = ({
  device,
  lighting,
  hwState,
  gameMode,
  language,
  busy,
  onChangeLighting,
  onReadHardware,
  onApplyLighting,
  onRemapKey,
  onRestoreBackup,
  onUpdateGameMode,
}) => {
  const t = useT(language);
  const [subTab, setSubTab] = useState<'rgb' | 'keymap' | 'gamemode'>('rgb');
  const [selectedSlot, setSelectedSlot] = useState<KeyboardKeyEntry | null>(null);
  const [remapCode, setRemapCode] = useState<number>(0x04);
  const [remapMod, setRemapMod] = useState<number>(0);

  const glowColor = lighting.mode === 0 ? '#232838' : lighting.color;
  const animClass =
    lighting.mode === 2 ? 'rgb-breathing' : lighting.mode === 8 || lighting.mode === 3 ? 'rgb-rainbow' : '';

  const decodedActiveKeys = (hwState?.keymap ?? []).filter(
    (k) => k.hid_keycode !== 0 && k.label !== 'Empty'
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <Keyboard className="w-5 h-5 text-sky-400" />
            {device ? device.model_name : t.keyboard.title}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5 font-mono">
            {device
              ? `VID:${device.vid_hex} · PID:${device.pid_hex} · ${device.interfaces.length} HID Interfaces`
              : t.common.disconnected}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onReadHardware}
            disabled={busy || !device}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#191D2A] hover:bg-[#23283A] border border-[#2C3246] text-xs font-semibold text-white cursor-pointer disabled:opacity-45"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-sky-400 ${busy ? 'animate-spin' : ''}`} />
            {t.keyboard.readHardware}
          </button>

          <button
            onClick={onRestoreBackup}
            disabled={busy || !device || !hwState?.has_factory_backup}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#191D2A] hover:bg-[#23283A] border border-[#2C3246] text-xs font-semibold text-amber-300 cursor-pointer disabled:opacity-40"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t.keyboard.restoreBackup}
          </button>
        </div>
      </div>

      {/* Safety Notice */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-200">
        <span className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          {t.keyboard.safeNotice}
        </span>
        <span className="text-[11px] text-emerald-300/80">
          {hwState?.has_factory_backup ? t.keyboard.backupReady : t.keyboard.noBackupYet}
        </span>
      </div>

      {/* Visual Mechanical Keyboard Preview */}
      <div className="rounded-2xl border border-[#242838] bg-[#11131C] p-5 overflow-x-auto">
        <div
          className={`min-w-[680px] p-4 rounded-xl bg-[#0A0B10] border border-[#252A3C] space-y-1.5 ${animClass}`}
          style={{ boxShadow: `0 0 28px ${glowColor}22` }}
        >
          {KEY_ROWS.map((row, rIdx) => (
            <div key={rIdx} className="flex gap-1.5">
              {row.map((keyLabel) => {
                const isWide =
                  keyLabel === 'Space'
                    ? 'flex-[5]'
                    : keyLabel === 'Backspace' || keyLabel === 'Enter' || keyLabel === 'LShift' || keyLabel === 'RShift'
                    ? 'flex-[2]'
                    : keyLabel === 'Tab' || keyLabel === 'CapsLock' || keyLabel === '\\'
                    ? 'flex-[1.4]'
                    : 'flex-1';
                const blockedWin =
                  gameMode.enabled && gameMode.block_win && keyLabel === 'LWin';
                return (
                  <button
                    key={keyLabel}
                    onClick={() => {
                      const found = decodedActiveKeys.find(
                        (k) => k.label.toLowerCase() === keyLabel.toLowerCase()
                      );
                      if (found) {
                        setSelectedSlot(found);
                        setRemapCode(found.hid_keycode);
                        setRemapMod(found.modifier);
                        setSubTab('keymap');
                      }
                    }}
                    className={`${isWide} h-9 rounded-lg bg-[#161925] hover:bg-[#202536] border text-[11px] font-semibold flex items-center justify-center transition cursor-pointer select-none`}
                    style={{
                      borderColor: blockedWin ? '#E61E2A' : `${glowColor}66`,
                      color: blockedWin ? '#FF6B6B' : '#E2E8F0',
                      boxShadow: `inset 0 -2px 6px ${glowColor}25`,
                    }}
                  >
                    {keyLabel}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="rounded-2xl border border-[#242838] bg-[#12141E] p-5 space-y-5">
        <div className="flex flex-wrap gap-2 border-b border-[#222636] pb-3">
          {[
            { id: 'rgb' as const, label: t.keyboard.tabRgb, icon: <Palette className="w-4 h-4" /> },
            { id: 'keymap' as const, label: t.keyboard.tabKeymap, icon: <Zap className="w-4 h-4" /> },
            { id: 'gamemode' as const, label: t.keyboard.tabGameMode, icon: <ShieldAlert className="w-4 h-4" /> },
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

        {/* RGB Lighting */}
        {subTab === 'rgb' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[#0E1018] border border-[#202434] space-y-3">
              <label className="text-xs font-semibold text-slate-300 block">{t.common.mode}</label>
              <div className="grid grid-cols-2 gap-2">
                {KB_MODES.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => onChangeLighting({ ...lighting, mode: m.id })}
                    className={`px-3 py-2 rounded-lg text-xs font-medium border text-left transition cursor-pointer ${
                      lighting.mode === m.id
                        ? 'bg-[#E61E2A]/20 border-[#E61E2A] text-white'
                        : 'bg-[#171B28] border-[#252B3D] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {m.id}. {language === 'es' ? m.es : m.en}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#0E1018] border border-[#202434] space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-2">
                  {t.common.color} ({lighting.color_index === 8 ? 'Rainbow' : lighting.color})
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={lighting.color}
                    onChange={(e) =>
                      onChangeLighting({
                        ...lighting,
                        color: e.target.value.toUpperCase(),
                        color_index: 9,
                      })
                    }
                    className="w-12 h-10 rounded-lg bg-transparent cursor-pointer"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { hex: '#E61E2A', idx: 0, title: 'Red' },
                      { hex: '#FF6B00', idx: 1, title: 'Orange' },
                      { hex: '#FACC15', idx: 2, title: 'Yellow' },
                      { hex: '#22C55E', idx: 3, title: 'Green' },
                      { hex: '#00E5FF', idx: 4, title: 'Cyan' },
                      { hex: '#3B82F6', idx: 5, title: 'Blue' },
                      { hex: '#A855F7', idx: 6, title: 'Purple' },
                      { hex: '#FFFFFF', idx: 7, title: 'White' },
                    ].map((sw) => (
                      <button
                        key={sw.idx}
                        title={sw.title}
                        onClick={() =>
                          onChangeLighting({ ...lighting, color: sw.hex, color_index: sw.idx })
                        }
                        className={`w-6 h-6 rounded-full border cursor-pointer transition ${
                          lighting.color_index === sw.idx
                            ? 'border-white scale-110 ring-2 ring-[#E61E2A]'
                            : 'border-white/25'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                    <button
                      title="Rainbow (8)"
                      onClick={() =>
                        onChangeLighting({ ...lighting, color: '#A855F7', color_index: 8 })
                      }
                      className={`px-2 h-6 rounded-full border text-[10px] font-bold text-white cursor-pointer ${
                        lighting.color_index === 8
                          ? 'border-white ring-2 ring-[#E61E2A]'
                          : 'border-white/25'
                      }`}
                      style={{
                        background:
                          'linear-gradient(90deg, #E61E2A, #FACC15, #22C55E, #00E5FF, #A855F7)',
                      }}
                    >
                      RGB
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">{t.common.brightness}</span>
                  <span className="font-mono text-sky-400">{lighting.brightness} / 5</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={5}
                  value={lighting.brightness}
                  onChange={(e) => onChangeLighting({ ...lighting, brightness: Number(e.target.value) })}
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">{t.common.speed}</span>
                  <span className="font-mono text-sky-400">{lighting.speed} / 5</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={5}
                  value={lighting.speed}
                  onChange={(e) => onChangeLighting({ ...lighting, speed: Number(e.target.value) })}
                  className="w-full"
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-300">{t.common.direction}</span>
                <div className="flex gap-2">
                  {[0, 1].map((dir) => (
                    <button
                      key={dir}
                      onClick={() => onChangeLighting({ ...lighting, direction: dir })}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                        lighting.direction === dir
                          ? 'bg-[#E61E2A] border-[#FF4D58] text-white'
                          : 'bg-[#171B28] border-[#262B3D] text-slate-300'
                      }`}
                    >
                      {dir === 0 ? '→' : '←'}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={() => onApplyLighting(lighting)}
                disabled={busy || !device}
                className="w-full py-2.5 rounded-xl bg-[#E61E2A] hover:bg-[#ff2b37] text-xs font-bold text-white transition cursor-pointer disabled:opacity-45"
              >
                {t.keyboard.applyLighting}
              </button>

              <p className="text-[11px] text-slate-400 leading-relaxed">{t.keyboard.fixedZoneNote}</p>
            </div>
          </div>
        )}

        {/* Keymap Tab */}
        {subTab === 'keymap' && (
          <div className="space-y-4">
            <p className="text-xs text-slate-400">{t.keyboard.keymapHint}</p>

            {hwState?.raw_0a_hex && (
              <div className="p-3 rounded-xl bg-[#0C0E14] border border-[#202434] font-mono text-[11px] text-slate-400 overflow-x-auto">
                <span className="text-sky-400 font-semibold mr-2">RID 0x0A:</span>
                {hwState.raw_0a_hex}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-8 max-h-72 overflow-y-auto grid grid-cols-3 sm:grid-cols-5 gap-2 pr-1">
                {decodedActiveKeys.map((entry) => {
                  const active = selectedSlot?.slot_index === entry.slot_index;
                  return (
                    <button
                      key={entry.slot_index}
                      onClick={() => {
                        setSelectedSlot(entry);
                        setRemapCode(entry.hid_keycode);
                        setRemapMod(entry.modifier);
                      }}
                      className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                        active
                          ? 'bg-[#E61E2A]/20 border-[#E61E2A] text-white'
                          : 'bg-[#0E1018] border-[#202434] text-slate-200 hover:border-slate-500'
                      }`}
                    >
                      <div className="text-[10px] text-slate-500 font-mono">
                        #{entry.slot_index} · 0x{entry.hid_keycode.toString(16).padStart(2, '0').toUpperCase()}
                      </div>
                      <div className="text-xs font-bold truncate mt-0.5">{entry.label}</div>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-4 p-4 rounded-xl bg-[#0E1018] border border-[#202434] space-y-3">
                <h4 className="text-xs font-bold text-white">{t.keyboard.remapKey}</h4>
                {selectedSlot ? (
                  <>
                    <div className="text-xs text-slate-300">
                      {t.keyboard.slotIndex}: <span className="font-mono text-sky-400">#{selectedSlot.slot_index}</span>{' '}
                      ({selectedSlot.label})
                    </div>
                    <div>
                      <label className="text-xs text-slate-400 block mb-1">{t.keyboard.hidCode}</label>
                      <select
                        value={remapCode}
                        onChange={(e) => setRemapCode(Number(e.target.value))}
                        className="w-full bg-[#171A26] border border-[#292F42] rounded-xl px-3 py-2 text-xs text-white"
                      >
                        {REMAP_HID_CODES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label} (0x{c.code.toString(16).padStart(2, '0').toUpperCase()})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-slate-400 block mb-1">Modifiers</label>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { bit: 1, label: 'Ctrl' },
                          { bit: 2, label: 'Shift' },
                          { bit: 4, label: 'Alt' },
                        ].map((m) => (
                          <button
                            key={m.bit}
                            onClick={() => setRemapMod(remapMod ^ m.bit)}
                            className={`px-2.5 py-1 rounded-lg text-xs border cursor-pointer ${
                              (remapMod & m.bit) !== 0
                                ? 'bg-[#E61E2A] border-[#FF4D58] text-white'
                                : 'bg-[#171B28] border-[#262B3D] text-slate-300'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <button
                      onClick={() => onRemapKey(selectedSlot.slot_index, remapMod, remapCode)}
                      disabled={busy || !device}
                      className="w-full py-2 rounded-xl bg-[#E61E2A] hover:bg-[#ff2b37] text-xs font-bold text-white cursor-pointer disabled:opacity-45"
                    >
                      {t.common.apply}
                    </button>
                  </>
                ) : (
                  <p className="text-xs text-slate-500">
                    {language === 'es'
                      ? 'Haz clic en una tecla o ranura para inspeccionarla o remapearla.'
                      : 'Click a key or slot to inspect or remap it.'}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Game Mode Tab */}
        {subTab === 'gamemode' && (
          <div className="space-y-4">
            <p className="text-xs text-slate-400">{t.keyboard.gameModeLive}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                {
                  key: 'enabled' as const,
                  label: `${t.common.gameMode} (${gameMode.enabled ? t.common.active : t.common.inactive})`,
                },
                { key: 'block_win' as const, label: t.keyboard.blockWin },
                { key: 'block_alt_tab' as const, label: t.keyboard.blockAltTab },
                { key: 'block_alt_f4' as const, label: t.keyboard.blockAltF4 },
              ].map((opt) => (
                <button
                  key={opt.key}
                  onClick={() => onUpdateGameMode({ ...gameMode, [opt.key]: !gameMode[opt.key] })}
                  className={`flex items-center justify-between p-4 rounded-xl border text-left transition cursor-pointer ${
                    gameMode[opt.key]
                      ? 'bg-[#E61E2A]/15 border-[#E61E2A]/60 text-white'
                      : 'bg-[#0E1018] border-[#202434] text-slate-300'
                  }`}
                >
                  <span className="text-xs font-semibold">{opt.label}</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      gameMode[opt.key] ? 'bg-[#E61E2A] text-white' : 'bg-[#212534] text-slate-400'
                    }`}
                  >
                    {gameMode[opt.key] ? 'ON' : 'OFF'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
