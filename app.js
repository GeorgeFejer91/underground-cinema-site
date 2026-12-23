"use strict";
const byId=id=>document.getElementById(id);
const enc=new TextEncoder();
const salt=Uint8Array.from("350e3682e5d6a46b7a1973fd90a4d4ba".match(/../g),v=>parseInt(v,16));
async function decrypt(name,key){
 const response=await fetch(name,{cache:'no-cache'});
 if(!response.ok)throw Error('download');
 const buf=new Uint8Array(await response.arrayBuffer());
 return crypto.subtle.decrypt({name:'AES-GCM',iv:buf.slice(0,12),additionalData:enc.encode(name)},key,buf.slice(12));
}
byId('enter').onsubmit=async event=>{
 event.preventDefault();
 const status=byId('status'),input=byId('password');
 byId('submit').disabled=true;
 status.textContent='Unlocking the archive…';
 try{
  const material=await crypto.subtle.importKey('raw',enc.encode(input.value),'PBKDF2',false,['deriveKey']);
  input.value='';
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:1000000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['decrypt']);
  const data=await decrypt('archive.bin',key);
  const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
  const [films,issues,lookup]=await new Response(stream).json();
  start(films,issues,lookup,key);
  byId('gate').hidden=true;
  byId('catalog').hidden=false;
  byId('q').focus();
 }catch(e){
  status.textContent=e.name==='OperationError'?'Unable to unlock. Check your password and try again.':'Unable to load the archive. Refresh and retry in a current browser.';
  input.focus();
 }finally{byId('submit').disabled=false}
};
byId('lock').onclick=()=>location.replace(location.pathname+'?locked='+Date.now());
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
function start(films,issues,lookup,key){
 const packs=new Map(),urls=new Map();
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
   observer.unobserve(entry.target);
   loadImage(entry.target)
  }
 },{rootMargin:'350px'});
 function observe(e,id){e.dataset.image=id;observer.observe(e)}
 async function loadImage(e){
  const id=e.dataset.image;
  try{
   const [name,offset,size]=lookup[id];
   if(!packs.has(name))packs.set(name,decrypt(name,key).catch(error=>{packs.delete(name);throw error}));
   const data=await packs.get(name);
   if(!urls.has(id))urls.set(id,URL.createObjectURL(new Blob([data.slice(offset,offset+size)],{type:'image/jpeg'})));
   e.src=urls.get(id)
  }catch{e.alt='Preview unavailable. Reopen to retry.'}
 }




