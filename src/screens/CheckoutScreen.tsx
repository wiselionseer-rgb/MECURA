import { db, auth } from '../firebase';
import { collection, addDoc, setDoc, doc } from 'firebase/firestore';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { useStore } from '../store/useStore';
import { useAdminStore, Coupon } from '../store/useAdminStore';
import { calculateAffiliateCommission } from '../utils/commissionCalculator';
import { fetchApi } from '../utils/apiClient';
import { 
  ChevronLeft, 
  CreditCard, 
  Ticket, 
  Lock, 
  Percent, 
  CheckCircle2, 
  ShieldCheck, 
  Star,
  Crown,
  Sparkles,
  Video,
  Clock,
  ArrowRight,
  Zap,
  FileText,
  BadgeCheck,
  Check,
  X,
  HelpCircle,
  RefreshCw,
  Scale,
  Gavel,
  FileCheck,
  AlertTriangle,
  ExternalLink,
  Brain
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { LegalInfoModal } from '../components/LegalInfoModal';
import { INSTITUTIONAL_INFO } from '../data/legalAndPrivacy';

// Custom Pix Icon to match the print
const PixIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
    <path d="M6.864 3.738L2.53 8.072c-.707.707-.707 1.853 0 2.56l4.334 4.334c.707.707 1.853.707 2.56 0l4.334-4.334c.707-.707.707-1.853 0-2.56L9.424 3.738c-.707-.707-1.853-.707-2.56 0zm10.272 0l-4.334 4.334c-.707.707-.707 1.853 0 2.56l4.334 4.334c.707.707 1.853.707 2.56 0l4.334-4.334c.707-.707.707-1.853 0-2.56l-4.334-4.334c-.707-.707-1.853-.707-2.56 0zM12 14.56l-4.334 4.334c-.707.707-.707 1.853 0 2.56l4.334 4.334c.707.707 1.853.707 2.56 0l4.334-4.334c.707-.707.707-1.853 0-2.56L12 14.56z" />
  </svg>
);

