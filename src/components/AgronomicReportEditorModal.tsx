import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Download, Eye, Edit3, User, Sprout, Send, Copy, Check, Save, RefreshCw, AlertTriangle, BookOpen } from 'lucide-react';
import { syncAgronomicTextWithParameters, syncPrescribedProductsWithDailyDose } from '../utils/clinicalReportGenerator';
import {
  calculateAgronomicMetrics,
  buildUniquePatientAgronomicNarrative,
  MIN_YIELD_PER_PLANT_G,
  MAX_YIELD_PER_PLANT_G
} from '../utils/agronomicCalculator';

interface AgronomicReportEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  patientName: string;
  setPatientName: (val: string) => void;
  cpf: string;
  setCpf: (val: string) => void;
  emissionDate: string;
  setEmissionDate: (val: string) => void;
  agronomistName: string;
  setAgronomistName: (val: string) => void;
  agronomistCrea: string;
  setAgronomistCrea: (val: string) => void;
  diagnosis: string;
  setDiagnosis: (val: string) => void;
  dailyDoseMg: number;
  setDailyDoseMg: (val: number) => void;
  targetPlants: number;
  setTargetPlants: (val: number) => void;
  agronomicText: string;
  setAgronomicText: (val: string) => void;
  prescribedProducts?: string;
  onResetFromTriage?: () => any;
  onDownloadPDF: (overrideData?: {
    patientName: string;
    cpf: string;
    emissionDate: string;
    agronomistName: string;
    agronomistCrea: string;
    diagnosis: string;
    dailyDoseMg: number;
    targetPlants: number;
    agronomicText: string;
    prescribedProducts?: string;
  }) => void;
  onSendToChat?: (overrideData?: {
    patientName: string;
    cpf: string;
    emissionDate: string;
    agronomistName: string;
    agronomistCrea: string;
    diagnosis: string;
    dailyDoseMg: number;
    targetPlants: number;
    agronomicText: string;
    prescribedProducts?: string;
  }) => void;
  onSave?: (savedData: any) => void;
  isSendingToChat?: boolean;
}

