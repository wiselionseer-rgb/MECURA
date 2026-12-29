import html2pdf from "html2pdf.js";
import Markdown from 'react-markdown';
import { withSafeComputedStyle, prepareSafeHtml2CanvasCapture } from '../utils/pdfGenerator';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { isToday, isThisWeek, isThisMonth, parseISO, isFuture, startOfDay } from 'date-fns';
import {
  Users,
  FileText,
  Download, UserCircle, MessageCircle,
  Pill,
  MessageSquare,
  BarChart,
  Settings,
  Plus,
  Trash2,
  Edit2,
  CheckCircle,
  XCircle,
  Bell,
  Send,
  Ticket,
  Calendar,
  Clock,
  BrainCircuit,
  Paperclip,
  Bot,
  User,
  X, Key, AlertTriangle, Search, Link2, Copy, Share2, DollarSign, QrCode
, Edit3, Check, LogOut, RefreshCw, Scale, Building2, Lock, ShieldCheck, CreditCard, ChevronLeft, ChevronRight, Filter, Leaf } from 'lucide-react';
import QRCode from 'qrcode';
import { fetchApi } from '../utils/apiClient';
import { useAdminStore } from '../store/useAdminStore';
import { resolvePatientServicesDisplay, formatBRL, ServiceBadgeTone } from '../data/servicesCatalog';
import { cbdGuideData, CBDCategory, CBDProduct } from '../data/cbdGuide';
import { mergeProductCatalogs, subscribeToFirestoreCatalog, syncCatalogToFirestore } from '../utils/productCatalog';
import { useStore } from '../store/useStore';
import { Button } from '../components/ui/Button';
import { db, auth } from '../firebase';
import { sendPasswordResetEmail } from 'firebase/auth';
import { collection, query, orderBy, onSnapshot, updateDoc, doc, getDocs, deleteDoc, addDoc, setDoc, limit } from 'firebase/firestore';
import { INSTITUTIONAL_INFO, LEGAL_OPINION_DATA, PRIVACY_POLICY_LGPD_DATA, TERMS_OF_USE_DATA } from '../data/legalAndPrivacy';
import { triggerAdminBackgroundPush } from '../utils/notifications';
import { AdminOrderBuilderView } from '../components/AdminOrderBuilderView';
import { AdminCouponsAnalyticsView } from '../components/AdminCouponsAnalyticsView';
import { SouCannabisAssociatesView } from '../components/SouCannabisAssociatesView';
import { calculateAffiliateCommission } from '../utils/commissionCalculator';

export const AdminDashboardScreen = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'overview' | 'patients' | 'doctors' | 'chat_patient' | 'chat_doctor' | 'catalog' | 'agronomic' | 'coupons' | 'soucannabis' | 'notifications' | 'agenda' | 'password_requests' | 'legal'>(() => {
    if (typeof window !== 'undefined') {
      const tab = new URLSearchParams(window.location.search).get('tab');
      const allowed = ['overview', 'patients', 'doctors', 'chat_patient', 'chat_doctor', 'catalog', 'agronomic', 'coupons', 'soucannabis', 'notifications', 'agenda', 'password_requests', 'legal'];
      if (tab && allowed.includes(tab)) return tab as any;
    }
    return 'overview';
  });
  const [catalogSubView, setCatalogSubView] = useState<'order_builder' | 'catalog_products'>('order_builder');
  

  const [sendingQueueIds, setSendingQueueIds] = useState<Record<string, boolean>>({});

  const [sendToQueueModalPatient, setSendToQueueModalPatient] = useState<any | null>(null);

  const forceSendToQueue = async (patient: any, targetQueueType: 'doctor' | 'psychologist' | 'complete' = 'doctor') => {
    const pId = patient.id || patient.uid || patient.userId || patient.patientId;
    if (!pId) {
      setSupportToastMessage('ID do paciente não encontrado');
      setShowSupportToast(true);
      setTimeout(() => setShowSupportToast(false), 3000);
      return;
    }

    const isPrem = !!(patient.isPremium || patient.tier === 'Premium' || patient.plan === 'premium' || patient.answers?.isPremium || patient.pagamento_premium);
    const pName = (patient.name || patient.patientName || 'Paciente').trim();

    const planName = targetQueueType === 'psychologist' 
      ? 'psychologist' 
      : (targetQueueType === 'complete' ? 'complete' : (isPrem ? 'premium' : 'basic'));

    const queueLabel = targetQueueType === 'psychologist'
      ? 'Fila do Psicólogo'
      : (targetQueueType === 'complete' ? 'Ambas as Filas (Médico + Psicólogo)' : 'Fila do Médico');

    const queuePayload = {
      id: pId,
      patientId: pId,
      patientName: pName,
      name: pName,
      email: patient.email || 'sem-email@mecura.com',
      phone: patient.phone || patient.whatsapp || patient.answers?.phone || patient.answers?.whatsapp || '',
      cpf: patient.cpf || patient.answers?.cpf || '',
      birthDate: patient.birthDate || patient.answers?.birthDate || '',
      tier: isPrem ? 'Premium' : (patient.tier || 'basic'),
      isPremium: isPrem,
      plan: planName,
      queueType: targetQueueType,
      ...(Array.isArray(patient.selectedServiceIds) && patient.selectedServiceIds.length > 0 ? { selectedServiceIds: patient.selectedServiceIds } : {}),
      ...(Array.isArray(patient.selectedServices) && patient.selectedServices.length > 0 ? { selectedServices: patient.selectedServices } : {}),
      ...(patient.servicesSummary ? { servicesSummary: patient.servicesSummary } : {}),
      ...(patient.paidAmount || patient.lastPaymentAmount ? { paidAmount: Number(patient.paidAmount || patient.lastPaymentAmount), lastPaymentAmount: Number(patient.paidAmount || patient.lastPaymentAmount) } : {}),
      status: 'waiting',
      joinedAt: new Date().toISOString(),
      hasUnread: true,
      lastMessageAt: new Date().toISOString(),
      lastMessageText: `Paciente adicionado à ${queueLabel} pelo Administrador`,
      answers: patient.answers || {},
      pagamento_consulta: true,
      pagamento_premium: isPrem
    };

    // 1. Instant optimistic local UI update in Zustand
    setSendingQueueIds(prev => ({ ...prev, [pId]: true }));
    const currentQueue = useStore.getState().queue || [];
    const existsIdx = currentQueue.findIndex(q => q.id === pId);
    let updatedQueue: any[];
    if (existsIdx >= 0) {
      updatedQueue = currentQueue.map((item, idx) => idx === existsIdx ? { ...item, ...queuePayload, joinedAt: new Date() } : item);
    } else {
      updatedQueue = [{ ...queuePayload, joinedAt: new Date() }, ...currentQueue];
    }
    useStore.setState({ queue: updatedQueue });

    setSupportToastMessage(`✓ ${pName} enviado para a ${queueLabel} com sucesso!`);
    setShowSupportToast(true);
    setTimeout(() => {
      setShowSupportToast(false);
      setSendingQueueIds(prev => ({ ...prev, [pId]: false }));
    }, 3000);

    // 2. Safe non-blocking background persistence
    try {
      // Background Firestore writes with timeout
      Promise.race([
        setDoc(doc(db, 'queue', pId), queuePayload, { merge: true }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 4000))
      ]).catch(e => console.warn('[ADMIN QUEUE] Firestore queue setDoc:', e));

      Promise.race([
        setDoc(doc(db, 'users', pId), {
          inQueue: true,
          queueType: targetQueueType,
          plan: planName,
          consultationStatus: 'waiting',
          pagamento_consulta: true,
          lastUpdated: new Date().toISOString()
        }, { merge: true }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 4000))
      ]).catch(e => console.warn('[ADMIN QUEUE] Firestore users setDoc:', e));

      // Clean old consultation messages
      const msgsRef = collection(db, 'active_consultations', pId, 'messages');
      getDocs(msgsRef).then(snap => {
        snap.forEach(docSnap => deleteDoc(doc(msgsRef, docSnap.id)).catch(() => {}));
      }).catch(() => {});

      // Sincronizar com o endpoint do servidor (/api/queue/force-join)
      fetch('/api/queue/force-join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(queuePayload)
      }).catch(srvErr => console.warn('[SERVER QUEUE SYNC] Erro ao sincronizar com servidor:', srvErr));

      // Disparar notificação para o painel do profissional
      triggerAdminBackgroundPush(
        isPrem ? `👑 Novo Paciente VIP na ${queueLabel}` : `🔔 Novo Paciente na ${queueLabel}`,
        `${pName} foi enviado para a ${queueLabel} pelo Administrador.`,
        '/doctor'
      );
    } finally {
      setTimeout(() => {
        setSendingQueueIds(prev => ({ ...prev, [pId]: false }));
      }, 500);
    }
  };
