'use strict';
const NS='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const RELS='http://schemas.openxmlformats.org/package/2006/relationships';
const heads=['日期时间','收支','名称','金额','项目','承担人','记录编号'];
const xml=s=>String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function worksheet(data,widths){
 const cols=widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('');
 const rows=data.map((row,r)=>`<row r="${r+1}" ht="${r?20:26}" customHeight="1">`+row.map((val,c)=>{
  const addr=String.fromCharCode(65+c)+(r+1);
  return typeof val==='number'?`<c r="${addr}" s="2"><v>${(val/100).toFixed(2)}</v></c>`:
   `<c r="${addr}" s="${r?0:1}" t="inlineStr"><is><t xml:space="preserve">${xml(val)}</t></is></c>`;
 }).join('')+'</row>').join('');
 return `<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${rows}</sheetData></worksheet>`;
}
function makeXlsx(b){
 const files={};
 function part(k,v){files[k]=fflate.strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+v)}
 const types={'workbook.xml':'sheet','styles.xml':'styles','worksheets/sheet1.xml':'worksheet','worksheets/sheet2.xml':'worksheet'};
 part('[Content_Types].xml',`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${Object.entries(types).map(([file,type])=>`<Override PartName="/xl/${file}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${type}${type==='sheet'?'.main':''}+xml"/>`).join('')}</Types>`);
 part('_rels/.rels',`<Relationships xmlns="${RELS}"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
 part('xl/workbook.xml',`<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets><sheet name="明细" sheetId="1" r:id="rId1"/><sheet name="账本设置" sheetId="2" r:id="rId2"/></sheets></workbook>`);
 part('xl/_rels/workbook.xml.rels',`<Relationships xmlns="${RELS}"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="${REL}/styles" Target="styles.xml"/></Relationships>`);
 part('xl/styles.xml',`<styleSheet xmlns="${NS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF18634F"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
 part('xl/worksheets/sheet1.xml',worksheet([heads,...b.entries.map(e=>[e.d.replace('T',' '),e.i?'收入':'支出',e.n,e.a,e.p,e.r,e.id])],[24,10,32,18,22,20,39]));
 const meta=[['账本名称','项目','承担人']];
 for(let x=0;x<Math.max(1,b.p.length,b.r.length);x++)meta.push([x?'':b.name,b.p[x]||'',b.r[x]||'']);
 part('xl/worksheets/sheet2.xml',worksheet(meta,[28,28,28]));
 return fflate.zipSync(files,{level:5});
}
function excelDate(s){
 if(/^\d{1,7}(\.\d+)?$/.test(s)&&+s>=61&&+s<2958466)
  return new Date(Math.round((+s-25569)*1440)*60000).toISOString().slice(0,16);
 let a=s.match(/^(\d{4})[-/](\d\d?)[-/](\d\d?)(?:[ T](\d\d?):(\d\d)(?::\d\d)?)?$/);
 return a?`${a[1]}-${two(a[2])}-${two(a[3])}T${two(a[4]||0)}:${a[5]||'00'}`:'';
}
function readXlsx(bytes,b){
 const fail=s=>{throw Error(s)};
 let total=0,files;
 try{
  files=fflate.unzipSync(bytes,{filter:x=>{
   if(!/^xl\/(worksheets\/sheet[12]|sharedStrings|workbook)\.xml$/.test(x.name))return false;
   total+=x.originalSize;
   if(total>32*1024*1024)fail('文件过大');
   return true;
  }});
 }catch(e){fail('文件过大或格式不正确，请使用导出的 .xlsx 模板')}
 const tags=(el,t)=>Array.from(el.getElementsByTagNameNS('*',t));
 function doc(file){
  const s=fflate.strFromU8(files['xl/'+file+'.xml']);
  if(/<!DOCTYPE|<!ENTITY/i.test(s))fail('不支持此文件');
  let d=new DOMParser().parseFromString(s,'application/xml');
  if(d.querySelector('parsererror'))fail('Excel 文件已损坏');
  return d;
 }
 if(!files['xl/worksheets/sheet1.xml']||!files['xl/workbook.xml'])fail('请使用本应用导出的 Excel 模板');
 if(['1','true'].includes(tags(doc('workbook'),'workbookPr')[0]?.getAttribute('date1904')))fail('请使用 Excel 默认的 1900 日期系统');
 const content=el=>tags(el,'t').map(v=>v.textContent).join('');
 const strings=files['xl/sharedStrings.xml']?tags(doc('sharedStrings'),'si').map(content):[];
 function read(index){
  const rows=[];
  for(let row of tags(doc('worksheets/sheet'+index),'row')){
   let values=Array(7).fill('');
   for(let c of tags(row,'c')){
    const col=c.getAttribute('r')?.match(/^([A-G])\d+$/);
    if(!col)continue;
    if(tags(c,'f').length)fail('请先将公式转换为数值再导入');
    let t=c.getAttribute('t'),v=tags(c,'v')[0]?.textContent||'';
    if(t==='s')v=strings[+v];else if(t==='inlineStr')v=content(c);
    if(v==null||t==='e')fail('存在无法识别的单元格');
    values[col[1].charCodeAt(0)-65]=v.trim();
   }
   if(values.some(Boolean))rows.push({values,line:row.getAttribute('r')});
  }
  return rows;
 }
 const rows=read(1),hdr=rows.shift()?.values;
 if(!hdr||heads.slice(0,6).some((s,i)=>s!==hdr[i]))fail('表头不匹配，请保留模板的列顺序和名称');
 const p=new Set(b.p),r=new Set(b.r);
 let source='',entries=[],skipped=0;
 function tag(set,v){
  if(v.length>40||v==='未指定'||/[\r\n]/.test(v))fail('项目或承担人名称无效');
  if(v)set.add(v);
 }
 if(files['xl/worksheets/sheet2.xml']){
  const meta=read(2);
  if(meta[0]?.values.slice(0,3).join()==='账本名称,项目,承担人'){
   source=meta[1]?.values[0]||'';
   for(let {values:v} of meta.slice(1)){tag(p,v[1]);tag(r,v[2])}
  }
 }
 const key=e=>JSON.stringify([e.d,e.i,e.n,e.a,e.p,e.r]);
 const ids=new Set(b.entries.map(e=>e.id)),seen=new Set(b.entries.map(key));
 for(let {values:[time,type,n,amount,project,role,uid],line} of rows){
  let d=excelDate(time),a=cents(amount);
  n=entryName(n);
  if(!validDate(d)||!['收入','支出'].includes(type)||n.length>80||/[\r\n]/.test(n)||!a)
   fail('第 '+line+' 行有误，请检查日期时间、收支、名称和正数金额（最多两位小数）');
  if(uid&&!/^[0-9a-f]{32}$/.test(uid))fail('第 '+line+' 行记录编号无效，新记录请留空');
  const e={id:uid||id(),d,i:+(type==='收入'),n,a,p:project,r:role};
  if(uid?ids.has(uid):seen.has(key(e))){skipped++;continue}
  ids.add(e.id);seen.add(key(e));tag(p,e.p);tag(r,e.r);entries.push(e);
 }
 return {entries,source,skipped,p:[...p].slice(b.p.length),r:[...r].slice(b.r.length)};
}
