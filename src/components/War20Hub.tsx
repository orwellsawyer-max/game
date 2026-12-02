import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Coins,
  Crosshair,
  Lock,
  Mountain,
  Play,
  Search,
  Shield,
  ShoppingBag,
  SlidersHorizontal,
  Trees,
  Users,
  VolumeX,
} from 'lucide-react';
import { WAR20_BOT_ROSTER, WAR20_CLASS_SPECS } from '../engine/data/war20Map';
import {
  ATTACHMENTS,
  DIFFICULTIES,
  getCompatibleAttachments,
  getEffectiveWeaponStats,
  WAR20_SHOP_WEAPONS,
  WEAPONS,
} from '../engine/data/weapons';
import {
  formatKeyCode,
  getWar20EquippedAttachments,
  getWar20UnlockedAttachments,
  War20ShopProfile,
} from '../engine/storage';
import {
  AttachmentId,
  AttachmentSlot,
  DifficultyId,
  GameSettings,
  War20ClassId,
  War20WeaponCategory,
  WeaponId,
} from '../engine/types';
import { WeaponIcon } from './WeaponIcon';

interface War20HubProps {
  profile: War20ShopProfile;
  selectedDifficulty: DifficultyId;
  settings: GameSettings;
  onSelectDifficulty: (diff: DifficultyId) => void;
  onBuyOrEquipWeapon: (weaponId: WeaponId, price: number, alreadyOwned: boolean) => void;
  onBuyOrEquipAttachment: (
    weaponId: WeaponId,
    slot: AttachmentSlot,
    attachmentId: AttachmentId,
    price: number,
    alreadyOwned: boolean,
  ) => void;
  onDeploy: () => void;
  onBackToMenu: () => void;
}

const CLASS_ORDER: War20ClassId[] = ['sniper', 'shotgunner', 'rifleman', 'smg', 'heavy'];
const CATEGORIES: Array<'ALL' | War20WeaponCategory> = [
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
  { slot: 'muzzle', label: 'MUZZLE / SILENCER' },
  { slot: 'underbarrel', label: 'UNDERBARREL' },
  { slot: 'magazine', label: 'MAGAZINE' },
];

