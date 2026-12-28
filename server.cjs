var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// server.ts
var server_exports = {};
__export(server_exports, {
  default: () => server_default
});
module.exports = __toCommonJS(server_exports);
var import_express = __toESM(require("express"));
var import_web_push = __toESM(require("web-push"));
var import_node_path = __toESM(require("node:path"));
var import_node_fs = __toESM(require("node:fs"));
var import_mercadopago = require("mercadopago");
var import_dotenv = __toESM(require("dotenv"));
var import_app = require("firebase/app");
var import_lite = require("firebase/firestore/lite");

// firebase-applet-config.json
var firebase_applet_config_default = {
  projectId: "stalwart-micron-388923",
  appId: "1:923834893652:web:32a13158885a276f04f4c1",
  apiKey: "AIzaSyB_KAGhy3rQojO0fyAUWehaLoWNQxxHLMY",
  authDomain: "stalwart-micron-388923.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-24388a85-48b3-4d7c-ada6-78d81ace2fe5",
  storageBucket: "stalwart-micron-388923.firebasestorage.app",
  messagingSenderId: "923834893652",
  measurementId: ""
};

// src/data/servicesCatalog.ts
var INDIVIDUAL_SERVICES = [
  {
    id: "consulta_essencial",
    category: "medicina",
    categoryLabel: "Medicina",
    name: "Consulta M\xE9dica Inicial",
    shortName: "Consulta + Receitas + Laudo Inicial",
    subtitle: "Acompanhamento de 30 dias \xB7 Receita Nacional e Importada + Laudo Inicial",
    description: "Avalia\xE7\xE3o m\xE9dica individual por telemedicina com acompanhamento m\xE9dico de 30 dias. Havendo indica\xE7\xE3o cl\xEDnica, inclui emiss\xE3o de Receita Nacional (associa\xE7\xF5es brasileiras), Receita Importada ICP-Brasil (EUA/ANVISA), Laudo M\xE9dico Inicial circunstanciado e orienta\xE7\xE3o para libera\xE7\xE3o na ANVISA \u2014 podendo adicionar livremente qualquer outro servi\xE7o.",
    price: 49.9,
    priceNote: "Modalidade Inicial",
    badges: ["Acompanhamento 30 dias", "Receita Nac. + Imp.", "Laudo Inicial", "Libera\xE7\xE3o ANVISA"],
    returnPolicy: "Inclui acompanhamento m\xE9dico por 30 dias ap\xF3s a consulta, com liberdade para adicionar outros servi\xE7os opcionais. Crit\xE9rio: n\xE3o contempla retorno para Laudo Evolutivo (dispon\xEDvel na Consulta de R$ 100,00). Escolha apenas 1 modalidade de consulta.",
    professionalName: "Dr. Guilherme Taveira Dias",
    professionalRole: "M\xE9dico \u2014 Cl\xEDnico Geral",
    councilRegistration: "CRM/MT 17259",
    avatarUrl: "/doctor-avatar.png",
    avatarImgClass: "object-cover object-top scale-105",
    avatarBgClass: "bg-[#050806]",
    highlights: [
      "Teleconsulta m\xE9dica individualizada com acompanhamento de 30 dias",
      "Receita Nacional (Associa\xE7\xF5es) e Importada (ANVISA) ICP-Brasil (se indicadas)",
      "Laudo M\xE9dico Inicial circunstanciado com assinatura digital (se indicado)",
      "Orienta\xE7\xE3o para libera\xE7\xE3o ANVISA + possibilidade de adicionar outros servi\xE7os"
    ],
    complementarySections: [
      {
        title: "Crit\xE9rios & O que est\xE1 incluso (R$ 49,90)",
        items: [
          "Acompanhamento m\xE9dico por 30 dias a partir da consulta para d\xFAvidas iniciais de adapta\xE7\xE3o.",
          "Emiss\xE3o de Receita Nacional e Receita Importada assinadas digitalmente com certificado ICP-Brasil (RDC 660/2022), conforme avalia\xE7\xE3o cl\xEDnica.",
          "Emiss\xE3o do Laudo M\xE9dico Inicial detalhando hist\xF3rico cl\xEDnico, hip\xF3teses diagn\xF3sticas e fundamenta\xE7\xE3o terap\xEAutica (quando indicado).",
          "Voc\xEA pode contratar apenas esta consulta ou somar outros servi\xE7os (Psicomotor, Psic\xF3logo, Agron\xF4mico ou Farmac\xEAutico). N\xE3o precisa marcar junto com a consulta de R$ 100,00."
        ]
      },
      {
        title: "Libera\xE7\xE3o ANVISA & Suporte P\xF3s-Consulta",
        items: [
          "Orienta\xE7\xE3o passo a passo para cadastro e autoriza\xE7\xE3o excepcional de importa\xE7\xE3o no portal Gov.br / ANVISA.",
          "Acesso imediato aos documentos em PDF no painel do paciente e libera\xE7\xE3o da aba Farm\xE1cia no aplicativo."
        ]
      }
    ],
    complianceNote: "Prescri\xE7\xF5es e laudos dependem exclusivamente da avalia\xE7\xE3o cl\xEDnica (Resolu\xE7\xE3o CFM n\xBA 2.314/2022).",
    includesDoctor: true
  },
  {
    id: "consulta_evolutivo",
    category: "medicina",
    categoryLabel: "Medicina",
    name: "Consulta M\xE9dica + Laudo Evolutivo",
    shortName: "Consulta + Receitas + Laudo Inicial/Evolutivo + Retorno",
    subtitle: "Receita Nac. e Imp. + Laudo Inicial + Retorno (30, 45 ou 90 dias) com Laudo Evolutivo",
    description: "Teleconsulta m\xE9dica completa que j\xE1 inclui tudo da Consulta Inicial (Receita Nacional e Importada ICP-Brasil, Laudo M\xE9dico Inicial e suporte ANVISA), acrescida de retorno m\xE9dico programado em 30, 45 ou 90 dias para reavalia\xE7\xE3o e emiss\xE3o do Laudo M\xE9dico Evolutivo mediante indica\xE7\xE3o cl\xEDnica.",
    price: 100,
    priceNote: "Modalidade Completa",
    badges: ["Retorno 30, 45 ou 90 dias", "Laudo Inicial + Evolutivo", "Receita Nac. + Imp.", "Libera\xE7\xE3o ANVISA"],
    returnPolicy: "Inclui retorno m\xE9dico programado com 30, 45 ou 90 dias (conforme crit\xE9rio cl\xEDnico) com emiss\xE3o do Laudo M\xE9dico Evolutivo. Crit\xE9rio: j\xE1 substitui a consulta de R$ 49,90 \u2014 basta selecionar esta op\xE7\xE3o.",
    professionalName: "Dr. Guilherme Taveira Dias",
    professionalRole: "M\xE9dico \u2014 Cl\xEDnico Geral",
    councilRegistration: "CRM/MT 17259",
    avatarUrl: "/doctor-avatar.png",
    avatarImgClass: "object-cover object-top scale-105",
    avatarBgClass: "bg-[#050806]",
    highlights: [
      "Receita Nacional (Associa\xE7\xF5es) e Importada (ANVISA) ICP-Brasil (se indicadas)",
      "Laudo M\xE9dico Inicial j\xE1 na primeira etapa do atendimento (se indicado)",
      "Retorno m\xE9dico incluso em 30, 45 ou 90 dias para ajustes e acompanhamento",
      "Laudo M\xE9dico Evolutivo circunstanciado emitido no retorno (se indicado)"
    ],
    complementarySections: [
      {
        title: "Crit\xE9rios do Retorno (30, 45 ou 90 dias) & Laudo Evolutivo",
        items: [
          "J\xE1 contempla 100% da Consulta Inicial (R$ 49,90) \u2014 n\xE3o \xE9 necess\xE1rio contratar as duas modalidades juntas.",
          "Retorno m\xE9dico incluso com prazo de 30, 45 ou 90 dias (definido conforme crit\xE9rio cl\xEDnico e adapta\xE7\xE3o do paciente) para revis\xE3o de resposta terap\xEAutica e ajustes posol\xF3gicos.",
          "Emiss\xE3o do Laudo M\xE9dico Inicial + Laudo M\xE9dico Evolutivo longitudinal em PDF oficial com assinatura digital ICP-Brasil, documentando evolu\xE7\xE3o cl\xEDnica e continuidade terap\xEAutica."
        ]
      },
      {
        title: "ANVISA & Desconto no Laudo Psicomotor",
        items: [
          "Orienta\xE7\xE3o pr\xE1tica para protocolo e libera\xE7\xE3o de importa\xE7\xE3o junto \xE0 ANVISA (RDC 660/2022).",
          "Possibilidade de adicionar o Laudo Psicomotor por + R$ 80,00 (em vez de R$ 120,00 avulso), totalizando R$ 180,00 no mesmo atendimento."
        ]
      }
    ],
    complianceNote: "Emiss\xE3o condicionada aos achados cl\xEDnicos e \xE0 autonomia profissional m\xE9dica (CFM).",
    includesDoctor: true
  },
  {
    id: "consulta_psicomotor",
    category: "medicina",
    categoryLabel: "Medicina",
    name: "Laudo Psicomotor",
    shortName: "Laudo Psicomotor",
    subtitle: "Avalia\xE7\xE3o Cl\xEDnica de Aptid\xE3o Psicomotora \u2014 R$ 120,00 avulso (+ R$ 80,00 com Consulta de R$ 100)",
    description: "Avalia\xE7\xE3o cl\xEDnica especializada voltada ao exame de integridade funcional, aten\xE7\xE3o, reflexos, coordena\xE7\xE3o motora e capacidade psicomotora (enquadramento Art. 165 CTB / Res. CONTRAN n\xBA 432/2013). Valor individual avulso de R$ 120,00, ou com desconto por + R$ 80,00 quando combinado \xE0 Consulta M\xE9dica + Laudo Evolutivo (total R$ 180,00).",
    price: 120,
    priceNote: "Valor individual",
    badges: ["Aptid\xE3o Psicomotora", "Art. 165 CTB / CONTRAN", "+R$ 80 na Consulta R$ 100"],
    returnPolicy: "Crit\xE9rio de valor: R$ 120,00 se contratado avulso ou + R$ 80,00 quando somado \xE0 Consulta M\xE9dica + Laudo Evolutivo de R$ 100,00 (total combinado R$ 180,00).",
    professionalName: "Dr. Guilherme Taveira Dias",
    professionalRole: "M\xE9dico \u2014 Cl\xEDnico Geral",
    councilRegistration: "CRM/MT 17259",
    avatarUrl: "/doctor-avatar.png",
    avatarImgClass: "object-cover object-top scale-105",
    avatarBgClass: "bg-[#050806]",
    highlights: [
      "Avalia\xE7\xE3o cl\xEDnica de aten\xE7\xE3o, coordena\xE7\xE3o, reflexos, equil\xEDbrio e fun\xE7\xF5es executivas",
      "Pesquisa de sinais de seda\xE7\xE3o ou comprometimento psicomotor em uso terap\xEAutico",
      "Laudo M\xE9dico Psicomotor oficial assinado digitalmente ICP-Brasil (se indicado)",
      "Desconto autom\xE1tico para R$ 80,00 ao selecionar junto \xE0 Consulta de R$ 100,00"
    ],
    complementarySections: [
      {
        title: "Crit\xE9rios & Escopo T\xE9cnico do Laudo Psicomotor",
        items: [
          "Indicado para pacientes em tratamento canabinoide que necessitam comprova\xE7\xE3o cl\xEDnica de preserva\xE7\xE3o da capacidade psicomotora e cognitiva para condu\xE7\xE3o veicular ou atividades laborais (Art. 165 e 277 do CTB / Res. CONTRAN n\xBA 432/2013).",
          "Avalia\xE7\xE3o m\xE9dica estruturada de provas motoras, tempo de rea\xE7\xE3o, julgamento, mem\xF3ria operacional e aus\xEAncia de sinais de intoxica\xE7\xE3o aguda.",
          "Emiss\xE3o em PDF oficial com CRM/MT 17259 e certifica\xE7\xE3o ICP-Brasil, sempre condicionado aos achados cl\xEDnicos do exame."
        ]
      },
      {
        title: "Contrata\xE7\xE3o Avulsa ou Combinada",
        items: [
          "Avulso (sem a consulta de R$ 100,00): R$ 120,00.",
          "Combinado \xE0 Consulta M\xE9dica + Laudo Evolutivo (R$ 100,00): + R$ 80,00 (total de R$ 180,00 incluindo Retorno 30/45/90 dias, Receitas Nac./Imp., Laudo Inicial, Evolutivo e Psicomotor)."
        ]
      }
    ],
    complianceNote: "Avalia\xE7\xE3o t\xE9cnica independente sem garantia pr\xE9via de resultado ou prescri\xE7\xE3o (CFM).",
    includesDoctor: true
  },
  {
    id: "psicologo_acompanhamento",
    category: "psicologia",
    categoryLabel: "Psicologia",
    name: "Psic\xF3logo + Laudo de Acompanhamento",
    shortName: "Psic\xF3logo + Laudo de Acompanhamento",
    subtitle: "Sess\xE3o de Telepsicologia Individual + Relat\xF3rio/Laudo Psicol\xF3gico (CFP 06/2019)",
    description: "Sess\xE3o individual de avalia\xE7\xE3o e escuta cl\xEDnica por telepsicologia com Psic\xF3logo Cl\xEDnico habilitado no CRP, incluindo avalia\xE7\xE3o emocional estruturada, aplica\xE7\xE3o de instrumentos/escalas quando indicado e emiss\xE3o de Laudo ou Relat\xF3rio de Acompanhamento Psicol\xF3gico conforme a Resolu\xE7\xE3o CFP n\xBA 06/2019.",
    price: 150,
    priceNote: "Valor individual",
    badges: ["Telepsicologia CFP", "Escalas & Avalia\xE7\xE3o", "Laudo CFP 06/2019", "Sigilo \xC9tico"],
    returnPolicy: "Servi\xE7o 100% independente \u2014 pode ser contratado avulso ou junto \xE0 teleconsulta m\xE9dica, sem obriga\xE7\xE3o de pacote.",
    professionalName: "Marco Ant\xF4nio Boastik",
    professionalRole: "Psic\xF3logo Cl\xEDnico",
    councilRegistration: "CRP 08/49215",
    avatarUrl: "/pscologo.jpeg",
    avatarImgClass: "object-cover object-top scale-105",
    avatarBgClass: "bg-[#0A0812]",
    highlights: [
      "Sess\xE3o individual de telepsicologia em ambiente privado e sigiloso (e-Psi)",
      "Avalia\xE7\xE3o cl\xEDnica de ansiedade, sono, estresse, humor, TDAH e impacto funcional",
      "Aplica\xE7\xE3o de testes/escalas psicol\xF3gicas padronizadas quando clinicamente indicado",
      "Emiss\xE3o de Relat\xF3rio ou Laudo Psicol\xF3gico oficial (Resolu\xE7\xE3o CFP n\xBA 06/2019)"
    ],
    complementarySections: [
      {
        title: "Crit\xE9rios & Como funciona a Sess\xE3o Psicol\xF3gica",
        items: [
          "Atendimento remoto em sala privada no pr\xF3prio app, sob sigilo profissional garantido pelo C\xF3digo de \xC9tica (CFP n\xBA 010/2005).",
          "Escuta cl\xEDnica aprofundada voltada a fatores emocionais, manejo de ansiedade, depress\xE3o, estresse, dor cr\xF4nica, qualidade do sono e ades\xE3o ao cuidado."
        ]
      },
      {
        title: "Documenta\xE7\xE3o Psicol\xF3gica Emitida",
        items: [
          "Relat\xF3rio ou laudo psicol\xF3gico fundamentado nos achados cl\xEDnicos da avalia\xE7\xE3o, assinado por Marco Ant\xF4nio Boastik (CRP 08/49215) e disponibilizado em PDF no painel.",
          "Atua\xE7\xE3o aut\xF4noma da consulta m\xE9dica (n\xE3o inclui prescri\xE7\xE3o de medicamentos) e totalmente opcional."
        ]
      }
    ],
    complianceNote: "A emiss\xE3o de documento psicol\xF3gico depende dos achados da avalia\xE7\xE3o cl\xEDnica (Resolu\xE7\xF5es CFP n\xBA 09/2024 e n\xBA 06/2019). N\xE3o inclui prescri\xE7\xE3o m\xE9dica.",
    includesPsychologist: true
  },
  {
    id: "laudo_agronomico",
    category: "agronomia",
    categoryLabel: "Agronomia",
    name: "Laudo Agron\xF4mico",
    shortName: "Laudo Agron\xF4mico (CREA)",
    subtitle: "Parecer T\xE9cnico Agron\xF4mico para Autocultivo com Previs\xE3o de ART (CONFEA/CREA)",
    description: "Estudo e parecer t\xE9cnico-agron\xF4mico elaborado privativamente por Engenheiro Agr\xF4nomo habilitado no CREA-BA, com c\xE1lculo individualizado de biomassa, quantidade de plantas/sementes por ciclo e metodologia t\xE9cnica vinculada \xE0 prescri\xE7\xE3o m\xE9dica vigente, com previs\xE3o de ART (Lei n\xBA 6.496/1977).",
    price: 170,
    priceNote: "Valor individual",
    badges: ["CREA-BA Oficial", "C\xE1lculo de Plantas/Ciclo", "Previs\xE3o de ART"],
    returnPolicy: "Crit\xE9rio t\xE9cnico: exige prescri\xE7\xE3o m\xE9dica vigente com posologia di\xE1ria definida (pode ser feita na nossa consulta ou trazida de outro m\xE9dico).",
    professionalName: "Wilian Dalenogare Pereira",
    professionalRole: "Engenheiro Agr\xF4nomo",
    councilRegistration: "CREA-BA N\xBA 052193520-2",
    avatarUrl: "/assets/aistudio/Homem_de_camisa_branca_e__culos_escuros_fbd9aad1.png",
    avatarImgClass: "object-cover object-top scale-105",
    avatarBgClass: "bg-gradient-to-b from-slate-200 to-slate-300",
    highlights: [
      "Parecer t\xE9cnico elaborado e assinado por Engenheiro Agr\xF4nomo (CREA-BA 052193520-2)",
      "C\xE1lculo individualizado de biomassa, plantas por ciclo e sementes conforme a receita",
      "Previsto recolhimento de ART \u2014 Anota\xE7\xE3o de Responsabilidade T\xE9cnica (Lei n\xBA 6.496/1977)",
      "Entrega em PDF estruturado para instru\xE7\xE3o documental (como Habeas Corpus Preventivo)"
    ],
    complementarySections: [
      {
        title: "O que contempla o Laudo Agron\xF4mico",
        items: [
          "Dimensionamento t\xE9cnico da demanda bot\xE2nica anual, rendimento estimado por planta, n\xFAmero de ciclos e margem t\xE9cnica compat\xEDvel com a posologia m\xE9dica prescrita.",
          "Par\xE2metros agron\xF4micos completos de cultivo, substrato, fotoper\xEDodo e estimativa produtiva conforme atribui\xE7\xE3o privativa da Lei n\xBA 5.194/1966."
        ]
      },
      {
        title: "Requisitos & Limites Regulat\xF3rios",
        items: [
          "Requer prescri\xE7\xE3o m\xE9dica contendo a dosagem/posologia di\xE1ria para servir de base ao c\xE1lculo t\xE9cnico.",
          "Documento estritamente t\xE9cnico-agron\xF4mico: serve como subs\xEDdio t\xE9cnico pericial, mas n\xE3o substitui decis\xE3o judicial nem constitui licen\xE7a ou autoriza\xE7\xE3o de cultivo."
        ]
      }
    ],
    complianceNote: "Documento estritamente t\xE9cnico-agron\xF4mico. N\xE3o substitui decis\xE3o judicial nem constitui licen\xE7a ou autoriza\xE7\xE3o de cultivo.",
    includesAgronomist: true
  },
  {
    id: "farmaceutico_acompanhamento",
    category: "farmacia",
    categoryLabel: "Farm\xE1cia Cl\xEDnica",
    name: "Farmac\xEAutico Especialista \u2014 Acompanhamento Exclusivo",
    shortName: "Farmac\xEAutico \u2014 Acompanhamento Terap\xEAutico",
    subtitle: "Acompanhamento Farmacoterap\xEAutico, Titula\xE7\xE3o de Doses e Intera\xE7\xF5es Medicamentosas",
    description: "Acompanhamento farmacoterap\xEAutico exclusivo com Andr\xE9 Vilela (CRF-SP 126082), voltado \xE0 revis\xE3o criteriosa de intera\xE7\xF5es com medicamentos de uso cont\xEDnuo, orienta\xE7\xE3o pr\xE1tica de titula\xE7\xE3o de gotas/hor\xE1rios, escolha segura entre formula\xE7\xF5es nacionais ou importadas e monitoramento cont\xEDnuo da adapta\xE7\xE3o.",
    price: 165,
    priceNote: "Valor individual",
    badges: ["CRF-SP 126082", "Revis\xE3o de Intera\xE7\xF5es", "Titula\xE7\xE3o & Posologia"],
    returnPolicy: "Servi\xE7o opcional e independente voltado \xE0 seguran\xE7a farmacol\xF3gica e acompanhamento pr\xE1tico do uso das formula\xE7\xF5es prescritas.",
    professionalName: "Andr\xE9 Vilela",
    professionalRole: "Farmac\xEAutico Cl\xEDnico",
    councilRegistration: "CRF-SP 126082",
    avatarUrl: "/assets/aistudio/farmacann_andre_DJDFzOwObgC_0f5018fa.jpg",
    avatarImgClass: "object-cover object-[18%_16%] scale-125",
    avatarBgClass: "bg-[#0A131A]",
    highlights: [
      "Acompanhamento farmacoterap\xEAutico exclusivo com Andr\xE9 Vilela (CRF-SP 126082)",
      "An\xE1lise de intera\xE7\xF5es medicamentosas (citocromo P450 e rem\xE9dios de uso cont\xEDnuo)",
      "Orienta\xE7\xE3o detalhada de administra\xE7\xE3o, hor\xE1rios, contagem de gotas e titula\xE7\xE3o",
      "An\xE1lise de certificados de an\xE1lise (COA) e suporte para formula\xE7\xF5es nacionais e importadas"
    ],
    complementarySections: [
      {
        title: "Crit\xE9rios & Cuidado Farmac\xEAutico Personalizado",
        items: [
          "Ideal para pacientes que usam outras medica\xE7\xF5es cont\xEDnuas ou desejam acompanhamento pr\xF3ximo na titula\xE7\xE3o gradual para maximizar benef\xEDcios e reduzir efeitos adversos.",
          "Orienta\xE7\xE3o pr\xE1tica sobre conserva\xE7\xE3o, dilui\xE7\xE3o, via sublingual/oral, hor\xE1rios ideais e di\xE1rio de evolu\xE7\xE3o de sintomas."
        ]
      },
      {
        title: "Suporte T\xE9cnico em Formula\xE7\xF5es & COA",
        items: [
          "Esclarecimento t\xE9cnico sobre certificados de an\xE1lise (COA), concentra\xE7\xF5es (CBD, THC, CBG, CBN) e equival\xEAncia entre produtos prescritos.",
          "Atua\xE7\xE3o regulamentada pela Resolu\xE7\xE3o CFF n\xBA 585/2013 e Lei n\xBA 13.021/2014 (n\xE3o substitui consulta nem prescri\xE7\xE3o m\xE9dica)."
        ]
      }
    ],
    complianceNote: "Atua\xE7\xE3o cl\xEDnica farmac\xEAutica regulamentada pela Resolu\xE7\xE3o CFF n\xBA 585/2013. N\xE3o substitui consulta nem prescri\xE7\xE3o m\xE9dica.",
    includesPharmacist: true
  },
  {
    id: "farmaceutico_laudo_tecnico",
    category: "farmacia",
    categoryLabel: "Farm\xE1cia Cl\xEDnica",
    name: "Laudo T\xE9cnico Quantitativo ou Complementar (Farmac\xEAutico)",
    shortName: "Laudo T\xE9cnico Quantitativo / Complementar (Farmac\xEAutico)",
    subtitle: "C\xE1lculo Quantitativo de Canabinoides, Equival\xEAncia Posol\xF3gica e Laudo Farmacot\xE9cnico",
    description: "Elabora\xE7\xE3o de Laudo T\xE9cnico Quantitativo ou Laudo Complementar Farmac\xEAutico assinado por Andr\xE9 Vilela (CRF-SP 126082), com c\xE1lculo detalhado da demanda em miligramas de ativos (CBD/THC), equival\xEAncia entre concentra\xE7\xF5es, rendimento de extra\xE7\xE3o e fundamenta\xE7\xE3o farmacot\xE9cnica oficial.",
    price: 350,
    priceNote: "Valor individual",
    badges: ["CRF-SP 126082", "C\xE1lculo Quantitativo mg/mL", "Laudo Farmacot\xE9cnico"],
    returnPolicy: "Crit\xE9rio t\xE9cnico: elaborado a partir da prescri\xE7\xE3o m\xE9dica vigente e documenta\xE7\xE3o cl\xEDnica, entregue em PDF oficial assinado pelo Farmac\xEAutico.",
    professionalName: "Andr\xE9 Vilela",
    professionalRole: "Farmac\xEAutico Cl\xEDnico",
    councilRegistration: "CRF-SP 126082",
    avatarUrl: "/assets/aistudio/farmacann_andre_DJDFzOwObgC_0f5018fa.jpg",
    avatarImgClass: "object-cover object-[18%_16%] scale-125",
    avatarBgClass: "bg-[#0A131A]",
    highlights: [
      "Laudo t\xE9cnico quantitativo ou laudo farmac\xEAutico complementar individualizado",
      "C\xE1lculo farmacot\xE9cnico exato de demanda mensal/anual em mg, mg/mL e rendimentos",
      "An\xE1lise de perfil fitoqu\xEDmico, ve\xEDculos, estabilidade e par\xE2metros de qualidade (COA)",
      "Documento t\xE9cnico oficial em PDF assinado por profissional habilitado (CRF-SP 126082)"
    ],
    complementarySections: [
      {
        title: "Crit\xE9rios & An\xE1lise Quantitativa / Farmacot\xE9cnica",
        items: [
          "Indicado quando \xE9 necess\xE1rio comprovar tecnicamente a quantidade de canabinoides (CBD, THC, CBG, CBN), equival\xEAncia entre extratos/\xF3leos e rendimento farmacot\xE9cnico para processos ou protocolos.",
          "Comparativo t\xE9cnico de concentra\xE7\xF5es, ve\xEDculos carreadores, padroniza\xE7\xE3o de extratos e par\xE2metros de pureza laboratorial."
        ]
      },
      {
        title: "Entrega & Conformidade CFF/CRF",
        items: [
          "Documento emitido em PDF oficial assinado por Andr\xE9 Vilela \u2014 Farmac\xEAutico Cl\xEDnico (CRF-SP 126082).",
          "Elaborado mediante an\xE1lise da documenta\xE7\xE3o cl\xEDnica e prescri\xE7\xE3o m\xE9dica vigente (Resolu\xE7\xE3o CFF n\xBA 585/2013)."
        ]
      }
    ],
    complianceNote: "Documento t\xE9cnico-farmac\xEAutico emitido mediante an\xE1lise da documenta\xE7\xE3o cl\xEDnica/prescri\xE7\xE3o vigente (Resolu\xE7\xE3o CFF n\xBA 585/2013).",
    includesPharmacist: true
  }
];
var SERVICE_BY_ID = INDIVIDUAL_SERVICES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {}
);
function getServicesByIds(ids) {
  const unique = Array.from(new Set(ids));
  return unique.map((id) => SERVICE_BY_ID[id]).filter((item) => Boolean(item));
}
function getEffectiveServicePrice(serviceId, selectedIds) {
  const item = SERVICE_BY_ID[serviceId];
  if (!item) return 0;
  if (serviceId === "consulta_psicomotor" && selectedIds.includes("consulta_evolutivo")) {
    return 80;
  }
  return item.price;
}
function calculateServicesTotal(ids) {
  const unique = Array.from(new Set(ids));
  const total = getServicesByIds(unique).reduce(
    (sum, item) => sum + getEffectiveServicePrice(item.id, unique),
    0
  );
  return Math.round(total * 100) / 100;
}

