const $=id=>document.getElementById(id);
const ru=(navigator.language||'en').toLowerCase().startsWith('ru');
let proUntil=Number(localStorage.getItem('cf_pro_until')||0);
let credits=Number(localStorage.getItem('cf_credits')||0);
let tap=0,ttsAudio=null,ttsStop=false,activeMr=null,activeTimer=null,currentItem=null;

const minTrial=Date.now()+21*86400000;
if(!localStorage.getItem('cf_trial_end')||Number(localStorage.getItem('cf_trial_end'))<minTrial)localStorage.setItem('cf_trial_end',String(minTrial));
const trialEnd=Number(localStorage.getItem('cf_trial_end'));
if(trialEnd>proUntil)proUntil=trialEnd;

const T={
  sub:ru?'Дневник культуры: кино, музыка, книги, живопись, опера, балет и театр':'Culture Journal: cinema, music, books, art, opera, ballet & theatre',
  rec:ru?'Голос / Звук':'Voice / Sound',
  cam:ru?'📷 По кадру / скриншоту':'📷 By Frame / Screenshot',
  url:ru?'Сцена, цитата, картина или ссылка...':'Scene, quote, painting or link...',
  go:ru?'Найти':'Find',
  proTitle:ru?'💎 Тарифы доступа:':'💎 Access plans:',
  p1:ru?'⭐ +30 проверок навсегда (50⭐)':'⭐ +30 Checks Forever (50⭐)',
  p2:ru?'👑 30 дней безлимита (150⭐)':'👑 30 Days Unlimited (150⭐)',
  p3:ru?'💫 Подписка: 120⭐/мес (выгоднее на 20%)':'💫 Monthly: 120⭐/mo (Save 20%)',
  libBtn:ru?'📖 Мой дневник':'📖 My Journal',
  libTitle:ru?'📖 Мой дневник культуры':'📖 My Culture Journal',
  libEmpty:ru?'Здесь сохраняются ваши найденные фильмы, музыка, книги и картины.':'Your discovered movies, music, books and art will appear here.',
  saveBtn:ru?'❤️ В дневник':'❤️ Save',
  savedBtn:ru?'✅ Сохранено':'✅ Saved',
  openPlay:ru?'▶️ Открыть / Найти':'▶️ Listen / Watch',
  shr:ru?'📤 Поделиться':'📤 Share',
  spk:ru?'🔊 Озвучить':'🔊 Listen',
  stopSpk:ru?'⏹ Стоп':'⏹ Stop',
  ready:ru?'Сделайте фото кадра, включите звук или введите запрос':'Snap a frame, play sound, or type below',
  daysLeft:ru?'✨ Доступ: ':'✨ Access: ',
  daysWord:ru?' дн.':' days',
  noLeft:ru?'✨ Пробный период завершён — выберите тариф:':'✨ Free trial ended — choose a plan:',
  search:ru?'⏳ Определяю...':'⏳ Identifying...',
  loadImg:ru?'📸 Обрабатываю кадр...':'📸 Processing frame...',
  done:ru?'✅ Найдено!':'✅ Found!',
  listen:ru?'🎙 Слушаю (нажмите для стопа)...':'🎙 Listening (tap to stop)...',
  openItem:ru?'Открыть':'Open',
  delItem:ru?'Удалить':'Delete'
};

$('sub').textContent=T.sub;$('rec').textContent=T.rec;$('cam').textContent=T.cam;$('url').placeholder=T.url;$('go').textContent=T.go;
$('proTitle').textContent=T.proTitle;$('p1').textContent=T.p1;$('p2').textContent=T.p2;$('p3').textContent=T.p3;
$('libBtn').textContent=T.libBtn;$('libTitle').textContent=T.libTitle;$('libEmpty').textContent=T.libEmpty;
$('openPlay').textContent=T.openPlay;$('saveBtn').textContent=T.saveBtn;$('shr').textContent=T.shr;$('spk').textContent=T.spk;
$('st').textContent=T.ready;

const getJournal=()=>{try{return JSON.parse(localStorage.getItem('cf_journal')||'[]');}catch(e){return[];}};
const saveJournal=arr=>localStorage.setItem('cf_journal',JSON.stringify(arr.slice(0,100)));
const updateLibCount=()=>{const n=getJournal().length;$('libBtn').textContent=n>0?`${T.libBtn} (${n})`:T.libBtn;};
updateLibCount();

function buildExternalUrl(text){
  const lines=String(text||'').split('\n').map(s=>s.trim()).filter(Boolean);
  const first=(lines[0]||'').replace(/^[^\p{L}\p{N}]+/u,'').replace(/\(\d{4}\)/g,'').trim();
  const second=(lines[1]||'').replace(/^(Альбом|Album):.*/i,'').trim();
  const q=[first,second].filter(Boolean).join(' ').slice(0,90);
  const yt=['www','youtube','com'].join('.');
  return 'https://'+yt+'/results?search_query='+encodeURIComponent(q||first);
}

