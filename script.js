(function(){
'use strict';

/* ===== Базовые хелперы ===== */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const fmt = t => { if (!isFinite(t) || t < 0) t = 0; return Math.floor(t/60) + ':' + String(Math.floor(t%60)).padStart(2,'0'); };
const setRangeFill = el => { const mn = +el.min||0, mx = +el.max||100; el.style.setProperty('--p', (mx>mn ? ((+el.value-mn)/(mx-mn))*100 : 0) + '%'); };
const setIcon = (btn, p) => btn.querySelector('use')?.setAttribute('href', p ? '#i-pause' : '#i-play');
const togglePlay = m => m.paused ? m.play().catch(()=>{}) : m.pause();
const UNKNOWN_ARTIST = 'Неизвестный исполнитель';

/* ===== Тема ===== */
const themeToggle = $('#themeToggle');
const THEME_KEY = 'media-theme';
themeToggle.addEventListener('click', () => {
  const cur = document.documentElement.getAttribute('data-theme') === 'purple' ? 'purple' : 'dark';
  const next = cur === 'purple' ? 'dark' : 'purple';
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem(THEME_KEY, next); } catch(_){}
  requestAnimationFrame(refreshVizColors);
});

/* ===== Данные ===== */
const DEFAULT_VIDEO = { title: 'Имя файла' };
const audioTracks = [
  { title: 'Название 1', artist: 'Артист 1' },
  { title: 'Название 2', artist: 'Артист 2' },
  { title: 'Название 3', artist: 'Артист 3' }
];

/* ===== Вкладки ===== */
let activeTab = 'video';
const switchTab = name => {
  activeTab = name;
  $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === name));
  $$('.panel').forEach(p => p.classList.toggle('active', p.id === 'panel-' + name));
};
$$('.tab').forEach(t => t.addEventListener('click', () => switchTab(t.dataset.tab)));

/* ===== Общие хелперы навигации ===== */
function bindSeekBy(media, btnSel, delta) {
  $(btnSel).addEventListener('click', () => {
    media.currentTime = Math.max(0, Math.min(media.duration || Infinity, media.currentTime + delta));
  });
}
function bindTrackNav(btnSel, dir) {
  $(btnSel).addEventListener('click', () => {
    if (audioTracks.length < 2) return;
    loadAudio((aIndex + dir + audioTracks.length) % audioTracks.length, true);
  });
}
function bindPiP(media, btnSel) {
  $(btnSel).addEventListener('click', async () => {
    try { document.pictureInPictureElement ? await document.exitPictureInPicture() : await media.requestPictureInPicture(); }
    catch(e) { console.warn('PiP недоступен', e); }
  });
}
function bindFullscreen(el, btnSel) {
  $(btnSel).addEventListener('click', async () => {
    try { document.fullscreenElement ? await document.exitFullscreen() : await el.requestFullscreen(); }
    catch(e) { console.warn('Fullscreen недоступен', e); }
  });
}
function bindSeek(media, progEl, curEl, onCommit) {
  let seeking = false;
  progEl.addEventListener('input', () => { seeking = true; curEl.textContent = fmt(progEl.value); setRangeFill(progEl); });
  const commit = () => { if (!seeking) return; media.currentTime = +progEl.value; seeking = false; onCommit?.(); };
  progEl.addEventListener('change', commit);
  progEl.addEventListener('pointerup', commit);
  return () => seeking;
}
function bindVolume(media, volEl, muteBtn) {
  const update = () => muteBtn.querySelector('use').setAttribute('href', (media.muted || media.volume === 0) ? '#i-mute' : '#i-volume');
  volEl.addEventListener('input', () => { media.volume = +volEl.value; media.muted = false; setRangeFill(volEl); update(); });
  muteBtn.addEventListener('click', () => {
    media.muted = !media.muted;
    if (!media.muted && media.volume === 0) media.volume = 0.5;
    volEl.value = media.muted ? 0 : media.volume;
    setRangeFill(volEl); update();
  });
  update();
  return { vol: volEl, update };
}

/* ===== Видео ===== */
const video = $('#video'), vPlayBtn = $('#videoPlay'), vProgress = $('#videoProgress'),
      vCur = $('#videoCur'), vDur = $('#videoDur'), vVol = $('#videoVolume'),
      vMuteBtn = $('#videoMute'), vSpeed = $('#videoSpeed'), vPlayer = $('#videoPlayer'),
      vLabel = $('#videoLabel');
