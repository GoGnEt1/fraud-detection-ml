import type { RiskLevel } from '../types'

export const RISK_COLORS: Record<RiskLevel, string> = {
  LOW: '#22c55e', MEDIUM: '#eab308', HIGH: '#f97316', CRITICAL: '#ef4444',
}

// Données statiques issues du notebook d'entraînement — métriques ML réelles
export const ML_METRICS = [
  { model: 'Logistic Reg.', auc: 0.966, auprc: 0.054, f1: 0.102 },
  { model: 'Random Forest', auc: 0.945, auprc: 0.922, f1: 0.826 },
  { model: 'XGBoost',       auc: 0.974, auprc: 0.826, f1: 0.813 },
  { model: 'XGBoost Optuna',auc: 0.983, auprc: 0.886, f1: 0.840 },
]

export const RADAR_DATA = [
  { metric: 'ROC-AUC',   RF: 94, XGB: 97, Optuna: 98 },
  { metric: 'AUPRC',     RF: 92, XGB: 83, Optuna: 89 },
  { metric: 'F1',        RF: 83, XGB: 81, Optuna: 84 },
  { metric: 'Precision', RF: 92, XGB: 83, Optuna: 87 },
  { metric: 'Recall',    RF: 75, XGB: 80, Optuna: 82 },
]

// Importance globale des features — moyenne des |valeurs SHAP| sur l'échantillon de test
export const SHAP_FEATURES = [
  { feature: 'V14',          importance: 0.342, direction: 'fraud' as const },
  { feature: 'V17',          importance: 0.289, direction: 'fraud' as const },
  { feature: 'V12',          importance: 0.198, direction: 'fraud' as const },
  { feature: 'V10',          importance: 0.167, direction: 'fraud' as const },
  { feature: 'log_amount',   importance: 0.134, direction: 'mixed' as const },
  { feature: 'V4',           importance: 0.112, direction: 'legit' as const },
  { feature: 'hour_of_day',  importance: 0.087, direction: 'mixed' as const },
  { feature: 'V11',          importance: 0.076, direction: 'legit' as const },
]

// Colonnes attendues pour l'import CSV en masse (page Prédiction)
export const CSV_COLUMNS = ['amount', 'time', ...Array.from({ length: 28 }, (_, i) => `V${i + 1}`)]

// Échantillon aléatoire réaliste pour préremplir le formulaire de saisie manuelle
export function randomDemoTransaction() {
  const features: Record<string, number> = {}
  for (let i = 1; i <= 28; i++) {
    features[`V${i}`] = Number((Math.random() * 4 - 2).toFixed(4))
  }
  return {
    amount: Number((Math.random() * 300 + 5).toFixed(2)),
    time:   Math.floor(Math.random() * 86400),
    features,
  }
}
