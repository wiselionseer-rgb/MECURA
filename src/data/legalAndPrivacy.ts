/**
 * Instituto Mecura Ltda - Informações Institucionais, Parecer Jurídico de Resguardo,
 * Política de Privacidade (LGPD) e Termos de Uso.
 * 
 * Baseado no Parecer Jurídico emitido pelo Dr. Max Warner Santos Souza (OAB/MG 154.052)
 * para o Instituto Mecura Ltda.
 */

export interface InstitutionalData {
  companyName: string;
  tradingName: string;
  cnpj: string;
  lawyerName: string;
  lawyerOab: string;
  lawyerRole: string;
  dpoName: string;
  dpoEmail: string;
  supportPhone: string;
  supportWhatsapp: string;
  supportEmail: string;
  website: string;
  address: string;
  lastUpdated: string;
}

export const INSTITUTIONAL_INFO: InstitutionalData = {
  companyName: 'Instituto Mecura Ltda',
  tradingName: 'Instituto Mecura — Telemedicina, Psicologia Clínica e Saúde Integrativa',
  cnpj: '69.202.927/0001-19',
  lawyerName: 'Dr. Max Warner Santos Souza',
  lawyerOab: 'OAB/MG 154.052',
  lawyerRole: 'Advogado Jurídico • Parecerista de Compliance & Conformidade Regulatória',
  dpoName: 'Comitê de Privacidade & Proteção de Dados (DPO)',
  dpoEmail: 'privacidade@institutomecura.com',
  supportPhone: '+55 (66) 99628-0883',
  supportWhatsapp: '5566996280883',
  supportEmail: 'contato@institutomecura.com',
  website: 'https://mecura.sementesagrada.com',
  address: 'Brasil • Atendimento em Saúde Digital em Âmbito Nacional',
  lastUpdated: 'Dezembro de 2026'
};

export interface ProfessionalCredential {
  id: string;
  name: string;
  role: string;
  council: string;
  registration: string;
  scope: string;
  complianceNote: string;
  verificationUrl: string;
  verificationLabel: string;
}

export const CLINICAL_TEAM_CREDENTIALS: ProfessionalCredential[] = [
  {
    id: 'crm-guilherme',
    name: 'Dr. Guilherme Taveira Dias',
    role: 'Médico — Clínico Geral',
    council: 'Conselho Federal de Medicina (CFM / CRM-MT)',
    registration: 'CRM/MT 17259',
    scope: 'Avaliação clínica geral por telemedicina, anamnese médica, prontuário eletrônico e prescrição exclusivamente quando clinicamente indicada.',
    complianceNote: 'Médico legalmente habilitado (Clínico Geral), sem anúncio de especialidade ou RQE, em estrita observância às Resoluções CFM nº 2.314/2022 e nº 2.336/2023 e à Lei nº 12.842/2013.',
    verificationUrl: 'https://portal.cfm.org.br/busca-medicos/',
    verificationLabel: 'Consultar registro no Portal do CFM'
  },
  {
    id: 'crp-marco',
    name: 'Marco Antônio Boastik',
    role: 'Psicólogo Clínico',
    council: 'Conselho Federal de Psicologia (CFP / CRP-08)',
    registration: 'CRP 08/49215',
    scope: 'Avaliação psicológica, psicoterapia mediada por TICs e emissão de documentos psicológicos exclusivamente quando houver indicação técnica.',
    complianceNote: 'Atuação regida pelo Código de Ética Profissional do Psicólogo (Resolução CFP nº 010/2005), Resolução CFP nº 09/2024 (serviços mediados por TICs / e-Psi) e Resolução CFP nº 06/2019 (documentos psicológicos).',
    verificationUrl: 'https://cadastro.cfp.org.br/',
    verificationLabel: 'Consultar registro no Cadastro Nacional do CFP'
  },
  {
    id: 'crea-wilian',
    name: 'Wilian Dalenogare Pereira',
    role: 'Engenheiro Agrônomo',
    council: 'Sistema CONFEA / CREA-BA',
    registration: 'CREA-BA Nº 052193520-2',
    scope: 'Elaboração de laudos técnicos agronômicos de dimensionamento botânico e estimativa técnica vinculados exclusivamente a prescrição médica prévia.',
    complianceNote: 'Atividade técnica privativa nos termos da Lei nº 5.194/1966, sujeita à emissão de Anotação de Responsabilidade Técnica (ART — Lei nº 6.496/1977). Não substitui autorização sanitária ou decisão judicial.',
    verificationUrl: 'https://www.creaba.org.br/',
    verificationLabel: 'Consultar registro no CREA-BA'
  },
  {
    id: 'crf-farmacia',
    name: 'André Vilela',
    role: 'Farmacêutico Clínico',
    council: 'Conselho Regional de Farmácia de São Paulo (CRF-SP)',
    registration: 'CRF-SP 126082',
    scope: 'Acompanhamento farmacoterapêutico exclusivo, revisão de interações medicamentosas e elaboração de laudos técnicos quantitativos ou complementares.',
    complianceNote: 'Atuação clínica farmacêutica regulamentada pela Lei nº 13.021/2014 e pela Resolução CFF nº 585/2013 (atribuições clínicas do farmacêutico). Não substitui diagnóstico nem prescrição médica.',
    verificationUrl: 'https://portal.crfsp.org.br/',
    verificationLabel: 'Consultar registro no Portal do CRF-SP'
  },
  {
    id: 'oab-max',
    name: 'Dr. Max Warner Santos Souza',
    role: 'Advogado Jurídico — Parecerista de Compliance',
    council: 'Ordem dos Advogados do Brasil (OAB/MG)',
    registration: 'OAB/MG 154.052',
    scope: 'Parecerista jurídico institucional responsável pelo parecer de conformidade regulatória (compliance) e revisão de governança documental da plataforma.',
    complianceNote: 'Atuação estritamente parecerista e consultiva de compliance, em observância ao Estatuto da Advocacia (Lei nº 8.906/1994) e ao Provimento OAB nº 205/2021. Eventual representação judicial depende de contratação advocatícia autônoma, sem promessa de resultado ou prazo judicial.',
    verificationUrl: 'https://cna.oab.org.br/',
    verificationLabel: 'Consultar inscrição no CNA / OAB'
  }
];

