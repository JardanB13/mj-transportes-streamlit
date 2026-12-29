"""Sobe um Supabase simulado e os dois aplicativos, e usa os dois como uma pessoa usaria.
Precisa de: pip install playwright, e do Chrome. Rode: python testes/teste_completo.py"""
import json, os, subprocess, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parent.parent
LINHAS, VERSAO, FORA = {}, [1], [False]


class Banco(BaseHTTPRequestHandler):
    def _r(self, cod, corpo=None):
        b = json.dumps(corpo).encode() if corpo is not None else b""
        self.send_response(cod); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)

    def _ok(self):
        if FORA[0] or self.headers.get("apikey") != "sb_secret_teste":
            self._r(503); return False
        return True

    def do_GET(self):
        if not self._ok(): return
        u = urlparse(self.path); q = {k: v[0] for k, v in parse_qs(u.query).items()}
        if u.path.endswith("mj_controle"): return self._r(200, [{"versao": VERSAO[0]}])
        l = [LINHAS[k] for k in sorted(LINHAS)]; i = int(q["offset"]); self._r(200, l[i:i + int(q["limit"])])

    def do_POST(self):
        if not self._ok(): return
        x = json.loads(self.rfile.read(int(self.headers["Content-Length"]))); LINHAS[x["id"]] = x; VERSAO[0] += 1; self._r(201)

    def do_DELETE(self):
        if not self._ok(): return
        LINHAS.pop(parse_qs(urlparse(self.path).query)["id"][0][3:], None); VERSAO[0] += 1; self._r(204)

    def log_message(self, *a): pass


