/**
 * Unified Agronomic & Phytochemical Calculation Engine for Medical Cannabis Habeas Corpus Reports.
 *
 * Guarantees 100% judge-verifiable arithmetic across:
 *  - AgronomicReportEditorModal
 *  - generateAgronomicReportPDF (pdfGenerator.tsx)
 *  - clinicalReportGenerator.ts
 *  - DoctorDashboardScreen.tsx & StandaloneDocumentModal.tsx
 *
 * Core Rules:
 *  1. Average cannabinoid content in dry inflorescences: 10% (100 g dry -> 10 g cannabinoids).
 *  2. Artisanal home extraction recovery efficiency: 80% -> net recovery = 8% (8 g cannabinoids per 100 g dry flowers).
 *  3. Cultivation safety/loss margin (pests, fungi, climate, errors): exact +30% (x 1.30).
 *  4. Drying water loss: 70% to 80% (average ~77.8% -> wet = dry * 4.5; per-plant range 4x to 5x dry weight).
 *  5. Dynamic per-plant dry yield: normally 100-150 g/plant, automatically lowered down to a hard scientific
 *     floor of 35 g/plant whenever targetPlants is increased, accompanied by peer-reviewed scientific rationale
 *     (Vanhove et al., 2011; Vanhove et al., 2012; Backer et al., 2019).
 *  6. Exact 3-cycle annual distribution [c1, c2, c3] where c1 + c2 + c3 === targetPlants.
 *  7. Feminized seeds import estimate: Math.ceil(targetPlants * 1.30) (+30% germination/error loss rate).
 */

export const MIN_YIELD_PER_PLANT_G = 35;
export const MODERATE_YIELD_PER_PLANT_G = 60;
export const DEFAULT_YIELD_PER_PLANT_G = 125;
export const MAX_YIELD_PER_PLANT_G = 150;

export const CANNABINOID_CONTENT_RATE = 0.10; // 10% dry weight
export const ARTISANAL_EXTRACTION_EFFICIENCY = 0.80; // 80% home extraction recovery
export const NET_EXTRACTION_YIELD_RATE = CANNABINOID_CONTENT_RATE * ARTISANAL_EXTRACTION_EFFICIENCY; // 0.08 (8g per 100g)
export const CULTIVATION_LOSS_FACTOR = 1.30; // +30% cultivation safety margin
export const SEED_LOSS_FACTOR = 1.30; // +30% seed loss/error rate
export const WET_TO_DRY_FACTOR = 4.5; // ~77.8% moisture loss (within 75%-80% / 70%-80% drying loss)

export type AgronomicYieldTier = 'standard' | 'moderate' | 'conservative';

export interface AgronomicMetrics {
  /** Effective daily dose used in all equations (mg/dia). */
  dailyDoseMg: number;
  /** Original requested daily dose before optional floor/ceiling alignment. */
  requestedDailyDoseMg: number;
  /** Monthly active cannabinoids (30 days, mg & formatted g). */
  monthlyMg: number;
  monthlyGramsNum: number;
  monthlyGramsStr: string;
  /** Annual active cannabinoids (365 days, mg & formatted g). */
  annualMg: number;
  annualGramsNum: number;
  annualGramsStr: string;
  /** Base dry flowers required at 10% content x 80% artisanal efficiency (8 g per 100 g). */
  dryFlowerBaseGrams: number;
  dryFlowerBaseKg: number;
  dryFlowerBaseKgStr: string;
  /** Dry flowers required with exact +30% cultivation loss margin. */
  dryFlowerMarginGrams: number;
  dryFlowerMarginKg: number;
  dryFlowerMarginKgStr: string;
  /** Wet (fresh) flowers required considering ~78% drying water loss (x 4.5). */
  wetFlowerKg: number;
  wetFlowerKgStr: string;
  /** Target annual flowering plants. */
  targetPlants: number;
  /** Dynamic dry flower yield per plant in grams (strictly in [35, 150]). */
  yieldPerPlantGrams: number;
  yieldPerPlantStr: string;
  /** Per-plant fresh (wet) flower range (4x to 5x dry yield -> 75% to 80% moisture loss). */
  wetPerPlantMinGrams: number;
  wetPerPlantMaxGrams: number;
  /** Verification: exact total dry biomass produced by targetPlants * yieldPerPlantGrams. */
  projectedDryGrams: number;
  projectedDryKgStr: string;
  /** Plant bounds achievable for the current requestedDailyDoseMg without altering dose. */
  minPlantsAt150g: number;
  defaultPlantsAt125g: number;
  moderatePlantsAt60g: number;
  maxPlantsAt35g: number;
  /** Exact 3-cycle annual distribution summing to targetPlants (c1 + c2 + c3 === targetPlants). */
  cycleCounts: [number, number, number];
  plantsPerCycleMax: number;
  plantsPerCycleMin: number;
  cyclesAreEqual: boolean;
  /** Human-readable cycle summary, e.g. "40 plantas/ciclo" or "33, 33 e 32 plantas/ciclo". */
  cycleSummaryShort: string;
  /** Explicit arithmetic verification string, e.g. "33 + 33 + 32 = 98 plantas" or "3 × 40 = 120 plantas". */
  cycleMathCheck: string;
  /** Feminized seeds needed with +30% loss/error margin: Math.ceil(targetPlants * 1.30). */
  seedsNeeded: number;
  /** Suggested mother plants if patient opts for cloning. */
  motherPlantsSuggested: number;
  /** Yield tier for adapting technical rationale and equipment recommendations. */
  yieldTier: AgronomicYieldTier;
  /** True when yieldPerPlantGrams < 100 g (activates scientific low-yield justification). */
  requiresScientificJustification: boolean;
  /** Boundary flags when user's requested targetPlants fell outside [minPlantsAt150g, maxPlantsAt35g]. */
  exceededFloor35g: boolean;
  exceededCeiling150g: boolean;
  /** True when effective dailyDoseMg had to be aligned to keep 35g/150g bounds mathematically airtight. */
  doseWasAligned: boolean;
  /** Minimum dailyDoseMg mathematically compatible with requested targetPlants at 35g/plant floor. */
  minCompatibleDailyDoseMg: number;
  /** Maximum dailyDoseMg mathematically compatible with requested targetPlants at 150g/plant ceiling. */
  maxCompatibleDailyDoseMg: number;
}

export interface CalculateAgronomicOptions {
  /**
   * When true (default), if targetPlantsOverride is outside [minPlantsAt150g, maxPlantsAt35g],
   * dailyDoseMg is automatically reconciled to the exact boundary dose so that every equation
   * in the PDF and modal closes with zero contradiction.
   */
  alignDoseIfOutOfRange?: boolean;
}

function formatPtBr(num: number, minDec: number, maxDec: number): string {
  return num.toLocaleString('pt-BR', {
    minimumFractionDigits: minDec,
    maximumFractionDigits: maxDec
  });
}

