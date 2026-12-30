FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HOME=/home/user \
    PATH=/home/user/.local/bin:$PATH

# Required non-root user for Hugging Face Spaces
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

EXPOSE 7860

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "7860", "--workers", "1"]
