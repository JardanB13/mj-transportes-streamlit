"""Lê a configuração dos Secrets do Streamlit ou, fora dele, das variáveis de ambiente."""
import os

import streamlit as st


def ler(nome: str, padrao: str = "") -> str:
    try:
        if nome in st.secrets:
            return str(st.secrets[nome]).strip()
    except Exception:  # sem arquivo de secrets
        pass
    return os.environ.get(nome, padrao).strip()


def faltando() -> list[str]:
    return [n for n in ("SUPABASE_URL", "SUPABASE_CHAVE", "PIN_APP", "PIN_PAINEL", "CHAVE_SESSAO", "FROTA") if not ler(n)]


def frota() -> list[dict]:
    """FROTA = "PLACA, motorista, empresa; PLACA, motorista, empresa" """
    itens = [[p.strip() for p in c.split(",")] for c in ler("FROTA").split(";") if c.strip()]
    return [{"placa": p[0].replace("-", "").upper(), "motorista": p[1], "empresa": p[2]} for p in itens if len(p) == 3]