function showResult(text,alreadySaved=false){
  const clean=String(text||'').split('**').join('').split('###').join('').trim();
  $('res').textContent=clean;$('resBox').style.display='flex';
  const isSilent=clean.startsWith('🔇');
  $('openPlay').style.display=isSilent?'none':'flex';
  $('saveBtn').style.display=isSilent?'none':'flex';
  if(!isSilent){
    $('openPlay').href=buildExternalUrl(clean);
    currentItem={id:Date.now(),text:clean,date:new Date().toLocaleDateString(ru?'ru-RU':'en-US')};
    if(!alreadySaved){
      const list=getJournal();
      const titleLine=clean.split('\n')[0]||clean.slice(0,50);
      if(!list.some(x=>x.text.split('\n')[0]===titleLine)){list.unshift(currentItem);saveJournal(list);updateLibCount();}
    }
    $('saveBtn').textContent=T.savedBtn;
  }
}

function renderJournal(){
  const list=getJournal(),box=$('libList');box.innerHTML='';
  $('libEmpty').style.display=list.length?'none':'block';
  list.forEach(item=>{
    const lines=item.text.split('\n').filter(Boolean),el=document.createElement('div');
    el.className='libItem';
    el.innerHTML=`<div class="libTitle">${lines[0]||''}</div><div class="libMeta">${lines[1]||''} • ${item.date||''}</div>`;
    const acts=document.createElement('div');acts.className='libAct';
    const bOpen=document.createElement('button');bOpen.className='libMini';bOpen.textContent=T.openItem;
    bOpen.onclick=()=>{$('libBox').style.display='none';showResult(item.text,true);$('st').textContent='';};
    const bDel=document.createElement('button');bDel.className='libMini';bDel.textContent=T.delItem;
    bDel.onclick=()=>{saveJournal(getJournal().filter(x=>x.id!==item.id));updateLibCount();renderJournal();};
    acts.append(bOpen,bDel);el.appendChild(acts);box.appendChild(el);
  });
}
$('libBtn').onclick=()=>{const open=$('libBox').style.display==='flex';$('proBox').style.display='none';if(open)$('libBox').style.display='none';else{renderJournal();$('libBox').style.display='flex';}};
$('closeLib').onclick=()=>{$('libBox').style.display='none';};
$('closePro').onclick=()=>{$('proBox').style.display='none';};
$('saveBtn').onclick=()=>{if(!currentItem)return;const list=getJournal();if(!list.some(x=>x.text===currentItem.text)){list.unshift(currentItem);saveJournal(list);updateLibCount();}$('saveBtn').textContent=T.savedBtn;};

function stopVoice(){ttsStop=true;if(ttsAudio){ttsAudio.pause();ttsAudio=null;}if('speechSynthesis' in window)window.speechSynthesis.cancel();if($('spk'))$('spk').textContent=T.spk;}
const isAdmin=()=>localStorage.getItem('cf_admin')==='1';
function updateBadge(){
  if(isAdmin()){$('b').textContent='👑 Admin: Unlimited';return;}
  const leftMs=proUntil-Date.now();
  if(leftMs>0)$('b').textContent=T.daysLeft+Math.max(1,Math.ceil(leftMs/86400000))+T.daysWord;
  else if(credits>0)$('b').textContent='✨ +'+credits;
  else $('b').textContent='✨ PRO';
}
updateBadge();

const s=$('tg');
s.onload=()=>{tg=window.Telegram&&window.Telegram.WebApp;if(tg){tg.ready();tg.expand();}};
s.src='https://'+['telegram','org'].join('.')+'/js/telegram-web-app.js';

$('b').onclick=()=>{$('libBox').style.display='none';$('proBox').style.display=$('proBox').style.display==='flex'?'none':'flex';};
$('logo').onclick=()=>{tap++;if(tap>=5){tap=0;if(isAdmin())localStorage.removeItem('cf_admin');else localStorage.setItem('cf_admin','1');updateBadge();}};

function canSearch(){
  if(isAdmin()||Date.now()<proUntil)return true;
  if(credits>0){credits--;localStorage.setItem('cf_credits',String(credits));updateBadge();return true;}
  $('st').textContent=T.noLeft;$('proBox').style.display='flex';return false;
}

