# Détection de fraudes bancaires avec Machine Learning

## Présentation du projet

> Ce projet vise à développer un système de détection de tansactions frauduleuses à partir des données bancaires fortement déséquilibrées, en utilisant des modèles de classification supervisée.

## But

L'objectif est de:

• Détecter un maximum de fraudes (Recall élevé)

• Limiter les faux positifs (Precision élevéé)

• Construire un modèle robuste et interprétable

• Simuler un déploiement via une interface interactive

## Dataset

Jeu de données de détection de fraude par carte de crédit.

### Source : kaggle - Credit Card Fraud Detection

- 284 807 transactions

- 492 fraudes

- Variable anonymisées V1-V28 (ACP : Analyse en Composantes Principales)

- Time et Amount

- Class : Target

### Problématique principale

Les datasets de détection d'anomalies sont généralement très déséquilibrés. Ce qui rend la détection complexe et nécéssite des techniques spécifiques.

En exemple, notre dataset comprend:

• 99.83% transactions normales

• 0.17% transactions frauduleuses

## Pipeline

1. Analyse exploratoire des données
2. Nettoyage et préparation des données
3. Visualisations (distributions, outlisers, séparation des classes)
4. Séparation Train / Test (stratifiée)
5. Standardisation
6. Équilibrage des classes avec **SMOTE**
7. Modélisation :

   • Logistic Regression

   • Random Forest

   • XGBoost
   1. Optimisation des hyperparamètres (RandomizedSearch)
   2. Évaluation avancée des métriques
   3. Interprétabilité avec SHAP
   4. Interface utilisateur (Gradio)

## Modèles utilisés

### • Logistic Regression

Logistic Regression est un algorithme d'apprentissage automatique supervisé utilisé pour les problèmes de classification _binaire_. Il prédit la probabilité qu'une entrée appartienne à une classe spécifique en utilisant la fonction sigmoïde. En contre de sa rapidité, il reste sensible au déséquilibre et déclenche beaucoup de faux positifs.

### • Random Forest

Random Forest est un ensemble de plusieurs arbres de décision dont chacun vote une décision finale.
Ce modèle offre une meilleure réduction de l'overfiting, ce qui le rend donc plus robuste et facile à interpréter. Cependant, il est très lourd et par conséquent moins performant sur les données complexes. Son temps d'entraînement s'élève lorsque la quantité de données devient importante.

### • XGBoost

XGBoost est un modèle de boosting d'arbres entraînés _séquentiellement_. Chaque nouvel arbre corrige les erreurs du précédent.
Il est donc très performant en détection d'anomalies et gère bien le déséquilibre tout en utilisant en compétition Kaggle & industrie. En revanche, il est plus complexe et plus sensible aux hyperparamètes.

## Optimisation des hyperparamètres

Optimisation réalisée avec RandomizedSearchCV sur:

• n_estimators

• max_depth

• learning_rate

• subsample

• colsample_bytree

• gamma

• reg_alpha

• reg_lambda

Cette étape a permis d'améliorer significativement le modèle XGBoost.

## Métriques d'évaluation

### • Précision (Precision)

> Parmi les transactions détectées comme fraude, combien sont réellement des fraudes ?

Ce métrique est important pour **éviter les faux positifs** (bloquer les clients innocent).

### • Rappel (Recall)

> Parmi toutes les fraudes réelles, combien ont été détectées ?

Crucial pour limiter les pertes financières.

### • F1-Score

> Compromis entre précision et rappel

C'est la métrique clé en détection de fraude.

### • ROC-AUC

> Capacité du modèle à séparer les classes.

Plus proche de 1 → meilleur modèle

## Résultats finaux (classe fraude)

### Logistic Regression

• Rappel élevé ~ 0.873

• Précision faible ~ 0.05

• F1-Score ~ 0.100

• ROC-AUC ~ 0.9626

### Random Forest

• Précision ~ 0.912

• Rappel ~ 0.768

• F1-Score ~ 0.834

• ROC-AUC ~ 0.969

### XGBoost (Optimisé)

• Précision ~ 0.986

• Rappel ~ 0.757

• F1-Score ~ 0.857

• ROC-AUC ~ 0.976

XGBoost (Optimisé) a surpassé Random Forest et surtout Logistic Regression sur toutes les métriques en particulier sur le ROC-AUC et la précision, qui sont des métriques cruciales dans les système de détection de fraudes en production.

## Interprétabilité avec SHAP

L'utilisation de SHAP permet d'identifier les variables les plus influentes dans la prédiction.

Les variables sont triées de haut en bas alors V14 est la plus importante et V9 la moins importante.

Cette étape est essentielle pour :

- conformité réglementaire

- transparence du modèle

- adoption en environnement bancaire

![shap](./data/shap.png)

## Visualisation graphique se basant sur la précision et le rappel

### Analyse des outliers

#### sns.boxplot()

![outliers](./data/box_plot.png)

On constate la présence de beaucoup d'outliers dans Amount et de distribution asymétrique.

#### sns.violinplot()

Il combine boxplot et densité de probabilité, et effectue une comparaison par **Class**.

![outliers](./data/violin_plot.png)

Il résulte que certaines variables ACP (V12, V14, V17 et V18) montrent une séparation visible entre class.

#### sns.countplot(x='Class')

![outliers_target](./data/count_plot_target.png)

Cette figure montre le déséquilibre. Fraude = 0,1667

### Distribution du montant et du temps

![distribution_amount](./data/hist_plot_amount.png)

![distribution_temps](./data/hist_plot_time.png)

### Comparaison visuelle des performances

![roc-precision-recall](./data/roc_prescision-recall.png)

![bar-metrique](./data/bar_plot.png)

Ces visualisations montrent:

• Forte séparation de certaines variables ACP

• Impact du déséquilibre des classes

• Supériorité du modèle XGBoost optimisé

## Déploiement

Un prototype d'interface a été développé avec Gradio, permettant:

- La saisie des caractéristiques d'une transaction

- La prédiction en temps réel

- L'affichage de la probabilité de fraude

## Technologies

- Python

- Pandas / NumPy

- Scikit-learn

- XGboost

- SHAP

- Imbalanced-learn

- Gradio

- Seaborn / Matplotlib

## Conclusion

La détection de fraude bancaire est un problème complexe en raison:

• du déséquilibre extrême des classes

• du bruit dans les données

• du coût asyméttrique

L'utilisation combiné de:

- SMOTE

- XGBoost (optimisé)

- Optimisation hyperparamétrique

- SHAP

permet d'obtenir un modèle performant (ROC-AUC > 0.97 et Precision > 0.98) adapté à un contexte bancaire réel.

## Porteur du projet

_Gnimanvo Etienne GOUDJANOUSSI_

_Étudiant en LGLSI3 - Université de Gabès_

_email_: [etiennegoudjanoussi@gmail.com](mailto:etiennegoudjanoussi@gmail.com)

_téléphone_ : +216 48 191 937

_Github_ : [Github repositories](https://github.com/GoGnEt1?tab=repositories)

« Le meilleur moyen d'apprendre à coder, c'est de construire.»
