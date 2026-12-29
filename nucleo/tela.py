"""Liga a tela (pasta web) ao servidor.

A tela manda pedidos {pedido, acao, ...}; o servidor confere, grava no banco e devolve
{resposta, dados}. O vigia olha a versão em memória e redesenha só quando algo mudou.
"""
import time
from pathlib import Path

import streamlit as st
import streamlit.components.v1 as components

from . import acesso, banco
from .config import faltando, frota

_tela = components.declare_component("mj_tela", path=str(Path(__file__).resolve().parent.parent / "web"))
CSS = """<style>
[data-testid=stHeader],[data-testid=stToolbar],[data-testid=stDecoration],[data-testid=stStatusWidget],footer{display:none!important}
.stApp{background:#f4f8f7}.stApp iframe[title="nucleo.tela.mj_tela"]{position:fixed!important;inset:0;width:100vw!important;height:100vh!important;height:100dvh!important;border:0;z-index:999990}
@media(prefers-color-scheme:dark){.stApp{background:#0a1110}}
</style>"""


def _tratar(modo: str, p: dict) -> dict:
    s, r, acao, livre = st.session_state, {"pedido": p.get("pedido"), "erro": ""}, p.get("acao"), f"livre_{modo}"
    if acao == "entrar":
        if p.get("passe"):
            s[livre] = acesso.passe_vale(modo, p["passe"])
            r["erro"] = "" if s[livre] else "vencido"
        else:
            r["passe"], r["erro"] = acesso.entrar(modo, p.get("pin", ""))
            s[livre] = bool(r["passe"])
    elif not s.get(livre) or modo != "app":  # o painel nunca grava, venha o pedido de onde vier
        r["erro"] = "sem-permissao"
    else:
        try:
            banco.salvar({**p["dados"], "id": p["id"]}) if acao == "salvar" else banco.excluir(p["id"])
        except banco.ErroBanco:
            r["erro"] = "banco"
        except (ValueError, KeyError, TypeError, AttributeError):
            r["erro"] = "invalido"
    return r


@st.fragment(run_every=3)
def _vigia(modo: str) -> None:
    s = st.session_state
    if banco.versao() != s.get(f"versao_{modo}") or (s.get(f"falha_{modo}") and time.time() - s[f"falha_{modo}"] > 20):
        st.rerun()


def rodar(modo: str) -> None:
    st.set_page_config(layout="wide", initial_sidebar_state="collapsed")
    if falta := faltando():
        st.error("Falta configurar em Manage app > Settings > Secrets: " + ", ".join(falta))
        st.stop()
    st.markdown(CSS, unsafe_allow_html=True)
    s, k = st.session_state, lambda n: f"{n}_{modo}"
    p, entrou = s.get(k("tela")), False
    if isinstance(p, dict) and p.get("pedido") != s.get(k("ultimo")):
        s[k("ultimo")], s[k("resposta")] = p.get("pedido"), _tratar(modo, p)
        entrou = p.get("acao") == "entrar"
    livre, dados, por = bool(s.get(k("livre"))), None, ""
    if livre:
        try:
            dados, s[k("falha")] = banco.listar(conferir=entrou), 0
        except banco.ErroBanco as e:
            s[k("falha")], por = time.time(), str(e)
        s[k("versao")] = banco.versao()
    _tela(modo=modo, liberado=livre, dados=dados, frota=frota() if livre else None, falha=(por or "sem resposta") if livre and dados is None else "", resposta=s.get(k("resposta")), link_painel="/painel", link_app="/", key=k("tela"), default=None)
    if livre:
        _vigia(modo)
