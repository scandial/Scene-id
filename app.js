const $=id=>document.getElementById(id);
const ru=(navigator.language||'en').toLowerCase().startsWith('ru');
let proUntil=Number(localStorage.getItem('cf_pro_until')||0);
let credits=Number(localStorage.getItem('cf_credits')||0);
let tap=0;
let longListen=false;

const minTrial=Date.now()+21*86400000;
if(!localStorage.getItem('cf_trial_end')){
  localStorage.setItem('cf_trial_end',String(minTrial));
}
const trialEnd=Number(localStorage.getItem('cf_trial_end'));
if(trialEnd>proUntil)proUntil=trialEnd;

const T={
  sub:ru?'Распознай фильм, оперу, музыку или книгу по звуку или ссылке':'Identify any movie, opera, song or book by sound or link',
  rec:ru?'Слушать звук':'Tap to Listen',
  recLong:ru?'Слушать 15 сек':'Listen 15s',
  url:ru?'Вставьте ссылку YouTube...':'Paste YouTube link...',
  go:ru?'Найти':'Find',
  proTitle:ru?'💎 Выберите удобный тариф PRO:':'💎 Choose your PRO plan:',
  p1:ru?'⭐ +30 проверок навсегда (50⭐)':'⭐ +30 Checks Forever (50⭐)',
  p2:ru?'👑 30 дней безлимита (150⭐)':'👑 30 Days Unlimited (150⭐)',
  p3:ru?'💫 Подписка PRO: 120⭐/мес (выгоднее на 20%)':'💫 PRO Monthly: 120⭐/mo (Save 20%)',
  inv:ru?'🤝 Поделиться с другом (+3 дня бесплатно)':'🤝 Share with a friend (+3 days free)',
  don:ru?'💛 Поддержать проект и автора (50⭐)':'💛 Support the Project & Author (50⭐)',
  shr:ru?'📤 Поделиться результатом':'📤 Share result',
  shareMsg:ru?'Нашёл крутой сервис — определяет любой фильм, музыку или книгу по звуку за секунды! Попробуй: ':'Found an awesome app that identifies any movie, song or book by sound in seconds! Try it: ',
  invDone:ru?'✨ Подарили вам ещё +3 дня бесплатного доступа!':'✨ Added +3 extra free days to your account!',
  ready:ru?'Нажмите кнопку, чтобы определить звук':'Tap the button to identify sound',
  daysLeft:ru?'✨ Бесплатный доступ: ':'✨ Free access: ',
  daysWord:ru?' дн.':' days',
  noLeft:ru?'✨ Пробный период завершён — выберите удобный тариф ниже:':'✨ Free trial ended — choose a plan below:',
  search:ru?'🧠 Анализирую...':'🧠 Analyzing...',
  done:ru?'✅ Найдено!':'✅ Done!',
  listen:ru?'🎙 Слушаю 8 сек...':'🎙 Listening 8s...',
  listenLong:ru?'🎙 Слушаю 15 сек...':'🎙 Listening 15s...'
};

$('sub').textContent=T.sub;$('rec').textContent=T.rec;$('url').placeholder=T.url;$('go').textContent=T.go;
$('proTitle').textContent=T.proTitle;$('p1').textContent=T.p1;$('p2').textContent=T.p2;$('p3').textContent=T.p3;
$('inv').textContent=T.inv;$('don').textContent=T.don;$('shr').textContent=T.shr;$('st').textContent=T.ready;

function isAdmin(){return localStorage.getItem('cf_admin')==='1';}
function updateBadge(){
  if(isAdmin()){$('b').textContent='👑 Admin: Unlimited';return;}
  const leftMs=proUntil-Date.now();
  if(leftMs>0){
    const d=Math.max(1,Math.ceil(leftMs/86400000));
    $('b').textContent=T.daysLeft+d+T.daysWord;
  }else if(credits>0){
    $('b').textContent='✨ +'+credits;
  }else{
    $('b').textContent='✨ PRO';
  }
}
updateBadge();
const s=$('tg');
s.onload=()=>{tg=window.Telegram&&window.Telegram.WebApp;if(tg){tg.ready();tg.expand();}};
s.src='https://'+['telegram','org'].join('.')+'/js/telegram-web-app.js';

