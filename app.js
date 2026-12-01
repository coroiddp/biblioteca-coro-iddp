const catalog=window.CATALOG;
const groups=['Temas especiales','Himnario Partituras','Himnario Histórico'];
const nav=[['inicio','Inicio'],['temas','Temas especiales'],['himnario','Himnario Partituras'],['historico','Himnario Histórico'],['presentacion','Presentación'],['contacto','Contacto']];
const groupPages=['temas','himnario','historico'];
const state={page:'inicio',search:'',year:'Todos',selected:null,category:'Todos',resourceSearch:''};
const main=document.getElementById('main');
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const safe=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const hymnYearPattern=/(?:\s*[-–—]\s*|\s+)([12]\d{3})\s*$|(?:\s*[-–—]\s*)?\s*\(([12]\d{3})\)\s*$/;
const priorityPattern=/(?:\s*[-–—]\s*|\s+)prioritario\s*$|(?:\s*[-–—]\s*)?\s*\(prioritario\)\s*$/i;
const isPriority=e=>priorityPattern.test(e.title);
const cleanName=e=>e.title.replace(priorityPattern,'').trim();
const hymnYear=e=>e.group!==0&&/^\d{1,3}\s*[-–—. ]/.test(cleanName(e))?cleanName(e).match(hymnYearPattern):null;
const yearOf=e=>e.group===0?(cleanName(e).match(/^\d{4}/)||[])[0]||'':(hymnYear(e)?.[1]||hymnYear(e)?.[2]||'');
const titleOf=e=>e.group===0?cleanName(e).replace(/^\d{4}\s*-\s*/,''):hymnYear(e)?cleanName(e).replace(hymnYearPattern,'').trim():cleanName(e);
const sort=(a,b)=>a.group===0?(Number(yearOf(b))-Number(yearOf(a))||a.title.localeCompare(b.title,'es')):a.title.localeCompare(b.title,'es',{numeric:true});
function go(page){state.page=page;state.selected=null;state.search='';state.year='Todos';render();window.scrollTo(0,0)}
function category(f){
 const n=normalize(f.title+' '+f.path).replace(/[_-]/g,' '),mime=f.mime;
 if(mime.startsWith('video/'))return 'Videos';
 if(mime.startsWith('audio/'))return /\b(voz|voces|soprano|contralto|tenor|tenores|baritono|altos|bajos|sopranos|satb)\b/.test(n)?'Voces':'Audios';
 if(/\bletra\b/.test(n))return 'Letras';
 if(/\bacorde[s]?\b/.test(n))return 'Acordes';
 if(mime==='application/pdf'||/\bpartitura[s]?\b/.test(n))return 'Partituras';
 return 'Otros';
}
function action(f){let c=category(f);if(c==='Videos')return /tutorial|guitarr|mandolin|violin|tromp|saxo|piano|flaut|bajo|bass|cuerdas|vientos/.test(normalize(f.title+' '+f.path))?'Ver tutorial':'Ver video';if(c==='Voces'||c==='Audios')return 'Escuchar';if(c==='Letras')return 'Ver letra';if(c==='Acordes')return 'Ver acordes';if(c==='Partituras')return 'Ver partitura';return 'Ver archivo'}
function ext(f){return (f.title.match(/\.([a-z0-9]+)$/i)||['','Archivo'])[1].toUpperCase()}
function size(n){return n>=1048576?(n/1048576).toFixed(1).replace('.',',')+' MB':n>=1024?Math.round(n/1024)+' KB':''}
function render(){
 document.getElementById('nav').innerHTML=nav.map(([id,label])=>'<button class="'+(state.page===id?'active':'')+'" onclick="go(\''+id+'\')">'+label+'</button>').join('');
 if(state.selected!==null){detail();return}
 if(state.page==='presentacion'){main.innerHTML='<section class="panel info"><h1>Presentación</h1><h2>Bienvenidos/as</h2><p>Reciban una cordial bienvenida al espacio del Coro General IDDP, perteneciente a nuestra amada Iglesia de Dios Pentecostal.</p><h2>Misión</h2><p>De acuerdo con el estatuto de nuestra misión, la Dirección General de Música y Adoración tiene la responsabilidad de investigar, desarrollar, editar y llevar a la práctica el repertorio del himnario y de los coros de la Iglesia de Dios Pentecostal, procurando que toda la institución comparta criterios musicales comunes.</p><p>Como institución, asumimos esta tarea y el compromiso de coordinar actividades musicales tanto presenciales como a distancia, entre ellas ensayos, conciertos, cantatas, óperas, musicales y otras iniciativas que contribuyan a los objetivos de la Dirección.</p><h2>Nuestro trabajo</h2><p>Avanzamos progresivamente en la creación y organización de la música de alabanza a Dios, agradecidos por todo cuanto nos ha concedido. Confiamos en su ayuda para fomentar la participación y la unidad musical de los coristas de nuestra Iglesia, dentro de Chile y también en el extranjero.</p><p>Si, conforme a los designios de Dios, esta labor llega a ser de utilidad para otras congregaciones, damos gracias al Señor por permitirnos servir y participar de la bendición de trabajar en su obra.</p><p><strong>Unidos para Cristo.</strong></p></section>';return}
 if(state.page==='contacto'){main.innerHTML='<section class="panel info"><h1>Contacto</h1><p>Para consultas sobre el Coro General IDDP, el repertorio y los materiales de estudio, puedes escribirnos a nuestro correo electrónico institucional.</p><p><strong>Correo electrónico:</strong> <a href="mailto:coroiddp@gmail.com">coroiddp@gmail.com</a></p></section>';return}
 let group=groupPages.indexOf(state.page),isHome=group<0;
 let hero=isHome?'<section class="hero"><div><span class="eyebrow">Iglesia de Dios Pentecostal</span><h1>Biblioteca musical</h1><p>Encuentra las alabanzas, himnos, pistas vocales, tutoriales instrumentales, partituras y letras del Coro General IDDP.</p><strong>UNIDOS PARA CRISTO</strong></div><img src="logo-azul.png" alt="Emblema del Coro General IDDP"></section><div class="summary">'+groups.map((g,i)=>'<button onclick="go(\''+groupPages[i]+'\')"><strong>'+g+'</strong><span>'+catalog.filter(e=>e.group===i).reduce((s,e)=>s+e.files.length,0)+' recursos</span></button>').join('')+'</div>':'';
 let years=[...new Set(catalog.filter(e=>e.group===group).map(yearOf))].filter(Boolean).sort((a,b)=>b-a);
 main.innerHTML=hero+(isHome?priorities():'')+'<div class="sectionhead"><div><h2>'+(isHome?'Todo el repertorio':groups[group])+'</h2><p>'+(isHome?'Busca por título, número de himno o instrumento.':group===0?'Explora las alabanzas por título y año.':'Busca por título o número de himno.')+'</p></div><span id="count" class="year"></span></div><div class="filters"><input id="search" type="search" placeholder="Buscar por nombre, número o recurso…" aria-label="Buscar en el repertorio">'+(group>=0&&years.length?'<select id="year" aria-label="Filtrar por año"><option>Todos</option>'+years.map(y=>'<option>'+y+'</option>').join('')+'</select>':'')+'</div><div class="catalog-info">Catálogo vinculado a Google Drive · Los archivos mantienen sus permisos de acceso originales.</div><div class="catalog" id="catalog"></div>';
 document.getElementById('search').value=state.search;document.getElementById('search').oninput=e=>{state.search=e.target.value;cards()};
 let year=document.getElementById('year');if(year){year.value=state.year;year.onchange=e=>{state.year=e.target.value;cards()}}cards();
}
function cardMarkup(e){return '<button class="card" '+(isPriority(e)?'style="border-color:#dcb51b;background:#fffdf6"':'')+' onclick="selectSong('+e.index+')"><div class="cardtop"><span class="note">'+(e.group===0?'♫':'♬')+'</span><span class="year">'+safe(e.group===0?(yearOf(e)||groups[e.group]):groups[e.group]+(yearOf(e)?' · '+yearOf(e):''))+'</span>'+(isPriority(e)?'<span class="badge" style="margin-left:auto;background:#fff0bd;color:#725d16">Prioritario</span>':'')+'</div><h3>'+safe(titleOf(e))+'</h3>'+(e.collection?'<span class="collection">'+safe(e.collection)+'</span>':'')+'<div class="cardbottom"><span>'+e.files.length+' recurso'+(e.files.length===1?'':'s')+'</span><span class="open">Ver tema</span></div></button>'}
function priorities(){let rows=catalog.map((e,index)=>({...e,index})).filter(isPriority).sort((a,b)=>a.group-b.group||sort(a,b));return rows.length?'<section aria-label="Repertorio prioritario"><div class="sectionhead"><div><h2>Repertorio prioritario</h2><p>Material destacado para preparar y estudiar.</p></div><span class="year">'+rows.length+' temas</span></div><div class="catalog">'+rows.map(cardMarkup).join('')+'</div></section>':''}
function cards(){
 let group=groupPages.indexOf(state.page),q=normalize(state.search.trim());
 let rows=catalog.map((e,index)=>({...e,index})).filter(e=>(group<0||e.group===group)&&(state.year==='Todos'||yearOf(e)===state.year)&&(!q||normalize(e.title+' '+e.collection).includes(q)||e.files.some(f=>normalize(f.title+' '+f.path).includes(q)))).sort((a,b)=>a.group-b.group||sort(a,b));
 document.getElementById('count').textContent=rows.length+' entradas';
 document.getElementById('catalog').innerHTML=rows.length?rows.map(cardMarkup).join(''):'<div class="empty">No se encontraron resultados con esos filtros.</div>';
}
function selectSong(index){state.selected=index;state.category='Todos';state.resourceSearch='';render();window.scrollTo(0,0)}
function detail(){
 let e=catalog[state.selected];let cats=['Todos','Videos','Voces','Audios','Partituras','Letras','Acordes','Otros'].filter(c=>c==='Todos'||e.files.some(f=>category(f)===c));
 main.innerHTML='<button class="back" onclick="state.selected=null;render()">‹ Volver al repertorio</button><section class="panel"><div class="detail-head"><span class="note">♫</span><div><span class="year">'+safe(groups[e.group]+(yearOf(e)?' · '+yearOf(e):''))+'</span>'+(isPriority(e)?'<span class="badge" style="margin-left:10px;background:#fff0bd;color:#725d16">Prioritario</span>':'')+'<h1>'+safe(titleOf(e))+'</h1>'+(e.collection?'<span class="collection">'+safe(e.collection)+'</span>':'')+'</div></div><a class="browse-link" href="'+safe(e.url)+'" target="_blank" rel="noopener">Abrir carpeta original de Drive</a><div class="tabs" id="tabs">'+cats.map(c=>'<button class="'+(c===state.category?'active':'')+'" onclick="tab(\''+c+'\')">'+c+(c==='Todos'?' ('+e.files.length+')':'')+'</button>').join('')+'</div><input class="resource-filter" id="resourceSearch" type="search" placeholder="Buscar instrumento, voz o archivo…" aria-label="Buscar recurso"><div id="resourceCount" class="resource-count"></div><div id="resources"></div></section>';
 let input=document.getElementById('resourceSearch');input.value=state.resourceSearch;input.oninput=()=>{state.resourceSearch=input.value;resources()};resources();
}
function tab(c){state.category=c;detail()}
function resources(){
 let e=catalog[state.selected],q=normalize(state.resourceSearch.trim());
 let list=e.files.map((f,i)=>({...f,i})).filter(f=>(state.category==='Todos'||category(f)===state.category)&&(!q||normalize(f.title+' '+f.path).includes(q))).sort((a,b)=>category(a).localeCompare(category(b),'es')||a.path.localeCompare(b.path,'es')||a.title.localeCompare(b.title,'es',{numeric:true}));
 document.getElementById('resourceCount').textContent=list.length+' de '+e.files.length+' recursos';
 document.getElementById('resources').innerHTML=list.length?list.map(f=>'<div class="resource"><span class="type">'+safe(ext(f))+'</span><div class="desc"><strong>'+safe(f.title)+'</strong><small>'+safe([category(f),f.path,size(f.size)].filter(Boolean).join(' · '))+'</small></div><button onclick="showResource('+f.i+')">'+action(f)+'</button></div>').join(''):'<div class="empty">No hay recursos para esta búsqueda.</div>';
}
const viewer=document.getElementById('preview');
function showResource(i){
 let f=catalog[state.selected].files[i];document.getElementById('resourceTitle').textContent=f.title;document.getElementById('resourceMeta').textContent=[category(f),size(f.size)].filter(Boolean).join(' · ');document.getElementById('originalLink').href=f.url;document.getElementById('fileFrame').src='https://drive.google.com/file/d/'+encodeURIComponent(f.id)+'/preview';viewer.showModal();
}
viewer.addEventListener('close',()=>{document.getElementById('fileFrame').src='about:blank'});
render();
