import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Check, Coins, Search, Shield, Swords } from 'lucide-react';
import {
  ALL_WEAPON_ORDER,
  getEffectiveSuitStats,
  getEffectiveWeaponStats,
  getUpgradeCost,
  SUIT_UPGRADE_CATALOG,
  WEAPON_UPGRADE_CATALOG,
  WEAPONS,
} from '../engine/data/weapons';
import { getNormalEquippedAttachments } from '../engine/storage';
import {
  CareerRecord,
  SuitUpgradeStat,
  WeaponId,
  WeaponUpgradeStat,
} from '../engine/types';

interface UpgradeWorkbenchProps {
  career: CareerRecord;
  onUpgradeWeapon: (weaponId: WeaponId, stat: WeaponUpgradeStat) => void;
  onUpgradeSuit: (stat: SuitUpgradeStat) => void;
  inMatch?: boolean;
}

const WEAPON_STAT_KEYS: WeaponUpgradeStat[] = [
  'damage',
  'capacity',
  'handling',
  'stability',
];

const SUIT_STAT_KEYS: SuitUpgradeStat[] = [
  'armorHp',
  'shieldCap',
  'slideThrusters',
  'dashCapacitor',
  'ordnanceBelt',
  'knifeMastery',
  'sprintAgility',
  'scavengerTech',
  'vampiricCore',
  'critOptics',
];