$('b').onclick=()=>{$('proBox').style.display=$('proBox').style.display==='flex'?'none':'flex';};
$('logo').onclick=()=>{
  tap++;
  if(tap>=5){
    tap=0;
    if(isAdmin()){localStorage.removeItem('cf_admin');}
    else{localStorage.setItem('cf_admin','1');}
    updateBadge();
  }
};

function canSearch(){
  if(isAdmin()||Date.now()<proUntil)return true;
  if(credits>0){credits--;localStorage.setItem('cf_credits',String(credits));updateBadge();return true;}
  $('st').textContent=T.noLeft;$('proBox').style.display='flex';return false;
}

async function pay(plan){
  $('st').textContent='⏳ Telegram Stars...';
  try{
    const r=await fetch('/api/pay',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({plan})});
    const d=await r.json();
    if(!r.ok)throw new Error(d.error||'Payment error');
    window.location.href=d.invoiceLink;
  }catch(e){$('st').textContent='❌ '+e.message;}
}
$('p1').onclick=()=>pay('pack30');$('p2').onclick=()=>pay('pro30');$('p3').onclick=()=>pay('sub30');$('don').onclick=()=>pay('donate50');

async function ask(body){
  if(!canSearch())return;
  $('st').textContent=T.search;$('resBox').style.display='none';
  try{
    const r=await fetch('/api/find',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,lang:ru?'ru':'en'})});
    const d=await r.json();
    if(!r.ok)throw new Error(d.error||'Search error');
    const txt=String(d.text||'').split('**').join('').split('###').join('');
    $('res').textContent=txt;
    $('resBox').style.display='block';
    if(txt.startsWith('🔇')){
      longListen=true;
      $('rec').textContent=T.recLong;
      $('st').textContent='';
    }else{
      longListen=false;
      $('rec').textContent=T.rec;
      $('st').textContent=T.done;
    }
  }catch(e){$('st').textContent='❌ '+e.message;}
}

$('go').onclick=()=>{const v=$('url').value.trim();if(v)ask({mode:'youtube',videoUrl:v});};
$('rec').onclick=async()=>{
  try{
    const sec=longListen?15:8;
    const strm=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:true}});
    let mr;
    try{mr=new MediaRecorder(strm,{audioBitsPerSecond:128000});}catch(e){mr=new MediaRecorder(strm);}
    const ch=[];
    mr.ondataavailable=e=>ch.push(e.data);
    mr.onstop=()=>{
      strm.getTracks().forEach(t=>t.stop());$('rec').classList.remove('rec');
      const rd=new FileReader();
      rd.onloadend=()=>ask({mode:'audio',base64Audio:String(rd.result).split(',')[1],mimeType:mr.mimeType});
      rd.readAsDataURL(new Blob(ch));
    };
    mr.start();$('rec').classList.add('rec');$('st').textContent=longListen?T.listenLong:T.listen;
    setTimeout(()=>mr.stop(),sec*1000);
  }catch(e){$('st').textContent='❌ Mic: '+e.message;}
};

$('inv').onclick=()=>{
  const shareUrl='https://'+['t','me'].join('.')+'/share/url?url='+encodeURIComponent('https://mycheckfilm.com')+'&text='+encodeURIComponent(T.shareMsg);
  window.open(shareUrl,'_blank');
  if(!localStorage.getItem('cf_invited')){
    localStorage.setItem('cf_invited','1');
    proUntil=Math.max(proUntil,Date.now())+3*86400000;
    localStorage.setItem('cf_trial_end',String(proUntil));
    updateBadge();
    $('st').textContent=T.invDone;
  }
};

$('shr').onclick=()=>{
  const shareUrl='https://'+['t','me'].join('.')+'/share/url?url='+encodeURIComponent('https://mycheckfilm.com')+'&text='+encodeURIComponent($('res').textContent+'\n\nCheckFilm:');
  window.open(shareUrl,'_blank');
};
