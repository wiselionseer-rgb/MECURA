import {
  SERVICE_BY_ID,
  ServiceCategory,
  ServiceId,
  calculateServicesTotal,
  getEffectiveServicePrice
} from '../data/servicesCatalog';

export const COMPLETE_PLAN_COMMISSION_CAP = 249.9;
export const LEGACY_COMPLETE_PLAN_GROSS = 399.9;
export const PSYCHOLOGIST_SERVICE_PRICE = 150.0;

/**
 * Apenas serviços de Medicina e Engenharia Agronômica geram comissão de parceiro.
 * Serviços de Psicologia (e Farmácia) não entram na base de comissão.
 */
export function isCommissionEligibleCategory(category: ServiceCategory): boolean {
  return category === 'medicina' || category === 'agronomia';
}

export function isCommissionEligibleServiceId(serviceId: string): boolean {
  const item = SERVICE_BY_ID[serviceId as ServiceId];
  if (!item) return false;
  return isCommissionEligibleCategory(item.category);
}

/**
 * Checks whether a sale corresponds to the legacy Complete VIP package (Doctor + Psychologist).
 */
export function isCompletePackagePlan(opts: {
  planKey?: string;
  planName?: string;
  price?: number;
}): boolean {
  const key = (opts.planKey || '').trim().toLowerCase();
  if (key === 'complete' || key === 'completo' || key === '360') {
    return true;
  }

  const name = (opts.planName || '').trim().toLowerCase();
  if (
    name.includes('plano completo') ||
    name.includes('completo 360') ||
    name.includes('completo vip') ||
    name.includes('multidisciplinar') ||
    ((name.includes('médico') || name.includes('medico')) && name.includes('psic'))
  ) {
    return true;
  }

  return false;
}

/**
 * Attempts to infer individual ServiceIds from a formatted summary / plan name
 * when legacy logs don't carry an explicit `selectedServiceIds` array.
 */
export function inferServiceIdsFromPlanName(planName?: string, planKey?: string): ServiceId[] {
  const key = (planKey || '').trim().toLowerCase();
  const name = (planName || '').trim().toLowerCase();
  const ids: ServiceId[] = [];

  if (key === 'psychologist' || key === 'psicologo') {
    return ['psicologo_acompanhamento'];
  }

  if (!name) return ids;

  const hasPsych =
    name.includes('psicólogo') ||
    name.includes('psicologo') ||
    name.includes('psicologia') ||
    name.includes('telepsicologia') ||
    name.includes('marco antônio') ||
    name.includes('marco antonio');

  const hasAgron =
    name.includes('agronômico') ||
    name.includes('agronomico') ||
    name.includes('agronomia') ||
    name.includes('crea');

  const hasEvolutivo = name.includes('evolutivo');
  const hasPsicomotor = name.includes('psicomotor');
  const hasEssencial =
    name.includes('consulta médica inicial') ||
    name.includes('consulta medica inicial') ||
    (name.includes('laudo inicial') && !hasEvolutivo) ||
    name === 'essencial' ||
    name === 'consulta essencial';

  const hasPharmQuant =
    name.includes('quantitativo') ||
    (name.includes('laudo técnico') && name.includes('farmac')) ||
    (name.includes('laudo tecnico') && name.includes('farmac'));
  const hasPharmFollow =
    !hasPharmQuant &&
    (name.includes('farmacêutico') || name.includes('farmaceutico') || name.includes('farmácia') || name.includes('farmacia'));

  if (hasEssencial) ids.push('consulta_essencial');
  if (hasEvolutivo) ids.push('consulta_evolutivo');
  if (hasPsicomotor) ids.push('consulta_psicomotor');
  if (hasPsych) ids.push('psicologo_acompanhamento');
  if (hasAgron) ids.push('laudo_agronomico');
  if (hasPharmQuant) ids.push('farmaceutico_laudo_tecnico');
  if (hasPharmFollow) ids.push('farmaceutico_acompanhamento');

  return ids;
}

export interface AffiliateCommissionInput {
  /** Valor líquido efetivamente pago pelo paciente já com o desconto do cupom */
  paidPrice: number;
  /** Percentual de comissão do cupom/parceiro (0-100) */
  commissionPercentage: number;
  /** IDs dos serviços selecionados no checkout (preferencial) */
  selectedServiceIds?: string[];
  planKey?: string;
  planName?: string;
  /** Valor bruto antes do desconto (opcional, ajuda em vendas antigas) */
  originalPrice?: number;
  /** Valor de desconto aplicado em R$ (opcional) */
  discountApplied?: number;
  /** Percentual de desconto do cupom (opcional, fallback para registros antigos) */
  discountPercent?: number;
}

