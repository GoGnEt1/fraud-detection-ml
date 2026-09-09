import type { RiskLevel } from '../types'

export const RISK_COLORS: Record<RiskLevel, string> = {
  LOW: '#22c55e', MEDIUM: '#eab308', HIGH: '#f97316', CRITICAL: '#ef4444',
}

// Données réelles — confirmées par notebook/plots/roc_pr_final.png et bar_plot.png
export const ML_METRICS = [
  { model: 'Logistic Reg.', auc: 0.966, auprc: 0.683, f1: 0.102 },
  { model: 'Random Forest', auc: 0.945, auprc: 0.810, f1: 0.826 },
  { model: 'XGBoost',       auc: 0.974, auprc: 0.802, f1: 0.813 },
  { model: 'XGBoost Optuna',auc: 0.981, auprc: 0.815, f1: 0.807 },
]

export const RADAR_DATA = [
  { metric: 'ROC-AUC',   RF: 95, XGB: 97, Optuna: 98 },
  { metric: 'AUPRC',     RF: 81, XGB: 80, Optuna: 82 },
  { metric: 'F1',        RF: 83, XGB: 81, Optuna: 81 },
  { metric: 'Precision', RF: 92, XGB: 83, Optuna: 82 },
  { metric: 'Recall',    RF: 75, XGB: 80, Optuna: 79 },
]

// Importance globale des features — moyenne des |valeurs SHAP| sur l'échantillon
// de test (voir notebook/plots/shap_importance.png). "direction" résume le sens
// dominant observé sur notebook/plots/shap_beeswarm.png (lecture visuelle
// approximative, pas un slope calculé) : 'fraud' = valeur élevée pousse vers la
// fraude, 'legit' = valeur élevée pousse vers la légitimité, 'mixed' = pas de
// tendance claire (nuage de points sans gradient net).
export const SHAP_FEATURES = [
  { feature: 'V14',          importance: 1.97, direction: 'legit' as const },
  { feature: 'V4',           importance: 1.35, direction: 'fraud' as const },
  { feature: 'V10',          importance: 0.72, direction: 'legit' as const },
  { feature: 'V8',           importance: 0.70, direction: 'mixed' as const },
  { feature: 'V12',          importance: 0.67, direction: 'legit' as const },
  { feature: 'V3',           importance: 0.62, direction: 'legit' as const },
  { feature: 'V1',           importance: 0.56, direction: 'mixed' as const },
  { feature: 'log_amount',   importance: 0.54, direction: 'fraud' as const },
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
