'use strict';
const $=id=>document.getElementById(id);
let key='',role=null,page=1,meta,editing=null,requestSeq=0;
function message(text,bad=false){const box=$('message');box.textContent=text;box.classList.toggle('err',bad);box.hidden=false;}
async function api(path,options={}){
  const headers={...(options.headers||{})};
  if(key)headers.Authorization='Bearer '+key;
  if(options.body)headers['Content-Type']='application/json';
  const res=await fetch(path,{...options,headers});
  const data=await res.json().catch(()=>({}));
  if(!res.ok)throw Error(data.error||'تعذر الاتصال بالخدمة');
  return data;
}
function fillSelect(id,choices,all=false){
  const s=$(id);s.replaceChildren();
  if(all)s.append(new Option('الكل',''));
  for(const x of choices)s.append(new Option(x,x));
}
function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
function action(label,fn,cls='outline'){const b=el('button',label,cls);b.type='button';b.addEventListener('click',fn);return b;}
const currentFilters=()=>({area:$('filterArea').value,skill:$('filterSkill').value,status:$('filterStatus').value,priority:$('filterPriority').value});
function renderItem(item){
  const card=el('article',undefined,'need');
  const top=el('div',undefined,'smallrow');top.append(el('span',item.area,'quiet'),el('span',item.status,'tag '+(item.status==='مفتوح'?'open':'completed')));
  const tags=el('div',undefined,'tags');tags.append(el('span',item.skill,'tag'),el('span',item.priority,'tag '+(item.priority==='عاجل'?'urgent':item.priority==='مرتفع'?'priority':'')));
  card.append(top,el('h3',item.shelter),el('p',item.description),tags);
  if(role==='coordinator'){
    const actions=el('div',undefined,'actions');
    actions.append(action('تعديل',()=>editNeed(item)),action(item.status==='مفتوح'?'إكمال':'إعادة فتح',async()=>{try{await api('/api/needs/'+encodeURIComponent(item.id),{method:'PUT',body:JSON.stringify({status:item.status==='مفتوح'?'مكتمل':'مفتوح'})});message('تم تحديث الحالة.');loadNeeds();}catch(e){message(e.message,true);}}),action('حذف',async()=>{if(!confirm('حذف هذا السجل التجريبي؟'))return;try{await api('/api/needs/'+encodeURIComponent(item.id),{method:'DELETE'});message('تم حذف السجل.');loadNeeds();}catch(e){message(e.message,true);}},'danger'));
    card.append(actions);
  }
  return card;
}
async function loadNeeds(){
  const seq=++requestSeq;
  const params=new URLSearchParams({...currentFilters(),page:String(page),pageSize:'10'});
  const list=$('needs');list.setAttribute('aria-busy','true');
  try{
    const data=await api('/api/needs?'+params);
    if(seq!==requestSeq)return;
    const last=Math.max(1,Math.ceil(data.total/data.pageSize));
    if(page>last){page=last;return loadNeeds();}
    list.replaceChildren(...data.items.map(renderItem));
    if(!data.items.length)list.append(el('p','لا توجد احتياجات مطابقة.','quiet'));
    $('resultCount').textContent=String(data.total);
    $('pageLabel').textContent=page+' / '+last;
    $('prev').disabled=page<=1;$('next').disabled=page>=last;
  }catch(e){if(seq!==requestSeq)return;list.replaceChildren(el('p','تعذر تحميل الاحتياجات. أعد المحاولة.','quiet'));list.append(action('إعادة المحاولة',loadNeeds));message(e.message,true);}
  finally{if(seq===requestSeq)list.removeAttribute('aria-busy');}
}
function updateRole(){
  $('coordinatorPanel').hidden=role!=='coordinator';$('volunteerPanel').hidden=role!=='volunteer';
  $('loginForm').hidden=!!role;$('logoutBtn').hidden=!role;
  $('loginToggle').textContent=role==='coordinator'?'حساب المنسق':role==='volunteer'?'حساب المتطوع':'دخول الفريق';
  $('sessionInfo').textContent=role==='coordinator'?'دخلت بدور المنسق.':role==='volunteer'?'دخلت بدور المتطوع.':'القراءة متاحة للجميع؛ عمليات الكتابة تتطلب تصريحًا.';
  $('volunteerList').replaceChildren();resetEdit();loadNeeds();
}
function resetEdit(){editing=null;$('needForm').reset();$('submitNeed').textContent='إضافة احتياج';$('cancelEdit').hidden=true;}
function editNeed(i){editing=i.id;$('shelter').value=i.shelter;$('needArea').value=i.area;$('needSkill').value=i.skill;$('needPriority').value=i.priority;$('description').value=i.description;$('submitNeed').textContent='حفظ التعديلات';$('cancelEdit').hidden=false;$('coordinatorPanel').scrollIntoView({behavior:'smooth'});$('shelter').focus();}
async function init(){
 try{
  meta=await api('/api/meta');
  for(const [id,values,all] of [['filterArea',meta.areas,true],['filterSkill',meta.skills,true],['filterStatus',meta.statuses,true],['filterPriority',meta.priorities,true],['needArea',meta.areas],['needSkill',meta.skills],['needPriority',meta.priorities],['volArea',meta.areas],['volSkill',meta.skills]])fillSelect(id,values,all);
  $('filters').addEventListener('change',()=>{page=1;loadNeeds();});
  $('filters').addEventListener('submit',e=>e.preventDefault());
  $('clearFilters').addEventListener('click',()=>{$('filters').reset();page=1;loadNeeds();});
  $('prev').addEventListener('click',()=>{if(page>1){page--;loadNeeds();}});
  $('next').addEventListener('click',()=>{page++;loadNeeds();});
  $('loginToggle').addEventListener('click',()=>{$('loginPanel').hidden=!$('loginPanel').hidden;if(!$('loginPanel').hidden&&!role)$('accessKey').focus();});
  $('loginForm').addEventListener('submit',async e=>{e.preventDefault();key=$('accessKey').value;try{role=(await api('/api/session')).role;$('accessKey').value='';updateRole();message('تم تسجيل الدخول.');}catch(e){key='';role=null;$('accessKey').value='';message(e.message,true);}});
  $('logoutBtn').addEventListener('click',()=>{key='';role=null;updateRole();message('تم تسجيل الخروج.');});
  $('cancelEdit').addEventListener('click',resetEdit);
  $('needForm').addEventListener('submit',async e=>{
    e.preventDefault();
    const data={shelter:$('shelter').value,area:$('needArea').value,skill:$('needSkill').value,priority:$('needPriority').value,description:$('description').value};
    try{await api('/api/needs'+(editing?'/'+encodeURIComponent(editing):''),{method:editing?'PUT':'POST',body:JSON.stringify(data)});message(editing?'تم التعديل.':'تمت إضافة الاحتياج.');resetEdit();$('filters').reset();page=1;loadNeeds();}catch(e){message(e.message,true);}
  });
  $('volunteerForm').addEventListener('submit',async e=>{
    e.preventDefault();const data={alias:$('alias').value,area:$('volArea').value,skill:$('volSkill').value};
    try{await api('/api/volunteers',{method:'POST',body:JSON.stringify(data)});message('تم حفظ التسجيل التجريبي وعرض الاحتياجات المفتوحة المطابقة.');$('filterArea').value=data.area;$('filterSkill').value=data.skill;$('filterStatus').value='مفتوح';$('filterPriority').value='';page=1;loadNeeds();}catch(e){message(e.message,true);}
  });
  $('loadVolunteers').addEventListener('click',async()=>{try{const {items}=await api('/api/volunteers');const list=$('volunteerList');list.replaceChildren(...items.map(v=>el('li',v.alias+' — '+v.area+' — '+v.skill)));if(!items.length)list.append(el('li','لا توجد تسجيلات بعد.'));}catch(e){message(e.message,true);}});
  loadNeeds();
 }catch(e){message('تعذر بدء التطبيق. أعد تحميل الصفحة.',true);}
}
init();