const $=id=>document.getElementById(id),full=!!Object.keys(issues).length;
const el=(tag,txt='',cl='')=>{let e=document.createElement(tag);e.className=cl;e.textContent=txt;return e};
function img(key){let e=el('img');observe(e,key);e.loading='lazy';e.alt='Newsletter image';return e}
const norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const letters=Object.entries(issues).map(([id,x])=>({id,date:x.date,title:'Issue · '+x.date,body:x.lines.join(' '),image:x.pics[0]})).sort((a,b)=>b.date.localeCompare(a.date));
for(const f of [...films,...letters]){
 f.issue=f.date.slice(0,4);f.langs=(f.lang||'').split(/, | and | & | \/ /).map(s=>s.trim());f.genres=(f.genre||'').split(',');
 f.index=norm([f.title,f.alt,f.director,f.cast,f.lang,f.genre,f.themes,f.body,f.year,f.date].join(' '));
}
for(const [id,values] of Object.entries({lang:films.flatMap(f=>f.langs),genre:films.flatMap(f=>f.genres),year:films.map(f=>f.year),issue:[...letters,...films].map(f=>f.issue)})){
 let opts=[...new Set(values.filter(Boolean))].sort();if(id==='year'||id==='issue')opts.reverse();
 $(id).add(new Option('All',''));for(let v of opts)$(id).add(new Option(v,v))
}
if(!full){$('viewLabel').hidden=true;$('viewLabel').style.display='none';$('genre').parentNode.style.display='none';$('q').placeholder='Title, director or theme…'}
$('note').textContent=full?'Dates refer to newsletter issues. Years follow the program where available. Cast and genres from IMDb non-commercial datasets, matched by title, director and year where supplied. Themes are words from the listing.':'Film index · Open local/Cinema.html on the archive PC for descriptions, images, cast and full issues.';
let limit=36,results=[];
function draw(){
 const all=$('view').value==='Issues',terms=norm($('q').value).match(/"[^"]+"|\S+/g)||[];
 for(let k of ['lang','year','genre'])$(k).disabled=all;
 results=(all?letters:films).filter(f=>(!$('issue').value||f.issue===$('issue').value)&&(all||(!$('year').value||f.year===$('year').value)&&(!$('lang').value||f.langs.includes($('lang').value))&&(!$('genre').value||f.genres.includes($('genre').value)))&&terms.every(t=>f.index.includes(t.replaceAll('"',''))));
 if(terms.length){const score=f=>terms.reduce((s,t)=>s+(norm(f.title).includes(t)?5:norm([f.director,f.cast]).includes(t)?2:0),0);results.sort((a,b)=>score(b)-score(a))}
 $('stats').textContent=results.length+' '+(all?'issues':'listings')+' found   /   '+films.length+' listings'+(full?'   /   '+letters.length+' issues':'');
 $('grid').replaceChildren();$('more').hidden=results.length<=limit;
 for(let f of results.slice(0,limit)){
 let b=el('button','','card');if(full)b.append(f.image?img(f.image):el('div',f.year||'◯','frame'));
 b.append(el('small',[f.year,f.lang].filter(Boolean).join(' · '),'tag'),el('h2',f.title),el('span',f.director),el('small',all?'Read issue →':f.date));b.onclick=()=>location.hash=f.id;$('grid').append(b)
 }
 if(!results.length)$('grid').append(el('p','No matches. Try fewer words or reset filters.'))
}
function openRecord(){
 let id=location.hash.slice(1),f=films.find(x=>x.id===id),uid=id.split('-')[0],x=issues[uid],d=$('detail');
 if(!f&&!x){$('reader').close();return}
 d.replaceChildren();$('original').hidden=!full;
 if(x){$('original').textContent=f?'Full issue':'Issue listings';$('original').onclick=()=>{if(f)location.hash=uid;else{$('filters').reset();$('q').value=x.date;location.hash='';draw()}}}
 if(f){
 d.append(el('small','Issue '+f.date,'tag'),el('h2',f.title),el('p',[f.year,f.director,f.language||f.lang].filter(Boolean).join(' · ')));
 if(f.image)d.append(img(f.image));if(f.imdb){let a=el('a','IMDb ↗');a.href='https://www.imdb.com/title/'+f.imdb+'/';a.target='_blank';a.rel='noreferrer';d.append(a,el('p',[f.genre,f.cast].filter(Boolean).join(' · ')))}
 if(f.themes)d.append(el('small',f.themes));if(f.body)d.append(el('article',f.body))
 }else{
 d.append(el('h2',x.date));let a=el('article');
 for(let line of x.lines){if(line.startsWith('IMG ')){if(line.length>4)a.append(img(line.slice(4)))}else a.append(el('p',line))}for(const key of x.pics)if(!x.lines.includes('IMG '+key))a.append(img(key))
 d.append(a)
 }
 if(!$('reader').open)$('reader').showModal();$('reader').scrollTop=0
}
$('back').onclick=()=>location.hash='';$('reader').oncancel=()=>location.hash='';
$('filters').oninput=()=>{limit=36;draw()};$('filters').onsubmit=e=>e.preventDefault();$('filters').onreset=()=>setTimeout(()=>{limit=36;draw()},0);
$('more').onclick=()=>{limit+=36;draw()};onhashchange=openRecord;draw();openRecord();

}