// src/utils/commissionCalculator.ts
var COMPLETE_PLAN_COMMISSION_CAP = 249.9;
var LEGACY_COMPLETE_PLAN_GROSS = 399.9;
var PSYCHOLOGIST_SERVICE_PRICE = 150;
function isCommissionEligibleCategory(category) {
  return category === "medicina" || category === "agronomia";
}
function isCommissionEligibleServiceId(serviceId) {
  const item = SERVICE_BY_ID[serviceId];
  if (!item) return false;
  return isCommissionEligibleCategory(item.category);
}
function isCompletePackagePlan(opts) {
  const key = (opts.planKey || "").trim().toLowerCase();
  if (key === "complete" || key === "completo" || key === "360") {
    return true;
  }
  const name = (opts.planName || "").trim().toLowerCase();
  if (name.includes("plano completo") || name.includes("completo 360") || name.includes("completo vip") || name.includes("multidisciplinar") || (name.includes("m\xE9dico") || name.includes("medico")) && name.includes("psic")) {
    return true;
  }
  return false;
}
function inferServiceIdsFromPlanName(planName, planKey) {
  const key = (planKey || "").trim().toLowerCase();
  const name = (planName || "").trim().toLowerCase();
  const ids = [];
  if (key === "psychologist" || key === "psicologo") {
    return ["psicologo_acompanhamento"];
  }
  if (!name) return ids;
  const hasPsych = name.includes("psic\xF3logo") || name.includes("psicologo") || name.includes("psicologia") || name.includes("telepsicologia") || name.includes("marco ant\xF4nio") || name.includes("marco antonio");
  const hasAgron = name.includes("agron\xF4mico") || name.includes("agronomico") || name.includes("agronomia") || name.includes("crea");
  const hasEvolutivo = name.includes("evolutivo");
  const hasPsicomotor = name.includes("psicomotor");
  const hasEssencial = name.includes("consulta m\xE9dica inicial") || name.includes("consulta medica inicial") || name.includes("laudo inicial") && !hasEvolutivo || name === "essencial" || name === "consulta essencial";
  const hasPharmQuant = name.includes("quantitativo") || name.includes("laudo t\xE9cnico") && name.includes("farmac") || name.includes("laudo tecnico") && name.includes("farmac");
  const hasPharmFollow = !hasPharmQuant && (name.includes("farmac\xEAutico") || name.includes("farmaceutico") || name.includes("farm\xE1cia") || name.includes("farmacia"));
  if (hasEssencial) ids.push("consulta_essencial");
  if (hasEvolutivo) ids.push("consulta_evolutivo");
  if (hasPsicomotor) ids.push("consulta_psicomotor");
  if (hasPsych) ids.push("psicologo_acompanhamento");
  if (hasAgron) ids.push("laudo_agronomico");
  if (hasPharmQuant) ids.push("farmaceutico_laudo_tecnico");
  if (hasPharmFollow) ids.push("farmaceutico_acompanhamento");
  return ids;
}
function round2(v) {
  return Math.round(Math.max(0, v) * 100) / 100;
}
function resolveCommissionBase(opts) {
  let netPaid = Math.max(0, Number(opts.paidPrice || 0));
  const orig = Number(opts.originalPrice || 0);
  const discApplied = Number(opts.discountApplied || 0);
  if (orig > 0 && discApplied > 0 && netPaid >= orig - 0.01) {
    netPaid = Math.max(0, orig - discApplied);
  }
  netPaid = round2(netPaid);
  if (netPaid <= 0) {
    return { baseAmount: 0, hasExcludedServices: false };
  }
  const rawIds = Array.isArray(opts.selectedServiceIds) ? opts.selectedServiceIds.filter((id) => Boolean(SERVICE_BY_ID[id])) : [];
  const uniqueIds = Array.from(new Set(rawIds));
  if (uniqueIds.length > 0) {
    const catalogTotal = calculateServicesTotal(uniqueIds);
    const eligibleCatalogTotal = uniqueIds.reduce((sum, id) => {
      if (!isCommissionEligibleServiceId(id)) return sum;
      return sum + getEffectiveServicePrice(id, uniqueIds);
    }, 0);
    const hasPsych = uniqueIds.includes("psicologo_acompanhamento");
    const hasExcluded = eligibleCatalogTotal < catalogTotal - 5e-3;
    const baseAmount = catalogTotal > 0 ? round2(netPaid * (eligibleCatalogTotal / catalogTotal)) : 0;
    let exclusionNote;
    if (hasExcluded) {
      if (baseAmount <= 0) {
        exclusionNote = hasPsych ? "Sem comiss\xE3o (Psic\xF3logo)" : "Sem comiss\xE3o (apenas M\xE9dico e Eng. Agr\xF4nomo)";
      } else {
        exclusionNote = hasPsych ? "Sem parcela do Psic\xF3logo" : "Apenas M\xE9dico e Eng. Agr\xF4nomo";
      }
    }
    return { baseAmount, hasExcludedServices: hasExcluded, exclusionNote };
  }
  const key = (opts.planKey || "").trim().toLowerCase();
  const name = (opts.planName || "").trim().toLowerCase();
  const mentionsDoctorOrAgron = name.includes("m\xE9dic") || name.includes("medic") || name.includes("consulta") || name.includes("evolutivo") || name.includes("psicomotor") || name.includes("essencial") || name.includes("vip") || name.includes("premium") || name.includes("agron") || name.includes("crea") || name.includes("completo") || name.includes("360") || name.includes("multidisciplinar");
  const mentionsPsych = key === "psychologist" || key === "psicologo" || name.includes("psic\xF3logo") || name.includes("psicologo") || name.includes("psicologia") || name.includes("telepsicologia") || name.includes("marco ant\xF4nio") || name.includes("marco antonio");
  const mentionsPharm = name.includes("farmac\xEAutico") || name.includes("farmaceutico") || name.includes("farm\xE1cia") || name.includes("farmacia");
  if (key === "psychologist" || key === "psicologo" || mentionsPsych && !mentionsDoctorOrAgron && !mentionsPharm) {
    return {
      baseAmount: 0,
      hasExcludedServices: true,
      exclusionNote: "Sem comiss\xE3o (Psic\xF3logo)"
    };
  }
  if (mentionsPharm && !mentionsDoctorOrAgron) {
    return {
      baseAmount: 0,
      hasExcludedServices: true,
      exclusionNote: "Sem comiss\xE3o (apenas M\xE9dico e Eng. Agr\xF4nomo)"
    };
  }
  const inferredIds = inferServiceIdsFromPlanName(opts.planName, opts.planKey);
  if (inferredIds.length >= 2 || inferredIds.length === 1 && !isCommissionEligibleServiceId(inferredIds[0])) {
    const catalogTotal = calculateServicesTotal(inferredIds);
    const eligibleCatalogTotal = inferredIds.reduce((sum, id) => {
      if (!isCommissionEligibleServiceId(id)) return sum;
      return sum + getEffectiveServicePrice(id, inferredIds);
    }, 0);
    const hasPsych = inferredIds.includes("psicologo_acompanhamento");
    const hasExcluded = eligibleCatalogTotal < catalogTotal - 5e-3;
    const baseAmount = catalogTotal > 0 ? round2(netPaid * (eligibleCatalogTotal / catalogTotal)) : 0;
    return {
      baseAmount,
      hasExcludedServices: hasExcluded,
      exclusionNote: hasExcluded ? baseAmount <= 0 ? hasPsych ? "Sem comiss\xE3o (Psic\xF3logo)" : "Sem comiss\xE3o (apenas M\xE9dico e Eng. Agr\xF4nomo)" : hasPsych ? "Sem parcela do Psic\xF3logo" : "Apenas M\xE9dico e Eng. Agr\xF4nomo" : void 0
    };
  }
  if (isCompletePackagePlan({ planKey: opts.planKey, planName: opts.planName, price: netPaid })) {
    let baseAmount = 0;
    if (orig > PSYCHOLOGIST_SERVICE_PRICE) {
      const eligibleGross = Math.max(0, orig - PSYCHOLOGIST_SERVICE_PRICE);
      baseAmount = round2(netPaid * (eligibleGross / orig));
    } else if (netPaid > 250) {
      baseAmount = round2(netPaid * (COMPLETE_PLAN_COMMISSION_CAP / LEGACY_COMPLETE_PLAN_GROSS));
    } else {
      const discPct = Math.max(0, Math.min(100, Number(opts.discountPercent || 0)));
      const netPsychPortion = PSYCHOLOGIST_SERVICE_PRICE * (1 - discPct / 100);
      baseAmount = round2(Math.max(0, netPaid - netPsychPortion));
    }
    return {
      baseAmount,
      hasExcludedServices: true,
      exclusionNote: baseAmount <= 0 ? "Sem comiss\xE3o (Psic\xF3logo)" : "Sem parcela do Psic\xF3logo"
    };
  }
  return { baseAmount: netPaid, hasExcludedServices: false };
}
function calculateAffiliateCommission(opts) {
  const pct = Math.max(0, Number(opts.commissionPercentage || 0));
  const { baseAmount, hasExcludedServices, exclusionNote } = resolveCommissionBase(opts);
  const commissionValue = pct > 0 && baseAmount > 0 ? round2(baseAmount * pct / 100) : 0;
  return {
    baseAmount,
    commissionValue,
    hasExcludedServices,
    isCappedToVipBase: hasExcludedServices,
    exclusionNote
  };
}

