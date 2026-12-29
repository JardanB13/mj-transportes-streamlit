# MJ Transportes

Um aplicativo Streamlit com dois endereços, ligado a um banco PostgreSQL (Neon):

| Endereço | O que faz | Quem usa |
|---|---|---|
| `/` | Lança, corrige e exclui fretes e gastos | Transportador, no celular |
| `/painel` | Mostra os resultados, só leitura | Dono, no computador ou celular |

Um lançamento no app aparece no painel sozinho, em poucos segundos.

## Colocar no ar

1. No Streamlit (share.streamlit.io), crie um app deste repositório com *Main file path* `app.py`.
2. Em *Manage app > Settings > Secrets*, cole `.streamlit/secrets.toml.exemplo` com os seus valores.

O `DATABASE_URL` pode ser o mesmo dos outros sistemas: a tabela `mj_lancamentos` é criada sozinha e nada mais é tocado.
O endereço do banco contém a senha: só pode ficar nos Secrets.

## Ficar 24 horas no ar

- **Streamlit Community Cloud (grátis)**: o app dorme depois de 12 horas sem visita. Quem abrir clica no botão para acordar. Nenhum dado se perde.
- **Sem dormir**: use uma hospedagem paga que rode contêiner sempre ligado. O `Dockerfile` já está pronto; cadastre lá as mesmas variáveis dos Secrets. Use uma instância só, porque o app e o painel conversam pela memória do servidor.

## Organização

- `nucleo/`: servidor (`banco.py` grava e valida, `acesso.py` cuida do PIN, `tela.py` liga tudo)
- `web/`: interface. Placas, motoristas e empresas ficam nos Secrets, em `FROTA`; cores em `web/css/base.css`
- `testes/`: `node --test testes/calculo.test.mjs` e `python testes/teste_completo.py`

## Rodar no computador

    pip install -r requirements.txt
    streamlit run app.py

Abra http://localhost:8501 e http://localhost:8501/painel. Antes, copie `.streamlit/secrets.toml.exemplo` para `.streamlit/secrets.toml` e preencha.