let videoObjectUrl = null;

function loadVideoFromFile(file) {
  if (videoObjectUrl) URL.revokeObjectURL(videoObjectUrl);
  videoObjectUrl = URL.createObjectURL(file);
  video.src = videoObjectUrl;
  video.removeAttribute('poster');
  video.load();
  vProgress.value = 0; vCur.textContent = '0:00'; vDur.textContent = '0:00';
  setRangeFill(vProgress);
  vLabel.textContent = file.name.replace(/\.[^.]+$/, '');
}
function loadDefaultVideo() {
  if (videoObjectUrl) { URL.revokeObjectURL(videoObjectUrl); videoObjectUrl = null; }
  video.src = DEFAULT_VIDEO.src;
  if (DEFAULT_VIDEO.poster) video.poster = DEFAULT_VIDEO.poster;
  video.load();
  vLabel.textContent = DEFAULT_VIDEO.title;
}

video.addEventListener('loadedmetadata', () => {
  if (isFinite(video.duration)) { vProgress.max = video.duration; vDur.textContent = fmt(video.duration); }
  setRangeFill(vProgress);
});
video.addEventListener('click', () => togglePlay(video));
video.addEventListener('error', () => console.warn('Ошибка загрузки видео'));
vPlayBtn.addEventListener('click', () => togglePlay(video));
video.addEventListener('play', () => setIcon(vPlayBtn, true));
video.addEventListener('pause', () => setIcon(vPlayBtn, false));
video.addEventListener('ended', () => setIcon(vPlayBtn, false));

const vIsSeeking = bindSeek(video, vProgress, vCur);
video.addEventListener('timeupdate', () => {
  if (!vIsSeeking()) {
    vProgress.value = video.currentTime;
    vCur.textContent = fmt(video.currentTime);
    setRangeFill(vProgress);
  }
});

bindSeekBy(video, '#videoBack', -10);
bindSeekBy(video, '#videoFwd', 10);
vSpeed.addEventListener('change', () => video.playbackRate = +vSpeed.value);
bindPiP(video, '#videoPip');
bindFullscreen(vPlayer, '#videoFs');
const vVolume = bindVolume(video, vVol, vMuteBtn);

/* ===== Аудио ===== */
const audio = $('#audio'), aPlayBtn = $('#audioPlay'), aProgress = $('#audioProgress'),
      aCur = $('#audioCur'), aDur = $('#audioDur'), aVol = $('#audioVolume'),
      aMuteBtn = $('#audioMute'), aSpeed = $('#audioSpeed'), aTitle = $('#audioTitle'),
      aArtist = $('#audioArtist'), albumArt = $('#albumArt'), lyricsBox = $('#lyricsBox'),
      aLoopBtn = $('#audioLoop');

let aIndex = 0;
const audioObjectUrls = [];
let currentCoverUrl = null;
let lyricsRequestId = 0;

let syncedLyrics = null;
let lastActiveLineIdx = -1;
let userScrolledAt = 0;
let activeKaraokeIdx = -1;

/* Зацикливание */
let audioLoop = false;
function toggleLoop() {
  audioLoop = !audioLoop;
  audio.loop = audioLoop;
  aLoopBtn.classList.toggle('active', audioLoop);
  aLoopBtn.title = audioLoop ? 'Зацикливание включено (L)' : 'Зациклить трек (L)';
}
aLoopBtn.addEventListener('click', toggleLoop);

lyricsBox.addEventListener('wheel', () => userScrolledAt = Date.now(), { passive: true });
lyricsBox.addEventListener('touchmove', () => userScrolledAt = Date.now(), { passive: true });

function setPlaceholderCover() {
  if (currentCoverUrl) { URL.revokeObjectURL(currentCoverUrl); currentCoverUrl = null; }
  albumArt.innerHTML = '<div class="cover-placeholder"><svg viewBox="0 0 24 24"><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z"/></svg></div>';
}
function setCoverFromBlob(blob) {
  if (currentCoverUrl) URL.revokeObjectURL(currentCoverUrl);
  currentCoverUrl = URL.createObjectURL(blob);
  albumArt.innerHTML = `<img src="${currentCoverUrl}" alt="Обложка">`;
}

