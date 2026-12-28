import React, { useState, useEffect, useMemo } from 'react';
import {
  Leaf,
  UserPlus,
  Users,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Copy,
  Check,
  Search,
  RefreshCw,
  Eye,
  Edit3,
  Trash2,
  ChevronDown,
  ChevronUp,
  FileText,
  X,
  ShieldCheck,
  Loader2,
  Send,
  Paperclip
} from 'lucide-react';
import { fetchApi } from '../utils/apiClient';

interface UploadedFilePayload {
  name: string;
  size: number;
  mimeType: string;
  dataBase64: string;
}

interface DefaultPatientInfo {
  name?: string;
  cpf?: string;
  birthDate?: string;
  phone?: string;
  email?: string;
}

interface SouCannabisAssociatesViewProps {
  mode: 'admin' | 'patient';
  patients?: any[];
  defaultPatient?: DefaultPatientInfo;
  onClose?: () => void;
}

interface AssociateSummary {
  id: number;
  user_code?: string;
  name_associate?: string;
  lastname_associate?: string;
  email_account?: string;
  cpf_associate?: string;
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
  responsable_type?: 'himself' | 'another' | 'pet';
  contract?: string | null;
}

interface AssociateDetailResponse {
  signed: boolean;
  associate: AssociateSummary | null;
  patient: any | null;
  documents: { key?: string; file_id?: string; name?: string }[];
}

interface CreatedAssociateResult {
  associate: AssociateSummary | null;
  patient: any | null;
  documents: { key?: string; file_id?: string; name?: string }[];
  term: {
    signing_link: string | null;
    submission_status?: string;
  };
}

const BRAZIL_UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
  'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN',
  'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
];

const MARITAL_STATUS_OPTIONS = [
  { value: 'solteiro', label: 'Solteiro(a)' },
  { value: 'casado', label: 'Casado(a)' },
  { value: 'uniao_estavel', label: 'União Estável' },
  { value: 'divorciado', label: 'Divorciado(a)' },
  { value: 'viuvo', label: 'Viúvo(a)' }
];

const OPTIONAL_DOC_SLOTS = [
  { key: 'prescription', label: 'Receita Nacional', hint: 'Prescrição médica para associação' },
  { key: 'imported_prescription', label: 'Receita Importada', hint: 'Prescrição de produto importado' },
  { key: 'report_indication', label: 'Laudo Inicial / Indicação', hint: 'Relatório médico de indicação' },
  { key: 'report_evolution', label: 'Laudo Evolutivo', hint: 'Relatório de acompanhamento clínico' },
  { key: 'anvisa', label: 'Autorização ANVISA', hint: 'Se possuir autorização emitida' }
] as const;

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'application/pdf']);

const splitFullName = (fullName?: string): { first: string; last: string } => {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: '', last: '' };
  if (parts.length === 1) return { first: parts[0], last: '' };
  return { first: parts[0], last: parts.slice(1).join(' ') };
};

const formatCpfMask = (val: string) => {
  const d = val.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
};

const formatCepMask = (val: string) => {
  const d = val.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 5) return d;
  return `${d.slice(0, 5)}-${d.slice(5)}`;
};

const formatDateMask = (val: string) => {
  const raw = String(val || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split('-');
    return `${d}/${m}/${y}`;
  }
  const d = raw.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
};

const formatPhoneMask = (val: string) => {
  const d = val.replace(/\D/g, '').slice(0, 13);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  return d;
};

const isSafeHttpsUrl = (url?: string | null): boolean => {
  if (!url) return false;
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
};

const formatBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const readFileAsBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Falha ao ler arquivo selecionado.'));
    reader.readAsDataURL(file);
  });

