import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  FolderOpen,
  Lock,
  Play,
  Plus,
  Radio,
  Shield,
  Store,
  Trash2,
} from 'lucide-react';
import {
  CAMPAIGN_MISSIONS,
  isMissionUnlocked,
  STORY_CHARACTERS,
  STORY_MISSION_COUNT,
} from '../engine/data/campaignStory';
import {
  CITY_INTERIORS,
  OPEN_WORLD_HALF,
  OPEN_WORLD_INTEL,
  OPEN_WORLD_REGION_ORDER,
  OPEN_WORLD_REGIONS,
  OPEN_WORLD_ROADS,
  OPEN_WORLD_SIZE,
} from '../engine/data/campaignWorld';
import { DIFFICULTIES } from '../engine/data/weapons';
import {
  CampaignSaveSlot,
  DifficultyId,
  OpenWorldMissionDef,
  OpenWorldRegionId,
} from '../engine/types';

interface CampaignHubProps {
  slots: CampaignSaveSlot[];
  defaultCallsign: string;
  selectedDifficulty: DifficultyId;
  onSelectDifficulty: (diff: DifficultyId) => void;
  onCreateSlot: (slotId: 1 | 2 | 3, callsign: string, difficulty: DifficultyId) => void;
  onDeleteSlot: (slotId: 1 | 2 | 3) => void;
  onLaunchCampaign: (slot: CampaignSaveSlot) => void;
  onBackToMenu: () => void;
}

function worldToPct(val: number): number {
  return Math.max(4, Math.min(96, ((val + OPEN_WORLD_HALF) / OPEN_WORLD_SIZE) * 100));
}

function formatPlaytime(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}

