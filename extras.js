/* Header extras: ♫ seasonal theme + ambient music (3 tracks, synthesized with WebAudio), ? how-to-use panel. */
(() => {
  const SEASONS = {
    spring: { name: '🌸 Spring', note: 'Soft pad with bird-like chirps', acc: ['#db2777', '#f472b6', '#fff'], accD: ['#f9a8d4', '#f472b6', '#2a0a1a'], root: 196, scale: [0, 2, 4, 7, 9], chirp: 1 },
    autumn: { name: '🍂 Autumn rain', note: 'Warm low pad with falling rain', acc: ['#c2410c', '#f97316', '#fff'], accD: ['#fdba74', '#f97316', '#2a1205'], root: 130.8, scale: [0, 3, 5, 7, 10], rain: 1 },
    winter: { name: '❄ Winter', note: 'Sparse bell chimes over soft wind', acc: ['#2563eb', '#60a5fa', '#fff'], accD: ['#93c5fd', '#60a5fa', '#06142e'], root: 261.6, scale: [0, 2, 7, 9, 12], wind: 1, bell: 1 },
  };
  let cur = localStorage.getItem('emu.season') || '', ctx, master, timers = [], nodes = [], vol = +(localStorage.getItem('emu.vol') || 0.5);

  function paint() {
    const r = document.documentElement.style, s = SEASONS[cur];
    ['--accent', '--accent2', '--accent-fg'].forEach(k => r.removeProperty(k));
    if (!s) return;
    const dark = document.documentElement.dataset.theme === 'dark', a = dark ? s.accD : s.acc;
    r.setProperty('--accent', a[0]); r.setProperty('--accent2', a[1]); r.setProperty('--accent-fg', a[2]);
  }
  function stopAudio() {
    timers.forEach(clearInterval); timers = [];
    nodes.forEach(n => { try { n.stop ? n.stop() : n.disconnect(); } catch (e) {} }); nodes = [];
  }
  const noise = (secs = 2) => { const b = ctx.createBuffer(1, ctx.sampleRate * secs, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; return s; };
  function tone(f, t, dur, type, gain, dest) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + Math.min(0.8, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + dur + 0.1);
  }
  function play() {
    stopAudio(); const s = SEASONS[cur]; if (!s) return;
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume();
    master = master || ctx.createGain(); master.gain.value = vol * 0.5; master.connect(ctx.destination);
    const hz = i => s.root * Math.pow(2, s.scale[i % s.scale.length] / 12) * (1 + Math.floor(i / s.scale.length));
    const pad = () => { const t = ctx.currentTime, n = [0, 2, 4].map(k => hz(k + Math.floor(Math.random() * 3))); n.forEach(f => tone(f / 2, t, 7, 'sine', 0.12)); };
    pad(); timers.push(setInterval(pad, 5500));
    if (s.chirp) timers.push(setInterval(() => { if (Math.random() < .6) { const t = ctx.currentTime, f = hz(5 + Math.floor(Math.random() * 5)) * 2; tone(f, t, .25, 'sine', .05); tone(f * 1.2, t + .12, .2, 'sine', .04); } }, 1800));
    if (s.bell) timers.push(setInterval(() => { if (Math.random() < .7) { const t = ctx.currentTime, f = hz(3 + Math.floor(Math.random() * 6)) * 2; tone(f, t, 4, 'sine', .09); tone(f * 2.76, t, 1.5, 'sine', .02); } }, 2600));
    const filt = (type, f, g) => { const n = noise(), b = ctx.createBiquadFilter(), v = ctx.createGain(); b.type = type; b.frequency.value = f; v.gain.value = g; n.connect(b); b.connect(v); v.connect(master); n.start(); nodes.push(n); };
    if (s.rain) filt('highpass', 2500, 0.05);
    if (s.wind) filt('lowpass', 500, 0.07);
  }
  function setSeason(k) { cur = k; localStorage.setItem('emu.season', k); paint(); if (k) { try { play(); } catch (e) {} } else stopAudio(); refresh(); }

  /* dialogs */
  const dlg = document.createElement('dialog'); dlg.id = 'xdlg'; document.body.appendChild(dlg);
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  const open = html => { dlg.innerHTML = html + '<div style="padding:0 18px 16px;text-align:right"><button class="btn" data-x="close">Close</button></div>'; if (!dlg.open) dlg.showModal(); };
  function musicHtml() {
    return `<div style="padding:18px 18px 8px"><h3 style="margin:0 0 4px">♫ Seasonal theme &amp; ambience</h3><p class="muted" style="margin:0 0 12px">Pick a season to change the accent colours and play a calm generated soundtrack.</p>
    ${Object.entries(SEASONS).map(([k, s]) => `<button class="btn ${cur === k ? 'pri' : ''}" data-x="season" data-k="${k}" style="display:block;width:100%;text-align:left;margin-bottom:8px"><b>${s.name}</b> <span style="opacity:.8;font-size:12px">— ${s.note}</span></button>`).join('')}
    <button class="btn" data-x="season" data-k="" style="display:block;width:100%;text-align:left;margin-bottom:12px">⏹ Off (default theme, silence)</button>
    <label class="f"><span>Volume</span><input type="range" min="0" max="1" step="0.05" value="${vol}" data-x="vol"></label></div>`;
  }
  const helpHtml = () => `<div style="padding:18px 18px 8px"><h3 style="margin:0 0 8px">? How to use</h3>
    <ol style="margin:0 0 10px;padding-left:20px;line-height:1.7">
    <li><b>Pick a device</b> on the home page (firewall, switch, modem…) and press power.</li>
    <li><b>Log in</b> with the default credentials shown on the login screen.</li>
    <li><b>Configure</b> through the web GUI pages or the CLI terminal. Changes show in <i>Footprints</i> (eye icon).</li>
    <li><b>Virtual Network / Server Room</b>: drag devices, connect cables, run DHCP, test pings.</li>
    <li><b>Labs</b>: follow the floating step panel; steps tick automatically. Use Hint or Skip if stuck.</li>
    <li><b>Ask AI</b>: optional helper (needs the local AI bridge).</li></ol>
    <p class="muted" style="margin:0"><b>Quick info:</b> ☀/☾ toggles dark mode · progress saves in your browser · it's an unofficial training tool, specs are approximate.</p></div>`;
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-x],[data-xo]'); if (!b) return;
    if (b.dataset.xo === 'music') open(musicHtml());
    else if (b.dataset.xo === 'help') open(helpHtml());
    else if (b.dataset.x === 'close') dlg.close();
    else if (b.dataset.x === 'season') { setSeason(b.dataset.k); open(musicHtml()); }
  });
  document.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.x === 'vol') { vol = +e.target.value; localStorage.setItem('emu.vol', vol); if (master) master.gain.value = vol * 0.5; } });

  /* buttons: inside header.top when present, otherwise floating top-right */
  const BTNS = `<button class="btn sm xbtn" data-xo="music" title="Seasonal theme &amp; ambient music" aria-label="Music">♫</button><button class="btn sm xbtn" data-xo="help" title="How to use / quick info" aria-label="Help">?</button>`;
  function refresh() {
    const top = document.querySelector('header.top') || document.querySelector('.labbar'), fl = document.getElementById('xfloat');
    document.querySelectorAll('.xwrap').forEach(w => { if (w.parentNode !== top && w.id !== 'xfloat') w.remove(); });
    if (top) {
      if (fl) fl.style.display = 'none';
      if (!top.querySelector('.xwrap')) { const w = document.createElement('span'); w.className = 'xwrap'; w.innerHTML = BTNS; if (top.classList.contains('labbar')) top.appendChild(w); else { const grow = top.querySelector('.grow'); grow ? grow.after(w) : top.prepend(w); } }
    } else {
      let f = fl; if (!f) { f = document.createElement('div'); f.id = 'xfloat'; f.className = 'xwrap'; f.innerHTML = BTNS; document.body.appendChild(f); }
      f.style.display = '';
    }
    document.querySelectorAll('[data-xo=music]').forEach(b => b.classList.toggle('pri', !!cur));
  }
  let pend; new MutationObserver(() => { cancelAnimationFrame(pend); pend = requestAnimationFrame(() => { refresh(); paint(); }); }).observe(document.getElementById('app'), { childList: true, subtree: true });
  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const st = document.createElement('style');
  st.textContent = '.xwrap{display:inline-flex;gap:6px;margin-right:4px}#xfloat{position:fixed;top:8px;right:8px;z-index:50}.xbtn{min-width:30px;font-weight:700}#xdlg{width:min(460px,94vw)}';
  document.head.appendChild(st);
  paint(); refresh();
  /* browsers block autoplay: resume the saved season's music on first interaction */
  if (cur) { const go = () => { try { play(); } catch (e) {} }; document.addEventListener('pointerdown', go, { once: true }); }
})();
