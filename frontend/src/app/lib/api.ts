/**
 * BOZ Backend API Client
 * Points to the Node.js / Express backend.
 * All requests go through the Express proxy in server.js → BACKEND_URL.
 */

import { API_BASE } from '@/app/lib/apiBase';

const BASE = API_BASE;

const SESSION_KEY = 'boz_session_token';

export function getToken(): string | null {
  // Check regular session token first
  const regular = sessionStorage.getItem(SESSION_KEY);
  if (regular) return regular;
  // Check super admin session (stored as JSON object)
  try {
    const raw = sessionStorage.getItem('boz_super_admin_token');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.token) return parsed.token;
    }
  } catch {}
  // Check election user object
  try {
    const raw = sessionStorage.getItem('boz_election_user');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.token) return parsed.token;
    }
  } catch {}
  return null;
}

export function setToken(token: string): void {
  sessionStorage.setItem(SESSION_KEY, token);
}

export function clearToken(): void {
  sessionStorage.removeItem(SESSION_KEY);
}

async function request<T>(method: string, path: string, body?: unknown, auth = false): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  // Safely parse response — backend may return plain text on rate limit or gateway errors
  let data: Record<string, unknown>;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await res.json();
  } else {
    const text = await res.text();
    if (res.status === 429) {
      throw new Error('Too many requests. Please wait a moment and try again.');
    }
    throw new Error(text || `HTTP ${res.status}`);
  }

  if (!res.ok) {
    const generic = (data.error as string) || (data.details as string) || `HTTP ${res.status}`;
    const detail = data.message as string | undefined;
    // The backend's catch-all error handler always includes both a
    // generic `error` and the actual `err.message` as `message` — but
    // this only ever surfaced the generic one, so a real server error
    // (like a missing-error-handling bug throwing through to that
    // catch-all) just showed "Internal server error" with no way to
    // tell what actually broke. Append the detail when it's genuinely
    // more specific than the generic message.
    throw Object.assign(new Error(detail && detail !== generic ? `${generic}: ${detail}` : generic), { codeNeeded: data.codeNeeded === true });
  }
  return data as T;
}

// ─── Candidates ───────────────────────────────────────────────────────────────

export type CandidateElectionType = 'presidential' | 'mp' | 'mayoral' | 'councillor';

export interface BackendCandidate {
  id: string;
  electionType: CandidateElectionType;
  scopeId: string;
  scopeName: string;
  name: string;
  title?: string;
  party: string;
  partyFullName?: string;
  partyColor: string;
  photoDataUrl?: string;
  ballotNumber?: number;
  gender?: 'male' | 'female' | 'other';
  bio?: string;
  age?: number;
  education?: string;
  occupation?: string;
  homeDistrict?: string;
  addedBy: string;
  addedAt: string;
  updatedAt: string;
  active: boolean;
}

export interface CandidateCreatePayload {
  electionType: CandidateElectionType;
  scopeId: string;
  scopeName: string;
  name: string;
  title?: string;
  party: string;
  partyFullName?: string;
  partyColor: string;
  photoDataUrl?: string;
  ballotNumber?: number;
  gender?: 'male' | 'female' | 'other';
  bio?: string;
  age?: number;
  education?: string;
  occupation?: string;
  homeDistrict?: string;
}

export interface CandidateStats {
  total: number;
  active: number;
  inactive: number;
  byElectionType: Record<string, number>;
  byParty: Record<string, number>;
  recentlyAdded: number;
}

export const candidatesApi = {
  /** List candidates. Pass photos=true to include base64 photos (expensive). */
  list: (filters?: {
    electionType?: CandidateElectionType;
    scopeId?: string;
    party?: string;
    gender?: 'male' | 'female' | 'other';
    active?: boolean;
    q?: string;
    photos?: boolean;
  }) => {
    const qs = new URLSearchParams();
    if (filters?.electionType) qs.set('electionType', filters.electionType);
    if (filters?.scopeId)      qs.set('scopeId', filters.scopeId);
    if (filters?.party)        qs.set('party', filters.party);
    if (filters?.gender)       qs.set('gender', filters.gender);
    if (filters?.active !== undefined) qs.set('active', String(filters.active));
    if (filters?.q)            qs.set('q', filters.q);
    if (filters?.photos)       qs.set('photos', 'true');
    const q = qs.toString();
    return request<{ candidates: BackendCandidate[]; count: number }>('GET', `/candidates${q ? `?${q}` : ''}`);
  },

  /** Active candidates for a specific scope, with photos */
  byScope: (electionType: CandidateElectionType, scopeId: string) =>
    request<{ candidates: BackendCandidate[]; count: number }>('GET', `/candidates/scope/${electionType}/${encodeURIComponent(scopeId)}`),

  get: (id: string) =>
    request<{ candidate: BackendCandidate }>('GET', `/candidates/${id}`),

  stats: () =>
    request<{ stats: CandidateStats }>('GET', '/candidates/stats', undefined, true),

  auditLog: (limit?: number) =>
    request<{ log: unknown[]; count: number }>('GET', `/candidates/audit${limit ? `?limit=${limit}` : ''}`, undefined, true),

  create: (payload: CandidateCreatePayload) =>
    request<{ candidate: BackendCandidate }>('POST', '/candidates', payload as unknown as Record<string, unknown>, true),

  update: (id: string, payload: Partial<CandidateCreatePayload> & { active?: boolean }) =>
    request<{ candidate: BackendCandidate }>('PATCH', `/candidates/${id}`, payload as unknown as Record<string, unknown>, true),

  updatePhoto: (id: string, photoDataUrl: string | null) =>
    request<{ candidate: BackendCandidate }>('PATCH', `/candidates/${id}/photo`, { photoDataUrl }, true),

  delete: (id: string, hard = false) =>
    request<{ success: boolean; message: string }>('DELETE', `/candidates/${id}${hard ? '?hard=true' : ''}`, undefined, true),

  restore: (id: string) =>
    request<{ candidate: BackendCandidate }>('POST', `/candidates/${id}/restore`, undefined, true),

  /** Seed the backend with candidates from mockData (one-time operation) */
  seed: (candidateList: unknown[]) =>
    request<{ success: boolean; created: number; skipped: number }>('POST', '/candidates/seed', { candidates: candidateList }, true),

  /** Direct URL to serve a candidate's photo as a binary image */
  photoUrl: (id: string) => `${BASE}/candidates/${id}/photo`,
};

// ─── ECZ Comparison Suite ─────────────────────────────────────────────────────

export interface ECZCandidateDiscrepancy {
  candidateId: string;
  eczVotes: number;
  agentVotes: number;
  diff: number;
  diffPct: number;
}

export interface ECZComparison {
  id: string;
  electionType: string;
  levelType: string;
  levelId: string;
  levelName: string;
  eczTotalVotesCast: number;
  eczRejectedBallots: number;
  agentTotalVotesCast: number;
  agentRejectedBallots: number;
  agentStationsReporting: number;
  totalVotesDiff: number;
  rejectedDiff: number;
  hasDiscrepancy: boolean;
  isFlagged: boolean;
  candidateDiscrepancies: ECZCandidateDiscrepancy[];
  enteredBy: string;
  savedAt: string;
  updatedAt: string;
}

export interface ECZComparisonsMeta {
  total: number;
  withDiscrepancy: number;
  flagged: number;
  fullyMatching: number;
}

export const eczComparisonApi = {
  summary: () =>
    request<{ summary: { total: number; byElectionType: Record<string, number>; byLevelType: Record<string, number>; latestUpdated: string | null }; count: number }>('GET', '/ecz/summary', undefined, true),

  comparisons: (filters?: { electionType?: string; levelType?: string; flaggedOnly?: boolean }) => {
    const qs = new URLSearchParams();
    if (filters?.electionType) qs.set('electionType', filters.electionType);
    if (filters?.levelType) qs.set('levelType', filters.levelType);
    if (filters?.flaggedOnly) qs.set('flaggedOnly', 'true');
    const q = qs.toString();
    return request<{ comparisons: ECZComparison[]; meta: ECZComparisonsMeta }>('GET', `/ecz/comparisons${q ? `?${q}` : ''}`, undefined, true);
  },

  singleComparison: (electionType: string, levelType: string, levelId: string) =>
    request<{ comparison: unknown }>('GET', `/ecz/comparison/${electionType}/${levelType}/${encodeURIComponent(levelId)}`, undefined, true),

  bulkSave: (figures: unknown[]) =>
    request<{ success: boolean; saved: number; failed: number; errors: string[] }>('POST', '/ecz/bulk-save', { figures }, true),

  discrepancyAnalysis: (electionType: string, levelType: string, levelId: string) =>
    request<DiscrepancyAnalysis>('GET', `/ecz/discrepancy-analysis/${electionType}/${levelType}/${encodeURIComponent(levelId)}`, undefined, true),
};

// ─── Discrepancy Analysis types ───────────────────────────────────────────────

export interface DiscrepancyCandidateAnalysis {
  candidateId: string;
  eczVotes: number;
  agentVotes: number;
  diff: number;
  diffPct: number;
  outcome: 'benefited' | 'disadvantaged' | 'neutral';
  outcomeDetail: string;
  isFlagged: boolean;
}

export interface DiscrepancyStation {
  submissionId: string;
  pollingStationId: string;
  pollingStationName: string;
  wardId: string;
  constituencyId: string;
  districtId: string;
  provinceId: string;
  status: string;
  enteredBy: string;
  submittedAt: string;
  registeredVoters: number;
  totalVotesCast: number;
  rejectedBallots: number;
  candidateVotes: { candidateId: string; votes: number }[];
  expectedTotalFromECZShare: number;
  deviation: number;
}

