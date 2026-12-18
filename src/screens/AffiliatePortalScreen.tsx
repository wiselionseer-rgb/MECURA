import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from 'recharts';
import {
  Ticket,
  KeyRound,
  LogOut,
  RefreshCw,
  Copy,
  Check,
  MousePointerClick,
  ShoppingBag,
  Wallet,
  CheckCircle2,
  Clock,
  Share2,
  Eye,
  EyeOff,
  Calendar,
  TrendingUp,
  AlertCircle,
  Link2,
  X,
  Banknote,
  Lock,
  MessageCircle
} from 'lucide-react';
import { fetchApi } from '../utils/apiClient';
import { INSTITUTIONAL_INFO } from '../data/legalAndPrivacy';

interface PartnerCouponSummary {
  id: string;
  code: string;
  discount: number;
  active: boolean;
  commissionPercentage: number;
  targetPlan: string;
  linkClicks: number;
  usedCount: number;
  revenue: number;
  commissionTotal: number;
  commissionPaid: number;
  commissionPending: number;
}

interface PartnerSaleItem {
  id: string;
  couponId: string;
  couponCode: string;
  patientLabel: string;
  planName: string;
  price: number;
  commissionPercentage: number;
  commissionBaseAmount?: number;
  hasExcludedServices?: boolean;
  exclusionNote?: string | null;
  commissionValue: number;
  commissionPaid: boolean;
  commissionPaidAt: string | null;
  viaLink: boolean;
  usedAt: string | null;
}

interface PartnerPortalData {
  partner: {
    username: string;
    name: string;
    pixOrPhone: string;
  };
  coupons: PartnerCouponSummary[];
  sales: PartnerSaleItem[];
  totals: {
    clicks: number;
    salesCount: number;
    revenue: number;
    commissionTotal: number;
    commissionPaid: number;
    commissionPending: number;
  };
}

type PeriodMode = 'today' | '7d' | 'month' | 'prev_month' | 'all';

const SESSION_KEY = 'mecura_partner_portal_creds_v1';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toDayKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function toMonthKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}

