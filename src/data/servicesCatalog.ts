/**
 * Catálogo Oficial de Serviços Individuais — Instituto Mecura
 * Sem pacotes obrigatórios: cada serviço é selecionado individualmente pelo paciente.
 * Em conformidade com CFM (2.314/2022 & 2.336/2023), CFP (010/2005, 09/2024 & 06/2019),
 * CONFEA/CREA (Lei 5.194/1966 & Lei 6.496/1977) e CFF/CRF (Resolução CFF nº 585/2013).
 */

export type ServiceId =
  | 'consulta_essencial'
  | 'consulta_evolutivo'
  | 'consulta_psicomotor'
  | 'psicologo_acompanhamento'
  | 'laudo_agronomico'
  | 'farmaceutico_acompanhamento'
  | 'farmaceutico_laudo_tecnico';

export type ServiceCategory = 'medicina' | 'psicologia' | 'agronomia' | 'farmacia';

export interface ServiceComplementarySection {
  title: string;
  items: string[];
}

export interface IndividualServiceItem {
  id: ServiceId;
  category: ServiceCategory;
  categoryLabel: string;
  name: string;
  shortName: string;
  subtitle: string;
  description: string;
  price: number;
  priceNote?: string;
  badges?: string[];
  returnPolicy?: string;
  professionalName: string;
  professionalRole: string;
  councilRegistration: string;
  avatarUrl: string;
  avatarImgClass?: string;
  avatarBgClass?: string;
  highlights: string[];
  complementarySections?: ServiceComplementarySection[];
  complianceNote: string;
  includesDoctor?: boolean;
  includesPsychologist?: boolean;
  includesAgronomist?: boolean;
  includesPharmacist?: boolean;
}

export const SERVICE_CATEGORIES: Array<{
  id: ServiceCategory;
  label: string;
  councilBadge: string;
  accentColor: 'neon' | 'purple' | 'emerald' | 'cyan';
}> = [
  {
    id: 'medicina',
    label: 'Medicina (Teleconsulta)',
    councilBadge: 'CFM • CRM/MT 17259',
    accentColor: 'neon'
  },
  {
    id: 'psicologia',
    label: 'Psicologia Clínica',
    councilBadge: 'CFP • CRP 08/49215',
    accentColor: 'purple'
  },
  {
    id: 'agronomia',
    label: 'Engenharia Agronômica',
    councilBadge: 'CREA-BA • ART',
    accentColor: 'emerald'
  },
  {
    id: 'farmacia',
    label: 'Farmácia Clínica',
    councilBadge: 'CRF-SP • 126082',
    accentColor: 'cyan'
  }
];