export const CampaignHub: React.FC<CampaignHubProps> = ({
  slots,
  defaultCallsign,
  selectedDifficulty,
  onSelectDifficulty,
  onCreateSlot,
  onDeleteSlot,
  onLaunchCampaign,
  onBackToMenu,
}) => {
  const firstExisting = slots.find((s) => s.exists);
  const [selectedSlotId, setSelectedSlotId] = useState<1 | 2 | 3>(
    firstExisting?.slotId ?? 1,
  );
  const [newCallsign, setNewCallsign] = useState(
    defaultCallsign && defaultCallsign !== 'STRIKER-01' ? defaultCallsign : 'VEGA',
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<1 | 2 | 3 | null>(null);
  const [selectedMissionId, setSelectedMissionId] = useState<string>(
    CAMPAIGN_MISSIONS[0].id,
  );

  const activeSlot = slots.find((s) => s.slotId === selectedSlotId) ?? slots[0];
  const completedIds = activeSlot.exists ? activeSlot.completedMissionIds : [];
  const liberatedRegions: readonly OpenWorldRegionId[] = activeSlot.exists
    ? activeSlot.liberatedRegions
    : ['harbor_docks'];

  const selectedMission: OpenWorldMissionDef = useMemo(
    () =>
      CAMPAIGN_MISSIONS.find((m) => m.id === selectedMissionId) ??
      CAMPAIGN_MISSIONS[0],
    [selectedMissionId],
  );

  const totalEstHours = useMemo(() => {
    const mins = CAMPAIGN_MISSIONS.reduce((sum, m) => sum + m.estimatedMinutes, 0);
    return (mins / 60).toFixed(1);
  }, []);

  const storyCompleted = CAMPAIGN_MISSIONS.filter(
    (m) => m.kind === 'story' && completedIds.includes(m.id),
  ).length;

  const handlePrimaryDeploy = () => {
    if (activeSlot.exists) {
      onLaunchCampaign(activeSlot);
    } else {
      onCreateSlot(activeSlot.slotId, newCallsign.trim() || 'VEGA', selectedDifficulty);
    }
  };

  return (
    <div className="rivals-backdrop fixed inset-0 z-20 text-[#F8FAFC] flex flex-col overflow-hidden">
      {/* Standalone Crime City Story Top Bar */}
      <header className="flex items-center justify-between gap-6 px-8 py-3.5 border-b-2 border-[#232D42] bg-[#111622] shrink-0">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onBackToMenu}
            className="rivals-btn px-3.5 py-2 rounded-lg bg-[#171E2E] hover:bg-[#222C42] border-2 border-[#263147] border-b-[3px] text-xs font-display font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            NORMAL MODE
          </button>
          <div>
            <div className="font-mono-tabular text-[11px] font-bold text-[#00D2FF] tracking-wider">
              OPEN-WORLD CRIME STORY · ~{totalEstHours} HRS · 3 ACTS + FREE MODE
            </div>
            <h1 className="font-display text-xl font-extrabold tracking-wide text-white leading-tight">
              SYNDICATE ZERO: NEW VERIDIA
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={handlePrimaryDeploy}
          className="rivals-btn px-6 py-2.5 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] border-2 border-[#B45309] border-b-[3px] text-[#0A0D12] font-display font-extrabold text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <Play className="w-4 h-4 fill-current" />
          {activeSlot.exists ? 'ENTER NEW VERIDIA' : 'START NEW LIFE'}
        </button>
      </header>

      <main className="flex-1 overflow-y-auto custom-scrollbar px-8 py-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Save Slots + Cast & Crime City Premise */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <div className="rivals-panel p-5 rounded-xl flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="font-display text-xs font-bold text-slate-400 tracking-wider flex items-center gap-1.5">
                  <FolderOpen className="w-4 h-4 text-[#F59E0B]" />
                  CRIMINAL PROFILES (LOCAL SAVE SLOTS)
                </span>
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  AUTO-SAVES IN CITY
                </span>
              </div>

              <div className="flex flex-col gap-2.5">
                {slots.map((slot) => {
                  const selected = slot.slotId === selectedSlotId;
                  const doneCount = slot.completedMissionIds.length;
                  return (
                    <div
                      key={slot.slotId}
                      className={`p-3.5 rounded-xl border-2 transition-colors ${
                        selected
                          ? 'bg-[#1D263B] border-[#F59E0B]'
                          : 'bg-[#101520] border-[#232D42] hover:border-[#3A4A66]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSlotId(slot.slotId);
                            setConfirmDeleteId(null);
                          }}
                          className="flex-1 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono-tabular text-xs font-bold text-[#F59E0B]">
                              SLOT 0{slot.slotId}
                            </span>
                            <span className="font-display font-bold text-sm text-white">
                              {slot.exists ? slot.callsign : 'EMPTY PROFILE'}
                            </span>
                          </div>
                          {slot.exists ? (
                            <div className="text-xs text-slate-400 font-mono-tabular mt-1">
                              ${slot.credits.toLocaleString()} · {slot.streetRep} REP · {doneCount}/{CAMPAIGN_MISSIONS.length} Jobs · {formatPlaytime(slot.playtimeSeconds)} · {DIFFICULTIES[slot.difficulty].label}
                            </div>
                          ) : (
                            <div className="text-xs text-slate-500 mt-1">
                              Click to create a new New Veridia street criminal save
                            </div>
                          )}
                        </button>

                        {slot.exists && (
                          confirmDeleteId === slot.slotId ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteSlot(slot.slotId);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2.5 py-1 rounded bg-[#FF3B5C] text-white text-[11px] font-display font-bold cursor-pointer"
                              >
                                CONFIRM
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded bg-[#232D42] text-slate-300 text-[11px] font-bold cursor-pointer"
                              >
                                CANCEL
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(slot.slotId)}
                              className="p-2 rounded-lg text-slate-500 hover:text-[#FF3B5C] hover:bg-[#171E2E] cursor-pointer"
                              aria-label={`Delete Save Slot ${slot.slotId}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {!activeSlot.exists && (
                <div className="mt-2 p-3.5 rounded-xl bg-[#0F131D] border border-[#263147] flex flex-col gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-slate-400">
                      STREET NAME / CALLSIGN
                    </label>
                    <input
                      type="text"
                      maxLength={14}
                      value={newCallsign}
                      onChange={(e) => setNewCallsign(e.target.value.toUpperCase())}
                      className="px-3 py-2 rounded-lg bg-[#141A29] border border-[#2E3C56] font-mono-tabular text-sm font-bold text-white focus:outline-none focus:border-[#00D2FF]"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-bold text-slate-400">
                      CITY DIFFICULTY
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {(['operative', 'veteran', 'nightmare'] as DifficultyId[]).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => onSelectDifficulty(d)}
                          className={`py-1.5 rounded-lg text-xs font-display font-bold border cursor-pointer ${
                            selectedDifficulty === d
                              ? 'bg-[#232D42] border-[#F59E0B] text-white'
                              : 'bg-[#141A29] border-[#263147] text-slate-400'
                          }`}
                        >
                          {DIFFICULTIES[d].label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onCreateSlot(
                        activeSlot.slotId,
                        newCallsign.trim() || 'VEGA',
                        selectedDifficulty,
                      )
                    }
                    className="rivals-btn w-full py-2.5 rounded-xl bg-[#00D2FF] hover:bg-[#38BDF8] border-2 border-[#0284C7] border-b-[3px] text-[#081018] font-display font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    CREATE PROFILE & ENTER CITY
                  </button>
                </div>
              )}
            </div>

            {/* Cast & Narrative Premise */}
            <div className="rivals-panel p-5 rounded-xl flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <Radio className="w-4 h-4 text-[#00D2FF]" />
                <span className="font-display text-xs font-bold text-slate-300 tracking-wider">
                  NEW VERIDIA SYNDICATE BRIEFING
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Syndicate kingpin Marcus “Midas” Bell froze your crew’s accounts and handed the Docks to the Redline Cartel. Roam a living 6-district city with traffic, Transit Buses, gas stations, enterable gun shops, diners, villas, and NVPD police patrols — make branching story choices, rob safes, buy heavy weapons, and rise to rule New Veridia.
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1">
                {(['nadia', 'sal', 'tariq', 'midas'] as const).map((cid) => {
                  const c = STORY_CHARACTERS[cid];
                  return (
                    <div
                      key={cid}
                      className="p-2.5 rounded-lg bg-[#0F131D] border border-[#232D42]"
                    >
                      <div
                        className="font-display text-xs font-bold"
                        style={{ color: c.accentColor }}
                      >
                        {c.callsign}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">{c.role}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: City Map Preview & Job Dossier */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            <div className="rivals-panel p-5 rounded-xl flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-[#F59E0B]" />
                  <h2 className="font-display text-base font-extrabold text-white">
                    NEW VERIDIA CITY (6 DISTRICTS · SHOPS, HOUSES & TRAFFIC)
                  </h2>
                </div>
                <span className="font-mono-tabular text-xs font-bold text-[#00D2FF]">
                  {storyCompleted}/{STORY_MISSION_COUNT} STORY JOBS · {activeSlot.exists ? activeSlot.collectedIntelIds.length : 0}/{OPEN_WORLD_INTEL.length} STASHES
                </span>
              </div>

              {/* Tactical City Map Preview */}
              <div className="relative w-full h-76 rounded-xl bg-[#0D131F] border-2 border-[#263147] overflow-hidden">
                <div className="absolute inset-y-0 left-0 w-[19%] bg-[#0E2942]/75 border-r border-[#00D2FF]/25" />
                <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
                  {OPEN_WORLD_ROADS.map((r) => (
                    <line
                      key={r.id}
                      x1={worldToPct(r.x1)}
                      y1={worldToPct(r.z1)}
                      x2={worldToPct(r.x2)}
                      y2={worldToPct(r.z2)}
                      stroke="#475569"
                      strokeWidth="1.4"
                    />
                  ))}
                </svg>

                {OPEN_WORLD_REGION_ORDER.map((rid) => {
                  const reg = OPEN_WORLD_REGIONS[rid];
                  const controlled = liberatedRegions.includes(rid);
                  return (
                    <div
                      key={rid}
                      className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none"
                      style={{ left: `${reg.mapX}%`, top: `${reg.mapY}%` }}
                    >
                      <div
                        className="w-12 h-12 rounded-full border opacity-35"
                        style={{
                          borderColor: controlled ? '#00D2FF' : reg.accentHex,
                          backgroundColor: controlled ? '#00D2FF22' : `${reg.accentHex}15`,
                        }}
                      />
                      <span className="mt-0.5 px-1.5 py-0.5 rounded bg-[#0A0D12]/90 font-display text-[10px] font-bold text-slate-200 whitespace-nowrap">
                        {reg.name}
                      </span>
                    </div>
                  );
                })}

                {CITY_INTERIORS.map((inter) => (
                  <div
                    key={inter.id}
                    title={inter.name}
                    style={{
                      left: `${worldToPct(inter.door.hingeX)}%`,
                      top: `${worldToPct(inter.door.hingeZ)}%`,
                      borderColor: inter.accentHex,
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-sm bg-[#111622] border flex items-center justify-center pointer-events-none"
                  >
                    <Store className="w-2.5 h-2.5" style={{ color: inter.accentHex }} />
                  </div>
                ))}

                {CAMPAIGN_MISSIONS.map((m) => {
                  const done = completedIds.includes(m.id);
                  const unlocked = isMissionUnlocked(m, completedIds);
                  const isSel = selectedMission.id === m.id;
                  const mx = worldToPct(m.startBeaconPos.x);
                  const my = worldToPct(m.startBeaconPos.z);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedMissionId(m.id)}
                      title={m.title}
                      style={{ left: `${mx}%`, top: `${my}%` }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full border-2 flex items-center justify-center cursor-pointer transition-transform ${
                        isSel ? 'scale-125 z-10' : 'hover:scale-110'
                      } ${
                        done
                          ? 'bg-emerald-500 border-white text-[#0A0D12]'
                          : unlocked
                            ? m.kind === 'story'
                              ? 'bg-[#F59E0B] border-white text-[#0A0D12]'
                              : 'bg-[#00D2FF] border-white text-[#0A0D12]'
                            : 'bg-[#171E2E] border-[#334155] text-slate-500'
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : unlocked ? (
                        <span className="font-mono-tabular text-[10px] font-extrabold">
                          {m.order}
                        </span>
                      ) : (
                        <Lock className="w-3 h-3" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Operation Selector Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 max-h-36 overflow-y-auto custom-scrollbar pr-1">
                {CAMPAIGN_MISSIONS.map((m) => {
                  const done = completedIds.includes(m.id);
                  const unlocked = isMissionUnlocked(m, completedIds);
                  const active = m.id === selectedMission.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedMissionId(m.id)}
                      className={`p-2 rounded-lg border text-left cursor-pointer ${
                        active
                          ? 'bg-[#232D42] border-[#F59E0B]'
                          : 'bg-[#101520] border-[#232D42] hover:border-[#3A4A66]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono-tabular font-bold">
                        <span className={done ? 'text-emerald-400' : unlocked ? 'text-[#F59E0B]' : 'text-slate-500'}>
                          ACT {m.act} · #{m.order}
                        </span>
                        <span className="text-slate-400">{m.estimatedMinutes}m</span>
                      </div>
                      <div className="font-display text-xs font-bold text-white truncate mt-0.5">
                        {m.codename}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Job Dossier + Launch CTA */}
            <div className="rivals-panel p-5 rounded-xl flex flex-col gap-3">
              <div className="flex items-start justify-between gap-4 border-b border-[#232D42] pb-3">
                <div>
                  <div className="font-mono-tabular text-xs font-bold text-[#F59E0B]">
                    ACT {selectedMission.act} · {selectedMission.kind.replace('_', ' ').toUpperCase()} · {OPEN_WORLD_REGIONS[selectedMission.regionId].name}
                  </div>
                  <h3 className="font-display text-xl font-extrabold text-white mt-0.5">
                    {selectedMission.title}
                  </h3>
                </div>
                <div className="text-right font-mono-tabular text-xs">
                  <div className="text-emerald-400 font-bold">+${selectedMission.rewardCredits} CASH</div>
                  <div className="text-slate-400">{selectedMission.stages.length} Stages · ~{selectedMission.estimatedMinutes}m</div>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">{selectedMission.summary}</p>
              <div className="p-2.5 rounded-lg bg-[#0F131D] border border-[#232D42] flex items-start gap-2 text-xs text-slate-300">
                <Shield className="w-4 h-4 text-[#00D2FF] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white">Street Impact:</strong> {selectedMission.purposeNote}
                </span>
              </div>

              <button
                type="button"
                onClick={handlePrimaryDeploy}
                className="rivals-btn w-full py-3.5 rounded-xl bg-[#FF3B5C] hover:bg-[#FF5270] border-2 border-[#BE123C] border-b-[4px] text-white font-display font-extrabold text-base flex items-center justify-center gap-2.5 cursor-pointer mt-1"
              >
                <Play className="w-5 h-5 fill-current" />
                {activeSlot.exists
                  ? `ENTER NEW VERIDIA (${activeSlot.callsign})`
                  : `START PROFILE 0${activeSlot.slotId} & ENTER CITY`}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