export const TCLE_DATA = {
  version: 'v2026.2',
  updatedAt: 'Dezembro de 2026',
  title: 'Termo de Consentimento Livre e Esclarecido (TCLE)',
  subtitle: 'Telemedicina (CFM 2.314/2022), Telepsicologia (CFP 09/2024), Serviços Técnicos (CREA / CFF) e LGPD',
  summary:
    'Antes de confirmar qualquer agendamento ou atendimento mediado por tecnologia na plataforma Instituto Mecura, o paciente declara ciência expressa das condições técnicas, éticas, regulatórias e limites abaixo descritos.',
  clauses: [
    {
      id: 'tcle-telemedicina',
      title: '1. Natureza e Limitações da Telemedicina (Resolução CFM nº 2.314/2022)',
      text: 'Compreendo que a teleconsulta médica é realizada a distância por meio de Tecnologias de Informação e Comunicação (TICs), o que impõe limitações inerentes à ausência de exame físico presencial direto. Reconheço que o médico possui plena autonomia clínica para solicitar exames complementares ou encaminhar para avaliação presencial sempre que julgar necessário à minha segurança.'
    },
    {
      id: 'tcle-nao-garantia',
      title: '2. Ausência de Garantia de Receita, Laudo ou Decisão Judicial (CFM 2.336/2023 & CFP 06/2019)',
      text: 'Declaro plena ciência de que o pagamento da consulta remunera o ato profissional de avaliação clínica ou psicológica, e NÃO garante a emissão de prescrição médica (incluindo produtos derivados de Cannabis), laudo médico, relatório/laudo psicológico, laudo agronômico ou concessão de Habeas Corpus / Salvo-Conduto. Todo documento técnico-profissional somente será emitido caso haja indicação clínica fundamentada após avaliação individual.'
    },
    {
      id: 'tcle-telepsicologia',
      title: '3. Telepsicologia, Sigilo e Documentos Psicológicos (CFP nº 010/2005, nº 09/2024 e nº 06/2019)',
      text: 'Autorizo o atendimento psicológico mediado por TICs, ciente de que o sigilo profissional é garantido pelo Código de Ética do Psicólogo (CFP nº 010/2005), ressalvadas as hipóteses legais de risco iminente à vida. Eventuais documentos psicológicos seguem estritamente a Resolução CFP nº 06/2019 e refletem exclusivamente os achados da avaliação técnica, sem promessa prévia de conclusão favorável.'
    },
    {
      id: 'tcle-agronomia',
      title: '4. Serviços Técnicos Agronômicos (CREA) e Farmácia Clínica (CFF/CRF)',
      text: 'Ciente de que eventual laudo agronômico de dimensionamento técnico é atividade privativa de Engenheiro Agrônomo registrado no CREA, sujeita ao recolhimento de ART (Lei nº 6.496/1977), e NÃO constitui licença de cultivo. Da mesma forma, o acompanhamento farmacoterapêutico e os laudos técnicos quantitativos ou complementares são prestados por Farmacêutico Clínico habilitado (Resolução CFF nº 585/2013) e não substituem avaliação nem prescrição médica.'
    },
    {
      id: 'tcle-anvisa-liberdade',
      title: '5. Conformidade Sanitária ANVISA e Liberdade de Escolha (RDC 327/2019, RDC 660/2022 & CEM Art. 68/69)',
      text: 'Reconheço que o Instituto Mecura atua como plataforma de atendimento em saúde e suporte documental, NÃO comercializa medicamentos, produtos à base de Cannabis ou sementes, e não vincula a consulta médica a nenhuma farmácia, importadora ou associação específica. Caso haja prescrição, detenho total liberdade para escolher onde adquirir ou tramitar eventual pedido sanitário junto à ANVISA.'
    },
    {
      id: 'tcle-lgpd-prontuario',
      title: '6. Consentimento LGPD, Prontuário Eletrônico e Registro Eletrônico de Aceite',
      text: 'Autorizo o tratamento dos meus dados pessoais e dados pessoais sensíveis de saúde para a tutela da saúde (Art. 11, II, "f" da Lei nº 13.709/2018), com guarda obrigatória do prontuário pelo prazo mínimo legal de 20 anos (Lei nº 13.787/2018 e Resolução CFM nº 1.821/2007). Concordo que o aceite eletrônico com data, hora e versão deste TCLE seja armazenado como comprovação de consentimento informado.'
    },
    {
      id: 'tcle-emergencia',
      title: '7. Limite para Urgências e Emergências',
      text: 'Estou ciente de que os atendimentos da plataforma NÃO se destinam a situações de urgência ou emergência médica ou psiquiátrica. Em casos de dor intensa súbita, risco imediato ou crise emocional grave, devo acionar imediatamente o SAMU (192), Corpo de Bombeiros (193), CVV — Centro de Valorização da Vida (188) ou procurar um pronto-socorro presencial.'
    }
  ]
};

