# Artifacts ML — Modèles entraînés

Ce dossier doit contenir les fichiers générés par le notebook **fraud_detection_v2.ipynb**.

## Fichiers attendus

| Fichier | Description | Taille approx. |
|---|---|---|
| `scaler.pkl` | StandardScaler ajusté sur X_train | ~10 KB |
| `best_xgb.pkl` | ImbPipeline SMOTE + XGBoost Optuna | ~1.5 MB |
| `isolation_forest.pkl` | Isolation Forest (200 arbres) | ~1.7 MB |
| `shap_explainer.pkl` | SHAP TreeExplainer | ~9 MB |
| `feature_names.pkl` | Liste des 34 features | ~1 KB |
| `model_metrics.json` | Métriques + seuil optimal | ~2 KB |

## Comment générer ces fichiers

```bash
# 1. Ouvrir le notebook
jupyter notebook notebook/fraud_detection_v2.ipynb

# 2. Exécuter toutes les cellules (Section 10 = export)

# 3. Copier les artifacts générés ici
cp -r notebook/artifacts/* ml-service/artifacts/
```

## Pourquoi ces fichiers ne sont-ils pas dans le repo ?

Les fichiers `.pkl` (binaires volumineux) ne sont pas versionnés avec Git/Docker 
car ils alourdissent le contexte de build. Ils sont montés via `docker-compose.yml` :
```yaml
volumes:
  - ./ml-service/artifacts:/app/artifacts:ro
```
