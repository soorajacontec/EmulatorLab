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
  S = { model: id, cfg: p && p.cfg ? p.cfg : defaultConfig(id), logs: p && p.logs ? p.logs : [], fp: p && p.fp ? p.fp : [], fpSeen: p && p.fpSeen || 0, boot: Date.now(), flow: { cpu: Array.from({length:40},()=>rnd(12,30)), mem: Array.from({length:40},()=>rnd(33,40)), ses: Array.from({length:40},()=>rnd(30,60)), bw: Array.from({length:40},()=>rnd(5,30)) } };
  S.base = p && p.base ? p.base : JSON.parse(JSON.stringify(p && p.cfg ? defaultConfig(id) : S.cfg));
  if (window.LABS) LABS.recent(id);
  addLog('event', 'system', `System ${p ? 'powered on' : 'started'} (${MODELS[id].name})`); save();
}
function powerOff() {
  addLog('event', 'system', 'System powered off'); try { localStorage.setItem(DEV_KEY(S.model), JSON.stringify({ cfg: S.cfg, logs: S.logs, fp: S.fp, fpSeen: S.fpSeen, base: S.base })); } catch (e) { }
  authed = false; sessionStorage.removeItem('fwemu.auth'); S = { model: null }; save(); render();
}
const PWR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="arc" d="M7.05 6.05a8 8 0 1 0 9.9 0"/><path class="bar" d="M12 2.5v9"/></svg>';
function addLog(type, sub, msg, extra = {}) {
  S.logs.unshift(Object.assign({ t: ts(), type, sub, msg }, extra)); if (S.logs.length > 300) S.logs.length = 300;
  if (type === 'event' && typeof foot === 'function') foot({ config: 'cfg', vpn: 'cfg', general: 'cfg', user: 'login', system: 'sys' }[sub] || 'sys', msg);
}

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
  if (!V().noFlow) runFlow({ src, dst: pick(['8.8.8.8', '1.1.1.1', '142.250.74.46', '151.101.1.69', '10.10.10.10', '172.16.4.4']), proto, port, svc }, true);
  const f = S.flow, push = (a, v, max = 40) => { a.push(v); if (a.length > max) a.shift(); };
  const last = x => x[x.length - 1];
  push(f.cpu, Math.max(3, Math.min(95, last(f.cpu) + rnd(-6, 6)))); push(f.mem, Math.max(20, Math.min(90, last(f.mem) + rnd(-2, 2))));
  push(f.ses, Math.max(5, last(f.ses) + rnd(-8, 9))); push(f.bw, Math.max(1, Math.min(100, last(f.bw) + rnd(-9, 9))));
  S.cfg.interfaces.forEach(i => { if (i.link && i.status === 'up') { i.rx += rnd(1e3, 9e4); i.tx += rnd(1e3, 9e4); } });
  if (V().onTick) V().onTick();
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
const applySkin = () => { document.body.dataset.skin = S && S.model && MODELS[S.model] ? (MODELS[S.model].skin || VENDORS[MODELS[S.model].v].skin || '') : ''; };
function render() {
  document.body.dataset.vendor = S.model && MODELS[S.model] ? MODELS[S.model].v : ''; applySkin();
  document.body.dataset.authed = S.model && authed && !booting ? '1' : '';
  if (!S.model || !authed) { aiOpen = false; const aip = document.getElementById('ai-panel'); if (aip) aip.classList.remove('open'); fpOpen = false; const fpp = document.getElementById('fp-panel'); if (fpp) fpp.classList.remove('open'); }
  if (!S.model && window.LAB && LAB.id) return LAB.render();
  if (!S.model && window.ROOM && ROOM.id) return ROOM.render();
  if (!S.model && window.DRAW && DRAW.id) return DRAW.render();
  if (!S.model && window.HANDS && HANDS.id) return HANDS.render();
  if (!S.model) return renderSelect();
  if (booting) return;
  if (!authed) return renderLogin();
  const m = MODELS[S.model];
  if (!pagesFor()[page] || (page === 'zones' && !zoned())) page = 'dashboard';
  app.innerHTML = `<div class="shell ${navOpen ? 'open' : ''}">
  <div class="scrim" data-act="nav"></div>
  <aside class="side"><div class="brand">${V().brand ? V().brand(m) : `<img src="icon.svg" alt=""><div>Emulator Lab<br><span style="font-weight:400;font-size:11px;opacity:.7">${esc(m.name)}</span></div>`}</div>
  <nav class="nav">${NAV().map(([g, items]) => `<div class="nav-grp${navCollapsed.has(g) && !items.some(([k]) => k === page) ? ' collapsed' : ''}"><div class="nav-g" data-act="navg" data-g="${esc(g)}">${g}</div>${items.map(([k, ic, l]) => `<a data-act="go" data-p="${k}" class="${page === k ? 'act' : ''}"><span style="width:18px;text-align:center">${ic}</span>${l}</a>`).join('')}</div>`).join('')}</nav></aside>
  <section class="main"><header class="top"><button class="btn burger" data-act="nav" aria-label="Menu">☰</button><span class="hn">${esc(S.cfg.hostname)}</span><span class="muted hide-m">· ${esc(TITLES()[page])}</span><span class="grow"></span>${aiBtn()}${V().topbar ? V().topbar() : ''}
  <button class="btn sm" data-act="theme" title="Toggle dark / light">${theme() === 'dark' ? '☀ Light' : '☾ Dark'}</button><button class="btn sm" data-act="logout">Logout</button>${eyeBtn()}<button class="pwr on" data-act="pwroff" title="Power off ${esc(m.name)}" aria-label="Power off ${esc(m.name)}">${PWR_SVG}</button></header>
  <main class="page" id="page"></main></section>${V().shellExtra ? V().shellExtra() : ''}</div>`;
  renderPage();
}
function renderPage() {
  const el = $('#page'); if (!el) return;
  const P = pagesFor(), A = aftersFor();
  const first = !el.querySelector('#devwrap');
  el.innerHTML = P[page](); if (A[page]) A[page](); fpApply();
  const dw = $('#devwrap'); if (dw) { if (first && devZoom === 1 && !renderPage.fitted) { renderPage.fitted = true; devFit(); dw.querySelector('svg').setAttribute('width', Math.round(+dw.querySelector('svg').getAttribute('viewBox').split(' ')[2] * devZoom)); $('.devpct').textContent = Math.round(devZoom * 100) + '%'; } dw.scrollLeft = devScroll; }
}

// ---------- model select / boot / login ----------
// Device categories shown as tabs on the home page. A vendor file joins one by passing
// `category: '<key>'` to registerVendor() (default 'firewall'). Categories with no vendor
// yet show a "coming soon" panel, so adding switches later only needs a new vendor file.
const CATEGORIES = [
  { key: 'hands', label: 'Hands On Lab', icon: '🧪', noun: 'hands-on lab', blurb: 'Prebuilt and creatable labs with live traffic, backend working diagrams, background change tracking and device OS previews.' },
  { key: 'draw', label: 'Draw', icon: '✏', noun: 'diagram', blurb: 'Draw network diagrams with every device type and colour-coded connections.' },
  { key: 'room', label: 'Server Room', icon: '🗄', noun: 'server room', blurb: 'Rack-mount your devices and servers and watch power, heat and cooling.' },
  { key: 'lab', label: 'Virtual Network', icon: '🕸', noun: 'virtual network', blurb: 'Build a topology from existing and new devices.' },
  { key: 'firewall', label: 'Firewalls', icon: '🛡', noun: 'firewall', blurb: 'Zone and policy based security gateways with NAT, VPN and UTM.' },
  { key: 'switch', label: 'Switches', icon: '🔀', noun: 'switch', blurb: 'Layer 2/3 switching: VLANs, trunks, STP, port security and routing.' },
  { key: 'router', label: 'Routers', icon: '🧭', noun: 'router', blurb: 'Static and dynamic routing, WAN edge and tunnels.' },
  { key: 'wireless', label: 'Wireless', icon: '📶', noun: 'wireless device', blurb: 'Access points and wireless controllers.' },
  { key: 'ap', label: 'Access Points', icon: '📶', noun: 'access point', blurb: 'Cloud-managed, enterprise and outdoor access points.' },
  { key: 'wap', label: 'WAPs', icon: '📡', noun: 'wireless access point', blurb: 'Standalone wireless access points (WAP).' },
  { key: 'tap', label: 'TAPs', icon: '🔍', noun: 'network TAP', blurb: 'Passive and active network TAPs that copy traffic to monitoring tools.' },
  { key: 'modem', label: 'Modems', icon: '📠', noun: 'modem', blurb: 'DSL, cable and fibre (ONT) modems.' },
  { key: 'bridge', label: 'Bridges', icon: '🌉', noun: 'bridge', blurb: 'Transparent and wireless Layer-2 bridges.' },
  { key: 'gateway', label: 'Gateways', icon: '🚪', noun: 'gateway', blurb: 'Residential, VoIP and access gateways.' },
  { key: 'repeater', label: 'Repeaters', icon: '🔁', noun: 'repeater', blurb: 'Wi-Fi range extenders and repeaters.' },
  { key: 'hub', label: 'Hubs', icon: '🔌', noun: 'hub', blurb: 'Shared-media repeating hubs (one collision domain).' },
  { key: 'loadbalancer', label: 'Load Balancers', icon: '⚖', noun: 'load balancer', blurb: 'Application delivery controllers with virtual servers and pools.' },
  { key: 'camera', label: 'IP Cameras', icon: '📹', noun: 'IP camera', blurb: 'Dome, bullet and PTZ network cameras with streams, motion zones and recording.' },
  { key: 'nvr', label: 'NVR / Recorders', icon: '📼', noun: 'network video recorder', blurb: 'Network video recorders with channels, disks and retention.' },
  { key: 'acs', label: 'Access Control', icon: '🔐', noun: 'access controller', blurb: 'Door controllers and readers with cardholders, schedules and door events.' },
  { key: 'bio', label: 'Biometric', icon: '🖐', noun: 'biometric terminal', blurb: 'Fingerprint, face and palm terminals with enrolment, thresholds and liveness.' },
  { key: 'bms', label: 'BMS', icon: '🏢', noun: 'BMS controller', blurb: 'Building management controllers: BACnet / Modbus points, alarms and schedules.' },
  { key: 'ids', label: 'IDS / IPS', icon: '🕵', noun: 'IDS/IPS sensor', blurb: 'Intrusion detection and prevention sensors with rule sets and alerts.' }
];
const vCat = vk => VENDORS[vk].category || 'firewall';
let homeCat = localStorage.getItem('emu.cat') || 'firewall', homeVendor = '', homeQ = '', homeView = 'landing', homeLayer = '', homeLayout = localStorage.getItem('emu.hlayout') || 'tiles';
// OSI layer(s) a device works at, used by the Layer filter on the catalog.
const LAYERS = [['', 'All layers'], ['1', 'L1 · Physical'], ['2', 'L2 · Data link'], ['3', 'L3 · Network'], ['4', 'L4–7 · Transport & application']];
const LAYER_BY_CAT = { hub: ['1'], repeater: ['1'], tap: ['1'], modem: ['1', '2'], bridge: ['2'], switch: ['2'], wireless: ['2'], ap: ['2'], wap: ['2'], router: ['3'], gateway: ['3'], firewall: ['3', '4'], loadbalancer: ['4'], ids: ['3', '4'], camera: ['3', '4'], nvr: ['3', '4'], acs: ['2', '3'], bio: ['2', '3'], bms: ['3', '4'] };
function layersOf(m) { const l = (LAYER_BY_CAT[vCat(m.v)] || ['3']).slice(); if (vCat(m.v) === 'switch' && /^L3/.test(m.l3 || '') && !l.includes('3')) l.push('3'); if (vCat(m.v) === 'wireless' && /controller|WLC/i.test(m.name) && !l.includes('3')) l.push('3'); return l; }

