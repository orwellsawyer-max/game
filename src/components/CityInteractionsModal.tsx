import React from 'react';
import {
  AlertTriangle,
  BedDouble,
  Check,
  Coins,
  Crosshair,
  Flame,
  Heart,
  Package,
  Shield,
  ShoppingBag,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import {
  ActiveChoicePrompt,
  ActiveShopState,
  ShopItemDef,
  WeaponId,
} from '../engine/types';

interface CityInteractionsModalProps {
  activeChoice: ActiveChoicePrompt | null;
  activeShop: ActiveShopState | null;
  cash: number;
  ownedWeapons: WeaponId[];
  onSelectChoice: (optionId: string) => void;
  onBuyItem: (itemId: string) => void;
  onRobShop: () => void;
  onSafehouseRest: () => void;
  onCloseShop: () => void;
}

function getShopCategoryIcon(cat: ShopItemDef['category']) {
  switch (cat) {
    case 'weapon':
      return <Crosshair className="w-4 h-4 text-[#FF3B5C]" />;
    case 'ammo':
      return <Package className="w-4 h-4 text-[#F59E0B]" />;
    case 'armor':
      return <Shield className="w-4 h-4 text-[#00D2FF]" />;
    case 'health':
      return <Heart className="w-4 h-4 text-emerald-400" />;
    case 'grenade':
      return <Flame className="w-4 h-4 text-orange-400" />;
  }
}

export const CityInteractionsModal: React.FC<CityInteractionsModalProps> = ({
  activeChoice,
  activeShop,
  cash,
  ownedWeapons,
  onSelectChoice,
  onBuyItem,
  onRobShop,
  onSafehouseRest,
  onCloseShop,
}) => {
  // 1. Branching Story Choice Encounter
  if (activeChoice) {
    return (
      <div className="fixed inset-0 z-40 bg-[#070A10]/85 flex items-center justify-center p-4">
        <div
          className="rivals-panel w-full max-w-2xl rounded-2xl overflow-hidden border-2 bg-[#111622]"
          style={{ borderColor: activeChoice.accentColor }}
        >
          <div className="px-6 py-4 bg-[#0D111A] border-b border-[#232D42] flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className="font-display text-xs font-extrabold tracking-wider uppercase"
                  style={{ color: activeChoice.accentColor }}
                >
                  {activeChoice.speakerName}
                </span>
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  · {activeChoice.speakerRole}
                </span>
              </div>
              <h2 className="font-display text-xl font-extrabold text-white mt-0.5">
                {activeChoice.title}
              </h2>
            </div>

            <div className="px-3 py-1.5 rounded-lg bg-[#141A29] border border-[#263147] flex items-center gap-1.5 font-mono-tabular text-sm font-bold text-emerald-400 shrink-0">
              <Coins className="w-4 h-4" />
              ${cash.toLocaleString()}
            </div>
          </div>

          <div className="p-6 flex flex-col gap-4">
            <p className="text-sm text-slate-200 leading-relaxed bg-[#0C1018] p-4 rounded-xl border border-[#232D42]">
              “{activeChoice.promptText}”
            </p>

            <div className="flex flex-col gap-2.5">
              <div className="font-mono-tabular text-[11px] font-bold text-slate-400 tracking-wider">
                CHOOSE YOUR APPROACH
              </div>
              {activeChoice.options.map((opt, idx) => {
                const cannotAfford = Boolean(opt.cashCost && cash < opt.cashCost);
                const toneColor =
                  opt.tone === 'aggressive'
                    ? 'text-[#FF3B5C] border-[#FF3B5C]/40 bg-[#2B121D]'
                    : opt.tone === 'stealth'
                      ? 'text-[#00D2FF] border-[#00D2FF]/40 bg-[#0C2233]'
                      : 'text-[#F59E0B] border-[#F59E0B]/40 bg-[#261B0A]';

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={cannotAfford}
                    onClick={() => onSelectChoice(opt.id)}
                    className={`w-full text-left p-4 rounded-xl border-2 transition-colors flex flex-col gap-1.5 ${
                      cannotAfford
                        ? 'bg-[#0C1018] border-[#1E2638] opacity-55 cursor-not-allowed'
                        : 'bg-[#151C2C] hover:bg-[#1C263B] border-[#29354F] hover:border-[#F59E0B] cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-md bg-[#0E131D] border border-[#2D3A55] font-mono-tabular text-xs font-extrabold text-white flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <span className="font-display text-sm font-extrabold text-white">
                          {opt.label}
                        </span>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded border font-mono-tabular text-[10px] font-bold uppercase ${toneColor}`}
                      >
                        {opt.tone}
                      </span>
                    </div>

                    <p className="text-xs text-slate-300 pl-8 leading-snug">
                      {opt.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pl-8 pt-1 font-mono-tabular text-[11px] font-bold">
                      {opt.cashCost ? (
                        <span className={cannotAfford ? 'text-[#FF3B5C]' : 'text-[#F59E0B]'}>
                          COST: -${opt.cashCost}
                        </span>
                      ) : null}
                      {opt.cashReward ? (
                        <span className="text-emerald-400">
                          PAYOUT: +${opt.cashReward}
                        </span>
                      ) : null}
                      {opt.repDelta ? (
                        <span className="text-[#00D2FF]">
                          {opt.repDelta > 0 ? `+${opt.repDelta}` : opt.repDelta} REP
                        </span>
                      ) : null}
                      {opt.wantedDelta && opt.wantedDelta > 0 ? (
                        <span className="text-[#FF3B5C]">TRIGGERS NVPD HEAT</span>
                      ) : (
                        <span className="text-slate-400">QUIET RESOLUTION</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. City Shop / Safehouse Counter
  if (activeShop) {
    const isSafehouse = activeShop.kind === 'safehouse';

    return (
      <div className="fixed inset-0 z-40 bg-[#070A10]/85 flex items-center justify-center p-4">
        <div className="rivals-panel w-full max-w-2xl rounded-2xl overflow-hidden border-2 border-[#2B3750] bg-[#111622]">
          <div className="px-6 py-4 bg-[#0D111A] border-b border-[#232D42] flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#182032] border border-[#2D3B56] flex items-center justify-center shrink-0">
                {isSafehouse ? (
                  <BedDouble className="w-5 h-5 text-[#00D2FF]" />
                ) : (
                  <Store className="w-5 h-5 text-[#F59E0B]" />
                )}
              </div>
              <div>
                <h2 className="font-display text-lg font-extrabold text-white leading-tight">
                  {activeShop.shopName}
                </h2>
                <div className="text-xs text-slate-400">
                  Counter: <span className="text-slate-200 font-semibold">{activeShop.keeperName}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="px-3 py-1.5 rounded-lg bg-[#141A29] border border-[#263147] flex items-center gap-1.5 font-mono-tabular text-sm font-bold text-emerald-400">
                <Coins className="w-4 h-4" />
                ${cash.toLocaleString()}
              </div>
              <button
                type="button"
                onClick={onCloseShop}
                className="p-2 rounded-lg bg-[#1A2131] hover:bg-[#232D42] border border-[#2B3750] text-slate-300 hover:text-white cursor-pointer"
                aria-label="Close Counter"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-5 flex flex-col gap-4 max-h-[75vh] overflow-y-auto custom-scrollbar">
            {isSafehouse && (
              <button
                type="button"
                onClick={onSafehouseRest}
                className="rivals-btn w-full p-4 rounded-xl bg-[#0D273B] hover:bg-[#13354F] border-2 border-[#00D2FF] text-left flex items-center justify-between gap-4 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <Sparkles className="w-6 h-6 text-[#00D2FF] shrink-0" />
                  <div>
                    <div className="font-display text-sm font-extrabold text-white">
                      REST, SAVE & SCRUB WANTED LEVEL
                    </div>
                    <div className="text-xs text-slate-300">
                      Restores 100% Health & Armor, tops off all owned weapons, and clears NVPD heat.
                    </div>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-lg bg-[#00D2FF] text-[#081018] font-display text-xs font-extrabold shrink-0">
                  FREE
                </span>
              </button>
            )}

            <div className="flex flex-col gap-2">
              <div className="font-mono-tabular text-[11px] font-bold text-slate-400 tracking-wider flex items-center gap-1.5">
                <ShoppingBag className="w-3.5 h-3.5 text-[#F59E0B]" />
                {isSafehouse ? 'SAFEHOUSE STASH & SUPPLIES' : 'MERCHANDISE & BLACK MARKET GEAR'}
              </div>

              {activeShop.items.map((item) => {
                const alreadyOwned =
                  item.category === 'weapon' &&
                  item.weaponId !== undefined &&
                  ownedWeapons.includes(item.weaponId);
                const cannotAfford = !alreadyOwned && cash < item.price;

                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl bg-[#151C2C] border border-[#263147] flex items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-[#0D111A] border border-[#232D42] flex items-center justify-center shrink-0 mt-0.5">
                        {getShopCategoryIcon(item.category)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-display text-sm font-bold text-white truncate">
                          {item.name}
                        </div>
                        <div className="text-xs text-slate-400 leading-snug">
                          {item.description}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={alreadyOwned || cannotAfford}
                      onClick={() => onBuyItem(item.id)}
                      className={`rivals-btn px-4 py-2 rounded-lg font-display text-xs font-extrabold shrink-0 flex items-center gap-1.5 ${
                        alreadyOwned
                          ? 'bg-[#12261E] border border-emerald-500/40 text-emerald-400 cursor-default'
                          : cannotAfford
                            ? 'bg-[#1A202E] border border-[#263147] text-slate-500 cursor-not-allowed'
                            : 'bg-[#F59E0B] hover:bg-[#FBBF24] border border-[#B45309] text-[#0A0D12] cursor-pointer'
                      }`}
                    >
                      {alreadyOwned ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          OWNED
                        </>
                      ) : item.price === 0 ? (
                        'FREE'
                      ) : (
                        `$${item.price.toLocaleString()}`
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[#232D42] flex flex-wrap items-center justify-between gap-3">
              {activeShop.canRob ? (
                <button
                  type="button"
                  disabled={activeShop.alreadyRobbed}
                  onClick={onRobShop}
                  className={`rivals-btn px-4 py-2.5 rounded-xl border-2 font-display text-xs font-extrabold flex items-center gap-2 ${
                    activeShop.alreadyRobbed
                      ? 'bg-[#141925] border-[#263147] text-slate-500 cursor-not-allowed'
                      : 'bg-[#3B101B] hover:bg-[#521525] border-[#FF3B5C] text-[#FF8A9E] cursor-pointer'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4" />
                  {activeShop.alreadyRobbed
                    ? 'REGISTER ALREADY EMPTIED'
                    : 'HOLD UP REGISTER (ROB CASH · +HEAT)'}
                </button>
              ) : (
                <div className="text-xs text-slate-400 font-mono-tabular">
                  {activeShop.kind === 'precinct'
                    ? 'NVPD PRECINCT DESK · BRIBE OR BUY SURPLUS GEAR'
                    : 'SAFEHOUSE ZONE · NO HEAT ACCUMULATION'}
                </div>
              )}

              <button
                type="button"
                onClick={onCloseShop}
                className="rivals-btn px-5 py-2.5 rounded-xl bg-[#1C2436] hover:bg-[#253047] border border-[#2F3E5B] font-display text-xs font-bold text-white cursor-pointer"
              >
                LEAVE COUNTER [ESC]
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