export const INDIVIDUAL_SERVICES: IndividualServiceItem[] = [
  {
    id: 'consulta_essencial',
    category: 'medicina',
    categoryLabel: 'Medicina',
    name: 'Consulta Médica Inicial',
    shortName: 'Consulta + Receitas + Laudo Inicial',
    subtitle: 'Receita Nacional e Importada, Laudo Inicial e Orientação ANVISA',
    description:
      'Avaliação médica individual por telemedicina com anamnese completa do histórico clínico do paciente. Havendo indicação médica, inclui emissão de receita nacional, receita importada ICP-Brasil, laudo médico inicial circunstanciado e orientação para o processo de liberação na ANVISA.',
    price: 49.9,
    priceNote: 'Valor individual',
    badges: ['Receita Nac. + Imp.', 'Laudo Inicial', 'Liberação ANVISA'],
    professionalName: 'Dr. Guilherme Taveira Dias',
    professionalRole: 'Médico — Clínico Geral',
    councilRegistration: 'CRM/MT 17259',
    avatarUrl: '/doctor-avatar.png',
    avatarImgClass: 'object-cover object-top scale-105',
    avatarBgClass: 'bg-[#050806]',
    highlights: [
      'Teleconsulta médica individualizada com análise completa da anamnese',
      'Receita Nacional (Associações) e Importada (EUA) ICP-Brasil (se indicadas)',
      'Laudo médico inicial circunstanciado com assinatura digital (se indicado)',
      'Orientação e suporte passo a passo para solicitação de liberação na ANVISA'
    ],
    complementarySections: [
      {
        title: 'Documentação & Assinatura Digital',
        items: [
          'Receita digital assinada com certificado ICP-Brasil, válida em todo o território nacional e para importação (RDC 660/2022).',
          'Laudo médico inicial detalhando histórico clínico, hipóteses diagnósticas e fundamentação terapêutica (quando indicado).',
          'Acesso imediato aos documentos em PDF diretamente no painel do paciente após a consulta.'
        ]
      },
      {
        title: 'Liberação ANVISA & Suporte Pós-Consulta',
        items: [
          'Orientação completa para cadastro e autorização excepcional de importação no portal Gov.br / ANVISA.',
          'Liberação da aba Farmácia no aplicativo com os itens prescritos e contato direto com nosso Farmacêutico Clínico.'
        ]
      }
    ],
    complianceNote:
      'Prescrições e laudos dependem exclusivamente da avaliação clínica (Resolução CFM nº 2.314/2022).',
    includesDoctor: true
  },
  {
    id: 'consulta_evolutivo',
    category: 'medicina',
    categoryLabel: 'Medicina',
    name: 'Consulta Médica + Laudo Evolutivo',
    shortName: 'Consulta + Receitas + Laudo Inicial/Evolutivo + Retorno',
    subtitle: 'Receita Nacional e Importada, Laudo Inicial, Laudo Evolutivo, ANVISA e Retorno',
    description:
      'Teleconsulta médica completa voltada para início ou continuidade estruturada do cuidado, contemplando avaliação aprofundada, retorno médico de acompanhamento, emissão de receita nacional e internacional/importada, laudo inicial, laudo evolutivo e suporte para liberação na ANVISA mediante indicação clínica.',
    price: 100.0,
    priceNote: 'Valor individual',
    badges: ['Retorno Incluso', 'Receita Nac. + Imp.', 'Laudo Evolutivo', 'Liberação ANVISA'],
    returnPolicy:
      'Inclui Retorno Médico de acompanhamento para revisão da resposta terapêutica, ajustes posológicos e atualização documental (conforme avaliação clínica).',
    professionalName: 'Dr. Guilherme Taveira Dias',
    professionalRole: 'Médico — Clínico Geral',
    councilRegistration: 'CRM/MT 17259',
    avatarUrl: '/doctor-avatar.png',
    avatarImgClass: 'object-cover object-top scale-105',
    avatarBgClass: 'bg-[#050806]',
    highlights: [
      'Teleconsulta médica individualizada + Retorno médico de acompanhamento incluso',
      'Receita Nacional e Importada / Internacional ICP-Brasil (se indicadas)',
      'Laudo inicial e Laudo evolutivo circunstanciado (se indicados)',
      'Suporte completo para solicitação e liberação da ANVISA (RDC 660/2022)'
    ],
    complementarySections: [
      {
        title: 'O que contempla o Laudo Evolutivo',
        items: [
          'Relatório médico longitudinal descrevendo histórico prévio, evolução clínica, resposta aos protocolos e justificativa técnica (se indicado).',
          'Emissão conjunta do Laudo Inicial + Laudo Evolutivo em PDF oficial com validação digital ICP-Brasil.',
          'Receita nacional (associações brasileiras) e receita importada/internacional no mesmo atendimento, quando clinicamente indicadas.'
        ]
      },
      {
        title: 'Retorno Médico & Liberação ANVISA',
        items: [
          'Retorno médico incluso para acompanhar adaptação, tolerabilidade e eventuais ajustes de dose com segurança.',
          'Orientação prática para protocolo e liberação de importação junto à ANVISA (RDC 660/2022).',
          'Possibilidade de adicionar o Laudo Psicomotor (+ R$ 80,00) no mesmo atendimento (total combinado de R$ 180,00).'
        ]
      }
    ],
    complianceNote:
      'Emissão condicionada aos achados clínicos e à autonomia profissional médica (CFM).',
    includesDoctor: true
  },
  {
    id: 'consulta_psicomotor',
    category: 'medicina',
    categoryLabel: 'Medicina',
    name: 'Laudo Psicomotor',
    shortName: 'Laudo Psicomotor',
    subtitle: 'Avaliação Clínica Psicomotora — R$ 120,00 avulso (+ R$ 80,00 com Consulta de R$ 100)',
    description:
      'Avaliação clínica especializada voltada ao exame direcionado à integridade funcional, coordenação, atenção e capacidade psicomotora. Valor individual avulso de R$ 120,00, ou adicionado por + R$ 80,00 junto à Consulta Médica + Laudo Evolutivo (R$ 100,00 + R$ 80,00 = R$ 180,00, incluindo receitas nacional e importada, suporte ANVISA e retorno médico).',
    price: 120.0,
    priceNote: 'Valor individual',
    badges: ['Exame Psicomotor', '+R$ 80 na Consulta R$ 100', 'Integra ANVISA & Retorno'],
    returnPolicy:
      'Avulso por R$ 120,00 ou integrado à consulta de R$ 100,00 por + R$ 80,00 (total R$ 180,00 com receitas nacional e importada, orientação ANVISA e retorno médico).',
    professionalName: 'Dr. Guilherme Taveira Dias',
    professionalRole: 'Médico — Clínico Geral',
    councilRegistration: 'CRM/MT 17259',
    avatarUrl: '/doctor-avatar.png',
    avatarImgClass: 'object-cover object-top scale-105',
    avatarBgClass: 'bg-[#050806]',
    highlights: [
      'Avaliação clínica direcionada à funcionalidade e integridade psicomotora',
      'Laudo psicomotor fundamentado com assinatura digital ICP-Brasil (se indicado)',
      'Integrado às Receitas Nacional e Importada ICP-Brasil (quando combinado à consulta)',
      'Suporte à liberação da ANVISA e retorno de acompanhamento junto à Consulta de R$ 100,00'
    ],
    complementarySections: [
      {
        title: 'Escopo Técnico do Laudo Psicomotor',
        items: [
          'Avaliação médica estruturada de reflexos cognitivos, atenção, equilíbrio, coordenação motora e impactos nas atividades diárias.',
          'Emissão de documento técnico fundamentado com registro CRM/MT 17259 e certificação ICP-Brasil (condicionado aos achados clínicos).'
        ]
      },
      {
        title: 'Valor Avulso ou Combinado com Consulta',
        items: [
          'Contratado individualmente (avulso): R$ 120,00.',
          'Adicionado junto à Consulta Médica + Laudo Evolutivo (R$ 100,00): + R$ 80,00 (total combinado de R$ 180,00 com Retorno + Receitas Nac./Imp. + Orientação ANVISA).'
        ]
      }
    ],
    complianceNote:
      'Avaliação técnica independente sem garantia prévia de resultado ou prescrição (CFM).',
    includesDoctor: true
  },
  {
    id: 'psicologo_acompanhamento',
    category: 'psicologia',
    categoryLabel: 'Psicologia',
    name: 'Psicólogo + Laudo de Acompanhamento',
    shortName: 'Psicólogo + Laudo de Acompanhamento',
    subtitle: 'Telepsicologia Clínica Individual + Laudo/Relatório de Acompanhamento',
    description:
      'Sessão de avaliação e escuta clínica por telepsicologia com psicólogo habilitado no CRP, incluindo avaliação emocional estruturada e emissão de laudo ou relatório de acompanhamento psicológico conforme os achados clínicos e diretrizes da Resolução CFP nº 06/2019.',
    price: 150.0,
    priceNote: 'Valor individual',
    badges: ['Telepsicologia CFP', 'Laudo CFP 06/2019', 'Sigilo Ético'],
    professionalName: 'Marco Antônio Boastik',
    professionalRole: 'Psicólogo Clínico',
    councilRegistration: 'CRP 08/49215',
    avatarUrl: '/pscologo.jpeg',
    avatarImgClass: 'object-cover object-top scale-105',
    avatarBgClass: 'bg-[#0A0812]',
    highlights: [
      'Sessão individual de avaliação clínica por telepsicologia segura (e-Psi)',
      'Análise emocional, rotina, sono, estresse e impacto funcional no dia a dia',
      'Laudo ou relatório de acompanhamento conforme Resolução CFP nº 06/2019 (se indicado)',
      'Atendimento sigiloso e integrado ao prontuário no aplicativo'
    ],
    complementarySections: [
      {
        title: 'Como funciona o Atendimento Psicológico',
        items: [
          'Atendimento remoto em sala privada no próprio app, com proteção de dados e sigilo profissional previsto no Código de Ética (CFP nº 010/2005).',
          'Escuta qualificada focada em fatores emocionais, ansiedade, manejo de dor, qualidade do sono e adesão ao cuidado.'
        ]
      },
      {
        title: 'Documentação Psicológica',
        items: [
          'Emissão de relatório ou laudo psicológico fundamentado nos achados da sessão, assinado por Marco Antônio Boastik (CRP 08/49215).',
          'Atuação independente da prescrição médica, podendo ser contratado de forma avulsa ou em conjunto com a teleconsulta médica.'
        ]
      }
    ],
    complianceNote:
      'A emissão de documento psicológico depende dos achados da avaliação clínica (Resoluções CFP nº 09/2024 e nº 06/2019). Não inclui prescrição médica.',
    includesPsychologist: true
  },
  {
    id: 'laudo_agronomico',
    category: 'agronomia',
    categoryLabel: 'Agronomia',
    name: 'Laudo Agronômico',
    shortName: 'Laudo Agronômico (CREA)',
    subtitle: 'Parecer Técnico Agronômico com Previsão de ART (CONFEA/CREA)',
    description:
      'Estudo e parecer técnico-agronômico elaborado privativamente por Engenheiro Agrônomo legalmente habilitado, com dimensionamento botânico técnico vinculado à prescrição médica vigente e previsão de recolhimento de ART conforme Lei nº 6.496/1977.',
    price: 170.0,
    priceNote: 'Valor individual',
    badges: ['CREA-BA Oficial', 'Previsão de ART', 'Dimensionamento Técnico'],
    professionalName: 'Wilian Dalenogare Pereira',
    professionalRole: 'Engenheiro Agrônomo',
    councilRegistration: 'CREA-BA Nº 052193520-2',
    avatarUrl: '/assets/aistudio/Homem_de_camisa_branca_e__culos_escuros_fbd9aad1.png',
    avatarImgClass: 'object-cover object-top scale-105',
    avatarBgClass: 'bg-gradient-to-b from-slate-200 to-slate-300',
    highlights: [
      'Parecer técnico elaborado e assinado por Engenheiro Agrônomo (CREA-BA 052193520-2)',
      'Cálculo e dimensionamento técnico-agronômico baseado em prescrição médica prévia',
      'Previsto recolhimento de ART — Anotação de Responsabilidade Técnica (Lei nº 6.496/1977)',
      'Entrega em PDF técnico estruturado com fundamentação agronômica completa'
    ],
    complementarySections: [
      {
        title: 'O que contempla o Laudo Técnico',
        items: [
          'Estimativa técnica de demanda botânica e produtividade anual compatível com a posologia prescrita pelo médico.',
          'Parâmetros agronômicos de ciclo, rendimento e metodologia técnica conforme atribuição privativa da Lei nº 5.194/1966.'
        ]
      },
      {
        title: 'Requisitos & Limites Regulatórios',
        items: [
          'Requer prescrição médica prévia contendo a posologia diária para base do cálculo técnico.',
          'Documento estritamente técnico-agronômico: não substitui decisão judicial nem configura licença ou autorização de cultivo.'
        ]
      }
    ],
    complianceNote:
      'Documento estritamente técnico-agronômico. Não substitui decisão judicial nem constitui licença ou autorização de cultivo.',
    includesAgronomist: true
  },
  {
    id: 'farmaceutico_acompanhamento',
    category: 'farmacia',
    categoryLabel: 'Farmácia Clínica',
    name: 'Farmacêutico Especialista — Acompanhamento Exclusivo',
    shortName: 'Farmacêutico — Acompanhamento Terapêutico',
    subtitle: 'Acompanhamento Farmacoterapêutico Exclusivo, Titulação e Segurança Posológica',
    description:
      'Acompanhamento farmacoterapêutico individualizado conduzido por André Vilela (CRF-SP 126082), voltado à revisão de interações medicamentosas, orientação prática de administração, segurança posológica e monitoramento contínuo da evolução do tratamento.',
    price: 165.0,
    priceNote: 'Valor individual',
    badges: ['CRF-SP 126082', 'Acompanhamento Exclusivo', 'Revisão de Interações'],
    professionalName: 'André Vilela',
    professionalRole: 'Farmacêutico Clínico',
    councilRegistration: 'CRF-SP 126082',
    avatarUrl: '/assets/aistudio/farmacann_andre_DJDFzOwObgC_0f5018fa.jpg',
    avatarImgClass: 'object-cover object-[18%_16%] scale-125',
    avatarBgClass: 'bg-[#0A131A]',
    highlights: [
      'Acompanhamento farmacoterapêutico exclusivo com André Vilela (CRF-SP 126082)',
      'Análise de interações medicamentosas com remédios de uso contínuo',
      'Orientação prática de administração, horários, titulação e adesão terapêutica',
      'Suporte dedicado para tirar dúvidas sobre formulações nacionais e importadas'
    ],
    complementarySections: [
      {
        title: 'Cuidado Farmacêutico Personalizado',
        items: [
          'Revisão detalhada dos medicamentos em uso atual para minimizar riscos de interação (citocromo P450 e efeitos aditivos).',
          'Orientação sobre conservação, diluição, contagem de gotas, via sublingual e registro de evolução de sintomas.'
        ]
      },
      {
        title: 'Suporte na Escolha & Aquisição',
        items: [
          'Esclarecimento técnico sobre certificados de análise (COA), concentrações (CBD, THC, CBG, CBN) e equivalência entre opções prescritas.',
          'Atuação regulamentada pela Resolução CFF nº 585/2013 e Lei nº 13.021/2014 (não substitui consulta ou prescrição médica).'
        ]
      }
    ],
    complianceNote:
      'Atuação clínica farmacêutica regulamentada pela Resolução CFF nº 585/2013. Não substitui consulta nem prescrição médica.',
    includesPharmacist: true
  },
  {
    id: 'farmaceutico_laudo_tecnico',
    category: 'farmacia',
    categoryLabel: 'Farmácia Clínica',
    name: 'Laudo Técnico Quantitativo ou Complementar (Farmacêutico)',
    shortName: 'Laudo Técnico Quantitativo / Complementar (Farmacêutico)',
    subtitle: 'Parecer Técnico Quantitativo, Equivalência Posológica e Laudo Farmacotécnico',
    description:
      'Elaboração de laudo técnico quantitativo ou laudo complementar farmacêutico assinado por André Vilela (CRF-SP 126082), com cálculo minucioso de concentrações, equivalência de canabinoides, rendimento farmacotécnico e fundamentação científica para a prescrição vigente.',
    price: 350.0,
    priceNote: 'Valor individual',
    badges: ['CRF-SP 126082', 'Cálculo Quantitativo', 'Laudo Farmacotécnico'],
    professionalName: 'André Vilela',
    professionalRole: 'Farmacêutico Clínico',
    councilRegistration: 'CRF-SP 126082',
    avatarUrl: '/assets/aistudio/farmacann_andre_DJDFzOwObgC_0f5018fa.jpg',
    avatarImgClass: 'object-cover object-[18%_16%] scale-125',
    avatarBgClass: 'bg-[#0A131A]',
    highlights: [
      'Laudo técnico quantitativo ou laudo farmacêutico complementar individualizado',
      'Cálculo farmacotécnico preciso de concentrações, mg/mL, rendimentos e equivalências',
      'Análise de perfil fitoquímico, veículos, estabilidade e parâmetros de qualidade (COA)',
      'Documento técnico oficial assinado por profissional habilitado (CRF-SP 126082)'
    ],
    complementarySections: [
      {
        title: 'Análise Quantitativa & Farmacotécnica',
        items: [
          'Cálculo estruturado da demanda mensal/anual em miligramas de ativos conforme a prescrição médica vigente.',
          'Comparativo técnico de concentrações, formulações e padrões de pureza e padronização de extratos.'
        ]
      },
      {
        title: 'Entrega & Conformidade CFF/CRF',
        items: [
          'Documento emitido em PDF oficial assinado por André Vilela — Farmacêutico Clínico (CRF-SP 126082).',
          'Elaborado mediante análise da documentação clínica e prescrição médica vigente (Resolução CFF nº 585/2013).'
        ]
      }
    ],
    complianceNote:
      'Documento técnico-farmacêutico emitido mediante análise da documentação clínica/prescrição vigente (Resolução CFF nº 585/2013).',
    includesPharmacist: true
  }
];