export interface DiscrepancyAnalysis {
  success: boolean;
  scope: { electionType: string; levelType: string; levelId: string; levelName: string };
  eczFigure: { totalVotesCast: number; rejectedBallots: number; enteredBy: string; savedAt: string };
  agentSummary: { totalVotesCast: number; rejectedBallots: number; stationsReporting: number };
  overallDiff: number;
  candidateAnalysis: DiscrepancyCandidateAnalysis[];
  benefited: string[];
  disadvantaged: string[];
  stationBreakdown: DiscrepancyStation[];
  flaggedStations: string[];
  summary: {
    totalCandidates: number;
    benefitedCount: number;
    disadvantagedCount: number;
    neutralCount: number;
    flaggedCandidates: number;
    flaggedStationsCount: number;
    totalStations: number;
  };
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export const authApi = {
  login: (username: string, password: string, code?: string) =>
    request<{ success: boolean; token: string; user: { username: string; name: string; role: string; email?: string } }>(
      'POST', '/auth/login', { username, password, code: code || undefined }
    ),
  logout: () => request('POST', '/auth/logout', undefined, true),
  me: () => request<{ user: unknown }>('GET', '/auth/me', undefined, true),

  resendLogin: (data: { email?: string; username?: string }) =>
    request<{ success: boolean; message: string }>('POST', '/auth/resend-login', data),

  setPin: (currentPassword: string, newPin: string) =>
    request<{ success: boolean }>('POST', '/auth/set-pin', { currentPassword, newPin }, true),
};

// ─── Voter Verification ────────────────────────────────────────────────────────

export const voterApi = {
  verify: (fullName: string, nrcId: string, voterNumber: string) =>
    request<{ valid: boolean; message: string }>('POST', '/voter-roll/verify', { fullName, nrcId, voterNumber }),

  upload: (records: unknown[], fileName?: string) =>
    request<{ success: boolean; count: number }>('POST', '/voter-roll/upload', { records, fileName }, true),

  list: (q?: string) =>
    request<{ records: unknown[]; count: number; meta: unknown }>('GET', `/voter-roll${q ? `?q=${encodeURIComponent(q)}` : ''}`, undefined, true),

  clear: () =>
    request<{ success: boolean }>('DELETE', '/voter-roll', undefined, true),
};

// ─── Member Registration ──────────────────────────────────────────────────────

export const memberApi = {
  submit: (data: Record<string, unknown>) =>
    request<{ success: boolean; message: string; registration: unknown }>('POST', '/registrations/member', data),

  list: (filters?: Record<string, string>) => {
    const qs = filters ? '?' + new URLSearchParams(filters).toString() : '';
    return request<{ registrations: unknown[]; count: number }>('GET', `/registrations/member${qs}`, undefined, true);
  },

  updateStatus: (id: string, status: string, notes?: string) =>
    request<{ success: boolean; registration: unknown }>('PATCH', `/registrations/member/${id}/status`, { status, notes }, true),
};

// ─── Cooperative Registration ─────────────────────────────────────────────────

export const cooperativeApi = {
  submit: (data: Record<string, unknown>) =>
    request<{ success: boolean; message: string; registration: unknown }>('POST', '/registrations/cooperative', data),

  list: (filters?: Record<string, string>) => {
    const qs = filters ? '?' + new URLSearchParams(filters).toString() : '';
    return request<{ registrations: unknown[]; count: number }>('GET', `/registrations/cooperative${qs}`, undefined, true);
  },

  updateStatus: (id: string, status: string, notes?: string) =>
    request<{ success: boolean }>('PATCH', `/registrations/cooperative/${id}/status`, { status, notes }, true),
};

// ─── Polling Agent Application ────────────────────────────────────────────────

export const agentApi = {
  submit: (data: Record<string, unknown>) =>
    request<{ success: boolean; message: string; application: unknown }>('POST', '/registrations/agent', data),

  list: (filters?: Record<string, string>) => {
    const qs = filters ? '?' + new URLSearchParams(filters).toString() : '';
    return request<{ applications: unknown[]; count: number }>('GET', `/registrations/agent${qs}`, undefined, true);
  },

  updateStatus: (id: string, status: string, notes?: string) =>
    request<{ success: boolean }>('PATCH', `/registrations/agent/${id}/status`, { status, notes }, true),
};

// ─── Internship Application ───────────────────────────────────────────────────

export const internshipApi = {
  submit: (data: Record<string, unknown>) =>
    request<{ success: boolean; message: string; application: unknown }>('POST', '/registrations/internship', data),

  list: (filters?: Record<string, string>) => {
    const qs = filters ? '?' + new URLSearchParams(filters).toString() : '';
    return request<{ applications: unknown[]; count: number }>('GET', `/registrations/internship${qs}`, undefined, true);
  },

  updateStatus: (id: string, status: string, notes?: string) =>
    request<{ success: boolean }>('PATCH', `/registrations/internship/${id}/status`, { status, notes }, true),
};

// ─── Payment Gateway ─────────────────────────────────────────────────────────

export interface GatewayConfig {
  publicKey: string;
  currency: string;
  country: string;
  redirectUrl: string;
}

export interface GatewayVerifyResult {
  verified: boolean;
  status: 'successful' | 'failed' | 'pending' | 'error';
  amount?: number;
  currency?: string;
  txRef?: string;
  transactionId?: number;
  flwRef?: string;
  paymentType?: string;
  error?: string;
}

export const gatewayApi = {
  config: () =>
    request<GatewayConfig>('GET', '/gateway/config'),

  initiateMobileMoney: (data: {
    orderId: string;
    amount: number;
    phone: string;
    network: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
  }) =>
    request<{
      success: boolean; txRef: string; status: string; message: string; error?: string;
      authorization?: { redirect?: string; mode?: string } | null;
    }>(
      'POST', '/gateway/mobile-money', data
    ),

  verifyByTxRef: (txRef: string) =>
    request<{ result: GatewayVerifyResult }>('GET', `/gateway/verify/${encodeURIComponent(txRef)}`),

  verifyCard: (data: { transactionId: number; txRef: string; orderId: string }) =>
    request<{ success: boolean; verified: boolean; result: GatewayVerifyResult }>(
      'POST', '/gateway/verify-card', data
    ),

  verifyDonationCard: (data: { transactionId: number; donationId: string }) =>
    request<{ success: boolean; verified: boolean; result: GatewayVerifyResult }>(
      'POST', '/gateway/donation/verify-card', data
    ),

  // Hosted checkout link (Flutterwave "Standard" flow) — a full-page
  // redirect fallback for when the inline widget's script fails to load
  // (typically an ad blocker / privacy extension / VPN blocking it).
  checkoutLink: (data: { type: 'order' | 'donation'; id: string; name?: string; email?: string; phone?: string }) =>
    request<{ success: boolean; link?: string; txRef?: string; error?: string }>(
      'POST', '/gateway/checkout-link', data
    ),
};

// ─── Email ────────────────────────────────────────────────────────────────────

export const emailApi = {
  test: (to: string) =>
    request<{ success: boolean; id?: string; error?: string }>('POST', '/email/test', { to }, true),

  resendOrder: (orderId: string) =>
    request<{ success: boolean; id?: string; error?: string }>('POST', `/email/resend/order/${orderId}`, undefined, true),

  resendPayment: (paymentRef: string) =>
    request<{ success: boolean; id?: string; error?: string }>('POST', `/email/resend/payment/${paymentRef}`, undefined, true),
};


// ─── Shadow Cabinet API ───────────────────────────────────────────────────────
export interface ShadowMember {
  id: string;
  name: string;
  role: string;
  credentials?: string;
  constituency?: string;
  email?: string;
  focus?: string;
  headline?: string;
  bio1?: string;
  bio2?: string;
  quote?: string;
  signature?: string;
  gender: 'male' | 'female';
  hasPhoto: boolean;
  createdAt: string;
  updatedAt: string;
}

export const shadowCabinetApi = {
  list: (gender: 'male' | 'female') =>
    request<{ members: ShadowMember[]; count: number }>('GET', `/shadow-cabinet/${gender}`),
  photoUrl: (id: string, gender: 'male' | 'female') => `${BASE}/shadow-cabinet/${gender}/${id}/photo`,
  create: (gender: 'male' | 'female', data: Record<string, unknown>) =>
    request<{ member: ShadowMember }>('POST', `/shadow-cabinet/${gender}`, data, true),
  update: (gender: 'male' | 'female', id: string, data: Record<string, unknown>) =>
    request<{ member: ShadowMember }>('PATCH', `/shadow-cabinet/${gender}/${id}`, data, true),
  reorder: (gender: 'male' | 'female', ids: string[]) =>
    request<{ success: boolean }>('PATCH', `/shadow-cabinet/${gender}/reorder`, { ids }, true),
  remove: (gender: 'male' | 'female', id: string) =>
    request<{ success: boolean }>('DELETE', `/shadow-cabinet/${gender}/${id}`, undefined, true),
};

// ─── Shop ─────────────────────────────────────────────────────────────────────

export interface ShopProduct {
  id: string;
  name: string;
  description: string;
  price: string;
  priceNum: number;
  category: string;
  imageUrl?: string;
  hasCustomImage: boolean;
  inStock: boolean;
  stockQty: number | null;
  tags: string[];
  active: boolean;
  featured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ShopPayment {
  id: string;
  orderId: string;
  method: 'card' | 'airtel' | 'zamtel' | 'mtn';
  amount: number;
  phone?: string;
  cardLast4?: string;
  paymentRef: string;
  status: 'pending' | 'confirmed' | 'failed' | 'expired';
  initiatedAt: string;
  confirmedAt?: string;
  failedAt?: string;
  gatewayRef?: string;
}

export interface ShopStats {
  totalRevenue: number;
  orderCount: number;
  ordersByStatus: Record<string, number>;
  paymentsByMethod: Record<string, number>;
  topProducts: { name: string; qty: number; revenue: number }[];
  recentOrders: number;
  pendingPayments: number;
  productCount: number;
  activeProducts: number;
}

export interface ShopOrder {
  id: string;
  items: { id: string; name: string; price: string; priceNum: number; qty: number }[];
  total: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress?: string;
  paymentMethod: 'card' | 'airtel' | 'zamtel' | 'mtn';
  paymentRef?: string;
  status: 'pending' | 'paid' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  notes?: string;
  submittedAt: string;
  updatedAt: string;
  returnStatus?: 'requested' | 'approved' | 'rejected' | 'completed';
  returnReason?: string;
  returnRequestedAt?: string;
}

export interface BuyerProfile {
  name: string;
  email: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  province: string;
}

export const buyerApi = {
  register: (data: { name: string; email: string; phone: string; password: string; addressLine1: string; addressLine2?: string; city: string; province: string }) =>
    request<{ success: boolean; token: string; buyer: BuyerProfile }>('POST', '/shop/buyer/register', data),

  login: (email: string, password: string) =>
    request<{ success: boolean; token: string; buyer: BuyerProfile }>('POST', '/shop/buyer/login', { email, password }),

  me: () =>
    request<{ buyer: BuyerProfile }>('GET', '/shop/buyer/me', undefined, true),

  updateProfile: (patch: Partial<Omit<BuyerProfile, 'email'>>) =>
    request<{ success: boolean; buyer: BuyerProfile }>('PATCH', '/shop/buyer/me', patch, true),

  myOrders: () =>
    request<{ orders: ShopOrder[]; payments: ShopPayment[] }>('GET', '/shop/buyer/orders', undefined, true),

  requestReturn: (orderId: string, reason: string) =>
    request<{ success: boolean; order: ShopOrder }>('POST', `/shop/buyer/orders/${orderId}/request-return`, { reason }, true),
};

export const shopApi = {
  // Products
  listProducts: (params?: { category?: string; search?: string; featured?: boolean; includeInactive?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.search) qs.set('search', params.search);
    if (params?.featured) qs.set('featured', 'true');
    if (params?.includeInactive) qs.set('includeInactive', 'true');
    const q = qs.toString();
    return request<{ products: ShopProduct[]; count: number }>('GET', `/shop/products${q ? '?' + q : ''}`, undefined, false);
  },

  getProduct: (id: string) =>
    request<{ product: ShopProduct }>('GET', `/shop/products/${id}`),

  productImageUrl: (id: string) => `${BASE}/shop/products/${id}/image`,

  createProduct: (data: Partial<ShopProduct> & { imageDataUrl?: string }) =>
    request<{ success: boolean; product: ShopProduct }>('POST', '/shop/products', data, true),

  updateProduct: (id: string, patch: Partial<ShopProduct> & { imageDataUrl?: string }) =>
    request<{ success: boolean; product: ShopProduct }>('PATCH', `/shop/products/${id}`, patch, true),

  uploadProductImage: (id: string, imageDataUrl: string) =>
    request<{ success: boolean }>('PATCH', `/shop/products/${id}/image`, { imageDataUrl }, true),

  deleteProduct: (id: string) =>
    request<{ success: boolean }>('DELETE', `/shop/products/${id}`, undefined, true),

  restoreProduct: (id: string) =>
    request<{ success: boolean; product: ShopProduct }>('POST', `/shop/products/${id}/restore`, undefined, true),

  seedProducts: () =>
    request<{ success: boolean; seeded: number; skipped: number }>('POST', '/shop/products/seed', undefined, true),

  // Payments
  initiatePayment: (data: { orderId: string; method: string; amount: number; phone?: string; cardLast4?: string }) =>
    request<{ success: boolean; payment: ShopPayment }>('POST', '/shop/payments/initiate', data),

  getPayment: (ref: string) =>
    request<{ payment: ShopPayment }>('GET', `/shop/payments/${ref}`),

  confirmPayment: (ref: string, gatewayRef?: string) =>
    request<{ success: boolean; payment: ShopPayment }>('POST', `/shop/payments/${ref}/confirm`, { gatewayRef }, true),

  failPayment: (ref: string, reason?: string) =>
    request<{ success: boolean; payment: ShopPayment }>('POST', `/shop/payments/${ref}/fail`, { reason }, true),

  listPayments: (filters?: { status?: string; method?: string }) => {
    const qs = new URLSearchParams();
    if (filters?.status) qs.set('status', filters.status);
    if (filters?.method) qs.set('method', filters.method);
    const q = qs.toString();
    return request<{ payments: ShopPayment[]; count: number }>('GET', `/shop/payments${q ? '?' + q : ''}`, undefined, true);
  },

  // Stats
  getStats: () =>
    request<{ stats: ShopStats }>('GET', '/shop/stats', undefined, true),

  myOrders: () =>
    request<{ orders: ShopOrder[]; payments: ShopPayment[] }>('GET', '/shop/my-orders', undefined, true),

  requestReturn: (orderId: string, reason: string) =>
    request<{ success: boolean; order: ShopOrder }>('POST', `/shop/my-orders/${orderId}/request-return`, { reason }, true),
};

// ─── Orders ───────────────────────────────────────────────────────────────────

export const ordersApi = {
  create: (data: Record<string, unknown>) =>
    request<{ success: boolean; message: string; order: unknown }>('POST', '/orders', data, true),

  list: (filters?: Record<string, string>) => {
    const qs = filters ? '?' + new URLSearchParams(filters).toString() : '';
    return request<{ orders: unknown[]; count: number }>('GET', `/orders${qs}`, undefined, true);
  },

  updateStatus: (id: string, status: string, paymentRef?: string) =>
    request<{ success: boolean }>('PATCH', `/orders/${id}/status`, { status, paymentRef }, true),

  delete: (id: string) =>
    request<{ success: boolean }>('DELETE', `/orders/${id}`, undefined, true),
};

// ─── Donations ────────────────────────────────────────────────────────────────

export const donationApi = {
  submit: (data: Record<string, unknown>) =>
    request<{ success: boolean; message: string; donation: unknown }>('POST', '/donations', data),

  list: () =>
    request<{ donations: unknown[]; count: number; stats: { total: number; count: number; byMethod: Record<string, number> } }>('GET', '/donations', undefined, true),
};

// ─── Contact ──────────────────────────────────────────────────────────────────

export const contactApi = {
  send: (data: Record<string, unknown>) =>
    request<{ success: boolean; message: string }>('POST', '/contact', data),

  list: () =>
    request<{ messages: unknown[]; count: number; unread: number }>('GET', '/contact', undefined, true),

  markRead: (id: string) =>
    request<{ success: boolean }>('PATCH', `/contact/${id}/read`, undefined, true),
};

// ─── Document Library ─────────────────────────────────────────────────────────

export interface DocumentMeta {
  id: string;
  title: string;
  description?: string;
  category: string;
  format: string;
  mimeType: string;
  originalName: string;
  sizeBytes: number;
  pages?: number;
  version?: string;
  tags?: string[];
  featured: boolean;
  downloadCount: number;
  uploadedBy: string;
  uploadedAt: string;
  updatedAt: string;
  hasContent: boolean;
  externalUrl?: string;
}

export const documentsApi = {
  list: (filters?: Record<string, string>) => {
    const qs = filters ? '?' + new URLSearchParams(filters).toString() : '';
    return request<{ documents: DocumentMeta[]; count: number }>('GET', `/documents${qs}`);
  },

  getMeta: (id: string) =>
    request<{ document: DocumentMeta }>('GET', `/documents/${id}/meta`),

  upload: (data: {
    title: string;
    description?: string;
    category: string;
    mimeType: string;
    originalName: string;
    sizeBytes: number;
    pages?: number;
    version?: string;
    featured: boolean;
    tags?: string[];
    dataUrl?: string;
    externalUrl?: string;
  }) => request<{ success: boolean; document: DocumentMeta }>('POST', '/documents', data as unknown as Record<string, unknown>, true),

  update: (id: string, data: Record<string, unknown>) =>
    request<{ success: boolean; document: DocumentMeta }>('PATCH', `/documents/${id}`, data, true),

  delete: (id: string) =>
    request<{ success: boolean }>('DELETE', `/documents/${id}`, undefined, true),

  stats: () =>
    request<{ stats: { total: number; totalDownloads: number; byFormat: Record<string, number>; byCategory: Record<string, number> } }>('GET', '/documents/stats', undefined, true),

  /** Returns the direct URL for downloading/viewing a document */
  downloadUrl: (id: string) => `${BASE}/documents/${id}/download`,
  viewUrl: (id: string) => `${BASE}/documents/${id}/view`,
};

// ─── Data Entry ───────────────────────────────────────────────────────────────

export interface DocumentPayload {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  base64: string;
  uploadedAt: string;
}

export interface CandidateVotePayload {
  candidateId: string;
  votes: number;
}

export const dataEntryApi = {
  submitResult: (data: {
    electionType: string;
    provinceId: string;
    districtId: string;
    constituencyId: string;
    wardId: string;
    pollingStationId: string;
    pollingStationName?: string;
    registeredVoters: number;
    // totalVotesCast is auto-computed by the backend: sum(candidateVotes) + rejectedBallots
    rejectedBallots: number;
    candidateVotes: CandidateVotePayload[];
    documents: DocumentPayload[];
    enteredBy: string;
  }) => request<{ success: boolean; message: string; submission: { id: string; submittedAt: string; status: string } }>('POST', '/data-entry/result', data as unknown as Record<string, unknown>, true),

  getVoterTurnout: (electionType?: string) => {
    const qs = electionType ? `?electionType=${electionType}` : '';
    return request<{ stats: unknown }>('GET', `/data-entry/turnout${qs}`);
  },

  checkSubmission: (pollingStationId: string, electionType: string, round?: 'round1' | 'runoff') =>
    request<{ submitted: boolean; submittedAt?: string; status?: string; id?: string; locked?: boolean }>('GET', `/data-entry/result/${encodeURIComponent(pollingStationId)}/${electionType}${round ? `?round=${round}` : ''}`),

  unlockSubmission: (id: string) =>
    request<{ success: boolean; submission: Record<string, unknown> }>('POST', `/data-entry/submissions/${id}/unlock`, undefined, true),

  listSubmissions: (filters?: Record<string, string>) => {
    const qs = filters ? '?' + new URLSearchParams(filters).toString() : '';
    return request<{ submissions: unknown[]; count: number }>('GET', `/data-entry/submissions${qs}`, undefined, true);
  },

  getSubmission: (id: string) =>
    request<{ submission: unknown }>('GET', `/data-entry/submissions/${id}`, undefined, true),

  updateSubmissionStatus: (id: string, status: string, notes?: string) =>
    request<{ success: boolean; submission: unknown }>('PATCH', `/data-entry/submissions/${id}/status`, { status, notes }, true),

  getStats: () =>
    request<{ stats: unknown }>('GET', '/data-entry/stats', undefined, true),

  saveECZFigure: (data: {
    levelType: string;
    levelId: string;
    levelName: string;
    electionType: string;
    totalVotesCast: number;
    rejectedBallots: number;
    registeredVoters?: number;
    figures: CandidateVotePayload[];
    enteredBy: string;
    constituencyId?: string;
    districtId?: string;
    provinceId?: string;
    source?: string;
    notes?: string;
  }) => request<{ success: boolean; figure: unknown }>('POST', '/data-entry/ecz-figures', data as unknown as Record<string, unknown>, true),

  getECZFigure: (levelType: string, levelId: string, electionType: string, levelName?: string) =>
    request<{ exists: boolean; figure: unknown }>('GET', `/data-entry/ecz-figures/${levelType}/${encodeURIComponent(levelId)}/${electionType}${levelName ? `?levelName=${encodeURIComponent(levelName)}` : ''}`, undefined, true),

  updateECZFigureStatus: (levelType: string, levelId: string, electionType: string, status: string, notes?: string, levelName?: string) =>
    request<{ success: boolean; figure: unknown }>('PATCH', `/data-entry/ecz-figures/${levelType}/${encodeURIComponent(levelId)}/${electionType}/status`, { status, notes, levelName }, true),

  listECZFigures: (filters?: Record<string, string>) => {
    const qs = filters ? '?' + new URLSearchParams(filters).toString() : '';
    return request<{ figures: unknown[]; count: number }>('GET', `/data-entry/ecz-figures${qs}`, undefined, true);
  },

  deleteECZFigure: (levelType: string, levelId: string, electionType: string, levelName?: string) =>
    request<{ success: boolean }>('DELETE', `/data-entry/ecz-figures/${levelType}/${encodeURIComponent(levelId)}/${electionType}${levelName ? `?levelName=${encodeURIComponent(levelName)}` : ''}`, undefined, true),

  getAuditLog: (limit = 200) =>
    request<{ entries: unknown[]; count: number }>('GET', `/data-entry/audit-log?limit=${limit}`, undefined, true),
};

// ─── Voter Roll (polling-station voter validation) ───────────────────────────

export interface VoterRollRecord {
  nrc: string;
  fullName: string;
  surname?: string;
  firstName?: string;
  gender?: string;
  dob?: string;
  residentialAddress?: string;
  voterId?: string;
  issueDate?: string;
  expiryDate?: string;
  pollingDistrict?: string;
}

export interface VoterRollStationStatus {
  pollingStationId: string;
  pollingStationName: string;
  wardId?: string; wardName?: string;
  constituencyId?: string; constituencyName?: string;
  districtId?: string; districtName?: string;
  provinceId?: string; provinceName?: string;
  count: number;
  uploadedBy: string;
  uploadedAt: string;
}

export interface VoterRollMatch {
  nrc: string;
  nrcDisplay?: string;
  fullName: string;
  surname?: string;
  firstName?: string;
  gender?: string;
  dob?: string;
  residentialAddress?: string;
  voterId?: string;
  issueDate?: string;
  expiryDate?: string;
  pollingDistrict?: string;
  pollingStationId: string;
  pollingStationName: string;
  wardName?: string;
  constituencyName?: string;
  districtName?: string;
  provinceName?: string;
  registeredHere: boolean;
}

export interface VoterRollSearchResult {
  found: boolean;
  mode: 'card' | 'nrc' | 'name' | 'none';
  registeredHere?: boolean;
  voter?: VoterRollMatch;
  matches?: VoterRollMatch[];
}

export const voterRollApi = {
  upload: (data: {
    pollingStationId: string;
    pollingStationName: string;
    wardId?: string; wardName?: string;
    constituencyId?: string; constituencyName?: string;
    districtId?: string; districtName?: string;
    provinceId?: string; provinceName?: string;
    records: VoterRollRecord[];
  }) => request<{ success: boolean } & VoterRollStationStatus>('POST', '/voter-roll/upload', data as unknown as Record<string, unknown>, true),

  status: (pollingStationId: string) =>
    request<{ status: VoterRollStationStatus | null }>('GET', `/voter-roll/status/${encodeURIComponent(pollingStationId)}`, undefined, true),

  search: (params: { voterId?: string; nrc?: string; name?: string; pollingStationId?: string }) => {
    const qs = new URLSearchParams();
    if (params.voterId) qs.set('voterId', params.voterId);
    if (params.nrc) qs.set('nrc', params.nrc);
    if (params.name) qs.set('name', params.name);
    if (params.pollingStationId) qs.set('pollingStationId', params.pollingStationId);
    return request<VoterRollSearchResult>('GET', `/voter-roll/search?${qs.toString()}`, undefined, true);
  },

  remove: (pollingStationId: string) =>
    request<{ success: boolean }>('DELETE', `/voter-roll/${encodeURIComponent(pollingStationId)}`, undefined, true),
};

// ─── Live Streaming ───────────────────────────────────────────────────────────

export const streamApi = {
  list: (filters?: Record<string, string>) => {
    const qs = filters ? '?' + new URLSearchParams(filters).toString() : '';
    return request<{ streams: unknown[]; count: number }>('GET', `/streams${qs}`);
  },

  get: (id: string) =>
    request<{ stream: unknown }>('GET', `/streams/${id}`),

  create: (data: Record<string, unknown>) =>
    request<{ success: boolean; stream: unknown }>('POST', '/streams', data, true),

  update: (id: string, data: Record<string, unknown>) =>
    request<{ success: boolean; stream: unknown }>('PATCH', `/streams/${id}`, data, true),

  setStatus: (id: string, status: string) =>
    request<{ success: boolean; stream: unknown }>('PATCH', `/streams/${id}/status`, { status }, true),

  delete: (id: string) =>
    request<{ success: boolean }>('DELETE', `/streams/${id}`, undefined, true),

  stats: () =>
    request<{ stats: unknown }>('GET', '/streams/stats', undefined, true),

  recordView: (id: string) =>
    request<{ success: boolean }>('POST', `/streams/${id}/view`),

  getComments: (id: string) =>
    request<{ comments: unknown[]; count: number }>('GET', `/streams/${id}/comments`),

  postComment: (id: string, name: string, message: string) =>
    request<{ success: boolean; comment: unknown }>('POST', `/streams/${id}/comments`, { name, message }),

  deleteComment: (streamId: string, commentId: string) =>
    request<{ success: boolean }>('DELETE', `/streams/${streamId}/comments/${commentId}`, undefined, true),
};

// ─── Results Engine ───────────────────────────────────────────────────────────

export type ElectionCategory = 'presidential' | 'parliament' | 'mayoral' | 'councillor';
export type LevelType = 'national' | 'province' | 'district' | 'constituency' | 'ward' | 'station';

export interface CandidateTally {
  candidateId: string;
  votes: number;
  percentage: number;
  rank: number;
  swing?: number;
}

export interface LevelResult {
  electionType: ElectionCategory;
  levelType: LevelType;
  levelId: string;
  stationsReporting: number;
  registeredVoters: number;
  totalVotesCast: number;
  validVotes: number;
  rejectedBallots: number;
  turnoutPercent: number;
  candidates: CandidateTally[];
  leadingCandidateId: string | null;
  margin: number;
  marginPercent: number;
  submissionBreakdown: { total: number; verified: number; pending: number; queried: number; rejected: number };
  computedAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  candidateId: string;
  totalVotes: number;
  percentage: number;
  stationsWon: number;
  provinceLeads: string[];
  swing: number | null;
}

export interface NationalLeaderboard {
  electionType: ElectionCategory;
  candidates: LeaderboardEntry[];
  totalStationsReporting: number;
  totalVotes: number;
  computedAt: string;
}

export interface CoverageStats {
  electionType: string;
  total: number;
  verified: number;
  pending: number;
  queried: number;
  rejected: number;
  verifiedPercent: number;
  byProvince: Record<string, { submitted: number; verified: number; pending: number; totalVotesCast: number }>;
  byDistrict: Record<string, { submitted: number; verified: number; pending: number; totalVotesCast: number }>;
  trend: { hour: string; submitted: number; verified: number; cumulative: number }[];
}

export interface Discrepancy {
  candidateId: string;
  bozVotes: number;
  eczVotes: number;
  diff: number;
  diffPercent: number;
}

export interface ComparisonResult {
  electionType: string;
  levelType: string;
  levelId: string;
  boz: LevelResult | null;
  ecz: unknown;
  discrepancies: Discrepancy[];
  totalVotesDiff: number;
  totalVotesDiffPercent: number;
  agreementPercent: number | null;
  flagged: boolean;
  message?: string;
}

export interface LiveFeedEntry {
  submissionId: string;
  pollingStationId: string;
  pollingStationName: string;
  electionType: ElectionCategory;
  provinceId: string;
  districtId: string;
  totalVotesCast: number;
  status: string;
  enteredBy: string;
  submittedAt: string;
  candidateCount: number;
  topCandidateId: string | null;
}

export interface HeatMapPoint {
  levelId: string;
  leadingCandidateId: string | null;
  votes: number;
  turnoutPercent: number;
  stationsReporting: number;
  totalVotesCast: number;
}

export interface VoteTrendPoint {
  hour: string;
  cumulativeVotes: Record<string, number>;
  cumulativeTotal: number;
}

export interface DashboardSummary {
  lastUpdated: string;
  elections: { presidential: LevelResult; parliament: LevelResult; mayoral: LevelResult; councillor: LevelResult };
  coverage: CoverageStats;
  recentActivity: LiveFeedEntry[];
}

export interface StationBreakdownRow {
  provinceId: string; provinceName: string;
  districtId: string; districtName: string;
  constituencyId: string; constituencyName: string;
  wardId: string; wardName: string;
  pollingStationId: string; pollingStationName: string;
  registeredVoters: number;
  rejectedBallots: number;
  candidateVotes: { candidateId: string; votes: number }[];
  status: string;
}

export const resultsApi = {
  dashboard: () =>
    request<{ summary: DashboardSummary }>('GET', '/results/dashboard'),

  exportBreakdown: (
    electionType: ElectionCategory,
    levelType: 'national' | LevelType,
    levelId?: string,
    stage?: 'provisional' | 'official',
    round?: 'round1' | 'runoff',
  ) => {
    const qs = new URLSearchParams();
    if (stage) qs.set('stage', stage);
    if (round) qs.set('round', round);
    const q = qs.toString();
    const idPart = levelId ? `/${encodeURIComponent(levelId)}` : '';
    return request<{ rows: StationBreakdownRow[]; count: number }>(
      'GET', `/results/export-breakdown/${electionType}/${levelType}${idPart}${q ? `?${q}` : ''}`
    );
  },

  national: (electionType: ElectionCategory, stage?: 'provisional' | 'official', round?: 'round1' | 'runoff', statuses?: string) => {
    const qs = new URLSearchParams();
    if (stage) qs.set('stage', stage);
    if (round) qs.set('round', round);
    if (statuses) qs.set('statuses', statuses);
    const q = qs.toString();
    return request<{ result: LevelResult }>('GET', `/results/national/${electionType}${q ? `?${q}` : ''}`);
  },

  level: (electionType: ElectionCategory, levelType: LevelType, levelId: string, stage?: 'provisional' | 'official', round?: 'round1' | 'runoff', statuses?: string) => {
    const qs = new URLSearchParams();
    if (stage) qs.set('stage', stage);
    if (round) qs.set('round', round);
    if (statuses) qs.set('statuses', statuses);
    const q = qs.toString();
    return request<{ result: LevelResult }>('GET', `/results/level/${electionType}/${levelType}/${encodeURIComponent(levelId)}${q ? `?${q}` : ''}`);
  },

  breakdownProvince: (electionType: ElectionCategory) =>
    request<{ breakdown: Record<string, LevelResult> }>('GET', `/results/breakdown/${electionType}/province`),

  breakdownDistrict: (electionType: ElectionCategory, provinceId: string) =>
    request<{ breakdown: Record<string, LevelResult> }>('GET', `/results/breakdown/${electionType}/district/${encodeURIComponent(provinceId)}`),

  breakdownConstituency: (electionType: ElectionCategory, districtId: string) =>
    request<{ breakdown: Record<string, LevelResult> }>('GET', `/results/breakdown/${electionType}/constituency/${encodeURIComponent(districtId)}`),

  breakdownWard: (electionType: ElectionCategory, constituencyId: string) =>
    request<{ breakdown: Record<string, LevelResult> }>('GET', `/results/breakdown/${electionType}/ward/${encodeURIComponent(constituencyId)}`),

  declaredConstituencies: (electionType: ElectionCategory, stage?: 'official') =>
    request<{ constituencies: (LevelResult & { levelName: string; districtId?: string; districtName?: string; provinceId?: string; provinceName?: string; isDirectEntry: boolean })[] }>(
      'GET', `/results/declared-constituencies/${electionType}${stage ? `?stage=${stage}` : ''}`
    ),

  leaderboard: (electionType: ElectionCategory) =>
    request<{ leaderboard: NationalLeaderboard }>('GET', `/results/leaderboard/${electionType}`),

  coverage: (electionType?: ElectionCategory) =>
    request<{ stats: CoverageStats }>('GET', `/results/coverage${electionType ? `?electionType=${electionType}` : ''}`),

  compare: (electionType: ElectionCategory, levelType: LevelType, levelId: string) =>
    request<{ comparison: ComparisonResult }>('GET', `/results/compare/${electionType}/${levelType}/${encodeURIComponent(levelId)}`, undefined, true),

  heatmap: (electionType: ElectionCategory) =>
    request<{ heatmap: HeatMapPoint[] }>('GET', `/results/heatmap/${electionType}`),

  trend: (electionType: ElectionCategory, levelType?: LevelType, levelId?: string) => {
    const qs = new URLSearchParams();
    if (levelType) qs.set('levelType', levelType);
    if (levelId) qs.set('levelId', levelId);
    const q = qs.toString();
    return request<{ trend: VoteTrendPoint[] }>('GET', `/results/trend/${electionType}${q ? `?${q}` : ''}`);
  },

  liveFeed: (limit?: number, electionType?: ElectionCategory) => {
    const qs = new URLSearchParams();
    if (limit) qs.set('limit', String(limit));
    if (electionType) qs.set('electionType', electionType);
    const q = qs.toString();
    return request<{ feed: LiveFeedEntry[] }>('GET', `/results/live-feed${q ? `?${q}` : ''}`);
  },

  invalidateCache: (pattern?: string) =>
    request<{ success: boolean }>('POST', '/results/cache/invalidate', { pattern }, true),
};

// ─── Presidential runoff config + concluded-election archive ────────────────
export interface PresidentialElectionConfig {
  round: 'round1' | 'runoff';
  runoffCandidateIds: string[];
  year: number;
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface ArchiveEntrySummary {
  id: string;
  electionType: ElectionCategory;
  year: number;
  round: 'round1' | 'runoff';
  label: string;
  archivedAt: string;
  archivedBy: string;
}

export interface ArchiveEntryDetail extends ArchiveEntrySummary {
  result: LevelResult;
}

export const presidentialElectionApi = {
  getConfig: () => request<{ config: PresidentialElectionConfig }>('GET', '/elections/presidential/config'),

  updateConfig: (patch: { round?: 'round1' | 'runoff'; runoffCandidateIds?: string[]; year?: number }) =>
    request<{ success: boolean; config: PresidentialElectionConfig }>('PATCH', '/elections/presidential/config', patch, true),
};

export const electionArchiveApi = {
  list: (electionType: ElectionCategory) =>
    request<{ entries: ArchiveEntrySummary[] }>('GET', `/elections/${electionType}/archive`),

  get: (electionType: ElectionCategory, id: string) =>
    request<{ entry: ArchiveEntryDetail }>('GET', `/elections/${electionType}/archive/${id}`),

  archiveNow: (electionType: ElectionCategory, payload: { year: number; round?: 'round1' | 'runoff'; label?: string }) =>
    request<{ success: boolean; entry: ArchiveEntryDetail }>('POST', `/elections/${electionType}/archive`, payload, true),
};

// ─── News & Posts ─────────────────────────────────────────────────────────────

export type PostCategory = 'NEWS' | 'ANNOUNCEMENT' | 'PRESS_RELEASE' | 'CAMPAIGN_UPDATE' | 'PROBLEMS' | 'MEDIA';
export type PostStatus = 'draft' | 'published' | 'archived';

export interface Post {
  id: string;
  title: string;
  slug: string;
  category: PostCategory;
  status: PostStatus;
  summary: string;
  body: string;
  coverImageUrl?: string;
  hasCustomImage: boolean;
  tags: string[];
  featured: boolean;
  author: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
  viewCount: number;
  sources?: { name: string; url: string }[];
  /** Only for the articles about problems and solutions: the subject, and the parties that were in government. */
  topic?: string;
  era?: string;
}

export interface PostListItem extends Omit<Post, 'body'> {}

export interface NewsStats {
  total: number;
  published: number;
  drafts: number;
  archived: number;
  featured: number;
  byCategory: Record<string, number>;
}

export const newsApi = {
  postImageUrl: (id: string) => `${BASE}/news/posts/${id}/image`,

  listPosts: (params?: { category?: PostCategory; status?: PostStatus | 'all'; featured?: boolean; search?: string; limit?: number; offset?: number }) => {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.status)   qs.set('status', params.status);
    if (params?.featured !== undefined) qs.set('featured', String(params.featured));
    if (params?.search)   qs.set('search', params.search);
    if (params?.limit)    qs.set('limit', String(params.limit));
    if (params?.offset)   qs.set('offset', String(params.offset));
    const q = qs.toString();
    return request<{ posts: PostListItem[]; total: number }>('GET', `/news/posts${q ? '?' + q : ''}`, undefined, false);
  },