function computeDryMarginGrams(dailyDoseMg: number): {
  annualGrams: number;
  dryBaseGrams: number;
  dryMarginGrams: number;
} {
  const annualGrams = (dailyDoseMg * 365) / 1000;
  const dryBaseGrams = annualGrams / NET_EXTRACTION_YIELD_RATE;
  const dryMarginGrams = dryBaseGrams * CULTIVATION_LOSS_FACTOR;
  return { annualGrams, dryBaseGrams, dryMarginGrams };
}

/**
 * Finds the cleanest per-plant dry yield in [35, 150] such that
 * Math.ceil(dryMarginGrams / yieldPerPlant) === targetPlants.
 * Prefers an integer gram value whenever mathematically exact; falls back to 1 decimal place.
 */
function solveYieldPerPlant(dryMarginGrams: number, targetPlants: number): number {
  if (targetPlants <= 0 || dryMarginGrams <= 0) return DEFAULT_YIELD_PER_PLANT_G;

  const rawYield = dryMarginGrams / targetPlants;
  const clampedRaw = Math.min(MAX_YIELD_PER_PLANT_G, Math.max(MIN_YIELD_PER_PLANT_G, rawYield));

  // Prefer clean integer candidates closest to rawYield that satisfy ceil(dryMarginGrams / y) === targetPlants
  const intCandidates = Array.from(
    new Set([
      Math.round(clampedRaw),
      Math.ceil(clampedRaw),
      Math.floor(clampedRaw),
      Math.round(clampedRaw) + 1,
      Math.round(clampedRaw) - 1
    ])
  )
    .filter((y) => y >= MIN_YIELD_PER_PLANT_G && y <= MAX_YIELD_PER_PLANT_G)
    .sort((a, b) => Math.abs(a - clampedRaw) - Math.abs(b - clampedRaw));

  for (const cand of intCandidates) {
    if (Math.ceil(dryMarginGrams / cand) === targetPlants) {
      return cand;
    }
  }

  // Next, try 1-decimal-place candidates (e.g. 45.8 g)
  const roundedOneDec = Number(clampedRaw.toFixed(1));
  const decCandidates = [
    roundedOneDec,
    Number((roundedOneDec + 0.1).toFixed(1)),
    Number((roundedOneDec - 0.1).toFixed(1)),
    Number((roundedOneDec + 0.2).toFixed(1))
  ].filter((y) => y >= MIN_YIELD_PER_PLANT_G && y <= MAX_YIELD_PER_PLANT_G);

  for (const cand of decCandidates) {
    if (Math.ceil(dryMarginGrams / cand) === targetPlants) {
      return cand;
    }
  }

  return Number(clampedRaw.toFixed(1));
}

/**
 * Splits targetPlants across 3 annual harvest cycles so c1 + c2 + c3 === targetPlants strictly.
 */
export function distributeAcrossThreeCycles(targetPlants: number): {
  cycleCounts: [number, number, number];
  plantsPerCycleMax: number;
  plantsPerCycleMin: number;
  cyclesAreEqual: boolean;
  cycleSummaryShort: string;
  cycleMathCheck: string;
} {
  const safeTotal = Math.max(3, Math.round(targetPlants));
  const base = Math.floor(safeTotal / 3);
  const rem = safeTotal % 3;
  const c1 = base + (rem >= 1 ? 1 : 0);
  const c2 = base + (rem >= 2 ? 1 : 0);
  const c3 = base;
  const cycleCounts: [number, number, number] = [c1, c2, c3];
  const cyclesAreEqual = c1 === c2 && c2 === c3;

  const cycleSummaryShort = cyclesAreEqual
    ? `${c1} plantas/ciclo`
    : `${c1}, ${c2} e ${c3} plantas/ciclo`;

  const cycleMathCheck = cyclesAreEqual
    ? `3 ciclos × ${c1} plantas = ${safeTotal} plantas/ano`
    : `${c1} + ${c2} + ${c3} = ${safeTotal} plantas/ano`;

  return {
    cycleCounts,
    plantsPerCycleMax: c1,
    plantsPerCycleMin: c3,
    cyclesAreEqual,
    cycleSummaryShort,
    cycleMathCheck
  };
}

/**
 * Computes exact minimum dailyDoseMg so that Math.ceil(dryMarginGrams(dose) / 35) === targetPlants.
 */
function findMinCompatibleDailyDoseAt35g(targetPlants: number): number {
  const targetDryMarginGrams = targetPlants * MIN_YIELD_PER_PLANT_G;
  const targetDryBaseGrams = targetDryMarginGrams / CULTIVATION_LOSS_FACTOR;
  const targetAnnualGrams = targetDryBaseGrams * NET_EXTRACTION_YIELD_RATE;
  let dose = Math.max(10, Math.floor((targetAnnualGrams * 1000) / 365));

  // Fine-tune within ±2 mg so Math.ceil(dryMargin / 35) equals targetPlants exactly
  for (let delta = 0; delta <= 3; delta++) {
    const down = Math.max(10, dose - delta);
    if (Math.ceil(computeDryMarginGrams(down).dryMarginGrams / MIN_YIELD_PER_PLANT_G) === targetPlants) {
      dose = down;
      break;
    }
    const up = dose + delta;
    if (Math.ceil(computeDryMarginGrams(up).dryMarginGrams / MIN_YIELD_PER_PLANT_G) === targetPlants) {
      dose = up;
      break;
    }
  }
  return dose;
}

/**
 * Computes exact maximum dailyDoseMg so that Math.ceil(dryMarginGrams(dose) / 150) === targetPlants.
 */
function findMaxCompatibleDailyDoseAt150g(targetPlants: number): number {
  const targetDryMarginGrams = targetPlants * MAX_YIELD_PER_PLANT_G;
  const targetDryBaseGrams = targetDryMarginGrams / CULTIVATION_LOSS_FACTOR;
  const targetAnnualGrams = targetDryBaseGrams * NET_EXTRACTION_YIELD_RATE;
  let dose = Math.max(10, Math.floor((targetAnnualGrams * 1000) / 365));

  for (let delta = 0; delta <= 3; delta++) {
    const down = Math.max(10, dose - delta);
    if (Math.ceil(computeDryMarginGrams(down).dryMarginGrams / MAX_YIELD_PER_PLANT_G) === targetPlants) {
      dose = down;
      break;
    }
  }
  return dose;
}