export const SERVICE_BY_ID: Record<ServiceId, IndividualServiceItem> = INDIVIDUAL_SERVICES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ServiceId, IndividualServiceItem>
);

export function getServicesByIds(ids: string[]): IndividualServiceItem[] {
  const unique = Array.from(new Set(ids));
  return unique
    .map((id) => SERVICE_BY_ID[id as ServiceId])
    .filter((item): item is IndividualServiceItem => Boolean(item));
}

export function getEffectiveServicePrice(serviceId: ServiceId, selectedIds: string[]): number {
  const item = SERVICE_BY_ID[serviceId];
  if (!item) return 0;
  if (serviceId === 'consulta_psicomotor' && selectedIds.includes('consulta_evolutivo')) {
    return 80.0;
  }
  return item.price;
}

export function calculateServicesTotal(ids: string[]): number {
  const unique = Array.from(new Set(ids));
  const total = getServicesByIds(unique).reduce(
    (sum, item) => sum + getEffectiveServicePrice(item.id, unique),
    0
  );
  return Math.round(total * 100) / 100;
}

export function formatServicesSummary(ids: string[], maxLength = 120): string {
  const items = getServicesByIds(ids);
  if (items.length === 0) return 'Atendimento Mecura';
  if (items.length === 1) return items[0].name;
  const joined = items.map((i) => i.shortName).join(' + ');
  if (joined.length <= maxLength) return joined;
  return `${items[0].shortName} + ${items.length - 1} serviço${items.length - 1 > 1 ? 's' : ''}`;
}

