import { db, auth } from '../firebase';
import { setDoc, doc } from 'firebase/firestore';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { useStore } from '../store/useStore';
import { useAdminStore, Coupon, ensureCouponsLoaded } from '../store/useAdminStore';
import { calculateAffiliateCommission } from '../utils/commissionCalculator';
import { fetchApi } from '../utils/apiClient';
import {
  INDIVIDUAL_SERVICES,
  MEDICAL_CONSULTATION_IDS,
  SERVICE_CATEGORIES,
  ServiceCategory,
  ServiceId,
  calculateServicesTotal,
  getEffectiveServicePrice,
  formatBRL,
  formatServicesSummary,
  getServicesByIds,
  normalizeSelectedServices,
  resolvePlanFromSelectedServices,
  toggleServiceSelection
} from '../data/servicesCatalog';
import {
  ChevronLeft,
  CreditCard,
  Ticket,
  Lock,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
  BadgeCheck,
  Check,
  X,
  RefreshCw,
  AlertTriangle,
  ExternalLink,
  Brain,
  Stethoscope,
  Sprout,
  FlaskConical,
  ShoppingBag,
  Trash2,
  Info,
  ChevronDown,
  Plus,
  Sparkles,
  RotateCcw
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { LegalInfoModal, LegalTabId } from '../components/LegalInfoModal';
import { INSTITUTIONAL_INFO, TCLE_DATA } from '../data/legalAndPrivacy';

// Custom Pix Icon
const PixIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
    <path d="M6.864 3.738L2.53 8.072c-.707.707-.707 1.853 0 2.56l4.334 4.334c.707.707 1.853.707 2.56 0l4.334-4.334c.707-.707.707-1.853 0-2.56L9.424 3.738c-.707-.707-1.853-.707-2.56 0zm10.272 0l-4.334 4.334c-.707.707-.707 1.853 0 2.56l4.334 4.334c.707.707 1.853.707 2.56 0l4.334-4.334c.707-.707.707-1.853 0-2.56l-4.334-4.334c-.707-.707-1.853-.707-2.56 0zM12 14.56l-4.334 4.334c-.707.707-.707 1.853 0 2.56l4.334 4.334c.707.707 1.853.707 2.56 0l4.334-4.334c.707-.707.707-1.853 0-2.56L12 14.56z" />
  </svg>
);

const CATEGORY_ICON: Record<ServiceCategory, React.ReactNode> = {
  medicina: <Stethoscope className="w-4 h-4" />,
  psicologia: <Brain className="w-4 h-4" />,
  agronomia: <Sprout className="w-4 h-4" />,
  farmacia: <FlaskConical className="w-4 h-4" />
};

const CATEGORY_ACCENT: Record<
  ServiceCategory,
  { border: string; activeBg: string; badge: string; text: string; checkBg: string }
> = {
  medicina: {
    border: 'border-mecura-neon/50',
    activeBg: 'bg-gradient-to-br from-mecura-neon/12 via-[#12121A] to-[#0A0A0F]',
    badge: 'bg-mecura-neon/15 text-mecura-neon border-mecura-neon/30',
    text: 'text-mecura-neon',
    checkBg: 'bg-mecura-neon border-mecura-neon text-black'
  },
  psicologia: {
    border: 'border-purple-400/50',
    activeBg: 'bg-gradient-to-br from-purple-500/15 via-[#12121A] to-[#0A0A0F]',
    badge: 'bg-purple-500/15 text-purple-300 border-purple-400/30',
    text: 'text-purple-300',
    checkBg: 'bg-purple-400 border-purple-400 text-black'
  },
  agronomia: {
    border: 'border-emerald-400/50',
    activeBg: 'bg-gradient-to-br from-emerald-500/15 via-[#12121A] to-[#0A0A0F]',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    text: 'text-emerald-300',
    checkBg: 'bg-emerald-400 border-emerald-400 text-black'
  },
  farmacia: {
    border: 'border-cyan-400/50',
    activeBg: 'bg-gradient-to-br from-cyan-500/15 via-[#12121A] to-[#0A0A0F]',
    badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30',
    text: 'text-cyan-300',
    checkBg: 'bg-cyan-400 border-cyan-400 text-black'
  }
};

const VALID_SERVICE_IDS = new Set<string>(INDIVIDUAL_SERVICES.map((s) => s.id));

function readInitialSelectedServices(selectedOffer: string | null): ServiceId[] {
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem('mecura_selected_services');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const valid = parsed.filter((id): id is ServiceId => typeof id === 'string' && VALID_SERVICE_IDS.has(id));
          const normalized = normalizeSelectedServices(valid);
          if (normalized.length > 0) return normalized;
        }
      }
    } catch {
      // ignore invalid storage
    }
  }
  if (selectedOffer === 'psychologist') return ['psicologo_acompanhamento'];
  return ['consulta_essencial'];
}