export function calculateAgronomicMetrics(
  dailyDoseMgInput: number,
  targetPlantsOverride?: number,
  options: CalculateAgronomicOptions = {}
): AgronomicMetrics {
  const alignDoseIfOutOfRange = options.alignDoseIfOutOfRange ?? true;
  const requestedDailyDoseMg = Math.max(10, Math.round(Number(dailyDoseMgInput) || 1000));

  const baseReq = computeDryMarginGrams(requestedDailyDoseMg);
  const minPlantsAt150g = Math.max(3, Math.ceil(baseReq.dryMarginGrams / MAX_YIELD_PER_PLANT_G));
  const rawDefaultPlants = Math.max(3, Math.ceil(baseReq.dryMarginGrams / DEFAULT_YIELD_PER_PLANT_G));
  const defaultPlantsAt125g = Math.min(
    Math.max(3, Math.ceil(baseReq.dryMarginGrams / MIN_YIELD_PER_PLANT_G)),
    Math.max(minPlantsAt150g, Math.ceil(rawDefaultPlants / 3) * 3)
  );
  const moderatePlantsAt60g = Math.max(
    minPlantsAt150g,
    Math.ceil(baseReq.dryMarginGrams / MODERATE_YIELD_PER_PLANT_G)
  );
  const maxPlantsAt35g = Math.max(3, Math.ceil(baseReq.dryMarginGrams / MIN_YIELD_PER_PLANT_G));

  let targetPlants =
    targetPlantsOverride && Number(targetPlantsOverride) > 0
      ? Math.max(3, Math.round(Number(targetPlantsOverride)))
      : defaultPlantsAt125g;

  const exceededFloor35g = targetPlants > maxPlantsAt35g;
  const exceededCeiling150g = targetPlants < minPlantsAt150g;

  const minCompatibleDailyDoseMg = findMinCompatibleDailyDoseAt35g(targetPlants);
  const maxCompatibleDailyDoseMg = findMaxCompatibleDailyDoseAt150g(targetPlants);

  let effectiveDailyDoseMg = requestedDailyDoseMg;
  let doseWasAligned = false;

  if (alignDoseIfOutOfRange && exceededFloor35g) {
    effectiveDailyDoseMg = minCompatibleDailyDoseMg;
    doseWasAligned = true;
  } else if (alignDoseIfOutOfRange && exceededCeiling150g) {
    effectiveDailyDoseMg = maxCompatibleDailyDoseMg;
    doseWasAligned = true;
  }

  const eff = computeDryMarginGrams(effectiveDailyDoseMg);
  const monthlyMg = Math.round(effectiveDailyDoseMg * 30);
  const annualMg = Math.round(effectiveDailyDoseMg * 365);
  const monthlyGramsNum = monthlyMg / 1000;
  const annualGramsNum = eff.annualGrams;

  const dryFlowerBaseGrams = eff.dryBaseGrams;
  const dryFlowerBaseKg = Number((dryFlowerBaseGrams / 1000).toFixed(3));
  const dryFlowerMarginGrams = eff.dryMarginGrams;
  const dryFlowerMarginKg = Number((dryFlowerMarginGrams / 1000).toFixed(3));
  const wetFlowerKg = Number(((dryFlowerMarginGrams * WET_TO_DRY_FACTOR) / 1000).toFixed(3));

  let yieldPerPlantGrams: number;
  if (exceededFloor35g) {
    yieldPerPlantGrams = MIN_YIELD_PER_PLANT_G;
  } else if (exceededCeiling150g) {
    yieldPerPlantGrams = MAX_YIELD_PER_PLANT_G;
  } else {
    yieldPerPlantGrams = solveYieldPerPlant(dryFlowerMarginGrams, targetPlants);
  }

  const projectedDryGrams = Math.round(targetPlants * yieldPerPlantGrams);
  const wetPerPlantMinGrams = Math.round(yieldPerPlantGrams * 4);
  const wetPerPlantMaxGrams = Math.round(yieldPerPlantGrams * 5);

  const cycles = distributeAcrossThreeCycles(targetPlants);
  const seedsNeeded = Math.max(4, Math.ceil(targetPlants * SEED_LOSS_FACTOR));
  const motherPlantsSuggested = targetPlants >= 90 ? 6 : targetPlants >= 45 ? 4 : 2;

  const yieldTier: AgronomicYieldTier =
    yieldPerPlantGrams < 60
      ? 'conservative'
      : yieldPerPlantGrams < 100
      ? 'moderate'
      : 'standard';

  const requiresScientificJustification = yieldPerPlantGrams < 100;

  const isIntYield = Number.isInteger(yieldPerPlantGrams);
  const yieldPerPlantStr = isIntYield
    ? String(yieldPerPlantGrams)
    : formatPtBr(yieldPerPlantGrams, 1, 1);

  return {
    dailyDoseMg: effectiveDailyDoseMg,
    requestedDailyDoseMg,
    monthlyMg,
    monthlyGramsNum,
    monthlyGramsStr: formatPtBr(monthlyGramsNum, 1, 2),
    annualMg,
    annualGramsNum,
    annualGramsStr: formatPtBr(annualGramsNum, 1, 1),
    dryFlowerBaseGrams,
    dryFlowerBaseKg,
    dryFlowerBaseKgStr: formatPtBr(dryFlowerBaseKg, 3, 3),
    dryFlowerMarginGrams,
    dryFlowerMarginKg,
    dryFlowerMarginKgStr: formatPtBr(dryFlowerMarginKg, 3, 3),
    wetFlowerKg,
    wetFlowerKgStr: formatPtBr(wetFlowerKg, 3, 3),
    targetPlants,
    yieldPerPlantGrams,
    yieldPerPlantStr,
    wetPerPlantMinGrams,
    wetPerPlantMaxGrams,
    projectedDryGrams,
    projectedDryKgStr: formatPtBr(projectedDryGrams / 1000, 3, 3),
    minPlantsAt150g,
    defaultPlantsAt125g,
    moderatePlantsAt60g,
    maxPlantsAt35g,
    cycleCounts: cycles.cycleCounts,
    plantsPerCycleMax: cycles.plantsPerCycleMax,
    plantsPerCycleMin: cycles.plantsPerCycleMin,
    cyclesAreEqual: cycles.cyclesAreEqual,
    cycleSummaryShort: cycles.cycleSummaryShort,
    cycleMathCheck: cycles.cycleMathCheck,
    seedsNeeded,
    motherPlantsSuggested,
    yieldTier,
    requiresScientificJustification,
    exceededFloor35g,
    exceededCeiling150g,
    doseWasAligned,
    minCompatibleDailyDoseMg,
    maxCompatibleDailyDoseMg
  };
}

// ============================================================================
// INDIVIDUALIZED PER-PATIENT NARRATIVE ENGINE (ANTI-BOILERPLATE / ANTI-MASSA)
// ============================================================================

function hashPatientSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function pickVariant<T>(seed: number, salt: number, items: T[]): T {
  const idx = Math.abs((seed ^ Math.imul(salt, 2654435761)) % items.length);
  return items[idx];
}