export interface LegalSection {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  badge?: string;
  content: string[];
  articles?: { law: string; text: string }[];
}

export const LEGAL_OPINION_DATA = {
  title: 'Parecer Jurídico de Conformidade Regulatória & Compliance',
  author: 'Dr. Max Warner Santos Souza — Advogado Jurídico (OAB/MG 154.052)',
  target: 'Instituto Mecura Ltda, Profissionais Habilitados e Pacientes',
  summary: `O presente parecer técnico-jurídico de compliance, elaborado por Advogado habilitado (OAB/MG 154.052), estabelece as diretrizes de legalidade, governança profissional, ética em publicidade e conformidade regulatória para a atuação do Instituto Mecura Ltda junto à ANVISA, ao CFM, ao CFP, ao CONFEA/CREA, ao CFF/CRF, à OAB e à LGPD.`,
  pillars: [
    {
      id: 'direito-saude',
      title: '1. Fundamentação Constitucional: Direito à Saúde e Dignidade',
      badge: 'CF/88 Art. 196 e Art. 5º',
      summary: 'A saúde é direito de todos e dever do Estado. O acesso a acompanhamento clínico digno decorre do princípio da dignidade humana.',
      details: [
        'A Constituição Federal de 1988 consagra, em seu Artigo 196, que "a saúde é direito de todos e dever do Estado, garantido mediante políticas sociais e econômicas que visem à redução do risco de doença e de outros agravos e ao acesso universal e igualitário às ações e serviços para sua promoção, proteção e recuperação".',
        'O Artigo 5º, caput, da Carta Magna protege de modo inviolável o direito à vida, à liberdade e à segurança pessoal.',
        'O Instituto Mecura atua como infraestrutura tecnológica de acolhimento e acesso a profissionais legalmente habilitados, assegurando que o paciente receba avaliação ética e, quando houver indicação clínica individualizada, orientação segura para seu plano terapêutico.'
      ]
    },
    {
      id: 'liberdade-cientifica',
      title: '2. Liberdade de Informação, Ensino e Expressão Científica',
      badge: 'CF/88 Art. 5º, IV/IX e Art. 206',
      summary: 'A difusão de conteúdo educativo e científico em saúde respeita os limites regulatórios e não constitui propaganda de produtos controlados.',
      details: [
        'Conforme o Artigo 5º, incisos IV e IX da Constituição Federal, são livres a manifestação do pensamento e a expressão da atividade intelectual, científica e informativa.',
        'Em complemento, o Artigo 206, incisos II e III, assegura a liberdade de aprender, ensinar, pesquisar e divulgar o conhecimento científico.',
        'Os materiais educativos disponibilizados na área logada do paciente têm caráter estritamente informativo e científico, sem publicidade comercial de substâncias sujeitas a controle sanitário (em observância à RDC ANVISA nº 327/2019 e RDC nº 96/2008).'
      ]
    },
    {
      id: 'jurisprudencia-stj',
      title: '3. Jurisprudência do STJ sobre Documentação Técnica em Saúde',
      badge: 'STJ REsp 1.972.092/SP',
      summary: 'Precedentes das 5ª e 6ª Turmas do STJ analisam casos individuais mediante conjunto probatório médico e técnico, sempre sujeito à apreciação judicial.',
      details: [
        'O Superior Tribunal de Justiça (STJ), em decisões como o REsp nº 1.972.092/SP e o RHC nº 147.119/SP, analisou a atipicidade penal em hipóteses estritas de uso exclusivamente medicinal comprovado judicialmente em cada caso concreto.',
        'A concessão de eventual medida judicial (como Habeas Corpus preventivo) depende exclusivamente da avaliação soberana do Poder Judiciário, mediante advogado regularmente constituído, não havendo garantia prévia de deferimento nem prazo determinado.',
        'Os profissionais habilitados que atendem via plataforma (médico, psicólogo, engenheiro agrônomo e farmacêutico clínico) atuam de forma independente e somente emitem relatórios, receitas ou laudos quando houver estrita fundamentação técnica e clínica no caso individual.'
      ]
    },
    {
      id: 'anvisa-regulatorio',
      title: '4. Marco Regulatório da ANVISA e Normas Sanitárias',
      badge: 'RDC 660/2022 & RDC 327/2019',
      summary: 'Importação excepcional por pessoa física e dispensação farmacêutica são reguladas pela ANVISA, com vedação absoluta à propaganda pública de produtos.',
      details: [
        'A ANVISA regulamentou a importação excepcional de produtos derivados de Cannabis por pessoa física, para uso próprio e mediante prescrição de profissional legalmente habilitado, pela vigente RDC nº 660/2022.',
        'A RDC nº 327/2019 estabelece requisitos sanitários para produtos de Cannabis em farmácias no Brasil e proíbe qualquer publicidade comercial dirigida ao público leigo (Art. 12).',
        'O Instituto Mecura não comercializa, não estoca e não anuncia produtos derivados de Cannabis ou sementes. O suporte documental na plataforma restringe-se à orientação administrativa sobre o protocolo oficial no portal Gov.br quando o paciente já possui prescrição médica válida.'
      ]
    },
    {
      id: 'ato-medico',
      title: '5. Lei do Ato Médico, Telemedicina e Publicidade Ética (CFM)',
      badge: 'Lei 12.842/2013 & CFM 2.314/2022',
      summary: 'Diagnóstico e prescrição são atos privativos de médico com CRM ativo, exercidos com autonomia absoluta e sem promessa de resultado.',
      details: [
        'Em obediência à Lei Federal nº 12.842/2013 (Lei do Ato Médico), à Resolução CFM nº 2.314/2022 (Telemedicina) e à Resolução CFM nº 2.336/2023 (Publicidade Médica), a plataforma atua exclusivamente como meio tecnológico de triagem informativa, agendamento e prontuário eletrônico.',
        'Os médicos são identificados pelo nome completo, número do CRM e qualificação real (sem anúncio de especialidade não registrada por RQE). Não são exibidos preços promocionais sensacionalistas, promessas de cura/prescrição ou vinculação comercial a farmácias (Código de Ética Médica, Arts. 68 e 69).',
        'Prescrições e documentos clínicos, quando indicados pelo médico, são emitidos com assinatura digital qualificada padrão ICP-Brasil e preservados em prontuário eletrônico sob sigilo.'
      ]
    },
    {
      id: 'conselho-psicologia',
      title: '6. Psicologia Clínica, Telepsicologia e Documentos Psicológicos (CFP)',
      badge: 'CFP 010/2005, 09/2024 & 06/2019',
      summary: 'Atendimento psicológico regido por sigilo ético, proibição de mercantilização de preço e autonomia técnica na emissão de relatórios.',
      details: [
        'Os serviços psicológicos são prestados por profissional regularmente inscrito no Conselho Regional de Psicologia (Marco Antônio Boastik — CRP 08/49215), em observância ao Código de Ética Profissional do Psicólogo (Resolução CFP nº 010/2005).',
        'Os atendimentos mediados por Tecnologias de Informação e Comunicação observam a Resolução CFP nº 09/2024 (sucessora da 11/2018), garantindo privacidade, registro ético e consentimento informado do paciente.',
        'Em respeito à Resolução CFP nº 06/2019, nenhum relatório, atestado ou laudo psicológico é comercializado de forma garantida: sua elaboração decorre unicamente da avaliação psicológica efetivamente realizada e dos achados clínicos observados.'
      ]
    },
    {
      id: 'conselho-agronomia',
      title: '7. Engenharia Agronômica e Anotação de Responsabilidade Técnica (CREA)',
      badge: 'Lei 5.194/1966 & ART Lei 6.496/1977',
      summary: 'Dimensionamento técnico-agronômico é privativo de Engenheiro Agrônomo registrado no CREA e sujeito a ART.',
      details: [
        'Conforme a Lei Federal nº 5.194/1966, a elaboração de laudos técnicos agronômicos é atribuição privativa de profissional legalmente habilitado no Sistema CONFEA/CREA (Wilian Dalenogare Pereira — CREA-BA Nº 052193520-2).',
        'Nos termos da Lei nº 6.496/1977, toda prestação de serviço técnico agronômico de caráter pericial ou consultivo está sujeita ao registro de Anotação de Responsabilidade Técnica (ART) junto ao CREA competente.',
        'O documento agronômico possui natureza estritamente técnica e informativa, não constituindo autorização sanitária, policial ou judicial para cultivo.'
      ]
    },
    {
      id: 'conselho-farmacia',
      title: '8. Farmácia Clínica e Laudos Técnicos Farmacêuticos (CFF / CRF)',
      badge: 'Lei 13.021/2014 & CFF 585/2013',
      summary: 'Acompanhamento terapêutico farmacêutico e laudos quantitativos ou complementares seguem as atribuições clínicas do CFF/CRF.',
      details: [
        'O acompanhamento farmacoterapêutico exclusivo e a elaboração de laudos técnicos quantitativos ou complementares observam a Lei Federal nº 13.021/2014 e a Resolução CFF nº 585/2013.',
        'A atuação farmacêutica tem caráter clínico-técnico voltado à segurança do paciente, cálculo de equivalência farmacotécnica, monitoramento de interações e seguimento terapêutico, sem substituir o ato médico (Lei nº 12.842/2013).'
      ]
    },
    {
      id: 'compliance-publicidade-autonomia',
      title: '9. Compliance Institucional, Publicidade Ética e Autonomia do Atendimento',
      badge: 'CFM 2.336/2023 · OAB 205/2021 · CDC',
      summary: 'A plataforma adota comunicação informativa e transparente, sem fixação comercial de tempo de consulta, cronômetros de urgência ou promessa de resultado.',
      details: [
        'Em respeito ao Código de Ética Médica e à Resolução CFM nº 2.314/2022, a condução e o tempo dedicado a cada avaliação clínica decorrem exclusivamente da necessidade assistencial de cada paciente, vedada a fixação comercial de duração mínima/máxima ou promessas artificiais de espera.',
        'Em conformidade com a Resolução CFM nº 2.336/2023, o Código de Ética do Psicólogo (CFP nº 010/2005), o Provimento OAB nº 205/2021 e o Código de Defesa do Consumidor (Lei nº 8.078/1990), não são utilizados apelos sensacionalistas, pacotes compulsórios ou garantias prévias de prescrição, laudo ou decisão judicial.',
        'O parecerista jurídico atua exclusivamente na governança de compliance institucional, preservando a total independência técnica dos profissionais de saúde e a liberdade de escolha do paciente.'
      ]
    }
  ]
};

