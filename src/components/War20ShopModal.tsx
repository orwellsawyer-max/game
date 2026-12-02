import React, { useMemo, useState } from 'react';
import {
  Check,
  Coins,
  Crosshair,
  Heart,
  Lock,
  Package,
  Search,
  Shield,
  ShoppingBag,
  SlidersHorizontal,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  ATTACHMENTS,
  getCompatibleAttachments,
  getEffectiveWeaponStats,
  WAR20_SHOP_WEAPONS,
  WAR20_SUPPORT_CALLINS,
  WEAPONS,
} from '../engine/data/weapons';
import {
  AttachmentId,
  AttachmentSlot,
  EquippedAttachments,
  War20SupportId,
  War20WeaponCategory,
  WeaponId,
} from '../engine/types';
import { WeaponIcon } from './WeaponIcon';

interface War20ShopModalProps {
  warCash: number;
  unlockedWeapons: WeaponId[];
  equippedWeaponId: WeaponId;
  unlockedAttachments: AttachmentId[];
  equippedAttachments: EquippedAttachments;
  health: number;
  maxHealth: number;
  shield: number;
  maxShield: number;
  shopKeyLabel: string;
  onBuyOrEquipWeapon: (weaponId: WeaponId, price: number, alreadyOwned: boolean) => void;
  onBuyOrEquipAttachment: (
    weaponId: WeaponId,
    slot: AttachmentSlot,
    attachmentId: AttachmentId,
    price: number,
    alreadyOwned: boolean,
  ) => void;
  onBuySupply: (kind: 'armor' | 'ammo' | 'health', price: number) => void;
  onBuySupport: (kind: War20SupportId, price: number) => void;
  onClose: () => void;
}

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