  getPost: (id: string) =>
    request<{ post: Post }>('GET', `/news/posts/${id}`),

  getStats: () =>
    request<NewsStats>('GET', '/news/posts/stats', undefined, true),

  createPost: (data: Partial<Post> & { imageDataUrl?: string }) =>
    request<{ success: boolean; post: Post }>('POST', '/news/posts', data, true),

  updatePost: (id: string, patch: Partial<Post> & { imageDataUrl?: string }) =>
    request<{ success: boolean; post: Post }>('PATCH', `/news/posts/${id}`, patch, true),

  uploadImage: (id: string, imageDataUrl: string) =>
    request<{ success: boolean }>('PATCH', `/news/posts/${id}/image`, { imageDataUrl }, true),

  publish: (id: string) =>
    request<{ success: boolean; post: Post }>('PATCH', `/news/posts/${id}/publish`, {}, true),

  unpublish: (id: string) =>
    request<{ success: boolean; post: Post }>('PATCH', `/news/posts/${id}/unpublish`, {}, true),

  restore: (id: string) =>
    request<{ success: boolean; post: Post }>('PATCH', `/news/posts/${id}/restore`, {}, true),

  archivePost: (id: string) =>
    request<{ success: boolean }>('DELETE', `/news/posts/${id}`, undefined, true),

