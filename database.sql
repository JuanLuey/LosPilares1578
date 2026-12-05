-- Ejecutar una vez en SQL Editor de Supabase
create schema if not exists extensions;
create extension if not exists unaccent with schema extensions;
create table public.encargados (id uuid primary key references auth.users(id));
create function public.es_encargado() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from encargados where id=auth.uid()) $$;
create table public.participantes(id bigint generated always as identity primary key,nombre text not null,activo boolean not null default true);
create table public.recojos(id bigint generated always as identity primary key,nombre text not null,direccion text not null default '');
create table public.puntos(id bigint generated always as identity primary key,nombre text not null,direccion text not null default '',activo boolean not null default true);
create table public.carritos(id bigint generated always as identity primary key,nombre text not null,recojo bigint not null references recojos,activo boolean not null default true);
create table public.restricciones(id bigint generated always as identity primary key,tipo text not null,dia int not null check(dia between 1 and 7),inicio time not null,fin time not null,check(inicio<fin));
create table public.turnos(id bigint generated always as identity primary key,dia int not null check(dia between 1 and 7),inicio time not null,fin time not null,punto bigint not null references puntos,carrito bigint not null references carritos,personas bigint[] not null default '{}',cupo int not null default 3 check(cupo in(2,3)),check(inicio<fin),check(cardinality(personas) in(0,2,3) and cardinality(personas)<=cupo));
create function public.validar_nombre_participante() returns trigger language plpgsql security definer set search_path=public,extensions as $$ declare nombre_normalizado text; begin new.nombre:=regexp_replace(btrim(new.nombre),'\s+',' ','g'); if new.nombre='' then raise exception 'El nombre del participante no puede estar vacío'; end if; nombre_normalizado:=btrim(regexp_replace(unaccent(lower(new.nombre)),'[^[:alnum:]]+',' ','g')); if exists(select 1 from participantes p where p.id<>coalesce(new.id,-1) and btrim(regexp_replace(unaccent(lower(p.nombre)),'[^[:alnum:]]+',' ','g'))=nombre_normalizado) then raise exception 'Ya existe un participante con el mismo nombre'; end if; return new; end $$;
create trigger validar_nombre_participante before insert or update of nombre on public.participantes for each row execute function public.validar_nombre_participante();
create function public.validar_programa() returns trigger language plpgsql set search_path=public as $$ begin
 perform pg_advisory_xact_lock(721001);
 if exists(select 1 from turnos a join turnos b on a.id<b.id and a.dia=b.dia and a.inicio<b.fin and a.fin>b.inicio and (a.punto=b.punto or a.carrito=b.carrito or a.personas && b.personas)) then raise exception 'Cruce de punto, carrito o participante'; end if;
 if exists(select 1 from turnos t where cardinality(t.personas)<>(select count(distinct p) from unnest(t.personas) p) or exists(select 1 from unnest(t.personas) p where not exists(select 1 from participantes x where x.id=p and x.activo)) or not exists(select 1 from puntos x where x.id=t.punto and x.activo) or not exists(select 1 from carritos x where x.id=t.carrito and x.activo)) then raise exception 'Participantes duplicados o recursos inactivos/inexistentes'; end if;
 return null; end $$;
do $$ declare t text; begin foreach t in array array['turnos','restricciones','participantes','puntos','carritos'] loop execute format('create trigger validar after insert or update or delete on public.%I for each statement execute function public.validar_programa()',t); end loop; end $$;
do $$ declare t text; begin foreach t in array array['encargados','participantes','recojos','puntos','carritos','restricciones','turnos'] loop execute format('alter table public.%I enable row level security',t); execute format('revoke all on public.%I from anon, authenticated',t); if t <> 'encargados' then execute format('grant select,insert,update,delete on public.%I to authenticated',t); execute format('create policy encargado on public.%I for all to authenticated using (public.es_encargado()) with check (public.es_encargado())',t); end if; end loop; end $$;
create function public.consulta_disponibles() returns table(dia int,inicio time,fin time,punto text,cupos int) language sql stable security definer set search_path=public as $$ select t.dia,t.inicio,t.fin,p.nombre,t.cupo from turnos t join puntos p on p.id=t.punto where cardinality(t.personas)=0 order by t.dia,t.inicio,p.nombre $$;
create function public.consulta_actividades() returns table(tipo text,dia int,inicio time,fin time) language sql stable security definer set search_path=public as $$ select r.tipo,r.dia,r.inicio,r.fin from restricciones r order by r.dia,r.inicio,r.tipo $$;
-- Enlaces personales sin contraseña, revocables por el encargado.
alter table participantes add column token uuid not null default gen_random_uuid() unique;
create function public.consulta_personal(clave uuid) returns table(dia int,inicio time,fin time,punto text,carrito text,recojo text,direccion text,companeros text) language sql stable security definer set search_path=public as $$ select t.dia,t.inicio,t.fin,p.nombre,c.nombre,r.nombre,r.direccion,(select string_agg(x.nombre,', ' order by x.nombre) from participantes x where x.id=any(t.personas) and x.id<>u.id) from participantes u join turnos t on u.id=any(t.personas) join puntos p on p.id=t.punto join carritos c on c.id=t.carrito join recojos r on r.id=c.recojo where u.token=clave and u.activo order by t.dia,t.inicio $$;
revoke all on function public.consulta_personal(uuid),public.consulta_disponibles(),public.consulta_actividades() from public;
grant execute on function public.consulta_personal(uuid),public.consulta_disponibles(),public.consulta_actividades() to anon,authenticated;
insert into recojos(nombre) select 'Recojo '||n from generate_series(1,6) n;
insert into puntos(nombre) select 'Punto '||n from generate_series(1,6) n;
insert into carritos(nombre,recojo) select 'CAR-'||lpad(id::text,3,'0'),id from recojos;
-- Después de crear usuario en Authentication > Users, ejecutar:
-- insert into public.encargados(id) select id from auth.users where email='TU_CORREO';
