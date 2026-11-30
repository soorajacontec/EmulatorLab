'use strict';
/* FW Emulator Lab - unofficial training emulator. Not affiliated with any firewall vendor. */

// ---------- vendor registry ----------
// Each brand lives in vendors/<brand>.js and calls registerVendor() with its models,
// default config, menu, labels and CLI. See vendors/fortinet.js for the full shape.
const seq = (p, a, b) => Array.from({ length: b - a + 1 }, (_, i) => p + (a + i));
const MODELS = {}, VENDORS = {};
function registerVendor(key, def) {
  VENDORS[key] = def;
  Object.entries(def.models).forEach(([id, m]) => { MODELS[id] = Object.assign({ v: key }, m); });
}
const V = () => VENDORS[(MODELS[S && S.model] || {}).v] || Object.values(VENDORS)[0];
const zoned = () => !!V().zones;
const actLabel = a => a === 'accept' ? V().allow : (V().deny || a);


// ---------- helpers ----------
const $ = (s, e = document) => e.querySelector(s);
const $$ = (s, e = document) => [...e.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY = 'fwemu.v1';
let S = null; try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { }
S = S || { model: null };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
const ip2n = ip => { const p = String(ip).trim().split('.'); if (p.length !== 4 || p.some(x => !/^\d+$/.test(x) || +x > 255)) return null; return ((+p[0] << 24) | (+p[1] << 16) | (+p[2] << 8) | +p[3]) >>> 0; };
const n2ip = n => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
const maskPrefix = m => { const n = ip2n(m); if (n === null) return null; let c = 0; for (let i = 31; i >= 0; i--) { if ((n >>> i) & 1) c++; else break; } return c; };
const prefixMask = p => n2ip(p === 0 ? 0 : (0xFFFFFFFF << (32 - p)) >>> 0);
const inNet = (ip, net, p) => { const a = ip2n(ip), b = ip2n(net); if (a === null || b === null) return false; if (p === 0) return true; const m = (0xFFFFFFFF << (32 - p)) >>> 0; return (a & m) === (b & m); };
const cidrOf = o => o.ip && o.ip !== '0.0.0.0' ? `${o.ip}/${maskPrefix(o.mask)}` : '0.0.0.0/0';
const ago = t => { const s = Math.floor((Date.now() - t) / 1000); const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return `${d} days ${h} hours ${m} minutes`; };
const rnd = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const pick = a => a[rnd(0, a.length - 1)];
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2200); };
const ts = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

// ---------- default config ----------
const defaultConfig = id => VENDORS[MODELS[id].v].defaultConfig(id);
const zoneOf = n => (S.cfg.interfaces.find(i => i.name === n) || {}).zone || '';
const zoneList = () => [...new Set(S.cfg.interfaces.map(i => i.zone).filter(Boolean))];
// Powered-off devices keep their config per model, so power on resumes it (resume = true).
const DEV_KEY = id => 'fwemu.dev.' + id;
const parked = id => { try { return JSON.parse(localStorage.getItem(DEV_KEY(id))); } catch (e) { return null; } };
function powerOn(id, resume) {
  const p = resume ? parked(id) : null;
  if (!resume) localStorage.removeItem(DEV_KEY(id));
  S = { model: id, cfg: p && p.cfg ? p.cfg : defaultConfig(id), logs: p && p.logs ? p.logs : [], boot: Date.now(), flow: { cpu: Array.from({length:40},()=>rnd(12,30)), mem: Array.from({length:40},()=>rnd(33,40)), ses: Array.from({length:40},()=>rnd(30,60)), bw: Array.from({length:40},()=>rnd(5,30)) } };
  addLog('event', 'system', `System ${p ? 'powered on' : 'started'} (${MODELS[id].name})`); save();
}
function powerOff() {
  addLog('event', 'system', 'System powered off'); try { localStorage.setItem(DEV_KEY(S.model), JSON.stringify({ cfg: S.cfg, logs: S.logs })); } catch (e) { }
  authed = false; sessionStorage.removeItem('fwemu.auth'); S = { model: null }; save(); render();
}
const PWR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="arc" d="M7.05 6.05a8 8 0 1 0 9.9 0"/><path class="bar" d="M12 2.5v9"/></svg>';
function addLog(type, sub, msg, extra = {}) { S.logs.unshift(Object.assign({ t: ts(), type, sub, msg }, extra)); if (S.logs.length > 300) S.logs.length = 300; }

// ---------- routing / policy engine ----------
function routeLookup(dst) {
  for (const i of S.cfg.interfaces) if (i.link && i.status === 'up' && i.ip !== '0.0.0.0' && inNet(dst, i.ip, maskPrefix(i.mask))) return { dev: i.name, gw: null, type: 'connected' };
  let best = null;
  for (const r of S.cfg.routes) {
    if (r.status !== 'enable') continue;
    const [n, p] = r.dst.split('/'); if (!inNet(dst, n, +p)) continue;
    const dv = S.cfg.interfaces.find(i => i.name === r.dev); if (!dv || !dv.link || dv.status !== 'up') continue;
    if (!best || +p > best.p || (+p === best.p && r.distance < best.r.distance)) best = { p: +p, r };
  }
  return best ? { dev: best.r.dev, gw: best.r.gw, type: 'static' } : null;
}
function ingressFor(src) {
  for (const i of S.cfg.interfaces) if (i.ip !== '0.0.0.0' && inNet(src, i.ip, maskPrefix(i.mask))) return i.name;
  const r = routeLookup(src); return r ? r.dev : null;
}
function addrMatch(names, ip, depth = 0) {
  return depth < 8 && names.some(n => {
    const a = S.cfg.addresses.find(x => x.name === n);
    if (a && a.type === 'group') return addrMatch(a.value.split(' ').filter(Boolean), ip, depth + 1);
    if (!a) { if (!validCidr(n)) return false; const [b, p] = n.split('/'); return inNet(ip, b, p === undefined ? 32 : +p); } // literal a.b.c.d[/len]
    if (a.type === 'ipmask') { const [b, p] = a.value.split('/'); return inNet(ip, b, p === undefined ? 32 : +p); }
    if (a.type === 'iprange') { const [x, y] = a.value.split('-'); const v = ip2n(ip); return v >= ip2n(x) && v <= ip2n(y); }
    return false; // fqdn cannot be resolved offline
  });
}
function svcMatch(names, proto, port, depth = 0) {
  return depth < 8 && names.some(n => {
    let s = S.cfg.services.find(x => x.name === n);
    if (s && s.proto === 'group') return svcMatch(s.members || [], proto, port, depth + 1);
    if (!s) { const m = /^(tcp|udp|icmp)(?:\/([\d,-]+))?$/.exec(n); if (!m) return false; s = { proto: m[1], port: m[2] || '1-65535' }; } // literal proto[/ports]
    if (s.proto === 'any') return true;
    const ports = s.proto === proto ? s.port : (proto === 'udp' && s.udpPort) ? s.udpPort : null; // a TCP service may also carry UDP ports
    if (ports === null) return false;
    if (proto === 'icmp') return true;
    return String(ports).split(/[,\s]+/).filter(Boolean).some(r => { const [a, b] = r.split(':')[0].split('-').map(Number); return b ? port >= a && port <= b : port === a; }); // "dst[:src]" ranges
  });
}
function matchPolicy(from, to, f) {
  return S.cfg.policies.find(p => p.status === 'enable'
    && (p.srcintf.includes('any') || p.srcintf.includes(from)) && (p.dstintf.includes('any') || p.dstintf.includes(to))
    && addrMatch(p.srcaddr, f.src) && addrMatch(p.dstaddr, f.dst) && svcMatch(p.service, f.proto, f.port)) || null;
}
function evalFlow(f) {
  const ing = f.srcintf || ingressFor(f.src), rt = routeLookup(f.dst);
  const res = { ingress: ing, egress: rt ? rt.dev : null, route: rt, policy: null, action: 'deny', reason: '' };
  if (!ing) { res.reason = 'no ingress interface for source'; return res; }
  if (!rt) { res.reason = 'no route to destination'; return res; }
  const pan = zoned(), vd = V(), from = pan ? zoneOf(ing) : ing, to = pan ? zoneOf(rt.dev) : rt.dev;
  if (pan) { res.fromZone = from; res.toZone = to; if (!from || !to) { res.reason = `interface ${!from ? ing : rt.dev} has no zone assigned`; return res; } }
  const p = matchPolicy(from, to, f);
  if (p) { res.policy = p; res.action = p.action; res.reason = vd.namedRules ? `matched rule "${p.name}"` : `matched policy ${p.id}`; return res; }
  if (vd.fallback) return Object.assign(res, vd.fallback(from, to, ing, rt.dev));
  if (vd.intrazone && from === to) { res.action = 'accept'; res.reason = vd.intrazone.reason; res.ref = vd.intrazone.ref; return res; }
  res.reason = vd.defaultDeny.reason; res.ref = vd.defaultDeny.ref; return res;
}
function runFlow(f, silent) {
  const r = evalFlow(f);
  const bytes = rnd(400, 90000);
  if (r.policy) { r.policy.hits++; r.policy.bytes += bytes; }
  if (!silent || r.policy || Math.random() < .3) {
    const pol = r.policy;
    if (V().onFlow) V().onFlow(f, r);
    if (!pol || pol.log !== 'disable') addLog('traffic', 'forward', `${f.src} -> ${f.dst}:${f.port || '-'} ${f.proto}`, { action: r.action === 'accept' ? 'accept' : 'deny', policy: pol ? (V().namedRules ? pol.name : pol.id) : r.ref, srcintf: r.fromZone || r.ingress, dstintf: r.toZone || r.egress, svc: f.svc || f.proto, bytes });
  }
  return r;
}
function simulateTick() {
  if (!S.model || !S.cfg) return;
  const lan = S.cfg.interfaces.find(i => i.name === MODELS[S.model].lan && i.ip !== '0.0.0.0') || S.cfg.interfaces.find(i => i.role === 'lan' && i.ip !== '0.0.0.0');
  const svcs = [['tcp', 443, 'HTTPS'], ['tcp', 80, 'HTTP'], ['udp', 53, 'DNS'], ['icmp', 0, 'PING'], ['tcp', 22, 'SSH'], ['tcp', 3389, 'RDP']];
  const [proto, port, svc] = pick(svcs);
  const src = lan ? n2ip((ip2n(lan.ip) & 0xFFFFFF00) + rnd(10, 200)) : '192.168.1.50';
  runFlow({ src, dst: pick(['8.8.8.8', '1.1.1.1', '142.250.74.46', '151.101.1.69', '10.10.10.10', '172.16.4.4']), proto, port, svc }, true);
  const f = S.flow, push = (a, v, max = 40) => { a.push(v); if (a.length > max) a.shift(); };
  const last = x => x[x.length - 1];
  push(f.cpu, Math.max(3, Math.min(95, last(f.cpu) + rnd(-6, 6)))); push(f.mem, Math.max(20, Math.min(90, last(f.mem) + rnd(-2, 2))));
  push(f.ses, Math.max(5, last(f.ses) + rnd(-8, 9))); push(f.bw, Math.max(1, Math.min(100, last(f.bw) + rnd(-9, 9))));
  S.cfg.interfaces.forEach(i => { if (i.link && i.status === 'up') { i.rx += rnd(1e3, 9e4); i.tx += rnd(1e3, 9e4); } });
  save();
}

