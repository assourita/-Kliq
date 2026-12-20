FROM python:3.11-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    gcc \
    postgresql-client \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy project
COPY . .

# Create logs directory
RUN mkdir -p /app/logs && chmod 777 /app/logs

# Expose port
EXPOSE 8000

# Migrations, fichiers statiques, create admin puis serveur ASGI (HTTP + WebSocket)
CMD ["sh", "-c", "mkdir -p /app/logs && python manage.py migrate --noinput && python manage.py seed_landing_slides && python manage.py create_admin_user && (python manage.py backfill_ledger || true) && python manage.py collectstatic --noinput && daphne -b 0.0.0.0 -p ${PORT:-8000} config.asgi:application"]
