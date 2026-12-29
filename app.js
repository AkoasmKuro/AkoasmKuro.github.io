'use strict';
const $ = sel => document.querySelector(sel);
const main = $('#main'), modal=$('dialog');
const areas={math:'Mathematics',electives:'Interdisciplinary Electives'};
const kinds={note:'Notes',textbook:'Textbooks'};
const shapes={
  search:'<circle cx="10.6" cy="10.6" r="7.6"/><path d="m16.3 16.3 5 5"/>',
  moon:'<path d="M20.6 14.4A9 9 0 0 1 9.6 3.2 9 9 0 1 0 20.6 14.4Z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  arrow:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
  left:'<path d="m15 5-7 7 7 7"/>',right:'<path d="m9 5 7 7-7 7"/>',
  save:'<path d="M5 3h14v18l-7-5-7 5Z"/>',
  books:'<path d="M3 4h4v16H3zM7 6h4v14H7zM13 5l4-1 4 15-4 1zM3 8h4M3 17h4"/>',
  note:'<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M3 7h4m-4 5h4m-4 5h4m4-10h5m-5 4h5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>'
};
function icon(key){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65">'+shapes[key]+'</svg>'}
function esc(x){return String(x??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))}
function read(key,def){try{return JSON.parse(localStorage.getItem('ako-'+key))??def}catch{return def}}
function save(key,value){try{localStorage.setItem('ako-'+key,JSON.stringify(value))}catch{$('#toast').textContent='Storage is disabled. Changes last for this visit.'}}
let items=[],saved=new Set(read('saved',[])),figure=0,loadError=false;
const theme=$('#theme');
function draw(){
  const dark=document.documentElement.dataset.theme==='dark';
  theme.innerHTML=icon(dark?'sun':'moon');
  theme.setAttribute('aria-label',dark?'Use light theme':'Use dark theme');
  $('meta[name=theme-color]').content=dark?'#142422':'#f9f8f2';
  if(!$('#plate'))return;
  Plates.plate($('#plate'),figure);
  $('#figureName').textContent=Plates.names[figure];
  $('#plate').setAttribute('aria-label',Plates.names[figure]);
  document.querySelectorAll('.cover').forEach((c,i)=>Plates.illustration(c,i===1));
}
theme.onclick=()=>{
  const value=document.documentElement.dataset.theme==='dark'?'light':'dark';
  document.documentElement.dataset.theme=value;
  try{localStorage.setItem('ako-theme',value)}catch{}
  draw();
};
$('#up').onclick=e=>{e.preventDefault();window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})};
function searchField(id,placeholder){
  return '<label class="search">'+icon('search')+'<input type="search" aria-label="'+placeholder+'" autocomplete="off" id="'+id+'" placeholder="'+placeholder+'"></label>';
}
function match(q,list=items){
  const words=q.toLowerCase().trim().split(/\s+/);
  return list.filter(x=>words.every(w=>x.index.includes(w))).sort((a,b)=>score(b)-score(a));
  function score(x){return words.reduce((s,w)=>s+Number(x.title.toLowerCase().includes(w)),0)}
}
function empty(title,detail,glyph='books'){
  if(loadError)return '<div class="empty">The library could not be loaded. <button id="retry" onclick="location.reload()">Try again</button></div>';
  return '<div class="empty">'+icon(glyph)+'<div><strong>'+title+'</strong><span>'+detail+'</span></div></div>';
}
function row(x){
  return '<a class="row" href="#/read/'+x.id+'">'+icon(x.kind==='note'?'note':'books')+'<div><b lang="'+x.lang+'">'+esc(x.title)+'</b><small>'+esc(x.course)+' · '+kinds[x.kind]+'</small></div><time>'+esc(x.displayDate??x.updated)+'</time>'+icon('arrow')+'</a>';
}
function home(){
  const recent=read('recent',''),resume=items.find(x=>x.id===recent);
  main.innerHTML=`
  <div class="hero"><div class="intro">
  <h1>Akoasm’s<br><em>Notebook</em><span>.</span></h1>
  <p>Course notes and textbooks in mathematics<br class="wide"> and across disciplines.</p>
  <button id="heroSearch">${icon('search')}<span>Search the library</span><kbd>/</kbd></button>
  </div>
  <figure><canvas id="plate" role="img"></canvas>
  <figcaption><button aria-label="Previous figure" id="prev">${icon('left')}</button><span aria-live="polite"><i id="figNo">Fig. 01</i><b id="figureName"></b></span><button aria-label="Next figure" id="next">${icon('right')}</button></figcaption></figure></div>
  <div class="heading"><h2>Collections</h2><a href="#/library">View library ${icon('arrow')}</a></div>
  <div class="shelves">${Object.entries(areas).map(([key,title])=>{
    const list=items.filter(x=>x.area===key);
    return '<a class="shelf '+key+'" href="#/library?area='+key+'"><canvas class="cover" aria-hidden="true"></canvas><div class="meta">'+icon(key==='math'?'books':'note')+
    '</div><h3>'+title+'</h3><small>'+count(list,'note')+' <i>·</i> '+count(list,'textbook')+'</small><span class="go">'+icon('arrow')+'</span></a>';
  }).join('')}</div>
  ${resume?'<div class="heading"><h2>Continue reading</h2></div>'+row(resume):''}
  <div class="heading"><h2>Recently added</h2><a href="#/archive">Archive ${icon('arrow')}</a></div>
  ${items.length?[...items].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,4).map(row).join(''):empty('No materials yet','New notes and textbooks will appear here.','clock')}`;
  $('#heroSearch').onclick=openSearch;
  for(let [id,direction] of [['#prev',-1],['#next',1]])$(id).onclick=()=>{
    figure=(figure+direction+Plates.names.length)%Plates.names.length;
    $('#figNo').textContent='Fig. 0'+(figure+1);draw();
  };
}
function count(list,kind){
  const n=list.filter(x=>x.kind===kind).length;
  return n+' '+kind+(n===1?'':'s');
}
function groupBy(list,keyFor){
  const groups=new Map();
  for(const item of list){
    const key=keyFor(item);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(item);
  }
  return groups;
}
const labelSort=(a,b)=>a.localeCompare(b,'zh-CN',{numeric:true});
const chapterSort=(a,b)=>a.order-b.order||labelSort(a.title,b.title);
function libraryDisclosure(className, titleClass, english, chinese, content){
  const title=chinese
    ? '<span lang="en">'+esc(english)+'</span>'+
      '<span lang="zh-CN" class="library-title-zh">'+esc(chinese)+'</span>'
    : esc(english);

  return '<details class="'+className+'">'+
    '<summary class="'+titleClass+'"><span class="library-label">'+title+'</span></summary>'+
    content+'</details>';
}