// ---------- live device search: suggestions with a picture, vendor, ports and highlighted match ----------
let hqOpen = false, hqSel = 0;
function hqResults(q) {
  const toks = q.toLowerCase().split(/\s+/).filter(Boolean); if (!toks.length) return { list: [], total: 0 };
  const all = Object.entries(MODELS).filter(([, m]) => isDevCat(vCat(m.v)));
  const scored = [];
  all.forEach(([id, m]) => {
    const vd = VENDORS[m.v], cat = (CATEGORIES.find(c => c.key === vCat(m.v)) || {}).label || '', hay = `${m.name} ${vd.label} ${cat} ${m.cls}`.toLowerCase(), nm = m.name.toLowerCase();
    if (!toks.every(t => hay.includes(t))) return;
    scored.push([(nm.startsWith(toks[0]) ? 0 : nm.includes(toks[0]) ? 1 : 2) * 1000 + nm.length, id, m, vd, cat]);
  });
  scored.sort((x, y) => x[0] - y[0]);
  return { list: scored.slice(0, 6), total: scored.length, all: all.length };
}
function hqThumb(id, m) {
  const P = devPalette(id), cat = vCat(m.v), n = Math.min(m.ports.length, 12);
  let g;
  if (cat === 'camera') g = /ptz|dome/i.test(m.cls) ? `<path d="M12 28A20 18 0 0 1 52 28Z" fill="#1c2127"/><circle cx="32" cy="22" r="7" fill="#0a0d11"/><circle cx="32" cy="22" r="4" fill="#2563eb"/><rect x="8" y="28" width="48" height="4" rx="2" fill="#e5e7eb"/>` : `<rect x="8" y="12" width="40" height="16" rx="6" fill="#e5e7eb"/><ellipse cx="50" cy="20" rx="5" ry="10" fill="#14181d"/><circle cx="51" cy="20" r="4" fill="#2563eb"/>`;
  else if (cat === 'nvr') g = `<rect x="4" y="8" width="56" height="24" rx="3" fill="${P.face}"/>${Array.from({ length: Math.min(m.bays || 2, 4) }, (_, k) => `<rect x="${22 + k * 9}" y="12" width="7" height="14" rx="1" fill="#0d0f12" stroke="#3a4048" stroke-width=".6"/>`).join('')}<rect x="8" y="14" width="3" height="8" fill="${P.acc}"/>`;
  else if (cat === 'bio') g = `<rect x="22" y="3" width="20" height="34" rx="4" fill="${P.face}"/><rect x="25" y="7" width="14" height="10" rx="1.5" fill="#16324f"/><ellipse cx="32" cy="29" rx="5" ry="4" fill="none" stroke="#38bdf8"/>`;
  else if (cat === 'acs') g = `<rect x="10" y="6" width="44" height="28" rx="3" fill="#cfd5db"/><rect x="10" y="6" width="44" height="7" fill="#2a2f35"/>${Array.from({ length: 8 }, (_, k) => `<rect x="${14 + k * 5}" y="24" width="3.5" height="5" fill="#2a2f35"/>`).join('')}`;
  else if (cat === 'bms') g = `<rect x="6" y="6" width="52" height="28" rx="2" fill="#cfd5db"/><rect x="6" y="6" width="52" height="5" fill="#2a2f35"/><rect x="6" y="29" width="52" height="5" fill="#2a2f35"/><rect x="9" y="14" width="3" height="12" fill="${P.acc}"/>`;
  else if (cat === 'ap' || cat === 'wap' || (cat === 'wireless' && !/controller|wlc/i.test(m.name))) g = `<ellipse cx="32" cy="24" rx="22" ry="8" fill="#e5e7eb" stroke="#9aa3ab"/><ellipse cx="32" cy="21" rx="22" ry="8" fill="#f4f6f8"/><circle cx="32" cy="21" r="2" fill="${P.acc}"/>`;
  else g = `<rect x="3" y="9" width="58" height="22" rx="3" fill="${P.face}" stroke="#0c0d0f"/><rect x="6" y="12" width="2.5" height="8" fill="${P.acc}"/>${Array.from({ length: n }, (_, k) => `<rect x="${(n > 8 ? 17 : 22) + k * (n > 8 ? 3.4 : 4.6)}" y="19" width="${n > 8 ? 2.6 : 3.6}" height="7" fill="#9aa3ab"/>`).join('')}`;
  return `<svg class="hqth" viewBox="0 0 64 40" aria-hidden="true">${g}</svg>`;
}
function hqDrop() {
  const q = homeQ.trim(); if (!hqOpen || !q) return '';
  const r = hqResults(q), hi = s => { let h = esc(s); q.split(/\s+/).filter(Boolean).forEach(t => { h = h.replace(new RegExp('(' + esc(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'), '<em>$1</em>'); }); return h; };
  if (!r.list.length) return `<div class="hqdrop" id="hqd"><div class="hqnone">No device matches “${esc(q)}”.</div></div>`;
  if (hqSel >= r.list.length) hqSel = r.list.length - 1;
  return `<div class="hqdrop" id="hqd" role="listbox">${r.list.map(([, id, m, vd, cat], i) => `<div class="hqit${i === hqSel ? ' on' : ''}" role="option" data-act="hq-go" data-id="${id}">${hqThumb(id, m)}<div><b>${hi(m.name)}</b><small>${esc(vd.label)} · ${esc(m.cls)} · ${m.ports.length} ports</small></div><span class="tag">${esc(cat)}</span></div>`).join('')}<div class="hqft"><span>↑↓ navigate</span><span>↵ power on</span><span>Esc close</span><span class="grow"></span><span>${r.list.length} of ${r.total} match${r.total === 1 ? '' : 'es'} · ${r.all} models</span></div></div>`;
}
const isDevCat = k => k !== 'lab' && k !== 'room' && k !== 'draw' && k !== 'hands';
function modelCard(id, m, vd) {
  const specs = vd.homeSpecs ? vd.homeSpecs(m) : [['Firewall', m.fw], [vd.ipsLabel || 'IPS', m.ips], ['IPsec VPN', m.vpn], ['Sessions', m.sess]];
  return `<div class="mcard" data-id="${id}"><button class="pwr" data-act="pwr" data-id="${id}" title="Power on ${m.name}" aria-label="Power on ${m.name}">${PWR_SVG}</button><h3>${m.name}</h3><div class="muted">${m.cls} · ${m.ports.length} ports${parked(id) ? ' · <span class="saved">saved config</span>' : ''}</div>
  <div class="chassis">${m.ports.slice(0, 24).map(p => `<i class="${m.wan.includes(p) ? 'w' : ''}"></i>`).join('')}</div>
  <div class="spec">${specs.map(([k, v]) => `<div class="muted">${k}<b>${v}</b></div>`).join('')}</div></div>`;
}
// Cards for one vendor; models that declare a `series` are shown under a sub-heading per series.
function cards(list, vd) {
  if (!list.some(([, m]) => m.series)) return `<div class="models">${list.map(([id, m]) => modelCard(id, m, vd)).join('')}</div>`;
  const groups = []; list.forEach(e => { const s = e[1].series || 'Other'; let g = groups.find(x => x[0] === s); if (!g) groups.push(g = [s, []]); g[1].push(e); });
  return groups.map(([s, l]) => `<h3 class="series-h">${s} <span class="muted">· ${l.length}</span></h3><div class="models">${l.map(([id, m]) => modelCard(id, m, vd)).join('')}</div>`).join('');
}
function renderHome() {
  const cat = CATEGORIES.find(c => c.key === homeCat) || CATEGORIES[0];
  const count = k => k === 'lab' ? (window.LAB ? LAB.count() : 0) : k === 'room' ? (window.ROOM ? ROOM.count() : 0) : k === 'draw' ? (window.DRAW ? DRAW.count() : 0) : k === 'hands' ? (window.HANDS ? HANDS.count() : 0) : Object.values(MODELS).filter(m => vCat(m.v) === k).length;
  const layerOn = !!homeLayer && isDevCat(cat.key), inLayer = m => !layerOn || layersOf(m).includes(homeLayer);
  const vks = Object.keys(VENDORS).filter(vk => layerOn ? isDevCat(vCat(vk)) && Object.values(MODELS).some(m => m.v === vk && layersOf(m).includes(homeLayer)) : vCat(vk) === cat.key);
  const layerCount = k => Object.values(MODELS).filter(m => isDevCat(vCat(m.v)) && (!k || layersOf(m).includes(k))).length;
  if (homeVendor && !vks.includes(homeVendor)) homeVendor = '';
  const q = homeQ.trim().toLowerCase();
  const sections = vks.filter(vk => !homeVendor || vk === homeVendor).map(vk => {
    const vd = VENDORS[vk], list = Object.entries(MODELS).filter(([, m]) => m.v === vk && inLayer(m) && (!q || `${m.name} ${m.cls} ${vd.label}`.toLowerCase().includes(q)));
    return list.length ? `<h2 class="vendor-h">${vd.label} <span class="muted">· ${list.length}</span>${layerOn ? ` <span class="tag">${esc((CATEGORIES.find(c => c.key === vCat(vk)) || {}).label || '')}</span>` : ''}</h2>${cards(list, vd)}` : '';
  }).join('');
  const body = cat.key === 'lab' && window.LAB ? LAB.homeBody() : cat.key === 'room' && window.ROOM ? ROOM.homeBody() : cat.key === 'hands' && window.HANDS ? HANDS.homeBody() : cat.key === 'draw' && window.DRAW ? DRAW.homeBody() : !vks.length
    ? `<div class="soon card"><div class="soon-ico">${cat.icon}</div><h3>${cat.label} — coming soon</h3><p class="muted">${cat.blurb}</p><p class="muted">No ${cat.noun} platforms are installed yet.</p></div>`
    : sections || `<div class="soon card"><p class="muted">No devices match “${esc(homeQ)}”.</p></div>`;
  const GROUPS = [['Build & learn', ['hands', 'draw', 'room', 'lab']], ['Security', ['firewall', 'ids', 'loadbalancer']], ['Switching & routing', ['switch', 'router', 'bridge', 'gateway', 'hub', 'repeater', 'modem']], ['Wireless & access', ['wireless', 'ap', 'wap', 'tap']], ['Security & building', ['camera', 'nvr', 'acs', 'bio', 'bms']]];
  const cn = c => count(c.key) || (c.key === 'lab' || c.key === 'room' || c.key === 'hands' ? 'new' : 'soon');
  const bentoH = `<div class="bento" role="tablist">${CATEGORIES.slice().sort((x, y) => (+(y.key === 'firewall' || y.key === 'switch') - +(x.key === 'firewall' || x.key === 'switch'))).map(c => `<button class="bt g-${c.key}${c.key === cat.key && !layerOn ? ' on' : ''}" role="tab" aria-selected="${c.key === cat.key && !layerOn}" data-act="cat" data-k="${c.key}"><b>${c.label}</b><span>${count(c.key) ? count(c.key) + (c.key === 'draw' ? ' diagrams' : c.key === 'room' ? ' rooms' : c.key === 'hands' ? ' labs' : c.key === 'lab' ? ' networks' : ' models') : (c.key === 'lab' || c.key === 'room' || c.key === 'hands' ? 'new' : 'soon')}</span><i>${c.icon}</i></button>`).join('')}</div>`;
  const hbarH = `  ${vks.length ? `<div class="hbar"><div class="hqw"><input id="hq" type="search" placeholder="Search ${layerOn ? 'all devices' : cat.label.toLowerCase()}…" value="${esc(homeQ)}" aria-label="Search devices" autocomplete="off" aria-autocomplete="list">${hqDrop()}</div>
  <div class="vchips">${vks.length > 1 ? [['', 'All']].concat(vks.map(vk => [vk, VENDORS[vk].label + (layerOn && vks.filter(x => VENDORS[x].label === VENDORS[vk].label).length > 1 ? ' · ' + ((CATEGORIES.find(c => c.key === vCat(vk)) || {}).label || '') : '')])).map(([k, l]) => `<button class="chip${k === homeVendor ? ' on' : ''}" data-act="hv" data-k="${k}">${l}</button>`).join('') : ''}</div>
  ${isDevCat(cat.key) ? `<div class="vchips lchips" role="group" aria-label="Filter by network layer"><span class="muted lchl">Layer</span>${LAYERS.map(([k, l]) => `<button class="chip${k === (layerOn ? homeLayer : '') ? ' on' : ''}" data-act="hl" data-k="${k}" title="${k ? 'Show every device that works at this OSI layer, across all categories' : 'Back to the selected category'}">${l}<em class="lcnt">${layerCount(k)}</em></button>`).join('')}</div>` : ''}</div>` : ''}`;
  const hbodyH = `<div id="hbody" class="hbody">${body}</div>`;
  const sideH = `<div class="hside"><nav class="hnav" role="tablist">${GROUPS.map(([g, ks]) => `<h4>${g}</h4>` + ks.map(k => CATEGORIES.find(c => c.key === k)).filter(Boolean).map(c => `<button class="hn${c.key === cat.key && !layerOn ? ' on' : ''}" role="tab" aria-selected="${c.key === cat.key && !layerOn}" data-act="cat" data-k="${c.key}"><span>${c.icon}</span><b>${c.label}</b><em>${cn(c)}</em></button>`).join('')).join('')}</nav><div class="hmain">${hbarH}${hbodyH}</div></div>`;
  app.innerHTML = `<div class="center"><div class="hero">${window.LABS ? '<button class="btn sm" data-act="labs-landing">← Home</button>' : ''}<h1>Network Emulator Lab</h1><div class="vtoggle" role="group" aria-label="Layout"><button class="${homeLayout !== 'side' ? 'on' : ''}" data-act="layout" data-k="tiles">▦ Tiles</button><button class="${homeLayout === 'side' ? 'on' : ''}" data-act="layout" data-k="side">☰ Sidebar</button></div><p class="muted">Pick a device type, then press the power button on a platform to boot it. Unofficial training emulator — not affiliated with any vendor. Specs are approximate.</p></div>
  ${homeLayout === 'side' ? sideH : bentoH + hbarH + hbodyH}
  <div class="row" style="margin-top:20px"><button class="btn" data-act="theme">${theme() === 'dark' ? '☀' : '☾'}</button></div></div>`;
  const hq = $('#hq'); if (hq) {
    hq.oninput = () => { homeQ = hq.value; hqOpen = true; hqSel = 0; const p = hq.selectionStart; renderHome(); const n = $('#hq'); n.focus(); n.setSelectionRange(p, p); };
    hq.onfocus = () => { if (!hqOpen && homeQ.trim()) { hqOpen = true; const d = hqDrop(); if (d) hq.parentElement.insertAdjacentHTML('beforeend', d); } };
    hq.onblur = () => setTimeout(() => { hqOpen = false; const d = $('#hqd'); if (d) d.remove(); }, 160);
    hq.onkeydown = e => {
      const items = document.querySelectorAll('#hqd .hqit');
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!items.length) return; e.preventDefault(); hqSel = (hqSel + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length; items.forEach((x, i) => x.classList.toggle('on', i === hqSel)); }
      else if (e.key === 'Enter') { const it = items[hqSel]; if (it) { e.preventDefault(); hqOpen = false; powerOn(it.dataset.id); } }
      else if (e.key === 'Escape') { hqOpen = false; const d = $('#hqd'); if (d) d.remove(); }
    };
    const dd = $('#hqd'); if (dd) dd.onmousedown = e => e.preventDefault();
  }
}
const renderSelect = () => (homeView === 'landing' && window.LABS ? LABS.landing() : renderHome());
function doBoot() {
  applySkin(); booting = true; const m = MODELS[S.model];
  const lines = V().bootLines(m);
  app.innerHTML = `<div class="center"><div class="hero"><h1>${esc(m.name)}</h1></div>${deviceImage('bootimg')}<div class="boot" id="bt"></div></div>`;
  const ports = $$('.bootimg .dport');
  let i = 0; const t = setInterval(() => { $('#bt').textContent += lines[i++] + '\n'; ports.forEach((p, k) => p.classList.toggle('lit', k < Math.ceil(i / lines.length * ports.length))); if (i >= lines.length) { clearInterval(t); setTimeout(() => { booting = false; render(); }, 600); } }, 280);
}
function renderLogin() {
  applySkin(); const m = MODELS[S.model];
  app.innerHTML = `<div class="center">${deviceImage()}<form class="card login" id="lf"><h2 style="margin-bottom:4px">${esc(S.cfg.hostname)}</h2><p class="muted" style="margin:0 0 16px">${esc(m.name)} · emulated admin console</p>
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
    const before = S.logs[0]; const err = onSave(out); if (err) { toast(err); return; } if (S.logs[0] === before) foot('cfg', `${title}: saved${out.name ? ' ' + out.name : ''}`); dlg.close(); save(); renderPage();
  };
  dlg.showModal();
}
const confirmDel = (msg, fn) => { if (confirm(msg)) { fn(); foot('del', msg.replace(/\?$/, '') + ' — done'); save(); renderPage(); } };
const tbl = (head, rows, empty = 'No entries') => `<div class="tbl-wrap"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.join('') : `<tr><td colspan="${head.length}" class="muted">${empty}</td></tr>`}</tbody></table></div>`;
const spark = (a, max = 100) => { const w = 200, h = 56, pts = a.map((v, i) => `${(i / Math.max(1, 39) * w).toFixed(1)},${(h - v / max * (h - 4) - 2).toFixed(1)}`).join(' '); return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="var(--accent2)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`; };
const bytesFmt = n => n > 1e9 ? (n / 1e9).toFixed(2) + ' GB' : n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : n > 1e3 ? (n / 1e3).toFixed(1) + ' kB' : n + ' B';
const ifNames = (extra = []) => [...extra, ...S.cfg.interfaces.map(i => i.name)];


// ---------- animated device view (front panel + live traffic) ----------
let devZoom = 1, devScroll = 0, devSide = 'front';
// Faceplate colours per hardware family (approximate finishes; no logos).
function devPalette(id) {
  const m = MODELS[id];
  if (VENDORS[m.v].palette) return VENDORS[m.v].palette(id);
  if (m.v === 'pan') return { face: '#25272a', face2: '#3b3e42', top: '#4b4f54', text: '#f2f2f2', sub: '#a9afb5', acc: '#f37021', ear: '#303337' };
  if (m.v === 'sfos') return { face: '#0d192e', face2: '#1c2f52', top: '#25406b', text: '#eaf1fc', sub: '#9fb3d6', acc: '#2f7df6', ear: '#15233d' };
  if (m.v === 'pf') return { face: '#131313', face2: '#272727', top: '#353535', text: '#f1f1f1', sub: '#a3a3a3', acc: '#2c8fd6', ear: '#222' };
  if (m.v === 'asa') return /^ASA55/.test(id) ? { face: '#5f656c', face2: '#959ba1', top: '#b5babf', text: '#ffffff', sub: '#e4e7ea', acc: '#00a0d1', ear: '#757b82' } : { face: '#16181b', face2: '#2b2e32', top: '#3b3e43', text: '#eef0f2', sub: '#9aa2aa', acc: '#00a0d1', ear: '#26292d' };
  return { face: '#1a1c1f', face2: '#2d3035', top: '#3c4046', text: '#eef0f2', sub: '#9aa2aa', acc: '#d63a2f', ear: '#2a2d31' };
}
// Rear panel of the appliance: power inlet(s), fans, console/USB, ground stud and rating label.
function deviceBack() {
  const m = MODELS[S.model], c = S.cfg, rack = /^\d+U/.test(m.cls), P = devPalette(S.model), vm = m.cls === 'Virtual Machine';
  { const art = window.DEVART && DEVART.back && DEVART.back(m, c, P, vCat(m.v)); if (art) return art.replace(/^<svg /, `<svg width="${Math.round(868 * devZoom)}" `); }
  const ent = /Enterprise|Campus|^2U|Data/.test(m.cls) || /^(4|5|6|7|8)\d{3}/.test(String(m.name).replace(/\D+/, ''));
  const W = rack ? 860 : 700, H = vm ? 120 : rack ? (/^2U/.test(m.cls) ? 150 : 96) : 130, T = (x, y, s, cls, ex = '') => `<text x="${x}" y="${y}" class="${cls}" ${ex}>${s}</text>`;
  const mac = (c.serial || 'X').split('').reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7), mc = Array.from({ length: 6 }, (_, k) => ((mac >> (k * 3)) & 255).toString(16).padStart(2, '0')).join(':');
  const label = (x, y) => `<rect x="${x}" y="${y}" width="170" height="46" rx="3" fill="#e9ecef"/>${T(x + 8, y + 14, esc(m.name), 'dhost', 'fill="#111" font-weight="700"')}${T(x + 8, y + 27, 'S/N ' + esc(c.serial || ''), 'dgrp2', 'fill="#333"')}${T(x + 8, y + 39, 'MAC ' + mc, 'dgrp2', 'fill="#333"')}`;
  const fan = (cx, cy, r) => `<g><circle cx="${cx}" cy="${cy}" r="${r}" fill="#0a0b0c" stroke="#3a3f45"/><g class="bfan" style="transform-origin:${cx}px ${cy}px">${[0, 1, 2, 3, 4].map(k => `<path d="M${cx} ${cy}L${cx + r * .8 * Math.cos(k * 1.2566)} ${cy + r * .8 * Math.sin(k * 1.2566)}A${r * .8} ${r * .8} 0 0 1 ${cx + r * .8 * Math.cos(k * 1.2566 + .9)} ${cy + r * .8 * Math.sin(k * 1.2566 + .9)}Z" fill="#2b3036"/>`).join('')}</g><circle cx="${cx}" cy="${cy}" r="${r * .22}" fill="#6b727a"/></g>`;
  const inlet = (x, y, w, h, tag) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#23272c" stroke="#0c0d0f"/><rect x="${x + 10}" y="${y + h / 2 - 14}" width="46" height="28" rx="2" fill="#0a0b0c" stroke="#8d949b"/><path d="M${x + 22} ${y + h / 2 - 5}h22M${x + 22} ${y + h / 2 + 5}h22M${x + 33} ${y + h / 2 - 10}v4" stroke="#c9a24a" stroke-width="2"/>${T(x + 66, y + h / 2 - 2, 'AC INPUT', 'dgrp2', 'fill="#9aa2aa"')}${T(x + 66, y + h / 2 + 11, tag, 'dgrp2', 'fill="#9aa2aa"')}<circle cx="${x + w - 14}" cy="${y + 12}" r="3.4" class="led led-pwr"/><rect x="${x + w - 40}" y="${y + h - 14}" width="30" height="6" rx="3" fill="#0a0b0c"/>`;
  let body;
  if (vm) body = `<rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="10" fill="url(#dface)" stroke="#4a5058"/>${T(W / 2, 54, 'Virtual appliance — no physical rear panel', 'dmodel', `fill="${P.text}" text-anchor="middle"`)}${T(W / 2, 76, `vCPU ${m.cpu} · ${m.ram} GB RAM · virtual disk · serial console via hypervisor`, 'dhost', `fill="${P.sub}" text-anchor="middle"`)}`;
  else if (rack) {
    const two = /^2U/.test(m.cls), n = ent || two ? 2 : 1, ph = H - 18;
    body = `<g filter="url(#dshadow)"><rect x="24" y="4" width="${W - 48}" height="${H - 8}" rx="2" fill="url(#dface)" stroke="#0c0d0f"/>${[0, 1].map(s => `<rect x="${s ? W - 24 : 0}" y="4" width="24" height="${H - 8}" rx="2" fill="${P.ear}" stroke="#0c0d0f"/>`).join('')}
      ${Array.from({ length: n }, (_, k) => inlet(36 + k * 190, 9, 180, ph, 'PSU ' + (k + 1) + (n > 1 ? ' (redundant)' : ''))).join('')}
      ${(two ? [0, 1, 2, 3] : [0, 1]).map(k => fan(450 + k * (two ? 60 : 58), ph / 2 + 5, two ? 24 : 18)).join('')}
      ${T(36 + n * 190, ph + 4, 'Console RJ45 · USB · reset on front panel', 'dgrp2', `fill="${P.sub}"`)}
      ${label(W - 24 - 190, H / 2 - 23)}<circle cx="${W - 44}" cy="${H - 14}" r="4" fill="#8d949b" stroke="#2a2d31"/>${T(W - 56, H - 11, 'GND', 'dgrp2', `fill="${P.sub}" text-anchor="end"`)}</g>`;
  } else {
    const fanless = /fanless/i.test(m.cls) || ['modem', 'bridge', 'gateway', 'hub', 'tap'].includes(vCat(m.v));
    body = `<g filter="url(#dshadow)"><rect x="8" y="6" width="${W - 16}" height="${H - 18}" rx="7" fill="url(#dface)" stroke="#0c0d0f"/>
      <rect x="40" y="${H - 12}" width="34" height="6" rx="2" fill="#0b0c0d"/><rect x="${W - 74}" y="${H - 12}" width="34" height="6" rx="2" fill="#0b0c0d"/>
      <g><title>DC power jack</title><circle cx="70" cy="52" r="15" fill="#0a0b0c" stroke="#8d949b" stroke-width="2"/><circle cx="70" cy="52" r="4" fill="#c9a24a"/>${T(70, 84, 'DC IN 12V', 'dgrp2', `fill="${P.sub}" text-anchor="middle"`)}</g>
      <g><title>Power switch</title><rect x="116" y="40" width="26" height="24" rx="3" fill="#0a0b0c" stroke="#8d949b"/><rect x="123" y="44" width="12" height="16" rx="2" fill="#3a3f45"/>${T(129, 84, 'POWER', 'dgrp2', `fill="${P.sub}" text-anchor="middle"`)}</g>
      <g><title>Kensington lock slot</title><rect x="164" y="46" width="22" height="12" rx="6" fill="#0a0b0c" stroke="#8d949b"/>${T(175, 84, 'LOCK', 'dgrp2', `fill="${P.sub}" text-anchor="middle"`)}</g>
      ${fanless ? Array.from({ length: 14 }, (_, k) => `<rect x="${250 + k * 14}" y="24" width="6" height="${H - 58}" rx="3" fill="#000" opacity=".5"/>`).join('') + T(348, H - 22, 'Fanless — passive heat-sink venting', 'dgrp2', `fill="${P.sub}" text-anchor="middle"`) : fan(300, H / 2 - 4, 26) + fan(370, H / 2 - 4, 26) + vent(425)}
      ${label(W - 210, 26)}<circle cx="${W - 36}" cy="${H - 26}" r="4" fill="#8d949b" stroke="#2a2d31"/></g>`;
  }
  function vent(x) { return Array.from({ length: 4 }, (_, k) => `<rect x="${x + k * 14}" y="30" width="6" height="${H - 64}" rx="3" fill="#000" opacity=".5"/>`).join(''); }
  return `<svg viewBox="-4 -4 ${W + 8} ${H + 8}" width="${Math.round((W + 8) * devZoom)}" role="img" aria-label="${esc(m.name)} rear panel"><defs>
    <linearGradient id="dface" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.face2}"/><stop offset=".55" stop-color="${P.face}"/><stop offset="1" stop-color="${P.face}"/></linearGradient>
    <filter id="dshadow" x="-5%" y="-10%" width="110%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#000" flood-opacity=".55"/></filter></defs>${body}</svg>`;
}
function deviceView() {
  const m = MODELS[S.model], c = S.cfg, vm = m.cls === 'Virtual Machine', rack = /^\d+U/.test(m.cls), P = devPalette(S.model);
  const isSmall = i => i.role === 'mgmt' || /^(mgmt|ha|management|console)/i.test(i.name);
  const grp = i => V().portGroup ? V().portGroup(i) : isSmall(i) ? 'MGMT / HA' : i.role === 'wan' ? 'WAN' : (i.role === 'dmz' || /dmz/i.test(i.name)) ? 'DMZ' : 'LAN';
  const lbl0 = n => { const s = n.replace(/^(internal|port|ethernet\d+\/|Port|GigabitEthernet\d+\/|Ethernet\d+\/|igc|ix|mvneta|vtnet|Management\d+\/)/, ''); return (s && s !== n ? (/^Management/.test(n) ? 'MGMT' : /^ix/.test(n) ? 'X' + s : s) : n).toUpperCase(); };
  const lbl = n => V().portLabel ? V().portLabel(n) : lbl0(n);
  const small = c.interfaces.filter(isSmall), main = c.interfaces.filter(i => !isSmall(i));
  const two = rack && main.length > 8, PW = 34, PH = 30, G = 5;
  const EAR = rack ? 24 : 0, TOPS = rack || vm ? 0 : 16, LEFT = vm ? 26 : 300, FL = EAR, FT = TOPS + (vm ? 30 : 0);
  const pos = {}; let x = FL + LEFT, prevG = null;
  small.forEach(i => { pos[i.name] = { x, y: 0 }; x += PW + G; });
  if (small.length) x += 20;
  if (two) main.forEach((i, k) => { pos[i.name] = { x: x + Math.floor(k / 2) * (PW + G), y: k % 2 }; });
  else main.forEach(i => { const g = grp(i); if (prevG && g !== prevG) x += 12; prevG = g; pos[i.name] = { x, y: 0 }; x += PW + G; });
  const portsEnd = two ? x + Math.ceil(main.length / 2) * (PW + G) : x;
  const VENT = rack ? 90 : 0, FR = Math.max(portsEnd + 24 + VENT, FL + (vm ? 600 : 640)), W = FR + EAR;
  const ROW1 = FT + 46, FH = vm ? 120 : two ? 46 + PH * 2 + 4 + 26 : 46 + PH + 26, FB = FT + FH, H = FB + (rack || vm ? 4 : 8);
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
  const leds = [['POWER', 'led-pwr'], ['STATUS', 'led-stat'], ['ALARM', ''], ['HA', '']].map(([t, cl], k) => { const lx = FL + 26 + k * 52, ly = FB - (vm ? 11 : 22); return `<circle cx="${lx}" cy="${ly}" r="3.4" class="led ${cl}"/><circle cx="${lx - 1}" cy="${ly - 1}" r="1.1" fill="#fff" opacity=".35"/>${T(lx + 7, ly + 3, t, 'dled2', `fill="${P.sub}"`)}`; }).join('');
  const consoleUsb = vm ? '' : (() => { const cx0 = FL + LEFT - 104, cy0 = two ? ROW1 + PH / 2 + 2 : ROW1; return `<g><title>Console port (not emulated)</title>${jack(cx0, cy0, false, '', '', 'dcon')}<rect x="${cx0}" y="${cy0}" width="${PW}" height="${PH}" rx="1.5" fill="none" stroke="#3b82c4" stroke-width="1.6"/>${T(cx0 + PW / 2, cy0 - 5, 'CONSOLE', 'dgrp2', `fill="${P.sub}" text-anchor="middle"`)}</g>
      <g><title>USB port (not emulated)</title><rect x="${cx0 + 52}" y="${cy0 + 8}" width="30" height="13" rx="1.5" fill="url(#dmetal)" stroke="#2c3035" stroke-width=".8"/><rect x="${cx0 + 55}" y="${cy0 + 11}" width="24" height="5" fill="#050607"/><rect x="${cx0 + 55}" y="${cy0 + 16}" width="24" height="2.5" fill="#1c55b5"/>${T(cx0 + 67, cy0 - 5, 'USB', 'dgrp2', `fill="${P.sub}" text-anchor="middle"`)}</g>`; })();
  const brand = vm ? '' : `<rect x="${FL + 14}" y="${FT + 16}" width="3" height="30" rx="1.5" fill="${P.acc}"/>${T(FL + 24, FT + 30, esc(m.name), 'dmodel', `fill="${P.text}"`)}${T(FL + 24, FT + 45, esc(c.hostname), 'dhost', `fill="${P.sub}"`)}`;
  const vents = (x0, y0, cols, rows) => Array.from({ length: cols * rows }, (_, k) => `<rect x="${x0 + (k % cols) * 14}" y="${y0 + Math.floor(k / cols) * 9}" width="10" height="3.5" rx="1.75" fill="#000" opacity=".55"/>`).join('');
  let chassis;
  if (vm) chassis = `<rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="10" fill="url(#dface)" stroke="#4a5058"/>
      <rect x="2" y="2" width="${W - 4}" height="28" rx="10" fill="${P.top}"/><rect x="2" y="20" width="${W - 4}" height="10" fill="${P.top}"/>
      ${[0, 1, 2].map(k => `<circle cx="${18 + k * 14}" cy="16" r="4.5" fill="${['#ef5f57', '#f5bd2f', '#27c840'][k]}"/>`).join('')}
      ${T(66, 20, `${esc(m.name)} — ${esc(c.hostname)}`, 'dhost', `fill="${P.text}"`)}${T(W - 14, 20, `vCPU ${m.cpu} · ${m.ram} GB RAM · ${c.interfaces.length} vNICs`, 'dhost', `fill="${P.sub}" text-anchor="end"`)}
      ${T(FL + LEFT, ROW1 - 26, 'VIRTUAL NICs', 'dgrp2', `fill="${P.sub}"`)}${leds}`;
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
      <path d="${d}" class="dwire"/>${ok ? '' : `<path d="${half}" class="dwire hot"/>`}
      <path d="${ok ? d : half}" class="dcur" style="animation-duration:${(0.9 + k * .15).toFixed(2)}s"/>
      <path d="${ok ? d : half}" class="dcur2" style="animation-duration:${(0.9 + k * .15).toFixed(2)}s"/>
      ${ok ? '' : `<text x="${mx}" y="${my + 4}" class="dx">✕</text>`}
      ${[0, 1, 2].map(i => `<circle r="2.6" class="dpkt"><animateMotion dur="${dur}s" begin="${(-i * dur / 3).toFixed(2)}s" repeatCount="indefinite" path="${ok ? d : half}"/></circle>`).join('')}
      <circle cx="${ok ? mx : mx}" cy="${ok ? my : my + 16}" r="8" class="dnum"/><text x="${mx}" y="${(ok ? my : my + 16) + 3.5}" class="dnumt">${k + 1}</text></g>`;
  }).join('');
  const LY = base + (flows.length ? lane(flows.length - 1) + 44 : 0);
  const flowRows = flows.map(({ l }, k) => { const ok = l.action === 'accept'; return `<div class="flrow ${ok ? 'ok' : 'bad'}"><span class="flnum">${k + 1}</span><b class="${ok ? 'tok' : 'tbad'}">${ok ? '✔ allow' : '✖ deny'}</b><span class="flmsg">${esc(l.msg)}</span><span class="flpath">${esc(l.srcintf || '')} → ${esc(l.dstintf || '')}</span><span class="flpol">policy ${esc(String(l.policy))}</span></div>`; }).join('');
  const SH = H + TH, back = devSide === 'back', both = devSide === 'both';
  const art = window.DEVART && DEVART.svg(m, c, P, vCat(m.v));
  const svg = art ? art.replace(/^<svg /, `<svg width="${Math.round(868 * devZoom)}" `) : `<svg viewBox="-4 -4 ${W + 8} ${SH + 8}" width="${Math.round((W + 8) * devZoom)}" role="img" aria-label="${esc(m.name)} front panel with live traffic"><defs>
    <linearGradient id="dface" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.face2}"/><stop offset=".55" stop-color="${P.face}"/><stop offset="1" stop-color="${P.face}"/></linearGradient>
    <linearGradient id="dtop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.top}" stop-opacity=".55"/><stop offset="1" stop-color="${P.top}"/></linearGradient>
    <linearGradient id="dmetal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3e7ea"/><stop offset=".5" stop-color="#a9b0b6"/><stop offset="1" stop-color="#7d848b"/></linearGradient>
    <filter id="dshadow" x="-5%" y="-10%" width="110%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#000" flood-opacity=".55"/></filter></defs>
    ${chassis}${brackets}${c.interfaces.map(port).join('')}${arcs || `<text x="${W / 2}" y="${H + 34}" class="dflbl" text-anchor="middle">No traffic yet — waiting for flows…</text>`}</svg>`;
  return `<div class="card devcard"><div class="devhead"><h3>Device</h3><span class="muted">${esc(m.name)} · ${back ? 'rear panel' : both ? 'front and rear' : art ? 'front view' : 'live traffic'}</span><span class="grow"></span>
    <span class="devside" role="group" aria-label="Side"><button class="btn sm ${devSide === 'front' ? 'on' : ''}" data-act="dside" data-s="front">Front</button><button class="btn sm ${back ? 'on' : ''}" data-act="dside" data-s="back">Back</button><button class="btn sm ${both ? 'on' : ''}" data-act="dside" data-s="both">Both sides</button></span>
    ${back || art ? '' : '<span class="devlegend"><i class="ok"></i>allowed <i class="bad"></i>denied</span>'}
    <span class="devzoom" role="group" aria-label="Zoom"><button class="btn sm" data-act="dz" data-z="-" title="Zoom out" aria-label="Zoom out">−</button><span class="devpct">${Math.round(devZoom * 100)}%</span><button class="btn sm" data-act="dz" data-z="+" title="Zoom in" aria-label="Zoom in">+</button><button class="btn sm" data-act="dz" data-z="fit" title="Fit to width">Fit</button></span></div>
    <div class="devwrap" id="devwrap">${back ? deviceBack() : both ? '<div class="sidelbl">Front panel</div>' + deviceImage('devboth') + '<div class="sidelbl">Rear panel</div>' + deviceBack() : svg}</div></div>
  ${flows.length && !back ? `<div class="card flowcard"><div class="devhead"><h3>Live traffic</h3><span class="muted">latest ${flows.length} flows · numbers match the arcs above</span></div><div class="flrows">${flowRows}</div></div>` : ''}`;
}
// Front-panel picture for the boot and login screens: the live device drawing without traffic arcs or zoom controls.
function deviceImage(cls = '') {
  if (!S || !S.model || !S.cfg) return '';
  const keep = S.logs, side = devSide; S.logs = []; devSide = 'front'; let h;
  try { h = deviceView(); } catch (e) { return ''; } finally { S.logs = keep; devSide = side; }
  const m = /<svg[\s\S]*<\/svg>/.exec(h); if (!m) return '';
  const svg = m[0].replace(/<text[^>]*class="dflbl"[^>]*>[\s\S]*?<\/text>/, '').replace(/ width="\d+"/, ' width="100%"')
    .replace(/viewBox="(-?\d+) (-?\d+) (\d+) (\d+)"/, (a, x, y, w, hh) => `viewBox="${x} ${y} ${w} ${Math.max(40, +hh - 56)}"`);
  const vw = +(/viewBox="-?\d+ -?\d+ (\d+)/.exec(svg) || [0, 860])[1];
  return `<div class="devimg ${cls}" style="max-width:${Math.min(860, Math.round(vw * 1.25))}px">${svg}</div>`;
}
function devFit() { const w = $('#devwrap'), s = w && w.querySelector('svg'); if (!s) return; const vbW = +s.getAttribute('viewBox').split(' ')[2]; devZoom = Math.max(.4, Math.min(1.3, (w.clientWidth - 8) / vbW)); }
document.addEventListener('scroll', e => { if (e.target && e.target.id === 'devwrap') devScroll = e.target.scrollLeft; }, true);


// ---------- footprints: activity trail + change markers (eye button) ----------
let fpOpen = false, fpMark = localStorage.getItem('fwemu.fpmark') === '1', fpFilter = 'all';
const FP_KIND = { cfg: ['✎', 'Config'], cli: ['>_', 'CLI'], nav: ['◎', 'Page'], sys: ['⏻', 'System'], login: ['⚿', 'Login'], del: ['🗑', 'Delete'] };
const FOOT_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><ellipse cx="7" cy="10.4" rx="3.3" ry="4.6"/><circle cx="4.2" cy="3.6" r="1.25"/><circle cx="6.6" cy="2.6" r="1.25"/><circle cx="9" cy="2.9" r="1.15"/><circle cx="11" cy="4.2" r="1.05"/><circle cx="12.2" cy="6.1" r=".95"/></svg>';
const EYE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><g class="lid"><path class="eye-out" d="M2 12s3.6-6.6 10-6.6S22 12 22 12s-3.6 6.6-10 6.6S2 12 2 12z"/><g class="iris"><circle cx="12" cy="12" r="3.6"/><circle class="glint" cx="13.3" cy="10.7" r="1.05"/></g></g></svg>';
const maskCmd = (v, pr) => /password/i.test(pr || '') ? '********' : v.replace(/\b(pass(word|wd)?|psksecret|secret|psk|key)(\s+)\S+/gi, '$1$3********');
function foot(kind, msg, pg) {
  if (!S || !S.model || !S.cfg) return;
  S.fp = S.fp || []; const last = S.fp[0], where = pg === undefined ? page : pg;
  if (kind === 'nav' && last && last.kind === 'nav' && last.page === where) return;
  S.fp.unshift({ t: ts(), kind, msg, page: where || '' }); if (S.fp.length > 400) S.fp.length = 400;
  eyePing(); if (fpOpen) fpRender();
}
const FP_IGN = new Set(['uuid', 'hits', 'bytes', 'rx', 'tx']);
const fpNorm = o => JSON.stringify(o, (k, v) => FP_IGN.has(k) ? undefined : v);
const FP_COLL = { policies: ['policies', o => o.id, 'Policies'], addresses: ['addresses', o => o.name, 'Addresses'], services: ['services', o => o.name, 'Services'], routes: ['routes', o => o.id, 'Routes'], interfaces: ['interfaces', o => o.name, 'Interfaces'], vpn: ['vpn', o => o.name, 'VPN tunnels'], users: ['users', o => o.name, 'Users'], vlans: ['vlans', o => o.id, 'VLANs'] };
const FP_SET = ['hostname', 'timezone', 'dns1', 'dns2', 'idle', 'alias', 'theme', 'sport', 'sshport', 'httpsRedirect', 'dnsProto', 'enablePass', 'sameSecInter', 'sameSecIntra'];
function fpDiff() {
  const base = S.base || (S.base = JSON.parse(JSON.stringify(defaultConfig(S.model)))), out = {};
  Object.entries(FP_COLL).forEach(([pg, [coll, key, label]]) => {
    const B = new Map((base[coll] || []).map(o => [String(key(o)), o])), C = new Map((S.cfg[coll] || []).map(o => [String(key(o)), o]));
    const added = [], edited = [], removed = [];
    C.forEach((o, k) => { if (!B.has(k)) added.push(k); else if (fpNorm(o) !== fpNorm(B.get(k))) edited.push(k); });
    B.forEach((o, k) => { if (!C.has(k)) removed.push(k); });
    out[pg] = { label, added, edited, removed };
  });
  const sk = FP_SET.filter(k => fpNorm(S.cfg[k]) !== fpNorm(base[k])).concat(fpNorm(S.cfg.admin) !== fpNorm(base.admin) ? ['admin password'] : []);
  out.settings = { label: 'System settings', added: [], edited: sk, removed: [] };
  return out;
}
function fpApply() {
  $$('.fpm').forEach(e => e.remove()); $$('.fpdot').forEach(e => e.remove()); $$('#page tr.fp-new,#page tr.fp-mod').forEach(r => r.classList.remove('fp-new', 'fp-mod'));
  if (!fpMark || !S.cfg || !authed) return;
  const D = fpDiff();
  Object.entries(D).forEach(([pg, d]) => { const n = d.added.length + d.edited.length + d.removed.length; const a = $(`.nav a[data-p="${pg}"]`); if (n && a) a.insertAdjacentHTML('beforeend', `<span class="fpdot" title="${n} change(s) by you">${n}</span>`); });
  const d = D[page]; if (!d) return;
  $$('#page tbody tr').forEach(tr => {
    const el = tr.dataset.id !== undefined ? tr : tr.querySelector('[data-id],[data-n]'); if (!el) return;
    const k = String(el.dataset.id ?? el.dataset.n), st = d.added.includes(k) ? 'new' : d.edited.includes(k) ? 'mod' : null;
    const td = tr.querySelector('td'); if (!st || !td) return;
    tr.classList.add('fp-' + st); td.insertAdjacentHTML('afterbegin', `<span class="fpm ${st}" title="${st === 'new' ? 'Added by you' : 'Changed by you'}">${FOOT_SVG}</span>`);
  });
}
function eyeBtn() { const n = Math.max(0, (S.fp || []).length - (S.fpSeen || 0)); return `<button class="eyebtn ${fpMark ? 'mark' : ''}" data-act="fp" title="Footprints — your activity trail and changes" aria-label="Footprints${n ? `, ${n} new` : ''}">${EYE_SVG}<b class="eyebadge" ${n ? '' : 'hidden'}>${n > 99 ? '99+' : n}</b></button>`; }
function eyePing() {
  const b = $('.eyebtn'); if (!b) return; const n = Math.max(0, (S.fp || []).length - (S.fpSeen || 0)), bd = b.querySelector('.eyebadge');
  if (fpOpen) { S.fpSeen = (S.fp || []).length; bd.hidden = true; } else { bd.hidden = !n; bd.textContent = n > 99 ? '99+' : n; }
  b.classList.remove('ping'); void b.offsetWidth; b.classList.add('ping'); clearTimeout(eyePing.t); eyePing.t = setTimeout(() => b.classList.remove('ping'), 1300);
}
function fpRender() {
  let p = $('#fp-panel'); if (!p) { p = document.createElement('aside'); p.id = 'fp-panel'; p.setAttribute('aria-label', 'Footprints'); document.body.appendChild(p); }
  if (!fpOpen) { p.classList.remove('open'); return; }
  S.fpSeen = (S.fp || []).length; const b = $('.eyebtn .eyebadge'); if (b) b.hidden = true;
  const D = fpDiff(), list = (S.fp || []).filter(f => fpFilter === 'all' || f.kind === fpFilter || (fpFilter === 'cfg' && f.kind === 'del'));
  const chips = Object.entries(D).filter(([, d]) => d.added.length + d.edited.length + d.removed.length).map(([pg, d]) => `<button class="fpchip" data-act="fp-go" data-p="${pg}" title="${esc([...d.added.map(x => '+ ' + x), ...d.edited.map(x => '~ ' + x), ...d.removed.map(x => '− ' + x)].join('\n'))}"><b>${esc(d.label)}</b>${d.added.length ? `<span class="a">+${d.added.length}</span>` : ''}${d.edited.length ? `<span class="m">~${d.edited.length}</span>` : ''}${d.removed.length ? `<span class="r">−${d.removed.length}</span>` : ''}</button>`).join('');
  p.innerHTML = `<div class="fph"><span class="fpeye">${EYE_SVG}</span><div><b>Footprints</b><div class="muted">${esc(S.cfg.hostname)} · ${esc(MODELS[S.model].name)}</div></div><span class="grow"></span><button class="btn sm" data-act="fp" aria-label="Close footprints">✕</button></div>
    <label class="fptog"><button class="fsw2 ${fpMark ? 'on' : ''}" data-act="fp-mark" aria-pressed="${fpMark}"><i></i></button><span>Show change markers<small>Footprint badges on rows you added or changed, counts in the menu</small></span></label>
    <h4>Changes from factory default</h4><div class="fpchips">${chips || '<span class="muted">No changes yet — this device is at factory defaults.</span>'}</div>
    <h4>Activity trail <span class="muted">(${(S.fp || []).length})</span></h4>
    <div class="fpfilt" role="group" aria-label="Filter">${[['all', 'All'], ['cfg', 'Config'], ['cli', 'CLI'], ['nav', 'Pages'], ['sys', 'System']].map(([k, l]) => `<button class="${fpFilter === k ? 'on' : ''}" data-act="fp-filter" data-f="${k}">${l}</button>`).join('')}</div>
    <ol class="fplist">${list.slice(0, 200).map(f => `<li class="k-${f.kind}${f.page && pagesFor()[f.page] ? ' go' : ''}" ${f.page && pagesFor()[f.page] ? `data-act="fp-go" data-p="${f.page}"` : ''}><span class="fpi">${FP_KIND[f.kind] ? FP_KIND[f.kind][0] : '•'}</span><span class="fpm2">${esc(f.msg)}<small>${f.t.slice(11)} · ${FP_KIND[f.kind] ? FP_KIND[f.kind][1] : f.kind}${f.page && TITLES()[f.page] ? ' · ' + esc(TITLES()[f.page]) : ''}</small></span></li>`).join('') || '<li class="muted">No footprints yet.</li>'}</ol>
    <div class="fpfoot"><button class="btn sm" data-act="fp-clear">Clear trail</button><span class="muted">Markers compare against factory defaults</span></div>`;
  p.classList.add('open');
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && fpOpen) { fpOpen = false; fpRender(); } });

// ---------- pages ----------
// ---------- live console log window (firewall dashboards) ----------
// Turns the device's own log entries into lines in the vendor's native log format.
function fwLogLine(l) {
  const k = MODELS[S.model].v, host = S.cfg.hostname, d = new Date((l.t || ts()).replace(' ', 'T') + 'Z'), p2 = n => String(n).padStart(2, '0');
  const D = `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`, T = `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()], SYS = `${MON} ${String(d.getUTCDate()).padStart(2)} ${T}`;
  const m = /^(\S+) -> (\S+?):(\S+) (\S+)$/.exec(l.msg || ''), act = l.action === 'accept', pr = m ? m[4].toLowerCase() : '', pn = { tcp: 6, udp: 17, icmp: 1 }[pr] || 0;
  const sp = 1024 + ((m ? m[1].length * 977 + (+m[3] || 0) : 7) % 60000);
  if (l.type === 'traffic' && m) {
    const [, src, dst, port] = m;
    if (k === 'fgt') return `date=${D} time=${T} devname="${host}" logid="0000000013" type="traffic" subtype="forward" level="notice" srcip=${src} srcport=${sp} srcintf="${l.srcintf || ''}" dstip=${dst} dstport=${port} dstintf="${l.dstintf || ''}" proto=${pn} service="${l.svc || ''}" policyid=${l.policy} action="${act ? 'accept' : 'deny'}"`;
    if (k === 'pan') return `${SYS} ${host} 1,${D.replace(/-/g, '/')} ${T},TRAFFIC,end,from=${l.srcintf || ''},to=${l.dstintf || ''},src=${src},dst=${dst},sport=${sp},dport=${port},proto=${pr},rule=${l.policy},app=${l.svc || 'incomplete'},action=${act ? 'allow' : 'deny'}`;
    if (k === 'sfos') return `device="SFW" date=${D} time=${T} log_type="Firewall" log_component="Firewall Rule" log_subtype="${act ? 'Allowed' : 'Denied'}" status="${act ? 'Allow' : 'Deny'}" fw_rule_id=${l.policy} src_ip=${src} src_port=${sp} dst_ip=${dst} dst_port=${port} protocol="${pr.toUpperCase()}" in_interface="${l.srcintf || ''}"`;
    if (k === 'pf') return `${SYS} ${host} filterlog[${rnd(10000, 99999)}]: ${l.policy},,,${rnd(1e9, 1.9e9)},${l.srcintf || ''},match,${act ? 'pass' : 'block'},in,4,0x0,,64,${rnd(1, 65000)},0,DF,${pn},${pr},60,${src},${dst},${sp},${port},0`;
    if (k === 'asa') return act ? `${SYS} ${d.getUTCFullYear()}: %ASA-6-302013: Built inbound ${pr.toUpperCase()} connection ${rnd(1000, 99999)} for ${l.srcintf || 'inside'}:${src}/${sp} (${src}/${sp}) to ${l.dstintf || 'outside'}:${dst}/${port} (${dst}/${port})` : `${SYS} ${d.getUTCFullYear()}: %ASA-4-106023: Deny ${pr} src ${l.srcintf || 'inside'}:${src}/${sp} dst ${l.dstintf || 'outside'}:${dst}/${port} by access-group "${l.policy}"`;
  }
  const msg = l.msg || '';
  if (k === 'fgt') return `date=${D} time=${T} devname="${host}" logid="0100032001" type="event" subtype="${l.sub || 'system'}" level="information" msg="${msg}"`;
  if (k === 'pan') return `${SYS} ${host} 1,${D.replace(/-/g, '/')} ${T},SYSTEM,${l.sub || 'general'},informational,"${msg}"`;
  if (k === 'sfos') return `device="SFW" date=${D} time=${T} log_type="Event" log_component="${(l.sub || 'System')}" status="Successful" message="${msg}"`;
  if (k === 'pf') return `${SYS} ${host} ${l.sub || 'php-fpm'}[${rnd(100, 999)}]: ${msg}`;
  if (k === 'asa') return `${SYS} ${d.getUTCFullYear()}: %ASA-5-111008: User 'admin' executed ${l.sub || 'event'}: ${msg}`;
  return `${T} ${msg}`;
}
function fwTermCard() {
  const lines = (S.logs || []).slice(0, 16).reverse().map(fwLogLine);
  return `<div class="card termcard" aria-label="Live console log"><div class="termbar"><i></i><i></i><i></i><span>${esc(S.cfg.hostname)} — console log</span><em>● live</em></div><div class="termlog">${lines.map(l => `<div title="${esc(l)}">${esc(l)}</div>`).join('')}<div><span class="termcur">█</span></div></div></div>`;
}

const PAGES = {
  dashboard() {
    const m = MODELS[S.model], c = S.cfg, f = S.flow, L = a => a[a.length - 1];
    const topPol = [...c.policies].sort((a, b) => b.hits - a.hits).slice(0, 5);
    return `<h2>Dashboard</h2><div class="grid">
    <div class="card"><h3 style="margin-bottom:10px">System Information</h3><dl class="kv"><dt>Hostname</dt><dd>${esc(c.hostname)}</dd><dt>Model</dt><dd>${m.name}</dd><dt>Serial</dt><dd class="mono">${c.serial}</dd><dt>Firmware</dt><dd>${V().fw}</dd><dt>Mode</dt><dd>${V().mode}</dd><dt>Uptime</dt><dd>${ago(S.boot)}</dd><dt>vCPU / RAM</dt><dd>${m.cpu} cores / ${m.ram} GB</dd><dt>Timezone</dt><dd>${esc(c.timezone)}</dd></dl></div>
    <div class="card"><h3>Resources</h3><div class="row" style="justify-content:space-between;margin-top:8px"><span>CPU</span><b>${L(f.cpu)}%</b></div>${spark(f.cpu)}<div class="row" style="justify-content:space-between"><span>Memory</span><b>${L(f.mem)}%</b></div><div class="meter"><b style="width:${L(f.mem)}%"></b></div><div class="row" style="justify-content:space-between"><span>Sessions</span><b>${L(f.ses)} / ${m.sess}</b></div>${spark(f.ses, Math.max(...f.ses, 60))}</div>
    ${fwTermCard()}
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
  if (a.startsWith('labs-') && window.LABS) { LABS.act(a, d, t, e); return; }
  if (a.startsWith('lab-') && window.LAB) { LAB.act(a, d, t, e); return; }
  if (a.startsWith('room-') && window.ROOM) { ROOM.act(a, d, t, e); return; }
  if (a.startsWith('draw-') && window.DRAW) { DRAW.act(a, d, t, e); return; }
  if (a.startsWith('hands-') && window.HANDS) { HANDS.act(a, d, t, e); return; }
  const pol = () => S.cfg.policies.find(p => p.id === +d.id);
  switch (a) {
    case 'nav': navOpen = !navOpen; $('.shell')?.classList.toggle('open', navOpen); break;
    case 'go': page = d.p; navOpen = false; render(); foot('nav', `Visited ${TITLES()[d.p] || d.p}`, d.p); break;
    case 'fp': fpOpen = !fpOpen; if (fpOpen && aiOpen) { aiOpen = false; aiPanelRender(); } fpRender(); eyePing(); break;
    case 'ai-open': aiOpen = !aiOpen; if (aiOpen) { if (fpOpen) { fpOpen = false; fpRender(); } aiHealth = null; aiPanelRender(); aiCheck(); setTimeout(() => $('#aiq')?.focus(), 30); } else aiPanelRender(); break;
    case 'ai-tool': aiTool = d.t; localStorage.setItem('fwemu.aipanel', aiTool); aiPanelRender(); break;
    case 'ai-send': aiAsk(($('#aiq') || {}).value); break;
    case 'ai-chip': aiAsk(d.q); break;
    case 'ai-clear': aiChats[S.model] = []; aiPanelRender(); break;
    case 'ai-copy': { const c = (aiChats[S.model] || [])[+d.i]; if (c && navigator.clipboard) navigator.clipboard.writeText(c.a).then(() => toast('Copied'), () => toast('Copy failed')); break; }
    case 'fp-mark': fpMark = !fpMark; localStorage.setItem('fwemu.fpmark', fpMark ? '1' : '0'); $('.eyebtn')?.classList.toggle('mark', fpMark); fpApply(); fpRender(); break;
    case 'fp-filter': fpFilter = d.f; fpRender(); break;
    case 'fp-go': if (pagesFor()[d.p]) { page = d.p; render(); } break;
    case 'fp-clear': if (confirm('Clear the activity trail for this device? (Change markers are not affected.)')) { S.fp = []; S.fpSeen = 0; save(); fpRender(); eyePing(); } break;
    case 'navg': navCollapsed.has(d.g) ? navCollapsed.delete(d.g) : navCollapsed.add(d.g); t.parentElement.classList.toggle('collapsed'); break;
    case 'theme': setTheme(theme() === 'dark' ? 'light' : 'dark'); render(); break;
    case 'logout': authed = false; sessionStorage.removeItem('fwemu.auth'); render(); break;
    case 'hq-go': hqOpen = false; powerOn(d.id); break;
    case 'hl': homeLayer = d.k; homeVendor = ''; renderHome(); break;
    case 'cat': homeCat = d.k; homeLayer = ''; homeVendor = ''; homeQ = ''; localStorage.setItem('emu.cat', d.k); renderHome(); break;
    case 'layout': homeLayout = d.k; localStorage.setItem('emu.hlayout', d.k); renderHome(); break;
    case 'hv': homeVendor = d.k; renderHome(); break;
    case 'sel': selModel = d.id; renderSelect(); break;
    case 'pwr': { if (t.classList.contains('on')) break; t.classList.add('on'); t.closest('.mcard').classList.add('booting'); const id = d.id; setTimeout(() => { powerOn(id, true); doBoot(); }, 750); break; }
    case 'dside': devSide = ['back', 'both'].includes(d.s) ? d.s : 'front'; renderPage(); break;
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
    if (e.key === 'Enter') { const v = inp.value; out.textContent += prompt() + (/password/i.test(pr.textContent) ? '' : v) + '\n'; inp.value = ''; if (v.trim()) { cli.hist.push(v); cli.hi = cli.hist.length; foot('cli', maskCmd(v, pr.textContent), ''); } if (aiCmd(v, pr.textContent, out, t)) { pr.textContent = prompt(); t.scrollTop = t.scrollHeight; return; } const r = execCli(v); if (r) out.textContent += r + '\n'; pr.textContent = prompt(); t.scrollTop = t.scrollHeight; }
    else if (e.key === '?' && V().cli.help) { e.preventDefault(); out.textContent += prompt() + inp.value + '?\n' + V().cli.help(inp.value) + '\n'; t.scrollTop = t.scrollHeight; }
    else if (e.key === 'Tab' && V().cli.complete) { e.preventDefault(); const r = V().cli.complete(inp.value); if (r.list) { out.textContent += prompt() + inp.value + '\n' + r.list + '\n'; t.scrollTop = t.scrollHeight; } if (r.value !== undefined) inp.value = r.value; }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (cli.hi > 0) inp.value = cli.hist[--cli.hi]; }
    else if (e.key === 'ArrowDown') { e.preventDefault(); inp.value = cli.hist[++cli.hi] || ''; }
  };
}


// ---------- AI assistants: shell-gpt (sgpt) and vity via the local bridge (tools/ai-bridge.py) ----------
const AI_URL = () => (localStorage.getItem('fwemu.aibridge') || 'http://127.0.0.1:8181').replace(/\/$/, '');
const AI_HELP = `AI assistants (shell-gpt / vity) — answers come from your local tools, nothing is executed for you.
  sgpt <question>      ask shell-gpt          e.g.  sgpt how do I allow SSH from LAN to DMZ?
  vity <question>      ask vity               e.g.  vity explain the last error
  ai <question>        ask the default tool
  ai status            check the bridge and which tools are installed
  ai use sgpt|vity     choose the default tool for 'ai'
  ai bridge <url>      bridge address (now: ${AI_URL()})
Setup: run  python3 tools/ai-bridge.py  in the project folder (see README → AI assistants).`;
const AI_DOWN = () => `✖ AI bridge not reachable at ${AI_URL()}
  Start it in a terminal from the project folder:   python3 tools/ai-bridge.py
  (The emulator page must be opened from http://localhost:8180 or an origin listed in EMULAB_AI_ORIGINS.)`;
async function aiFetch(path, body) {
  const r = await fetch(AI_URL() + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-EmulatorLab': '1' }, body: JSON.stringify(body) } : { cache: 'no-store' });
  return r.json();
}
function aiPrompt(q, pr, termText) {
  const m = MODELS[S.model], recent = termText.split('\n').slice(-40).join('\n').slice(-4000);
  return `You are a network security instructor helping a student who is practising on a firewall CLI emulator.
Device: ${m.name} (${V().label}), firmware ${V().fw.replace(' (emulated)', '')}. Hostname: ${S.cfg.hostname}.
The student is at ${/^(CLI prompt|web GUI page)/.test(pr) ? pr : `this CLI prompt: "${pr.trim()}"`}
Recent context (most recent last):
-----
${recent}
-----
Question: ${q}

Answer concisely. When commands are needed, give the exact ${V().label} CLI commands to type (or GUI steps if the student is in the web GUI), one per line, in the order to enter them. Do not give Linux shell commands unless asked.`;
}
// Returns true when the line was an AI command (handled asynchronously).
function aiCmd(line, pr, out, term) {
  const mm = /^\s*(sgpt|vity|ai)(?:\s+([\s\S]*))?$/i.exec(line);
  if (!mm || /password/i.test(pr)) return false;
  const cmd = mm[1].toLowerCase(), q = (mm[2] || '').trim();
  const print = s => { out.textContent += s + '\n'; term.scrollTop = term.scrollHeight; };
  if (!q || /^(help|-h|--help|\?)$/i.test(q)) { print(AI_HELP); return true; }
  if (cmd === 'ai' && /^use\s+/i.test(q)) { const t = q.split(/\s+/)[1]; if (!['sgpt', 'vity'].includes(t)) { print('usage: ai use sgpt|vity'); return true; } localStorage.setItem('fwemu.aitool', t); print(`default AI tool: ${t}`); return true; }
  if (cmd === 'ai' && /^bridge\b/i.test(q)) { const u = q.split(/\s+/)[1]; if (!u || !/^https?:\/\//.test(u)) { print(`bridge: ${AI_URL()}\nusage: ai bridge http://127.0.0.1:8181`); return true; } localStorage.setItem('fwemu.aibridge', u); print(`AI bridge set to ${AI_URL()}`); return true; }
  const termText = out.textContent;
  (async () => {
    let health;
    try { health = await aiFetch('/health'); } catch (e) { print(AI_DOWN()); return; }
    const have = health.tools || {};
    if (cmd === 'ai' && /^status$/i.test(q)) { print(`AI bridge: ${AI_URL()} (connected)\n  sgpt: ${have.sgpt || 'not installed'}\n  vity: ${have.vity || 'not installed'}\n  default for 'ai': ${localStorage.getItem('fwemu.aitool') || 'first installed'}`); return; }
    let tool = cmd;
    if (cmd === 'ai') { const pref = localStorage.getItem('fwemu.aitool'); tool = pref && have[pref] ? pref : have.sgpt ? 'sgpt' : have.vity ? 'vity' : 'sgpt'; }
    if (!have[tool]) { print(`✖ ${tool} is not installed on the bridge machine (pipx install ${tool === 'sgpt' ? 'shell-gpt' : 'vity'}), then restart the bridge.`); return; }
    print(`⏳ asking ${tool}…`);
    try {
      const r = await aiFetch('/ask', { tool, prompt: aiPrompt(q, pr, termText) });
      print(r.ok ? `┌─ ${tool} ───────────────────────────────\n${r.output || '(no answer)'}\n└─ suggestions only: type the commands yourself` : `✖ ${tool}: ${r.error}`);
    } catch (e) { print(AI_DOWN()); }
  })();
  return true;
}


// ---------- Ask AI panel (top-bar button) ----------
let aiOpen = false, aiTool = localStorage.getItem('fwemu.aipanel') || 'auto', aiBusy = false, aiHealth = null;
const aiChats = {}; // per model: [{q, a, tool, ok, t}]
const AI_SPARK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="s1" d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9z"/><path class="s2" d="M19 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/></svg>';
const aiBtn = () => `<button class="aibtn" data-act="ai-open" title="Ask AI (shell-gpt / vity)" aria-label="Ask AI">${AI_SPARK}<span>Ask AI</span></button>`;
function aiContext() {
  const tout = document.getElementById('tout'), pr = document.getElementById('pr');
  if (tout && pr && tout.offsetParent !== null) return { where: `CLI prompt "${pr.textContent.trim()}"`, recent: tout.textContent };
  const pg = document.getElementById('page'), txt = pg ? pg.innerText.replace(/\n{2,}/g, '\n') : '';
  return { where: `web GUI page "${TITLES()[page] || page}"`, recent: 'Visible page content:\n' + txt };
}
function aiPanelRender() {
  let p = $('#ai-panel'); if (!p) { p = document.createElement('aside'); p.id = 'ai-panel'; p.setAttribute('aria-label', 'Ask AI'); document.body.appendChild(p); }
  if (!aiOpen) { p.classList.remove('open'); return; }
  const chat = aiChats[S.model] || [], h = aiHealth;
  const status = !h ? '<span class="aidot wait"></span>Checking bridge…' : h.down ? `<span class="aidot bad"></span>Bridge offline — run <code>python3 tools/ai-bridge.py</code>` : `<span class="aidot ok"></span>Bridge connected · sgpt ${h.tools.sgpt ? '✔' : '✖'} · vity ${h.tools.vity ? '✔' : '✖'}`;
  const ctx = aiContext();
  const chips = ['Explain this screen', 'What should I configure next?', 'Explain my last error', `How do I allow SSH from LAN to DMZ on this ${MODELS[S.model].name}?`];
  p.innerHTML = `<div class="fph"><span class="aiico">${AI_SPARK}</span><div><b>Ask AI</b><div class="muted">${esc(MODELS[S.model].name)} · ${esc(ctx.where)}</div></div><span class="grow"></span><button class="btn sm" data-act="ai-open" aria-label="Close Ask AI">✕</button></div>
    <div class="aistat">${status}</div>
    <div class="fpfilt aitools" role="group" aria-label="AI tool">${[['auto', 'Auto'], ['sgpt', 'shell-gpt'], ['vity', 'vity']].map(([k, l]) => `<button class="${aiTool === k ? 'on' : ''}" data-act="ai-tool" data-t="${k}">${l}</button>`).join('')}</div>
    <div class="aimsgs" id="aimsgs">${chat.length ? chat.map((c, i) => `<div class="aiq">${esc(c.q)}</div><div class="aia ${c.ok === false ? 'err' : ''}">${c.a === null ? '<span class="aityping"><i></i><i></i><i></i></span>' : `<pre>${esc(c.a)}</pre>`}<div class="aimeta">${c.tool ? esc(c.tool) + ' · ' : ''}${c.t}${c.a && c.ok !== false ? ` · <button class="aicopy" data-act="ai-copy" data-i="${i}">Copy</button>` : ''}</div></div>`).join('') : `<div class="aiempty">Ask about this device, the page you're on, or the CLI. Answers are suggestions only — nothing is run for you.</div><div class="aichips">${chips.map(c => `<button data-act="ai-chip" data-q="${esc(c)}">${esc(c)}</button>`).join('')}</div>`}</div>
    <form class="aiform" id="aiform" onsubmit="return false"><textarea id="aiq" rows="3" placeholder="Ask about this firewall… (Ctrl+Enter to send)" aria-label="Question"></textarea><div class="row"><span class="muted aihint">Context: device, ${ctx.where.startsWith('CLI') ? 'CLI prompt + recent output' : 'current page'}</span><span class="grow"></span>${chat.length ? '<button type="button" class="btn sm" data-act="ai-clear">Clear</button>' : ''}<button class="btn sm pri" data-act="ai-send" ${aiBusy ? 'disabled' : ''}>${aiBusy ? 'Asking…' : 'Ask ✦'}</button></div></form>`;
  p.classList.add('open'); const m = $('#aimsgs'); if (m) m.scrollTop = m.scrollHeight;
}
async function aiCheck() { try { aiHealth = await aiFetch('/health'); if (!aiHealth.ok) aiHealth = { down: true }; } catch (e) { aiHealth = { down: true }; } if (aiOpen) aiPanelRender(); }
async function aiAsk(q) {
  q = (q || '').trim(); if (!q || aiBusy) return;
  const chat = aiChats[S.model] = aiChats[S.model] || [], item = { q, a: null, tool: '', t: ts().slice(11) }; chat.push(item);
  aiBusy = true; aiPanelRender(); foot('cli', `Asked AI: ${q}`, '');
  try {
    const h = await aiFetch('/health'); aiHealth = h; const have = h.tools || {};
    const tool = aiTool !== 'auto' ? aiTool : have.sgpt ? 'sgpt' : have.vity ? 'vity' : 'sgpt'; item.tool = tool;
    if (!have[tool]) { item.ok = false; item.a = `${tool} is not installed on the bridge machine.\nInstall it:  pipx install ${tool === 'sgpt' ? 'shell-gpt' : 'vity'}  — then restart the bridge.`; }
    else { const c = aiContext(); const r = await aiFetch('/ask', { tool, prompt: aiPrompt(q, c.where, c.recent) }); item.ok = !!r.ok; item.a = r.ok ? (r.output || '(no answer)') : r.error; }
  } catch (e) { aiHealth = { down: true }; item.ok = false; item.a = AI_DOWN(); }
  aiBusy = false; aiPanelRender();
}
document.addEventListener('keydown', e => {
  if (e.target && e.target.id === 'aiq' && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); aiAsk(e.target.value); }
  if (e.key === 'Escape' && aiOpen) { aiOpen = false; aiPanelRender(); }
});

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

// ---------- About popup: click the logo ----------
function showAbout() {
  let d = $('#about');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'about'; d.className = 'aboutdlg'; document.body.appendChild(d);
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-about-close]')) d.close(); });
  }
  d.innerHTML = `<div class="abhead"><img src="icon.svg" alt=""><div><h2>Network Emulator Lab</h2><span class="muted">Network &amp; security training emulator</span></div><button class="btn sm" data-about-close aria-label="Close">✕</button></div>
  <dl class="abmeta"><dt>Created by</dt><dd>SSK BLUM</dd><dt>Email</dt><dd><a href="mailto:soorajsknairqa@gmail.com">soorajsknairqa@gmail.com</a></dd></dl>
  <h3>About this application</h3>
  <p>A browser-based lab for learning networking and security. Power on virtual firewalls, switches, routers, access points, load balancers, IDS/IPS sensors, IP cameras, NVRs, access-control, biometric and building-management devices and practise with vendor-style web GUIs and CLIs.</p>
  <p>Build networks in the <b>Hands On Lab</b>, <b>Virtual Network</b> and <b>Server Room</b>, follow guided labs and troubleshooting cards, and watch traffic, backend working and configuration changes live.</p>
  <p class="muted" style="font-size:12px">Plain HTML, CSS and JavaScript with no build step, installable and works offline. Unofficial training tool: not affiliated with any vendor; specifications and outputs are approximate and for learning only.</p>
  <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn pri" data-about-close>Close</button></div>`;
  if (!d.open) d.showModal();
}
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.lgbrand, .side .brand')) { e.preventDefault(); showAbout(); } });

// ---------- zoom / pan / fit for SVG canvases (Hands On Lab, Virtual Network) ----------
// st = { v: null | {x,y,w,h} } is owned by the caller so the view survives re-renders.
function zoomPt(svg, e) { const m = svg.getScreenCTM(); if (!m) return { x: 0, y: 0 }; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return { x: p.x, y: p.y }; }
function zoomInit(svg, st, W, H, boxes) {
  if (!svg) return; const host = svg.parentElement;
  const base = () => { const r = svg.getBoundingClientRect(), ar = r.width && r.height ? r.width / r.height : W / H; return { ar, w: W, h: W / ar }; };
  const cur = () => st.v || (() => { const b = base(); return { x: (W - b.w) / 2, y: (H - b.h) / 2, w: b.w, h: b.h }; })();
  const zoomAt = (f, cx, cy) => { const v = cur(), w = Math.max(W / 6, Math.min(W * 2, v.w / f)), k = w / v.w, h = v.h * k; st.v = { x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k, w, h }; svg.setAttribute('viewBox', `${st.v.x} ${st.v.y} ${w} ${h}`); const p = host.querySelector('.zpct'); if (p) p.textContent = Math.round(W / w * 100) + '%'; };
  const fit = () => {
    const bs = boxes(); if (!bs.length) { st.v = null; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); return setPct(); }
    const x0 = Math.min(...bs.map(b => b[0] - b[2] / 2)) - 50, x1 = Math.max(...bs.map(b => b[0] + b[2] / 2)) + 50, y0 = Math.min(...bs.map(b => b[1] - b[3] / 2)) - 50, y1 = Math.max(...bs.map(b => b[1] + b[3] / 2)) + 50;
    const b = base(); let w = x1 - x0, h = y1 - y0; if (w / h < b.ar) w = h * b.ar; else h = w / b.ar;
    const sc = Math.max(W / 2.5, Math.min(W * 2, w)) / w; w *= sc; h *= sc;
    st.v = { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - h / 2, w, h }; svg.setAttribute('viewBox', `${st.v.x} ${st.v.y} ${w} ${h}`); setPct();
  };
  const setPct = () => { const p = host.querySelector('.zpct'); if (p) p.textContent = Math.round(W / (st.v ? st.v.w : base().w) * 100) + '%'; };
  const reset = () => { st.v = null; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); setPct(); };
  if (st.v) svg.setAttribute('viewBox', `${st.v.x} ${st.v.y} ${st.v.w} ${st.v.h}`);
  host.style.position = 'relative'; host.querySelectorAll('.zctl').forEach(z => z.remove());
  const c = document.createElement('div'); c.className = 'zctl'; c.setAttribute('role', 'group'); c.setAttribute('aria-label', 'Zoom');
  c.innerHTML = '<button type="button" data-z="out" title="Zoom out" aria-label="Zoom out">−</button><button type="button" class="zpct" data-z="reset" title="Reset to 100%">100%</button><button type="button" data-z="in" title="Zoom in" aria-label="Zoom in">+</button><button type="button" data-z="fit" title="Best fit: show every device" aria-label="Best fit">⤢ Fit</button>';
  c.addEventListener('pointerdown', e => e.stopPropagation());
  c.addEventListener('click', e => { const b = e.target.closest('[data-z]'); if (!b) return; e.stopPropagation(); const k = b.dataset.z; if (k === 'in') zoomAt(1.25, cur().x + cur().w / 2, cur().y + cur().h / 2); else if (k === 'out') zoomAt(1 / 1.25, cur().x + cur().w / 2, cur().y + cur().h / 2); else if (k === 'fit') fit(); else reset(); });
  host.appendChild(c); setPct();
  host.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const p = zoomPt(svg, e); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, p.x, p.y); }, { passive: false });
  // drag empty background to pan
  svg.addEventListener('pointerdown', e => {
    if (e.button || e.target.closest('[data-nid],.nd,[data-lid],.lnk')) return;
    const v0 = cur(), r = svg.getBoundingClientRect(), sx = e.clientX, sy = e.clientY; let moved = false;
    const mv = ev => { const dx = (ev.clientX - sx) * v0.w / r.width, dy = (ev.clientY - sy) * v0.h / r.height; if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 4) moved = true; if (!moved) return; st.v = { x: v0.x - dx, y: v0.y - dy, w: v0.w, h: v0.h }; svg.setAttribute('viewBox', `${st.v.x} ${st.v.y} ${st.v.w} ${st.v.h}`); svg.style.cursor = 'grabbing'; };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); svg.style.cursor = ''; };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  });
}

