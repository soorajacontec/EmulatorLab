'use strict';
/* Virtual Network for Emulator Lab: drag devices onto a canvas, cable them together and test connectivity.
   You can mix EXISTING emulated devices (any model from the other tabs, openable in their own console)
   with NEW generic devices (PCs, TVs, phones, servers, home and enterprise network gear).
   Unofficial training tool. The simulation models connectivity only: Layer-2 forwarding through switches,
   APs and hubs, Layer-3 routing through routers, firewalls and gateways, DHCP and a simple Internet cloud.
   Firewall policies and ACLs configured on individual device emulators are not applied here. */
(() => {
  const KEY = 'emu.nets';
  const loadNets = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  let nets = loadNets();
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(nets)); } catch (e) { } };
  const LAB = window.LAB = { id: null };

  // ---------- catalogue of NEW generic devices ----------
  // [key, label, icon, role, ports]   role: host | l2 | l3 | cloud
  const G = (key, label, icon, role, ports = 1) => ({ key, label, icon, role, ports });
  const GEN = {
    'Home end devices': [G('pc', 'Desktop PC', '🖥', 'host'), G('laptop', 'Laptop', '💻', 'host'), G('phone', 'Smartphone', '📱', 'host'), G('tablet', 'Tablet', '📲', 'host'), G('tv', 'Smart TV', '📺', 'host'), G('console', 'Game console', '🎮', 'host'), G('speaker', 'Smart speaker', '🔊', 'host'), G('camera', 'IP camera', '📷', 'host'), G('printer', 'Printer', '🖨', 'host'), G('iot', 'Smart-home device', '💡', 'host')],
    'Enterprise end devices': [G('wks', 'Workstation', '🖥', 'host'), G('server', 'Server', '🗄', 'host'), G('nas', 'NAS / storage', '💾', 'host'), G('ipphone', 'IP phone', '☎', 'host'), G('mfp', 'Network printer / MFP', '🖨', 'host'), G('pos', 'POS terminal', '🧾', 'host')],
    'Home network devices': [G('hrouter', 'Home router', '🧭', 'l3', 5), G('hswitch', 'Unmanaged switch', '🔀', 'l2', 8), G('hap', 'Wi-Fi access point', '📡', 'l2', 32), G('hmodem', 'Modem / ONT', '📠', 'l2', 2), G('hrep', 'Wi-Fi repeater', '🔁', 'l2', 16), G('hhub', 'Hub', '🔌', 'l2', 8)],
    'Enterprise network devices': [G('efw', 'Firewall', '🛡', 'l3', 8), G('erouter', 'Router', '🧭', 'l3', 8), G('ecore', 'Core switch (L3)', '🔀', 'l3', 48), G('easw', 'Access switch', '🔀', 'l2', 48), G('ewlc', 'Wireless controller', '📶', 'l2', 16), G('eap', 'Access point', '📡', 'l2', 32), G('elb', 'Load balancer', '⚖', 'l3', 8), G('eids', 'IDS / IPS (inline)', '🕵', 'l2', 4), G('etap', 'Network TAP', '🔍', 'l2', 4), G('ebr', 'Bridge', '🌉', 'l2', 2), G('egw', 'Gateway', '🚪', 'l3', 8)],
    'Internet': [G('cloud', 'Internet', '☁', 'cloud', 8)],
  };
  const GEN_FLAT = Object.values(GEN).flat();
  const CAT_ROLE = { firewall: 'l3', router: 'l3', gateway: 'l3', loadbalancer: 'l3' };   // everything else forwards at Layer 2
  const catOfModel = id => (VENDORS[MODELS[id].v].category || 'firewall');
  const catIcon = k => (CATEGORIES.find(c => c.key === k) || {}).icon || '🔷';

  // ---------- model helpers ----------
  const nodeBy = (net, id) => net.nodes.find(n => n.id === id);
  const linksOf = (net, n) => net.links.filter(l => l.a === n.id || l.b === n.id);
  const otherEnd = (l, n) => l.a === n.id ? l.b : l.a;
  const endIf = (l, n) => l.a === n.id ? l.ia : l.ib;
  const ipOn = (n, l) => n.role === 'l3' ? (endIf(l, n).ip || '') : (n.ip || '');
  const maskOn = (n, l) => n.role === 'l3' ? (endIf(l, n).mask || '') : (n.mask || '');
  const addrs = (net, n) => n.role === 'l3' ? linksOf(net, n).map(l => endIf(l, n).ip).filter(Boolean) : (n.ip ? [n.ip] : []);
  const pf = m => m ? maskPrefix(m) : null;
  const isPriv = ip => inNet(ip, '10.0.0.0', 8) || inNet(ip, '172.16.0.0', 12) || inNet(ip, '192.168.0.0', 16) || inNet(ip, '169.254.0.0', 16) || inNet(ip, '127.0.0.0', 8);
  const cur = () => nets.find(n => n.id === LAB.id);
  const newIf = () => ({ ip: '', mask: '255.255.255.0', dhcp: false });

  function addNode(net, spec, x, y) {
    const seq = net.seq = (net.seq || 0) + 1, role = spec.role;
    const base = spec.model ? MODELS[spec.model].name : spec.label, same = net.nodes.filter(n => n.base === base).length;
    const n = { id: 'n' + seq, base, name: same ? `${base} ${same + 1}` : base, icon: spec.icon, role, model: spec.model || null, gen: spec.key || null, ports: spec.model ? (['ap', 'wap', 'wireless'].includes(catOfModel(spec.model)) ? 32 : MODELS[spec.model].ports.length) : spec.ports, x: Math.round(x), y: Math.round(y), ip: '', mask: '255.255.255.0', gw: '', dhcp: role === 'host', off: false };
    net.nodes.push(n); return n;
  }
  const specModel = id => ({ model: id, role: CAT_ROLE[catOfModel(id)] || 'l2', icon: catIcon(catOfModel(id)) });
  function addLink(net, aId, bId, ia, ib) {
    const a = nodeBy(net, aId), b = nodeBy(net, bId); if (!a || !b || a === b) return 'Pick two different devices';
    if (net.links.some(l => (l.a === aId && l.b === bId) || (l.a === bId && l.b === aId))) return 'Those devices are already connected';
    for (const n of [a, b]) { const cap = n.role === 'host' ? 1 : n.ports; if (linksOf(net, n).length >= cap) return n.role === 'host' ? `${n.name} has only one network port` : `${n.name} has no free ports (${cap})`; }
    const seq = net.seq = (net.seq || 0) + 1; net.links.push({ id: 'l' + seq, a: aId, b: bId, ia: Object.assign(newIf(), ia), ib: Object.assign(newIf(), ib) }); return '';
  }

  // ---------- simulation ----------
  // Endpoints reachable from `start` through link `startLink` across Layer-2 devices (switch, AP, hub, bridge, ...).
  function l2reach(net, start, startLink) {
    const out = [], seen = new Set([start.id]), q = [{ n: otherEnd(startLink, start), link: startLink, path: [] }];
    while (q.length) {
      const { n, link, path } = q.shift(), node = nodeBy(net, n); if (!node || node.off) continue;
      if (node.role === 'l2') {
        if (seen.has(node.id)) continue; seen.add(node.id);
        if (node.ip) out.push({ node, link, path });
        linksOf(net, node).forEach(l2 => { if (l2 !== link) q.push({ n: otherEnd(l2, node), link: l2, path: [...path, node] }); });
      } else out.push({ node, link, path });
    }
    return out;
  }
  function route(net, node, dst, path, hops) {
    if (hops > 12) return { ok: false, path, why: 'TTL expired in transit (routing loop?)' };
    if (addrs(net, node).includes(dst)) return { ok: true, path };
    const links = linksOf(net, node);
    for (const l of links) {                                            // 1. destination on a directly connected subnet
      const ip = ipOn(node, l), p = pf(maskOn(node, l)); if (!ip || p === null || !inNet(dst, ip, p)) continue;
      const hit = l2reach(net, node, l).find(e => ipOn(e.node, e.link) === dst);
      return hit ? { ok: true, path: [...path, ...hit.path, hit.node] } : { ok: false, path, why: `Destination host unreachable: nothing answers for ${dst} on ${ip}/${p}` };
    }
    if (!isPriv(dst) && addrs(net, node).length) {                      // 2. Internet destination: is a cloud attached?
      for (const l of links) { const c = l2reach(net, node, l).find(e => e.node.role === 'cloud'); if (c) return { ok: true, path: [...path, ...c.path, c.node] }; }
    }
    const gw = node.gw;                                                 // 3. hand over to the next hop
    if (!gw) return { ok: false, path, why: node.role === 'host' ? 'Network unreachable: no default gateway configured' : `No route to host: ${node.name} has no default route` };
    for (const l of links) {
      const ip = ipOn(node, l), p = pf(maskOn(node, l)); if (!ip || p === null || !inNet(gw, ip, p)) continue;
      const hit = l2reach(net, node, l).find(e => e.node.role === 'l3' && ipOn(e.node, e.link) === gw);
      return hit ? route(net, hit.node, dst, [...path, ...hit.path, hit.node], hops + 1) : { ok: false, path, why: `Network unreachable beyond ${node.name}: next hop ${gw} is not answering` };
    }
    return { ok: false, path, why: `Default gateway ${gw} is not in the same subnet as ${node.name}` };
  }
  function pingNet(net, srcId, dst) {
    const src = nodeBy(net, srcId); if (!src) return { ok: false, text: 'Pick a source device.' };
    if (src.off) return { ok: false, text: `${src.name} is powered off.` };
    if (!addrs(net, src).length) return { ok: false, text: `${src.name} has no IP address. Set one in the inspector or run DHCP.` };
    if (ip2n(dst) === null) return { ok: false, text: 'Enter a valid destination IP address.' };
    const r = route(net, src, dst, [src], 0), names = r.path.map(n => n.name).join('  →  ');
    if (!r.ok) return { ok: false, path: r.path, text: `From ${src.name}: ${r.why}\nPath so far: ${names}\n\n0 of 4 replies received` };
    const hops = r.path.length - 1, ttl = Math.max(1, 64 - r.path.filter(n => n.role === 'l3').length);
    return { ok: true, path: r.path, text: Array.from({ length: 4 }, (_, i) => `Reply from ${dst}: bytes=32 time=${rnd(1, 4) + hops}ms TTL=${ttl}`).join('\n') + `\n\n4 of 4 replies received\nPath: ${names}` };
  }
  function runDhcp(net) {
    let ok = 0, tot = 0;
    net.nodes.filter(h => h.role === 'host' && h.dhcp && !h.off).forEach(h => {
      tot++; h.ip = ''; h.gw = '';
      for (const l of linksOf(net, h)) {
        const srv = l2reach(net, h, l).find(e => e.node.role === 'l3' && endIf(e.link, e.node).dhcp && endIf(e.link, e.node).ip); if (!srv) continue;
        const f = endIf(srv.link, srv.node), p = pf(f.mask); if (p === null || p > 29) continue;
        const used = new Set(net.nodes.flatMap(x => addrs(net, x))), size = 2 ** (32 - p), base = (ip2n(f.ip) & ip2n(prefixMask(p))) >>> 0;
        const order = [...Array.from({ length: Math.max(0, size - 2 - 100) }, (_, k) => k + 100), ...Array.from({ length: Math.min(98, size - 3) }, (_, k) => k + 2)];
        const pickIp = order.map(k => n2ip((base + k) >>> 0)).find(c => !used.has(c)); if (!pickIp) continue;
        Object.assign(h, { ip: pickIp, mask: f.mask, gw: f.ip }); ok++; break;
      }
    });
    return { ok, tot };
  }

  // ---------- templates ----------
  const firstModel = cat => Object.keys(MODELS).find(id => catOfModel(id) === cat);
  const modelOr = (id, cat) => MODELS[id] ? id : firstModel(cat);
  function build(kind) {
    const net = { id: 'net' + Date.now().toString(36), name: kind === 'home' ? 'Home network' : kind === 'ent' ? 'Enterprise network' : 'New network', nodes: [], links: [], seq: 0, created: Date.now() };
    if (kind === 'blank') return net;
    const g = k => GEN_FLAT.find(x => x.key === k), N = (spec, x, y, name, extra) => { const n = addNode(net, spec, x, y); if (name) n.name = name; return Object.assign(n, extra || {}); };
    const L = (a, b, ia, ib) => addLink(net, a.id, b.id, ia, ib);
    if (kind === 'home') {
      const cloud = N(g('cloud'), 150, 50), modem = N(specModel(modelOr('MD-TDW9970', 'modem')), 150, 170, 'DSL modem');
      const gw = N(specModel(modelOr('GW-VMG3625', 'gateway')), 150, 295, 'Home gateway', { gw: '203.0.113.1' }), sw = N(g('hswitch'), 430, 295, 'Home switch'), ap = N(specModel(modelOr('WP-WAC104', 'wap')), 740, 295, 'Wi-Fi AP');
      const pc = N(g('pc'), 380, 450, 'Desktop PC'), pr = N(g('printer'), 560, 450, 'Printer');
      const lap = N(g('laptop'), 1020, 180, 'Laptop'), ph = N(g('phone'), 1020, 280, 'Phone'), tv = N(g('tv'), 1020, 380, 'Smart TV'), con = N(g('console'), 1020, 480, 'Game console');
      L(cloud, modem); L(modem, gw, {}, { ip: '203.0.113.2', mask: '255.255.255.252' }); L(gw, sw, { ip: '192.168.1.1', mask: '255.255.255.0', dhcp: true }, {});
      L(sw, ap); L(sw, pc); L(sw, pr); L(ap, lap); L(ap, ph); L(ap, tv); L(ap, con);
    } else {
      const cloud = N(g('cloud'), 145, 50), fw = N(specModel(firstModel('firewall')), 145, 200, 'Edge firewall', { gw: '203.0.113.1' });
      const core = N(specModel(modelOr('CS-9300-48P', 'switch')), 520, 200, 'Core switch'), dmz = N(g('easw'), 145, 360, 'DMZ switch');
      const as1 = N(specModel(modelOr('CS-1000-24T', 'switch')), 445, 360, 'Access switch 1'), as2 = N(specModel(modelOr('CS-1000-24T', 'switch')), 745, 360, 'Access switch 2'), ap = N(specModel(modelOr('AP-MR36', 'ap')), 1045, 360, 'Wi-Fi AP');
      const web = N(g('server'), 70, 520, 'Web server', { dhcp: false, ip: '172.16.0.10', mask: '255.255.255.0', gw: '172.16.0.1' }), db = N(g('server'), 220, 520, 'DB server', { dhcp: false, ip: '172.16.0.11', mask: '255.255.255.0', gw: '172.16.0.1' });
      const w1 = N(g('wks'), 370, 520, 'Workstation 1'), w2 = N(g('wks'), 520, 520, 'Workstation 2'), ph = N(g('ipphone'), 670, 520, 'IP phone'), w3 = N(g('wks'), 820, 520, 'Workstation 3'), pr = N(g('mfp'), 970, 520, 'Network printer'), lap = N(g('laptop'), 1120, 520, 'Laptop');
      L(cloud, fw, {}, { ip: '203.0.113.2', mask: '255.255.255.252' }); L(fw, core, { ip: '10.0.0.1', mask: '255.255.255.0', dhcp: true }, {}); L(fw, dmz, { ip: '172.16.0.1', mask: '255.255.255.0' }, {});
      L(core, as1); L(core, as2); L(as2, ap); L(dmz, web); L(dmz, db); L(as1, w1); L(as1, w2); L(as1, ph); L(as2, w3); L(ap, lap); L(as2, pr);
    }
    runDhcp(net); return net;
  }

  // ---------- home-page tab ----------
  LAB.count = () => nets.length;
  LAB.homeBody = () => {
    const card = (k, ico, t, d) => `<button class="mcard labnew" data-act="lab-new" data-k="${k}"><div class="lico">${ico}</div><h3>${t}</h3><div class="muted">${d}</div></button>`;
    return `<div class="models labtop">${card('home', '🏠', 'Home network', 'Modem, gateway, Wi-Fi AP, laptop, phone, TV, printer and console')}${card('ent', '🏢', 'Enterprise network', 'Firewall, core and access switches, DMZ servers, workstations and Wi-Fi')}${card('blank', '➕', 'Blank network', 'Start empty and add existing or new devices yourself')}</div>
    <h2 class="vendor-h" style="margin-top:24px">Your virtual networks <span class="muted">· ${nets.length}</span></h2>
    ${nets.length ? `<div class="models">${nets.map(n => `<div class="mcard"><h3>${esc(n.name)}</h3><div class="muted">${n.nodes.length} devices · ${n.links.length} links</div><div class="row" style="margin-top:12px"><button class="btn pri" data-act="lab-open" data-id="${n.id}">Open</button><button class="btn" data-act="lab-dup" data-id="${n.id}">Duplicate</button><button class="btn bad" data-act="lab-del" data-id="${n.id}">Delete</button></div></div>`).join('')}</div>` : '<div class="soon card"><p class="muted">No saved networks yet. Pick a template above to start.</p></div>'}`;
  };

  // ---------- editor ----------
  let sel = null, connect = false, pend = null, hl = null, result = '', drag = null, palTab = 'new', palCat = 'switch', palQ = '', srcId = '', dstSel = '', dstIp = '';
  const NW = 132, NH = 58, CW = 1300, CH = 700;
  function palette() {
    if (palTab === 'new') return Object.entries(GEN).map(([grp, list]) => `<div class="palg">${grp}</div><div class="palgrid">${list.map(g => `<button class="pit" data-act="lab-add" data-g="${g.key}" title="Add ${g.label}"><span>${g.icon}</span>${g.label}</button>`).join('')}</div>`).join('');
    const q = palQ.trim().toLowerCase(), list = Object.keys(MODELS).filter(id => catOfModel(id) === palCat && (!q || `${MODELS[id].name} ${VENDORS[MODELS[id].v].label}`.toLowerCase().includes(q)));
    return `<select id="palcat" aria-label="Device category">${CATEGORIES.filter(c => c.key !== 'lab' && Object.keys(MODELS).some(id => catOfModel(id) === c.key)).map(c => `<option value="${c.key}" ${c.key === palCat ? 'selected' : ''}>${c.icon} ${c.label}</option>`).join('')}</select>
      <input id="palq" type="search" placeholder="Search models…" value="${esc(palQ)}" style="margin-top:6px"><div class="pallist">${list.map(id => `<button class="pit wide" data-act="lab-addm" data-m="${id}"><span>${catIcon(palCat)}</span><b>${esc(MODELS[id].name)}</b><em>${esc(VENDORS[MODELS[id].v].label)}</em></button>`).join('') || '<p class="muted">No models match.</p>'}</div>`;
  }
  const linkIds = () => { const s = new Set(); if (!hl) return s; for (let i = 0; i + 1 < hl.path.length; i++) { const a = hl.path[i].id, b = hl.path[i + 1].id, l = cur().links.find(x => (x.a === a && x.b === b) || (x.a === b && x.b === a)); if (l) s.add(l.id); } return s; };
  function canvas() {
    const net = cur(), hs = linkIds(), nodeHl = new Set(hl ? hl.path.map(n => n.id) : []);
    const lines = net.links.map(l => { const a = nodeBy(net, l.a), b = nodeBy(net, l.b); if (!a || !b) return ''; const on = hs.has(l.id), s = sel && sel.t === 'l' && sel.id === l.id, off = a.off || b.off;
      return `<g class="lnk${on ? ' hl' : ''}${s ? ' sel' : ''}${off ? ' off' : ''}" data-lid="${l.id}"><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="lhit"/><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="lvis"/></g>`; }).join('');
    const boxes = net.nodes.map(n => { const s = sel && sel.t === 'n' && sel.id === n.id, ips = addrs(net, n), cls = `nd ${n.role}${s ? ' sel' : ''}${n.off ? ' off' : ''}${pend === n.id ? ' pend' : ''}${nodeHl.has(n.id) ? ' hl' : ''}`;
      return `<g class="${cls}" data-nid="${n.id}" transform="translate(${n.x - NW / 2},${n.y - NH / 2})"><rect width="${NW}" height="${NH}" rx="10"/><text x="14" y="${NH / 2 + 9}" class="nico">${n.icon}</text><text x="40" y="22" class="nnm">${esc(n.name.length > 11 ? n.name.slice(0, 10) + '…' : n.name)}</text><text x="40" y="38" class="nip">${esc(ips[0] || (n.role === 'cloud' ? 'public' : n.role === 'host' && n.dhcp ? 'DHCP' : '—'))}${ips.length > 1 ? ' +' + (ips.length - 1) : ''}</text>${n.model ? `<circle cx="${NW - 9}" cy="9" r="4" class="exist"><title>Existing emulated device</title></circle>` : ''}</g>`; }).join('');
    return `${lines}${boxes}`;
  }
  const fld = (l, k, v, extra = '') => `<label class="f"><span>${l}</span><input type="text" data-k="${k}" value="${esc(v)}" ${extra}></label>`;
  function inspector() {
    const net = cur(); if (!sel) return `<p class="muted">Select a device or a cable on the canvas to edit it.</p><p class="muted">Tip: use <b>🔗 Connect</b>, click the first device, then the second.</p>`;
    if (sel.t === 'l') { const l = net.links.find(x => x.id === sel.id); if (!l) return ''; return `<h3>Cable</h3><p>${esc(nodeBy(net, l.a).name)} ↔ ${esc(nodeBy(net, l.b).name)}</p><button class="btn bad" data-act="lab-dellink">Remove cable</button>`; }
    const n = nodeBy(net, sel.id); if (!n) return '';
    let h = `<h3>${n.icon} ${esc(n.model ? MODELS[n.model].name : n.base)}</h3>${fld('Name', 'name', n.name)}`;
    if (n.role === 'host') h += `<label class="chk"><input type="checkbox" data-k="dhcp" ${n.dhcp ? 'checked' : ''}>Get address by DHCP</label>${fld('IP address', 'ip', n.ip, n.dhcp ? 'placeholder="assigned by DHCP"' : '')}${fld('Subnet mask', 'mask', n.mask)}${fld('Default gateway', 'gw', n.gw)}`;
    else if (n.role === 'l2') h += fld('Management IP (optional)', 'ip', n.ip) + `<p class="muted">Layer-2 device: forwards frames between everything cabled to it.</p>`;
    else if (n.role === 'l3') {
      const ls = linksOf(net, n); h += `<h4>Interfaces</h4>${ls.length ? ls.map(l => { const e = endIf(l, n), o = nodeBy(net, otherEnd(l, n)); return `<div class="ifb"><b>→ ${esc(o.name)}</b>${fld('IP address', 'if-ip', e.ip, `data-lid="${l.id}"`)}${fld('Subnet mask', 'if-mask', e.mask, `data-lid="${l.id}"`)}<label class="chk"><input type="checkbox" data-k="if-dhcp" data-lid="${l.id}" ${e.dhcp ? 'checked' : ''}>DHCP server on this interface</label></div>`; }).join('') : '<p class="muted">Cable this device to give it interfaces.</p>'}${fld('Default route via (next-hop IP)', 'gw', n.gw)}`;
    } else h += `<p class="muted">Simulated Internet: any public IP is reachable from a device that has a path to this cloud.</p>`;
    h += `<label class="chk"><input type="checkbox" data-k="off" ${n.off ? 'checked' : ''}>Powered off / unplugged</label><div class="row" style="margin-top:10px">${n.model ? `<button class="btn pri" data-act="lab-console">Open console</button>` : ''}<button class="btn bad" data-act="lab-delnode">Delete</button></div>`;
    if (n.model) h += `<p class="muted" style="margin-top:8px">Addresses here are used for the lab simulation. The device's own console keeps its separate configuration.</p>`;
    return h;
  }
  function testPanel() {
    const net = cur(), hosts = net.nodes.filter(n => n.role !== 'cloud'), dests = net.nodes.filter(n => n.role !== 'cloud');
    return `<div class="labtest"><b>Connectivity test</b>
      <select id="tsrc" aria-label="Source">${hosts.map(n => `<option value="${n.id}" ${n.id === srcId ? 'selected' : ''}>${esc(n.name)}${addrs(net, n)[0] ? ' · ' + addrs(net, n)[0] : ''}</option>`).join('')}</select>
      <span>→</span><select id="tdst" aria-label="Destination"><option value="">Type an IP →</option>${dests.map(n => addrs(net, n).map(ip => `<option value="${ip}" ${ip === dstSel ? 'selected' : ''}>${esc(n.name)} · ${ip}</option>`).join('')).join('')}<option value="8.8.8.8" ${dstSel === '8.8.8.8' ? 'selected' : ''}>Internet · 8.8.8.8</option></select>
      <input id="tip" type="text" placeholder="or IP address" value="${esc(dstIp)}" style="width:130px"><button class="btn pri" data-act="lab-ping">Ping</button><button class="btn" data-act="lab-clearhl">Clear path</button></div><pre class="labout" id="labout">${esc(result)}</pre>`;
  }
  LAB.render = () => {
    const net = cur(); if (!net) { LAB.id = null; return render(); }
    if (!srcId || !nodeBy(net, srcId)) srcId = (net.nodes.find(n => n.role === 'host') || net.nodes[0] || {}).id || '';
    app.innerHTML = `<div class="labx"><div class="labbar"><button class="btn" data-act="lab-back">← Back</button><input id="labname" value="${esc(net.name)}" aria-label="Network name"><span class="grow"></span>
      <button class="btn ${connect ? 'pri' : ''}" data-act="lab-conn" title="Connect two devices with a cable">🔗 Connect${connect ? ' (on)' : ''}</button><button class="btn" data-act="lab-dhcp" title="Assign addresses to hosts that use DHCP">Run DHCP</button><button class="btn" data-act="theme">${theme() === 'dark' ? '☀' : '☾'}</button></div>
      <div class="labbody"><aside class="labpal"><div class="row"><button class="chip ${palTab === 'new' ? 'on' : ''}" data-act="lab-pal" data-t="new">New devices</button><button class="chip ${palTab === 'old' ? 'on' : ''}" data-act="lab-pal" data-t="old">Existing devices</button></div><div id="palbody">${palette()}</div></aside>
      <section class="labmain"><div class="labcv"><svg id="cv" width="100%" viewBox="0 0 ${CW} ${CH}">${canvas()}</svg></div>${testPanel()}</section><aside class="labins" id="ins">${inspector()}</aside></div></div>`;
    bind();
  };
  const redraw = () => { const cv = $('#cv'); if (cv) cv.innerHTML = canvas(); };
  const redrawIns = () => { const i = $('#ins'); if (i) i.innerHTML = inspector(); };
  const save = () => { persist(); };
  function setSel(s) { sel = s; redraw(); redrawIns(); }

  function bind() {
    const cv = $('#cv'), net = cur();
    cv.onpointerdown = e => {
      const nd = e.target.closest('[data-nid]'), lk = e.target.closest('[data-lid]'), pt = svgPt(cv, e);
      if (nd) {
        const n = nodeBy(net, nd.dataset.nid);
        if (connect) { if (!pend) { pend = n.id; redraw(); } else if (pend === n.id) { pend = null; redraw(); } else { const err = addLink(net, pend, n.id); pend = null; if (err) toast(err); else { save(); } setSel({ t: 'n', id: n.id }); LAB.render(); } return; }
        drag = { id: n.id, dx: n.x - pt.x, dy: n.y - pt.y, moved: false }; setSel({ t: 'n', id: n.id }); cv.setPointerCapture(e.pointerId);
      } else if (lk) { setSel({ t: 'l', id: lk.dataset.lid }); }
      else { pend = null; setSel(null); }
    };
    cv.onpointermove = e => { if (!drag) return; const n = nodeBy(net, drag.id), pt = svgPt(cv, e); n.x = Math.max(NW / 2, Math.min(CW - NW / 2, Math.round(pt.x + drag.dx))); n.y = Math.max(NH / 2, Math.min(CH - NH / 2, Math.round(pt.y + drag.dy))); drag.moved = true; redraw(); };
    cv.onpointerup = () => { if (drag && drag.moved) save(); drag = null; };
    const nm = $('#labname'); nm.onchange = () => { net.name = nm.value.trim() || net.name; save(); };
    const pc = $('#palcat'); if (pc) pc.onchange = () => { palCat = pc.value; $('#palbody').innerHTML = palette(); bindPal(); };
    bindPal(); bindIns();
    const ts = $('#tsrc'); ts.onchange = () => { srcId = ts.value; };
    $('#tdst').onchange = e => { dstSel = e.target.value; if (dstSel) { dstIp = ''; $('#tip').value = ''; } };
    $('#tip').oninput = e => { dstIp = e.target.value; if (dstIp) { dstSel = ''; $('#tdst').value = ''; } };
  }
  function bindPal() { const q = $('#palq'); if (q) q.oninput = () => { palQ = q.value; const p = q.selectionStart; $('#palbody').innerHTML = palette(); const n = $('#palq'); n.focus(); n.setSelectionRange(p, p); bindPal(); const pc = $('#palcat'); pc.onchange = () => { palCat = pc.value; $('#palbody').innerHTML = palette(); bindPal(); }; }; }
  function svgPt(cv, e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * CW / r.width, y: (e.clientY - r.top) * CH / r.height }; }
  function bindIns() {
    const ins = $('#ins'); if (!ins) return;
    ins.onchange = e => {
      const el = e.target, k = el.dataset.k; if (!k) return; const net = cur(), n = sel && sel.t === 'n' ? nodeBy(net, sel.id) : null; if (!n) return;
      const v = el.type === 'checkbox' ? el.checked : el.value.trim();
      if (['ip', 'gw'].includes(k) && v && ip2n(v) === null) { toast('Invalid IPv4 address'); redrawIns(); return; }
      if (k === 'mask' && v && maskPrefix(v) === null) { toast('Invalid subnet mask'); redrawIns(); return; }
      if (k.startsWith('if-')) { const l = net.links.find(x => x.id === el.dataset.lid), ifc = l && endIf(l, n); if (!ifc) return; const f = k.slice(3); if (f === 'ip' && v && ip2n(v) === null) { toast('Invalid IPv4 address'); redrawIns(); return; } if (f === 'mask' && v && maskPrefix(v) === null) { toast('Invalid subnet mask'); redrawIns(); return; } ifc[f] = v; }
      else if (k === 'name') n.name = v || n.name; else n[k] = v;
      save(); redraw(); if (k === 'dhcp') redrawIns();
    };
  }
  document.addEventListener('keydown', e => { if (!LAB.id || S.model) return; if ((e.key === 'Delete' || e.key === 'Backspace') && sel && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { LAB.act(sel.t === 'l' ? 'lab-dellink' : 'lab-delnode', {}); e.preventDefault(); } });

  // ---------- actions ----------
  const place = net => { const k = net.nodes.length; return [160 + (k % 6) * 150, 90 + Math.floor(k / 6) * 110 + (k % 2) * 20]; };
  LAB.act = (a, d) => {
    const net = cur();
    switch (a) {
      case 'lab-new': { const n = build(d.k); nets.unshift(n); persist(); LAB.id = n.id; sel = null; hl = null; result = ''; connect = false; pend = null; srcId = ''; render(); break; }
      case 'lab-open': LAB.id = d.id; sel = null; hl = null; result = ''; connect = false; pend = null; srcId = ''; render(); break;
      case 'lab-dup': { const o = nets.find(n => n.id === d.id); const c = JSON.parse(JSON.stringify(o)); c.id = 'net' + Date.now().toString(36); c.name += ' (copy)'; nets.unshift(c); persist(); renderHome(); break; }
      case 'lab-del': if (confirm('Delete this virtual network?')) { nets = nets.filter(n => n.id !== d.id); persist(); renderHome(); } break;
      case 'lab-back': LAB.id = null; render(); break;
      case 'lab-pal': palTab = d.t; LAB.render(); break;
      case 'lab-add': { const g = GEN_FLAT.find(x => x.key === d.g), [x, y] = place(net), n = addNode(net, g, x, y); save(); setSel({ t: 'n', id: n.id }); break; }
      case 'lab-addm': { const [x, y] = place(net), n = addNode(net, specModel(d.m), x, y); save(); setSel({ t: 'n', id: n.id }); break; }
      case 'lab-conn': connect = !connect; pend = null; LAB.render(); break;
      case 'lab-delnode': if (sel && sel.t === 'n') { net.links = net.links.filter(l => l.a !== sel.id && l.b !== sel.id); net.nodes = net.nodes.filter(n => n.id !== sel.id); sel = null; hl = null; save(); LAB.render(); } break;
      case 'lab-dellink': if (sel && sel.t === 'l') { net.links = net.links.filter(l => l.id !== sel.id); sel = null; hl = null; save(); LAB.render(); } break;
      case 'lab-dhcp': { const r = runDhcp(net); save(); toast(r.tot ? `DHCP: ${r.ok} of ${r.tot} hosts got an address` : 'No DHCP hosts in this network'); redraw(); redrawIns(); LAB.render(); break; }
      case 'lab-ping': {
        const dst = (dstIp || dstSel || '').trim(); if (!dst) { toast('Choose or type a destination IP'); break; }
        const r = pingNet(net, srcId, dst); result = r.text; hl = r.path ? { path: r.path, ok: r.ok } : null; LAB.render(); break;
      }
      case 'lab-clearhl': hl = null; result = ''; LAB.render(); break;
      case 'lab-console': { const n = sel && sel.t === 'n' && nodeBy(net, sel.id); if (n && n.model) { persist(); LAB.id = null; powerOn(n.model, true); authed = false; sessionStorage.removeItem('fwemu.auth'); doBoot(); } break; }
    }
  };
})();
