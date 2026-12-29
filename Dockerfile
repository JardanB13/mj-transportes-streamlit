# Para hospedagem que não dorme. TELA=app.py ou TELA=painel.py escolhe qual sobe.
FROM python:3.13-slim
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
ENV TELA=app.py PORT=8501
CMD streamlit run "$TELA" --server.port "$PORT" --server.address 0.0.0.0
