"""Sobe o aplicativo e usa o app e o painel ao mesmo tempo, como uma pessoa usaria.
Precisa de um PostgreSQL de teste VAZIO (TESTE_DATABASE_URL, nunca o de verdade), pip install playwright e Chrome. Rode: python testes/teste_completo.py"""
import json, os, subprocess, sys, time
from pathlib import Path

import psycopg
from psycopg.rows import dict_row
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parent.parent
URL = os.environ.get("TESTE_DATABASE_URL", "postgresql://postgres:postgres@127.0.0.1:5499/postgres?sslmode=disable")


def linhas():
    with psycopg.connect(URL, row_factory=dict_row, prepare_threshold=None) as c:
        return c.execute("select * from mj_lancamentos").fetchall()


def main():
    amb = {**os.environ, "DATABASE_URL": URL, "PIN_APP": "Rota7abc", "PIN_PAINEL": "2222", "FROTA": "ABC1D23, Ana, Norte; DEF4G56, Beto, Norte; GHI7J89, Caio, Sul"}
    sobe = lambda t, p: subprocess.Popen([sys.executable, "-m", "streamlit", "run", t, "--server.port", str(p)], cwd=RAIZ, env=amb, stdout=subprocess.DEVNULL, stderr=open(f"/tmp/{t}.log", "w"))
    procs = {"app": sobe("app.py", 8701)}; time.sleep(6); erros = []
    try:
        with sync_playwright() as p:
            nav = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"))
            def abre(porta, w, h):
                c = nav.new_context(viewport={"width": w, "height": h}, locale="pt-BR", timezone_id="America/Fortaleza"); g = c.new_page(); g.on("pageerror", lambda e: erros.append(str(e)))
                g.goto(f"http://localhost:8701/{porta}"); return g, g.frame_locator("iframe[title='nucleo.tela.mj_tela']")
            def confere(nome, ok): print("ok  " if ok else "FALHOU", nome); ok or erros.append(nome)
            ga, a = abre("", 390, 844); gd, d = abre("painel", 1440, 900)
            confere("celular abre teclado completo", a.locator("#pin").get_attribute("inputmode") == "text"); a.locator("#pin").fill("rota7abc"); a.locator("#pver").click(); confere("mostrar senha", a.locator("#pin").get_attribute("type") == "text"); ga.screenshot(path="/tmp/senha.png"); a.locator("#pentrar").click(); a.locator("#perro").wait_for(); confere("senha errada é barrada", "incorreta" in a.locator("#perro").inner_text())
            gd.screenshot(path="/tmp/pin.png")
            a.locator("#pin").fill("Rota7abc"); a.locator("#pentrar").click(); a.locator(".acoes").wait_for()
            d.locator("#pin").fill("Rota7abc"); d.locator("#pentrar").click(); d.locator("#perro").wait_for(); confere("PIN do app não abre o painel", True)
            d.locator("#pin").fill("2222"); d.locator("#pentrar").click(); d.locator(".vazio").wait_for()
            a.locator(".acoes .e").click(); a.locator("#valor").type("350000"); a.locator("label[for=v2]").click(); a.locator("#origem").fill("Fortaleza"); a.locator("#destino").fill("Natal"); a.locator("#km").fill("530"); a.locator("#gravar").click(); a.locator("#feito .ok").wait_for()
            t = time.time(); d.locator(".most b").wait_for(timeout=15000); confere(f"frete chegou ao painel sozinho em {time.time() - t:.0f}s: {d.locator('.most b').inner_text()}", "3.500" in d.locator(".most b").inner_text())
            confere("aviso de chegada", "Caio" in d.locator("#toast").inner_text())
            ga.screenshot(path="/tmp/s_feito.png"); a.locator("#feito .suave").click()
            a.locator(".acoes .s").click(); a.locator("#valor").type("90000"); a.locator("label[for=g0]").click(); a.locator("label[for=v2]").click(); a.locator("#litros").fill("150,5"); a.locator("#gravar").click(); a.locator("#feito .ok").wait_for(); a.locator("#feito .suave").click()
            gd.wait_for_timeout(8000); confere("gasto descontou no painel", "2.600" in d.locator(".most b").inner_text()); gd.screenshot(path="/tmp/s_painel.png"); ga.screenshot(path="/tmp/s_app.png")
            a.locator(".item").first.click(); a.locator("#valor").fill("80000"); a.locator("#gravar").click(); gd.wait_for_timeout(8000); confere("edição chegou", "2.700" in d.locator(".most b").inner_text())
            confere("litros gravados", any(float(x["litros"] or 0) == 150.5 for x in linhas()))
            confere("painel sem botões de gravar", d.locator("#painel [data-acao=novo],#painel [data-acao=editar],#painel [data-acao=recebi]").count() == 0)
            gd.evaluate("""()=>{const f=document.querySelector("iframe[title='nucleo.tela.mj_tela']");f.contentWindow.eval("parent.postMessage({isStreamlitMessage:true,type:'streamlit:setComponentValue',dataType:'json',value:{pedido:'invasor',acao:'excluir',id:'"+%s+"'}},'*')")}""" % json.dumps(linhas()[0]["id"])); gd.wait_for_timeout(1500); confere("servidor do painel recusa gravação forçada", len(linhas()) == 2)
            confere("link do painel no app", a.locator("#lpainel").get_attribute("href") == "/painel")
            with gd.expect_download() as b: d.locator("[data-acao=excel]").click()
            confere("Excel baixou: " + b.value.suggested_filename, b.value.suggested_filename.endswith(".xlsx"))
            ga.reload(); a.locator(".acoes").wait_for(timeout=15000); confere("recarregar não pede o PIN de novo", True)
            procs["app"].kill(); procs["app"].wait(); procs["app"] = sobe("app.py", 8701); a.locator(".acoes").wait_for(timeout=30000); ga.wait_for_timeout(9000); a.locator(".item").first.click(); a.locator("#apagar").click(); ga.wait_for_timeout(4000); confere("servidor reiniciou: continua funcionando", len(linhas()) == 1); gd.wait_for_timeout(6000); confere('painel voltou depois do reinício', d.locator('#vivo').inner_text().startswith('Ligado'))
    finally:
        for x in procs.values(): x.kill()
    print("erros:", erros); sys.exit(bool(erros))


if __name__ == "__main__":
    main()
