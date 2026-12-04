export type SimulationResult = {
  checkedAfterSeconds: number;
  reachedBeforeCorrection: number;
  correctionReached: number;
  peakNegativeReactions: number;
  finalNegativeReactions: number;
};

export const simulationWindowSeconds = 20;
export const checkAvailableAfterSeconds = 15;
export const misinformationSpreadSeconds = 2.5;
export const networkNodeCount = 14;
export const offlineNodeIndexes: readonly number[] = [3, 7, 11];

const correctionReachRatio = 0.58;
export const correctionReachCount = Math.round(networkNodeCount * correctionReachRatio);

const maxEstimatedReach = 4820;
const reachGrowthSeconds = 1.2;

export function estimatedReach(elapsedSeconds: number): number {
  const progress = 1 - Math.exp(-Math.max(0, elapsedSeconds) / reachGrowthSeconds);
  return Math.round(maxEstimatedReach * progress);
}

export function correctedReachFor(reach: number): number {
  return Math.round((reach * correctionReachCount) / networkNodeCount);
}

export const negativeReactions = [
  {
    name: "Sofia M.",
    initials: "SM",
    text: "Why would you share this without checking first? My whole group is now planning around free travel that does not exist.",
    weight: 3,
  },
  {
    name: "Daniel K.",
    initials: "DK",
    text: "I already repeated this to my family. Now I look careless. Please check the source next time.",
    weight: 3,
  },
  {
    name: "Amara O.",
    initials: "AO",
    text: "This is exactly why people stop trusting news. Please take it down or correct it.",
    weight: 2,
  },
  {
    name: "Leo P.",
    initials: "LP",
    text: "Nobody confirmed this. It has no official source, and people are reacting as if it is real.",
    weight: 2,
  },
  {
    name: "Chloe R.",
    initials: "CR",
    text: "Honestly disappointing. A post like this spreads fast, and nobody can easily undo it.",
    weight: 2,
  },
] as const;

export const peakNegativeReactions = negativeReactions.reduce((sum, reaction) => sum + reaction.weight, 0);
export const finalNegativeReactions = 4;

export const missedCorrectionReactions = [
  {
    name: "Priya S.",
    initials: "PS",
    text: "I already shared this with my friends.",
  },
  {
    name: "Tom H.",
    initials: "TH",
    text: "Wait, I didn't see your correction.",
  },
  {
    name: "Nadia L.",
    initials: "NL",
    text: "I wish I had known this earlier.",
  },
  {
    name: "Ben W.",
    initials: "BW",
    text: "I already acted on the original information.",
  },
] as const;

export const supportiveReaction = {
  name: "Marco T.",
  initials: "MT",
  text: "Thank you for correcting this and taking responsibility. Admitting a mistake helps protect everyone else.",
};

export const factCheckSteps = [
  { task: "Looking for an official Northbridge Metro announcement", result: "None found" },
  { task: "Checking the transport operator's notices", result: "No notice on free travel" },
  { task: "Reviewing the post's source", result: "No source provided" },
] as const;

export const correctionText = "Northbridge Metro has not announced free travel for December. The claim has no official source, and no transport notice confirms it. Always check the original announcement before sharing.";
