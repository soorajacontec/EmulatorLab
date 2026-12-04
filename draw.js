'use strict';
/* Draw: network diagram editor for Emulator Lab. Drop any kind of network device on a canvas, drag it,
   and connect devices with colour-coded links (copper, fibre, trunk, WAN, wireless, VPN, console, power).
   Diagrams are kept in localStorage and can be exported as SVG or PNG. Unofficial training tool. */
(() => {
  const KEY = 'emu.draws';
  const loadD = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  let draws = loadD();
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(draws)); } catch (e) { } };
  const DRAW = window.DRAW = { id: null };
  const NW = 100, NH = 70;

  // [key, label, icon, category key (for the model picker) or '']
  const T = (key, label, icon, cat = '') => ({ key, label, icon, cat });
  const GROUPS = {
    'Security & routing': [T('waf', 'WAF', '🧱'), T('proxy', 'Proxy / gateway', '🧿'), T('nac', 'NAC / RADIUS', '🪪'), T('siem', 'SIEM / syslog', '📊'), T('firewall', 'Firewall', '🛡', 'firewall'), T('router', 'Router', '🧭', 'router'), T('vpn', 'VPN gateway', '🔐'), T('loadbalancer', 'Load balancer', '⚖', 'loadbalancer'), T('ids', 'IDS / IPS', '🕵', 'ids'), T('tap', 'Network TAP', '🔍', 'tap')],
    'Switching & L1': [T('switch', 'L2 switch', '🔀', 'switch'), T('l3switch', 'L3 switch', '🔀', 'switch'), T('hub', 'Hub', '🔌', 'hub'), T('repeater', 'Repeater', '🔁', 'repeater'), T('bridge', 'Bridge', '🌉', 'bridge')],
    'Wireless & WAN links': [T('ap', 'Access point', '📶', 'ap'), T('wap', 'WAP', '📡', 'wap'), T('wlc', 'Wireless controller', '🎛', 'wireless'), T('mesh', 'Mesh node', '🕸'), T('p2p', 'P2P radio link', '📻'), T('cell', 'Cell tower / 5G', '🗼'), T('sat', 'Satellite', '🛰')],
    'Fibre & media': [T('mediaconv', 'Media converter', '🔄'), T('odf', 'Fibre ODF', '🧵'), T('splitter', 'Optical splitter', '🔱'), T('poe', 'PoE injector', '💡')],
    'Access & edge': [T('modem', 'Modem / ONT', '📠', 'modem'), T('gateway', 'Gateway', '🚪', 'gateway'), T('cloud', 'Internet / cloud', '☁'), T('isp', 'ISP / WAN', '🌐')],
    'Servers & storage': [T('server', 'Server', '🖧'), T('storage', 'NAS / storage', '💾'), T('san', 'SAN array', '🗄'), T('blade', 'Blade chassis', '▥'), T('db', 'Database', '🛢'), T('rack', 'Rack', '🗃'), T('ups', 'UPS', '🔋')],
    'Services': [T('web', 'Web server', '🌍'), T('mail', 'Mail server', '✉'), T('dns', 'DNS server', '🔤'), T('dhcp', 'DHCP server', '🏷'), T('ntp', 'NTP server', '🕐'), T('ad', 'Directory / AD', '🗂'), T('backup', 'Backup server', '🧰')],
    'Virtual & cloud': [T('vm', 'Virtual machine', '🧊'), T('hyper', 'Hypervisor host', '🏗'), T('container', 'Container / K8s', '📦'), T('vpc', 'Cloud VPC', '🏢'), T('cdn', 'CDN', '🌐'), T('dc', 'Data centre', '🏭'), T('branch', 'Branch site', '🏬'), T('site', 'Site / location', '📍'), T('remote', 'Remote user', '🧑')],
    'Endpoints': [T('pc', 'Desktop PC', '🖥'), T('laptop', 'Laptop', '💻'), T('phone', 'IP phone', '📞'), T('mobile', 'Mobile', '📱'), T('printer', 'Printer', '🖨'), T('camera', 'IP camera', '📹'), T('iot', 'IoT sensor', '🌡'), T('tv', 'Smart TV', '📺'), T('user', 'User', '👤'), T('tablet', 'Tablet', '📲'), T('pos', 'POS / kiosk', '🏧'), T('reader', 'Badge reader', '🔑'), T('conf', 'Conference unit', '🎙'), T('projector', 'Projector', '📽'), T('robot', 'Robot / machine', '🤖'), T('medical', 'Medical device', '🩺')],
    'Power & facility': [T('gen', 'Generator', '⛽'), T('ats', 'ATS / transfer sw.', '⇄'), T('env', 'Env. sensor', '💧'), T('fire', 'Fire suppression', '🧯')],
    'Rooms & control': [T('plc', 'PLC / controller', '⚙'), T('hmi', 'HMI / panel', '🖲'), T('nvr', 'NVR / DVR', '📼'), T('pbx', 'PBX / VoIP gw', '☎'), T('patch', 'Patch panel', '▦'), T('pdu', 'PDU', '⚡'), T('ac', 'Cooling / CRAC', '❄')],
    'Other': [T('note', 'Label / note', '📝')],
  };
  const TYPES = Object.fromEntries(Object.values(GROUPS).flat().map(t => [t.key, t]));
  const KINDS = {
    eth: { label: 'Ethernet (copper)', c: '#3b82f6', w: 2.5, d: '' },
    fiber: { label: 'Fibre', c: '#f59e0b', w: 3, d: '' },
    trunk: { label: 'Trunk / uplink', c: '#14b8a6', w: 4.5, d: '' },
    wan: { label: 'WAN / serial', c: '#ef4444', w: 2.8, d: '' },
    wifi: { label: 'Wireless', c: '#a855f7', w: 2.2, d: '6 5' },
    vpn: { label: 'VPN tunnel', c: '#22c55e', w: 2.8, d: '11 6' },
    console: { label: 'Console / mgmt', c: '#94a3b8', w: 2, d: '2 5' },
    power: { label: 'Power', c: '#eab308', w: 2, d: '9 3 2 3' },
  };
  let sel = null, pend = null, kind = 'eth', conn = false, flow = true, drag = null, details = localStorage.getItem('emu.drawdet') !== '0';
  const DET = [['sn', 'SN'], ['mac', 'MAC'], ['ip', 'IP'], ['uplink', 'Uplink'], ['rack', 'Rack']];
  const detLines = n => details && n.type !== 'note' ? DET.filter(([k]) => (n[k] || '').trim()).map(([k, l]) => `${l}: ${n[k].trim()}`) : [];
  let defSide = localStorage.getItem('emu.drawside') || 'right';
  const sideOf = n => ['right', 'left', 'below'].includes(n.side) ? n.side : defSide;
  // dims: w/h = the device box; panel (pw x ph) = details block beside it (right/left) or inside it (below); l/r = horizontal extent from the centre; bot = lowest point below the top edge
  const dims = n => {
    const L = detLines(n), sd = sideOf(n), tw = Math.max(0, ...L.map(x => x.length)) * 6.1;
    if (!L.length) return { w: NW, h: NH, L, sd, pw: 0, ph: 0, l: NW / 2, r: NW / 2, bot: NH };
    if (sd === 'below') { const w = Math.min(210, Math.max(NW, Math.round(tw + 18))), h = NH + L.length * 12 + 6; return { w, h, L, sd, pw: 0, ph: 0, l: w / 2, r: w / 2, bot: h }; }
    const pw = Math.min(230, Math.max(96, Math.round(tw + 16))), ph = L.length * 12 + 10;
    return { w: NW, h: NH, L, sd, pw, ph, l: NW / 2 + (sd === 'left' ? pw + 8 : 0), r: NW / 2 + (sd === 'right' ? pw + 8 : 0), bot: Math.max(NH, ph) };
  };
  // keep every device (and its details block) inside the canvas
  const normalise = d => { const need = Math.max(0, ...d.nodes.map(n => dims(n).l + 14 - n.x)); if (need > 0) { const sh = Math.ceil(need / 10) * 10; d.nodes.forEach(n => n.x += sh); } };
  const cur = () => draws.find(d => d.id === DRAW.id);
  const uid = p => p + Math.random().toString(36).slice(2, 8);
  DRAW.count = () => draws.length;

  // ---------- templates ----------
  function build(k) {
    const d = { id: uid('d'), name: ({ blank: 'New diagram', office: 'Small office', campus: 'Enterprise campus', vpn: 'Branch VPN', server: 'Server room', control: 'Control room', telecom: 'Telecom room', cctv: 'CCTV room' })[k] || 'Diagram', nodes: [], links: [] };
    let n = 0; const N = (type, label, x, y) => { const id = 'n' + (++n); d.nodes.push({ id, type, label, x, y }); return id; };
    const L = (a, b, kd, label = '') => d.links.push({ id: uid('l'), a, b, kind: kd, label });
    if (k === 'office') {
      const c = N('cloud', 'Internet', 520, 40), m = N('modem', 'Cable modem', 520, 150), f = N('firewall', 'Firewall', 520, 260), s = N('switch', 'Core switch', 520, 380);
      const ap = N('ap', 'Wi-Fi AP', 260, 520), sv = N('server', 'File server', 420, 520), pc = N('pc', 'Office PC', 580, 520), pr = N('printer', 'Printer', 740, 520), lt = N('laptop', 'Laptop', 200, 650), mb = N('mobile', 'Phone', 330, 650);
      L(c, m, 'wan', 'ISP'); L(m, f, 'eth'); L(f, s, 'trunk', 'VLAN trunk'); L(s, ap, 'eth', 'PoE'); L(s, sv, 'eth'); L(s, pc, 'eth'); L(s, pr, 'eth'); L(ap, lt, 'wifi'); L(ap, mb, 'wifi');
    } else if (k === 'campus') {
      const c = N('cloud', 'Internet', 600, 50), f1 = N('firewall', 'Firewall A', 440, 150), f2 = N('firewall', 'Firewall B', 760, 150), c1 = N('l3switch', 'Core 1', 440, 290), c2 = N('l3switch', 'Core 2', 760, 290);
      const ids = N('ids', 'IDS sensor', 600, 290), lb = N('loadbalancer', 'Load balancer', 600, 420), s1 = N('server', 'App server 1', 480, 560), s2 = N('server', 'App server 2', 720, 560);
      const a1 = N('switch', 'Access 1', 200, 420), a2 = N('switch', 'Access 2', 1000, 420), w = N('wlc', 'WLC', 200, 290), p1 = N('pc', 'PC', 120, 560), p2 = N('pc', 'PC', 280, 560), ap = N('ap', 'AP', 1000, 560), lt = N('laptop', 'Laptop', 1000, 680);
      L(c, f1, 'wan', 'ISP-1'); L(c, f2, 'wan', 'ISP-2'); L(f1, f2, 'eth', 'HA'); L(f1, c1, 'fiber'); L(f2, c2, 'fiber'); L(c1, c2, 'trunk', 'Port-channel'); L(ids, c1, 'eth', 'SPAN'); L(ids, c2, 'eth', 'SPAN');
      L(c1, lb, 'eth'); L(c2, lb, 'eth'); L(lb, s1, 'eth'); L(lb, s2, 'eth'); L(c1, a1, 'fiber'); L(c2, a2, 'fiber'); L(c1, w, 'eth'); L(a1, p1, 'eth'); L(a1, p2, 'eth'); L(a2, ap, 'eth'); L(ap, lt, 'wifi'); L(w, ap, 'console', 'CAPWAP');
    } else if (k === 'vpn') {
      const c = N('cloud', 'Internet', 600, 50), hf = N('firewall', 'HQ firewall', 300, 200), hs = N('switch', 'HQ switch', 300, 340), sv = N('server', 'HQ server', 200, 480), pc = N('pc', 'HQ PC', 400, 480);
      const bf = N('firewall', 'Branch firewall', 900, 200), bs = N('switch', 'Branch switch', 900, 340), bp = N('pc', 'Branch PC', 800, 480), pr = N('printer', 'Printer', 1000, 480);
      L(c, hf, 'wan'); L(c, bf, 'wan'); L(hf, bf, 'vpn', 'IPsec tunnel'); L(hf, hs, 'trunk'); L(hs, sv, 'eth'); L(hs, pc, 'eth'); L(bf, bs, 'trunk'); L(bs, bp, 'eth'); L(bs, pr, 'eth');
    } else if (k === 'server') {
      const c = N('cloud', 'Internet', 560, 50), f = N('firewall', 'Edge firewall', 560, 165), co = N('l3switch', 'Core switch', 560, 285), ta = N('switch', 'ToR switch A', 300, 405), tb = N('switch', 'ToR switch B', 820, 405);
      const s1 = N('server', 'Server A1', 180, 545), s2 = N('server', 'Server A2', 320, 545), s3 = N('server', 'Server A3', 460, 545), db = N('db', 'Database B1', 700, 545), nas = N('storage', 'NAS B2', 840, 545), s4 = N('server', 'Server B3', 980, 545);
      const ups = N('ups', 'UPS', 1100, 165), pdu = N('pdu', 'Rack PDU', 1100, 285), ac = N('ac', 'CRAC unit', 80, 285), mg = N('laptop', 'Admin laptop', 80, 405);
      N('note', 'RACK A', 320, 650); N('note', 'RACK B', 840, 650);
      L(c, f, 'wan', 'ISP'); L(f, co, 'trunk'); L(co, ta, 'fiber', '10G'); L(co, tb, 'fiber', '10G'); [s1, s2, s3].forEach(x => L(ta, x, 'eth')); L(tb, db, 'eth'); L(tb, nas, 'eth'); L(tb, s4, 'eth');
      L(ups, pdu, 'power'); L(pdu, ta, 'power'); L(pdu, tb, 'power'); L(mg, co, 'console', 'mgmt'); L(ac, ups, 'power');
    } else if (k === 'control') {
      const it = N('cloud', 'Corporate IT', 560, 50), f = N('firewall', 'OT firewall', 560, 170), sw = N('l3switch', 'Control switch', 560, 300), sc = N('server', 'SCADA server', 330, 300), hi = N('db', 'Historian', 330, 430), ew = N('laptop', 'Engineering WS', 790, 300);
      const o1 = N('pc', 'Operator 1', 460, 450), o2 = N('pc', 'Operator 2', 600, 450), o3 = N('pc', 'Operator 3', 740, 450), vw = N('tv', 'Video wall', 600, 590);
      const fs = N('switch', 'Field switch', 1000, 450), p1 = N('plc', 'PLC 1', 900, 590), p2 = N('plc', 'PLC 2', 1040, 590), hm = N('hmi', 'Local HMI', 1180, 590), sn = N('iot', 'Sensors', 970, 720);
      L(it, f, 'wan', 'DMZ'); L(f, sw, 'trunk'); L(sw, sc, 'eth'); L(sc, hi, 'eth'); L(sw, ew, 'eth'); [o1, o2, o3].forEach(x => L(sw, x, 'eth')); L(o2, vw, 'console', 'HDMI'); L(sw, fs, 'fiber', 'Field ring'); L(fs, p1, 'eth', 'Modbus'); L(fs, p2, 'eth', 'Modbus'); L(fs, hm, 'eth'); L(p1, sn, 'wifi', 'I/O');
    } else if (k === 'telecom') {
      const i1 = N('cloud', 'ISP-1', 300, 50), i2 = N('cloud', 'ISP-2', 760, 50), m1 = N('modem', 'ONT 1', 300, 170), m2 = N('modem', 'Modem 2', 760, 170), r1 = N('router', 'Edge router 1', 300, 300), r2 = N('router', 'Edge router 2', 760, 300);
      const ds = N('switch', 'Distribution switch', 530, 430), pb = N('pbx', 'PBX / VoIP gw', 880, 430), ph1 = N('phone', 'IP phone 1', 820, 570), ph2 = N('phone', 'IP phone 2', 960, 570), pp = N('patch', 'Patch panel', 180, 430);
      const f1 = N('switch', 'Floor 1 switch', 330, 580), f2 = N('switch', 'Floor 2 switch', 530, 580), ups = N('ups', 'UPS', 1080, 300);
      L(i1, m1, 'wan', 'Fibre'); L(i2, m2, 'wan', 'Cable'); L(m1, r1, 'eth'); L(m2, r2, 'eth'); L(r1, r2, 'eth', 'HA'); L(r1, ds, 'trunk'); L(r2, ds, 'trunk'); L(ds, pb, 'eth'); L(pb, ph1, 'eth'); L(pb, ph2, 'eth'); L(pp, ds, 'fiber', 'Riser'); L(ds, f1, 'fiber', 'Riser'); L(ds, f2, 'fiber', 'Riser'); L(ups, r2, 'power'); L(ups, ds, 'power');
    } else if (k === 'cctv') {
      const cl = N('cloud', 'Remote viewing', 880, 170), co = N('switch', 'Core switch', 560, 170), nv = N('nvr', 'NVR', 560, 300), nas = N('storage', 'Archive storage', 560, 440), ws = N('pc', 'Monitoring PC', 330, 300), vw = N('tv', 'Video wall', 330, 170), ups = N('ups', 'UPS', 800, 300);
      const p1 = N('switch', 'PoE switch 1', 300, 440), p2 = N('switch', 'PoE switch 2', 820, 440), c1 = N('camera', 'Cam 1 · Lobby', 190, 590), c2 = N('camera', 'Cam 2 · Door', 350, 590), c3 = N('camera', 'Cam 3 · Yard', 730, 590), c4 = N('camera', 'Cam 4 · Gate', 890, 590);
      L(cl, co, 'vpn', 'VPN'); L(co, nv, 'eth'); L(nv, nas, 'fiber', 'iSCSI'); L(co, ws, 'eth'); L(ws, vw, 'console', 'HDMI'); L(ups, nv, 'power'); L(co, p1, 'trunk'); L(co, p2, 'trunk'); L(p1, c1, 'eth', 'PoE'); L(p1, c2, 'eth', 'PoE'); L(p2, c3, 'eth', 'PoE'); L(p2, c4, 'eth', 'PoE');
    }
    return d;
  }

  // ---------- home ----------
  DRAW.homeBody = () => {
    const card = (k, ico, t, dsc) => `<button class="mcard labnew" data-act="draw-new" data-k="${k}"><div class="lico">${ico}</div><h3>${t}</h3><div class="muted">${dsc}</div></button>`;
    return `<div class="models labtop">${card('blank', '✏', 'Blank canvas', 'Start from nothing and draw your own diagram')}${card('office', '🏢', 'Small office', 'Modem, firewall, switch, Wi-Fi, server and printer')}${card('campus', '🏭', 'Enterprise campus', 'HA firewalls, L3 core, load balancer, IDS, WLC')}${card('vpn', '🔐', 'Branch VPN', 'HQ and branch joined by an IPsec tunnel')}${card('server', '🗄', 'Server room', 'Racks, ToR switches, servers, NAS, UPS and cooling')}${card('control', '🎛', 'Control room', 'SCADA, operators, video wall, field network and PLCs')}${card('telecom', '📞', 'Telecom room', 'Dual ISP edge, PBX, patch panels and risers')}${card('cctv', '📹', 'CCTV room', 'NVR, PoE switches, cameras, storage and video wall')}</div>
    <h2 class="vendor-h" style="margin-top:24px">Link colours <span class="muted">· used in every diagram</span></h2>
    <div class="dgkinds dgkey">${Object.values(KINDS).map(v => `<span class="dgk" style="--kc:${v.c}"><i style="${v.d ? 'background:repeating-linear-gradient(90deg,var(--kc) 0 4px,transparent 4px 7px)' : ''}"></i>${v.label}</span>`).join('')}</div>
    <h2 class="vendor-h" style="margin-top:24px">Your diagrams <span class="muted">· ${draws.length}</span></h2>
    ${draws.length ? `<div class="models">${draws.map(r => `<div class="mcard"><h3>${esc(r.name)}</h3><div class="muted">${r.nodes.length} devices · ${r.links.length} links</div><div class="row" style="margin-top:10px"><button class="btn pri sm" data-act="draw-open" data-id="${r.id}">Open</button><button class="btn bad sm" data-act="draw-deld" data-id="${r.id}">Delete</button></div></div>`).join('')}</div>` : '<p class="muted">No diagrams yet. Pick a template above.</p>'}`;
  };

  // ---------- svg ----------
  const dark = () => (typeof theme === 'function' ? theme() === 'dark' : true);
  function edge(n, tx, ty, off) {
    const D = dims(n), cx = n.x, cy = n.y - NH / 2 + D.h / 2, dx = tx - cx, dy = ty - cy, hw = D.w / 2, hh = D.h / 2;
    const s = Math.min(dx ? hw / Math.abs(dx) : 1e9, dy ? hh / Math.abs(dy) : 1e9, 1);
    const len = Math.hypot(dx, dy) || 1, px = -dy / len * off, py = dx / len * off;
    return [cx + dx * s + px, cy + dy * s + py];
  }
  function svgOf(d, live, o = {}) {
    const dk = o.light ? false : dark(), col = o.light ? { bg: '#ffffff', fill: '#ffffff', line: '#222222', txt: '#000000', mut: '#333333' } : { bg: dk ? '#0b1220' : '#f8fafc', fill: dk ? '#111a2b' : '#ffffff', line: dk ? '#475569' : '#94a3b8', txt: dk ? '#e6edf7' : '#0f172a', mut: dk ? '#8a9bb4' : '#64748b' };
    const used = [...new Set(d.links.map(l => l.kind))];
    normalise(d); const W = Math.max(1100, ...d.nodes.map(n => n.x + dims(n).r + 40)), H = Math.max(640, ...d.nodes.map(n => n.y - NH / 2 + dims(n).bot + 50)) + 54, ly = H - 30;
    const by = id => d.nodes.find(n => n.id === id), seen = {};
    const links = d.links.map(l => {
      const a = by(l.a), b = by(l.b); if (!a || !b) return '';
      const key = [l.a, l.b].sort().join('|'), i = seen[key] = (seen[key] || 0) + 1, off = i === 1 ? 0 : (i % 2 ? -1 : 1) * Math.ceil((i - 1) / 2) * 14;
      const cy = n => n.y - NH / 2 + dims(n).h / 2, [x1, y1] = edge(a, b.x, cy(b), off), [x2, y2] = edge(b, a.x, cy(a), -off), k = KINDS[l.kind] || KINDS.eth, on = live && sel && sel.t === 'l' && sel.id === l.id;
      const dd = `M${x1} ${y1}L${x2} ${y2}`, mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      return `<g class="dgl" data-lid="${l.id}"><path d="${dd}" fill="none" stroke="${k.c}" stroke-width="${k.w + (on ? 2.5 : 0)}" stroke-linecap="round"${k.d ? ` stroke-dasharray="${k.d}"` : ''}${on ? ' filter="url(#dglow)"' : ''}/>${live && flow ? `<path class="dgflow" d="${dd}"/>` : ''}${live ? `<path d="${dd}" stroke="transparent" stroke-width="16" fill="none" style="cursor:pointer"/>` : ''}${l.label ? `<rect x="${mx - l.label.length * 3.3 - 5}" y="${my - 9}" width="${l.label.length * 6.6 + 10}" height="17" rx="8" fill="${col.bg}" stroke="${k.c}" stroke-width="1"/><text x="${mx}" y="${my + 4}" text-anchor="middle" font-size="11" fill="${col.txt}" font-family="system-ui,sans-serif">${esc(l.label)}</text>` : ''}</g>`;
    }).join('');
    const nodes = d.nodes.map(n => {
      const t = TYPES[n.type] || TYPES.note, s = live && sel && sel.t === 'n' && sel.id === n.id, p = live && pend === n.id, D = dims(n), note = n.type === 'note', cx = D.w / 2, below = D.sd === 'below';
      const px = D.sd === 'left' ? -(D.pw + 8) : D.w + 8, pan = D.L.length && !below ? `<line x1="${D.sd === 'left' ? 0 : D.w}" y1="12" x2="${D.sd === 'left' ? -8 : D.w + 8}" y2="12" stroke="${col.line}" stroke-width="1"/><rect x="${px}" y="0" width="${D.pw}" height="${D.ph}" rx="6" fill="${col.fill}" stroke="${col.line}" stroke-width="1"/>${D.L.map((x, i) => `<text x="${px + 7}" y="${15 + i * 12}" font-size="10" fill="${col.mut}" font-family="ui-monospace,Menlo,monospace">${esc(x.length > 36 ? x.slice(0, 35) + '…' : x)}</text>`).join('')}` : '';
      return `<g class="dgn" data-nid="${n.id}" transform="translate(${n.x - D.w / 2} ${n.y - NH / 2})" style="cursor:${conn ? 'crosshair' : 'grab'}">${note ? `<rect width="${D.w}" height="${NH}" fill="transparent"/>` : `<rect width="${D.w}" height="${D.h}" rx="12" fill="${col.fill}" stroke="${p ? '#f59e0b' : s ? '#2dd4bf' : col.line}" stroke-width="${s || p ? 3 : 1.5}"/>`}${note ? '' : `<text x="${cx}" y="34" text-anchor="middle" font-size="28">${t.icon}</text>`}<text x="${cx}" y="${note ? 36 : 58}" text-anchor="middle" font-size="${note ? 14 : 11.5}" font-weight="600" fill="${col.txt}" font-family="system-ui,sans-serif">${esc(n.label.length > 22 ? n.label.slice(0, 21) + '…' : n.label)}</text>${below && D.L.length ? `<line x1="10" y1="${NH - 4}" x2="${D.w - 10}" y2="${NH - 4}" stroke="${col.line}" stroke-width=".8"/>${D.L.map((x, i) => `<text x="9" y="${NH + 8 + i * 12}" font-size="10" fill="${col.mut}" font-family="ui-monospace,Menlo,monospace">${esc(x.length > 32 ? x.slice(0, 31) + '…' : x)}</text>`).join('')}` : ''}${pan}${note && s ? `<rect width="${D.w}" height="${NH}" rx="8" fill="none" stroke="#2dd4bf" stroke-dasharray="4 3"/>` : ''}</g>`;
    }).join('');
    let lx = 14;
    const legend = used.map(k => { const K = KINDS[k], g = `<g transform="translate(${lx} ${ly})"><line x1="0" y1="0" x2="26" y2="0" stroke="${K.c}" stroke-width="${K.w}" stroke-linecap="round"${K.d ? ` stroke-dasharray="${K.d}"` : ''}/><text x="32" y="4" font-size="11.5" fill="${col.mut}" font-family="system-ui,sans-serif">${K.label}</text></g>`; lx += 52 + K.label.length * 6.3; return g; }).join('');
    DRAW._size = [W, H];
    return `<svg xmlns="http://www.w3.org/2000/svg"${o.nest ? ` x="${o.nest.x}" y="${o.nest.y}" width="${o.nest.w}" height="${o.nest.h}"` : ` id="dgsvg" width="${W}" height="${H}"`} viewBox="0 0 ${W} ${H}" font-family="system-ui,sans-serif"><defs><filter id="dglow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><rect width="${W}" height="${H}" fill="${col.bg}"/>${links}${nodes}${legend}</svg>`;
  }

  // ---------- editor ----------
  let palQ = '';
  function palette() {
    const q = palQ.trim().toLowerCase();
    const body = Object.entries(GROUPS).map(([g, l]) => { const f = l.filter(t => !q || `${t.label} ${g} ${t.key}`.toLowerCase().includes(q)); return f.length ? `<div class="palg">${g}</div><div class="palgrid">${f.map(t => `<button class="pit" data-act="draw-add" data-t="${t.key}" title="Add ${t.label}"><span>${t.icon}</span>${t.label}</button>`).join('')}</div>` : ''; }).join('');
    return body || '<p class="muted">No device types match.</p>';
  }
  function inspector(d) {
    if (sel && sel.t === 'n') {
      const n = d.nodes.find(x => x.id === sel.id); if (n) {
        const t = TYPES[n.type], models = t.cat ? Object.entries(MODELS).filter(([, m]) => vCat(m.v) === t.cat) : [];
        return `<h3>${t.icon} ${t.label}</h3><label class="f"><span>Name</span><input id="dgname" type="text" value="${esc(n.label)}"></label>
        <label class="f"><span>Type</span><select id="dgtype">${Object.values(TYPES).map(x => `<option value="${x.key}" ${x.key === n.type ? 'selected' : ''}>${x.icon} ${x.label}</option>`).join('')}</select></label>
        ${models.length ? `<label class="f"><span>Use a model name</span><select id="dgmodel"><option value="">— custom —</option>${models.map(([id, m]) => `<option value="${esc(id)}" ${n.model === id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>` : ''}
        <div class="palg">Device details</div>
        ${DET.map(([k, l]) => `<label class="f"><span>${({ sn: 'Serial number (SN)', mac: 'MAC address', ip: 'IP address', uplink: 'Uplink (connected to)', rack: 'Rack / position' })[k]}</span><input id="dgd-${k}" type="text" value="${esc(n[k] || '')}" ${k === 'uplink' ? 'list="dguplinks"' : ''} placeholder="${({ sn: 'FGT60FTK2209…', mac: '00:1A:2B:3C:4D:5E', ip: '192.168.1.1', uplink: 'Core-SW Gi1/0/3', rack: 'R1 · U12' })[k]}"></label>`).join('')}
        <label class="f"><span>Details placed</span><select id="dgdside"><option value="">Default (${defSide})</option>${['right', 'left', 'below'].map(v => `<option value="${v}" ${n.side === v ? 'selected' : ''}>${v[0].toUpperCase() + v.slice(1)} of device</option>`).join('')}</select></label>
        <datalist id="dguplinks">${d.nodes.filter(x => x.id !== n.id).map(x => `<option value="${esc(x.label)}">`).join('')}</datalist>
        <div class="row"><button class="btn pri sm" data-act="draw-from">🔗 Connect from here</button><button class="btn bad sm" data-act="draw-delsel">Delete</button></div>
        <p class="muted" style="font-size:12px;margin-top:10px">${d.links.filter(l => l.a === n.id || l.b === n.id).length} connection(s)</p>`;
      }
    }
    if (sel && sel.t === 'l') {
      const l = d.links.find(x => x.id === sel.id); if (l) {
        const a = d.nodes.find(n => n.id === l.a), b = d.nodes.find(n => n.id === l.b);
        return `<h3>Link</h3><p class="muted">${esc(a ? a.label : '?')} ↔ ${esc(b ? b.label : '?')}</p><label class="f"><span>Type</span><select id="dgkind">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}" ${k === l.kind ? 'selected' : ''}>${v.label}</option>`).join('')}</select></label>
        <label class="f"><span>Label (VLAN, speed, port …)</span><input id="dglabel" type="text" value="${esc(l.label || '')}" placeholder="e.g. 10 Gbps"></label><div class="row"><button class="btn bad sm" data-act="draw-delsel">Delete link</button></div>`;
      }
    }
    return `<h3>Draw</h3><p class="muted" style="font-size:13px">Click a device in the left panel to add it, then drag it into place.<br><br><b>Connect:</b> press <i>Connect</i>, pick a link colour, then click two devices.<br><b>Edit:</b> click a device or a link.<br><b>Details:</b> select a device and fill in SN, MAC, IP, uplink and rack; they show on the drawing (toggle with ℹ Details).<br><b>Delete:</b> select it and press Delete.</p>
    <div class="palg">Link colours</div>${Object.entries(KINDS).map(([k, v]) => `<div class="dglg"><svg width="40" height="10"><line x1="2" y1="5" x2="38" y2="5" stroke="${v.c}" stroke-width="${v.w}" stroke-linecap="round" ${v.d ? `stroke-dasharray="${v.d}"` : ''}/></svg>${v.label}</div>`).join('')}`;
  }
  const paint = () => { const w = $('#dgwrap'); if (w) w.innerHTML = svgOf(cur(), true); bindSvg(); dzApply(); };
  const redrawIns = () => { const i = $('#ins'); if (i) { i.innerHTML = inspector(cur()); bindIns(); } };
  DRAW.render = () => {
    const d = cur(); if (!d) { DRAW.id = null; return render(); }
    app.innerHTML = `<div class="labx dgx"><div class="labbar"><button class="btn" data-act="draw-back">← Back</button><button class="btn" data-act="labs-landing" title="Go to the home page">⌂ Home</button><span class="grow"></span>
      
      <span class="dgtools"><button class="btn ${conn ? 'pri' : ''}" data-act="draw-conn" title="Click two devices to link them">🔗 Connect</button>
      <span class="dggrp" role="group" aria-label="Device details"><button class="btn ${details ? 'pri' : ''}" data-act="draw-det" title="Show SN, MAC, IP, uplink and rack on each device">ℹ Details</button><select id="dgside" aria-label="Where to place the details" title="Where the details are placed"><option value="right" ${defSide === 'right' ? 'selected' : ''}>▶ Right</option><option value="left" ${defSide === 'left' ? 'selected' : ''}>◀ Left</option><option value="below" ${defSide === 'below' ? 'selected' : ''}>▼ Below</option></select></span>
      <button class="btn ${flow ? 'pri' : ''}" data-act="draw-flow" title="Animate current flowing along links">⚡ Flow</button>
      <details class="dgexp"><summary class="btn" title="Export the diagram">⬇ Export</summary><div class="dgmenu"><button data-act="draw-pdf">PDF · CAD sheet</button><button data-act="draw-svg">SVG image</button><button data-act="draw-png">PNG image</button></div></details>
      <button class="btn bad" data-act="draw-clear" title="Remove every device and link" aria-label="Clear diagram">🗑</button><button class="btn" data-act="theme" aria-label="Toggle theme">${theme() === 'dark' ? '☀' : '☾'}</button></span>
      </div>
      <div class="labbody"><aside class="labpal"><input id="dgpq" type="search" placeholder="Search ${Object.keys(TYPES).length} device types…" value="${esc(palQ)}" aria-label="Search device types" style="margin-bottom:8px"><div id="dgpb">${palette()}</div></aside><section class="labmain"><div class="dgkbar"><b class="muted">Link type</b><span class="dgkinds" role="group" aria-label="Link type">${Object.entries(KINDS).map(([k, v]) => `<button class="dgk${k === kind ? ' on' : ''}" data-act="draw-kind" data-k="${k}" title="${v.label}" style="--kc:${v.c}"><i></i>${v.label}</button>`).join('')}</span></div><div class="dgscroll" id="dgwrap">${svgOf(d, true)}</div><p class="muted">${conn ? (pend ? 'Now click the second device.' : 'Connect mode: click the first device.') : 'Drag devices to arrange. Use Connect to draw links in the selected colour.'}</p></section><aside class="labins" id="ins">${inspector(d)}</aside></div></div>`;
    const pq = $('#dgpq'); if (pq) pq.oninput = () => { palQ = pq.value; $('#dgpb').innerHTML = palette(); };
    $('#dgside').onchange = e => { defSide = e.target.value; localStorage.setItem('emu.drawside', defSide); DRAW.render(); };
    if (dzFor !== d.id) { dz.z = 1; dzFor = d.id; }
    bindSvg(); bindIns(); dzApply();
    const zb = zoomBar(document.querySelector('.labx'), dz, dzApply, dzFit);
    const scr = document.querySelector('.dgscroll'); if (scr) scr.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zb.set(dz.z * (e.deltaY < 0 ? 1.1 : 1 / 1.1)); }, { passive: false });
  };
  const dz = { z: 1 }; let dzFor = null;
  const dzApply = () => { const s = $('#dgsvg'); if (!s) return; s.style.width = (+s.getAttribute('width') * dz.z) + 'px'; s.style.height = (+s.getAttribute('height') * dz.z) + 'px'; };
  const dzFit = () => { const s = $('#dgsvg'), sc = document.querySelector('.dgscroll'); if (!s || !sc) return 1; return Math.min(2, (sc.clientWidth - 6) / +s.getAttribute('width'), (sc.clientHeight - 6) / +s.getAttribute('height')); };
  function pt(e) { const r = $('#dgsvg').getBoundingClientRect(); return [(e.clientX - r.left) / dz.z, (e.clientY - r.top) / dz.z]; }
  function bindSvg() {
    const s = $('#dgsvg'); if (!s) return; const d = cur();
    s.onpointerdown = e => {
      const ne = e.target.closest('.dgn'), le = e.target.closest('.dgl');
      if (ne) {
        const n = d.nodes.find(x => x.id === ne.dataset.nid); if (!n) return;
        if (conn) {
          if (!pend) { pend = n.id; } else if (pend !== n.id) { d.links.push({ id: uid('l'), a: pend, b: n.id, kind, label: '' }); persist(); pend = null; sel = { t: 'l', id: d.links.at(-1).id }; } else pend = null;
          paint(); redrawIns(); const p = document.querySelector('.labmain > p'); if (p) p.textContent = pend ? 'Now click the second device.' : 'Connect mode: click the first device.'; return;
        }
        sel = { t: 'n', id: n.id }; const [x, y] = pt(e); drag = { n, dx: n.x - x, dy: n.y - y, moved: false }; paint(); redrawIns(); e.preventDefault();
      } else if (le) { sel = { t: 'l', id: le.dataset.lid }; paint(); redrawIns(); }
      else { sel = null; pend = null; paint(); redrawIns(); }
    };
  }
  document.addEventListener('pointermove', e => {
    if (!drag || !DRAW.id) return; const [x, y] = pt(e), n = drag.n;
    n.x = Math.max(dims(n).l + 14, Math.round((x + drag.dx) / 10) * 10); n.y = Math.max(NH / 2, Math.round((y + drag.dy) / 10) * 10); drag.moved = true; paint();
  });
  document.addEventListener('pointerup', () => { if (drag) { if (drag.moved) persist(); drag = null; } });
  document.addEventListener('click', e => { const m = document.querySelector('.dgexp[open]'); if (m && !m.contains(e.target)) m.removeAttribute('open'); });
  document.addEventListener('keydown', e => {
    if (!DRAW.id || /^(INPUT|SELECT|TEXTAREA)$/.test((e.target || {}).tagName)) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); delSel(); } else if (e.key === 'Escape') { pend = null; conn = false; DRAW.render(); }
  });
  function bindIns() {
    const d = cur(), n = sel && sel.t === 'n' ? d.nodes.find(x => x.id === sel.id) : null, l = sel && sel.t === 'l' ? d.links.find(x => x.id === sel.id) : null;
    const nm = $('#dgname'); if (nm && n) { nm.oninput = () => { n.label = nm.value || ' '; paint(); }; nm.onchange = () => { n.model = ''; persist(); }; }
    DET.forEach(([k]) => { const el = $('#dgd-' + k); if (el && n) { el.oninput = () => { n[k] = el.value; paint(); }; el.onchange = () => { if (k === 'mac') n.mac = el.value.trim().toUpperCase().replace(/-/g, ':'); el.value = n[k] || ''; persist(); paint(); }; } });
    const ds = $('#dgdside'); if (ds && n) ds.onchange = () => { n.side = ds.value; persist(); DRAW.render(); };
    const ty = $('#dgtype'); if (ty && n) ty.onchange = () => { n.type = ty.value; n.model = ''; persist(); paint(); redrawIns(); };
    const mo = $('#dgmodel'); if (mo && n) mo.onchange = () => { n.model = mo.value; if (mo.value) n.label = MODELS[mo.value].name; persist(); paint(); redrawIns(); };
    const k = $('#dgkind'); if (k && l) k.onchange = () => { l.kind = k.value; persist(); paint(); };
    const lb = $('#dglabel'); if (lb && l) { lb.oninput = () => { l.label = lb.value; paint(); }; lb.onchange = persist; }
  }
  function delSel() {
    const d = cur(); if (!d || !sel) return;
    if (sel.t === 'n') { d.nodes = d.nodes.filter(n => n.id !== sel.id); d.links = d.links.filter(l => l.a !== sel.id && l.b !== sel.id); } else d.links = d.links.filter(l => l.id !== sel.id);
    sel = null; persist(); DRAW.render();
  }
  function freeSpot(d) {
    for (let i = 0; i < 200; i++) { const x = 100 + (i % 8) * 130, y = 80 + Math.floor(i / 8) * 110; if (!d.nodes.some(n => Math.abs(n.x - x) < NW + 10 && Math.abs(n.y - y) < NH + 10)) return [x, y]; }
    return [100, 80];
  }
  // Minimal multi-page PDF: each sheet is rasterised to a JPEG and embedded (no external library).
  function pdfOf(pages, wPt, hPt) {
    const enc = new TextEncoder(), parts = [], offs = []; let len = 0, N = 2 + pages.length * 3;
    const push = b => { const u = typeof b === 'string' ? enc.encode(b) : b; parts.push(u); len += u.length; };
    const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n`); body.forEach(push); push('\nendobj\n'); };
    push('%PDF-1.4\n');
    obj(1, ['<< /Type /Catalog /Pages 2 0 R >>']);
    obj(2, [`<< /Type /Pages /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] /Count ${pages.length} >>`]);
    pages.forEach((pg, i) => {
      const a = 3 + i * 3, cs = `q ${wPt} 0 0 ${hPt} 0 0 cm /Im0 Do Q`;
      obj(a, [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] /Resources << /XObject << /Im0 ${a + 1} 0 R >> >> /Contents ${a + 2} 0 R >>`]);
      obj(a + 1, [`<< /Type /XObject /Subtype /Image /Width ${pg.pw} /Height ${pg.ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpeg.length} >>\nstream\n`, pg.jpeg, '\nendstream']);
      obj(a + 2, [`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`]);
    });
    const xref = len; push(`xref\n0 ${N + 1}\n0000000000 65535 f \n`); for (let i = 1; i <= N; i++) push(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
    push(`trailer\n<< /Size ${N + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
    const out = new Uint8Array(len); let o = 0; parts.forEach(u => { out.set(u, o); o += u.length; }); return out;
  }
  // ---------- CAD-style drawing sheet (A3 landscape): frame with zone grid, drawing area, schedules, title block ----------
  const SW = 1587, SH = 1123, TBW = 540, TBH = 150, RH = 17;
  const tr = (t, n) => { t = String(t == null ? '' : t); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
  const typeLabel = n => (TYPES[n.type] || {}).label || n.type;
  const DEV_COLS = [['No.', .05], ['Name', .17], ['Type', .11], ['IP address', .12], ['MAC address', .21], ['Serial no.', .13], ['Uplink', .13], ['Rack', .08]];
  const LNK_COLS = [['No.', .06], ['From', .28], ['To', .28], ['Link type', .2], ['Label', .18]];
  function tableSvg(x, y, w, b, rows) {
    const F = 'font-family="Courier New,Consolas,monospace"'; let cx = x, out = `<text x="${x}" y="${y + 11}" font-size="12" font-weight="700" font-family="Arial,sans-serif">${esc(b.title)}${b.cont ? ' (continued)' : ''}</text>`, yy = y + 18;
    out += `<rect x="${x}" y="${yy}" width="${w}" height="${RH}" fill="#e5e7eb" stroke="#000" stroke-width="1"/>`;
    b.cols.forEach(([h, f]) => { out += `<text x="${cx + 4}" y="${yy + 12}" font-size="9.5" font-weight="700" font-family="Arial,sans-serif">${h}</text>`; cx += f * w; });
    rows.forEach((r, i) => { const ry = yy + RH * (i + 1); out += `<rect x="${x}" y="${ry}" width="${w}" height="${RH}" fill="${i % 2 ? '#f8f8f8' : '#fff'}" stroke="#000" stroke-width=".6"/>`; cx = x; r.forEach((v, k) => { const f = b.cols[k][1]; out += `<text x="${cx + 4}" y="${ry + 12}" font-size="9" ${F} fill="#000">${esc(tr(v, Math.max(3, Math.floor(f * w / 5.5) - 1)))}</text>`; cx += f * w; }); });
    cx = x; b.cols.forEach(([, f]) => { out += `<line x1="${cx}" y1="${yy}" x2="${cx}" y2="${yy + RH * (rows.length + 1)}" stroke="#000" stroke-width=".6"/>`; cx += f * w; });
    return { svg: out, h: 18 + RH * (rows.length + 1) + 16 };
  }
  function titleBlock(d, page, pages) {
    const x = SW - 26 - TBW, y = SH - 26 - TBH, c = (cx, cy, w, h, lab, val, big) => `<rect x="${x + cx}" y="${y + cy}" width="${w}" height="${h}" fill="none" stroke="#000" stroke-width="1"/><text x="${x + cx + 5}" y="${y + cy + 10}" font-size="7.5" fill="#444" font-family="Arial,sans-serif">${lab}</text><text x="${x + cx + 6}" y="${y + cy + h - 7}" font-size="${big || 12}" font-weight="700" font-family="Arial,sans-serif">${esc(val)}</text>`;
    const links = d.links.length, devs = d.nodes.filter(n => n.type !== 'note').length;
    return `<rect x="${x}" y="${y}" width="${TBW}" height="${TBH}" fill="#fff" stroke="#000" stroke-width="2"/>` +
      c(0, 0, TBW, 62, 'DRAWING TITLE', tr(d.name, 40), 22) + c(0, 62, 180, 44, 'DRAWING NO.', 'EL-' + String(d.id).replace(/\W/g, '').slice(1, 7).toUpperCase()) + c(180, 62, 120, 44, 'DATE', new Date().toISOString().slice(0, 10)) + c(300, 62, 80, 44, 'SCALE', 'N.T.S.') + c(380, 62, 80, 44, 'SHEET', `${page} of ${pages}`) + c(460, 62, 80, 44, 'REV', 'A') +
      c(0, 106, 180, 44, 'DEVICES / LINKS', `${devs} / ${links}`) + c(180, 106, 200, 44, 'DRAWN BY', 'Network Emulator Lab') + c(380, 106, 160, 44, 'STATUS', 'FOR TRAINING');
  }
  function frame() {
    let o = `<rect width="${SW}" height="${SH}" fill="#fff"/><rect x="20" y="20" width="${SW - 40}" height="${SH - 40}" fill="none" stroke="#000" stroke-width="2.2"/><rect x="26" y="26" width="${SW - 52}" height="${SH - 52}" fill="none" stroke="#000" stroke-width="1"/>`;
    const nx = 8, ny = 6, zx = (SW - 52) / nx, zy = (SH - 52) / ny, L = 'ABCDEFGH';
    for (let i = 0; i <= nx; i++) o += `<line x1="${26 + i * zx}" y1="20" x2="${26 + i * zx}" y2="26" stroke="#000"/><line x1="${26 + i * zx}" y1="${SH - 26}" x2="${26 + i * zx}" y2="${SH - 20}" stroke="#000"/>`;
    for (let i = 0; i < nx; i++) o += `<text x="${26 + (i + .5) * zx}" y="${SH - 22}" font-size="8" text-anchor="middle" font-family="Arial">${L[i]}</text><text x="${26 + (i + .5) * zx}" y="${25}" font-size="8" text-anchor="middle" font-family="Arial">${L[i]}</text>`;
    for (let i = 0; i <= ny; i++) o += `<line x1="20" y1="${26 + i * zy}" x2="26" y2="${26 + i * zy}" stroke="#000"/><line x1="${SW - 26}" y1="${26 + i * zy}" x2="${SW - 20}" y2="${26 + i * zy}" stroke="#000"/>`;
    for (let i = 0; i < ny; i++) o += `<text x="23" y="${26 + (i + .5) * zy + 3}" font-size="8" text-anchor="middle" font-family="Arial">${i + 1}</text><text x="${SW - 23}" y="${26 + (i + .5) * zy + 3}" font-size="8" text-anchor="middle" font-family="Arial">${i + 1}</text>`;
    return o;
  }
  // Returns an array of sheet SVG strings.
  function sheets(d) {
    const devs = d.nodes.filter(n => n.type !== 'note'), by = id => (d.nodes.find(n => n.id === id) || {}).label || '?';
    let blocks = [{ title: 'DEVICE SCHEDULE', cols: DEV_COLS, rows: devs.map((n, i) => [i + 1, n.label, typeLabel(n), n.ip || '', n.mac || '', n.sn || '', n.uplink || '', n.rack || '']) }];
    if (d.links.length) blocks.push({ title: 'CONNECTION SCHEDULE', cols: LNK_COLS, rows: d.links.map((l, i) => [i + 1, by(l.a), by(l.b), (KINDS[l.kind] || {}).label || l.kind, l.label || '']) });
    // paginate: page 1 uses the right-hand panel, later pages use the full width
    const pages = []; let first = true;
    while (blocks.length || first) {
      const x = first ? SW - 26 - TBW : 40, w = first ? TBW : SW - 80, maxY = SH - 26 - TBH - 14; let y = 44, out = '', rest = [];
      for (let bi = 0; bi < blocks.length; bi++) {
        const b = blocks[bi], room = Math.floor((maxY - y - 18 - RH - 16) / RH);
        if (room < 1 && !(b.rows.length === 0)) { rest = blocks.slice(bi); break; }
        const take = b.rows.slice(0, Math.max(room, 0)), t = tableSvg(x, y, w, b, take); out += t.svg; y += t.h;
        if (take.length < b.rows.length) { rest = [Object.assign({}, b, { rows: b.rows.slice(take.length), cont: true }), ...blocks.slice(bi + 1)]; break; }
      }
      pages.push({ tables: out, first }); blocks = rest; first = false; if (pages.length > 12) break;
    }
    return pages.map((pg, i) => {
      let draw = '';
      if (pg.first) {
        const inner = svgOf(d, false, { light: true, nest: { x: 0, y: 0, w: 1, h: 1 } }), [W, H] = DRAW._size, aw = SW - TBW - 26 - 32 - 40, ah = SH - 52 - 24, sc = Math.min(aw / W, ah / H, 1.5), w = W * sc, h = H * sc, x0 = 34 + (aw - w) / 2 + 6, y0 = 32 + (ah - h) / 2;
        draw = inner.replace('x="0" y="0" width="1" height="1"', `x="${x0}" y="${y0}" width="${w}" height="${h}"`).replace(/<rect width="\d+" height="\d+" fill="#ffffff"\/>/, '') + `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="none" stroke="#999" stroke-width=".6" stroke-dasharray="4 3"/>`;
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${SW}" height="${SH}" viewBox="0 0 ${SW} ${SH}">${frame()}${draw}${pg.tables}${titleBlock(d, i + 1, pages.length)}</svg>`;
    });
  }
  function download(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
  const fname = d => (d.name || 'diagram').replace(/[^\w.-]+/g, '_');

  DRAW._sheets = sheets;
  DRAW.act = (a, d) => {
    const dg = cur(); const mn = document.querySelector('.dgexp'); if (mn && /^draw-(svg|png|pdf)$/.test(a)) mn.removeAttribute('open');
    switch (a) {
      case 'draw-new': { const r = build(d.k); draws.unshift(r); persist(); DRAW.id = r.id; sel = null; pend = null; conn = false; render(); break; }
      case 'draw-open': DRAW.id = d.id; sel = null; pend = null; conn = false; render(); break;
      case 'draw-deld': if (confirm('Delete this diagram?')) { draws = draws.filter(x => x.id !== d.id); persist(); render(); } break;
      case 'draw-back': DRAW.id = null; render(); break;
      case 'draw-add': { if (!dg) break; const [x, y] = freeSpot(dg), t = TYPES[d.t], n = { id: uid('n'), type: d.t, label: t.label, x, y }; dg.nodes.push(n); sel = { t: 'n', id: n.id }; persist(); paint(); redrawIns(); break; }
      case 'draw-kind': kind = d.k; if (sel && sel.t === 'l' && dg) { const l = dg.links.find(x => x.id === sel.id); if (l) { l.kind = kind; persist(); } } DRAW.render(); break;
      case 'draw-conn': conn = !conn; pend = null; DRAW.render(); break;
      case 'draw-from': conn = true; pend = sel && sel.t === 'n' ? sel.id : null; DRAW.render(); break;
      case 'draw-det': details = !details; localStorage.setItem('emu.drawdet', details ? '1' : '0'); DRAW.render(); break;
      case 'draw-flow': flow = !flow; DRAW.render(); break;
      case 'draw-delsel': delSel(); break;
      case 'draw-clear': if (dg && confirm('Remove every device and link from this diagram?')) { dg.nodes = []; dg.links = []; sel = null; pend = null; persist(); DRAW.render(); } break;
      case 'draw-svg': if (dg) download(fname(dg) + '.svg', new Blob([svgOf(dg, false)], { type: 'image/svg+xml' })); break;
      case 'draw-pdf': if (dg) {
        const toImg = svg => new Promise((res, rej) => { const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = SW * 2; c.height = SH * 2; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.scale(2, 2); x.drawImage(img, 0, 0, SW, SH); const bin = atob(c.toDataURL('image/jpeg', 0.92).split(',')[1]), jpeg = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) jpeg[i] = bin.charCodeAt(i); res({ jpeg, pw: c.width, ph: c.height }); }; img.onerror = rej; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
        Promise.all(sheets(dg).map(toImg)).then(pg => download(fname(dg) + '.pdf', new Blob([pdfOf(pg, Math.round(SW * .75), Math.round(SH * .75))], { type: 'application/pdf' }))).catch(() => toast('PDF export failed'));
      } break;
      case 'draw-png': if (dg) {
        const svg = svgOf(dg, false), w = +svg.match(/width="(\d+)"/)[1], h = +svg.match(/height="(\d+)"/)[1], img = new Image();
        img.onload = () => { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const x = c.getContext('2d'); x.scale(2, 2); x.drawImage(img, 0, 0); c.toBlob(b => download(fname(dg) + '.png', b)); };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      } break;
    }
  };
})();
