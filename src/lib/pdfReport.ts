export interface ReportSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  quotes?: string[];
}

export interface ReportDocument {
  title: string;
  subtitle?: string;
  meta?: Array<{ label: string; value: string }>;
  sections: ReportSection[];
  footer?: string;
  pageLabel?: (page: number, total: number) => string;
}

export interface JpegPage {
  data: Uint8Array;
  width: number;
  height: number;
}

const A4_WIDTH_PT = 595.28;
const A4_HEIGHT_PT = 841.89;

function encodeAscii(value: string): Uint8Array {
  const out = new Uint8Array(value.length);
  for (let i = 0; i < value.length; i += 1) out[i] = value.charCodeAt(i) & 0xff;
  return out;
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/**
 * Builds a real PDF file from rendered JPEG pages. Each page is one A4 image.
 * Pure function: no DOM needed, so it can be tested in Node.
 */
export function buildPdfFromJpegPages(pages: JpegPage[]): Uint8Array {
  if (pages.length === 0) throw new Error("NO_PAGES");
  const chunks: Uint8Array[] = [];
  const offsets = new Array<number>(3 + pages.length * 3).fill(0);
  let length = 0;

  const push = (part: Uint8Array | string) => {
    const bytes = typeof part === "string" ? encodeAscii(part) : part;
    chunks.push(bytes);
    length += bytes.length;
  };
  const beginObject = (id: number) => {
    offsets[id] = length;
    push(`${id} 0 obj\n`);
  };

  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");

  beginObject(1);
  push("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
  beginObject(2);
  push(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>\nendobj\n`);

  pages.forEach((page, index) => {
    const pageId = 3 + index * 3;
    const contentId = pageId + 1;
    const imageId = pageId + 2;

    beginObject(pageId);
    push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4_WIDTH_PT.toFixed(2)} ${A4_HEIGHT_PT.toFixed(2)}] ` +
        `/Resources << /XObject << /Im0 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`,
    );

    const content = `q ${A4_WIDTH_PT.toFixed(2)} 0 0 ${A4_HEIGHT_PT.toFixed(2)} 0 0 cm /Im0 Do Q\n`;
    beginObject(contentId);
    push(`<< /Length ${content.length} >>\nstream\n${content}endstream\nendobj\n`);

    beginObject(imageId);
    push(
      `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.data.length} >>\nstream\n`,
    );
    push(page.data);
    push("\nendstream\nendobj\n");
  });

  const xrefOffset = length;
  const size = offsets.length;
  let xref = `xref\n0 ${size}\n0000000000 65535 f \n`;
  for (let id = 1; id < size; id += 1) {
    xref += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  }
  push(xref);
  push(
    `trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  );
  return concatBytes(chunks);
}

const PAGE_W = 1240;
const PAGE_H = 1754;
const MARGIN = 90;
const CONTENT_W = PAGE_W - MARGIN * 2;
const FONT_FAMILY =
  '"Manrope Variable", "Nirmala UI", "Noto Sans", "Noto Sans Devanagari", "Noto Sans Telugu", "Noto Sans Tamil", "Noto Sans Kannada", "Noto Sans Malayalam", "Noto Sans Bengali", "Segoe UI", Arial, sans-serif';

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    if (paragraph.trim() === "") {
      lines.push("");
      continue;
    }
    const words = paragraph.split(/\s+/);
    let current = "";
    const pushBrokenWord = (word: string) => {
      let chunk = "";
      for (const char of word) {
        if (ctx.measureText(chunk + char).width > maxWidth && chunk) {
          lines.push(chunk);
          chunk = char;
        } else {
          chunk += char;
        }
      }
      return chunk;
    };
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
        continue;
      }
      if (current) lines.push(current);
      current = "";
      if (ctx.measureText(word).width <= maxWidth) {
        current = word;
      } else {
        current = pushBrokenWord(word);
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function renderReportPages(doc: ReportDocument): HTMLCanvasElement[] {
  const canvases: HTMLCanvasElement[] = [];
  const contexts: CanvasRenderingContext2D[] = [];

  const startPage = () => {
    const canvas = document.createElement("canvas");
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("CANVAS_UNAVAILABLE");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    canvases.push(canvas);
    contexts.push(ctx);
    return ctx;
  };

  let ctx = startPage();
  let y = MARGIN;

  const ensureSpace = (needed: number) => {
    if (y + needed > PAGE_H - MARGIN - 40) {
      ctx = startPage();
      y = MARGIN;
    }
  };

  const drawLines = (
    lines: string[],
    options: { font: string; color: string; lineHeight: number; indent?: number; prefix?: string },
  ) => {
    ctx.font = options.font;
    ctx.fillStyle = options.color;
    for (const line of lines) {
      ensureSpace(options.lineHeight);
      if (line === "") {
        y += options.lineHeight * 0.55;
        continue;
      }
      const x = MARGIN + (options.indent ?? 0);
      ctx.fillText(line, x, y + options.lineHeight * 0.78);
      y += options.lineHeight;
    }
  };

  const addParagraph = (text: string, options?: { bold?: boolean; size?: number; color?: string; indent?: number }) => {
    const size = options?.size ?? 22;
    const font = `${options?.bold ? "700" : "400"} ${size}px ${FONT_FAMILY}`;
    ctx.font = font;
    const indent = options?.indent ?? 0;
    const lines = wrapText(ctx, text, CONTENT_W - indent);
    drawLines(lines, {
      font,
      color: options?.color ?? "#1f2937",
      lineHeight: Math.round(size * 1.5),
      indent,
    });
  };

  // Header band
  ctx.fillStyle = "#0b1f3a";
  ctx.fillRect(0, 0, PAGE_W, 16);
  y = MARGIN;
  addParagraph(doc.title, { bold: true, size: 40, color: "#0b1f3a" });
  if (doc.subtitle) {
    addParagraph(doc.subtitle, { size: 22, color: "#5a677a" });
  }
  y += 12;

  if (doc.meta && doc.meta.length > 0) {
    ensureSpace(60 + doc.meta.length * 38);
    ctx.fillStyle = "#f2f6fb";
    const metaHeight = 34 + doc.meta.length * 38;
    ctx.fillRect(MARGIN, y, CONTENT_W, metaHeight);
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 2;
    ctx.strokeRect(MARGIN, y, CONTENT_W, metaHeight);
    let metaY = y + 24;
    for (const item of doc.meta) {
      ctx.font = `700 19px ${FONT_FAMILY}`;
      ctx.fillStyle = "#173a64";
      ctx.fillText(item.label, MARGIN + 22, metaY + 22);
      ctx.font = `400 20px ${FONT_FAMILY}`;
      ctx.fillStyle = "#142033";
      const valueLines = wrapText(ctx, item.value, CONTENT_W - 360);
      ctx.fillText(valueLines[0] ?? "", MARGIN + 330, metaY + 22);
      metaY += 38;
    }
    y += metaHeight + 26;
  }

  for (const section of doc.sections) {
    ensureSpace(70);
    y += 10;
    addParagraph(section.heading, { bold: true, size: 27, color: "#0b1f3a" });
    y += 4;

    for (const paragraph of section.paragraphs ?? []) {
      addParagraph(paragraph);
      y += 8;
    }
    for (const bullet of section.bullets ?? []) {
      ctx.font = `400 22px ${FONT_FAMILY}`;
      const lines = wrapText(ctx, bullet, CONTENT_W - 34);
      ctx.fillStyle = "#173a64";
      ctx.font = `700 22px ${FONT_FAMILY}`;
      ensureSpace(33);
      ctx.fillText("•", MARGIN, y + 25);
      drawLines(lines, { font: `400 22px ${FONT_FAMILY}`, color: "#1f2937", lineHeight: 33, indent: 34 });
      y += 4;
    }
    for (const quote of section.quotes ?? []) {
      ctx.font = `400 21px ${FONT_FAMILY}`;
      const lines = wrapText(ctx, `“${quote}”`, CONTENT_W - 50);
      const boxHeight = Math.max(46, lines.length * 31 + 20);
      ensureSpace(boxHeight + 8);
      ctx.fillStyle = "#f5f7fb";
      ctx.fillRect(MARGIN, y, CONTENT_W, boxHeight);
      ctx.fillStyle = "#173a64";
      ctx.fillRect(MARGIN, y, 6, boxHeight);
      drawLines(lines, {
        font: `400 21px ${FONT_FAMILY}`,
        color: "#334155",
        lineHeight: 31,
        indent: 24,
      });
      y += 10;
    }
    y += 10;
  }

  if (doc.footer) {
    ensureSpace(70);
    y += 10;
    addParagraph(doc.footer, { size: 18, color: "#5a677a" });
  }

  const total = canvases.length;
  canvases.forEach((_canvas, index) => {
    const pageCtx = contexts[index];
    const label = doc.pageLabel ? doc.pageLabel(index + 1, total) : `${index + 1} / ${total}`;
    pageCtx.font = `600 17px ${FONT_FAMILY}`;
    pageCtx.fillStyle = "#5a677a";
    pageCtx.fillText("UPI RAKSHAK", MARGIN, PAGE_H - 42);
    const width = pageCtx.measureText(label).width;
    pageCtx.fillText(label, PAGE_W - MARGIN - width, PAGE_H - 42);
  });

  return canvases;
}

function canvasToJpeg(canvas: HTMLCanvasElement): Promise<JpegPage> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error("JPEG_FAILED"));
          return;
        }
        const data = new Uint8Array(await blob.arrayBuffer());
        resolve({ data, width: canvas.width, height: canvas.height });
      },
      "image/jpeg",
      0.9,
    );
  });
}

/**
 * Renders the report on the device and downloads it as a real PDF file.
 * All text is drawn on canvas, so Indian scripts render with the system fonts.
 */
export async function downloadReportPdf(doc: ReportDocument, filename: string): Promise<void> {
  const canvases = renderReportPages(doc);
  const pages: JpegPage[] = [];
  for (const canvas of canvases) {
    pages.push(await canvasToJpeg(canvas));
  }
  const bytes = buildPdfFromJpegPages(pages);
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
}

export function safeReportFilename(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9-_]/g, "-").slice(0, 60);
  return `upi-rakshak-report-${cleaned || "analysis"}.pdf`;
}
