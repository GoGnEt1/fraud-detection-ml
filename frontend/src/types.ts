// ─────────────────────────────────────────────────────────────
//  types.ts — Types TypeScript centralisés
//  Correspondent exactement aux DTOs Spring Boot
// ─────────────────────────────────────────────────────────────

// ── Enums ────────────────────────────────────────────────────
export type RiskLevel          = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
export type TransactionStatus  = 'PENDING' | 'ANALYZED' | 'FLAGGED' | 'CLEARED' | 'BLOCKED'
export type UserRole           = 'SUPER_ADMIN' | 'ADMIN' | 'ANALYST' | 'VIEWER'

// ── Auth ─────────────────────────────────────────────────────
export interface AuthResponse {
  token:     string
  username:  string
  role:      UserRole
  expiresIn: number
}

export interface RegisterResponse {
  username: string
  message:  string
}

export interface UserInfo {
  username: string
  role:     UserRole
}

// ── Gestion des comptes (SUPER_ADMIN + profil personnel) ───────
export interface ManagedUser {
  id:        number
  username:  string
  role:      UserRole
  active:    boolean
  createdAt: string
}

// ── Transaction ───────────────────────────────────────────────
export interface Transaction {
  id:               number
  amount:           number
  fraudProbability: number | null
  anomalyScore:     number | null
  riskLevel:        RiskLevel | null
  isFraud:          boolean | null
  isAnomaly:        boolean | null
  status:           TransactionStatus
  createdAt:        string
  analyzedAt:       string | null
}

export interface TransactionRequest {
  amount:   number
  time:     number
  features: Record<string, number>   // V1–V28
}

// ── Alert ─────────────────────────────────────────────────────
export interface Alert {
  id:              number
  transactionId:   number
  severity:        RiskLevel
  message:         string
  resolved:        boolean
  createdAt:       string
}

// ── Dashboard ─────────────────────────────────────────────────
export interface DashboardStats {
  totalTransactions:      number
  fraudulentTransactions: number
  highRiskTransactions:   number
  unresolvedAlerts:       number
  criticalAlerts:         number
  fraudRate:              number
  avgFraudProbability:    number
}

// ── SHAP ──────────────────────────────────────────────────────
export interface ShapFeature {
  feature:       string
  shap_value:    number
  feature_value: number
}

export interface ShapExplanation {
  base_value:   number
  top_features: ShapFeature[]
  all_features: ShapFeature[]
}

// ── Pagination Spring Boot ────────────────────────────────────
export interface Page<T> {
  content:          T[]
  totalElements:    number
  totalPages:       number
  number:           number   // page courante (0-indexed)
  size:             number
  first:            boolean
  last:             boolean
  numberOfElements: number
}

// ── Erreur API ────────────────────────────────────────────────
export interface ApiError {
  status:    number
  error:     string
  message:   string
  timestamp: string
  details?:  Record<string, string>
}
