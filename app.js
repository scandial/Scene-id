const ADMIN_ID=1608422568,BOT_URL='https://'+['t','me'].join('.')+'/mycheckfilm_bot/app';
let tg=window.Telegram&&window.Telegram.WebApp,credits=parseInt(localStorage.getItem('cf_credits')||'5',10),proUntil=parseInt(localStorage.getItem('cf_pro_until')||'0',10),taps=0;
const $=id=>document.getElementById(id);
const getLang=()=>((tg&&tg.initDataUnsafe&&tg.initDataUnsafe.user&&tg.initDataUnsafe.user.language_code)||navigator.language||'en').slice(0,2).toLowerCase();
const isAdmin=()=>Number(tg&&tg.initDataUnsafe&&tg.initDataUnsafe.user&&tg.initDataUnsafe.user.id)===ADMIN_ID;

function applyTexts(){
  const ru=getLang()==='ru',adm=isAdmin();
  window.T={
    sub:ru?'Распознай фильм, музыку или книгу по звуку или ссылке':'Identify any movie, song or book by sound or link',
    rec:ru?'Слушать звук':'Check Sound',ph:ru?'Вставьте ссылку YouTube...':'Paste YouTube link...',go:ru?'Найти':'Check',
    p1:ru?'⭐ +30 проверок (50)':'⭐ +30 Checks (50)',p2:ru?'👑 30д PRO (150)':'👑 30d PRO (150)',
    p3:ru?'🔄 Абонемент PRO: 120⭐/мес (выгоднее на 20%)':'🔄 PRO Subscription: 120⭐/mo (Save 20%)',
    gt:ru?'🎁 Подарить сертификат другу ▾':'🎁 Gift a Certificate to a Friend ▾',
    g1:adm?(ru?'🎁 +30 проверок (Бесплатно)':'🎁 +30 Checks (Admin Free)'):(ru?'🎁 +30 проверок (50⭐)':'🎁 +30 Checks (50⭐)'),
    g2:adm?(ru?'👑 30д PRO (Бесплатно)':'👑 30d PRO (Admin Free)'):(ru?'👑 30д PRO (150⭐)':'👑 30d PRO (150⭐)'),
    gm30:ru?'🎁 Подарок для тебя в CheckFilm: +30 бесплатных проверок! Нажми, чтобы активировать:':'🎁 A gift for you in CheckFilm: +30 free checks! Tap to claim:',
    gmPro:ru?'👑 VIP-подарок для тебя в CheckFilm: 30 дней безлимитного PRO! Нажми, чтобы активировать:':'👑 VIP Gift for you in CheckFilm: 30 days of Unlimited PRO! Tap to claim:',
    gOk:ru?'🎉 Подарочный сертификат активирован!':'🎉 Gift certificate activated!',
    inv:ru?'🤝 +3 проверки за приглашение друга':'🤝 +3 Checks for inviting a friend',
    shr:ru?'📤 Поделиться результатом':'📤 Share result',
    iMsg:ru?'🎬 Нашёл крутой сервис — определяет любой фильм, музыку или книгу по звуку за пару секунд!':'🎬 Found an awesome app that identifies any movie, song or book by sound in seconds!',
    sFoot:ru?'\n\n🎬 Найдено через CheckFilm:':'\n\n🎬 Found via CheckFilm:',
    iDone:ru?'🎁 +3 проверки начислены за приглашение!':'🎁 +3 checks added for inviting a friend!',
    iUsed:ru?'ℹ️ Бонус за приглашение уже был использован':'ℹ️ Referral bonus already claimed',
    ready:ru?'Готово к поиску':'Ready',left:ru?'⚡ Осталось проверок: ':'⚡ Checks left: ',
    noLeft:ru?'⚠️ Бесплатные попытки закончились. Оформите абонемент или пригласите друга 🎁':'⚠️ No checks left. Subscribe or invite a friend 🎁',
    search:ru?'🧠 Анализирую...':'🧠 Analyzing...',done:ru?'✅ Найдено!':'✅ Done!',listen:ru?'🎙️ Слушаю 15 сек...':'🎙️ Listening 15s...'
  };
  $('sub').textContent=T.sub;$('rec').textContent=T.rec;$('url').placeholder=T.ph;$('go').textContent=T.go;
  $('p1').textContent=T.p1;$('p2').textContent=T.p2;$('p3').textContent=T.p3;$('giftToggle').textContent=T.gt;
  $('g1').textContent=T.g1;$('g2').textContent=T.g2;$('inv').textContent=T.inv;$('shr').textContent=T.shr;
  if(!window._claimed)$('st').textContent=T.ready;
}

