export type SpreadStats = {
  receivedOriginal: number;
  sharedOriginal: number;
  correctionsSent: number;
  correctedReceived: number;
  potentialSpreadLimited: number;
  verificationActive: boolean;
  spreadExpanded: boolean;
  correctionSent: boolean;
};
