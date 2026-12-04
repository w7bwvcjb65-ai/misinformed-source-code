import { FormEvent, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  CircleAlert,
  ExternalLink,
  Eye,
  Info,
  Link2,
  LockKeyhole,
  MoreHorizontal,
  Share2,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { NetworkGraphic } from "@/components/NetworkGraphic";
import { CookieConsent } from "@/components/CookieConsent";
import { FinalResults } from "@/components/FinalResults";
import type { Decisions, DiplomaStatus, EmailStatus } from "@/components/FinalResults";
import { MisinformationSimulation } from "@/components/MisinformationSimulation";
import { createDiplomaPdf, downloadDiplomaPdf, normalizeParticipantName, toBase64 } from "@/diplomaPdf";
import { fetchDeliveryStatus, sendDiploma } from "@/emailDelivery";
import type { SendDiplomaInput } from "@/emailDelivery";
import { metroImage, questions, scenarios } from "@/data";
import type { SimulationResult } from "@/simulationContent";
import type { CSSProperties } from "react";

type Stage = "welcome" | "name" | "question" | "score" | "scenario" | "consequence" | "simulation" | "final";

type StageBarProps = {
  stage: Stage;
  showProgress?: boolean;
};

const stageNames = ["Reflect", "Challenge", "Control", "Impact"];

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const deliveryPollIntervalMs = 3000;
const deliveryPollAttempts = 10;
const terminalDeliveryEvents = new Set(["delivered", "bounced", "complained", "failed"]);

function isValidEmail(value: string): boolean {
  return emailPattern.test(value) && value.length <= 254;
}

function StageBar({ stage, showProgress = true }: StageBarProps) {
  if (!showProgress) return null;
  const activeStage = stage === "name" || stage === "question" || stage === "score" ? 0 : stage === "scenario" || stage === "consequence" ? 1 : stage === "simulation" ? 2 : 3;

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

function currentDateLabel(): string {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "long" }).format(new Date());
}