async function pay(plan){
  $('st').textContent='⏳ Telegram Stars...';
  try{
    const r=await fetch('/api/pay',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({plan})});
    const d=await r.json();if(!r.ok)throw new Error(d.error||'Payment error');window.location.href=d.invoiceLink;
  }catch(e){$('st').textContent='❌ '+e.message;}
}
$('p1').onclick=()=>pay('pack30');$('p2').onclick=()=>pay('pro30');$('p3').onclick=()=>pay('sub30');

async function ask(body){
  if(!canSearch())return;
  stopVoice();$('libBox').style.display='none';$('st').textContent=T.search;$('resBox').style.display='none';
  try{
    const r=await fetch('/api/find',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,lang:ru?'ru':'en'})});
    const d=await r.json();if(!r.ok)throw new Error(d.error||'Search error');
    showResult(d.text,false);$('st').textContent=String(d.text||'').startsWith('🔇')?'':T.done;
  }catch(e){$('st').textContent='❌ '+e.message;}
}

$('go').onclick=()=>{const v=$('url').value.trim();if(v)ask({mode:'text',queryText:v});};
$('url').onkeydown=e=>{if(e.key==='Enter')$('go').click();};
$('cam').onclick=()=>{$('file').value='';$('file').click();};
$('file').onchange=e=>{
  const f=e.target.files&&e.target.files[0];if(!f)return;$('st').textContent=T.loadImg;
  const rd=new FileReader();rd.onerror=()=>{$('st').textContent='❌ Photo read error';};
  rd.onload=()=>{
    const img=new Image();img.onerror=()=>{$('st').textContent='❌ Invalid image';};
    img.onload=()=>{
      const max=560;let w=img.width,h=img.height;
      if(w>max||h>max){if(w>h){h=Math.round(h*max/w);w=max;}else{w=Math.round(w*max/h);h=max;}}
      const cv=document.createElement('canvas');cv.width=w;cv.height=h;cv.getContext('2d').drawImage(img,0,0,w,h);
      ask({mode:'image',base64Image:cv.toDataURL('image/jpeg',0.7).split(',')[1],mimeType:'image/jpeg'});
    };
    img.src=String(rd.result);
  };
  rd.readAsDataURL(f);
};

$('rec').onclick=async()=>{
  if(activeMr&&activeMr.state==='recording'){clearTimeout(activeTimer);activeMr.stop();return;}
  stopVoice();
  try{
    const strm=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:true}});
    let mr;try{mr=new MediaRecorder(strm,{audioBitsPerSecond:128000});}catch(e){mr=new MediaRecorder(strm);}
    activeMr=mr;const ch=[];mr.ondataavailable=e=>ch.push(e.data);
    mr.onstop=()=>{activeMr=null;strm.getTracks().forEach(t=>t.stop());$('rec').classList.remove('rec');const rd=new FileReader();rd.onloadend=()=>ask({mode:'audio',base64Audio:String(rd.result).split(',')[1],mimeType:mr.mimeType});rd.readAsDataURL(new Blob(ch));};
    mr.start();$('rec').classList.add('rec');$('st').textContent=T.listen;
    activeTimer=setTimeout(()=>{if(mr.state==='recording')mr.stop();},6000);
  }catch(e){$('st').textContent='❌ Mic: '+e.message;}
};

$('shr').onclick=()=>{const u='https://'+['t','me'].join('.')+'/share/url?url='+encodeURIComponent('https://mycheckfilm.com')+'&text='+encodeURIComponent($('res').textContent+'\n\nCheckFilm:');window.open(u,'_blank');};

if($('spk')){
  $('spk').onclick=()=>{
    if($('spk').textContent===T.stopSpk){stopVoice();return;}
    const clean=$('res').textContent.replace(/^\s*\d+[\).\]]\s*/gm,'').replace(/[^\p{L}\p{N}\s.,!?()-]/gu,' ').replace(/\s+/g,' ').trim();
    if(!clean)return;
    stopVoice();ttsStop=false;$('spk').textContent=T.stopSpk;
    const chunks=clean.match(/[^.!?]+[.!?]*/g)||[clean],parts=[];let cur='';
    for(const c of chunks){if((cur+c).length>180){if(cur)parts.push(cur.trim());cur=c;}else{cur+=c;}}
    if(cur)parts.push(cur.trim());
    const tl=/[\u4e00-\u9fa5]/.test(clean)?'zh-CN':(/[а-яё]/i.test(clean)?'ru':(navigator.language||'en').split('-')[0]);
    let idx=0;
    const next=()=>{if(ttsStop||idx>=parts.length){stopVoice();return;}ttsAudio=new Audio('/api/tts?tl='+tl+'&q='+encodeURIComponent(parts[idx++]));ttsAudio.onended=next;ttsAudio.onerror=()=>stopVoice();ttsAudio.play().catch(()=>stopVoice());};
    next();
  };
}