export function resolvePlanFromSelectedServices(ids: string[]): {
  plan: 'basic' | 'premium' | 'psychologist' | 'complete';
  queueType: 'doctor' | 'psychologist';
  allowDualChat: boolean;
  isPremium: boolean;
  professionalsLabel: string;
} {
  const items = getServicesByIds(ids);
  const hasDoctor = items.some((i) => i.includesDoctor);
  const hasPsychologist = items.some((i) => i.includesPsychologist);
  const hasAgronomist = items.some((i) => i.includesAgronomist);
  const hasPharmacist = items.some((i) => i.includesPharmacist);
  const hasAdvancedMedical = items.some(
    (i) => i.id === 'consulta_evolutivo' || i.id === 'consulta_psicomotor'
  );

  const profs: string[] = [];
  if (hasDoctor) profs.push('Dr. Guilherme T. Dias (CRM/MT 17259)');
  if (hasPsychologist) profs.push('Marco Antônio Boastik (CRP 08/49215)');
  if (hasAgronomist) profs.push('Wilian Dalenogare Pereira (CREA-BA 052193520-2)');
  if (hasPharmacist) profs.push('André Vilela (CRF-SP 126082)');

  const professionalsLabel = profs.length > 0 ? profs.join(' & ') : 'Dr. Guilherme T. Dias (CRM/MT 17259)';

  if (hasDoctor && hasPsychologist) {
    return {
      plan: 'complete',
      queueType: 'doctor',
      allowDualChat: true,
      isPremium: true,
      professionalsLabel
    };
  }

  if (hasPsychologist && !hasDoctor && !hasAgronomist && !hasPharmacist) {
    return {
      plan: 'psychologist',
      queueType: 'psychologist',
      allowDualChat: false,
      isPremium: false,
      professionalsLabel
    };
  }

  if (hasPsychologist && (hasAgronomist || hasPharmacist)) {
    return {
      plan: 'complete',
      queueType: 'doctor',
      allowDualChat: true,
      isPremium: true,
      professionalsLabel
    };
  }

  if (hasAdvancedMedical || hasAgronomist || hasPharmacist || items.length > 1) {
    return {
      plan: 'premium',
      queueType: 'doctor',
      allowDualChat: false,
      isPremium: true,
      professionalsLabel
    };
  }

  return {
    plan: 'basic',
    queueType: 'doctor',
    allowDualChat: false,
    isPremium: false,
    professionalsLabel
  };
}

