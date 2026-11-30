import React from 'react';
import {
  CheckCircle2,
  Coins,
  Compass,
  Lock,
  MapPin,
  Navigation,
  Play,
  Store,
  TrainFront,
  X,
} from 'lucide-react';
import {
  CAMPAIGN_MISSIONS,
  isMissionUnlocked,
} from '../engine/data/campaignStory';
import {
  CITY_INTERIORS,
  OPEN_WORLD_HALF,
  OPEN_WORLD_REGION_ORDER,
  OPEN_WORLD_REGIONS,
  OPEN_WORLD_ROADS,
  OPEN_WORLD_SIZE,
} from '../engine/data/campaignWorld';
import { CampaignSaveSlot, OpenWorldRegionId } from '../engine/types';

interface OpenWorldMapModalProps {
  slot: CampaignSaveSlot | null;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  activeMissionId: string | null;
  onFastTravel: (regionId: OpenWorldRegionId) => void;
  onTrackMission: (missionId: string) => void;
  onLaunchMission: (missionId: string) => void;
  onSetWaypoint: (x: number, z: number, label: string) => void;
  onClose: () => void;
}

function worldToPct(val: number): number {
  return Math.max(3, Math.min(97, ((val + OPEN_WORLD_HALF) / OPEN_WORLD_SIZE) * 100));
}

