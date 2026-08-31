"""
generate_test_samples.py
────────────────────────────────────────────────────────────────
Cherche dans le vrai dataset des transactions qui, une fois passées dans
les modèles entraînés, tombent naturellement dans chacun des 4 niveaux
de risque (LOW / MEDIUM / HIGH / CRITICAL). Les exporte en CSV au format
attendu par la page Prédiction (import CSV) → un vrai jeu de test pour
vérifier que les 4 niveaux s'affichent correctement dans l'app.

À exécuter APRÈS calibrate_anomaly_score.py (sinon anomaly_score n'est
pas fiable et la répartition par niveau ne reflète pas la production).

⚠️ Reproduit EXACTEMENT le pipeline du notebook avant le split (voir
   calibrate_anomaly_score.py pour le détail) — sinon scaler.transform()
   plante avec "feature names should match those that were passed during fit".

Usage :
    cd notebook/
    python3 generate_test_samples.py
    → génère test_samples_by_risk_level.csv (jusqu'à 3 exemples par niveau)
"""
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split

RANDOM_STATE  = 42
BASE_DIR      = Path(__file__).resolve().parent          # notebook/
DATA_PATH     = BASE_DIR / "data" / "creditcard_time.csv"
ARTIFACTS_DIR = BASE_DIR.parent / "ml-service" / "artifacts"
OUT_PATH      = BASE_DIR / "test_samples_by_risk_level.csv"
N_PER_LEVEL   = 3


def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    """Reproduit exactement la cellule 'Feature Engineering' du notebook."""
    df = df.copy()
    df['hour_of_day']    = (df['Time'] / 3600) % 24
    df['log_amount']     = np.log1p(df['Amount'])
    amount_threshold     = df['Amount'].quantile(0.95)
    df['is_high_amount'] = (df['Amount'] > amount_threshold).astype(int)
    df['is_night']       = ((df['hour_of_day'] >= 22) | (df['hour_of_day'] <= 6)).astype(int)
    return df


def risk_level(fraud_prob: float, anomaly_score: float, threshold: float) -> str:
    # Doit rester identique à _risk_level() dans ml-service/app/predictor.py
    if fraud_prob >= threshold and anomaly_score >= 0.70:
        return "CRITICAL"
    if fraud_prob >= threshold or anomaly_score >= 0.85:
        return "HIGH"
    if fraud_prob >= threshold * 0.6 or anomaly_score >= 0.60:
        return "MEDIUM"
    return "LOW"


def main():
    print("Chargement dataset + artefacts...")
    df = pd.read_csv(DATA_PATH)
    df = df.dropna().drop_duplicates()   # même nettoyage que le notebook
    df = engineer_features(df)           # même feature engineering que le notebook

    X, y = df.drop("Class", axis=1), df["Class"]
    _, X_test, _, y_test = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=RANDOM_STATE
    )

    scaler     = joblib.load(ARTIFACTS_DIR / "scaler.pkl")
    xgb        = joblib.load(ARTIFACTS_DIR / "best_xgb.pkl")
    iso_forest = joblib.load(ARTIFACTS_DIR / "isolation_forest.pkl")
    metrics    = json.loads((ARTIFACTS_DIR / "model_metrics.json").read_text())

    threshold = metrics.get("xgb", {}).get("optimal_threshold", 0.5)
    iso_meta  = metrics.get("isolation_forest", {})
    p1        = iso_meta.get("score_p1")
    p99       = iso_meta.get("score_p99")
    if p1 is None or p99 is None:
        raise SystemExit(
            "✗ Calibration manquante dans model_metrics.json.\n"
            "  Lance d'abord : python3 calibrate_anomaly_score.py"
        )

    X_scaled   = scaler.transform(X_test)
    fraud_prob = xgb.predict_proba(X_scaled)[:, 1]
    iso_raw    = iso_forest.score_samples(X_scaled)
    anomaly    = np.clip((p99 - iso_raw) / max(p99 - p1, 1e-9), 0.0, 1.0)

    levels = np.array([
        risk_level(fp, an, threshold) for fp, an in zip(fraud_prob, anomaly)
    ])

    print("\nRépartition sur X_test :")
    for lvl in ["LOW", "MEDIUM", "HIGH", "CRITICAL"]:
        print(f"  {lvl:9s} : {(levels == lvl).sum()}")

    picked_rows = []
    for lvl in ["LOW", "MEDIUM", "HIGH", "CRITICAL"]:
        idx = np.where(levels == lvl)[0]
        if len(idx) == 0:
            print(f"⚠ Aucun exemple trouvé pour {lvl} dans ce test set.")
            continue
        chosen = np.random.RandomState(RANDOM_STATE).choice(
            idx, size=min(N_PER_LEVEL, len(idx)), replace=False
        )
        for i in chosen:
            row = X_test.iloc[i]
            picked_rows.append({
                "expected_risk_level": lvl,
                "true_class":          int(y_test.iloc[i]),
                "fraud_probability":   round(float(fraud_prob[i]), 4),
                "anomaly_score":       round(float(anomaly[i]), 4),
                "amount":              float(row["Amount"]),
                "time":                float(row["Time"]),
                **{f"V{j}": float(row[f"V{j}"]) for j in range(1, 29)},
            })

    out_df = pd.DataFrame(picked_rows)
    out_df.to_csv(OUT_PATH, index=False)
    print(f"\n✓ {len(out_df)} transactions exportées → {OUT_PATH}")
    print("  Colonnes 'expected_risk_level', 'true_class', 'fraud_probability'")
    print("  et 'anomaly_score' sont juste informatives — le parseur CSV de la")
    print("  page Prédiction ne lit que amount/time/V1..V28, le reste est ignoré.")
    print("\n→ Importe ce fichier dans Prédiction → Import CSV pour voir les 4 niveaux.")


if __name__ == "__main__":
    main()