export function formatBRL(value: number): string {
  return `R$ ${Number(value || 0).toFixed(2).replace('.', ',')}`;
}

export type ServiceBadgeTone = 'neon' | 'amber' | 'blue' | 'purple' | 'emerald' | 'cyan';

export interface PatientServiceBadge {
  id: string;
  label: string;
  shortLabel: string;
  price?: number;
  tone: ServiceBadgeTone;
}

export interface ResolvedPatientServicesDisplay {
  serviceIds: ServiceId[];
  services: IndividualServiceItem[];
  badges: PatientServiceBadge[];
  summaryLabel: string;
  paidAmount: number;
  hasExplicitPaidAmount: boolean;
  isAdvancedOrMulti: boolean;
  legacyPlan: 'basic' | 'premium' | 'complete' | 'psychologist';
}

const SERVICE_SHORT_BADGE_MAP: Record<ServiceId, { shortLabel: string; tone: ServiceBadgeTone }> = {
  consulta_essencial: { shortLabel: 'Consulta Inicial', tone: 'neon' },
  consulta_evolutivo: { shortLabel: 'Consulta + Evolutivo', tone: 'amber' },
  consulta_psicomotor: { shortLabel: 'Laudo Psicomotor', tone: 'blue' },
  psicologo_acompanhamento: { shortLabel: 'Psicólogo + Laudo', tone: 'purple' },
  laudo_agronomico: { shortLabel: 'Laudo Agronômico', tone: 'emerald' },
  farmaceutico_acompanhamento: { shortLabel: 'Farmacêutico', tone: 'cyan' },
  farmaceutico_laudo_tecnico: { shortLabel: 'Laudo Farmacêutico', tone: 'cyan' }
};

