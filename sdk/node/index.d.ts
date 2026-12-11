/// <reference types="node" />

export interface AsterlythOptions {
  apiKey: string;
  baseUrl?: string;
  timeoutMs?: number;
  maxRetries?: number;
}

export interface ApiResponse {
  success: boolean;
  [key: string]: unknown;
}

export interface SessionOptions {
  userId: string;
  redirectUrl?: string;
  metadata?: Record<string, unknown>;
  policy?: Record<string, unknown>;
  ttlSeconds?: number;
}

export interface SessionCreated extends ApiResponse {
  sessionId: string;
  verifyUrl: string;
  expiresAt: string;
}

export interface SessionStatus extends ApiResponse {
  sessionId: string;
  userId: string;
  status: string;
  result: Record<string, unknown> | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  expiresAt: string;
}

export interface VerificationResponse extends ApiResponse {
  valid: boolean;
  status?: string;
  passed?: boolean;
  userId?: string;
  sessionId?: string;
  result?: Record<string, unknown>;
  riskScore?: number;
  flags?: Record<string, unknown>;
  reason?: string;
}

export interface VerificationQuery {
  userId?: string;
  limit?: number;
}

export class AsterlythClient {
  constructor(options: AsterlythOptions);
  me(): Promise<ApiResponse>;
  createSession(params: SessionOptions): Promise<SessionCreated>;
  getSession(sessionId: string): Promise<SessionStatus>;
  verifyToken(token: string, userIdOrOptions?: string | { userId?: string }): Promise<VerificationResponse>;
  verifyToken(params: { token: string; userId?: string }): Promise<VerificationResponse>;
  siteVerify(params: { token: string; userId?: string }): Promise<VerificationResponse>;
  checkIp(ip: string): Promise<ApiResponse & { ip: string; isVpn: boolean }>;
  listVerifications(query?: VerificationQuery): Promise<ApiResponse & { count: number; verifications: Record<string, unknown>[] }>;
  deleteUser(userId: string): Promise<ApiResponse & { userId: string; deleted: number }>;
  getCluster(userId: string): Promise<ApiResponse & { userId: string; linkedAccounts: Record<string, unknown>[] }>;
  static webhookMiddleware(options: { secret: string; maxAgeSeconds?: number }): (req: any, res: any, next: () => void) => unknown;
  static verifyWebhookSignature(params: { payload: string | Buffer; signature: string; secret: string; timestamp?: string | number; maxAgeSeconds?: number }): boolean;
}