export function CheckoutScreen() {
  const navigate = useNavigate();
  const { userName, joinQueue, setPagamentoConsulta, setPagamentoPremium, selectedOffer, setSelectedOffer, incrementBonus } = useStore();
  const { coupons, useCoupon } = useAdminStore();

  useEffect(() => {
    ensureCouponsLoaded();
  }, []);

  const [step, setStep] = useState<'services' | 'checkout'>('services');
  const [activeCategory, setActiveCategory] = useState<'all' | ServiceCategory>('all');
  const [selectedServiceIds, setSelectedServiceIds] = useState<ServiceId[]>(() =>
    readInitialSelectedServices(selectedOffer)
  );
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'pix' | null>('pix');
  const [isLoading, setIsLoading] = useState(false);

  const [pixData, setPixData] = useState<{
    id: string;
    qr_code: string;
    qr_code_base64: string;
    plan?: 'basic' | 'premium' | 'psychologist' | 'complete';
  } | null>(null);
  const [cardUrl, setCardUrl] = useState<string | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [infoToast, setInfoToast] = useState<string | null>(null);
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
  }, [step, pixData, scrollToTop]);

  React.useEffect(() => {
    try {
      localStorage.setItem('mecura_selected_services', JSON.stringify(selectedServiceIds));
    } catch {
      // ignore storage errors
    }
    const resolved = resolvePlanFromSelectedServices(selectedServiceIds);
    if (selectedOffer !== resolved.plan) {
      setSelectedOffer(resolved.plan);
    }
  }, [selectedServiceIds, selectedOffer, setSelectedOffer]);

  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponError, setCouponError] = useState('');
  const [showLegalModal, setShowLegalModal] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<LegalTabId>('conselhos');
  const [tcleAccepted, setTcleAccepted] = useState(false);
  const [tcleError, setTcleError] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  const [expandedServiceIds, setExpandedServiceIds] = useState<Record<string, boolean>>({});

  const openLegalTab = (tab: LegalTabId) => {
    setLegalModalTab(tab);
    setShowLegalModal(true);
  };

  const toggleService = (id: ServiceId) => {
    setSelectedServiceIds((prev) => toggleServiceSelection(prev, id));
  };

  const togglePsicomotorAddon = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedServiceIds((prev) => {
      const hasPsico = prev.includes('consulta_psicomotor');
      if (hasPsico) {
        return prev.filter((item) => item !== 'consulta_psicomotor');
      }
      const next = new Set<ServiceId>(prev.filter((item) => item !== 'consulta_essencial'));
      next.add('consulta_evolutivo');
      next.add('consulta_psicomotor');
      return Array.from(next);
    });
  };

  const toggleExpandedService = (id: ServiceId, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedServiceIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const selectedServices = getServicesByIds(selectedServiceIds);
  const resolvedServiceMeta = resolvePlanFromSelectedServices(selectedServiceIds);
  const servicesSummary = formatServicesSummary(selectedServiceIds);
  const basePrice = calculateServicesTotal(selectedServiceIds);

  let finalPrice = basePrice;
  if (appliedCoupon) {
    if (appliedCoupon.discountType === 'fixed') {
      finalPrice = Math.max(0, basePrice - appliedCoupon.discount);
    } else {
      finalPrice = basePrice * (1 - appliedCoupon.discount / 100);
    }
  }
  finalPrice = Math.round(finalPrice * 100) / 100;
  const maxInstallments = finalPrice >= 250 ? 6 : finalPrice >= 120 ? 5 : 3;

  const persistTcleAcceptance = async () => {
    const nowIso = new Date().toISOString();
    const record = {
      tcleAccepted: true,
      tcleVersion: TCLE_DATA.version,
      tcleAcceptedAt: nowIso,
      tcleScope: selectedServiceIds.join(',') || resolvedServiceMeta.plan,
      tcleSelectedServices: selectedServices.map((s) => ({ id: s.id, name: s.name, price: s.price })),
      tcleCouncils: [
        'CFM 2.314/2022',
        'CFM 2.336/2023',
        'CFP 010/2005',
        'CFP 09/2024',
        'CFP 06/2019',
        'CONFEA/CREA Lei 6.496/1977',
        'CFF/CRF Res. 585/2013',
        'ANVISA RDC 327/2019 & 660/2022',
        'LGPD Lei 13.709/2018'
      ]
    };
    try {
      localStorage.setItem('mecura_tcle_acceptance', JSON.stringify(record));
    } catch {
      // ignore storage quota errors
    }
    const uid = auth.currentUser?.uid || localStorage.getItem('mecura_patientId');
    if (uid) {
      try {
        await setDoc(doc(db, 'users', uid), record, { merge: true });
      } catch (err) {
        console.warn('Aviso ao salvar aceite do TCLE no Firestore:', err);
      }
    }
  };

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
        if (slug === 'psicologo' || slug === 'psychologist') {
          setSelectedServiceIds(['psicologo_acompanhamento']);
        } else if (slug === 'agronomico' || slug === 'agronomia') {
          setSelectedServiceIds(['laudo_agronomico']);
        } else if (slug === 'farmaceutico' || slug === 'farmacia') {
          setSelectedServiceIds(['farmaceutico_acompanhamento']);
        } else if (slug === 'essencial' || slug === 'basic') {
          setSelectedServiceIds(['consulta_essencial']);
        }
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

    const matched = coupons.find((c) => c.code.trim().toUpperCase() === candidateCode && c.active);
    if (matched) {
      const currentUserId = auth.currentUser?.uid;
      const currentUserEmail = auth.currentUser?.email;
      const localPatientId = localStorage.getItem('patient_id') || localStorage.getItem('mecura_patientId');
      const identifiers = [currentUserId, currentUserEmail, localPatientId].filter(Boolean) as string[];

      const isOverLimit = Boolean(matched.quantity && matched.quantity > 0 && (matched.usedCount || 0) >= matched.quantity);
      const alreadyUsedByMe = Boolean(matched.usedBy && identifiers.some((id) => matched.usedBy!.includes(id)));

      if (!isOverLimit && !alreadyUsedByMe) {
        setAppliedCoupon(matched);
        localStorage.setItem('mecura_applied_coupon', JSON.stringify(matched));
      }
    }
  }, [coupons, appliedCoupon, couponCode]);

  const handleApplyCoupon = () => {
    setCouponError('');
    if (!couponCode.trim()) return;

    const currentUserId = auth.currentUser?.uid;
    const currentUserEmail = auth.currentUser?.email;
    const localPatientId = localStorage.getItem('patient_id');
    const localUserId = localStorage.getItem('mecura_user_id');
    const identifiers = [currentUserId, currentUserEmail, localPatientId, localUserId].filter(Boolean) as string[];

    const searchCode = couponCode.trim().toUpperCase();
    const coupon = coupons.find((c) => c.code.toUpperCase() === searchCode && c.active);

    if (coupon) {
      if (coupon.ownerId && currentUserId && coupon.ownerId === currentUserId) {
        setCouponError('Você não pode usar seu próprio cupom de indicação.');
        return;
      }

      if (coupon.quantity && coupon.quantity > 0) {
        const currentCount = coupon.usedCount || 0;
        if (currentCount >= coupon.quantity) {
          setCouponError('Este cupom atingiu o limite máximo de utilizações.');
          return;
        }
      }

      if (coupon.usedBy && identifiers.some((id) => coupon.usedBy!.includes(id))) {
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
    if (!paymentMethod || selectedServices.length === 0) {
      setErrorToast('Selecione ao menos um serviço para continuar.');
      return;
    }
    if (!tcleAccepted) {
      const msg =
        'Para sua segurança e conformidade com o CFM, CFP, CREA, CFF e LGPD, marque o aceite do Termo de Consentimento (TCLE) antes de prosseguir.';
      setTcleError(msg);
      setErrorToast(msg);
      return;
    }
    setTcleError(null);
    setIsLoading(true);

    const resolvedPlan = resolvedServiceMeta.plan;
    const serializedServices = selectedServices.map((s) => ({
      id: s.id,
      name: s.name,
      shortName: s.shortName,
      category: s.category,
      price: s.price
    }));

    localStorage.setItem('last_offer', resolvedPlan);
    localStorage.setItem('mecura_selected_services', JSON.stringify(selectedServiceIds));
    await persistTcleAcceptance();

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
      console.warn('Coupon bonus warning:', error);
    }

    const currentUserId = auth.currentUser?.uid || localStorage.getItem('mecura_patientId') || undefined;
    const title = `${servicesSummary} - Mecura`.slice(0, 220);
    const isPrem = resolvedServiceMeta.isPremium;
    const isViaReferralLink =
      typeof window !== 'undefined' &&
      localStorage.getItem('mecura_referral_via_link') === 'true' &&
      (!appliedCoupon ||
        (localStorage.getItem('mecura_referral_coupon_code') || '').trim().toUpperCase() ===
          appliedCoupon.code.trim().toUpperCase());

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
            plan: resolvedPlan,
            selectedServiceIds,
            selectedServices: serializedServices,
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
              localStorage.setItem('last_offer', resolvedPlan);
            }
            setPixData({
              id: data.id.toString(),
              qr_code: data.qr_code,
              qr_code_base64: data.qr_code_base64,
              plan: resolvedPlan
            });
            setIsLoading(false);
            return;
          }
        } else {
          const errData = await response.json().catch(() => ({}));
          console.error('Erro MP Pix:', errData);
          setErrorToast(errData.details || errData.error || 'Falha ao gerar o Pix via Mercado Pago.');
          setIsLoading(false);
          return;
        }
      } catch (err) {
        console.error('Erro ao gerar PIX: ', err);
      }
      setErrorToast('Falha ao gerar o Pix. Verifique sua conexão e tente novamente.');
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
            installments: maxInstallments,
            payerEmail: auth.currentUser?.email || useStore.getState().userEmail || 'paciente@mecura.com',
            payerName: userName || 'Paciente',
            patientId: currentUserId,
            isPremium: isPrem,
            plan: resolvedPlan,
            selectedServiceIds,
            selectedServices: serializedServices,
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
              localStorage.setItem('last_offer', resolvedPlan);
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
            } catch {
              console.log('Popup contido pelo navegador, botão direto disponível.');
            }
            return;
          }
        }
        setIsLoading(false);
        setErrorToast('Não foi possível gerar a página de pagamento do Mercado Pago. Por favor, tente novamente ou pague via Pix.');
      } catch (err) {
        console.error('Erro ao iniciar pagamento com cartão: ', err);
        setIsLoading(false);
        setErrorToast('Erro de conexão ao abrir o Mercado Pago. Verifique sua internet e tente novamente.');
      }
      return;
    }

    setIsLoading(false);
  };

  const handleSuccess = async (mpIdCustom?: string, overridePlan?: 'basic' | 'premium' | 'psychologist' | 'complete') => {
    setIsLoading(false);
    setSuccessToast('Pagamento confirmado com sucesso! Liberando acesso...');

    const currentIds = selectedServiceIds.length > 0 ? selectedServiceIds : readInitialSelectedServices(selectedOffer);
    const currentItems = getServicesByIds(currentIds);
    const meta = resolvePlanFromSelectedServices(currentIds);
    const validPlans = ['basic', 'premium', 'psychologist', 'complete'];
    const urlPlan = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('plan') : null;

    const finalPlan = (
      (overridePlan && validPlans.includes(overridePlan) ? overridePlan : null) ||
      (pixData?.plan && validPlans.includes(pixData.plan) ? pixData.plan : null) ||
      (urlPlan && validPlans.includes(urlPlan) ? urlPlan : null) ||
      meta.plan
    ) as 'basic' | 'premium' | 'psychologist' | 'complete';

    const isPrem = meta.isPremium || finalPlan === 'premium' || finalPlan === 'complete';
    const targetQueueType = finalPlan === 'psychologist' ? 'psychologist' : meta.queueType;
    const allowDualChat = meta.allowDualChat || finalPlan === 'complete';
    const summaryLabel = formatServicesSummary(currentIds);
    const serializedServices = currentItems.map((s) => ({
      id: s.id,
      name: s.name,
      shortName: s.shortName,
      category: s.category,
      price: s.price
    }));

    const st = useStore.getState();
    const patientUid =
      auth.currentUser?.uid ||
      st.patientId ||
      (typeof window !== 'undefined' ? localStorage.getItem('mecura_patientId') || localStorage.getItem('patient_id') : '') ||
      'paciente_' + Date.now();
    const patientName =
      auth.currentUser?.displayName ||
      (typeof window !== 'undefined' ? localStorage.getItem('mecura_patient_name') : '') ||
      userName ||
      st.userName ||
      'Paciente';
    const patientEmail = auth.currentUser?.email || st.userEmail || '';
    const patientPhone = st.userPhone || '';
    const patientCpf = st.userCpf || '';

    const savedCouponStr = typeof window !== 'undefined' ? localStorage.getItem('mecura_applied_coupon') : null;
    const referralCodeFallback = typeof window !== 'undefined' ? localStorage.getItem('mecura_referral_coupon_code') : null;
    const couponToConsume: Coupon | null =
      appliedCoupon ||
      (savedCouponStr
        ? (() => {
            try {
              return JSON.parse(savedCouponStr);
            } catch {
              return null;
            }
          })()
        : null) ||
      (referralCodeFallback
        ? coupons.find((c) => c.code.trim().toUpperCase() === referralCodeFallback.trim().toUpperCase()) || null
        : null);

    const isViaReferralLink =
      typeof window !== 'undefined' &&
      localStorage.getItem('mecura_referral_via_link') === 'true' &&
      Boolean(
        couponToConsume &&
          (!referralCodeFallback || referralCodeFallback.trim().toUpperCase() === couponToConsume.code.trim().toUpperCase())
      );

    const offerBaseVal = calculateServicesTotal(currentIds);
    const paidAmount = finalPrice > 0 || appliedCoupon ? finalPrice : offerBaseVal;
    const discountAppliedAmount = Number(Math.max(0, offerBaseVal - paidAmount).toFixed(2));
    const commPct = Number(couponToConsume?.commissionPercentage || 0);
    const { baseAmount: commBase, commissionValue: commVal } = calculateAffiliateCommission({
      paidPrice: paidAmount,
      commissionPercentage: commPct,
      selectedServiceIds: currentIds,
      planKey: finalPlan,
      planName: summaryLabel,
      originalPrice: offerBaseVal,
      discountApplied: discountAppliedAmount,
      discountPercent: couponToConsume?.discountType === 'fixed' ? 0 : Number(couponToConsume?.discount || 0)
    });
    const resolvedPaymentId = String(mpIdCustom || pixData?.id || 'mp_' + finalPlan + '_' + Date.now());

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

    // 1. Update user document
    try {
      if (patientUid) {
        await setDoc(
          doc(db, 'users', patientUid),
          {
            pagamento_consulta: true,
            pagamento_premium: isPrem,
            hasPaid: true,
            isPaid: true,
            plan: finalPlan,
            selectedOffer: finalPlan,
            selectedServiceIds: currentIds,
            selectedServices: serializedServices,
            servicesSummary: summaryLabel,
            paidAmount,
            lastPaymentAmount: paidAmount,
            tier: isPrem ? 'Premium' : 'basic',
            queueType: targetQueueType,
            allowDualChat,
            isPremium: isPrem,
            consultationStatus: 'waiting',
            inQueue: true,
            isConsultationFinished: false,
            consultationActive: false,
            lastPaymentDate: new Date().toISOString(),
            ...(couponToConsume
              ? {
                  usedCouponCode: couponToConsume.code,
                  affiliateName: couponToConsume.affiliateName || '',
                  viaReferralLink: isViaReferralLink
                }
              : {})
          },
          { merge: true }
        );
      }
    } catch (e) {
      console.error('Erro ao atualizar documento do usuário:', e);
    }

    // 2. Record payment metadata in payments collection only when a real numeric Mercado Pago payment ID exists
    if (/^\d+$/.test(resolvedPaymentId) && paidAmount > 0) {
      try {
        await setDoc(
          doc(db, 'payments', resolvedPaymentId),
          {
            mpId: resolvedPaymentId,
            type: summaryLabel,
            grossValue: paidAmount,
            originalValue: offerBaseVal,
            plan: finalPlan,
            selectedOffer: finalPlan,
            selectedServiceIds: currentIds,
            selectedServices: serializedServices,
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
            professional: meta.professionalsLabel,
            status: 'approved',
            ...(couponToConsume
              ? {
                  couponCode: couponToConsume.code,
                  couponId: couponToConsume.id,
                  couponDiscount: couponToConsume.discount,
                  affiliateName: couponToConsume.affiliateName || '',
                  commissionPercentage: commPct,
                  commissionBaseAmount: commBase,
                  commissionValue: commVal,
                  viaReferralLink: isViaReferralLink
                }
              : {})
          },
          { merge: true }
        );
      } catch (e) {
        console.error('Erro ao registrar pagamento em payments:', e);
      }
    }

    // 3. Consume coupon & record affiliate commission
    if (couponToConsume) {
      try {
        const uid = patientUid || 'paciente_' + Date.now().toString(36);
        const uemail = patientEmail || undefined;
        await useCoupon(couponToConsume.id || couponToConsume.code, uid, uemail, {
          planName: summaryLabel,
          planKey: finalPlan,
          selectedServiceIds: currentIds,
          price: paidAmount,
          originalPrice: offerBaseVal,
          discountApplied: discountAppliedAmount,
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
        console.error('Erro ao registrar uso do cupom:', e);
      }
    }

    // 4. Join waiting queue immediately
    try {
      await joinQueue({
        id: patientUid,
        patientName,
        email: patientEmail,
        phone: patientPhone,
        cpf: patientCpf,
        birthDate: st.userBirthDate || '',
        answers: {
          ...(st.answers || {}),
          selectedServiceIds: currentIds,
          selectedServices: serializedServices,
          servicesSummary: summaryLabel
        },
        isPremium: isPrem,
        plan: finalPlan,
        queueType: targetQueueType,
        allowDualChat,
        selectedOffer: finalPlan,
        selectedServiceIds: currentIds,
        selectedServices: serializedServices,
        servicesSummary: summaryLabel,
        paidAmount,
        lastPaymentAmount: paidAmount,
        freshPayment: true,
        pagamento_consulta: true,
        pagamento_premium: isPrem,
        hasPaid: true,
        isPaid: true
      } as any);
    } catch (err) {
      console.error('Erro ao ingressar na fila pós-pagamento:', err);
    }

    setTimeout(() => {
      navigate('/queue');
    }, 600);
  };

  React.useEffect(() => {
    const activePaymentId =
      pixData?.id || (typeof window !== 'undefined' ? localStorage.getItem('mecura_pending_payment_id') : null);
    let isHandled = false;

    const checkPaymentNow = async () => {
      if (isHandled) return;
      const payId =
        pixData?.id || (typeof window !== 'undefined' ? localStorage.getItem('mecura_pending_payment_id') : null);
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

      const currentUid =
        auth.currentUser?.uid ||
        useStore.getState().patientId ||
        (typeof window !== 'undefined' ? localStorage.getItem('mecura_patientId') : null);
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
        } catch {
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
      const isFinished =
        st.isConsultationFinished ||
        (typeof window !== 'undefined' && localStorage.getItem('mecura_consultation_finished') === 'true');
      const approvedAtRaw = typeof window !== 'undefined' ? Number(localStorage.getItem('mecura_payment_approved_at') || 0) : 0;
      const isRecentlyApproved = approvedAtRaw > 0 && Date.now() - approvedAtRaw < 120000;
      if (!isFinished && (st.inQueue || isRecentlyApproved) && typeof window !== 'undefined' && localStorage.getItem('mecura_pagamento') === 'true') {
        navigate('/queue');
        return;
      }
    }

    if (paymentParam === 'failed' || paymentParam === 'cancelled' || statusParam === 'rejected') {
      setStep('checkout');
      setPaymentMethod('card');
      setPagamentoConsulta(false);
      if (typeof window !== 'undefined') {
        localStorage.removeItem('mecura_pagamento');
        localStorage.removeItem('mecura_consultation_active');
      }
      setErrorToast(
        'O pagamento com cartão não foi concluído ou foi recusado pelo Mercado Pago. Você pode tentar novamente com outro cartão ou pagar via Pix.'
      );
      window.history.replaceState({}, '', window.location.pathname);
      return;
    }

    if (statusParam === 'approved' || (paymentId && statusParam === 'approved') || paymentParam === 'success') {
      setIsLoading(true);
      if (paymentId) {
        fetch(`/api/payment-status/${paymentId}`)
          .then((res) => res.json())
          .then((data) => {
            setIsLoading(false);
            window.history.replaceState({}, '', window.location.pathname);
            handleSuccess(paymentId, data.plan || planParam || undefined);
          })
          .catch((err) => {
            setIsLoading(false);
            console.error('Erro ao verificar pagamento MP, aplicando aprovação:', err);
            window.history.replaceState({}, '', window.location.pathname);
            handleSuccess(paymentId, planParam || undefined);
          });
      } else {
        setIsLoading(false);
        window.history.replaceState({}, '', window.location.pathname);
        handleSuccess(undefined, planParam || undefined);
      }
    }
  }, [navigate, setPagamentoConsulta]);

  const visibleServices =
    activeCategory === 'all'
      ? INDIVIDUAL_SERVICES
      : INDIVIDUAL_SERVICES.filter((s) => s.category === activeCategory);

  return (
    <div className="flex flex-col min-h-full bg-[#000000] text-white overflow-hidden relative">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="absolute top-0 left-0 right-0 px-4 sm:px-6 py-4 z-20 flex justify-between items-center bg-[#000000]/90 backdrop-blur-xl border-b border-white/5"
      >
        <button
          type="button"
          onClick={() => {
            if (pixData) setPixData(null);
            else if (cardUrl) setCardUrl(null);
            else if (step === 'checkout') setStep('services');
            else navigate(-1);
            scrollToTop();
          }}
          className="w-10 h-10 rounded-full flex items-center justify-center bg-white/5 border border-white/10 hover:bg-white/10 transition-all cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5 text-white" />
        </button>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-mecura-neon/10 border border-mecura-neon/20 shadow-[0_0_15px_rgba(166,255,0,0.1)]">
          <Lock className="w-3.5 h-3.5 text-mecura-neon" />
          <span className="text-[10px] font-bold text-mecura-neon uppercase tracking-widest">
            {step === 'services' ? 'Serviços Individuais' : 'Pagamento Seguro'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => openLegalTab('conselhos')}
          className="text-[10px] font-bold text-[#9A9AB5] hover:text-mecura-neon transition-colors border border-white/10 bg-white/5 px-2.5 py-1.5 rounded-full cursor-pointer"
        >
          Conselhos
        </button>
      </motion.div>

      <div
        ref={scrollContainerRef}
        className={`flex-1 overflow-y-auto pt-20 ${step === 'services' ? 'pb-56' : 'pb-48'} px-4 sm:px-6 flex flex-col relative z-10 max-w-2xl w-full mx-auto`}
      >
        <AnimatePresence mode="wait">
          {pixData ? (
            <motion.div
              key="pix"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex flex-col items-center pt-4"
            >
              <div className="w-20 h-20 rounded-full flex items-center justify-center mb-5 shadow-[0_0_30px_rgba(0,0,0,0.5)] bg-[#A6FF00]/10 border border-[#A6FF00]/20">
                <PixIcon className="w-10 h-10 text-mecura-neon" />
              </div>

              <h2 className="text-2xl font-bold text-center text-white mb-2 tracking-tight">Escaneie o QR Code</h2>
              <p className="text-[#8A8A9E] text-center text-sm mb-2 max-w-[300px]">
                Pague via Pix para confirmar seu atendimento e ingressar na fila de avaliação dentro do app.
              </p>
              <p className="text-mecura-neon font-black text-lg mb-6">{formatBRL(finalPrice)}</p>

              <div className="bg-white p-5 rounded-[32px] mb-6 shadow-2xl relative group">
                <img
                  src={`data:image/png;base64,${pixData.qr_code_base64}`}
                  alt="Pix QR Code"
                  className="w-56 h-56 mx-auto relative z-10"
                />
                <div className="absolute inset-0 border-[6px] border-mecura-neon/20 rounded-[32px] animate-pulse -z-10" />
              </div>

              <div className="w-full bg-[#12121A] rounded-[28px] p-5 border border-white/5 mb-6 shadow-xl">
                <p className="text-[#8A8A9E] text-[10px] uppercase font-bold tracking-widest text-center mb-3">
                  Código Pix Copia e Cola
                </p>
                <div className="bg-[#050508] border border-white/5 p-3.5 rounded-2xl flex items-center gap-3">
                  <span className="text-[12px] text-[#8A8A9E] truncate font-mono text-left flex-1">{pixData.qr_code}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(pixData.qr_code).catch(() => {});
                      setCopiedPix(true);
                      setTimeout(() => setCopiedPix(false), 2500);
                    }}
                    className="bg-mecura-neon/10 hover:bg-mecura-neon/20 text-mecura-neon p-2.5 rounded-xl transition-colors border border-mecura-neon/20 flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedPix ? <Check className="w-5 h-5" /> : <Ticket className="w-5 h-5" />}
                    {copiedPix && <span className="text-[11px] font-bold">Copiado!</span>}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-3 py-3.5 bg-mecura-neon/5 px-6 rounded-full border border-mecura-neon/10">
                <div className="w-2.5 h-2.5 bg-mecura-neon rounded-full animate-pulse shadow-[0_0_10px_#A6FF00]" />
                <span className="text-mecura-neon text-xs font-bold tracking-widest uppercase">
                  Aguardando confirmação...
                </span>
              </div>

              <button
                type="button"
                onClick={() => setPixData(null)}
                className="mt-6 text-[#8A8A9E] text-sm font-medium hover:text-white transition-colors underline decoration-white/20 underline-offset-4 cursor-pointer"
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
              className="flex flex-col items-center pt-4"
            >
              <div className="w-20 h-20 rounded-full flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(0,0,0,0.5)] bg-mecura-neon/10 border border-mecura-neon/20">
                <CreditCard className="w-10 h-10 text-mecura-neon" />
              </div>

              <h2 className="text-2xl font-bold text-center text-white mb-2 tracking-tight">Checkout Mercado Pago</h2>
              <p className="text-[#8A8A9E] text-center text-sm mb-6 max-w-[340px]">
                Clique no botão abaixo para abrir a página de pagamento seguro do Mercado Pago ({formatBRL(finalPrice)}).
              </p>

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
                <p className="text-[#8A8A9E] text-xs leading-relaxed">
                  Pague com Visa, Mastercard, Elo, Hipercard ou Amex em até {maxInstallments}x com proteção Mercado Pago.
                </p>
              </div>

              <div className="flex items-center gap-3 py-3 bg-mecura-neon/5 px-5 rounded-full border border-mecura-neon/10">
                <div className="w-2.5 h-2.5 bg-mecura-neon rounded-full animate-pulse shadow-[0_0_10px_#A6FF00]" />
                <span className="text-mecura-neon text-xs font-bold tracking-widest uppercase">
                  Aguardando pagamento...
                </span>
              </div>

              <button
                type="button"
                onClick={() => setCardUrl(null)}
                className="mt-6 text-[#8A8A9E] text-sm font-medium hover:text-white transition-colors underline decoration-white/20 underline-offset-4 cursor-pointer"
              >
                Escolher outro pagamento
              </button>
            </motion.div>
          ) : step === 'services' ? (
            <motion.div
              key="services"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="flex flex-col pt-2"
            >
              {/* Title */}
              <div className="text-center mb-5">
                <p className="text-[11px] font-bold text-mecura-neon uppercase tracking-[0.2em] mb-1.5">
                  Atendimento Sob Medida
                </p>
                <h2 className="text-2xl sm:text-3xl font-serif font-bold text-white leading-tight tracking-tight">
                  {userName ? `${userName}, selecione` : 'Selecione'} os Serviços
                </h2>
                <p className="text-[#9A9AB5] text-xs sm:text-sm mt-1.5 max-w-md mx-auto leading-relaxed">
                  Sem pacotes obrigatórios. Escolha apenas os atendimentos e laudos individuais que você precisa — o valor total é somado automaticamente.
                </p>
              </div>

              {/* Category Filter Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-4 no-scrollbar">
                <button
                  type="button"
                  onClick={() => setActiveCategory('all')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border whitespace-nowrap transition-all cursor-pointer ${
                    activeCategory === 'all'
                      ? 'bg-mecura-neon text-black border-mecura-neon shadow-[0_0_16px_rgba(166,255,0,0.25)]'
                      : 'bg-[#12121A] text-[#A1A1AA] border-white/10 hover:border-white/20 hover:text-white'
                  }`}
                >
                  Todos ({INDIVIDUAL_SERVICES.length})
                </button>
                {SERVICE_CATEGORIES.map((cat) => {
                  const countInCat = INDIVIDUAL_SERVICES.filter((s) => s.category === cat.id).length;
                  const selectedInCat = selectedServices.filter((s) => s.category === cat.id).length;
                  const isActive = activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveCategory(cat.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border whitespace-nowrap flex items-center gap-1.5 transition-all cursor-pointer ${
                        isActive
                          ? 'bg-white text-black border-white'
                          : 'bg-[#12121A] text-[#A1A1AA] border-white/10 hover:border-white/20 hover:text-white'
                      }`}
                    >
                      {CATEGORY_ICON[cat.id]}
                      <span>{cat.label.split(' ')[0]}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-md ${isActive ? 'bg-black/15 text-black' : 'bg-white/10 text-white/80'}`}>
                        {selectedInCat > 0 ? `${selectedInCat}/${countInCat}` : countInCat}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Services List */}
              <div className="space-y-4">
                {visibleServices.map((service) => {
                  const isSelected = selectedServiceIds.includes(service.id);
                  const isExpanded = Boolean(expandedServiceIds[service.id]);
                  const hasPsicomotorSelected = selectedServiceIds.includes('consulta_psicomotor');
                  const isExclusiveConsultation = MEDICAL_CONSULTATION_IDS.includes(service.id);
                  const accent = CATEGORY_ACCENT[service.category];
                  return (
                    <div
                      key={service.id}
                      onClick={() => toggleService(service.id)}
                      role={isExclusiveConsultation ? 'radio' : 'checkbox'}
                      aria-checked={isSelected}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggleService(service.id);
                        }
                      }}
                      className={`w-full rounded-[24px] p-4 sm:p-5 border transition-all cursor-pointer select-none ${
                        isSelected
                          ? `${accent.activeBg} ${accent.border} shadow-[0_0_24px_rgba(0,0,0,0.45)]`
                          : 'bg-[#0E0E15] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-start gap-3.5">
                        {/* Selection Indicator (Radio for mutually exclusive consultations, Checkbox for optional services) */}
                        <div
                          className={`mt-0.5 w-6 h-6 border-2 flex items-center justify-center shrink-0 transition-all ${
                            isExclusiveConsultation ? 'rounded-full' : 'rounded-lg'
                          } ${
                            isSelected ? accent.checkBg : 'border-white/25 bg-black/50'
                          }`}
                        >
                          {isSelected &&
                            (isExclusiveConsultation ? (
                              <span className="w-2.5 h-2.5 rounded-full bg-black" />
                            ) : (
                              <Check className="w-4 h-4 stroke-[3]" />
                            ))}
                        </div>

                        <div className="flex-1 min-w-0">
                          {/* Top Row: Category Badge & Price */}
                          <div className="flex items-start justify-between gap-3 mb-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                                <span
                                  className={`inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md border ${accent.badge}`}
                                >
                                  {CATEGORY_ICON[service.category]}
                                  <span>{service.categoryLabel}</span>
                                </span>
                                {isExclusiveConsultation && (
                                  <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-md bg-white/[0.06] text-white/75 border border-white/10">
                                    Escolha 1 consulta (R$ 49,90 ou R$ 100)
                                  </span>
                                )}
                              </div>
                              <h3 className="text-[15px] sm:text-base font-bold text-white leading-snug">
                                {service.name}
                              </h3>
                              <p className="text-xs text-[#B4B4C7] mt-0.5 leading-snug">{service.subtitle}</p>
                            </div>

                            <div className="text-right shrink-0">
                              <div className={`text-xl sm:text-2xl font-black leading-none tracking-tight ${isSelected ? accent.text : 'text-white'}`}>
                                {formatBRL(getEffectiveServicePrice(service.id, selectedServiceIds))}
                              </div>
                              <span className="text-[10px] text-[#8A8A9E] block mt-1">
                                {service.id === 'consulta_psicomotor' && selectedServiceIds.includes('consulta_evolutivo')
                                  ? 'Adicional à Consulta'
                                  : service.priceNote || 'Valor individual'}
                              </span>
                            </div>
                          </div>

                          {/* Rich Feature Tags */}
                          {service.badges && service.badges.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-2 mb-1">
                              {service.badges.map((badge, bIdx) => (
                                <span
                                  key={bIdx}
                                  className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                    isSelected
                                      ? 'bg-white/10 text-white border-white/15'
                                      : 'bg-white/[0.04] text-[#C8C8DA] border-white/10'
                                  }`}
                                >
                                  <Sparkles className={`w-2.5 h-2.5 ${accent.text}`} />
                                  {badge}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Highlights */}
                          <div className="space-y-1.5 mt-3 pt-3 border-t border-white/5">
                            {service.highlights.map((hl, idx) => (
                              <div key={idx} className="flex items-start gap-2 text-xs text-[#D6D6E4]">
                                <Check className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${accent.text}`} />
                                <span className="leading-snug">{hl}</span>
                              </div>
                            ))}
                          </div>

                          {/* Inline Laudo Psicomotor (+ R$ 80,00) Toggle inside Consulta + Laudo Evolutivo (R$ 100,00) */}
                          {service.id === 'consulta_evolutivo' && (
                            <div
                              onClick={togglePsicomotorAddon}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  togglePsicomotorAddon(e as unknown as React.MouseEvent);
                                }
                              }}
                              className={`mt-3.5 p-3 rounded-xl border transition-all flex items-start justify-between gap-2.5 cursor-pointer ${
                                hasPsicomotorSelected
                                  ? 'bg-mecura-neon/15 border-mecura-neon/50 shadow-[0_0_16px_rgba(166,255,0,0.12)]'
                                  : 'bg-black/45 border-dashed border-mecura-neon/35 hover:border-mecura-neon/60 hover:bg-mecura-neon/5'
                              }`}
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <div
                                  className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all ${
                                    hasPsicomotorSelected
                                      ? 'bg-mecura-neon border-mecura-neon text-black'
                                      : 'border-mecura-neon/50 bg-black/60 text-mecura-neon'
                                  }`}
                                >
                                  {hasPsicomotorSelected ? (
                                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                                  ) : (
                                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <span className="text-xs font-extrabold text-white block leading-tight">
                                    Incluir Laudo Psicomotor
                                  </span>
                                  <span className="text-[10px] text-[#B4B4C7] block mt-0.5 leading-snug">
                                    {hasPsicomotorSelected
                                      ? 'Incluído no atendimento · Total combinado: R$ 180,00 (com Retorno + ANVISA)'
                                      : 'Adicione avaliação e laudo psicomotor neste atendimento'}
                                  </span>
                                </div>
                              </div>
                              <span
                                className={`text-xs font-black whitespace-nowrap px-2 py-1 rounded-lg shrink-0 ${
                                  hasPsicomotorSelected
                                    ? 'bg-mecura-neon text-black'
                                    : 'bg-mecura-neon/15 text-mecura-neon border border-mecura-neon/30'
                                }`}
                              >
                                + R$ 80,00
                              </span>
                            </div>
                          )}

                          {/* Expandable Complementary Information Toggle */}
                          {((service.complementarySections && service.complementarySections.length > 0) || service.returnPolicy) && (
                            <div className="mt-3 pt-2.5 border-t border-white/5">
                              <button
                                type="button"
                                onClick={(e) => toggleExpandedService(service.id, e)}
                                aria-expanded={isExpanded}
                                className="w-full flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/10 text-left transition-colors cursor-pointer"
                              >
                                <span className={`text-[11px] font-bold flex items-center gap-1.5 ${isExpanded ? accent.text : 'text-white/90'}`}>
                                  <Info className={`w-3.5 h-3.5 shrink-0 ${accent.text}`} />
                                  <span>
                                    {isExpanded
                                      ? 'Ocultar critérios e detalhes completos'
                                      : 'Ver critérios e detalhes completos'}
                                  </span>
                                </span>
                                <ChevronDown
                                  className={`w-4 h-4 shrink-0 transition-transform duration-200 ${accent.text} ${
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
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <div className="mt-2.5 p-3.5 rounded-2xl bg-black/50 border border-white/10 space-y-3 text-left">
                                      <p className="text-[11px] text-[#C6C6D8] leading-relaxed">
                                        {service.description}
                                      </p>

                                      {service.returnPolicy && (
                                        <div className="p-2.5 rounded-xl bg-mecura-neon/10 border border-mecura-neon/25 flex items-start gap-2">
                                          <RotateCcw className="w-3.5 h-3.5 text-mecura-neon shrink-0 mt-0.5" />
                                          <p className="text-[11px] text-white/90 leading-snug">
                                            <strong className="text-mecura-neon">Retorno & Acompanhamento: </strong>
                                            {service.returnPolicy}
                                          </p>
                                        </div>
                                      )}

                                      {service.complementarySections?.map((section, sIdx) => (
                                        <div key={sIdx} className="space-y-1.5">
                                          <h4 className={`text-[10px] font-extrabold uppercase tracking-wider ${accent.text}`}>
                                            {section.title}
                                          </h4>
                                          <ul className="space-y-1">
                                            {section.items.map((itemText, iIdx) => (
                                              <li key={iIdx} className="flex items-start gap-2 text-[11px] text-[#B8B8CC] leading-snug">
                                                <CheckCircle2 className={`w-3 h-3 shrink-0 mt-0.5 ${accent.text}`} />
                                                <span>{itemText}</span>
                                              </li>
                                            ))}
                                          </ul>
                                        </div>
                                      ))}
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          )}

                          {/* Professional & Compliance Footer */}
                          <div className="mt-3 pt-2.5 border-t border-white/5 flex items-center gap-2.5 text-[11px] text-[#8A8A9E]">
                            <div className={`w-8 h-8 rounded-lg overflow-hidden border border-white/15 shrink-0 ${service.avatarBgClass || 'bg-[#0A0A0F]'}`}>
                              <img
                                src={service.avatarUrl}
                                alt={service.professionalName}
                                className={`w-full h-full ${service.avatarImgClass || 'object-cover object-top'}`}
                              />
                            </div>
                            <div className="min-w-0">
                              <span className="font-semibold text-white/90 block leading-tight truncate">
                                {service.professionalName}
                              </span>
                              <span className="font-mono text-[10px] text-[#A1A1AA]">
                                {service.professionalRole} • {service.councilRegistration}
                              </span>
                            </div>
                          </div>
                          <p className="text-[10px] text-[#7D7D94] mt-1 leading-relaxed">
                            {service.complianceNote}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Transparency & Council Reassurance */}
              <div className="mt-5 p-4 rounded-2xl bg-[#111119] border border-white/10 text-left space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <ShieldCheck className="w-4 h-4 text-mecura-neon shrink-0" />
                    <span>Autonomia Profissional & Conformidade</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openLegalTab('conselhos')}
                    className="text-[11px] font-bold text-mecura-neon hover:underline cursor-pointer"
                  >
                    Ver Conselhos e TCLE
                  </button>
                </div>
                <p className="text-[11px] text-[#9A9AB5] leading-relaxed">
                  Os honorários remuneram exclusivamente a avaliação clínica ou técnica de cada profissional habilitado (CFM, CFP, CONFEA/CREA e CFF/CRF). Receitas e laudos são emitidos somente quando houver indicação técnica após avaliação individual.
                </p>
              </div>
            </motion.div>
          ) : (
            /* STEP 2: CHECKOUT (RESUMO ITEMIZADO + CUPOM + PAGAMENTO + TCLE) */
            <motion.div
              key="checkout"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex flex-col pt-3"
            >
              {/* Itemized Selected Services Card */}
              <div className="w-full rounded-[24px] p-4 sm:p-5 mb-5 bg-[#11111A] border border-mecura-neon/30 shadow-xl">
                <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-mecura-neon" />
                    <span className="text-xs font-bold uppercase tracking-wider text-white">
                      Serviços Selecionados ({selectedServices.length})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setStep('services');
                      scrollToTop();
                    }}
                    className="text-xs text-mecura-neon hover:underline font-semibold flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Alterar</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {selectedServices.map((srv) => (
                    <div key={srv.id} className="flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="text-white font-semibold leading-snug truncate">{srv.name}</p>
                        <p className="text-[11px] text-[#8A8A9E] truncate">
                          {srv.professionalName} • {srv.councilRegistration}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-bold text-white font-mono text-xs sm:text-sm">
                          {formatBRL(getEffectiveServicePrice(srv.id, selectedServiceIds))}
                        </span>
                        {selectedServices.length > 1 && (
                          <button
                            type="button"
                            onClick={() => toggleService(srv.id)}
                            title="Remover serviço"
                            className="p-1.5 rounded-lg text-[#8A8A9E] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {appliedCoupon && (
                  <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                    <span className="text-[#9A9AB5]">Subtotal</span>
                    <span className="text-[#9A9AB5] font-mono">{formatBRL(basePrice)}</span>
                  </div>
                )}
              </div>

              {/* Total Display */}
              <div className="text-center mb-6 relative">
                <p className="text-[#8A8A9E] mb-1.5 font-medium tracking-wide uppercase text-xs">Total a Pagar:</p>
                <div className="text-[52px] sm:text-[60px] font-black tracking-tighter relative z-10 leading-none text-mecura-neon drop-shadow-[0_0_20px_rgba(166,255,0,0.2)]">
                  {formatBRL(finalPrice)}
                </div>
                {appliedCoupon && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="inline-flex items-center gap-2 px-3.5 py-1.5 mt-3 bg-mecura-neon/10 border border-mecura-neon/25 rounded-full"
                  >
                    <Ticket className="w-4 h-4 text-mecura-neon" />
                    <span className="text-xs font-bold text-mecura-neon uppercase tracking-wide">
                      Cupom {appliedCoupon.code} (-{appliedCoupon.discountType === 'fixed' ? formatBRL(appliedCoupon.discount) : `${appliedCoupon.discount}%`})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCoupon(null);
                        setCouponCode('');
                        localStorage.removeItem('mecura_applied_coupon');
                      }}
                      className="text-mecura-neon/70 hover:text-white cursor-pointer"
                      title="Remover cupom"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </motion.div>
                )}
              </div>

              {/* Coupon Input */}
              {!appliedCoupon && (
                <div className="bg-[#12121A] rounded-[22px] p-3.5 mb-5 border border-white/5 shadow-xl">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      placeholder="Possui cupom de desconto?"
                      className="flex-1 bg-[#050508] border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-mecura-neon/40 uppercase placeholder:normal-case placeholder:text-[#8A8A9E]"
                    />
                    <Button
                      onClick={handleApplyCoupon}
                      isLoading={false}
                      disabled={!couponCode}
                      className="bg-mecura-neon text-black font-bold h-12 px-5 rounded-xl"
                    >
                      Aplicar
                    </Button>
                  </div>
                  {couponError && <p className="text-red-400 text-xs mt-2 px-1">{couponError}</p>}
                </div>
              )}

              {/* Payment Methods */}
              <div className="space-y-3 mb-5">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('pix')}
                  className={`w-full text-left rounded-[22px] p-4 border transition-all cursor-pointer flex items-center justify-between ${
                    paymentMethod === 'pix'
                      ? 'bg-[#0D140A] border-mecura-neon/50 shadow-[0_0_20px_rgba(166,255,0,0.1)]'
                      : 'bg-[#0E0E15] border-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${paymentMethod === 'pix' ? 'bg-mecura-neon/15 text-mecura-neon' : 'bg-white/5 text-[#8A8A9E]'}`}>
                      <PixIcon className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-base text-white">Pix</p>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-mecura-neon/10 text-mecura-neon border border-mecura-neon/25">
                          Compensação rápida
                        </span>
                      </div>
                      <p className="text-xs text-[#9A9AB5]">Confirmação automática do pagamento no aplicativo</p>
                    </div>
                  </div>
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${paymentMethod === 'pix' ? 'border-mecura-neon bg-mecura-neon/10' : 'border-white/25'}`}>
                    {paymentMethod === 'pix' && <div className="w-2.5 h-2.5 bg-mecura-neon rounded-full" />}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('card')}
                  className={`w-full text-left rounded-[22px] p-4 border transition-all cursor-pointer flex items-center justify-between ${
                    paymentMethod === 'card'
                      ? 'bg-[#0D140A] border-mecura-neon/50 shadow-[0_0_20px_rgba(166,255,0,0.1)]'
                      : 'bg-[#0E0E15] border-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${paymentMethod === 'card' ? 'bg-mecura-neon/15 text-mecura-neon' : 'bg-white/5 text-[#8A8A9E]'}`}>
                      <CreditCard className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-base text-white">Cartão de Crédito</p>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/5 text-[#A1A1AA] border border-white/10">
                          Até {maxInstallments}x
                        </span>
                      </div>
                      <p className="text-xs text-[#9A9AB5]">Crédito ou Débito via Mercado Pago</p>
                    </div>
                  </div>
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${paymentMethod === 'card' ? 'border-mecura-neon bg-mecura-neon/10' : 'border-white/25'}`}>
                    {paymentMethod === 'card' && <div className="w-2.5 h-2.5 bg-mecura-neon rounded-full" />}
                  </div>
                </button>
              </div>

              {/* Mandatory TCLE Consent Gate */}
              <div
                className={`p-4 rounded-2xl border mb-4 transition-colors ${
                  tcleError
                    ? 'bg-red-950/30 border-red-500/50'
                    : tcleAccepted
                      ? 'bg-mecura-neon/5 border-mecura-neon/40'
                      : 'bg-[#12121A] border-white/15'
                }`}
              >
                <label className="flex items-start gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={tcleAccepted}
                    onChange={(e) => {
                      setTcleAccepted(e.target.checked);
                      if (e.target.checked) setTcleError(null);
                    }}
                    className="mt-1 w-4 h-4 accent-[#A6FF00] rounded cursor-pointer shrink-0"
                  />
                  <span className="text-[11px] leading-relaxed text-[#C8C8D8]">
                    Li e concordo com o <strong className="text-white">Termo de Consentimento Livre e Esclarecido (TCLE {TCLE_DATA.version})</strong>, os Termos de Uso e a Política LGPD. Declaro ciência de que os honorários remuneram a avaliação profissional (CFM/CFP/CREA/CFF), sem garantia prévia de prescrição, laudo ou decisão judicial, e que este serviço não atende emergências (SAMU 192 / CVV 188).
                  </span>
                </label>
                <div className="mt-2.5 pl-7 flex items-center justify-between gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => openLegalTab('conselhos')}
                    className="text-[11px] font-bold text-mecura-neon hover:underline cursor-pointer"
                  >
                    Ler TCLE completo e Conselhos (CRM · CRP · CREA · CRF) →
                  </button>
                  {tcleAccepted && <span className="text-[10px] font-bold text-emerald-400">✓ Pronto para registro</span>}
                </div>
                {tcleError && <p className="text-[11px] text-red-300 font-semibold mt-2 pl-7">{tcleError}</p>}
              </div>

              {/* Security Banner */}
              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/5 flex flex-col items-center justify-center gap-1.5 text-xs text-[#8A8A9E] text-center">
                <div className="flex items-center justify-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-mecura-neon shrink-0" />
                  <span>Ambiente Seguro Criptografado • Dados Protegidos pela LGPD</span>
                </div>
                <div className="text-[11px] text-[#8A8A9E]/80 flex items-center justify-center gap-1.5 flex-wrap">
                  <span>{INSTITUTIONAL_INFO.companyName}</span>
                  <span>•</span>
                  <span>
                    CNPJ: <strong className="text-white font-mono">{INSTITUTIONAL_INFO.cnpj}</strong>
                  </span>
                  <span>•</span>
                  <button
                    type="button"
                    onClick={() => openLegalTab('conselhos')}
                    className="text-mecura-neon hover:underline font-semibold cursor-pointer"
                  >
                    Conselhos, TCLE & LGPD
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
        className="absolute bottom-0 left-0 right-0 px-4 sm:px-6 pb-5 pt-8 z-20 bg-gradient-to-t from-[#050508] via-[#050508]/95 to-transparent flex flex-col items-center"
      >
        <div className="w-full max-w-2xl">
          {pixData ? (
            <div className="flex flex-col gap-2.5 w-full">
              <Button
                className="w-full h-12 bg-[#1A1A26] border border-mecura-neon/50 text-mecura-neon hover:bg-mecura-neon/10"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(pixData.qr_code);
                    setCopiedPix(true);
                    setInfoToast("Código Pix copiado! Após pagar no seu banco, clique em 'Já Paguei'.");
                    setTimeout(() => setCopiedPix(false), 3000);
                  } catch {
                    setErrorToast('Não foi possível copiar automaticamente. Copie o código Pix no campo acima.');
                  }
                }}
              >
                {copiedPix ? 'Código Pix Copiado!' : 'Copiar Código Pix'}
              </Button>
              <Button
                className="w-full h-14 text-base font-bold bg-mecura-neon text-black shadow-[0_0_30px_rgba(166,255,0,0.3)]"
                onClick={async () => {
                  if (!pixData?.id) {
                    setErrorToast('Código Pix não gerado.');
                    return;
                  }
                  try {
                    setIsLoading(true);
                    const response = await fetchApi(`/api/payment-status/${pixData.id}`);
                    const data = await response.json();
                    setIsLoading(false);
                    if (data.status === 'approved' || data.status === 'completed') {
                      handleSuccess(pixData.id, data.plan);
                    } else {
                      setInfoToast(
                        'O Mercado Pago ainda não identificou a compensação deste Pix (Status: Pendente). Assim que o banco confirmar, a liberação acontece automaticamente.'
                      );
                    }
                  } catch {
                    setIsLoading(false);
                    setErrorToast('Não foi possível consultar o status do Pix agora. Tente novamente em instantes.');
                  }
                }}
                disabled={isLoading}
              >
                Já Paguei (Verificar no Mercado Pago)
              </Button>
            </div>
          ) : cardUrl ? (
            <div className="flex flex-col gap-2.5 w-full">
              <a
                href={cardUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-12 bg-[#1A1A26] border border-mecura-neon/50 text-mecura-neon hover:bg-mecura-neon/10 font-bold rounded-2xl flex items-center justify-center gap-2 text-sm transition-all"
              >
                <CreditCard className="w-4 h-4 text-mecura-neon" />
                <span>Abrir Checkout Seguro Mercado Pago</span>
                <ExternalLink className="w-4 h-4 text-mecura-neon" />
              </a>
              <Button
                className="w-full h-13 text-sm font-bold bg-[#161622] border border-mecura-neon/40 text-mecura-neon hover:bg-mecura-neon/10 transition-all flex items-center justify-center gap-2"
                disabled={isLoading}
                onClick={() => {
                  setInfoToast(
                    'O acesso via cartão é liberado automaticamente assim que você concluir o pagamento na página do Mercado Pago.'
                  );
                }}
              >
                <RefreshCw className="w-4 h-4 text-mecura-neon" />
                <span>Aguardando Aprovação do Mercado Pago...</span>
              </Button>
              <button
                type="button"
                onClick={() => {
                  setCardUrl(null);
                  setIsLoading(false);
                }}
                className="text-[#8A8A9E] text-xs underline text-center mt-1 cursor-pointer"
              >
                Escolher outra forma de pagamento
              </button>
            </div>
          ) : step === 'services' ? (
            <div className="w-full flex flex-col gap-2.5">
              {/* Mini Selected Cart Summary */}
              <div className="bg-[#12121C] border border-white/10 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white">
                      {selectedServices.length === 0
                        ? 'Nenhum serviço selecionado'
                        : `${selectedServices.length} ${selectedServices.length === 1 ? 'serviço selecionado' : 'serviços selecionados'}`}
                    </span>
                    {selectedServices.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setSelectedServiceIds([])}
                        className="text-[10px] text-[#8A8A9E] hover:text-red-400 underline cursor-pointer"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-[#9A9AB5] truncate mt-0.5">
                    {selectedServices.length > 0 ? servicesSummary : 'Toque nos serviços acima para montar seu atendimento'}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[10px] text-[#8A8A9E] block uppercase font-bold">Total</span>
                  <span className="text-lg font-black text-mecura-neon leading-none">{formatBRL(basePrice)}</span>
                </div>
              </div>

              <Button
                className="w-full h-14 text-base font-black bg-mecura-neon text-black shadow-[0_0_30px_rgba(166,255,0,0.35)] hover:shadow-[0_0_40px_rgba(166,255,0,0.5)] transition-all flex items-center justify-center gap-2 disabled:opacity-40"
                disabled={selectedServices.length === 0}
                onClick={() => {
                  setStep('checkout');
                  scrollToTop();
                }}
              >
                <span>
                  {selectedServices.length === 0
                    ? 'Selecione ao menos 1 serviço'
                    : `Continuar para Pagamento (${formatBRL(finalPrice)})`}
                </span>
                {selectedServices.length > 0 && <ArrowRight className="w-5 h-5" />}
              </Button>

              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="text-[#8A8A9E] text-xs font-medium hover:text-white transition-colors underline decoration-white/20 underline-offset-4 py-1 text-center cursor-pointer"
              >
                Pular por enquanto e ir para o painel
              </button>
            </div>
          ) : (
            <div className="w-full flex flex-col items-center">
              <Button
                className="w-full h-14 text-base sm:text-lg font-black bg-mecura-neon text-black shadow-[0_0_30px_rgba(166,255,0,0.3)] hover:shadow-[0_0_40px_rgba(166,255,0,0.45)] transition-all flex items-center justify-center gap-2"
                onClick={handlePayment}
                isLoading={isLoading}
                disabled={!paymentMethod || selectedServices.length === 0}
              >
                {paymentMethod === 'card'
                  ? `Pagar ${formatBRL(finalPrice)} no Cartão`
                  : `Gerar Pix de ${formatBRL(finalPrice)}`}
              </Button>

              <button
                type="button"
                onClick={() => {
                  setStep('services');
                  scrollToTop();
                }}
                className="text-[#8A8A9E] text-xs font-medium hover:text-white transition-colors underline decoration-white/20 underline-offset-4 py-1.5 mt-1 cursor-pointer"
              >
                Voltar e alterar serviços selecionados
              </button>

              <button
                type="button"
                onClick={() => openLegalTab('conselhos')}
                className="text-[10px] text-[#8A8A9E]/70 hover:text-[#8A8A9E] transition-colors mt-0.5 font-mono cursor-pointer"
              >
                {INSTITUTIONAL_INFO.companyName} • CNPJ {INSTITUTIONAL_INFO.cnpj} • Conselhos & TCLE
              </button>
            </div>
          )}
        </div>
      </motion.div>

      <LegalInfoModal
        isOpen={showLegalModal}
        onClose={() => setShowLegalModal(false)}
        initialTab={legalModalTab}
      />

      {/* Toasts & Modals (sem window.alert) */}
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
            <button type="button" onClick={() => setErrorToast(null)} className="text-red-300 hover:text-white p-1 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
        {infoToast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed top-6 left-4 right-4 z-50 max-w-md mx-auto bg-[#151822]/95 border border-mecura-neon/40 text-white px-4 py-3.5 rounded-2xl shadow-2xl flex items-start gap-3"
          >
            <Info className="w-5 h-5 text-mecura-neon shrink-0 mt-0.5" />
            <div className="flex-1 text-xs leading-relaxed font-medium">{infoToast}</div>
            <button type="button" onClick={() => setInfoToast(null)} className="text-[#9A9AB5] hover:text-white p-1 cursor-pointer">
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
              <p className="text-mecura-silver text-sm mb-4 leading-relaxed">{successToast}</p>
              <div className="w-6 h-6 border-2 border-mecura-neon border-t-transparent rounded-full animate-spin" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
