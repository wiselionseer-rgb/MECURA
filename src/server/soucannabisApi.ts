import type { Express, Request, Response } from "express";
import {
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
  type Firestore
} from "firebase/firestore/lite";

const DEFAULT_SOUCANNABIS_BASE = "https://kunk-api-associados-production.up.railway.app";
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB per file per Sou Cannabis API spec

const REQUIRED_TEXT_FIELDS = [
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

const REQUIRED_PATIENT_FIELDS = [
  "name_associate",
  "lastname_associate",
  "cpf_associate",
  "rg_associate",
  "birthday_associate"
] as const;

const ALLOWED_FILE_KEYS_SELF = new Set([
  "identity",
  "proof_of_address",
  "prescription",
  "imported_prescription",
  "report_indication",
  "report_evolution",
  "anvisa"
]);

const ALLOWED_FILE_KEYS_PATIENT = new Set([
  "identity",
  "proof_of_address",
  "patient_identity",
  "prescription",
  "imported_prescription",
  "report_indication",
  "report_evolution",
  "anvisa"
]);

interface CachedToken {
  accessToken: string;
  expiresAt: number;
  scopes: string[];
}

interface IncomingFilePayload {
  name?: string;
  type?: string;
  data?: string; // base64 or data URL
}

function getSafeApiBase(): string {
  const raw = (process.env.SOUCANNABIS_API_BASE || DEFAULT_SOUCANNABIS_BASE).trim().replace(/\/+$/, "");
  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.toLowerCase();
    const isPrivateHost =
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host);
    if (parsed.protocol !== "https:" || isPrivateHost) {
      return DEFAULT_SOUCANNABIS_BASE;
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch {
    return DEFAULT_SOUCANNABIS_BASE;
  }
}

function getCredentials() {
  const clientId = (process.env.SOUCANNABIS_CLIENT_ID || "").trim();
  const clientSecret = (process.env.SOUCANNABIS_CLIENT_SECRET || "").trim();
  return {
    clientId,
    clientSecret,
    configured: Boolean(clientId && clientSecret)
  };
}

function detectAllowedMimeFromMagicBytes(buf: Buffer): { mime: string; ext: string } | null {
  if (buf.length < 4) return null;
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
}

function sanitizeFilename(rawName: string | undefined, fallbackBase: string, ext: string): string {
  const base = (rawName || `${fallbackBase}${ext}`).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
  if (!base.toLowerCase().endsWith(ext)) {
    return `${base.replace(/\.[^.]+$/, "")}${ext}`;
  }
  return base;
}

function sanitizeHttpsUrl(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  try {
    const u = new URL(trimmed);
    if (u.protocol === "https:") return u.toString();
    return "";
  } catch {
    return "";
  }
}

export function registerSouCannabisRoutes(app: Express, db: Firestore) {
  let tokenCache: CachedToken | null = null;

  async function getAccessToken(forceRefresh = false): Promise<CachedToken> {
    const { clientId, clientSecret, configured } = getCredentials();
    if (!configured) {
      const err: any = new Error(
        "Credenciais da Sou Cannabis não configuradas no servidor (SOUCANNABIS_CLIENT_ID e SOUCANNABIS_CLIENT_SECRET)."
      );
      err.statusCode = 503;
      err.code = "not_configured";
      throw err;
    }

    const now = Date.now();
    if (!forceRefresh && tokenCache && tokenCache.expiresAt > now + 60_000) {
      return tokenCache;
    }

    const base = getSafeApiBase();
    const authRes = await fetch(`${base}/api/external/auth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        grant_type: "client_credentials",
        client_id: clientId,
        client_secret: clientSecret
      })
    });

    const data: any = await authRes.json().catch(() => ({}));
    if (!authRes.ok || !data?.access_token) {
      tokenCache = null;
      const err: any = new Error(
        data?.message || data?.error || `Falha ao autenticar na Sou Cannabis (HTTP ${authRes.status}).`
      );
      err.statusCode = authRes.status === 401 || authRes.status === 403 ? authRes.status : 502;
      err.code = "auth_failed";
      throw err;
    }

    const expiresInSec = Math.max(120, Number(data.expires_in) || 3600);
    const scopes = Array.isArray(data.scopes)
      ? data.scopes.map(String)
      : typeof data.scope === "string"
      ? data.scope.split(/\s+/).filter(Boolean)
      : [];

    tokenCache = {
      accessToken: String(data.access_token),
      expiresAt: now + expiresInSec * 1000,
      scopes
    };
    return tokenCache;
  }

  async function souFetch(pathname: string, init: RequestInit): Promise<globalThis.Response> {
    const base = getSafeApiBase();
    let token = await getAccessToken(false);

    const doRequest = (bearer: string) =>
      fetch(`${base}${pathname}`, {
        ...init,
        headers: {
          ...(init.headers || {}),
          Authorization: `Bearer ${bearer}`
        }
      });

    let res = await doRequest(token.accessToken);
    if (res.status === 401) {
      token = await getAccessToken(true);
      res = await doRequest(token.accessToken);
    }
    return res;
  }

  // 1. Connection configuration status (never returns secrets)
  app.get("/api/soucannabis/status", (_req: Request, res: Response) => {
    const { configured } = getCredentials();
    res.json({
      success: true,
      configured,
      apiBase: getSafeApiBase(),
      tokenCached: Boolean(tokenCache && tokenCache.expiresAt > Date.now() + 30_000),
      scopes: tokenCache?.scopes || []
    });
  });

  // 2. Test OAuth client_credentials connection (never returns raw token)
  app.post("/api/soucannabis/test-auth", async (_req: Request, res: Response) => {
    try {
      const token = await getAccessToken(true);
      res.json({
        success: true,
        connected: true,
        apiBase: getSafeApiBase(),
        scopes: token.scopes,
        expiresAt: new Date(token.expiresAt).toISOString()
      });
    } catch (err: any) {
      res.status(err?.statusCode || 502).json({
        success: false,
        connected: false,
        code: err?.code || "auth_failed",
        message: err?.message || "Não foi possível autenticar na API da Sou Cannabis."
      });
    }
  });

  // 3. List associates saved in Mecura's Firestore (since Sou Cannabis has no list route)
  app.get("/api/soucannabis/associates", async (req: Request, res: Response) => {
    try {
      const mecuraPatientId = typeof req.query.mecuraPatientId === "string" ? req.query.mecuraPatientId.trim() : "";
      const colRef = collection(db, "soucannabis_associates");
      const snap = mecuraPatientId
        ? await getDocs(query(colRef, where("mecuraPatientId", "==", mecuraPatientId)))
        : await getDocs(colRef);

      const associates = snap.docs
        .map((d) => ({ docId: d.id, ...d.data() }))
        .sort((a: any, b: any) => {
          const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return tb - ta;
        });

      res.json({ success: true, associates });
    } catch (err: any) {
      console.error("[SOUCANNABIS] Erro ao listar associados salvos:", err);
      res.status(500).json({
        success: false,
        message: "Erro ao carregar lista local de associados Sou Cannabis."
      });
    }
  });

  // 4. Create associate (himself OR responsible for patient)
  app.post("/api/soucannabis/associates", async (req: Request, res: Response) => {
    try {
      const body = req.body || {};
      const isPatientMode = body.mode === "patient" || body.responsable_type === "another" || body.responsable_type === "pet";
      const fields = (body.fields && typeof body.fields === "object") ? body.fields : body;
      const filesMap = (body.files && typeof body.files === "object") ? body.files : {};
      const mecuraPatientId = typeof body.mecuraPatientId === "string" ? body.mecuraPatientId.trim() : "";

      const missingErrors: Array<{ field: string; message: string }> = [];
      const formData = new FormData();

      // Strictly allowlist the 16 required fields
      for (const fieldKey of REQUIRED_TEXT_FIELDS) {
        const val = typeof fields[fieldKey] === "string" ? fields[fieldKey].trim() : "";
        if (!val) {
          missingErrors.push({ field: fieldKey, message: "obrigatório" });
        } else {
          formData.append(fieldKey, val);
        }
      }

      // Optional responsable_type
      const rawRespType = typeof fields.responsable_type === "string" ? fields.responsable_type.trim() : "";
      if (isPatientMode) {
        const respType = rawRespType === "pet" ? "pet" : "another";
        formData.append("responsable_type", respType);

        // Validate patient object
        const patientObj = body.patient && typeof body.patient === "object" ? body.patient : null;
        if (!patientObj) {
          missingErrors.push({ field: "patient", message: "dados do paciente obrigatórios" });
        } else {
          const cleanPatient: Record<string, string> = {};
          for (const pKey of REQUIRED_PATIENT_FIELDS) {
            const pVal = typeof patientObj[pKey] === "string" ? patientObj[pKey].trim() : "";
            if (!pVal) {
              missingErrors.push({ field: `patient.${pKey}`, message: "obrigatório" });
            } else {
              cleanPatient[pKey] = pVal;
            }
          }
          if (Object.keys(cleanPatient).length === REQUIRED_PATIENT_FIELDS.length) {
            formData.append("patient", JSON.stringify(cleanPatient));
          }
        }
      } else if (rawRespType === "himself") {
        formData.append("responsable_type", "himself");
      }

      // Validate required & optional files
      const allowedKeys = isPatientMode ? ALLOWED_FILE_KEYS_PATIENT : ALLOWED_FILE_KEYS_SELF;
      const requiredFiles = isPatientMode
        ? ["identity", "proof_of_address", "patient_identity"]
        : ["identity", "proof_of_address"];

      for (const reqFile of requiredFiles) {
        const f: IncomingFilePayload | undefined = filesMap[reqFile];
        if (!f || !f.data) {
          missingErrors.push({ field: reqFile, message: "arquivo obrigatório" });
        }
      }

      if (missingErrors.length > 0) {
        return res.status(400).json({
          success: false,
          code: "validation_error",
          message: "Campos ou documentos obrigatórios ausentes.",
          errors: missingErrors
        });
      }

      // Decode & validate magic bytes + 10 MB limit for every provided file
      for (const [key, rawFile] of Object.entries(filesMap)) {
        if (!allowedKeys.has(key)) continue;
        const filePayload = rawFile as IncomingFilePayload | null | undefined;
        if (!filePayload || !filePayload.data) continue;

        const base64Str = filePayload.data.includes(";base64,")
          ? filePayload.data.split(";base64,")[1]
          : filePayload.data;

        const buffer = Buffer.from(base64Str, "base64");
        if (buffer.length === 0) {
          return res.status(400).json({
            success: false,
            code: "validation_error",
            message: `O arquivo '${key}' está vazio.`
          });
        }
        if (buffer.length > MAX_FILE_BYTES) {
          return res.status(413).json({
            success: false,
            code: "file_too_large",
            message: `O arquivo '${key}' excede o limite de 10 MB.`
          });
        }

        const detected = detectAllowedMimeFromMagicBytes(buffer);
        if (!detected) {
          return res.status(415).json({
            success: false,
            code: "unsupported_media_type",
            message: `O arquivo '${key}' precisa ser JPG, PNG, GIF ou PDF válido.`
          });
        }

        const safeName = sanitizeFilename(filePayload.name, key, detected.ext);
        const blob = new Blob([buffer], { type: detected.mime });
        formData.append(key, blob, safeName);
      }

      const targetPath = isPatientMode
        ? "/api/external/associates/patient"
        : "/api/external/associates";

      const apiRes = await souFetch(targetPath, {
        method: "POST",
        body: formData
      });

      const apiData: any = await apiRes.json().catch(() => ({}));
      if (!apiRes.ok) {
        return res.status(apiRes.status).json({
          success: false,
          code: apiData?.code || "api_error",
          message: apiData?.message || `Erro retornado pela Sou Cannabis (HTTP ${apiRes.status}).`,
          errors: Array.isArray(apiData?.errors) ? apiData.errors : undefined
        });
      }

      const associateId = apiData?.associate?.id;
      const signingLink = sanitizeHttpsUrl(apiData?.term?.signing_link || apiData?.associate?.contract);
      const nowIso = new Date().toISOString();

      const savedRecord = {
        id: associateId,
        associateId: String(associateId),
        mode: isPatientMode ? "patient" : "self",
        signed: false,
        signingLink,
        submissionStatus: apiData?.term?.submission_status || "sent",
        associate: apiData?.associate || null,
        patient: apiData?.patient || null,
        documents: Array.isArray(apiData?.documents) ? apiData.documents : [],
        mecuraPatientId: mecuraPatientId || "",
        createdAt: nowIso,
        updatedAt: nowIso,
        lastCheckedAt: nowIso
      };

      if (associateId !== undefined && associateId !== null) {
        try {
          await setDoc(doc(db, "soucannabis_associates", String(associateId)), savedRecord, { merge: true });
          if (mecuraPatientId) {
            await setDoc(
              doc(db, "users", mecuraPatientId),
              {
                soucannabisAssociate: {
                  id: associateId,
                  mode: savedRecord.mode,
                  signed: false,
                  signingLink,
                  createdAt: nowIso,
                  updatedAt: nowIso
                }
              },
              { merge: true }
            ).catch(() => {});
          }
        } catch (dbErr) {
          console.warn("[SOUCANNABIS] Associado criado na API, falha ao salvar espelho no Firestore:", dbErr);
        }
      }

      return res.status(201).json({
        success: true,
        record: savedRecord,
        ...apiData
      });
    } catch (err: any) {
      console.error("[SOUCANNABIS] Erro ao cadastrar associado:", err);
      return res.status(err?.statusCode || 500).json({
        success: false,
        code: err?.code || "internal_error",
        message: err?.message || "Erro interno ao cadastrar associado na Sou Cannabis."
      });
    }
  });

  // 5. Consult associate status (signed: true/false)
  app.get("/api/soucannabis/associates/:id", async (req: Request, res: Response) => {
    const idParam = String(req.params.id || "").trim();
    if (!/^\d+$/.test(idParam)) {
      return res.status(400).json({
        success: false,
        code: "validation_error",
        message: "ID do associado deve ser numérico."
      });
    }

    try {
      const apiRes = await souFetch(`/api/external/associates/${idParam}`, {
        method: "GET",
        headers: { Accept: "application/json" }
      });

      const apiData: any = await apiRes.json().catch(() => ({}));
      if (!apiRes.ok) {
        return res.status(apiRes.status).json({
          success: false,
          code: apiData?.code || "api_error",
          message: apiData?.message || `Erro ao consultar associado (HTTP ${apiRes.status}).`
        });
      }

      const nowIso = new Date().toISOString();
      const signingLink = sanitizeHttpsUrl(apiData?.associate?.contract);
      const signed = Boolean(apiData?.signed);

      let existingData: any = null;
      try {
        const snap = await getDoc(doc(db, "soucannabis_associates", idParam));
        if (snap.exists()) existingData = snap.data();
      } catch {
        // ignore read error
      }

      const updatedRecord = {
        ...(existingData || {}),
        id: Number(idParam),
        associateId: idParam,
        signed,
        signingLink: signingLink || existingData?.signingLink || "",
        associate: apiData?.associate || existingData?.associate || null,
        patient: apiData?.patient !== undefined ? apiData.patient : (existingData?.patient || null),
        documents: Array.isArray(apiData?.documents) ? apiData.documents : (existingData?.documents || []),
        updatedAt: nowIso,
        lastCheckedAt: nowIso,
        createdAt: existingData?.createdAt || nowIso
      };

      try {
        await setDoc(doc(db, "soucannabis_associates", idParam), updatedRecord, { merge: true });
        if (updatedRecord.mecuraPatientId) {
          await setDoc(
            doc(db, "users", updatedRecord.mecuraPatientId),
            {
              soucannabisAssociate: {
                id: Number(idParam),
                mode: updatedRecord.mode || (updatedRecord.patient ? "patient" : "self"),
                signed,
                signingLink: updatedRecord.signingLink,
                createdAt: updatedRecord.createdAt,
                updatedAt: nowIso
              }
            },
            { merge: true }
          ).catch(() => {});
        }
      } catch (dbErr) {
        console.warn("[SOUCANNABIS] Erro ao atualizar espelho no Firestore:", dbErr);
      }

      return res.json({
        success: true,
        record: updatedRecord,
        ...apiData
      });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({
        success: false,
        code: err?.code || "internal_error",
        message: err?.message || "Erro ao consultar associado na Sou Cannabis."
      });
    }
  });

  // 6. Delete associate (only if created by our app & has no active order/service)
  app.delete("/api/soucannabis/associates/:id", async (req: Request, res: Response) => {
    const idParam = String(req.params.id || "").trim();
    if (!/^\d+$/.test(idParam)) {
      return res.status(400).json({
        success: false,
        code: "validation_error",
        message: "ID do associado deve ser numérico."
      });
    }

    try {
      const apiRes = await souFetch(`/api/external/associates/${idParam}`, {
        method: "DELETE",
        headers: { Accept: "application/json" }
      });

      const apiData: any = await apiRes.json().catch(() => ({}));
      if (!apiRes.ok) {
        return res.status(apiRes.status).json({
          success: false,
          code: apiData?.code || "api_error",
          message:
            apiData?.code === "associate_in_use"
              ? "Este associado já possui pedido ou serviço ativo na Sou Cannabis e não pode ser removido."
              : apiData?.message || `Erro ao excluir associado (HTTP ${apiRes.status}).`
        });
      }

      try {
        const snap = await getDoc(doc(db, "soucannabis_associates", idParam));
        const linkedPatientId = snap.exists() ? snap.data()?.mecuraPatientId : "";
        await deleteDoc(doc(db, "soucannabis_associates", idParam));
        if (linkedPatientId) {
          await setDoc(
            doc(db, "users", linkedPatientId),
            { soucannabisAssociate: null },
            { merge: true }
          ).catch(() => {});
        }
      } catch (dbErr) {
        console.warn("[SOUCANNABIS] Associado removido na API, falha ao limpar Firestore:", dbErr);
      }

      return res.json({
        success: true,
        ...apiData
      });
    } catch (err: any) {
      return res.status(err?.statusCode || 500).json({
        success: false,
        code: err?.code || "internal_error",
        message: err?.message || "Erro ao excluir associado na Sou Cannabis."
      });
    }
  });
}
