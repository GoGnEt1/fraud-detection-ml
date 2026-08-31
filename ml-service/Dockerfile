FROM python:3.11-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends build-essential \
    && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app/ ./app/
# Les .pkl sont TOUJOURS copiés dans l'image (nécessaire pour les hébergeurs
# sans support de volumes — Render, Fly.io, Railway). En local, le volume
# docker-compose (./ml-service/artifacts:/app/artifacts:ro) écrase ce contenu
# au démarrage — donc rebuild pas nécessaire pour tester un nouveau modèle
# en dev, mais l'image reste autonome pour un déploiement en prod.
COPY artifacts/ ./artifacts/
EXPOSE 8001
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001"]