export const OpenWorldMapModal: React.FC<OpenWorldMapModalProps> = ({
  slot,
  playerX,
  playerZ,
  playerYaw,
  activeMissionId,
  onFastTravel,
  onTrackMission,
  onLaunchMission,
  onSetWaypoint,
  onClose,
}) => {
  const completedIds = slot?.completedMissionIds ?? [];
  const liberated = slot?.liberatedRegions ?? ['harbor_docks'];
  const fastTravelUnlocked = slot?.unlockedFastTravelRegions ?? ['harbor_docks'];

  const px = worldToPct(playerX);
  const py = worldToPct(playerZ);
  const rotDeg = (-playerYaw * 180) / Math.PI;

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const rz = (e.clientY - rect.top) / rect.height;
    const wx = rx * OPEN_WORLD_SIZE - OPEN_WORLD_HALF;
    const wz = rz * OPEN_WORLD_SIZE - OPEN_WORLD_HALF;
    onSetWaypoint(wx, wz, 'Custom GPS Pin');
  };

  return (
    <div className="fixed inset-0 z-40 bg-[#0A0D14]/94 flex items-center justify-center p-4">
      <div className="rivals-panel w-full max-w-6xl max-h-[92vh] rounded-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b-2 border-[#232D42] bg-[#111622]">
          <div className="flex items-center gap-3">
            <Compass className="w-5 h-5 text-[#F59E0B]" />
            <div>
              <h2 className="font-display text-lg font-extrabold text-white">
                NEW VERIDIA CITY MAP · SYNDICATE ZERO
              </h2>
              <div className="text-xs text-slate-400">
                Click any street, shop, house, or job pin to set GPS · Free Mode stays open between contracts
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {slot && (
              <div className="hidden sm:flex items-center gap-3 px-3 py-1.5 rounded-lg bg-[#161D2E] border border-[#263147] font-mono-tabular text-xs font-bold">
                <span className="flex items-center gap-1 text-emerald-400">
                  <Coins className="w-3.5 h-3.5" />
                  ${slot.credits.toLocaleString()}
                </span>
                <span className="text-slate-600">|</span>
                <span className="text-[#F59E0B]">{slot.streetRep} REP</span>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rivals-btn px-3.5 py-1.5 rounded-lg bg-[#1A2131] hover:bg-[#232D42] border border-[#2B3750] text-xs font-display font-bold text-white flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
              CLOSE (M)
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Interactive City Map */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div
              onClick={handleMapClick}
              className="relative w-full aspect-square max-h-[500px] rounded-xl bg-[#0D131F] border-2 border-[#263147] overflow-hidden cursor-crosshair"
            >
              {/* Harbor Ocean Strip */}
              <div className="absolute inset-y-0 left-0 w-[19%] bg-[#0E2942]/80 border-r border-[#00D2FF]/30" />

              {/* City Road Grid */}
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
              >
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

              {/* 6 City Districts */}
              {OPEN_WORLD_REGION_ORDER.map((rid) => {
                const reg = OPEN_WORLD_REGIONS[rid];
                const isControlled = liberated.includes(rid) || reg.startsFriendly;
                return (
                  <div
                    key={rid}
                    className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none"
                    style={{ left: `${reg.mapX}%`, top: `${reg.mapY}%` }}
                  >
                    <div
                      className="w-14 h-14 rounded-full border opacity-35"
                      style={{
                        borderColor: isControlled ? '#00D2FF' : reg.accentHex,
                        backgroundColor: isControlled ? '#00D2FF20' : `${reg.accentHex}18`,
                      }}
                    />
                    <span className="mt-0.5 px-1.5 py-0.5 rounded bg-[#0A0D12]/90 font-display text-[10px] font-bold text-slate-200 whitespace-nowrap">
                      {reg.name}
                    </span>
                  </div>
                );
              })}

              {/* 5 Enterable City Shops, Houses & Safehouse */}
              {CITY_INTERIORS.map((inter) => {
                const ix = worldToPct(inter.door.hingeX);
                const iy = worldToPct(inter.door.hingeZ);
                return (
                  <button
                    key={inter.id}
                    type="button"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      onSetWaypoint(inter.door.hingeX, inter.door.hingeZ, inter.name);
                      onClose();
                    }}
                    title={`${inter.name} — Click to set GPS`}
                    style={{ left: `${ix}%`, top: `${iy}%`, borderColor: inter.accentHex }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-md bg-[#111622] border-2 flex items-center justify-center cursor-pointer hover:scale-125 transition-transform z-10"
                  >
                    <Store className="w-3 h-3" style={{ color: inter.accentHex }} />
                  </button>
                );
              })}

              {/* Criminal Story Jobs & Side Hustles */}
              {CAMPAIGN_MISSIONS.map((m) => {
                const done = completedIds.includes(m.id);
                const unlocked = isMissionUnlocked(m, completedIds);
                const isRunning = activeMissionId === m.id;
                const mx = worldToPct(m.startBeaconPos.x);
                const my = worldToPct(m.startBeaconPos.z);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      if (unlocked) onTrackMission(m.id);
                    }}
                    title={`${m.title} (${unlocked ? 'Click to track GPS' : 'Locked'})`}
                    style={{ left: `${mx}%`, top: `${my}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full border-2 flex items-center justify-center cursor-pointer z-10 ${
                      isRunning
                        ? 'bg-[#FF3B5C] border-white text-white scale-125'
                        : done
                          ? 'bg-emerald-500 border-white text-[#0A0D12]'
                          : unlocked
                            ? 'bg-[#F59E0B] border-white text-[#0A0D12]'
                            : 'bg-[#171E2E] border-[#334155] text-slate-500'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : unlocked ? (
                      <span className="font-mono-tabular text-[10px] font-extrabold">{m.order}</span>
                    ) : (
                      <Lock className="w-3 h-3" />
                    )}
                  </button>
                );
              })}

              {/* Player Live Arrow Marker */}
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none z-20"
                style={{
                  left: `${px}%`,
                  top: `${py}%`,
                  transform: `translate(-50%, -50%) rotate(${rotDeg}deg)`,
                }}
              >
                <div className="w-0 h-0 border-l-[6px] border-r-[6px] border-b-[12px] border-l-transparent border-r-transparent border-b-white drop-shadow" />
              </div>
            </div>

            {/* 14 Enterable City Buildings Quick GPS Strip */}
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto custom-scrollbar pr-1">
              {CITY_INTERIORS.map((inter) => (
                <button
                  key={inter.id}
                  type="button"
                  onClick={() => {
                    onSetWaypoint(inter.door.hingeX, inter.door.hingeZ, inter.name);
                    onClose();
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#141A29] hover:bg-[#1E273B] border border-[#263147] text-[11px] font-display font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <MapPin className="w-3 h-3 shrink-0" style={{ color: inter.accentHex }} />
                  {inter.name}
                </button>
              ))}
            </div>
          </div>

          {/* Right: Fast Travel & Criminal Contracts */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="p-4 rounded-xl bg-[#0F131D] border border-[#232D42] flex flex-col gap-2.5">
              <div className="font-display text-xs font-bold text-slate-400 tracking-wider flex items-center gap-1.5">
                <TrainFront className="w-4 h-4 text-[#00D2FF]" />
                CITY TRANSIT & SAFEHOUSE FAST TRAVEL
              </div>
              <div className="grid grid-cols-2 gap-2">
                {OPEN_WORLD_REGION_ORDER.map((rid) => {
                  const reg = OPEN_WORLD_REGIONS[rid];
                  const canTravel = fastTravelUnlocked.includes(rid);
                  return (
                    <button
                      key={rid}
                      type="button"
                      disabled={!canTravel}
                      onClick={() => {
                        onFastTravel(rid);
                        onClose();
                      }}
                      className={`p-2.5 rounded-lg border text-left ${
                        canTravel
                          ? 'bg-[#171E2E] hover:bg-[#232D42] border-[#00D2FF]/50 text-white cursor-pointer'
                          : 'bg-[#0C1019] border-[#1F293D] text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <div className="font-display text-xs font-bold truncate">{reg.name}</div>
                      <div className="text-[10px] font-mono-tabular text-slate-400 mt-0.5">
                        {canTravel ? 'FAST TRAVEL READY' : 'UNLOCK VIA STORY'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#0F131D] border border-[#232D42] flex flex-col gap-2 flex-1 max-h-[320px] overflow-y-auto custom-scrollbar">
              <div className="font-display text-xs font-bold text-slate-400 tracking-wider">
                SYNDICATE JOBS & SIDE HUSTLES ({completedIds.length}/{CAMPAIGN_MISSIONS.length})
              </div>
              {CAMPAIGN_MISSIONS.map((m) => {
                const done = completedIds.includes(m.id);
                const unlocked = isMissionUnlocked(m, completedIds);
                const isRunning = activeMissionId === m.id;
                return (
                  <div
                    key={m.id}
                    className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 ${
                      isRunning
                        ? 'bg-[#2B121D] border-[#FF3B5C]'
                        : 'bg-[#141A29] border-[#232D42]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-mono-tabular text-[10px] font-bold text-[#F59E0B]">
                        ACT {m.act} · {m.kind.replace('_', ' ').toUpperCase()} · +${m.rewardCredits}
                      </div>
                      <div className="font-display text-xs font-bold text-white truncate">
                        {m.title}
                      </div>
                    </div>
                    {done ? (
                      <span className="text-[10px] font-mono-tabular font-bold text-emerald-400 shrink-0">
                        DONE
                      </span>
                    ) : !unlocked ? (
                      <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    ) : isRunning ? (
                      <span className="text-[10px] font-mono-tabular font-bold text-[#FF3B5C] shrink-0">
                        ACTIVE
                      </span>
                    ) : (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onTrackMission(m.id);
                            onClose();
                          }}
                          className="p-1.5 rounded bg-[#1E273B] hover:bg-[#2A3652] text-[#00D2FF] cursor-pointer"
                          title="Set GPS Waypoint"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onLaunchMission(m.id);
                            onClose();
                          }}
                          className="px-2 py-1 rounded bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0A0D12] font-display text-[10px] font-extrabold flex items-center gap-1 cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          GO
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