function clearLyricsSync() { syncedLyrics = null; lastActiveLineIdx = -1; activeKaraokeIdx = -1; }
function setLyricsState(msg) { clearLyricsSync(); lyricsBox.innerHTML = `<div class="lyrics-state">${msg}</div>`; }
const setLyricsLoading = () => setLyricsState('Загрузка текста…');
const setLyricsEmpty = () => setLyricsState('Текст песни не найден');

function setLyricsText(text) {
  clearLyricsSync();
  const clean = String(text).replace(/\r\n/g, '\n').trim();
  if (!clean) { setLyricsEmpty(); return; }
  const el = document.createElement('div');
  el.className = 'lyrics-content plain';
  el.textContent = clean;
  lyricsBox.innerHTML = '';
  lyricsBox.appendChild(el);
  lyricsBox.scrollTop = 0;
}

function setLyricsSynced(lines) {
  if (!lines?.length) { setLyricsEmpty(); return; }
  syncedLyrics = lines;
  lastActiveLineIdx = -1;
  activeKaraokeIdx = -1;
  lyricsBox.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'lyrics-content synced';
  lines.forEach(line => {
    const el = document.createElement('div');
    el.className = 'lyric-line';
    el.title = 'Перейти к ' + fmt(line.time);
    const txt = document.createElement('span');
    txt.className = 'lyric-text';
    txt.textContent = line.text;
    el.appendChild(txt);
    el.addEventListener('click', () => {
      if (window.getSelection()?.toString().trim()) return;
      audio.currentTime = line.time;
      lastActiveLineIdx = -1;
      updateActiveLyric(true);
      updateKaraoke();
      if (audio.paused) audio.play().catch(()=>{});
    });
    wrap.appendChild(el);
    line.el = el;
  });
  lyricsBox.appendChild(wrap);
  lyricsBox.scrollTop = 0;
  updateActiveLyric(true);
  updateKaraoke();
}

const looksLikeLrc = text => /\[\d{1,2}:\d{1,2}/.test(text);
function parseLrc(text) {
  const lines = [], tsRe = /\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
  for (const raw of String(text).split(/\r?\n/)) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const timestamps = [];
    let m; tsRe.lastIndex = 0;
    while ((m = tsRe.exec(trimmed)) !== null) {
      const frac = parseInt((m[3] || '0').padEnd(3, '0'), 10) / 1000;
      timestamps.push(parseInt(m[1], 10)*60 + parseInt(m[2], 10) + frac);
    }
    if (!timestamps.length) continue;
    const content = trimmed.replace(tsRe, '').trim();
    if (!content || /^\[[a-zA-Z]+:.*\]$/.test(content)) continue;
    for (const t of timestamps) lines.push({ time: t, text: content });
  }
  lines.sort((a, b) => a.time - b.time);
  return lines;
}

function findActiveIdx(t) {
  if (!syncedLyrics?.length) return -1;
  let idx = -1;
  for (let i = 0; i < syncedLyrics.length; i++) {
    if (syncedLyrics[i].time <= t) idx = i;
    else break;
  }
  return idx;
}

function updateActiveLyric(forceScroll) {
  const activeIdx = findActiveIdx(audio.currentTime + 0.1);
  if (activeIdx === lastActiveLineIdx && !forceScroll) return;
  lastActiveLineIdx = activeIdx;
  syncedLyrics?.forEach((l, i) => l.el.classList.toggle('active', i === activeIdx));
  if (activeIdx >= 0) scrollToActiveLine(syncedLyrics[activeIdx].el);
}
function scrollToActiveLine(el) {
  if (Date.now() - userScrolledAt < 3000) return;
  const box = lyricsBox, boxRect = box.getBoundingClientRect(), elRect = el.getBoundingClientRect();
  const margin = 30;
  if (elRect.top >= boxRect.top + margin && elRect.bottom <= boxRect.bottom - margin) return;
  const elTop = elRect.top - boxRect.top + box.scrollTop;
  const elBot = elRect.bottom - boxRect.top + box.scrollTop;
  box.scrollTo({ top: Math.max(0, (elTop + elBot)/2 - box.clientHeight/2), behavior: 'smooth' });
}

