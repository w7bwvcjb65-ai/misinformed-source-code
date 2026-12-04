import type { ReactNode } from "react";
import { ArrowRight, Ban, Clock, Megaphone, Search, Share2, TrendingUp } from "lucide-react";
import { PropagationLab } from "@/components/PropagationLab";
import type { SpreadStats } from "@/gameTypes";
import { isSimulationFinished, maxSimulationDays, simulatedPopulation } from "@/spreadSimulation";
import type { LabAction } from "@/spreadSimulation";

type ImpactLabProps = {
  stats: SpreadStats;
  notice: string;
  onAction: (action: LabAction) => void;
  onFinish: () => void;
};

type LabControlConfig = {
  action: LabAction;
  icon: ReactNode;
  title: string;
  description: string;
  label: string;
  active: boolean;
  disabled: boolean;
};

function getControls(stats: SpreadStats): LabControlConfig[] {
  return [
    {
      action: "share",
      icon: <Share2 size={19} />,
      title: "Share the claim",
      description: "Pass it on to your network. Every person who shares it reaches new people each day.",
      label: stats.shareActive ? "Sharing" : "Share it",
      active: stats.shareActive,
      disabled: stats.shareActive,
    },
    {
      action: "stop",
      icon: <Ban size={19} />,
      title: "Stop sharing",
      description: "No new shares start from you, and current sharers gradually stop.",
      label: stats.shareActive ? "Stop sharing" : "Not sharing",
      active: false,
      disabled: !stats.shareActive,
    },
    {
      action: "factCheck",
      icon: <Search size={19} />,
      title: "Fact-check the claim",
      description: "Show what is verified. New shares slow down and the check reaches people who saw the claim.",
      label: stats.factChecked ? "Fact-checked" : "Fact-check it",
      active: stats.factChecked,
      disabled: stats.factChecked,
    },
    {
      action: "correction",
      icon: <Megaphone size={19} />,
      title: "Publish a correction",
      description: "Share the correction with people who saw the fact-check. It spreads more slowly than the claim.",
      label: stats.correctionPublished ? "Published" : "Publish it",
      active: stats.correctionPublished,
      disabled: stats.correctionPublished || !stats.factChecked,
    },
  ];
}

export function ImpactLab({ stats, notice, onAction, onFinish }: ImpactLabProps) {
  const finished = isSimulationFinished(stats);
  const controls = getControls(stats);

  return (
    <section className="impact-lab-screen screen-enter" aria-labelledby="impact-lab-title">
      <div className="impact-lab-heading">
        <div className="section-kicker">CONTROL THE RIPPLE <span>03</span></div>
        <h1 id="impact-lab-title">What happens<br /><em>next?</em></h1>
        <p>Choose what to do next. Each decision moves the simulated network forward by one day.</p>
        <p className="lab-notice" aria-live="polite"><TrendingUp size={16} /><span>{notice}</span></p>
      </div>

      <div className="impact-lab-main">
        <PropagationLab stats={stats} />
        <div className="lab-stat-grid">
          <div className="lab-stat lab-stat--red"><span>Received the claim</span><strong>{stats.reached}</strong><small>simulated</small></div>
          <div className="lab-stat lab-stat--red"><span>Shared it onward</span><strong>{stats.sharing}</strong><small>simulated</small></div>
          <div className="lab-stat lab-stat--blue"><span>Saw the fact-check</span><strong>{stats.factCheckReach}</strong><small>simulated</small></div>
          <div className="lab-stat lab-stat--green"><span>Received the correction</span><strong>{stats.correctionReached}</strong><small>simulated</small></div>
        </div>
      </div>

      <div className="lab-controls">
        <div className="lab-controls-heading">
          <span>YOUR CONTROLS · DAY {stats.day} OF {maxSimulationDays}</span>
          <small>{finished ? "The simulation is complete." : "Each action moves the network forward."}</small>
        </div>
        <div className="lab-control-grid">
          {controls.map((control) => (
            <article key={control.action} className={control.active ? "lab-control is-active" : "lab-control"}>
              <div className="lab-control-icon">{control.icon}</div>
              <div className="lab-control-copy">
                <h2>{control.title}</h2>
                <p>{control.description}</p>
              </div>
              <button className="lab-control-button" onClick={() => onAction(control.action)} disabled={finished || control.disabled}>
                {control.label}
              </button>
            </article>
          ))}
        </div>
        <button className="lab-control-button" onClick={() => onAction("wait")} disabled={finished}>
          <Clock size={14} /> Let a day pass
        </button>
      </div>

      <button className="button button--primary impact-lab-finish" onClick={onFinish} disabled={stats.day === 0}>
        See my full impact <ArrowRight size={17} />
      </button>
      <p className="simulation-note impact-lab-note">SIMULATED OUTCOME · THE NUMBERS REPRESENT THIS EXPERIENCE ONLY · {simulatedPopulation} SIMULATED PEOPLE</p>
    </section>
  );
}