function App() {
  const [stage, setStage] = useState<Stage>("welcome");
  const [name, setName] = useState("");
  const [nameDraft, setNameDraft] = useState("");
  const [email, setEmail] = useState("");
  const [emailDraft, setEmailDraft] = useState("");
  const [emailError, setEmailError] = useState("");
  const [nameError, setNameError] = useState("");
  const [diplomaStatus, setDiplomaStatus] = useState<DiplomaStatus>("idle");
  const [diplomaError, setDiplomaError] = useState("");
  const [emailStatus, setEmailStatus] = useState<EmailStatus>("idle");
  const [deliveryEvent, setDeliveryEvent] = useState("");
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [initialScore, setInitialScore] = useState(0);
  const [scenarioIndex, setScenarioIndex] = useState<1 | 2>(1);
  const [decisions, setDecisions] = useState<Decisions>({ false: null, verified: null });
  const [simulationResult, setSimulationResult] = useState<SimulationResult | null>(null);

  const currentQuestion = questions[questionIndex];
  const currentScenario = scenarioIndex === 1 ? scenarios.false : scenarios.verified;
  const currentDecision = scenarioIndex === 1 ? decisions.false : decisions.verified;
  const selectedAnswer = answers[currentQuestion?.id];

  const progressCopy = useMemo(() => {
    if (stage === "question") return "A quick check-in";
    if (stage === "scenario" || stage === "consequence") return scenarioIndex === 1 ? "Scenario 01 · Unverified claim" : "Scenario 02 · Verified advice";
    if (stage === "simulation") return "Misinformation simulation · Live network";
    return "A short digital experiment";
  }, [scenarioIndex, stage]);

  function submitName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const participantName = normalizeParticipantName(nameDraft);
    const trimmedEmail = emailDraft.trim().toLowerCase();
    if (!participantName) {
      setNameError("Use 2 to 60 letters. Apostrophes, hyphens and dots are allowed; numbers and other symbols are not.");
      return;
    }
    if (trimmedEmail && !isValidEmail(trimmedEmail)) {
      setEmailError("Enter a valid email address or leave this field blank.");
      return;
    }
    setNameError("");
    setEmailError("");
    setName(participantName);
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
    setStage("simulation");
  }

  function completeSimulation(result: SimulationResult) {
    setSimulationResult(result);
    setStage("final");
  }

  async function handleDownloadDiploma() {
    if (!name || diplomaStatus === "generating") return;
    setDiplomaStatus("generating");
    setDiplomaError("");
    try {
      const pdfBytes = await createDiplomaPdf({ name, score: initialScore, date: currentDateLabel() });
      downloadDiplomaPdf(pdfBytes, name);
      setDiplomaStatus("idle");
    } catch {
      setDiplomaStatus("error");
      setDiplomaError("We couldn't create your diploma. Please try again.");
    }
  }

  async function trackDelivery(emailId: string) {
    for (let attempt = 0; attempt < deliveryPollAttempts; attempt++) {
      await new Promise((resolve) => window.setTimeout(resolve, deliveryPollIntervalMs));
      try {
        const lastEvent = await fetchDeliveryStatus(emailId);
        setDeliveryEvent(lastEvent);
        if (terminalDeliveryEvents.has(lastEvent)) return;
      } catch {
        setDeliveryEvent("unavailable");
        return;
      }
    }
  }

  async function handleSendEmail() {
    if (!email || !name || emailStatus === "sending") return;
    setEmailStatus("sending");
    setEmailError("");
    setDeliveryEvent("");

    let emailId: string;
    try {
      const date = currentDateLabel();
      const pdfBytes = await createDiplomaPdf({ name, score: initialScore, date });
      const request: SendDiplomaInput = { email, name, score: initialScore, date, diplomaPdfBase64: toBase64(pdfBytes) };
      emailId = (await sendDiploma(request)).id;
    } catch (error) {
      setEmailStatus("error");
      setEmailError(error instanceof Error ? error.message : "We couldn't send the diploma right now. You can try again or download it without email.");
      return;
    }

    setEmailStatus("sent");
    setEmail("");
    setEmailDraft("");
    setName("");
    setNameDraft("");
    await trackDelivery(emailId);
  }

  return (
    <div className="app-shell">
      <BrandHeader />
      {stage !== "welcome" && <div className="experience-meta"><span>{progressCopy}</span><span className="meta-line" /></div>}
      <main className="main-content">
        {stage === "welcome" && <WelcomeScreen onStart={() => setStage("name")} />}
        {stage === "name" && <NameScreen value={nameDraft} onChange={(value) => { setNameDraft(value); setNameError(""); }} nameError={nameError} emailValue={emailDraft} onEmailChange={(value) => { setEmailDraft(value); setEmailError(""); }} emailError={emailError} onSubmit={submitName} />}
        {stage === "question" && <QuestionScreen question={currentQuestion} index={questionIndex} selected={selectedAnswer} onSelect={chooseAnswer} onNext={nextQuestion} onBack={previousQuestion} />}
        {stage === "score" && <ScoreScreen score={initialScore} onStart={() => { setScenarioIndex(1); setStage("scenario"); }} />}
        {stage === "scenario" && <ScenarioScreen scenario={currentScenario} scenarioIndex={scenarioIndex} onDecision={makeDecision} />}
        {stage === "consequence" && <ConsequenceScreen name={name} scenarioIndex={scenarioIndex} shared={currentDecision === true} onContinue={continueAfterConsequence} />}
        {stage === "simulation" && <MisinformationSimulation onComplete={completeSimulation} />}
        {stage === "final" && simulationResult && <FinalResults name={name} score={initialScore} decisions={decisions} simulation={simulationResult} email={email} emailStatus={emailStatus} emailError={emailError} deliveryEvent={deliveryEvent} diplomaStatus={diplomaStatus} diplomaError={diplomaError} onDownloadDiploma={handleDownloadDiploma} onSendEmail={handleSendEmail} />}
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

function NameScreen({ value, onChange, nameError, emailValue, onEmailChange, emailError, onSubmit }: { value: string; onChange: (value: string) => void; nameError: string; emailValue: string; onEmailChange: (value: string) => void; emailError: string; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return (
    <section className="center-screen screen-enter">
      <div className="section-kicker">A QUICK FIRST STEP <span>01</span></div>
      <div className="name-card">
        <div className="icon-disc"><UserRound size={22} /></div>
        <h1>Before we start,<br /><span>what's your name?</span></h1>
        <p>Enter your name to begin the experience.</p>
        <form onSubmit={onSubmit} className="name-form">
          <label htmlFor="name">Name <span aria-hidden="true">*</span><span className="sr-only"> (required)</span></label>
          <div className="input-wrap"><input id="name" autoFocus value={value} onChange={(event) => onChange(event.target.value)} placeholder="Your name..." autoComplete="given-name" aria-invalid={nameError ? true : undefined} aria-describedby={nameError ? "name-error" : undefined} /><span>{value.trim().length}/60</span></div>{nameError && <p id="name-error" className="form-error" role="alert">{nameError}</p>}
          <label className="email-label" htmlFor="email">Email <span>(Optional)</span></label>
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
        <div className="phone-body"><div className="post-meta"><span className={isVerified ? "avatar is-verified" : "avatar"}>{scenario.accountInitials}</span><div><strong>{scenario.account}</strong><span>Today · For you</span></div><span className="post-menu" aria-hidden="true"><MoreHorizontal size={18} /></span></div>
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

export default App;