export const PRIVACY_POLICY_LGPD_DATA = {
  title: 'Política de Privacidade e Proteção de Dados Pessoais',
  law: 'Lei Federal nº 13.709/2018 (Lei Geral de Proteção de Dados - LGPD)',
  controller: 'Instituto Mecura Ltda • CNPJ 69.202.927/0001-19',
  dpoContact: 'privacidade@institutomecura.com',
  summary: `O Instituto Mecura Ltda preza pela absoluta segurança, confidencialidade e privacidade dos dados de seus usuários e pacientes. Esta Política descreve como coletamos, tratamos, protegemos e compartilhamos dados pessoais e dados pessoais sensíveis de saúde, em estrita conformidade com a LGPD e o sigilo profissional de saúde.`,
  sections: [
    {
      id: 'base-legal',
      title: '1. Bases Legais para Tratamento de Dados',
      content: [
        'O tratamento de dados pessoais no Instituto Mecura ocorre sob as bases legais autorizadas pela LGPD:',
        '• Art. 7º, inciso I: Mediante consentimento expresso e inequívoco do titular (incluindo o aceite registrado do TCLE);',
        '• Art. 11, inciso II, alínea "f": Para a tutela da saúde, exclusivamente em procedimentos realizados por profissionais de saúde, serviços de saúde ou autoridade sanitária;',
        '• Art. 7º, inciso II e Art. 11, inciso II, alínea "a": Para cumprimento de obrigações legais ou regulatórias (como a guarda obrigatória de prontuários por no mínimo 20 anos, conforme Lei nº 13.787/2018 e normas do CFM/CFP);',
        '• Art. 7º, inciso VI e Art. 11, inciso II, alínea "e": Para o exercício regular de direitos em processos judiciais ou administrativos.'
      ]
    },
    {
      id: 'dados-coletados',
      title: '2. Dados Coletados e Finalidades',
      content: [
        '• Dados Cadastrais: Nome completo, CPF, data de nascimento, telefone/WhatsApp e e-mail. Finalidade: identificação inequívoca do paciente, elaboração de documentos clínicos quando indicados e comunicação sobre agendamentos.',
        '• Dados Pessoais Sensíveis de Saúde: Queixas relatadas, histórico clínico, uso contínuo de medicamentos, exames prévios e registros de evolução. Finalidade: subsidiar a avaliação individual do médico ou psicólogo habilitado.',
        '• Registros de Consentimento e Acesso: Log eletrônico de aceite do TCLE (versão, data e hora) e registros de conexão exigidos pelo Marco Civil da Internet (Lei nº 12.965/2014).'
      ]
    },
    {
      id: 'seguranca-dados',
      title: '3. Medidas de Segurança e Criptografia',
      content: [
        'Adotamos medidas técnicas, administrativas e organizacionais rigorosas para proteger suas informações contra acessos não autorizados, perda ou alteração:',
        '• Criptografia em trânsito (protocolos TLS/HTTPS modernos) e em repouso em infraestrutura certificada (ISO 27001 / SOC 2);',
        '• Controle de acesso baseado em funções (RBAC): somente o paciente e os profissionais de saúde responsáveis têm acesso ao prontuário;',
        '• Sigilo Profissional: todos os profissionais habilitados (CRM, CRP, CREA, CRF e OAB) vinculam-se aos respectivos deveres de sigilo de seus Conselhos de Classe.'
      ]
    },
    {
      id: 'direitos-titular',
      title: '4. Direitos do Titular de Dados (Art. 18 da LGPD)',
      content: [
        'Conforme o Artigo 18 da LGPD, você pode exercer a qualquer momento os seguintes direitos:',
        '1. Confirmação da existência de tratamento de seus dados;',
        '2. Acesso facilitado e transparente aos seus dados arquivados;',
        '3. Correção de dados incompletos, inexatos ou desatualizados;',
        '4. Anonimização, bloqueio ou eliminação de dados desnecessários ou tratados em desconformidade;',
        '5. Portabilidade dos seus dados clínicos para outro profissional ou serviço de saúde;',
        '6. Informação sobre entidades públicas e privadas com as quais houve compartilhamento;',
        '7. Revogação do consentimento, observada a guarda legal obrigatória de prontuários exigida pela Lei nº 13.787/2018 e pelo CFM/CFP.'
      ]
    },
    {
      id: 'canal-dpo',
      title: '5. Canal de Atendimento do DPO (Encarregado de Dados)',
      content: [
        'Para exercer seus direitos ou enviar solicitações sobre privacidade e consentimento, utilize nosso canal oficial com o Encarregado de Proteção de Dados (DPO):',
        '• E-mail do DPO: privacidade@institutomecura.com',
        '• WhatsApp do DPO / Suporte: (66) 99628-0883',
        'As solicitações são tratadas nos prazos definidos pela Autoridade Nacional de Proteção de Dados (ANPD).'
      ]
    }
  ]
};

