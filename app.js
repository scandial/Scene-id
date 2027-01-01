const $=id=>document.getElementById(id);
const ru=(navigator.language||'en').toLowerCase().startsWith('ru');
let proUntil=Number(localStorage.getItem('cf_pro_until')||0);
let credits=Number(localStorage.getItem('cf_credits')||0);
let tap=0;
let ttsAudio=null;
let ttsStop=false;
let activeMr=null;
let activeTimer=null;

const minTrial=Date.now()+21*86400000;
if(!localStorage.getItem('cf_trial_end')||Number(localStorage.getItem('cf_trial_end'))<minTrial){
  localStorage.setItem('cf_trial_end',String(minTrial));
}
const trialEnd=Number(localStorage.getItem('cf_trial_end'));
if(trialEnd>proUntil)proUntil=trialEnd;

const T={
  sub:ru?'Определите фильм, книгу, спектакль или песню по кадру, голосу или тексту':'Identify any movie, book, play or song by frame, voice or text',
  rec:ru?'Голос / Звук':'Voice / Sound',
  cam:ru?'📷 По кадру / скриншоту':'📷 By Frame / Screenshot',
  url:ru?'Сцена, цитата, строчка или ссылка...':'Scene, quote, lyrics or link...',
  go:ru?'Найти':'Find',
  proTitle:ru?'💎 Выберите удобный тариф PRO:':'💎 Choose your PRO plan:',
  p1:ru?'⭐ +30 проверок навсегда (50⭐)':'⭐ +30 Checks Forever (50⭐)',
  p2:ru?'👑 30 дней безлимита (150⭐)':'👑 30 Days Unlimited (150⭐)',
  p3:ru?'💫 Подписка PRO: 120⭐/мес (выгоднее на 20%)':'💫 PRO Monthly: 120⭐/mo (Save 20%)',
  inv:ru?'🤝 Поделиться с другом (+3 дня бесплатно)':'🤝 Share with a friend (+3 days free)',
  don:ru?'💛 Поддержать проект и автора (50⭐)':'💛 Support the Project & Author (50⭐)',
  shr:ru?'📤 Поделиться':'📤 Share',
  spk:ru?'🔊 Озвучить':'🔊 Listen',
  stopSpk:ru?'⏹ Стоп':'⏹ Stop',
  shareMsg:ru?'Нашёл крутое приложение — определяет фильм по кадру с экрана, голосу или описанию сцены! Попробуй: ':'Found an awesome app that identifies any movie by screen frame, voice or scene description! Try it: ',
  invDone:ru?'✨ Подарили вам ещё +3 дня бесплатного доступа!':'✨ Added +3 extra free days to your account!',
  ready:ru?'Сделайте фото кадра, опишите голосом или введите запрос':'Snap a frame, describe by voice, or type below',
  daysLeft:ru?'✨ Бесплатный доступ: ':'✨ Free access: ',
  daysWord:ru?' дн.':' days',
  noLeft:ru?'✨ Пробный период завершён — выберите удобный тариф ниже:':'✨ Free trial ended — choose a plan below:',
  search:ru?'⚡ Ищу...':'⚡ Searching...',
  loadImg:ru?'📸 Обрабатываю кадр...':'📸 Processing frame...',
  done:ru?'✅ Найдено!':'✅ Done!',
  listen:ru?'🎙 Слушаю (нажмите для стопа)...':'🎙 Listening (tap to stop)...'
};

$('sub').textContent=T.sub;$('rec').textContent=T.rec;$('cam').textContent=T.cam;$('url').placeholder=T.url;$('go').textContent=T.go;
$('proTitle').textContent=T.proTitle;$('p1').textContent=T.p1;$('p2').textContent=T.p2;$('p3').textContent=T.p3;
$('inv').textContent=T.inv;$('don').textContent=T.don;$('shr').textContent=T.shr;$('st').textContent=T.ready;
if($('spk'))$('spk').textContent=T.spk;

