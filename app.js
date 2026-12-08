(() => {
  'use strict';
  const {courses, minors} = window.RUTA_DATA;
  const $ = id => document.getElementById(id);
  const APPROVED='Ya vi la materia', ACTIVE='En curso', PENDING='No la he cursado';
  const statuses=[APPROVED,ACTIVE,PENDING], keys=['approved','active','pending'];
  const filters=[['all','Todas'],['available','Disponibles'],['active','En curso'],['approved','Aprobadas'],['pending','Pendientes']];
  const byCode=new Map(courses.map(c=>[c.code,c]));
  const storageKey='mi-ruta-sistemas:v1', themeKey=storageKey+':theme';
  const roman='I II III IV V VI VII VIII IX X XI XII'.split(' ');
  const iconLink='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="6" r="2.5"/><circle cx="19" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M7 7.5l4 8m6-8-4 8M7.5 6h9"/></svg>';
  const sun='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg>';
  const moon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 15A9 9 0 0 1 9 3.5 9 9 0 1 0 20.5 15Z"/></svg>';
  const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm=value=>String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const initial=()=>Object.fromEntries(courses.map(c=>[c.code,{status:c.status,grade:c.grade,period:c.period??''}]));
  let state=initial(), filter='all', tab='flow', panorama=false, hovered=null, pinned=null, toastTimer;
  function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3500);}
  function save(){try{localStorage.setItem(storageKey,JSON.stringify(state));$('save-state').innerHTML='<span class="save-dot"></span> Guardado local';return true;}catch(e){$('save-state').textContent='Guardado local no disponible';return false;}}
  function validateState(candidate){
    if(!candidate||typeof candidate!=='object'||Array.isArray(candidate))throw Error('Formato de respaldo inválido.');
    const expected=courses.map(c=>c.code);
    if(Object.keys(candidate).length!==expected.length||!expected.every(code=>Object.hasOwn(candidate,code)))throw Error('El respaldo debe contener exactamente las 60 materias del plan.');
    return Object.fromEntries(expected.map(code=>{
      const x=candidate[code];
      if(!x||!statuses.includes(x.status)||!(x.grade===null||(typeof x.grade==='number'&&Number.isFinite(x.grade)&&x.grade>=0&&x.grade<=20))||!(x.period===null||typeof x.period==='string'))throw Error('Datos inválidos en '+code+'.');
      return [code,{status:x.status,grade:x.grade,period:x.period??''}];
    }));
  }
  try{const stored=localStorage.getItem(storageKey);if(stored)state=validateState(JSON.parse(stored));}catch(e){toast('No se pudo leer el respaldo local. Se cargó el estado inicial.');}
  function approved(code){return state[code].status===APPROVED;}
  function stats(){const done=courses.filter(c=>approved(c.code));const active=courses.filter(c=>state[c.code].status===ACTIVE).length;return {done:done.length,active,pending:courses.length-done.length-active,credits:done.reduce((s,c)=>s+c.credits,0),bp:done.filter(c=>c.isBP).reduce((s,c)=>s+c.credits,0)};}
  const totalCredits=courses.reduce((s,c)=>s+c.credits,0), totalBP=courses.filter(c=>c.isBP).reduce((s,c)=>s+c.credits,0);
  function enabled(c,s){if(c.prereqMode==='MANUAL')return false;const checks=c.prereqCodes.map(approved);if(c.minCredits)checks.push(s.credits>=c.minCredits);if(c.minBPCredits)checks.push(s.bp>=c.minBPCredits);return c.prereqMode==='ANY'?checks.some(Boolean):checks.every(Boolean);}
  function available(c,s){return state[c.code].status===PENDING&&enabled(c,s);}
  const stateKey=code=>keys[statuses.indexOf(state[code].status)];
  const shortState=code=>['Aprobada','En curso','Pendiente'][statuses.indexOf(state[code].status)];
  const tag=code=>`<span class="status-tag ${stateKey(code)}">${shortState(code)}</span>`;
  function renderDashboard(s){const k=[['Aprobadas',s.done,60,'Materias completadas'],['En curso',s.active,null,'Inscritas actualmente'],['Pendientes',s.pending,null,`${courses.filter(c=>available(c,s)).length} disponibles`],['Créditos aprobados',s.credits,totalCredits,'Total acumulado'],['Créditos BP',s.bp,totalBP,'Bloque profesional básico']];
    $('kpis').innerHTML=k.map(([label,val,max,cap])=>`<div class="kpi"><div class="kpi-label">${label}</div><div class="kpi-value">${val}${max!==null?`<small> / ${max}</small>`:''}</div><div class="kpi-caption">${cap}</div></div>`).join('');
    const percent=s.done/courses.length*100;$('progress-number').textContent=percent.toFixed(1).replace('.',',')+'%';$('progress-fill').style.width=percent+'%';$('progress-track').setAttribute('aria-valuenow',percent.toFixed(1));$('progress-caption').textContent=`${s.done} de ${courses.length} materias aprobadas · ${s.pending+s.active} por completar`;
  }
  function renderFilters(){$('filters').innerHTML=filters.map(([key,label])=>`<button type="button" class="pill" data-filter="${key}" aria-pressed="${key===filter}">${label}</button>`).join('');}
  function matches(c,s){const query=norm($('search').value);return (!query||norm(c.name+' '+c.code).includes(query))&&(filter==='all'||(filter==='available'?available(c,s):stateKey(c.code)===filter));}
  function card(c,s){const a=available(c,s), manual=c.prereqMode==='MANUAL';return `<article class="course${a?' available':''}" data-code="${c.code}" data-state="${stateKey(c.code)}"><div class="course-top"><span class="code">${c.code}</span><button class="relation-btn" type="button" aria-label="Explorar prelaciones de ${esc(c.name)}" title="Explorar prelaciones" aria-pressed="false">${iconLink}</button></div><h3 class="course-name">${esc(c.name)}</h3><div class="course-meta"><span class="credits">${c.credits} cr</span>${c.isBP?'<span class="bp-tag" title="Crédito BP">BP</span>':''}${a?'<span class="availability">Disponible</span>':manual?'<span class="manual-tag">Revisión manual</span>':''}</div><p class="prereq" title="${esc(c.prereqLabel||'Sin prelación')}">${c.prereqLabel?`Req: ${esc(c.prereqLabel)}`:'Sin prelación'}</p><select class="course-status" aria-label="Estado de ${esc(c.name)}">${statuses.map(st=>`<option${state[c.code].status===st?' selected':''}>${st}</option>`).join('')}</select></article>`;}
  function renderBoard(s){const visible=courses.filter(c=>matches(c,s));const set=new Set(visible.map(c=>c.code));$('result-count').textContent=`${visible.length} / ${courses.length} materias`;
    $('board').innerHTML=roman.map((r,i)=>{const term=courses.filter(c=>c.trimester===i+1);const count=term.filter(c=>approved(c.code)).length;return `<section class="term" aria-label="Trimestre ${r}"><div class="term-head"><div class="term-top"><h3>TRIM. ${r}</h3><span class="term-count">${count}/5</span></div><div class="mini-track"><div style="width:${count/5*100}%"></div></div></div>${term.map(c=>set.has(c.code)?card(c,s):'<div class="course-placeholder" aria-hidden="true">—</div>').join('')}</section>`;}).join('');
    if(pinned&&!set.has(pinned))pinned=null;hovered=null;paintRelations();
  }
  function paintRelations(){const code=pinned||hovered;const c=byCode.get(code);const req=new Set(c?.prereqCodes||[]);const dependents=new Set(c?courses.filter(x=>x.prereqCodes.includes(code)).map(x=>x.code):[]);
    for(const card of $('board').querySelectorAll('.course')){const k=card.dataset.code;card.classList.toggle('focused',k===code);card.classList.toggle('requirement',req.has(k));card.classList.toggle('dependent',dependents.has(k));card.classList.toggle('dim',!!c&&k!==code&&!req.has(k)&&!dependents.has(k));card.querySelector('.relation-btn').setAttribute('aria-pressed',String(k===pinned));}
    $('relation-help').innerHTML=c?`<strong>${esc(c.name)}</strong> · <span class="req-text">${req.size} requisito(s) directo(s)</span> · <span class="next-text">${dependents.size} materia(s) vinculada(s)</span>${c.prereqLabel?' · '+esc(c.prereqLabel):''}${c.prereqMode==='MANUAL'?' · Confirmación manual':''}${pinned?' · Toca de nuevo o pulsa Esc para salir':''}`:'<span>↳</span> Pasa el cursor por una materia o toca su ícono de conexión para explorar las prelaciones.';
  }
  function renderMinors(){let complete=0;$('minor-grid').innerHTML=minors.map((m,i)=>{const count=m.codes.filter(approved).length;const all=count===m.codes.length;if(all)complete++;return `<article class="minor-card"><span class="minor-index">MINOR / ${String(i+1).padStart(2,'0')}</span><h3>${esc(m.name)}</h3><div class="minor-stat"><strong>${all?'Completado':'En seguimiento'}</strong><span class="mono">${count}/${m.codes.length} · ${Math.round(count/m.codes.length*100)}%</span></div><div class="mini-track"><div style="width:${count/m.codes.length*100}%"></div></div><ul class="minor-list">${m.codes.map(code=>{const c=byCode.get(code);return `<li><div><strong>${esc(c.name)}</strong><small>${code} · ${roman[c.trimester-1]} · ${c.credits} cr</small></div>${tag(code)}</li>`;}).join('')}</ul></article>`;}).join('');$('minor-summary').textContent=`${complete} / ${minors.length} completados`;
  }
  function renderNoteKPIs(){const graded=courses.filter(c=>state[c.code].grade!==null);const credits=graded.reduce((a,c)=>a+c.credits,0);const avg=credits?graded.reduce((a,c)=>a+state[c.code].grade*c.credits,0)/credits:null;const noGrade=courses.filter(c=>approved(c.code)&&state[c.code].grade===null).length;$('note-kpis').innerHTML=[['Índice ponderado /20',avg===null?'—':avg.toFixed(2).replace('.',',')],['Notas registradas',graded.length],['Aprobadas sin nota',noGrade]].map(([label,val])=>`<div class="note-kpi"><span>${label}</span><div class="note-number">${val}</div></div>`).join('');}
  function renderNotes(){const st=$('note-status').value,t=$('note-term').value;const shown=courses.filter(c=>(st==='all'||state[c.code].status===st)&&(t==='all'||c.trimester===Number(t)));$('note-body').innerHTML=shown.map(c=>`<tr data-code="${c.code}"><td>${esc(c.name)}<small>${c.code}</small></td><td class="mono">${roman[c.trimester-1]}</td><td class="mono">${c.credits}</td><td>${tag(c.code)}</td><td><input type="number" min="0" max="20" step="any" inputmode="decimal" data-field="grade" aria-label="Nota de ${esc(c.name)}" value="${esc(state[c.code].grade)}" placeholder="—"></td><td><input type="text" data-field="period" aria-label="Período de ${esc(c.name)}" value="${esc(state[c.code].period)}" placeholder="2627-2"></td></tr>`).join('')||'<tr><td colspan="6" class="empty">No hay materias con estos filtros.</td></tr>';renderNoteKPIs();}
  function renderAll(){const s=stats();renderDashboard(s);renderBoard(s);renderMinors();renderNotes();}
  function switchTab(next){tab=next;for(const b of document.querySelectorAll('[data-tab]')){const active=b.dataset.tab===next;b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;$(b.dataset.tab+'-panel').hidden=!active;}hovered=null;pinned=null;paintRelations();}
  function setTheme(dark){document.documentElement.dataset.theme=dark?'dark':'light';$('theme').innerHTML=dark?sun:moon;$('theme').setAttribute('aria-label',dark?'Activar modo claro':'Activar modo oscuro');try{localStorage.setItem(themeKey,dark?'dark':'light');}catch(e){}}
  try{setTheme(localStorage.getItem(themeKey)==='dark');}catch(e){setTheme(false);}
  $('note-term').insertAdjacentHTML('beforeend',roman.map((r,i)=>`<option value="${i+1}">${r}</option>`).join(''));
  for(const b of document.querySelectorAll('[data-tab]')){b.addEventListener('click',()=>switchTab(b.dataset.tab));b.addEventListener('keydown',e=>{const tabs=['flow','minors','notes'];let i=tabs.indexOf(b.dataset.tab);if(e.key==='ArrowRight')i=(i+1)%3;else if(e.key==='ArrowLeft')i=(i+2)%3;else if(e.key==='Home')i=0;else if(e.key==='End')i=2;else return;e.preventDefault();switchTab(tabs[i]);$('tab-'+tabs[i]).focus();});}
  $('theme').addEventListener('click',()=>setTheme(document.documentElement.dataset.theme!=='dark'));
  $('filters').addEventListener('click',e=>{const b=e.target.closest('[data-filter]');if(!b)return;filter=b.dataset.filter;renderFilters();renderBoard(stats());});
  $('search').addEventListener('input',()=>renderBoard(stats()));
  $('panorama').addEventListener('click',()=>{panorama=!panorama;$('board').classList.toggle('panorama',panorama);$('panorama').setAttribute('aria-pressed',String(panorama));$('panorama').querySelector('span').textContent=panorama?'Vista normal':'Vista panorámica';$('board-scroll').scrollLeft=0;});
  $('board').addEventListener('change',e=>{if(!e.target.matches('.course-status'))return;const code=e.target.closest('.course').dataset.code;state[code].status=e.target.value;save();renderAll();});
  $('board').addEventListener('pointerover',e=>{if(e.pointerType==='touch'||pinned)return;const card=e.target.closest('.course');if(card&&card.dataset.code!==hovered){hovered=card.dataset.code;paintRelations();}});
  $('board').addEventListener('pointerout',e=>{if(e.pointerType==='touch'||pinned)return;const card=e.target.closest('.course');if(card&&!card.contains(e.relatedTarget)){hovered=null;paintRelations();}});
  $('board').addEventListener('click',e=>{const b=e.target.closest('.relation-btn');if(!b)return;const code=b.closest('.course').dataset.code;pinned=pinned===code?null:code;hovered=null;paintRelations();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){pinned=null;hovered=null;paintRelations();}if(e.key==='/'&&tab==='flow'&&!e.target.matches('input,textarea,select,[contenteditable]')){e.preventDefault();$('search').focus();}});
  $('note-status').addEventListener('change',renderNotes);$('note-term').addEventListener('change',renderNotes);
  $('note-body').addEventListener('input',e=>{const input=e.target;if(!input.matches('input[data-field]'))return;const code=input.closest('tr').dataset.code;if(input.dataset.field==='grade'){const grade=input.value===''?null:input.valueAsNumber;if(input.validity.badInput||(grade!==null&&(!Number.isFinite(grade)||grade<0||grade>20))){input.setCustomValidity('La nota debe estar entre 0 y 20.');return;}input.setCustomValidity('');state[code].grade=grade;}else state[code].period=input.value;save();renderNoteKPIs();});
  $('note-body').addEventListener('change',e=>{const input=e.target;if(input.dataset.field==='grade'&&!input.validity.valid){const code=input.closest('tr').dataset.code;input.value=state[code].grade??'';input.setCustomValidity('');toast('La nota debe estar entre 0 y 20.');}});
  $('export').addEventListener('click',()=>{const backup={schemaVersion:1,plan:'UNIMET-SISTEMAS',exportedAt:new Date().toISOString(),state};const url=URL.createObjectURL(new Blob([JSON.stringify(backup,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='mi-ruta-sistemas-respaldo.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Respaldo JSON exportado.');});
  $('import').addEventListener('click',()=>$('import-file').click());
  $('import-file').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{const backup=JSON.parse(await file.text());if(backup.schemaVersion!==1||backup.plan!=='UNIMET-SISTEMAS')throw Error('Este respaldo no corresponde a Mi ruta Sistemas (versión 1).');const next=validateState(backup.state);if(!confirm('¿Reemplazar tu progreso local por el respaldo importado?'))return;state=next;const saved=save();renderAll();toast(saved?'Respaldo importado correctamente.':'Respaldo importado, pero no se pudo guardar localmente.');}catch(err){toast('No se pudo importar: '+err.message);}finally{e.target.value='';}});
  $('reset').addEventListener('click',()=>{if(!confirm('¿Restaurar los estados, notas y períodos originales del Excel? Se perderán los cambios locales.'))return;state=initial();const saved=save();renderAll();toast(saved?'Estado inicial restaurado.':'Estado inicial restaurado, sin guardado local.');});
  renderFilters();renderAll();save();
})();
