import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Info,
  RotateCcw,
  User,
  Stethoscope,
  Brain,
  FlaskConical,
  Sprout,
  ClipboardCheck,
  ArrowRight
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { useStore } from '../store/useStore';
import {
  INDIVIDUAL_SERVICES,
  MEDICAL_CONSULTATION_IDS,
  ServiceId,
  calculateServicesTotal,
  getEffectiveServicePrice,
  toggleServiceSelection,
  formatBRL
} from '../data/servicesCatalog';

interface ClinicalTopicInfo {
  educationalNote: string;
  evaluationFocus: string[];
}

const CLINICAL_TOPICS: Record<string, ClinicalTopicInfo> = {
  'Melhora do Sono': {
    educationalNote:
      'Dificuldades para iniciar ou manter o sono costumam envolver desregulação do ciclo circadiano e hiperativação noturna do sistema nervoso.',
    evaluationFocus: [
      'Padrão de latência e despertares noturnos',
      'Higiene do sono e medicações em uso atual',
      'Impacto na disposição e foco durante o dia'
    ]
  },
  'Controle da Ansiedade': {
    educationalNote:
      'Episódios recorrentes de ansiedade estão associados à hiperatividade da resposta ao estresse e desequilíbrio na regulação neuroquímica.',
    evaluationFocus: [
      'Frequência, gatilhos e intensidade das crises',
      'Histórico de terapias e respostas anteriores',
      'Avaliação integrada de saúde física e emocional'
    ]
  },
  'Ansiedade, Estresse e Transtornos Mentais': {
    educationalNote:
      'Sobrecarga emocional contínua e ansiedade afetam diretamente o eixo neuroendócrino, exigindo uma análise cuidadosa e individualizada.',
    evaluationFocus: [
      'Mapeamento dos sintomas emocionais e físicos',
      'Revisão de tratamentos prévios e acompanhamento psicológico',
      'Definição segura de conduta personalizada'
    ]
  },
  'Dor Crônica': {
    educationalNote:
      'Quadros de dor persistente podem envolver sensibilização central e processos inflamatórios contínuos que impactam a rotina diária.',
    evaluationFocus: [
      'Localização, duração e escala de intensidade da dor',
      'Exames prévios e analgésicos já utilizados',
      'Metas funcionais de mobilidade e conforto'
    ]
  },
  'Equilíbrio emocional': {
    educationalNote:
      'Oscilações persistentes de humor e reatividade emocional se beneficiam de avaliação clínica integrada entre saúde física e suporte psicológico.',
    evaluationFocus: [
      'Variações de humor ao longo da semana',
      'Qualidade do descanso e carga de estresse',
      'Possibilidade de acompanhamento médico e psicológico'
    ]
  },
  'Menos Estresse': {
    educationalNote:
      'O estresse sustentado eleva a carga alostática do organismo, podendo gerar fadiga mental, tensão muscular e queda na qualidade do sono.',
    evaluationFocus: [
      'Rotina diária, sobrecarga laboral e recuperação',
      'Sintomas físicos associados à tensão crônica',
      'Estratégias integrativas de regulação'
    ]
  },
  'Aumento do Foco': {
    educationalNote:
      'Dificuldades de atenção sustentada e fadiga cognitiva exigem investigação de sono, estresse, rotina e possíveis fatores neurofuncionais.',
    evaluationFocus: [
      'Padrões de distração, memória e rendimento',
      'Qualidade do sono e níveis de ansiedade associados',
      'Histórico clínico e indicação de avaliação específica'
    ]
  },
  'Enxaqueca': {
    educationalNote:
      'Crises recorrentes de enxaqueca envolvem mecanismos neurovasculares sensíveis a gatilhos hormonais, sono e estresse.',
    evaluationFocus: [
      'Frequência mensal e características das crises',
      'Gatilhos percebidos e resposta a preventivos',
      'Revisão de segurança para novas condutas'
    ]
  },
  'Fibromialgia': {
    educationalNote:
      'A fibromialgia combina dor difusa, fadiga e sono não reparador, demandando acolhimento multidisciplinar cuidadoso.',
    evaluationFocus: [
      'Pontos dolorosos, fadiga matinal e sono',
      'Histórico de terapias medicamentosas e não medicamentosas',
      'Plano de acompanhamento contínuo'
    ]
  },
  'Depressão': {
    educationalNote:
      'Quadros depressivos requerem avaliação clínica atenta, acolhedora e integrada, respeitando o histórico terapêutico de cada paciente.',
    evaluationFocus: [
      'Duração dos sintomas, energia e sono',
      'Medicações atuais e interações potenciais',
      'Integração com psicoterapia e acompanhamento regular'
    ]
  },
  'TDAH': {
    educationalNote:
      'Sintomas de desatenção, impulsividade e inquietação são avaliados considerando histórico de desenvolvimento, rotina e comorbidades.',
    evaluationFocus: [
      'Impacto em estudos, trabalho e organização diária',
      'Tratamentos já realizados e resposta clínica',
      'Avaliação médica e suporte psicológico complementar'
    ]
  },
  'Burnout': {
    educationalNote:
      'O esgotamento profissional compromete a recuperação neuroendócrina, o sono e a clareza cognitiva.',
    evaluationFocus: [
      'Grau de exaustão física e emocional',
      'Qualidade do sono e sintomas ansiosos associados',
      'Apoio médico e acompanhamento psicológico'
    ]
  },
  'Autismo (TEA)': {
    educationalNote:
      'O acompanhamento no espectro autista considera individualidade sensorial, sono, regulação emocional e suporte à família.',
    evaluationFocus: [
      'Histórico diagnóstico e terapias multidisciplinares',
      'Sono, irritabilidade e rotina sensorial',
      'Acompanhamento cuidadoso de evolução'
    ]
  },
  'Síndrome de Epilepsia': {
    educationalNote:
      'Quadros convulsivos exigem revisão criteriosa de exames neurológicos, medicações anticonvulsivantes e interações farmacológicas.',
    evaluationFocus: [
      'Tipo e frequência das crises registradas',
      'Interações com anticonvulsivantes em uso',
      'Monitoramento médico e farmacêutico rigoroso'
    ]
  }
};