  hardDeletePost: (id: string) =>
    request<{ success: boolean }>('DELETE', `/news/posts/${id}/hard`, undefined, true),
};

// ─── Membership ───────────────────────────────────────────────────────────────

export type MemberStatus = 'active' | 'suspended' | 'expired' | 'pending';
export type MemberTier   = 'basic' | 'standard' | 'gold' | 'platinum';

export interface Member {
  id: string;
  membershipNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  nationalId?: string;
  dob?: string;
  gender?: string;
  province: string;
  district: string;
  constituency: string;
  ward: string;
  pollingStation?: string;
  address?: string;
  status: MemberStatus;
  tier: MemberTier;
  joinDate: string;
  subscriptionExpiry?: string;
  adoptionGranted: boolean;
  adoptionGrantedAt?: string;
  adoptionGrantedBy?: string;
  adoptionGrantedByTitle?: string;
  adoptionReason?: string;
  adoptionCertNumber?: string;
  electionPosition?: 'presidential' | 'mp' | 'mayoral' | 'councillor';
  electionYear?: number;
  adoptionProvince?: string;
  adoptionDistrict?: string;
  adoptionConstituency?: string;
  adoptionWard?: string;
  appointmentGranted?: boolean;
  appointmentGrantedAt?: string;
  appointmentGrantedBy?: string;
  appointmentGrantedByTitle?: string;
  appointmentNumber?: string;
  appointmentPosition?: string;
  appointmentLevel?: 'national' | 'provincial' | 'district' | 'constituency' | 'ward';
  appointmentProvince?: string;
  appointmentDistrict?: string;
  appointmentConstituency?: string;
  appointmentWard?: string;
  appointmentTermYears?: number;
  appointmentEffectiveDate?: string;
  shopOrderIds: string[];
  memberDiscountPct: number;
  createdAt: string;
  updatedAt: string;
}

export interface MemberStats {
  total: number;
  active: number;
  adoptionGranted: number;
  byTier: Record<MemberTier, number>;
  byProvince: Record<string, number>;
}

export interface MembershipCert {
  certificateType: 'membership';
  membershipNumber: string;
  fullName: string;
  tier: string;
  province: string;
  district: string;
  constituency: string;
  ward: string;
  joinDate: string;
  status: string;
  issuedAt: string;
}

export interface MembershipCardInfo {
  id: string;
  certificateType: 'card';
  membershipNumber: string;
  fullName: string;
  tier: string;
  joinDate: string;
  photoDataUrl: string | null;
}

export interface AdoptionCert {
  eligible: boolean;
  reason?: string;
  certificateType?: 'adoption';
  membershipNumber?: string;
  adoptionCertNumber?: string;
  fullName?: string;
  tier?: string;
  province?: string;
  district?: string;
  constituency?: string;
  ward?: string;
  joinDate?: string;
  electionPosition?: 'presidential' | 'mp' | 'mayoral' | 'councillor';
  electionYear?: number;
  adoptionProvince?: string;
  adoptionDistrict?: string;
  adoptionConstituency?: string;
  adoptionWard?: string;
  adoptionGrantedAt?: string;
  adoptionGrantedBy?: string;
  adoptionGrantedByTitle?: string;
  adoptionReason?: string;
  issuedAt?: string;
}

export interface AppointmentCert {
  eligible: boolean;
  reason?: string;
  certificateType?: 'appointment';
  membershipNumber?: string;
  appointmentNumber?: string;
  fullName?: string;
  appointmentPosition?: string;
  appointmentLevel?: 'national' | 'provincial' | 'district' | 'constituency' | 'ward';
  appointmentProvince?: string;
  appointmentDistrict?: string;
  appointmentConstituency?: string;
  appointmentWard?: string;
  appointmentTermYears?: number;
  appointmentEffectiveDate?: string;
  appointmentGrantedAt?: string;
  appointmentGrantedBy?: string;
  appointmentGrantedByTitle?: string;
  issuedAt?: string;
}

export const membershipApi = {
  register: (data: Partial<Member>) =>
    request<{ success: boolean; member: Member }>('POST', '/membership/register', data),

  getMe: (emailOrNumber: string, byNumber = false) => {
    const qs = byNumber ? `number=${encodeURIComponent(emailOrNumber)}` : `email=${encodeURIComponent(emailOrNumber)}`;
    return request<{ member: Member; eligibility: { membership: { eligible: boolean; reason?: string }; adoption: { eligible: boolean; reason?: string } } }>('GET', `/membership/me?${qs}`, undefined, true);
  },

  listMembers: (params?: { status?: MemberStatus; tier?: MemberTier; province?: string; search?: string; adopted?: boolean; limit?: number; offset?: number }) => {
    const qs = new URLSearchParams();
    if (params?.status)   qs.set('status', params.status);
    if (params?.tier)     qs.set('tier', params.tier);
    if (params?.province) qs.set('province', params.province);
    if (params?.search)   qs.set('search', params.search);
    if (params?.adopted !== undefined) qs.set('adopted', String(params.adopted));
    if (params?.limit)    qs.set('limit', String(params.limit));
    if (params?.offset)   qs.set('offset', String(params.offset));
    const q = qs.toString();
    return request<{ members: Member[]; total: number }>('GET', `/membership/members${q ? '?' + q : ''}`, undefined, true);
  },

  getMember: (id: string) =>
    request<{ member: Member }>('GET', `/membership/members/${id}`, undefined, true),

  updateMember: (id: string, patch: Partial<Member>) =>
    request<{ success: boolean; member: Member }>('PATCH', `/membership/members/${id}`, patch, true),

  grantAdoption: (id: string, data: {
    grantedBy: string;
    grantedByTitle?: string;
    electionPosition: 'presidential' | 'mp' | 'mayoral' | 'councillor';
    electionYear: number;
    adoptionProvince?: string;
    adoptionDistrict?: string;
    adoptionConstituency?: string;
    adoptionWard?: string;
    reason?: string;
  }) =>
    request<{ success: boolean; member: Member }>('POST', `/membership/members/${id}/grant-adoption`, data, true),

  revokeAdoption: (id: string) =>
    request<{ success: boolean; member: Member }>('POST', `/membership/members/${id}/revoke-adoption`, {}, true),

  grantAppointment: (id: string, data: {
    grantedBy: string;
    grantedByTitle?: string;
    appointmentPosition: string;
    appointmentLevel: 'national' | 'provincial' | 'district' | 'constituency' | 'ward';
    appointmentProvince?: string;
    appointmentDistrict?: string;
    appointmentConstituency?: string;
    appointmentWard?: string;
    appointmentTermYears: number;
    appointmentEffectiveDate: string;
  }) =>
    request<{ success: boolean; member: Member }>('POST', `/membership/members/${id}/grant-appointment`, data, true),

  revokeAppointment: (id: string) =>
    request<{ success: boolean; member: Member }>('POST', `/membership/members/${id}/revoke-appointment`, {}, true),

  linkOrder: (id: string, orderId: string) =>
    request<{ success: boolean }>('POST', `/membership/members/${id}/link-order`, { orderId }, true),

  getStats: () =>
    request<MemberStats>('GET', '/membership/stats', undefined, true),

  getMyProfile: () =>
    request<{ member: Member }>('GET', '/membership/my-profile', undefined, true),

  updateMyProfile: (patch: Partial<Member>) =>
    request<{ success: boolean; member: Member }>('PATCH', '/membership/my-profile', patch, true),

  getMembershipCert: (emailOrNumber: string, byNumber = false) => {
    const qs = byNumber ? `number=${encodeURIComponent(emailOrNumber)}` : `email=${encodeURIComponent(emailOrNumber)}`;
    return request<MembershipCert>('GET', `/membership/certificate/membership?${qs}`, undefined, true);
  },

  getMembershipCard: (emailOrNumber: string, byNumber = false) => {
    const qs = byNumber ? `number=${encodeURIComponent(emailOrNumber)}` : `email=${encodeURIComponent(emailOrNumber)}`;
    return request<MembershipCardInfo>('GET', `/membership/certificate/card?${qs}`, undefined, true);
  },

  getAdoptionCert: (emailOrNumber: string, byNumber = false) => {
    const qs = byNumber ? `number=${encodeURIComponent(emailOrNumber)}` : `email=${encodeURIComponent(emailOrNumber)}`;
    return request<AdoptionCert>('GET', `/membership/certificate/adoption?${qs}`, undefined, true);
  },

  getAppointmentCert: (emailOrNumber: string, byNumber = false) => {
    const qs = byNumber ? `number=${encodeURIComponent(emailOrNumber)}` : `email=${encodeURIComponent(emailOrNumber)}`;
    return request<AppointmentCert>('GET', `/membership/certificate/appointment?${qs}`, undefined, true);
  },

  getCertificatePdfUrl: (memberId: string) => `${BASE}/membership/members/${memberId}/certificate.pdf`,

  getCardPdfUrl: (memberId: string) => `${BASE}/membership/members/${memberId}/card.pdf`,

  getAdoptionCertificatePdfUrl: (memberId: string) => `${BASE}/membership/members/${memberId}/adoption-certificate.pdf`,

  getAppointmentCertificatePdfUrl: (memberId: string) => `${BASE}/membership/members/${memberId}/appointment-certificate.pdf`,
};

// ─── Leadership ───────────────────────────────────────────────────────────────

export type LeaderTier = 'national' | 'provincial' | 'district' | 'youth' | 'women';

export interface Leader {
  id: string;
  tier: LeaderTier;
  name: string;
  position: string;
  description: string;
  province?: string;
  district?: string;
  order: number;
  hasCustomImage: boolean;
  imageUrl?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export const leadershipApi = {
  imageUrl: (id: string) => `${BASE}/leadership/${id}/image`,

  list: (params?: { tier?: LeaderTier; province?: string; includeInactive?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.tier)    qs.set('tier', params.tier);
    if (params?.province) qs.set('province', params.province);
    if (params?.includeInactive) qs.set('includeInactive', 'true');
    const q = qs.toString();
    return request<{ leaders: Leader[] }>('GET', `/leadership${q ? '?' + q : ''}`);
  },

  get: (id: string) =>
    request<{ leader: Leader }>('GET', `/leadership/${id}`),

  create: (data: Partial<Leader> & { imageDataUrl?: string }) =>
    request<{ success: boolean; leader: Leader }>('POST', '/leadership', data, true),

  update: (id: string, patch: Partial<Leader> & { imageDataUrl?: string }) =>
    request<{ success: boolean; leader: Leader }>('PATCH', `/leadership/${id}`, patch, true),

  uploadImage: (id: string, imageDataUrl: string) =>
    request<{ success: boolean }>('PATCH', `/leadership/${id}/image`, { imageDataUrl }, true),

  reorder: (orderedIds: string[]) =>
    request<{ success: boolean }>('POST', '/leadership/reorder', { orderedIds }, true),

  deactivate: (id: string) =>
    request<{ success: boolean }>('DELETE', `/leadership/${id}`, undefined, true),

  hardDelete: (id: string) =>
    request<{ success: boolean }>('DELETE', `/leadership/${id}/hard`, undefined, true),

  seed: () =>
    request<{ success: boolean; seeded: number; skipped: number }>('POST', '/leadership/seed', {}, true),
};

// ─── OTP ──────────────────────────────────────────────────────────────────────

export const otpApi = {
  send: (recipient: string, type: 'sms' | 'email', purpose: string) =>
    request<{ success: boolean; otpId: string; expiresAt: string }>('POST', '/otp/send', { recipient, type, purpose }),

  verify: (recipient: string, code: string, purpose: string) =>
    request<{ success: boolean; verified: boolean }>('POST', '/otp/verify', { recipient, code, purpose }),
};

// ─── Chambers ────────────────────────────────────────────────────────────────

export type AmendmentStatus = 'pending' | 'approved' | 'rejected';
export type AmendmentField =
  | 'name' | 'location' | 'description' | 'contactEmail' | 'contactPhone'
  | 'website' | 'sectors' | 'memberBusinesses' | 'wardId' | 'districtId' | 'provinceId';

export interface ChamberInfo {
  id: string;
  name: string;
  location: string;
  wardId?: string;
  districtId?: string;
  provinceId?: string;
  type: 'ward' | 'district' | 'provincial' | 'national';
  established?: string;
  memberBusinesses?: number;
  contactEmail?: string;
  contactPhone?: string;
  website?: string;
  description?: string;
  sectors: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ChamberAmendment {
  id: string;
  chamberId: string;
  chamberName: string;
  submittedBy: string;
  submittedAt: string;
  status: AmendmentStatus;
  field: AmendmentField;
  fieldLabel: string;
  currentValue: string;
  proposedValue: string;
  reason: string;
  reviewedBy?: string;
  reviewedAt?: string;
  adminNote?: string;
}

export interface ChamberStats {
  total: number;
  byType: Record<string, number>;
  pendingAmendments: number;
}

export const chambersApi = {
  list: (params?: { type?: string; wardId?: string; districtId?: string; provinceId?: string }) => {
    const qs = new URLSearchParams();
    if (params?.type)       qs.set('type', params.type);
    if (params?.wardId)     qs.set('wardId', params.wardId);
    if (params?.districtId) qs.set('districtId', params.districtId);
    if (params?.provinceId) qs.set('provinceId', params.provinceId);
    const q = qs.toString();
    return request<{ chambers: ChamberInfo[] }>('GET', `/chambers${q ? '?' + q : ''}`, undefined, true);
  },

  get: (id: string) =>
    request<{ chamber: ChamberInfo }>('GET', `/chambers/${id}`, undefined, true),

  getByWard: (wardId: string) =>
    request<{ success: boolean; chamber: ChamberInfo | null }>('GET', `/chambers/ward/${wardId}`, undefined, true),

  create: (data: Partial<ChamberInfo>) =>
    request<{ success: boolean; chamber: ChamberInfo }>('POST', '/chambers', data, true),

  update: (id: string, data: Partial<ChamberInfo>) =>
    request<{ success: boolean; chamber: ChamberInfo }>('PATCH', `/chambers/${id}`, data, true),

  getStats: () =>
    request<{ success: boolean; stats: ChamberStats }>('GET', '/chambers/stats', undefined, true),

  // Amendments
  submitAmendment: (data: {
    chamberId: string;
    chamberName: string;
    field: AmendmentField;
    fieldLabel: string;
    currentValue: string;
    proposedValue: string;
    reason: string;
  }) => request<{ success: boolean; amendment: ChamberAmendment }>('POST', '/chambers/amendments', data, true),

  listAmendments: (params?: { chamberId?: string; status?: AmendmentStatus }) => {
    const qs = new URLSearchParams();
    if (params?.chamberId) qs.set('chamberId', params.chamberId);
    if (params?.status)    qs.set('status', params.status);
    const q = qs.toString();
    return request<{ amendments: ChamberAmendment[]; total: number }>('GET', `/chambers/amendments${q ? '?' + q : ''}`, undefined, true);
  },

  reviewAmendment: (id: string, decision: 'approved' | 'rejected', adminNote?: string) =>
    request<{ success: boolean; amendment: ChamberAmendment }>('PATCH', `/chambers/amendments/${id}/review`, { decision, adminNote }, true),
};

// ─── Registration Approval ────────────────────────────────────────────────────

export type RegStatus = 'pending' | 'approved' | 'rejected';
export type RegType   = 'member' | 'cooperative' | 'internship' | 'agent';

export interface MemberReg {
  id: string;
  fullName: string;
  nrcId: string;
  phone: string;
  email?: string;
  province: string;
  district: string;
  constituency: string;
  ward: string;
  address: string;
  membershipType: string;
  status: RegStatus;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  notes?: string;
}

export interface CoopReg {
  id: string;
  cooperativeName: string;
  representativeName: string;
  phone: string;
  email?: string;
  province: string;
  district: string;
  ward: string;
  sector: string;
  memberCount: number;
  status: RegStatus;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  notes?: string;
}

export interface InternshipReg {
  id: string;
  fullName: string;
  membershipNumber: string;
  university: string;
  course: string;
  yearOfStudy: string;
  phone: string;
  email?: string;
  status: RegStatus;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  notes?: string;
}

export interface AgentReg {
  id: string;
  fullName: string;
  nrcId: string;
  phone: string;
  email?: string;
  // The unified application form spans 7 tiers (super_national/national/
  // provincial/district/constituency/ward/agent) — role/roleLabel/scopeType/
  // scopeId/scopeName describe which tier and which specific area was
  // applied for. province/district/pollingStation are also still sent for
  // display convenience but scopeName is the authoritative "where".
  role?: string;
  roleLabel?: string;
  scopeType?: string;
  scopeId?: string;
  scopeName?: string;
  province: string;
  district?: string;
  constituency?: string;
  ward?: string;
  pollingStation?: string;
  status: RegStatus;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  notes?: string;
  username?: string;
  loginGranted?: boolean;
  membershipNumber?: string;
  accountCreationFailed?: boolean;
  accountCreationError?: string;
}

export interface GeneratedCredentials {
  username: string;
  password: string;
  role: string;
  generatedAt: string;
}

export interface RegStats {
  member:      { pending: number; approved: number; rejected: number; total: number };
  cooperative: { pending: number; approved: number; rejected: number; total: number };
  internship:  { pending: number; approved: number; rejected: number; total: number };
  agent:       { pending: number; approved: number; rejected: number; total: number };
}

export interface CoopCertificateMember {
  position: number;
  membershipNumber: string;
  fullName: string | null;
}

export interface CoopCertificate {
  isSample?: boolean;
  certificateNo: string;
  registrationNumber: string;
  dateOfIssue: string;
  dateOfRegistration: string;
  cooperativeName: string;
  legalStatus: string;
  typeOfCooperative: string;
  registeredOffice: string;
  contactPerson: string;
  contactPhone: string;
  memberCount: number;
  members: CoopCertificateMember[];
}

export const registrationApi = {
  getStats: () =>
    request<{ success: boolean; stats: RegStats }>('GET', '/registrations/stats', undefined, true),

  getCoopCertificate: (coopId?: string) =>
    request<{ certificate: CoopCertificate }>('GET', `/coop/certificate${coopId ? `?coopId=${encodeURIComponent(coopId)}` : ''}`, undefined, true),

  // Self-service: the logged-in applicant's own registration record, found
  // via their own auth token rather than an admin passing an id. Same
  // pattern as GET /membership/my-profile.
  mySelf: (type: 'cooperative' | 'chamber' | 'internship' | 'intlparty') =>
    request<{ registration: Record<string, unknown> }>('GET', `/registrations/${type}/my`, undefined, true),
  updateMySelf: (type: 'cooperative' | 'chamber' | 'internship' | 'intlparty', patch: Record<string, unknown>) =>
    request<{ success: boolean; registration: Record<string, unknown> }>('PATCH', `/registrations/${type}/my`, patch, true),

  // Member
  listMembers: (status?: RegStatus) => {
    const q = status ? `?status=${status}` : '';
    return request<{ registrations: MemberReg[]; count: number }>('GET', `/registrations/member${q}`, undefined, true);
  },
  approveMember: (id: string, status: RegStatus, notes?: string) =>
    request<{ success: boolean; registration: MemberReg; credentials: GeneratedCredentials | null; activated?: boolean }>('PATCH', `/registrations/member/${id}/status`, { status, notes }, true),
  getMemberCredentials: (id: string) =>
    request<{ success: boolean; credentials: GeneratedCredentials | null; fullName?: string; activated?: boolean; username?: string; message?: string }>('GET', `/registrations/member/${id}/credentials`),

  // Cooperative
  listCoops: (status?: RegStatus) => {
    const q = status ? `?status=${status}` : '';
    return request<{ registrations: CoopReg[]; count: number }>('GET', `/registrations/cooperative${q}`, undefined, true);
  },
  approveCoop: (id: string, status: RegStatus, notes?: string) =>
    request<{ success: boolean; registration: CoopReg; credentials: GeneratedCredentials | null; activated?: boolean }>('PATCH', `/registrations/cooperative/${id}/status`, { status, notes }, true),
  getCoopCredentials: (id: string) =>
    request<{ success: boolean; credentials: GeneratedCredentials | null; fullName?: string; activated?: boolean; username?: string; message?: string }>('GET', `/registrations/cooperative/${id}/credentials`),

  // Internship
  listInterns: (status?: RegStatus) => {
    const q = status ? `?status=${status}` : '';
    return request<{ applications: InternshipReg[]; count: number }>('GET', `/registrations/internship${q}`, undefined, true);
  },
  approveIntern: (id: string, status: RegStatus, notes?: string) =>
    request<{ success: boolean; application: InternshipReg; credentials: GeneratedCredentials | null }>('PATCH', `/registrations/internship/${id}/status`, { status, notes }, true),
  getInternCredentials: (id: string) =>
    request<{ success: boolean; credentials: GeneratedCredentials | null; fullName?: string; activated?: boolean; username?: string; message?: string }>('GET', `/registrations/internship/${id}/credentials`),

  // Agent
  listAgents: (status?: RegStatus) => {
    const q = status ? `?status=${status}` : '';
    return request<{ applications: AgentReg[]; count: number }>('GET', `/registrations/agent${q}`, undefined, true);
  },
  approveAgent: (id: string, status: RegStatus, notes?: string) =>
    request<{ success: boolean; application: AgentReg; credentials: GeneratedCredentials | null; activated?: boolean }>('PATCH', `/registrations/agent/${id}/status`, { status, notes }, true),
  getAgentCredentials: (id: string) =>
    request<{ success: boolean; credentials: GeneratedCredentials | null; fullName?: string; activated?: boolean; username?: string; message?: string }>('GET', `/registrations/agent/${id}/credentials`),

  // Grant / revoke login access
  grantLogin: (type: 'member' | 'cooperative' | 'internship' | 'agent', id: string, opts?: { username?: string; password?: string }) =>
    request<{ success: boolean; credentials: GeneratedCredentials & { alreadyExists?: boolean } }>('POST', `/registrations/${type}/${id}/grant-login`, opts || {}, true),
  revokeLogin: (type: 'member' | 'cooperative' | 'internship' | 'agent', id: string) =>
    request<{ success: boolean; message: string }>('DELETE', `/registrations/${type}/${id}/grant-login`, undefined, true),

  // Selfie retrieval (admin only)
  getMemberSelfie: (id: string) =>
    request<{ success: boolean; dataUrl: string; storedAt: string }>('GET', `/registrations/member/${id}/selfie`, undefined, true),
  getCoopSelfie: (id: string) =>
    request<{ success: boolean; dataUrl: string; storedAt: string }>('GET', `/registrations/cooperative/${id}/selfie`, undefined, true),
  getInternSelfie: (id: string) =>
    request<{ success: boolean; dataUrl: string; storedAt: string }>('GET', `/registrations/internship/${id}/selfie`, undefined, true),
  getAgentSelfie: (id: string) =>
    request<{ success: boolean; dataUrl: string; storedAt: string }>('GET', `/registrations/agent/${id}/selfie`, undefined, true),

  submitCooperative: (data: Record<string, unknown>) =>
    request<{ success: boolean; registration: CoopReg }>('POST', '/registrations/cooperative', data),
  submitInternship: (data: Record<string, unknown>) =>
    request<{ success: boolean; application: InternshipReg }>('POST', '/registrations/internship', data),
  submitChamber: (data: Record<string, unknown>) =>
    request<{ success: boolean; registration: Record<string, unknown> }>('POST', '/registrations/chamber', data),
  getChamberCredentials: (id: string) =>
    request<{ success: boolean; credentials: { username: string; password: string } | null; activated?: boolean; username?: string; message?: string }>(
      'GET', `/registrations/chamber/${id}/credentials`
    ),

  submitIntlParty: (data: Record<string, unknown>) =>
    request<{ success: boolean; registration: Record<string, unknown> }>('POST', '/registrations/intlparty', data),
  getIntlPartyCredentials: (id: string) =>
    request<{ success: boolean; credentials: { username: string; password: string } | null; activated?: boolean; username?: string; message?: string }>(
      'GET', `/registrations/intlparty/${id}/credentials`
    ),

  // Membership validation (public — called before form submission)
  validateMembership: (number: string) =>
    request<{ valid: boolean; fullName?: string; membershipNumber?: string; status?: string; error?: string }>(
      'GET', `/registrations/validate-membership?number=${encodeURIComponent(number)}`
    ),
  validateMemberships: (numbers: string[]) =>
    request<{ results: Record<string, { valid: boolean; fullName?: string; error?: string }>; invalidCount: number; invalidNumbers: string[] }>(
      'POST', '/registrations/validate-memberships', { numbers }
    ),
};

// ─── Cooperative equipment / exports / investors ───────────────────────────────
// Real replacements for the dashboards' old hardcoded EQUIPMENT_APPROVED,
// EQUIPMENT_APPLIED, EXPORTS, and INVESTORS mock arrays.
export interface EquipmentRecord {
  id: string; name: string; category: string; condition: string;
  status: 'pending' | 'under_review' | 'approved' | 'rejected';
  appliedDate: string; approvedDate: string | null; assignedBy: string | null;
  justification?: string; reviewNotes?: string | null;
}
export interface ExportRecord {
  id: string; product: string; destination: string; quantity: string; value: string;
  date: string; status: string;
}
export interface InvestorRecord {
  id: string; name: string; country?: string; sector?: string;
  contactPerson?: string; phone?: string; email?: string;
  investmentInterest?: string; status: string;
}
export interface WardCoordinator {
  wardId: string; name: string; title: string; phone?: string; email?: string;
  availableHours?: string; note?: string;
}

export const orgResourcesApi = {
  listEquipment: () => request<{ equipment: EquipmentRecord[] }>('GET', '/coop/equipment', undefined, true),
  applyForEquipment: (data: { name: string; category: string; condition?: string; justification?: string }) =>
    request<{ success: boolean; equipment: EquipmentRecord }>('POST', '/coop/equipment', data, true),

  listExports: () => request<{ exports: ExportRecord[] }>('GET', '/coop/exports', undefined, true),
  logExport: (data: { product: string; destination: string; quantity: string; value: string; date?: string; status?: string }) =>
    request<{ success: boolean; export: ExportRecord }>('POST', '/coop/exports', data, true),
  updateExport: (id: string, patch: Partial<ExportRecord>) =>
    request<{ success: boolean; export: ExportRecord }>('PATCH', `/coop/exports/${id}`, patch, true),

  coopInvestors: () => request<{ investors: InvestorRecord[] }>('GET', '/coop/investors', undefined, true),
  chamberInvestors: () => request<{ investors: InvestorRecord[] }>('GET', '/chamber/investors', undefined, true),

  chamberCooperatives: () => request<{ cooperatives: Record<string, unknown>[]; ward: string }>('GET', '/chamber/cooperatives', undefined, true),
  internshipCooperatives: () => request<{ cooperatives: Record<string, unknown>[]; district: string }>('GET', '/internship/cooperatives', undefined, true),
  internshipChamber: () => request<{ chamber: Record<string, unknown> | null; district: string }>('GET', '/internship/chamber', undefined, true),

  wardCoordinator: () => request<{ coordinator: WardCoordinator }>('GET', '/chamber/ward-coordinator', undefined, true),

  // Admin management
  adminListEquipment: (status?: string) => request<{ equipment: EquipmentRecord[] }>('GET', `/admin/equipment${status ? `?status=${status}` : ''}`, undefined, true),
  adminUpdateEquipmentStatus: (id: string, status: string, assignedBy?: string, reviewNotes?: string) =>
    request<{ success: boolean; equipment: EquipmentRecord }>('PATCH', `/admin/equipment/${id}/status`, { status, assignedBy, reviewNotes }, true),
  adminListInvestors: () => request<{ investors: InvestorRecord[] }>('GET', '/admin/investors', undefined, true),
  adminCreateInvestor: (data: Partial<InvestorRecord> & { linkedType?: string; linkedId?: string; wardId?: string }) =>
    request<{ success: boolean; investor: InvestorRecord }>('POST', '/admin/investors', data, true),
  adminUpdateInvestor: (id: string, patch: Partial<InvestorRecord>) =>
    request<{ success: boolean; investor: InvestorRecord }>('PATCH', `/admin/investors/${id}`, patch, true),
  adminDeleteInvestor: (id: string) => request<{ success: boolean }>('DELETE', `/admin/investors/${id}`, undefined, true),
  adminSetWardCoordinator: (wardId: string, data: Partial<WardCoordinator>) =>
    request<{ success: boolean; coordinator: WardCoordinator }>('POST', `/admin/ward-coordinator/${encodeURIComponent(wardId)}`, data, true),
};

// ─── Security API ─────────────────────────────────────────────────────────────

export type AuditSeverity = 'info' | 'warn' | 'critical';

export interface AuditEvent {
  id: string;
  type: string;
  timestamp: string;
  actor?: string;
  ip?: string;
  userAgent?: string;
  target?: string;
  detail?: string;
  severity: AuditSeverity;
  metadata?: Record<string, unknown>;
}

export interface BlockedIP {
  ip: string;
  reason: string;
  blockedAt: string;
  expiresAt?: string;
  blockedBy?: string;
}

export interface ActiveSession {
  username: string;
  token: string;
  role: string;
  createdAt: string;
  expiresAt: number;
  ip?: string;
  userAgent?: string;
  valid: boolean;
}

export interface SecurityStats {
  lockedAccounts: number;
  blockedIPs: number;
  auditEntries: number;
  activeSessions: number;
  recentFailedLogins: number;
}

export const securityApi = {
  getStats: () =>
    request<{ success: boolean; stats: SecurityStats }>('GET', '/security/stats', undefined, true),

  getAuditLog: (params?: { type?: string; actor?: string; ip?: string; severity?: string; limit?: number; offset?: number }) => {
    const q = params ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)])).toString() : '';
    return request<{ success: boolean; events: AuditEvent[]; total: number }>('GET', `/security/audit-log${q}`, undefined, true);
  },

