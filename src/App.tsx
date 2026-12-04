import { FormEvent, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  CircleAlert,
  Download,
  ExternalLink,
  Eye,
  Home,
  Info,
  Link2,
  LockKeyhole,
  PauseCircle,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserRound,
  Users,
} from "lucide-react";
import { NetworkGraphic } from "@/components/NetworkGraphic";
import { CookieConsent } from "@/components/CookieConsent";
import { PropagationLab } from "@/components/PropagationLab";
import { sendDiploma } from "@/emailDelivery";
import { createDiplomaDocument, printDiploma } from "@/diplomaTemplate";
import { metroImage, questions, scenarios } from "@/data";
import type { SendDiplomaInput } from "@/emailDelivery";
import type { SpreadStats } from "@/gameTypes";
import type { CSSProperties, ReactNode } from "react";

type Stage = "welcome" | "name" | "question" | "score" | "scenario" | "consequence" | "impactLab" | "final";
type Decision = boolean | null;
type Decisions = { false: Decision; verified: Decision };
type EmailStatus = "idle" | "sending" | "sent" | "error";

type StageBarProps = {
  stage: Stage;
  showProgress?: boolean;
};

const stageNames = ["Reflect", "Challenge", "Control", "Impact"];

function getInitialSpreadStats(initialShare: boolean): SpreadStats {
  return {
    receivedOriginal: initialShare ? 8 : 1,
    sharedOriginal: initialShare ? 2 : 0,
    correctionsSent: 0,
    correctedReceived: 0,
    potentialSpreadLimited: 0,
    verificationActive: false,
    spreadExpanded: false,
    correctionSent: false,
  };
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidEmail(value: string): boolean {
  return emailPattern.test(value) && value.length <= 254;
}

function StageBar({ stage, showProgress = true }: StageBarProps) {
  if (!showProgress) return null;
  const activeStage = stage === "name" || stage === "question" || stage === "score" ? 0 : stage === "scenario" || stage === "consequence" ? 1 : stage === "impactLab" ? 2 : 3;

  return (
    <div className="stage-bar" aria-label="Experience progress">
      <div className="stage-bar__label"><span>THE EXPERIENCE</span><strong>0{activeStage + 1} / 04</strong></div>
      <div className="stage-bar__track" aria-hidden="true">
        {stageNames.map((name, index) => <span key={name} className={index <= activeStage ? "is-active" : ""} />)}
      </div>
      <div className="stage-bar__steps">{stageNames.map((name, index) => <span key={name} className={index === activeStage ? "is-current" : index < activeStage ? "is-done" : ""}>{name}</span>)}</div>
    </div>
  );
}

function BrandHeader() {
  return (
    <header className="site-header">
      <div className="brand-button" aria-label="MISINFORMED student-made">
        <img src="/MIS_(2).png" alt="MISINFORMED student-made" />
      </div>
      <div className="header-status"><span className="status-dot" />PRIVATE SESSION</div>
    </header>
  );
}

function App() {
  const [stage, setStage] = useState<Stage>("welcome");
  const [name, setName] = useState("");
  const [nameDraft, setNameDraft] = useState("");
  const [email, setEmail] = useState("");
  const [emailDraft, setEmailDraft] = useState("");
  const [emailError, setEmailError] = useState("");
  const [emailStatus, setEmailStatus] = useState<EmailStatus>("idle");
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [initialScore, setInitialScore] = useState(0);
  const [scenarioIndex, setScenarioIndex] = useState<1 | 2>(1);
  const [decisions, setDecisions] = useState<Decisions>({ false: null, verified: null });
  const [spreadStats, setSpreadStats] = useState<SpreadStats>(getInitialSpreadStats(false));
  const [impactNotice, setImpactNotice] = useState("Choose a control to see how verification and corrections change the network.");

  const currentQuestion = questions[questionIndex];
  const currentScenario = scenarioIndex === 1 ? scenarios.false : scenarios.verified;
  const currentDecision = scenarioIndex === 1 ? decisions.false : decisions.verified;
  const selectedAnswer = answers[currentQuestion?.id];

  const progressCopy = useMemo(() => {
    if (stage === "question") return "A quick check-in";
    if (stage === "scenario" || stage === "consequence") return scenarioIndex === 1 ? "Scenario 01 · Unverified claim" : "Scenario 02 · Verified advice";
    if (stage === "impactLab") return "Propagation lab · Your choices in motion";
    return "A short digital experiment";
  }, [scenarioIndex, stage]);

  function submitName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = nameDraft.trim();
    const trimmedEmail = emailDraft.trim().toLowerCase();
    if (!trimmedName) return;
    if (trimmedEmail && !isValidEmail(trimmedEmail)) {
      setEmailError("Enter a valid email address or leave this field blank.");
      return;
    }
    setEmailError("");
    setName(trimmedName);
    setEmail(trimmedEmail);
    setStage("question");
  }

  function chooseAnswer(label: string) {
    setAnswers((current) => ({ ...current, [currentQuestion.id]: label }));
  }

  function finishQuestions() {
    const scoreIds = [2, 3, 4];
    const total = scoreIds.reduce((sum, id) => {
      const question = questions.find((item) => item.id === id);
      const selected = question?.answers.find((answer) => answer.label === answers[id]);
      return sum + (selected?.points ?? 0);
    }, 0);
    setInitialScore(Math.round(total / 3));
    setStage("score");
  }

  function nextQuestion() {
    if (!selectedAnswer) return;
    if (questionIndex === questions.length - 1) {
      finishQuestions();
      return;
    }
    setQuestionIndex((current) => current + 1);
  }

  function previousQuestion() {
    if (questionIndex === 0) {
      setStage("name");
      return;
    }
    setQuestionIndex((current) => current - 1);
  }

  function makeDecision(shared: boolean) {
    setDecisions((current) => scenarioIndex === 1 ? { ...current, false: shared } : { ...current, verified: shared });
    setStage("consequence");
  }

  function continueAfterConsequence() {
    if (scenarioIndex === 1) {
      setScenarioIndex(2);
      setStage("scenario");
      return;
    }
    const initialShare = decisions.false === true;
    setSpreadStats(getInitialSpreadStats(initialShare));
    setImpactNotice(initialShare ? "The post has started moving. You can still verify it and limit what happens next." : "The post is currently contained. Test what verification and correction would do if it reached someone next.");
    setStage("impactLab");
  }

  function activateVerification() {
    if (spreadStats.verificationActive) return;
    setSpreadStats((current) => ({ ...current, verificationActive: true, potentialSpreadLimited: current.spreadExpanded ? 3 : 6 }));
    setImpactNotice("Verification pauses new shares from the unchecked post. The original share is not erased, but the next ripple is limited.");
  }

  function letInformationSpread() {
    if (spreadStats.verificationActive || spreadStats.spreadExpanded) return;
    setSpreadStats((current) => ({ ...current, receivedOriginal: current.receivedOriginal + 9, sharedOriginal: current.sharedOriginal + 3, spreadExpanded: true }));
    setImpactNotice("The unchecked post reached 9 more simulated people, and 3 shared it onward.");
  }

  function sendCorrection() {
    if (spreadStats.correctionSent) return;
    const correctedReceived = spreadStats.verificationActive ? 12 : 6;
    setSpreadStats((current) => ({ ...current, correctionsSent: 1, correctedReceived, correctionSent: true }));
    setImpactNotice(spreadStats.verificationActive ? "Because the claim was verified first, the correction reached more of the simulated network." : "The correction reached part of the simulated network. Verification would have made the response stronger.");
  }

  function completeImpactLab() {
    setStage("final");
  }

  function handleDownloadDiploma() {
    if (!name) return;
    const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "long" }).format(new Date());
    printDiploma({ name, score: initialScore, date });
  }

  async function handleSendEmail() {
    if (!email || !name || emailStatus === "sending") return;
    setEmailStatus("sending");
    setEmailError("");
    const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "long" }).format(new Date());
    const request: SendDiplomaInput = { email, name, score: initialScore, date, diplomaHtml: createDiplomaDocument({ name, score: initialScore, date }) };
    try {
      await sendDiploma(request);
      setEmailStatus("sent");
      setEmail("");
      setEmailDraft("");
      setName("");
    } catch {
      setEmailStatus("error");
      setEmailError("We couldn't send the diploma right now. You can try again or download it without email.");
    }
  }

  return (
    <div className="app-shell">
      <BrandHeader />
      {stage !== "welcome" && <div className="experience-meta"><span>{progressCopy}</span><span className="meta-line" /></div>}
      <main className="main-content">
        {stage === "welcome" && <WelcomeScreen onStart={() => setStage("name")} />}
        {stage === "name" && <NameScreen value={nameDraft} onChange={setNameDraft} emailValue={emailDraft} onEmailChange={(value) => { setEmailDraft(value); setEmailError(""); }} emailError={emailError} onSubmit={submitName} />}
        {stage === "question" && <QuestionScreen question={currentQuestion} index={questionIndex} selected={selectedAnswer} onSelect={chooseAnswer} onNext={nextQuestion} onBack={previousQuestion} />}
        {stage === "score" && <ScoreScreen score={initialScore} onStart={() => { setScenarioIndex(1); setStage("scenario"); }} />}
        {stage === "scenario" && <ScenarioScreen scenario={currentScenario} scenarioIndex={scenarioIndex} onDecision={makeDecision} />}
        {stage === "consequence" && <ConsequenceScreen name={name} scenarioIndex={scenarioIndex} shared={currentDecision === true} onContinue={continueAfterConsequence} />}
        {stage === "impactLab" && <ImpactLabScreen stats={spreadStats} initialShare={decisions.false === true} notice={impactNotice} onVerify={activateVerification} onSpread={letInformationSpread} onCorrect={sendCorrection} onFinish={completeImpactLab} />}
        {stage === "final" && <FinalScreen name={name} score={initialScore} decisions={decisions} stats={spreadStats} email={email} emailStatus={emailStatus} emailError={emailError} onDownloadDiploma={handleDownloadDiploma} onSendEmail={handleSendEmail} />}
      </main>
      {stage !== "welcome" && stage !== "final" && <StageBar stage={stage} />}
      <CookieConsent />
    </div>
  );
}