// server.ts
import_dotenv.default.config();
(0, import_lite.setLogLevel)("silent");
var firebaseApp = (0, import_app.initializeApp)(firebase_applet_config_default);
var db = (0, import_lite.getFirestore)(firebaseApp, firebase_applet_config_default.firestoreDatabaseId);
process.on("uncaughtException", (err) => {
  console.error("[SERVER] Uncaught Exception (prevented crash):", err);
});
process.on("unhandledRejection", (reason) => {
  console.error("[SERVER] Unhandled Rejection (prevented crash):", reason);
});
var app = (0, import_express.default)();
function startServer() {
  const PORT = process.env.PORT || 3e3;
  app.use(import_express.default.json({ limit: "50mb" }));
  app.use(import_express.default.urlencoded({ limit: "50mb", extended: true }));
  app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS");
    res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization");
    if (req.method === "OPTIONS") {
      return res.sendStatus(200);
    }
    next();
  });
  const getMpClient = async () => {
    let token = process.env.MERCADO_PAGO_ACCESS_TOKEN || "";
    if (!token || token === "123456" || token === "TEST_TOKEN") {
      try {
        const snap = await (0, import_lite.getDoc)((0, import_lite.doc)(db, "settings", "mercadopago"));
        if (snap.exists() && snap.data()?.accessToken) {
          token = snap.data().accessToken;
        }
      } catch (err) {
        console.warn("[MP] N\xE3o foi poss\xEDvel consultar token no Firestore:", err);
      }
    }
    if (!token || token === "123456" || token === "TEST_TOKEN") {
      return null;
    }
    return {
      client: new import_mercadopago.MercadoPagoConfig({ accessToken: token }),
      token
    };
  };
  const geminiKey = process.env.GEMINI_API_KEY || "";
  console.log("-----------------------------------------");
  console.log("\u{1F6F0}\uFE0F MONITORAMENTO DE CONFIGURA\xC7\xC3O:");
  console.log("Gemini IA:", geminiKey ? `\u2705 ATIVO (${geminiKey.substring(0, 10)}...)` : "\u274C AUSENTE");
  console.log("CWD:", process.cwd());
  console.log("-----------------------------------------");
  const UPLOADS_DIR = import_node_path.default.join(process.cwd(), "uploads");
  try {
    if (!import_node_fs.default.existsSync(UPLOADS_DIR)) {
      import_node_fs.default.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
  } catch (dirErr) {
    console.warn("[UPLOADS] N\xE3o foi poss\xEDvel criar pasta uploads:", dirErr);
  }
  app.post("/api/upload", async (req, res) => {
    try {
      const { filename, data, type } = req.body;
      if (!data) {
        return res.status(400).json({ error: "Nenhum dado enviado" });
      }
      const fileExt = import_node_path.default.extname(filename || "documento.pdf") || ".pdf";
      const cleanBaseName = import_node_path.default.basename(filename || "arquivo", fileExt).replace(/[^a-zA-Z0-9_\-]/g, "_");
      const uniqueFileName = `${Date.now()}_${cleanBaseName}${fileExt}`;
      const filePath = import_node_path.default.join(UPLOADS_DIR, uniqueFileName);
      const base64Data = data.includes(";base64,") ? data.split(";base64,")[1] : data;
      const buffer = Buffer.from(base64Data, "base64");
      import_node_fs.default.writeFileSync(filePath, buffer);
      const CHUNK_SIZE = 6e5;
      if (base64Data.length <= CHUNK_SIZE) {
        try {
          await (0, import_lite.setDoc)((0, import_lite.doc)(db, "stored_files", uniqueFileName), {
            filename: uniqueFileName,
            originalName: filename || uniqueFileName,
            base64Data,
            chunkCount: 0,
            type: type || "application/pdf",
            size: buffer.length,
            createdAt: (/* @__PURE__ */ new Date()).toISOString()
          });
        } catch (fsErr) {
          console.warn("[UPLOAD] Erro ao salvar no Firestore (continuando com arquivo local):", fsErr);
        }
      } else if (base64Data.length <= CHUNK_SIZE * 12) {
        try {
          const chunks = [];
          for (let i = 0; i < base64Data.length; i += CHUNK_SIZE) {
            chunks.push(base64Data.slice(i, i + CHUNK_SIZE));
          }
          await (0, import_lite.setDoc)((0, import_lite.doc)(db, "stored_files", uniqueFileName), {
            filename: uniqueFileName,
            originalName: filename || uniqueFileName,
            chunkCount: chunks.length,
            type: type || "application/pdf",
            size: buffer.length,
            createdAt: (/* @__PURE__ */ new Date()).toISOString()
          });
          await Promise.all(
            chunks.map(
              (chunk, idx) => (0, import_lite.setDoc)((0, import_lite.doc)(db, "stored_files", uniqueFileName, "chunks", String(idx)), {
                index: idx,
                data: chunk
              })
            )
          );
        } catch (fsErr) {
          console.warn("[UPLOAD] Erro ao salvar arquivo em chunks no Firestore:", fsErr);
        }
      }
      const fileUrl = `/api/files/${uniqueFileName}`;
      console.log(`[UPLOAD] Arquivo salvo com sucesso: ${uniqueFileName} (${buffer.length} bytes)`);
      res.json({
        success: true,
        url: fileUrl,
        fileId: uniqueFileName,
        name: filename || uniqueFileName,
        size: buffer.length,
        type: type || "application/pdf"
      });
    } catch (err) {
      console.error("[UPLOAD] Erro ao salvar arquivo:", err);
      res.status(500).json({ error: err.message });
    }
  });
  app.get("/api/files/:filename", async (req, res) => {
    try {
      const safeFilename = import_node_path.default.basename(req.params.filename);
      const filePath = import_node_path.default.join(UPLOADS_DIR, safeFilename);
      const ext = import_node_path.default.extname(safeFilename).toLowerCase();
      let contentType = "application/octet-stream";
      if (ext === ".pdf") contentType = "application/pdf";
      else if (ext === ".png") contentType = "image/png";
      else if (ext === ".jpg" || ext === ".jpeg") contentType = "image/jpeg";
      else if (ext === ".webp") contentType = "image/webp";
      const isInline = req.query.inline === "1" || req.query.view === "1";
      const disposition = isInline ? "inline" : "attachment";
      if (import_node_fs.default.existsSync(filePath)) {
        res.setHeader("Content-Type", contentType);
        res.setHeader("Content-Disposition", `${disposition}; filename="${encodeURIComponent(safeFilename)}"`);
        res.setHeader("Cache-Control", "public, max-age=86400");
        return res.sendFile(filePath);
      }
      try {
        const fileDoc = await (0, import_lite.getDoc)((0, import_lite.doc)(db, "stored_files", safeFilename));
        if (fileDoc.exists()) {
          const fileData = fileDoc.data();
          let fullBase64 = fileData?.base64Data || "";
          if (!fullBase64 && fileData?.chunkCount && Number(fileData.chunkCount) > 0) {
            const chunksSnap = await (0, import_lite.getDocs)((0, import_lite.collection)(db, "stored_files", safeFilename, "chunks"));
            if (!chunksSnap.empty) {
              const sortedChunks = chunksSnap.docs.map((d) => d.data()).sort((a, b) => Number(a.index || 0) - Number(b.index || 0));
              fullBase64 = sortedChunks.map((c) => c.data || "").join("");
            }
          }
          if (fullBase64) {
            const buffer = Buffer.from(fullBase64, "base64");
            firestoreTrafficGuard.recordRead("api_files_fallback", 1 + Number(fileData?.chunkCount || 0), buffer.length);
            try {
              import_node_fs.default.writeFileSync(filePath, buffer);
            } catch (_) {
            }
            res.setHeader("Content-Type", fileData.type || contentType);
            res.setHeader("Content-Disposition", `${disposition}; filename="${encodeURIComponent(safeFilename)}"`);
            res.setHeader("Content-Length", buffer.length);
            res.setHeader("Cache-Control", "public, max-age=86400");
            return res.send(buffer);
          }
        }
      } catch (fsErr) {
        console.warn("[FILES] Erro ao consultar Firestore:", fsErr);
      }
      return res.status(404).json({ error: "Arquivo n\xE3o encontrado." });
    } catch (err) {
      console.error("[FILES] Erro:", err);
      res.status(500).json({ error: "Erro ao carregar arquivo." });
    }
  });
  const vapidPublic = (process.env.VAPID_PUBLIC_KEY || "BNhGkh4NPQdL5-v97cIGWleXsEuVlZiW6YGu3866y33lZuMB_INQ-nJh0Ff-DECy-uIO-E2X4KdDvEw2oo0--Aw").trim();
  const vapidPrivate = (process.env.VAPID_PRIVATE_KEY || "qQnw0dxc2m0c1fFN444rwuE0mWbZrrYeiQcbTKeXy8M").trim();
  try {
    import_web_push.default.setVapidDetails("mailto:lucasdanieltrader@gmail.com", vapidPublic, vapidPrivate);
  } catch (vapidErr) {
    console.warn("[PUSH] Aviso ao configurar chaves VAPID:", vapidErr);
  }
  app.get("/api/health", (req, res) => {
    res.status(200).json({ status: "ok", uptime: process.uptime() });
  });
  app.get("/api/vapid-public-key", (req, res) => {
    res.send(vapidPublic);
  });
  app.post("/api/send-push", async (req, res) => {
    const { userId, title, body, url } = req.body;
    console.log("[PUSH] Request received for userId:", userId, "Title:", title);
    if (!userId) {
      console.warn("[PUSH] No userId provided");
      return res.status(400).json({ error: "No userId" });
    }
    try {
      const userDoc = await (0, import_lite.getDoc)((0, import_lite.doc)(db, "users", userId));
      if (!userDoc.exists()) {
        console.warn("[PUSH] User not found in DB:", userId);
        return res.status(404).json({ error: "User not found" });
      }
      const userData = userDoc.data();
      const subscription = userData.pushSubscription;
      if (!subscription) {
        console.warn("[PUSH] User has no push subscription:", userId);
        return res.status(400).json({ error: "User has no push subscription" });
      }
      await import_web_push.default.sendNotification(subscription, JSON.stringify({ title, body, url }), { urgency: "high", TTL: 86400 });
      console.log("[PUSH] Successfully sent Web Push to:", userId);
      res.json({ success: true });
    } catch (error) {
      console.error("[PUSH] Error sending Web Push:", error);
      res.status(500).json({ error: "Failed" });
    }
  });
  const QUEUE_CACHE_FILE = import_node_path.default.join(process.cwd(), "server_queue_cache.json");
  const loadServerQueue = () => {
    try {
      if (import_node_fs.default.existsSync(QUEUE_CACHE_FILE)) {
        const raw = import_node_fs.default.readFileSync(QUEUE_CACHE_FILE, "utf-8");
        return JSON.parse(raw);
      }
    } catch (e) {
      console.warn("[QUEUE CACHE] Error loading:", e);
    }
    return [];
  };
  const saveServerQueue = (items) => {
    try {
      import_node_fs.default.writeFileSync(QUEUE_CACHE_FILE, JSON.stringify(items, null, 2), "utf-8");
    } catch (e) {
      console.warn("[QUEUE CACHE] Error saving:", e);
    }
  };
  try {
    const currentQueue = loadServerQueue();
    const mariaExists = currentQueue.some((p) => p.id === "hrQazJzMxJRsmgK5sQdMk3lJY9B2" || p.email === "mariacarolb@hotmail.com.br");
    if (!mariaExists) {
      currentQueue.unshift({
        id: "hrQazJzMxJRsmgK5sQdMk3lJY9B2",
        patientName: "Maria Carolina dos Santos Benvenutti",
        email: "mariacarolb@hotmail.com.br",
        phone: "(54) 99989-9264",
        cpf: "009.185.260-94",
        birthDate: "07/06/1999",
        tier: "basic",
        isPremium: false,
        plan: "basic",
        status: "waiting",
        joinedAt: (/* @__PURE__ */ new Date()).toISOString(),
        hasUnread: true,
        lastMessageAt: (/* @__PURE__ */ new Date()).toISOString(),
        lastMessageText: "Paciente aguardando consulta com o m\xE9dico.",
        answers: {
          objectives: ["Ansiedade e Estresse"],
          intensity: "5",
          duration: "anos",
          description: "tenho ansiedade e fico muito nervosa sempre com questoes do dia a dia, no trabalho, em casa, minha cabe\xE7a esta sempre pensando e me cobrando ",
          cannabis: true,
          cannabis_details: "fa\xE7o o uso onde me auxilia muito com a ansiedade e estresse ",
          sex: "F",
          weight: "65",
          height: "1.67",
          phone: "(54) 99989-9264",
          birthDate: "07/06/1999",
          cpf: "009.185.260-94",
          diseaseOrigin: "com o decorrer do tempo e as muitas cobran\xE7as de rotina como ser m\xE3e, responsabilidades de vida adulta, algumas press\xF5es familiares come\xE7aram a cada vez pesar mais em aspectos variados da minha vida "
        }
      });
      saveServerQueue(currentQueue);
    }
  } catch (err) {
    console.warn("[QUEUE SEED] Warning:", err);
  }
  const isMecuraPayment = (p) => {
    if (!p || p.status !== "approved" && p.status !== "completed") return false;
    const idStr = String(p.id || p.mpId || "");
    if (!/^\d+$/.test(idStr)) return false;
    const gross = Number(p.transaction_amount ?? p.grossValue ?? p.value ?? 0);
    const refunded = Number(p.transaction_amount_refunded ?? 0);
    if (gross <= 0 || refunded >= gross) return false;
    if (p.operation_type === "pos_payment" || p.operation_type === "money_transfer") return false;
    const desc = (p.description || p.type || "").toLowerCase();
    const hasMeta = Boolean(
      p.metadata && (p.metadata.patient_id || p.metadata.patient_name || p.metadata.plan || p.metadata.selected_service_ids || p.metadata.is_premium !== void 0 || p.metadata.coupon_code !== void 0)
    );
    return desc.includes("mecura") || desc.includes("consulta") || desc.includes("laudo") || desc.includes("farmac") || desc.includes("agron") || desc.includes("psic") || desc.includes("acompanhamento") || desc.includes("acesso vip") || desc.includes("plano completo") || hasMeta;
  };
  const resolvePaymentPlan = (payment) => {
    const grossValue = Number(payment.transaction_amount ?? payment.grossValue ?? payment.value) || 0;
    const netReceivedAmount = Number(payment.transaction_details?.net_received_amount ?? payment.netReceivedAmount ?? grossValue) || 0;
    const feeAmount = Number(Math.max(0, grossValue - netReceivedAmount).toFixed(2));
    const val = netReceivedAmount;
    const rawDesc = String(payment.description || payment.type || "").trim();
    const desc = rawDesc.toLowerCase();
    const metaPlan = payment.metadata?.plan || payment.plan || payment.selectedOffer;
    const rawServiceIds = payment.metadata?.selected_service_ids || payment.selectedServiceIds;
    const selectedServiceIds = Array.isArray(rawServiceIds) ? rawServiceIds : typeof rawServiceIds === "string" && rawServiceIds.trim() ? rawServiceIds.split(",").map((s) => s.trim()).filter(Boolean) : [];
    let plan = "basic";
    if (metaPlan === "complete" || metaPlan === "premium" || metaPlan === "psychologist" || metaPlan === "basic") {
      plan = metaPlan;
    } else if (desc.includes("completo") || desc.includes("360")) {
      plan = "complete";
    } else if ((desc.includes("psic\xF3logo") || desc.includes("psicologo") || desc.includes("marco ant\xF4nio")) && !desc.includes("consulta") && !desc.includes("m\xE9dico")) {
      plan = "psychologist";
    } else if (desc.includes("vip") || desc.includes("premium") || desc.includes("agron") || desc.includes("farmac") || desc.includes("psicomotor") || desc.includes("evolutivo") || grossValue >= 100 || payment.metadata?.is_premium === true) {
      plan = "premium";
    } else {
      plan = "basic";
    }
    const isPrem = plan === "premium" || plan === "complete";
    const queueType = plan === "psychologist" ? "psychologist" : "doctor";
    const allowDualChat = plan === "complete";
    const cleanDescriptionLabel = rawDesc.replace(/\s*-\s*Mecura$/i, "").trim();
    const typeLabel = cleanDescriptionLabel || (plan === "complete" ? "Atendimento Multidisciplinar (M\xE9dico + Psic\xF3logo)" : plan === "premium" ? "Servi\xE7os Cl\xEDnicos / Laudos Mecura" : plan === "psychologist" ? "Psic\xF3logo + Laudo de Acompanhamento" : "Consulta M\xE9dica Inicial");
    return { plan, isPrem, queueType, allowDualChat, typeLabel, val, netReceivedAmount, grossValue, feeAmount, selectedServiceIds };
  };
  const processApprovedPayment = async (payment) => {
    try {
      if (!isMecuraPayment(payment)) return;
      const { plan: resolvedPlan, isPrem, queueType: resolvedQueueType, allowDualChat, typeLabel, val, netReceivedAmount, grossValue, feeAmount, selectedServiceIds } = resolvePaymentPlan(payment);
      const rawPayerEmail = payment.metadata?.patient_email || payment.payer?.email || "";
      const payerEmail = rawPayerEmail && !String(rawPayerEmail).toLowerCase().includes("xxx") ? rawPayerEmail : "";
      const rawFirst = payment.payer?.first_name && !String(payment.payer.first_name).toLowerCase().includes("xxx") ? payment.payer.first_name : "";
      const rawLast = payment.payer?.last_name && !String(payment.payer.last_name).toLowerCase().includes("xxx") ? payment.payer.last_name : "";
      const payerName = payment.metadata?.patient_name || (rawFirst ? `${rawFirst} ${rawLast}`.trim() : "Paciente");
      const patientId = payment.external_reference || payment.metadata?.patient_id;
      const metaCouponCode = payment.metadata?.coupon_code || "";
      const metaCouponId = payment.metadata?.coupon_id || "";
      const metaAffiliateName = payment.metadata?.affiliate_name || "";
      const metaCommPct = Number(payment.metadata?.commission_percentage || 0);
      const metaViaLink = Boolean(payment.metadata?.via_link);
      const metaOrigPrice = Number(payment.metadata?.original_price || grossValue);
      const metaDiscountApplied = Number(Math.max(0, metaOrigPrice - grossValue).toFixed(2));
      const metaCalc = calculateAffiliateCommission({
        paidPrice: grossValue,
        commissionPercentage: metaCommPct,
        selectedServiceIds,
        planKey: resolvedPlan,
        planName: typeLabel,
        originalPrice: metaOrigPrice,
        discountApplied: metaDiscountApplied
      });
      const metaCommVal = metaCalc.commissionValue;
      const paymentDoc = {
        mpId: String(payment.id),
        type: typeLabel,
        value: netReceivedAmount,
        netReceivedAmount,
        grossValue,
        feeAmount,
        originalValue: metaOrigPrice,
        plan: resolvedPlan,
        selectedOffer: resolvedPlan,
        ...selectedServiceIds.length > 0 ? { selectedServiceIds, servicesSummary: typeLabel } : {},
        queueType: resolvedQueueType,
        allowDualChat,
        isPremium: isPrem,
        isRealMpPayment: true,
        status: payment.status || "approved",
        date: payment.date_approved || payment.date_created || (/* @__PURE__ */ new Date()).toISOString(),
        payerEmail: payerEmail || "",
        payerName: payerName || "Paciente",
        patientId: patientId || "",
        paymentMethod: payment.payment_method_id || "pix",
        ...metaCouponCode ? {
          couponCode: metaCouponCode,
          couponId: metaCouponId || metaCouponCode,
          affiliateName: metaAffiliateName,
          commissionPercentage: metaCommPct,
          commissionBaseAmount: metaCalc.baseAmount,
          commissionValue: metaCommVal,
          viaReferralLink: metaViaLink
        } : {}
      };
      await (0, import_lite.setDoc)((0, import_lite.doc)(db, "payments", String(payment.id)), paymentDoc, { merge: true });
      let targetPatientId = patientId;
      let resolvedPatientName = payerName;
      let existingAnswers = {};
      let existingPhone = "";
      let existingCpf = "";
      let existingBirthDate = "";
      const isRealPatientEmail = (em) => {
        const c = (em || "").trim().toLowerCase();
        return !!(c && c.includes("@") && !c.includes("sem-email") && c !== "paciente@mecura.com" && c !== "paciente@mercura.com" && c !== "paciente.consulta@mecura.com");
      };
      if (!targetPatientId && isRealPatientEmail(payerEmail)) {
        try {
          const cleanMail = payerEmail.toLowerCase().trim();
          const uSnap = await (0, import_lite.getDocs)((0, import_lite.query)((0, import_lite.collection)(db, "users"), (0, import_lite.where)("email", "==", cleanMail)));
          if (!uSnap.empty) {
            targetPatientId = uSnap.docs[0].id;
            const uData = uSnap.docs[0].data();
            resolvedPatientName = uData.name || payerName;
            existingAnswers = uData.answers || {};
            existingPhone = uData.phone || "";
            existingCpf = uData.cpf || "";
            existingBirthDate = uData.birthDate || "";
          }
        } catch (qErr) {
        }
      }
      if (!targetPatientId) {
        targetPatientId = isRealPatientEmail(payerEmail) ? `user_${payerEmail.replace(/[^a-zA-Z0-9]/g, "_")}` : `mp_${payment.id}`;
      }
      if (existingPhone === "" && targetPatientId) {
        try {
          const userSnap = await (0, import_lite.getDoc)((0, import_lite.doc)(db, "users", targetPatientId));
          if (userSnap.exists()) {
            const uData = userSnap.data();
            if (uData.name) resolvedPatientName = uData.name;
            existingAnswers = uData.answers || {};
            existingPhone = uData.phone || "";
            existingCpf = uData.cpf || "";
            existingBirthDate = uData.birthDate || "";
          }
        } catch (err) {
          console.warn("[PAYMENT PROCESS] Erro ao buscar user:", err);
        }
      }
      const queueDocRef = (0, import_lite.doc)(db, "queue", targetPatientId);
      const queuePayload = {
        id: targetPatientId,
        patientName: resolvedPatientName,
        name: resolvedPatientName,
        email: payerEmail || "",
        phone: existingPhone,
        cpf: existingCpf,
        birthDate: existingBirthDate,
        answers: {
          ...existingAnswers || {},
          ...selectedServiceIds.length > 0 ? { selectedServiceIds } : {},
          ...typeLabel ? { servicesSummary: typeLabel } : {}
        },
        tier: isPrem ? "Premium" : "basic",
        isPremium: isPrem,
        plan: resolvedPlan,
        selectedOffer: resolvedPlan,
        ...selectedServiceIds.length > 0 ? { selectedServiceIds } : {},
        servicesSummary: typeLabel,
        paidAmount: grossValue,
        lastPaymentAmount: grossValue,
        queueType: resolvedQueueType,
        allowDualChat,
        joinedAt: payment.date_approved || (/* @__PURE__ */ new Date()).toISOString(),
        status: "waiting",
        pagamento_consulta: true,
        pagamento_premium: isPrem,
        hasPaid: true,
        isPaid: true,
        hasUnread: true,
        lastMessageText: resolvedQueueType === "psychologist" ? "Aguardando atendimento psicol\xF3gico" : allowDualChat ? `${typeLabel} \u2014 Aguardando atendimento` : `${typeLabel} \u2014 Aguardando atendimento m\xE9dico`,
        lastMessageAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      await (0, import_lite.setDoc)(queueDocRef, queuePayload, { merge: true });
      console.log(`[PAYMENT APPROVED] Paciente ${resolvedPatientName} (${targetPatientId}) colocado na fila de espera com plano ${resolvedPlan} (${typeLabel} - R$ ${grossValue.toFixed(2)})!`);
      await (0, import_lite.setDoc)((0, import_lite.doc)(db, "users", targetPatientId), {
        pagamento_consulta: true,
        pagamento_premium: isPrem,
        hasPaid: true,
        isPaid: true,
        isPremium: isPrem,
        plan: resolvedPlan,
        selectedOffer: resolvedPlan,
        ...selectedServiceIds.length > 0 ? { selectedServiceIds } : {},
        servicesSummary: typeLabel,
        paidAmount: grossValue,
        lastPaymentAmount: grossValue,
        queueType: resolvedQueueType,
        allowDualChat,
        tier: isPrem ? "Premium" : "basic",
        inQueue: true,
        isConsultationFinished: false,
        consultationActive: false,
        consultationStatus: "waiting",
        lastPaymentId: String(payment.id),
        lastPaymentDate: (/* @__PURE__ */ new Date()).toISOString(),
        ...metaCouponCode ? {
          usedCouponCode: metaCouponCode,
          affiliateName: metaAffiliateName,
          viaReferralLink: metaViaLink
        } : {}
      }, { merge: true });
      if (metaCouponCode || metaCouponId) {
        try {
          const couponsSnap = await (0, import_lite.getDocs)((0, import_lite.collection)(db, "coupons"));
          let couponDocId = metaCouponId;
          let couponData = null;
          couponsSnap.forEach((cDoc) => {
            const d = cDoc.data();
            if (cDoc.id === metaCouponId || d.code && String(d.code).trim().toUpperCase() === String(metaCouponCode).trim().toUpperCase()) {
              couponDocId = cDoc.id;
              couponData = d;
            }
          });
          if (couponDocId && couponData) {
            const existingLogs = Array.isArray(couponData.usageLogs) ? couponData.usageLogs : [];
            const alreadyLogged = existingLogs.some((l) => l.paymentId && String(l.paymentId) === String(payment.id));
            if (!alreadyLogged) {
              const cPct = Number(couponData.commissionPercentage ?? metaCommPct ?? 0);
              const cCalc = calculateAffiliateCommission({
                paidPrice: grossValue,
                commissionPercentage: cPct,
                selectedServiceIds,
                planKey: resolvedPlan,
                planName: typeLabel,
                originalPrice: metaOrigPrice,
                discountApplied: metaDiscountApplied,
                discountPercent: couponData.discountType === "fixed" ? 0 : Number(couponData.discount || 0)
              });
              const newUsageEntry = {
                userId: targetPatientId,
                userEmail: payerEmail || "",
                userName: resolvedPatientName || "Paciente",
                userPhone: existingPhone || "",
                userCpf: existingCpf || "",
                planName: typeLabel,
                planKey: resolvedPlan,
                ...selectedServiceIds.length > 0 ? { selectedServiceIds } : {},
                price: grossValue,
                originalPrice: metaOrigPrice,
                discountApplied: metaDiscountApplied,
                commissionPercentage: cPct,
                commissionBaseAmount: cCalc.baseAmount,
                commissionValue: cCalc.commissionValue,
                commissionPaid: false,
                viaLink: metaViaLink,
                paymentId: String(payment.id),
                usedAt: (/* @__PURE__ */ new Date()).toISOString()
              };
              const primaryIdent = payerEmail && payerEmail.includes("@") ? payerEmail.trim() : targetPatientId;
              const updatedUsedBy = Array.from(/* @__PURE__ */ new Set([...Array.isArray(couponData.usedBy) ? couponData.usedBy : [], primaryIdent]));
              await (0, import_lite.setDoc)((0, import_lite.doc)(db, "coupons", couponDocId), {
                usedCount: (Number(couponData.usedCount) || 0) + 1,
                usedBy: updatedUsedBy,
                usageLogs: [...existingLogs, newUsageEntry],
                lastUsedAt: (/* @__PURE__ */ new Date()).toISOString()
              }, { merge: true });
            }
          }
        } catch (couponErr) {
          console.warn("[PAYMENT PROCESS] Erro ao registrar cupom no servidor:", couponErr);
        }
      }
      try {
        let currentQueue = loadServerQueue();
        const existingIdx = currentQueue.findIndex((p) => p.id === targetPatientId || isRealPatientEmail(payerEmail) && p.email && p.email.toLowerCase() === payerEmail.toLowerCase());
        if (existingIdx >= 0) {
          currentQueue[existingIdx] = { ...currentQueue[existingIdx], ...queuePayload };
        } else {
          currentQueue.unshift(queuePayload);
        }
        saveServerQueue(currentQueue);
      } catch (cacheErr) {
        console.warn("[PAYMENT PROCESS] Erro ao atualizar server queue cache:", cacheErr);
      }
      try {
        const usersRef = (0, import_lite.collection)(db, "users");
        const qAdmin = (0, import_lite.query)(usersRef, (0, import_lite.where)("role", "==", "admin"));
        const adminSnapshot = await (0, import_lite.getDocs)(qAdmin);
        adminSnapshot.forEach((docSnap) => {
          const uData = docSnap.data();
          if (uData.pushSubscription) {
            import_web_push.default.sendNotification(
              uData.pushSubscription,
              JSON.stringify({
                title: isPrem ? "\u{1F451} Novo Paciente na Fila" : "\u{1F514} Novo Paciente na Fila",
                body: `${resolvedPatientName} pagou ${typeLabel} (R$ ${grossValue.toFixed(2).replace(".", ",")}) e est\xE1 aguardando atendimento.`,
                url: "/doctor"
              }),
              { urgency: "high", TTL: 86400 }
            ).catch(() => {
            });
          }
        });
      } catch (pushErr) {
        console.warn("[PAYMENT PROCESS] Erro ao disparar push:", pushErr);
      }
    } catch (procErr) {
      console.error("[PAYMENT PROCESS] Erro:", procErr);
    }
  };
  const MAX_SERVER_DAILY_READS = Number(process.env.FIRESTORE_MAX_DAILY_READS || 25e3);
  const MAX_SERVER_DAILY_BYTES = Number(process.env.FIRESTORE_MAX_DAILY_MB || 500) * 1024 * 1024;
  const firestoreTrafficGuard = {
    dayKey: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
    dailyReads: 0,
    dailyBytes: 0,
    blockedReads: 0,
    byRoute: {},
    warnedThreshold: false,
    warnedCap: false,
    resetIfNewDay() {
      const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      if (this.dayKey !== today) {
        this.dayKey = today;
        this.dailyReads = 0;
        this.dailyBytes = 0;
        this.blockedReads = 0;
        this.byRoute = {};
        this.warnedThreshold = false;
        this.warnedCap = false;
      }
    },
    canRead() {
      this.resetIfNewDay();
      if (this.dailyReads >= MAX_SERVER_DAILY_READS || this.dailyBytes >= MAX_SERVER_DAILY_BYTES) {
        this.blockedReads += 1;
        if (!this.warnedCap) {
          this.warnedCap = true;
          console.warn(
            `[FIRESTORE GUARD] Daily safety ceiling reached (${this.dailyReads} reads / ${(this.dailyBytes / (1024 * 1024)).toFixed(1)} MB). Serving non-critical reads from server cache until UTC midnight.`
          );
        }
        return false;
      }
      return true;
    },
    recordRead(route, docCount, estimatedBytes = 0) {
      this.resetIfNewDay();
      const docs = Math.max(0, docCount);
      const bytes = Math.max(0, estimatedBytes);
      this.dailyReads += docs;
      this.dailyBytes += bytes;
      if (!this.byRoute[route]) this.byRoute[route] = { reads: 0, bytes: 0 };
      this.byRoute[route].reads += docs;
      this.byRoute[route].bytes += bytes;
      if (!this.warnedThreshold && (this.dailyReads >= MAX_SERVER_DAILY_READS * 0.8 || this.dailyBytes >= MAX_SERVER_DAILY_BYTES * 0.8)) {
        this.warnedThreshold = true;
        console.warn(
          `[FIRESTORE GUARD] Warning: reached 80% of daily server traffic budget (${this.dailyReads}/${MAX_SERVER_DAILY_READS} reads, ${(this.dailyBytes / (1024 * 1024)).toFixed(1)} MB).`
        );
      }
    },
    getStatus() {
      this.resetIfNewDay();
      return {
        dayKey: this.dayKey,
        dailyReads: this.dailyReads,
        maxDailyReads: MAX_SERVER_DAILY_READS,
        dailyEstimatedMB: Number((this.dailyBytes / (1024 * 1024)).toFixed(2)),
        maxDailyMB: Number((MAX_SERVER_DAILY_BYTES / (1024 * 1024)).toFixed(2)),
        blockedReads: this.blockedReads,
        safeModeActive: this.dailyReads >= MAX_SERVER_DAILY_READS || this.dailyBytes >= MAX_SERVER_DAILY_BYTES,
        byRoute: this.byRoute
      };
    }
  };
  app.get("/api/admin/firestore-guard", (_req, res) => {
    res.json({ success: true, guard: firestoreTrafficGuard.getStatus() });
  });
  let firestoreQueueBlockedUntil = 0;
  let lastQueueBillingLogAt = 0;
  let cachedFsQueue = null;
  let cachedFsQueueAt = 0;
  let inflightFsQueuePromise = null;
  const invalidateQueueReadCache = () => {
    cachedFsQueueAt = 0;
  };
  const isBillingOrQuotaError = (err) => {
    const msg = String(err?.message || err || "").toLowerCase();
    return msg.includes("requires billing to be enabled") || msg.includes("billing") || msg.includes("quota exceeded") || msg.includes("resource-exhausted");
  };
  const fetchFirestoreQueueSafely = async () => {
    const now = Date.now();
    if (now < firestoreQueueBlockedUntil) {
      return cachedFsQueue || [];
    }
    if (cachedFsQueue && now - cachedFsQueueAt < 3e4) {
      return cachedFsQueue;
    }
    if (!firestoreTrafficGuard.canRead()) {
      return cachedFsQueue || [];
    }
    if (inflightFsQueuePromise) {
      return inflightFsQueuePromise;
    }
    inflightFsQueuePromise = (async () => {
      const attemptFetch = async () => {
        const snap = await Promise.race([
          (0, import_lite.getDocs)((0, import_lite.query)((0, import_lite.collection)(db, "queue"), (0, import_lite.limit)(150))),
          new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 2500))
        ]);
        if (snap && snap.docs) {
          const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          const estBytes = Buffer.byteLength(JSON.stringify(rows), "utf8");
          firestoreTrafficGuard.recordRead("api_queue", rows.length, estBytes);
          cachedFsQueue = rows;
          cachedFsQueueAt = Date.now();
          return rows;
        }
        return cachedFsQueue || [];
      };
      try {
        return await attemptFetch();
      } catch (firstErr) {
        if (isBillingOrQuotaError(firstErr)) {
          await new Promise((r) => setTimeout(r, 350));
          try {
            return await attemptFetch();
          } catch (secondErr) {
            if (isBillingOrQuotaError(secondErr)) {
              firestoreQueueBlockedUntil = Date.now() + 15e3;
              if (Date.now() - lastQueueBillingLogAt > 6e4) {
                lastQueueBillingLogAt = Date.now();
                console.warn(
                  "[FIRESTORE] Leitura da fila em modo de conting\xEAncia (propaga\xE7\xE3o/faturamento GCP). Usando cache local do servidor."
                );
              }
            }
          }
        }
        return cachedFsQueue || [];
      } finally {
        inflightFsQueuePromise = null;
      }
    })();
    return inflightFsQueuePromise;
  };
  app.get("/api/queue", async (req, res) => {
    try {
      const serverQueue = loadServerQueue();
      try {
        const fsQueue = await fetchFirestoreQueueSafely();
        const map = /* @__PURE__ */ new Map();
        serverQueue.forEach((item) => map.set(item.id, item));
        fsQueue.forEach((item) => {
          const prev = map.get(item.id) || {};
          map.set(item.id, {
            ...prev,
            ...item,
            answers: { ...prev.answers || {}, ...item.answers || {} }
          });
        });
        const merged = Array.from(map.values());
        return res.json({ success: true, queue: merged, billingRequired: Date.now() < firestoreQueueBlockedUntil });
      } catch (fsErr) {
        return res.json({ success: true, queue: serverQueue, fallback: true });
      }
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });
  app.post("/api/queue/force-join", async (req, res) => {
    try {
      const patient = req.body;
      if (!patient || !patient.id) {
        return res.status(400).json({ error: "Missing patient id" });
      }
      let existingUserDocData = null;
      try {
        const userSnap = await (0, import_lite.getDoc)((0, import_lite.doc)(db, "users", patient.id));
        if (userSnap.exists()) {
          existingUserDocData = userSnap.data();
        }
      } catch (err) {
        console.warn("[QUEUE FORCE-JOIN] Erro ao ler usu\xE1rio:", err);
      }
      const rawCleanPlan = patient.plan || patient.selectedOffer || existingUserDocData?.plan || existingUserDocData?.selectedOffer;
      const finalCleanPlan = rawCleanPlan === "complete" || rawCleanPlan === "premium" || rawCleanPlan === "psychologist" || rawCleanPlan === "basic" ? rawCleanPlan : patient.isPremium === true || existingUserDocData?.isPremium === true ? "premium" : "basic";
      const finalIsPrem = finalCleanPlan === "premium" || finalCleanPlan === "complete";
      const finalQueueType = patient.queueType || existingUserDocData?.queueType || (finalCleanPlan === "psychologist" ? "psychologist" : "doctor");
      const resolvedNameFromPayload = (patient.patientName || patient.name || "").trim();
      const resolvedNameFromDoc = (existingUserDocData?.name || existingUserDocData?.patientName || "").trim();
      const finalPatientName = resolvedNameFromPayload && resolvedNameFromPayload.toLowerCase() !== "paciente" ? resolvedNameFromPayload : resolvedNameFromDoc && resolvedNameFromDoc.toLowerCase() !== "paciente" ? resolvedNameFromDoc : resolvedNameFromPayload || resolvedNameFromDoc || "Paciente";
      const mergedAnswers = {
        ...existingUserDocData?.answers || {},
        ...patient.answers || {}
      };
      const resolvedServiceIds = Array.isArray(patient.selectedServiceIds) && patient.selectedServiceIds.length > 0 ? patient.selectedServiceIds : Array.isArray(existingUserDocData?.selectedServiceIds) && existingUserDocData.selectedServiceIds.length > 0 ? existingUserDocData.selectedServiceIds : void 0;
      const resolvedServicesSummary = patient.servicesSummary || existingUserDocData?.servicesSummary || mergedAnswers?.servicesSummary || void 0;
      const resolvedPaidAmount = Number(patient.paidAmount || patient.lastPaymentAmount || existingUserDocData?.paidAmount || existingUserDocData?.lastPaymentAmount || 0) || void 0;
      const cleanPatient = {
        id: patient.id,
        patientName: finalPatientName,
        name: finalPatientName,
        email: patient.email || existingUserDocData?.email || "",
        phone: patient.phone || existingUserDocData?.phone || mergedAnswers?.phone || "",
        cpf: patient.cpf || existingUserDocData?.cpf || mergedAnswers?.cpf || "",
        birthDate: patient.birthDate || existingUserDocData?.birthDate || mergedAnswers?.birthDate || "",
        tier: finalIsPrem ? "Premium" : "basic",
        isPremium: finalIsPrem,
        plan: finalCleanPlan,
        queueType: finalQueueType,
        selectedOffer: finalCleanPlan,
        ...resolvedServiceIds ? { selectedServiceIds: resolvedServiceIds } : {},
        ...Array.isArray(patient.selectedServices) ? { selectedServices: patient.selectedServices } : {},
        ...resolvedServicesSummary ? { servicesSummary: resolvedServicesSummary } : {},
        ...resolvedPaidAmount ? { paidAmount: resolvedPaidAmount, lastPaymentAmount: resolvedPaidAmount } : {},
        status: patient.status === "in-consultation" ? "in-consultation" : "waiting",
        joinedAt: patient.joinedAt || (/* @__PURE__ */ new Date()).toISOString(),
        hasUnread: patient.hasUnread !== void 0 ? patient.hasUnread : true,
        lastMessageAt: (/* @__PURE__ */ new Date()).toISOString(),
        lastMessageText: patient.lastMessageText || (finalQueueType === "psychologist" ? "Aguardando atendimento psicol\xF3gico" : "Aguardando atendimento m\xE9dico"),
        answers: mergedAnswers,
        pagamento_consulta: true,
        hasPaid: true,
        isPaid: true,
        pagamento_premium: finalIsPrem
      };
      let currentQueue = loadServerQueue();
      const rawForceEmail = (cleanPatient.email || "").trim().toLowerCase();
      const cleanEmail = rawForceEmail && !rawForceEmail.includes("sem-email") && rawForceEmail !== "paciente@mecura.com" && rawForceEmail !== "paciente@mercura.com" && rawForceEmail !== "paciente.consulta@mecura.com" ? rawForceEmail : "";
      const existingIdx = currentQueue.findIndex(
        (p) => p.id === cleanPatient.id || cleanEmail && p.email && p.email.trim().toLowerCase() === cleanEmail
      );
      if (existingIdx >= 0) {
        const existing = currentQueue[existingIdx];
        const mergedName = cleanPatient.patientName && cleanPatient.patientName !== "Paciente" ? cleanPatient.patientName : existing.patientName && existing.patientName !== "Paciente" ? existing.patientName : cleanPatient.patientName || existing.patientName || "Paciente";
        currentQueue[existingIdx] = {
          ...existing,
          ...cleanPatient,
          id: cleanPatient.id,
          status: existing.status === "in-consultation" ? "in-consultation" : "waiting",
          patientName: mergedName,
          name: mergedName,
          cpf: cleanPatient.cpf || existing.cpf || "",
          phone: cleanPatient.phone || existing.phone || "",
          birthDate: cleanPatient.birthDate || existing.birthDate || "",
          email: cleanPatient.email || existing.email || "",
          answers: { ...existing.answers || {}, ...cleanPatient.answers || {} },
          pagamento_consulta: true,
          hasPaid: true,
          isPaid: true
        };
      } else {
        currentQueue.unshift(cleanPatient);
      }
      saveServerQueue(currentQueue);
      invalidateQueueReadCache();
      res.json({ success: true, patient: cleanPatient });
      Promise.race([
        (0, import_lite.setDoc)((0, import_lite.doc)(db, "queue", cleanPatient.id), cleanPatient, { merge: true }),
        new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 2500))
      ]).catch((fsErr) => console.warn("[QUEUE FORCE-JOIN] Firestore queue warning:", fsErr));
      const userSyncPayload = {
        inQueue: true,
        isConsultationFinished: false,
        consultationActive: false,
        consultationStatus: "waiting",
        pagamento_consulta: true,
        hasPaid: true,
        isPaid: true,
        pagamento_premium: cleanPatient.isPremium,
        isPremium: cleanPatient.isPremium,
        plan: cleanPatient.plan,
        tier: cleanPatient.tier,
        queueType: cleanPatient.queueType,
        selectedOffer: cleanPatient.selectedOffer,
        hasCompletedOnboarding: true,
        lastUpdated: (/* @__PURE__ */ new Date()).toISOString()
      };
      if (cleanPatient.patientName && cleanPatient.patientName !== "Paciente") {
        userSyncPayload.name = cleanPatient.patientName;
      }
      if (cleanPatient.email && !cleanPatient.email.includes("sem-email")) {
        userSyncPayload.email = cleanPatient.email;
      }
      if (cleanPatient.phone) userSyncPayload.phone = cleanPatient.phone;
      if (cleanPatient.cpf) userSyncPayload.cpf = cleanPatient.cpf;
      if (cleanPatient.birthDate) userSyncPayload.birthDate = cleanPatient.birthDate;
      if (cleanPatient.answers && Object.keys(cleanPatient.answers).length > 0) {
        userSyncPayload.answers = cleanPatient.answers;
      }
      Promise.race([
        (0, import_lite.setDoc)((0, import_lite.doc)(db, "users", cleanPatient.id), userSyncPayload, { merge: true }),
        new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 2500))
      ]).catch(() => {
      });
    } catch (e) {
      console.error("[QUEUE FORCE-JOIN] Error:", e);
      res.status(500).json({ success: false, error: e.message });
    }
  });
  app.post("/api/queue/update-status", async (req, res) => {
    try {
      const {
        patientId: rawPatientId,
        id: altId,
        status,
        hasUnread,
        queueType,
        allowDualChat,
        plan,
        selectedOffer,
        isPremium,
        pagamento_premium,
        tier,
        selectedServiceIds,
        selectedServices,
        servicesSummary,
        paidAmount,
        lastPaymentAmount,
        answers
      } = req.body;
      const patientId = rawPatientId || altId;
      if (!patientId) return res.status(400).json({ error: "Missing patientId" });
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const currentQueue = loadServerQueue();
      const idx = currentQueue.findIndex((p) => p.id === patientId);
      if (idx >= 0) {
        if (status) currentQueue[idx].status = status;
        if (status === "finished") {
          currentQueue[idx].pagamento_consulta = false;
          currentQueue[idx].finishedAt = nowIso;
        }
        if (hasUnread !== void 0) currentQueue[idx].hasUnread = hasUnread;
        if (queueType) currentQueue[idx].queueType = queueType;
        if (allowDualChat !== void 0) currentQueue[idx].allowDualChat = allowDualChat;
        if (plan) currentQueue[idx].plan = plan;
        if (selectedOffer) currentQueue[idx].selectedOffer = selectedOffer;
        if (isPremium !== void 0) currentQueue[idx].isPremium = isPremium;
        if (pagamento_premium !== void 0) currentQueue[idx].pagamento_premium = pagamento_premium;
        if (tier) currentQueue[idx].tier = tier;
        if (Array.isArray(selectedServiceIds)) currentQueue[idx].selectedServiceIds = selectedServiceIds;
        if (Array.isArray(selectedServices)) currentQueue[idx].selectedServices = selectedServices;
        if (servicesSummary !== void 0) currentQueue[idx].servicesSummary = servicesSummary;
        if (paidAmount !== void 0) currentQueue[idx].paidAmount = Number(paidAmount);
        if (lastPaymentAmount !== void 0) currentQueue[idx].lastPaymentAmount = Number(lastPaymentAmount);
        if (answers && typeof answers === "object") {
          currentQueue[idx].answers = {
            ...currentQueue[idx].answers || {},
            ...answers
          };
        }
        saveServerQueue(currentQueue);
      }
      invalidateQueueReadCache();
      res.json({ success: true, patientId, status });
      const updateData = {};
      if (status) updateData.status = status;
      if (status === "finished") {
        updateData.pagamento_consulta = false;
        updateData.finishedAt = nowIso;
      }
      if (hasUnread !== void 0) updateData.hasUnread = hasUnread;
      if (queueType) updateData.queueType = queueType;
      if (allowDualChat !== void 0) updateData.allowDualChat = allowDualChat;
      if (plan) updateData.plan = plan;
      if (selectedOffer) updateData.selectedOffer = selectedOffer;
      if (isPremium !== void 0) updateData.isPremium = isPremium;
      if (pagamento_premium !== void 0) updateData.pagamento_premium = pagamento_premium;
      if (tier) updateData.tier = tier;
      if (Array.isArray(selectedServiceIds)) updateData.selectedServiceIds = selectedServiceIds;
      if (Array.isArray(selectedServices)) updateData.selectedServices = selectedServices;
      if (servicesSummary !== void 0) updateData.servicesSummary = servicesSummary;
      if (paidAmount !== void 0) updateData.paidAmount = Number(paidAmount);
      if (lastPaymentAmount !== void 0) updateData.lastPaymentAmount = Number(lastPaymentAmount);
      if (answers && typeof answers === "object") updateData.answers = answers;
      Promise.race([
        (0, import_lite.setDoc)((0, import_lite.doc)(db, "queue", patientId), updateData, { merge: true }),
        new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 2e3))
      ]).catch(() => {
      });
      const userUpdateData = {
        lastUpdated: nowIso
      };
      if (status) {
        userUpdateData.inQueue = status === "waiting";
        userUpdateData.consultationStatus = status;
        userUpdateData.consultationActive = status === "in-consultation";
      }
      if (plan) userUpdateData.plan = plan;
      if (selectedOffer) userUpdateData.selectedOffer = selectedOffer;
      if (isPremium !== void 0) userUpdateData.isPremium = isPremium;
      if (pagamento_premium !== void 0) userUpdateData.pagamento_premium = pagamento_premium;
      if (tier) userUpdateData.tier = tier;
      if (queueType) userUpdateData.queueType = queueType;
      if (allowDualChat !== void 0) userUpdateData.allowDualChat = allowDualChat;
      if (Array.isArray(selectedServiceIds)) userUpdateData.selectedServiceIds = selectedServiceIds;
      if (Array.isArray(selectedServices)) userUpdateData.selectedServices = selectedServices;
      if (servicesSummary !== void 0) userUpdateData.servicesSummary = servicesSummary;
      if (paidAmount !== void 0) userUpdateData.paidAmount = Number(paidAmount);
      if (lastPaymentAmount !== void 0) userUpdateData.lastPaymentAmount = Number(lastPaymentAmount);
      if (answers && typeof answers === "object") {
        userUpdateData.answers = answers;
      }
      if (status === "finished") {
        userUpdateData.isConsultationFinished = true;
        userUpdateData.pagamento_consulta = false;
        userUpdateData.hasPaid = false;
        userUpdateData.isPaid = false;
        userUpdateData.bypassedPayment = false;
        userUpdateData.hadPreviousConsultation = true;
        userUpdateData.finishedAt = nowIso;
      }
      Promise.race([
        (0, import_lite.setDoc)((0, import_lite.doc)(db, "users", patientId), userUpdateData, { merge: true }),
        new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 2e3))
      ]).catch(() => {
      });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });
  app.post("/api/verify-patient-payment", async (req, res) => {
    try {
      const { patientId, email, cpf, name, pendingPaymentId } = req.body || {};
      const rawEmail = (email || "").trim().toLowerCase();
      const isPlaceholderEmail = !rawEmail || rawEmail.includes("sem-email") || rawEmail === "paciente@mecura.com" || rawEmail === "paciente@mercura.com" || rawEmail === "paciente.consulta@mecura.com";
      const cleanEmail = isPlaceholderEmail ? "" : rawEmail;
      const cleanCpf = (cpf || "").replace(/\D/g, "");
      let targetId = patientId || "";
      let userData = null;
      if (targetId && targetId !== "doctor") {
        try {
          const uSnap = await (0, import_lite.getDoc)((0, import_lite.doc)(db, "users", targetId));
          if (uSnap.exists()) userData = uSnap.data();
        } catch {
        }
      }
      if ((!userData || !userData.answers || Object.keys(userData.answers || {}).length === 0) && cleanEmail) {
        try {
          const uQuery = await (0, import_lite.getDocs)((0, import_lite.query)((0, import_lite.collection)(db, "users"), (0, import_lite.where)("email", "==", cleanEmail)));
          if (!uQuery.empty) {
            const matchedDoc = uQuery.docs.find((d) => d.data()?.answers && Object.keys(d.data().answers).length > 0) || uQuery.docs[0];
            if (!targetId) targetId = matchedDoc.id;
            userData = { ...matchedDoc.data() || {}, ...userData || {}, answers: { ...matchedDoc.data()?.answers || {}, ...userData?.answers || {} } };
          }
        } catch {
        }
      }
      if (pendingPaymentId) {
        try {
          const mpInfo = await getMpClient();
          if (mpInfo) {
            const paymentClient = new import_mercadopago.Payment(mpInfo.client);
            const mpPay = await paymentClient.get({ id: String(pendingPaymentId) });
            if (mpPay && mpPay.status === "approved") {
              await processApprovedPayment(mpPay);
            }
          }
        } catch {
        }
      }
      const serverQueue = loadServerQueue();
      let activeQueueEntry = serverQueue.find((p) => {
        if (p.status !== "waiting" && p.status !== "in-consultation") return false;
        if (targetId && p.id === targetId) return true;
        const pEmail = (p.email || "").trim().toLowerCase();
        const isEmailMatch = !!(cleanEmail && pEmail && pEmail === cleanEmail);
        if (isEmailMatch) return true;
        if (!targetId && cleanCpf.length === 11 && (p.cpf || p.answers?.cpf || "").replace(/\D/g, "") === cleanCpf) {
          return true;
        }
        return false;
      });
      if (!activeQueueEntry && targetId) {
        try {
          const qSnap = await (0, import_lite.getDoc)((0, import_lite.doc)(db, "queue", targetId));
          if (qSnap.exists()) {
            const qData = qSnap.data();
            if (qData.status === "waiting" || qData.status === "in-consultation") {
              activeQueueEntry = { id: targetId, ...qData };
            }
          }
        } catch {
        }
      }
      if (!activeQueueEntry) {
        const finishedAtMs = userData?.finishedAt ? new Date(userData.finishedAt).getTime() : 0;
        const lastConsumedId = userData?.lastConsumedPaymentId ? String(userData.lastConsumedPaymentId) : "";
        const userHasActivePaidFlag = !!(userData && userData.isConsultationFinished !== true && userData.consultationStatus !== "finished" && userData.consultationStatus !== "awaiting_payment" && userData.consultationStatus !== "not_started" && (userData.pagamento_consulta === true || userData.hasPaid === true || userData.isPaid === true || userData.inQueue === true || userData.consultationStatus === "waiting" || userData.consultationStatus === "in-consultation"));
        let recentUnconsumedPayment = null;
        try {
          const paymentsQuery = targetId ? (0, import_lite.query)((0, import_lite.collection)(db, "payments"), (0, import_lite.where)("patientId", "==", targetId), (0, import_lite.limit)(25)) : cleanEmail ? (0, import_lite.query)((0, import_lite.collection)(db, "payments"), (0, import_lite.where)("payerEmail", "==", cleanEmail), (0, import_lite.limit)(25)) : (0, import_lite.query)((0, import_lite.collection)(db, "payments"), (0, import_lite.limit)(50));
          const paymentsSnap = await (0, import_lite.getDocs)(paymentsQuery);
          firestoreTrafficGuard.recordRead("verify_payment_lookup", paymentsSnap.size, paymentsSnap.size * 1024);
          for (const pDoc of paymentsSnap.docs) {
            const p = pDoc.data();
            const pIdMatch = !!(targetId && p.patientId && p.patientId === targetId);
            const pPayEmail = (p.payerEmail || p.patientEmail || "").trim().toLowerCase();
            const pEmailMatch = !!(cleanEmail && pPayEmail === cleanEmail && (!targetId || !p.patientId || p.patientId === targetId));
            if (pIdMatch || pEmailMatch) {
              const pDateMs = new Date(p.date || p.createdAt || 0).getTime();
              const isRecent = !isNaN(pDateMs) && Date.now() - pDateMs < 48 * 3600 * 1e3;
              const isNotConsumed = (!lastConsumedId || String(p.mpId || pDoc.id) !== lastConsumedId) && (!finishedAtMs || pDateMs > finishedAtMs + 5e3);
              if (isRecent && isNotConsumed) {
                if (!recentUnconsumedPayment || pDateMs > new Date(recentUnconsumedPayment.date || 0).getTime()) {
                  recentUnconsumedPayment = { ...p, mpId: p.mpId || pDoc.id };
                }
              }
            }
          }
        } catch {
        }
        if (userHasActivePaidFlag || recentUnconsumedPayment) {
          const resolvedId = targetId || recentUnconsumedPayment?.patientId || (cleanEmail ? `user_${cleanEmail.replace(/[^a-zA-Z0-9]/g, "_")}` : `paciente_${Date.now()}`);
          const resolvedPlan = recentUnconsumedPayment?.plan || userData?.plan || userData?.selectedOffer || "basic";
          const isPrem = resolvedPlan === "premium" || resolvedPlan === "complete" || !!recentUnconsumedPayment?.isPremium || !!userData?.isPremium;
          const resolvedQueueType = recentUnconsumedPayment?.queueType || userData?.queueType || (resolvedPlan === "psychologist" ? "psychologist" : "doctor");
          const resolvedName = userData?.name || name || recentUnconsumedPayment?.patientName || recentUnconsumedPayment?.payerName || "Paciente";
          const restoredEntry = {
            id: resolvedId,
            patientName: resolvedName,
            name: resolvedName,
            email: cleanEmail || userData?.email || recentUnconsumedPayment?.payerEmail || "",
            phone: userData?.phone || "",
            cpf: cleanCpf || userData?.cpf || "",
            birthDate: userData?.birthDate || "",
            answers: userData?.answers || {},
            tier: isPrem ? "Premium" : "basic",
            isPremium: isPrem,
            plan: resolvedPlan,
            selectedOffer: resolvedPlan,
            queueType: resolvedQueueType,
            status: userData?.consultationStatus === "in-consultation" ? "in-consultation" : "waiting",
            joinedAt: recentUnconsumedPayment?.date || userData?.lastPaymentDate || (/* @__PURE__ */ new Date()).toISOString(),
            pagamento_consulta: true,
            hasPaid: true,
            isPaid: true,
            pagamento_premium: isPrem,
            hasUnread: true,
            lastMessageAt: (/* @__PURE__ */ new Date()).toISOString(),
            lastMessageText: resolvedQueueType === "psychologist" ? "Aguardando atendimento psicol\xF3gico" : "Aguardando atendimento m\xE9dico"
          };
          activeQueueEntry = restoredEntry;
          const idx = serverQueue.findIndex((p) => p.id === resolvedId);
          if (idx >= 0) {
            serverQueue[idx] = { ...serverQueue[idx], ...restoredEntry };
          } else {
            serverQueue.unshift(restoredEntry);
          }
          saveServerQueue(serverQueue);
          await (0, import_lite.setDoc)((0, import_lite.doc)(db, "queue", resolvedId), restoredEntry, { merge: true }).catch(() => {
          });
          await (0, import_lite.setDoc)((0, import_lite.doc)(db, "users", resolvedId), {
            pagamento_consulta: true,
            pagamento_premium: isPrem,
            hasPaid: true,
            isPaid: true,
            isPremium: isPrem,
            plan: resolvedPlan,
            selectedOffer: resolvedPlan,
            queueType: resolvedQueueType,
            inQueue: restoredEntry.status === "waiting",
            consultationActive: restoredEntry.status === "in-consultation",
            isConsultationFinished: false,
            consultationStatus: restoredEntry.status
          }, { merge: true }).catch(() => {
          });
        }
      } else if (activeQueueEntry && targetId) {
        const idx = serverQueue.findIndex((p) => p.id === activeQueueEntry.id);
        if (idx < 0) {
          serverQueue.unshift(activeQueueEntry);
          saveServerQueue(serverQueue);
        }
        (0, import_lite.setDoc)((0, import_lite.doc)(db, "queue", activeQueueEntry.id), activeQueueEntry, { merge: true }).catch(() => {
        });
        (0, import_lite.setDoc)((0, import_lite.doc)(db, "users", activeQueueEntry.id), {
          pagamento_consulta: true,
          hasPaid: true,
          isPaid: true,
          inQueue: activeQueueEntry.status === "waiting",
          consultationActive: activeQueueEntry.status === "in-consultation",
          isConsultationFinished: false,
          consultationStatus: activeQueueEntry.status
        }, { merge: true }).catch(() => {
        });
      }
      if (activeQueueEntry) {
        return res.json({
          success: true,
          paid: true,
          hasActivePaidConsultation: true,
          status: activeQueueEntry.status || "waiting",
          patientId: activeQueueEntry.id,
          queueEntry: activeQueueEntry,
          userData: userData || null
        });
      }
      return res.json({
        success: true,
        paid: false,
        hasActivePaidConsultation: false,
        status: userData?.isConsultationFinished || userData?.consultationStatus === "finished" ? "finished" : userData?.consultationStatus || "none",
        patientId: targetId || null,
        userData: userData || null
      });
    } catch (e) {
      console.error("[VERIFY PAYMENT] Error:", e);
      res.status(500).json({ success: false, error: e.message });
    }
  });
  app.get("/api/mercadopago-status", async (req, res) => {
    try {
      const mpInfo = await getMpClient();
      res.json({
        configured: !!mpInfo,
        tokenPrefix: mpInfo ? mpInfo.token.substring(0, 10) + "..." : null
      });
    } catch (e) {
      res.status(500).json({ configured: false, error: e.message });
    }
  });
  app.get("/api/mercadopago-payments", async (req, res) => {
    try {
      const mpInfo = await getMpClient();
      if (!mpInfo) {
        return res.json({ configured: false, count: 0, payments: [] });
      }
      const response = await fetch("https://api.mercadopago.com/v1/payments/search?status=approved&sort=date_created&criteria=desc&limit=100", {
        headers: {
          "Authorization": `Bearer ${mpInfo.token}`
        }
      });
      if (!response.ok) {
        const errText = await response.text();
        console.warn("[MP SYNC] Erro na API do Mercado Pago:", errText);
        return res.json({ configured: true, count: 0, payments: [] });
      }
      const data = await response.json();
      const rawResults = (data.results || []).filter((p) => isMecuraPayment(p));
      const existingSnap = await (0, import_lite.getDocs)((0, import_lite.query)((0, import_lite.collection)(db, "payments"), (0, import_lite.limit)(200)));
      firestoreTrafficGuard.recordRead("mp_payments_sync", existingSnap.size, existingSnap.size * 1024);
      const existingByMpId = /* @__PURE__ */ new Map();
      existingSnap.docs.forEach((d) => {
        const pd = d.data();
        const mid = String(pd.mpId || d.id);
        if (!existingByMpId.has(mid)) existingByMpId.set(mid, []);
        existingByMpId.get(mid).push({ docId: d.id, ...pd });
      });
      const validMpIds = /* @__PURE__ */ new Set();
      const results = rawResults.map((p) => {
        const mpId = String(p.id);
        validMpIds.add(mpId);
        const { plan: resolvedPlan, isPrem, queueType: resolvedQueueType, allowDualChat, typeLabel, netReceivedAmount, grossValue, feeAmount } = resolvePaymentPlan(p);
        const matches = existingByMpId.get(mpId) || [];
        const rawFirst = p.payer?.first_name && !String(p.payer.first_name).toLowerCase().includes("xxx") ? p.payer.first_name : "";
        const rawLast = p.payer?.last_name && !String(p.payer.last_name).toLowerCase().includes("xxx") ? p.payer.last_name : "";
        const mpPayerName = p.metadata?.patient_name || (rawFirst ? `${rawFirst} ${rawLast}`.trim() : "");
        const bestName = matches.map((m) => m.patientName || m.payerName).find((n) => n && n !== "Paciente" && n !== "Paciente VIP" && !String(n).toLowerCase().includes("xxx")) || mpPayerName || "Paciente";
        const rawMail = p.metadata?.patient_email || p.payer?.email || "";
        const mpEmail = rawMail && String(rawMail).includes("@") && !String(rawMail).toLowerCase().includes("xxx") ? rawMail : "";
        const bestEmail = matches.map((m) => m.patientEmail || m.payerEmail).find((em) => em && String(em).includes("@") && !String(em).toLowerCase().includes("xxx")) || mpEmail || "";
        const bestPatientId = p.external_reference || p.metadata?.patient_id || matches.map((m) => m.patientId).find((id) => id && !String(id).startsWith("mp_")) || "";
        const bestPhone = matches.map((m) => m.patientPhone).find(Boolean) || "";
        const bestCpf = matches.map((m) => m.patientCpf).find(Boolean) || "";
        const bestCouponCode = p.metadata?.coupon_code || matches.map((m) => m.couponCode).find(Boolean) || "";
        const bestCouponId = p.metadata?.coupon_id || matches.map((m) => m.couponId).find(Boolean) || "";
        const bestAffiliateName = p.metadata?.affiliate_name || matches.map((m) => m.affiliateName).find(Boolean) || "";
        return {
          mpId,
          type: typeLabel,
          value: netReceivedAmount,
          netReceivedAmount,
          grossValue,
          feeAmount,
          plan: resolvedPlan,
          selectedOffer: resolvedPlan,
          queueType: resolvedQueueType,
          allowDualChat,
          isPremium: isPrem,
          isRealMpPayment: true,
          status: p.status || "approved",
          date: p.date_approved || p.date_created || (/* @__PURE__ */ new Date()).toISOString(),
          payerEmail: bestEmail,
          patientEmail: bestEmail,
          payerName: bestName,
          patientName: bestName,
          patientPhone: bestPhone,
          patientCpf: bestCpf,
          patientId: bestPatientId,
          paymentMethod: p.payment_method_id || "pix",
          ...bestCouponCode ? {
            couponCode: bestCouponCode,
            couponId: bestCouponId || bestCouponCode,
            affiliateName: bestAffiliateName
          } : {}
        };
      });
      const docsToDelete = existingSnap.docs.filter((d) => !validMpIds.has(d.id));
      if (docsToDelete.length > 0) {
        await Promise.all(
          docsToDelete.map((d) => (0, import_lite.deleteDoc)((0, import_lite.doc)(db, "payments", d.id)).catch(() => {
          }))
        );
      }
      await Promise.all(
        results.map((p) => (0, import_lite.setDoc)((0, import_lite.doc)(db, "payments", p.mpId), p, { merge: true }).catch(() => {
        }))
      );
      for (const p of results) {
        try {
          const paymentDate = new Date(p.date);
          const isRecent = !isNaN(paymentDate.getTime()) && Date.now() - paymentDate.getTime() < 48 * 3600 * 1e3;
          if (isRecent) {
            let targetId = p.patientId;
            let existingUserData = null;
            const rawSyncMail = (p.payerEmail || "").toLowerCase().trim();
            const isRealSyncMail = !!(rawSyncMail && rawSyncMail.includes("@") && !rawSyncMail.includes("xxx") && !rawSyncMail.includes("sem-email") && rawSyncMail !== "paciente@mecura.com" && rawSyncMail !== "paciente@mercura.com" && rawSyncMail !== "paciente.consulta@mecura.com");
            if (!targetId && isRealSyncMail) {
              try {
                const uSnap = await (0, import_lite.getDocs)((0, import_lite.query)((0, import_lite.collection)(db, "users"), (0, import_lite.where)("email", "==", rawSyncMail)));
                if (!uSnap.empty) {
                  targetId = uSnap.docs[0].id;
                  existingUserData = uSnap.docs[0].data();
                }
              } catch (qErr) {
              }
            }
            if (!targetId) {
              targetId = isRealSyncMail ? `user_${rawSyncMail.replace(/[^a-zA-Z0-9]/g, "_")}` : `mp_${p.mpId}`;
            }
            if (!existingUserData && targetId) {
              try {
                const uSnapById = await (0, import_lite.getDoc)((0, import_lite.doc)(db, "users", targetId));
                if (uSnapById.exists()) existingUserData = uSnapById.data();
              } catch (_) {
              }
            }
            const queueDoc = await (0, import_lite.getDoc)((0, import_lite.doc)(db, "queue", targetId));
            const queueData = queueDoc.exists() ? queueDoc.data() : null;
            const queueStatus = queueData?.status || null;
            const finishedAtIso = queueData?.finishedAt || existingUserData?.finishedAt || null;
            const finishedAtMs = finishedAtIso ? new Date(finishedAtIso).getTime() : 0;
            const isPaymentAlreadyConsumed = !!((queueStatus === "finished" || existingUserData?.isConsultationFinished === true || existingUserData?.consultationStatus === "finished") && (finishedAtMs > 0 && finishedAtMs > paymentDate.getTime() + 5e3 || !finishedAtMs && existingUserData?.lastPaymentId === String(p.mpId)));
            if (!isPaymentAlreadyConsumed && queueStatus !== "in-consultation") {
              const patientName = existingUserData?.name || p.payerName || "Paciente";
              const queuePayload = {
                id: targetId,
                patientName,
                name: patientName,
                email: p.payerEmail || existingUserData?.email || "",
                phone: existingUserData?.phone || "",
                cpf: existingUserData?.cpf || "",
                birthDate: existingUserData?.birthDate || "",
                answers: existingUserData?.answers || {},
                tier: p.isPremium ? "Premium" : "basic",
                isPremium: p.isPremium,
                plan: p.plan,
                selectedOffer: p.plan,
                queueType: p.queueType,
                joinedAt: p.date || (/* @__PURE__ */ new Date()).toISOString(),
                status: "waiting",
                pagamento_consulta: true,
                pagamento_premium: p.isPremium
              };
              await (0, import_lite.setDoc)((0, import_lite.doc)(db, "users", targetId), {
                pagamento_consulta: true,
                pagamento_premium: p.isPremium,
                hasPaid: true,
                isPaid: true,
                plan: p.plan,
                selectedOffer: p.plan,
                queueType: p.queueType,
                isPremium: p.isPremium,
                inQueue: true,
                isConsultationFinished: false,
                consultationActive: false,
                consultationStatus: "waiting",
                lastPaymentId: String(p.mpId),
                lastPaymentDate: p.date || (/* @__PURE__ */ new Date()).toISOString()
              }, { merge: true }).catch(() => {
              });
              await (0, import_lite.setDoc)((0, import_lite.doc)(db, "queue", targetId), queuePayload, { merge: true }).catch(() => {
              });
              try {
                const srvQ = loadServerQueue();
                const qIdx = srvQ.findIndex((item) => item.id === targetId);
                if (qIdx >= 0) {
                  if (srvQ[qIdx].status !== "in-consultation") {
                    srvQ[qIdx] = { ...srvQ[qIdx], ...queuePayload };
                  }
                } else {
                  srvQ.unshift(queuePayload);
                }
                saveServerQueue(srvQ);
              } catch {
              }
            }
          }
        } catch (fsErr) {
        }
      }
      console.log(`[MP SYNC] ${results.length} compras reais da Mecura sincronizadas do Mercado Pago.`);
      res.json({
        configured: true,
        count: results.length,
        payments: results
      });
    } catch (e) {
      console.error("[MP SYNC] Erro ao sincronizar:", e);
      res.status(500).json({ configured: false, error: e.message });
    }
  });
  app.post("/api/save-mercadopago-token", async (req, res) => {
    try {
      const { accessToken } = req.body;
      if (!accessToken || typeof accessToken !== "string" || accessToken.trim().length < 10) {
        return res.status(400).json({ error: "Token inv\xE1lido fornecido." });
      }
      await (0, import_lite.setDoc)((0, import_lite.doc)(db, "settings", "mercadopago"), {
        accessToken: accessToken.trim(),
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }, { merge: true });
      res.json({ success: true, message: "Token do Mercado Pago salvo com sucesso!" });
    } catch (e) {
      console.error("Erro ao salvar token MP:", e);
      res.status(500).json({ error: "Falha ao salvar no banco", details: e.message });
    }
  });
  app.post("/api/create-preference", async (req, res) => {
    const proto = req.headers["x-forwarded-proto"] || req.protocol || "https";
    const host = req.headers["x-forwarded-host"] || req.headers.host;
    const origin = req.headers.origin || (host ? `${proto}://${host}` : "") || process.env.APP_URL || "http://localhost:3000";
    try {
      const { title, price, quantity = 1, payerEmail, payerName, patientId, isPremium, plan } = req.body;
      const resolvedPlan = plan === "complete" || plan === "premium" || plan === "psychologist" || plan === "basic" ? plan : isPremium ? "premium" : "basic";
      const resolvedIsPrem = isPremium || resolvedPlan === "premium" || resolvedPlan === "complete";
      const mpInfo = await getMpClient();
      if (!mpInfo) {
        console.warn("\u26A0\uFE0F Token do Mercado Pago n\xE3o configurado. Fornecendo fallback de teste.");
        return res.json({
          id: "test-pref-" + Date.now(),
          init_point: `${origin}/dashboard?payment=success&plan=${encodeURIComponent(resolvedPlan)}`,
          sandbox_init_point: `${origin}/dashboard?payment=success&plan=${encodeURIComponent(resolvedPlan)}`,
          isTestMode: true
        });
      }
      const numPrice = Math.round(Number(price) * 100) / 100;
      const maxInstallments = req.body.installments ? Number(req.body.installments) : numPrice > 100 ? 5 : 3;
      const preference = new import_mercadopago.Preference(mpInfo.client);
      const rawPrefEmail = typeof payerEmail === "string" ? payerEmail.trim().toLowerCase() : "";
      const isValidPrefEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawPrefEmail);
      const isSellerEmail = rawPrefEmail.includes("lucasdanieltrader") || rawPrefEmail.includes("lucasneres");
      const safePayerEmail = !isValidPrefEmail || isSellerEmail ? "paciente.consulta@mecura.com" : rawPrefEmail;
      const cleanOrigin = String(origin || "").split(",")[0].trim().replace(/\/+$/, "");
      const isHttps = cleanOrigin.startsWith("https://");
      const candidateWebhookBase = String(process.env.APP_URL || cleanOrigin).split(",")[0].trim().replace(/\/+$/, "");
      const validWebhookUrl = candidateWebhookBase.startsWith("https://") ? `${candidateWebhookBase}/api/webhook` : void 0;
      const prefMetadata = {
        patient_id: patientId || "",
        patient_name: payerName || "",
        patient_email: isValidPrefEmail ? rawPrefEmail : "",
        is_premium: resolvedIsPrem,
        plan: resolvedPlan,
        selected_service_ids: Array.isArray(req.body.selectedServiceIds) ? req.body.selectedServiceIds.join(",") : "",
        coupon_code: req.body.couponCode || "",
        coupon_id: req.body.couponId || "",
        affiliate_name: req.body.affiliateName || "",
        commission_percentage: Number(req.body.commissionPercentage || 0),
        via_link: Boolean(req.body.viaLink),
        original_price: Number(req.body.originalPrice || numPrice)
      };
      const result = await preference.create({
        body: {
          items: [{
            id: "consultation-" + Date.now(),
            title: title || "Consulta Mecura",
            quantity: Number(quantity) || 1,
            unit_price: numPrice,
            currency_id: "BRL"
          }],
          payer: {
            email: safePayerEmail,
            name: payerName || "Paciente"
          },
          external_reference: patientId || void 0,
          metadata: prefMetadata,
          ...isHttps ? {
            back_urls: {
              success: `${cleanOrigin}/dashboard?payment=success&plan=${encodeURIComponent(resolvedPlan)}`,
              failure: `${cleanOrigin}/checkout?payment=failed&plan=${encodeURIComponent(resolvedPlan)}`,
              pending: `${cleanOrigin}/dashboard?payment=pending&plan=${encodeURIComponent(resolvedPlan)}`
            },
            auto_return: "approved"
          } : {},
          notification_url: validWebhookUrl,
          statement_descriptor: "MECURA SAUDE"
        }
      });
      res.json({ id: result.id, init_point: result.init_point, sandbox_init_point: result.sandbox_init_point, plan: resolvedPlan });
    } catch (error) {
      console.error("Erro MP Preference:", error?.message || error);
      return res.status(500).json({
        error: "Falha ao criar prefer\xEAncia no Mercado Pago",
        message: error?.message || "Erro desconhecido"
      });
    }
  });
  app.get("/api/check-payment/:id", async (req, res) => {
    try {
      const mpInfo = await getMpClient();
      if (!mpInfo) {
        return res.status(500).json({ error: "Configura\xE7\xE3o do Mercado Pago ausente." });
      }
      const payment = new import_mercadopago.Payment(mpInfo.client);
      const result = await payment.get({ id: req.params.id });
      res.json({ status: result.status });
    } catch (error) {
      console.error("Erro ao checar pagamento:", error);
      res.status(500).json({ error: "Failed to check payment" });
    }
  });
  app.post("/api/create-pix-payment", async (req, res) => {
    try {
      const { title, price, email, firstName, lastName, patientId, isPremium, plan } = req.body;
      const resolvedPlan = plan === "complete" || plan === "premium" || plan === "psychologist" || plan === "basic" ? plan : isPremium ? "premium" : "basic";
      const resolvedIsPrem = isPremium || resolvedPlan === "premium" || resolvedPlan === "complete";
      const mpInfo = await getMpClient();
      if (!mpInfo) {
        return res.status(500).json({ error: "Configura\xE7\xE3o do Mercado Pago ausente no servidor." });
      }
      const cleanPrice = Math.round(Number(price) * 100) / 100;
      if (isNaN(cleanPrice) || cleanPrice <= 0) {
        return res.status(400).json({ error: "O valor da transa\xE7\xE3o deve ser maior que R$ 0,00." });
      }
      const rawInputEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
      const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawInputEmail);
      const isSellerEmail = rawInputEmail.includes("lucasdanieltrader") || rawInputEmail.includes("lucasneres");
      const safeEmail = !isValidEmail || isSellerEmail ? "paciente.consulta@mecura.com" : rawInputEmail;
      const cleanFirstName = typeof firstName === "string" && firstName.trim().length > 0 ? firstName.trim() : "Paciente";
      const cleanLastName = typeof lastName === "string" && lastName.trim().length > 0 ? lastName.trim() : "Mecura";
      console.log(`Tentando criar pagamento Pix: R$${cleanPrice} para ${safeEmail} (Plano: ${resolvedPlan})`);
      const payment = new import_mercadopago.Payment(mpInfo.client);
      const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
      const proto = String(req.headers["x-forwarded-proto"] || req.protocol || "https").split(",")[0].trim();
      const origin = String(req.headers.origin || (host ? `${proto}://${host}` : "") || process.env.APP_URL || "").split(",")[0].trim().replace(/\/+$/, "");
      const candidateWebhookBase = String(process.env.APP_URL || origin).split(",")[0].trim().replace(/\/+$/, "");
      const validWebhookUrl = candidateWebhookBase.startsWith("https://") ? `${candidateWebhookBase}/api/webhook` : void 0;
      const pixMetadata = {
        patient_id: patientId || "",
        patient_name: cleanFirstName,
        patient_email: isValidEmail ? rawInputEmail : "",
        is_premium: resolvedIsPrem,
        plan: resolvedPlan,
        selected_service_ids: Array.isArray(req.body.selectedServiceIds) ? req.body.selectedServiceIds.join(",") : "",
        coupon_code: req.body.couponCode || "",
        coupon_id: req.body.couponId || "",
        affiliate_name: req.body.affiliateName || "",
        commission_percentage: Number(req.body.commissionPercentage || 0),
        via_link: Boolean(req.body.viaLink),
        original_price: Number(req.body.originalPrice || cleanPrice)
      };
      let result;
      try {
        result = await payment.create({
          body: {
            transaction_amount: cleanPrice,
            description: title || "Consulta Mecura",
            payment_method_id: "pix",
            payer: {
              email: safeEmail,
              first_name: cleanFirstName,
              last_name: cleanLastName,
              identification: {
                type: "CPF",
                number: "00000000000"
              }
            },
            external_reference: patientId || void 0,
            metadata: pixMetadata,
            notification_url: validWebhookUrl
          }
        });
      } catch (firstErr) {
        console.warn("[MP PIX] Primeira tentativa falhou, tentando com dados de pagador padronizados:", firstErr?.message || firstErr);
        result = await payment.create({
          body: {
            transaction_amount: cleanPrice,
            description: title || "Consulta Mecura",
            payment_method_id: "pix",
            payer: {
              email: "paciente.consulta@mecura.com",
              first_name: "Paciente",
              last_name: "Mecura",
              identification: {
                type: "CPF",
                number: "00000000000"
              }
            },
            external_reference: patientId || void 0,
            metadata: pixMetadata
          }
        });
      }
      console.log("Pagamento Pix criado com sucesso!", result.id);
      res.json({
        id: result.id,
        status: result.status,
        plan: resolvedPlan,
        isPremium: resolvedIsPrem,
        qr_code: result.point_of_interaction?.transaction_data?.qr_code,
        qr_code_base64: result.point_of_interaction?.transaction_data?.qr_code_base64
      });
    } catch (error) {
      console.error("ERRO DETALHADO MERCADO PAGO:", error);
      const mpError = error.cause?.[0]?.description || error.message;
      res.status(500).json({
        error: "Erro ao gerar o Pix via Mercado Pago.",
        details: mpError
      });
    }
  });
  app.get("/api/payment-status/:id", async (req, res) => {
    try {
      const paymentId = req.params.id;
      try {
        const paySnap = await (0, import_lite.getDoc)((0, import_lite.doc)(db, "payments", String(paymentId)));
        if (paySnap.exists()) {
          const pData = paySnap.data();
          if (pData.status === "approved" || pData.status === "completed" || pData.type) {
            return res.json({
              status: "approved",
              plan: pData.plan || pData.selectedOffer,
              isPremium: pData.isPremium,
              queueType: pData.queueType
            });
          }
        }
      } catch (fErr) {
        console.warn("[PAYMENT STATUS] Erro ao checar Firestore:", fErr);
      }
      const mpInfo = await getMpClient();
      if (!mpInfo) {
        return res.status(500).json({ error: "Mercado Pago n\xE3o configurado." });
      }
      const payment = new import_mercadopago.Payment(mpInfo.client);
      const result = await payment.get({ id: paymentId });
      const resolved = result ? resolvePaymentPlan(result) : null;
      if (result && (result.status === "approved" || result.status === "completed")) {
        processApprovedPayment(result).catch((e) => console.warn("Erro ao processar fila p\xF3s verifica\xE7\xE3o de status:", e));
      }
      res.json({
        status: result.status,
        plan: resolved?.plan,
        isPremium: resolved?.isPrem,
        queueType: resolved?.queueType
      });
    } catch (error) {
      res.status(500).json({ error: "Erro ao consultar status." });
    }
  });
  app.get("/api/test-env", (req, res) => {
    res.json({
      mp: process.env.MERCADO_PAGO_ACCESS_TOKEN || "MISSING",
      gemini: process.env.GEMINI_API_KEY ? "CONFIGURED" : "MISSING"
    });
  });
  function generateClinicalAnalysisFallback(promptText) {
    const isPain = /dor|inflama|coluna|lombar|muscular|artrite|fibromialgia/i.test(promptText);
    const isInsomnia = /sono|insônia|dormir|acordar/i.test(promptText);
    let primaryCondition = "Ansiedade Generalizada, Estresse Cr\xF4nico e Modula\xE7\xE3o do Humor";
    let importedProducts = [
      {
        name: "GreenBudz Calm Vibe Oil 6000mg",
        indication: "Ansiedade Generalizada, Estresse e Modula\xE7\xE3o do Humor",
        usage: "**10 gotas (25mg de CBD)** por via sublingual, de **12 em 12 horas** (pela manh\xE3 e ao entardecer)",
        notes: "Reter sob a l\xEDngua por 60 a 90 segundos antes de engolir para r\xE1pida absor\xE7\xE3o e maior biodisponibilidade."
      },
      {
        name: "Drops By GreenBudz Goma Beethoven THC",
        indication: "Conforto F\xEDsico, Al\xEDvio da Tens\xE3o Emocional e Equil\xEDbrio Sist\xEAmico",
        usage: "Mastigar **01 goma** ao entardecer para transi\xE7\xE3o e relaxamento.",
        notes: "Goma comest\xEDvel com libera\xE7\xE3o prolongada de 4 a 6 horas para relaxamento sustentado."
      },
      {
        name: "Flor In Natura Zoap (THCA) 14g",
        indication: "Resgate Inalat\xF3rio para Descompress\xE3o e Equil\xEDbrio Mental Imediato",
        usage: "Vaporizar **0,1g** a 180\xB0C em vaporizador t\xE9rmico medicinal nos momentos de tens\xE3o aguda.",
        notes: "Infloresc\xEAncia com THCA para a\xE7\xE3o de al\xEDvio r\xE1pido em 1 a 3 minutos sem combust\xE3o."
      },
      {
        name: "Hemp Oil Syringe Gelato 2ml (71,6% THCA)",
        indication: "Extra\xE7\xE3o Concentrada para Resgate \xC1lgico Agudo e Picos de Estresse Severo",
        usage: "Microdosagem em vaporizador de concentrados (180\xB0C-210\xB0C) em crises severas.",
        notes: "Ultra-concentrado com 71,6% de THCA para quebra imediata de crises agudas."
      }
    ];
    let nationalProducts = [
      {
        name: "\xD3LEO INTEGRAL PREDOMINANTE CBD 100mg/ml - Associa\xE7\xE3o Nacional",
        indication: "Controle de Ansiedade, Estresse Cr\xF4nico e Modula\xE7\xE3o do Humor",
        usage: "Tomar **05 a 10 gotas** de manh\xE3 e **05 gotas** \xE0 tarde.",
        notes: "01 Frasco de 30ml - Associa\xE7\xE3o Brasileira. Uso sublingual cont\xEDnuo com titula\xE7\xE3o progressiva."
      },
      {
        name: "Pomada Can\xE1bica Terap\xEAutica 500mg (50g) - Associa\xE7\xE3o Nacional",
        indication: "Al\xEDvio T\xF3pico de Tens\xF5es Musculares e Estresse Somatizado",
        usage: "Aplicar na regi\xE3o cervical, ombros ou peito **2 a 3 vezes ao dia**, massageando suavemente.",
        notes: "01 Pote 50g - Associa\xE7\xE3o Brasileira. A\xE7\xE3o perif\xE9rica direta em receptores cut\xE2neos CB2."
      },
      {
        name: "Flor in natura PREDOMINANTE THC (Para Vaporiza\xE7\xE3o) 15g - Associa\xE7\xE3o Nacional",
        indication: "Resgate Imediato para Crises de Tens\xE3o Aguda e Descompress\xE3o Mental",
        usage: "Vaporizar **0,1g a 0,15g** via vaporizador t\xE9rmico medicinal a 175\xB0C-185\xB0C.",
        notes: "Flores secas padronizadas de Associa\xE7\xE3o Brasileira. Resposta terap\xEAutica inalat\xF3ria em 1 a 3 minutos sem combust\xE3o."
      }
    ];
    if (isPain) {
      primaryCondition = "Dor Cr\xF4nica, Processos Inflamat\xF3rios e Tens\xE3o Muscular";
      importedProducts = [
        {
          name: "Flowermed Full Spectrum 1:1 THC + CBD",
          indication: "Analgesia Sist\xEAmica Cont\xEDnua e A\xE7\xE3o Neurop\xE1tica (\xD3leo Sublingual)",
          usage: "**05 a 08 gotas** por via sublingual, de **12 em 12 horas**",
          notes: "Propor\xE7\xE3o balanceada 1:1 com sinergia analg\xE9sica para al\xEDvio basal da dor cr\xF4nica."
        },
        {
          name: "Gummies D9 10 mg 30 un",
          indication: "Crises \xC1lgicas Noturnas e Relaxamento Muscular Profundo (Gomas Comest\xEDveis)",
          usage: "Mastigar **1 goma** ao final da tarde ou 1h antes de deitar.",
          notes: "Forma farmac\xEAutica oral pr\xE1tica com libera\xE7\xE3o prolongada de 4 a 6 horas para controle da dor."
        },
        {
          name: "Flor In Natura Superglue (THCA) 14g",
          indication: "Resgate Inalat\xF3rio Imediato para Picos de Dor e Espasmos (Flores 14g)",
          usage: "Vaporizar **0,1g a 0,2g** a 185\xB0C no momento da crise de dor.",
          notes: "Infloresc\xEAncia rica em THCA para a\xE7\xE3o analg\xE9sica imediata em 2 a 5 minutos sem combust\xE3o."
        },
        {
          name: "Hemp Oil Syringe Gelato 2ml (71,6% THCA)",
          indication: "Extra\xE7\xE3o Concentrada de Alt\xEDssima Pot\xEAncia para Picos Agudos de Dor Refrat\xE1ria (Seringa)",
          usage: "Microdosagem em vaporizador medicinal de concentrados nos momentos de dor severa.",
          notes: "Extra\xE7\xE3o pura com 71,6% de THCA para evitar idas ao pronto-socorro."
        }
      ];
      nationalProducts = [
        {
          name: "\xD3LEO INTEGRAL THC/CBD 100mg/ml - Associa\xE7\xE3o Nacional",
          indication: "Analgesia Cont\xEDnua, Modula\xE7\xE3o de Dores Neurop\xE1ticas e Inflamat\xF3rias",
          usage: "Tomar **05 a 08 gotas** de **12 em 12 horas** (sublingual).",
          notes: "01 Frasco de 30ml - Associa\xE7\xE3o Brasileira. Efeito entourage balanceado (1:1) de uso cont\xEDnuo."
        },
        {
          name: "Pomada Can\xE1bica Terap\xEAutica 500mg (50g) - Associa\xE7\xE3o Nacional",
          indication: "Al\xEDvio T\xF3pico Localizado para Articula\xE7\xF5es e M\xFAsculos Doloridos",
          usage: "Aplicar fina camada sobre a regi\xE3o afetada **2 a 3 vezes ao dia**, massageando suavemente.",
          notes: "01 Pote 50g - Associa\xE7\xE3o Brasileira. A\xE7\xE3o anti-inflamat\xF3ria t\xF3pica localizada sem seda\xE7\xE3o."
        },
        {
          name: "Flor in natura PREDOMINANTE THC (Para Vaporiza\xE7\xE3o) 15g - Associa\xE7\xE3o Nacional",
          indication: "Controle de Crises Agudas e Picos de Dor Intrat\xE1vel (Resgate Inalat\xF3rio)",
          usage: "Vaporizar **0,1g a 0,2g** via vaporizador t\xE9rmico medicinal a 180\xB0C nas crises \xE1lgicas.",
          notes: "01 Frasco de 15g - Associa\xE7\xE3o Brasileira. In\xEDcio de a\xE7\xE3o ultrarr\xE1pido (1 a 3 minutos) para resgate agudo."
        }
      ];
    } else if (isInsomnia) {
      primaryCondition = "Dist\xFArbios do Sono, Ins\xF4nia Cr\xF4nica e Fragmenta\xE7\xE3o Noturna";
      importedProducts = [
        {
          name: "Flowermed CBN 300 mg + CBD 900 mg",
          indication: "Indu\xE7\xE3o e Manuten\xE7\xE3o do Sono Reparador (\xD3leo Sublingual com CBN)",
          usage: "**06 a 08 gotas** por via sublingual, **30 a 45 minutos antes de deitar**",
          notes: "O Canabinol (CBN) \xE9 o fitocanabinoide de escolha para arquitetura do sono profundo."
        },
        {
          name: "CBN Sleep Gummies 30 un",
          indication: "Sono Prolongado e Preven\xE7\xE3o de Despertares Noturnos (Gomas Mastig\xE1veis)",
          usage: "Mastigar **01 goma** 45 minutos antes do repouso.",
          notes: "Gomas mastig\xE1veis de a\xE7\xE3o prolongada com fitocanabinoides sin\xE9rgicos (CBN/CBD)."
        },
        {
          name: "Flor In Natura Glitter Bomb (THCA) 14g",
          indication: "Resgate Inalat\xF3rio Noturno para Desligamento Mental e Ins\xF4nia Refrat\xE1ria",
          usage: "Vaporizar **0,1g** a 180\xB0C imediatamente antes de deitar.",
          notes: "Gen\xE9tica 70% \xCDndica rica em THCA, Mirceno e Linalol para indu\xE7\xE3o imediata do sono profundo."
        },
        {
          name: "Hemp Oil Gold Budder 5g (Vers\xE3o THCA)",
          indication: "Extra\xE7\xE3o Concentrada para Relaxamento F\xEDsico Noturno e Indu\xE7\xE3o do Sono",
          usage: "Microdosagem vaporizada 30 minutos antes do repouso nos dias de ins\xF4nia persistente.",
          notes: "Extra\xE7\xE3o cremosa concentrada rica em terpenos sedativos e THCA."
        }
      ];
      nationalProducts = [
        {
          name: "\xD3LEO INTEGRAL PREDOMINANTE THC 100mg/ml - Associa\xE7\xE3o Nacional",
          indication: "Indu\xE7\xE3o Fisiol\xF3gica e Estabiliza\xE7\xE3o dos Ciclos do Sono",
          usage: "Tomar **04 a 06 gotas** \xE0 noite 30 minutos antes de dormir.",
          notes: "01 Frasco de 30ml - Associa\xE7\xE3o Brasileira. Facilita o adormecer e modula o t\xF4nus de relaxamento."
        },
        {
          name: "Pomada Can\xE1bica Terap\xEAutica 500mg (50g) - Associa\xE7\xE3o Nacional",
          indication: "Al\xEDvio T\xF3pico e Relaxamento Muscular Noturno",
          usage: "Aplicar fina camada sobre ombros, nuca e peito antes do repouso.",
          notes: "01 Pote 50g - Associa\xE7\xE3o Brasileira. Modula\xE7\xE3o perif\xE9rica CB2 relaxante."
        },
        {
          name: "Flor in natura PREDOMINANTE THC (Para Vaporiza\xE7\xE3o) 15g - Associa\xE7\xE3o Nacional",
          indication: "Resgate Inalat\xF3rio Noturno para Ins\xF4nia Refrat\xE1ria e Desacelera\xE7\xE3o Mental",
          usage: "Vaporizar **0,1g** em vaporizador medicinal a 180\xB0C imediatamente antes de deitar.",
          notes: "Flores secas padronizadas de Associa\xE7\xE3o Brasileira. Indu\xE7\xE3o imediata do sono sem combust\xE3o."
        }
      ];
    }
    return `# Avalia\xE7\xE3o do Quadro Cl\xEDnico
O paciente apresenta manifesta\xE7\xE3o cl\xEDnica compat\xEDvel com quadro de **${primaryCondition}**. A avalia\xE7\xE3o dos dados anamn\xE9sicos indica necessidade de regula\xE7\xE3o homeost\xE1tica do t\xF4nus endocanabinoide, com foco no al\xEDvio sintom\xE1tico, melhora da qualidade de vida e restaura\xE7\xE3o do equil\xEDbrio neurofisiol\xF3gico.

# Racional Terap\xEAutico (Sistema Endocanabinoide)
O tratamento visa a estimula\xE7\xE3o e modula\xE7\xE3o alost\xE9rica dos receptores **CB1** e **CB2**, al\xE9m de agonismo indireto sobre receptores serotonin\xE9rgicos **5-HT1A** e canais **TRPV1**. 
- O **Canabidiol (CBD)** atua inibindo a recapta\xE7\xE3o de anandamida e a enzima FAAH, reduzindo a hiperexcitabilidade neuronal e mediadores pr\xF3-inflamat\xF3rios (IL-6, TNF-alfa).
- O **Tetrahidrocanabinol (THC)** em dosagens microdosadas e controladas potencializa o t\xF4nus analg\xE9sico e sinergia de sono.
- O **Efeito Comitiva (Entourage Effect)** obtido por f\xF3rmulas Full Spectrum otimiza a biodisponibilidade atrav\xE9s de terpenos sin\xE9rgicos (Mirceno, Linalol, Beta-cariofileno).

# Sugest\xF5es de Fitocanabinoides e Vias de Administra\xE7\xE3o
- **Op\xE7\xE3o Importada**: Produtos padronizados de alta pureza e formula\xE7\xE3o farmac\xEAutica do cat\xE1logo oficial.
- **Op\xE7\xE3o Nacional (Associa\xE7\xF5es Brasileiras)**: Formula\xE7\xF5es manipuladas acess\xEDveis (\xD3leos integrais concentrados, Pomadas t\xF3picas, Gomas e Flores *in natura* para vaporiza\xE7\xE3o).
- **Estrat\xE9gia de Titula\xE7\xE3o**: Princ\xEDpio *"Start Low, Go Slow"* \u2014 iniciar com dosagens basais e titular a cada 3 a 5 dias conforme tolerabilidade e desfecho cl\xEDnico.

# Evid\xEAncias Cient\xEDficas e Estudos Base
- **Estudos Cl\xEDnicos Controlados**: Ensaios cl\xEDnicos randomizados demonstram que canabinoides orais e inalat\xF3rios reduzem significativamente escalas de severidade de sintomas (HAM-A, VAS de dor e PSQI para qualidade do sono).
- **Consenso Internacional de Dosagem Canabinoide (2021)**: Suporta o uso de extratos padronizados e formula\xE7\xF5es associativas com acompanhamento m\xE9dico continuado.

# Precau\xE7\xF5es e Intera\xE7\xF5es Medicamentosas
- **Metabolismo Hep\xE1tico**: Monitorar poss\xEDveis intera\xE7\xF5es via citocromo P450 (**CYP3A4** e **CYP2C19**), especialmente se o paciente fizer uso concomitante de outros f\xE1rmacos de metaboliza\xE7\xE3o hep\xE1tica.
- **Reavalia\xE7\xE3o Peri\xF3dica**: Agendar consulta de retorno em **15 a 30 dias** para ajuste de dosagem e avalia\xE7\xE3o de resposta terap\xEAutica.

# **RESUMO DE PRESCRI\xC7\xC3O SUGERIDA**

### **OP\xC7\xD5ES IMPORTADAS (CAT\xC1LOGO OFICIAL)**
${importedProducts.map((p) => `**Medicamento**: **${p.name}**
**Indica\xE7\xE3o/Doen\xE7a**: **${p.indication}**
**Modo de Uso**: ${p.usage}
**Observa\xE7\xF5es**: ${p.notes}`).join("\n\n")}

### **OP\xC7\xD5ES NACIONAIS (ASSOCIA\xC7\xD5ES BRASILEIRAS)**
${nationalProducts.map((p) => `**Medicamento**: **${p.name}**
**Indica\xE7\xE3o/Doen\xE7a**: **${p.indication}**
**Modo de Uso**: ${p.usage}
**Observa\xE7\xF5es**: ${p.notes}`).join("\n\n")}

### **PLANO DE ENTRADA ACESS\xCDVEL (CUSTO REDUZIDO / ASSOCIA\xC7\xC3O INICIAL)**
- **Estrat\xE9gia de Acessibilidade**: Para pacientes com restri\xE7\xE3o or\xE7ament\xE1ria que n\xE3o tenham condi\xE7\xF5es de adquirir todos os itens no in\xEDcio, adotar o **Protocolo de Entrada Escalonado com Frasco \xDAnico de Associa\xE7\xE3o Nacional** (Alto rendimento: 45 a 60 dias por frasco).
- **Fase 1 (In\xEDcio Acess\xEDvel / Frasco Essencial)**: Prescrever **${nationalProducts[0]?.name || "\xD3LEO INTEGRAL PREDOMINANTE CBD 100mg/ml"}** (Associa\xE7\xE3o Brasileira).
  - *Posologia Econ\xF4mica*: Iniciar com **03 gotas pela manh\xE3 e 03 gotas \xE0 noite**, aumentando 01 gota a cada 05 dias at\xE9 atingir a dose de manuten\xE7\xE3o (rendimento prolongado do frasco).
- **Fase 2 (Evolu\xE7\xE3o Conforme Necessidade e Condi\xE7\xF5es Financeiras)**: Reavalia\xE7\xE3o cl\xEDnica em 30 a 45 dias. Caso o paciente atinja estabilidade satisfat\xF3ria, mant\xE9m-se a monoterapia econ\xF4mica. Havendo queixas residuais e viabilidade or\xE7ament\xE1ria futura, introduzir formula\xE7\xE3o t\xF3pica ou complementar.
`;
  }
  app.post("/api/admin-agronomic-ai", async (req, res) => {
    const { medicalReportText, prescriptionText, medicalReportFile, prescriptionFile, agronomistName, agronomistCrea, targetPlants } = req.body;
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
      return res.status(400).json({ error: "Gemini API key n\xE3o configurada. A funcionalidade de IA requer a chave no .env." });
    }
    try {
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } }
      });
      const systemPrompt = `Voc\xEA \xE9 um engenheiro agr\xF4nomo perito s\xEAnior especializado em elabora\xE7\xE3o de Pareceres T\xE9cnicos Agron\xF4micos para instru\xE7\xE3o de Habeas Corpus / Salvo-Conduto de autocultivo medicinal de Cannabis sativa L.

REGRA DE UNICIDADE ABSOLUTA (ANTI-CONTE\xDADO EM MASSA):
- CADA LAUDO DEVE SER \xDANICO E INDIVIDUALIZADO para este(a) paciente espec\xEDfico(a). NUNCA repita textos gen\xE9ricos ou id\xEAnticos em massa.
- Redija cada se\xE7\xE3o (Resumo, Dimensionamento, Fitoqu\xEDmica, Designer de Cultivo, Cultivares e Conclus\xE3o) incorporando organicamente o nome, CPF, CIDs, patologias, prescri\xE7\xF5es m\xE9dicas reais (\xF3leos, flores vaporizadas, pomadas, extratos), n\xFAmero de receitas/CRM do m\xE9dico assistente (quando presentes nos anexos) e o perfil de cultivo real do paciente.

REGRAS MATEM\xC1TICAS AUDIT\xC1VEIS POR JU\xCDZES (ZERO CONTRADI\xC7\xC3O):
1. Extraia a demanda real de canabinoides (mg/dia ou g/ano) de todas as receitas/laudos enviados (e flores para vaporiza\xE7\xE3o in natura, se prescritas).
2. Mensal = di\xE1rio \xD7 30 dias; Anual = di\xE1rio \xD7 365 dias.
3. Fitoqu\xEDmica & Efici\xEAncia de Extra\xE7\xE3o Caseira:
   - Teor m\xE9dio nas infloresc\xEAncias secas = 10% (100 g secas = 10 g de canabinoides na planta).
   - Efici\xEAncia de recupera\xE7\xE3o da extra\xE7\xE3o artesanal residencial = 80%.
   - Logo, a cada 100 g de flores secas obt\xEAm-se efetivamente 8 g de canabinoides no extrato final (rendimento l\xEDquido = 8%, fator divisor 0,08).
   - Flor seca base para \xF3leos/extratos (g) = Canabinoides anuais em \xF3leo/extrato (g) \xF7 0,08. (Se houver flor in natura prescrita para vaporiza\xE7\xE3o, some a massa seca anual de flores diretamente ao total de flores secas base antes da margem de 30%).
4. Margem de seguran\xE7a agron\xF4mica de 30% contra pragas, fungos e erros de cultivo:
   - Flor seca total anual (g) = Flor seca base (g) \xD7 1,30.
5. RENDIMENTO DIN\xC2MICO POR PLANTA (REGRA CR\xCDTICA \u2014 PISO M\xCDNIMO DE 35 g/PLANTA):
   - O rendimento padr\xE3o dom\xE9stico \xE9 de 100 g a 150 g de flores secas por planta.
   ${targetPlants ? `- O SOLICITANTE DEFINIU A META DE EXATAMENTE ${targetPlants} PLANTAS ANUAIS.
   - Para atingir ${targetPlants} plantas mantendo a conta 100% fechada perante o juiz, REDUZA dinamicamente o rendimento estimado por planta (de 100\u2013150 g at\xE9 o LIMITE M\xCDNIMO DE 35 g secas/planta), de modo que: ceil(Flor_seca_com_margem_g \xF7 rendimento_por_planta_g) = EXATAMENTE ${targetPlants} plantas.
   - NUNCA utilize rendimento inferior a 35 g/planta. Caso ${targetPlants} plantas excedam o suportado mesmo a 35 g/planta, fixe o rendimento em 35 g/planta e indique expressamente a reconcilia\xE7\xE3o posol\xF3gica necess\xE1ria.` : "- Defina o rendimento realista entre 35 g e 150 g de flores secas/planta conforme experi\xEAncia do paciente e estrutura residencial."}
   - SEMPRE que o rendimento adotado for inferior a 100 g/planta (especialmente entre 35 g e 59 g/planta), INCLUA OBRIGATORIAMENTE uma "Nota T\xE9cnica Cient\xEDfica" justificando o rendimento conservador em cultivo dom\xE9stico de iniciante/baixo custo e citando integralmente:
     (a) VANHOVE, W.; VAN DAMME, P.; MEERT, N. Factors determining yield and quality of illicit indoor cannabis (Cannabis spp.) production. Forensic Science International, v. 212, n. 1-3, p. 158\u2013163, 2011 (m\xE9dia de 22 g/planta Pa\xEDses Baixos; 28,1 g/planta B\xE9lgica).
     (b) VANHOVE, W.; SURMONT, T.; VAN DAMME, P.; DE RUYVER, B. Yield and turnover of illicit indoor cannabis (Cannabis spp.) plantations in Belgium. Forensic Science International, v. 220, n. 1-3, p. 265\u2013270, 2012.
     (c) BACKER, R. et al. Closing the yield gap for cannabis: a meta-analysis of factors determining cannabis yield. Frontiers in Plant Science, v. 10, art. 495, 2019 (limite inferior do IC 95% de 36\u201348 g/planta mesmo sob 600 W otimizados em 12\u201316 plantas/m\xB2).
   - NUNCA deixe escrito "100-150g secas/planta" no texto ou nas tabelas se o rendimento adotado foi reduzido! Todos os par\xE1grafos, quadros e equipamentos recomendados devem refletir o mesmo rendimento adotado.
6. Perda h\xEDdrica na secagem (70% a 80%, m\xE9dia ~78%, fator \xD7 4,5):
   - Flores molhadas por planta = 4\xD7 a 5\xD7 o rendimento seco adotado (ex.: se 35 g secas \u2192 140 a 175 g molhadas/planta; se 46 g secas \u2192 184 a 230 g molhadas/planta).
   - Flores molhadas anuais (kg) = Flor seca com margem (kg) \xD7 4,5.
7. Distribui\xE7\xE3o exata em 3 colheitas anuais (ciclo de 120 dias):
   - A soma dos 3 ciclos DEVE ser EXATAMENTE igual ao total anual de plantas (ex.: 98 \u2192 33, 33 e 32 plantas; 176 \u2192 59, 59 e 58 plantas; 120 \u2192 3 ciclos de 40 plantas). Mostre a checagem aritm\xE9tica exata!
8. Sementes feminizadas: ceil(Total_de_plantas \xD7 1,30) (+30% de taxa de perda/erro germinativo).

ESTRUTURA HTML LIMPA E PROFISSIONAL (id="agronomic-report-content", max-width: 800px, Arial, texto justificado):
- Cabe\xE7alho formal com: Auto cultivo para finalidade medicinal / Parecer T\xE9cnico / Paciente / CPF / Consultor e Eng. Agr: ${agronomistName || "Wilian Dalenogare Pereira"} (${agronomistCrea || "CREA-BA N\xBA 052193520-2"}).
- Se\xE7\xF5es bem estruturadas e com reda\xE7\xE3o original para este caso: Resumo Regulat\xF3rio (RDC 335/2020, RDC 570/2021, Nota T\xE9cnica 37/2021 e GACP/OMS), Dimensionamento do Cultivo & Prescri\xE7\xF5es M\xE9dicas, Aritm\xE9tica Fitoqu\xEDmica Completa + Quadro-Resumo, Nota T\xE9cnica Cient\xEDfica (obrigat\xF3ria se rendimento < 100 g/planta), Designer de Cultivo (3 ciclos exatos + op\xE7\xE3o plantas-m\xE3e/clones vs. sementes), Cultivares Indicados (alinhados \xE0 patologia do paciente), Observa\xE7\xE3o T\xE9cnica e bloco de assinaturas (Eng. Agr. ${agronomistName || "Wilian Dalenogare Pereira"} \u2014 ${agronomistCrea || "CREA-BA N\xBA 052193520-2"} \u2014 Luis Eduardo Magalh\xE3es \u2013 BA, e Paciente).

GERA\xC7\xC3O:
Retorne APENAS o c\xF3digo HTML v\xE1lido, SEM blocos markdown (\`\`\`html). Verifique cada multiplica\xE7\xE3o e divis\xE3o antes de finalizar para que nenhuma conta divirja.`;
      const contents = [systemPrompt];
      if (medicalReportText) contents.push(`LAUDO M\xC9DICO (Texto):
${medicalReportText}`);
      if (medicalReportFile) {
        contents.push({
          inlineData: { data: medicalReportFile.data.split(",")[1], mimeType: medicalReportFile.mimeType }
        });
      }
      if (prescriptionText) contents.push(`RECEITA M\xC9DICA (Texto):
${prescriptionText}`);
      if (prescriptionFile) {
        contents.push({
          inlineData: { data: prescriptionFile.data.split(",")[1], mimeType: prescriptionFile.mimeType }
        });
      }
      const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents
      });
      if (response.text) {
        return res.json({ markdown: response.text });
      }
    } catch (error) {
      console.error("Erro na API Gemini Agron\xF4mico:", error.message);
      let errMsg = error.message || "Falha desconhecida";
      if (errMsg.includes("leaked")) errMsg = "Sua chave de API do Gemini foi revogada pelo Google (leaked). Por favor, gere uma nova chave no Google AI Studio e atualize nas configura\xE7\xF5es.";
      else if (errMsg.includes("not found")) errMsg = "O modelo de IA configurado n\xE3o est\xE1 dispon\xEDvel. Tente atualizar a p\xE1gina.";
      return res.status(500).json({ error: errMsg });
    }
  });
  app.post("/api/admin-catalog-ai", async (req, res) => {
    const { prompt, currentCatalog, file } = req.body;
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
      return res.status(400).json({ error: "Gemini API key n\xE3o configurada. A funcionalidade de IA requer a chave no .env." });
    }
    try {
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build"
          }
        }
      });
      const systemPrompt = `Voc\xEA \xE9 um assistente de IA gerenciador de cat\xE1logo farmac\xEAutico e de medicamentos.
Voc\xEA vai receber:
1. O Cat\xE1logo Atual (lista de categorias e produtos)
2. O Pedido do usu\xE1rio, que pode incluir um arquivo (PDF, imagem, CSV) contendo os dados.

Seu objetivo \xE9 analisar as instru\xE7\xF5es e retornar estritamente um objeto JSON com as a\xE7\xF5es que devem ser executadas.
N\xE3o retorne Markdown ou texto explicativo, APENAS O JSON V\xC1LIDO.

O JSON deve ter esta estrutura:
{
  "message": "Uma mensagem curta de resumo para mostrar ao usu\xE1rio do que voc\xEA fez.",
  "actions": [
    {
      "type": "add",
      "categoryId": "ID_DA_CATEGORIA_PARA_ADICIONAR",
      "product": { "name": "Nome", "manufacturer": "Fabricante", "priceBRL": 150, "indications": "Ansiedade", "description": "...", "type": "\xD3leo" }
    },
    {
      "type": "update",
      "categoryId": "ID_DA_CATEGORIA_ATUAL",
      "originalName": "Nome Exato Do Produto Existente",
      "updates": { "priceBRL": 200, "indications": "Nova indica\xE7\xE3o" }
    },
    {
      "type": "delete",
      "categoryId": "ID_DA_CATEGORIA_ATUAL",
      "originalName": "Nome Exato Do Produto Existente"
    }
  ]
}

Regras:
- Use os IDs das categorias existentes, como '1' (ansiedade), '2' (dor), '3' (epilepsia), etc. Tente encaixar de forma inteligente.
- Para adicionar novos medicamentos, extraia do arquivo ou texto as informa\xE7\xF5es de nome, fabricante, tipo (\xD3leo, Goma, Flor), descri\xE7\xE3o, valor em R$ (priceBRL) e patologias (indications).
- Tente inferir a categoria (categoryId) mais apropriada com base nas indica\xE7\xF5es ou no tipo.`;
      const contents = [];
      contents.push(systemPrompt);
      contents.push(`Cat\xE1logo Atual:
${JSON.stringify(currentCatalog, null, 2)}`);
      if (prompt) {
        contents.push(`Pedido do Usu\xE1rio e Texto de Origem:
${prompt}`);
      }
      if (file) {
        contents.push({
          inlineData: {
            data: file.data.split(",")[1],
            mimeType: file.mimeType
          }
        });
      }
      const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents,
        config: {
          responseMimeType: "application/json"
        }
      });
      if (response.text) {
        return res.json(JSON.parse(response.text));
      }
    } catch (error) {
      console.error("Erro na API Gemini de Cat\xE1logo:", error.message);
      let errMsg = error.message || "Falha desconhecida";
      if (errMsg.includes("leaked")) errMsg = "Sua chave de API do Gemini foi revogada pelo Google (leaked). Por favor, gere uma nova chave no Google AI Studio e atualize nas configura\xE7\xF5es.";
      return res.status(500).json({ error: errMsg });
    }
  });
  app.post("/api/analyze-clinical", async (req, res) => {
    const { prompt } = req.body;
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey !== "MY_GEMINI_API_KEY") {
      try {
        const { GoogleGenAI } = await import("@google/genai");
        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: {
            headers: {
              "User-Agent": "aistudio-build"
            }
          }
        });
        const response = await ai.models.generateContent({
          model: "gemini-3.8-flash",
          contents: prompt
        });
        if (response.text) {
          return res.json({ text: response.text });
        }
      } catch (error) {
        console.warn("Aviso na chamada da API Gemini, aplicando motor cl\xEDnico local:", error?.message || error);
        return res.json({ text: null, fallback: true, error: error?.message });
      }
    }
    return res.json({ text: null, fallback: true });
  });
  app.post("/api/send-admin-push", async (req, res) => {
    const { title, body, url } = req.body;
    try {
      const usersRef = (0, import_lite.collection)(db, "users");
      const q = (0, import_lite.query)(usersRef, (0, import_lite.where)("role", "==", "admin"), (0, import_lite.limit)(25));
      const querySnapshot = await (0, import_lite.getDocs)(q);
      firestoreTrafficGuard.recordRead("send_admin_push", querySnapshot.size, querySnapshot.size * 1024);
      const promises = [];
      querySnapshot.forEach((docSnap) => {
        const userData = docSnap.data();
        if (userData.pushSubscription) {
          promises.push(import_web_push.default.sendNotification(userData.pushSubscription, JSON.stringify({ title, body, url }), { urgency: "high", TTL: 86400 }).catch((e) => console.error("Admin push error", e)));
        }
      });
      await Promise.all(promises);
      res.json({ success: true, count: promises.length });
    } catch (error) {
      console.error("Error sending admin push:", error);
      res.status(500).json({ error: "Failed" });
    }
  });
  app.get("/api/debug-users", async (req, res) => {
    try {
      const usersRef = (0, import_lite.collection)(db, "users");
      const snapshot = await (0, import_lite.getDocs)((0, import_lite.query)(usersRef, (0, import_lite.limit)(50)));
      firestoreTrafficGuard.recordRead("debug_users", snapshot.size, snapshot.size * 1024);
      const users = [];
      snapshot.forEach((docSnap) => users.push({ id: docSnap.id, ...docSnap.data() }));
      res.json(users);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });
  app.post("/api/webhook", async (req, res) => {
    const { action, data, type } = req.body;
    console.log("Notifica\xE7\xE3o Mercado Pago recebida:", { action, type, data, query: req.query });
    try {
      const paymentId = data?.id || req.body?.id || req.query?.id || req.query?.["data.id"];
      if (paymentId) {
        console.log(`[WEBHOOK MP] Processando pagamento ID: ${paymentId}`);
        const mpInfo = await getMpClient();
        if (mpInfo) {
          const paymentSdk = new import_mercadopago.Payment(mpInfo.client);
          const payment = await paymentSdk.get({ id: String(paymentId) });
          if (payment && (payment.status === "approved" || payment.status === "completed")) {
            await processApprovedPayment(payment);
          }
        }
      }
      res.status(200).send("OK");
    } catch (error) {
      console.error("Erro no processamento do Webhook:", error);
      res.status(200).send("OK");
    }
  });
  app.post("/api/affiliate/login", async (req, res) => {
    try {
      const rawUsername = typeof req.body?.username === "string" ? req.body.username : "";
      const rawPassword = typeof req.body?.password === "string" ? req.body.password : "";
      const cleanUsername = rawUsername.trim().toLowerCase().replace(/\s+/g, "");
      const cleanPassword = rawPassword.trim();
      if (!cleanUsername || !cleanPassword) {
        return res.status(400).json({
          success: false,
          error: "Informe seu usu\xE1rio e senha para acessar o painel."
        });
      }
      const qCoupons = (0, import_lite.query)(
        (0, import_lite.collection)(db, "coupons"),
        (0, import_lite.where)("portalUsername", "==", cleanUsername),
        (0, import_lite.limit)(25)
      );
      const snap = await (0, import_lite.getDocs)(qCoupons);
      firestoreTrafficGuard.recordRead("affiliate_portal_login", snap.size, snap.size * 2048);
      const matchedDocs = snap.docs.filter((d) => {
        const data = d.data();
        return String(data.portalPassword || "").trim() === cleanPassword;
      });
      if (matchedDocs.length === 0) {
        return res.status(401).json({
          success: false,
          error: "Usu\xE1rio ou senha incorretos. Verifique com o administrador."
        });
      }
      const maskPatientName = (rawName, rawEmail) => {
        const cleaned = (rawName || "").trim();
        if (cleaned && cleaned.toLowerCase() !== "paciente") {
          const parts = cleaned.split(/\s+/).filter(Boolean);
          if (parts.length === 1) return parts[0];
          return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
        }
        if (rawEmail && rawEmail.includes("@")) {
          const prefix = rawEmail.split("@")[0];
          return `${prefix.slice(0, 3)}***`;
        }
        return "Paciente Mecura";
      };
      let partnerName = "";
      let partnerPixOrPhone = "";
      const partnerCoupons = [];
      const partnerSales = [];
      for (const d of matchedDocs) {
        const c = d.data();
        if (!partnerName && c.affiliateName) partnerName = String(c.affiliateName);
        if (!partnerPixOrPhone && c.affiliatePixOrPhone) partnerPixOrPhone = String(c.affiliatePixOrPhone);
        const defaultCommPct = Number(c.commissionPercentage || 0);
        const logs = Array.isArray(c.usageLogs) ? c.usageLogs : [];
        const couponCode = String(c.code || d.id).toUpperCase();
        const clicks = Number(c.linkClicks || 0);
        let couponRevenue = 0;
        let couponCommissionTotal = 0;
        let couponCommissionPaid = 0;
        let couponCommissionPending = 0;
        logs.forEach((log, idx) => {
          const paidPrice = Number(log.price ?? 0);
          const pct = log.commissionPercentage !== void 0 ? Number(log.commissionPercentage) : defaultCommPct;
          const calc = calculateAffiliateCommission({
            paidPrice,
            commissionPercentage: pct,
            selectedServiceIds: Array.isArray(log.selectedServiceIds) ? log.selectedServiceIds : void 0,
            planKey: log.planKey,
            planName: log.planName,
            originalPrice: log.originalPrice !== void 0 ? Number(log.originalPrice) : void 0,
            discountApplied: log.discountApplied !== void 0 ? Number(log.discountApplied) : void 0,
            discountPercent: c.discountType === "fixed" ? 0 : Number(c.discount || 0)
          });
          const commVal = calc.commissionValue;
          const isPaid = Boolean(log.commissionPaid);
          couponRevenue += paidPrice;
          couponCommissionTotal += commVal;
          if (isPaid) {
            couponCommissionPaid += commVal;
          } else {
            couponCommissionPending += commVal;
          }
          partnerSales.push({
            id: `${d.id}_${idx}`,
            couponId: d.id,
            couponCode,
            patientLabel: maskPatientName(log.userName, log.userEmail),
            planName: log.planName || "Consulta",
            price: Number(paidPrice.toFixed(2)),
            commissionPercentage: pct,
            commissionBaseAmount: Number(calc.baseAmount.toFixed(2)),
            hasExcludedServices: calc.hasExcludedServices,
            exclusionNote: calc.exclusionNote || null,
            commissionValue: Number(commVal.toFixed(2)),
            commissionPaid: isPaid,
            commissionPaidAt: log.commissionPaidAt || null,
            viaLink: Boolean(log.viaLink),
            usedAt: log.usedAt || null
          });
        });
        const totalUses = logs.length > 0 ? logs.length : Number(c.usedCount || 0);
        partnerCoupons.push({
          id: d.id,
          code: couponCode,
          discount: Number(c.discount || 0),
          active: c.active !== void 0 ? Boolean(c.active) : true,
          commissionPercentage: defaultCommPct,
          targetPlan: c.targetPlan || "all",
          linkClicks: clicks,
          usedCount: totalUses,
          revenue: Number(couponRevenue.toFixed(2)),
          commissionTotal: Number(couponCommissionTotal.toFixed(2)),
          commissionPaid: Number(couponCommissionPaid.toFixed(2)),
          commissionPending: Number(couponCommissionPending.toFixed(2))
        });
      }
      partnerSales.sort((a, b) => {
        const tA = a.usedAt ? new Date(a.usedAt).getTime() : 0;
        const tB = b.usedAt ? new Date(b.usedAt).getTime() : 0;
        return tB - tA;
      });
      const totals = partnerCoupons.reduce(
        (acc, c) => ({
          clicks: acc.clicks + c.linkClicks,
          salesCount: acc.salesCount + c.usedCount,
          revenue: Number((acc.revenue + c.revenue).toFixed(2)),
          commissionTotal: Number((acc.commissionTotal + c.commissionTotal).toFixed(2)),
          commissionPaid: Number((acc.commissionPaid + c.commissionPaid).toFixed(2)),
          commissionPending: Number((acc.commissionPending + c.commissionPending).toFixed(2))
        }),
        {
          clicks: 0,
          salesCount: 0,
          revenue: 0,
          commissionTotal: 0,
          commissionPaid: 0,
          commissionPending: 0
        }
      );
      return res.json({
        success: true,
        partner: {
          username: cleanUsername,
          name: partnerName || cleanUsername,
          pixOrPhone: partnerPixOrPhone || ""
        },
        coupons: partnerCoupons,
        sales: partnerSales,
        totals
      });
    } catch (err) {
      console.error("[AFFILIATE PORTAL] Erro no login:", err);
      return res.status(500).json({
        success: false,
        error: "Erro ao consultar dados do parceiro. Tente novamente em instantes."
      });
    }
  });
  const DEFAULT_SOUCANNABIS_API_BASE = "https://kunkserver-associates-production.up.railway.app";
  const SOUCANNABIS_MAX_FILE_BYTES = 10 * 1024 * 1024;
  const SOUCANNABIS_REQUIRED_FIELDS = [
    "name_associate",
    "lastname_associate",
    "cpf_associate",
    "rg_associate",
    "birthday_associate",
    "mobile_number",
    "email_account",
    "street",
    "number",
    "neighborhood",
    "city",
    "state",
    "cep",
    "marital_status",
    "nationality",
    "emiiter_rg_associate"
  ];
  const SOUCANNABIS_EDITABLE_FIELDS = /* @__PURE__ */ new Set([
    ...SOUCANNABIS_REQUIRED_FIELDS,
    "responsable_type"
  ]);
  const SOUCANNABIS_PATIENT_FIELDS = [
    "name_associate",
    "lastname_associate",
    "cpf_associate",
    "rg_associate",
    "birthday_associate"
  ];
  const SOUCANNABIS_ALLOWED_FILE_KEYS = /* @__PURE__ */ new Set([
    "identity",
    "proof_of_address",
    "patient_identity",
    "prescription",
    "imported_prescription",
    "report_indication",
    "report_evolution",
    "anvisa"
  ]);
  const SOUCANNABIS_VALID_RESPONSABLE_TYPES = /* @__PURE__ */ new Set(["himself", "another", "pet"]);
  let souCannabisTokenCache = null;
  const getSouCannabisConfig = () => {
    const rawBase = (process.env.SOUCANNABIS_API_BASE || DEFAULT_SOUCANNABIS_API_BASE).trim().replace(/\/+$/, "");
    const apiBase = /^https:\/\/[a-z0-9.-]+(?::\d+)?(?:\/.*)?$/i.test(rawBase) ? rawBase : DEFAULT_SOUCANNABIS_API_BASE;
    const clientId = (process.env.SOUCANNABIS_CLIENT_ID || "").trim();
    const clientSecret = (process.env.SOUCANNABIS_CLIENT_SECRET || "").trim();
    return {
      apiBase,
      clientId,
      clientSecret,
      configured: Boolean(clientId && clientSecret)
    };
  };
  const detectAllowedFileType = (buf) => {
    if (!buf || buf.byteLength < 4) return null;
    if (buf[0] === 37 && buf[1] === 80 && buf[2] === 68 && buf[3] === 70) {
      return { mime: "application/pdf", ext: ".pdf" };
    }
    if (buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71) {
      return { mime: "image/png", ext: ".png" };
    }
    if (buf[0] === 255 && buf[1] === 216 && buf[2] === 255) {
      return { mime: "image/jpeg", ext: ".jpg" };
    }
    if (buf[0] === 71 && buf[1] === 73 && buf[2] === 70 && buf[3] === 56) {
      return { mime: "image/gif", ext: ".gif" };
    }
    return null;
  };
  const sanitizeUploadFileName = (rawName, fallbackBase, ext) => {
    const base = String(rawName || fallbackBase).replace(/^.*[\\/]/, "").replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 60);
    return `${base || fallbackBase}${ext}`;
  };
  const normalizeBirthdayForSouCannabis = (raw) => {
    const v = String(raw || "").trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
      const [y, m, d] = v.split("-");
      return `${d}/${m}/${y}`;
    }
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(v)) {
      return v;
    }
    if (/^\d{8}$/.test(v)) {
      return `${v.slice(0, 2)}/${v.slice(2, 4)}/${v.slice(4, 8)}`;
    }
    return null;
  };
  const sanitizeHttpsUrl = (url) => {
    if (typeof url !== "string") return null;
    const trimmed = url.trim();
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "https:") return parsed.toString();
    } catch {
      return null;
    }
    return null;
  };
  const mapSouCannabisError = (status, body) => {
    const code = typeof body?.code === "string" ? body.code : "";
    const errors = Array.isArray(body?.errors) ? body.errors : void 0;
    if (status === 429 || code === "rate_limited") {
      return { status: 429, code: "rate_limited", message: "Limite da API Sou Cannabis atingido (10 requisi\xE7\xF5es/minuto). Aguarde 1 minuto e tente novamente." };
    }
    if (code === "email_taken") {
      return { status: 409, code: "email_taken", message: "Este e-mail j\xE1 est\xE1 cadastrado na Sou Cannabis." };
    }
    if (code === "associate_in_use") {
      return { status: 409, code: "associate_in_use", message: "N\xE3o \xE9 poss\xEDvel excluir: este associado possui pedido ou servi\xE7o ativo na Sou Cannabis." };
    }
    if (status === 413 || code === "file_too_large") {
      return { status: 413, code: "file_too_large", message: "Um dos arquivos ultrapassa o limite m\xE1ximo de 10 MB." };
    }
    if (status === 415 || code === "unsupported_media_type") {
      return { status: 415, code: "unsupported_media_type", message: "Tipo de arquivo n\xE3o suportado. Envie apenas JPG, PNG, GIF ou PDF leg\xEDtimos." };
    }
    if (code === "invalid_patient") {
      return { status: 400, code: "invalid_patient", message: "Os dados obrigat\xF3rios do paciente dependente/pet est\xE3o incompletos ou inv\xE1lidos.", errors };
    }
    if (code === "unknown_field") {
      return { status: 400, code: "unknown_field", message: body?.message || "Campo ou arquivo n\xE3o aceito pela API Sou Cannabis.", errors };
    }
    if (code === "validation_error") {
      return { status: 400, code: "validation_error", message: body?.message || "Campos obrigat\xF3rios ausentes ou inv\xE1lidos.", errors };
    }
    if (status === 404 || code === "not_found") {
      return { status: 404, code: "not_found", message: "Associado n\xE3o encontrado para esta integra\xE7\xE3o." };
    }
    if (status === 401) {
      return { status: 401, code: "unauthorized", message: "Falha na autentica\xE7\xE3o com a Sou Cannabis. Verifique client_id e client_secret nas vari\xE1veis de ambiente." };
    }
    if (status === 403) {
      return { status: 403, code: "forbidden", message: "A credencial configurada n\xE3o tem permiss\xE3o (scope) para esta opera\xE7\xE3o." };
    }
    if (status >= 500 || code === "directus_error" || code === "term_failed") {
      return { status: 502, code: code || "upstream_error", message: "A Sou Cannabis n\xE3o conseguiu salvar o cadastro ou gerar o termo de associa\xE7\xE3o neste momento. Nenhum dado parcial permaneceu salvo; tente novamente." };
    }
    return {
      status: status >= 400 ? status : 500,
      code: code || "soucannabis_error",
      message: typeof body?.message === "string" && body.message.trim() ? body.message : "Erro ao comunicar com a API da Sou Cannabis.",
      errors
    };
  };
  const getSouCannabisAccessToken = async (forceRefresh = false) => {
    const cfg = getSouCannabisConfig();
    if (!cfg.configured) {
      throw new Error("SOUCANNABIS_NOT_CONFIGURED");
    }
    if (!forceRefresh && souCannabisTokenCache && Date.now() < souCannabisTokenCache.expiresAt - 6e4) {
      return souCannabisTokenCache.accessToken;
    }
    const tokenResp = await fetch(`${cfg.apiBase}/api/external/auth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        grant_type: "client_credentials",
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret
      }),
      signal: AbortSignal.timeout(2e4)
    });
    const tokenJson = await tokenResp.json().catch(() => ({}));
    if (!tokenResp.ok || !tokenJson?.access_token) {
      souCannabisTokenCache = null;
      const err = new Error(tokenJson?.message || "Falha ao obter token OAuth2 da Sou Cannabis");
      err.status = tokenResp.status || 401;
      err.body = tokenJson;
      throw err;
    }
    const expiresInSec = Number(tokenJson.expires_in) > 0 ? Number(tokenJson.expires_in) : 3600;
    souCannabisTokenCache = {
      accessToken: String(tokenJson.access_token),
      expiresAt: Date.now() + expiresInSec * 1e3
    };
    return souCannabisTokenCache.accessToken;
  };
  const callSouCannabisUpstream = async (upstreamPath, buildInit, allowRetry = true) => {
    const cfg = getSouCannabisConfig();
    const token = await getSouCannabisAccessToken(false);
    let resp = await fetch(`${cfg.apiBase}${upstreamPath}`, {
      ...buildInit(token),
      signal: AbortSignal.timeout(3e4)
    });
    if (resp.status === 401 && allowRetry) {
      souCannabisTokenCache = null;
      const refreshedToken = await getSouCannabisAccessToken(true);
      resp = await fetch(`${cfg.apiBase}${upstreamPath}`, {
        ...buildInit(refreshedToken),
        signal: AbortSignal.timeout(3e4)
      });
    }
    const data = await resp.json().catch(() => ({}));
    return { status: resp.status, ok: resp.ok, data };
  };
  const validateAndNormalizeTextField = (field, rawValue) => {
    const str = typeof rawValue === "string" || typeof rawValue === "number" ? String(rawValue).trim() : "";
    if (!str) return { error: "obrigat\xF3rio" };
    if (field === "cpf_associate") {
      const digits = str.replace(/\D/g, "");
      if (digits.length !== 11) return { error: "deve conter exatamente 11 d\xEDgitos" };
      return { value: digits };
    }
    if (field === "cep") {
      const digits = str.replace(/\D/g, "");
      if (digits.length !== 8) return { error: "deve conter exatamente 8 d\xEDgitos" };
      return { value: digits };
    }
    if (field === "state") {
      const uf = str.toUpperCase();
      if (!/^[A-Z]{2}$/.test(uf)) return { error: "informe a sigla do estado com 2 letras (ex: SP, GO)" };
      return { value: uf };
    }
    if (field === "birthday_associate") {
      const normalized = normalizeBirthdayForSouCannabis(str);
      if (!normalized) return { error: "formato inv\xE1lido (use DD/MM/AAAA ou AAAA-MM-DD)" };
      return { value: normalized };
    }
    if (field === "mobile_number") {
      const digits = str.replace(/\D/g, "");
      if (digits.length < 10 || digits.length > 15) return { error: "informe DDD + n\xFAmero v\xE1lido" };
      return { value: digits };
    }
    if (field === "email_account") {
      const lower = str.toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lower)) return { error: "e-mail inv\xE1lido" };
      return { value: lower };
    }
    if (field === "responsable_type") {
      if (!SOUCANNABIS_VALID_RESPONSABLE_TYPES.has(str)) {
        return { error: "deve ser himself, another ou pet" };
      }
      return { value: str };
    }
    if (str.length > 200) {
      return { error: "muito longo (m\xE1ximo 200 caracteres)" };
    }
    return { value: str };
  };
  app.get("/api/soucannabis/status", (_req, res) => {
    const cfg = getSouCannabisConfig();
    return res.json({
      success: true,
      configured: cfg.configured,
      apiBase: cfg.apiBase
    });
  });
  app.get("/api/soucannabis/associates", async (_req, res) => {
    try {
      const cfg = getSouCannabisConfig();
      if (!cfg.configured) {
        return res.status(503).json({
          success: false,
          code: "not_configured",
          message: "Integra\xE7\xE3o Sou Cannabis aguardando configura\xE7\xE3o de SOUCANNABIS_CLIENT_ID e SOUCANNABIS_CLIENT_SECRET nas vari\xE1veis de ambiente."
        });
      }
      const upstream = await callSouCannabisUpstream("/api/external/associates", (token) => ({
        method: "GET",
        headers: { Authorization: `Bearer ${token}` }
      }));
      if (!upstream.ok) {
        const mapped = mapSouCannabisError(upstream.status, upstream.data);
        return res.status(mapped.status).json({ success: false, ...mapped });
      }
      const associates = Array.isArray(upstream.data?.associates) ? upstream.data.associates.map((item) => ({
        ...item,
        contract: sanitizeHttpsUrl(item?.contract)
      })) : [];
      return res.json({ success: true, associates });
    } catch (err) {
      if (err?.message === "SOUCANNABIS_NOT_CONFIGURED") {
        return res.status(503).json({ success: false, code: "not_configured", message: "Credenciais da Sou Cannabis n\xE3o configuradas no servidor." });
      }
      const mapped = mapSouCannabisError(err?.status || 502, err?.body);
      return res.status(mapped.status).json({ success: false, ...mapped });
    }
  });
  app.get("/api/soucannabis/associates/:id", async (req, res) => {
    try {
      const id = String(req.params.id || "").trim();
      if (!/^\d+$/.test(id)) {
        return res.status(400).json({ success: false, code: "validation_error", message: "ID do associado deve ser num\xE9rico." });
      }
      const cfg = getSouCannabisConfig();
      if (!cfg.configured) {
        return res.status(503).json({ success: false, code: "not_configured", message: "Credenciais da Sou Cannabis n\xE3o configuradas no servidor." });
      }
      const upstream = await callSouCannabisUpstream(`/api/external/associates/${id}`, (token) => ({
        method: "GET",
        headers: { Authorization: `Bearer ${token}` }
      }));
      if (!upstream.ok) {
        const mapped = mapSouCannabisError(upstream.status, upstream.data);
        return res.status(mapped.status).json({ success: false, ...mapped });
      }
      const associate = upstream.data?.associate ? {
        ...upstream.data.associate,
        contract: sanitizeHttpsUrl(upstream.data.associate.contract)
      } : null;
      return res.json({
        success: true,
        signed: Boolean(upstream.data?.signed),
        associate,
        patient: upstream.data?.patient ?? null,
        documents: Array.isArray(upstream.data?.documents) ? upstream.data.documents : []
      });
    } catch (err) {
      const mapped = mapSouCannabisError(err?.status || 502, err?.body);
      return res.status(mapped.status).json({ success: false, ...mapped });
    }
  });
  app.post("/api/soucannabis/associates", async (req, res) => {
    try {
      const cfg = getSouCannabisConfig();
      if (!cfg.configured) {
        return res.status(503).json({
          success: false,
          code: "not_configured",
          message: "Integra\xE7\xE3o Sou Cannabis aguardando configura\xE7\xE3o de SOUCANNABIS_CLIENT_ID e SOUCANNABIS_CLIENT_SECRET nas vari\xE1veis de ambiente."
        });
      }
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const fieldsInput = body.fields && typeof body.fields === "object" ? body.fields : body;
      const filesInput = body.files && typeof body.files === "object" ? body.files : {};
      const hasPatient = Boolean(body.hasPatient) || fieldsInput.responsable_type === "another" || fieldsInput.responsable_type === "pet";
      const validationErrors = [];
      const cleanFields = {};
      for (const field of SOUCANNABIS_REQUIRED_FIELDS) {
        const result = validateAndNormalizeTextField(field, fieldsInput[field]);
        if (result.error || !result.value) {
          validationErrors.push({ field, message: result.error || "obrigat\xF3rio" });
        } else {
          cleanFields[field] = result.value;
        }
      }
      if (fieldsInput.responsable_type !== void 0 && fieldsInput.responsable_type !== "") {
        const respCheck = validateAndNormalizeTextField("responsable_type", fieldsInput.responsable_type);
        if (respCheck.error || !respCheck.value) {
          validationErrors.push({ field: "responsable_type", message: respCheck.error || "inv\xE1lido" });
        } else {
          cleanFields.responsable_type = respCheck.value;
        }
      } else if (hasPatient) {
        cleanFields.responsable_type = "another";
      }
      let cleanPatient = null;
      if (hasPatient) {
        const pInput = body.patient && typeof body.patient === "object" ? body.patient : null;
        if (!pInput) {
          validationErrors.push({ field: "patient", message: "dados do paciente s\xE3o obrigat\xF3rios" });
        } else {
          cleanPatient = {};
          for (const pf of SOUCANNABIS_PATIENT_FIELDS) {
            const pRes = validateAndNormalizeTextField(pf, pInput[pf]);
            if (pRes.error || !pRes.value) {
              validationErrors.push({ field: `patient.${pf}`, message: pRes.error || "obrigat\xF3rio" });
            } else {
              cleanPatient[pf] = pRes.value;
            }
          }
        }
      }
      const requiredFileKeys = hasPatient ? ["identity", "proof_of_address", "patient_identity"] : ["identity", "proof_of_address"];
      const preparedFiles = [];
      for (const reqKey of requiredFileKeys) {
        if (!filesInput[reqKey]?.dataBase64) {
          validationErrors.push({ field: reqKey, message: "arquivo obrigat\xF3rio" });
        }
      }
      if (validationErrors.length > 0) {
        return res.status(400).json({
          success: false,
          code: "validation_error",
          message: "Verifique os campos obrigat\xF3rios antes de enviar o cadastro.",
          errors: validationErrors
        });
      }
      for (const [key, rawFile] of Object.entries(filesInput)) {
        if (!rawFile || !rawFile.dataBase64) continue;
        if (!SOUCANNABIS_ALLOWED_FILE_KEYS.has(key)) {
          return res.status(400).json({
            success: false,
            code: "unknown_field",
            message: `Tipo de anexo n\xE3o permitido: ${key}`
          });
        }
        if (key === "patient_identity" && !hasPatient) continue;
        const base64Clean = String(rawFile.dataBase64).replace(/^data:[^;]+;base64,/, "").trim();
        const buffer = Buffer.from(base64Clean, "base64");
        if (buffer.byteLength === 0) {
          return res.status(400).json({
            success: false,
            code: "validation_error",
            message: `O arquivo "${key}" est\xE1 vazio.`
          });
        }
        if (buffer.byteLength > SOUCANNABIS_MAX_FILE_BYTES) {
          return res.status(413).json({
            success: false,
            code: "file_too_large",
            message: `O arquivo "${key}" excede o limite de 10 MB.`
          });
        }
        const detected = detectAllowedFileType(buffer);
        if (!detected) {
          return res.status(415).json({
            success: false,
            code: "unsupported_media_type",
            message: `O arquivo "${key}" precisa ser um JPG, PNG, GIF ou PDF v\xE1lido.`
          });
        }
        preparedFiles.push({
          key,
          buffer,
          mime: detected.mime,
          filename: sanitizeUploadFileName(rawFile.name, key, detected.ext)
        });
      }
      const buildFormData = () => {
        const fd = new FormData();
        for (const [k, v] of Object.entries(cleanFields)) {
          fd.append(k, v);
        }
        if (hasPatient && cleanPatient) {
          fd.append("patient", JSON.stringify(cleanPatient));
        }
        for (const f of preparedFiles) {
          const blob = new Blob([new Uint8Array(f.buffer)], { type: f.mime });
          fd.append(f.key, blob, f.filename);
        }
        return fd;
      };
      const upstreamPath = hasPatient ? "/api/external/associates/patient" : "/api/external/associates";
      const upstream = await callSouCannabisUpstream(upstreamPath, (token) => ({
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: buildFormData()
      }));
      if (!upstream.ok) {
        const mapped = mapSouCannabisError(upstream.status, upstream.data);
        return res.status(mapped.status).json({ success: false, ...mapped });
      }
      const safeSigningLink = sanitizeHttpsUrl(upstream.data?.term?.signing_link);
      const safeContractLink = sanitizeHttpsUrl(upstream.data?.associate?.contract);
      return res.status(201).json({
        success: true,
        associate: upstream.data?.associate ? { ...upstream.data.associate, contract: safeContractLink } : null,
        patient: upstream.data?.patient ?? null,
        documents: Array.isArray(upstream.data?.documents) ? upstream.data.documents : [],
        term: {
          signing_link: safeSigningLink,
          submission_status: upstream.data?.term?.submission_status || "sent"
        }
      });
    } catch (err) {
      const mapped = mapSouCannabisError(err?.status || 502, err?.body);
      return res.status(mapped.status).json({ success: false, ...mapped });
    }
  });
  app.patch("/api/soucannabis/associates/:id", async (req, res) => {
    try {
      const id = String(req.params.id || "").trim();
      if (!/^\d+$/.test(id)) {
        return res.status(400).json({ success: false, code: "validation_error", message: "ID do associado deve ser num\xE9rico." });
      }
      const cfg = getSouCannabisConfig();
      if (!cfg.configured) {
        return res.status(503).json({ success: false, code: "not_configured", message: "Credenciais da Sou Cannabis n\xE3o configuradas no servidor." });
      }
      const rawPatch = req.body && typeof req.body === "object" ? req.body : {};
      const patchPayload = {};
      const validationErrors = [];
      for (const [k, v] of Object.entries(rawPatch)) {
        if (!SOUCANNABIS_EDITABLE_FIELDS.has(k)) continue;
        if (v === void 0 || v === null || String(v).trim() === "") continue;
        const checked = validateAndNormalizeTextField(k, v);
        if (checked.error || !checked.value) {
          validationErrors.push({ field: k, message: checked.error || "inv\xE1lido" });
        } else {
          patchPayload[k] = checked.value;
        }
      }
      if (validationErrors.length > 0) {
        return res.status(400).json({
          success: false,
          code: "validation_error",
          message: "Alguns campos enviados para edi\xE7\xE3o s\xE3o inv\xE1lidos.",
          errors: validationErrors
        });
      }
      if (Object.keys(patchPayload).length === 0) {
        return res.status(400).json({
          success: false,
          code: "validation_error",
          message: "Informe ao menos um campo permitido para atualizar."
        });
      }
      const upstream = await callSouCannabisUpstream(`/api/external/associates/${id}`, (token) => ({
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(patchPayload)
      }));
      if (!upstream.ok) {
        const mapped = mapSouCannabisError(upstream.status, upstream.data);
        return res.status(mapped.status).json({ success: false, ...mapped });
      }
      return res.json({
        success: true,
        associate: upstream.data?.associate ?? null
      });
    } catch (err) {
      const mapped = mapSouCannabisError(err?.status || 502, err?.body);
      return res.status(mapped.status).json({ success: false, ...mapped });
    }
  });
  app.delete("/api/soucannabis/associates/:id", async (req, res) => {
    try {
      const id = String(req.params.id || "").trim();
      if (!/^\d+$/.test(id)) {
        return res.status(400).json({ success: false, code: "validation_error", message: "ID do associado deve ser num\xE9rico." });
      }
      const cfg = getSouCannabisConfig();
      if (!cfg.configured) {
        return res.status(503).json({ success: false, code: "not_configured", message: "Credenciais da Sou Cannabis n\xE3o configuradas no servidor." });
      }
      const upstream = await callSouCannabisUpstream(`/api/external/associates/${id}`, (token) => ({
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      }));
      if (!upstream.ok) {
        const mapped = mapSouCannabisError(upstream.status, upstream.data);
        return res.status(mapped.status).json({ success: false, ...mapped });
      }
      return res.json({
        success: true,
        id: upstream.data?.id ?? Number(id),
        patient_id: upstream.data?.patient_id ?? null,
        term_removed: Boolean(upstream.data?.term_removed)
      });
    } catch (err) {
      const mapped = mapSouCannabisError(err?.status || 502, err?.body);
      return res.status(mapped.status).json({ success: false, ...mapped });
    }
  });
  const isDevTsx = process.env.NODE_ENV !== "production" && process.argv.some((arg) => arg.endsWith("server.ts"));
  if (isDevTsx) {
    import("vite").then(async ({ createServer: createViteServer }) => {
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa"
      });
      app.use(vite.middlewares);
      const numericPort = Number(PORT);
      app.listen(numericPort || 3e3, "0.0.0.0", () => {
        console.log(`Dev server running on http://localhost:${numericPort || 3e3}`);
      });
    });
  } else {
    const baseDir = typeof __dirname !== "undefined" ? __dirname : process.cwd();
    const candidateDistDirs = [
      import_node_path.default.join(process.cwd(), "dist"),
      import_node_path.default.join(baseDir, "dist"),
      import_node_path.default.join(process.cwd(), "prod_bundle"),
      import_node_path.default.join(baseDir, "prod_bundle"),
      import_node_path.default.join(baseDir, "..", "prod_bundle"),
      baseDir,
      process.cwd()
    ];
    const isCompiledHtmlDir = (dir) => {
      const idxPath = import_node_path.default.join(dir, "index.html");
      if (!import_node_fs.default.existsSync(idxPath)) return false;
      try {
        const html = import_node_fs.default.readFileSync(idxPath, "utf-8");
        return !html.includes("/src/main.tsx");
      } catch {
        return false;
      }
    };
    const uniqueStaticDirs = Array.from(/* @__PURE__ */ new Set([
      import_node_path.default.join(process.cwd(), "dist"),
      import_node_path.default.join(baseDir, "dist"),
      import_node_path.default.join(process.cwd(), "prod_bundle"),
      import_node_path.default.join(baseDir, "prod_bundle")
    ]));
    uniqueStaticDirs.forEach((dir) => {
      app.use(import_express.default.static(dir, { index: false }));
    });
    const candidatePublicDirs = [
      import_node_path.default.join(process.cwd(), "public"),
      import_node_path.default.join(baseDir, "public"),
      import_node_path.default.join(baseDir, "..", "public")
    ];
    const publicPath = candidatePublicDirs.find((dir) => import_node_fs.default.existsSync(dir));
    if (publicPath) {
      app.use(import_express.default.static(publicPath, { index: false }));
    }
    app.get("*", (req, res) => {
      const activeDistDir = candidateDistDirs.find(isCompiledHtmlDir);
      if (activeDistDir) {
        return res.sendFile(import_node_path.default.join(activeDistDir, "index.html"));
      }
      res.status(200).send("<!DOCTYPE html><html><head><meta charset='utf-8'><title>Mecura</title></head><body style='background:#070A0E;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0'>Mecura Med API Online</body></html>");
    });
    const listenPort = /^\d+$/.test(String(PORT)) ? Number(PORT) : PORT;
    app.listen(listenPort, () => {
      console.log(`Production server running on port/socket ${listenPort}`);
    });
  }
}
startServer();
var server_default = app;
