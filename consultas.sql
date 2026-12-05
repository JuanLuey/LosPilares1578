-- Ejecutar despues de database.sql. Tambien sirve para actualizar un proyecto existente.
create schema if not exists extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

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

revoke all on function public.consulta_por_nombre(text),public.consulta_horario(int,time),public.consulta_puntos_disponibles(int,time),public.consulta_disponibles() from public;
grant execute on function public.consulta_por_nombre(text),public.consulta_horario(int,time),public.consulta_puntos_disponibles(int,time),public.consulta_disponibles() to anon,authenticated;
