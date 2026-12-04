import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { z } from 'zod';

export const SESSION_COOKIE_NAME = 'skillora_sid';

export const helmetSecurityMiddleware = helmet({
  frameguard: false,
  crossOriginEmbedderPolicy: false,
  crossOriginOpenerPolicy: false,
  crossOriginResourcePolicy: false,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'https:', 'blob:'],
      connectSrc: ["'self'", 'https:', 'wss:'],
      workerSrc: ["'self'", 'blob:'],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      upgradeInsecureRequests: null,
      frameAncestors: [
        "'self'",
        'https://aistudio.google.com',
        'https://*.google.com',
        'https://*.googleusercontent.com',
      ],
    },
  },
});

export function permissionsPolicyMiddleware(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
  next();
}

export function sanitizeHttpUrl(raw?: string | null): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function isValidShareSlug(slug: string): boolean {
  return /^[a-zA-Z0-9_-]{3,80}$/.test(slug);
}

export function extractSessionToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    const bearer = header.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === SESSION_COOKIE_NAME) {
      try {
        return decodeURIComponent(part.slice(eqIdx + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

export function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string') return proto.split(',')[0].trim() === 'https';
  return false;
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const https = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=604800',
    https ? 'SameSite=None' : 'SameSite=Lax',
    ...(https ? ['Secure', 'Partitioned'] : []),
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function isCookieMutationOriginValid(req: Request): boolean {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return true;
  if (req.headers.authorization?.startsWith('Bearer ')) return true;
  const host =
    (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0].trim() ||
    req.headers.host;
  if (!host) return true;

  const origin = req.headers.origin;
  if (origin) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }

  const referer = req.headers.referer;
  if (referer) {
    try {
      return new URL(referer).host === host;
    } catch {
      return false;
    }
  }

  return true;
}

export function apiErrorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  if (res.headersSent) {
    next(err);
    return;
  }
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'Invalid JSON request payload.' });
    return;
  }
  res.status(500).json({ error: 'An unexpected server error occurred.' });
}

export const CustomOpportunityBodySchema = z.object({
  rawDescription: z.string().trim().min(10, 'Paste the opportunity description or role details first.').max(12000),
  sourceUrl: z.string().trim().max(2048).optional(),
});

export const ManualApplicationBodySchema = z.object({
  title: z.string().trim().min(1, 'Provide an opportunity title.').max(180),
  organization: z.string().trim().max(180).optional(),
  opportunityType: z
    .enum([
      'Internship',
      'Fresher Job',
      'Entry-Level Job',
      'Hackathon',
      'Competition',
      'Scholarship',
      'Workshop',
    ])
    .optional(),
  location: z.string().trim().max(120).optional(),
  sourceUrl: z.string().trim().max(2048).optional(),
  status: z
    .enum(['Saved', 'Applied', 'Interview', 'Selected', 'Rejected'])
    .optional(),
  deadlineDate: z.string().trim().max(60).optional(),
  interviewDate: z.string().trim().max(60).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export const AlertPreferencesBodySchema = z.object({
  opportunityMatches: z.boolean().optional(),
  deadlinesAndInterviews: z.boolean().optional(),
  learningReminders: z.boolean().optional(),
  readinessAndSkills: z.boolean().optional(),
});

export const MentorMessageBodySchema = z.object({
  message: z.string().trim().min(1, 'Please enter a message for your Career Mentor.').max(4000),
});

export const DecisionSupportBodySchema = z.object({
  optionA: z.string().trim().min(1, 'Provide both Option A and Option B to compare.').max(400),
  optionB: z.string().trim().min(1, 'Provide both Option A and Option B to compare.').max(400),
  decisionContext: z.string().trim().max(2000).optional(),
});
