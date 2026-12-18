'use strict';
const $=id=>document.getElementById(id),main=$('main'),layer=$('layer');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
const paths={
 add:'M12 5v14M5 12h14',back:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',close:'M6 6l12 12M6 18L18 6',
 search:'M17 17l5 5M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0',chart:'M4 20V10M12 20V4M20 20V14',
 more:'M5 12h.01M12 12h.01M19 12h.01',plus:'M5 19L19 5M7 5h12v12',minus:'M5 5l14 14M7 19h12V7',ok:'M4 12l5 5L20 6',
 p:'M3 6q0-2 2-2h5l2 3h7q2 0 2 2v9q0 2-2 2H5q-2 0-2-2z',
 r:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21q0-7 8-7t8 7',
 edit:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',out:'M4 15v5h16v-5M12 15V3m-5 5 5-5 5 5',in:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5'
};
const icon=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${k==='more'?3.6:1.9}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
const colors=['#278064','#527fab','#cf8954','#94699b','#cc7065','#58655c'];
const cover=i=>`<span class="cover" style="--c:${colors[i]}"><i></i></span>`;
const two=n=>String(n).padStart(2,'0');
function now(){let d=new Date();return `${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`}
const current=()=>now().slice(0,7);
const entryName=value=>value.trim()||'默认';
function validDate(s){
 if(!/^[1-9]\d{3}-\d\d-\d\dT\d\d:\d\d$/.test(s))return false;
 let d=new Date(s+'Z');return !isNaN(d)&&d.toISOString().slice(0,16)===s;
}
function cents(v){
 if(!/^\d{1,10}(\.\d{1,2})?$/.test(v))return 0;
 const [a,b='']=v.split('.');return Number(a)*100+Number(b.padEnd(2,'0'));
}
const money=n=>(n<0?'−':'')+String(Math.floor(Math.abs(n)/100)).replace(/\B(?=(\d{3})+(?!\d))/g,',')+'.'+two(Math.abs(n)%100);
const sum=(rows,i)=>rows.reduce((a,e)=>a+(e.i===i?e.a:0),0);
const totals=rows=>`<div class="row pair"><div><small>收入</small><strong>${money(sum(rows,1))}</strong></div><div><small>支出</small><strong>${money(sum(rows,0))}</strong></div></div>`;
const labels={p:'项目',r:'承担人'};
let db,B,mode='home',month=current(),filter={},stat,drill,timer,importTo;
let seq=0,callbacks=new Map();
const btn=(content,fn,cls='',label='')=>{
 const key=++seq;callbacks.set(key,fn);
 return `<button type="button" class="${cls}" data-k="${key}" ${label?'aria-label="'+esc(label)+'"':''}>${content}</button>`;
};
const ico=(k,f,title,cls='')=>btn(icon(k),f,'square '+cls,title);
function bind(el,html){
 el.innerHTML=html;
 el.querySelectorAll('[data-k]').forEach(b=>{b.onclick=callbacks.get(+b.dataset.k);callbacks.delete(+b.dataset.k)});
}
function toast(s){clearTimeout(timer);$('toast').textContent=s;timer=setTimeout(()=>$('toast').textContent='',2600)}
function pop(){
 layer.lastElementChild?.remove();
 if(layer.lastElementChild)layer.lastElementChild.style.display='';
 else document.body.style.overflow='';
}
function dismiss(){layer.replaceChildren();document.body.style.overflow=''}
function modal(title,html,save){
 const div=document.createElement('section');div.className='sheet';div.setAttribute('role','dialog');
 if(layer.lastElementChild)layer.lastElementChild.style.display='none';
 layer.append(div);document.body.style.overflow='hidden';
 bind(div,`<header><h2 class="grow cut">${esc(title)}</h2>${ico('close',pop,'关闭','right')}</header>`+html);
 if(save)div.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.target.tagName==='INPUT'){e.preventDefault();save()}};
}
layer.onclick=e=>{if(e.target===layer)pop()};
function ask(title,msg,yes,fn,risk=false){
 modal(title,`<p class="note">${esc(msg)}</p>`+btn(yes,fn,(risk?'risk':'primary')+' full')+btn('取消',pop,'full muted'));
}
function back(){
 if(layer.children.length)pop();
 else if(mode==='home')return false;
 else if(mode==='detail'){B=null;mode='home';render()}
 else {mode=mode==='drill'?'stats':'detail';render()}
 return true;
}
window.back=back;
document.onkeydown=e=>{if(e.key==='Escape')back()};
function commit(next){
 try{
  for(let b of next.books){
   if(!Number.isSafeInteger(b.entries.reduce((n,e)=>n+e.a,0)))throw Error('金额合计过大');
  }
  if(!Device.save(JSON.stringify(next)))throw Error('保存失败，请检查空间或数据大小');
  db=next;return true;
 }catch(e){toast(e.message);return false}
}
function update(patch){
 if(!B)return false;
 const next={...B,...patch};
 if(!commit({books:db.books.map(b=>b===B?next:b)}))return false;
 B=next;return true;
}
function home(){
 const load=()=>{importTo='new';Device.pick()};
 const actions=db.books.length?btn(icon('in')+'导入',load,'up import-link','导入账本')+btn(icon('add')+'新建',()=>bookForm(false),'primary compact','新建账本'):'';
 return `<header class="home"><h1 class="grow">我的账本</h1>${actions}</header>`+
 (db.books.length?db.books.map(b=>btn(cover(b.color)+`<div class="grow"><strong class="cut">${esc(b.name)}</strong><div class="sub">${b.entries.length} 笔记录</div></div>`+icon('next'),()=>enter(b),'item book')).join(''):
 `<div class="empty"><div class="shelf">${cover(2)+cover(0)+cover(1)}</div><h2>还没有账本</h2>${btn(icon('add')+'新建账本',()=>bookForm(false),'primary')}${btn(icon('in')+'导入账本',load,'soft')}</div>`);
}
function enter(b,m=current()){B=b;mode='detail';month=m;render()}
function latestMonth(entries){
 return entries.reduce((last,e)=>e.d>last?e.d:last,'').slice(0,7)||current();
}
function bookForm(edit,imported=null){
 let color=edit?B.color:db.books.length%6;
 let initial=edit?B.name:'',summary='';
 if(imported){
  const {source,entries,p,r,skipped}=imported;
  const base=source.replace(/[\r\n]/g,' ').trim().slice(0,32)||'导入的账本';
  const names=new Set(db.books.map(b=>b.name));
  initial=base;
  for(let i=2;names.has(initial);i++){
   const suffix='（'+i+'）';
   initial=base.slice(0,32-suffix.length)+suffix;
  }
  summary=`<div class="import-summary">${entries.length} 笔记录 · ${p.length} 个项目 · ${r.length} 位承担人${skipped?' · 已跳过 '+skipped+' 笔重复记录':''}${totals(entries)}</div>`;
  if(initial!==base)summary+='<p class="sub">已有同名账本，已为新账本添加序号。原账本将保留。</p>';
 }
 function save(){
  let name=$('bookName').value.trim();
  if(!name)return toast('请填写账本名称');
  if(db.books.some(b=>b.name===name&&b!==B))return toast('账本名称已存在');
  if(edit){if(update({name,color}))render()}
  else{
   const {entries=[],p=[],r=[]}=imported||{};
   const b={id:id(),name,color,entries,p,r};
   if(commit({books:[...db.books,b]}))enter(b,latestMonth(entries));
  }
 }
 function swatches(){
  bind($('colors'),colors.map((c,i)=>btn(color===i?icon('ok'):'',()=>{color=i;swatches()},color===i?'chosen':'',['松绿','海蓝','琥珀','丁香','珊瑚','岩灰'][i])).join(''));
  Array.from($('colors').children).forEach((x,i)=>x.style.setProperty('--c',colors[i]));
 }
 const title=imported?'导入账本':edit?'编辑账本':'新建账本';
 const submit=imported?'确认导入':edit?'保存':'创建账本';
 modal(title,summary+`<label>账本名称<input id="bookName" maxlength="32" placeholder="例如，家庭账本" value="${esc(initial)}"></label><label>封面颜色</label><div class="colors" id="colors"></div>`+btn(submit,save,'primary full')+(imported?btn('取消',pop,'full muted'):'')+(edit&&!B.entries.length?btn('删除空账本',()=>ask('删除空账本',`确定删除「${B.name}」及其中的项目和承担人？`,'删除',()=>{if(commit({books:db.books.filter(b=>b!==B)})){B=null;mode='home';render()}},true),'danger full'):''),save);
 swatches();if(!imported)$('bookName').focus();
}
const action=(k,s,f)=>btn(icon(k)+`<span class="grow">${s}</span>`+icon('next'),f,'action');
function menu(){
 modal(B.name,action('edit','编辑账本',()=>bookForm(true))+action('p','管理项目',()=>manage('p'))+action('r','管理承担人',()=>manage('r'))+
 action('out','导出本账本 · Excel',exportBook)+action('in','导入到本账本',chooseImport)+
 '<p class="sub">数据仅保存在本机。卸载或清除数据前，请分别导出各账本，并将文件保存在安全位置。</p>');
}
function manage(k){
 modal(labels[k]+'管理',btn(icon('add')+'新建'+labels[k],()=>labelForm(k,''),'soft full')+B[k].map(name=>btn(`<span class="grow cut">${esc(name)}</span><small>${B.entries.filter(e=>e[k]===name).length} 笔</small>`+icon('edit'),()=>labelForm(k,name),'action')).join(''));
}
function labelForm(k,old,inline=false){
 const name=labels[k];
 function write(v){
  const list=old?B[k].map(t=>t===old?v:t).filter(Boolean):[...B[k],v];
  if(update({[k]:list,entries:old?B.entries.map(e=>e[k]===old?{...e,[k]:v}:e):B.entries})){
   pop();
   if(inline){const s=$('entry'+k);s.add(new Option(v,v,true,true));s.value=v}
   else{render();menu();manage(k)}
  }
 }
 function save(){
  let v=$('tagName').value.trim();
  if(!v||v==='未指定')return toast('请填写有效名称');
  if(old===v)return pop();
  if(B[k].includes(v))return toast('名称已存在');
  write(v);
 }
 const used=old&&B.entries.some(e=>e[k]===old);
 modal((old?'编辑':'新建')+name,`<input id="tagName" maxlength="40" placeholder="${k==='p'?'例如，新房装修':'例如，妻子'}" value="${esc(old)}">`+
 (used?'<p class="sub">已有记录关联，改名将同步更新这些记录。解除关联后才可删除。</p>':'')+btn('保存',save,'primary full')+
 (old&&!used?btn('删除'+name,()=>ask('确认删除',old,'删除',()=>{pop();write('')},true),'danger full'):''),save);
 $('tagName').focus();
}
const opts=(list,sel='',empty='不指定')=>`<option value="">${empty}</option>`+list.map(t=>`<option value="${esc(t)}" ${sel===t?'selected':''}>${esc(t)}</option>`).join('');
function tabs(names,active,fn){return `<div class="tabs">${names.map((s,i)=>btn(s,()=>fn(i),active===i?'on':'')).join('')}</div>`}
function entry(old){
 if(!B)return;
 let i=old?.i??0;
 function save(){
  let a=cents($('amt').value.trim()),n=entryName($('ename').value),d=$('when').value;
  if(!a)return toast('请输入正数金额，整数最多 10 位，小数最多 2 位');
  if(!validDate(d))return toast('请检查日期和时间');
  let e={id:old?.id||id(),a,n,d,i,p:$('entryp').value,r:$('entryr').value};
  if(update({entries:old?B.entries.map(x=>x.id===old.id?e:x):[e,...B.entries]})){
   if(mode==='detail')month=d.slice(0,7);
   render();toast('已保存');
  }
 }
 function types(){bind($('types'),tabs(['支出','收入'],i,v=>{i=v;types()}))}
 modal((old?'编辑记录':'记一笔')+' · '+B.name,`<div id="types"></div>
 <input class="amount" id="amt" aria-label="金额" inputmode="decimal" placeholder="¥ 0.00" maxlength="13" value="${old?(old.a/100).toFixed(2):''}">
 <input id="ename" aria-label="名称" placeholder="名称（选填，留空显示「默认」）" maxlength="80" value="${esc(old?.n||'')}">
 <label>日期和时间<input id="when" type="datetime-local" value="${old?.d||now()}"></label>
 <div class="row">${['p','r'].map(k=>`<div class="grow"><label for="entry${k}">${labels[k]} · 选填</label><div class="row field"><select id="entry${k}">${opts(B[k],old?.[k])}</select>${ico('add',()=>labelForm(k,'',true),'新建'+labels[k])}</div></div>`).join('')}</div>`+
 btn('保存',save,'primary full')+(old?btn('删除记录',()=>ask('删除记录',old.n+'  ¥'+money(old.a),'确认删除',()=>{if(update({entries:B.entries.filter(e=>e.id!==old.id)}))render()},true),'full danger'):''),save);
 types();if(!old)$('amt').focus();
}

