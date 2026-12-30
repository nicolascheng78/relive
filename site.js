'use strict';

// Everything the player reads is a local sample. Load only the selected movie.
const scenes = [
  {id: 'lake', file: 'IMG_8404', name: 'Lake jump', alt: 'A dog suspended in midair on its way into a mountain lake.'},
  {id: 'surf', file: 'IMG_8387', name: 'Inside the wave', alt: 'A surfer riding through the curl of a blue wave.'},
  {id: 'fireworks', file: 'IMG_8370', name: 'Fireworks', alt: 'A visitor photographs fireworks bursting over the water.'}
];
const $ = selector => document.querySelector(selector);
const hero = $('.hero');
const video = $('#clip');
const hold = $('#hold');
const toggle = $('#toggle');
const timeline = $('#timeline');
const thumbnails = $('.thumbnails');
const counter = $('#counter');
const announce = $('#announce');
const still = $('#still');
const span = 300; // hundredths of a second
const keyTime = span / 2;
let selected = 0;
let state = 'still'; // still, playing, paused or scrubbing
let frame;
let request = 0;
let press = null;

// Sample a 21-frame contact sheet at even intervals. Keep the key photo in the middle.
function layoutStrip() {
  const estimate = thumbnails.offsetWidth / (1.58 * thumbnails.offsetHeight);
  const n = Math.min(21, Math.max(3, Math.round((estimate - 1) / 2) * 2 + 1));
  if (thumbnails.childElementCount === n) return;
  const cells = [];
  for (let i = 0; i < n; ++i) {
    const cell = document.createElement('span');
    cell.style.backgroundPositionX = (Math.round(i * 20 / (n - 1)) * 5) + '%';
    cells.push(cell);
  }
  thumbnails.replaceChildren(...cells);
}
layoutStrip();
if (window.ResizeObserver) new ResizeObserver(layoutStrip).observe(thumbnails);
else window.addEventListener('resize', layoutStrip);

function point(value) {
  const t = Math.max(0, Math.min(span, Math.round(value)));
  timeline.value = t;
  timeline.setAttribute('aria-valuetext', (t / 100).toFixed(2) + ' of 3 seconds');
  counter.textContent = '00:0' + (t / 100).toFixed(2);
  timeline.parentNode.style.setProperty('--progress', (t * 100 / span) + '%');
}
function followMotion() {
  if (state !== 'playing') return;
  point(video.currentTime * 100);
  frame = requestAnimationFrame(followMotion);
}
function setState(next) {
  cancelAnimationFrame(frame);
  state = next;
  const playing = next === 'playing';
  hero.classList.toggle('playing', playing);
  hero.classList.toggle('scrubbing', next === 'scrubbing');
  hero.classList.remove('loading');
  if (next === 'still') hero.classList.remove('is-video');
  toggle.setAttribute('aria-label', (playing ? 'Pause' : 'Play') + ' sample');
  toggle.querySelector('use').setAttribute('href', playing ? '#pause' : '#play');
  hero.setAttribute('aria-busy', 'false');
  if (playing) followMotion();
  else {
    ++request;
    video.pause();
  }
}
function keyPhoto() {
  press = null;
  setState('still');
  point(keyTime);
}
function fail() {
  keyPhoto();
  announce.textContent = 'Couldn’t play this clip. Try again or choose another sample.';
  $('#prompt').textContent = 'Retry playback';
}
// Short, muted clips only. A complete local URL makes scrubbing work on
// static hosts that serve whole files instead of satisfying byte ranges.
let source = '';
let loading;
let localURL = '';
let controller;
function loadMovie() {
  if (loading) return loading;
  const path = source;
  controller = new AbortController();
  const {signal} = controller;
  async function load() {
    let url = path;
    if (location.protocol !== 'file:') {
      const result = await fetch(path, {signal});
      if (!result.ok) throw new Error('Sample unavailable');
      const blob = await result.blob();
      if (signal.aborted) return;
      localURL = URL.createObjectURL(blob);
      url = localURL;
    }
    video.src = url;
    video.load();
  }
  loading = load().catch(() => {
    if (signal.aborted) return;
    loading = null;
    fail();
  });
  return loading;
}

function chooseMovie(id) {
  controller?.abort();
  video.removeAttribute('src');
  video.load();
  if (localURL) URL.revokeObjectURL(localURL);
  localURL = '';
  loading = null;
  source = 'assets/' + id + '.mp4';
  video.preload = 'auto';
  video.muted = true;
  if (!navigator.connection?.saveData) loadMovie();
}

