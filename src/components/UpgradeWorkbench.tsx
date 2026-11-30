import React, { useState } from 'react';
import { ArrowUpRight, Check, Coins, Shield, Swords } from 'lucide-react';
import {
  getEffectiveSuitStats,
  getEffectiveWeaponStats,
  getUpgradeCost,
  SUIT_UPGRADE_CATALOG,
  WEAPON_ORDER,
  WEAPON_UPGRADE_CATALOG,
  WEAPONS,
} from '../engine/data/weapons';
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
];

export const UpgradeWorkbench: React.FC<UpgradeWorkbenchProps> = ({
  career,
  onUpgradeWeapon,
  onUpgradeSuit,
}) => {
  const [subTab, setSubTab] = useState<'weapons' | 'suit'>('weapons');
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>('carbine');

  const weaponDef = WEAPONS[selectedWeapon];
  const weaponUpgrades = career.weaponUpgrades[selectedWeapon];
  const effectiveWeapon = getEffectiveWeaponStats(weaponDef, weaponUpgrades);
  const effectiveSuit = getEffectiveSuitStats(career.suitUpgrades);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('weapons')}
            className={`rivals-btn px-4 py-2 rounded-lg text-xs font-display font-bold border-2 border-b-[3px] cursor-pointer flex items-center gap-2 ${
              subTab === 'weapons'
                ? 'bg-[#FF3B5C] border-[#BE123C] text-white'
                : 'bg-[#171E2E] border-[#263147] text-slate-300 hover:text-white'
            }`}
          >
            <Swords className="w-4 h-4" />
            WEAPONS (5)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('suit')}
            className={`rivals-btn px-4 py-2 rounded-lg text-xs font-display font-bold border-2 border-b-[3px] cursor-pointer flex items-center gap-2 ${
              subTab === 'suit'
                ? 'bg-[#00D2FF] border-[#0284C7] text-[#0E121B]'
                : 'bg-[#171E2E] border-[#263147] text-slate-300 hover:text-white'
            }`}
          >
            <Shield className="w-4 h-4" />
            EXO-SUIT (5)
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
            {WEAPON_ORDER.map((id) => {
              const w = WEAPONS[id];
              const upg = career.weaponUpgrades[id];
              const totalTiers = upg.damage + upg.capacity + upg.handling + upg.stability;
              const active = id === selectedWeapon;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedWeapon(id)}
                  className={`rivals-btn text-left px-3.5 py-3 rounded-xl border-2 border-b-[3px] cursor-pointer flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-[#20293D] border-[#FF3B5C]'
                      : 'bg-[#141925] border-[#263147] hover:border-[#3A4A66]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm text-white truncate">
                      {w.slot}. {w.name}
                    </div>
                    <div className="text-xs font-mono-tabular text-slate-400">
                      {w.code}
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-bold text-[#F59E0B] shrink-0">
                    {totalTiers}/20
                  </span>
                </button>
              );
            })}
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
                      onClick={() => onUpgradeWeapon(selectedWeapon, statKey)}
                      className={`rivals-btn w-full py-2 px-3 rounded-lg text-xs font-display font-bold border-2 border-b-[3px] flex items-center justify-center gap-1.5 ${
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
          <div className="rivals-panel p-4 rounded-xl grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            <div>
              <span className="text-slate-400 font-semibold">HP</span>
              <div className="font-mono-tabular text-lg font-bold text-emerald-400 mt-0.5">
                {effectiveSuit.maxHealth}
              </div>
            </div>
            <div>
              <span className="text-slate-400 font-semibold">SHIELD</span>
              <div className="font-mono-tabular text-lg font-bold text-[#00D2FF] mt-0.5">
                {effectiveSuit.maxShield}
              </div>
            </div>
            <div>
              <span className="text-slate-400 font-semibold">SLIDE</span>
              <div className="font-mono-tabular text-lg font-bold text-[#F59E0B] mt-0.5">
                {(17.6 * effectiveSuit.slideSpeedMult).toFixed(1)} m/s
              </div>
            </div>
            <div>
              <span className="text-slate-400 font-semibold">DASH</span>
              <div className="font-mono-tabular text-lg font-bold text-white mt-0.5">
                {effectiveSuit.maxDashCharges} ({effectiveSuit.dashCooldown.toFixed(1)}s)
              </div>
            </div>
            <div>
              <span className="text-slate-400 font-semibold">GRENADES</span>
              <div className="font-mono-tabular text-lg font-bold text-[#FF3B5C] mt-0.5">
                {effectiveSuit.maxGrenades} ({effectiveSuit.grenadeRechargeTime.toFixed(1)}s)
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {SUIT_STAT_KEYS.map((statKey) => {
              const entry = SUIT_UPGRADE_CATALOG[statKey];
              const level = career.suitUpgrades[statKey];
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
                          idx < level ? 'bg-[#00D2FF]' : 'bg-[#0D111A]'
                        }`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={maxed || !affordable}
                    onClick={() => onUpgradeSuit(statKey)}
                    className={`rivals-btn w-full py-2 px-3 rounded-lg text-xs font-display font-bold border-2 border-b-[3px] flex items-center justify-center gap-1.5 ${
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
