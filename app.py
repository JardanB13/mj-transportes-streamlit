"""MJ Transportes: um aplicativo, dois endereços.

/        app do celular: lança, corrige e exclui fretes e gastos
/painel  painel: mostra os resultados, só leitura
"""
import streamlit as st

from nucleo.tela import rodar


def lancar() -> None:
    rodar("app")


def painel() -> None:
    rodar("painel")


st.navigation(
    [st.Page(lancar, title="MJ Transportes", icon="🚚", default=True), st.Page(painel, title="MJ Transportes, painel", icon="📊", url_path="painel")],
    position="hidden",
).run()
