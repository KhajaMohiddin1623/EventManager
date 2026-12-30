import { jsPDF } from 'jspdf';
import { normalizeKitchenQuantityUnit } from './calculations';
import {
  translateTermBuiltIn,
  type SupportedKitchenLanguage,
} from './cateringTranslations';
import {
  buildFilledSlipData,
  getSlipRowLabel,
  MOIN_SLIP_BRAND,
  SLIP_GAMANIKA_NOTE,
  SLIP_ROWS,
  SLIP_SECTION_TITLES,
  type SlipRowDefinition,
  type SlipSectionId,
} from './cateringSlipTemplate';

export interface IngredientPdfRow {
  name: string;
  quantity: number;
  unit: string;
}

export interface GenerateIngredientsPdfOptions {
  title: string;
  subtitle?: string;
  guestCount?: number;
  eventDate?: string;
  venueName?: string;
  language?: SupportedKitchenLanguage;
  customLanguageLabel?: string;
  customText?: string | null;
  ingredients: IngredientPdfRow[];
  utensilCounts?: Record<string, string | number>;
}

/**
 * Pure helper to calculate page slices for multi-page A4 ingredient tables / overflow sheets.
 */
export function paginateIngredientRows<T>(
  rows: ReadonlyArray<T>,
  firstPageCapacity = 24,
  nextPageCapacity = 28
): T[][] {
  if (rows.length === 0) return [[]];
  const pages: T[][] = [];
  pages.push(rows.slice(0, firstPageCapacity));
  let offset = firstPageCapacity;
  while (offset < rows.length) {
    pages.push(rows.slice(offset, offset + nextPageCapacity));
    offset += nextPageCapacity;
  }
  return pages;
}

const A4_W = 1654;
const A4_H = 2339;
const FONT_STACK = '"Nirmala UI", "Noto Sans Telugu", "Segoe UI", Arial, sans-serif';
const SERIF_STACK = 'Georgia, "Times New Roman", serif';

function createHiResA4Canvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = A4_W;
  canvas.height = A4_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is not available.');
  // Subtle pale cream-green paper tone matching the printed Moin Catering pad
  ctx.fillStyle = '#fbfdf9';
  ctx.fillRect(0, 0, A4_W, A4_H);
  return { canvas, ctx };
}

