import React, { useState } from 'react';
import { CheckCircle2, Coins } from 'lucide-react';
import {
  COMMENDATION_CATEGORY_LABELS,
  COMMENDATIONS,
} from '../engine/data/commendations';
import { CareerRecord, CommendationCategory } from '../engine/types';

interface CommendationsPanelProps {
  career: CareerRecord;
  onClaimReward: (commendationId: string) => void;
}

const CATEGORY_ORDER: Array<CommendationCategory | 'all'> = [
  'all',
  'mobility',
  'ordnance',
  'precision',
  'operations',
];

export const CommendationsPanel: React.FC<CommendationsPanelProps> = ({
  career,
  onClaimReward,
}) => {
  const [filter, setFilter] = useState<CommendationCategory | 'all'>('all');

  const filtered =
    filter === 'all'
      ? COMMENDATIONS
      : COMMENDATIONS.filter((c) => c.category === filter);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        {CATEGORY_ORDER.map((cat) => {
          const active = filter === cat;
          const label =
            cat === 'all' ? 'ALL' : COMMENDATION_CATEGORY_LABELS[cat].toUpperCase();
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`rivals-btn px-3.5 py-1.5 rounded-lg text-xs font-display font-bold border-2 border-b-[3px] cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#FF3B5C] border-[#BE123C] text-white'
                  : 'bg-[#171E2E] border-[#263147] text-slate-300 hover:text-white'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {filtered.map((cmd) => {
          const rawProgress = cmd.evaluateProgress(career);
          const clamped = Math.min(cmd.target, rawProgress);
          const pct = Math.min(100, Math.round((clamped / cmd.target) * 100));
          const isComplete = rawProgress >= cmd.target;
          const isClaimed = career.claimedCommendations.includes(cmd.id);
          const canClaim = isComplete && !isClaimed;

          return (
            <div
              key={cmd.id}
              className={`p-4 rounded-xl border-2 flex flex-col justify-between gap-3 ${
                canClaim
                  ? 'bg-[#1A2436] border-emerald-500'
                  : 'bg-[#141925] border-[#263147]'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-display text-base font-bold text-white truncate">
                    {cmd.title}
                  </div>
                  <div className="text-xs text-slate-400">
                    {cmd.description}
                  </div>
                </div>

                <div className="flex items-center gap-1 font-mono-tabular text-xs font-bold text-[#F59E0B] shrink-0">
                  <Coins className="w-3.5 h-3.5" />
                  <span>+{cmd.creditReward}</span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex-1 h-2 bg-[#0D111A] rounded overflow-hidden">
                  <div
                    className={`h-full ${isComplete ? 'bg-emerald-500' : 'bg-[#00D2FF]'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="font-mono-tabular text-xs font-bold text-white shrink-0">
                  {clamped}/{cmd.target}
                </span>
              </div>

              {isClaimed ? (
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  CLAIMED
                </div>
              ) : canClaim ? (
                <button
                  type="button"
                  onClick={() => onClaimReward(cmd.id)}
                  className="rivals-btn w-full py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 border-2 border-emerald-700 border-b-[3px] text-[#0E121B] font-display font-extrabold text-xs cursor-pointer"
                >
                  CLAIM +{cmd.creditReward} CR
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
};
