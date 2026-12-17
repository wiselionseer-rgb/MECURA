import { useNavigate, useLocation } from 'react-router-dom';
import { useState, useEffect, useMemo } from 'react';
import { useStore } from '../store/useStore';
import {  useAdminStore } from '../store/useAdminStore';
import {  auth, db } from '../firebase';
import { addDoc, collection, setDoc, doc, getDoc } from 'firebase/firestore';
import {  motion } from 'motion/react';
import {  AdvisorChatWidget } from '../components/AdvisorChatWidget';
import {  ReferralModal } from '../components/ReferralModal';
import {  
  User, 
  ShoppingCart, 
  MessageCircle, 
  Stethoscope, 
  Droplets, 
  History, 
  Gift, 
  FileText,
  ShieldCheck,
  Package,
  Bell,
  ChevronRight,
  ChevronLeft,
  Flame,
  LogOut,
  Rocket,
  CheckCircle2,
  ChevronDown,
  Clock,
  Calendar,
  Leaf,
  Store,
  Sprout,
  GraduationCap,
  Sparkles,
  Globe,
  Star,
  Users,
  ArrowUpRight,
  X,
  Scale,
  Building2,
  Lock
 } from 'lucide-react';
import { LegalInfoModal } from '../components/LegalInfoModal';
import { SouCannabisAssociateManager } from '../components/SouCannabisAssociateManager';
import { INSTITUTIONAL_INFO } from '../data/legalAndPrivacy';
import { calculateServicesTotal, formatServicesSummary } from '../data/servicesCatalog';
import { calculateAffiliateCommission } from '../utils/commissionCalculator';

const containerVariants = {
  hidden: { opacity: 1 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05
    }
  }
};

const itemVariants = {
  hidden: { opacity: 1, y: 0 },
  show: { opacity: 1, y: 0, transition: { type: "spring" as any, stiffness: 300, damping: 24 } }
};