function libraryGroups(items){
  const groups=groupBy(items,item=>item.library_group??item.course);

  return [...groups.keys()].sort(labelSort).map(name=>{
    const group=groups.get(name);
    const sections=groupBy(group,item=>item.library_section??'');

    const content=[...sections.keys()].sort(labelSort).map(section=>{
      const entries=sections.get(section);
      const rows=entries.sort(chapterSort).map(row).join('');
      if(!section)return rows;

      const chinese=entries.find(item=>item.library_section_zh)?.library_section_zh;
      return libraryDisclosure(
        'library-subgroup','library-subgroup-title',section,chinese,rows
      );
    }).join('');

    if(!name)return '<div class="library-group">'+content+'</div>';

    const chinese=group.find(item=>item.library_group_zh)?.library_group_zh;
    return libraryDisclosure(
      'library-group','library-group-title',name,chinese,content
    );
  }).join('');
}

function browse(page,params){
  const archive=page==='archive',onlySaved=page==='saved',library=page==='library';
  const sub=onlySaved?'Saved on this device':archive?'By publication year':'';
  const list=items.filter(x=>!onlySaved||saved.has(x.id));
  const options=(label,values)=>'<option value="">'+label+'</option>'+Object.entries(values).map(([key,value])=>'<option value="'+esc(key)+'">'+esc(value)+'</option>').join('');
  const years=[...new Set(list.map(x=>x.date.slice(0,4)))].sort().reverse();
  const yearOptions=years.map(y=>'<option>'+y+'</option>').join('');
  main.innerHTML=`<section class="section">${sub?'<small>'+sub+'</small>':''}<h1>${page[0].toUpperCase()+page.slice(1)}</h1>
  <div class="filters">${searchField('filter','Search titles, topics or text')}
  <select id="area" aria-label="Collection">${options('All collections',areas)}</select>
  <select id="kind" aria-label="Material type">${options('All materials',kinds)}</select>
  ${archive?'<select id="year" aria-label="Year"><option value="">All years</option>'+yearOptions+'</select>':''}</div>
  <div id="results" aria-live="polite"></div></section>`;
  function refresh(){
    const controls=[...document.querySelectorAll('.filters input,.filters select')];
    const q=new URLSearchParams();for(let c of controls)if(c.value)q.set(c.id,c.value);
    history.replaceState(null,'','#/'+page+(q.size?'?'+q:''));
    const result=match($('#filter').value,list.filter(x=>
      (!$('#area').value||x.area===$('#area').value)&&(!$('#kind').value||x.kind===$('#kind').value)&&
      (!archive||!$('#year').value||x.date.startsWith($('#year').value))));
    let content;
    if(library){
      content=libraryGroups(result);
    }else{
      const groups=groupBy(result,x=>archive?x.date.slice(0,4):x.course);
      const keys=[...groups.keys()].sort((a,b)=>archive?b.localeCompare(a):a.localeCompare(b,'zh-CN'));
      content=keys.map(k=>'<div class="heading"><h2>'+esc(k)+'</h2></div>'+
        groups.get(k).sort((a,b)=>archive?b.date.localeCompare(a.date):chapterSort(a,b))
          .map(x=>row({...x,displayDate:archive?x.date:x.updated})).join('')).join('');
    }
    $('#results').innerHTML=content||(q.size?empty('No matching materials','Try another term or change the filters.'):
      onlySaved?empty('Nothing saved yet','Open a note or textbook and select Save.','save'):empty('No materials yet','Published notes and textbooks will appear here.'));
  }
  document.querySelectorAll('.filters input,.filters select').forEach(c=>{
    c.value=params.get(c.id)||''; if(c.selectedIndex===-1)c.selectedIndex=0;c.oninput=refresh;
  });
  refresh();
}
function math(){
  const article=$('article');
  if(!article||!/(\$|\\\(|\\\[|math\/tex)/.test(article.innerHTML))return;
  if(window.MathJax?.typesetPromise){MathJax.typesetPromise([article]);return}
  if($('#mathjax'))return;
  window.MathJax={tex:{inlineMath:[['$','$'],['\\(','\\)']],tags:'ams'},options:{skipHtmlTags:['script','noscript','style','textarea','pre','code']}};
  const s=document.createElement('script');s.id='mathjax';s.src='https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-chtml.js';
  s.onerror=()=>{s.remove();$('#toast').textContent='Math renderer unavailable. Showing TeX.'};
  document.head.append(s);
}
function reader(id){
  const x=items.find(m=>m.id===id);
  if(!x){main.innerHTML=empty('Material unavailable','Check the address or browse the library.');return}
  save('recent',id);
  document.title=x.title+' · Akoasm';
  const siblings=items.filter(y=>y.course===x.course&&y.area===x.area&&y.kind===x.kind).sort(chapterSort);
  const n=siblings.indexOf(x);
  function neighbor(y,label){return y?'<a href="#/read/'+y.id+'">'+label+'<br>'+esc(y.title)+'</a>':'<span></span>'}
  main.innerHTML=`<section class="reader">
   <div class="heading"><a href="#/library?area=${x.area}">← ${areas[x.area]}</a><button id="save"></button></div>
   <h1 lang="${x.lang}">${esc(x.title)}</h1><small>${esc(x.course)} · ${kinds[x.kind]} · Updated ${esc(x.updated)}</small>
   <div class="topics">${(x.tags||[]).map(t=>'<a href="#/library?filter='+encodeURIComponent(t)+'">'+esc(t)+'</a>').join('')}</div>
   <div class="paper"><aside><details open><summary>Contents</summary><div id="toc"></div></details></aside>
   <div class="body"><article lang="${x.lang}">${x.body}</article>
   ${x.pdf?'<iframe class="pdf-reader" title="PDF reader" src="/pdf-viewer/web/viewer.html?file='+encodeURIComponent(decodeURIComponent(x.pdf))+'"></iframe><p class="downloads"><a download href="'+esc(x.pdf)+'">Download PDF ↓</a></p>':''}
   <div class="neighbors">${neighbor(siblings[n-1],'← Previous')}${neighbor(siblings[n+1],'Next →')}</div>
   </div></div></section>`;
  const button=$('#save');
  function update(){
    button.innerHTML=icon('save')+(saved.has(id)?'Saved':'Save');
    button.setAttribute('aria-pressed',String(saved.has(id)));
  }
  button.onclick=()=>{if(saved.has(id))saved.delete(id);else saved.add(id);save('saved',[...saved]);update()};update();
  let headings=document.querySelectorAll('article h2,article h3');
  if(!headings.length){$('aside').hidden=true;$('.paper').classList.add('single')}
  for(let [index,h] of headings.entries()){
    const link=document.createElement('button');link.textContent=h.textContent;
    link.className=h.tagName;link.onclick=()=>{
      if(innerWidth<800)$('details').open=false;
      history.replaceState(null,'','#/read/'+id+'?section='+(index+1));
      h.scrollIntoView();
    };
    $('#toc').append(link);
  }
  if(innerWidth<800)$('details').open=false;
  $('article').querySelectorAll('table').forEach(t=>{let wrap=document.createElement('div');wrap.className='table';t.before(wrap);wrap.append(t)});
  $('article').querySelectorAll('a[href^="#"]').forEach(a=>{a.onclick=e=>{let target=document.getElementById(decodeURIComponent(a.hash.slice(1)));if(target){e.preventDefault();target.scrollIntoView()}}});
  math();
  const section=Number(new URLSearchParams(location.hash.split('?')[1]).get('section'));
  if(section>0)headings[section-1]?.scrollIntoView();
}
function openSearch(){
  if(modal.open)return;
  $('#searchBox').innerHTML=searchField('query','Search notes and textbooks');
  const input=$('#query');
  input.oninput=()=>{$('#matches').innerHTML=match(input.value).slice(0,18).map(row).join('')||
    (items.length?empty('No matches','Try another search term.'):empty('The library is empty','Published materials will be searchable here.'))};
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#matches a')?.click()}};
  input.oninput();modal.showModal();input.focus();
}
$('#searchToggle').innerHTML=icon('search');$('#searchToggle').onclick=openSearch;
modal.onclick=e=>{if(e.target===modal||e.target.closest('a'))modal.close()};
document.addEventListener('keydown',e=>{
  if(!modal.open&&e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){e.preventDefault();openSearch()}
});
function route(){
  if(location.hash==='#main'){main.focus();return}
  modal.close();window.MathJax?.typesetClear?.();
  const [path,q]=location.hash.slice(2).split('?'),[page,id]=path.split('/');
  document.title=(page?page[0].toUpperCase()+page.slice(1)+' · ':'')+'Akoasm’s Notebook';
  document.querySelectorAll('nav a').forEach(a=>{
    if(a.hash==='#/'+(page==='read'?'library':page))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')
  });
  window.scrollTo(0,0);
  if(page==='read')reader(id);
  else if(['library','archive','saved'].includes(page))browse(page,new URLSearchParams(q));
  else home();
  draw();
}
async function start(){
  route();
  try{
    const response=await fetch('/catalog.json',{cache:'no-cache'});
    if(!response.ok)throw Error(response.status);
    const parsed=await response.json();
    items=parsed.map(x=>{
      const body=new DOMParser().parseFromString(x.body,'text/html').body;
      for(const el of body.querySelectorAll('script[type^="math/tex"]')){
        const delim=el.type.includes('display')?'$$':'$';el.replaceWith(delim+el.textContent+delim);
      }
      const index=[x.title,x.course,x.library_group,x.library_group_zh,x.library_section,x.library_section_zh,
        ...(x.tags||[]),body.textContent].join(' ').toLowerCase();
      return {...x,index,body:body.innerHTML};
    });
  }catch(e){loadError=true;console.error(e)}
  if(!items.length&&!loadError)return;
  route();
}
window.addEventListener('hashchange',route);start();
