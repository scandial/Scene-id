const ADMIN_ID=1608422568,BOT_URL='https://'+['t','me'].join('.')+'/mycheckfilm_bot/app';
let tg=window.Telegram&&window.Telegram.WebApp,taps=0;
if(!localStorage.getItem('cf_trial_end')){
  localStorage.setItem('cf_trial_end',String(Date.now()+21*86400000));
}
let proUntil=parseInt(localStorage.getItem('cf_pro_until')||localStorage.getItem('cf_trial_end')||'0',10);
let credits=parseInt(localStorage.getItem('cf_credits')||'0',10);

const $=id=>document.getElementById(id);
const getLang=()=>((tg&&tg.initDataUnsafe&&tg.initDataUnsafe.user&&tg.initDataUnsafe.user.language_code)||navigator.language||'en').slice(0,2).toLowerCase();
const isAdmin=()=>Number(tg&&tg.initDataUnsafe&&tg.initDataUnsafe.user&&tg.initDataUnsafe.user.id)===ADMIN_ID;

function applyTexts(){
  const ru=getLang()==='ru';
  window.T={
    sub:ru?'Распознай фильм, оперу, музыку или книгу по звуку или ссылке':'Identify any movie, opera, song or book by sound or link',
    rec:ru?'Слушать звук':'Check Sound',
    ph:ru?'Вставьте ссылку YouTube...':'Paste YouTube link...',
    go:ru?'Найти':'Check',
    proTitle:ru?'✨ Продлить доступ без ограничений':'✨ Continue Unlimited Access',
    p1:ru?'⭐ +30 проверок навсегда (50⭐)':'⭐ +30 Checks Forever (50⭐)',
    p2:ru?'👑 30 дней безлимита (150⭐)':'👑 30 Days Unlimited (150⭐)',
    p3:ru?'🔄 Подписка PRO: 120⭐/мес (выгоднее на 20%)':'🔄 PRO Monthly: 120⭐/mo (Save 20%)',
    inv:ru?'🤝 Поделиться с другом (+3 дня бесплатно)':'🤝 Share with a friend (+3 free days)',
    don:ru?'💛 Поддержать проект и автора (50⭐)':'💛 Support the Project & Author (50⭐)',
    shr:ru?'📤 Поделиться результатом':'📤 Share result',
    iMsg:ru?'🎬 Нашёл крутой сервис — определяет любой фильм, музыку или книгу по звуку за пару секунд!':'🎬 Found an awesome app that identifies any movie, song or book by sound in seconds!',
    sFoot:ru?'\n\n🎬 Найдено через CheckFilm:':'\n\n🎬 Found via CheckFilm:',
    iDone:ru?'✨ Подарили вам ещё +3 дня бесплатного доступа!':'✨ Added +3 extra free days for sharing!',
    ready:ru?'Нажмите кнопку, чтобы определить звук':'Tap the button to identify sound',
    daysLeft:ru?'✨ Бесплатный доступ: ':'✨ Free access: ',
    daysWord:ru?' дн.':' days',
    noLeft:ru?'✨ Пробный период завершён — выберите удобный тариф ниже':'✨ Free trial ended — choose a plan below',
    search:ru?'🧠 Анализирую...':'🧠 Analyzing...',
    done:ru?'✅ Найдено!':'✅ Done!',
    listen:ru?'🎙️ Слушаю 8 сек...':'🎙️ Listening 8s...'
  };
  $('sub').textContent=T.sub;$('rec').textContent=T.rec;$('url').placeholder=T.ph;$('go').textContent=T.go;
  $('proTitle').textContent=T.proTitle;$('p1').textContent=T.p1;$('p2').textContent=T.p2;$('p3').textContent=T.p3;
  $('inv').textContent=T.inv;$('don').textContent=T.don;$('shr').textContent=T.shr;$('st').textContent=T.ready;
}

function updateBadge(){
  if(isAdmin()){$('b').textContent='👑 Admin: Unlimited';return;}
  const leftMs=proUntil-Date.now();
  if(leftMs>0){
    const d=Math.max(1,Math.ceil(leftMs/86400000));
    $('b').textContent=T.daysLeft+d+T.daysWord;
  }else if(credits>0){
    $('b').textContent='✨ '+credits;
  }else{
    $('b').textContent='✨ PRO';
  }
}

applyTexts();updateBadge();
const s=$('tg');
s.onload=()=>{tg=window.Telegram&&window.Telegram.WebApp;if(tg){tg.ready();tg.expand();}applyTexts();updateBadge();};
s.src='https://'+['telegram','org'].join('.')+'/js/telegram-web-app.js';

$('b').onclick=()=>{$('proBox').style.display=$('proBox').style.display==='flex'?'none':'flex';};
$('logo').onclick=()=>{if(++taps>=5){taps=0;proUntil=Date.now()+30*86400000;localStorage.setItem('cf_pro_until',String(proUntil));updateBadge();}};

function shareTg(text,u){window.location.href='https://'+['t','me'].join('.')+'/share/url?url='+encodeURIComponent(u||BOT_URL)+'&text='+encodeURIComponent(text);}

$('inv').onclick=()=>{
  if(!localStorage.getItem('cf_ref_used')){
    localStorage.setItem('cf_ref_used','1');
    proUntil=Math.max(Date.now(),proUntil)+3*86400000;
    localStorage.setItem('cf_pro_until',String(proUntil));
    updateBadge();$('st').textContent=T.iDone;
  }
  shareTg(T.iMsg);
};

$('shr').onclick=()=>shareTg($('res').textContent.slice(0,350)+T.sFoot);

const canSearch=()=>{
  if(isAdmin()||Date.now()<proUntil)return true;
  if(credits>0){credits--;localStorage.setItem('cf_credits',String(credits));updateBadge();return true;}
  $('st').textContent=T.noLeft;$('proBox').style.display='flex';return false;
};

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
    const r=await fetch('/api/find',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,lang:getLang()})});
    const d=await r.json();
    if(!r.ok)throw new Error(d.error||'Search error');
    $('res').textContent=String(d.text||'').split('**').join('').split('###').join('');
    $('resBox').style.display='block';$('st').textContent=T.done;
  }catch(e){$('st').textContent='❌ '+e.message;}
}

$('go').onclick=()=>{const v=$('url').value.trim();if(v)ask({mode:'youtube',videoUrl:v});};
$('rec').onclick=async()=>{
  try{
    const strm=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
    const mr=new MediaRecorder(strm),ch=[];
    mr.ondataavailable=e=>ch.push(e.data);
    mr.onstop=()=>{
      strm.getTracks().forEach(t=>t.stop());$('rec').classList.remove('rec');
      const rd=new FileReader();
      rd.onloadend=()=>ask({mode:'audio',base64Audio:String(rd.result).split(',')[1],mimeType:'audio/webm'});
      rd.readAsDataURL(new Blob(ch));
    };
    mr.start();$('rec').classList.add('rec');$('st').textContent=T.listen;
    setTimeout(()=>mr.stop(),8000);
  }catch(e){$('st').textContent='❌ Mic: '+e.message;}
};
