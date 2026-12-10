import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express from 'express';
import type { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  buildEnquiryAcknowledgementMessage,
  formatEnquiryReferenceId,
  normalizeWhatsAppDigits,
} from './src/utils/acknowledgement.ts';

interface FirebaseConfigFile {
  projectId?: string;
}

interface VerifiedFirebaseUser {
  uid: string;
  email?: string;
}

interface AckCacheEntry {
  status: 'sent' | 'not_configured';
  messageId?: string;
  referenceId: string;
  createdAt: number;
}

const PORT = 3000;
const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

// Load Firebase projectId from local config (read-only public identifier)
let firebaseProjectId = process.env.FIREBASE_PROJECT_ID || '';
try {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as FirebaseConfigFile;
    if (parsed.projectId) {
      firebaseProjectId = parsed.projectId;
    }
  }
} catch {
  // Keep env fallback if config file is unavailable
}

// Cache Google public X.509 certificates for Firebase ID token verification
let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (Object.keys(cachedCerts).length > 0 && now < certsExpiresAt) {
    return cachedCerts;
  }

  const response = await fetch(FIREBASE_CERTS_URL);
  if (!response.ok) {
    throw new Error('Unable to fetch Firebase verification certificates.');
  }

  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSeconds = maxAgeMatch ? parseInt(maxAgeMatch[1], 10) : 3600;

  cachedCerts = (await response.json()) as Record<string, string>;
  certsExpiresAt = now + Math.max(60, maxAgeSeconds) * 1000;
  return cachedCerts;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const json = Buffer.from(padded, 'base64').toString('utf8');
  return JSON.parse(json) as T;
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseUser | null> {
  if (!firebaseProjectId || !idToken) return null;

  const parts = idToken.split('.');
  if (parts.length !== 3) return null;

  const [headerSeg, payloadSeg, sigSeg] = parts;
  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
  };

  try {
    header = decodeBase64UrlJson(headerSeg);
    payload = decodeBase64UrlJson(payloadSeg);
  } catch {
    return null;
  }

  if (header.alg !== 'RS256' || !header.kid) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== firebaseProjectId) return null;
  if (payload.iss !== `https://securetoken.google.com/${firebaseProjectId}`) return null;
  if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128) return null;
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;

  const certs = await getFirebasePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) return null;

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerSeg}.${payloadSeg}`);
  verifier.end();

  const signatureBuf = Buffer.from(sigSeg.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  const isValid = verifier.verify(certPem, signatureBuf);
  if (!isValid) return null;

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : undefined,
  };
}

// Bounded in-memory idempotency & rate-limit stores (prevent duplicate sends & abuse)
const processedEnquiries = new Map<string, AckCacheEntry>();
const recentFingerprints = new Map<string, { enquiryId: string; expiresAt: number }>();
const userRateLimits = new Map<string, { count: number; windowEnd: number }>();

const FINGERPRINT_TTL_MS = 10 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 5;

function pruneCaches() {
  const now = Date.now();
  if (processedEnquiries.size > 1000) {
    for (const [key, val] of processedEnquiries) {
      if (now - val.createdAt > 24 * 60 * 60 * 1000) {
        processedEnquiries.delete(key);
      }
    }
  }
  for (const [key, val] of recentFingerprints) {
    if (now > val.expiresAt) {
      recentFingerprints.delete(key);
    }
  }
  for (const [key, val] of userRateLimits) {
    if (now > val.windowEnd) {
      userRateLimits.delete(key);
    }
  }
}

function checkUserRateLimit(uid: string): boolean {
  const now = Date.now();
  const existing = userRateLimits.get(uid);
  if (!existing || now > existing.windowEnd) {
    userRateLimits.set(uid, { count: 1, windowEnd: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    return false;
  }
  existing.count += 1;
  return true;
}

async function sendViaWhatsAppBusinessApi(params: {
  toDigits: string;
  clientName: string;
  primaryGoal: string;
  referenceId: string;
  fullTextMessage: string;
}): Promise<{ messageId?: string }> {
  const accessToken = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  const templateName = (process.env.WHATSAPP_TEMPLATE_NAME || '').trim();
  const templateLang = (process.env.WHATSAPP_TEMPLATE_LANG || 'en').trim() || 'en';

  if (!/^[0-9]{5,30}$/.test(phoneNumberId)) {
    throw new Error('Invalid WhatsApp Business Phone Number ID configuration.');
  }

  const endpoint = `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`;

  const bodyPayload = templateName
    ? {
        messaging_product: 'whatsapp',
        to: params.toDigits,
        type: 'template',
        template: {
          name: templateName,
          language: { code: templateLang },
          components: [
            {
              type: 'body',
              parameters: [
                { type: 'text', text: params.clientName || 'Athlete' },
                { type: 'text', text: params.primaryGoal },
                { type: 'text', text: params.referenceId },
              ],
            },
          ],
        },
      }
    : {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: params.toDigits,
        type: 'text',
        text: {
          preview_url: false,
          body: params.fullTextMessage,
        },
      };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(bodyPayload),
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    console.error('WhatsApp Business API delivery error:', response.status, errBody.slice(0, 300));
    throw new Error('WhatsApp Business API rejected the acknowledgement message.');
  }

  const data = (await response.json()) as { messages?: { id?: string }[] };
  return { messageId: data.messages?.[0]?.id };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  // Allow explicit Capacitor native app origins to reach /api endpoints safely (no wildcard CORS)
  const ALLOWED_NATIVE_ORIGINS = new Set([
    'https://localhost',
    'http://localhost',
    'capacitor://localhost',
    'https://fit-journey.ai.studio',
  ]);
  app.use('/api', (req: Request, res: Response, next) => {
    const origin = req.headers.origin;
    if (origin && ALLOWED_NATIVE_ORIGINS.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization,Content-Type');
    }
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    return next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Automated Personal Training Enquiry Acknowledgement endpoint
  app.post('/api/enquiries/acknowledge', async (req: Request, res: Response) => {
    try {
      pruneCaches();

      // 1. Verify authenticated Firebase user
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const verifiedUser = await verifyFirebaseIdToken(token);
      if (!verifiedUser) {
        return res.status(401).json({
          status: 'error',
          error: 'Authentication required to process enquiry acknowledgement.',
        });
      }

      // 2. Validate incoming payload
      const rawBody = req.body as Record<string, unknown>;
      const enquiryId = typeof rawBody.enquiryId === 'string' ? rawBody.enquiryId.trim() : '';
      const fullName = typeof rawBody.fullName === 'string' ? rawBody.fullName.trim().slice(0, 100) : '';
      const whatsapp = typeof rawBody.whatsapp === 'string' ? rawBody.whatsapp.trim().slice(0, 30) : '';
      const primaryGoal =
        typeof rawBody.primaryGoal === 'string' ? rawBody.primaryGoal.trim().slice(0, 100) : '';
      const message = typeof rawBody.message === 'string' ? rawBody.message.trim().slice(0, 1000) : '';
      const preferredDays = Array.isArray(rawBody.preferredDays)
        ? rawBody.preferredDays
            .filter((d): d is string => typeof d === 'string')
            .map((d) => d.trim().slice(0, 20))
            .filter(Boolean)
            .slice(0, 7)
        : [];
      const preferredTimeSlots = Array.isArray(rawBody.preferredTimeSlots)
        ? rawBody.preferredTimeSlots
            .filter((t): t is string => typeof t === 'string')
            .map((t) => t.trim().slice(0, 40))
            .filter(Boolean)
            .slice(0, 5)
        : [];
      const preferredStartDate =
        typeof rawBody.preferredStartDate === 'string'
          ? rawBody.preferredStartDate.trim().slice(0, 20)
          : '';
      const availabilityNotes =
        typeof rawBody.availabilityNotes === 'string'
          ? rawBody.availabilityNotes.trim().slice(0, 500)
          : '';

      if (!/^[a-zA-Z0-9_-]{4,128}$/.test(enquiryId)) {
        return res.status(400).json({ status: 'error', error: 'Invalid enquiry identifier.' });
      }
      if (primaryGoal.length < 2) {
        return res.status(400).json({ status: 'error', error: 'Primary fitness goal is required.' });
      }

      const toDigits = normalizeWhatsAppDigits(whatsapp);
      if (toDigits.length < 10 || toDigits.length > 15) {
        return res.status(400).json({
          status: 'error',
          error: 'Please provide a valid WhatsApp number (10 to 15 digits).',
        });
      }

      const referenceId = formatEnquiryReferenceId(enquiryId);
      const preparedMessage = buildEnquiryAcknowledgementMessage({
        enquiryId,
        fullName,
        whatsapp,
        primaryGoal,
        message,
        preferredDays,
        preferredTimeSlots,
        preferredStartDate,
        availabilityNotes,
      });

      // 3. Idempotency: prevent duplicate acknowledgements for the same enquiry ID
      const existingById = processedEnquiries.get(enquiryId);
      if (existingById) {
        return res.json({
          status: existingById.status,
          channel: existingById.status === 'sent' ? 'whatsapp_business_api' : 'manual_whatsapp_fallback',
          referenceId: existingById.referenceId,
          messageId: existingById.messageId,
          preparedMessage,
          alreadyProcessed: true,
        });
      }

      // 4. Deduplicate identical submissions from the same user within short window
      const fingerprint = `${verifiedUser.uid}:${toDigits}:${primaryGoal.toLowerCase()}`;
      const existingFingerprint = recentFingerprints.get(fingerprint);
      if (existingFingerprint && Date.now() <= existingFingerprint.expiresAt) {
        const prior = processedEnquiries.get(existingFingerprint.enquiryId);
        if (prior) {
          return res.json({
            status: prior.status,
            channel: prior.status === 'sent' ? 'whatsapp_business_api' : 'manual_whatsapp_fallback',
            referenceId: prior.referenceId,
            messageId: prior.messageId,
            preparedMessage,
            alreadyProcessed: true,
          });
        }
      }

      // 5. Rate-limit per authenticated user
      if (!checkUserRateLimit(verifiedUser.uid)) {
        return res.status(429).json({
          status: 'error',
          error: 'Too many acknowledgement requests. Please wait a few minutes before retrying.',
          referenceId,
          preparedMessage,
        });
      }

      // 6. Check if WhatsApp Business API credentials are configured on server
      const hasWhatsAppConfig =
        Boolean((process.env.WHATSAPP_ACCESS_TOKEN || '').trim()) &&
        Boolean((process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim());

      if (!hasWhatsAppConfig) {
        processedEnquiries.set(enquiryId, {
          status: 'not_configured',
          referenceId,
          createdAt: Date.now(),
        });
        recentFingerprints.set(fingerprint, {
          enquiryId,
          expiresAt: Date.now() + FINGERPRINT_TTL_MS,
        });

        return res.json({
          status: 'not_configured',
          channel: 'manual_whatsapp_fallback',
          referenceId,
          preparedMessage,
          alreadyProcessed: false,
        });
      }

      // 7. Send automated WhatsApp acknowledgement via official Meta Cloud API
      const result = await sendViaWhatsAppBusinessApi({
        toDigits,
        clientName: fullName,
        primaryGoal,
        referenceId,
        fullTextMessage: preparedMessage,
      });

      processedEnquiries.set(enquiryId, {
        status: 'sent',
        messageId: result.messageId,
        referenceId,
        createdAt: Date.now(),
      });
      recentFingerprints.set(fingerprint, {
        enquiryId,
        expiresAt: Date.now() + FINGERPRINT_TTL_MS,
      });

      return res.json({
        status: 'sent',
        channel: 'whatsapp_business_api',
        referenceId,
        messageId: result.messageId,
        preparedMessage,
        alreadyProcessed: false,
      });
    } catch (err) {
      console.error('Enquiry acknowledgement handler error:', err instanceof Error ? err.message : err);
      return res.status(502).json({
        status: 'failed',
        channel: 'manual_whatsapp_fallback',
        error: 'Automated WhatsApp delivery could not be completed. You can send your acknowledgement manually via WhatsApp below.',
      });
    }
  });

  // Mount Vite middleware in development or serve static dist/ in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FIT JOURNEY server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