  getBlockedIPs: () =>
    request<{ success: boolean; blockedIPs: BlockedIP[]; count: number }>('GET', '/security/blocked-ips', undefined, true),

  blockIP: (ip: string, reason: string, durationHours?: number) =>
    request<{ success: boolean; message: string }>('POST', '/security/block-ip', { ip, reason, durationHours }, true),

  unblockIP: (ip: string) =>
    request<{ success: boolean; message: string }>('DELETE', `/security/block-ip/${encodeURIComponent(ip)}`, undefined, true),

  getSessions: () =>
    request<{ success: boolean; sessions: ActiveSession[]; count: number }>('GET', '/security/sessions', undefined, true),

  revokeAllSessions: () =>
    request<{ success: boolean; message: string }>('DELETE', '/security/sessions/all', undefined, true),

  unlockAccount: (username: string) =>
    request<{ success: boolean; message: string }>('POST', '/security/unlock-account', { username }, true),

  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ success: boolean; message: string }>('POST', '/security/change-password', { currentPassword, newPassword }, true),

  deactivateUser: (username: string) =>
    request<{ success: boolean; message: string }>('POST', '/security/deactivate-user', { username }, true),
};

// ─── Press Statements ─────────────────────────────────────────────────────────

export type PressType = 'press-release' | 'letter' | 'media-statement' | 'communique';