function drawEmblem786(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.strokeStyle = '#14532d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 6, 0, Math.PI * 2);
  ctx.stroke();

  // Stylized star & crescent emblem inside the seal
  ctx.fillStyle = '#14532d';
  ctx.beginPath();
  const spikes = 5;
  const outerR = r * 0.42;
  const innerR = r * 0.18;
  for (let i = 0; i < spikes * 2; i++) {
    const rad = i % 2 === 0 ? outerR : innerR;
    const ang = (i * Math.PI) / spikes - Math.PI / 2;
    const px = cx + Math.cos(ang) * rad;
    const py = cy - 6 + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  ctx.font = `bold 20px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.fillText(MOIN_SLIP_BRAND.topBadge, cx, cy + r - 11);
  ctx.restore();
}

function drawMoinSlipHeader(
  ctx: CanvasRenderingContext2D,
  options: {
    title: string;
    guestCount?: number;
    eventDate?: string;
    venueName?: string;
    language: SupportedKitchenLanguage;
  }
): number {
  const margin = 36;
  const innerW = A4_W - margin * 2;

  // Outer & inner dark green page border
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 5;
  ctx.strokeRect(margin, margin, innerW, A4_H - margin * 2);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(margin + 6, margin + 6, innerW - 12, A4_H - margin * 2 - 12);

  // Header tint
  ctx.fillStyle = '#f2faf3';
  ctx.fillRect(margin + 8, margin + 8, innerW - 16, 200);

  // Left 786 Seal
  drawEmblem786(ctx, margin + 96, margin + 106, 68);

  // Center MOIN CATERING Title & Address
  const centerX = margin + innerW * 0.455;
  ctx.textAlign = 'center';

  ctx.fillStyle = '#b91c1c';
  ctx.font = `900 58px ${SERIF_STACK}`;
  ctx.fillText(MOIN_SLIP_BRAND.title, centerX, margin + 68);

  ctx.font = `italic 23px ${FONT_STACK}`;
  ctx.fillStyle = '#14532d';
  const specText = `${MOIN_SLIP_BRAND.specialistsPrefix} ${MOIN_SLIP_BRAND.specialistsHighlight}`;
  ctx.fillText(specText, centerX, margin + 106);

  ctx.font = `bold 21px ${FONT_STACK}`;
  ctx.fillStyle = '#166534';
  ctx.fillText(MOIN_SLIP_BRAND.addressLine1, centerX, margin + 144);
  ctx.fillText(MOIN_SLIP_BRAND.addressLine2, centerX, margin + 174);

  // Right Contact & Master Block
  const rightX = margin + innerW - 22;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#14532d';
  ctx.font = `bold 23px ${FONT_STACK}`;
  ctx.fillText(MOIN_SLIP_BRAND.cellLabel, rightX, margin + 52);

  ctx.font = `bold 22px ${FONT_STACK}`;
  ctx.fillText(`G Pay / PhonePe: ${MOIN_SLIP_BRAND.upiNumber}`, rightX, margin + 90);

  ctx.fillStyle = '#14532d';
  ctx.font = `italic 21px ${SERIF_STACK}`;
  ctx.fillText(MOIN_SLIP_BRAND.masterLabel, rightX - 95, margin + 132);

  ctx.fillStyle = '#b91c1c';
  ctx.font = `900 32px ${SERIF_STACK}`;
  ctx.fillText(MOIN_SLIP_BRAND.masterName, rightX, margin + 172);

  ctx.textAlign = 'left';

  // Event / Recipe Strip directly below Header
  const stripY = margin + 210;
  const stripH = 42;
  ctx.fillStyle = '#dcfce7';
  ctx.fillRect(margin + 8, stripY, innerW - 16, stripH);
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(margin + 6, stripY);
  ctx.lineTo(margin + innerW - 6, stripY);
  ctx.moveTo(margin + 6, stripY + stripH);
  ctx.lineTo(margin + innerW - 6, stripY + stripH);
  ctx.stroke();

  const translatedTitle = translateTermBuiltIn(options.title, options.language, 'dish');
  const displayTitle =
    translatedTitle !== options.title ? `${translatedTitle} (${options.title})` : options.title;

  ctx.fillStyle = '#14532d';
  ctx.font = `bold 21px ${FONT_STACK}`;
  ctx.fillText(displayTitle.slice(0, 56), margin + 20, stripY + 28);

  const metaParts: string[] = [];
  if (options.guestCount) metaParts.push(`Guests: ${options.guestCount}`);
  if (options.eventDate) metaParts.push(`Date: ${options.eventDate}`);
  if (options.venueName) metaParts.push(options.venueName);
  if (metaParts.length === 0) {
    metaParts.push(`Date: ${new Date().toLocaleDateString('en-IN')}`);
  }
  ctx.textAlign = 'right';
  ctx.font = `600 19px ${FONT_STACK}`;
  ctx.fillText(metaParts.join('  |  ').slice(0, 68), margin + innerW - 20, stripY + 28);
  ctx.textAlign = 'left';

  return stripY + stripH;
}

function drawGamanikaFooter(
  ctx: CanvasRenderingContext2D,
  language: SupportedKitchenLanguage
): number {
  const margin = 36;
  const innerW = A4_W - margin * 2;
  const footerH = 66;
  const footerY = A4_H - margin - 6 - footerH;

  ctx.fillStyle = '#fef2f2';
  ctx.fillRect(margin + 8, footerY, innerW - 16, footerH);

  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(margin + 6, footerY);
  ctx.lineTo(margin + innerW - 6, footerY);
  ctx.stroke();

  const noteLang: 'Telugu' | 'English' | 'Hindi' | 'Urdu' =
    language === 'English' || language === 'Hindi' || language === 'Urdu' ? language : 'Telugu';
  const noteText = SLIP_GAMANIKA_NOTE[noteLang];

  ctx.fillStyle = '#b91c1c';
  ctx.font = `bold 23px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.fillText(noteText, A4_W / 2, footerY + 41, innerW - 44);
  ctx.textAlign = 'left';

  return footerY;
}

function getSectionHeadingText(
  section: SlipSectionId,
  language: SupportedKitchenLanguage
): { title: string; qtyTitle: string } {
  const meta = SLIP_SECTION_TITLES[section];
  const langKey =
    language === 'English' || language === 'Hindi' || language === 'Urdu' ? language : 'Telugu';
  return {
    title: meta[langKey],
    qtyTitle: language === 'Telugu' ? meta.qtyColTelugu : meta.qtyColEnglish,
  };
}

function drawSlipColumn(params: {
  ctx: CanvasRenderingContext2D;
  x: number;
  yStart: number;
  yEnd: number;
  width: number;
  rows: SlipRowDefinition[];
  language: SupportedKitchenLanguage;
  quantitiesByRowId: Record<string, string>;
  drawRightColumnBorder: boolean;
}) {
  const {
    ctx,
    x,
    yStart,
    yEnd,
    width,
    rows,
    language,
    quantitiesByRowId,
    drawRightColumnBorder,
  } = params;

  const qtyColWidth = 122;
  const qtyDividerX = x + width - qtyColWidth;

  type Slot =
    | { kind: 'header'; section: SlipSectionId; showQtyTitle: boolean }
    | { kind: 'item'; row: SlipRowDefinition };

  const slots: Slot[] = [];
  let lastSection: SlipSectionId | null = null;
  for (const r of rows) {
    if (r.section !== lastSection) {
      slots.push({
        kind: 'header',
        section: r.section,
        showQtyTitle: r.section !== 'vegetables' && r.section !== 'utensils',
      });
      lastSection = r.section;
    }
    slots.push({ kind: 'item', row: r });
  }

  const slotH = (yEnd - yStart) / Math.max(slots.length, 1);

  // Vertical sub-divider between Item Name and Qty column
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(qtyDividerX, yStart);
  ctx.lineTo(qtyDividerX, yEnd);
  ctx.stroke();

  if (drawRightColumnBorder) {
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + width, yStart);
    ctx.lineTo(x + width, yEnd);
    ctx.stroke();
  }

  slots.forEach((slot, idx) => {
    const sy = yStart + idx * slotH;
    const textBaseline = sy + slotH * 0.68;

    // Row separator line
    ctx.strokeStyle = slot.kind === 'header' ? '#15803d' : '#a7f3d0';
    ctx.lineWidth = slot.kind === 'header' ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, sy + slotH);
    ctx.lineTo(x + width, sy + slotH);
    ctx.stroke();

    if (slot.kind === 'header') {
      ctx.fillStyle = '#ecfdf5';
      ctx.fillRect(x + 1, sy + 1, width - 2, slotH - 2);

      // Keep vertical qty divider line visible through header
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(qtyDividerX, sy);
      ctx.lineTo(qtyDividerX, sy + slotH);
      ctx.stroke();

      const { title, qtyTitle } = getSectionHeadingText(slot.section, language);
      ctx.fillStyle = '#b91c1c';
      ctx.font = `bold 24px ${FONT_STACK}`;
      ctx.fillText(title, x + 12, textBaseline, qtyDividerX - x - 20);

      if (slot.showQtyTitle) {
        ctx.fillStyle = '#14532d';
        ctx.font = `bold 20px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.fillText(qtyTitle, qtyDividerX + qtyColWidth / 2, textBaseline);
        ctx.textAlign = 'left';
      }
      return;
    }

    const r = slot.row;
    const label = getSlipRowLabel(r, language);
    const maxLabelWidth = qtyDividerX - x - 24;

    ctx.fillStyle = '#14532d';
    ctx.font = `600 18.5px ${FONT_STACK}`;
    ctx.fillText(label, x + 10, textBaseline, maxLabelWidth);

    // Dotted leader line after item label up to qty divider
    const measuredW = Math.min(ctx.measureText(label).width, maxLabelWidth);
    const dotStart = x + 14 + measuredW;
    const dotEnd = qtyDividerX - 8;
    if (dotEnd - dotStart > 16) {
      ctx.save();
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([2, 5]);
      ctx.beginPath();
      ctx.moveTo(dotStart, textBaseline - 2);
      ctx.lineTo(dotEnd, textBaseline - 2);
      ctx.stroke();
      ctx.restore();
    }

    // Printed quantity value in dark blue pen ink
    const qtyVal = quantitiesByRowId[r.id];
    if (qtyVal) {
      ctx.fillStyle = '#1e3a8a';
      ctx.font = `bold 19px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText(qtyVal, qtyDividerX + qtyColWidth / 2, textBaseline, qtyColWidth - 10);
      ctx.textAlign = 'left';
    }
  });
}

