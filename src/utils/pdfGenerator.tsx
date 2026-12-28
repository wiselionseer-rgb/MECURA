import React from 'react';
import { createRoot } from 'react-dom/client';
import html2pdf from 'html2pdf.js';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { format } from 'date-fns';
import { Message, useStore } from '../store/useStore';
import { enrichMedicationDetails } from '../data/cbdGuide';
import { deliverPdfBlob } from './downloadHelper';
import {
  generatePersonalizedClinicalReport,
  syncAgronomicTextWithParameters,
  syncPrescribedProductsWithDailyDose
} from './clinicalReportGenerator';
import {
  calculateAgronomicMetrics,
  buildUniquePatientAgronomicNarrative
} from './agronomicCalculator';

export interface PrescriptionItemData {
  name: string;
  brand?: string;
  origin?: string;
  type?: string;
  activeIngredients?: string;
  concentration?: string;
  pharmaceuticalForm?: string;
  quantity?: string;
  administrationRoute?: string;
  posologyHeader?: string;
  dosage: string[];
  description?: string;
  priceUSD?: number;
  priceBRL?: number;
  image?: string;
  details?: string[];
  sourceMedName?: string;
}

export interface PatientPrescriptionData {
  birthDate?: string;
  cpf?: string;
  phone?: string;
  emissionDate?: string;
  customPatientName?: string;
  customDoctorName?: string;
  customDoctorCrm?: string;
  customDoctorSpecialty?: string;
  customItems?: PrescriptionItemData[];
  customNotes?: string;
}

export const formatDoctorCrmLine = (crm: string, spec?: string) => {
  let trimmedCrm = (crm || '').trim();
  trimmedCrm = trimmedCrm.replace(/\s*•?\s*Estado\s+[A-Z]{2}\b/gi, '').trim();
  const hasUf = /(?:CRM[/-]?[A-Z]{2}|[/-][A-Z]{2}\b|\bMT\b|\bSP\b|\bRJ\b)/i.test(trimmedCrm);
  const crmPart = hasUf ? trimmedCrm : `${trimmedCrm} • MT`;
  const specPart = spec || 'Clínico Geral';
  return `${crmPart} • ${specPart}`;
};

export const isNationalProduct = (item: PrescriptionItemData): boolean => {
  const originLower = (item.origin || '').toLowerCase().trim();
  const brandLower = (item.brand || '').toLowerCase().trim();
  const nameLower = (item.name || '').toLowerCase().trim();

  // 1. Explicit doctor user choice in UI dropdown takes immediate precedence
  if (
    originLower === 'nacional' ||
    originLower.includes('nacional') ||
    originLower.includes('associação') ||
    originLower.includes('associacao') ||
    originLower.includes('brasil') ||
    originLower.includes('brazil')
  ) {
    return true;
  }

  if (
    originLower === 'importado' ||
    originLower.includes('import') ||
    originLower.includes('eua') ||
    originLower.includes('usa') ||
    originLower.includes('exterior') ||
    originLower.includes('rdc 660') ||
    originLower.includes('rdc660') ||
    originLower.includes('folheto especial')
  ) {
    return false;
  }

  // 2. Explicit import brands and product lines when origin is unspecified
  if (
    brandLower.includes('flowermed') ||
    nameLower.includes('flowermed') ||
    brandLower.includes('pangaia') ||
    nameLower.includes('pangaia') ||
    brandLower.includes('greenbudz') ||
    nameLower.includes('greenbudz') ||
    nameLower.includes('drops by') ||
    nameLower.includes('calm vibe') ||
    nameLower.includes('full balance') ||
    nameLower.includes('looking glass') ||
    nameLower.includes('beethoven') ||
    nameLower.includes('evergreen') ||
    nameLower.includes('nightshade') ||
    nameLower.includes('chill vibe') ||
    nameLower.includes('dried hemp') ||
    nameLower.includes('stirred hemp') ||
    nameLower.includes('sphera') ||
    nameLower.includes('nano syrup') ||
    brandLower.includes('cannariver') ||
    brandLower.includes('canna river') ||
    brandLower.includes('lazarus') ||
    brandLower.includes('charlotte') ||
    brandLower.includes('medreleaf') ||
    brandLower.includes('tilray') ||
    brandLower.includes('columbia care')
  ) {
    return false;
  }

  // 3. Explicit national origin or brand
  if (
    originLower.includes('nacional') ||
    originLower.includes('associação') ||
    originLower.includes('associacao') ||
    originLower.includes('brasil') ||
    originLower.includes('brazil') ||
    originLower.includes('abrace') ||
    originLower.includes('abecmed') ||
    originLower.includes('soucannabis') ||
    originLower.includes('sou cannabis') ||
    originLower.includes('abrascorp') ||
    originLower.includes('amame') ||
    originLower.includes('apepi') ||
    originLower.includes('cultive') ||
    originLower.includes('salva') ||
    originLower.includes('santa cannabis') ||
    originLower.includes('santa gaia') ||
    originLower.includes('santagaia') ||
    originLower.includes('acaflor') ||
    originLower.includes('açaflor') ||
    originLower.includes('flor da vida') ||
    brandLower.includes('associação') ||
    brandLower.includes('associacao') ||
    brandLower.includes('abrace') ||
    brandLower.includes('abecmed') ||
    brandLower.includes('soucannabis') ||
    brandLower.includes('sou cannabis') ||
    brandLower.includes('santa gaia') ||
    brandLower.includes('santagaia') ||
    brandLower.includes('acaflor') ||
    brandLower.includes('açaflor') ||
    brandLower.includes('abrascorp') ||
    brandLower.includes('amame') ||
    brandLower.includes('apepi') ||
    brandLower.includes('santa esperança') ||
    brandLower.includes('santa cannabis') ||
    brandLower.includes('flor da vida') ||
    brandLower.includes('cultive') ||
    brandLower.includes('salva') ||
    brandLower.includes('curando ivan') ||
    brandLower.includes('acolher') ||
    brandLower.includes('aliança') ||
    brandLower.includes('carm') ||
    brandLower.includes('prati-donaduzzi') ||
    brandLower.includes('herbarium') ||
    brandLower.includes('tegum') ||
    brandLower.includes('ease labs')
  ) {
    return true;
  }

  // 4. Name indicators for Brazilian associations
  if (
    /soucannabis|sou\s*cannabis|santa\s*gaia|santagaia|acaflor|açaflor|abrace|abecmed|abrascorp|amame|apepi|cultive|santa cannabis|flor da vida|associação|associacao|nacional|brasil|óleo integral/i.test(nameLower)
  ) {
    return true;
  }

  // 5. Check enriched catalog details
  try {
    const enriched = enrichMedicationDetails(item.name, item.brand, item.origin, item.type);
    if (enriched && enriched.origin) {
      const eOrigin = enriched.origin.toLowerCase();
      if (eOrigin.includes('import') || eOrigin.includes('eua') || eOrigin.includes('usa')) {
        return false;
      }
      if (eOrigin.includes('nacional') || eOrigin.includes('associação') || eOrigin.includes('associacao') || eOrigin.includes('abrace') || eOrigin.includes('abecmed') || eOrigin.includes('soucannabis') || eOrigin.includes('sou cannabis') || eOrigin.includes('santa gaia') || eOrigin.includes('acaflor') || eOrigin.includes('açaflor')) {
        return true;
      }
    }
  } catch {
    // ignore
  }

  // 6. Default: If not specifically marked as imported, treat as National
  return !/import|eua|usa/i.test(originLower);
};

// Offscreen canvas context for native browser conversion of modern CSS color functions (oklch, oklab, color-mix) to standard sRGB
let colorCanvasContext: CanvasRenderingContext2D | null = null;
const getColorCanvasContext = (): CanvasRenderingContext2D | null => {
  if (typeof document === 'undefined') return null;
  if (!colorCanvasContext) {
    try {
      const c = document.createElement('canvas');
      c.width = 1;
      c.height = 1;
      colorCanvasContext = c.getContext('2d', { willReadFrequently: true });
    } catch {
      colorCanvasContext = null;
    }
  }
  return colorCanvasContext;
};

const colorConversionCache = new Map<string, string>();

// Mathematical conversion from OKLCH space to sRGB for html2canvas compatibility
function oklchToRgb(l: number, c: number, h: number): string {
  const hRad = (h * Math.PI) / 180;
  const a = c * Math.cos(hRad);
  const b = c * Math.sin(hRad);

  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.2914855480 * b;

  const l3 = l_ * l_ * l_;
  const m3 = m_ * m_ * m_;
  const s3 = s_ * s_ * s_;

  const rLin = +4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
  const gLin = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
  const bLin = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3;

  const gamma = (x: number) => (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055);

  const r = Math.min(255, Math.max(0, Math.round(gamma(rLin) * 255)));
  const g = Math.min(255, Math.max(0, Math.round(gamma(gLin) * 255)));
  const bVal = Math.min(255, Math.max(0, Math.round(gamma(bLin) * 255)));

  return `rgb(${r}, ${g}, ${bVal})`;
}

export const parseOklchString = (str: string): string | null => {
  if (!str) return null;
  const match = str.match(/^oklch\(\s*([\d.%]+)\s+([\d.%]+)\s+([\d.]+|none)(?:\s*\/\s*([\d.%]+))?\s*\)$/i);
  if (!match) return null;
  const [, lStr, cStr, hStr, aStr] = match;
  const l = lStr.endsWith('%') ? parseFloat(lStr) / 100 : parseFloat(lStr);
  const c = cStr.endsWith('%') ? parseFloat(cStr) / 100 : parseFloat(cStr);
  const h = hStr.toLowerCase() === 'none' ? 0 : (parseFloat(hStr) || 0);
  const alpha = aStr ? (aStr.endsWith('%') ? parseFloat(aStr) / 100 : parseFloat(aStr)) : 1;

  if (isNaN(l) || isNaN(c) || isNaN(h)) return null;

  const rgbStr = oklchToRgb(l, c, h);
  if (alpha < 1) {
    const rgbMatch = rgbStr.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
    if (rgbMatch) {
      return `rgba(${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}, ${Number(alpha.toFixed(3))})`;
    }
  }
  return rgbStr;
};

const MODERN_COLOR_FN_RE = /(?:color-mix|oklch|oklab|color|lab|lch)\(/gi;

export const convertSingleColorToRgb = (colorStr: string): string => {
  if (!colorStr) return colorStr;
  const trimmed = colorStr.trim();
  if (!trimmed || trimmed.includes('var(')) return trimmed;

  if (colorConversionCache.has(trimmed)) {
    return colorConversionCache.get(trimmed)!;
  }

  // Fast mathematical parse for pure OKLCH strings
  if (/^oklch\(/i.test(trimmed)) {
    const parsed = parseOklchString(trimmed);
    if (parsed) {
      colorConversionCache.set(trimmed, parsed);
      return parsed;
    }
  }

  // Exact browser 1x1 pixel readback works for EVERY CSS Color 4 syntax:
  // oklch, oklab, lab, lch, color(srgb ...), color(display-p3 ...), color-mix(...)
  const ctx = getColorCanvasContext();
  if (ctx) {
    try {
      const sentinel = '#010203';
      ctx.fillStyle = sentinel;
      ctx.fillStyle = trimmed;
      const accepted =
        ctx.fillStyle !== sentinel ||
        trimmed.toLowerCase() === sentinel ||
        trimmed.replace(/\s+/g, '') === 'rgb(1,2,3)';

      if (accepted) {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
        const result =
          a >= 255
            ? `rgb(${r}, ${g}, ${b})`
            : a <= 0
              ? 'rgba(0, 0, 0, 0)'
              : `rgba(${r}, ${g}, ${b}, ${Number((a / 255).toFixed(3))})`;
        colorConversionCache.set(trimmed, result);
        return result;
      }
    } catch {
      // ignore and fall through
    }
  }

  // Safe neutral fallback if canvas readback is unavailable
  let fallback = 'rgb(226, 232, 240)';
  const lMatch = trimmed.match(/okl(?:ch|ab)\(\s*([\d.%]+)/i);
  if (lMatch) {
    const l = lMatch[1].endsWith('%') ? parseFloat(lMatch[1]) / 100 : parseFloat(lMatch[1]);
    if (!isNaN(l)) {
      if (l < 0.35) fallback = 'rgb(15, 23, 42)';
      else if (l > 0.85) fallback = 'rgb(248, 250, 252)';
      else fallback = 'rgb(100, 116, 139)';
    }
  }
  colorConversionCache.set(trimmed, fallback);
  return fallback;
};

// Balanced-parentheses replacer so nested color-mix(in oklab, oklch(...) 50%, transparent) is converted cleanly
const replaceModernColorFunctions = (input: string): string => {
  if (!input || typeof input !== 'string') return input;
  if (
    !input.includes('oklch') &&
    !input.includes('oklab') &&
    !input.includes('color(') &&
    !input.includes('color-mix') &&
    !input.includes('lab(') &&
    !input.includes('lch(')
  ) {
    return input;
  }

  let out = '';
  let cursor = 0;
  MODERN_COLOR_FN_RE.lastIndex = 0;

  while (cursor < input.length) {
    MODERN_COLOR_FN_RE.lastIndex = cursor;
    const match = MODERN_COLOR_FN_RE.exec(input);
    if (!match) {
      out += input.slice(cursor);
      break;
    }

    const startIdx = match.index;
    const openParenIdx = startIdx + match[0].length - 1;

    // Avoid matching identifiers like "background-color(" or "border-color("
    if (startIdx > 0 && /[a-zA-Z0-9_-]/.test(input[startIdx - 1])) {
      out += input.slice(cursor, openParenIdx + 1);
      cursor = openParenIdx + 1;
      continue;
    }

    let depth = 0;
    let endIdx = -1;
    for (let i = openParenIdx; i < input.length; i++) {
      const ch = input[i];
      if (ch === '(') depth++;
      else if (ch === ')') {
        depth--;
        if (depth === 0) {
          endIdx = i;
          break;
        }
      }
    }

    if (endIdx === -1) {
      out += input.slice(cursor);
      break;
    }

    out += input.slice(cursor, startIdx);
    const fullExpr = input.slice(startIdx, endIdx + 1);

    // Keep CSS variable expressions inside raw stylesheets so Chrome's CSS engine resolves var() first
    if (fullExpr.includes('var(')) {
      out += fullExpr;
    } else {
      out += convertSingleColorToRgb(fullExpr);
    }

    cursor = endIdx + 1;
  }

  return out;
};

export const sanitizeColorString = (val: string): string => {
  if (!val || typeof val !== 'string') return val;
  return replaceModernColorFunctions(val);
};

export const createComputedStyleProxy = (computed: CSSStyleDeclaration): CSSStyleDeclaration => {
  return new Proxy(computed, {
    get(target, prop) {
      if (prop === 'getPropertyValue') {
        return (propertyName: string) => {
          try {
            const val = target.getPropertyValue(propertyName);
            return typeof val === 'string' ? sanitizeColorString(val) : val;
          } catch {
            return '';
          }
        };
      }
      try {
        const val = (target as any)[prop];
        if (typeof val === 'string') {
          return sanitizeColorString(val);
        }
        if (typeof val === 'function') {
          return val.bind(target);
        }
        return val;
      } catch {
        return (target as any)[prop];
      }
    }
  });
};

export async function withSafeComputedStyle<T>(fn: () => Promise<T>): Promise<T> {
  if (typeof window === 'undefined') {
    return await fn();
  }
  const origGetComputedStyle = window.getComputedStyle;
  window.getComputedStyle = function (elt: Element, pseudoElt?: string | null) {
    try {
      const orig = origGetComputedStyle.call(window, elt, pseudoElt);
      return createComputedStyleProxy(orig);
    } catch {
      return origGetComputedStyle.call(window, elt, pseudoElt);
    }
  };
  try {
    return await fn();
  } finally {
    window.getComputedStyle = origGetComputedStyle;
  }
}

// Synchronously extract all already-loaded same-origin CSS rules from document.styleSheets
// so html2canvas NEVER depends on re-fetching <link rel="stylesheet"> inside its hidden iframe
// (which breaks when hashes rotate after deploys, CORS fails, or iframe onload races).
const collectLiveDocumentCss = (): string => {
  if (typeof document === 'undefined') return '';
  const chunks: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const rules = sheet.cssRules;
      if (!rules) continue;
      for (const rule of Array.from(rules)) {
        if (rule && typeof rule.cssText === 'string') {
          chunks.push(rule.cssText);
        }
      }
    } catch {
      // External cross-origin stylesheets (e.g. Google Fonts) cannot be read via cssRules; skip safely
    }
  }
  return sanitizeColorString(chunks.join('\n'));
};

interface ElementStyleSnapshot {
  isSvg: boolean;
  styles: Record<string, string>;
}

const PDF_SNAP_ATTR = 'data-pdf-snap-id';

const captureElementStyleSnapshots = (
  rootEl: HTMLElement,
  nativeGetComputedStyle: typeof window.getComputedStyle
): { snapshots: Map<string, ElementStyleSnapshot>; taggedElements: Element[] } => {
  const snapshots = new Map<string, ElementStyleSnapshot>();
  const taggedElements: Element[] = [];
  const allNodes: Element[] = [rootEl, ...Array.from(rootEl.querySelectorAll('*'))];

  allNodes.forEach((node, idx) => {
    const snapId = String(idx);
    node.setAttribute(PDF_SNAP_ATTR, snapId);
    taggedElements.push(node);

    try {
      const cs = nativeGetComputedStyle.call(window, node);

      if (node instanceof SVGElement) {
        // Only snapshot root <svg> box sizing/color; preserve internal SVG paths/shapes as-is
        if (node.tagName.toLowerCase() === 'svg') {
          snapshots.set(snapId, {
            isSvg: true,
            styles: {
              display: cs.display,
              width: cs.width,
              height: cs.height,
              color: sanitizeColorString(cs.color),
              flexShrink: cs.flexShrink
            }
          });
        }
        return;
      }

      if (!(node instanceof HTMLElement)) return;

      const styles: Record<string, string> = {
        display: cs.display,
        boxSizing: cs.boxSizing,
        position: cs.position,
        zIndex: cs.zIndex,
        overflowX: cs.overflowX,
        overflowY: cs.overflowY,

        // Flex & Grid layout
        flexDirection: cs.flexDirection,
        flexWrap: cs.flexWrap,
        justifyContent: cs.justifyContent,
        alignItems: cs.alignItems,
        alignContent: cs.alignContent,
        alignSelf: cs.alignSelf,
        flexGrow: cs.flexGrow,
        flexShrink: cs.flexShrink,
        flexBasis: cs.flexBasis,
        order: cs.order,
        columnGap: cs.columnGap,
        rowGap: cs.rowGap,
        gridTemplateColumns: cs.gridTemplateColumns,
        gridTemplateRows: cs.gridTemplateRows,
        gridColumnStart: cs.gridColumnStart,
        gridColumnEnd: cs.gridColumnEnd,
        gridRowStart: cs.gridRowStart,
        gridRowEnd: cs.gridRowEnd,

        // Spacing & Sizing constraints
        marginTop: node.classList.contains('mt-auto') || node.style.marginTop === 'auto' ? 'auto' : cs.marginTop,
        marginRight:
          node.classList.contains('mr-auto') || node.classList.contains('mx-auto') || node.style.marginRight === 'auto'
            ? 'auto'
            : cs.marginRight,
        marginBottom: node.classList.contains('mb-auto') || node.style.marginBottom === 'auto' ? 'auto' : cs.marginBottom,
        marginLeft:
          node.classList.contains('ml-auto') || node.classList.contains('mx-auto') || node.style.marginLeft === 'auto'
            ? 'auto'
            : cs.marginLeft,
        paddingTop: cs.paddingTop,
        paddingRight: cs.paddingRight,
        paddingBottom: cs.paddingBottom,
        paddingLeft: cs.paddingLeft,
        minWidth: cs.minWidth,
        maxWidth: cs.maxWidth,
        minHeight: cs.minHeight,
        maxHeight: cs.maxHeight,

        // Borders & Radius
        borderTopLeftRadius: cs.borderTopLeftRadius,
        borderTopRightRadius: cs.borderTopRightRadius,
        borderBottomRightRadius: cs.borderBottomRightRadius,
        borderBottomLeftRadius: cs.borderBottomLeftRadius,
        borderCollapse: cs.borderCollapse,
        borderSpacing: cs.borderSpacing,

        // Colors & Visuals
        backgroundColor: sanitizeColorString(cs.backgroundColor),
        color: sanitizeColorString(cs.color),
        opacity: node === rootEl ? '1' : cs.opacity === '0' ? '0' : '1',
        visibility: cs.visibility === 'hidden' ? 'hidden' : 'visible',

        // Typography
        fontFamily: cs.fontFamily,
        fontSize: cs.fontSize,
        fontWeight: cs.fontWeight,
        fontStyle: cs.fontStyle,
        lineHeight: cs.lineHeight,
        letterSpacing: cs.letterSpacing,
        textAlign: cs.textAlign,
        textTransform: cs.textTransform,
        textDecorationLine: cs.textDecorationLine,
        textDecorationColor: sanitizeColorString(cs.textDecorationColor),
        whiteSpace: cs.whiteSpace,
        wordBreak: cs.wordBreak,
        overflowWrap: cs.overflowWrap,
        verticalAlign: cs.verticalAlign,
        listStyleType: cs.listStyleType,
        listStylePosition: cs.listStylePosition
      };

      // Position offsets only when positioned
      if (cs.position !== 'static') {
        styles.top = cs.top;
        styles.right = cs.right;
        styles.bottom = cs.bottom;
        styles.left = cs.left;
      }

      // Copy per-side borders cleanly (avoids stray borders when borderStyle is none)
      const sides = ['Top', 'Right', 'Bottom', 'Left'] as const;
      for (const side of sides) {
        const bStyle = (cs as any)[`border${side}Style`];
        const bWidth = (cs as any)[`border${side}Width`];
        if (bStyle && bStyle !== 'none' && bWidth && bWidth !== '0px') {
          styles[`border${side}Style`] = bStyle;
          styles[`border${side}Width`] = bWidth;
          styles[`border${side}Color`] = sanitizeColorString((cs as any)[`border${side}Color`]);
        } else {
          styles[`border${side}Style`] = 'none';
          styles[`border${side}Width`] = '0px';
        }
      }

      if (cs.backgroundImage && cs.backgroundImage !== 'none') {
        styles.backgroundImage = sanitizeColorString(cs.backgroundImage);
        styles.backgroundSize = cs.backgroundSize;
        styles.backgroundPosition = cs.backgroundPosition;
        styles.backgroundRepeat = cs.backgroundRepeat;
      }

      if (cs.boxShadow && cs.boxShadow !== 'none') {
        styles.boxShadow = sanitizeColorString(cs.boxShadow);
      }

      // Copy explicit width/height ONLY where safe so inline text spans never suffer subpixel wrapping
      const tag = node.tagName.toLowerCase();
      const classStr = typeof node.className === 'string' ? node.className : '';
      const isEmptyVisualBox = node.childNodes.length === 0 && cs.display !== 'inline';
      const hasExplicitWidthClass = /\bw-(?:\d+|\[|full|px|1\/2|1\/3|2\/3|1\/4|3\/4)\b/.test(classStr);
      const hasExplicitHeightClass = /\bh-(?:\d+|\[|full|px)\b/.test(classStr);

      if (node === rootEl || tag === 'img' || tag === 'canvas' || tag === 'hr' || isEmptyVisualBox) {
        if (cs.width && cs.width !== 'auto') styles.width = cs.width;
        if (cs.height && cs.height !== 'auto') styles.height = cs.height;
      } else if (tag === 'table') {
        if (cs.width && cs.width !== 'auto') styles.width = cs.width;
      } else {
        if (hasExplicitWidthClass || node.style.width) {
          if (node.style.width) styles.width = node.style.width;
          else if (cs.width && cs.width !== 'auto') styles.width = cs.width;
        }
        if (hasExplicitHeightClass || node.style.height) {
          if (node.style.height) styles.height = node.style.height;
          else if (cs.height && cs.height !== 'auto') styles.height = cs.height;
        }
      }

      snapshots.set(snapId, { isSvg: false, styles });
    } catch {
      // ignore element snapshot failure safely
    }
  });

  return { snapshots, taggedElements };
};

export const prepareSafeHtml2CanvasCapture = (element: HTMLElement) => {
  const nativeGetComputedStyle = window.getComputedStyle;
  const liveCss = collectLiveDocumentCss();
  const { snapshots, taggedElements } = captureElementStyleSnapshots(element, nativeGetComputedStyle);

  const onclone = (clonedDoc: Document, clonedElement: HTMLElement) => {
    // 1. Wrap cloned document defaultView.getComputedStyle with modern color sanitizer
    if (clonedDoc.defaultView) {
      const origClonedGCS = clonedDoc.defaultView.getComputedStyle;
      clonedDoc.defaultView.getComputedStyle = function (elt: Element, pseudoElt?: string | null) {
        try {
          const orig = origClonedGCS.call(clonedDoc.defaultView, elt, pseudoElt);
          return createComputedStyleProxy(orig);
        } catch {
          return origClonedGCS.call(clonedDoc.defaultView, elt, pseudoElt);
        }
      };
    }

    // 2. Remove external <link rel="stylesheet"> in the cloned iframe so Chrome NEVER races,
    // fails CORS, or hits stale 404/HTML-fallback CSS URLs after a deployment
    clonedDoc.querySelectorAll('link[rel="stylesheet"]').forEach((linkEl) => {
      try {
        linkEl.remove();
      } catch {
        // ignore
      }
    });

    // 3. Sanitize any existing <style> tags within clonedDoc
    clonedDoc.querySelectorAll('style').forEach((styleEl) => {
      try {
        const css = styleEl.textContent || '';
        if (
          css.includes('oklch') ||
          css.includes('oklab') ||
          css.includes('color(') ||
          css.includes('color-mix')
        ) {
          styleEl.textContent = sanitizeColorString(css);
        }
      } catch {
        // ignore
      }
    });

    // 4. Inject synchronously collected live stylesheet + safe PDF base reset into clonedDoc.head
    try {
      const injectedStyle = clonedDoc.createElement('style');
      injectedStyle.setAttribute('data-pdf-inlined-css', 'true');
      injectedStyle.textContent = [
        '*, *::before, *::after { box-sizing: border-box; }',
        'html, body { margin: 0; padding: 0; background-color: #FFFFFF !important; }',
        liveCss
      ].join('\n');
      (clonedDoc.head || clonedDoc.documentElement).appendChild(injectedStyle);
    } catch {
      // ignore
    }

    // 5. Bake exact live-resolved computed styles onto every node in clonedElement
    if (clonedElement) {
      const clonedNodes: Element[] = [clonedElement, ...Array.from(clonedElement.querySelectorAll('*'))];
      clonedNodes.forEach((clonedNode) => {
        const snapId = clonedNode.getAttribute(PDF_SNAP_ATTR);
        if (!snapId) return;
        const snap = snapshots.get(snapId);
        if (!snap) return;

        try {
          if (clonedNode instanceof HTMLElement || clonedNode instanceof SVGElement) {
            const styleObj = (clonedNode as HTMLElement).style;
            if (styleObj) {
              for (const [prop, val] of Object.entries(snap.styles)) {
                if (val !== undefined && val !== '') {
                  (styleObj as any)[prop] = val;
                }
              }
            }
          }
        } catch {
          // ignore individual property errors
        }
      });
    }

    // 6. Sanitize any remaining inline modern colors across clonedDoc
    clonedDoc.querySelectorAll<HTMLElement>('*').forEach((el) => {
      try {
        if (!el.style) return;
        const colorKeys = [
          'color',
          'backgroundColor',
          'backgroundImage',
          'borderColor',
          'borderTopColor',
          'borderRightColor',
          'borderBottomColor',
          'borderLeftColor',
          'outlineColor',
          'boxShadow'
        ] as const;

        for (const k of colorKeys) {
          const val = (el.style as any)[k];
          if (
            typeof val === 'string' &&
            (val.includes('oklch') || val.includes('oklab') || val.includes('color(') || val.includes('color-mix'))
          ) {
            (el.style as any)[k] = sanitizeColorString(val);
          }
        }
      } catch {
        // ignore
      }
    });

    // 7. Guarantee cloned target and all ancestor nodes are fully visible
    let curr: HTMLElement | null = clonedElement;
    while (curr) {
      if (curr.style) {
        curr.style.opacity = '1';
        curr.style.visibility = 'visible';
      }
      curr = curr.parentElement;
    }
  };

  const cleanup = () => {
    taggedElements.forEach((el) => {
      try {
        el.removeAttribute(PDF_SNAP_ATTR);
      } catch {
        // ignore
      }
    });
  };

  return { onclone, cleanup };
};

export const safeHtml2Canvas = async (element: HTMLElement): Promise<HTMLCanvasElement> => {
  // Ensure web fonts have settled (with short ceiling so it never stalls offline)
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 350))]);
    } catch {
      // ignore
    }
  }

  const { onclone, cleanup } = prepareSafeHtml2CanvasCapture(element);

  try {
    return await withSafeComputedStyle(async () => {
      return await html2canvas(element, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#FFFFFF',
        windowWidth: Math.max(794, element.scrollWidth || 794),
        onclone
      });
    });
  } finally {
    cleanup();
  }
};

