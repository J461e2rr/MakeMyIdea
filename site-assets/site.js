const screen = document.querySelector('#screen');
const defaults = {name:'',handle:'',bio:'',avatar:'site-assets/app-icon.png'};
function read(key, fallback) {
  try {return JSON.parse(localStorage.getItem('mmi.'+key)) ?? fallback} catch {return fallback}
}
function save(key,value){localStorage.setItem('mmi.'+key,JSON.stringify(value))}
let profile={...defaults},localAvatar=defaults.avatar;
const emptyMessage='тут ничего нет... ;(';
const settings = read('settings',{language:false,reusable:true,dark:false});
let projects=[];
let tab = 'Сделанное';
const tabs = ['Сделанное','В процессе','Предложенное'];

function shuffled(items){
  const result=[...items];
  for(let i=result.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}
let feedObserver;
function infiniteFeed(items){
  if(!items.length){grid([]);return}
  const feed=el('section','feed mosaic'), end=el('div','feed-end');
  screen.append(feed,end);
  const deck=shuffled(items);
  function appendBand(){
    const mobile=innerWidth<=480;
    const batch=document.createDocumentFragment();
    let remaining=Math.min(deck.length,18);
    while(remaining){
      const count=Math.min(remaining,mobile?2:3);
      const stacks=Array.from({length:count},()=>[deck.pop()]);
      remaining-=count;
      const extra=Math.min(remaining,count-1);
      for(const stack of shuffled(stacks).slice(0,extra))stack.push(deck.pop());
      remaining-=extra;
      const row=el('div','quilt-row');
      for(const stack of stacks){
        const column=el('div','quilt-stack');
        column.style.flexGrow=String((stack.length===2?1.18:1)*(0.85+Math.random()*0.3));
        for(const item of stack){
          const tile=card(item);
          tile.style.flexGrow=item.reusable?'1.35':'1';
          column.append(tile);
        }
        row.append(column);
      }
      batch.append(row);
    }
    feed.append(batch);
    if(!deck.length){
      end.replaceWith(el('p','empty feed-empty',emptyMessage));
      feedObserver?.disconnect();
    }
  }
  appendBand();
  if(!deck.length)return;
  feedObserver=new IntersectionObserver(entries=>{
    if(!end.isConnected||!entries.some(entry=>entry.isIntersecting))return;
    do {appendBand()} while(deck.length&&end.getBoundingClientRect().top<innerHeight+600);
  },{rootMargin:'600px 0px'});
  feedObserver.observe(end);
}
function el(tag,cls,value){
  const node=document.createElement(tag);
  if(cls) node.className=cls;
  if(value!==undefined) node.textContent=value;
  return node;
}
function picture(src,cls,alt=''){
  const img=el('img',cls);img.src=src;img.alt=alt;return img;
}
function button(label,cls,action){
  const b=el('button',cls,label);b.type='button';b.onclick=action;return b;
}
function card(idea,compact=false,detail=false){
  const node=detail?el('article','idea'):button('','idea',()=>{location.hash='idea/'+idea.id});
  const tags=el('div','tags');
  const values=[idea.reusable?'Многоразовая':'Одноразовая',idea.topic];
  for(const value of values)tags.append(el('span','',value));
  node.append(el('strong','',idea.title),el('span','meta',compact?statusText(idea):idea.files.length?'Вложений: '+idea.files.length:''),tags);
  node.append(el('span','idea-author',idea.author));
  return node;
}
function grid(items,compact=false){
  const wrap=el('div',compact?'profile-grid':'feed');
  screen.append(wrap);
  if(!items.length){
    wrap.append(el('p','empty',emptyMessage));
    return;
  }
  const count=innerWidth<=480?2:3;
  const columns=Array.from({length:count},()=>el('div','column'));
  wrap.append(...columns);
  for(const item of items){
    const shortest=columns.reduce((a,b)=>a.offsetHeight<=b.offsetHeight?a:b);
    shortest.append(card(item,compact));
  }
}
function portrait(action,label){
  const b=button('','portrait',action);b.setAttribute('aria-label',label);
  b.append(picture(localAvatar));return b;
}
function dayKey(date){
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
function recordActivity(date,seconds,taken){
  if(!live.account)return;
  const days=read('activity.'+live.account,{});
  const key=dayKey(date);
  const stats=days[key]??{seconds:0,taken:0};
  days[key]={seconds:stats.seconds+seconds,taken:stats.taken+taken};
  save('activity.'+live.account,days);
}
let activeSince=document.hasFocus()&&!document.hidden?Date.now():0;
function updateTime(active){
  const now=Date.now();
  if(activeSince){
    const midnight=new Date(now);
    midnight.setHours(0,0,0,0);
    const start=Math.max(activeSince,now-30000);
    if(start<midnight.getTime())recordActivity(new Date(start),(midnight-start)/1000,0);
    recordActivity(new Date(now),(now-Math.max(start,midnight.getTime()))/1000,0);
  }
  activeSince=active?now:0;
  const calendar=document.querySelector('.activity');
  if(calendar)calendar.replaceWith(activityCalendar());
}
function trackFocus(){updateTime(!document.hidden&&document.hasFocus())}
window.addEventListener('focus',trackFocus);
window.addEventListener('blur',()=>updateTime(false));
document.addEventListener('visibilitychange',trackFocus);
window.addEventListener('pagehide',()=>updateTime(false));
window.addEventListener('pageshow',trackFocus);
setInterval(trackFocus,15000);
function activityCalendar(){
  const box=el('div','pattern activity');
  box.setAttribute('role','group');
  box.setAttribute('aria-label','Активность за последние семь недель');
  const days=read('activity.'+live.account,{}), today=new Date(),date=new Date(today);
  date.setDate(date.getDate()-42-(date.getDay()+6)%7);
  for(let i=0;i<49;i++,date.setDate(date.getDate()+1)){
    const cell=el('span'),stats=days[dayKey(date)]??{seconds:0,taken:0};
    const score=stats.taken*2+stats.seconds/300;
    cell.dataset.level=date>today?'future':String(score>0?Math.min(5,1+Math.floor(Math.log2(1+score))):0);
    cell.title=date.toLocaleDateString('ru')+' · Взято идей: '+stats.taken+' · На сайте: '+Math.floor(stats.seconds/60)+' мин';
    box.append(cell);
  }
  return box;
}
function showProfile(){
  const panel=el('section','profile'), identity=el('div','identity'), bio=el('div','bio');
  for(const key of ['name','handle']){
    bio.append(el(key==='name'?'strong':'span','profile-'+key,profile[key]));
  }
  bio.append(el('p','',profile.bio),activityCalendar());
  identity.append(portrait(()=>location.hash='edit','Редактировать профиль'),bio);
  const bar=el('div','tabs');
  for(const label of tabs){
    const b=button(label,'',()=>{tab=label;render(false)});
    b.setAttribute('aria-pressed',String(tab===label));bar.append(b);
  }
  panel.append(identity,bar);screen.append(panel);
  
  const completed=new Set(submissions().filter(s=>s.mine&&s.kind==='result'&&s.status==='approved').map(s=>s.source));
  const finished=catalog().filter(i=>completed.has(i.id));
  grid(tab==='В процессе'?catalog().filter(i=>projects.includes(i.id)&&!completed.has(i.id)):tab==='Предложенное'?submissions().filter(i=>i.kind==='idea'&&i.mine):finished,true);
  if(tab==='Предложенное')screen.append(button('Предложить  '+dailyCount()+'/10','propose',()=>{if(proposal.source!==undefined)proposal=newDraft();location.hash='topics'}));
}
function editor(registering=false){
  const form=el('form','editor'),row=el('div','identity'),fields=el('div','fields');
  const upload=el('input');upload.type='file';upload.accept='image/*';upload.hidden=true;
  const avatar=portrait(()=>upload.click(),'Изменить аватарку');
  let draft=localAvatar;
  upload.onchange=async()=>{
    const file=upload.files[0];if(!file)return;
    try{
      const bitmap=await createImageBitmap(file), canvas=document.createElement('canvas');
      canvas.width=canvas.height=256;
      const size=Math.min(bitmap.width,bitmap.height);
      canvas.getContext('2d').drawImage(bitmap,(bitmap.width-size)/2,(bitmap.height-size)/2,size,size,0,0,256,256);
      bitmap.close();draft=canvas.toDataURL('image/png');avatar.firstChild.src=draft;
    }catch{upload.value='';alert('Не удалось прочитать изображение.')}
  };
  for(const [key,label] of [['name','Имя'],['handle','Имя пользователя'],['bio','О себе']]){
    const input=el('input');input.name=key;input.setAttribute('aria-label',label);
    input.value=registering?'':profile[key];input.placeholder={name:'Введите ник',handle:'@  Введите юзернейм',bio:'Описание'}[key];input.required=key!=='bio';fields.append(input);
  }
  row.append(avatar,fields);
  const apply=el('button','action',registering?'Создать':'Применить');form.append(row,upload,apply);screen.append(form);
  form.onsubmit=async e=>{
    e.preventDefault();const next=Object.fromEntries(new FormData(form));
    try{await api('profile',next);await refresh();save('avatar.'+live.account,draft);localAvatar=draft;location.hash='profile'}catch(e){alert(e.message)}
  };
}
function preferences(){
  const panel=el('section','panel');
  for(const [key,label] of [['language','Фильтровать по языку'],['reusable','Показывать многоразовые'],['dark','Тема']]){
    const line=el('label','',label),input=el('input');input.type='checkbox';input.role='switch';input.checked=settings[key];
    input.onchange=()=>{settings[key]=input.checked;save('settings',settings);document.body.classList.toggle('dark',settings.dark)};
    line.append(input);panel.append(line);
  }
  screen.append(panel);
}
let previous='feed';
function detail(idea){
  const wrap=el('section','detail'),row=el('div','detail-body'),files=el('div','files');
  attachmentButtons(files,idea);
  row.append(card(idea,false,true));if(files.childElementCount)row.append(files);else row.classList.add('no-files');
  const actions=el('div','actions'),taken=projects.includes(idea.id);
  actions.append(button(taken?'В процессе':'Взять в работу','action',async()=>{
    if(!taken){if(!live.me){location.hash='#register';return}try{await api('take',{id:idea.id});await refresh()}catch(e){alert(e.message);return}recordActivity(new Date(),0,1)}
    tab='В процессе';location.hash='profile';
  }),button('Выйти','action',()=>location.hash=previous));
  if(idea.custom&&idea.status!=='approved')actions.replaceChildren(el('span','review-status',statusText(idea)),button('Выйти','action',()=>location.hash='profile'));
  if(taken){
    const result=submissions().find(s=>s.mine&&s.kind==='result'&&s.source===idea.id);
    if(result&&result.status!=='rejected'){
      actions.firstChild.replaceWith(button(statusText(result),'action',()=>{
        const dialog=el('dialog');dialog.append(el('p','',result.title));attachmentButtons(dialog,result);
        dialog.append(button('Закрыть','action',()=>dialog.close()));dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();
      }));
    }else actions.firstChild.replaceWith(button(result?'Исправить результат':'Сдать результат','action',()=>{
      proposal={...newDraft(),source:idea.id,text:result?.title||''};location.hash='compose';
    }));
  }
  wrap.append(row,actions);screen.append(wrap);
}
function render(animate=true){
  const [route,id]=location.hash.slice(1).split('/');
  if(route==='moderation' && apiOrigin){
    location.replace(apiOrigin+'/index.html#moderation');
    return;
  }
  if(route==='profile' && live.me && sessionStorage.getItem('mmi.moderationLogin')){
    sessionStorage.removeItem('mmi.moderationLogin');
    location.replace('#moderation');
    return;
  }
  if(route==='moderation')sessionStorage.removeItem('mmi.moderationLogin');
  const person=live.users.find(u=>encodeURIComponent(u.handle)===id);
  const selected=catalog(true).find(i=>String(i.id)===id);
  const page=['profile','edit','settings','register','setup','compose','topics','moderation'].includes(route)||route==='idea'&&selected||route==='user'&&person?route:'feed';
  if(page==='idea'&&['profile','feed'].includes(document.body.dataset.page))previous=document.body.dataset.page;
  document.body.dataset.page=page;document.body.classList.toggle('dark',settings.dark);
  document.querySelector('#greeting').textContent=profile.name;
  document.querySelector('.user img').src=localAvatar;
  document.querySelectorAll('nav a').forEach(a=>a.setAttribute('aria-current',a.hash==='#'+({idea:'feed',edit:'profile'}[page]||page)?'page':'false'));
  feedObserver?.disconnect();
  const guest=!live.me;
  document.querySelector('.user').href=guest?'#register':'#profile';document.body.classList.toggle('guest',guest);
  screen.replaceChildren();
  if(animate){screen.style.animation='none';void screen.offsetWidth;screen.style.animation='';window.scrollTo(0,0)}
  if(['profile','edit','topics','compose'].includes(page)&&!live.me){location.replace(live.authenticated?'#setup':'#register');return}
  if(page==='setup'&&!live.authenticated){location.replace('#register');return}
  if(page==='profile')showProfile();
  else if(page==='edit')editor();
  else if(page==='settings')preferences();
  else if(page==='idea')detail(selected);
  else if(page==='user')publicProfile(person);
  else if(page==='register')registration();
  else if(page==='setup'){screen.append(el('p','setup-title','Есть! теперь профиль...'));editor(true)}
  else if(page==='compose')composer();
  else if(page==='topics')topicPicker();
  else if(page==='moderation')moderation();
  else searchFeed();
}
window.addEventListener('hashchange',()=>render());
matchMedia('(max-width:480px)').addEventListener('change',()=>{if(['feed','profile'].includes(document.body.dataset.page))render(false)});
refresh().catch(()=>{}).finally(render);
