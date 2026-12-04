import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Clock, CircleAlert, MoreHorizontal, Search, Share2, ShieldCheck } from "lucide-react";
import { metroImage, scenarios } from "@/data";
import {
  checkAvailableAfterSeconds,
  correctedReachFor,
  correctionReachCount,
  correctionText,
  estimatedReach,
  factCheckSteps,
  finalNegativeReactions,
  missedCorrectionReactions,
  misinformationSpreadSeconds,
  negativeReactions,
  networkNodeCount,
  offlineNodeIndexes,
  peakNegativeReactions,
  simulationWindowSeconds,
  supportiveReaction,
} from "@/simulationContent";
import type { SimulationResult } from "@/simulationContent";
import "./misinformation-simulation.css";

type Phase = "feed" | "spreading" | "checking" | "reacting" | "correcting" | "supportive" | "summary";
type NodeState = "idle" | "shared" | "corrected" | "offline";

type MisinformationSimulationProps = {
  onComplete: (result: SimulationResult) => void;
};

const correctionDurationMs = 3500;
const factCheckDurationMs = 3600;
const reactionIntervalMs = 1400;
const supportiveDelayMs = 2600;
const networkCenter = { x: 240, y: 180 };
const correctionPhases: Phase[] = ["correcting", "supportive", "summary"];
const factCheckStepDelayS = 0.7;

function nodePosition(index: number) {
  const angle = (index / networkNodeCount) * Math.PI * 2 - Math.PI / 2;
  const isOuterRing = index % 2 === 1;
  const radiusX = isOuterRing ? 200 : 140;
  const radiusY = isOuterRing ? 138 : 96;
  return {
    x: networkCenter.x + Math.cos(angle) * radiusX,
    y: networkCenter.y + Math.sin(angle) * radiusY,
  };
}

const networkNodes = Array.from({ length: networkNodeCount }, (_, index) => nodePosition(index));
const onlineNodeIndexes = Array.from({ length: networkNodeCount }, (_, index) => index).filter(
  (index) => !offlineNodeIndexes.includes(index),
);
const correctionRecipientIndexes = onlineNodeIndexes.slice(0, correctionReachCount);

function formatNumber(value: number): string {
  return value.toLocaleString("en-GB");
}

function formatCountdown(seconds: number): string {
  return `00:${String(Math.ceil(seconds)).padStart(2, "0")}`;
}