function updateKaraoke() {
  const idx = findActiveIdx(audio.currentTime);
  if (idx !== activeKaraokeIdx) {
    if (activeKaraokeIdx >= 0) syncedLyrics[activeKaraokeIdx]?.el?.style.setProperty('--p', '0');
    activeKaraokeIdx = idx;
  }
  if (idx < 0) return;
  const line = syncedLyrics[idx];
  const next = syncedLyrics[idx + 1];
  const endTime = next ? next.time
    : (isFinite(audio.duration) && audio.duration > line.time ? audio.duration : line.time + 5);
  const dur = Math.max(0.001, endTime - line.time);
  const p = Math.min(1, Math.max(0, (audio.currentTime - line.time) / dur));
  line.el.style.setProperty('--p', p.toFixed(4));
}
function karaokeLoop() {
  requestAnimationFrame(karaokeLoop);
  if (!audio.paused) updateKaraoke();
}

async function fetchJson(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    return res.ok ? await res.json() : null;
  } catch(e) { return null; } finally { clearTimeout(timer); }
}
async function fetchFromLrclib(artist, title) {
  if (!artist || !title) return null;
  const arr = await fetchJson(`https://lrclib.net/api/search?${new URLSearchParams({ track_name: title, artist_name: artist })}`);
  if (!Array.isArray(arr) || !arr.length) return null;
  const b = arr[0];
  return { syncedLyrics: b.syncedLyrics || null, plainLyrics: b.plainLyrics || null };
}
async function fetchFromLyricsOvh(artist, title) {
  if (!artist || !title) return null;
  const data = await fetchJson(`https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`);
  return data?.lyrics || null;
}

async function resolveLyrics(track, file, reqId) {
  let title = track.title, artist = track.artist, usltText = '';

  if (file && window.jsmediatags) {
    const tags = await new Promise(resolve => {
      try {
        window.jsmediatags.read(file, {
          onSuccess: tag => resolve(tag.tags || {}),
          onError: () => resolve(null)
        });
      } catch(e) { resolve(null); }
    });
    if (reqId !== lyricsRequestId) return;
    if (tags) {
      if (tags.title) title = tags.title;
      if (tags.artist) artist = tags.artist;
      track.title = title; track.artist = artist;
      if (track === audioTracks[aIndex]) {
        if (tags.title) aTitle.textContent = title;
        if (tags.artist) aArtist.textContent = artist;
      }
      if (tags.picture?.data?.length) {
        try {
          const bytes = new Uint8Array(tags.picture.data);
          setCoverFromBlob(new Blob([bytes], { type: tags.picture.format || 'image/jpeg' }));
        } catch(e) {}
      }
      if (tags.lyrics) usltText = typeof tags.lyrics === 'string' ? tags.lyrics : (tags.lyrics.lyrics || tags.lyrics.text || '');
    }
  }
  if (reqId !== lyricsRequestId) return;

  if (usltText && looksLikeLrc(usltText)) { setLyricsSynced(parseLrc(usltText)); return; }

  if (artist) {
    const lrclib = await fetchFromLrclib(artist, title);
    if (reqId !== lyricsRequestId) return;
    if (lrclib?.syncedLyrics) {
      const parsed = parseLrc(lrclib.syncedLyrics);
      if (parsed.length) { setLyricsSynced(parsed); return; }
    }
    if (usltText) { setLyricsText(usltText); return; }
    if (lrclib?.plainLyrics) { setLyricsText(lrclib.plainLyrics); return; }
    const ovh = await fetchFromLyricsOvh(artist, title);
    if (reqId !== lyricsRequestId) return;
    if (ovh) { setLyricsText(ovh); return; }
  } else if (usltText) { setLyricsText(usltText); return; }
  setLyricsEmpty();
}

function loadAudio(i, autoplay) {
  if (!audioTracks.length) return;
  aIndex = i;
  const t = audioTracks[i];
  audio.src = t.src;
  aTitle.textContent = t.title;
  aArtist.textContent = t.artist || UNKNOWN_ARTIST;
  aProgress.value = 0; aCur.textContent = '0:00'; aDur.textContent = '0:00';
  setRangeFill(aProgress);
  setPlaceholderCover();
  const reqId = ++lyricsRequestId;
  setLyricsLoading();
  resolveLyrics(t, t.file, reqId);
  if (autoplay) audio.play().catch(()=>{});
}