export const SouCannabisAssociatesView: React.FC<SouCannabisAssociatesViewProps> = ({
  mode,
  patients = [],
  defaultPatient,
  onClose
}) => {
  const [subTab, setSubTab] = useState<'create' | 'list'>('create');
  const [statusLoading, setStatusLoading] = useState(true);
  const [isConfigured, setIsConfigured] = useState<boolean>(true);

  const initialName = splitFullName(defaultPatient?.name);

  // Campos do associado responsável
  const [responsableType, setResponsableType] = useState<'himself' | 'another' | 'pet'>('himself');
  const [fields, setFields] = useState({
    name_associate: initialName.first,
    lastname_associate: initialName.last,
    cpf_associate: defaultPatient?.cpf ? formatCpfMask(defaultPatient.cpf) : '',
    rg_associate: '',
    emiiter_rg_associate: '',
    birthday_associate: defaultPatient?.birthDate ? formatDateMask(defaultPatient.birthDate) : '',
    marital_status: 'solteiro',
    nationality: 'brasileira',
    mobile_number: defaultPatient?.phone ? formatPhoneMask(defaultPatient.phone) : '',
    email_account: defaultPatient?.email || '',
    cep: '',
    street: '',
    number: '',
    neighborhood: '',
    city: '',
    state: ''
  });

  // Campos do paciente (quando responsableType !== 'himself')
  const [patientFields, setPatientFields] = useState({
    name_associate: '',
    lastname_associate: '',
    cpf_associate: '',
    rg_associate: '',
    birthday_associate: ''
  });

  const [files, setFiles] = useState<Record<string, UploadedFilePayload | null>>({});
  const [showOptionalDocs, setShowOptionalDocs] = useState(false);
  const [cepLoading, setCepLoading] = useState(false);
  const [selectedMecuraPatientId, setSelectedMecuraPatientId] = useState('');

  // Envio / feedback
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [createdResult, setCreatedResult] = useState<CreatedAssociateResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Listagem & gestão (Admin)
  const [associates, setAssociates] = useState<AssociateSummary[]>([]);
  const [listLoadedOnce, setListLoadedOnce] = useState(false);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [listSearch, setListSearch] = useState('');

  // Detalhes / edição / exclusão
  const [detailModal, setDetailModal] = useState<{
    loading: boolean;
    id: number;
    data: AssociateDetailResponse | null;
    error: string | null;
  } | null>(null);

  const [editingAssociate, setEditingAssociate] = useState<{
    id: number;
    original: AssociateSummary;
    draft: Partial<AssociateSummary>;
    saving: boolean;
    error: string | null;
  } | null>(null);

  const [deleteConfirm, setDeleteConfirm] = useState<{
    id: number;
    name: string;
    deleting: boolean;
    error: string | null;
  } | null>(null);

  const [actionToast, setActionToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setActionToast(msg);
    setTimeout(() => setActionToast(null), 3500);
  };

  useEffect(() => {
    let active = true;
    const checkStatus = async () => {
      try {
        const res = await fetchApi('/api/soucannabis/status');
        const json = await res.json().catch(() => ({}));
        if (active && typeof json.configured === 'boolean') {
          setIsConfigured(json.configured);
        }
      } catch {
        // Mantém estado padrão caso offline momentaneamente
      } finally {
        if (active) setStatusLoading(false);
      }
    };
    checkStatus();
    return () => {
      active = false;
    };
  }, []);

  const hasPatient = responsableType === 'another' || responsableType === 'pet';

  const handlePrefillFromMecuraPatient = (patientId: string) => {
    setSelectedMecuraPatientId(patientId);
    if (!patientId) return;
    const p = patients.find((item) => String(item.id || item.uid || '') === patientId);
    if (!p) return;
    const fullName = p.name || p.patientName || '';
    const { first, last } = splitFullName(fullName);
    const cpf = p.cpf || p.answers?.cpf || '';
    const birthDate = p.birthDate || p.answers?.birthDate || '';
    const phone = p.phone || p.whatsapp || p.answers?.phone || p.answers?.whatsapp || '';
    const email = p.email && !String(p.email).includes('sem-email') ? p.email : '';

    setFields((prev) => ({
      ...prev,
      name_associate: first || prev.name_associate,
      lastname_associate: last || prev.lastname_associate,
      cpf_associate: cpf ? formatCpfMask(String(cpf)) : prev.cpf_associate,
      birthday_associate: birthDate ? formatDateMask(String(birthDate)) : prev.birthday_associate,
      mobile_number: phone ? formatPhoneMask(String(phone)) : prev.mobile_number,
      email_account: email || prev.email_account
    }));
    notify('Dados básicos preenchidos a partir do paciente selecionado.');
  };

  const handleLookupCep = async (rawCep?: string) => {
    const digits = (rawCep ?? fields.cep).replace(/\D/g, '');
    if (digits.length !== 8) return;
    setCepLoading(true);
    try {
      const resp = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      const data = await resp.json();
      if (data && !data.erro) {
        setFields((prev) => ({
          ...prev,
          street: data.logradouro || prev.street,
          neighborhood: data.bairro || prev.neighborhood,
          city: data.localidade || prev.city,
          state: data.uf ? String(data.uf).toUpperCase() : prev.state
        }));
      }
    } catch {
      // Usuário pode preencher manualmente sem erro bloqueante
    } finally {
      setCepLoading(false);
    }
  };

  const handleFileSelect = async (slotKey: string, fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;

    if (file.size > MAX_FILE_BYTES) {
      setFormError(`O arquivo "${file.name}" excede o limite de 10 MB.`);
      return;
    }

    const ext = file.name.toLowerCase().split('.').pop() || '';
    const allowedExt = ['jpg', 'jpeg', 'png', 'gif', 'pdf'].includes(ext);
    if (!ALLOWED_MIME_TYPES.has(file.type) && !allowedExt) {
      setFormError('Formato não aceito. Envie apenas arquivos JPG, PNG, GIF ou PDF.');
      return;
    }

    try {
      const dataBase64 = await readFileAsBase64(file);
      setFiles((prev) => ({
        ...prev,
        [slotKey]: {
          name: file.name,
          size: file.size,
          mimeType: file.type || 'application/octet-stream',
          dataBase64
        }
      }));
      setFormError(null);
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[slotKey];
        return next;
      });
    } catch {
      setFormError('Não foi possível ler o arquivo selecionado.');
    }
  };

  const handleRemoveFile = (slotKey: string) => {
    setFiles((prev) => {
      const next = { ...prev };
      delete next[slotKey];
      return next;
    });
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      notify('Não foi possível copiar automaticamente.');
    }
  };

  const handleResetForm = () => {
    setCreatedResult(null);
    setFormError(null);
    setFieldErrors({});
    setFiles({});
    setSelectedMecuraPatientId('');
    setResponsableType('himself');
    setFields({
      name_associate: '',
      lastname_associate: '',
      cpf_associate: '',
      rg_associate: '',
      emiiter_rg_associate: '',
      birthday_associate: '',
      marital_status: 'solteiro',
      nationality: 'brasileira',
      mobile_number: '',
      email_account: '',
      cep: '',
      street: '',
      number: '',
      neighborhood: '',
      city: '',
      state: ''
    });
    setPatientFields({
      name_associate: '',
      lastname_associate: '',
      cpf_associate: '',
      rg_associate: '',
      birthday_associate: ''
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const localErrors: Record<string, string> = {};
    if (!fields.name_associate.trim()) localErrors.name_associate = 'obrigatório';
    if (!fields.lastname_associate.trim()) localErrors.lastname_associate = 'obrigatório';
    if (fields.cpf_associate.replace(/\D/g, '').length !== 11) localErrors.cpf_associate = 'CPF com 11 dígitos';
    if (!fields.rg_associate.trim()) localErrors.rg_associate = 'obrigatório';
    if (!fields.emiiter_rg_associate.trim()) localErrors.emiiter_rg_associate = 'obrigatório';
    if (fields.birthday_associate.replace(/\D/g, '').length !== 8) localErrors.birthday_associate = 'DD/MM/AAAA';
    if (fields.mobile_number.replace(/\D/g, '').length < 10) localErrors.mobile_number = 'DDD + número';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email_account.trim())) localErrors.email_account = 'e-mail inválido';
    if (fields.cep.replace(/\D/g, '').length !== 8) localErrors.cep = 'CEP com 8 dígitos';
    if (!fields.street.trim()) localErrors.street = 'obrigatório';
    if (!fields.number.trim()) localErrors.number = 'obrigatório';
    if (!fields.neighborhood.trim()) localErrors.neighborhood = 'obrigatório';
    if (!fields.city.trim()) localErrors.city = 'obrigatório';
    if (!/^[A-Z]{2}$/.test(fields.state.trim().toUpperCase())) localErrors.state = 'selecione a UF';
    if (!fields.marital_status.trim()) localErrors.marital_status = 'obrigatório';
    if (!fields.nationality.trim()) localErrors.nationality = 'obrigatório';

    if (!files.identity?.dataBase64) localErrors.identity = 'envie o documento de identidade';
    if (!files.proof_of_address?.dataBase64) localErrors.proof_of_address = 'envie o comprovante de residência';

    if (hasPatient) {
      if (!patientFields.name_associate.trim()) localErrors['patient.name_associate'] = 'obrigatório';
      if (!patientFields.lastname_associate.trim()) localErrors['patient.lastname_associate'] = 'obrigatório';
      if (patientFields.cpf_associate.replace(/\D/g, '').length !== 11) localErrors['patient.cpf_associate'] = 'CPF com 11 dígitos';
      if (!patientFields.rg_associate.trim()) localErrors['patient.rg_associate'] = 'obrigatório';
      if (patientFields.birthday_associate.replace(/\D/g, '').length !== 8) localErrors['patient.birthday_associate'] = 'DD/MM/AAAA';
      if (!files.patient_identity?.dataBase64) localErrors.patient_identity = 'envie o documento do paciente';
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      setFormError('Preencha todos os campos e anexos obrigatórios destacados abaixo.');
      return;
    }

    setIsSubmitting(true);
    try {
      const cleanFilesPayload: Record<string, { name: string; mimeType: string; dataBase64: string }> = {};
      for (const [key, item] of Object.entries(files)) {
        if (!item?.dataBase64) continue;
        if (key === 'patient_identity' && !hasPatient) continue;
        cleanFilesPayload[key] = {
          name: item.name,
          mimeType: item.mimeType,
          dataBase64: item.dataBase64
        };
      }

      const payload: Record<string, any> = {
        hasPatient,
        fields: {
          ...fields,
          responsable_type: responsableType
        },
        files: cleanFilesPayload
      };

      if (hasPatient) {
        payload.patient = { ...patientFields };
      }

      const resp = await fetchApi('/api/soucannabis/associates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.success) {
        if (Array.isArray(data.errors)) {
          const map: Record<string, string> = {};
          for (const errItem of data.errors) {
            if (errItem?.field) map[errItem.field] = errItem.message || 'inválido';
          }
          setFieldErrors(map);
        }
        setFormError(data.message || 'Não foi possível concluir o cadastro na Sou Cannabis.');
        return;
      }

      setCreatedResult({
        associate: data.associate || null,
        patient: data.patient || null,
        documents: Array.isArray(data.documents) ? data.documents : [],
        term: {
          signing_link: data.term?.signing_link || null,
          submission_status: data.term?.submission_status || 'sent'
        }
      });
    } catch {
      setFormError('Erro de conexão ao enviar cadastro para a Sou Cannabis. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLoadAssociates = async () => {
    setListLoading(true);
    setListError(null);
    try {
      const resp = await fetchApi('/api/soucannabis/associates');
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.success) {
        setListError(data.message || 'Erro ao listar associados da Sou Cannabis.');
        return;
      }
      setAssociates(Array.isArray(data.associates) ? data.associates : []);
      setListLoadedOnce(true);
    } catch {
      setListError('Falha de conexão ao consultar a lista de associados.');
    } finally {
      setListLoading(false);
    }
  };

  const handleInspectAssociate = async (id: number) => {
    setDetailModal({ loading: true, id, data: null, error: null });
    try {
      const resp = await fetchApi(`/api/soucannabis/associates/${id}`);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.success) {
        setDetailModal({ loading: false, id, data: null, error: data.message || 'Erro ao consultar associado.' });
        return;
      }
      setDetailModal({
        loading: false,
        id,
        data: {
          signed: Boolean(data.signed),
          associate: data.associate || null,
          patient: data.patient || null,
          documents: Array.isArray(data.documents) ? data.documents : []
        },
        error: null
      });
    } catch {
      setDetailModal({ loading: false, id, data: null, error: 'Erro de conexão ao consultar detalhes.' });
    }
  };

  const handleOpenEdit = (assoc: AssociateSummary) => {
    setEditingAssociate({
      id: assoc.id,
      original: assoc,
      draft: {
        name_associate: assoc.name_associate || '',
        lastname_associate: assoc.lastname_associate || '',
        mobile_number: assoc.mobile_number || '',
        email_account: assoc.email_account || '',
        street: assoc.street || '',
        number: assoc.number || '',
        neighborhood: assoc.neighborhood || '',
        city: assoc.city || '',
        state: assoc.state || '',
        cep: assoc.cep || '',
        marital_status: assoc.marital_status || '',
        nationality: assoc.nationality || '',
        emiiter_rg_associate: assoc.emiiter_rg_associate || '',
        responsable_type: assoc.responsable_type || 'himself'
      },
      saving: false,
      error: null
    });
  };

  const handleSaveEdit = async () => {
    if (!editingAssociate) return;
    const changed: Record<string, string> = {};
    const { original, draft } = editingAssociate;

    (Object.keys(draft) as (keyof AssociateSummary)[]).forEach((key) => {
      const nextVal = String(draft[key] ?? '').trim();
      const prevVal = String(original[key] ?? '').trim();
      if (nextVal && nextVal !== prevVal) {
        changed[key] = nextVal;
      }
    });

    if (Object.keys(changed).length === 0) {
      setEditingAssociate((prev) => (prev ? { ...prev, error: 'Altere ao menos um campo antes de salvar.' } : null));
      return;
    }

    setEditingAssociate((prev) => (prev ? { ...prev, saving: true, error: null } : null));
    try {
      const resp = await fetchApi(`/api/soucannabis/associates/${editingAssociate.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changed)
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.success) {
        setEditingAssociate((prev) =>
          prev ? { ...prev, saving: false, error: data.message || 'Erro ao atualizar associado.' } : null
        );
        return;
      }
      setAssociates((prev) =>
        prev.map((item) => (item.id === editingAssociate.id ? { ...item, ...changed, ...(data.associate || {}) } : item))
      );
      setEditingAssociate(null);
      notify(`Associado #${editingAssociate.id} atualizado com sucesso.`);
    } catch {
      setEditingAssociate((prev) =>
        prev ? { ...prev, saving: false, error: 'Erro de conexão ao salvar edição.' } : null
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirm) return;
    setDeleteConfirm((prev) => (prev ? { ...prev, deleting: true, error: null } : null));
    try {
      const resp = await fetchApi(`/api/soucannabis/associates/${deleteConfirm.id}`, {
        method: 'DELETE'
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.success) {
        setDeleteConfirm((prev) =>
          prev ? { ...prev, deleting: false, error: data.message || 'Não foi possível excluir este associado.' } : null
        );
        return;
      }
      setAssociates((prev) => prev.filter((item) => item.id !== deleteConfirm.id));
      notify(`Associado #${deleteConfirm.id} removido da Sou Cannabis.`);
      setDeleteConfirm(null);
    } catch {
      setDeleteConfirm((prev) =>
        prev ? { ...prev, deleting: false, error: 'Erro de conexão ao excluir associado.' } : null
      );
    }
  };

  const filteredAssociates = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    if (!q) return associates;
    return associates.filter((a) => {
      const full = `${a.id} ${a.name_associate || ''} ${a.lastname_associate || ''} ${a.email_account || ''} ${a.cpf_associate || ''} ${a.city || ''}`.toLowerCase();
      return full.includes(q);
    });
  }, [associates, listSearch]);

  const inputCls = (fieldKey: string) =>
    `w-full bg-[#0A0A0F] border ${
      fieldErrors[fieldKey] ? 'border-red-500/80 ring-1 ring-red-500/30' : 'border-[#262636] focus:border-emerald-400'
    } rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-[#5A5A70] outline-none transition-colors`;

  const renderFileUploader = (slotKey: string, label: string, hint: string, required = false) => {
    const current = files[slotKey];
    const hasErr = Boolean(fieldErrors[slotKey]);
    return (
      <div
        key={slotKey}
        className={`rounded-xl border p-3.5 transition-colors ${
          hasErr
            ? 'border-red-500/60 bg-red-500/5'
            : current
            ? 'border-emerald-500/40 bg-emerald-500/5'
            : 'border-[#262636] bg-[#0A0A0F]'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <Paperclip className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>{label}</span>
              {required && <span className="text-red-400">*</span>}
            </div>
            <p className="text-[11px] text-[#8A8A9E] mt-0.5">{hint}</p>
          </div>
          {current && (
            <button
              type="button"
              onClick={() => handleRemoveFile(slotKey)}
              className="text-[#8A8A9E] hover:text-red-400 p-1 rounded-lg transition-colors cursor-pointer"
              title="Remover arquivo"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {current ? (
          <div className="mt-2.5 flex items-center justify-between gap-2 bg-[#12121A] border border-emerald-500/20 rounded-lg px-3 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs text-emerald-200 truncate font-medium">{current.name}</span>
            </div>
            <span className="text-[10px] text-[#8A8A9E] shrink-0">{formatBytes(current.size)}</span>
          </div>
        ) : (
          <label className="mt-2.5 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-dashed border-[#34344A] hover:border-emerald-400/60 text-xs font-semibold text-[#A0A0B8] hover:text-white cursor-pointer transition-colors">
            <Upload className="w-3.5 h-3.5 text-emerald-400" />
            <span>Selecionar JPG, PNG, GIF ou PDF (máx. 10 MB)</span>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.gif,.pdf,image/jpeg,image/png,image/gif,application/pdf"
              className="hidden"
              onChange={(e) => {
                handleFileSelect(slotKey, e.target.files);
                e.target.value = '';
              }}
            />
          </label>
        )}
        {hasErr && <p className="text-[11px] text-red-400 mt-1.5">{fieldErrors[slotKey]}</p>}
      </div>
    );
  };

  const buildWhatsAppSigningUrl = (res: CreatedAssociateResult) => {
    const link = res.term.signing_link || '';
    const phoneDigits = fields.mobile_number.replace(/\D/g, '');
    const fullPhone = phoneDigits.length >= 10 ? (phoneDigits.startsWith('55') ? phoneDigits : `55${phoneDigits}`) : '';
    const firstName = res.associate?.name_associate || fields.name_associate || 'Associado(a)';
    const text = `Olá ${firstName}! Seu pré-cadastro na associação Sou Cannabis foi criado (ID #${res.associate?.id || ''}). Para finalizar sua associação, assine o termo oficial pelo link: ${link}`;
    return fullPhone
      ? `https://wa.me/${fullPhone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#12121A] border border-emerald-500/20 rounded-2xl p-5">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <Leaf className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
              Cadastro de Associado — Sou Cannabis
            </h2>
            <p className="text-xs text-[#9A9AB2] mt-0.5 leading-relaxed">
              Integração oficial de parceiro. Após enviar os dados e documentos, entregue o link do termo para assinatura digital.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {mode === 'admin' && (
            <div className="inline-flex bg-[#0A0A0F] border border-[#262636] rounded-xl p-1">
              <button
                type="button"
                onClick={() => setSubTab('create')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  subTab === 'create'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'text-[#8A8A9E] hover:text-white'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                Novo Cadastro
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubTab('list');
                  if (!listLoadedOnce && isConfigured) {
                    handleLoadAssociates();
                  }
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  subTab === 'list'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'text-[#8A8A9E] hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Associados
              </button>
            </div>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-[#0A0A0F] border border-[#262636] text-[#8A8A9E] hover:text-white transition-colors cursor-pointer"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Toast */}
      {actionToast && (
        <div className="bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 px-4 py-3 rounded-xl text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{actionToast}</span>
        </div>
      )}

      {/* Aviso se credenciais ainda não estiverem configuradas no servidor */}
      {!statusLoading && !isConfigured && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-100/90 space-y-1 leading-relaxed">
            <strong className="text-amber-300 block">Credenciais da Sou Cannabis ainda não configuradas no ambiente</strong>
            <p>
              Para ativar o envio real à Sou Cannabis, cadastre as variáveis de ambiente seguras{' '}
              <code className="bg-black/40 px-1.5 py-0.5 rounded text-amber-200">SOUCANNABIS_CLIENT_ID</code> e{' '}
              <code className="bg-black/40 px-1.5 py-0.5 rounded text-amber-200">SOUCANNABIS_CLIENT_SECRET</code> nas configurações do servidor (Settings &rarr; Secrets) usando os dados do documento oficial da Sou Cannabis.
            </p>
          </div>
        </div>
      )}

      {/* ABA 1: NOVO CADASTRO */}
      {subTab === 'create' && (
        <>
          {createdResult ? (
            <div className="bg-[#121A16] border border-emerald-500/40 rounded-2xl p-6 space-y-5 shadow-xl">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                    Cadastro Criado na Sou Cannabis
                  </span>
                  <h3 className="text-lg font-bold text-white mt-0.5">
                    {createdResult.associate?.name_associate} {createdResult.associate?.lastname_associate}
                  </h3>
                  <p className="text-xs text-emerald-200/80 mt-1">
                    Guarde o ID do associado abaixo e envie o link de assinatura do termo imediatamente.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-[#0A0A0F] border border-emerald-500/20 rounded-xl p-3.5">
                  <span className="text-[10px] uppercase tracking-wider text-[#8A8A9E] block">ID na Sou Cannabis</span>
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-lg font-mono font-extrabold text-mecura-neon">
                      #{createdResult.associate?.id ?? '—'}
                    </span>
                    {createdResult.associate?.id && (
                      <button
                        type="button"
                        onClick={() => handleCopyText('id', String(createdResult.associate?.id))}
                        className="text-xs text-emerald-300 hover:text-white flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === 'id' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedKey === 'id' ? 'Copiado' : 'Copiar'}
                      </button>
                    )}
                  </div>
                </div>
                <div className="bg-[#0A0A0F] border border-emerald-500/20 rounded-xl p-3.5">
                  <span className="text-[10px] uppercase tracking-wider text-[#8A8A9E] block">CPF / Nascimento</span>
                  <div className="text-xs font-semibold text-white mt-1.5">
                    {createdResult.associate?.cpf_associate || '—'}
                  </div>
                  <div className="text-[11px] text-[#8A8A9E]">
                    {createdResult.associate?.birthday_associate || ''}
                  </div>
                </div>
                <div className="bg-[#0A0A0F] border border-emerald-500/20 rounded-xl p-3.5">
                  <span className="text-[10px] uppercase tracking-wider text-[#8A8A9E] block">Status do Termo</span>
                  <div className="text-xs font-bold text-amber-300 mt-1.5">
                    Aguardando assinatura do associado
                  </div>
                  <div className="text-[11px] text-[#8A8A9E]">
                    {createdResult.documents.length} documento(s) anexado(s)
                  </div>
                </div>
              </div>

              <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 text-xs text-amber-100 leading-relaxed">
                <strong className="text-amber-300 block mb-1">Atenção obrigatória — Assinatura do Termo</strong>
                A Sou Cannabis <strong>não envia e-mail automático</strong> para o associado. É indispensável que o associado abra o link abaixo e assine o termo digital para ativar a associação.
              </div>

              {isSafeHttpsUrl(createdResult.term.signing_link) ? (
                <div className="space-y-3">
                  <div className="bg-[#0A0A0F] border border-[#262636] rounded-xl px-3.5 py-2.5 text-xs font-mono text-emerald-300 break-all">
                    {createdResult.term.signing_link}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <a
                      href={createdResult.term.signing_link!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-mecura-neon hover:bg-[#b5ff33] text-[#0A0A0F] font-extrabold text-xs transition-all"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Abrir Termo para Assinar
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopyText('link', createdResult.term.signing_link!)}
                      className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#1A1A26] hover:bg-[#242436] border border-[#2E2E42] text-white font-bold text-xs transition-all cursor-pointer"
                    >
                      {copiedKey === 'link' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                      {copiedKey === 'link' ? 'Link Copiado!' : 'Copiar Link do Termo'}
                    </button>
                    <a
                      href={buildWhatsAppSigningUrl(createdResult)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#25D366] hover:bg-[#20ba59] text-white font-bold text-xs transition-all"
                    >
                      <Send className="w-4 h-4" />
                      Enviar no WhatsApp
                    </a>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-amber-300">
                  Link de assinatura não retornado na resposta. Consulte o associado pelo ID na aba Associados.
                </div>
              )}

              <div className="pt-2 border-t border-emerald-500/20 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="text-xs font-bold text-emerald-300 hover:text-white underline underline-offset-4 cursor-pointer"
                >
                  Fazer Novo Cadastro
                </button>
                {mode === 'admin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSubTab('list');
                      handleLoadAssociates();
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25 text-xs font-bold cursor-pointer"
                  >
                    Ver na Lista de Associados
                  </button>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Preenchimento rápido para Admin */}
              {mode === 'admin' && patients.length > 0 && (
                <div className="bg-[#12121A] border border-[#262636] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="text-xs text-[#9A9AB2] shrink-0 font-semibold">
                    Preencher de um paciente Mecura:
                  </div>
                  <select
                    value={selectedMecuraPatientId}
                    onChange={(e) => handlePrefillFromMecuraPatient(e.target.value)}
                    className="flex-1 bg-[#0A0A0F] border border-[#262636] rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-emerald-400"
                  >
                    <option value="">Selecionar paciente (opcional)...</option>
                    {patients.slice(0, 200).map((p) => {
                      const pid = String(p.id || p.uid || '');
                      const pname = p.name || p.patientName || 'Paciente sem nome';
                      const pemail = p.email && !String(p.email).includes('sem-email') ? ` • ${p.email}` : '';
                      return (
                        <option key={pid} value={pid}>
                          {pname}{pemail}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              {/* Tipo de responsabilidade */}
              <div className="bg-[#12121A] border border-[#262636] rounded-2xl p-5 space-y-3">
                <label className="text-xs font-bold uppercase tracking-wider text-emerald-400 block">
                  1. Tipo de Cadastro
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    { id: 'himself', title: 'Próprio Paciente', desc: 'O associado é o próprio paciente' },
                    { id: 'another', title: 'Responsável por Paciente', desc: 'Dependente, menor ou familiar' },
                    { id: 'pet', title: 'Responsável por Pet', desc: 'Tratamento veterinário' }
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setResponsableType(opt.id as 'himself' | 'another' | 'pet')}
                      className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                        responsableType === opt.id
                          ? 'bg-emerald-500/15 border-emerald-400 text-white shadow-sm'
                          : 'bg-[#0A0A0F] border-[#262636] text-[#9A9AB2] hover:border-[#3A3A52]'
                      }`}
                    >
                      <div className="text-xs font-bold">{opt.title}</div>
                      <div className="text-[11px] text-[#8A8A9E] mt-0.5">{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Dados do Associado */}
              <div className="bg-[#12121A] border border-[#262636] rounded-2xl p-5 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  2. Dados Pessoais do Associado {hasPatient ? '(Responsável Legal)' : ''}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-xs text-[#A0A0B8] block mb-1">Nome *</label>
                    <input
                      type="text"
                      value={fields.name_associate}
                      onChange={(e) => setFields({ ...fields, name_associate: e.target.value })}
                      placeholder="Ex: Ana"
                      className={inputCls('name_associate')}
                    />
                    {fieldErrors.name_associate && <p className="text-[11px] text-red-400 mt-1">{fieldErrors.name_associate}</p>}
                  </div>
                  <div>
                    <label className="text-xs text-[#A0A0B8] block mb-1">Sobrenome *</label>
                    <input
                      type="text"
                      value={fields.lastname_associate}
                      onChange={(e) => setFields({ ...fields, lastname_associate: e.target.value })}
                      placeholder="Ex: Silva"
                      className={inputCls('lastname_associate')}
                    />
                    {fieldErrors.lastname_associate && <p className="text-[11px] text-red-400 mt-1">{fieldErrors.lastname_associate}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="text-xs text-[#A0A0B8] block mb-1">CPF *</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={fields.cpf_associate}
                      onChange={(e) => setFields({ ...fields, cpf_associate: formatCpfMask(e.target.value) })}
                      placeholder="000.000.000-00"
                      className={inputCls('cpf_associate')}
                    />
                    {fieldErrors.cpf_associate && <p className="text-[11px] text-red-400 mt-1">{fieldErrors.cpf_associate}</p>}
                  </div>
                  <div>
                    <label className="text-xs text-[#A0A0B8] block mb-1">RG *</label>
                    <input
                      type="text"
                      value={fields.rg_associate}
                      onChange={(e) => setFields({ ...fields, rg_associate: e.target.value })}
                      placeholder="Número do RG"
                      className={inputCls('rg_associate')}
                    />
                    {fieldErrors.rg_associate && <p className="text-[11px] text-red-400 mt-1">{fieldErrors.rg_associate}</p>}
                  </div>
                  <div>
                    <label className="text-xs text-[#A0A0B8] block mb-1">Órgão Emissor do RG *</label>
                    <input
                      type="text"
                      value={fields.emiiter_rg_associate}
                      onChange={(e) => setFields({ ...fields, emiiter_rg_associate: e.target.value })}
                      placeholder="Ex: SSP-SP"
                      className={inputCls('emiiter_rg_associate')}
                    />
                    {fieldErrors.emiiter_rg_associate && <p className="text-[11px] text-red-400 mt-1">{fieldErrors.emiiter_rg_associate}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="text-xs text-[#A0A0B8] block mb-1">Data de Nascimento *</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={fields.birthday_associate}
                      onChange={(e) => setFields({ ...fields, birthday_associate: formatDateMask(e.target.value) })}
                      placeholder="DD/MM/AAAA"
                      className={inputCls('birthday_associate')}
                    />
                    {fieldErrors.birthday_associate && <p className="text-[11px] text-red-400 mt-1">{fieldErrors.birthday_associate}</p>}
                  </div>
                  <div>
                    <label className="text-xs text-[#A0A0B8] block mb-1">Estado Civil *</label>
                    <select
                      value={fields.marital_status}
                      onChange={(e) => setFields({ ...fields, marital_status: e.target.value })}
                      className={inputCls('marital_status')}
                    >
                      {MARITAL_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-[#A0A0B8] block mb-1">Nacionalidade *</label>
                    <input
                      type="text"
                      value={fields.nationality}
                      onChange={(e) => setFields({ ...fields, nationality: e.target.value })}
                      placeholder="brasileira"
                      className={inputCls('nationality')}
                    />
                    {fieldErrors.nationality && <p className="text-[11px] text-red-400 mt-1">{fieldErrors.nationality}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-xs text-[#A0A0B8] block mb-1">Celular / WhatsApp (com DDD) *</label>
                    <input
                      type="tel"
                      value={fields.mobile_number}
                      onChange={(e) => setFields({ ...fields, mobile_number: formatPhoneMask(e.target.value) })}
                      placeholder="(11) 99999-0000"
                      className={inputCls('mobile_number')}
                    />
                    {fieldErrors.mobile_number && <p className="text-[11px] text-red-400 mt-1">{fieldErrors.mobile_number}</p>}
                  </div>
                  <div>
                    <label className="text-xs text-[#A0A0B8] block mb-1">E-mail (único na Sou Cannabis) *</label>
                    <input
                      type="email"
                      value={fields.email_account}
                      onChange={(e) => setFields({ ...fields, email_account: e.target.value })}
                      placeholder="nome@exemplo.com"
                      className={inputCls('email_account')}
                    />
                    {fieldErrors.email_account && <p className="text-[11px] text-red-400 mt-1">{fieldErrors.email_account}</p>}
                  </div>
                </div>
              </div>

              {/* Endereço */}
              <div className="bg-[#12121A] border border-[#262636] rounded-2xl p-5 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  3. Endereço Residencial
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="text-xs text-[#A0A0B8] block mb-1">CEP *</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={fields.cep}
                        onChange={(e) => {
                          const masked = formatCepMask(e.target.value);
                          setFields({ ...fields, cep: masked });
                          if (masked.replace(/\D/g, '').length === 8) {
                            handleLookupCep(masked);
                          }
                        }}
                        placeholder="00000-000"
                        className={inputCls('cep')}
                      />
                      <button
                        type="button"
                        onClick={() => handleLookupCep()}
                        disabled={cepLoading}
                        className="px-3 rounded-xl bg-[#1A1A26] border border-[#2E2E42] text-xs font-semibold text-emerald-300 hover:bg-[#232334] shrink-0 cursor-pointer"
                      >
                        {cepLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Buscar'}
                      </button>
                    </div>
                    {fieldErrors.cep && <p className="text-[11px] text-red-400 mt-1">{fieldErrors.cep}</p>}
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs text-[#A0A0B8] block mb-1">Rua / Logradouro *</label>
                    <input
                      type="text"
                      value={fields.street}
                      onChange={(e) => setFields({ ...fields, street: e.target.value })}
                      placeholder="Nome da rua ou avenida"
                      className={inputCls('street')}
                    />
                    {fieldErrors.street && <p className="text-[11px] text-red-400 mt-1">{fieldErrors.street}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                  <div>
                    <label className="text-xs text-[#A0A0B8] block mb-1">Número *</label>
                    <input
                      type="text"
                      value={fields.number}
                      onChange={(e) => setFields({ ...fields, number: e.target.value })}
                      placeholder="Ex: 120"
                      className={inputCls('number')}
                    />
                    {fieldErrors.number && <p className="text-[11px] text-red-400 mt-1">{fieldErrors.number}</p>}
                  </div>
                  <div>
                    <label className="text-xs text-[#A0A0B8] block mb-1">Bairro *</label>
                    <input
                      type="text"
                      value={fields.neighborhood}
                      onChange={(e) => setFields({ ...fields, neighborhood: e.target.value })}
                      placeholder="Bairro"
                      className={inputCls('neighborhood')}
                    />
                    {fieldErrors.neighborhood && <p className="text-[11px] text-red-400 mt-1">{fieldErrors.neighborhood}</p>}
                  </div>
                  <div>
                    <label className="text-xs text-[#A0A0B8] block mb-1">Cidade *</label>
                    <input
                      type="text"
                      value={fields.city}
                      onChange={(e) => setFields({ ...fields, city: e.target.value })}
                      placeholder="Cidade"
                      className={inputCls('city')}
                    />
                    {fieldErrors.city && <p className="text-[11px] text-red-400 mt-1">{fieldErrors.city}</p>}
                  </div>
                  <div>
                    <label className="text-xs text-[#A0A0B8] block mb-1">Estado (UF) *</label>
                    <select
                      value={fields.state}
                      onChange={(e) => setFields({ ...fields, state: e.target.value })}
                      className={inputCls('state')}
                    >
                      <option value="">UF</option>
                      {BRAZIL_UFS.map((uf) => (
                        <option key={uf} value={uf}>
                          {uf}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.state && <p className="text-[11px] text-red-400 mt-1">{fieldErrors.state}</p>}
                  </div>
                </div>
              </div>

              {/* Dados do Paciente (somente quando responsável por outro paciente ou pet) */}
              {hasPatient && (
                <div className="bg-[#121A16] border border-emerald-500/30 rounded-2xl p-5 space-y-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                    4. Dados do {responsableType === 'pet' ? 'Pet / Paciente' : 'Paciente Dependente'}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="text-xs text-[#A0A0B8] block mb-1">Nome do Paciente *</label>
                      <input
                        type="text"
                        value={patientFields.name_associate}
                        onChange={(e) => setPatientFields({ ...patientFields, name_associate: e.target.value })}
                        placeholder="Nome"
                        className={inputCls('patient.name_associate')}
                      />
                      {fieldErrors['patient.name_associate'] && (
                        <p className="text-[11px] text-red-400 mt-1">{fieldErrors['patient.name_associate']}</p>
                      )}
                    </div>
                    <div>
                      <label className="text-xs text-[#A0A0B8] block mb-1">Sobrenome do Paciente *</label>
                      <input
                        type="text"
                        value={patientFields.lastname_associate}
                        onChange={(e) => setPatientFields({ ...patientFields, lastname_associate: e.target.value })}
                        placeholder="Sobrenome"
                        className={inputCls('patient.lastname_associate')}
                      />
                      {fieldErrors['patient.lastname_associate'] && (
                        <p className="text-[11px] text-red-400 mt-1">{fieldErrors['patient.lastname_associate']}</p>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label className="text-xs text-[#A0A0B8] block mb-1">CPF do Paciente *</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={patientFields.cpf_associate}
                        onChange={(e) =>
                          setPatientFields({ ...patientFields, cpf_associate: formatCpfMask(e.target.value) })
                        }
                        placeholder="000.000.000-00"
                        className={inputCls('patient.cpf_associate')}
                      />
                      {fieldErrors['patient.cpf_associate'] && (
                        <p className="text-[11px] text-red-400 mt-1">{fieldErrors['patient.cpf_associate']}</p>
                      )}
                    </div>
                    <div>
                      <label className="text-xs text-[#A0A0B8] block mb-1">RG do Paciente *</label>
                      <input
                        type="text"
                        value={patientFields.rg_associate}
                        onChange={(e) => setPatientFields({ ...patientFields, rg_associate: e.target.value })}
                        placeholder="Número do RG"
                        className={inputCls('patient.rg_associate')}
                      />
                      {fieldErrors['patient.rg_associate'] && (
                        <p className="text-[11px] text-red-400 mt-1">{fieldErrors['patient.rg_associate']}</p>
                      )}
                    </div>
                    <div>
                      <label className="text-xs text-[#A0A0B8] block mb-1">Nascimento do Paciente *</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={patientFields.birthday_associate}
                        onChange={(e) =>
                          setPatientFields({ ...patientFields, birthday_associate: formatDateMask(e.target.value) })
                        }
                        placeholder="DD/MM/AAAA"
                        className={inputCls('patient.birthday_associate')}
                      />
                      {fieldErrors['patient.birthday_associate'] && (
                        <p className="text-[11px] text-red-400 mt-1">{fieldErrors['patient.birthday_associate']}</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Documentos obrigatórios + opcionais */}
              <div className="bg-[#12121A] border border-[#262636] rounded-2xl p-5 space-y-4">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                    {hasPatient ? '5.' : '4.'} Documentos Obrigatórios
                  </h3>
                  <p className="text-[11px] text-[#8A8A9E] mt-0.5">
                    Aceitos apenas JPG, PNG, GIF ou PDF legítimos com até 10 MB por arquivo.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {renderFileUploader('identity', 'Documento de Identidade (RG ou CNH)', 'Foto legível ou PDF do associado responsável', true)}
                  {renderFileUploader('proof_of_address', 'Comprovante de Residência', 'Conta de luz, água, internet ou telefone recente', true)}
                  {hasPatient &&
                    renderFileUploader('patient_identity', 'Documento do Paciente', 'RG, certidão ou identificação do paciente', true)}
                </div>

                <div className="pt-2 border-t border-[#262636]">
                  <button
                    type="button"
                    onClick={() => setShowOptionalDocs((prev) => !prev)}
                    className="flex items-center gap-2 text-xs font-bold text-[#A0A0B8] hover:text-white transition-colors cursor-pointer"
                  >
                    {showOptionalDocs ? <ChevronUp className="w-4 h-4 text-emerald-400" /> : <ChevronDown className="w-4 h-4 text-emerald-400" />}
                    <span>Anexar documentos clínicos opcionais (Receitas, Laudos, ANVISA)</span>
                  </button>

                  {showOptionalDocs && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-3.5">
                      {OPTIONAL_DOC_SLOTS.map((slot) => renderFileUploader(slot.key, slot.label, slot.hint, false))}
                    </div>
                  )}
                </div>
              </div>

              {/* Erro geral */}
              {formError && (
                <div className="bg-red-500/10 border border-red-500/40 rounded-xl px-4 py-3 text-xs text-red-200 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Submit */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2 text-[11px] text-[#8A8A9E]">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Envio criptografado diretamente ao servidor seguro da associação.</span>
                </div>
                <button
                  type="submit"
                  disabled={isSubmitting || !isConfigured}
                  className={`w-full sm:w-auto px-6 py-3.5 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-all ${
                    isSubmitting || !isConfigured
                      ? 'bg-[#262636] text-[#6A6A7E] cursor-not-allowed'
                      : 'bg-mecura-neon hover:bg-[#b5ff33] text-[#0A0A0F] shadow-[0_0_20px_rgba(166,255,0,0.2)] cursor-pointer'
                  }`}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Enviando Cadastro...</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      <span>Enviar Cadastro e Gerar Termo</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </>
      )}

      {/* ABA 2: ASSOCIADOS CADASTRADOS (ADMIN) */}
      {mode === 'admin' && subTab === 'list' && (
        <div className="bg-[#12121A] border border-[#262636] rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#6A6A7E] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={listSearch}
                onChange={(e) => setListSearch(e.target.value)}
                placeholder="Filtrar por nome, e-mail, CPF ou ID..."
                className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-[#5A5A70] outline-none focus:border-emerald-400"
              />
            </div>

            <button
              type="button"
              onClick={handleLoadAssociates}
              disabled={listLoading || !isConfigured}
              className="px-4 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${listLoading ? 'animate-spin' : ''}`} />
              <span>{listLoading ? 'Atualizando...' : 'Atualizar Lista'}</span>
            </button>
          </div>

          <p className="text-[11px] text-[#7A7A90]">
            Lista exclusiva de responsáveis cadastrados por esta integração (limite da API: 10 consultas/minuto). Clique em <strong>Ver / Status</strong> para conferir se o termo foi assinado.
          </p>

          {listError && (
            <div className="bg-red-500/10 border border-red-500/40 rounded-xl px-4 py-3 text-xs text-red-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{listError}</span>
            </div>
          )}

          {!listLoading && filteredAssociates.length === 0 ? (
            <div className="text-center py-10 text-xs text-[#8A8A9E] border border-dashed border-[#262636] rounded-xl">
              {listLoadedOnce
                ? 'Nenhum associado encontrado.'
                : 'Clique em "Atualizar Lista" para carregar os associados cadastrados.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#262636] text-[11px] uppercase tracking-wider text-[#7A7A90]">
                    <th className="py-2.5 pr-3">ID</th>
                    <th className="py-2.5 pr-3">Associado</th>
                    <th className="py-2.5 pr-3">E-mail</th>
                    <th className="py-2.5 pr-3">Cidade / UF</th>
                    <th className="py-2.5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E1E2C] text-xs">
                  {filteredAssociates.map((a) => (
                    <tr key={a.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 pr-3 font-mono font-bold text-emerald-300">#{a.id}</td>
                      <td className="py-3 pr-3 font-semibold text-white">
                        {a.name_associate} {a.lastname_associate}
                        {a.cpf_associate && <div className="text-[11px] text-[#7A7A90] font-normal">{a.cpf_associate}</div>}
                      </td>
                      <td className="py-3 pr-3 text-[#B0B0C6]">{a.email_account || '—'}</td>
                      <td className="py-3 pr-3 text-[#8A8A9E]">
                        {a.city ? `${a.city}${a.state ? ` / ${a.state}` : ''}` : '—'}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleInspectAssociate(a.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            title="Consultar detalhes e status de assinatura"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Status
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(a)}
                            className="p-1.5 rounded-lg bg-[#1A1A26] hover:bg-[#252536] text-[#B0B0C6] hover:text-white cursor-pointer"
                            title="Editar dados"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteConfirm({
                                id: a.id,
                                name: `${a.name_associate || ''} ${a.lastname_associate || ''}`.trim() || `#${a.id}`,
                                deleting: false,
                                error: null
                              })
                            }
                            className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer"
                            title="Excluir associado"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* MODAL DETALHES & STATUS DO TERMO */}
      {detailModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#12121A] border border-[#2A2A3D] rounded-2xl max-w-xl w-full p-5 space-y-4 max-h-[88vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-400" />
                Associado #{detailModal.id}
              </h3>
              <button
                type="button"
                onClick={() => setDetailModal(null)}
                className="p-1.5 rounded-lg text-[#8A8A9E] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {detailModal.loading ? (
              <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#9A9AB2]">
                <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                Consultando status na Sou Cannabis...
              </div>
            ) : detailModal.error ? (
              <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 text-xs text-red-200">
                {detailModal.error}
              </div>
            ) : detailModal.data ? (
              <div className="space-y-4 text-xs">
                <div
                  className={`rounded-xl p-3.5 border flex items-center justify-between ${
                    detailModal.data.signed
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                      : 'bg-amber-500/10 border-amber-500/40 text-amber-200'
                  }`}
                >
                  <div>
                    <div className="font-bold text-sm">
                      {detailModal.data.signed ? 'Termo Assinado' : 'Aguardando Assinatura do Termo'}
                    </div>
                    <div className="text-[11px] opacity-80">
                      {detailModal.data.signed
                        ? 'O associado já assinou o termo oficial na Sou Cannabis.'
                        : 'O status só muda para assinado após o associado concluir a assinatura.'}
                    </div>
                  </div>
                  {isSafeHttpsUrl(detailModal.data.associate?.contract) && (
                    <a
                      href={detailModal.data.associate!.contract!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-lg bg-black/30 hover:bg-black/50 text-white font-bold flex items-center gap-1.5 shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Contrato
                    </a>
                  )}
                </div>

                {detailModal.data.associate && (
                  <div className="bg-[#0A0A0F] border border-[#262636] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="text-[10px] text-[#7A7A90] block">Nome completo</span>
                      <span className="text-white font-semibold">
                        {detailModal.data.associate.name_associate} {detailModal.data.associate.lastname_associate}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#7A7A90] block">E-mail</span>
                      <span className="text-white">{detailModal.data.associate.email_account || '—'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#7A7A90] block">CPF / Nascimento</span>
                      <span className="text-white">
                        {detailModal.data.associate.cpf_associate || '—'} • {detailModal.data.associate.birthday_associate || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#7A7A90] block">Cidade / UF</span>
                      <span className="text-white">
                        {detailModal.data.associate.city || '—'} / {detailModal.data.associate.state || '—'}
                      </span>
                    </div>
                  </div>
                )}

                {detailModal.data.patient && (
                  <div className="bg-[#121A16] border border-emerald-500/20 rounded-xl p-4">
                    <div className="text-[10px] uppercase tracking-wider text-emerald-400 font-bold mb-1.5">
                      Paciente Vinculado
                    </div>
                    <div className="text-white font-semibold">
                      {detailModal.data.patient.name_associate} {detailModal.data.patient.lastname_associate}
                    </div>
                    <div className="text-[#9A9AB2] mt-0.5">
                      CPF: {detailModal.data.patient.cpf_associate || '—'} • Nasc.: {detailModal.data.patient.birthday_associate || '—'}
                    </div>
                  </div>
                )}

                {detailModal.data.documents.length > 0 && (
                  <div className="bg-[#0A0A0F] border border-[#262636] rounded-xl p-4 space-y-1.5">
                    <div className="text-[10px] uppercase tracking-wider text-[#8A8A9E] font-bold">
                      Documentos Anexados ({detailModal.data.documents.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {detailModal.data.documents.map((docItem, idx) => (
                        <span
                          key={`${docItem.key || 'doc'}-${idx}`}
                          className="px-2.5 py-1 rounded-lg bg-[#1A1A26] border border-[#2B2B3E] text-[11px] text-emerald-300"
                        >
                          {docItem.key || docItem.name || 'documento'}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* MODAL EDITAR ASSOCIADO */}
      {editingAssociate && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#12121A] border border-[#2A2A3D] rounded-2xl max-w-lg w-full p-5 space-y-4 max-h-[88vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Editar Associado #{editingAssociate.id}</h3>
              <button
                type="button"
                onClick={() => setEditingAssociate(null)}
                className="p-1.5 rounded-lg text-[#8A8A9E] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-[#9A9AB2] block mb-1">Nome</label>
                <input
                  type="text"
                  value={editingAssociate.draft.name_associate || ''}
                  onChange={(e) =>
                    setEditingAssociate((prev) =>
                      prev ? { ...prev, draft: { ...prev.draft, name_associate: e.target.value } } : null
                    )
                  }
                  className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-3 py-2 text-white outline-none focus:border-emerald-400"
                />
              </div>
              <div>
                <label className="text-[#9A9AB2] block mb-1">Sobrenome</label>
                <input
                  type="text"
                  value={editingAssociate.draft.lastname_associate || ''}
                  onChange={(e) =>
                    setEditingAssociate((prev) =>
                      prev ? { ...prev, draft: { ...prev.draft, lastname_associate: e.target.value } } : null
                    )
                  }
                  className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-3 py-2 text-white outline-none focus:border-emerald-400"
                />
              </div>
              <div>
                <label className="text-[#9A9AB2] block mb-1">Telefone</label>
                <input
                  type="text"
                  value={editingAssociate.draft.mobile_number || ''}
                  onChange={(e) =>
                    setEditingAssociate((prev) =>
                      prev ? { ...prev, draft: { ...prev.draft, mobile_number: e.target.value } } : null
                    )
                  }
                  className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-3 py-2 text-white outline-none focus:border-emerald-400"
                />
              </div>
              <div>
                <label className="text-[#9A9AB2] block mb-1">E-mail</label>
                <input
                  type="email"
                  value={editingAssociate.draft.email_account || ''}
                  onChange={(e) =>
                    setEditingAssociate((prev) =>
                      prev ? { ...prev, draft: { ...prev.draft, email_account: e.target.value } } : null
                    )
                  }
                  className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-3 py-2 text-white outline-none focus:border-emerald-400"
                />
              </div>
              <div>
                <label className="text-[#9A9AB2] block mb-1">Cidade</label>
                <input
                  type="text"
                  value={editingAssociate.draft.city || ''}
                  onChange={(e) =>
                    setEditingAssociate((prev) =>
                      prev ? { ...prev, draft: { ...prev.draft, city: e.target.value } } : null
                    )
                  }
                  className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-3 py-2 text-white outline-none focus:border-emerald-400"
                />
              </div>
              <div>
                <label className="text-[#9A9AB2] block mb-1">UF</label>
                <select
                  value={editingAssociate.draft.state || ''}
                  onChange={(e) =>
                    setEditingAssociate((prev) =>
                      prev ? { ...prev, draft: { ...prev.draft, state: e.target.value } } : null
                    )
                  }
                  className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-3 py-2 text-white outline-none focus:border-emerald-400"
                >
                  <option value="">Manter atual</option>
                  {BRAZIL_UFS.map((uf) => (
                    <option key={uf} value={uf}>
                      {uf}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-[#9A9AB2] block mb-1">Rua</label>
                <input
                  type="text"
                  value={editingAssociate.draft.street || ''}
                  onChange={(e) =>
                    setEditingAssociate((prev) =>
                      prev ? { ...prev, draft: { ...prev.draft, street: e.target.value } } : null
                    )
                  }
                  className="w-full bg-[#0A0A0F] border border-[#262636] rounded-xl px-3 py-2 text-white outline-none focus:border-emerald-400"
                />
              </div>
            </div>

            {editingAssociate.error && (
              <div className="bg-red-500/10 border border-red-500/40 rounded-xl p-3 text-xs text-red-200">
                {editingAssociate.error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingAssociate(null)}
                className="px-4 py-2 rounded-xl bg-[#1A1A26] text-xs font-semibold text-[#A0A0B8] hover:text-white cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={editingAssociate.saving}
                onClick={handleSaveEdit}
                className="px-4 py-2 rounded-xl bg-mecura-neon hover:bg-[#b5ff33] text-[#0A0A0F] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {editingAssociate.saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Salvar Alterações
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONFIRMAR EXCLUSÃO */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#12121A] border border-red-500/30 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/15 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-red-400" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Excluir associado #{deleteConfirm.id}?</h3>
                <p className="text-xs text-[#9A9AB2] mt-1 leading-relaxed">
                  Isso removerá <strong>{deleteConfirm.name}</strong>, os documentos anexados e o paciente vinculado na Sou Cannabis. Se existir pedido ou serviço ativo, a exclusão é bloqueada automaticamente.
                </p>
              </div>
            </div>

            {deleteConfirm.error && (
              <div className="bg-red-500/10 border border-red-500/40 rounded-xl p-3 text-xs text-red-200">
                {deleteConfirm.error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 rounded-xl bg-[#1A1A26] text-xs font-semibold text-[#A0A0B8] hover:text-white cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleteConfirm.deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-red-500 hover:bg-red-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {deleteConfirm.deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
