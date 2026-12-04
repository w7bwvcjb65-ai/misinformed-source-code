import type { CSSProperties } from "react";
import { Check, Download, Home, LockKeyhole, Send } from "lucide-react";
import type { SimulationResult } from "@/simulationContent";
import "./final-results.css";

export type Decision = boolean | null;
export type Decisions = { false: Decision; verified: Decision };
export type EmailStatus = "idle" | "sending" | "sent" | "error";
export type DiplomaStatus = "idle" | "generating" | "error";

type FinalResultsProps = {
  name: string;
  score: number;
  decisions: Decisions;
  simulation: SimulationResult;
  email: string;
  emailStatus: EmailStatus;
  emailError: string;
  deliveryEvent: string;
  diplomaStatus: DiplomaStatus;
  diplomaError: string;
  onDownloadDiploma: () => void;
  onSendEmail: () => void;
};

const deliveryLabels: Record<string, string> = {
  queued: "Queued for delivery",
  scheduled: "Scheduled for delivery",
  sent: "Sent to the mail server",
  delivered: "Delivered to the inbox",
  delivery_delayed: "Delivery delayed, still trying",
  bounced: "Bounced: the address could not receive it",
  complained: "Marked as spam by the recipient",
  failed: "Delivery failed",
  unavailable: "Delivery status is unavailable right now",
};

function formatNumber(value: number): string {
  return value.toLocaleString("en-GB");
}

export function FinalResults({
  name,
  score,
  decisions,
  simulation,
  email,
  emailStatus,
  emailError,
  deliveryEvent,
  diplomaStatus,
  diplomaError,
  onDownloadDiploma,
  onSendEmail,
}: FinalResultsProps) {
  const falseShared = decisions.false === true;
  const verifiedShared = decisions.verified === true;
  const reduction = Math.round(((simulation.peakNegativeReactions - simulation.finalNegativeReactions) / simulation.peakNegativeReactions) * 100);
  const reachScale = Math.max(simulation.reachedBeforeCorrection, 1);
  const reactionScale = Math.max(simulation.peakNegativeReactions, 1);
  const checkTiming = simulation.checkedAfterSeconds >= 20
    ? "Checked automatically at 20 seconds"
    : `Checked after ${simulation.checkedAfterSeconds} seconds`;

  return (
    <section className="results-screen screen-enter" aria-labelledby="results-title">
      <header className="results-heading">
        <div className="section-kicker">END OF EXPERIMENT <span>04</span></div>
        <h1 id="results-title">{name ? <>Your <em>impact,</em><br />{name}.</> : <>Your <em>impact.</em></>}</h1>
        <p>Here is what your decisions looked like, and how verification and correction changed the simulated network.</p>
      </header>

      <div className="results-grid">
        <section className="results-card" aria-labelledby="results-decisions">
          <h2 id="results-decisions">Your decisions</h2>
          <ul className="results-list">
            <li className="results-row">
              <span>Unverified claim · Scenario 01</span>
              <strong>{falseShared ? "Shared" : "Didn't share"}</strong>
            </li>
            <li className="results-row">
              <span>Verified advice · Scenario 02</span>
              <strong>{verifiedShared ? "Shared" : "Didn't share"}</strong>
            </li>
            <li className="results-row">
              <span>Live simulation</span>
              <strong>Shared, then corrected</strong>
              <small>{checkTiming}</small>
            </li>
          </ul>
        </section>

        <section className="results-card" aria-labelledby="results-verification">
          <h2 id="results-verification">Verification and correction</h2>
          <ul className="results-list">
            <li className="results-row">
              <span>Verified the information</span>
              <strong>Yes</strong>
              <small>Before the claim reached its full audience</small>
            </li>
            <li className="results-row">
              <span>Published a correction</span>
              <strong>Yes</strong>
              <small>Reached people who had seen the claim</small>
            </li>
            <li className="results-row">
              <span>Reduced negative reactions</span>
              <strong>{reduction}%</strong>
              <small>From {simulation.peakNegativeReactions} to {simulation.finalNegativeReactions} reactions</small>
            </li>
          </ul>
        </section>
      </div>

      <section className="results-card" aria-labelledby="results-impact">
        <h2 id="results-impact">Simulated impact</h2>
        <p className="results-note">Estimates for this simulation only. These are not real-world statistics.</p>
        <ResultBar label="People reached before the correction" value={simulation.reachedBeforeCorrection} max={reachScale} tone="red" />
        <ResultBar label="People reached by the correction" value={simulation.correctionReached} max={reachScale} tone="blue" />
        <ResultBar label="Negative reactions at peak" value={simulation.peakNegativeReactions} max={reactionScale} tone="red" />
        <ResultBar label="Negative reactions after the correction" value={simulation.finalNegativeReactions} max={reactionScale} tone="blue" />
      </section>

      <div className="results-score">
        <div>
          <span className="results-score-label">STARTING AWARENESS SCORE</span>
          <strong className="results-score-value">{score}<small>%</small></strong>
        </div>
        <div className="mini-score" aria-hidden="true"><span style={{ width: `${score}%` } as CSSProperties} /></div>
      </div>

      <div className="results-conclusion">
        <div className="results-conclusion-label">WHAT YOU LEARNED</div>
        <div>
          <strong>Making a mistake is human. Correcting it can protect others.</strong>
          <p>Sharing before checking can spread false information quickly. Checking the facts, taking responsibility and publishing a correction reduces the harm, even when it cannot undo every reaction.</p>
        </div>
      </div>

      <div className="results-takeaway">
        <span>THE TAKEAWAY</span>
        <strong>Think before you share.<br /><em>Verify before you believe.</em></strong>
      </div>

      <div className="results-actions">
        <button className="button button--primary button--large" onClick={onDownloadDiploma} disabled={!name || diplomaStatus === "generating"}>
          <Download size={17} aria-hidden="true" /> {diplomaStatus === "generating" ? "Preparing your PDF..." : "Download Diploma"}
        </button>
        <a className="button button--secondary button--large" href="https://funnyday.es.eu.org/">
          <Home size={17} aria-hidden="true" /> BACK TO HOME
        </a>
      </div>

      <EmailPanel email={email} status={emailStatus} error={emailError} deliveryEvent={deliveryEvent} onSend={onSendEmail} />
      {diplomaError && <p className="form-error" role="alert">{diplomaError}</p>}
      <p className="final-note"><LockKeyhole size={13} aria-hidden="true" /> Your diploma downloads as a PDF file.</p>
      <p className="credits">Made by Iago and Ryann</p>
    </section>
  );
}