function inferServiceIdsFromTextAndAmount(text: string, amount: number | null): ServiceId[] {
  const lower = (text || '').trim().toLowerCase();
  const ids: ServiceId[] = [];

  if (lower) {
    const hasEvolutivo = lower.includes('evolutivo');
    const hasPsicomotor = lower.includes('psicomotor');
    const hasEssencial =
      lower.includes('consulta médica inicial') ||
      lower.includes('consulta medica inicial') ||
      (lower.includes('laudo inicial') && !hasEvolutivo);
    const hasPsych =
      lower.includes('psicólogo') ||
      lower.includes('psicologo') ||
      lower.includes('psicologia') ||
      lower.includes('marco antônio') ||
      lower.includes('marco antonio');
    const hasAgron =
      lower.includes('agronômico') ||
      lower.includes('agronomico') ||
      lower.includes('agronomia') ||
      lower.includes('crea');
    const hasPharmQuant =
      lower.includes('quantitativo') ||
      (lower.includes('laudo técnico') && lower.includes('farmac')) ||
      (lower.includes('laudo tecnico') && lower.includes('farmac'));
    const hasPharmFollow =
      !hasPharmQuant &&
      (lower.includes('farmacêutico') || lower.includes('farmaceutico') || lower.includes('farmácia') || lower.includes('farmacia'));

    if (hasEssencial) ids.push('consulta_essencial');
    if (hasEvolutivo) ids.push('consulta_evolutivo');
    if (hasPsicomotor) ids.push('consulta_psicomotor');
    if (hasPsych) ids.push('psicologo_acompanhamento');
    if (hasAgron) ids.push('laudo_agronomico');
    if (hasPharmQuant) ids.push('farmaceutico_laudo_tecnico');
    if (hasPharmFollow) ids.push('farmaceutico_acompanhamento');
  }

  if (ids.length > 0) return ids;

  // Fallback exato por valor pago dos novos planos individuais quando selectedServiceIds ainda não foi salvo
  if (amount !== null && amount > 0) {
    if (Math.abs(amount - 100) <= 1.5) return ['consulta_evolutivo'];
    if (Math.abs(amount - 180) <= 1.5) return ['consulta_evolutivo', 'consulta_psicomotor'];
    if (Math.abs(amount - 120) <= 1.5) return ['consulta_psicomotor'];
    if (Math.abs(amount - 170) <= 1.5) return ['laudo_agronomico'];
    if (Math.abs(amount - 150) <= 1.5) return ['psicologo_acompanhamento'];
    if (Math.abs(amount - 165) <= 1.5) return ['farmaceutico_acompanhamento'];
    if (Math.abs(amount - 350) <= 1.5) return ['farmaceutico_laudo_tecnico'];
    if (Math.abs(amount - 49.9) <= 1.5) return ['consulta_essencial'];
  }

  return [];
}

