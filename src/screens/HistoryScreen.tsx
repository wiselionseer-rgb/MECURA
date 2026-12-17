import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, FileText, MessageCircle, Receipt, X, ChevronDown, User } from 'lucide-react';
import { useStore } from '../store/useStore';
import { generatePrescriptionPDF } from '../utils/pdfGenerator';
import { deliverPdfBlob } from '../utils/downloadHelper';
import { motion, AnimatePresence } from 'motion/react';

export function HistoryScreen() {
  const navigate = useNavigate();
  const { userName, userCpf, userBirthDate, answers, messages, isConsultationFinished, inQueue, pagamento_consulta } = useStore();
  const [showFaqModal, setShowFaqModal] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);

  const hasActualHistory = isConsultationFinished && messages.some(m => 
    m.type === 'prescription' || 
    m.type === 'receita_previa' || 
    (m.type === 'product' && m.productData) ||
    (m.attachment && (m.attachment.docType === 'receita' || m.attachment.name?.toLowerCase().includes('receita')))
  );

  const faqs = [
    {
      question: "Como devo armazenar meu medicamento?",
      answer: "O medicamento deve ser armazenado em local fresco e seco, longe da luz solar direta. Mantenha o frasco bem fechado e fora do alcance de crianças."
    },
    {
      question: "O que fazer se eu esquecer uma dose?",
      answer: "Se você esquecer uma dose, tome assim que lembrar. No entanto, se estiver quase na hora da próxima dose, pule a dose esquecida e retome o esquema regular. Não tome uma dose dupla para compensar a esquecida."
    },
    {
      question: "Posso misturar com outros medicamentos?",
      answer: "Sempre consulte seu médico antes de iniciar qualquer novo medicamento, suplemento ou tratamento enquanto estiver usando este produto, para evitar interações indesejadas."
    },
    {
      question: "Quais são os possíveis efeitos colaterais?",
      answer: "Os efeitos colaterais mais comuns incluem sonolência leve, boca seca e alterações no apetite. Se você experimentar qualquer efeito adverso grave, suspenda o uso e entre em contato com o médico."
    },
    {
      question: "Em quanto tempo sentirei os efeitos?",
      answer: "O tempo para sentir os efeitos pode variar de pessoa para pessoa. Algumas pessoas relatam alívio em poucos dias, enquanto outras podem precisar de algumas semanas de uso contínuo para notar os benefícios completos."
    }
  ];

  const hasTriageData = !!(
    (answers?.objectives && answers.objectives.length > 0) ||
    answers?.diseaseOrigin ||
    answers?.intensity ||
    answers?.duration ||
    answers?.height ||
    answers?.weight
  );

  return (
    <div className="flex flex-col min-h-full bg-[#000000] text-mecura-pearl relative overflow-y-auto pb-12 font-sans">
      {/* Header */}
      <header className="flex items-center justify-between p-5 pt-7 border-b border-[#1A1A26] bg-[#000000]/80 backdrop-blur-md sticky top-0 z-20">
        <button 
          onClick={() => navigate(-1)}
          className="w-10 h-10 rounded-full bg-[#161622] border border-[#262636] flex items-center justify-center text-white hover:bg-[#1A1A26] transition-colors"
          title="Voltar"
        >
          <ChevronLeft className="w-6 h-6 pr-0.5" />
        </button>
        <h1 className="text-center text-base sm:text-lg font-bold text-white">Histórico Clínico e Triagem</h1>
        <button 
          onClick={() => navigate('/dashboard')}
          className="w-10 h-10 rounded-full bg-[#161622] border border-mecura-neon/30 flex items-center justify-center text-mecura-neon hover:bg-mecura-neon/10 transition-colors"
          title="Acessar Área do Paciente"
        >
          <User className="w-4 h-4" />
        </button>
      </header>

      <div className="p-6 space-y-6">
        {hasTriageData && (
          <div className="bg-[#161622] border border-mecura-neon/30 rounded-[32px] p-6 shadow-2xl relative overflow-hidden">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-mecura-neon/15 border border-mecura-neon/30 flex items-center justify-center text-mecura-neon">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">Histórico da Sua Triagem Clínica</h2>
                  <p className="text-xs text-[#8A8A9E]">Dados registrados para avaliação médica</p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-mecura-neon/15 border border-mecura-neon/30 text-[10px] font-bold text-mecura-neon uppercase">
                Salva
              </span>
            </div>

            {answers?.objectives && answers.objectives.length > 0 && (
              <div className="mb-4">
                <span className="block text-[11px] font-bold text-[#8A8A9E] uppercase tracking-wider mb-2">Objetivos e Queixas Principais</span>
                <div className="flex flex-wrap gap-2">
                  {answers.objectives.map((obj: string, idx: number) => (
                    <span
                      key={idx}
                      className="px-3 py-1.5 rounded-xl bg-mecura-neon/10 border border-mecura-neon/30 text-xs font-semibold text-mecura-neon"
                    >
                      {obj}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
              {userName && (
                <div className="bg-[#12121A] border border-white/5 rounded-xl p-3">
                  <span className="block text-[10px] text-[#8A8A9E] uppercase">Paciente</span>
                  <strong className="text-xs text-white">{userName}</strong>
                </div>
              )}
              {(userCpf || answers?.cpf) && (
                <div className="bg-[#12121A] border border-white/5 rounded-xl p-3">
                  <span className="block text-[10px] text-[#8A8A9E] uppercase">CPF</span>
                  <strong className="text-xs text-white">{userCpf || answers?.cpf}</strong>
                </div>
              )}
              {(userBirthDate || answers?.birthDate) && (
                <div className="bg-[#12121A] border border-white/5 rounded-xl p-3">
                  <span className="block text-[10px] text-[#8A8A9E] uppercase">Nascimento</span>
                  <strong className="text-xs text-white">{userBirthDate || answers?.birthDate}</strong>
                </div>
              )}
              {answers?.intensity && (
                <div className="bg-[#12121A] border border-white/5 rounded-xl p-3">
                  <span className="block text-[10px] text-[#8A8A9E] uppercase">Intensidade</span>
                  <strong className="text-xs text-white">{answers.intensity}/10</strong>
                </div>
              )}
              {answers?.duration && (
                <div className="bg-[#12121A] border border-white/5 rounded-xl p-3">
                  <span className="block text-[10px] text-[#8A8A9E] uppercase">Tempo dos Sintomas</span>
                  <strong className="text-xs text-white">{answers.duration}</strong>
                </div>
              )}
              {(answers?.weight || answers?.height) && (
                <div className="bg-[#12121A] border border-white/5 rounded-xl p-3">
                  <span className="block text-[10px] text-[#8A8A9E] uppercase">Peso / Altura</span>
                  <strong className="text-xs text-white">{answers.weight ? `${answers.weight}kg` : '-'} / {answers.height ? `${answers.height}cm` : '-'}</strong>
                </div>
              )}
            </div>

            {answers?.diseaseOrigin && (
              <div className="bg-[#12121A] border border-white/5 rounded-xl p-3.5 mb-3">
                <span className="block text-[10px] text-[#8A8A9E] uppercase mb-1">Histórico / Origem do Quadro</span>
                <p className="text-xs text-white/90 leading-relaxed">{answers.diseaseOrigin}</p>
              </div>
            )}

            {answers?.previousTreatments && (
              <div className="bg-[#12121A] border border-white/5 rounded-xl p-3.5 mb-3">
                <span className="block text-[10px] text-[#8A8A9E] uppercase mb-1">Tratamentos / Medicamentos Anteriores</span>
                <p className="text-xs text-white/90 leading-relaxed">
                  {Array.isArray(answers.previousTreatments) ? answers.previousTreatments.join(', ') : String(answers.previousTreatments)}
                </p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 mt-4 pt-3 border-t border-white/5">
              {!pagamento_consulta && !isConsultationFinished && (
                <button
                  onClick={() => navigate('/checkout')}
                  className="flex-1 py-3 px-4 rounded-xl bg-mecura-neon text-black font-extrabold text-xs hover:brightness-110 transition-all cursor-pointer"
                >
                  Iniciar Consulta com Esta Triagem →
                </button>
              )}
              <button
                onClick={() => navigate('/onboarding')}
                className="flex-1 py-3 px-4 rounded-xl bg-white/5 border border-white/10 text-white font-bold text-xs hover:bg-white/10 transition-all cursor-pointer"
              >
                Editar / Atualizar Triagem
              </button>
            </div>
          </div>
        )}

        {!hasActualHistory ? (
          <div className="bg-[#161622] border border-[#262636] rounded-[32px] p-8 flex flex-col items-center text-center shadow-2xl relative overflow-hidden">
            <div className="w-16 h-16 rounded-full bg-mecura-neon/10 border border-mecura-neon/30 flex items-center justify-center text-3xl mb-4">
              📋
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Nenhuma consulta finalizada</h2>
            <p className="text-sm text-mecura-silver max-w-xs mb-8 leading-relaxed">
              As suas receitas oficiais, laudos e orientações pós-consulta ficarão disponíveis aqui assim que o seu atendimento médico for concluído.
            </p>
            <div className="flex flex-col gap-3 w-full max-w-xs">
              {inQueue && pagamento_consulta && (
                <button
                  onClick={() => navigate('/queue')}
                  className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#FF8A00] to-[#FF9A26] text-black font-extrabold text-sm hover:brightness-110 transition-all shadow-[0_0_20px_rgba(255,138,0,0.3)] cursor-pointer"
                >
                  Acompanhar Minha Fila →
                </button>
              )}
              <button
                onClick={() => navigate('/dashboard')}
                className="w-full py-3.5 px-6 rounded-xl bg-mecura-neon text-black font-extrabold text-sm hover:bg-[#b5ff33] transition-all shadow-[0_0_20px_rgba(166,255,0,0.3)] cursor-pointer"
              >
                Voltar à Área do Paciente
              </button>
            </div>
          </div>
        ) : (
          <div 
            className="bg-gradient-to-b from-[#161622] to-[#1A1A26] border border-[#262636] rounded-[32px] p-8 flex flex-col items-center shadow-2xl relative overflow-hidden"
          >
            {/* Glow effect */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-32 bg-mecura-neon/10 blur-[50px] rounded-full pointer-events-none" />

            {/* Doctor Image */}
            <div className="relative mb-6">
              <div className="w-24 h-24 rounded-full bg-[#1F1F2E] overflow-hidden border-4 border-[#262636] shadow-xl relative z-10">
                <img 
                  src="/doctor-avatar.png" 
                  alt="Dr. Guilherme" 
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="absolute -bottom-2 -right-2 w-8 h-8 bg-mecura-neon rounded-full border-4 border-[#161622] flex items-center justify-center z-20">
                <div className="w-2.5 h-2.5 bg-[#0A0A0F] rounded-full" />
              </div>
            </div>

            {/* Doctor Info */}
            <h2 className="text-2xl font-bold text-white text-center leading-tight mb-2">
              Dr. Guilherme<br/>Taveira Dias
            </h2>
            <p className="text-[#8A8A9E] text-sm font-medium mb-8">CRM/MT 17259 • Médico Clínico Geral</p>

            <div className="w-full h-px bg-gradient-to-r from-transparent via-[#262636] to-transparent mb-8" />

            {/* Consultation Info */}
            <div className="text-center mb-10">
              <h3 className="text-white font-bold text-lg mb-2">Consulta Médica Concluída</h3>
              <div className="inline-flex items-center gap-2 bg-[#1A2E1A] border border-[#2A4A2A] px-4 py-2 rounded-full">
                <div className="w-2 h-2 rounded-full bg-mecura-neon shadow-[0_0_8px_rgba(166,255,0,0.8)]" />
                <span className="text-xs font-bold text-mecura-neon uppercase tracking-wider">Finalizada com sucesso</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="w-full space-y-4">
              <motion.button 
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={async () => {
                  const blob = await generatePrescriptionPDF(userName, messages, {
                    birthDate: userBirthDate || answers?.birthDate,
                    cpf: userCpf || answers?.cpf,
                    returnBlob: true
                  });
                  if (blob instanceof Blob) {
                    await deliverPdfBlob(blob, `Receita_${(userName || 'Paciente').replace(/\s+/g, '_')}.pdf`);
                  }
                }}
                className="w-full bg-mecura-neon hover:bg-[#b5ff33] text-[#0A0A0F] font-bold py-4 rounded-2xl flex items-center justify-center gap-3 transition-all shadow-[0_0_20px_rgba(166,255,0,0.2)] cursor-pointer"
              >
                <FileText className="w-5 h-5" />
                Abrir Receita
              </motion.button>
              
              <motion.button 
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setShowFaqModal(true)}
                className="w-full bg-[#8A8AFF]/10 hover:bg-[#8A8AFF]/20 border border-[#8A8AFF]/30 text-[#8A8AFF] font-bold py-4 rounded-2xl flex items-center justify-center gap-3 transition-all"
              >
                <MessageCircle className="w-5 h-5" />
                Dúvidas Sobre o Tratamento
              </motion.button>
              
              <motion.button 
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setShowReceiptModal(true)}
                className="w-full bg-mecura-green/10 hover:bg-mecura-green/20 border border-mecura-green/30 text-mecura-green font-bold py-4 rounded-2xl flex items-center justify-center gap-3 transition-all"
              >
                <Receipt className="w-5 h-5" />
                Abrir Nota Fiscal
              </motion.button>
            </div>
          </div>
        )}
      </div>

      {/* FAQ Modal */}
      <AnimatePresence>
      {showFaqModal && (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-4 sm:p-6"
        >
          <motion.div 
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="bg-[#161622] w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-[#262636] overflow-hidden flex flex-col max-h-[85vh]"
          >
              <div className="p-6 border-b border-[#262636] flex items-center justify-between sticky top-0 bg-[#161622] z-10">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#8A8AFF]/10 flex items-center justify-center">
                    <MessageCircle className="w-5 h-5 text-[#8A8AFF]" />
                  </div>
                  <h3 className="text-lg font-bold text-white">Dúvidas Frequentes</h3>
                </div>
                <button 
                  onClick={() => setShowFaqModal(false)}
                  className="w-8 h-8 rounded-full bg-[#1A1A26] flex items-center justify-center text-[#8A8A9E] hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="p-6 overflow-y-auto">
                <p className="text-[#8A8A9E] text-sm mb-6">
                  Separamos as principais dúvidas sobre o seu tratamento. Caso precise de mais ajuda, entre em contato com o suporte.
                </p>
                
                <div className="space-y-3">
                  {faqs.map((faq, index) => (
                    <div 
                      key={index} 
                      className="border border-[#262636] rounded-xl overflow-hidden bg-[#1A1A26]/50"
                    >
                      <button 
                        onClick={() => setExpandedFaq(expandedFaq === index ? null : index)}
                        className="w-full flex items-center justify-between p-4 text-left"
                      >
                        <span className="font-medium text-white text-sm pr-4">{faq.question}</span>
                        <ChevronDown className={`w-5 h-5 text-[#8A8A9E] transition-transform ${expandedFaq === index ? 'rotate-180' : ''}`} />
                      </button>
                      
                      <AnimatePresence>
                      {expandedFaq === index && (
                        <motion.div 
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="p-4 pt-0 text-sm text-[#8A8A9E] leading-relaxed border-t border-[#262636]/50 mt-2">
                            {faq.answer}
                          </div>
                        </motion.div>
                      )}
                      </AnimatePresence>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Receipt Modal */}
      <AnimatePresence>
      {showReceiptModal && (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 sm:p-6"
        >
          <motion.div 
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className="bg-[#161622] w-full max-w-sm rounded-3xl border border-[#262636] overflow-hidden flex flex-col"
          >
              <div className="p-6 border-b border-[#262636] flex items-center justify-between">
                <h3 className="text-lg font-bold text-white">Nota Fiscal</h3>
                <button 
                  onClick={() => setShowReceiptModal(false)}
                  className="w-8 h-8 rounded-full bg-[#1A1A26] flex items-center justify-center text-[#8A8A9E] hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="p-6">
                <div className="flex justify-center mb-6">
                  <div className="w-16 h-16 rounded-full bg-mecura-green/10 flex items-center justify-center border border-mecura-green/30">
                    <Receipt className="w-8 h-8 text-mecura-green" />
                  </div>
                </div>
                
                <h4 className="text-center text-white font-bold text-xl mb-1">Recibo de Pagamento</h4>
                <p className="text-center text-[#8A8A9E] text-sm mb-8">Transação #TRX-982374</p>
                
                <div className="space-y-4 mb-8">
                  <div className="flex justify-between items-center pb-4 border-b border-[#262636] border-dashed">
                    <span className="text-[#8A8A9E] text-sm">Data</span>
                    <span className="text-white font-medium text-sm">01/04/2026 14:32</span>
                  </div>
                  <div className="flex justify-between items-center pb-4 border-b border-[#262636] border-dashed">
                    <span className="text-[#8A8A9E] text-sm">Serviço</span>
                    <span className="text-white font-medium text-sm text-right">Consulta Médica<br/>Especializada</span>
                  </div>
                  <div className="flex justify-between items-center pb-4 border-b border-[#262636] border-dashed">
                    <span className="text-[#8A8A9E] text-sm">Médico</span>
                    <span className="text-white font-medium text-sm">Dr. Guilherme Taveira</span>
                  </div>
                  <div className="flex justify-between items-center pb-4 border-b border-[#262636] border-dashed">
                    <span className="text-[#8A8A9E] text-sm">Método</span>
                    <span className="text-white font-medium text-sm">PIX</span>
                  </div>
                  <div className="flex justify-between items-center pt-2">
                    <span className="text-white font-bold">Total</span>
                    <span className="text-mecura-neon font-bold text-xl">R$ 149,90</span>
                  </div>
                </div>
                
                <button 
                  onClick={() => setShowReceiptModal(false)}
                  className="w-full bg-[#1A1A26] hover:bg-[#262636] text-white font-bold py-3 rounded-xl transition-colors"
                >
                  Fechar
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
