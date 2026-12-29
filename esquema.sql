-- O sistema roda este arquivo sozinho ao ligar. Só cria o que falta e só usa o prefixo mj_,
-- para conviver no mesmo banco dos outros sistemas.
create table if not exists mj_lancamentos (
  id              text primary key,
  tipo            text not null check (tipo in ('entrada', 'saida')),
  categoria       text not null check (categoria in ('Frete', 'Combustível', 'Manutenção', 'Salário', 'Alimentação', 'Pousada')),
  placa           text not null,
  motorista       text not null,              -- quem dirigia na época
  empresa         text not null,              -- empresa do carro na época
  valor_centavos  bigint not null check (valor_centavos > 0),
  data            date not null,
  origem          text,
  destino         text,
  km              integer check (km > 0),
  litros          numeric(9, 2) check (litros > 0),
  odometro        integer check (odometro > 0),
  recebido        boolean,
  vence           date,
  recebido_em     date,
  obs             text,
  criado_em       timestamptz not null default now(),
  alterado_em     timestamptz,
  check ((tipo = 'entrada') = (categoria = 'Frete'))
);
create index if not exists mj_lancamentos_data on mj_lancamentos (data);