function ResultBar({ label, value, max, tone }: { label: string; value: number; max: number; tone: "red" | "blue" }) {
  const width = `${Math.min(100, Math.round((value / max) * 100))}%`;
  return (
    <div className="results-bar">
      <div className="results-bar-label"><span>{label}</span><strong>{formatNumber(value)}</strong></div>
      <div className="results-bar-track" role="img" aria-label={`${label}: ${formatNumber(value)}`}>
        <span className={`is-${tone}`} style={{ width } as CSSProperties} />
      </div>
    </div>
  );
}

function EmailPanel({ email, status, error, deliveryEvent, onSend }: { email: string; status: EmailStatus; error: string; deliveryEvent: string; onSend: () => void }) {
  if (status === "sent") {
    const deliveryMessage = deliveryEvent ? deliveryLabels[deliveryEvent] ?? `Provider status: ${deliveryEvent}` : "Waiting for delivery confirmation...";
    return (
      <div className="email-panel email-panel--success" role="status">
        <Check size={17} aria-hidden="true" />
        <div>
          <strong>Diploma request accepted.</strong>
          <p>{deliveryMessage}. Your personal information has been cleared from this session.</p>
        </div>
      </div>
    );
  }
  if (!email) {
    return (
      <div className="email-panel">
        <Send size={17} aria-hidden="true" />
        <div>
          <strong className="email-panel-empty-title">No email added.</strong>
          <p>You can still download your diploma as a printable document without sharing an email address.</p>
        </div>
      </div>
    );
  }
  return (
    <div className={status === "error" ? "email-panel email-panel--error" : "email-panel"}>
      <Send size={17} aria-hidden="true" />
      <div>
        <strong>Send diploma by email</strong>
        <p>Ready to send to <b>{email}</b>. It will only be used for this one delivery.</p>
        {error && <p className="email-panel-error" role="alert">{error}</p>}
      </div>
      <button className="button button--primary" onClick={onSend} disabled={status === "sending"}>
        {status === "sending" ? "Sending..." : "Email my diploma"}
      </button>
    </div>
  );
}