function WelcomeScreen({ onStart }: { onStart: () => void }) {
  return (
    <section className="welcome-screen screen-enter">
      <div className="welcome-copy">
        <div className="eyebrow"><span className="eyebrow-line" />A DIGITAL AWARENESS EXPERIMENT</div>
        <h1>Every share<br /><em>has a ripple.</em></h1>
        <p className="welcome-lead">Step into the feed. Make a few choices. See how information moves — and what your decisions can teach you.</p>
        <button className="button button--primary button--large" onClick={onStart}>Start the experience <ArrowRight size={18} /></button>
        <div className="welcome-note"><LockKeyhole size={14} /> Your answers stay in this session</div>
      </div>
      <div className="welcome-art" aria-hidden="true">
        <div className="art-orbit art-orbit--outer" />
        <div className="art-orbit art-orbit--inner" />
        <div className="art-core"><img src="/MIS.png" alt="" /></div>
        <span className="art-node art-node--one" /><span className="art-node art-node--two" /><span className="art-node art-node--three" />
        <div className="art-label art-label--top">CHOICE <span>01</span></div>
        <div className="art-label art-label--bottom">IMPACT <span>∞</span></div>
      </div>
      <div className="welcome-footer"><span>01 — NOTICE</span><span>02 — CHOOSE</span><span>03 — REFLECT</span></div>
    </section>
  );
}

