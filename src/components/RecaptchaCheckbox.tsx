import { useEffect, useRef, useState } from "react";

declare const __RECAPTCHA_SITE_KEY__: string;

type RecaptchaRenderOptions = {
  sitekey: string;
  callback: (token: string) => void;
  "expired-callback": () => void;
  "error-callback": () => void;
};

declare global {
  interface Window {
    grecaptcha?: {
      ready: (callback: () => void) => void;
      render: (container: HTMLElement, options: RecaptchaRenderOptions) => number;
    };
  }
}

type RecaptchaCheckboxProps = {
  onVerify: (token: string) => void;
};

const recaptchaScriptUrl = "https://www.google.com/recaptcha/api.js?render=explicit";
let recaptchaScriptPromise: Promise<void> | null = null;

function loadRecaptchaScript(): Promise<void> {
  if (window.grecaptcha) return new Promise((resolve) => window.grecaptcha?.ready(resolve));
  recaptchaScriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = recaptchaScriptUrl;
    script.async = true;
    script.onload = () => window.grecaptcha?.ready(resolve);
    script.onerror = () => {
      recaptchaScriptPromise = null;
      reject(new Error("reCAPTCHA could not load."));
    };
    document.head.appendChild(script);
  });
  return recaptchaScriptPromise;
}

export function RecaptchaCheckbox({ onVerify }: RecaptchaCheckboxProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onVerifyRef = useRef(onVerify);
  const [loadFailed, setLoadFailed] = useState(false);
  const siteKeyMissing = !__RECAPTCHA_SITE_KEY__;

  useEffect(() => {
    onVerifyRef.current = onVerify;
  }, [onVerify]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || siteKeyMissing) return;
    let cancelled = false;

    loadRecaptchaScript()
      .then(() => {
        // React StrictMode runs effects twice; reCAPTCHA rejects a second render into the same element.
        if (cancelled || !window.grecaptcha || container.childElementCount > 0) return;
        window.grecaptcha.render(container, {
          sitekey: __RECAPTCHA_SITE_KEY__,
          callback: (token) => onVerifyRef.current(token),
          "expired-callback": () => undefined,
          "error-callback": () => setLoadFailed(true),
        });
      })
      .catch(() => setLoadFailed(true));

    return () => {
      cancelled = true;
    };
  }, [siteKeyMissing]);

  if (siteKeyMissing) {
    return <p className="email-panel-error" role="alert">Email verification is not configured yet.</p>;
  }

  return (
    <div>
      <div ref={containerRef} />
      {loadFailed && <p className="email-panel-error" role="alert">The verification box could not load. Check your connection and try again.</p>}
    </div>
  );
}
