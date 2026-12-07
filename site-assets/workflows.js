const topics=['Наука','Литература','Проект','Дизайн','Экология','Исскуство','Музыка','Технологии','DIY','Геймдев','Инженерия','Бизнес','Контент'];
function newDraft(){return {text:'',topic:'',reusable:false,files:[]}}
let proposal=newDraft();
function submissions(){return live.posts}
function catalog(privateView=false){
  return submissions().filter(s=>s.kind==='idea'&&(privateView||s.status==='approved'));
}
function dailyCount(){
  const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow'});
  const today=date.format(Date.now());
  return submissions().filter(s=>s.mine&&s.kind==='idea'&&date.format(s.created)===today).length;
}
function statusText(s){
  if(s.status==='rejected')return 'Отклонено · '+s.reason;
  return s.status==='approved'?'Одобрено':'На проверке';
}
function registration(){
  const wrap=el('section','signin');
  wrap.append(el('p','','Войдите через телеграм'),button('Войти','',()=>{if(live.telegram)location.href=apiOrigin+'/auth/start';else wrap.querySelector('p').textContent='Для входа нужен настроенный сервер Telegram.'}));
  screen.append(wrap);
}
function topicPicker(){
  const wrap=el('section','topic-picker'),types=el('div','type-choices'),choices=el('div','topic-choices');
  for(const [i,t] of ['Одноразовая','Многоразовая'].entries()){
    const b=button(t,'',()=>{proposal.reusable=Boolean(i);render(false)});
    b.setAttribute('aria-pressed',String(proposal.reusable===Boolean(i)));types.append(b);
  }
  for(const t of topics){
    const b=button(t,'',()=>{proposal.topic=t;location.hash='compose'});
    b.setAttribute('aria-pressed',String(t===proposal.topic));choices.append(b);
  }
  wrap.append(el('p','','Можно использовать... ?'),types,el('p','','Тема идеи... ?'),choices);
  screen.append(wrap);
}
function attachmentButtons(parent,item){
  item.files.forEach((f,i)=>{
    const a=el('a','attachment',f.name);if(f.url){const url=new URL(f.url);if(!['http:','https:'].includes(url.protocol))return;a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';parent.append(a);return}a.href=apiOrigin+'/api/file?'+new URLSearchParams({id:item.id,i});a.download=f.name;parent.append(a);
  });
}
function composer(){
  const result=proposal.source!==undefined;
  if(!result&&!proposal.topic){location.replace('#topics');return}
  const wrap=el('form','detail compose'),row=el('div','detail-body'),body=el('div','compose-paper');
  const input=el('textarea');input.placeholder=result?'Опишите результат...':'Опишите мысль...';input.required=true;
  input.setAttribute('aria-label',input.placeholder);input.value=proposal.text;
  input.oninput=()=>proposal.text=input.value;
  const tags=el('div','compose-tags');
  if(!result){
    tags.append(button(proposal.reusable?'Многоразовая':'Одноразовая','',()=>location.hash='topics'));
    tags.append(button(proposal.topic||'+','',()=>location.hash='topics'));
  }
  body.append(input,tags);
  const files=el('div','compose-files');
  files.append(button('+','add-file',()=>{
    const input=prompt('Вставьте ссылку на работу или материал');
    if(!input)return;
    try{
      const url=new URL(input.trim());
      if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.href.length>2048)throw Error();
      if(proposal.files.length>=20){alert('До 20 ссылок');return}
      proposal.files.push({url:url.href,name:url.hostname});render(false);
    }catch{alert('Введите ссылку HTTP или HTTPS')}
  }));
  files.firstChild.setAttribute('aria-label','Добавить ссылку');
  proposal.files.forEach((f,i)=>{const b=button(f.name+' ×','',()=>{proposal.files.splice(i,1);render(false)});b.title='Убрать '+f.name;files.append(b)});
  row.append(body,files);
  const actions=el('div','actions'),send=el('button','action',result?'Сдать результат':'Опубликовать');
  const note=el('small','compose-note',result?'Результат будет проверен модерацией':'Идея будет проверена модерацией');
  note.role='status';
  actions.append(send,button('Выйти','action',()=>{proposal=newDraft();location.hash='profile'}));wrap.append(row,actions,note);
  wrap.onsubmit=async e=>{
    e.preventDefault();if(send.disabled)return;
    if(!input.value.trim()){input.focus();return}
    if(!result&&dailyCount()>=10){note.textContent='Сегодня отправлено 10 из 10 идей';return}
    if(!result&&!proposal.topic){location.hash='topics';return}
    send.disabled=true;
    const draft=proposal,id=crypto.randomUUID();
    const item={id,custom:true,kind:result?'result':'idea',source:draft.source,title:draft.text.trim(),topic:draft.topic,
      reusable:draft.reusable,language:'ru',author:profile.handle,created:Date.now(),status:'pending',
      files:draft.files};
    try{
      await api('submit',item);await refresh();proposal=newDraft();tab=result?'В процессе':'Предложенное';location.hash='profile';
    }catch(e){send.disabled=false;note.textContent=e.message}
  };
  screen.append(wrap);
}
let queueKind='idea',queueStatus='pending',query='',selectedId='';
function moderation(){
  if(!live.admin){
    const panel=el('section','moderation-access');
    panel.append(el('h1','','Кабинет модератора'));
    panel.append(el('p','',live.authenticated?'У вашего аккаунта пока нет прав модератора.':'Войдите через Telegram, чтобы открыть кабинет.'));
    if(!live.authenticated)panel.append(button('Войти через Telegram','',()=>{
      if(apiOrigin){location.replace(apiOrigin+'/index.html#moderation');return}
      sessionStorage.setItem('mmi.moderationLogin','1');
      location.assign(apiOrigin+'/auth/start');
    }));
    panel.append(button('К ленте','',()=>location.hash='feed'));
    screen.append(panel);
    return;
  }
  const shell=el('section','desk'),head=el('header','desk-head'),brand=picture('site-assets/wordmark.svg','','Make my idea');
  const sky=el('div','desk-sky');sky.setAttribute('aria-hidden','true');
  for(const glyph of ['✳','{ · }','✧','⌘','≈','(◕‿◕)','⟡','∷','↝','✣','⌁','⊹'])sky.append(el('span','',glyph));
  shell.append(sky);
  head.append(brand,el('span','','Кабинет модератора'),button('К сайту ↗','',()=>location.hash='feed'));
  const title=el('div','desk-title');title.append(el('h1','','Модерация'),el('span','','Очередь публикаций'));
  const tools=el('div','desk-tools'),kinds=el('div','desk-kinds');
  const list=submissions();
  for(const [key,label] of [['idea','Идеи'],['result','Результаты']]){
    const b=button(label+'  '+list.filter(s=>s.kind===key&&s.status==='pending').length,'',()=>{queueKind=key;selectedId='';render(false)});
    b.setAttribute('aria-pressed',String(queueKind===key));kinds.append(b);
  }
  const status=el('select');status.setAttribute('aria-label','Статус');
  for(const [key,label] of [['pending','На проверке'],['approved','Одобрено'],['rejected','Отклонено']]){
    const opt=el('option','',label);opt.value=key;status.append(opt);
  }
  status.value=queueStatus;status.onchange=()=>{queueStatus=status.value;selectedId='';render(false)};
  const search=el('input');search.type='search';search.placeholder='Поиск по тексту или автору';search.value=query;
  tools.append(kinds,status,search);const body=el('div','desk-body');
  function draw(){
    const matches=list.filter(s=>s.kind===queueKind&&s.status===queueStatus&&(s.title+' '+s.author).toLowerCase().includes(query.toLowerCase()));
    const current=matches.find(s=>s.id===selectedId)||matches[0];
    const rows=el('div','desk-list'),reader=el('article','desk-reader');body.replaceChildren(rows,reader);
    rows.append(el('h2','','Заявки · '+matches.length));
    for(const s of matches){
      const b=button('','desk-row',()=>{selectedId=s.id;draw()});
      b.setAttribute('aria-pressed',String(s===current));b.append(el('small','',s.author),el('strong','',s.title));rows.append(b);
    }
    if(!current){reader.append(el('h2','',query?'Ничего не найдено':'Очередь пуста'),el('p','',query?'Измени поисковый запрос.':'Здесь появятся материалы с выбранным статусом.'));return}
    reader.append(el('small','',current.author+'  ·  '+new Date(current.created).toLocaleString('ru')),el('h2','',current.kind==='idea'?'Предложенная идея':'Готовый результат'));
    if(current.kind==='result')reader.append(el('p','','Исходная идея: '+(catalog(true).find(i=>i.id===current.source)?.title||'—')));
    reader.append(el('p','review-copy',current.title),el('small','',current.topic||''));attachmentButtons(reader,current);
    if(current.flags?.length)reader.append(el('p','','Совпадения фильтра: '+current.flags.join(', ')));
    if(current.status!=='pending'){reader.append(el('p','',statusText(current)));return}
    const reason=el('textarea');reason.placeholder='Причина отклонения';reason.setAttribute('aria-label',reason.placeholder);
    async function decide(value){
      if(value==='rejected'&&!reason.value.trim()){reason.setCustomValidity('Укажи причину');reason.reportValidity();return}
      try{await api('review',{id:current.id,status:value,reason:reason.value.trim()});await refresh()}catch(e){alert(e.message);return}
      selectedId='';render(false);
    }
    reason.oninput=()=>reason.setCustomValidity('');
    const actions=el('div','review-actions');actions.append(button('Одобрить','approve',()=>decide('approved')),button('Отклонить','',()=>decide('rejected')));
    reader.append(reason,actions);
  }
  search.oninput=()=>{query=search.value;draw()};draw();shell.append(head,title,tools,body);screen.append(shell);
}