function selectScene(index) {
  keyPhoto();
  selected = (index + scenes.length) % scenes.length;
  const scene = scenes[selected];
  hero.dataset.scene = scene.id;
  document.querySelectorAll('[data-demo]').forEach(link => {
    link.href = 'demo.html?v=2#' + scene.id;
  });
  $('#imageName').textContent = scene.file + '.HEIC';
  $('#movieName').textContent = scene.file + '.MOV';
  $('#archiveName').textContent = scene.file + '.relive';
  updateScreen();
  still.src = 'assets/' + scene.id + '.jpg';
  still.alt = scene.alt;
  thumbnails.style.setProperty('--strip', 'url("assets/' + scene.id + '-strip.jpg")');
  $('#count').firstChild.nodeValue = '0' + (selected + 1) + ' ';
  $('#prompt').textContent = 'Press & hold';
  hold.setAttribute('aria-label', scene.name + '. Press and hold or tap to play the Live Photo sample.');
  chooseMovie(scene.id);
}
function changeScene(step) {
  selectScene(selected + step);
  announce.textContent = 'Sample ' + (selected + 1) + ' of ' + scenes.length + '. ' + scenes[selected].alt;
}
async function play(resume = false) {
  const token = ++request;
  const start = resume && state === 'paused' && Number(timeline.value) < span ? Number(timeline.value) / 100 : 0;
  setState('playing');
  hero.classList.add('loading');
  hero.setAttribute('aria-busy', 'true');
  await loadMovie();
  if (request !== token) return;
  if (video.error) video.load();
  if (Math.abs(video.currentTime - start) > .005) video.currentTime = start;
  try {
    await video.play();
  } catch {
    if (request === token) fail();
  }
}
function playOrPause() {
  if (state === 'playing') setState('paused');
  else play(true);
}
video.addEventListener('playing', () => {
  if (state !== 'playing') return;
  hero.classList.remove('loading');
  hero.setAttribute('aria-busy', 'false');
  hero.classList.add('is-video');
  $('#prompt').textContent = 'Press & hold';
});
video.addEventListener('ended', () => {
  if (state === 'playing') keyPhoto();
});
video.addEventListener('seeked', () => {
  if (state === 'scrubbing' || state === 'paused') hero.classList.add('is-video');
});
video.addEventListener('error', fail);
$('#prev').addEventListener('click', () => changeScene(-1));
$('#next').addEventListener('click', () => changeScene(1));
toggle.addEventListener('click', playOrPause);

hold.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button !== 0) return;
  if (state === 'playing') {
    keyPhoto();
    return;
  }
  hold.setPointerCapture(e.pointerId);
  press = {id: e.pointerId, time: performance.now()};
  play();
});
hold.addEventListener('pointerup', e => {
  if (press?.id !== e.pointerId) return;
  if (performance.now() - press.time >= 280) keyPhoto();
  press = null; // a quick tap plays through to the end
});
hold.addEventListener('pointercancel', () => {
  if (press) keyPhoto();
});
hold.addEventListener('contextmenu', e => e.preventDefault());
hold.addEventListener('click', e => {
  if (e.detail === 0) playOrPause(); // keyboard or assistive activation
});
async function seek() {
  const value = Number(timeline.value);
  const token = ++request;
  point(value);
  await loadMovie();
  if (request !== token) return;
  if (video.error) return fail();
  // Seeking exactly to duration can produce a black frame in Safari.
  video.currentTime = Math.min(value / 100, (span - 1) / 100);
  if (video.readyState >= 2) hero.classList.add('is-video');
}
timeline.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button !== 0) return;
  // The native range thumb is hidden. Map the whole strip precisely, including
  // the end cells, without relying on a browser's default thumb dimensions.
  e.preventDefault();
  timeline.focus({preventScroll: true});
  timeline.setPointerCapture(e.pointerId);
  setState('scrubbing');
  moveScrub(e);
});
function moveScrub(e) {
  if (state !== 'scrubbing' || !e.isPrimary) return;
  const rect = timeline.getBoundingClientRect();
  const value = Math.round((e.clientX - rect.left) * span / rect.width);
  timeline.value = Math.min(span, Math.max(0, value));
  seek();
}
timeline.addEventListener('pointermove', moveScrub);
timeline.addEventListener('input', () => {
  if (state !== 'scrubbing') setState('paused');
  seek();
});
function finishScrub() {
  if (state === 'scrubbing') {
    setState('paused');
    seek();
  }
}
timeline.addEventListener('lostpointercapture', finishScrub);
timeline.addEventListener('pointerup', finishScrub);
timeline.addEventListener('pointercancel', finishScrub);
timeline.addEventListener('dblclick', keyPhoto);

function setMenu(open) {
  $('#nav').classList.toggle('open', open);
  $('#menu').setAttribute('aria-expanded', String(open));
}
$('#menu').onclick = e => {
  keyPhoto();
  const open = !$('#nav').classList.contains('open');
  setMenu(open);
  if (open && !e.detail) $('#nav a').focus();
};
document.addEventListener('click', e => {
  if (!e.target.closest('#menu')) setMenu(false);
});
document.addEventListener('focusin', e => {
  if (!e.target.closest('header')) setMenu(false);
  if (e.target.closest('.intro')) keyPhoto();
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || modal.open) return;
  if ($('#nav').classList.contains('open')) $('#menu').focus();
  setMenu(false);
  keyPhoto();
});
window.addEventListener('blur', keyPhoto);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) keyPhoto();
});
if (window.IntersectionObserver) {
  new IntersectionObserver(entries => {
    if (!entries[0].isIntersecting) keyPhoto();
  }).observe(hero);
}