const [agendaTimeFilter, setAgendaTimeFilter] = useState('all');
  const [patientSearch, setPatientSearch] = useState('');
  const [deletePatientConfirm, setDeletePatientConfirm] = useState<string | null>(null);
  const [showEditPatientPassword, setShowEditPatientPassword] = useState<string | null>(null);
  const [newPatientPassword, setNewPatientPassword] = useState('');
  const [agendaStatusFilter, setAgendaStatusFilter] = useState('all');

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [appointmentToCancel, setAppointmentToCancel] = useState<string | null>(null);

  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [appointmentToReschedule, setAppointmentToReschedule] = useState<string | null>(null);

  const [mpStatus, setMpStatus] = useState<{ configured: boolean; tokenPrefix: string | null } | null>(null);
  const [mpInputToken, setMpInputToken] = useState('');
  const [isSavingMpToken, setIsSavingMpToken] = useState(false);
  const [isSyncingMpPayments, setIsSyncingMpPayments] = useState(false);
  const [selectedFinanceMonth, setSelectedFinanceMonth] = useState<string>('all');

  useEffect(() => {
    fetchApi('/api/mercadopago-status')
      .then(res => res.json())
      .then(data => setMpStatus(data))
      .catch(() => {});

    // Sincroniza pagamentos reais do Mercado Pago automaticamente ao abrir o painel
    fetchApi('/api/mercadopago-payments').catch(() => {});
  }, []);

  const handleSyncMpPayments = async () => {
    setIsSyncingMpPayments(true);
    try {
      const res = await fetchApi('/api/mercadopago-payments');
      const data = await res.json();
      if (data.configured) {
        setSupportToastMessage(`${data.count || 0} compras reais sincronizadas com o Mercado Pago!`);
        setShowSupportToast(true);
        setTimeout(() => setShowSupportToast(false), 3000);
      } else {
        setSupportToastMessage('Token do Mercado Pago não configurado.');
        setShowSupportToast(true);
        setTimeout(() => setShowSupportToast(false), 3000);
      }
    } catch (e) {
      console.error(e);
      setSupportToastMessage('Erro ao sincronizar com Mercado Pago.');
      setShowSupportToast(true);
      setTimeout(() => setShowSupportToast(false), 3000);
    } finally {
      setIsSyncingMpPayments(false);
    }
  };
  const handleDeleteNotification = async (id: string) => {
    deleteNotification(id);
    try {
      if (id.startsWith('global_')) {
        // Unfortunately we might not have the exact doc id if it wasn't saved, 
        // but let's try to find it by query if it doesn't match a doc
        // Actually, if we just delete it from local it's fine, but the old toast issue was solved by the 30 seconds limit!
      } else {
         const docRef = doc(db, 'global_notifications', id);
         await deleteDoc(docRef).catch(() => {});
         const docRef2 = doc(db, 'notifications', id);
         await deleteDoc(docRef2).catch(() => {});
      }
    } catch (e) {
      console.error(e);
    }
  };

  const {
    doctors,
    addDoctor,
    updateDoctor,
    deleteDoctor,
    coupons,
    addCoupon,
    updateCoupon,
    deleteCoupon,
    toggleCouponCommissionPaid,
    setCouponCommissionPaid,
    setMultipleCouponCommissionsPaid,
    notifications,
    addNotification,
    deleteNotification,
    promotionsText,
    setPromotionsText,
    catalogUrl,
    setCatalogUrl,
    productCategories: rawProductCategories,
    setProductCategories,
    addProduct,
    updateProduct,
    deleteProduct
  } = useAdminStore();

  // Unified product categories: base catalog + admin modifications from store
  const productCategories = useMemo(() => {
    return mergeProductCatalogs(cbdGuideData, rawProductCategories);
  }, [rawProductCategories]);

  const { 
    queue, 
    subscribeToQueue, 
    allAppointments, 
    subscribeToAppointments, 
    confirmAppointment, 
    cancelAppointment, 
    rescheduleAppointment, 
    exchangeRate, 
    updateExchangeRate,
    subscribeToExchangeRate
  } = useStore();

  const [supportRequests, setSupportRequests] = useState<any[]>([]);
  const passwordRequests = supportRequests.filter(req => req.userId === 'recovery');
  const generalNotifications = supportRequests.filter(req => req.userId !== 'recovery');

  const [patients, setPatients] = useState<any[]>([]);
  const [queueCount, setQueueCount] = useState(0);
  const [payments, setPayments] = useState<any[]>([]);
  const [isRefreshingCoupons, setIsRefreshingCoupons] = useState(false);

  // Robust, debounced Toast Helper
  const [showSupportToast, setShowSupportToast] = useState(false);
  const [supportToastMessage, setSupportToastMessage] = useState("");
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const showToast = useCallback((message: string) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setSupportToastMessage(message);
    setShowSupportToast(true);
    toastTimeoutRef.current = setTimeout(() => {
      setShowSupportToast(false);
    }, 3500);
  }, []);

  const handleRefreshCoupons = async () => {
    setIsRefreshingCoupons(true);
    try {
      const snap = await getDocs(query(collection(db, 'coupons'), limit(150)));
      const list: any[] = [];
      snap.forEach(docSnap => {
        const d = docSnap.data();
        list.push({
          id: docSnap.id,
          code: d.code || docSnap.id,
          discount: Number(d.discount) || 0,
          discountType: d.discountType || 'percentage',
          active: d.active !== undefined ? d.active : true,
          quantity: d.quantity !== undefined ? Number(d.quantity) : 0,
          usedCount: Number(d.usedCount) || 0,
          usedBy: Array.isArray(d.usedBy) ? d.usedBy : [],
          usageLogs: Array.isArray(d.usageLogs) ? d.usageLogs : [],
          lastUsedAt: d.lastUsedAt || undefined,
          ownerId: d.ownerId || undefined,
          affiliateName: d.affiliateName || undefined,
          affiliatePixOrPhone: d.affiliatePixOrPhone || undefined,
          commissionPercentage: d.commissionPercentage !== undefined ? Number(d.commissionPercentage) : undefined,
          linkClicks: d.linkClicks !== undefined ? Number(d.linkClicks) : 0,
          targetPlan: d.targetPlan || 'all',
          portalUsername: d.portalUsername || undefined,
          portalPassword: d.portalPassword || undefined,
        });
      });
      useAdminStore.setState({ coupons: list });
      showToast(`${list.length} cupom(ns) sincronizados com sucesso.`);
    } catch (e: any) {
      console.error("Erro ao atualizar cupons:", e);
      showToast("Erro ao sincronizar cupons: " + (e?.message || 'Tente novamente'));
    } finally {
      setIsRefreshingCoupons(false);
    }
  };

  const [expandedCoupons, setExpandedCoupons] = useState<Record<string, boolean>>({});
  const [copiedCouponKey, setCopiedCouponKey] = useState<string | null>(null);
  const [couponLinkDestMap, setCouponLinkDestMap] = useState<Record<string, string>>({});
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  const [confirmDeleteCouponId, setConfirmDeleteCouponId] = useState<string | null>(null);

  const [shareDomain, setShareDomain] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('mecura_official_share_domain');
      if (saved && saved.trim() && !saved.includes('instmecura.sementesagrada.com')) {
        return saved.trim().replace(/\/+$/, '');
      }
      const currentOrigin = window.location.origin;
      if (
        currentOrigin.includes('ais-dev-') ||
        currentOrigin.includes('ais-pre-') ||
        currentOrigin.includes('localhost') ||
        currentOrigin.includes('.run.app')
      ) {
        return 'https://mecura.sementesagrada.com';
      }
      return currentOrigin;
    }
    return 'https://mecura.sementesagrada.com';
  });

  const [sharePathPrefix, setSharePathPrefix] = useState<'convite' | 'c' | 'cupom'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('mecura_share_path_prefix');
      if (saved === 'convite' || saved === 'c' || saved === 'cupom') return saved;
    }
    return 'convite';
  });

  const [siteQrDataUrl, setSiteQrDataUrl] = useState<string>('/qrcode-mecura.png');

  useEffect(() => {
    const targetSiteUrl = `${(shareDomain || 'https://mecura.sementesagrada.com').replace(/\/+$/, '')}/`;
    QRCode.toDataURL(targetSiteUrl, {
      width: 600,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: { dark: '#0A0A0F', light: '#FFFFFF' }
    })
      .then((dataUrl) => setSiteQrDataUrl(dataUrl))
      .catch(() => setSiteQrDataUrl('/qrcode-mecura.png'));
  }, [shareDomain]);

  const handleDownloadQrCodePng = async (targetUrl: string, fileName = 'QRCode_Mecura_Site.png') => {
    try {
      const dataUrl = await QRCode.toDataURL(targetUrl, {
        width: 1024,
        margin: 2,
        errorCorrectionLevel: 'H',
        color: { dark: '#0A0A0F', light: '#FFFFFF' }
      });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('QR Code em alta resolução (1024px) baixado com sucesso!');
    } catch (err) {
      console.error('Erro ao baixar QR Code:', err);
      showToast('Erro ao gerar QR Code.');
    }
  };

  const handleDownloadQrCodeBrandedCard = async (
    targetUrl: string,
    subtitleLabel = 'Acesse o App Oficial • Consulta Médica Online',
    fileName = 'Card_QRCode_Mecura.png'
  ) => {
    try {
      const qrDataUrl = await QRCode.toDataURL(targetUrl, {
        width: 720,
        margin: 2,
        errorCorrectionLevel: 'H',
        color: { dark: '#0A0A0F', light: '#FFFFFF' }
      });

      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1350;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Background
      const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
      grad.addColorStop(0, '#0A0A0F');
      grad.addColorStop(0.5, '#121814');
      grad.addColorStop(1, '#0A0A0F');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1350);

      // Neon border frame
      ctx.strokeStyle = 'rgba(166, 255, 0, 0.45)';
      ctx.lineWidth = 4;
      ctx.strokeRect(48, 48, 984, 1254);

      // Header Brand
      ctx.fillStyle = '#A6FF00';
      ctx.font = '900 68px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MECURA', 540, 165);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 28px sans-serif';
      ctx.fillText('TELEMEDICINA & SAÚDE INTEGRATIVA CANABINOIDE', 540, 215);

      ctx.fillStyle = '#A0A0B8';
      ctx.font = '600 24px sans-serif';
      ctx.fillText(subtitleLabel, 540, 265);

      // White rounded box for QR Code
      const boxX = 180;
      const boxY = 320;
      const boxSize = 720;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxSize, boxSize, 36);
      ctx.fill();

      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = (e) => reject(e);
        img.src = qrDataUrl;
      });
      ctx.drawImage(img, boxX + 30, boxY + 30, boxSize - 60, boxSize - 60);

      // Footer instruction & URL
      ctx.fillStyle = '#A6FF00';
      ctx.font = '800 32px sans-serif';
      ctx.fillText('APONTE A CÂMERA DO CELULAR PARA ACESSAR', 540, 1125);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 30px monospace';
      ctx.fillText(targetUrl.replace(/^https?:\/\//, ''), 540, 1185);

      ctx.fillStyle = '#8A8A9E';
      ctx.font = '500 22px sans-serif';
      ctx.fillText('Consulta Médica • Receita Digital • Acompanhamento e Salvo-Conduto', 540, 1245);

      const finalUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = finalUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('Arte oficial com QR Code baixada com sucesso!');
    } catch (err) {
      console.error('Erro ao gerar card QR Code:', err);
      showToast('Erro ao gerar card do QR Code.');
    }
  };

  useEffect(() => {
    try {
      const unsub = onSnapshot(doc(db, 'settings', 'adminSettings'), (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          if (d.officialShareDomain && typeof d.officialShareDomain === 'string' && !d.officialShareDomain.includes('instmecura.sementesagrada.com')) {
            const clean = d.officialShareDomain.trim().replace(/\/+$/, '');
            setShareDomain(clean);
            if (typeof window !== 'undefined') localStorage.setItem('mecura_official_share_domain', clean);
          }
          if (d.sharePathPrefix && (d.sharePathPrefix === 'convite' || d.sharePathPrefix === 'c' || d.sharePathPrefix === 'cupom')) {
            setSharePathPrefix(d.sharePathPrefix);
            if (typeof window !== 'undefined') localStorage.setItem('mecura_share_path_prefix', d.sharePathPrefix);
          }
        }
      });
      return () => unsub();
    } catch {
      // ignore
    }
  }, []);

  const handleSaveShareDomain = async (newDomain: string, newPrefix: 'convite' | 'c' | 'cupom' = sharePathPrefix) => {
    let clean = (newDomain || '').trim().replace(/\/+$/, '');
    if (!clean) {
      clean = 'https://mecura.sementesagrada.com';
    }
    if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
      clean = 'https://' + clean;
    }
    setShareDomain(clean);
    setSharePathPrefix(newPrefix);
    if (typeof window !== 'undefined') {
      localStorage.setItem('mecura_official_share_domain', clean);
      localStorage.setItem('mecura_share_path_prefix', newPrefix);
    }
    try {
      await setDoc(doc(db, 'settings', 'adminSettings'), {
        officialShareDomain: clean,
        sharePathPrefix: newPrefix,
        updatedAt: new Date().toISOString()
      }, { merge: true });
      showToast('Domínio oficial e formato dos links atualizados!');
    } catch {
      showToast('Domínio salvo localmente!');
    }
  };

  const buildShareableCouponUrl = useCallback((coupon: any, destOverride?: string) => {
    const base = (shareDomain || 'https://mecura.sementesagrada.com').replace(/\/+$/, '');
    const code = encodeURIComponent((coupon.code || '').trim().toUpperCase());
    const dest = destOverride || couponLinkDestMap[coupon.id] || coupon.targetPlan || 'all';
    const prefix = sharePathPrefix || 'convite';

    if (dest === 'checkout') {
      return `${base}/${prefix}/${code}/planos`;
    }
    if (dest === 'basic') {
      return `${base}/${prefix}/${code}/essencial`;
    }
    if (dest === 'premium') {
      return `${base}/${prefix}/${code}/vip`;
    }
    if (dest === 'complete') {
      return `${base}/${prefix}/${code}/completo`;
    }
    if (dest === 'psychologist') {
      return `${base}/${prefix}/${code}/psicologo`;
    }
    return `${base}/${prefix}/${code}`;
  }, [couponLinkDestMap, shareDomain, sharePathPrefix]);

  const resolveCouponUsers = useCallback((coupon: any) => {
    const map = new Map<string, {
      patientId: string;
      name: string;
      email: string;
      phone: string;
      planName: string;
      planKey?: string;
      selectedServiceIds?: string[];
      price: number;
      originalPrice?: number;
      usedAt: string;
      viaLink: boolean;
      commissionPercentage: number;
      commissionValue: number;
      commissionBaseAmount?: number;
      isCappedToVipBase?: boolean;
      hasExcludedServices?: boolean;
      exclusionNote?: string;
      commissionPaid: boolean;
      logIndex?: number;
    }>();

    const defaultCommPct = Number(coupon.commissionPercentage || 0);
    const couponCodeUpper = (coupon.code || '').trim().toUpperCase();

    // 1. Process usageLogs if available
    if (Array.isArray(coupon.usageLogs) && coupon.usageLogs.length > 0) {
      coupon.usageLogs.forEach((log: any, idx: number) => {
        if (!log) return;
        const cleanEmail = (log.userEmail || '').trim().toLowerCase();

        const matchedPatient = patients.find(p => 
          (log.userId && p.id === log.userId) ||
          (cleanEmail && p.email && p.email.trim().toLowerCase() === cleanEmail)
        );

        const matchedPayment = payments.find(pay =>
          (log.paymentId && String(pay.mpId || pay.id) === String(log.paymentId)) ||
          (log.userId && pay.patientId === log.userId) ||
          (cleanEmail && pay.payerEmail && pay.payerEmail.trim().toLowerCase() === cleanEmail)
        );

        const isPrem = !!(
          log.planName?.toLowerCase().includes('premium') ||
          log.planName?.toLowerCase().includes('vip') ||
          log.planName?.toLowerCase().includes('completo') ||
          (log.price && log.price >= 150) ||
          matchedPatient?.isPremium ||
          matchedPatient?.tier === 'Premium' ||
          matchedPatient?.plan === 'premium' ||
          matchedPatient?.pagamento_premium ||
          matchedPayment?.isPremium ||
          (matchedPayment?.value && Number(matchedPayment.value) >= 150)
        );

        const pName = log.userName || matchedPatient?.name || matchedPayment?.patientName || matchedPayment?.payerName || 'Paciente';
        const pEmail = log.userEmail || matchedPatient?.email || matchedPayment?.patientEmail || matchedPayment?.payerEmail || 'Sem e-mail';
        const pPhone = log.userPhone || matchedPatient?.phone || matchedPayment?.patientPhone || 'N/A';
        const couponDiscPct = coupon.discountType === 'fixed' ? 0 : Number(coupon.discount || 0);
        const fallbackGross = isPrem ? 249.90 : 49.90;
        const fallbackNet = coupon.discountType === 'fixed'
          ? Math.max(0, fallbackGross - Number(coupon.discount || 0))
          : Number((fallbackGross * (1 - couponDiscPct / 100)).toFixed(2));
        const price = log.price !== undefined
          ? Number(log.price)
          : (matchedPayment?.grossValue !== undefined
              ? Number(matchedPayment.grossValue)
              : (matchedPayment?.value !== undefined ? Number(matchedPayment.value) : fallbackNet));
        const originalPrice = log.originalPrice !== undefined
          ? Number(log.originalPrice)
          : (matchedPayment?.originalValue !== undefined ? Number(matchedPayment.originalValue) : undefined);
        const selectedServiceIds: string[] | undefined =
          (Array.isArray(log.selectedServiceIds) && log.selectedServiceIds.length > 0 ? log.selectedServiceIds : undefined) ||
          (Array.isArray(matchedPayment?.selectedServiceIds) && matchedPayment.selectedServiceIds.length > 0 ? matchedPayment.selectedServiceIds : undefined) ||
          (Array.isArray(matchedPatient?.selectedServiceIds) && matchedPatient.selectedServiceIds.length > 0 ? matchedPatient.selectedServiceIds : undefined);
        const planName = log.planName || matchedPayment?.type || (isPrem ? 'Premium (VIP)' : 'Essencial');
        const planKey = log.planKey || matchedPayment?.plan || matchedPatient?.plan || '';
        const usedAt = log.usedAt || matchedPayment?.date || matchedPatient?.createdAt || coupon.lastUsedAt || '';
        const viaLink = Boolean(log.viaLink ?? matchedPayment?.viaReferralLink ?? matchedPatient?.viaReferralLink);
        const commPct = Number(log.commissionPercentage ?? defaultCommPct);
        const effectiveCommPct = defaultCommPct || commPct;
        const calc = calculateAffiliateCommission({
          paidPrice: price,
          commissionPercentage: effectiveCommPct,
          selectedServiceIds,
          planKey,
          planName,
          originalPrice,
          discountApplied: log.discountApplied !== undefined ? Number(log.discountApplied) : undefined,
          discountPercent: couponDiscPct
        });
        const commVal = calc.commissionValue;
        const commissionPaid = Boolean(log.commissionPaid);

        const key = (log.paymentId ? `pay_${log.paymentId}` : null) || matchedPatient?.id || (pEmail !== 'Sem e-mail' ? pEmail : (log.userId || `log_${idx}`));
        map.set(key, {
          patientId: key,
          name: pName,
          email: pEmail,
          phone: pPhone,
          planName,
          planKey,
          selectedServiceIds,
          price,
          originalPrice,
          usedAt,
          viaLink,
          commissionPercentage: effectiveCommPct,
          commissionValue: commVal,
          commissionBaseAmount: calc.baseAmount,
          isCappedToVipBase: calc.isCappedToVipBase,
          hasExcludedServices: calc.hasExcludedServices,
          exclusionNote: calc.exclusionNote,
          commissionPaid,
          logIndex: idx
        });
      });
    }

    // 2. Process usedBy identifiers (backward compatibility)
    if (Array.isArray(coupon.usedBy) && coupon.usedBy.length > 0) {
      coupon.usedBy.forEach((ident: string) => {
        if (!ident) return;
        const cleanIdent = ident.trim().toLowerCase();

        const matchedPatient = patients.find(p => 
          p.id === ident || 
          (p.email && p.email.trim().toLowerCase() === cleanIdent)
        );

        const matchedPayment = payments.find(pay => 
          (pay.patientId && pay.patientId === ident) ||
          (cleanIdent && (pay.payerEmail || pay.patientEmail) && (pay.payerEmail || pay.patientEmail).trim().toLowerCase() === cleanIdent)
        );

        const alreadyInMap = Array.from(map.values()).some(existing =>
          (matchedPatient && existing.patientId === matchedPatient.id) ||
          (cleanIdent.includes('@') && existing.email.toLowerCase() === cleanIdent) ||
          existing.patientId === ident
        );

        if (!alreadyInMap) {
          const isPrem = !!(
            matchedPatient?.isPremium || 
            matchedPatient?.tier === 'Premium' || 
            matchedPatient?.plan === 'premium' || 
            matchedPatient?.answers?.isPremium ||
            matchedPatient?.pagamento_premium ||
            matchedPayment?.isPremium ||
            (matchedPayment?.value && Number(matchedPayment.value) >= 150)
          );

          const pName = matchedPatient?.name || matchedPayment?.patientName || matchedPayment?.payerName || (cleanIdent.includes('@') ? cleanIdent.split('@')[0] : 'Paciente');
          const pEmail = matchedPatient?.email || matchedPayment?.patientEmail || matchedPayment?.payerEmail || (cleanIdent.includes('@') ? ident : 'Sem e-mail');
          const pPhone = matchedPatient?.phone || matchedPayment?.patientPhone || 'N/A';
          const couponDiscPct = coupon.discountType === 'fixed' ? 0 : Number(coupon.discount || 0);
          const fallbackGross = isPrem ? 249.90 : 49.90;
          const fallbackNet = coupon.discountType === 'fixed'
            ? Math.max(0, fallbackGross - Number(coupon.discount || 0))
            : Number((fallbackGross * (1 - couponDiscPct / 100)).toFixed(2));
          const price = matchedPayment?.grossValue !== undefined
            ? Number(matchedPayment.grossValue)
            : (matchedPayment?.value !== undefined ? Number(matchedPayment.value) : fallbackNet);
          const originalPrice = matchedPayment?.originalValue !== undefined ? Number(matchedPayment.originalValue) : undefined;
          const selectedServiceIds: string[] | undefined =
            (Array.isArray(matchedPayment?.selectedServiceIds) && matchedPayment.selectedServiceIds.length > 0 ? matchedPayment.selectedServiceIds : undefined) ||
            (Array.isArray(matchedPatient?.selectedServiceIds) && matchedPatient.selectedServiceIds.length > 0 ? matchedPatient.selectedServiceIds : undefined);
          const planName = matchedPayment?.type || (isPrem ? 'Premium (VIP)' : 'Essencial');
          const planKey = matchedPayment?.plan || matchedPatient?.plan || '';
          const usedAt = matchedPayment?.date || matchedPatient?.createdAt || coupon.lastUsedAt || '';
          const viaLink = Boolean(matchedPayment?.viaReferralLink ?? matchedPatient?.viaReferralLink);
          const calc = calculateAffiliateCommission({
            paidPrice: price,
            commissionPercentage: defaultCommPct,
            selectedServiceIds,
            planKey,
            planName,
            originalPrice,
            discountPercent: couponDiscPct
          });

          const key = matchedPatient ? matchedPatient.id : (cleanIdent.includes('@') ? cleanIdent : ident);
          map.set(key, {
            patientId: key,
            name: pName,
            email: pEmail,
            phone: pPhone,
            planName,
            planKey,
            selectedServiceIds,
            price,
            originalPrice,
            usedAt,
            viaLink,
            commissionPercentage: defaultCommPct,
            commissionValue: calc.commissionValue,
            commissionBaseAmount: calc.baseAmount,
            isCappedToVipBase: calc.isCappedToVipBase,
            hasExcludedServices: calc.hasExcludedServices,
            exclusionNote: calc.exclusionNote,
            commissionPaid: false
          });
        }
      });
    }

    // 3. Also check payments collection for any payment explicitly tagged with this couponCode
    if (couponCodeUpper) {
      payments.forEach((pay) => {
        if (!pay.couponCode || String(pay.couponCode).trim().toUpperCase() !== couponCodeUpper) return;
        const payKey = `pay_${pay.mpId || pay.id}`;
        const payEmail = (pay.patientEmail || pay.payerEmail || '').trim().toLowerCase();
        const alreadyExists = map.has(payKey) || Array.from(map.values()).some(u =>
          (payEmail && u.email.toLowerCase() === payEmail) ||
          (pay.patientId && u.patientId === pay.patientId)
        );
        if (!alreadyExists) {
          const couponDiscPct = coupon.discountType === 'fixed' ? 0 : Number(coupon.discount || 0);
          const price = Number(pay.grossValue ?? pay.value ?? 49.90);
          const originalPrice = pay.originalValue !== undefined ? Number(pay.originalValue) : undefined;
          const selectedServiceIds: string[] | undefined =
            Array.isArray(pay.selectedServiceIds) && pay.selectedServiceIds.length > 0 ? pay.selectedServiceIds : undefined;
          const planName = pay.type || (pay.isPremium ? 'Premium (VIP)' : 'Essencial');
          const calc = calculateAffiliateCommission({
            paidPrice: price,
            commissionPercentage: defaultCommPct,
            selectedServiceIds,
            planKey: pay.plan || '',
            planName,
            originalPrice,
            discountPercent: couponDiscPct
          });
          map.set(payKey, {
            patientId: pay.patientId || payKey,
            name: pay.patientName || pay.payerName || 'Paciente',
            email: pay.patientEmail || pay.payerEmail || 'Sem e-mail',
            phone: pay.patientPhone || 'N/A',
            planName,
            planKey: pay.plan || '',
            selectedServiceIds,
            price,
            originalPrice,
            usedAt: pay.date || '',
            viaLink: Boolean(pay.viaReferralLink),
            commissionPercentage: defaultCommPct,
            commissionValue: calc.commissionValue,
            commissionBaseAmount: calc.baseAmount,
            isCappedToVipBase: calc.isCappedToVipBase,
            hasExcludedServices: calc.hasExcludedServices,
            exclusionNote: calc.exclusionNote,
            commissionPaid: false
          });
        }
      });
    }

    return Array.from(map.values());
  }, [patients, payments]);

  const handleManualSyncCatalog = async () => {
    try {
      await syncCatalogToFirestore(productCategories);
      showToast("Catálogo oficial sincronizado com a nuvem com sucesso!");
    } catch (e: any) {
      showToast("Erro ao sincronizar catálogo: " + (e?.message || 'Tente novamente'));
    }
  };

  useEffect(() => {
    // Fetch newest users (patients) first — ordered by createdAt desc so recent signups are never cut off by alphabetical UID limits
    const qUsers = query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(400));
    const unsubscribeUsers = onSnapshot(qUsers, (snapshot) => {
      const usersData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      usersData.sort((a: any, b: any) => {
        const dateA = new Date(a.createdAt || a.lastTriageAt || a.lastUpdated || 0).getTime();
        const dateB = new Date(b.createdAt || b.lastTriageAt || b.lastUpdated || 0).getTime();
        return dateB - dateA;
      });
      setPatients(usersData);
    }, (err) => {
      console.error('[ADMIN] Erro ao escutar pacientes:', err);
    });

    // Subscribe to global queue store (singleton bounded listener), appointments and exchange rate
    const unsubscribeQueueStore = subscribeToQueue();
    const unsubscribeAppointmentsStore = subscribeToAppointments();
    const unsubscribeExchangeRateStore = subscribeToExchangeRate();

    const qPayments = query(collection(db, 'payments'), orderBy('date', 'desc'), limit(300));
    const unsubscribePayments = onSnapshot(qPayments, (snapshot) => {
      setPayments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (err) => {
      console.error('[ADMIN] Erro ao escutar pagamentos:', err);
    });

    return () => {
      unsubscribeUsers();
      if (unsubscribeQueueStore) unsubscribeQueueStore();
      if (unsubscribeAppointmentsStore) unsubscribeAppointmentsStore();
      if (unsubscribeExchangeRateStore) unsubscribeExchangeRateStore();
      unsubscribePayments();
    };
  }, [subscribeToQueue, subscribeToAppointments, subscribeToExchangeRate]);

  // Keep queueCount in sync with the already-subscribed singleton queue store (zero extra Firestore reads)
  useEffect(() => {
    setQueueCount(queue.length);
  }, [queue.length]);

  const prevSupportRequestsCountRef = useRef(0);
  useEffect(() => {
    const q = query(collection(db, 'support_requests'), orderBy('createdAt', 'desc'), limit(100));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const requests = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const activeRequests = requests.filter((r: any) => r.status === 'pending');
      
      if (activeRequests.length > prevSupportRequestsCountRef.current && prevSupportRequestsCountRef.current > 0) {
        showToast("Nova solicitação de suporte recebida!");
      }
      prevSupportRequestsCountRef.current = activeRequests.length;
      setSupportRequests(activeRequests);
    });

    return () => unsubscribe();
  }, [showToast]);

  // Modals state
  const [showAddDoctor, setShowAddDoctor] = useState(false);
  const [doctorForm, setDoctorForm] = useState({ name: '', crm: '', email: '', password: '' });
  const [showEditPassword, setShowEditPassword] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [showAgenda, setShowAgenda] = useState<string | null>(null);
  const [showAddCoupon, setShowAddCoupon] = useState(false);
  const [couponForm, setCouponForm] = useState({
    code: '',
    discount: 10,
    quantity: 0,
    affiliateName: '',
    affiliatePixOrPhone: '',
    commissionPercentage: 10,
    targetPlan: 'all' as 'all' | 'basic' | 'premium' | 'complete' | 'psychologist',
    portalUsername: '',
    portalPassword: ''
  });
  const [showSendNotification, setShowSendNotification] = useState(false);
  const [notificationForm, setNotificationForm] = useState({ title: '', message: '' });

  // Catalog State
  const [showAddMedicineModal, setShowAddMedicineModal] = useState(false);
  const [showEditMedicineModal, setShowEditMedicineModal] = useState(false);
  const [medicineToEdit, setMedicineToEdit] = useState<{ catId: string; originalName: string } | null>(null);
  const [showImportMedicineModal, setShowImportMedicineModal] = useState(false);
  const [medicineSearchTerm, setMedicineSearchTerm] = useState('');
  const [newMedicine, setNewMedicine] = useState({
    name: 'Broad SPECTRUM CBD, CBN 1065mg —————- 15ml',
    manufacturer: 'Associação Nacional',
    origin: 'Nacional',
    type: 'Óleo Broad Spectrum CBD + CBN (0% THC)',
    concentration: 'CBD + CBN 1065mg (71 mg/mL) • Frasco de 15 mL',
    pharmaceuticalForm: 'Solução Oleosa Sublingual (Gotas)',
    quantity: '01 Frasco de 15 mL',
    administrationRoute: 'Via Sublingual / Oral',
    priceBRL: '210',
    usageInstructions: 'Pingar 2 gotas pela manhã e 4 a noite.\n- Aumentar 1 gota a cada 7 dias, sendo máximo de 10 gotas por dose.\n- Se obtiver melhora dos sintomas em doses mínimas não a necessidade de chegar em dose máxima.',
    indications: 'Insônia, Distúrbios do Sono, Ansiedade, Estresse Crônico, Agitação Noturna, Síndrome das Pernas Inquietas',
    description: 'Extrato Broad Spectrum combinando Canabidiol (CBD) e Canabinol (CBN) totalizando 1065mg em frasco de 15ml, com zero THC (0,0%). O Canabinol (CBN) atua sinergicamente com o CBD na indução do sono, relaxamento profundo e desaceleração mental sem efeitos psicoativos.',
    categoryId: 'associacoes_nacionais'
  });
  const [diseaseFilter, setDiseaseFilter] = useState('');

  const handleOpenAddMedicine = (defaultCatId: string = 'associacoes_nacionais') => {
    setNewMedicine({
      name: '',
      manufacturer: defaultCatId === 'associacoes_nacionais' ? 'Associação Nacional' : 'Flowermed (EUA)',
      origin: defaultCatId === 'associacoes_nacionais' ? 'Nacional' : 'Importado',
      type: 'Óleo Broad Spectrum CBD + CBN (0% THC)',
      concentration: 'CBD + CBN 1065mg (71 mg/mL) • Frasco de 15 mL',
      pharmaceuticalForm: 'Solução Oleosa Sublingual (Gotas)',
      quantity: '01 Frasco de 15 mL',
      administrationRoute: 'Via Sublingual / Oral',
      priceBRL: '210',
      usageInstructions: 'Pingar 2 gotas pela manhã e 4 a noite.\n- Aumentar 1 gota a cada 7 dias, sendo máximo de 10 gotas por dose.\n- Se obtiver melhora dos sintomas em doses mínimas não a necessidade de chegar em dose máxima.',
      indications: 'Insônia, Distúrbios do Sono, Ansiedade, Estresse Crônico, Agitação Noturna, Síndrome das Pernas Inquietas',
      description: '',
      categoryId: defaultCatId
    });
    setMedicineToEdit(null);
    setShowAddMedicineModal(true);
  };

  const handleOpenEditMedicine = (catId: string, prod: CBDProduct) => {
    setMedicineToEdit({ catId, originalName: prod.name });
    setNewMedicine({
      name: prod.name,
      manufacturer: prod.manufacturer || 'Associação Nacional',
      origin: prod.origin || 'Nacional',
      type: prod.type || 'Óleo Medicinal',
      concentration: prod.concentration || '',
      pharmaceuticalForm: prod.pharmaceuticalForm || 'Solução Oleosa Sublingual (Gotas)',
      quantity: prod.quantity || (prod.details?.find(d => d.includes('Frasco') || d.includes('mL') || d.includes('ml')) || '01 Frasco'),
      administrationRoute: prod.administrationRoute || 'Via Sublingual / Oral',
      priceBRL: String(prod.priceBRL || (prod.priceUSD ? (prod.priceUSD * exchangeRate).toFixed(0) : '')),
      usageInstructions: prod.usageInstructions || '',
      indications: prod.indications || '',
      description: prod.description || '',
      categoryId: catId
    });
    setShowEditMedicineModal(true);
  };

  const handleSaveMedicine = () => {
    if (!newMedicine.name.trim()) return;
    const prodObj: CBDProduct = {
      name: newMedicine.name.trim(),
      manufacturer: newMedicine.manufacturer.trim() || 'Associação Nacional',
      origin: newMedicine.origin || 'Nacional',
      type: newMedicine.type.trim() || 'Óleo Medicinal',
      concentration: newMedicine.concentration.trim() || 'CBD + CBN 1065mg (71 mg/mL) • Frasco de 15 mL',
      pharmaceuticalForm: newMedicine.pharmaceuticalForm.trim() || 'Solução Oleosa Sublingual (Gotas)',
      quantity: newMedicine.quantity.trim() || '01 Frasco de 15 mL',
      administrationRoute: newMedicine.administrationRoute.trim() || 'Via Sublingual / Oral',
      priceBRL: Number(newMedicine.priceBRL) || 0,
      usageInstructions: newMedicine.usageInstructions.trim(),
      indications: newMedicine.indications.trim(),
      description: newMedicine.description.trim() || newMedicine.usageInstructions.trim(),
      details: [newMedicine.quantity, newMedicine.type, newMedicine.origin].filter(Boolean),
      activeIngredients: newMedicine.name.includes('CBN') ? 'Canabidiol (CBD) Broad Spectrum + Canabinol (CBN) - Total 1065mg' : 'Canabidiol (CBD)'
    };

    if (showEditMedicineModal && medicineToEdit) {
      updateProduct(medicineToEdit.catId, medicineToEdit.originalName, prodObj);
      setShowEditMedicineModal(false);
      setMedicineToEdit(null);
    } else {
      addProduct(newMedicine.categoryId || 'associacoes_nacionais', prodObj);
      setShowAddMedicineModal(false);
    }

    try {
      const key = `mecura_bula_custom_${prodObj.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
      localStorage.setItem(key, JSON.stringify({
        name: prodObj.name,
        manufacturer: prodObj.manufacturer,
        origin: prodObj.origin,
        type: prodObj.type,
        concentration: prodObj.concentration,
        pharmaceuticalForm: prodObj.pharmaceuticalForm,
        quantity: prodObj.quantity,
        administrationRoute: prodObj.administrationRoute,
        posologyDetails: prodObj.usageInstructions,
        usageInstructions: prodObj.usageInstructions,
        indications: prodObj.indications,
        description: prodObj.description
      }));
    } catch {
      // ignore
    }

    setMedicineSearchTerm(prodObj.name);
  };
  
  // AI Chat States
  const [aiChatHistory, setAiChatHistory] = useState<Array<{role: 'user'|'ai', text: string, file?: any}>>([
      { role: 'ai', text: 'Olá! Sou o assistente de IA da Mecura. Envie um arquivo (PDF, Tabela) e me diga o que deseja atualizar ou adicionar no catálogo!' }
  ]);
  const [aiInputText, setAiInputText] = useState('');

  // Agronomic Report States
  const [agronomicMedicalReport, setAgronomicMedicalReport] = useState('');
  const [agronomicPrescription, setAgronomicPrescription] = useState('');
  const [agronomicTargetPlants, setAgronomicTargetPlants] = useState('');
  const [agronomicMedicalFile, setAgronomicMedicalFile] = useState<any>(null);
  const [agronomicPrescriptionFile, setAgronomicPrescriptionFile] = useState<any>(null);
  const medFileRef = useRef<HTMLInputElement>(null);
  const prescFileRef = useRef<HTMLInputElement>(null);
  
  const handleMedFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
        setAgronomicMedicalFile({ name: file.name, data: event.target?.result as string, mimeType: file.type });
    };
    reader.readAsDataURL(file);
  };
  
  const handlePrescFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
        setAgronomicPrescriptionFile({ name: file.name, data: event.target?.result as string, mimeType: file.type });
    };
    reader.readAsDataURL(file);
  };
  const [agronomicResult, setAgronomicResult] = useState('');
  const [isEditingAgronomic, setIsEditingAgronomic] = useState(false);
  const [isAgronomicLoading, setIsAgronomicLoading] = useState(false);

  const handleGenerateAgronomic = async () => {
    if ((!agronomicMedicalReport && !agronomicMedicalFile) || (!agronomicPrescription && !agronomicPrescriptionFile)) {
       alert("Forneça o laudo médico e a receita (em texto ou arquivo).");
       return;
    }
    setIsAgronomicLoading(true);
    setAgronomicResult('');
    try {
      const response = await fetch('/api/admin-agronomic-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
           medicalReportText: agronomicMedicalReport,
           prescriptionText: agronomicPrescription,
           medicalReportFile: agronomicMedicalFile,
           prescriptionFile: agronomicPrescriptionFile,
           targetPlants: agronomicTargetPlants
        })
      });
      
      const responseText = await response.text();
      let data;
      try {
        data = JSON.parse(responseText);
      } catch (parseError) {
        console.error("Servidor retornou HTML ou erro não-JSON:", responseText);
        if (response.status === 413) {
           throw new Error("Os arquivos anexados são muito grandes. Tente enviar PDFs menores ou apenas colar o texto.");
        } else {
           throw new Error(`Erro no servidor da hospedagem (Status ${response.status}). Verifique o console do navegador para mais detalhes.`);
        }
      }
      
      if (!response.ok) throw new Error(data.error || 'Erro desconhecido');
      setAgronomicResult(data.markdown);
    } catch (e: any) {
      alert("Erro ao gerar laudo: " + e.message);
    } finally {
      setIsAgronomicLoading(false);
    }
  };

  const handleCopyAgronomic = () => {
     if (agronomicResult) {
        navigator.clipboard.writeText(agronomicResult);
        alert("Laudo copiado para a área de transferência!");
     }
  };
  
  const handleDownloadPDF = async () => {
      if (!agronomicResult) return;
      try {
          const element = document.getElementById('agronomic-report-container');
          if (!element) {
              alert("Conteúdo do laudo não encontrado na tela.");
              return;
          }
          const { onclone, cleanup } = prepareSafeHtml2CanvasCapture(element);
          const opt = {
              margin: 15,
              filename: 'Parecer_Tecnico_Agronomico.pdf',
              image: { type: 'jpeg' as 'jpeg', quality: 0.95 },
              html2canvas: { scale: 2, useCORS: true, backgroundColor: '#FFFFFF', onclone },
              jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' as const },
              pagebreak: { mode: ['css', 'legacy'] }
          };
          try {
              await withSafeComputedStyle(async () => {
                  await html2pdf().set(opt).from(element).save();
              });
          } finally {
              cleanup();
          }
      } catch (e) {
          console.error("Erro ao gerar PDF:", e);
          alert("Erro ao gerar o arquivo PDF.");
      }
  };

  const [isAiLoading, setIsAiLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedAiFile, setSelectedAiFile] = useState<{name: string, data: string, mimeType: string} | null>(null);

    const handleDeletePatient = async () => {
    if (deletePatientConfirm) {
      try {
        await deleteDoc(doc(db, 'users', deletePatientConfirm));
        setSupportToastMessage('Paciente excluído com sucesso!');
        setShowSupportToast(true);
        setTimeout(() => setShowSupportToast(false), 3000);
      } catch (err) {
        console.error("Erro ao excluir", err);
      }
      setDeletePatientConfirm(null);
    }
  };

  const handleDirectUpdatePatientPassword = async () => {
    if (!showEditPatientPassword) return;
    if (!newPatientPassword || newPatientPassword.length < 6) {
      alert("A nova senha deve ter no mínimo 6 caracteres.");
      return;
    }
    try {
      await updateDoc(doc(db, 'users', showEditPatientPassword), {
        password: newPatientPassword,
        lastPasswordReset: new Date().toISOString(),
        passwordResetBy: 'admin_dashboard',
        updatedAt: new Date().toISOString()
      });
      setSupportToastMessage('Senha do paciente alterada com sucesso!');
      setShowSupportToast(true);
      setTimeout(() => setShowSupportToast(false), 3000);
      setShowEditPatientPassword(null);
      setNewPatientPassword('');
    } catch (err: any) {
      console.error("Erro ao alterar senha do paciente", err);
      alert("Erro ao alterar senha: " + err.message);
    }
  };

  const handleUpdatePatientPassword = async () => {
    if (showEditPatientPassword) {
      const patient = patients.find(p => p.id === showEditPatientPassword);
      if (patient && patient.email) {
        try {
          await sendPasswordResetEmail(auth, patient.email);
          setSupportToastMessage('Link de redefinição enviado para o e-mail do paciente!');
          setShowSupportToast(true);
          setTimeout(() => setShowSupportToast(false), 3000);
        } catch (err) {
          console.error("Erro ao enviar link de redefinição", err);
          setSupportToastMessage('Erro ao enviar link. Verifique o console.');
          setShowSupportToast(true);
          setTimeout(() => setShowSupportToast(false), 3000);
        }
      }
      setShowEditPatientPassword(null);
    }
  };

  const handleAddDoctor = () => {
    addDoctor({ id: Date.now().toString(), ...doctorForm });
    setShowAddDoctor(false);
    setDoctorForm({ name: '', crm: '', email: '', password: '' });
  };

  const handleUpdatePassword = () => {
    if (showEditPassword) {
      updateDoctor(showEditPassword, { password: newPassword });
      setShowEditPassword(null);
      setNewPassword('');
    }
  };

  const handleGeneratePortalCredentials = () => {
    const baseSource = (couponForm.code || couponForm.affiliateName || 'parceiro')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 14) || 'parceiro';
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let suffix = '';
    for (let i = 0; i < 6; i++) {
      suffix += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const generatedPassword = `MC-${suffix}`;
    setCouponForm((prev) => ({
      ...prev,
      portalUsername: prev.portalUsername.trim() ? prev.portalUsername.trim().toLowerCase() : baseSource,
      portalPassword: generatedPassword,
    }));
  };

  const handleOpenCreateCoupon = () => {
    setEditingCouponId(null);
    setCouponForm({
      code: '',
      discount: 10,
      quantity: 0,
      affiliateName: '',
      affiliatePixOrPhone: '',
      commissionPercentage: 10,
      targetPlan: 'all',
      portalUsername: '',
      portalPassword: ''
    });
    setShowAddCoupon(true);
  };

  const handleOpenEditCoupon = (coupon: any) => {
    setEditingCouponId(coupon.id);
    setCouponForm({
      code: coupon.code || '',
      discount: Number(coupon.discount) || 10,
      quantity: Number(coupon.quantity) || 0,
      affiliateName: coupon.affiliateName || '',
      affiliatePixOrPhone: coupon.affiliatePixOrPhone || '',
      commissionPercentage: coupon.commissionPercentage !== undefined ? Number(coupon.commissionPercentage) : 10,
      targetPlan: coupon.targetPlan || 'all',
      portalUsername: coupon.portalUsername || '',
      portalPassword: coupon.portalPassword || ''
    });
    setShowAddCoupon(true);
  };

  const handleAddCoupon = async () => {
    if (!couponForm.code.trim()) {
      showToast("Por favor, digite o código do cupom!");
      return;
    }
    const cleanCode = couponForm.code.trim().toUpperCase().replace(/\s+/g, '');
    const cleanPortalUsername = couponForm.portalUsername
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '');
    const cleanPortalPassword = couponForm.portalPassword.trim();

    if ((cleanPortalUsername && !cleanPortalPassword) || (!cleanPortalUsername && cleanPortalPassword)) {
      showToast("Preencha tanto o usuário quanto a senha do portal do parceiro (ou deixe ambos vazios).");
      return;
    }

    try {
      if (editingCouponId) {
        await updateCoupon(editingCouponId, {
          code: cleanCode,
          discount: Math.min(100, Math.max(1, Number(couponForm.discount) || 10)),
          quantity: Number(couponForm.quantity) || 0,
          affiliateName: couponForm.affiliateName.trim(),
          affiliatePixOrPhone: couponForm.affiliatePixOrPhone.trim(),
          commissionPercentage: Math.min(100, Math.max(0, Number(couponForm.commissionPercentage) || 0)),
          targetPlan: couponForm.targetPlan || 'all',
          portalUsername: cleanPortalUsername,
          portalPassword: cleanPortalPassword,
        });
        showToast(`Cupom ${cleanCode} e acesso do parceiro atualizados com sucesso!`);
      } else {
        await addCoupon({ 
          id: 'coupon_' + Date.now(), 
          code: cleanCode,
          active: true, 
          usedCount: 0, 
          usedBy: [], 
          usageLogs: [],
          linkClicks: 0,
          discount: Math.min(100, Math.max(1, Number(couponForm.discount) || 10)),
          discountType: 'percentage',
          quantity: Number(couponForm.quantity) || 0,
          affiliateName: couponForm.affiliateName.trim(),
          affiliatePixOrPhone: couponForm.affiliatePixOrPhone.trim(),
          commissionPercentage: Math.min(100, Math.max(0, Number(couponForm.commissionPercentage) || 0)),
          targetPlan: couponForm.targetPlan || 'all',
          ...(cleanPortalUsername ? { portalUsername: cleanPortalUsername, portalPassword: cleanPortalPassword } : {}),
        });
        showToast(`Cupom ${cleanCode} e link rastreável criados com sucesso!`);
      }
      setShowAddCoupon(false);
      setEditingCouponId(null);
      setCouponForm({
        code: '',
        discount: 10,
        quantity: 0,
        affiliateName: '',
        affiliatePixOrPhone: '',
        commissionPercentage: 10,
        targetPlan: 'all',
        portalUsername: '',
        portalPassword: ''
      });
    } catch (e: any) {
      console.error("Erro ao salvar cupom:", e);
      showToast("Erro ao salvar cupom: " + (e?.message || 'Tente novamente'));
    }
  };

  const handleSendNotification = async () => {
    try {
      const response = await fetch('/api/send-admin-push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: notificationForm.title,
          body: notificationForm.message,
          url: '/'
        })
      });
      if (response.ok) {
        addNotification({ id: Date.now().toString(), date: new Date().toISOString(), ...notificationForm });
        setShowSendNotification(false);
        setNotificationForm({ title: '', message: '' });
        alert("Notificação enviada com sucesso!");
      } else {
        alert("Erro ao enviar notificação push");
      }
    } catch (e) {
      console.error(e);
      alert("Erro ao enviar notificação");
    }
  };

  const handleAiFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
        if (event.target?.result) {
            setSelectedAiFile({
                name: file.name,
                data: event.target.result as string,
                mimeType: file.type
            });
        }
    };
    reader.readAsDataURL(file);
  };

  const handleSendAiMessage = async () => {
    if (!aiInputText.trim() && !selectedAiFile) return;
    const userMsg = { role: 'user' as const, text: aiInputText, file: selectedAiFile };
    setAiChatHistory(prev => [...prev, userMsg]);
    const currentPrompt = aiInputText;
    const currentFile = selectedAiFile;
    setAiInputText('');
    setSelectedAiFile(null);
    setIsAiLoading(true);

    try {
        const response = await fetch('/api/admin-catalog-ai', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                prompt: currentPrompt,
                currentCatalog: productCategories,
                file: currentFile
            })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Erro na API');
        if (data.actions && Array.isArray(data.actions)) {
            let addCount = 0; let updateCount = 0; let deleteCount = 0;
            data.actions.forEach((action: any) => {
                try {
                    if (action.type === 'add' && action.categoryId && action.product) {
                        addProduct(action.categoryId, action.product); addCount++;
                    } else if (action.type === 'update' && action.categoryId && action.originalName && action.updates) {
                        updateProduct(action.categoryId, action.originalName, action.updates); updateCount++;
                    } else if (action.type === 'delete' && action.categoryId && action.originalName) {
                        deleteProduct(action.categoryId, action.originalName); deleteCount++;
                    }
                } catch (e) { console.error("Action error", e); }
            });
            setAiChatHistory(prev => [...prev, { role: 'ai', text: data.message || `Ações: ${addCount} adicões, ${updateCount} atualizações, ${deleteCount} exclusões.` }]);
        } else {
            setAiChatHistory(prev => [...prev, { role: 'ai', text: data.message || "Não encontrei ações válidas para executar." }]);
        }
    } catch (error: any) {
        setAiChatHistory(prev => [...prev, { role: 'ai', text: `Erro: ${error.message}` }]);
    } finally {
        setIsAiLoading(false);
    }
  };

  // Comprehensive payment and revenue calculations strictly from real Mercado Pago Mecura purchases
  const isPremiumPayment = (p: any) => {
    const t = (p.type || '').toLowerCase();
    const pl = (p.plan || p.selectedOffer || '').toLowerCase();
    const desc = (p.description || '').toLowerCase();
    if (pl === 'basic' || pl === 'psychologist') return false;
    if (pl === 'premium' || pl === 'complete' || p.isPremium === true) return true;
    return (
      t.includes('premium') ||
      t.includes('vip') ||
      t.includes('acompanhamento') ||
      t.includes('completo') ||
      desc.includes('premium') ||
      desc.includes('vip') ||
      desc.includes('acompanhamento') ||
      desc.includes('completo')
    );
  };

  const isBasicPayment = (p: any) => !isPremiumPayment(p);

  const getNetReceivedValue = (p: any): number => {
    const net = Number(p.netReceivedAmount ?? p.value ?? 0);
    return Number.isFinite(net) && net > 0 ? net : 0;
  };

  const getGrossValue = (p: any): number => {
    const gross = Number(p.grossValue ?? p.value ?? 0);
    return Number.isFinite(gross) && gross > 0 ? gross : getNetReceivedValue(p);
  };

  const getPaymentYearMonth = (p: any): string => {
    if (!p?.date) return '';
    const d = new Date(p.date);
    if (isNaN(d.getTime())) {
      const m = String(p.date).match(/^(\d{4}-\d{2})/);
      return m ? m[1] : '';
    }
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit'
      }).formatToParts(d);
      const yr = parts.find(pt => pt.type === 'year')?.value;
      const mo = parts.find(pt => pt.type === 'month')?.value;
      if (yr && mo) return `${yr}-${mo}`;
    } catch {}
    return d.toISOString().slice(0, 7);
  };

  const formatMonthLabel = (ym: string, short = false): string => {
    if (!ym || ym === 'all') return 'Todo o Período';
    const [yr, mo] = ym.split('-');
    const monthNames = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];
    const shortNames = [
      'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
      'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
    ];
    const mIdx = parseInt(mo, 10) - 1;
    if (mIdx >= 0 && mIdx < 12) {
      return short ? `${shortNames[mIdx]}/${yr}` : `${monthNames[mIdx]} de ${yr}`;
    }
    return ym;
  };

  // Deduplicate by numeric Mercado Pago ID and keep only real approved Mecura purchases
  const validMpPayments = useMemo(() => {
    const byMpId = new Map<string, any>();
    payments.forEach((p) => {
      const mpIdStr = String(p.mpId || p.id || '');
      if (!/^\d+$/.test(mpIdStr)) return;
      if (p.status && p.status !== 'approved' && p.status !== 'completed') return;
      const netVal = getNetReceivedValue(p);
      if (netVal <= 0) return;
      const desc = `${p.type || ''} ${p.description || ''}`.toLowerCase();
      const isMecura =
        p.isRealMpPayment === true ||
        desc.includes('mecura') ||
        desc.includes('consulta') ||
        desc.includes('acompanhamento') ||
        desc.includes('vip') ||
        desc.includes('completo') ||
        p.plan === 'basic' ||
        p.plan === 'premium' ||
        p.plan === 'complete' ||
        p.plan === 'psychologist';
      if (!isMecura) return;
      byMpId.set(mpIdStr, p);
    });
    return Array.from(byMpId.values()).sort((a, b) => {
      const tA = a.date ? new Date(a.date).getTime() : 0;
      const tB = b.date ? new Date(b.date).getTime() : 0;
      return tB - tA;
    });
  }, [payments]);

  // Month-by-month summary breakdown
  const monthlyBreakdown = useMemo(() => {
    const map = new Map<string, {
      ym: string;
      count: number;
      basicCount: number;
      premiumCount: number;
      netTotal: number;
      grossTotal: number;
      feeTotal: number;
    }>();

    validMpPayments.forEach((p) => {
      const ym = getPaymentYearMonth(p);
      if (!ym) return;
      if (!map.has(ym)) {
        map.set(ym, { ym, count: 0, basicCount: 0, premiumCount: 0, netTotal: 0, grossTotal: 0, feeTotal: 0 });
      }
      const entry = map.get(ym)!;
      const net = getNetReceivedValue(p);
      const gross = getGrossValue(p);
      entry.count += 1;
      if (isPremiumPayment(p)) entry.premiumCount += 1;
      else entry.basicCount += 1;
      entry.netTotal = Number((entry.netTotal + net).toFixed(2));
      entry.grossTotal = Number((entry.grossTotal + gross).toFixed(2));
      entry.feeTotal = Number(Math.max(0, entry.grossTotal - entry.netTotal).toFixed(2));
    });

    return Array.from(map.values()).sort((a, b) => b.ym.localeCompare(a.ym));
  }, [validMpPayments]);

  const filteredMpPayments = useMemo(() => {
    if (selectedFinanceMonth === 'all') return validMpPayments;
    return validMpPayments.filter(p => getPaymentYearMonth(p) === selectedFinanceMonth);
  }, [validMpPayments, selectedFinanceMonth]);

  const recordedBasicPayments = filteredMpPayments.filter(p => isBasicPayment(p));
  const recordedPremiumPayments = filteredMpPayments.filter(p => isPremiumPayment(p));

  const paidBasicCount = recordedBasicPayments.length;
  const paidPremiumCount = recordedPremiumPayments.length;
  const totalConsultasPagas = filteredMpPayments.length;

  const revenueFila = Number(recordedBasicPayments.reduce((acc, p) => acc + getNetReceivedValue(p), 0).toFixed(2));
  const grossFila = Number(recordedBasicPayments.reduce((acc, p) => acc + getGrossValue(p), 0).toFixed(2));

  const revenuePremium = Number(recordedPremiumPayments.reduce((acc, p) => acc + getNetReceivedValue(p), 0).toFixed(2));
  const grossPremium = Number(recordedPremiumPayments.reduce((acc, p) => acc + getGrossValue(p), 0).toFixed(2));

  const revenueTotal = Number((revenueFila + revenuePremium).toFixed(2));
  const grossTotal = Number((grossFila + grossPremium).toFixed(2));
  const totalMpFees = Number(Math.max(0, grossTotal - revenueTotal).toFixed(2));

  return (
    <div className="flex flex-col md:flex-row h-screen bg-[#0A0A0F] text-white overflow-hidden">
      {/* Sidebar */}
      <div className="w-full md:w-64 bg-[#12121A] border-r border-white/5 p-6 flex flex-col gap-2 md:h-screen md:sticky md:top-0 shrink-0 overflow-y-auto z-30">
        <div className="font-bold text-xl mb-8 flex items-center gap-2 shrink-0">
          <Settings className="w-6 h-6 text-mecura-neon" />
          Mecura Admin
        </div>
        {[
          { id: 'overview', label: 'Visão Geral', icon: BarChart },
          { id: 'agenda', label: 'Agenda', icon: Calendar },
          { id: 'patients', label: 'Pacientes', icon: UserCircle },
          { id: 'doctors', label: 'Médicos', icon: Users },
          { id: 'chat_patient', label: 'Chat Paciente', icon: MessageCircle },
          { id: 'chat_doctor', label: 'Chat Médico', icon: MessageSquare },
          { id: 'catalog', label: 'Assistente IA', icon: Pill },
          { id: 'agronomic', label: 'Laudo Agronômico', icon: FileText },
          { id: 'coupons', label: 'Cupons', icon: Ticket },
          { id: 'soucannabis', label: 'Sou Cannabis', icon: Leaf },
          { id: 'notifications', label: 'Notificações', icon: Bell },
          { id: 'password_requests', label: 'Trocas de Senha', icon: Key },
          { id: 'legal', label: 'Jurídico & LGPD', icon: Scale }
        ].map((tab, idx) => {
          const Icon = tab.icon;

          return (
            <button
              key={`admin-tab-${tab.id}-${idx}`}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === tab.id ? 'bg-mecura-neon/10 text-mecura-neon' : 'text-[#8A8A9E] hover:bg-white/5 hover:text-white'}`}
            >
              <Icon className="w-5 h-5" />
              {tab.label}
              {tab.id === 'notifications' && generalNotifications.length > 0 && (
                <span className="ml-auto bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">{generalNotifications.length}</span>
              )}
              {tab.id === 'password_requests' && passwordRequests.length > 0 && (
                <span className="ml-auto bg-yellow-500 text-black text-xs font-bold px-2 py-0.5 rounded-full">{passwordRequests.length}</span>
              )}
            </button>
          );
        })}
        
        <div className="mt-auto pt-4 border-t border-white/5 shrink-0">
          <button
            type="button"
            onClick={async () => {
              try {
                if (typeof window !== 'undefined') {
                  localStorage.setItem('mecura_logged_out', 'true');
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
                await auth.signOut();
              } catch (err) {
                console.error("Erro ao deslogar:", err);
              }
              window.location.href = '/';
            }}
            className="flex w-full items-center gap-3 px-4 py-3 rounded-xl transition-all text-red-400 hover:bg-red-500/10 cursor-pointer active:scale-95"
          >
            <LogOut className="w-5 h-5" />
            Sair do Painel
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 p-6 md:p-12 overflow-y-auto h-screen">
        {activeTab === 'overview' && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-2xl font-bold">Visão Geral</h2>
                <p className="text-sm text-[#8A8A9E]">Métricas calculadas exclusivamente a partir de pagamentos reais no Mercado Pago</p>
              </div>
              <button
                onClick={handleSyncMpPayments}
                disabled={isSyncingMpPayments}
                className="flex items-center gap-2 bg-[#161622] hover:bg-[#1f1f2e] border border-mecura-neon/40 text-mecura-neon text-xs font-bold px-4 py-2.5 rounded-xl transition-all shadow-sm cursor-pointer disabled:opacity-50"
                title="Buscar pagamentos aprovados recentes na API do Mercado Pago"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncingMpPayments ? 'animate-spin' : ''}`} />
                {isSyncingMpPayments ? 'Sincronizando...' : 'Sincronizar Mercado Pago'}
              </button>
            </div>

            {/* Card Oficial de QR Code do Site / App */}
            <div className="bg-gradient-to-r from-[#161622] via-[#131d16] to-[#161622] border border-mecura-neon/35 rounded-2xl p-5 flex flex-col md:flex-row items-center justify-between gap-5 shadow-lg">
              <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
                <div className="bg-white p-2.5 rounded-2xl shadow-md shrink-0">
                  <img
                    src={siteQrDataUrl}
                    alt="QR Code Mecura"
                    className="w-28 h-28 object-contain"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-mecura-neon/15 border border-mecura-neon/30 text-mecura-neon text-[10px] font-black uppercase tracking-wider">
                    <QrCode className="w-3.5 h-3.5" />
                    <span>QR Code Oficial do Site / App</span>
                  </div>
                  <h3 className="text-lg font-bold text-white">
                    {(shareDomain || 'https://mecura.sementesagrada.com').replace(/\/+$/, '')}/
                  </h3>
                  <p className="text-xs text-[#8A8A9E] max-w-md">
                    Escaneie diretamente na tela ou baixe em alta resolução (1024px) para materiais impressos, receituários, cartões, WhatsApp e Instagram.
                  </p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row md:flex-col gap-2 w-full md:w-auto shrink-0">
                <button
                  onClick={() =>
                    handleDownloadQrCodePng(
                      `${(shareDomain || 'https://mecura.sementesagrada.com').replace(/\/+$/, '')}/`,
                      'QRCode_Mecura_Oficial_1024px.png'
                    )
                  }
                  className="px-4 py-2.5 rounded-xl bg-mecura-neon text-black font-extrabold text-xs hover:bg-mecura-neon/90 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_15px_rgba(166,255,0,0.25)]"
                >
                  <Download className="w-4 h-4" />
                  <span>Baixar QR Code (PNG 1024px)</span>
                </button>
                <button
                  onClick={() =>
                    handleDownloadQrCodeBrandedCard(
                      `${(shareDomain || 'https://mecura.sementesagrada.com').replace(/\/+$/, '')}/`,
                      'Acesse o Site & App Oficial • Consulta Médica Online',
                      'Arte_QRCode_Mecura_Instagram_Impressao.png'
                    )
                  }
                  className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/15 font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <QrCode className="w-4 h-4 text-mecura-neon" />
                  <span>Baixar Card Pronto p/ Divulgação</span>
                </button>
              </div>
            </div>
            
            {/* Filtro Financeiro Mês a Mês */}
            <div className="bg-[#161622] border border-[#262636] rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-mecura-neon/15 border border-mecura-neon/30 flex items-center justify-center text-mecura-neon shrink-0">
                    <Filter className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white flex items-center gap-2">
                      <span>Filtro Financeiro Mês a Mês</span>
                      <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-mecura-neon/15 text-mecura-neon border border-mecura-neon/30">
                        {formatMonthLabel(selectedFinanceMonth)}
                      </span>
                    </div>
                    <p className="text-xs text-[#8A8A9E]">
                      Exibindo somente o valor líquido real que caiu na conta pelas compras feitas na Mecura via Mercado Pago
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (monthlyBreakdown.length === 0) return;
                      if (selectedFinanceMonth === 'all') {
                        setSelectedFinanceMonth(monthlyBreakdown[0].ym);
                      } else {
                        const idx = monthlyBreakdown.findIndex(m => m.ym === selectedFinanceMonth);
                        if (idx >= 0 && idx < monthlyBreakdown.length - 1) {
                          setSelectedFinanceMonth(monthlyBreakdown[idx + 1].ym);
                        }
                      }
                    }}
                    disabled={monthlyBreakdown.length === 0 || (selectedFinanceMonth !== 'all' && monthlyBreakdown.findIndex(m => m.ym === selectedFinanceMonth) === monthlyBreakdown.length - 1)}
                    className="p-2 rounded-xl bg-[#0A0A0F] border border-[#262636] text-[#8A8A9E] hover:text-white hover:border-mecura-neon/40 disabled:opacity-40 cursor-pointer transition-colors"
                    title="Mês anterior"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <select
                    value={selectedFinanceMonth}
                    onChange={(e) => setSelectedFinanceMonth(e.target.value)}
                    className="bg-[#0A0A0F] text-white border border-[#262636] rounded-xl px-3.5 py-2 text-xs font-bold focus:outline-none focus:border-mecura-neon cursor-pointer"
                  >
                    <option value="all">Todo o Período ({validMpPayments.length} compras)</option>
                    {monthlyBreakdown.map((m) => (
                      <option key={m.ym} value={m.ym}>
                        {formatMonthLabel(m.ym)} ({m.count} compras • {m.netTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })})
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => {
                      if (monthlyBreakdown.length === 0) return;
                      if (selectedFinanceMonth === 'all') return;
                      const idx = monthlyBreakdown.findIndex(m => m.ym === selectedFinanceMonth);
                      if (idx > 0) {
                        setSelectedFinanceMonth(monthlyBreakdown[idx - 1].ym);
                      } else {
                        setSelectedFinanceMonth('all');
                      }
                    }}
                    disabled={selectedFinanceMonth === 'all'}
                    className="p-2 rounded-xl bg-[#0A0A0F] border border-[#262636] text-[#8A8A9E] hover:text-white hover:border-mecura-neon/40 disabled:opacity-40 cursor-pointer transition-colors"
                    title="Próximo mês / Todo o período"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Botões rápidos de meses */}
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedFinanceMonth('all')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                    selectedFinanceMonth === 'all'
                      ? 'bg-mecura-neon text-black border-mecura-neon shadow-[0_0_12px_rgba(166,255,0,0.25)]'
                      : 'bg-[#0A0A0F] text-[#8A8A9E] border-[#262636] hover:text-white hover:border-white/20'
                  }`}
                >
                  Todos os Meses ({validMpPayments.length})
                </button>
                {monthlyBreakdown.map((m) => {
                  const isSelected = selectedFinanceMonth === m.ym;
                  return (
                    <button
                      key={m.ym}
                      type="button"
                      onClick={() => setSelectedFinanceMonth(m.ym)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border flex items-center gap-2 ${
                        isSelected
                          ? 'bg-mecura-neon text-black border-mecura-neon shadow-[0_0_12px_rgba(166,255,0,0.25)]'
                          : 'bg-[#0A0A0F] text-[#8A8A9E] border-[#262636] hover:text-white hover:border-white/20'
                      }`}
                    >
                      <span>{formatMonthLabel(m.ym, true)}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-md ${isSelected ? 'bg-black/20 text-black font-extrabold' : 'bg-white/5 text-mecura-neon'}`}>
                        {m.netTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="bg-[#161622] p-6 rounded-2xl border border-[#262636]">
                <div className="text-[#8A8A9E] mb-2 text-sm">Compras Aprovadas ({selectedFinanceMonth === 'all' ? 'Total' : formatMonthLabel(selectedFinanceMonth, true)})</div>
                <div className="text-3xl font-bold text-white">{totalConsultasPagas}</div>
                <div className="text-xs text-[#8A8A9E] mt-1">{paidBasicCount} Essenciais + {paidPremiumCount} VIP/Completo</div>
              </div>
              <div className="bg-[#161622] p-6 rounded-2xl border border-[#262636]">
                <div className="text-[#8A8A9E] mb-2 text-sm">Consultas Essenciais (Pagas)</div>
                <div className="text-3xl font-bold text-mecura-neon">{paidBasicCount}</div>
                <div className="text-xs text-[#8A8A9E] mt-1">
                  Líquido: {revenueFila.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </div>
              </div>
              <div className="bg-[#161622] p-6 rounded-2xl border border-[#262636]">
                <div className="text-[#8A8A9E] mb-2 text-sm">Consultas VIP / Completo</div>
                <div className="text-3xl font-bold text-purple-400">{paidPremiumCount}</div>
                <div className="text-xs text-[#8A8A9E] mt-1">
                  Líquido: {revenuePremium.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </div>
              </div>
              <div className="bg-[#161622] p-6 rounded-2xl border border-[#262636]">
                <div className="text-[#8A8A9E] mb-2 text-sm">Pacientes Cadastrados</div>
                <div className="text-3xl font-bold text-white">{patients.length}</div>
                <div className="text-xs text-[#8A8A9E] mt-1">Base total cadastrada</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 mt-8 mb-4">
              <div>
                <h3 className="text-xl font-bold">
                  Valor Real que Caiu na Conta (Mercado Pago • {formatMonthLabel(selectedFinanceMonth)})
                </h3>
                <p className="text-xs text-[#8A8A9E]">
                  Valores líquidos reais creditados na conta após descontos de cupons e taxas do Mercado Pago
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-gradient-to-br from-[#161622] to-[#1a2e20] p-6 rounded-2xl border border-mecura-neon/30">
                <div className="text-[#8A8A9E] mb-2 text-sm">Receita Fila / Essencial (Líquido na Conta)</div>
                <div className="text-3xl font-bold text-mecura-neon">
                  {revenueFila.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </div>
                <div className="text-xs text-[#8A8A9E] mt-1.5">
                  {paidBasicCount} {paidBasicCount === 1 ? 'compra real' : 'compras reais'} • Bruto pago: {grossFila.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </div>
              </div>
              <div className="bg-gradient-to-br from-[#161622] to-[#2e1a2b] p-6 rounded-2xl border border-purple-500/30">
                <div className="text-[#8A8A9E] mb-2 text-sm">Receita VIP / Completo (Líquido na Conta)</div>
                <div className="text-3xl font-bold text-purple-400">
                  {revenuePremium.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </div>
                <div className="text-xs text-[#8A8A9E] mt-1.5">
                  {paidPremiumCount} {paidPremiumCount === 1 ? 'compra real' : 'compras reais'} • Bruto pago: {grossPremium.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </div>
              </div>
              <div className="bg-gradient-to-br from-[#161622] to-[#262636] p-6 rounded-2xl border border-white/20">
                <div className="text-[#8A8A9E] mb-2 text-sm">Total Real que Caiu na Conta</div>
                <div className="text-3xl font-bold text-white">
                  {revenueTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </div>
                <div className="text-xs text-[#8A8A9E] mt-1.5">
                  Bruto: {grossTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} • Taxas MP: -{totalMpFees.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </div>
              </div>
            </div>

            {/* Resumo Mensal Comparativo (Mês a Mês) */}
            {monthlyBreakdown.length > 0 && (
              <div className="bg-[#161622] border border-[#262636] rounded-2xl p-6 mt-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h4 className="text-base font-bold text-white">Resumo Mês a Mês (Compras Mercado Pago)</h4>
                    <p className="text-xs text-[#8A8A9E]">Clique em qualquer mês para filtrar as métricas e ver o extrato detalhado daquele mês</p>
                  </div>
                  {selectedFinanceMonth !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setSelectedFinanceMonth('all')}
                      className="text-xs text-mecura-neon hover:underline font-bold cursor-pointer"
                    >
                      Ver todos os meses
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {monthlyBreakdown.map((m) => {
                    const isSelected = selectedFinanceMonth === m.ym;
                    return (
                      <div
                        key={m.ym}
                        onClick={() => setSelectedFinanceMonth(isSelected ? 'all' : m.ym)}
                        className={`p-4 rounded-xl border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-mecura-neon/10 border-mecura-neon shadow-[0_0_15px_rgba(166,255,0,0.12)]'
                            : 'bg-[#0A0A0F] border-[#262636] hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-extrabold uppercase tracking-wider text-white">
                            {formatMonthLabel(m.ym)}
                          </span>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white/5 text-[#8A8A9E]">
                            {m.count} {m.count === 1 ? 'compra' : 'compras'}
                          </span>
                        </div>
                        <div className="text-xl font-black text-mecura-neon">
                          {m.netTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                        </div>
                        <div className="text-[11px] text-[#8A8A9E] mt-1 flex items-center justify-between">
                          <span>Bruto: {m.grossTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                          <span>{m.basicCount} Ess. • {m.premiumCount} VIP</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Extrato Detalhado das Compras Reais no Mercado Pago */}
            <div className="bg-[#161622] border border-[#262636] rounded-2xl p-6 mt-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <div>
                  <h4 className="text-base font-bold text-white">
                    Extrato de Compras no Mercado Pago ({formatMonthLabel(selectedFinanceMonth)})
                  </h4>
                  <p className="text-xs text-[#8A8A9E]">
                    {filteredMpPayments.length} {filteredMpPayments.length === 1 ? 'transação aprovada' : 'transações aprovadas'} • Soma líquida que caiu na conta:{' '}
                    <strong className="text-mecura-neon">
                      {revenueTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </strong>
                  </p>
                </div>
              </div>

              {filteredMpPayments.length === 0 ? (
                <div className="text-center py-8 text-sm text-[#8A8A9E]">
                  Nenhuma compra registrada no Mercado Pago para o período selecionado.
                </div>
              ) : (
                <div className="overflow-x-auto max-h-96 overflow-y-auto rounded-xl border border-[#262636]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-[#0A0A0F] text-[#8A8A9E] sticky top-0 z-10 border-b border-[#262636]">
                      <tr>
                        <th className="py-3 px-3.5 font-bold">Data</th>
                        <th className="py-3 px-3.5 font-bold">Paciente / Comprador</th>
                        <th className="py-3 px-3.5 font-bold">Plano / Compra</th>
                        <th className="py-3 px-3.5 font-bold text-right">Valor Pago (Bruto)</th>
                        <th className="py-3 px-3.5 font-bold text-right">Taxa MP</th>
                        <th className="py-3 px-3.5 font-bold text-right text-mecura-neon">Caiu na Conta (Líquido)</th>
                        <th className="py-3 px-3.5 font-bold text-right">ID MP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#262636]/60">
                      {filteredMpPayments.map((p) => {
                        const netVal = getNetReceivedValue(p);
                        const grossVal = getGrossValue(p);
                        const feeVal = Number(Math.max(0, grossVal - netVal).toFixed(2));
                        const isPrem = isPremiumPayment(p);
                        const dt = p.date ? new Date(p.date) : null;
                        const formattedDate = dt && !isNaN(dt.getTime())
                          ? dt.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
                          : (p.date || '-');
                        return (
                          <tr key={String(p.mpId || p.id)} className="hover:bg-white/[0.02] transition-colors">
                            <td className="py-2.5 px-3.5 whitespace-nowrap text-[#8A8A9E]">
                              {formattedDate}
                            </td>
                            <td className="py-2.5 px-3.5 font-medium text-white">
                              <div>{p.patientName || p.payerName || 'Paciente'}</div>
                              {(p.patientEmail || p.payerEmail) && (
                                <div className="text-[10px] text-[#8A8A9E]">{p.patientEmail || p.payerEmail}</div>
                              )}
                            </td>
                            <td className="py-2.5 px-3.5">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                isPrem
                                  ? 'bg-purple-500/15 text-purple-300 border border-purple-500/30'
                                  : 'bg-mecura-neon/15 text-mecura-neon border border-mecura-neon/30'
                              }`}>
                                {p.type || (isPrem ? 'Acompanhamento VIP' : 'Consulta Essencial')}
                              </span>
                              {p.couponCode && (
                                <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px] font-bold">
                                  Cupom: {p.couponCode}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3.5 text-right text-white/80 whitespace-nowrap">
                              {grossVal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                            </td>
                            <td className="py-2.5 px-3.5 text-right text-red-400/80 whitespace-nowrap">
                              {feeVal > 0 ? `-${feeVal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}` : 'R$ 0,00'}
                            </td>
                            <td className="py-2.5 px-3.5 text-right font-extrabold text-mecura-neon whitespace-nowrap">
                              {netVal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                            </td>
                            <td className="py-2.5 px-3.5 text-right text-[10px] text-[#8A8A9E] font-mono whitespace-nowrap">
                              #{p.mpId || p.id}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <h3 className="text-xl font-bold mt-12 mb-4">Configurações Financeiras</h3>
            <div className="bg-[#161622] p-6 rounded-2xl border border-[#262636] max-w-md">
              <div className="text-[#8A8A9E] mb-2 font-medium">Cotação do Dólar (R$)</div>
              <div className="flex gap-4">
                <input
                  type="text"
                  key={exchangeRate}
                  defaultValue={exchangeRate.toFixed(2)}
                  id="exchange-rate-input"
                  placeholder="Ex: 5.00 ou 2,50"
                  className="bg-[#0A0A0F] text-white border border-[#262636] rounded-xl px-4 py-3 flex-1 focus:outline-none focus:border-mecura-neon"
                />
                <button
                  onClick={async () => {
                    const el = document.getElementById('exchange-rate-input') as HTMLInputElement;
                    if (el) {
                      const clean = el.value.trim().replace(',', '.');
                      const val = parseFloat(clean);
                      if (!isNaN(val) && val > 0) {
                        await updateExchangeRate(val);
                        showToast(`Cotação R$ ${val.toFixed(2)} salva com sucesso no banco de dados!`);
                      } else {
                        showToast('Por favor insira um valor válido de cotação.');
                      }
                    }
                  }}
                  className="bg-mecura-neon text-black font-bold px-6 py-3 rounded-xl hover:bg-[#b5ff33] transition-colors whitespace-nowrap cursor-pointer active:scale-95"
                >
                  Salvar Cotação
                </button>
              </div>
              
              <div className="mt-4 flex">
                <button
                  onClick={async () => {
                    try {
                      // Usando API alternativa confiável sem limite tão restrito
                      const res = await fetch('https://api.exchangerate-api.com/v4/latest/USD');
                      const data = await res.json();
                      const rate = data.rates.BRL;
                      if (!isNaN(rate)) {
                        const el = document.getElementById('exchange-rate-input') as HTMLInputElement;
                        if (el) el.value = rate.toFixed(2);
                        await updateExchangeRate(rate);
                        showToast(`Cotação atualizada via mercado comercial: R$ ${rate.toFixed(2)}`);
                      }
                    } catch (e) {
                      showToast('Erro ao buscar cotação. Tente novamente.');
                    }
                  }}
                  className="w-full bg-[#1A2E05] text-mecura-neon border border-mecura-neon/50 font-bold px-6 py-3 rounded-xl hover:bg-mecura-neon/10 transition-colors flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                >
                  <RefreshCw className="w-5 h-5" />
                  Sincronizar em Tempo Real (Comercial)
                </button>
              </div>
              <p className="text-xs text-[#8A8A9E] mt-3">
                A cotação atual é <strong>R$ {exchangeRate.toFixed(2)}</strong>. Esta cotação é usada para converter os preços dos produtos (em USD) para Reais (BRL).
              </p>
            </div>

            {/* Gateway de Pagamento Mercado Pago */}
            <div className="bg-[#161622] p-6 rounded-2xl border border-[#262636] max-w-xl">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-mecura-neon" />
                  <h4 className="text-white font-bold text-base">Gateway Mercado Pago</h4>
                </div>
                <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${mpStatus?.configured ? 'bg-mecura-neon/15 text-mecura-neon border border-mecura-neon/30' : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'}`}>
                  {mpStatus?.configured ? `Ativo (${mpStatus.tokenPrefix})` : 'Modo Teste / Demonstração'}
                </span>
              </div>
              <p className="text-xs text-[#8A8A9E] mb-4 leading-relaxed">
                Insira o seu <strong>Access Token de Produção</strong> (<code className="text-white">APP_USR-...</code>) obtido no painel de desenvolvedores do Mercado Pago para receber pagamentos reais por Pix e Cartão de Crédito.
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="password"
                  placeholder="Cole aqui seu Access Token (APP_USR-...)"
                  value={mpInputToken}
                  onChange={(e) => setMpInputToken(e.target.value)}
                  className="bg-[#0A0A0F] text-white border border-[#262636] rounded-xl px-4 py-3 flex-1 focus:outline-none focus:border-mecura-neon text-sm"
                />
                <button
                  disabled={isSavingMpToken || !mpInputToken.trim()}
                  onClick={async () => {
                    if (!mpInputToken.trim()) return;
                    setIsSavingMpToken(true);
                    try {
                      const res = await fetch('/api/save-mercadopago-token', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ accessToken: mpInputToken.trim() })
                      });
                      const data = await res.json();
                      if (res.ok) {
                        setSupportToastMessage('Token Mercado Pago salvo com sucesso!');
                        setShowSupportToast(true);
                        setMpInputToken('');
                        const statusRes = await fetch('/api/mercadopago-status');
                        setMpStatus(await statusRes.json());
                      } else {
                        setSupportToastMessage(data.error || 'Erro ao salvar token');
                        setShowSupportToast(true);
                      }
                    } catch (e) {
                      setSupportToastMessage('Erro de conexão ao salvar');
                      setShowSupportToast(true);
                    } finally {
                      setIsSavingMpToken(false);
                    }
                  }}
                  className="bg-mecura-neon text-black font-bold px-6 py-3 rounded-xl hover:bg-[#b5ff33] transition-colors whitespace-nowrap disabled:opacity-50 text-sm"
                >
                  {isSavingMpToken ? 'Salvando...' : 'Salvar Token'}
                </button>
              </div>
            </div>
          </div>
        )}
        {activeTab === 'agenda' && (
          <div className="max-w-4xl mx-auto space-y-6">
            <h2 className="text-2xl font-bold mb-6">Agenda de Consultas</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="bg-[#161622] p-4 rounded-xl border border-[#262636]">
                <div className="text-[#8A8A9E] text-sm mb-1">Total Filtrado</div>
                <div className="text-2xl font-bold text-white">
                  {allAppointments.filter(app => {
                    if (agendaStatusFilter !== 'all' && app.status !== agendaStatusFilter) return false;
                    if (agendaTimeFilter !== 'all' && app.date) {
                      const dateObj = parseISO(app.date);
                      if (agendaTimeFilter === 'today' && !isToday(dateObj)) return false;
                      if (agendaTimeFilter === 'week' && !isThisWeek(dateObj)) return false;
                      if (agendaTimeFilter === 'month' && !isThisMonth(dateObj)) return false;
                    }
                    return true;
                  }).length}
                </div>
              </div>
              <div className="bg-[#161622] p-4 rounded-xl border border-[#262636]">
                <div className="text-[#8A8A9E] text-sm mb-1">Próximas (Confirmadas)</div>
                <div className="text-2xl font-bold text-mecura-neon">
                  {allAppointments.filter(app => app.status === 'confirmed' && app.date && isFuture(startOfDay(parseISO(app.date)))).length}
                </div>
              </div>
              <div className="bg-[#161622] p-4 rounded-xl border border-[#262636]">
                <div className="text-[#8A8A9E] text-sm mb-1">Pendentes de Confirmação</div>
                <div className="text-2xl font-bold text-yellow-500">
                  {allAppointments.filter(app => app.status === 'pending').length}
                </div>
              </div>
            </div>

            <div className="flex flex-col md:flex-row gap-4 mb-4">
              <select 
                value={agendaTimeFilter}
                onChange={(e) => setAgendaTimeFilter(e.target.value)}
                className="bg-[#161622] border border-[#262636] text-white rounded-lg px-4 py-2 outline-none focus:border-mecura-neon"
              >
                <option value="all">Todo o período</option>
                <option value="today">Hoje</option>
                <option value="week">Esta Semana</option>
                <option value="month">Este Mês</option>
              </select>
              
              <select 
                value={agendaStatusFilter}
                onChange={(e) => setAgendaStatusFilter(e.target.value)}
                className="bg-[#161622] border border-[#262636] text-white rounded-lg px-4 py-2 outline-none focus:border-mecura-neon"
              >
                <option value="all">Todos os Status</option>
                <option value="pending">Pendentes</option>
                <option value="confirmed">Confirmados</option>
                <option value="cancelled">Cancelados</option>
              </select>
            </div>
            
            <div className="bg-[#161622] border border-[#262636] rounded-2xl overflow-hidden">
              <div className="grid grid-cols-4 p-4 border-b border-[#262636] text-[#8A8A9E] font-bold">
                <div>Paciente</div>
                <div>Data/Hora</div>
                <div>Tipo</div>
                <div>Ações</div>
              </div>
              <div className="divide-y divide-[#262636]">
                {(() => {
                  const filtered = allAppointments.filter(app => {
                    if (agendaStatusFilter !== 'all' && app.status !== agendaStatusFilter) return false;
                    if (agendaTimeFilter !== 'all' && app.date) {
                      const dateObj = parseISO(app.date);
                      if (agendaTimeFilter === 'today' && !isToday(dateObj)) return false;
                      if (agendaTimeFilter === 'week' && !isThisWeek(dateObj)) return false;
                      if (agendaTimeFilter === 'month' && !isThisMonth(dateObj)) return false;
                    }
                    return true;
                  }).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
                  
                  if (filtered.length === 0) {
                    return <div className="p-8 text-center text-[#8A8A9E]">Nenhuma consulta encontrada com estes filtros</div>;
                  }
                  
                  return filtered.map((item, i) => (
                    <div key={item.id || i} className="grid grid-cols-4 p-4 items-center hover:bg-white/5 transition-colors">
                      <div className="font-bold text-white">{item.patientName}</div>
                      <div>
                        <div className="text-sm text-white">{item.date}</div>
                        <div className="text-xs text-[#8A8A9E]">{item.time}</div>
                      </div>
                      <div>
                        <span className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase ${
                          item.status === 'confirmed' ? 'bg-green-500/20 text-green-400' :
                          item.status === 'pending' ? 'bg-mecura-neon/20 text-mecura-neon' :
                          item.status === 'cancelled' ? 'bg-red-500/20 text-red-400' :
                          'bg-blue-500/20 text-blue-400'
                        }`}>
                          {item.status === 'confirmed' ? 'Confirmado' : 
                           item.status === 'pending' ? 'Pendente' : 
                           item.status === 'cancelled' ? 'Cancelado' : item.status}
                        </span>
                        <div className="text-[10px] text-[#8A8A9E] mt-1">{item.type}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        {item.status === 'pending' && (
                          <>
                            <button 
                              onClick={() => confirmAppointment(item.id)}
                              className="p-2 rounded-lg bg-mecura-neon/20 text-mecura-neon hover:bg-mecura-neon hover:text-black transition-colors"
                              title="Confirmar"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        {(item.status === 'pending' || item.status === 'confirmed') && (
                          <>
                            <button 
                              onClick={() => {
                                setAppointmentToReschedule(item.id);
                                setRescheduleDate(item.date || '');
                                setRescheduleTime(item.time || '');
                                setRescheduleModalOpen(true);
                              }}
                              className="p-2 rounded-lg bg-blue-500/20 text-blue-500 hover:bg-blue-500/30 transition-colors"
                              title="Remarcar Consulta"
                            >
                              <Calendar className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => {
                                setAppointmentToCancel(item.id);
                                setCancelReason('');
                                setCancelModalOpen(true);
                              }}
                              className="p-2 rounded-lg bg-red-500/20 text-red-500 hover:bg-red-500/30 transition-colors"
                              title="Remover / Cancelar"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        {item.status === 'confirmed' && (
                          <button 
                            onClick={() => {
                              const msg = encodeURIComponent(`Olá ${item.patientName}, passando para lembrar da sua consulta na Mecura amanhã às ${item.time}.`);
                              window.open(`https://api.whatsapp.com/send?text=${msg}`, '_blank');
                            }}
                            className="p-2 rounded-lg bg-[#25D366]/20 text-[#25D366] hover:bg-[#25D366]/30 transition-colors border border-[#25D366]/30"
                            title="Avisar no WhatsApp"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ));
                })()}
              </div>
            </div>
          </div>
        )}
        {activeTab === 'patients' && (
          <div className="max-w-6xl mx-auto space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
               <div>
                 <h2 className="text-2xl font-bold flex items-center gap-2">
                   <Users className="w-6 h-6 text-mecura-neon" /> Pacientes Cadastrados
                 </h2>
                 <p className="text-xs text-[#8A8A9E] mt-1">
                   Acompanhe os dados de cadastro, pagamentos confirmados, plano contratado e status na fila do médico.
                 </p>
               </div>
               <div className="flex items-center gap-3">
                 <Button 
                   variant="outline" 
                   onClick={handleSyncMpPayments} 
                   disabled={isSyncingMpPayments}
                   className="text-xs bg-[#161622] border-[#262636] hover:border-mecura-neon/40 text-white flex items-center gap-2 h-9"
                 >
                   <RefreshCw className={`w-3.5 h-3.5 text-mecura-neon ${isSyncingMpPayments ? 'animate-spin' : ''}`} />
                   Sincronizar Pagamentos
                 </Button>
                 <input 
                    type="text" 
                    placeholder="Buscar paciente (nome, email, cpf)..." 
                    onChange={(e) => setPatientSearch(e.target.value)}
                    className="bg-[#161622] border border-[#262636] rounded-lg px-4 py-2 outline-none focus:border-mecura-neon text-sm w-64 text-white"
                 />
               </div>
            </div>
            <div className="bg-[#161622] border border-[#262636] rounded-2xl overflow-hidden shadow-xl">
              <div className="grid grid-cols-6 p-4 border-b border-[#262636] text-[#8A8A9E] font-bold text-xs uppercase tracking-wider">
                <div className="col-span-2">Paciente & Contato</div>
                <div>Plano Adquirido</div>
                <div>Status do Pagamento</div>
                <div>Data & Hora do Cadastro</div>
                <div className="text-right pr-2">Ações na Fila / Conta</div>
              </div>
              <div className="divide-y divide-[#262636]">
                {patients.length > 0 ? patients.filter(p => {
                    const search = patientSearch.toLowerCase();
                    if (!search) return true; 
                    return p.name?.toLowerCase().includes(search) || 
                           p.email?.toLowerCase().includes(search) ||
                           p.cpf?.includes(search) ||
                           p.phone?.includes(search);
                }).map((p, pIdx) => {
                  const lastActiveMs = p.lastActive?.toMillis ? p.lastActive.toMillis() : (p.lastActive?.seconds ? p.lastActive.seconds * 1000 : (p.lastActive ? new Date(p.lastActive).getTime() : 0));
                  const isOnline = lastActiveMs > 0 && (Date.now() - lastActiveMs) < 5 * 60000;

                  // Item na Fila do médico
                  const cleanPEmail = (p.email || '').trim().toLowerCase();
                  const qItem = queue.find(q => q.id === p.id || (cleanPEmail && q.email && q.email.trim().toLowerCase() === cleanPEmail));

                  // Resolvendo status de pagamento (prioriza pagamento mais recente do paciente)
                  const matchingPayments = payments
                    .filter(pay => 
                      (pay.patientId && pay.patientId === p.id) ||
                      (cleanPEmail && (pay.payerEmail || pay.patientEmail) && String(pay.payerEmail || pay.patientEmail).trim().toLowerCase() === cleanPEmail)
                    )
                    .sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());
                  const matchedPayment = matchingPayments[0];
                  const hasPaid = !!(p.pagamento_consulta === true || p.hasPaid === true || p.isPaid === true || p.bypassedPayment === true || matchedPayment);

                  // Resolvendo plano e serviços reais contratados (incluindo os novos serviços individuais)
                  const serviceDisplay = resolvePatientServicesDisplay(p, matchedPayment, qItem);
                  const badgeToneClass: Record<ServiceBadgeTone, string> = {
                    neon: 'bg-mecura-neon/15 text-mecura-neon border border-mecura-neon/30',
                    amber: 'bg-amber-500/15 text-amber-300 border border-amber-400/40',
                    blue: 'bg-sky-500/15 text-sky-300 border border-sky-400/40',
                    purple: 'bg-purple-500/20 text-purple-300 border border-purple-500/40',
                    emerald: 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/40',
                    cyan: 'bg-cyan-500/15 text-cyan-300 border border-cyan-400/40'
                  };

                  // Resolvendo Data e Hora formatadas
                  let formattedDate = 'N/A';
                  const rawRegistrationDate = p.createdAt || p.lastTriageAt || p.lastUpdated;
                  if (rawRegistrationDate) {
                    try {
                      const d = new Date(rawRegistrationDate);
                      if (!isNaN(d.getTime())) {
                        formattedDate = `${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
                      }
                    } catch (e) {}
                  }

                  return (
                  <div key={`${p.id || 'pat'}-${pIdx}`} className="grid grid-cols-6 p-4 items-center gap-2 hover:bg-white/[0.02] transition-colors">
                    {/* Paciente e Contato */}
                    <div className="col-span-2 flex flex-col gap-1 pr-2">
                      <div className="font-bold text-white text-sm break-words flex items-center gap-2">
                        {p.name || 'Paciente Sem Nome'}
                        {isOnline ? (
                          <span className="flex items-center gap-1 text-[10px] text-mecura-neon bg-mecura-neon/10 px-1.5 py-0.5 rounded-full border border-mecura-neon/30"><span className="w-1.5 h-1.5 rounded-full bg-mecura-neon animate-pulse"></span> Online</span>
                        ) : null}
                      </div>
                      <div className="text-[#8A8A9E] text-xs break-all flex flex-col gap-0.5">
                        <span>📧 {p.email || 'Sem email'}</span>
                        {p.phone ? <span className="text-white/70">📱 {p.phone}</span> : null}
                        {p.cpf ? <span className="text-[#8A8A9E]/80 text-[11px]">CPF: {p.cpf}</span> : null}
                      </div>
                    </div>

                    {/* Plano / Serviços Adquiridos */}
                    <div className="flex flex-wrap gap-1 pr-1">
                      {serviceDisplay.badges.map((badge) => (
                        <span
                          key={badge.id}
                          title={`${badge.label}${badge.price ? ` (${formatBRL(badge.price)})` : ''}`}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold leading-tight ${badgeToneClass[badge.tone]}`}
                        >
                          {badge.shortLabel}
                        </span>
                      ))}
                    </div>

                    {/* Status do Pagamento */}
                    <div className="flex flex-col gap-1">
                       {hasPaid ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400 font-bold text-xs bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 rounded-full w-fit">
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> Pago ({formatBRL(serviceDisplay.paidAmount)})
                          </span>
                       ) : (
                          <span className="inline-flex items-center gap-1 text-amber-400 font-medium text-xs bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 rounded-full w-fit">
                            <Clock className="w-3.5 h-3.5 text-amber-400" /> Aguardando Pgto
                          </span>
                       )}

                       {/* Status de Atendimento / Fila */}
                       {qItem?.status === 'waiting' && (
                         <span className="text-[10px] text-mecura-neon font-semibold flex items-center gap-1 mt-0.5">
                            <span className="w-2 h-2 rounded-full bg-mecura-neon animate-ping"></span> Na Fila de Espera
                         </span>
                       )}
                       {qItem?.status === 'in-consultation' && (
                         <span className="text-[10px] text-blue-400 font-semibold flex items-center gap-1 mt-0.5">
                            <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse"></span> Em Atendimento
                         </span>
                       )}
                       {qItem?.status === 'finished' && (
                         <span className="text-[10px] text-gray-400 font-medium flex items-center gap-1 mt-0.5">
                            ✓ Atendimento Concluído
                         </span>
                       )}
                    </div>

                    {/* Data & Hora do Cadastro */}
                    <div className="text-xs text-[#8A8A9E] flex flex-col gap-0.5">
                       <span className="font-semibold text-white/90">{formattedDate.split(' às ')[0]}</span>
                       {formattedDate.includes(' às ') && (
                         <span className="text-[11px] text-mecura-neon/90">às {formattedDate.split(' às ')[1]}</span>
                       )}
                    </div>

                    {/* Ações */}
                    <div className="flex flex-col gap-1.5 items-end">
                       <div className="flex items-center gap-1">
                          {(() => {
                            const isSending = !!sendingQueueIds[p.id];
                            const qType = qItem?.queueType || p.queueType || (p.plan === 'psychologist' ? 'psychologist' : (p.plan === 'complete' ? 'complete' : 'doctor'));

                            if (qItem?.status === 'waiting') {
                              return (
                                <Button 
                                  variant="outline" 
                                  className={`text-[10px] h-7 px-2 border flex items-center justify-center gap-1 font-bold cursor-pointer transition-all ${
                                    qType === 'psychologist'
                                      ? 'bg-purple-500/15 border-purple-500/40 text-purple-300 hover:bg-purple-500/25'
                                      : (qType === 'complete' 
                                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
                                          : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/25')
                                  }`} 
                                  onClick={() => setSendToQueueModalPatient(p)} 
                                  title="Paciente na fila. Clique para alterar/mudar de fila"
                                >
                                  {isSending ? (
                                    <RefreshCw className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <>
                                      <Check className="w-3 h-3" />
                                      <span>{qType === 'psychologist' ? 'Fila Psico' : (qType === 'complete' ? 'Fila Ambas' : 'Fila Médico')}</span>
                                    </>
                                  )}
                                </Button>
                              );
                            }

                            if (qItem?.status === 'in-consultation') {
                              return (
                                <Button 
                                  variant="outline" 
                                  className="text-[10px] h-7 px-2 bg-blue-500/15 border border-blue-500/40 text-blue-400 hover:bg-blue-500/25 flex items-center justify-center gap-1 font-bold cursor-pointer" 
                                  onClick={() => setSendToQueueModalPatient(p)} 
                                  title="Paciente em atendimento. Clique para redirecionar de fila"
                                >
                                  {isSending ? <RefreshCw className="w-3 h-3 animate-spin text-blue-400" /> : 'Em Atend.'}
                                </Button>
                              );
                            }

                            return (
                              <Button 
                                variant="outline" 
                                className="text-[10px] h-7 px-2 bg-[#161622] hover:bg-mecura-neon/20 hover:text-mecura-neon border border-white/10 hover:border-mecura-neon/40 flex items-center justify-center gap-1 font-semibold text-white transition-all cursor-pointer shadow-sm" 
                                onClick={() => setSendToQueueModalPatient(p)} 
                                title="Enviar paciente para Fila do Médico, Psicólogo ou Ambas"
                              >
                                {isSending ? <RefreshCw className="w-3 h-3 animate-spin text-mecura-neon" /> : '➕ Enviar p/ Fila'}
                              </Button>
                            );
                          })()}
                          <Button variant="outline" className="text-[10px] h-7 px-1.5 bg-[#161622] hover:bg-blue-500/20 hover:text-blue-400 border border-white/10" onClick={() => setShowAgenda(p.id)} title="Ver / Agendar Agenda"><Calendar className="w-3 h-3 mr-0.5"/> Agenda</Button>
                       </div>

                       <div className="flex items-center gap-1">
                          <Button variant="outline" className="text-[10px] h-7 px-2 bg-[#161622] hover:bg-green-500/20 hover:text-green-400 border border-white/10" onClick={() => window.open(`https://wa.me/55${(p.phone || '').replace(/\D/g, '')}`, '_blank')} title="Abrir WhatsApp"><MessageCircle className="w-3 h-3 mr-1"/> Whats</Button>
                          <Button variant="outline" className="text-[10px] h-7 px-2 bg-[#161622] hover:bg-yellow-500/20 hover:text-yellow-400 border border-white/10" onClick={() => setShowEditPatientPassword(p.id)} title="Trocar Senha"><Key className="w-3 h-3 mr-1"/> Senha</Button>
                          <Button variant="outline" className="text-[10px] h-7 px-2 bg-[#161622] hover:bg-red-500/20 hover:text-red-400 border border-white/10" onClick={() => setDeletePatientConfirm(p.id)} title="Excluir Paciente"><Trash2 className="w-3 h-3"/></Button>
                       </div>
                    </div>
                  </div>
                )}) : (
                  <div className="p-8 text-center text-[#8A8A9E]">Nenhum paciente encontrado.</div>
                )}
              </div>
            </div>
          </div>
        )}
        {activeTab === 'doctors' && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold">Médicos Parceiros</h2>
              <Button onClick={() => setShowAddDoctor(true)}>
                <Plus className="w-4 h-4 mr-2" /> Novo Médico
              </Button>
            </div>
            <div className="grid gap-4">
              {doctors.map((doctor, idx) => (
                <div key={`doctor-row-${doctor.id || idx}-${idx}`} className="bg-[#161622] border border-[#262636] p-6 rounded-2xl flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-lg">{doctor.name}</h3>
                    <p className="text-[#8A8A9E] text-sm">CRM: {doctor.crm} | {doctor.email}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setShowAgenda(doctor.id)}><Calendar className="w-4 h-4 mr-2"/>Agenda</Button>
                    <Button variant="outline" onClick={() => setShowEditPassword(doctor.id)}>Senha</Button>
                    <button onClick={() => deleteDoctor(doctor.id)} className="p-2 text-[#8A8A9E] hover:text-red-400 transition-colors"><Trash2 className="w-5 h-5"/></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'catalog' && (
          <div className="max-w-6xl mx-auto space-y-6">
            {/* Top Mode Switcher: Montador de Pedidos (Pós-Consulta) vs Catálogo de Medicamentos */}
            <div className="bg-[#161622] border border-[#262636] p-4 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-white flex items-center gap-2.5">
                  <Pill className="w-6 h-6 text-mecura-neon" />
                  {catalogSubView === 'order_builder'
                    ? 'Montador de Pedidos — Farmácia Pós-Consulta'
                    : 'Catálogo de Produtos & Medicamentos'}
                </h2>
                <p className="text-xs text-[#8A8A9E] mt-1">
                  {catalogSubView === 'order_builder'
                    ? 'Monte o pedido com os medicamentos receitados pelo médico e aprove para liberar diretamente na Farmácia do paciente.'
                    : 'Gerencie os medicamentos, marcas e posologias oficiais disponíveis para a área médica e pacientes.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 bg-[#0A0A0F] p-1.5 rounded-xl border border-[#262636] shrink-0">
                <button
                  type="button"
                  onClick={() => setCatalogSubView('order_builder')}
                  className={`px-4 py-2.5 rounded-lg text-xs font-extrabold transition-all flex items-center gap-2 cursor-pointer ${
                    catalogSubView === 'order_builder'
                      ? 'bg-mecura-neon text-[#0A0A0F] shadow-[0_0_15px_rgba(166,255,0,0.25)]'
                      : 'text-[#8A8A9E] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <CheckCircle className="w-4 h-4" />
                  📦 Montador de Pedidos (Farmácia)
                </button>
                <button
                  type="button"
                  onClick={() => setCatalogSubView('catalog_products')}
                  className={`px-4 py-2.5 rounded-lg text-xs font-extrabold transition-all flex items-center gap-2 cursor-pointer ${
                    catalogSubView === 'catalog_products'
                      ? 'bg-mecura-neon text-[#0A0A0F] shadow-[0_0_15px_rgba(166,255,0,0.25)]'
                      : 'text-[#8A8A9E] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Pill className="w-4 h-4" />
                  💊 Catálogo de Medicamentos
                </button>
              </div>
            </div>

            {catalogSubView === 'order_builder' ? (
              <AdminOrderBuilderView patients={patients} onShowToast={showToast} />
            ) : (
              <>
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={() => handleOpenAddMedicine()} className="bg-mecura-neon text-black font-bold hover:bg-[#b5ff33] shadow-[0_0_15px_rgba(166,255,0,0.15)]">
                      <Plus className="w-4 h-4 mr-2" /> + Adicionar Medicamento
                    </Button>
                    <Button variant="outline" onClick={handleManualSyncCatalog} className="border-mecura-neon/40 text-mecura-neon hover:bg-mecura-neon/10">
                      <RefreshCw className="w-4 h-4 mr-2" /> Sincronizar na Nuvem
                    </Button>
                    <Button variant="outline" onClick={() => {
                      if(window.confirm('Tem certeza? Isso irá restaurar o catálogo do banco de dados oficial (PDF atualizado).')) {
                        setProductCategories(cbdGuideData);
                        showToast('Catálogo restaurado com as bases oficiais!');
                      }
                    }}>
                      <RefreshCw className="w-4 h-4 mr-2" /> Atualizar via Sistema (PDF)
                    </Button>
                    <Button onClick={() => setShowImportMedicineModal(true)}>
                      <BrainCircuit className="w-4 h-4 mr-2" /> Assistente IA (PDF)
                    </Button>
                  </div>
                </div>
                
                {/* Search Bar for Admin Catalog */}
                <div className="bg-[#161622] border border-[#262636] p-4 rounded-2xl flex items-center gap-3">
                  <Search className="w-5 h-5 text-mecura-neon shrink-0" />
                  <input
                    type="text"
                    placeholder="Pesquisar produto por nome, fabricante, concentração ou patologia..."
                    value={medicineSearchTerm}
                    onChange={(e) => setMedicineSearchTerm(e.target.value)}
                    className="bg-transparent border-none text-white text-sm focus:outline-none w-full"
                  />
                  {medicineSearchTerm && (
                    <button 
                      type="button" 
                      onClick={() => setMedicineSearchTerm('')} 
                      className="text-xs text-[#8A8A9E] hover:text-white bg-[#262636] px-2.5 py-1 rounded-lg"
                    >
                      Limpar Busca
                    </button>
                  )}
                </div>

                <div className="space-y-8">
                  {productCategories
                    .map(cat => {
                      const q = (medicineSearchTerm || '').toLowerCase().trim();
                      const filteredProds = cat.products.filter(prod => {
                        if (!q) return true;
                        return (
                          (prod.name || '').toLowerCase().includes(q) ||
                          (prod.manufacturer || '').toLowerCase().includes(q) ||
                          (prod.type || '').toLowerCase().includes(q) ||
                          (prod.description || '').toLowerCase().includes(q) ||
                          (prod.indications || '').toLowerCase().includes(q) ||
                          (prod.concentration || '').toLowerCase().includes(q)
                        );
                      });
                      return { ...cat, products: filteredProds };
                    })
                    .filter(cat => cat.products.length > 0 || !medicineSearchTerm)
                    .map((cat, idx) => (
                    <div key={`admin-med-cat-${cat.id || idx}-${idx}`} className="bg-[#161622] border border-[#262636] p-6 rounded-2xl">
                      <div className="flex justify-between items-center mb-4">
                        <h3 className="text-xl font-bold text-mecura-neon">{cat.title} ({cat.products.length})</h3>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={() => handleOpenAddMedicine(cat.id)}
                          className="text-xs border-mecura-neon/30 text-mecura-neon hover:bg-mecura-neon/10"
                        >
                          <Plus className="w-3.5 h-3.5 mr-1" /> Novo nesta categoria
                        </Button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {cat.products.map((prod, pIdx) => (
                          <div key={`prod-${cat.id}-${prod.name}-${pIdx}`} className="bg-[#0A0A0F] border border-[#262636] p-4 rounded-xl flex flex-col justify-between hover:border-white/20 transition-all">
                            <div>
                              <div className="flex items-start justify-between gap-2 mb-1">
                                <h4 className="font-bold text-white text-base leading-snug">{prod.name}</h4>
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wider shrink-0 ${
                                  (prod.origin || '').toLowerCase().includes('importado')
                                    ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30'
                                    : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                                }`}>
                                  {prod.origin || 'Nacional'}
                                </span>
                              </div>
                              
                              <div className="text-xs text-[#8A8A9E] mb-2 flex items-center gap-1.5 flex-wrap">
                                <span className="font-semibold text-white/90">{prod.manufacturer}</span>
                                <span>•</span>
                                <span>{prod.type}</span>
                              </div>

                              {prod.concentration && (
                                <div className="text-xs text-mecura-neon font-mono mb-1">{prod.concentration}</div>
                              )}

                              {prod.pharmaceuticalForm && (
                                <div className="text-[11px] text-[#8A8A9E]">
                                  {prod.pharmaceuticalForm} {prod.quantity ? `• ${prod.quantity}` : ''}
                                </div>
                              )}

                              {prod.priceBRL ? (
                                <div className="text-emerald-400 text-sm font-bold mt-2">R$ {prod.priceBRL.toFixed(2)}</div>
                              ) : prod.priceUSD ? (
                                <div className="text-cyan-400 text-sm font-bold mt-2">US$ {prod.priceUSD.toFixed(2)} (R$ {(prod.priceUSD * exchangeRate).toFixed(2)})</div>
                              ) : null}

                              {prod.usageInstructions && (
                                <div className="mt-3 p-3 rounded-xl bg-[#12121A] border border-white/5 text-xs">
                                  <span className="text-[10px] text-mecura-neon uppercase font-bold tracking-wider block mb-1">
                                    Posologia Padrão:
                                  </span>
                                  <p className="text-white/80 whitespace-pre-wrap leading-relaxed">{prod.usageInstructions}</p>
                                </div>
                              )}

                              {prod.indications && (
                                <div className="mt-2 text-[11px] text-[#8A8A9E] line-clamp-2">
                                  <strong className="text-white/70">Indicações:</strong> {prod.indications}
                                </div>
                              )}
                            </div>

                            <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-[#262636]">
                              <button 
                                onClick={() => handleOpenEditMedicine(cat.id, prod)} 
                                className="p-1.5 text-xs font-semibold text-white/70 hover:text-mecura-neon flex items-center gap-1 bg-[#161622] border border-white/5 rounded-lg px-2.5 transition-colors"
                              >
                                <Edit2 className="w-3.5 h-3.5"/> Editar
                              </button>
                              <button 
                                onClick={() => {
                                  if (window.confirm(`Tem certeza que deseja remover ${prod.name}?`)) {
                                    deleteProduct(cat.id, prod.name);
                                  }
                                }} 
                                className="p-1.5 text-xs font-semibold text-[#8A8A9E] hover:text-red-400 flex items-center gap-1 bg-[#161622] border border-white/5 rounded-lg px-2.5 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5"/> Excluir
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        
        {activeTab === 'agronomic' && (
          <div className="max-w-5xl mx-auto space-y-6">
            <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
               <FileText className="text-mecura-neon" /> Gerador de Laudo Agronômico (IA)
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
               <div className="space-y-4">
                  <div className="bg-[#161622] p-6 rounded-2xl border border-[#262636]">
                     <h3 className="text-lg font-bold mb-4 text-white">1. Dados do Paciente</h3>
                     <p className="text-sm text-[#8A8A9E] mb-4">Insira o texto ou faça o upload dos PDFs/Imagens do Laudo e Receita.</p>
                     
                     <div className="flex justify-between items-center mb-2">
                        <label className="block text-sm font-bold text-white">Laudo Médico (Histórico Clínico)</label>
                        <button onClick={() => medFileRef.current?.click()} className="flex items-center gap-2 text-xs text-mecura-neon hover:text-white transition-colors">
                            <Paperclip className="w-3 h-3" /> Anexar Arquivo
                        </button>
                        <input type="file" className="hidden" ref={medFileRef} onChange={handleMedFileChange} accept=".pdf,image/*" />
                     </div>
                     {agronomicMedicalFile && (
                        <div className="flex items-center justify-between bg-mecura-neon/10 border border-mecura-neon/30 rounded-xl px-4 py-2 mb-2">
                           <span className="text-xs text-mecura-neon truncate">{agronomicMedicalFile.name}</span>
                           <button onClick={() => setAgronomicMedicalFile(null)} className="text-xs text-[#8A8A9E] hover:text-white">X</button>
                        </div>
                     )}
                     <textarea 
                        value={agronomicMedicalReport}
                        onChange={(e) => setAgronomicMedicalReport(e.target.value)}
                        className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-4 py-3 text-sm text-white focus:border-mecura-neon h-24 resize-none mb-4"
                        placeholder="Ex: Paciente com dor lombar..."
                     />

                     <div className="flex justify-between items-center mb-2">
                         <label className="block text-sm font-bold text-white">Receita Médica</label>
                         <button onClick={() => prescFileRef.current?.click()} className="flex items-center gap-2 text-xs text-purple-400 hover:text-white transition-colors">
                             <Paperclip className="w-3 h-3" /> Anexar Arquivo
                         </button>
                         <input type="file" className="hidden" ref={prescFileRef} onChange={handlePrescFileChange} accept=".pdf,image/*" />
                     </div>
                     {agronomicPrescriptionFile && (
                        <div className="flex items-center justify-between bg-purple-500/10 border border-purple-500/30 rounded-xl px-4 py-2 mb-2">
                           <span className="text-xs text-purple-400 truncate">{agronomicPrescriptionFile.name}</span>
                           <button onClick={() => setAgronomicPrescriptionFile(null)} className="text-xs text-[#8A8A9E] hover:text-white">X</button>
                        </div>
                     )}
                     <textarea 
                        value={agronomicPrescription}
                        onChange={(e) => setAgronomicPrescription(e.target.value)}
                        className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-4 py-3 text-sm text-white focus:border-purple-500 h-24 resize-none mb-6"
                        placeholder="Ex: 1. Óleo Integral THC/CBD 100mg/ml - Tomar 10 gotas..."
                     />
                     
                     <div className="mb-6">
                        <label className="block text-sm font-bold text-white mb-2">Número de plantas desejado (Opcional)</label>
                        <input 
                           type="number" 
                           value={agronomicTargetPlants}
                           onChange={(e) => setAgronomicTargetPlants(e.target.value)}
                           className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-4 py-3 text-sm text-white focus:border-mecura-neon"
                           placeholder="Ex: 30"
                        />
                     </div>
                     
                     <Button 
                        onClick={handleGenerateAgronomic} 
                        disabled={isAgronomicLoading}
                        className="w-full py-4 text-black font-bold text-lg"
                     >
                        {isAgronomicLoading ? 'Gerando Laudo Analítico...' : 'Gerar Parecer Técnico'}
                     </Button>
                  </div>
               </div>

               <div className="bg-[#161622] p-6 rounded-2xl border border-[#262636] flex flex-col">
                  <div className="flex justify-between items-center mb-4">
                     <h3 className="text-lg font-bold text-white">Resultado (Parecer)</h3>
                     {agronomicResult && (
                        <div className="flex gap-4">
                            <button onClick={() => setIsEditingAgronomic(!isEditingAgronomic)} className={`flex items-center gap-2 transition-colors text-sm font-bold ${isEditingAgronomic ? 'text-mecura-neon' : 'text-[#8A8A9E] hover:text-white'}`}>
                               {isEditingAgronomic ? <Check className="w-4 h-4" /> : <Edit3 className="w-4 h-4" />}
                               {isEditingAgronomic ? 'Concluir Edição' : 'Editar Laudo'}
                            </button>
                            <button onClick={handleCopyAgronomic} className="flex items-center gap-2 text-[#8A8A9E] hover:text-white transition-colors text-sm font-bold">
                               Copiar HTML
                            </button>
                            <button onClick={handleDownloadPDF} className="flex items-center gap-2 text-mecura-neon hover:text-white transition-colors text-sm font-bold">
                               <Download className="w-4 h-4" /> Baixar PDF
                            </button>
                        </div>
                     )}
                  </div>
                  <div className="flex-1 bg-[#0A0A0F] border border-[#262636] rounded-xl p-4 overflow-y-auto">
                     {isAgronomicLoading ? (
                        <div className="h-full flex flex-col items-center justify-center text-[#8A8A9E] space-y-4">
                           <BrainCircuit className="w-12 h-12 animate-pulse text-mecura-neon" />
                           <p>A IA está calculando as dosagens e projetando o cultivo...</p>
                        </div>
                     ) : agronomicResult ? (
                        <div className="bg-[#FFFFFF] p-6 rounded-xl overflow-x-auto relative text-[#000000]">
                           <div contentEditable={isEditingAgronomic} suppressContentEditableWarning={true} onBlur={(e) => setAgronomicResult(e.currentTarget.innerHTML)} dangerouslySetInnerHTML={{ __html: agronomicResult.replace(/```html/g, "").replace(/```/g, "") }} id="agronomic-report-container" className={`text-[#000000] bg-[#FFFFFF] p-4 rounded outline-none transition-all ${isEditingAgronomic ? 'ring-4 ring-mecura-neon/50' : ''}`} />
                        </div>
                     ) : (
                        <div className="h-full flex flex-col items-center justify-center text-[#8A8A9E]">
                           <FileText className="w-8 h-8 mb-2 opacity-50" />
                           <p className="text-center text-sm">O laudo gerado aparecerá aqui.<br/>Preencha os dados e clique em "Gerar".</p>
                        </div>
                     )}
                  </div>
               </div>
            </div>
          </div>
        )}
        {activeTab === 'coupons' && (
          <AdminCouponsAnalyticsView
            coupons={coupons}
            resolveCouponUsers={resolveCouponUsers}
            buildShareableCouponUrl={buildShareableCouponUrl}
            shareDomain={shareDomain}
            setShareDomain={setShareDomain}
            sharePathPrefix={sharePathPrefix}
            handleSaveShareDomain={handleSaveShareDomain}
            handleDownloadQrCodePng={handleDownloadQrCodePng}
            handleDownloadQrCodeBrandedCard={handleDownloadQrCodeBrandedCard}
            handleRefreshCoupons={handleRefreshCoupons}
            isRefreshingCoupons={isRefreshingCoupons}
            handleOpenCreateCoupon={handleOpenCreateCoupon}
            handleOpenEditCoupon={handleOpenEditCoupon}
            updateCoupon={updateCoupon}
            deleteCoupon={deleteCoupon}
            setCouponCommissionPaid={setCouponCommissionPaid}
            setMultipleCouponCommissionsPaid={setMultipleCouponCommissionsPaid}
            couponLinkDestMap={couponLinkDestMap}
            setCouponLinkDestMap={setCouponLinkDestMap}
            showToast={showToast}
          />
        )}

        {activeTab === 'soucannabis' && (
          <div className="max-w-5xl mx-auto">
            <SouCannabisAssociatesView mode="admin" patients={patients} />
          </div>
        )}

        {activeTab === 'notifications' && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold">Notificações Push</h2>
              <Button onClick={() => setShowSendNotification(true)}>
                <Send className="w-4 h-4 mr-2" /> Nova Notificação
              </Button>
            </div>
            <div className="space-y-4">
              {notifications.map((notification, idx) => (
                <div key={`admin-notif-${notification.id || idx}-${idx}`} className="bg-[#161622] border border-[#262636] rounded-2xl p-6 relative group">
                  <button onClick={() => handleDeleteNotification(notification.id)} className="absolute top-4 right-4 text-[#8A8A9E] hover:text-red-400 opacity-0 group-hover:opacity-100">
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <div className="text-xs text-[#8A8A9E] mb-2">{new Date(notification.date).toLocaleString('pt-BR')}</div>
                  <h3 className="font-bold text-lg mb-2">{notification.title}</h3>
                  <p className="text-[#A0A0B0]">{notification.message}</p>
                </div>
              ))}
              {notifications.length === 0 && <div className="text-center p-8 text-[#8A8A9E]">Nenhuma notificação.</div>}
            </div>
          </div>
        )}

        {activeTab === 'chat_doctor' && (
          <div className="max-w-4xl mx-auto space-y-6">
            <h2 className="text-2xl font-bold mb-6">Chat com Médico</h2>
            <div className="bg-[#161622] border border-[#262636] rounded-2xl p-8 text-center">
              <MessageSquare className="w-12 h-12 text-[#8A8A9E] mx-auto mb-4" />
              <h3 className="text-xl font-bold text-white mb-2">Canal de Comunicação com Médicos</h3>
              <p className="text-[#8A8A9E] mb-6">Selecione um médico parceiro para iniciar uma conversa.</p>
              
              <div className="grid grid-cols-1 gap-4 text-left">
                {doctors.map((doc, idx) => (
                  <div key={`admin-doc-${doc.id || idx}-${idx}`} className="bg-[#0A0A0F] border border-[#262636] p-4 rounded-xl flex items-center justify-between">
                    <div>
                      <div className="font-bold text-white">{doc.name}</div>
                      <div className="text-sm text-[#8A8A9E]">CRM: {doc.crm}</div>
                    </div>
                    <Button variant="outline" size="sm">Mensagem</Button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        
        {activeTab === 'password_requests' && (
          <div className="max-w-4xl mx-auto space-y-6">
            <h2 className="text-2xl font-bold mb-6">Solicitações de Troca de Senha</h2>
            
            {passwordRequests.length === 0 ? (
              <div className="text-center p-12 bg-[#161622] rounded-2xl border border-[#262636]">
                <Key className="w-12 h-12 text-[#8A8A9E] mx-auto mb-4 opacity-50" />
                <p className="text-[#8A8A9E]">Nenhuma solicitação de troca de senha no momento.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {passwordRequests.map((req, idx) => (
                  <div key={`pwd-req-${req.id || idx}-${idx}`} className="bg-[#161622] border border-yellow-500/30 rounded-2xl p-6 flex flex-col md:flex-row gap-4 justify-between">
                    <div className="flex-1">
                      <div className="font-bold text-lg text-white">Esqueci a Senha</div>
                      <div className="text-sm text-[#8A8A9E] mb-2">{req.email || "Sem e-mail"}</div>
                      <div className="text-sm text-yellow-500/80 mt-1 mb-2 bg-yellow-500/10 p-3 rounded-lg border border-yellow-500/20">{req.message}</div>
                      <div className="text-xs text-[#8A8A9E]">Solicitado em: {req.createdAt ? new Date(req.createdAt.seconds * 1000).toLocaleString('pt-BR') : 'Agora'}</div>
                    </div>
                    <div className="flex flex-col gap-2 min-w-[200px]">
                      <Button onClick={() => {
                        const targetPatient = patients.find(p => p.email?.toLowerCase() === req.email?.toLowerCase());
                        if (targetPatient) {
                          setShowEditPatientPassword(targetPatient.id);
                        } else {
                          setSupportToastMessage('Paciente não encontrado com este e-mail na base!');
                          setShowSupportToast(true);
                          setTimeout(() => setShowSupportToast(false), 3000);
                        }
                      }} className="bg-yellow-500 text-black hover:bg-yellow-600 font-bold w-full"><Key className="w-4 h-4 mr-2" /> Enviar Redefinição</Button>
                      
                      <Button onClick={() => {
                        const targetPatient = patients.find(p => p.email?.toLowerCase() === req.email?.toLowerCase());
                        const phone = targetPatient?.phone ? `55${targetPatient.phone.replace(/\D/g, '')}` : '5566996280883';
                        window.open(`https://wa.me/${phone}?text=Olá! Vimos que você solicitou a recuperação de senha na Mecura. Acabamos de enviar um link oficial de redefinição para o seu e-mail cadastrado. Por favor, verifique sua caixa de entrada e siga as instruções.`, '_blank');
                      }} className="bg-[#25D366] text-white hover:bg-[#20b858] w-full"><MessageCircle className="w-4 h-4 mr-2" /> Enviar no WhatsApp</Button>
                      
                      <Button variant="outline" onClick={async () => await updateDoc(doc(db, 'support_requests', req.id), { status: 'resolved' })} className="w-full">Marcar Resolvido</Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'legal' && (
          <div className="max-w-5xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-white flex items-center gap-3">
                  <Scale className="w-7 h-7 text-mecura-neon" />
                  <span>Jurídico, LGPD & Compliance Institucional</span>
                </h2>
                <p className="text-sm text-[#8A8A9E] mt-1">
                  Diretrizes regulatórias, parecer jurídico de compliance do Dr. Max Warner Santos Souza (Advogado Jurídico) e conformidade com a LGPD.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button 
                  onClick={() => window.open('/legal', '_blank')}
                  className="bg-mecura-neon text-black hover:bg-[#8fe000] font-bold text-xs"
                >
                  <Building2 className="w-4 h-4 mr-1.5" />
                  Ver Página Pública (/legal)
                </Button>
              </div>
            </div>

            {/* Corporate Box */}
            <div className="bg-[#161622] border border-mecura-neon/30 rounded-2xl p-6 relative overflow-hidden shadow-xl">
              <div className="absolute top-0 right-0 w-48 h-48 bg-mecura-neon/10 blur-[50px] rounded-full pointer-events-none" />
              
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-6 relative z-10">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-mecura-neon/15 border border-mecura-neon/30 flex items-center justify-center shrink-0">
                    <Building2 className="w-7 h-7 text-mecura-neon" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-mecura-neon uppercase tracking-wider bg-mecura-neon/10 px-2 py-0.5 rounded-full border border-mecura-neon/20">
                      Entidade Oficial
                    </span>
                    <h3 className="text-xl font-bold text-white mt-1">
                      {INSTITUTIONAL_INFO.companyName}
                    </h3>
                    <p className="text-xs text-[#8A8A9E]">
                      {INSTITUTIONAL_INFO.tradingName}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 bg-[#12121A] px-4 py-2.5 rounded-xl border border-white/10">
                  <div>
                    <span className="text-[10px] text-[#8A8A9E] block">Cadastro Nacional (CNPJ)</span>
                    <span className="text-sm font-mono font-bold text-white">{INSTITUTIONAL_INFO.cnpj}</span>
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(INSTITUTIONAL_INFO.cnpj);
                      setSupportToastMessage('CNPJ copiado com sucesso!');
                      setShowSupportToast(true);
                      setTimeout(() => setShowSupportToast(false), 2500);
                    }}
                    className="ml-2 p-2 hover:bg-white/10 rounded-lg text-mecura-neon transition-colors"
                    title="Copiar CNPJ"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs relative z-10">
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/5">
                  <span className="text-[#8A8A9E] block text-[10px] uppercase font-bold">Advogado Parecerista (Compliance)</span>
                  <strong className="text-white text-sm block mt-0.5">{INSTITUTIONAL_INFO.lawyerName}</strong>
                  <span className="text-mecura-neon font-semibold">{INSTITUTIONAL_INFO.lawyerOab}</span>
                </div>

                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/5">
                  <span className="text-[#8A8A9E] block text-[10px] uppercase font-bold">Encarregado LGPD (DPO)</span>
                  <strong className="text-white text-sm block mt-0.5">{INSTITUTIONAL_INFO.dpoName}</strong>
                  <span className="text-[#8A8A9E]">{INSTITUTIONAL_INFO.dpoEmail}</span>
                </div>

                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/5">
                  <span className="text-[#8A8A9E] block text-[10px] uppercase font-bold">Atendimento Oficial</span>
                  <strong className="text-white text-sm block mt-0.5">{INSTITUTIONAL_INFO.supportPhone}</strong>
                  <span className="text-emerald-400">WhatsApp Oficial</span>
                </div>
              </div>
            </div>

            {/* Legal Pillars */}
            <div className="space-y-4">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-mecura-neon" />
                <span>Pilares do Parecer Técnico-Jurídico de Resguardo</span>
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {LEGAL_OPINION_DATA.pillars.map((pillar, idx) => (
                  <div key={`${pillar.id || 'pil'}-${idx}`} className="p-5 rounded-2xl bg-[#161622] border border-white/5 hover:border-mecura-neon/20 transition-all space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-white">{pillar.title}</h4>
                      {pillar.badge && (
                        <span className="text-[9px] font-bold uppercase text-mecura-neon bg-mecura-neon/10 px-2 py-0.5 rounded border border-mecura-neon/20 shrink-0">
                          {pillar.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#8A8A9E] leading-relaxed">
                      {pillar.summary}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* LGPD Compliance Section */}
            <div className="p-6 rounded-2xl bg-[#161622] border border-blue-500/20 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {PRIVACY_POLICY_LGPD_DATA.title}
                  </h3>
                  <p className="text-xs text-blue-400">
                    {PRIVACY_POLICY_LGPD_DATA.law} • Base Legal Art. 11, II, "f" (Tutela da Saúde)
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-[#8A8A9E]">
                <div className="p-3 bg-[#12121A] rounded-xl border border-white/5">
                  <strong className="text-white block mb-1">Criptografia & Sigilo</strong>
                  Criptografia em trânsito e repouso, acesso restrito e segredo médico inviolável.
                </div>
                <div className="p-3 bg-[#12121A] rounded-xl border border-white/5">
                  <strong className="text-white block mb-1">Direitos dos Titulares</strong>
                  Acesso facilitado, correção, exclusão e portabilidade de dados clínicos.
                </div>
                <div className="p-3 bg-[#12121A] rounded-xl border border-white/5">
                  <strong className="text-white block mb-1">Atendimento ao Paciente</strong>
                  Canal direto de DPO para qualquer solicitação pelo e-mail e WhatsApp.
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'chat_patient' && (
          <div className="max-w-4xl mx-auto space-y-6">
            <h2 className="text-2xl font-bold mb-6">Solicitações de Suporte (Humanos)</h2>
            {supportRequests.length === 0 ? (
              <div className="bg-[#161622] border border-[#262636] rounded-2xl p-8 text-center text-[#8A8A9E]">Nenhuma solicitação pendente.</div>
            ) : (
              <div className="space-y-4">
                {supportRequests.map((req, idx) => (
                  <div key={`support-req-${req.id || idx}-${idx}`} className="bg-[#161622] border border-[#262636] rounded-2xl p-6 flex justify-between">
                    <div className="flex-1 mr-4">
                      <div className="font-bold text-lg">{req.userName}</div>
                      <div className="text-sm text-[#8A8A9E]">{req.email || "Sem e-mail"}</div>
                      {req.message && <div className="text-sm text-white mt-2 bg-[#0A0A0F] p-3 rounded-lg border border-[#262636]">{req.message}</div>}
                      <div className="text-xs text-[#8A8A9E] mt-2">Solicitado em: {req.createdAt ? new Date(req.createdAt.seconds * 1000).toLocaleString('pt-BR') : 'Agora'}</div>
                    </div>
                    <div className="flex gap-3">
                      <Button onClick={() => {
                          const phone = req.phone ? `55${req.phone.replace(/\D/g, '')}` : '5566996280883';
                          window.open(`https://wa.me/${phone}?text=Olá ${encodeURIComponent(req.userName)}, recebemos sua solicitação na Mecura.`, '_blank')
                        }} className="bg-[#25D366] text-white hover:bg-[#20b858]">Chamar no WhatsApp</Button>
                      <Button variant="outline" onClick={async () => await updateDoc(doc(db, 'support_requests', req.id), { status: 'resolved' })}>Resolvido</Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add / Edit Medicine Modal */}
      {(showAddMedicineModal || showEditMedicineModal) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-black/75 backdrop-blur-sm" 
            onClick={() => {
              setShowAddMedicineModal(false);
              setShowEditMedicineModal(false);
              setMedicineToEdit(null);
            }} 
          />
          <div className="relative w-full max-w-2xl bg-[#12121A] border border-white/10 rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
            <div className="flex items-center justify-between p-5 border-b border-white/10 bg-[#161622]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-mecura-neon/10 border border-mecura-neon/30 flex items-center justify-center text-mecura-neon">
                  <Pill className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-lg">
                    {showEditMedicineModal ? 'Editar Medicamento' : 'Novo Medicamento no Catálogo'}
                  </h3>
                  <p className="text-xs text-[#8A8A9E]">
                    Disponibilize para o médico prescrever e configure a posologia padrão
                  </p>
                </div>
              </div>
              <button 
                onClick={() => {
                  setShowAddMedicineModal(false);
                  setShowEditMedicineModal(false);
                  setMedicineToEdit(null);
                }} 
                className="text-[#8A8A9E] hover:text-white p-1.5 rounded-lg hover:bg-white/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar bg-[#0A0A0F]">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-mecura-pearl uppercase block mb-1.5">
                    Nome Completo do Medicamento *
                  </label>
                  <input
                    type="text"
                    value={newMedicine.name}
                    onChange={(e) => setNewMedicine(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Ex: Broad SPECTRUM CBD, CBN 1065mg —————- 15ml"
                    className="w-full bg-[#161622] border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-mecura-neon"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-mecura-pearl uppercase block mb-1.5">
                    Categoria no Sistema
                  </label>
                  <select
                    value={newMedicine.categoryId}
                    onChange={(e) => setNewMedicine(prev => ({ ...prev, categoryId: e.target.value }))}
                    className="w-full bg-[#161622] border border-white/10 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-mecura-neon cursor-pointer"
                  >
                    {productCategories.map((cat, cIdx) => (
                      <option key={`med-cat-opt-${cat.id}-${cIdx}`} value={cat.id} className="bg-[#12121A] text-white">
                        {cat.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-mecura-pearl uppercase block mb-1.5">
                    Fabricante / Associação *
                  </label>
                  <input
                    type="text"
                    value={newMedicine.manufacturer}
                    onChange={(e) => setNewMedicine(prev => ({ ...prev, manufacturer: e.target.value }))}
                    placeholder="Ex: Associação Nacional ou Flowermed"
                    className="w-full bg-[#161622] border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-mecura-neon"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-mecura-pearl uppercase block mb-1.5">
                    Origem
                  </label>
                  <select
                    value={newMedicine.origin}
                    onChange={(e) => setNewMedicine(prev => ({ ...prev, origin: e.target.value }))}
                    className="w-full bg-[#161622] border border-white/10 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-mecura-neon cursor-pointer"
                  >
                    <option value="Nacional" className="bg-[#12121A]">Nacional (Associação Brasileira)</option>
                    <option value="Importado" className="bg-[#12121A]">Importado (EUA / RDC 660)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-mecura-pearl uppercase block mb-1.5">
                    Preço de Referência (R$)
                  </label>
                  <input
                    type="number"
                    value={newMedicine.priceBRL}
                    onChange={(e) => setNewMedicine(prev => ({ ...prev, priceBRL: e.target.value }))}
                    placeholder="210"
                    className="w-full bg-[#161622] border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-mecura-neon font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-mecura-pearl uppercase block mb-1.5">
                    Tipo de Formulação
                  </label>
                  <input
                    type="text"
                    value={newMedicine.type}
                    onChange={(e) => setNewMedicine(prev => ({ ...prev, type: e.target.value }))}
                    placeholder="Ex: Óleo Broad Spectrum CBD + CBN (0% THC)"
                    className="w-full bg-[#161622] border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-mecura-neon"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-mecura-pearl uppercase block mb-1.5">
                    Concentração & Volume
                  </label>
                  <input
                    type="text"
                    value={newMedicine.concentration}
                    onChange={(e) => setNewMedicine(prev => ({ ...prev, concentration: e.target.value }))}
                    placeholder="Ex: CBD + CBN 1065mg (71 mg/mL) • Frasco de 15 mL"
                    className="w-full bg-[#161622] border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-mecura-neon"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-mecura-pearl uppercase block mb-1.5">
                    Forma Farmacêutica
                  </label>
                  <input
                    type="text"
                    value={newMedicine.pharmaceuticalForm}
                    onChange={(e) => setNewMedicine(prev => ({ ...prev, pharmaceuticalForm: e.target.value }))}
                    placeholder="Ex: Solução Oleosa Sublingual (Gotas)"
                    className="w-full bg-[#161622] border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-mecura-neon"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-mecura-pearl uppercase block mb-1.5">
                    Quantidade / Frasco
                  </label>
                  <input
                    type="text"
                    value={newMedicine.quantity}
                    onChange={(e) => setNewMedicine(prev => ({ ...prev, quantity: e.target.value }))}
                    placeholder="Ex: 01 Frasco de 15 mL"
                    className="w-full bg-[#161622] border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-mecura-neon"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-mecura-neon uppercase block mb-1.5 flex items-center justify-between">
                    <span>Posologia Padrão Recomendada (Orientações de Uso) *</span>
                    <span className="text-[10px] text-mecura-silver lowercase">auto-preenchida para o médico</span>
                  </label>
                  <textarea
                    rows={4}
                    value={newMedicine.usageInstructions}
                    onChange={(e) => setNewMedicine(prev => ({ ...prev, usageInstructions: e.target.value }))}
                    placeholder="Pingar 2 gotas pela manhã e 4 a noite.&#10;- Aumentar 1 gota a cada 7 dias, sendo máximo de 10 gotas por dose.&#10;- Se obtiver melhora dos sintomas em doses mínimas não a necessidade de chegar em dose máxima."
                    className="w-full bg-[#161622] border border-mecura-neon/30 focus:border-mecura-neon rounded-xl p-3 text-white text-sm focus:outline-none leading-relaxed font-sans"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-mecura-pearl uppercase block mb-1.5">
                    Indicações Clínicas
                  </label>
                  <input
                    type="text"
                    value={newMedicine.indications}
                    onChange={(e) => setNewMedicine(prev => ({ ...prev, indications: e.target.value }))}
                    placeholder="Insônia, Distúrbios do Sono, Ansiedade, Estresse Crônico, Agitação Noturna..."
                    className="w-full bg-[#161622] border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-mecura-neon"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-mecura-pearl uppercase block mb-1.5">
                    Descrição Detalhada / Princípio Ativo
                  </label>
                  <textarea
                    rows={2}
                    value={newMedicine.description}
                    onChange={(e) => setNewMedicine(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Extrato Broad Spectrum combinando Canabidiol (CBD) e Canabinol (CBN) totalizando 1065mg em frasco de 15ml, 0% THC..."
                    className="w-full bg-[#161622] border border-white/10 rounded-xl p-3 text-white text-sm focus:outline-none focus:border-mecura-neon leading-relaxed"
                  />
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-white/10 bg-[#161622] flex justify-end gap-3">
              <Button 
                variant="outline" 
                onClick={() => {
                  setShowAddMedicineModal(false);
                  setShowEditMedicineModal(false);
                  setMedicineToEdit(null);
                }}
              >
                Cancelar
              </Button>
              <Button 
                onClick={handleSaveMedicine} 
                disabled={!newMedicine.name.trim()}
                className="bg-mecura-neon text-black font-bold hover:bg-[#b5ff33] disabled:opacity-50"
              >
                <Check className="w-4 h-4 mr-1.5" /> {showEditMedicineModal ? 'Salvar Alterações' : 'Salvar no Catálogo'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* AI Chat Modal */}
      {showImportMedicineModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowImportMedicineModal(false)} />
            <div className="relative w-full max-w-2xl bg-[#12121A] border border-white/10 rounded-2xl shadow-2xl flex flex-col h-[80vh] max-h-[800px] overflow-hidden">
              <div className="flex items-center justify-between p-4 border-b border-white/10 bg-[#161622]">
                  <div className="flex items-center gap-3">
                      <BrainCircuit className="w-6 h-6 text-mecura-neon" />
                      <div>
                          <h3 className="font-bold text-white leading-none">Assistente Mecura AI</h3>
                          <p className="text-xs text-[#8A8A9E] mt-1">Gerenciador de Catálogo</p>
                      </div>
                  </div>
                  <button onClick={() => setShowImportMedicineModal(false)} className="text-[#8A8A9E] hover:text-white"><X className="w-5 h-5" /></button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar bg-[#0A0A0F]">
                  {aiChatHistory.map((msg, i) => (
                      <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${msg.role === 'user' ? 'bg-[#262636]' : 'bg-mecura-neon/10'}`}>
                              {msg.role === 'user' ? <User className="w-4 h-4 text-white" /> : <Bot className="w-4 h-4 text-mecura-neon" />}
                          </div>
                          <div className={`max-w-[80%] rounded-2xl p-4 ${msg.role === 'user' ? 'bg-[#262636] text-white rounded-tr-none' : 'bg-[#161622] text-white border border-white/5 rounded-tl-none'}`}>
                              <p className="text-sm whitespace-pre-wrap">{msg.text}</p>
                              {msg.file && (
                                  <div className="mt-3 p-2 bg-black/20 rounded-lg flex items-center gap-2 border border-white/5">
                                      <Paperclip className="w-4 h-4 text-mecura-neon" />
                                      <span className="text-xs text-[#8A8A9E] truncate">{msg.file.name}</span>
                                  </div>
                              )}
                          </div>
                      </div>
                  ))}
                  {isAiLoading && (
                      <div className="flex gap-3">
                          <div className="w-8 h-8 rounded-full bg-mecura-neon/10 flex items-center justify-center flex-shrink-0"><Bot className="w-4 h-4 text-mecura-neon" /></div>
                          <div className="bg-[#161622] border border-white/5 rounded-2xl rounded-tl-none p-4 flex gap-2">
                              <div className="w-2 h-2 rounded-full bg-mecura-neon animate-bounce" /><div className="w-2 h-2 rounded-full bg-mecura-neon animate-bounce" style={{animationDelay: '0.1s'}} /><div className="w-2 h-2 rounded-full bg-mecura-neon animate-bounce" style={{animationDelay: '0.2s'}} />
                          </div>
                      </div>
                  )}
              </div>
              <div className="p-4 bg-[#161622] border-t border-white/10">
                  {selectedAiFile && (
                      <div className="mb-3 inline-flex items-center gap-2 bg-[#262636] px-3 py-1.5 rounded-full border border-white/10">
                          <Paperclip className="w-3.5 h-3.5 text-mecura-neon" />
                          <span className="text-xs text-[#8A8A9E] max-w-[200px] truncate">{selectedAiFile.name}</span>
                          <button onClick={() => setSelectedAiFile(null)} className="text-[#8A8A9E] hover:text-white ml-1"><X className="w-3.5 h-3.5" /></button>
                      </div>
                  )}
                  <div className="flex gap-2">
                      <input type="file" ref={fileInputRef} onChange={handleAiFileSelect} className="hidden" accept=".pdf,.txt,.csv,.png,.jpg,.jpeg" />
                      <button onClick={() => fileInputRef.current?.click()} className="p-3 bg-[#262636] hover:bg-[#363646] text-[#8A8A9E] hover:text-white rounded-xl"><Paperclip className="w-5 h-5" /></button>
                      <input type="text" value={aiInputText} onChange={(e) => setAiInputText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSendAiMessage()} placeholder="Digite o que deseja fazer com o catálogo..." className="flex-1 bg-[#0A0A0F] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-mecura-neon text-sm" disabled={isAiLoading} />
                      <button onClick={handleSendAiMessage} disabled={isAiLoading || (!aiInputText.trim() && !selectedAiFile)} className="p-3 bg-mecura-neon text-black rounded-xl hover:opacity-90 disabled:opacity-50 transition-colors"><Send className="w-5 h-5" /></button>
                  </div>
              </div>
            </div>
          </div>
      )}

      {/* Basic Modals */}

      {/* Modal Escolha de Fila (Médico, Psicólogo ou Ambas) */}
      {sendToQueueModalPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-fadeIn">
          <div className="bg-[#12121A] border border-white/10 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-5 text-white">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-purple-300">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">Encaminhar para Fila</h3>
                  <p className="text-xs text-mecura-silver">
                    Paciente: <span className="font-semibold text-white">{sendToQueueModalPatient.name || sendToQueueModalPatient.patientName || 'Paciente'}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSendToQueueModalPatient(null)}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-mecura-silver hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-mecura-silver leading-relaxed">
              Selecione para qual profissional ou especialidade deseja direcionar o atendimento deste paciente:
            </p>

            <div className="space-y-2.5">
              {/* Opção 1: Fila do Médico */}
              <button
                type="button"
                onClick={() => {
                  forceSendToQueue(sendToQueueModalPatient, 'doctor');
                  setSendToQueueModalPatient(null);
                }}
                className="w-full p-4 rounded-2xl bg-[#161622] hover:bg-mecura-neon/10 border border-white/10 hover:border-mecura-neon/50 text-left transition-all group flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-mecura-neon/15 border border-mecura-neon/30 flex items-center justify-center text-mecura-neon font-bold text-lg group-hover:scale-105 transition-transform">
                    🩺
                  </div>
                  <div>
                    <h4 className="font-bold text-xs text-white group-hover:text-mecura-neon transition-colors">
                      Fila do Médico
                    </h4>
                    <p className="text-[11px] text-mecura-silver">
                      Dr. Guilherme Taveira Dias (CRM 17259)
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-mecura-neon/20 text-mecura-neon border border-mecura-neon/30">
                  Enviar →
                </span>
              </button>

              {/* Opção 2: Fila do Psicólogo */}
              <button
                type="button"
                onClick={() => {
                  forceSendToQueue(sendToQueueModalPatient, 'psychologist');
                  setSendToQueueModalPatient(null);
                }}
                className="w-full p-4 rounded-2xl bg-[#161622] hover:bg-purple-500/10 border border-white/10 hover:border-purple-500/50 text-left transition-all group flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-purple-300 font-bold text-lg group-hover:scale-105 transition-transform">
                    🧠
                  </div>
                  <div>
                    <h4 className="font-bold text-xs text-white group-hover:text-purple-300 transition-colors">
                      Fila do Psicólogo
                    </h4>
                    <p className="text-[11px] text-mecura-silver">
                      Marco Antônio Boastik (CRP 08/49215)
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  Enviar →
                </span>
              </button>

              {/* Opção 3: Ambas as Filas (Completo) */}
              <button
                type="button"
                onClick={() => {
                  forceSendToQueue(sendToQueueModalPatient, 'complete');
                  setSendToQueueModalPatient(null);
                }}
                className="w-full p-4 rounded-2xl bg-[#161622] hover:bg-amber-500/10 border border-white/10 hover:border-amber-500/50 text-left transition-all group flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-300 font-bold text-lg group-hover:scale-105 transition-transform">
                    ⭐
                  </div>
                  <div>
                    <h4 className="font-bold text-xs text-white group-hover:text-amber-300 transition-colors">
                      Ambas as Filas (Médico + Psicólogo)
                    </h4>
                    <p className="text-[11px] text-mecura-silver">
                      Plano Completo 360° com ambos os especialistas
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  Enviar →
                </span>
              </button>
            </div>

            <div className="pt-2 border-t border-white/10 flex justify-end">
              <button
                type="button"
                onClick={() => setSendToQueueModalPatient(null)}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-mecura-silver text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {deletePatientConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
          <div className="bg-[#161622] border border-red-500/30 rounded-3xl p-6 w-full max-w-md text-center">
            <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <h3 className="text-xl font-bold mb-2">Excluir Paciente?</h3>
            <p className="text-[#8A8A9E] mb-6 text-sm">Esta ação removerá o perfil do paciente. Essa ação não pode ser desfeita.</p>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setDeletePatientConfirm(null)}>Cancelar</Button>
              <Button className="flex-1 bg-red-600 hover:bg-red-700 text-white" onClick={handleDeletePatient}>Excluir</Button>
            </div>
          </div>
        </div>
      )}

      {showEditPatientPassword && (() => {
        const targetPatient = patients.find(p => p.id === showEditPatientPassword);
        const pCpf = targetPatient?.cpf || targetPatient?.answers?.cpf || '';
        const cpfDigits = pCpf.replace(/\D/g, '');
        const last4 = cpfDigits.length >= 4 ? cpfDigits.slice(-4) : 'N/A';

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
            <div className="bg-[#161622] border border-[#262636] rounded-3xl p-6 w-full max-w-md">
              <h3 className="text-xl font-bold mb-2 text-white">Gerenciar Senha do Paciente</h3>
              <p className="text-xs text-[#8A8A9E] mb-4">
                Paciente: <b className="text-white">{targetPatient?.name || 'Paciente'}</b> ({targetPatient?.email || 'Sem e-mail'})
              </p>

              <div className="p-3 bg-[#1F1F2E] border border-[#2D2D42] rounded-xl mb-4 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#8A8A9E]">CPF Cadastrado:</span>
                  <span className="font-mono text-white">{pCpf || 'Não informado'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8A8A9E]">Últimos 4 dígitos para validação:</span>
                  <span className="font-mono font-bold text-mecura-neon">***.***.XX{last4.slice(0, 2)}-{last4.slice(2, 4)} ({last4})</span>
                </div>
              </div>

              <div className="space-y-3 mb-5">
                <label className="text-xs font-semibold text-[#8A8A9E] block">
                  Definir Nova Senha Manualmente:
                </label>
                <input
                  type="text"
                  placeholder="Digite a nova senha (mínimo 6 dígitos)"
                  value={newPatientPassword}
                  onChange={(e) => setNewPatientPassword(e.target.value)}
                  className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-4 py-2.5 text-white text-sm focus:border-mecura-neon focus:outline-none"
                />
                <Button 
                  className="w-full bg-mecura-neon text-black font-bold hover:bg-[#b5ff33] text-sm"
                  onClick={handleDirectUpdatePatientPassword}
                  disabled={!newPatientPassword || newPatientPassword.length < 6}
                >
                  Salvar Nova Senha do Paciente
                </Button>
              </div>

              <div className="border-t border-[#262636] pt-4 mb-4">
                <p className="text-xs text-[#8A8A9E] mb-3">
                  Ou se preferir, envie o link oficial do Firebase para o e-mail do paciente:
                </p>
                <Button 
                  variant="outline" 
                  className="w-full border-yellow-500/40 text-yellow-400 hover:bg-yellow-500/10 text-xs" 
                  onClick={handleUpdatePatientPassword}
                >
                  Enviar Link de Redefinição por E-mail
                </Button>
              </div>

              <div className="flex justify-end">
                <Button variant="outline" className="w-full" onClick={() => { setShowEditPatientPassword(null); setNewPatientPassword(''); }}>
                  Fechar
                </Button>
              </div>
            </div>
          </div>
        );
      })()}

      {showAddDoctor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
          <div className="bg-[#161622] border border-[#262636] rounded-3xl p-6 w-full max-w-md">
            <h3 className="text-xl font-bold mb-4">Novo Médico</h3>
            <div className="space-y-4">
              <input type="text" placeholder="Nome" value={doctorForm.name} onChange={e => setDoctorForm({...doctorForm, name: e.target.value})} className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-4 py-2" />
              <input type="text" placeholder="CRM" value={doctorForm.crm} onChange={e => setDoctorForm({...doctorForm, crm: e.target.value})} className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-4 py-2" />
              <input type="email" placeholder="Email" value={doctorForm.email} onChange={e => setDoctorForm({...doctorForm, email: e.target.value})} className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-4 py-2" />
              <input type="password" placeholder="Senha" value={doctorForm.password} onChange={e => setDoctorForm({...doctorForm, password: e.target.value})} className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-4 py-2" />
              <div className="flex gap-3">
                <Button variant="outline" className="flex-1" onClick={() => setShowAddDoctor(false)}>Cancelar</Button>
                <Button className="flex-1" onClick={handleAddDoctor}>Salvar</Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showEditPassword && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
          <div className="bg-[#161622] border border-[#262636] rounded-3xl p-6 w-full max-w-md">
            <h3 className="text-xl font-bold mb-4">Nova Senha</h3>
            <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-4 py-2 mb-4" />
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setShowEditPassword(null)}>Cancelar</Button>
              <Button className="flex-1" onClick={handleUpdatePassword}>Salvar</Button>
            </div>
          </div>
        </div>
      )}

      {showAddCoupon && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 overflow-y-auto">
          <div className="bg-[#161622] border border-[#262636] rounded-3xl p-6 w-full max-w-lg my-8">
            <h3 className="text-xl font-bold mb-1 text-white">
              {editingCouponId ? 'Editar Cupom, Link & Comissão' : 'Criar Novo Cupom + Link Rastreável'}
            </h3>
            <p className="text-xs text-[#8A8A9E] mb-4">
              Configure o código, o responsável pela divulgação e a porcentagem de comissão sobre cada venda realizada.
            </p>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
              <div>
                <label className="text-xs text-[#8A8A9E] mb-1 block">Código do Cupom (ex: BARATAO)</label>
                <input 
                  type="text" 
                  placeholder="Ex: BARATAO" 
                  value={couponForm.code} 
                  onChange={e => setCouponForm({...couponForm, code: e.target.value.toUpperCase().replace(/\s+/g, '')})} 
                  className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-4 py-2 text-white uppercase font-bold tracking-wider" 
                />
              </div>
              <div>
                <label className="text-xs text-[#8A8A9E] mb-1 block">Desconto p/ Paciente (%)</label>
                <input 
                  type="number" 
                  placeholder="Ex: 10" 
                  min="1" 
                  max="100" 
                  value={couponForm.discount} 
                  onChange={e => setCouponForm({...couponForm, discount: Number(e.target.value)})} 
                  className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-4 py-2 text-white font-semibold" 
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
              <div>
                <label className="text-xs text-[#8A8A9E] mb-1 block">Nome do Responsável / Parceiro</label>
                <input 
                  type="text" 
                  placeholder="Ex: João Afiliado / Influencer" 
                  value={couponForm.affiliateName} 
                  onChange={e => setCouponForm({...couponForm, affiliateName: e.target.value})} 
                  className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-4 py-2 text-white" 
                />
              </div>
              <div>
                <label className="text-xs text-[#8A8A9E] mb-1 block">WhatsApp ou Chave PIX do Responsável</label>
                <input 
                  type="text" 
                  placeholder="Ex: (11) 99999-9999 ou CPF/PIX" 
                  value={couponForm.affiliatePixOrPhone} 
                  onChange={e => setCouponForm({...couponForm, affiliatePixOrPhone: e.target.value})} 
                  className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-4 py-2 text-white" 
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
              <div>
                <label className="text-xs text-mecura-neon font-bold mb-1 block">Comissão do Responsável (%)</label>
                <input 
                  type="number" 
                  placeholder="Ex: 15" 
                  min="0" 
                  max="100" 
                  value={couponForm.commissionPercentage} 
                  onChange={e => setCouponForm({...couponForm, commissionPercentage: Number(e.target.value)})} 
                  className="w-full bg-[#0A0A0F] border border-mecura-neon/40 rounded-xl px-4 py-2 text-mecura-neon font-bold" 
                />
              </div>
              <div>
                <label className="text-xs text-[#8A8A9E] mb-1 block">Limite de Usos (0 = Ilimitado)</label>
                <input 
                  type="number" 
                  placeholder="0 para ilimitado" 
                  min="0" 
                  value={couponForm.quantity} 
                  onChange={e => setCouponForm({...couponForm, quantity: Number(e.target.value)})} 
                  className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-4 py-2 text-white" 
                />
              </div>
            </div>

            {/* Acesso ao Portal do Parceiro (Login e Senha) */}
            <div className="bg-[#0E0E17] border border-[#2B2B3F] rounded-2xl p-4 mb-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Key className="w-3.5 h-3.5 text-mecura-neon" />
                    Acesso do Parceiro (Portal de Cliques, Vendas & Comissões)
                  </span>
                  <span className="text-[11px] text-[#8A8A9E] block mt-0.5">
                    Gere usuário e senha para o dono deste cupom consultar os resultados em{' '}
                    <code className="text-mecura-neon/90">/parceiro</code>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleGeneratePortalCredentials}
                  className="px-3 py-1.5 rounded-lg bg-mecura-neon/15 hover:bg-mecura-neon/25 border border-mecura-neon/40 text-mecura-neon text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Gerar Usuário e Senha
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-[#8A8A9E] mb-1 block">Usuário (Login)</label>
                  <input
                    type="text"
                    placeholder="Ex: baratao"
                    value={couponForm.portalUsername}
                    onChange={(e) =>
                      setCouponForm({
                        ...couponForm,
                        portalUsername: e.target.value.toLowerCase().replace(/\s+/g, '')
                      })
                    }
                    className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-3.5 py-2 text-sm text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#8A8A9E] mb-1 block">Senha de Acesso</label>
                  <input
                    type="text"
                    placeholder="Ex: MC-8492KX"
                    value={couponForm.portalPassword}
                    onChange={(e) =>
                      setCouponForm({
                        ...couponForm,
                        portalPassword: e.target.value
                      })
                    }
                    className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-3.5 py-2 text-sm text-white font-mono"
                  />
                </div>
              </div>

              {couponForm.portalUsername.trim() && couponForm.portalPassword.trim() && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#8A8A9E]">
                  <span>
                    Portal:{' '}
                    <code className="text-white/90">
                      {(shareDomain || 'https://mecura.sementesagrada.com').replace(/\/+$/, '')}/parceiro
                    </code>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const portalUrl = `${(shareDomain || 'https://mecura.sementesagrada.com').replace(/\/+$/, '')}/parceiro`;
                      const refUrl = `${(shareDomain || 'https://mecura.sementesagrada.com').replace(/\/+$/, '')}/${sharePathPrefix}/${(couponForm.code || '').trim().toUpperCase()}`;
                      const text = `Olá${couponForm.affiliateName ? ` ${couponForm.affiliateName.trim()}` : ''}! Seu acesso ao Portal de Parceiro Mecura está pronto:\n\n🔗 Painel de Cliques, Vendas e Comissões:\n${portalUrl}\n👤 Usuário: ${couponForm.portalUsername.trim()}\n🔑 Senha: ${couponForm.portalPassword.trim()}${couponForm.code.trim() ? `\n\n🎟️ Seu Cupom: ${couponForm.code.trim().toUpperCase()} (${couponForm.discount}% OFF)\n🌐 Seu Link Rastreável:\n${refUrl}` : ''}`;
                      navigator.clipboard.writeText(text);
                      showToast('Credenciais e link do portal copiados para enviar ao parceiro!');
                    }}
                    className="text-mecura-neon hover:underline font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" /> Copiar acesso p/ WhatsApp
                  </button>
                </div>
              )}
            </div>

            {couponForm.code.trim() && (
              <div className="bg-[#0A0A0F] border border-mecura-neon/30 rounded-xl p-3 mb-4 text-xs">
                <span className="text-[11px] text-[#8A8A9E] block mb-1">🔗 Link Limpo e Rastreável que será gerado:</span>
                <code className="text-mecura-neon font-mono break-all">
                  {(shareDomain || 'https://mecura.sementesagrada.com').replace(/\/+$/, '')}/{sharePathPrefix}/{couponForm.code.trim().toUpperCase()}
                </code>
              </div>
            )}

            <div className="bg-[#0A0A0F]/60 border border-[#262636] rounded-xl p-3 mb-5 text-xs text-[#8A8A9E] flex items-start gap-2">
              <span className="text-mecura-neon font-bold text-sm">🔒</span>
              <p>
                <strong className="text-white">Rastreabilidade & Regra de Comissão:</strong> O cupom <strong>{couponForm.code || '...'}</strong> aplica o desconto automaticamente no checkout e calcula <strong>{couponForm.commissionPercentage || 0}%</strong> sobre o <strong>valor líquido (já com desconto)</strong> exclusivamente nos serviços de <strong>Médico</strong> e <strong>Eng. Agrônomo</strong> (serviços de Psicólogo não geram comissão).
              </p>
            </div>

            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setShowAddCoupon(false);
                  setEditingCouponId(null);
                }}
              >
                Cancelar
              </Button>
              <Button className="flex-1 bg-mecura-neon text-black font-bold hover:bg-mecura-neon/90" onClick={handleAddCoupon}>
                {editingCouponId ? 'Salvar Alterações' : 'Criar Cupom e Gerar Link'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {showSendNotification && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
          <div className="bg-[#161622] border border-[#262636] rounded-3xl p-6 w-full max-w-md">
            <h3 className="text-xl font-bold mb-4">Notificação Push</h3>
            <input type="text" placeholder="Título" value={notificationForm.title} onChange={e => setNotificationForm({...notificationForm, title: e.target.value})} className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-4 py-2 mb-4" />
            <textarea placeholder="Mensagem" value={notificationForm.message} onChange={e => setNotificationForm({...notificationForm, message: e.target.value})} className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-4 py-2 mb-4 h-24" />
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setShowSendNotification(false)}>Cancelar</Button>
              <Button className="flex-1" onClick={handleSendNotification}>Enviar</Button>
            </div>
          </div>
        </div>
      )}

      {showAgenda && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
          <div className="bg-[#161622] border border-[#262636] rounded-3xl p-6 w-full max-w-3xl max-h-[80vh] flex flex-col">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold">Agenda do Paciente</h3>
              <button onClick={() => setShowAgenda(null)}><XCircle className="w-6 h-6" /></button>
            </div>
            
            <div className="bg-[#0A0A0F] border border-[#262636] p-4 rounded-xl mb-4">
               <h4 className="font-bold mb-3">Agendar Nova Consulta</h4>
               <form onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.target as HTMLFormElement;
                  const date = (form.elements.namedItem('date') as HTMLInputElement).value;
                  const time = (form.elements.namedItem('time') as HTMLInputElement).value;
                  const type = (form.elements.namedItem('type') as HTMLSelectElement).value;
                  
                  if(!date || !time) return;
                  
                  try {
                    await addDoc(collection(db, 'appointments'), {
                      patientId_temp_fix: showAgenda,
                      patientName: patients.find(p => p.id === showAgenda)?.name || 'Paciente',
                      date,
                      time,
                      type,
                      status: 'pending',
                      createdAt: new Date().toISOString()
                    });
                    form.reset();
                    setSupportToastMessage('Agendado com sucesso!');
                    setShowSupportToast(true);
                    setTimeout(() => setShowSupportToast(false), 3000);
                  } catch(err) {
                    console.error(err);
                  }
               }} className="grid grid-cols-2 gap-3">
                 <input type="date" name="date" required className="bg-[#161622] border border-[#262636] rounded-lg px-3 py-2 text-sm" />
                 <input type="time" name="time" required className="bg-[#161622] border border-[#262636] rounded-lg px-3 py-2 text-sm" />
                 <select name="type" className="bg-[#161622] border border-[#262636] rounded-lg px-3 py-2 text-sm col-span-2">
                   <option value="Consulta Básica">Consulta Básica</option>
                   <option value="Consulta Premium">Consulta Premium</option>
                 </select>
                 <Button type="submit" className="col-span-2 text-sm py-2 h-auto">Confirmar Agendamento</Button>
               </form>
            </div>
            <div className="flex-1 overflow-y-auto space-y-4">
              {allAppointments.filter(app => (app as any).doctorId_temp_fix === showAgenda || (app as any).patientId_temp_fix === showAgenda).length > 0 ? (
                allAppointments.filter(app => (app as any).doctorId_temp_fix === showAgenda || (app as any).patientId_temp_fix === showAgenda).map((app, idx) => (
                  <div key={`admin-app-${app.id || idx}-${idx}`} className="bg-[#0A0A0F] border border-[#262636] rounded-2xl p-4 flex justify-between">
                    <div>
                      <div className="font-bold">{app.patientName}</div>
                      <div className="text-sm text-[#8A8A9E]">{new Date(app.date).toLocaleDateString('pt-BR')} {app.time}</div>
                    </div>
                    <div>{app.status}</div>
                  </div>
                ))
              ) : (
                <div className="text-center text-[#8A8A9E]">Sem consultas.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      <AnimatePresence>
        {showSupportToast && (
          <motion.div initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 50 }} className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-mecura-neon text-black px-6 py-3 rounded-full font-bold shadow-lg z-50">
            {supportToastMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals for Agenda */}
      <AnimatePresence>
        {cancelModalOpen && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-[#12121A] border border-[#262636] p-6 rounded-2xl w-full max-w-md relative"
            >
              <button 
                onClick={() => setCancelModalOpen(false)}
                className="absolute top-4 right-4 p-2 text-[#8A8A9E] hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
              
              <h3 className="text-xl font-bold text-white mb-2">Cancelar Consulta</h3>
              <p className="text-[#8A8A9E] text-sm mb-6">Por favor, informe o motivo do cancelamento. Esta informação ficará registrada no sistema.</p>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-white mb-2">Motivo / Observação</label>
                  <textarea 
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Ex: Paciente solicitou cancelamento..."
                    className="w-full bg-[#161622] border border-[#262636] text-white rounded-xl p-4 min-h-[100px] outline-none focus:border-red-500"
                  />
                </div>
                
                <button 
                  onClick={() => {
                    if (appointmentToCancel) {
                      cancelAppointment(appointmentToCancel, cancelReason);
                      setCancelModalOpen(false);
                      setAppointmentToCancel(null);
                    }
                  }}
                  className="w-full py-3 bg-red-500 text-white font-bold rounded-xl hover:bg-red-600 transition-colors"
                >
                  Confirmar Cancelamento
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {rescheduleModalOpen && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-[#12121A] border border-[#262636] p-6 rounded-2xl w-full max-w-md relative"
            >
              <button 
                onClick={() => setRescheduleModalOpen(false)}
                className="absolute top-4 right-4 p-2 text-[#8A8A9E] hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
              
              <h3 className="text-xl font-bold text-white mb-2">Remarcar Consulta</h3>
              <p className="text-[#8A8A9E] text-sm mb-6">Selecione a nova data e o novo horário para esta consulta.</p>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-white mb-2">Nova Data</label>
                  <div className="relative">
                    <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#8A8A9E]" />
                    <input 
                      type="date"
                      value={rescheduleDate}
                      onChange={(e) => setRescheduleDate(e.target.value)}
                      className="w-full bg-[#161622] border border-[#262636] text-white rounded-xl p-4 pl-12 outline-none focus:border-blue-500 [color-scheme:dark]"
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-bold text-white mb-2">Novo Horário</label>
                  <div className="relative">
                    <Clock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#8A8A9E]" />
                    <input 
                      type="time"
                      value={rescheduleTime}
                      onChange={(e) => setRescheduleTime(e.target.value)}
                      className="w-full bg-[#161622] border border-[#262636] text-white rounded-xl p-4 pl-12 outline-none focus:border-blue-500 [color-scheme:dark]"
                    />
                  </div>
                </div>
                
                <button 
                  onClick={() => {
                    if (appointmentToReschedule && rescheduleDate && rescheduleTime) {
                      rescheduleAppointment(appointmentToReschedule, rescheduleDate, rescheduleTime);
                      setRescheduleModalOpen(false);
                      setAppointmentToReschedule(null);
                    }
                  }}
                  className="w-full py-3 bg-blue-500 text-white font-bold rounded-xl hover:bg-blue-600 transition-colors"
                >
                  Confirmar Remarcação
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

