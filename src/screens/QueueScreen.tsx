import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '../store/useStore';
import { Hexagon, Bell, CheckCircle2, Phone, Edit2, Sparkles, Zap, LayoutDashboard, ChevronLeft, ChevronRight, FileText, MessageSquare } from 'lucide-react';
import { requestNotificationPermission } from '../utils/notifications';
import { auth, db } from '../firebase';
import { doc, onSnapshot } from 'firebase/firestore';

const WhatsAppIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.007c.106.005.249-.04.39.299.144.347.491 1.2.534 1.287.043.087.072.188.014.303-.058.116-.087.188-.173.289l-.26.303c-.087.087-.177.182-.076.355.101.173.45 1.085 1.276 1.821.65.579 1.199.759 1.372.845.173.086.274.072.375-.044.101-.116.433-.505.549-.679.116-.173.231-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.043.073.043.419-.101.824z" />
  </svg>
);

export function QueueScreen() {
  const navigate = useNavigate();
  const { 
    pagamento_consulta, 
    consultationActive, 
    isConsultationFinished,
    inQueue,
    subscribeToQueue,
    joinQueue,
    userPhone,
    setUserPhone,
    userName,
    pagamento_premium,
    selectedOffer,
    patientId,
    queue
  } = useStore();
  
  // Find if current user has an entry in Firestore queue
  const currentUserId = auth.currentUser?.uid || patientId || (typeof window !== 'undefined' ? localStorage.getItem('mecura_patientId') : '') || '';
  
  // Look for current user's entry: prioritize exact UID match, then real email match
  const myQueueEntry = (() => {
    if (currentUserId) {
      const byId = queue.find(p => p.id === currentUserId);
      if (byId) return byId;
    }
    const rawEmail = (auth.currentUser?.email || useStore.getState().userEmail || '').trim().toLowerCase();
    const isRealEmail = !!(rawEmail && !rawEmail.includes('sem-email') && rawEmail !== 'paciente@mecura.com' && rawEmail !== 'paciente@mercura.com' && rawEmail !== 'paciente.consulta@mecura.com');
    if (isRealEmail) {
      const emailMatches = queue.filter(p => p.email && p.email.trim().toLowerCase() === rawEmail);
      const activeByEmail = emailMatches.find(p => p.status === 'waiting' || p.status === 'in-consultation');
      if (activeByEmail) return activeByEmail;
      if (emailMatches[0]) return emailMatches[0];
    }
    if (!auth.currentUser?.uid) {
      const cleanPhone = (userPhone || '').replace(/\D/g, '');
      if (cleanPhone && cleanPhone.length >= 8) {
        const matches = queue.filter(p => p.phone && p.phone.replace(/\D/g, '') === cleanPhone);
        const activeMatch = matches.find(p => p.status === 'waiting' || p.status === 'in-consultation');
        if (activeMatch) return activeMatch;
        return matches[0];
      }
    }
    return undefined;
  })();

  const isVip = !!(
    pagamento_premium || 
    selectedOffer === 'premium' || 
    selectedOffer === 'complete' ||
    myQueueEntry?.isPremium || 
    myQueueEntry?.plan === 'premium' || 
    myQueueEntry?.plan === 'complete' ||
    (typeof window !== 'undefined' && (localStorage.getItem('mecura_premium') === 'true' || localStorage.getItem('last_offer') === 'premium' || localStorage.getItem('last_offer') === 'complete'))
  );

  const isPsicoQueue = !!(
    myQueueEntry?.queueType === 'psychologist' ||
    myQueueEntry?.plan === 'psychologist' ||
    selectedOffer === 'psychologist' ||
    (typeof window !== 'undefined' && localStorage.getItem('last_offer') === 'psychologist')
  );

  // Real queue position computed strictly from active waiting entries in Firestore
  const sameQueueWaiting = queue
    .filter((p) => {
      if (p.status !== 'waiting') return false;
      const pIsPsico = p.queueType === 'psychologist' || p.plan === 'psychologist';
      return isPsicoQueue ? pIsPsico : !pIsPsico;
    })
    .sort((a, b) => {
      const ta = a.joinedAt ? new Date(a.joinedAt).getTime() : 0;
      const tb = b.joinedAt ? new Date(b.joinedAt).getTime() : 0;
      return ta - tb;
    });

  const realPositionIndex = myQueueEntry
    ? sameQueueWaiting.findIndex((p) => p.id === myQueueEntry.id)
    : -1;
  const realPosition = realPositionIndex >= 0 ? realPositionIndex + 1 : null;

  const [isEditingPhone, setIsEditingPhone] = useState<boolean>(false);
  const [phoneInput, setPhoneInput] = useState<string>(userPhone || '');

  useEffect(() => {
    const unsubscribe = subscribeToQueue();
    requestNotificationPermission();
    return () => unsubscribe();
  }, [subscribeToQueue]);

  // Payment guard: Unpaid users or already-finished consultations cannot wait in queue without a new payment
  useEffect(() => {
    const approvedAtRaw = typeof window !== 'undefined' ? Number(localStorage.getItem('mecura_payment_approved_at') || 0) : 0;
    const isRecentlyApproved = approvedAtRaw > 0 && (Date.now() - approvedAtRaw) < 600000;
    const isEntryActiveOrWaiting = !!(myQueueEntry && (myQueueEntry.status === 'waiting' || myQueueEntry.status === 'in-consultation'));

    if (!isRecentlyApproved && !isEntryActiveOrWaiting && (isConsultationFinished || myQueueEntry?.status === 'finished')) {
      navigate('/dashboard');
      return;
    }

    // Safeguard: if patient just paid and arrived at /queue, ensure they are actively in the waiting queue
    if (isRecentlyApproved && (!myQueueEntry || myQueueEntry.status === 'finished')) {
      const st = useStore.getState();
      const uid = currentUserId || st.patientId || (typeof window !== 'undefined' ? localStorage.getItem('mecura_patientId') : '') || ('paciente_' + Date.now());
      const syncKey = `mecura_queue_synced_${approvedAtRaw}`;
      if (typeof window !== 'undefined' && !sessionStorage.getItem(syncKey)) {
        sessionStorage.setItem(syncKey, 'true');
        const activePlan = (st.selectedOffer || (typeof window !== 'undefined' ? localStorage.getItem('last_offer') : null) || 'basic') as 'basic' | 'premium' | 'psychologist' | 'complete';
        const isPremPlan = activePlan === 'premium' || activePlan === 'complete' || st.pagamento_premium;
        const qType = activePlan === 'psychologist' ? 'psychologist' : 'doctor';
        st.joinQueue({
          id: uid,
          patientName: st.userName || (typeof window !== 'undefined' ? localStorage.getItem('mecura_patient_name') : '') || 'Paciente',
          email: auth.currentUser?.email || st.userEmail || '',
          phone: st.userPhone || '',
          cpf: st.userCpf || '',
          birthDate: st.userBirthDate || '',
          answers: st.answers || {},
          isPremium: isPremPlan,
          plan: activePlan,
          queueType: qType,
          allowDualChat: activePlan === 'complete',
          selectedOffer: activePlan,
          freshPayment: true,
          pagamento_consulta: true,
          pagamento_premium: isPremPlan,
          hasPaid: true,
          isPaid: true
        } as any).catch(() => {});
      }
    }

    const hasLocalPayment = typeof window !== 'undefined' && (
      localStorage.getItem('mecura_pagamento') === 'true' || isRecentlyApproved
    );
    const hasQueuePayment = !!(
      isEntryActiveOrWaiting && (myQueueEntry as any)?.pagamento_consulta !== false
    );

    if (!pagamento_consulta) {
      if (hasLocalPayment || hasQueuePayment) {
        useStore.setState({ 
          pagamento_consulta: true, 
          inQueue: true,
          isConsultationFinished: false 
        });
      } else if (currentUserId) {
        fetch('/api/verify-patient-payment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ patientId: currentUserId, email: auth.currentUser?.email || useStore.getState().userEmail || '' })
        })
          .then(r => r.ok ? r.json() : null)
          .then(vData => {
            if (vData && (vData.paid || vData.hasActivePaidConsultation) && (vData.status === 'waiting' || vData.status === 'in-consultation')) {
              if (typeof window !== 'undefined') {
                localStorage.setItem('mecura_pagamento', 'true');
                localStorage.removeItem('mecura_consultation_finished');
              }
              useStore.setState({
                pagamento_consulta: true,
                inQueue: vData.status === 'waiting',
                consultationActive: vData.status === 'in-consultation',
                isConsultationFinished: false
              });
              if (vData.status === 'in-consultation') navigate('/chat');
            } else {
              navigate('/checkout');
            }
          })
          .catch(() => navigate('/checkout'));
      } else {
        navigate('/checkout');
      }
    }
  }, [pagamento_consulta, isConsultationFinished, myQueueEntry, currentUserId, navigate]);

  // Direct listener to the user's specific queue & user document for instant real-time response
  useEffect(() => {
    if (!currentUserId) return;

    let queueDocStatus: string | null = myQueueEntry?.status || null;
    let hasTriggeredDoctorCall = false;

    const handleDoctorCall = () => {
      if (hasTriggeredDoctorCall) return;
      hasTriggeredDoctorCall = true;
      useStore.setState({
        consultationActive: true,
        inQueue: false,
        isConsultationFinished: false,
        activeConsultationId: currentUserId,
        pagamento_consulta: true
      });
      if (typeof window !== 'undefined') {
        localStorage.setItem('mecura_consultation_active', 'true');
        localStorage.setItem('mecura_pagamento', 'true');
      }
      navigate('/chat');
    };

    const unsubQueueDoc = onSnapshot(doc(db, 'queue', currentUserId), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        queueDocStatus = data.status || null;
        if (data.status === 'in-consultation' || (data.isAlerted && data.status !== 'finished')) {
          handleDoctorCall();
        } else if (data.status === 'finished') {
          useStore.setState({ inQueue: false, isConsultationFinished: true, consultationActive: false, pagamento_consulta: false });
          if (typeof window !== 'undefined') {
            localStorage.removeItem('mecura_pagamento');
            localStorage.removeItem('mecura_consultation_active');
            localStorage.setItem('mecura_consultation_finished', 'true');
          }
          navigate('/dashboard');
        }
      }
    });

    const unsubUserDoc = onSnapshot(doc(db, 'users', currentUserId), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        const approvedAtRaw = typeof window !== 'undefined' ? Number(localStorage.getItem('mecura_payment_approved_at') || 0) : 0;
        const isRecentlyApproved = approvedAtRaw > 0 && (Date.now() - approvedAtRaw) < 600000;
        const isQueueActive = queueDocStatus === 'waiting' || queueDocStatus === 'in-consultation' || myQueueEntry?.status === 'waiting' || myQueueEntry?.status === 'in-consultation';
        const hasLocalPaid = useStore.getState().pagamento_consulta === true || (typeof window !== 'undefined' && localStorage.getItem('mecura_pagamento') === 'true');

        const isFinished = !isRecentlyApproved && !isQueueActive && (data.consultationStatus === 'finished' || data.isConsultationFinished === true);
        const hasValidPayment = isRecentlyApproved || isQueueActive || hasLocalPaid || (!isFinished && !!(
          data.pagamento_consulta === true || 
          data.hasPaid === true || 
          data.isPaid === true || 
          data.bypassedPayment === true ||
          data.inQueue === true ||
          data.consultationStatus === 'waiting' ||
          data.consultationStatus === 'in-consultation'
        ));

        if (isFinished) {
          useStore.setState({ inQueue: false, isConsultationFinished: true, pagamento_consulta: false });
          if (typeof window !== 'undefined') {
            localStorage.removeItem('mecura_pagamento');
            localStorage.setItem('mecura_consultation_finished', 'true');
          }
          navigate('/dashboard');
          return;
        }

        if (!hasValidPayment) {
          fetch('/api/verify-patient-payment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ patientId: currentUserId, email: data.email || auth.currentUser?.email || useStore.getState().userEmail || '' })
          })
            .then(r => r.ok ? r.json() : null)
            .then(vData => {
              if (vData && (vData.paid || vData.hasActivePaidConsultation) && (vData.status === 'waiting' || vData.status === 'in-consultation')) {
                if (typeof window !== 'undefined') {
                  localStorage.setItem('mecura_pagamento', 'true');
                }
                useStore.setState({ pagamento_consulta: true, inQueue: vData.status === 'waiting', isConsultationFinished: false });
              } else {
                console.warn('[QUEUE] Paciente sem pagamento confirmado para nova consulta. Redirecionando para checkout...');
                useStore.getState().setPagamentoConsulta(false);
                useStore.setState({ inQueue: false });
                if (typeof window !== 'undefined') {
                  localStorage.removeItem('mecura_pagamento');
                  localStorage.removeItem('mecura_consultation_active');
                }
                navigate('/checkout');
              }
            })
            .catch(() => {
              navigate('/checkout');
            });
          return;
        }

        if (data.consultationStatus === 'in-consultation' || data.consultationActive === true) {
          handleDoctorCall();
        }
      }
    });

    return () => {
      unsubQueueDoc();
      unsubUserDoc();
    };
  }, [currentUserId, myQueueEntry?.status, navigate]);

  // Ensure patient is formally registered in queue if they paid and are not yet waiting
  useEffect(() => {
    if (!pagamento_consulta) return;

    // Do NOT re-join if consultation is active or already finished
    if (consultationActive || isConsultationFinished || myQueueEntry?.status === 'finished') return;

    const isCurrentlyWaitingOrActive = myQueueEntry && (myQueueEntry.status === 'waiting' || myQueueEntry.status === 'in-consultation');
    
    if (!isCurrentlyWaitingOrActive) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('mecura_consultation_finished');
        localStorage.removeItem('mecura_consultation_active');
      }
      useStore.setState({ isConsultationFinished: false, consultationActive: false, inQueue: true });

      const st = useStore.getState();
      const pUid = auth.currentUser?.uid || patientId || (typeof window !== 'undefined' ? localStorage.getItem('mecura_patientId') : '') || undefined;
      const storedPatientName = typeof window !== 'undefined' ? localStorage.getItem('mecura_patient_name') : '';
      const pName = (auth.currentUser?.displayName && auth.currentUser.displayName.toLowerCase() !== 'paciente') 
        ? auth.currentUser.displayName 
        : (storedPatientName && storedPatientName.toLowerCase() !== 'paciente')
          ? storedPatientName
          : (userName && userName.toLowerCase() !== 'paciente')
            ? userName
            : undefined;

      const resolvedOffer = (
        myQueueEntry?.plan ||
        (myQueueEntry as any)?.selectedOffer ||
        selectedOffer ||
        (typeof window !== 'undefined' ? localStorage.getItem('last_offer') : null) ||
        (pagamento_premium ? 'premium' : 'basic')
      ) as 'basic' | 'premium' | 'complete' | 'psychologist';
      const isPrem = resolvedOffer === 'premium' || resolvedOffer === 'complete';
      const isPsico = resolvedOffer === 'psychologist';
      const approvedAtRaw = typeof window !== 'undefined' ? Number(localStorage.getItem('mecura_payment_approved_at') || 0) : 0;
      const isFreshPayment = approvedAtRaw > 0 && (Date.now() - approvedAtRaw) < 600000;

      joinQueue({
        id: pUid,
        patientName: pName || 'Paciente',
        email: auth.currentUser?.email || st.userEmail || '',
        phone: userPhone || st.userPhone || '',
        cpf: st.userCpf || '',
        birthDate: st.userBirthDate || '',
        answers: st.answers || {},
        isPremium: isPrem,
        plan: resolvedOffer,
        selectedOffer: resolvedOffer,
        queueType: isPsico ? 'psychologist' : 'doctor',
        freshPayment: isFreshPayment,
        pagamento_consulta: true,
        hasPaid: true,
        isPaid: true
      } as any);
    }
  }, [myQueueEntry?.status, myQueueEntry?.plan, consultationActive, isConsultationFinished, pagamento_consulta, pagamento_premium, selectedOffer, userName, userPhone, patientId, joinQueue]);

  useEffect(() => {
    // If patient has paid, ensure stale finished flags are removed
    if (pagamento_consulta) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('mecura_consultation_finished');
      }
      if (isConsultationFinished) {
        useStore.setState({ isConsultationFinished: false });
      }
    }

    // If patient is waiting in queue, ensure consultationActive is false and remove any stale finished flag
    if (myQueueEntry && myQueueEntry.status === 'waiting') {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('mecura_consultation_finished');
        localStorage.removeItem('mecura_consultation_active');
      }
      if (consultationActive || isConsultationFinished || !inQueue) {
        useStore.setState({ consultationActive: false, inQueue: true, isConsultationFinished: false });
      }
      return;
    }

    // Only transition to chat if the doctor actually called or started consultation
    if (myQueueEntry?.status === 'in-consultation') {
      useStore.setState({
        consultationActive: true,
        inQueue: false,
        isConsultationFinished: false,
        activeConsultationId: currentUserId || myQueueEntry.id,
        pagamento_consulta: true
      });
      if (typeof window !== 'undefined') {
        localStorage.setItem('mecura_consultation_active', 'true');
        localStorage.setItem('mecura_pagamento', 'true');
        localStorage.removeItem('mecura_consultation_finished');
      }
      navigate('/chat');
    }
  }, [myQueueEntry?.status, myQueueEntry?.id, currentUserId, consultationActive, isConsultationFinished, inQueue, pagamento_consulta, navigate]);

  const handleSavePhone = () => {
    if (phoneInput.trim()) {
      setUserPhone(phoneInput.trim());
    }
    setIsEditingPhone(false);
  };

  // A consultation is ONLY finished if the patient has NO active payment and the doctor explicitly concluded it
  const hasActivePayment = pagamento_consulta || (typeof window !== 'undefined' && (
    localStorage.getItem('mecura_pagamento') === 'true' ||
    localStorage.getItem('mecura_premium') === 'true'
  ));

  const isFinished = !hasActivePayment && !consultationActive && myQueueEntry?.status !== 'waiting' && myQueueEntry?.status !== 'in-consultation' && !!(
    (myQueueEntry?.status === 'finished' && !inQueue) ||
    (!myQueueEntry && (isConsultationFinished || (typeof window !== 'undefined' && localStorage.getItem('mecura_consultation_finished') === 'true')))
  );

  return (
    <div className="flex flex-col min-h-full bg-mecura-bg relative overflow-y-auto">
      {/* Background Glow */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="w-96 h-96 bg-mecura-neon/20 rounded-full blur-[100px] animate-pulse" />
      </div>

      <div className="flex-1 flex flex-col items-center justify-start p-4 sm:p-6 z-10 max-w-lg mx-auto w-full">
        {/* Barra Superior de Navegação - Botão Direto para Área do Paciente / Painel */}
        <div className="w-full flex items-center justify-between mb-4 pb-3 border-b border-mecura-elevated/40">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-mecura-surface/90 hover:bg-mecura-surface border border-mecura-elevated text-xs font-bold text-mecura-silver hover:text-white transition-all shadow-sm group cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4 text-mecura-neon group-hover:-translate-x-0.5 transition-transform" />
            <span>Meu Painel</span>
          </button>

          <span className="text-[10px] font-mono uppercase tracking-widest text-mecura-neon/70 font-bold hidden sm:inline-block">
            {isFinished ? 'MECURA • CONSULTA CONCLUÍDA' : 'MECURA • FILA AO VIVO'}
          </span>

          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-mecura-neon/10 hover:bg-mecura-neon/20 border border-mecura-neon/30 text-xs font-bold text-mecura-neon transition-all shadow-[0_0_12px_rgba(166,255,0,0.15)] cursor-pointer"
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            <span>Área do Paciente</span>
          </button>
        </div>

        {/* Finished Consultation Card */}
        {isFinished ? (
          <div className="w-full space-y-6 my-auto py-4">
            <div className="bg-gradient-to-br from-[#121A12] via-[#0E150E] to-[#0A0A0F] border-2 border-emerald-500/40 rounded-[32px] p-6 sm:p-8 text-center space-y-5 shadow-[0_0_50px_rgba(16,185,129,0.2)] relative overflow-hidden">
              <div className="absolute top-0 right-0 w-48 h-48 bg-emerald-500/10 blur-[60px] rounded-full pointer-events-none" />
              
              <div className="w-20 h-20 rounded-full bg-emerald-500/20 border-2 border-emerald-500/40 flex items-center justify-center mx-auto text-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.3)]">
                <CheckCircle2 className="w-10 h-10" />
              </div>

              <div className="space-y-2">
                <span className="px-3.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 inline-block">
                  Atendimento Concluído com Sucesso
                </span>
                <h2 className="text-2xl sm:text-3xl font-serif font-bold text-white leading-tight">
                  Sua consulta médica foi finalizada!
                </h2>
                <p className="text-sm text-mecura-silver max-w-sm mx-auto leading-relaxed">
                  O Dr. Guilherme concluiu o seu atendimento. Seu protocolo terapêutico individualizado, documentos oficiais e farmácia já estão liberados para acesso.
                </p>
              </div>

              <div className="pt-2 flex flex-col gap-3 max-w-sm mx-auto">
                <button
                  type="button"
                  onClick={() => navigate('/protocol')}
                  className="w-full py-4 px-6 bg-gradient-to-r from-mecura-neon to-[#8EE000] text-black font-extrabold text-sm rounded-2xl shadow-[0_0_25px_rgba(166,255,0,0.3)] hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <FileText className="w-4 h-4" />
                  Acessar Meu Protocolo & Receita →
                </button>

                <button
                  type="button"
                  onClick={() => navigate('/pharmacy')}
                  className="w-full py-3.5 px-6 bg-[#161622] hover:bg-[#1C1C2C] border border-white/10 text-white font-bold text-sm rounded-2xl transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4 text-mecura-neon" />
                  Ir para a Farmácia
                </button>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => navigate('/chat')}
                    className="py-3 px-3 bg-white/5 hover:bg-white/10 border border-white/5 text-mecura-silver hover:text-white font-semibold text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Ver Conversa
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard')}
                    className="py-3 px-3 bg-white/5 hover:bg-white/10 border border-white/5 text-mecura-silver hover:text-white font-semibold text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    Meu Painel
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (typeof window !== 'undefined') {
                      localStorage.removeItem('mecura_consultation_finished');
                      localStorage.removeItem('mecura_consultation_active');
                    }
                    useStore.setState({ isConsultationFinished: false, consultationActive: false });
                    navigate('/checkout');
                  }}
                  className="text-[11px] text-mecura-silver/70 hover:text-mecura-neon underline transition-colors pt-2 cursor-pointer"
                >
                  Precisa de uma nova consulta? Clique aqui
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
        {/* Banner de Chamada do Profissional (Médico ou Psicólogo) */}
        {(() => {
          const isPsicoQueue = myQueueEntry?.queueType === 'psychologist' || myQueueEntry?.plan === 'psychologist' || selectedOffer === 'psychologist' || (typeof window !== 'undefined' && localStorage.getItem('last_offer') === 'psychologist');
          const isCalling = myQueueEntry?.status === 'in-consultation' || (myQueueEntry?.isAlerted && myQueueEntry?.status !== 'waiting');

          if (!isCalling) return null;

          return (
            <div className={`w-full mb-6 p-4 rounded-2xl bg-gradient-to-r ${isPsicoQueue ? 'from-purple-900/30 via-indigo-900/20 to-purple-950/20 border-purple-500 shadow-[0_0_35px_rgba(168,85,247,0.35)]' : 'from-mecura-neon/20 via-emerald-500/20 to-mecura-neon/10 border-mecura-neon shadow-[0_0_35px_rgba(166,255,0,0.35)]'} border-2 animate-pulse flex flex-col sm:flex-row items-center justify-between gap-4`}>
              <div className="flex items-center gap-3">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-2xl shrink-0 shadow-lg ${isPsicoQueue ? 'bg-purple-600 text-white shadow-purple-600/50' : 'bg-mecura-neon text-black shadow-[0_0_15px_rgba(166,255,0,0.5)]'}`}>
                  {isPsicoQueue ? '🧠' : '🩺'}
                </div>
                <div className="text-left">
                  <h4 className="text-white font-extrabold text-base leading-snug">
                    {isPsicoQueue ? 'O Psicólogo Marco Antônio está te chamando!' : 'O Dr. Guilherme está te chamando!'}
                  </h4>
                  <p className="text-xs text-mecura-silver">
                    {isPsicoQueue ? 'Sua sessão e avaliação psicológica no chat já foram liberadas.' : 'Sua consulta no chat já foi liberada e está ativa.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  useStore.setState({
                    consultationActive: true,
                    inQueue: false,
                    activeConsultationId: myQueueEntry?.id || currentUserId,
                    pagamento_consulta: true
                  });
                  navigate('/chat');
                }}
                className={`w-full sm:w-auto px-6 py-3 font-extrabold text-sm rounded-xl transition-all hover:scale-105 active:scale-95 shrink-0 cursor-pointer ${isPsicoQueue ? 'bg-purple-500 hover:bg-purple-400 text-white shadow-[0_0_20px_rgba(168,85,247,0.4)]' : 'bg-mecura-neon text-black hover:bg-[#b5ff33] shadow-[0_0_20px_rgba(166,255,0,0.4)]'}`}
              >
                Entrar na Consulta →
              </button>
            </div>
          );
        })()}

        {/* Header da Fila de Atendimento (sem cronômetro ou fixação comercial de tempo) */}
        <div className="text-center mt-2 mb-4 w-full">
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-white mb-1.5">
            {isPsicoQueue ? 'Fila do Psicólogo' : 'Fila de Atendimento'}
          </h1>
          <p className="text-mecura-silver text-xs sm:text-sm max-w-sm mx-auto leading-relaxed">
            {realPosition === 1
              ? (isPsicoQueue
                ? 'Você é o próximo! O Psicólogo Marco Antônio avisará pelo aplicativo e WhatsApp assim que iniciar sua sessão.'
                : 'Você é o próximo! O Dr. Guilherme avisará pelo aplicativo e WhatsApp assim que iniciar sua consulta.')
              : (isPsicoQueue
                ? 'Seu atendimento está confirmado. Cada sessão respeita o cuidado clínico necessário, e você será chamado pelo aplicativo e WhatsApp na sua vez.'
                : 'Seu atendimento está confirmado. Cada consulta respeita a dedicação clínica necessária, e o médico avisará pelo aplicativo e WhatsApp na sua vez.')}
          </p>
        </div>

        {/* Futuristic Scanner Graphic */}
        <div className="relative w-52 h-52 sm:w-60 sm:h-60 flex items-center justify-center my-3 flex-shrink-0">
          {/* Outer Rotating Hexagon */}
          <div className="absolute inset-0 text-mecura-neon/10 animate-spin-slow">
            <Hexagon className="w-full h-full" strokeWidth={0.5} />
          </div>

          {/* Reverse Rotating Dashed Circle */}
          <div className="absolute inset-4 rounded-full border-2 border-dashed border-mecura-neon/20 animate-spin-reverse" />

          {/* Pulsing Inner Circle */}
          <div className={`absolute inset-12 rounded-full border backdrop-blur-sm transition-all duration-700 ${
            realPosition === 1
              ? 'bg-gradient-to-tr from-emerald-500/20 to-mecura-neon/30 border-mecura-neon shadow-[0_0_30px_rgba(166,255,0,0.4)] animate-pulse'
              : 'bg-gradient-to-tr from-mecura-green/10 to-mecura-neon/10 border-mecura-neon/30 animate-pulse'
          }`} />

          {/* Center Content (Real Queue Position) */}
          <div className="relative z-20 flex flex-col items-center justify-center">
            <div className="flex flex-col items-center">
              <AnimatePresence mode="wait">
                <motion.span 
                  key={realPosition ?? 'confirmed'}
                  initial={{ scale: 0.6, opacity: 0, y: -12 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  exit={{ scale: 1.25, opacity: 0, y: 12 }}
                  transition={{ type: "spring", stiffness: 350, damping: 22 }}
                  className={`text-5xl sm:text-6xl font-black tracking-tighter drop-shadow-[0_0_20px_rgba(166,255,0,0.9)] ${
                    realPosition === 1 ? 'text-[#b5ff33] scale-110' : 'text-mecura-neon'
                  }`}
                >
                  {realPosition !== null ? realPosition : '✓'}
                </motion.span>
              </AnimatePresence>

              <span className="text-[11px] font-bold text-mecura-pearl uppercase tracking-widest mt-1 text-center">
                {realPosition === 1 ? 'Você é o próximo!' : realPosition !== null ? 'Sua Posição na Fila' : 'Na Fila de Espera'}
              </span>

              {realPosition === 1 ? (
                <motion.span 
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="mt-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-mecura-neon/20 text-mecura-neon border border-mecura-neon/50 shadow-[0_0_15px_rgba(166,255,0,0.4)] animate-pulse flex items-center gap-1"
                >
                  <Zap className="w-3 h-3 fill-current" /> PREPARANDO SALA
                </motion.span>
              ) : (myQueueEntry?.plan === 'complete' || selectedOffer === 'complete' || (typeof window !== 'undefined' && localStorage.getItem('last_offer') === 'complete')) ? (
                <span className="mt-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-mecura-neon/20 text-mecura-neon border border-mecura-neon/50 shadow-[0_0_12px_rgba(166,255,0,0.3)] tracking-wider flex items-center gap-1">
                  ATENDIMENTO INTEGRADO
                </span>
              ) : isPsicoQueue ? (
                <span className="mt-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-500/20 text-purple-300 border border-purple-400/50 shadow-[0_0_12px_rgba(168,85,247,0.3)] tracking-wider flex items-center gap-1">
                  ATENDIMENTO PSICOLÓGICO
                </span>
              ) : isVip ? (
                <span className="mt-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-mecura-neon/15 text-mecura-neon border border-mecura-neon/40 tracking-wider flex items-center gap-1">
                  ACOMPANHAMENTO CLÍNICO
                </span>
              ) : (
                <span className="mt-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#142A1D] text-[#A6FF00] border border-[#A6FF00]/40 tracking-wider">
                  TELECONSULTA MÉDICA
                </span>
              )}
            </div>
          </div>

          {/* Scanning Line (Only when waiting) */}
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-mecura-neon/80 shadow-[0_0_15px_rgba(166,255,0,1)] z-30 animate-scan" />
        </div>

        {/* Action Area / Instructions & WhatsApp Contact */}
        <div className="w-full max-w-sm mt-3 space-y-3">
          {/* Confirmação de contato via WhatsApp */}
          <div className="bg-[#0D1A12] border border-[#25D366]/35 rounded-2xl p-4 space-y-2.5 shadow-md">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <span className="w-7 h-7 rounded-lg bg-[#25D366]/20 border border-[#25D366]/40 text-[#25D366] flex items-center justify-center shrink-0">
                  <WhatsAppIcon className="w-4 h-4 fill-current" />
                </span>
                <span>Aviso pelo App e WhatsApp</span>
              </div>
              {!isEditingPhone && (
                <button
                  type="button"
                  onClick={() => {
                    setPhoneInput(userPhone || '');
                    setIsEditingPhone(true);
                  }}
                  className="text-[11px] text-[#25D366] hover:underline flex items-center gap-1 font-semibold cursor-pointer"
                >
                  <Edit2 className="w-3 h-3" /> Alterar
                </button>
              )}
            </div>

            {isEditingPhone ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="(DDD) 99999-9999"
                  className="flex-1 bg-black/60 border border-[#25D366]/50 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#25D366]"
                />
                <button
                  type="button"
                  onClick={handleSavePhone}
                  className="bg-[#25D366] hover:bg-[#20ba59] text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-colors shadow-sm cursor-pointer"
                >
                  Salvar
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between bg-black/40 border border-white/10 rounded-xl px-3 py-2">
                <span className="text-xs text-mecura-silver flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#25D366]" />
                  <strong className="text-white font-mono">{userPhone ? userPhone : '(Número não informado)'}</strong>
                </span>
                <span className="text-[10px] text-[#25D366] font-semibold">Ativo</span>
              </div>
            )}

            <p className="text-[11px] text-[#C4D8C7] leading-relaxed">
              Você pode navegar livremente pelo aplicativo. Avisaremos no app e no seu WhatsApp cadastrado assim que o profissional chamar para a consulta.
            </p>
          </div>

          <div className="bg-mecura-surface/50 border border-mecura-elevated rounded-2xl p-4 flex items-start gap-3 shadow-md">
            <div className="w-8 h-8 rounded-full bg-mecura-neon/10 flex items-center justify-center flex-shrink-0 mt-0.5">
              <Bell className="w-4 h-4 text-mecura-neon" />
            </div>
            <p className="text-mecura-silver text-xs sm:text-sm leading-relaxed">
              Atendimento realizado por ordem de fila, respeitando o tempo clínico individual necessário para cada paciente.
            </p>
          </div>

          {/* Botão de Navegação para a Área do Paciente */}
          <div 
            onClick={() => navigate('/dashboard')}
            className="p-4 rounded-2xl bg-[#161622] border border-mecura-elevated hover:border-mecura-neon/50 flex items-center justify-between gap-3 shadow-lg cursor-pointer transition-all duration-300 group hover:bg-[#1C1C2B]"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-mecura-neon/10 border border-mecura-neon/20 flex items-center justify-center text-mecura-neon group-hover:scale-105 transition-transform shrink-0">
                <LayoutDashboard className="w-5 h-5" />
              </div>
              <div className="text-left">
                <h4 className="text-white font-bold text-sm group-hover:text-mecura-neon transition-colors">Acessar Área do Paciente</h4>
                <p className="text-[11px] text-mecura-silver">Ver receitas, histórico e tratamentos</p>
              </div>
            </div>
            <div className="flex items-center gap-1 text-mecura-silver group-hover:text-mecura-neon font-semibold text-xs transition-colors">
              <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </div>
        </>
        )}
      </div>
    </div>
  );
}
