import { Check, CircleAlert, ShieldCheck, Users } from "lucide-react";
import type { SpreadStats } from "@/gameTypes";

type PropagationLabProps = {
  stats: SpreadStats;
  initialShare: boolean;
};

const nodes = [
  { x: "50%", y: "48%", label: "YOU", primary: true },
  { x: "20%", y: "20%", label: "A" },
  { x: "80%", y: "20%", label: "B" },
  { x: "16%", y: "77%", label: "C" },
  { x: "84%", y: "76%", label: "D" },
  { x: "50%", y: "12%", label: "E" },
];

export function PropagationLab({ stats, initialShare }: PropagationLabProps) {
  const hasSpread = stats.sharedOriginal > 0;
  const hasCorrection = stats.correctionSent;

  return (
    <div className="propagation-lab" role="img" aria-label="Interactive simulated information propagation map">
      <div className="lab-map-header"><span><span className="map-live-dot" />LIVE SIMULATION</span><span>ALL NUMBERS SIMULATED</span></div>
      <svg className="lab-map-lines" viewBox="0 0 300 210" aria-hidden="true" preserveAspectRatio="none">
        <path className={hasSpread ? "lab-path is-active" : "lab-path"} d="M150 101 L60 43 M150 101 L240 43 M150 101 L48 162 M150 101 L252 160 M150 101 L150 25" />
        {hasCorrection && <path className="lab-correction-path" d="M150 122 L60 177 M150 122 L240 177" />}
      </svg>
      <div className="lab-origin"><span>{initialShare ? "Shared post" : "Stopped post"}</span></div>
      {nodes.map((node) => <span key={node.label} className={(node.primary ? "lab-node lab-node--origin" : "lab-node") + (hasSpread && !node.primary ? " is-reached" : "") + (hasCorrection && !node.primary ? " has-correction" : "")} style={{ left: node.x, top: node.y }}>{node.primary ? <CircleAlert size={15} /> : node.label}</span>)}
      {hasCorrection && <div className="lab-correction-key"><Check size={13} /> correction path active</div>}
      <div className="lab-map-footer"><span><Users size={13} /> {stats.receivedOriginal} received original</span><span><ShieldCheck size={13} /> {stats.correctedReceived} received correction</span></div>
    </div>
  );
}