// ---------- simple scale zoom bar (Draw, Server Room): st = { z }, apply() resizes, fit() returns a scale ----------
function zoomBar(root, st, apply, fit, lo = .25, hi = 3) {
  if (!root) return; root.querySelectorAll('.zctl').forEach(z => z.remove());
  const c = document.createElement('div'); c.className = 'zctl zfix'; c.setAttribute('role', 'group'); c.setAttribute('aria-label', 'Zoom');
  c.innerHTML = '<button type="button" data-z="out" title="Zoom out" aria-label="Zoom out">−</button><button type="button" class="zpct" data-z="reset" title="Reset to 100%">100%</button><button type="button" data-z="in" title="Zoom in" aria-label="Zoom in">+</button><button type="button" data-z="fit" title="Best fit: show everything" aria-label="Best fit">⤢ Fit</button>';
  const set = z => { st.z = Math.max(lo, Math.min(hi, Math.round(z * 100) / 100)); apply(); c.querySelector('.zpct').textContent = Math.round(st.z * 100) + '%'; };
  c.addEventListener('click', e => { const b = e.target.closest('[data-z]'); if (!b) return; const k = b.dataset.z; if (k === 'in') set(st.z * 1.25); else if (k === 'out') set(st.z / 1.25); else if (k === 'fit') set(fit()); else set(1); });
  root.appendChild(c); set(st.z || 1); return { set };
}
