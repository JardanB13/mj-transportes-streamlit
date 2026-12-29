# Para hospedagem que não dorme.
FROM python:3.13-slim
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
ENV PORT=8501
CMD streamlit run app.py --server.port "$PORT" --server.address 0.0.0.0
