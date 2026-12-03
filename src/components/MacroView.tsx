import React, { useEffect, useRef, useState } from 'react';
import { Circle, Cpu, Play, Plus, Square, Trash2 } from 'lucide-react';
import { DetectedDevice, Language, MacroDefinition, MacroStep } from '../types';
import { useT } from '../i18n';

interface MacroViewProps {
  macros: MacroDefinition[];
  mouseDevice?: DetectedDevice;
  language: Language;
  busy: boolean;
  onChangeMacros: (macros: MacroDefinition[]) => void;
  onWriteMouseMacro: (slot: number, steps: MacroStep[]) => void;
  onPlaySoftwareMacro: (steps: MacroStep[], repeatCount: number) => void;
}

function normalizeBrowserKey(key: string): string {
  if (key === ' ') return 'Space';
  if (key === 'Control') return 'LCtrl';
  if (key === 'Shift') return 'LShift';
  if (key === 'Alt') return 'LAlt';
  if (key === 'Meta') return 'LWin';
  if (key.length === 1) return key.toLowerCase();
  return key;
}

export const MacroView: React.FC<MacroViewProps> = ({
  macros,
  mouseDevice,
  language,
  busy,
  onChangeMacros,
  onWriteMouseMacro,
  onPlaySoftwareMacro,
}) => {
  const t = useT(language);
  const [selectedId, setSelectedId] = useState<string>(macros[0]?.id ?? '');
  const [recording, setRecording] = useState(false);
  const lastEventTsRef = useRef<number>(0);

  const selected = macros.find((m) => m.id === selectedId) ?? macros[0];

  const updateSelected = (updater: (m: MacroDefinition) => MacroDefinition) => {
    if (!selected) return;
    onChangeMacros(macros.map((m) => (m.id === selected.id ? updater(m) : m)));
  };

  useEffect(() => {
    if (!recording || !selected) return;
    lastEventTsRef.current = performance.now();

    const pushStep = (kind: MacroStep['kind'], target: string) => {
      const now = performance.now();
      const delta = Math.round(now - lastEventTsRef.current);
      lastEventTsRef.current = now;
      const appended: MacroStep[] = [];
      if (delta >= 12) {
        appended.push({ kind: 'delay', target: '', delay_ms: Math.min(2000, delta) });
      }
      appended.push({ kind, target, delay_ms: 0 });
      onChangeMacros(
        macros.map((m) =>
          m.id === selected.id ? { ...m, steps: [...m.steps, ...appended] } : m
        )
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      e.preventDefault();
      pushStep('key_down', normalizeBrowserKey(e.key));
    };
    const onKeyUp = (e: KeyboardEvent) => {
      e.preventDefault();
      pushStep('key_up', normalizeBrowserKey(e.key));
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [recording, selected?.id, macros]);

  const addNewMacro = () => {
    const id = `macro-${Date.now()}`;
    const usedSlots = new Set(macros.map((m) => m.slot).filter((s): s is number => s !== null));
    let nextSlot: number | null = null;
    for (let s = 1; s <= 15; s++) {
      if (!usedSlots.has(s)) {
        nextSlot = s;
        break;
      }
    }
    const created: MacroDefinition = {
      id,
      slot: nextSlot,
      name: `Macro ${macros.length + 1}`,
      repeat_count: 1,
      steps: [],
    };
    onChangeMacros([...macros, created]);
    setSelectedId(id);
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-white">{t.macros.title}</h2>
        <p className="text-xs text-slate-400 mt-1">{t.macros.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Library List */}
        <div className="lg:col-span-4 rounded-2xl border border-[#242838] bg-[#12141E] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {t.macros.library}
            </h3>
            <button
              onClick={addNewMacro}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E61E2A] hover:bg-[#ff2b37] text-xs font-semibold text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {t.macros.newMacro}
            </button>
          </div>

          <div className="space-y-2 max-h-[500px] overflow-y-auto">
            {macros.map((m) => {
              const active = selected?.id === m.id;
              return (
                <div
                  key={m.id}
                  onClick={() => {
                    setRecording(false);
                    setSelectedId(m.id);
                  }}
                  className={`p-3 rounded-xl border cursor-pointer transition flex items-center justify-between ${
                    active
                      ? 'bg-[#E61E2A]/15 border-[#E61E2A] text-white'
                      : 'bg-[#0E1018] border-[#202434] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{m.name}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {m.slot ? `Mouse Slot ${m.slot}` : t.macros.softwareOnly} · {m.steps.length} steps
                    </div>
                  </div>
                  {macros.length > 1 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const next = macros.filter((x) => x.id !== m.id);
                        onChangeMacros(next);
                        if (selected?.id === m.id && next[0]) setSelectedId(next[0].id);
                      }}
                      className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Editor & Recorder */}
        {selected && (
          <div className="lg:col-span-8 rounded-2xl border border-[#242838] bg-[#12141E] p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">{t.macros.macroName}</label>
                <input
                  type="text"
                  value={selected.name}
                  onChange={(e) => updateSelected((m) => ({ ...m, name: e.target.value }))}
                  className="w-full bg-[#0E1018] border border-[#262B3D] rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">{t.macros.onboardSlot}</label>
                <select
                  value={selected.slot ?? 0}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    updateSelected((m) => ({ ...m, slot: v === 0 ? null : v }));
                  }}
                  className="w-full bg-[#0E1018] border border-[#262B3D] rounded-xl px-3 py-2 text-xs text-white"
                >
                  <option value={0}>{t.macros.softwareOnly}</option>
                  {Array.from({ length: 15 }, (_, i) => i + 1).map((s) => (
                    <option key={s} value={s}>
                      Slot {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">{t.mouse.macroRepeats}</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={selected.repeat_count}
                  onChange={(e) =>
                    updateSelected((m) => ({
                      ...m,
                      repeat_count: Math.max(1, Math.min(20, Number(e.target.value) || 1)),
                    }))
                  }
                  className="w-full bg-[#0E1018] border border-[#262B3D] rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            {/* Action Toolbar */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                onClick={() => setRecording(!recording)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  recording
                    ? 'bg-amber-500 text-black animate-pulse'
                    : 'bg-[#E61E2A] hover:bg-[#ff2b37] text-white'
                }`}
              >
                {recording ? <Square className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
                {recording ? t.macros.stopRecord : t.macros.startRecord}
              </button>

              <button
                onClick={() =>
                  updateSelected((m) => ({
                    ...m,
                    steps: [...m.steps, { kind: 'key_down', target: 'a', delay_ms: 0 }],
                  }))
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#191D2A] hover:bg-[#23283A] border border-[#2B3145] text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {t.macros.addStep}
              </button>

              <button
                onClick={() => onPlaySoftwareMacro(selected.steps, selected.repeat_count)}
                disabled={selected.steps.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-40"
              >
                <Play className="w-3.5 h-3.5" />
                {t.macros.testSoftware}
              </button>

              {selected.slot && (
                <button
                  onClick={() => onWriteMouseMacro(selected.slot!, selected.steps)}
                  disabled={busy || !mouseDevice || selected.steps.length === 0}
                  className="ml-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer disabled:opacity-40"
                >
                  <Cpu className="w-3.5 h-3.5" />
                  {t.macros.writeToMouse} {selected.slot})
                </button>
              )}
            </div>

            {recording && (
              <div className="px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-xs text-amber-200">
                {t.macros.recordingHint}
              </div>
            )}

            {/* Steps List */}
            <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
              {selected.steps.length === 0 ? (
                <div className="p-6 rounded-xl border border-dashed border-[#282D3F] text-center text-xs text-slate-500">
                  {t.macros.noSteps}
                </div>
              ) : (
                selected.steps.map((st, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-[#0E1018] border border-[#202434] text-xs"
                  >
                    <span className="w-6 text-center text-[10px] font-mono text-slate-500">{idx + 1}</span>
                    <select
                      value={st.kind}
                      onChange={(e) => {
                        const kind = e.target.value as MacroStep['kind'];
                        updateSelected((m) => ({
                          ...m,
                          steps: m.steps.map((x, i) =>
                            i === idx
                              ? {
                                  ...x,
                                  kind,
                                  target: kind === 'delay' ? '' : x.target || 'a',
                                  delay_ms: kind === 'delay' ? x.delay_ms || 25 : 0,
                                }
                              : x
                          ),
                        }));
                      }}
                      className="bg-[#171A26] border border-[#292F42] rounded-lg px-2 py-1 text-xs text-white"
                    >
                      <option value="key_down">Key Down</option>
                      <option value="key_up">Key Up</option>
                      <option value="mouse_down">Mouse Down</option>
                      <option value="mouse_up">Mouse Up</option>
                      <option value="delay">Delay (ms)</option>
                    </select>

                    {st.kind === 'delay' ? (
                      <input
                        type="number"
                        min={1}
                        max={5000}
                        value={st.delay_ms}
                        onChange={(e) =>
                          updateSelected((m) => ({
                            ...m,
                            steps: m.steps.map((x, i) =>
                              i === idx ? { ...x, delay_ms: Math.max(1, Number(e.target.value) || 10) } : x
                            ),
                          }))
                        }
                        className="w-28 bg-[#171A26] border border-[#292F42] rounded-lg px-2 py-1 text-xs font-mono text-amber-300"
                      />
                    ) : (
                      <input
                        type="text"
                        value={st.target}
                        onChange={(e) =>
                          updateSelected((m) => ({
                            ...m,
                            steps: m.steps.map((x, i) => (i === idx ? { ...x, target: e.target.value } : x)),
                          }))
                        }
                        className="flex-1 bg-[#171A26] border border-[#292F42] rounded-lg px-2 py-1 text-xs font-mono text-sky-300"
                      />
                    )}

                    <button
                      onClick={() =>
                        updateSelected((m) => ({
                          ...m,
                          steps: m.steps.filter((_, i) => i !== idx),
                        }))
                      }
                      className="ml-auto p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