export const UpgradeWorkbench: React.FC<UpgradeWorkbenchProps> = ({
  career,
  onUpgradeWeapon,
  onUpgradeSuit,
}) => {
  const [subTab, setSubTab] = useState<'weapons' | 'suit'>('weapons');
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>(
    career.selectedLoadoutGuns[0] ?? 'carbine',
  );
  const [search, setSearch] = useState('');

  const ownedWeapons = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_WEAPON_ORDER.filter((id) => {
      if (!career.unlockedWeapons.includes(id)) return false;
      if (!q) return true;
      const w = WEAPONS[id];
      return (
        w.name.toLowerCase().includes(q) ||
        w.code.toLowerCase().includes(q) ||
        w.category.toLowerCase().includes(q)
      );
    });
  }, [career.unlockedWeapons, search]);

  const activeWeaponId = career.unlockedWeapons.includes(selectedWeapon)
    ? selectedWeapon
    : (career.unlockedWeapons[0] ?? 'carbine');

  const weaponDef = WEAPONS[activeWeaponId];
  const weaponUpgrades = career.weaponUpgrades[activeWeaponId];
  const weaponAtt = getNormalEquippedAttachments(career, activeWeaponId);
  const effectiveWeapon = getEffectiveWeaponStats(weaponDef, weaponUpgrades, weaponAtt);
  const effectiveSuit = getEffectiveSuitStats(career.suitUpgrades);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('weapons')}
            className={`rivals-btn px-4 py-2 rounded-lg text-xs font-display font-bold border-2 border-b-[3px] cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              subTab === 'weapons'
                ? 'bg-[#FF3B5C] border-[#BE123C] text-white'
                : 'bg-[#171E2E] border-[#263147] text-slate-300 hover:text-white'
            }`}
          >
            <Swords className="w-4 h-4" />
            WEAPONS ({career.unlockedWeapons.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('suit')}
            className={`rivals-btn px-4 py-2 rounded-lg text-xs font-display font-bold border-2 border-b-[3px] cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              subTab === 'suit'
                ? 'bg-[#00D2FF] border-[#0284C7] text-[#0E121B]'
                : 'bg-[#171E2E] border-[#263147] text-slate-300 hover:text-white'
            }`}
          >
            <Shield className="w-4 h-4" />
            EXO-SUIT &amp; BLADE RIG ({SUIT_STAT_KEYS.length})
          </button>
        </div>

        <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#141925] border-2 border-[#263147]">
          <Coins className="w-4 h-4 text-[#F59E0B]" />
          <span className="font-mono-tabular text-sm font-bold text-[#F59E0B]">
            {career.credits.toLocaleString()} CR
          </span>
        </div>
      </div>

      {subTab === 'weapons' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 flex flex-col gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter owned weapons..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#0D111A] border-2 border-[#263147] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00D2FF]"
              />
            </div>

            <div className="flex flex-col gap-2 max-h-[430px] overflow-y-auto custom-scrollbar pr-1">
              {ownedWeapons.map((id) => {
                const w = WEAPONS[id];
                const upg = career.weaponUpgrades[id];
                const totalTiers =
                  (upg?.damage ?? 0) +
                  (upg?.capacity ?? 0) +
                  (upg?.handling ?? 0) +
                  (upg?.stability ?? 0);
                const active = id === activeWeaponId;
                const equippedInLoadout = career.selectedLoadoutGuns.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSelectedWeapon(id)}
                    className={`rivals-btn text-left px-3.5 py-2.5 rounded-xl border-2 border-b-[3px] cursor-pointer flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-[#20293D] border-[#FF3B5C]'
                        : 'bg-[#141925] border-[#263147] hover:border-[#3A4A66]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-white truncate flex items-center gap-1.5">
                        <span className="truncate">{w.name}</span>
                        {equippedInLoadout && (
                          <span className="px-1.5 py-0.5 rounded bg-[#00D2FF]/15 text-[#00D2FF] font-mono-tabular text-[9px] shrink-0">
                            LOADOUT
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-mono-tabular text-slate-400">
                        {w.code} · {w.category}
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs font-bold text-[#F59E0B] shrink-0">
                      {totalTiers}/20
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-8 flex flex-col gap-4">
            <div className="rivals-panel p-4 rounded-xl grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-slate-400 font-semibold">DMG</span>
                <div className="font-mono-tabular text-lg font-bold text-white mt-0.5">
                  {effectiveWeapon.damage}
                  {weaponDef.ballistics.pellets > 1 ? `×${weaponDef.ballistics.pellets}` : ''}
                </div>
              </div>
              <div>
                <span className="text-slate-400 font-semibold">MAG / RES</span>
                <div className="font-mono-tabular text-lg font-bold text-white mt-0.5">
                  {effectiveWeapon.magazineSize}/{effectiveWeapon.startingReserve}
                </div>
              </div>
              <div>
                <span className="text-slate-400 font-semibold">RELOAD</span>
                <div className="font-mono-tabular text-lg font-bold text-[#00D2FF] mt-0.5">
                  {effectiveWeapon.reloadTime.toFixed(2)}s
                </div>
              </div>
              <div>
                <span className="text-slate-400 font-semibold">STABILITY</span>
                <div className="font-mono-tabular text-lg font-bold text-emerald-400 mt-0.5">
                  +{Math.round((1 - effectiveWeapon.recoilScale) * 100)}%
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {WEAPON_STAT_KEYS.map((statKey) => {
                const entry = WEAPON_UPGRADE_CATALOG[statKey];
                const level = weaponUpgrades[statKey];
                const maxed = level >= entry.maxLevel;
                const cost = getUpgradeCost(entry, level);
                const affordable = career.credits >= cost;

                return (
                  <div
                    key={statKey}
                    className="rivals-card p-4 rounded-xl flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-display font-bold text-sm text-white">
                          {entry.label}
                        </div>
                        <div className="text-xs font-mono-tabular font-semibold text-[#00D2FF] mt-0.5">
                          {entry.bonusPerLevelLabel}
                        </div>
                      </div>
                      <span className="font-mono-tabular text-xs font-bold text-[#F59E0B]">
                        {level}/{entry.maxLevel}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {Array.from({ length: entry.maxLevel }).map((_, idx) => (
                        <div
                          key={idx}
                          className={`h-2 flex-1 rounded-sm ${
                            idx < level ? 'bg-[#F59E0B]' : 'bg-[#0D111A]'
                          }`}
                        />
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={maxed || !affordable}
                      onClick={() => onUpgradeWeapon(activeWeaponId, statKey)}
                      className={`rivals-btn w-full py-2 px-3 rounded-lg text-xs font-display font-bold border-2 border-b-[3px] flex items-center justify-center gap-1.5 whitespace-nowrap ${
                        maxed
                          ? 'bg-emerald-950/60 text-emerald-300 border-emerald-600/40 cursor-default'
                          : affordable
                            ? 'bg-[#F59E0B] hover:bg-[#FBBF24] border-[#D97706] text-[#0E121B] cursor-pointer'
                            : 'bg-[#121722] text-slate-500 border-[#232D42] cursor-not-allowed'
                      }`}
                    >
                      {maxed ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          MAXED
                        </>
                      ) : (
                        <>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                          {cost} CR
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="rivals-panel p-4 rounded-xl grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-xs">
            <div>
              <span className="text-slate-400 font-semibold">HP</span>
              <div className="font-mono-tabular text-base font-bold text-emerald-400 mt-0.5">
                {effectiveSuit.maxHealth}
              </div>
            </div>
            <div>
              <span className="text-slate-400 font-semibold">SHIELD</span>
              <div className="font-mono-tabular text-base font-bold text-[#00D2FF] mt-0.5">
                {effectiveSuit.maxShield}
              </div>
            </div>
            <div>
              <span className="text-slate-400 font-semibold">SLIDE</span>
              <div className="font-mono-tabular text-base font-bold text-[#F59E0B] mt-0.5">
                {(17.6 * effectiveSuit.slideSpeedMult).toFixed(1)} m/s
              </div>
            </div>
            <div>
              <span className="text-slate-400 font-semibold">SPRINT</span>
              <div className="font-mono-tabular text-base font-bold text-white mt-0.5">
                +{Math.round((effectiveSuit.moveSpeedMult - 1) * 100)}%
              </div>
            </div>
            <div>
              <span className="text-slate-400 font-semibold">DASH</span>
              <div className="font-mono-tabular text-base font-bold text-white mt-0.5">
                {effectiveSuit.maxDashCharges} ({effectiveSuit.dashCooldown.toFixed(1)}s)
              </div>
            </div>
            <div>
              <span className="text-slate-400 font-semibold">GRENADES</span>
              <div className="font-mono-tabular text-base font-bold text-[#FF3B5C] mt-0.5">
                {effectiveSuit.maxGrenades} ({effectiveSuit.grenadeRechargeTime.toFixed(1)}s)
              </div>
            </div>
            <div>
              <span className="text-slate-400 font-semibold">KNIFE DMG</span>
              <div className="font-mono-tabular text-base font-bold text-cyan-300 mt-0.5">
                +{Math.round((effectiveSuit.knifeDamageMult - 1) * 100)}%
              </div>
            </div>
            <div>
              <span className="text-slate-400 font-semibold">KILL SIPHON</span>
              <div className="font-mono-tabular text-base font-bold text-emerald-300 mt-0.5">
                +{effectiveSuit.killSiphonAmount}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {SUIT_STAT_KEYS.map((statKey) => {
              const entry = SUIT_UPGRADE_CATALOG[statKey];
              const level = career.suitUpgrades[statKey] ?? 0;
              const maxed = level >= entry.maxLevel;
              const cost = getUpgradeCost(entry, level);
              const affordable = career.credits >= cost;

              return (
                <div
                  key={statKey}
                  className="rivals-card p-4 rounded-xl flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-display font-bold text-sm text-white">
                        {entry.label}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                        {entry.description}
                      </div>
                      <div className="text-xs font-mono-tabular font-semibold text-[#00D2FF] mt-1">
                        {entry.bonusPerLevelLabel}
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs font-bold text-[#F59E0B] shrink-0">
                      {level}/{entry.maxLevel}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {Array.from({ length: entry.maxLevel }).map((_, idx) => (
                      <div
                        key={idx}
                        className={`h-2 flex-1 rounded-sm ${
                          idx < level ? 'bg-[#00D2FF]' : 'bg-[#0D111A]'
                        }`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={maxed || !affordable}
                    onClick={() => onUpgradeSuit(statKey)}
                    className={`rivals-btn w-full py-2 px-3 rounded-lg text-xs font-display font-bold border-2 border-b-[3px] flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      maxed
                        ? 'bg-emerald-950/60 text-emerald-300 border-emerald-600/40 cursor-default'
                        : affordable
                          ? 'bg-[#00D2FF] hover:bg-[#38BDF8] border-[#0284C7] text-[#0E121B] cursor-pointer'
                          : 'bg-[#121722] text-slate-500 border-[#232D42] cursor-not-allowed'
                    }`}
                  >
                    {maxed ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        MAXED
                      </>
                    ) : (
                      <>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                        {cost} CR
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
