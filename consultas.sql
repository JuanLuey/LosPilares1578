-- Ejecutar despues de database.sql. Tambien sirve para actualizar un proyecto existente.
create schema if not exists extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- Evita nombres repetidos aunque cambien las tildes, mayúsculas o espacios.
create or replace function public.validar_nombre_participante()
returns trigger language plpgsql security definer set search_path=public,extensions as $$
declare nombre_normalizado text;
begin
  new.nombre:=regexp_replace(btrim(new.nombre),'\s+',' ','g');
  if new.nombre='' then
    raise exception 'El nombre del participante no puede estar vacío';
  end if;
  nombre_normalizado:=btrim(regexp_replace(unaccent(lower(new.nombre)),'[^[:alnum:]]+',' ','g'));
  if exists(
    select 1
    from participantes p
    where p.id<>coalesce(new.id,-1)
      and btrim(regexp_replace(unaccent(lower(p.nombre)),'[^[:alnum:]]+',' ','g'))=nombre_normalizado
  ) then
    raise exception 'Ya existe un participante con el mismo nombre';
  end if;
  return new;
end $$;
drop trigger if exists validar_nombre_participante on public.participantes;
create trigger validar_nombre_participante
before insert or update of nombre on public.participantes
for each row execute function public.validar_nombre_participante();

-- Las actividades de congregación generan avisos en la interfaz, pero no bloquean el programa.
create or replace function public.validar_programa()
returns trigger language plpgsql set search_path=public as $$ begin
  perform pg_advisory_xact_lock(721001);
  if exists(
    select 1
    from turnos a
    join turnos b on a.id<b.id
      and a.dia=b.dia
      and a.inicio<b.fin
      and a.fin>b.inicio
      and (a.punto=b.punto or a.carrito=b.carrito or a.personas && b.personas)
  ) then
    raise exception 'Cruce de punto, carrito o participante';
  end if;
  if exists(
    select 1
    from turnos t
    where cardinality(t.personas)<>(select count(distinct p) from unnest(t.personas) p)
      or exists(select 1 from unnest(t.personas) p where not exists(select 1 from participantes x where x.id=p and x.activo))
      or not exists(select 1 from puntos x where x.id=t.punto and x.activo)
      or not exists(select 1 from carritos x where x.id=t.carrito and x.activo)
  ) then
    raise exception 'Participantes duplicados o recursos inactivos/inexistentes';
  end if;
  return null;
end $$;

drop function if exists public.consulta_por_nombre(text);
create function public.consulta_por_nombre(p_nombre text)
returns table(nombre text,dia int,inicio time,fin time,punto text,companeros text)
language sql stable security definer set search_path=public,extensions as $$
  select
    u.nombre,t.dia,t.inicio,t.fin,p.nombre,
    (
      select string_agg(x.nombre,', ' order by x.nombre)
      from participantes x
      where x.id=any(t.personas) and x.id<>u.id
    )
  from participantes u
  left join turnos t on u.id=any(t.personas)
  left join puntos p on p.id=t.punto
  where u.activo
    and length(btrim(coalesce(p_nombre,'')))>=2
    and (
      strpos(unaccent(lower(u.nombre)),unaccent(lower(btrim(p_nombre))))>0
      or (
        length(btrim(p_nombre))>=3
        and word_similarity(unaccent(lower(btrim(p_nombre))),unaccent(lower(u.nombre)))>=0.45
      )
    )
  order by
    case when strpos(unaccent(lower(u.nombre)),unaccent(lower(btrim(p_nombre))))>0 then 0 else 1 end,
    word_similarity(unaccent(lower(btrim(p_nombre))),unaccent(lower(u.nombre))) desc,
    u.nombre,t.dia,t.inicio
$$;

create or replace function public.consulta_horario(p_dia int,p_inicio time)
returns table(estado text,dia int,inicio time,fin time,punto text,cupos int)
language sql stable security definer set search_path=public as $$
  select
    case when cardinality(t.personas)=0 then 'Disponible' else 'Ocupado' end,
    t.dia,t.inicio,t.fin,p.nombre,t.cupo-cardinality(t.personas)
  from turnos t
  join puntos p on p.id=t.punto
  where t.dia=p_dia and t.inicio<=p_inicio and p_inicio<t.fin
  union all
  select 'Sin turno',null::int,null::time,null::time,null::text,null::int
  where not exists(
    select 1 from turnos t
    where t.dia=p_dia and t.inicio<=p_inicio and p_inicio<t.fin
  )
$$;

create or replace function public.consulta_puntos_disponibles(p_dia int,p_inicio time)
returns table(punto text)
language sql stable security definer set search_path=public as $$
  select p.nombre
  from puntos p
  where p.activo
    and not exists(
      select 1
      from turnos t
      where t.punto=p.id
        and t.dia=p_dia
        and t.inicio<=p_inicio
        and p_inicio<t.fin
        and cardinality(t.personas)>0
    )
  order by p.nombre
$$;

create or replace function public.consulta_disponibles()
returns table(dia int,inicio time,fin time,punto text,cupos int)
language sql stable security definer set search_path=public as $$
  select t.dia,t.inicio,t.fin,p.nombre,t.cupo
  from turnos t
  join puntos p on p.id=t.punto
  where cardinality(t.personas)=0
  order by t.dia,t.inicio,p.nombre
$$;

create or replace function public.consulta_actividades()
returns table(tipo text,dia int,inicio time,fin time)
language sql stable security definer set search_path=public as $$
  select r.tipo,r.dia,r.inicio,r.fin
  from restricciones r
  order by r.dia,r.inicio,r.tipo
$$;

revoke all on function public.consulta_por_nombre(text),public.consulta_horario(int,time),public.consulta_puntos_disponibles(int,time),public.consulta_disponibles(),public.consulta_actividades() from public;
grant execute on function public.consulta_por_nombre(text),public.consulta_horario(int,time),public.consulta_puntos_disponibles(int,time),public.consulta_disponibles(),public.consulta_actividades() to anon,authenticated;
