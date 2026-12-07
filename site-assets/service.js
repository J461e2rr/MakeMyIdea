const apiOrigin=location.origin==='https://j461e2rr.github.io'?'https://makemyidea.j4stj4p1er.workers.dev':'';
let live={users:[],posts:[],projects:[],me:null,admin:false};
async function api(path,data){
  if(location.protocol==='file:')throw Error('Откройте сайт через сервер MakeMyIdea.');
  const response=await fetch(apiOrigin+'/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{cache:'no-store'});
  const result=await response.json();if(!response.ok)throw Error(result.error||'Сервис недоступен');return result;
}
async function refresh(){
  live=await api('state');profile=live.me||{...defaults};projects=live.projects;
  localAvatar=live.account?read('avatar.'+live.account,defaults.avatar):defaults.avatar;
}
function publicProfile(person){
  const panel=el('section','profile'),identity=el('div','identity'),portrait=el('div','portrait'),bio=el('div','bio');
  portrait.append(picture(defaults.avatar));bio.append(el('strong','profile-name',person.name),el('span','profile-handle',person.handle),el('p','',person.bio));
  identity.append(portrait,bio);panel.append(identity);screen.append(panel);
  grid(catalog().filter(i=>i.author===person.handle),true);
}
function searchFeed(){
  const search=el('input','feed-search');search.type='search';search.placeholder='Искать...';search.setAttribute('aria-label','Искать идеи и пользователей');
  screen.append(search);
  function apply(){
    feedObserver?.disconnect();
    while(search.nextSibling)search.nextSibling.remove();
    const q=search.value.trim().toLowerCase();
    const users=q?live.users.filter(u=>u.handle.toLowerCase().includes(q)):[];
    if(users.length){
      const tiles=el('div','people-results');
      for(const user of users){
        const b=button('','person-result',()=>location.hash='user/'+encodeURIComponent(user.handle));
        b.append(el('strong','',user.name),el('span','',user.handle),el('p','',user.bio));tiles.append(b);
      }
      screen.append(tiles);
    }
    const matches=catalog().filter(i=>(settings.reusable||!i.reusable)&&(!settings.language||i.language===navigator.language.split('-')[0])&&[i.title,i.author,i.topic].some(v=>v?.toLowerCase().includes(q)));
    if(matches.length||!users.length)infiniteFeed(matches);
  }
  search.oninput=apply;apply();
}
