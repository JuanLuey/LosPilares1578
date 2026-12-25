import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {URL_SUPABASE,CLAVE_PUBLICA} from './config.js';
const app=document.querySelector('#app'),msg=document.querySelector('#mensaje');
const db=createClient(URL_SUPABASE,CLAVE_PUBLICA); const q=new URLSearchParams(location.search);const days=['','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
const el=(tag,txt,parent=app)=>{let e=document.createElement(tag);if(txt!=null)e.textContent=txt;parent.append(e);return e};
const button=(txt,fn,p=app)=>{let b=el('button',txt,p);b.type='button';b.onclick=()=>run(fn);return b};
function readableError(error){
  const text=error?.message||String(error);
  if(text.includes('Cruce de punto, carrito o participante'))return 'No se pudo guardar: existe otro turno superpuesto con el mismo punto, carrito o participante.';
  if(text.includes('Participantes duplicados o recursos inactivos/inexistentes'))return 'No se pudo guardar: revisa que los participantes no se repitan y que participantes, punto y carrito estén activos.';
  if(text.includes('violates check constraint')&&text.includes('turnos'))return 'No se pudo guardar: selecciona 0, 2 o 3 participantes, respeta la capacidad y verifica que la hora final sea posterior a la inicial.';
  return text;
}
async function run(fn,errorTarget=msg){
  msg.textContent='';
  msg.className='';
  if(errorTarget!==msg){errorTarget.textContent='';errorTarget.hidden=true}
  try{await fn()}
  catch(error){
    errorTarget.textContent=readableError(error);
    errorTarget.hidden=false;
    if(errorTarget!==msg)errorTarget.className='form-error';
    errorTarget.scrollIntoView?.({behavior:'smooth',block:'center'});
  }
}
async function get(p){let {data,error}=await p;if(error)throw error;return data}
function consultationTimes(){
  const values=[];
  for(let minutes=6*60;minutes<=20*60;minutes+=30)values.push(String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0'));
  return values;
}
function activitiesAtTime(rows,dia,hora){
  return rows.filter(row=>Number(row.dia)===Number(dia)&&String(row.inicio).slice(0,5)<=hora&&hora<String(row.fin).slice(0,5));
}
function showCart(row,parent){
  if(row.carrito)el('p','Módulo/carrito: '+row.carrito,parent);
}
function cards(rows,parent,personal=false){
  const grid=el('div',null,parent);
  grid.className='cards';
  if(!rows.length)el('p','No hay horarios para mostrar.',grid);
  for(const row of rows){
    const card=el('article',null,grid);
    el('h3',days[row.dia]+' · '+row.inicio.slice(0,5)+' – '+row.fin.slice(0,5),card);
    el('p',row.punto,card);
    showCart(row,card);
    if(personal){
      el('p','Recojo: '+row.recojo+' · '+row.direccion,card);
      el('p','Compañeros: '+(row.companeros||'—'),card);
    }else el('p','Horario y lugar disponibles',card);
  }
}
async function consulta(){
  app.replaceChildren();
  const loadCards=async(section,title,request,personal=false)=>{
    try{
      const rows=await get(request);
      section.replaceChildren();
      el('h2',title,section);
      cards(rows,section,personal);
    }catch(error){
      section.replaceChildren();
      el('h2',title,section);
      el('p','No se pudieron cargar los horarios: '+(error.message||String(error)),section);
      throw error;
    }
  };
  if(q.has('clave')){
    let section=el('section');
    el('h2','Mis horarios',section);
    el('p','Cargando horarios...',section);
    run(()=>loadCards(section,'Mis horarios',db.rpc('consulta_personal',{clave:q.get('clave')}),true));
  }
  let personal=el('section');
  el('h2','Consultar horario de participante',personal);
  el('p','Escribe al menos dos letras del nombre. Puedes escribir cualquier parte; no importan las mayúsculas, minúsculas ni las tildes.',personal);
  let personalForm=el('form',null,personal);
  let personalLabel=el('label','Buscar participante',personalForm);
  let personalName=el('input',null,personalLabel);
  personalName.required=true;
  personalName.minLength=2;
  personalName.autocomplete='name';
  personalName.placeholder='Escribe parte del nombre';
  let personalButton=el('button','Buscar horario',personalForm);
  personalButton.type='submit';
  let personalResults=el('div',null,personal);
  let personalClear=button('Limpiar búsqueda',()=>{
    personalForm.reset();
    personalResults.replaceChildren();
    personalName.focus();
  },personalForm);
  personalClear.className='secondary';
  personalForm.onsubmit=e=>{
    e.preventDefault();
    const name=personalName.value.trim();
    if(name.length<2){
      personalResults.replaceChildren();
      el('p','Escribe al menos dos letras para buscar.',personalResults);
      return;
    }
    run(async()=>{
      const rows=await get(db.rpc('consulta_por_nombre',{p_nombre:name}));
      personalResults.replaceChildren();
      if(!rows.length){
        el('p','No se encontraron participantes activos parecidos a «'+name+'».',personalResults);
        return;
      }
      let grid=el('div',null,personalResults);
      grid.className='cards';
      for(const row of rows){
        let card=el('article',null,grid);
        el('h3',row.nombre,card);
        if(row.dia==null){
          el('p','No tiene horarios asignados.',card);
        }else{
          el('p',days[row.dia]+' · '+row.inicio.slice(0,5)+' – '+row.fin.slice(0,5),card);
          el('p','Lugar ocupado: '+row.punto,card);
          showCart(row,card);
          el('p','Acompañantes: '+(row.companeros||'—'),card);
        }
      }
    });
  };
  let search=el('section');
  el('h2','Buscar disponibilidad',search);
  el('p','Consulta un día y una hora. Verás los turnos que coinciden y los lugares de predicación configurados que están libres.',search);
  let searchForm=el('form',null,search);
  let dayLabel=el('label','Día',searchForm);
  let daySelect=el('select',null,dayLabel);
  for(let i=1;i<days.length;i++){
    let option=el('option',days[i],daySelect);
    option.value=i;
  }
  let timeLabel=el('label','Hora a consultar',searchForm);
  let timeSelect=el('select',null,timeLabel);
  timeSelect.required=true;
  let timePlaceholder=el('option','Selecciona una hora',timeSelect);
  timePlaceholder.value='';
  timePlaceholder.disabled=true;
  timePlaceholder.selected=true;
  for(const time of consultationTimes()){
    let option=el('option',time,timeSelect);
    option.value=time;
  }
  let searchButton=el('button','Buscar disponibilidad',searchForm);
  searchButton.type='submit';
  let searchResults=el('div',null,search);
  let searchClear=button('Limpiar búsqueda',()=>{
    searchForm.reset();
    searchResults.replaceChildren();
    daySelect.focus();
  },searchForm);
  searchClear.className='secondary';
  searchForm.onsubmit=e=>{
    e.preventDefault();
    run(async()=>{
      const params={p_dia:Number(daySelect.value),p_inicio:timeSelect.value};
      const [rows,places,configuredActivities]=await Promise.all([
        get(db.rpc('consulta_horario',params)),
        get(db.rpc('consulta_puntos_disponibles',params)),
        get(db.rpc('consulta_actividades'))
      ]);
      searchResults.replaceChildren();
      const matchingActivities=activitiesAtTime(configuredActivities,params.p_dia,params.p_inicio);
      if(matchingActivities.length){
        let notice=el('div',null,searchResults);
        notice.className='warning';
        notice.setAttribute('role','status');
        el('strong','Aviso informativo',notice);
        for(const activity of matchingActivities){
          const activityName=activity.tipo==='Casa en casa'?'Predicación de casa en casa':activity.tipo;
          el('p','La hora '+params.p_inicio+' está dentro de '+activityName+' ('+activity.inicio.slice(0,5)+' – '+activity.fin.slice(0,5)+').',notice);
        }
      }
      el('h3','Horarios a esa hora',searchResults);
      if(!rows.length||rows[0].estado==='Sin turno'){
        el('p','No hay un turno programado que coincida con ese día y hora.',searchResults);
      }else{
        let scheduleGrid=el('div',null,searchResults);
        scheduleGrid.className='cards';
        for(const row of rows){
          let result=el('article',null,scheduleGrid);
          el('h3',days[row.dia]+' · '+row.inicio.slice(0,5)+' – '+row.fin.slice(0,5),result);
          el('p','Punto: '+row.punto,result);
          showCart(row,result);
          const status=row.estado==='Disponible'
            ? 'Horario, lugar y módulo/carrito disponibles'
            : 'Horario, lugar y módulo/carrito no disponibles';
          el('p',status,result);
        }
      }
      const freePlaces=el('div',null,searchResults);
      freePlaces.className='free-places';
      el('h3','Lugares de predicación pública libres, que puede aprovechar',freePlaces);
      if(!places.length){
        el('p','Todos los lugares activos están ocupados a esa hora.',freePlaces);
      }else{
        freePlaces.classList.add('has-places');
        const placeList=el('ul',null,freePlaces);
        placeList.className='place-list';
        placeList.setAttribute('role','list');
        for(const place of places){
          const item=el('li',null,placeList);
          const check=el('span','✓',item);
          check.setAttribute('aria-hidden','true');
          el('span',place.punto,item);
        }
      }
    });
  };
  let available=el('section');
  el('h2','Horarios disponibles',available);
  el('p','Cargando horarios...',available);
  run(()=>loadCards(available,'Horarios disponibles',db.rpc('consulta_disponibles')));
  el('p','Para participar, comunícate con el encargado. Los horarios se repiten cada semana.');
  let activities=el('section');
  el('h2','Actividades de congregación',activities);
  el('p','Cargando actividades...',activities);
  run(async()=>{
    const rows=await get(db.rpc('consulta_actividades'));
    activities.replaceChildren();
    el('h2','Actividades de congregación',activities);
    if(!rows.length){
      el('p','No hay reuniones, predicación de casa en casa ni otras actividades configuradas.',activities);
      return;
    }
    let grid=el('div',null,activities);
    grid.className='cards';
    for(const row of rows){
      let card=el('article',null,grid);
      let label=el('span',row.tipo,card);
      label.className='activity-label';
      el('h3',days[row.dia]+' · '+row.inicio.slice(0,5)+' – '+row.fin.slice(0,5),card);
    }
    let review=el('p','Referencia semanal: estas actividades son informativas. Si un turno coincide con alguna de ellas, el encargado recibirá un aviso, pero podrá guardarlo.',activities);
    review.className='activity-review';
  });
  button('Imprimir',()=>window.print());
}
let data={},current='turnos';
const schemas={participantes:[['nombre','Nombre'],['activo','Activo','bool']],recojos:[['nombre','Nombre'],['direccion','Dirección']],puntos:[['nombre','Nombre'],['direccion','Dirección'],['activo','Activo','bool']],carritos:[['nombre','Código'],['recojo','Punto de recojo','recojos'],['activo','Activo','bool']],restricciones:[['tipo','Actividad','tipo'],['dia','Día','dia'],['inicio','Inicio','time'],['fin','Fin','time']],turnos:[['dia','Día','dia'],['inicio','Inicio','time'],['fin','Fin','time'],['punto','Punto','puntos'],['carrito','Carrito','carritos'],['personas','Participantes (0, 2 o 3)','multi'],['cupo','Capacidad','cupo']]};
const labels={participantes:'Participantes',recojos:'Puntos de recojo',puntos:'Puntos de predicación',carritos:'Carritos',restricciones:'Restricciones',turnos:'Programa maestro'};
async function admin(){app.replaceChildren();let session=(await db.auth.getSession()).data.session;if(!session){let f=el('form');el('h2','Acceso del encargado',f);let email=el('input',null,f);email.type='email';email.placeholder='Correo';email.required=true;let pass=el('input',null,f);pass.type='password';pass.placeholder='Contraseña';pass.required=true;let b=el('button','Ingresar',f);b.type='submit';f.onsubmit=e=>{e.preventDefault();run(async()=>{await get(db.auth.signInWithPassword({email:email.value,password:pass.value}));await admin()})};return}if(!await get(db.rpc('es_encargado'))){el('p','Cuenta sin permisos.');button('Salir',async()=>{await db.auth.signOut();await admin()});return}for(let t of Object.keys(schemas))data[t]=await get(db.from(t).select('*').order('id'));let nav=el('section');for(let t of Object.keys(schemas))button(labels[t],()=>{current=t;render()},nav);button('Cerrar sesión',async()=>{await db.auth.signOut();await admin()},nav);el('div',null).id='panel';render()}
function render(){let p=document.querySelector('#panel');p.replaceChildren();el('h2',labels[current],p);button('Nuevo',()=>editor({},p),p);if(current==='turnos'){button('Imprimir',()=>window.print(),p);button('Exportar CSV',()=>{let rows=data.turnos.map(r=>schemas.turnos.map(([k])=>display(k,r[k])));let csv=[schemas.turnos.map(x=>x[1]),...rows].map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(';')).join('\n');let a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv'}));a.download='programa.csv';a.click();URL.revokeObjectURL(a.href)},p)}let wrap=el('div',null,p);wrap.className='scroll';let table=el('table',null,wrap),head=el('tr',null,table);for(let [,label] of schemas[current])el('th',label,head);el('th','Acciones',head);for(let r of [...data[current]].sort((a,b)=>(a.dia||0)-(b.dia||0)||String(a.inicio||'').localeCompare(b.inicio||''))){let tr=el('tr',null,table);for(let [k] of schemas[current])el('td',display(k,r[k]),tr);let td=el('td',null,tr);button('Editar',()=>editor(r,p),td);button('Eliminar',async()=>{if(confirm('¿Eliminar este registro?')){await get(db.from(current).delete().eq('id',r.id));await admin()}},td);if(current==='participantes'){button('Copiar enlace',async()=>{let u=new URL(location.href);u.search='';u.searchParams.set('clave',r.token);await navigator.clipboard.writeText(u.href);msg.textContent='Enlace copiado.'},td);button('Revocar enlace',async()=>{if(confirm('¿Invalidar enlace anterior?')){await get(db.from(current).update({token:crypto.randomUUID()}).eq('id',r.id));await admin()}},td)}}}
function display(k,v){if(k==='dia')return days[v];if(k==='personas')return v.map(id=>data.participantes.find(x=>x.id===id)?.nombre||id).join(', ');let map={punto:'puntos',carrito:'carritos',recojo:'recojos'};if(map[k])return data[map[k]].find(x=>x.id===v)?.nombre||v;if(typeof v==='boolean')return v?'Sí':'No';return v??''}
function normalizeName(value){
  return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
}
function editDistance(a,b){
  let previous=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){
    let currentRow=[i];
    for(let j=1;j<=b.length;j++)currentRow[j]=Math.min(currentRow[j-1]+1,previous[j]+1,previous[j-1]+(a[i-1]===b[j-1]?0:1));
    previous=currentRow;
  }
  return previous[b.length];
}
function nameSimilarity(a,b){
  const variants=value=>[value,value.split(' ').sort().join(' ')];
  let best=0;
  for(const left of variants(a))for(const right of variants(b))best=Math.max(best,1-editDistance(left,right)/Math.max(left.length,right.length,1));
  return best;
}
function participantNameMatches(name,currentId){
  const normalized=normalizeName(name);
  if(current!=='participantes'||normalized.length<3)return {exact:null,similar:[]};
  const matches=data.participantes
    .filter(p=>p.id!==currentId)
    .map(p=>({participant:p,normalized:normalizeName(p.nombre)}))
    .map(item=>({...item,score:nameSimilarity(normalized,item.normalized)}));
  return {
    exact:matches.find(item=>item.normalized===normalized)?.participant||null,
    similar:matches.filter(item=>item.normalized!==normalized&&item.score>=0.76).sort((a,b)=>b.score-a.score).slice(0,3).map(item=>item.participant)
  };
}
function restrictionWarnings(turno){
  if(current!=='turnos'||!turno.dia||!turno.inicio||!turno.fin)return [];
  const inicio=String(turno.inicio).slice(0,5),fin=String(turno.fin).slice(0,5);
  return data.restricciones
    .filter(r=>Number(r.dia)===Number(turno.dia)&&inicio<String(r.fin).slice(0,5)&&fin>String(r.inicio).slice(0,5))
    .map(r=>r.tipo+' ('+String(r.inicio).slice(0,5)+' – '+String(r.fin).slice(0,5)+')');
}
function turnOverlapWarnings(turno,currentId){
  if(current!=='turnos'||!turno.dia||!turno.inicio||!turno.fin)return [];
  const inicio=String(turno.inicio).slice(0,5),fin=String(turno.fin).slice(0,5),personas=turno.personas||[];
  return data.turnos
    .filter(other=>other.id!==currentId&&Number(other.dia)===Number(turno.dia)&&inicio<String(other.fin).slice(0,5)&&fin>String(other.inicio).slice(0,5))
    .map(other=>{
      const coincidencias=[];
      if(Number(other.punto)===Number(turno.punto))coincidencias.push('mismo punto');
      if(Number(other.carrito)===Number(turno.carrito))coincidencias.push('mismo carrito');
      const repeated=personas.filter(id=>(other.personas||[]).includes(id)).map(id=>data.participantes.find(p=>p.id===id)?.nombre||id);
      if(repeated.length)coincidencias.push('participante '+repeated.join(', '));
      return coincidencias.length?'turno '+String(other.inicio).slice(0,5)+' – '+String(other.fin).slice(0,5)+' ('+coincidencias.join(', ')+')':null;
    })
    .filter(Boolean);
}
function editor(row,p){
  p.querySelector('form')?.remove();
  let f=el('form',null,p);
  p.prepend(f);
  el('h3',row.id?'Editar':'Nuevo registro',f);
  if(current==='participantes')el('p','Escribe el nombre completo. El sistema comparará tildes, mayúsculas y posibles errores antes de guardar.',f);
  let fields={};
  for(let [k,label,type] of schemas[current]){
    let l=el('label',label,f),e;
    if(['dia','tipo','cupo','multi','puntos','carritos','recojos'].includes(type)){
      e=el('select',null,l);
      let opts=type==='dia'?days.slice(1).map((n,i)=>[i+1,n]):type==='tipo'?['Reunión','Casa en casa','Otra actividad'].map(x=>[x,x]):type==='cupo'?[[2,'2'],[3,'3']]:(type==='multi'?[...data.participantes].sort((a,b)=>a.nombre.localeCompare(b.nombre,'es',{sensitivity:'base'})):data[type]).map(x=>[x.id,x.nombre]);
      if(type==='multi')e.multiple=true;
      for(let [v,n] of opts){
        let o=el('option',n,e);
        o.value=v;
        o.selected=type==='multi'?(row[k]||[]).includes(v):String(row[k]??(type==='cupo'?3:''))===String(v);
      }
    }else{
      e=el('input',null,l);
      e.type=type==='bool'?'checkbox':type||'text';
      if(type==='bool')e.checked=row[k]??true;
      else{e.value=row[k]??'';e.required=k!=='direccion'}
    }
    fields[k]=[e,type];
  }
  const formValue=()=>{
    let obj={};
    for(let [k,[e,t]] of Object.entries(fields))obj[k]=t==='bool'?e.checked:t==='multi'?[...e.selectedOptions].map(o=>Number(o.value)):['dia','cupo','puntos','carritos','recojos'].includes(t)?Number(e.value):e.value;
    return obj;
  };
  let warning=el('p',null,f);
  warning.className='warning';
  let formError=el('p',null,f);
  formError.className='form-error';
  formError.hidden=true;
  let b=el('button','Guardar',f);
  b.type='submit';
  button('Cancelar',()=>f.remove(),f);
  const updateWarning=()=>{
    formError.textContent='';
    formError.hidden=true;
    const obj=formValue(),restrictions=restrictionWarnings(obj),overlaps=turnOverlapWarnings(obj,row.id),nameMatches=participantNameMatches(obj.nombre,row.id);
    let text='';
    if(nameMatches.exact)text='«'+nameMatches.exact.nombre+'» ya está registrado. Corrige el nombre o edita el registro existente.';
    else if(nameMatches.similar.length)text='Revisa antes de guardar: este nombre se parece a '+nameMatches.similar.map(p=>'«'+p.nombre+'»').join(', ')+'. Puedes guardarlo si se trata de otra persona.';
    else if(restrictions.length||overlaps.length)text='Aviso informativo: este horario coincide con '+[...restrictions,...overlaps].join('; ')+'. Puedes guardarlo de todas maneras.';
    warning.textContent=text;
    warning.hidden=!text;
    warning.className=nameMatches.exact?'warning duplicate-error':'warning';
    b.disabled=Boolean(nameMatches.exact);
    b.title=nameMatches.exact?'Ya existe un participante con este nombre.':'';
    return {restrictions,overlaps,nameMatches};
  };
  for(const [e] of Object.values(fields)){
    e.addEventListener('change',updateWarning);
    if(e.type==='time'||e===fields.nombre?.[0])e.addEventListener('input',updateWarning);
  }
  updateWarning();
  f.onsubmit=ev=>{
    ev.preventDefault();
    run(async()=>{
      const obj=formValue(),state=updateWarning();
      if(state.nameMatches.exact){fields.nombre[0].focus();return}
      await get(row.id?db.from(current).update(obj).eq('id',row.id):db.from(current).insert(obj));
      await admin();
      if(state.restrictions.length||state.overlaps.length){
        msg.textContent='Turno guardado. Aviso informativo: coincide con '+[...state.restrictions,...state.overlaps].join('; ')+'.';
        msg.className='warning';
      }else if(state.nameMatches.similar.length){
        msg.textContent='Participante guardado. Aviso revisado: el nombre se parece a '+state.nameMatches.similar.map(p=>'«'+p.nombre+'»').join(', ')+'.';
        msg.className='warning';
      }
    },formError);
  };
  f.scrollIntoView({behavior:'smooth'});
}
run(async()=>{if(URL_SUPABASE.includes('TU-PROYECTO')){el('h2','Configuración pendiente');el('p','Edita config.js con la URL y clave pública de Supabase. Consulta el manual incluido.');return}await(q.has('admin')?admin():consulta())});
