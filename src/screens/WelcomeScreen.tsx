import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { ChevronLeft, ShieldCheck, MessageSquare, FileText, Package, Activity, ChevronRight, Sparkles, User, Settings, Stethoscope, Brain, Sprout, Ticket, X } from 'lucide-react';
import { useStore } from '../store/useStore';
import { useAdminStore } from '../store/useAdminStore';
import { auth } from '../firebase';
import { motion, AnimatePresence } from 'motion/react';
import { INSTITUTIONAL_INFO } from '../data/legalAndPrivacy';
import { StrategicToolsModal, StrategicToolType } from '../components/tools/StrategicToolsModal';
import { InteractiveRemotionToolButtons } from '../components/tools/InteractiveRemotionToolButtons';

export function WelcomeScreen() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [videoFailed, setVideoFailed] = useState(false);
  const { hasCompletedOnboarding, reset } = useStore();
  const { doctors } = useAdminStore();
  
  const [showProfessionalModal, setShowProfessionalModal] = useState(false);
  const [loginType, setLoginType] = useState<'admin' | 'doctor' | 'psychologist' | null>(null);
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  // Strategic Tools Modal State (TDAH, Autismo, Calculadora HC)
  const [strategicToolOpen, setStrategicToolOpen] = useState(false);
  const [selectedTool, setSelectedTool] = useState<StrategicToolType>('tdah');

  const handleOpenTool = (tool: StrategicToolType) => {
    setSelectedTool(tool);
    setStrategicToolOpen(true);
  };

  useEffect(() => {
    // Auto redirect to queue, chat, or dashboard if user is logged in and did not explicitly log out
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (typeof window !== 'undefined' && localStorage.getItem('mecura_logged_out') === 'true') {
        if (!user) {
          localStorage.removeItem('mecura_logged_out');
        }
        return;
      }
      if (user) {
        try {
          const vRes = await fetch('/api/verify-patient-payment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ patientId: user.uid, email: user.email || '' })
          });
          if (vRes.ok) {
            const vData = await vRes.json();
            const u = vData.userData || vData.queueEntry;
            if (u) {
              if (u.name && typeof u.name === 'string' && u.name.trim().toLowerCase() !== 'paciente') {
                useStore.getState().setUserName(u.name.trim());
              }
              if (u.email) useStore.getState().setUserEmail(u.email);
              if (u.phone) useStore.getState().setUserPhone(u.phone);
              if (u.cpf) useStore.getState().setUserCpf(u.cpf);
              if (u.birthDate) useStore.getState().setUserBirthDate(u.birthDate);
              if (u.answers && typeof u.answers === 'object') {
                Object.entries(u.answers).forEach(([k, v]) => useStore.getState().setAnswer(k, v));
              }
            }
            if ((vData.paid || vData.hasActivePaidConsultation) && vData.status === 'in-consultation') {
              useStore.setState({
                patientId: user.uid,
                activeConsultationId: user.uid,
                pagamento_consulta: true,
                consultationActive: true,
                inQueue: false,
                isConsultationFinished: false
              });
              if (typeof window !== 'undefined') {
                localStorage.setItem('mecura_patientId', user.uid);
                localStorage.setItem('mecura_pagamento', 'true');
                localStorage.setItem('mecura_consultation_active', 'true');
                localStorage.removeItem('mecura_consultation_finished');
              }
              navigate('/chat');
              return;
            }
            if ((vData.paid || vData.hasActivePaidConsultation) && vData.status === 'waiting') {
              useStore.setState({
                patientId: user.uid,
                activeConsultationId: user.uid,
                pagamento_consulta: true,
                inQueue: true,
                consultationActive: false,
                isConsultationFinished: false
              });
              if (typeof window !== 'undefined') {
                localStorage.setItem('mecura_patientId', user.uid);
                localStorage.setItem('mecura_pagamento', 'true');
                localStorage.removeItem('mecura_consultation_finished');
              }
              navigate('/queue');
              return;
            }
          }
        } catch (e) {
          // ignore
        }
        navigate('/dashboard');
      }
    });
    return () => unsubscribe();
  }, [navigate]);

  const handleNext = () => {
    if (step === 1) {
      setStep(2);
    } else {
      const st = useStore.getState();
      const hasActiveQueue = (st.pagamento_consulta || (typeof window !== 'undefined' && localStorage.getItem('mecura_pagamento') === 'true')) && !st.isConsultationFinished;
      if (hasActiveQueue && auth.currentUser && typeof window !== 'undefined' && localStorage.getItem('mecura_logged_out') !== 'true') {
        navigate(st.consultationActive ? '/chat' : '/queue');
        return;
      }
      navigate('/onboarding');
    }
  };

  const handleBack = () => {
    if (step === 2) {
      setStep(1);
    }
  };

  const handleLogin = () => {
    setLoginError('');
    const cleanPwd = password.trim();
    if (loginType === 'admin') {
      if (cleanPwd === 'jesus102030@' || cleanPwd === 'Jesus102030@' || cleanPwd.toLowerCase() === 'jesus102030@') {
        setShowProfessionalModal(false);
        navigate('/admin');
      } else {
        setLoginError('Senha incorreta.');
      }
    } else if (loginType === 'doctor') {
      // Check if any doctor has this password or matches the medical master password jesus102030@
      const doctor = doctors.find(d => d.password === cleanPwd || d.password?.toLowerCase() === cleanPwd.toLowerCase());
      if (doctor || cleanPwd === 'jesus102030@' || cleanPwd === 'Jesus102030@' || cleanPwd.toLowerCase() === 'jesus102030@') {
        setShowProfessionalModal(false);
        if (typeof window !== 'undefined') {
          localStorage.setItem('mecura_role', 'doctor');
        }
        navigate('/doctor');
      } else {
        setLoginError('Senha incorreta.');
      }
    } else if (loginType === 'psychologist') {
      // Psychologist login for Marco Antônio Boastik CRP 08/49215
      if (cleanPwd === 'jesus102030@' || cleanPwd === 'Jesus102030@' || cleanPwd.toLowerCase() === 'jesus102030@' || cleanPwd === 'psico102030@') {
        setShowProfessionalModal(false);
        if (typeof window !== 'undefined') {
          localStorage.setItem('mecura_role', 'psychologist');
        }
        navigate('/psychologist');
      } else {
        setLoginError('Senha incorreta.');
      }
    }
  };

  return (
    <div className="flex flex-col min-h-full relative bg-[#060D08] overflow-hidden">
      {/* Header */}
      <motion.div 
        initial={{ opacity: 0, y: -15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="absolute top-0 left-0 right-0 px-5 sm:px-6 py-5 z-30 flex justify-between items-center"
      >
        <div className="flex items-center gap-2.5">
          {step === 2 ? (
            <button 
              onClick={handleBack}
              className="w-9 h-9 rounded-full flex items-center justify-center bg-black/50 backdrop-blur-md text-white hover:bg-black/80 border border-white/10 transition-all cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5 pr-0.5" />
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-[#A6FF00] shadow-[0_0_6px_#A6FF00]" />
              <span className="text-xs font-semibold tracking-[0.2em] text-white/90 uppercase font-sans">MECURA</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <button 
            onClick={() => navigate('/legal')}
            className="text-[11px] font-medium text-white/60 hover:text-white transition-colors uppercase tracking-wider cursor-pointer px-1.5 py-1"
          >
            Jurídico
          </button>
          <span className="text-white/20 text-xs font-light">·</span>
          <button 
            onClick={() => {
              setShowProfessionalModal(true);
              setLoginType(null);
              setPassword('');
              setLoginError('');
            }}
            className="text-[11px] font-medium text-white/60 hover:text-white transition-colors uppercase tracking-wider cursor-pointer px-1.5 py-1"
          >
            Acesso Restrito
          </button>
          <button 
            onClick={() => window.open(`https://wa.me/${INSTITUTIONAL_INFO.supportWhatsapp}`, '_blank')}
            className="px-3 py-1 text-[11px] font-bold text-[#0A0A0F] bg-[#A6FF00] hover:bg-[#CFFF5A] rounded-full cursor-pointer transition-all ml-1 shadow-[0_0_12px_rgba(166,255,0,0.35)]"
          >
            Suporte
          </button>
        </div>
      </motion.div>

      <AnimatePresence mode="wait">
        {step === 1 ? (
          <motion.div 
            key="step1"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, filter: 'blur(8px)', scale: 0.98 }}
            transition={{ duration: 0.4 }}
            className="absolute inset-0 flex flex-col"
          >
            {/* Full Screen Background Video & Animated Large Panning Image */}
            <div className="absolute inset-0 z-0 bg-black overflow-hidden">
              <motion.img 
                src="/welcome-bg-poster.jpg" 
                className="absolute inset-0 w-[145%] h-[115%] -left-[22%] -top-[7%] max-w-none object-cover z-0 opacity-90 scale-110" 
                animate={{ x: ['0%', '-18%', '0%'] }}
                transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
                alt="" 
              />
              {!videoFailed && (
                <motion.video
                  autoPlay
                  loop
                  muted
                  playsInline
                  ref={(el) => {
                    if (el && !el.dataset.initialized) {
                      el.dataset.initialized = 'true';
                      const p = el.play();
                      if (p !== undefined) {
                        p.catch((e) => {
                          console.log('Autoplay blocked:', e);
                          setVideoFailed(true);
                        });
                      }
                    }
                  }}
                  src="/0820-ezgif.com-video-compressor.mp4"
                  className="absolute inset-0 w-[145%] h-[115%] -left-[22%] -top-[7%] max-w-none object-cover opacity-90 pointer-events-none z-10 scale-110"
                  animate={{ x: ['0%', '-18%', '0%'] }}
                  transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
                />
              )}
              
              {/* Soft Gradient Overlay - clear center so video dropper bottle is fully visible */}
              <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/15 to-black/75 z-20 pointer-events-none" />
            </div>

            {/* Content Container - Elevated typography & open center to showcase video bottle */}
            <div className={`relative z-10 flex-1 flex flex-col px-5 sm:px-6 ${hasCompletedOnboarding ? 'pb-40 sm:pb-44' : 'pb-32 sm:pb-36'} overflow-y-auto overflow-x-hidden pt-16 sm:pt-20 justify-between`}>
              {/* Top Hero Section: Elevated Title & Copy */}
              <motion.div
                initial={{ opacity: 0, y: -15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                className="max-w-xl mx-auto w-full pt-1 sm:pt-2"
              >
                {/* Harmonized Tagline */}
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-black/40 backdrop-blur-md border border-white/12 mb-3 text-[11px] text-white/80 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#A6FF00] animate-pulse shadow-[0_0_8px_#A6FF00]" />
                  <span>Saúde Integrativa & Telemedicina</span>
                </div>

                {/* Hero Title */}
                <h1 className="text-[32px] sm:text-[38px] md:text-[42px] font-serif font-normal text-white mb-2 leading-[1.12] tracking-tight drop-shadow-[0_2px_14px_rgba(0,0,0,0.85)]">
                  A pureza da <span className="italic text-[#A6FF00] font-serif">natureza</span>,<br />
                  guiada pela <span className="font-semibold text-white">ciência.</span>
                </h1>
                
                <p className="text-white/85 text-xs sm:text-sm leading-relaxed font-normal max-w-md drop-shadow-[0_1px_8px_rgba(0,0,0,0.85)]">
                  Acompanhamento médico e psicológico online, ético e individualizado para saúde, equilíbrio e qualidade de vida.
                </p>
              </motion.div>

              {/* Bottom Section: Translucent Tool Cards & Trust Line */}
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="max-w-xl mx-auto w-full mt-auto pt-4 sm:pt-6"
              >
                {/* 3 Strategic Interactive Buttons (Motion & Remotion Animated Micro-Player) */}
                <div className="mb-3.5">
                  <InteractiveRemotionToolButtons onOpenTool={handleOpenTool} />
                </div>

                {/* Minimalist Trust Line */}
                <div className="flex items-center justify-center gap-2 py-1 text-[11px] text-white/60 font-medium tracking-wide drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#A6FF00] shrink-0" />
                  <span>Telemedicina CFM 2.314/2022</span>
                  <span className="text-white/20">•</span>
                  <span>CFP & LGPD</span>
                </div>
              </motion.div>
            </div>
          </motion.div>
        ) : (
          <motion.div 
            key="step2"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 flex flex-col px-5 sm:px-6 pt-20 pb-44 overflow-y-auto overflow-x-hidden bg-[#000000]"
          >
            {/* Background Radial Glow */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-[500px] h-[250px] bg-mecura-neon/10 blur-[90px] rounded-full pointer-events-none" />

            {/* Large Prominent Clinical Team Card (Corpo Clínico Integrado) */}
            <motion.div 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-gradient-to-br from-[#0D140E] via-[#080D0A] to-[#000000] border-2 border-mecura-neon/40 rounded-3xl p-4 sm:p-5 mb-6 shadow-[0_15px_45px_rgba(0,0,0,0.9),0_0_30px_rgba(166,255,0,0.15)] relative overflow-hidden shrink-0"
            >
              {/* Header Title */}
              <div className="flex items-center justify-between mb-3 relative z-10">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-mecura-neon animate-ping" />
                  <h3 className="text-white font-extrabold text-base sm:text-lg tracking-tight">
                    Corpo Clínico Integrado
                  </h3>
                </div>
                <span className="text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full bg-mecura-neon/15 text-mecura-neon border border-mecura-neon/40 flex items-center gap-1.5 shadow-[0_0_12px_rgba(166,255,0,0.3)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-mecura-neon" />
                  Ativo Agora
                </span>
              </div>

              <p className="text-xs text-white/70 mb-3.5 leading-relaxed font-normal relative z-10">
                Profissionais legalmente habilitados (CFM, CFP, CRF e CREA) prontos para o seu atendimento:
              </p>

              {/* Infinite Continuous Horizontal Motion Marquee (Médico, Psicólogo, Farmacêutico & Eng. Agrônomo) */}
              <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black/90 p-2.5">
                <motion.div 
                  className="flex gap-3 w-max"
                  animate={{ x: ['0%', '-50%'] }}
                  transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
                >
                  {[0, 1].map((dupIdx) => (
                    <React.Fragment key={dupIdx}>
                      {/* 1. Dr. Guilherme */}
                      <div className="flex items-center gap-3 bg-gradient-to-r from-[#121E15] to-[#0A120C] border border-mecura-neon/50 rounded-2xl p-2.5 w-[240px] sm:w-[260px] shrink-0 shadow-lg relative overflow-hidden group">
                        <div className="relative shrink-0">
                          <div className="w-18 h-24 sm:w-20 sm:h-26 rounded-xl overflow-hidden border-2 border-mecura-neon shadow-[0_0_15px_rgba(166,255,0,0.3)] bg-[#050806]">
                            <img 
                              src="/doctor-avatar.png" 
                              alt="Dr. Guilherme Taveira Dias - Médico" 
                              className="w-full h-full object-cover object-top scale-105 group-hover:scale-110 transition-transform duration-500"
                            />
                          </div>
                          <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-mecura-neon rounded-full border-2 border-black flex items-center justify-center shadow-[0_0_8px_rgba(166,255,0,0.8)]">
                            <span className="w-1 h-1 rounded-full bg-black" />
                          </span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <span className="text-[9px] font-black uppercase tracking-wider text-mecura-neon block mb-0.5">
                            Médico • Clínico Geral
                          </span>
                          <h4 className="text-white font-bold text-sm leading-tight truncate">
                            Dr. Guilherme T. Dias
                          </h4>
                          <p className="text-[10px] text-white/75 font-mono font-semibold mt-0.5">
                            CRM/MT 17259
                          </p>
                          <p className="text-[9px] text-mecura-neon font-bold mt-1.5 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-mecura-neon inline-block animate-pulse" />
                            Telemedicina
                          </p>
                        </div>
                      </div>

                      {/* 2. Marco Antônio */}
                      <div className="flex items-center gap-3 bg-gradient-to-r from-[#1B1428] to-[#0F0B18] border border-purple-400/50 rounded-2xl p-2.5 w-[240px] sm:w-[260px] shrink-0 shadow-lg relative overflow-hidden group">
                        <div className="relative shrink-0">
                          <div className="w-18 h-24 sm:w-20 sm:h-26 rounded-xl overflow-hidden border-2 border-purple-400 shadow-[0_0_15px_rgba(168,85,247,0.3)] bg-[#0A0812]">
                            <img 
                              src="/pscologo.jpeg" 
                              alt="Marco Antônio Boastik - Psicólogo" 
                              className="w-full h-full object-cover object-top scale-105 group-hover:scale-110 transition-transform duration-500"
                            />
                          </div>
                          <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-purple-400 rounded-full border-2 border-black flex items-center justify-center shadow-[0_0_8px_rgba(168,85,247,0.8)]">
                            <span className="w-1 h-1 rounded-full bg-black" />
                          </span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <span className="text-[9px] font-black uppercase tracking-wider text-purple-300 block mb-0.5">
                            Psicólogo Clínico
                          </span>
                          <h4 className="text-white font-bold text-sm leading-tight truncate">
                            Marco Antônio Boastik
                          </h4>
                          <p className="text-[10px] text-white/75 font-mono font-semibold mt-0.5">
                            CRP 08/49215
                          </p>
                          <p className="text-[9px] text-purple-300 font-bold mt-1.5 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-purple-400 inline-block animate-pulse" />
                            Telepsicologia
                          </p>
                        </div>
                      </div>

                      {/* 3. André Vilela — Farmacêutico Clínico */}
                      <div className="flex items-center gap-3 bg-gradient-to-r from-[#0F1E28] to-[#081218] border border-cyan-400/50 rounded-2xl p-2.5 w-[240px] sm:w-[260px] shrink-0 shadow-lg relative overflow-hidden group">
                        <div className="relative shrink-0">
                          <div className="w-18 h-24 sm:w-20 sm:h-26 rounded-xl overflow-hidden border-2 border-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.3)] bg-[#0A131A]">
                            <img 
                              src="/assets/aistudio/farmacann_andre_DJDFzOwObgC_0f5018fa.jpg" 
                              alt="André Vilela - Farmacêutico Clínico" 
                              className="w-full h-full object-cover object-[18%_16%] scale-125 group-hover:scale-130 transition-transform duration-500"
                            />
                          </div>
                          <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-cyan-400 rounded-full border-2 border-black flex items-center justify-center shadow-[0_0_8px_rgba(34,211,238,0.8)]">
                            <span className="w-1 h-1 rounded-full bg-black" />
                          </span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <span className="text-[9px] font-black uppercase tracking-wider text-cyan-300 block mb-0.5">
                            Farmacêutico Clínico
                          </span>
                          <h4 className="text-white font-bold text-sm leading-tight truncate">
                            André Vilela
                          </h4>
                          <p className="text-[10px] text-white/75 font-mono font-semibold mt-0.5">
                            CRF-SP 126082
                          </p>
                          <p className="text-[9px] text-cyan-300 font-bold mt-1.5 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 inline-block animate-pulse" />
                            Farmácia Clínica
                          </p>
                        </div>
                      </div>

                      {/* 4. Wilian Dalenogare Pereira — Engenheiro Agrônomo */}
                      <div className="flex items-center gap-3 bg-gradient-to-r from-[#0F231B] to-[#081510] border border-emerald-400/50 rounded-2xl p-2.5 w-[240px] sm:w-[260px] shrink-0 shadow-lg relative overflow-hidden group">
                        <div className="relative shrink-0">
                          <div className="w-18 h-24 sm:w-20 sm:h-26 rounded-xl overflow-hidden border-2 border-emerald-400 shadow-[0_0_15px_rgba(52,211,153,0.3)] bg-gradient-to-b from-slate-200 to-slate-300">
                            <img 
                              src="/assets/aistudio/Homem_de_camisa_branca_e__culos_escuros_fbd9aad1.png" 
                              alt="Wilian Dalenogare Pereira - Engenheiro Agrônomo" 
                              className="w-full h-full object-cover object-top scale-105 group-hover:scale-110 transition-transform duration-500"
                            />
                          </div>
                          <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-emerald-400 rounded-full border-2 border-black flex items-center justify-center shadow-[0_0_8px_rgba(52,211,153,0.8)]">
                            <span className="w-1 h-1 rounded-full bg-black" />
                          </span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <span className="text-[9px] font-black uppercase tracking-wider text-emerald-300 block mb-0.5">
                            Engenheiro Agrônomo
                          </span>
                          <h4 className="text-white font-bold text-sm leading-tight truncate">
                            Wilian Dalenogare
                          </h4>
                          <p className="text-[10px] text-white/75 font-mono font-semibold mt-0.5">
                            CREA-BA 052193520-2
                          </p>
                          <p className="text-[9px] text-emerald-300 font-bold mt-1.5 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block animate-pulse" />
                            Laudo Técnico • ART
                          </p>
                        </div>
                      </div>
                    </React.Fragment>
                  ))}
                </motion.div>
              </div>
            </motion.div>

            {/* Headline */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="mb-6 shrink-0"
            >
              <span className="text-[10px] font-extrabold uppercase tracking-[0.25em] text-mecura-neon block mb-1">
                Jornada Descomplicada
              </span>
              <h2 className="text-3xl sm:text-4xl font-sans font-extrabold text-white leading-tight tracking-tight">
                Seu atendimento em <span className="text-mecura-neon">4 passos simples</span>
              </h2>
            </motion.div>

            {/* Step Cards Horizontal Carousel */}
            <div className="flex gap-3.5 overflow-x-auto pb-4 pt-1 snap-x snap-mandatory hide-scrollbar -mx-5 px-5 shrink-0">
              {[
                { icon: Activity, title: '01. Triagem Inicial', desc: 'Organize seu histórico e objetivos de saúde de forma rápida, sigilosa e guiada.', active: true, step: '01' },
                { icon: MessageSquare, title: '02. Teleconsulta', desc: 'Realize avaliação clínica individual com médico (CRM) ou psicólogo (CRP) habilitado.', active: false, step: '02' },
                { icon: FileText, title: '03. Conduta Clínica', desc: 'Havendo indicação técnica, receba orientações e documentos assinados com ICP-Brasil.', active: false, step: '03' },
                { icon: Package, title: '04. Acompanhamento', desc: 'Evolução contínua no seu prontuário com total autonomia e liberdade de escolha.', active: false, step: '04' }
              ].map((item, idx) => (
                <motion.div 
                  key={idx}
                  initial={{ opacity: 0, scale: 0.96, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ delay: 0.2 + (idx * 0.08), duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                  className={`flex-shrink-0 w-[260px] sm:w-[280px] backdrop-blur-xl border rounded-2xl p-5 relative snap-start flex flex-col justify-between overflow-hidden ${
                    item.active 
                      ? 'bg-gradient-to-br from-[#1B1B2C] via-[#141422] to-[#0A0A10] border-mecura-neon/40 shadow-[0_12px_35px_rgba(0,0,0,0.5),0_0_20px_rgba(166,255,0,0.1)]' 
                      : 'bg-gradient-to-br from-[#141420] to-[#0C0C14] border-white/10 shadow-lg'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-5 relative z-10">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
                        item.active 
                          ? 'bg-mecura-neon/15 border border-mecura-neon/40 text-mecura-neon shadow-[0_0_15px_rgba(166,255,0,0.2)]' 
                          : 'bg-white/5 border border-white/10 text-mecura-silver'
                      }`}>
                        <item.icon strokeWidth={2} className="w-5 h-5" />
                      </div>
                      
                      {/* Zero-Pill Editorial Number */}
                      <span className={`text-xl font-black font-mono tracking-tighter ${
                        item.active ? 'text-mecura-neon' : 'text-white/30'
                      }`}>
                        {item.step}
                      </span>
                    </div>

                    <h4 className="font-bold text-lg text-white mb-2 tracking-tight leading-snug">
                      {item.title}
                    </h4>
                    <p className="text-xs text-mecura-silver leading-relaxed font-normal">
                      {item.desc}
                    </p>
                  </div>

                  <div className="pt-4 mt-4 border-t border-white/5 flex items-center justify-between text-[10px] text-mecura-silver">
                    <span>Etapa {idx + 1} de 4</span>
                    <span className={item.active ? 'text-mecura-neon font-bold' : 'text-white/40'}>
                      {item.active ? 'Comece Agora →' : 'Próximo'}
                    </span>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Carousel Step Indicators */}
            <div className="flex items-center justify-center gap-1.5 pt-2 pb-3 shrink-0">
              {[0, 1, 2, 3].map((i) => (
                <div 
                  key={i} 
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    i === 0 ? 'w-6 bg-mecura-neon' : 'w-1.5 bg-white/20'
                  }`} 
                />
              ))}
            </div>

            {/* Strategic Quick-Access Tools in Step 2 */}
            <div className="mt-1 shrink-0">
              <span className="text-[10px] font-bold text-mecura-silver uppercase tracking-widest block mb-2">
                Escalas Clínicas Validadas (OMS / Cambridge) & HC
              </span>
              <div className="grid grid-cols-3 gap-2">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04, y: -2 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => handleOpenTool('tdah')}
                  className="p-2.5 rounded-xl bg-[#131B2E]/90 border border-sky-400/30 hover:border-sky-400 text-left transition-all flex items-center gap-2 cursor-pointer shadow-sm hover:shadow-[0_0_15px_rgba(56,189,248,0.25)]"
                >
                  <Brain className="w-4 h-4 text-sky-400 shrink-0" />
                  <span className="text-[11px] font-bold text-white truncate">TDAH · ASRS-18</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04, y: -2 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => handleOpenTool('autism')}
                  className="p-2.5 rounded-xl bg-[#1F1430]/90 border border-purple-400/30 hover:border-purple-400 text-left transition-all flex items-center gap-2 cursor-pointer shadow-sm hover:shadow-[0_0_15px_rgba(192,132,252,0.25)]"
                >
                  <Activity className="w-4 h-4 text-purple-400 shrink-0" />
                  <span className="text-[11px] font-bold text-white truncate">TEA · AQ-10</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04, y: -2 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => handleOpenTool('hc')}
                  className="p-2.5 rounded-xl bg-[#13261A]/90 border border-mecura-neon/35 hover:border-mecura-neon text-left transition-all flex items-center gap-2 cursor-pointer shadow-sm hover:shadow-[0_0_15px_rgba(166,255,0,0.25)]"
                >
                  <Sprout className="w-4 h-4 text-mecura-neon shrink-0" />
                  <span className="text-[11px] font-bold text-white truncate">Plantas HC</span>
                </motion.button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fixed Footer Button */}
      <motion.div 
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="absolute bottom-0 left-0 right-0 p-4 sm:p-6 z-40 bg-gradient-to-t from-black/90 via-black/45 to-transparent pt-4 pb-3 sm:pb-5 flex flex-col gap-2 backdrop-blur-[0.5px]"
      >
        <Button 
          className="w-full h-14 text-base sm:text-lg font-black shadow-[0_10px_35px_rgba(166,255,0,0.5)] hover:shadow-[0_15px_45px_rgba(166,255,0,0.7)] hover:scale-[1.01] active:scale-[0.99] transition-all duration-300 rounded-2xl group relative overflow-hidden bg-gradient-to-r from-[#A6FF00] via-[#86FF00] to-[#A6FF00] text-[#0A0A0F] border border-[#CFFF5A] cursor-pointer" 
          onClick={handleNext}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent -translate-x-full group-hover:animate-[shimmer_1.5s_infinite]" />
          <span className="relative z-10 flex items-center justify-center gap-2">
            {step === 1 ? 'Iniciar Minha Jornada' : 'Começar Avaliação'}
            <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </span>
        </Button>
        
        {hasCompletedOnboarding && step === 1 && (
          <Button 
            variant="outline"
            className="w-full h-12 text-sm font-bold border-white/10 text-white hover:bg-white/5 transition-all duration-300 rounded-xl bg-[#161622]/60 backdrop-blur-md" 
            onClick={() => navigate('/dashboard')}
          >
            <User className="w-4 h-4 mr-2 text-mecura-neon" />
            Acessar Área do Paciente
          </Button>
        )}

        <p className="text-[10px] text-center text-[#8A8A9E]/80 font-sans tracking-wide">
          {INSTITUTIONAL_INFO.companyName} <span className="text-white/30">·</span> CNPJ {INSTITUTIONAL_INFO.cnpj} <span className="text-white/30">·</span>{' '}
          <button 
            type="button" 
            onClick={() => navigate('/legal')} 
            className="text-[#8A8A9E] hover:text-white underline cursor-pointer"
          >
            Termos & Privacidade (LGPD)
          </button>
        </p>
      </motion.div>

      {/* Strategic Interactive Tools Modal (TDAH, Autismo, Calculadora HC) */}
      <StrategicToolsModal
        isOpen={strategicToolOpen}
        initialTool={selectedTool}
        onClose={() => setStrategicToolOpen(false)}
      />

      {/* Professional Login Modal */}
      <AnimatePresence>
        {showProfessionalModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="bg-[#060D08] border border-white/10 rounded-[32px] p-6 sm:p-8 w-full max-w-md relative shadow-2xl"
            >
              <button 
                onClick={() => setShowProfessionalModal(false)}
                className="absolute top-6 right-6 text-[#8A8A9E] hover:text-white transition-colors bg-white/5 w-10 h-10 rounded-full flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>

              <h2 className="text-3xl font-serif font-bold text-white mb-7 text-center tracking-tight">
                Acesso <span className="text-mecura-neon italic font-light">Restrito</span>
              </h2>

              {!loginType ? (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setLoginType('admin')}
                    className="flex flex-col items-center justify-center gap-3 bg-[#0A0A0F] border border-white/5 rounded-2xl p-4 sm:p-5 hover:border-mecura-neon/30 hover:bg-mecura-neon/5 transition-all duration-300 group shadow-lg cursor-pointer"
                  >
                    <div className="w-12 h-12 rounded-full bg-[#161622] border border-white/5 flex items-center justify-center group-hover:scale-110 transition-transform duration-300 shadow-inner">
                      <Settings className="w-5 h-5 text-mecura-neon" />
                    </div>
                    <span className="text-white font-medium text-xs sm:text-sm tracking-wide text-center leading-tight">Administração</span>
                  </button>

                  <button
                    onClick={() => setLoginType('doctor')}
                    className="flex flex-col items-center justify-center gap-3 bg-[#0A0A0F] border border-white/5 rounded-2xl p-4 sm:p-5 hover:border-mecura-neon/30 hover:bg-mecura-neon/5 transition-all duration-300 group shadow-lg cursor-pointer"
                  >
                    <div className="w-12 h-12 rounded-full bg-[#161622] border border-white/5 flex items-center justify-center group-hover:scale-110 transition-transform duration-300 shadow-inner">
                      <Stethoscope className="w-5 h-5 text-mecura-neon" />
                    </div>
                    <span className="text-white font-medium text-xs sm:text-sm tracking-wide text-center leading-tight">Área Médica</span>
                  </button>

                  <button
                    onClick={() => setLoginType('psychologist')}
                    className="flex flex-col items-center justify-center gap-3 bg-[#0A0A0F] border border-purple-500/20 rounded-2xl p-4 sm:p-5 hover:border-purple-400/40 hover:bg-purple-500/10 transition-all duration-300 group shadow-lg cursor-pointer"
                  >
                    <div className="w-12 h-12 rounded-full bg-[#161622] border border-purple-500/30 flex items-center justify-center group-hover:scale-110 transition-transform duration-300 shadow-inner">
                      <Brain className="w-5 h-5 text-purple-400" />
                    </div>
                    <span className="text-white font-medium text-xs sm:text-sm tracking-wide text-center leading-tight">Área do Psicólogo</span>
                  </button>

                  <button
                    onClick={() => {
                      setShowProfessionalModal(false);
                      navigate('/parceiro');
                    }}
                    className="flex flex-col items-center justify-center gap-3 bg-[#0A0A0F] border border-emerald-500/20 rounded-2xl p-4 sm:p-5 hover:border-emerald-400/40 hover:bg-emerald-500/10 transition-all duration-300 group shadow-lg cursor-pointer"
                  >
                    <div className="w-12 h-12 rounded-full bg-[#161622] border border-emerald-500/30 flex items-center justify-center group-hover:scale-110 transition-transform duration-300 shadow-inner">
                      <Ticket className="w-5 h-5 text-emerald-400" />
                    </div>
                    <span className="text-white font-medium text-xs sm:text-sm tracking-wide text-center leading-tight">Área do Parceiro</span>
                  </button>
                </div>
              ) : (
                <motion.div 
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="space-y-5"
                >
                  <div className="flex items-center gap-3 mb-8">
                    <button 
                      onClick={() => {
                        setLoginType(null);
                        setPassword('');
                        setLoginError('');
                      }}
                      className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-[#8A8A9E] hover:text-white transition-colors"
                    >
                      <ChevronLeft className="w-5 h-5 pr-0.5" />
                    </button>
                    <h3 className="text-xl font-medium text-white tracking-wide">
                      {loginType === 'admin' 
                        ? 'Administrador' 
                        : (loginType === 'psychologist' ? 'Psicólogo • Marco Antônio' : 'Médico • Dr. Guilherme')}
                    </h3>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#8A8A9E] mb-3 tracking-wide uppercase">
                      Senha de Acesso
                    </label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
                      className="w-full bg-[#0A0A0F] border border-white/10 rounded-2xl px-5 py-4 text-white text-lg focus:outline-none focus:border-mecura-neon/50 transition-colors shadow-inner"
                      placeholder="••••••••"
                      autoFocus
                    />
                    {loginError && (
                      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-red-400 text-sm mt-3 font-medium">{loginError}</motion.p>
                    )}
                  </div>

                  <Button 
                    className="w-full h-14 mt-6 text-lg rounded-xl bg-white text-black hover:bg-white/90"
                    onClick={handleLogin}
                    disabled={!password}
                  >
                    Entrar no Sistema
                  </Button>
                </motion.div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

