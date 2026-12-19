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
    subtitle: 'Acompanhamento de 30 dias · Receita Nacional e Importada + Laudo Inicial',
    description:
      'Avaliação médica individual por telemedicina com acompanhamento médico de 30 dias. Havendo indicação clínica, inclui emissão de Receita Nacional (associações brasileiras), Receita Importada ICP-Brasil (EUA/ANVISA), Laudo Médico Inicial circunstanciado e orientação para liberação na ANVISA — podendo adicionar livremente qualquer outro serviço.',
    price: 49.9,
    priceNote: 'Modalidade Inicial',
    badges: ['Acompanhamento 30 dias', 'Receita Nac. + Imp.', 'Laudo Inicial', 'Liberação ANVISA'],
    returnPolicy:
      'Inclui acompanhamento médico por 30 dias após a consulta, com liberdade para adicionar outros serviços opcionais. Critério: não contempla retorno para Laudo Evolutivo (disponível na Consulta de R$ 100,00). Escolha apenas 1 modalidade de consulta.',
    professionalName: 'Dr. Guilherme Taveira Dias',
    professionalRole: 'Médico — Clínico Geral',
    councilRegistration: 'CRM/MT 17259',
    avatarUrl: '/doctor-avatar.png',
    avatarImgClass: 'object-cover object-top scale-105',
    avatarBgClass: 'bg-[#050806]',
    highlights: [
      'Teleconsulta médica individualizada com acompanhamento de 30 dias',
      'Receita Nacional (Associações) e Importada (ANVISA) ICP-Brasil (se indicadas)',
      'Laudo Médico Inicial circunstanciado com assinatura digital (se indicado)',
      'Orientação para liberação ANVISA + possibilidade de adicionar outros serviços'
    ],
    complementarySections: [
      {
        title: 'Critérios & O que está incluso (R$ 49,90)',
        items: [
          'Acompanhamento médico por 30 dias a partir da consulta para dúvidas iniciais de adaptação.',
          'Emissão de Receita Nacional e Receita Importada assinadas digitalmente com certificado ICP-Brasil (RDC 660/2022), conforme avaliação clínica.',
          'Emissão do Laudo Médico Inicial detalhando histórico clínico, hipóteses diagnósticas e fundamentação terapêutica (quando indicado).',
          'Você pode contratar apenas esta consulta ou somar outros serviços (Psicomotor, Psicólogo, Agronômico ou Farmacêutico). Não precisa marcar junto com a consulta de R$ 100,00.'
        ]
      },
      {
        title: 'Liberação ANVISA & Suporte Pós-Consulta',
        items: [
          'Orientação passo a passo para cadastro e autorização excepcional de importação no portal Gov.br / ANVISA.',
          'Acesso imediato aos documentos em PDF no painel do paciente e liberação da aba Farmácia no aplicativo.'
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
    subtitle: 'Receita Nac. e Imp. + Laudo Inicial + Retorno (30, 45 ou 90 dias) com Laudo Evolutivo',
    description:
      'Teleconsulta médica completa que já inclui tudo da Consulta Inicial (Receita Nacional e Importada ICP-Brasil, Laudo Médico Inicial e suporte ANVISA), acrescida de retorno médico programado em 30, 45 ou 90 dias para reavaliação e emissão do Laudo Médico Evolutivo mediante indicação clínica.',
    price: 100.0,
    priceNote: 'Modalidade Completa',
    badges: ['Retorno 30, 45 ou 90 dias', 'Laudo Inicial + Evolutivo', 'Receita Nac. + Imp.', 'Liberação ANVISA'],
    returnPolicy:
      'Inclui retorno médico programado com 30, 45 ou 90 dias (conforme critério clínico) com emissão do Laudo Médico Evolutivo. Critério: já substitui a consulta de R$ 49,90 — basta selecionar esta opção.',
    professionalName: 'Dr. Guilherme Taveira Dias',
    professionalRole: 'Médico — Clínico Geral',
    councilRegistration: 'CRM/MT 17259',
    avatarUrl: '/doctor-avatar.png',
    avatarImgClass: 'object-cover object-top scale-105',
    avatarBgClass: 'bg-[#050806]',
    highlights: [
      'Receita Nacional (Associações) e Importada (ANVISA) ICP-Brasil (se indicadas)',
      'Laudo Médico Inicial já na primeira etapa do atendimento (se indicado)',
      'Retorno médico incluso em 30, 45 ou 90 dias para ajustes e acompanhamento',
      'Laudo Médico Evolutivo circunstanciado emitido no retorno (se indicado)'
    ],
    complementarySections: [
      {
        title: 'Critérios do Retorno (30, 45 ou 90 dias) & Laudo Evolutivo',
        items: [
          'Já contempla 100% da Consulta Inicial (R$ 49,90) — não é necessário contratar as duas modalidades juntas.',
          'Retorno médico incluso com prazo de 30, 45 ou 90 dias (definido conforme critério clínico e adaptação do paciente) para revisão de resposta terapêutica e ajustes posológicos.',
          'Emissão do Laudo Médico Inicial + Laudo Médico Evolutivo longitudinal em PDF oficial com assinatura digital ICP-Brasil, documentando evolução clínica e continuidade terapêutica.'
        ]
      },
      {
        title: 'ANVISA & Desconto no Laudo Psicomotor',
        items: [
          'Orientação prática para protocolo e liberação de importação junto à ANVISA (RDC 660/2022).',
          'Possibilidade de adicionar o Laudo Psicomotor por + R$ 80,00 (em vez de R$ 120,00 avulso), totalizando R$ 180,00 no mesmo atendimento.'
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
    subtitle: 'Avaliação Clínica de Aptidão Psicomotora — R$ 120,00 avulso (+ R$ 80,00 com Consulta de R$ 100)',
    description:
      'Avaliação clínica especializada voltada ao exame de integridade funcional, atenção, reflexos, coordenação motora e capacidade psicomotora (enquadramento Art. 165 CTB / Res. CONTRAN nº 432/2013). Valor individual avulso de R$ 120,00, ou com desconto por + R$ 80,00 quando combinado à Consulta Médica + Laudo Evolutivo (total R$ 180,00).',
    price: 120.0,
    priceNote: 'Valor individual',
    badges: ['Aptidão Psicomotora', 'Art. 165 CTB / CONTRAN', '+R$ 80 na Consulta R$ 100'],
    returnPolicy:
      'Critério de valor: R$ 120,00 se contratado avulso ou + R$ 80,00 quando somado à Consulta Médica + Laudo Evolutivo de R$ 100,00 (total combinado R$ 180,00).',
    professionalName: 'Dr. Guilherme Taveira Dias',
    professionalRole: 'Médico — Clínico Geral',
    councilRegistration: 'CRM/MT 17259',
    avatarUrl: '/doctor-avatar.png',
    avatarImgClass: 'object-cover object-top scale-105',
    avatarBgClass: 'bg-[#050806]',
    highlights: [
      'Avaliação clínica de atenção, coordenação, reflexos, equilíbrio e funções executivas',
      'Pesquisa de sinais de sedação ou comprometimento psicomotor em uso terapêutico',
      'Laudo Médico Psicomotor oficial assinado digitalmente ICP-Brasil (se indicado)',
      'Desconto automático para R$ 80,00 ao selecionar junto à Consulta de R$ 100,00'
    ],
    complementarySections: [
      {
        title: 'Critérios & Escopo Técnico do Laudo Psicomotor',
        items: [
          'Indicado para pacientes em tratamento canabinoide que necessitam comprovação clínica de preservação da capacidade psicomotora e cognitiva para condução veicular ou atividades laborais (Art. 165 e 277 do CTB / Res. CONTRAN nº 432/2013).',
          'Avaliação médica estruturada de provas motoras, tempo de reação, julgamento, memória operacional e ausência de sinais de intoxicação aguda.',
          'Emissão em PDF oficial com CRM/MT 17259 e certificação ICP-Brasil, sempre condicionado aos achados clínicos do exame.'
        ]
      },
      {
        title: 'Contratação Avulsa ou Combinada',
        items: [
          'Avulso (sem a consulta de R$ 100,00): R$ 120,00.',
          'Combinado à Consulta Médica + Laudo Evolutivo (R$ 100,00): + R$ 80,00 (total de R$ 180,00 incluindo Retorno 30/45/90 dias, Receitas Nac./Imp., Laudo Inicial, Evolutivo e Psicomotor).'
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
    subtitle: 'Sessão de Telepsicologia Individual + Relatório/Laudo Psicológico (CFP 06/2019)',
    description:
      'Sessão individual de avaliação e escuta clínica por telepsicologia com Psicólogo Clínico habilitado no CRP, incluindo avaliação emocional estruturada, aplicação de instrumentos/escalas quando indicado e emissão de Laudo ou Relatório de Acompanhamento Psicológico conforme a Resolução CFP nº 06/2019.',
    price: 150.0,
    priceNote: 'Valor individual',
    badges: ['Telepsicologia CFP', 'Escalas & Avaliação', 'Laudo CFP 06/2019', 'Sigilo Ético'],
    returnPolicy:
      'Serviço 100% independente — pode ser contratado avulso ou junto à teleconsulta médica, sem obrigação de pacote.',
    professionalName: 'Marco Antônio Boastik',
    professionalRole: 'Psicólogo Clínico',
    councilRegistration: 'CRP 08/49215',
    avatarUrl: '/pscologo.jpeg',
    avatarImgClass: 'object-cover object-top scale-105',
    avatarBgClass: 'bg-[#0A0812]',
    highlights: [
      'Sessão individual de telepsicologia em ambiente privado e sigiloso (e-Psi)',
      'Avaliação clínica de ansiedade, sono, estresse, humor, TDAH e impacto funcional',
      'Aplicação de testes/escalas psicológicas padronizadas quando clinicamente indicado',
      'Emissão de Relatório ou Laudo Psicológico oficial (Resolução CFP nº 06/2019)'
    ],
    complementarySections: [
      {
        title: 'Critérios & Como funciona a Sessão Psicológica',
        items: [
          'Atendimento remoto em sala privada no próprio app, sob sigilo profissional garantido pelo Código de Ética (CFP nº 010/2005).',
          'Escuta clínica aprofundada voltada a fatores emocionais, manejo de ansiedade, depressão, estresse, dor crônica, qualidade do sono e adesão ao cuidado.'
        ]
      },
      {
        title: 'Documentação Psicológica Emitida',
        items: [
          'Relatório ou laudo psicológico fundamentado nos achados clínicos da avaliação, assinado por Marco Antônio Boastik (CRP 08/49215) e disponibilizado em PDF no painel.',
          'Atuação autônoma da consulta médica (não inclui prescrição de medicamentos) e totalmente opcional.'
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
    subtitle: 'Parecer Técnico Agronômico para Autocultivo com Previsão de ART (CONFEA/CREA)',
    description:
      'Estudo e parecer técnico-agronômico elaborado privativamente por Engenheiro Agrônomo habilitado no CREA-BA, com cálculo individualizado de biomassa, quantidade de plantas/sementes por ciclo e metodologia técnica vinculada à prescrição médica vigente, com previsão de ART (Lei nº 6.496/1977).',
    price: 170.0,
    priceNote: 'Valor individual',
    badges: ['CREA-BA Oficial', 'Cálculo de Plantas/Ciclo', 'Previsão de ART'],
    returnPolicy:
      'Critério técnico: exige prescrição médica vigente com posologia diária definida (pode ser feita na nossa consulta ou trazida de outro médico).',
    professionalName: 'Wilian Dalenogare Pereira',
    professionalRole: 'Engenheiro Agrônomo',
    councilRegistration: 'CREA-BA Nº 052193520-2',
    avatarUrl: '/assets/aistudio/Homem_de_camisa_branca_e__culos_escuros_fbd9aad1.png',
    avatarImgClass: 'object-cover object-top scale-105',
    avatarBgClass: 'bg-gradient-to-b from-slate-200 to-slate-300',
    highlights: [
      'Parecer técnico elaborado e assinado por Engenheiro Agrônomo (CREA-BA 052193520-2)',
      'Cálculo individualizado de biomassa, plantas por ciclo e sementes conforme a receita',
      'Previsto recolhimento de ART — Anotação de Responsabilidade Técnica (Lei nº 6.496/1977)',
      'Entrega em PDF estruturado para instrução documental (como Habeas Corpus Preventivo)'
    ],
    complementarySections: [
      {
        title: 'O que contempla o Laudo Agronômico',
        items: [
          'Dimensionamento técnico da demanda botânica anual, rendimento estimado por planta, número de ciclos e margem técnica compatível com a posologia médica prescrita.',
          'Parâmetros agronômicos completos de cultivo, substrato, fotoperíodo e estimativa produtiva conforme atribuição privativa da Lei nº 5.194/1966.'
        ]
      },
      {
        title: 'Requisitos & Limites Regulatórios',
        items: [
          'Requer prescrição médica contendo a dosagem/posologia diária para servir de base ao cálculo técnico.',
          'Documento estritamente técnico-agronômico: serve como subsídio técnico pericial, mas não substitui decisão judicial nem constitui licença ou autorização de cultivo.'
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
    subtitle: 'Acompanhamento Farmacoterapêutico, Titulação de Doses e Interações Medicamentosas',
    description:
      'Acompanhamento farmacoterapêutico exclusivo com André Vilela (CRF-SP 126082), voltado à revisão criteriosa de interações com medicamentos de uso contínuo, orientação prática de titulação de gotas/horários, escolha segura entre formulações nacionais ou importadas e monitoramento contínuo da adaptação.',
    price: 165.0,
    priceNote: 'Valor individual',
    badges: ['CRF-SP 126082', 'Revisão de Interações', 'Titulação & Posologia'],
    returnPolicy:
      'Serviço opcional e independente voltado à segurança farmacológica e acompanhamento prático do uso das formulações prescritas.',
    professionalName: 'André Vilela',
    professionalRole: 'Farmacêutico Clínico',
    councilRegistration: 'CRF-SP 126082',
    avatarUrl: '/assets/aistudio/farmacann_andre_DJDFzOwObgC_0f5018fa.jpg',
    avatarImgClass: 'object-cover object-[18%_16%] scale-125',
    avatarBgClass: 'bg-[#0A131A]',
    highlights: [
      'Acompanhamento farmacoterapêutico exclusivo com André Vilela (CRF-SP 126082)',
      'Análise de interações medicamentosas (citocromo P450 e remédios de uso contínuo)',
      'Orientação detalhada de administração, horários, contagem de gotas e titulação',
      'Análise de certificados de análise (COA) e suporte para formulações nacionais e importadas'
    ],
    complementarySections: [
      {
        title: 'Critérios & Cuidado Farmacêutico Personalizado',
        items: [
          'Ideal para pacientes que usam outras medicações contínuas ou desejam acompanhamento próximo na titulação gradual para maximizar benefícios e reduzir efeitos adversos.',
          'Orientação prática sobre conservação, diluição, via sublingual/oral, horários ideais e diário de evolução de sintomas.'
        ]
      },
      {
        title: 'Suporte Técnico em Formulações & COA',
        items: [
          'Esclarecimento técnico sobre certificados de análise (COA), concentrações (CBD, THC, CBG, CBN) e equivalência entre produtos prescritos.',
          'Atuação regulamentada pela Resolução CFF nº 585/2013 e Lei nº 13.021/2014 (não substitui consulta nem prescrição médica).'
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
    subtitle: 'Cálculo Quantitativo de Canabinoides, Equivalência Posológica e Laudo Farmacotécnico',
    description:
      'Elaboração de Laudo Técnico Quantitativo ou Laudo Complementar Farmacêutico assinado por André Vilela (CRF-SP 126082), com cálculo detalhado da demanda em miligramas de ativos (CBD/THC), equivalência entre concentrações, rendimento de extração e fundamentação farmacotécnica oficial.',
    price: 350.0,
    priceNote: 'Valor individual',
    badges: ['CRF-SP 126082', 'Cálculo Quantitativo mg/mL', 'Laudo Farmacotécnico'],
    returnPolicy:
      'Critério técnico: elaborado a partir da prescrição médica vigente e documentação clínica, entregue em PDF oficial assinado pelo Farmacêutico.',
    professionalName: 'André Vilela',
    professionalRole: 'Farmacêutico Clínico',
    councilRegistration: 'CRF-SP 126082',
    avatarUrl: '/assets/aistudio/farmacann_andre_DJDFzOwObgC_0f5018fa.jpg',
    avatarImgClass: 'object-cover object-[18%_16%] scale-125',
    avatarBgClass: 'bg-[#0A131A]',
    highlights: [
      'Laudo técnico quantitativo ou laudo farmacêutico complementar individualizado',
      'Cálculo farmacotécnico exato de demanda mensal/anual em mg, mg/mL e rendimentos',
      'Análise de perfil fitoquímico, veículos, estabilidade e parâmetros de qualidade (COA)',
      'Documento técnico oficial em PDF assinado por profissional habilitado (CRF-SP 126082)'
    ],
    complementarySections: [
      {
        title: 'Critérios & Análise Quantitativa / Farmacotécnica',
        items: [
          'Indicado quando é necessário comprovar tecnicamente a quantidade de canabinoides (CBD, THC, CBG, CBN), equivalência entre extratos/óleos e rendimento farmacotécnico para processos ou protocolos.',
          'Comparativo técnico de concentrações, veículos carreadores, padronização de extratos e parâmetros de pureza laboratorial.'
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

// Modalidades de consulta médica mutuamente exclusivas:
// o paciente escolhe OU a Consulta Inicial (R$ 49,90) OU a Consulta + Laudo Evolutivo (R$ 100,00)
// (ou nenhuma delas, caso queira contratar apenas serviços de outros profissionais).
export const MEDICAL_CONSULTATION_IDS: ServiceId[] = ['consulta_essencial', 'consulta_evolutivo'];

export function normalizeSelectedServices(ids: ServiceId[]): ServiceId[] {
  const unique = Array.from(new Set(ids)).filter((id): id is ServiceId => Boolean(SERVICE_BY_ID[id]));
  if (unique.includes('consulta_essencial') && unique.includes('consulta_evolutivo')) {
    return unique.filter((id) => id !== 'consulta_essencial');
  }
  return unique;
}

export function toggleServiceSelection(
  currentIds: ServiceId[],
  id: ServiceId,
  options?: { keepAtLeastOne?: boolean }
): ServiceId[] {
  const normalized = normalizeSelectedServices(currentIds);
  if (normalized.includes(id)) {
    const next = normalized.filter((item) => item !== id);
    if (options?.keepAtLeastOne && next.length === 0) {
      return normalized;
    }
    return next;
  }

  let next = [...normalized];
  if (id === 'consulta_essencial') {
    next = next.filter((item) => item !== 'consulta_evolutivo');
  } else if (id === 'consulta_evolutivo') {
    next = next.filter((item) => item !== 'consulta_essencial');
  }
  next.push(id);
  return next;
}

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

