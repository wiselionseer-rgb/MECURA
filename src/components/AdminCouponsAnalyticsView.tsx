import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell
} from 'recharts';
import {
  Ticket,
  Plus,
  RefreshCw,
  Link2,
  QrCode,
  Copy,
  Check,
  Share2,
  Edit2,
  Trash2,
  CheckCircle,
  XCircle,
  Search,
  Download,
  Calendar,
  ChevronDown,
  ChevronUp,
  Wallet,
  BarChart3,
  ListChecks,
  Users,
  SlidersHorizontal,
  ArrowUpRight,
  KeyRound,
  ExternalLink
} from 'lucide-react';
import { Button } from './ui/Button';
import type { Coupon, CouponCommissionEntryInput } from '../store/useAdminStore';

export interface ResolvedCouponSale {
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
}

interface FlatCouponSale extends ResolvedCouponSale {
  saleUid: string;
  couponId: string;
  couponCode: string;
  couponDiscount: number;
  affiliateName: string;
  affiliatePixOrPhone: string;
  affiliateKey: string;
  parsedDate: Date | null;
  dayKey: string | null; // YYYY-MM-DD (local)
  monthKey: string | null; // YYYY-MM (local)
}

interface AffiliateSummary {
  key: string;
  name: string;
  isUnassigned: boolean;
  pixOrPhone: string;
  coupons: Coupon[];
  couponCodes: string[];
  salesCountPeriod: number;
  salesCountToday: number;
  salesCountMonth: number;
  salesCountAll: number;
  revenuePeriod: number;
  revenueAll: number;
  commissionTotalPeriod: number;
  commissionPaidPeriod: number;
  commissionPendingPeriod: number;
  commissionPendingAll: number;
  commissionPaidAll: number;
  salesPeriod: FlatCouponSale[];
  unpaidSalesAll: FlatCouponSale[];
}

interface AdminCouponsAnalyticsViewProps {
  coupons: Coupon[];
  resolveCouponUsers: (coupon: Coupon) => ResolvedCouponSale[];
  buildShareableCouponUrl: (coupon: Coupon, destOverride?: string) => string;
  shareDomain: string;
  setShareDomain: (val: string) => void;
  sharePathPrefix: 'convite' | 'c' | 'cupom';
  handleSaveShareDomain: (domain: string, prefix: 'convite' | 'c' | 'cupom') => void;
  handleDownloadQrCodePng: (url: string, filename: string) => void;
  handleDownloadQrCodeBrandedCard: (url: string, subtitle: string, filename: string) => void;
  handleRefreshCoupons: () => void;
  isRefreshingCoupons: boolean;
  handleOpenCreateCoupon: () => void;
  handleOpenEditCoupon: (coupon: Coupon) => void;
  updateCoupon: (id: string, data: Partial<Coupon>) => Promise<void>;
  deleteCoupon: (id: string) => Promise<void>;
  setCouponCommissionPaid: (couponId: string, entry: CouponCommissionEntryInput, paid: boolean) => Promise<void>;
  setMultipleCouponCommissionsPaid: (
    groups: Array<{ couponId: string; entries: CouponCommissionEntryInput[] }>,
    paid: boolean
  ) => Promise<void>;
  couponLinkDestMap: Record<string, string>;
  setCouponLinkDestMap: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  showToast: (msg: string) => void;
}

type PeriodMode = 'today' | '7d' | 'month' | 'prev_month' | 'custom_day' | 'custom_month' | 'all';
type SubTab = 'overview' | 'commissions' | 'history' | 'manage';
type ChartGranularity = 'day' | 'month';
type ChartMetric = 'revenue' | 'commission';

const MONTHS_SHORT_PT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toLocalDayKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function toLocalMonthKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}

function parseUsageDate(raw: any): Date | null {
  if (!raw) return null;
  if (raw instanceof Date) return isNaN(raw.getTime()) ? null : raw;
  if (typeof raw === 'object' && typeof raw.toDate === 'function') {
    const d = raw.toDate();
    return d instanceof Date && !isNaN(d.getTime()) ? d : null;
  }
  if (typeof raw === 'object' && typeof raw.seconds === 'number') {
    const d = new Date(raw.seconds * 1000);
    return isNaN(d.getTime()) ? null : d;
  }
  const str = String(raw).trim();
  if (!str) return null;

  // Check DD/MM/YYYY [às HH:MM]
  const brMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:.*?(\d{1,2}):(\d{2}))?/);
  if (brMatch) {
    const day = Number(brMatch[1]);
    const month = Number(brMatch[2]) - 1;
    const year = Number(brMatch[3]);
    const hour = brMatch[4] ? Number(brMatch[4]) : 12;
    const min = brMatch[5] ? Number(brMatch[5]) : 0;
    const d = new Date(year, month, day, hour, min);
    return isNaN(d.getTime()) ? null : d;
  }

  const parsed = new Date(str);
  return isNaN(parsed.getTime()) ? null : parsed;
}