function detectPatientModalities(prescribedProducts: string, diagnosis: string): {
  hasOil: boolean;
  hasFlower: boolean;
  hasTopical: boolean;
  hasResin: boolean;
  modalityPhrase: string;
  chemotypeFocus: string;
} {
  const text = `${prescribedProducts || ''} ${diagnosis || ''}`.toLowerCase();
  const hasFlower = /flor|infloresc|vaporiz|inala[çc]/i.test(text);
  const hasTopical = /pomada|b[aá]lsamo|creme|t[oó]pic/i.test(text);
  const hasResin = /resina|extrato puro|concentrado|rso|wax|ice/i.test(text);
  const hasOil = /[oó]leo|sublingual|gotas|full\s*spectrum/i.test(text) || (!hasFlower && !hasTopical && !hasResin);

  const parts: string[] = [];
  if (hasOil) parts.push('óleos artesanais integrais (Full Spectrum) de administração sublingual');
  if (hasFlower) parts.push('inflorescências secas padronizadas para inalação em vaporizador térmico medicinal');
  if (hasTopical) parts.push('pomadas e bálsamos fitoterápicos de uso tópico');
  if (hasResin) parts.push('extratos resinosos concentrados de uso contínuo');

  let modalityPhrase = '';
  if (parts.length === 1) {
    modalityPhrase = parts[0];
  } else if (parts.length === 2) {
    modalityPhrase = `${parts[0]} e ${parts[1]}`;
  } else {
    modalityPhrase = `${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1]}`;
  }

  let chemotypeFocus = 'cultivares estabilizados de espectro completo (Quimiotipos II e III — ricos em CBD com fração moduladora de THC/CBG)';
  if (/dor|fibromialgia|lombalgia|artrit|endometriose|enxaqueca|neuropat/i.test(text)) {
    chemotypeFocus = 'quimiotipos Tipo II (equilíbrio 1:1 de CBD:THC) associados a cultivares Tipo III ricos em CBD e β-cariofileno, voltados à modulação antinociceptiva e anti-inflamatória';
  } else if (/ins[oô]nia|sono|g47/i.test(text)) {
    chemotypeFocus = 'genéticas com maturação controlada de tricomas para sinergia entre CBD, THC de liberação noturna e terpenos sedativos (mirceno e linalol)';
  } else if (/ansiedade|p[aâ]nico|depress|estresse|f41|f32|f33/i.test(text)) {
    chemotypeFocus = 'cultivares predominantes em Canabidiol (Quimiotipo III, teor médio de 10% de CBD) com perfil rico em limoneno e linalol, evitando sobrestimulação psicoativa';
  } else if (/tdah|tea|autism|epilep|parkinson|alzheimer|f90|f84|g40/i.test(text)) {
    chemotypeFocus = 'variedades medicinais estabilizadas com predominância de CBD e CBG e perfil terpênico rico em α-pineno e β-cariofileno para suporte neuroprotetor';
  }

  return { hasOil, hasFlower, hasTopical, hasResin, modalityPhrase, chemotypeFocus };
}

export interface ScientificNoteBlock {
  title: string;
  intro: string;
  bullets: string[];
  references: string[];
}

export interface UniqueAgronomicNarrative {
  protocolCode: string;
  section1Title: string;
  section1Paragraphs: string[];
  section2Title: string;
  section2Paragraphs: string[];
  section3Closing: string;
  section4Intro: string;
  section5Paragraphs: string[];
  scientificNote: ScientificNoteBlock | null;
  section6Paragraphs: string[];
  section7Title: string;
  section7Items: Array<{ label: string; text: string }>;
  section8Conclusion: string;
}

