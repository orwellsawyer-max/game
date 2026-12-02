import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bomb,
  Check,
  Coins,
  Lock,
  Play,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  ShoppingBag,
  SlidersHorizontal,
  Swords,
  Trophy,
  Users,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { countUnclaimedCommendations } from '../engine/data/commendations';
import {
  DUEL_DIFFICULTIES,
  DUEL_DIFFICULTY_ORDER,
  RIVAL_PERSONA_ORDER,
  RIVAL_PERSONAS,
} from '../engine/data/duelRivals';
import { ENEMY_ARCHETYPES, ENEMY_ORDER } from '../engine/data/enemies';
import { SECTOR_ORDER, SECTORS } from '../engine/data/levels';
import {
  ARENA_MODIFIER_ORDER,
  ARENA_MODIFIERS,
  ATTACHMENTS,
  DEFAULT_HOTBAR_ORDER,
  DIFFICULTIES,
  getCompatibleAttachments,
  getEffectiveWeaponStats,
  getWeaponShopPrice,
  GRENADE_ORDER,
  GRENADES,
  WAR20_SHOP_WEAPONS,
  WEAPONS,
} from '../engine/data/weapons';
import {
  formatKeyCode,
  getNormalEquippedAttachments,
  getNormalUnlockedAttachments,
} from '../engine/storage';
import {
  ArenaModifierId,
  AttachmentId,
  AttachmentSlot,
  CareerRecord,
  DifficultyId,
  DuelDifficultyId,
  EnemyTypeId,
  GameMode,
  GameSettings,
  HotbarSlotItem,
  KeybindAction,
  RivalPersonaId,
  SectorId,
  SuitUpgradeStat,
  War20WeaponCategory,
  WeaponId,
  WeaponUpgradeStat,
} from '../engine/types';
import { ArmoryPreview3D } from './ArmoryPreview3D';
import { CommendationsPanel } from './CommendationsPanel';
import { TacticalMapPreview } from './TacticalMapPreview';
import { UpgradeWorkbench } from './UpgradeWorkbench';
import { WeaponIcon } from './WeaponIcon';

interface MainMenuProps {
  selectedSector: SectorId;
  selectedMode: GameMode;
  selectedDifficulty: DifficultyId;
  selectedDuelDifficulty: DuelDifficultyId;
  selectedModifier: ArenaModifierId;
  selectedRivalId: RivalPersonaId;
  duelRoundsToWin: number;
  career: CareerRecord;
  settings: GameSettings;
  onSelectSector: (id: SectorId) => void;
  onSelectMode: (mode: GameMode) => void;
  onSelectDifficulty: (diff: DifficultyId) => void;
  onSelectDuelDifficulty: (diff: DuelDifficultyId) => void;
  onSelectModifier: (mod: ArenaModifierId) => void;
  onSelectRival: (id: RivalPersonaId) => void;
  onSelectDuelRounds: (rounds: number) => void;
  onUpgradeWeapon: (weaponId: WeaponId, stat: WeaponUpgradeStat) => void;
  onUpgradeSuit: (stat: SuitUpgradeStat) => void;
  onBuyNormalWeapon: (weaponId: WeaponId) => void;
  onBuyOrEquipNormalAttachment: (
    weaponId: WeaponId,
    slot: AttachmentSlot,
    attachmentId: AttachmentId,
  ) => void;
  onSetNormalLoadoutGuns: (guns: [WeaponId, WeaponId, WeaponId]) => void;
  onSetNormalHotbarOrder: (order: HotbarSlotItem[]) => void;
  onClaimCommendation: (commendationId: string) => void;
  onOpenWar20Hub: () => void;
  onLaunch: () => void;
  onOpenSettings: () => void;
}

type MenuTab = 'deploy' | 'armory' | 'upgrades' | 'commendations' | 'codex';

const SHOP_CATEGORIES: Array<'ALL' | War20WeaponCategory> = [
  'ALL',
  'AR',
  'SMG',
  'SHOTGUN',
  'SNIPER',
  'HEAVY',
  'SIDEARM',
];

const ATT_SLOTS: Array<{ slot: AttachmentSlot; label: string }> = [
  { slot: 'optic', label: 'OPTIC / SCOPE' },
  { slot: 'muzzle', label: 'MUZZLE' },
  { slot: 'underbarrel', label: 'UNDERBARREL' },
  { slot: 'magazine', label: 'MAGAZINE' },
];