function formatBRL(value: number): string {
  return `R$ ${Number(value || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function formatDateTimeBR(d: Date | null, raw?: string): string {
  if (d) {
    return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }
  return raw ? raw : 'Sem data';
}

function toCommissionInput(sale: FlatCouponSale): CouponCommissionEntryInput {
  return {
    logIndex: sale.logIndex,
    userId: sale.patientId,
    userEmail: sale.email,
    userName: sale.name,
    userPhone: sale.phone,
    planName: sale.planName,
    planKey: sale.planKey,
    selectedServiceIds: sale.selectedServiceIds,
    price: sale.price,
    originalPrice: sale.originalPrice,
    usedAt: sale.usedAt,
    viaLink: sale.viaLink,
    commissionPercentage: sale.commissionPercentage,
    commissionValue: sale.commissionValue
  };
}

export const AdminCouponsAnalyticsView: React.FC<AdminCouponsAnalyticsViewProps> = ({
  coupons,
  resolveCouponUsers,
  buildShareableCouponUrl,
  shareDomain,
  setShareDomain,
  sharePathPrefix,
  handleSaveShareDomain,
  handleDownloadQrCodePng,
  handleDownloadQrCodeBrandedCard,
  handleRefreshCoupons,
  isRefreshingCoupons,
  handleOpenCreateCoupon,
  handleOpenEditCoupon,
  updateCoupon,
  deleteCoupon,
  setCouponCommissionPaid,
  setMultipleCouponCommissionsPaid,
  couponLinkDestMap,
  setCouponLinkDestMap,
  showToast
}) => {
  const now = new Date();
  const todayKey = toLocalDayKey(now);
  const currentMonthKey = toLocalMonthKey(now);
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonthKey = toLocalMonthKey(prevMonthDate);

  const [activeSubTab, setActiveSubTab] = useState<SubTab>('overview');
  const [periodMode, setPeriodMode] = useState<PeriodMode>('all');
  const [customDay, setCustomDay] = useState<string>(todayKey);
  const [customMonth, setCustomMonth] = useState<string>(currentMonthKey);

  // Chart toggles
  const [chartGranularity, setChartGranularity] = useState<ChartGranularity>('day');
  const [chartMetric, setChartMetric] = useState<ChartMetric>('revenue');

  // Commissions tab states
  const [commissionFilter, setCommissionFilter] = useState<'all' | 'pending' | 'paid' | 'unassigned'>('all');
  const [commissionSearch, setCommissionSearch] = useState('');
  const [expandedAffiliates, setExpandedAffiliates] = useState<Record<string, boolean>>({});
  const [confirmSettleKey, setConfirmSettleKey] = useState<string | null>(null);
  const [settlingKey, setSettlingKey] = useState<string | null>(null);

  // History tab states
  const [historySearch, setHistorySearch] = useState('');
  const [historyCouponFilter, setHistoryCouponFilter] = useState('all');
  const [historyAffiliateFilter, setHistoryAffiliateFilter] = useState('all');
  const [historyStatusFilter, setHistoryStatusFilter] = useState<'all' | 'pending' | 'paid' | 'zero'>('all');
  const [historyOriginFilter, setHistoryOriginFilter] = useState<'all' | 'link' | 'coupon'>('all');

  // Manage tab states
  const [manageSearch, setManageSearch] = useState('');
  const [manageStatusFilter, setManageStatusFilter] = useState<'all' | 'active' | 'inactive' | 'unassigned'>('all');
  const [expandedCouponLinks, setExpandedCouponLinks] = useState<Record<string, boolean>>({});
  const [showDomainConfig, setShowDomainConfig] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Flatten all resolved sales across all coupons
  const allSales = useMemo<FlatCouponSale[]>(() => {
    const list: FlatCouponSale[] = [];
    coupons.forEach((coupon) => {
      const users = resolveCouponUsers(coupon);
      const affName = (coupon.affiliateName || '').trim();
      const affPix = (coupon.affiliatePixOrPhone || '').trim();
      const affKey = affName ? affName.toLowerCase() : `__unassigned__:${coupon.id}`;

      users.forEach((u, idx) => {
        const parsed = parseUsageDate(u.usedAt);
        list.push({
          ...u,
          saleUid: `${coupon.id}_${u.logIndex ?? 'legacy'}_${u.patientId}_${idx}`,
          couponId: coupon.id,
          couponCode: coupon.code,
          couponDiscount: Number(coupon.discount || 0),
          affiliateName: affName || 'Sem responsável',
          affiliatePixOrPhone: affPix,
          affiliateKey: affKey,
          parsedDate: parsed,
          dayKey: parsed ? toLocalDayKey(parsed) : null,
          monthKey: parsed ? toLocalMonthKey(parsed) : null
        });
      });
    });

    // Most recent first
    list.sort((a, b) => {
      const ta = a.parsedDate ? a.parsedDate.getTime() : 0;
      const tb = b.parsedDate ? b.parsedDate.getTime() : 0;
      return tb - ta;
    });

    return list;
  }, [coupons, resolveCouponUsers]);

  // Period matching helper
  const matchesPeriod = (sale: FlatCouponSale): boolean => {
    if (periodMode === 'all') return true;
    if (!sale.parsedDate || !sale.dayKey || !sale.monthKey) return false;
    if (periodMode === 'today') return sale.dayKey === todayKey;
    if (periodMode === 'custom_day') return sale.dayKey === customDay;
    if (periodMode === 'month') return sale.monthKey === currentMonthKey;
    if (periodMode === 'prev_month') return sale.monthKey === prevMonthKey;
    if (periodMode === 'custom_month') return sale.monthKey === customMonth;
    if (periodMode === '7d') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
      return sale.parsedDate.getTime() >= start.getTime();
    }
    return true;
  };

  const periodSales = useMemo(() => allSales.filter(matchesPeriod), [
    allSales,
    periodMode,
    customDay,
    customMonth,
    todayKey,
    currentMonthKey,
    prevMonthKey
  ]);

  const undatedSalesCount = useMemo(
    () => allSales.filter(s => !s.parsedDate).length,
    [allSales]
  );

  const periodLabel = useMemo(() => {
    if (periodMode === 'today') return 'Hoje';
    if (periodMode === '7d') return 'Últimos 7 dias';
    if (periodMode === 'month') return `Mês atual (${MONTHS_SHORT_PT[now.getMonth()]}/${now.getFullYear()})`;
    if (periodMode === 'prev_month') return `Mês anterior (${MONTHS_SHORT_PT[prevMonthDate.getMonth()]}/${prevMonthDate.getFullYear()})`;
    if (periodMode === 'custom_day' && customDay) {
      const [y, m, d] = customDay.split('-');
      return `Dia ${d}/${m}/${y}`;
    }
    if (periodMode === 'custom_month' && customMonth) {
      const [y, m] = customMonth.split('-');
      const mIdx = Math.max(0, Number(m) - 1);
      return `${MONTHS_SHORT_PT[mIdx] || m}/${y}`;
    }
    return 'Todo o período';
  }, [periodMode, customDay, customMonth]);

  // Global KPI metrics
  const kpis = useMemo(() => {
    const todaySales = allSales.filter(s => s.dayKey === todayKey);
    const activeMonthRef = periodMode === 'custom_month'
      ? customMonth
      : periodMode === 'prev_month'
      ? prevMonthKey
      : currentMonthKey;
    const monthSales = allSales.filter(s => s.monthKey === activeMonthRef);

    const todayCount = todaySales.length;
    const todayRevenue = todaySales.reduce((acc, s) => acc + s.price, 0);

    const monthCount = monthSales.length;
    const monthRevenue = monthSales.reduce((acc, s) => acc + s.price, 0);

    const periodCount = periodSales.length;
    const periodRevenue = periodSales.reduce((acc, s) => acc + s.price, 0);
    const periodCommissionTotal = periodSales.reduce((acc, s) => acc + s.commissionValue, 0);
    const periodCommissionPending = periodSales
      .filter(s => !s.commissionPaid)
      .reduce((acc, s) => acc + s.commissionValue, 0);
    const periodCommissionPaid = periodSales
      .filter(s => s.commissionPaid)
      .reduce((acc, s) => acc + s.commissionValue, 0);

    const totalClicks = coupons.reduce((acc, c) => acc + Number(c.linkClicks || 0), 0);
    const allPendingCommission = allSales
      .filter(s => !s.commissionPaid)
      .reduce((acc, s) => acc + s.commissionValue, 0);
    const allPaidCommission = allSales
      .filter(s => s.commissionPaid)
      .reduce((acc, s) => acc + s.commissionValue, 0);

    return {
      todayCount,
      todayRevenue,
      monthCount,
      monthRevenue,
      activeMonthRef,
      periodCount,
      periodRevenue,
      periodCommissionTotal,
      periodCommissionPending,
      periodCommissionPaid,
      totalClicks,
      allPendingCommission,
      allPaidCommission
    };
  }, [allSales, periodSales, coupons, todayKey, currentMonthKey, prevMonthKey, customMonth, periodMode]);

  // Group by Affiliate / Responsible person for Payout Ledger
  const affiliateSummaries = useMemo<AffiliateSummary[]>(() => {
    const map = new Map<string, AffiliateSummary>();

    coupons.forEach((coupon) => {
      const affName = (coupon.affiliateName || '').trim();
      const affPix = (coupon.affiliatePixOrPhone || '').trim();
      const isUnassigned = !affName;
      const key = isUnassigned ? `__unassigned__:${coupon.id}` : affName.toLowerCase();

      if (!map.has(key)) {
        map.set(key, {
          key,
          name: isUnassigned ? `Sem responsável (${coupon.code})` : affName,
          isUnassigned,
          pixOrPhone: affPix,
          coupons: [],
          couponCodes: [],
          salesCountPeriod: 0,
          salesCountToday: 0,
          salesCountMonth: 0,
          salesCountAll: 0,
          revenuePeriod: 0,
          revenueAll: 0,
          commissionTotalPeriod: 0,
          commissionPaidPeriod: 0,
          commissionPendingPeriod: 0,
          commissionPendingAll: 0,
          commissionPaidAll: 0,
          salesPeriod: [],
          unpaidSalesAll: []
        });
      }

      const entry = map.get(key)!;
      entry.coupons.push(coupon);
      entry.couponCodes.push(coupon.code);
      if (!entry.pixOrPhone && affPix) entry.pixOrPhone = affPix;
    });

    allSales.forEach((sale) => {
      const entry = map.get(sale.affiliateKey);
      if (!entry) return;

      entry.salesCountAll += 1;
      entry.revenueAll += sale.price;
      if (sale.dayKey === todayKey) entry.salesCountToday += 1;
      if (sale.monthKey === kpis.activeMonthRef) entry.salesCountMonth += 1;

      if (sale.commissionPaid) {
        entry.commissionPaidAll += sale.commissionValue;
      } else {
        entry.commissionPendingAll += sale.commissionValue;
        if (sale.commissionValue > 0) {
          entry.unpaidSalesAll.push(sale);
        }
      }

      if (matchesPeriod(sale)) {
        entry.salesCountPeriod += 1;
        entry.revenuePeriod += sale.price;
        entry.commissionTotalPeriod += sale.commissionValue;
        entry.salesPeriod.push(sale);
        if (sale.commissionPaid) {
          entry.commissionPaidPeriod += sale.commissionValue;
        } else {
          entry.commissionPendingPeriod += sale.commissionValue;
        }
      }
    });

    return Array.from(map.values()).sort((a, b) => {
      // Highest pending commission first, then highest period revenue, then sales count
      if (b.commissionPendingPeriod !== a.commissionPendingPeriod) {
        return b.commissionPendingPeriod - a.commissionPendingPeriod;
      }
      if (b.commissionPendingAll !== a.commissionPendingAll) {
        return b.commissionPendingAll - a.commissionPendingAll;
      }
      if (b.revenuePeriod !== a.revenuePeriod) {
        return b.revenuePeriod - a.revenuePeriod;
      }
      return b.salesCountAll - a.salesCountAll;
    });
  }, [coupons, allSales, todayKey, kpis.activeMonthRef, periodMode, customDay, customMonth]);

  const peopleAwaitingPayoutCount = useMemo(
    () => affiliateSummaries.filter(a => a.commissionPendingPeriod > 0).length,
    [affiliateSummaries]
  );

  // Chart data: By Day OR By Month
  const timeSeriesData = useMemo(() => {
    if (chartGranularity === 'day') {
      // If a specific month is selected, show every day of that month; otherwise show last 30 days
      const points: Array<{
        key: string;
        label: string;
        fullLabel: string;
        usos: number;
        receita: number;
        comissao: number;
        couponsBreakdown: Record<string, number>;
      }> = [];

      if (periodMode === 'month' || periodMode === 'prev_month' || periodMode === 'custom_month') {
        const refMonth = periodMode === 'custom_month'
          ? customMonth
          : periodMode === 'prev_month'
          ? prevMonthKey
          : currentMonthKey;
        const [yStr, mStr] = refMonth.split('-');
        const year = Number(yStr);
        const monthIdx = Number(mStr) - 1;
        const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();

        for (let d = 1; d <= daysInMonth; d++) {
          const dt = new Date(year, monthIdx, d);
          const dk = toLocalDayKey(dt);
          points.push({
            key: dk,
            label: `${pad2(d)}/${pad2(monthIdx + 1)}`,
            fullLabel: `${pad2(d)}/${pad2(monthIdx + 1)}/${year}`,
            usos: 0,
            receita: 0,
            comissao: 0,
            couponsBreakdown: {}
          });
        }
      } else {
        const daysWindow = periodMode === '7d' ? 7 : 30;
        const anchorDate = periodMode === 'custom_day' && customDay
          ? parseUsageDate(customDay) || now
          : now;
        for (let i = daysWindow - 1; i >= 0; i--) {
          const dt = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate() - i);
          const dk = toLocalDayKey(dt);
          points.push({
            key: dk,
            label: `${pad2(dt.getDate())}/${pad2(dt.getMonth() + 1)}`,
            fullLabel: `${pad2(dt.getDate())}/${pad2(dt.getMonth() + 1)}/${dt.getFullYear()}`,
            usos: 0,
            receita: 0,
            comissao: 0,
            couponsBreakdown: {}
          });
        }
      }

      const pointMap = new Map(points.map(p => [p.key, p]));
      allSales.forEach((s) => {
        if (!s.dayKey) return;
        const pt = pointMap.get(s.dayKey);
        if (!pt) return;
        pt.usos += 1;
        pt.receita = Number((pt.receita + s.price).toFixed(2));
        pt.comissao = Number((pt.comissao + s.commissionValue).toFixed(2));
        pt.couponsBreakdown[s.couponCode] = (pt.couponsBreakdown[s.couponCode] || 0) + 1;
      });

      return points;
    }

    // Monthly granularity: last 12 months (plus any month that exists in data if within window)
    const months: Array<{
      key: string;
      label: string;
      fullLabel: string;
      usos: number;
      receita: number;
      comissao: number;
      couponsBreakdown: Record<string, number>;
    }> = [];

    for (let i = 11; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mk = toLocalMonthKey(dt);
      months.push({
        key: mk,
        label: `${MONTHS_SHORT_PT[dt.getMonth()]}/${String(dt.getFullYear()).slice(-2)}`,
        fullLabel: `${MONTHS_SHORT_PT[dt.getMonth()]} de ${dt.getFullYear()}`,
        usos: 0,
        receita: 0,
        comissao: 0,
        couponsBreakdown: {}
      });
    }

    const monthMap = new Map(months.map(m => [m.key, m]));
    allSales.forEach((s) => {
      if (!s.monthKey) return;
      const pt = monthMap.get(s.monthKey);
      if (!pt) return;
      pt.usos += 1;
      pt.receita = Number((pt.receita + s.price).toFixed(2));
      pt.comissao = Number((pt.comissao + s.commissionValue).toFixed(2));
      pt.couponsBreakdown[s.couponCode] = (pt.couponsBreakdown[s.couponCode] || 0) + 1;
    });

    return months;
  }, [allSales, chartGranularity, periodMode, customDay, customMonth, currentMonthKey, prevMonthKey]);

  // Coupon Ranking for the selected period
  const couponRanking = useMemo(() => {
    return coupons
      .map((c) => {
        const sales = periodSales.filter(s => s.couponId === c.id);
        const todayCount = allSales.filter(s => s.couponId === c.id && s.dayKey === todayKey).length;
        const monthCount = allSales.filter(s => s.couponId === c.id && s.monthKey === kpis.activeMonthRef).length;
        const revenue = sales.reduce((acc, s) => acc + s.price, 0);
        const commissionPending = sales.filter(s => !s.commissionPaid).reduce((acc, s) => acc + s.commissionValue, 0);
        const commissionTotal = sales.reduce((acc, s) => acc + s.commissionValue, 0);
        const clicks = Number(c.linkClicks || 0);
        return {
          coupon: c,
          code: c.code,
          affiliateName: (c.affiliateName || '').trim() || 'Não definido',
          usos: sales.length,
          todayCount,
          monthCount,
          clicks,
          revenue: Number(revenue.toFixed(2)),
          commissionTotal: Number(commissionTotal.toFixed(2)),
          commissionPending: Number(commissionPending.toFixed(2)),
          commPct: Number(c.commissionPercentage || 0)
        };
      })
      .sort((a, b) => {
        if (b.usos !== a.usos) return b.usos - a.usos;
        return b.revenue - a.revenue;
      });
  }, [coupons, periodSales, allSales, todayKey, kpis.activeMonthRef]);

  // Filtered affiliate summaries for Commissions Tab
  const filteredAffiliates = useMemo(() => {
    const q = commissionSearch.trim().toLowerCase();
    return affiliateSummaries.filter((a) => {
      if (commissionFilter === 'pending' && a.commissionPendingPeriod <= 0) return false;
      if (commissionFilter === 'paid' && !(a.commissionPaidPeriod > 0 && a.commissionPendingPeriod <= 0)) return false;
      if (commissionFilter === 'unassigned' && !a.isUnassigned) return false;
      if (q) {
        const hay = `${a.name} ${a.pixOrPhone} ${a.couponCodes.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [affiliateSummaries, commissionFilter, commissionSearch]);

  // Filtered usage history for History Tab
  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return periodSales.filter((s) => {
      if (historyCouponFilter !== 'all' && s.couponId !== historyCouponFilter) return false;
      if (historyAffiliateFilter !== 'all' && s.affiliateKey !== historyAffiliateFilter) return false;
      if (historyOriginFilter === 'link' && !s.viaLink) return false;
      if (historyOriginFilter === 'coupon' && s.viaLink) return false;
      if (historyStatusFilter === 'pending' && (s.commissionPaid || s.commissionValue <= 0)) return false;
      if (historyStatusFilter === 'paid' && (!s.commissionPaid || s.commissionValue <= 0)) return false;
      if (historyStatusFilter === 'zero' && s.commissionValue > 0) return false;
      if (q) {
        const hay = `${s.name} ${s.email} ${s.phone} ${s.couponCode} ${s.affiliateName} ${s.planName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    periodSales,
    historySearch,
    historyCouponFilter,
    historyAffiliateFilter,
    historyOriginFilter,
    historyStatusFilter
  ]);

  // Filtered coupons for Manage Tab
  const filteredManageCoupons = useMemo(() => {
    const q = manageSearch.trim().toLowerCase();
    return coupons.filter((c) => {
      if (manageStatusFilter === 'active' && !c.active) return false;
      if (manageStatusFilter === 'inactive' && c.active) return false;
      if (manageStatusFilter === 'unassigned' && (c.affiliateName || '').trim()) return false;
      if (q) {
        const hay = `${c.code} ${c.affiliateName || ''} ${c.affiliatePixOrPhone || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [coupons, manageSearch, manageStatusFilter]);

  const handleCopyText = (key: string, text: string, toastMsg: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    showToast(toastMsg);
    setTimeout(() => setCopiedKey(null), 2200);
  };

  const handleToggleSingleCommission = async (sale: FlatCouponSale) => {
    const nextPaid = !sale.commissionPaid;
    await setCouponCommissionPaid(sale.couponId, toCommissionInput(sale), nextPaid);
    showToast(
      nextPaid
        ? `Comissão de ${formatBRL(sale.commissionValue)} (${sale.couponCode}) marcada como PAGA.`
        : `Comissão de ${formatBRL(sale.commissionValue)} (${sale.couponCode}) voltou para PENDENTE.`
    );
  };

  const handleSettleAffiliate = async (aff: AffiliateSummary) => {
    const targetSales = aff.salesPeriod.filter(s => !s.commissionPaid && s.commissionValue > 0);
    if (targetSales.length === 0) {
      showToast('Não há comissões pendentes neste período para quitar.');
      setConfirmSettleKey(null);
      return;
    }

    setSettlingKey(aff.key);
    try {
      const grouped = new Map<string, CouponCommissionEntryInput[]>();
      targetSales.forEach((s) => {
        const list = grouped.get(s.couponId) || [];
        list.push(toCommissionInput(s));
        grouped.set(s.couponId, list);
      });

      await setMultipleCouponCommissionsPaid(
        Array.from(grouped.entries()).map(([couponId, entries]) => ({ couponId, entries })),
        true
      );
      const totalSettled = targetSales.reduce((acc, s) => acc + s.commissionValue, 0);
      showToast(`Quitado ${formatBRL(totalSettled)} em comissões para ${aff.name} (${targetSales.length} vendas).`);
    } finally {
      setSettlingKey(null);
      setConfirmSettleKey(null);
    }
  };

  const handleCopyAffiliateWhatsAppReport = (aff: AffiliateSummary) => {
    const lines = [
      `Relatório de Comissões — Mecura (${periodLabel})`,
      `Responsável: ${aff.name}`,
      aff.pixOrPhone ? `PIX / Contato: ${aff.pixOrPhone}` : null,
      `Cupons: ${aff.couponCodes.join(', ')}`,
      ``,
      `• Vendas no período: ${aff.salesCountPeriod}`,
      `• Faturamento gerado: ${formatBRL(aff.revenuePeriod)}`,
      `• Comissão total do período: ${formatBRL(aff.commissionTotalPeriod)}`,
      `• Já pago: ${formatBRL(aff.commissionPaidPeriod)}`,
      `• Saldo a pagar: ${formatBRL(aff.commissionPendingPeriod)}`
    ].filter(Boolean);

    handleCopyText(
      `wa_aff_${aff.key}`,
      lines.join('\n'),
      `Resumo financeiro de ${aff.name} copiado para o WhatsApp!`
    );
  };

  const handleExportCsv = () => {
    const escapeCsv = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;

    if (activeSubTab === 'commissions') {
      const headers = [
        'Responsavel',
        'PIX_ou_WhatsApp',
        'Cupons',
        'Vendas_Hoje',
        'Vendas_Mes',
        'Vendas_Periodo',
        'Faturamento_Periodo_BRL',
        'Comissao_Total_BRL',
        'Comissao_Paga_BRL',
        'Comissao_A_Pagar_BRL'
      ];
      const rows = filteredAffiliates.map(a => [
        a.name,
        a.pixOrPhone || '-',
        a.couponCodes.join(' / '),
        a.salesCountToday,
        a.salesCountMonth,
        a.salesCountPeriod,
        a.revenuePeriod.toFixed(2).replace('.', ','),
        a.commissionTotalPeriod.toFixed(2).replace('.', ','),
        a.commissionPaidPeriod.toFixed(2).replace('.', ','),
        a.commissionPendingPeriod.toFixed(2).replace('.', ',')
      ]);
      const csv = '\uFEFF' + [headers, ...rows].map(r => r.map(escapeCsv).join(';')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Comissoes_Por_Responsavel_${todayKey}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Planilha de comissões por responsável exportada (.csv)!');
      return;
    }

    const headers = [
      'Data_Hora',
      'Cupom',
      'Responsavel',
      'PIX_ou_WhatsApp',
      'Paciente',
      'Email',
      'Telefone',
      'Origem',
      'Plano',
      'Valor_Pago_BRL',
      'Comissao_Pct',
      'Comissao_BRL',
      'Status_Comissao'
    ];
    const source = activeSubTab === 'history' ? filteredHistory : periodSales;
    const rows = source.map(s => [
      formatDateTimeBR(s.parsedDate, s.usedAt),
      s.couponCode,
      s.affiliateName,
      s.affiliatePixOrPhone || '-',
      s.name,
      s.email,
      s.phone,
      s.viaLink ? 'Link Rastreavel' : 'Cupom',
      s.planName,
      s.price.toFixed(2).replace('.', ','),
      `${s.commissionPercentage}%`,
      s.commissionValue.toFixed(2).replace('.', ','),
      s.commissionValue <= 0 ? 'Sem comissao' : s.commissionPaid ? 'Paga' : 'Pendente'
    ]);
    const csv = '\uFEFF' + [headers, ...rows].map(r => r.map(escapeCsv).join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Extrato_Cupons_Mecura_${todayKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Extrato de usos e comissões exportado (.csv)!');
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <Ticket className="w-5 h-5 text-mecura-neon shrink-0" />
            <span>Central de Cupons & Comissões</span>
          </h2>
          <p className="text-xs text-[#8A8A9E] mt-1">
            Controle de repasses por responsável, volume diário e mensal de usos e links rastreáveis em{' '}
            <span className="font-mono text-white/80">{shareDomain}/{sharePathPrefix}/CODIGO</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={() => {
              const portalUrl = `${(shareDomain || window.location.origin).replace(/\/+$/, '')}/parceiro`;
              handleCopyText('portal_url', portalUrl, 'Link do Portal do Parceiro (/parceiro) copiado!');
            }}
            className="px-3.5 py-2 rounded-xl bg-[#161622] hover:bg-[#1E1E2E] text-white border border-mecura-neon/35 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Copiar link do portal de login dos parceiros (/parceiro)"
          >
            {copiedKey === 'portal_url' ? (
              <Check className="w-3.5 h-3.5 text-mecura-neon" />
            ) : (
              <KeyRound className="w-3.5 h-3.5 text-mecura-neon" />
            )}
            <span>{copiedKey === 'portal_url' ? 'Link Copiado' : 'Portal Parceiro'}</span>
          </button>
          <a
            href="/parceiro"
            target="_blank"
            rel="noopener noreferrer"
            className="p-2 rounded-xl bg-[#161622] hover:bg-[#1E1E2E] text-[#8A8A9E] hover:text-mecura-neon border border-[#262636] transition-colors shrink-0"
            title="Abrir Portal do Parceiro em nova aba"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
          <button
            onClick={handleExportCsv}
            className="px-3.5 py-2 rounded-xl bg-[#161622] hover:bg-[#1E1E2E] text-white border border-[#262636] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Exportar relatório atual em CSV para Excel"
          >
            <Download className="w-3.5 h-3.5 text-[#8A8A9E]" />
            <span>Exportar CSV</span>
          </button>
          <Button
            variant="outline"
            onClick={handleRefreshCoupons}
            disabled={isRefreshingCoupons}
            className="border-[#262636] hover:bg-white/5 text-xs text-white whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isRefreshingCoupons ? 'animate-spin text-mecura-neon' : ''}`} />
            {isRefreshingCoupons ? 'Atualizando...' : 'Atualizar'}
          </Button>
          <Button
            onClick={handleOpenCreateCoupon}
            className="bg-mecura-neon text-black font-bold hover:bg-mecura-neon/90 text-xs whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 mr-1.5" /> Novo Cupom + Link
          </Button>
        </div>
      </div>

      {/* Period Filter Bar */}
      <div className="bg-[#12121B] border border-[#262636] rounded-xl px-4 py-3 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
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
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => setPeriodMode(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                periodMode === item.id
                  ? 'bg-mecura-neon text-black font-bold'
                  : 'bg-[#1A1A27] text-[#A0A0B5] hover:text-white hover:bg-[#222233]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <label className="inline-flex items-center gap-1.5 text-[#8A8A9E]">
            <span>Dia exato:</span>
            <input
              type="date"
              value={customDay}
              onChange={(e) => {
                setCustomDay(e.target.value);
                if (e.target.value) setPeriodMode('custom_day');
              }}
              className={`bg-[#0A0A0F] border rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-mecura-neon ${
                periodMode === 'custom_day' ? 'border-mecura-neon' : 'border-[#262636]'
              }`}
            />
          </label>
          <label className="inline-flex items-center gap-1.5 text-[#8A8A9E]">
            <span>Mês exato:</span>
            <input
              type="month"
              value={customMonth}
              onChange={(e) => {
                setCustomMonth(e.target.value);
                if (e.target.value) setPeriodMode('custom_month');
              }}
              className={`bg-[#0A0A0F] border rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-mecura-neon ${
                periodMode === 'custom_month' ? 'border-mecura-neon' : 'border-[#262636]'
              }`}
            />
          </label>
        </div>
      </div>

      {/* KPI Strip — 5 Flat Single-Elevation Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => setPeriodMode('today')}
          className="text-left bg-[#161622] hover:bg-[#1A1A28] border border-[#262636] rounded-xl p-4 transition-colors cursor-pointer"
        >
          <div className="text-xs text-[#8A8A9E] font-medium">Cupons Usados Hoje</div>
          <div className="text-2xl font-bold text-white font-mono tabular-nums mt-1.5">
            {kpis.todayCount}
          </div>
          <div className="text-[11px] text-[#8A8A9E] font-mono tabular-nums mt-1">
            {formatBRL(kpis.todayRevenue)} hoje
          </div>
        </button>

        <button
          type="button"
          onClick={() => setPeriodMode('month')}
          className="text-left bg-[#161622] hover:bg-[#1A1A28] border border-[#262636] rounded-xl p-4 transition-colors cursor-pointer"
        >
          <div className="text-xs text-[#8A8A9E] font-medium">Cupons Usados no Mês</div>
          <div className="text-2xl font-bold text-white font-mono tabular-nums mt-1.5">
            {kpis.monthCount}
          </div>
          <div className="text-[11px] text-[#8A8A9E] font-mono tabular-nums mt-1">
            {formatBRL(kpis.monthRevenue)} · {kpis.activeMonthRef}
          </div>
        </button>

        <div className="bg-[#161622] border border-[#262636] rounded-xl p-4">
          <div className="text-xs text-[#8A8A9E] font-medium">Receita ({periodLabel})</div>
          <div className="text-2xl font-bold text-white font-mono tabular-nums mt-1.5">
            {formatBRL(kpis.periodRevenue)}
          </div>
          <div className="text-[11px] text-[#8A8A9E] font-mono tabular-nums mt-1">
            {kpis.periodCount} vendas · {kpis.totalClicks} cliques totais
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setActiveSubTab('commissions');
            setCommissionFilter('pending');
          }}
          className="text-left bg-[#161622] hover:bg-[#1B2216] border border-mecura-neon/40 rounded-xl p-4 transition-colors cursor-pointer"
        >
          <div className="text-xs text-mecura-neon font-semibold flex items-center justify-between">
            <span>Comissões a Pagar</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </div>
          <div className="text-2xl font-bold text-mecura-neon font-mono tabular-nums mt-1.5">
            {formatBRL(kpis.periodCommissionPending)}
          </div>
          <div className="text-[11px] text-[#9A9AB0] mt-1">
            {peopleAwaitingPayoutCount} {peopleAwaitingPayoutCount === 1 ? 'responsável' : 'responsáveis'} pendente{peopleAwaitingPayoutCount === 1 ? '' : 's'}
          </div>
        </button>

        <div className="bg-[#161622] border border-[#262636] rounded-xl p-4">
          <div className="text-xs text-[#8A8A9E] font-medium">Comissões Pagas</div>
          <div className="text-2xl font-bold text-emerald-400 font-mono tabular-nums mt-1.5">
            {formatBRL(kpis.periodCommissionPaid)}
          </div>
          <div className="text-[11px] text-[#8A8A9E] font-mono tabular-nums mt-1">
            Total gerado: {formatBRL(kpis.periodCommissionTotal)}
          </div>
        </div>
      </div>

      {periodMode !== 'all' && undatedSalesCount > 0 && (
        <div className="bg-[#161622] border border-amber-500/30 rounded-xl px-4 py-2.5 text-xs text-amber-200/90 flex flex-wrap items-center justify-between gap-2">
          <span>
            Existem <strong className="font-mono">{undatedSalesCount}</strong> vendas antigas sem data registrada que aparecem apenas no filtro <strong>Todo o Período</strong>.
          </span>
          <button
            onClick={() => setPeriodMode('all')}
            className="text-amber-300 underline font-semibold cursor-pointer hover:text-amber-200"
          >
            Ver todo o período
          </button>
        </div>
      )}

      {/* Workspace Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#12121B] border border-[#262636] rounded-xl">
        {(
          [
            { id: 'overview', label: 'Gráficos & Resumo', icon: BarChart3, count: null },
            {
              id: 'commissions',
              label: 'Comissões a Pagar (Por Pessoa)',
              icon: Wallet,
              count: peopleAwaitingPayoutCount > 0 ? `${peopleAwaitingPayoutCount} pend.` : null
            },
            { id: 'history', label: 'Cupons Usados (Extrato)', icon: ListChecks, count: `${periodSales.length}` },
            { id: 'manage', label: 'Gerenciar Cupons & Links', icon: SlidersHorizontal, count: `${coupons.length}` }
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-[#222234] text-white border border-mecura-neon/40'
                  : 'text-[#8A8A9E] hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-mecura-neon' : ''}`} />
              <span>{tab.label}</span>
              {tab.count !== null && (
                <span className={`font-mono text-[11px] ${isActive ? 'text-mecura-neon' : 'text-[#6F6F85]'}`}>
                  · {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: GRÁFICOS & RESUMO                                          */}
      {/* ================================================================= */}
      {activeSubTab === 'overview' && (
        <div className="space-y-5">
          {/* Main Time-Series Chart */}
          <div className="bg-[#161622] border border-[#262636] rounded-xl p-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="text-base font-bold text-white">
                  Evolução de Cupons Usados ({chartGranularity === 'day' ? 'Por Dia' : 'Por Mês'})
                </h3>
                <p className="text-xs text-[#8A8A9E] mt-0.5">
                  Acompanhe quantos cupons foram usados em cada {chartGranularity === 'day' ? 'dia' : 'mês'} e o volume financeiro gerado.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex p-0.5 bg-[#0D0D14] border border-[#262636] rounded-lg">
                  <button
                    onClick={() => setChartGranularity('day')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                      chartGranularity === 'day' ? 'bg-mecura-neon text-black font-bold' : 'text-[#8A8A9E] hover:text-white'
                    }`}
                  >
                    Por Dia
                  </button>
                  <button
                    onClick={() => setChartGranularity('month')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                      chartGranularity === 'month' ? 'bg-mecura-neon text-black font-bold' : 'text-[#8A8A9E] hover:text-white'
                    }`}
                  >
                    Por Mês
                  </button>
                </div>

                <div className="inline-flex p-0.5 bg-[#0D0D14] border border-[#262636] rounded-lg">
                  <button
                    onClick={() => setChartMetric('revenue')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                      chartMetric === 'revenue' ? 'bg-[#252538] text-white' : 'text-[#8A8A9E] hover:text-white'
                    }`}
                  >
                    Usos + Receita
                  </button>
                  <button
                    onClick={() => setChartMetric('commission')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                      chartMetric === 'commission' ? 'bg-[#252538] text-white' : 'text-[#8A8A9E] hover:text-white'
                    }`}
                  >
                    Usos + Comissão
                  </button>
                </div>
              </div>
            </div>

            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={timeSeriesData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="#232334" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    stroke="#6F6F85"
                    tick={{ fill: '#8A8A9E', fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: '#262636' }}
                  />
                  <YAxis
                    yAxisId="left"
                    allowDecimals={false}
                    stroke="#6F6F85"
                    tick={{ fill: '#8A8A9E', fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    stroke="#6F6F85"
                    tick={{ fill: '#8A8A9E', fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `R$${v}`}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const pt = payload[0].payload;
                      const usedCodes = Object.entries(pt.couponsBreakdown || {}) as Array<[string, number]>;
                      return (
                        <div className="bg-[#0C0C12] border border-[#2F2F45] rounded-xl p-3 text-xs shadow-xl min-w-[190px]">
                          <div className="font-bold text-white mb-1.5">{pt.fullLabel}</div>
                          <div className="flex justify-between gap-4 py-0.5">
                            <span className="text-[#8A8A9E]">Cupons usados:</span>
                            <span className="font-mono font-bold text-mecura-neon tabular-nums">{pt.usos}</span>
                          </div>
                          <div className="flex justify-between gap-4 py-0.5">
                            <span className="text-[#8A8A9E]">Receita gerada:</span>
                            <span className="font-mono font-semibold text-white tabular-nums">{formatBRL(pt.receita)}</span>
                          </div>
                          <div className="flex justify-between gap-4 py-0.5">
                            <span className="text-[#8A8A9E]">Comissão gerada:</span>
                            <span className="font-mono font-semibold text-amber-300 tabular-nums">{formatBRL(pt.comissao)}</span>
                          </div>
                          {usedCodes.length > 0 && (
                            <div className="mt-2 pt-2 border-t border-white/10 space-y-0.5">
                              <div className="text-[10px] text-[#8A8A9E]">Cupons usados:</div>
                              {usedCodes
                                .sort((a, b) => b[1] - a[1])
                                .slice(0, 5)
                                .map(([code, qty]) => (
                                  <div key={code} className="flex justify-between text-[11px] font-mono">
                                    <span className="text-white">{code}</span>
                                    <span className="text-mecura-neon">{qty}x</span>
                                  </div>
                                ))}
                            </div>
                          )}
                        </div>
                      );
                    }}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="usos"
                    name="Cupons Usados"
                    fill="#A6FF00"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={32}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey={chartMetric === 'revenue' ? 'receita' : 'comissao'}
                    name={chartMetric === 'revenue' ? 'Receita (R$)' : 'Comissão (R$)'}
                    stroke={chartMetric === 'revenue' ? '#38BDF8' : '#F59E0B'}
                    strokeWidth={2.2}
                    dot={{ r: 3, fill: chartMetric === 'revenue' ? '#38BDF8' : '#F59E0B' }}
                    activeDot={{ r: 5 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 2-Column Split: Ranking de Cupons + Resumo Rápido de Pagamentos */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Left 7 cols: Ranking de Cupons */}
            <div className="lg:col-span-7 bg-[#161622] border border-[#262636] rounded-xl p-5 flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-base font-bold text-white">Cupons Mais Usados ({periodLabel})</h3>
                  <p className="text-xs text-[#8A8A9E] mt-0.5">Clique em um cupom para filtrar o extrato detalhado.</p>
                </div>
                <button
                  onClick={() => setActiveSubTab('history')}
                  className="text-xs text-mecura-neon hover:underline font-semibold cursor-pointer whitespace-nowrap"
                >
                  Ver extrato completo
                </button>
              </div>

              {couponRanking.filter(r => r.usos > 0).length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center py-10 text-center text-[#8A8A9E] text-xs">
                  <BarChart3 className="w-8 h-8 mb-2 opacity-30" />
                  <p>Nenhum cupom utilizado em <strong>{periodLabel}</strong>.</p>
                  {periodMode !== 'all' && (
                    <button
                      onClick={() => setPeriodMode('all')}
                      className="mt-2 text-mecura-neon underline font-semibold cursor-pointer"
                    >
                      Mostrar todo o período
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-4 flex-1">
                  <div className="h-[190px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={couponRanking.filter(r => r.usos > 0).slice(0, 7)}
                        layout="vertical"
                        margin={{ top: 0, right: 20, left: 10, bottom: 0 }}
                      >
                        <CartesianGrid stroke="#232334" strokeDasharray="3 3" horizontal={false} />
                        <XAxis
                          type="number"
                          allowDecimals={false}
                          stroke="#6F6F85"
                          tick={{ fill: '#8A8A9E', fontSize: 11 }}
                          tickLine={false}
                        />
                        <YAxis
                          type="category"
                          dataKey="code"
                          width={90}
                          stroke="#6F6F85"
                          tick={{ fill: '#FFFFFF', fontSize: 11, fontWeight: 700 }}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                          content={({ active, payload }) => {
                            if (!active || !payload || !payload.length) return null;
                            const row = payload[0].payload;
                            return (
                              <div className="bg-[#0C0C12] border border-[#2F2F45] rounded-xl p-3 text-xs shadow-xl">
                                <div className="font-bold text-mecura-neon">{row.code}</div>
                                <div className="text-[#8A8A9E] mb-1.5">Responsável: {row.affiliateName}</div>
                                <div className="font-mono text-white">Usos: {row.usos} (Hoje: {row.todayCount} · Mês: {row.monthCount})</div>
                                <div className="font-mono text-sky-300">Receita: {formatBRL(row.revenue)}</div>
                                <div className="font-mono text-amber-300">Comissão pendente: {formatBRL(row.commissionPending)}</div>
                              </div>
                            );
                          }}
                        />
                        <Bar dataKey="usos" radius={[0, 5, 5, 0]} maxBarSize={22}>
                          {couponRanking.filter(r => r.usos > 0).slice(0, 7).map((entry, idx) => (
                            <Cell key={entry.code} fill={idx === 0 ? '#A6FF00' : idx === 1 ? '#38BDF8' : '#64748B'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Compact tabular list under chart */}
                  <div className="overflow-x-auto border-t border-[#262636] pt-3">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-[#8A8A9E] text-left border-b border-[#232334]">
                          <th className="py-2 font-medium">Cupom</th>
                          <th className="py-2 font-medium">Responsável</th>
                          <th className="py-2 font-medium text-right">Hoje</th>
                          <th className="py-2 font-medium text-right">Mês</th>
                          <th className="py-2 font-medium text-right">Período</th>
                          <th className="py-2 font-medium text-right">Receita</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E1E2C]">
                        {couponRanking.slice(0, 8).map((r) => (
                          <tr
                            key={r.coupon.id}
                            onClick={() => {
                              setHistoryCouponFilter(r.coupon.id);
                              setActiveSubTab('history');
                            }}
                            className="hover:bg-white/[0.03] cursor-pointer transition-colors"
                          >
                            <td className="py-2 font-mono font-bold text-mecura-neon">{r.code}</td>
                            <td className="py-2 text-white/90 truncate max-w-[140px]">{r.affiliateName}</td>
                            <td className="py-2 text-right font-mono tabular-nums text-white">{r.todayCount}</td>
                            <td className="py-2 text-right font-mono tabular-nums text-white">{r.monthCount}</td>
                            <td className="py-2 text-right font-mono tabular-nums font-bold text-mecura-neon">{r.usos}</td>
                            <td className="py-2 text-right font-mono tabular-nums text-white">{formatBRL(r.revenue)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Right 5 cols: Quem Precisa Receber Agora */}
            <div className="lg:col-span-5 bg-[#161622] border border-[#262636] rounded-xl p-5 flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-base font-bold text-white">Resumo de Pagamentos</h3>
                  <p className="text-xs text-[#8A8A9E] mt-0.5">Quanto pagar para cada responsável ({periodLabel}).</p>
                </div>
                <button
                  onClick={() => setActiveSubTab('commissions')}
                  className="text-xs text-mecura-neon hover:underline font-semibold cursor-pointer whitespace-nowrap"
                >
                  Abrir fechamento
                </button>
              </div>

              {affiliateSummaries.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-xs text-[#8A8A9E] py-10">
                  Nenhum cupom cadastrado ainda.
                </div>
              ) : (
                <div className="divide-y divide-[#232334] flex-1">
                  {affiliateSummaries.slice(0, 7).map((aff) => (
                    <div key={aff.key} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">
                          {aff.name}
                        </div>
                        <div className="text-[11px] text-[#8A8A9E] truncate mt-0.5">
                          {aff.couponCodes.join(', ')} · {aff.salesCountPeriod} {aff.salesCountPeriod === 1 ? 'venda' : 'vendas'} · Fat. {formatBRL(aff.revenuePeriod)}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className={`text-sm font-bold font-mono tabular-nums ${
                          aff.commissionPendingPeriod > 0 ? 'text-mecura-neon' : 'text-[#8A8A9E]'
                        }`}>
                          {formatBRL(aff.commissionPendingPeriod)}
                        </div>
                        <div className="text-[10px] text-[#8A8A9E]">
                          {aff.commissionPendingPeriod > 0 ? 'A pagar' : aff.commissionPaidPeriod > 0 ? 'Quitado' : 'Sem comissão'}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4 pt-3 border-t border-[#262636] flex items-center justify-between">
                <span className="text-xs text-[#8A8A9E]">Total pendente ({periodLabel})</span>
                <span className="text-base font-bold font-mono tabular-nums text-mecura-neon">
                  {formatBRL(kpis.periodCommissionPending)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: COMISSÕES A PAGAR (POR PESSOA / RESPONSÁVEL)               */}
      {/* ================================================================= */}
      {activeSubTab === 'commissions' && (
        <div className="bg-[#161622] border border-[#262636] rounded-xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[#262636] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-mecura-neon" />
                <span>Folha de Comissões por Responsável ({periodLabel})</span>
              </h3>
              <p className="text-xs text-[#8A8A9E] mt-0.5">
                Veja exatamente quanto pagar para cada pessoa, copie a chave PIX ou dê baixa em todas as pendências com um clique.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8A8A9E] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={commissionSearch}
                  onChange={(e) => setCommissionSearch(e.target.value)}
                  placeholder="Buscar pessoa, PIX ou cupom..."
                  className="bg-[#0A0A0F] border border-[#262636] rounded-lg pl-8 pr-3 py-1.5 text-xs text-white w-56 focus:outline-none focus:border-mecura-neon"
                />
              </div>

              <div className="inline-flex p-0.5 bg-[#0D0D14] border border-[#262636] rounded-lg text-xs">
                {(
                  [
                    { id: 'all', label: 'Todos' },
                    { id: 'pending', label: 'A Pagar' },
                    { id: 'paid', label: 'Quitados' },
                    { id: 'unassigned', label: 'Sem Responsável' }
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setCommissionFilter(f.id)}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      commissionFilter === f.id ? 'bg-[#252538] text-white' : 'text-[#8A8A9E] hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredAffiliates.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#8A8A9E]">
              <Wallet className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p className="text-white font-semibold text-sm">Nenhum responsável encontrado neste filtro</p>
              <p className="mt-1">Tente mudar o filtro de status ou selecione "Todo o Período".</p>
            </div>
          ) : (
            <div className="divide-y divide-[#232334]">
              {filteredAffiliates.map((aff) => {
                const isOpen = !!expandedAffiliates[aff.key];
                const isConfirming = confirmSettleKey === aff.key;
                const isSettling = settlingKey === aff.key;
                const pctSet = Array.from(new Set(aff.coupons.map(c => Number(c.commissionPercentage || 0))));
                const pctText = pctSet.map(p => `${p}%`).join(' / ');

                return (
                  <div key={aff.key} className="transition-colors">
                    {/* Main Affiliate Ledger Row */}
                    <div className="p-4 sm:px-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4 hover:bg-white/[0.02]">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span className="text-sm font-bold text-white">{aff.name}</span>
                          <span className="text-xs text-[#8A8A9E]">·</span>
                          <span className="text-xs font-mono text-mecura-neon font-semibold">
                            {aff.couponCodes.join(', ')}
                          </span>
                          <span className="text-xs text-[#8A8A9E]">·</span>
                          <span className="text-xs text-[#A0A0B5] font-mono">
                            Comissão: {pctText}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-[#8A8A9E]">
                          {aff.pixOrPhone ? (
                            <span className="inline-flex items-center gap-1.5">
                              <span>PIX / Contato: <strong className="text-white/90 font-mono">{aff.pixOrPhone}</strong></span>
                              <button
                                onClick={() => handleCopyText(`pix_${aff.key}`, aff.pixOrPhone, `PIX/contato de ${aff.name} copiado!`)}
                                className="text-mecura-neon hover:underline font-semibold cursor-pointer"
                              >
                                {copiedKey === `pix_${aff.key}` ? 'Copiado' : 'Copiar'}
                              </button>
                            </span>
                          ) : (
                            <span className="text-amber-300/80">
                              Chave PIX não cadastrada
                            </span>
                          )}
                          <span>·</span>
                          <span className="font-mono tabular-nums">
                            Hoje: <strong className="text-white">{aff.salesCountToday}</strong> · Mês: <strong className="text-white">{aff.salesCountMonth}</strong> · Período: <strong className="text-white">{aff.salesCountPeriod}</strong>
                          </span>
                        </div>
                      </div>

                      {/* Financial Columns (Tabular) */}
                      <div className="grid grid-cols-3 gap-4 sm:gap-6 shrink-0 xl:text-right">
                        <div>
                          <div className="text-[11px] text-[#8A8A9E]">Faturamento</div>
                          <div className="text-sm font-semibold text-white font-mono tabular-nums mt-0.5">
                            {formatBRL(aff.revenuePeriod)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-[#8A8A9E]">Já Pago</div>
                          <div className="text-sm font-semibold text-emerald-400 font-mono tabular-nums mt-0.5">
                            {formatBRL(aff.commissionPaidPeriod)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-[#8A8A9E]">A Pagar Agora</div>
                          <div className={`text-base font-bold font-mono tabular-nums mt-0.5 ${
                            aff.commissionPendingPeriod > 0 ? 'text-mecura-neon' : 'text-[#8A8A9E]'
                          }`}>
                            {formatBRL(aff.commissionPendingPeriod)}
                          </div>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {aff.isUnassigned ? (
                          <button
                            onClick={() => handleOpenEditCoupon(aff.coupons[0])}
                            className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/35 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Definir Responsável / %</span>
                          </button>
                        ) : (
                          <>
                            {aff.commissionPendingPeriod > 0 && (
                              isConfirming ? (
                                <div className="inline-flex items-center gap-1.5 bg-emerald-500/15 border border-emerald-500/40 rounded-lg px-2.5 py-1.5 text-xs">
                                  <span className="text-emerald-200 font-semibold">Confirmar baixa?</span>
                                  <button
                                    disabled={isSettling}
                                    onClick={() => handleSettleAffiliate(aff)}
                                    className="px-2 py-0.5 rounded bg-emerald-500 text-black font-bold hover:bg-emerald-400 cursor-pointer"
                                  >
                                    {isSettling ? 'Salvando...' : 'Sim, Pago'}
                                  </button>
                                  <button
                                    onClick={() => setConfirmSettleKey(null)}
                                    className="px-1.5 py-0.5 text-[#A0A0B5] hover:text-white cursor-pointer"
                                  >
                                    Não
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={() => setConfirmSettleKey(aff.key)}
                                  className="px-3 py-1.5 rounded-lg bg-mecura-neon hover:bg-mecura-neon/90 text-black font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                >
                                  <CheckCircle className="w-3.5 h-3.5" />
                                  <span>Quitar {formatBRL(aff.commissionPendingPeriod)}</span>
                                </button>
                              )
                            )}

                            <button
                              onClick={() => handleCopyAffiliateWhatsAppReport(aff)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#1F1F2E] hover:bg-[#28283B] text-white border border-[#2F2F45] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                              title="Copiar resumo formatado para enviar no WhatsApp do responsável"
                            >
                              {copiedKey === `wa_aff_${aff.key}` ? (
                                <Check className="w-3.5 h-3.5 text-mecura-neon" />
                              ) : (
                                <Share2 className="w-3.5 h-3.5 text-[#8A8A9E]" />
                              )}
                              <span>Resumo WhatsApp</span>
                            </button>

                            <button
                              onClick={() => handleOpenEditCoupon(aff.coupons[0])}
                              className="p-1.5 rounded-lg bg-[#1F1F2E] hover:bg-[#28283B] text-[#A0A0B5] hover:text-white border border-[#2F2F45] cursor-pointer"
                              title="Editar responsável, PIX ou % de comissão"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}

                        {aff.salesPeriod.length > 0 && (
                          <button
                            onClick={() => setExpandedAffiliates(prev => ({ ...prev, [aff.key]: !prev[aff.key] }))}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0E0E16] hover:bg-[#1E1E2E] text-[#A0A0B5] hover:text-white border border-[#262636] text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <span>Vendas ({aff.salesPeriod.length})</span>
                            {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Expanded Individual Sales Table for this Affiliate */}
                    {isOpen && aff.salesPeriod.length > 0 && (
                      <div className="bg-[#0E0E16] border-t border-[#232334] px-4 sm:px-6 py-3 overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="text-[#8A8A9E] text-left border-b border-[#232334]">
                              <th className="py-2 pr-3 font-medium">Data</th>
                              <th className="py-2 pr-3 font-medium">Cupom</th>
                              <th className="py-2 pr-3 font-medium">Paciente</th>
                              <th className="py-2 pr-3 font-medium">Plano</th>
                              <th className="py-2 pr-3 font-medium text-right">Valor Pago</th>
                              <th className="py-2 pr-3 font-medium text-right">Comissão</th>
                              <th className="py-2 font-medium text-right">Status do Repasse</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#1A1A26]">
                            {aff.salesPeriod.map((sale) => (
                              <tr key={sale.saleUid} className="hover:bg-white/[0.02]">
                                <td className="py-2.5 pr-3 font-mono tabular-nums text-[#8A8A9E] whitespace-nowrap">
                                  {formatDateTimeBR(sale.parsedDate, sale.usedAt)}
                                </td>
                                <td className="py-2.5 pr-3 font-mono font-bold text-mecura-neon whitespace-nowrap">
                                  {sale.couponCode}
                                </td>
                                <td className="py-2.5 pr-3">
                                  <div className="text-white font-medium">{sale.name}</div>
                                  <div className="text-[11px] text-[#8A8A9E]">{sale.email}</div>
                                </td>
                                <td className="py-2.5 pr-3 text-[#C5C5D8]">{sale.planName}</td>
                                <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-white whitespace-nowrap">
                                  {formatBRL(sale.price)}
                                </td>
                                <td className="py-2.5 pr-3 text-right font-mono tabular-nums font-semibold text-amber-300 whitespace-nowrap">
                                  <div>{formatBRL(sale.commissionValue)} ({sale.commissionPercentage}%)</div>
                                  {(sale.hasExcludedServices || sale.isCappedToVipBase) && (
                                    <div className="text-[10px] font-normal text-[#8A8A9E]">
                                      {sale.commissionValue <= 0
                                        ? (sale.exclusionNote || 'Sem comissão')
                                        : `base líq. ${formatBRL(sale.commissionBaseAmount ?? 0)}${sale.exclusionNote ? ` · ${sale.exclusionNote}` : ''}`}
                                    </div>
                                  )}
                                </td>
                                <td className="py-2.5 text-right whitespace-nowrap">
                                  {sale.commissionValue > 0 ? (
                                    <button
                                      onClick={() => handleToggleSingleCommission(sale)}
                                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                                        sale.commissionPaid
                                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 hover:bg-emerald-500/25'
                                          : 'bg-amber-500/15 text-amber-300 border border-amber-500/35 hover:bg-amber-500/25'
                                      }`}
                                      title="Clique para alternar entre Pago e Pendente"
                                    >
                                      {sale.commissionPaid ? 'Paga (Desfazer)' : 'Marcar como Paga'}
                                    </button>
                                  ) : (
                                    <span className="text-[#6F6F85]">0% configurado</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Footer Summary Bar */}
          <div className="bg-[#11111A] border-t border-[#262636] px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs">
            <span className="text-[#8A8A9E]">
              Exibindo <strong className="text-white font-mono">{filteredAffiliates.length}</strong>{' '}
              {filteredAffiliates.length === 1 ? 'responsável' : 'responsáveis'} · Período: <strong className="text-white">{periodLabel}</strong>
            </span>
            <div className="flex flex-wrap items-center gap-5 font-mono tabular-nums">
              <span className="text-[#8A8A9E]">
                Faturamento: <strong className="text-white">{formatBRL(filteredAffiliates.reduce((a, b) => a + b.revenuePeriod, 0))}</strong>
              </span>
              <span className="text-[#8A8A9E]">
                Pago: <strong className="text-emerald-400">{formatBRL(filteredAffiliates.reduce((a, b) => a + b.commissionPaidPeriod, 0))}</strong>
              </span>
              <span className="text-mecura-neon font-bold">
                Total a Pagar: {formatBRL(filteredAffiliates.reduce((a, b) => a + b.commissionPendingPeriod, 0))}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: HISTÓRICO DE CUPONS USADOS (EXTRATO FILTRÁVEL)             */}
      {/* ================================================================= */}
      {activeSubTab === 'history' && (
        <div className="bg-[#161622] border border-[#262636] rounded-xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[#262636] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white">Extrato de Cupons Utilizados ({periodLabel})</h3>
                <p className="text-xs text-[#8A8A9E] mt-0.5">
                  Consulte cada cupom aplicado, quem usou, o valor pago e clique no status para dar baixa na comissão.
                </p>
              </div>
              {(historySearch || historyCouponFilter !== 'all' || historyAffiliateFilter !== 'all' || historyStatusFilter !== 'all' || historyOriginFilter !== 'all') && (
                <button
                  onClick={() => {
                    setHistorySearch('');
                    setHistoryCouponFilter('all');
                    setHistoryAffiliateFilter('all');
                    setHistoryStatusFilter('all');
                    setHistoryOriginFilter('all');
                  }}
                  className="text-xs text-mecura-neon hover:underline font-semibold cursor-pointer self-start"
                >
                  Limpar filtros
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <div className="relative lg:col-span-2">
                <Search className="w-3.5 h-3.5 text-[#8A8A9E] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Buscar paciente, e-mail, cupom ou responsável..."
                  className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg pl-8 pr-3 py-2 text-xs text-white focus:outline-none focus:border-mecura-neon"
                />
              </div>

              <select
                value={historyCouponFilter}
                onChange={(e) => setHistoryCouponFilter(e.target.value)}
                className="bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-mecura-neon"
              >
                <option value="all">Todos os cupons</option>
                {coupons.map(c => (
                  <option key={c.id} value={c.id}>Cupom: {c.code}</option>
                ))}
              </select>

              <select
                value={historyAffiliateFilter}
                onChange={(e) => setHistoryAffiliateFilter(e.target.value)}
                className="bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-mecura-neon"
              >
                <option value="all">Todos os responsáveis</option>
                {affiliateSummaries.map(a => (
                  <option key={a.key} value={a.key}>{a.name}</option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={historyStatusFilter}
                  onChange={(e) => setHistoryStatusFilter(e.target.value as any)}
                  className="bg-[#0A0A0F] border border-[#262636] rounded-lg px-2 py-2 text-xs text-white focus:outline-none focus:border-mecura-neon"
                >
                  <option value="all">Comissão: Todas</option>
                  <option value="pending">Pendentes</option>
                  <option value="paid">Pagas</option>
                  <option value="zero">Sem comissão</option>
                </select>
                <select
                  value={historyOriginFilter}
                  onChange={(e) => setHistoryOriginFilter(e.target.value as any)}
                  className="bg-[#0A0A0F] border border-[#262636] rounded-lg px-2 py-2 text-xs text-white focus:outline-none focus:border-mecura-neon"
                >
                  <option value="all">Origem: Todas</option>
                  <option value="link">Via Link</option>
                  <option value="coupon">Cupom Manual</option>
                </select>
              </div>
            </div>
          </div>

          {filteredHistory.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#8A8A9E]">
              <ListChecks className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p className="text-white font-semibold text-sm">Nenhum uso de cupom encontrado</p>
              <p className="mt-1">Ajuste o período ou limpe os filtros para visualizar outros registros.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#11111A] text-[#8A8A9E] text-left border-b border-[#262636]">
                    <th className="py-3 px-4 font-medium">Data / Hora</th>
                    <th className="py-3 px-3 font-medium">Cupom</th>
                    <th className="py-3 px-3 font-medium">Responsável</th>
                    <th className="py-3 px-3 font-medium">Paciente</th>
                    <th className="py-3 px-3 font-medium">Plano</th>
                    <th className="py-3 px-3 font-medium text-right">Valor Pago</th>
                    <th className="py-3 px-3 font-medium text-right">Comissão</th>
                    <th className="py-3 px-4 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E1E2C]">
                  {filteredHistory.map((sale) => (
                    <tr key={sale.saleUid} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 px-4 font-mono tabular-nums text-[#8A8A9E] whitespace-nowrap">
                        {formatDateTimeBR(sale.parsedDate, sale.usedAt)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-mecura-neon">{sale.couponCode}</div>
                        <div className="text-[11px] text-[#8A8A9E]">
                          {sale.viaLink ? 'Via link' : 'Cupom'} · {sale.couponDiscount}% off
                        </div>
                      </td>
                      <td className="py-3 px-3 text-white/90 max-w-[160px] truncate">
                        {sale.affiliateName}
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-white font-medium">{sale.name}</div>
                        <div className="text-[11px] text-[#8A8A9E]">
                          {sale.email}
                          {sale.phone && sale.phone !== 'N/A' ? ` · ${sale.phone}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[#C5C5D8] whitespace-nowrap">{sale.planName}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-white font-semibold whitespace-nowrap">
                        {formatBRL(sale.price)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {sale.commissionValue > 0 ? (
                          <div>
                            <span className="text-amber-300 font-semibold">
                              {formatBRL(sale.commissionValue)}{' '}
                              <span className="text-[#8A8A9E] font-normal">({sale.commissionPercentage}%)</span>
                            </span>
                            {(sale.hasExcludedServices || sale.isCappedToVipBase) && (
                              <div className="text-[10px] font-normal text-[#8A8A9E]">
                                base líq. {formatBRL(sale.commissionBaseAmount ?? 0)}
                                {sale.exclusionNote ? ` · ${sale.exclusionNote}` : ''}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div>
                            <span className="text-[#6F6F85]">R$ 0,00</span>
                            {sale.exclusionNote && (
                              <div className="text-[10px] font-normal text-[#8A8A9E]">{sale.exclusionNote}</div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {sale.commissionValue > 0 ? (
                          <button
                            onClick={() => handleToggleSingleCommission(sale)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                              sale.commissionPaid
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 hover:bg-emerald-500/25'
                                : 'bg-amber-500/15 text-amber-300 border border-amber-500/35 hover:bg-amber-500/25'
                            }`}
                          >
                            {sale.commissionPaid ? 'Paga' : 'Pendente'}
                          </button>
                        ) : (
                          <span className="text-[#6F6F85]">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Totals Footer */}
          <div className="bg-[#11111A] border-t border-[#262636] px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs">
            <span className="text-[#8A8A9E]">
              <strong className="text-white font-mono">{filteredHistory.length}</strong>{' '}
              {filteredHistory.length === 1 ? 'uso listado' : 'usos listados'}
            </span>
            <div className="flex flex-wrap items-center gap-5 font-mono tabular-nums">
              <span className="text-[#8A8A9E]">
                Receita: <strong className="text-white">{formatBRL(filteredHistory.reduce((a, s) => a + s.price, 0))}</strong>
              </span>
              <span className="text-[#8A8A9E]">
                Comissão Pendente:{' '}
                <strong className="text-mecura-neon">
                  {formatBRL(filteredHistory.filter(s => !s.commissionPaid).reduce((a, s) => a + s.commissionValue, 0))}
                </strong>
              </span>
              <span className="text-[#8A8A9E]">
                Comissão Paga:{' '}
                <strong className="text-emerald-400">
                  {formatBRL(filteredHistory.filter(s => s.commissionPaid).reduce((a, s) => a + s.commissionValue, 0))}
                </strong>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: GERENCIAR CUPONS & LINKS RASTREÁVEIS                       */}
      {/* ================================================================= */}
      {activeSubTab === 'manage' && (
        <div className="space-y-4">
          {/* Collapsible Official Domain Bar */}
          <div className="bg-[#161622] border border-[#262636] rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowDomainConfig(prev => !prev)}
              className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Link2 className="w-4 h-4 text-mecura-neon shrink-0" />
                <span className="text-xs font-semibold text-white">Domínio Oficial & QR Code do Site</span>
                <span className="text-xs text-[#8A8A9E] font-mono truncate hidden sm:inline">
                  · {shareDomain}/{sharePathPrefix}/CODIGO
                </span>
              </div>
              <span className="text-xs text-[#8A8A9E] inline-flex items-center gap-1 shrink-0">
                {showDomainConfig ? 'Ocultar' : 'Configurar'}
                {showDomainConfig ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </span>
            </button>

            {showDomainConfig && (
              <div className="px-4 pb-4 pt-2 border-t border-[#232334] flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
                <input
                  type="text"
                  value={shareDomain}
                  onChange={(e) => setShareDomain(e.target.value)}
                  placeholder="https://mecura.sementesagrada.com"
                  className="flex-1 bg-[#0A0A0F] border border-[#2B2B3D] rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-mecura-neon"
                />
                <select
                  value={sharePathPrefix}
                  onChange={(e) => {
                    const nextPrefix = e.target.value as 'convite' | 'c' | 'cupom';
                    handleSaveShareDomain(shareDomain, nextPrefix);
                  }}
                  className="bg-[#0A0A0F] border border-[#2B2B3D] rounded-lg px-3 py-2 text-xs text-mecura-neon font-bold focus:outline-none focus:border-mecura-neon"
                >
                  <option value="convite">/convite/CODIGO</option>
                  <option value="cupom">/cupom/CODIGO</option>
                  <option value="c">/c/CODIGO (Curto)</option>
                </select>
                <button
                  onClick={() => handleSaveShareDomain(shareDomain, sharePathPrefix)}
                  className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-bold border border-white/15 cursor-pointer shrink-0"
                >
                  Salvar Domínio
                </button>
                <button
                  onClick={() =>
                    handleDownloadQrCodePng(
                      `${(shareDomain || 'https://mecura.sementesagrada.com').replace(/\/+$/, '')}/`,
                      'QRCode_Mecura_Oficial_1024px.png'
                    )
                  }
                  className="px-3.5 py-2 rounded-lg bg-mecura-neon/15 hover:bg-mecura-neon/25 text-mecura-neon text-xs font-bold border border-mecura-neon/35 cursor-pointer shrink-0 inline-flex items-center justify-center gap-1.5"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>QR Code do Site</span>
                </button>
              </div>
            )}
          </div>

          {/* Search & Status Filters */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="relative flex-1 max-w-md">
              <Search className="w-3.5 h-3.5 text-[#8A8A9E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={manageSearch}
                onChange={(e) => setManageSearch(e.target.value)}
                placeholder="Buscar cupom, responsável ou PIX..."
                className="w-full bg-[#161622] border border-[#262636] rounded-lg pl-8 pr-3 py-2 text-xs text-white focus:outline-none focus:border-mecura-neon"
              />
            </div>

            <div className="inline-flex p-0.5 bg-[#12121B] border border-[#262636] rounded-lg text-xs self-start">
              {(
                [
                  { id: 'all', label: `Todos (${coupons.length})` },
                  { id: 'active', label: 'Ativos' },
                  { id: 'inactive', label: 'Inativos' },
                  { id: 'unassigned', label: 'Sem Responsável' }
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setManageStatusFilter(f.id)}
                  className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    manageStatusFilter === f.id ? 'bg-[#252538] text-white' : 'text-[#8A8A9E] hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Clean Coupon List */}
          {filteredManageCoupons.length === 0 ? (
            <div className="bg-[#161622] border border-[#262636] p-10 rounded-xl text-center text-[#8A8A9E] text-xs">
              <Ticket className="w-8 h-8 mx-auto mb-2 opacity-30 text-mecura-neon" />
              <p className="text-sm font-semibold text-white">Nenhum cupom encontrado</p>
              <p className="mt-1">Crie um novo cupom ou limpe o filtro de busca.</p>
            </div>
          ) : (
            <div className="bg-[#161622] border border-[#262636] rounded-xl divide-y divide-[#232334] overflow-hidden">
              {filteredManageCoupons.map((coupon) => {
                const cSalesAll = allSales.filter(s => s.couponId === coupon.id);
                const cSalesPeriod = periodSales.filter(s => s.couponId === coupon.id);
                const cToday = cSalesAll.filter(s => s.dayKey === todayKey).length;
                const cMonth = cSalesAll.filter(s => s.monthKey === kpis.activeMonthRef).length;
                const realCount = cSalesAll.length > 0 ? cSalesAll.length : (coupon.usedCount || 0);
                const cRevenue = cSalesPeriod.reduce((a, s) => a + s.price, 0);
                const cPending = cSalesPeriod.filter(s => !s.commissionPaid).reduce((a, s) => a + s.commissionValue, 0);
                const commPct = Number(coupon.commissionPercentage || 0);
                const shareUrl = buildShareableCouponUrl(coupon);
                const isLinkOpen = !!expandedCouponLinks[coupon.id];

                return (
                  <div key={coupon.id} className="p-4 sm:px-5 space-y-3">
                    <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                      {/* Identity & Metadata (Zero-Pill clean separators) */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span className="font-mono font-black text-lg text-mecura-neon tracking-wide">
                            {coupon.code}
                          </span>
                          <span className={`text-xs font-semibold ${coupon.active ? 'text-emerald-400' : 'text-red-400'}`}>
                            {coupon.active ? 'Ativo' : 'Inativo'}
                          </span>
                          <span className="text-xs text-[#6F6F85]">·</span>
                          <span className="text-xs text-white font-semibold">
                            {coupon.discount}% desconto
                          </span>
                          <span className="text-xs text-[#6F6F85]">·</span>
                          <span className="text-xs text-[#A0A0B5]">
                            Comissão {commPct}%
                          </span>
                          {coupon.quantity && coupon.quantity > 0 ? (
                            <>
                              <span className="text-xs text-[#6F6F85]">·</span>
                              <span className="text-xs font-mono text-[#A0A0B5]">
                                {realCount}/{coupon.quantity} usos
                              </span>
                            </>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1 text-xs text-[#8A8A9E]">
                          <span>
                            Responsável:{' '}
                            <strong className={coupon.affiliateName ? 'text-white' : 'text-amber-300'}>
                              {coupon.affiliateName || 'Não definido'}
                            </strong>
                            {coupon.affiliatePixOrPhone ? ` (${coupon.affiliatePixOrPhone})` : ''}
                          </span>
                          <span>·</span>
                          <span className="font-mono tabular-nums">
                            Hoje: <strong className="text-white">{cToday}</strong> · Mês: <strong className="text-white">{cMonth}</strong> · Total: <strong className="text-white">{realCount}</strong> · Cliques: <strong className="text-sky-300">{coupon.linkClicks || 0}</strong>
                          </span>
                          <span>·</span>
                          <span className="font-mono">
                            Portal:{' '}
                            {coupon.portalUsername ? (
                              <strong className="text-mecura-neon">{coupon.portalUsername}</strong>
                            ) : (
                              <span className="text-[#6F6F85]">sem login</span>
                            )}
                          </span>
                        </div>
                      </div>

                      {/* Financial Summary */}
                      <div className="flex items-center gap-5 shrink-0 font-mono tabular-nums text-xs">
                        <div>
                          <div className="text-[10px] text-[#8A8A9E]">Receita ({periodLabel})</div>
                          <div className="text-sm font-bold text-white">{formatBRL(cRevenue)}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#8A8A9E]">A Pagar</div>
                          <div className={`text-sm font-bold ${cPending > 0 ? 'text-mecura-neon' : 'text-[#8A8A9E]'}`}>
                            {formatBRL(cPending)}
                          </div>
                        </div>
                      </div>

                      {/* Clean Action Bar */}
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          onClick={() =>
                            handleCopyText(`url_${coupon.id}`, shareUrl, `Link do cupom ${coupon.code} copiado!`)
                          }
                          className="px-3 py-1.5 rounded-lg bg-mecura-neon text-black font-bold text-xs hover:bg-mecura-neon/90 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          {copiedKey === `url_${coupon.id}` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedKey === `url_${coupon.id}` ? 'Copiado' : 'Copiar Link'}</span>
                        </button>

                        {coupon.portalUsername && coupon.portalPassword ? (
                          <button
                            onClick={() => {
                              const portalUrl = `${(shareDomain || window.location.origin).replace(/\/+$/, '')}/parceiro`;
                              const accessMsg = `Olá${coupon.affiliateName ? ` ${coupon.affiliateName}` : ''}! Seu acesso ao Portal de Parceiro Mecura:\n\n🔗 Painel de Cliques, Vendas e Comissões:\n${portalUrl}\n👤 Usuário: ${coupon.portalUsername}\n🔑 Senha: ${coupon.portalPassword}\n\n🎟️ Cupom: ${coupon.code} (${coupon.discount}% OFF)\n🌐 Link Rastreável:\n${shareUrl}`;
                              handleCopyText(
                                `access_${coupon.id}`,
                                accessMsg,
                                `Acesso do parceiro (${coupon.portalUsername}) copiado!`
                              );
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-mecura-neon/10 hover:bg-mecura-neon/20 text-mecura-neon border border-mecura-neon/35 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            title={`Usuário: ${coupon.portalUsername} • Clique para copiar acesso completo`}
                          >
                            {copiedKey === `access_${coupon.id}` ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <KeyRound className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedKey === `access_${coupon.id}` ? 'Acesso Copiado' : 'Copiar Acesso'}</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => handleOpenEditCoupon(coupon)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#1F1F2E] hover:bg-[#28283B] text-[#C5C5D8] hover:text-white border border-[#2F2F45] text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            title="Criar usuário e senha para este parceiro acessar o portal"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                            <span>Criar Login</span>
                          </button>
                        )}

                        <button
                          onClick={() => setExpandedCouponLinks(prev => ({ ...prev, [coupon.id]: !prev[coupon.id] }))}
                          className="px-2.5 py-1.5 rounded-lg bg-[#1F1F2E] hover:bg-[#28283B] text-white border border-[#2F2F45] text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Link2 className="w-3.5 h-3.5 text-mecura-neon" />
                          <span>Link & QR</span>
                        </button>

                        <button
                          onClick={() => handleOpenEditCoupon(coupon)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#1F1F2E] hover:bg-[#28283B] text-white border border-[#2F2F45] text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          title="Editar responsável, login/senha, PIX e porcentagem de comissão"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-mecura-neon" />
                          <span>Editar</span>
                        </button>

                        <button
                          onClick={async () => {
                            await updateCoupon(coupon.id, { active: !coupon.active });
                            showToast(coupon.active ? `Cupom ${coupon.code} desativado.` : `Cupom ${coupon.code} ativado.`);
                          }}
                          className="p-1.5 rounded-lg bg-[#1F1F2E] hover:bg-[#28283B] border border-[#2F2F45] cursor-pointer"
                          title={coupon.active ? 'Desativar cupom' : 'Ativar cupom'}
                        >
                          {coupon.active ? (
                            <XCircle className="w-4 h-4 text-amber-400" />
                          ) : (
                            <CheckCircle className="w-4 h-4 text-emerald-400" />
                          )}
                        </button>

                        {confirmDeleteId === coupon.id ? (
                          <div className="inline-flex items-center gap-1.5 bg-red-500/15 border border-red-500/35 px-2.5 py-1 rounded-lg text-xs">
                            <button
                              onClick={async () => {
                                await deleteCoupon(coupon.id);
                                setConfirmDeleteId(null);
                                showToast(`Cupom ${coupon.code} excluído.`);
                              }}
                              className="font-bold text-red-400 hover:text-red-300 cursor-pointer"
                            >
                              Excluir
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-[#8A8A9E] hover:text-white cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmDeleteId(coupon.id)}
                            className="p-1.5 rounded-lg bg-[#1F1F2E] hover:bg-red-500/15 text-[#8A8A9E] hover:text-red-400 border border-[#2F2F45] cursor-pointer"
                            title="Excluir cupom"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Expandable Link / Destination / WhatsApp / QR Drawer */}
                    {isLinkOpen && (
                      <div className="bg-[#0E0E16] border border-[#232334] rounded-lg p-3.5 space-y-2.5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                          <span className="font-mono text-mecura-neon break-all select-all">{shareUrl}</span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[#8A8A9E]">Destino:</span>
                            <select
                              value={couponLinkDestMap[coupon.id] || coupon.targetPlan || 'all'}
                              onChange={(e) => setCouponLinkDestMap(prev => ({ ...prev, [coupon.id]: e.target.value }))}
                              className="bg-[#161622] border border-[#2B2B3D] rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-mecura-neon"
                            >
                              <option value="all">Início / Triagem Completa</option>
                              <option value="checkout">Checkout Geral de Planos</option>
                              <option value="basic">Checkout Essencial (R$ 49,90)</option>
                              <option value="premium">Checkout VIP + HC (R$ 249,90)</option>
                              <option value="complete">Checkout Completo 360° (R$ 387,00)</option>
                              <option value="psychologist">Checkout Psicólogo (R$ 150,00)</option>
                            </select>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => {
                              const msg = `Realize sua consulta médica canábica na Mecura com ${coupon.discount}% de desconto usando o cupom *${coupon.code}*!\n\nAcesse pelo link com desconto automático:\n${shareUrl}`;
                              handleCopyText(`msg_${coupon.id}`, msg, `Texto de divulgação do cupom ${coupon.code} copiado!`);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#1A1A28] hover:bg-[#232336] text-white border border-[#2F2F45] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5 text-mecura-neon" />
                            <span>{copiedKey === `msg_${coupon.id}` ? 'Texto Copiado' : 'Copiar Texto p/ WhatsApp'}</span>
                          </button>

                          <button
                            onClick={() =>
                              handleDownloadQrCodeBrandedCard(
                                shareUrl,
                                `Cupom ${coupon.code} • ${coupon.discount}% de Desconto Automático`,
                                `QRCode_Cupom_${coupon.code}.png`
                              )
                            }
                            className="px-3 py-1.5 rounded-lg bg-mecura-neon/15 hover:bg-mecura-neon/25 text-mecura-neon border border-mecura-neon/30 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            <span>Baixar QR Code</span>
                          </button>

                          {cSalesAll.length > 0 && (
                            <button
                              onClick={() => {
                                setHistoryCouponFilter(coupon.id);
                                setActiveSubTab('history');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[#C5C5D8] text-xs font-medium cursor-pointer"
                            >
                              Ver {cSalesAll.length} {cSalesAll.length === 1 ? 'paciente rastreado' : 'pacientes rastreados'}
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