function replaceAudioPlaylist(files, autoplay) {
  audioObjectUrls.forEach(u => URL.revokeObjectURL(u));
  audioObjectUrls.length = 0;
  audioTracks.length = 0;
  files.forEach(f => {
    const url = URL.createObjectURL(f);
    audioObjectUrls.push(url);
    audioTracks.push({ title: f.name.replace(/\.[^.]+$/, ''), artist: '', src: url, file: f });
  });
  aIndex = 0;
  loadAudio(0, autoplay);
}

audio.addEventListener('loadedmetadata', () => {
  if (isFinite(audio.duration)) { aProgress.max = audio.duration; aDur.textContent = fmt(audio.duration); }
  setRangeFill(aProgress);
});
audio.addEventListener('error', () => console.warn('Ошибка загрузки аудио'));

const aIsSeeking = bindSeek(audio, aProgress, aCur, () => { updateActiveLyric(true); updateKaraoke(); });
audio.addEventListener('timeupdate', () => {
  if (!aIsSeeking()) {
    aProgress.value = audio.currentTime;
    aCur.textContent = fmt(audio.currentTime);
    setRangeFill(aProgress);
  }
  updateActiveLyric();
  updateKaraoke();
});

aPlayBtn.addEventListener('click', () => togglePlay(audio));
audio.addEventListener('play', () => {
  ensureAudioGraph();
  setIcon(aPlayBtn, true);
  updateActiveLyric(true);
  updateKaraoke();
});
audio.addEventListener('pause', () => setIcon(aPlayBtn, false));
audio.addEventListener('ended', () => {
  setIcon(aPlayBtn, false);
  if (audioTracks.length > 1) loadAudio((aIndex + 1) % audioTracks.length, true);
});

bindTrackNav('#audioPrev', -1);
bindTrackNav('#audioNext', 1);
aSpeed.addEventListener('change', () => audio.playbackRate = +aSpeed.value);
const aVolume = bindVolume(audio, aVol, aMuteBtn);

video.addEventListener('play', () => { if (!audio.paused) audio.pause(); });
audio.addEventListener('play', () => { if (!video.paused) video.pause(); });

function syncVolumeUI(media) {
  const s = media === video ? vVolume : aVolume;
  s.vol.value = media.muted ? 0 : media.volume;
  setRangeFill(s.vol);
  s.update();
}

/* ===== Визуализатор ===== */
const canvas = $('#viz'), cctx = canvas.getContext('2d');
let audioCtx = null, analyser = null, sourceNode = null, freqData = null;

function ensureAudioGraph() {
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      sourceNode = audioCtx.createMediaElementSource(audio);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.8;
      sourceNode.connect(analyser);
      analyser.connect(audioCtx.destination);
      freqData = new Uint8Array(analyser.frequencyBinCount);
    } catch(e) { console.warn('Web Audio недоступен:', e); }
  }
  if (audioCtx?.state === 'suspended') audioCtx.resume();
}

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const r = canvas.getBoundingClientRect();
  if (!r.width || !r.height) return false;
  const w = Math.floor(r.width * dpr), h = Math.floor(r.height * dpr);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  return true;
}
function fillBar(x, y, w, h, r) {
  if (cctx.roundRect) { cctx.beginPath(); cctx.roundRect(x, y, w, h, r); cctx.fill(); }
  else cctx.fillRect(x, y, w, h);
}

let vizColors = { c1: '#4fb8cc', c2: '#7c6ce0', idle: 'rgba(124,108,224,0.35)' };
function refreshVizColors() {
  const cs = getComputedStyle(document.documentElement);
  vizColors.c1 = cs.getPropertyValue('--accent-2').trim() || '#4fb8cc';
  vizColors.c2 = cs.getPropertyValue('--accent').trim() || '#7c6ce0';
  vizColors.idle = vizColors.c2 + '59';
}
refreshVizColors();

