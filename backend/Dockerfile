FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    OMP_NUM_THREADS=1 \
    MALLOC_TRIM_THRESHOLD_=100000 \
    HOME=/home/user \
    PATH=/home/user/.local/bin:$PATH

# Non-root user
RUN useradd -m -u 1000 user

WORKDIR /app

# Install CPU-only PyTorch first to avoid pulling large CUDA wheels
RUN pip install --no-cache-dir \
    torch torchvision \
    --index-url https://download.pytorch.org/whl/cpu

COPY --chown=user:user requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

# Copy app code, species_db.json, class_names.json, and weights/best_mobilenetv3.pth
COPY --chown=user:user app /app/app

USER user

EXPOSE 8000

CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1"]