export const TERMS_OF_USE_DATA = {
  title: 'Termos de Uso e Condições Gerais',
  target: 'Plataforma Digital Instituto Mecura',
  summary: `Ao utilizar a plataforma do Instituto Mecura, o usuário concorda expressamente com os presentes Termos de Uso e com o TCLE, que regem o acesso aos serviços digitais de triagem informativa, telemedicina, telepsicologia e suporte documental.`,
  sections: [
    {
      id: 'natureza-servico',
      title: '1. Natureza da Plataforma e Limites de Atuação',
      content: [
        'O Instituto Mecura é uma plataforma tecnológica de intermediação administrativa e prontuário para atendimentos em saúde digital realizados por profissionais legalmente habilitados.',
        'A plataforma NÃO substitui atendimento presencial de urgência ou emergência. Em risco imediato, acione o SAMU (192), Bombeiros (193) ou o CVV (188).',
        'O questionário inicial de triagem tem finalidade meramente organizacional e NÃO constitui diagnóstico médico, parecer psicológico nem garantia de elegibilidade terapêutica (Lei nº 12.842/2013).'
      ]
    },
    {
      id: 'autonomia-nao-garantia',
      title: '2. Autonomia Profissional e Ausência de Promessa de Resultado',
      content: [
        'Os honorários pagos na plataforma remuneram a prestação da consulta médica, da avaliação psicológica ou do serviço técnico correspondente, nunca a compra de receitas, atestados ou laudos.',
        'Médicos (CFM), psicólogos (CFP) e engenheiros agrônomos (CREA) possuem plena independência técnica e ética, podendo recusar a emissão de prescrições ou laudos quando não houver indicação clínica ou técnica fundamentada.',
        'O Instituto Mecura não comercializa medicamentos, produtos à base de Cannabis ou sementes, tampouco garante concessão de autorizações administrativas ou decisões judiciais.'
      ]
    },
    {
      id: 'responsabilidades-usuario',
      title: '3. Responsabilidades do Paciente / Usuário',
      content: [
        'O usuário declara que todas as informações cadastrais e relatos de saúde fornecidos são verdadeiros, completos e precisos, sendo responsável por manter seu ambiente de teleconsulta reservado e seguro.',
        'Caso receba prescrição médica válida, o paciente compromete-se a seguir rigorosamente a posologia prescrita e a legislação sanitária vigente, sendo vedado ceder, compartilhar ou comercializar qualquer produto controlado com terceiros.'
      ]
    },
    {
      id: 'propriedade-intelectual',
      title: '4. Propriedade Intelectual e Licença de Uso',
      content: [
        'Todo o conteúdo, interfaces, marcas, textos informativos, códigos e logotipos do Instituto Mecura são protegidos pela legislação de propriedade intelectual.',
        'É concedida ao usuário uma licença pessoal, revogável, intransferível e não exclusiva para utilização regular dos serviços.'
      ]
    },
    {
      id: 'foro',
      title: '5. Legislação Aplicável e Foro',
      content: [
        'Estes Termos de Uso são regidos pelas leis da República Federativa do Brasil, incluindo o Código de Defesa do Consumidor (Lei nº 8.078/1990), o Marco Civil da Internet (Lei nº 12.965/2014), a LGPD (Lei nº 13.709/2018) e as normas dos respectivos Conselhos Profissionais.'
      ]
    }
  ]
};