function drawExtraItemsPage(
  ctx: CanvasRenderingContext2D,
  options: GenerateIngredientsPdfOptions,
  language: SupportedKitchenLanguage,
  extraItems: Array<{ name: string; displayQty: string }>
) {
  const topY = drawMoinSlipHeader(ctx, {
    title: `${options.title} — Additional Items`,
    guestCount: options.guestCount,
    eventDate: options.eventDate,
    venueName: options.venueName,
    language,
  });
  const footerY = drawGamanikaFooter(ctx, language);

  const margin = 44;
  const tableW = A4_W - margin * 2;
  let y = topY + 24;

  ctx.fillStyle = '#ecfdf5';
  ctx.fillRect(margin, y, tableW, 48);
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 2;
  ctx.strokeRect(margin, y, tableW, 48);

  ctx.fillStyle = '#b91c1c';
  ctx.font = `bold 24px ${FONT_STACK}`;
  ctx.fillText('Additional Recipe / Custom Items', margin + 18, y + 32);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#14532d';
  ctx.fillText('Quantity', margin + tableW - 22, y + 32);
  ctx.textAlign = 'left';
  y += 48;

  const rowH = 48;
  for (const item of extraItems) {
    if (y + rowH > footerY - 12) break;
    const tName = translateTermBuiltIn(item.name, language, 'ingredient');
    const display = tName !== item.name ? `${tName} (${item.name})` : item.name;

    ctx.strokeStyle = '#bbf7d0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(margin, y + rowH);
    ctx.lineTo(margin + tableW, y + rowH);
    ctx.stroke();

    ctx.fillStyle = '#14532d';
    ctx.font = `600 22px ${FONT_STACK}`;
    ctx.fillText(display.slice(0, 72), margin + 18, y + 32);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#1e3a8a';
    ctx.font = `bold 22px ${FONT_STACK}`;
    ctx.fillText(item.displayQty, margin + tableW - 22, y + 32);
    ctx.textAlign = 'left';

    y += rowH;
  }
}

