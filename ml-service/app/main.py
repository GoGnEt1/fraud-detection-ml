"""Microservice ML — FastAPI"""
import time
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse, PlainTextResponse
from app.models import TransactionInput, BatchInput
from app.predictor import FraudPredictor

app = FastAPI(
    title="Fraud Detection ML Service",
    description="Microservice ML — XGBoost + Isolation Forest + SHAP",
    version="1.0.0",
)
app.add_middleware(
    CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"]
)
predictor = FraudPredictor()


@app.get("/", include_in_schema=False)
def root():
    """Redirige vers la documentation Swagger."""
    return RedirectResponse(url="/docs")


@app.get("/health")
def health():
    """Statut du service et métriques des modèles (verbeux — pour le debug)."""
    return {
        "status": "ok",
        "models_loaded": predictor.is_ready(),
        "metrics": predictor.get_metrics(),
        "timestamp": time.time(),
    }


@app.get("/ping", response_class=PlainTextResponse)
def ping():
    """Endpoint dédié aux moniteurs d'uptime (cron-job.org, UptimeRobot...) —
    séparé de /health dont la réponse (métriques + best_params + noms de
    features) est trop volumineuse pour certains outils gratuits qui limitent
    strictement la taille de réponse surveillée."""
    return "pong"


@app.post("/predict")
def predict(transaction: TransactionInput):
    """Analyse une transaction — retourne les scores XGBoost et Isolation Forest."""
    try:
        start  = time.perf_counter()
        result = predictor.predict(transaction.to_features())
        result["processing_time_ms"] = round((time.perf_counter() - start) * 1000, 2)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/explain")
def explain(transaction: TransactionInput):
    """Valeurs SHAP pour expliquer la prédiction."""
    try:
        return predictor.explain(transaction.to_features())
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/batch")
def batch_predict(batch: BatchInput):
    """Analyse un lot de transactions (max 1000)."""
    if len(batch.transactions) > 1000:
        raise HTTPException(status_code=400, detail="Maximum 1000 transactions par batch.")
    try:
        start   = time.perf_counter()
        results = [predictor.predict(t.to_features()) for t in batch.transactions]
        return {
            "count":               len(results),
            "processing_time_ms":  round((time.perf_counter() - start) * 1000, 2),
            "predictions":         results,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