export function CheckoutScreen() {
  const navigate = useNavigate();
  const { userName, joinQueue, setPagamentoConsulta, setPagamentoPremium, selectedOffer, setSelectedOffer, incrementBonus } = useStore();
  const { coupons, useCoupon } = useAdminStore();
  const [step, setStep] = useState<'discount' | 'evolution' | 'checkout'>('evolution');
  const [evolutionTab, setEvolutionTab] = useState<'complete' | 'vip' | 'psychologist' | 'basic'>(() => {
    if (selectedOffer === 'basic') return 'basic';
    if (selectedOffer === 'premium') return 'vip';
    if (selectedOffer === 'psychologist') return 'psychologist';
    return 'complete';
  });
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'pix' | null>('pix');
  const [isLoading, setIsLoading] = useState(false);
  
  const [pixData, setPixData] = useState<{ id: string, qr_code: string, qr_code_base64: string, plan?: 'basic' | 'premium' | 'psychologist' | 'complete' } | null>(null);
  const [cardUrl, setCardUrl] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<string | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [copiedPix, setCopiedPix] = useState(false);
  const pollingInterval = React.useRef<NodeJS.Timeout | null>(null);
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);

  const scrollToTop = React.useCallback(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
    window.scrollTo(0, 0);
    requestAnimationFrame(() => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0;
      }
      window.scrollTo(0, 0);
    });
  }, []);

  React.useEffect(() => {
    scrollToTop();
  }, [step, pixData, selectedOffer, evolutionTab, scrollToTop]);

  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponError, setCouponError] = useState('');
  const [showLegalModal, setShowLegalModal] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Auto-apply coupon from shareable referral link (/convite/BK, /c/BK, ?cupom= / mecura_referral_coupon_code / mecura_applied_coupon)
  React.useEffect(() => {
    if (appliedCoupon || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    let urlCode = params.get('cupom') || params.get('coupon') || params.get('ref') || params.get('afiliado');
    const cleanMatch = (window.location.pathname || '').match(/^\/(?:c|convite|cupom|desconto|parceiro)\/([^/?#]+)(?:\/([^/?#]+))?/i);
    if (cleanMatch && cleanMatch[1]) {
      urlCode = decodeURIComponent(cleanMatch[1]);
      if (cleanMatch[2]) {
        const slug = decodeURIComponent(cleanMatch[2]).toLowerCase();
        if (slug === 'essencial' || slug === 'basic') setSelectedOffer('basic');
        else if (slug === 'vip' || slug === 'premium') setSelectedOffer('premium');
        else if (slug === 'completo' || slug === 'complete' || slug === '360') setSelectedOffer('complete');
        else if (slug === 'psicologo' || slug === 'psychologist') setSelectedOffer('psychologist');
      }
    }

    const storedReferralCode = localStorage.getItem('mecura_referral_coupon_code');
    const savedAppliedStr = localStorage.getItem('mecura_applied_coupon');

    let candidateCode = (urlCode || storedReferralCode || '').trim().toUpperCase();
    if (!candidateCode && savedAppliedStr) {
      try {
        const parsed = JSON.parse(savedAppliedStr);
        if (parsed?.code) candidateCode = String(parsed.code).trim().toUpperCase();
      } catch {
        // ignore
      }
    }

    if (!candidateCode) return;

    if (!couponCode) {
      setCouponCode(candidateCode);
    }

    const matched = coupons.find(c => c.code.trim().toUpperCase() === candidateCode && c.active);
    if (matched) {
      const currentUserId = auth.currentUser?.uid;
      const currentUserEmail = auth.currentUser?.email;
      const localPatientId = localStorage.getItem('patient_id') || localStorage.getItem('mecura_patientId');
      const identifiers = [currentUserId, currentUserEmail, localPatientId].filter(Boolean) as string[];

      const isOverLimit = Boolean(matched.quantity && matched.quantity > 0 && (matched.usedCount || 0) >= matched.quantity);
      const alreadyUsedByMe = Boolean(matched.usedBy && identifiers.some(id => matched.usedBy!.includes(id)));

      if (!isOverLimit && !alreadyUsedByMe) {
        setAppliedCoupon(matched);
        localStorage.setItem('mecura_applied_coupon', JSON.stringify(matched));
      }
    }
  }, [coupons, appliedCoupon, couponCode, setSelectedOffer]);

  const getOfferBasePrice = (offer: 'basic' | 'premium' | 'psychologist' | 'complete' | null) => {
    switch (offer) {
      case 'basic': return 49.90;
      case 'psychologist': return 150.00;
      case 'premium': return 249.90;
      case 'complete': return 387.00;
      default: return 387.00;
    }
  };

  const basePrice = getOfferBasePrice(selectedOffer);
  let finalPrice = basePrice;
  if (appliedCoupon) {
    if (appliedCoupon.discountType === 'fixed') {
      finalPrice = Math.max(0, basePrice - appliedCoupon.discount);
    } else {
      finalPrice = basePrice * (1 - appliedCoupon.discount / 100);
    }
  }
  finalPrice = Math.round(finalPrice * 100) / 100;

  const handleApplyCoupon = () => {
    setCouponError('');
    if (!couponCode.trim()) return;

    const currentUserId = auth.currentUser?.uid;
    const currentUserEmail = auth.currentUser?.email;
    const localPatientId = localStorage.getItem('patient_id');
    const localUserId = localStorage.getItem('mecura_user_id');
    const identifiers = [currentUserId, currentUserEmail, localPatientId, localUserId].filter(Boolean) as string[];

    const searchCode = couponCode.trim().toUpperCase();
    const coupon = coupons.find(c => c.code.toUpperCase() === searchCode && c.active);
    
    if (coupon) {
      if (coupon.ownerId && currentUserId && coupon.ownerId === currentUserId) {
        setCouponError('Você não pode usar seu próprio cupom de indicação.');
        return;
      }
      
      // Check quantity limit across all users
      if (coupon.quantity && coupon.quantity > 0) {
        const currentCount = coupon.usedCount || 0;
        if (currentCount >= coupon.quantity) {
          setCouponError('Este cupom atingiu o limite máximo de utilizações.');
          return;
        }
      }
      
      // Check if this specific user already used it
      if (coupon.usedBy && identifiers.some(id => coupon.usedBy!.includes(id))) {
        setCouponError('Você já utilizou este cupom anteriormente. Cada cupom é válido apenas uma vez por cliente.');
        return;
      }
      
      setAppliedCoupon(coupon);
      localStorage.setItem('mecura_applied_coupon', JSON.stringify(coupon));
    } else {
      setCouponError('Cupom inválido ou inativo.');
    }
  };

  const handlePayment = async () => {
    if (!paymentMethod || !selectedOffer) return;
    setIsLoading(true);
    localStorage.setItem('last_offer', selectedOffer);

    // Se o cupom deu 100% de desconto (grátis)
    if (finalPrice <= 0) {
      handleSuccess();
      return;
    }
    
    try {
      if (appliedCoupon?.ownerId) {
        await incrementBonus(50, appliedCoupon.ownerId);
      }
    } catch (error) {
      console.warn("Coupon bonus warning:", error);
    }
    
    const currentUserId = auth.currentUser?.uid || localStorage.getItem('mecura_patientId') || undefined;

    const offerTitles: Record<string, string> = {
      complete: 'Plano Completo 360° (Médico + Psicólogo) - Mecura',
      premium: 'Acompanhamento VIP + Laudo HC (Médico) - Mecura',
      psychologist: 'Consulta + Laudo com Psicólogo Marco Antônio - Mecura',
      basic: 'Consulta Essencial Mecura'
    };

    const title = offerTitles[selectedOffer || 'complete'] || 'Consulta Mecura';
    const isPrem = selectedOffer === 'premium' || selectedOffer === 'complete';
    const installments = selectedOffer === 'complete' ? 6 : (selectedOffer === 'premium' ? 5 : 3);
    const isViaReferralLink = typeof window !== 'undefined' &&
      localStorage.getItem('mecura_referral_via_link') === 'true' &&
      (!appliedCoupon || (localStorage.getItem('mecura_referral_coupon_code') || '').trim().toUpperCase() === appliedCoupon.code.trim().toUpperCase());

    if (paymentMethod === 'pix') {
      try {
        const response = await fetchApi('/api/create-pix-payment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title,
            price: finalPrice,
            originalPrice: basePrice,
            email: auth.currentUser?.email || useStore.getState().userEmail || 'paciente@mecura.com',
            firstName: userName || 'Paciente',
            patientId: currentUserId,
            isPremium: isPrem,
            plan: selectedOffer,
            couponCode: appliedCoupon?.code || undefined,
            couponId: appliedCoupon?.id || undefined,
            affiliateName: appliedCoupon?.affiliateName || undefined,
            commissionPercentage: appliedCoupon?.commissionPercentage || 0,
            viaLink: isViaReferralLink
          })
        });
        
        if (response.ok) {
          const data = await response.json();
          if (data.id && data.qr_code && data.qr_code_base64) {
            if (typeof window !== 'undefined') {
              localStorage.setItem('mecura_pending_payment_id', data.id.toString());
              localStorage.setItem('last_offer', selectedOffer);
            }
            setPixData({
              id: data.id.toString(),
              qr_code: data.qr_code,
              qr_code_base64: data.qr_code_base64,
              plan: selectedOffer
            });
            setIsLoading(false);
            return;
          }
        } else {
          const errData = await response.json().catch(() => ({}));
          console.error("Erro MP Pix:", errData);
          setErrorToast(errData.details || errData.error || "Falha ao gerar o Pix via Mercado Pago.");
          setIsLoading(false);
          return;
        }
      } catch (err) {
        console.error("Erro ao gerar PIX: ", err);
      }
      setErrorToast("Falha ao gerar o Pix. Verifique sua conexão e tente novamente.");
      setIsLoading(false);
      return;
    }

    if (paymentMethod === 'card') {
      try {
        const response = await fetchApi('/api/create-preference', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title,
            price: finalPrice,
            originalPrice: basePrice,
            installments,
            payerEmail: auth.currentUser?.email || useStore.getState().userEmail || 'paciente@mecura.com',
            payerName: userName || 'Paciente',
            patientId: currentUserId,
            isPremium: isPrem,
            plan: selectedOffer,
            couponCode: appliedCoupon?.code || undefined,
            couponId: appliedCoupon?.id || undefined,
            affiliateName: appliedCoupon?.affiliateName || undefined,
            commissionPercentage: appliedCoupon?.commissionPercentage || 0,
            viaLink: isViaReferralLink
          })
        });

        if (response.ok) {
          const data = await response.json();
          if (data.init_point) {
            if (typeof window !== 'undefined') {
              localStorage.setItem('last_offer', selectedOffer);
            }
            setCardUrl(data.init_point);
            setIsLoading(false);
            
            try {
              const link = document.createElement('a');
              link.href = data.init_point;
              link.target = '_blank';
              link.rel = 'noopener noreferrer';
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
            } catch (e) {
              console.log("Popup contido pelo navegador, botão direto disponível.");
            }
            return;
          }
        }
        setIsLoading(false);
        setErrorToast("Não foi possível gerar a página de pagamento do Mercado Pago. Por favor, tente novamente ou pague via Pix.");
      } catch (err) {
        console.error("Erro ao iniciar pagamento com cartão: ", err);
        setIsLoading(false);
        setErrorToast("Erro de conexão ao abrir o Mercado Pago. Verifique sua internet e tente novamente.");
      }
      return;
    }
    
    setIsLoading(false);
  };

  const handleSuccess = async (mpIdCustom?: string, overridePlan?: 'basic' | 'premium' | 'psychologist' | 'complete') => {
    setIsLoading(false);
    setSuccessToast("Pagamento confirmado com sucesso! Liberando acesso...");
    const urlPlan = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('plan') : null;
    const validPlans = ['basic', 'premium', 'psychologist', 'complete'];
    const rawOffer =
      (overridePlan && validPlans.includes(overridePlan) ? overridePlan : null) ||
      (pixData?.plan && validPlans.includes(pixData.plan) ? pixData.plan : null) ||
      (urlPlan && validPlans.includes(urlPlan) ? urlPlan : null) ||
      (useStore.getState().selectedOffer && validPlans.includes(useStore.getState().selectedOffer as string) ? useStore.getState().selectedOffer : null) ||
      (selectedOffer && validPlans.includes(selectedOffer) ? selectedOffer : null) ||
      (typeof window !== 'undefined' && validPlans.includes(localStorage.getItem('last_offer') || '') ? localStorage.getItem('last_offer') : null) ||
      'basic';

    const resolvedOffer = rawOffer as 'basic' | 'premium' | 'psychologist' | 'complete';
    const isPrem = resolvedOffer === 'premium' || resolvedOffer === 'complete';
    const isPsicoOnly = resolvedOffer === 'psychologist';
    const targetQueueType = isPsicoOnly ? 'psychologist' : 'doctor';
    const finalPlan = resolvedOffer;
    const allowDualChat = finalPlan === 'complete';

    const st = useStore.getState();
    const patientUid = auth.currentUser?.uid || st.patientId || (typeof window !== 'undefined' ? (localStorage.getItem('mecura_patientId') || localStorage.getItem('patient_id')) : '') || ('paciente_' + Date.now());
    const patientName = auth.currentUser?.displayName || (typeof window !== 'undefined' ? localStorage.getItem('mecura_patient_name') : '') || userName || st.userName || 'Paciente';
    const patientEmail = auth.currentUser?.email || st.userEmail || '';
    const patientPhone = st.userPhone || '';
    const patientCpf = st.userCpf || '';

    const savedCouponStr = typeof window !== 'undefined' ? localStorage.getItem('mecura_applied_coupon') : null;
    const referralCodeFallback = typeof window !== 'undefined' ? localStorage.getItem('mecura_referral_coupon_code') : null;
    const couponToConsume: Coupon | null =
      appliedCoupon ||
      (savedCouponStr ? (() => { try { return JSON.parse(savedCouponStr); } catch { return null; } })() : null) ||
      (referralCodeFallback ? coupons.find(c => c.code.trim().toUpperCase() === referralCodeFallback.trim().toUpperCase()) || null : null);

    const isViaReferralLink = typeof window !== 'undefined' &&
      localStorage.getItem('mecura_referral_via_link') === 'true' &&
      Boolean(couponToConsume && (!referralCodeFallback || referralCodeFallback.trim().toUpperCase() === couponToConsume.code.trim().toUpperCase()));

    const offerBaseVal = getOfferBasePrice(finalPlan);
    const paidAmount = finalPrice !== undefined ? finalPrice : offerBaseVal;
    const commPct = Number(couponToConsume?.commissionPercentage || 0);
    const { commissionValue: commVal } = calculateAffiliateCommission({
      paidPrice: paidAmount,
      commissionPercentage: commPct,
      planKey: finalPlan
    });
    const resolvedPaymentId = String(mpIdCustom || pixData?.id || ('mp_' + finalPlan + '_' + Date.now()));

    setPagamentoPremium(isPrem);
    setPagamentoConsulta(true);
    if (typeof window !== 'undefined') {
      localStorage.setItem('mecura_patientId', patientUid);
      localStorage.setItem('mecura_pagamento', 'true');
      localStorage.setItem('mecura_payment_approved_at', Date.now().toString());
      localStorage.setItem('last_offer', finalPlan);
      if (isPrem) {
        localStorage.setItem('mecura_premium', 'true');
      } else {
        localStorage.removeItem('mecura_premium');
      }
      localStorage.removeItem('mecura_consultation_finished');
      localStorage.removeItem('mecura_consultation_active');
      localStorage.removeItem('mecura_queue_display_pos');
      localStorage.removeItem('mecura_queue_entered_at');
      localStorage.removeItem('mecura_queue_notified_10m');
      localStorage.removeItem('mecura_pending_payment_id');
    }
    useStore.setState({
      patientId: patientUid,
      isConsultationFinished: false,
      consultationActive: false,
      inQueue: true,
      pagamento_consulta: true,
      pagamento_premium: isPrem,
      selectedOffer: finalPlan
    });

    const planTypeNames: Record<string, string> = {
      complete: 'Plano Completo VIP (Médico + Psicólogo)',
      premium: 'Acompanhamento VIP (Médico)',
      psychologist: 'Consulta com Psicólogo + Laudo',
      basic: 'Consulta Essencial (Médico)'
    };

    const professionalNames: Record<string, string> = {
      complete: 'Dr. Guilherme T. Dias (CRM 17259) & Marco Antônio Boastik (CRP 08/49215)',
      premium: 'Dr. Guilherme T. Dias (CRM 17259)',
      psychologist: 'Marco Antônio Boastik (CRP 08/49215)',
      basic: 'Dr. Guilherme T. Dias (CRM 17259)'
    };

    // 1. Update user document first so queue guards immediately see active paid status
    try {
      if (patientUid) {
        await setDoc(doc(db, 'users', patientUid), {
          pagamento_consulta: true,
          pagamento_premium: isPrem,
          hasPaid: true,
          isPaid: true,
          plan: finalPlan,
          selectedOffer: finalPlan,
          tier: isPrem ? 'Premium' : 'basic',
          queueType: targetQueueType,
          allowDualChat,
          isPremium: isPrem,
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
      console.error("Erro ao atualizar documento do usuário:", e);
    }

    // 2. Record payment metadata in payments collection only when a real numeric Mercado Pago payment ID exists
    if (/^\d+$/.test(resolvedPaymentId) && paidAmount > 0) {
      try {
        await setDoc(doc(db, 'payments', resolvedPaymentId), {
          mpId: resolvedPaymentId,
          type: planTypeNames[finalPlan] || 'Consulta Médica',
          grossValue: paidAmount,
          originalValue: offerBaseVal,
          plan: finalPlan,
          selectedOffer: finalPlan,
          queueType: targetQueueType,
          allowDualChat,
          isPremium: isPrem,
          isRealMpPayment: true,
          patientName: patientName || 'Paciente',
          payerName: patientName || 'Paciente',
          patientEmail: patientEmail || '',
          payerEmail: patientEmail || '',
          patientPhone: patientPhone || '',
          patientCpf: patientCpf || '',
          patientId: patientUid || '',
          professional: professionalNames[finalPlan] || 'Dr. Guilherme T. Dias (CRM 17259)',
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

    // 3. Consume coupon for this user & record affiliate commission
    if (couponToConsume) {
      try {
        const uid = patientUid || 'paciente_' + Date.now().toString(36);
        const uemail = patientEmail || undefined;
        await useCoupon(couponToConsume.id || couponToConsume.code, uid, uemail, {
          planName: planTypeNames[finalPlan] || 'Consulta Mecura',
          planKey: finalPlan,
          price: paidAmount,
          originalPrice: offerBaseVal,
          discountApplied: Number((offerBaseVal - paidAmount).toFixed(2)),
          isPremium: isPrem,
          userName: patientName,
          userPhone: patientPhone,
          userCpf: patientCpf,
          viaLink: isViaReferralLink,
          paymentId: resolvedPaymentId
        });
        if (typeof window !== 'undefined') {
          localStorage.removeItem('mecura_applied_coupon');
          localStorage.removeItem('mecura_referral_coupon_code');
          localStorage.removeItem('mecura_referral_via_link');
        }
      } catch (e) {
        console.error("Erro ao registrar uso do cupom:", e);
      }
    }

    // 4. Join waiting queue immediately
    try {
      await joinQueue({
        id: patientUid,
        patientName: patientName,
        email: patientEmail,
        phone: patientPhone,
        cpf: patientCpf,
        birthDate: st.userBirthDate || '',
        answers: st.answers || {},
        isPremium: isPrem,
        plan: finalPlan,
        queueType: targetQueueType,
        allowDualChat,
        selectedOffer: finalPlan,
        freshPayment: true,
        pagamento_consulta: true,
        pagamento_premium: isPrem,
        hasPaid: true,
        isPaid: true
      } as any);
    } catch (err) {
      console.error("Erro ao ingressar na fila pós-pagamento:", err);
    }

    setTimeout(() => {
      navigate('/queue');
    }, 600);
  };

  React.useEffect(() => {
    const activePaymentId = pixData?.id || (typeof window !== 'undefined' ? localStorage.getItem('mecura_pending_payment_id') : null);
    let isHandled = false;

    const checkPaymentNow = async () => {
      if (isHandled) return;
      const payId = pixData?.id || (typeof window !== 'undefined' ? localStorage.getItem('mecura_pending_payment_id') : null);
      if (payId) {
        try {
          const res = await fetchApi(`/api/payment-status/${payId}`);
          if (res.ok) {
            const data = await res.json();
            if (data.status === 'approved' || data.status === 'completed') {
              isHandled = true;
              if (pollingInterval.current) clearInterval(pollingInterval.current);
              handleSuccess(payId, data.plan);
              return;
            }
          }
        } catch (e) {
          console.error(e);
        }
      }

      const currentUid = auth.currentUser?.uid || useStore.getState().patientId || (typeof window !== 'undefined' ? localStorage.getItem('mecura_patientId') : null);
      if (currentUid) {
        try {
          const vRes = await fetchApi('/api/verify-patient-payment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              patientId: currentUid,
              email: auth.currentUser?.email || useStore.getState().userEmail || ''
            })
          });
          if (vRes.ok) {
            const vData = await vRes.json();
            if ((vData.paid || vData.hasActivePaidConsultation) && (vData.status === 'waiting' || vData.status === 'in-consultation')) {
              isHandled = true;
              if (pollingInterval.current) clearInterval(pollingInterval.current);
              const backendPlan = vData.queueEntry?.plan || vData.userData?.plan;
              handleSuccess(payId || undefined, backendPlan);
            }
          }
        } catch (e) {
          // ignore
        }
      }
    };

    if (activePaymentId) {
      checkPaymentNow();
      pollingInterval.current = setInterval(checkPaymentNow, 3000);
    }

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkPaymentNow();
      }
    };
    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);

    return () => {
      if (pollingInterval.current) clearInterval(pollingInterval.current);
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
    };
  }, [pixData]);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paymentParam = params.get('payment');
    const paymentId = params.get('payment_id') || params.get('collection_id');
    const statusParam = params.get('status') || params.get('collection_status');
    const planParam = params.get('plan') as 'basic' | 'premium' | 'psychologist' | 'complete' | null;

    if (!paymentId && !statusParam && !paymentParam) {
      const st = useStore.getState();
      const isFinished = st.isConsultationFinished || (typeof window !== 'undefined' && localStorage.getItem('mecura_consultation_finished') === 'true');
      const approvedAtRaw = typeof window !== 'undefined' ? Number(localStorage.getItem('mecura_payment_approved_at') || 0) : 0;
      const isRecentlyApproved = approvedAtRaw > 0 && (Date.now() - approvedAtRaw) < 120000;
      if (!isFinished && (st.inQueue || isRecentlyApproved) && typeof window !== 'undefined' && localStorage.getItem('mecura_pagamento') === 'true') {
        navigate('/queue');
        return;
      }
    }
    
    if (paymentParam === 'failed' || paymentParam === 'cancelled' || statusParam === 'rejected') {
      if (planParam && ['basic', 'premium', 'psychologist', 'complete'].includes(planParam)) {
        setSelectedOffer(planParam);
      } else {
        setSelectedOffer('basic');
      }
      setStep('checkout');
      setPaymentMethod('card');
      setPagamentoConsulta(false);
      if (typeof window !== 'undefined') {
        localStorage.removeItem('mecura_pagamento');
        localStorage.removeItem('mecura_consultation_active');
      }
      setErrorToast('O pagamento com cartão não foi concluído ou foi recusado pelo Mercado Pago. Você pode tentar novamente com outro cartão ou pagar via Pix.');
      window.history.replaceState({}, '', window.location.pathname);
      return;
    }

    if (statusParam === 'approved' || (paymentId && statusParam === 'approved') || paymentParam === 'success') {
      setIsLoading(true);
      if (paymentId) {
        fetch(`/api/payment-status/${paymentId}`)
          .then(res => res.json())
          .then(data => {
            setIsLoading(false);
            window.history.replaceState({}, '', window.location.pathname);
            handleSuccess(paymentId, data.plan || planParam || undefined);
          })
          .catch(err => {
            setIsLoading(false);
            console.error("Erro ao verificar pagamento MP, aplicando aprovação:", err);
            window.history.replaceState({}, '', window.location.pathname);
            handleSuccess(paymentId, planParam || undefined);
          });
      } else {
        setIsLoading(false);
        window.history.replaceState({}, '', window.location.pathname);
        handleSuccess(undefined, planParam || undefined);
      }
      return;
    }

    if (!selectedOffer) {
      const savedOffer = localStorage.getItem('last_offer');
      if (savedOffer === 'basic' || savedOffer === 'premium' || savedOffer === 'psychologist' || savedOffer === 'complete') {
        setSelectedOffer(savedOffer as any);
        if (savedOffer === 'basic') setEvolutionTab('basic');
        else if (savedOffer === 'premium') setEvolutionTab('vip');
        else if (savedOffer === 'psychologist') setEvolutionTab('psychologist');
        else setEvolutionTab('complete');
      } else {
        setSelectedOffer('complete');
        setEvolutionTab('complete');
      }
    } else {
      localStorage.setItem('last_offer', selectedOffer);
      if (selectedOffer === 'basic') setEvolutionTab('basic');
      else if (selectedOffer === 'premium') setEvolutionTab('vip');
      else if (selectedOffer === 'psychologist') setEvolutionTab('psychologist');
      else if (selectedOffer === 'complete') setEvolutionTab('complete');
    }
  }, [selectedOffer, navigate, setSelectedOffer, setPagamentoConsulta]);

  if (!selectedOffer) {
    return null;
  }

  return (
    <div className="flex flex-col min-h-full bg-[#000000] text-white overflow-hidden relative">
      {/* Header */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="absolute top-0 left-0 right-0 p-6 z-20 flex justify-between items-center bg-[#000000]/85 backdrop-blur-xl border-b border-white/5"
      >
        <button 
          onClick={() => {
            if (step === 'checkout') setStep('evolution');
            else if (step === 'evolution') setStep('discount');
            else navigate(-1);
            scrollToTop();
          }}
          className="w-10 h-10 rounded-full flex items-center justify-center bg-white/5 border border-white/10 hover:bg-white/10 transition-all"
        >
          <ChevronLeft className="w-5 h-5 text-white" />
        </button>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-mecura-neon/10 border border-mecura-neon/20 shadow-[0_0_15px_rgba(166,255,0,0.1)]">
          <Lock className="w-3.5 h-3.5 text-mecura-neon" />
          <span className="text-[10px] font-bold text-mecura-neon uppercase tracking-widest">
            {step === 'evolution' ? 'Suporte & Salvo-Conduto' : 'Pagamento Seguro'}
          </span>
        </div>
      </motion.div>

      <div 
        ref={scrollContainerRef}
        className={`flex-1 overflow-y-auto pt-24 ${step === 'evolution' ? 'pb-52' : 'pb-40'} px-4 sm:px-6 flex flex-col relative z-10`}
      >
        <AnimatePresence mode="wait">
          {pixData ? (
            <motion.div 
              key="pix"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex flex-col items-center pt-6"
            >
              <div className={`w-20 h-20 rounded-full flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(0,0,0,0.5)] ${selectedOffer === 'basic' ? 'bg-[#A6FF00]/10 border border-[#A6FF00]/20' : 'bg-[#A6FF00]/10 border border-[#A6FF00]/20'}`}>
                 <PixIcon className={`w-10 h-10 ${selectedOffer === 'basic' ? 'text-mecura-neon' : 'text-[#A6FF00]'}`} />
              </div>

              <h2 className="text-2xl font-bold text-center text-white mb-2 tracking-tight">Escaneie o QR Code</h2>
              <p className="text-[#8A8A9E] text-center text-[15px] mb-8 max-w-[280px] font-light">Pague via Pix agora para liberar seu acesso imediatamente dentro do app.</p>

              <div className="bg-white p-5 rounded-[32px] mb-8 shadow-2xl relative group">
                <img 
                  src={`data:image/png;base64,${pixData.qr_code_base64}`} 
                  alt="Pix QR Code" 
                  className="w-56 h-56 mx-auto relative z-10"
                />
                <div className="absolute inset-0 border-[6px] border-mecura-neon/20 rounded-[32px] animate-pulse -z-10" />
              </div>

              <div className="w-full bg-[#12121A] rounded-[32px] p-6 border border-white/5 mb-8 shadow-xl">
                <p className="text-[#8A8A9E] text-[10px] uppercase font-bold tracking-widest text-center mb-4">Código Pix Copia e Cola</p>
                <div className="bg-[#050508] border border-white/5 p-4 rounded-2xl flex items-center gap-3">
                  <span className="text-[12px] text-[#8A8A9E] truncate font-mono text-left flex-1">{pixData.qr_code}</span>
                  <button 
                    onClick={() => {
                      navigator.clipboard.writeText(pixData.qr_code);
                      setCopiedPix(true);
                      setTimeout(() => setCopiedPix(false), 2500);
                    }}
                    className="bg-mecura-neon/10 hover:bg-mecura-neon/20 text-mecura-neon p-3 rounded-xl transition-colors border border-mecura-neon/20 flex items-center gap-1.5"
                  >
                    {copiedPix ? <Check className="w-5 h-5" /> : <Ticket className="w-5 h-5" />}
                    {copiedPix && <span className="text-[11px] font-bold">Copiado!</span>}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-3 py-4 bg-mecura-neon/5 px-6 rounded-full border border-mecura-neon/10">
                <div className="w-2.5 h-2.5 bg-mecura-neon rounded-full animate-pulse shadow-[0_0_10px_#A6FF00]" />
                <span className="text-mecura-neon text-sm font-bold tracking-widest uppercase">Aguardando confirmação...</span>
              </div>

              <button 
                onClick={() => setPixData(null)}
                className="mt-8 text-[#8A8A9E] text-sm font-medium hover:text-white transition-colors underline decoration-white/20 underline-offset-4"
              >
                Escolher outro pagamento
              </button>
            </motion.div>
          ) : cardUrl ? (
            <motion.div 
              key="card"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex flex-col items-center pt-6"
            >
              <div className="w-20 h-20 rounded-full flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(0,0,0,0.5)] bg-mecura-neon/10 border border-mecura-neon/20">
                 <CreditCard className="w-10 h-10 text-mecura-neon" />
              </div>

              <h2 className="text-2xl font-bold text-center text-white mb-2 tracking-tight">Checkout Mercado Pago</h2>
              <p className="text-[#8A8A9E] text-center text-[15px] mb-6 max-w-[340px] font-light">
                Clique no botão abaixo para abrir a página de pagamento seguro do Mercado Pago.
              </p>

              {/* Botão de Link Direto (Imune a Bloqueadores de Popup no Mobile) */}
              <a
                href={cardUrl || '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-4 px-6 rounded-2xl bg-mecura-neon text-black font-extrabold text-[15px] flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(166,255,0,0.35)] hover:shadow-[0_0_35px_rgba(166,255,0,0.5)] transition-all mb-4"
              >
                <CreditCard className="w-5 h-5 text-black" />
                <span>Ir para Pagamento Mercado Pago</span>
                <ExternalLink className="w-4 h-4 text-black shrink-0" />
              </a>

              <div className="w-full bg-[#12121A] rounded-[24px] p-5 border border-white/5 mb-4 shadow-xl text-left">
                <div className="flex items-center gap-2 mb-2">
                  <ShieldCheck className="w-5 h-5 text-mecura-neon shrink-0" />
                  <span className="text-white font-bold text-sm">Ambiente 100% Criptografado</span>
                </div>
                <p className="text-[#8A8A9E] text-xs leading-relaxed mb-3">
                  Pague com Visa, Mastercard, Elo, Hipercard ou Amex em até {selectedOffer === 'basic' ? '3x' : '5x'} com proteção Mercado Pago.
                </p>
                <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 text-[11px] text-amber-200/90 leading-relaxed">
                  <strong className="text-amber-400 block mb-0.5">⚠️ Regra de Segurança do Mercado Pago:</strong>
                  O Mercado Pago proíbe compras onde o pagador usa o mesmo titular/CPF da conta recebedora (autofinanciamento). Caso esteja testando com seu próprio cartão, utilize uma aba anônima e outro CPF/cartão, ou libere o acesso diretamente pelo botão abaixo.
                </div>
              </div>

              <div className="flex items-center gap-3 py-3 bg-mecura-neon/5 px-5 rounded-full border border-mecura-neon/10">
                <div className="w-2.5 h-2.5 bg-mecura-neon rounded-full animate-pulse shadow-[0_0_10px_#A6FF00]" />
                <span className="text-mecura-neon text-xs font-bold tracking-widest uppercase">Aguardando pagamento...</span>
              </div>

              <button 
                onClick={() => setCardUrl(null)}
                className="mt-6 text-[#8A8A9E] text-sm font-medium hover:text-white transition-colors underline decoration-white/20 underline-offset-4"
              >
                Escolher outro pagamento
              </button>
            </motion.div>
          ) : step === 'discount' ? (
            <motion.div 
              key="discount"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex flex-col items-center text-center pt-4"
            >
              {/* Top Badge Icon */}
              <div className="w-24 h-24 rounded-full flex items-center justify-center mb-6 relative bg-mecura-neon/10 shadow-[0_0_45px_rgba(166,255,0,0.2)] border border-mecura-neon/30">
                <Percent className="w-11 h-11 text-mecura-neon" strokeWidth={2.5} />
              </div>
              
              <h2 className="text-[32px] sm:text-[34px] font-serif font-bold mb-8 leading-[1.15] text-white tracking-tight">
                {userName || 'Olá'}, hoje<br />
                você tem um <span className="italic font-light">desconto</span><br />
                especial:
              </h2>

              {/* Offer Card 49,90 */}
              <div className="w-full bg-gradient-to-br from-[#12121A] to-[#0A0A0F] rounded-[36px] p-7 sm:p-8 border border-white/5 relative overflow-hidden shadow-2xl">
                <div className="absolute top-0 right-0 w-44 h-44 bg-mecura-neon/10 blur-[60px] rounded-full pointer-events-none" />
                
                <div className="flex items-center justify-between mb-3 relative z-10">
                  <span className="text-[#8A8A9E] text-lg line-through decoration-[#8A8A9E]/60 font-medium">De: R$ 380</span>
                  <span className="bg-mecura-neon/15 border border-mecura-neon/30 text-mecura-neon text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded-full">
                    87% OFF HOJE
                  </span>
                </div>

                <div className="text-[68px] sm:text-[76px] font-black text-mecura-neon mb-2 tracking-tighter drop-shadow-[0_0_25px_rgba(166,255,0,0.25)] relative z-10 leading-none">
                  R$ 49<span className="text-[38px] sm:text-[42px]">,90</span>
                </div>
                
                <p className="text-[#8A8A9E] text-xs font-medium mb-8 relative z-10 text-left">
                  Ou em até 3x no cartão de crédito • Acesso imediato
                </p>

                <div className="space-y-4 text-left relative z-10 border-t border-white/5 pt-6">
                  <div className="flex items-start gap-3.5">
                    <div className="w-7 h-7 rounded-full bg-mecura-neon/10 flex items-center justify-center shrink-0 mt-0.5">
                      <CheckCircle2 className="w-4 h-4 text-mecura-neon" />
                    </div>
                    <div>
                      <p className="text-white text-[15px] font-semibold leading-snug">Não precisa agendar!</p>
                      <p className="text-[#8A8A9E] text-[13px] leading-relaxed">O médico regulador já está on-line para te atender agora.</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="w-7 h-7 rounded-full bg-mecura-neon/10 flex items-center justify-center shrink-0 mt-0.5">
                      <ShieldCheck className="w-4 h-4 text-mecura-neon" />
                    </div>
                    <div>
                      <p className="text-white text-[15px] font-semibold leading-snug">Avaliação clínica individualizada</p>
                      <p className="text-[#8A8A9E] text-[13px] leading-relaxed">Ele vai avaliar seu histórico clínico, sintomas e indicar a melhor conduta.</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="w-7 h-7 rounded-full bg-mecura-neon/10 flex items-center justify-center shrink-0 mt-0.5">
                      <FileText className="w-4 h-4 text-mecura-neon" />
                    </div>
                    <div>
                      <p className="text-white text-[15px] font-semibold leading-snug">Receita Digital Oficial ICP-Brasil</p>
                      <p className="text-[#8A8A9E] text-[13px] leading-relaxed">Prescrição médica válida nacionalmente para farmácias e importadoras.</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="w-7 h-7 rounded-full bg-mecura-neon/10 flex items-center justify-center shrink-0 mt-0.5">
                      <Zap className="w-4 h-4 text-mecura-neon" />
                    </div>
                    <div>
                      <p className="text-white text-[15px] font-semibold leading-snug">Protocolo terapêutico inicial</p>
                      <p className="text-[#8A8A9E] text-[13px] leading-relaxed">Instruções claras de miligramagem e introdução segura de fitocanabinoides.</p>
                    </div>
                  </div>
                </div>

                {/* Assurance note */}
                <div className="mt-7 pt-4 border-t border-white/5 flex items-center justify-center gap-2 text-[#8A8A9E] text-xs">
                  <BadgeCheck className="w-4 h-4 text-mecura-neon" />
                  <span>Emissão conforme normas do CFM e Anvisa</span>
                </div>
              </div>
            </motion.div>
          ) : step === 'evolution' ? (
            /* STEP 2: TELA DE EVOLUÇÃO / UPGRADE (ENQUADRAMENTO UNIFORME, CENTRALIZADO E HARMONIOSO) */
            <motion.div 
              key="evolution"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.35 }}
              className="flex flex-col items-center pt-1 w-full max-w-lg mx-auto"
            >
              {/* Badge Top Header */}
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-mecura-neon/10 border border-mecura-neon/30 mb-3 shadow-[0_0_20px_rgba(166,255,0,0.15)]"
              >
                <Scale className="w-3.5 h-3.5 text-mecura-neon" />
                <span className="text-[10px] sm:text-[11px] font-black text-mecura-neon uppercase tracking-wider">
                  Dossiê Pericial & Salvo-Conduto
                </span>
              </motion.div>

              {/* Título Principal Centralizado e Uniforme */}
              <h2 className="text-[22px] sm:text-[26px] font-bold text-center mb-2 leading-tight text-white tracking-tight px-2">
                {userName || 'Lucas'}, garanta <span className="text-transparent bg-clip-text bg-gradient-to-r from-mecura-neon via-white to-mecura-neon">80% do caminho</span><br />
                para o seu Salvo-Conduto (HC)
              </h2>

              <p className="text-[#9A9AB5] text-center text-[12px] sm:text-[13px] mb-4 max-w-[360px] leading-relaxed px-2">
                Para plantar ou transportar cannabis legalmente sem risco de apreensão policial, a Justiça exige <strong className="text-white">Laudo Pericial Circunstanciado</strong> e <strong className="text-white">Relatório Evolutivo</strong>. No VIP, todo o dossiê já está incluso!
              </p>

              {/* RÉGUA VISUAL DE 80% DO HABEAS CORPUS / SALVO-CONDUTO */}
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.1 }}
                className="w-full bg-gradient-to-br from-[#12190E] via-[#0E130B] to-[#0A0E08] border border-mecura-neon/30 rounded-[22px] p-4 mb-4 relative overflow-hidden shadow-[0_0_25px_rgba(166,255,0,0.1)]"
              >
                <div className="absolute -top-10 -right-10 w-32 h-32 bg-mecura-neon/15 blur-[40px] rounded-full pointer-events-none" />

                <div className="flex items-center justify-between gap-2 mb-2 relative z-10">
                  <div className="flex items-center gap-1.5">
                    <Gavel className="w-4 h-4 text-mecura-neon" />
                    <span className="text-[11px] font-black text-white uppercase tracking-wider">
                      Caminho do Salvo-Conduto
                    </span>
                  </div>
                  <span className="text-[10px] font-black text-black bg-mecura-neon px-2.5 py-0.5 rounded-full shadow-sm">
                    80% Pronto no VIP
                  </span>
                </div>

                {/* Animated Progress Bar */}
                <div className="w-full h-2.5 bg-black/80 rounded-full overflow-hidden p-0.5 border border-white/10 mb-2.5 relative z-10">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: "80%" }}
                    transition={{ duration: 1, delay: 0.2, ease: "easeOut" }}
                    className="h-full bg-gradient-to-r from-mecura-neon via-[#D5FF66] to-mecura-neon rounded-full shadow-[0_0_12px_rgba(166,255,0,0.8)]"
                  />
                </div>

                {/* 3 Passos Uniformes */}
                <div className="grid grid-cols-3 gap-1.5 text-[10px] sm:text-[11px] text-center relative z-10">
                  <div className="bg-white/5 rounded-xl p-2 border border-white/5 flex flex-col items-center justify-center">
                    <span className="text-mecura-neon font-black mb-0.5">Passo 1</span>
                    <span className="text-white font-medium leading-tight">Laudo Pericial Inicial</span>
                  </div>
                  <div className="bg-white/5 rounded-xl p-2 border border-white/5 flex flex-col items-center justify-center">
                    <span className="text-mecura-neon font-black mb-0.5">Passo 2</span>
                    <span className="text-white font-medium leading-tight">Relatório 90d</span>
                  </div>
                  <div className="bg-white/5 rounded-xl p-2 border border-white/5 flex flex-col items-center justify-center">
                    <span className="text-[#8A8A9E] font-semibold mb-0.5">Passo 3</span>
                    <span className="text-[#8A8A9E] font-medium leading-tight">HC Concedido</span>
                  </div>
                </div>

                <div className="mt-2.5 pt-2 border-t border-white/5 flex items-center justify-center gap-1.5 text-[11px] text-[#9A9AB5] text-center relative z-10">
                  <FileCheck className="w-3.5 h-3.5 text-mecura-neon shrink-0" />
                  <span>Economia de até R$ 1.500 em perícias médicas avulsas.</span>
                </div>
              </motion.div>

              {/* TABS SEGMENTADAS DOS 4 PLANOS (GRID RESPONSIVA 2x2 ou 4 colunas) */}
              <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#0F0F17] p-1.5 rounded-2xl border border-white/10 mb-4">
                {/* Tab 1: Completo 360° (Médico + Psicólogo) */}
                <button
                  type="button"
                  onClick={() => {
                    setEvolutionTab('complete');
                    setSelectedOffer('complete');
                  }}
                  className={`relative py-2 px-1.5 rounded-xl text-center flex flex-col items-center justify-center transition-all ${
                    evolutionTab === 'complete' ? 'text-black' : 'text-[#8A8A9E] hover:text-white'
                  }`}
                >
                  {evolutionTab === 'complete' && (
                    <motion.div
                      layoutId="activeEvolutionPill"
                      className="absolute inset-0 bg-mecura-neon rounded-xl shadow-[0_0_20px_rgba(166,255,0,0.3)]"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    />
                  )}
                  <div className="relative z-10 flex flex-col items-center w-full">
                    <span className={`text-[9px] uppercase tracking-wider font-black px-1.5 py-0.5 rounded-full mb-0.5 ${
                      evolutionTab === 'complete' ? 'bg-black/20 text-black' : 'bg-mecura-neon/15 text-mecura-neon'
                    }`}>
                      ⭐ Mais Completo
                    </span>
                    <span className="text-[11px] sm:text-xs font-bold flex items-center gap-1 truncate max-w-full">
                      <Sparkles className="w-3 h-3 fill-current shrink-0" />
                      Médico + Psico
                    </span>
                    <span className="text-[11px] font-black mt-0.5">
                      R$ 387,00
                    </span>
                  </div>
                </button>

                {/* Tab 2: VIP Médico (R$ 249,90) */}
                <button
                  type="button"
                  onClick={() => {
                    setEvolutionTab('vip');
                    setSelectedOffer('premium');
                  }}
                  className={`relative py-2 px-1.5 rounded-xl text-center flex flex-col items-center justify-center transition-all ${
                    evolutionTab === 'vip' ? 'text-black' : 'text-[#8A8A9E] hover:text-white'
                  }`}
                >
                  {evolutionTab === 'vip' && (
                    <motion.div
                      layoutId="activeEvolutionPill"
                      className="absolute inset-0 bg-amber-400 rounded-xl shadow-[0_0_20px_rgba(251,191,36,0.3)]"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    />
                  )}
                  <div className="relative z-10 flex flex-col items-center w-full">
                    <span className={`text-[9px] uppercase tracking-wider font-black px-1.5 py-0.5 rounded-full mb-0.5 ${
                      evolutionTab === 'vip' ? 'bg-black/20 text-black' : 'bg-amber-400/15 text-amber-300'
                    }`}>
                      ⚖️ Laudo HC
                    </span>
                    <span className="text-[11px] sm:text-xs font-bold flex items-center gap-1 truncate max-w-full">
                      <Crown className="w-3 h-3 fill-current shrink-0" />
                      VIP Médico
                    </span>
                    <span className="text-[11px] font-black mt-0.5">
                      R$ 249,90
                    </span>
                  </div>
                </button>

                {/* Tab 3: Psicólogo Avulso (R$ 150,00) */}
                <button
                  type="button"
                  onClick={() => {
                    setEvolutionTab('psychologist');
                    setSelectedOffer('psychologist');
                  }}
                  className={`relative py-2 px-1.5 rounded-xl text-center flex flex-col items-center justify-center transition-all ${
                    evolutionTab === 'psychologist' ? 'text-black' : 'text-[#8A8A9E] hover:text-white'
                  }`}
                >
                  {evolutionTab === 'psychologist' && (
                    <motion.div
                      layoutId="activeEvolutionPill"
                      className="absolute inset-0 bg-purple-400 rounded-xl shadow-[0_0_20px_rgba(192,132,252,0.3)]"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    />
                  )}
                  <div className="relative z-10 flex flex-col items-center w-full">
                    <span className={`text-[9px] uppercase tracking-wider font-black px-1.5 py-0.5 rounded-full mb-0.5 ${
                      evolutionTab === 'psychologist' ? 'bg-black/20 text-black' : 'bg-purple-500/15 text-purple-300'
                    }`}>
                      🧠 Saúde Mental
                    </span>
                    <span className="text-[11px] sm:text-xs font-bold flex items-center gap-1 truncate max-w-full">
                      <Brain className="w-3 h-3 shrink-0" />
                      Psicólogo + Laudo
                    </span>
                    <span className="text-[11px] font-black mt-0.5">
                      R$ 150,00
                    </span>
                  </div>
                </button>

                {/* Tab 4: Consulta Essencial (R$ 49,90) */}
                <button
                  type="button"
                  onClick={() => {
                    setEvolutionTab('basic');
                    setSelectedOffer('basic');
                  }}
                  className={`relative py-2 px-1.5 rounded-xl text-center flex flex-col items-center justify-center transition-all ${
                    evolutionTab === 'basic' ? 'text-white' : 'text-[#8A8A9E] hover:text-white'
                  }`}
                >
                  {evolutionTab === 'basic' && (
                    <motion.div
                      layoutId="activeEvolutionPill"
                      className="absolute inset-0 bg-white/10 rounded-xl"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    />
                  )}
                  <div className="relative z-10 flex flex-col items-center w-full">
                    <span className="text-[9px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded-full mb-0.5 bg-white/5 text-[#8A8A9E]">
                      🌱 Entrada
                    </span>
                    <span className="text-[11px] sm:text-xs font-bold truncate max-w-full">
                      Essencial Chat
                    </span>
                    <span className="text-[11px] font-semibold mt-0.5">
                      R$ 49,90
                    </span>
                  </div>
                </button>
              </div>

              {/* CONTEÚDO DAS ABAS (COM ANIMAÇÃO SUAVE) */}
              <AnimatePresence mode="wait">
                {evolutionTab === 'complete' ? (
                  /* ABA 1: COMPLETO 360° (MÉDICO + PSICÓLOGO) - R$ 387,00 */
                  <motion.div 
                    key="tab-complete"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.2 }}
                    className="w-full bg-gradient-to-br from-[#161D1A] via-[#10151E] to-[#0A0D14] rounded-[24px] p-4 sm:p-5 border-2 border-mecura-neon/60 relative overflow-hidden shadow-[0_0_30px_rgba(166,255,0,0.18)]"
                  >
                    <div className="absolute top-0 right-0 w-44 h-44 bg-mecura-neon/15 blur-[55px] rounded-full pointer-events-none" />
                    <div className="absolute bottom-0 left-0 w-36 h-36 bg-purple-500/10 blur-[50px] rounded-full pointer-events-none" />

                    {/* Header Centralizado */}
                    <div className="text-center mb-3.5 relative z-10">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-mecura-neon/15 border border-mecura-neon/30 text-mecura-neon text-[10px] font-black uppercase tracking-wider mb-2">
                        <Sparkles className="w-3 h-3 fill-mecura-neon" />
                        ⭐ O Mais Completo • Dossiê Blindado HC
                      </div>
                      <h3 className="text-lg sm:text-xl font-bold text-white flex items-center justify-center gap-2">
                        Plano Completo 360°
                        <Sparkles className="w-4 h-4 text-mecura-neon fill-mecura-neon" />
                      </h3>
                      <p className="text-[#9A9AB5] text-xs mt-0.5">
                        Médico (Vídeo 45 min) + Psicólogo Clínico + Dossiê Duplo HC
                      </p>
                    </div>

                    {/* Especialistas Inclusos no Completo */}
                    <div className="grid grid-cols-2 gap-2 mb-3.5 relative z-10">
                      <div className="bg-black/50 border border-mecura-neon/25 rounded-2xl p-2.5 flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl overflow-hidden border border-mecura-neon/40 shrink-0 bg-[#0A0A0F]">
                          <img src="/doctor-avatar.png" alt="Dr. Guilherme" className="w-full h-full object-cover" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-white text-xs font-bold truncate">Dr. Guilherme</p>
                          <span className="text-[9px] text-mecura-neon font-black block">CRM/MT 17259</span>
                        </div>
                      </div>
                      <div className="bg-black/50 border border-purple-500/25 rounded-2xl p-2.5 flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl overflow-hidden border border-purple-400/40 shrink-0 bg-[#0A0A0F]">
                          <img src="/pscologo.jpeg" alt="Marco Antônio Boastik" className="w-full h-full object-cover" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-white text-xs font-bold truncate">Marco Antônio</p>
                          <span className="text-[9px] text-purple-300 font-black block">CRP 08/49215</span>
                        </div>
                      </div>
                    </div>

                    {/* Box de Preço */}
                    <div className="py-2.5 px-3.5 rounded-2xl bg-black/70 border border-mecura-neon/30 flex items-center justify-between mb-4 relative z-10">
                      <div className="text-left">
                        <span className="text-[10px] text-[#8A8A9E] line-through block">De R$ 1.650,00</span>
                        <span className="text-[11px] text-mecura-neon font-black uppercase tracking-wider">
                          Economize R$ 1.263
                        </span>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl sm:text-[26px] font-black text-white leading-none tracking-tight">
                          R$ 387<span className="text-base text-mecura-neon">,00</span>
                        </div>
                        <span className="text-[10px] text-[#9A9AB5] block mt-0.5">
                          ou 6x de R$ 64,50 no cartão / Pix
                        </span>
                      </div>
                    </div>

                    {/* Lista Uniforme e Alinhada de Benefícios */}
                    <div className="space-y-2.5 relative z-10 border-t border-white/10 pt-3">
                      <div className="flex items-start gap-3 bg-mecura-neon/5 p-3 rounded-2xl border border-mecura-neon/20">
                        <div className="w-8 h-8 rounded-xl bg-mecura-neon/20 flex items-center justify-center shrink-0 mt-0.5 border border-mecura-neon/40">
                          <Scale className="w-4 h-4 text-mecura-neon" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <p className="text-white text-[13px] sm:text-[14px] font-bold leading-tight">
                              Laudo Pericial Médico p/ Habeas Corpus
                            </p>
                            <span className="text-[9px] bg-mecura-neon text-black font-black px-1.5 py-0.2 rounded uppercase shrink-0">
                              HC
                            </span>
                          </div>
                          <p className="text-[#9A9AB5] text-[11px] sm:text-[12px] leading-relaxed mt-1">
                            Fundamentação com CID, histórico de refratariedade e justificativa indispensável exigida pelos juízes.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3 bg-purple-500/10 p-3 rounded-2xl border border-purple-500/25">
                        <div className="w-8 h-8 rounded-xl bg-purple-500/20 flex items-center justify-center shrink-0 mt-0.5 border border-purple-400/40">
                          <Brain className="w-4 h-4 text-purple-300" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <p className="text-white text-[13px] sm:text-[14px] font-bold leading-tight">
                              Consulta e Laudo com Psicólogo Marco Antônio (CRP 08/49215)
                            </p>
                            <span className="text-[9px] bg-purple-500 text-white font-black px-1.5 py-0.2 rounded uppercase shrink-0">
                              PSICO
                            </span>
                          </div>
                          <p className="text-[#9A9AB5] text-[11px] sm:text-[12px] leading-relaxed mt-1">
                            Avaliação detalhada de saúde mental, anamnese e emissão de laudo psicológico clínico oficial.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3 bg-white/[0.03] p-3 rounded-2xl border border-white/5">
                        <div className="w-8 h-8 rounded-xl bg-mecura-neon/15 flex items-center justify-center shrink-0 mt-0.5 border border-mecura-neon/30">
                          <Video className="w-4 h-4 text-mecura-neon" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-white text-[13px] sm:text-[14px] font-bold leading-tight">
                            Consulta Exclusiva por Vídeo (45 min)
                          </p>
                          <p className="text-[#9A9AB5] text-[11px] sm:text-[12px] leading-relaxed mt-1">
                            Atendimento aprofundado com o Dr. Guilherme para avaliar com calma e empatia todo seu histórico clínico.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3 bg-white/[0.03] p-3 rounded-2xl border border-white/5">
                        <div className="w-8 h-8 rounded-xl bg-mecura-neon/15 flex items-center justify-center shrink-0 mt-0.5 border border-mecura-neon/30">
                          <Clock className="w-4 h-4 text-mecura-neon" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-white text-[13px] sm:text-[14px] font-bold leading-tight">
                            Consulta de Retorno + Relatório Evolutivo Duplo
                          </p>
                          <p className="text-[#9A9AB5] text-[11px] sm:text-[12px] leading-relaxed mt-1">
                            Acompanhamento médico e psicológico contínuo aos 90 dias com relatórios oficiais gratuitos inclusos.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3 bg-white/[0.03] p-3 rounded-2xl border border-white/5">
                        <div className="w-8 h-8 rounded-xl bg-mecura-neon/15 flex items-center justify-center shrink-0 mt-0.5 border border-mecura-neon/30">
                          <ShieldCheck className="w-4 h-4 text-mecura-neon" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-white text-[13px] sm:text-[14px] font-bold leading-tight">
                            Receita Digital ICP-Brasil + Laudo Psicomotor
                          </p>
                          <p className="text-[#9A9AB5] text-[11px] sm:text-[12px] leading-relaxed mt-1">
                            Prescrição válida em todo o Brasil e resguardo para direção veicular e trabalho, com assessoria Anvisa.
                          </p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ) : evolutionTab === 'vip' ? (
                  /* ABA 2: ACOMPANHAMENTO VIP COM LAUDOS DE HABEAS CORPUS (R$ 249,90) */
                  <motion.div 
                    key="tab-vip"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.2 }}
                    className="w-full bg-gradient-to-br from-[#14191C] via-[#0E1316] to-[#0A0D0F] rounded-[24px] p-4 sm:p-5 border-2 border-amber-400/50 relative overflow-hidden shadow-[0_0_25px_rgba(251,191,36,0.12)]"
                  >
                    <div className="absolute top-0 right-0 w-40 h-40 bg-amber-400/10 blur-[50px] rounded-full pointer-events-none" />

                    {/* Header Centralizado */}
                    <div className="text-center mb-3 relative z-10">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-[10px] font-black uppercase tracking-wider mb-2">
                        <Scale className="w-3 h-3 text-amber-400" />
                        Laudo Médico HC • Vídeo 45 min
                      </div>
                      <h3 className="text-lg sm:text-xl font-bold text-white flex items-center justify-center gap-2">
                        Acompanhamento VIP (Médico)
                        <Crown className="w-4 h-4 text-amber-400 fill-amber-400" />
                      </h3>
                      <p className="text-[#9A9AB5] text-xs mt-0.5">
                        Vídeo de 45 min • Retorno em 90d incluso • Laudo Médico HC
                      </p>
                    </div>

                    {/* Card do Especialista */}
                    <div className="bg-black/50 border border-amber-400/30 rounded-2xl p-3 flex items-center gap-3 mb-4 relative z-10">
                      <div className="w-12 h-12 rounded-xl overflow-hidden border-2 border-amber-400/50 shrink-0 bg-[#0A0A0F]">
                        <img src="/doctor-avatar.png" alt="Dr. Guilherme" className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-white text-sm font-bold truncate">Dr. Guilherme T. Dias</p>
                          <span className="text-[9px] bg-amber-400/20 text-amber-300 border border-amber-400/30 px-2 py-0.5 rounded-full font-black uppercase">
                            CRM/MT 17259
                          </span>
                        </div>
                        <p className="text-amber-300 text-xs font-medium mt-0.5">Médico Regulador & Prescritor Canabinoide</p>
                      </div>
                    </div>

                    {/* Box de Preço */}
                    <div className="py-2.5 px-3.5 rounded-2xl bg-black/60 border border-amber-400/25 flex items-center justify-between mb-4 relative z-10">
                      <div className="text-left">
                        <span className="text-[10px] text-[#8A8A9E] line-through block">De R$ 1.300,00</span>
                        <span className="text-[11px] text-amber-300 font-black uppercase tracking-wider">
                          Economize R$ 1.050
                        </span>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl sm:text-[26px] font-black text-white leading-none tracking-tight">
                          R$ 249<span className="text-base text-amber-400">,90</span>
                        </div>
                        <span className="text-[10px] text-[#9A9AB5] block mt-0.5">
                          ou 5x de R$ 49,98 no cartão / Pix
                        </span>
                      </div>
                    </div>

                    {/* Lista de Benefícios */}
                    <div className="space-y-2.5 relative z-10 border-t border-white/10 pt-3">
                      <div className="flex items-start gap-3 bg-amber-400/5 p-3 rounded-2xl border border-amber-400/20">
                        <div className="w-8 h-8 rounded-xl bg-amber-400/20 flex items-center justify-center shrink-0 mt-0.5 border border-amber-400/40">
                          <Scale className="w-4 h-4 text-amber-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <p className="text-white text-[13px] sm:text-[14px] font-bold leading-tight">
                              Laudo Pericial Médico p/ Habeas Corpus
                            </p>
                            <span className="text-[9px] bg-amber-400 text-black font-black px-1.5 py-0.2 rounded uppercase shrink-0">
                              HC
                            </span>
                          </div>
                          <p className="text-[#9A9AB5] text-[11px] sm:text-[12px] leading-relaxed mt-1">
                            Fundamentação técnica com CID, histórico de refratariedade aos remédios comuns e justificativa indispensável.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3 bg-white/[0.03] p-3 rounded-2xl border border-white/5">
                        <div className="w-8 h-8 rounded-xl bg-amber-400/15 flex items-center justify-center shrink-0 mt-0.5 border border-amber-400/30">
                          <Video className="w-4 h-4 text-amber-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-white text-[13px] sm:text-[14px] font-bold leading-tight">
                            Consulta Exclusiva por Vídeo (45 min)
                          </p>
                          <p className="text-[#9A9AB5] text-[11px] sm:text-[12px] leading-relaxed mt-1">
                            Atendimento aprofundado olho no olho com Dr. Guilherme para avaliar seu histórico clínico com calma e empatia.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3 bg-white/[0.03] p-3 rounded-2xl border border-white/5">
                        <div className="w-8 h-8 rounded-xl bg-amber-400/15 flex items-center justify-center shrink-0 mt-0.5 border border-amber-400/30">
                          <Clock className="w-4 h-4 text-amber-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-white text-[13px] sm:text-[14px] font-bold leading-tight">
                            Consulta de Retorno + Relatório Evolutivo
                          </p>
                          <p className="text-[#9A9AB5] text-[11px] sm:text-[12px] leading-relaxed mt-1">
                            Acompanhamento em 90 dias com relatório evolutivo oficial 100% gratuito.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3 bg-white/[0.03] p-3 rounded-2xl border border-white/5">
                        <div className="w-8 h-8 rounded-xl bg-amber-400/15 flex items-center justify-center shrink-0 mt-0.5 border border-amber-400/30">
                          <ShieldCheck className="w-4 h-4 text-amber-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-white text-[13px] sm:text-[14px] font-bold leading-tight">
                            Receita ICP-Brasil + Laudo Psicomotor
                          </p>
                          <p className="text-[#9A9AB5] text-[11px] sm:text-[12px] leading-relaxed mt-1">
                            Resguardo técnico para direção veicular e trabalho, acompanhado de assessoria Anvisa.
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Nota informativa sobre psicólogo */}
                    <div className="mt-4 p-3 rounded-2xl bg-white/5 border border-white/10 text-xs text-[#9A9AB5] space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-white">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>Sem Psicólogo incluso</span>
                      </div>
                      <p className="text-[11px] leading-relaxed">
                        Este plano mantém o atendimento com o médico sem o psicólogo. Se você busca o dossiê completo multidisciplinar com médico e psicólogo, escolha o <strong>Plano Completo por R$ 387,00</strong>.
                      </p>
                    </div>
                  </motion.div>
                ) : evolutionTab === 'psychologist' ? (
                  /* ABA 3: CONSULTA COM PSICÓLOGO + LAUDO (R$ 150,00) */
                  <motion.div 
                    key="tab-psychologist"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.2 }}
                    className="w-full bg-gradient-to-br from-[#161220] via-[#100D18] to-[#0A0810] rounded-[24px] p-4 sm:p-5 border-2 border-purple-500/50 relative overflow-hidden shadow-[0_0_25px_rgba(168,85,247,0.15)]"
                  >
                    <div className="absolute top-0 right-0 w-40 h-40 bg-purple-500/15 blur-[50px] rounded-full pointer-events-none" />

                    {/* Header Centralizado */}
                    <div className="text-center mb-3 relative z-10">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/15 border border-purple-500/30 text-purple-300 text-[10px] font-black uppercase tracking-wider mb-2">
                        <Brain className="w-3 h-3 text-purple-300" />
                        Consulta Direta com Psicólogo • CRP 08/49215
                      </div>
                      <h3 className="text-lg sm:text-xl font-bold text-white flex items-center justify-center gap-2">
                        Consulta + Laudo com Psicólogo
                        <Brain className="w-4 h-4 text-purple-400" />
                      </h3>
                      <p className="text-[#9A9AB5] text-xs mt-0.5">
                        Atendimento com Marco Antônio Boastik • Avaliação de Saúde Mental
                      </p>
                    </div>

                    {/* Card do Especialista */}
                    <div className="bg-black/50 border border-purple-500/30 rounded-2xl p-3 flex items-center gap-3 mb-4 relative z-10">
                      <div className="w-12 h-12 rounded-xl overflow-hidden border-2 border-purple-400/50 shrink-0 bg-[#0A0A0F]">
                        <img src="/pscologo.jpeg" alt="Marco Antônio Boastik" className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-white text-sm font-bold truncate">Marco Antônio Boastik</p>
                          <span className="text-[9px] bg-purple-500/20 text-purple-300 border border-purple-500/30 px-2 py-0.5 rounded-full font-black uppercase">
                            CRP 08/49215
                          </span>
                        </div>
                        <p className="text-purple-300 text-xs font-medium mt-0.5">Psicólogo Clínico</p>
                      </div>
                    </div>

                    {/* Preço Psicólogo */}
                    <div className="py-2.5 px-3.5 rounded-2xl bg-black/60 border border-purple-500/25 flex items-center justify-between mb-4 relative z-10">
                      <div className="text-left">
                        <span className="text-[10px] text-[#8A8A9E] line-through block">De R$ 450,00</span>
                        <span className="text-[11px] text-purple-300 font-black uppercase tracking-wider">
                          Economize R$ 300
                        </span>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl sm:text-[26px] font-black text-purple-300 leading-none">
                          R$ 150<span className="text-base text-purple-400">,00</span>
                        </div>
                        <span className="text-[10px] text-[#9A9AB5] block mt-0.5">
                          ou 3x de R$ 50,00 no cartão / Pix
                        </span>
                      </div>
                    </div>

                    {/* Benefícios Inclusos */}
                    <div className="space-y-2.5 relative z-10 border-t border-white/10 pt-3">
                      <div className="flex items-start gap-3 bg-purple-500/10 p-3 rounded-2xl border border-purple-500/20">
                        <div className="w-8 h-8 rounded-xl bg-purple-500/20 flex items-center justify-center shrink-0 mt-0.5 border border-purple-400/30">
                          <Brain className="w-4 h-4 text-purple-300" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-white text-[13px] sm:text-[14px] font-bold leading-tight">
                            Consulta Individualizada com o Psicólogo
                          </p>
                          <p className="text-[#9A9AB5] text-[11px] sm:text-[12px] leading-relaxed mt-1">
                            Anamnese e escuta qualificada sobre ansiedade, estresse crônico, humor, trauma e rotina de vida.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3 bg-white/[0.03] p-3 rounded-2xl border border-white/5">
                        <div className="w-8 h-8 rounded-xl bg-purple-500/15 flex items-center justify-center shrink-0 mt-0.5 border border-purple-400/30">
                          <FileText className="w-4 h-4 text-purple-300" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-white text-[13px] sm:text-[14px] font-bold leading-tight">
                            Emissão de Laudo / Parecer Psicológico Oficial
                          </p>
                          <p className="text-[#9A9AB5] text-[11px] sm:text-[12px] leading-relaxed mt-1">
                            Documento assinado com CRP 08/49215 atestando as condições emocionais, indispensável para instrução de Habeas Corpus e acompanhamento.
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Alerta de Transparência */}
                    <div className="mt-4 p-3 rounded-2xl bg-white/5 border border-white/10 text-xs text-[#9A9AB5] space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-white">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>Atenção: Consulta direta com Psicólogo</span>
                      </div>
                      <p className="text-[11px] leading-relaxed">
                        Este plano cobre a consulta e emissão do laudo psicológico. Não inclui receita médica de remédios controlados (disponível no Plano Completo por R$ 387 ou Consulta Essencial por R$ 49,90).
                      </p>
                    </div>
                  </motion.div>
                ) : (
                  /* ABA 4: CONSULTA ESSENCIAL (R$ 49,90) */
                  <motion.div 
                    key="tab-basic"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.2 }}
                    className="w-full bg-[#0D0D14] rounded-[24px] p-4 sm:p-5 border border-white/10 relative overflow-hidden"
                  >
                    {/* Header Centralizado */}
                    <div className="text-center mb-3">
                      <h3 className="text-lg sm:text-xl font-bold text-white">Consulta Essencial (Médico)</h3>
                      <p className="text-[#9A9AB5] text-xs mt-0.5">Atendimento Rápido Inicial via Chat Sem Agendamento</p>
                    </div>

                    {/* Card do Especialista */}
                    <div className="bg-black/50 border border-white/10 rounded-2xl p-3 flex items-center gap-3 mb-4 relative z-10">
                      <div className="w-12 h-12 rounded-xl overflow-hidden border border-white/20 shrink-0 bg-[#0A0A0F]">
                        <img src="/doctor-avatar.png" alt="Dr. Guilherme" className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-white text-sm font-bold truncate">Dr. Guilherme T. Dias</p>
                          <span className="text-[9px] bg-white/10 text-white border border-white/10 px-2 py-0.5 rounded-full font-black uppercase">
                            CRM/MT 17259
                          </span>
                        </div>
                        <p className="text-[#8A8A9E] text-xs font-medium mt-0.5">Médico Regulador</p>
                      </div>
                    </div>

                    {/* Preço Essencial */}
                    <div className="py-2.5 px-3.5 rounded-2xl bg-black/60 border border-white/10 flex items-center justify-between mb-4">
                      <div className="text-left">
                        <span className="text-[10px] text-[#8A8A9E] line-through block">De R$ 380,00</span>
                        <span className="text-[11px] text-mecura-neon font-black uppercase tracking-wider">
                          87% de Desconto
                        </span>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl sm:text-[26px] font-black text-mecura-neon leading-none">
                          R$ 49,90
                        </div>
                        <span className="text-[10px] text-[#9A9AB5] block mt-0.5">
                          Pagamento único via Pix ou Cartão
                        </span>
                      </div>
                    </div>

                    {/* Benefícios Inclusos */}
                    <div className="space-y-2 text-xs border-t border-white/5 pt-3">
                      <div className="flex items-center gap-2 text-white">
                        <Check className="w-4 h-4 text-mecura-neon shrink-0" />
                        <span>Atendimento imediato via chat sem agendamento</span>
                      </div>
                      <div className="flex items-center gap-2 text-white">
                        <Check className="w-4 h-4 text-mecura-neon shrink-0" />
                        <span>Receita Digital oficial ICP-Brasil com QR Code</span>
                      </div>
                      <div className="flex items-center gap-2 text-white">
                        <Check className="w-4 h-4 text-mecura-neon shrink-0" />
                        <span>Protocolo básico de dosagem em gotas</span>
                      </div>
                    </div>

                    {/* Alerta Importante */}
                    <div className="mt-4 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 space-y-1">
                      <div className="flex items-center gap-1.5 font-bold">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>Não inclui suporte a Habeas Corpus nem Psicólogo</span>
                      </div>
                      <p className="text-[11px] text-amber-200/80 leading-relaxed">
                        A Consulta Essencial não dá direito a Laudo Pericial de HC, chamada por vídeo, retorno gratuito ou atendimento com o psicólogo Marco Antônio.
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Reassurance Footer Badge */}
              <div className="flex items-center justify-center gap-3 text-[#8A8A9E] text-[11px] mt-4 mb-2 flex-wrap">
                <div className="flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-mecura-neon" />
                  <span>CFM & CFP Regulamentados</span>
                </div>
                <span>•</span>
                <div className="flex items-center gap-1">
                  <BadgeCheck className="w-3.5 h-3.5 text-mecura-neon" />
                  <span>Dossiê Oficial ICP-Brasil</span>
                </div>
              </div>
            </motion.div>
          ) : (
            /* STEP 3: CHECKOUT (PAGAMENTO SELECIONADO: 49,90 ou 249,90) */
            <motion.div 
              key="checkout"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex flex-col pt-4"
            >
              {/* Product Selection Summary Badge */}
              <div className={`w-full rounded-[24px] p-4 sm:p-5 mb-6 border ${
                selectedOffer === 'complete' 
                  ? 'bg-gradient-to-r from-mecura-neon/15 via-[#12121A] to-[#0A0A0F] border-mecura-neon/50 shadow-[0_0_25px_rgba(166,255,0,0.18)]' 
                  : selectedOffer === 'premium'
                  ? 'bg-gradient-to-r from-amber-400/15 via-[#12121A] to-[#0A0A0F] border-amber-400/40 shadow-[0_0_25px_rgba(251,191,36,0.15)]'
                  : selectedOffer === 'psychologist'
                  ? 'bg-gradient-to-r from-purple-500/15 via-[#12121A] to-[#0A0A0F] border-purple-500/40 shadow-[0_0_25px_rgba(168,85,247,0.15)]'
                  : 'bg-[#12121A] border-white/10'
              }`}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                      selectedOffer === 'complete' ? 'bg-mecura-neon/20 text-mecura-neon' 
                      : selectedOffer === 'premium' ? 'bg-amber-400/20 text-amber-300' 
                      : selectedOffer === 'psychologist' ? 'bg-purple-500/20 text-purple-300' 
                      : 'bg-white/10 text-white'
                    }`}>
                      {selectedOffer === 'complete' && <Sparkles className="w-5 h-5 text-mecura-neon" />}
                      {selectedOffer === 'premium' && <Scale className="w-5 h-5 text-amber-400" />}
                      {selectedOffer === 'psychologist' && <Brain className="w-5 h-5 text-purple-300" />}
                      {selectedOffer === 'basic' && <ShieldCheck className="w-5 h-5 text-mecura-neon" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-white font-bold text-[15px] sm:text-[16px] leading-tight truncate">
                        {selectedOffer === 'complete' && 'Plano Completo 360° (Médico + Psico)'}
                        {selectedOffer === 'premium' && 'Acompanhamento VIP (Médico HC)'}
                        {selectedOffer === 'psychologist' && 'Consulta com Psicólogo + Laudo'}
                        {selectedOffer === 'basic' && 'Consulta Essencial (Médico)'}
                      </p>
                      <p className="text-[#8A8A9E] text-xs truncate mt-0.5">
                        {selectedOffer === 'complete' && 'Dr. Guilherme + Marco Antônio • Dossiê Duplo HC'}
                        {selectedOffer === 'premium' && 'Vídeo 45min + Retorno 90d + Laudo HC'}
                        {selectedOffer === 'psychologist' && 'Marco Antônio Boastik (CRP 08/49215) • Laudo Oficial'}
                        {selectedOffer === 'basic' && 'Atendimento Imediato via Chat • Receita ICP-Brasil'}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setStep('evolution');
                      scrollToTop();
                    }}
                    className="text-xs text-mecura-neon hover:underline font-semibold flex items-center gap-1 shrink-0 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 cursor-pointer"
                    title="Trocar de Plano"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Trocar</span>
                  </button>
                </div>
              </div>

              <div className="text-center mb-8 relative">
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-40 h-40 bg-white/5 blur-[60px] rounded-full pointer-events-none" />
                <p className="text-[#8A8A9E] mb-2 font-medium tracking-wide uppercase text-xs">Valor do Pagamento:</p>
                <div className={`text-[60px] sm:text-[68px] font-black tracking-tighter relative z-10 leading-none ${selectedOffer === 'basic' ? 'text-mecura-neon drop-shadow-[0_0_20px_rgba(166,255,0,0.15)]' : 'text-transparent bg-clip-text bg-gradient-to-r from-mecura-neon via-white to-mecura-neon drop-shadow-[0_0_20px_rgba(166,255,0,0.25)]'}`}>
                  R$ {finalPrice.toFixed(2).replace('.', ',')}
                </div>
                {appliedCoupon && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="inline-flex items-center gap-2 px-4 py-2 mt-4 bg-mecura-neon/10 border border-mecura-neon/20 rounded-full shadow-lg">
                    <Ticket className="w-4 h-4 text-mecura-neon" />
                    <span className="text-[13px] font-bold text-mecura-neon uppercase tracking-wide">
                      Cupom {appliedCoupon.code} aplicado (-{appliedCoupon.discountType === 'fixed' ? `R$ ${appliedCoupon.discount}` : `${appliedCoupon.discount}%`})
                    </span>
                  </motion.div>
                )}
              </div>

              {/* Coupon Input */}
              {!appliedCoupon && (
                <div className="bg-[#12121A] rounded-[24px] p-4 mb-6 border border-white/5 shadow-xl">
                  <div className="flex gap-2.5">
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      placeholder="Possui cupom de desconto?"
                      className="flex-1 bg-[#050508] border border-white/5 rounded-2xl px-4 py-3.5 text-white text-[14px] focus:outline-none focus:border-white/20 uppercase placeholder:normal-case placeholder:text-[#8A8A9E]"
                    />
                    <Button
                      onClick={handleApplyCoupon}
                      isLoading={false}
                      disabled={!couponCode}
                      className="bg-mecura-neon text-black font-bold h-12 px-5 rounded-2xl shadow-lg hover:shadow-[0_0_20px_rgba(166,255,0,0.3)] transition-all"
                    >
                      Aplicar
                    </Button>
                  </div>
                  {couponError && (
                    <p className="text-red-400 text-xs mt-2 px-1">{couponError}</p>
                  )}
                </div>
              )}

              {/* Payment Methods List */}
              <div className="space-y-3 mb-6">
                {/* Pix */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod('pix')}
                  className={`w-full text-left p-1 rounded-[24px] transition-all duration-300 group ${paymentMethod === 'pix' ? 'bg-gradient-to-r from-white/10 to-transparent border border-white/10' : 'bg-transparent border border-transparent hover:border-white/5'}`}
                >
                  <div className={`bg-[#0A0A0F] rounded-[20px] p-4 sm:p-5 flex items-center justify-between transition-all duration-300 ${paymentMethod === 'pix' ? 'shadow-2xl' : 'group-hover:bg-[#12121A]'}`}>
                    <div className="flex items-center gap-4">
                      <div className={`w-13 h-13 rounded-2xl flex items-center justify-center transition-colors shadow-inner ${paymentMethod === 'pix' ? 'bg-mecura-neon/15' : 'bg-[#12121A] group-hover:bg-white/5'}`}>
                        <PixIcon className={`w-7 h-7 ${paymentMethod === 'pix' ? 'text-mecura-neon' : 'text-[#8A8A9E]'}`} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className={`font-bold text-[16px] ${paymentMethod === 'pix' ? 'text-white' : 'text-[#8A8A9E]'}`}>Pix</p>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-mecura-neon/10 text-mecura-neon border border-mecura-neon/20">Instantâneo</span>
                        </div>
                        <p className={`text-[13px] ${paymentMethod === 'pix' ? 'text-mecura-neon' : 'text-[#8A8A9E]/60'}`}>Aprovação imediata e liberação na hora</p>
                      </div>
                    </div>
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${paymentMethod === 'pix' ? 'border-mecura-neon bg-mecura-neon/10' : 'border-[#8A8A9E]/30'}`}>
                      {paymentMethod === 'pix' && <div className="w-2.5 h-2.5 bg-mecura-neon rounded-full" />}
                    </div>
                  </div>
                </button>

                {/* Cartão de Crédito */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod('card')}
                  className={`w-full text-left p-1 rounded-[24px] transition-all duration-300 group ${paymentMethod === 'card' ? 'bg-gradient-to-r from-white/10 to-transparent border border-white/10' : 'bg-transparent border border-transparent hover:border-white/5'}`}
                >
                  <div className={`bg-[#0A0A0F] rounded-[20px] p-4 sm:p-5 flex items-center justify-between transition-all duration-300 ${paymentMethod === 'card' ? 'shadow-2xl' : 'group-hover:bg-[#12121A]'}`}>
                    <div className="flex items-center gap-4">
                      <div className={`w-13 h-13 rounded-2xl flex items-center justify-center transition-colors shadow-inner ${paymentMethod === 'card' ? 'bg-mecura-neon/15' : 'bg-[#12121A] group-hover:bg-white/5'}`}>
                        <CreditCard className={`w-7 h-7 ${paymentMethod === 'card' ? 'text-mecura-neon' : 'text-[#8A8A9E]'}`} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className={`font-bold text-[16px] ${paymentMethod === 'card' ? 'text-white' : 'text-[#8A8A9E]'}`}>Cartão de Crédito</p>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/5 text-[#8A8A9E] border border-white/10">
                            {selectedOffer === 'complete' ? 'Até 6x' : (selectedOffer === 'premium' ? 'Até 5x' : 'Até 3x')}
                          </span>
                        </div>
                        <p className={`text-[13px] ${paymentMethod === 'card' ? 'text-mecura-neon' : 'text-[#8A8A9E]/60'}`}>Crédito ou Débito via Mercado Pago</p>
                      </div>
                    </div>
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${paymentMethod === 'card' ? 'border-mecura-neon bg-mecura-neon/10' : 'border-[#8A8A9E]/30'}`}>
                      {paymentMethod === 'card' && <div className="w-2.5 h-2.5 bg-mecura-neon rounded-full" />}
                    </div>
                  </div>
                </button>
              </div>

              {/* Security Banner */}
              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 flex flex-col items-center justify-center gap-2 text-xs text-[#8A8A9E] mb-4 text-center">
                <div className="flex items-center justify-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-mecura-neon shrink-0" />
                  <span>Ambiente Seguro Criptografado • Dados 100% Protegidos pela LGPD</span>
                </div>
                <div className="text-[11px] text-[#8A8A9E]/80 flex items-center justify-center gap-1.5 flex-wrap">
                  <span>{INSTITUTIONAL_INFO.companyName}</span>
                  <span>•</span>
                  <span>CNPJ: <strong className="text-white font-mono">{INSTITUTIONAL_INFO.cnpj}</strong></span>
                  <span>•</span>
                  <button 
                    type="button" 
                    onClick={() => setShowLegalModal(true)}
                    className="text-mecura-neon hover:underline font-semibold cursor-pointer"
                  >
                    Políticas & Parecer
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Sticky Bottom Actions */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="absolute bottom-0 left-0 right-0 p-5 sm:p-6 z-20 bg-gradient-to-t from-[#050508] via-[#050508] to-transparent pt-10 flex flex-col items-center"
      >
        {pixData ? (
          <div className="flex flex-col gap-3 mt-2 w-full">
            <Button 
              className="w-full h-12 bg-[#1A1A26] border border-mecura-neon/50 text-mecura-neon hover:bg-mecura-neon/10"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(pixData.qr_code);
                  alert("Código Pix Copiado! Após pagar, clique em 'Já Paguei'.");
                } catch (e) {
                  alert("Seu navegador bloqueou a cópia automática. Por favor, copie manualmente o código acima.");
                }
              }}
            >
              Copiar Código Pix
            </Button>
            <Button 
              className="w-full h-14 text-lg font-bold bg-mecura-neon text-black shadow-[0_0_30px_rgba(166,255,0,0.3)]"
              onClick={async () => {
                if (!pixData?.id) {
                  alert("Código Pix não gerado.");
                  return;
                }
                try {
                  setIsLoading(true);
                  const response = await fetch(`/api/payment-status/${pixData.id}`);
                  const data = await response.json();
                  setIsLoading(false);
                  if (data.status === 'approved' || data.status === 'completed') {
                    handleSuccess();
                  } else {
                    alert("⚠️ O Mercado Pago ainda NÃO identificou o pagamento deste Pix.\n\nStatus atual: Pendente.\n\nPor favor, pague o código Pix no aplicativo do seu banco. A liberação ocorre automaticamente em segundos assim que o banco repassar a confirmação!");
                  }
                } catch (e) {
                  setIsLoading(false);
                  alert("Não foi possível consultar o status do Pix no momento. Tente novamente em instantes.");
                }
              }} 
              disabled={isLoading}
            >
              Já Paguei (Verificar no Mercado Pago)
            </Button>
          </div>
        ) : cardUrl ? (
          <div className="flex flex-col gap-3 mt-2 w-full">
            <a 
              href={cardUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-13 bg-[#1A1A26] border border-mecura-neon/50 text-mecura-neon hover:bg-mecura-neon/10 font-bold rounded-2xl flex items-center justify-center gap-2 text-sm transition-all"
            >
              <CreditCard className="w-4 h-4 text-mecura-neon" />
              <span>Abrir Checkout Seguro Mercado Pago</span>
              <ExternalLink className="w-4 h-4 text-mecura-neon" />
            </a>
            <Button 
              className="w-full h-14 text-base font-bold bg-[#161622] border border-mecura-neon/40 text-mecura-neon hover:bg-mecura-neon/10 transition-all flex items-center justify-center gap-2"
              disabled={isLoading}
              onClick={() => {
                alert("O acesso via cartão é liberado automaticamente assim que você concluir o pagamento na página do Mercado Pago e for redirecionado. Se você já pagou na outra aba, aguarde o redirecionamento ou atualize a página.");
              }}
            >
              <RefreshCw className="w-4 h-4 text-mecura-neon" />
              <span>Aguardando Aprovação do Mercado Pago...</span>
            </Button>
            <button
              onClick={() => {
                setCardUrl(null);
                setIsLoading(false);
              }}
              className="text-[#8A8A9E] text-xs underline text-center mt-1"
            >
              Escolher outra forma de pagamento
            </button>
          </div>
        ) : step === 'discount' ? (
          /* STEP 1 (Desconto Especial R$ 49,90): Botão para Continuar para Pagamento -> leva para a tela de Evolução */
          <div className="w-full flex flex-col items-center">
            <Button 
              className="w-full h-14 text-lg font-bold bg-mecura-neon text-black shadow-[0_0_35px_rgba(166,255,0,0.35)] hover:shadow-[0_0_45px_rgba(166,255,0,0.5)] active:scale-[0.99] transition-all flex items-center justify-center gap-2"
              onClick={() => {
                setStep('evolution');
                scrollToTop();
              }}
            >
              <span>Continuar para Pagamento</span>
              <ArrowRight className="w-5 h-5" />
            </Button>

            <button 
              onClick={() => navigate('/dashboard')}
              className="text-[#8A8A9E] text-[14px] font-medium hover:text-white transition-colors underline decoration-white/20 underline-offset-4 py-2 mt-1"
            >
              Pular por enquanto e ir para o painel
            </button>
          </div>
        ) : step === 'evolution' ? (
          /* STEP 2 (Tela de Evolução): Ações Diretas com Enquadramento e Tipografia Uniformes */
          <div className="w-full flex flex-col items-center gap-2 max-w-md mx-auto">
            {evolutionTab === 'complete' ? (
              <>
                <Button 
                  className="w-full min-h-[58px] h-auto py-3 px-4 bg-mecura-neon text-black font-black text-[15px] sm:text-[16px] shadow-[0_0_35px_rgba(166,255,0,0.45)] hover:shadow-[0_0_45px_rgba(166,255,0,0.6)] active:scale-[0.99] transition-all flex flex-col items-center justify-center gap-0.5 rounded-2xl group cursor-pointer"
                  onClick={() => {
                    setSelectedOffer('complete');
                    setStep('checkout');
                    scrollToTop();
                  }}
                >
                  <div className="flex items-center justify-center gap-2 w-full">
                    <Sparkles className="w-4 h-4 text-black shrink-0 fill-black" />
                    <span className="truncate">Garantir Plano Completo (R$ 387,00)</span>
                    <ArrowRight className="w-4 h-4 shrink-0 group-hover:translate-x-1 transition-transform" />
                  </div>
                  <span className="text-[11px] font-bold text-black/85">
                    Médico VIP + Psicólogo Marco Antônio • Dossiê Duplo HC
                  </span>
                </Button>

                <div className="flex items-center gap-3 pt-1 text-xs">
                  <button 
                    onClick={() => {
                      setEvolutionTab('vip');
                      setSelectedOffer('premium');
                    }}
                    className="text-amber-300 font-semibold hover:underline"
                  >
                    VIP Médico (R$ 249,90)
                  </button>
                  <span className="text-white/20">•</span>
                  <button 
                    onClick={() => {
                      setEvolutionTab('psychologist');
                      setSelectedOffer('psychologist');
                    }}
                    className="text-purple-300 font-semibold hover:underline"
                  >
                    Psicólogo Avulso (R$ 150)
                  </button>
                  <span className="text-white/20">•</span>
                  <button 
                    onClick={() => {
                      setEvolutionTab('basic');
                      setSelectedOffer('basic');
                    }}
                    className="text-[#8A8A9E] font-semibold hover:text-white"
                  >
                    Essencial (R$ 49,90)
                  </button>
                </div>

                <button 
                  onClick={() => navigate('/dashboard')}
                  className="text-[#8A8A9E] text-xs sm:text-[13px] font-medium hover:text-white transition-colors underline decoration-white/20 underline-offset-4 py-1"
                >
                  Pular por enquanto e ir para o painel
                </button>
              </>
            ) : evolutionTab === 'vip' ? (
              <>
                <Button 
                  className="w-full min-h-[58px] h-auto py-3 px-4 bg-amber-400 text-black font-black text-[15px] sm:text-[16px] shadow-[0_0_35px_rgba(251,191,36,0.4)] hover:shadow-[0_0_45px_rgba(251,191,36,0.55)] active:scale-[0.99] transition-all flex flex-col items-center justify-center gap-0.5 rounded-2xl group cursor-pointer"
                  onClick={() => {
                    setSelectedOffer('premium');
                    setStep('checkout');
                    scrollToTop();
                  }}
                >
                  <div className="flex items-center justify-center gap-2 w-full">
                    <Scale className="w-4 h-4 text-black shrink-0" />
                    <span className="truncate">Garantir VIP Médico (R$ 249,90)</span>
                    <ArrowRight className="w-4 h-4 shrink-0 group-hover:translate-x-1 transition-transform" />
                  </div>
                  <span className="text-[11px] font-bold text-black/85">
                    Dossiê Salvo-Conduto • Vídeo 45 min • Retorno 90d
                  </span>
                </Button>

                <button 
                  onClick={() => {
                    setEvolutionTab('complete');
                    setSelectedOffer('complete');
                    scrollToTop();
                  }}
                  className="text-mecura-neon text-xs sm:text-[13px] font-bold hover:underline py-1 flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 fill-current" />
                  <span>Evoluir para Completo com Psicólogo (R$ 387,00)</span>
                </button>

                <button 
                  onClick={() => {
                    setSelectedOffer('basic');
                    setStep('checkout');
                    scrollToTop();
                  }}
                  className="text-[#8A8A9E] text-xs sm:text-[13px] font-semibold hover:text-white transition-colors underline decoration-white/20 underline-offset-4 py-1"
                >
                  Continuar apenas com Consulta Essencial (R$ 49,90)
                </button>

                <button 
                  onClick={() => navigate('/dashboard')}
                  className="text-[#8A8A9E] text-xs sm:text-[13px] font-medium hover:text-white transition-colors underline decoration-white/20 underline-offset-4 py-1"
                >
                  Pular por enquanto e ir para o painel
                </button>
              </>
            ) : evolutionTab === 'psychologist' ? (
              <>
                <Button 
                  className="w-full min-h-[58px] h-auto py-3 px-4 bg-purple-400 text-black font-black text-[15px] sm:text-[16px] shadow-[0_0_35px_rgba(192,132,252,0.4)] hover:shadow-[0_0_45px_rgba(192,132,252,0.55)] active:scale-[0.99] transition-all flex flex-col items-center justify-center gap-0.5 rounded-2xl group cursor-pointer"
                  onClick={() => {
                    setSelectedOffer('psychologist');
                    setStep('checkout');
                    scrollToTop();
                  }}
                >
                  <div className="flex items-center justify-center gap-2 w-full">
                    <Brain className="w-4 h-4 text-black shrink-0" />
                    <span className="truncate">Agendar com Psicólogo (R$ 150,00)</span>
                    <ArrowRight className="w-4 h-4 shrink-0 group-hover:translate-x-1 transition-transform" />
                  </div>
                  <span className="text-[11px] font-bold text-black/85">
                    Marco Antônio Boastik • Avaliação & Parecer Psicológico
                  </span>
                </Button>

                <button 
                  onClick={() => {
                    setEvolutionTab('complete');
                    setSelectedOffer('complete');
                    scrollToTop();
                  }}
                  className="text-mecura-neon text-xs sm:text-[13px] font-bold hover:underline py-1 flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 fill-current" />
                  <span>Quero o Completo com Médico e Psicólogo (R$ 387,00)</span>
                </button>

                <button 
                  onClick={() => {
                    setEvolutionTab('basic');
                    setSelectedOffer('basic');
                    scrollToTop();
                  }}
                  className="text-[#8A8A9E] text-xs sm:text-[13px] font-semibold hover:text-white transition-colors underline decoration-white/20 underline-offset-4 py-1"
                >
                  Ver Consulta Médica Essencial (R$ 49,90)
                </button>

                <button 
                  onClick={() => navigate('/dashboard')}
                  className="text-[#8A8A9E] text-xs sm:text-[13px] font-medium hover:text-white transition-colors underline decoration-white/20 underline-offset-4 py-1"
                >
                  Pular por enquanto e ir para o painel
                </button>
              </>
            ) : (
              <>
                <Button 
                  className="w-full min-h-[58px] h-auto py-3 px-4 bg-mecura-neon text-black font-black text-[15px] sm:text-[16px] shadow-[0_0_35px_rgba(166,255,0,0.4)] hover:shadow-[0_0_45px_rgba(166,255,0,0.55)] active:scale-[0.99] transition-all flex flex-col items-center justify-center gap-0.5 rounded-2xl group cursor-pointer"
                  onClick={() => {
                    setSelectedOffer('basic');
                    setStep('checkout');
                    scrollToTop();
                  }}
                >
                  <div className="flex items-center justify-center gap-2 w-full">
                    <Check className="w-4 h-4 text-black stroke-[3] shrink-0" />
                    <span>Confirmar Consulta Essencial (R$ 49,90)</span>
                    <ArrowRight className="w-4 h-4 shrink-0 group-hover:translate-x-1 transition-transform" />
                  </div>
                  <span className="text-[11px] font-bold text-black/80">
                    Atendimento imediato via chat • Receita Digital
                  </span>
                </Button>

                <button 
                  onClick={() => {
                    setEvolutionTab('complete');
                    setSelectedOffer('complete');
                    scrollToTop();
                  }}
                  className="text-mecura-neon text-xs sm:text-[13px] font-bold hover:underline py-1 flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 fill-current" />
                  <span>Conhecer o Plano Completo com Psicólogo (R$ 387,00)</span>
                </button>

                <button 
                  onClick={() => {
                    setEvolutionTab('vip');
                    setSelectedOffer('premium');
                    scrollToTop();
                  }}
                  className="text-amber-300 text-xs sm:text-[13px] font-semibold hover:underline py-1 flex items-center gap-1.5"
                >
                  <Crown className="w-3.5 h-3.5 fill-current" />
                  <span>Ver VIP Médico + Laudos HC (R$ 249,90)</span>
                </button>

                <button 
                  onClick={() => navigate('/dashboard')}
                  className="text-[#8A8A9E] text-xs sm:text-[13px] font-medium hover:text-white transition-colors underline decoration-white/20 underline-offset-4 py-1"
                >
                  Pular por enquanto e ir para o painel
                </button>
              </>
            )}
          </div>
        ) : (
          /* STEP 3 (Checkout): Finalizar Pagamento */
          <div className="w-full flex flex-col items-center">
            <Button 
              className="w-full h-14 text-lg font-bold bg-mecura-neon text-black shadow-[0_0_30px_rgba(166,255,0,0.3)] hover:shadow-[0_0_40px_rgba(166,255,0,0.45)] transition-all flex items-center justify-center gap-2"
              onClick={handlePayment}
              isLoading={isLoading}
              disabled={!paymentMethod}
            >
              {paymentMethod === 'card' 
                ? `Pagar R$ ${finalPrice.toFixed(2).replace('.', ',')} no Cartão` 
                : `Gerar Pix de R$ ${finalPrice.toFixed(2).replace('.', ',')}`}
            </Button>

            <button 
              onClick={() => {
                setStep('evolution');
                scrollToTop();
              }}
              className="text-[#8A8A9E] text-[13px] font-medium hover:text-white transition-colors underline decoration-white/20 underline-offset-4 py-1.5 mt-1"
            >
              Voltar e alterar opções de plano
            </button>

            <button 
              onClick={() => navigate('/dashboard')}
              className="text-[#8A8A9E] text-[13px] font-medium hover:text-white transition-colors underline decoration-white/20 underline-offset-4 py-1"
            >
              Pular por enquanto e ir para o painel
            </button>

            <button
              type="button"
              onClick={() => setShowLegalModal(true)}
              className="text-[10px] text-[#8A8A9E]/60 hover:text-[#8A8A9E] transition-colors mt-1 font-mono"
            >
              {INSTITUTIONAL_INFO.companyName} • CNPJ {INSTITUTIONAL_INFO.cnpj} • Termos & LGPD
            </button>
          </div>
        )}
      </motion.div>

      <LegalInfoModal
        isOpen={showLegalModal}
        onClose={() => setShowLegalModal(false)}
      />

      {/* Success & Error Notification Modals (evita window.alert) */}
      <AnimatePresence>
        {errorToast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed top-6 left-4 right-4 z-50 max-w-md mx-auto bg-red-950/95 border border-red-500/50 text-red-100 px-4 py-3.5 rounded-2xl shadow-2xl flex items-start gap-3"
          >
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <div className="flex-1 text-xs leading-relaxed font-medium">{errorToast}</div>
            <button
              type="button"
              onClick={() => setErrorToast(null)}
              className="text-red-300 hover:text-white p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
        {successToast && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[#12121A] border-2 border-mecura-neon/50 rounded-[32px] p-8 max-w-sm w-full text-center shadow-[0_0_50px_rgba(166,255,0,0.25)] flex flex-col items-center"
            >
              <div className="w-16 h-16 rounded-full bg-mecura-neon/20 border border-mecura-neon flex items-center justify-center mb-4 text-mecura-neon">
                <CheckCircle2 className="w-10 h-10 stroke-[2.5]" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Pagamento Confirmado!</h3>
              <p className="text-mecura-silver text-sm mb-4 leading-relaxed">
                {successToast}
              </p>
              <div className="w-6 h-6 border-2 border-mecura-neon border-t-transparent rounded-full animate-spin" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}