function formatBRL(v: number): string {
  return `R$ ${Number(v || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function formatDateBR(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function getBrasiliaWithdrawalSchedule(now: Date): {
  isFriday: boolean;
  todayFormatted: string;
  nextFridayFormatted: string;
  daysUntilFriday: number;
} {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo',
      weekday: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(now);

    const weekday = parts.find((p) => p.type === 'weekday')?.value || '';
    const year = Number(parts.find((p) => p.type === 'year')?.value || now.getFullYear());
    const month = Number(parts.find((p) => p.type === 'month')?.value || now.getMonth() + 1);
    const day = Number(parts.find((p) => p.type === 'day')?.value || now.getDate());

    const dayMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6
    };
    const dow = dayMap[weekday] ?? now.getDay();
    const isFriday = dow === 5;
    const daysUntilFriday = isFriday ? 0 : (5 - dow + 7) % 7;

    const baseUtc = new Date(Date.UTC(year, month - 1, day));
    const nextFriUtc = new Date(baseUtc.getTime() + daysUntilFriday * 86400000);

    const todayFormatted = `${pad2(day)}/${pad2(month)}/${year}`;
    const nextFridayFormatted = `${pad2(nextFriUtc.getUTCDate())}/${pad2(nextFriUtc.getUTCMonth() + 1)}/${nextFriUtc.getUTCFullYear()}`;

    return { isFriday, todayFormatted, nextFridayFormatted, daysUntilFriday };
  } catch {
    const dow = now.getDay();
    const isFriday = dow === 5;
    const daysUntilFriday = isFriday ? 0 : (5 - dow + 7) % 7;
    const nextFri = new Date(now.getTime() + daysUntilFriday * 86400000);
    return {
      isFriday,
      todayFormatted: `${pad2(now.getDate())}/${pad2(now.getMonth() + 1)}/${now.getFullYear()}`,
      nextFridayFormatted: `${pad2(nextFri.getDate())}/${pad2(nextFri.getMonth() + 1)}/${nextFri.getFullYear()}`,
      daysUntilFriday
    };
  }
}

export function AffiliatePortalScreen() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [portalData, setPortalData] = useState<PartnerPortalData | null>(null);
  const [savedCreds, setSavedCreds] = useState<{ username: string; password: string } | null>(null);

  const [periodMode, setPeriodMode] = useState<PeriodMode>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'paid'>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [pixKeyInput, setPixKeyInput] = useState('');
  const [clockTick, setClockTick] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClockTick(Date.now());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (portalData?.partner.pixOrPhone) {
      setPixKeyInput((prev) => prev || portalData.partner.pixOrPhone);
    }
  }, [portalData?.partner.pixOrPhone]);

  const withdrawalSchedule = useMemo(
    () => getBrasiliaWithdrawalSchedule(new Date(clockTick)),
    [clockTick]
  );

  const totalPendingBalance = portalData?.totals.commissionPending || 0;
  const totalPendingSalesCount = useMemo(() => {
    if (!portalData) return 0;
    return portalData.sales.filter((s) => !s.commissionPaid && s.commissionValue > 0).length;
  }, [portalData]);

  const canRequestWithdrawal = withdrawalSchedule.isFriday && totalPendingBalance > 0;

  const withdrawWhatsappUrl = useMemo(() => {
    if (!portalData) return '#';
    const couponCodes = portalData.coupons.map((c) => c.code).join(', ') || '—';
    const pixFinal = (pixKeyInput || portalData.partner.pixOrPhone || '').trim() || 'A informar';
    const message = [
      'Olá! Gostaria de solicitar o *saque das minhas comissões de parceiro Mecura*.',
      '',
      `• *Parceiro:* ${portalData.partner.name}`,
      `• *Usuário:* ${portalData.partner.username}`,
      `• *Cupom(ns):* ${couponCodes}`,
      `• *Vendas pendentes:* ${totalPendingSalesCount}`,
      `• *Valor a receber:* ${formatBRL(totalPendingBalance)}`,
      `• *Chave PIX:* ${pixFinal}`,
      `• *Data da solicitação:* ${withdrawalSchedule.todayFormatted}`,
      '',
      'Aguardo a confirmação do repasse. Obrigado!'
    ].join('\n');

    return `https://wa.me/${INSTITUTIONAL_INFO.supportWhatsapp}?text=${encodeURIComponent(message)}`;
  }, [portalData, pixKeyInput, totalPendingSalesCount, totalPendingBalance, withdrawalSchedule.todayFormatted]);

  const shareBaseDomain = useMemo(() => {
    if (typeof window === 'undefined') return 'https://mecura.sementesagrada.com';
    const saved = localStorage.getItem('mecura_official_share_domain');
    if (saved && saved.trim() && !saved.includes('instmecura.sementesagrada.com')) {
      return saved.trim().replace(/\/+$/, '');
    }
    return window.location.origin.replace(/\/+$/, '');
  }, []);

  const authenticate = useCallback(async (u: string, p: string, silent = false) => {
    if (silent) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
      setErrorMsg(null);
    }
    try {
      const res = await fetchApi('/api/affiliate/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: u, password: p })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        if (!silent) {
          setErrorMsg(json.error || 'Usuário ou senha inválidos.');
        } else {
          sessionStorage.removeItem(SESSION_KEY);
          setPortalData(null);
          setSavedCreds(null);
        }
        return false;
      }
      setPortalData({
        partner: json.partner,
        coupons: json.coupons || [],
        sales: json.sales || [],
        totals: json.totals || {
          clicks: 0,
          salesCount: 0,
          revenue: 0,
          commissionTotal: 0,
          commissionPaid: 0,
          commissionPending: 0
        }
      });
      const creds = { username: u.trim().toLowerCase(), password: p.trim() };
      setSavedCreds(creds);
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(creds));
      return true;
    } catch {
      if (!silent) {
        setErrorMsg('Não foi possível conectar ao servidor. Tente novamente.');
      }
      return false;
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.username && parsed?.password) {
          setUsername(parsed.username);
          authenticate(parsed.username, parsed.password, true);
        }
      }
    } catch {
      sessionStorage.removeItem(SESSION_KEY);
    }
  }, [authenticate]);

  const handleSubmitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setErrorMsg('Digite seu usuário e senha.');
      return;
    }
    await authenticate(username, password, false);
  };

  const handleLogout = () => {
    sessionStorage.removeItem(SESSION_KEY);
    setPortalData(null);
    setSavedCreds(null);
    setPassword('');
    setErrorMsg(null);
  };

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Period filtering
  const now = new Date();
  const todayKey = toDayKey(now);
  const currentMonthKey = toMonthKey(now);
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonthKey = toMonthKey(prevMonthDate);
  const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;

  const filteredSales = useMemo(() => {
    if (!portalData) return [];
    return portalData.sales.filter((s) => {
      if (periodMode === 'all') return true;
      if (!s.usedAt) return false;
      const d = new Date(s.usedAt);
      if (isNaN(d.getTime())) return false;
      if (periodMode === 'today') return toDayKey(d) === todayKey;
      if (periodMode === '7d') return d.getTime() >= sevenDaysAgoMs;
      if (periodMode === 'month') return toMonthKey(d) === currentMonthKey;
      if (periodMode === 'prev_month') return toMonthKey(d) === prevMonthKey;
      return true;
    });
  }, [portalData, periodMode, todayKey, currentMonthKey, prevMonthKey, sevenDaysAgoMs]);

  const tableSales = useMemo(() => {
    return filteredSales.filter((s) => {
      if (statusFilter === 'pending') return !s.commissionPaid && s.commissionValue > 0;
      if (statusFilter === 'paid') return s.commissionPaid;
      return true;
    });
  }, [filteredSales, statusFilter]);

  const kpis = useMemo(() => {
    const clicks = portalData?.totals.clicks || 0;
    const salesCount =
      periodMode === 'all' && portalData
        ? Math.max(filteredSales.length, portalData.totals.salesCount)
        : filteredSales.length;
    const revenue = filteredSales.reduce((acc, s) => acc + s.price, 0);
    const commissionTotal = filteredSales.reduce((acc, s) => acc + s.commissionValue, 0);
    const commissionPaid = filteredSales
      .filter((s) => s.commissionPaid)
      .reduce((acc, s) => acc + s.commissionValue, 0);
    const commissionPending = filteredSales
      .filter((s) => !s.commissionPaid)
      .reduce((acc, s) => acc + s.commissionValue, 0);
    const conversionRate = clicks > 0 ? Math.min(100, (salesCount / clicks) * 100) : 0;

    return {
      clicks,
      salesCount,
      revenue,
      commissionTotal,
      commissionPaid,
      commissionPending,
      conversionRate
    };
  }, [portalData, filteredSales, periodMode]);

  const chartData = useMemo(() => {
    const days: Array<{ key: string; label: string; vendas: number; comissao: number }> = [];
    const map = new Map<string, { vendas: number; comissao: number }>();

    for (let i = 19; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const k = toDayKey(d);
      const entry = { vendas: 0, comissao: 0 };
      map.set(k, entry);
      days.push({
        key: k,
        label: `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`,
        vendas: 0,
        comissao: 0
      });
    }

    (portalData?.sales || []).forEach((s) => {
      if (!s.usedAt) return;
      const d = new Date(s.usedAt);
      if (isNaN(d.getTime())) return;
      const k = toDayKey(d);
      const target = map.get(k);
      if (target) {
        target.vendas += 1;
        target.comissao = Number((target.comissao + s.commissionValue).toFixed(2));
      }
    });

    return days.map((row) => {
      const vals = map.get(row.key)!;
      return { ...row, vendas: vals.vendas, comissao: vals.comissao };
    });
  }, [portalData]);

  // LOGIN SCREEN
  if (!portalData) {
    return (
      <div className="min-h-screen bg-[#0A0A0F] text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#12121A] border border-[#262636] rounded-3xl p-7 sm:p-8 shadow-2xl relative">
          <button
            type="button"
            onClick={() => navigate('/')}
            aria-label="Sair e voltar ao início"
            title="Voltar ao início"
            className="absolute top-5 right-5 w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-[#8A8A9E] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-3 mb-6 pr-10">
            <div className="w-11 h-11 rounded-2xl bg-mecura-neon/15 border border-mecura-neon/35 flex items-center justify-center shrink-0">
              <Ticket className="w-5 h-5 text-mecura-neon" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">Portal do Parceiro</h1>
              <p className="text-xs text-[#8A8A9E]">Mecura • Cliques, Vendas e Comissões</p>
            </div>
          </div>

          <form onSubmit={handleSubmitLogin} className="space-y-4">
            <div>
              <label className="text-xs text-[#A0A0B5] font-medium block mb-1.5">
                Usuário
              </label>
              <input
                type="text"
                autoComplete="username"
                placeholder="Digite seu usuário"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                className="w-full bg-[#0A0A0F] border border-[#262636] focus:border-mecura-neon rounded-xl px-4 py-3 text-sm text-white font-mono outline-none transition-colors"
              />
            </div>

            <div>
              <label className="text-xs text-[#A0A0B5] font-medium block mb-1.5">
                Senha
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Digite sua senha"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-[#0A0A0F] border border-[#262636] focus:border-mecura-neon rounded-xl px-4 py-3 pr-11 text-sm text-white font-mono outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A8A9E] hover:text-white cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="bg-red-500/10 border border-red-500/35 rounded-xl px-3.5 py-2.5 text-xs text-red-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 rounded-xl bg-mecura-neon hover:bg-mecura-neon/90 disabled:opacity-60 text-black font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              <span>{isLoading ? 'Entrando...' : 'Acessar Meu Painel'}</span>
            </button>
          </form>

          <p className="text-[11px] text-[#6F6F85] text-center mt-6 leading-relaxed">
            Acesso exclusivo para parceiros e divulgadores autorizados. Caso não tenha seu usuário e senha, solicite ao administrador.
          </p>
        </div>
      </div>
    );
  }

  // PARTNER DASHBOARD
  return (
    <div className="min-h-screen bg-[#0A0A0F] text-white">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 bg-[#12121A]/95 backdrop-blur border-b border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-mecura-neon/15 border border-mecura-neon/35 flex items-center justify-center shrink-0">
              <Ticket className="w-5 h-5 text-mecura-neon" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white leading-tight">
                {portalData.partner.name}
              </h1>
              <p className="text-xs text-[#8A8A9E]">
                Portal do Parceiro · Login: <span className="font-mono text-white/80">{portalData.partner.username}</span>
                {portalData.partner.pixOrPhone ? ` · PIX/Contato: ${portalData.partner.pixOrPhone}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => savedCreds && authenticate(savedCreds.username, savedCreds.password, true)}
              disabled={isRefreshing}
              className="px-3.5 py-2 rounded-xl bg-[#161622] hover:bg-[#1E1E2E] border border-[#262636] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-mecura-neon' : 'text-mecura-neon'}`} />
              <span>{isRefreshing ? 'Atualizando...' : 'Atualizar'}</span>
            </button>
            <button
              onClick={handleLogout}
              className="px-3.5 py-2 rounded-xl bg-[#161622] hover:bg-red-500/15 border border-[#262636] hover:border-red-500/35 text-xs font-semibold text-[#C5C5D8] hover:text-red-300 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sair</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Period Filter */}
        <div className="bg-[#12121A] border border-[#262636] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-[#8A8A9E] font-medium mr-1 inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-mecura-neon" />
              Período:
            </span>
            {(
              [
                { id: 'today', label: 'Hoje' },
                { id: '7d', label: '7 dias' },
                { id: 'month', label: 'Este Mês' },
                { id: 'prev_month', label: 'Mês Anterior' },
                { id: 'all', label: 'Todo o Período' }
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                onClick={() => setPeriodMode(p.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  periodMode === p.id
                    ? 'bg-mecura-neon text-black'
                    : 'bg-[#1A1A26] text-[#A0A0B5] hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-[#8A8A9E]">
            {portalData.coupons.length} {portalData.coupons.length === 1 ? 'cupom vinculado' : 'cupons vinculados'}
          </span>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div className="bg-[#161622] border border-[#262636] rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-[#8A8A9E] mb-2">
              <span>Cliques no Link</span>
              <MousePointerClick className="w-4 h-4 text-sky-400" />
            </div>
            <div className="text-2xl font-black font-mono tabular-nums text-white">{kpis.clicks}</div>
            <div className="text-[11px] text-[#8A8A9E] mt-1">Total de acessos rastreados</div>
          </div>

          <div className="bg-[#161622] border border-[#262636] rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-[#8A8A9E] mb-2">
              <span>Vendas / Usos</span>
              <ShoppingBag className="w-4 h-4 text-white/80" />
            </div>
            <div className="text-2xl font-black font-mono tabular-nums text-white">{kpis.salesCount}</div>
            <div className="text-[11px] text-[#8A8A9E] mt-1">
              {kpis.clicks > 0 ? `Conversão: ${kpis.conversionRate.toFixed(1)}%` : 'Consultas confirmadas'}
            </div>
          </div>

          <div className="bg-[#161622] border border-[#262636] rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-[#8A8A9E] mb-2">
              <span>Volume Gerado</span>
              <TrendingUp className="w-4 h-4 text-white/80" />
            </div>
            <div className="text-2xl font-black font-mono tabular-nums text-white">{formatBRL(kpis.revenue)}</div>
            <div className="text-[11px] text-[#8A8A9E] mt-1">Valor total das consultas</div>
          </div>

          <div className="bg-[#161622] border border-mecura-neon/45 rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-mecura-neon font-semibold mb-2">
              <span>Comissões a Receber</span>
              <Wallet className="w-4 h-4 text-mecura-neon" />
            </div>
            <div className="text-2xl font-black font-mono tabular-nums text-mecura-neon">
              {formatBRL(kpis.commissionPending)}
            </div>
            <div className="text-[11px] text-[#8A8A9E] mt-1">Saldo pendente de repasse</div>
          </div>

          <div className="bg-[#161622] border border-[#262636] rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-[#8A8A9E] mb-2">
              <span>Comissões Pagas</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-black font-mono tabular-nums text-emerald-400">
              {formatBRL(kpis.commissionPaid)}
            </div>
            <div className="text-[11px] text-[#8A8A9E] mt-1">
              Total gerado: {formatBRL(kpis.commissionTotal)}
            </div>
          </div>
        </div>

        {/* Friday Withdrawal Card */}
        <div
          className={`rounded-2xl p-5 border transition-colors ${
            canRequestWithdrawal
              ? 'bg-[#121D15] border-emerald-500/40'
              : 'bg-[#161622] border-[#262636]'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div
                className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
                  canRequestWithdrawal
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-400'
                    : 'bg-[#1E1E2E] border-[#2C2C42] text-[#8A8A9E]'
                }`}
              >
                {canRequestWithdrawal ? (
                  <Banknote className="w-5 h-5" />
                ) : (
                  <Lock className="w-5 h-5" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-white">Saque de Comissões</h2>
                  <span
                    className={`text-[11px] font-semibold ${
                      withdrawalSchedule.isFriday ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {withdrawalSchedule.isFriday
                      ? '• Liberado hoje (Sexta-feira)'
                      : `• Próxima liberação: Sexta, ${withdrawalSchedule.nextFridayFormatted}`}
                  </span>
                </div>
                <p className="text-xs text-[#A0A0B5] mt-1 leading-relaxed">
                  Saldo total disponível para saque:{' '}
                  <strong className="text-mecura-neon font-mono">
                    {formatBRL(totalPendingBalance)}
                  </strong>
                  {totalPendingSalesCount > 0 && (
                    <span className="text-[#8A8A9E]">
                      {' '}
                      ({totalPendingSalesCount}{' '}
                      {totalPendingSalesCount === 1 ? 'venda pendente' : 'vendas pendentes'})
                    </span>
                  )}
                  . Os saques são liberados exclusivamente toda sexta-feira via WhatsApp.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 lg:shrink-0">
              <div className="sm:w-56">
                <label className="text-[10px] uppercase tracking-wider text-[#8A8A9E] font-semibold block mb-1">
                  Chave PIX para recebimento
                </label>
                <input
                  type="text"
                  value={pixKeyInput}
                  onChange={(e) => setPixKeyInput(e.target.value)}
                  placeholder="CPF, e-mail, telefone ou aleatória"
                  className="w-full bg-[#0A0A0F] border border-[#2A2A3D] focus:border-mecura-neon rounded-xl px-3 py-2 text-xs text-white outline-none transition-colors"
                />
              </div>

              <div className="sm:pt-4">
                {canRequestWithdrawal ? (
                  <a
                    href={withdrawWhatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs transition-colors inline-flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Solicitar Saque no WhatsApp</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    title={
                      !withdrawalSchedule.isFriday
                        ? `Saques liberados toda sexta-feira (próxima: ${withdrawalSchedule.nextFridayFormatted})`
                        : 'Você não possui saldo pendente para saque no momento'
                    }
                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#1E1E2E] border border-[#2C2C42] text-[#7F7F96] font-semibold text-xs inline-flex items-center justify-center gap-2 cursor-not-allowed"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>
                      {!withdrawalSchedule.isFriday
                        ? 'Saque liberado às sextas-feiras'
                        : 'Sem saldo para saque'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Chart */}
        <div className="bg-[#161622] border border-[#262636] rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-white">Evolução de Vendas & Comissões (Últimos 20 dias)</h2>
              <p className="text-xs text-[#8A8A9E]">Acompanhe a quantidade diária de consultas e sua comissão acumulada.</p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#242436" vertical={false} />
                <XAxis dataKey="label" stroke="#7A7A92" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis yAxisId="left" stroke="#7A7A92" fontSize={11} allowDecimals={false} tickLine={false} axisLine={false} />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  stroke="#7A7A92"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `R$${v}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#12121A',
                    borderColor: '#2B2B3F',
                    borderRadius: '12px',
                    fontSize: '12px'
                  }}
                  formatter={(value: any, name: any) =>
                    name === 'comissao' ? [formatBRL(Number(value)), 'Comissão'] : [value, 'Vendas']
                  }
                />
                <Bar yAxisId="left" dataKey="vendas" fill="#A6FF00" radius={[6, 6, 0, 0]} maxBarSize={28} />
                <Line yAxisId="right" type="monotone" dataKey="comissao" stroke="#38BDF8" strokeWidth={2.5} dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* My Coupons & Trackable Links */}
        <div className="bg-[#161622] border border-[#262636] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Link2 className="w-4 h-4 text-mecura-neon" />
              <span>Meus Cupons & Links Rastreáveis</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {portalData.coupons.map((c) => {
              const shareUrl = `${shareBaseDomain}/convite/${c.code}`;
              return (
                <div
                  key={c.id}
                  className="bg-[#0E0E16] border border-[#252538] rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono font-black text-lg text-mecura-neon tracking-wide">
                        {c.code}
                      </span>
                      <span className={`text-xs font-semibold ${c.active ? 'text-emerald-400' : 'text-red-400'}`}>
                        {c.active ? 'Ativo' : 'Inativo'}
                      </span>
                    </div>
                    <span className="text-xs text-[#A0A0B5]">
                      {c.discount}% OFF · <strong className="text-white">{c.commissionPercentage}% comissão</strong>
                    </span>
                  </div>

                  <div className="text-xs font-mono text-[#C5C5D8] bg-[#161622] border border-[#262636] rounded-lg px-3 py-2 break-all select-all">
                    {shareUrl}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8A8A9E]">
                    <span className="font-mono">
                      Cliques: <strong className="text-sky-300">{c.linkClicks}</strong> · Vendas:{' '}
                      <strong className="text-white">{c.usedCount}</strong>
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleCopy(`link_${c.id}`, shareUrl)}
                        className="px-3 py-1.5 rounded-lg bg-mecura-neon text-black font-bold text-xs hover:bg-mecura-neon/90 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedKey === `link_${c.id}` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === `link_${c.id}` ? 'Copiado' : 'Copiar Link'}</span>
                      </button>
                      <button
                        onClick={() => {
                          const msg = `Realize sua consulta médica na Mecura com ${c.discount}% de desconto usando o cupom *${c.code}*!\n\nAcesse pelo link com desconto automático:\n${shareUrl}`;
                          handleCopy(`msg_${c.id}`, msg);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#1E1E2E] hover:bg-[#27273C] text-white border border-[#2F2F45] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedKey === `msg_${c.id}` ? <Check className="w-3.5 h-3.5 text-mecura-neon" /> : <Share2 className="w-3.5 h-3.5 text-mecura-neon" />}
                        <span>{copiedKey === `msg_${c.id}` ? 'Texto Copiado' : 'Texto WhatsApp'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sales & Commissions Table */}
        <div className="bg-[#161622] border border-[#262636] rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-[#242436] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">Extrato de Vendas & Comissões</h2>
              <p className="text-xs text-[#8A8A9E]">
                {tableSales.length} {tableSales.length === 1 ? 'registro encontrado' : 'registros encontrados'} · Comissão sobre valor líquido (com desconto) apenas em Médico e Eng. Agrônomo
              </p>
            </div>
            <div className="inline-flex p-0.5 bg-[#0E0E16] border border-[#262636] rounded-lg text-xs">
              {(
                [
                  { id: 'all', label: 'Todas' },
                  { id: 'pending', label: 'A Receber' },
                  { id: 'paid', label: 'Pagas' }
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer transition-colors ${
                    statusFilter === f.id ? 'bg-[#252538] text-white' : 'text-[#8A8A9E] hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {tableSales.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#8A8A9E]">
              <ShoppingBag className="w-8 h-8 mx-auto mb-2 opacity-30 text-mecura-neon" />
              <p className="text-sm font-semibold text-white">Nenhuma venda registrada neste filtro</p>
              <p className="mt-1">Compartilhe seu link rastreável acima para acompanhar suas indicações em tempo real.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#12121B] text-[#8A8A9E] border-b border-[#242436]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Data / Hora</th>
                    <th className="py-3 px-4 font-semibold">Cupom</th>
                    <th className="py-3 px-4 font-semibold">Cliente</th>
                    <th className="py-3 px-4 font-semibold">Plano</th>
                    <th className="py-3 px-4 font-semibold">Origem</th>
                    <th className="py-3 px-4 font-semibold text-right">Valor</th>
                    <th className="py-3 px-4 font-semibold text-right">Sua Comissão</th>
                    <th className="py-3 px-4 font-semibold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#222233]">
                  {tableSales.map((s) => (
                    <tr key={s.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-4 font-mono text-[#A0A0B5] whitespace-nowrap">
                        {formatDateBR(s.usedAt)}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-mecura-neon whitespace-nowrap">
                        {s.couponCode}
                      </td>
                      <td className="py-3 px-4 text-white font-medium">{s.patientLabel}</td>
                      <td className="py-3 px-4 text-[#C5C5D8]">{s.planName}</td>
                      <td className="py-3 px-4 text-[#A0A0B5] whitespace-nowrap">
                        {s.viaLink ? 'Link Rastreável' : 'Cupom'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-white whitespace-nowrap">
                        {formatBRL(s.price)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                        {s.commissionValue > 0 ? (
                          <div>
                            <span className="text-mecura-neon">{formatBRL(s.commissionValue)}</span>{' '}
                            <span className="text-[10px] text-[#8A8A9E] font-normal">({s.commissionPercentage}%)</span>
                            {s.hasExcludedServices && (
                              <div className="text-[10px] text-[#8A8A9E] font-normal">
                                base líq. {formatBRL(s.commissionBaseAmount ?? 0)}
                                {s.exclusionNote ? ` · ${s.exclusionNote}` : ''}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div>
                            <span className="text-[#6F6F85]">R$ 0,00</span>
                            {s.exclusionNote && (
                              <div className="text-[10px] text-[#8A8A9E] font-normal">{s.exclusionNote}</div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {s.commissionValue <= 0 ? (
                          <span className="text-[#6F6F85] font-medium">—</span>
                        ) : s.commissionPaid ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Paga
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                            <Clock className="w-3.5 h-3.5" /> A Receber
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
