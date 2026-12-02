import React, { useEffect, useState } from 'react';
import {
  Coins,
  Keyboard,
  MousePointer2,
  RotateCcw,
  Settings,
  ShoppingBag,
  Sliders,
  Trophy,
  Volume2,
  Wrench,
  X,
} from 'lucide-react';
import { SECTORS } from '../engine/data/levels';
import { WEAPONS } from '../engine/data/weapons';
import {
  computeCmPer360,
  DEFAULT_KEYBINDS,
  DPI_PROFILE_PRESETS,
  formatKeyCode,
  KEYBIND_LABELS,
} from '../engine/storage';
import {
  CareerRecord,
  CrosshairStyle,
  GameSettings,
  KeybindAction,
  MatchStats,
  SuitUpgradeStat,
  WeaponId,
  WeaponUpgradeStat,
} from '../engine/types';
import { UpgradeWorkbench } from './UpgradeWorkbench';

interface PauseModalProps {
  credits: number;
  isWar20?: boolean;
  onResume: () => void;
  onRestart: () => void;
  onOpenWar20Shop?: () => void;
  onOpenUpgrades: () => void;
  onOpenSettings: () => void;
  onExitToMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  credits,
  isWar20 = false,
  onResume,
  onRestart,
  onOpenWar20Shop,
  onOpenUpgrades,
  onOpenSettings,
  onExitToMenu,
}) => {
  return (
    <div className="fixed inset-0 z-30 bg-[#0A0D14]/85 flex items-center justify-center p-4">
      <div className="rivals-panel w-full max-w-sm p-6 rounded-2xl flex flex-col gap-4">
        <div className="flex items-center justify-between border-b-2 border-[#232D42] pb-3">
          <h2 className="font-display text-2xl font-extrabold text-white">
            {isWar20 ? '20V20 PAUSED' : 'PAUSED'}
          </h2>
          <div className="flex items-center gap-1.5 text-sm font-mono-tabular font-bold text-[#F59E0B]">
            <Coins className="w-4 h-4" />
            <span>{credits.toLocaleString()}</span>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="rivals-btn w-full py-3 px-4 rounded-xl bg-[#FF3B5C] hover:bg-[#FF5270] border-2 border-[#BE123C] border-b-[3px] text-white font-display font-extrabold text-sm cursor-pointer"
          >
            RESUME
          </button>
          {isWar20 && onOpenWar20Shop && (
            <button
              type="button"
              onClick={onOpenWar20Shop}
              className="rivals-btn w-full py-2.5 px-4 rounded-xl bg-[#1A2131] hover:bg-[#232D42] border-2 border-[#38BDF8]/60 border-b-[3px] text-[#38BDF8] font-display font-bold text-sm cursor-pointer flex items-center justify-center gap-2"
            >
              <ShoppingBag className="w-4 h-4" />
              FIELD GUN SHOP
            </button>
          )}
          {!isWar20 && (
            <button
              type="button"
              onClick={onOpenUpgrades}
              className="rivals-btn w-full py-2.5 px-4 rounded-xl bg-[#1A2131] hover:bg-[#232D42] border-2 border-[#2B3750] border-b-[3px] text-[#F59E0B] font-display font-bold text-sm cursor-pointer flex items-center justify-center gap-2"
            >
              <Wrench className="w-4 h-4" />
              UPGRADES
            </button>
          )}
          <button
            type="button"
            onClick={onRestart}
            className="rivals-btn w-full py-2.5 px-4 rounded-xl bg-[#1A2131] hover:bg-[#232D42] border-2 border-[#2B3750] border-b-[3px] text-white font-display font-bold text-sm cursor-pointer flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            RESTART
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="rivals-btn w-full py-2.5 px-4 rounded-xl bg-[#1A2131] hover:bg-[#232D42] border-2 border-[#2B3750] border-b-[3px] text-white font-display font-bold text-sm cursor-pointer flex items-center justify-center gap-2"
          >
            <Settings className="w-4 h-4" />
            SETTINGS
          </button>
          <button
            type="button"
            onClick={onExitToMenu}
            className="rivals-btn w-full py-2.5 px-4 rounded-xl bg-[#131824] hover:bg-[#2B121D] border-2 border-[#4C1D2D] border-b-[3px] text-[#FF3B5C] font-display font-bold text-sm cursor-pointer"
          >
            {isWar20 ? 'LEAVE BATTLE' : 'COMBAT OPS MENU'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface FieldUpgradeModalProps {
  career: CareerRecord;
  onUpgradeWeapon: (weaponId: WeaponId, stat: WeaponUpgradeStat) => void;
  onUpgradeSuit: (stat: SuitUpgradeStat) => void;
  onClose: () => void;
}

export const FieldUpgradeModal: React.FC<FieldUpgradeModalProps> = ({
  career,
  onUpgradeWeapon,
  onUpgradeSuit,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-40 bg-[#0A0D14]/90 flex items-center justify-center p-4">
      <div className="rivals-panel w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b-2 border-[#232D42] bg-[#111622]">
          <span className="font-display font-extrabold text-lg text-white">UPGRADES</span>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#232D42] cursor-pointer"
            aria-label="Close Upgrades"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto custom-scrollbar">
          <UpgradeWorkbench
            career={career}
            onUpgradeWeapon={onUpgradeWeapon}
            onUpgradeSuit={onUpgradeSuit}
            inMatch
          />
        </div>
        <div className="px-6 py-3.5 border-t-2 border-[#232D42] bg-[#111622] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rivals-btn px-5 py-2 rounded-xl bg-[#FF3B5C] hover:bg-[#FF5270] border-2 border-[#BE123C] border-b-[3px] text-white font-display font-bold text-sm cursor-pointer"
          >
            DONE
          </button>
        </div>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onResetDefaults: () => void;
  onClose: () => void;
}

type SettingsTab = 'aim' | 'keybinds' | 'audio' | 'visuals';

const KEYBIND_ORDER: KeybindAction[] = [
  'moveForward',
  'moveBackward',
  'moveLeft',
  'moveRight',
  'jump',
  'sprint',
  'slide',
  'dash',
  'fire',
  'ads',
  'reload',
  'grenade',
  'cycleGrenade',
  'interact',
  'inspect',
  'shop',
  'slot1',
  'slot2',
  'slot3',
  'slot4',
  'slot5',
  'pause',
];

const DPI_PRESETS = [400, 800, 1600, 3200];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onResetDefaults,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('aim');
  const [listeningAction, setListeningAction] = useState<KeybindAction | null>(null);

  const update = <K extends keyof GameSettings>(key: K, val: GameSettings[K]) => {
    onChange({ ...settings, [key]: val });
  };

  useEffect(() => {
    if (!listeningAction) return;

    const assignBind = (newCode: string) => {
      const nextKeybinds = { ...settings.keybinds };
      const oldCode = nextKeybinds[listeningAction];
      for (const act of KEYBIND_ORDER) {
        if (act !== listeningAction && nextKeybinds[act] === newCode) {
          nextKeybinds[act] = oldCode;
        }
      }
      nextKeybinds[listeningAction] = newCode;
      onChange({ ...settings, keybinds: nextKeybinds });
      setListeningAction(null);
    };

    const handleKeyCapture = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningAction(null);
        return;
      }
      assignBind(e.code);
    };

    const handleMouseCapture = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      assignBind(`Mouse${e.button}`);
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    window.addEventListener('keydown', handleKeyCapture, true);
    window.addEventListener('contextmenu', handleContextMenu, true);

    // Defer mousedown attachment slightly so the click activating this field isn't immediately captured as Mouse0
    const timer = window.setTimeout(() => {
      window.addEventListener('mousedown', handleMouseCapture, true);
    }, 40);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyCapture, true);
      window.removeEventListener('mousedown', handleMouseCapture, true);
      window.removeEventListener('contextmenu', handleContextMenu, true);
    };
  }, [listeningAction, onChange, settings]);

  const cmPer360 = computeCmPer360(settings.mouseDpi, settings.mouseSensitivity);
  const eDpi = Math.round(settings.mouseDpi * settings.mouseSensitivity);

  return (
    <div className="fixed inset-0 z-40 bg-[#0A0D14]/88 flex items-center justify-center p-4">
      <div className="rivals-panel w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b-2 border-[#232D42] bg-[#111622]">
          <h2 className="font-display text-xl font-extrabold text-white">SETTINGS</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#232D42] cursor-pointer"
            aria-label="Close Settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-2 px-6 py-3 border-b-2 border-[#232D42] bg-[#0F131D] overflow-x-auto">
          {(
            [
              { id: 'aim', label: 'AIM & DPI', icon: MousePointer2 },
              { id: 'keybinds', label: 'KEYBINDS', icon: Keyboard },
              { id: 'audio', label: 'AUDIO', icon: Volume2 },
              { id: 'visuals', label: 'VIDEO & HUD', icon: Sliders },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setListeningAction(null);
                  setActiveTab(t.id);
                }}
                className={`rivals-btn px-3.5 py-1.5 rounded-lg text-xs font-display font-bold border-2 border-b-[3px] cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                  active
                    ? 'bg-[#FF3B5C] border-[#BE123C] text-white'
                    : 'bg-[#171E2E] border-[#263147] text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="p-6 overflow-y-auto custom-scrollbar flex flex-col gap-5 text-sm">
          {activeTab === 'aim' && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#0F131D] border-2 border-[#232D42]">
                <div>
                  <div className="text-[11px] font-semibold text-slate-400">DPI</div>
                  <div className="font-mono-tabular text-lg font-bold text-[#F59E0B]">
                    {settings.mouseDpi}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-slate-400">eDPI</div>
                  <div className="font-mono-tabular text-lg font-bold text-white">{eDpi}</div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-slate-400">CM / 360°</div>
                  <div className="font-mono-tabular text-lg font-bold text-[#00D2FF]">
                    {cmPer360}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {DPI_PROFILE_PRESETS.map((prof) => {
                  const active =
                    settings.mouseDpi === prof.mouseDpi &&
                    Math.abs(settings.mouseSensitivity - prof.mouseSensitivity) < 0.03;
                  return (
                    <button
                      key={prof.id}
                      type="button"
                      onClick={() =>
                        onChange({
                          ...settings,
                          mouseDpi: prof.mouseDpi,
                          mouseSensitivity: prof.mouseSensitivity,
                          adsSensitivityMultiplier: prof.adsSensitivityMultiplier,
                        })
                      }
                      className={`rivals-btn p-2.5 rounded-xl border-2 border-b-[3px] text-left cursor-pointer ${
                        active
                          ? 'bg-[#232D42] border-[#FF3B5C] text-white'
                          : 'bg-[#0F131D] border-[#232D42] text-slate-300 hover:border-[#3A4A66]'
                      }`}
                    >
                      <div className="font-display font-bold text-xs">{prof.label}</div>
                      <div className="font-mono-tabular text-[11px] font-bold text-[#F59E0B] mt-0.5">
                        {prof.mouseDpi} DPI
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-semibold">Mouse DPI</span>
                  <div className="flex items-center gap-1.5">
                    {DPI_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => update('mouseDpi', preset)}
                        className={`px-2 py-0.5 rounded font-mono-tabular text-[11px] font-bold cursor-pointer ${
                          settings.mouseDpi === preset
                            ? 'bg-[#FF3B5C] text-white'
                            : 'bg-[#1D2538] text-slate-300 hover:text-white'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="range"
                  min={200}
                  max={6400}
                  step={50}
                  value={settings.mouseDpi}
                  onChange={(e) => update('mouseDpi', parseInt(e.target.value, 10))}
                  className="tactical-range w-full"
                />
              </div>

              <label className="flex flex-col gap-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300 font-semibold">Sensitivity</span>
                  <span className="font-mono-tabular font-bold text-white">
                    {settings.mouseSensitivity.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={3.0}
                  step={0.05}
                  value={settings.mouseSensitivity}
                  onChange={(e) => update('mouseSensitivity', parseFloat(e.target.value))}
                  className="tactical-range w-full"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300 font-semibold">ADS Multiplier</span>
                  <span className="font-mono-tabular font-bold text-white">
                    {settings.adsSensitivityMultiplier.toFixed(2)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.25}
                  max={1.2}
                  step={0.02}
                  value={settings.adsSensitivityMultiplier}
                  onChange={(e) =>
                    update('adsSensitivityMultiplier', parseFloat(e.target.value))
                  }
                  className="tactical-range w-full"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300 font-semibold">FOV</span>
                  <span className="font-mono-tabular font-bold text-white">{settings.fov}°</span>
                </div>
                <input
                  type="range"
                  min={65}
                  max={110}
                  step={1}
                  value={settings.fov}
                  onChange={(e) => update('fov', parseInt(e.target.value, 10))}
                  className="tactical-range w-full"
                />
              </label>

              <label className="flex items-center justify-between text-xs text-slate-300 font-semibold cursor-pointer pt-1">
                <span>Invert Y</span>
                <input
                  type="checkbox"
                  checked={settings.invertY}
                  onChange={(e) => update('invertY', e.target.checked)}
                  className="accent-[#FF3B5C] w-4 h-4 cursor-pointer"
                />
              </label>
            </div>
          )}

          {activeTab === 'keybinds' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">
                  Click any bind, then press a Key or Mouse Button (Esc cancels)
                </span>
                <button
                  type="button"
                  onClick={() => update('keybinds', { ...DEFAULT_KEYBINDS })}
                  className="text-[#00D2FF] hover:underline font-bold cursor-pointer"
                >
                  Reset Keys
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {KEYBIND_ORDER.map((action) => {
                  const isListening = listeningAction === action;
                  const code = settings.keybinds[action];
                  return (
                    <div
                      key={action}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#0F131D] border border-[#232D42] text-xs"
                    >
                      <span className="text-slate-200 font-semibold">
                        {KEYBIND_LABELS[action]}
                      </span>
                      <button
                        type="button"
                        onClick={() => setListeningAction(isListening ? null : action)}
                        className={`min-w-[96px] px-2.5 py-1 rounded font-mono-tabular font-bold cursor-pointer ${
                          isListening
                            ? 'bg-[#FF3B5C] text-white'
                            : 'bg-[#1D2538] text-[#00D2FF] border border-[#2E3C56]'
                        }`}
                      >
                        {isListening ? 'KEY/CLICK...' : formatKeyCode(code)}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'audio' && (
            <div className="flex flex-col gap-4">
              {(
                [
                  { key: 'masterVolume', label: 'Master' },
                  { key: 'sfxVolume', label: 'SFX' },
                  { key: 'ambientVolume', label: 'Ambient' },
                ] as const
              ).map((row) => (
                <label key={row.key} className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300 font-semibold">{row.label}</span>
                    <span className="font-mono-tabular font-bold text-white">
                      {Math.round(settings[row.key] * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings[row.key]}
                    onChange={(e) => update(row.key, parseFloat(e.target.value))}
                    className="tactical-range w-full"
                  />
                </label>
              ))}
            </div>
          )}

          {activeTab === 'visuals' && (
            <div className="flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-4 text-xs pb-2 border-b border-[#232D42]">
                <span className="text-slate-300 font-semibold">Operative Callsign (Kill Feed)</span>
                <input
                  type="text"
                  maxLength={14}
                  value={settings.playerCallsign}
                  onChange={(e) => update('playerCallsign', e.target.value.toUpperCase())}
                  placeholder="VIPER-1"
                  className="w-40 px-3 py-1.5 rounded-lg bg-[#0F131D] border border-[#2E3C56] font-mono-tabular text-xs font-bold text-[#00D2FF] focus:outline-none focus:border-[#00D2FF]"
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-semibold">Crosshair</span>
                <div className="flex items-center gap-1.5">
                  {(['tactical', 'dot', 'circle', 'chevron'] as CrosshairStyle[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => update('crosshairStyle', st)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-display font-bold uppercase cursor-pointer ${
                        settings.crosshairStyle === st
                          ? 'bg-[#FF3B5C] text-white'
                          : 'bg-[#1D2538] text-slate-300 hover:text-white'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-semibold">Color</span>
                <div className="flex items-center gap-2">
                  {['#F8FAFC', '#FF3B5C', '#00D2FF', '#10B981', '#F59E0B'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => update('crosshairColor', hex)}
                      className={`w-6 h-6 rounded-md border-2 cursor-pointer ${
                        settings.crosshairColor === hex ? 'border-white scale-110' : 'border-[#263147]'
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={`Crosshair color ${hex}`}
                    />
                  ))}
                </div>
              </div>

              {(
                [
                  { key: 'showMinimap', label: 'Minimap' },
                  { key: 'showSpeedometer', label: 'Speedometer' },
                  { key: 'showFps', label: 'FPS Counter' },
                  { key: 'shadowsEnabled', label: 'Shadows (Off = Max FPS)' },
                  { key: 'weaponBobEnabled', label: 'Weapon Bob' },
                ] as const
              ).map((toggle) => (
                <label
                  key={toggle.key}
                  className="flex items-center justify-between text-xs text-slate-300 font-semibold cursor-pointer"
                >
                  <span>{toggle.label}</span>
                  <input
                    type="checkbox"
                    checked={settings[toggle.key]}
                    onChange={(e) => update(toggle.key, e.target.checked)}
                    className="accent-[#FF3B5C] w-4 h-4 cursor-pointer"
                  />
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t-2 border-[#232D42] bg-[#111622] flex items-center justify-between">
          <button
            type="button"
            onClick={onResetDefaults}
            className="text-xs font-semibold text-slate-400 hover:text-white cursor-pointer"
          >
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rivals-btn px-5 py-2 rounded-xl bg-[#FF3B5C] hover:bg-[#FF5270] border-2 border-[#BE123C] border-b-[3px] text-white font-display font-bold text-sm cursor-pointer"
          >
            SAVE
          </button>
        </div>
      </div>
    </div>
  );
};

interface EndMatchScreenProps {
  stats: MatchStats;
  onReplay: () => void;
  onExitToMenu: () => void;
}

export const EndMatchScreen: React.FC<EndMatchScreenProps> = ({
  stats,
  onReplay,
  onExitToMenu,
}) => {
  const sector = SECTORS[stats.sectorId];
  const accuracy =
    stats.shotsFired > 0
      ? Math.min(100, Math.round((stats.shotsHit / stats.shotsFired) * 100))
      : 0;
  const mins = Math.floor(stats.elapsedSeconds / 60);
  const secs = Math.floor(stats.elapsedSeconds % 60);
  const breakdown = stats.breakdown;
  const activeWeapons = breakdown
    ? breakdown.weaponTelemetry.filter((w) => w.shotsFired > 0 || w.kills > 0)
    : [];

  return (
    <div className="fixed inset-0 z-30 bg-[#0A0D14]/92 flex items-center justify-center p-4">
      <div className="rivals-panel w-full max-w-2xl max-h-[90vh] overflow-y-auto custom-scrollbar p-6 rounded-2xl flex flex-col gap-5">
        <div className="flex items-center justify-between border-b-2 border-[#232D42] pb-4">
          <div>
            <div
              className={`font-display text-xs font-bold ${
                stats.victory ? 'text-emerald-400' : 'text-[#FF3B5C]'
              }`}
            >
              {stats.war20Summary ? 'Alpine Valley 20v20' : sector.name} ·{' '}
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </div>
            <h2 className="font-display text-3xl font-extrabold text-white mt-0.5">
              {stats.duelSummary
                ? `${stats.victory ? 'DUEL VICTORY' : 'DUEL DEFEAT'} · ${stats.duelSummary.playerWins}–${stats.duelSummary.rivalWins}`
                : stats.war20Summary
                  ? `${stats.victory ? 'BLUE FORCE VICTORY' : 'RED FORCE VICTORY'} · ${stats.war20Summary.blueTickets}–${stats.war20Summary.redTickets}`
                  : stats.victory
                    ? 'VICTORY'
                    : 'DEFEAT'}
            </h2>
            {stats.duelSummary && (
              <div className="text-xs font-mono-tabular text-slate-400 mt-1">
                1v1 Series vs {stats.duelSummary.rivalName} (First to {stats.duelSummary.roundsToWin})
                {stats.duelDifficultyLabel || stats.duelSummary.difficultyLabel
                  ? ` · ${stats.duelDifficultyLabel ?? stats.duelSummary.difficultyLabel}`
                  : ''}
              </div>
            )}
            {stats.war20Summary && (
              <div className="text-xs font-mono-tabular text-slate-400 mt-1">
                Blue Kills: {stats.war20Summary.blueKills} · Red Kills: {stats.war20Summary.redKills} · Gun:{' '}
                {WEAPONS[stats.war20Summary.equippedWeaponId]?.name ?? stats.war20Summary.equippedWeaponId}
              </div>
            )}
          </div>
          <Trophy
            className={`w-9 h-9 ${stats.victory ? 'text-[#F59E0B]' : 'text-slate-600'}`}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="p-3 rounded-xl bg-[#0F131D] border-2 border-[#232D42]">
            <div className="text-xs font-semibold text-slate-400">SCORE</div>
            <div className="font-mono-tabular text-2xl font-bold text-[#F59E0B] mt-0.5">
              {stats.score.toLocaleString()}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#0F131D] border-2 border-emerald-500/40">
            <div className="text-xs font-semibold text-slate-400">CREDITS</div>
            <div className="font-mono-tabular text-2xl font-bold text-emerald-400 mt-0.5">
              +{stats.creditsEarned}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#0F131D] border-2 border-[#232D42]">
            <div className="text-xs font-semibold text-slate-400">KILLS</div>
            <div className="font-mono-tabular text-2xl font-bold text-white mt-0.5">
              {stats.kills}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#0F131D] border-2 border-[#232D42]">
            <div className="text-xs font-semibold text-slate-400">HEADSHOTS</div>
            <div className="font-mono-tabular text-xl font-bold text-[#FF3B5C] mt-0.5">
              {stats.headshots}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#0F131D] border-2 border-[#232D42]">
            <div className="text-xs font-semibold text-slate-400">ACCURACY</div>
            <div className="font-mono-tabular text-xl font-bold text-[#00D2FF] mt-0.5">
              {accuracy}%
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#0F131D] border-2 border-[#232D42]">
            <div className="text-xs font-semibold text-slate-400">STREAK</div>
            <div className="font-mono-tabular text-xl font-bold text-white mt-0.5">
              {stats.bestStreak}
            </div>
          </div>
        </div>

        {activeWeapons.length > 0 && (
          <div className="rounded-xl bg-[#0F131D] border-2 border-[#232D42] overflow-hidden">
            <div className="grid grid-cols-4 px-4 py-2 border-b border-[#232D42] text-[11px] font-bold text-slate-400">
              <span className="col-span-2">WEAPON</span>
              <span className="text-right">KILLS</span>
              <span className="text-right">DMG</span>
            </div>
            <div className="divide-y divide-[#232D42]">
              {activeWeapons.map((wt) => {
                const wDef = WEAPONS[wt.weaponId];
                if (!wDef) return null;
                return (
                  <div
                    key={wt.weaponId}
                    className="grid grid-cols-4 px-4 py-2 text-xs items-center"
                  >
                    <span className="col-span-2 font-bold text-white truncate">
                      {wDef.name}
                    </span>
                    <span className="text-right font-mono-tabular text-slate-200">
                      {wt.kills}
                    </span>
                    <span className="text-right font-mono-tabular text-[#F59E0B]">
                      {wt.damageDealt.toLocaleString()}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onReplay}
            className="rivals-btn flex-1 py-3 px-4 rounded-xl bg-[#FF3B5C] hover:bg-[#FF5270] border-2 border-[#BE123C] border-b-[3px] text-white font-display font-extrabold text-sm cursor-pointer flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            PLAY AGAIN
          </button>
          <button
            type="button"
            onClick={onExitToMenu}
            className="rivals-btn flex-1 py-3 px-4 rounded-xl bg-[#1A2131] hover:bg-[#232D42] border-2 border-[#2B3750] border-b-[3px] text-white font-display font-bold text-sm cursor-pointer"
          >
            LOBBY
          </button>
        </div>
      </div>
    </div>
  );
};
