# MJ Transportes

Dois aplicativos Streamlit ligados ao mesmo banco Supabase:

| Arquivo | O que faz | Quem usa |
|---|---|---|
| `app.py` | Lança, corrige e exclui fretes e gastos | Transportador, no celular |
| `painel.py` | Mostra os resultados, só leitura | Dono, no computador ou celular |

Um lançamento no app aparece no painel sozinho, em cerca de 5 segundos.

## Colocar no ar

1. **Supabase**: abra o projeto, vá em *SQL Editor > New query*, cole `esquema.sql` e clique em *Run*. Copie a URL do projeto e a chave **secreta** (*Settings > API Keys*).
2. **GitHub**: suba esta pasta para um repositório.
3. **Streamlit** (share.streamlit.io): clique em *Create app* duas vezes, com o mesmo repositório.
   - Primeiro: *Main file path* `app.py`, endereço por exemplo `mj-transportes-app`.
   - Segundo: *Main file path* `painel.py`, endereço por exemplo `mj-transportes-painel`.
   - O plano grátis aceita só um aplicativo de repositório privado por conta. Com o repositório público, não há esse limite.
4. **Secrets**: em cada um, *Settings > Secrets*, cole o conteúdo de `.streamlit/secrets.toml.exemplo` com os seus valores. Use os mesmos valores nos dois.
   Para gerar a `CHAVE_SESSAO`: `python -c "import secrets; print(secrets.token_urlsafe(48))"`

A chave secreta do Supabase só pode ficar nos Secrets. Nunca no GitHub, no código ou em mensagens.

## Ficar 24 horas no ar

- **Streamlit Community Cloud (grátis)**: o app dorme depois de 12 horas sem visita. Quem abrir clica no botão para acordar e espera um pouco. Nenhum dado se perde.
- **Sem dormir**: use uma hospedagem paga que rode contêiner sempre ligado. O `Dockerfile` já está pronto: suba dois serviços, um com `TELA=app.py` e outro com `TELA=painel.py`, e as mesmas variáveis dos Secrets.
- **Supabase grátis**: pausa o projeto depois de 7 dias com pouco uso. Lançamentos diários evitam isso; o plano pago não pausa.

## Organização

- `nucleo/`: servidor (`banco.py` grava e valida, `acesso.py` cuida do PIN, `tela.py` liga tudo)
- `web/`: interface. Placas, motoristas e empresas ficam nos Secrets, em `FROTA`; cores em `web/css/base.css`
- `testes/`: `node --test testes/calculo.test.mjs` e `python testes/teste_completo.py`

## Rodar no computador

    pip install -r requirements.txt
    streamlit run app.py

Antes, copie `.streamlit/secrets.toml.exemplo` para `.streamlit/secrets.toml` e preencha.