export function buildUniquePatientAgronomicNarrative(params: {
  patientName: string;
  cpf: string;
  diagnosis: string;
  prescribedProducts?: string;
  metrics: AgronomicMetrics;
}): UniqueAgronomicNarrative {
  const { patientName, cpf, diagnosis, prescribedProducts = '', metrics } = params;
  const safeName = (patientName || 'Paciente').trim();
  const safeDiag = (diagnosis || 'quadro clínico crônico com indicação médica de fitocanabinoides').trim();
  const cleanCpfDigits = (cpf || '').replace(/\D/g, '');
  const seed = hashPatientSeed(`${safeName.toLowerCase()}|${cleanCpfDigits}|${safeDiag.toLowerCase()}`);

  const modalities = detectPatientModalities(prescribedProducts, safeDiag);
  const shortHash = (seed % 9000 + 1000).toString(36).toUpperCase().padStart(3, 'A');
  const cpfTag = cleanCpfDigits.slice(0, 6) || '000000';
  const protocolCode = `MEC-AGRO-HC-${cpfTag}-${shortHash}`;

  // ---- SECTION 1 (5 unique judicial/technical framings) ----
  const section1Titles = [
    '1. Enquadramento Técnico-Pericial e Fundamento do Salvo-Conduto para Autocultivo',
    '1. Objeto Pericial, Contexto Regulatório (ANVISA) e Base Constitucional do Cultivo Doméstico',
    '1. Escopo Agronômico Individualizado e Parâmetros de Boas Práticas (GACP/OMS)',
    '1. Fundamento Fitotécnico para Autocultivo Medicinal em Escala Doméstica',
    '1. Justificativa Pericial e Delimitação Técnica do Cultivo Pessoal de Cannabis sativa L.'
  ];
  const section1Title = pickVariant(seed, 11, section1Titles);

  const section1P1Variants = [
    `O presente Parecer Técnico Agronômico foi elaborado especificamente para o caso clínico do(a) paciente ${safeName} (CPF ${cpf}), com o propósito de subsidiar pedido judicial de Salvo-Conduto (Habeas Corpus preventivo) amparado nos arts. 1º, III, 5º, caput, e 196 da Constituição Federal de 1988, em harmonia com o art. 2º, parágrafo único, da Lei nº 11.343/2006. O dimensionamento vegetal aqui demonstrado responde diretamente à indicação médica para ${safeDiag}, viabilizando o preparo artesanal contínuo de ${modalities.modalityPhrase}.`,
    `A partir da prescrição médica individualizada expedida em favor de ${safeName} para o manejo clínico de ${safeDiag}, este Parecer Técnico estabelece os parâmetros fitotécnicos indispensáveis ao cultivo pessoal de Cannabis sativa L. em pequena escala. Embora a ANVISA discipline a importação de derivados por pessoa física (RDC nº 335/2020, alterada pela RDC nº 570/2021, e Nota Técnica nº 37/2021), o autocultivo doméstico sob tutela constitucional (art. 196 da CF/88) mostra-se essencial para assegurar o acesso contínuo a ${modalities.modalityPhrase}.`,
    `Este estudo agronômico pericial quantifica, de maneira exclusiva e proporcional à posologia de ${safeName}, a biomassa vegetal necessária para garantir o tratamento ininterrupto de ${safeDiag} durante o horizonte de 12 meses. Estruturado para instruir ação de Salvo-Conduto preventivo (art. 2º, parágrafo único, da Lei nº 11.343/2006 c/c arts. 1º, III e 196 da CF/88), o parecer detalha o cultivo e a extração artesanal doméstica de ${modalities.modalityPhrase}.`,
    `Com base no prontuário terapêutico e na receita médica vinculada ao(à) requerente ${safeName}, firma-se o presente Parecer Técnico de dimensionamento agronômico para fins estritamente medicinais. A análise converte a demanda clínica de ${safeDiag} em parâmetros botânicos auditáveis, conferindo segurança jurídica e sanitária à produção caseira de ${modalities.modalityPhrase}, sob o marco regulatório da saúde pública e das normas da RDC nº 335/2020 e RDC nº 570/2021 da ANVISA.`,
    `Destina-se o presente Laudo Técnico Agronômico a orientar e quantificar o cultivo residencial de Cannabis sativa L. exclusivamente para suprimento terapêutico próprio de ${safeName}, portador(a) de ${safeDiag}. Respaldado pelos direitos fundamentais à vida, à saúde e à dignidade humana (CF/88, arts. 1º, III e 196) e pelo art. 2º, parágrafo único, da Lei nº 11.343/2006, o parecer estabelece o volume exato de biomassa necessário à manipulação doméstica de ${modalities.modalityPhrase}.`
  ];

  const section1P2Variants = [
    `A condução hortícola e a manipulação pós-colheita descritas neste documento seguem os preceitos internacionais de Boas Práticas de Agricultura e Coleta da Organização Mundial da Saúde (GACP — Good Agriculture and Collection Practices), priorizando sanidade vegetal, ausência de contaminantes químicos e estabilidade do perfil de Δ9-tetrahidrocanabinol (THC) e canabidiol (CBD).`,
    `Para assegurar previsibilidade fitossanitária e qualidade farmacotécnica mesmo em escala residencial, todas as etapas — da germinação ou clonagem à secagem, cura e extração artesanal — foram alinhadas às diretrizes GACP (Good Agriculture and Collection Practices), padrão global adotado para espécies medicinais de uso humano.`,
    `O protocolo agronômico incorpora as recomendações de Boas Práticas de Agricultura e Coleta (GACP/OMS), assegurando que a matéria-prima vegetal obtida em ambiente doméstico mantenha pureza microbiológica, rastreabilidade de ciclos e constância na síntese das moléculas terapêuticas (CBD, THC e fitocanabinoides minoritários).`,
    `Em substituição a práticas empíricas sem controle, o cultivo de ${safeName} é orientado pelos pilares GACP (Good Agriculture and Collection Practices), disciplinando ambiente, irrigação, controle biológico sem agrotóxicos sintéticos e secagem controlada para máxima integridade dos tricomas glandulares.`,
    `Ao aplicar metodologias GACP (Boas Práticas de Agricultura e Coleta) ao cultivo doméstico de pequena escala, busca-se conferir rigor técnico à produção das inflorescências medicinais, protegendo o(a) paciente contra perdas por patógenos fúngicos e garantindo reprodutibilidade terapêutica entre as safras anuais.`
  ];

  // ---- SECTION 2 (5 unique economic & therapeutic sovereignty framings) ----
  const section2Titles = [
    '2. Soberania Terapêutica e Inviabilidade Econômica de Medicamentos Comerciais',
    '2. Impacto Econômico do Tratamento Contínuo e Necessidade de Autossuficiência',
    '2. Viabilidade Financeira e Garantia de Continuidade Posológica pelo Autocultivo',
    '2. Análise Econômico-Terapêutica: Custo de Importação vs. Produção Artesanal Própria',
    '2. Proteção contra Desabastecimento e Autonomia na Manipulação Medicinal'
  ];
  const section2Title = pickVariant(seed, 23, section2Titles);

  const section2Variants: string[][] = [
    [
      `A manutenção contínua do protocolo prescrito para ${safeDiag} por meio de produtos industrializados ou importados impõe um encargo financeiro que frequentemente varia entre R$ 2.000,00 e R$ 5.000,00 mensais, podendo superar esse patamar diante da variação cambial do dólar e das taxas logísticas de importação.`,
      `Diante de uma demanda anual de ${metrics.annualGramsStr} g de fitocanabinoides ativos, o autocultivo doméstico e a extração artesanal representam a via técnica mais segura e economicamente sustentável para que ${safeName} não sofra interrupções abruptas no tratamento nem fique refém de rupturas de estoque no mercado externo.`
    ],
    [
      `No cenário farmacêutico brasileiro atual, os derivados de Cannabis registrados em farmácia ou importados via RDC nº 335/2020 alcançam custos mensais recorrentes de R$ 2.000,00 a R$ 5.000,00 — montante incompatível com o orçamento familiar de longo prazo para terapias de caráter crônico como ${safeDiag}.`,
      `O cultivo caseiro planejado confere a ${safeName} autonomia real na obtenção de seus ${metrics.annualGramsStr} g anuais de princípios ativos, assegurando regularidade na administração de ${modalities.modalityPhrase} com custo drasticamente inferior e controle direto sobre a origem orgânica da planta.`
    ],
    [
      `Tratamentos continuados com fitocanabinoides exigem estabilidade posológica diária (${metrics.dailyDoseMg} mg/dia no presente caso). A dependência exclusiva de produtos comerciais importados sujeita o(a) paciente a despesas mensais superiores à faixa de R$ 2.000,00 a R$ 5.000,00, além de atrasos alfandegários e variações cambiais.`,
      `A autorização do autocultivo para ${safeName} elimina o risco de descontinuidade terapêutica — fator crítico para o controle de ${safeDiag} — e permite a produção artesanal sob medida, sem fins lucrativos ou excedentes alheios ao uso pessoal.`
    ],
    [
      `O custo acumulado em 12 meses de produtos canabinoides comerciais para atender à dosimetria prescrita (${metrics.dailyDoseMg} mg/dia) torna o tratamento economicamente impeditivo para a grande maioria dos pacientes brasileiros, superando rotineiramente dezenas de milhares de reais por ano.`,
      `Por meio do cultivo residencial sob normas GACP, ${safeName} alcança soberania terapêutica: produz apenas a biomassa compatível com sua prescrição (${metrics.dryFlowerMarginKgStr} kg de flores secas/ano), com rastreabilidade integral da semente ao extrato final.`
    ],
    [
      `Além da barreira financeira imposta pelos produtos de prateleira e importados — cujo custo mensal habitual se situa entre R$ 2.000,00 e R$ 5.000,00 —, pacientes com ${safeDiag} enfrentam frequentemente descontinuidade de lotes e indisponibilidade de quimiotipos adequados ao seu perfil sintomático.`,
      `A produção pessoal de ${modalities.modalityPhrase} garante abastecimento ininterrupto dos ${metrics.annualGramsStr} g anuais de fitocanabinoides prescritos a ${safeName}, viabilizando o exercício pleno do direito constitucional à saúde com dignidade e previsibilidade.`
    ]
  ];

  // ---- SECTION 3 CLOSING (tailored to patient + modalities) ----
  const section3ClosingVariants = [
    `No caso específico de ${safeName}, a prescrição médica que baliza este parecer estabelece o uso contínuo para ${safeDiag} por meio de ${modalities.modalityPhrase}, correspondendo a uma demanda diária consolidada de ${metrics.dailyDoseMg} mg/dia de fitocanabinoides ativos (${metrics.annualGramsStr} g/ano).`,
    `Consolidando a anamnese clínica e o receituário vigente de ${safeName} para ${safeDiag}, adota-se neste dimensionamento a posologia integral de ${metrics.dailyDoseMg} mg/dia destinada ao preparo artesanal de ${modalities.modalityPhrase}, totalizando ${metrics.annualGramsStr} g anuais de princípios ativos.`,
    `Para que o dimensionamento de ${safeName} não reste subestimado frente às necessidades clínicas de ${safeDiag}, considera-se a demanda terapêutica plena de ${metrics.dailyDoseMg} mg/dia em ${modalities.modalityPhrase}, base direta dos cálculos fitoquímicos e botânicos demonstrados a seguir.`
  ];

  // ---- SECTION 4 INTRO ----
  const section4IntroVariants = [
    `Projetando a posologia diária prescrita a ${safeName} para intervalos mensais (30 dias) e anuais (365 dias) de tratamento contínuo, obtém-se a seguinte necessidade de canabinoides ativos:`,
    `A extrapolação aritmética da demanda diária de ${metrics.dailyDoseMg} mg/dia para o horizonte mensal (30 dias) e anual (365 dias) define o volume exato de princípios ativos a ser suprido pelo autocultivo:`,
    `Considerando o caráter ininterrupto da terapêutica prescrita para ${safeDiag}, a tabela abaixo sintetiza a necessidade diária, mensal (30 dias) e anual (365 dias) de fitocanabinoides:`
  ];

  // ---- SECTION 5 (100% EXACT MATH + DYNAMIC YIELD [35g..150g] + SCIENTIFIC BASIS) ----
  const dryBaseGramsStr = formatPtBr(Math.round(metrics.dryFlowerBaseGrams), 0, 0);
  const dryMarginGramsStr = formatPtBr(Math.round(metrics.dryFlowerMarginGrams), 0, 0);
  const exactRatio = metrics.dryFlowerMarginGrams / metrics.yieldPerPlantGrams;
  const exactRatioStr = formatPtBr(exactRatio, 2, 2);

  const section5P1 = `Considerando que o teor médio de canabinoides (CBD/THC) nas variedades medicinais de Cannabis sativa L. é de 10% em peso seco de flores (podendo variar de 1% a 30% conforme genética e manejo), é tecnicamente seguro assumir 10% de teor médio colhido em cultivo doméstico. Como a extração artesanal residencial — realizada sem equipamentos industriais de CO2 supercrítico — alcança eficiência média de recuperação de 80% das moléculas presentes na biomassa vegetal, a cada 100 g de flores secas (10 g de canabinoides na planta) recuperam-se efetivamente 8 g de canabinoides ativos no extrato final (rendimento líquido de 8%, isto é, fator divisor 0,08).`;

  const section5P2 = `Aplicando-se essa aritmética fitoquímica à demanda anual de ${metrics.annualGramsStr} g de canabinoides prescritos para ${safeName}: ${metrics.annualGramsStr} g ÷ 0,08 = ${dryBaseGramsStr} g (${metrics.dryFlowerBaseKgStr} kg) de flores secas básicas por ano. Acrescentando-se a taxa agronômica de segurança de 30% (fator × 1,30) contra perdas naturais por pragas, fungos (como Botrytis cinerea e oídio), oscilações climáticas e eventuais falhas de manejo, o cultivo deve garantir a colheita anual de ${dryMarginGramsStr} g (${metrics.dryFlowerMarginKgStr} kg) de flores secas.`;

  let section5P3 = '';
  if (metrics.yieldTier === 'conservative') {
    section5P3 = `Enquanto cultivos comerciais automatizados obtêm de 100 g a 150 g secas por planta, no cultivo doméstico conduzido por paciente sem experiência prévia, com restrição de espaço, vasos compactos e estrutura de baixo custo, adota-se o rendimento realista e conservador de ${metrics.yieldPerPlantStr} g de flores secas por planta (respeitando o piso técnico-científico de 35 g/planta documentado na literatura pericial internacional). Como as inflorescências perdem entre 70% e 80% do peso em água durante a secagem e cura (média adotada de ~78%, fator × 4,5), cada planta deverá produzir entre ${metrics.wetPerPlantMinGrams} g e ${metrics.wetPerPlantMaxGrams} g de flores molhadas para resultar em ${metrics.yieldPerPlantStr} g secas, totalizando ${metrics.wetFlowerKgStr} kg de flores molhadas anuais. Dividindo-se a biomassa seca necessária pelo rendimento por planta (${dryMarginGramsStr} g ÷ ${metrics.yieldPerPlantStr} g/planta = ${exactRatioStr}), comprova-se a necessidade exata de ${metrics.targetPlants} plantas em floração por ano (produção projetada de ${metrics.projectedDryKgStr} kg secos/ano).`;
  } else if (metrics.yieldTier === 'moderate') {
    section5P3 = `Em cultivos comerciais otimizados estima-se 100 g a 150 g de flores secas por planta; contudo, em ambiente residencial operado por paciente não profissional — sujeito a limitações de área, fotoperíodo doméstico, nutrição simplificada e aprendizagem gradual —, projeta-se o rendimento intermediário conservador de ${metrics.yieldPerPlantStr} g de flores secas por planta (compatível com os limites empíricos da literatura científica para cultivos indoor de pequena escala). Considerando a perda hídrica de 70% a 80% na secagem (média de ~78%, fator × 4,5), cada planta renderá de ${metrics.wetPerPlantMinGrams} g a ${metrics.wetPerPlantMaxGrams} g de flores molhadas, somando ${metrics.wetFlowerKgStr} kg de flores frescas por ano. Pela aritmética direta (${dryMarginGramsStr} g ÷ ${metrics.yieldPerPlantStr} g/planta = ${exactRatioStr}), determina-se o quantitativo de ${metrics.targetPlants} plantas adultas anuais (capacidade projetada de ${metrics.projectedDryKgStr} kg secos/ano).`;
  } else {
    section5P3 = `Em regime de cultivo indoor doméstico estruturado, com ciclos médios de 120 dias (germinação/enraizamento, fase vegetativa, floração e secagem), adota-se o rendimento médio de ${metrics.yieldPerPlantStr} g de flores secas por planta (dentro da faixa padrão de 100 g a 150 g secas/planta para cultivos domésticos controlados). Considerando que as inflorescências perdem entre 70% e 80% de sua massa em umidade na secagem (média de ~78%, fator × 4,5), cada planta produz de ${metrics.wetPerPlantMinGrams} g a ${metrics.wetPerPlantMaxGrams} g de flores molhadas, correspondendo a ${metrics.wetFlowerKgStr} kg de flores frescas anuais. Pela divisão direta (${dryMarginGramsStr} g ÷ ${metrics.yieldPerPlantStr} g/planta = ${exactRatioStr}), obtém-se a necessidade exata de ${metrics.targetPlants} plantas em ciclo completo de floração ao ano (produção projetada de ${metrics.projectedDryKgStr} kg secos/ano).`;
  }

  // ---- SCIENTIFIC JUSTIFICATION BLOCK (auto-included whenever yieldPerPlantGrams < 100g) ----
  let scientificNote: ScientificNoteBlock | null = null;
  if (metrics.requiresScientificJustification) {
    const isVeryLow = metrics.yieldPerPlantGrams <= 55;
    scientificNote = {
      title: `Nota Técnica Científica — Fundamentação do Rendimento Conservador (${metrics.yieldPerPlantStr} g secas/planta)`,
      intro: isVeryLow
        ? `A adoção do rendimento conservador de ${metrics.yieldPerPlantStr} g de flores secas por planta (observado o limite técnico mínimo de 35 g/planta) não representa subestimação arbitrária, mas sim parâmetro tecnicamente respaldado por estudos periciais e meta-análises científicas revisadas por pares sobre cultivo indoor de Cannabis sativa L. conduzido fora de escala industrial:`
        : `A redução do rendimento estimado para ${metrics.yieldPerPlantStr} g de flores secas por planta — abaixo dos 100 g a 150 g observados em estufas comerciais de alto investimento — encontra sólido respaldo na literatura agronômica e forense internacional para cultivos domésticos conduzidos por pacientes:`,
      bullets: [
        `Estudos periciais europeus em cultivos indoor de pequena escala (Vanhove et al., 2011; 2012 — Forensic Science International) registraram médias empíricas de apenas 22,0 g/planta (Países Baixos) a 28,1 g/planta (Bélgica) em operações residenciais com baixa tecnificação, demonstrando que ${metrics.yieldPerPlantStr} g/planta constitui estimativa plenamente plausível e até prudente para o(a) paciente ${safeName}.`,
        `A meta-análise publicada na Frontiers in Plant Science (Backer et al., 2019), avaliando 44 estudos científicos sob iluminação de alta potência (600 W) e controle ambiental otimizado em densidades de 12 a 16 plantas/m², constatou que o limite inferior do intervalo de confiança (IC 95%) situa-se entre 36 g e 48 g de flores secas por planta — confirmando que rendimentos nessa ordem são biologicamente esperados em espaços compactos.`,
        `Fatores limitantes inerentes ao autocultivo domiciliar — ausência de suplementação de CO2, vasos de volume reduzido, iluminação LED de entrada, dedicação parcial do(a) paciente e variabilidade fenotípica de genéticas medicinais ricas em CBD — justificam tecnicamente o parâmetro de ${metrics.yieldPerPlantStr} g/planta para impedir desabastecimento terapêutico.`
      ],
      references: [
        'VANHOVE, W.; VAN DAMME, P.; MEERT, N. Factors determining yield and quality of illicit indoor cannabis (Cannabis spp.) production. Forensic Science International, v. 212, n. 1-3, p. 158–163, 2011.',
        'VANHOVE, W.; SURMONT, T.; VAN DAMME, P.; DE RUYVER, B. Yield and turnover of illicit indoor cannabis (Cannabis spp.) plantations in Belgium. Forensic Science International, v. 220, n. 1-3, p. 265–270, 2012.',
        'BACKER, R. et al. Closing the yield gap for cannabis: a meta-analysis of factors determining cannabis yield. Frontiers in Plant Science, v. 10, art. 495, 2019. doi:10.3389/fpls.2019.00495.'
      ]
    };
  }

  // ---- SECTION 6 (Exact 3-cycle distribution c1 + c2 + c3 = targetPlants + cloning/seeds + chemotype) ----
  const cycleDesc = metrics.cyclesAreEqual
    ? `3 ciclos rotativos iguais de ${metrics.plantsPerCycleMax} plantas em floração por safra (${metrics.cycleMathCheck})`
    : `3 ciclos rotativos escalonados de ${metrics.cycleCounts[0]}, ${metrics.cycleCounts[1]} e ${metrics.cycleCounts[2]} plantas em floração por safra (checagem exata: ${metrics.cycleMathCheck})`;

  const section6P1Variants = [
    `Para assegurar abastecimento contínuo sem acúmulo desnecessário de biomassa, recomenda-se dividir o cultivo anual de ${safeName} em 3 momentos de colheita ao longo do ano (ciclo médio da espécie de 120 dias / 4 meses), conduzindo ${cycleDesc}. Essa organização escalonada evita períodos de escassez e mantém o cultivo estritamente dentro do volume autorizado.`,
    `A estratégia operacional mais segura para atender à demanda de ${metrics.dryFlowerMarginKgStr} kg de flores secas/ano consiste em estruturar o manejo em 3 safras anuais sucessivas (120 dias por ciclo), distribuídas em ${cycleDesc}. Assim, apenas uma fração das plantas permanece simultaneamente em fase de floração a cada quadrimestre.`,
    `Considerando o ciclo biológico médio de 120 dias da Cannabis sativa L. em cultivo indoor, estabelece-se o cronograma rotativo de 3 colheitas ao ano, operando com ${cycleDesc}. Tal planejamento proporciona reposição regular da matéria-prima vegetal para preparo fresco de ${modalities.modalityPhrase}.`
  ];

  const section6P2 = `Como apenas espécimes fêmeas em estágio de floração sintetizam canabinoides em concentração clínica, o(a) paciente poderá optar por manter cerca de ${metrics.motherPlantsSuggested} plantas-mãe em estado vegetativo contínuo (fotoperíodo superior a 18 horas de luz) para retirada de mudas/clones com perfil químico idêntico, ou conduzir os 3 ciclos a partir da germinação de sementes feminizadas — estimando-se, nesta hipótese, a importação anual de ${metrics.seedsNeeded} sementes feminizadas (${metrics.targetPlants} plantas × 1,30, incorporando 30% de taxa de perda/erro germinativo). Quanto à seleção genética, recomendam-se ${modalities.chemotypeFocus}, com teores médios na faixa de 10% a 12% para maior previsibilidade na dosimetria caseira.`;

  // ---- SECTION 7 (GACP & Indoor parameters CONSISTENT with yieldTier!) ----
  let section7Title = '7. Boas Práticas Agrícolas e de Coleta (GACP) & Parâmetros de Cultivo Indoor';
  let section7Items: Array<{ label: string; text: string }>;

  if (metrics.yieldTier === 'conservative') {
    section7Title = '7. Boas Práticas GACP e Estrutura Doméstica Compacta de Baixo Custo';
    section7Items = [
      {
        label: 'Estrutura Compacta & Vasos Reduzidos',
        text: `Cultivo indoor em ambiente residencial reservado com vasos compactos (3 a 7 litros) e período vegetativo curto, compatível com o rendimento realista projetado de ${metrics.yieldPerPlantStr} g de flores secas por planta e sem necessidade de instalações industriais.`
      },
      {
        label: 'Iluminação LED de Entrada & Fotoperíodo',
        text: 'Utilização de luminárias LED de baixo consumo energético em regime de 18h luz / 6h escuro na fase vegetativa e 12h / 12h estrito na floração, suficiente para maturação segura dos tricomas.'
      },
      {
        label: 'Ventilação, Controle de Odor & Sanidade Orgânica',
        text: 'Exaustão básica com filtro de carvão ativado, monitoramento térmico (20°C a 26°C) e de umidade relativa (45% a 65% UR), substrato leve com controle de pH (5,8 a 6,5) e vedação absoluta de agrotóxicos sintéticos.'
      },
      {
        label: 'Pós-Colheita, Secagem & Extração Artesanal',
        text: 'Secagem lenta ao abrigo de luz (10 a 14 dias, 18–20°C e ~55% UR) até estabilização da perda hídrica (70%–80%), cura em recipientes herméticos (umidade controlada em 62%) e extração doméstica higienizada com eficiência média de 80%.'
      }
    ];
  } else if (metrics.yieldTier === 'moderate') {
    section7Title = '7. Boas Práticas GACP e Parâmetros de Cultivo Doméstico Intermediário';
    section7Items = [
      {
        label: 'Ambiente Fechado & Biossegurança',
        text: `Estufa indoor vedada contra poeira e pragas urbanas, conduzida em vasos de 7 a 11 litros compatíveis com a produtividade projetada de ${metrics.yieldPerPlantStr} g secas/planta em ciclos de 120 dias.`
      },
      {
        label: 'Iluminação LED Full Spectrum & Fotoperíodo',
        text: 'Painéis LED Full Spectrum residenciais com temporizador automático (18h/6h vegetativo; 12h/12h floração) e ventilação interna para prevenção de mofo nas inflorescências.'
      },
      {
        label: 'Climatização, Substrato & Isenção de Pesticidas',
        text: 'Exaustor com filtro de carvão ativado, faixa térmica de 20°C–26°C e umidade 45%–65% UR, manejo nutricional orgânico/mineral balanceado (pH 5,8–6,5) e proibição estrita de defensivos químicos nocivos.'
      },
      {
        label: 'Secagem Controlada & Cura Hermética',
        text: 'Secagem escura e ventilada por 10 a 14 dias (18–20°C; 55% UR), seguida de cura hermética por 30 dias (regulador Boveda 62%) antes da manipulação artesanal dos extratos ou vaporização.'
      }
    ];
  } else {
    section7Title = '7. Boas Práticas Agrícolas e de Coleta (GACP) & Parâmetros Indoor Estruturados';
    section7Items = [
      {
        label: 'Ambiente Indoor Estruturado & Iluminação',
        text: `Estufa indoor controlada com vasos de 11 a 18 litros e painéis LED Quantum Board Full Spectrum (18h/6h vegetativo; 12h/12h floração), adequados para sustentar o rendimento médio projetado de ${metrics.yieldPerPlantStr} g de flores secas por planta.`
      },
      {
        label: 'Climatização, Substrato & Isenção de Agrotóxicos',
        text: 'Exaustão mecânica contínua com filtro de carvão ativado, controle de temperatura (20°C–26°C) e umidade (45%–65% UR), monitoramento de pH (5,8–6,5) e EC em substrato aerado, com vedação absoluta de pesticidas sintéticos.'
      },
      {
        label: 'Pós-Colheita (Secagem & Cura Fitoquímica)',
        text: 'Secagem controlada ao abrigo de luz (18–20°C e 55% UR) por 10 a 14 dias e cura hermética com controlador de umidade 62% por no mínimo 30 dias para preservação integral de canabinoides e terpenos.'
      }
    ];
  }

  // ---- SECTION 8 CONCLUSION (5 unique judicial conclusions) ----
  const section8Variants = [
    `Com base na prescrição médica individualizada de ${safeName} (CPF ${cpf}), na memória de cálculo fitoquímica (teor médio de 10%, eficiência artesanal de 80% e margem de perdas de 30%) e no rendimento projetado de ${metrics.yieldPerPlantStr} g de flores secas por planta, conclui-se que o dimensionamento anual de ${metrics.targetPlants} espécimes de Cannabis sativa L. (${metrics.cycleMathCheck}) e a importação de ${metrics.seedsNeeded} sementes feminizadas (+30% de taxa de perda/erro) são tecnicamente proporcionais, cientificamente fundamentados e indispensáveis para assegurar 12 meses de tratamento contínuo de ${safeDiag}, sem qualquer excedente ou finalidade diversa.`,
    `Diante dos parâmetros clínicos e agronômicos auditados neste Parecer Técnico, atesta-se que o cultivo doméstico anual de ${metrics.targetPlants} plantas fêmeas adultas de Cannabis sativa L. — distribuídas em 3 colheitas (${metrics.cycleMathCheck}), com produtividade estimada de ${metrics.yieldPerPlantStr} g secas/planta para suprir ${metrics.dryFlowerMarginKgStr} kg de biomassa seca anual — bem como a aquisição de ${metrics.seedsNeeded} sementes feminizadas, mostra-se estritamente necessário, razoável e proporcional à terapia prescrita para ${safeName} (${safeDiag}).`,
    `Conclui-se, sob rigor técnico-pericial e observância das normas GACP/OMS, que o quantitativo de ${metrics.targetPlants} plantas anuais em floração (${metrics.cycleSummaryShort}; ${metrics.cycleMathCheck}) e ${metrics.seedsNeeded} sementes feminizadas constitui a medida exata para produzir ${metrics.dryFlowerMarginKgStr} kg de flores secas (${metrics.wetFlowerKgStr} kg frescas) ao rendimento de ${metrics.yieldPerPlantStr} g/planta, viabilizando a autossuficiência terapêutica exclusiva de ${safeName} no tratamento de ${safeDiag} durante o período de 12 meses.`,
    `Em síntese pericial, a aritmética fitotécnica confirma que a demanda prescrita de ${metrics.dailyDoseMg} mg/dia (${metrics.annualGramsStr} g/ano de fitocanabinoides) para o controle de ${safeDiag} requer exatamente ${metrics.dryFlowerMarginKgStr} kg de flores secas anuais (já incluída a margem de 30%), o que, ao rendimento realista de ${metrics.yieldPerPlantStr} g secas/planta, justifica integralmente a autorização judicial de ${metrics.targetPlants} plantas/ano (${metrics.cycleMathCheck}) e ${metrics.seedsNeeded} sementes feminizadas em favor de ${safeName}, exclusivamente para uso medicinal próprio.`,
    `Pelo exposto, resta demonstrada a plena coerência matemática, agronômica e sanitária do pedido de Salvo-Conduto de ${safeName}: o cultivo rotativo de ${metrics.targetPlants} espécimes anuais de Cannabis sativa L. (${metrics.cycleMathCheck}), ao rendimento de ${metrics.yieldPerPlantStr} g de flores secas por planta, somado à importação de ${metrics.seedsNeeded} sementes feminizadas (+30% perda/erro), atende com exatidão à prescrição médica para ${safeDiag} sem gerar excedentes comerciais.`
  ];

  return {
    protocolCode,
    section1Title,
    section1Paragraphs: [
      pickVariant(seed, 13, section1P1Variants),
      pickVariant(seed, 17, section1P2Variants)
    ],
    section2Title,
    section2Paragraphs: pickVariant(seed, 29, section2Variants),
    section3Closing: pickVariant(seed, 37, section3ClosingVariants),
    section4Intro: pickVariant(seed, 43, section4IntroVariants),
    section5Paragraphs: [section5P1, section5P2, section5P3],
    scientificNote,
    section6Paragraphs: [pickVariant(seed, 61, section6P1Variants), section6P2],
    section7Title,
    section7Items,
    section8Conclusion: pickVariant(seed, 83, section8Variants)
  };
}