// ---------- UI state ----------
const navCollapsed = new Set();
let page = 'dashboard', navOpen = false, authed = sessionStorage.getItem('fwemu.auth') === '1', selModel = null, booting = false;
const app = $('#app');
const theme = () => document.documentElement.dataset.theme;
function setTheme(t) { document.documentElement.dataset.theme = t; localStorage.setItem('fwemu.theme', t); document.querySelector('meta[name=theme-color]').content = t === 'dark' ? '#0b1220' : '#0f766e'; }
setTheme(localStorage.getItem('fwemu.theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

const BASE_TITLES = { dashboard: 'Dashboard', interfaces: 'Interfaces', routes: 'Static Routes', policies: 'Firewall Policy', addresses: 'Addresses', services: 'Services', tester: 'Policy Tester', vpn: 'IPsec Tunnels', users: 'Users', settings: 'System Settings', logs: 'Logs', cli: 'CLI Console', zones: 'Zones' };
const NAV = () => V().nav;
const TITLES = () => Object.assign({}, BASE_TITLES, V().titles);

// Vendor modules may replace or add pages (V().pages / V().after), add header items (V().topbar),
// mount extra shell UI (V().shellExtra) and handle their own data-act clicks (V().onAct).
const pagesFor = () => Object.assign({}, PAGES, V().pages || {});
const aftersFor = () => Object.assign({}, AFTER, V().after || {});
function render() {
  document.body.dataset.vendor = S.model && MODELS[S.model] ? MODELS[S.model].v : '';
  document.body.dataset.authed = S.model && authed && !booting ? '1' : '';
  if (!S.model) return renderSelect();
  if (booting) return;
  if (!authed) return renderLogin();
  const m = MODELS[S.model];
  if (!pagesFor()[page] || (page === 'zones' && !zoned())) page = 'dashboard';
  app.innerHTML = `<div class="shell ${navOpen ? 'open' : ''}">
  <div class="scrim" data-act="nav"></div>
  <aside class="side"><div class="brand"><img src="icon.svg" alt=""><div>FW Emulator<br><span style="font-weight:400;font-size:11px;opacity:.7">${esc(m.name)}</span></div></div>
  <nav class="nav">${NAV().map(([g, items]) => `<div class="nav-grp${navCollapsed.has(g) && !items.some(([k]) => k === page) ? ' collapsed' : ''}"><div class="nav-g" data-act="navg" data-g="${esc(g)}">${g}</div>${items.map(([k, ic, l]) => `<a data-act="go" data-p="${k}" class="${page === k ? 'act' : ''}"><span style="width:18px;text-align:center">${ic}</span>${l}</a>`).join('')}</div>`).join('')}</nav></aside>
  <section class="main"><header class="top"><button class="btn burger" data-act="nav" aria-label="Menu">☰</button><span class="hn">${esc(S.cfg.hostname)}</span><span class="muted hide-m">· ${esc(TITLES()[page])}</span><span class="grow"></span>${V().topbar ? V().topbar() : ''}
  <button class="btn sm" data-act="theme" title="Toggle dark / light">${theme() === 'dark' ? '☀ Light' : '☾ Dark'}</button><button class="btn sm" data-act="logout">Logout</button><button class="pwr on" data-act="pwroff" title="Power off ${esc(m.name)}" aria-label="Power off ${esc(m.name)}">${PWR_SVG}</button></header>
  <main class="page" id="page"></main></section>${V().shellExtra ? V().shellExtra() : ''}</div>`;
  renderPage();
}
function renderPage() {
  const el = $('#page'); if (!el) return;
  const P = pagesFor(), A = aftersFor();
  const first = !el.querySelector('#devwrap');
  el.innerHTML = P[page](); if (A[page]) A[page]();
  const dw = $('#devwrap'); if (dw) { if (first && devZoom === 1 && !renderPage.fitted) { renderPage.fitted = true; devFit(); dw.querySelector('svg').setAttribute('width', Math.round(+dw.querySelector('svg').getAttribute('viewBox').split(' ')[2] * devZoom)); $('.devpct').textContent = Math.round(devZoom * 100) + '%'; } dw.scrollLeft = devScroll; }
}

// ---------- model select / boot / login ----------
function renderSelect() {
  app.innerHTML = `<div class="center"><div class="hero"><h1>Firewall Emulator Lab</h1><p class="muted">Press the power button on a platform to boot it. Unofficial training emulator — not affiliated with any vendor. Specs are approximate.</p></div>
  ${Object.entries(VENDORS).map(([vk, vd]) => `<h2 class="vendor-h">${vd.label}</h2><div class="models">${Object.entries(MODELS).filter(([, m]) => m.v === vk).map(([id, m]) => `<div class="mcard" data-id="${id}"><button class="pwr" data-act="pwr" data-id="${id}" title="Power on ${m.name}" aria-label="Power on ${m.name}">${PWR_SVG}</button><h3>${m.name}</h3><div class="muted">${m.cls} · ${m.ports.length} ports${parked(id) ? ' · <span class="saved">saved config</span>' : ''}</div>
  <div class="chassis">${m.ports.slice(0, 24).map(p => `<i class="${m.wan.includes(p) ? 'w' : ''}"></i>`).join('')}</div>
  <div class="spec"><div class="muted">Firewall<b>${m.fw}</b></div><div class="muted">${vd.ipsLabel || 'IPS'}<b>${m.ips}</b></div><div class="muted">IPsec VPN<b>${m.vpn}</b></div><div class="muted">Sessions<b>${m.sess}</b></div></div></div>`).join('')}</div>`).join('')}
  <div class="row" style="margin-top:20px"><button class="btn" data-act="theme">${theme() === 'dark' ? '☀' : '☾'}</button></div></div>`;
}
function doBoot() {
  booting = true; const m = MODELS[S.model];
  const lines = V().bootLines(m);
  app.innerHTML = `<div class="center"><div class="hero"><h1>${esc(m.name)}</h1></div><div class="boot" id="bt"></div></div>`;
  let i = 0; const t = setInterval(() => { $('#bt').textContent += lines[i++] + '\n'; if (i >= lines.length) { clearInterval(t); setTimeout(() => { booting = false; render(); }, 600); } }, 280);
}
function renderLogin() {
  const m = MODELS[S.model];
  app.innerHTML = `<div class="center"><form class="card login" id="lf"><h2 style="margin-bottom:4px">${esc(S.cfg.hostname)}</h2><p class="muted" style="margin:0 0 16px">${esc(m.name)} · emulated admin console</p>
  <label class="f"><span>Username</span><input type="text" name="u" autocomplete="username" autocapitalize="none" value="admin"></label>
  <label class="f"><span>Password</span><input type="password" name="p" autocomplete="current-password" autofocus></label>
  <button class="btn pri" style="width:100%">Login</button><div class="banner">Training emulator · default login <b>${esc(V().defaultLogin || 'admin / admin')}</b></div>
  <div class="row" style="justify-content:center;margin-top:12px"><button type="button" class="btn sm" data-act="theme">${theme() === 'dark' ? '☀ Light' : '☾ Dark'}</button><button type="button" class="btn sm" data-act="chmodel">Change model</button></div></form></div>`;
  $('#lf').onsubmit = e => {
    e.preventDefault(); const f = new FormData(e.target);
    if ([S.cfg.admin, ...(S.cfg.admins || [])].some(a => a.user === f.get('u') && a.pass === f.get('p'))) { authed = true; sessionStorage.setItem('fwemu.auth', '1'); addLog('event', 'user', `Administrator ${f.get('u')} logged in via https`); save(); page = 'dashboard'; render(); }
    else { addLog('event', 'user', `Login failed for ${f.get('u')}`); save(); toast('Invalid username or password'); }
  };
}

// ---------- generic form dialog ----------
function openForm(title, fields, vals, onSave, extra) {
  const dlg = $('#dlg');
  const fh = fields.map(f => {
    const v = vals[f.k];
    if (f.t === 'multi') return `<div class="f"><span class="muted" style="font-size:12px">${f.l}</span><div>${f.o.map(o => `<label class="chk"><input type="checkbox" name="${f.k}" value="${esc(o)}" ${(v || []).includes(o) ? 'checked' : ''}>${esc(o)}</label>`).join('')}</div></div>`;
    if (f.t === 'toggle') return `<label class="chk" style="margin-bottom:12px"><input type="checkbox" name="${f.k}" ${v ? 'checked' : ''}>${f.l}</label><br>`;
    if (f.t === 'select') return `<label class="f"><span>${f.l}</span><select name="${f.k}">${f.o.map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
    return `<label class="f"><span>${f.l}</span><input type="${f.t || 'text'}" name="${f.k}" value="${esc(v ?? '')}" placeholder="${esc(f.ph || '')}" ${f.ro ? 'readonly' : ''}></label>`;
  }).join('');
  dlg.innerHTML = `<form method="dialog"><h3>${esc(title)}</h3>${fh}<div class="row" style="justify-content:flex-end;margin-top:8px"><button type="button" class="btn" value="x">Cancel</button><button class="btn pri" value="ok">OK</button></div></form>`;
  const form = $('form', dlg); $('button[value=x]', dlg).onclick = () => dlg.close();
  form.onsubmit = e => {
    e.preventDefault(); const out = {};
    fields.forEach(f => {
      if (f.t === 'multi') out[f.k] = $$(`[name=${f.k}]:checked`, form).map(x => x.value);
      else if (f.t === 'toggle') out[f.k] = $(`[name=${f.k}]`, form).checked;
      else out[f.k] = $(`[name=${f.k}]`, form).value.trim();
    });
    const err = onSave(out); if (err) { toast(err); return; } dlg.close(); save(); renderPage();
  };
  dlg.showModal();
}
const confirmDel = (msg, fn) => { if (confirm(msg)) { fn(); save(); renderPage(); } };
const tbl = (head, rows, empty = 'No entries') => `<div class="tbl-wrap"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.join('') : `<tr><td colspan="${head.length}" class="muted">${empty}</td></tr>`}</tbody></table></div>`;
const spark = (a, max = 100) => { const w = 200, h = 56, pts = a.map((v, i) => `${(i / Math.max(1, 39) * w).toFixed(1)},${(h - v / max * (h - 4) - 2).toFixed(1)}`).join(' '); return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="var(--accent2)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`; };
const bytesFmt = n => n > 1e9 ? (n / 1e9).toFixed(2) + ' GB' : n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : n > 1e3 ? (n / 1e3).toFixed(1) + ' kB' : n + ' B';
const ifNames = (extra = []) => [...extra, ...S.cfg.interfaces.map(i => i.name)];


// ---------- animated device view (front panel + live traffic) ----------
let devZoom = 1, devScroll = 0;
// Faceplate colours per hardware family (approximate finishes; no logos).
function devPalette(id) {
  const m = MODELS[id];
  if (m.v === 'pan') return { face: '#25272a', face2: '#3b3e42', top: '#4b4f54', text: '#f2f2f2', sub: '#a9afb5', acc: '#f37021', ear: '#303337' };
  if (m.v === 'sfos') return { face: '#0d192e', face2: '#1c2f52', top: '#25406b', text: '#eaf1fc', sub: '#9fb3d6', acc: '#2f7df6', ear: '#15233d' };
  if (m.v === 'pf') return { face: '#131313', face2: '#272727', top: '#353535', text: '#f1f1f1', sub: '#a3a3a3', acc: '#2c8fd6', ear: '#222' };
  if (m.v === 'asa') return /^ASA55/.test(id) ? { face: '#5f656c', face2: '#959ba1', top: '#b5babf', text: '#ffffff', sub: '#e4e7ea', acc: '#00a0d1', ear: '#757b82' } : { face: '#16181b', face2: '#2b2e32', top: '#3b3e43', text: '#eef0f2', sub: '#9aa2aa', acc: '#00a0d1', ear: '#26292d' };
  return { face: '#1a1c1f', face2: '#2d3035', top: '#3c4046', text: '#eef0f2', sub: '#9aa2aa', acc: '#d63a2f', ear: '#2a2d31' };
}
function deviceView() {
  const m = MODELS[S.model], c = S.cfg, vm = m.cls === 'Virtual Machine', rack = /^1U/.test(m.cls), P = devPalette(S.model);
  const isSmall = i => i.role === 'mgmt' || /^(mgmt|ha|management|console)/i.test(i.name);
  const grp = i => isSmall(i) ? 'MGMT / HA' : i.role === 'wan' ? 'WAN' : (i.role === 'dmz' || /dmz/i.test(i.name)) ? 'DMZ' : 'LAN';
  const lbl = n => { const s = n.replace(/^(internal|port|ethernet\d+\/|Port|GigabitEthernet\d+\/|Ethernet\d+\/|igc|ix|mvneta|vtnet|Management\d+\/)/, ''); return (s && s !== n ? (/^Management/.test(n) ? 'MGMT' : /^ix/.test(n) ? 'X' + s : s) : n).toUpperCase(); };
  const small = c.interfaces.filter(isSmall), main = c.interfaces.filter(i => !isSmall(i));
  const two = rack && main.length > 8, PW = 34, PH = 30, G = 5;
  const EAR = rack ? 24 : 0, TOPS = rack || vm ? 0 : 16, LEFT = vm ? 26 : 300, FL = EAR, FT = TOPS + (vm ? 30 : 0);
  const pos = {}; let x = FL + LEFT, prevG = null;
  small.forEach(i => { pos[i.name] = { x, y: 0 }; x += PW + G; });
  if (small.length) x += 20;
  if (two) main.forEach((i, k) => { pos[i.name] = { x: x + Math.floor(k / 2) * (PW + G), y: k % 2 }; });
  else main.forEach(i => { const g = grp(i); if (prevG && g !== prevG) x += 12; prevG = g; pos[i.name] = { x, y: 0 }; x += PW + G; });
  const portsEnd = two ? x + Math.ceil(main.length / 2) * (PW + G) : x;
  const VENT = rack ? 90 : 0, FR = Math.max(portsEnd + 24 + VENT, FL + (vm ? 420 : 640)), W = FR + EAR;
  const ROW1 = FT + 46, FH = vm ? 96 : two ? 46 + PH * 2 + 4 + 26 : 46 + PH + 26, FB = FT + FH, H = FB + (rack || vm ? 4 : 8);
  const py = p => ROW1 + p.y * (PH + 4), cx = n => pos[n] ? pos[n].x + PW / 2 : null;
  const active = new Set(); S.logs.filter(l => l.type === 'traffic').slice(0, 12).forEach(l => { active.add(l.srcintf); active.add(l.dstintf); });
  const byRef = r => (c.interfaces.find(i => i.name === r) || c.interfaces.find(i => i.zone === r) || {}).name;
  const T = (x0, y0, s, cls, extra = '') => `<text x="${x0}" y="${y0}" class="${cls}" ${extra}>${s}</text>`;
  // RJ45 jack: metal shield, cavity with latch tab, gold contacts, two corner LEDs. flip = stacked lower row.
  const jack = (X, Y, flip, ledL, ledR, extraCls = '') => {
    const cav = flip ? `<rect x="${X + 3}" y="${Y + 8}" width="${PW - 6}" height="${PH - 11}" rx="1" fill="#050607"/><rect x="${X + PW / 2 - 6}" y="${Y + 2}" width="12" height="8" fill="#050607"/>` : `<rect x="${X + 3}" y="${Y + 3}" width="${PW - 6}" height="${PH - 11}" rx="1" fill="#050607"/><rect x="${X + PW / 2 - 6}" y="${Y + PH - 10}" width="12" height="8" fill="#050607"/>`;
    const pinY = flip ? Y + PH - 9 : Y + 4;
    const pins = Array.from({ length: 8 }, (_, k) => `<rect x="${X + 7 + k * 2.75}" y="${pinY}" width="1.3" height="5" fill="#c9a24a"/>`).join('');
    const ly = flip ? Y + 2.5 : Y + PH - 6.5;
    return `<rect x="${X}" y="${Y}" width="${PW}" height="${PH}" rx="1.5" fill="url(#dmetal)" stroke="#2c3035" stroke-width=".8" class="${extraCls}"/>${cav}${pins}
      <rect x="${X + 2.5}" y="${ly}" width="6" height="4" rx=".8" class="led ${ledL}"/><rect x="${X + PW - 8.5}" y="${ly}" width="6" height="4" rx=".8" class="led ${ledR}" style="animation-delay:${(Math.random() * .45).toFixed(2)}s"/>`;
  };
  const port = i => {
    const p = pos[i.name], X = p.x, Y = py(p), up = i.link && i.status === 'up', act = up && (active.has(i.name) || active.has(i.zone)), flip = p.y === 1;
    const ty = flip ? Y + PH + 12 : Y - 5;
    return `<g class="dport"><title>${esc(i.name)}${i.alias ? ' (' + esc(i.alias) + ')' : ''} · ${up ? 'link up' : 'link down'} · ${i.ip}</title>${jack(X, Y, flip, up ? 'led-link' : '', act ? 'led-act' : '')}
      ${T(X + PW / 2, ty, esc(lbl(i.name)), 'dsilk', `fill="${P.text}" text-anchor="middle"`)}</g>`;
  };
  // silkscreen group brackets over the top row
  const runs = []; c.interfaces.filter(i => pos[i.name] && !pos[i.name].y).sort((a, b) => pos[a.name].x - pos[b.name].x).forEach(i => { const g = grp(i), r = runs[runs.length - 1]; if (r && r[0] === g) r[1].push(pos[i.name].x); else runs.push([g, [pos[i.name].x]]); });
  const brackets = vm ? '' : runs.map(([g, xs]) => { const a = Math.min(...xs), b = Math.max(...xs) + PW, y = ROW1 - 17; return `<path d="M${a} ${y + 4}V${y}H${b}V${y + 4}" fill="none" stroke="${P.sub}" stroke-width=".9"/>${T((a + b) / 2, y - 4, g, 'dgrp2', `fill="${P.sub}" text-anchor="middle"`)}`; }).join('');
  const leds = [['POWER', 'led-pwr'], ['STATUS', 'led-stat'], ['ALARM', ''], ['HA', '']].map(([t, cl], k) => { const lx = FL + 26 + k * 52, ly = FB - 22; return `<circle cx="${lx}" cy="${ly}" r="3.4" class="led ${cl}"/><circle cx="${lx - 1}" cy="${ly - 1}" r="1.1" fill="#fff" opacity=".35"/>${T(lx + 7, ly + 3, t, 'dled2', `fill="${P.sub}"`)}`; }).join('');
  const consoleUsb = vm ? '' : (() => { const cx0 = FL + LEFT - 104, cy0 = two ? ROW1 + PH / 2 + 2 : ROW1; return `<g><title>Console port (not emulated)</title>${jack(cx0, cy0, false, '', '', 'dcon')}<rect x="${cx0}" y="${cy0}" width="${PW}" height="${PH}" rx="1.5" fill="none" stroke="#3b82c4" stroke-width="1.6"/>${T(cx0 + PW / 2, cy0 - 5, 'CONSOLE', 'dgrp2', `fill="${P.sub}" text-anchor="middle"`)}</g>
      <g><title>USB port (not emulated)</title><rect x="${cx0 + 52}" y="${cy0 + 8}" width="30" height="13" rx="1.5" fill="url(#dmetal)" stroke="#2c3035" stroke-width=".8"/><rect x="${cx0 + 55}" y="${cy0 + 11}" width="24" height="5" fill="#050607"/><rect x="${cx0 + 55}" y="${cy0 + 16}" width="24" height="2.5" fill="#1c55b5"/>${T(cx0 + 67, cy0 - 5, 'USB', 'dgrp2', `fill="${P.sub}" text-anchor="middle"`)}</g>`; })();
  const brand = vm ? '' : `<rect x="${FL + 14}" y="${FT + 16}" width="3" height="30" rx="1.5" fill="${P.acc}"/>${T(FL + 24, FT + 30, esc(m.name), 'dmodel', `fill="${P.text}"`)}${T(FL + 24, FT + 45, esc(c.hostname), 'dhost', `fill="${P.sub}"`)}`;
  const vents = (x0, y0, cols, rows) => Array.from({ length: cols * rows }, (_, k) => `<rect x="${x0 + (k % cols) * 14}" y="${y0 + Math.floor(k / cols) * 9}" width="10" height="3.5" rx="1.75" fill="#000" opacity=".55"/>`).join('');
  let chassis;
  if (vm) chassis = `<rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="10" fill="url(#dface)" stroke="#4a5058"/>
      <rect x="2" y="2" width="${W - 4}" height="28" rx="10" fill="${P.top}"/><rect x="2" y="20" width="${W - 4}" height="10" fill="${P.top}"/>
      ${[0, 1, 2].map(k => `<circle cx="${18 + k * 14}" cy="16" r="4.5" fill="${['#ef5f57', '#f5bd2f', '#27c840'][k]}"/>`).join('')}
      ${T(66, 20, `${esc(m.name)} — ${esc(c.hostname)}`, 'dhost', `fill="${P.text}"`)}${T(W - 14, 20, `vCPU ${m.cpu} · ${m.ram} GB RAM · ${c.interfaces.length} vNICs`, 'dhost', `fill="${P.sub}" text-anchor="end"`)}
      ${T(FL + LEFT, ROW1 - 8, 'VIRTUAL NICs', 'dgrp2', `fill="${P.sub}"`)}${leds}`;
  else chassis = `<g filter="url(#dshadow)">
      ${TOPS ? `<path d="M${FL + 14} 2H${FR - 14}L${FR} ${TOPS}H${FL}Z" fill="url(#dtop)"/>${Array.from({ length: Math.floor((FR - FL - 80) / 16) }, (_, k) => `<rect x="${FL + 40 + k * 16}" y="7" width="9" height="3" rx="1.5" fill="#000" opacity=".35"/>`).join('')}` : ''}
      <rect x="${FL}" y="${FT}" width="${FR - FL}" height="${FH}" rx="${rack ? 2 : 7}" fill="url(#dface)" stroke="#0c0d0f"/>
      <rect x="${FL + 1}" y="${FT + 1}" width="${FR - FL - 2}" height="2" fill="#fff" opacity=".09"/>
      ${rack ? `${[0, 1].map(s => { const ex = s ? FR : 0; return `<rect x="${ex}" y="${FT}" width="${EAR}" height="${FH}" rx="2" fill="${P.ear}" stroke="#0c0d0f"/><rect x="${ex + 7}" y="${FT + 10}" width="10" height="16" rx="5" fill="#0a0b0c"/><rect x="${ex + 7}" y="${FB - 26}" width="10" height="16" rx="5" fill="#0a0b0c"/>`; }).join('')}
        ${[FL + 8, FR - 8].map(sx => [FT + 8, FB - 8].map(sy => `<circle cx="${sx}" cy="${sy}" r="2.6" fill="#8d949b" stroke="#2a2d31"/><path d="M${sx - 1.6} ${sy}h3.2" stroke="#2a2d31" stroke-width=".8"/>`).join('')).join('')}
        ${vents(FR - VENT + 6, FT + 14, 5, Math.floor((FH - 26) / 9))}` : `<rect x="${FL + 24}" y="${FB}" width="34" height="6" rx="2" fill="#0b0c0d"/><rect x="${FR - 58}" y="${FB}" width="34" height="6" rx="2" fill="#0b0c0d"/>`}
      ${brand}${leds}${consoleUsb}</g>`;
  // traffic: arcs from ingress to egress port under the chassis
  const seen = new Set(), flows = [];
  for (const l of S.logs) { if (l.type !== 'traffic') continue; const a = byRef(l.srcintf), b = byRef(l.dstintf); const k = l.msg; if (!a || seen.has(k)) continue; seen.add(k); flows.push({ l, a, b: b || a }); if (flows.length >= 6) break; }
  const X0 = FL + LEFT;
  const base = H + 2, lane = k => 34 + k * 26, TH = flows.length ? lane(flows.length - 1) + 40 : 60;
  const arcs = flows.map(({ l, a, b }, k) => {
    let xa = cx(a), xb = cx(b); if (xa === xb) { xa -= 8; xb += 8; }
    const L = lane(k) * 4 / 3, ok = l.action === 'accept', d = `M${xa} ${base}C${xa} ${base + L} ${xb} ${base + L} ${xb} ${base}`;
    const half = `M${xa} ${base}C${xa} ${base + L / 2} ${(3 * xa + xb) / 4} ${base + L * 3 / 4} ${(xa + xb) / 2} ${base + L * 3 / 4}`;
    const mx = (xa + xb) / 2, my = base + lane(k), dur = (1.6 + k * .25).toFixed(2);
    return `<g class="dflow ${ok ? 'ok' : 'bad'}"><title>${esc(l.msg)} · ${ok ? 'allowed' : 'denied'} · policy ${esc(String(l.policy))}</title>
      <path d="${d}" class="darc"/>${ok ? '' : `<path d="${half}" class="darc hot"/><text x="${mx}" y="${my + 4}" class="dx">✕</text>`}
      <circle r="4.5" class="dpkt"><animateMotion dur="${dur}s" repeatCount="indefinite" path="${ok ? d : half}"/></circle>
      <circle cx="${ok ? mx : mx}" cy="${ok ? my : my + 16}" r="8" class="dnum"/><text x="${mx}" y="${(ok ? my : my + 16) + 3.5}" class="dnumt">${k + 1}</text></g>`;
  }).join('');
  const LY = base + (flows.length ? lane(flows.length - 1) + 44 : 0);
  const list = flows.map(({ l }, k) => { const ok = l.action === 'accept'; return `<g class="dflow ${ok ? 'ok' : 'bad'}"><circle cx="${X0 > 40 ? 40 : 24}" cy="${LY + k * 20}" r="8" class="dnum"/><text x="${X0 > 40 ? 40 : 24}" y="${LY + k * 20 + 3.5}" class="dnumt">${k + 1}</text><text x="${(X0 > 40 ? 40 : 24) + 16}" y="${LY + k * 20 + 4}" class="dlist"><tspan class="${ok ? 'tok' : 'tbad'}">${ok ? '✔ allow' : '✖ deny '}</tspan>  ${esc(l.msg)}   ${esc(l.srcintf || '')} → ${esc(l.dstintf || '')}   ${ok ? 'policy ' + esc(String(l.policy)) : 'policy ' + esc(String(l.policy))}</text></g>`; }).join('');
  const SH = H + TH + (flows.length ? flows.length * 20 + 10 : 0);
  const svg = `<svg viewBox="-4 -4 ${W + 8} ${SH + 8}" width="${Math.round((W + 8) * devZoom)}" role="img" aria-label="${esc(m.name)} front panel with live traffic"><defs>
    <linearGradient id="dface" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.face2}"/><stop offset=".55" stop-color="${P.face}"/><stop offset="1" stop-color="${P.face}"/></linearGradient>
    <linearGradient id="dtop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.top}" stop-opacity=".55"/><stop offset="1" stop-color="${P.top}"/></linearGradient>
    <linearGradient id="dmetal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3e7ea"/><stop offset=".5" stop-color="#a9b0b6"/><stop offset="1" stop-color="#7d848b"/></linearGradient>
    <filter id="dshadow" x="-5%" y="-10%" width="110%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#000" flood-opacity=".55"/></filter></defs>
    ${chassis}${brackets}${c.interfaces.map(port).join('')}${list}${arcs || `<text x="${W / 2}" y="${H + 34}" class="dflbl" text-anchor="middle">No traffic yet — waiting for flows…</text>`}</svg>`;
  return `<div class="card devcard"><div class="devhead"><h3>Device</h3><span class="muted">${esc(m.name)} · live traffic</span><span class="grow"></span>
    <span class="devlegend"><i class="ok"></i>allowed <i class="bad"></i>denied</span>
    <span class="devzoom" role="group" aria-label="Zoom"><button class="btn sm" data-act="dz" data-z="-" title="Zoom out" aria-label="Zoom out">−</button><span class="devpct">${Math.round(devZoom * 100)}%</span><button class="btn sm" data-act="dz" data-z="+" title="Zoom in" aria-label="Zoom in">+</button><button class="btn sm" data-act="dz" data-z="fit" title="Fit to width">Fit</button></span></div>
    <div class="devwrap" id="devwrap">${svg}</div></div>`;
}
function devFit() { const w = $('#devwrap'), s = w && w.querySelector('svg'); if (!s) return; const vbW = +s.getAttribute('viewBox').split(' ')[2]; devZoom = Math.max(.4, Math.min(1.3, (w.clientWidth - 8) / vbW)); }
document.addEventListener('scroll', e => { if (e.target && e.target.id === 'devwrap') devScroll = e.target.scrollLeft; }, true);

// ---------- pages ----------
const PAGES = {
  dashboard() {
    const m = MODELS[S.model], c = S.cfg, f = S.flow, L = a => a[a.length - 1];
    const topPol = [...c.policies].sort((a, b) => b.hits - a.hits).slice(0, 5);
    return `<h2>Dashboard</h2><div class="grid">
    <div class="card"><h3 style="margin-bottom:10px">System Information</h3><dl class="kv"><dt>Hostname</dt><dd>${esc(c.hostname)}</dd><dt>Model</dt><dd>${m.name}</dd><dt>Serial</dt><dd class="mono">${c.serial}</dd><dt>Firmware</dt><dd>${V().fw}</dd><dt>Mode</dt><dd>${V().mode}</dd><dt>Uptime</dt><dd>${ago(S.boot)}</dd><dt>vCPU / RAM</dt><dd>${m.cpu} cores / ${m.ram} GB</dd><dt>Timezone</dt><dd>${esc(c.timezone)}</dd></dl></div>
    <div class="card"><h3>Resources</h3><div class="row" style="justify-content:space-between;margin-top:8px"><span>CPU</span><b>${L(f.cpu)}%</b></div>${spark(f.cpu)}<div class="row" style="justify-content:space-between"><span>Memory</span><b>${L(f.mem)}%</b></div><div class="meter"><b style="width:${L(f.mem)}%"></b></div><div class="row" style="justify-content:space-between"><span>Sessions</span><b>${L(f.ses)} / ${m.sess}</b></div>${spark(f.ses, Math.max(...f.ses, 60))}</div>
    ${deviceView()}
    <div class="card"><h3 style="margin-bottom:10px">Top ${V().ruleWord}</h3>${tbl(['ID', 'Name', 'Hits'], topPol.map(p => `<tr><td>${p.id}</td><td>${esc(p.name)}</td><td>${p.hits}</td></tr>`))}</div>
    <div class="card"><h3 style="margin-bottom:10px">Recent logs</h3>${tbl(['Time', 'Message'], S.logs.slice(0, 6).map(l => `<tr><td class="mono">${l.t.slice(11)}</td><td style="white-space:normal">${esc(l.msg)}</td></tr>`))}</div></div>`;
  },
  interfaces() {
    const pan = zoned();
    return `<h2>Interfaces</h2>${tbl(['Name', 'Alias', pan ? (V().zoneCol || 'Zone') : 'Role', 'IP / Mask', pan ? 'Mgmt profile' : 'Admin access', 'Link', 'Status', 'RX / TX', ''], S.cfg.interfaces.map(i => `<tr><td><b>${esc(i.name)}</b></td><td>${esc(i.alias)}</td><td>${pan ? (i.zone ? `<span class="tag">${esc(V().zoneTag ? V().zoneTag(i) : i.zone)}</span>` : (i.role === 'mgmt' ? 'management' : '<span class="muted">none</span>')) : i.role}</td><td class="mono">${cidrOf(i)}</td><td>${i.access.join(', ')}</td><td><span class="tag ${i.link ? 'ok' : 'bad'}">${i.link ? 'up' : 'down'}</span></td><td><span class="tag ${i.status === 'up' ? 'ok' : 'warn'}">${i.status}</span></td><td>${bytesFmt(i.rx)} / ${bytesFmt(i.tx)}</td><td><button class="btn sm" data-act="if-edit" data-n="${i.name}">Edit</button></td></tr>`))}`;
  },
  routes() {
    return `<h2>${TITLES().routes}</h2><div class="toolbar"><button class="btn pri" data-act="rt-add">+ ${V().addRoute}</button></div>${tbl([V().namedRoutes ? 'Name' : 'ID', 'Destination', 'Gateway', 'Interface', 'Distance', 'Status', ''], S.cfg.routes.map(r => `<tr><td>${V().namedRoutes ? esc(r.name || 'route' + r.id) : r.id}</td><td class="mono">${r.dst}</td><td class="mono">${r.gw || '-'}</td><td>${r.dev}</td><td>${r.distance}</td><td><span class="tag ${r.status === 'enable' ? 'ok' : 'warn'}">${r.status}</span></td><td><button class="btn sm" data-act="rt-edit" data-id="${r.id}">Edit</button> <button class="btn sm bad" data-act="rt-del" data-id="${r.id}">Delete</button></td></tr>`))}`;
  },
  policies() {
    const tags = a => a.map(x => `<span class="tag">${esc(x)}</span>`).join(' '), v = V(), pan = zoned();
    const implicit = v.implicitRows();
    return `<h2>${v.polTitle}</h2><div class="toolbar"><button class="btn pri" data-act="po-add">+ Create New</button></div>${tbl([v.idCol, 'Name', v.from, v.to, 'Source', 'Destination', 'Service', 'Action', 'NAT', v.secCol, 'Hits', 'Status', ''], S.cfg.policies.map((p, ix) => `<tr><td>${v.namedRules ? ix + 1 : p.id}</td><td>${esc(p.name)}</td><td>${tags(p.srcintf)}</td><td>${tags(p.dstintf)}</td><td>${tags(p.srcaddr)}</td><td>${tags(p.dstaddr)}</td><td>${tags(p.service)}</td><td><span class="tag ${p.action === 'accept' ? 'ok' : 'bad'}">${actLabel(p.action).toUpperCase()}</span></td><td>${p.nat ? 'On' : 'Off'}</td><td>${[p.av && v.secTags[0], p.web && v.secTags[1], p.ips && v.secTags[2]].filter(Boolean).join(' ') || '-'}</td><td>${p.hits} <span class="muted">(${bytesFmt(p.bytes)})</span></td><td><label class="chk"><input type="checkbox" data-act="po-tog" data-id="${p.id}" ${p.status === 'enable' ? 'checked' : ''}></label></td><td><button class="btn sm" data-act="po-up" data-id="${p.id}" ${ix ? '' : 'disabled'}>↑</button> <button class="btn sm" data-act="po-dn" data-id="${p.id}" ${ix < S.cfg.policies.length - 1 ? '' : 'disabled'}>↓</button> <button class="btn sm" data-act="po-edit" data-id="${p.id}">Edit</button> <button class="btn sm bad" data-act="po-del" data-id="${p.id}">Delete</button></td></tr>`).concat(implicit))}`;
  },
  addresses() {
    return `<h2>Addresses</h2><div class="toolbar"><button class="btn pri" data-act="ad-add">+ Create New</button></div>${tbl(['Name', 'Type', 'Value', 'Used by', ''], S.cfg.addresses.map(a => `<tr><td><b>${esc(a.name)}</b></td><td>${a.type}</td><td class="mono">${esc(a.value)}</td><td>${S.cfg.policies.filter(p => p.srcaddr.includes(a.name) || p.dstaddr.includes(a.name)).length}</td><td><button class="btn sm" data-act="ad-edit" data-n="${esc(a.name)}">Edit</button> ${a.name === V().anyAddr ? '' : `<button class="btn sm bad" data-act="ad-del" data-n="${esc(a.name)}">Delete</button>`}</td></tr>`))}`;
  },
  services() {
    return `<h2>Services</h2><div class="toolbar"><button class="btn pri" data-act="sv-add">+ Create New</button></div>${tbl(['Name', 'Protocol', 'Port(s)', ''], S.cfg.services.map(s => `<tr><td><b>${esc(s.name)}</b></td><td>${s.desc || s.proto.toUpperCase()}</td><td>${esc(s.port || '-')}</td><td>${s.builtin || V().builtinSvc.includes(s.name) ? '' : `<button class="btn sm" data-act="sv-edit" data-n="${esc(s.name)}">Edit</button> <button class="btn sm bad" data-act="sv-del" data-n="${esc(s.name)}">Delete</button>`}</td></tr>`))}`;
  },
  zones() {
    const z = zoneList();
    return `<h2>Zones</h2><p class="muted" style="margin-top:0">Zones are assigned on each interface (Network → Interfaces → Edit). Security rules match on zones, not interfaces.</p>${tbl(['Name', 'Type', 'Interfaces', 'Rules using it'], z.map(n => `<tr><td><b>${esc(n)}</b></td><td>layer3</td><td>${S.cfg.interfaces.filter(i => i.zone === n).map(i => `<span class="tag">${esc(i.name)}</span>`).join(' ')}</td><td>${S.cfg.policies.filter(p => p.srcintf.includes(n) || p.dstintf.includes(n)).length}</td></tr>`))}`;
  },
  tester() {
    return `<h2>${TITLES().tester}</h2><div class="grid"><form class="card" id="tf"><p class="muted" style="margin-top:0">Simulates a packet through routing and the policy table, like a flow trace.</p>
    <label class="f"><span>Source IP</span><input type="text" name="src" value="${(() => { const l = S.cfg.interfaces.find(i => i.role === 'lan' && i.ip !== '0.0.0.0'); return l ? n2ip((ip2n(l.ip) & ip2n(l.mask)) + 50) : '192.168.1.50'; })()}"></label><label class="f"><span>Destination IP</span><input type="text" name="dst" value="8.8.8.8"></label>
    <label class="f"><span>Protocol</span><select name="proto"><option>tcp</option><option>udp</option><option>icmp</option></select></label><label class="f"><span>Destination port</span><input type="number" name="port" value="443"></label><button class="btn pri">Trace</button></form>
    <div class="card"><h3 style="margin-bottom:10px">Result</h3><div id="tres" class="mono muted">Run a trace to see the result.</div></div></div>`;
  },
  vpn() {
    return `<h2>IPsec Tunnels</h2><div class="toolbar"><button class="btn pri" data-act="vp-add">+ Create New</button></div>${tbl(['Name', 'Remote gateway', 'Interface', 'Remote subnet', 'Status', ''], S.cfg.vpn.map(v => `<tr><td><b>${esc(v.name)}</b></td><td class="mono">${esc(v.remote)}</td><td>${v.local}</td><td class="mono">${esc(v.subnet)}</td><td><span class="tag ${v.status === 'up' ? 'ok' : 'bad'}">${v.status}</span></td><td><button class="btn sm" data-act="vp-tog" data-n="${esc(v.name)}">${v.status === 'up' ? 'Bring down' : 'Bring up'}</button> <button class="btn sm" data-act="vp-edit" data-n="${esc(v.name)}">Edit</button> <button class="btn sm bad" data-act="vp-del" data-n="${esc(v.name)}">Delete</button></td></tr>`))}`;
  },
  users() {
    return `<h2>${V().users}</h2><div class="toolbar"><button class="btn pri" data-act="us-add">+ Create New</button></div>${tbl(['Name', 'Group', 'Status', ''], S.cfg.users.map(u => `<tr><td><b>${esc(u.name)}</b></td><td>${esc(u.group)}</td><td><span class="tag ${u.status === 'enable' ? 'ok' : 'warn'}">${u.status}</span></td><td><button class="btn sm bad" data-act="us-del" data-n="${esc(u.name)}">Delete</button></td></tr>`))}`;
  },
  settings() {
    const c = S.cfg;
    return `<h2>${V().settings}</h2><div class="grid"><form class="card" id="sf"><h3 style="margin-bottom:12px">Global</h3>
    <label class="f"><span>Hostname</span><input type="text" name="hostname" value="${esc(c.hostname)}"></label><label class="f"><span>Timezone</span><input type="text" name="timezone" value="${esc(c.timezone)}"></label>
    <label class="f"><span>Primary DNS</span><input type="text" name="dns1" value="${esc(c.dns1)}"></label><label class="f"><span>Secondary DNS</span><input type="text" name="dns2" value="${esc(c.dns2)}"></label>
    <label class="f"><span>Admin password (min 4 chars)</span><input type="password" name="pass" placeholder="leave blank to keep"></label><button class="btn pri">Apply</button></form>
    <div class="card"><h3 style="margin-bottom:12px">Platform &amp; configuration</h3><dl class="kv"><dt>Model</dt><dd>${MODELS[S.model].name}</dd><dt>Serial</dt><dd class="mono">${c.serial}</dd></dl>
    <div class="row" style="margin-top:14px"><button class="btn" data-act="cfg-dl">⬇ Backup config</button><label class="btn" style="cursor:pointer">⬆ Restore<input type="file" accept=".json" id="rest" hidden></label><button class="btn" data-act="reboot">Reboot</button><button class="btn bad" data-act="factory">Factory reset</button><button class="btn bad" data-act="chmodel">Change model…</button></div></div></div>`;
  },
  logs() {
    return `<h2>${V().logsTitle}</h2><div class="toolbar"><button class="btn pri" data-act="lg-gen">Generate traffic</button><button class="btn" data-act="lg-clr">Clear</button><select id="lf" style="width:auto"><option value="">All</option><option>traffic</option><option>event</option></select></div>${tbl(['Time', 'Type', 'Action', V().namedRules ? 'Rule' : 'Policy', zoned() ? 'Zones' : 'From → To', 'Message'], S.logs.filter(l => !logFilter || l.type === logFilter).slice(0, 120).map(l => `<tr><td class="mono">${l.t}</td><td>${l.type}</td><td>${l.action ? `<span class="tag ${l.action === 'accept' ? 'ok' : 'bad'}">${actLabel(l.action)}</span>` : ''}</td><td>${l.policy ?? ''}</td><td>${l.srcintf ? `${l.srcintf} → ${l.dstintf || '?'}` : ''}</td><td>${esc(l.msg)}</td></tr>`))}`;
  },
  cli() { return `<h2>CLI Console</h2><div class="term" id="term"></div>`; },
};
let logFilter = '';
const AFTER = {
  tester() {
    $('#tf').onsubmit = e => {
      e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); const out = $('#tres');
      if (ip2n(f.src) === null || ip2n(f.dst) === null) { out.textContent = 'Invalid IP address.'; return; }
      const r = runFlow({ src: f.src, dst: f.dst, proto: f.proto, port: +f.port, svc: f.proto }, false); save();
      const pan = zoned();
      out.className = 'mono'; out.innerHTML = [`ingress:  ${r.ingress || 'none'}${pan && r.ingress ? ` (zone ${esc(r.fromZone || 'none')})` : ''}`, `route:    ${r.route ? `${r.route.type} via ${r.route.gw || 'direct'} dev ${r.route.dev}${pan ? ` (zone ${esc(r.toZone || 'none')})` : ''}` : 'none'}`, V().namedRules ? `rule:     ${r.policy ? '"' + esc(r.policy.name) + '"' : esc(r.reason.split(' ')[0])}` : `policy:   ${r.policy ? r.policy.id + ' (' + esc(r.policy.name) + ')' : (typeof r.ref === 'number' ? r.ref + ' ' : '') + (r.action === 'accept' ? '(implicit permit)' : '(implicit deny)')}`, `nat:      ${r.policy && r.policy.nat ? 'source NAT to ' + (S.cfg.interfaces.find(i => i.name === r.egress) || {}).ip : 'none'}`, `result:   <span class="tag ${r.action === 'accept' ? 'ok' : 'bad'}">${actLabel(r.action).toUpperCase()}</span>`, `reason:   ${esc(r.reason)}`].join('<br>');
    };
  },
  settings() {
    $('#sf').onsubmit = e => {
      e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
      if (!/^[\w.-]{1,40}$/.test(f.hostname)) return toast('Invalid hostname');
      Object.assign(S.cfg, { hostname: f.hostname, timezone: f.timezone, dns1: f.dns1, dns2: f.dns2 });
      if (f.pass) { if (f.pass.length < 4) return toast('Password too short'); S.cfg.admin.pass = f.pass; }
      addLog('event', 'config', 'System settings changed'); save(); toast('Applied'); render();
    };
    $('#rest').onchange = e => {
      const file = e.target.files[0]; if (!file) return; const r = new FileReader();
      r.onload = () => { try { const d = JSON.parse(r.result); if (!d.model || !MODELS[d.model] || !d.cfg || !Array.isArray(d.cfg.interfaces)) throw 0; S = Object.assign({ flow: { cpu: [20], mem: [35], ses: [40], bw: [10] }, logs: [], boot: Date.now() }, d); save(); toast('Config restored'); render(); } catch (x) { toast('Invalid backup file'); } };
      r.readAsText(file);
    };
  },
  logs() { $('#lf').value = logFilter; $('#lf').onchange = e => { logFilter = e.target.value; renderPage(); }; },
  cli() { startCli(); },
};

// ---------- CRUD forms ----------
const validIP = v => ip2n(v) !== null;
const validCidr = v => { const [a, p] = v.split('/'); return validIP(a) && (p === undefined || (/^\d+$/.test(p) && +p <= 32)); };
function editIface(n) {
  const i = S.cfg.interfaces.find(x => x.name === n);
  const zf = zoned() ? (i.role === 'mgmt' ? [] : [{ k: 'zone', l: V().zoneField || 'Security zone (blank = none, new name creates a zone)', ph: zoneList().join(' | ') }, ...(V().ifaceFields || [])]) : [{ k: 'role', l: 'Role', t: 'select', o: ['lan', 'wan', 'dmz', 'undefined'] }];
  openForm('Edit interface ' + n, [{ k: 'alias', l: 'Alias' }, ...zf, { k: 'ip', l: 'IP address' }, { k: 'mask', l: 'Netmask' }, { k: 'access', l: 'Administrative access', t: 'multi', o: ['ping', 'https', 'http', 'ssh', 'telnet', 'snmp'] }, { k: 'status', l: 'Admin status', t: 'select', o: ['up', 'down'] }, { k: 'link', l: 'Cable connected (simulated link)', t: 'toggle' }], i, v => {
    if (!validIP(v.ip) || !validIP(v.mask) || maskPrefix(v.mask) === null) return 'Invalid IP or netmask';
    if (v.zone !== undefined && v.zone && !/^[\w.-]{1,31}$/.test(v.zone)) return 'Invalid zone name';
    Object.assign(i, v); addLog('event', 'config', `Interface ${n} modified`);
  });
}
function editRoute(id) {
  const r = id ? S.cfg.routes.find(x => x.id === +id) : { dst: '0.0.0.0/0', gw: '', dev: S.cfg.interfaces[0].name, distance: 10, status: 'enable' };
  openForm(id ? 'Edit route' : 'New static route', [...(V().namedRoutes ? [{ k: 'name', l: 'Name' }] : []), { k: 'dst', l: 'Destination (CIDR)' }, { k: 'gw', l: 'Gateway' }, { k: 'dev', l: 'Interface', t: 'select', o: ifNames() }, { k: 'distance', l: 'Administrative distance', t: 'number' }, { k: 'status', l: 'Status', t: 'select', o: ['enable', 'disable'] }], r, v => {
    if (V().namedRoutes && !v.name) return 'Name required';
    if (!validCidr(v.dst) || !v.dst.includes('/')) return 'Destination must be CIDR, e.g. 10.0.0.0/8'; if (!validIP(v.gw)) return 'Invalid gateway';
    v.distance = +v.distance || 10; if (id) Object.assign(r, v); else S.cfg.routes.push(Object.assign(v, { id: Math.max(0, ...S.cfg.routes.map(x => x.id)) + 1 }));
  });
}
// object names plus any inline literals (e.g. ASA 'host' ACEs) already on the rule
const withCur = (objs, cur) => [...new Set([...objs.map(o => o.name), ...cur])];
function editPolicy(id) {
  const v0 = V(), pan = zoned(), zo = pan ? ['any', ...zoneList()] : ifNames(['any']);
  const p = id ? S.cfg.policies.find(x => x.id === +id) : { name: '', srcintf: [], dstintf: [], srcaddr: [v0.anyAddr], dstaddr: [v0.anyAddr], service: [v0.anySvc], action: 'accept', nat: false, status: 'enable', log: 'all', av: false, web: false, ips: false, ssl: v0.sslOpts[0], hits: 0, bytes: 0 };
  openForm(id ? `Edit ${v0.namedRules ? 'rule "' + p.name + '"' : 'policy ' + id}` : v0.newRule || (v0.namedRules ? 'New security rule' : 'New policy'), [{ k: 'name', l: 'Name' }, { k: 'srcintf', l: v0.inIf, t: 'multi', o: zo }, ...(v0.ingressOnly ? [] : [{ k: 'dstintf', l: v0.outIf, t: 'multi', o: zo }]), { k: 'srcaddr', l: 'Source', t: 'multi', o: withCur(S.cfg.addresses, p.srcaddr) }, { k: 'dstaddr', l: 'Destination', t: 'multi', o: withCur(S.cfg.addresses, p.dstaddr) }, { k: 'service', l: 'Service', t: 'multi', o: withCur(S.cfg.services, p.service) }, { k: 'action', l: 'Action', t: 'select', o: [v0.allow, v0.deny || 'deny'] }, { k: 'nat', l: v0.nat, t: 'toggle' }, ...(v0.noSecProfiles ? [] : [{ k: 'av', l: v0.av, t: 'toggle' }, { k: 'web', l: v0.web, t: 'toggle' }, { k: 'ips', l: v0.ips, t: 'toggle' }, { k: 'ssl', l: v0.ssl, t: 'select', o: v0.sslOpts }]), { k: 'log', l: pan ? 'Log at session end' : 'Log', t: 'select', o: v0.logOpts }], Object.assign({}, p, { action: actLabel(p.action) }), v => {
    v.action = v.action === v0.allow ? 'accept' : 'deny'; if (v0.ingressOnly) v.dstintf = ['any']; if (!v.name) return 'Name required'; if (v0.namedRules && S.cfg.policies.some(x => x.name === v.name && x !== p)) return 'Rule name must be unique'; if (!v.srcintf.length || !v.dstintf.length || !v.srcaddr.length || !v.dstaddr.length || !v.service.length) return 'Select at least one value in each list';
    if (id) Object.assign(p, v); else { p.id = Math.max(0, ...S.cfg.policies.map(x => x.id)) + 1; S.cfg.policies.push(Object.assign(p, v)); } addLog('event', 'config', `Policy ${p.id} saved`);
  });
}
function editAddr(n) {
  const a = n ? S.cfg.addresses.find(x => x.name === n) : { name: '', type: 'ipmask', value: '' };
  openForm(n ? 'Edit address' : 'New address', [{ k: 'name', l: 'Name', ro: !!n }, { k: 'type', l: 'Type', t: 'select', o: ['ipmask', 'iprange', 'fqdn'] }, { k: 'value', l: 'Value', ph: '10.0.0.0/24 | 10.0.0.1-10.0.0.9 | host.example.com' }], a, v => {
    if (!v.name || !v.value) return 'Name and value required'; if (!n && v.name === V().anyAddr) return `'${v.name}' is reserved`; if (!n && S.cfg.addresses.some(x => x.name === v.name)) return 'Name already exists';
    if (v.type === 'ipmask' && !validCidr(v.value)) return 'Invalid subnet'; if (v.type === 'iprange' && !(v.value.split('-').length === 2 && v.value.split('-').every(validIP))) return 'Invalid range';
    if (n) Object.assign(a, v); else S.cfg.addresses.push(v);
  });
}
function editSvc(n) {
  const s = n ? S.cfg.services.find(x => x.name === n) : { name: '', proto: 'tcp', port: '' };
  openForm(n ? 'Edit service' : 'New service', [{ k: 'name', l: 'Name', ro: !!n }, { k: 'proto', l: 'Protocol', t: 'select', o: ['tcp', 'udp', 'icmp'] }, { k: 'port', l: 'Port(s)', ph: '8080 or 8000-8100 or 80,443' }], s, v => {
    if (!v.name) return 'Name required'; if (!n && S.cfg.services.some(x => x.name === v.name)) return 'Name already exists'; if (v.proto !== 'icmp' && !/^[\d,\s-]+$/.test(v.port)) return 'Invalid port list';
    if (n) Object.assign(s, v); else S.cfg.services.push(v);
  });
}
function editVpn(n) {
  const v0 = n ? S.cfg.vpn.find(x => x.name === n) : { name: '', remote: '', local: MODELS[S.model].wan[0], psk: '', subnet: '', status: 'down' };
  openForm(n ? 'Edit tunnel' : 'New IPsec tunnel', [{ k: 'name', l: 'Name', ro: !!n }, { k: 'remote', l: 'Remote gateway' }, { k: 'local', l: 'Local interface', t: 'select', o: ifNames() }, { k: 'psk', l: 'Pre-shared key', t: 'password' }, { k: 'subnet', l: 'Remote subnet (CIDR)' }], v0, v => {
    if (!v.name || !validIP(v.remote) || !validCidr(v.subnet) || !v.psk) return 'Name, valid gateway, subnet and PSK required'; if (!n && S.cfg.vpn.some(x => x.name === v.name)) return 'Name already exists';
    if (n) Object.assign(v0, v); else S.cfg.vpn.push(Object.assign(v0, v));
  });
}

// ---------- events ----------
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t || t.tagName === 'INPUT') return; const a = t.dataset.act, d = t.dataset;
  const pol = () => S.cfg.policies.find(p => p.id === +d.id);
  switch (a) {
    case 'nav': navOpen = !navOpen; $('.shell')?.classList.toggle('open', navOpen); break;
    case 'go': page = d.p; navOpen = false; render(); break;
    case 'navg': navCollapsed.has(d.g) ? navCollapsed.delete(d.g) : navCollapsed.add(d.g); t.parentElement.classList.toggle('collapsed'); break;
    case 'theme': setTheme(theme() === 'dark' ? 'light' : 'dark'); render(); break;
    case 'logout': authed = false; sessionStorage.removeItem('fwemu.auth'); render(); break;
    case 'sel': selModel = d.id; renderSelect(); break;
    case 'pwr': { if (t.classList.contains('on')) break; t.classList.add('on'); t.closest('.mcard').classList.add('booting'); const id = d.id; setTimeout(() => { powerOn(id, true); doBoot(); }, 750); break; }
    case 'dz': { if (d.z === 'fit') devFit(); else devZoom = Math.max(.4, Math.min(3, +(devZoom * (d.z === '+' ? 1.25 : .8)).toFixed(2))); renderPage(); break; }
    case 'pwroff': if (confirm(`Power off ${MODELS[S.model].name}? Its configuration is kept and restored at next power on.`)) { t.classList.remove('on'); t.classList.add('off'); setTimeout(powerOff, 650); } break;
    case 'chmodel': if (confirm('Change model? This erases the current configuration.')) { authed = false; sessionStorage.removeItem('fwemu.auth'); selModel = null; S = { model: null }; save(); render(); } break;
    case 'factory': if (confirm('Factory reset? All configuration will be erased.')) { powerOn(S.model); authed = false; sessionStorage.removeItem('fwemu.auth'); render(); } break;
    case 'reboot': if (confirm('Reboot the emulated device?')) { authed = false; sessionStorage.removeItem('fwemu.auth'); S.boot = Date.now(); addLog('event', 'system', 'System rebooted'); save(); doBoot(); } break;
    case 'cfg-dl': { const b = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }); const l = document.createElement('a'); l.href = URL.createObjectURL(b); l.download = `${S.cfg.hostname}-backup.json`; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 1000); break; }
    case 'if-edit': editIface(d.n); break;
    case 'rt-add': editRoute(); break; case 'rt-edit': editRoute(d.id); break;
    case 'rt-del': confirmDel('Delete route?', () => S.cfg.routes = S.cfg.routes.filter(r => r.id !== +d.id)); break;
    case 'po-add': editPolicy(); break; case 'po-edit': editPolicy(d.id); break;
    case 'po-del': confirmDel('Delete policy ' + d.id + '?', () => S.cfg.policies = S.cfg.policies.filter(p => p.id !== +d.id)); break;
    case 'po-up': case 'po-dn': { const A = S.cfg.policies, i = A.findIndex(p => p.id === +d.id), j = a === 'po-up' ? i - 1 : i + 1; if (A[j]) { [A[i], A[j]] = [A[j], A[i]]; save(); renderPage(); } break; }
    case 'ad-add': editAddr(); break; case 'ad-edit': editAddr(d.n); break;
    case 'ad-del': { const used = S.cfg.policies.some(p => p.srcaddr.includes(d.n) || p.dstaddr.includes(d.n)); if (used) toast('Address is used by a policy'); else confirmDel('Delete address?', () => S.cfg.addresses = S.cfg.addresses.filter(x => x.name !== d.n)); break; }
    case 'sv-add': editSvc(); break; case 'sv-edit': editSvc(d.n); break;
    case 'sv-del': { const used = S.cfg.policies.some(p => p.service.includes(d.n)); if (used) toast('Service is used by a policy'); else confirmDel('Delete service?', () => S.cfg.services = S.cfg.services.filter(x => x.name !== d.n)); break; }
    case 'vp-add': editVpn(); break; case 'vp-edit': editVpn(d.n); break;
    case 'vp-del': confirmDel('Delete tunnel?', () => S.cfg.vpn = S.cfg.vpn.filter(x => x.name !== d.n)); break;
    case 'vp-tog': { const v = S.cfg.vpn.find(x => x.name === d.n); v.status = v.status === 'up' ? 'down' : 'up'; addLog('event', 'vpn', `Tunnel ${v.name} ${v.status}`); save(); renderPage(); break; }
    case 'us-add': openForm('New user', [{ k: 'name', l: 'Username' }, { k: 'group', l: 'Group' }], { group: 'VPN-Users' }, v => { if (!v.name) return 'Name required'; if (S.cfg.users.some(u => u.name === v.name)) return 'Exists'; S.cfg.users.push({ name: v.name, group: v.group, status: 'enable' }); }); break;
    case 'us-del': confirmDel('Delete user?', () => S.cfg.users = S.cfg.users.filter(u => u.name !== d.n)); break;
    case 'lg-gen': for (let i = 0; i < 15; i++) simulateTick(); renderPage(); break;
    case 'lg-clr': S.logs = []; save(); renderPage(); break;
    default: if (V().onAct) V().onAct(a, d, t, e);
  }
});
document.addEventListener('change', e => {
  const t = e.target; if (t.dataset?.act === 'po-tog') { const p = S.cfg.policies.find(x => x.id === +t.dataset.id); p.status = t.checked ? 'enable' : 'disable'; save(); }
});

