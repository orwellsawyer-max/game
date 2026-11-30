import React, { useState } from 'react';
import {
  Coins,
  Compass,
  Play,
  Settings,
  ShieldAlert,
  Swords,
  Trophy,
  Wrench,
} from 'lucide-react';
import { countUnclaimedCommendations } from '../engine/data/commendations';
import { RIVAL_PERSONA_ORDER, RIVAL_PERSONAS } from '../engine/data/duelRivals';
import { ENEMY_ARCHETYPES, ENEMY_ORDER } from '../engine/data/enemies';
import { SECTOR_ORDER, SECTORS } from '../engine/data/levels';
import {
  ARENA_MODIFIER_ORDER,
  ARENA_MODIFIERS,
  DIFFICULTIES,
  getEffectiveWeaponStats,
  GRENADE_ORDER,
  GRENADES,
  WEAPON_ORDER,
  WEAPONS,
} from '../engine/data/weapons';
import {
  ArenaModifierId,
  CareerRecord,
  DifficultyId,
  EnemyTypeId,
  GameMode,
  GameSettings,
  RivalPersonaId,
  SectorId,
  SuitUpgradeStat,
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
  selectedModifier: ArenaModifierId;
  selectedRivalId: RivalPersonaId;
  duelRoundsToWin: number;
  career: CareerRecord;
  settings: GameSettings;
  onSelectSector: (id: SectorId) => void;
  onSelectMode: (mode: GameMode) => void;
  onSelectDifficulty: (diff: DifficultyId) => void;
  onSelectModifier: (mod: ArenaModifierId) => void;
  onSelectRival: (id: RivalPersonaId) => void;
  onSelectDuelRounds: (rounds: number) => void;
  onUpgradeWeapon: (weaponId: WeaponId, stat: WeaponUpgradeStat) => void;
  onUpgradeSuit: (stat: SuitUpgradeStat) => void;
  onClaimCommendation: (commendationId: string) => void;
  onOpenCampaignHub: () => void;
  onLaunch: () => void;
  onOpenSettings: () => void;
}

type MenuTab = 'deploy' | 'armory' | 'upgrades' | 'commendations' | 'codex';