let idlePhase = 0;
function drawIdle(w, h) {
  idlePhase += 0.03;
  const dpr = window.devicePixelRatio || 1;
  cctx.strokeStyle = vizColors.idle;
  cctx.lineWidth = 1.5 * dpr;
  cctx.beginPath();
  for (let x = 0; x <= w; x += 4 * dpr) {
    const y = h/2 + Math.sin(x*0.012/dpr + idlePhase)*h*0.14*Math.sin(idlePhase*0.6);
    x === 0 ? cctx.moveTo(x, y) : cctx.lineTo(x, y);
  }
  cctx.stroke();
}
function draw() {
  requestAnimationFrame(draw);
  if (!resizeCanvas()) return;
  const w = canvas.width, h = canvas.height;
  cctx.clearRect(0, 0, w, h);
  if (!analyser || audio.paused) { drawIdle(w, h); return; }
  analyser.getByteFrequencyData(freqData);
  const bars = 48, step = Math.floor(freqData.length / bars),
        slot = w / bars, gap = slot * 0.28, barW = slot - gap;
  for (let i = 0; i < bars; i++) {
    let sum = 0;
    for (let j = 0; j < step; j++) sum += freqData[i*step + j];
    const v = sum / step / 255;
    const barH = Math.max(2, v * h * 0.9);
    const grad = cctx.createLinearGradient(0, h, 0, h - barH);
    grad.addColorStop(0, vizColors.c1);
    grad.addColorStop(1, vizColors.c2);
    cctx.fillStyle = grad;
    cctx.globalAlpha = 0.85;
    fillBar(i*slot + gap/2, h - barH, barW, barH, 3);
  }
  cctx.globalAlpha = 1;
}

/* ===== Загрузка файлов ===== */
const dropzone = $('#dropzone'), fileInput = $('#fileInput');

function handleFiles(files) {
  const arr = Array.from(files);
  const videos = arr.filter(f => f.type.startsWith('video/'));
  const audios = arr.filter(f => f.type.startsWith('audio/'));
  if (!videos.length && !audios.length) {
    const strong = dropzone.querySelector('.dz-text strong');
    strong.textContent = 'Неподдерживаемый файл — нужен видео или аудио';
    setTimeout(() => strong.textContent = 'Перетащите видео или аудио сюда', 2500);
    return;
  }
  if (videos.length) { loadVideoFromFile(videos[0]); switchTab('video'); video.play().catch(()=>{}); }
  if (audios.length) {
    const audioAutoplay = !videos.length;
    replaceAudioPlaylist(audios, audioAutoplay);
    if (audioAutoplay) switchTab('audio');
  }
}

dropzone.addEventListener('click', () => fileInput.click());
dropzone.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
fileInput.addEventListener('change', e => { if (e.target.files.length) handleFiles(e.target.files); e.target.value = ''; });

let dragCounter = 0;
document.addEventListener('dragenter', e => { e.preventDefault(); dragCounter++; dropzone.classList.add('dragover'); });
document.addEventListener('dragleave', e => { e.preventDefault(); dragCounter--; if (dragCounter <= 0) { dragCounter = 0; dropzone.classList.remove('dragover'); } });
document.addEventListener('dragover', e => e.preventDefault());
document.addEventListener('drop', e => {
  e.preventDefault(); dragCounter = 0; dropzone.classList.remove('dragover');
  if (e.dataTransfer?.files.length) handleFiles(e.dataTransfer.files);
});

/* ===== Клавиатура ===== */
document.addEventListener('keydown', e => {
  if (e.target.matches?.('input,select,textarea')) return;
  const m = activeTab === 'video' ? video : audio;
  switch (e.code) {
    case 'Space': e.preventDefault(); togglePlay(m); break;
    case 'ArrowLeft': e.preventDefault(); m.currentTime = Math.max(0, m.currentTime - 5); break;
    case 'ArrowRight': e.preventDefault(); m.currentTime = Math.min(m.duration || 0, m.currentTime + 5); break;
    case 'ArrowUp': e.preventDefault(); if (m.muted) m.muted = false; m.volume = Math.min(1, m.volume + 0.05); syncVolumeUI(m); break;
    case 'ArrowDown': e.preventDefault(); m.volume = Math.max(0, m.volume - 0.05); syncVolumeUI(m); break;
    case 'KeyM': m.muted = !m.muted; syncVolumeUI(m); break;
    case 'KeyF': if (activeTab === 'video') $('#videoFs').click(); break;
    case 'KeyL': if (activeTab === 'audio') toggleLoop(); break;
  }
});

/* ===== Инициализация ===== */
[vProgress, vVol, aProgress, aVol].forEach(setRangeFill);
loadDefaultVideo();
loadAudio(0, false);
draw();
karaokeLoop();
})();