// ---------- CLI ----------
function tokenize(s) { const out = []; const re = /"([^"]*)"|(\S+)/g; let m; while ((m = re.exec(s))) out.push(m[1] ?? m[2]); return out; }
let cli = { ctx: [], hist: [], hi: 0 };
function prompt() { return V().cli.prompt(); }
function execCli(line) { return V().cli.exec(line); }
function startCli() {
  const t = $('#term'); t.innerHTML = `<div id="tout"></div><div class="in"><span id="pr"></span><input id="ci" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="CLI input"></div>`;
  const out = $('#tout'), inp = $('#ci'), pr = $('#pr'); cli.ctx = []; if (V().cli.reset) V().cli.reset();
  out.textContent = V().cli.banner(); pr.textContent = prompt();
  t.onclick = () => inp.focus(); if (!matchMedia('(pointer:coarse)').matches) inp.focus();
  inp.onkeydown = e => {
    if (e.key === 'Enter') { const v = inp.value; out.textContent += prompt() + v + '\n'; inp.value = ''; if (v.trim()) { cli.hist.push(v); cli.hi = cli.hist.length; } const r = execCli(v); if (r) out.textContent += r + '\n'; pr.textContent = prompt(); t.scrollTop = t.scrollHeight; }
    else if (e.key === '?' && V().cli.help) { e.preventDefault(); out.textContent += prompt() + inp.value + '?\n' + V().cli.help(inp.value) + '\n'; t.scrollTop = t.scrollHeight; }
    else if (e.key === 'Tab' && V().cli.complete) { e.preventDefault(); const r = V().cli.complete(inp.value); if (r.list) { out.textContent += prompt() + inp.value + '\n' + r.list + '\n'; t.scrollTop = t.scrollHeight; } if (r.value !== undefined) inp.value = r.value; }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (cli.hi > 0) inp.value = cli.hist[--cli.hi]; }
    else if (e.key === 'ArrowDown') { e.preventDefault(); inp.value = cli.hist[++cli.hi] || ''; }
  };
}

// Append text to an open CLI console (used for streamed output such as debug traces).
function cliPrint(text) { const out = $('#tout'), t = $('#term'); if (!out) return false; out.textContent += text + '\n'; t.scrollTop = t.scrollHeight; return true; }

// ---------- boot ----------
// Vendor files load after this one (see index.html), so start once the document has parsed.
document.addEventListener('DOMContentLoaded', () => {
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
setInterval(() => { if (S.model && authed && !booting) { simulateTick(); if (page === 'dashboard') renderPage(); } }, 3000);
if (S.model && !S.cfg) { S = { model: null }; }
render();
});
