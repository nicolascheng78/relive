'use strict';
const $ = q => document.querySelector(q);
const modal = $('#modal'), content = $('#content');
const icon = id => '<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const store = window.reliveStore || {};
function toggle(open){
  $('#menu').setAttribute('aria-expanded',String(open));
  $('#nav').classList.toggle('open',open);
}
document.addEventListener('click',e=>toggle(!!e.target.closest('#menu') && !$('#nav').classList.contains('open')));
document.addEventListener('keydown',e=>{if(e.key==='Escape')toggle(false)});
// Posters and their associated motion tracks stay local to this site.
const photos = [
  ['swell','An ocean wave curling overhead'],
  ['pup','A golden retriever turning to the camera'],
  ['shore','A walk along the beach at sunset'],
  ['alps','Rowing under snow-capped peaks'],
  ['spark','Sparklers at dusk']
];
const fan=$('.fan');
let playing=null,center=2;
function arrange(){
  [...fan.children].forEach((button,i)=>{
    const offset=(i-center+7)%5-2;
    button.style.setProperty('--index',offset);
    button.style.setProperty('--rise',String(offset*offset*.066));
    button.style.zIndex=3-Math.abs(offset);
  });
}
function stopSample(){
  const old=playing;
  if(!old)return;
  playing=null;
  old.pause();
  old.closest('.photo').classList.remove('playing','loading');
}
function playSample(button,i){
  const video=button.querySelector('video');
  stopSample();
  $('#reel-notice').textContent='';
  if(matchMedia('(max-width:980px)').matches && center!==i){
    center=i;arrange();
  }
  playing=video;
  button.classList.add('loading');
  if(!video.hasAttribute('src'))video.src='assets/'+photos[i][0]+'.mp4';
  video.muted=true;
  video.currentTime=0;
  video.play().catch(err=>{
    if(playing!==video||err.name==='AbortError')return;
    stopSample();
    $('#reel-notice').textContent='This clip could not play. Please try again.';
  });
}
for(const [i,[file,alt]] of photos.entries()){
  const button=document.createElement('button');
  button.className='photo';
  button.setAttribute('aria-label','Play sample — '+alt);
  button.innerHTML='<span class="frame"><img draggable="false" src="assets/'+file+'.jpg" alt=""><video muted playsinline preload="none" disablepictureinpicture></video><span class="time"></span></span><span class="live">'+icon('live')+'LIVE</span>';
  const video=button.querySelector('video');
  video.onplaying=()=>{
    if(playing!==video)return;
    button.classList.remove('loading');
    button.classList.add('playing');
  };
  video.onended=()=>{if(playing===video)stopSample()};
  button.oncontextmenu=e=>e.preventDefault();
  let downAt,delay,point;
  function down(e){
    if(e.button!==0||!e.isPrimary)return;
    point=e.pointerId;
    downAt=performance.now();
    button.setPointerCapture(point);
    // Allow a vertical swipe to start scrolling before fetching video.
    if(e.pointerType==='touch')delay=setTimeout(()=>playSample(button,i),130);
    else playSample(button,i);
  }
  button.onpointerdown=down;
  button.onpointerup=e=>{
    if(e.pointerId!==point)return;
    clearTimeout(delay);point=null;
    const held=performance.now()-downAt;
    if(held<130 && e.pointerType==='touch')playSample(button,i);
    else if(held>=340 && playing===video)stopSample();
  };
  button.onpointercancel=()=>{clearTimeout(delay);point=null;if(playing===video)stopSample()};
  button.onclick=e=>{if(!e.detail)playSample(button,i)};
  fan.append(button);
}
arrange();
window.addEventListener('blur',stopSample);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopSample()});
window.addEventListener('resize',()=>{if(innerWidth>980 && center!==2){center=2;arrange()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape')stopSample()});
document.querySelector('.close').onclick=()=>modal.close();
modal.onclick=e=>{
  if(e.target===modal){
    const r=modal.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
  }
};
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('[data-view]').forEach(s=>s.setAttribute('aria-pressed',s===b?'true':'false'));
  $('#screen').src='assets/'+b.dataset.view+'.png';
  $('#screen').alt=b.querySelector('strong').textContent+' in ReLive for Mac';
});
function panel(title,body){
  stopSample();
  content.innerHTML='<img class="appicon" alt="" src="assets/icon.svg"><h2 id="title">'+title+'</h2>'+body;
  if(!modal.open)modal.showModal();
  else $('.close').focus();
}
function download(){
  panel('ReLive for Mac','<p>Version 1.3.0 preview · macOS 12 or later<br>Apple silicon and Intel</p><p>Unzip the file, move ReLive to Applications, then open it. Your first 100 unique Live Photo backups are free.</p><p class="notice">This preview has an ad hoc signature and hasn’t been notarized by Apple or tested on a Mac. macOS may block it. Keep a separate copy of your originals.</p><a class="btn yellow" href="ReLive-Mac.zip" download>'+icon('download')+'Download ZIP</a>');
}
function purchase(){
  const enabled=['test','live'].includes(store.mode) && /^https:\/\/[a-z0-9-]+\.lemonsqueezy\.com\/buy\/[a-zA-Z0-9-]+$/.test(store.checkout);
  const desc='<p>Archive unlimited Live Photos on your Mac. Pay once, with no subscription.</p><div class="total"><span>One-time purchase</span><strong>US$3.99</strong></div><p>After payment, Lemon Squeezy emails your license key. Open <strong>License</strong> in ReLive to activate it.</p>';
  if(enabled){
    panel('ReLive Unlimited',desc+(store.mode==='test'?'<p class="notice">Test checkout only. Use Lemon Squeezy test payment details.</p>':'')+'<p>Any applicable taxes are shown at checkout.</p><a class="btn yellow" id="pay" rel="noreferrer">Continue to Lemon Squeezy '+icon('arrow')+'</a>');
    $('#pay').href=store.checkout;
  }else{
    panel('ReLive Unlimited',desc+'<p class="notice">Checkout preview · Sales haven’t opened yet. You can use the Free version now.</p><button class="btn yellow" id="tryFree">Get the Free version</button>');
    $('#tryFree').onclick=download;
  }
}
const actions={
  download,buy:purchase,
  license:()=>panel('License help','<p>Open the email receipt from Lemon Squeezy and copy the license key. Open ReLive on your Mac, select <strong>License</strong>, paste the key and click <strong>Activate</strong>.</p><p>If you lost your email, visit <a href="https://app.lemonsqueezy.com/my-orders" rel="noreferrer" target="_blank">My Orders</a> with the email address you used at checkout.</p>'),
  privacy:()=>panel('Privacy','<p>This site serves static pages and downloads. It uses no analytics or tracking cookies. Hosting providers may log requests.</p><p>ReLive keeps your photos on your Mac and drives. The Free plan saves a local record of archived pair fingerprints. License checks send the key and an activation identifier to Lemon Squeezy.</p><p>Payments are handled on <a href="https://www.lemonsqueezy.com/privacy" target="_blank" rel="noreferrer">Lemon Squeezy</a>. ReLive never receives your card details.</p>')
};
for(const [name,fn] of Object.entries(actions))document.querySelectorAll('[data-'+name+']').forEach(b=>b.onclick=fn);