export const generatePrescriptionPDF = async (
  userName: string, 
  messages: Message[],
  patientData?: PatientPrescriptionData & { returnBlob?: boolean }
): Promise<Blob | void> => {
  const sanitize = (text: string) => {
    return (text || '')
      .replace(/[–—]/g, '-')
      .replace(/[^\x0A\x0D\x20-\x7E\xA0-\xFF\u0152\u0153\u0178]/g, '');
  };

  const rawUserName = patientData?.customPatientName || userName || 'Paciente';
  const sanitizedUserName = sanitize(rawUserName);

  const storeState = useStore.getState();
  const birthDateText = sanitize(patientData?.birthDate || storeState.userBirthDate || storeState.answers?.birthDate || 'Não informada');
  const cpfText = sanitize(patientData?.cpf || storeState.userCpf || storeState.answers?.cpf || 'Não informado');
  const emissionDateStr = patientData?.emissionDate || format(new Date(), 'dd/MM/yyyy');

  const rawDocSpec = patientData?.customDoctorSpecialty || "Clínico Geral • Medicina Canabinoide";
  const docName = patientData?.customDoctorName || "Dr. Guilherme Taveira Dias";
  const docCrm = patientData?.customDoctorCrm || "CRM/MT 17259";
  const docSpec = rawDocSpec.toLowerCase().includes('clínico geral') || rawDocSpec.toLowerCase().includes('clinico geral')
    ? rawDocSpec
    : `Clínico Geral • ${rawDocSpec}`;
  const docContactLine = "Tel: +55 65 3190-0629 • E-mail: guilhermetaveiradias@hotmail.com";
  const docAddressLine = "Primavera do Leste - MT • CEP 78850-000";

  // Check localStorage for saved prescription matching this patient if customItems are not directly provided
  let savedStoragePrescription: any = null;
  try {
    const rawSavedPresc = localStorage.getItem('mecura_saved_prescriptions_v2');
    if (rawSavedPresc) {
      const parsedPresc = JSON.parse(rawSavedPresc);
      const targetName = (sanitizedUserName || '').trim().toLowerCase();
      const candidateKeys = [
        (patientData as any)?.patientId ? `id:${String((patientData as any).patientId).toLowerCase().trim()}` : '',
        ((patientData as any)?.patientId || '').toLowerCase().trim(),
        targetName && targetName !== 'paciente' ? `name:${targetName}` : '',
        targetName && targetName !== 'paciente' ? targetName : ''
      ].filter(Boolean);

      for (const k of candidateKeys) {
        const cand = parsedPresc?.[k];
        if (cand && Array.isArray(cand.items) && cand.items.length > 0) {
          const cachedName = (cand.patientName || '').trim().toLowerCase();
          if (!cachedName || !targetName || targetName === 'paciente' || cachedName === targetName) {
            savedStoragePrescription = cand;
            break;
          }
        }
      }
    }
  } catch {
    // ignore storage errors
  }

  // Gather items from customItems, savedStoragePrescription, prescription/receita_previa messages, or product messages
  let itemsToRender: PrescriptionItemData[] = [];
  if (patientData?.customItems && patientData.customItems.length > 0) {
    itemsToRender = patientData.customItems;
  } else if (savedStoragePrescription?.items && savedStoragePrescription.items.length > 0) {
    itemsToRender = savedStoragePrescription.items;
  } else {
    // Check if there are prescription or receita_previa messages (use the latest one)
    const msgList = Array.isArray(messages) ? messages : [];
    const previaOrPrescMsgs = msgList.filter(
      m => (m.type === 'prescription' || m.type === 'receita_previa' || (m as any).prescriptionData?.items?.length) &&
           ((m.receitaPreviaData?.items && m.receitaPreviaData.items.length > 0) || ((m as any).prescriptionData?.items && (m as any).prescriptionData.items.length > 0))
    );
    const latestPrescMsg = previaOrPrescMsgs.length > 0 ? previaOrPrescMsgs[previaOrPrescMsgs.length - 1] : null;
    const msgItems = latestPrescMsg?.receitaPreviaData?.items || (latestPrescMsg as any)?.prescriptionData?.items;

    if (msgItems && Array.isArray(msgItems) && msgItems.length > 0) {
      msgItems.forEach((it: any) => {
        const itemOrigin = it.origin || (isNationalProduct(it as any) ? 'Nacional' : 'Importado');
        itemsToRender.push({
          name: it.name,
          brand: it.brand,
          origin: itemOrigin,
          dosage: Array.isArray(it.dosage) ? it.dosage : [String(it.dosage || '')],
          description: it.description,
          activeIngredients: it.activeIngredients,
          concentration: it.concentration,
          pharmaceuticalForm: it.pharmaceuticalForm,
          quantity: it.quantity,
          administrationRoute: it.administrationRoute,
          posologyHeader: it.posologyHeader
        });
      });
    } else {
      msgList.forEach(m => {
        if (m.type === 'product' && m.productData) {
          const itemOrigin = m.productData.origin || (isNationalProduct(m.productData as any) ? 'Nacional' : 'Importado');
          itemsToRender.push({
            name: m.productData.name,
            brand: m.productData.brand,
            origin: itemOrigin,
            dosage: Array.isArray(m.productData.dosage) ? m.productData.dosage : typeof (m.productData.dosage as any) === 'string' ? String(m.productData.dosage).split('\n').filter(Boolean) : [m.productData.dosage ? String(m.productData.dosage) : 'Tomar conforme orientação médica.'],
            description: m.productData.description,
            activeIngredients: m.productData.activeIngredients,
            concentration: m.productData.concentration,
            pharmaceuticalForm: m.productData.pharmaceuticalForm,
            quantity: m.productData.quantity,
            administrationRoute: m.productData.administrationRoute
          });
        }
      });
    }
  }

  const defaultClinicalNotes = `• Manter o frasco ao abrigo de luz e calor excessivo. Uso contínuo sob titulação gradual.
• Administrar com alimentos gordurosos (preferência, não obrigatório) - podendo aumentar em até 5x a absorção.
• Se observado sonolência durante o dia após a administração do medicamento, reduzir em 1/3 a dose da manhã e à noite permanecer normal conforme a prescrição.
• Preferencialmente tomar canabidiol 2 horas antes ou depois do uso de medicamentos contínuos.`;

  const msgListForNotes = Array.isArray(messages) ? messages : [];
  const latestPrescNotesFromMsg = [...msgListForNotes]
    .reverse()
    .find(m => (m.type === 'prescription' || m.type === 'receita_previa') && m.receitaPreviaData?.notes)?.receitaPreviaData?.notes;

  const customNotesText = patientData?.customNotes !== undefined
    ? patientData.customNotes
    : (savedStoragePrescription?.notes ||
       msgListForNotes.filter(m => m.type === 'prescription_notes' && m.text).map(m => m.text).join('\n\n') ||
       latestPrescNotesFromMsg ||
       defaultClinicalNotes);

  const nationalItems = itemsToRender.filter(isNationalProduct);
  const importedItems = itemsToRender.filter(item => !isNationalProduct(item));

  const hasNational = nationalItems.length > 0;
  const hasImported = importedItems.length > 0;
  const hasNotes = Boolean(customNotesText && customNotesText.trim());

  interface PrescriptionPageData {
    guideTitle: string;
    guideSubtitle: string;
    badge: string;
    pageNumber: number;
    totalPages: number;
    items: PrescriptionItemData[];
    itemStartIndex: number;
    notesText?: string;
    isCompactGuide: boolean;
    isDenseGuide: boolean;
  }

  const renderPrescriptionItemCard = (
    item: PrescriptionItemData,
    displayIndex: number,
    isDense: boolean,
    isCompact: boolean,
    key: string | number,
    measureAttr?: { [k: string]: any }
  ) => {
    const enriched = enrichMedicationDetails(item.name, item.brand, item.origin, item.type);
    const isGummy = /goma|gumm|comest[íi]vel|mastig[áa]vel/i.test(item.name || item.type || '');
    const isFlower = /flor|in natura/i.test(item.name || item.type || '');
    const isNational = isNationalProduct(item);
    const activeIng = (item.activeIngredients !== undefined && item.activeIngredients !== null && item.activeIngredients !== '') ? item.activeIngredients : enriched.activeIngredients;
    const concentration = (item.concentration !== undefined && item.concentration !== null && item.concentration !== '') ? item.concentration : enriched.concentration;
    const pharmForm = isGummy ? (item.pharmaceuticalForm && !/solução/i.test(item.pharmaceuticalForm) ? item.pharmaceuticalForm : 'Gomas Mastigáveis Veganas') : (item.pharmaceuticalForm || enriched.pharmaceuticalForm);
    const quantity = isGummy ? (item.quantity && !/frasco/i.test(item.quantity) ? item.quantity : '01 Pote com 20 a 30 gomas') : (item.quantity || enriched.quantity);
    const admRoute = isGummy ? 'Via Oral' : (item.administrationRoute || enriched.administrationRoute);

    let dosageLines = item.dosage;
    if (isGummy) {
      dosageLines = dosageLines.map(d => {
        if (/sublingual|gota|pingar/i.test(d)) {
          return 'Mastigar 1/2 a 1 goma ao final da tarde ou 1 hora antes de dormir (via oral). Não engolir inteira.';
        }
        return d;
      });
    }

    const isSyringeOrMl = /seringa|marcação de ml|via oral sublingual 0|em ml/i.test(`${pharmForm} ${item.name} ${admRoute} ${dosageLines.join(' ')}`);
    const posologyHeader = item.posologyHeader !== undefined
      ? (item.posologyHeader.trim() ? item.posologyHeader.trim() : 'Posologia e Modo de Uso:')
      : ((isGummy || isFlower || isSyringeOrMl)
          ? 'Posologia e Modo de Uso:'
          : 'Posologia e Modo de Uso (Aproximadamente 25 gotas por mL):');

    const cleanedDosageLines = dosageLines.filter(d => {
      const trimmed = d.trim();
      if (!trimmed) return false;
      if (posologyHeader.includes('25 gotas') && /^Aproximadamente 25 gotas por mL\.?$/i.test(trimmed)) return false;
      if (/^Posologia e Modo de Uso:\s*Aproximadamente 25 gotas por mL\.?$/i.test(trimmed)) return false;
      return true;
    });
    const linesToRender = cleanedDosageLines.length > 0 ? cleanedDosageLines : dosageLines;

    return (
      <div
        key={key}
        {...(measureAttr || {})}
        className={
          isDense
            ? "bg-[#F8FAFC] border border-[#E2E8F0] rounded px-2 py-1"
            : isCompact
              ? "bg-[#F8FAFC] border border-[#E2E8F0] rounded px-2.5 py-1.5"
              : "bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
        }
      >
        <div className="flex items-baseline justify-between mb-0.5 gap-2">
          <span className={`font-bold text-[#0F172A] m-0 ${isDense ? 'text-[9.5px]' : isCompact ? 'text-[10.5px]' : 'text-[11.5px]'}`}>
            {displayIndex}. {item.name}
          </span>
          <span className={`bg-[#EEF2F6] text-[#334155] font-bold px-1.5 py-0.5 rounded border border-[#CBD5E1] m-0 shrink-0 ${isDense ? 'text-[7px]' : isCompact ? 'text-[7.5px]' : 'text-[8px]'}`}>
            {item.brand || enriched.brand} • {isNational ? 'Nacional (Associação)' : 'Importado (Anvisa RDC 660)'}
          </span>
        </div>

        <div className={`pl-1 mb-0.5 space-y-0 text-[#475569] leading-tight ${isDense ? 'text-[7.5px]' : isCompact ? 'text-[8px]' : 'text-[8.5px]'}`}>
          <p className="m-0"><span className="font-semibold text-[#1E293B]">Princípio Ativo:</span> {activeIng}</p>
          {concentration && (
            <p className="m-0"><span className="font-semibold text-[#1E293B]">Composição / Concentração:</span> {concentration}</p>
          )}
          <p className="m-0"><span className="font-semibold text-[#1E293B]">Apresentação & Via:</span> {pharmForm} • Qtd: {quantity} • {admRoute}</p>
        </div>

        <div className={`pl-1 space-y-0 text-[#334155] ${isDense ? 'text-[7.5px]' : isCompact ? 'text-[8px]' : 'text-[8.5px]'}`}>
          <span className={`font-semibold text-[#1E293B] block ${isDense ? 'text-[7.5px]' : isCompact ? 'text-[8.5px]' : 'text-[9px]'}`}>{posologyHeader}</span>
          {linesToRender.map((d, dIdx) => (
            <p key={dIdx} className="m-0 leading-tight">• {d}</p>
          ))}
        </div>
      </div>
    );
  };

  const renderNotesBlock = (notesText: string, isDense: boolean, isCompact: boolean) => (
    <div className={`bg-[#F8FAFC] border-l-2 border-[#1E1B4B] rounded-r ${isDense ? 'p-1.5 text-[7.5px] mt-1' : isCompact ? 'p-2 text-[8px] mt-1.5' : 'p-2.5 text-[8.5px] mt-2'} text-[#334155]`}>
      <span className={`font-bold block uppercase text-[#1E1B4B] mb-0.5 ${isDense ? 'text-[8px]' : isCompact ? 'text-[8.5px]' : 'text-[9px]'}`}>
        Orientações Farmacológicas e Clínicas
      </span>
      <div className="flex flex-col gap-0.5">
        {notesText.split('\n').map((p, i) => p.trim() ? (
          <p key={i} className="leading-tight m-0" dangerouslySetInnerHTML={{ __html: p }} />
        ) : null)}
      </div>
    </div>
  );

  const renderDispensacaoBlock = (isNationalGuide: boolean, isCompact: boolean) => (
    <div className={`bg-[#F8FAFC] border border-[#E2E8F0] rounded-md ${isCompact ? 'p-2 mt-1.5 text-[8px]' : 'p-2.5 mt-2 text-[8.5px]'} text-[#475569] leading-snug`}>
      <span className="font-bold block text-[8.5px] uppercase text-[#1E1B4B] mb-0.5">
        {isNationalGuide
          ? 'Dispensação Associativa & Conformidade Farmacoterapêutica (Brasil)'
          : 'Autorização de Importação Excepcional & Conformidade Sanitária (RDC Anvisa nº 660/2022)'}
      </span>
      <p className="m-0">
        {isNationalGuide
          ? '• Prescrição médica oficial destinada à dispensação exclusiva junto a Associações de Pacientes legalmente constituídas no território nacional.'
          : '• Prescrição médica oficial habilitada para importação excepcional de produtos derivados de Cannabis por pessoa física para uso próprio sob fiscalização da ANVISA (RDC nº 660/2022).'}
      </p>
      <p className="m-0">
        • Tratamento individualizado de uso contínuo sob estrita supervisão médica. Manter o produto em sua embalagem original ao abrigo de luz e calor.
      </p>
    </div>
  );

  const renderPrescriptionSignatureBlock = () => (
    <div className="pt-2 border-t border-[#E2E8F0] flex justify-between items-end shrink-0 w-full">
      <div className="text-[8px] text-[#64748B] space-y-0.5">
        <p className="m-0 font-bold text-[#1E1B4B] text-[8.5px]">Validade Legal em Todo o Território Nacional</p>
        <p className="m-0">Data de Emissão: <strong>{emissionDateStr}</strong> • Local: <strong>{docAddressLine}</strong></p>
        <p className="m-0 text-[#475569] font-medium">{docContactLine}</p>
        <p className="text-[7.5px] text-[#94A3B8] m-0">Conforme RDC Anvisa nº 327/2019 e RDC nº 660/2022 • CFM</p>
      </div>

      <div className="flex items-end gap-3">
        <div style={{ border: '1px solid #A7F3D0', backgroundColor: '#ECFDF5', borderRadius: '4px', padding: '3px 6px', textAlign: 'left' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            <div style={{ width: '18px', height: '18px', borderRadius: '3px', backgroundColor: '#059669', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '7.5px', flexShrink: 0 }}>
              ICP
            </div>
            <div>
              <p style={{ fontSize: '7.5px', fontWeight: 'bold', color: '#065F46', lineHeight: 1, margin: 0 }}>Documento Assinado Digitalmente</p>
              <p style={{ fontSize: '7px', color: '#047857', fontFamily: 'monospace', lineHeight: 1, margin: '2px 0 0 0' }}>Padrão ICP-Brasil • Validade Jurídica</p>
            </div>
          </div>
        </div>

        <div className="text-center w-56">
          <div className="border-b border-[#94A3B8] mb-1" style={{ height: '0px' }} />
          <p className="text-[10.5px] font-bold text-[#0F172A] m-0" style={{ lineHeight: '1.2' }}>{docName}</p>
          <p className="text-[8.5px] text-[#475569] font-semibold m-0" style={{ marginTop: '1px', lineHeight: '1.2' }}>{formatDoctorCrmLine(docCrm, 'Clínico Geral')}</p>
          <p className="text-[7.5px] text-[#64748B] m-0" style={{ marginTop: '1px', lineHeight: '1.15' }}>+55 65 3190-0629 • guilhermetaveiradias@hotmail.com</p>
        </div>
      </div>
    </div>
  );

  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.width = '794px';
  container.style.zIndex = '-9999';
  container.style.opacity = '1';
  container.style.pointerEvents = 'none';
  document.body.appendChild(container);

  const root = createRoot(container);

  try {
    interface GuideGroupSpec {
      items: PrescriptionItemData[];
      guideTitle: string;
      subtitleBase: string;
      badgeBase: string;
    }

    const guideGroups: GuideGroupSpec[] = [];
    if (hasNational && hasImported) {
      guideGroups.push({
        items: nationalItems,
        guideTitle: "RECEITA MÉDICA",
        subtitleBase: "GUIA 1: PRODUTOS NACIONAIS (ASSOCIAÇÃO BRASILEIRA)",
        badgeBase: "Guia 1 - Nacional"
      });
      guideGroups.push({
        items: importedItems,
        guideTitle: "RECEITA MÉDICA",
        subtitleBase: "GUIA 2: PRODUTOS IMPORTADOS (ANVISA RDC 660)",
        badgeBase: "Guia 2 - Importado"
      });
    } else if (hasNational) {
      guideGroups.push({
        items: nationalItems,
        guideTitle: "RECEITA MÉDICA",
        subtitleBase: "PRODUTOS NACIONAIS / ASSOCIAÇÃO BRASILEIRA",
        badgeBase: "Guia Única - Nacional"
      });
    } else if (hasImported) {
      guideGroups.push({
        items: importedItems,
        guideTitle: "RECEITA MÉDICA",
        subtitleBase: "PRODUTOS IMPORTADOS / ANVISA (RDC 660)",
        badgeBase: "Guia Única - Importado"
      });
    } else {
      guideGroups.push({
        items: itemsToRender,
        guideTitle: "RECEITA MÉDICA",
        subtitleBase: "RECEITUÁRIO MÉDICO ESPECIALIZADO",
        badgeBase: "Guia de Prescrição"
      });
    }

    // PASS 1: Measure DOM heights of header chrome, full footer, notes, and each guide's items in normal/compact/dense modes
    const MeasureRxComponent = () => (
      <div
        style={{
          fontFamily: 'ui-sans-serif, system-ui, sans-serif',
          width: '794px',
          padding: '15px 36px 17px 36px',
          boxSizing: 'border-box',
          backgroundColor: '#FFFFFF',
          color: '#111827'
        }}
      >
        <div id="rx-measure-chrome" style={{ overflow: 'hidden' }}>
          <div className="flex items-center justify-between pb-1 mb-1.5 border-b border-slate-100">
            <span className="text-[9.5px] text-[#64748B] font-semibold">Documento Médico Oficial MECURA • Página 1 de 1</span>
            <span className="bg-[#F3E8FF] text-[#581C87] border border-[#D8B4FE] font-bold text-[9px] px-2.5 py-0.5 rounded-full uppercase tracking-wider">Guia</span>
          </div>
          <div className="flex items-start justify-between border-b-2 border-[#1E1B4B] pb-2 mb-1.5">
            <div>
              <h2 className="text-xl font-black text-[#1E1B4B] tracking-tight m-0 leading-none mb-1">MECURA</h2>
              <p className="text-[9px] text-[#059669] font-bold tracking-wider uppercase m-0 leading-none">CENTRO INTEGRADO DE MEDICINA CANABINOIDE</p>
            </div>
            <div className="text-right">
              <h3 className="text-xs font-bold text-[#1E1B4B] m-0">{docName}</h3>
              <p className="text-[9.5px] text-[#475569] font-semibold m-0">{formatDoctorCrmLine(docCrm, docSpec)}</p>
              <p className="text-[8px] text-[#64748B] m-0">{docContactLine}</p>
              <p className="text-[8px] text-[#64748B] m-0">{docAddressLine}</p>
            </div>
          </div>
          <div className="text-center my-1">
            <h1 className="text-sm font-bold text-[#1E1B4B] uppercase tracking-widest m-0 leading-tight">RECEITA MÉDICA</h1>
            <p className="text-[10px] font-bold text-[#059669] tracking-wider uppercase mt-0.5 m-0">SUBTÍTULO</p>
            <div className="w-12 h-0.5 bg-[#059669] mx-auto mt-0.5 mb-1" />
          </div>
          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-md px-3 py-1 mb-1.5 flex justify-between items-center">
            <div>
              <span className="text-[#64748B] block text-[8px] uppercase font-bold leading-none mb-0.5">Paciente</span>
              <span className="font-bold text-[#0F172A] text-xs leading-none">{sanitizedUserName}</span>
            </div>
            <div className="text-right">
              <span className="text-[#64748B] block text-[8px] uppercase font-bold leading-none mb-0.5">CPF / Nasc. • Emissão</span>
              <span className="font-semibold text-[#334155] text-[10px] leading-none">{cpfText} • {birthDateText} • {emissionDateStr}</span>
            </div>
          </div>
        </div>

        <div id="rx-measure-full-footer" style={{ overflow: 'hidden', paddingTop: '8px' }}>
          <div className="space-y-1.5">
            {renderPrescriptionSignatureBlock()}
            <div className="pt-1 border-t border-slate-100 flex items-center justify-between text-[7.5px] text-[#94A3B8] font-medium">
              <span>MECURA • Primavera do Leste - MT (CEP 78850-000)</span>
              <span>Paciente: {sanitizedUserName} • CPF: {cpfText}</span>
              <span>Receituário Oficial • Folha 1 de 1</span>
            </div>
          </div>
        </div>

        <div id="rx-measure-dispensacao" style={{ overflow: 'hidden' }}>{renderDispensacaoBlock(true, false)}</div>
        <div id="rx-measure-notes-dense" style={{ overflow: 'hidden' }}>{hasNotes ? renderNotesBlock(customNotesText, true, true) : null}</div>
        <div id="rx-measure-notes-compact" style={{ overflow: 'hidden' }}>{hasNotes ? renderNotesBlock(customNotesText, false, true) : null}</div>
        <div id="rx-measure-notes-normal" style={{ overflow: 'hidden' }}>{hasNotes ? renderNotesBlock(customNotesText, false, false) : null}</div>

        {guideGroups.map((g, gIdx) => (
          <div key={gIdx}>
            {g.items.map((it, iIdx) => (
              <React.Fragment key={`m-frag-${gIdx}-${iIdx}`}>
                {renderPrescriptionItemCard(it, iIdx + 1, false, false, `m-norm-${gIdx}-${iIdx}`, {
                  'data-rx-mode': 'normal',
                  'data-rx-group': gIdx,
                  'data-rx-idx': iIdx
                })}
                {renderPrescriptionItemCard(it, iIdx + 1, false, true, `m-comp-${gIdx}-${iIdx}`, {
                  'data-rx-mode': 'compact',
                  'data-rx-group': gIdx,
                  'data-rx-idx': iIdx
                })}
                {renderPrescriptionItemCard(it, iIdx + 1, true, true, `m-dense-${gIdx}-${iIdx}`, {
                  'data-rx-mode': 'dense',
                  'data-rx-group': gIdx,
                  'data-rx-idx': iIdx
                })}
              </React.Fragment>
            ))}
          </div>
        ))}
      </div>
    );

    root.render(<MeasureRxComponent />);
    await new Promise(resolve => setTimeout(resolve, 200));

    const chromeH = container.querySelector<HTMLElement>('#rx-measure-chrome')?.offsetHeight || 190;
    const fullFooterH = container.querySelector<HTMLElement>('#rx-measure-full-footer')?.offsetHeight || 105;
    const dispensacaoH = container.querySelector<HTMLElement>('#rx-measure-dispensacao')?.offsetHeight || 68;
    const notesDenseH = hasNotes ? (container.querySelector<HTMLElement>('#rx-measure-notes-dense')?.offsetHeight || 72) : 0;
    const notesCompactH = hasNotes ? (container.querySelector<HTMLElement>('#rx-measure-notes-compact')?.offsetHeight || 78) : 0;
    const notesNormalH = hasNotes ? (container.querySelector<HTMLElement>('#rx-measure-notes-normal')?.offsetHeight || 86) : 0;

    // Total A4 height = 1123px; top+bottom padding = 32px; safety margin above footer = 28px
    const RX_PAGE_INNER_H = 1123 - 32;
    const SAFETY_MARGIN_PX = 28;
    const maxContentH = RX_PAGE_INNER_H - chromeH - fullFooterH - SAFETY_MARGIN_PX;

    const allPagesToRender: PrescriptionPageData[] = [];

    guideGroups.forEach((group, gIdx) => {
      const gItems = group.items;
      if (gItems.length === 0) return;

      const heightsByMode: Record<'normal' | 'compact' | 'dense', number[]> = {
        normal: [],
        compact: [],
        dense: []
      };

      gItems.forEach((_, iIdx) => {
        const normEl = container.querySelector<HTMLElement>(`[data-rx-mode="normal"][data-rx-group="${gIdx}"][data-rx-idx="${iIdx}"]`);
        const compEl = container.querySelector<HTMLElement>(`[data-rx-mode="compact"][data-rx-group="${gIdx}"][data-rx-idx="${iIdx}"]`);
        const denseEl = container.querySelector<HTMLElement>(`[data-rx-mode="dense"][data-rx-group="${gIdx}"][data-rx-idx="${iIdx}"]`);
        heightsByMode.normal.push(normEl?.offsetHeight || 115);
        heightsByMode.compact.push(compEl?.offsetHeight || 100);
        heightsByMode.dense.push(denseEl?.offsetHeight || 90);
      });

      const getChunkRequiredHeight = (indices: number[], includeNotes: boolean): number => {
        const count = indices.length;
        const isDense = count >= 5;
        const isCompact = count >= 4;
        const mode: 'normal' | 'compact' | 'dense' = isDense ? 'dense' : isCompact ? 'compact' : 'normal';
        const gap = isDense ? 4 : isCompact ? 5 : 8;
        const itemsHeight = indices.reduce((sum, idx, i) => sum + heightsByMode[mode][idx] + (i > 0 ? gap : 0), 0);
        const notesHeight = (includeNotes && hasNotes)
          ? ((isDense ? notesDenseH : isCompact ? notesCompactH : notesNormalH) + 6)
          : 0;
        return itemsHeight + notesHeight;
      };

      const allIndices = gItems.map((_, i) => i);

      // Fit on 1 single page ONLY if <= 5 items AND exact measured height (items + notes) fits within maxContentH
      if (gItems.length <= 5 && getChunkRequiredHeight(allIndices, true) <= maxContentH) {
        allPagesToRender.push({
          guideTitle: group.guideTitle,
          guideSubtitle: group.subtitleBase,
          badge: group.badgeBase,
          pageNumber: 0,
          totalPages: 0,
          items: gItems,
          itemStartIndex: 0,
          notesText: hasNotes ? customNotesText : undefined,
          isCompactGuide: gItems.length >= 4,
          isDenseGuide: gItems.length >= 5
        });
      } else {
        // Pack items across multiple pages with guaranteed room for notes & signature on the final page
        const indexChunks: number[][] = [];
        let cursor = 0;

        while (cursor < gItems.length) {
          const remaining = allIndices.slice(cursor);

          // Check if all remaining items + notes fit comfortably on a single final page
          if (remaining.length <= 5 && getChunkRequiredHeight(remaining, true) <= maxContentH) {
            indexChunks.push(remaining);
            break;
          }

          const currentChunk: number[] = [];
          while (cursor < gItems.length && currentChunk.length < 5) {
            const candidate = [...currentChunk, cursor];
            const wouldBeLastPage = cursor === gItems.length - 1;
            const reqH = getChunkRequiredHeight(candidate, wouldBeLastPage);

            if (currentChunk.length > 0 && reqH > maxContentH) {
              break;
            }
            currentChunk.push(cursor);
            cursor++;
          }
          indexChunks.push(currentChunk);
        }

        // Extra safety check: if the last chunk + notes still exceeds maxContentH, move trailing item(s) to a new page
        if (hasNotes && indexChunks.length > 0) {
          const lastChunk = indexChunks[indexChunks.length - 1];
          if (lastChunk.length > 1 && getChunkRequiredHeight(lastChunk, true) > maxContentH) {
            const movedIndices: number[] = [];
            while (lastChunk.length > 1 && getChunkRequiredHeight(lastChunk, false) > maxContentH - notesNormalH) {
              movedIndices.unshift(lastChunk.pop()!);
            }
            if (movedIndices.length === 0 && getChunkRequiredHeight(lastChunk, true) > maxContentH) {
              movedIndices.unshift(lastChunk.pop()!);
            }
            if (movedIndices.length > 0) {
              indexChunks.push(movedIndices);
            }
          }
        }

        let startIdx = 0;
        indexChunks.forEach((idxChunk, chunkIdx) => {
          const chunk = idxChunk.map(i => gItems[i]);
          const isLast = chunkIdx === indexChunks.length - 1;
          const subtitle = indexChunks.length > 1
            ? `${group.subtitleBase} (PARTE ${chunkIdx + 1} DE ${indexChunks.length})`
            : group.subtitleBase;
          const badge = indexChunks.length > 1
            ? `${group.badgeBase} • Pág ${chunkIdx + 1}/${indexChunks.length}`
            : group.badgeBase;

          allPagesToRender.push({
            guideTitle: group.guideTitle,
            guideSubtitle: subtitle,
            badge,
            pageNumber: 0,
            totalPages: 0,
            items: chunk,
            itemStartIndex: startIdx,
            notesText: isLast && hasNotes ? customNotesText : undefined,
            isCompactGuide: chunk.length >= 4,
            isDenseGuide: chunk.length >= 5
          });
          startIdx += chunk.length;
        });
      }
    });

    const totalDocPages = allPagesToRender.length;
    allPagesToRender.forEach((page, idx) => {
      page.pageNumber = idx + 1;
      page.totalPages = totalDocPages;
    });

    // PASS 2: Render Final Prescription Pages
    const PdfComponent = () => {
      return (
        <div className="flex flex-col items-center" style={{ fontFamily: "ui-sans-serif, system-ui, sans-serif", width: "794px", backgroundColor: "#F8FAFC" }}>
          {allPagesToRender.map((page, pIdx) => {
            const isDense = page.isDenseGuide;
            const isCompact = page.isCompactGuide;
            const isNationalGuide = page.badge.toLowerCase().includes('nacional') || (page.items[0] ? isNationalProduct(page.items[0]) : true);

            return (
              <div
                key={pIdx}
                className="prescription-pdf-page relative box-border flex flex-col justify-between"
                style={{
                  width: "794px",
                  height: "1123px",
                  maxHeight: "1123px",
                  padding: isDense ? "14px 36px 16px 36px" : isCompact ? "15px 36px 16px 36px" : "16px 38px 18px 38px",
                  backgroundColor: "#FFFFFF",
                  color: "#111827",
                  boxSizing: "border-box",
                  overflow: "hidden"
                }}
              >
                <div className="flex-1 flex flex-col justify-start min-h-0 overflow-hidden pb-2">
                  {/* Top Bar with Page Indicator & Guide Badge */}
                  <div className="flex items-center justify-between pb-1 mb-1.5 border-b border-slate-100 shrink-0">
                    <span className="text-[9.5px] text-[#64748B] font-semibold">
                      Documento Médico Oficial MECURA • Página {page.pageNumber} de {page.totalPages}
                    </span>
                    <span className="bg-[#F3E8FF] text-[#581C87] border border-[#D8B4FE] font-bold text-[9px] px-2.5 py-0.5 rounded-full uppercase tracking-wider shadow-sm">
                      {page.badge}
                    </span>
                  </div>

                  {/* Header */}
                  <div className="flex items-start justify-between border-b-2 border-[#1E1B4B] pb-2 mb-1.5 shrink-0">
                    <div>
                      <h2 className="text-xl font-black text-[#1E1B4B] tracking-tight m-0 leading-none mb-1">MECURA</h2>
                      <p className="text-[9px] text-[#059669] font-bold tracking-wider uppercase m-0 leading-none">
                        CENTRO INTEGRADO DE MEDICINA CANABINOIDE
                      </p>
                    </div>
                    <div className="text-right">
                      <h3 className="text-xs font-bold text-[#1E1B4B] m-0" style={{ lineHeight: '1.25' }}>{docName}</h3>
                      <p className="text-[9.5px] text-[#475569] font-semibold m-0" style={{ marginTop: '1px', lineHeight: '1.2' }}>{formatDoctorCrmLine(docCrm, docSpec)}</p>
                      <p className="text-[8px] text-[#64748B] m-0" style={{ marginTop: '1px', lineHeight: '1.15' }}>{docContactLine}</p>
                      <p className="text-[8px] text-[#64748B] m-0" style={{ marginTop: '1px', lineHeight: '1.15' }}>{docAddressLine}</p>
                    </div>
                  </div>

                  {/* Title & Subtitle */}
                  <div className="text-center my-1 shrink-0">
                    <h1 className="text-sm font-bold text-[#1E1B4B] uppercase tracking-widest m-0 leading-tight">
                      {page.guideTitle}
                    </h1>
                    <p className="text-[10px] font-bold text-[#059669] tracking-wider uppercase mt-0.5 m-0">
                      {page.guideSubtitle}
                    </p>
                    <div className="w-12 h-0.5 bg-[#059669] mx-auto mt-0.5 mb-1" />
                  </div>

                  {/* Patient Info Box */}
                  <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-md px-3 py-1 mb-1.5 flex justify-between items-center shrink-0">
                    <div>
                      <span className="text-[#64748B] block text-[8px] uppercase font-bold leading-none mb-0.5">Paciente</span>
                      <span className="font-bold text-[#0F172A] text-xs leading-none">{sanitizedUserName}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[#64748B] block text-[8px] uppercase font-bold leading-none mb-0.5">CPF / Nasc. • Emissão</span>
                      <span className="font-semibold text-[#334155] text-[10px] leading-none">{cpfText} • {birthDateText} • {emissionDateStr}</span>
                    </div>
                  </div>

                  {/* Items List for this page */}
                  {page.items.length > 0 && (
                    <div className="flex flex-col" style={{ gap: isDense ? '4px' : isCompact ? '5px' : '8px' }}>
                      {page.items.map((item, idx) =>
                        renderPrescriptionItemCard(
                          item,
                          page.itemStartIndex + idx + 1,
                          isDense,
                          isCompact,
                          `${page.pageNumber}-item-${idx}`
                        )
                      )}
                    </div>
                  )}

                  {/* Clinical Notes block */}
                  {page.notesText && renderNotesBlock(page.notesText, isDense, isCompact)}

                  {/* Dispensação & Regulatory box when <= 2 items (or <= 3 without notes) so the signature is never clipped */}
                  {(page.items.length <= 2 || (page.items.length === 3 && !page.notesText && dispensacaoH < 80)) && renderDispensacaoBlock(isNationalGuide, isCompact)}
                </div>

                {/* Rodapé Oficial Fixado no Fluxo Final da Folha (Sem sobreposição absoluta) */}
                <div className="shrink-0 mt-auto pt-2 space-y-1.5 bg-white">
                  {renderPrescriptionSignatureBlock()}

                  {/* Slim Institutional Rodapé anchored at the very bottom */}
                  <div className="pt-1 border-t border-slate-100 flex items-center justify-between text-[7.5px] text-[#94A3B8] font-medium">
                    <span>MECURA • Primavera do Leste - MT (CEP 78850-000)</span>
                    <span>Paciente: {sanitizedUserName} • CPF: {cpfText}</span>
                    <span>Receituário Oficial • Folha {page.pageNumber} de {page.totalPages}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      );
    };

    root.render(<PdfComponent />);
    await new Promise(resolve => setTimeout(resolve, 600));

    const pageElements = container.querySelectorAll<HTMLElement>('.prescription-pdf-page');
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });

    if (pageElements.length > 0) {
      for (let i = 0; i < pageElements.length; i++) {
        const pageEl = pageElements[i];
        const canvas = await safeHtml2Canvas(pageEl);
        const imgData = canvas.toDataURL('image/jpeg', 0.82);
        if (i > 0) {
          pdf.addPage('a4', 'portrait');
        }
        pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      }
    }

    const filename = `Receita_Medica_${sanitizedUserName.replace(/\s+/g, '_')}.pdf`;
    const resultBlob = pdf.output('blob');
    if (!patientData?.returnBlob) {
      await deliverPdfBlob(resultBlob, filename);
    }
    return resultBlob;
  } finally {
    root.unmount();
    if (container.parentNode) {
      document.body.removeChild(container);
    }
  }
};



export const generateMedicalReportPDF = async (userName: string, messages?: any, patientData?: any) => {
  const sanitize = (text: string) => {
    return (text || '').replace(/[–—]/g, '-').replace(/[^\x0A\x0D\x20-\x7E\xA0-\xFF\u0152\u0153\u0178]/g, '');
  };

  const rawUserName = patientData?.customPatientName || userName || 'Paciente';
  const sanitizedUserName = sanitize(rawUserName);
  
  const birthDateText = sanitize(patientData?.birthDate || 'Não informada');
  const cpfText = sanitize(patientData?.cpf || 'Não informado');
  const emissionDateStr = patientData?.emissionDate || format(new Date(), 'dd/MM/yyyy');
  
  const rawDocSpec = patientData?.customDoctorSpecialty || "Clínico Geral • Medicina Canabinoide";
  const docName = patientData?.customDoctorName || "Dr. Guilherme Taveira Dias";
  const docCrm = patientData?.customDoctorCrm || "CRM/MT 17259";
  const docSpec = rawDocSpec.toLowerCase().includes('clínico geral') || rawDocSpec.toLowerCase().includes('clinico geral')
    ? rawDocSpec
    : `Clínico Geral • ${rawDocSpec}`;
  const docContactLine = "Tel: +55 65 3190-0629 • E-mail: guilhermetaveiradias@hotmail.com";
  const docAddressLine = "Primavera do Leste - MT • CEP 78850-000";

  const isEvolutivo = Boolean(
    (patientData?.reportType === 'evolutivo' ||
     patientData?.docType === 'laudo_evolutivo' ||
     patientData?.isEvolutivo === true) &&
    patientData?.reportType !== 'inicial' &&
    patientData?.docType !== 'laudo_inicial' &&
    patientData?.isEvolutivo !== false
  );

  // Fallback to saved report in localStorage ONLY if it strictly matches this patient
  let savedStorageReport: any = null;
  try {
    const rawSaved = localStorage.getItem('mecura_saved_reports_v2');
    if (rawSaved) {
      const parsed = JSON.parse(rawSaved);
      const reportKeyType = isEvolutivo ? 'evolutivo' : 'inicial';
      const candidateKeys = [
        patientData?.patientId ? `id:${String(patientData.patientId).toLowerCase().trim()}` : '',
        (patientData?.patientId || '').toLowerCase().trim(),
        sanitizedUserName && sanitizedUserName.toLowerCase() !== 'paciente' ? `name:${sanitizedUserName.toLowerCase().trim()}` : '',
        sanitizedUserName && sanitizedUserName.toLowerCase() !== 'paciente' ? sanitizedUserName.toLowerCase().trim() : ''
      ].filter(Boolean);
      for (const k of candidateKeys) {
        const candidateReport = parsed?.[k]?.[reportKeyType];
        if (candidateReport) {
          // Verify that the cached report does not belong to a different patient name
          const cachedName = (candidateReport.patientName || '').trim().toLowerCase();
          const targetName = (sanitizedUserName || '').trim().toLowerCase();
          if (!cachedName || !targetName || targetName === 'paciente' || cachedName === targetName) {
            savedStorageReport = candidateReport;
            break;
          }
        }
      }
    }
  } catch {
    // ignore storage errors
  }

  const effectiveCustomDiagnosis = patientData?.customDiagnosis || savedStorageReport?.diagnosis;
  const effectiveCustomRationale = patientData?.customRationale || savedStorageReport?.rationale;
  const effectiveCustomTreatmentPlan = patientData?.customTreatmentPlan || savedStorageReport?.treatmentPlan;
  const effectiveCustomMonitoring = patientData?.customMonitoring || savedStorageReport?.monitoring;

  const fallback = (!effectiveCustomDiagnosis || !effectiveCustomRationale || !effectiveCustomTreatmentPlan)
    ? generatePersonalizedClinicalReport({
        patientName: sanitizedUserName,
        birthDate: birthDateText,
        cpf: cpfText,
        objectives: patientData?.answers?.objectives,
        intensity: patientData?.answers?.intensity,
        duration: patientData?.answers?.duration,
        description: patientData?.answers?.description,
        diseaseOrigin: patientData?.answers?.diseaseOrigin,
        remedios: patientData?.answers?.remedios,
        remedios_details: patientData?.answers?.remedios_details,
        doenca_cronica: patientData?.answers?.doenca_cronica,
        doenca_cronica_details: patientData?.answers?.doenca_cronica_details,
        tratamento_atual: patientData?.answers?.tratamento_atual,
        tratamento_atual_details: patientData?.answers?.tratamento_atual_details,
        digestivo: patientData?.answers?.digestivo,
        digestivo_details: patientData?.answers?.digestivo_details,
        cannabis: patientData?.answers?.cannabis,
        cannabis_details: patientData?.answers?.cannabis_details,
        mainSymptoms: patientData?.answers?.mainSymptoms,
        pathology: patientData?.answers?.pathology,
        answers: patientData?.answers
      }, isEvolutivo ? 'evolutivo' : 'inicial')
    : null;

  const diag = effectiveCustomDiagnosis || fallback?.clinicalSummary || 'Quadro clínico crônico sob acompanhamento médico continuado.';
  const rat = effectiveCustomRationale || fallback?.therapeuticRationale || 'Modulação do Sistema Endocanabinoide (SEC).';
  const plan = effectiveCustomTreatmentPlan || fallback?.treatmentPlan || 'Terapêutica fitocanabinoide individualizada.';
  const mon = effectiveCustomMonitoring || fallback?.monitoringText || 'Acompanhamento clínico periódico.';

  const totalLength = diag.length + rat.length + plan.length + mon.length;

  interface ReportPageData {
    pageNumber: number;
    totalPages: number;
    title: string;
    sections: { title: string; content: string }[];
  }

  const baseReportTitle = isEvolutivo ? 'LAUDO MÉDICO EVOLUTIVO' : 'LAUDO MÉDICO INICIAL';
  const baseReportSubtitle = isEvolutivo
    ? 'ACOMPANHAMENTO CLÍNICO E EVOLUÇÃO TERAPÊUTICA'
    : 'COMPROVAÇÃO DE INÍCIO DE TRATAMENTO CANABINOIDE';
  const baseReportBadge = isEvolutivo ? 'Laudo Evolutivo' : 'Laudo Inicial';

  const splitPlanItems = (text: string): string[] => {
    if (!text) return [];
    const rawBlocks = text.split(/\n\n+|(?=\n\s*(?:\d+\.|•)\s+)/).map(b => b.trim()).filter(Boolean);
    if (rawBlocks.length === 0) return [text.trim()];

    return rawBlocks.map((block, idx) => {
      const withoutLeadingPrefix = block.replace(/^(?:\d+\.|•)\s*/, '').trim();
      return `${idx + 1}. ${withoutLeadingPrefix}`;
    });
  };

  const planItems = splitPlanItems(plan);

  interface FlowBlock {
    id: string;
    type: 'section-header' | 'subheader' | 'paragraph' | 'plan-item' | 'callout-box';
    sectionKey: 'diag' | 'rat' | 'plan' | 'mon' | 'travel';
    text?: string;
    planTitle?: string;
    planDetails?: string[];
    calloutTitle?: string;
    calloutVariant?: 'green' | 'amber' | 'blue';
    keepWithNext?: boolean;
  }

  const isSubheaderLine = (trimmed: string): boolean => {
    return /^(Hist[óo]rico|Evolu[çc][ãa]o|Indica[çc][ãa]o|CID|Quesito|\d+\.\s*Quanto|Racioc[íi]nio|Diretrizes|Seguran[çc]a|Retorno|Comprova[çc][ãa]o|Em resposta|Enquadramento|[a-d]\)\s*Inviabilidade|[a-d]\)\s*Especificidade|[a-d]\)\s*Indisponibilidade|[a-d]\)\s*Autonomia|\d+\.\s*[A-ZÁÉÍÓÚ])/i.test(trimmed);
  };

  const isShortHeadingLine = (trimmed: string): boolean => {
    if (!isSubheaderLine(trimmed)) return false;
    return trimmed.endsWith(':') || trimmed.length < 105;
  };

  const pushTextParagraphBlocks = (
    target: FlowBlock[],
    rawText: string,
    sectionKey: 'diag' | 'rat' | 'mon',
    prefixId: string,
    redundantHeaderPattern?: RegExp
  ) => {
    const lines = rawText
      .split('\n')
      .map(l => l.trim())
      .filter(Boolean);

    lines.forEach((line, idx) => {
      if (idx === 0 && redundantHeaderPattern && redundantHeaderPattern.test(line)) {
        return;
      }
      const sub = isSubheaderLine(line);
      target.push({
        id: `${prefixId}-p-${idx}`,
        type: sub ? 'subheader' : 'paragraph',
        sectionKey,
        text: line,
        keepWithNext: isShortHeadingLine(line)
      });
    });
  };

  const flowBlocks: FlowBlock[] = [];

  // 1. Diagnóstico & Evolução (continuous flow without forced page break after Quesito 3)
  if (isEvolutivo) {
    let diagPart1 = diag;
    let diagPart2 = '';
    const evolMarker = diag.search(/(?:Evolu[çc][ãa]o Cl[íi]nica e Resposta|Evolu[çc][ãa]o Cl[íi]nica|4\.\s*Quanto [àa] evolu[çc][ãa]o|Quesitos?\s*4)/i);
    if (evolMarker > 100) {
      diagPart1 = diag.substring(0, evolMarker).trim();
      diagPart2 = diag.substring(evolMarker).trim();
    }

    flowBlocks.push({
      id: 'sec-diag-1',
      type: 'section-header',
      sectionKey: 'diag',
      text: diagPart2
        ? 'Diagnóstico Clínico, Histórico Convencional & Refratariedade (Quesitos 1, 2 e 3)'
        : 'Diagnóstico Clínico, Histórico Convencional & Evolução Terapêutica',
      keepWithNext: true
    });
    pushTextParagraphBlocks(flowBlocks, diagPart1, 'diag', 'diag1');

    if (diagPart2) {
      flowBlocks.push({
        id: 'sec-diag-2',
        type: 'section-header',
        sectionKey: 'diag',
        text: 'Evolução Clínica e Resposta com Canabinoides e Autocultivo (Quesitos 4, 5 e 6)',
        keepWithNext: true
      });
      pushTextParagraphBlocks(
        flowBlocks,
        diagPart2,
        'diag',
        'diag2',
        /^Evolu[çc][ãa]o Cl[íi]nica e Resposta com Canabinoides/i
      );
    }
  } else {
    flowBlocks.push({
      id: 'sec-diag-init',
      type: 'section-header',
      sectionKey: 'diag',
      text: 'Diagnóstico Clínico & Comprovação de Início de Tratamento',
      keepWithNext: true
    });
    pushTextParagraphBlocks(flowBlocks, diag, 'diag', 'diagInit');
  }

  // 2. Fundamentação Farmacológica / Raciocínio Fisiopatológico
  if (rat && rat.trim()) {
    flowBlocks.push({
      id: 'sec-rat',
      type: 'section-header',
      sectionKey: 'rat',
      text: isEvolutivo
        ? 'Fundamentação Farmacológica, Continuidade (Quesito 7) & Enquadramento CID-10'
        : 'Raciocínio Fisiopatológico & Indicação de Tratamento',
      keepWithNext: true
    });
    pushTextParagraphBlocks(
      flowBlocks,
      rat,
      'rat',
      'rat',
      /^Racioc[íi]nio Fisiopatol[óo]gico e Fundamenta[çc][ãa]o/i
    );
  }

  // 3. Plano de Tratamento Canabinoide Individualizado
  if (planItems.length > 0) {
    flowBlocks.push({
      id: 'sec-plan',
      type: 'section-header',
      sectionKey: 'plan',
      text: 'Plano de Tratamento Canabinoide Individualizado',
      keepWithNext: true
    });
    planItems.forEach((itemBlock, iIdx) => {
      const lines = itemBlock.split('\n').map(l => l.trim()).filter(Boolean);
      const titleLine = lines[0] || '';
      const detailLines = lines.slice(1);
      flowBlocks.push({
        id: `plan-item-${iIdx}`,
        type: 'plan-item',
        sectionKey: 'plan',
        planTitle: titleLine,
        planDetails: detailLines,
        keepWithNext: false
      });
    });
  }

  // 4. Diretrizes de Acompanhamento Clínico, Farmacovigilância e Segurança
  if (mon && mon.trim()) {
    flowBlocks.push({
      id: 'sec-mon',
      type: 'section-header',
      sectionKey: 'mon',
      text: 'Diretrizes de Acompanhamento Clínico, Farmacovigilância e Segurança',
      keepWithNext: true
    });
    pushTextParagraphBlocks(flowBlocks, mon, 'mon', 'mon');
  }

  // 5. Porte, Deslocamento e Viagem (Laudo Inicial)
  if (!isEvolutivo) {
    flowBlocks.push({
      id: 'sec-travel',
      type: 'section-header',
      sectionKey: 'travel',
      text: 'Porte, Deslocamento e Viagem',
      keepWithNext: true
    });
    flowBlocks.push({
      id: 'travel-imported',
      type: 'callout-box',
      sectionKey: 'travel',
      calloutVariant: 'green',
      calloutTitle: 'PORTE E VIAGEM COM PRODUTO IMPORTADO',
      text: 'O paciente poderá transportar os produtos prescritos para uso pessoal durante o tratamento, mantendo-os nas embalagens originais, devidamente identificadas e em quantidade compatível com a prescrição médica. Recomenda-se portar documento de identificação, receita médica, este laudo, o cadastro ou a autorização emitida pela Anvisa e, quando disponível, nota fiscal, fatura ou comprovante da importação. Na entrada no Brasil por bagagem acompanhada, o viajante deverá portar cópia da autorização da Anvisa, conforme os arts. 10, 12 e 13 da RDC Anvisa nº 660/2022. O produto é pessoal e intransferível, sendo vedadas entrega a terceiros, doação, venda ou utilização diversa da prescrita.',
      keepWithNext: false
    });
    flowBlocks.push({
      id: 'travel-international',
      type: 'callout-box',
      sectionKey: 'travel',
      calloutVariant: 'amber',
      calloutTitle: 'VIAGEM INTERNACIONAL',
      text: 'Este laudo, a prescrição médica e a autorização da Anvisa documentam o tratamento e a entrada do produto no Brasil. A entrada, a permanência e o trânsito em outro país dependem da legislação do destino e das regras da companhia transportadora. O paciente deverá consultar previamente as autoridades competentes do país de destino e de eventual conexão.',
      keepWithNext: false
    });
  }

  const isCompactMode = totalLength > 2600 || planItems.length >= 4;

  const renderBlockElement = (block: FlowBlock, key: string | number, dataIdx?: number) => {
    const commonProps = dataIdx !== undefined ? { 'data-flow-idx': dataIdx } : {};

    if (block.type === 'section-header') {
      return (
        <div key={key} {...commonProps} className="pt-1">
          <h4 className="text-[10px] font-bold text-[#1E1B4B] uppercase tracking-wider border-b border-[#CBD5E1] pb-0.5 m-0 flex items-center justify-between">
            <span>{block.text}</span>
          </h4>
        </div>
      );
    }

    if (block.type === 'plan-item') {
      return (
        <div
          key={key}
          {...commonProps}
          className={`bg-[#F8FAFC] border border-[#E2E8F0] rounded leading-snug ${
            isCompactMode ? 'px-2 py-1 text-[8.5px]' : 'p-2 text-[9px]'
          } text-[#334155]`}
        >
          <p className={`font-bold text-[#0F172A] mb-0.5 m-0 ${isCompactMode ? 'text-[8.5px]' : 'text-[9.5px]'}`}>
            {block.planTitle}
          </p>
          <div className={`space-y-0.5 pl-1 text-[#475569] ${isCompactMode ? 'text-[8px]' : 'text-[8.5px]'}`}>
            {(block.planDetails || []).map((line, lIdx) => (
              <p key={lIdx} className="m-0 leading-tight">
                {line}
              </p>
            ))}
          </div>
        </div>
      );
    }

    if (block.type === 'callout-box') {
      const palette =
        block.calloutVariant === 'amber'
          ? { bg: '#FFFBEB', border: '#D97706', title: '#92400E', text: '#78350F' }
          : block.calloutVariant === 'blue'
            ? { bg: '#EFF6FF', border: '#2563EB', title: '#1E40AF', text: '#1E3A8A' }
            : { bg: '#F0FDF4', border: '#16A34A', title: '#166534', text: '#14532D' };

      return (
        <div
          key={key}
          {...commonProps}
          style={{
            backgroundColor: palette.bg,
            border: `1px solid ${palette.border}`,
            borderRadius: '6px',
            padding: isCompactMode ? '7px 10px' : '8px 11px',
            marginTop: '2px'
          }}
        >
          {block.calloutTitle && (
            <p
              style={{
                margin: '0 0 3px 0',
                fontSize: isCompactMode ? '8.5px' : '9px',
                fontWeight: 800,
                color: palette.title,
                textTransform: 'uppercase',
                letterSpacing: '0.3px'
              }}
            >
              {block.calloutTitle}
            </p>
          )}
          <p
            style={{
              margin: 0,
              fontSize: isCompactMode ? '8.5px' : '9px',
              lineHeight: '1.45',
              color: palette.text,
              textAlign: 'justify'
            }}
          >
            {block.text}
          </p>
        </div>
      );
    }

    if (block.type === 'subheader') {
      return (
        <p
          key={key}
          {...commonProps}
          className={`font-bold text-[#1E1B4B] ${
            isCompactMode ? 'text-[9px]' : 'text-[9.5px]'
          } m-0 leading-snug text-justify`}
        >
          {block.text}
        </p>
      );
    }

    return (
      <p
        key={key}
        {...commonProps}
        className={`${
          isCompactMode ? 'text-[9px]' : 'text-[9.5px]'
        } text-[#334155] m-0 leading-snug text-justify`}
      >
        {block.text}
      </p>
    );
  };

  const renderPageHeaderChrome = (pageNum: number, totalPagesCount: number, pageTitle: string) => (
    <div>
      {/* Top Bar with Page Indicator in-flow */}
      <div className="flex items-center justify-between pb-1 mb-1.5 border-b border-slate-100">
        <span className="text-[9.5px] text-[#64748B] font-semibold">
          Documento Médico Oficial MECURA
        </span>
        <span className="text-[9.5px] text-[#64748B] font-bold">
          Página {pageNum} de {totalPagesCount}
        </span>
      </div>

      {/* Header */}
      <div className="flex items-start justify-between border-b-2 border-[#1E1B4B] pb-2 mb-1.5">
        <div>
          <h2 className="text-xl font-black text-[#1E1B4B] tracking-tight m-0 leading-none mb-1">MECURA</h2>
          <p className="text-[9px] text-[#059669] font-bold tracking-wider uppercase m-0 leading-none">
            CENTRO INTEGRADO DE MEDICINA CANABINOIDE
          </p>
        </div>
        <div className="text-right">
          <h3 className="text-xs font-bold text-[#1E1B4B] m-0" style={{ lineHeight: '1.25' }}>{docName}</h3>
          <p className="text-[9.5px] text-[#475569] font-semibold m-0" style={{ marginTop: '1px', lineHeight: '1.2' }}>{formatDoctorCrmLine(docCrm, docSpec)}</p>
          <p className="text-[8px] text-[#64748B] m-0" style={{ marginTop: '1px', lineHeight: '1.15' }}>{docContactLine}</p>
          <p className="text-[8px] text-[#64748B] m-0" style={{ marginTop: '1px', lineHeight: '1.15' }}>{docAddressLine}</p>
        </div>
      </div>

      {/* Title & Patient Identification */}
      {pageNum === 1 ? (
        <div className="text-center mb-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md px-2.5 py-1.5">
          <div className="flex items-center justify-between mb-0.5 px-1">
            <span className="text-[8.5px] font-bold tracking-widest text-[#059669] uppercase">
              {baseReportSubtitle}
            </span>
            <span className={`font-bold text-[8px] px-2 py-0.5 rounded-full uppercase tracking-wider border ${
              isEvolutivo 
                ? 'bg-[#DBEAFE] text-[#1E40AF] border-[#BFDBFE]' 
                : 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
            }`}>
              {baseReportBadge}
            </span>
          </div>
          <h1 className="text-sm font-black text-[#1E1B4B] tracking-widest uppercase mb-0.5">{pageTitle}</h1>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-0.5 text-[10px] text-[#64748B]">
            <span className="text-[11px] text-[#475569]">
              <strong className="text-[#1E1B4B]">PACIENTE:</strong> <strong className="text-[#0F172A]">{sanitizedUserName}</strong>
            </span>
            {birthDateText !== 'Não informada' && (
              <span>
                <strong className="text-[#475569]">NASCIMENTO:</strong> {birthDateText}
              </span>
            )}
            {cpfText !== 'Não informado' && (
              <span>
                <strong className="text-[#475569]">CPF:</strong> {cpfText}
              </span>
            )}
            <span>
              <strong className="text-[#475569]">EMISSÃO:</strong> {emissionDateStr}
            </span>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between mb-1.5 px-3 py-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md">
          <span className="text-[9.5px] font-black text-[#1E1B4B] tracking-wider uppercase">{pageTitle}</span>
          <span className="text-[9px] font-bold text-[#475569]">PACIENTE: <strong className="text-[#0F172A]">{sanitizedUserName}</strong></span>
        </div>
      )}
    </div>
  );

  const renderContinuationFooter = (pageNum: number, totalPagesCount: number) => (
    <div className="shrink-0 mt-auto pt-1.5 border-t border-[#E2E8F0]">
      <div className="flex items-center justify-between text-[8px] text-[#64748B] font-semibold">
        <span>MECURA • Primavera do Leste - MT (CEP 78850-000)</span>
        <span className="text-[#1E1B4B] font-bold">Documento Médico Oficial — Continua na folha {pageNum + 1}...</span>
        <span>Folha {pageNum} de {totalPagesCount}</span>
      </div>
      <div className="flex justify-between w-full text-[7.5px] text-[#94A3B8] font-medium mt-0.5">
        <span>Paciente: {sanitizedUserName}</span>
        <span>Médico: {docName} ({docCrm} • Clínico Geral • +55 65 3190-0629 • guilhermetaveiradias@hotmail.com)</span>
        <span>Emissão: {emissionDateStr}</span>
      </div>
    </div>
  );

  const renderFinalSignatureAndFooter = (pageNum: number, totalPagesCount: number) => (
    <div className="shrink-0 pt-2">
      <div className="pt-2.5 border-t border-[#E2E8F0] flex items-end justify-between gap-4">
        <div className="text-[8px] text-[#64748B] space-y-0.5">
          <p className="m-0 font-bold text-[#1E1B4B] text-[8.5px]">Validade Assistencial e Pericial</p>
          <p className="m-0">Laudo médico emitido em conformidade com as diretrizes do CFM e RDC Anvisa nº 327/2019 e nº 660/2022.</p>
          <p className="m-0 text-[#475569] font-medium">{docContactLine} • {docAddressLine}</p>
          <p className="m-0 text-[#94A3B8]">Data de Emissão: {emissionDateStr} • Folha {pageNum} de {totalPagesCount}</p>
        </div>
        <div className="flex flex-col items-center shrink-0 w-60">
          <div className="w-52 border-b border-[#94A3B8] mb-1" style={{ height: '0px' }}></div>
          <p className="text-[10.5px] font-bold text-[#1E1B4B] m-0" style={{ lineHeight: '1.2' }}>{docName}</p>
          <p className="text-[8.5px] text-[#475569] font-semibold m-0" style={{ marginTop: '1px', lineHeight: '1.2' }}>{formatDoctorCrmLine(docCrm, 'Clínico Geral')}</p>
          <p className="text-[7.5px] text-[#64748B] m-0" style={{ marginTop: '1px', lineHeight: '1.15' }}>+55 65 3190-0629 • guilhermetaveiradias@hotmail.com</p>
        </div>
      </div>
    </div>
  );

  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.width = '794px';
  container.style.zIndex = '-9999';
  container.style.opacity = '1';
  container.style.pointerEvents = 'none';
  document.body.appendChild(container);

  const root = createRoot(container);

  try {
    // PASS 1: Render all flow blocks & chrome elements in real DOM at exact 726px content width to measure exact heights
    const MeasureComponent = () => (
      <div
        style={{
          fontFamily: 'ui-sans-serif, system-ui, sans-serif',
          width: '794px',
          padding: '14px 34px 16px 34px',
          boxSizing: 'border-box',
          backgroundColor: '#FFFFFF',
          color: '#111827'
        }}
      >
        <div id="measure-chrome-p1" style={{ overflow: 'hidden' }}>{renderPageHeaderChrome(1, 2, baseReportTitle)}</div>
        <div id="measure-chrome-cont" style={{ overflow: 'hidden' }}>{renderPageHeaderChrome(2, 2, `${baseReportTitle} (CONTINUAÇÃO)`)}</div>
        <div id="measure-footer-cont" style={{ overflow: 'hidden' }}>{renderContinuationFooter(1, 2)}</div>
        <div id="measure-footer-final" className="pt-2 space-y-1.5" style={{ overflow: 'hidden' }}>
          {renderFinalSignatureAndFooter(2, 2)}
          <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between text-[7.5px] text-[#94A3B8] font-medium">
            <span>MECURA • Centro Integrado de Medicina Canabinoide</span>
            <span>Paciente: {sanitizedUserName} • CPF: {cpfText}</span>
            <span>Documento Médico Oficial • Folha 2/2</span>
          </div>
        </div>
        <div id="measure-cont-plan-header">
          {renderBlockElement(
            {
              id: 'cont-plan-hdr',
              type: 'section-header',
              sectionKey: 'plan',
              text: 'Continuação do Plano de Tratamento Canabinoide'
            },
            'cont-plan-hdr'
          )}
        </div>
        <div id="measure-blocks" className="flex flex-col" style={{ gap: '4px' }}>
          {flowBlocks.map((b, idx) => renderBlockElement(b, `flow-${b.id}-${idx}`, idx))}
        </div>
      </div>
    );

    root.render(<MeasureComponent />);
    await new Promise(resolve => setTimeout(resolve, 150));

    const p1ChromeH = container.querySelector<HTMLElement>('#measure-chrome-p1')?.offsetHeight || 165;
    const contChromeH = container.querySelector<HTMLElement>('#measure-chrome-cont')?.offsetHeight || 110;
    const contFooterH = container.querySelector<HTMLElement>('#measure-footer-cont')?.offsetHeight || 36;
    const finalFooterH = container.querySelector<HTMLElement>('#measure-footer-final')?.offsetHeight || 96;
    const contPlanHeaderH = container.querySelector<HTMLElement>('#measure-cont-plan-header')?.offsetHeight || 22;

    const blockEls = container.querySelectorAll<HTMLElement>('[data-flow-idx]');
    const blockHeights: number[] = new Array(flowBlocks.length).fill(24);
    blockEls.forEach(el => {
      const idx = Number(el.getAttribute('data-flow-idx'));
      if (!isNaN(idx)) {
        blockHeights[idx] = el.offsetHeight;
      }
    });

    // Total A4 height = 1123px; top padding (14px) + bottom padding (16px) = 30px -> inner height = 1093px
    const PAGE_INNER_H = 1093;
    const BLOCK_GAP = 4;
    const SAFETY_BUFFER = 22;

    const availSinglePage = PAGE_INNER_H - p1ChromeH - finalFooterH - SAFETY_BUFFER;
    const availP1 = PAGE_INNER_H - p1ChromeH - contFooterH - SAFETY_BUFFER;
    const availIntermediate = PAGE_INNER_H - contChromeH - contFooterH - SAFETY_BUFFER;
    const availFinal = PAGE_INNER_H - contChromeH - finalFooterH - SAFETY_BUFFER;

    interface PackedPage {
      blocks: FlowBlock[];
      usedH: number;
    }

    const totalAllBlocksH = blockHeights.reduce((sum, h, i) => sum + h + (i > 0 ? BLOCK_GAP : 0), 0);
    const packedPages: PackedPage[] = [];

    if (totalAllBlocksH <= availSinglePage) {
      packedPages.push({
        blocks: [...flowBlocks],
        usedH: totalAllBlocksH
      });
    } else {
      let cursor = 0;

      while (cursor < flowBlocks.length) {
        const isFirstPage = packedPages.length === 0;
        const maxH = isFirstPage ? availP1 : availIntermediate;
        const currentBlocks: FlowBlock[] = [];
        let usedH = 0;

        // If a new page starts right in the middle of plan-item blocks, prepend a continuation section header
        if (cursor > 0 && flowBlocks[cursor].type === 'plan-item') {
          currentBlocks.push({
            id: `cont-plan-p-${packedPages.length + 1}`,
            type: 'section-header',
            sectionKey: 'plan',
            text: 'Continuação do Plano de Tratamento Canabinoide',
            keepWithNext: true
          });
          usedH += contPlanHeaderH;
        }

        while (cursor < flowBlocks.length) {
          const b = flowBlocks[cursor];
          const gapBefore = currentBlocks.length > 0 ? BLOCK_GAP : 0;
          const bHeight = blockHeights[cursor];

          // Calculate chain height if keepWithNext is set so headings are never orphaned at page bottom
          let chainHeight = gapBefore + bHeight;
          if (b.keepWithNext) {
            let lookahead = cursor + 1;
            let chainCount = 1;
            while (lookahead < flowBlocks.length && chainCount < 3) {
              chainHeight += BLOCK_GAP + blockHeights[lookahead];
              if (!flowBlocks[lookahead].keepWithNext) {
                break;
              }
              lookahead++;
              chainCount++;
            }
          }

          if (currentBlocks.length > 0 && usedH + chainHeight > maxH) {
            // Avoid leaving only a synthetic continuation header alone on the page
            const hasRealContent = currentBlocks.some(cb => !cb.id.startsWith('cont-plan-p-'));
            if (hasRealContent) {
              break;
            }
          }

          currentBlocks.push(b);
          usedH += gapBefore + bHeight;
          cursor++;
        }

        packedPages.push({
          blocks: currentBlocks,
          usedH
        });
      }

      // Check if the final page exceeds availFinal (since finalFooterH is slightly taller than contFooterH)
      if (packedPages.length > 1) {
        const lastPage = packedPages[packedPages.length - 1];
        const maxFinalH = availFinal;
        if (lastPage.usedH > maxFinalH && lastPage.blocks.length > 1) {
          const overflowBlocks: FlowBlock[] = [];
          while (lastPage.blocks.length > 1 && lastPage.usedH > maxFinalH) {
            const popped = lastPage.blocks.pop()!;
            const origIdx = flowBlocks.findIndex(fb => fb.id === popped.id);
            const poppedH = origIdx !== -1 ? blockHeights[origIdx] : 28;
            lastPage.usedH -= (poppedH + BLOCK_GAP);
            overflowBlocks.unshift(popped);
          }
          // Also move any trailing keepWithNext heading from the end of lastPage to the new page
          while (lastPage.blocks.length > 1 && lastPage.blocks[lastPage.blocks.length - 1].keepWithNext) {
            const poppedHdr = lastPage.blocks.pop()!;
            const origIdx = flowBlocks.findIndex(fb => fb.id === poppedHdr.id);
            const poppedH = origIdx !== -1 ? blockHeights[origIdx] : 22;
            lastPage.usedH -= (poppedH + BLOCK_GAP);
            overflowBlocks.unshift(poppedHdr);
          }
          if (overflowBlocks.length > 0) {
            const newPageUsedH = overflowBlocks.reduce((acc, ob, i) => {
              const oIdx = flowBlocks.findIndex(fb => fb.id === ob.id);
              return acc + (oIdx !== -1 ? blockHeights[oIdx] : 28) + (i > 0 ? BLOCK_GAP : 0);
            }, 0);
            packedPages.push({
              blocks: overflowBlocks,
              usedH: newPageUsedH
            });
          }
        }
      }
    }

    const totalPagesCount = packedPages.length;

    // PASS 2: Render final paginated document
    const FinalPdfComponent = () => (
      <div
        className="flex flex-col items-center"
        style={{
          fontFamily: 'ui-sans-serif, system-ui, sans-serif',
          width: '794px',
          backgroundColor: '#F8FAFC'
        }}
      >
        {packedPages.map((page, pIdx) => {
          const pageNumber = pIdx + 1;
          const isLastPage = pageNumber === totalPagesCount;
          const pageTitle =
            pageNumber === 1
              ? baseReportTitle
              : `${baseReportTitle} (CONTINUAÇÃO — FOLHA ${pageNumber} DE ${totalPagesCount})`;

          return (
            <div
              key={pIdx}
              className="medical-report-pdf-page relative border border-[#E2E8F0] box-border flex flex-col justify-between"
              style={{
                width: '794px',
                minHeight: '1123px',
                height: '1123px',
                maxHeight: '1123px',
                padding: '14px 34px 16px 34px',
                backgroundColor: '#FFFFFF',
                color: '#111827',
                boxSizing: 'border-box',
                overflow: 'hidden'
              }}
            >
              <div className="flex-1 flex flex-col justify-start min-h-0 overflow-hidden pb-2">
                {renderPageHeaderChrome(pageNumber, totalPagesCount, pageTitle)}

                <div className="flex flex-col" style={{ gap: `${BLOCK_GAP}px` }}>
                  {page.blocks.map((block, bIdx) => renderBlockElement(block, `${pageNumber}-${block.id}-${bIdx}`))}
                </div>
              </div>

              {!isLastPage ? (
                <div className="shrink-0 mt-auto pt-1.5 bg-white">
                  {renderContinuationFooter(pageNumber, totalPagesCount)}
                </div>
              ) : (
                <div className="shrink-0 mt-auto pt-2 space-y-1.5 bg-white">
                  {renderFinalSignatureAndFooter(pageNumber, totalPagesCount)}
                  <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between text-[7.5px] text-[#94A3B8] font-medium">
                    <span>MECURA • Centro Integrado de Medicina Canabinoide</span>
                    <span>Paciente: {sanitizedUserName} • CPF: {cpfText}</span>
                    <span>Documento Médico Oficial • Folha {pageNumber}/{totalPagesCount}</span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );

    root.render(<FinalPdfComponent />);
    await new Promise(resolve => setTimeout(resolve, 600));

    const pageElements = container.querySelectorAll<HTMLElement>('.medical-report-pdf-page');
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });

    if (pageElements.length > 0) {
      for (let i = 0; i < pageElements.length; i++) {
        const pageEl = pageElements[i];
        const canvas = await safeHtml2Canvas(pageEl);
        const imgData = canvas.toDataURL('image/jpeg', 0.82);
        if (i > 0) {
          pdf.addPage('a4', 'portrait');
        }
        pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      }
    }

    const filename = `Laudo_Medico_${sanitizedUserName.replace(/\s+/g, '_')}.pdf`;
    const resultBlob = pdf.output('blob');
    if (!patientData?.returnBlob) {
      await deliverPdfBlob(resultBlob, filename);
    }
    return resultBlob;
  } finally {
    root.unmount();
    if (container.parentNode) {
      document.body.removeChild(container);
    }
  }
};



export const generatePsychomotorReportPDF = async (userName: string, patientData?: any) => {
  const sanitize = (text: string) => {
    return (text || '').replace(/[–—]/g, '-').replace(/[^\x0A\x0D\x20-\x7E\xA0-\xFF\u0152\u0153\u0178]/g, '');
  };

  const rawUserName = patientData?.customPatientName || userName || 'Paciente';
  const sanitizedUserName = sanitize(rawUserName);
  
  const birthDateText = sanitize(patientData?.birthDate || 'Não informada');
  const cpfText = sanitize(patientData?.cpf || 'Não informado');
  const emissionDateStr = patientData?.emissionDate || format(new Date(), 'dd/MM/yyyy');
  
  const rawDocSpec = patientData?.customDoctorSpecialty || "Clínico Geral • Medicina Canabinoide";
  const docName = patientData?.customDoctorName || "Dr. Guilherme Taveira Dias";
  const docCrm = patientData?.customDoctorCrm || "CRM/MT 17259";
  const docSpec = rawDocSpec.toLowerCase().includes('clínico geral') || rawDocSpec.toLowerCase().includes('clinico geral')
    ? rawDocSpec
    : `Clínico Geral • ${rawDocSpec}`;
  const docContactLine = "Tel: +55 65 3190-0629 • E-mail: guilhermetaveiradias@hotmail.com";
  const docAddressLine = "Primavera do Leste - MT • CEP 78850-000";

  const defaultParagraphs = [
    `Declaro, para os devidos fins de direito, salvaguarda clínica e comprovação perante autoridades de trânsito e órgãos públicos, que o(a) paciente <strong>${sanitizedUserName}</strong>, inscrito(a) no CPF sob o nº <strong>${cpfText}</strong>, encontra-se em acompanhamento médico regular neste Centro Integrado de Medicina Canabinoide.`,
    `O(a) paciente faz uso estritamente terapêutico e controlado de produtos à base de <em>Cannabis</em> medicinal, mediante prescrição médica individualizada, com titulação posológica gradual e monitoramento clínico contínuo de resposta terapêutica e segurança neurocognitiva.`,
    `Atesto, com base em anamnese dirigida, exame clínico neurológico e aplicação de testes clínicos de rastreio da função psicomotora e cognitiva realizados nas consultas de acompanhamento, que o uso regular das medicações prescritas, nas doses e horários estabelecidos, <strong>NÃO PRODUZ</strong> alteração da capacidade psicomotora, sedação residual diurna, prejuízo cognitivo, lentificação de reflexos ou comprometimento do estado de vigília e atenção sustentada.`,
    `O protocolo terapêutico instituído <strong>não interfere</strong> na aptidão física e mental do(a) paciente para conduzir veículos automotores em vias públicas, operar máquinas ou equipamentos de precisão, bem como exercer atividades laborais de alta exigência cognitiva, não configurando sob nenhuma hipótese a alteração da capacidade psicomotora prevista no <strong>Art. 165 e Art. 277 do Código de Trânsito Brasileiro (Lei nº 9.503/1997)</strong> e na <strong>Resolução CONTRAN nº 432/2013</strong>.`,
    `Ressalta-se tecnicamente que a eventual detecção de metabólitos inativos (como o <em>11-nor-9-carboxi-THC / THC-COOH</em>) em exames toxicológicos de matriz biológica de larga janela (queratina/cabelo, urina ou fluido oral) reflete exclusivamente o uso médico continuado e legalmente amparado pela <strong>RDC nº 660/2022 e RDC nº 327/2019 da ANVISA</strong>, não guardando correlação com intoxicação aguda, uso recreativo ou comprometimento sensório-motor.`
  ];

  const customText = patientData?.customPsychomotorText;
  const paragraphs: string[] = customText
    ? customText.split('\n').map((p: string) => p.trim()).filter(Boolean)
    : defaultParagraphs;

  interface PsychomotorBlock {
    id: string;
    kind: 'intro-card' | 'paragraph' | 'eval-table' | 'legal-box' | 'traffic-safety-box' | 'conclusion-card';
    html?: string;
  }

  const allBlocks: PsychomotorBlock[] = [
    { id: 'intro-card', kind: 'intro-card' },
    ...paragraphs.map((p, idx) => ({
      id: `p-${idx}`,
      kind: 'paragraph' as const,
      html: p
    })),
    { id: 'eval-table', kind: 'eval-table' },
    { id: 'legal-box', kind: 'legal-box' },
    { id: 'traffic-safety-box', kind: 'traffic-safety-box' },
    { id: 'conclusion-card', kind: 'conclusion-card' }
  ];

  const renderPsychomotorBlock = (block: PsychomotorBlock) => {
    switch (block.kind) {
      case 'intro-card':
        return (
          <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '8px', padding: '10px 14px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '8px', fontSize: '10.5px', color: '#1E293B' }}>
              <div>
                <p style={{ margin: '0 0 3px 0' }}>
                  <span style={{ fontWeight: 800, color: '#1E1B4B' }}>PACIENTE AVALIADO(A): </span>
                  <span style={{ fontWeight: 700 }}>{sanitizedUserName}</span>
                </p>
                <p style={{ margin: 0 }}>
                  <span style={{ fontWeight: 800, color: '#1E1B4B' }}>FINALIDADE: </span>
                  <span>Atestado de Aptidão Psicomotora e Cognitiva (CTB)</span>
                </p>
              </div>
              <div style={{ borderLeft: '1px solid #E2E8F0', paddingLeft: '12px' }}>
                <p style={{ margin: '0 0 3px 0' }}>
                  <span style={{ fontWeight: 800, color: '#1E1B4B' }}>CPF: </span>
                  <span>{cpfText}</span>
                </p>
                <p style={{ margin: 0 }}>
                  <span style={{ fontWeight: 800, color: '#1E1B4B' }}>NASCIMENTO: </span>
                  <span>{birthDateText}</span>
                </p>
              </div>
            </div>
          </div>
        );

      case 'paragraph':
        return (
          <p
            style={{
              margin: 0,
              fontSize: '11.2px',
              lineHeight: '1.58',
              color: '#1E293B',
              textAlign: 'justify',
              textIndent: '20px'
            }}
            dangerouslySetInnerHTML={{ __html: block.html || '' }}
          />
        );

      case 'eval-table':
        return (
          <div style={{ marginTop: '2px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
              <span style={{ width: '3px', height: '13px', backgroundColor: '#059669', borderRadius: '2px' }}></span>
              <h3 style={{ margin: 0, fontSize: '10.5px', fontWeight: 800, color: '#1E1B4B', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                Protocolo de Avaliação Clínica das Funções Psicomotoras e Neurocognitivas
              </h3>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '9.8px', border: '1px solid #CBD5E1' }}>
              <thead>
                <tr style={{ backgroundColor: '#F1F5F9', color: '#1E1B4B' }}>
                  <th style={{ border: '1px solid #CBD5E1', padding: '5px 8px', textAlign: 'left', fontWeight: 800 }}>Domínio Neuropsicomotor Avaliado</th>
                  <th style={{ border: '1px solid #CBD5E1', padding: '5px 8px', textAlign: 'left', fontWeight: 800 }}>Parâmetro Clínico / Exame Físico</th>
                  <th style={{ border: '1px solid #CBD5E1', padding: '5px 8px', textAlign: 'center', fontWeight: 800, width: '140px' }}>Resultado Clínico</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ border: '1px solid #CBD5E1', padding: '4.5px 8px', fontWeight: 700 }}>Estado de Alerta e Vigília</td>
                  <td style={{ border: '1px solid #CBD5E1', padding: '4.5px 8px', color: '#334155' }}>Orientação têmporo-espacial, atenção sustentada e prontidão</td>
                  <td style={{ border: '1px solid #CBD5E1', padding: '4.5px 8px', textAlign: 'center', fontWeight: 800, color: '#059669' }}>PRESERVADO / NORMAL</td>
                </tr>
                <tr style={{ backgroundColor: '#F8FAFC' }}>
                  <td style={{ border: '1px solid #CBD5E1', padding: '4.5px 8px', fontWeight: 700 }}>Coordenação Motora Fina e Global</td>
                  <td style={{ border: '1px solid #CBD5E1', padding: '4.5px 8px', color: '#334155' }}>Provas índex-nariz, diadococinesia, marcha e equilíbrio estático</td>
                  <td style={{ border: '1px solid #CBD5E1', padding: '4.5px 8px', textAlign: 'center', fontWeight: 800, color: '#059669' }}>SEM ALTERAÇÕES</td>
                </tr>
                <tr>
                  <td style={{ border: '1px solid #CBD5E1', padding: '4.5px 8px', fontWeight: 700 }}>Tempo de Reação e Reflexos</td>
                  <td style={{ border: '1px solid #CBD5E1', padding: '4.5px 8px', color: '#334155' }}>Resposta sensório-motora a estímulos visuais e auditivos</td>
                  <td style={{ border: '1px solid #CBD5E1', padding: '4.5px 8px', textAlign: 'center', fontWeight: 800, color: '#059669' }}>PRESERVADO / NORMAL</td>
                </tr>
                <tr style={{ backgroundColor: '#F8FAFC' }}>
                  <td style={{ border: '1px solid #CBD5E1', padding: '4.5px 8px', fontWeight: 700 }}>Funções Executivas e Julgamento</td>
                  <td style={{ border: '1px solid #CBD5E1', padding: '4.5px 8px', color: '#334155' }}>Tomada de decisão rápida, memória operacional e percepção de risco</td>
                  <td style={{ border: '1px solid #CBD5E1', padding: '4.5px 8px', textAlign: 'center', fontWeight: 800, color: '#059669' }}>PLENAMENTE APTO</td>
                </tr>
                <tr>
                  <td style={{ border: '1px solid #CBD5E1', padding: '4.5px 8px', fontWeight: 700 }}>Sinais de Intoxicação Aguda / Sedação</td>
                  <td style={{ border: '1px solid #CBD5E1', padding: '4.5px 8px', color: '#334155' }}>Pesquisa de sonolência patológica, disartria, nistagmo ou euforia</td>
                  <td style={{ border: '1px solid #CBD5E1', padding: '4.5px 8px', textAlign: 'center', fontWeight: 800, color: '#059669' }}>AUSENTES</td>
                </tr>
              </tbody>
            </table>
          </div>
        );

      case 'legal-box':
        return (
          <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderLeft: '3.5px solid #1E1B4B', borderRadius: '6px', padding: '9px 12px', fontSize: '9.8px', lineHeight: '1.48', color: '#334155' }}>
            <p style={{ margin: '0 0 3px 0', fontWeight: 800, color: '#1E1B4B', textTransform: 'uppercase', fontSize: '9.5px' }}>
              Fundamentação Técnico-Científica e Enquadramento Normativo
            </p>
            <p style={{ margin: 0, textAlign: 'justify' }}>
              • <strong>Código de Trânsito Brasileiro (Art. 165 e Art. 277) & Res. CONTRAN nº 432/2013:</strong> A caracterização de infração ou impedimento à condução veicular exige comprovação clínica de <em>alteração da capacidade psicomotora</em>. O uso terapêutico estabilizado sob prescrição médica, na ausência de sinais clínicos de comprometimento psicomotor, preserva integralmente a aptidão legal do condutor e trabalhador.
            </p>
          </div>
        );

      case 'traffic-safety-box':
        return (
          <div style={{ marginTop: '2px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
              <span style={{ width: '3px', height: '13px', backgroundColor: '#166534', borderRadius: '2px' }}></span>
              <h3 style={{ margin: 0, fontSize: '10.5px', fontWeight: 800, color: '#166534', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                Orientação sobre Segurança no Trânsito
              </h3>
            </div>
            <div
              style={{
                backgroundColor: '#EFF6FF',
                border: '1px solid #3B82F6',
                borderRadius: '6px',
                padding: '9px 12px',
                fontSize: '9.6px',
                lineHeight: '1.48',
                color: '#1E3A8A'
              }}
            >
              <p style={{ margin: '0 0 3px 0', fontWeight: 800, color: '#1E40AF', textTransform: 'uppercase', fontSize: '9.5px' }}>
                TRATAMENTO MEDICINAL, THC E SEGURANÇA NO TRÂNSITO
              </p>
              <p style={{ margin: 0, textAlign: 'justify' }}>
                Este paciente realiza tratamento de saúde lícito, individualizado, prescrito e acompanhado por médico, no exercício do direito fundamental à saúde, conforme os arts. 6º e 196 da Constituição Federal. A receita e o laudo médico devem permanecer vigentes e compatíveis com o período de tratamento indicado. O acompanhamento inclui reavaliação clínica em períodos de até 3 meses, sem prejuízo do prazo próprio de validade da receita. A presença ou a concentração de THC em amostra biológica pode decorrer do uso terapêutico e, isoladamente, não permite concluir que o paciente esteja sonolento, intoxicado ou com a capacidade psicomotora alterada no momento da condução. A avaliação deverá considerar o estado clínico, sinais objetivos, circunstâncias observadas e os meios de prova admitidos. O paciente não deverá dirigir se apresentar sonolência, alteração da atenção, do julgamento, da coordenação ou redução dos reflexos, e não deverá associar o produto a álcool ou substâncias sedativas antes de conduzir. Em eventual abordagem, deverá informar o tratamento e apresentar documento pessoal, receita, laudo e documentos de origem ou autorização do produto. Referências: arts. 165, 277 e 306 da Lei nº 9.503/1997, Código de Trânsito Brasileiro.
              </p>
            </div>
          </div>
        );

      case 'conclusion-card':
        return (
          <div style={{ backgroundColor: '#ECFDF5', border: '1px solid #A7F3D0', borderLeft: '3.5px solid #059669', borderRadius: '6px', padding: '9px 12px', fontSize: '10px', lineHeight: '1.48', color: '#064E3B' }}>
            <p style={{ margin: 0, textAlign: 'justify' }}>
              <strong>PARECER MÉDICO CONCLUSIVO:</strong> O(a) paciente <strong>{sanitizedUserName}</strong> encontra-se <strong>CLÍNICA E PSICOMOTORAMENTE APTO(A)</strong> para conduzir veículos automotores, operar equipamentos e exercer suas atividades profissionais regulares em vigência de seu tratamento médico canabinoide prescrito.
            </p>
          </div>
        );
    }
  };

  const renderHeader = (isContinuation: boolean) => (
    <div style={{ marginBottom: isContinuation ? '12px' : '14px' }}>
      <div className="flex items-start justify-between border-b-2 border-[#1E1B4B] pb-2.5 mb-3 pt-0.5">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h2 className="text-2xl font-black text-[#1E1B4B] tracking-tight m-0 leading-none">MECURA</h2>
            <span style={{ fontSize: '9px', fontWeight: 800, backgroundColor: '#ECFDF5', color: '#059669', padding: '2px 7px', borderRadius: '4px', border: '1px solid #A7F3D0', textTransform: 'uppercase' }}>
              AVALIAÇÃO MÉDICA & APTIDÃO
            </span>
          </div>
          <p className="text-[9.5px] text-[#059669] font-bold tracking-wider uppercase m-0 leading-none mt-1">
            CENTRO INTEGRADO DE MEDICINA CANABINOIDE
          </p>
        </div>
        <div className="text-right">
          <h3 className="text-xs font-bold text-[#1E1B4B] m-0" style={{ lineHeight: '1.25' }}>{docName}</h3>
          <p className="text-[9.5px] text-[#475569] font-semibold m-0" style={{ marginTop: '1px', lineHeight: '1.2' }}>{formatDoctorCrmLine(docCrm, docSpec)}</p>
          <p className="text-[8px] text-[#64748B] m-0" style={{ marginTop: '1px', lineHeight: '1.15' }}>{docContactLine}</p>
          <p className="text-[8px] text-[#64748B] m-0" style={{ marginTop: '1px', lineHeight: '1.15' }}>{docAddressLine}</p>
        </div>
      </div>

      {!isContinuation && (
        <div className="text-center mb-2">
          <h1 className="text-base font-black text-[#1E1B4B] tracking-widest uppercase mb-0.5 m-0">
            LAUDO MÉDICO DE APTIDÃO PSICOMOTORA E COGNITIVA
          </h1>
          <p className="text-[9.5px] font-bold uppercase tracking-wider text-[#059669] m-0">
            AVALIAÇÃO CLÍNICA — LEI DO DROGÔMETRO (ART. 165 CTB)
          </p>
        </div>
      )}
    </div>
  );

  const renderSignature = () => (
    <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid #CBD5E1' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div style={{ fontSize: '8.5px', color: '#64748B', lineHeight: '1.4' }}>
          <p style={{ margin: 0, fontWeight: 700, color: '#1E1B4B' }}>Mecura • Centro Integrado de Medicina Canabinoide</p>
          <p style={{ margin: 0 }}>{docContactLine} • {docAddressLine}</p>
          <p style={{ margin: 0 }}>Data de Emissão: <strong>{emissionDateStr}</strong> • Prescritor Responsável: <strong>{docCrm} (MT)</strong></p>
        </div>
        <div style={{ textAlign: 'center', minWidth: '240px' }}>
          <div style={{ borderBottom: '1.5px solid #1E1B4B', marginBottom: '5px', height: '14px' }}></div>
          <p style={{ margin: 0, fontSize: '11px', fontWeight: 800, color: '#1E1B4B' }}>{docName}</p>
          <p style={{ margin: '1px 0 0 0', fontSize: '9px', fontWeight: 600, color: '#475569' }}>{formatDoctorCrmLine(docCrm, 'Clínico Geral')}</p>
          <p style={{ margin: '1px 0 0 0', fontSize: '8px', color: '#64748B' }}>+55 65 3190-0629 • guilhermetaveiradias@hotmail.com</p>
        </div>
      </div>
    </div>
  );

  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.width = '794px';
  container.style.zIndex = '-9999';
  container.style.opacity = '1';
  container.style.pointerEvents = 'none';
  document.body.appendChild(container);

  const root = createRoot(container);

  try {
    // 1. Measure real DOM heights to pack pages without blank gaps or clipping
    const MeasurePass = () => (
      <div style={{ fontFamily: 'ui-sans-serif, system-ui, sans-serif', width: '794px', padding: '32px 42px', boxSizing: 'border-box', backgroundColor: '#FFFFFF' }}>
        <div id="psy-measure-header-first">{renderHeader(false)}</div>
        <div id="psy-measure-header-cont">{renderHeader(true)}</div>
        <div id="psy-measure-sig">{renderSignature()}</div>
        <div id="psy-measure-blocks" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {allBlocks.map((b, idx) => (
            <div key={`psy-measure-${b.id || idx}-${idx}`} data-psy-idx={idx}>
              {renderPsychomotorBlock(b)}
            </div>
          ))}
        </div>
      </div>
    );

    root.render(<MeasurePass />);
    await new Promise(resolve => setTimeout(resolve, 250));

    const headerFirstH = container.querySelector<HTMLElement>('#psy-measure-header-first')?.offsetHeight || 110;
    const headerContH = container.querySelector<HTMLElement>('#psy-measure-header-cont')?.offsetHeight || 65;
    const sigH = container.querySelector<HTMLElement>('#psy-measure-sig')?.offsetHeight || 85;
    const blockEls = Array.from(container.querySelectorAll<HTMLElement>('[data-psy-idx]'));
    const blockHeights = blockEls.map(el => el.offsetHeight);

    const USABLE_PAGE_H = 1123 - 64 - 28; // 1123 - top/bottom padding (64px) - footer bar (28px)
    const GAP = 10;

    const pages: PsychomotorBlock[][] = [];
    let cursor = 0;

    while (cursor < allBlocks.length) {
      const isFirst = pages.length === 0;
      const availH = USABLE_PAGE_H - (isFirst ? headerFirstH : headerContH);
      const pageBlocks: PsychomotorBlock[] = [];
      let usedH = 0;

      while (cursor < allBlocks.length) {
        const h = blockHeights[cursor] || 45;
        const g = pageBlocks.length > 0 ? GAP : 0;
        const isLastBlock = cursor === allBlocks.length - 1;
        const extraSig = isLastBlock ? sigH + 14 : 0;

        if (pageBlocks.length > 0 && usedH + g + h + extraSig > availH) {
          break;
        }
        pageBlocks.push(allBlocks[cursor]);
        usedH += g + h;
        cursor++;
      }
      pages.push(pageBlocks);
    }

    const PdfComponent = () => (
      <div className="flex flex-col items-center" style={{ fontFamily: 'ui-sans-serif, system-ui, sans-serif', width: '794px', backgroundColor: '#F8FAFC' }}>
        {pages.map((pageBlocks, pIdx) => {
          const isLastPage = pIdx === pages.length - 1;
          return (
            <div
              key={`psy-page-${pIdx}`}
              className="psychomotor-pdf-page relative border border-[#E2E8F0] box-border flex flex-col justify-between"
              style={{
                width: '794px',
                height: '1123px',
                minHeight: '1123px',
                maxHeight: '1123px',
                padding: '32px 42px',
                backgroundColor: '#FFFFFF',
                color: '#111827',
                boxSizing: 'border-box',
                overflow: 'hidden'
              }}
            >
              <div className="flex-1 flex flex-col justify-start min-h-0">
                {renderHeader(pIdx > 0)}
                <div style={{ display: 'flex', flexDirection: 'column', gap: `${GAP}px` }}>
                  {pageBlocks.map((b, bIdx) => (
                    <div key={`psy-p${pIdx}-${b.id || bIdx}-${bIdx}`}>{renderPsychomotorBlock(b)}</div>
                  ))}
                </div>
              </div>

              {isLastPage && (
                <div style={{ marginTop: 'auto', paddingTop: '10px', marginBottom: '8px' }}>
                  {renderSignature()}
                </div>
              )}

              <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '8.5px', color: '#64748B' }}>
                <span>Mecura • Laudo Médico de Aptidão Psicomotora e Cognitiva</span>
                <span style={{ fontWeight: 700, color: '#1E1B4B' }}>Página {pIdx + 1} de {pages.length}</span>
                <span>Válido em todo o território nacional (Art. 165 CTB / RDC 660 ANVISA)</span>
              </div>
            </div>
          );
        })}
      </div>
    );

    root.render(<PdfComponent />);
    await new Promise(resolve => setTimeout(resolve, 600));

    const pageElements = container.querySelectorAll<HTMLElement>('.psychomotor-pdf-page');
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });

    if (pageElements.length > 0) {
      for (let i = 0; i < pageElements.length; i++) {
        const pageEl = pageElements[i];
        const canvas = await safeHtml2Canvas(pageEl);
        const imgData = canvas.toDataURL('image/jpeg', 0.85);
        if (i > 0) {
          pdf.addPage('a4', 'portrait');
        }
        pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      }
    }

    const filename = `Laudo_Psicomotor_${sanitizedUserName.replace(/\s+/g, '_')}.pdf`;
    const resultBlob = pdf.output('blob');
    if (!patientData?.returnBlob) {
      await deliverPdfBlob(resultBlob, filename);
    }
    return resultBlob;
  } finally {
    root.unmount();
    if (container.parentNode) {
      document.body.removeChild(container);
    }
  }
};

export interface PsychologicalTestResultItem {
  id: string;
  name: string;
  shortName?: string;
  applied: boolean;
  score: number | string;
  maxScore?: number;
  classification: string;
  clinicalInterpretation?: string;
  cutoffText?: string;
}

export interface PsychologicalReportData {
  reportType?: 'inicial' | 'evolutivo';
  customPatientName?: string;
  cpf?: string;
  birthDate?: string;
  emissionDate?: string;
  psychologistName?: string;
  psychologistCrp?: string;
  purpose?: string;
  demandDescription?: string;
  technicalProcedures?: string;
  clinicalAnalysis?: string;
  diagnosticHypothesis?: string;
  conclusion?: string;
  observations?: string;
  evolutionSummary?: string;
  selectedTests?: PsychologicalTestResultItem[];
  returnBlob?: boolean;
}

export const generatePsychologicalReportPDF = async (userName: string, reportData?: PsychologicalReportData) => {
  const sanitize = (text: string) => {
    return (text || '').replace(/[–—]/g, '-').replace(/[^\x0A\x0D\x20-\x7E\xA0-\xFF\u0152\u0153\u0178]/g, '');
  };

  const isEvolutivo = reportData?.reportType === 'evolutivo';
  const rawUserName = reportData?.customPatientName || userName || 'Paciente';
  const sanitizedUserName = sanitize(rawUserName);
  
  const birthDateText = sanitize(reportData?.birthDate || 'Não informada');
  const cpfText = sanitize(reportData?.cpf || 'Não informado');
  const emissionDateStr = reportData?.emissionDate || format(new Date(), 'dd/MM/yyyy');
  
  const psicoName = reportData?.psychologistName || "Marco Antônio Boastik";
  const psicoCrp = reportData?.psychologistCrp || "CRP 08/49215";

  const defaultPurpose = isEvolutivo
    ? "Relatório de Acompanhamento Psicológico Evolutivo para Registro da Evolução Clínica, Resposta Psicoterapêutica e Manejo em Saúde Mental"
    : "Relatório de Acompanhamento Psicológico Inicial para Acolhimento, Investigação Clínica, Rastreio Psicométrico e Planejamento Psicoterapêutico";
  const rawPurpose = reportData?.purpose || defaultPurpose;
  const purposeText = sanitize(rawPurpose.replace(/\s*(e|&)\s*pericial/gi, '').replace(/\s*pericial/gi, ''));
  const demandText = sanitize(reportData?.demandDescription || (isEvolutivo 
    ? "Paciente em acompanhamento psicológico continuado. Apresenta evolução do quadro emocional prévio, com foco no monitoramento de estressores, regulação afetiva, qualidade do sono e sustentação das metas terapêuticas estabelecidas."
    : "Paciente comparece para acolhimento e avaliação psicológica inicial, relatando queixas emocionais marcadas por sobrecarga psicofísica, tensão ansiosa, oscilações do humor e impactos no desempenho e qualidade de vida."));
  const procText = sanitize(reportData?.technicalProcedures || "Realizadas sessões clínicas psicológicas semiestruturadas, escuta qualificada da história de vida, exame detalhado das funções psíquicas superiores e aplicação de instrumentos psicométricos de rastreio clínico padronizados, em estrita consonância com a Resolução CFP nº 06/2019 do Conselho Federal de Psicologia.");
  const analysisText = sanitize(reportData?.clinicalAnalysis || "Ao exame psíquico atual, o(a) paciente apresenta-se lúcido(a) e orientado(a) autopsiquicamente e alopsiquicamente, com discurso coerente e atitude colaborativa. Observa-se afeto congruente com as demandas relatadas, com mobilização para a psicoterapia e preservação do juízo crítico da realidade. Evidencia-se necessidade de suporte psicológico contínuo para consolidação da regulação emocional.");
  const diagText = sanitize(reportData?.diagnosticHypothesis || "F41.1 - Transtorno de Ansiedade Generalizada / F43.2 - Transtorno de Adaptação com Sintomas Emocionais");
  const conclusionText = sanitize(reportData?.conclusion || (isEvolutivo
    ? "Com base no acompanhamento psicológico evolutivo, constata-se engajamento no processo psicoterapêutico. Recomenda-se a continuidade das sessões regulares para fortalecimento das estratégias de autorregulação e acompanhamento multidisciplinar integrativo."
    : "Conclui-se que o(a) paciente apresenta demandas que justificam acompanhamento psicológico regular para estabilização emocional, fortalecimento de recursos adaptativos e promoção de saúde mental em conjunto com a equipe multidisciplinar."));
  const observationsText = sanitize(reportData?.observations || "De acordo com a Resolução CFP nº 06/2019, este documento de acompanhamento psicológico possui caráter sigiloso e técnico-científico, refletindo a avaliação clínica do(a) paciente. Não constitui laudo pericial ou prescrição médica farmacológica.");

  const appliedTests = (reportData?.selectedTests || []).filter(t => t.applied);

  interface PsychBlock {
    id: string;
    kind: 'patient-card' | 'section' | 'mental-exam-grid' | 'diag-box' | 'normative-note' | 'psychometric-scales';
    title?: string;
    content?: string;
  }

  const allBlocks: PsychBlock[] = [
    { id: 'patient-card', kind: 'patient-card' },
    { id: 'sec-1', kind: 'section', title: '1. IDENTIFICAÇÃO DO SOLICITANTE E FINALIDADE DO ACOMPANHAMENTO', content: purposeText },
    { id: 'sec-2', kind: 'section', title: isEvolutivo ? '2. HISTÓRICO DO ATENDIMENTO & DEMANDA CLÍNICA' : '2. DESCRIÇÃO DA DEMANDA E HISTÓRICO CLÍNICO-PSICOLÓGICO', content: demandText },
    { id: 'sec-3', kind: 'section', title: '3. PROCEDIMENTOS E INSTRUMENTOS TÉCNICO-CIENTÍFICOS (RES. CFP Nº 06/2019)', content: procText },
  ];

  if (appliedTests.length > 0) {
    allBlocks.push({ id: 'scales-table', kind: 'psychometric-scales' });
  }

  allBlocks.push(
    { id: 'sec-4', kind: 'section', title: isEvolutivo ? '4. EVOLUÇÃO CLÍNICA, RESPOSTA PSICOTERAPÊUTICA E EXAME PSÍQUICO' : '4. ANÁLISE PSICOLÓGICA E EXAME DO ESTADO MENTAL', content: analysisText },
    { id: 'mental-grid', kind: 'mental-exam-grid' },
    { id: 'sec-5', kind: 'diag-box', title: '5. HIPÓTESE DIAGNÓSTICA NOSOLÓGICA (CID-10 / CID-11)', content: diagText },
    { id: 'sec-6', kind: 'section', title: isEvolutivo ? '6. PARECER CONCLUSIVO E DIRETRIZES DE EVOLUÇÃO' : '6. CONCLUSÃO TÉCNICA E ENCAMINHAMENTO TERAPÊUTICO', content: conclusionText },
    { id: 'sec-7', kind: 'normative-note', title: '7. RECOMENDAÇÕES CLÍNICAS, SIGILO E VALIDADE DO DOCUMENTO', content: observationsText }
  );

  const renderPsychBlock = (block: PsychBlock) => {
    switch (block.kind) {
      case 'patient-card':
        return (
          <div style={{ backgroundColor: '#FAF5FF', border: '1px solid #D8B4FE', borderRadius: '8px', padding: '10px 14px', fontSize: '10.5px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 0.85fr', gap: '8px' }}>
              <div>
                <p style={{ margin: '0 0 3px 0' }}>
                  <span style={{ fontWeight: 800, color: '#3B0764' }}>PACIENTE AVALIADO(A): </span>
                  <span style={{ fontWeight: 700, color: '#1F2937' }}>{sanitizedUserName}</span>
                </p>
                <p style={{ margin: 0 }}>
                  <span style={{ fontWeight: 800, color: '#3B0764' }}>DATA DE NASCIMENTO: </span>
                  <span style={{ color: '#1F2937' }}>{birthDateText}</span>
                </p>
              </div>
              <div style={{ borderLeft: '1px solid #E9D5FF', paddingLeft: '12px' }}>
                <p style={{ margin: '0 0 3px 0' }}>
                  <span style={{ fontWeight: 800, color: '#3B0764' }}>CPF: </span>
                  <span style={{ color: '#1F2937', fontWeight: 600 }}>{cpfText}</span>
                </p>
                <p style={{ margin: 0 }}>
                  <span style={{ fontWeight: 800, color: '#3B0764' }}>DATA DA EMISSÃO: </span>
                  <span style={{ color: '#1F2937', fontWeight: 600 }}>{emissionDateStr}</span>
                </p>
              </div>
            </div>
          </div>
        );

      case 'section':
        return (
          <div>
            <h4 style={{ margin: '0 0 4px 0', paddingBottom: '3px', fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.4px', color: '#581C87', borderBottom: '1px solid #E9D5FF' }}>
              {block.title}
            </h4>
            <p style={{ margin: 0, fontSize: '10.8px', lineHeight: '1.52', textAlign: 'justify', color: '#334155' }}>
              {block.content}
            </p>
          </div>
        );

      case 'psychometric-scales':
        return (
          <div style={{ backgroundColor: '#FAF5FF', border: '1.5px solid #D8B4FE', borderRadius: '8px', padding: '10px 12px', marginTop: '4px', marginBottom: '4px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', borderBottom: '1px solid #E9D5FF', paddingBottom: '4px' }}>
              <span style={{ fontSize: '9.5px', fontWeight: 800, color: '#3B0764', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                Instrumentos e Escalas Psicométricas Padronizadas Aplicadas
              </span>
              <span style={{ fontSize: '8.5px', fontWeight: 700, backgroundColor: '#E9D5FF', color: '#581C87', padding: '1px 6px', borderRadius: '4px' }}>
                {appliedTests.length} {appliedTests.length === 1 ? 'escala utilizada' : 'escalas utilizadas'}
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {appliedTests.map((test, idx) => (
                <div key={test.id || idx} style={{ backgroundColor: '#FFFFFF', border: '1px solid #E9D5FF', borderRadius: '6px', padding: '7px 10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '3px' }}>
                    <span style={{ fontSize: '10px', fontWeight: 800, color: '#3B0764' }}>
                      {sanitize(test.name)}
                    </span>
                    <span style={{ fontSize: '9.5px', fontWeight: 800, backgroundColor: '#F3E8FF', color: '#6B21A8', padding: '2px 8px', borderRadius: '4px', border: '1px solid #D8B4FE' }}>
                      Escore: {test.score}{test.maxScore ? ` / ${test.maxScore}` : ''} pts
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '8px', fontSize: '9.5px', alignItems: 'baseline' }}>
                    <div>
                      <span style={{ fontWeight: 800, color: '#581C87' }}>Classificação: </span>
                      <span style={{ fontWeight: 700, color: '#1E293B' }}>{sanitize(test.classification)}</span>
                    </div>
                  </div>

                  {test.clinicalInterpretation && (
                    <p style={{ margin: '3px 0 0 0', fontSize: '9px', lineHeight: '1.4', color: '#475569', textAlign: 'justify' }}>
                      {sanitize(test.clinicalInterpretation)}
                    </p>
                  )}

                  {test.cutoffText && (
                    <p style={{ margin: '2px 0 0 0', fontSize: '8px', color: '#7E22CE', fontStyle: 'italic' }}>
                      Referência: {sanitize(test.cutoffText)}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        );

      case 'mental-exam-grid':
        return (
          <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '6px', padding: '8px 12px' }}>
            <p style={{ margin: '0 0 5px 0', fontSize: '9.5px', fontWeight: 800, color: '#3B0764', textTransform: 'uppercase', letterSpacing: '0.3px' }}>
              Síntese Estruturada das Funções Psíquicas Avaliadas
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', fontSize: '9.5px', color: '#334155' }}>
              <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '4px', padding: '4px 7px' }}>
                <span style={{ fontWeight: 800, color: '#581C87', display: 'block', fontSize: '8.8px' }}>CONSCIÊNCIA & ORIENTAÇÃO</span>
                <span>Lúcido(a), orientado(a) no tempo e espaço</span>
              </div>
              <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '4px', padding: '4px 7px' }}>
                <span style={{ fontWeight: 800, color: '#581C87', display: 'block', fontSize: '8.8px' }}>PENSAMENTO & JUÍZO CRÍTICO</span>
                <span>Curso lógico, coerente, juízo preservado</span>
              </div>
              <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '4px', padding: '4px 7px' }}>
                <span style={{ fontWeight: 800, color: '#581C87', display: 'block', fontSize: '8.8px' }}>HUMOR, AFETO & SONO</span>
                <span>{isEvolutivo ? 'Evolução estável, foco em regulação' : 'Ansiedade reativa, hipervigilância'}</span>
              </div>
            </div>
          </div>
        );

      case 'diag-box':
        return (
          <div style={{ backgroundColor: '#FAF5FF', border: '1.5px solid #D8B4FE', borderLeft: '4px solid #6B21A8', borderRadius: '6px', padding: '9px 12px' }}>
            <h4 style={{ margin: '0 0 3px 0', fontSize: '9.5px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.4px', color: '#581C87' }}>
              {block.title}
            </h4>
            <p style={{ margin: 0, fontSize: '11px', fontWeight: 800, color: '#3B0764', lineHeight: '1.4' }}>
              {block.content}
            </p>
          </div>
        );

      case 'normative-note':
        return (
          <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '6px', padding: '8px 12px' }}>
            <h4 style={{ margin: '0 0 3px 0', fontSize: '9.5px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.4px', color: '#581C87' }}>
              {block.title}
            </h4>
            <p style={{ margin: 0, fontSize: '9.8px', lineHeight: '1.45', textAlign: 'justify', color: '#475569' }}>
              {block.content}
            </p>
          </div>
        );
    }
  };

  const renderHeader = (isContinuation: boolean) => (
    <div style={{ marginBottom: isContinuation ? '10px' : '12px' }}>
      <div className="flex items-start justify-between pb-2.5 mb-2.5 pt-0" style={{ borderBottom: '2px solid #3B0764' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h2 className="text-2xl font-black tracking-tight m-0 leading-none" style={{ color: '#3B0764' }}>MECURA</h2>
            <span style={{ fontSize: '9px', fontWeight: 800, backgroundColor: '#FAF5FF', color: '#6B21A8', padding: '2px 7px', borderRadius: '4px', border: '1px solid #D8B4FE', textTransform: 'uppercase' }}>
              ACOMPANHAMENTO PSICOLÓGICO
            </span>
          </div>
          <p className="text-[9.5px] font-bold tracking-wider uppercase m-0 leading-none mt-1" style={{ color: '#6B21A8' }}>
            DEPARTAMENTO DE PSICOLOGIA CLÍNICA & SAÚDE MENTAL
          </p>
        </div>
        <div className="text-right">
          <h3 className="text-xs font-bold m-0" style={{ color: '#3B0764', lineHeight: '1.25' }}>{psicoName}</h3>
          <p className="text-[10px] font-semibold m-0" style={{ color: '#6B21A8', marginTop: '1px', lineHeight: '1.2' }}>Psicólogo Clínico</p>
          <p className="text-[10px] font-bold m-0" style={{ color: '#64748B', marginTop: '1px', lineHeight: '1.2' }}>{psicoCrp}</p>
        </div>
      </div>

      {!isContinuation && (
        <div className="text-center mb-1">
          <h1 className="text-base font-black tracking-widest uppercase mb-0.5 m-0" style={{ color: '#3B0764' }}>
            {isEvolutivo
              ? 'RELATÓRIO DE ACOMPANHAMENTO PSICOLÓGICO (EVOLUTIVO)'
              : 'RELATÓRIO DE ACOMPANHAMENTO PSICOLÓGICO (INICIAL)'}
          </h1>
          <p className="text-[9px] font-bold uppercase tracking-wider m-0" style={{ color: '#6B21A8' }}>
            DOCUMENTO TÉCNICO DE ACOMPANHAMENTO • RESOLUÇÃO CFP Nº 06/2019
          </p>
        </div>
      )}
    </div>
  );

  const renderSignature = () => (
    <div style={{ marginTop: '14px', paddingTop: '10px', borderTop: '1px solid #E9D5FF' }}>
      <div className="flex items-end justify-between">
        <div className="text-[9px] space-y-0.5" style={{ color: '#64748B', lineHeight: '1.4' }}>
          <p className="m-0 font-bold" style={{ color: '#3B0764' }}>Mecura Saúde Mental • Atendimento Psicológico Especializado</p>
          <p className="m-0">Documento técnico com validade clínica conforme Código de Ética Profissional do Psicólogo.</p>
          <p className="m-0">Data de Emissão: <strong>{emissionDateStr}</strong> • Registro Profissional: <strong>{psicoCrp}</strong></p>
        </div>

        <div className="text-center flex flex-col items-center" style={{ minWidth: '220px' }}>
          <div style={{ width: '190px', borderBottom: '1.5px solid #3B0764', marginBottom: '5px', height: '12px' }} />
          <p className="text-xs font-bold m-0 leading-tight" style={{ color: '#3B0764' }}>{psicoName}</p>
          <p className="text-[9.5px] font-semibold m-0 leading-tight" style={{ color: '#6B21A8' }}>Psicólogo Clínico</p>
          <p className="text-[9.5px] font-mono m-0 leading-tight" style={{ color: '#4B5563' }}>{psicoCrp}</p>
        </div>
      </div>
    </div>
  );

  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.width = '794px';
  container.style.zIndex = '-9999';
  container.style.opacity = '1';
  container.style.pointerEvents = 'none';
  document.body.appendChild(container);

  const root = createRoot(container);

  try {
    const MeasurePass = () => (
      <div style={{ fontFamily: 'ui-sans-serif, system-ui, -apple-system, sans-serif', width: '794px', padding: '28px 38px', boxSizing: 'border-box', backgroundColor: '#FFFFFF' }}>
        <div id="psico-measure-header-first">{renderHeader(false)}</div>
        <div id="psico-measure-header-cont">{renderHeader(true)}</div>
        <div id="psico-measure-sig">{renderSignature()}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
          {allBlocks.map((b, idx) => (
            <div key={`psico-measure-${b.id || idx}-${idx}`} data-psico-idx={idx}>
              {renderPsychBlock(b)}
            </div>
          ))}
        </div>
      </div>
    );

    root.render(<MeasurePass />);
    await new Promise(resolve => setTimeout(resolve, 250));

    const headerFirstH = container.querySelector<HTMLElement>('#psico-measure-header-first')?.offsetHeight || 105;
    const headerContH = container.querySelector<HTMLElement>('#psico-measure-header-cont')?.offsetHeight || 65;
    const sigH = container.querySelector<HTMLElement>('#psico-measure-sig')?.offsetHeight || 80;
    const blockEls = Array.from(container.querySelectorAll<HTMLElement>('[data-psico-idx]'));
    const blockHeights = blockEls.map(el => el.offsetHeight);

    const USABLE_PAGE_H = 1123 - 56 - 26;
    const GAP = 9;

    const pages: PsychBlock[][] = [];
    let cursor = 0;

    while (cursor < allBlocks.length) {
      const isFirst = pages.length === 0;
      const availH = USABLE_PAGE_H - (isFirst ? headerFirstH : headerContH);
      const pageBlocks: PsychBlock[] = [];
      let usedH = 0;

      while (cursor < allBlocks.length) {
        const h = blockHeights[cursor] || 45;
        const g = pageBlocks.length > 0 ? GAP : 0;
        const isLastBlock = cursor === allBlocks.length - 1;
        const extraSig = isLastBlock ? sigH + 14 : 0;

        if (pageBlocks.length > 0 && usedH + g + h + extraSig > availH) {
          break;
        }
        pageBlocks.push(allBlocks[cursor]);
        usedH += g + h;
        cursor++;
      }
      pages.push(pageBlocks);
    }

    const PdfComponent = () => (
      <div style={{ fontFamily: 'ui-sans-serif, system-ui, -apple-system, sans-serif', width: '794px', backgroundColor: '#F8FAFC', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {pages.map((pageBlocks, pIdx) => {
          const isLastPage = pIdx === pages.length - 1;
          return (
            <div
              key={`psico-page-${pIdx}`}
              className="psychological-pdf-page relative box-border flex flex-col justify-between"
              style={{
                width: '794px',
                height: '1123px',
                minHeight: '1123px',
                maxHeight: '1123px',
                padding: '28px 38px',
                backgroundColor: '#FFFFFF',
                color: '#111827',
                boxSizing: 'border-box',
                border: '1px solid #E2E8F0',
                overflow: 'hidden'
              }}
            >
              <div>
                {renderHeader(pIdx > 0)}
                <div style={{ display: 'flex', flexDirection: 'column', gap: `${GAP}px` }}>
                  {pageBlocks.map((b, bIdx) => (
                    <div key={`psico-p${pIdx}-${b.id || bIdx}-${bIdx}`}>{renderPsychBlock(b)}</div>
                  ))}
                </div>
                {isLastPage && renderSignature()}
              </div>

              <div style={{ borderTop: '1px solid #E9D5FF', paddingTop: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '8.5px', color: '#6B7280' }}>
                <span>Mecura Saúde Mental • Departamento de Psicologia Clínica</span>
                <span style={{ fontWeight: 700, color: '#3B0764' }}>Página {pIdx + 1} de {pages.length}</span>
                <span>Resolução CFP nº 06/2019 • Documento Sigiloso</span>
              </div>
            </div>
          );
        })}
      </div>
    );

    root.render(<PdfComponent />);
    await new Promise(resolve => setTimeout(resolve, 600));

    const pageElements = container.querySelectorAll<HTMLElement>('.psychological-pdf-page');
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });

    if (pageElements.length > 0) {
      for (let i = 0; i < pageElements.length; i++) {
        const pageEl = pageElements[i];
        const canvas = await safeHtml2Canvas(pageEl);
        const imgData = canvas.toDataURL('image/jpeg', 0.85);
        if (i > 0) {
          pdf.addPage('a4', 'portrait');
        }
        pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      }
    }

    const filename = `Laudo_Psicologico_${sanitizedUserName.replace(/\s+/g, '_')}.pdf`;
    const resultBlob = pdf.output('blob');
    if (!reportData?.returnBlob) {
      await deliverPdfBlob(resultBlob, filename);
    }
    return resultBlob;
  } finally {
    root.unmount();
    if (container.parentNode) {
      document.body.removeChild(container);
    }
  }
};

export interface AgronomicReportData {
  patientId?: string;
  customPatientName?: string;
  cpf?: string;
  birthDate?: string;
  emissionDate?: string;
  agronomistName?: string;
  agronomistCrea?: string;
  diagnosis?: string;
  prescribedProducts?: string;
  dailyDoseMg?: number;
  targetPlants?: number;
  plantsPerCycle?: number;
  seedsNeeded?: number;
  dryFlowerKg?: string;
  dryFlowerMarginKg?: string;
  wetFlowerKg?: string;
  htmlContent?: string;
  customText?: string;
  answers?: Record<string, any>;
  returnBlob?: boolean;
}

export const generateAgronomicReportPDF = async (userName: string, agronomicData?: AgronomicReportData) => {
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.width = '794px';
  container.style.zIndex = '-9999';
  container.style.opacity = '1';
  container.style.pointerEvents = 'none';
  document.body.appendChild(container);

  const storeState = useStore.getState();
  const patientAnswers = agronomicData?.answers || storeState.answers || {};
  const rawPatientName = (agronomicData?.customPatientName || userName || storeState.userName || 'Paciente').trim();
  const sanitizedUserName = rawPatientName.toUpperCase();
  const patientCpf = agronomicData?.cpf || patientAnswers?.cpf || storeState.userCpf || 'Não informado';
  const patientBirthDate = agronomicData?.birthDate || patientAnswers?.birthDate || storeState.userBirthDate || 'Não informada';
  const emissionDate = agronomicData?.emissionDate || format(new Date(), 'dd/MM/yyyy');
  const rawAgroName = agronomicData?.agronomistName || 'Wilian Dalenogare Pereira';
  const agronomistName = rawAgroName.replace(/^Eng\.?\s*Agr\.?\s*/i, '').trim() || 'Wilian Dalenogare Pereira';
  const rawAgroCrea = agronomicData?.agronomistCrea || 'CREA-BA Nº 052193520-2';
  const agronomistCrea = /172\.?458|CREA-PR/i.test(rawAgroCrea) ? 'CREA-BA Nº 052193520-2' : rawAgroCrea;

  const objectivesArray = (Array.isArray(patientAnswers?.objectives) && patientAnswers.objectives.length > 0)
    ? patientAnswers.objectives
    : (patientAnswers?.objective ? [String(patientAnswers.objective)] : []);

  const personalized = generatePersonalizedClinicalReport({
    patientName: rawPatientName,
    birthDate: patientBirthDate,
    cpf: patientCpf,
    sex: patientAnswers?.sex,
    height: patientAnswers?.height,
    weight: patientAnswers?.weight,
    objectives: objectivesArray,
    intensity: patientAnswers?.intensity,
    duration: patientAnswers?.duration,
    description: patientAnswers?.description,
    diseaseOrigin: patientAnswers?.diseaseOrigin,
    remedios: patientAnswers?.remedios,
    remedios_details: patientAnswers?.remedios_details,
    doenca_cronica: patientAnswers?.doenca_cronica,
    doenca_cronica_details: patientAnswers?.doenca_cronica_details,
    tratamento_atual: patientAnswers?.tratamento_atual,
    tratamento_atual_details: patientAnswers?.tratamento_atual_details,
    cirurgia: patientAnswers?.cirurgia,
    cirurgia_details: patientAnswers?.cirurgia_details,
    alergia: patientAnswers?.alergia,
    alergia_details: patientAnswers?.alergia_details,
    digestivo: patientAnswers?.digestivo,
    digestivo_details: patientAnswers?.digestivo_details,
    dor_cabeca: patientAnswers?.dor_cabeca,
    dor_cabeca_details: patientAnswers?.dor_cabeca_details,
    cansado: patientAnswers?.cansado,
    cannabis: patientAnswers?.cannabis,
    cannabis_details: patientAnswers?.cannabis_details,
    arritmia: patientAnswers?.arritmia,
    arritmia_details: patientAnswers?.arritmia_details,
    tristeza: patientAnswers?.tristeza,
    foco: patientAnswers?.foco,
    memoria: patientAnswers?.memoria,
    irritado: patientAnswers?.irritado,
    estresse: patientAnswers?.estresse,
    panico: patientAnswers?.panico,
    panico_details: patientAnswers?.panico_details,
    ansiedade_diag: patientAnswers?.ansiedade_diag,
    ansiedade_diag_details: patientAnswers?.ansiedade_diag_details,
    adhdTestResult: patientAnswers?.adhdTestResult,
    autismTestResult: patientAnswers?.autismTestResult,
    hcPlantCalculator: patientAnswers?.hcPlantCalculator,
    mainSymptoms: patientAnswers?.mainSymptoms,
    pathology: patientAnswers?.pathology,
    answers: patientAnswers
  }, 'inicial');

  const diagnosis = agronomicData?.diagnosis || personalized.agronomic.diagnosis;

  // Determine unified, 100% judge-verifiable dailyMg, targetPlants, yieldPerPlantGrams, cycles & biomass
  const requestedDailyMg = Number(agronomicData?.dailyDoseMg || personalized.agronomic.dailyDoseMg || 1764);
  const requestedTargetPlants = agronomicData?.targetPlants
    ? Number(agronomicData.targetPlants)
    : personalized.agronomic.targetPlants
    ? Number(personalized.agronomic.targetPlants)
    : undefined;

  const metrics = calculateAgronomicMetrics(requestedDailyMg, requestedTargetPlants, {
    alignDoseIfOutOfRange: true
  });

  const dailyMg = metrics.dailyDoseMg;
  const targetPlants = metrics.targetPlants;
  const seedsNeeded = metrics.seedsNeeded;

  const rawPrescribedProductsText = (agronomicData?.prescribedProducts || '').trim();
  const prescribedProductsText = syncPrescribedProductsWithDailyDose(rawPrescribedProductsText, dailyMg);

  const rawCustomAgroText = (agronomicData?.customText || personalized.agronomic.text || '').trim();
  const customAgroText = syncAgronomicTextWithParameters(rawCustomAgroText, {
    patientName: sanitizedUserName,
    cpf: patientCpf,
    diagnosis,
    dailyDoseMg: dailyMg,
    targetPlants,
    prescribedProducts: prescribedProductsText
  });

  const narrative = buildUniquePatientAgronomicNarrative({
    patientName: sanitizedUserName,
    cpf: patientCpf,
    diagnosis,
    prescribedProducts: prescribedProductsText,
    metrics
  });

  const monthlyMg = metrics.monthlyMg;
  const annualMg = metrics.annualMg;
  const monthlyGrams = metrics.monthlyGramsStr;
  const annualGrams = metrics.annualGramsStr;
  const dryFlowerKgStr = metrics.dryFlowerBaseKgStr;
  const dryFlowerMarginKgStr = metrics.dryFlowerMarginKgStr;
  const wetFlowerKgStr = metrics.wetFlowerKgStr;

  // Helper to split any long paragraph into smaller sentence chunks so a single paragraph never leaves large page gaps
  const splitLongParagraph = (text: string, maxChars = 420): string[] => {
    const trimmed = text.trim();
    if (trimmed.length <= maxChars) return [trimmed];
    const sentences = trimmed.split(/(?<=[.!?])\s+/);
    const chunks: string[] = [];
    let current = '';
    for (const s of sentences) {
      if (current && (current.length + 1 + s.length) > maxChars) {
        chunks.push(current.trim());
        current = s;
      } else {
        current = current ? `${current} ${s}` : s;
      }
    }
    if (current.trim()) chunks.push(current.trim());
    return chunks.length > 0 ? chunks : [trimmed];
  };

  // Parse customAgroText into granular blocks so each paragraph/section paginates cleanly without clipping
  const agroCustomBlocks: { title?: string; paragraph: string }[] = [];
  if (customAgroText) {
    const majorParts = customAgroText.split(/\n\s*(?=(?:1\.|2\.|3\.)\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ])/);
    if (majorParts.length > 1) {
      majorParts.forEach(part => {
        const lines = part.trim().split('\n').map(l => l.trim()).filter(Boolean);
        if (lines.length > 0) {
          const firstLine = lines[0];
          if (/^(?:1\.|2\.|3\.)\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(firstLine)) {
            const bodyLines = lines.slice(1).flatMap(l => splitLongParagraph(l));
            if (bodyLines.length > 0) {
              bodyLines.forEach((p, idx) => {
                agroCustomBlocks.push({
                  title: idx === 0 ? firstLine : undefined,
                  paragraph: p
                });
              });
            } else {
              agroCustomBlocks.push({ title: firstLine, paragraph: '' });
            }
          } else {
            lines.flatMap(l => splitLongParagraph(l)).forEach(p => {
              agroCustomBlocks.push({ paragraph: p });
            });
          }
        }
      });
    } else {
      const rawParas = customAgroText.split(/\n+/).map(p => p.trim()).filter(Boolean);
      rawParas.flatMap(p => splitLongParagraph(p)).forEach(p => {
        agroCustomBlocks.push({ paragraph: p });
      });
    }
  }

  // Split prescribedProductsText into individual medication blocks so 5, 9, or 15 items paginate cleanly across pages without ever clipping at the footer
  const prescribedItemChunks: string[] = [];
  if (prescribedProductsText) {
    const rawItems = prescribedProductsText
      .split(/\n\s*\n+|\n(?=\d+[\.\)]\s)/)
      .map(chunk => chunk.trim())
      .filter(Boolean);
    if (rawItems.length > 0) {
      prescribedItemChunks.push(...rawItems);
    } else {
      prescribedItemChunks.push(prescribedProductsText.trim());
    }
  }

  interface AgroBlock {
    id: string;
    render: () => React.ReactNode;
  }

  const agroBlocks: AgroBlock[] = [
    {
      id: 'qualificacao',
      render: () => (
        <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 0.9fr', gap: '10px', backgroundColor: '#FFFFFF', border: '1.5px solid #CBD5E1', borderRadius: '6px', padding: '8px 12px' }}>
          <div>
            <p style={{ margin: 0, fontSize: '8px', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Identificação do Paciente Requerente</p>
            <p style={{ margin: '1px 0 0 0', fontSize: '11.5px', fontWeight: '800', color: '#0F172A' }}>Paciente: {sanitizedUserName}</p>
            <p style={{ margin: '1px 0 0 0', fontSize: '10px', color: '#334155' }}>CPF PACIENTE: <strong>{patientCpf}</strong></p>
            <p style={{ margin: '1px 0 0 0', fontSize: '9.5px', color: '#475569' }}>
              Indicação Clínica: <strong>{diagnosis}</strong>
            </p>
          </div>
          <div style={{ borderLeft: '1px solid #E2E8F0', paddingLeft: '10px' }}>
            <p style={{ margin: 0, fontSize: '8px', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Responsável Técnico Pericial</p>
            <p style={{ margin: '1px 0 0 0', fontSize: '11px', fontWeight: '800', color: '#0F172A' }}>Eng. Agr. {agronomistName}</p>
            <p style={{ margin: '1px 0 0 0', fontSize: '10px', color: '#334155' }}>Registro Profissional: <strong>{agronomistCrea}</strong></p>
            <p style={{ margin: '1px 0 0 0', fontSize: '9px', color: '#059669', fontWeight: '600' }}>
              Perito em Fitotecnia & Fitoquímica Canabinoide
            </p>
          </div>
        </div>
      )
    },
    ...narrative.section1Paragraphs.map((para, idx) => ({
      id: idx === 0 ? 'sec-1-head' : `sec-1-p${idx + 1}`,
      render: () => (
        <div>
          {idx === 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
              <span style={{ width: '3px', height: '12px', backgroundColor: '#059669', borderRadius: '2px' }}></span>
              <h2 style={{ margin: 0, fontSize: '10.5px', fontWeight: '800', color: '#065F46', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                {narrative.section1Title}
              </h2>
            </div>
          )}
          <p style={{ margin: 0, fontSize: '9.9px', lineHeight: '1.44', textAlign: 'justify', color: '#334155', textIndent: '16px' }}>
            {para}
          </p>
        </div>
      )
    })),
    ...narrative.section2Paragraphs.map((para, idx) => ({
      id: idx === 0 ? 'sec-2-head' : `sec-2-p${idx + 1}`,
      render: () => (
        <div>
          {idx === 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
              <span style={{ width: '3px', height: '12px', backgroundColor: '#059669', borderRadius: '2px' }}></span>
              <h2 style={{ margin: 0, fontSize: '10.5px', fontWeight: '800', color: '#065F46', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                {narrative.section2Title}
              </h2>
            </div>
          )}
          <p style={{ margin: 0, fontSize: '9.9px', lineHeight: '1.44', textAlign: 'justify', color: '#334155', textIndent: '16px' }}>
            {para}
          </p>
        </div>
      )
    })),
    ...(agroCustomBlocks.length > 0
      ? agroCustomBlocks.map((sec, sIdx) => ({
          id: sIdx === 0 ? 'sec-3-first' : `sec-3-custom-${sIdx}`,
          render: () => (
            <div>
              {sIdx === 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                  <span style={{ width: '3px', height: '12px', backgroundColor: '#059669', borderRadius: '2px' }}></span>
                  <h2 style={{ margin: 0, fontSize: '10.5px', fontWeight: '800', color: '#065F46', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                    3. Anamnese da Triagem, Prescrição Médica e Demanda Terapêutica Individual
                  </h2>
                </div>
              )}
              <div style={{ backgroundColor: '#F8FAFC', borderLeft: '3px solid #059669', borderTop: '1px solid #E2E8F0', borderRight: '1px solid #E2E8F0', borderBottom: '1px solid #E2E8F0', borderRadius: '4px', padding: '5px 9px', fontSize: '9.6px', lineHeight: '1.42', textAlign: 'justify', color: '#1E293B' }}>
                {sec.title && (
                  <p style={{ margin: sec.paragraph ? '0 0 2px 0' : 0, fontSize: '9.2px', fontWeight: '800', color: '#065F46', textTransform: 'uppercase', letterSpacing: '0.2px' }}>
                    {sec.title}
                  </p>
                )}
                {sec.paragraph && (
                  <p style={{ margin: 0 }}>
                    {sec.paragraph}
                  </p>
                )}
              </div>
            </div>
          )
        }))
      : [
          {
            id: 'sec-3-header',
            render: () => (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
                <span style={{ width: '3px', height: '12px', backgroundColor: '#059669', borderRadius: '2px' }}></span>
                <h2 style={{ margin: 0, fontSize: '10.5px', fontWeight: '800', color: '#065F46', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                  3. Anamnese da Triagem, Prescrição Médica e Demanda Terapêutica Individual
                </h2>
              </div>
            )
          }
        ]),
    ...prescribedItemChunks.map((itemText, pIdx) => ({
      id: `sec-3-presc-item-${pIdx}`,
      render: () => (
        <div style={{ backgroundColor: '#F0FDF4', border: '1px solid #BBF7D0', borderLeft: '3px solid #059669', borderRadius: '4px', padding: '4.5px 9px' }}>
          {pIdx === 0 && (
            <p style={{ margin: '0 0 2.5px 0', fontSize: '8.5px', fontWeight: '800', color: '#065F46', textTransform: 'uppercase', borderBottom: '1px solid #BBF7D0', paddingBottom: '2px' }}>
              Protocolo Prescrito Vinculado ao Dimensionamento (Preparações Artesanais):
            </p>
          )}
          <p style={{ margin: 0, fontSize: '9.1px', lineHeight: '1.38', color: '#064E3B', whiteSpace: 'pre-line' }}>
            {itemText}
          </p>
        </div>
      )
    })),
    {
      id: 'sec-3-concl',
      render: () => (
        <p style={{ margin: 0, fontSize: '9.9px', lineHeight: '1.44', textAlign: 'justify', color: '#334155', textIndent: '16px' }}>
          {narrative.section3Closing}
        </p>
      )
    },
    {
      id: 'sec-4',
      render: () => (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
            <span style={{ width: '3px', height: '12px', backgroundColor: '#059669', borderRadius: '2px' }}></span>
            <h2 style={{ margin: 0, fontSize: '10.5px', fontWeight: '800', color: '#065F46', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
              4. Dosimetria Farmacológica e Consumo Anual Estimado
            </h2>
          </div>
          <p style={{ margin: '0 0 4px 0', fontSize: '9.9px', color: '#334155', textAlign: 'justify', textIndent: '16px', lineHeight: '1.42' }}>
            {narrative.section4Intro}
          </p>
          <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '6px 10px', display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr', gap: '8px', fontSize: '9.8px' }}>
            <div>
              <span style={{ fontSize: '8px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Consumo Diário:</span>
              <p style={{ margin: '1px 0 0 0', fontWeight: '800', color: '#065F46', fontSize: '11px' }}>{dailyMg} mg / dia</p>
              <span style={{ fontSize: '8px', color: '#64748B' }}>Fitocanabinoides ativos</span>
            </div>
            <div style={{ borderLeft: '1px solid #E2E8F0', paddingLeft: '8px' }}>
              <span style={{ fontSize: '8px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Consumo Mensal (30 dias):</span>
              <p style={{ margin: '1px 0 0 0', fontWeight: '800', color: '#0F172A', fontSize: '11px' }}>{monthlyGrams} g / mês</p>
              <span style={{ fontSize: '8px', color: '#64748B' }}>{monthlyMg.toLocaleString('pt-BR')} mg ativos</span>
            </div>
            <div style={{ borderLeft: '1px solid #E2E8F0', paddingLeft: '8px' }}>
              <span style={{ fontSize: '8px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Consumo Anual (365 dias):</span>
              <p style={{ margin: '1px 0 0 0', fontWeight: '800', color: '#0F172A', fontSize: '11px' }}>{annualGrams} g / ano</p>
              <span style={{ fontSize: '8px', color: '#64748B' }}>{annualMg.toLocaleString('pt-BR')} mg fitocanabinoides</span>
            </div>
          </div>
        </div>
      )
    },
    ...narrative.section5Paragraphs.map((para, idx) => ({
      id: idx === 0 ? 'sec-5-head' : `sec-5-p${idx + 1}`,
      render: () => (
        <div>
          {idx === 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
              <span style={{ width: '3px', height: '12px', backgroundColor: '#059669', borderRadius: '2px' }}></span>
              <h2 style={{ margin: 0, fontSize: '10.5px', fontWeight: '800', color: '#065F46', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                5. Fitoquímica, Eficiência de Extração & Relação Flor Seca / Molhada
              </h2>
            </div>
          )}
          <p style={{ margin: 0, fontSize: '9.9px', lineHeight: '1.44', textAlign: 'justify', color: '#334155', textIndent: '16px' }}>
            {para}
          </p>
        </div>
      )
    })),
    {
      id: 'quadro-1-table',
      render: () => (
        <div>
          <h3 style={{ margin: '0 0 4px 0', fontSize: '9.8px', fontWeight: '800', color: '#065F46', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
            Quadro 1 — Memória de Cálculo & Dimensionamento Agronômico Oficial
          </h3>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '9.2px', border: '1.5px solid #CBD5E1' }}>
            <thead>
              <tr style={{ backgroundColor: '#F1F5F9', color: '#0F172A' }}>
                <th style={{ border: '1px solid #CBD5E1', padding: '4px 7px', textAlign: 'left', fontWeight: '800' }}>Parâmetro Agronômico / Terapêutico</th>
                <th style={{ border: '1px solid #CBD5E1', padding: '4px 7px', textAlign: 'center', fontWeight: '800' }}>Base de Cálculo e Referência Técnica</th>
                <th style={{ border: '1px solid #CBD5E1', padding: '4px 7px', textAlign: 'right', fontWeight: '800' }}>Quantitativo Técnico</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ border: '1px solid #CBD5E1', padding: '3.5px 7px' }}>Demanda Diária de Princípio Ativo</td>
                <td style={{ border: '1px solid #CBD5E1', padding: '3.5px 7px', textAlign: 'center' }}>Posologia Médica Prescrita</td>
                <td style={{ border: '1px solid #CBD5E1', padding: '3.5px 7px', textAlign: 'right', fontWeight: 'bold' }}>{dailyMg} mg / dia</td>
              </tr>
              <tr style={{ backgroundColor: '#F8FAFC' }}>
                <td style={{ border: '1px solid #CBD5E1', padding: '3.5px 7px' }}>Consumo Anual de Canabinoides</td>
                <td style={{ border: '1px solid #CBD5E1', padding: '3.5px 7px', textAlign: 'center' }}>365 dias de tratamento ininterrupto</td>
                <td style={{ border: '1px solid #CBD5E1', padding: '3.5px 7px', textAlign: 'right', fontWeight: 'bold' }}>{annualGrams} g / ano</td>
              </tr>
              <tr>
                <td style={{ border: '1px solid #CBD5E1', padding: '3.5px 7px' }}>Teor Fitoquímico & Eficiência de Extração</td>
                <td style={{ border: '1px solid #CBD5E1', padding: '3.5px 7px', textAlign: 'center' }}>10% peso seco × 80% recup. artesanal (÷ 0,08)</td>
                <td style={{ border: '1px solid #CBD5E1', padding: '3.5px 7px', textAlign: 'right' }}>{dryFlowerKgStr} kg base seca</td>
              </tr>
              <tr style={{ backgroundColor: '#F8FAFC' }}>
                <td style={{ border: '1px solid #CBD5E1', padding: '3.5px 7px' }}>Biomassa Seca Requerida (com 30% de margem)</td>
                <td style={{ border: '1px solid #CBD5E1', padding: '3.5px 7px', textAlign: 'center' }}>Fator × 1,30 (pragas, fungos e clima)</td>
                <td style={{ border: '1px solid #CBD5E1', padding: '3.5px 7px', textAlign: 'right', fontWeight: 'bold', color: '#065F46' }}>{dryFlowerMarginKgStr} kg secas / ano</td>
              </tr>
              <tr>
                <td style={{ border: '1px solid #CBD5E1', padding: '3.5px 7px' }}>Biomassa Fresca (Flores Molhadas)</td>
                <td style={{ border: '1px solid #CBD5E1', padding: '3.5px 7px', textAlign: 'center' }}>~78% perda hídrica ({metrics.wetPerPlantMinGrams}–{metrics.wetPerPlantMaxGrams} g/planta)</td>
                <td style={{ border: '1px solid #CBD5E1', padding: '3.5px 7px', textAlign: 'right', fontWeight: 'bold' }}>{wetFlowerKgStr} kg molhadas / ano</td>
              </tr>
              <tr style={{ backgroundColor: '#ECFDF5', fontWeight: 'bold' }}>
                <td style={{ border: '1px solid #CBD5E1', padding: '4.5px 7px', color: '#065F46' }}>Total de Plantas Recomendadas para Salvo-Conduto</td>
                <td style={{ border: '1px solid #CBD5E1', padding: '4.5px 7px', textAlign: 'center', color: '#065F46' }}>
                  120 dias/ciclo ({metrics.yieldPerPlantStr} g secas/planta)
                </td>
                <td style={{ border: '1px solid #CBD5E1', padding: '4.5px 7px', textAlign: 'right', color: '#065F46', fontSize: '10px' }}>{targetPlants} plantas anuais</td>
              </tr>
              <tr>
                <td style={{ border: '1px solid #CBD5E1', padding: '3.5px 7px' }}>Plantas em Floração por Ciclo & Sementes Anuais</td>
                <td style={{ border: '1px solid #CBD5E1', padding: '3.5px 7px', textAlign: 'center' }}>{metrics.cycleMathCheck} • +30% perda/erro</td>
                <td style={{ border: '1px solid #CBD5E1', padding: '3.5px 7px', textAlign: 'right', fontWeight: 'bold', color: '#065F46' }}>{metrics.cycleSummaryShort} • {seedsNeeded} sementes</td>
              </tr>
            </tbody>
          </table>
        </div>
      )
    },
    {
      id: 'quadro-1-cards',
      render: () => (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px', backgroundColor: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '5px 8px' }}>
          <div style={{ textAlign: 'center' }}>
            <span style={{ fontSize: '7.5px', color: '#64748B', fontWeight: '700', textTransform: 'uppercase' }}>Flor Seca Anual</span>
            <p style={{ margin: '1px 0 0 0', fontSize: '10.8px', fontWeight: '900', color: '#065F46' }}>{dryFlowerMarginKgStr} kg</p>
          </div>
          <div style={{ textAlign: 'center', borderLeft: '1px solid #E2E8F0' }}>
            <span style={{ fontSize: '7.5px', color: '#64748B', fontWeight: '700', textTransform: 'uppercase' }}>Flor Molhada</span>
            <p style={{ margin: '1px 0 0 0', fontSize: '10.8px', fontWeight: '900', color: '#0F172A' }}>{wetFlowerKgStr} kg</p>
          </div>
          <div style={{ textAlign: 'center', borderLeft: '1px solid #E2E8F0' }}>
            <span style={{ fontSize: '7.5px', color: '#64748B', fontWeight: '700', textTransform: 'uppercase' }}>Rendim./Planta</span>
            <p style={{ margin: '1px 0 0 0', fontSize: '10.8px', fontWeight: '900', color: metrics.requiresScientificJustification ? '#B45309' : '#065F46' }}>{metrics.yieldPerPlantStr} g</p>
          </div>
          <div style={{ textAlign: 'center', borderLeft: '1px solid #E2E8F0' }}>
            <span style={{ fontSize: '7.5px', color: '#64748B', fontWeight: '700', textTransform: 'uppercase' }}>Plantas / Ano</span>
            <p style={{ margin: '1px 0 0 0', fontSize: '10.8px', fontWeight: '900', color: '#065F46' }}>{targetPlants} espécimes</p>
          </div>
          <div style={{ textAlign: 'center', borderLeft: '1px solid #E2E8F0' }}>
            <span style={{ fontSize: '7.5px', color: '#64748B', fontWeight: '700', textTransform: 'uppercase' }}>Sementes Fem.</span>
            <p style={{ margin: '1px 0 0 0', fontSize: '10.8px', fontWeight: '900', color: '#0F172A' }}>{seedsNeeded} un.</p>
          </div>
        </div>
      )
    },
    ...(narrative.scientificNote
      ? [
          {
            id: 'scientific-note-body',
            render: () => (
              <div style={{ backgroundColor: '#FFFBEB', border: '1px solid #FCD34D', borderLeft: '3.5px solid #D97706', borderRadius: '6px', padding: '6px 10px', fontSize: '9.1px', lineHeight: '1.38', color: '#1E293B', textAlign: 'justify' as const }}>
                <p style={{ margin: '0 0 3px 0', fontSize: '9.4px', fontWeight: '800', color: '#92400E', textTransform: 'uppercase' }}>
                  {narrative.scientificNote!.title}
                </p>
                <p style={{ margin: '0 0 4px 0' }}>{narrative.scientificNote!.intro}</p>
                <ul style={{ margin: 0, paddingLeft: '15px' }}>
                  {narrative.scientificNote!.bullets.map((b, i) => (
                    <li key={i} style={{ marginBottom: i === narrative.scientificNote!.bullets.length - 1 ? 0 : '2px' }}>{b}</li>
                  ))}
                </ul>
              </div>
            )
          },
          {
            id: 'scientific-note-refs',
            render: () => (
              <div style={{ backgroundColor: '#FEFCE8', border: '1px solid #FDE68A', borderLeft: '3.5px solid #D97706', borderRadius: '5px', padding: '5px 10px', fontSize: '8.2px', lineHeight: '1.36', color: '#475569' }}>
                <p style={{ margin: '0 0 2px 0', fontWeight: '800', color: '#92400E', textTransform: 'uppercase' }}>Referências Científicas Citadas:</p>
                {narrative.scientificNote!.references.map((ref, i) => (
                  <p key={i} style={{ margin: i === narrative.scientificNote!.references.length - 1 ? 0 : '0 0 1.5px 0' }}>{i + 1}. {ref}</p>
                ))}
              </div>
            )
          }
        ]
      : []),
    ...narrative.section6Paragraphs.map((para, idx) => ({
      id: idx === 0 ? 'sec-6-head' : `sec-6-p${idx + 1}`,
      render: () => (
        <div>
          {idx === 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
              <span style={{ width: '3px', height: '12px', backgroundColor: '#059669', borderRadius: '2px' }}></span>
              <h2 style={{ margin: 0, fontSize: '10.5px', fontWeight: '800', color: '#065F46', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                6. Designer de Cultivo e Planejamento Operacional Rotativo
              </h2>
            </div>
          )}
          <p style={{ margin: 0, fontSize: '9.9px', lineHeight: '1.44', textAlign: 'justify', color: '#334155', textIndent: '16px' }}>
            {para}
          </p>
        </div>
      )
    })),
    ...narrative.section7Items.map((item, idx) => ({
      id: idx === 0 ? 'sec-7-head' : `sec-7-item-${idx}`,
      render: () => (
        <div>
          {idx === 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
              <span style={{ width: '3px', height: '12px', backgroundColor: '#059669', borderRadius: '2px' }}></span>
              <h2 style={{ margin: 0, fontSize: '10.5px', fontWeight: '800', color: '#065F46', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                {narrative.section7Title}
              </h2>
            </div>
          )}
          <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderLeft: '3px solid #059669', borderRadius: '4px', padding: '4.5px 9px', fontSize: '9.4px', lineHeight: '1.4', color: '#334155', textAlign: 'justify' }}>
            <p style={{ margin: 0 }}>
              <strong>{item.label}:</strong> {item.text}
            </p>
          </div>
        </div>
      )
    })),
    {
      id: 'sec-8',
      render: () => (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
            <span style={{ width: '3px', height: '12px', backgroundColor: '#059669', borderRadius: '2px' }}></span>
            <h2 style={{ margin: 0, fontSize: '10.5px', fontWeight: '800', color: '#065F46', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
              8. Conclusão Pericial Agronômica
            </h2>
          </div>
          <div style={{ backgroundColor: '#F0FDF4', borderLeft: '3.5px solid #059669', borderRight: '1px solid #BBF7D0', borderTop: '1px solid #BBF7D0', borderBottom: '1px solid #BBF7D0', padding: '7px 11px', fontSize: '9.9px', lineHeight: '1.44', textAlign: 'justify', color: '#064E3B' }}>
            <p style={{ margin: 0 }}>
              <strong>Conclusão Técnica:</strong> {narrative.section8Conclusion}
            </p>
          </div>
        </div>
      )
    }
  ];

  const renderAgroHeader = (isContinuation: boolean) => {
    if (isContinuation) {
      return (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1.5px solid #065F46', paddingBottom: '5px', marginBottom: '8px' }}>
          <div>
            <span style={{ fontSize: '12.5px', fontWeight: '900', color: '#065F46' }}>MECURA</span>
            <span style={{ fontSize: '9px', color: '#64748B', marginLeft: '8px' }}>PARECER AGRONÔMICO PERICIAL — DIMENSIONAMENTO & MANEJO GACP</span>
          </div>
          <div style={{ fontSize: '9px', color: '#334155' }}>
            Paciente: <strong>{sanitizedUserName}</strong> • CPF: <strong>{patientCpf}</strong>
          </div>
        </div>
      );
    }

    return (
      <div style={{ marginBottom: '8px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2.5px solid #065F46', paddingBottom: '8px', marginBottom: '8px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '21px', fontWeight: '900', color: '#065F46', letterSpacing: '-0.5px' }}>MECURA</span>
              <span style={{ fontSize: '9px', fontWeight: '800', backgroundColor: '#ECFDF5', color: '#065F46', padding: '2px 7px', borderRadius: '4px', border: '1px solid #A7F3D0', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                LAUDO TÉCNICO PERICIAL
              </span>
            </div>
            <p style={{ margin: '2px 0 0 0', fontSize: '9px', color: '#475569', fontWeight: '600' }}>
              Centro Integrado de Medicina Canabinoide & Assessoria Pericial em Fitotecnia
            </p>
            <p style={{ margin: '1px 0 0 0', fontSize: '8.2px', color: '#059669', fontWeight: '600' }}>
              Boas Práticas de Agricultura e Coleta (GACP / OMS) • Salvo-Conduto para Autocultivo
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <span style={{ display: 'inline-block', fontSize: '8.5px', fontWeight: '800', color: '#065F46', backgroundColor: '#F0FDF4', border: '1px solid #BBF7D0', padding: '2px 7px', borderRadius: '4px', textTransform: 'uppercase' }}>
              HABEAS CORPUS PREVENTIVO
            </span>
            <p style={{ margin: '2px 0 0 0', fontSize: '9px', fontWeight: '700', color: '#0F172A' }}>AUTOCULTIVO MEDICINAL</p>
            <p style={{ margin: '1px 0 0 0', fontSize: '8.5px', color: '#64748B' }}>Data de Emissão: <strong>{emissionDate}</strong></p>
          </div>
        </div>

        <div style={{ textAlign: 'center', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '6px', padding: '6px 10px' }}>
          <h1 style={{ margin: 0, fontSize: '12.5px', fontWeight: '900', color: '#065F46', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Auto cultivo para finalidade medicinal — Parecer Técnico Agronômico
          </h1>
          <p style={{ margin: '1px 0 0 0', fontSize: '9.5px', fontWeight: '600', color: '#334155' }}>
            Indicações técnicas e dimensionamento pericial de <em>Cannabis sativa L.</em> com finalidade medicinal
          </p>
        </div>
      </div>
    );
  };

  const renderAgroSignature = () => (
    <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 0.9fr', gap: '20px', marginTop: '12px', paddingTop: '6px' }}>
      <div style={{ textAlign: 'center', borderTop: '1.5px solid #94A3B8', paddingTop: '6px' }}>
        <p style={{ margin: 0, fontSize: '10.5px', fontWeight: '900', color: '#0F172A' }}>Eng. Agr. {agronomistName}</p>
        <p style={{ margin: '1px 0 0 0', fontSize: '9.5px', fontWeight: '800', color: '#065F46' }}>{agronomistCrea}</p>
        <p style={{ margin: '1px 0 0 0', fontSize: '8.2px', color: '#475569' }}>Perito em Fitotecnia, Fitoquímica Canabinoide & GACP</p>
        <p style={{ margin: '1px 0 0 0', fontSize: '7.8px', color: '#64748B' }}>ART de Perícia Agronômica vinculada ao CREA-BA</p>
      </div>
      <div style={{ textAlign: 'center', borderTop: '1.5px solid #94A3B8', paddingTop: '6px' }}>
        <p style={{ margin: 0, fontSize: '10px', fontWeight: '800', color: '#0F172A' }}>MECURA SAÚDE & BEM-ESTAR</p>
        <p style={{ margin: '1px 0 0 0', fontSize: '8.5px', color: '#475569' }}>Núcleo de Apoio Jurídico & Pericial à Ação de Habeas Corpus</p>
        <p style={{ margin: '1px 0 0 0', fontSize: '7.8px', color: '#059669', fontWeight: '700' }}>Certificação Digital ICP-Brasil / Hash Autenticidade</p>
        <p style={{ margin: '1px 0 0 0', fontSize: '7.5px', color: '#94A3B8', fontFamily: 'monospace' }}>{narrative.protocolCode}</p>
      </div>
    </div>
  );

  const root = createRoot(container);

  try {
    if (agronomicData?.htmlContent) {
      root.render(
        <div style={{ width: '794px', backgroundColor: '#FFFFFF', color: '#000000', padding: '40px', boxSizing: 'border-box', fontFamily: 'Arial, sans-serif' }}>
          <div dangerouslySetInnerHTML={{ __html: agronomicData.htmlContent }} />
        </div>
      );
      await new Promise(resolve => setTimeout(resolve, 600));
    } else {
      // Real DOM measurement pass so pages pack tightly without blank gaps or footer overlap
      const GAP = 7;
      const MeasurePass = () => (
        <div style={{ width: '794px', padding: '22px 34px', boxSizing: 'border-box', backgroundColor: '#FFFFFF', fontFamily: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', fontSize: '10.5px', lineHeight: '1.44' }}>
          <div id="agro-measure-h-first">{renderAgroHeader(false)}</div>
          <div id="agro-measure-h-cont">{renderAgroHeader(true)}</div>
          <div id="agro-measure-sig">{renderAgroSignature()}</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: `${GAP}px` }}>
            {agroBlocks.map((b, idx) => (
              <div key={`agro-measure-${b.id || idx}-${idx}`} data-agro-idx={idx}>{b.render()}</div>
            ))}
          </div>
        </div>
      );

      root.render(<MeasurePass />);
      await new Promise(resolve => setTimeout(resolve, 250));

      // Header divs already include marginBottom; add small 8px safety buffer only
      const hFirst = (container.querySelector<HTMLElement>('#agro-measure-h-first')?.offsetHeight || 118) + 8;
      const hCont = (container.querySelector<HTMLElement>('#agro-measure-h-cont')?.offsetHeight || 34) + 8;
      const sigH = (container.querySelector<HTMLElement>('#agro-measure-sig')?.offsetHeight || 74) + 14;
      const blockEls = Array.from(container.querySelectorAll<HTMLElement>('[data-agro-idx]'));
      const blockHeights = blockEls.map(el => el.offsetHeight + 1);

      // Page is 1120px tall; 38px top/bottom padding (22+16) + 32px footer & buffer = 1050px usable
      const USABLE_PAGE_H = 1120 - 38 - 32;

      const pages: AgroBlock[][] = [];
      let cursor = 0;

      while (cursor < agroBlocks.length) {
        const isFirst = pages.length === 0;
        const availH = USABLE_PAGE_H - (isFirst ? hFirst : hCont);
        const pageBlocks: AgroBlock[] = [];
        let usedH = 0;

        while (cursor < agroBlocks.length) {
          const h = blockHeights[cursor] || 60;
          const g = pageBlocks.length > 0 ? GAP : 0;
          const isLast = cursor === agroBlocks.length - 1;
          const extraSig = isLast ? sigH : 0;

          if (pageBlocks.length > 0 && usedH + g + h + extraSig > availH) {
            break;
          }
          pageBlocks.push(agroBlocks[cursor]);
          usedH += g + h;
          cursor++;
        }

        // Avoid leaving a lone section header at the very bottom of a page
        if (pageBlocks.length > 1 && pageBlocks[pageBlocks.length - 1].id.endsWith('-header')) {
          pageBlocks.pop();
          cursor--;
        }

        pages.push(pageBlocks);
      }

      const PdfComponent = () => (
        <div style={{ width: '794px', backgroundColor: '#FFFFFF', color: '#1E293B', fontFamily: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', fontSize: '10.5px', lineHeight: '1.44' }}>
          {pages.map((pageBlocks, pIdx) => {
            const isLastPage = pIdx === pages.length - 1;
            return (
              <div
                key={`agro-page-${pIdx}`}
                className="agronomic-pdf-page"
                style={{
                  width: '794px',
                  height: '1120px',
                  minHeight: '1120px',
                  maxHeight: '1120px',
                  overflow: 'hidden',
                  padding: '22px 34px 16px 34px',
                  boxSizing: 'border-box',
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  backgroundColor: '#FFFFFF'
                }}
              >
                <div style={{ flex: 1, overflow: 'hidden', paddingBottom: '6px' }}>
                  {renderAgroHeader(pIdx > 0)}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: `${GAP}px` }}>
                    {pageBlocks.map((b, bIdx) => (
                      <div key={`agro-p${pIdx}-${b.id || bIdx}-${bIdx}`}>{b.render()}</div>
                    ))}
                  </div>
                  {isLastPage && renderAgroSignature()}
                </div>

                <div style={{ flexShrink: 0, marginTop: '6px', borderTop: '1px solid #E2E8F0', paddingTop: '5px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '8.5px', color: '#64748B', backgroundColor: '#FFFFFF' }}>
                  <span>Mecura • Assessoria Pericial em Fitotecnia & Autocultivo Medicinal</span>
                  <span style={{ fontWeight: '700', color: '#0F172A' }}>Parecer Técnico — Página {pIdx + 1} de {pages.length}</span>
                  <span>Documento para Instrução de Habeas Corpus Preventivo</span>
                </div>
              </div>
            );
          })}
        </div>
      );

      root.render(<PdfComponent />);
      await new Promise(resolve => setTimeout(resolve, 600));
    }

    const pdf = new jsPDF({
      unit: 'mm',
      format: 'a4',
      orientation: 'portrait'
    });

    const pageElements = container.querySelectorAll<HTMLElement>('.agronomic-pdf-page');

    if (pageElements.length > 0) {
      for (let i = 0; i < pageElements.length; i++) {
        const pageEl = pageElements[i];
        const canvas = await safeHtml2Canvas(pageEl);
        const imgData = canvas.toDataURL('image/jpeg', 0.85);
        if (i > 0) {
          pdf.addPage('a4', 'portrait');
        }
        pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      }
    } else {
      const contentEl = (container.firstElementChild || container) as HTMLElement;
      const canvas = await safeHtml2Canvas(contentEl);
      const imgData = canvas.toDataURL('image/jpeg', 0.85);
      const imgWidth = 210;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      if (imgHeight <= 299) {
        pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      } else {
        let heightLeft = imgHeight;
        let position = 0;
        pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
        heightLeft -= 297;
        while (heightLeft > 5) {
          position = heightLeft - imgHeight;
          pdf.addPage('a4', 'portrait');
          pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
          heightLeft -= 297;
        }
      }
    }

    const filename = `Parecer_Agronomico_${sanitizedUserName.replace(/\s+/g, '_')}.pdf`;
    const resultBlob = pdf.output('blob');
    if (!agronomicData?.returnBlob) {
      await deliverPdfBlob(resultBlob, filename);
    }
    return resultBlob;
  } finally {
    root.unmount();
    if (container.parentNode) {
      document.body.removeChild(container);
    }
  }
};

export interface TcleReportData {
  customPatientName?: string;
  cpf?: string;
  birthDate?: string;
  emissionDate?: string;
  diagnosis?: string;
  doctorName?: string;
  doctorCrm?: string;
  legalRepresentativeName?: string;
  legalRepresentativeCpf?: string;
  legalRepresentativeSignature?: string;
  patientSignature?: string;
  acceptedAt?: string;
  status?: 'pending_signature' | 'accepted';
  returnBlob?: boolean;
}

export const generateTclePDF = async (
  userName: string,
  tcleData?: TcleReportData
) => {
  const rawName = (tcleData?.customPatientName || userName || 'Paciente').trim();
  const sanitizedUserName = rawName.toLowerCase() === 'paciente' && userName && userName.toLowerCase() !== 'paciente'
    ? userName.trim()
    : rawName;

  const cpfText = tcleData?.cpf && tcleData.cpf !== 'Não informado' ? tcleData.cpf : 'Não informado';
  const birthDateText = tcleData?.birthDate && tcleData.birthDate !== 'Não informada' ? tcleData.birthDate : 'Não informada';
  const emissionDateText = tcleData?.emissionDate || format(new Date(), 'dd/MM/yyyy');
  const doctorNameText = (tcleData?.doctorName || 'DR GUILHERME TAVEIRA DIAS').toUpperCase();
  const doctorCrmText = tcleData?.doctorCrm || 'CRM/MT 17259';
  const diagnosisText = (tcleData?.diagnosis || 'Quadro clínico avaliado em consulta médica com indicação terapêutica de derivados da Cannabis medicinal.').trim();
  const patientSigText = (tcleData?.patientSignature || sanitizedUserName).trim();
  const acceptedAtText = tcleData?.acceptedAt || '';
  const legalRepName = (tcleData?.legalRepresentativeName || '').trim();
  const legalRepCpf = (tcleData?.legalRepresentativeCpf || '').trim();
  const legalRepSig = (tcleData?.legalRepresentativeSignature || legalRepName).trim();
  const isAccepted = tcleData?.status === 'accepted' || Boolean(acceptedAtText);
  const totalPages = 3;

  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.width = '794px';
  container.style.backgroundColor = '#FFFFFF';
  container.style.color = '#0F172A';
  container.style.zIndex = '-9999';
  container.style.opacity = '1';
  container.style.pointerEvents = 'none';
  document.body.appendChild(container);

  const root = createRoot(container);

  const pageStyle: React.CSSProperties = {
    width: '794px',
    height: '1122px',
    minHeight: '1122px',
    maxHeight: '1122px',
    boxSizing: 'border-box',
    padding: '28px 40px 24px 40px',
    backgroundColor: '#FFFFFF',
    color: '#0F172A',
    fontFamily: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    fontSize: '12px',
    lineHeight: '1.52',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden'
  };

  const bulletItemStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'flex-start',
    textAlign: 'justify',
    marginBottom: '10px',
    padding: '7px 10px',
    backgroundColor: '#F8FAFC',
    border: '1px solid #E2E8F0',
    borderLeft: '3px solid #059669',
    borderRadius: '6px',
    color: '#1E293B',
    fontSize: '11.5px',
    lineHeight: '1.48'
  };

  const renderTopHeader = (pageNum: number) => (
    <div style={{ flexShrink: 0 }}>
      {/* Top Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '9px',
          color: '#64748B',
          marginBottom: '8px',
          borderBottom: '1px solid #F1F5F9',
          paddingBottom: '4px'
        }}
      >
        <span>Documento Médico Oficial MECURA • Termo de Consentimento Informado (TCLE)</span>
        <span>Página {pageNum} de {totalPages}</span>
      </div>

      {/* Main Institutional Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          borderBottom: '2px solid #1E1B4B',
          paddingBottom: '10px',
          marginBottom: '12px'
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h1
              style={{
                fontSize: '24px',
                fontWeight: 900,
                letterSpacing: '-0.04em',
                color: '#1E1B4B',
                margin: 0
              }}
            >
              MECURA
            </h1>
            <span
              style={{
                padding: '3px 8px',
                backgroundColor: '#ECFDF5',
                color: '#059669',
                fontSize: '8.5px',
                fontWeight: 800,
                lineHeight: '1.3',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                borderRadius: '4px',
                border: '1px solid #A7F3D0'
              }}
            >
              Consentimento Informado • TCLE
            </span>
          </div>
          <p
            style={{
              fontSize: '9.5px',
              fontWeight: 800,
              color: '#059669',
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
              margin: '2px 0 0 0'
            }}
          >
            Centro Integrado de Medicina Canabinoide
          </p>
          <p style={{ fontSize: '9px', color: '#475569', margin: '1px 0 0 0' }}>
            Telemedicina Especializada & Prescrição Médica Assistida (RDC Anvisa nº 660/2022 e 327/2019)
          </p>
        </div>

        <div style={{ textAlign: 'right' }}>
          <h2 style={{ fontSize: '12px', fontWeight: 800, color: '#0F172A', margin: 0 }}>
            Dr. Guilherme Taveira Dias
          </h2>
          <p style={{ fontSize: '9.5px', fontWeight: 700, color: '#1E1B4B', margin: '1px 0 0 0' }}>
            {doctorCrmText} • Clínico Geral • Medicina Canabinoide
          </p>
          <p style={{ fontSize: '8.5px', color: '#475569', margin: '1px 0 0 0' }}>
            +55 65 3190-0629 • guilhermetaveiradias@hotmail.com
          </p>
          <p style={{ fontSize: '8.5px', color: '#475569', margin: '1px 0 0 0' }}>
            Primavera do Leste - MT (CEP 78850-000)
          </p>
        </div>
      </div>
    </div>
  );

  const renderPageFooter = (pageNum: number) => (
    <div
      style={{
        width: '100%',
        marginTop: '10px',
        paddingTop: '8px',
        borderTop: '1.5px solid #CBD5E1',
        flexShrink: 0
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          marginBottom: '6px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: '#0F172A' }}>
          <span style={{ fontWeight: 800, color: '#1E1B4B', textTransform: 'uppercase', fontSize: '10px', lineHeight: '1.3' }}>
            Ciente:
          </span>
          <div
            style={{
              backgroundColor: '#F8FAFC',
              border: '1px solid #CBD5E1',
              borderRadius: '6px',
              padding: '4px 12px',
              minWidth: '280px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <span
              style={{
                fontWeight: 800,
                fontStyle: 'italic',
                color: '#0F172A',
                fontSize: '11.5px',
                lineHeight: '1.35'
              }}
            >
              {patientSigText}
            </span>
            {acceptedAtText ? (
              <span
                style={{
                  fontSize: '9.5px',
                  fontWeight: 700,
                  fontStyle: 'normal',
                  color: '#059669',
                  lineHeight: '1.35'
                }}
              >
                (Aceito digitalmente em {acceptedAtText})
              </span>
            ) : null}
          </div>
        </div>

        <div
          style={{
            padding: '3px 10px',
            backgroundColor: '#F1F5F9',
            borderRadius: '4px',
            border: '1px solid #E2E8F0',
            fontSize: '9.5px',
            fontWeight: 800,
            lineHeight: '1.35',
            color: '#1E1B4B'
          }}
        >
          Folha {pageNum} de {totalPages}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '8.5px',
          color: '#64748B'
        }}
      >
        <span>
          MECURA • Centro Integrado de Medicina Canabinoide • Dr. Guilherme Taveira Dias ({doctorCrmText})
        </span>
        <span>
          Paciente: <strong style={{ color: '#334155' }}>{sanitizedUserName}</strong> • Emissão: {emissionDateText}
        </span>
      </div>
    </div>
  );

  try {
    const TclePdfDocument = () => (
      <div style={{ width: '794px', backgroundColor: '#FFFFFF' }}>
        {/* PAGE 1 */}
        <div className="tcle-pdf-page" style={pageStyle}>
          <div>
            {renderTopHeader(1)}

            {/* Official Title Banner */}
            <div
              style={{
                textAlign: 'center',
                marginBottom: '12px',
                backgroundColor: '#F8FAFC',
                padding: '9px 14px',
                borderRadius: '8px',
                border: '1px solid #CBD5E1',
                borderTop: '3px solid #1E1B4B'
              }}
            >
              <div
                style={{
                  fontSize: '13.5px',
                  fontWeight: 900,
                  color: '#1E1B4B',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em'
                }}
              >
                Termo de Consentimento Livre e Esclarecido
              </div>
              <div
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  color: '#059669',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  marginTop: '2px'
                }}
              >
                Utilização dos derivados da Cannabis para fins exclusivamente medicinais / terapêuticos
              </div>
            </div>

            {/* Patient & Document Identification Table (Mecura Standard) */}
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                marginBottom: '14px',
                fontSize: '11px',
                backgroundColor: '#FFFFFF'
              }}
            >
              <tbody>
                <tr>
                  <td
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '6px 10px',
                      width: '62%',
                      backgroundColor: '#F8FAFC'
                    }}
                  >
                    <span style={{ fontSize: '9px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase', display: 'block' }}>
                      Paciente:
                    </span>
                    <strong style={{ fontWeight: 800, color: '#0F172A', fontSize: '12px' }}>
                      {sanitizedUserName}
                    </strong>
                  </td>
                  <td
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '6px 10px',
                      width: '38%',
                      backgroundColor: '#F8FAFC'
                    }}
                  >
                    <span style={{ fontSize: '9px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase', display: 'block' }}>
                      Data:
                    </span>
                    <strong style={{ fontWeight: 800, color: '#0F172A', fontSize: '12px' }}>
                      {emissionDateText}
                    </strong>
                  </td>
                </tr>
                <tr>
                  <td style={{ border: '1px solid #CBD5E1', padding: '6px 10px' }}>
                    <span style={{ fontSize: '9px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase', display: 'block' }}>
                      CPF:
                    </span>
                    <strong style={{ fontWeight: 700, color: '#0F172A' }}>{cpfText}</strong>
                  </td>
                  <td style={{ border: '1px solid #CBD5E1', padding: '6px 10px' }}>
                    <span style={{ fontSize: '9px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase', display: 'block' }}>
                      Data de Nascimento:
                    </span>
                    <strong style={{ fontWeight: 700, color: '#0F172A' }}>{birthDateText}</strong>
                  </td>
                </tr>
                <tr>
                  <td colSpan={2} style={{ border: '1px solid #CBD5E1', padding: '6px 10px', backgroundColor: '#F8FAFC' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '10.5px' }}>
                      <span>
                        <strong style={{ color: '#1E1B4B' }}>Médico Assistente:</strong> {doctorNameText}, {doctorCrmText} • E-mail: guilhermetaveiradias@hotmail.com
                      </span>
                      <span
                        style={{
                          padding: '3px 8px',
                          borderRadius: '4px',
                          fontSize: '9.5px',
                          fontWeight: 800,
                          lineHeight: '1.35',
                          backgroundColor: isAccepted ? '#ECFDF5' : '#FEF3C7',
                          color: isAccepted ? '#047857' : '#B45309',
                          border: `1px solid ${isAccepted ? '#A7F3D0' : '#FDE68A'}`
                        }}
                      >
                        {isAccepted
                          ? `Lido e Aceito pelo Paciente (${acceptedAtText || emissionDateText})`
                          : `Termo Emitido em Consulta (${emissionDateText})`}
                      </span>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Intro Paragraph */}
            <div
              style={{
                textAlign: 'justify',
                marginBottom: '11px',
                padding: '9px 12px',
                backgroundColor: '#F8FAFC',
                border: '1px solid #E2E8F0',
                borderRadius: '6px',
                fontSize: '11.5px',
                color: '#1E293B'
              }}
            >
              Após detalhada avaliação e investigação diagnóstica realizada em seu paciente, o mesmo foi devidamente informado sobre as possíveis opções de tratar sua enfermidade (doença), e aceitou, através de sua liberdade de escolha, o plano terapêutico à base de Cannabis, concordando com seu médico,{' '}
              <strong style={{ color: '#1E1B4B' }}>{doctorNameText}, {doctorCrmText}</strong>.
            </div>

            {/* Consentimento Informado Callout */}
            <div
              style={{
                textAlign: 'justify',
                marginBottom: '12px',
                padding: '8px 12px',
                backgroundColor: '#EEF2FF',
                border: '1px solid #C7D2FE',
                borderLeft: '4px solid #1E1B4B',
                borderRadius: '6px',
                fontSize: '11.5px',
                color: '#1E1B4B'
              }}
            >
              <strong style={{ fontWeight: 800 }}>VOCÊ SABE O QUE É O CONSENTIMENTO INFORMADO?</strong> É o processo pelo qual você dá permissão ou recusa a participar como paciente em um procedimento.
            </div>

            {/* Item 1 - Diagnosis */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                textAlign: 'justify',
                marginBottom: '10px',
                padding: '9px 12px',
                backgroundColor: '#ECFDF5',
                border: '1px solid #A7F3D0',
                borderLeft: '4px solid #059669',
                borderRadius: '6px',
                fontSize: '11.5px'
              }}
            >
              <span style={{ width: '24px', fontWeight: 900, color: '#047857', flexShrink: 0 }}>1.</span>
              <div style={{ flex: 1, color: '#064E3B' }}>
                <span>Durante as consultas, foi-se verificado a seguinte enfermidade/condição em minha pessoa: </span>
                <strong style={{ fontWeight: 800, color: '#0F172A' }}>
                  {diagnosisText}
                </strong>
              </div>
            </div>

            {/* Item 2 */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                textAlign: 'justify',
                marginBottom: '10px',
                padding: '7px 12px',
                backgroundColor: '#F8FAFC',
                border: '1px solid #E2E8F0',
                borderRadius: '6px',
                fontSize: '11.5px'
              }}
            >
              <span style={{ width: '24px', fontWeight: 800, color: '#1E1B4B', flexShrink: 0 }}>2.</span>
              <div style={{ flex: 1, color: '#1E293B' }}>
                O médico assistente esclareceu e me informou sobre os pontos positivos e negativos e sobre as consequências em interromper o tratamento sem comunicar a médico.
              </div>
            </div>

            {/* Item 3 Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                marginBottom: '10px',
                padding: '6px 12px',
                backgroundColor: '#1E1B4B',
                color: '#FFFFFF',
                borderRadius: '6px',
                fontSize: '11px',
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.04em'
              }}
            >
              <span style={{ width: '24px', color: '#34D399', flexShrink: 0 }}>3.</span>
              <div style={{ flex: 1 }}>
                O médico assistente tirou todas as dúvidas sobre os seguintes pontos:
              </div>
            </div>

            <div style={bulletItemStyle}>
              <span style={{ width: '20px', fontWeight: 900, color: '#059669', flexShrink: 0 }}>•</span>
              <div style={{ flex: 1 }}>
                As possibilidades terapêuticas adequadas foram adotadas anteriormente e, esta proposta de tratamento que estou escolhendo, que consiste na utilização de produtos derivados da Cannabis com fins medicinais, é viável por estarem esgotadas ou por serem ineficazes as opções terapêuticas disponíveis no mercado brasileiro, bem como, a possibilidade de benefícios a minha saúde sem a ocorrência de efeitos colaterais agressivos.
              </div>
            </div>

            <div style={bulletItemStyle}>
              <span style={{ width: '20px', fontWeight: 900, color: '#059669', flexShrink: 0 }}>•</span>
              <div style={{ flex: 1 }}>
                Alguns estudos científicos sugerem que este produto a base de Cannabis pode vir a melhorar os sintomas que venho apresentando, sendo necessário e indispensável o cumprimento efetivo do plano terapêutico devidamente esclarecido durante a consulta médica.
              </div>
            </div>

            <div style={bulletItemStyle}>
              <span style={{ width: '20px', fontWeight: 900, color: '#059669', flexShrink: 0 }}>•</span>
              <div style={{ flex: 1 }}>
                Fui igualmente informado(a) e devidamente esclarecido(a) de que, a exemplo de quaisquer outros procedimentos / medicamentos / terapias médicas que podem agravar minha saúde, o produto de Cannabis também não tem esta isenção.
              </div>
            </div>
          </div>

          {renderPageFooter(1)}
        </div>

        {/* PAGE 2 */}
        <div className="tcle-pdf-page" style={pageStyle}>
          <div>
            {renderTopHeader(2)}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '12px',
                padding: '6px 12px',
                backgroundColor: '#F1F5F9',
                borderLeft: '4px solid #1E1B4B',
                borderRadius: '4px',
                fontSize: '10px',
                fontWeight: 800,
                color: '#1E1B4B',
                textTransform: 'uppercase',
                letterSpacing: '0.05em'
              }}
            >
              <span>Continuação • Esclarecimentos Clínicos, Segurança Farmacológica e Regulatória</span>
              <span style={{ color: '#059669' }}>Item 3 (Continuação)</span>
            </div>

            <div style={bulletItemStyle}>
              <span style={{ width: '20px', fontWeight: 900, color: '#059669', flexShrink: 0 }}>•</span>
              <div style={{ flex: 1 }}>
                Podem existir efeitos colaterais indesejáveis, os mais conhecidos, até o momento, são: sonolência, tontura, boca seca, diminuição da pressão arterial, euforia, visão turva, cefaleia (dor de cabeça), sensação de fadiga ou fraqueza, distúrbios do sono, náusea, diarreia, vômito em excesso, taquicardia, no entanto, efeitos em prazo mais longo ainda não foram adequadamente estudados.
              </div>
            </div>

            <div style={bulletItemStyle}>
              <span style={{ width: '20px', fontWeight: 900, color: '#059669', flexShrink: 0 }}>•</span>
              <div style={{ flex: 1 }}>
                Além disso, o produto de Cannabis pode interferir com certas medicações, o que pode diminuir a eficiência dos mesmos ou aumentar seus possíveis efeitos adversos e me responsabilizo por descrever as medicações em uso e comunicar a médica caso haja alteração. Comprometo-me também a não me automedicar durante meu tratamento.
              </div>
            </div>

            <div style={bulletItemStyle}>
              <span style={{ width: '20px', fontWeight: 900, color: '#059669', flexShrink: 0 }}>•</span>
              <div style={{ flex: 1 }}>
                Estou ciente que devo agir com a máxima cautela nas orientações médicas caso eu possua histórico de AVC hemorrágico ou isquêmico, seja idoso ou debilitado, arritmias (fibrilação atrial), faça uso de hipotensores, anticoagulantes, antiplaquetários, benzodiazepinicos, opióides, antidepressivos e barbitúricos.
              </div>
            </div>

            <div style={bulletItemStyle}>
              <span style={{ width: '20px', fontWeight: 900, color: '#059669', flexShrink: 0 }}>•</span>
              <div style={{ flex: 1 }}>
                Estou ciente que durante o tratamento podem surgir complicações de diferentes naturezas, como possíveis efeitos adversos ainda não descritos na literatura médica ou reações alérgicas inesperadas.
              </div>
            </div>

            <div style={bulletItemStyle}>
              <span style={{ width: '20px', fontWeight: 900, color: '#059669', flexShrink: 0 }}>•</span>
              <div style={{ flex: 1 }}>
                Estou ciente de que o THC, um dos canabinóides presentes em alguns produtos à base de Cannabis, pode ser detectado em exames toxicológicos ou exames antidoping, podendo esta presença gerar repercussões negativas frente aos órgãos responsáveis, tanto em questões laborais, questões de direção de veículos automotivos, quanto em questões esportivas.
              </div>
            </div>

            <div style={bulletItemStyle}>
              <span style={{ width: '20px', fontWeight: 900, color: '#059669', flexShrink: 0 }}>•</span>
              <div style={{ flex: 1 }}>
                Quanto a viagens internacionais, estou ciente também de que existem países que não autorizam a entrada com os produtos derivados de Cannabis e devo informar a médica meus planos de viagens e não sair do país sem orientação da mesma.
              </div>
            </div>

            <div style={bulletItemStyle}>
              <span style={{ width: '20px', fontWeight: 900, color: '#059669', flexShrink: 0 }}>•</span>
              <div style={{ flex: 1 }}>
                Fui informado (a) que o produto de Cannabis ainda não é registrado como medicamento, mas que segue o estabelecido pela ANVISA através da autorização de importação (RDC nº 660/2022) e que seu uso está sendo feito em caráter excepcional, devido à ausência de resposta satisfatória de minha doença às outras medicações disponíveis no mercado nacional.
              </div>
            </div>

            <div style={bulletItemStyle}>
              <span style={{ width: '20px', fontWeight: 900, color: '#059669', flexShrink: 0 }}>•</span>
              <div style={{ flex: 1 }}>
                Estou ciente que o presente termo não é suficiente para esclarecer todas as possibilidades acerca do tratamento proposto podendo ser feitas complementações posteriores.
              </div>
            </div>

            <div style={bulletItemStyle}>
              <span style={{ width: '20px', fontWeight: 900, color: '#059669', flexShrink: 0 }}>•</span>
              <div style={{ flex: 1 }}>
                Estou ciente que a utilização do produto indicado tem caráter personalíssimo e intransferível, devendo ser utilizado exclusivamente conforme a prescrição e orientação da médica.
              </div>
            </div>

            <div style={bulletItemStyle}>
              <span style={{ width: '20px', fontWeight: 900, color: '#059669', flexShrink: 0 }}>•</span>
              <div style={{ flex: 1 }}>
                A equipe médica não se responsabiliza pelo mau uso do produto.
              </div>
            </div>
          </div>

          {renderPageFooter(2)}
        </div>

        {/* PAGE 3 */}
        <div className="tcle-pdf-page" style={pageStyle}>
          <div>
            {renderTopHeader(3)}

            <div style={bulletItemStyle}>
              <span style={{ width: '20px', fontWeight: 900, color: '#059669', flexShrink: 0 }}>•</span>
              <div style={{ flex: 1 }}>
                Também fui informado que o médico responsável poderá responder as minhas dúvidas, pelo site ou Whatsapp, quando necessário, em dias e horários úteis/comerciais, enquanto estiver em acompanhamento, ou através do agendamento de uma nova consulta médica.
              </div>
            </div>

            <div style={bulletItemStyle}>
              <span style={{ width: '20px', fontWeight: 900, color: '#059669', flexShrink: 0 }}>•</span>
              <div style={{ flex: 1 }}>
                Sou igualmente sabedor que, apesar do empenho do meu médico, não existe garantia absoluta no resultado dos derivados da Cannabis com relação à melhora dos sintomas da minha doença.
              </div>
            </div>

            <div style={{ ...bulletItemStyle, marginBottom: '12px' }}>
              <span style={{ width: '20px', fontWeight: 900, color: '#059669', flexShrink: 0 }}>•</span>
              <div style={{ flex: 1 }}>
                Por fim, estou ciente que, em caso de Urgência/Emergência, devo imediatamente suspender a medicação, procurar a unidade de pronto atendimento mais próxima e avisar a equipe médica.
              </div>
            </div>

            {/* EM CASOS DE GESTAÇÃO Box */}
            <div
              style={{
                backgroundColor: '#FFFBEB',
                border: '1px solid #FDE68A',
                borderLeft: '4px solid #D97706',
                borderRadius: '8px',
                padding: '10px 12px',
                marginBottom: '12px'
              }}
            >
              <div
                style={{
                  fontSize: '11px',
                  fontWeight: 900,
                  color: '#92400E',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  marginBottom: '8px'
                }}
              >
                EM CASOS DE GESTAÇÃO:
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-start', textAlign: 'justify', marginBottom: '6px', fontSize: '11px', color: '#78350F' }}>
                <span style={{ width: '18px', fontWeight: 900, flexShrink: 0 }}>•</span>
                <div style={{ flex: 1 }}>
                  Estou ciente também, se for sexo biológico feminino, que no momento não desejo gestar e não amamento, e que tomarei as medidas necessárias para prevenção de gestação durante meu tratamento uma vez que estou ciente de que não há segurança dos produtos derivados de cannabis na gestação e amamentação.
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-start', textAlign: 'justify', marginBottom: '6px', fontSize: '11px', color: '#78350F' }}>
                <span style={{ width: '18px', fontWeight: 900, flexShrink: 0 }}>•</span>
                <div style={{ flex: 1 }}>
                  É de responsabilidade minha comunicar a equipe médica em caso de gestação inesperada (ficar grávida), devendo o uso do medicamento ser interrompido, caso o médico ache necessário.
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-start', textAlign: 'justify', fontSize: '11px', color: '#78350F' }}>
                <span style={{ width: '18px', fontWeight: 900, flexShrink: 0 }}>•</span>
                <div style={{ flex: 1 }}>
                  As medicações à base de Cannabis atravessam a barreira placentária, gerando repercussões no feto, e aumentam risco de desfechos desfavoráveis na gestação (os mais comuns: parto prematuro, restrição de crescimento e malformações fetais).
                </div>
              </div>
            </div>

            {/* Final Declaration */}
            <div
              style={{
                textAlign: 'justify',
                marginBottom: '12px',
                padding: '10px 12px',
                backgroundColor: '#ECFDF5',
                border: '1px solid #A7F3D0',
                borderRadius: '8px',
                fontSize: '11.5px',
                fontWeight: 600,
                color: '#064E3B'
              }}
            >
              Sendo assim, mais uma vez declaro que li, compreendi e aceito livremente todas as colocações do presente Termo de Consentimento Livre e Esclarecido e, através de decisão conjunta, estou disposto (a) a iniciar sem qualquer sujeição/constrangimento o uso compassivo do plano terapêutico proposto pela médica.
            </div>

            {/* Patient Signature & Date Card */}
            <div
              style={{
                backgroundColor: '#F8FAFC',
                border: '1px solid #CBD5E1',
                borderRadius: '8px',
                padding: '12px 14px',
                marginBottom: '12px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px', fontSize: '11.5px' }}>
                <span style={{ fontWeight: 800, color: '#1E1B4B', flexShrink: 0 }}>Assinatura:</span>
                <div
                  style={{
                    flex: 1,
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #CBD5E1',
                    borderRadius: '6px',
                    padding: '5px 10px',
                    fontWeight: 800,
                    fontStyle: 'italic',
                    color: '#0F172A',
                    lineHeight: '1.35',
                    minHeight: '26px',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  {patientSigText}
                </div>
                <span style={{ fontWeight: 800, color: '#1E1B4B', flexShrink: 0 }}>Data:</span>
                <div
                  style={{
                    width: '140px',
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #CBD5E1',
                    borderRadius: '6px',
                    padding: '5px 10px',
                    fontWeight: 800,
                    color: '#0F172A',
                    lineHeight: '1.35',
                    minHeight: '26px',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  {emissionDateText}
                </div>
              </div>

              {/* Minor or incapacitated representative section */}
              <div
                style={{
                  fontStyle: 'italic',
                  fontWeight: 800,
                  color: '#334155',
                  fontSize: '10.5px',
                  marginBottom: '8px',
                  paddingTop: '6px',
                  borderTop: '1px dashed #CBD5E1'
                }}
              >
                Para o caso de menor de idade ou incapaz:
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', fontSize: '11px' }}>
                <span style={{ fontWeight: 700, color: '#334155', flexShrink: 0 }}>Nome do representante legal:</span>
                <div
                  style={{
                    flex: 1,
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #CBD5E1',
                    borderRadius: '6px',
                    padding: '4px 10px',
                    fontWeight: 700,
                    color: '#0F172A',
                    lineHeight: '1.35',
                    minHeight: '24px',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  {legalRepName || '—'}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px' }}>
                <span style={{ fontWeight: 700, color: '#334155', flexShrink: 0 }}>RG ou CPF:</span>
                <div
                  style={{
                    flex: 1,
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #CBD5E1',
                    borderRadius: '6px',
                    padding: '4px 10px',
                    fontWeight: 700,
                    color: '#0F172A',
                    lineHeight: '1.35',
                    minHeight: '24px',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  {legalRepCpf || '—'}
                </div>
                <span style={{ fontWeight: 700, color: '#334155', flexShrink: 0 }}>Assinatura:</span>
                <div
                  style={{
                    width: '210px',
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #CBD5E1',
                    borderRadius: '6px',
                    padding: '4px 10px',
                    fontWeight: 700,
                    fontStyle: 'italic',
                    color: '#0F172A',
                    lineHeight: '1.35',
                    minHeight: '24px',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  {legalRepSig || '—'}
                </div>
              </div>
            </div>

            {/* Official Mecura Physician Stamp */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '10px 14px',
                backgroundColor: '#EEF2FF',
                border: '1px solid #C7D2FE',
                borderRadius: '8px'
              }}
            >
              <div>
                <div style={{ fontSize: '9px', fontWeight: 800, color: '#4338CA', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Validação Médica & Conformidade Ética (CFM / ANVISA)
                </div>
                <div style={{ fontSize: '10.5px', color: '#1E1B4B', fontWeight: 700, marginTop: '2px' }}>
                  Termo emitido e vinculado ao prontuário médico digital MECURA
                </div>
                <div style={{ fontSize: '9.5px', color: '#475569' }}>
                  E-mail médico: guilhermetaveiradias@hotmail.com • Primavera do Leste - MT
                </div>
              </div>

              <div style={{ textAlign: 'center', minWidth: '230px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div
                  style={{
                    fontFamily: 'Georgia, serif',
                    fontStyle: 'italic',
                    fontSize: '14px',
                    fontWeight: 700,
                    color: '#1E1B4B',
                    lineHeight: '1.3',
                    marginBottom: '4px'
                  }}
                >
                  Dr. Guilherme Taveira Dias
                </div>
                <div style={{ width: '200px', height: '1.5px', backgroundColor: '#1E1B4B', marginBottom: '4px' }} />
                <div style={{ fontSize: '10px', fontWeight: 800, color: '#0F172A', lineHeight: '1.25' }}>
                  {doctorNameText} • {doctorCrmText}
                </div>
                <div style={{ fontSize: '8.5px', fontWeight: 700, color: '#059669', textTransform: 'uppercase', lineHeight: '1.25', marginTop: '1px' }}>
                  Médico Prescritor Responsável
                </div>
              </div>
            </div>
          </div>

          {renderPageFooter(3)}
        </div>
      </div>
    );

    root.render(<TclePdfDocument />);
    await new Promise(resolve => setTimeout(resolve, 450));

    const pdf = new jsPDF({
      unit: 'mm',
      format: 'a4',
      orientation: 'portrait'
    });

    const pageElements = container.querySelectorAll<HTMLElement>('.tcle-pdf-page');
    for (let i = 0; i < pageElements.length; i++) {
      const pageEl = pageElements[i];
      const canvas = await safeHtml2Canvas(pageEl);
      const imgData = canvas.toDataURL('image/jpeg', 0.9);
      if (i > 0) {
        pdf.addPage('a4', 'portrait');
      }
      pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    }

    const filename = `TCLE_Termo_Consentimento_${sanitizedUserName.replace(/\s+/g, '_')}.pdf`;
    const resultBlob = pdf.output('blob');
    if (!tcleData?.returnBlob) {
      await deliverPdfBlob(resultBlob, filename);
    }
    return resultBlob;
  } finally {
    root.unmount();
    if (container.parentNode) {
      document.body.removeChild(container);
    }
  }
};


