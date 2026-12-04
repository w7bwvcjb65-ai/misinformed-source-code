import { Check, Cookie, Settings2, ShieldCheck } from "lucide-react";
import { useState } from "react";
import "./cookie-consent.css";

type ConsentChoice = "accepted" | "rejected" | null;
const consentCookie = "misinformed_cookie_consent";

function readConsent(): ConsentChoice {
  const value = document.cookie.split("; ").find((item) => item.startsWith(consentCookie + "="))?.split("=")[1];
  return value === "accepted" || value === "rejected" ? value : null;
}

function saveConsent(choice: Exclude<ConsentChoice, null>): void {
  document.cookie = consentCookie + "=" + choice + "; Max-Age=31536000; Path=/; SameSite=Lax";
}

export function CookieConsent() {
  const [choice, setChoice] = useState<ConsentChoice>(readConsent);
  const [isManaging, setIsManaging] = useState(false);

  if (choice) return null;

  function choose(nextChoice: Exclude<ConsentChoice, null>): void {
    saveConsent(nextChoice);
    setChoice(nextChoice);
    setIsManaging(false);
  }

  return (
    <aside className={isManaging ? "cookie-consent is-managing" : "cookie-consent"} aria-label="Cookie preferences">
      <div className="cookie-consent-icon"><Cookie size={19} /></div>
      <div className="cookie-consent-copy"><strong>Your privacy matters</strong><p>We only use one necessary cookie to remember this choice. No analytics or optional tracking cookies are active.</p>{isManaging && <div className="cookie-preferences"><div><span><ShieldCheck size={14} /> Necessary cookies</span><small>Always on · remembers your consent</small></div><div><span><Settings2 size={14} /> Optional cookies</span><small>Not used by MISINFORMED</small><span className="preference-status"><Check size={12} /> Off</span></div></div>}</div>
      <div className="cookie-consent-actions">{isManaging ? <button className="cookie-button cookie-button--primary" onClick={() => choose("rejected")}>Save preferences</button> : <><button className="cookie-button cookie-button--primary" onClick={() => choose("accepted")}>Accept All</button><button className="cookie-button" onClick={() => choose("rejected")}>Reject Optional</button><button className="cookie-link" onClick={() => setIsManaging(true)}>Manage Preferences</button></>}</div>
    </aside>
  );
}
