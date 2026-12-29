"""Banco PostgreSQL (Neon). O endereço fica só no servidor e nunca vai para o navegador.

O app e o painel rodam no mesmo servidor, então os lançamentos ficam em memória e o banco só é
consultado ao ligar, ao gravar e, no máximo, a cada 10 minutos quando alguém abre a tela.
Assim o Neon continua podendo descansar, sem gastar as horas do plano grátis.
"""
import re
import threading
import time
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path

import psycopg
import streamlit as st
from psycopg.rows import dict_row

from .config import ler

CATEGORIAS = {"Combustível", "Manutenção", "Salário", "Alimentação", "Pousada"}
ESQUEMA = Path(__file__).resolve().parent.parent / "esquema.sql"
VALIDADE, PAUSA_ERRO = 600, 15
# nome na tela -> coluna no banco
COLUNAS = {
    "id": "id", "tipo": "tipo", "cat": "categoria", "placa": "placa", "motorista": "motorista", "empresa": "empresa",
    "valor": "valor_centavos", "data": "data", "origem": "origem", "destino": "destino", "km": "km", "litros": "litros",
    "odometro": "odometro", "recebido": "recebido", "vence": "vence", "recebidoEm": "recebido_em", "obs": "obs",
    "criado": "criado_em", "alterado": "alterado_em",
}
_NOMES = ", ".join(COLUNAS.values())
GRAVAR = (
    f"insert into mj_lancamentos ({_NOMES}) values ({', '.join(f'%({c})s' for c in COLUNAS.values())}) "
    f"on conflict (id) do update set {', '.join(f'{c} = excluded.{c}' for c in COLUNAS.values() if c not in ('id', 'criado_em'))}"
)


class ErroBanco(Exception):
    pass


class Memoria:
    def __init__(self):
        self.trava, self.dados, self.versao, self.lido, self.falhou, self.pronto, self.motivo = threading.RLock(), {}, 0, 0.0, 0.0, False, ""


@st.cache_resource
def _memoria() -> Memoria:
    return Memoria()


def _endereco() -> str:
    """Aceita o endereço puro ou o texto copiado do Neon, como  psql 'postgresql://...'."""
    achou = re.search(r"postgres(?:ql)?://[^\s'\"]+", ler("DATABASE_URL"))
    return achou.group(0) if achou else ""


def motivo(e: Exception | None = None) -> str:
    """Explica a falha sem mostrar o endereço, que contém a senha."""
    url, texto = _endereco(), str(e or "").lower()
    if not url:
        return "o DATABASE_URL não tem um endereço que comece com postgresql://"
    if "***" in url:
        return "a senha foi copiada escondida, com asteriscos; use o botão de copiar do Neon"
    if "password authentication failed" in texto:
        return "o Neon recusou o usuário ou a senha"
    if "resolve" in texto or "name or service" in texto or "nodename" in texto:
        return "o endereço do servidor está errado ou incompleto"
    if "does not exist" in texto:
        return "o nome do banco no endereço não existe"
    if "timeout" in texto or "timed out" in texto:
        return "o Neon demorou demais para responder"
    if "quota" in texto or "exceeded" in texto:
        return "o plano do Neon atingiu o limite de uso"
    if "permission denied" in texto:
        return "o usuário do banco não tem permissão para criar a tabela"
    return f"erro {type(e).__name__} {getattr(e, 'sqlstate', None) or ''}".strip()


def _conectar():
    if not _endereco() or "***" in _endereco():
        raise psycopg.OperationalError("endereco")
    return psycopg.connect(_endereco(), connect_timeout=10, row_factory=dict_row, prepare_threshold=None)


def _texto(v):
    return v.isoformat() if isinstance(v, (date, datetime)) else float(v) if isinstance(v, Decimal) else v


def _para_tela(x: dict) -> dict:
    return {t: _texto(x[c]) for t, c in COLUNAS.items() if x[c] is not None}


def versao() -> int:
    """Sobe a cada mudança. Só olha a memória, sem tocar no banco."""
    return _memoria().versao


def listar(conferir: bool = False) -> list[dict]:
    m = _memoria()
    with m.trava:
        agora = time.time()
        if not m.lido or (conferir and agora - m.lido > VALIDADE):
            if agora - m.falhou < PAUSA_ERRO:
                raise ErroBanco(m.motivo)
            try:
                with _conectar() as c:
                    if not m.pronto:
                        c.execute(ESQUEMA.read_text(encoding="utf-8"))
                        m.pronto = True
                    novos = {x["id"]: _para_tela(x) for x in c.execute(f"select {_NOMES} from mj_lancamentos order by id")}
            except psycopg.Error as e:
                m.falhou, m.motivo = agora, motivo(e)
                print(f"[banco] leitura: {m.motivo}", flush=True)
                raise ErroBanco(m.motivo) from None
            if novos != m.dados or not m.lido:
                m.dados, m.versao = novos, m.versao + 1
            m.lido = agora
        return list(m.dados.values())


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
    for campo in ("km", "litros", "odometro"):
        if x.get(campo) is not None and (type(x[campo]) not in (int, float) or not 0 < x[campo] < 10**7):
            raise ValueError(campo)
    linha = {c: (x[t] if x.get(t) not in ("", None) else None) for t, c in COLUNAS.items()}
    for c in ("data", "vence", "recebido_em"):
        linha[c] = date.fromisoformat(linha[c]) if linha[c] else None
    for c in ("criado_em", "alterado_em"):
        linha[c] = datetime.fromisoformat(linha[c].replace("Z", "+00:00")) if linha[c] else None
    if not linha["data"] or not linha["criado_em"]:
        raise ValueError("data")
    for c in ("origem", "destino", "obs"):
        linha[c] = str(linha[c])[:140] if linha[c] else None
    linha["litros"] = Decimal(str(linha["litros"])) if linha["litros"] else None
    linha["recebido"] = (x.get("recebido") is not False) if entrada else None
    return linha


def _gravar(sql: str, valores: dict, mudar) -> None:
    listar()  # garante tabelas criadas e memória carregada
    m = _memoria()
    with m.trava:
        try:
            with _conectar() as c:
                c.execute(sql, valores)
        except psycopg.Error as e:
            print(f"[banco] gravação: {motivo(e)}", flush=True)
            raise ErroBanco from None
        mudar(m.dados)
        m.versao += 1


def salvar(x: dict) -> None:
    linha = validar(x)
    _gravar(GRAVAR, linha, lambda d: d.__setitem__(linha["id"], _para_tela(linha)))


def excluir(id_: str) -> None:
    if not isinstance(id_, str) or not id_:
        raise ValueError("id")
    _gravar("delete from mj_lancamentos where id = %(id)s", {"id": id_}, lambda d: d.pop(id_, None))