export const MainMenu: React.FC<MainMenuProps> = ({
  selectedSector,
  selectedMode,
  selectedDifficulty,
  selectedDuelDifficulty,
  selectedModifier,
  selectedRivalId,
  duelRoundsToWin,
  career,
  settings,
  onSelectSector,
  onSelectMode,
  onSelectDifficulty,
  onSelectDuelDifficulty,
  onSelectModifier,
  onSelectRival,
  onSelectDuelRounds,
  onUpgradeWeapon,
  onUpgradeSuit,
  onBuyNormalWeapon,
  onBuyOrEquipNormalAttachment,
  onSetNormalLoadoutGuns,
  onSetNormalHotbarOrder,
  onClaimCommendation,
  onOpenWar20Hub,
  onLaunch,
  onOpenSettings,
}) => {
  const [tab, setTab] = useState<MenuTab>('deploy');
  const [inspectWeapon, setInspectWeapon] = useState<WeaponId>(
    career.selectedLoadoutGuns[0] ?? 'carbine',
  );
  const [previewTarget, setPreviewTarget] = useState<'weapon' | 'knife'>('weapon');
  const [shopCat, setShopCat] = useState<'ALL' | War20WeaponCategory>('ALL');
  const [shopQuery, setShopQuery] = useState('');
  const [inspectEnemy, setInspectEnemy] = useState<EnemyTypeId>('drone');

  const unclaimedCount = countUnclaimedCommendations(career);
  const sector = SECTORS[selectedSector];
  const weapon = WEAPONS[inspectWeapon];
  const normalEquippedAtt = getNormalEquippedAttachments(career, inspectWeapon);
  const normalUnlockedAtt = getNormalUnlockedAttachments(career, inspectWeapon);
  const weaponEffective = getEffectiveWeaponStats(
    weapon,
    career.weaponUpgrades[inspectWeapon],
    normalEquippedAtt,
  );
  const enemy = ENEMY_ARCHETYPES[inspectEnemy];

  const filteredShopWeapons = useMemo(() => {
    const q = shopQuery.trim().toLowerCase();
    return WAR20_SHOP_WEAPONS.filter((item) => {
      if (shopCat !== 'ALL' && item.category !== shopCat) return false;
      if (!q) return true;
      const w = WEAPONS[item.weaponId];
      return (
        w.name.toLowerCase().includes(q) ||
        w.code.toLowerCase().includes(q) ||
        item.roleBadge.toLowerCase().includes(q)
      );
    });
  }, [shopCat, shopQuery]);

  const assignGunToLoadoutSlot = (weaponId: WeaponId, targetSlotIdx: 0 | 1 | 2) => {
    if (!career.unlockedWeapons.includes(weaponId)) return;
    const next: [WeaponId, WeaponId, WeaponId] = [...career.selectedLoadoutGuns];
    const existingIdx = next.indexOf(weaponId);
    if (existingIdx !== -1) {
      const displaced = next[targetSlotIdx];
      next[targetSlotIdx] = weaponId;
      next[existingIdx] = displaced;
    } else {
      next[targetSlotIdx] = weaponId;
    }
    onSetNormalLoadoutGuns(next);
  };

  const moveHotbarSlot = (index: number, delta: -1 | 1) => {
    const swapIdx = index + delta;
    if (swapIdx < 0 || swapIdx >= career.hotbarOrder.length) return;
    const next = [...career.hotbarOrder];
    const tmp = next[index];
    next[index] = next[swapIdx];
    next[swapIdx] = tmp;
    onSetNormalHotbarOrder(next);
  };

  const statBar = (label: string, valueText: string, pct: number, color: string) => (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-400 font-semibold">{label}</span>
        <span className="font-mono-tabular font-bold text-white">{valueText}</span>
      </div>
      <div className="w-full h-2 rounded bg-[#0D111A] overflow-hidden">
        <div
          className="h-full rounded"
          style={{ width: `${Math.min(100, Math.max(6, pct))}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );

  const kb = settings.keybinds;

  return (
    <div className="rivals-backdrop fixed inset-0 z-20 text-[#F8FAFC] flex flex-col overflow-hidden">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-6 px-8 py-3.5 border-b-2 border-[#232D42] bg-[#111622] shrink-0">
        <div className="flex items-center gap-6">
          <span className="font-display text-2xl font-extrabold tracking-wide text-white whitespace-nowrap">
            IRON SECTOR
          </span>

          <nav className="flex items-center gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={onOpenWar20Hub}
              className="rivals-btn px-4 py-2 rounded-lg font-display font-extrabold text-xs tracking-wide border-2 border-b-[3px] bg-[#38BDF8] hover:bg-[#60D0FF] border-[#0284C7] text-[#08101A] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Users className="w-3.5 h-3.5" />
              20V20 WAR
            </button>

            <div className="h-5 w-0.5 bg-[#232D42] mx-1 shrink-0" />

            {(
              [
                { id: 'deploy', label: 'COMBAT OPS' },
                { id: 'armory', label: 'SHOP & LOADOUT' },
                { id: 'upgrades', label: 'UPGRADES' },
                { id: 'commendations', label: unclaimedCount > 0 ? `CONTRACTS (${unclaimedCount})` : 'CONTRACTS' },
                { id: 'codex', label: 'ENEMIES' },
              ] as { id: MenuTab; label: string }[]
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`rivals-btn px-4 py-2 rounded-lg font-display font-bold text-xs tracking-wide border-2 border-b-[3px] cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#253047] border-[#00D2FF] text-white'
                      : 'bg-[#171E2E] border-[#263147] text-slate-300 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden xl:flex items-center px-3 py-2 rounded-lg bg-[#171E2E] border-2 border-[#263147] font-mono-tabular text-xs font-bold text-[#00D2FF]">
            {settings.playerCallsign || 'VIPER-1'}
          </div>

          <div className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#171E2E] border-2 border-[#263147] font-mono-tabular text-sm font-bold text-[#F59E0B]">
            <Coins className="w-4 h-4" />
            <span>{career.credits.toLocaleString()}</span>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            className="rivals-btn px-3.5 py-2 rounded-lg bg-[#171E2E] hover:bg-[#222C42] border-2 border-[#263147] border-b-[3px] text-xs font-display font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Settings className="w-4 h-4" />
            SETTINGS
          </button>

          <button
            type="button"
            onClick={onLaunch}
            className="rivals-btn px-6 py-2 rounded-lg bg-[#FF3B5C] hover:bg-[#FF5270] border-2 border-[#BE123C] border-b-[3px] text-white font-display font-extrabold text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            {selectedMode === 'duel' ? '1V1 DUEL' : 'PLAY'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto custom-scrollbar px-8 py-6">
        <div className="max-w-7xl mx-auto">
          {tab === 'deploy' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Maps + Mode / Difficulty / Ruleset */}
              <div className="lg:col-span-7 flex flex-col gap-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {SECTOR_ORDER.map((id) => {
                    const s = SECTORS[id];
                    const active = id === selectedSector;
                    const best = career.bestScores[id] ?? 0;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onSelectSector(id)}
                        className={`rivals-btn text-left p-3 rounded-xl border-2 border-b-[3px] cursor-pointer flex items-center gap-3.5 ${
                          active
                            ? 'bg-[#20293D] border-[#FF3B5C]'
                            : 'bg-[#141925] border-[#263147] hover:border-[#3A4A66]'
                        }`}
                      >
                        <TacticalMapPreview sector={s} compact />
                        <div className="flex-1 min-w-0">
                          <div className="font-display text-base font-bold text-white truncate">
                            {s.name}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            {s.arenaWidth}×{s.arenaDepth}m · {s.waves.length} Waves
                          </div>
                          <div className="font-mono-tabular text-xs font-bold text-[#F59E0B] mt-1">
                            BEST {best.toLocaleString()}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Mode + Difficulty */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rivals-panel p-4 rounded-xl flex flex-col gap-2">
                    <span className="font-display text-xs font-bold text-slate-400 tracking-wider">
                      COMBAT OPS MODE
                    </span>
                    {(
                      [
                        { id: 'campaign', label: 'Arena Skirmish', tag: '4 Waves + Boss' },
                        { id: 'duel', label: '1v1 Rival Duel', tag: 'Adaptive AI' },
                        { id: 'survival', label: 'Survival', tag: 'Endless' },
                        { id: 'range', label: 'Training Range', tag: 'Free Practice' },
                      ] as { id: GameMode; label: string; tag: string }[]
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectMode(m.id)}
                        className={`rivals-btn px-3.5 py-2 rounded-lg border-2 border-b-[3px] flex items-center justify-between cursor-pointer ${
                          selectedMode === m.id
                            ? m.id === 'duel'
                              ? 'bg-[#2B1523] border-[#FF3B5C] text-white'
                              : 'bg-[#232D42] border-[#00D2FF] text-white'
                            : 'bg-[#101520] border-[#232D42] text-slate-300 hover:border-[#3A4A66]'
                        }`}
                      >
                        <span className="font-display font-bold text-sm flex items-center gap-1.5">
                          {m.id === 'duel' && <Swords className="w-3.5 h-3.5 text-[#FF3B5C]" />}
                          {m.label}
                        </span>
                        <span className="font-mono-tabular text-xs text-slate-400">{m.tag}</span>
                      </button>
                    ))}
                  </div>

                  <div className="rivals-panel p-4 rounded-xl flex flex-col gap-2">
                    <span className="font-display text-xs font-bold text-slate-400 tracking-wider">
                      {selectedMode === 'duel' ? '1V1 AI DIFFICULTY (5 TIERS)' : 'DIFFICULTY'}
                    </span>
                    {selectedMode === 'duel'
                      ? DUEL_DIFFICULTY_ORDER.map((dId) => {
                          const d = DUEL_DIFFICULTIES[dId];
                          const active = selectedDuelDifficulty === dId;
                          return (
                            <button
                              key={dId}
                              type="button"
                              onClick={() => onSelectDuelDifficulty(dId)}
                              className={`rivals-btn px-3 py-1.5 rounded-lg border-2 border-b-[3px] flex items-center justify-between cursor-pointer ${
                                active
                                  ? 'bg-[#232D42] text-white'
                                  : 'bg-[#101520] border-[#232D42] text-slate-300 hover:border-[#3A4A66]'
                              }`}
                              style={active ? { borderColor: d.accentHex } : undefined}
                            >
                              <div className="text-left">
                                <div className="font-display font-bold text-xs">{d.label}</div>
                                <div className="text-[10px] text-slate-400 leading-none mt-0.5">
                                  {d.tagline}
                                </div>
                              </div>
                              <span
                                className="font-mono-tabular text-[11px] font-bold"
                                style={{ color: d.accentHex }}
                              >
                                ×{d.creditMultiplier.toFixed(2)} CR
                              </span>
                            </button>
                          );
                        })
                      : (['operative', 'veteran', 'nightmare'] as DifficultyId[]).map((dId) => {
                          const d = DIFFICULTIES[dId];
                          return (
                            <button
                              key={dId}
                              type="button"
                              onClick={() => onSelectDifficulty(dId)}
                              className={`rivals-btn px-3.5 py-2.5 rounded-lg border-2 border-b-[3px] flex items-center justify-between cursor-pointer ${
                                selectedDifficulty === dId
                                  ? 'bg-[#232D42] border-[#F59E0B] text-white'
                                  : 'bg-[#101520] border-[#232D42] text-slate-300 hover:border-[#3A4A66]'
                              }`}
                            >
                              <span className="font-display font-bold text-sm">{d.label}</span>
                              <span className="font-mono-tabular text-xs font-bold text-[#F59E0B]">
                                ×{d.creditMultiplier.toFixed(2)} CR
                              </span>
                            </button>
                          );
                        })}
                  </div>
                </div>

                {/* Modifiers OR 1v1 Rival Persona Selector */}
                {selectedMode === 'duel' ? (
                  <div className="rivals-panel p-4 rounded-xl flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-xs font-bold text-slate-400 tracking-wider">
                        1V1 ADAPTIVE AI RIVAL & SERIES
                      </span>
                      <div className="flex items-center gap-1.5">
                        {[3, 4, 5].map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => onSelectDuelRounds(r)}
                            className={`px-2.5 py-1 rounded font-mono-tabular text-xs font-bold cursor-pointer ${
                              duelRoundsToWin === r
                                ? 'bg-[#FF3B5C] text-white'
                                : 'bg-[#101520] text-slate-400 border border-[#232D42]'
                            }`}
                          >
                            FT{r}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {RIVAL_PERSONA_ORDER.map((rid) => {
                        const rival = RIVAL_PERSONAS[rid];
                        const active = selectedRivalId === rid;
                        return (
                          <button
                            key={rid}
                            type="button"
                            onClick={() => onSelectRival(rid)}
                            className={`rivals-btn p-3 rounded-lg border-2 border-b-[3px] text-left cursor-pointer ${
                              active
                                ? 'bg-[#241B29] border-[#FF3B5C] text-white'
                                : 'bg-[#101520] border-[#232D42] text-slate-300 hover:border-[#3A4A66]'
                            }`}
                          >
                            <div
                              className="font-display font-extrabold text-xs"
                              style={{ color: rival.accentHex }}
                            >
                              {rival.callsign}
                            </div>
                            <div className="font-display font-bold text-xs text-white mt-0.5">
                              {rival.title}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                              {rival.description}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="rivals-panel p-4 rounded-xl flex flex-col gap-2.5">
                    <span className="font-display text-xs font-bold text-slate-400 tracking-wider">
                      MODIFIER
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {ARENA_MODIFIER_ORDER.map((mId) => {
                        const mod = ARENA_MODIFIERS[mId];
                        const active = selectedModifier === mId;
                        return (
                          <button
                            key={mId}
                            type="button"
                            onClick={() => onSelectModifier(mId)}
                            className={`rivals-btn p-2.5 rounded-lg border-2 border-b-[3px] text-left cursor-pointer ${
                              active
                                ? 'bg-[#232D42] border-[#00D2FF] text-white'
                                : 'bg-[#101520] border-[#232D42] text-slate-300 hover:border-[#3A4A66]'
                            }`}
                          >
                            <div className="font-display font-bold text-xs truncate">
                              {mod.name}
                            </div>
                            <div className="font-mono-tabular text-[11px] font-bold text-[#F59E0B] mt-1">
                              ×{mod.creditMultiplier.toFixed(2)} CR
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Right: Selected Map Card + Active Loadout Summary + Big PLAY */}
              <div className="lg:col-span-5 flex flex-col gap-5">
                <div className="rivals-panel p-5 rounded-xl flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-xl font-extrabold text-white">
                      {sector.name}
                    </h2>
                    <span className="font-mono-tabular text-xs font-bold text-[#00D2FF]">
                      {sector.arenaWidth}×{sector.arenaDepth}m
                    </span>
                  </div>

                  <TacticalMapPreview sector={sector} />

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="p-2.5 rounded-lg bg-[#101520] border border-[#232D42] text-center">
                      <div className="font-mono-tabular text-base font-bold text-white">
                        {sector.waves.length}
                      </div>
                      <div className="text-[11px] text-slate-400 font-semibold">WAVES</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#101520] border border-[#232D42] text-center">
                      <div className="font-mono-tabular text-base font-bold text-[#00D2FF]">
                        {sector.jumpPads.length}
                      </div>
                      <div className="text-[11px] text-slate-400 font-semibold">PADS</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#101520] border border-[#232D42] text-center">
                      <div className="font-mono-tabular text-base font-bold text-[#F59E0B]">
                        {sector.barrels.length}
                      </div>
                      <div className="text-[11px] text-slate-400 font-semibold">BARRELS</div>
                    </div>
                  </div>
                </div>

                {/* Active Loadout Quick View */}
                <div className="rivals-panel p-4 rounded-xl flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs font-bold text-slate-400 tracking-wider">
                      EQUIPPED 5-SLOT HOTBAR
                    </span>
                    <button
                      type="button"
                      onClick={() => setTab('armory')}
                      className="text-xs font-display font-bold text-[#00D2FF] hover:underline cursor-pointer"
                    >
                      EDIT SHOP &amp; HOTBAR →
                    </button>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {career.hotbarOrder.map((item, idx) => {
                      const keyAct = `slot${idx + 1}` as KeybindAction;
                      const keyLabel = formatKeyCode(kb[keyAct] ?? `Digit${idx + 1}`);
                      if (item === 'knife') {
                        return (
                          <div
                            key={item}
                            className="p-2 rounded-lg bg-[#10242E] border border-[#22D3EE]/50 text-center"
                          >
                            <div className="font-mono-tabular text-[9px] font-bold text-[#22D3EE]">
                              [{keyLabel}]
                            </div>
                            <div className="font-display text-[10px] font-bold text-white truncate mt-0.5">
                              KNIFE ×3
                            </div>
                          </div>
                        );
                      }
                      if (item === 'grenade') {
                        return (
                          <div
                            key={item}
                            className="p-2 rounded-lg bg-[#1C1622] border border-[#F59E0B]/50 text-center"
                          >
                            <div className="font-mono-tabular text-[9px] font-bold text-[#F59E0B]">
                              [{keyLabel}]
                            </div>
                            <div className="font-display text-[10px] font-bold text-white truncate mt-0.5">
                              GRENADE
                            </div>
                          </div>
                        );
                      }
                      const gIdx = item === 'gun0' ? 0 : item === 'gun1' ? 1 : 2;
                      const gId = career.selectedLoadoutGuns[gIdx];
                      return (
                        <div
                          key={item}
                          className="p-2 rounded-lg bg-[#101520] border border-[#263147] text-center"
                        >
                          <div className="font-mono-tabular text-[9px] font-bold text-slate-400">
                            [{keyLabel}]
                          </div>
                          <div className="font-display text-[10px] font-bold text-white truncate mt-0.5">
                            {WEAPONS[gId]?.code ?? gId}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Career Numbers */}
                <div className="rivals-panel p-4 rounded-xl flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-[#F59E0B]" />
                    <span className="font-display text-sm font-bold text-white">CAREER</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2.5 rounded-lg bg-[#101520] border border-[#232D42]">
                      <div className="font-mono-tabular text-lg font-bold text-white">
                        {career.totalKills}
                      </div>
                      <div className="text-[11px] text-slate-400 font-semibold">KILLS</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#101520] border border-[#232D42]">
                      <div className="font-mono-tabular text-lg font-bold text-[#FF3B5C]">
                        {career.totalHeadshots}
                      </div>
                      <div className="text-[11px] text-slate-400 font-semibold">HEADSHOTS</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#101520] border border-[#232D42]">
                      <div className="font-mono-tabular text-lg font-bold text-emerald-400">
                        {career.victories}
                      </div>
                      <div className="text-[11px] text-slate-400 font-semibold">WINS</div>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onLaunch}
                  className="rivals-btn w-full py-4 rounded-xl bg-[#FF3B5C] hover:bg-[#FF5270] border-2 border-[#BE123C] border-b-[4px] text-white font-display font-extrabold text-lg flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                  {selectedMode === 'duel'
                    ? `ENTER 1V1 DUEL vs ${RIVAL_PERSONAS[selectedRivalId].callsign} (${DUEL_DIFFICULTIES[selectedDuelDifficulty].label})`
                    : 'LAUNCH COMBAT OPS'}
                </button>
              </div>
            </div>
          )}

          {tab === 'armory' && (
            <div className="flex flex-col gap-6">
              {/* Rearrangeable 5-Slot Hotbar & 3-Gun Loadout Bar */}
              <div className="rivals-panel p-4 rounded-xl flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-sm font-extrabold text-white">
                      REARRANGEABLE 5-SLOT HOTBAR (3 CHOSEN GUNS + GRENADES + K-TAC KNIFE)
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Use ◀ ▶ arrows to arrange weapons, grenades, and the K-TAC Knife onto any key [1]–[5].
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSetNormalHotbarOrder([...DEFAULT_HOTBAR_ORDER])}
                    className="rivals-btn px-3 py-1.5 rounded-lg bg-[#171E2E] hover:bg-[#222C42] border border-[#2E3C56] text-xs font-display font-bold text-slate-300 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Order
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                  {career.hotbarOrder.map((item, idx) => {
                    const keyAction = `slot${idx + 1}` as KeybindAction;
                    const keyLabel = formatKeyCode(kb[keyAction] ?? `Digit${idx + 1}`);
                    const isKnife = item === 'knife';
                    const isGrenade = item === 'grenade';
                    const gunSlotIdx = item === 'gun0' ? 0 : item === 'gun1' ? 1 : 2;
                    const gunId = career.selectedLoadoutGuns[gunSlotIdx];
                    const gunDef = WEAPONS[gunId];

                    return (
                      <div
                        key={item}
                        className={`p-3 rounded-xl border-2 flex flex-col justify-between gap-2 ${
                          isKnife
                            ? 'bg-[#10242E] border-[#22D3EE]/70'
                            : isGrenade
                              ? 'bg-[#1D1623] border-[#F59E0B]/60'
                              : 'bg-[#131926] border-[#2D3B55]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="px-2 py-0.5 rounded bg-[#0B0F17] font-mono-tabular text-[11px] font-extrabold text-[#00D2FF]">
                            KEY [{keyLabel}]
                          </span>
                          <span className="font-mono-tabular text-[10px] font-bold text-slate-400">
                            {isKnife
                              ? '3/3 PICKUP'
                              : isGrenade
                                ? 'ORDNANCE'
                                : `GUN ${['A', 'B', 'C'][gunSlotIdx]}`}
                          </span>
                        </div>

                        <div
                          onClick={() => {
                            if (isKnife) {
                              setPreviewTarget('knife');
                            } else if (!isGrenade) {
                              setInspectWeapon(gunId);
                              setPreviewTarget('weapon');
                            }
                          }}
                          className={`flex items-center gap-2 ${!isGrenade ? 'cursor-pointer' : ''}`}
                        >
                          {isKnife ? (
                            <WeaponIcon
                              sourceKind="knife"
                              className="w-8 h-4 text-[#22D3EE] shrink-0"
                            />
                          ) : isGrenade ? (
                            <Bomb className="w-5 h-5 text-[#F59E0B] shrink-0" />
                          ) : (
                            <WeaponIcon
                              sourceKind="weapon"
                              weaponId={gunId}
                              className="w-9 h-4 text-white shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="font-display text-xs font-extrabold text-white truncate">
                              {isKnife
                                ? 'K-TAC KNIFE'
                                : isGrenade
                                  ? 'GRENADES'
                                  : gunDef.name}
                            </div>
                            <div className="font-mono-tabular text-[10px] text-slate-400 truncate">
                              {isKnife
                                ? 'LMB Throw · RMB Stab'
                                : isGrenade
                                  ? 'Frag / EMP / Thermite'
                                  : gunDef.code}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-1.5 pt-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveHotbarSlot(idx, -1)}
                            className="flex-1 py-1 rounded bg-[#0D111A] hover:bg-[#1E273B] disabled:opacity-30 border border-[#263147] flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                            aria-label={`Move slot ${idx + 1} left`}
                          >
                            <ArrowLeft className="w-3.5 h-3.5 text-slate-200" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === career.hotbarOrder.length - 1}
                            onClick={() => moveHotbarSlot(idx, 1)}
                            className="flex-1 py-1 rounded bg-[#0D111A] hover:bg-[#1E273B] disabled:opacity-30 border border-[#263147] flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                            aria-label={`Move slot ${idx + 1} right`}
                          >
                            <ArrowRight className="w-3.5 h-3.5 text-slate-200" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column: 33 Firearms Shop + Knife Selector */}
                <div className="lg:col-span-5 flex flex-col gap-3">
                  {/* Inspect Combat Knife Banner Card */}
                  <button
                    type="button"
                    onClick={() => setPreviewTarget('knife')}
                    className={`rivals-btn text-left p-3.5 rounded-xl border-2 border-b-[3px] flex items-center justify-between gap-3 cursor-pointer ${
                      previewTarget === 'knife'
                        ? 'bg-[#102935] border-[#22D3EE]'
                        : 'bg-[#141925] border-[#263147] hover:border-[#22D3EE]/60'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <WeaponIcon
                        sourceKind="knife"
                        className="w-10 h-5 text-[#22D3EE] shrink-0"
                      />
                      <div>
                        <div className="font-display font-extrabold text-sm text-white">
                          K-TAC COMBAT KNIFE (3/3)
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[#22D3EE]">
                          LMB Throw · RMB Stab · Ground Pickup Required
                        </div>
                      </div>
                    </div>
                    <span className="px-2 py-1 rounded bg-[#0C141E] font-mono-tabular text-[10px] font-bold text-[#22D3EE]">
                      INSPECT 3D
                    </span>
                  </button>

                  {/* Gun Shop Filter & Search */}
                  <div className="rivals-panel p-3.5 rounded-xl flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-display text-xs font-extrabold text-[#F59E0B]">
                        <ShoppingBag className="w-4 h-4" />
                        COMBAT OPS GUN SHOP (33)
                      </div>
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={shopQuery}
                          onChange={(e) => setShopQuery(e.target.value)}
                          placeholder="Search 33 guns..."
                          className="w-36 pl-8 pr-2.5 py-1 rounded-lg bg-[#0D111A] border border-[#263147] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00D2FF]"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {SHOP_CATEGORIES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setShopCat(c)}
                          className={`px-2 py-1 rounded font-mono-tabular text-[10px] font-bold cursor-pointer ${
                            shopCat === c
                              ? 'bg-[#00D2FF] text-[#08101A]'
                              : 'bg-[#101520] text-slate-300 hover:bg-[#1D273B]'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-col gap-2 max-h-[480px] overflow-y-auto custom-scrollbar pr-1">
                      {filteredShopWeapons.map((item) => {
                        const w = WEAPONS[item.weaponId];
                        const owned = career.unlockedWeapons.includes(item.weaponId);
                        const price = getWeaponShopPrice(item.weaponId);
                        const canAfford = career.credits >= price;
                        const active = previewTarget === 'weapon' && inspectWeapon === item.weaponId;
                        const slotIdx = career.selectedLoadoutGuns.indexOf(item.weaponId);

                        return (
                          <div
                            key={item.weaponId}
                            onClick={() => {
                              setInspectWeapon(item.weaponId);
                              setPreviewTarget('weapon');
                            }}
                            className={`p-3 rounded-xl border-2 flex flex-col gap-2 cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#20293D] border-[#FF3B5C]'
                                : owned
                                  ? 'bg-[#131926] border-[#2C3A54] hover:border-[#3E5072]'
                                  : 'bg-[#0F131D] border-[#222B3E] hover:border-[#3A4A66]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <WeaponIcon
                                  sourceKind="weapon"
                                  weaponId={item.weaponId}
                                  className="w-9 h-4 text-[#F59E0B] shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="font-display font-bold text-xs text-white truncate">
                                    {w.name}
                                  </div>
                                  <div className="font-mono-tabular text-[10px] text-slate-400">
                                    {w.code} · {w.category} · {item.roleBadge}
                                  </div>
                                </div>
                              </div>

                              {slotIdx !== -1 && (
                                <span className="px-2 py-0.5 rounded bg-[#00D2FF]/20 border border-[#00D2FF]/50 font-mono-tabular text-[10px] font-extrabold text-[#00D2FF] shrink-0">
                                  SLOT {['A', 'B', 'C'][slotIdx]}
                                </span>
                              )}
                            </div>

                            {owned ? (
                              <div
                                className="grid grid-cols-3 gap-1.5"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {([0, 1, 2] as const).map((sIdx) => {
                                  const isInThisSlot = career.selectedLoadoutGuns[sIdx] === item.weaponId;
                                  return (
                                    <button
                                      key={sIdx}
                                      type="button"
                                      onClick={() => assignGunToLoadoutSlot(item.weaponId, sIdx)}
                                      className={`py-1 rounded font-mono-tabular text-[10px] font-bold border cursor-pointer ${
                                        isInThisSlot
                                          ? 'bg-[#00D2FF] border-[#0284C7] text-[#08101A]'
                                          : 'bg-[#0E131D] hover:bg-[#1B2538] border-[#2A3752] text-slate-300'
                                      }`}
                                    >
                                      {isInThisSlot ? `✓ SLOT ${['A', 'B', 'C'][sIdx]}` : `EQUIP ${['A', 'B', 'C'][sIdx]}`}
                                    </button>
                                  );
                                })}
                              </div>
                            ) : (
                              <div onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  disabled={!canAfford}
                                  onClick={() => onBuyNormalWeapon(item.weaponId)}
                                  className={`rivals-btn w-full py-1.5 px-3 rounded-lg border font-display text-xs font-extrabold flex items-center justify-center gap-1.5 ${
                                    canAfford
                                      ? 'bg-[#F59E0B] hover:bg-[#FBBF24] border-[#B45309] text-[#0A0D12] cursor-pointer'
                                      : 'bg-[#121722] border-[#232D42] text-slate-500 cursor-not-allowed'
                                  }`}
                                >
                                  {canAfford ? (
                                    <>
                                      <Coins className="w-3.5 h-3.5" />
                                      BUY · {price} CR
                                    </>
                                  ) : (
                                    <>
                                      <Lock className="w-3.5 h-3.5" />
                                      LOCKED · {price} CR
                                    </>
                                  )}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right Column: 3D Preview + Gunsmith Attachments OR Knife Details */}
                <div className="lg:col-span-7 flex flex-col gap-5">
                  <ArmoryPreview3D
                    weaponId={inspectWeapon}
                    weaponUpgrades={career.weaponUpgrades}
                    equippedAttachments={normalEquippedAtt}
                    previewMode={previewTarget}
                  />

                  {previewTarget === 'knife' ? (
                    <div className="rivals-panel p-5 rounded-xl flex flex-col gap-4">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#232D42] pb-3">
                        <div>
                          <h3 className="font-display text-2xl font-extrabold text-[#22D3EE]">
                            K-TAC COMBAT KNIFE
                          </h3>
                          <div className="font-mono-tabular text-xs font-bold text-slate-300 mt-0.5">
                            M9 Clip-Point Cryo Blade · Combat Ops Exclusive
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTab('upgrades')}
                          className="rivals-btn px-3.5 py-2 rounded-lg bg-[#00D2FF] hover:bg-[#38BDF8] border-2 border-[#0284C7] border-b-[3px] text-[#08101A] font-display font-bold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Wrench className="w-3.5 h-3.5" />
                          UPGRADE BLADE RIG
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                        <div className="p-3 rounded-xl bg-[#101520] border border-[#232D42]">
                          <div className="font-mono-tabular text-[11px] font-bold text-[#FF3B5C]">
                            [{formatKeyCode(kb.fire)}] LEFT CLICK
                          </div>
                          <div className="font-display text-sm font-bold text-white mt-1">
                            THROW BLADE
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1">
                            Launches high-velocity spinning blade (115+ dmg, 2× headshot). Lands on the ground after impact.
                          </p>
                        </div>

                        <div className="p-3 rounded-xl bg-[#101520] border border-[#232D42]">
                          <div className="font-mono-tabular text-[11px] font-bold text-[#22D3EE]">
                            [{formatKeyCode(kb.ads)}] RIGHT CLICK
                          </div>
                          <div className="font-display text-sm font-bold text-white mt-1">
                            CLOSE-QUARTER STAB
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1">
                            Fast tactical lunge slash (95+ dmg, 1.55× crit) for instant silent finishes without spending blades.
                          </p>
                        </div>

                        <div className="p-3 rounded-xl bg-[#101520] border border-[#232D42]">
                          <div className="font-mono-tabular text-[11px] font-bold text-emerald-400">
                            3 KNIVES / MATCH
                          </div>
                          <div className="font-display text-sm font-bold text-white mt-1">
                            MANDATORY PICKUP
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1">
                            No automatic recharge. Track glowing cyan markers on the ground or minimap to recover thrown blades.
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rivals-panel p-5 rounded-xl flex flex-col gap-4">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#232D42] pb-3">
                        <div>
                          <h3 className="font-display text-2xl font-extrabold text-white flex items-center gap-2">
                            {weapon.name}
                            {weaponEffective.isSuppressed && (
                              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono-tabular text-[10px] flex items-center gap-1">
                                <VolumeX className="w-3 h-3" /> SILENCED
                              </span>
                            )}
                          </h3>
                          <div className="font-mono-tabular text-xs font-bold text-[#00D2FF]">
                            {weapon.category} · {weapon.fireModeLabel} · {weaponEffective.opticShortName}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {!career.unlockedWeapons.includes(inspectWeapon) ? (
                            <button
                              type="button"
                              disabled={career.credits < getWeaponShopPrice(inspectWeapon)}
                              onClick={() => onBuyNormalWeapon(inspectWeapon)}
                              className="rivals-btn px-4 py-2 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] disabled:opacity-45 border-2 border-[#D97706] border-b-[3px] text-[#0E121B] font-display font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                            >
                              <Coins className="w-3.5 h-3.5" />
                              BUY · {getWeaponShopPrice(inspectWeapon)} CR
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setTab('upgrades')}
                              className="rivals-btn px-3.5 py-2 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] border-2 border-[#D97706] border-b-[3px] text-[#0E121B] font-display font-bold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                            >
                              <Wrench className="w-3.5 h-3.5" />
                              UPGRADE STATS
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {statBar(
                          'Damage',
                          weapon.ballistics.pellets > 1
                            ? `${weaponEffective.damage}×${weapon.ballistics.pellets}`
                            : `${weaponEffective.damage}`,
                          ((weaponEffective.damage * weapon.ballistics.pellets) / 150) * 100,
                          '#FF3B5C',
                        )}
                        {statBar(
                          'Fire Rate',
                          `${weapon.ballistics.fireRateRpm} RPM`,
                          (weapon.ballistics.fireRateRpm / 1000) * 100,
                          '#F59E0B',
                        )}
                        {statBar(
                          'Magazine',
                          `${weaponEffective.magazineSize} / ${weaponEffective.startingReserve}`,
                          (weaponEffective.magazineSize / 50) * 100,
                          '#00D2FF',
                        )}
                        {statBar(
                          'Reload Speed',
                          `${weaponEffective.reloadTime.toFixed(2)}s`,
                          Math.max(15, 100 - weaponEffective.reloadTime * 28),
                          '#10B981',
                        )}
                        {statBar(
                          'Range',
                          `${weaponEffective.range}m`,
                          (weaponEffective.range / 240) * 100,
                          '#A855F7',
                        )}
                        {statBar(
                          'Recoil Control',
                          `${Math.round((1 / Math.max(0.3, weaponEffective.recoilScale)) * 50)}%`,
                          (1 - weaponEffective.recoilScale * 0.5) * 100,
                          '#10B981',
                        )}
                      </div>

                      {/* Normal Mode Gunsmith Attachments */}
                      <div className="pt-2 border-t-2 border-[#232D42] flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                          <span className="font-display text-xs font-extrabold text-[#F59E0B] flex items-center gap-1.5">
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            COMBAT OPS ATTACHMENTS ({weapon.code})
                          </span>
                          <span className="font-mono-tabular text-[11px] text-slate-400">
                            Unlock permanently with CR
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {ATT_SLOTS.map(({ slot, label }) => {
                            const compatible = getCompatibleAttachments(inspectWeapon, slot);
                            const currentAttId = normalEquippedAtt[slot];
                            return (
                              <div
                                key={slot}
                                className="p-3 rounded-xl bg-[#0F141F] border border-[#232D42] flex flex-col gap-2"
                              >
                                <div className="font-display text-[11px] font-extrabold text-[#00D2FF]">
                                  {label}
                                </div>
                                {compatible.map((attId) => {
                                  const att = ATTACHMENTS[attId];
                                  const isEq = currentAttId === attId;
                                  const isOwned =
                                    att.price === 0 || normalUnlockedAtt.includes(attId);
                                  const canAfford = career.credits >= att.price;
                                  return (
                                    <div
                                      key={attId}
                                      className={`p-2 rounded-lg border flex items-center justify-between gap-2 ${
                                        isEq
                                          ? 'bg-[#172638] border-[#00D2FF]'
                                          : 'bg-[#131926] border-[#253048]'
                                      }`}
                                    >
                                      <div className="min-w-0">
                                        <div className="font-display text-xs font-bold text-white truncate">
                                          {att.name}
                                        </div>
                                        <div className="font-mono-tabular text-[10px] text-slate-400">
                                          {att.statSummary}
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        disabled={!isOwned && !canAfford}
                                        onClick={() =>
                                          onBuyOrEquipNormalAttachment(inspectWeapon, slot, attId)
                                        }
                                        className={`rivals-btn shrink-0 px-2.5 py-1 rounded-md border font-display text-[10px] font-bold cursor-pointer ${
                                          isEq
                                            ? 'bg-[#00D2FF] border-[#0284C7] text-[#08101A] cursor-default'
                                            : isOwned
                                              ? 'bg-[#1E2A40] hover:bg-[#293957] border-[#00D2FF]/50 text-white'
                                              : canAfford
                                                ? 'bg-[#F59E0B] hover:bg-[#FBBF24] border-[#B45309] text-[#0A0D12]'
                                                : 'bg-[#141924] border-[#232D42] text-slate-500 cursor-not-allowed'
                                        }`}
                                      >
                                        {isEq ? (
                                          <span className="flex items-center gap-1">
                                            <Check className="w-3 h-3" /> ON
                                          </span>
                                        ) : isOwned ? (
                                          'EQUIP'
                                        ) : (
                                          `${att.price} CR`
                                        )}
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Compact Grenade Reference */}
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#232D42]">
                        {GRENADE_ORDER.map((gid) => {
                          const g = GRENADES[gid];
                          return (
                            <div
                              key={gid}
                              className="p-2 rounded-lg bg-[#101520] border border-[#232D42] text-center"
                            >
                              <div
                                className="font-display text-xs font-bold"
                                style={{ color: g.accentHexStr }}
                              >
                                {g.code}
                              </div>
                              <div className="font-mono-tabular text-[10px] text-slate-300 mt-0.5">
                                {g.damage} DMG
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'upgrades' && (
            <UpgradeWorkbench
              career={career}
              onUpgradeWeapon={onUpgradeWeapon}
              onUpgradeSuit={onUpgradeSuit}
            />
          )}

          {tab === 'commendations' && (
            <CommendationsPanel
              career={career}
              onClaimReward={onClaimCommendation}
            />
          )}

          {tab === 'codex' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 max-h-[600px] overflow-y-auto custom-scrollbar pr-1">
                {ENEMY_ORDER.map((id) => {
                  const e = ENEMY_ARCHETYPES[id];
                  const active = id === inspectEnemy;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setInspectEnemy(id)}
                      className={`rivals-btn text-left p-3.5 rounded-xl border-2 border-b-[3px] flex items-center justify-between cursor-pointer ${
                        active
                          ? 'bg-[#20293D] border-[#FF3B5C]'
                          : 'bg-[#141925] border-[#263147] hover:border-[#3A4A66]'
                      }`}
                    >
                      <div>
                        <div className="font-display font-bold text-sm text-white">
                          {e.name}
                        </div>
                        <div className="text-xs text-slate-400">
                          {e.role} · +{e.creditReward} CR
                        </div>
                      </div>
                      <span
                        className={`font-display text-xs font-bold ${
                          e.threatLevel === 'Apex' || e.threatLevel === 'Severe'
                            ? 'text-[#FF3B5C]'
                            : e.threatLevel === 'High'
                              ? 'text-[#F59E0B]'
                              : 'text-[#00D2FF]'
                        }`}
                      >
                        {e.threatLevel}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-7 rivals-panel p-6 rounded-xl flex flex-col gap-5 h-fit">
                <div className="flex items-center justify-between border-b-2 border-[#232D42] pb-3">
                  <div>
                    <div className="font-display text-xs font-bold text-[#F59E0B]">
                      {enemy.role} · {enemy.threatLevel}
                    </div>
                    <h3 className="font-display text-2xl font-extrabold text-white mt-0.5">
                      {enemy.name}
                    </h3>
                  </div>
                  <ShieldAlert className="w-6 h-6 text-[#FF3B5C]" />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-lg bg-[#101520] border border-[#232D42]">
                    <div className="text-xs text-slate-400 font-semibold">HP</div>
                    <div className="font-mono-tabular text-xl font-bold text-white mt-0.5">
                      {enemy.maxHp}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#101520] border border-[#232D42]">
                    <div className="text-xs text-slate-400 font-semibold">SHIELD</div>
                    <div className="font-mono-tabular text-xl font-bold text-[#00D2FF] mt-0.5">
                      {enemy.maxShield}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#101520] border border-[#232D42]">
                    <div className="text-xs text-slate-400 font-semibold">SCORE</div>
                    <div className="font-mono-tabular text-xl font-bold text-[#F59E0B] mt-0.5">
                      {enemy.scoreValue}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#101520] border border-[#232D42]">
                    <div className="text-xs text-slate-400 font-semibold">BOUNTY</div>
                    <div className="font-mono-tabular text-xl font-bold text-emerald-400 mt-0.5">
                      +{enemy.creditReward}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-[#101520] border border-[#232D42] flex items-center justify-between">
                    <span className="text-slate-400 font-semibold">Speed</span>
                    <span className="font-mono-tabular font-bold text-white">
                      {enemy.moveSpeed} m/s
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-[#101520] border border-[#232D42] flex items-center justify-between">
                    <span className="text-slate-400 font-semibold">Damage</span>
                    <span className="font-mono-tabular font-bold text-[#FF3B5C]">
                      {enemy.projectileDamage}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