export function DashboardScreen() {

  const navigate = useNavigate();
  const location = useLocation();
  const [videoFailed, setVideoFailed] = useState(false);
  const { 
    userName, selectedOffer, setSelectedOffer, scheduledConsultation, consultationStatus, 
    pagamento_consulta, pagamento_premium, isConsultationFinished, resetConsultation, 
    inQueue, consultationActive, setPagamentoConsulta, setPagamentoPremium, joinQueue, 
    messages, subscribeToMessages, patientId, userPhone, userEmail, userCpf, userBirthDate, answers, queue, subscribeToQueue 
  } = useStore();
  const { pharmacyOrders } = useAdminStore();
  
  // Find current user's queue entry in Firestore
  const currentUserId = auth.currentUser?.uid || patientId || (typeof window !== 'undefined' ? localStorage.getItem('mecura_patientId') : '') || '';
  const rawUserEmail = (auth.currentUser?.email || userEmail || '').trim().toLowerCase();
  const isRealEmail = !!(rawUserEmail && !rawUserEmail.includes('sem-email') && rawUserEmail !== 'paciente@mecura.com' && rawUserEmail !== 'paciente@mercura.com' && rawUserEmail !== 'paciente.consulta@mecura.com');
  const myQueueEntry = queue.find(p => {
    if (currentUserId && p.id === currentUserId) return true;
    const pEmail = (p.email || '').trim().toLowerCase();
    if (isRealEmail && pEmail && pEmail === rawUserEmail) return true;
    if (!auth.currentUser?.uid && userPhone && p.phone && p.phone.replace(/\D/g, '') === userPhone.replace(/\D/g, '') && userPhone.length >= 8) {
      return true;
    }
    return false;
  });

  // Check if admin approved a post-consultation pharmacy order for this patient
  const myApprovedPharmacyOrder = pharmacyOrders.find(o => {
    if (o.status !== 'approved' && o.status !== 'requested') return false;
    if (currentUserId && o.patientId === currentUserId) return true;
    if (isRealEmail && o.patientEmail && o.patientEmail.trim().toLowerCase() === rawUserEmail) return true;
    if (!auth.currentUser?.uid) {
      const cleanCpf = (userCpf || '').replace(/\D/g, '');
      if (cleanCpf.length >= 11 && o.patientCpf && o.patientCpf.replace(/\D/g, '') === cleanCpf) return true;
      const cleanPhone = (userPhone || '').replace(/\D/g, '');
      if (cleanPhone.length >= 8 && o.patientPhone && o.patientPhone.replace(/\D/g, '') === cleanPhone) return true;
    }
    return false;
  });

  const hasPaidConsultation = !!(
    pagamento_consulta ||
    myQueueEntry?.status === 'waiting' ||
    myQueueEntry?.status === 'in-consultation' ||
    (typeof window !== 'undefined' && localStorage.getItem('mecura_pagamento') === 'true')
  );

  const isPsicoQueue = !!(
    myQueueEntry?.queueType === 'psychologist' ||
    myQueueEntry?.plan === 'psychologist' ||
    selectedOffer === 'psychologist' ||
    (typeof window !== 'undefined' && localStorage.getItem('last_offer') === 'psychologist')
  );

  const isDoctorCalling = hasPaidConsultation && (myQueueEntry?.status === 'in-consultation' || consultationActive);
  
  const isWaitingInQueue = hasPaidConsultation && !isDoctorCalling && (
    myQueueEntry?.status === 'waiting' || 
    (inQueue && !consultationActive && myQueueEntry?.status !== 'finished')
  );

  const isFinishedConsultation = !isDoctorCalling && !isWaitingInQueue && myQueueEntry?.status !== 'waiting' && myQueueEntry?.status !== 'in-consultation' && (consultationStatus as string) !== 'awaiting_payment' && (
    myQueueEntry?.status === 'finished' ||
    isConsultationFinished ||
    (typeof window !== 'undefined' && localStorage.getItem('mecura_consultation_finished') === 'true') ||
    (!myQueueEntry && !inQueue && (
      messages.some(m => m.sender === 'doctor' && (
        m.text?.toLowerCase().includes('consulta finalizada') || 
        m.text?.toLowerCase().includes('atendimento finalizado') ||
        m.text?.toLowerCase().includes('consulta foi finalizada')
      ))
    ))
  );

  const canEnterWaitingQueue = hasPaidConsultation && !isFinishedConsultation && myQueueEntry?.status !== 'finished' && !isConsultationFinished;

  // Handle entering queue directly
  const handleEnterQueue = async () => {
    if (!canEnterWaitingQueue) {
      setSelectedOffer('basic');
      navigate('/checkout');
      return;
    }

    const currentUid = auth.currentUser?.uid || patientId || (typeof window !== 'undefined' ? localStorage.getItem('mecura_patientId') : '') || undefined;
    const storedPatientName = typeof window !== 'undefined' ? localStorage.getItem('mecura_patient_name') : '';
    const pName = (auth.currentUser?.displayName && auth.currentUser.displayName.toLowerCase() !== 'paciente') 
      ? auth.currentUser.displayName 
      : (storedPatientName && storedPatientName.toLowerCase() !== 'paciente')
        ? storedPatientName
        : (userName && userName.toLowerCase() !== 'paciente')
          ? userName
          : undefined;

    const resolvedPlan = (selectedOffer || (typeof window !== 'undefined' ? localStorage.getItem('last_offer') : null) || (pagamento_premium ? 'premium' : 'basic')) as 'basic' | 'premium' | 'psychologist' | 'complete';
    const isPrem = resolvedPlan === 'premium' || resolvedPlan === 'complete';
    
    if (typeof window !== 'undefined') {
      localStorage.removeItem('mecura_consultation_finished');
      localStorage.removeItem('mecura_consultation_active');
    }
    useStore.setState({ isConsultationFinished: false, consultationActive: false, inQueue: true });

    const isPsicoOnly = resolvedPlan === 'psychologist';
    const targetQueueType = isPsicoOnly ? 'psychologist' : 'doctor';

    await joinQueue({
      id: currentUid,
      patientName: pName || 'Paciente',
      email: auth.currentUser?.email || userEmail || '',
      phone: userPhone || '',
      cpf: userCpf || '',
      birthDate: userBirthDate || '',
      isPremium: isPrem,
      plan: resolvedPlan,
      queueType: targetQueueType,
      selectedOffer: resolvedPlan
    });
    
    navigate('/queue');
  };

  // Subscribe to live queue changes on dashboard
  useEffect(() => {
    const unsubQueue = subscribeToQueue();
    return () => unsubQueue();
  }, [subscribeToQueue]);

  // Clean stale finished flags if patient is waiting in queue
  useEffect(() => {
    if (isWaitingInQueue || myQueueEntry?.status === 'waiting') {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('mecura_consultation_finished');
        localStorage.removeItem('mecura_consultation_active');
      }
      if (isConsultationFinished) {
        useStore.setState({ isConsultationFinished: false });
      }
    }
  }, [isWaitingInQueue, myQueueEntry?.status, isConsultationFinished]);

  // Patient has actual prescription whenever doctor has issued a prescription/report/product or consultation is finished
  const hasDoctorIssuedDocuments = useMemo(() => {
    return Boolean((myQueueEntry as any)?.prescriptionData?.items?.length) || messages.some(m => 
      m.type === 'prescription' || 
      m.type === 'receita_previa' || 
      (m.type === 'product' && m.productData) ||
      m.type === 'medical_report' ||
      m.type === 'psychomotor_report' ||
      m.type === 'agronomic_report' ||
      m.type === 'psychological_report' ||
      (m.attachment && (m.attachment.docType === 'receita' || m.attachment.name?.toLowerCase().includes('receita')))
    );
  }, [messages, myQueueEntry]);

  const hasActualPrescription = !!myApprovedPharmacyOrder || hasDoctorIssuedDocuments || ((hasPaidConsultation || isFinishedConsultation) && !isWaitingInQueue && !isDoctorCalling && myQueueEntry?.status !== 'waiting' && myQueueEntry?.status !== 'in-consultation' && isFinishedConsultation);

  // Sync messages and user payment status if user is logged in
  useEffect(() => {
    const currentUid = myQueueEntry?.id || auth.currentUser?.uid || patientId || localStorage.getItem('mecura_patientId');
    if (currentUid) {
      const unsub = subscribeToMessages(currentUid);
      // Also check Firestore user document directly for payment persistence, identity, and triage answers restoration
      getDoc(doc(db, 'users', currentUid)).then((snap) => {
        if (snap.exists()) {
          const u = snap.data();
          if (u.name && typeof u.name === 'string' && u.name.trim().toLowerCase() !== 'paciente') {
            useStore.getState().setUserName(u.name.trim());
            if (typeof window !== 'undefined') localStorage.setItem('mecura_patient_name', u.name.trim());
          }
          if (u.email) useStore.getState().setUserEmail(u.email);
          if (u.phone) useStore.getState().setUserPhone(u.phone);
          if (u.cpf) useStore.getState().setUserCpf(u.cpf);
          if (u.birthDate) useStore.getState().setUserBirthDate(u.birthDate);
          if (u.answers && typeof u.answers === 'object') {
            Object.entries(u.answers).forEach(([k, v]) => useStore.getState().setAnswer(k, v));
          }
          if (u.hasCompletedOnboarding) {
            useStore.getState().setHasCompletedOnboarding(true);
          }

          const approvedAtRaw = typeof window !== 'undefined' ? Number(localStorage.getItem('mecura_payment_approved_at') || 0) : 0;
          const isRecentlyApproved = approvedAtRaw > 0 && (Date.now() - approvedAtRaw) < 120000;

          const currentQ = useStore.getState().queue.find(q => q.id === currentUid);
          const isActivelyInQueue = isRecentlyApproved || currentQ?.status === 'waiting' || currentQ?.status === 'in-consultation' || u.inQueue === true || u.consultationStatus === 'waiting' || u.consultationStatus === 'in-consultation';
          const isAwaitingNewPayment = !isActivelyInQueue && (u.consultationStatus === 'awaiting_payment' || u.consultationStatus === 'not_started');
          const isFinishedInDoc = !isActivelyInQueue && !isAwaitingNewPayment && (u.consultationStatus === 'finished' || u.isConsultationFinished === true);

          if (isFinishedInDoc) {
            useStore.setState({ isConsultationFinished: true, inQueue: false, consultationActive: false });
            if (typeof window !== 'undefined') localStorage.setItem('mecura_consultation_finished', 'true');
          }

          if (!isAwaitingNewPayment && !isFinishedInDoc && (isActivelyInQueue || u.pagamento_consulta === true || u.hasPaid === true || u.isPaid === true)) {
            setPagamentoConsulta(true);
            if (typeof window !== 'undefined') localStorage.setItem('mecura_pagamento', 'true');
          } else if (isAwaitingNewPayment || isFinishedInDoc) {
            setPagamentoConsulta(false);
            if (typeof window !== 'undefined') {
              localStorage.removeItem('mecura_pagamento');
              localStorage.removeItem('mecura_consultation_active');
            }
          }
          if (!isAwaitingNewPayment && (u.pagamento_premium === true || u.isPremium === true || u.plan === 'premium' || u.plan === 'complete' || (isRecentlyApproved && typeof window !== 'undefined' && localStorage.getItem('mecura_premium') === 'true'))) {
            setPagamentoPremium(true);
            if (typeof window !== 'undefined') localStorage.setItem('mecura_premium', 'true');
          } else if (isAwaitingNewPayment) {
            setPagamentoPremium(false);
            if (typeof window !== 'undefined') localStorage.removeItem('mecura_premium');
          }
          if (!isAwaitingNewPayment && (u.plan || u.selectedOffer)) {
            const activePlan = u.plan || u.selectedOffer;
            if (activePlan === 'basic' || activePlan === 'premium' || activePlan === 'complete' || activePlan === 'psychologist') {
              setSelectedOffer(activePlan);
              if (typeof window !== 'undefined') localStorage.setItem('last_offer', activePlan);
            }
          }
        }
      }).catch(e => console.warn('Could not check user doc in dashboard:', e));

      // Also verify payment & triage history via backend in case email matches another doc or serverQueue
      fetch('/api/verify-patient-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: currentUid,
          email: auth.currentUser?.email || useStore.getState().userEmail || ''
        })
      })
        .then(r => r.ok ? r.json() : null)
        .then(vData => {
          if (!vData) return;
          const u = vData.userData || vData.queueEntry;
          if (u) {
            if (u.name && typeof u.name === 'string' && u.name.trim().toLowerCase() !== 'paciente' && !useStore.getState().userName) {
              useStore.getState().setUserName(u.name.trim());
            }
            if (u.phone && !useStore.getState().userPhone) useStore.getState().setUserPhone(u.phone);
            if (u.cpf && !useStore.getState().userCpf) useStore.getState().setUserCpf(u.cpf);
            if (u.birthDate && !useStore.getState().userBirthDate) useStore.getState().setUserBirthDate(u.birthDate);
            if (u.answers && typeof u.answers === 'object') {
              Object.entries(u.answers).forEach(([k, v]) => useStore.getState().setAnswer(k, v));
            }
          }
          if ((vData.paid || vData.hasActivePaidConsultation) && (vData.status === 'waiting' || vData.status === 'in-consultation')) {
            setPagamentoConsulta(true);
            if (typeof window !== 'undefined') localStorage.setItem('mecura_pagamento', 'true');
            useStore.setState({
              pagamento_consulta: true,
              inQueue: vData.status === 'waiting',
              consultationActive: vData.status === 'in-consultation',
              isConsultationFinished: false
            });
          }
        })
        .catch(() => {});

      return () => unsub();
    }
  }, [patientId, subscribeToMessages, setPagamentoConsulta, setPagamentoPremium, setSelectedOffer]);
  
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paymentStatus = params.get('payment');
    const status = params.get('status');
    const collectionStatus = params.get('collection_status');
    const paymentId = params.get('payment_id') || params.get('collection_id');

    if (paymentStatus === 'failed' || paymentStatus === 'cancelled') {
      window.history.replaceState({}, '', window.location.pathname);
      return;
    }
    
    if (paymentStatus === 'success' || status === 'approved' || collectionStatus === 'approved' || (paymentId && (status === 'approved' || collectionStatus === 'approved'))) {
      const urlPlan = params.get('plan');
      const validPlans = ['basic', 'premium', 'psychologist', 'complete'];
      const initialOffer = (
        (urlPlan && validPlans.includes(urlPlan) ? urlPlan : null) ||
        (localStorage.getItem('last_offer') && validPlans.includes(localStorage.getItem('last_offer') || '') ? localStorage.getItem('last_offer') : null) ||
        (selectedOffer && validPlans.includes(selectedOffer) ? selectedOffer : null) ||
        'basic'
      ) as 'basic' | 'premium' | 'psychologist' | 'complete';

      const processSuccess = async () => {
        let savedOffer = initialOffer;
        if (paymentId) {
          try {
            const res = await fetch(`/api/payment-status/${paymentId}`);
            const data = await res.json();
            if (data.plan && validPlans.includes(data.plan)) {
              savedOffer = data.plan;
            }
            if (data.status && data.status !== 'approved' && data.status !== 'completed' && data.status !== 'in_process') {
              console.warn("Mercado Pago informou pagamento não aprovado:", data);
            }
          } catch (err) {
            console.error("Falha ao verificar status MP:", err);
          }
        }

        const isPremium = savedOffer === 'premium' || savedOffer === 'complete';
        const allowDualChat = savedOffer === 'complete';
        let savedServiceIds: string[] = [];
        try {
          const rawSaved = localStorage.getItem('mecura_selected_services');
          if (rawSaved) {
            const parsed = JSON.parse(rawSaved);
            if (Array.isArray(parsed)) savedServiceIds = parsed.filter((x): x is string => typeof x === 'string');
          }
        } catch {}
        const dynamicServicesPrice = savedServiceIds.length > 0 ? calculateServicesTotal(savedServiceIds) : 0;
        const planPrice =
          dynamicServicesPrice > 0
            ? dynamicServicesPrice
            : savedOffer === 'complete'
              ? 387.00
              : savedOffer === 'premium'
                ? 249.90
                : savedOffer === 'psychologist'
                  ? 150.00
                  : 49.90;
        const planTitle =
          savedServiceIds.length > 0
            ? formatServicesSummary(savedServiceIds)
            : savedOffer === 'complete'
              ? 'Atendimento Multidisciplinar (Médico + Psicólogo)'
              : savedOffer === 'premium'
                ? 'Serviços Clínicos Mecura'
                : savedOffer === 'psychologist'
                  ? 'Psicólogo + Laudo de Acompanhamento'
                  : 'Consulta Médica Inicial';

        const st = useStore.getState();
        const patientUid = auth.currentUser?.uid || st.patientId || localStorage.getItem('mecura_patientId') || localStorage.getItem('patient_id') || ('paciente_' + Date.now());
        const patientName = auth.currentUser?.displayName || localStorage.getItem('mecura_patient_name') || userName || 'Paciente';
        const patientEmail = auth.currentUser?.email || st.userEmail || '';
        const patientPhone = st.userPhone || '';
        const patientCpf = st.userCpf || '';

        const savedCouponStr = localStorage.getItem('mecura_applied_coupon');
        const referralCodeFallback = localStorage.getItem('mecura_referral_coupon_code');
        const adminCoupons = useAdminStore.getState().coupons;
        const couponToConsume =
          (savedCouponStr ? (() => { try { return JSON.parse(savedCouponStr); } catch { return null; } })() : null) ||
          (referralCodeFallback ? adminCoupons.find(c => c.code.trim().toUpperCase() === referralCodeFallback.trim().toUpperCase()) || null : null);

        const isViaReferralLink =
          localStorage.getItem('mecura_referral_via_link') === 'true' &&
          Boolean(couponToConsume && (!referralCodeFallback || referralCodeFallback.trim().toUpperCase() === couponToConsume.code.trim().toUpperCase()));

        let finalPaidValue = planPrice;
        if (couponToConsume) {
          if (couponToConsume.discountType === 'fixed') {
            finalPaidValue = Math.max(0, planPrice - Number(couponToConsume.discount || 0));
          } else {
            finalPaidValue = Math.round(planPrice * (1 - Number(couponToConsume.discount || 0) / 100) * 100) / 100;
          }
        }
        const commPct = Number(couponToConsume?.commissionPercentage || 0);
        const { commissionValue: commVal } = calculateAffiliateCommission({
          paidPrice: finalPaidValue,
          commissionPercentage: commPct,
          planKey: savedOffer,
          planName: planTitle
        });
        const resolvedPaymentId = String(paymentId || `mp_${savedOffer}_${Date.now()}`);

        setSelectedOffer(savedOffer);
        setPagamentoConsulta(true);
        setPagamentoPremium(isPremium);
        if (typeof window !== 'undefined') {
          localStorage.setItem('mecura_patientId', patientUid);
          localStorage.setItem('mecura_pagamento', 'true');
          localStorage.setItem('mecura_payment_approved_at', Date.now().toString());
          localStorage.setItem('last_offer', savedOffer);
          if (isPremium) {
            localStorage.setItem('mecura_premium', 'true');
          } else {
            localStorage.removeItem('mecura_premium');
          }
          localStorage.removeItem('mecura_consultation_finished');
          localStorage.removeItem('mecura_consultation_active');
        }

        const isPsicoOnly = savedOffer === 'psychologist';
        const targetQueueType = isPsicoOnly ? 'psychologist' : 'doctor';

        try {
          if (patientUid) {
            await setDoc(doc(db, 'users', patientUid), {
              pagamento_consulta: true,
              pagamento_premium: isPremium,
              hasPaid: true,
              isPaid: true,
              plan: savedOffer,
              selectedOffer: savedOffer,
              queueType: targetQueueType,
              allowDualChat,
              isPremium,
              consultationStatus: 'waiting',
              inQueue: true,
              isConsultationFinished: false,
              consultationActive: false,
              lastPaymentDate: new Date().toISOString(),
              ...(couponToConsume ? {
                usedCouponCode: couponToConsume.code,
                affiliateName: couponToConsume.affiliateName || '',
                viaReferralLink: isViaReferralLink
              } : {})
            }, { merge: true });
          }
        } catch (e) {
          console.error("Erro ao atualizar user doc no retorno MP:", e);
        }

        if (/^\d+$/.test(resolvedPaymentId) && finalPaidValue > 0) {
          try {
            await setDoc(doc(db, 'payments', resolvedPaymentId), {
              mpId: resolvedPaymentId,
              type: planTitle,
              grossValue: finalPaidValue,
              originalValue: planPrice,
              plan: savedOffer,
              selectedOffer: savedOffer,
              queueType: targetQueueType,
              allowDualChat,
              isPremium,
              isRealMpPayment: true,
              patientName: patientName || 'Paciente',
              payerName: patientName || 'Paciente',
              patientEmail: patientEmail || '',
              payerEmail: patientEmail || '',
              patientPhone: patientPhone || '',
              patientCpf: patientCpf || '',
              patientId: patientUid || '',
              status: 'approved',
              ...(couponToConsume ? {
                couponCode: couponToConsume.code,
                couponId: couponToConsume.id,
                couponDiscount: couponToConsume.discount,
                affiliateName: couponToConsume.affiliateName || '',
                commissionPercentage: commPct,
                commissionValue: commVal,
                viaReferralLink: isViaReferralLink
              } : {})
            }, { merge: true });
          } catch (e) {
            console.error("Erro ao registrar pagamento em payments:", e);
          }
        }

        await joinQueue({
          id: patientUid,
          patientName: patientName,
          email: patientEmail,
          phone: patientPhone,
          cpf: patientCpf,
          birthDate: st.userBirthDate || '',
          answers: st.answers || {},
          isPremium,
          plan: savedOffer,
          queueType: targetQueueType,
          allowDualChat,
          selectedOffer: savedOffer,
          freshPayment: true,
          pagamento_consulta: true,
          pagamento_premium: isPremium,
          hasPaid: true,
          isPaid: true
        } as any);

        // Consume saved coupon if used
        if (couponToConsume) {
          try {
            const uid = patientUid || 'paciente_' + Date.now().toString(36);
            const uemail = patientEmail || undefined;
            await useAdminStore.getState().useCoupon(couponToConsume.id || couponToConsume.code, uid, uemail, {
              planName: planTitle,
              planKey: savedOffer,
              price: finalPaidValue,
              originalPrice: planPrice,
              discountApplied: Number((planPrice - finalPaidValue).toFixed(2)),
              isPremium,
              userName: patientName,
              userPhone: patientPhone,
              userCpf: patientCpf,
              viaLink: isViaReferralLink,
              paymentId: resolvedPaymentId
            });
            localStorage.removeItem('mecura_applied_coupon');
            localStorage.removeItem('mecura_referral_coupon_code');
            localStorage.removeItem('mecura_referral_via_link');
          } catch (e) {
            console.error("Erro ao consumir cupom no retorno MP:", e);
          }
        }

        // Limpa os parâmetros da URL
        window.history.replaceState({}, '', window.location.pathname);
        
        // Redireciona o paciente direto para a fila após pagar
        navigate('/queue');
      };
      processSuccess();
    }
  }, [pagamento_consulta, setPagamentoConsulta, setPagamentoPremium, setSelectedOffer, joinQueue, navigate, userName]);

  const [showPremiumDetails, setShowPremiumDetails] = useState(false);
  const [activeSchedulers, setActiveSchedulers] = useState(Math.floor(Math.random() * (22 - 8 + 1)) + 8);
  const [timeLeft, setTimeLeft] = useState(900); // 15 minutes in seconds
  const [showReferralModal, setShowReferralModal] = useState(false);
  const [promoModal, setPromoModal] = useState<'hc' | 'consultoria' | null>(null);
  const [showAllHighlightsModal, setShowAllHighlightsModal] = useState(false);
  const [openedFromHighlights, setOpenedFromHighlights] = useState(false);
  const [showLegalModal, setShowLegalModal] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<'conselhos' | 'parecer' | 'privacidade' | 'termos' | 'empresa'>('conselhos');
  const [showSouCannabisModal, setShowSouCannabisModal] = useState(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('soucannabis') === '1';
    }
    return false;
  });

  const openLegalModalWithTab = (tab: 'conselhos' | 'parecer' | 'privacidade' | 'termos' | 'empresa') => {
    setLegalModalTab(tab);
    setShowLegalModal(true);
  };

  useEffect(() => {
    const shouldReturn = 
      sessionStorage.getItem('mecura_return_to_highlights') === 'true' ||
      (location.state as any)?.fromHighlights === true;

    if (shouldReturn) {
      sessionStorage.removeItem('mecura_return_to_highlights');
      setShowAllHighlightsModal(true);
    }
  }, [location]);

  const openHighlightRoute = (path: string) => {
    sessionStorage.setItem('mecura_return_to_highlights', 'true');
    setShowAllHighlightsModal(false);
    navigate(path, { state: { fromHighlights: true } });
  };

  const openPromoFromHighlights = (type: 'hc' | 'consultoria') => {
    setOpenedFromHighlights(true);
    setShowAllHighlightsModal(false);
    setPromoModal(type);
  };

  const handleClosePromoModal = () => {
    setPromoModal(null);
    if (openedFromHighlights) {
      setOpenedFromHighlights(false);
      setShowAllHighlightsModal(true);
    }
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    
    const countInterval = setInterval(() => {
      setActiveSchedulers(prev => {
        const change = Math.random() > 0.5 ? 1 : -1;
        const newValue = prev + change;
        return newValue >= 6 && newValue <= 28 ? newValue : prev;
      });
    }, 5000);
    
    return () => {
      clearInterval(timer);
      clearInterval(countInterval);
    };
  }, []);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex flex-col h-full bg-[#000000] text-mecura-pearl relative pb-20 font-sans overflow-y-auto overflow-x-hidden">
      {/* Header */}
      <header className="flex justify-between items-center px-6 pt-10 pb-6 z-30 sticky top-0 bg-[#000000]/95 backdrop-blur-md border-b border-white/5">
        <div className="flex items-center gap-3">
          <motion.button 
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => navigate('/profile')}
            className="relative group cursor-pointer"
          >
            <div className="w-12 h-12 rounded-[16px] bg-[#12121A] border border-white/10 flex items-center justify-center shadow-sm relative z-10 group-hover:bg-[#1A1A24] transition-colors overflow-hidden">
              <User className="w-5 h-5 text-mecura-neon" />
            </div>
            <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-mecura-neon rounded-full border-[2px] border-[#0A0A0F] flex items-center justify-center z-20">
              <Flame className="w-2.5 h-2.5 text-[#0A0A0F]" />
            </div>
          </motion.button>
          <div className="flex flex-col">
            <span className="text-[11px] text-[#8A8A9E] font-medium">Bem-vindo(a) de volta,</span>
            <span className="text-[15px] font-bold text-white tracking-tight">{userName || 'Paciente'}</span>
          </div>
        </div>
        
        <motion.button 
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={async () => {
            try {
              await auth.signOut();
            } catch (e) {
              console.error("Erro ao deslogar:", e);
            }
            if (typeof window !== 'undefined') {
              localStorage.removeItem('mecura_patientId');
              localStorage.removeItem('patient_id');
              localStorage.removeItem('mecura_pagamento');
              localStorage.removeItem('mecura_premium');
              localStorage.removeItem('mecura_consultation_active');
              localStorage.removeItem('mecura_queue_display_pos');
              localStorage.removeItem('mecura_queue_entered_at');
              localStorage.removeItem('mecura_queue_notified_10m');
            }
            useStore.getState().reset();
            navigate('/');
          }}
          className="w-10 h-10 rounded-full bg-[#12121A] border border-white/5 flex items-center justify-center text-[#8A8A9E] hover:text-white hover:bg-[#1A1A24] transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 ml-0.5" />
        </motion.button>
      </header>

      <motion.div 
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="px-6 mt-6 space-y-8 z-10"
      >
        {/* Hero Section (Status Card) */}
        <section>
          {isDoctorCalling ? (
            <motion.div 
              variants={itemVariants}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              className="relative bg-gradient-to-br from-[#12121A] to-[#0D0D14] border border-mecura-neon/40 rounded-[36px] p-8 overflow-hidden shadow-[0_8px_30px_rgba(166,255,0,0.2)] group cursor-pointer"
              onClick={() => navigate('/chat')}
            >
              <div className="absolute top-0 right-0 w-64 h-64 bg-mecura-neon/10 blur-[80px] rounded-full pointer-events-none" />
              <div className="relative z-10 flex flex-col items-start">
                <div className="inline-flex items-center gap-2 bg-mecura-neon/15 border border-mecura-neon/30 px-3 py-1.5 rounded-full mb-6">
                  <div className="w-2 h-2 rounded-full bg-mecura-neon animate-pulse" />
                  <span className="text-[10px] font-bold text-mecura-neon uppercase tracking-widest">EM ANDAMENTO</span>
                </div>
                
                <h2 className="text-[28px] font-serif font-bold text-white mb-2 leading-[1.15] tracking-tight">
                  {isPsicoQueue ? (
                    <>O Psicólogo Marco Antônio<br/>está aguardando</>
                  ) : (
                    <>O Dr. Guilherme<br/>está aguardando</>
                  )}
                </h2>
                <p className="text-[13px] text-[#8A8A9E] mb-8 leading-relaxed max-w-[220px]">
                  {isPsicoQueue 
                    ? 'Sua sessão psicológica está ativa e o profissional está na sala de chat pronto para te atender.'
                    : 'Sua consulta está ativa e o médico está na sala de chat pronto para te atender.'}
                </p>
                
                <button className="flex items-center justify-center gap-2 text-[#0A0A0F] bg-mecura-neon px-6 py-3.5 rounded-full font-bold text-[13px] hover:shadow-[0_0_20px_rgba(166,255,0,0.3)] transition-all">
                  Entrar na Consulta <ChevronRight className="w-4 h-4 ml-1" />
                </button>
              </div>
            </motion.div>
          ) : isWaitingInQueue ? (
            <motion.div 
              variants={itemVariants}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              className="relative border border-mecura-neon/30 rounded-[36px] p-8 overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.5)] group cursor-pointer bg-[#0A0A0F]"
              onClick={() => navigate('/queue')}
            >
              {/* Background Video */}
              <div className="absolute inset-0 z-0 bg-black">
                <img src="/dashboard-bg-poster.jpg" className="absolute inset-0 w-full h-full object-cover z-0" alt="" />
                {!videoFailed && (
                  <video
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
                    src="/2131-ezgif.com-video-compressor.mp4"
                    className="absolute inset-0 w-full h-full object-cover opacity-100 pointer-events-none z-10"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0F] via-[#0A0A0F]/50 to-transparent z-20 pointer-events-none" />
                <div className="absolute inset-0 bg-gradient-to-b from-[#0A0A0F]/50 to-transparent z-20 pointer-events-none" />
              </div>
              
              <div className="relative z-10 flex flex-col items-start">
                <div className="inline-flex items-center gap-2 bg-mecura-neon/20 border border-mecura-neon/40 backdrop-blur-md px-3 py-1.5 rounded-full mb-6">
                  <div className="w-2 h-2 rounded-full bg-mecura-neon animate-pulse" />
                  <span className="text-[10px] font-bold text-mecura-neon uppercase tracking-widest">FILA DE ESPERA ATIVA</span>
                </div>
                
                <h2 className="text-[28px] font-serif font-bold text-white mb-2 leading-[1.15] tracking-tight">
                  Aguardando<br/>Atendimento
                </h2>
                <p className="text-[13px] text-white/80 mb-8 leading-relaxed max-w-[220px]">
                  {isPsicoQueue
                    ? 'O Psicólogo Marco Antônio te chamará em instantes para iniciar seu atendimento.'
                    : 'O Dr. Guilherme te chamará em instantes para iniciar a consulta.'}
                </p>
                
                <button className="flex items-center justify-center gap-2 text-[#0A0A0F] bg-mecura-neon px-6 py-3.5 rounded-full font-extrabold text-[13px] shadow-[0_0_20px_rgba(166,255,0,0.3)] hover:brightness-110 transition-all">
                  Acompanhar Fila <ChevronRight className="w-4 h-4 ml-1" />
                </button>
              </div>
            </motion.div>
          ) : hasActualPrescription ? (
            <motion.div 
              variants={itemVariants}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              className="relative border border-white/5 rounded-[36px] p-8 overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.5)] group cursor-pointer bg-[#0A0A0F]"
              onClick={() => navigate('/protocol')}
            >
              {/* Background Video */}
              <div className="absolute inset-0 z-0 bg-black">
                <img src="/dashboard-bg-poster.jpg" className="absolute inset-0 w-full h-full object-cover z-0" alt="" />
                {!videoFailed && (
                  <video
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
                    src="/2131-ezgif.com-video-compressor.mp4"
                    className="absolute inset-0 w-full h-full object-cover opacity-100 pointer-events-none z-10"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0F] via-[#0A0A0F]/50 to-transparent z-20 pointer-events-none" />
                <div className="absolute inset-0 bg-gradient-to-b from-[#0A0A0F]/50 to-transparent z-20 pointer-events-none" />
              </div>
              
              <div className="relative z-10 flex flex-col items-start">
                <div className="inline-flex items-center gap-2 bg-mecura-neon/10 border border-mecura-neon/20 px-3 py-1.5 rounded-full mb-6">
                  <div className="w-2 h-2 rounded-full bg-mecura-neon animate-pulse" />
                  <span className="text-[10px] font-bold text-mecura-neon uppercase tracking-widest">PRESCRITA</span>
                </div>
                
                <h2 className="text-[28px] font-serif font-bold text-white mb-2 leading-[1.15] tracking-tight">
                  Sua receita<br/>está pronta!
                </h2>
                <p className="text-[13px] text-[#8A8A9E] mb-8 leading-relaxed max-w-[200px]">
                  Acesse seu laudo, orientações e prescrição médica digital.
                </p>
                
                <button className="flex items-center justify-center gap-2 text-[#0A0A0F] bg-mecura-neon px-6 py-3.5 rounded-full font-bold text-[13px] hover:shadow-[0_0_20px_rgba(166,255,0,0.2)] transition-all">
                  Ver Documentos <ChevronRight className="w-4 h-4 ml-1" />
                </button>
              </div>
            </motion.div>
          ) : canEnterWaitingQueue ? (
            <motion.div 
              variants={itemVariants}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              className="relative bg-gradient-to-br from-[#12121A] to-[#0D0D14] border border-mecura-neon/30 rounded-[36px] p-8 overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.5)] group cursor-pointer"
              onClick={handleEnterQueue}
            >
              <div className="absolute top-0 right-0 w-64 h-64 bg-mecura-neon/10 blur-[80px] rounded-full pointer-events-none" />
              <div className="relative z-10 flex flex-col items-start">
                <div className="inline-flex items-center gap-2 bg-mecura-neon/10 border border-mecura-neon/20 px-3 py-1.5 rounded-full mb-6">
                  <div className="w-2 h-2 rounded-full bg-mecura-neon animate-pulse" />
                  <span className="text-[10px] font-bold text-mecura-neon uppercase tracking-widest">
                    CONSULTA CONFIRMADA
                  </span>
                </div>
                
                <h2 className="text-[28px] font-serif font-bold text-white mb-2 leading-[1.15] tracking-tight">
                  Entrar na Fila<br/>de Atendimento
                </h2>
                <p className="text-[13px] text-[#8A8A9E] mb-8 leading-relaxed max-w-[200px]">
                  Seu pagamento está confirmado. Entre na fila de atendimento para ser chamado pelo médico.
                </p>
                
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    handleEnterQueue();
                  }}
                  className="flex items-center justify-center gap-2 text-[#0A0A0F] bg-mecura-neon px-6 py-3.5 rounded-full font-bold text-[13px] hover:shadow-[0_0_20px_rgba(166,255,0,0.2)] transition-all cursor-pointer"
                >
                  Ir para a Fila <ChevronRight className="w-4 h-4 ml-1" />
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div 
              variants={itemVariants}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              className="relative border border-white/5 rounded-[36px] p-8 overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.5)] group cursor-pointer bg-[#0A0A0F]"
              onClick={() => {
                setSelectedOffer('basic');
                navigate('/checkout');
              }}
            >
              {/* Background Video */}
              <div className="absolute inset-0 z-0 bg-black">
                
                <img src="/dashboard-bg-poster.jpg" className="absolute inset-0 w-full h-full object-cover z-0" alt="" />
                {!videoFailed && (
                  <video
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
                    src="/2131-ezgif.com-video-compressor.mp4"
                    className="absolute inset-0 w-full h-full object-cover opacity-100 pointer-events-none z-10"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0F] via-[#0A0A0F]/50 to-transparent z-20 pointer-events-none" />
                <div className="absolute inset-0 bg-gradient-to-b from-[#0A0A0F]/50 to-transparent z-20 pointer-events-none" />
              </div>

              
              <div className="relative z-10 flex flex-col items-start">
                <div className="inline-flex items-center gap-2 bg-white/5 border border-white/10 px-3 py-1.5 rounded-full mb-6">
                  <div className="w-2 h-2 rounded-full bg-white/40 animate-pulse" />
                  <span className="text-[10px] font-bold text-white/60 uppercase tracking-widest">PENDENTE</span>
                </div>
                
                <h2 className="text-[28px] font-serif font-bold text-white mb-2 leading-[1.15] tracking-tight">
                  Inicie sua<br/>avaliação
                </h2>
                <p className="text-[13px] text-[#8A8A9E] mb-8 leading-relaxed max-w-[200px]">
                  Finalize o pagamento para iniciar sua consulta médica.
                </p>
                
                <button className="flex items-center justify-center gap-2 text-[#0A0A0F] bg-white px-6 py-3.5 rounded-full font-bold text-[13px] hover:bg-gray-200 transition-all">
                  Finalizar Pagamento <ChevronRight className="w-4 h-4 ml-1" />
                </button>
              </div>
              
              
            </motion.div>
          )}
        </section>

        {/* Categories Grid (Quick Services) */}
        <section>
          <div className="flex items-center justify-between mb-4 px-1">
            <h3 className="text-[18px] font-serif font-bold text-white tracking-tight">Serviços Rápidos</h3>
          </div>
          
          <div className="grid grid-cols-4 gap-3">
            {/* Chat / Consultation */}
            <button 
              onClick={() => {
                if (!hasPaidConsultation && !hasActualPrescription && !isFinishedConsultation) {
                  setSelectedOffer('basic');
                  navigate('/checkout');
                  return;
                }
                if (isDoctorCalling) {
                  navigate('/chat');
                  return;
                }
                if (isWaitingInQueue) {
                  navigate('/queue');
                  return;
                }
                if (canEnterWaitingQueue) {
                  handleEnterQueue();
                  return;
                }
                navigate('/chat');
              }} 
              className="flex flex-col items-center gap-2.5 group outline-none cursor-pointer"
            >
              <div className="w-full aspect-square rounded-[22px] bg-[#12121A] border border-white/5 flex items-center justify-center group-hover:bg-[#1A1A24] transition-colors shadow-[0_4px_15px_rgba(0,0,0,0.2)] relative overflow-hidden">
                <MessageCircle className="w-6 h-6 text-[#8A8A9E] group-hover:text-mecura-neon transition-colors relative z-10" />
                <div className="absolute inset-0 bg-mecura-neon/5 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              <span className="text-[11px] text-[#8A8A9E] font-medium group-hover:text-white transition-colors">
                {(isWaitingInQueue || canEnterWaitingQueue) && !isDoctorCalling ? 'Minha Fila' : 'Consulta'}
              </span>
            </button>

            {/* Pharmacy */}
            <button 
              onClick={() => {
                if (!hasPaidConsultation && !hasActualPrescription && !myApprovedPharmacyOrder) {
                  setSelectedOffer('basic');
                  navigate('/checkout');
                  return;
                }
                navigate('/pharmacy');
              }} 
              className="flex flex-col items-center gap-2.5 group outline-none cursor-pointer relative"
            >
              <div className={`w-full aspect-square rounded-[22px] bg-[#12121A] border flex items-center justify-center group-hover:bg-[#1A1A24] transition-colors shadow-[0_4px_15px_rgba(0,0,0,0.2)] relative overflow-hidden ${myApprovedPharmacyOrder?.status === 'approved' ? 'border-mecura-neon/60 shadow-[0_0_20px_rgba(166,255,0,0.2)]' : 'border-white/5'}`}>
                <ShoppingCart className={`w-6 h-6 transition-colors relative z-10 ${myApprovedPharmacyOrder?.status === 'approved' ? 'text-mecura-neon' : 'text-[#8A8A9E] group-hover:text-mecura-neon'}`} />
                <div className="absolute inset-0 bg-mecura-neon/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                {myApprovedPharmacyOrder?.status === 'approved' && (
                  <span className="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full bg-mecura-neon animate-ping" />
                )}
              </div>
              <span className={`text-[11px] font-medium transition-colors ${myApprovedPharmacyOrder?.status === 'approved' ? 'text-mecura-neon font-bold' : 'text-[#8A8A9E] group-hover:text-white'}`}>
                Farmácia
              </span>
            </button>

            {/* Protocol */}
            <button 
              onClick={() => {
                if (!hasPaidConsultation && !hasActualPrescription) {
                  setSelectedOffer('basic');
                  navigate('/checkout');
                  return;
                }
                navigate('/protocol');
              }}
              className="flex flex-col items-center gap-2.5 group outline-none cursor-pointer"
            >
              <div className="w-full aspect-square rounded-[22px] bg-[#12121A] border border-white/5 flex items-center justify-center group-hover:bg-[#1A1A24] transition-colors shadow-[0_4px_15px_rgba(0,0,0,0.2)] relative overflow-hidden">
                <Droplets className="w-6 h-6 text-[#8A8A9E] group-hover:text-mecura-neon transition-colors relative z-10" />
                <div className="absolute inset-0 bg-mecura-neon/5 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              <span className="text-[11px] text-[#8A8A9E] font-medium group-hover:text-white transition-colors">Protocolo</span>
            </button>

            {/* History (always accessible so patient can view triage & consultation history) */}
            <button 
              onClick={() => navigate('/history')} 
              className="flex flex-col items-center gap-2.5 group outline-none cursor-pointer"
            >
              <div className="w-full aspect-square rounded-[22px] bg-[#12121A] border border-white/5 flex items-center justify-center group-hover:bg-[#1A1A24] transition-colors shadow-[0_4px_15px_rgba(0,0,0,0.2)] relative overflow-hidden">
                <History className="w-6 h-6 text-[#8A8A9E] group-hover:text-mecura-neon transition-colors relative z-10" />
                <div className="absolute inset-0 bg-mecura-neon/5 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              <span className="text-[11px] text-[#8A8A9E] font-medium group-hover:text-white transition-colors">Histórico</span>
            </button>
          </div>

          {/* Card de Histórico da Triagem do Paciente */}
          {((answers?.objectives && answers.objectives.length > 0) || answers?.diseaseOrigin || answers?.height || answers?.weight) && (
            <motion.div
              variants={itemVariants}
              className="mt-4 rounded-2xl p-4 bg-[#12121A] border border-mecura-neon/25 shadow-[0_4px_20px_rgba(0,0,0,0.3)]"
            >
              <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-mecura-neon/15 border border-mecura-neon/30 flex items-center justify-center">
                    <FileText className="w-4 h-4 text-mecura-neon" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">Sua Triagem Clínica Salva</h4>
                    <p className="text-[11px] text-[#8A8A9E]">Dados clínicos vinculados à sua conta</p>
                  </div>
                </div>
                <button
                  onClick={() => navigate('/history')}
                  className="text-[11px] font-bold text-mecura-neon hover:underline flex items-center gap-1 cursor-pointer"
                >
                  Ver completa <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {answers?.objectives && answers.objectives.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {answers.objectives.map((obj: string, i: number) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-full bg-mecura-neon/10 border border-mecura-neon/30 text-[11px] font-semibold text-mecura-neon"
                    >
                      {obj}
                    </span>
                  ))}
                </div>
              )}
              {(answers?.intensity || answers?.duration || answers?.height || answers?.weight) && (
                <div className="grid grid-cols-3 gap-2 mt-3 pt-2.5 border-t border-white/5 text-[11px] text-[#8A8A9E]">
                  {answers?.intensity && (
                    <div>
                      <span className="block text-[10px] text-white/40 uppercase">Intensidade</span>
                      <strong className="text-white">{answers.intensity}/10</strong>
                    </div>
                  )}
                  {answers?.duration && (
                    <div>
                      <span className="block text-[10px] text-white/40 uppercase">Duração</span>
                      <strong className="text-white">{answers.duration}</strong>
                    </div>
                  )}
                  {(answers?.weight || answers?.height) && (
                    <div>
                      <span className="block text-[10px] text-white/40 uppercase">Físico</span>
                      <strong className="text-white">{answers.weight ? `${answers.weight}kg` : ''} {answers.height ? `• ${answers.height}cm` : ''}</strong>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}

          {/* Card de Pedido Aprovado na Farmácia */}
          {myApprovedPharmacyOrder && (
            <motion.div
              variants={itemVariants}
              onClick={() => navigate('/pharmacy')}
              className="mt-4 flex items-center justify-between rounded-2xl p-4 cursor-pointer transition-all bg-gradient-to-r from-[#142214] to-[#12161F] border border-mecura-neon/40 hover:border-mecura-neon shadow-[0_8px_25px_rgba(166,255,0,0.12)]"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-mecura-neon/20 border border-mecura-neon/40 flex items-center justify-center shrink-0">
                  <Package className="w-5 h-5 text-mecura-neon" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-mecura-neon text-black text-[9px] font-black uppercase tracking-wider">
                      {myApprovedPharmacyOrder.status === 'requested' ? 'Pedido Solicitado' : 'Pedido Liberado'}
                    </span>
                    <span className="text-[11px] text-gray-400 font-semibold">
                      {myApprovedPharmacyOrder.items?.length || 0} {(myApprovedPharmacyOrder.items?.length || 0) === 1 ? 'medicamento' : 'medicamentos'}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-white mt-1">
                    {myApprovedPharmacyOrder.status === 'requested'
                      ? 'Ver meu pedido na Farmácia Mecura'
                      : 'Seu pedido pós-consulta está pronto na Farmácia!'}
                  </h4>
                  <p className="text-[11px] text-gray-400">
                    Toque para revisar seus medicamentos e solicitar pelo WhatsApp
                  </p>
                </div>
              </div>
              <div className="w-8 h-8 rounded-full bg-mecura-neon text-black flex items-center justify-center shrink-0">
                <ChevronRight className="w-4 h-4" />
              </div>
            </motion.div>
          )}
          
          {/* Botão de Nova Triagem ou Voltar para a Fila (bloqueia nova triagem enquanto houver atendimento aberto) */}
          <motion.div
            variants={itemVariants}
            className={`mt-4 flex items-center justify-between rounded-2xl p-4 cursor-pointer transition-colors ${
              isWaitingInQueue || isDoctorCalling || canEnterWaitingQueue
                ? 'bg-[#161622] border border-mecura-neon/30 hover:bg-mecura-neon/10'
                : 'bg-[#161622] border border-white/5 hover:bg-white/5'
            }`}
            onClick={() => {
              if (isWaitingInQueue || isDoctorCalling || canEnterWaitingQueue) {
                if (isDoctorCalling) {
                  navigate('/chat');
                } else if (isWaitingInQueue) {
                  navigate('/queue');
                } else {
                  handleEnterQueue();
                }
                return;
              }
              useStore.getState().clearTriage();
              navigate('/onboarding');
            }}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-mecura-neon/10 flex items-center justify-center">
                <Stethoscope className="w-5 h-5 text-mecura-neon" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">
                  {isWaitingInQueue || isDoctorCalling || canEnterWaitingQueue
                    ? 'Voltar para a Fila'
                    : (answers?.objectives && answers.objectives.length > 0 ? 'Atualizar / Refazer Triagem' : 'Nova Triagem Clínica')}
                </h4>
                <p className="text-xs text-[#8A8A9E]">
                  {isWaitingInQueue || isDoctorCalling || canEnterWaitingQueue
                    ? 'Atendimento em aberto • Nova triagem liberada após finalizar'
                    : 'Revisar respostas da sua anamnese ou informar nova queixa'}
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-[#8A8A9E]" />
          </motion.div>
          
          {/* HIGH IMPACT PREMIUM BANNER */}
          {!pagamento_premium && (
            <motion.div
              variants={itemVariants}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => navigate('/premium-checkout')}
              className="mt-5 flex flex-col bg-gradient-to-br from-[#1A1A24] to-[#12121A] border border-[#A6FF00]/40 rounded-[28px] p-5 text-left group hover:border-[#A6FF00]/80 transition-all shadow-[0_8px_30px_rgba(166,255,0,0.2)] relative overflow-hidden outline-none cursor-pointer"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-[#A6FF00]/20 blur-[50px] rounded-full pointer-events-none" />
              <div className="absolute bottom-0 right-0 opacity-10 group-hover:opacity-20 group-hover:scale-110 transition-all duration-700">
                <Star className="w-32 h-32 text-[#A6FF00]" strokeWidth={0.5} />
              </div>
              
              <div className="flex items-start gap-4 relative z-10">
                <div className="w-14 h-14 rounded-[20px] bg-[#A6FF00]/10 border border-[#A6FF00]/30 flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(166,255,0,0.2)]">
                   <Star className="w-7 h-7 text-[#A6FF00]" strokeWidth={1.5} />
                </div>
                <div className="flex-1">
                   <div className="flex items-center justify-between mb-1.5">
                     <div className="flex items-center gap-1.5 bg-[#A6FF00]/10 px-2 py-0.5 rounded-full border border-[#A6FF00]/30 shadow-[0_0_10px_rgba(166,255,0,0.1)]">
                       <div className="w-1.5 h-1.5 rounded-full bg-[#A6FF00] animate-pulse" />
                       <span className="text-[9px] font-bold text-[#A6FF00] uppercase tracking-wider">Acesso VIP</span>
                     </div>
                   </div>
                   <h4 className="text-[16px] font-bold text-white mb-2 tracking-tight">Mecura Premium VIP</h4>
                   <p className="text-[12px] text-white/80 leading-relaxed font-medium">
                     Consulta em <strong className="text-[#A6FF00]">vídeo chamada</strong>, acompanhamento de <strong className="text-white">90 dias com retorno</strong>, laudo <strong className="text-white">inicial</strong>, <strong className="text-white">evolutivo</strong> e <strong className="text-white">psicomotor</strong> para HC.
                   </p>
                </div>
              </div>
            </motion.div>
          )}

          {/* Cultivo de Cannabis (3 Cards) */}
          <div className="mt-6">
            <div className="flex items-center justify-between mb-4 px-1">
              <h3 className="text-[18px] font-serif font-bold text-white tracking-tight">Jornada de Cultivo</h3>
            </div>
            
            <div className="flex gap-4 overflow-x-auto pb-4 px-1 -mx-1 snap-x snap-mandatory hide-scrollbar">
              {/* Card 1: HC */}
              <motion.div
                variants={itemVariants}
                whileHover={{ y: -6, scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                transition={{ type: "spring", stiffness: 400, damping: 22 }}
                onClick={() => setPromoModal('hc')}
                className="flex-none w-[220px] flex flex-col bg-[#12121A] border border-[#A6FF00]/20 hover:border-[#A6FF00]/50 rounded-[28px] p-5 text-left group hover:bg-[#1A1A24] transition-all shadow-[0_4px_15px_rgba(0,0,0,0.4)] hover:shadow-[0_0_25px_rgba(166,255,0,0.15)] relative overflow-hidden snap-start cursor-pointer"
              >
                <div className="absolute top-0 right-0 w-24 h-24 bg-[#A6FF00]/10 blur-[30px] rounded-full pointer-events-none group-hover:bg-[#A6FF00]/20 transition-all duration-700" />
                <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 bg-gradient-to-r from-transparent via-[#A6FF00]/5 to-transparent pointer-events-none" />
                
                <div className="flex items-center justify-between mb-4 relative z-10">
                  <motion.div 
                    animate={{ y: [0, -3, 0] }}
                    transition={{ repeat: Infinity, duration: 3, ease: 'easeInOut' }}
                    className="w-12 h-12 rounded-2xl bg-[#1A1A24] border border-[#A6FF00]/20 flex items-center justify-center group-hover:scale-110 group-hover:border-[#A6FF00]/50 group-hover:shadow-[0_0_15px_rgba(166,255,0,0.3)] transition-all duration-300"
                  >
                    <ShieldCheck className="w-6 h-6 text-[#A6FF00]" strokeWidth={1.5} />
                  </motion.div>
                  <ArrowUpRight className="w-4 h-4 text-[#A6FF00] opacity-0 group-hover:opacity-100 transition-all -translate-x-1 group-hover:translate-x-0" />
                </div>
                
                <h4 className="text-[15px] font-bold text-white mb-2 tracking-tight group-hover:text-[#A6FF00] transition-colors">Habeas Corpus</h4>
                <p className="text-[12px] text-[#8A8A9E] leading-relaxed">
                  Obtenha seu HC para cultivo legal de forma 100% segura e orientada.
                </p>
              </motion.div>

              {/* Card 2: Consultoria */}
              <motion.div
                variants={itemVariants}
                whileHover={{ y: -6, scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                transition={{ type: "spring", stiffness: 400, damping: 22 }}
                onClick={() => setPromoModal('consultoria')}
                className="flex-none w-[220px] flex flex-col bg-[#12121A] border border-[#A6FF00]/20 hover:border-[#A6FF00]/50 rounded-[28px] p-5 text-left group hover:bg-[#1A1A24] transition-all shadow-[0_4px_15px_rgba(0,0,0,0.4)] hover:shadow-[0_0_25px_rgba(166,255,0,0.15)] relative overflow-hidden snap-start cursor-pointer"
              >
                <div className="absolute top-0 right-0 w-24 h-24 bg-[#A6FF00]/10 blur-[30px] rounded-full pointer-events-none group-hover:bg-[#A6FF00]/20 transition-all duration-700" />
                <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 bg-gradient-to-r from-transparent via-[#A6FF00]/5 to-transparent pointer-events-none" />
                
                <div className="flex items-center justify-between mb-4 relative z-10">
                  <motion.div 
                    animate={{ y: [0, -3, 0] }}
                    transition={{ repeat: Infinity, duration: 3.2, ease: 'easeInOut', delay: 0.3 }}
                    className="w-12 h-12 rounded-2xl bg-[#1A1A24] border border-[#A6FF00]/20 flex items-center justify-center group-hover:scale-110 group-hover:border-[#A6FF00]/50 group-hover:shadow-[0_0_15px_rgba(166,255,0,0.3)] transition-all duration-300"
                  >
                    <MessageCircle className="w-6 h-6 text-[#A6FF00]" strokeWidth={1.5} />
                  </motion.div>
                  <ArrowUpRight className="w-4 h-4 text-[#A6FF00] opacity-0 group-hover:opacity-100 transition-all -translate-x-1 group-hover:translate-x-0" />
                </div>

                <h4 className="text-[15px] font-bold text-white mb-2 tracking-tight group-hover:text-[#A6FF00] transition-colors">Consultoria</h4>
                <p className="text-[12px] text-[#8A8A9E] leading-relaxed">
                  Acompanhamento especializado do cultivador iniciante ao avançado.
                </p>
              </motion.div>

              {/* Card 3: Conselhos & Respaldo Ético (CFM, CFP, CREA & TCLE) */}
              <motion.div
                variants={itemVariants}
                whileHover={{ y: -6, scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                transition={{ type: "spring", stiffness: 400, damping: 22 }}
                onClick={() => openLegalModalWithTab('conselhos')}
                className="flex-none w-[220px] flex flex-col bg-[#12121A] border border-[#A6FF00]/20 hover:border-[#A6FF00]/50 rounded-[28px] p-5 text-left group hover:bg-[#1A1A24] transition-all shadow-[0_4px_15px_rgba(0,0,0,0.4)] hover:shadow-[0_0_25px_rgba(166,255,0,0.15)] relative overflow-hidden snap-start cursor-pointer"
              >
                <div className="absolute top-0 right-0 w-24 h-24 bg-[#A6FF00]/10 blur-[30px] rounded-full pointer-events-none group-hover:bg-[#A6FF00]/20 transition-all duration-700" />
                <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 bg-gradient-to-r from-transparent via-[#A6FF00]/5 to-transparent pointer-events-none" />
                
                <div className="flex items-center justify-between mb-4 relative z-10">
                  <motion.div 
                    animate={{ y: [0, -3, 0] }}
                    transition={{ repeat: Infinity, duration: 3.4, ease: 'easeInOut', delay: 0.6 }}
                    className="w-12 h-12 rounded-2xl bg-[#1A1A24] border border-[#A6FF00]/20 flex items-center justify-center group-hover:scale-110 group-hover:border-[#A6FF00]/50 group-hover:shadow-[0_0_15px_rgba(166,255,0,0.3)] transition-all duration-300"
                  >
                    <Scale className="w-6 h-6 text-[#A6FF00]" strokeWidth={1.5} />
                  </motion.div>
                  <ArrowUpRight className="w-4 h-4 text-[#A6FF00] opacity-0 group-hover:opacity-100 transition-all -translate-x-1 group-hover:translate-x-0" />
                </div>

                <h4 className="text-[15px] font-bold text-white mb-2 tracking-tight group-hover:text-[#A6FF00] transition-colors">Conselhos & TCLE</h4>
                <p className="text-[12px] text-[#8A8A9E] leading-relaxed">
                  Registros oficiais CRM, CRP, CREA, OAB e seu Termo de Consentimento.
                </p>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Destaques (Promo Cards) */}
        <section>
          <div className="flex items-center justify-between mb-4 px-1">
            <h3 className="text-[18px] font-serif font-bold text-white tracking-tight">Destaques</h3>
            <button 
              type="button"
              onClick={() => setShowAllHighlightsModal(true)}
              className="text-[12px] font-medium text-[#8A8A9E] flex items-center gap-1 cursor-pointer hover:text-mecura-neon transition-colors group outline-none"
            >
              <span>Ver todos</span>
              <ChevronRight className="w-3.5 h-3.5 text-mecura-neon group-hover:translate-x-0.5 transition-transform"/>
            </button>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            {/* Card 1: Farmácia */}
            <motion.button 
              variants={itemVariants}
              whileHover={{ y: -6, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: "spring", stiffness: 400, damping: 22 }}
              onClick={() => navigate('/pharmacy')}
              className="flex flex-col bg-[#12121A] border border-white/5 hover:border-mecura-neon/40 rounded-[28px] p-4 text-left group hover:bg-[#1A1A24] transition-all shadow-[0_4px_15px_rgba(0,0,0,0.4)] hover:shadow-[0_0_25px_rgba(166,255,0,0.2)] relative overflow-hidden outline-none cursor-pointer"
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-mecura-neon/10 blur-[30px] rounded-full pointer-events-none group-hover:bg-mecura-neon/20 transition-all duration-700" />
              <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 bg-gradient-to-r from-transparent via-white/5 to-transparent pointer-events-none" />
              
              <div className="w-full h-32 bg-[#1A1A24] rounded-[20px] mb-4 flex items-center justify-center border border-white/5 group-hover:border-mecura-neon/30 transition-colors overflow-hidden relative shadow-inner">
                <div className="absolute inset-0 bg-radial from-mecura-neon/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                <motion.div
                  animate={{ y: [0, -4, 0] }}
                  transition={{ repeat: Infinity, duration: 3.2, ease: "easeInOut" }}
                  className="relative z-10 flex items-center justify-center"
                >
                  <Package className="w-12 h-12 text-[#8A8A9E] group-hover:text-mecura-neon transition-colors group-hover:scale-110 duration-500" strokeWidth={1.2} />
                </motion.div>
              </div>

              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[9px] font-bold text-mecura-neon/90 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-mecura-neon animate-pulse" />
                  Receita Médica
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#8A8A9E] opacity-0 group-hover:opacity-100 group-hover:text-mecura-neon transition-all -translate-x-1 group-hover:translate-x-0" />
              </div>

              <h4 className="text-[14px] font-bold text-white mb-1 tracking-tight group-hover:text-mecura-neon transition-colors">Farmácia Oficial</h4>
              <p className="text-[11px] text-[#8A8A9E] leading-tight">Apenas medicamentos prescritos na sua consulta.</p>
            </motion.button>

            {/* Card 2: Premium */}
            {!pagamento_premium ? (
              <motion.button 
                variants={itemVariants}
                whileHover={{ y: -6, scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                transition={{ type: "spring", stiffness: 400, damping: 22 }}
                onClick={() => navigate('/premium-checkout')}
                className="flex flex-col bg-[#12121A] border border-[#A6FF00]/30 hover:border-[#A6FF00]/70 rounded-[28px] p-4 text-left group hover:bg-[#1A1A24] transition-all shadow-[0_0_20px_rgba(166,255,0,0.18)] hover:shadow-[0_0_35px_rgba(166,255,0,0.4)] relative overflow-hidden outline-none cursor-pointer"
              >
                <div className="absolute top-0 right-0 w-28 h-28 bg-[#A6FF00]/15 blur-[35px] rounded-full pointer-events-none group-hover:bg-[#A6FF00]/30 transition-all duration-700" />
                <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 bg-gradient-to-r from-transparent via-[#A6FF00]/10 to-transparent pointer-events-none" />
                
                <div className="w-full h-32 bg-gradient-to-br from-[#1A1A24] to-[#12121A] rounded-[20px] mb-4 flex flex-col items-center justify-center border border-[#A6FF00]/20 group-hover:border-[#A6FF00]/50 transition-colors overflow-hidden relative shadow-inner">
                  <div className="absolute inset-0 bg-radial from-[#A6FF00]/15 via-transparent to-transparent opacity-50 group-hover:opacity-100 transition-opacity duration-500" />
                  <motion.div
                    animate={{ y: [0, -4, 0], scale: [1, 1.02, 1] }}
                    transition={{ repeat: Infinity, duration: 2.8, ease: "easeInOut" }}
                    className="relative z-10 flex items-center justify-center"
                  >
                    <ShieldCheck className="w-12 h-12 text-[#A6FF00] group-hover:scale-110 duration-500 drop-shadow-[0_0_12px_rgba(166,255,0,0.4)]" strokeWidth={1.3} />
                  </motion.div>
                  <div className="absolute bottom-3 flex -space-x-1.5 items-center z-10">
                    <div className="w-5 h-5 rounded-full bg-[#1A1A24] border border-[#A6FF00]/30 flex items-center justify-center text-[9px] shadow-sm">👨‍⚕️</div>
                    <div className="w-5 h-5 rounded-full bg-[#A6FF00]/20 border border-[#A6FF00]/50 flex items-center justify-center text-[8px] font-bold text-[#A6FF00] shadow-[0_0_8px_rgba(166,255,0,0.4)] animate-pulse">+</div>
                  </div>
                </div>

                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5 bg-[#A6FF00]/10 px-2 py-0.5 rounded-full border border-[#A6FF00]/30 shadow-[0_0_10px_rgba(166,255,0,0.15)]">
                    <Star className="w-3 h-3 text-[#A6FF00] fill-[#A6FF00] animate-pulse" />
                    <span className="text-[9px] font-bold text-[#A6FF00] uppercase tracking-wider">Acesso VIP</span>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#A6FF00] opacity-0 group-hover:opacity-100 transition-all -translate-x-1 group-hover:translate-x-0" />
                </div>

                <h4 className="text-[14px] font-bold text-white mb-1 tracking-tight group-hover:text-[#A6FF00] transition-colors">Mecura Premium VIP</h4>
                <p className="text-[11px] text-[#8A8A9E] leading-tight">Vídeo + 90d + Laudos HC, Psicomotor e Agronômico</p>
              </motion.button>
            ) : scheduledConsultation ? (
              <motion.div 
                variants={itemVariants}
                whileHover={{ y: -4 }}
                transition={{ type: "spring", stiffness: 400, damping: 22 }}
                className="flex flex-col bg-[#12121A] border border-[#A6FF00]/30 rounded-[28px] p-4 text-left shadow-[0_0_20px_rgba(166,255,0,0.15)] relative overflow-hidden h-full"
              >
                <div className="absolute top-0 right-0 w-24 h-24 bg-[#A6FF00]/10 blur-[30px] rounded-full pointer-events-none" />
                <div className="flex items-center gap-1.5 mb-2 mt-1 bg-[#A6FF00]/10 px-2 py-0.5 rounded-full border border-[#A6FF00]/30 w-fit">
                  <Star className="w-3 h-3 text-[#A6FF00] fill-[#A6FF00]" />
                  <span className="text-[9px] font-bold text-[#A6FF00] uppercase tracking-wider">Acesso VIP</span>
                </div>
                <h4 className="text-[15px] font-bold text-white mb-4 tracking-tight">Consulta Agendada</h4>
                
                <div className="space-y-2.5 flex-1 flex flex-col justify-end">
                  <div className="flex items-center gap-3 bg-[#1A1A24] p-3 rounded-xl border border-white/5">
                    <Calendar className="w-4 h-4 text-[#A6FF00]" />
                    <span className="text-[12px] font-bold text-white">{(scheduledConsultation?.date || '').split('-').reverse().join('/')}</span>
                  </div>
                  <div className="flex items-center gap-3 bg-[#1A1A24] p-3 rounded-xl border border-white/5">
                    <Clock className="w-4 h-4 text-[#A6FF00]" />
                    <span className="text-[12px] font-bold text-white">{scheduledConsultation.time}</span>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.button 
                variants={itemVariants}
                whileHover={{ y: -6, scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                transition={{ type: "spring", stiffness: 400, damping: 22 }}
                onClick={() => navigate('/scheduling')}
                className="flex flex-col bg-[#12121A] border border-[#A6FF00]/30 hover:border-[#A6FF00]/70 rounded-[28px] p-4 text-left group hover:bg-[#1A1A24] hover:border-[#A6FF00]/40 transition-all shadow-[0_0_20px_rgba(166,255,0,0.18)] hover:shadow-[0_0_35px_rgba(166,255,0,0.4)] relative overflow-hidden outline-none cursor-pointer"
              >
                <div className="absolute top-0 right-0 w-24 h-24 bg-[#A6FF00]/10 blur-[30px] rounded-full pointer-events-none" />
                <div className="w-full h-32 bg-gradient-to-br from-[#1A1A24] to-[#12121A] rounded-[20px] mb-4 flex flex-col items-center justify-center border border-[#A6FF00]/10 group-hover:border-[#A6FF00]/30 transition-colors overflow-hidden relative">
                  <Calendar className="w-12 h-12 text-[#A6FF00] group-hover:scale-110 duration-500 relative z-10" strokeWidth={1} />
                </div>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1">
                    <Star className="w-3 h-3 text-[#A6FF00] fill-[#A6FF00]" />
                    <span className="text-[9px] font-bold text-[#A6FF00] uppercase tracking-wider">Acesso VIP</span>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#A6FF00] opacity-0 group-hover:opacity-100 transition-all -translate-x-1 group-hover:translate-x-0" />
                </div>
                <h4 className="text-[14px] font-bold text-white mb-1 tracking-tight">Agendar Retorno</h4>
                <p className="text-[11px] text-[#8A8A9E] leading-tight">Marque sua consulta por vídeo.</p>
              </motion.button>
            )}
          </div>
        </section>

        {/* Associação Parceira: Sou Cannabis */}
        <section>
          <motion.button
            type="button"
            onClick={() => setShowSouCannabisModal(true)}
            variants={itemVariants}
            whileHover={{ y: -4, scale: 1.015 }}
            whileTap={{ scale: 0.98 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
            className="w-full text-left flex items-center justify-between p-5 rounded-[24px] bg-[#12121A] border border-[#A6FF00]/25 hover:border-[#A6FF00]/55 hover:bg-[#1A1A24] cursor-pointer group transition-all shadow-[0_4px_15px_rgba(0,0,0,0.3)] hover:shadow-[0_0_25px_rgba(166,255,0,0.16)] relative overflow-hidden"
          >
            <div className="flex items-center gap-4 relative z-10 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-[#A6FF00]/10 border border-[#A6FF00]/25 flex items-center justify-center shrink-0 group-hover:bg-[#A6FF00]/20 group-hover:scale-105 transition-all">
                <Leaf className="w-5 h-5 text-[#A6FF00]" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#A6FF00]/90">
                  Associação Parceira
                </span>
                <span className="text-[14px] font-bold text-white tracking-tight group-hover:text-[#A6FF00] transition-colors truncate">
                  Associação Sou Cannabis
                </span>
                <span className="text-[11px] text-[#8A8A9E] mt-0.5 leading-snug">
                  Cadastre-se como associado, envie seus documentos e acompanhe o Termo de Adesão.
                </span>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-[#8A8A9E] group-hover:text-[#A6FF00] group-hover:translate-x-1.5 transition-all relative z-10 shrink-0" />
          </motion.button>
        </section>

        {/* Extras (Indication) */}
        <section>
          <motion.div 
            onClick={() => setShowReferralModal(true)}
            variants={itemVariants}
            whileHover={{ y: -4, scale: 1.015 }}
            whileTap={{ scale: 0.98 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
            className="flex items-center justify-between p-5 rounded-[24px] bg-[#12121A] border border-white/5 hover:border-mecura-neon/30 hover:bg-[#1A1A24] cursor-pointer group transition-all shadow-[0_4px_15px_rgba(0,0,0,0.3)] hover:shadow-[0_0_25px_rgba(166,255,0,0.15)] relative overflow-hidden"
          >
            <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 bg-gradient-to-r from-transparent via-mecura-neon/5 to-transparent pointer-events-none" />
            
            <div className="flex items-center gap-4 relative z-10">
              <motion.div 
                whileHover={{ rotate: [0, -12, 12, -6, 6, 0] }}
                transition={{ duration: 0.5 }}
                className="w-11 h-11 rounded-2xl bg-mecura-neon/10 border border-mecura-neon/20 flex items-center justify-center shadow-[0_0_15px_rgba(166,255,0,0.15)] group-hover:bg-mecura-neon/20 group-hover:scale-105 transition-all"
              >
                <Gift className="w-5 h-5 text-mecura-neon" />
              </motion.div>
              <div className="flex flex-col">
                <span className="text-[14px] font-bold text-white tracking-tight group-hover:text-mecura-neon transition-colors">Indique um amigo</span>
                <span className="text-[11px] text-[#8A8A9E] flex items-center gap-1.5 mt-0.5">
                  E ganhe até <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-mecura-neon/15 text-mecura-neon font-bold text-[10px] border border-mecura-neon/30 shadow-[0_0_10px_rgba(166,255,0,0.2)] animate-pulse">R$ 50 OFF</span> em desconto
                </span>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-[#8A8A9E] group-hover:text-mecura-neon group-hover:translate-x-1.5 transition-all relative z-10" />
          </motion.div>
        </section>

        {/* Institutional & Legal / LGPD Transparency Section */}
        <section className="pt-2">
          <motion.div
            variants={itemVariants}
            className="p-5 rounded-[28px] bg-gradient-to-b from-[#14141E] to-[#0D0D14] border border-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.4)] relative overflow-hidden"
          >
            {/* Subtle glow */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-mecura-neon/5 blur-[40px] rounded-full pointer-events-none" />

            <div className="flex items-start justify-between gap-3 mb-3.5 relative z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-mecura-neon/10 border border-mecura-neon/30 flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(166,255,0,0.15)]">
                  <Scale className="w-5 h-5 text-mecura-neon" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-[14px] font-bold text-white tracking-tight leading-tight">
                      {INSTITUTIONAL_INFO.companyName}
                    </h4>
                    <span className="text-[8px] font-bold uppercase tracking-wider text-mecura-neon bg-mecura-neon/10 px-1.5 py-0.5 rounded-full border border-mecura-neon/20">
                      Conformidade
                    </span>
                  </div>
                  <p className="text-[11px] text-[#8A8A9E] mt-0.5 font-mono">
                    CNPJ: <strong className="text-white font-medium">{INSTITUTIONAL_INFO.cnpj}</strong>
                  </p>
                </div>
              </div>

              <button
                onClick={() => navigate('/legal')}
                className="text-[11px] text-mecura-neon hover:underline font-semibold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <span>Ver tudo</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="text-[11px] text-[#9A9AB0] leading-relaxed mb-3.5 relative z-10">
              Amparo técnico-jurídico sob o <strong>Parecer de Resguardo do Dr. Max Warner Santos Souza (OAB/MG 154.052)</strong>, jurisprudência do STJ para autocultivo medicinal e conformidade estrita com a LGPD (Lei nº 13.709/2018).
            </p>

            {/* Quick Action Pills */}
            <div className="grid grid-cols-3 gap-2 relative z-10 pt-1 border-t border-white/5">
              <button
                onClick={() => openLegalModalWithTab('parecer')}
                className="py-2 px-2 rounded-xl bg-white/5 hover:bg-white/10 hover:border-mecura-neon/30 border border-white/5 text-[11px] font-medium text-white/90 hover:text-white transition-all text-center cursor-pointer truncate flex items-center justify-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-mecura-neon shrink-0" />
                <span className="truncate">Parecer Jurídico</span>
              </button>

              <button
                onClick={() => openLegalModalWithTab('privacidade')}
                className="py-2 px-2 rounded-xl bg-white/5 hover:bg-white/10 hover:border-mecura-neon/30 border border-white/5 text-[11px] font-medium text-white/90 hover:text-white transition-all text-center cursor-pointer truncate flex items-center justify-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span className="truncate">Privacidade LGPD</span>
              </button>

              <button
                onClick={() => openLegalModalWithTab('termos')}
                className="py-2 px-2 rounded-xl bg-white/5 hover:bg-white/10 hover:border-mecura-neon/30 border border-white/5 text-[11px] font-medium text-white/90 hover:text-white transition-all text-center cursor-pointer truncate flex items-center justify-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">Termos de Uso</span>
              </button>
            </div>
          </motion.div>
        </section>

      </motion.div>

      {/* Background Ambient Blur */}
      <div className="fixed top-0 left-0 w-full h-full pointer-events-none z-0 overflow-hidden">
        <div className="absolute top-[0%] left-[-20%] w-[60%] h-[60%] bg-mecura-neon/5 blur-[60px] rounded-full " />
        <div className="absolute bottom-[0%] right-[-20%] w-[60%] h-[60%] bg-[#A6FF00]/5 blur-[60px] rounded-full " />
      </div>
      
      {/* Advisor Chat Widget */}

      {/* Promotional Modal */}
      {promoModal && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={handleClosePromoModal} />
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="relative bg-[#12121A] border border-[#A6FF00]/30 rounded-[28px] p-6 max-w-sm w-full shadow-[0_0_40px_rgba(166,255,0,0.15)] z-10 overflow-hidden text-center"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-[#A6FF00]/10 blur-[40px] rounded-full pointer-events-none" />
            <div className="w-16 h-16 rounded-2xl bg-[#1A1A24] border border-[#A6FF00]/20 flex items-center justify-center mx-auto mb-4 relative z-10">
              {promoModal === 'hc' && <ShieldCheck className="w-8 h-8 text-[#A6FF00]" strokeWidth={1.5} />}
              {promoModal === 'consultoria' && <MessageCircle className="w-8 h-8 text-[#A6FF00]" strokeWidth={1.5} />}
            </div>
            
            <h3 className="text-[20px] font-bold text-white mb-3">
              {promoModal === 'hc' && 'Orientação Documental & Jurídica'}
              {promoModal === 'consultoria' && 'Acompanhamento Educativo'}
            </h3>
            
            <p className="text-[14px] text-[#8A8A9E] mb-6 leading-relaxed">
              {promoModal === 'hc' && 'Informações sobre organização documental junto a profissionais habilitados (CRM, CRP e CREA). Eventual medida judicial depende de contratação advocatícia independente e decisão exclusiva do Poder Judiciário, sem promessa de resultado ou prazo (Provimento OAB nº 205/2021).'}
              {promoModal === 'consultoria' && 'Suporte informativo e educativo para organização do seu prontuário, dúvidas administrativas sobre normas sanitárias da ANVISA e acompanhamento continuado em conformidade com a legislação vigente.'}
            </p>

            <div className="flex flex-col gap-3">
              <button
                onClick={() => {
                  const msgs: Record<string, string> = {
                    hc: 'Olá! Gostaria de informações sobre organização documental e avaliação clínica na Mecura.',
                    consultoria: 'Olá! Gostaria de tirar dúvidas sobre o acompanhamento educativo e administrativo na Mecura.'
                  };
                  window.open(`https://wa.me/5566996280883?text=${encodeURIComponent(msgs[promoModal || 'hc'])}`, '_blank');
                  handleClosePromoModal();
                }}
                className="w-full h-12 bg-[#25D366] hover:bg-[#20b858] text-white rounded-[16px] font-bold text-[15px] flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg"
              >
                Falar no WhatsApp
              </button>

              <button
                onClick={() => {
                  handleClosePromoModal();
                  openLegalModalWithTab('conselhos');
                }}
                className="w-full h-12 bg-[#1A1A24] border border-[#A6FF00]/30 hover:border-[#A6FF00] text-white rounded-[16px] font-bold text-[15px] flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                Ver Conselhos & TCLE
              </button>

              <button 
                onClick={handleClosePromoModal}
                className="w-full h-10 text-[#8A8A9E] hover:text-white font-medium text-[13px] transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                {openedFromHighlights && <ChevronLeft className="w-4 h-4 text-mecura-neon" />}
                <span>{openedFromHighlights ? 'Voltar para Todos os Destaques' : 'Voltar'}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Modal Todos os Destaques & Serviços */}
      {showAllHighlightsModal && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4">
          <div 
            className="absolute inset-0 bg-black/80 backdrop-blur-md transition-opacity" 
            onClick={() => setShowAllHighlightsModal(false)} 
          />
          <motion.div 
            initial={{ opacity: 0, scale: 0.94, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 15 }}
            transition={{ type: "spring", stiffness: 350, damping: 25 }}
            className="relative bg-[#12121A] border border-white/10 rounded-[24px] sm:rounded-[28px] p-4 sm:p-5 max-w-[420px] w-full shadow-[0_0_50px_rgba(0,0,0,0.9)] z-10 overflow-hidden flex flex-col max-h-[74vh] sm:max-h-[76vh] my-auto"
          >
            {/* Ambient glows */}
            <div className="absolute top-0 right-0 w-36 h-36 bg-mecura-neon/10 blur-[45px] rounded-full pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-36 h-36 bg-[#A6FF00]/10 blur-[45px] rounded-full pointer-events-none" />

            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-white/5 relative z-10">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-mecura-neon/10 border border-mecura-neon/20 flex items-center justify-center shadow-[0_0_12px_rgba(166,255,0,0.15)]">
                  <Sparkles className="w-4.5 h-4.5 text-mecura-neon" />
                </div>
                <div>
                  <h3 className="text-[15px] font-bold text-white tracking-tight leading-tight">Todos os Destaques</h3>
                  <p className="text-[11px] text-[#8A8A9E]">Serviços, farmácia e soluções exclusivas</p>
                </div>
              </div>
              <button
                onClick={() => setShowAllHighlightsModal(false)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-[#8A8A9E] hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content List - Scrollable */}
            <div className="overflow-y-auto py-2.5 space-y-2.5 flex-1 pr-1 custom-scrollbar relative z-10">
              {/* Item 1: Farmácia Oficial */}
              <div 
                onClick={() => openHighlightRoute('/pharmacy')}
                className="p-3.5 rounded-[18px] bg-[#161622] hover:bg-[#1A1A28] border border-white/5 hover:border-mecura-neon/40 transition-all cursor-pointer group flex items-start gap-3 shadow-sm hover:shadow-[0_0_20px_rgba(166,255,0,0.12)]"
              >
                <div className="w-9 h-9 rounded-xl bg-[#1A1A24] border border-white/10 group-hover:border-mecura-neon/30 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Package className="w-4.5 h-4.5 text-mecura-neon" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-mecura-neon bg-mecura-neon/10 px-2 py-0.5 rounded-full border border-mecura-neon/20">
                      Prescrição Médica
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#8A8A9E] group-hover:text-mecura-neon group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <h4 className="text-[13px] font-bold text-white group-hover:text-mecura-neon transition-colors truncate">Farmácia Oficial</h4>
                  <p className="text-[11px] text-[#8A8A9E] mt-0.5 leading-snug line-clamp-2">
                    Acesso exclusivo aos medicamentos prescritos individualmente pelo médico na sua consulta.
                  </p>
                </div>
              </div>

              {/* Item 2: Mecura Premium VIP */}
              <div 
                onClick={() => openHighlightRoute('/premium-checkout')}
                className="p-3.5 rounded-[18px] bg-[#161622] hover:bg-[#1A1A28] border border-[#A6FF00]/25 hover:border-[#A6FF00]/60 transition-all cursor-pointer group flex items-start gap-3 shadow-sm hover:shadow-[0_0_20px_rgba(166,255,0,0.18)]"
              >
                <div className="w-9 h-9 rounded-xl bg-[#1A1A24] border border-[#A6FF00]/30 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Star className="w-4.5 h-4.5 text-[#A6FF00] fill-[#A6FF00]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-[#A6FF00] bg-[#A6FF00]/10 px-2 py-0.5 rounded-full border border-[#A6FF00]/30">
                      Acesso VIP • 90 Dias
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#A6FF00] group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <h4 className="text-[13px] font-bold text-white group-hover:text-[#A6FF00] transition-colors truncate">Mecura Premium VIP</h4>
                  <p className="text-[11px] text-[#8A8A9E] mt-0.5 leading-snug line-clamp-2">
                    Consulta individual por vídeo chamada, retorno em 90 dias e laudos para Habeas Corpus.
                  </p>
                </div>
              </div>

              {/* Item 3: Habeas Corpus */}
              <div 
                onClick={() => openPromoFromHighlights('hc')}
                className="p-3.5 rounded-[18px] bg-[#161622] hover:bg-[#1A1A28] border border-white/5 hover:border-[#A6FF00]/40 transition-all cursor-pointer group flex items-start gap-3 shadow-sm"
              >
                <div className="w-9 h-9 rounded-xl bg-[#1A1A24] border border-white/10 group-hover:border-[#A6FF00]/30 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <ShieldCheck className="w-4.5 h-4.5 text-[#A6FF00]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-[#8A8A9E] bg-white/5 px-2 py-0.5 rounded-full border border-white/10">
                      Segurança Jurídica
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#8A8A9E] group-hover:text-[#A6FF00] group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <h4 className="text-[13px] font-bold text-white group-hover:text-[#A6FF00] transition-colors truncate">Habeas Corpus para Cultivo</h4>
                  <p className="text-[11px] text-[#8A8A9E] mt-0.5 leading-snug line-clamp-2">
                    Orientação e estruturação com laudos periciais para obtenção de salvo-conduto legal.
                  </p>
                </div>
              </div>

              {/* Item 4: Consultoria */}
              <div 
                onClick={() => openPromoFromHighlights('consultoria')}
                className="p-3.5 rounded-[18px] bg-[#161622] hover:bg-[#1A1A28] border border-white/5 hover:border-[#A6FF00]/40 transition-all cursor-pointer group flex items-start gap-3 shadow-sm"
              >
                <div className="w-9 h-9 rounded-xl bg-[#1A1A24] border border-white/10 group-hover:border-[#A6FF00]/30 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <MessageCircle className="w-4.5 h-4.5 text-[#A6FF00]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-[#8A8A9E] bg-white/5 px-2 py-0.5 rounded-full border border-white/10">
                      Mentoria Individual
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#8A8A9E] group-hover:text-[#A6FF00] group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <h4 className="text-[13px] font-bold text-white group-hover:text-[#A6FF00] transition-colors truncate">Consultoria de Cultivo</h4>
                  <p className="text-[11px] text-[#8A8A9E] mt-0.5 leading-snug line-clamp-2">
                    Aprenda a cultivar do zero com acompanhamento prático e individualizado.
                  </p>
                </div>
              </div>

              {/* Item 5: Conselhos & Respaldo Ético */}
              <div 
                onClick={() => {
                  setShowAllHighlightsModal(false);
                  openLegalModalWithTab('conselhos');
                }}
                className="p-3.5 rounded-[18px] bg-[#161622] hover:bg-[#1A1A28] border border-white/5 hover:border-[#A6FF00]/40 transition-all cursor-pointer group flex items-start gap-3 shadow-sm"
              >
                <div className="w-9 h-9 rounded-xl bg-[#1A1A24] border border-white/10 group-hover:border-[#A6FF00]/30 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Scale className="w-4.5 h-4.5 text-[#A6FF00]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-[#8A8A9E] bg-white/5 px-2 py-0.5 rounded-full border border-white/10">
                      CFM · CFP · CREA · LGPD
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#8A8A9E] group-hover:text-[#A6FF00] group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <h4 className="text-[13px] font-bold text-white group-hover:text-[#A6FF00] transition-colors truncate">Conselhos & Termo TCLE</h4>
                  <p className="text-[11px] text-[#8A8A9E] mt-0.5 leading-snug line-clamp-2">
                    Verifique CRM, CRP, CREA, OAB e consulte seu Termo de Consentimento registrado.
                  </p>
                </div>
              </div>

              {/* Item 6: Receituário & Protocolo */}
              <div 
                onClick={() => {
                  if (!hasPaidConsultation && !hasActualPrescription) {
                    setSelectedOffer('basic');
                    navigate('/checkout');
                    return;
                  }
                  openHighlightRoute('/protocol');
                }}
                className="p-3.5 rounded-[18px] bg-[#161622] hover:bg-[#1A1A28] border border-white/5 hover:border-mecura-neon/40 transition-all cursor-pointer group flex items-start gap-3 shadow-sm"
              >
                <div className="w-9 h-9 rounded-xl bg-[#1A1A24] border border-white/10 group-hover:border-mecura-neon/30 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <FileText className="w-4.5 h-4.5 text-mecura-neon" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-[#8A8A9E] bg-white/5 px-2 py-0.5 rounded-full border border-white/10">
                      ICP-Brasil
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#8A8A9E] group-hover:text-mecura-neon group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <h4 className="text-[13px] font-bold text-white group-hover:text-mecura-neon transition-colors truncate">Receituário Digital & Protocolo</h4>
                  <p className="text-[11px] text-[#8A8A9E] mt-0.5 leading-snug line-clamp-2">
                    Consulte sua receita médica oficial, dosagens dos canabinoides e orientações.
                  </p>
                </div>
              </div>

              {/* Item 7: Autorização Anvisa */}
              <div 
                onClick={() => openHighlightRoute('/anvisa')}
                className="p-3.5 rounded-[18px] bg-[#161622] hover:bg-[#1A1A28] border border-white/5 hover:border-mecura-neon/40 transition-all cursor-pointer group flex items-start gap-3 shadow-sm"
              >
                <div className="w-9 h-9 rounded-xl bg-[#1A1A24] border border-white/10 group-hover:border-mecura-neon/30 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Globe className="w-4.5 h-4.5 text-mecura-neon" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-[#8A8A9E] bg-white/5 px-2 py-0.5 rounded-full border border-white/10">
                      Importação Legal
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#8A8A9E] group-hover:text-mecura-neon group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <h4 className="text-[13px] font-bold text-white group-hover:text-mecura-neon transition-colors truncate">Autorização Anvisa</h4>
                  <p className="text-[11px] text-[#8A8A9E] mt-0.5 leading-snug line-clamp-2">
                    Acompanhe o processo ou solicite a autorização governamental de importação.
                  </p>
                </div>
              </div>

              {/* Item 8: Parecer Jurídico & LGPD */}
              <div 
                onClick={() => {
                  setShowAllHighlightsModal(false);
                  openLegalModalWithTab('parecer');
                }}
                className="p-3.5 rounded-[18px] bg-[#161622] hover:bg-[#1A1A28] border border-white/5 hover:border-mecura-neon/40 transition-all cursor-pointer group flex items-start gap-3 shadow-sm"
              >
                <div className="w-9 h-9 rounded-xl bg-[#1A1A24] border border-white/10 group-hover:border-mecura-neon/30 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Scale className="w-4.5 h-4.5 text-mecura-neon" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-mecura-neon bg-mecura-neon/10 px-2 py-0.5 rounded-full border border-mecura-neon/20">
                      Transparência & LGPD
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#8A8A9E] group-hover:text-mecura-neon group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <h4 className="text-[13px] font-bold text-white group-hover:text-mecura-neon transition-colors truncate">Resguardo Jurídico & Privacidade</h4>
                  <p className="text-[11px] text-[#8A8A9E] mt-0.5 leading-snug line-clamp-2">
                    Parecer Dr. Max Warner (OAB/MG 154.052), CNPJ {INSTITUTIONAL_INFO.cnpj} e LGPD.
                  </p>
                </div>
              </div>
              {/* Item 9: Associação Sou Cannabis */}
              <div
                onClick={() => {
                  setShowAllHighlightsModal(false);
                  setShowSouCannabisModal(true);
                }}
                className="p-3.5 rounded-[18px] bg-[#161622] hover:bg-[#1A1A28] border border-[#A6FF00]/20 hover:border-[#A6FF00]/50 transition-all cursor-pointer group flex items-start gap-3 shadow-sm"
              >
                <div className="w-9 h-9 rounded-xl bg-[#1A1A24] border border-[#A6FF00]/25 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Leaf className="w-4.5 h-4.5 text-[#A6FF00]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-[#A6FF00]">
                      Associação Parceira
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#8A8A9E] group-hover:text-[#A6FF00] group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <h4 className="text-[13px] font-bold text-white group-hover:text-[#A6FF00] transition-colors truncate">Associação Sou Cannabis</h4>
                  <p className="text-[11px] text-[#8A8A9E] mt-0.5 leading-snug line-clamp-2">
                    Faça sua associação diretamente pelo app e receba seu Termo de Adesão digital.
                  </p>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="pt-2.5 border-t border-white/5 relative z-10 flex justify-end">
              <button
                onClick={() => setShowAllHighlightsModal(false)}
                className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 text-[#8A8A9E] hover:text-white font-medium text-[13px] transition-colors cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Modal Associação Sou Cannabis */}
      {showSouCannabisModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-start justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="w-full max-w-4xl bg-[#0D0D14] border border-white/10 rounded-3xl p-4 sm:p-6 my-4 shadow-2xl">
            <SouCannabisAssociateManager
              variant="patient"
              currentPatient={{
                id: currentUserId || undefined,
                name: userName || undefined,
                email: (auth.currentUser?.email || userEmail || '') || undefined,
                cpf: userCpf || undefined,
                phone: userPhone || undefined,
                birthDate: userBirthDate || undefined
              }}
              onClose={() => setShowSouCannabisModal(false)}
            />
          </div>
        </div>
      )}

      {/* Mariana Chat - Only visible when modals are closed */}
      {!showAllHighlightsModal && !promoModal && !showReferralModal && !showLegalModal && !showSouCannabisModal && <AdvisorChatWidget />}
      
      <ReferralModal isOpen={showReferralModal} onClose={() => setShowReferralModal(false)} />
      
      <LegalInfoModal 
        isOpen={showLegalModal} 
        onClose={() => setShowLegalModal(false)} 
        initialTab={legalModalTab} 
      />
    </div>
  );
}