/**
 * Generates and downloads an A4 PDF formatted as the authentic 3-column
 * MOIN CATERING Provision & Utensils Slip (వంట సరుకులు, కూరగాయలు, ఇతరములు, వంట సామాన్లు, గమనిక).
 */
export function downloadIngredientsPdf(options: GenerateIngredientsPdfOptions): string {
  const language = options.language ?? 'Telugu';
  const langLabel = options.customLanguageLabel?.trim() || language;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  if (options.customText && options.customText.trim()) {
    const rawLines = options.customText.split(/\r?\n/);
    const pages = paginateIngredientRows(rawLines, 36, 40);
    pages.forEach((lines, pageIdx) => {
      if (pageIdx > 0) doc.addPage();
      const { canvas, ctx } = createHiResA4Canvas();
      let y = drawMoinSlipHeader(ctx, {
        title: `${options.title} (${langLabel})`,
        guestCount: options.guestCount,
        eventDate: options.eventDate,
        venueName: options.venueName,
        language,
      });
      const footerY = drawGamanikaFooter(ctx, language);

      y += 42;
      ctx.fillStyle = '#14532d';
      ctx.font = `600 24px ${FONT_STACK}`;
      for (const line of lines) {
        if (y > footerY - 24) break;
        ctx.fillText(line.slice(0, 96), 60, y);
        y += 44;
      }
      doc.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 210, 297);
    });
  } else {
    const filled = buildFilledSlipData({
      ingredients: options.ingredients,
      language,
      utensilCounts: options.utensilCounts,
    });

    const { canvas, ctx } = createHiResA4Canvas();
    const gridTop = drawMoinSlipHeader(ctx, {
      title: options.title,
      guestCount: options.guestCount,
      eventDate: options.eventDate,
      venueName: options.venueName,
      language,
    });
    const gridBottom = drawGamanikaFooter(ctx, language);

    const margin = 42;
    const gridWidth = A4_W - margin * 2;
    const colWidth = gridWidth / 3;

    const col1Rows = SLIP_ROWS.filter((r) => r.column === 1);
    const col2Rows = SLIP_ROWS.filter((r) => r.column === 2);
    const col3Rows = SLIP_ROWS.filter((r) => r.column === 3);

    drawSlipColumn({
      ctx,
      x: margin,
      yStart: gridTop,
      yEnd: gridBottom,
      width: colWidth,
      rows: col1Rows,
      language,
      quantitiesByRowId: filled.quantitiesByRowId,
      drawRightColumnBorder: true,
    });

    drawSlipColumn({
      ctx,
      x: margin + colWidth,
      yStart: gridTop,
      yEnd: gridBottom,
      width: colWidth,
      rows: col2Rows,
      language,
      quantitiesByRowId: filled.quantitiesByRowId,
      drawRightColumnBorder: true,
    });

    drawSlipColumn({
      ctx,
      x: margin + colWidth * 2,
      yStart: gridTop,
      yEnd: gridBottom,
      width: colWidth,
      rows: col3Rows,
      language,
      quantitiesByRowId: filled.quantitiesByRowId,
      drawRightColumnBorder: false,
    });

    doc.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 210, 297);

    // Extra page only if custom ingredients didn't match any standard printed row
    if (filled.extraItems.length > 0) {
      const extraPages = paginateIngredientRows(filled.extraItems, 36, 36);
      extraPages.forEach((slice) => {
        doc.addPage();
        const extra = createHiResA4Canvas();
        drawExtraItemsPage(extra.ctx, options, language, slice);
        doc.addImage(extra.canvas.toDataURL('image/png'), 'PNG', 0, 0, 210, 297);
      });
    }
  }

  // Ensure every normalized unit helper import remains actively verified
  void normalizeKitchenQuantityUnit;

  const safeTitle = options.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  const fileName = `${safeTitle || 'moin-catering-slip'}-${langLabel.toLowerCase()}.pdf`;
  doc.save(fileName);
  return fileName;
}