export function AgronomicReportEditorModal({
  isOpen,
  onClose,
  patientName: propPatientName,
  setPatientName: propSetPatientName,
  cpf: propCpf,
  setCpf: propSetCpf,
  emissionDate: propEmissionDate,
  setEmissionDate: propSetEmissionDate,
  agronomistName: propAgronomistName,
  setAgronomistName: propSetAgronomistName,
  agronomistCrea: propAgronomistCrea,
  setAgronomistCrea: propSetAgronomistCrea,
  diagnosis: propDiagnosis,
  setDiagnosis: propSetDiagnosis,
  dailyDoseMg: propDailyDoseMg,
  setDailyDoseMg: propSetDailyDoseMg,
  targetPlants: propTargetPlants,
  setTargetPlants: propSetTargetPlants,
  agronomicText: propAgronomicText,
  setAgronomicText: propSetAgronomicText,
  prescribedProducts = '',
  onResetFromTriage,
  onDownloadPDF,
  onSendToChat,
  onSave,
  isSendingToChat = false
}: AgronomicReportEditorModalProps) {
  const [activeTab, setActiveTab] = useState<'edit' | 'preview'>('edit');
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isSavedFeedback, setIsSavedFeedback] = useState(false);
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);

  // Local state for smooth lag-free editing without parent re-render overwrites
  const [patientName, setPatientName] = useState(propPatientName);
  const [cpf, setCpf] = useState(propCpf);
  const [emissionDate, setEmissionDate] = useState(propEmissionDate);
  const [agronomistName, setAgronomistName] = useState(propAgronomistName);
  const [agronomistCrea, setAgronomistCrea] = useState(
    /172\.?458|CREA-PR/i.test(propAgronomistCrea || '') ? 'CREA-BA Nº 052193520-2' : (propAgronomistCrea || 'CREA-BA Nº 052193520-2')
  );
  const [diagnosis, setDiagnosis] = useState(propDiagnosis);
  const [dailyDoseMg, setDailyDoseMg] = useState(propDailyDoseMg);
  const [targetPlants, setTargetPlants] = useState(propTargetPlants);
  const [agronomicText, setAgronomicText] = useState(propAgronomicText);
  const [localPrescribedProducts, setLocalPrescribedProducts] = useState(prescribedProducts);

  const [alignmentNotice, setAlignmentNotice] = useState<string | null>(null);

  const wasOpenRef = useRef(false);
  const lastPatientRef = useRef(propPatientName);

  // Only initialize from props when modal transitions from closed -> open, or when switching patients
  useEffect(() => {
    if (isOpen && (!wasOpenRef.current || lastPatientRef.current !== propPatientName)) {
      wasOpenRef.current = true;
      lastPatientRef.current = propPatientName;
      setPatientName(propPatientName);
      setCpf(propCpf);
      setEmissionDate(propEmissionDate);
      setAgronomistName(propAgronomistName);
      setAgronomistCrea(
        /172\.?458|CREA-PR/i.test(propAgronomistCrea || '') ? 'CREA-BA Nº 052193520-2' : (propAgronomistCrea || 'CREA-BA Nº 052193520-2')
      );
      setDiagnosis(propDiagnosis);
      setAlignmentNotice(null);

      const rawInitialDose = Math.max(10, Number(propDailyDoseMg) || 1764);
      const rawInitialPlants = propTargetPlants && Number(propTargetPlants) > 0 ? Math.max(3, Number(propTargetPlants)) : undefined;
      const initialMetrics = calculateAgronomicMetrics(rawInitialDose, rawInitialPlants);

      setDailyDoseMg(initialMetrics.dailyDoseMg);
      setTargetPlants(initialMetrics.targetPlants);
      const syncedPrescribed = syncPrescribedProductsWithDailyDose(prescribedProducts, initialMetrics.dailyDoseMg);
      setLocalPrescribedProducts(syncedPrescribed);

      const syncedInitialText = syncAgronomicTextWithParameters(propAgronomicText, {
        patientName: propPatientName,
        cpf: propCpf,
        diagnosis: propDiagnosis,
        dailyDoseMg: initialMetrics.dailyDoseMg,
        targetPlants: initialMetrics.targetPlants,
        prescribedProducts: syncedPrescribed
      });
      setAgronomicText(syncedInitialText);
    } else if (!isOpen) {
      wasOpenRef.current = false;
    }
  }, [isOpen, propPatientName, propCpf, propEmissionDate, propAgronomistName, propAgronomistCrea, propDiagnosis, propDailyDoseMg, propTargetPlants, propAgronomicText, prescribedProducts]);

  // Handlers that keep dailyDoseMg, targetPlants, yieldPerPlantGrams, diagnosis, prescribedProducts, and agronomicText 100% synchronized
  const handleDailyDoseChange = (newDoseRaw: number) => {
    const newDose = Math.max(0, Number(newDoseRaw) || 0);
    setDailyDoseMg(newDose);
    setAlignmentNotice(null);
    if (newDose >= 10) {
      const m = calculateAgronomicMetrics(newDose);
      setTargetPlants(m.targetPlants);
      const updatedPresc = syncPrescribedProductsWithDailyDose(localPrescribedProducts, m.dailyDoseMg);
      setLocalPrescribedProducts(updatedPresc);
      setAgronomicText(prev =>
        syncAgronomicTextWithParameters(prev, {
          patientName,
          cpf,
          diagnosis,
          dailyDoseMg: m.dailyDoseMg,
          targetPlants: m.targetPlants,
          prescribedProducts: updatedPresc
        })
      );
    }
  };

  const handleTargetPlantsChange = (newPlantsRaw: number) => {
    const newPlants = Math.max(0, Number(newPlantsRaw) || 0);
    setTargetPlants(newPlants);
    if (newPlants >= 3) {
      const m = calculateAgronomicMetrics(dailyDoseMg, newPlants, { alignDoseIfOutOfRange: true });
      let nextPresc = localPrescribedProducts;

      if (m.exceededFloor35g) {
        setDailyDoseMg(m.dailyDoseMg);
        nextPresc = syncPrescribedProductsWithDailyDose(localPrescribedProducts, m.dailyDoseMg);
        setLocalPrescribedProducts(nextPresc);
        setAlignmentNotice(
          `Piso técnico-científico de ${MIN_YIELD_PER_PLANT_G} g/planta atingido: para sustentar ${m.targetPlants} plantas anuais sem contradição aritmética perante o juízo, o rendimento foi fixado em ${MIN_YIELD_PER_PLANT_G} g secas/planta (Vanhove et al., 2011/2012; Backer et al., 2019) e a demanda diária foi ajustada para ${m.dailyDoseMg} mg/dia.`
        );
      } else if (m.exceededCeiling150g) {
        setDailyDoseMg(m.dailyDoseMg);
        nextPresc = syncPrescribedProductsWithDailyDose(localPrescribedProducts, m.dailyDoseMg);
        setLocalPrescribedProducts(nextPresc);
        setAlignmentNotice(
          `Teto técnico de ${MAX_YIELD_PER_PLANT_G} g/planta atingido: para ${m.targetPlants} plantas anuais, o rendimento foi limitado a ${MAX_YIELD_PER_PLANT_G} g secas/planta e a demanda diária reconciliada para ${m.dailyDoseMg} mg/dia.`
        );
      } else {
        setAlignmentNotice(null);
      }

      setAgronomicText(prev =>
        syncAgronomicTextWithParameters(prev, {
          patientName,
          cpf,
          diagnosis,
          dailyDoseMg: m.dailyDoseMg,
          targetPlants: m.targetPlants,
          prescribedProducts: nextPresc
        })
      );
    }
  };

  const handleDiagnosisChange = (newDiag: string) => {
    setDiagnosis(newDiag);
    setAgronomicText(prev =>
      syncAgronomicTextWithParameters(prev, {
        patientName,
        cpf,
        diagnosis: newDiag,
        dailyDoseMg,
        targetPlants,
        prescribedProducts: localPrescribedProducts
      })
    );
  };

  const syncToParent = () => {
    propSetPatientName(patientName);
    propSetCpf(cpf);
    propSetEmissionDate(emissionDate);
    propSetAgronomistName(agronomistName);
    propSetAgronomistCrea(agronomistCrea);
    propSetDiagnosis(diagnosis);
    propSetDailyDoseMg(dailyDoseMg);
    propSetTargetPlants(targetPlants);
    propSetAgronomicText(agronomicText);
  };

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      syncToParent();
    }, 600);
    return () => clearTimeout(timer);
  }, [isOpen, patientName, cpf, emissionDate, agronomistName, agronomistCrea, diagnosis, dailyDoseMg, targetPlants, agronomicText]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        syncToParent();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const buildCurrentPayload = () => ({
    patientName,
    cpf,
    emissionDate,
    agronomistName,
    agronomistCrea,
    diagnosis,
    dailyDoseMg,
    targetPlants,
    agronomicText,
    prescribedProducts: localPrescribedProducts
  });

  const handleClose = () => {
    syncToParent();
    onClose();
  };

  const handleDownloadAction = () => {
    syncToParent();
    const payload = buildCurrentPayload();
    if (onSave) {
      onSave(payload);
    }
    handleDownload(payload);
  };

  const handleSendToChatAction = async () => {
    if (!onSendToChat) return;
    syncToParent();
    const payload = buildCurrentPayload();
    if (onSave) {
      onSave(payload);
    }
    await onSendToChat(payload);
  };

  // Unified, 100% judge-verifiable agronomic calculation + individualized per-patient narrative
  const metrics = calculateAgronomicMetrics(dailyDoseMg, targetPlants, { alignDoseIfOutOfRange: true });
  const narrative = buildUniquePatientAgronomicNarrative({
    patientName,
    cpf,
    diagnosis,
    prescribedProducts: localPrescribedProducts,
    metrics
  });

  const handleDownload = (payloadOverride?: ReturnType<typeof buildCurrentPayload>) => {
    setIsGenerating(true);
    try {
      onDownloadPDF(payloadOverride || buildCurrentPayload());
    } finally {
      setTimeout(() => setIsGenerating(false), 800);
    }
  };

  const handleCopy = () => {
    const sciBlock = narrative.scientificNote
      ? `\n${narrative.scientificNote.title}\n${narrative.scientificNote.intro}\n${narrative.scientificNote.bullets.map(b => `- ${b}`).join('\n')}\nReferências Científicas:\n${narrative.scientificNote.references.map((r, i) => `${i + 1}. ${r}`).join('\n')}\n`
      : '';

    const fullText = `Auto cultivo para finalidade medicinal
Parecer Técnico Pericial de Dimensionamento Agronômico (${narrative.protocolCode})
Indicações técnicas para cultivo pessoal com finalidade medicinal (Instrução de Habeas Corpus / Salvo-Conduto)
Paciente: ${patientName}
CPF PACIENTE: ${cpf}
Eng. Agr. ${agronomistName.replace(/^Eng\.?\s*Agr\.?\s*/i, '')} (${agronomistCrea})
Indicações técnicas para cultivo pessoal de Cannabis sativa L. para produção e extração artesanal própria de fitofármacos.

${narrative.section1Title}:
${narrative.section1Paragraphs.join('\n')}

${narrative.section2Title}:
${narrative.section2Paragraphs.join('\n')}

3. Anamnese da Triagem, Prescrição Médica e Demanda Terapêutica Individual:
${agronomicText}
${localPrescribedProducts ? `\nProtocolo de Preparações Artesanais Prescritas:\n${localPrescribedProducts}\n` : ''}
${narrative.section3Closing}

4. Dosimetria Farmacológica e Consumo Anual Estimado:
${narrative.section4Intro}
- Diário: ${metrics.dailyDoseMg} mg de fitocanabinoides em formulações artesanais.
- Mensal (30 dias): ${metrics.dailyDoseMg} mg × 30 dias = ${metrics.monthlyMg.toLocaleString('pt-BR')} mg ou ${metrics.monthlyGramsStr} g de substâncias ativas.
- Anual (365 dias): ${metrics.dailyDoseMg} mg × 365 dias = ${metrics.annualMg.toLocaleString('pt-BR')} mg ou ${metrics.annualGramsStr} g de substâncias ativas.

5. Memória de Cálculo Fitoquímico, Eficiência de Extração e Rendimento por Planta:
${narrative.section5Paragraphs.join('\n')}
${sciBlock}
6. Designer de Cultivo e Planejamento Operacional Rotativo:
${narrative.section6Paragraphs.join('\n')}

${narrative.section7Title}:
${narrative.section7Items.map(item => `• ${item.label}: ${item.text}`).join('\n')}

8. Conclusão Pericial Agronômica:
${narrative.section8Conclusion}`;
    navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveChanges = () => {
    syncToParent();
    const payload = buildCurrentPayload();
    if (onSave) {
      onSave(payload);
    }
    setIsSavedFeedback(true);
    const now = new Date();
    setLastSavedTime(now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    setTimeout(() => setIsSavedFeedback(false), 2500);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div 
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            onClose();
          }
        }}
        className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/85 backdrop-blur-md"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="bg-[#0D0D12] border border-mecura-elevated rounded-2xl md:rounded-3xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9)] overflow-hidden"
        >
          {/* Header */}
          <div className="p-4 sm:p-6 border-b border-mecura-elevated bg-[#0A0A0F]/90 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Sprout className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-white font-bold text-base sm:text-lg">Laudo Agronômico (Cálculo de Plantas / HC)</h3>
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-bold px-2 py-0.5 rounded border border-emerald-500/30 uppercase tracking-wider">
                    Pacote Premium & HC
                  </span>
                </div>
                <p className="text-xs text-mecura-silver">
                  Parecer técnico pericial de autocultivo e dimensionamento agronômico de biomassa
                </p>
              </div>
            </div>

            {/* Tab Switcher & Close */}
            <div className="flex items-center gap-3">
              <div className="bg-mecura-surface border border-mecura-elevated rounded-xl p-1 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('edit')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                    activeTab === 'edit'
                      ? 'bg-emerald-500/20 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.15)]'
                      : 'text-mecura-silver hover:text-white'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" /> Parâmetros & Cálculo
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('preview')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                    activeTab === 'preview'
                      ? 'bg-emerald-500/20 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.15)]'
                      : 'text-mecura-silver hover:text-white'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" /> Prévia Oficial A4
                </button>
              </div>

              {onResetFromTriage && (
                <button
                  type="button"
                  onClick={() => {
                    const refreshed = onResetFromTriage();
                    if (refreshed) {
                      const nextName = refreshed.patientName || patientName;
                      const nextCpf = refreshed.cpf || cpf;
                      const nextDiag = refreshed.diagnosis || diagnosis;
                      const nextDose = refreshed.dailyDoseMg || dailyDoseMg;
                      const nextPlants = refreshed.targetPlants || targetPlants;
                      const nextPresc = refreshed.prescribedProducts !== undefined ? refreshed.prescribedProducts : localPrescribedProducts;
                      setPatientName(nextName);
                      setCpf(nextCpf);
                      setDiagnosis(nextDiag);
                      setDailyDoseMg(nextDose);
                      setTargetPlants(nextPlants);
                      setLocalPrescribedProducts(nextPresc);
                      if (refreshed.agronomicText) {
                        setAgronomicText(
                          syncAgronomicTextWithParameters(refreshed.agronomicText, {
                            patientName: nextName,
                            cpf: nextCpf,
                            diagnosis: nextDiag,
                            dailyDoseMg: nextDose,
                            targetPlants: nextPlants,
                            prescribedProducts: nextPresc
                          })
                        );
                      }
                    }
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-mecura-surface hover:bg-mecura-surface-light border border-emerald-500/40 text-emerald-300 transition-all cursor-pointer"
                  title="Sincronizar dados da triagem e medicamentos prescritos deste paciente"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Sincronizar Triagem & Prescrição</span>
                </button>
              )}

              {/* Botão de Salvar Alterações Header */}
              <button
                type="button"
                onClick={handleSaveChanges}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer ${
                  isSavedFeedback
                    ? 'bg-emerald-500 text-black shadow-emerald-500/30 ring-2 ring-emerald-400'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20 active:scale-95'
                }`}
                title="Salvar alterações do parecer agronômico"
              >
                {isSavedFeedback ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Salvo!</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Salvar Alterações</span>
                  </>
                )}
              </button>

              {/* Botão de Fechar / Sair sem Enviar com X bem visível */}
              <button
                type="button"
                onClick={handleClose}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 hover:border-red-500/60 text-red-400 hover:text-red-300 rounded-xl text-xs font-bold transition-all shadow-sm group cursor-pointer"
                title="Fechar e sair sem enviar o laudo para o paciente"
                aria-label="Fechar laudo sem enviar"
              >
                <X className="w-4 h-4 group-hover:scale-110 transition-transform" />
                <span className="hidden sm:inline">Fechar</span>
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 custom-scrollbar">
            {activeTab === 'edit' ? (
              <div className="max-w-4xl mx-auto space-y-6">
                {/* Identification Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Paciente */}
                  <div className="bg-[#0A0A0F]/50 rounded-xl border border-mecura-elevated p-4 sm:p-5">
                    <h4 className="text-emerald-400 font-bold text-xs uppercase tracking-wider mb-4 flex items-center gap-2 border-b border-mecura-elevated/50 pb-2">
                      <User className="w-4 h-4" /> Paciente Requerente
                    </h4>
                    <div className="space-y-3">
                      <div>
                        <label className="block text-[11px] font-bold text-mecura-silver uppercase mb-1">Nome do Paciente</label>
                        <input
                          type="text"
                          value={patientName}
                          onChange={(e) => setPatientName(e.target.value)}
                          className="w-full bg-[#0D0D12] text-sm text-white font-semibold border border-mecura-elevated rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500/50"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-mecura-silver uppercase mb-1">CPF</label>
                          <input
                            type="text"
                            value={cpf}
                            onChange={(e) => setCpf(e.target.value)}
                            className="w-full bg-[#0D0D12] text-sm text-white font-semibold border border-mecura-elevated rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500/50"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-mecura-silver uppercase mb-1">Data de Emissão</label>
                          <input
                            type="text"
                            value={emissionDate}
                            onChange={(e) => setEmissionDate(e.target.value)}
                            className="w-full bg-[#0D0D12] text-sm text-white font-semibold border border-mecura-elevated rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500/50"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-mecura-silver uppercase mb-1">Diagnóstico / Patologias</label>
                        <input
                          type="text"
                          value={diagnosis}
                          onChange={(e) => handleDiagnosisChange(e.target.value)}
                          className="w-full bg-[#0D0D12] text-sm text-white font-semibold border border-mecura-elevated rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500/50"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Eng. Agrônomo */}
                  <div className="bg-[#0A0A0F]/50 rounded-xl border border-mecura-elevated p-4 sm:p-5">
                    <h4 className="text-emerald-400 font-bold text-xs uppercase tracking-wider mb-4 flex items-center gap-2 border-b border-mecura-elevated/50 pb-2">
                      <Sprout className="w-4 h-4" /> Engenheiro Agrônomo Responsável
                    </h4>
                    <div className="space-y-3">
                      <div>
                        <label className="block text-[11px] font-bold text-mecura-silver uppercase mb-1">Nome do Agrônomo Perito</label>
                        <input
                          type="text"
                          value={agronomistName}
                          onChange={(e) => setAgronomistName(e.target.value)}
                          className="w-full bg-[#0D0D12] text-sm text-white font-semibold border border-mecura-elevated rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500/50"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-mecura-silver uppercase mb-1">Registro Profissional (CREA)</label>
                        <input
                          type="text"
                          value={agronomistCrea}
                          onChange={(e) => setAgronomistCrea(e.target.value)}
                          className="w-full bg-[#0D0D12] text-sm text-white font-semibold border border-mecura-elevated rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500/50"
                        />
                      </div>
                      {lastSavedTime && (
                        <div className="pt-2 text-[11px] text-emerald-400 font-semibold flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5" />
                          <span>Última alteração salva às {lastSavedTime}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Calculation Controls */}
                <div className="bg-[#0A0A0F]/70 rounded-xl border border-emerald-500/30 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-white font-bold text-sm flex items-center gap-2">
                      <Sprout className="w-4 h-4 text-emerald-400" />
                      Dimensionamento Matemático de Plantas & Biomassa (Salvo-Conduto)
                    </h4>
                    <span className="text-[11px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded font-mono font-bold">
                      GACP & RDC ANVISA
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-mecura-silver uppercase">
                          Demanda Diária do Paciente (mg/dia)
                        </label>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDailyDoseChange(5900)}
                            className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold hover:bg-emerald-500/30"
                          >
                            5.900 mg (Padrão HC)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDailyDoseChange(3000)}
                            className="text-[10px] px-2 py-0.5 rounded bg-white/5 text-mecura-silver font-semibold hover:bg-white/10"
                          >
                            3.000 mg
                          </button>
                        </div>
                      </div>
                      <input
                        type="number"
                        min="10"
                        step="50"
                        value={dailyDoseMg}
                        onChange={(e) => handleDailyDoseChange(Number(e.target.value) || 0)}
                        className="w-full bg-[#12121A] text-sm text-emerald-400 font-bold border border-mecura-elevated rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500"
                      />
                      <p className="text-[10px] text-mecura-silver mt-1">
                        Consumo mensal (30d): <strong>{metrics.monthlyGramsStr}g</strong> ({metrics.monthlyMg.toLocaleString('pt-BR')} mg) • Anual (365d): <strong>{metrics.annualGramsStr}g</strong> ({metrics.annualMg.toLocaleString('pt-BR')} mg).
                      </p>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-1 mb-1 flex-wrap">
                        <label className="text-[11px] font-bold text-mecura-silver uppercase">
                          Meta de Plantas no Laudo (Salvo-Conduto)
                        </label>
                        <div className="flex gap-1 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handleTargetPlantsChange(metrics.defaultPlantsAt125g)}
                            className="text-[10px] px-2 py-0.5 rounded bg-white/5 text-mecura-silver font-semibold hover:bg-white/10"
                            title="Rendimento padrão doméstico (~125g secas/planta)"
                          >
                            {metrics.defaultPlantsAt125g} (~125g/pl)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTargetPlantsChange(metrics.moderatePlantsAt60g)}
                            className="text-[10px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-semibold hover:bg-amber-500/25"
                            title="Rendimento intermediário (~60g secas/planta com embasamento científico)"
                          >
                            {metrics.moderatePlantsAt60g} (~60g/pl)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTargetPlantsChange(metrics.maxPlantsAt35g)}
                            className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold hover:bg-emerald-500/30"
                            title="Máximo suportado pela receita no piso científico de 35g secas/planta"
                          >
                            {metrics.maxPlantsAt35g} (35g/pl máx.)
                          </button>
                        </div>
                      </div>
                      <input
                        type="number"
                        min="3"
                        max="500"
                        value={targetPlants}
                        onChange={(e) => handleTargetPlantsChange(Number(e.target.value) || 0)}
                        className="w-full bg-[#12121A] text-sm text-emerald-400 font-bold border border-mecura-elevated rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500"
                      />
                      <p className="text-[10px] text-mecura-silver mt-1">
                        3 colheitas/ano: <strong>{metrics.cycleSummaryShort}</strong> ({metrics.cycleMathCheck}) • Faixa p/ esta receita: <strong>{metrics.minPlantsAt150g} a {metrics.maxPlantsAt35g} plantas</strong>.
                      </p>
                    </div>
                  </div>

                  {/* Scientific Low-Yield Justification Active Banner */}
                  {metrics.requiresScientificJustification && (
                    <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3.5 py-2.5 flex items-start gap-2.5">
                      <BookOpen className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <div className="text-[11px] text-emerald-200 leading-relaxed">
                        <strong className="text-emerald-300">Rendimento ajustado automaticamente para {metrics.yieldPerPlantStr} g secas/planta (piso científico ≥ 35 g):</strong>{' '}
                        O laudo inclui automaticamente a <em>Nota Técnica Científica</em> com embasamento forense e agronômico (Vanhove et al., 2011; 2012 — <em>Forensic Science International</em>; Backer et al., 2019 — <em>Frontiers in Plant Science</em>) e adapta a estrutura GACP para cultivo doméstico compacto, mantendo 100% de coerência matemática perante o juízo.
                      </div>
                    </div>
                  )}

                  {/* Alignment Notice when requested plants exceed 35g floor or 150g ceiling */}
                  {alignmentNotice && (
                    <div className="bg-amber-500/10 border border-amber-500/35 rounded-lg px-3.5 py-2.5 flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <p className="text-[11px] text-amber-200 leading-relaxed">{alignmentNotice}</p>
                    </div>
                  )}

                  {/* Summary metric cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2">
                    <div className="bg-[#12121A] p-3 rounded-lg border border-white/5">
                      <span className="text-[9.5px] text-mecura-silver block font-semibold uppercase">Flor Seca Anual</span>
                      <span className="text-emerald-400 font-mono font-bold text-xs sm:text-sm">{metrics.dryFlowerMarginKgStr} kg</span>
                      <span className="text-[9px] text-mecura-silver block mt-0.5">10%×80% +30%</span>
                    </div>
                    <div className="bg-[#12121A] p-3 rounded-lg border border-white/5">
                      <span className="text-[9.5px] text-mecura-silver block font-semibold uppercase">Flores Frescas</span>
                      <span className="text-white font-mono font-bold text-xs sm:text-sm">{metrics.wetFlowerKgStr} kg</span>
                      <span className="text-[9px] text-mecura-silver block mt-0.5">{metrics.wetPerPlantMinGrams}-{metrics.wetPerPlantMaxGrams}g/planta</span>
                    </div>
                    <div className={`bg-[#12121A] p-3 rounded-lg border ${metrics.requiresScientificJustification ? 'border-amber-500/40' : 'border-white/5'}`}>
                      <span className="text-[9.5px] text-mecura-silver block font-semibold uppercase">Rendimento/Planta</span>
                      <span className={`font-mono font-bold text-xs sm:text-sm ${metrics.requiresScientificJustification ? 'text-amber-300' : 'text-emerald-400'}`}>
                        {metrics.yieldPerPlantStr} g secas
                      </span>
                      <span className="text-[9px] text-mecura-silver block mt-0.5">
                        {metrics.requiresScientificJustification ? 'Embas. Científico' : 'Padrão (100-150g)'}
                      </span>
                    </div>
                    <div className="bg-[#12121A] p-3 rounded-lg border border-white/5">
                      <span className="text-[9.5px] text-mecura-silver block font-semibold uppercase">Plantas Totais</span>
                      <span className="text-emerald-400 font-mono font-bold text-xs sm:text-sm">{metrics.targetPlants} espécimes</span>
                      <span className="text-[9px] text-mecura-silver block mt-0.5">salvo-conduto</span>
                    </div>
                    <div className="bg-[#12121A] p-3 rounded-lg border border-white/5">
                      <span className="text-[9.5px] text-mecura-silver block font-semibold uppercase">Por Ciclo (3×)</span>
                      <span className="text-white font-mono font-bold text-xs sm:text-sm">
                        {metrics.cyclesAreEqual ? `${metrics.plantsPerCycleMax} plantas` : `${metrics.cycleCounts.join('/')}`}
                      </span>
                      <span className="text-[9px] text-mecura-silver block mt-0.5">{metrics.cycleMathCheck.replace(' plantas/ano', '')}</span>
                    </div>
                    <div className="bg-[#12121A] p-3 rounded-lg border border-white/5">
                      <span className="text-[9.5px] text-mecura-silver block font-semibold uppercase">Sementes</span>
                      <span className="text-emerald-400 font-mono font-bold text-xs sm:text-sm">{metrics.seedsNeeded} feminizadas</span>
                      <span className="text-[9px] text-mecura-silver block mt-0.5">+30% perda/erro</span>
                    </div>
                  </div>
                </div>

                {/* Protocolo Prescrito Vinculado (Editável) */}
                <div className="bg-[#0A0A0F]/50 rounded-xl border border-emerald-500/20 p-4 sm:p-5">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-emerald-400 font-bold text-xs uppercase tracking-wider">
                      Protocolo de Medicamentos Prescritos & Triagem Vinculado ao Cálculo
                    </h4>
                    <span className="text-[10px] text-mecura-silver">
                      Sincronizado com a prescrição médica e triagem do paciente (editável)
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    value={localPrescribedProducts}
                    onChange={(e) => setLocalPrescribedProducts(e.target.value)}
                    placeholder="Medicamentos prescritos na receita médica e preparações artesanais correspondentes..."
                    className="w-full bg-[#0D0D12] text-xs text-emerald-200/90 border border-mecura-elevated rounded-lg p-3 focus:outline-none focus:border-emerald-500/50 leading-relaxed font-mono"
                  />
                </div>

                {/* Justificativa Técnica Editável */}
                <div className="bg-[#0A0A0F]/50 rounded-xl border border-mecura-elevated p-4 sm:p-5">
                  <h4 className="text-white font-bold text-xs uppercase tracking-wider mb-2 flex items-center justify-between">
                    <span>Síntese da Triagem Clínica, Quimiotipo & Texto Técnico do Caso</span>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="text-emerald-400 hover:text-emerald-300 text-xs font-semibold flex items-center gap-1"
                    >
                      {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copied ? 'Copiado!' : 'Copiar Texto Completo'}
                    </button>
                  </h4>
                  <textarea
                    rows={8}
                    value={agronomicText}
                    onChange={(e) => setAgronomicText(e.target.value)}
                    className="w-full bg-[#0D0D12] text-xs text-mecura-silver border border-mecura-elevated rounded-lg p-3 focus:outline-none focus:border-emerald-500/50 leading-relaxed font-mono"
                  />
                </div>
              </div>
            ) : (
              /* PREVIEW A4 - 3 PÁGINAS */
              <div className="max-w-4xl mx-auto space-y-8">
                
                {/* PÁGINA 1 */}
                <div className="bg-white text-slate-800 p-8 sm:p-12 rounded-xl shadow-2xl font-sans text-xs leading-relaxed border border-slate-300">
                  <div className="flex justify-between items-center text-[10px] text-emerald-800 font-bold border-b border-emerald-100 pb-2 mb-4 uppercase tracking-wider">
                    <span>Documento Oficial de Instrução para Habeas Corpus</span>
                    <span>Página 1 de 3</span>
                  </div>

                  {/* Header */}
                  <div className="flex justify-between items-start border-b-2 border-emerald-800 pb-3 mb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-2xl font-black text-emerald-800 tracking-tight">MECURA</span>
                        <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded border border-emerald-300">
                          LAUDO TÉCNICO PERICIAL
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1 font-medium">
                        Centro Integrado de Medicina Canabinoide & Assessoria Pericial em Fitotecnia
                      </p>
                      <p className="text-[9px] text-emerald-700 font-semibold">
                        Boas Práticas de Agricultura e Coleta (GACP / OMS) • Salvo-Conduto para Autocultivo
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="inline-block text-[9px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded uppercase">
                        HABEAS CORPUS PREVENTIVO
                      </span>
                      <p className="text-[10px] font-bold text-slate-900 mt-1">AUTOCULTIVO MEDICINAL</p>
                      <p className="text-[9px] text-slate-500">Emissão: <strong>{emissionDate}</strong></p>
                    </div>
                  </div>

                  {/* Title */}
                  <div className="text-center mb-4 bg-slate-50 border border-slate-200 rounded p-2.5">
                    <h1 className="text-xs font-black text-emerald-900 uppercase tracking-wide">
                      Auto cultivo para finalidade medicinal — Parecer Técnico
                    </h1>
                    <p className="text-[10px] text-slate-600 mt-0.5">
                      Indicações técnicas para cultivo pessoal de <em>Cannabis sativa L.</em> com finalidade medicinal
                    </p>
                  </div>

                  {/* Box Paciente / Agrônomo */}
                  <div className="grid grid-cols-2 gap-4 bg-slate-50 border border-slate-300 rounded p-3 mb-4 text-[10.5px]">
                    <div>
                      <p className="text-[9px] font-bold text-slate-500 uppercase">Identificação do Paciente</p>
                      <p className="text-xs font-bold text-slate-900">Paciente: {patientName}</p>
                      <p className="text-slate-700">CPF: <strong>{cpf}</strong></p>
                      <p className="text-slate-600 text-[10px]">Indicação: <strong>{diagnosis}</strong></p>
                    </div>
                    <div className="border-l border-slate-200 pl-3">
                      <p className="text-[9px] font-bold text-slate-500 uppercase">Responsável Técnico Pericial</p>
                      <p className="text-xs font-bold text-slate-900">Eng. Agr. {agronomistName.replace(/^Eng\.?\s*Agr\.?\s*/i, '')}</p>
                      <p className="text-slate-700">Registro Profissional: <strong>{agronomistCrea}</strong></p>
                      <p className="text-emerald-700 text-[10px] font-semibold">Perito em Fitotecnia & Fitoquímica Canabinoide</p>
                    </div>
                  </div>

                  {/* Section 1 */}
                  <div className="mb-3 text-[10.5px] leading-relaxed text-justify">
                    <h4 className="text-[11px] font-bold text-emerald-900 uppercase tracking-wide mb-1 border-l-2 border-emerald-600 pl-2">
                      {narrative.section1Title}
                    </h4>
                    {narrative.section1Paragraphs.map((para, i) => (
                      <p key={i} className="mb-1 text-indent-4 text-slate-700">
                        {para}
                      </p>
                    ))}
                  </div>

                  {/* Section 2 */}
                  <div className="mb-3 text-[10.5px] leading-relaxed text-justify">
                    <h4 className="text-[11px] font-bold text-emerald-900 uppercase tracking-wide mb-1 border-l-2 border-emerald-600 pl-2">
                      {narrative.section2Title}
                    </h4>
                    {narrative.section2Paragraphs.map((para, i) => (
                      <p key={i} className="mb-1 text-indent-4 text-slate-700">
                        {para}
                      </p>
                    ))}
                  </div>

                  {/* Section 3 */}
                  <div className="text-[10.5px] leading-relaxed text-justify">
                    <h4 className="text-[11px] font-bold text-emerald-900 uppercase tracking-wide mb-1.5 border-l-2 border-emerald-600 pl-2">
                      3. Anamnese da Triagem, Prescrição Médica e Demanda Terapêutica Individual
                    </h4>
                    {agronomicText && (
                      <div className="bg-slate-50 border-l-4 border-emerald-600 border border-slate-200 rounded p-2.5 mb-2 space-y-1.5">
                        {agronomicText.split('\n').filter(Boolean).map((para, idx) => (
                          <p key={idx} className="text-[10px] text-slate-800 leading-relaxed">
                            {para}
                          </p>
                        ))}
                      </div>
                    )}
                    {localPrescribedProducts && (
                      <div className="bg-emerald-50/70 border border-emerald-200 rounded p-2 mb-2">
                        <p className="text-[9px] font-extrabold text-emerald-800 uppercase mb-0.5">
                          Protocolo Prescrito Vinculado ao Dimensionamento:
                        </p>
                        <p className="text-[10px] text-emerald-950 whitespace-pre-line">
                          {localPrescribedProducts}
                        </p>
                      </div>
                    )}
                    <p className="text-indent-4 text-slate-700">
                      {narrative.section3Closing}
                    </p>
                  </div>
                </div>

                {/* PÁGINA 2 */}
                <div className="bg-white text-slate-800 p-8 sm:p-12 rounded-xl shadow-2xl font-sans text-xs leading-relaxed border border-slate-300">
                  <div className="flex justify-between items-center text-[10px] text-emerald-800 font-bold border-b border-emerald-100 pb-2 mb-4 uppercase tracking-wider">
                    <span>Memória de Cálculo Fitoquímico e Dimensionamento de Biomassa</span>
                    <span>Página 2 de 3</span>
                  </div>

                  {/* Mini Header */}
                  <div className="flex justify-between items-center border-b border-emerald-800 pb-2 mb-4">
                    <div>
                      <span className="font-black text-emerald-800 text-sm">MECURA</span>
                      <span className="text-[10px] text-slate-500 ml-2">PARECER TÉCNICO AGRONÔMICO</span>
                    </div>
                    <div className="text-[10px] text-slate-600">
                      Paciente: <strong>{patientName}</strong> • CPF: <strong>{cpf}</strong>
                    </div>
                  </div>

                  {/* Section 4 */}
                  <div className="mb-4">
                    <h4 className="text-[11px] font-bold text-emerald-900 uppercase tracking-wide mb-1.5 border-l-2 border-emerald-600 pl-2">
                      4. Dosimetria Farmacológica e Consumo Anual
                    </h4>
                    <p className="text-[10.5px] text-slate-700 mb-2">
                      {narrative.section4Intro}
                    </p>
                    <div className="grid grid-cols-3 gap-2.5 bg-slate-50 border border-slate-200 rounded p-2.5 text-center">
                      <div>
                        <span className="text-[9px] font-bold text-slate-500 uppercase">Diário</span>
                        <p className="text-xs font-bold text-emerald-800">{metrics.dailyDoseMg} mg / dia</p>
                        <span className="text-[9px] text-slate-500">Fitocanabinoides ativos</span>
                      </div>
                      <div>
                        <span className="text-[9px] font-bold text-slate-500 uppercase">Mensal (30 dias)</span>
                        <p className="text-xs font-bold text-slate-900">{metrics.monthlyGramsStr} g / mês</p>
                        <span className="text-[9px] text-slate-500">{metrics.monthlyMg.toLocaleString('pt-BR')} mg</span>
                      </div>
                      <div>
                        <span className="text-[9px] font-bold text-slate-500 uppercase">Anual (365 dias)</span>
                        <p className="text-xs font-bold text-slate-900">{metrics.annualGramsStr} g / ano</p>
                        <span className="text-[9px] text-slate-500">{metrics.annualMg.toLocaleString('pt-BR')} mg</span>
                      </div>
                    </div>
                  </div>

                  {/* Section 5 */}
                  <div className="mb-4 text-[10.5px] leading-relaxed text-justify">
                    <h4 className="text-[11px] font-bold text-emerald-900 uppercase tracking-wide mb-1.5 border-l-2 border-emerald-600 pl-2">
                      5. Fitoquímica, Eficiência de Extração Caseira e Relação Seco/Molhado
                    </h4>
                    {narrative.section5Paragraphs.map((para, i) => (
                      <p key={i} className="mb-1.5 text-indent-4 text-slate-700">
                        {para}
                      </p>
                    ))}
                  </div>

                  {/* Quadro 1 */}
                  <div className="mb-4">
                    <h4 className="text-[10.5px] font-bold text-emerald-900 uppercase tracking-wider mb-1.5">
                      Quadro 1 — Memória de Cálculo & Dimensionamento Agronômico Oficial
                    </h4>
                    <table className="w-full border-collapse border border-slate-300 text-[10px]">
                      <thead>
                        <tr className="bg-slate-100 text-slate-900 font-bold">
                          <th className="border border-slate-300 p-1.5 text-left">Parâmetro Agronômico</th>
                          <th className="border border-slate-300 p-1.5 text-center">Referência Técnica</th>
                          <th className="border border-slate-300 p-1.5 text-right">Quantitativo Calculado</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="border border-slate-300 p-1.5">Demanda Diária Prescrita</td>
                          <td className="border border-slate-300 p-1.5 text-center">Posologia Médica</td>
                          <td className="border border-slate-300 p-1.5 text-right font-bold">{metrics.dailyDoseMg} mg / dia</td>
                        </tr>
                        <tr className="bg-slate-50">
                          <td className="border border-slate-300 p-1.5">Consumo Anual de Canabinoides</td>
                          <td className="border border-slate-300 p-1.5 text-center">365 dias ininterruptos</td>
                          <td className="border border-slate-300 p-1.5 text-right font-bold">{metrics.annualGramsStr} g / ano</td>
                        </tr>
                        <tr>
                          <td className="border border-slate-300 p-1.5">Biomassa Seca Base (Extração Artesanal)</td>
                          <td className="border border-slate-300 p-1.5 text-center">10% teor × 80% recup. (÷ 0,08)</td>
                          <td className="border border-slate-300 p-1.5 text-right">{metrics.dryFlowerBaseKgStr} kg base seca</td>
                        </tr>
                        <tr className="bg-slate-50">
                          <td className="border border-slate-300 p-1.5">Biomassa Seca Requerida (c/ 30% margem)</td>
                          <td className="border border-slate-300 p-1.5 text-center">Fator × 1,30 (pragas/clima)</td>
                          <td className="border border-slate-300 p-1.5 text-right font-bold text-emerald-800">{metrics.dryFlowerMarginKgStr} kg secas</td>
                        </tr>
                        <tr>
                          <td className="border border-slate-300 p-1.5">Biomassa Fresca (Flores Molhadas)</td>
                          <td className="border border-slate-300 p-1.5 text-center">~78% perda hídrica ({metrics.wetPerPlantMinGrams}-{metrics.wetPerPlantMaxGrams}g/pl)</td>
                          <td className="border border-slate-300 p-1.5 text-right font-bold">{metrics.wetFlowerKgStr} kg molhadas</td>
                        </tr>
                        <tr className="bg-emerald-50 font-bold">
                          <td className="border border-slate-300 p-1.5 text-emerald-900">Total de Plantas Salvo-Conduto</td>
                          <td className="border border-slate-300 p-1.5 text-center text-emerald-900">
                            120 dias/ciclo ({metrics.yieldPerPlantStr} g secas/planta)
                          </td>
                          <td className="border border-slate-300 p-1.5 text-right text-emerald-900 text-xs">{metrics.targetPlants} plantas anuais</td>
                        </tr>
                        <tr>
                          <td className="border border-slate-300 p-1.5">Plantas por Ciclo de Floração</td>
                          <td className="border border-slate-300 p-1.5 text-center">{metrics.cycleMathCheck}</td>
                          <td className="border border-slate-300 p-1.5 text-right font-semibold">{metrics.cycleSummaryShort}</td>
                        </tr>
                        <tr className="bg-slate-50">
                          <td className="border border-slate-300 p-1.5">Sementes Feminizadas Importadas</td>
                          <td className="border border-slate-300 p-1.5 text-center">+30% de taxa de perda/erro</td>
                          <td className="border border-slate-300 p-1.5 text-right font-bold text-emerald-800">{metrics.seedsNeeded} unidades</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* Scientific Justification Box (whenever yield < 100g/plant) */}
                  {narrative.scientificNote && (
                    <div className="bg-amber-50/70 border border-amber-300 border-l-4 border-l-amber-600 rounded p-3 text-[9.5px] leading-relaxed text-slate-800">
                      <p className="font-bold text-amber-950 uppercase mb-1">
                        {narrative.scientificNote.title}
                      </p>
                      <p className="mb-1.5 text-justify">{narrative.scientificNote.intro}</p>
                      <ul className="list-disc pl-4 space-y-1 mb-2 text-justify">
                        {narrative.scientificNote.bullets.map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                      <div className="border-t border-amber-200 pt-1.5 text-[8.5px] text-slate-600 space-y-0.5">
                        <p className="font-bold text-amber-900 uppercase">Referências Bibliográficas:</p>
                        {narrative.scientificNote.references.map((ref, i) => (
                          <p key={i}>{i + 1}. {ref}</p>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* PÁGINA 3 */}
                <div className="bg-white text-slate-800 p-8 sm:p-12 rounded-xl shadow-2xl font-sans text-xs leading-relaxed border border-slate-300">
                  <div className="flex justify-between items-center text-[10px] text-emerald-800 font-bold border-b border-emerald-100 pb-2 mb-4 uppercase tracking-wider">
                    <span>Designer de Cultivo, Parâmetros GACP e Conclusão Pericial</span>
                    <span>Página 3 de 3</span>
                  </div>

                  {/* Mini Header */}
                  <div className="flex justify-between items-center border-b border-emerald-800 pb-2 mb-4">
                    <div>
                      <span className="font-black text-emerald-800 text-sm">MECURA</span>
                      <span className="text-[10px] text-slate-500 ml-2">PARECER TÉCNICO AGRONÔMICO</span>
                    </div>
                    <div className="text-[10px] text-slate-600">
                      Paciente: <strong>{patientName}</strong> • CPF: <strong>{cpf}</strong>
                    </div>
                  </div>

                  {/* Section 6 */}
                  <div className="mb-4 text-[10.5px] leading-relaxed text-justify">
                    <h4 className="text-[11px] font-bold text-emerald-900 uppercase tracking-wide mb-1.5 border-l-2 border-emerald-600 pl-2">
                      6. Designer de Cultivo e Planejamento Operacional
                    </h4>
                    {narrative.section6Paragraphs.map((para, i) => (
                      <p key={i} className="mb-1.5 text-indent-4 text-slate-700">
                        {para}
                      </p>
                    ))}
                  </div>

                  {/* Section 7 */}
                  <div className="mb-4 bg-slate-50 border border-slate-200 rounded p-3 text-[10px] leading-relaxed">
                    <h4 className="text-[10.5px] font-bold text-emerald-900 uppercase tracking-wide mb-1.5">
                      {narrative.section7Title}
                    </h4>
                    {narrative.section7Items.map((item, i) => (
                      <p key={i} className="mb-1 last:mb-0 text-slate-700">
                        • <strong>{item.label}:</strong> {item.text}
                      </p>
                    ))}
                  </div>

                  {/* Section 8 */}
                  <div className="bg-emerald-50 border-l-4 border-emerald-600 p-3 mb-6 text-[10.5px] leading-relaxed text-slate-800 text-justify">
                    <p>
                      <strong>Conclusão Técnica:</strong> {narrative.section8Conclusion}
                    </p>
                  </div>

                  {/* Signatures */}
                  <div className="grid grid-cols-2 gap-8 pt-4 border-t border-slate-300 text-center text-[10px]">
                    <div>
                      <p className="font-bold text-slate-900">Eng. Agr. {agronomistName.replace(/^Eng\.?\s*Agr\.?\s*/i, '')}</p>
                      <p className="text-emerald-800 font-bold">{agronomistCrea}</p>
                      <p className="text-slate-500 text-[9px]">Perícia em Fitotecnia & Fitoquímica Canabinoide</p>
                      <p className="text-slate-400 text-[8.5px]">ART vinculada ao CREA-BA</p>
                    </div>
                    <div>
                      <p className="font-bold text-slate-900">MECURA SAÚDE & BEM-ESTAR</p>
                      <p className="text-slate-600">Apoio Jurídico & Pericial à Ação de Habeas Corpus</p>
                      <p className="text-emerald-700 font-semibold text-[9px]">Assinatura com Certificação Digital</p>
                      <p className="text-slate-400 text-[8px] font-mono">{narrative.protocolCode}</p>
                    </div>
                  </div>
                </div>

              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-4 sm:p-5 border-t border-mecura-elevated bg-[#0A0A0F] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-2 bg-[#12121A] text-mecura-silver hover:text-white rounded-xl text-xs font-semibold border border-mecura-elevated flex items-center gap-1.5 transition-all"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copiado' : 'Copiar Texto'}</span>
              </button>
            </div>

            <div className="flex items-center gap-3">
              {/* Botão para Sair / Fechar sem enviar o laudo */}
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 bg-white/5 hover:bg-red-500/15 text-mecura-silver hover:text-red-400 border border-mecura-elevated hover:border-red-500/30 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all shadow-sm"
                title="Sair desta tela sem enviar o laudo para o paciente"
              >
                <X className="w-4 h-4 text-red-400" />
                <span>Sair sem Enviar</span>
              </button>

              {onSendToChat && (
                <button
                  type="button"
                  onClick={handleSendToChatAction}
                  disabled={isGenerating || isSendingToChat}
                  className="px-4 py-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all shadow-[0_0_15px_rgba(16,185,129,0.15)] disabled:opacity-50 cursor-pointer"
                >
                  {isSendingToChat ? (
                    <>
                      <div className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                      <span>Enviando Parecer...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Enviar Parecer no Chat</span>
                    </>
                  )}
                </button>
              )}

              {/* Botão de Salvar Alterações Footer */}
              <button
                type="button"
                onClick={handleSaveChanges}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer shadow-md ${
                  isSavedFeedback
                    ? 'bg-emerald-500 text-black ring-2 ring-emerald-400 shadow-emerald-500/30'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20 active:scale-95'
                }`}
                title="Salvar todas as alterações feitas no parecer agronômico"
              >
                {isSavedFeedback ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>✓ Alterações Salvas!</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Salvar Alterações</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDownloadAction}
                disabled={isGenerating}
                className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-bold rounded-xl text-xs sm:text-sm flex items-center gap-2 transition-all shadow-[0_0_20px_rgba(16,185,129,0.3)] disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>{isGenerating ? 'Gerando PDF...' : 'Baixar Parecer Técnico (PDF)'}</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