const DEFAULT_TOPIC_INFO: ClinicalTopicInfo = {
  educationalNote:
    'Os sintomas e objetivos relatados foram organizados em um resumo preliminar para orientar sua teleconsulta de forma objetiva e segura.',
  evaluationFocus: [
    'Revisão completa do seu histórico clínico e queixas',
    'Análise de segurança e interações com medicações atuais',
    'Definição individualizada de conduta pelo profissional'
  ]
};

interface TeamMember {
  id: string;
  name: string;
  shortName: string;
  role: string;
  shortRole: string;
  council: string;
  summary: string;
  avatarUrl: string;
  avatarImgClass: string;
  avatarBgClass: string;
  recommendedServiceId: ServiceId;
  recommendedLabel: string;
  accentText: string;
  accentBorder: string;
  icon: React.ReactNode;
}

const MULTIDISCIPLINARY_TEAM: TeamMember[] = [
  {
    id: 'doctor',
    name: 'Dr. Guilherme Taveira Dias',
    shortName: 'Dr. Guilherme',
    role: 'Médico — Clínico Geral',
    shortRole: 'Médico',
    council: 'CRM/MT 17259',
    summary:
      'Avaliação clínica individual, anamnese detalhada e emissão de prescrições digitais ou relatórios clínicos exclusivamente quando indicados.',
    avatarUrl: '/doctor-avatar.png',
    avatarImgClass: 'object-cover object-top scale-105',
    avatarBgClass: 'bg-[#050806]',
    recommendedServiceId: 'consulta_essencial',
    recommendedLabel: 'Consulta Médica Inicial · R$ 49,90',
    accentText: 'text-mecura-neon',
    accentBorder: 'border-mecura-neon/50',
    icon: <Stethoscope className="w-3.5 h-3.5" />
  },
  {
    id: 'psychologist',
    name: 'Marco Antônio Boastik',
    shortName: 'Marco Antônio',
    role: 'Psicólogo Clínico',
    shortRole: 'Psicólogo',
    council: 'CRP 08/49215',
    summary:
      'Acolhimento emocional, avaliação psicológica sigilosa e documentos de acompanhamento elaborados conforme a Resolução CFP nº 06/2019.',
    avatarUrl: '/pscologo.jpeg',
    avatarImgClass: 'object-cover object-top scale-105',
    avatarBgClass: 'bg-[#0A0812]',
    recommendedServiceId: 'psicologo_acompanhamento',
    recommendedLabel: 'Psicólogo + Laudo · R$ 150,00',
    accentText: 'text-purple-300',
    accentBorder: 'border-purple-400/50',
    icon: <Brain className="w-3.5 h-3.5" />
  },
  {
    id: 'pharmacist',
    name: 'André Vilela',
    shortName: 'André Vilela',
    role: 'Farmacêutico Clínico',
    shortRole: 'Farmacêutico',
    council: 'CRF-SP 126082',
    summary:
      'Acompanhamento farmacoterapêutico exclusivo, revisão de interações medicamentosas e elaboração de laudos técnicos quantitativos ou complementares.',
    avatarUrl: '/assets/aistudio/farmacann_andre_DJDFzOwObgC_0f5018fa.jpg',
    avatarImgClass: 'object-cover object-[18%_16%] scale-125',
    avatarBgClass: 'bg-[#0A131A]',
    recommendedServiceId: 'farmaceutico_acompanhamento',
    recommendedLabel: 'Acompanhamento Farmacêutico · R$ 165,00',
    accentText: 'text-cyan-300',
    accentBorder: 'border-cyan-400/50',
    icon: <FlaskConical className="w-3.5 h-3.5" />
  },
  {
    id: 'agronomist',
    name: 'Wilian Dalenogare Pereira',
    shortName: 'Wilian Pereira',
    role: 'Engenheiro Agrônomo',
    shortRole: 'Agrônomo',
    council: 'CREA-BA 052193520-2',
    summary:
      'Dimensionamento técnico-agronômico vinculado à prescrição médica prévia, com recolhimento de ART (Lei nº 6.496/1977).',
    avatarUrl: '/assets/aistudio/Homem_de_camisa_branca_e__culos_escuros_fbd9aad1.png',
    avatarImgClass: 'object-cover object-top scale-105',
    avatarBgClass: 'bg-gradient-to-b from-slate-200 to-slate-300',
    recommendedServiceId: 'laudo_agronomico',
    recommendedLabel: 'Laudo Agronômico · R$ 170,00',
    accentText: 'text-emerald-300',
    accentBorder: 'border-emerald-400/50',
    icon: <Sprout className="w-3.5 h-3.5" />
  }
];