function stopVoice(){
  ttsStop=true;
  if(ttsAudio){ttsAudio.pause();ttsAudio=null;}
  if('speechSynthesis' in window)window.speechSynthesis.cancel();
  if($('spk'))$('spk').textContent=T.spk;
}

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
  stopVoice();
  $('st').textContent=T.search;$('resBox').style.display='none';
  try{
    const r=await fetch('/api/find',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,lang:ru?'ru':'en'})});
    const d=await r.json();
    if(!r.ok)throw new Error(d.error||'Search error');
    const txt=String(d.text||'').split('**').join('').split('###').join('');
    $('res').textContent=txt;
    $('resBox').style.display='block';
    $('st').textContent=txt.startsWith('🔇')?'':T.done;
  }catch(e){$('st').textContent='❌ '+e.message;}
}

$('go').onclick=()=>{const v=$('url').value.trim();if(v)ask({mode:'text',queryText:v});};
$('url').onkeydown=e=>{if(e.key==='Enter')$('go').click();};

$('cam').onclick=()=>{$('file').value='';$('file').click();};
$('file').onchange=e=>{
  const f=e.target.files&&e.target.files[0];
  if(!f)return;
  $('st').textContent=T.loadImg;
  const rd=new FileReader();
  rd.onerror=()=>{$('st').textContent='❌ Photo read error';};
  rd.onload=()=>{
    const img=new Image();
    img.onerror=()=>{$('st').textContent='❌ Invalid image';};
    img.onload=()=>{
      const max=560;
      let w=img.width,h=img.height;
      if(w>max||h>max){if(w>h){h=Math.round(h*max/w);w=max;}else{w=Math.round(w*max/h);h=max;}}
      const cv=document.createElement('canvas');
      cv.width=w;cv.height=h;
      cv.getContext('2d').drawImage(img,0,0,w,h);
      const b64=cv.toDataURL('image/jpeg',0.7).split(',')[1];
      ask({mode:'image',base64Image:b64,mimeType:'image/jpeg'});
    };
    img.src=String(rd.result);
  };
  rd.readAsDataURL(f);
};

$('rec').onclick=async()=>{
  if(activeMr&&activeMr.state==='recording'){
    clearTimeout(activeTimer);
    activeMr.stop();
    return;
  }
  stopVoice();
  try{
    const strm=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:true}});
    let mr;
    try{mr=new MediaRecorder(strm,{audioBitsPerSecond:128000});}catch(e){mr=new MediaRecorder(strm);}
    activeMr=mr;
    const ch=[];
    mr.ondataavailable=e=>ch.push(e.data);
    mr.onstop=()=>{
      activeMr=null;
      strm.getTracks().forEach(t=>t.stop());
      $('rec').classList.remove('rec');
      const rd=new FileReader();
      rd.onloadend=()=>ask({mode:'audio',base64Audio:String(rd.result).split(',')[1],mimeType:mr.mimeType});
      rd.readAsDataURL(new Blob(ch));
    };
    mr.start();
    $('rec').classList.add('rec');
    $('st').textContent=T.listen;
    activeTimer=setTimeout(()=>{if(mr.state==='recording')mr.stop();},6000);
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

if($('spk')){
  $('spk').onclick=()=>{
    if($('spk').textContent===T.stopSpk){stopVoice();return;}
    const clean=$('res').textContent
      .replace(/^\s*\d+[\).\]]\s*/gm,'')
      .replace(/[^\p{L}\p{N}\s.,!?()-]/gu,' ')
      .replace(/\s+/g,' ')
      .trim();
    if(!clean)return;
    stopVoice();
    ttsStop=false;
    $('spk').textContent=T.stopSpk;
    const chunks=clean.match(/[^.!?]+[.!?]*/g)||[clean];
    const parts=[];
    let cur='';
    for(const c of chunks){
      if((cur+c).length>180){if(cur)parts.push(cur.trim());cur=c;}
      else{cur+=c;}
    }
    if(cur)parts.push(cur.trim());
    const tl=/[\u4e00-\u9fa5]/.test(clean)?'zh-CN':(/[а-яё]/i.test(clean)?'ru':(navigator.language||'en').split('-')[0]);
    let idx=0;
    const next=()=>{
      if(ttsStop||idx>=parts.length){stopVoice();return;}
      const q=parts[idx++];
      ttsAudio=new Audio('/api/tts?tl='+tl+'&q='+encodeURIComponent(q));
      ttsAudio.onended=next;
      ttsAudio.onerror=()=>stopVoice();
      ttsAudio.play().catch(()=>stopVoice());
    };
    next();
  };
}