export const War20ShopModal: React.FC<War20ShopModalProps> = ({
  warCash,
  unlockedWeapons,
  equippedWeaponId,
  unlockedAttachments,
  equippedAttachments,
  health,
  maxHealth,
  shield,
  maxShield,
  shopKeyLabel,
  onBuyOrEquipWeapon,
  onBuyOrEquipAttachment,
  onBuySupply,
  onBuySupport,
  onClose,
}) => {
  const [tab, setTab] = useState<'weapons' | 'attachments' | 'support'>('weapons');
  const [cat, setCat] = useState<'ALL' | War20WeaponCategory>('ALL');
  const [query, setQuery] = useState('');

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

  const activeWeapon = WEAPONS[equippedWeaponId] ?? WEAPONS.carbine;
  const effStats = getEffectiveWeaponStats(activeWeapon, undefined, equippedAttachments);

  return (
    <div className="fixed inset-0 z-40 bg-[#0A0D14]/88 flex items-center justify-center p-4">
      <div className="rivals-panel w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b-2 border-[#232D42] bg-[#111622]">
          <div className="flex items-center gap-3">
            <ShoppingBag className="w-5 h-5 text-[#F59E0B]" />
            <div>
              <h2 className="font-display text-lg font-extrabold text-white">
                20V20 FIELD ARMORY &amp; SUPPORT
              </h2>
              <p className="text-xs text-slate-400">
                1-Gun Rule active ({activeWeapon.name}) · Customize attachments &amp; call-ins
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#171E2E] border border-[#2E3C56] font-mono-tabular text-sm font-bold text-emerald-400">
              <Coins className="w-4 h-4" />
              <span>${warCash.toLocaleString()}</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#232D42] cursor-pointer"
              aria-label="Close Gun Shop"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-2.5 bg-[#0D111A] border-b border-[#232D42]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('weapons')}
              className={`px-3.5 py-1.5 rounded-lg font-display text-xs font-extrabold cursor-pointer whitespace-nowrap ${
                tab === 'weapons'
                  ? 'bg-[#38BDF8] text-[#08101A]'
                  : 'bg-[#171E2E] text-slate-300 hover:text-white'
              }`}
            >
              33 FIREARMS
            </button>
            <button
              type="button"
              onClick={() => setTab('attachments')}
              className={`px-3.5 py-1.5 rounded-lg font-display text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                tab === 'attachments'
                  ? 'bg-[#F59E0B] text-[#0A0D12]'
                  : 'bg-[#171E2E] text-slate-300 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              GUNSMITH ({activeWeapon.code})
            </button>
            <button
              type="button"
              onClick={() => setTab('support')}
              className={`px-3.5 py-1.5 rounded-lg font-display text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                tab === 'support'
                  ? 'bg-emerald-400 text-[#07110D]'
                  : 'bg-[#171E2E] text-slate-300 hover:text-white'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              RESUPPLY &amp; CALL-INS
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto custom-scrollbar flex flex-col gap-5">
          {tab === 'weapons' && (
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
                          : 'bg-[#141A28] text-slate-300 hover:bg-[#1E273B]'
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
                    placeholder="Search 33 guns..."
                    className="pl-8 pr-3 py-1 rounded-lg bg-[#0E131D] border border-[#263147] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredWeapons.map((item) => {
                  const w = WEAPONS[item.weaponId];
                  const owned = unlockedWeapons.includes(item.weaponId);
                  const equipped = equippedWeaponId === item.weaponId;
                  const canAfford = warCash >= item.price;

                  return (
                    <div
                      key={item.weaponId}
                      className={`p-3.5 rounded-xl border-2 flex flex-col justify-between gap-3 ${
                        equipped
                          ? 'bg-[#172638] border-[#38BDF8]'
                          : owned
                            ? 'bg-[#131926] border-[#2C3A54]'
                            : 'bg-[#0F131D] border-[#232D42]'
                      }`}
                    >
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between text-[10px] font-mono-tabular font-bold">
                          <span
                            className={
                              item.category === 'SNIPER' ? 'text-emerald-400' : 'text-[#F59E0B]'
                            }
                          >
                            {item.roleBadge}
                          </span>
                          <span className="text-slate-400">
                            {w.code} · {w.fireModeLabel}
                          </span>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <div className="w-12 h-8 rounded bg-[#0A0E15] border border-[#232D42] flex items-center justify-center shrink-0">
                            <WeaponIcon
                              sourceKind="weapon"
                              weaponId={item.weaponId}
                              className="w-9 h-4 text-white"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="font-display text-xs font-extrabold text-white truncate">
                              {w.name}
                            </div>
                            <div className="font-mono-tabular text-[10px] text-slate-400">
                              {w.ballistics.pellets > 1
                                ? `${w.ballistics.damage}×${w.ballistics.pellets}`
                                : w.ballistics.damage}{' '}
                              DMG · {w.ballistics.range}m · {w.handling.magazineSize}R
                            </div>
                          </div>
                        </div>

                        <p className="text-[11px] text-slate-400 leading-snug line-clamp-2">
                          {item.tagline}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={!owned && !canAfford}
                        onClick={() => onBuyOrEquipWeapon(item.weaponId, item.price, owned)}
                        className={`rivals-btn w-full py-2 px-3 rounded-lg border-2 border-b-[3px] font-display font-bold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap ${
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
                            EQUIPPED
                          </>
                        ) : owned ? (
                          <>
                            <Crosshair className="w-3.5 h-3.5" />
                            SWAP TO GUN
                          </>
                        ) : canAfford ? (
                          <>
                            <Coins className="w-3.5 h-3.5" />
                            BUY · ${item.price}
                          </>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            ${item.price}
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'attachments' && (
            <div className="flex flex-col gap-4">
              {/* Live Modified Weapon Summary */}
              <div className="p-4 rounded-xl bg-[#101520] border-2 border-[#263147] flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-16 h-10 rounded-lg bg-[#0A0E15] border border-[#232D42] flex items-center justify-center">
                    <WeaponIcon
                      sourceKind="weapon"
                      weaponId={equippedWeaponId}
                      className="w-12 h-5 text-white"
                    />
                  </div>
                  <div>
                    <div className="font-display text-sm font-extrabold text-white flex items-center gap-2">
                      {activeWeapon.name}
                      {effStats.isSuppressed && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono-tabular text-[10px] flex items-center gap-1">
                          <VolumeX className="w-3 h-3" /> SILENCED
                        </span>
                      )}
                    </div>
                    <div className="font-mono-tabular text-[11px] text-slate-400">
                      Optic: {effStats.opticShortName} · Reload {effStats.reloadTime}s
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 text-center font-mono-tabular text-xs">
                  <div className="px-3 py-1.5 rounded bg-[#0A0E15]">
                    <div className="text-[10px] text-slate-400">DAMAGE</div>
                    <div className="font-bold text-white">
                      {activeWeapon.ballistics.pellets > 1
                        ? `${effStats.damage}×${activeWeapon.ballistics.pellets}`
                        : effStats.damage}
                    </div>
                  </div>
                  <div className="px-3 py-1.5 rounded bg-[#0A0E15]">
                    <div className="text-[10px] text-slate-400">RANGE</div>
                    <div className="font-bold text-[#38BDF8]">{effStats.range}m</div>
                  </div>
                  <div className="px-3 py-1.5 rounded bg-[#0A0E15]">
                    <div className="text-[10px] text-slate-400">MAGAZINE</div>
                    <div className="font-bold text-[#F59E0B]">{effStats.magazineSize}</div>
                  </div>
                  <div className="px-3 py-1.5 rounded bg-[#0A0E15]">
                    <div className="text-[10px] text-slate-400">RECOIL</div>
                    <div className="font-bold text-emerald-400">
                      {Math.round(effStats.recoilScale * 100)}%
                    </div>
                  </div>
                </div>
              </div>

              {/* 4 Attachment Slots */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {ATT_SLOTS.map(({ slot, label }) => {
                  const compatible = getCompatibleAttachments(equippedWeaponId, slot);
                  const currentAttId = equippedAttachments[slot];

                  return (
                    <div
                      key={slot}
                      className="p-3.5 rounded-xl bg-[#0F141F] border border-[#232D42] flex flex-col gap-2.5"
                    >
                      <div className="font-display text-xs font-extrabold text-[#F59E0B] tracking-wider">
                        {label}
                      </div>
                      <div className="flex flex-col gap-2">
                        {compatible.map((attId) => {
                          const att = ATTACHMENTS[attId];
                          const isEquipped = currentAttId === attId;
                          const isOwned =
                            att.price === 0 || unlockedAttachments.includes(attId);
                          const canAfford = warCash >= att.price;

                          return (
                            <div
                              key={attId}
                              className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 ${
                                isEquipped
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
                                    equippedWeaponId,
                                    slot,
                                    attId,
                                    att.price,
                                    isOwned,
                                  )
                                }
                                className={`rivals-btn shrink-0 px-2.5 py-1.5 rounded-md border font-display text-[11px] font-bold cursor-pointer ${
                                  isEquipped
                                    ? 'bg-[#38BDF8] border-[#0284C7] text-[#08101A] cursor-default'
                                    : isOwned
                                      ? 'bg-[#1E2A40] hover:bg-[#293957] border-[#38BDF8]/50 text-white'
                                      : canAfford
                                        ? 'bg-[#F59E0B] hover:bg-[#FBBF24] border-[#B45309] text-[#0A0D12]'
                                        : 'bg-[#141924] border-[#232D42] text-slate-500 cursor-not-allowed'
                                }`}
                              >
                                {isEquipped ? 'EQUIPPED' : isOwned ? 'EQUIP' : `$${att.price}`}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'support' && (
            <div className="flex flex-col gap-5">
              <div>
                <div className="font-display text-xs font-bold text-slate-400 tracking-wider mb-2.5">
                  TACTICAL SUPPORT CALL-INS (HOTKEYS [6]–[9])
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {WAR20_SUPPORT_CALLINS.map((sup) => {
                    const canAfford = warCash >= sup.price;
                    return (
                      <button
                        key={sup.id}
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuySupport(sup.id, sup.price)}
                        className="rivals-btn p-3.5 rounded-xl bg-[#101520] hover:bg-[#182133] disabled:opacity-45 border-2 border-[#263147] border-b-[3px] flex items-center justify-between gap-3 text-left cursor-pointer disabled:cursor-not-allowed"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="px-1.5 py-0.5 rounded font-mono-tabular text-[10px] font-extrabold text-[#0A0D12]"
                              style={{ backgroundColor: sup.accentHex }}
                            >
                              [{sup.keyHint}]
                            </span>
                            <span className="font-display text-xs font-extrabold text-white">
                              {sup.name}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1">{sup.description}</p>
                        </div>
                        <span className="font-mono-tabular text-xs font-extrabold text-emerald-400 shrink-0">
                          ${sup.price}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t-2 border-[#232D42] pt-4">
                <div className="font-display text-xs font-bold text-slate-400 tracking-wider mb-2.5">
                  INDIVIDUAL FIELD RESUPPLY
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    disabled={warCash < 120 || shield >= maxShield}
                    onClick={() => onBuySupply('armor', 120)}
                    className="rivals-btn p-3 rounded-xl bg-[#101520] hover:bg-[#182133] disabled:opacity-45 border-2 border-[#263147] border-b-[3px] flex items-center justify-between cursor-pointer disabled:cursor-not-allowed"
                  >
                    <div className="flex items-center gap-2.5 text-left">
                      <Shield className="w-4 h-4 text-[#00D2FF]" />
                      <div>
                        <div className="font-display text-xs font-bold text-white">Full Shield</div>
                        <div className="text-[10px] text-slate-400">
                          {shield}/{maxShield}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs font-bold text-emerald-400">$120</span>
                  </button>

                  <button
                    type="button"
                    disabled={warCash < 80}
                    onClick={() => onBuySupply('ammo', 80)}
                    className="rivals-btn p-3 rounded-xl bg-[#101520] hover:bg-[#182133] disabled:opacity-45 border-2 border-[#263147] border-b-[3px] flex items-center justify-between cursor-pointer disabled:cursor-not-allowed"
                  >
                    <div className="flex items-center gap-2.5 text-left">
                      <Package className="w-4 h-4 text-[#F59E0B]" />
                      <div>
                        <div className="font-display text-xs font-bold text-white">
                          Max Ammo + Grenades
                        </div>
                        <div className="text-[10px] text-slate-400">Refills current gun</div>
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs font-bold text-emerald-400">$80</span>
                  </button>

                  <button
                    type="button"
                    disabled={warCash < 90 || health >= maxHealth}
                    onClick={() => onBuySupply('health', 90)}
                    className="rivals-btn p-3 rounded-xl bg-[#101520] hover:bg-[#182133] disabled:opacity-45 border-2 border-[#263147] border-b-[3px] flex items-center justify-between cursor-pointer disabled:cursor-not-allowed"
                  >
                    <div className="flex items-center gap-2.5 text-left">
                      <Heart className="w-4 h-4 text-emerald-400" />
                      <div>
                        <div className="font-display text-xs font-bold text-white">Trauma Medkit</div>
                        <div className="text-[10px] text-slate-400">
                          {health}/{maxHealth} HP
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs font-bold text-emerald-400">$90</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t-2 border-[#232D42] bg-[#111622] flex items-center justify-between">
          <span className="font-mono-tabular text-xs text-slate-400">
            [{shopKeyLabel}] Armory · [6-9] Support Call-Ins · [V] Squad Order
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rivals-btn px-5 py-2 rounded-xl bg-[#38BDF8] hover:bg-[#60D0FF] border-2 border-[#0284C7] border-b-[3px] text-[#08101A] font-display font-extrabold text-sm cursor-pointer whitespace-nowrap"
          >
            RETURN TO BATTLE
          </button>
        </div>
      </div>
    </div>
  );
};
