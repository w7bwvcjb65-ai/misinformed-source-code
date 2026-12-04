export type DiplomaData = {
  name: string;
  score: number;
  date: string;
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#039;" })[character] ?? character);
}

export function createDiplomaDocument({ name, score, date }: DiplomaData): string {
  const safeName = escapeHtml(name);
  const safeDate = escapeHtml(date);
  const logoUrl = new URL("/MIS_(2).png", window.location.origin).href;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>MISINFORMED — Certificate of Completion</title>
<style>
@import url("https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;600;700&display=swap");
@page { size: A4 landscape; margin: 0; }
* { box-sizing: border-box; }
body { background: #dfe4f3; color: #07102c; font-family: Rubik, Arial, sans-serif; margin: 0; }
.diploma { background: #fbfcff; height: 210mm; margin: 0 auto; min-height: 210mm; overflow: hidden; padding: 20mm 25mm; position: relative; width: 297mm; }
.diploma::before { border: 1px solid #b6c2ee; content: ""; inset: 10mm; position: absolute; }
.diploma::after { border: 4px solid #5271ff; border-left-color: transparent; border-radius: 50%; content: ""; height: 80mm; opacity: .1; position: absolute; right: -25mm; top: -30mm; width: 80mm; }
.content { align-items: center; display: flex; flex-direction: column; height: 100%; justify-content: center; position: relative; text-align: center; z-index: 1; }
.logo { margin-bottom: 10mm; max-width: 72mm; }
.kicker { color: #5271ff; font-size: 10pt; font-weight: 600; letter-spacing: .22em; }
h1 { color: #000083; font-size: 32pt; letter-spacing: -.05em; margin: 9mm 0 4mm; }
.divider { align-items: center; display: flex; gap: 9mm; justify-content: center; width: 100%; }
.divider span { background: #5271ff; display: block; height: 1px; width: 32mm; }.divider i { background: #5271ff; border-radius: 50%; display: block; height: 5px; width: 5px; }
.recipient { color: #000083; font-size: 25pt; font-weight: 600; margin: 8mm 0 5mm; }
.description { color: #4e5870; font-size: 11pt; line-height: 1.6; max-width: 180mm; }
.date { color: #6f778b; font-size: 9pt; margin-top: 12mm; }.date strong { color: #07102c; font-weight: 600; }
.footer { align-items: end; bottom: 18mm; display: flex; justify-content: space-between; left: 25mm; position: absolute; right: 25mm; }.footer span { color: #000083; font-size: 9pt; font-weight: 600; }.footer small { color: #6f778b; display: block; font-size: 7pt; font-weight: 400; margin-top: 2mm; }.score { color: #5271ff; font-size: 22pt; font-weight: 600; }
@media print { body { background: #fff; } .diploma { margin: 0; } }
</style>
</head>
<body>
<main class="diploma"><div class="content"><img class="logo" src="${logoUrl}" alt="MISINFORMED student-made" /><span class="kicker">DIGITAL AWARENESS EXPERIMENT</span><h1>Certificate of Completion</h1><div class="divider"><span></span><i></i><span></span></div><div class="recipient">${safeName}</div><div class="description">For completing the MISINFORMED interactive experience and demonstrating thoughtful awareness of how verification, sharing and corrections shape the spread of information online.</div><div class="date">Completed on <strong>${safeDate}</strong></div></div><div class="footer"><div><span>MISINFORMED</span><small>Student-made digital literacy project</small></div><div class="score">${score}%<small>starting awareness score</small></div><div><span>Made by Iago and Ryann</span><small>Think before you share.</small></div></div></main>
<script>window.addEventListener("load", function () { window.focus(); window.print(); });</script>
</body>
</html>`;
}

export function printDiploma(data: DiplomaData): void {
  const printWindow = window.open("", "_blank", "noopener,noreferrer");
  if (!printWindow) return;
  printWindow.document.write(createDiplomaDocument(data));
  printWindow.document.close();
}