function extractValidServiceIds(source: any): ServiceId[] {
  if (!source) return [];
  const raw = Array.isArray(source)
    ? source
    : typeof source === 'string' && source.trim()
      ? source.split(',').map((s) => s.trim())
      : [];
  const valid = raw.filter((id): id is ServiceId => Boolean(SERVICE_BY_ID[id as ServiceId]));
  return Array.from(new Set(valid));
}

export function resolvePatientServicesDisplay(
  record: any,
  matchedPayment?: any,
  queueItem?: any
): ResolvedPatientServicesDisplay {
  const validPlans = ['basic', 'premium', 'complete', 'psychologist'] as const;
  const rawPlan =
    (queueItem?.plan && validPlans.includes(queueItem.plan) ? queueItem.plan : null) ||
    (record?.plan && validPlans.includes(record.plan) ? record.plan : null) ||
    (record?.selectedOffer && validPlans.includes(record.selectedOffer) ? record.selectedOffer : null) ||
    (matchedPayment?.plan && validPlans.includes(matchedPayment.plan) ? matchedPayment.plan : null) ||
    (record?.answers?.plan && validPlans.includes(record.answers.plan) ? record.answers.plan : null) ||
    (record?.answers?.selectedOffer && validPlans.includes(record.answers.selectedOffer) ? record.answers.selectedOffer : null);

  const isLegacyPrem = Boolean(
    rawPlan === 'premium' ||
    rawPlan === 'complete' ||
    record?.isPremium ||
    record?.pagamento_premium ||
    record?.tier === 'Premium' ||
    record?.answers?.isPremium ||
    queueItem?.isPremium ||
    matchedPayment?.isPremium
  );

  const legacyPlan: 'basic' | 'premium' | 'complete' | 'psychologist' =
    (rawPlan as 'basic' | 'premium' | 'complete' | 'psychologist' | null) ||
    (isLegacyPrem ? 'premium' : 'basic');

  // Valor real pago (se existir em payment, queue ou user)
  const rawPaidCandidates = [
    matchedPayment?.grossValue,
    record?.paidAmount,
    record?.lastPaymentAmount,
    queueItem?.paidAmount,
    queueItem?.lastPaymentAmount,
    matchedPayment?.value
  ];
  let explicitPaidAmount: number | null = null;
  for (const cand of rawPaidCandidates) {
    const n = Number(cand);
    if (!isNaN(n) && n > 0) {
      explicitPaidAmount = Math.round(n * 100) / 100;
      break;
    }
  }

  // 1. Tenta obter selectedServiceIds explícitos de qualquer fonte
  const explicitIds =
    extractValidServiceIds(record?.selectedServiceIds).length > 0
      ? extractValidServiceIds(record?.selectedServiceIds)
      : extractValidServiceIds(queueItem?.selectedServiceIds).length > 0
        ? extractValidServiceIds(queueItem?.selectedServiceIds)
        : extractValidServiceIds(matchedPayment?.selectedServiceIds).length > 0
          ? extractValidServiceIds(matchedPayment?.selectedServiceIds)
          : extractValidServiceIds(record?.answers?.selectedServiceIds).length > 0
            ? extractValidServiceIds(record?.answers?.selectedServiceIds)
            : extractValidServiceIds(queueItem?.answers?.selectedServiceIds);

  const summaryText = String(
    record?.servicesSummary ||
    queueItem?.servicesSummary ||
    record?.answers?.servicesSummary ||
    queueItem?.answers?.servicesSummary ||
    matchedPayment?.servicesSummary ||
    matchedPayment?.type ||
    ''
  ).trim();

  const resolvedIds =
    explicitIds.length > 0
      ? explicitIds
      : inferServiceIdsFromTextAndAmount(summaryText, explicitPaidAmount);

  const services = getServicesByIds(resolvedIds);

  if (services.length > 0) {
    const catalogTotal = calculateServicesTotal(resolvedIds);
    const paidAmount = explicitPaidAmount ?? catalogTotal;
    const badges: PatientServiceBadge[] = services.map((srv) => {
      const meta = SERVICE_SHORT_BADGE_MAP[srv.id];
      return {
        id: srv.id,
        label: srv.name,
        shortLabel: meta.shortLabel,
        price: getEffectiveServicePrice(srv.id, resolvedIds),
        tone: meta.tone
      };
    });
    const isAdvancedOrMulti =
      services.length > 1 ||
      services.some((s) => s.id !== 'consulta_essencial');

    return {
      serviceIds: resolvedIds,
      services,
      badges,
      summaryLabel: formatServicesSummary(resolvedIds, 180),
      paidAmount,
      hasExplicitPaidAmount: explicitPaidAmount !== null,
      isAdvancedOrMulti,
      legacyPlan
    };
  }

  // Fallback legado (clientes antigos antes do catálogo individual)
  const fallbackAmount =
    explicitPaidAmount ??
    (legacyPlan === 'complete'
      ? 399.9
      : legacyPlan === 'psychologist'
        ? 150.0
        : legacyPlan === 'premium'
          ? 249.9
          : 49.9);

  const legacyBadge: PatientServiceBadge =
    legacyPlan === 'complete'
      ? { id: 'legacy_complete', label: 'Plano Completo 360° (Médico + Psicólogo)', shortLabel: 'Completo 360°', price: fallbackAmount, tone: 'amber' }
      : legacyPlan === 'premium'
        ? { id: 'legacy_premium', label: 'VIP Premium', shortLabel: 'VIP Premium', price: fallbackAmount, tone: 'amber' }
        : legacyPlan === 'psychologist'
          ? { id: 'legacy_psychologist', label: 'Psicólogo + Laudo', shortLabel: 'Psicólogo', price: fallbackAmount, tone: 'purple' }
          : { id: 'legacy_basic', label: 'Consulta Médica Inicial', shortLabel: 'Consulta Inicial', price: fallbackAmount, tone: 'neon' };

  return {
    serviceIds: [],
    services: [],
    badges: [legacyBadge],
    summaryLabel: summaryText || legacyBadge.label,
    paidAmount: fallbackAmount,
    hasExplicitPaidAmount: explicitPaidAmount !== null,
    isAdvancedOrMulti: legacyPlan === 'premium' || legacyPlan === 'complete',
    legacyPlan
  };
}