export function MisinformationSimulation({ onComplete }: MisinformationSimulationProps) {
  const [phase, setPhase] = useState<Phase>("feed");
  const [elapsed, setElapsed] = useState(0);
  const [checkedAt, setCheckedAt] = useState<number | null>(null);
  const [visibleReactions, setVisibleReactions] = useState(0);
  const [correctionProgress, setCorrectionProgress] = useState(0);
  const startedAt = useRef(0);

  const post = scenarios.false;
  const reactionsComplete = visibleReactions >= negativeReactions.length;
  const remainingSeconds = Math.max(0, simulationWindowSeconds - elapsed);
  const secondsUntilCheck = Math.max(0, Math.ceil(checkAvailableAfterSeconds - elapsed));
  const canCheck = phase === "spreading" && secondsUntilCheck === 0;

  const correctionStarted = correctionPhases.includes(phase);
  const reachedBeforeCorrection = estimatedReach(checkedAt ?? elapsed);
  const reachNow = phase === "feed" ? 1 : reachedBeforeCorrection;
  const correctedReach = correctedReachFor(reachedBeforeCorrection);
  const correctedCount = correctionStarted ? Math.round(correctionProgress * correctionReachCount) : 0;
  const correctionReached = correctionStarted ? Math.round(correctedReach * correctionProgress) : 0;
  const sharedNodes = phase === "feed"
    ? 0
    : Math.min(networkNodeCount, Math.ceil((elapsed / misinformationSpreadSeconds) * networkNodeCount));
  const visibleReactionWeight = negativeReactions
    .slice(0, visibleReactions)
    .reduce((sum, reaction) => sum + reaction.weight, 0);
  const negativeCount = correctionStarted
    ? Math.round(peakNegativeReactions - (peakNegativeReactions - finalNegativeReactions) * correctionProgress)
    : visibleReactionWeight;

  useEffect(() => {
    if (phase !== "spreading") return;
    const interval = window.setInterval(() => {
      const seconds = (performance.now() - startedAt.current) / 1000;
      if (seconds >= simulationWindowSeconds) {
        setElapsed(simulationWindowSeconds);
        setCheckedAt(simulationWindowSeconds);
        setPhase("checking");
        return;
      }
      setElapsed(seconds);
    }, 200);
    return () => window.clearInterval(interval);
  }, [phase]);

  useEffect(() => {
    if (phase !== "checking") return;
    const timeout = window.setTimeout(() => {
      setVisibleReactions(0);
      setPhase("reacting");
    }, factCheckDurationMs);
    return () => window.clearTimeout(timeout);
  }, [phase]);

  useEffect(() => {
    if (phase !== "reacting" || reactionsComplete) return;
    const timeout = window.setTimeout(() => setVisibleReactions((count) => count + 1), reactionIntervalMs);
    return () => window.clearTimeout(timeout);
  }, [phase, reactionsComplete, visibleReactions]);

  useEffect(() => {
    if (phase !== "correcting") return;
    const started = performance.now();
    const interval = window.setInterval(() => {
      const progress = Math.min(1, (performance.now() - started) / correctionDurationMs);
      setCorrectionProgress(progress);
      if (progress >= 1) {
        window.clearInterval(interval);
        setPhase("supportive");
      }
    }, 100);
    return () => window.clearInterval(interval);
  }, [phase]);

  useEffect(() => {
    if (phase !== "supportive") return;
    const timeout = window.setTimeout(() => setPhase("summary"), supportiveDelayMs);
    return () => window.clearTimeout(timeout);
  }, [phase]);

  function startSharing() {
    startedAt.current = performance.now();
    setElapsed(0);
    setPhase("spreading");
  }

  function requestCheck() {
    const seconds = (performance.now() - startedAt.current) / 1000;
    if (phase !== "spreading" || seconds < checkAvailableAfterSeconds) return;
    const checkSeconds = Math.min(seconds, simulationWindowSeconds);
    setElapsed(checkSeconds);
    setCheckedAt(checkSeconds);
    setPhase("checking");
  }

  function startCorrection() {
    setCorrectionProgress(0);
    setPhase("correcting");
  }

  function finishSimulation() {
    if (checkedAt === null) return;
    onComplete({
      checkedAfterSeconds: Math.round(checkedAt),
      reachedBeforeCorrection,
      correctionReached: correctedReach,
      peakNegativeReactions,
      finalNegativeReactions,
    });
  }

  function renderControls() {
    if (phase === "feed") {
      return <p className="sim-controls-note">Share the post to start the network.</p>;
    }
    if (phase === "spreading") {
      return (
        <>
          <div className="sim-timer" role="timer" aria-label="Time left before the information is checked automatically">
            <Clock size={15} aria-hidden="true" />
            <span>{formatCountdown(remainingSeconds)}</span>
            <div className="sim-timer-track" aria-hidden="true">
              <span style={{ width: `${(elapsed / simulationWindowSeconds) * 100}%` }} />
            </div>
          </div>
          <button className="button button--primary" onClick={requestCheck} disabled={!canCheck}>
            <Search size={16} /> CHECK INFORMATION
          </button>
          {!canCheck && <p className="sim-controls-note">Available in {secondsUntilCheck} seconds</p>}
        </>
      );
    }
    if (phase === "checking") {
      return <p className="sim-controls-note" aria-live="polite">Checking the post against available sources...</p>;
    }
    if (phase === "reacting") {
      return (
        <>
          <button className="button button--primary" onClick={startCorrection} disabled={!reactionsComplete}>
            <ShieldCheck size={16} /> CORRECT INFORMATION
          </button>
          {!reactionsComplete && <p className="sim-controls-note">Reactions are still arriving.</p>}
        </>
      );
    }
    if (phase === "correcting" || phase === "supportive") {
      return <p className="sim-controls-note" aria-live="polite">The correction is reaching people slowly. Some have not seen it yet.</p>;
    }
    return (
      <button className="button button--primary" onClick={finishSimulation}>
        See my results <ArrowRight size={17} />
      </button>
    );
  }

  function renderPanel() {
    if (phase === "feed") {
      return <p className="sim-panel-empty">Your post is ready. Nothing has been shared yet.</p>;
    }
    if (phase === "spreading") {
      return (
        <div>
          <p className="sim-panel-label">SPREAD IN PROGRESS</p>
          <p className="sim-panel-text">The post is moving through the network. Each share reaches new people.</p>
        </div>
      );
    }
    if (phase === "checking") {
      return (
        <div>
          <p className="sim-panel-label">FACT-CHECK</p>
          <ul className="sim-steps">
            {factCheckSteps.map((step, index) => (
              <li key={step.task} style={{ animationDelay: `${index * factCheckStepDelayS}s` }}>
                <Search size={15} aria-hidden="true" />
                <span>{step.task}</span>
                <strong>{step.result}</strong>
              </li>
            ))}
          </ul>
          <div className="sim-verdict" style={{ animationDelay: `${factCheckSteps.length * factCheckStepDelayS}s` }}>
            <CircleAlert size={18} aria-hidden="true" /> Verdict: FALSE
          </div>
        </div>
      );
    }
    if (phase === "reacting") {
      return (
        <div aria-live="polite">
          <p className="sim-panel-label">REACTIONS</p>
          {visibleReactions === 0 && <p className="sim-panel-text">Reactions are arriving...</p>}
          {negativeReactions.slice(0, visibleReactions).map((reaction) => (
            <Comment key={reaction.name} initials={reaction.initials} name={reaction.name} text={reaction.text} />
          ))}
        </div>
      );
    }

    return (
      <div aria-live="polite">
        <div className="sim-correction">
          <p className="sim-panel-label is-blue"><ShieldCheck size={15} aria-hidden="true" /> CORRECT INFORMATION</p>
          <p className="sim-panel-text">{correctionText}</p>
        </div>
        {(phase === "supportive" || phase === "summary") && (
          <Comment initials={supportiveReaction.initials} name={supportiveReaction.name} text={supportiveReaction.text} supportive />
        )}
        {phase === "summary" && (
          <>
            <p className="sim-panel-label">STILL UNAWARE</p>
            {missedCorrectionReactions.map((reaction) => (
              <Comment key={reaction.name} initials={reaction.initials} name={reaction.name} text={reaction.text} />
            ))}
            <p className="sim-summary">
              The correction reached {formatNumber(correctionReached)} of {formatNumber(reachedBeforeCorrection)} people who saw the original post.
              The rest were offline or never received it. These are simulated estimates.
            </p>
          </>
        )}
      </div>
    );
  }

  function nodeState(index: number): NodeState {
    if (correctionStarted && offlineNodeIndexes.includes(index)) return "offline";
    const recipientRank = correctionRecipientIndexes.indexOf(index);
    if (correctionStarted && recipientRank !== -1 && recipientRank < correctedCount) return "corrected";
    if (index < sharedNodes) return "shared";
    return "idle";
  }

  function nodeClass(index: number): string {
    const state = nodeState(index);
    return state === "idle" ? "sim-node" : `sim-node is-${state}`;
  }

  function linkClass(index: number): string {
    const state = nodeState(index);
    return state === "idle" ? "sim-link" : `sim-link is-${state}`;
  }

  return (
    <section className="sim-screen screen-enter" aria-labelledby="simulation-title">
      <header className="sim-heading">
        <div className="section-kicker">THE RIPPLE IN MOTION <span>03</span></div>
        <h1 id="simulation-title">Watch the ripple<br /><em>you start.</em></h1>
        <p>Share the post, then watch how far it travels. You can check the information after 15 seconds.</p>
      </header>

      <div className="sim-stage" data-phase={phase}>
        <div className="sim-phone-column">
          <div className="phone">
            <div className="phone-notch" />
            <div className="phone-header"><span className="phone-brand">the feed</span><span className="phone-live"><span />LIVE</span></div>
            <div className="phone-body">
              <div className="post-meta">
                <span className="avatar">{post.accountInitials}</span>
                <div><strong>{post.account}</strong><span>Today · For you</span></div>
                <span className="post-menu" aria-hidden="true"><MoreHorizontal size={18} /></span>
              </div>
              <div className="post-photo"><img src={metroImage} alt="Passengers in a modern urban metro station" /><span>Northbridge / Local</span></div>
              <h2>{post.headline}</h2>
              <p className="post-description">{post.description}</p>
              <div className="post-engagement">{post.engagement}</div>
              <div className="post-cta">{post.callToAction}</div>
              <div className="post-actions">
                {phase === "feed" ? (
                  <button className="share-button" onClick={startSharing}><Share2 size={16} /> Share</button>
                ) : (
                  <span className="sim-shared-flag"><Check size={15} aria-hidden="true" /> Shared by you</span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="sim-network-column">
          <dl className="sim-metrics">
            <div className="sim-metric"><dt>Estimated reached</dt><dd>{formatNumber(reachNow)}</dd></div>
            <div className="sim-metric"><dt>Negative reactions</dt><dd>{formatNumber(negativeCount)}</dd></div>
            <div className="sim-metric"><dt>Corrected reach</dt><dd>{formatNumber(correctionReached)}</dd></div>
          </dl>

          <div className="sim-network">
            <svg viewBox="0 0 480 360" role="img" aria-label={`Simulated network with ${sharedNodes} of ${networkNodeCount} people reached`}>
              {networkNodes.map((node, index) => (
                <line key={`link-${index}`} x1={networkCenter.x} y1={networkCenter.y} x2={node.x} y2={node.y} className={linkClass(index)} />
              ))}
              {networkNodes.map((node, index) => (
                <circle key={`node-${index}`} cx={node.x} cy={node.y} r={index % 2 ? 9 : 11} className={nodeClass(index)} />
              ))}
              <circle cx={networkCenter.x} cy={networkCenter.y} r={30} className="sim-core" />
              <text x={networkCenter.x} y={networkCenter.y + 5} className="sim-core-label">You</text>
            </svg>
          </div>

          <ul className="sim-legend" aria-label="Network key">
            <li><span className="sim-key is-shared" aria-hidden="true" />Received the misinformation</li>
            <li><span className="sim-key is-corrected" aria-hidden="true" />Received the correction</li>
            <li><span className="sim-key is-offline" aria-hidden="true" />Offline or never received the correction</li>
          </ul>

          <div className="sim-panel">{renderPanel()}</div>
        </div>
      </div>

      <div className="sim-controls">{renderControls()}</div>
      <p className="simulation-note">SIMULATED OUTCOME · FICTIONAL POST · NOT REAL-WORLD STATISTICS</p>
    </section>
  );
}

type CommentProps = { initials: string; name: string; text: string; supportive?: boolean };

function Comment({ initials, name, text, supportive = false }: CommentProps) {
  return (
    <article className={supportive ? "sim-comment is-supportive" : "sim-comment"}>
      <span className="sim-comment-avatar" aria-hidden="true">{initials}</span>
      <div>
        <strong>{name}</strong>
        <p>{text}</p>
      </div>
    </article>
  );
}