function NameScreen({ value, onChange, emailValue, onEmailChange, emailError, onSubmit }: { value: string; onChange: (value: string) => void; emailValue: string; onEmailChange: (value: string) => void; emailError: string; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return (
    <section className="center-screen screen-enter">
      <div className="section-kicker">A QUICK FIRST STEP <span>01</span></div>
      <div className="name-card">
        <div className="icon-disc"><UserRound size={22} /></div>
        <h1>Before we start,<br /><span>what's your name?</span></h1>
        <p>Enter your name to begin the experience.</p>
        <form onSubmit={onSubmit} className="name-form">
          <label htmlFor="name">Your name</label>
          <div className="input-wrap"><input id="name" autoFocus value={value} onChange={(event) => onChange(event.target.value)} placeholder="Your name..." autoComplete="given-name" /><span>{value.trim().length}/40</span></div>
          <label className="email-label" htmlFor="email">Email address <span>Optional</span></label>
          <div className="input-wrap"><input id="email" type="email" value={emailValue} onChange={(event) => onEmailChange(event.target.value)} placeholder="you@example.com" autoComplete="email" /></div>
          <p className="email-help">Only used to send your diploma. You can skip this and play normally.</p>
          {emailError && <p className="form-error" role="alert">{emailError}</p>}
          <button className="button button--primary" type="submit" disabled={!value.trim()}>Continue <ArrowRight size={17} /></button>
        </form>
      </div>
      <p className="microcopy"><LockKeyhole size={13} /> Your name and email stay in this session only</p>
    </section>
  );
}

type QuestionScreenProps = { question: typeof questions[number]; index: number; selected?: string; onSelect: (label: string) => void; onNext: () => void; onBack: () => void };

function QuestionScreen({ question, index, selected, onSelect, onNext, onBack }: QuestionScreenProps) {
  return (
    <section className="question-screen screen-enter">
      <div className="question-topline"><button className="back-button" onClick={onBack}><ArrowLeft size={15} /> Back</button><span>QUESTION {String(index + 1).padStart(2, "0")} <b>/ 05</b></span></div>
      <div className="question-progress"><span style={{ width: ((index + 1) / questions.length) * 100 + "%" }} /></div>
      <div className="question-content">
        <div className="section-kicker">AWARENESS CHECK <span>0{index + 1}</span></div>
        <h1>{question.prompt}</h1>
        <p className="question-hint">Choose the answer that feels most like you.</p>
        <div className="answer-list" role="radiogroup" aria-label={question.prompt}>
          {question.answers.map((answer, answerIndex) => <button key={answer.label} className={selected === answer.label ? "answer-button is-selected" : "answer-button"} onClick={() => onSelect(answer.label)} role="radio" aria-checked={selected === answer.label}><span className="answer-number">0{answerIndex + 1}</span><span>{answer.label}</span>{selected === answer.label && <Check size={17} />}</button>)}
        </div>
        <div className="question-actions"><span className="question-note"><Info size={14} /> There are no right or wrong answers here.</span><button className="button button--primary" onClick={onNext} disabled={!selected}>{index === questions.length - 1 ? "See my starting point" : "Next question"}<ArrowRight size={17} /></button></div>
      </div>
    </section>
  );
}

function ScoreScreen({ score, onStart }: { score: number; onStart: () => void }) {
  return (
    <section className="score-screen screen-enter">
      <div className="score-copy"><div className="section-kicker">YOUR BASELINE <span>02</span></div><h1>Your starting<br /><em>point.</em></h1><p>Here's a quick look at your online news habits.</p></div>
      <div className="score-panel">
        <div className="score-ring" style={{ "--score": score } as CSSProperties}><div><strong>{score}</strong><span>%</span></div></div>
        <div className="score-label">YOUR AWARENESS SCORE</div>
        <p>Knowing how misinformation works is the first step to stop it.</p>
        <div className="score-note"><Info size={14} /> This is educational indicator based on your answers, not a scientific test.</div>
        <button className="button button--primary button--full" onClick={onStart}>Start the challenge <ArrowRight size={17} /></button>
      </div>
    </section>
  );
}

type Scenario = typeof scenarios.false | typeof scenarios.verified;

function ScenarioScreen({ scenario, scenarioIndex, onDecision }: { scenario: Scenario; scenarioIndex: 1 | 2; onDecision: (shared: boolean) => void }) {
  const isVerified = scenarioIndex === 2;
  return (
    <section className="scenario-screen screen-enter">
      <div className="scenario-intro"><div className={isVerified ? "scenario-tag is-verified" : "scenario-tag"}>{isVerified ? <ShieldCheck size={15} /> : <CircleAlert size={15} />} SCENARIO 0{scenarioIndex}</div><h1>{isVerified ? <>Useful information<br /><em>needs a signal too.</em></> : <>Not everything<br /><em>deserves a share.</em></>}</h1><p>{isVerified ? "Reliable information can be worth passing on. Check it, then decide." : "A believable post is waiting in your feed. Pause before you pass it on."}</p></div>
      <div className="phone-stage"><div className="phone-glow" /><div className="phone">
        <div className="phone-notch" /><div className="phone-header"><span className="phone-brand">the feed</span><span className="phone-live"><span />LIVE</span></div>
        <div className="phone-body"><div className="post-meta"><span className={isVerified ? "avatar is-verified" : "avatar"}>{scenario.accountInitials}</span><div><strong>{scenario.account}</strong><span>Today · For you</span></div><span className="post-menu">•••</span></div>
          {isVerified ? <div className="verified-strip"><BadgeCheck size={14} /> Source included</div> : <div className="post-photo"><img src={metroImage} alt="Passengers in a modern urban metro station" /><span>Northbridge / Local</span></div>}
          <h2>{scenario.headline}</h2><p className="post-description">{scenario.description}</p>
          {scenario.source && <a className="source-link" href="https://faq.whatsapp.com/" target="_blank" rel="noreferrer"><Link2 size={13} /><span><small>Source</small>{scenario.source}</span><ExternalLink size={14} /></a>}
          <div className="post-engagement">{scenario.engagement}</div><div className="post-cta">{scenario.callToAction}</div>
          <div className="post-actions"><button className={isVerified ? "share-button is-verified" : "share-button"} onClick={() => onDecision(true)}><Share2 size={16} /> Share</button><button className="dont-share-button" onClick={() => onDecision(false)}><Eye size={16} /> Don't Share</button></div>
        </div>
      </div></div>
      <div className="scenario-footnote"><span>DECISION MOMENT</span><span>{isVerified ? "A source you can inspect" : "A claim with no visible source"}</span></div>
    </section>
  );
}

function ConsequenceScreen({ name, scenarioIndex, shared, onContinue }: { name: string; scenarioIndex: 1 | 2; shared: boolean; onContinue: () => void }) {
  const isFalse = scenarioIndex === 1;
  const title = isFalse ? (shared ? "Oops, " + name + "!" : "Good decision, " + name + "!") : (shared ? "Great choice, " + name + "!" : "Not quite, " + name + ".");
  return (
    <section className={"consequence-screen screen-enter " + (shared ? "is-shared" : "is-stopped")}>
      <div className="consequence-copy"><div className="outcome-icon">{isFalse ? (shared ? <CircleAlert size={23} /> : <ShieldCheck size={23} />) : (shared ? <BadgeCheck size={23} /> : <Eye size={23} />)}</div><div className="section-kicker">{isFalse ? "THE RIPPLE EFFECT" : "THE OTHER SIDE OF THE FEED"} <span>0{scenarioIndex}</span></div><h1>{title}</h1><p className="outcome-lead">{isFalse ? (shared ? "You just shared false information." : "You chose not to spread information that you hadn't verified.") : (shared ? "This time, you shared useful and reliable information." : "This information comes from a reliable source and contains useful security advice.")}</p><p>{isFalse ? (shared ? "Your decision helped this fictional story reach more people. Other users may believe it and share it again." : "By stopping your own share, you prevented this particular interaction from contributing to the spread of misinformation.") : (shared ? "Sharing verified information can help other people improve their online security." : "Not everything you see online is fake. Learning to recognise trustworthy information is just as important as identifying misinformation.")}</p></div>
      <div className="consequence-visual"><NetworkGraphic variant={isFalse ? "false" : "verified"} shared={shared} /><div className="visual-message">{isFalse ? (shared ? "One share can lead to many others." : "Think before you share.") : "Reliable information deserves to be shared."}</div><span className="simulation-note">SIMULATED OUTCOME · NOT REAL-WORLD STATISTICS</span></div>
      <button className="button button--primary" onClick={onContinue}>Continue <ArrowRight size={17} /></button>
    </section>
  );
}

type ImpactLabProps = {
  stats: SpreadStats;
  initialShare: boolean;
  notice: string;
  onVerify: () => void;
  onSpread: () => void;
  onCorrect: () => void;
  onFinish: () => void;
};

function ImpactLabScreen({ stats, initialShare, notice, onVerify, onSpread, onCorrect, onFinish }: ImpactLabProps) {
  return (
    <section className="impact-lab-screen screen-enter">
      <div className="impact-lab-heading"><div className="section-kicker">CONTROL THE RIPPLE <span>03</span></div><h1>What happens<br /><em>next?</em></h1><p>The post does not move on its own. Test three actions and watch how verification, sharing and correction change the simulated network.</p><div className="lab-notice"><TrendingUp size={16} /><span>{notice}</span></div></div>
      <div className="impact-lab-main"><PropagationLab stats={stats} initialShare={initialShare} /><div className="lab-stat-grid"><LabStat label="Received original" value={stats.receivedOriginal} tone="red" /><LabStat label="Shared it onward" value={stats.sharedOriginal} tone="red" /><LabStat label="Received correction" value={stats.correctedReceived} tone="green" /><LabStat label="Potential spread limited" value={stats.potentialSpreadLimited} tone="blue" /></div></div>
      <div className="lab-controls"><div className="lab-controls-heading"><span>YOUR CONTROLS</span><small>Each action changes the simulation immediately.</small></div><div className="lab-control-grid"><LabControl icon={<PauseCircle size={19} />} title="Verify the claim" description="Pause the unchecked chain before it travels further." actionLabel={stats.verificationActive ? "Verification active" : "Verify before it spreads"} onClick={onVerify} disabled={stats.verificationActive} active={stats.verificationActive} /><LabControl icon={<TrendingUp size={19} />} title="Let it spread" description="See what happens when more people receive and share it." actionLabel={stats.spreadExpanded ? "Spread simulated" : "Let the post travel"} onClick={onSpread} disabled={stats.verificationActive || stats.spreadExpanded} active={stats.spreadExpanded} /><LabControl icon={<Send size={19} />} title="Send a correction" description="Distribute a clear correction to people who saw the post." actionLabel={stats.correctionSent ? "Correction distributed" : "Send the correction"} onClick={onCorrect} disabled={stats.correctionSent} active={stats.correctionSent} /></div></div>
      <button className="button button--primary impact-lab-finish" onClick={onFinish}>See my full impact <ArrowRight size={17} /></button>
      <p className="simulation-note impact-lab-note">SIMULATED OUTCOME · THE NUMBERS REPRESENT THIS EXPERIENCE ONLY</p>
    </section>
  );
}

function LabStat({ label, value, tone }: { label: string; value: number; tone: "red" | "green" | "blue" }) {
  return <div className={"lab-stat lab-stat--" + tone}><span>{label}</span><strong>{value}</strong><small>simulated</small></div>;
}

function LabControl({ icon, title, description, actionLabel, onClick, disabled, active }: { icon: ReactNode; title: string; description: string; actionLabel: string; onClick: () => void; disabled: boolean; active: boolean }) {
  return <article className={active ? "lab-control is-active" : "lab-control"}><div className="lab-control-icon">{icon}</div><div className="lab-control-copy"><h2>{title}</h2><p>{description}</p></div><button className="lab-control-button" onClick={onClick} disabled={disabled}>{actionLabel}{active && <Check size={14} />}</button></article>;
}

function FinalScreen({ name, score, decisions, stats, email, emailStatus, emailError, onDownloadDiploma, onSendEmail }: { name: string; score: number; decisions: Decisions; stats: SpreadStats; email: string; emailStatus: EmailStatus; emailError: string; onDownloadDiploma: () => void; onSendEmail: () => void }) {
  const falseShared = decisions.false === true;
  const verifiedShared = decisions.verified === true;
  return (
    <section className="final-screen screen-enter">
      <div className="final-heading"><div className="section-kicker">END OF EXPERIMENT <span>04</span></div><h1>{name ? <>Your <em>impact,</em><br />{name}.</> : <>Your <em>impact.</em></>}</h1><p>You shaped what moved through the network. Here is the simulated footprint of your decisions.</p></div>
      <div className="final-score"><span>STARTING POINT</span><strong>{score}<small>%</small></strong><div className="mini-score"><span style={{ width: score + "%" }} /></div></div>
      <div className="final-stat-grid"><FinalStat icon={<Users size={16} />} label="Received original" value={stats.receivedOriginal} /><FinalStat icon={<Share2 size={16} />} label="Shared it onward" value={stats.sharedOriginal} /><FinalStat icon={<Send size={16} />} label="Corrections sent" value={stats.correctionsSent} /><FinalStat icon={<ShieldCheck size={16} />} label="Received correction" value={stats.correctedReceived} /><FinalStat icon={<PauseCircle size={16} />} label="Potential spread limited" value={stats.potentialSpreadLimited} /></div>
      <div className="decision-grid"><DecisionCard variant="false" shared={falseShared} /><DecisionCard variant="verified" shared={verifiedShared} /></div>
      <div className="final-message"><Sparkles size={17} /><p>{falseShared ? "Your decision showed how easily misinformation can spread." : "You helped prevent misinformation from spreading further."}<br />{verifiedShared ? "You helped spread useful and reliable information." : "You missed an opportunity to share useful information."}</p></div>
      <div className="final-learning"><div className="final-learning-label">WHAT YOU LEARNED</div><div><strong>Pause, verify, then choose.</strong><p>Sharing is not the only action that matters. Verification limits a claim's next ripple, and a correction can help useful context catch up with the original post.</p></div></div>
      <div className="final-takeaway"><span>THE TAKEAWAY</span><strong>Think before you share.<br /><em>Verify before you believe.</em></strong></div>
      <div className="final-actions"><button className="button button--primary button--large" onClick={onDownloadDiploma} disabled={!name}><Download size={17} /> Download Diploma</button><a className="button button--secondary button--large" href="https://funnyday.es.eu.org/"><Home size={17} /> Come Back Home</a></div>
      <EmailPanel email={email} status={emailStatus} error={emailError} onSend={onSendEmail} />
      <p className="final-note"><LockKeyhole size={13} /> Your certificate opens in a print-ready window. Choose “Save as PDF” to download it.</p>
      <p className="credits">Made by Iago and Ryann</p>
    </section>
  );
}

function EmailPanel({ email, status, error, onSend }: { email: string; status: EmailStatus; error: string; onSend: () => void }) {
  if (status === "sent") return <div className="email-panel email-panel--success" role="status"><Check size={17} /><div><strong>Diploma request accepted.</strong><p>The email provider confirmed acceptance of your diploma. Your personal information has been cleared from this session.</p></div></div>;
  if (!email) return <div className="email-panel"><Send size={17} /><div><strong>No email added.</strong><p>You can still download your diploma as a printable document without sharing an email address.</p></div></div>;
  return <div className={status === "error" ? "email-panel email-panel--error" : "email-panel"}><Send size={17} /><div><strong>Send diploma by email</strong><p>Ready to send to <b>{email}</b>. It will only be used for this one delivery.</p>{error && <p className="email-panel-error" role="alert">{error}</p>}</div><button className="button button--primary" onClick={onSend} disabled={status === "sending"}>{status === "sending" ? "Sending..." : "Email my diploma"}</button></div>;
}

function FinalStat({ icon, label, value }: { icon: ReactNode; label: string; value: number }) {
  return <div className="final-stat"><span className="final-stat-icon">{icon}</span><div><strong>{value}</strong><span>{label}</span></div><small>simulated</small></div>;
}

function DecisionCard({ variant, shared }: { variant: "false" | "verified"; shared: boolean }) {
  const isFalse = variant === "false";
  return <article className={"decision-card " + variant}><div className="decision-card__header"><span className="decision-card__icon">{isFalse ? <CircleAlert size={16} /> : <ShieldCheck size={16} />}</span><div><span>{isFalse ? "FALSE INFORMATION" : "VERIFIED INFORMATION"}</span><strong>{isFalse ? (shared ? "Shared" : "Didn't share") : (shared ? "Shared" : "Didn't share")}</strong></div><span className={shared ? "decision-state is-shared" : "decision-state"}>{shared ? "SPREAD" : "STOPPED"}</span></div><NetworkGraphic variant={variant} shared={shared} compact /></article>;
}

export default App;