export interface PressStatement {
  id: string;
  type: PressType;
  title: string;
  summary: string;
  date: string;
  year: number;
  author?: string;
  tags?: string[];
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
  uploadedAt: string;
  updatedAt: string;
  downloadCount: number;
  published: boolean;
}

export interface PressUploadPayload {
  type: PressType;
  title: string;
  summary: string;
  date: string;
  author?: string;
  tags?: string[];
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  published?: boolean;
  pdfDataUrl: string;
}

export const pressApi = {
  /** Public: list published statements */
  list: (filters?: { type?: PressType; year?: number }) => {
    const qs = new URLSearchParams();
    if (filters?.type) qs.set('type', filters.type);
    if (filters?.year) qs.set('year', String(filters.year));
    const q = qs.toString();
    return request<{ success: boolean; statements: PressStatement[]; count: number }>('GET', `/press${q ? `?${q}` : ''}`);
  },

  /** Public: available years */
  years: () =>
    request<{ success: boolean; years: number[] }>('GET', '/press/years'),

  /** Admin: list all (including unpublished) */
  adminList: (filters?: { type?: PressType; year?: number }) => {
    const qs = new URLSearchParams();
    if (filters?.type) qs.set('type', filters.type);
    if (filters?.year) qs.set('year', String(filters.year));
    const q = qs.toString();
    return request<{ success: boolean; statements: PressStatement[]; count: number }>('GET', `/press/admin${q ? `?${q}` : ''}`, undefined, true);
  },

  /** Admin: upload new statement */
  upload: (payload: PressUploadPayload) =>
    request<{ success: boolean; statement: PressStatement }>('POST', '/press', payload as unknown as Record<string, unknown>, true),

  /** Admin: update metadata or PDF */
  update: (id: string, updates: Partial<PressUploadPayload>) =>
    request<{ success: boolean; statement: PressStatement }>('PATCH', `/press/${id}`, updates as unknown as Record<string, unknown>, true),

  /** Admin: delete */
  delete: (id: string) =>
    request<{ success: boolean; message: string }>('DELETE', `/press/${id}`, undefined, true),

  /** Public: download PDF (returns dataUrl) */
  download: (id: string) =>
    request<{ success: boolean; dataUrl: string; fileName: string; mimeType: string }>('GET', `/press/${id}/download`),
};