export const MainMenu: React.FC<MainMenuProps> = ({
  selectedSector,
  selectedMode,
  selectedDifficulty,
  selectedModifier,
  selectedRivalId,
  duelRoundsToWin,
  career,
  settings,
  onSelectSector,
  onSelectMode,
  onSelectDifficulty,
  onSelectModifier,
  onSelectRival,
  onSelectDuelRounds,
  onUpgradeWeapon,
  onUpgradeSuit,
  onClaimCommendation,
  onOpenCampaignHub,
  onLaunch,
  onOpenSettings,
}) => {
  const [tab, setTab] = useState<MenuTab>('deploy');
  const [inspectWeapon, setInspectWeapon] = useState<WeaponId>('carbine');
  const [inspectEnemy, setInspectEnemy] = useState<EnemyTypeId>('drone');

  const unclaimedCount = countUnclaimedCommendations(career);
  const sector = SECTORS[selectedSector];
  const weapon = WEAPONS[inspectWeapon];
  const weaponEffective = getEffectiveWeaponStats(weapon, career.weaponUpgrades[inspectWeapon]);
  const enemy = ENEMY_ARCHETYPES[inspectEnemy];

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

  return (
    <div className="rivals-backdrop fixed inset-0 z-20 text-[#F8FAFC] flex flex-col overflow-hidden">
      {/* Clean RIVALS Top Bar */}
      <header className="flex items-center justify-between gap-6 px-8 py-3.5 border-b-2 border-[#232D42] bg-[#111622] shrink-0">
        <div className="flex items-center gap-6">
          <span className="font-display text-2xl font-extrabold tracking-wide text-white whitespace-nowrap">
            IRON SECTOR
          </span>

          <nav className="flex items-center gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={onOpenCampaignHub}
              className="rivals-btn px-4 py-2 rounded-lg font-display font-extrabold text-xs tracking-wide border-2 border-b-[3px] bg-[#F59E0B] hover:bg-[#FBBF24] border-[#B45309] text-[#0A0D12] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Compass className="w-3.5 h-3.5" />
              CAMPAIGN
            </button>

            <div className="h-5 w-0.5 bg-[#232D42] mx-1 shrink-0" />

            {(
              [
                { id: 'deploy', label: 'NORMAL PLAY' },
                { id: 'armory', label: 'ARSENAL' },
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
        <div className="max-w-6xl mx-auto">
          {tab === 'deploy' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: 5 Maps + Mode / Difficulty / Ruleset */}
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
                      ARENA MODE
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

                  <div className="rivals-panel p-4 rounded-xl flex flex-col gap-2.5">
                    <span className="font-display text-xs font-bold text-slate-400 tracking-wider">
                      DIFFICULTY
                    </span>
                    {(['operative', 'veteran', 'nightmare'] as DifficultyId[]).map((dId) => {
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

              {/* Right: Selected Map Card + Career Stats + Big PLAY */}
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
                    ? `ENTER 1V1 DUEL vs ${RIVAL_PERSONAS[selectedRivalId].callsign}`
                    : 'PLAY MATCH'}
                </button>
              </div>
            </div>
          )}

          {tab === 'armory' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* 5 Weapons List */}
              <div className="lg:col-span-4 flex flex-col gap-2.5">
                {WEAPON_ORDER.map((id) => {
                  const w = WEAPONS[id];
                  const active = id === inspectWeapon;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setInspectWeapon(id)}
                      className={`rivals-btn text-left p-3.5 rounded-xl border-2 border-b-[3px] flex items-center justify-between cursor-pointer ${
                        active
                          ? 'bg-[#20293D] border-[#FF3B5C]'
                          : 'bg-[#141925] border-[#263147] hover:border-[#3A4A66]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <WeaponIcon
                          sourceKind="weapon"
                          weaponId={id}
                          className="w-10 h-5 text-[#F59E0B] shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-display font-bold text-sm text-white truncate">
                            {w.slot}. {w.name}
                          </div>
                          <div className="text-xs text-slate-400 font-mono-tabular">
                            {w.code} · {w.fireModeLabel}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}

                {/* Compact Grenade Trio */}
                <div className="rivals-panel p-3.5 rounded-xl mt-2 flex flex-col gap-2">
                  <span className="font-display text-xs font-bold text-slate-400">GRENADES</span>
                  <div className="grid grid-cols-3 gap-2">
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
                          <div className="font-mono-tabular text-[11px] text-slate-300 mt-0.5">
                            {g.damage} DMG
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 3D Preview + Clean Stat Bars */}
              <div className="lg:col-span-8 flex flex-col gap-5">
                <ArmoryPreview3D
                  weaponId={inspectWeapon}
                  weaponUpgrades={career.weaponUpgrades}
                />

                <div className="rivals-panel p-5 rounded-xl flex flex-col gap-4">
                  <div className="flex items-center justify-between border-b-2 border-[#232D42] pb-3">
                    <div>
                      <h3 className="font-display text-2xl font-extrabold text-white">
                        {weapon.name}
                      </h3>
                      <div className="font-mono-tabular text-xs font-bold text-[#00D2FF]">
                        {weapon.category} · {weapon.fireModeLabel}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('upgrades')}
                      className="rivals-btn px-3.5 py-2 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] border-2 border-[#D97706] border-b-[3px] text-[#0E121B] font-display font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      UPGRADE
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                      `${weapon.ballistics.range}m`,
                      (weapon.ballistics.range / 240) * 100,
                      '#A855F7',
                    )}
                    {statBar(
                      'Headshot Crit',
                      `×${weapon.ballistics.headshotMultiplier.toFixed(2)}`,
                      (weapon.ballistics.headshotMultiplier / 2.5) * 100,
                      '#FF3B5C',
                    )}
                  </div>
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