def main():
    threading.Thread(target=ThreadingHTTPServer(("127.0.0.1", 8700), Banco).serve_forever, daemon=True).start()
    amb = {**os.environ, "SUPABASE_URL": "http://127.0.0.1:8700", "SUPABASE_CHAVE": "sb_secret_teste", "PIN_APP": "1111", "PIN_PAINEL": "2222", "CHAVE_SESSAO": "x" * 40, "FROTA": "ABC1D23, Ana, Norte; DEF4G56, Beto, Norte; GHI7J89, Caio, Sul", "LINK_PAINEL": "http://localhost:8702", "LINK_APP": "http://localhost:8701", "NO_PROXY": "127.0.0.1,localhost"}
    sobe = lambda t, p: subprocess.Popen([sys.executable, "-m", "streamlit", "run", t, "--server.port", str(p)], cwd=RAIZ, env=amb, stdout=subprocess.DEVNULL, stderr=open(f"/tmp/{t}.log", "w"))
    procs = {"app": sobe("app.py", 8701), "painel": sobe("painel.py", 8702)}; time.sleep(6); erros = []
    try:
        with sync_playwright() as p:
            nav = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"))
            def abre(porta, w, h):
                c = nav.new_context(viewport={"width": w, "height": h}, locale="pt-BR", timezone_id="America/Fortaleza"); g = c.new_page(); g.on("pageerror", lambda e: erros.append(str(e)))
                g.goto(f"http://localhost:{porta}"); return g, g.frame_locator("iframe[title='nucleo.tela.mj_tela']")
            def confere(nome, ok): print("ok  " if ok else "FALHOU", nome); ok or erros.append(nome)
            ga, a = abre(8701, 390, 844); gd, d = abre(8702, 1440, 900)
            a.locator("#pin").fill("9999"); a.locator("#pentrar").click(); a.locator("#perro").wait_for(); confere("PIN errado é barrado", "incorreto" in a.locator("#perro").inner_text())
            gd.screenshot(path="/tmp/pin.png")
            a.locator("#pin").fill("1111"); a.locator("#pentrar").click(); a.locator(".acoes").wait_for()
            d.locator("#pin").fill("1111"); d.locator("#pentrar").click(); d.locator("#perro").wait_for(); confere("PIN do app não abre o painel", True)
            d.locator("#pin").fill("2222"); d.locator("#pentrar").click(); d.locator(".vazio").wait_for()
            a.locator(".acoes .e").click(); a.locator("#valor").type("350000"); a.locator("label[for=v2]").click(); a.locator("#origem").fill("Fortaleza"); a.locator("#destino").fill("Natal"); a.locator("#km").fill("530"); a.locator("#gravar").click(); a.locator("#feito .ok").wait_for()
            t = time.time(); d.locator(".most b").wait_for(timeout=15000); confere(f"frete chegou ao painel sozinho em {time.time() - t:.0f}s: {d.locator('.most b').inner_text()}", "3.500" in d.locator(".most b").inner_text())
            confere("aviso de chegada", "Caio" in d.locator("#toast").inner_text())
            ga.screenshot(path="/tmp/s_feito.png"); a.locator("#feito .suave").click()
            a.locator(".acoes .s").click(); a.locator("#valor").type("90000"); a.locator("label[for=g0]").click(); a.locator("label[for=v2]").click(); a.locator("#litros").fill("150,5"); a.locator("#gravar").click(); a.locator("#feito .ok").wait_for(); a.locator("#feito .suave").click()
            gd.wait_for_timeout(8000); confere("gasto descontou no painel", "2.600" in d.locator(".most b").inner_text()); gd.screenshot(path="/tmp/s_painel.png"); ga.screenshot(path="/tmp/s_app.png")
            a.locator(".item").first.click(); a.locator("#valor").fill("80000"); a.locator("#gravar").click(); gd.wait_for_timeout(8000); confere("edição chegou", "2.700" in d.locator(".most b").inner_text())
            confere("litros gravados", any(x["litros"] == 150.5 for x in LINHAS.values()))
            confere("painel sem botões de gravar", d.locator("#painel [data-acao=novo],#painel [data-acao=editar],#painel [data-acao=recebi]").count() == 0)
            gd.evaluate("""()=>{const f=document.querySelector("iframe[title='nucleo.tela.mj_tela']");f.contentWindow.eval("parent.postMessage({isStreamlitMessage:true,type:'streamlit:setComponentValue',dataType:'json',value:{pedido:'invasor',acao:'excluir',id:'"+%s+"'}},'*')")}""" % json.dumps(next(iter(LINHAS)))); gd.wait_for_timeout(1500); confere("servidor do painel recusa gravação forçada", len(LINHAS) == 2)
            confere("link do painel no app", a.locator("#lpainel").get_attribute("href") == "http://localhost:8702")
            with gd.expect_download() as b: d.locator("[data-acao=excel]").click()
            confere("Excel baixou: " + b.value.suggested_filename, b.value.suggested_filename.endswith(".xlsx"))
            FORA[0] = True; a.locator(".acoes .s").click(); a.locator("#valor").type("100"); a.locator("label[for=g1]").click(); a.locator("label[for=v0]").click(); a.locator("#gravar").click(); a.locator("#erro").wait_for(); confere("banco fora: avisa e mantém o digitado", "banco" in a.locator("#erro").inner_text() and a.locator("#valor").input_value() == "1,00")
            FORA[0] = False; ga.wait_for_timeout(8000); a.locator("#gravar").click(); a.locator("#feito .ok").wait_for(); confere("banco voltou: salvou uma vez só", len(LINHAS) == 3); a.locator("#feito .suave").click()
            ga.reload(); a.locator(".acoes").wait_for(timeout=15000); confere("recarregar não pede o PIN de novo", True)
            procs["app"].kill(); procs["app"].wait(); procs["app"] = sobe("app.py", 8701); a.locator(".acoes").wait_for(timeout=30000); ga.wait_for_timeout(9000); a.locator(".item").first.click(); a.locator("#apagar").click(); ga.wait_for_timeout(4000); confere("servidor reiniciou: continua funcionando", len(LINHAS) == 2)
    finally:
        for x in procs.values(): x.kill()
    print("erros:", erros); sys.exit(bool(erros))


if __name__ == "__main__":
    main()
