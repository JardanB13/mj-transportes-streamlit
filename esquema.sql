-- MJ Transportes. Rode uma vez no Supabase: SQL Editor > New query > Run.
-- Só cria objetos com prefixo mj_, então pode ficar no mesmo projeto de outro sistema seu.

create table if not exists public.mj_lancamentos (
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
create index if not exists mj_lancamentos_data on public.mj_lancamentos (data);

-- Uma linha só, com um número que sobe a cada gravação. O painel olha este número para saber se mudou algo.
create table if not exists public.mj_controle (id smallint primary key check (id = 1), versao bigint not null);
insert into public.mj_controle values (1, 1) on conflict do nothing;

create or replace function public.mj_subir_versao() returns trigger language plpgsql set search_path = '' as $$
begin
  update public.mj_controle set versao = versao + 1 where id = 1;
  return null;
end $$;
drop trigger if exists mj_mudou on public.mj_lancamentos;
create trigger mj_mudou after insert or update or delete on public.mj_lancamentos
  for each statement execute function public.mj_subir_versao();

-- Fecha o acesso público: sem nenhuma regra, só a chave secreta do servidor lê e grava.
alter table public.mj_lancamentos enable row level security;
alter table public.mj_controle enable row level security;
grant select, insert, update, delete on public.mj_lancamentos to service_role;
grant select, update on public.mj_controle to service_role;