export interface AffiliateCommissionResult {
  /** Base líquida elegível (já com desconto, apenas Médico e Eng. Agrônomo) */
  baseAmount: number;
  /** Valor final da comissão em R$ */
  commissionValue: number;
  /** Indica se houve exclusão de serviços sem comissão (Psicólogo / Farmacêutico) */
  hasExcludedServices: boolean;
  /** Alias retrocompatível para telas que verificam se a base foi reduzida */
  isCappedToVipBase: boolean;
  /** Motivo legível quando parte ou total da compra não gera comissão */
  exclusionNote?: string;
}

function round2(v: number): number {
  return Math.round(Math.max(0, v) * 100) / 100;
}

/**
 * Calcula a base monetária líquida sobre a qual incide a comissão do parceiro:
 * 1. Sempre em cima do valor líquido já com desconto (`paidPrice`).
 * 2. Apenas serviços de Medicina e Engenharia Agronômica entram na base.
 *    Psicólogo (e Farmácia) são excluídos — inclusive em compras combinadas.
 */
export function resolveCommissionBase(opts: Omit<AffiliateCommissionInput, 'commissionPercentage'>): {
  baseAmount: number;
  hasExcludedServices: boolean;
  exclusionNote?: string;
} {
  let netPaid = Math.max(0, Number(opts.paidPrice || 0));
  const orig = Number(opts.originalPrice || 0);
  const discApplied = Number(opts.discountApplied || 0);

  // Salvaguarda caso algum registro tenha salvo o valor cheio em `price` junto de `discountApplied > 0`
  if (orig > 0 && discApplied > 0 && netPaid >= orig - 0.01) {
    netPaid = Math.max(0, orig - discApplied);
  }
  netPaid = round2(netPaid);

  if (netPaid <= 0) {
    return { baseAmount: 0, hasExcludedServices: false };
  }

  // 1. Caminho exato: `selectedServiceIds` salvos na venda
  const rawIds = Array.isArray(opts.selectedServiceIds)
    ? opts.selectedServiceIds.filter((id): id is ServiceId => Boolean(SERVICE_BY_ID[id as ServiceId]))
    : [];
  const uniqueIds = Array.from(new Set(rawIds));

  if (uniqueIds.length > 0) {
    const catalogTotal = calculateServicesTotal(uniqueIds);
    const eligibleCatalogTotal = uniqueIds.reduce((sum, id) => {
      if (!isCommissionEligibleServiceId(id)) return sum;
      return sum + getEffectiveServicePrice(id, uniqueIds);
    }, 0);

    const hasPsych = uniqueIds.includes('psicologo_acompanhamento');
    const hasExcluded = eligibleCatalogTotal < catalogTotal - 0.005;
    const baseAmount =
      catalogTotal > 0 ? round2(netPaid * (eligibleCatalogTotal / catalogTotal)) : 0;

    let exclusionNote: string | undefined;
    if (hasExcluded) {
      if (baseAmount <= 0) {
        exclusionNote = hasPsych
          ? 'Sem comissão (Psicólogo)'
          : 'Sem comissão (apenas Médico e Eng. Agrônomo)';
      } else {
        exclusionNote = hasPsych
          ? 'Sem parcela do Psicólogo'
          : 'Apenas Médico e Eng. Agrônomo';
      }
    }

    return { baseAmount, hasExcludedServices: hasExcluded, exclusionNote };
  }

  // 2. Fallback por nome/chave do plano (vendas antigas sem selectedServiceIds)
  const key = (opts.planKey || '').trim().toLowerCase();
  const name = (opts.planName || '').trim().toLowerCase();

  const mentionsDoctorOrAgron =
    name.includes('médic') ||
    name.includes('medic') ||
    name.includes('consulta') ||
    name.includes('evolutivo') ||
    name.includes('psicomotor') ||
    name.includes('essencial') ||
    name.includes('vip') ||
    name.includes('premium') ||
    name.includes('agron') ||
    name.includes('crea') ||
    name.includes('completo') ||
    name.includes('360') ||
    name.includes('multidisciplinar');

  const mentionsPsych =
    key === 'psychologist' ||
    key === 'psicologo' ||
    name.includes('psicólogo') ||
    name.includes('psicologo') ||
    name.includes('psicologia') ||
    name.includes('telepsicologia') ||
    name.includes('marco antônio') ||
    name.includes('marco antonio');

  const mentionsPharm =
    name.includes('farmacêutico') ||
    name.includes('farmaceutico') ||
    name.includes('farmácia') ||
    name.includes('farmacia');

  // 2a. Compra exclusiva de Psicólogo
  if (
    key === 'psychologist' ||
    key === 'psicologo' ||
    (mentionsPsych && !mentionsDoctorOrAgron && !mentionsPharm)
  ) {
    return {
      baseAmount: 0,
      hasExcludedServices: true,
      exclusionNote: 'Sem comissão (Psicólogo)'
    };
  }

  // 2b. Compra exclusiva de Farmacêutico
  if (mentionsPharm && !mentionsDoctorOrAgron) {
    return {
      baseAmount: 0,
      hasExcludedServices: true,
      exclusionNote: 'Sem comissão (apenas Médico e Eng. Agrônomo)'
    };
  }

  // 2c. Tenta inferir múltiplos serviços do resumo do plano (ex: "Consulta + ... + Psicólogo + Laudo Agronômico")
  const inferredIds = inferServiceIdsFromPlanName(opts.planName, opts.planKey);
  if (
    inferredIds.length >= 2 ||
    (inferredIds.length === 1 && !isCommissionEligibleServiceId(inferredIds[0]))
  ) {
    const catalogTotal = calculateServicesTotal(inferredIds);
    const eligibleCatalogTotal = inferredIds.reduce((sum, id) => {
      if (!isCommissionEligibleServiceId(id)) return sum;
      return sum + getEffectiveServicePrice(id, inferredIds);
    }, 0);
    const hasPsych = inferredIds.includes('psicologo_acompanhamento');
    const hasExcluded = eligibleCatalogTotal < catalogTotal - 0.005;
    const baseAmount =
      catalogTotal > 0 ? round2(netPaid * (eligibleCatalogTotal / catalogTotal)) : 0;

    return {
      baseAmount,
      hasExcludedServices: hasExcluded,
      exclusionNote: hasExcluded
        ? baseAmount <= 0
          ? hasPsych
            ? 'Sem comissão (Psicólogo)'
            : 'Sem comissão (apenas Médico e Eng. Agrônomo)'
          : hasPsych
            ? 'Sem parcela do Psicólogo'
            : 'Apenas Médico e Eng. Agrônomo'
        : undefined
    };
  }

  // 2d. Pacote Completo legado (Médico + Psicólogo) sem lista de serviços detalhada
  if (isCompletePackagePlan({ planKey: opts.planKey, planName: opts.planName, price: netPaid })) {
    let baseAmount = 0;
    if (orig > PSYCHOLOGIST_SERVICE_PRICE) {
      const eligibleGross = Math.max(0, orig - PSYCHOLOGIST_SERVICE_PRICE);
      baseAmount = round2(netPaid * (eligibleGross / orig));
    } else if (netPaid > 250) {
      // Pacote completo legado R$ 399,90 (R$ 249,90 Médico + R$ 150,00 Psicólogo), mantendo o desconto proporcional
      baseAmount = round2(netPaid * (COMPLETE_PLAN_COMMISSION_CAP / LEGACY_COMPLETE_PLAN_GROSS));
    } else {
      const discPct = Math.max(0, Math.min(100, Number(opts.discountPercent || 0)));
      const netPsychPortion = PSYCHOLOGIST_SERVICE_PRICE * (1 - discPct / 100);
      baseAmount = round2(Math.max(0, netPaid - netPsychPortion));
    }

    return {
      baseAmount,
      hasExcludedServices: true,
      exclusionNote: baseAmount <= 0 ? 'Sem comissão (Psicólogo)' : 'Sem parcela do Psicólogo'
    };
  }

  // 3. Serviço 100% elegível (Médico ou Eng. Agrônomo) — base é o valor líquido pago já com desconto
  return { baseAmount: netPaid, hasExcludedServices: false };
}

export function getCommissionBaseAmount(opts: Omit<AffiliateCommissionInput, 'commissionPercentage'>): number {
  return resolveCommissionBase(opts).baseAmount;
}

export function calculateAffiliateCommission(opts: AffiliateCommissionInput): AffiliateCommissionResult {
  const pct = Math.max(0, Number(opts.commissionPercentage || 0));
  const { baseAmount, hasExcludedServices, exclusionNote } = resolveCommissionBase(opts);
  const commissionValue =
    pct > 0 && baseAmount > 0 ? round2((baseAmount * pct) / 100) : 0;

  return {
    baseAmount,
    commissionValue,
    hasExcludedServices,
    isCappedToVipBase: hasExcludedServices,
    exclusionNote
  };
}
