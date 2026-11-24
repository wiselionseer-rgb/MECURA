var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// server.ts
var server_exports = {};
__export(server_exports, {
  default: () => server_default
});
module.exports = __toCommonJS(server_exports);
var import_express = __toESM(require("express"));
var import_web_push = __toESM(require("web-push"));
var import_node_path = __toESM(require("node:path"));
var import_node_fs = __toESM(require("node:fs"));
var import_mercadopago = require("mercadopago");
var import_dotenv = __toESM(require("dotenv"));
var import_app = require("firebase/app");
var import_lite = require("firebase/firestore/lite");

// firebase-applet-config.json
var firebase_applet_config_default = {
  projectId: "stalwart-micron-388923",
  appId: "1:923834893652:web:32a13158885a276f04f4c1",
  apiKey: "AIzaSyB_KAGhy3rQojO0fyAUWehaLoWNQxxHLMY",
  authDomain: "stalwart-micron-388923.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-24388a85-48b3-4d7c-ada6-78d81ace2fe5",
  storageBucket: "stalwart-micron-388923.firebasestorage.app",
  messagingSenderId: "923834893652",
  measurementId: ""
};

// server.ts
import_dotenv.default.config();
var firebaseApp = (0, import_app.initializeApp)(firebase_applet_config_default);
var db = (0, import_lite.getFirestore)(firebaseApp, firebase_applet_config_default.firestoreDatabaseId);
process.on("uncaughtException", (err) => {
  console.error("[SERVER] Uncaught Exception (prevented crash):", err);
});
process.on("unhandledRejection", (reason) => {
  console.error("[SERVER] Unhandled Rejection (prevented crash):", reason);
});
var app = (0, import_express.default)();
function startServer() {
  const PORT = process.env.PORT || 3e3;
  app.use(import_express.default.json({ limit: "50mb" }));
  app.use(import_express.default.urlencoded({ limit: "50mb", extended: true }));
  app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "GET, HEAD, POST, PUT, DELETE, OPTIONS");
    res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization");
    if (req.method === "OPTIONS") {
      return res.sendStatus(200);
    }
    next();
  });
  const getMpClient = async () => {
    let token = process.env.MERCADO_PAGO_ACCESS_TOKEN || "";
    if (!token || token === "123456" || token === "TEST_TOKEN") {
      try {
        const snap = await (0, import_lite.getDoc)((0, import_lite.doc)(db, "settings", "mercadopago"));
        if (snap.exists() && snap.data()?.accessToken) {
          token = snap.data().accessToken;
        }
      } catch (err) {
        console.warn("[MP] N\xE3o foi poss\xEDvel consultar token no Firestore:", err);
      }
    }
    if (!token || token === "123456" || token === "TEST_TOKEN") {
      return null;
    }
    return {
      client: new import_mercadopago.MercadoPagoConfig({ accessToken: token }),
      token
    };
  };
  const geminiKey = process.env.GEMINI_API_KEY || "";
  console.log("-----------------------------------------");
  console.log("\u{1F6F0}\uFE0F MONITORAMENTO DE CONFIGURA\xC7\xC3O:");
  console.log("Gemini IA:", geminiKey ? `\u2705 ATIVO (${geminiKey.substring(0, 10)}...)` : "\u274C AUSENTE");
  console.log("CWD:", process.cwd());
  console.log("-----------------------------------------");
  const UPLOADS_DIR = import_node_path.default.join(process.cwd(), "uploads");
  try {
    if (!import_node_fs.default.existsSync(UPLOADS_DIR)) {
      import_node_fs.default.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
  } catch (dirErr) {
    console.warn("[UPLOADS] N\xE3o foi poss\xEDvel criar pasta uploads:", dirErr);
  }
  app.post("/api/upload", async (req, res) => {
    try {
      const { filename, data, type } = req.body;
      if (!data) {
        return res.status(400).json({ error: "Nenhum dado enviado" });
      }
      const fileExt = import_node_path.default.extname(filename || "documento.pdf") || ".pdf";
      const cleanBaseName = import_node_path.default.basename(filename || "arquivo", fileExt).replace(/[^a-zA-Z0-9_\-]/g, "_");
      const uniqueFileName = `${Date.now()}_${cleanBaseName}${fileExt}`;
      const filePath = import_node_path.default.join(UPLOADS_DIR, uniqueFileName);
      const base64Data = data.includes(";base64,") ? data.split(";base64,")[1] : data;
      const buffer = Buffer.from(base64Data, "base64");
      import_node_fs.default.writeFileSync(filePath, buffer);
      const CHUNK_SIZE = 6e5;
      if (base64Data.length <= CHUNK_SIZE) {
        try {
          await (0, import_lite.setDoc)((0, import_lite.doc)(db, "stored_files", uniqueFileName), {
            filename: uniqueFileName,
            originalName: filename || uniqueFileName,
            base64Data,
            chunkCount: 0,
            type: type || "application/pdf",
            size: buffer.length,
            createdAt: (/* @__PURE__ */ new Date()).toISOString()
          });
        } catch (fsErr) {
          console.warn("[UPLOAD] Erro ao salvar no Firestore (continuando com arquivo local):", fsErr);
        }
      } else if (base64Data.length <= CHUNK_SIZE * 12) {
        try {
          const chunks = [];
          for (let i = 0; i < base64Data.length; i += CHUNK_SIZE) {
            chunks.push(base64Data.slice(i, i + CHUNK_SIZE));
          }
          await (0, import_lite.setDoc)((0, import_lite.doc)(db, "stored_files", uniqueFileName), {
            filename: uniqueFileName,
            originalName: filename || uniqueFileName,
            chunkCount: chunks.length,
            type: type || "application/pdf",
            size: buffer.length,
            createdAt: (/* @__PURE__ */ new Date()).toISOString()
          });
          await Promise.all(
            chunks.map(
              (chunk, idx) => (0, import_lite.setDoc)((0, import_lite.doc)(db, "stored_files", uniqueFileName, "chunks", String(idx)), {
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
        type: type || "application/pdf"
      });
    } catch (err) {
      console.error("[UPLOAD] Erro ao salvar arquivo:", err);
      res.status(500).json({ error: err.message });
    }
  });
  app.get("/api/files/:filename", async (req, res) => {
    try {
      const safeFilename = import_node_path.default.basename(req.params.filename);
      const filePath = import_node_path.default.join(UPLOADS_DIR, safeFilename);
      const ext = import_node_path.default.extname(safeFilename).toLowerCase();
      let contentType = "application/octet-stream";
      if (ext === ".pdf") contentType = "application/pdf";
      else if (ext === ".png") contentType = "image/png";
      else if (ext === ".jpg" || ext === ".jpeg") contentType = "image/jpeg";
      else if (ext === ".webp") contentType = "image/webp";
      const isInline = req.query.inline === "1" || req.query.view === "1";
      const disposition = isInline ? "inline" : "attachment";
      if (import_node_fs.default.existsSync(filePath)) {
        res.setHeader("Content-Type", contentType);
        res.setHeader("Content-Disposition", `${disposition}; filename="${encodeURIComponent(safeFilename)}"`);
        res.setHeader("Cache-Control", "public, max-age=86400");
        return res.sendFile(filePath);
      }
      try {
        const fileDoc = await (0, import_lite.getDoc)((0, import_lite.doc)(db, "stored_files", safeFilename));
        if (fileDoc.exists()) {
          const fileData = fileDoc.data();
          let fullBase64 = fileData?.base64Data || "";
          if (!fullBase64 && fileData?.chunkCount && Number(fileData.chunkCount) > 0) {
            const chunksSnap = await (0, import_lite.getDocs)((0, import_lite.collection)(db, "stored_files", safeFilename, "chunks"));
            if (!chunksSnap.empty) {
              const sortedChunks = chunksSnap.docs.map((d) => d.data()).sort((a, b) => Number(a.index || 0) - Number(b.index || 0));
              fullBase64 = sortedChunks.map((c) => c.data || "").join("");
            }
          }
          if (fullBase64) {
            const buffer = Buffer.from(fullBase64, "base64");
            try {
              import_node_fs.default.writeFileSync(filePath, buffer);
            } catch (_) {
            }
            res.setHeader("Content-Type", fileData.type || contentType);
            res.setHeader("Content-Disposition", `${disposition}; filename="${encodeURIComponent(safeFilename)}"`);
            res.setHeader("Content-Length", buffer.length);
            res.setHeader("Cache-Control", "public, max-age=86400");
            return res.send(buffer);
          }
        }
      } catch (fsErr) {
        console.warn("[FILES] Erro ao consultar Firestore:", fsErr);
      }
      return res.status(404).json({ error: "Arquivo n\xE3o encontrado." });
    } catch (err) {
      console.error("[FILES] Erro:", err);
      res.status(500).json({ error: "Erro ao carregar arquivo." });
    }
  });
  const vapidPublic = (process.env.VAPID_PUBLIC_KEY || "BNhGkh4NPQdL5-v97cIGWleXsEuVlZiW6YGu3866y33lZuMB_INQ-nJh0Ff-DECy-uIO-E2X4KdDvEw2oo0--Aw").trim();
  const vapidPrivate = (process.env.VAPID_PRIVATE_KEY || "qQnw0dxc2m0c1fFN444rwuE0mWbZrrYeiQcbTKeXy8M").trim();
  try {
    import_web_push.default.setVapidDetails("mailto:lucasdanieltrader@gmail.com", vapidPublic, vapidPrivate);
  } catch (vapidErr) {
    console.warn("[PUSH] Aviso ao configurar chaves VAPID:", vapidErr);
  }
  app.get("/api/health", (req, res) => {
    res.status(200).json({ status: "ok", uptime: process.uptime() });
  });
  app.get("/api/vapid-public-key", (req, res) => {
    res.send(vapidPublic);
  });
  app.post("/api/send-push", async (req, res) => {
    const { userId, title, body, url } = req.body;
    console.log("[PUSH] Request received for userId:", userId, "Title:", title);
    if (!userId) {
      console.warn("[PUSH] No userId provided");
      return res.status(400).json({ error: "No userId" });
    }
    try {
      const userDoc = await (0, import_lite.getDoc)((0, import_lite.doc)(db, "users", userId));
      if (!userDoc.exists()) {
        console.warn("[PUSH] User not found in DB:", userId);
        return res.status(404).json({ error: "User not found" });
      }
      const userData = userDoc.data();
      const subscription = userData.pushSubscription;
      if (!subscription) {
        console.warn("[PUSH] User has no push subscription:", userId);
        return res.status(400).json({ error: "User has no push subscription" });
      }
      await import_web_push.default.sendNotification(subscription, JSON.stringify({ title, body, url }), { urgency: "high", TTL: 86400 });
      console.log("[PUSH] Successfully sent Web Push to:", userId);
      res.json({ success: true });
    } catch (error) {
      console.error("[PUSH] Error sending Web Push:", error);
      res.status(500).json({ error: "Failed" });
    }
  });
  const QUEUE_CACHE_FILE = import_node_path.default.join(process.cwd(), "server_queue_cache.json");
  const loadServerQueue = () => {
    try {
      if (import_node_fs.default.existsSync(QUEUE_CACHE_FILE)) {
        const raw = import_node_fs.default.readFileSync(QUEUE_CACHE_FILE, "utf-8");
        return JSON.parse(raw);
      }
    } catch (e) {
      console.warn("[QUEUE CACHE] Error loading:", e);
    }
    return [];
  };
  const saveServerQueue = (items) => {
    try {
      import_node_fs.default.writeFileSync(QUEUE_CACHE_FILE, JSON.stringify(items, null, 2), "utf-8");
    } catch (e) {
      console.warn("[QUEUE CACHE] Error saving:", e);
    }
  };
  try {
    const currentQueue = loadServerQueue();
    const mariaExists = currentQueue.some((p) => p.id === "hrQazJzMxJRsmgK5sQdMk3lJY9B2" || p.email === "mariacarolb@hotmail.com.br");
    if (!mariaExists) {
      currentQueue.unshift({
        id: "hrQazJzMxJRsmgK5sQdMk3lJY9B2",
        patientName: "Maria Carolina dos Santos Benvenutti",
        email: "mariacarolb@hotmail.com.br",
        phone: "(54) 99989-9264",
        cpf: "009.185.260-94",
        birthDate: "07/06/1999",
        tier: "basic",
        isPremium: false,
        plan: "basic",
        status: "waiting",
        joinedAt: (/* @__PURE__ */ new Date()).toISOString(),
        hasUnread: true,
        lastMessageAt: (/* @__PURE__ */ new Date()).toISOString(),
        lastMessageText: "Paciente aguardando consulta com o m\xE9dico.",
        answers: {
          objectives: ["Ansiedade e Estresse"],
          intensity: "5",
          duration: "anos",
          description: "tenho ansiedade e fico muito nervosa sempre com questoes do dia a dia, no trabalho, em casa, minha cabe\xE7a esta sempre pensando e me cobrando ",
          cannabis: true,
          cannabis_details: "fa\xE7o o uso onde me auxilia muito com a ansiedade e estresse ",
          sex: "F",
          weight: "65",
          height: "1.67",
          phone: "(54) 99989-9264",
          birthDate: "07/06/1999",
          cpf: "009.185.260-94",
          diseaseOrigin: "com o decorrer do tempo e as muitas cobran\xE7as de rotina como ser m\xE3e, responsabilidades de vida adulta, algumas press\xF5es familiares come\xE7aram a cada vez pesar mais em aspectos variados da minha vida "
        }
      });
      saveServerQueue(currentQueue);
    }
  } catch (err) {
    console.warn("[QUEUE SEED] Warning:", err);
  }
  const isMecuraPayment = (p) => {
    if (!p || p.status !== "approved" && p.status !== "completed") return false;
    const idStr = String(p.id || p.mpId || "");
    if (!/^\d+$/.test(idStr)) return false;
    const gross = Number(p.transaction_amount ?? p.grossValue ?? p.value ?? 0);
    const refunded = Number(p.transaction_amount_refunded ?? 0);
    if (gross <= 0 || refunded >= gross) return false;
    if (p.operation_type === "pos_payment" || p.operation_type === "money_transfer") return false;
    const desc = (p.description || p.type || "").toLowerCase();
    const hasMeta = Boolean(
      p.metadata && (p.metadata.patient_id || p.metadata.patient_name || p.metadata.plan || p.metadata.is_premium !== void 0 || p.metadata.coupon_code !== void 0)
    );
    return desc.includes("mecura") || desc.includes("consulta") || desc.includes("acompanhamento vip") || desc.includes("acesso vip") || desc.includes("plano completo") || hasMeta;
  };
  const resolvePaymentPlan = (payment) => {
    const grossValue = Number(payment.transaction_amount ?? payment.grossValue ?? payment.value) || 0;
    const netReceivedAmount = Number(payment.transaction_details?.net_received_amount ?? payment.netReceivedAmount ?? grossValue) || 0;
    const feeAmount = Number(Math.max(0, grossValue - netReceivedAmount).toFixed(2));
    const val = netReceivedAmount;
    const desc = (payment.description || payment.type || "").toLowerCase();
    const metaPlan = payment.metadata?.plan || payment.plan || payment.selectedOffer;
    let plan = "basic";
    if (metaPlan === "complete" || metaPlan === "premium" || metaPlan === "psychologist" || metaPlan === "basic") {
      plan = metaPlan;
    } else if (desc.includes("completo") || desc.includes("360") || grossValue >= 300) {
      plan = "complete";
    } else if (desc.includes("psic\xF3logo") || desc.includes("psicologo") || desc.includes("marco ant\xF4nio") || grossValue >= 140 && grossValue <= 180 && !desc.includes("vip") && !desc.includes("premium")) {
      plan = "psychologist";
    } else if (desc.includes("vip") || desc.includes("premium") || desc.includes("acompanhamento") || grossValue >= 200 || payment.metadata?.is_premium === true) {
      plan = "premium";
    } else {
      plan = "basic";
    }
    const isPrem = plan === "premium" || plan === "complete";
    const queueType = plan === "psychologist" ? "psychologist" : "doctor";
    const allowDualChat = plan === "complete";
    const typeLabel = plan === "complete" ? "Plano Completo VIP (M\xE9dico + Psic\xF3logo)" : plan === "premium" ? "Acompanhamento VIP (M\xE9dico)" : plan === "psychologist" ? "Consulta com Psic\xF3logo + Laudo" : "Consulta Essencial (M\xE9dico)";
    return { plan, isPrem, queueType, allowDualChat, typeLabel, val, netReceivedAmount, grossValue, feeAmount };
  };
  const processApprovedPayment = async (payment) => {
    try {
      if (!isMecuraPayment(payment)) return;
      const { plan: resolvedPlan, isPrem, queueType: resolvedQueueType, allowDualChat, typeLabel, val, netReceivedAmount, grossValue, feeAmount } = resolvePaymentPlan(payment);
      const rawPayerEmail = payment.metadata?.patient_email || payment.payer?.email || "";
      const payerEmail = rawPayerEmail && !String(rawPayerEmail).toLowerCase().includes("xxx") ? rawPayerEmail : "";
      const rawFirst = payment.payer?.first_name && !String(payment.payer.first_name).toLowerCase().includes("xxx") ? payment.payer.first_name : "";
      const rawLast = payment.payer?.last_name && !String(payment.payer.last_name).toLowerCase().includes("xxx") ? payment.payer.last_name : "";
      const payerName = payment.metadata?.patient_name || (rawFirst ? `${rawFirst} ${rawLast}`.trim() : "Paciente");
      const patientId = payment.external_reference || payment.metadata?.patient_id;
      const metaCouponCode = payment.metadata?.coupon_code || "";
      const metaCouponId = payment.metadata?.coupon_id || "";
      const metaAffiliateName = payment.metadata?.affiliate_name || "";
      const metaCommPct = Number(payment.metadata?.commission_percentage || 0);
      const metaViaLink = Boolean(payment.metadata?.via_link);
      const metaOrigPrice = Number(payment.metadata?.original_price || grossValue);
      const metaCommVal = metaCommPct > 0 ? Number((grossValue * metaCommPct / 100).toFixed(2)) : 0;
      const paymentDoc = {
        mpId: String(payment.id),
        type: typeLabel,
        value: netReceivedAmount,
        netReceivedAmount,
        grossValue,
        feeAmount,
        originalValue: metaOrigPrice,
        plan: resolvedPlan,
        selectedOffer: resolvedPlan,
        queueType: resolvedQueueType,
        allowDualChat,
        isPremium: isPrem,
        isRealMpPayment: true,
        status: payment.status || "approved",
        date: payment.date_approved || payment.date_created || (/* @__PURE__ */ new Date()).toISOString(),
        payerEmail: payerEmail || "",
        payerName: payerName || "Paciente",
        patientId: patientId || "",
        paymentMethod: payment.payment_method_id || "pix",
        ...metaCouponCode ? {
          couponCode: metaCouponCode,
          couponId: metaCouponId || metaCouponCode,
          affiliateName: metaAffiliateName,
          commissionPercentage: metaCommPct,
          commissionValue: metaCommVal,
          viaReferralLink: metaViaLink
        } : {}
      };
      await (0, import_lite.setDoc)((0, import_lite.doc)(db, "payments", String(payment.id)), paymentDoc, { merge: true });
      let targetPatientId = patientId;
      let resolvedPatientName = payerName;
      let existingAnswers = {};
      let existingPhone = "";
      let existingCpf = "";
      let existingBirthDate = "";
      const isRealPatientEmail = (em) => {
        const c = (em || "").trim().toLowerCase();
        return !!(c && c.includes("@") && !c.includes("sem-email") && c !== "paciente@mecura.com" && c !== "paciente@mercura.com" && c !== "paciente.consulta@mecura.com");
      };
      if (!targetPatientId && isRealPatientEmail(payerEmail)) {
        try {
          const cleanMail = payerEmail.toLowerCase().trim();
          const uSnap = await (0, import_lite.getDocs)((0, import_lite.query)((0, import_lite.collection)(db, "users"), (0, import_lite.where)("email", "==", cleanMail)));
          if (!uSnap.empty) {
            targetPatientId = uSnap.docs[0].id;
            const uData = uSnap.docs[0].data();
            resolvedPatientName = uData.name || payerName;
            existingAnswers = uData.answers || {};
            existingPhone = uData.phone || "";
            existingCpf = uData.cpf || "";
            existingBirthDate = uData.birthDate || "";
          }
        } catch (qErr) {
        }
      }
      if (!targetPatientId) {
        targetPatientId = isRealPatientEmail(payerEmail) ? `user_${payerEmail.replace(/[^a-zA-Z0-9]/g, "_")}` : `mp_${payment.id}`;
      }
      if (existingPhone === "" && targetPatientId) {
        try {
          const userSnap = await (0, import_lite.getDoc)((0, import_lite.doc)(db, "users", targetPatientId));
          if (userSnap.exists()) {
            const uData = userSnap.data();
            if (uData.name) resolvedPatientName = uData.name;
            existingAnswers = uData.answers || {};
            existingPhone = uData.phone || "";
            existingCpf = uData.cpf || "";
            existingBirthDate = uData.birthDate || "";
          }
        } catch (err) {
          console.warn("[PAYMENT PROCESS] Erro ao buscar user:", err);
        }
      }
      const queueDocRef = (0, import_lite.doc)(db, "queue", targetPatientId);
      const queuePayload = {
        id: targetPatientId,
        patientName: resolvedPatientName,
        name: resolvedPatientName,
        email: payerEmail || "",
        phone: existingPhone,
        cpf: existingCpf,
        birthDate: existingBirthDate,
        answers: existingAnswers,
        tier: isPrem ? "Premium" : "basic",
        isPremium: isPrem,
        plan: resolvedPlan,
        selectedOffer: resolvedPlan,
        queueType: resolvedQueueType,
        allowDualChat,
        joinedAt: payment.date_approved || (/* @__PURE__ */ new Date()).toISOString(),
        status: "waiting",
        pagamento_consulta: true,
        pagamento_premium: isPrem,
        hasPaid: true,
        isPaid: true,
        hasUnread: true,
        lastMessageText: resolvedQueueType === "psychologist" ? "Aguardando atendimento psicol\xF3gico" : allowDualChat ? "Plano Completo 360\xB0 (M\xE9dico + Psic\xF3logo) \u2014 Aguardando atendimento" : "Paciente aguardando atendimento m\xE9dico",
        lastMessageAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      await (0, import_lite.setDoc)(queueDocRef, queuePayload, { merge: true });
      console.log(`[PAYMENT APPROVED] Paciente ${resolvedPatientName} (${targetPatientId}) colocado na fila de espera com plano ${resolvedPlan}!`);
      await (0, import_lite.setDoc)((0, import_lite.doc)(db, "users", targetPatientId), {
        pagamento_consulta: true,
        pagamento_premium: isPrem,
        hasPaid: true,
        isPaid: true,
        isPremium: isPrem,
        plan: resolvedPlan,
        selectedOffer: resolvedPlan,
        queueType: resolvedQueueType,
        allowDualChat,
        tier: isPrem ? "Premium" : "basic",
        inQueue: true,
        isConsultationFinished: false,
        consultationActive: false,
        consultationStatus: "waiting",
        lastPaymentId: String(payment.id),
        lastPaymentDate: (/* @__PURE__ */ new Date()).toISOString(),
        ...metaCouponCode ? {
          usedCouponCode: metaCouponCode,
          affiliateName: metaAffiliateName,
          viaReferralLink: metaViaLink
        } : {}
      }, { merge: true });
      if (metaCouponCode || metaCouponId) {
        try {
          const couponsSnap = await (0, import_lite.getDocs)((0, import_lite.collection)(db, "coupons"));
          let couponDocId = metaCouponId;
          let couponData = null;
          couponsSnap.forEach((cDoc) => {
            const d = cDoc.data();
            if (cDoc.id === metaCouponId || d.code && String(d.code).trim().toUpperCase() === String(metaCouponCode).trim().toUpperCase()) {
              couponDocId = cDoc.id;
              couponData = d;
            }
          });
          if (couponDocId && couponData) {
            const existingLogs = Array.isArray(couponData.usageLogs) ? couponData.usageLogs : [];
            const alreadyLogged = existingLogs.some((l) => l.paymentId && String(l.paymentId) === String(payment.id));
            if (!alreadyLogged) {
              const cPct = Number(couponData.commissionPercentage ?? metaCommPct ?? 0);
              const cVal = cPct > 0 ? Number((val * cPct / 100).toFixed(2)) : 0;
              const newUsageEntry = {
                userId: targetPatientId,
                userEmail: payerEmail || "",
                userName: resolvedPatientName || "Paciente",
                userPhone: existingPhone || "",
                userCpf: existingCpf || "",
                planName: typeLabel,
                planKey: resolvedPlan,
                price: val,
                originalPrice: metaOrigPrice,
                discountApplied: Number(Math.max(0, metaOrigPrice - val).toFixed(2)),
                commissionPercentage: cPct,
                commissionValue: cVal,
                commissionPaid: false,
                viaLink: metaViaLink,
                paymentId: String(payment.id),
                usedAt: (/* @__PURE__ */ new Date()).toISOString()
              };
              const primaryIdent = payerEmail && payerEmail.includes("@") ? payerEmail.trim() : targetPatientId;
              const updatedUsedBy = Array.from(/* @__PURE__ */ new Set([...Array.isArray(couponData.usedBy) ? couponData.usedBy : [], primaryIdent]));
              await (0, import_lite.setDoc)((0, import_lite.doc)(db, "coupons", couponDocId), {
                usedCount: (Number(couponData.usedCount) || 0) + 1,
                usedBy: updatedUsedBy,
                usageLogs: [...existingLogs, newUsageEntry],
                lastUsedAt: (/* @__PURE__ */ new Date()).toISOString()
              }, { merge: true });
            }
          }
        } catch (couponErr) {
          console.warn("[PAYMENT PROCESS] Erro ao registrar cupom no servidor:", couponErr);
        }
      }
      try {
        let currentQueue = loadServerQueue();
        const existingIdx = currentQueue.findIndex((p) => p.id === targetPatientId || isRealPatientEmail(payerEmail) && p.email && p.email.toLowerCase() === payerEmail.toLowerCase());
        if (existingIdx >= 0) {
          currentQueue[existingIdx] = { ...currentQueue[existingIdx], ...queuePayload };
        } else {
          currentQueue.unshift(queuePayload);
        }
        saveServerQueue(currentQueue);
      } catch (cacheErr) {
        console.warn("[PAYMENT PROCESS] Erro ao atualizar server queue cache:", cacheErr);
      }
      try {
        const usersRef = (0, import_lite.collection)(db, "users");
        const qAdmin = (0, import_lite.query)(usersRef, (0, import_lite.where)("role", "==", "admin"));
        const adminSnapshot = await (0, import_lite.getDocs)(qAdmin);
        adminSnapshot.forEach((docSnap) => {
          const uData = docSnap.data();
          if (uData.pushSubscription) {
            import_web_push.default.sendNotification(
              uData.pushSubscription,
              JSON.stringify({
                title: isPrem ? "\u{1F451} Novo Paciente VIP na Fila" : "\u{1F514} Novo Paciente na Fila",
                body: `${resolvedPatientName} realizou o pagamento (${isPrem ? "R$ 249,90" : "R$ 49,90"}) e est\xE1 aguardando atendimento.`,
                url: "/doctor"
              }),
              { urgency: "high", TTL: 86400 }
            ).catch(() => {
            });
          }
        });
      } catch (pushErr) {
        console.warn("[PAYMENT PROCESS] Erro ao disparar push:", pushErr);
      }
    } catch (procErr) {
      console.error("[PAYMENT PROCESS] Erro:", procErr);
    }
  };
  app.get("/api/queue", async (req, res) => {
    try {
      const serverQueue = loadServerQueue();
      try {
        let fsQueue = [];
        try {
          const snap = await Promise.race([
            (0, import_lite.getDocs)((0, import_lite.collection)(db, "queue")),
            new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 1500))
          ]);
          if (snap && snap.docs) {
            fsQueue = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          }
        } catch (snapErr) {
        }
        const map = /* @__PURE__ */ new Map();
        serverQueue.forEach((item) => map.set(item.id, item));
        fsQueue.forEach((item) => {
          const prev = map.get(item.id) || {};
          map.set(item.id, {
            ...prev,
            ...item,
            answers: { ...prev.answers || {}, ...item.answers || {} }
          });
        });
        const merged = Array.from(map.values());
        return res.json({ success: true, queue: merged });
      } catch (fsErr) {
        return res.json({ success: true, queue: serverQueue, fallback: true });
      }
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });
  app.post("/api/queue/force-join", async (req, res) => {
    try {
      const patient = req.body;
      if (!patient || !patient.id) {
        return res.status(400).json({ error: "Missing patient id" });
      }
      let existingUserDocData = null;
      try {
        const userSnap = await (0, import_lite.getDoc)((0, import_lite.doc)(db, "users", patient.id));
        if (userSnap.exists()) {
          existingUserDocData = userSnap.data();
        }
      } catch (err) {
        console.warn("[QUEUE FORCE-JOIN] Erro ao ler usu\xE1rio:", err);
      }
      const rawCleanPlan = patient.plan || patient.selectedOffer || existingUserDocData?.plan || existingUserDocData?.selectedOffer;
      const finalCleanPlan = rawCleanPlan === "complete" || rawCleanPlan === "premium" || rawCleanPlan === "psychologist" || rawCleanPlan === "basic" ? rawCleanPlan : patient.isPremium === true || existingUserDocData?.isPremium === true ? "premium" : "basic";
      const finalIsPrem = finalCleanPlan === "premium" || finalCleanPlan === "complete";
      const finalQueueType = patient.queueType || existingUserDocData?.queueType || (finalCleanPlan === "psychologist" ? "psychologist" : "doctor");
      const resolvedNameFromPayload = (patient.patientName || patient.name || "").trim();
      const resolvedNameFromDoc = (existingUserDocData?.name || existingUserDocData?.patientName || "").trim();
      const finalPatientName = resolvedNameFromPayload && resolvedNameFromPayload.toLowerCase() !== "paciente" ? resolvedNameFromPayload : resolvedNameFromDoc && resolvedNameFromDoc.toLowerCase() !== "paciente" ? resolvedNameFromDoc : resolvedNameFromPayload || resolvedNameFromDoc || "Paciente";
      const mergedAnswers = {
        ...existingUserDocData?.answers || {},
        ...patient.answers || {}
      };
      const cleanPatient = {
        id: patient.id,
        patientName: finalPatientName,
        name: finalPatientName,
        email: patient.email || existingUserDocData?.email || "",
        phone: patient.phone || existingUserDocData?.phone || mergedAnswers?.phone || "",
        cpf: patient.cpf || existingUserDocData?.cpf || mergedAnswers?.cpf || "",
        birthDate: patient.birthDate || existingUserDocData?.birthDate || mergedAnswers?.birthDate || "",
        tier: finalIsPrem ? "Premium" : "basic",
        isPremium: finalIsPrem,
        plan: finalCleanPlan,
        queueType: finalQueueType,
        selectedOffer: finalCleanPlan,
        status: patient.status === "in-consultation" ? "in-consultation" : "waiting",
        joinedAt: patient.joinedAt || (/* @__PURE__ */ new Date()).toISOString(),
        hasUnread: patient.hasUnread !== void 0 ? patient.hasUnread : true,
        lastMessageAt: (/* @__PURE__ */ new Date()).toISOString(),
        lastMessageText: patient.lastMessageText || (finalQueueType === "psychologist" ? "Aguardando atendimento psicol\xF3gico" : "Aguardando atendimento m\xE9dico"),
        answers: mergedAnswers,
        pagamento_consulta: true,
        hasPaid: true,
        isPaid: true,
        pagamento_premium: finalIsPrem
      };
      let currentQueue = loadServerQueue();
      const rawForceEmail = (cleanPatient.email || "").trim().toLowerCase();
      const cleanEmail = rawForceEmail && !rawForceEmail.includes("sem-email") && rawForceEmail !== "paciente@mecura.com" && rawForceEmail !== "paciente@mercura.com" && rawForceEmail !== "paciente.consulta@mecura.com" ? rawForceEmail : "";
      const existingIdx = currentQueue.findIndex(
        (p) => p.id === cleanPatient.id || cleanEmail && p.email && p.email.trim().toLowerCase() === cleanEmail
      );
      if (existingIdx >= 0) {
        const existing = currentQueue[existingIdx];
        const mergedName = cleanPatient.patientName && cleanPatient.patientName !== "Paciente" ? cleanPatient.patientName : existing.patientName && existing.patientName !== "Paciente" ? existing.patientName : cleanPatient.patientName || existing.patientName || "Paciente";
        currentQueue[existingIdx] = {
          ...existing,
          ...cleanPatient,
          id: cleanPatient.id,
          status: existing.status === "in-consultation" ? "in-consultation" : "waiting",
          patientName: mergedName,
          name: mergedName,
          cpf: cleanPatient.cpf || existing.cpf || "",
          phone: cleanPatient.phone || existing.phone || "",
          birthDate: cleanPatient.birthDate || existing.birthDate || "",
          email: cleanPatient.email || existing.email || "",
          answers: { ...existing.answers || {}, ...cleanPatient.answers || {} },
          pagamento_consulta: true,
          hasPaid: true,
          isPaid: true
        };
      } else {
        currentQueue.unshift(cleanPatient);
      }
      saveServerQueue(currentQueue);
      res.json({ success: true, patient: cleanPatient });
      Promise.race([
        (0, import_lite.setDoc)((0, import_lite.doc)(db, "queue", cleanPatient.id), cleanPatient, { merge: true }),
        new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 2500))
      ]).catch((fsErr) => console.warn("[QUEUE FORCE-JOIN] Firestore queue warning:", fsErr));
      const userSyncPayload = {
        inQueue: true,
        isConsultationFinished: false,
        consultationActive: false,
        consultationStatus: "waiting",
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
        lastUpdated: (/* @__PURE__ */ new Date()).toISOString()
      };
      if (cleanPatient.patientName && cleanPatient.patientName !== "Paciente") {
        userSyncPayload.name = cleanPatient.patientName;
      }
      if (cleanPatient.email && !cleanPatient.email.includes("sem-email")) {
        userSyncPayload.email = cleanPatient.email;
      }
      if (cleanPatient.phone) userSyncPayload.phone = cleanPatient.phone;
      if (cleanPatient.cpf) userSyncPayload.cpf = cleanPatient.cpf;
      if (cleanPatient.birthDate) userSyncPayload.birthDate = cleanPatient.birthDate;
      if (cleanPatient.answers && Object.keys(cleanPatient.answers).length > 0) {
        userSyncPayload.answers = cleanPatient.answers;
      }
      Promise.race([
        (0, import_lite.setDoc)((0, import_lite.doc)(db, "users", cleanPatient.id), userSyncPayload, { merge: true }),
        new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 2500))
      ]).catch(() => {
      });
    } catch (e) {
      console.error("[QUEUE FORCE-JOIN] Error:", e);
      res.status(500).json({ success: false, error: e.message });
    }
  });
  app.post("/api/queue/update-status", async (req, res) => {
    try {
      const { patientId, status, hasUnread, queueType, plan, selectedOffer, isPremium, pagamento_premium, tier, answers } = req.body;
      if (!patientId) return res.status(400).json({ error: "Missing patientId" });
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const currentQueue = loadServerQueue();
      const idx = currentQueue.findIndex((p) => p.id === patientId);
      if (idx >= 0) {
        if (status) currentQueue[idx].status = status;
        if (status === "finished") {
          currentQueue[idx].pagamento_consulta = false;
          currentQueue[idx].finishedAt = nowIso;
        }
        if (hasUnread !== void 0) currentQueue[idx].hasUnread = hasUnread;
        if (queueType) currentQueue[idx].queueType = queueType;
        if (plan) currentQueue[idx].plan = plan;
        if (selectedOffer) currentQueue[idx].selectedOffer = selectedOffer;
        if (isPremium !== void 0) currentQueue[idx].isPremium = isPremium;
        if (pagamento_premium !== void 0) currentQueue[idx].pagamento_premium = pagamento_premium;
        if (tier) currentQueue[idx].tier = tier;
        if (answers && typeof answers === "object") {
          currentQueue[idx].answers = {
            ...currentQueue[idx].answers || {},
            ...answers
          };
        }
        saveServerQueue(currentQueue);
      }
      res.json({ success: true, patientId, status });
      const updateData = {};
      if (status) updateData.status = status;
      if (status === "finished") {
        updateData.pagamento_consulta = false;
        updateData.finishedAt = nowIso;
      }
      if (hasUnread !== void 0) updateData.hasUnread = hasUnread;
      if (queueType) updateData.queueType = queueType;
      if (plan) updateData.plan = plan;
      if (selectedOffer) updateData.selectedOffer = selectedOffer;
      if (isPremium !== void 0) updateData.isPremium = isPremium;
      if (pagamento_premium !== void 0) updateData.pagamento_premium = pagamento_premium;
      if (tier) updateData.tier = tier;
      if (answers && typeof answers === "object") updateData.answers = answers;
      Promise.race([
        (0, import_lite.setDoc)((0, import_lite.doc)(db, "queue", patientId), updateData, { merge: true }),
        new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 2e3))
      ]).catch(() => {
      });
      const userUpdateData = {
        lastUpdated: nowIso
      };
      if (status) {
        userUpdateData.inQueue = status === "waiting";
        userUpdateData.consultationStatus = status;
        userUpdateData.consultationActive = status === "in-consultation";
      }
      if (answers && typeof answers === "object") {
        userUpdateData.answers = answers;
      }
      if (status === "finished") {
        userUpdateData.isConsultationFinished = true;
        userUpdateData.pagamento_consulta = false;
        userUpdateData.hasPaid = false;
        userUpdateData.isPaid = false;
        userUpdateData.bypassedPayment = false;
        userUpdateData.hadPreviousConsultation = true;
        userUpdateData.finishedAt = nowIso;
      }
      Promise.race([
        (0, import_lite.setDoc)((0, import_lite.doc)(db, "users", patientId), userUpdateData, { merge: true }),
        new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 2e3))
      ]).catch(() => {
      });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });
  app.post("/api/verify-patient-payment", async (req, res) => {
    try {
      const { patientId, email, cpf, name, pendingPaymentId } = req.body || {};
      const rawEmail = (email || "").trim().toLowerCase();
      const isPlaceholderEmail = !rawEmail || rawEmail.includes("sem-email") || rawEmail === "paciente@mecura.com" || rawEmail === "paciente@mercura.com" || rawEmail === "paciente.consulta@mecura.com";
      const cleanEmail = isPlaceholderEmail ? "" : rawEmail;
      const cleanCpf = (cpf || "").replace(/\D/g, "");
      let targetId = patientId || "";
      let userData = null;
      if (targetId && targetId !== "doctor") {
        try {
          const uSnap = await (0, import_lite.getDoc)((0, import_lite.doc)(db, "users", targetId));
          if (uSnap.exists()) userData = uSnap.data();
        } catch {
        }
      }
      if ((!userData || !userData.answers || Object.keys(userData.answers || {}).length === 0) && cleanEmail) {
        try {
          const uQuery = await (0, import_lite.getDocs)((0, import_lite.query)((0, import_lite.collection)(db, "users"), (0, import_lite.where)("email", "==", cleanEmail)));
          if (!uQuery.empty) {
            const matchedDoc = uQuery.docs.find((d) => d.data()?.answers && Object.keys(d.data().answers).length > 0) || uQuery.docs[0];
            if (!targetId) targetId = matchedDoc.id;
            userData = { ...matchedDoc.data() || {}, ...userData || {}, answers: { ...matchedDoc.data()?.answers || {}, ...userData?.answers || {} } };
          }
        } catch {
        }
      }
      if (pendingPaymentId) {
        try {
          const mpInfo = await getMpClient();
          if (mpInfo) {
            const paymentClient = new import_mercadopago.Payment(mpInfo.client);
            const mpPay = await paymentClient.get({ id: String(pendingPaymentId) });
            if (mpPay && mpPay.status === "approved") {
              await processApprovedPayment(mpPay);
            }
          }
        } catch {
        }
      }
      const serverQueue = loadServerQueue();
      let activeQueueEntry = serverQueue.find((p) => {
        if (p.status !== "waiting" && p.status !== "in-consultation") return false;
        if (targetId && p.id === targetId) return true;
        const pEmail = (p.email || "").trim().toLowerCase();
        const isEmailMatch = !!(cleanEmail && pEmail && pEmail === cleanEmail);
        if (isEmailMatch) return true;
        if (!targetId && cleanCpf.length === 11 && (p.cpf || p.answers?.cpf || "").replace(/\D/g, "") === cleanCpf) {
          return true;
        }
        return false;
      });
      if (!activeQueueEntry && targetId) {
        try {
          const qSnap = await (0, import_lite.getDoc)((0, import_lite.doc)(db, "queue", targetId));
          if (qSnap.exists()) {
            const qData = qSnap.data();
            if (qData.status === "waiting" || qData.status === "in-consultation") {
              activeQueueEntry = { id: targetId, ...qData };
            }
          }
        } catch {
        }
      }
      if (!activeQueueEntry) {
        const finishedAtMs = userData?.finishedAt ? new Date(userData.finishedAt).getTime() : 0;
        const lastConsumedId = userData?.lastConsumedPaymentId ? String(userData.lastConsumedPaymentId) : "";
        const userHasActivePaidFlag = !!(userData && userData.isConsultationFinished !== true && userData.consultationStatus !== "finished" && userData.consultationStatus !== "awaiting_payment" && userData.consultationStatus !== "not_started" && (userData.pagamento_consulta === true || userData.hasPaid === true || userData.isPaid === true || userData.inQueue === true || userData.consultationStatus === "waiting" || userData.consultationStatus === "in-consultation"));
        let recentUnconsumedPayment = null;
        try {
          const paymentsSnap = await (0, import_lite.getDocs)((0, import_lite.collection)(db, "payments"));
          for (const pDoc of paymentsSnap.docs) {
            const p = pDoc.data();
            const pIdMatch = !!(targetId && p.patientId && p.patientId === targetId);
            const pPayEmail = (p.payerEmail || p.patientEmail || "").trim().toLowerCase();
            const pEmailMatch = !!(cleanEmail && pPayEmail === cleanEmail && (!targetId || !p.patientId || p.patientId === targetId));
            if (pIdMatch || pEmailMatch) {
              const pDateMs = new Date(p.date || p.createdAt || 0).getTime();
              const isRecent = !isNaN(pDateMs) && Date.now() - pDateMs < 48 * 3600 * 1e3;
              const isNotConsumed = (!lastConsumedId || String(p.mpId || pDoc.id) !== lastConsumedId) && (!finishedAtMs || pDateMs > finishedAtMs + 5e3);
              if (isRecent && isNotConsumed) {
                if (!recentUnconsumedPayment || pDateMs > new Date(recentUnconsumedPayment.date || 0).getTime()) {
                  recentUnconsumedPayment = { ...p, mpId: p.mpId || pDoc.id };
                }
              }
            }
          }
        } catch {
        }
        if (userHasActivePaidFlag || recentUnconsumedPayment) {
          const resolvedId = targetId || recentUnconsumedPayment?.patientId || (cleanEmail ? `user_${cleanEmail.replace(/[^a-zA-Z0-9]/g, "_")}` : `paciente_${Date.now()}`);
          const resolvedPlan = recentUnconsumedPayment?.plan || userData?.plan || userData?.selectedOffer || "basic";
          const isPrem = resolvedPlan === "premium" || resolvedPlan === "complete" || !!recentUnconsumedPayment?.isPremium || !!userData?.isPremium;
          const resolvedQueueType = recentUnconsumedPayment?.queueType || userData?.queueType || (resolvedPlan === "psychologist" ? "psychologist" : "doctor");
          const resolvedName = userData?.name || name || recentUnconsumedPayment?.patientName || recentUnconsumedPayment?.payerName || "Paciente";
          const restoredEntry = {
            id: resolvedId,
            patientName: resolvedName,
            name: resolvedName,
            email: cleanEmail || userData?.email || recentUnconsumedPayment?.payerEmail || "",
            phone: userData?.phone || "",
            cpf: cleanCpf || userData?.cpf || "",
            birthDate: userData?.birthDate || "",
            answers: userData?.answers || {},
            tier: isPrem ? "Premium" : "basic",
            isPremium: isPrem,
            plan: resolvedPlan,
            selectedOffer: resolvedPlan,
            queueType: resolvedQueueType,
            status: userData?.consultationStatus === "in-consultation" ? "in-consultation" : "waiting",
            joinedAt: recentUnconsumedPayment?.date || userData?.lastPaymentDate || (/* @__PURE__ */ new Date()).toISOString(),
            pagamento_consulta: true,
            hasPaid: true,
            isPaid: true,
            pagamento_premium: isPrem,
            hasUnread: true,
            lastMessageAt: (/* @__PURE__ */ new Date()).toISOString(),
            lastMessageText: resolvedQueueType === "psychologist" ? "Aguardando atendimento psicol\xF3gico" : "Aguardando atendimento m\xE9dico"
          };
          activeQueueEntry = restoredEntry;
          const idx = serverQueue.findIndex((p) => p.id === resolvedId);
          if (idx >= 0) {
            serverQueue[idx] = { ...serverQueue[idx], ...restoredEntry };
          } else {
            serverQueue.unshift(restoredEntry);
          }
          saveServerQueue(serverQueue);
          await (0, import_lite.setDoc)((0, import_lite.doc)(db, "queue", resolvedId), restoredEntry, { merge: true }).catch(() => {
          });
          await (0, import_lite.setDoc)((0, import_lite.doc)(db, "users", resolvedId), {
            pagamento_consulta: true,
            pagamento_premium: isPrem,
            hasPaid: true,
            isPaid: true,
            isPremium: isPrem,
            plan: resolvedPlan,
            selectedOffer: resolvedPlan,
            queueType: resolvedQueueType,
            inQueue: restoredEntry.status === "waiting",
            consultationActive: restoredEntry.status === "in-consultation",
            isConsultationFinished: false,
            consultationStatus: restoredEntry.status
          }, { merge: true }).catch(() => {
          });
        }
      } else if (activeQueueEntry && targetId) {
        const idx = serverQueue.findIndex((p) => p.id === activeQueueEntry.id);
        if (idx < 0) {
          serverQueue.unshift(activeQueueEntry);
          saveServerQueue(serverQueue);
        }
        (0, import_lite.setDoc)((0, import_lite.doc)(db, "queue", activeQueueEntry.id), activeQueueEntry, { merge: true }).catch(() => {
        });
        (0, import_lite.setDoc)((0, import_lite.doc)(db, "users", activeQueueEntry.id), {
          pagamento_consulta: true,
          hasPaid: true,
          isPaid: true,
          inQueue: activeQueueEntry.status === "waiting",
          consultationActive: activeQueueEntry.status === "in-consultation",
          isConsultationFinished: false,
          consultationStatus: activeQueueEntry.status
        }, { merge: true }).catch(() => {
        });
      }
      if (activeQueueEntry) {
        return res.json({
          success: true,
          paid: true,
          hasActivePaidConsultation: true,
          status: activeQueueEntry.status || "waiting",
          patientId: activeQueueEntry.id,
          queueEntry: activeQueueEntry,
          userData: userData || null
        });
      }
      return res.json({
        success: true,
        paid: false,
        hasActivePaidConsultation: false,
        status: userData?.isConsultationFinished || userData?.consultationStatus === "finished" ? "finished" : userData?.consultationStatus || "none",
        patientId: targetId || null,
        userData: userData || null
      });
    } catch (e) {
      console.error("[VERIFY PAYMENT] Error:", e);
      res.status(500).json({ success: false, error: e.message });
    }
  });
  app.get("/api/mercadopago-status", async (req, res) => {
    try {
      const mpInfo = await getMpClient();
      res.json({
        configured: !!mpInfo,
        tokenPrefix: mpInfo ? mpInfo.token.substring(0, 10) + "..." : null
      });
    } catch (e) {
      res.status(500).json({ configured: false, error: e.message });
    }
  });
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
      const rawResults = (data.results || []).filter((p) => isMecuraPayment(p));
      const existingSnap = await (0, import_lite.getDocs)((0, import_lite.collection)(db, "payments"));
      const existingByMpId = /* @__PURE__ */ new Map();
      existingSnap.docs.forEach((d) => {
        const pd = d.data();
        const mid = String(pd.mpId || d.id);
        if (!existingByMpId.has(mid)) existingByMpId.set(mid, []);
        existingByMpId.get(mid).push({ docId: d.id, ...pd });
      });
      const validMpIds = /* @__PURE__ */ new Set();
      const results = rawResults.map((p) => {
        const mpId = String(p.id);
        validMpIds.add(mpId);
        const { plan: resolvedPlan, isPrem, queueType: resolvedQueueType, allowDualChat, typeLabel, netReceivedAmount, grossValue, feeAmount } = resolvePaymentPlan(p);
        const matches = existingByMpId.get(mpId) || [];
        const rawFirst = p.payer?.first_name && !String(p.payer.first_name).toLowerCase().includes("xxx") ? p.payer.first_name : "";
        const rawLast = p.payer?.last_name && !String(p.payer.last_name).toLowerCase().includes("xxx") ? p.payer.last_name : "";
        const mpPayerName = p.metadata?.patient_name || (rawFirst ? `${rawFirst} ${rawLast}`.trim() : "");
        const bestName = matches.map((m) => m.patientName || m.payerName).find((n) => n && n !== "Paciente" && n !== "Paciente VIP" && !String(n).toLowerCase().includes("xxx")) || mpPayerName || "Paciente";
        const rawMail = p.metadata?.patient_email || p.payer?.email || "";
        const mpEmail = rawMail && String(rawMail).includes("@") && !String(rawMail).toLowerCase().includes("xxx") ? rawMail : "";
        const bestEmail = matches.map((m) => m.patientEmail || m.payerEmail).find((em) => em && String(em).includes("@") && !String(em).toLowerCase().includes("xxx")) || mpEmail || "";
        const bestPatientId = p.external_reference || p.metadata?.patient_id || matches.map((m) => m.patientId).find((id) => id && !String(id).startsWith("mp_")) || "";
        const bestPhone = matches.map((m) => m.patientPhone).find(Boolean) || "";
        const bestCpf = matches.map((m) => m.patientCpf).find(Boolean) || "";
        const bestCouponCode = p.metadata?.coupon_code || matches.map((m) => m.couponCode).find(Boolean) || "";
        const bestCouponId = p.metadata?.coupon_id || matches.map((m) => m.couponId).find(Boolean) || "";
        const bestAffiliateName = p.metadata?.affiliate_name || matches.map((m) => m.affiliateName).find(Boolean) || "";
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
          status: p.status || "approved",
          date: p.date_approved || p.date_created || (/* @__PURE__ */ new Date()).toISOString(),
          payerEmail: bestEmail,
          patientEmail: bestEmail,
          payerName: bestName,
          patientName: bestName,
          patientPhone: bestPhone,
          patientCpf: bestCpf,
          patientId: bestPatientId,
          paymentMethod: p.payment_method_id || "pix",
          ...bestCouponCode ? {
            couponCode: bestCouponCode,
            couponId: bestCouponId || bestCouponCode,
            affiliateName: bestAffiliateName
          } : {}
        };
      });
      const docsToDelete = existingSnap.docs.filter((d) => !validMpIds.has(d.id));
      if (docsToDelete.length > 0) {
        await Promise.all(
          docsToDelete.map((d) => (0, import_lite.deleteDoc)((0, import_lite.doc)(db, "payments", d.id)).catch(() => {
          }))
        );
      }
      await Promise.all(
        results.map((p) => (0, import_lite.setDoc)((0, import_lite.doc)(db, "payments", p.mpId), p, { merge: true }).catch(() => {
        }))
      );
      for (const p of results) {
        try {
          const paymentDate = new Date(p.date);
          const isRecent = !isNaN(paymentDate.getTime()) && Date.now() - paymentDate.getTime() < 48 * 3600 * 1e3;
          if (isRecent) {
            let targetId = p.patientId;
            let existingUserData = null;
            const rawSyncMail = (p.payerEmail || "").toLowerCase().trim();
            const isRealSyncMail = !!(rawSyncMail && rawSyncMail.includes("@") && !rawSyncMail.includes("xxx") && !rawSyncMail.includes("sem-email") && rawSyncMail !== "paciente@mecura.com" && rawSyncMail !== "paciente@mercura.com" && rawSyncMail !== "paciente.consulta@mecura.com");
            if (!targetId && isRealSyncMail) {
              try {
                const uSnap = await (0, import_lite.getDocs)((0, import_lite.query)((0, import_lite.collection)(db, "users"), (0, import_lite.where)("email", "==", rawSyncMail)));
                if (!uSnap.empty) {
                  targetId = uSnap.docs[0].id;
                  existingUserData = uSnap.docs[0].data();
                }
              } catch (qErr) {
              }
            }
            if (!targetId) {
              targetId = isRealSyncMail ? `user_${rawSyncMail.replace(/[^a-zA-Z0-9]/g, "_")}` : `mp_${p.mpId}`;
            }
            if (!existingUserData && targetId) {
              try {
                const uSnapById = await (0, import_lite.getDoc)((0, import_lite.doc)(db, "users", targetId));
                if (uSnapById.exists()) existingUserData = uSnapById.data();
              } catch (_) {
              }
            }
            const queueDoc = await (0, import_lite.getDoc)((0, import_lite.doc)(db, "queue", targetId));
            const queueData = queueDoc.exists() ? queueDoc.data() : null;
            const queueStatus = queueData?.status || null;
            const finishedAtIso = queueData?.finishedAt || existingUserData?.finishedAt || null;
            const finishedAtMs = finishedAtIso ? new Date(finishedAtIso).getTime() : 0;
            const isPaymentAlreadyConsumed = !!((queueStatus === "finished" || existingUserData?.isConsultationFinished === true || existingUserData?.consultationStatus === "finished") && (finishedAtMs > 0 && finishedAtMs > paymentDate.getTime() + 5e3 || !finishedAtMs && existingUserData?.lastPaymentId === String(p.mpId)));
            if (!isPaymentAlreadyConsumed && queueStatus !== "in-consultation") {
              const patientName = existingUserData?.name || p.payerName || "Paciente";
              const queuePayload = {
                id: targetId,
                patientName,
                name: patientName,
                email: p.payerEmail || existingUserData?.email || "",
                phone: existingUserData?.phone || "",
                cpf: existingUserData?.cpf || "",
                birthDate: existingUserData?.birthDate || "",
                answers: existingUserData?.answers || {},
                tier: p.isPremium ? "Premium" : "basic",
                isPremium: p.isPremium,
                plan: p.plan,
                selectedOffer: p.plan,
                queueType: p.queueType,
                joinedAt: p.date || (/* @__PURE__ */ new Date()).toISOString(),
                status: "waiting",
                pagamento_consulta: true,
                pagamento_premium: p.isPremium
              };
              await (0, import_lite.setDoc)((0, import_lite.doc)(db, "users", targetId), {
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
                consultationStatus: "waiting",
                lastPaymentId: String(p.mpId),
                lastPaymentDate: p.date || (/* @__PURE__ */ new Date()).toISOString()
              }, { merge: true }).catch(() => {
              });
              await (0, import_lite.setDoc)((0, import_lite.doc)(db, "queue", targetId), queuePayload, { merge: true }).catch(() => {
              });
              try {
                const srvQ = loadServerQueue();
                const qIdx = srvQ.findIndex((item) => item.id === targetId);
                if (qIdx >= 0) {
                  if (srvQ[qIdx].status !== "in-consultation") {
                    srvQ[qIdx] = { ...srvQ[qIdx], ...queuePayload };
                  }
                } else {
                  srvQ.unshift(queuePayload);
                }
                saveServerQueue(srvQ);
              } catch {
              }
            }
          }
        } catch (fsErr) {
        }
      }
      console.log(`[MP SYNC] ${results.length} compras reais da Mecura sincronizadas do Mercado Pago.`);
      res.json({
        configured: true,
        count: results.length,
        payments: results
      });
    } catch (e) {
      console.error("[MP SYNC] Erro ao sincronizar:", e);
      res.status(500).json({ configured: false, error: e.message });
    }
  });
  app.post("/api/save-mercadopago-token", async (req, res) => {
    try {
      const { accessToken } = req.body;
      if (!accessToken || typeof accessToken !== "string" || accessToken.trim().length < 10) {
        return res.status(400).json({ error: "Token inv\xE1lido fornecido." });
      }
      await (0, import_lite.setDoc)((0, import_lite.doc)(db, "settings", "mercadopago"), {
        accessToken: accessToken.trim(),
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }, { merge: true });
      res.json({ success: true, message: "Token do Mercado Pago salvo com sucesso!" });
    } catch (e) {
      console.error("Erro ao salvar token MP:", e);
      res.status(500).json({ error: "Falha ao salvar no banco", details: e.message });
    }
  });
  app.post("/api/create-preference", async (req, res) => {
    const proto = req.headers["x-forwarded-proto"] || req.protocol || "https";
    const host = req.headers["x-forwarded-host"] || req.headers.host;
    const origin = req.headers.origin || (host ? `${proto}://${host}` : "") || process.env.APP_URL || "http://localhost:3000";
    try {
      const { title, price, quantity = 1, payerEmail, payerName, patientId, isPremium, plan } = req.body;
      const resolvedPlan = plan === "complete" || plan === "premium" || plan === "psychologist" || plan === "basic" ? plan : isPremium ? "premium" : "basic";
      const resolvedIsPrem = isPremium || resolvedPlan === "premium" || resolvedPlan === "complete";
      const mpInfo = await getMpClient();
      if (!mpInfo) {
        console.warn("\u26A0\uFE0F Token do Mercado Pago n\xE3o configurado. Fornecendo fallback de teste.");
        return res.json({
          id: "test-pref-" + Date.now(),
          init_point: `${origin}/dashboard?payment=success&plan=${encodeURIComponent(resolvedPlan)}`,
          sandbox_init_point: `${origin}/dashboard?payment=success&plan=${encodeURIComponent(resolvedPlan)}`,
          isTestMode: true
        });
      }
      const numPrice = Math.round(Number(price) * 100) / 100;
      const maxInstallments = req.body.installments ? Number(req.body.installments) : numPrice > 100 ? 5 : 3;
      const preference = new import_mercadopago.Preference(mpInfo.client);
      const rawPrefEmail = typeof payerEmail === "string" ? payerEmail.trim().toLowerCase() : "";
      const isValidPrefEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawPrefEmail);
      const isSellerEmail = rawPrefEmail.includes("lucasdanieltrader") || rawPrefEmail.includes("lucasneres");
      const safePayerEmail = !isValidPrefEmail || isSellerEmail ? "paciente.consulta@mecura.com" : rawPrefEmail;
      const cleanOrigin = String(origin || "").split(",")[0].trim().replace(/\/+$/, "");
      const isHttps = cleanOrigin.startsWith("https://");
      const candidateWebhookBase = String(process.env.APP_URL || cleanOrigin).split(",")[0].trim().replace(/\/+$/, "");
      const validWebhookUrl = candidateWebhookBase.startsWith("https://") ? `${candidateWebhookBase}/api/webhook` : void 0;
      const prefMetadata = {
        patient_id: patientId || "",
        patient_name: payerName || "",
        patient_email: isValidPrefEmail ? rawPrefEmail : "",
        is_premium: resolvedIsPrem,
        plan: resolvedPlan,
        coupon_code: req.body.couponCode || "",
        coupon_id: req.body.couponId || "",
        affiliate_name: req.body.affiliateName || "",
        commission_percentage: Number(req.body.commissionPercentage || 0),
        via_link: Boolean(req.body.viaLink),
        original_price: Number(req.body.originalPrice || numPrice)
      };
      const result = await preference.create({
        body: {
          items: [{
            id: "consultation-" + Date.now(),
            title: title || "Consulta Mecura",
            quantity: Number(quantity) || 1,
            unit_price: numPrice,
            currency_id: "BRL"
          }],
          payer: {
            email: safePayerEmail,
            name: payerName || "Paciente"
          },
          external_reference: patientId || void 0,
          metadata: prefMetadata,
          ...isHttps ? {
            back_urls: {
              success: `${cleanOrigin}/dashboard?payment=success&plan=${encodeURIComponent(resolvedPlan)}`,
              failure: `${cleanOrigin}/checkout?payment=failed&plan=${encodeURIComponent(resolvedPlan)}`,
              pending: `${cleanOrigin}/dashboard?payment=pending&plan=${encodeURIComponent(resolvedPlan)}`
            },
            auto_return: "approved"
          } : {},
          notification_url: validWebhookUrl,
          statement_descriptor: "MECURA SAUDE"
        }
      });
      res.json({ id: result.id, init_point: result.init_point, sandbox_init_point: result.sandbox_init_point, plan: resolvedPlan });
    } catch (error) {
      console.error("Erro MP Preference:", error?.message || error);
      return res.status(500).json({
        error: "Falha ao criar prefer\xEAncia no Mercado Pago",
        message: error?.message || "Erro desconhecido"
      });
    }
  });
  app.get("/api/check-payment/:id", async (req, res) => {
    try {
      const mpInfo = await getMpClient();
      if (!mpInfo) {
        return res.status(500).json({ error: "Configura\xE7\xE3o do Mercado Pago ausente." });
      }
      const payment = new import_mercadopago.Payment(mpInfo.client);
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
      const resolvedPlan = plan === "complete" || plan === "premium" || plan === "psychologist" || plan === "basic" ? plan : isPremium ? "premium" : "basic";
      const resolvedIsPrem = isPremium || resolvedPlan === "premium" || resolvedPlan === "complete";
      const mpInfo = await getMpClient();
      if (!mpInfo) {
        return res.status(500).json({ error: "Configura\xE7\xE3o do Mercado Pago ausente no servidor." });
      }
      const cleanPrice = Math.round(Number(price) * 100) / 100;
      if (isNaN(cleanPrice) || cleanPrice <= 0) {
        return res.status(400).json({ error: "O valor da transa\xE7\xE3o deve ser maior que R$ 0,00." });
      }
      const rawInputEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
      const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawInputEmail);
      const isSellerEmail = rawInputEmail.includes("lucasdanieltrader") || rawInputEmail.includes("lucasneres");
      const safeEmail = !isValidEmail || isSellerEmail ? "paciente.consulta@mecura.com" : rawInputEmail;
      const cleanFirstName = typeof firstName === "string" && firstName.trim().length > 0 ? firstName.trim() : "Paciente";
      const cleanLastName = typeof lastName === "string" && lastName.trim().length > 0 ? lastName.trim() : "Mecura";
      console.log(`Tentando criar pagamento Pix: R$${cleanPrice} para ${safeEmail} (Plano: ${resolvedPlan})`);
      const payment = new import_mercadopago.Payment(mpInfo.client);
      const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
      const proto = String(req.headers["x-forwarded-proto"] || req.protocol || "https").split(",")[0].trim();
      const origin = String(req.headers.origin || (host ? `${proto}://${host}` : "") || process.env.APP_URL || "").split(",")[0].trim().replace(/\/+$/, "");
      const candidateWebhookBase = String(process.env.APP_URL || origin).split(",")[0].trim().replace(/\/+$/, "");
      const validWebhookUrl = candidateWebhookBase.startsWith("https://") ? `${candidateWebhookBase}/api/webhook` : void 0;
      const pixMetadata = {
        patient_id: patientId || "",
        patient_name: cleanFirstName,
        patient_email: isValidEmail ? rawInputEmail : "",
        is_premium: resolvedIsPrem,
        plan: resolvedPlan,
        coupon_code: req.body.couponCode || "",
        coupon_id: req.body.couponId || "",
        affiliate_name: req.body.affiliateName || "",
        commission_percentage: Number(req.body.commissionPercentage || 0),
        via_link: Boolean(req.body.viaLink),
        original_price: Number(req.body.originalPrice || cleanPrice)
      };
      let result;
      try {
        result = await payment.create({
          body: {
            transaction_amount: cleanPrice,
            description: title || "Consulta Mecura",
            payment_method_id: "pix",
            payer: {
              email: safeEmail,
              first_name: cleanFirstName,
              last_name: cleanLastName,
              identification: {
                type: "CPF",
                number: "00000000000"
              }
            },
            external_reference: patientId || void 0,
            metadata: pixMetadata,
            notification_url: validWebhookUrl
          }
        });
      } catch (firstErr) {
        console.warn("[MP PIX] Primeira tentativa falhou, tentando com dados de pagador padronizados:", firstErr?.message || firstErr);
        result = await payment.create({
          body: {
            transaction_amount: cleanPrice,
            description: title || "Consulta Mecura",
            payment_method_id: "pix",
            payer: {
              email: "paciente.consulta@mecura.com",
              first_name: "Paciente",
              last_name: "Mecura",
              identification: {
                type: "CPF",
                number: "00000000000"
              }
            },
            external_reference: patientId || void 0,
            metadata: pixMetadata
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
        qr_code_base64: result.point_of_interaction?.transaction_data?.qr_code_base64
      });
    } catch (error) {
      console.error("ERRO DETALHADO MERCADO PAGO:", error);
      const mpError = error.cause?.[0]?.description || error.message;
      res.status(500).json({
        error: "Erro ao gerar o Pix via Mercado Pago.",
        details: mpError
      });
    }
  });
  app.get("/api/payment-status/:id", async (req, res) => {
    try {
      const paymentId = req.params.id;
      try {
        const paySnap = await (0, import_lite.getDoc)((0, import_lite.doc)(db, "payments", String(paymentId)));
        if (paySnap.exists()) {
          const pData = paySnap.data();
          if (pData.status === "approved" || pData.status === "completed" || pData.type) {
            return res.json({
              status: "approved",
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
        return res.status(500).json({ error: "Mercado Pago n\xE3o configurado." });
      }
      const payment = new import_mercadopago.Payment(mpInfo.client);
      const result = await payment.get({ id: paymentId });
      const resolved = result ? resolvePaymentPlan(result) : null;
      if (result && (result.status === "approved" || result.status === "completed")) {
        processApprovedPayment(result).catch((e) => console.warn("Erro ao processar fila p\xF3s verifica\xE7\xE3o de status:", e));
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
    res.json({
      mp: process.env.MERCADO_PAGO_ACCESS_TOKEN || "MISSING",
      gemini: process.env.GEMINI_API_KEY ? "CONFIGURED" : "MISSING"
    });
  });
  function generateClinicalAnalysisFallback(promptText) {
    const isPain = /dor|inflama|coluna|lombar|muscular|artrite|fibromialgia/i.test(promptText);
    const isInsomnia = /sono|insônia|dormir|acordar/i.test(promptText);
    let primaryCondition = "Ansiedade Generalizada, Estresse Cr\xF4nico e Modula\xE7\xE3o do Humor";
    let importedProducts = [
      {
        name: "GreenBudz Calm Vibe Oil 6000mg",
        indication: "Ansiedade Generalizada, Estresse e Modula\xE7\xE3o do Humor",
        usage: "**10 gotas (25mg de CBD)** por via sublingual, de **12 em 12 horas** (pela manh\xE3 e ao entardecer)",
        notes: "Reter sob a l\xEDngua por 60 a 90 segundos antes de engolir para r\xE1pida absor\xE7\xE3o e maior biodisponibilidade."
      },
      {
        name: "Drops By GreenBudz Goma Beethoven THC",
        indication: "Conforto F\xEDsico, Al\xEDvio da Tens\xE3o Emocional e Equil\xEDbrio Sist\xEAmico",
        usage: "Mastigar **01 goma** ao entardecer para transi\xE7\xE3o e relaxamento.",
        notes: "Goma comest\xEDvel com libera\xE7\xE3o prolongada de 4 a 6 horas para relaxamento sustentado."
      },
      {
        name: "Flor In Natura Zoap (THCA) 14g",
        indication: "Resgate Inalat\xF3rio para Descompress\xE3o e Equil\xEDbrio Mental Imediato",
        usage: "Vaporizar **0,1g** a 180\xB0C em vaporizador t\xE9rmico medicinal nos momentos de tens\xE3o aguda.",
        notes: "Infloresc\xEAncia com THCA para a\xE7\xE3o de al\xEDvio r\xE1pido em 1 a 3 minutos sem combust\xE3o."
      },
      {
        name: "Hemp Oil Syringe Gelato 2ml (71,6% THCA)",
        indication: "Extra\xE7\xE3o Concentrada para Resgate \xC1lgico Agudo e Picos de Estresse Severo",
        usage: "Microdosagem em vaporizador de concentrados (180\xB0C-210\xB0C) em crises severas.",
        notes: "Ultra-concentrado com 71,6% de THCA para quebra imediata de crises agudas."
      }
    ];
    let nationalProducts = [
      {
        name: "\xD3LEO INTEGRAL PREDOMINANTE CBD 100mg/ml - Associa\xE7\xE3o Nacional",
        indication: "Controle de Ansiedade, Estresse Cr\xF4nico e Modula\xE7\xE3o do Humor",
        usage: "Tomar **05 a 10 gotas** de manh\xE3 e **05 gotas** \xE0 tarde.",
        notes: "01 Frasco de 30ml - Associa\xE7\xE3o Brasileira. Uso sublingual cont\xEDnuo com titula\xE7\xE3o progressiva."
      },
      {
        name: "Pomada Can\xE1bica Terap\xEAutica 500mg (50g) - Associa\xE7\xE3o Nacional",
        indication: "Al\xEDvio T\xF3pico de Tens\xF5es Musculares e Estresse Somatizado",
        usage: "Aplicar na regi\xE3o cervical, ombros ou peito **2 a 3 vezes ao dia**, massageando suavemente.",
        notes: "01 Pote 50g - Associa\xE7\xE3o Brasileira. A\xE7\xE3o perif\xE9rica direta em receptores cut\xE2neos CB2."
      },
      {
        name: "Flor in natura PREDOMINANTE THC (Para Vaporiza\xE7\xE3o) 15g - Associa\xE7\xE3o Nacional",
        indication: "Resgate Imediato para Crises de Tens\xE3o Aguda e Descompress\xE3o Mental",
        usage: "Vaporizar **0,1g a 0,15g** via vaporizador t\xE9rmico medicinal a 175\xB0C-185\xB0C.",
        notes: "Flores secas padronizadas de Associa\xE7\xE3o Brasileira. Resposta terap\xEAutica inalat\xF3ria em 1 a 3 minutos sem combust\xE3o."
      }
    ];
    if (isPain) {
      primaryCondition = "Dor Cr\xF4nica, Processos Inflamat\xF3rios e Tens\xE3o Muscular";
      importedProducts = [
        {
          name: "Flowermed Full Spectrum 1:1 THC + CBD",
          indication: "Analgesia Sist\xEAmica Cont\xEDnua e A\xE7\xE3o Neurop\xE1tica (\xD3leo Sublingual)",
          usage: "**05 a 08 gotas** por via sublingual, de **12 em 12 horas**",
          notes: "Propor\xE7\xE3o balanceada 1:1 com sinergia analg\xE9sica para al\xEDvio basal da dor cr\xF4nica."
        },
        {
          name: "Gummies D9 10 mg 30 un",
          indication: "Crises \xC1lgicas Noturnas e Relaxamento Muscular Profundo (Gomas Comest\xEDveis)",
          usage: "Mastigar **1 goma** ao final da tarde ou 1h antes de deitar.",
          notes: "Forma farmac\xEAutica oral pr\xE1tica com libera\xE7\xE3o prolongada de 4 a 6 horas para controle da dor."
        },
        {
          name: "Flor In Natura Superglue (THCA) 14g",
          indication: "Resgate Inalat\xF3rio Imediato para Picos de Dor e Espasmos (Flores 14g)",
          usage: "Vaporizar **0,1g a 0,2g** a 185\xB0C no momento da crise de dor.",
          notes: "Infloresc\xEAncia rica em THCA para a\xE7\xE3o analg\xE9sica imediata em 2 a 5 minutos sem combust\xE3o."
        },
        {
          name: "Hemp Oil Syringe Gelato 2ml (71,6% THCA)",
          indication: "Extra\xE7\xE3o Concentrada de Alt\xEDssima Pot\xEAncia para Picos Agudos de Dor Refrat\xE1ria (Seringa)",
          usage: "Microdosagem em vaporizador medicinal de concentrados nos momentos de dor severa.",
          notes: "Extra\xE7\xE3o pura com 71,6% de THCA para evitar idas ao pronto-socorro."
        }
      ];
      nationalProducts = [
        {
          name: "\xD3LEO INTEGRAL THC/CBD 100mg/ml - Associa\xE7\xE3o Nacional",
          indication: "Analgesia Cont\xEDnua, Modula\xE7\xE3o de Dores Neurop\xE1ticas e Inflamat\xF3rias",
          usage: "Tomar **05 a 08 gotas** de **12 em 12 horas** (sublingual).",
          notes: "01 Frasco de 30ml - Associa\xE7\xE3o Brasileira. Efeito entourage balanceado (1:1) de uso cont\xEDnuo."
        },
        {
          name: "Pomada Can\xE1bica Terap\xEAutica 500mg (50g) - Associa\xE7\xE3o Nacional",
          indication: "Al\xEDvio T\xF3pico Localizado para Articula\xE7\xF5es e M\xFAsculos Doloridos",
          usage: "Aplicar fina camada sobre a regi\xE3o afetada **2 a 3 vezes ao dia**, massageando suavemente.",
          notes: "01 Pote 50g - Associa\xE7\xE3o Brasileira. A\xE7\xE3o anti-inflamat\xF3ria t\xF3pica localizada sem seda\xE7\xE3o."
        },
        {
          name: "Flor in natura PREDOMINANTE THC (Para Vaporiza\xE7\xE3o) 15g - Associa\xE7\xE3o Nacional",
          indication: "Controle de Crises Agudas e Picos de Dor Intrat\xE1vel (Resgate Inalat\xF3rio)",
          usage: "Vaporizar **0,1g a 0,2g** via vaporizador t\xE9rmico medicinal a 180\xB0C nas crises \xE1lgicas.",
          notes: "01 Frasco de 15g - Associa\xE7\xE3o Brasileira. In\xEDcio de a\xE7\xE3o ultrarr\xE1pido (1 a 3 minutos) para resgate agudo."
        }
      ];
    } else if (isInsomnia) {
      primaryCondition = "Dist\xFArbios do Sono, Ins\xF4nia Cr\xF4nica e Fragmenta\xE7\xE3o Noturna";
      importedProducts = [
        {
          name: "Flowermed CBN 300 mg + CBD 900 mg",
          indication: "Indu\xE7\xE3o e Manuten\xE7\xE3o do Sono Reparador (\xD3leo Sublingual com CBN)",
          usage: "**06 a 08 gotas** por via sublingual, **30 a 45 minutos antes de deitar**",
          notes: "O Canabinol (CBN) \xE9 o fitocanabinoide de escolha para arquitetura do sono profundo."
        },
        {
          name: "CBN Sleep Gummies 30 un",
          indication: "Sono Prolongado e Preven\xE7\xE3o de Despertares Noturnos (Gomas Mastig\xE1veis)",
          usage: "Mastigar **01 goma** 45 minutos antes do repouso.",
          notes: "Gomas mastig\xE1veis de a\xE7\xE3o prolongada com fitocanabinoides sin\xE9rgicos (CBN/CBD)."
        },
        {
          name: "Flor In Natura Glitter Bomb (THCA) 14g",
          indication: "Resgate Inalat\xF3rio Noturno para Desligamento Mental e Ins\xF4nia Refrat\xE1ria",
          usage: "Vaporizar **0,1g** a 180\xB0C imediatamente antes de deitar.",
          notes: "Gen\xE9tica 70% \xCDndica rica em THCA, Mirceno e Linalol para indu\xE7\xE3o imediata do sono profundo."
        },
        {
          name: "Hemp Oil Gold Budder 5g (Vers\xE3o THCA)",
          indication: "Extra\xE7\xE3o Concentrada para Relaxamento F\xEDsico Noturno e Indu\xE7\xE3o do Sono",
          usage: "Microdosagem vaporizada 30 minutos antes do repouso nos dias de ins\xF4nia persistente.",
          notes: "Extra\xE7\xE3o cremosa concentrada rica em terpenos sedativos e THCA."
        }
      ];
      nationalProducts = [
        {
          name: "\xD3LEO INTEGRAL PREDOMINANTE THC 100mg/ml - Associa\xE7\xE3o Nacional",
          indication: "Indu\xE7\xE3o Fisiol\xF3gica e Estabiliza\xE7\xE3o dos Ciclos do Sono",
          usage: "Tomar **04 a 06 gotas** \xE0 noite 30 minutos antes de dormir.",
          notes: "01 Frasco de 30ml - Associa\xE7\xE3o Brasileira. Facilita o adormecer e modula o t\xF4nus de relaxamento."
        },
        {
          name: "Pomada Can\xE1bica Terap\xEAutica 500mg (50g) - Associa\xE7\xE3o Nacional",
          indication: "Al\xEDvio T\xF3pico e Relaxamento Muscular Noturno",
          usage: "Aplicar fina camada sobre ombros, nuca e peito antes do repouso.",
          notes: "01 Pote 50g - Associa\xE7\xE3o Brasileira. Modula\xE7\xE3o perif\xE9rica CB2 relaxante."
        },
        {
          name: "Flor in natura PREDOMINANTE THC (Para Vaporiza\xE7\xE3o) 15g - Associa\xE7\xE3o Nacional",
          indication: "Resgate Inalat\xF3rio Noturno para Ins\xF4nia Refrat\xE1ria e Desacelera\xE7\xE3o Mental",
          usage: "Vaporizar **0,1g** em vaporizador medicinal a 180\xB0C imediatamente antes de deitar.",
          notes: "Flores secas padronizadas de Associa\xE7\xE3o Brasileira. Indu\xE7\xE3o imediata do sono sem combust\xE3o."
        }
      ];
    }
    return `# Avalia\xE7\xE3o do Quadro Cl\xEDnico
O paciente apresenta manifesta\xE7\xE3o cl\xEDnica compat\xEDvel com quadro de **${primaryCondition}**. A avalia\xE7\xE3o dos dados anamn\xE9sicos indica necessidade de regula\xE7\xE3o homeost\xE1tica do t\xF4nus endocanabinoide, com foco no al\xEDvio sintom\xE1tico, melhora da qualidade de vida e restaura\xE7\xE3o do equil\xEDbrio neurofisiol\xF3gico.

# Racional Terap\xEAutico (Sistema Endocanabinoide)
O tratamento visa a estimula\xE7\xE3o e modula\xE7\xE3o alost\xE9rica dos receptores **CB1** e **CB2**, al\xE9m de agonismo indireto sobre receptores serotonin\xE9rgicos **5-HT1A** e canais **TRPV1**. 
- O **Canabidiol (CBD)** atua inibindo a recapta\xE7\xE3o de anandamida e a enzima FAAH, reduzindo a hiperexcitabilidade neuronal e mediadores pr\xF3-inflamat\xF3rios (IL-6, TNF-alfa).
- O **Tetrahidrocanabinol (THC)** em dosagens microdosadas e controladas potencializa o t\xF4nus analg\xE9sico e sinergia de sono.
- O **Efeito Comitiva (Entourage Effect)** obtido por f\xF3rmulas Full Spectrum otimiza a biodisponibilidade atrav\xE9s de terpenos sin\xE9rgicos (Mirceno, Linalol, Beta-cariofileno).

# Sugest\xF5es de Fitocanabinoides e Vias de Administra\xE7\xE3o
- **Op\xE7\xE3o Importada**: Produtos padronizados de alta pureza e formula\xE7\xE3o farmac\xEAutica do cat\xE1logo oficial.
- **Op\xE7\xE3o Nacional (Associa\xE7\xF5es Brasileiras)**: Formula\xE7\xF5es manipuladas acess\xEDveis (\xD3leos integrais concentrados, Pomadas t\xF3picas, Gomas e Flores *in natura* para vaporiza\xE7\xE3o).
- **Estrat\xE9gia de Titula\xE7\xE3o**: Princ\xEDpio *"Start Low, Go Slow"* \u2014 iniciar com dosagens basais e titular a cada 3 a 5 dias conforme tolerabilidade e desfecho cl\xEDnico.

# Evid\xEAncias Cient\xEDficas e Estudos Base
- **Estudos Cl\xEDnicos Controlados**: Ensaios cl\xEDnicos randomizados demonstram que canabinoides orais e inalat\xF3rios reduzem significativamente escalas de severidade de sintomas (HAM-A, VAS de dor e PSQI para qualidade do sono).
- **Consenso Internacional de Dosagem Canabinoide (2021)**: Suporta o uso de extratos padronizados e formula\xE7\xF5es associativas com acompanhamento m\xE9dico continuado.

# Precau\xE7\xF5es e Intera\xE7\xF5es Medicamentosas
- **Metabolismo Hep\xE1tico**: Monitorar poss\xEDveis intera\xE7\xF5es via citocromo P450 (**CYP3A4** e **CYP2C19**), especialmente se o paciente fizer uso concomitante de outros f\xE1rmacos de metaboliza\xE7\xE3o hep\xE1tica.
- **Reavalia\xE7\xE3o Peri\xF3dica**: Agendar consulta de retorno em **15 a 30 dias** para ajuste de dosagem e avalia\xE7\xE3o de resposta terap\xEAutica.

# **RESUMO DE PRESCRI\xC7\xC3O SUGERIDA**

### **OP\xC7\xD5ES IMPORTADAS (CAT\xC1LOGO OFICIAL)**
${importedProducts.map((p) => `**Medicamento**: **${p.name}**
**Indica\xE7\xE3o/Doen\xE7a**: **${p.indication}**
**Modo de Uso**: ${p.usage}
**Observa\xE7\xF5es**: ${p.notes}`).join("\n\n")}

### **OP\xC7\xD5ES NACIONAIS (ASSOCIA\xC7\xD5ES BRASILEIRAS)**
${nationalProducts.map((p) => `**Medicamento**: **${p.name}**
**Indica\xE7\xE3o/Doen\xE7a**: **${p.indication}**
**Modo de Uso**: ${p.usage}
**Observa\xE7\xF5es**: ${p.notes}`).join("\n\n")}

### **PLANO DE ENTRADA ACESS\xCDVEL (CUSTO REDUZIDO / ASSOCIA\xC7\xC3O INICIAL)**
- **Estrat\xE9gia de Acessibilidade**: Para pacientes com restri\xE7\xE3o or\xE7ament\xE1ria que n\xE3o tenham condi\xE7\xF5es de adquirir todos os itens no in\xEDcio, adotar o **Protocolo de Entrada Escalonado com Frasco \xDAnico de Associa\xE7\xE3o Nacional** (Alto rendimento: 45 a 60 dias por frasco).
- **Fase 1 (In\xEDcio Acess\xEDvel / Frasco Essencial)**: Prescrever **${nationalProducts[0]?.name || "\xD3LEO INTEGRAL PREDOMINANTE CBD 100mg/ml"}** (Associa\xE7\xE3o Brasileira).
  - *Posologia Econ\xF4mica*: Iniciar com **03 gotas pela manh\xE3 e 03 gotas \xE0 noite**, aumentando 01 gota a cada 05 dias at\xE9 atingir a dose de manuten\xE7\xE3o (rendimento prolongado do frasco).
- **Fase 2 (Evolu\xE7\xE3o Conforme Necessidade e Condi\xE7\xF5es Financeiras)**: Reavalia\xE7\xE3o cl\xEDnica em 30 a 45 dias. Caso o paciente atinja estabilidade satisfat\xF3ria, mant\xE9m-se a monoterapia econ\xF4mica. Havendo queixas residuais e viabilidade or\xE7ament\xE1ria futura, introduzir formula\xE7\xE3o t\xF3pica ou complementar.
`;
  }
  app.post("/api/admin-agronomic-ai", async (req, res) => {
    const { medicalReportText, prescriptionText, medicalReportFile, prescriptionFile, agronomistName, agronomistCrea, targetPlants } = req.body;
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
      return res.status(400).json({ error: "Gemini API key n\xE3o configurada. A funcionalidade de IA requer a chave no .env." });
    }
    try {
      const { GoogleGenAI: GoogleGenAI2 } = await import("@google/genai");
      const ai = new GoogleGenAI2({
        apiKey,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } }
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
   - NUNCA utilize rendimento inferior a 35 g/planta. Caso ${targetPlants} plantas excedam o suportado mesmo a 35 g/planta, fixe o rendimento em 35 g/planta e indique expressamente a reconciliação posológica necessária.` : "- Defina o rendimento realista entre 35 g e 150 g de flores secas/planta conforme experiência do paciente e estrutura residencial."}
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
- Cabeçalho formal com: Auto cultivo para finalidade medicinal / Parecer Técnico / Paciente / CPF / Consultor e Eng. Agr: ${agronomistName || "Wilian Dalenogare Pereira"} (${agronomistCrea || "CREA-BA Nº 052193520-2"}).
- Seções bem estruturadas e com redação original para este caso: Resumo Regulatório (RDC 335/2020, RDC 570/2021, Nota Técnica 37/2021 e GACP/OMS), Dimensionamento do Cultivo & Prescrições Médicas, Aritmética Fitoquímica Completa + Quadro-Resumo, Nota Técnica Científica (obrigatória se rendimento < 100 g/planta), Designer de Cultivo (3 ciclos exatos + opção plantas-mãe/clones vs. sementes), Cultivares Indicados (alinhados à patologia do paciente), Observação Técnica e bloco de assinaturas (Eng. Agr. ${agronomistName || "Wilian Dalenogare Pereira"} — ${agronomistCrea || "CREA-BA Nº 052193520-2"} — Luis Eduardo Magalhães – BA, e Paciente).

GERAÇÃO:
Retorne APENAS o código HTML válido, SEM blocos markdown (\`\`\`html). Verifique cada multiplicação e divisão antes de finalizar para que nenhuma conta divirja.`;
      const contents = [systemPrompt];
      if (medicalReportText) contents.push(`LAUDO M\xC9DICO (Texto):
${medicalReportText}`);
      if (medicalReportFile) {
        contents.push({
          inlineData: { data: medicalReportFile.data.split(",")[1], mimeType: medicalReportFile.mimeType }
        });
      }
      if (prescriptionText) contents.push(`RECEITA M\xC9DICA (Texto):
${prescriptionText}`);
      if (prescriptionFile) {
        contents.push({
          inlineData: { data: prescriptionFile.data.split(",")[1], mimeType: prescriptionFile.mimeType }
        });
      }
      const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents
      });
      if (response.text) {
        return res.json({ markdown: response.text });
      }
    } catch (error) {
      console.error("Erro na API Gemini Agron\xF4mico:", error.message);
      let errMsg = error.message || "Falha desconhecida";
      if (errMsg.includes("leaked")) errMsg = "Sua chave de API do Gemini foi revogada pelo Google (leaked). Por favor, gere uma nova chave no Google AI Studio e atualize nas configura\xE7\xF5es.";
      else if (errMsg.includes("not found")) errMsg = "O modelo de IA configurado n\xE3o est\xE1 dispon\xEDvel. Tente atualizar a p\xE1gina.";
      return res.status(500).json({ error: errMsg });
    }
  });
  app.post("/api/admin-catalog-ai", async (req, res) => {
    const { prompt, currentCatalog, file } = req.body;
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
      return res.status(400).json({ error: "Gemini API key n\xE3o configurada. A funcionalidade de IA requer a chave no .env." });
    }
    try {
      const { GoogleGenAI: GoogleGenAI2 } = await import("@google/genai");
      const ai = new GoogleGenAI2({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build"
          }
        }
      });
      const systemPrompt = `Voc\xEA \xE9 um assistente de IA gerenciador de cat\xE1logo farmac\xEAutico e de medicamentos.
Voc\xEA vai receber:
1. O Cat\xE1logo Atual (lista de categorias e produtos)
2. O Pedido do usu\xE1rio, que pode incluir um arquivo (PDF, imagem, CSV) contendo os dados.

Seu objetivo \xE9 analisar as instru\xE7\xF5es e retornar estritamente um objeto JSON com as a\xE7\xF5es que devem ser executadas.
N\xE3o retorne Markdown ou texto explicativo, APENAS O JSON V\xC1LIDO.

O JSON deve ter esta estrutura:
{
  "message": "Uma mensagem curta de resumo para mostrar ao usu\xE1rio do que voc\xEA fez.",
  "actions": [
    {
      "type": "add",
      "categoryId": "ID_DA_CATEGORIA_PARA_ADICIONAR",
      "product": { "name": "Nome", "manufacturer": "Fabricante", "priceBRL": 150, "indications": "Ansiedade", "description": "...", "type": "\xD3leo" }
    },
    {
      "type": "update",
      "categoryId": "ID_DA_CATEGORIA_ATUAL",
      "originalName": "Nome Exato Do Produto Existente",
      "updates": { "priceBRL": 200, "indications": "Nova indica\xE7\xE3o" }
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
- Para adicionar novos medicamentos, extraia do arquivo ou texto as informa\xE7\xF5es de nome, fabricante, tipo (\xD3leo, Goma, Flor), descri\xE7\xE3o, valor em R$ (priceBRL) e patologias (indications).
- Tente inferir a categoria (categoryId) mais apropriada com base nas indica\xE7\xF5es ou no tipo.`;
      const contents = [];
      contents.push(systemPrompt);
      contents.push(`Cat\xE1logo Atual:
${JSON.stringify(currentCatalog, null, 2)}`);
      if (prompt) {
        contents.push(`Pedido do Usu\xE1rio e Texto de Origem:
${prompt}`);
      }
      if (file) {
        contents.push({
          inlineData: {
            data: file.data.split(",")[1],
            mimeType: file.mimeType
          }
        });
      }
      const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents,
        config: {
          responseMimeType: "application/json"
        }
      });
      if (response.text) {
        return res.json(JSON.parse(response.text));
      }
    } catch (error) {
      console.error("Erro na API Gemini de Cat\xE1logo:", error.message);
      let errMsg = error.message || "Falha desconhecida";
      if (errMsg.includes("leaked")) errMsg = "Sua chave de API do Gemini foi revogada pelo Google (leaked). Por favor, gere uma nova chave no Google AI Studio e atualize nas configura\xE7\xF5es.";
      return res.status(500).json({ error: errMsg });
    }
  });
  app.post("/api/analyze-clinical", async (req, res) => {
    const { prompt } = req.body;
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey !== "MY_GEMINI_API_KEY") {
      try {
        const { GoogleGenAI } = await Promise.resolve().then(() => __toESM(require("@google/genai")));
        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: {
            headers: {
              "User-Agent": "aistudio-build"
            }
          }
        });
        const response = await ai.models.generateContent({
          model: "gemini-3.8-flash",
          contents: prompt
        });
        if (response.text) {
          return res.json({ text: response.text });
        }
      } catch (error) {
        console.warn("Aviso na chamada da API Gemini, aplicando motor cl\xEDnico local:", error?.message || error);
        return res.json({ text: null, fallback: true, error: error?.message });
      }
    }
    return res.json({ text: null, fallback: true });
  });
  app.post("/api/send-admin-push", async (req, res) => {
    const { title, body, url } = req.body;
    try {
      const usersRef = (0, import_lite.collection)(db, "users");
      const q = (0, import_lite.query)(usersRef, (0, import_lite.where)("role", "==", "admin"));
      const querySnapshot = await (0, import_lite.getDocs)(q);
      const promises = [];
      querySnapshot.forEach((docSnap) => {
        const userData = docSnap.data();
        if (userData.pushSubscription) {
          promises.push(import_web_push.default.sendNotification(userData.pushSubscription, JSON.stringify({ title, body, url }), { urgency: "high", TTL: 86400 }).catch((e) => console.error("Admin push error", e)));
        }
      });
      if (promises.length === 0) {
        const allUsersSnapshot = await (0, import_lite.getDocs)(usersRef);
        allUsersSnapshot.forEach((docSnap) => {
          const uData = docSnap.data();
          if (uData.pushSubscription) {
            promises.push(import_web_push.default.sendNotification(uData.pushSubscription, JSON.stringify({ title, body, url }), { urgency: "high", TTL: 86400 }).catch((e) => console.error("Admin push error", e)));
          }
        });
      }
      await Promise.all(promises);
      res.json({ success: true, count: promises.length });
    } catch (error) {
      console.error("Error sending admin push:", error);
      res.status(500).json({ error: "Failed" });
    }
  });
  app.get("/api/debug-users", async (req, res) => {
    try {
      const usersRef = (0, import_lite.collection)(db, "users");
      const snapshot = await (0, import_lite.getDocs)(usersRef);
      const users = [];
      snapshot.forEach((docSnap) => users.push({ id: docSnap.id, ...docSnap.data() }));
      res.json(users);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });
  app.post("/api/webhook", async (req, res) => {
    const { action, data, type } = req.body;
    console.log("Notifica\xE7\xE3o Mercado Pago recebida:", { action, type, data, query: req.query });
    try {
      const paymentId = data?.id || req.body?.id || req.query?.id || req.query?.["data.id"];
      if (paymentId) {
        console.log(`[WEBHOOK MP] Processando pagamento ID: ${paymentId}`);
        const mpInfo = await getMpClient();
        if (mpInfo) {
          const paymentSdk = new import_mercadopago.Payment(mpInfo.client);
          const payment = await paymentSdk.get({ id: String(paymentId) });
          if (payment && (payment.status === "approved" || payment.status === "completed")) {
            await processApprovedPayment(payment);
          }
        }
      }
      res.status(200).send("OK");
    } catch (error) {
      console.error("Erro no processamento do Webhook:", error);
      res.status(200).send("OK");
    }
  });
  const isDevTsx = process.env.NODE_ENV !== "production" && process.argv.some((arg) => arg.endsWith("server.ts"));
  if (isDevTsx) {
    import("vite").then(async ({ createServer: createViteServer }) => {
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa"
      });
      app.use(vite.middlewares);
      const numericPort = Number(PORT);
      app.listen(numericPort || 3e3, "0.0.0.0", () => {
        console.log(`Dev server running on http://localhost:${numericPort || 3e3}`);
      });
    });
  } else {
    const baseDir = typeof __dirname !== "undefined" ? __dirname : process.cwd();
    const candidateDistDirs = [
      import_node_path.default.join(process.cwd(), "dist"),
      import_node_path.default.join(baseDir, "dist"),
      import_node_path.default.join(process.cwd(), "prod_bundle"),
      import_node_path.default.join(baseDir, "prod_bundle"),
      import_node_path.default.join(baseDir, "..", "prod_bundle"),
      baseDir,
      process.cwd()
    ];
    const isCompiledHtmlDir = (dir) => {
      const idxPath = import_node_path.default.join(dir, "index.html");
      if (!import_node_fs.default.existsSync(idxPath)) return false;
      try {
        const html = import_node_fs.default.readFileSync(idxPath, "utf-8");
        return !html.includes("/src/main.tsx");
      } catch {
        return false;
      }
    };
    const uniqueStaticDirs = Array.from(/* @__PURE__ */ new Set([
      import_node_path.default.join(process.cwd(), "dist"),
      import_node_path.default.join(baseDir, "dist"),
      import_node_path.default.join(process.cwd(), "prod_bundle"),
      import_node_path.default.join(baseDir, "prod_bundle")
    ]));
    uniqueStaticDirs.forEach((dir) => {
      app.use(import_express.default.static(dir, { index: false }));
    });
    const candidatePublicDirs = [
      import_node_path.default.join(process.cwd(), "public"),
      import_node_path.default.join(baseDir, "public"),
      import_node_path.default.join(baseDir, "..", "public")
    ];
    const publicPath = candidatePublicDirs.find((dir) => import_node_fs.default.existsSync(dir));
    if (publicPath) {
      app.use(import_express.default.static(publicPath, { index: false }));
    }
    app.get("*", (req, res) => {
      const activeDistDir = candidateDistDirs.find(isCompiledHtmlDir);
      if (activeDistDir) {
        return res.sendFile(import_node_path.default.join(activeDistDir, "index.html"));
      }
      res.status(200).send("<!DOCTYPE html><html><head><meta charset='utf-8'><title>Mecura</title></head><body style='background:#070A0E;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0'>Mecura Med API Online</body></html>");
    });
    const listenPort = /^\d+$/.test(String(PORT)) ? Number(PORT) : PORT;
    app.listen(listenPort, () => {
      console.log(`Production server running on port/socket ${listenPort}`);
    });
  }
}
startServer();
var server_default = app;
