import type { SpreadStats } from "@/gameTypes";

export const simulatedPopulation = 1000;
export const maxSimulationDays = 6;

export type LabAction = "share" | "stop" | "factCheck" | "correction" | "wait";

export type LabResult = {
  stats: SpreadStats;
  notice: string;
};

const sharedSpreadRate = 2.2;
const factCheckedSpreadRate = 0.6;
const stoppedSharerRetention = 0.4;
const newReachBecomingSharers = 0.3;
const factCheckGrowthRate = 0.35;
const correctionGrowthRate = 0.5;
const initialFactCheckReach = 12;
const initialCorrectionReach = 4;

export function createSpreadStats(initialShare: boolean): SpreadStats {
  return {
    day: 0,
    reached: initialShare ? 8 : 1,
    sharing: initialShare ? 2 : 0,
    shareActive: initialShare,
    factChecked: false,
    factCheckReach: 0,
    correctionPublished: false,
    correctionReached: 0,
  };
}

export function isSimulationFinished(stats: SpreadStats): boolean {
  return stats.day >= maxSimulationDays;
}

function advanceOneDay(stats: SpreadStats): SpreadStats {
  const unreached = simulatedPopulation - stats.reached;
  const spreadRate = stats.factChecked ? factCheckedSpreadRate : sharedSpreadRate;
  const newReach = stats.shareActive ? Math.min(unreached, Math.round(stats.sharing * spreadRate)) : 0;
  const continuingSharers = stats.shareActive ? stats.sharing : Math.round(stats.sharing * stoppedSharerRetention);
  const newSharers = Math.round(newReach * newReachBecomingSharers);
  const reached = stats.reached + newReach;
  const sharing = Math.min(reached, continuingSharers + newSharers);
  const factCheckReach = stats.factChecked
    ? Math.min(reached, stats.factCheckReach + Math.round((reached - stats.factCheckReach) * factCheckGrowthRate))
    : 0;
  const correctionReached = stats.correctionPublished
    ? Math.min(factCheckReach, stats.correctionReached + Math.round((factCheckReach - stats.correctionReached) * correctionGrowthRate))
    : 0;

  return { ...stats, day: stats.day + 1, reached, sharing, factCheckReach, correctionReached };
}

function passDay(stats: SpreadStats, notice: string): LabResult {
  return { stats: advanceOneDay(stats), notice };
}

export function applyLabAction(stats: SpreadStats, action: LabAction): LabResult {
  if (isSimulationFinished(stats)) {
    return { stats, notice: "The simulation is complete. Continue to see your full impact." };
  }

  switch (action) {
    case "share":
      if (stats.shareActive) return { stats, notice: "The claim is already being shared." };
      return passDay(
        { ...stats, shareActive: true, sharing: Math.max(stats.sharing, 2) },
        "You shared the claim. People who see it are passing it on.",
      );
    case "stop":
      if (!stats.shareActive) return { stats, notice: "Sharing has already stopped." };
      return passDay(
        { ...stats, shareActive: false },
        "You stopped sharing. People who already shared it will gradually stop too.",
      );
    case "factCheck":
      if (stats.factChecked) return { stats, notice: "This claim has already been fact-checked." };
      return passDay(
        {
          ...stats,
          factChecked: true,
          factCheckReach: Math.min(stats.reached, Math.max(stats.factCheckReach, initialFactCheckReach)),
        },
        "The fact-check is published. New shares slow down, and the fact-check reaches people who saw the claim.",
      );
    case "correction":
      if (!stats.factChecked) return { stats, notice: "Fact-check the claim before publishing a correction." };
      if (stats.correctionPublished) return { stats, notice: "The correction is already being published." };
      return passDay(
        {
          ...stats,
          correctionPublished: true,
          correctionReached: Math.min(stats.factCheckReach, Math.max(stats.correctionReached, initialCorrectionReach)),
        },
        "The correction is published. It reaches only people who saw the fact-check, so it spreads more slowly.",
      );
    case "wait":
      return passDay(stats, "A day passes in the network.");
  }
}
