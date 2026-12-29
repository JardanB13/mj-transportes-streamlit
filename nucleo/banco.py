"""Acesso ao Supabase pela API REST. A chave fica só no servidor e nunca vai para o navegador."""
from datetime import date

import requests
import streamlit as st

from .config import ler

TABELA, CONTROLE, PAGINA = "mj_lancamentos", "mj_controle", 1000
CATEGORIAS = {"Combustível", "Manutenção", "Salário", "Alimentação", "Pousada"}
# nome na tela -> coluna no banco
COLUNAS = {
    "id": "id", "tipo": "tipo", "cat": "categoria", "placa": "placa", "motorista": "motorista", "empresa": "empresa",
    "valor": "valor_centavos", "data": "data", "origem": "origem", "destino": "destino", "km": "km", "litros": "litros",
    "odometro": "odometro", "recebido": "recebido", "vence": "vence", "recebidoEm": "recebido_em", "obs": "obs",
    "criado": "criado_em", "alterado": "alterado_em",
}


class ErroBanco(Exception):
    pass


def _pedir(metodo: str, caminho: str, **kw):
    chave = ler("SUPABASE_CHAVE")
    cab = {"apikey": chave, **kw.pop("headers", {})}
    if chave.startswith("eyJ"):  # chave service_role no formato antigo
        cab["Authorization"] = f"Bearer {chave}"
    try:
        r = requests.request(metodo, f"{ler('SUPABASE_URL').rstrip('/')}/rest/v1/{caminho}", headers=cab, timeout=10, **kw)
        r.raise_for_status()
        return r.json() if r.content else None
    except (requests.RequestException, ValueError) as e:
        print(f"[banco] {metodo} {caminho}: {e}")  # aparece só nos logs
        raise ErroBanco from e


@st.cache_data(ttl=3, show_spinner=False)
def versao() -> int:
    """Número que o banco aumenta a cada gravação. Consultar isso é barato."""
    return int(_pedir("GET", CONTROLE, params={"select": "versao", "id": "eq.1"})[0]["versao"])


@st.cache_data(ttl=3600, max_entries=3, show_spinner=False)
def listar(v: int) -> list[dict]:
    linhas, inicio = [], 0
    while True:
        lote = _pedir("GET", TABELA, params={"select": "*", "order": "id", "limit": PAGINA, "offset": inicio})
        linhas += lote
        if len(lote) < PAGINA:
            break
        inicio += PAGINA
    return [{t: x[c] for t, c in COLUNAS.items() if x.get(c) is not None} for x in linhas]


def validar(x: dict) -> dict:
    """Confere de novo no servidor o que veio da tela. Levanta ValueError se algo não fecha."""
    entrada = x.get("tipo") == "entrada"
    if x.get("tipo") not in ("entrada", "saida"):
        raise ValueError("tipo")
    if not (x.get("cat") == "Frete" if entrada else x.get("cat") in CATEGORIAS):
        raise ValueError("categoria")
    if type(x.get("valor")) is not int or not 0 < x["valor"] < 10**12:
        raise ValueError("valor")
    for campo in ("id", "placa", "motorista", "empresa"):
        if not isinstance(x.get(campo), str) or not 0 < len(x[campo]) <= 60:
            raise ValueError(campo)
    date.fromisoformat(x["data"])
    for campo in ("vence", "recebidoEm"):
        if x.get(campo):
            date.fromisoformat(x[campo])
    linha = {c: (x[t] if x.get(t) not in ("", None) else None) for t, c in COLUNAS.items()}
    for c in ("origem", "destino", "obs"):
        linha[c] = str(linha[c])[:140] if linha[c] else None
    if entrada:
        linha["recebido"] = x.get("recebido") is not False
    return linha


def salvar(x: dict) -> None:
    _pedir("POST", TABELA, params={"on_conflict": "id"}, json=validar(x), headers={"Prefer": "resolution=merge-duplicates,return=minimal"})
    versao.clear()


def excluir(id_: str) -> None:
    if not isinstance(id_, str) or not id_:
        raise ValueError("id")
    _pedir("DELETE", TABELA, params={"id": f"eq.{id_}"}, headers={"Prefer": "return=minimal"})
    versao.clear()