// ─── Previous elections (historical ECZ results uploaded by admins) ───────────

export type PastElectionType = 'general' | 'presidential-by-election' | 'parliamentary-by-election' | 'referendum' | 'local-government';

export interface PastElectionSummary {
  id: string;
  year: number;
  type: PastElectionType;
  title: string;
  date: string;
  published: boolean;
  updatedAt: string;
  winner: { candidate: string; party: string; pct: number } | null;
  topParty: { party: string; seats: number } | null;
  turnoutPct: number | null;
  hasPresidential: boolean;
  hasParliamentary: boolean;
  presidentialRows?: number;
  parliamentaryRows?: number;
  hasMayoral?: boolean;
  hasCouncillor?: boolean;
  mayoralRows?: number;
  councillorRows?: number;
}

export interface PastCandidateResult { candidate: string; party: string; votes: number; pct?: number }

export interface PastConstituency {
  province: string;
  district: string;
  constituency: string;
  totalVotes: number;
  winner: PastCandidateResult;
  margin: number | null;
  unopposed: boolean;
  candidates: PastCandidateResult[];
}

export interface PastElectionDetail {
  id: string;
  year: number;
  type: PastElectionType;
  title: string;
  date: string;
  sourceUrl: string;
  notes: string;
  summary: { registeredVoters: number; totalVotesCast: number; rejectedBallots: number; turnoutPct: number | null };
  published: boolean;
  updatedAt: string;
  presidential: PastCandidateResult[];
  levels: Record<PastLevel, boolean>;
  geography?: string | null;
  hasMayoral?: boolean;
  hasCouncillor?: boolean;
  constituencies: PastConstituency[];
  partySeats: { party: string; seats: number }[];
}