function bar(title,buttons=''){
 return `<header class="bar">${ico('back',back,'返回','left')}<h2 class="grow cut">${esc(title)}</h2>${buttons}</header>`;
}
function shift(m,delta){
 const [year,mon]=m.split('-').map(Number),v=year*12+mon-1+delta;
 return Math.floor(v/12)+'-'+two(v%12+1);
}
function picker(m,set){
 function go(x){if(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(x)){set(x);render()}else toast('请选择有效月份')}
 function open(){
  modal('选择月份',`<input id="month" type="month" value="${m}">`+btn('确定',()=>go($('month').value),'primary full')+btn('回到本月',()=>go(current()),'full'));
 }
 return `<div class="row datePick">${ico('back',()=>go(shift(m,-1)),'上个月')}${btn(m.replace('-','年')+'月',open)}${ico('next',()=>go(shift(m,1)),'下个月')}</div>`;
}
function rowsHtml(rows,limit=100){
 if(!rows.length)return '<div class="empty">没有符合条件的记录</div>';
 let sorted=[...rows].sort((x,y)=>y.d.localeCompare(x.d)),date='',html='';
 for(let e of sorted.slice(0,limit)){
  let day=e.d.slice(0,10);
  if(date!==day){
   if(date)html+='</div>';
   date=day;
   html+=`<div class="date">${day===now().slice(0,10)?'今天 · ':''}${day}</div><div class="card list">`;
  }
  html+=btn(`<span class="coin ${e.i?'up':''}">${icon(e.i?'plus':'minus')}</span><div class="grow"><div class="cut">${esc(e.n)}</div><div class="sub cut">${esc([e.d.slice(11),e.p,e.r].filter(Boolean).join(' · '))}</div></div><span class="value ${e.i?'up':''}">${e.i?'+':'−'}${money(e.a)}</span>`,()=>entry(e),'item');
 }
 return html+'</div>'+(rows.length>limit?btn('加载更多',e=>bind(e.currentTarget.parentNode,rowsHtml(rows,limit+100)),'full muted'):'');
}
function detail(){
 let rows=B.entries.filter(e=>e.d.startsWith(month));
 return bar(B.name,ico('search',()=>{mode='search';filter={};render();$('query').focus()},'搜索')+ico('chart',()=>{mode='stats';stat={m:month,range:0,type:0,group:0};render()},'统计')+ico('more',menu,'账本管理','right'))+
 `<section class="hero"><div class="row"><div class="grow">${picker(month,m=>month=m)}</div>${btn(icon('add')+'记一笔',()=>entry(),'primary compact')}</div>
 <div style="margin-top:15px"><small>本月结余（元）</small><div class="big">${money(sum(rows,1)-sum(rows,0))}</div></div>${totals(rows)}</section>
 <div>${rows.length?rowsHtml(rows):'<div class="empty">本月还没有记录</div>'}</div>`;
}
function searchResults(){
 let f=filter;
 let rows=B.entries.filter(e=>(!f.query||[e.n,e.r,e.p].some(s=>s.toLowerCase().includes(f.query.trim().toLowerCase())))&&
 (!f.from||e.d.slice(0,10)>=f.from)&&(!f.to||e.d.slice(0,10)<=f.to)&&(!f.p||e.p===f.p)&&(!f.r||e.r===f.r)&&(!f.i||+f.i-1===e.i));
 bind($('results'),`<div class="sub">共 ${rows.length} 笔　收入 ${money(sum(rows,1))}　支出 ${money(sum(rows,0))}</div><div>${rowsHtml(rows)}</div>`);
}
function search(){
 return bar('搜索 · '+B.name,btn('重置',()=>{filter={};render()},'up'))+
 `<section class="filter"><input id="query" placeholder="搜索名称、项目或承担人" value="${esc(filter.query||'')}">
 <div class="row"><label class="grow">开始日期<input id="from" type="date" value="${filter.from||''}"></label><label class="grow">结束日期<input id="to" type="date" value="${filter.to||''}"></label></div>
 <div class="row"><select id="i"><option value="">收支</option><option value="1" ${filter.i==1?'selected':''}>支出</option><option value="2" ${filter.i==2?'selected':''}>收入</option></select>
 ${['p','r'].map(k=>`<select id="${k}">${opts(B[k],filter[k],'全部'+labels[k])}</select>`).join('')}</div></section><div id="results"></div>`;
}
function statsRows(){
 const prefix=[stat.m,stat.m.slice(0,4),''][stat.range];
 return B.entries.filter(e=>e.d.startsWith(prefix));
}
function groupKey(e){return stat.group===0?e.p||'未指定':stat.group===1?e.r||'未指定':e.d.slice(0,stat.range===0?10:7)}
function stats(){
 const {range,type,group,m}=stat;
 const rows=statsRows(),parts=new Map(),total=sum(rows,type);
 for(let e of rows)if(e.i===type)parts.set(groupKey(e),(parts.get(groupKey(e))||0)+e.a);
 const groups=Array.from(parts).sort((a,b)=>group===2?b[0].localeCompare(a[0]):b[1]-a[1]);
 const switcher=range===0?picker(m,v=>stat.m=v):range===1?`<div class="row">${ico('back',()=>year(-1),'上一年')}<strong>${m.slice(0,4)}年</strong>${ico('next',()=>year(1),'下一年')}</div>`:'';
 function year(x){let v=Number(m.slice(0,4))+x;if(v>=1000&&v<10000){stat.m=v+m.slice(4);render()}}
 function set(k){return v=>{stat[k]=v;render()}}
 return bar('统计 · '+B.name)+tabs(['按月','按年','全部时间'],range,set('range'))+switcher+
 `<section class="card pad"><small>结余（元） · ${rows.length} 笔</small><div class="big" style="margin:6px 0 18px">${money(sum(rows,1)-sum(rows,0))}</div>${totals(rows)}</section>`+
 tabs(['支出','收入'],type,set('type'))+tabs(['项目','承担人',range===0?'按日':'按月'],group,set('group'))+
 (groups.length?`<div class="card pad">${groups.map(([name,n])=>btn(`<div class="row"><span class="grow cut" style="text-align:left">${esc(name)}</span>${money(n)}<small>${(n*100/total).toFixed(1)}%</small></div><div class="track"><div style="width:${n*100/total}%"></div></div>`,()=>{drill=name;mode='drill';render()},'rank')).join('')}</div>`:'<div class="empty">该时段没有'+(type?'收入':'支出')+'记录</div>');
}
function drillPage(){
 const rows=statsRows().filter(e=>e.i===stat.type&&groupKey(e)===drill);
 return bar(drill)+`<p class="sub">${esc(B.name)} · ${rows.length} 笔${stat.type?'收入':'支出'}　¥ ${money(sum(rows,stat.type))}</p><div>${rowsHtml(rows)}</div>`;
}
function render(){
 dismiss();window.scrollTo(0,0);
 bind(main,({home,detail,search,stats,drill:drillPage})[mode]());
 if(mode==='search'){
  for(const k of ['query','from','to','i','p','r'])$(k).oninput=()=>{filter[k]=$(k).value;searchResults()};
  searchResults();
 }
}
function exportBook(){
 try{
  let bytes=makeXlsx(B),data='';
  for(let i=0;i<bytes.length;i+=16384)data+=String.fromCharCode(...bytes.subarray(i,i+16384));
  Device.send(btoa(data),B.name.replace(/[\\/:*?"<>|]/g,'_')+'-'+now().slice(0,10)+'.xlsx');
  dismiss();
 }catch(e){toast('导出失败，'+e.message)}
}
function chooseImport(){
 ask('导入 Excel',`将记录追加到「${B.name}」。请使用本应用导出的 .xlsx 模板。保留记录编号的重复行会跳过，修改已有记录请在应用内操作。\n\n文件不超过 12 MB，导入前可预览数量。`,'选择文件',()=>{importTo=B.id;dismiss();Device.pick()});
}
window.receive=encoded=>{
 const create=importTo==='new';
 if(create?mode!=='home':!B||B.id!==importTo)return false;
 importTo=null;
 try{
  const data=readXlsx(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)),create?{entries:[],p:[],r:[]}:B);
  if(create){bookForm(false,data);return true}
  const {entries,p,r,skipped,source}=data;
  const target=B.id;
  ask('确认导入',`${source?'来源账本　'+source+'\n':''}目标账本　${B.name}\n\n新增 ${entries.length} 笔，跳过重复 ${skipped} 笔\n新增项目 ${p.length} 个，承担人 ${r.length} 位\n收入 ${money(sum(entries,1))} 元\n支出 ${money(sum(entries,0))} 元`,'确认导入',()=>{
   if(B.id!==target)return;
   if(update({entries:[...entries,...B.entries],p:B.p.concat(p),r:B.r.concat(r)})){
    if(entries.length)month=latestMonth(entries);
    render();toast('已导入 '+entries.length+' 笔');
   }
  });
 }catch(e){modal('未导入任何记录',`<p class="note">${esc(e.message||'请检查 Excel 模板')}</p>`)}
 return true;
};
try{
 const raw=Device.read();db=raw?JSON.parse(raw):{books:[]};
 if(!Array.isArray(db.books))throw Error();
 render();
}catch(e){main.textContent='本地数据无法打开，已停止写入。请勿清除数据或卸载应用。'}
