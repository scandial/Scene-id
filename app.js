const $=id=>document.getElementById(id);
const ru=(navigator.language||'en').toLowerCase().startsWith('ru');
let proUntil=Number(localStorage.getItem('cf_pro_until')||0);
let credits=Number(localStorage.getItem('cf_credits')||0);
let tap=0,ttsAudio=null,ttsStop=false,activeMr=null,activeTimer=null;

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
  openPlay:ru?'▶️ Открыть / Найти':'▶️ Listen / Watch',
  shr:ru?'📤 Поделиться':'📤 Share',
  spk:ru?'🔊 Озвучить':'🔊 Listen',
  stopSpk:ru?'⏹ Стоп':'⏹ Stop',
  daysLeft:ru?'✨ Доступ: ':'✨ Access: ',
  daysWord:ru?' дн.':' days',
  noLeft:ru?'✨ Пробный период завершён — выберите тариф:':'✨ Free trial ended — choose a plan:',
  listen:ru?'🎙 Слушаю...':'🎙 Listening...',
  openItem:ru?'Открыть':'Open',
  delItem:ru?'Удалить':'Delete'
};

$('sub').textContent=T.sub;$('rec').textContent=T.rec;$('cam').textContent=T.cam;$('url').placeholder=T.url;$('go').textContent=T.go;
$('proTitle').textContent=T.proTitle;$('p1').textContent=T.p1;$('p2').textContent=T.p2;$('p3').textContent=T.p3;
$('libBtn').textContent=T.libBtn;$('libTitle').textContent=T.libTitle;$('libEmpty').textContent=T.libEmpty;
$('openPlay').textContent=T.openPlay;$('shr').textContent=T.shr;$('spk').textContent=T.spk;$('st').textContent='';
$('url').value='';

const syncClear=()=>{$('clr').style.display=$('url').value?'flex':'none';};
$('url').oninput=syncClear;
$('clr').onclick=()=>{$('url').value='';syncClear();$('url').focus();};
window.addEventListener('pageshow',()=>{$('url').value='';syncClear();});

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
  if(!isSilent){
    $('openPlay').href=buildExternalUrl(clean);
    if(!alreadySaved){
      const list=getJournal();
      const titleLine=clean.split('\n')[0]||clean.slice(0,50);
      if(!list.some(x=>x.text.split('\n')[0]===titleLine)){
        list.unshift({id:Date.now(),text:clean,date:new Date().toLocaleDateString(ru?'ru-RU':'en-US')});
        saveJournal(list);updateLibCount();
      }
    }
  }
}
