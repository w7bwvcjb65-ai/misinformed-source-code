import { ArrowUpRight, Check, CircleAlert, ShieldCheck, Users } from "lucide-react";

type NetworkGraphicProps = {
  variant: "false" | "verified";
  shared: boolean;
  compact?: boolean;
};

const falseNodes = [
  { left: "50%", top: "48%", delay: "0s", label: "You" },
  { left: "22%", top: "23%", delay: ".12s", label: "A" },
  { left: "79%", top: "20%", delay: ".26s", label: "B" },
  { left: "16%", top: "75%", delay: ".38s", label: "C" },
  { left: "83%", top: "72%", delay: ".5s", label: "D" },
];

const verifiedNodes = [
  { left: "50%", top: "48%", delay: "0s", label: "You" },
  { left: "23%", top: "29%", delay: ".15s", label: "A" },
  { left: "77%", top: "28%", delay: ".3s", label: "B" },
  { left: "31%", top: "75%", delay: ".45s", label: "C" },
  { left: "70%", top: "75%", delay: ".6s", label: "D" },
];

export function NetworkGraphic({ variant, shared, compact = false }: NetworkGraphicProps) {
  const nodes = variant === "false" ? falseNodes : verifiedNodes;
  const lineClass = shared ? "network-line is-active" : "network-line";
  const pointClass = shared ? "network-point is-active" : "network-point";

  return (
    <div className={`network-graphic ${compact ? "is-compact" : ""} ${variant === "verified" ? "is-verified" : "is-false"} ${shared ? "has-spread" : "has-stop"}`} aria-label={shared ? "Simulated network showing information spreading" : "Simulated network showing information stopped"} role="img">
      <svg className="network-lines" viewBox="0 0 300 180" aria-hidden="true" preserveAspectRatio="none">
        <path className={lineClass} d="M150 90 L66 42 M150 90 L237 36 M150 90 L48 135 M150 90 L249 130" />
      </svg>
      <div className="network-center">
        {variant === "false" ? <CircleAlert size={compact ? 14 : 18} /> : <ShieldCheck size={compact ? 14 : 18} />}
      </div>
      {nodes.slice(1).map((node) => (
        <span key={node.label} className={pointClass} style={{ left: node.left, top: node.top, animationDelay: node.delay }}>
          <span>{node.label}</span>
        </span>
      ))}
      <div className="network-caption">
        {shared ? <ArrowUpRight size={13} /> : <Check size={13} />}
        <span>{shared ? "Simulated reach" : "Spread stopped"}</span>
      </div>
      <div className="network-count"><Users size={12} /> {shared ? "5 simulated nodes" : "1 starting point"}</div>
    </div>
  );
}
