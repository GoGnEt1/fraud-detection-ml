"""
calibrate_anomaly_score.py
────────────────────────────────────────────────────────────────
Calcule les percentiles réels de score_samples() de l'Isolation Forest
déjà entraîné, et les injecte dans model_metrics.json.

Pourquoi : score_samples() renvoie une échelle propre à CE modèle précis
(dépend des données d'entraînement, du nombre d'arbres, etc.) — il n'y a
pas de plage universelle fixe. La formule sigmoïde utilisée jusqu'ici dans
predictor.py inventait des constantes (10, 0.3) jamais vérifiées contre
la vraie distribution → resultat : anomaly_score sortait quasi toujours
> 0.85, donc risk_level = HIGH pour presque tout, peu importe la
transaction. Ce script corrige ça en calculant la vraie calibration.

⚠️ Reproduit EXACTEMENT le pipeline du notebook avant le split :
   dropna/drop_duplicates → feature engineering (hour_of_day, log_amount,
   is_high_amount, is_night) → split → scaler.transform.
   Le scaler a été fit sur ces features engineered : lui donner les
   données brutes (juste Time/Amount/V1-V28) plante avec "feature names
   should match those that were passed during fit".

Ne ré-entraîne RIEN (pas d'Optuna, pas de XGBoost) — quelques secondes.

Usage :
    cd notebook/
    python3 calibrate_anomaly_score.py

Puis redémarre le service ML pour recharger model_metrics.json :
    docker-compose restart ml-service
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
METRICS_PATH  = ARTIFACTS_DIR / "model_metrics.json"


def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    """Reproduit exactement la cellule 'Feature Engineering' du notebook."""
    df = df.copy()
    df['hour_of_day']    = (df['Time'] / 3600) % 24
    df['log_amount']     = np.log1p(df['Amount'])
    amount_threshold     = df['Amount'].quantile(0.95)
    df['is_high_amount'] = (df['Amount'] > amount_threshold).astype(int)
    df['is_night']       = ((df['hour_of_day'] >= 22) | (df['hour_of_day'] <= 6)).astype(int)
    return df


def main():
    print("Chargement du dataset...")
    df = pd.read_csv(DATA_PATH)
    df = df.dropna().drop_duplicates()   # même nettoyage que le notebook (cellule 6)
    df = engineer_features(df)           # même feature engineering (cellule 7)

    X = df.drop("Class", axis=1)
    y = df["Class"]

    # Même split que dans le notebook — reproduit exactement X_test
    _, X_test, _, _ = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=RANDOM_STATE
    )

    print("Chargement scaler.pkl et isolation_forest.pkl...")
    scaler     = joblib.load(ARTIFACTS_DIR / "scaler.pkl")
    iso_forest = joblib.load(ARTIFACTS_DIR / "isolation_forest.pkl")

    X_test_scaled = scaler.transform(X_test)
    iso_scores    = iso_forest.score_samples(X_test_scaled)

    # Percentiles 1/99 plutôt que min/max : robuste aux valeurs extrêmes
    # isolées qui, sinon, écraseraient l'échelle pour tout le reste.
    p1  = float(np.percentile(iso_scores, 1))
    p99 = float(np.percentile(iso_scores, 99))

    print(f"\nscore_samples() sur X_test : min={iso_scores.min():.4f}  "
          f"p1={p1:.4f}  p99={p99:.4f}  max={iso_scores.max():.4f}")

    print(f"\nMise à jour de {METRICS_PATH} ...")
    metrics = json.loads(METRICS_PATH.read_text())
    metrics.setdefault("isolation_forest", {})
    metrics["isolation_forest"]["score_p1"]  = p1
    metrics["isolation_forest"]["score_p99"] = p99
    METRICS_PATH.write_text(json.dumps(metrics, indent=2, ensure_ascii=False))

    print("✓ Calibration enregistrée.")
    print("\n→ Redémarre le service ML pour appliquer :")
    print("   docker-compose restart ml-service")


if __name__ == "__main__":
    main()
