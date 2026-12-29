"""Entrada por PIN. Cada endereço tem o seu; o aparelho fica liberado por 30 dias."""
import hashlib
import hmac
import time

import streamlit as st

from .config import ler

DIAS, ERROS, ESPERA = 30, 8, 600


@st.cache_resource
def _erros() -> list[float]:
    return []


def _assinar(modo: str, validade: int) -> str:
    chave = hashlib.sha256(b"mj-passe|" + ler("DATABASE_URL").encode()).digest()  # segredo que só o servidor tem
    # o PIN entra na assinatura: trocar o PIN desconecta todos os aparelhos
    texto = f"{modo}|{validade}|{ler('PIN_' + modo.upper())}"
    return hmac.new(chave, texto.encode(), hashlib.sha256).hexdigest()


def entrar(modo: str, pin: str) -> tuple[str, str]:
    """Devolve (passe, erro)."""
    e, agora = _erros(), time.time()
    e[:] = [t for t in e if agora - t < ESPERA]
    if len(e) >= ERROS:
        return "", "Muitas tentativas. Espere 10 minutos e tente de novo."
    if not hmac.compare_digest(str(pin).strip().encode(), ler("PIN_" + modo.upper()).encode()):
        e.append(agora)
        return "", "Senha incorreta. Letras maiúsculas e minúsculas fazem diferença."
    fim = int(agora) + DIAS * 86400
    return f"{fim}.{_assinar(modo, fim)}", ""


def passe_vale(modo: str, passe: str) -> bool:
    try:
        fim, assinatura = str(passe).split(".", 1)
        return int(fim) > time.time() and hmac.compare_digest(assinatura.encode(), _assinar(modo, int(fim)).encode())
    except ValueError:
        return False
