import React, { useEffect, useMemo, useState } from 'react';
import {
  Leaf,
  Plus,
  RefreshCw,
  CheckCircle,
  Clock,
  Copy,
  Check,
  ExternalLink,
  Trash2,
  Search,
  Upload,
  FileText,
  UserCheck,
  Users,
  AlertTriangle,
  Share2,
  ShieldCheck,
  X
} from 'lucide-react';
import { fetchApi } from '../utils/apiClient';
import { Button } from './ui/Button';

export interface SouCannabisAssociateRecord {
  id: number;
  associateId: string;
  mode?: 'self' | 'patient';
  signed: boolean;
  signingLink?: string;
  submissionStatus?: string;
  mecuraPatientId?: string;
  createdAt?: string;
  updatedAt?: string;
  lastCheckedAt?: string;
  associate?: {
    id: number;
    user_code?: string;
    name_associate?: string;
    lastname_associate?: string;
    email_account?: string;
    cpf_associate?: string;
    rg_associate?: string;
    birthday_associate?: string;
    mobile_number?: string;
    street?: string;
    number?: string;
    neighborhood?: string;
    city?: string;
    state?: string;
    cep?: string;
    marital_status?: string;
    nationality?: string;
    emiiter_rg_associate?: string;
    responsable_type?: string;
    contract?: string;
  } | null;
  patient?: {
    id?: number;
    user_code?: string;
    name_associate?: string;
    lastname_associate?: string;
    cpf_associate?: string;
    rg_associate?: string;
    birthday_associate?: string;
  } | null;
  documents?: Array<{ key: string; file_id?: string; name?: string }>;
}

interface SouCannabisAssociateManagerProps {
  variant: 'admin' | 'patient';
  patients?: any[];
  currentPatient?: {
    id?: string;
    name?: string;
    email?: string;
    cpf?: string;
    phone?: string;
    birthDate?: string;
  };
  showToast?: (msg: string) => void;
  onClose?: () => void;
}

interface UploadedFileState {
  name: string;
  size: number;
  type: string;
  data: string;
}

const BRAZIL_UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS',
  'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC',
  'SP', 'SE', 'TO'
];

const MARITAL_OPTIONS = [
  { value: 'solteiro', label: 'Solteiro(a)' },
  { value: 'casado', label: 'Casado(a)' },
  { value: 'divorciado', label: 'Divorciado(a)' },
  { value: 'viuvo', label: 'Viúvo(a)' },
  { value: 'uniao estavel', label: 'União Estável' }
];

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/gif']);

const OPTIONAL_DOC_SLOTS: Array<{ key: string; label: string; hint: string }> = [
  { key: 'prescription', label: 'Receita Médica', hint: 'Prescrição nacional (opcional)' },
  { key: 'imported_prescription', label: 'Receita Importação', hint: 'Se aplicável (opcional)' },
  { key: 'report_indication', label: 'Laudo de Indicação', hint: 'Laudo médico inicial (opcional)' },
  { key: 'report_evolution', label: 'Laudo de Evolução', hint: 'Relatório evolutivo (opcional)' },
  { key: 'anvisa', label: 'Autorização ANVISA', hint: 'Documento ANVISA (opcional)' }
];

function isSafeHttpsUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function splitFullName(fullName: string): { first: string; last: string } {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: '', last: '' };
  if (parts.length === 1) return { first: parts[0], last: '' };
  return { first: parts[0], last: parts.slice(1).join(' ') };
}

