"""
FraudPredictor — Chargement et inférence des modèles ML
Utilise le seuil optimal calculé par threshold tuning dans le notebook.
"""

import joblib
import json
import warnings
import numpy as np
import pandas as pd
from pathlib import Path

warnings.filterwarnings("ignore", category=UserWarning)

ARTIFACTS_DIR = Path(__file__).parent.parent / "artifacts"
AMOUNT_THRESHOLD_95: float = 220.0


def _load_artifact(filename: str):
    path = ARTIFACTS_DIR / filename
    if not path.exists():
        raise FileNotFoundError(
            f"Artefact manquant : {path}\n"
            f"→ Exécute le notebook fraud_detection_v2.ipynb d'abord."
        )
    return joblib.load(path)


def _load_json(filename: str) -> dict:
    path = ARTIFACTS_DIR / filename
    if not path.exists():
        return {}
    with open(path) as f:
        return json.load(f)


def _risk_level(fraud_prob: float, anomaly_score: float, threshold: float) -> str:
    """
    Niveau de risque combinant XGBoost et Isolation Forest.
    Utilise le seuil optimal au lieu de 0.5.
    """
    if fraud_prob >= threshold and anomaly_score >= 0.70:
        return "CRITICAL"
    if fraud_prob >= threshold or anomaly_score >= 0.85:
        return "HIGH"
    if fraud_prob >= threshold * 0.6 or anomaly_score >= 0.60:
        return "MEDIUM"
    return "LOW"


class FraudPredictor:
    """Singleton — chargé une fois au démarrage de FastAPI."""

    def __init__(self):
        print("[FraudPredictor] Chargement des artefacts...")
        try:
            self._scaler        = _load_artifact("scaler.pkl")
            self._xgb_pipeline  = _load_artifact("best_xgb.pkl")
            self._iso_forest    = _load_artifact("isolation_forest.pkl")
            self._feature_names = _load_artifact("feature_names.pkl")
            self._metrics       = _load_json("model_metrics.json")

            import shap
            self._explainer = _load_artifact("shap_explainer.pkl")

            global AMOUNT_THRESHOLD_95
            AMOUNT_THRESHOLD_95 = self._metrics.get("dataset", {}).get("amount_threshold_95", 220.0)

            # Seuil optimal issu du threshold tuning (maximise F1)
            # Fallback 0.5 si l'ancien notebook sans threshold tuning est utilisé
            self._decision_threshold = self._metrics.get("xgb", {}).get("optimal_threshold", 0.5)

            self._ready = True
            print(f"[FraudPredictor] ✓ Prêt — {len(self._feature_names)} features")
            print(f"[FraudPredictor] Seuil montant 95p   : {AMOUNT_THRESHOLD_95:.2f}€")
            print(f"[FraudPredictor] Seuil décision XGB  : {self._decision_threshold:.4f}")

            iso_meta = self._metrics.get("isolation_forest", {})
            if "score_p1" in iso_meta and "score_p99" in iso_meta:
                print(f"[FraudPredictor] Calibration IF (p1/p99) : "
                      f"{iso_meta['score_p1']:.4f} / {iso_meta['score_p99']:.4f}")
            else:
                print("[FraudPredictor] ⚠ Calibration IF absente de model_metrics.json — "
                      "anomaly_score utilise un fallback non calibré. "
                      "Lance notebook/calibrate_anomaly_score.py puis redémarre ce service.")

        except FileNotFoundError as e:
            print(f"[FraudPredictor] ✗ Artefact manquant : {e}")
            self._ready = False
            self._decision_threshold = 0.5
        except Exception as e:
            print(f"[FraudPredictor] ✗ Erreur : {e}")
            self._ready = False
            self._decision_threshold = 0.5

    def is_ready(self) -> bool:
        return self._ready

    def get_metrics(self) -> dict:
        return getattr(self, '_metrics', {})

    def _build_input(self, features: dict) -> pd.DataFrame:
        try:
            row = {col: features[col] for col in self._feature_names}
        except KeyError as missing:
            raise ValueError(f"Feature manquante : {missing}")
        return pd.DataFrame([row], columns=self._feature_names)

    def predict(self, features: dict) -> dict:
        if not self._ready:
            raise RuntimeError("Modèles non chargés. Vérifiez les artifacts/.")

        X_df     = self._build_input(features)
        X_scaled = self._scaler.transform(X_df)

        # XGBoost — probabilité de fraude
        fraud_prob = float(self._xgb_pipeline.predict_proba(X_scaled)[0, 1])

        # Isolation Forest — score d'anomalie normalisé [0,1]
        #
        # ⚠️ CALIBRATION REQUISE : score_samples() renvoie une échelle propre
        # à CE modèle entraîné (pas de plage fixe universelle). On la mappe
        # sur [0,1] avec les percentiles 1/99 calculés une fois sur le test
        # set (cf. notebook/calibrate_anomaly_score.py) et stockés dans
        # model_metrics.json → "isolation_forest.score_p1" / "score_p99".
        # Fallback (-0.5 / 0.15) uniquement si la calibration n'a pas encore
        # été générée — à ne pas utiliser en production, non représentatif
        # de ce dataset et c'est la cause du bug "toujours HIGH".
        iso_raw    = float(self._iso_forest.score_samples(X_scaled)[0])
        iso_meta   = self._metrics.get("isolation_forest", {})
        p1         = iso_meta.get("score_p1", -0.5)
        p99        = iso_meta.get("score_p99", 0.15)
        anomaly_score = float(np.clip((p99 - iso_raw) / max(p99 - p1, 1e-9), 0.0, 1.0))
        is_anomaly    = bool(self._iso_forest.predict(X_scaled)[0] == -1)

        # Décision avec seuil optimal (pas 0.5 par défaut)
        is_fraud   = fraud_prob >= self._decision_threshold
        risk_level = _risk_level(fraud_prob, anomaly_score, self._decision_threshold)

        return {
            "fraud_probability": round(fraud_prob, 4),
            "is_fraud":          is_fraud,
            "anomaly_score":     round(anomaly_score, 4),
            "is_anomaly":        is_anomaly,
            "risk_level":        risk_level,
            "decision_threshold": round(self._decision_threshold, 4),
        }

    def explain(self, features: dict) -> dict:
        if not self._ready:
            raise RuntimeError("Modèles non chargés.")

        X_df     = self._build_input(features)
        X_scaled = self._scaler.transform(X_df)

        shap_vals = self._explainer.shap_values(X_scaled)

        if hasattr(shap_vals, '__len__') and len(np.array(shap_vals).shape) > 2:
            vals = np.array(shap_vals[1][0])
        else:
            vals = np.array(shap_vals[0])

        contributions = [
            {
                "feature":       name,
                "shap_value":    round(float(vals[i]), 5),
                "feature_value": round(float(X_df.iloc[0][name]), 4),
            }
            for i, name in enumerate(self._feature_names)
        ]
        contributions.sort(key=lambda x: abs(x["shap_value"]), reverse=True)

        base_value = self._explainer.expected_value
        if hasattr(base_value, '__len__'):
            base_value = float(base_value[1])
        else:
            base_value = float(base_value)

        return {
            "base_value":   round(base_value, 5),
            "top_features": contributions[:10],
            "all_features": contributions,
        }
