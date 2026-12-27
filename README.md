# FraudGuard — Détection de fraudes bancaires avec Machine Learning

## Présentation du projet

> Système de détection de transactions frauduleuses à partir de données bancaires fortement déséquilibrées, combinant un modèle supervisé (XGBoost optimisé par Optuna) et un détecteur d'anomalies non supervisé (Isolation Forest), avec explicabilité SHAP — et déployé en production sur une architecture 3-tiers réelle (pas un prototype local).

🔗 **Application en ligne** : https://fraud-detection-sys.vercel.app/login

🔗 **Code source** : https://github.com/GoGnEt1/fraud-detection-ml

## But

L'objectif est de :

- Détecter un maximum de fraudes (Recall élevé)
- Limiter les faux positifs (Precision élevée)
- Construire un modèle robuste et interprétable
- Le déployer dans une vraie application web (pas seulement une démo notebook)

## Dataset

Jeu de données de détection de fraude par carte de crédit.

### Source : Kaggle — Credit Card Fraud Detection (ULB)

- 284 807 transactions brutes (dont 492 fraudes, soit 0,173 %)
- **283 726 transactions après nettoyage** (1 081 doublons supprimés, 0 valeur manquante)
- **473 fraudes confirmées** après nettoyage (0,167 %)
- Variables anonymisées V1–V28 (ACP : Analyse en Composantes Principales)
- `Time` et `Amount`
- `Class` : variable cible

### Problématique principale

Les datasets de détection de fraude sont structurellement très déséquilibrés, ce qui rend la détection complexe et nécessite des techniques spécifiques.

![Analyse exploratoire](./notebook/plots/eda_overview.png)

Sur ce dataset : **99,83 % de transactions normales contre 0,17 % de fraudes** (492 fraudes sur 284 807 transactions brutes). Le montant (`Amount`) suit une distribution très asymétrique avec de nombreux outliers, et les fraudes se concentrent davantage sur certaines tranches horaires. Les violin plots de `V14` et `V12` montrent une séparation visible entre les deux classes — ce sont deux des variables les plus discriminantes du modèle final (confirmé plus bas par SHAP).

## Pipeline

