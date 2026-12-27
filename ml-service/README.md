# ML Service — Fraud Detection

Microservice FastAPI exposant les modèles ML du système de détection de fraude.

## Stack technique
- **Framework** : FastAPI 0.111 + Uvicorn
- **Modèle supervisé** : XGBoost (pipeline imbalanced-learn avec SMOTE)
- **Modèle non supervisé** : Isolation Forest
- **Explicabilité** : SHAP (TreeExplainer)
- **Validation** : Pydantic v2

---

## Démarrage rapide

### 1. Générer les artefacts ML
Lance le notebook `notebook/fraud_detection_v2.ipynb` de bout en bout.  
Il génère le dossier `artifacts/` avec 6 fichiers attendus par le service.

```
artifacts/
├── scaler.pkl            # StandardScaler entraîné
├── xgb_pipeline.pkl      # Pipeline SMOTE + XGBoost
├── isolation_forest.pkl  # Isolation Forest
├── shap_explainer.pkl    # TreeExplainer SHAP
├── feature_names.pkl     # Liste ordonnée des features
└── model_metrics.json    # Métriques d'évaluation
```

### 2. Lancer le service

```bash
cd ml-service
pip install -r requirements.txt

# Copier les artifacts depuis le notebook
cp -r ../notebook/artifacts/ ./artifacts/

uvicorn app.main:app --reload --port 8000
```

### 3. Via Docker

```bash
# Copier les artifacts d'abord
cp -r ../notebook/artifacts/ ./artifacts/

docker build -t fraud-ml-service .
docker run -p 8000:8000 fraud-ml-service
```

---

## Endpoints

### `GET /health`
Statut du service et métriques des modèles.

```json
{
  "status": "ok",
  "models_loaded": true,
  "metrics": {
    "xgb": { "roc_auc": 0.9806, "f1_fraud": 0.8065, ... },
    "isolation_forest": { "roc_auc": 0.9318, ... }
  }
}
```

### `POST /predict`
Analyse une transaction.

**Request body :**
```json
{
  "Time": 406.0,
  "Amount": 149.62,
  "V1": -1.3598, "V2": -0.0728,
  ...
  "V28": -0.0211
}
```

**Response :**
```json
{
  "fraud_probability": 0.9823,
  "is_fraud": true,
  "anomaly_score": 0.7641,
  "is_anomaly": true,
  "risk_level": "CRITICAL",
  "processing_time_ms": 4.2
}
```

**Niveaux de risque :**
| Niveau | Condition |
|---|---|
| `CRITICAL` | fraud_prob ≥ 0.80 ET anomaly_score ≥ 0.70 |
| `HIGH` | fraud_prob ≥ 0.70 OU anomaly_score ≥ 0.85 |
| `MEDIUM` | fraud_prob ≥ 0.40 OU anomaly_score ≥ 0.60 |
| `LOW` | En dessous de ces seuils |

### `POST /explain`
Explication SHAP de la prédiction.

**Response :**
```json
{
  "base_value": -3.12,
  "top_features": [
    { "feature": "V14", "shap_value": 2.45, "feature_value": -8.32 },
    { "feature": "V17", "shap_value": 1.87, "feature_value": -6.12 },
    ...
  ]
}
```

### `POST /batch`
Prédiction sur plusieurs transactions (max 1000).

---

## Documentation interactive

Une fois le service lancé :
- Swagger UI : http://localhost:8000/docs
- ReDoc      : http://localhost:8000/redoc

---

## Architecture dans le système global

```
React Frontend (port 3000)
        ↕  REST
Spring Boot Backend (port 8080)
        ↕  HTTP (Feign Client)
FastAPI ML Service (port 8000)   ← ce module
        ↕  read
artifacts/ (modèles persistés)
```

Spring Boot appelle ce service via son `MLGatewayService` en passant
les données de transaction normalisées.