export const War20Hub: React.FC<War20HubProps> = ({
  profile,
  selectedDifficulty,
  settings,
  onSelectDifficulty,
  onBuyOrEquipWeapon,
  onBuyOrEquipAttachment,
  onDeploy,
  onBackToMenu,
}) => {
  const [viewMode, setViewMode] = useState<'shop' | 'workbench'>('shop');
  const [cat, setCat] = useState<'ALL' | War20WeaponCategory>('ALL');
  const [query, setQuery] = useState('');

  const equippedWeapon = WEAPONS[profile.equippedWeaponId] ?? WEAPONS.carbine;
  const shopKeyLabel = formatKeyCode(settings.keybinds.shop);
  const equippedAtt = getWar20EquippedAttachments(profile, equippedWeapon.id);
  const unlockedAtt = getWar20UnlockedAttachments(profile, equippedWeapon.id);
  const effStats = getEffectiveWeaponStats(equippedWeapon, undefined, equippedAtt);

  const filteredWeapons = useMemo(() => {
    const q = query.trim().toLowerCase();
    return WAR20_SHOP_WEAPONS.filter((item) => {
      if (cat !== 'ALL' && item.category !== cat) return false;
      if (!q) return true;
      const w = WEAPONS[item.weaponId];
      return (
        w.name.toLowerCase().includes(q) ||
        w.code.toLowerCase().includes(q) ||
        item.roleBadge.toLowerCase().includes(q)
      );
    });
  }, [cat, query]);

  const classCounts = CLASS_ORDER.map((cid) => ({
    spec: WAR20_CLASS_SPECS[cid],
    count: WAR20_BOT_ROSTER.filter((c) => c === cid).length,
  }));

  return (
    <div className="rivals-backdrop fixed inset-0 z-20 text-[#F8FAFC] flex flex-col overflow-hidden">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 px-8 py-3.5 border-b-2 border-[#232D42] bg-[#111622] shrink-0">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onBackToMenu}
            className="rivals-btn px-3.5 py-2 rounded-lg bg-[#171E2E] hover:bg-[#222C42] border-2 border-[#263147] border-b-[3px] text-xs font-display font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            COMBAT OPS
          </button>

          <div className="h-5 w-0.5 bg-[#232D42]" />

          <div>
            <div className="font-mono-tabular text-[10px] font-bold text-[#38BDF8] tracking-widest uppercase">
              20V20 LARGE-SCALE WARFARE · 1000×1000m · 1-GUN RULE
            </div>
            <h1 className="font-display text-xl font-extrabold text-white tracking-wide">
              ALPINE VALLEY 20V20
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#171E2E] border-2 border-[#263147] font-mono-tabular text-sm font-bold text-emerald-400">
            <Coins className="w-4 h-4" />
            <span>${profile.warCash.toLocaleString()}</span>
          </div>

          <button
            type="button"
            onClick={onDeploy}
            className="rivals-btn px-6 py-2 rounded-lg bg-[#38BDF8] hover:bg-[#60D0FF] border-2 border-[#0284C7] border-b-[3px] text-[#08101A] font-display font-extrabold text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            DEPLOY 20V20
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto custom-scrollbar px-8 py-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Alpine Valley Theater, Squad Roster & Difficulty */}
          <div className="lg:col-span-4 flex flex-col gap-5">
            <div className="rivals-panel p-5 rounded-xl flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-[#232D42] pb-2.5">
                <div className="flex items-center gap-2">
                  <Mountain className="w-4 h-4 text-[#38BDF8]" />
                  <h2 className="font-display text-sm font-extrabold text-white">
                    ALPINE VALLEY (1000×1000m)
                  </h2>
                </div>
                <span className="font-mono-tabular text-[11px] font-bold text-[#F59E0B]">
                  60 vs 60 TICKETS
                </span>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                Open 1km mountain theater with pine forests, ridge lines, bunkers, and three
                contested capture sectors (Alpha Outpost, Bravo Village, Charlie Ridge). Solid
                terrain heightfields enforce strict line-of-sight and mountain collision for every
                soldier.
              </p>

              <div className="grid grid-cols-3 gap-2 pt-1 text-center font-mono-tabular text-xs">
                <div className="p-2 rounded-lg bg-[#101520] border border-[#232D42]">
                  <div className="font-extrabold text-white">1000m</div>
                  <div className="text-[10px] text-slate-400">SPAN</div>
                </div>
                <div className="p-2 rounded-lg bg-[#101520] border border-[#232D42]">
                  <div className="font-extrabold text-[#38BDF8]">3</div>
                  <div className="text-[10px] text-slate-400">SECTORS</div>
                </div>
                <div className="p-2 rounded-lg bg-[#101520] border border-[#232D42]">
                  <div className="font-extrabold text-emerald-400">1 GUN</div>
                  <div className="text-[10px] text-slate-400">RULE</div>
                </div>
              </div>
            </div>

            {/* Combined-Arms Squad Roster */}
            <div className="rivals-panel p-5 rounded-xl flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#00D2FF]" />
                  <span className="font-display text-sm font-extrabold text-white">
                    SQUAD ROLES (20 PER TEAM)
                  </span>
                </div>
                <Trees className="w-4 h-4 text-emerald-400" />
              </div>

              <div className="grid grid-cols-1 gap-1.5">
                {classCounts.map(({ spec, count }) => (
                  <div
                    key={spec.id}
                    className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#101520] border border-[#232D42] text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: `#${spec.accentHex.toString(16).padStart(6, '0')}`,
                        }}
                      />
                      <span className="font-display font-bold text-white">{spec.label}</span>
                      <span className="text-[10px] text-slate-400">
                        · {WEAPONS[spec.weaponId].code}
                      </span>
                    </div>
                    <div className="font-mono-tabular text-xs font-bold text-[#00D2FF]">
                      {count}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Difficulty Selection */}
            <div className="rivals-panel p-4 rounded-xl flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="font-display text-xs font-bold text-slate-400 tracking-wider">
                  BATTLE DIFFICULTY
                </span>
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  [{shopKeyLabel}] In-Match Shop
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['operative', 'veteran', 'nightmare'] as DifficultyId[]).map((dId) => {
                  const d = DIFFICULTIES[dId];
                  const active = selectedDifficulty === dId;
                  return (
                    <button
                      key={dId}
                      type="button"
                      onClick={() => onSelectDifficulty(dId)}
                      className={`rivals-btn px-3 py-2.5 rounded-lg border-2 border-b-[3px] text-center cursor-pointer ${
                        active
                          ? 'bg-[#232D42] border-[#F59E0B] text-white'
                          : 'bg-[#101520] border-[#232D42] text-slate-300 hover:border-[#3A4A66]'
                      }`}
                    >
                      <div className="font-display font-bold text-xs">{d.label}</div>
                      <div className="font-mono-tabular text-[10px] font-bold text-[#F59E0B] mt-0.5">
                        ×{d.creditMultiplier.toFixed(2)} CR
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: 33 Firearms Shop + Gunsmith Attachments */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            <div className="rivals-panel p-5 rounded-xl flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#232D42] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-[#F59E0B]" />
                    <h2 className="font-display text-lg font-extrabold text-white">
                      20V20 FIELD GUN SHOP (33 WEAPONS)
                    </h2>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Equipped: <span className="text-[#38BDF8] font-bold">{equippedWeapon.name}</span> ({effStats.opticShortName}
                    {effStats.isSuppressed ? ' · SILENCED' : ''})
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setViewMode('shop')}
                    className={`px-3.5 py-2 rounded-lg font-display text-xs font-extrabold cursor-pointer whitespace-nowrap ${
                      viewMode === 'shop'
                        ? 'bg-[#38BDF8] text-[#08101A]'
                        : 'bg-[#141B29] text-slate-300 hover:text-white'
                    }`}
                  >
                    GUN SHOP (33)
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('workbench')}
                    className={`px-3.5 py-2 rounded-lg font-display text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      viewMode === 'workbench'
                        ? 'bg-[#F59E0B] text-[#0A0D12]'
                        : 'bg-[#141B29] text-slate-300 hover:text-white'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    ATTACHMENTS
                  </button>
                </div>
              </div>

              {viewMode === 'shop' ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {CATEGORIES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setCat(c)}
                          className={`px-2.5 py-1 rounded-md font-mono-tabular text-[11px] font-bold cursor-pointer ${
                            cat === c
                              ? 'bg-[#38BDF8] text-[#08101A]'
                              : 'bg-[#131926] text-slate-300 hover:bg-[#1D273B]'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>

                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search firearms..."
                        className="pl-8 pr-3 py-1 rounded-lg bg-[#0D111A] border border-[#263147] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[54vh] overflow-y-auto custom-scrollbar pr-1">
                    {filteredWeapons.map((item) => {
                      const w = WEAPONS[item.weaponId];
                      const owned = profile.unlockedWeapons.includes(item.weaponId);
                      const equipped = profile.equippedWeaponId === item.weaponId;
                      const canAfford = profile.warCash >= item.price;

                      return (
                        <div
                          key={item.weaponId}
                          className={`p-3.5 rounded-xl border-2 flex flex-col justify-between gap-3 transition-colors ${
                            equipped
                              ? 'bg-[#172638] border-[#38BDF8]'
                              : owned
                                ? 'bg-[#131926] border-[#2C3A54]'
                                : 'bg-[#101520] border-[#232D42]'
                          }`}
                        >
                          <div className="flex flex-col gap-2">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`px-2 py-0.5 rounded font-mono-tabular text-[10px] font-bold ${
                                  item.category === 'SNIPER'
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                    : 'bg-[#1E273B] text-[#F59E0B]'
                                }`}
                              >
                                {item.roleBadge}
                              </span>
                              <span className="font-mono-tabular text-xs font-bold text-slate-300">
                                {w.code} · {w.fireModeLabel}
                              </span>
                            </div>

                            <div className="flex items-center gap-3">
                              <div className="w-16 h-10 rounded-lg bg-[#0B0F17] border border-[#232D42] flex items-center justify-center shrink-0">
                                <WeaponIcon
                                  sourceKind="weapon"
                                  weaponId={item.weaponId}
                                  className="w-12 h-5 text-white"
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="font-display font-bold text-sm text-white truncate">
                                  {w.name}
                                </div>
                                <div className="text-[11px] text-slate-400 line-clamp-2 leading-snug mt-0.5">
                                  {item.tagline}
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 pt-1 text-[10px] font-mono-tabular">
                              <div className="px-2 py-1 rounded bg-[#0C1018] text-center">
                                <span className="text-slate-400">DMG </span>
                                <span className="text-white font-bold">
                                  {w.ballistics.pellets > 1
                                    ? `${w.ballistics.damage}×${w.ballistics.pellets}`
                                    : w.ballistics.damage}
                                </span>
                              </div>
                              <div className="px-2 py-1 rounded bg-[#0C1018] text-center">
                                <span className="text-slate-400">RNG </span>
                                <span className="text-[#00D2FF] font-bold">{w.ballistics.range}m</span>
                              </div>
                              <div className="px-2 py-1 rounded bg-[#0C1018] text-center">
                                <span className="text-slate-400">MAG </span>
                                <span className="text-[#F59E0B] font-bold">{w.handling.magazineSize}</span>
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={!owned && !canAfford}
                            onClick={() => onBuyOrEquipWeapon(item.weaponId, item.price, owned)}
                            className={`rivals-btn w-full py-2 px-3 rounded-lg border-2 border-b-[3px] font-display font-extrabold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap ${
                              equipped
                                ? 'bg-[#38BDF8] border-[#0284C7] text-[#08101A] cursor-default'
                                : owned
                                  ? 'bg-[#1D283C] hover:bg-[#273652] border-[#38BDF8]/60 text-white cursor-pointer'
                                  : canAfford
                                    ? 'bg-[#F59E0B] hover:bg-[#FBBF24] border-[#B45309] text-[#0A0D12] cursor-pointer'
                                    : 'bg-[#141924] border-[#232D42] text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {equipped ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                EQUIPPED (ONLY GUN)
                              </>
                            ) : owned ? (
                              <>
                                <Crosshair className="w-3.5 h-3.5" />
                                EQUIP THIS GUN
                              </>
                            ) : canAfford ? (
                              <>
                                <Coins className="w-3.5 h-3.5" />
                                BUY &amp; EQUIP · ${item.price}
                              </>
                            ) : (
                              <>
                                <Lock className="w-3.5 h-3.5" />
                                LOCKED · ${item.price}
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="flex flex-col gap-4 max-h-[56vh] overflow-y-auto custom-scrollbar pr-1">
                  {/* Live Gun Summary */}
                  <div className="p-3.5 rounded-xl bg-[#0E131E] border border-[#263147] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <WeaponIcon
                        sourceKind="weapon"
                        weaponId={equippedWeapon.id}
                        className="w-12 h-5 text-white"
                      />
                      <div>
                        <div className="font-display text-sm font-extrabold text-white flex items-center gap-2">
                          {equippedWeapon.name}
                          {effStats.isSuppressed && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono-tabular text-[10px] flex items-center gap-1">
                              <VolumeX className="w-3 h-3" /> SILENCED
                            </span>
                          )}
                        </div>
                        <div className="font-mono-tabular text-[11px] text-slate-400">
                          {effStats.opticShortName} · Reload {effStats.reloadTime}s · Range {effStats.range}m
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-1.5 font-mono-tabular text-xs">
                      <span className="px-2 py-1 rounded bg-[#151D2E] text-white font-bold">
                        DMG {equippedWeapon.ballistics.pellets > 1 ? `${effStats.damage}×${equippedWeapon.ballistics.pellets}` : effStats.damage}
                      </span>
                      <span className="px-2 py-1 rounded bg-[#151D2E] text-[#F59E0B] font-bold">
                        MAG {effStats.magazineSize}
                      </span>
                      <span className="px-2 py-1 rounded bg-[#151D2E] text-emerald-400 font-bold">
                        REC {Math.round(effStats.recoilScale * 100)}%
                      </span>
                    </div>
                  </div>

                  {/* 4 Attachment Slots */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {ATT_SLOTS.map(({ slot, label }) => {
                      const compatible = getCompatibleAttachments(equippedWeapon.id, slot);
                      const currentAttId = equippedAtt[slot];
                      return (
                        <div
                          key={slot}
                          className="p-3 rounded-xl bg-[#0F141F] border border-[#232D42] flex flex-col gap-2"
                        >
                          <div className="font-display text-xs font-extrabold text-[#F59E0B]">
                            {label}
                          </div>
                          {compatible.map((attId) => {
                            const att = ATTACHMENTS[attId];
                            const isEq = currentAttId === attId;
                            const isOwned = att.price === 0 || unlockedAtt.includes(attId);
                            const canAfford = profile.warCash >= att.price;
                            return (
                              <div
                                key={attId}
                                className={`p-2 rounded-lg border flex items-center justify-between gap-2 ${
                                  isEq
                                    ? 'bg-[#172638] border-[#38BDF8]'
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
                                    onBuyOrEquipAttachment(
                                      equippedWeapon.id,
                                      slot,
                                      attId,
                                      att.price,
                                      isOwned,
                                    )
                                  }
                                  className={`rivals-btn shrink-0 px-2.5 py-1 rounded-md border font-display text-[11px] font-bold cursor-pointer ${
                                    isEq
                                      ? 'bg-[#38BDF8] border-[#0284C7] text-[#08101A] cursor-default'
                                      : isOwned
                                        ? 'bg-[#1E2A40] hover:bg-[#293957] border-[#38BDF8]/50 text-white'
                                        : canAfford
                                          ? 'bg-[#F59E0B] hover:bg-[#FBBF24] border-[#B45309] text-[#0A0D12]'
                                          : 'bg-[#141924] border-[#232D42] text-slate-500 cursor-not-allowed'
                                  }`}
                                >
                                  {isEq ? 'EQUIPPED' : isOwned ? 'EQUIP' : `$${att.price}`}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onDeploy}
              className="rivals-btn w-full py-4 rounded-xl bg-[#38BDF8] hover:bg-[#60D0FF] border-2 border-[#0284C7] border-b-[4px] text-[#08101A] font-display font-extrabold text-lg flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <Shield className="w-5 h-5" />
              DEPLOY TO ALPINE VALLEY WITH {equippedWeapon.code} ({effStats.opticShortName})
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