export function DiagnosisScreen() {
  const navigate = useNavigate();
  const { userName, answers, setSelectedOffer, pagamento_consulta, consultationActive } = useStore();

  const objectives: string[] = useMemo(() => {
    const raw = (answers && Array.isArray(answers.objectives) ? answers.objectives : []).filter(Boolean);
    return raw.length > 0 ? raw : ['Bem-estar Geral'];
  }, [answers]);

  const [activeObjectiveIndex, setActiveObjectiveIndex] = useState(0);
  const [activeTeamId, setActiveTeamId] = useState<string>('doctor');
  const [quickSelectedIds, setQuickSelectedIds] = useState<ServiceId[]>(['consulta_essencial']);
  const [expandedQuickServiceIds, setExpandedQuickServiceIds] = useState<Record<string, boolean>>({});

  const safeObjectiveIdx = Math.min(activeObjectiveIndex, objectives.length - 1);
  const activeObjective = objectives[safeObjectiveIdx] || 'Bem-estar Geral';
  const activeTopicInfo = CLINICAL_TOPICS[activeObjective] || DEFAULT_TOPIC_INFO;
  const activeMember = MULTIDISCIPLINARY_TEAM.find((m) => m.id === activeTeamId) || MULTIDISCIPLINARY_TEAM[0];

  const toggleQuickService = (id: ServiceId) => {
    setQuickSelectedIds((prev) => toggleServiceSelection(prev, id, { keepAtLeastOne: true }));
  };

  const toggleQuickExpanded = (id: ServiceId, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedQuickServiceIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const quickTotal = calculateServicesTotal(quickSelectedIds);

  const proceedToCheckout = (overrideIds?: ServiceId[]) => {
    if (pagamento_consulta && consultationActive) {
      navigate('/chat');
      return;
    }
    const finalIds = overrideIds && overrideIds.length > 0 ? overrideIds : quickSelectedIds;
    try {
      localStorage.setItem('mecura_selected_services', JSON.stringify(finalIds));
    } catch {
      // ignore storage errors
    }
    setSelectedOffer(finalIds.includes('psicologo_acompanhamento') && finalIds.length === 1 ? 'psychologist' : 'basic');
    navigate('/checkout');
  };

  // SVG Ring geometry (real triage completion: 100% of preliminary questions answered)
  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const firstName = userName ? userName.trim().split(' ')[0] : '';

  return (
    <div className="flex flex-col min-h-full w-full bg-[#060609] text-mecura-pearl font-sans relative overflow-y-auto overflow-x-hidden pb-32">
      {/* Compact Top App Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between px-4 h-14 bg-[#060609]/95 backdrop-blur-md border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="min-h-[40px] min-w-[40px] -ml-2 flex items-center justify-center text-white/80 hover:text-white transition-colors cursor-pointer"
          aria-label="Voltar"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <span className="text-sm font-bold tracking-[0.2em] text-mecura-neon uppercase whitespace-nowrap">
          Mecura
        </span>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="min-h-[40px] px-2.5 text-xs font-semibold text-white/85 hover:text-mecura-neon transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <User className="w-3.5 h-3.5 text-mecura-neon" />
            <span>Painel</span>
          </button>
          <button
            type="button"
            onClick={() =>
              window.open(
                'https://wa.me/5566996280883?text=' +
                  encodeURIComponent('Olá! Gostaria de tirar uma dúvida sobre a minha triagem e os serviços da Mecura.'),
                '_blank',
                'noopener,noreferrer'
              )
            }
            className="min-h-[40px] min-w-[36px] -mr-2 flex items-center justify-center text-white/60 hover:text-mecura-neon transition-colors cursor-pointer"
            aria-label="Suporte"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="w-full px-4 pt-5 space-y-4">
        {/* Stepper: Where the user is right now */}
        <div className="flex items-center justify-center gap-2 text-[11px] pb-1">
          <div className="flex items-center gap-1.5 text-mecura-neon font-semibold whitespace-nowrap">
            <span className="w-5 h-5 rounded-full bg-mecura-neon text-black flex items-center justify-center shrink-0">
              <Check className="w-3 h-3 stroke-[3]" />
            </span>
            <span>1. Triagem</span>
          </div>
          <div className="w-5 h-px bg-mecura-neon/40 shrink-0" />
          <div className="flex items-center gap-1.5 text-white font-semibold whitespace-nowrap">
            <span className="w-5 h-5 rounded-full border border-mecura-neon text-mecura-neon flex items-center justify-center text-[10px] font-bold shrink-0">
              2
            </span>
            <span>2. Serviços</span>
          </div>
          <div className="w-5 h-px bg-white/15 shrink-0" />
          <div className="flex items-center gap-1.5 text-white/45 font-medium whitespace-nowrap">
            <span className="w-5 h-5 rounded-full border border-white/20 flex items-center justify-center text-[10px] shrink-0">
              3
            </span>
            <span>3. Consulta</span>
          </div>
        </div>

        {/* 1. Hero Card: Animated Real Completion Ring + Personalized Greeting */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="w-full bg-[#101017] border border-white/10 rounded-[24px] p-4 space-y-4"
        >
          <div className="flex items-center gap-3.5">
            {/* Animated SVG Completion Ring */}
            <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
              <svg className="w-20 h-20 -rotate-90" viewBox="0 0 92 92" aria-hidden="true">
                <circle
                  cx="46"
                  cy="46"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="6"
                />
                <motion.circle
                  cx="46"
                  cy="46"
                  r={ringRadius}
                  fill="none"
                  stroke="#A6FF00"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  initial={{ strokeDashoffset: ringCircumference }}
                  animate={{ strokeDashoffset: 0 }}
                  transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <ClipboardCheck className="w-4 h-4 text-mecura-neon mb-0.5" />
                <span className="text-xs font-black text-white tabular-nums leading-none">100%</span>
                <span className="text-[9px] text-white/60 mt-0.5">Triagem</span>
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-mecura-neon font-bold uppercase tracking-wider mb-1">
                Prontuário preliminar pronto
              </p>
              <h1 className="text-lg font-serif font-bold text-white leading-snug break-words">
                {firstName ? `${firstName}, sua ficha está organizada` : 'Sua ficha clínica está organizada'}
              </h1>
            </div>
          </div>

          <div className="pt-3.5 border-t border-white/10 grid grid-cols-2 gap-3 text-left">
            <div className="bg-black/30 rounded-xl p-2.5 border border-white/5">
              <p className="text-[10px] text-white/55">Objetivos relatados</p>
              <p className="text-sm font-bold text-white tabular-nums mt-0.5">
                {objectives.length} {objectives.length === 1 ? 'foco clínico' : 'focos clínicos'}
              </p>
            </div>
            <div className="bg-black/30 rounded-xl p-2.5 border border-white/5">
              <p className="text-[10px] text-white/55">Próximo passo</p>
              <p className="text-sm font-bold text-mecura-neon mt-0.5">
                Escolher serviços
              </p>
            </div>
          </div>

          <p className="text-[10px] text-white/50 leading-relaxed">
            Triagem sigilosa sob LGPD · Diagnóstico e prescrição são atos privativos do médico na teleconsulta (Lei nº 12.842/2013).
          </p>
        </motion.section>

        {/* 2. Interactive Objective Explorer */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.06 }}
          className="w-full bg-[#101017] border border-white/10 rounded-[24px] p-4 space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white leading-snug">
              O que será avaliado na consulta
            </h2>
            <span className="text-[11px] font-semibold text-white/55 tabular-nums whitespace-nowrap shrink-0">
              {safeObjectiveIdx + 1} de {objectives.length}
            </span>
          </div>

          {/* Interactive Objective Tabs */}
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Objetivos selecionados">
            {objectives.map((obj, idx) => {
              const isActive = idx === safeObjectiveIdx;
              return (
                <button
                  key={`${obj}-${idx}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveObjectiveIndex(idx)}
                  className={`px-3 py-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer border text-left leading-tight ${
                    isActive
                      ? 'bg-mecura-neon text-black border-mecura-neon'
                      : 'bg-white/[0.04] text-white/80 border-white/10 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {obj}
                </button>
              );
            })}
          </div>

          {/* Dynamic Content for Selected Objective */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeObjective}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="space-y-3"
            >
              <p className="text-xs text-white/85 leading-relaxed">
                {activeTopicInfo.educationalNote}
              </p>

              <div className="pt-3 border-t border-white/10">
                <p className="text-[11px] font-semibold text-white/60 mb-2">
                  Pontos que o profissional analisará com você:
                </p>
                <ul className="space-y-2">
                  {activeTopicInfo.evaluationFocus.map((point, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-white/90">
                      <Check className="w-3.5 h-3.5 text-mecura-neon shrink-0 mt-0.5" />
                      <span className="leading-snug">{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>
          </AnimatePresence>

          {((answers?.preferredBrands && answers.preferredBrands.length > 0) ||
            answers?.preferredNationalAssociation ||
            answers?.preferredImportedBrand) && (
            <div className="pt-3 border-t border-white/10 text-[11px] text-white/75 flex flex-wrap items-center gap-x-1.5 gap-y-1">
              <span className="text-white/50">Preferência registrada:</span>
              <span className="font-semibold text-white">
                {answers?.preferredBrands?.length
                  ? answers.preferredBrands.join(' · ')
                  : answers?.preferredNationalAssociation || answers?.preferredImportedBrand}
              </span>
            </div>
          )}
        </motion.section>

        {/* 3. Interactive Multidisciplinary Team Showcase (All 4 Professionals) */}
        <section className="w-full bg-[#101017] border border-white/10 rounded-[24px] p-4 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">
                Equipe Multidisciplinar
              </h2>
              <p className="text-[11px] text-white/60 mt-0.5">
                Toque no profissional para ver registro e atuação.
              </p>
            </div>
            <span className="text-[10px] font-mono text-white/50 whitespace-nowrap pt-0.5">
              CFM · CFP · CRF · CREA
            </span>
          </div>

          {/* 2x2 Interactive Selector Cards */}
          <div className="grid grid-cols-2 gap-2">
            {MULTIDISCIPLINARY_TEAM.map((member) => {
              const isSelected = member.id === activeTeamId;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setActiveTeamId(member.id)}
                  className={`p-2.5 rounded-2xl border text-left flex items-center gap-2.5 transition-all cursor-pointer min-w-0 ${
                    isSelected
                      ? `bg-white/[0.08] ${member.accentBorder}`
                      : 'bg-white/[0.02] border-white/10 hover:border-white/20'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl overflow-hidden border border-white/15 shrink-0 ${member.avatarBgClass}`}
                  >
                    <img
                      src={member.avatarUrl}
                      alt={member.name}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full ${member.avatarImgClass}`}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold text-white truncate">{member.shortName}</p>
                    <p className={`text-[10px] font-semibold truncate ${member.accentText}`}>{member.shortRole}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Expanded Detail of Selected Professional */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeMember.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="pt-3.5 border-t border-white/10 space-y-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  <span className="font-bold text-white text-xs">{activeMember.name}</span>
                  <span className={`text-[11px] font-semibold ${activeMember.accentText}`}>• {activeMember.role}</span>
                </div>
                <p className="text-[10px] font-mono text-white/60">{activeMember.council}</p>
                <p className="text-xs text-white/75 leading-relaxed pt-0.5">
                  {activeMember.summary}
                </p>
              </div>

              <button
                type="button"
                onClick={() => proceedToCheckout([activeMember.recommendedServiceId])}
                className="w-full min-h-[42px] px-3.5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-bold text-white flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <span className="truncate">{activeMember.recommendedLabel}</span>
                <ArrowRight className="w-4 h-4 text-mecura-neon shrink-0" />
              </button>
            </motion.div>
          </AnimatePresence>
        </section>

        {/* 4. Interactive Quick Service Picker (Single-Column Mobile List) */}
        <section className="w-full bg-[#101017] border border-white/10 rounded-[24px] p-4 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">
                Monte seu atendimento individual
              </h2>
              <p className="text-[11px] text-white/60 mt-0.5 leading-snug">
                Sem pacotes obrigatórios. Toque na setinha de cada serviço para ver critérios e detalhes completos.
              </p>
            </div>
            <span className="text-[11px] font-extrabold text-mecura-neon tabular-nums whitespace-nowrap shrink-0">
              {formatBRL(quickTotal)}
            </span>
          </div>

          {[
            {
              groupTitle: 'Consulta Médica — escolha 1 modalidade',
              groupHint: 'Selecione R$ 49,90 OU R$ 100,00 (não precisa marcar as duas)',
              isExclusiveGroup: true,
              items: INDIVIDUAL_SERVICES.filter((s) => MEDICAL_CONSULTATION_IDS.includes(s.id))
            },
            {
              groupTitle: 'Outros Serviços & Profissionais (opcionais)',
              groupHint: 'Adicione livremente junto à consulta ou contrate de forma independente',
              isExclusiveGroup: false,
              items: INDIVIDUAL_SERVICES.filter((s) => !MEDICAL_CONSULTATION_IDS.includes(s.id))
            }
          ].map((group) => (
            <div key={group.groupTitle} className="space-y-2">
              <div className="px-0.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-mecura-neon/90">
                  {group.groupTitle}
                </p>
                <p className="text-[10px] text-white/50 leading-snug mt-0.5">
                  {group.groupHint}
                </p>
              </div>

              <div className="space-y-2">
                {group.items.map((srv) => {
                  const isChecked = quickSelectedIds.includes(srv.id);
                  const isExpanded = Boolean(expandedQuickServiceIds[srv.id]);
                  const effectivePrice = getEffectiveServicePrice(srv.id, quickSelectedIds);
                  const hasPsicoDiscount = srv.id === 'consulta_psicomotor' && effectivePrice < srv.price;

                  return (
                    <div
                      key={srv.id}
                      className={`w-full rounded-2xl border transition-all overflow-hidden ${
                        isChecked
                          ? 'bg-mecura-neon/10 border-mecura-neon/50'
                          : 'bg-white/[0.02] border-white/10 hover:border-white/20'
                      }`}
                    >
                      {/* Main selectable card header */}
                      <div
                        role={group.isExclusiveGroup ? 'radio' : 'checkbox'}
                        aria-checked={isChecked}
                        tabIndex={0}
                        onClick={() => toggleQuickService(srv.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            toggleQuickService(srv.id);
                          }
                        }}
                        className="w-full p-3 text-left flex items-start justify-between gap-2.5 cursor-pointer select-none"
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <span
                            className={`mt-0.5 w-5 h-5 border flex items-center justify-center shrink-0 transition-colors ${
                              group.isExclusiveGroup ? 'rounded-full' : 'rounded-md'
                            } ${
                              isChecked
                                ? 'bg-mecura-neon border-mecura-neon text-black'
                                : 'border-white/25 bg-black/40'
                            }`}
                          >
                            {isChecked &&
                              (group.isExclusiveGroup ? (
                                <span className="w-2 h-2 rounded-full bg-black" />
                              ) : (
                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                              ))}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-white leading-snug">
                              {srv.name}
                            </p>
                            <p className="text-[10.5px] text-white/75 leading-snug mt-0.5">
                              {srv.subtitle}
                            </p>
                            <p className="text-[10px] text-white/45 truncate mt-1">
                              {srv.professionalName} · {srv.councilRegistration}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col items-end shrink-0">
                          {hasPsicoDiscount && (
                            <span className="text-[9.5px] text-white/40 line-through tabular-nums">
                              {formatBRL(srv.price)}
                            </span>
                          )}
                          <span
                            className={`text-xs font-black tabular-nums whitespace-nowrap ${
                              isChecked ? 'text-mecura-neon' : 'text-white'
                            }`}
                          >
                            {formatBRL(effectivePrice)}
                          </span>
                          {hasPsicoDiscount && (
                            <span className="text-[9px] font-bold text-mecura-neon/90 mt-0.5">
                              com Consulta R$ 100
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Expandable Details Bar ("setinha") */}
                      <div className="px-3 pb-2.5">
                        <button
                          type="button"
                          onClick={(e) => toggleQuickExpanded(srv.id, e)}
                          aria-expanded={isExpanded}
                          className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-black/35 hover:bg-black/55 border border-white/10 text-left transition-colors cursor-pointer"
                        >
                          <span className={`text-[10.5px] font-semibold flex items-center gap-1.5 ${isExpanded ? 'text-mecura-neon' : 'text-white/75'}`}>
                            <Info className="w-3 h-3 text-mecura-neon shrink-0" />
                            <span>{isExpanded ? 'Ocultar critérios e detalhes' : 'Ver critérios e detalhes completos'}</span>
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-mecura-neon shrink-0 transition-transform duration-200 ${
                              isExpanded ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        <AnimatePresence initial={false}>
                          {isExpanded && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={{ duration: 0.2 }}
                              className="overflow-hidden"
                            >
                              <div className="mt-2 p-3 rounded-xl bg-black/55 border border-white/10 space-y-2.5 text-left">
                                <p className="text-[11px] text-white/80 leading-relaxed">
                                  {srv.description}
                                </p>

                                {srv.returnPolicy && (
                                  <div className="p-2 rounded-lg bg-mecura-neon/10 border border-mecura-neon/25 flex items-start gap-2">
                                    <RotateCcw className="w-3.5 h-3.5 text-mecura-neon shrink-0 mt-0.5" />
                                    <p className="text-[10.5px] text-white/90 leading-snug">
                                      <strong className="text-mecura-neon">Critério: </strong>
                                      {srv.returnPolicy}
                                    </p>
                                  </div>
                                )}

                                <div className="space-y-1">
                                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-mecura-neon">
                                    O que está incluso
                                  </p>
                                  {srv.highlights.map((hl, idx) => (
                                    <div key={idx} className="flex items-start gap-1.5 text-[11px] text-white/80 leading-snug">
                                      <CheckCircle2 className="w-3 h-3 text-mecura-neon shrink-0 mt-0.5" />
                                      <span>{hl}</span>
                                    </div>
                                  ))}
                                </div>

                                {srv.complementarySections?.map((sec, sIdx) => (
                                  <div key={sIdx} className="space-y-1 pt-1.5 border-t border-white/10">
                                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-white/90">
                                      {sec.title}
                                    </p>
                                    {sec.items.map((itemText, iIdx) => (
                                      <p key={iIdx} className="text-[10.5px] text-white/65 leading-snug">
                                        • {itemText}
                                      </p>
                                    ))}
                                  </div>
                                ))}

                                <p className="text-[9.5px] text-white/45 leading-snug pt-1.5 border-t border-white/10">
                                  {srv.complianceNote}
                                </p>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </section>
      </main>

      {/* Compact Sticky Bottom CTA inside Mobile Frame */}
      <div className="fixed bottom-0 left-0 right-0 z-30 px-4 py-3 bg-[#060609]/95 backdrop-blur-md border-t border-white/10">
        <Button
          onClick={() => proceedToCheckout()}
          className="w-full h-12 px-4 text-sm font-extrabold bg-mecura-neon text-black rounded-2xl shadow-[0_0_25px_rgba(166,255,0,0.25)] hover:shadow-[0_0_35px_rgba(166,255,0,0.4)] transition-all flex items-center justify-center gap-2"
        >
          <span className="truncate">
            Continuar ({quickSelectedIds.length} {quickSelectedIds.length === 1 ? 'serviço' : 'serviços'} · {formatBRL(quickTotal)})
          </span>
          <ChevronRight className="w-4 h-4 shrink-0" />
        </Button>
      </div>
    </div>
  );
}
