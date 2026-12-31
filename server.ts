import express from "express";
import webpush from "web-push";
import path from "node:path";
import fs from "node:fs";
import { MercadoPagoConfig, Preference, Payment } from 'mercadopago';
import dotenv from 'dotenv';
import { initializeApp } from "firebase/app";
import { getFirestore, setLogLevel, doc, getDoc, setDoc, deleteDoc, collection, getDocs, query, where, addDoc, limit } from "firebase/firestore/lite";
import firebaseConfig from "./firebase-applet-config.json";
import { calculateAffiliateCommission } from "./src/utils/commissionCalculator";

dotenv.config();

setLogLevel("silent");
const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);

process.on("uncaughtException", (err) => {
  console.error("[SERVER] Uncaught Exception (prevented crash):", err);
});

process.on("unhandledRejection", (reason) => {
  console.error("[SERVER] Unhandled Rejection (prevented crash):", reason);
});

const app = express();

function startServer() {
  const PORT = process.env.PORT || 3000;

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  // CORS middleware to ensure seamless file uploads and downloads across domains/iframes/mobile
  app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS");
    res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization");
    if (req.method === "OPTIONS") {
      return res.sendStatus(200);
    }
    next();
  });

  // Helper para obter o cliente Mercado Pago dinâmico (prioriza Secrets do servidor via process.env)
  const isValidMpToken = (val?: string) => {
    const trimmed = (val || "").trim();
    return Boolean(trimmed && trimmed.length >= 20 && trimmed !== "123456" && trimmed !== "TEST_TOKEN");
  };

  const extractCollectorId = (token: string): string | null => {
    const parts = token.trim().split("-");
    const last = parts[parts.length - 1] || "";
    return /^\d{6,}$/.test(last) ? last : null;
  };

  const MP_ENV_KEYS = [
    "MERCADO_PAGO_ACCESS_TOKEN",
    "MP_ACCESS_TOKEN",
    "MERCADO_PAGO_ACESS_TOKEN",
    "MP_ACESS_TOKEN"
  ] as const;

  const getMpClient = async () => {
    let token = "";
    let source: "env" | "firestore" = "env";
    let envKey: string | null = null;

    for (const key of MP_ENV_KEYS) {
      const candidate = (process.env[key] || "").trim();
      if (isValidMpToken(candidate)) {
        token = candidate;
        envKey = key;
        break;
      }
    }

    if (!token) {
      try {
        const snap = await getDoc(doc(db, "settings", "mercadopago"));
        const storedToken = typeof snap.data()?.accessToken === "string" ? snap.data()!.accessToken.trim() : "";
        if (snap.exists() && isValidMpToken(storedToken)) {
          token = storedToken;
          source = "firestore";
        }
      } catch (err) {
        console.warn("[MP] Não foi possível consultar token no Firestore:", err);
      }
    }
    if (!isValidMpToken(token)) {
      return null;
    }
    return {
      client: new MercadoPagoConfig({ accessToken: token }),
      token,
      source,
      envKey,
      collectorId: extractCollectorId(token)
    };
  };

  const geminiKey = process.env.GEMINI_API_KEY || "";

  console.log("-----------------------------------------");
  console.log("🛰️ MONITORAMENTO DE CONFIGURAÇÃO:");
  console.log("Gemini IA:", geminiKey ? `✅ ATIVO (${geminiKey.substring(0, 10)}...)` : "❌ AUSENTE");
  console.log("CWD:", process.cwd());
  console.log("-----------------------------------------");

  // API Routes

  const UPLOADS_DIR = path.join(process.cwd(), 'uploads');
  try {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
  } catch (dirErr) {
    console.warn("[UPLOADS] Não foi possível criar pasta uploads:", dirErr);
  }

  // Upload endpoint: accepts file base64, saves to uploads/ and Firestore for durability
  app.post("/api/upload", async (req, res) => {
    try {
      const { filename, data, type } = req.body;
      if (!data) {
        return res.status(400).json({ error: "Nenhum dado enviado" });
      }

      const fileExt = path.extname(filename || 'documento.pdf') || '.pdf';
      const cleanBaseName = path.basename(filename || 'arquivo', fileExt).replace(/[^a-zA-Z0-9_\-]/g, '_');
      const uniqueFileName = `${Date.now()}_${cleanBaseName}${fileExt}`;
      const filePath = path.join(UPLOADS_DIR, uniqueFileName);

      // Support data URL: data:application/pdf;base64,... or raw base64
      const base64Data = data.includes(';base64,') ? data.split(';base64,')[1] : data;
      const buffer = Buffer.from(base64Data, 'base64');
      fs.writeFileSync(filePath, buffer);

      // Persist to Firestore (chunked if > 600KB so it never hits Firestore's 1 MiB document limit)
      const CHUNK_SIZE = 600000;
      if (base64Data.length <= CHUNK_SIZE) {
        try {
          await setDoc(doc(db, "stored_files", uniqueFileName), {
            filename: uniqueFileName,
            originalName: filename || uniqueFileName,
            base64Data: base64Data,
            chunkCount: 0,
            type: type || 'application/pdf',
            size: buffer.length,
            createdAt: new Date().toISOString()
          });
        } catch (fsErr) {
          console.warn("[UPLOAD] Erro ao salvar no Firestore (continuando com arquivo local):", fsErr);
        }
      } else if (base64Data.length <= CHUNK_SIZE * 12) {
        try {
          const chunks: string[] = [];
          for (let i = 0; i < base64Data.length; i += CHUNK_SIZE) {
            chunks.push(base64Data.slice(i, i + CHUNK_SIZE));
          }
          await setDoc(doc(db, "stored_files", uniqueFileName), {
            filename: uniqueFileName,
            originalName: filename || uniqueFileName,
            chunkCount: chunks.length,
            type: type || 'application/pdf',
            size: buffer.length,
            createdAt: new Date().toISOString()
          });
          await Promise.all(
            chunks.map((chunk, idx) =>
              setDoc(doc(db, "stored_files", uniqueFileName, "chunks", String(idx)), {
                index: idx,
                data: chunk
              })
            )
          );
        } catch (fsErr) {
          console.warn("[UPLOAD] Erro ao salvar arquivo em chunks no Firestore:", fsErr);
        }
      }

      const fileUrl = `/api/files/${uniqueFileName}`;
      console.log(`[UPLOAD] Arquivo salvo com sucesso: ${uniqueFileName} (${buffer.length} bytes)`);

      res.json({
        success: true,
        url: fileUrl,
        fileId: uniqueFileName,
        name: filename || uniqueFileName,
        size: buffer.length,
        type: type || 'application/pdf'
      });
    } catch (err: any) {
      console.error("[UPLOAD] Erro ao salvar arquivo:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // Serve uploaded files directly with correct Content-Type and download headers (disk or Firestore fallback)
  app.get("/api/files/:filename", async (req, res) => {
    try {
      const safeFilename = path.basename(req.params.filename);
      const filePath = path.join(UPLOADS_DIR, safeFilename);

      const ext = path.extname(safeFilename).toLowerCase();
      let contentType = 'application/octet-stream';
      if (ext === '.pdf') contentType = 'application/pdf';
      else if (ext === '.png') contentType = 'image/png';
      else if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
      else if (ext === '.webp') contentType = 'image/webp';

      const isInline = req.query.inline === '1' || req.query.view === '1';
      const disposition = isInline ? 'inline' : 'attachment';

      if (fs.existsSync(filePath)) {
        res.setHeader('Content-Type', contentType);
        res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(safeFilename)}"`);
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.sendFile(filePath);
      }

      // Fallback: Check Firestore stored_files collection (including chunked files)
      try {
        const fileDoc = await getDoc(doc(db, "stored_files", safeFilename));
        if (fileDoc.exists()) {
          const fileData = fileDoc.data();
          let fullBase64 = fileData?.base64Data || '';
          if (!fullBase64 && fileData?.chunkCount && Number(fileData.chunkCount) > 0) {
            const chunksSnap = await getDocs(collection(db, "stored_files", safeFilename, "chunks"));
            if (!chunksSnap.empty) {
              const sortedChunks = chunksSnap.docs
                .map(d => d.data())
                .sort((a, b) => Number(a.index || 0) - Number(b.index || 0));
              fullBase64 = sortedChunks.map(c => c.data || '').join('');
            }
          }
          if (fullBase64) {
            const buffer = Buffer.from(fullBase64, 'base64');
            firestoreTrafficGuard.recordRead("api_files_fallback", 1 + Number(fileData?.chunkCount || 0), buffer.length);
            // Cache to disk
            try { fs.writeFileSync(filePath, buffer); } catch (_) {}

            res.setHeader('Content-Type', fileData.type || contentType);
            res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(safeFilename)}"`);
            res.setHeader('Content-Length', buffer.length);
            res.setHeader('Cache-Control', 'public, max-age=86400');
            return res.send(buffer);
          }
        }
      } catch (fsErr) {
        console.warn("[FILES] Erro ao consultar Firestore:", fsErr);
      }

      return res.status(404).json({ error: "Arquivo não encontrado." });
    } catch (err: any) {
      console.error("[FILES] Erro:", err);
      res.status(500).json({ error: "Erro ao carregar arquivo." });
    }
  });

  const vapidPublic = (process.env.VAPID_PUBLIC_KEY || "BNhGkh4NPQdL5-v97cIGWleXsEuVlZiW6YGu3866y33lZuMB_INQ-nJh0Ff-DECy-uIO-E2X4KdDvEw2oo0--Aw").trim();
  const vapidPrivate = (process.env.VAPID_PRIVATE_KEY || "qQnw0dxc2m0c1fFN444rwuE0mWbZrrYeiQcbTKeXy8M").trim();
  try {
    webpush.setVapidDetails('mailto:lucasdanieltrader@gmail.com', vapidPublic, vapidPrivate);
  } catch (vapidErr) {
    console.warn("[PUSH] Aviso ao configurar chaves VAPID:", vapidErr);
  }
  
  app.get('/api/health', (req, res) => {
    res.status(200).json({ status: 'ok', uptime: process.uptime() });
  });

  app.get('/api/vapid-public-key', (req, res) => {
    res.send(vapidPublic);
  });
  
  app.post('/api/send-push', async (req, res) => {
    const { userId, title, body, url } = req.body;
    console.log('[PUSH] Request received for userId:', userId, 'Title:', title);
    if (!userId) {
      console.warn('[PUSH] No userId provided');
      return res.status(400).json({ error: 'No userId' });
    }
    try {
      const userDoc = await getDoc(doc(db, 'users', userId));
      if (!userDoc.exists()) {
        console.warn('[PUSH] User not found in DB:', userId);
        return res.status(404).json({ error: 'User not found' });
      }
      const userData = userDoc.data();
      const subscription = userData.pushSubscription;
      if (!subscription) {
        console.warn('[PUSH] User has no push subscription:', userId);
        return res.status(400).json({ error: 'User has no push subscription' });
      }
      
      await webpush.sendNotification(subscription, JSON.stringify({ title, body, url }), { urgency: 'high', TTL: 86400 });
      console.log('[PUSH] Successfully sent Web Push to:', userId);
      res.json({ success: true });
    } catch (error) {
      console.error('[PUSH] Error sending Web Push:', error);
      res.status(500).json({ error: 'Failed' });
    }
  });

  const QUEUE_CACHE_FILE = path.join(process.cwd(), "server_queue_cache.json");

  const loadServerQueue = (): any[] => {
    try {
      if (fs.existsSync(QUEUE_CACHE_FILE)) {
        const raw = fs.readFileSync(QUEUE_CACHE_FILE, "utf-8");
        return JSON.parse(raw);
      }
    } catch (e) {
      console.warn("[QUEUE CACHE] Error loading:", e);
    }
    return [];
  };

  const saveServerQueue = (items: any[]) => {
    try {
      fs.writeFileSync(QUEUE_CACHE_FILE, JSON.stringify(items, null, 2), "utf-8");
    } catch (e) {
      console.warn("[QUEUE CACHE] Error saving:", e);
    }
  };

  // Seed Maria Carolina in server queue if not present so she is ready for the doctor
  try {
    const currentQueue = loadServerQueue();
    const mariaExists = currentQueue.some(p => p.id === 'hrQazJzMxJRsmgK5sQdMk3lJY9B2' || p.email === 'mariacarolb@hotmail.com.br');
    if (!mariaExists) {
      currentQueue.unshift({
        id: 'hrQazJzMxJRsmgK5sQdMk3lJY9B2',
        patientName: 'Maria Carolina dos Santos Benvenutti',
        email: 'mariacarolb@hotmail.com.br',
        phone: '(54) 99989-9264',
        cpf: '009.185.260-94',
        birthDate: '07/06/1999',
        tier: 'basic',
        isPremium: false,
        plan: 'basic',
        status: 'waiting',
        joinedAt: new Date().toISOString(),
        hasUnread: true,
        lastMessageAt: new Date().toISOString(),
        lastMessageText: 'Paciente aguardando consulta com o médico.',
        answers: {
          objectives: ['Ansiedade e Estresse'],
          intensity: '5',
          duration: 'anos',
          description: 'tenho ansiedade e fico muito nervosa sempre com questoes do dia a dia, no trabalho, em casa, minha cabeça esta sempre pensando e me cobrando ',
          cannabis: true,
          cannabis_details: 'faço o uso onde me auxilia muito com a ansiedade e estresse ',
          sex: 'F',
          weight: '65',
          height: '1.67',
          phone: '(54) 99989-9264',
          birthDate: '07/06/1999',
          cpf: '009.185.260-94',
          diseaseOrigin: 'com o decorrer do tempo e as muitas cobranças de rotina como ser mãe, responsabilidades de vida adulta, algumas pressões familiares começaram a cada vez pesar mais em aspectos variados da minha vida '
        }
      });
      saveServerQueue(currentQueue);
    }
  } catch (err) {
    console.warn("[QUEUE SEED] Warning:", err);
  }

  const isMecuraPayment = (p: any): boolean => {
    if (!p || (p.status !== 'approved' && p.status !== 'completed')) return false;
    const idStr = String(p.id || p.mpId || '');
    if (!/^\d+$/.test(idStr)) return false;
    const gross = Number(p.transaction_amount ?? p.grossValue ?? p.value ?? 0);
    const refunded = Number(p.transaction_amount_refunded ?? 0);
    if (gross <= 0 || refunded >= gross) return false;
    if (p.operation_type === 'pos_payment' || p.operation_type === 'money_transfer') return false;
    const desc = (p.description || p.type || '').toLowerCase();
    const hasMeta = Boolean(
      p.metadata &&
      (p.metadata.patient_id ||
        p.metadata.patient_name ||
        p.metadata.plan ||
        p.metadata.selected_service_ids ||
        p.metadata.is_premium !== undefined ||
        p.metadata.coupon_code !== undefined)
    );
    return (
      desc.includes('mecura') ||
      desc.includes('consulta') ||
      desc.includes('laudo') ||
      desc.includes('farmac') ||
      desc.includes('agron') ||
      desc.includes('psic') ||
      desc.includes('acompanhamento') ||
      desc.includes('acesso vip') ||
      desc.includes('plano completo') ||
      hasMeta
    );
  };

  const resolvePaymentPlan = (payment: any) => {
    const grossValue = Number(payment.transaction_amount ?? payment.grossValue ?? payment.value) || 0;
    const netReceivedAmount = Number(payment.transaction_details?.net_received_amount ?? payment.netReceivedAmount ?? grossValue) || 0;
    const feeAmount = Number(Math.max(0, grossValue - netReceivedAmount).toFixed(2));
    const val = netReceivedAmount;
    const rawDesc = String(payment.description || payment.type || '').trim();
    const desc = rawDesc.toLowerCase();
    const metaPlan = payment.metadata?.plan || payment.plan || payment.selectedOffer;
    const rawServiceIds = payment.metadata?.selected_service_ids || payment.selectedServiceIds;
    const selectedServiceIds: string[] = Array.isArray(rawServiceIds)
      ? rawServiceIds
      : (typeof rawServiceIds === 'string' && rawServiceIds.trim() ? rawServiceIds.split(',').map((s: string) => s.trim()).filter(Boolean) : []);

    let plan: 'basic' | 'premium' | 'complete' | 'psychologist' = 'basic';
    if (metaPlan === 'complete' || metaPlan === 'premium' || metaPlan === 'psychologist' || metaPlan === 'basic') {
      plan = metaPlan;
    } else if (desc.includes('completo') || desc.includes('360')) {
      plan = 'complete';
    } else if ((desc.includes('psicólogo') || desc.includes('psicologo') || desc.includes('marco antônio')) && !desc.includes('consulta') && !desc.includes('médico')) {
      plan = 'psychologist';
    } else if (desc.includes('vip') || desc.includes('premium') || desc.includes('agron') || desc.includes('farmac') || desc.includes('psicomotor') || desc.includes('evolutivo') || grossValue >= 100 || payment.metadata?.is_premium === true) {
      plan = 'premium';
    } else {
      plan = 'basic';
    }
    const isPrem = plan === 'premium' || plan === 'complete';
    const queueType = plan === 'psychologist' ? 'psychologist' : 'doctor';
    const allowDualChat = plan === 'complete';
    const cleanDescriptionLabel = rawDesc.replace(/\s*-\s*Mecura$/i, '').trim();
    const typeLabel =
      cleanDescriptionLabel ||
      (plan === 'complete' ? 'Atendimento Multidisciplinar (Médico + Psicólogo)' :
      plan === 'premium' ? 'Serviços Clínicos / Laudos Mecura' :
      plan === 'psychologist' ? 'Psicólogo + Laudo de Acompanhamento' :
      'Consulta Médica Inicial');
    return { plan, isPrem, queueType, allowDualChat, typeLabel, val, netReceivedAmount, grossValue, feeAmount, selectedServiceIds };
  };

  const processApprovedPayment = async (payment: any) => {
    try {
      if (!isMecuraPayment(payment)) return;
      const { plan: resolvedPlan, isPrem, queueType: resolvedQueueType, allowDualChat, typeLabel, val, netReceivedAmount, grossValue, feeAmount, selectedServiceIds } = resolvePaymentPlan(payment);
      const rawPayerEmail = payment.metadata?.patient_email || payment.payer?.email || '';
      const payerEmail = rawPayerEmail && !String(rawPayerEmail).toLowerCase().includes('xxx') ? rawPayerEmail : '';
      const rawFirst = payment.payer?.first_name && !String(payment.payer.first_name).toLowerCase().includes('xxx') ? payment.payer.first_name : '';
      const rawLast = payment.payer?.last_name && !String(payment.payer.last_name).toLowerCase().includes('xxx') ? payment.payer.last_name : '';
      const payerName = payment.metadata?.patient_name || (rawFirst ? `${rawFirst} ${rawLast}`.trim() : 'Paciente');
      const patientId = payment.external_reference || payment.metadata?.patient_id;

      const metaCouponCode = payment.metadata?.coupon_code || '';
      const metaCouponId = payment.metadata?.coupon_id || '';
      const metaAffiliateName = payment.metadata?.affiliate_name || '';
      const metaCommPct = Number(payment.metadata?.commission_percentage || 0);
      const metaViaLink = Boolean(payment.metadata?.via_link);
      const metaOrigPrice = Number(payment.metadata?.original_price || grossValue);
      const metaDiscountApplied = Number(Math.max(0, metaOrigPrice - grossValue).toFixed(2));
      const metaCalc = calculateAffiliateCommission({
        paidPrice: grossValue,
        commissionPercentage: metaCommPct,
        selectedServiceIds,
        planKey: resolvedPlan,
        planName: typeLabel,
        originalPrice: metaOrigPrice,
        discountApplied: metaDiscountApplied
      });
      const metaCommVal = metaCalc.commissionValue;

      const paymentDoc: Record<string, any> = {
        mpId: String(payment.id),
        type: typeLabel,
        value: netReceivedAmount,
        netReceivedAmount,
        grossValue,
        feeAmount,
        originalValue: metaOrigPrice,
        plan: resolvedPlan,
        selectedOffer: resolvedPlan,
        ...(selectedServiceIds.length > 0 ? { selectedServiceIds, servicesSummary: typeLabel } : {}),
        queueType: resolvedQueueType,
        allowDualChat: allowDualChat,
        isPremium: isPrem,
        isRealMpPayment: true,
        status: payment.status || 'approved',
        date: payment.date_approved || payment.date_created || new Date().toISOString(),
        payerEmail: payerEmail || '',
        payerName: payerName || 'Paciente',
        patientId: patientId || '',
        paymentMethod: payment.payment_method_id || 'pix',
        ...(metaCouponCode ? {
          couponCode: metaCouponCode,
          couponId: metaCouponId || metaCouponCode,
          affiliateName: metaAffiliateName,
          commissionPercentage: metaCommPct,
          commissionBaseAmount: metaCalc.baseAmount,
          commissionValue: metaCommVal,
          viaReferralLink: metaViaLink
        } : {})
      };

      await setDoc(doc(db, "payments", String(payment.id)), paymentDoc, { merge: true });

      // Identificar o paciente para a fila
      let targetPatientId = patientId;
      let resolvedPatientName = payerName;
      let existingAnswers = {};
      let existingPhone = '';
      let existingCpf = '';
      let existingBirthDate = '';

      // Helper para ignorar e-mails genéricos/placeholders usados no checkout do Mercado Pago
      const isRealPatientEmail = (em?: string) => {
        const c = (em || '').trim().toLowerCase();
        return !!(
          c &&
          c.includes('@') &&
          !c.includes('sem-email') &&
          c !== 'paciente@mecura.com' &&
          c !== 'paciente@mercura.com' &&
          c !== 'paciente.consulta@mecura.com'
        );
      };

      if (!targetPatientId && isRealPatientEmail(payerEmail)) {
        try {
          const cleanMail = payerEmail.toLowerCase().trim();
          const uSnap = await getDocs(query(collection(db, "users"), where("email", "==", cleanMail)));
          if (!uSnap.empty) {
            targetPatientId = uSnap.docs[0].id;
            const uData = uSnap.docs[0].data();
            resolvedPatientName = uData.name || payerName;
            existingAnswers = uData.answers || {};
            existingPhone = uData.phone || '';
            existingCpf = uData.cpf || '';
            existingBirthDate = uData.birthDate || '';
          }
        } catch (qErr) {}
      }

      if (!targetPatientId) {
        targetPatientId = isRealPatientEmail(payerEmail) ? `user_${payerEmail.replace(/[^a-zA-Z0-9]/g, '_')}` : `mp_${payment.id}`;
      }

      // Buscar dados existentes se ainda não foram buscados
      if (existingPhone === '' && targetPatientId) {
        try {
          const userSnap = await getDoc(doc(db, "users", targetPatientId));
          if (userSnap.exists()) {
            const uData = userSnap.data();
            if (uData.name) resolvedPatientName = uData.name;
            existingAnswers = uData.answers || {};
            existingPhone = uData.phone || '';
            existingCpf = uData.cpf || '';
            existingBirthDate = uData.birthDate || '';
          }
        } catch (err) {
          console.warn("[PAYMENT PROCESS] Erro ao buscar user:", err);
        }
      }

      // Inserir ou atualizar na coleção 'queue' para o médico atender
      const queueDocRef = doc(db, "queue", targetPatientId);
      const queuePayload = {
        id: targetPatientId,
        patientName: resolvedPatientName,
        name: resolvedPatientName,
        email: payerEmail || '',
        phone: existingPhone,
        cpf: existingCpf,
        birthDate: existingBirthDate,
        answers: {
          ...(existingAnswers || {}),
          ...(selectedServiceIds.length > 0 ? { selectedServiceIds } : {}),
          ...(typeLabel ? { servicesSummary: typeLabel } : {})
        },
        tier: isPrem ? 'Premium' : 'basic',
        isPremium: isPrem,
        plan: resolvedPlan,
        selectedOffer: resolvedPlan,
        ...(selectedServiceIds.length > 0 ? { selectedServiceIds } : {}),
        servicesSummary: typeLabel,
        paidAmount: grossValue,
        lastPaymentAmount: grossValue,
        queueType: resolvedQueueType,
        allowDualChat: allowDualChat,
        joinedAt: payment.date_approved || new Date().toISOString(),
        status: 'waiting',
        pagamento_consulta: true,
        pagamento_premium: isPrem,
        hasPaid: true,
        isPaid: true,
        hasUnread: true,
        lastMessageText: resolvedQueueType === 'psychologist' ? 'Aguardando atendimento psicológico' : (allowDualChat ? `${typeLabel} — Aguardando atendimento` : `${typeLabel} — Aguardando atendimento médico`),
        lastMessageAt: new Date().toISOString()
      };

      await setDoc(queueDocRef, queuePayload, { merge: true });
      console.log(`[PAYMENT APPROVED] Paciente ${resolvedPatientName} (${targetPatientId}) colocado na fila de espera com plano ${resolvedPlan} (${typeLabel} - R$ ${grossValue.toFixed(2)})!`);

      // Atualizar o documento do usuário
      await setDoc(doc(db, "users", targetPatientId), {
        pagamento_consulta: true,
        pagamento_premium: isPrem,
        hasPaid: true,
        isPaid: true,
        isPremium: isPrem,
        plan: resolvedPlan,
        selectedOffer: resolvedPlan,
        ...(selectedServiceIds.length > 0 ? { selectedServiceIds } : {}),
        servicesSummary: typeLabel,
        paidAmount: grossValue,
        lastPaymentAmount: grossValue,
        queueType: resolvedQueueType,
        allowDualChat: allowDualChat,
        tier: isPrem ? 'Premium' : 'basic',
        inQueue: true,
        isConsultationFinished: false,
        consultationActive: false,
        consultationStatus: 'waiting',
        lastPaymentId: String(payment.id),
        lastPaymentDate: new Date().toISOString(),
        ...(metaCouponCode ? {
          usedCouponCode: metaCouponCode,
          affiliateName: metaAffiliateName,
          viaReferralLink: metaViaLink
        } : {})
      }, { merge: true });

      // Se houve cupom utilizado no pagamento, garantir o registro em 'coupons' no servidor (evitando duplicidade por paymentId)
      if (metaCouponCode || metaCouponId) {
        try {
          const couponsSnap = await getDocs(collection(db, "coupons"));
          let couponDocId = metaCouponId;
          let couponData: any = null;
          couponsSnap.forEach(cDoc => {
            const d = cDoc.data();
            if (cDoc.id === metaCouponId || (d.code && String(d.code).trim().toUpperCase() === String(metaCouponCode).trim().toUpperCase())) {
              couponDocId = cDoc.id;
              couponData = d;
            }
          });
          if (couponDocId && couponData) {
            const existingLogs = Array.isArray(couponData.usageLogs) ? couponData.usageLogs : [];
            const alreadyLogged = existingLogs.some((l: any) => l.paymentId && String(l.paymentId) === String(payment.id));
            if (!alreadyLogged) {
              const cPct = Number(couponData.commissionPercentage ?? metaCommPct ?? 0);
              const cCalc = calculateAffiliateCommission({
                paidPrice: grossValue,
                commissionPercentage: cPct,
                selectedServiceIds,
                planKey: resolvedPlan,
                planName: typeLabel,
                originalPrice: metaOrigPrice,
                discountApplied: metaDiscountApplied,
                discountPercent: couponData.discountType === 'fixed' ? 0 : Number(couponData.discount || 0)
              });
              const newUsageEntry = {
                userId: targetPatientId,
                userEmail: payerEmail || '',
                userName: resolvedPatientName || 'Paciente',
                userPhone: existingPhone || '',
                userCpf: existingCpf || '',
                planName: typeLabel,
                planKey: resolvedPlan,
                ...(selectedServiceIds.length > 0 ? { selectedServiceIds } : {}),
                price: grossValue,
                originalPrice: metaOrigPrice,
                discountApplied: metaDiscountApplied,
                commissionPercentage: cPct,
                commissionBaseAmount: cCalc.baseAmount,
                commissionValue: cCalc.commissionValue,
                commissionPaid: false,
                viaLink: metaViaLink,
                paymentId: String(payment.id),
                usedAt: new Date().toISOString()
              };
              const primaryIdent = (payerEmail && payerEmail.includes('@')) ? payerEmail.trim() : targetPatientId;
              const updatedUsedBy = Array.from(new Set([...(Array.isArray(couponData.usedBy) ? couponData.usedBy : []), primaryIdent]));
              await setDoc(doc(db, "coupons", couponDocId), {
                usedCount: (Number(couponData.usedCount) || 0) + 1,
                usedBy: updatedUsedBy,
                usageLogs: [...existingLogs, newUsageEntry],
                lastUsedAt: new Date().toISOString()
              }, { merge: true });
            }
          }
        } catch (couponErr) {
          console.warn("[PAYMENT PROCESS] Erro ao registrar cupom no servidor:", couponErr);
        }
      }

      // Atualizar também o server queue cache
      try {
        let currentQueue = loadServerQueue();
        const existingIdx = currentQueue.findIndex(p => p.id === targetPatientId || (isRealPatientEmail(payerEmail) && p.email && p.email.toLowerCase() === payerEmail.toLowerCase()));
        if (existingIdx >= 0) {
          currentQueue[existingIdx] = { ...currentQueue[existingIdx], ...queuePayload };
        } else {
          currentQueue.unshift(queuePayload);
        }
        saveServerQueue(currentQueue);
      } catch (cacheErr) {
        console.warn("[PAYMENT PROCESS] Erro ao atualizar server queue cache:", cacheErr);
      }

      // Disparar Web Push para o médico
      try {
        const usersRef = collection(db, 'users');
        const qAdmin = query(usersRef, where('role', '==', 'admin'));
        const adminSnapshot = await getDocs(qAdmin);
        adminSnapshot.forEach(docSnap => {
          const uData = docSnap.data();
          if (uData.pushSubscription) {
            webpush.sendNotification(
              uData.pushSubscription, 
              JSON.stringify({ 
                title: isPrem ? '👑 Novo Paciente na Fila' : '🔔 Novo Paciente na Fila', 
                body: `${resolvedPatientName} pagou ${typeLabel} (R$ ${grossValue.toFixed(2).replace('.', ',')}) e está aguardando atendimento.`, 
                url: '/doctor' 
              }), 
              { urgency: 'high', TTL: 86400 }
            ).catch(() => {});
          }
        });
      } catch (pushErr) {
        console.warn("[PAYMENT PROCESS] Erro ao disparar push:", pushErr);
      }
    } catch (procErr) {
      console.error("[PAYMENT PROCESS] Erro:", procErr);
    }
  };

  // Permanent Server-Side Firestore Traffic & Egress Ceiling Guardrail
  const MAX_SERVER_DAILY_READS = Number(process.env.FIRESTORE_MAX_DAILY_READS || 25_000);
  const MAX_SERVER_DAILY_BYTES = Number(process.env.FIRESTORE_MAX_DAILY_MB || 500) * 1024 * 1024;
  const firestoreTrafficGuard = {
    dayKey: new Date().toISOString().slice(0, 10),
    dailyReads: 0,
    dailyBytes: 0,
    blockedReads: 0,
    byRoute: {} as Record<string, { reads: number; bytes: number }>,
    warnedThreshold: false,
    warnedCap: false,
    resetIfNewDay() {
      const today = new Date().toISOString().slice(0, 10);
      if (this.dayKey !== today) {
        this.dayKey = today;
        this.dailyReads = 0;
        this.dailyBytes = 0;
        this.blockedReads = 0;
        this.byRoute = {};
        this.warnedThreshold = false;
        this.warnedCap = false;
      }
    },
    canRead(): boolean {
      this.resetIfNewDay();
      if (this.dailyReads >= MAX_SERVER_DAILY_READS || this.dailyBytes >= MAX_SERVER_DAILY_BYTES) {
        this.blockedReads += 1;
        if (!this.warnedCap) {
          this.warnedCap = true;
          console.warn(
            `[FIRESTORE GUARD] Daily safety ceiling reached (${this.dailyReads} reads / ${(
              this.dailyBytes /
              (1024 * 1024)
            ).toFixed(1)} MB). Serving non-critical reads from server cache until UTC midnight.`
          );
        }
        return false;
      }
      return true;
    },
    recordRead(route: string, docCount: number, estimatedBytes = 0) {
      this.resetIfNewDay();
      const docs = Math.max(0, docCount);
      const bytes = Math.max(0, estimatedBytes);
      this.dailyReads += docs;
      this.dailyBytes += bytes;
      if (!this.byRoute[route]) this.byRoute[route] = { reads: 0, bytes: 0 };
      this.byRoute[route].reads += docs;
      this.byRoute[route].bytes += bytes;

      if (
        !this.warnedThreshold &&
        (this.dailyReads >= MAX_SERVER_DAILY_READS * 0.8 || this.dailyBytes >= MAX_SERVER_DAILY_BYTES * 0.8)
      ) {
        this.warnedThreshold = true;
        console.warn(
          `[FIRESTORE GUARD] Warning: reached 80% of daily server traffic budget (${this.dailyReads}/${MAX_SERVER_DAILY_READS} reads, ${(
            this.dailyBytes /
            (1024 * 1024)
          ).toFixed(1)} MB).`
        );
      }
    },
    getStatus() {
      this.resetIfNewDay();
      return {
        dayKey: this.dayKey,
        dailyReads: this.dailyReads,
        maxDailyReads: MAX_SERVER_DAILY_READS,
        dailyEstimatedMB: Number((this.dailyBytes / (1024 * 1024)).toFixed(2)),
        maxDailyMB: Number((MAX_SERVER_DAILY_BYTES / (1024 * 1024)).toFixed(2)),
        blockedReads: this.blockedReads,
        safeModeActive: this.dailyReads >= MAX_SERVER_DAILY_READS || this.dailyBytes >= MAX_SERVER_DAILY_BYTES,
        byRoute: this.byRoute,
      };
    },
  };

  app.get("/api/admin/firestore-guard", (_req, res) => {
    res.json({ success: true, guard: firestoreTrafficGuard.getStatus() });
  });

  // Circuit breaker, 30s cache TTL, bounded reads (limit 150) e deduplicação em memória
  let firestoreQueueBlockedUntil = 0;
  let lastQueueBillingLogAt = 0;
  let cachedFsQueue: any[] | null = null;
  let cachedFsQueueAt = 0;
  let inflightFsQueuePromise: Promise<any[]> | null = null;

  const invalidateQueueReadCache = () => {
    cachedFsQueueAt = 0;
  };

  const isBillingOrQuotaError = (err: any): boolean => {
    const msg = String(err?.message || err || "").toLowerCase();
    return (
      msg.includes("requires billing to be enabled") ||
      msg.includes("billing") ||
      msg.includes("quota exceeded") ||
      msg.includes("resource-exhausted")
    );
  };

  const fetchFirestoreQueueSafely = async (): Promise<any[]> => {
    const now = Date.now();
    if (now < firestoreQueueBlockedUntil) {
      return cachedFsQueue || [];
    }
    if (cachedFsQueue && now - cachedFsQueueAt < 30_000) {
      return cachedFsQueue;
    }
    if (!firestoreTrafficGuard.canRead()) {
      return cachedFsQueue || [];
    }
    if (inflightFsQueuePromise) {
      return inflightFsQueuePromise;
    }
    inflightFsQueuePromise = (async () => {
      const attemptFetch = async () => {
        const snap = await Promise.race([
          getDocs(query(collection(db, "queue"), limit(150))),
          new Promise<any>((_, reject) => setTimeout(() => reject(new Error("Timeout")), 2500))
        ]);
        if (snap && snap.docs) {
          const rows = snap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
          const estBytes = Buffer.byteLength(JSON.stringify(rows), "utf8");
          firestoreTrafficGuard.recordRead("api_queue", rows.length, estBytes);
          cachedFsQueue = rows;
          cachedFsQueueAt = Date.now();
          return rows;
        }
        return cachedFsQueue || [];
      };

      try {
        return await attemptFetch();
      } catch (firstErr: any) {
        if (isBillingOrQuotaError(firstErr)) {
          await new Promise((r) => setTimeout(r, 350));
          try {
            return await attemptFetch();
          } catch (secondErr: any) {
            if (isBillingOrQuotaError(secondErr)) {
              firestoreQueueBlockedUntil = Date.now() + 15_000;
              if (Date.now() - lastQueueBillingLogAt > 60_000) {
                lastQueueBillingLogAt = Date.now();
                console.warn(
                  "[FIRESTORE] Leitura da fila em modo de contingência (propagação/faturamento GCP). Usando cache local do servidor."
                );
              }
            }
          }
        }
        return cachedFsQueue || [];
      } finally {
        inflightFsQueuePromise = null;
      }
    })();
    return inflightFsQueuePromise;
  };

  // ROTA: Buscar fila de pacientes (garante entrega ao médico mesmo com cota do Firestore)
  app.get("/api/queue", async (req, res) => {
    try {
      const serverQueue = loadServerQueue();
      try {
        const fsQueue = await fetchFirestoreQueueSafely();
        const map = new Map<string, any>();
        // Populate from server fallback first
        serverQueue.forEach(item => map.set(item.id, item));
        // Live Firestore status and fields strictly override server cache
        fsQueue.forEach(item => {
          const prev = map.get(item.id) || {};
          map.set(item.id, {
            ...prev,
            ...item,
            answers: { ...(prev.answers || {}), ...(item.answers || {}) },
          });
        });
        const merged = Array.from(map.values());
        return res.json({ success: true, queue: merged, billingRequired: Date.now() < firestoreQueueBlockedUntil });
      } catch (fsErr) {
        return res.json({ success: true, queue: serverQueue, fallback: true });
      }
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // ROTA: Enviar paciente para a fila do médico com persistência garantida
  app.post("/api/queue/force-join", async (req, res) => {
    try {
      const patient = req.body;
      if (!patient || !patient.id) {
        return res.status(400).json({ error: "Missing patient id" });
      }

      let existingUserDocData: any = null;
      try {
        const userSnap = await getDoc(doc(db, "users", patient.id));
        if (userSnap.exists()) {
          existingUserDocData = userSnap.data();
        }
      } catch (err) {
        console.warn("[QUEUE FORCE-JOIN] Erro ao ler usuário:", err);
      }

      const rawCleanPlan = patient.plan || patient.selectedOffer || existingUserDocData?.plan || existingUserDocData?.selectedOffer;
      const finalCleanPlan: 'basic' | 'premium' | 'complete' | 'psychologist' =
        (rawCleanPlan === 'complete' || rawCleanPlan === 'premium' || rawCleanPlan === 'psychologist' || rawCleanPlan === 'basic')
          ? rawCleanPlan
          : (patient.isPremium === true || existingUserDocData?.isPremium === true ? 'premium' : 'basic');
      const finalIsPrem = finalCleanPlan === 'premium' || finalCleanPlan === 'complete';
      const finalQueueType = patient.queueType || existingUserDocData?.queueType || (finalCleanPlan === 'psychologist' ? 'psychologist' : 'doctor');

      const resolvedNameFromPayload = (patient.patientName || patient.name || '').trim();
      const resolvedNameFromDoc = (existingUserDocData?.name || existingUserDocData?.patientName || '').trim();
      const finalPatientName =
        (resolvedNameFromPayload && resolvedNameFromPayload.toLowerCase() !== 'paciente')
          ? resolvedNameFromPayload
          : (resolvedNameFromDoc && resolvedNameFromDoc.toLowerCase() !== 'paciente')
            ? resolvedNameFromDoc
            : (resolvedNameFromPayload || resolvedNameFromDoc || 'Paciente');

      const mergedAnswers = {
        ...(existingUserDocData?.answers || {}),
        ...(patient.answers || {})
      };

      const resolvedServiceIds = Array.isArray(patient.selectedServiceIds) && patient.selectedServiceIds.length > 0
        ? patient.selectedServiceIds
        : (Array.isArray(existingUserDocData?.selectedServiceIds) && existingUserDocData.selectedServiceIds.length > 0
            ? existingUserDocData.selectedServiceIds
            : undefined);
      const resolvedServicesSummary =
        patient.servicesSummary || existingUserDocData?.servicesSummary || mergedAnswers?.servicesSummary || undefined;
      const resolvedPaidAmount =
        Number(patient.paidAmount || patient.lastPaymentAmount || existingUserDocData?.paidAmount || existingUserDocData?.lastPaymentAmount || 0) || undefined;

      const cleanPatient = {
        id: patient.id,
        patientName: finalPatientName,
        name: finalPatientName,
        email: patient.email || existingUserDocData?.email || '',
        phone: patient.phone || existingUserDocData?.phone || mergedAnswers?.phone || '',
        cpf: patient.cpf || existingUserDocData?.cpf || mergedAnswers?.cpf || '',
        birthDate: patient.birthDate || existingUserDocData?.birthDate || mergedAnswers?.birthDate || '',
        tier: finalIsPrem ? 'Premium' : 'basic',
        isPremium: finalIsPrem,
        plan: finalCleanPlan,
        queueType: finalQueueType,
        selectedOffer: finalCleanPlan,
        ...(resolvedServiceIds ? { selectedServiceIds: resolvedServiceIds } : {}),
        ...(Array.isArray(patient.selectedServices) ? { selectedServices: patient.selectedServices } : {}),
        ...(resolvedServicesSummary ? { servicesSummary: resolvedServicesSummary } : {}),
        ...(resolvedPaidAmount ? { paidAmount: resolvedPaidAmount, lastPaymentAmount: resolvedPaidAmount } : {}),
        status: (patient.status === 'in-consultation' ? 'in-consultation' : 'waiting'),
        joinedAt: patient.joinedAt || new Date().toISOString(),
        hasUnread: patient.hasUnread !== undefined ? patient.hasUnread : true,
        lastMessageAt: new Date().toISOString(),
        lastMessageText: patient.lastMessageText || (finalQueueType === 'psychologist' ? 'Aguardando atendimento psicológico' : 'Aguardando atendimento médico'),
        answers: mergedAnswers,
        pagamento_consulta: true,
        hasPaid: true,
        isPaid: true,
        pagamento_premium: finalIsPrem
      };

      let currentQueue = loadServerQueue();
      const rawForceEmail = (cleanPatient.email || '').trim().toLowerCase();
      const cleanEmail = (rawForceEmail && !rawForceEmail.includes('sem-email') && rawForceEmail !== 'paciente@mecura.com' && rawForceEmail !== 'paciente@mercura.com' && rawForceEmail !== 'paciente.consulta@mecura.com') ? rawForceEmail : '';
      const existingIdx = currentQueue.findIndex(p => 
        p.id === cleanPatient.id || 
        (cleanEmail && p.email && p.email.trim().toLowerCase() === cleanEmail)
      );
      if (existingIdx >= 0) {
        const existing = currentQueue[existingIdx];
        const mergedName = (cleanPatient.patientName && cleanPatient.patientName !== 'Paciente')
          ? cleanPatient.patientName
          : (existing.patientName && existing.patientName !== 'Paciente')
            ? existing.patientName
            : (cleanPatient.patientName || existing.patientName || 'Paciente');

        currentQueue[existingIdx] = { 
          ...existing, 
          ...cleanPatient,
          id: cleanPatient.id,
          status: existing.status === 'in-consultation' ? 'in-consultation' : 'waiting',
          patientName: mergedName,
          name: mergedName,
          cpf: cleanPatient.cpf || existing.cpf || '',
          phone: cleanPatient.phone || existing.phone || '',
          birthDate: cleanPatient.birthDate || existing.birthDate || '',
          email: cleanPatient.email || existing.email || '',
          answers: { ...(existing.answers || {}), ...(cleanPatient.answers || {}) },
          pagamento_consulta: true,
          hasPaid: true,
          isPaid: true
        };
      } else {
        currentQueue.unshift(cleanPatient);
      }
      saveServerQueue(currentQueue);
      invalidateQueueReadCache();
      res.json({ success: true, patient: cleanPatient });

      // Non-blocking background Firestore sync with timeout
      Promise.race([
        setDoc(doc(db, "queue", cleanPatient.id), cleanPatient, { merge: true }),
        new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 2500))
      ]).catch((fsErr) => console.warn("[QUEUE FORCE-JOIN] Firestore queue warning:", fsErr));

      const userSyncPayload: Record<string, any> = {
        inQueue: true,
        isConsultationFinished: false,
        consultationActive: false,
        consultationStatus: 'waiting',
        pagamento_consulta: true,
        hasPaid: true,
        isPaid: true,
        pagamento_premium: cleanPatient.isPremium,
        isPremium: cleanPatient.isPremium,
        plan: cleanPatient.plan,
        tier: cleanPatient.tier,
        queueType: cleanPatient.queueType,
        selectedOffer: cleanPatient.selectedOffer,
        hasCompletedOnboarding: true,
        lastUpdated: new Date().toISOString()
      };
      if (cleanPatient.patientName && cleanPatient.patientName !== 'Paciente') {
        userSyncPayload.name = cleanPatient.patientName;
      }
      if (cleanPatient.email && !cleanPatient.email.includes('sem-email')) {
        userSyncPayload.email = cleanPatient.email;
      }
      if (cleanPatient.phone) userSyncPayload.phone = cleanPatient.phone;
      if (cleanPatient.cpf) userSyncPayload.cpf = cleanPatient.cpf;
      if (cleanPatient.birthDate) userSyncPayload.birthDate = cleanPatient.birthDate;
      if (cleanPatient.answers && Object.keys(cleanPatient.answers).length > 0) {
        userSyncPayload.answers = cleanPatient.answers;
      }

      Promise.race([
        setDoc(doc(db, "users", cleanPatient.id), userSyncPayload, { merge: true }),
        new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 2500))
      ]).catch(() => {});
    } catch (e: any) {
      console.error("[QUEUE FORCE-JOIN] Error:", e);
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // ROTA: Atualizar status do paciente na fila
  app.post("/api/queue/update-status", async (req, res) => {
    try {
      const {
        patientId: rawPatientId,
        id: altId,
        status,
        hasUnread,
        queueType,
        allowDualChat,
        plan,
        selectedOffer,
        isPremium,
        pagamento_premium,
        tier,
        selectedServiceIds,
        selectedServices,
        servicesSummary,
        paidAmount,
        lastPaymentAmount,
        answers
      } = req.body;
      const patientId = rawPatientId || altId;
      if (!patientId) return res.status(400).json({ error: "Missing patientId" });

      const nowIso = new Date().toISOString();
      const currentQueue = loadServerQueue();
      const idx = currentQueue.findIndex(p => p.id === patientId);
      if (idx >= 0) {
        if (status) currentQueue[idx].status = status;
        if (status === 'finished') {
          currentQueue[idx].pagamento_consulta = false;
          currentQueue[idx].finishedAt = nowIso;
        }
        if (hasUnread !== undefined) currentQueue[idx].hasUnread = hasUnread;
        if (queueType) currentQueue[idx].queueType = queueType;
        if (allowDualChat !== undefined) currentQueue[idx].allowDualChat = allowDualChat;
        if (plan) currentQueue[idx].plan = plan;
        if (selectedOffer) currentQueue[idx].selectedOffer = selectedOffer;
        if (isPremium !== undefined) currentQueue[idx].isPremium = isPremium;
        if (pagamento_premium !== undefined) currentQueue[idx].pagamento_premium = pagamento_premium;
        if (tier) currentQueue[idx].tier = tier;
        if (Array.isArray(selectedServiceIds)) currentQueue[idx].selectedServiceIds = selectedServiceIds;
        if (Array.isArray(selectedServices)) currentQueue[idx].selectedServices = selectedServices;
        if (servicesSummary !== undefined) currentQueue[idx].servicesSummary = servicesSummary;
        if (paidAmount !== undefined) currentQueue[idx].paidAmount = Number(paidAmount);
        if (lastPaymentAmount !== undefined) currentQueue[idx].lastPaymentAmount = Number(lastPaymentAmount);
        if (answers && typeof answers === 'object') {
          currentQueue[idx].answers = {
            ...(currentQueue[idx].answers || {}),
            ...answers,
          };
        }
        saveServerQueue(currentQueue);
      }
      invalidateQueueReadCache();

      res.json({ success: true, patientId, status });

      const updateData: any = {};
      if (status) updateData.status = status;
      if (status === 'finished') {
        updateData.pagamento_consulta = false;
        updateData.finishedAt = nowIso;
      }
      if (hasUnread !== undefined) updateData.hasUnread = hasUnread;
      if (queueType) updateData.queueType = queueType;
      if (allowDualChat !== undefined) updateData.allowDualChat = allowDualChat;
      if (plan) updateData.plan = plan;
      if (selectedOffer) updateData.selectedOffer = selectedOffer;
      if (isPremium !== undefined) updateData.isPremium = isPremium;
      if (pagamento_premium !== undefined) updateData.pagamento_premium = pagamento_premium;
      if (tier) updateData.tier = tier;
      if (Array.isArray(selectedServiceIds)) updateData.selectedServiceIds = selectedServiceIds;
      if (Array.isArray(selectedServices)) updateData.selectedServices = selectedServices;
      if (servicesSummary !== undefined) updateData.servicesSummary = servicesSummary;
      if (paidAmount !== undefined) updateData.paidAmount = Number(paidAmount);
      if (lastPaymentAmount !== undefined) updateData.lastPaymentAmount = Number(lastPaymentAmount);
      if (answers && typeof answers === 'object') updateData.answers = answers;

      Promise.race([
        setDoc(doc(db, "queue", patientId), updateData, { merge: true }),
        new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 2000))
      ]).catch(() => {});

      // Keep users document updated so patient dashboard and queue screen update immediately
      const userUpdateData: any = {
        lastUpdated: nowIso
      };
      if (status) {
        userUpdateData.inQueue = status === 'waiting';
        userUpdateData.consultationStatus = status;
        userUpdateData.consultationActive = status === 'in-consultation';
      }
      if (plan) userUpdateData.plan = plan;
      if (selectedOffer) userUpdateData.selectedOffer = selectedOffer;
      if (isPremium !== undefined) userUpdateData.isPremium = isPremium;
      if (pagamento_premium !== undefined) userUpdateData.pagamento_premium = pagamento_premium;
      if (tier) userUpdateData.tier = tier;
      if (queueType) userUpdateData.queueType = queueType;
      if (allowDualChat !== undefined) userUpdateData.allowDualChat = allowDualChat;
      if (Array.isArray(selectedServiceIds)) userUpdateData.selectedServiceIds = selectedServiceIds;
      if (Array.isArray(selectedServices)) userUpdateData.selectedServices = selectedServices;
      if (servicesSummary !== undefined) userUpdateData.servicesSummary = servicesSummary;
      if (paidAmount !== undefined) userUpdateData.paidAmount = Number(paidAmount);
      if (lastPaymentAmount !== undefined) userUpdateData.lastPaymentAmount = Number(lastPaymentAmount);
      if (answers && typeof answers === 'object') {
        userUpdateData.answers = answers;
      }
      if (status === 'finished') {
        userUpdateData.isConsultationFinished = true;
        userUpdateData.pagamento_consulta = false;
        userUpdateData.hasPaid = false;
        userUpdateData.isPaid = false;
        userUpdateData.bypassedPayment = false;
        userUpdateData.hadPreviousConsultation = true;
        userUpdateData.finishedAt = nowIso;
      }
      Promise.race([
        setDoc(doc(db, "users", patientId), userUpdateData, { merge: true }),
        new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 2000))
      ]).catch(() => {});
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // ROTA: Verificar e restaurar pagamento/fila do paciente (ao pagar, voltar ao app ou relogar)
  app.post("/api/verify-patient-payment", async (req, res) => {
    try {
      const { patientId, email, cpf, name, pendingPaymentId } = req.body || {};
      const rawEmail = (email || '').trim().toLowerCase();
      const isPlaceholderEmail = !rawEmail || rawEmail.includes('sem-email') || rawEmail === 'paciente@mecura.com' || rawEmail === 'paciente@mercura.com' || rawEmail === 'paciente.consulta@mecura.com';
      const cleanEmail = isPlaceholderEmail ? '' : rawEmail;
      const cleanCpf = (cpf || '').replace(/\D/g, '');
      let targetId = patientId || '';
      let userData: any = null;

      if (targetId && targetId !== 'doctor') {
        try {
          const uSnap = await getDoc(doc(db, "users", targetId));
          if (uSnap.exists()) userData = uSnap.data();
        } catch {}
      }

      // Só busca dados complementares por e-mail se for um e-mail real do paciente
      if ((!userData || !userData.answers || Object.keys(userData.answers || {}).length === 0) && cleanEmail) {
        try {
          const uQuery = await getDocs(query(collection(db, "users"), where("email", "==", cleanEmail)));
          if (!uQuery.empty) {
            const matchedDoc = uQuery.docs.find(d => d.data()?.answers && Object.keys(d.data().answers).length > 0) || uQuery.docs[0];
            if (!targetId) targetId = matchedDoc.id;
            userData = { ...(matchedDoc.data() || {}), ...(userData || {}), answers: { ...(matchedDoc.data()?.answers || {}), ...(userData?.answers || {}) } };
          }
        } catch {}
      }

      // 1. Se houver um pendingPaymentId, verificar direto no Mercado Pago se já foi aprovado
      if (pendingPaymentId) {
        try {
          const mpInfo = await getMpClient();
          if (mpInfo) {
            const paymentClient = new Payment(mpInfo.client);
            const mpPay = await paymentClient.get({ id: String(pendingPaymentId) });
            if (mpPay && mpPay.status === 'approved') {
              await processApprovedPayment(mpPay);
            }
          }
        } catch {}
      }

      // 2. Verificar se o paciente já está na fila ativa (serverQueue ou Firestore queue)
      const serverQueue = loadServerQueue();
      let activeQueueEntry = serverQueue.find(p => {
        if (p.status !== 'waiting' && p.status !== 'in-consultation') return false;
        if (targetId && p.id === targetId) return true;
        // Se targetId foi informado e o item da fila pertence explicitamente a outro ID com outro email, não cruzar pacientes
        const pEmail = (p.email || '').trim().toLowerCase();
        const isEmailMatch = !!(cleanEmail && pEmail && pEmail === cleanEmail);
        if (isEmailMatch) return true;
        if (!targetId && cleanCpf.length === 11 && (p.cpf || p.answers?.cpf || '').replace(/\D/g, '') === cleanCpf) {
          return true;
        }
        return false;
      });

      if (!activeQueueEntry && targetId) {
        try {
          const qSnap = await getDoc(doc(db, "queue", targetId));
          if (qSnap.exists()) {
            const qData = qSnap.data();
            if (qData.status === 'waiting' || qData.status === 'in-consultation') {
              activeQueueEntry = { id: targetId, ...qData };
            }
          }
        } catch {}
      }

      // 3. Se não está na fila ativa, verificar se possui pagamento aprovado recente não consumido
      if (!activeQueueEntry) {
        const finishedAtMs = userData?.finishedAt ? new Date(userData.finishedAt).getTime() : 0;
        const lastConsumedId = userData?.lastConsumedPaymentId ? String(userData.lastConsumedPaymentId) : '';

        // 3a. Checar se userData indica pagamento ativo não finalizado
        const userHasActivePaidFlag = !!(
          userData &&
          userData.isConsultationFinished !== true &&
          userData.consultationStatus !== 'finished' &&
          userData.consultationStatus !== 'awaiting_payment' &&
          userData.consultationStatus !== 'not_started' &&
          (userData.pagamento_consulta === true || userData.hasPaid === true || userData.isPaid === true || userData.inQueue === true || userData.consultationStatus === 'waiting' || userData.consultationStatus === 'in-consultation')
        );

        // 3b. Checar coleção payments por patientId (targeted query, never full collection scan!)
        let recentUnconsumedPayment: any = null;
        try {
          const paymentsQuery = targetId
            ? query(collection(db, "payments"), where("patientId", "==", targetId), limit(25))
            : cleanEmail
              ? query(collection(db, "payments"), where("payerEmail", "==", cleanEmail), limit(25))
              : query(collection(db, "payments"), limit(50));
          const paymentsSnap = await getDocs(paymentsQuery);
          firestoreTrafficGuard.recordRead("verify_payment_lookup", paymentsSnap.size, paymentsSnap.size * 1024);
          for (const pDoc of paymentsSnap.docs) {
            const p = pDoc.data();
            const pIdMatch = !!(targetId && p.patientId && p.patientId === targetId);
            const pPayEmail = (p.payerEmail || p.patientEmail || '').trim().toLowerCase();
            const pEmailMatch = !!(cleanEmail && pPayEmail === cleanEmail && (!targetId || !p.patientId || p.patientId === targetId));
            if (pIdMatch || pEmailMatch) {
              const pDateMs = new Date(p.date || p.createdAt || 0).getTime();
              const isRecent = !isNaN(pDateMs) && (Date.now() - pDateMs < 48 * 3600 * 1000);
              const isNotConsumed = (!lastConsumedId || String(p.mpId || pDoc.id) !== lastConsumedId) && (!finishedAtMs || pDateMs > finishedAtMs + 5000);
              if (isRecent && isNotConsumed) {
                if (!recentUnconsumedPayment || pDateMs > new Date(recentUnconsumedPayment.date || 0).getTime()) {
                  recentUnconsumedPayment = { ...p, mpId: p.mpId || pDoc.id };
                }
              }
            }
          }
        } catch {}

        if (userHasActivePaidFlag || recentUnconsumedPayment) {
          const resolvedId = targetId || recentUnconsumedPayment?.patientId || (cleanEmail ? `user_${cleanEmail.replace(/[^a-zA-Z0-9]/g, '_')}` : `paciente_${Date.now()}`);
          const resolvedPlan = recentUnconsumedPayment?.plan || userData?.plan || userData?.selectedOffer || 'basic';
          const isPrem = resolvedPlan === 'premium' || resolvedPlan === 'complete' || !!recentUnconsumedPayment?.isPremium || !!userData?.isPremium;
          const resolvedQueueType = recentUnconsumedPayment?.queueType || userData?.queueType || (resolvedPlan === 'psychologist' ? 'psychologist' : 'doctor');
          const resolvedName = userData?.name || name || recentUnconsumedPayment?.patientName || recentUnconsumedPayment?.payerName || 'Paciente';

          const restoredEntry = {
            id: resolvedId,
            patientName: resolvedName,
            name: resolvedName,
            email: cleanEmail || userData?.email || recentUnconsumedPayment?.payerEmail || '',
            phone: userData?.phone || '',
            cpf: cleanCpf || userData?.cpf || '',
            birthDate: userData?.birthDate || '',
            answers: userData?.answers || {},
            tier: isPrem ? 'Premium' : 'basic',
            isPremium: isPrem,
            plan: resolvedPlan,
            selectedOffer: resolvedPlan,
            queueType: resolvedQueueType,
            status: (userData?.consultationStatus === 'in-consultation' ? 'in-consultation' : 'waiting'),
            joinedAt: recentUnconsumedPayment?.date || userData?.lastPaymentDate || new Date().toISOString(),
            pagamento_consulta: true,
            hasPaid: true,
            isPaid: true,
            pagamento_premium: isPrem,
            hasUnread: true,
            lastMessageAt: new Date().toISOString(),
            lastMessageText: resolvedQueueType === 'psychologist' ? 'Aguardando atendimento psicológico' : 'Aguardando atendimento médico'
          };

          activeQueueEntry = restoredEntry;

          // Garantir na fila local do servidor e no Firestore
          const idx = serverQueue.findIndex(p => p.id === resolvedId);
          if (idx >= 0) {
            serverQueue[idx] = { ...serverQueue[idx], ...restoredEntry };
          } else {
            serverQueue.unshift(restoredEntry);
          }
          saveServerQueue(serverQueue);

          await setDoc(doc(db, "queue", resolvedId), restoredEntry, { merge: true }).catch(() => {});
          await setDoc(doc(db, "users", resolvedId), {
            pagamento_consulta: true,
            pagamento_premium: isPrem,
            hasPaid: true,
            isPaid: true,
            isPremium: isPrem,
            plan: resolvedPlan,
            selectedOffer: resolvedPlan,
            queueType: resolvedQueueType,
            inQueue: restoredEntry.status === 'waiting',
            consultationActive: restoredEntry.status === 'in-consultation',
            isConsultationFinished: false,
            consultationStatus: restoredEntry.status
          }, { merge: true }).catch(() => {});
        }
      } else if (activeQueueEntry && targetId) {
        // Garantir sincronização entre serverQueue, Firestore queue e users
        const idx = serverQueue.findIndex(p => p.id === activeQueueEntry.id);
        if (idx < 0) {
          serverQueue.unshift(activeQueueEntry);
          saveServerQueue(serverQueue);
        }
        setDoc(doc(db, "queue", activeQueueEntry.id), activeQueueEntry, { merge: true }).catch(() => {});
        setDoc(doc(db, "users", activeQueueEntry.id), {
          pagamento_consulta: true,
          hasPaid: true,
          isPaid: true,
          inQueue: activeQueueEntry.status === 'waiting',
          consultationActive: activeQueueEntry.status === 'in-consultation',
          isConsultationFinished: false,
          consultationStatus: activeQueueEntry.status
        }, { merge: true }).catch(() => {});
      }

      if (activeQueueEntry) {
        return res.json({
          success: true,
          paid: true,
          hasActivePaidConsultation: true,
          status: activeQueueEntry.status || 'waiting',
          patientId: activeQueueEntry.id,
          queueEntry: activeQueueEntry,
          userData: userData || null
        });
      }

      return res.json({
        success: true,
        paid: false,
        hasActivePaidConsultation: false,
        status: (userData?.isConsultationFinished || userData?.consultationStatus === 'finished') ? 'finished' : (userData?.consultationStatus || 'none'),
        patientId: targetId || null,
        userData: userData || null
      });
    } catch (e: any) {
      console.error("[VERIFY PAYMENT] Error:", e);
      res.status(500).json({ success: false, error: e.message });
    }
  });

  app.get("/api/mercadopago-status", async (req, res) => {
    try {
      const mpInfo = await getMpClient();
      res.json({
        configured: !!mpInfo,
        source: mpInfo?.source || null,
        collectorId: mpInfo?.collectorId || null
      });
    } catch (e: any) {
      res.status(500).json({ configured: false, error: e.message });
    }
  });

  // ROTA: Sincronização em tempo real de pagamentos direto da conta do Mercado Pago
  app.get("/api/mercadopago-payments", async (req, res) => {
    try {
      const mpInfo = await getMpClient();
      if (!mpInfo) {
        return res.json({ configured: false, count: 0, payments: [] });
      }

      const response = await fetch("https://api.mercadopago.com/v1/payments/search?status=approved&sort=date_created&criteria=desc&limit=100", {
        headers: {
          "Authorization": `Bearer ${mpInfo.token}`
        }
      });

      if (!response.ok) {
        const errText = await response.text();
        console.warn("[MP SYNC] Erro na API do Mercado Pago:", errText);
        return res.json({ configured: true, count: 0, payments: [] });
      }

      const data = await response.json();
      const rawResults = (data.results || []).filter((p: any) => isMecuraPayment(p));

      // Carrega pagamentos recentes do Firestore (limitado para evitar egress irrestrito)
      const existingSnap = await getDocs(query(collection(db, "payments"), limit(200)));
      firestoreTrafficGuard.recordRead("mp_payments_sync", existingSnap.size, existingSnap.size * 1024);
      const existingByMpId = new Map<string, any[]>();
      existingSnap.docs.forEach((d) => {
        const pd = d.data();
        const mid = String(pd.mpId || d.id);
        if (!existingByMpId.has(mid)) existingByMpId.set(mid, []);
        existingByMpId.get(mid)!.push({ docId: d.id, ...pd });
      });

      const validMpIds = new Set<string>();

      const results = rawResults.map((p: any) => {
        const mpId = String(p.id);
        validMpIds.add(mpId);
        const { plan: resolvedPlan, isPrem, queueType: resolvedQueueType, allowDualChat, typeLabel, netReceivedAmount, grossValue, feeAmount } = resolvePaymentPlan(p);
        const matches = existingByMpId.get(mpId) || [];

        const rawFirst = p.payer?.first_name && !String(p.payer.first_name).toLowerCase().includes('xxx') ? p.payer.first_name : '';
        const rawLast = p.payer?.last_name && !String(p.payer.last_name).toLowerCase().includes('xxx') ? p.payer.last_name : '';
        const mpPayerName = p.metadata?.patient_name || (rawFirst ? `${rawFirst} ${rawLast}`.trim() : '');
        const bestName =
          matches.map(m => m.patientName || m.payerName).find(n => n && n !== 'Paciente' && n !== 'Paciente VIP' && !String(n).toLowerCase().includes('xxx')) ||
          mpPayerName ||
          'Paciente';

        const rawMail = p.metadata?.patient_email || p.payer?.email || '';
        const mpEmail = rawMail && String(rawMail).includes('@') && !String(rawMail).toLowerCase().includes('xxx') ? rawMail : '';
        const bestEmail =
          matches.map(m => m.patientEmail || m.payerEmail).find(em => em && String(em).includes('@') && !String(em).toLowerCase().includes('xxx')) ||
          mpEmail ||
          '';

        const bestPatientId =
          p.external_reference ||
          p.metadata?.patient_id ||
          matches.map(m => m.patientId).find(id => id && !String(id).startsWith('mp_')) ||
          '';

        const bestPhone = matches.map(m => m.patientPhone).find(Boolean) || '';
        const bestCpf = matches.map(m => m.patientCpf).find(Boolean) || '';
        const bestCouponCode = p.metadata?.coupon_code || matches.map(m => m.couponCode).find(Boolean) || '';
        const bestCouponId = p.metadata?.coupon_id || matches.map(m => m.couponId).find(Boolean) || '';
        const bestAffiliateName = p.metadata?.affiliate_name || matches.map(m => m.affiliateName).find(Boolean) || '';

        return {
          mpId,
          type: typeLabel,
          value: netReceivedAmount,
          netReceivedAmount,
          grossValue,
          feeAmount,
          plan: resolvedPlan,
          selectedOffer: resolvedPlan,
          queueType: resolvedQueueType,
          allowDualChat,
          isPremium: isPrem,
          isRealMpPayment: true,
          status: p.status || 'approved',
          date: p.date_approved || p.date_created || new Date().toISOString(),
          payerEmail: bestEmail,
          patientEmail: bestEmail,
          payerName: bestName,
          patientName: bestName,
          patientPhone: bestPhone,
          patientCpf: bestCpf,
          patientId: bestPatientId,
          paymentMethod: p.payment_method_id || 'pix',
          ...(bestCouponCode ? {
            couponCode: bestCouponCode,
            couponId: bestCouponId || bestCouponCode,
            affiliateName: bestAffiliateName
          } : {})
        };
      });

      // Remover documentos duplicados (IDs aleatórios) ou transações que não são compras da Mecura
      const docsToDelete = existingSnap.docs.filter(d => !validMpIds.has(d.id));
      if (docsToDelete.length > 0) {
        await Promise.all(
          docsToDelete.map(d => deleteDoc(doc(db, "payments", d.id)).catch(() => {}))
        );
      }

      // Salvar todos os pagamentos reais da Mecura em paralelo
      await Promise.all(
        results.map(p => setDoc(doc(db, "payments", p.mpId), p, { merge: true }).catch(() => {}))
      );

      // Apenas para pagamentos recentes (últimas 48h), garantir sincronização na fila
      for (const p of results) {
        try {
          const paymentDate = new Date(p.date);
          const isRecent = !isNaN(paymentDate.getTime()) && (Date.now() - paymentDate.getTime() < 48 * 3600 * 1000);
          
          if (isRecent) {
            let targetId = p.patientId;
            let existingUserData: any = null;

            const rawSyncMail = (p.payerEmail || '').toLowerCase().trim();
            const isRealSyncMail = !!(
              rawSyncMail &&
              rawSyncMail.includes('@') &&
              !rawSyncMail.includes('xxx') &&
              !rawSyncMail.includes('sem-email') &&
              rawSyncMail !== 'paciente@mecura.com' &&
              rawSyncMail !== 'paciente@mercura.com' &&
              rawSyncMail !== 'paciente.consulta@mecura.com'
            );

            if (!targetId && isRealSyncMail) {
              try {
                const uSnap = await getDocs(query(collection(db, "users"), where("email", "==", rawSyncMail)));
                if (!uSnap.empty) {
                  targetId = uSnap.docs[0].id;
                  existingUserData = uSnap.docs[0].data();
                }
              } catch (qErr) {}
            }

            if (!targetId) {
              targetId = isRealSyncMail ? `user_${rawSyncMail.replace(/[^a-zA-Z0-9]/g, '_')}` : `mp_${p.mpId}`;
            }

            if (!existingUserData && targetId) {
              try {
                const uSnapById = await getDoc(doc(db, "users", targetId));
                if (uSnapById.exists()) existingUserData = uSnapById.data();
              } catch (_) {}
            }

            const queueDoc = await getDoc(doc(db, "queue", targetId));
            const queueData = queueDoc.exists() ? queueDoc.data() : null;
            const queueStatus = queueData?.status || null;
            const finishedAtIso = queueData?.finishedAt || existingUserData?.finishedAt || null;
            const finishedAtMs = finishedAtIso ? new Date(finishedAtIso).getTime() : 0;

            const isPaymentAlreadyConsumed = !!(
              (queueStatus === 'finished' || existingUserData?.isConsultationFinished === true || existingUserData?.consultationStatus === 'finished') &&
              (
                (finishedAtMs > 0 && finishedAtMs > paymentDate.getTime() + 5000) ||
                (!finishedAtMs && existingUserData?.lastPaymentId === String(p.mpId))
              )
            );

            if (!isPaymentAlreadyConsumed && queueStatus !== 'in-consultation') {
              const patientName = existingUserData?.name || p.payerName || 'Paciente';
              const queuePayload = {
                id: targetId,
                patientName: patientName,
                name: patientName,
                email: p.payerEmail || existingUserData?.email || '',
                phone: existingUserData?.phone || '',
                cpf: existingUserData?.cpf || '',
                birthDate: existingUserData?.birthDate || '',
                answers: existingUserData?.answers || {},
                tier: p.isPremium ? 'Premium' : 'basic',
                isPremium: p.isPremium,
                plan: p.plan,
                selectedOffer: p.plan,
                queueType: p.queueType,
                joinedAt: p.date || new Date().toISOString(),
                status: 'waiting',
                pagamento_consulta: true,
                pagamento_premium: p.isPremium
              };

              await setDoc(doc(db, "users", targetId), {
                pagamento_consulta: true,
                pagamento_premium: p.isPremium,
                hasPaid: true,
                isPaid: true,
                plan: p.plan,
                selectedOffer: p.plan,
                queueType: p.queueType,
                isPremium: p.isPremium,
                inQueue: true,
                isConsultationFinished: false,
                consultationActive: false,
                consultationStatus: 'waiting',
                lastPaymentId: String(p.mpId),
                lastPaymentDate: p.date || new Date().toISOString()
              }, { merge: true }).catch(() => {});

              await setDoc(doc(db, "queue", targetId), queuePayload, { merge: true }).catch(() => {});

              try {
                const srvQ = loadServerQueue();
                const qIdx = srvQ.findIndex(item => item.id === targetId);
                if (qIdx >= 0) {
                  if (srvQ[qIdx].status !== 'in-consultation') {
                    srvQ[qIdx] = { ...srvQ[qIdx], ...queuePayload };
                  }
                } else {
                  srvQ.unshift(queuePayload);
                }
                saveServerQueue(srvQ);
              } catch {}
            }
          }
        } catch (fsErr) {
          // ignore individual sync errors
        }
      }

      console.log(`[MP SYNC] ${results.length} compras reais da Mecura sincronizadas do Mercado Pago.`);
      res.json({
        configured: true,
        count: results.length,
        payments: results
      });
    } catch (e: any) {
      console.error("[MP SYNC] Erro ao sincronizar:", e);
      res.status(500).json({ configured: false, error: e.message });
    }
  });

  // Credenciais do Mercado Pago são gerenciadas exclusivamente via Secrets do servidor (MERCADO_PAGO_ACCESS_TOKEN)

  app.post("/api/create-preference", async (req, res) => {
    const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const origin = req.headers.origin || (host ? `${proto}://${host}` : '') || process.env.APP_URL || 'http://localhost:3000';

    try {
      const { title, price, quantity = 1, payerEmail, payerName, patientId, isPremium, plan } = req.body;
      const resolvedPlan = (plan === 'complete' || plan === 'premium' || plan === 'psychologist' || plan === 'basic')
        ? plan
        : (isPremium ? 'premium' : 'basic');
      const resolvedIsPrem = isPremium || resolvedPlan === 'premium' || resolvedPlan === 'complete';
      const mpInfo = await getMpClient();

      if (!mpInfo) {
        console.warn("⚠️ Token do Mercado Pago não configurado. Fornecendo fallback de teste.");
        return res.json({
          id: 'test-pref-' + Date.now(),
          init_point: `${origin}/dashboard?payment=success&plan=${encodeURIComponent(resolvedPlan)}`,
          sandbox_init_point: `${origin}/dashboard?payment=success&plan=${encodeURIComponent(resolvedPlan)}`,
          isTestMode: true
        });
      }

      const numPrice = Math.round(Number(price) * 100) / 100;
      const maxInstallments = req.body.installments ? Number(req.body.installments) : (numPrice > 100 ? 5 : 3);

      const preference = new Preference(mpInfo.client);

      // Proteção contra bloqueio anti-fraude 'Autofinanciamento' e validação de formato de e-mail:
      const rawPrefEmail = typeof payerEmail === 'string' ? payerEmail.trim().toLowerCase() : '';
      const isValidPrefEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawPrefEmail);
      const isSellerEmail = rawPrefEmail.includes('lucasdanieltrader') || rawPrefEmail.includes('lucasneres');
      const safePayerEmail = (!isValidPrefEmail || isSellerEmail) ? 'paciente.consulta@mecura.com' : rawPrefEmail;

      const cleanOrigin = String(origin || '').split(',')[0].trim().replace(/\/+$/, '');
      const isHttps = cleanOrigin.startsWith('https://');
      const candidateWebhookBase = String(process.env.APP_URL || cleanOrigin).split(',')[0].trim().replace(/\/+$/, '');
      const validWebhookUrl = candidateWebhookBase.startsWith('https://') ? `${candidateWebhookBase}/api/webhook` : undefined;

      const prefMetadata = {
        patient_id: patientId || '',
        patient_name: payerName || '',
        patient_email: isValidPrefEmail ? rawPrefEmail : '',
        is_premium: resolvedIsPrem,
        plan: resolvedPlan,
        selected_service_ids: Array.isArray(req.body.selectedServiceIds) ? req.body.selectedServiceIds.join(',') : '',
        coupon_code: req.body.couponCode || '',
        coupon_id: req.body.couponId || '',
        affiliate_name: req.body.affiliateName || '',
        commission_percentage: Number(req.body.commissionPercentage || 0),
        via_link: Boolean(req.body.viaLink),
        original_price: Number(req.body.originalPrice || numPrice)
      };

      const result = await preference.create({
        body: {
          items: [{ 
            id: 'consultation-' + Date.now(), 
            title: title || 'Consulta Mecura', 
            quantity: Number(quantity) || 1, 
            unit_price: numPrice, 
            currency_id: 'BRL' 
          }],
          payer: {
            email: safePayerEmail,
            name: payerName || 'Paciente'
          },
          external_reference: patientId || undefined,
          metadata: prefMetadata,
          ...(isHttps ? {
            back_urls: {
              success: `${cleanOrigin}/dashboard?payment=success&plan=${encodeURIComponent(resolvedPlan)}`,
              failure: `${cleanOrigin}/checkout?payment=failed&plan=${encodeURIComponent(resolvedPlan)}`,
              pending: `${cleanOrigin}/dashboard?payment=pending&plan=${encodeURIComponent(resolvedPlan)}`,
            },
            auto_return: 'approved',
          } : {}),
          notification_url: validWebhookUrl,
          statement_descriptor: "MECURA SAUDE",
        }
      });
      res.json({ id: result.id, init_point: result.init_point, sandbox_init_point: result.sandbox_init_point, plan: resolvedPlan });
    } catch (error: any) {
      console.error("Erro MP Preference:", error?.message || error);
      return res.status(500).json({
        error: "Falha ao criar preferência no Mercado Pago",
        message: error?.message || "Erro desconhecido"
      });
    }
  });

  // NOVA ROTA: Criar Pagamento Pix Transparente
  app.get("/api/check-payment/:id", async (req, res) => {
    try {
      const mpInfo = await getMpClient();
      if (!mpInfo) {
        return res.status(500).json({ error: "Configuração do Mercado Pago ausente." });
      }
      const payment = new Payment(mpInfo.client);
      const result = await payment.get({ id: req.params.id });
      res.json({ status: result.status });
    } catch (error) {
      console.error("Erro ao checar pagamento:", error);
      res.status(500).json({ error: "Failed to check payment" });
    }
  });

  app.post("/api/create-pix-payment", async (req, res) => {
    try {
      const { title, price, email, firstName, lastName, patientId, isPremium, plan } = req.body;
      const resolvedPlan = (plan === 'complete' || plan === 'premium' || plan === 'psychologist' || plan === 'basic')
        ? plan
        : (isPremium ? 'premium' : 'basic');
      const resolvedIsPrem = isPremium || resolvedPlan === 'premium' || resolvedPlan === 'complete';
      const mpInfo = await getMpClient();

      if (!mpInfo) {
        return res.status(500).json({ error: "Configuração do Mercado Pago ausente no servidor." });
      }

      const cleanPrice = Math.round(Number(price) * 100) / 100;
      if (isNaN(cleanPrice) || cleanPrice <= 0) {
        return res.status(400).json({ error: "O valor da transação deve ser maior que R$ 0,00." });
      }

      const rawInputEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawInputEmail);
      const isSellerEmail = rawInputEmail.includes('lucasdanieltrader') || rawInputEmail.includes('lucasneres');
      const safeEmail = (!isValidEmail || isSellerEmail) ? 'paciente.consulta@mecura.com' : rawInputEmail;

      const cleanFirstName = (typeof firstName === 'string' && firstName.trim().length > 0) ? firstName.trim() : 'Paciente';
      const cleanLastName = (typeof lastName === 'string' && lastName.trim().length > 0) ? lastName.trim() : 'Mecura';

      console.log(`Tentando criar pagamento Pix: R$${cleanPrice} para ${safeEmail} (Plano: ${resolvedPlan})`);

      const payment = new Payment(mpInfo.client);
      const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
      const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
      const origin = String(req.headers.origin || (host ? `${proto}://${host}` : '') || process.env.APP_URL || '').split(',')[0].trim().replace(/\/+$/, '');
      const candidateWebhookBase = String(process.env.APP_URL || origin).split(',')[0].trim().replace(/\/+$/, '');
      const validWebhookUrl = candidateWebhookBase.startsWith('https://') ? `${candidateWebhookBase}/api/webhook` : undefined;

      const pixMetadata = {
        patient_id: patientId || '',
        patient_name: cleanFirstName,
        patient_email: isValidEmail ? rawInputEmail : '',
        is_premium: resolvedIsPrem,
        plan: resolvedPlan,
        selected_service_ids: Array.isArray(req.body.selectedServiceIds) ? req.body.selectedServiceIds.join(',') : '',
        coupon_code: req.body.couponCode || '',
        coupon_id: req.body.couponId || '',
        affiliate_name: req.body.affiliateName || '',
        commission_percentage: Number(req.body.commissionPercentage || 0),
        via_link: Boolean(req.body.viaLink),
        original_price: Number(req.body.originalPrice || cleanPrice)
      };

      let result: any;
      try {
        result = await payment.create({
          body: {
            transaction_amount: cleanPrice,
            description: title || 'Consulta Mecura',
            payment_method_id: 'pix',
            payer: {
              email: safeEmail,
              first_name: cleanFirstName,
              last_name: cleanLastName,
              identification: {
                type: 'CPF',
                number: '00000000000'
              }
            },
            external_reference: patientId || undefined,
            metadata: pixMetadata,
            notification_url: validWebhookUrl,
          }
        });
      } catch (firstErr: any) {
        console.warn("[MP PIX] Primeira tentativa falhou, tentando com dados de pagador padronizados:", firstErr?.message || firstErr);
        result = await payment.create({
          body: {
            transaction_amount: cleanPrice,
            description: title || 'Consulta Mecura',
            payment_method_id: 'pix',
            payer: {
              email: 'paciente.consulta@mecura.com',
              first_name: 'Paciente',
              last_name: 'Mecura',
              identification: {
                type: 'CPF',
                number: '00000000000'
              }
            },
            external_reference: patientId || undefined,
            metadata: pixMetadata,
          }
        });
      }

      console.log("Pagamento Pix criado com sucesso!", result.id);

      res.json({
        id: result.id,
        status: result.status,
        plan: resolvedPlan,
        isPremium: resolvedIsPrem,
        qr_code: result.point_of_interaction?.transaction_data?.qr_code,
        qr_code_base64: result.point_of_interaction?.transaction_data?.qr_code_base64,
      });
    } catch (error: any) {
      console.error("ERRO DETALHADO MERCADO PAGO:", error);
      const mpError = error.cause?.[0]?.description || error.message;
      res.status(500).json({ 
        error: "Erro ao gerar o Pix via Mercado Pago.", 
        details: mpError 
      });
    }
  });

  // ROTA: Verificar Status do Pagamento
  app.get("/api/payment-status/:id", async (req, res) => {
    try {
      const paymentId = req.params.id;

      // 1. Verificar primeiro no Firestore se já consta como aprovado
      try {
        const paySnap = await getDoc(doc(db, "payments", String(paymentId)));
        if (paySnap.exists()) {
          const pData = paySnap.data();
          if (pData.status === 'approved' || pData.status === 'completed' || pData.type) {
            return res.json({
              status: 'approved',
              plan: pData.plan || pData.selectedOffer,
              isPremium: pData.isPremium,
              queueType: pData.queueType
            });
          }
        }
      } catch (fErr) {
        console.warn("[PAYMENT STATUS] Erro ao checar Firestore:", fErr);
      }

      const mpInfo = await getMpClient();
      if (!mpInfo) {
        return res.status(500).json({ error: "Mercado Pago não configurado." });
      }
      const payment = new Payment(mpInfo.client);
      const result = await payment.get({ id: paymentId });

      const resolved = result ? resolvePaymentPlan(result) : null;

      if (result && (result.status === 'approved' || result.status === 'completed')) {
        processApprovedPayment(result).catch(e => console.warn("Erro ao processar fila pós verificação de status:", e));
      }

      res.json({
        status: result.status,
        plan: resolved?.plan,
        isPremium: resolved?.isPrem,
        queueType: resolved?.queueType
      });
    } catch (error) {
      res.status(500).json({ error: "Erro ao consultar status." });
    }
  });

  app.get("/api/test-env", (req, res) => {
    const hasMp = MP_ENV_KEYS.some((k) => isValidMpToken(process.env[k]));
    res.json({
      mp: hasMp ? "CONFIGURED" : "MISSING",
      gemini: process.env.GEMINI_API_KEY ? "CONFIGURED" : "MISSING"
    });
  });

  function generateClinicalAnalysisFallback(promptText: string): string {
    const isPain = /dor|inflama|coluna|lombar|muscular|artrite|fibromialgia/i.test(promptText);
    const isInsomnia = /sono|insônia|dormir|acordar/i.test(promptText);
    
    let primaryCondition = "Ansiedade Generalizada, Estresse Crônico e Modulação do Humor";
    let importedProducts = [
      {
        name: "GreenBudz Calm Vibe Oil 6000mg",
        indication: "Ansiedade Generalizada, Estresse e Modulação do Humor",
        usage: "**10 gotas (25mg de CBD)** por via sublingual, de **12 em 12 horas** (pela manhã e ao entardecer)",
        notes: "Reter sob a língua por 60 a 90 segundos antes de engolir para rápida absorção e maior biodisponibilidade."
      },
      {
        name: "Drops By GreenBudz Goma Beethoven THC",
        indication: "Conforto Físico, Alívio da Tensão Emocional e Equilíbrio Sistêmico",
        usage: "Mastigar **01 goma** ao entardecer para transição e relaxamento.",
        notes: "Goma comestível com liberação prolongada de 4 a 6 horas para relaxamento sustentado."
      },
      {
        name: "Flor In Natura Zoap (THCA) 14g",
        indication: "Resgate Inalatório para Descompressão e Equilíbrio Mental Imediato",
        usage: "Vaporizar **0,1g** a 180°C em vaporizador térmico medicinal nos momentos de tensão aguda.",
        notes: "Inflorescência com THCA para ação de alívio rápido em 1 a 3 minutos sem combustão."
      },
      {
        name: "Hemp Oil Syringe Gelato 2ml (71,6% THCA)",
        indication: "Extração Concentrada para Resgate Álgico Agudo e Picos de Estresse Severo",
        usage: "Microdosagem em vaporizador de concentrados (180°C-210°C) em crises severas.",
        notes: "Ultra-concentrado com 71,6% de THCA para quebra imediata de crises agudas."
      }
    ];

    let nationalProducts = [
      {
        name: "ÓLEO INTEGRAL PREDOMINANTE CBD 100mg/ml - Associação Nacional",
        indication: "Controle de Ansiedade, Estresse Crônico e Modulação do Humor",
        usage: "Tomar **05 a 10 gotas** de manhã e **05 gotas** à tarde.",
        notes: "01 Frasco de 30ml - Associação Brasileira. Uso sublingual contínuo com titulação progressiva."
      },
      {
        name: "Pomada Canábica Terapêutica 500mg (50g) - Associação Nacional",
        indication: "Alívio Tópico de Tensões Musculares e Estresse Somatizado",
        usage: "Aplicar na região cervical, ombros ou peito **2 a 3 vezes ao dia**, massageando suavemente.",
        notes: "01 Pote 50g - Associação Brasileira. Ação periférica direta em receptores cutâneos CB2."
      },
      {
        name: "Flor in natura PREDOMINANTE THC (Para Vaporização) 15g - Associação Nacional",
        indication: "Resgate Imediato para Crises de Tensão Aguda e Descompressão Mental",
        usage: "Vaporizar **0,1g a 0,15g** via vaporizador térmico medicinal a 175°C-185°C.",
        notes: "Flores secas padronizadas de Associação Brasileira. Resposta terapêutica inalatória em 1 a 3 minutos sem combustão."
      }
    ];

    if (isPain) {
      primaryCondition = "Dor Crônica, Processos Inflamatórios e Tensão Muscular";
      importedProducts = [
        {
          name: "Flowermed Full Spectrum 1:1 THC + CBD",
          indication: "Analgesia Sistêmica Contínua e Ação Neuropática (Óleo Sublingual)",
          usage: "**05 a 08 gotas** por via sublingual, de **12 em 12 horas**",
          notes: "Proporção balanceada 1:1 com sinergia analgésica para alívio basal da dor crônica."
        },
        {
          name: "Gummies D9 10 mg 30 un",
          indication: "Crises Álgicas Noturnas e Relaxamento Muscular Profundo (Gomas Comestíveis)",
          usage: "Mastigar **1 goma** ao final da tarde ou 1h antes de deitar.",
          notes: "Forma farmacêutica oral prática com liberação prolongada de 4 a 6 horas para controle da dor."
        },
        {
          name: "Flor In Natura Superglue (THCA) 14g",
          indication: "Resgate Inalatório Imediato para Picos de Dor e Espasmos (Flores 14g)",
          usage: "Vaporizar **0,1g a 0,2g** a 185°C no momento da crise de dor.",
          notes: "Inflorescência rica em THCA para ação analgésica imediata em 2 a 5 minutos sem combustão."
        },
        {
          name: "Hemp Oil Syringe Gelato 2ml (71,6% THCA)",
          indication: "Extração Concentrada de Altíssima Potência para Picos Agudos de Dor Refratária (Seringa)",
          usage: "Microdosagem em vaporizador medicinal de concentrados nos momentos de dor severa.",
          notes: "Extração pura com 71,6% de THCA para evitar idas ao pronto-socorro."
        }
      ];

      nationalProducts = [
        {
          name: "ÓLEO INTEGRAL THC/CBD 100mg/ml - Associação Nacional",
          indication: "Analgesia Contínua, Modulação de Dores Neuropáticas e Inflamatórias",
          usage: "Tomar **05 a 08 gotas** de **12 em 12 horas** (sublingual).",
          notes: "01 Frasco de 30ml - Associação Brasileira. Efeito entourage balanceado (1:1) de uso contínuo."
        },
        {
          name: "Pomada Canábica Terapêutica 500mg (50g) - Associação Nacional",
          indication: "Alívio Tópico Localizado para Articulações e Músculos Doloridos",
          usage: "Aplicar fina camada sobre a região afetada **2 a 3 vezes ao dia**, massageando suavemente.",
          notes: "01 Pote 50g - Associação Brasileira. Ação anti-inflamatória tópica localizada sem sedação."
        },
        {
          name: "Flor in natura PREDOMINANTE THC (Para Vaporização) 15g - Associação Nacional",
          indication: "Controle de Crises Agudas e Picos de Dor Intratável (Resgate Inalatório)",
          usage: "Vaporizar **0,1g a 0,2g** via vaporizador térmico medicinal a 180°C nas crises álgicas.",
          notes: "01 Frasco de 15g - Associação Brasileira. Início de ação ultrarrápido (1 a 3 minutos) para resgate agudo."
        }
      ];
    } else if (isInsomnia) {
      primaryCondition = "Distúrbios do Sono, Insônia Crônica e Fragmentação Noturna";
      importedProducts = [
        {
          name: "Flowermed CBN 300 mg + CBD 900 mg",
          indication: "Indução e Manutenção do Sono Reparador (Óleo Sublingual com CBN)",
          usage: "**06 a 08 gotas** por via sublingual, **30 a 45 minutos antes de deitar**",
          notes: "O Canabinol (CBN) é o fitocanabinoide de escolha para arquitetura do sono profundo."
        },
        {
          name: "CBN Sleep Gummies 30 un",
          indication: "Sono Prolongado e Prevenção de Despertares Noturnos (Gomas Mastigáveis)",
          usage: "Mastigar **01 goma** 45 minutos antes do repouso.",
          notes: "Gomas mastigáveis de ação prolongada com fitocanabinoides sinérgicos (CBN/CBD)."
        },
        {
          name: "Flor In Natura Glitter Bomb (THCA) 14g",
          indication: "Resgate Inalatório Noturno para Desligamento Mental e Insônia Refratária",
          usage: "Vaporizar **0,1g** a 180°C imediatamente antes de deitar.",
          notes: "Genética 70% Índica rica em THCA, Mirceno e Linalol para indução imediata do sono profundo."
        },
        {
          name: "Hemp Oil Gold Budder 5g (Versão THCA)",
          indication: "Extração Concentrada para Relaxamento Físico Noturno e Indução do Sono",
          usage: "Microdosagem vaporizada 30 minutos antes do repouso nos dias de insônia persistente.",
          notes: "Extração cremosa concentrada rica em terpenos sedativos e THCA."
        }
      ];

      nationalProducts = [
        {
          name: "ÓLEO INTEGRAL PREDOMINANTE THC 100mg/ml - Associação Nacional",
          indication: "Indução Fisiológica e Estabilização dos Ciclos do Sono",
          usage: "Tomar **04 a 06 gotas** à noite 30 minutos antes de dormir.",
          notes: "01 Frasco de 30ml - Associação Brasileira. Facilita o adormecer e modula o tônus de relaxamento."
        },
        {
          name: "Pomada Canábica Terapêutica 500mg (50g) - Associação Nacional",
          indication: "Alívio Tópico e Relaxamento Muscular Noturno",
          usage: "Aplicar fina camada sobre ombros, nuca e peito antes do repouso.",
          notes: "01 Pote 50g - Associação Brasileira. Modulação periférica CB2 relaxante."
        },
        {
          name: "Flor in natura PREDOMINANTE THC (Para Vaporização) 15g - Associação Nacional",
          indication: "Resgate Inalatório Noturno para Insônia Refratária e Desaceleração Mental",
          usage: "Vaporizar **0,1g** em vaporizador medicinal a 180°C imediatamente antes de deitar.",
          notes: "Flores secas padronizadas de Associação Brasileira. Indução imediata do sono sem combustão."
        }
      ];
    }

    return `# Avaliação do Quadro Clínico
O paciente apresenta manifestação clínica compatível com quadro de **${primaryCondition}**. A avaliação dos dados anamnésicos indica necessidade de regulação homeostática do tônus endocanabinoide, com foco no alívio sintomático, melhora da qualidade de vida e restauração do equilíbrio neurofisiológico.

# Racional Terapêutico (Sistema Endocanabinoide)
O tratamento visa a estimulação e modulação alostérica dos receptores **CB1** e **CB2**, além de agonismo indireto sobre receptores serotoninérgicos **5-HT1A** e canais **TRPV1**. 
- O **Canabidiol (CBD)** atua inibindo a recaptação de anandamida e a enzima FAAH, reduzindo a hiperexcitabilidade neuronal e mediadores pró-inflamatórios (IL-6, TNF-alfa).
- O **Tetrahidrocanabinol (THC)** em dosagens microdosadas e controladas potencializa o tônus analgésico e sinergia de sono.
- O **Efeito Comitiva (Entourage Effect)** obtido por fórmulas Full Spectrum otimiza a biodisponibilidade através de terpenos sinérgicos (Mirceno, Linalol, Beta-cariofileno).

# Sugestões de Fitocanabinoides e Vias de Administração
- **Opção Importada**: Produtos padronizados de alta pureza e formulação farmacêutica do catálogo oficial.
- **Opção Nacional (Associações Brasileiras)**: Formulações manipuladas acessíveis (Óleos integrais concentrados, Pomadas tópicas, Gomas e Flores *in natura* para vaporização).
- **Estratégia de Titulação**: Princípio *"Start Low, Go Slow"* — iniciar com dosagens basais e titular a cada 3 a 5 dias conforme tolerabilidade e desfecho clínico.

# Evidências Científicas e Estudos Base
- **Estudos Clínicos Controlados**: Ensaios clínicos randomizados demonstram que canabinoides orais e inalatórios reduzem significativamente escalas de severidade de sintomas (HAM-A, VAS de dor e PSQI para qualidade do sono).
- **Consenso Internacional de Dosagem Canabinoide (2021)**: Suporta o uso de extratos padronizados e formulações associativas com acompanhamento médico continuado.

# Precauções e Interações Medicamentosas
- **Metabolismo Hepático**: Monitorar possíveis interações via citocromo P450 (**CYP3A4** e **CYP2C19**), especialmente se o paciente fizer uso concomitante de outros fármacos de metabolização hepática.
- **Reavaliação Periódica**: Agendar consulta de retorno em **15 a 30 dias** para ajuste de dosagem e avaliação de resposta terapêutica.

# **RESUMO DE PRESCRIÇÃO SUGERIDA**

### **OPÇÕES IMPORTADAS (CATÁLOGO OFICIAL)**
${importedProducts.map(p => `**Medicamento**: **${p.name}**\n**Indicação/Doença**: **${p.indication}**\n**Modo de Uso**: ${p.usage}\n**Observações**: ${p.notes}`).join('\n\n')}

### **OPÇÕES NACIONAIS (ASSOCIAÇÕES BRASILEIRAS)**
${nationalProducts.map(p => `**Medicamento**: **${p.name}**\n**Indicação/Doença**: **${p.indication}**\n**Modo de Uso**: ${p.usage}\n**Observações**: ${p.notes}`).join('\n\n')}

### **PLANO DE ENTRADA ACESSÍVEL (CUSTO REDUZIDO / ASSOCIAÇÃO INICIAL)**
- **Estratégia de Acessibilidade**: Para pacientes com restrição orçamentária que não tenham condições de adquirir todos os itens no início, adotar o **Protocolo de Entrada Escalonado com Frasco Único de Associação Nacional** (Alto rendimento: 45 a 60 dias por frasco).
- **Fase 1 (Início Acessível / Frasco Essencial)**: Prescrever **${nationalProducts[0]?.name || 'ÓLEO INTEGRAL PREDOMINANTE CBD 100mg/ml'}** (Associação Brasileira).
  - *Posologia Econômica*: Iniciar com **03 gotas pela manhã e 03 gotas à noite**, aumentando 01 gota a cada 05 dias até atingir a dose de manutenção (rendimento prolongado do frasco).
- **Fase 2 (Evolução Conforme Necessidade e Condições Financeiras)**: Reavaliação clínica em 30 a 45 dias. Caso o paciente atinja estabilidade satisfatória, mantém-se a monoterapia econômica. Havendo queixas residuais e viabilidade orçamentária futura, introduzir formulação tópica ou complementar.
`;
  }

  
  
  app.post("/api/admin-agronomic-ai", async (req, res) => {
    const { medicalReportText, prescriptionText, medicalReportFile, prescriptionFile, agronomistName, agronomistCrea, targetPlants } = req.body;
    
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
      return res.status(400).json({ error: "Gemini API key não configurada. A funcionalidade de IA requer a chave no .env." });
    }

    try {
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
      });

      const systemPrompt = `Você é um engenheiro agrônomo perito sênior especializado em elaboração de Pareceres Técnicos Agronômicos para instrução de Habeas Corpus / Salvo-Conduto de autocultivo medicinal de Cannabis sativa L.

REGRA DE UNICIDADE ABSOLUTA (ANTI-CONTEÚDO EM MASSA):
- CADA LAUDO DEVE SER ÚNICO E INDIVIDUALIZADO para este(a) paciente específico(a). NUNCA repita textos genéricos ou idênticos em massa.
- Redija cada seção (Resumo, Dimensionamento, Fitoquímica, Designer de Cultivo, Cultivares e Conclusão) incorporando organicamente o nome, CPF, CIDs, patologias, prescrições médicas reais (óleos, flores vaporizadas, pomadas, extratos), número de receitas/CRM do médico assistente (quando presentes nos anexos) e o perfil de cultivo real do paciente.

REGRAS MATEMÁTICAS AUDITÁVEIS POR JUÍZES (ZERO CONTRADIÇÃO):
1. Extraia a demanda real de canabinoides (mg/dia ou g/ano) de todas as receitas/laudos enviados (e flores para vaporização in natura, se prescritas).
2. Mensal = diário × 30 dias; Anual = diário × 365 dias.
3. Fitoquímica & Eficiência de Extração Caseira:
   - Teor médio nas inflorescências secas = 10% (100 g secas = 10 g de canabinoides na planta).
   - Eficiência de recuperação da extração artesanal residencial = 80%.
   - Logo, a cada 100 g de flores secas obtêm-se efetivamente 8 g de canabinoides no extrato final (rendimento líquido = 8%, fator divisor 0,08).
   - Flor seca base para óleos/extratos (g) = Canabinoides anuais em óleo/extrato (g) ÷ 0,08. (Se houver flor in natura prescrita para vaporização, some a massa seca anual de flores diretamente ao total de flores secas base antes da margem de 30%).
4. Margem de segurança agronômica de 30% contra pragas, fungos e erros de cultivo:
   - Flor seca total anual (g) = Flor seca base (g) × 1,30.
5. RENDIMENTO DINÂMICO POR PLANTA (REGRA CRÍTICA — PISO MÍNIMO DE 35 g/PLANTA):
   - O rendimento padrão doméstico é de 100 g a 150 g de flores secas por planta.
   ${targetPlants ? `- O SOLICITANTE DEFINIU A META DE EXATAMENTE ${targetPlants} PLANTAS ANUAIS.
   - Para atingir ${targetPlants} plantas mantendo a conta 100% fechada perante o juiz, REDUZA dinamicamente o rendimento estimado por planta (de 100–150 g até o LIMITE MÍNIMO DE 35 g secas/planta), de modo que: ceil(Flor_seca_com_margem_g ÷ rendimento_por_planta_g) = EXATAMENTE ${targetPlants} plantas.
   - NUNCA utilize rendimento inferior a 35 g/planta. Caso ${targetPlants} plantas excedam o suportado mesmo a 35 g/planta, fixe o rendimento em 35 g/planta e indique expressamente a reconciliação posológica necessária.` : '- Defina o rendimento realista entre 35 g e 150 g de flores secas/planta conforme experiência do paciente e estrutura residencial.'}
   - SEMPRE que o rendimento adotado for inferior a 100 g/planta (especialmente entre 35 g e 59 g/planta), INCLUA OBRIGATORIAMENTE uma "Nota Técnica Científica" justificando o rendimento conservador em cultivo doméstico de iniciante/baixo custo e citando integralmente:
     (a) VANHOVE, W.; VAN DAMME, P.; MEERT, N. Factors determining yield and quality of illicit indoor cannabis (Cannabis spp.) production. Forensic Science International, v. 212, n. 1-3, p. 158–163, 2011 (média de 22 g/planta Países Baixos; 28,1 g/planta Bélgica).
     (b) VANHOVE, W.; SURMONT, T.; VAN DAMME, P.; DE RUYVER, B. Yield and turnover of illicit indoor cannabis (Cannabis spp.) plantations in Belgium. Forensic Science International, v. 220, n. 1-3, p. 265–270, 2012.
     (c) BACKER, R. et al. Closing the yield gap for cannabis: a meta-analysis of factors determining cannabis yield. Frontiers in Plant Science, v. 10, art. 495, 2019 (limite inferior do IC 95% de 36–48 g/planta mesmo sob 600 W otimizados em 12–16 plantas/m²).
   - NUNCA deixe escrito "100-150g secas/planta" no texto ou nas tabelas se o rendimento adotado foi reduzido! Todos os parágrafos, quadros e equipamentos recomendados devem refletir o mesmo rendimento adotado.
6. Perda hídrica na secagem (70% a 80%, média ~78%, fator × 4,5):
   - Flores molhadas por planta = 4× a 5× o rendimento seco adotado (ex.: se 35 g secas → 140 a 175 g molhadas/planta; se 46 g secas → 184 a 230 g molhadas/planta).
   - Flores molhadas anuais (kg) = Flor seca com margem (kg) × 4,5.
7. Distribuição exata em 3 colheitas anuais (ciclo de 120 dias):
   - A soma dos 3 ciclos DEVE ser EXATAMENTE igual ao total anual de plantas (ex.: 98 → 33, 33 e 32 plantas; 176 → 59, 59 e 58 plantas; 120 → 3 ciclos de 40 plantas). Mostre a checagem aritmética exata!
8. Sementes feminizadas: ceil(Total_de_plantas × 1,30) (+30% de taxa de perda/erro germinativo).

ESTRUTURA HTML LIMPA E PROFISSIONAL (id="agronomic-report-content", max-width: 800px, Arial, texto justificado):
- Cabeçalho formal com: Auto cultivo para finalidade medicinal / Parecer Técnico / Paciente / CPF / Consultor e Eng. Agr: ${agronomistName || 'Wilian Dalenogare Pereira'} (${agronomistCrea || 'CREA-BA Nº 052193520-2'}).
- Seções bem estruturadas e com redação original para este caso: Resumo Regulatório (RDC 335/2020, RDC 570/2021, Nota Técnica 37/2021 e GACP/OMS), Dimensionamento do Cultivo & Prescrições Médicas, Aritmética Fitoquímica Completa + Quadro-Resumo, Nota Técnica Científica (obrigatória se rendimento < 100 g/planta), Designer de Cultivo (3 ciclos exatos + opção plantas-mãe/clones vs. sementes), Cultivares Indicados (alinhados à patologia do paciente), Observação Técnica e bloco de assinaturas (Eng. Agr. ${agronomistName || 'Wilian Dalenogare Pereira'} — ${agronomistCrea || 'CREA-BA Nº 052193520-2'} — Luis Eduardo Magalhães – BA, e Paciente).

GERAÇÃO:
Retorne APENAS o código HTML válido, SEM blocos markdown (\`\`\`html). Verifique cada multiplicação e divisão antes de finalizar para que nenhuma conta divirja.`;
const contents = [systemPrompt];
      if (medicalReportText) contents.push(`LAUDO MÉDICO (Texto):\n${medicalReportText}`);
      if (medicalReportFile) {
          contents.push({
             inlineData: { data: medicalReportFile.data.split(',')[1], mimeType: medicalReportFile.mimeType }
          });
      }
      if (prescriptionText) contents.push(`RECEITA MÉDICA (Texto):\n${prescriptionText}`);
      if (prescriptionFile) {
          contents.push({
             inlineData: { data: prescriptionFile.data.split(',')[1], mimeType: prescriptionFile.mimeType }
          });
      }

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents,
      });

      if (response.text) {
        return res.json({ markdown: response.text });
      }
    } catch (error: any) {
      console.error("Erro na API Gemini Agronômico:", error.message);
      let errMsg = error.message || "Falha desconhecida";
      if (errMsg.includes("leaked")) errMsg = "Sua chave de API do Gemini foi revogada pelo Google (leaked). Por favor, gere uma nova chave no Google AI Studio e atualize nas configurações.";
      else if (errMsg.includes("not found")) errMsg = "O modelo de IA configurado não está disponível. Tente atualizar a página.";
      return res.status(500).json({ error: errMsg });
    }
  });

  app.post("/api/admin-catalog-ai", async (req, res) => {
    const { prompt, currentCatalog, file } = req.body;
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
      return res.status(400).json({ error: "Gemini API key não configurada. A funcionalidade de IA requer a chave no .env." });
    }
    try {
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const systemPrompt = `Você é um assistente de IA gerenciador de catálogo farmacêutico e de medicamentos.
Você vai receber:
1. O Catálogo Atual (lista de categorias e produtos)
2. O Pedido do usuário, que pode incluir um arquivo (PDF, imagem, CSV) contendo os dados.

Seu objetivo é analisar as instruções e retornar estritamente um objeto JSON com as ações que devem ser executadas.
Não retorne Markdown ou texto explicativo, APENAS O JSON VÁLIDO.

O JSON deve ter esta estrutura:
{
  "message": "Uma mensagem curta de resumo para mostrar ao usuário do que você fez.",
  "actions": [
    {
      "type": "add",
      "categoryId": "ID_DA_CATEGORIA_PARA_ADICIONAR",
      "product": { "name": "Nome", "manufacturer": "Fabricante", "priceBRL": 150, "indications": "Ansiedade", "description": "...", "type": "Óleo" }
    },
    {
      "type": "update",
      "categoryId": "ID_DA_CATEGORIA_ATUAL",
      "originalName": "Nome Exato Do Produto Existente",
      "updates": { "priceBRL": 200, "indications": "Nova indicação" }
    },
    {
      "type": "delete",
      "categoryId": "ID_DA_CATEGORIA_ATUAL",
      "originalName": "Nome Exato Do Produto Existente"
    }
  ]
}

Regras:
- Use os IDs das categorias existentes, como '1' (ansiedade), '2' (dor), '3' (epilepsia), etc. Tente encaixar de forma inteligente.
- Para adicionar novos medicamentos, extraia do arquivo ou texto as informações de nome, fabricante, tipo (Óleo, Goma, Flor), descrição, valor em R$ (priceBRL) e patologias (indications).
- Tente inferir a categoria (categoryId) mais apropriada com base nas indicações ou no tipo.`;

      const contents = [];
      
      contents.push(systemPrompt);
      contents.push(`Catálogo Atual:\n${JSON.stringify(currentCatalog, null, 2)}`);
      
      if (prompt) {
          contents.push(`Pedido do Usuário e Texto de Origem:\n${prompt}`);
      }
      
      if (file) {
          contents.push({
              inlineData: {
                  data: file.data.split(',')[1],
                  mimeType: file.mimeType
              }
          });
      }

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents,
        config: {
            responseMimeType: "application/json"
        }
      });

      if (response.text) {
        return res.json(JSON.parse(response.text));
      }
    } catch (error: any) {
      console.error("Erro na API Gemini de Catálogo:", error.message);
      let errMsg = error.message || "Falha desconhecida";
      if (errMsg.includes("leaked")) errMsg = "Sua chave de API do Gemini foi revogada pelo Google (leaked). Por favor, gere uma nova chave no Google AI Studio e atualize nas configurações.";
      return res.status(500).json({ error: errMsg });
    }
  });

  app.post("/api/analyze-clinical", async (req, res) => {
    const { prompt } = req.body;
    const apiKey = process.env.GEMINI_API_KEY;

    if (apiKey && apiKey !== "MY_GEMINI_API_KEY") {
      try {
        // Lazy-load @google/genai so startup stays lightweight and Node-version resilient
        const { GoogleGenAI } = await import("@google/genai");
        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            }
          }
        });
        
        const response = await ai.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: prompt,
        });

        if (response.text) {
          return res.json({ text: response.text });
        }
      } catch (error: any) {
        console.warn("Aviso na chamada da API Gemini, aplicando motor clínico local:", error?.message || error);
        return res.json({ text: null, fallback: true, error: error?.message });
      }
    }
    // If no API key or direct fallback
    return res.json({ text: null, fallback: true });
  });

  app.post('/api/send-admin-push', async (req, res) => {
    const { title, body, url } = req.body;
    try {
      const usersRef = collection(db, 'users');
      const q = query(usersRef, where('role', '==', 'admin'), limit(25));
      const querySnapshot = await getDocs(q);
      firestoreTrafficGuard.recordRead("send_admin_push", querySnapshot.size, querySnapshot.size * 1024);

      const promises: Promise<any>[] = [];
      querySnapshot.forEach((docSnap) => {
        const userData = docSnap.data();
        if (userData.pushSubscription) {
          promises.push(webpush.sendNotification(userData.pushSubscription, JSON.stringify({ title, body, url }), { urgency: 'high', TTL: 86400 }).catch(e => console.error('Admin push error', e)));
        }
      });

      await Promise.all(promises);
      res.json({ success: true, count: promises.length });
    } catch (error) {
      console.error('Error sending admin push:', error);
      res.status(500).json({ error: 'Failed' });
    }
  });

  app.get('/api/debug-users', async (req, res) => {
    try {
      const usersRef = collection(db, 'users');
      const snapshot = await getDocs(query(usersRef, limit(50)));
      firestoreTrafficGuard.recordRead("debug_users", snapshot.size, snapshot.size * 1024);
      const users: any[] = [];
      snapshot.forEach(docSnap => users.push({ id: docSnap.id, ...docSnap.data() }));
      res.json(users);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/webhook", async (req, res) => {
    // Mercado Pago envia notificações via POST
    const { action, data, type } = req.body;
    console.log("Notificação Mercado Pago recebida:", { action, type, data, query: req.query });

    try {
      const paymentId = data?.id || req.body?.id || req.query?.id || req.query?.['data.id'];
      
      if (paymentId) {
        console.log(`[WEBHOOK MP] Processando pagamento ID: ${paymentId}`);
        const mpInfo = await getMpClient();
        if (mpInfo) {
          const paymentSdk = new Payment(mpInfo.client);
          const payment = await paymentSdk.get({ id: String(paymentId) });
          
          if (payment && (payment.status === 'approved' || payment.status === 'completed')) {
            await processApprovedPayment(payment);
          }
        }
      }

      // É importante retornar 200 para o Mercado Pago não reenviar a notificação
      res.status(200).send("OK");
    } catch (error) {
      console.error("Erro no processamento do Webhook:", error);
      res.status(200).send("OK"); // Retorna 200 para evitar loops do MP
    }
  });

  // Portal do Parceiro (Afiliados / Donos de Cupom): Login e consulta isolada de cliques, vendas e comissões
  app.post("/api/affiliate/login", async (req, res) => {
    try {
      const rawUsername = typeof req.body?.username === "string" ? req.body.username : "";
      const rawPassword = typeof req.body?.password === "string" ? req.body.password : "";
      const cleanUsername = rawUsername.trim().toLowerCase().replace(/\s+/g, "");
      const cleanPassword = rawPassword.trim();

      if (!cleanUsername || !cleanPassword) {
        return res.status(400).json({
          success: false,
          error: "Informe seu usuário e senha para acessar o painel."
        });
      }

      // Indexed query by portalUsername (1-2 docs max, never scans entire coupons collection)
      const qCoupons = query(
        collection(db, "coupons"),
        where("portalUsername", "==", cleanUsername),
        limit(25)
      );
      const snap = await getDocs(qCoupons);
      firestoreTrafficGuard.recordRead("affiliate_portal_login", snap.size, snap.size * 2048);

      const matchedDocs = snap.docs.filter((d) => {
        const data = d.data();
        return String(data.portalPassword || "").trim() === cleanPassword;
      });

      if (matchedDocs.length === 0) {
        return res.status(401).json({
          success: false,
          error: "Usuário ou senha incorretos. Verifique com o administrador."
        });
      }

      const maskPatientName = (rawName?: string, rawEmail?: string): string => {
        const cleaned = (rawName || "").trim();
        if (cleaned && cleaned.toLowerCase() !== "paciente") {
          const parts = cleaned.split(/\s+/).filter(Boolean);
          if (parts.length === 1) return parts[0];
          return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
        }
        if (rawEmail && rawEmail.includes("@")) {
          const prefix = rawEmail.split("@")[0];
          return `${prefix.slice(0, 3)}***`;
        }
        return "Paciente Mecura";
      };

      let partnerName = "";
      let partnerPixOrPhone = "";
      const partnerCoupons: any[] = [];
      const partnerSales: any[] = [];

      for (const d of matchedDocs) {
        const c = d.data();
        if (!partnerName && c.affiliateName) partnerName = String(c.affiliateName);
        if (!partnerPixOrPhone && c.affiliatePixOrPhone) partnerPixOrPhone = String(c.affiliatePixOrPhone);

        const defaultCommPct = Number(c.commissionPercentage || 0);
        const logs: any[] = Array.isArray(c.usageLogs) ? c.usageLogs : [];
        const couponCode = String(c.code || d.id).toUpperCase();
        const clicks = Number(c.linkClicks || 0);

        let couponRevenue = 0;
        let couponCommissionTotal = 0;
        let couponCommissionPaid = 0;
        let couponCommissionPending = 0;

        logs.forEach((log, idx) => {
          const paidPrice = Number(log.price ?? 0);
          const pct = log.commissionPercentage !== undefined ? Number(log.commissionPercentage) : defaultCommPct;
          const calc = calculateAffiliateCommission({
            paidPrice,
            commissionPercentage: pct,
            selectedServiceIds: Array.isArray(log.selectedServiceIds) ? log.selectedServiceIds : undefined,
            planKey: log.planKey,
            planName: log.planName,
            originalPrice: log.originalPrice !== undefined ? Number(log.originalPrice) : undefined,
            discountApplied: log.discountApplied !== undefined ? Number(log.discountApplied) : undefined,
            discountPercent: c.discountType === 'fixed' ? 0 : Number(c.discount || 0)
          });
          const commVal = calc.commissionValue;
          const isPaid = Boolean(log.commissionPaid);

          couponRevenue += paidPrice;
          couponCommissionTotal += commVal;
          if (isPaid) {
            couponCommissionPaid += commVal;
          } else {
            couponCommissionPending += commVal;
          }

          partnerSales.push({
            id: `${d.id}_${idx}`,
            couponId: d.id,
            couponCode,
            patientLabel: maskPatientName(log.userName, log.userEmail),
            planName: log.planName || "Consulta",
            price: Number(paidPrice.toFixed(2)),
            commissionPercentage: pct,
            commissionBaseAmount: Number(calc.baseAmount.toFixed(2)),
            hasExcludedServices: calc.hasExcludedServices,
            exclusionNote: calc.exclusionNote || null,
            commissionValue: Number(commVal.toFixed(2)),
            commissionPaid: isPaid,
            commissionPaidAt: log.commissionPaidAt || null,
            viaLink: Boolean(log.viaLink),
            usedAt: log.usedAt || null
          });
        });

        const totalUses = logs.length > 0 ? logs.length : Number(c.usedCount || 0);

        partnerCoupons.push({
          id: d.id,
          code: couponCode,
          discount: Number(c.discount || 0),
          active: c.active !== undefined ? Boolean(c.active) : true,
          commissionPercentage: defaultCommPct,
          targetPlan: c.targetPlan || "all",
          linkClicks: clicks,
          usedCount: totalUses,
          revenue: Number(couponRevenue.toFixed(2)),
          commissionTotal: Number(couponCommissionTotal.toFixed(2)),
          commissionPaid: Number(couponCommissionPaid.toFixed(2)),
          commissionPending: Number(couponCommissionPending.toFixed(2))
        });
      }

      partnerSales.sort((a, b) => {
        const tA = a.usedAt ? new Date(a.usedAt).getTime() : 0;
        const tB = b.usedAt ? new Date(b.usedAt).getTime() : 0;
        return tB - tA;
      });

      const totals = partnerCoupons.reduce(
        (acc, c) => ({
          clicks: acc.clicks + c.linkClicks,
          salesCount: acc.salesCount + c.usedCount,
          revenue: Number((acc.revenue + c.revenue).toFixed(2)),
          commissionTotal: Number((acc.commissionTotal + c.commissionTotal).toFixed(2)),
          commissionPaid: Number((acc.commissionPaid + c.commissionPaid).toFixed(2)),
          commissionPending: Number((acc.commissionPending + c.commissionPending).toFixed(2))
        }),
        {
          clicks: 0,
          salesCount: 0,
          revenue: 0,
          commissionTotal: 0,
          commissionPaid: 0,
          commissionPending: 0
        }
      );

      return res.json({
        success: true,
        partner: {
          username: cleanUsername,
          name: partnerName || cleanUsername,
          pixOrPhone: partnerPixOrPhone || ""
        },
        coupons: partnerCoupons,
        sales: partnerSales,
        totals
      });
    } catch (err: any) {
      console.error("[AFFILIATE PORTAL] Erro no login:", err);
      return res.status(500).json({
        success: false,
        error: "Erro ao consultar dados do parceiro. Tente novamente em instantes."
      });
    }
  });

  // =========================================================================
  // SOU CANNABIS — INTEGRAÇÃO OFICIAL DA API DE ASSOCIADOS PARA PARCEIROS
  // Credenciais OAuth2 (client_id / client_secret) lidas apenas de process.env
  // =========================================================================
  const DEFAULT_SOUCANNABIS_API_BASE = "https://kunkserver-associates-production.up.railway.app";
  const SOUCANNABIS_MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB exatos

  const SOUCANNABIS_REQUIRED_FIELDS = [
    "name_associate",
    "lastname_associate",
    "cpf_associate",
    "rg_associate",
    "birthday_associate",
    "mobile_number",
    "email_account",
    "street",
    "number",
    "neighborhood",
    "city",
    "state",
    "cep",
    "marital_status",
    "nationality",
    "emiiter_rg_associate"
  ] as const;

  const SOUCANNABIS_EDITABLE_FIELDS = new Set<string>([
    ...SOUCANNABIS_REQUIRED_FIELDS,
    "responsable_type"
  ]);

  const SOUCANNABIS_PATIENT_FIELDS = [
    "name_associate",
    "lastname_associate",
    "cpf_associate",
    "rg_associate",
    "birthday_associate"
  ] as const;

  const SOUCANNABIS_ALLOWED_FILE_KEYS = new Set<string>([
    "identity",
    "proof_of_address",
    "patient_identity",
    "prescription",
    "imported_prescription",
    "report_indication",
    "report_evolution",
    "anvisa"
  ]);

  const SOUCANNABIS_VALID_RESPONSABLE_TYPES = new Set<string>(["himself", "another", "pet"]);

  let souCannabisTokenCache: { accessToken: string; expiresAt: number } | null = null;

  const getSouCannabisConfig = () => {
    const rawBase = (process.env.SOUCANNABIS_API_BASE || DEFAULT_SOUCANNABIS_API_BASE).trim().replace(/\/+$/, "");
    const apiBase = /^https:\/\/[a-z0-9.-]+(?::\d+)?(?:\/.*)?$/i.test(rawBase)
      ? rawBase
      : DEFAULT_SOUCANNABIS_API_BASE;
    const clientId = (process.env.SOUCANNABIS_CLIENT_ID || "").trim();
    const clientSecret = (process.env.SOUCANNABIS_CLIENT_SECRET || "").trim();
    return {
      apiBase,
      clientId,
      clientSecret,
      configured: Boolean(clientId && clientSecret)
    };
  };

  const detectAllowedFileType = (buf: Buffer): { mime: string; ext: string } | null => {
    if (!buf || buf.byteLength < 4) return null;
    // PDF: %PDF
    if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) {
      return { mime: "application/pdf", ext: ".pdf" };
    }
    // PNG: 89 50 4E 47
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
      return { mime: "image/png", ext: ".png" };
    }
    // JPEG: FF D8 FF
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
      return { mime: "image/jpeg", ext: ".jpg" };
    }
    // GIF: GIF8
    if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
      return { mime: "image/gif", ext: ".gif" };
    }
    return null;
  };

  const sanitizeUploadFileName = (rawName: string | undefined, fallbackBase: string, ext: string): string => {
    const base = String(rawName || fallbackBase)
      .replace(/^.*[\\/]/, "")
      .replace(/\.[^.]+$/, "")
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 60);
    return `${base || fallbackBase}${ext}`;
  };

  const normalizeBirthdayForSouCannabis = (raw: string): string | null => {
    const v = String(raw || "").trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
      const [y, m, d] = v.split("-");
      return `${d}/${m}/${y}`;
    }
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(v)) {
      return v;
    }
    if (/^\d{8}$/.test(v)) {
      return `${v.slice(0, 2)}/${v.slice(2, 4)}/${v.slice(4, 8)}`;
    }
    return null;
  };

  const sanitizeHttpsUrl = (url: unknown): string | null => {
    if (typeof url !== "string") return null;
    const trimmed = url.trim();
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "https:") return parsed.toString();
    } catch {
      return null;
    }
    return null;
  };

  const mapSouCannabisError = (status: number, body: any): { status: number; code: string; message: string; errors?: any[] } => {
    const code = typeof body?.code === "string" ? body.code : "";
    const errors = Array.isArray(body?.errors) ? body.errors : undefined;

    if (status === 429 || code === "rate_limited") {
      return { status: 429, code: "rate_limited", message: "Limite da API Sou Cannabis atingido (10 requisições/minuto). Aguarde 1 minuto e tente novamente." };
    }
    if (code === "email_taken") {
      return { status: 409, code: "email_taken", message: "Este e-mail já está cadastrado na Sou Cannabis." };
    }
    if (code === "associate_in_use") {
      return { status: 409, code: "associate_in_use", message: "Não é possível excluir: este associado possui pedido ou serviço ativo na Sou Cannabis." };
    }
    if (status === 413 || code === "file_too_large") {
      return { status: 413, code: "file_too_large", message: "Um dos arquivos ultrapassa o limite máximo de 10 MB." };
    }
    if (status === 415 || code === "unsupported_media_type") {
      return { status: 415, code: "unsupported_media_type", message: "Tipo de arquivo não suportado. Envie apenas JPG, PNG, GIF ou PDF legítimos." };
    }
    if (code === "invalid_patient") {
      return { status: 400, code: "invalid_patient", message: "Os dados obrigatórios do paciente dependente/pet estão incompletos ou inválidos.", errors };
    }
    if (code === "unknown_field") {
      return { status: 400, code: "unknown_field", message: body?.message || "Campo ou arquivo não aceito pela API Sou Cannabis.", errors };
    }
    if (code === "validation_error") {
      return { status: 400, code: "validation_error", message: body?.message || "Campos obrigatórios ausentes ou inválidos.", errors };
    }
    if (status === 404 || code === "not_found") {
      return { status: 404, code: "not_found", message: "Associado não encontrado para esta integração." };
    }
    if (status === 401) {
      return { status: 401, code: "unauthorized", message: "Falha na autenticação com a Sou Cannabis. Verifique client_id e client_secret nas variáveis de ambiente." };
    }
    if (status === 403) {
      return { status: 403, code: "forbidden", message: "A credencial configurada não tem permissão (scope) para esta operação." };
    }
    if (status >= 500 || code === "directus_error" || code === "term_failed") {
      return { status: 502, code: code || "upstream_error", message: "A Sou Cannabis não conseguiu salvar o cadastro ou gerar o termo de associação neste momento. Nenhum dado parcial permaneceu salvo; tente novamente." };
    }

    return {
      status: status >= 400 ? status : 500,
      code: code || "soucannabis_error",
      message: typeof body?.message === "string" && body.message.trim() ? body.message : "Erro ao comunicar com a API da Sou Cannabis.",
      errors
    };
  };

  const getSouCannabisAccessToken = async (forceRefresh = false): Promise<string> => {
    const cfg = getSouCannabisConfig();
    if (!cfg.configured) {
      throw new Error("SOUCANNABIS_NOT_CONFIGURED");
    }

    if (!forceRefresh && souCannabisTokenCache && Date.now() < souCannabisTokenCache.expiresAt - 60_000) {
      return souCannabisTokenCache.accessToken;
    }

    const tokenResp = await fetch(`${cfg.apiBase}/api/external/auth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        grant_type: "client_credentials",
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret
      }),
      signal: AbortSignal.timeout(20_000)
    });

    const tokenJson: any = await tokenResp.json().catch(() => ({}));
    if (!tokenResp.ok || !tokenJson?.access_token) {
      souCannabisTokenCache = null;
      const err: any = new Error(tokenJson?.message || "Falha ao obter token OAuth2 da Sou Cannabis");
      err.status = tokenResp.status || 401;
      err.body = tokenJson;
      throw err;
    }

    const expiresInSec = Number(tokenJson.expires_in) > 0 ? Number(tokenJson.expires_in) : 3600;
    souCannabisTokenCache = {
      accessToken: String(tokenJson.access_token),
      expiresAt: Date.now() + expiresInSec * 1000
    };
    return souCannabisTokenCache.accessToken;
  };

  const callSouCannabisUpstream = async (
    upstreamPath: string,
    buildInit: (token: string) => RequestInit,
    allowRetry = true
  ): Promise<{ status: number; ok: boolean; data: any }> => {
    const cfg = getSouCannabisConfig();
    const token = await getSouCannabisAccessToken(false);
    let resp = await fetch(`${cfg.apiBase}${upstreamPath}`, {
      ...buildInit(token),
      signal: AbortSignal.timeout(30_000)
    });

    if (resp.status === 401 && allowRetry) {
      souCannabisTokenCache = null;
      const refreshedToken = await getSouCannabisAccessToken(true);
      resp = await fetch(`${cfg.apiBase}${upstreamPath}`, {
        ...buildInit(refreshedToken),
        signal: AbortSignal.timeout(30_000)
      });
    }

    const data: any = await resp.json().catch(() => ({}));
    return { status: resp.status, ok: resp.ok, data };
  };

  const validateAndNormalizeTextField = (
    field: string,
    rawValue: unknown
  ): { value?: string; error?: string } => {
    const str = typeof rawValue === "string" || typeof rawValue === "number" ? String(rawValue).trim() : "";
    if (!str) return { error: "obrigatório" };

    if (field === "cpf_associate") {
      const digits = str.replace(/\D/g, "");
      if (digits.length !== 11) return { error: "deve conter exatamente 11 dígitos" };
      return { value: digits };
    }
    if (field === "cep") {
      const digits = str.replace(/\D/g, "");
      if (digits.length !== 8) return { error: "deve conter exatamente 8 dígitos" };
      return { value: digits };
    }
    if (field === "state") {
      const uf = str.toUpperCase();
      if (!/^[A-Z]{2}$/.test(uf)) return { error: "informe a sigla do estado com 2 letras (ex: SP, GO)" };
      return { value: uf };
    }
    if (field === "birthday_associate") {
      const normalized = normalizeBirthdayForSouCannabis(str);
      if (!normalized) return { error: "formato inválido (use DD/MM/AAAA ou AAAA-MM-DD)" };
      return { value: normalized };
    }
    if (field === "mobile_number") {
      const digits = str.replace(/\D/g, "");
      if (digits.length < 10 || digits.length > 15) return { error: "informe DDD + número válido" };
      return { value: digits };
    }
    if (field === "email_account") {
      const lower = str.toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lower)) return { error: "e-mail inválido" };
      return { value: lower };
    }
    if (field === "responsable_type") {
      if (!SOUCANNABIS_VALID_RESPONSABLE_TYPES.has(str)) {
        return { error: "deve ser himself, another ou pet" };
      }
      return { value: str };
    }
    if (str.length > 200) {
      return { error: "muito longo (máximo 200 caracteres)" };
    }
    return { value: str };
  };

  app.get("/api/soucannabis/status", (_req, res) => {
    const cfg = getSouCannabisConfig();
    return res.json({
      success: true,
      configured: cfg.configured,
      apiBase: cfg.apiBase
    });
  });

  app.get("/api/soucannabis/associates", async (_req, res) => {
    try {
      const cfg = getSouCannabisConfig();
      if (!cfg.configured) {
        return res.status(503).json({
          success: false,
          code: "not_configured",
          message: "Integração Sou Cannabis aguardando configuração de SOUCANNABIS_CLIENT_ID e SOUCANNABIS_CLIENT_SECRET nas variáveis de ambiente."
        });
      }

      const upstream = await callSouCannabisUpstream("/api/external/associates", (token) => ({
        method: "GET",
        headers: { Authorization: `Bearer ${token}` }
      }));

      if (!upstream.ok) {
        const mapped = mapSouCannabisError(upstream.status, upstream.data);
        return res.status(mapped.status).json({ success: false, ...mapped });
      }

      const associates = Array.isArray(upstream.data?.associates)
        ? upstream.data.associates.map((item: any) => ({
            ...item,
            contract: sanitizeHttpsUrl(item?.contract)
          }))
        : [];

      return res.json({ success: true, associates });
    } catch (err: any) {
      if (err?.message === "SOUCANNABIS_NOT_CONFIGURED") {
        return res.status(503).json({ success: false, code: "not_configured", message: "Credenciais da Sou Cannabis não configuradas no servidor." });
      }
      const mapped = mapSouCannabisError(err?.status || 502, err?.body);
      return res.status(mapped.status).json({ success: false, ...mapped });
    }
  });

  app.get("/api/soucannabis/associates/:id", async (req, res) => {
    try {
      const id = String(req.params.id || "").trim();
      if (!/^\d+$/.test(id)) {
        return res.status(400).json({ success: false, code: "validation_error", message: "ID do associado deve ser numérico." });
      }

      const cfg = getSouCannabisConfig();
      if (!cfg.configured) {
        return res.status(503).json({ success: false, code: "not_configured", message: "Credenciais da Sou Cannabis não configuradas no servidor." });
      }

      const upstream = await callSouCannabisUpstream(`/api/external/associates/${id}`, (token) => ({
        method: "GET",
        headers: { Authorization: `Bearer ${token}` }
      }));

      if (!upstream.ok) {
        const mapped = mapSouCannabisError(upstream.status, upstream.data);
        return res.status(mapped.status).json({ success: false, ...mapped });
      }

      const associate = upstream.data?.associate
        ? {
            ...upstream.data.associate,
            contract: sanitizeHttpsUrl(upstream.data.associate.contract)
          }
        : null;

      return res.json({
        success: true,
        signed: Boolean(upstream.data?.signed),
        associate,
        patient: upstream.data?.patient ?? null,
        documents: Array.isArray(upstream.data?.documents) ? upstream.data.documents : []
      });
    } catch (err: any) {
      const mapped = mapSouCannabisError(err?.status || 502, err?.body);
      return res.status(mapped.status).json({ success: false, ...mapped });
    }
  });

  app.post("/api/soucannabis/associates", async (req, res) => {
    try {
      const cfg = getSouCannabisConfig();
      if (!cfg.configured) {
        return res.status(503).json({
          success: false,
          code: "not_configured",
          message: "Integração Sou Cannabis aguardando configuração de SOUCANNABIS_CLIENT_ID e SOUCANNABIS_CLIENT_SECRET nas variáveis de ambiente."
        });
      }

      const body = req.body && typeof req.body === "object" ? req.body : {};
      const fieldsInput = body.fields && typeof body.fields === "object" ? body.fields : body;
      const filesInput = body.files && typeof body.files === "object" ? body.files : {};
      const hasPatient = Boolean(body.hasPatient) || fieldsInput.responsable_type === "another" || fieldsInput.responsable_type === "pet";

      const validationErrors: { field: string; message: string }[] = [];
      const cleanFields: Record<string, string> = {};

      for (const field of SOUCANNABIS_REQUIRED_FIELDS) {
        const result = validateAndNormalizeTextField(field, fieldsInput[field]);
        if (result.error || !result.value) {
          validationErrors.push({ field, message: result.error || "obrigatório" });
        } else {
          cleanFields[field] = result.value;
        }
      }

      if (fieldsInput.responsable_type !== undefined && fieldsInput.responsable_type !== "") {
        const respCheck = validateAndNormalizeTextField("responsable_type", fieldsInput.responsable_type);
        if (respCheck.error || !respCheck.value) {
          validationErrors.push({ field: "responsable_type", message: respCheck.error || "inválido" });
        } else {
          cleanFields.responsable_type = respCheck.value;
        }
      } else if (hasPatient) {
        cleanFields.responsable_type = "another";
      }

      let cleanPatient: Record<string, string> | null = null;
      if (hasPatient) {
        const pInput = body.patient && typeof body.patient === "object" ? body.patient : null;
        if (!pInput) {
          validationErrors.push({ field: "patient", message: "dados do paciente são obrigatórios" });
        } else {
          cleanPatient = {};
          for (const pf of SOUCANNABIS_PATIENT_FIELDS) {
            const pRes = validateAndNormalizeTextField(pf, pInput[pf]);
            if (pRes.error || !pRes.value) {
              validationErrors.push({ field: `patient.${pf}`, message: pRes.error || "obrigatório" });
            } else {
              cleanPatient[pf] = pRes.value;
            }
          }
        }
      }

      // Validar arquivos (obrigatórios + opcionais permitidos)
      const requiredFileKeys = hasPatient
        ? ["identity", "proof_of_address", "patient_identity"]
        : ["identity", "proof_of_address"];

      const preparedFiles: { key: string; buffer: Buffer; mime: string; filename: string }[] = [];

      for (const reqKey of requiredFileKeys) {
        if (!filesInput[reqKey]?.dataBase64) {
          validationErrors.push({ field: reqKey, message: "arquivo obrigatório" });
        }
      }

      if (validationErrors.length > 0) {
        return res.status(400).json({
          success: false,
          code: "validation_error",
          message: "Verifique os campos obrigatórios antes de enviar o cadastro.",
          errors: validationErrors
        });
      }

      for (const [key, rawFile] of Object.entries<any>(filesInput)) {
        if (!rawFile || !rawFile.dataBase64) continue;
        if (!SOUCANNABIS_ALLOWED_FILE_KEYS.has(key)) {
          return res.status(400).json({
            success: false,
            code: "unknown_field",
            message: `Tipo de anexo não permitido: ${key}`
          });
        }
        if (key === "patient_identity" && !hasPatient) continue;

        const base64Clean = String(rawFile.dataBase64).replace(/^data:[^;]+;base64,/, "").trim();
        const buffer = Buffer.from(base64Clean, "base64");

        if (buffer.byteLength === 0) {
          return res.status(400).json({
            success: false,
            code: "validation_error",
            message: `O arquivo "${key}" está vazio.`
          });
        }
        if (buffer.byteLength > SOUCANNABIS_MAX_FILE_BYTES) {
          return res.status(413).json({
            success: false,
            code: "file_too_large",
            message: `O arquivo "${key}" excede o limite de 10 MB.`
          });
        }

        const detected = detectAllowedFileType(buffer);
        if (!detected) {
          return res.status(415).json({
            success: false,
            code: "unsupported_media_type",
            message: `O arquivo "${key}" precisa ser um JPG, PNG, GIF ou PDF válido.`
          });
        }

        preparedFiles.push({
          key,
          buffer,
          mime: detected.mime,
          filename: sanitizeUploadFileName(rawFile.name, key, detected.ext)
        });
      }

      const buildFormData = () => {
        const fd = new FormData();
        for (const [k, v] of Object.entries(cleanFields)) {
          fd.append(k, v);
        }
        if (hasPatient && cleanPatient) {
          fd.append("patient", JSON.stringify(cleanPatient));
        }
        for (const f of preparedFiles) {
          const blob = new Blob([new Uint8Array(f.buffer)], { type: f.mime });
          fd.append(f.key, blob, f.filename);
        }
        return fd;
      };

      const upstreamPath = hasPatient ? "/api/external/associates/patient" : "/api/external/associates";
      const upstream = await callSouCannabisUpstream(upstreamPath, (token) => ({
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: buildFormData()
      }));

      if (!upstream.ok) {
        const mapped = mapSouCannabisError(upstream.status, upstream.data);
        return res.status(mapped.status).json({ success: false, ...mapped });
      }

      const safeSigningLink = sanitizeHttpsUrl(upstream.data?.term?.signing_link);
      const safeContractLink = sanitizeHttpsUrl(upstream.data?.associate?.contract);

      return res.status(201).json({
        success: true,
        associate: upstream.data?.associate
          ? { ...upstream.data.associate, contract: safeContractLink }
          : null,
        patient: upstream.data?.patient ?? null,
        documents: Array.isArray(upstream.data?.documents) ? upstream.data.documents : [],
        term: {
          signing_link: safeSigningLink,
          submission_status: upstream.data?.term?.submission_status || "sent"
        }
      });
    } catch (err: any) {
      const mapped = mapSouCannabisError(err?.status || 502, err?.body);
      return res.status(mapped.status).json({ success: false, ...mapped });
    }
  });

  app.patch("/api/soucannabis/associates/:id", async (req, res) => {
    try {
      const id = String(req.params.id || "").trim();
      if (!/^\d+$/.test(id)) {
        return res.status(400).json({ success: false, code: "validation_error", message: "ID do associado deve ser numérico." });
      }

      const cfg = getSouCannabisConfig();
      if (!cfg.configured) {
        return res.status(503).json({ success: false, code: "not_configured", message: "Credenciais da Sou Cannabis não configuradas no servidor." });
      }

      const rawPatch = req.body && typeof req.body === "object" ? req.body : {};
      const patchPayload: Record<string, string> = {};
      const validationErrors: { field: string; message: string }[] = [];

      for (const [k, v] of Object.entries(rawPatch)) {
        if (!SOUCANNABIS_EDITABLE_FIELDS.has(k)) continue;
        if (v === undefined || v === null || String(v).trim() === "") continue;
        const checked = validateAndNormalizeTextField(k, v);
        if (checked.error || !checked.value) {
          validationErrors.push({ field: k, message: checked.error || "inválido" });
        } else {
          patchPayload[k] = checked.value;
        }
      }

      if (validationErrors.length > 0) {
        return res.status(400).json({
          success: false,
          code: "validation_error",
          message: "Alguns campos enviados para edição são inválidos.",
          errors: validationErrors
        });
      }

      if (Object.keys(patchPayload).length === 0) {
        return res.status(400).json({
          success: false,
          code: "validation_error",
          message: "Informe ao menos um campo permitido para atualizar."
        });
      }

      const upstream = await callSouCannabisUpstream(`/api/external/associates/${id}`, (token) => ({
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(patchPayload)
      }));

      if (!upstream.ok) {
        const mapped = mapSouCannabisError(upstream.status, upstream.data);
        return res.status(mapped.status).json({ success: false, ...mapped });
      }

      return res.json({
        success: true,
        associate: upstream.data?.associate ?? null
      });
    } catch (err: any) {
      const mapped = mapSouCannabisError(err?.status || 502, err?.body);
      return res.status(mapped.status).json({ success: false, ...mapped });
    }
  });

  app.delete("/api/soucannabis/associates/:id", async (req, res) => {
    try {
      const id = String(req.params.id || "").trim();
      if (!/^\d+$/.test(id)) {
        return res.status(400).json({ success: false, code: "validation_error", message: "ID do associado deve ser numérico." });
      }

      const cfg = getSouCannabisConfig();
      if (!cfg.configured) {
        return res.status(503).json({ success: false, code: "not_configured", message: "Credenciais da Sou Cannabis não configuradas no servidor." });
      }

      const upstream = await callSouCannabisUpstream(`/api/external/associates/${id}`, (token) => ({
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      }));

      if (!upstream.ok) {
        const mapped = mapSouCannabisError(upstream.status, upstream.data);
        return res.status(mapped.status).json({ success: false, ...mapped });
      }

      return res.json({
        success: true,
        id: upstream.data?.id ?? Number(id),
        patient_id: upstream.data?.patient_id ?? null,
        term_removed: Boolean(upstream.data?.term_removed)
      });
    } catch (err: any) {
      const mapped = mapSouCannabisError(err?.status || 502, err?.body);
      return res.status(mapped.status).json({ success: false, ...mapped });
    }
  });

  // Only use Vite dev middleware when explicitly running `tsx server.ts` in development.
  // When running from compiled `dist/server.cjs` or `server.js` (e.g. on Hostinger), always serve static `dist/` or `prod_bundle/` and `public/` synchronously.
  const isDevTsx = process.env.NODE_ENV !== "production" && process.argv.some(arg => arg.endsWith("server.ts"));

  if (isDevTsx) {
    import("vite").then(async ({ createServer: createViteServer }) => {
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa",
      });
      app.use(vite.middlewares);
      const numericPort = Number(PORT);
      app.listen(numericPort || 3000, "0.0.0.0", () => {
        console.log(`Dev server running on http://localhost:${numericPort || 3000}`);
      });
    });
  } else {
    const baseDir = typeof __dirname !== "undefined" ? __dirname : process.cwd();
    const candidateDistDirs = [
      path.join(process.cwd(), "dist"),
      path.join(baseDir, "dist"),
      path.join(process.cwd(), "prod_bundle"),
      path.join(baseDir, "prod_bundle"),
      path.join(baseDir, "..", "prod_bundle"),
      baseDir,
      process.cwd()
    ];
    const isCompiledHtmlDir = (dir: string) => {
      const idxPath = path.join(dir, "index.html");
      if (!fs.existsSync(idxPath)) return false;
      try {
        const html = fs.readFileSync(idxPath, "utf-8");
        return !html.includes("/src/main.tsx");
      } catch {
        return false;
      }
    };

    // Mount static middleware for all candidate build directories and public directory
    const uniqueStaticDirs = Array.from(new Set([
      path.join(process.cwd(), "dist"),
      path.join(baseDir, "dist"),
      path.join(process.cwd(), "prod_bundle"),
      path.join(baseDir, "prod_bundle")
    ]));
    uniqueStaticDirs.forEach(dir => {
      app.use(express.static(dir, { index: false }));
    });

    const candidatePublicDirs = [
      path.join(process.cwd(), "public"),
      path.join(baseDir, "public"),
      path.join(baseDir, "..", "public")
    ];
    const publicPath = candidatePublicDirs.find(dir => fs.existsSync(dir));
    if (publicPath) {
      app.use(express.static(publicPath, { index: false }));
    }

    app.get("*", (req, res) => {
      const activeDistDir = candidateDistDirs.find(isCompiledHtmlDir);
      if (activeDistDir) {
        return res.sendFile(path.join(activeDistDir, "index.html"));
      }
      res.status(200).send("<!DOCTYPE html><html><head><meta charset='utf-8'><title>Mecura</title></head><body style='background:#070A0E;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0'>Mecura Med API Online</body></html>");
    });

    // Listen with 2-arg signature (port/socket, cb): works identically with LiteSpeed lsnode.js, Phusion Passenger, and dual-stack proxy containers
    const listenPort = /^\d+$/.test(String(PORT)) ? Number(PORT) : PORT;
    app.listen(listenPort, () => {
      console.log(`Production server running on port/socket ${listenPort}`);
    });
  }
}

startServer();

export default app;
