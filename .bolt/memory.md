# Project memory

## Product intent & audience

- **Misinformed**: an interactive digital simulation/awareness experiment about online misinformation; users register a name, answer an awareness questionnaire, make share/don't-share decisions in two social media scenarios, and receive a final personalized impact report.
- Two core lessons: (1) think before sharing unverified information; (2) recognize and share reliable information (scenario 2 is a true WhatsApp two-step verification tip — must not be framed as suspicious).
- Audience: general public on mobile-first devices; short, intuitive, memorable experience; decisions must feel consequential within the simulation.
- Final impact report combines questionnaire score + both decisions, with side-by-side animated network propagation visualizations ("False information" vs "Verified information"); "Play Again" fully resets session back to name registration.
- A downloadable/printable **diploma/certificate** is available on the final "Your impact" screen via a "Download Diploma" button that opens a print view (user saves as PDF). Email is optional — users may provide it at the start to receive a copy, but it's not required to download.

## Brand personality & voice

- Serious yet encouraging digital-safety tone; educational, non-judgmental feedback ("Good decision, {name}!" / "Not quite, {name}.").
- Never claims real-world impact — all numbers explicitly labeled simulated; never says one person "saves X people."
- Never encourages sharing without verification; verified info is worth sharing.
- Personalized copy using the user's name throughout.

## Visual design & UX direction

- Blue/black brand identity, Rubik typography, Lucide React icons; user-uploaded logo + favicon integrated and must keep working.
- Central smartphone-frame interface on desktop; full-width, no horizontal scroll on mobile.
- Animated connected-node network graphics for propagation outcomes; scenario 2's visual must contrast with scenario 1; shield/barrier animation when a share is stopped.
- Short fade/slide transitions between stages; immediate visual feedback on every decision.
- Progress indicator during questionnaire; stage indicator during scenarios. Back navigation allowed within the questionnaire only — never after a scenario decision is recorded.
- Accessibility: strong contrast, readable sizes, visible focus states, keyboard navigation, reducible animations, clear button labels.
- Strict visual consistency: shared button styles, border radius, spacing; no unrelated colors or styles.
- First-scenario image: neutral editorial photo (already sourced).
- Diploma print view should match app theme (colors/text) so the PDF looks on-brand.

## Decisions, constraints & rationale

- Stack: Vite + React, Tailwind, lucide-react only; no extra UI/icon/theme packages unless required (per `.bolt/prompt` global instructions).
- `@/` path alias for module imports.
- Content (questions, scenarios, scoring, copy) separated from component logic in centralized config files; brand colors, typography, buttons, animation settings centralized.
- Session-only privacy: no passwords/personal account data; name + answers stay in the current session.
- Scenario 2 source link: https://faq.whatsapp.com/ — opens in a new tab, visible before the user decides, without interrupting the game.
- No placeholder text, no invented statistics; app runs fully from first click to final screen.
- Diploma download implemented as printable certificate via browser print dialog (save as PDF) — avoids file-generation dependencies; no email needed for download.
- Build complete: name entry → 5-question questionnaire with scoring → two interactive scenarios with animated consequences → final report + diploma download → replay reset. Quality/type checks pass.

## Open questions & assumptions

- Email delivery of report/diploma via Gmail SMTP (TLS/SSL) planned but **blocked pending user-provided credentials**; exact send trigger and recipient flow not yet specified. Email HTML must match app theme.
- Assumption: scenario 1 is misinformation (share = negative outcome); scenario 2 is verified truth (share = positive).
- Assumption: favicon/logo assets already provided in-project; confirm rendering after deployment.