// Walking through the actual app screens also works with a keyboard.
const views = {
  pairs: $('#screen').alt,
  library: 'An archive folder in ReLive for Mac with a gallery of backed-up Live Photos.',
  restore: 'Confirmation before adding an original pair to Apple Photos on the Mac.'
};
function updateScreen() {
  const scene = scenes[selected];
  const view = $('[data-view][aria-pressed="true"]').dataset.view;
  const suffix = view === 'pairs' && scene.id !== 'lake' ? '-' + scene.id : '';
  const src = 'assets/' + view + suffix + '.png?v=2';
  if ($('#screen').getAttribute('src') !== src) $('#screen').src = src;
  $('#screen').alt = views[view] + (view === 'pairs' ? ' ' + scene.file + ' is selected.' : '');
  $('#recipe').dataset.view = view;
}
selectScene(0);
document.querySelectorAll('[data-view]').forEach(button => {
  button.onclick = () => {
    document.querySelectorAll('[data-view]').forEach(item => item.setAttribute('aria-pressed', String(button === item)));
    updateScreen();
  };
});

const modal = $('#modal');
const content = $('#content');
const store = window.reliveStore || {};
const icon = id => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
const enabled = ['test', 'live'].includes(store.mode) &&
  /^https:\/\/[a-z0-9-]+\.lemonsqueezy\.com\/buy\/[a-zA-Z0-9-]+$/.test(store.checkout);
if (enabled) {
  $('#sales').textContent = store.mode === 'live' ? 'Get Unlimited' : 'Test checkout';
  $('#availability').hidden = store.mode === 'live';
  if (store.mode === 'test') $('#availability').textContent = 'Checkout is in test mode.';
}
document.querySelector('.close').onclick=()=>modal.close();
modal.onclick=e=>{
  if(e.target===modal){
    const r=modal.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
  }
};
function panel(title,body){
  keyPhoto();
  content.innerHTML='<img class="appicon" alt="" src="assets/icon.svg"><h2 id="title">'+title+'</h2>'+body;
  if(!modal.open)modal.showModal();
  else $('.close').focus();
}
function download(){
  panel('ReLive for Mac','<p>Version 1.3.0 preview · macOS 12 or later<br>Apple silicon and Intel</p><p>Unzip the file, move ReLive to Applications, then open it. Your first 100 unique Live Photo backups are free.</p><p class="notice">This preview has an ad hoc signature and hasn’t been notarized by Apple or tested on a Mac. macOS may block it. Keep a separate copy of your originals.</p><a class="action" href="ReLive-Mac.zip" download>'+icon('download')+'Download ZIP</a>');
}
function purchase(){
  const desc='<p>Archive unlimited Live Photos on your Mac. Pay once, with no subscription.</p><div class="total"><span>One-time purchase</span><strong>US$3.99</strong></div><p>After payment, Lemon Squeezy emails your license key. Open <strong>License</strong> in ReLive to activate it.</p>';
  if(enabled){
    panel('ReLive Unlimited',desc+(store.mode==='test'?'<p class="notice">Test checkout only. Use Lemon Squeezy test payment details.</p>':'')+'<p>Any applicable taxes are shown at checkout.</p><a class="action" id="pay" rel="noreferrer">Continue to Lemon Squeezy '+icon('arrow')+'</a>');
    $('#pay').href=store.checkout;
  }else{
    panel('ReLive Unlimited',desc+'<p class="notice">Sales haven’t opened yet. You can use the Free version now.</p><button class="action" id="tryFree">Get the Free version</button>');
    $('#tryFree').onclick=download;
  }
}
const actions={
  download,buy:purchase,
  license:()=>panel('License help','<p>Open the email receipt from Lemon Squeezy and copy the license key. Open ReLive on your Mac, select <strong>License</strong>, paste the key and click <strong>Activate</strong>.</p><p>If you lost your email, visit <a href="https://app.lemonsqueezy.com/my-orders" rel="noreferrer" target="_blank">My Orders</a> with the email address you used at checkout.</p>'),
  privacy:()=>panel('Privacy','<p>This site serves static pages and downloads. It uses no analytics or tracking cookies. Hosting providers may log requests.</p><p>ReLive keeps your photos on your Mac and drives. The Free plan saves a local record of archived pair fingerprints. License checks send the key and an activation identifier to Lemon Squeezy.</p><p>Payments are handled on <a href="https://www.lemonsqueezy.com/privacy" target="_blank" rel="noreferrer">Lemon Squeezy</a>. ReLive never receives your card details.</p>')
};
for(const [name,fn] of Object.entries(actions))document.querySelectorAll('[data-'+name+']').forEach(b=>b.onclick=fn);
