import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { Color, PDFFont, PDFImage, PDFPage } from "pdf-lib";

export type DiplomaData = {
  name: string;
  score: number;
  date: string;
};

const pageWidth = 842;
const pageHeight = 595;
const margin = 70;
const logoPath = "/brand/misinformed-logo-full.png";
const maxNameLength = 60;
const participantNamePattern = /^[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF][A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF .'\u2019-]*$/;

const colors = {
  blue: rgb(82 / 255, 113 / 255, 255 / 255),
  navy: rgb(0, 0, 131 / 255),
  ink: rgb(7 / 255, 16 / 255, 44 / 255),
  muted: rgb(78 / 255, 88 / 255, 112 / 255),
  rule: rgb(182 / 255, 194 / 255, 238 / 255),
  paper: rgb(251 / 255, 252 / 255, 1),
};

export function normalizeParticipantName(value: string): string | null {
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > maxNameLength || !participantNamePattern.test(name)) return null;
  return name;
}

export function diplomaFileName(name: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "Participant";
  return `MISINFORMED-Diploma-${slug}.pdf`;
}

function drawCentered(page: PDFPage, text: string, font: PDFFont, size: number, y: number, color: Color) {
  const x = (pageWidth - font.widthOfTextAtSize(text, size)) / 2;
  page.drawText(text, { x, y, size, font, color });
}

function drawRightAligned(page: PDFPage, text: string, font: PDFFont, size: number, y: number, color: Color) {
  const x = pageWidth - margin - font.widthOfTextAtSize(text, size);
  page.drawText(text, { x, y, size, font, color });
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

async function embedLogo(pdf: PDFDocument): Promise<PDFImage | null> {
  try {
    const response = await fetch(logoPath);
    if (!response.ok) return null;
    return await pdf.embedPng(await response.arrayBuffer());
  } catch {
    return null;
  }
}

function drawFrame(page: PDFPage) {
  page.drawRectangle({ x: 0, y: 0, width: pageWidth, height: pageHeight, color: colors.paper });
  page.drawRectangle({ x: 28, y: 28, width: pageWidth - 56, height: pageHeight - 56, borderColor: colors.rule, borderWidth: 1 });
  page.drawRectangle({ x: 36, y: 36, width: pageWidth - 72, height: pageHeight - 72, borderColor: colors.blue, borderWidth: 2 });
}

export async function createDiplomaPdf({ name, score, date }: DiplomaData): Promise<Uint8Array> {
  const participant = normalizeParticipantName(name);
  if (!participant) throw new Error("Invalid participant name.");

  const pdf = await PDFDocument.create();
  pdf.setTitle("MISINFORMED Certificate of Completion");
  pdf.setAuthor("Iago and Ryann");
  pdf.setSubject("Digital awareness experiment");
  pdf.setCreator("MISINFORMED");
  pdf.setCreationDate(new Date());

  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage([pageWidth, pageHeight]);
  const centerX = pageWidth / 2;
  drawFrame(page);

  const logo = await embedLogo(pdf);
  if (logo) {
    const logoSize = logo.scaleToFit(190, 76);
    page.drawImage(logo, { x: centerX - logoSize.width / 2, y: 452, width: logoSize.width, height: logoSize.height });
  } else {
    drawCentered(page, "MISINFORMED", bold, 20, 470, colors.navy);
  }

  drawCentered(page, "DIGITAL AWARENESS EXPERIMENT", bold, 10, 428, colors.blue);
  drawCentered(page, "Certificate of Completion", bold, 32, 384, colors.navy);
  page.drawLine({ start: { x: centerX - 70, y: 360 }, end: { x: centerX + 70, y: 360 }, thickness: 1, color: colors.blue });

  drawCentered(page, "This certificate is awarded to", regular, 12, 332, colors.muted);
  const nameSize = Math.min(30, (30 * 600) / bold.widthOfTextAtSize(participant, 30));
  drawCentered(page, participant, bold, nameSize, 292, colors.ink);

  const description = "For completing the MISINFORMED interactive experience and demonstrating thoughtful awareness of how verification, sharing and corrections shape the spread of information online.";
  wrapText(description, regular, 12, 560).forEach((line, index) => {
    drawCentered(page, line, regular, 12, 250 - index * 19, colors.muted);
  });
  drawCentered(page, `Completed on ${date}`, regular, 11, 160, colors.ink);

  page.drawLine({ start: { x: margin, y: 112 }, end: { x: pageWidth - margin, y: 112 }, thickness: 0.75, color: colors.rule });
  page.drawText("MISINFORMED", { x: margin, y: 88, size: 10, font: bold, color: colors.navy });
  page.drawText("Student-made digital literacy project", { x: margin, y: 74, size: 8, font: regular, color: colors.muted });
  drawRightAligned(page, "Made by Iago and Ryann", bold, 10, 88, colors.navy);
  drawRightAligned(page, "Think before you share.", regular, 8, 74, colors.muted);
  const clampedScore = Math.min(100, Math.max(0, Math.round(score)));
  drawCentered(page, `${clampedScore}%`, bold, 20, 84, colors.blue);
  drawCentered(page, "starting awareness score", regular, 8, 70, colors.muted);

  return pdf.save();
}

export function downloadDiplomaPdf(bytes: Uint8Array, name: string): void {
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = diplomaFileName(name);
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function toBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}
