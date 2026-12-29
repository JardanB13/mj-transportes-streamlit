"""Liga a tela (pasta web) ao servidor.

A tela manda pedidos {pedido, acao, ...}; o servidor confere, grava no Supabase e devolve
{resposta, dados}. O vigia consulta a versão do banco e redesenha só quando algo mudou.
"""
from pathlib import Path

import streamlit as st
import streamlit.components.v1 as components

from . import acesso, banco
from .config import faltando, frota, ler

_tela = components.declare_component("mj_tela", path=str(Path(__file__).resolve().parent.parent / "web"))
CSS = """<style>
[data-testid=stHeader],[data-testid=stToolbar],[data-testid=stDecoration],[data-testid=stStatusWidget],footer{display:none!important}
.stApp{background:#f4f8f7}.stApp iframe[title="nucleo.tela.mj_tela"]{position:fixed!important;inset:0;width:100vw!important;height:100vh!important;height:100dvh!important;border:0;z-index:999990}
@media(prefers-color-scheme:dark){.stApp{background:#0a1110}}
</style>"""


def _tratar(modo: str, p: dict) -> dict:
    s, r, acao = st.session_state, {"pedido": p.get("pedido"), "erro": ""}, p.get("acao")
    if acao == "entrar":
        if p.get("passe"):
            s.liberado = acesso.passe_vale(modo, p["passe"])
            r["erro"] = "" if s.liberado else "vencido"
        else:
            r["passe"], r["erro"] = acesso.entrar(modo, p.get("pin", ""))
            s.liberado = bool(r["passe"])
    elif not s.get("liberado") or modo != "app":  # o painel nunca grava, venha o pedido de onde vier
        r["erro"] = "sem-permissao"
    else:
        try:
            banco.salvar({**p["dados"], "id": p["id"]}) if acao == "salvar" else banco.excluir(p["id"])
        except banco.ErroBanco:
            r["erro"] = "banco"
        except (ValueError, KeyError, TypeError):
            r["erro"] = "invalido"
    return r


@st.fragment(run_every=5)
def _vigia() -> None:
    try:
        mudou = banco.versao() != st.session_state.get("versao")
    except banco.ErroBanco:
        mudou = not st.session_state.get("falha")
    if mudou:
        st.rerun()


def rodar(modo: str) -> None:
    st.set_page_config(page_title="MJ Transportes" if modo == "app" else "MJ Transportes, painel", page_icon="🚚", layout="wide", initial_sidebar_state="collapsed")
    if falta := faltando():
        st.error("Falta configurar em Settings > Secrets: " + ", ".join(falta))
        st.stop()
    st.markdown(CSS, unsafe_allow_html=True)
    s = st.session_state
    p = s.get("tela")
    if isinstance(p, dict) and p.get("pedido") != s.get("ultimo"):
        s.ultimo, s.resposta = p.get("pedido"), _tratar(modo, p)
    dados, s.falha = None, False
    if s.get("liberado"):
        try:
            s.versao = banco.versao()
            dados = banco.listar(s.versao)
        except banco.ErroBanco:
            s.falha, s.versao = True, None
    _tela(modo=modo, liberado=bool(s.get("liberado")), dados=dados, frota=frota() if s.get("liberado") else None, falha=s.falha, resposta=s.get("resposta"), link_painel=ler("LINK_PAINEL"), link_app=ler("LINK_APP"), key="tela", default=None)
    if s.get("liberado"):
        _vigia()