1. Analyse exploratoire des données (EDA)
2. Nettoyage (suppression des doublons/valeurs manquantes)
3. **Feature engineering** : `hour_of_day`, `log_amount`, `is_high_amount` (seuil = 95ᵉ percentile de `Amount` = **365,34 €**), `is_night` — soit **34 variables** en entrée des modèles
4. Séparation Train / Test stratifiée (80/20) : **226 980** transactions d'entraînement (378 fraudes) et **56 746** de test (95 fraudes), `random_state=42`
5. Standardisation (`StandardScaler`, fit sur le train uniquement)
6. Équilibrage des classes avec **SMOTE** (appliqué dans un `Pipeline` imbalanced-learn, donc uniquement sur les folds d'entraînement — jamais sur le test set). Illustration sur le train : 226 602 normales / 378 fraudes → 226 602 / 226 602 après SMOTE
7. Modélisation :
   - Logistic Regression (baseline)
   - Random Forest
   - XGBoost (paramètres par défaut, puis optimisé)
     1. Optimisation des hyperparamètres avec **Optuna** (TPE sampler, 60 trials, CV 3-fold ; meilleur **AUPRC en validation croisée : 0.856**)
     2. Choix du seuil de décision optimal (maximisation du F1)
     3. Évaluation avancée des métriques (ROC-AUC, AUPRC, matrice de confusion à deux seuils)
     4. Interprétabilité avec SHAP (TreeExplainer)
8. **Isolation Forest** — détecteur d'anomalies non supervisé, en complément du modèle supervisé
9. Export des artefacts (`.pkl` + `model_metrics.json`) pour l'API FastAPI
10. Intégration dans une application complète : FastAPI (ML) → Spring Boot (backend/auth/RBAC) → React (frontend) → PostgreSQL, déployée en production

## Modèles utilisés

### • Logistic Regression

Algorithme d'apprentissage supervisé pour la classification binaire, qui prédit la probabilité d'appartenance à une classe via une fonction sigmoïde. Rapide, mais très sensible au déséquilibre — il déclenche énormément de faux positifs dès qu'on cherche à maximiser le rappel.

### • Random Forest

Ensemble de nombreux arbres de décision dont chacun vote une décision finale. Réduit bien l'overfitting et reste facile à interpréter, mais devient lourd et plus lent à l'entraînement à mesure que le volume de données augmente.

### • XGBoost

Boosting d'arbres entraînés **séquentiellement** : chaque nouvel arbre corrige les erreurs du précédent. Très performant en détection d'anomalies, gère bien le déséquilibre de classes, et c'est le standard de facto en compétition Kaggle comme en industrie. Contrepartie : plus complexe à régler, sensible au choix des hyperparamètres — d'où l'optimisation Optuna ci-dessous.

## Optimisation des hyperparamètres — Optuna (TPE)

![Convergence Optuna](./notebook/plots/optuna_convergence.png)

Optimisation réalisée avec **Optuna** (sampler TPE, 60 trials, validation croisée 3-fold, métrique cible = AUPRC) sur : `n_estimators`, `max_depth`, `learning_rate`, `subsample`, `colsample_bytree`, `gamma`, `reg_alpha`, `reg_lambda`, `min_child_weight`.

Meilleurs paramètres trouvés : `n_estimators=376`, `max_depth=8`, `learning_rate≈0.077`, `subsample≈0.83`, `colsample_bytree≈0.55`, `gamma≈0.32`, `reg_alpha≈1.61`, `reg_lambda≈3.84`, `min_child_weight=7` (AUPRC CV = 0.8558).

L'analyse d'importance des hyperparamètres (FAnova, à droite) montre que **`learning_rate` (≈ 0,45) et `max_depth` (≈ 0,33)** concentrent à eux seuls environ 78 % de l'impact sur la performance — les autres paramètres n'apportent que des gains marginaux une fois ces deux-là bien réglés.

## Métriques d'évaluation

### • Précision (Precision)

> Parmi les transactions détectées comme fraude, combien le sont réellement ?
> Essentielle pour **éviter les faux positifs** (bloquer un client innocent).

### • Rappel (Recall)

> Parmi toutes les fraudes réelles, combien ont été détectées ?
> Crucial pour limiter les pertes financières.

### • F1-Score

> Compromis entre précision et rappel.

### • AUPRC (Average Precision) — **métrique principale sur ce dataset**

Sur un déséquilibre aussi extrême (0,17 % de positifs), le ROC-AUC reste artificiellement élevé pour presque n'importe quel modèle, dominé par l'immense majorité de vrais négatifs faciles à classer. L'AUPRC, elle, mesure directement la qualité du classement des rares transactions frauduleuses — c'est le critère retenu ici pour comparer et sélectionner le modèle final.

### • ROC-AUC

> Capacité du modèle à séparer les classes. Rapportée pour référence, mais pas utilisée seule pour trancher (voir ci-dessus).

## Résultats finaux (classe fraude)

![Comparaison des courbes ROC / Precision-Recall](./notebook/plots/roc_pr_final.png)

| Modèle                             | ROC-AUC   | AUPRC     | Precision | Recall | F1-Score |
| ---------------------------------- | --------- | --------- | --------- | ------ | -------- |
| Logistic Regression                | 0.966     | 0.683     | 0.054     | 0.874  | 0.102    |
| Random Forest                      | 0.945     | 0.810     | 0.922     | 0.747  | 0.826    |
| XGBoost (baseline)                 | 0.974     | 0.802     | 0.813     | 0.779  | 0.796    |
| **XGBoost + Optuna**               | **0.981** | **0.815** | 0.824     | 0.790  | 0.807    |
| Isolation Forest _(non supervisé)_ | 0.932     | 0.082     | 0.184     | 0.168  | 0.176    |

**XGBoost + Optuna est retenu comme meilleur modèle supervisé, sur la base de l'AUPRC** — la métrique la plus adaptée à ce niveau de déséquilibre — tout en conservant le meilleur ROC-AUC. Deux nuances honnêtes à garder en tête :

- Au seuil par défaut (0.5), sur F1 brut, **Random Forest fait légèrement mieux** (0.826 vs 0.807) — un écart faible, mesuré sur un seul split (95 fraudes seulement dans le test), donc pas nécessairement significatif sans validation croisée répétée. Une fois le seuil de XGBoost + Optuna optimisé (voir ci-dessous), son F1 monte à **0.849** ; le seuil de Random Forest n'a pas été ajusté, la comparaison n'est donc pas strictement à armes égales.
- **Logistic Regression n'est écarté malgré son recall élevé** (0.874) qu'à cause de sa précision (0.054) : 94,6 % de ce qu'il signale comme fraude est en réalité légitime — inutilisable en production, ça noierait les analystes sous les faux positifs.

### Matrice de confusion — impact du choix du seuil de décision

![Matrice de confusion](./notebook/plots/confusion_matrix.png)

Au seuil par défaut (0.5) : 75 fraudes détectées sur 95, 16 faux positifs. Au seuil optimal (0.81, celui utilisé en production) : 73 fraudes détectées, seulement **4 faux positifs sur 56 651 transactions légitimes**. Ce déplacement du seuil sacrifie 2 fraudes détectées (22 fraudes manquées sur 95, soit un recall de 76,8 %) en échange d'une précision qui passe de 82 % à 94,8 % et d'un F1 qui passe de 0.807 à 0.849 — un compromis pertinent dans un contexte où chaque faux positif implique une friction client réelle.

### XGBoost vs Isolation Forest — deux signaux réellement indépendants

![Isolation Forest vs XGBoost](./notebook/plots/if_vs_xgb.png)

Ce graphique explique un comportement qu'on observe régulièrement dans l'application : **la distribution de probabilité de XGBoost est fortement bimodale** (panneau du milieu) — la quasi-totalité des transactions reçoivent soit une probabilité proche de 0 %, soit proche de 100 %, très peu de valeurs intermédiaires. C'est un comportement normal d'un arbre de boosting bien entraîné sur une classe rare et bien séparable, pas un signe de dysfonctionnement.

Isolation Forest (panneau de gauche ; 200 arbres, contamination = 0.0017), à l'inverse, produit une distribution continue — il détecte des anomalies statistiques génériques (montants inhabituels, horaires atypiques...) indépendamment de si XGBoost reconnaît un pattern de fraude appris. **Une transaction peut donc afficher un niveau de risque `HIGH` avec `P(Fraude) ≈ 0 %`** si c'est uniquement Isolation Forest qui l'a signalée — ce n'est pas un bug, c'est la valeur ajoutée d'avoir deux détecteurs indépendants plutôt qu'un seul modèle.

## Interprétabilité avec SHAP

![Importance globale SHAP](./notebook/plots/shap_importance.png)
![Distribution des valeurs SHAP (beeswarm)](./notebook/plots/shap_beeswarm.png)

`V14` et `V4` dominent largement l'importance globale, suivies de `V10`, `V8`, `V12`, `V3`, `V1`. Le beeswarm plot précise le _sens_ de l'effet : pour `V14`, les valeurs faibles (bleu) poussent vers la fraude tandis que les valeurs élevées (rouge) poussent vers la légitimité ; c'est l'inverse pour `V4`. Les variables ingénierées (`log_amount`, `hour_of_day`) apparaissent aussi dans le top 10, confirmant qu'elles apportent un signal réel au-delà des composantes PCA brutes.

Cette étape est essentielle pour :

- la conformité réglementaire (pouvoir justifier une décision de blocage),
- la transparence du modèle auprès d'un analyste métier,
- l'adoption en environnement bancaire réel.

Dans l'application, la page **Explicabilité** permet d'explorer ce même détail pour n'importe quelle transaction individuelle (waterfall SHAP rouge/bleu par feature).

## Comparaison visuelle globale

![Performance des modèles](./notebook/plots/bar_plot.png)

⚠️ Ce graphique inclut l'**Accuracy**, qui reste proche de 100 % pour tous les modèles sur ce dataset — normal et attendu vu le déséquilibre, mais c'est justement pour ça que l'Accuracy n'est **jamais** utilisée seule pour choisir un modèle ici (voir la section AUPRC ci-dessus).

## Démarrage rapide

### Prérequis

- Docker Desktop installé et démarré
- Notebook exécuté pour générer les artifacts ML

### 1. Générer les artifacts ML

```bash
# Ouvrir le notebook
jupyter notebook notebook/fraud_detection.ipynb

# Exécuter toutes les cellules (Kernel > Restart & Run All)
# Les artifacts sont générés dans notebook/artifacts/

# Copier les artifacts vers le service ML
cp notebook/artifacts/*.pkl   ml-service/artifacts/
cp notebook/artifacts/*.json  ml-service/artifacts/
```

### 2. Démarrer les services

```bash
docker-compose up --build
```

### 3. Accès

| Service    | URL                                         | Description           |
| ---------- | ------------------------------------------- | --------------------- |
| Frontend   | http://localhost:8888                       | Interface utilisateur |
| API REST   | http://localhost:8080/api                   | Backend Spring Boot   |
| Swagger    | http://localhost:8080/swagger-ui/index.html | Documentation API     |
| ML Service | http://localhost:8000/docs                  | FastAPI + modèles ML  |
| Actuator   | http://localhost:8080/actuator/health       | Santé backend         |

## Déploiement — architecture de production

Contrairement à la V1 (prototype Gradio local), le système est aujourd'hui une **vraie application 3-tiers dockerisée, déployée publiquement** :

```
React/TypeScript (Vercel) → Spring Boot + JWT/RBAC (Render) → FastAPI + ML (Render)
                                        ↓
                              PostgreSQL 16 (Neon)
```

- **Frontend** : Dashboard, Prédiction (saisie manuelle ou import CSV), Transactions, Alertes, Explicabilité, gestion des utilisateurs, profil — thème clair/sombre.
- **Backend** : authentification JWT, RBAC à 4 rôles (`VIEWER` / `ANALYST` / `ADMIN` / `SUPER_ADMIN`), validation manuelle des inscriptions par un `SUPER_ADMIN`.
- **ML Service** : expose `/predict`, `/explain` (SHAP), `/batch`, consommé par le backend via Feign Client.
- **CI/CD** : redéploiement automatique sur chaque push GitHub (Vercel + Render).

🔗 Démo : https://fraud-detection-sys.vercel.app/login

<!-- voir le README technique du dépôt pour les identifiants de démonstration et les instructions de déploiement complètes. -->

## Technologies

- Python · Pandas / NumPy · Scikit-learn · XGBoost · Optuna · SHAP · Imbalanced-learn (SMOTE)
- FastAPI (service ML)
- Spring Boot 3 · Spring Security (JWT) · JPA/Hibernate (backend)
- React 19 · TypeScript · Tailwind CSS · Recharts (frontend)
- PostgreSQL · Docker · Vercel / Render / Neon (production)

## Conclusion

La détection de fraude bancaire reste un problème complexe en raison :

- du déséquilibre extrême des classes (0,17 % de positifs),
- du coût asymétrique des erreurs (un faux négatif coûte bien plus cher qu'un faux positif, mais un excès de faux positifs rend le système inutilisable),
- de la nécessité d'expliquer chaque décision dans un contexte réglementé.

La combinaison de **SMOTE (appliqué correctement, dans un pipeline confiné au train set) + XGBoost optimisé par Optuna + un second détecteur non supervisé (Isolation Forest) + SHAP pour l'explicabilité** permet d'obtenir un modèle à la fois performant (AUPRC 0.815, ROC-AUC 0.981) et interprétable, intégré dans une application réellement déployée plutôt qu'un notebook de démonstration isolé.

## Porteur du projet

_Gnimanvo Etienne GOUDJANOUSSI_

_Étudiant en LGLSI3 — Université de Gabès_

_Email_ : [etiennegoudjanoussi@gmail.com](mailto:etiennegoudjanoussi@gmail.com)

_GitHub_ : [GoGnEt1](https://github.com/GoGnEt1?tab=repositories)

« Le meilleur moyen d'apprendre à coder, c'est de construire. »