export type PastLevel = 'province' | 'district' | 'constituency' | 'ward' | 'station';

export interface PastPresidentialRow { candidate: string; party: string; votes: number; province?: string; district?: string; constituency?: string; ward?: string; station?: string; stationCode?: string; registered?: number; rejected?: number }

export interface PastFigures { validVotes: number; rejected: number | null; registered: number | null; totalCast: number; turnoutPct: number | null }

export interface PastDrillDown {
  id: string;
  levels: Record<PastLevel, boolean>;
  selection: Partial<Record<PastLevel, string>>;
  options: Record<PastLevel, string[]>;
  scope: { level: PastLevel | 'national'; name: string };
  figures: PastFigures;
  results: PastCandidateResult[];
  childLevel: PastLevel | null;
  children: (PastFigures & { name: string; note?: string; winner: PastCandidateResult | null; margin: number | null; hasResults?: boolean; results?: PastCandidateResult[] })[];
  /** Total votes cast in the area whose results are shown — the base for the percentages. */
  resultsTotalCast?: number;
  /** Set when the election uses official ECZ boundaries for its drop-downs. */
  geography?: { id: string; label: string };
  /** Lowest level the uploaded results go down to. */
  dataLevel?: PastLevel | null;
  /** When the selected area is below the published level: the area whose results are shown instead. */
  resultsFrom?: { level: PastLevel | 'national'; name: string } | null;
  unmatchedRows?: number;
}

export interface PastPlacementReport {
  geography: string | null; unmatched: number; samples: string[]; dataLevel: PastLevel | null;
  races?: Partial<Record<PastRace, { unmatched: number; samples: string[]; seatsWithResults: number }>>;
}

export type PastRace = 'parliamentary' | 'mayoral' | 'councillor';

export interface PastSeatResult {
  candidates: PastCandidateResult[];
  winner: PastCandidateResult | null;
  unopposed: boolean;
  margin: number | null;
  validVotes: number;
  rejected: number | null;
  registered: number | null;
  totalCast: number;
  turnoutPct: number | null;
}

export interface PastRaceDrill {
  id: string; year: number; title: string; date: string;
  race: PastRace;
  seatLevel: PastLevel;
  levels: Record<PastLevel, boolean>;
  options: Record<PastLevel, string[]>;
  selection: Partial<Record<PastLevel, string>>;
  scope: { level: PastLevel | 'national'; name: string };
  unmatchedRows: number;
  /** When a seat (constituency / district / ward) is selected. */
  seat?: { name: string; voters: number | null; hasResults: boolean; result: PastSeatResult | null };
  /** Above the seat level. */
  childLevel?: PastLevel | null;
  totals?: { seats: number; declared: number };
  tally?: { party: string; seats: number }[];
  breakdown?: { name: string; seats: number; declared: number; leading: { party: string; seats: number } | null; tally: { party: string; seats: number }[] }[];
  seats?: { name: string; path: string[]; sel: Partial<Record<PastLevel, string>>; winner: PastCandidateResult | null; unopposed: boolean; margin: number | null; turnoutPct: number | null; hasResults: boolean }[] | null;
}

export interface PastParliamentaryRow { province: string; district: string; constituency: string; candidate: string; party: string; votes: number; winner?: string }

export interface PastElectionRaw {
  id: string; year: number; type: PastElectionType; title: string; date: string; sourceUrl: string; notes: string;
  summary: { registeredVoters: number; totalVotesCast: number; rejectedBallots: number; turnoutPct: number | null };
  presidential: PastPresidentialRow[];
  parliamentary: (PastParliamentaryRow & { winner?: boolean | string })[];
  published: boolean;
  geography?: string | null;
  mayoral?: PastParliamentaryRow[];
  councillor?: PastParliamentaryRow[];
}

export interface PastElectionInput {
  id?: string;
  year: number;
  type: PastElectionType;
  title?: string;
  date?: string;
  sourceUrl?: string;
  notes?: string;
  summary?: { registeredVoters?: number | string; totalVotesCast?: number | string; rejectedBallots?: number | string; turnoutPct?: number | string };
  presidential?: PastPresidentialRow[];
  parliamentary?: PastParliamentaryRow[];
  /** 'merge' replaces only the provinces present in the upload; default replaces everything. */
  presidentialMode?: 'replace' | 'merge';
  mayoral?: PastPresidentialRow[];
  councillor?: PastPresidentialRow[];
  mayoralMode?: 'replace' | 'merge';
  councillorMode?: 'replace' | 'merge';
  /** Official boundary set for the drop-downs, e.g. 'zambia-2021'; '' = use the locations in the uploaded files. */
  geography?: string;
  parliamentaryMode?: 'replace' | 'merge';
  published?: boolean;
}

export const pastElectionsApi = {
  list: () => request<{ elections: PastElectionSummary[] }>('GET', '/results/history'),
  get: (id: string) => request<{ election: PastElectionDetail }>('GET', `/results/history/${encodeURIComponent(id)}`),
  race: (id: string, race: PastRace, sel: Partial<Record<PastLevel, string>>) => {
    const q = new URLSearchParams(Object.entries(sel).filter(([, v]) => v) as [string, string][]).toString();
    return request<PastRaceDrill>('GET', `/results/history/${encodeURIComponent(id)}/race/${race}${q ? `?${q}` : ''}`);
  },
  drill: (id: string, sel: Partial<Record<PastLevel, string>>) => {
    const q = new URLSearchParams(Object.entries(sel).filter(([, v]) => v) as [string, string][]).toString();
    return request<PastDrillDown>('GET', `/results/history/${encodeURIComponent(id)}/presidential${q ? `?${q}` : ''}`);
  },
  // Admin
  listAll: () => request<{ elections: PastElectionSummary[] }>('GET', '/results/history/admin/all', undefined, true),
  getRaw: (id: string) => request<{ election: PastElectionRaw }>('GET', `/results/history/admin/raw/${encodeURIComponent(id)}`, undefined, true),
  preview: (id: string) => request<{ election: PastElectionDetail }>('GET', `/results/history/${encodeURIComponent(id)}/preview`, undefined, true),
  save: (data: PastElectionInput) => request<{ success: boolean; election: PastElectionSummary; placement: PastPlacementReport | null }>('PUT', '/results/history', data, true),
  geographies: () => request<{ geographies: { id: string; label: string }[] }>('GET', '/results/history/admin/geographies', undefined, true),
  publish: (id: string, published: boolean) => request<{ success: boolean; election: PastElectionSummary }>('POST', `/results/history/${encodeURIComponent(id)}/publish`, { published }, true),
  remove: (id: string) => request<{ success: boolean }>('DELETE', `/results/history/${encodeURIComponent(id)}`, undefined, true),
};