function formatDateBR(raw?: string): string {
  if (!raw) return '—';
  const d = new Date(raw);
  if (isNaN(d.getTime())) return raw;
  return `${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
}

export const SouCannabisAssociateManager: React.FC<SouCannabisAssociateManagerProps> = ({
  variant,
  patients = [],
  currentPatient,
  showToast,
  onClose
}) => {
  const notify = (msg: string) => {
    if (showToast) showToast(msg);
    else setInlineFeedback({ type: 'info', text: msg });
  };

  const [inlineFeedback, setInlineFeedback] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [statusInfo, setStatusInfo] = useState<{
    loading: boolean;
    configured: boolean;
    apiBase: string;
    scopes: string[];
    tested?: boolean;
  }>({
    loading: true,
    configured: false,
    apiBase: 'https://kunk-api-associados-production.up.railway.app',
    scopes: []
  });

  const [testingAuth, setTestingAuth] = useState(false);
  const [subTab, setSubTab] = useState<'list' | 'create'>(variant === 'admin' ? 'list' : 'create');

  // Associates list
  const [associates, setAssociates] = useState<SouCannabisAssociateRecord[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [listSearch, setListSearch] = useState('');
  const [listFilter, setListFilter] = useState<'all' | 'pending' | 'signed'>('all');
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [lookupId, setLookupId] = useState('');
  const [lookingUp, setLookingUp] = useState(false);

  // Registration form state
  const initialSplit = splitFullName(currentPatient?.name || '');
  const [regMode, setRegMode] = useState<'self' | 'patient'>('self');
  const [responsableType, setResponsableType] = useState<'another' | 'pet'>('another');
  const [selectedMecuraPatientId, setSelectedMecuraPatientId] = useState<string>(currentPatient?.id || '');

  const [fields, setFields] = useState({
    name_associate: initialSplit.first,
    lastname_associate: initialSplit.last,
    cpf_associate: currentPatient?.cpf || '',
    rg_associate: '',
    emiiter_rg_associate: 'SSP',
    birthday_associate: currentPatient?.birthDate || '',
    mobile_number: currentPatient?.phone || '',
    email_account: currentPatient?.email || '',
    marital_status: 'solteiro',
    nationality: 'brasileira',
    cep: '',
    street: '',
    number: '',
    neighborhood: '',
    city: '',
    state: 'SP'
  });

  const [patientFields, setPatientFields] = useState({
    name_associate: '',
    lastname_associate: '',
    cpf_associate: '',
    rg_associate: '',
    birthday_associate: ''
  });

  const [files, setFiles] = useState<Record<string, UploadedFileState>>({});
  const [submitting, setSubmitting] = useState(false);
  const [lookingUpCep, setLookingUpCep] = useState(false);
  const [createdResult, setCreatedResult] = useState<SouCannabisAssociateRecord | null>(null);

  const loadStatusAndList = async () => {
    setLoadingList(true);
    try {
      const statusRes = await fetchApi('/api/soucannabis/status');
      const statusJson = await statusRes.json().catch(() => ({}));
      setStatusInfo({
        loading: false,
        configured: Boolean(statusJson.configured),
        apiBase: statusJson.apiBase || 'https://kunk-api-associados-production.up.railway.app',
        scopes: Array.isArray(statusJson.scopes) ? statusJson.scopes : []
      });

      const listUrl =
        variant === 'patient' && currentPatient?.id
          ? `/api/soucannabis/associates?mecuraPatientId=${encodeURIComponent(currentPatient.id)}`
          : '/api/soucannabis/associates';
      const listRes = await fetchApi(listUrl);
      const listJson = await listRes.json().catch(() => ({}));
      const list: SouCannabisAssociateRecord[] = Array.isArray(listJson.associates) ? listJson.associates : [];
      setAssociates(list);
      if (variant === 'patient' && list.length > 0) {
        setSubTab('list');
      }
    } catch {
      setStatusInfo(prev => ({ ...prev, loading: false }));
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    loadStatusAndList();
  }, [variant, currentPatient?.id]);

  const handleTestAuth = async () => {
    setTestingAuth(true);
    setInlineFeedback(null);
    try {
      const res = await fetchApi('/api/soucannabis/test-auth', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.connected) {
        setStatusInfo(prev => ({
          ...prev,
          configured: true,
          tested: true,
          scopes: Array.isArray(data.scopes) ? data.scopes : prev.scopes
        }));
        const msg = `Conexão autenticada com a Sou Cannabis! Escopos: ${(data.scopes || []).join(', ') || 'ativos'}.`;
        setInlineFeedback({ type: 'success', text: msg });
        notify(msg);
      } else {
        const msg = data.message || 'Falha ao autenticar na API da Sou Cannabis.';
        setInlineFeedback({ type: 'error', text: msg });
      }
    } catch {
      setInlineFeedback({ type: 'error', text: 'Erro de rede ao testar conexão com a Sou Cannabis.' });
    } finally {
      setTestingAuth(false);
    }
  };

  const handlePrefillFromPatient = (patientId: string) => {
    setSelectedMecuraPatientId(patientId);
    if (!patientId) return;
    const p = patients.find((item) => item.id === patientId);
    if (!p) return;

    const split = splitFullName(p.name || p.answers?.fullName || '');
    const addr = p.approvedPharmacyOrder?.deliveryAddress || p.address || {};
    setFields(prev => ({
      ...prev,
      name_associate: split.first || prev.name_associate,
      lastname_associate: split.last || prev.lastname_associate,
      cpf_associate: p.cpf || p.answers?.cpf || prev.cpf_associate,
      mobile_number: p.phone || p.answers?.phone || prev.mobile_number,
      email_account: p.email || p.answers?.email || prev.email_account,
      birthday_associate: p.birthDate || p.answers?.birthDate || prev.birthday_associate,
      cep: addr.cep || prev.cep,
      street: addr.street || prev.street,
      number: addr.number || prev.number,
      neighborhood: addr.neighborhood || prev.neighborhood,
      city: addr.city || prev.city,
      state: addr.state || prev.state
    }));
    notify(`Dados de ${p.name || 'paciente'} preenchidos no formulário.`);
  };

  const handleCepLookup = async () => {
    const cleanCep = fields.cep.replace(/\D/g, '');
    if (cleanCep.length !== 8) {
      setInlineFeedback({ type: 'error', text: 'Digite um CEP válido com 8 dígitos para buscar o endereço.' });
      return;
    }
    setLookingUpCep(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
      const data = await res.json();
      if (data && !data.erro) {
        setFields(prev => ({
          ...prev,
          street: data.logradouro || prev.street,
          neighborhood: data.bairro || prev.neighborhood,
          city: data.localidade || prev.city,
          state: data.uf || prev.state
        }));
      } else {
        setInlineFeedback({ type: 'error', text: 'CEP não encontrado. Preencha o endereço manualmente.' });
      }
    } catch {
      setInlineFeedback({ type: 'error', text: 'Não foi possível consultar o CEP automaticamente.' });
    } finally {
      setLookingUpCep(false);
    }
  };

  const handleFilePick = (key: string, fileList: FileList | null) => {
    if (!fileList || !fileList[0]) return;
    const file = fileList[0];

    if (file.size > MAX_FILE_BYTES) {
      setInlineFeedback({ type: 'error', text: `O arquivo "${file.name}" excede o limite máximo de 10 MB.` });
      return;
    }
    if (file.type && !ALLOWED_MIME_TYPES.has(file.type)) {
      setInlineFeedback({ type: 'error', text: 'Apenas arquivos JPG, PNG, GIF ou PDF são aceitos pela Sou Cannabis.' });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result) {
        setFiles(prev => ({
          ...prev,
          [key]: {
            name: file.name,
            size: file.size,
            type: file.type || 'application/pdf',
            data: result
          }
        }));
        setInlineFeedback(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveFile = (key: string) => {
    setFiles(prev => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSubmitAssociate = async (e: React.FormEvent) => {
    e.preventDefault();
    setInlineFeedback(null);
    setCreatedResult(null);

    if (!files.identity?.data || !files.proof_of_address?.data) {
      setInlineFeedback({
        type: 'error',
        text: 'Os documentos obrigatórios (Documento de Identidade e Comprovante de Endereço) precisam ser anexados.'
      });
      return;
    }
    if (regMode === 'patient' && !files.patient_identity?.data) {
      setInlineFeedback({
        type: 'error',
        text: 'No cadastro de responsável por paciente, o Documento de Identidade do Paciente também é obrigatório.'
      });
      return;
    }

    setSubmitting(true);
    try {
      const payloadFiles: Record<string, { name: string; type: string; data: string }> = {};
      Object.entries(files).forEach(([k, f]) => {
        if (regMode === 'self' && k === 'patient_identity') return;
        payloadFiles[k] = { name: f.name, type: f.type, data: f.data };
      });

      const res = await fetchApi('/api/soucannabis/associates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: regMode,
          mecuraPatientId: selectedMecuraPatientId || currentPatient?.id || '',
          fields: {
            ...fields,
            responsable_type: regMode === 'self' ? 'himself' : responsableType
          },
          ...(regMode === 'patient' ? { patient: patientFields } : {}),
          files: payloadFiles
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        const detailErrors = Array.isArray(data.errors) && data.errors.length > 0
          ? ` (${data.errors.map((err: any) => `${err.field}: ${err.message}`).join(' · ')})`
          : '';
        setInlineFeedback({
          type: 'error',
          text: `${data.message || 'Não foi possível concluir o cadastro na Sou Cannabis.'}${detailErrors}`
        });
        return;
      }

      const newRec: SouCannabisAssociateRecord = data.record || {
        id: data.associate?.id,
        associateId: String(data.associate?.id || ''),
        mode: regMode,
        signed: false,
        signingLink: data.term?.signing_link || data.associate?.contract || '',
        submissionStatus: data.term?.submission_status || 'sent',
        associate: data.associate,
        patient: data.patient,
        documents: data.documents || [],
        createdAt: new Date().toISOString()
      };

      setCreatedResult(newRec);
      setAssociates(prev => [newRec, ...prev.filter(a => String(a.id) !== String(newRec.id))]);
      setFiles({});
      setInlineFeedback({
        type: 'success',
        text: `Associado #${newRec.id} cadastrado na Sou Cannabis! Entregue o link abaixo para assinatura do Termo de Adesão.`
      });
      notify(`Associado #${newRec.id} cadastrado com sucesso na Sou Cannabis!`);
    } catch {
      setInlineFeedback({ type: 'error', text: 'Erro de comunicação com o servidor ao enviar cadastro.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckStatus = async (id: string | number) => {
    const cleanId = String(id).trim();
    if (!/^\d+$/.test(cleanId)) return;
    setCheckingId(cleanId);
    setInlineFeedback(null);
    try {
      const res = await fetchApi(`/api/soucannabis/associates/${cleanId}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setInlineFeedback({ type: 'error', text: data.message || 'Erro ao consultar associado.' });
        return;
      }
      const updated: SouCannabisAssociateRecord = data.record;
      setAssociates(prev => {
        const exists = prev.some(a => String(a.id) === cleanId);
        if (exists) return prev.map(a => (String(a.id) === cleanId ? updated : a));
        return [updated, ...prev];
      });
      notify(
        updated.signed
          ? `Associado #${cleanId}: Termo de Adesão ASSINADO!`
          : `Associado #${cleanId}: ainda aguardando assinatura do termo.`
      );
    } catch {
      setInlineFeedback({ type: 'error', text: 'Erro de rede ao consultar status.' });
    } finally {
      setCheckingId(null);
    }
  };

  const handleLookupById = async () => {
    const cleanId = lookupId.trim();
    if (!/^\d+$/.test(cleanId)) {
      setInlineFeedback({ type: 'error', text: 'Digite um ID numérico válido da Sou Cannabis.' });
      return;
    }
    setLookingUp(true);
    await handleCheckStatus(cleanId);
    setLookupId('');
    setLookingUp(false);
  };

  const handleDeleteAssociate = async (id: string | number) => {
    const cleanId = String(id).trim();
    setDeletingId(cleanId);
    setInlineFeedback(null);
    try {
      const res = await fetchApi(`/api/soucannabis/associates/${cleanId}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setInlineFeedback({ type: 'error', text: data.message || 'Não foi possível excluir o associado.' });
        return;
      }
      setAssociates(prev => prev.filter(a => String(a.id) !== cleanId));
      setConfirmDeleteId(null);
      notify(`Associado #${cleanId} removido da Sou Cannabis e termo cancelado.`);
    } catch {
      setInlineFeedback({ type: 'error', text: 'Erro de rede ao tentar excluir associado.' });
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopy = (key: string, text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    notify(label);
    setTimeout(() => setCopiedKey(null), 2200);
  };

  const filteredAssociates = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    return associates.filter((a) => {
      if (listFilter === 'signed' && !a.signed) return false;
      if (listFilter === 'pending' && a.signed) return false;
      if (q) {
        const hay = `${a.id} ${a.associate?.name_associate || ''} ${a.associate?.lastname_associate || ''} ${a.associate?.email_account || ''} ${a.associate?.cpf_associate || ''} ${a.patient?.name_associate || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [associates, listSearch, listFilter]);

  const signedCount = associates.filter(a => a.signed).length;
  const pendingCount = associates.length - signedCount;

  return (
    <div className={variant === 'admin' ? 'max-w-7xl mx-auto space-y-5' : 'space-y-4'}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2">
            <Leaf className="w-5 h-5 text-mecura-neon shrink-0" />
            <span>Associação Sou Cannabis</span>
          </h2>
          <p className="text-xs text-[#8A8A9E] mt-0.5">
            {variant === 'admin'
              ? 'Cadastro integrado de associados, emissão do link de assinatura do termo de adesão e acompanhamento em tempo real.'
              : 'Realize seu cadastro oficial na Associação Sou Cannabis e receba o link do Termo de Adesão na hora.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {variant === 'admin' && (
            <>
              <button
                type="button"
                onClick={handleTestAuth}
                disabled={testingAuth}
                className="px-3 py-2 rounded-xl bg-[#161622] hover:bg-[#1E1E2E] text-white border border-[#262636] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className={`w-3.5 h-3.5 ${statusInfo.configured ? 'text-mecura-neon' : 'text-amber-400'}`} />
                <span>{testingAuth ? 'Testando...' : 'Testar Conexão'}</span>
              </button>
              <Button
                variant="outline"
                onClick={loadStatusAndList}
                disabled={loadingList}
                className="border-[#262636] hover:bg-white/5 text-xs text-white whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loadingList ? 'animate-spin text-mecura-neon' : ''}`} />
                Atualizar
              </Button>
              <Button
                onClick={() => {
                  setCreatedResult(null);
                  setSubTab('create');
                }}
                className="bg-mecura-neon text-black font-bold hover:bg-mecura-neon/90 text-xs whitespace-nowrap"
              >
                <Plus className="w-4 h-4 mr-1.5" /> Novo Associado
              </Button>
            </>
          )}
          {variant === 'patient' && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-[#161622] hover:bg-white/10 text-[#8A8A9E] hover:text-white border border-[#262636] cursor-pointer"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Server configuration notice (only shown when env secrets aren't set yet) */}
      {!statusInfo.loading && !statusInfo.configured && (
        <div className="bg-[#161622] border border-amber-500/35 rounded-xl p-4 text-xs space-y-1.5">
          <div className="flex items-center gap-2 text-amber-300 font-bold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Credenciais da Sou Cannabis pendentes nas variáveis de ambiente do servidor</span>
          </div>
          <p className="text-[#B8B8CC] leading-relaxed">
            Por segurança, as chaves da associação ficam protegidas somente no servidor. Configure{' '}
            <code className="font-mono text-white">SOUCANNABIS_CLIENT_ID</code> e{' '}
            <code className="font-mono text-white">SOUCANNABIS_CLIENT_SECRET</code> (com{' '}
            <code className="font-mono text-white">SOUCANNABIS_API_BASE={statusInfo.apiBase}</code>) nas variáveis de ambiente do servidor (Hostinger / AI Studio Secrets) e clique em <strong>Testar Conexão</strong>.
          </p>
        </div>
      )}

      {/* Feedback Banner */}
      {inlineFeedback && (
        <div
          className={`rounded-xl px-4 py-3 text-xs border flex items-center justify-between gap-3 ${
            inlineFeedback.type === 'error'
              ? 'bg-red-500/10 border-red-500/35 text-red-200'
              : inlineFeedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
              : 'bg-[#161622] border-[#262636] text-white'
          }`}
        >
          <span>{inlineFeedback.text}</span>
          <button
            type="button"
            onClick={() => setInlineFeedback(null)}
            className="text-white/60 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Admin KPI Strip */}
      {variant === 'admin' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-[#161622] border border-[#262636] rounded-xl p-4">
            <div className="text-xs text-[#8A8A9E]">Total Cadastrados</div>
            <div className="text-2xl font-bold text-white font-mono tabular-nums mt-1">{associates.length}</div>
            <div className="text-[11px] text-[#8A8A9E] mt-0.5">Via plataforma Mecura</div>
          </div>
          <div className="bg-[#161622] border border-[#262636] rounded-xl p-4">
            <div className="text-xs text-[#8A8A9E]">Termos Assinados</div>
            <div className="text-2xl font-bold text-emerald-400 font-mono tabular-nums mt-1">{signedCount}</div>
            <div className="text-[11px] text-[#8A8A9E] mt-0.5">Associados ativos</div>
          </div>
          <div className="bg-[#161622] border border-mecura-neon/35 rounded-xl p-4">
            <div className="text-xs text-mecura-neon font-semibold">Aguardando Assinatura</div>
            <div className="text-2xl font-bold text-mecura-neon font-mono tabular-nums mt-1">{pendingCount}</div>
            <div className="text-[11px] text-[#8A8A9E] mt-0.5">Entregar link do termo</div>
          </div>
          <div className="bg-[#161622] border border-[#262636] rounded-xl p-4">
            <div className="text-xs text-[#8A8A9E]">Integração API</div>
            <div className={`text-sm font-bold mt-1.5 ${statusInfo.configured ? 'text-emerald-400' : 'text-amber-300'}`}>
              {statusInfo.loading ? 'Verificando...' : statusInfo.configured ? 'Pronta no Servidor' : 'Aguardando Env Vars'}
            </div>
            <div className="text-[11px] text-[#8A8A9E] font-mono truncate mt-0.5">{statusInfo.apiBase}</div>
          </div>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-1 bg-[#12121B] border border-[#262636] rounded-xl">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('list')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
              subTab === 'list'
                ? 'bg-[#222234] text-white border border-mecura-neon/40'
                : 'text-[#8A8A9E] hover:text-white border border-transparent'
            }`}
          >
            <Users className={`w-3.5 h-3.5 ${subTab === 'list' ? 'text-mecura-neon' : ''}`} />
            <span>{variant === 'admin' ? 'Associados Cadastrados' : 'Meu Cadastro & Termo'}</span>
            <span className="font-mono text-[11px] text-[#8A8A9E]">· {associates.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('create')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
              subTab === 'create'
                ? 'bg-[#222234] text-white border border-mecura-neon/40'
                : 'text-[#8A8A9E] hover:text-white border border-transparent'
            }`}
          >
            <UserCheck className={`w-3.5 h-3.5 ${subTab === 'create' ? 'text-mecura-neon' : ''}`} />
            <span>{variant === 'admin' ? 'Cadastrar Associado' : 'Novo Cadastro Sou Cannabis'}</span>
          </button>
        </div>

        {variant === 'admin' && subTab === 'list' && (
          <div className="flex items-center gap-1.5 pr-1">
            <input
              type="text"
              value={lookupId}
              onChange={(e) => setLookupId(e.target.value.replace(/\D/g, ''))}
              placeholder="Consultar ID..."
              className="bg-[#0A0A0F] border border-[#262636] rounded-lg px-2.5 py-1.5 text-xs font-mono text-white w-32 focus:outline-none focus:border-mecura-neon"
            />
            <button
              type="button"
              onClick={handleLookupById}
              disabled={lookingUp || !lookupId}
              className="px-2.5 py-1.5 rounded-lg bg-[#1F1F2E] hover:bg-[#28283B] text-white border border-[#2F2F45] text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {lookingUp ? '...' : 'Buscar ID'}
            </button>
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* TAB: LIST / STATUS                                                */}
      {/* ================================================================= */}
      {subTab === 'list' && (
        <div className="bg-[#161622] border border-[#262636] rounded-xl overflow-hidden">
          {variant === 'admin' && (
            <div className="p-4 border-b border-[#262636] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="relative flex-1 max-w-md">
                <Search className="w-3.5 h-3.5 text-[#8A8A9E] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={listSearch}
                  onChange={(e) => setListSearch(e.target.value)}
                  placeholder="Buscar por nome, CPF, e-mail ou ID..."
                  className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-mecura-neon"
                />
              </div>

              <div className="inline-flex p-0.5 bg-[#0D0D14] border border-[#262636] rounded-lg text-xs">
                {(
                  [
                    { id: 'all', label: 'Todos' },
                    { id: 'pending', label: 'Aguardando' },
                    { id: 'signed', label: 'Assinados' }
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setListFilter(f.id)}
                    className={`px-3 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                      listFilter === f.id ? 'bg-[#252538] text-white' : 'text-[#8A8A9E] hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {loadingList ? (
            <div className="p-10 text-center text-xs text-[#8A8A9E]">Carregando cadastros...</div>
          ) : filteredAssociates.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#8A8A9E] space-y-2">
              <Leaf className="w-8 h-8 mx-auto opacity-30 text-mecura-neon" />
              <p className="text-sm font-semibold text-white">Nenhum associado Sou Cannabis cadastrado ainda</p>
              <p>Clique em "Cadastrar Associado" para enviar os dados e gerar o link oficial do Termo de Adesão.</p>
              <button
                type="button"
                onClick={() => setSubTab('create')}
                className="mt-2 px-4 py-2 rounded-lg bg-mecura-neon text-black font-bold text-xs cursor-pointer"
              >
                Iniciar Cadastro Agora
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#232334]">
              {filteredAssociates.map((rec) => {
                const fullName = `${rec.associate?.name_associate || ''} ${rec.associate?.lastname_associate || ''}`.trim() || 'Associado';
                const patientName = rec.patient
                  ? `${rec.patient.name_associate || ''} ${rec.patient.lastname_associate || ''}`.trim()
                  : '';
                const signingUrl = rec.signingLink || rec.associate?.contract || '';
                const safeUrl = isSafeHttpsUrl(signingUrl) ? signingUrl : '';
                const isChecking = checkingId === String(rec.id);
                const isDeleting = deletingId === String(rec.id);
                const isConfirmDel = confirmDeleteId === String(rec.id);

                return (
                  <div key={rec.associateId || rec.id} className="p-4 sm:px-5 space-y-3 hover:bg-white/[0.02] transition-colors">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span className="font-mono font-bold text-xs text-mecura-neon">ID #{rec.id}</span>
                          <span className="text-sm font-bold text-white">{fullName}</span>
                          <span className="text-xs text-[#6F6F85]">·</span>
                          <span className={`text-xs font-semibold inline-flex items-center gap-1 ${rec.signed ? 'text-emerald-400' : 'text-amber-300'}`}>
                            {rec.signed ? <CheckCircle className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                            {rec.signed ? 'Termo Assinado' : 'Aguardando Assinatura'}
                          </span>
                          {patientName && (
                            <>
                              <span className="text-xs text-[#6F6F85]">·</span>
                              <span className="text-xs text-sky-300">Paciente: {patientName}</span>
                            </>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-1 text-xs text-[#8A8A9E]">
                          <span>{rec.associate?.email_account || '—'}</span>
                          <span>·</span>
                          <span className="font-mono tabular-nums">CPF: {rec.associate?.cpf_associate || '—'}</span>
                          {rec.associate?.mobile_number && (
                            <>
                              <span>·</span>
                              <span className="font-mono tabular-nums">{rec.associate.mobile_number}</span>
                            </>
                          )}
                          <span>·</span>
                          <span className="font-mono tabular-nums">Criado: {formatDateBR(rec.createdAt)}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCheckStatus(rec.id)}
                          disabled={isChecking}
                          className="px-3 py-1.5 rounded-lg bg-[#1F1F2E] hover:bg-[#28283B] text-white border border-[#2F2F45] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 text-mecura-neon ${isChecking ? 'animate-spin' : ''}`} />
                          <span>{isChecking ? 'Consultando...' : 'Consultar Status'}</span>
                        </button>

                        {safeUrl && (
                          <>
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 rounded-lg bg-mecura-neon text-black font-bold text-xs hover:bg-mecura-neon/90 inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>{rec.signed ? 'Ver Termo' : 'Assinar Termo'}</span>
                            </a>

                            <button
                              type="button"
                              onClick={() => handleCopy(`link_${rec.id}`, safeUrl, 'Link de assinatura copiado!')}
                              className="px-2.5 py-1.5 rounded-lg bg-[#1F1F2E] hover:bg-[#28283B] text-white border border-[#2F2F45] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                            >
                              {copiedKey === `link_${rec.id}` ? <Check className="w-3.5 h-3.5 text-mecura-neon" /> : <Copy className="w-3.5 h-3.5 text-[#8A8A9E]" />}
                              <span>{copiedKey === `link_${rec.id}` ? 'Copiado' : 'Copiar Link'}</span>
                            </button>

                            {variant === 'admin' && (
                              <button
                                type="button"
                                onClick={() => {
                                  const msg = `Olá, ${rec.associate?.name_associate || ''}! Seu cadastro na Associação Sou Cannabis foi realizado pela Mecura.\n\nPara concluir sua adesão, acesse o link abaixo e assine o Termo de Adesão:\n${safeUrl}`;
                                  handleCopy(`wa_${rec.id}`, msg, 'Mensagem com link de assinatura copiada para o WhatsApp!');
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-[#1F1F2E] hover:bg-[#28283B] text-white border border-[#2F2F45] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                              >
                                <Share2 className="w-3.5 h-3.5 text-mecura-neon" />
                                <span>WhatsApp</span>
                              </button>
                            )}
                          </>
                        )}

                        {variant === 'admin' && (
                          isConfirmDel ? (
                            <div className="inline-flex items-center gap-1.5 bg-red-500/15 border border-red-500/35 px-2.5 py-1 rounded-lg text-xs">
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => handleDeleteAssociate(rec.id)}
                                className="font-bold text-red-400 hover:text-red-300 cursor-pointer"
                              >
                                {isDeleting ? 'Excluindo...' : 'Confirmar'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-[#8A8A9E] hover:text-white cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(String(rec.id))}
                              className="p-1.5 rounded-lg bg-[#1F1F2E] hover:bg-red-500/15 text-[#8A8A9E] hover:text-red-400 border border-[#2F2F45] cursor-pointer"
                              title="Excluir associado (apenas sem pedido/serviço ativo)"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    {rec.documents && rec.documents.length > 0 && (
                      <div className="text-[11px] text-[#8A8A9E] flex flex-wrap items-center gap-x-2 gap-y-1">
                        <FileText className="w-3 h-3 text-[#6F6F85]" />
                        <span>Documentos enviados:</span>
                        <span className="font-mono text-white/75">
                          {rec.documents.map(d => d.key).join(' · ')}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB: CREATE ASSOCIATE FORM                                        */}
      {/* ================================================================= */}
      {subTab === 'create' && (
        <div className="space-y-4">
          {/* Immediate Signing Link Banner right after creation */}
          {createdResult && (
            <div className="bg-emerald-500/10 border border-emerald-500/40 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
                  <CheckCircle className="w-5 h-5" />
                  <span>Cadastro Concluído — Associado #{createdResult.id}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSubTab('list')}
                  className="text-xs text-emerald-200 underline font-semibold cursor-pointer"
                >
                  Ver na lista
                </button>
              </div>
              <p className="text-xs text-emerald-100/90">
                A Sou Cannabis não envia e-mail automático. Entregue o link oficial abaixo para o associado assinar o Termo de Adesão:
              </p>
              {isSafeHttpsUrl(createdResult.signingLink || createdResult.associate?.contract) && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="flex-1 bg-[#0A0A0F] border border-emerald-500/35 rounded-lg px-3 py-2 text-xs font-mono text-mecura-neon break-all select-all">
                    {createdResult.signingLink || createdResult.associate?.contract}
                  </div>
                  <a
                    href={createdResult.signingLink || createdResult.associate?.contract}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-lg bg-mecura-neon text-black font-bold text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Assinar Agora</span>
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        'created_link',
                        createdResult.signingLink || createdResult.associate?.contract || '',
                        'Link de assinatura copiado!'
                      )
                    }
                    className="px-3.5 py-2 rounded-lg bg-[#161622] text-white border border-white/15 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {copiedKey === 'created_link' ? <Check className="w-3.5 h-3.5 text-mecura-neon" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>Copiar Link</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmitAssociate} className="bg-[#161622] border border-[#262636] rounded-xl p-5 space-y-6">
            {/* Registration Mode + Admin Patient Pre-fill */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#232334]">
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-[#8A8A9E] block">Tipo de Cadastro</span>
                <div className="inline-flex p-0.5 bg-[#0D0D14] border border-[#262636] rounded-lg text-xs">
                  <button
                    type="button"
                    onClick={() => setRegMode('self')}
                    className={`px-3.5 py-1.5 rounded-md font-semibold cursor-pointer transition-colors ${
                      regMode === 'self' ? 'bg-mecura-neon text-black font-bold' : 'text-[#8A8A9E] hover:text-white'
                    }`}
                  >
                    Associado Próprio (Paciente)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegMode('patient')}
                    className={`px-3.5 py-1.5 rounded-md font-semibold cursor-pointer transition-colors ${
                      regMode === 'patient' ? 'bg-mecura-neon text-black font-bold' : 'text-[#8A8A9E] hover:text-white'
                    }`}
                  >
                    Responsável por Paciente / Pet
                  </button>
                </div>
              </div>

              {variant === 'admin' && patients.length > 0 && (
                <div className="space-y-1.5 min-w-[260px]">
                  <label className="text-xs font-semibold text-[#8A8A9E] block">
                    Preencher com Paciente do Mecura (opcional)
                  </label>
                  <select
                    value={selectedMecuraPatientId}
                    onChange={(e) => handlePrefillFromPatient(e.target.value)}
                    className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-mecura-neon"
                  >
                    <option value="">Selecionar paciente para autocompletar...</option>
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name || p.email || p.id} {p.cpf ? `(${p.cpf})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Section 1: Dados do Associado */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-white">
                1. Dados do {regMode === 'patient' ? 'Responsável Legal (Associado)' : 'Associado'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block text-[#8A8A9E] mb-1">Nome *</label>
                  <input
                    required
                    value={fields.name_associate}
                    onChange={(e) => setFields({ ...fields, name_associate: e.target.value })}
                    placeholder="Ex: Ana"
                    className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-mecura-neon"
                  />
                </div>
                <div>
                  <label className="block text-[#8A8A9E] mb-1">Sobrenome *</label>
                  <input
                    required
                    value={fields.lastname_associate}
                    onChange={(e) => setFields({ ...fields, lastname_associate: e.target.value })}
                    placeholder="Ex: Silva"
                    className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-mecura-neon"
                  />
                </div>
                <div>
                  <label className="block text-[#8A8A9E] mb-1">CPF *</label>
                  <input
                    required
                    value={fields.cpf_associate}
                    onChange={(e) => setFields({ ...fields, cpf_associate: e.target.value })}
                    placeholder="000.000.000-00"
                    className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-mecura-neon"
                  />
                </div>
                <div>
                  <label className="block text-[#8A8A9E] mb-1">Data de Nascimento *</label>
                  <input
                    required
                    value={fields.birthday_associate}
                    onChange={(e) => setFields({ ...fields, birthday_associate: e.target.value })}
                    placeholder="DD/MM/AAAA ou AAAA-MM-DD"
                    className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-mecura-neon"
                  />
                </div>

                <div>
                  <label className="block text-[#8A8A9E] mb-1">RG *</label>
                  <input
                    required
                    value={fields.rg_associate}
                    onChange={(e) => setFields({ ...fields, rg_associate: e.target.value })}
                    placeholder="Número do RG"
                    className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-mecura-neon"
                  />
                </div>
                <div>
                  <label className="block text-[#8A8A9E] mb-1">Órgão Emissor RG *</label>
                  <input
                    required
                    value={fields.emiiter_rg_associate}
                    onChange={(e) => setFields({ ...fields, emiiter_rg_associate: e.target.value })}
                    placeholder="Ex: SSP"
                    className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-mecura-neon"
                  />
                </div>
                <div>
                  <label className="block text-[#8A8A9E] mb-1">Celular / WhatsApp *</label>
                  <input
                    required
                    value={fields.mobile_number}
                    onChange={(e) => setFields({ ...fields, mobile_number: e.target.value })}
                    placeholder="DDD + Número (ex: 66999999999)"
                    className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-mecura-neon"
                  />
                </div>
                <div>
                  <label className="block text-[#8A8A9E] mb-1">E-mail (único) *</label>
                  <input
                    required
                    type="email"
                    value={fields.email_account}
                    onChange={(e) => setFields({ ...fields, email_account: e.target.value })}
                    placeholder="email@exemplo.com"
                    className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-mecura-neon"
                  />
                </div>

                <div>
                  <label className="block text-[#8A8A9E] mb-1">Estado Civil *</label>
                  <select
                    value={fields.marital_status}
                    onChange={(e) => setFields({ ...fields, marital_status: e.target.value })}
                    className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-mecura-neon"
                  >
                    {MARITAL_OPTIONS.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[#8A8A9E] mb-1">Nacionalidade *</label>
                  <input
                    required
                    value={fields.nationality}
                    onChange={(e) => setFields({ ...fields, nationality: e.target.value })}
                    placeholder="brasileira"
                    className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-mecura-neon"
                  />
                </div>
                {regMode === 'patient' && (
                  <div className="sm:col-span-2">
                    <label className="block text-[#8A8A9E] mb-1">Vínculo de Responsabilidade</label>
                    <select
                      value={responsableType}
                      onChange={(e) => setResponsableType(e.target.value as 'another' | 'pet')}
                      className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-mecura-neon"
                    >
                      <option value="another">Responsável por outro paciente (dependente / familiar)</option>
                      <option value="pet">Responsável por paciente Pet (uso veterinário)</option>
                    </select>
                  </div>
                )}
              </div>
            </div>

            {/* Section 2: Endereço */}
            <div className="space-y-3 pt-4 border-t border-[#232334]">
              <h3 className="text-sm font-bold text-white">2. Endereço Residencial</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block text-[#8A8A9E] mb-1">CEP *</label>
                  <div className="flex gap-1.5">
                    <input
                      required
                      value={fields.cep}
                      onChange={(e) => setFields({ ...fields, cep: e.target.value })}
                      placeholder="00000-000"
                      className="flex-1 min-w-0 bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-mecura-neon"
                    />
                    <button
                      type="button"
                      onClick={handleCepLookup}
                      disabled={lookingUpCep}
                      className="px-2.5 py-2 rounded-lg bg-[#1F1F2E] hover:bg-[#28283B] text-white border border-[#2F2F45] font-semibold cursor-pointer shrink-0"
                    >
                      {lookingUpCep ? '...' : 'Buscar'}
                    </button>
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[#8A8A9E] mb-1">Rua / Logradouro *</label>
                  <input
                    required
                    value={fields.street}
                    onChange={(e) => setFields({ ...fields, street: e.target.value })}
                    placeholder="Nome da rua"
                    className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-mecura-neon"
                  />
                </div>
                <div>
                  <label className="block text-[#8A8A9E] mb-1">Número *</label>
                  <input
                    required
                    value={fields.number}
                    onChange={(e) => setFields({ ...fields, number: e.target.value })}
                    placeholder="Ex: 120"
                    className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-mecura-neon"
                  />
                </div>
                <div>
                  <label className="block text-[#8A8A9E] mb-1">Bairro *</label>
                  <input
                    required
                    value={fields.neighborhood}
                    onChange={(e) => setFields({ ...fields, neighborhood: e.target.value })}
                    placeholder="Bairro"
                    className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-mecura-neon"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[#8A8A9E] mb-1">Cidade *</label>
                  <input
                    required
                    value={fields.city}
                    onChange={(e) => setFields({ ...fields, city: e.target.value })}
                    placeholder="Cidade"
                    className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-mecura-neon"
                  />
                </div>
                <div>
                  <label className="block text-[#8A8A9E] mb-1">UF (Estado) *</label>
                  <select
                    value={fields.state}
                    onChange={(e) => setFields({ ...fields, state: e.target.value })}
                    className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-mecura-neon"
                  >
                    {BRAZIL_UFS.map(uf => (
                      <option key={uf} value={uf}>{uf}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Section 3 (Conditional): Dados do Paciente */}
            {regMode === 'patient' && (
              <div className="space-y-3 pt-4 border-t border-[#232334]">
                <h3 className="text-sm font-bold text-white">3. Dados do Paciente (Dependente)</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                  <div>
                    <label className="block text-[#8A8A9E] mb-1">Nome do Paciente *</label>
                    <input
                      required
                      value={patientFields.name_associate}
                      onChange={(e) => setPatientFields({ ...patientFields, name_associate: e.target.value })}
                      className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-mecura-neon"
                    />
                  </div>
                  <div>
                    <label className="block text-[#8A8A9E] mb-1">Sobrenome *</label>
                    <input
                      required
                      value={patientFields.lastname_associate}
                      onChange={(e) => setPatientFields({ ...patientFields, lastname_associate: e.target.value })}
                      className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-mecura-neon"
                    />
                  </div>
                  <div>
                    <label className="block text-[#8A8A9E] mb-1">CPF do Paciente *</label>
                    <input
                      required
                      value={patientFields.cpf_associate}
                      onChange={(e) => setPatientFields({ ...patientFields, cpf_associate: e.target.value })}
                      className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-mecura-neon"
                    />
                  </div>
                  <div>
                    <label className="block text-[#8A8A9E] mb-1">RG do Paciente *</label>
                    <input
                      required
                      value={patientFields.rg_associate}
                      onChange={(e) => setPatientFields({ ...patientFields, rg_associate: e.target.value })}
                      className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-mecura-neon"
                    />
                  </div>
                  <div>
                    <label className="block text-[#8A8A9E] mb-1">Nascimento *</label>
                    <input
                      required
                      value={patientFields.birthday_associate}
                      onChange={(e) => setPatientFields({ ...patientFields, birthday_associate: e.target.value })}
                      placeholder="DD/MM/AAAA"
                      className="w-full bg-[#0A0A0F] border border-[#262636] rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-mecura-neon"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Section 4: Documentos (JPG, PNG, GIF, PDF — max 10 MB) */}
            <div className="space-y-3 pt-4 border-t border-[#232334]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <h3 className="text-sm font-bold text-white">
                  {regMode === 'patient' ? '4.' : '3.'} Documentos (PDF, JPG, PNG ou GIF · máx. 10 MB cada)
                </h3>
                <span className="text-[11px] text-[#8A8A9E]">
                  Obrigatórios: Identidade + Comprovante de Endereço{regMode === 'patient' ? ' + Identidade do Paciente' : ''}
                </span>
              </div>

              {/* Required Documents */}
              <div className={`grid grid-cols-1 ${regMode === 'patient' ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-3`}>
                {[
                  { key: 'identity', label: regMode === 'patient' ? 'Identidade do Responsável *' : 'Documento de Identidade (RG/CNH) *' },
                  { key: 'proof_of_address', label: 'Comprovante de Endereço *' },
                  ...(regMode === 'patient' ? [{ key: 'patient_identity', label: 'Identidade do Paciente *' }] : [])
                ].map((slot) => {
                  const uploaded = files[slot.key];
                  return (
                    <div
                      key={slot.key}
                      className={`rounded-lg border p-3 text-xs ${
                        uploaded ? 'bg-emerald-500/5 border-emerald-500/35' : 'bg-[#0D0D14] border-[#262636]'
                      }`}
                    >
                      <div className="font-semibold text-white mb-2">{slot.label}</div>
                      {uploaded ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-emerald-300 truncate font-mono text-[11px]">
                            {uploaded.name} ({(uploaded.size / 1024 / 1024).toFixed(2)} MB)
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveFile(slot.key)}
                            className="text-red-400 hover:text-red-300 cursor-pointer shrink-0 font-semibold"
                          >
                            Remover
                          </button>
                        </div>
                      ) : (
                        <label className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-[#161622] hover:bg-[#1E1E2E] border border-dashed border-[#34344B] text-[#A0A0B5] hover:text-white cursor-pointer transition-colors">
                          <Upload className="w-3.5 h-3.5 text-mecura-neon" />
                          <span>Selecionar arquivo</span>
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png,.gif,application/pdf,image/jpeg,image/png,image/gif"
                            className="hidden"
                            onChange={(e) => handleFilePick(slot.key, e.target.files)}
                          />
                        </label>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Optional Clinical Documents */}
              <div className="pt-2">
                <div className="text-[11px] text-[#8A8A9E] font-semibold mb-2">Documentos Clínicos Opcionais</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  {OPTIONAL_DOC_SLOTS.map((slot) => {
                    const uploaded = files[slot.key];
                    return (
                      <div
                        key={slot.key}
                        className={`rounded-lg border p-2.5 text-xs ${
                          uploaded ? 'bg-emerald-500/5 border-emerald-500/35' : 'bg-[#0D0D14] border-[#262636]'
                        }`}
                      >
                        <div className="font-semibold text-white/90 text-[11px] truncate">{slot.label}</div>
                        {uploaded ? (
                          <div className="mt-1.5 flex items-center justify-between gap-1">
                            <span className="text-emerald-300 truncate font-mono text-[10px]">{uploaded.name}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveFile(slot.key)}
                              className="text-red-400 text-[10px] cursor-pointer shrink-0"
                            >
                              X
                            </button>
                          </div>
                        ) : (
                          <label className="mt-1.5 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded bg-[#161622] hover:bg-[#1E1E2E] text-[11px] text-[#8A8A9E] hover:text-white cursor-pointer border border-[#262636]">
                            <Upload className="w-3 h-3" />
                            <span>Anexar</span>
                            <input
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png,.gif,application/pdf,image/jpeg,image/png,image/gif"
                              className="hidden"
                              onChange={(e) => handleFilePick(slot.key, e.target.files)}
                            />
                          </label>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Submit Bar */}
            <div className="pt-4 border-t border-[#232334] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-[11px] text-[#8A8A9E]">
                Após o envio, a API da Sou Cannabis gera o <strong className="text-white">link de assinatura do Termo de Adesão</strong> imediatamente.
              </p>
              <Button
                type="submit"
                disabled={submitting}
                className="bg-mecura-neon text-black font-bold hover:bg-mecura-neon/90 text-xs px-5 py-2.5 whitespace-nowrap shrink-0"
              >
                {submitting ? 'Enviando para Sou Cannabis...' : 'Cadastrar Associado e Gerar Termo'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