function updateBadge(){$('b').textContent=isAdmin()?'👑 Admin: Unlimited':(Date.now()<proUntil?'👑 PRO Active':T.left+credits);}

function checkGift(){
  const sp=(tg&&tg.initDataUnsafe&&tg.initDataUnsafe.start_param)||new URLSearchParams(location.search).get('gift')||'';
  if(!sp)return;
  const used=JSON.parse(localStorage.getItem('cf_used_gifts')||'[]');
  if(used.includes(sp))return;
  if(sp.startsWith('g30_')){used.push(sp);localStorage.setItem('cf_used_gifts',JSON.stringify(used));credits+=30;localStorage.setItem('cf_credits',String(credits));window._claimed=true;$('st').textContent=T.gOk;}
  else if(sp.startsWith('gpro_')){used.push(sp);localStorage.setItem('cf_used_gifts',JSON.stringify(used));proUntil=Math.max(Date.now(),proUntil)+30*86400000;localStorage.setItem('cf_pro_until',String(proUntil));window._claimed=true;$('st').textContent=T.gOk;}
}

applyTexts();checkGift();updateBadge();
const s=$('tg');
s.onload=()=>{tg=window.Telegram&&window.Telegram.WebApp;if(tg){tg.ready();tg.expand();}applyTexts();checkGift();updateBadge();};
s.src='https://'+['telegram','org'].join('.')+'/js/telegram-web-app.js';

$('logo').onclick=()=>{if(++taps>=5){taps=0;credits=50;localStorage.setItem('cf_credits','50');updateBadge();}};
function shareTg(text,u){window.location.href='https://'+['t','me'].join('.')+'/share/url?url='+encodeURIComponent(u||BOT_URL)+'&text='+encodeURIComponent(text);}
function sendGift(t){const code=(t==='pro'?'gpro_':'g30_')+Date.now().toString(36);shareTg(t==='pro'?T.gmPro:T.gm30,BOT_URL+'?startapp='+code);}

$('giftToggle').onclick=()=>{$('giftBox').style.display=$('giftBox').style.display==='flex'?'none':'flex';};
$('inv').onclick=()=>{if(!localStorage.getItem('cf_ref_used')){localStorage.setItem('cf_ref_used','1');credits+=3;localStorage.setItem('cf_credits',String(credits));updateBadge();$('st').textContent=T.iDone;}else{$('st').textContent=T.iUsed;}shareTg(T.iMsg);};
$('shr').onclick=()=>shareTg($('res').textContent.slice(0,350)+T.sFoot);

const canSearch=()=>{if(isAdmin()||Date.now()<proUntil)return true;if(credits>0){credits--;localStorage.setItem('cf_credits',String(credits));updateBadge();return true;}$('st').textContent=T.noLeft;return false;};

async function pay(plan){
  if(isAdmin()&&(plan==='gift_pack30'||plan==='gift_pro30')){sendGift(plan==='gift_pro30'?'pro':'30');return;}
  $('st').textContent='⏳ Telegram Stars...';
  try{
    const r=await fetch('/api/stars',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({plan})});
    const d=await r.json();
    if(!r.ok)throw new Error(d.error||'Payment error');
    if(tg&&tg.platform&&tg.platform!=='unknown'&&tg.openInvoice){
      tg.openInvoice(d.invoiceLink,st=>{
        if(st==='paid'){
          if(plan==='gift_pack30')sendGift('30');
          else if(plan==='gift_pro30')sendGift('pro');
          else if(plan==='pro30'||plan==='sub30'){proUntil=Math.max(Date.now(),proUntil)+30*86400000;localStorage.setItem('cf_pro_until',String(proUntil));}
          else{credits+=30;localStorage.setItem('cf_credits',String(credits));}
          updateBadge();$('st').textContent='🎉 OK!';
        }else{$('st').textContent=st;}
      });
    }else{window.location.href=d.invoiceLink;}
  }catch(e){$('st').textContent='❌ '+e.message;}
}

$('p1').onclick=()=>pay('pack30');$('p2').onclick=()=>pay('pro30');$('p3').onclick=()=>pay('sub30');
$('g1').onclick=()=>pay('gift_pack30');$('g2').onclick=()=>pay('gift_pro30');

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
    setTimeout(()=>mr.stop(),15000);
  }catch(e){$('st').textContent='❌ Mic: '+e.message;}
};

if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
