'use strict';
/* Hands On Lab for Emulator Lab (unofficial training tool).
   Prebuilt and creatable lab setups with every kind of network device. Shows live connectivity traffic,
   a hop-by-hop "backend" diagram of what each device does to a packet, a log of what happens in the
   background when you change something, and a preview of each device's internal OS / firmware. */
(() => {
  const KEY = 'emu.hands', NW = 132, NH = 50, CW = 1200, CH = 720;
  const loadH = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  let labs = loadH();
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(labs)); } catch (e) { } };
  const HANDS = window.HANDS = { id: null };
  const cur = () => labs.find(l => l.id === HANDS.id);
  let sel = null, connect = false, pend = null, tab = 'traffic', selFlow = null, palQ = '', running = !matchMedia('(prefers-reduced-motion: reduce)').matches, snap = null, drag = null, stats = { flow: {}, node: {}, rule: {} }, timer = 0, itab = 'os', iNode = null, bootT = 0;
  let seq = 0; const uid = p => p + Date.now().toString(36) + (seq++).toString(36);

  // type: [icon, label, role, model category]
  const T = {
    cloud: ['☁', 'Internet', 'cloud'],
    pc: ['🖥', 'PC', 'host'], laptop: ['💻', 'Laptop', 'host'], phone: ['📱', 'Smartphone', 'host'], printer: ['🖨', 'Printer', 'host'], server: ['🗄', 'Server', 'host'], camera: ['📷', 'IP camera', 'host', 'camera'], acs: ['🔐', 'Access controller', 'host', 'acs'], bio: ['🖐', 'Biometric terminal', 'host', 'bio'], bms: ['🏢', 'BMS controller', 'host', 'bms'],
    webserver: ['🌐', 'Web server', 'host'], appserver: ['⚙', 'Application server', 'host'], dbserver: ['🗃', 'Database server', 'host'], dnsserver: ['📖', 'DNS server', 'host'], dhcpserver: ['🏷', 'DHCP server', 'host'], mailserver: ['✉', 'Mail server', 'host'], fileserver: ['📁', 'File server', 'host'], adserver: ['🪪', 'Domain controller (AD)', 'host'], radiusserver: ['🔑', 'RADIUS / NAC server', 'host'], proxyserver: ['🧿', 'Proxy server', 'host'], vpnserver: ['🔒', 'VPN server', 'host'], syslogserver: ['📊', 'Syslog / SIEM server', 'host'], ntpserver: ['🕒', 'NTP server', 'host'], ftpserver: ['📤', 'FTP / SFTP server', 'host'], backupserver: ['💽', 'Backup server', 'host'], pbx: ['☎', 'VoIP PBX server', 'host'], nvr: ['📼', 'NVR / recorder', 'host', 'nvr'], monserver: ['📈', 'Monitoring server', 'host'], hypervisor: ['🧱', 'Hypervisor host', 'host'], printserver: ['🖨', 'Print server', 'host'],
    tablet: ['📲', 'Tablet', 'host'], tv: ['📺', 'Smart TV', 'host'], console: ['🎮', 'Game console', 'host'], speaker: ['🔊', 'Smart speaker', 'host'], iot: ['💡', 'Smart-home device', 'host'], thermo: ['🌡', 'Smart thermostat', 'host'], sensor: ['📡', 'IoT sensor', 'host'],
    wks: ['🖥', 'Workstation', 'host'], thin: ['🖳', 'Thin client', 'host'], nas: ['💾', 'NAS / storage', 'host'], ipphone: ['☎', 'IP phone', 'host'], mfp: ['🖨', 'Network printer / MFP', 'host'], pos: ['🧾', 'POS terminal', 'host'], kiosk: ['🏧', 'Kiosk / ATM', 'host'], projector: ['📽', 'Network projector', 'host'], scanner: ['🔖', 'Barcode scanner', 'host'],
    switch: ['🔀', 'Switch', 'l2', 'switch'], ap: ['📶', 'Access point', 'l2', 'ap'], wap: ['📡', 'Wireless AP', 'l2', 'wap'], wireless: ['🎛', 'Wireless controller', 'l2', 'wireless'], bridge: ['🌉', 'Bridge', 'l2', 'bridge'],
    repeater: ['🔁', 'Repeater', 'l2', 'repeater'], hub: ['🔌', 'Hub', 'l2', 'hub'], tap: ['🔍', 'Network TAP', 'l2', 'tap'], modem: ['📠', 'Modem / ONT', 'l2', 'modem'], ids: ['🕵', 'IDS / IPS (inline)', 'l2', 'ids'],
    router: ['🧭', 'Router', 'l3', 'router'], firewall: ['🛡', 'Firewall', 'l3', 'firewall'], gateway: ['🚪', 'Gateway', 'l3', 'gateway'], loadbalancer: ['⚖', 'Load balancer', 'l3', 'loadbalancer'],
  };
  const PAL = { 'Endpoints': ['pc', 'laptop', 'phone', 'printer', 'server', 'camera', 'acs', 'bio', 'bms', 'tablet', 'tv', 'console', 'speaker', 'iot', 'thermo', 'sensor', 'wks', 'thin', 'nas', 'ipphone', 'mfp', 'pos', 'kiosk', 'projector', 'scanner'], 'Servers': ['webserver', 'appserver', 'dbserver', 'dnsserver', 'dhcpserver', 'mailserver', 'fileserver', 'adserver', 'radiusserver', 'proxyserver', 'vpnserver', 'syslogserver', 'ntpserver', 'ftpserver', 'backupserver', 'pbx', 'nvr', 'monserver', 'hypervisor', 'printserver'], 'Layer 2 & wireless': ['switch', 'ap', 'wap', 'wireless', 'bridge', 'repeater', 'hub', 'tap', 'modem', 'ids'], 'Layer 3 & security': ['router', 'firewall', 'gateway', 'loadbalancer'], 'Internet': ['cloud'] };
  const role = n => T[n.type][2];
  const nodeBy = (lab, id) => lab.nodes.find(n => n.id === id);
  const linksOf = (lab, n) => lab.links.filter(l => l.a === n.id || l.b === n.id);
  const oth = (l, n) => l.a === n.id ? l.b : l.a;
  const endIf = (l, n) => l.a === n.id ? l.ia : l.ib;
  const ip2n = s => { const p = String(s || '').split('.'); if (p.length !== 4 || p.some(x => !/^\d{1,3}$/.test(x) || +x > 255)) return null; return ((+p[0] << 24) | (+p[1] << 16) | (+p[2] << 8) | +p[3]) >>> 0; };
  const n2ip = n => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
  const pfx = m => { const n = ip2n(m); if (n === null) return null; let c = 0, z = false; for (let i = 31; i >= 0; i--) { const b = (n >>> i) & 1; if (b) { if (z) return null; c++; } else z = true; } return c; };
  const inNet = (ip, base, mask) => { const a = ip2n(ip), b = ip2n(base), p = pfx(mask); if (a === null || b === null || p === null) return false; const m = p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0; return (a & m) === (b & m); };
  const isPriv = ip => inNet(ip, '10.0.0.0', '255.0.0.0') || inNet(ip, '172.16.0.0', '255.240.0.0') || inNet(ip, '192.168.0.0', '255.255.0.0');
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const mac = (id, k = 0) => { const h = hash(id + ':' + k); return ['02', '00', ...[24, 16, 8, 0].map(s => ((h >>> s) & 255).toString(16).padStart(2, '0'))].join(':'); };
  const ipOn = (n, l) => role(n) === 'host' ? n.ip : role(n) === 'l3' ? (endIf(l, n) || {}).ip : role(n) === 'cloud' ? 'public' : '';
  const maskOn = (n, l) => role(n) === 'host' ? n.mask : (endIf(l, n) || {}).mask;
  const addrs = (lab, n) => role(n) === 'host' ? (n.ip ? [n.ip] : []) : role(n) === 'l3' ? linksOf(lab, n).map(l => endIf(l, n).ip).filter(Boolean) : [];
  const cidr = (ip, m) => ip + '/' + pfx(m);

  // ---------- model ----------
  function addNode(lab, type, x, y, name, extra) {
    const r = T[type][2], n = { id: uid('n'), type, name: name || T[type][1] + ' ' + (lab.nodes.filter(k => k.type === type).length + 1), x, y, model: '', off: false };
    if (r === 'host') Object.assign(n, { dhcp: true, ip: '', mask: '255.255.255.0', gw: '' });
    if (r === 'l3') Object.assign(n, { gw: '', nat: true });
    if (type === 'firewall') Object.assign(n, { rules: [], def: 'deny' });
    if (type === 'ids') n.block = '23,445';
    if (type === 'loadbalancer') Object.assign(n, { vip: '', pool: [] });
    lab.nodes.push(Object.assign(n, extra || {})); return n;
  }
  function addLink(lab, a, b, o) {
    if (!a || !b || a === b) return 'Pick two different devices';
    for (const n of [a, b]) if (role(n) === 'host' && linksOf(lab, n).length >= 1) return n.name + ' has only one network port';
    lab.links.push({ id: uid('l'), a: a.id, b: b.id, vlan: 1, down: false, ia: Object.assign({ ip: '', mask: '255.255.255.0', dhcp: false }, o && o.ia), ib: Object.assign({ ip: '', mask: '255.255.255.0', dhcp: false }, o && o.ib) });
    if (o && o.vlan) lab.links.at(-1).vlan = o.vlan; return '';
  }
  function l2reach(lab, start, link, vl) {
    const out = [], seen = new Set([start.id]), vlan = vl || link.vlan || 1, q = [{ id: oth(link, start), link, path: [] }];
    while (q.length) {
      const { id, link: lk, path } = q.shift(), node = nodeBy(lab, id); if (!node || node.off || lk.down) continue;
      if (role(node) === 'l2') { if (seen.has(id)) continue; seen.add(id); linksOf(lab, node).forEach(l2 => { if (l2 !== lk && (l2.vlan || 1) === vlan) q.push({ id: oth(l2, node), link: l2, path: [...path, node] }); }); }
      else out.push({ node, link: lk, path });
    }
    return out;
  }
  function runDhcp(lab) {
    let ok = 0, tot = 0; const used = () => new Set(lab.nodes.flatMap(n => addrs(lab, n)));
    lab.nodes.filter(h => role(h) === 'host' && h.dhcp && !h.off).forEach(h => {
      tot++; h.ip = ''; h.gw = ''; const l = linksOf(lab, h)[0]; if (!l) return;
      const srv = l2reach(lab, h, l).find(e => role(e.node) === 'l3' && endIf(e.link, e.node).dhcp && endIf(e.link, e.node).ip); if (!srv) return;
      const f = endIf(srv.link, srv.node), p = pfx(f.mask); if (p === null || p > 29) return; const u = used(), base = (ip2n(f.ip) & ip2n(f.mask)) >>> 0;
      for (let k = 100; k < 250; k++) { const c = n2ip((base + k) >>> 0); if (!u.has(c)) { Object.assign(h, { ip: c, mask: f.mask, gw: f.ip }); ok++; break; } }
    });
    return { ok, tot };
  }

  // ---------- packet tracing: what each device does, hop by hop ----------
  const portOf = f => f.port && f.port !== 'any' ? +f.port : 0;
  const matchNet = (spec, ip) => !spec || spec === 'any' || (spec.includes('/') ? inNet(ip, spec.split('/')[0], n2ip(((0xffffffff << (32 - (+spec.split('/')[1] || 0))) >>> 0))) : spec === ip);
  function evalRules(fw, sip, dip, port) {
    const rs = fw.rules || [];
    for (let i = 0; i < rs.length; i++) { const r = rs[i]; if (r.on === false) continue; if (matchNet(r.src, sip) && matchNet(r.dst, dip) && (!r.port || r.port === 'any' || +r.port === port)) return { act: r.act, i, text: `Policy #${i + 1} matched (${r.src || 'any'} → ${r.dst || 'any'} ${r.port && r.port !== 'any' ? 'port ' + r.port : 'any port'}) → ${r.act.toUpperCase()}` }; }
    return { act: fw.def || 'deny', i: -1, text: `No rule matched → default ${(fw.def || 'deny').toUpperCase()}` };
  }
  const flowDst = (lab, f) => f.dstNode ? (addrs(lab, nodeBy(lab, f.dstNode) || {}).length ? addrs(lab, nodeBy(lab, f.dstNode))[0] : '') : f.dst;
  function trace(lab, srcId, dstIp0, port) {
    const steps = [], path = []; let dip = dstIp0, sip = '', ttl = 64;
    const src = nodeBy(lab, srcId);
    const st = (n, stage, t, x) => steps.push(Object.assign({ n, stage, t, sip, dip, ttl }, x || {}));
    const fail = (why, n, stage) => { steps.push({ n, stage: stage || 'drop', t: why, drop: true, sip, dip, ttl }); return { ok: false, why, steps, path, at: n }; };
    const done = t => ({ ok: true, why: t, steps, path });
    if (!src) return { ok: false, why: 'Source device is gone', steps, path };
    path.push(src);
    if (src.off) return fail('Source is powered off', src);
    if (role(src) !== 'host') return fail('Pick an end device as the source', src);
    const link = linksOf(lab, src)[0]; if (!link) return fail('No cable connected', src);
    if (link.down) return fail('Link is down', src);
    if (!src.ip) return fail('No IP address (run DHCP or set one)', src);
    if (!dip) return fail('No destination address', src);
    sip = src.ip;
    const label = port ? `TCP/${port}` : 'ICMP';
    st(src, 'tx', `Application sends ${label} to ${dip}`);
    const local = inNet(dip, src.ip, src.mask); let nh = dip;
    if (local) st(src, 'route', `${dip} is on my subnet ${cidr(src.ip, src.mask)} → deliver directly`);
    else { if (!src.gw) return fail('No default gateway configured', src, 'route'); if (!inNet(src.gw, src.ip, src.mask)) return fail(`Gateway ${src.gw} is not on my subnet`, src, 'route'); nh = src.gw; st(src, 'route', `${dip} is off-link → next hop is default gateway ${nh}`); }
    st(src, 'arp', `ARP request: who has ${nh}? (broadcast in VLAN ${link.vlan || 1})`);
    // carry a frame across the Layer-2 devices between two Layer-3 devices
    function l2(from, lk, want) {
      const hit = l2reach(lab, from, lk).find(want); if (!hit) return null;
      for (const s of hit.path) {
        path.push(s);
        if (s.type === 'ids' && port && String(s.block || '').split(',').map(x => x.trim()).includes(String(port))) return { drop: s };
        const vl = lk.vlan || 1, msg = { switch: `MAC table lookup → frame forwarded out the port toward the destination (VLAN ${vl})`, hub: 'Hub repeats the frame out every port (one collision domain)', ap: 'Wi-Fi bridge: 802.11 frame converted to 802.3 Ethernet', wap: 'Wireless AP bridges the radio client onto the wire', wireless: 'Controller tunnels the client frame (CAPWAP) to the network', bridge: 'Bridge forwards the frame between the two segments', repeater: 'Repeater regenerates the signal onto the next segment', tap: 'TAP copies the frame to its monitor port, original passes through', modem: 'Modem converts line framing to Ethernet', ids: `Inline IDS/IPS inspected TCP/${port || 'ICMP'}: no signature match, forwarded` }[s.type];
        st(s, 'l2', msg);
      }
      return hit;
    }
    function hop(from, lk, want, hops, nhLabel) {
      const r = l2(from, lk, want); if (!r) return fail(`ARP failed: nothing answers for ${nhLabel} on this segment (cable, VLAN or power problem?)`, from, 'arp');
      if (r.drop) return fail(`${r.drop.name} (IPS) dropped TCP/${port}: signature match on ports ${r.drop.block}`, r.drop, 'policy');
      const X = r.node, inL = r.link; path.push(X);
      if (role(X) === 'cloud') { st(X, 'rx', 'Packet delivered to the Internet; reply returns the same way via the NAT / state table'); return done('Delivered to the Internet'); }
      if (role(X) === 'host') { st(X, 'rx', `Delivered to ${X.name}; reply uses the return path`); return done(`Delivered to ${X.name}`); }
      st(X, 'rx', `Frame arrives on ${ipOn(X, inL)} (VLAN ${inL.vlan || 1}), destination MAC is mine → Layer 3`);
      if (--ttl <= 0) return fail('TTL expired in transit (routing loop?)', X, 'route');
      if (X.type === 'loadbalancer' && X.vip && dip === X.vip && (X.pool || []).length) {
        const pool = X.pool.map(i => nodeBy(lab, i)).filter(Boolean); if (pool.length) { const b = pool[(ip2n(sip) || 0) % pool.length]; st(X, 'policy', `Virtual server ${X.vip} matched, source-IP hash picked pool member ${b.name} (${b.ip || '?'})`); dip = b.ip || dip; }
      } else if (addrs(lab, X).includes(dip)) { st(X, 'rx', `${dip} is one of my own addresses → delivered to ${X.name}`); return done(`Delivered to ${X.name}`); }
      let eg = null, nh2 = dip, toCloud = false;
      const ls = linksOf(lab, X).filter(l => !l.down);
      eg = ls.find(l => { const ip = ipOn(X, l), m = maskOn(X, l); return ip && inNet(dip, ip, m) && l !== inL; });
      if (eg) st(X, 'route', `Route lookup: ${dip} is directly connected via ${ipOn(X, eg)} (${cidr(ipOn(X, eg), maskOn(X, eg))})`);
      else if (!isPriv(dip) && (eg = ls.find(l => l2reach(lab, X, l).some(e => role(e.node) === 'cloud')))) { toCloud = true; st(X, 'route', `Route lookup: ${dip} is public → default route out ${ipOn(X, eg)} toward the Internet`); }
      else if (X.gw) { eg = ls.find(l => ipOn(X, l) && inNet(X.gw, ipOn(X, l), maskOn(X, l))); if (!eg) return fail(`Default gateway ${X.gw} is not reachable from any interface of ${X.name}`, X, 'route'); nh2 = X.gw; st(X, 'route', `Route lookup: default route via ${X.gw}`); }
      else return fail(`No route to ${dip}: ${X.name} has no matching or default route`, X, 'route');
      if (X.type === 'firewall') { const m = evalRules(X, sip, dip, port); st(X, 'policy', m.text, { rule: m.i }); if (m.act !== 'allow') return fail(`Blocked by ${X.name}: ${m.text}`, X, 'policy'); }
      if (toCloud && X.nat !== false && isPriv(sip)) { const o = sip; sip = ipOn(X, eg); st(X, 'nat', `Source NAT: ${o} → ${sip} (translation stored so the reply can be mapped back)`); }
      st(X, 'tx', `Forward out ${ipOn(X, eg)}, TTL ${ttl}, next MAC ${mac(oth(eg, X))}`);
      if (toCloud) return hop(X, eg, e => role(e.node) === 'cloud', hops + 1, 'the Internet');
      if (hops > 10) return fail('Too many hops', X, 'route');
      return hop(X, eg, e => ipOn(e.node, e.link) === nh2 || (e.node.vip && e.node.vip === nh2), hops + 1, nh2);
    }
    return hop(src, link, e => ipOn(e.node, e.link) === nh || (e.node.vip && e.node.vip === nh), 0, nh);
  }
  const runFlow = (lab, f) => trace(lab, f.src, flowDst(lab, f), portOf(f));

  // ---------- derived state (used by internals and by the change log) ----------
  function macTable(lab, n) { const rows = []; linksOf(lab, n).forEach((l, i) => { l2reach(lab, n, l).forEach(e => rows.push({ vlan: l.vlan || 1, mac: mac(e.node.id), port: 'Port ' + (i + 1) + ' → ' + (e.path[0] || e.node).name, dev: e.node.name })); }); return rows; }
  function arpTable(lab, n) { const rows = []; linksOf(lab, n).forEach(l => { l2reach(lab, n, l).forEach(e => { const ip = ipOn(e.node, e.link); if (ip && ip !== 'public') rows.push({ ip, mac: mac(e.node.id), dev: e.node.name }); }); }); return rows; }
  function routeTable(lab, n) {
    const rows = []; if (role(n) === 'host') { if (n.ip) rows.push(['C', cidr(n.ip, n.mask), 'directly connected, eth0']); if (n.gw) rows.push(['S*', '0.0.0.0/0', 'via ' + n.gw]); return rows; }
    linksOf(lab, n).forEach((l, i) => { const e = endIf(l, n); if (e && e.ip) rows.push(['C', cidr(e.ip, e.mask), 'directly connected, if' + i + (l.vlan > 1 ? '.' + l.vlan : '')]); });
    if (n.gw) rows.push(['S*', '0.0.0.0/0', 'via ' + n.gw]); return rows;
  }
  function snapshot(lab) {
    const s = { flows: {}, mac: {}, route: {}, ip: {} };
    (lab.flows || []).forEach(f => { const r = runFlow(lab, f); s.flows[f.id] = { ok: r.ok, why: r.why, hops: r.path.map(p => p.name).join(' → '), name: flowName(lab, f) }; });
    lab.nodes.forEach(n => { if (role(n) === 'l2') s.mac[n.id] = macTable(lab, n).map(r => r.vlan + ' ' + r.dev + ' ' + r.port).sort().join('|'); if (role(n) !== 'cloud') s.route[n.id] = routeTable(lab, n).map(r => r.join(' ')).join('|'); s.ip[n.id] = addrs(lab, n).join(','); });
    return s;
  }
  const flowName = (lab, f) => { const a = nodeBy(lab, f.src), b = f.dstNode ? nodeBy(lab, f.dstNode) : null; return `${a ? a.name : '?'} → ${b ? b.name : f.dst}${f.port && f.port !== 'any' ? ':' + f.port : ''}`; };
  const ACTIONS = {
    ip: ['ARP cache flushed on this device and its neighbours', 'Gratuitous ARP announces the new address', 'Connected route re-computed in the routing table', 'Existing sessions through this address are timed out'],
    vlan: ['Broadcast domain re-computed for the old and the new VLAN', 'Switch ages out learned MAC entries on the port', 'STP sends a topology-change notification', 'Hosts re-ARP and the MAC table is re-learned'],
    rule: ['Policy compiled into the packet-filter rule table', 'Rule table swapped in atomically (no packet loss)', 'Connection-tracking entries re-evaluated against the new policy', 'Hit counters kept for unchanged rules'],
    nat: ['Translation table cleared for this interface', 'New connections get source addresses rewritten from now on', 'Existing translated sessions finish on the old mapping'],
    power: ['Link-down / link-up event raised on every neighbour', 'MAC and ARP entries pointing at this device are aged out', 'Spanning tree and routes re-converge', 'Sessions through the device time out'],
    link: ['Link state change detected (carrier up/down)', 'Layer-2 forwarding tables re-learned', 'Routes using this interface are added or withdrawn'],
    node: ['Device added to / removed from the topology', 'Neighbour discovery (ARP / LLDP) refreshes on adjacent ports', 'Routes and MAC entries re-computed'],
    cfg: ['Running configuration updated in memory', 'Daemons re-read the changed section (no reboot needed)', 'Change written to the audit log'],
    lb: ['Pool membership re-computed', 'Health checks restarted for the new members', 'New connections use the updated server list'],
    ids: ['Signature set reloaded in the detection engine', 'Inline queue drained and resumed'],
  };
  function applyChange(desc, kind, nodeName) {
    const lab = cur(); if (!lab) return; const before = snap || snapshot(lab), after = snapshot(lab); snap = after;
    const impact = [];
    Object.keys(after.flows).forEach(id => { const a = after.flows[id], b = before.flows[id]; if (!b) return; if (a.ok !== b.ok) impact.push({ ok: a.ok, t: `${a.name}: ${b.ok ? 'was delivered' : 'was failing'} → now ${a.ok ? 'DELIVERED' : 'FAILED (' + a.why + ')'}` }); else if (a.hops !== b.hops && a.ok) impact.push({ ok: true, t: `${a.name}: path changed to ${a.hops}` }); });
    const macCh = Object.keys(after.mac).filter(id => before.mac[id] !== undefined && before.mac[id] !== after.mac[id]).map(id => (nodeBy(lab, id) || {}).name).filter(Boolean);
    const rtCh = Object.keys(after.route).filter(id => before.route[id] !== undefined && before.route[id] !== after.route[id]).map(id => (nodeBy(lab, id) || {}).name).filter(Boolean);
    if (macCh.length) impact.push({ ok: true, t: 'MAC table changed on: ' + macCh.join(', ') });
    if (rtCh.length) impact.push({ ok: true, t: 'Routing table changed on: ' + rtCh.join(', ') });
    (lab.log = lab.log || []).unshift({ t: Date.now(), desc, kind, node: nodeName || '', acts: ACTIONS[kind] || ACTIONS.cfg, impact }); lab.log.length = Math.min(lab.log.length, 40);
    persist(); drawCanvas(); drawPanel(); drawIns();
    if (tab !== 'changes') { const b = document.querySelector('[data-act="hands-tab"][data-k="changes"]'); if (b) b.classList.add('flash'); }
  }

  // ---------- prebuilt labs ----------
  const R = (act, src, dst, port) => ({ on: true, act, src, dst, port: port || 'any' });
  const SCEN = {
    home: { ico: '🏠', t: 'Home internet', d: 'Modem, gateway, Wi-Fi AP, PC, phone and printer', goals: ['Watch the PC → Internet flow: it is NATed by the gateway.', 'Power off the modem and see which devices lose the Internet.', 'Open 🔬 Internals on the gateway to see its OS and NAT table.'],
      build(lab, N, L, F) { const c = N('cloud', 150, 70), m = N('modem', 150, 190, 'DSL modem'), g = N('gateway', 150, 320, 'Home gateway'), sw = N('switch', 430, 320, 'Home switch'), ap = N('ap', 720, 320, 'Wi-Fi AP'), pc = N('pc', 380, 480, 'Desktop PC'), pr = N('printer', 540, 480, 'Printer'), ph = N('phone', 700, 480, 'Phone'), lp = N('laptop', 860, 480, 'Laptop');
        L(c, m); L(m, g, { ib: { ip: '203.0.113.2', mask: '255.255.255.252' } }); L(g, sw, { ia: { ip: '192.168.1.1', mask: '255.255.255.0', dhcp: true } }); L(sw, ap); L(sw, pc); L(sw, pr); L(ap, ph); L(ap, lp);
        F(pc, '8.8.8.8', 443); F(ph, '8.8.8.8', 443); F(lp, null, 631, pr); } },
    office: { ico: '🏢', t: 'Office with firewall + NAT', d: 'Stateful firewall with rules, NAT, switch, PCs and a file server', goals: ['Disable rule #1 (web access) on the firewall and read the Changes tab.', 'Flow PC → Internet:22 is blocked: find which rule decides that in the Backend tab.', 'Add an ALLOW rule for port 22 and watch the flow turn green.'],
      build(lab, N, L, F) { const c = N('cloud', 560, 60), fw = N('firewall', 560, 190, 'Edge firewall'), sw = N('switch', 560, 330, 'Office switch'), p1 = N('pc', 330, 500, 'PC 1'), p2 = N('pc', 500, 500, 'PC 2'), s1 = N('server', 700, 500, 'File server', { dhcp: false, ip: '10.0.0.10', mask: '255.255.255.0', gw: '10.0.0.1' }), pr = N('printer', 870, 500, 'Printer');
        fw.rules = [R('allow', '10.0.0.0/24', 'any', '80'), R('allow', '10.0.0.0/24', 'any', '443'), R('allow', '10.0.0.0/24', 'any', '53')];
        L(c, fw, { ib: { ip: '203.0.113.2', mask: '255.255.255.252' } }); L(fw, sw, { ia: { ip: '10.0.0.1', mask: '255.255.255.0', dhcp: true } }); L(sw, p1); L(sw, p2); L(sw, s1); L(sw, pr);
        F(p1, '8.8.8.8', 443); F(p1, '8.8.8.8', 22); F(p2, null, 445, s1); } },
    vlan: { ico: '🧩', t: 'VLANs + inter-VLAN routing', d: 'One switch, two VLANs, a router between them', goals: ['PC A1 → PC A2 stays inside VLAN 10: no router in the path.', 'PC A1 → Server B crosses the router: read the Backend tab to see the route lookup.', 'Change PC B1\'s cable to VLAN 10 and watch the MAC table and flows change.'],
      build(lab, N, L, F) { const r = N('router', 560, 110, 'Core router'), sw = N('switch', 560, 290, 'Campus switch'), a1 = N('pc', 280, 480, 'PC A1'), a2 = N('pc', 440, 480, 'PC A2'), b1 = N('pc', 700, 480, 'PC B1'), sb = N('server', 860, 480, 'Server B', { dhcp: false, ip: '10.20.0.10', mask: '255.255.255.0', gw: '10.20.0.1' });
        L(r, sw, { vlan: 10, ia: { ip: '10.10.0.1', mask: '255.255.255.0', dhcp: true } }); L(r, sw, { vlan: 20, ia: { ip: '10.20.0.1', mask: '255.255.255.0', dhcp: true } }); L(sw, a1, { vlan: 10 }); L(sw, a2, { vlan: 10 }); L(sw, b1, { vlan: 20 }); L(sw, sb, { vlan: 20 });
        F(a1, null, 80, a2); F(a1, null, 80, sb); F(b1, null, 80, sb); } },
    dmz: { ico: '🌐', t: 'DMZ web server', d: 'Three-zone firewall: Internet, LAN and DMZ', goals: ['The DMZ server may not reach the LAN: follow the blocked flow in the Backend tab.', 'Remove the LAN → DMZ rule and see which flow breaks.', 'Open 🔬 Internals on the firewall: OS layers, policy counters and sessions.'],
      build(lab, N, L, F) { const c = N('cloud', 560, 50), fw = N('firewall', 560, 190, 'Perimeter firewall'), s1 = N('switch', 300, 360, 'LAN switch'), s2 = N('switch', 820, 360, 'DMZ switch'), p1 = N('pc', 220, 540, 'LAN PC 1'), p2 = N('pc', 380, 540, 'LAN PC 2'), w = N('server', 820, 540, 'Web server', { dhcp: false, ip: '172.16.0.10', mask: '255.255.255.0', gw: '172.16.0.1' });
        fw.rules = [R('allow', 'any', '172.16.0.10', '443'), R('allow', '10.0.0.0/24', '172.16.0.0/24', 'any'), R('allow', '10.0.0.0/24', 'any', '443'), R('allow', '10.0.0.0/24', 'any', '53')];
        L(c, fw, { ib: { ip: '203.0.113.2', mask: '255.255.255.252' } }); L(fw, s1, { ia: { ip: '10.0.0.1', mask: '255.255.255.0', dhcp: true } }); L(fw, s2, { ia: { ip: '172.16.0.1', mask: '255.255.255.0' } }); L(s1, p1); L(s1, p2); L(s2, w);
        F(p1, '172.16.0.10', 443); F(p1, '8.8.8.8', 443); F(w, null, 445, p1); } },
    guest: { ico: '📶', t: 'Guest Wi-Fi isolation', d: 'Staff LAN and guest Wi-Fi on separate VLANs behind one firewall', goals: ['Guests can browse the Internet but not reach staff PCs.', 'Allow guest → staff on port 445 and confirm what changed.', 'Move the guest AP cable to VLAN 1: what happens to guest DHCP?'],
      build(lab, N, L, F) { const c = N('cloud', 560, 50), fw = N('firewall', 560, 190, 'Branch firewall'), sw = N('switch', 300, 360, 'Staff switch'), ap = N('ap', 820, 360, 'Guest AP'), p1 = N('pc', 220, 540, 'Staff PC 1'), p2 = N('laptop', 380, 540, 'Staff laptop'), g1 = N('phone', 740, 540, 'Guest phone'), g2 = N('laptop', 900, 540, 'Guest laptop');
        fw.rules = [R('deny', '192.168.99.0/24', '10.0.0.0/24', 'any'), R('allow', '192.168.99.0/24', 'any', '443'), R('allow', '192.168.99.0/24', 'any', '53'), R('allow', '10.0.0.0/24', 'any', 'any')];
        L(c, fw, { ib: { ip: '203.0.113.2', mask: '255.255.255.252' } }); L(fw, sw, { ia: { ip: '10.0.0.1', mask: '255.255.255.0', dhcp: true } }); L(fw, ap, { vlan: 99, ia: { ip: '192.168.99.1', mask: '255.255.255.0', dhcp: true } }); L(sw, p1); L(sw, p2); L(ap, g1, { vlan: 99 }); L(ap, g2, { vlan: 99 });
        F(g1, '8.8.8.8', 443); F(g1, null, 445, p1); F(p1, '8.8.8.8', 443); } },
    lb: { ico: '⚖', t: 'Load-balanced web farm', d: 'Firewall, load balancer with a virtual IP and three servers', goals: ['Each client is mapped to a pool member by source-IP hash: see it in the Backend tab.', 'Power off a web server: does the flow still work? (the LB has no health check in this lab)', 'Change the pool in the load balancer inspector and read the Changes tab.'],
      build(lab, N, L, F) { const c = N('cloud', 300, 50), fw = N('firewall', 300, 190, 'Edge firewall'), sw1 = N('switch', 140, 340, 'Client switch'), lb = N('loadbalancer', 520, 340, 'Load balancer', { vip: '10.0.1.100' }), sw2 = N('switch', 520, 480, 'Server switch'), p1 = N('pc', 60, 500, 'Client 1'), p2 = N('pc', 220, 500, 'Client 2');
        const w = [1, 2, 3].map(i => N('server', 360 + i * 170, 640, 'Web ' + i, { dhcp: false, ip: '192.168.50.1' + i, mask: '255.255.255.0', gw: '192.168.50.1' })); lb.pool = w.map(x => x.id);
        fw.rules = [R('allow', 'any', 'any', 'any')];
        L(c, fw, { ib: { ip: '203.0.113.2', mask: '255.255.255.252' } }); L(fw, sw1, { ia: { ip: '10.0.0.1', mask: '255.255.255.0', dhcp: true } }); L(fw, lb, { ia: { ip: '10.0.1.1', mask: '255.255.255.0' }, ib: { ip: '10.0.1.2', mask: '255.255.255.0' } }); L(lb, sw2, { ia: { ip: '192.168.50.1', mask: '255.255.255.0' } }); L(sw1, p1); L(sw1, p2); w.forEach(x => L(sw2, x)); lb.gw = '10.0.1.1';
        F(p1, '10.0.1.100', 443); F(p2, '10.0.1.100', 443); F(p1, '8.8.8.8', 443); } },
    ips: { ico: '🕵', t: 'Inline IPS + TAP', d: 'IPS between the firewall and the LAN, plus a passive TAP', goals: ['Flow PC → Internet:23 (Telnet) is dropped by the IPS: find the exact device in the Backend tab.', 'Remove 23 from the IPS block list and see the flow turn green.', 'The TAP only copies frames: check that it never blocks anything.'],
      build(lab, N, L, F) { const c = N('cloud', 560, 50), fw = N('firewall', 560, 170, 'Edge firewall'), ids = N('ids', 560, 290, 'Inline IPS'), tp = N('tap', 560, 400, 'Network TAP'), sw = N('switch', 560, 510, 'LAN switch'), p1 = N('pc', 400, 650, 'PC 1'), p2 = N('pc', 560, 650, 'PC 2'), s = N('server', 720, 650, 'App server', { dhcp: false, ip: '10.0.0.10', mask: '255.255.255.0', gw: '10.0.0.1' });
        fw.rules = [R('allow', 'any', 'any', 'any')];
        L(c, fw, { ib: { ip: '203.0.113.2', mask: '255.255.255.252' } }); L(fw, ids, { ia: { ip: '10.0.0.1', mask: '255.255.255.0', dhcp: true } }); L(ids, tp); L(tp, sw); L(sw, p1); L(sw, p2); L(sw, s);
        F(p1, '8.8.8.8', 443); F(p1, '8.8.8.8', 23); F(p2, null, 445, s); } },
    cctv: { ico: '📹', t: 'CCTV camera network', d: 'IP cameras on their own VLAN, an NVR, a viewer PC and a firewall', goals: ['NVR → camera RTSP (554) is allowed: follow the path in the Backend tab.', 'Camera → Internet is blocked by the camera-isolation rule. Why must cameras never reach the Internet?', 'Open 🖥 Remote view on a camera for its live view, then pull the camera cable and watch it go NO SIGNAL.'],
      build(lab, N, L, F) { const c = N('cloud', 560, 40), fw = N('firewall', 560, 170, 'Edge firewall'), sw = N('switch', 560, 320, 'PoE switch'), cams = [1, 2, 3].map(i => N('camera', 220 + i * 120, 480, 'Camera ' + i)), nvr = N('nvr', 700, 480, 'NVR', { dhcp: false, ip: '10.0.60.10', mask: '255.255.255.0', gw: '10.0.60.1' }), v = N('pc', 860, 480, 'Viewer PC');
        fw.rules = [R('allow', '10.0.60.0/24', '10.0.50.0/24', '554'), R('allow', '10.0.50.0/24', '10.0.60.0/24', '554'), R('allow', '10.0.10.0/24', '10.0.60.0/24', '443'), R('deny', '10.0.50.0/24', 'any', 'any'), R('allow', '10.0.10.0/24', 'any', '443')];
        L(c, fw, { ib: { ip: '203.0.113.2', mask: '255.255.255.252' } }); L(fw, sw, { vlan: 50, ia: { ip: '10.0.50.1', mask: '255.255.255.0', dhcp: true } }); L(fw, sw, { vlan: 60, ia: { ip: '10.0.60.1', mask: '255.255.255.0' } }); L(fw, sw, { vlan: 10, ia: { ip: '10.0.10.1', mask: '255.255.255.0', dhcp: true } });
        cams.forEach(x => L(sw, x, { vlan: 50 })); L(sw, nvr, { vlan: 60 }); L(sw, v, { vlan: 10 });
        F(nvr, null, 554, cams[0]); F(nvr, null, 554, cams[1]); F(cams[0], '8.8.8.8', 443); F(v, '10.0.60.10', 443); F(v, null, 554, cams[2]); } },
    access: { ico: '🔐', t: 'Access control + biometric', d: 'Door controller and face terminals talking to an access server', goals: ['Controllers and terminals only talk to the access server on 443: see the policy hits.', 'Biometric terminal → Internet is blocked. Add an allow rule and read the Changes tab.', 'Disable rule #1 and see every door device lose its server (doors fall back to offline mode).'],
      build(lab, N, L, F) { const c = N('cloud', 560, 40), fw = N('firewall', 560, 170, 'Edge firewall'), sw = N('switch', 560, 320, 'Core switch'), dc = N('acs', 300, 480, 'Door controller'), b1 = N('bio', 450, 480, 'Face terminal 1'), b2 = N('bio', 600, 480, 'Fingerprint terminal'), s = N('server', 760, 480, 'Access server', { dhcp: false, ip: '10.0.60.10', mask: '255.255.255.0', gw: '10.0.60.1' }), a = N('pc', 910, 480, 'Security admin PC');
        fw.rules = [R('allow', '10.0.40.0/24', '10.0.60.0/24', '443'), R('allow', '10.0.10.0/24', '10.0.60.0/24', '443'), R('allow', '10.0.10.0/24', '10.0.40.0/24', '443'), R('deny', '10.0.40.0/24', 'any', 'any'), R('allow', '10.0.10.0/24', 'any', '443')];
        L(c, fw, { ib: { ip: '203.0.113.2', mask: '255.255.255.252' } }); L(fw, sw, { vlan: 40, ia: { ip: '10.0.40.1', mask: '255.255.255.0', dhcp: true } }); L(fw, sw, { vlan: 60, ia: { ip: '10.0.60.1', mask: '255.255.255.0' } }); L(fw, sw, { vlan: 10, ia: { ip: '10.0.10.1', mask: '255.255.255.0', dhcp: true } });
        L(sw, dc, { vlan: 40 }); L(sw, b1, { vlan: 40 }); L(sw, b2, { vlan: 40 }); L(sw, s, { vlan: 60 }); L(sw, a, { vlan: 10 });
        F(dc, '10.0.60.10', 443); F(b1, '10.0.60.10', 443); F(b2, '8.8.8.8', 443); F(a, null, 443, dc); F(b1, null, 3389, a); } },
    bms: { ico: '🏢', t: 'Building management (BMS)', d: 'BMS controller, thermostat and sensors on a BACnet VLAN', goals: ['BACnet is UDP 47808 in real life; this lab models it as port 47808. Follow the workstation → controller flow.', 'The sensor → Internet:80 flow is blocked, but the BMS may reach the vendor cloud on 443.', 'Change the BMS VLAN of the thermostat cable to 10 and watch it lose the controller.'],
      build(lab, N, L, F) { const c = N('cloud', 560, 40), fw = N('firewall', 560, 170, 'Building firewall'), sw = N('switch', 560, 320, 'Building switch'), bms = N('bms', 330, 480, 'BMS controller'), th = N('thermo', 480, 480, 'Thermostat'), s1 = N('sensor', 630, 480, 'Temp sensor'), s2 = N('sensor', 780, 480, 'CO2 sensor'), ws = N('pc', 930, 480, 'BMS workstation');
        fw.rules = [R('allow', '10.0.10.0/24', '10.0.70.0/24', '47808'), R('allow', '10.0.70.0/24', '10.0.10.0/24', '47808'), R('allow', '10.0.70.0/24', 'any', '443'), R('allow', '10.0.10.0/24', 'any', '443')];
        L(c, fw, { ib: { ip: '203.0.113.2', mask: '255.255.255.252' } }); L(fw, sw, { vlan: 70, ia: { ip: '10.0.70.1', mask: '255.255.255.0', dhcp: true } }); L(fw, sw, { vlan: 10, ia: { ip: '10.0.10.1', mask: '255.255.255.0', dhcp: true } });
        L(sw, bms, { vlan: 70 }); L(sw, th, { vlan: 70 }); L(sw, s1, { vlan: 70 }); L(sw, s2, { vlan: 70 }); L(sw, ws, { vlan: 10 });
        F(ws, null, 47808, bms); F(th, null, 47808, bms); F(bms, '8.8.8.8', 443); F(s1, '8.8.8.8', 80); } },
    tiers: { ico: '🗃', t: '3-tier application (web / app / DB)', d: 'Web, application and database tiers behind one firewall', goals: ['Web → App on 8080 and App → DB on 3306 are allowed, nothing else.', 'Web → DB:3306 is blocked: the web tier must never talk to the database directly.', 'Allow Web → DB and read the Changes tab to see which flow flipped.'],
      build(lab, N, L, F) { const c = N('cloud', 560, 40), fw = N('firewall', 560, 170, 'Tier firewall'), sc = N('switch', 160, 360, 'Client switch'), sw1 = N('switch', 380, 360, 'Web switch'), sa = N('switch', 640, 360, 'App switch'), sd = N('switch', 900, 360, 'DB switch'), cl = N('pc', 160, 540, 'Client PC'), web = N('webserver', 380, 540, 'Web server', { dhcp: false, ip: '172.16.1.10', mask: '255.255.255.0', gw: '172.16.1.1' }), app = N('appserver', 640, 540, 'App server', { dhcp: false, ip: '172.16.2.10', mask: '255.255.255.0', gw: '172.16.2.1' }), db = N('dbserver', 900, 540, 'DB server', { dhcp: false, ip: '172.16.3.10', mask: '255.255.255.0', gw: '172.16.3.1' });
        fw.rules = [R('allow', '10.0.0.0/24', '172.16.1.0/24', '443'), R('allow', '172.16.1.0/24', '172.16.2.0/24', '8080'), R('allow', '172.16.2.0/24', '172.16.3.0/24', '3306')];
        L(c, fw, { ib: { ip: '203.0.113.2', mask: '255.255.255.252' } }); L(fw, sc, { ia: { ip: '10.0.0.1', mask: '255.255.255.0', dhcp: true } }); L(fw, sw1, { ia: { ip: '172.16.1.1', mask: '255.255.255.0' } }); L(fw, sa, { ia: { ip: '172.16.2.1', mask: '255.255.255.0' } }); L(fw, sd, { ia: { ip: '172.16.3.1', mask: '255.255.255.0' } });
        L(sc, cl); L(sw1, web); L(sa, app); L(sd, db);
        F(cl, '172.16.1.10', 443); F(web, '172.16.2.10', 8080); F(app, '172.16.3.10', 3306); F(web, '172.16.3.10', 3306); F(cl, '172.16.3.10', 3306); } },
    retail: { ico: '🛒', t: 'Retail store (POS isolation)', d: 'POS terminals and scanners separated from back-office PCs', goals: ['POS terminals may only reach the payment provider on 443.', 'POS → manager PC:445 is blocked: lateral movement is stopped.', 'The manager PC may browse port 80; POS may not. Compare both flows in the Backend tab.'],
      build(lab, N, L, F) { const c = N('cloud', 560, 40), fw = N('firewall', 560, 170, 'Store firewall'), sw = N('switch', 560, 320, 'Store switch'), p1 = N('pos', 330, 480, 'POS 1'), p2 = N('pos', 480, 480, 'POS 2'), sc = N('scanner', 630, 480, 'Scanner'), m = N('pc', 800, 480, 'Manager PC'), pr = N('mfp', 950, 480, 'Back-office MFP');
        fw.rules = [R('allow', '10.0.20.0/24', 'any', '443'), R('deny', '10.0.20.0/24', 'any', 'any'), R('allow', '10.0.10.0/24', 'any', '80'), R('allow', '10.0.10.0/24', 'any', '443')];
        L(c, fw, { ib: { ip: '203.0.113.2', mask: '255.255.255.252' } }); L(fw, sw, { vlan: 20, ia: { ip: '10.0.20.1', mask: '255.255.255.0', dhcp: true } }); L(fw, sw, { vlan: 10, ia: { ip: '10.0.10.1', mask: '255.255.255.0', dhcp: true } });
        L(sw, p1, { vlan: 20 }); L(sw, p2, { vlan: 20 }); L(sw, sc, { vlan: 20 }); L(sw, m, { vlan: 10 }); L(sw, pr, { vlan: 10 });
        F(p1, '8.8.8.8', 443); F(p1, '8.8.8.8', 80); F(p2, null, 445, m); F(m, '8.8.8.8', 80); } },
    wan: { ico: '🛰', t: 'Two-site WAN (HQ + branch)', d: 'Two routers joined by a /30 link, each with its own LAN', goals: ['HQ PC → branch server crosses two routers: count the route lookups in the Backend tab.', 'Break the branch router default gateway (set a wrong IP) and see the flow fail at the route step.', 'Pull the WAN cable (link down) and read what the Changes tab reports.'],
      build(lab, N, L, F) { const hr = N('router', 300, 140, 'HQ router', { gw: '172.31.0.2' }), br = N('router', 820, 140, 'Branch router', { gw: '172.31.0.1' }), hs = N('switch', 300, 310, 'HQ switch'), bs = N('switch', 820, 310, 'Branch switch'), h1 = N('pc', 200, 480, 'HQ PC 1'), hsv = N('server', 400, 480, 'HQ server', { dhcp: false, ip: '10.1.0.10', mask: '255.255.255.0', gw: '10.1.0.1' }), b1 = N('pc', 720, 480, 'Branch PC'), bsv = N('server', 920, 480, 'Branch server', { dhcp: false, ip: '10.2.0.10', mask: '255.255.255.0', gw: '10.2.0.1' });
        L(hr, br, { ia: { ip: '172.31.0.1', mask: '255.255.255.252' }, ib: { ip: '172.31.0.2', mask: '255.255.255.252' } }); L(hr, hs, { ia: { ip: '10.1.0.1', mask: '255.255.255.0', dhcp: true } }); L(br, bs, { ia: { ip: '10.2.0.1', mask: '255.255.255.0', dhcp: true } });
        L(hs, h1); L(hs, hsv); L(bs, b1); L(bs, bsv);
        F(h1, '10.2.0.10', 22); F(b1, '10.1.0.10', 443); F(h1, null, 445, hsv); } },
    iot: { ico: '💡', t: 'Smart-home IoT isolation', d: 'Trusted LAN and an IoT VLAN with TV, speaker, bulb and thermostat', goals: ['IoT devices reach the Internet on 443 only and never the trusted LAN.', 'The laptop may cast to the TV (LAN → IoT), but the TV may not call back to the laptop on 445.', 'Smart bulb → Internet:23 is blocked: why is Telnet from an IoT bulb a red flag?'],
      build(lab, N, L, F) { const c = N('cloud', 560, 40), fw = N('firewall', 560, 170, 'Home firewall'), sw = N('switch', 560, 320, 'Home switch'), lp = N('laptop', 280, 480, 'Laptop'), ph = N('phone', 430, 480, 'Phone'), tv = N('tv', 600, 480, 'Smart TV'), sp = N('speaker', 740, 480, 'Smart speaker'), bu = N('iot', 880, 480, 'Smart bulb'), th = N('thermo', 1000, 480, 'Thermostat');
        fw.rules = [R('allow', '10.0.0.0/24', '10.0.30.0/24', 'any'), R('deny', '10.0.30.0/24', '10.0.0.0/24', 'any'), R('allow', '10.0.30.0/24', 'any', '443'), R('allow', '10.0.0.0/24', 'any', 'any')];
        L(c, fw, { ib: { ip: '203.0.113.2', mask: '255.255.255.252' } }); L(fw, sw, { vlan: 1, ia: { ip: '10.0.0.1', mask: '255.255.255.0', dhcp: true } }); L(fw, sw, { vlan: 30, ia: { ip: '10.0.30.1', mask: '255.255.255.0', dhcp: true } });
        L(sw, lp); L(sw, ph); [tv, sp, bu, th].forEach(x => L(sw, x, { vlan: 30 }));
        F(lp, null, 8008, tv); F(tv, null, 445, lp); F(tv, '8.8.8.8', 443); F(bu, '8.8.8.8', 23); } },
  };
  function build(kind) {
    const lab = { id: uid('h'), name: kind === 'blank' ? 'New hands-on lab' : SCEN[kind].t, nodes: [], links: [], flows: [], log: [], goals: kind === 'blank' ? ['Drag devices from the left onto the canvas, then use 🔗 Connect.', 'Open the Traffic tab to add flows between devices.', 'Change anything and read the Changes tab to see the background work.'] : SCEN[kind].goals, created: Date.now() };
    if (kind === 'blank') return lab;
    const N = (type, x, y, name, extra) => addNode(lab, type, x, y, name, extra), L = (a, b, o) => addLink(lab, a, b, o);
    const F = (src, dst, port, dstNode) => lab.flows.push({ id: uid('f'), src: src.id, dst: dst || '', dstNode: dstNode ? dstNode.id : '', port: String(port || 'any'), on: true });
    SCEN[kind].build(lab, N, L, F); runDhcp(lab); return lab;
  }

  // ---------- landing tab ----------
  HANDS.count = () => labs.length;
  HANDS.homeBody = () => {
    const card = (k, ico, t, d) => `<button class="mcard labnew" data-act="hands-new" data-k="${k}"><div class="lico">${ico}</div><h3>${t}</h3><div class="muted">${d}</div></button>`;
    return `<div class="models labtop">${Object.entries(SCEN).map(([k, s]) => card(k, s.ico, s.t, s.d)).join('')}${card('blank', '➕', 'Blank lab', 'Build your own with every kind of network device')}</div>
    <h2 class="vendor-h" style="margin-top:24px">Your labs <span class="muted">· ${labs.length}</span></h2>
    ${labs.length ? `<div class="models">${labs.map(n => `<div class="mcard"><h3>${esc(n.name)}</h3><div class="muted">${n.nodes.length} devices · ${n.links.length} links · ${(n.flows || []).length} flows</div><div class="row" style="margin-top:12px"><button class="btn pri" data-act="hands-open" data-id="${n.id}">Open</button><button class="btn" data-act="hands-dup" data-id="${n.id}">Duplicate</button><button class="btn bad" data-act="hands-del" data-id="${n.id}">Delete</button></div></div>`).join('')}</div>` : '<div class="soon card"><p class="muted">No saved hands-on labs yet. Pick a prebuilt lab above, or start a blank one.</p></div>'}`;
  };

  // ---------- editor ----------
  const hex = c => c;
  function palette() {
    const q = palQ.trim().toLowerCase();
    return Object.entries(PAL).map(([g, ks]) => { const items = ks.filter(k => !q || (T[k][1] + ' ' + k).toLowerCase().includes(q)); return items.length ? `<div class="lbl">${g}</div><div class="labgrid">${items.map(k => `<button class="btn labdev" data-act="hands-add" data-t="${k}"><span>${T[k][0]}</span>${T[k][1]}</button>`).join('')}</div>` : ''; }).join('') || '<p class="muted">No matching device.</p>';
  }
  const stageNames = { tx: 'Send', route: 'Route', arp: 'ARP', rx: 'Receive', l2: 'Switch', policy: 'Policy', nat: 'NAT', drop: 'DROP' };
  function canvas() {
    const lab = cur(), hl = selFlow ? lab.flows.find(f => f.id === selFlow) : null, hr = hl ? runFlow(lab, hl) : null, hlIds = new Set(hr ? hr.path.map(n => n.id) : []);
    const lines = lab.links.map(l => { const a = nodeBy(lab, l.a), b = nodeBy(lab, l.b); if (!a || !b) return ''; const on = hr && hr.path.some((p, i) => i && (p.id === a.id && hr.path[i - 1].id === b.id || p.id === b.id && hr.path[i - 1].id === a.id)), s = sel && sel.t === 'l' && sel.id === l.id;
      return `<g class="lnk${on ? ' hl' : ''}${s ? ' sel' : ''}${l.down || a.off || b.off ? ' off' : ''}" data-lid="${l.id}"><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="lhit"/><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="lvis"/>${l.vlan > 1 ? `<text x="${(a.x + b.x) / 2}" y="${(a.y + b.y) / 2 - 5}" class="hxv">VLAN ${l.vlan}</text>` : ''}</g>`; }).join('');
    let dots = '';
    if (running) (lab.flows || []).filter(f => f.on !== false).forEach((f, fi) => {
      const r = runFlow(lab, f), ps = r.path.filter(Boolean); if (ps.length < 2) return; const d = 'M' + ps.map(p => `${p.x},${p.y}`).join(' L'), len = ps.reduce((s, p, i) => i ? s + Math.hypot(p.x - ps[i - 1].x, p.y - ps[i - 1].y) : 0, 0), dur = Math.max(1.6, len / 150).toFixed(2), col = r.ok ? '#34d399' : '#f87171';
      for (let k = 0; k < 3; k++) dots += `<circle r="5" fill="${col}" class="hxp"><animateMotion dur="${dur}s" begin="${(k * dur / 3 + fi * 0.37).toFixed(2)}s" repeatCount="indefinite" path="${d}"/></circle>`;
      if (!r.ok && r.at) dots += `<text x="${r.at.x + NW / 2 - 8}" y="${r.at.y - NH / 2 - 4}" class="hxx">✖</text>`;
    });
    const boxes = lab.nodes.map(n => { const s = sel && sel.t === 'n' && sel.id === n.id, ips = addrs(lab, n), cls = `nd ${role(n)}${s ? ' sel' : ''}${n.off ? ' off' : ''}${pend === n.id ? ' pend' : ''}${hlIds.has(n.id) ? ' hl' : ''}`, nm = n.name.length > 12 ? n.name.slice(0, 11) + '…' : n.name;
      return `<g class="${cls}" data-nid="${n.id}" transform="translate(${n.x - NW / 2},${n.y - NH / 2})"><rect width="${NW}" height="${NH}" rx="10"/><text x="12" y="${NH / 2 + 9}" class="nico">${T[n.type][0]}</text><text x="40" y="22" class="nnm">${esc(nm)}</text><text x="40" y="38" class="nip">${esc(ips[0] || (n.type === 'cloud' ? 'public' : role(n) === 'host' && n.dhcp ? 'DHCP' : T[n.type][1]))}${ips.length > 1 ? ' +' + (ips.length - 1) : ''}</text></g>`; }).join('');
    return `${lines}${dots}${boxes}`;
  }
  const fld = (l, k, v, extra = '') => `<label class="f"><span>${l}</span><input type="text" data-hk="${k}" value="${esc(v == null ? '' : v)}" ${extra}></label>`;
  function inspector() {
    const lab = cur(); if (!sel) return `<h3>Hands-on lab</h3><p class="muted">Select a device or a cable to configure it.</p><p class="muted">Every change is analysed: the <b>Changes</b> tab shows the background work and which flows it affected.</p><p class="muted">Use 🖥 <b>Remote view</b> to log in to a device (laptop desktop, camera live view, switch console…) and 🔬 <b>Internals</b> to preview its operating system and firmware.</p>`;
    if (sel.t === 'l') { const l = lab.links.find(x => x.id === sel.id); if (!l) return ''; const a = nodeBy(lab, l.a), b = nodeBy(lab, l.b);
      const ifs = [[a, 'ia'], [b, 'ib']].filter(([n]) => role(n) === 'l3').map(([n, k]) => `<div class="ifb"><b>${esc(n.name)} interface</b>${fld('IP address', 'lif-' + k + '-ip', l[k].ip)}${fld('Mask', 'lif-' + k + '-mask', l[k].mask)}<label class="chk"><input type="checkbox" data-hk="lif-${k}-dhcp" ${l[k].dhcp ? 'checked' : ''}>DHCP server on this interface</label></div>`).join('');
      return `<h3>Cable</h3><p>${esc(a.name)} ↔ ${esc(b.name)}</p>${fld('VLAN', 'lvlan', l.vlan || 1, 'inputmode="numeric"')}<label class="chk"><input type="checkbox" data-hk="ldown" ${l.down ? 'checked' : ''}>Link down (cable pulled)</label>${ifs}<div class="row" style="margin-top:10px"><button class="btn bad" data-act="hands-dellink">Remove cable</button></div>`; }
    const n = nodeBy(lab, sel.id); if (!n) return ''; const r = role(n), cat = T[n.type][3];
    let h = `<h3>${T[n.type][0]} ${esc(T[n.type][1])}</h3>${fld('Name', 'name', n.name)}`;
    if (cat) { const list = Object.entries(MODELS).filter(([, m]) => vCat(m.v) === cat); if (list.length) h += `<label class="f"><span>Model (for the OS / firmware preview)</span><select data-hk="model"><option value="">Generic ${esc(T[n.type][1].toLowerCase())}</option>${list.slice(0, 600).map(([id, m]) => `<option value="${id}" ${n.model === id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>`; }
    if (r === 'host') h += `<label class="chk"><input type="checkbox" data-hk="dhcp" ${n.dhcp ? 'checked' : ''}>Get address by DHCP</label>${fld('IP address', 'ip', n.ip, n.dhcp ? 'placeholder="assigned by DHCP"' : '')}${fld('Subnet mask', 'mask', n.mask)}${fld('Default gateway', 'gw', n.gw)}`;
    if (r === 'l2') h += `<p class="muted">${n.type === 'ids' ? 'Inline sensor: drops TCP ports listed below.' : n.type === 'tap' ? 'Passive: copies frames to its monitor port, never blocks.' : 'Layer-2 device: forwards frames inside one VLAN.'}</p>${n.type === 'ids' ? fld('Block TCP ports (comma separated)', 'block', n.block) : ''}`;
    if (r === 'l3') {
      const ls = linksOf(lab, n); h += `<h4>Interfaces</h4>${ls.length ? ls.map(l => { const e = endIf(l, n), o = nodeBy(lab, oth(l, n)); return `<div class="ifb"><b>→ ${esc(o.name)}${l.vlan > 1 ? ' (VLAN ' + l.vlan + ')' : ''}</b>${fld('IP address', 'if-ip', e.ip, `data-lid="${l.id}"`)}${fld('Mask', 'if-mask', e.mask, `data-lid="${l.id}"`)}<label class="chk"><input type="checkbox" data-hk="if-dhcp" data-lid="${l.id}" ${e.dhcp ? 'checked' : ''}>DHCP server</label></div>`; }).join('') : '<p class="muted">Cable it to something first.</p>'}${fld('Default gateway (next hop)', 'gw', n.gw)}<label class="chk"><input type="checkbox" data-hk="nat" ${n.nat !== false ? 'checked' : ''}>Source NAT toward the Internet</label>`;
      if (n.type === 'firewall') h += `<h4>Firewall policy</h4><div class="hxrules">${(n.rules || []).map((x, i) => `<div class="hxrule"><label class="chk"><input type="checkbox" data-hk="rule-on" data-i="${i}" ${x.on !== false ? 'checked' : ''}>#${i + 1}</label><select data-hk="rule-act" data-i="${i}"><option ${x.act === 'allow' ? 'selected' : ''}>allow</option><option ${x.act === 'deny' ? 'selected' : ''}>deny</option></select><input data-hk="rule-src" data-i="${i}" value="${esc(x.src)}" placeholder="source" title="source: any, IP or a.b.c.d/n"><input data-hk="rule-dst" data-i="${i}" value="${esc(x.dst)}" placeholder="dest" title="destination"><input data-hk="rule-port" data-i="${i}" value="${esc(x.port)}" placeholder="port" title="port or any"><button class="btn bad sm" data-act="hands-delrule" data-i="${i}" aria-label="Delete rule">✕</button></div>`).join('')}</div><div class="row"><button class="btn sm" data-act="hands-addrule">+ Rule</button><label class="f" style="margin:0 0 0 auto"><select data-hk="def"><option value="deny" ${n.def !== 'allow' ? 'selected' : ''}>default: deny</option><option value="allow" ${n.def === 'allow' ? 'selected' : ''}>default: allow</option></select></label></div>`;
      if (n.type === 'loadbalancer') h += `${fld('Virtual IP (VIP)', 'vip', n.vip)}<label class="f"><span>Pool members (source-IP hash)</span><div class="hxpool">${lab.nodes.filter(x => role(x) === 'host').map(x => `<label class="chk"><input type="checkbox" data-hk="pool" data-id="${x.id}" ${(n.pool || []).includes(x.id) ? 'checked' : ''}>${esc(x.name)}</label>`).join('') || '<span class="muted">Add servers first</span>'}</div></label>`;
    }
    if (r === 'cloud') h += `<p class="muted">Simulated Internet: any public address is reachable from a device with a path to this cloud.</p>`;
    h += `<label class="chk"><input type="checkbox" data-hk="off" ${n.off ? 'checked' : ''}>Powered off / unplugged</label><div class="row" style="margin-top:10px">${r !== 'cloud' ? `<button class="btn" data-act="hands-rv" data-id="${n.id}">🖥 Remote view</button><button class="btn pri" data-act="hands-int" data-id="${n.id}">🔬 Internals</button>` : ''}<button class="btn bad" data-act="hands-delnode">Delete</button></div>`;
    return h;
  }
  function flowRows(lab) {
    const hosts = lab.nodes.filter(n => role(n) === 'host');
    const dsts = lab.nodes.filter(n => role(n) !== 'cloud' && role(n) !== 'l2');
    return `<table class="hxt"><thead><tr><th></th><th>From</th><th>To</th><th>Port</th><th>Result</th><th>Packets</th><th></th></tr></thead><tbody>${(lab.flows || []).map(f => { const r = runFlow(lab, f);
      return `<tr class="${selFlow === f.id ? 'on' : ''}" data-act="hands-flow" data-id="${f.id}"><td><input type="checkbox" data-hk="flow-on" data-id="${f.id}" ${f.on !== false ? 'checked' : ''} aria-label="Active"></td><td><select data-hk="flow-src" data-id="${f.id}">${hosts.map(h => `<option value="${h.id}" ${h.id === f.src ? 'selected' : ''}>${esc(h.name)}</option>`).join('')}</select></td><td><select data-hk="flow-dst" data-id="${f.id}">${dsts.map(d => `<option value="n:${d.id}" ${f.dstNode === d.id ? 'selected' : ''}>${esc(d.name)}${addrs(lab, d)[0] ? ' · ' + addrs(lab, d)[0] : ''}</option>`).join('')}<option value="ip:8.8.8.8" ${!f.dstNode && f.dst === '8.8.8.8' ? 'selected' : ''}>Internet · 8.8.8.8</option>${!f.dstNode && f.dst !== '8.8.8.8' ? `<option value="ip:${esc(f.dst)}" selected>${esc(f.dst)}</option>` : ''}${lab.nodes.filter(x => x.vip).map(x => `<option value="ip:${x.vip}" ${!f.dstNode && f.dst === x.vip ? 'selected' : ''}>${esc(x.name)} VIP · ${x.vip}</option>`).join('')}</select></td><td><input class="hxport" data-hk="flow-port" data-id="${f.id}" value="${esc(f.port)}"></td><td class="${r.ok ? 'hxok' : 'hxbad'}">${r.ok ? '✔ delivered' : '✖ ' + esc(r.why)}</td><td class="muted" data-fc="${f.id}">${stats.flow[f.id] || 0}</td><td><button class="btn sm" data-act="hands-backend" data-id="${f.id}" title="Show the backend working of this flow">Backend ▸</button> <button class="btn bad sm" data-act="hands-delflow" data-id="${f.id}" aria-label="Delete flow">✕</button></td></tr>`; }).join('') || '<tr><td colspan="7" class="muted">No flows yet. Add one to see traffic move through the lab.</td></tr>'}</tbody></table><div class="row" style="margin-top:8px"><button class="btn pri sm" data-act="hands-addflow">+ Add flow</button><span class="muted">Click a row to highlight its path. Green dots = delivered traffic, red dots = traffic that gets stopped (✖ marks where).</span></div>`;
  }
  const STAGES = { l3: ['rx', 'route', 'policy', 'nat', 'tx'], l2: ['rx', 'l2'], host: ['tx', 'route', 'arp', 'rx'], cloud: ['rx'] };
  function backend(lab) {
    const f = lab.flows.find(x => x.id === selFlow) || lab.flows[0]; if (!f) return '<p class="muted">Add a flow in the Traffic tab, then come back to see exactly what every device does with its packets.</p>';
    selFlow = f.id; const r = runFlow(lab, f), groups = [];
    r.steps.forEach(s => { const g = groups.at(-1); if (g && g.n === s.n) g.s.push(s); else groups.push({ n: s.n, s: [s] }); });
    const hdr = r.steps.filter(s => s.stage === 'tx' || s.stage === 'nat' || s.drop);
    return `<div class="hxbhead"><b>${esc(flowName(lab, f))}</b> <span class="${r.ok ? 'hxok' : 'hxbad'}">${r.ok ? '✔ ' + esc(r.why) : '✖ ' + esc(r.why)}</span> <select data-hk="bflow" aria-label="Flow">${lab.flows.map(x => `<option value="${x.id}" ${x.id === f.id ? 'selected' : ''}>${esc(flowName(lab, x))}</option>`).join('')}</select></div>
    <div class="hxpipe">${groups.map((g, i) => { const rr = g.n ? role(g.n) : 'host', all = STAGES[rr] || [], used = new Set(g.s.map(x => x.stage)), bad = g.s.some(x => x.drop);
      return `${i ? '<div class="hxarrow" aria-hidden="true">➜</div>' : ''}<div class="hxhop${bad ? ' bad' : ''}"><div class="hxhn">${T[g.n.type][0]} ${esc(g.n.name)}<small>${esc(T[g.n.type][1])}</small></div><div class="hxstages">${all.map(k => `<span class="hxst${used.has(k) ? ' on' : ''}">${stageNames[k]}</span>`).join('')}${bad ? '<span class="hxst bad on">DROP</span>' : ''}</div><ul>${g.s.map(x => `<li class="${x.drop ? 'bad' : ''}"><b>${stageNames[x.stage] || x.stage}</b> ${esc(x.t)}</li>`).join('')}</ul></div>`; }).join('')}</div>
    <h4 style="margin:10px 0 4px">Packet header at each step</h4><table class="hxt"><thead><tr><th>#</th><th>Device</th><th>Stage</th><th>Source IP</th><th>Destination IP</th><th>TTL</th></tr></thead><tbody>${r.steps.map((s, i) => `<tr class="${s.drop ? 'hxbad' : ''}"><td>${i + 1}</td><td>${esc(s.n ? s.n.name : '')}</td><td>${stageNames[s.stage] || s.stage}</td><td>${esc(s.sip)}</td><td>${esc(s.dip)}</td><td>${s.ttl}</td></tr>`).join('')}</tbody></table>`;
  }
  function changes(lab) {
    const l = lab.log || []; if (!l.length) return '<p class="muted">Nothing changed yet. Edit an IP address, a VLAN, a firewall rule, pull a cable or power a device off: this tab then shows the work that happens in the background and which traffic flows were affected.</p>';
    return `<div class="hxlog">${l.map(e => `<div class="hxev"><div class="hxeh"><b>${esc(e.desc)}</b><span class="muted">${new Date(e.t).toLocaleTimeString()}${e.node ? ' · ' + esc(e.node) : ''}</span></div><ol class="hxacts">${e.acts.map((a, i) => `<li><code>+${i * 40 + 5}ms</code> ${esc(a)}</li>`).join('')}</ol>${e.impact.length ? `<div class="hximp">${e.impact.map(x => `<div class="${x.ok ? 'hxok' : 'hxbad'}">${x.ok ? '✔' : '✖'} ${esc(x.t)}</div>`).join('')}</div>` : '<div class="muted">No traffic flow was affected.</div>'}</div>`).join('')}</div><div class="row"><button class="btn sm" data-act="hands-clearlog">Clear log</button></div>`;
  }
  function guide(lab) { return `<ol class="hxgoals">${(lab.goals || []).map(g => `<li>${esc(g)}</li>`).join('')}</ol><p class="muted">Tip: the 🔬 Internals button on any device shows its operating system layers, boot sequence, processes, tables and running config.</p>`; }
  function panelHtml(lab) { return tab === 'traffic' ? flowRows(lab) : tab === 'backend' ? backend(lab) : tab === 'changes' ? changes(lab) : guide(lab); }
  const TABS = [['traffic', '⚡ Traffic'], ['backend', '🧬 Backend diagram'], ['changes', '🔄 Changes'], ['guide', '🎯 Guide']];

  HANDS.render = () => {
    const lab = cur(); if (!lab) { HANDS.id = null; return render(); }
    if (!snap) snap = snapshot(lab);
    app.innerHTML = `<div class="labx hx"><div class="labbar"><button class="btn" data-act="hands-back">← Back</button><button class="btn" data-act="labs-landing" title="Go to the home page">⌂ Home</button><span class="grow"></span>
      <button class="btn ${connect ? 'pri' : ''}" data-act="hands-conn" title="Click two devices to cable them">🔗 Connect</button><button class="btn ${running ? 'pri' : ''}" data-act="hands-run" title="Animate live traffic">${running ? '⏸ Traffic' : '▶ Traffic'}</button><button class="btn" data-act="hands-dhcp">Run DHCP</button><button class="btn bad" data-act="hands-clear" title="Remove every device" aria-label="Clear">🗑</button><button class="btn" data-act="theme" aria-label="Toggle theme">${theme() === 'dark' ? '☀' : '☾'}</button></div>
      <div class="labbody"><aside class="labpal"><input id="hxq" type="search" placeholder="Search devices…" value="${esc(palQ)}" aria-label="Search devices" style="margin-bottom:8px"><div id="hxpal">${palette()}</div></aside>
      <section class="labmain"><div class="labcv" id="hxcv"><svg id="hxsvg" viewBox="0 0 ${CW} ${CH}" role="img" aria-label="Lab topology">${canvas()}</svg></div>
        <div class="hxtabs" role="tablist">${TABS.map(([k, l]) => `<button class="hxtab${tab === k ? ' on' : ''}" role="tab" data-act="hands-tab" data-k="${k}">${l}</button>`).join('')}<button class="hxtab hxtog" data-act="hands-ptog" aria-expanded="${panelOpen}" title="Show or hide this panel">${panelOpen ? '▾ Hide' : '▴ Show'}</button></div><div class="hxpanel" id="hxpanel"${panelOpen ? '' : ' hidden'}>${panelHtml(lab)}</div></section>
      <aside class="labins" id="hxins">${inspector()}</aside></div></div>`;
    $('#hxq').oninput = e => { palQ = e.target.value; $('#hxpal').innerHTML = palette(); };
    bindSvg(); zinit(); startTick();
  };
  let panelOpen = localStorage.getItem('emu.hxpanel') !== '0';
  const setPanel = on => { panelOpen = on; localStorage.setItem('emu.hxpanel', on ? '1' : '0'); const p = $('#hxpanel'), b = document.querySelector('.hxtog'); if (p) p.hidden = !on; if (b) { b.textContent = on ? '▾ Hide' : '▴ Show'; b.setAttribute('aria-expanded', on); } requestAnimationFrame(() => { const s = $('#hxsvg'); if (s && window.zoomInit && zst.v) zinit(); }); };
  const zst = { v: null }; let zfor = null;
  const zinit = () => { const lab = cur(); if (!lab) return; if (zfor !== lab.id) { zst.v = null; zfor = lab.id; } zoomInit($('#hxsvg'), zst, CW, CH, () => cur().nodes.map(n => [n.x, n.y, NW, NH])); };
  const drawCanvas = () => { const s = $('#hxsvg'); if (s) s.innerHTML = canvas(); };
  const drawIns = () => { const e = $('#hxins'); if (e) e.innerHTML = inspector(); };
  const drawPanel = () => { const e = $('#hxpanel'); if (e && cur()) e.innerHTML = panelHtml(cur()); document.querySelectorAll('.hxtab').forEach(b => b.classList.toggle('on', b.dataset.k === tab)); };
  function pt(e) { const p = zoomPt($('#hxsvg'), e); return [p.x, p.y]; }
  function bindSvg() {
    const s = $('#hxsvg'); if (!s) return; const lab = cur();
    s.onpointerdown = e => {
      const ne = e.target.closest('.nd'), le = e.target.closest('.lnk');
      if (ne) {
        const n = nodeBy(lab, ne.dataset.nid); if (!n) return;
        if (connect) { if (!pend) pend = n.id; else if (pend !== n.id) { const err = addLink(lab, nodeBy(lab, pend), n); pend = null; if (err) toast(err); else { sel = { t: 'l', id: lab.links.at(-1).id }; applyChange(`Cabled ${nodeBy(lab, lab.links.at(-1).a).name} ↔ ${n.name}`, 'link'); } } else pend = null; drawCanvas(); drawIns(); return; }
        sel = { t: 'n', id: n.id }; const [x, y] = pt(e); drag = { n, dx: n.x - x, dy: n.y - y, moved: false }; drawCanvas(); drawIns(); e.preventDefault();
      } else if (le) { sel = { t: 'l', id: le.dataset.lid }; drawCanvas(); drawIns(); } else { sel = null; pend = null; drawCanvas(); drawIns(); }
    };
    s.onpointermove = e => { if (!drag) return; const [x, y] = pt(e); drag.n.x = Math.max(NW / 2, Math.min(CW - NW / 2, Math.round((x + drag.dx) / 10) * 10)); drag.n.y = Math.max(NH / 2, Math.min(CH - NH / 2, Math.round((y + drag.dy) / 10) * 10)); drag.moved = true; drawCanvas(); };
    window.onpointerup = () => { if (drag && drag.moved) persist(); drag = null; };
  }

  // ---------- change handling for the inspector and panel inputs ----------
  document.addEventListener('change', e => {
    const lab = cur(), t = e.target, k = t.dataset && t.dataset.hk; if (!lab || !k) return;
    const val = t.type === 'checkbox' ? t.checked : t.value.trim(), n = sel && sel.t === 'n' ? nodeBy(lab, sel.id) : null, l = sel && sel.t === 'l' ? lab.links.find(x => x.id === sel.id) : null;
    const fl = t.dataset.id ? lab.flows.find(f => f.id === t.dataset.id) : null, i = +t.dataset.i;
    if (k === 'bflow') { selFlow = val; drawPanel(); drawCanvas(); return; }
    if (k.startsWith('flow-') && fl) {
      if (k === 'flow-on') fl.on = val; else if (k === 'flow-src') fl.src = val; else if (k === 'flow-port') fl.port = val || 'any'; else if (k === 'flow-dst') { if (val.startsWith('n:')) { fl.dstNode = val.slice(2); fl.dst = ''; } else { fl.dstNode = ''; fl.dst = val.slice(3); } }
      persist(); applyChange('Traffic flow changed: ' + flowName(lab, fl), 'cfg'); return;
    }
    if (l) {
      if (k === 'lvlan') { const o = l.vlan || 1; l.vlan = Math.max(1, Math.min(4094, +val || 1)); applyChange(`VLAN on cable ${nodeBy(lab, l.a).name} ↔ ${nodeBy(lab, l.b).name}: ${o} → ${l.vlan}`, 'vlan'); }
      else if (k === 'ldown') { l.down = val; applyChange(`Cable ${nodeBy(lab, l.a).name} ↔ ${nodeBy(lab, l.b).name} ${val ? 'pulled (link down)' : 'plugged in (link up)'}`, 'link'); }
      else { const m = /^lif-(ia|ib)-(ip|mask|dhcp)$/.exec(k); if (m) { l[m[1]][m[2]] = val; applyChange(`Interface ${m[2]} changed on ${nodeBy(lab, l[m[1] === 'ia' ? 'a' : 'b']).name}`, m[2] === 'dhcp' ? 'cfg' : 'ip'); } }
      return;
    }
    if (!n) return;
    if (k === 'name') { n.name = val || n.name; persist(); drawCanvas(); return; }
    if (k === 'model') { n.model = val; applyChange(`Model of ${n.name} set to ${val ? MODELS[val].name : 'generic'}`, 'cfg', n.name); return; }
    if (k === 'off') { n.off = val; applyChange(`${n.name} ${val ? 'powered off' : 'powered on'}`, 'power', n.name); return; }
    if (k === 'dhcp') { n.dhcp = val; if (val) runDhcp(lab); applyChange(`${n.name}: address by DHCP ${val ? 'on' : 'off'}`, 'ip', n.name); return; }
    if (k === 'ip' || k === 'mask' || k === 'gw') { n[k] = val; applyChange(`${n.name}: ${k === 'gw' ? 'default gateway' : k === 'mask' ? 'subnet mask' : 'IP address'} set to ${val || '(empty)'}`, 'ip', n.name); return; }
    if (k === 'if-ip' || k === 'if-mask' || k === 'if-dhcp') { const ln = lab.links.find(x => x.id === t.dataset.lid); if (ln) { endIf(ln, n)[k.slice(3)] = val; applyChange(`${n.name}: interface ${k.slice(3)} changed`, k === 'if-dhcp' ? 'cfg' : 'ip', n.name); } return; }
    if (k === 'nat') { n.nat = val; applyChange(`${n.name}: source NAT ${val ? 'enabled' : 'disabled'}`, 'nat', n.name); return; }
    if (k === 'def') { n.def = val; applyChange(`${n.name}: default policy set to ${val.toUpperCase()}`, 'rule', n.name); return; }
    if (k === 'block') { n.block = val; applyChange(`${n.name}: IPS block list set to ${val || '(none)'}`, 'ids', n.name); return; }
    if (k === 'vip') { n.vip = val; applyChange(`${n.name}: virtual IP set to ${val}`, 'lb', n.name); return; }
    if (k === 'pool') { const set = new Set(n.pool || []); val ? set.add(t.dataset.id) : set.delete(t.dataset.id); n.pool = [...set]; applyChange(`${n.name}: pool members changed`, 'lb', n.name); return; }
    if (k.startsWith('rule-') && n.rules && n.rules[i]) { const r = n.rules[i], f = k.slice(5); r[f] = f === 'on' ? val : val || (f === 'port' ? 'any' : 'any'); applyChange(`${n.name}: policy #${i + 1} ${f} → ${f === 'on' ? (val ? 'enabled' : 'disabled') : r[f]}`, 'rule', n.name); }
  });

  // ---------- live traffic counters ----------
  function startTick() {
    clearInterval(timer);
    timer = setInterval(() => {
      const lab = cur(); if (!lab || !document.body.contains($('#hxpanel'))) { clearInterval(timer); return; }
      if (running) (lab.flows || []).filter(f => f.on !== false).forEach(f => { const r = runFlow(lab, f), n = 3 + Math.floor(Math.random() * 12); if (r.ok) { stats.flow[f.id] = (stats.flow[f.id] || 0) + n; r.path.forEach(p => { stats.node[p.id] = (stats.node[p.id] || 0) + n; }); } r.steps.forEach(s => { if (s.rule >= 0 && s.n) { const k = s.n.id + ':' + s.rule; stats.rule[k] = (stats.rule[k] || 0) + (r.ok ? n : 1); } }); const c = document.querySelector(`[data-fc="${f.id}"]`); if (c) c.textContent = stats.flow[f.id] || 0; });
      const dlg = $('#hxdlg'); if (dlg && dlg.open && (itab === 'proc' || itab === 'tables')) drawInternals();
    }, 1000);
  }

  // ---------- device internals: OS / firmware preview ----------
  const OSBY = { fgt: ['FortiOS', 'Linux kernel + FortiOS daemons (miscd, wad, ipsengine, fgfmd)'], pan: ['PAN-OS', 'Linux kernel + PAN-OS (mgmtsrvr, devsrvr, pan_task, App-ID engine)'], sfos: ['SFOS', 'Linux kernel + Sophos (nasm, awarrenhttp, snort)'], pf: ['pfSense', 'FreeBSD kernel + pf packet filter + php-fpm web UI'], asa: ['ASA / FTD', 'Linux + Lina data plane (ASA code) with Snort 3 inspection'] };
  const OSTYPE = { switch: 'Vendor NOS on embedded Linux; switching ASIC forwards in hardware', router: 'Router OS (IOS XE-like) on Linux; FIB programmed into the forwarding engine', firewall: 'Hardened Linux with a stateful packet filter and inspection engines', ap: 'Embedded Linux (hostapd + radio driver)', wap: 'Embedded Linux (hostapd + radio driver)', wireless: 'Controller OS managing APs over CAPWAP', bridge: 'Embedded Linux bridge', repeater: 'Small RTOS, radio repeater', hub: 'No OS: purely electrical repeater', tap: 'Fixed logic / FPGA copying frames (no IP stack)', modem: 'RTOS / BusyBox with DSL / DOCSIS / PON framing', ids: 'Linux + Suricata / Snort engine', loadbalancer: 'Hardened Linux + proxy / ADC engine', gateway: 'Embedded Linux + routing and VoIP stack', pc: 'General-purpose OS (Windows / Linux / macOS)', laptop: 'General-purpose OS', phone: 'Mobile OS (Android / iOS)', printer: 'Embedded RTOS + print spooler', server: 'Server OS (Linux / Windows Server)', camera: 'Embedded Linux + video encoder' };
  const BOOT = { host: ['BIOS/UEFI POST ........ OK', 'Bootloader loads kernel ... OK', 'Kernel init, drivers ...... OK', 'NetworkManager: eth0 up', 'DHCP client: lease obtained', 'Services started'], l2: ['ROM: power-on self test ...... OK', 'Bootloader: verifying image signature ... OK', 'Loading NOS image from flash (primary)', 'Kernel init, switch ASIC driver ... OK', 'Ports initialised, link negotiation', 'STP / LLDP / MAC learning started', 'CLI and web UI ready'], l3: ['ROM: power-on self test ...... OK', 'Bootloader: verifying image signature ... OK', 'Loading OS image from flash (primary)', 'Kernel init, crypto & NIC drivers ... OK', 'Reading running configuration', 'Starting routing, policy and NAT daemons', 'Starting management plane (SSH / HTTPS)', 'System ready'] };
  const PROCS = { host: ['systemd', 'NetworkManager', 'sshd', 'dhclient', 'app'], l2: ['init', 'macd (MAC learning)', 'stpd', 'lldpd', 'vland', 'snmpd', 'sshd', 'webui'], l3: ['init', 'routed', 'policyd', 'natd', 'conntrackd', 'dhcpd', 'logd', 'ntpd', 'snmpd', 'sshd', 'httpsd'], ids: ['init', 'suricata/snort', 'afpacket-worker', 'rulesd', 'logd', 'sshd'] };
  function cfgLines(lab, n) {
    const r = role(n);
      const lines = [`hostname ${n.name.replace(/\s+/g, '-')}`, '!'];
      if (n.type === 'ids') lines.push(`ips inline block tcp ports ${n.block || 'none'}`, '!');
      linksOf(lab, n).forEach((l, i) => { lines.push(`interface eth${i}`); if (r === 'l3') { const e = endIf(l, n); lines.push(` ip address ${e.ip || 'unassigned'} ${e.mask}`); if (l.vlan > 1) lines.push(` encapsulation dot1q ${l.vlan}`); if (e.dhcp) lines.push(' ip dhcp server enable'); } else if (r === 'host') lines.push(n.dhcp ? ' ip address dhcp' : ` ip address ${n.ip} ${n.mask}`); else lines.push(` switchport access vlan ${l.vlan || 1}`); if (l.down) lines.push(' shutdown'); lines.push('!'); });
      if (n.gw) lines.push(`ip route 0.0.0.0 0.0.0.0 ${n.gw}`);
      if (r === 'l3' && n.nat !== false) lines.push('ip nat inside source list 1 interface wan overload');
      if (n.type === 'firewall') { (n.rules || []).forEach((x, i) => lines.push(`policy ${i + 1} ${x.on === false ? 'disable' : 'enable'} ${x.act} src ${x.src || 'any'} dst ${x.dst || 'any'} port ${x.port || 'any'}`)); lines.push(`policy default ${n.def || 'deny'}`); }
      if (n.type === 'loadbalancer') lines.push(`virtual-server ${n.vip || 'unset'} pool ${(n.pool || []).map(i => (nodeBy(lab, i) || {}).name).join(',')} algorithm source-ip-hash`);
    return lines;
  }
  function internalsHtml(lab, n) {
    const m = n.model && MODELS[n.model], vd = m && VENDORS[m.v], r = role(n), os = (m && OSBY[m.v]) || [T[n.type][1], OSTYPE[n.type] || ''];
    const tabs = [['os', 'OS / firmware'], ['boot', 'Boot sequence'], ['proc', 'Processes'], ['tables', 'Tables'], ['cfg', 'Running config']];
    let body = '';
    if (itab === 'os') {
      const hw = m ? `${m.cpu || '?'} vCPU · ${m.ram || '?'} GB RAM · ${m.ports.length} ports · ${m.cls}` : (r === 'host' ? 'x86-64 / ARM CPU · RAM · 1 NIC' : 'Embedded CPU · RAM · NIC / switching ASIC'), ver = vd ? vd.fw : 'Generic firmware 1.0 (emulated)';
      const layers = [['Management plane', 'CLI (console / SSH) · Web UI (HTTPS) · SNMP / API', '#7c3aed'], ['Control plane', r === 'l3' ? 'Routing protocols, policy compiler, NAT / state tracking, DHCP, logging' : r === 'l2' ? 'STP, VLAN database, MAC learning, LLDP' : 'Services and applications', '#2563eb'], ['Data plane', r === 'l3' ? 'Per-packet path: route lookup → policy → NAT → forward' : r === 'l2' ? 'Hardware frame forwarding by MAC / VLAN' : 'TCP/IP stack', '#0891b2'], ['Operating system', os[0] + ': ' + os[1], '#059669'], ['Bootloader', 'Power-on self test, image signature check, picks the active firmware image', '#d97706'], ['Hardware', hw, '#64748b']];
      body = `<p class="muted">Firmware: <b>${esc(ver)}</b>${m ? ' · Model: <b>' + esc(m.name) + '</b>' : ''}</p><div class="hxstack">${layers.map(([a, b, c]) => `<div class="hxlayer" style="--lc:${c}"><b>${a}</b><span>${esc(b)}</span></div>`).join('')}</div>
      <h4 style="margin:12px 0 6px">Flash storage layout</h4><div class="hxflash"><div style="flex:1" title="Bootloader">Boot</div><div style="flex:5" class="act" title="Active firmware image">Image A (running)</div><div style="flex:5" title="Standby image for upgrade / rollback">Image B (standby)</div><div style="flex:2" title="Saved configuration">Config</div><div style="flex:2" title="Logs">Logs</div></div><p class="muted">An upgrade writes the standby image, then swaps which one boots next; a failed boot rolls back automatically.</p>`;
    } else if (itab === 'boot') {
      let lines; try { lines = vd && vd.bootLines ? vd.bootLines(m) : null; } catch (e) { lines = null; } lines = lines || BOOT[r] || BOOT.l3;
      body = `<div class="row"><button class="btn pri sm" data-act="hands-boot">▶ Replay boot</button></div><pre class="labout" id="hxboot" style="max-height:300px">${esc(lines.join('\n'))}</pre>`;
      HANDS._boot = lines;
    } else if (itab === 'proc') {
      const list = PROCS[n.type === 'ids' ? 'ids' : r] || PROCS.l3, t = Math.floor(Date.now() / 2000), busy = stats.node[n.id] ? Math.min(40, Math.floor(stats.node[n.id] / 40)) : 0;
      body = `<table class="hxt"><thead><tr><th>PID</th><th>Process</th><th>CPU %</th><th>Mem MB</th></tr></thead><tbody>${list.map((p, i) => `<tr><td>${100 + i * 37}</td><td>${esc(p)}</td><td>${((hash(n.id + p + t) % 30) / 10 + (i === 1 ? busy : 0)).toFixed(1)}</td><td>${20 + hash(p + n.id) % 180}</td></tr>`).join('')}</tbody></table><p class="muted">Traffic seen by this device so far: <b>${stats.node[n.id] || 0}</b> packets (more traffic raises the forwarding process CPU).</p>`;
    } else if (itab === 'tables') {
      const sec = (h, hd, rows) => `<h4 style="margin:10px 0 4px">${h}</h4><table class="hxt"><thead><tr>${hd.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map(x => `<tr>${x.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${hd.length}" class="muted">empty</td></tr>`}</tbody></table>`;
      if (r === 'l2') body += sec('MAC address table', ['VLAN', 'MAC', 'Learned on', 'Device'], macTable(lab, n).map(x => [x.vlan, x.mac, x.port, x.dev]));
      else { body += sec('Interfaces', ['Port', 'MAC', 'Address', 'State'], linksOf(lab, n).map((l, i) => [`eth${i}`, mac(n.id, i), ipOn(n, l) ? cidr(ipOn(n, l), maskOn(n, l)) : '-', l.down ? 'down' : 'up']));
        body += sec('ARP / neighbour table', ['IP', 'MAC', 'Device'], arpTable(lab, n).map(x => [x.ip, x.mac, x.dev]));
        body += sec('Routing table', ['Code', 'Prefix', 'Next hop / interface'], routeTable(lab, n)); }
      if (n.type === 'firewall') body += sec('Policy counters', ['#', 'Action', 'Source', 'Destination', 'Port', 'Hits'], (n.rules || []).map((x, i) => [i + 1, x.act, x.src, x.dst, x.port, stats.rule[n.id + ':' + i] || 0]));
      if (role(n) === 'l3') { const act = (lab.flows || []).filter(f => f.on !== false).map(f => ({ f, r: runFlow(lab, f) })).filter(x => x.r.ok && x.r.path.some(p => p.id === n.id)); body += sec('Active sessions / translations', ['Flow', 'Source (original)', 'Source (translated)', 'Destination'], act.map(x => { const s = x.r.steps.find(z => z.stage === 'nat' && z.n === n); return [flowName(lab, x.f), (nodeBy(lab, x.f.src) || {}).ip || '', s ? s.sip : '(not translated)', flowDst(lab, x.f)]; })); }
    } else {
      const lines = cfgLines(lab, n);
      body = `<pre class="labout" style="max-height:340px">${esc(lines.join('\n'))}</pre><p class="muted">Generated from the lab settings: changing anything in the inspector changes this text.</p>`;
    }
    return `<div class="hxih"><b>${T[n.type][0]} ${esc(n.name)}</b><span class="muted">${esc(T[n.type][1])}</span><button class="btn sm" data-act="hands-intclose" aria-label="Close">✕</button></div><div class="hxtabs" role="tablist">${tabs.map(([k, l]) => `<button class="hxtab${itab === k ? ' on' : ''}" data-act="hands-itab" data-k="${k}">${l}</button>`).join('')}</div><div class="hxibody">${body}</div>`;
  }
  function drawInternals() { const lab = cur(), d = $('#hxdlg'), n = lab && nodeBy(lab, iNode); if (!d || !n) return; d.innerHTML = internalsHtml(lab, n); }
  function openInternals(id) { let d = $('#hxdlg'); if (!d) { d = document.createElement('dialog'); d.id = 'hxdlg'; d.className = 'hxdlg'; document.body.appendChild(d); d.addEventListener('close', () => { clearInterval(bootT); }); } iNode = id; itab = 'os'; drawInternals(); if (!d.open) d.showModal(); }

  // ---------- Remote view: log in to a device (desktop / terminal / camera live view / switch console) ----------
  const rvs = {}; let rvNode = null, rvT = null;
  const rvKey = n => (HANDS.id || '') + ':' + n.id;
  const rvState = n => rvs[rvKey(n)] || (rvs[rvKey(n)] = { out: [], hist: [], hi: 0, tab: '', url: '', page: '', viewer: '', pages: 0 });
  const pad = (s, w) => String(s).padEnd(w);
  function resolveName(lab, s) {
    s = String(s || '').trim(); if (!s) return null;
    if (ip2n(s) !== null) return { ip: s, node: lab.nodes.find(x => addrs(lab, x).includes(s) || x.vip === s) };
    const n = lab.nodes.find(x => x.name.toLowerCase() === s.toLowerCase());
    if (n) { const a = n.vip || addrs(lab, n)[0]; return a ? { ip: a, node: n } : { err: `${n.name} has no IP address` }; }
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(s)) return { ip: '93.184.216.34', node: lab.nodes.find(x => role(x) === 'cloud'), dns: s };
    return null;
  }
  const parseUrl = u => { const m = /^(?:(https?):\/\/)?([^\/:\s]+(?: [^\/:]+)*)(?::(\d+))?(\/.*)?$/i.exec(String(u || '').trim()); return m ? { scheme: (m[1] || 'http').toLowerCase(), host: m[2], port: m[3] ? +m[3] : 0, path: m[4] || '/' } : null; };
  const hopCount = r => r.steps.filter(s => s.stage === 'rx' && role(s.n) === 'l3').length;
  const lastDrop = r => r.steps.find(s => s.drop);
  function rvPing(lab, n, arg) {
    const t = resolveName(lab, arg); if (!arg) return 'Usage: ping <ip | device name | domain>';
    if (!t) return `!ping: ${arg}: Name or service not known`; if (t.err) return '!' + t.err;
    const r = trace(lab, n.id, t.ip, 0), h = hopCount(r), d = lastDrop(r), out = [`Pinging ${t.dns ? t.dns + ' [' + t.ip + ']' : t.ip} with 32 bytes of data:`];
    for (let i = 0; i < 4; i++) out.push(r.ok ? `Reply from ${t.ip}: bytes=32 time=${1 + h * 2 + hash(n.id + t.ip + i) % 3}ms TTL=${64 - h}` : (d && d.stage === 'policy' ? '!Request timed out.' : `!Reply from ${n.ip || '0.0.0.0'}: Destination host unreachable.`));
    out.push(`Packets: sent 4, received ${r.ok ? 4 : 0}, lost ${r.ok ? 0 : 4}` + (r.ok ? '' : ' (100% loss)')); if (!r.ok) out.push('~Why: ' + r.why); return out.join('\n');
  }
  function rvTrace(lab, n, arg) {
    const t = resolveName(lab, arg); if (!arg) return 'Usage: traceroute <ip | device name | domain>'; if (!t) return `!traceroute: ${arg}: Name or service not known`; if (t.err) return '!' + t.err;
    const r = trace(lab, n.id, t.ip, 0), hops = [];
    r.steps.forEach(s => { if (s.stage === 'rx' && s.n !== n && role(s.n) !== 'l2') { const m = /arrives on ([\d.]+)/.exec(s.t); hops.push([s.n, m ? m[1] : t.ip]); } });
    const out = [`traceroute to ${t.dns || t.ip}, 30 hops max`]; hops.forEach(([x, ip], i) => out.push(`${pad(i + 1, 3)}${pad(role(x) === 'cloud' ? 'Internet' : x.name, 22)}(${ip})  ${1 + i * 2 + hash(x.id + ip) % 3} ms`));
    if (!r.ok) { out.push(`${pad(hops.length + 1, 3)}* * *   Request timed out`); out.push('~Why: ' + r.why); } return out.join('\n');
  }
  function rvConnect(lab, n, host, port, kind) {
    const t = resolveName(lab, host); if (!host || !port) return kind === 'curl' ? 'Usage: curl http[s]://host[:port]' : `Usage: ${kind} <host> <port>`;
    if (!t) return `!${kind}: could not resolve ${host}`; if (t.err) return '!' + t.err;
    const r = trace(lab, n.id, t.ip, port), d = lastDrop(r);
    if (r.ok) return kind === 'curl' ? `HTTP/1.1 200 OK\nServer: ${t.node ? t.node.name : 'web'}\nContent-Type: text/html\n\n<html><body>It works! (${t.node ? esc(t.node.name) : t.ip}:${port})</body></html>` : `Connected to ${t.ip} port ${port}.`;
    return `!${kind === 'curl' ? (d && d.stage === 'policy' ? 'curl: (28) Connection timed out after 10001 milliseconds' : `curl: (7) Failed to connect to ${host} port ${port}: No route to host`) : `${kind}: connect to ${t.ip} port ${port}: ${d && d.stage === 'policy' ? 'Connection timed out' : 'No route to host'}`}\n~Why: ${r.why}`;
  }
  function rvHostCmd(lab, n, line) {
    const p = line.trim().split(/\s+/), c = p[0].toLowerCase(), a = p.slice(1), arg = a.join(' '), l = linksOf(lab, n)[0];
    switch (c) {
      case 'help': return 'Commands: ipconfig, ping <host>, traceroute <host>, arp, route, curl <url>, telnet <host> <port>, nc <host> <port>,\n          dhclient (renew address), hostname, clear';
      case 'hostname': return n.name.replace(/\s+/g, '-');
      case 'ipconfig': case 'ifconfig': case 'ip':
        if (a[0] === '/renew' || a[0] === 'renew') return rvHostCmd(lab, n, 'dhclient');
        return `eth0: flags=<${l && !l.down && !n.off ? 'UP,RUNNING' : 'DOWN'}>\n  inet        ${n.ip || '(none)'}   netmask ${n.mask || '-'}\n  gateway     ${n.gw || '(none)'}\n  ether       ${mac(n.id)}\n  DHCP        ${n.dhcp ? 'enabled' : 'static'}${l && l.vlan > 1 ? '\n  VLAN        ' + l.vlan : ''}`;
      case 'ping': return rvPing(lab, n, arg);
      case 'tracert': case 'traceroute': return rvTrace(lab, n, arg);
      case 'arp': { const rows = arpTable(lab, n); return rows.length ? pad('Address', 18) + pad('MAC', 20) + 'Device\n' + rows.map(x => pad(x.ip, 18) + pad(x.mac, 20) + x.dev).join('\n') : 'No ARP entries yet - ping something first.'; }
      case 'route': return routeTable(lab, n).map(x => x.join('  ')).join('\n') || 'No routes';
      case 'curl': { const u = parseUrl(arg); return u ? rvConnect(lab, n, u.host, u.port || (u.scheme === 'https' ? 443 : 80), 'curl') : rvConnect(lab, n, '', 0, 'curl'); }
      case 'telnet': case 'nc': return rvConnect(lab, n, a[0], +a[1], c);
      case 'dhclient': { if (!n.dhcp) n.dhcp = true; const r = runDhcp(lab); applyChange(`DHCP renewed from ${n.name} (remote view): ${r.ok} of ${r.tot} clients have an address`, 'ip'); return n.ip ? `DHCPACK: ${n.ip}/${pfx(n.mask)} gateway ${n.gw || '-'}` : '!DHCPDISCOVER: no offers (is a DHCP server enabled on the gateway interface?)'; }
      default: return `!${c}: command not found (type help)`;
    }
  }
  function rvNetCmd(lab, n, line) {
    const p = line.trim().split(/\s+/), c = p[0].toLowerCase(), j = p.slice(1).join(' ').toLowerCase(), r = role(n), ls = linksOf(lab, n), m = n.model && MODELS[n.model];
    const st = l => l.down || n.off ? 'down' : 'up';
    if (c === 'help' || c === '?') return `show ip interface brief | show vlan | show mac address-table | show arp | show ip route | show running-config | show version${n.type === 'firewall' ? ' | show policy' : ''}\nping <ip> | hostname | clear`;
    if (c === 'hostname') return n.name.replace(/\s+/g, '-');
    if (c === 'ping') { const t = resolveName(lab, p.slice(1).join(' ')); if (!t || t.err) return '!ping: unknown host'; const ok = addrs(lab, n).includes(t.ip) || arpTable(lab, n).some(x => x.ip === t.ip); return ok ? Array.from({ length: 4 }, (_, i) => `Reply from ${t.ip}: time=${1 + i % 2}ms`).join('\n') : '!Request timed out ×4\n~This device only reaches directly connected networks; test end-to-end paths from a host.'; }
    if (c !== 'show') return `!% Unknown command "${c}" (type help)`;
    if (j === 'ip interface brief' || j === 'interfaces') return pad('Interface', 12) + pad('Address / VLAN', 20) + pad('State', 7) + 'Neighbour\n' + (ls.map((l, i) => pad('eth' + i, 12) + pad(r === 'l3' ? (endIf(l, n).ip || 'unassigned') + (l.vlan > 1 ? '.' + l.vlan : '') : 'VLAN ' + (l.vlan || 1), 20) + pad(st(l), 7) + (nodeBy(lab, oth(l, n)) || {}).name).join('\n') || '(no cables)');
    if (j === 'vlan') { const v = {}; ls.forEach((l, i) => (v[l.vlan || 1] = v[l.vlan || 1] || []).push('eth' + i)); return pad('VLAN', 6) + 'Ports\n' + Object.entries(v).map(([k, x]) => pad(k, 6) + x.join(', ')).join('\n'); }
    if (j === 'mac address-table' || j === 'mac') { const rows = macTable(lab, n); return rows.length ? pad('VLAN', 6) + pad('MAC', 20) + pad('Port', 26) + 'Device\n' + rows.map(x => pad(x.vlan, 6) + pad(x.mac, 20) + pad(x.port, 26) + x.dev).join('\n') : 'MAC table empty.'; }
    if (j === 'arp') { const rows = arpTable(lab, n); return rows.length ? pad('IP', 18) + pad('MAC', 20) + 'Device\n' + rows.map(x => pad(x.ip, 18) + pad(x.mac, 20) + x.dev).join('\n') : 'ARP table empty.'; }
    if (j === 'ip route') return 'Codes: C connected, S* static default\n' + (routeTable(lab, n).map(x => pad(x[0], 4) + pad(x[1], 20) + x[2]).join('\n') || 'No routes');
    if (j === 'running-config' || j === 'run') return cfgLines(lab, n).join('\n');
    if (j === 'version') { const vd = m && VENDORS[m.v], os = (m && OSBY[m.v]) || [T[n.type][1], OSTYPE[n.type] || '']; return `${m ? m.name : 'Generic ' + T[n.type][1].toLowerCase()}\nFirmware: ${vd ? vd.fw : 'Generic firmware 1.0 (emulated)'}\nOS: ${os[0]} - ${os[1]}\nSerial: ${mac(n.id).replace(/:/g, '').toUpperCase()}\nInterfaces: ${ls.length} connected`; }
    if (j === 'policy' && n.type === 'firewall') return pad('#', 4) + pad('Action', 8) + pad('Source', 18) + pad('Destination', 18) + pad('Port', 6) + 'Hits\n' + (n.rules || []).map((x, i) => pad(i + 1, 4) + pad(x.act + (x.on === false ? '*' : ''), 8) + pad(x.src || 'any', 18) + pad(x.dst || 'any', 18) + pad(x.port || 'any', 6) + (stats.rule[n.id + ':' + i] || 0)).join('\n') + `\ndefault: ${n.def || 'deny'}   (* = disabled)`;
    return `!% Unsupported show command (type help)`;
  }
  const SRV = { webserver: 'Web site', appserver: 'Application portal', dbserver: 'Database admin console', dnsserver: 'DNS manager', dhcpserver: 'DHCP leases', mailserver: 'Webmail', fileserver: 'File share portal', adserver: 'Active Directory console', radiusserver: 'RADIUS / NAC console', proxyserver: 'Proxy admin', vpnserver: 'VPN portal', syslogserver: 'SIEM dashboard', ntpserver: 'NTP status', ftpserver: 'File transfer portal', backupserver: 'Backup console', pbx: 'PBX admin', nvr: 'Video management', monserver: 'Monitoring dashboard', hypervisor: 'Hypervisor console', printserver: 'Print queue', server: 'Server status' };
  function rvBrowse(lab, n, url) {
    const err = (code, why, ttl) => `<div class="rvweberr"><div class="rvsad">☹</div><h3>${ttl || "This site can't be reached"}</h3><p>${esc(why)}</p><code>${code}</code></div>`;
    const u = parseUrl(url); if (!u) return err('ERR_INVALID_URL', 'Type an address like 10.0.0.20, http://Web server or example.com:8080');
    const t = resolveName(lab, u.host); if (!t) return err('ERR_NAME_NOT_RESOLVED', `${u.host}'s server IP address could not be found.`); if (t.err) return err('ERR_ADDRESS_UNREACHABLE', t.err);
    const port = u.port || (u.scheme === 'https' ? 443 : 80), r = trace(lab, n.id, t.ip, port), d = lastDrop(r);
    if (!r.ok) return err(d && d.stage === 'policy' ? 'ERR_CONNECTION_TIMED_OUT' : 'ERR_ADDRESS_UNREACHABLE', `${t.dns || u.host} took too long to respond. (${r.why})`);
    const x = t.node, ty = x ? x.type : 'cloud', title = SRV[ty] ? `${SRV[ty]} · ${x.name}` : ty === 'printer' ? 'Printer web panel' : ty === 'camera' ? 'Camera web UI' : ty === 'cloud' ? (t.dns || 'Internet site') : `Welcome to ${x.name}`;
    return `<div class="rvwebok"><div class="rvlock">${u.scheme === 'https' ? '🔒' : '⚠'} ${u.scheme}://${esc(u.host)}${port !== (u.scheme === 'https' ? 443 : 80) ? ':' + port : ''}${esc(u.path)}</div><h2>${esc(title)}</h2><p>200 OK · served by <b>${esc(x ? x.name : 'the Internet')}</b> (${esc(t.ip)}) in ${1 + hopCount(r) * 2 + hash(url) % 4} ms</p><p class="muted">Path: ${esc(r.path.map(q => q.name).join(' → '))}</p></div>`;
  }
  function rvTabs(n) {
    const ty = n.type, r = role(n);
    if (r === 'l2' || r === 'l3') return [['term', 'Console'], ['net', 'Status']];
    if (ty === 'camera') return [['live', 'Live view'], ['term', 'Terminal'], ['net', 'Network info']];
    if (ty === 'printer' || ty === 'mfp') return [['panel', 'Printer panel'], ['term', 'Terminal'], ['net', 'Network info']];
    if (ty === 'phone' || ty === 'tablet') return [['web', 'Browser'], ['term', 'Network tools'], ['net', 'Wi-Fi info']];
    if (ty === 'ipphone' || ty === 'speaker' || ty === 'iot' || ty === 'thermo' || ty === 'sensor' || ty === 'scanner') return [['term', 'Terminal'], ['net', 'Network info']];
    if (ty === 'acs' || ty === 'bio' || ty === 'bms') return [['term', 'Terminal'], ['web', 'Web UI'], ['net', 'Network info']];
    return [['term', 'Terminal'], ['web', 'Browser'], ['net', 'Network info']];
  }
  const rvPrompt = n => ({ pc: 'C:\\>', laptop: 'C:\\>' }[n.type] || n.name.replace(/\s+/g, '-') + (role(n) === 'host' ? '$' : '#')) + ' ';
  function rvBody(lab, n, s) {
    const r = role(n), l = linksOf(lab, n)[0];
    if (s.tab === 'term') {
      if (!s.out.length) s.out.push('~' + (r === 'host' ? `${T[n.type][1]} ${n.name} · remote shell connected. Type help.` : `${n.name} console. Type help.`));
      return `<div class="rvterm" id="rvterm">${s.out.map(o => `<div class="${o[0] === '!' ? 'e' : o[0] === '~' ? 'd' : o[0] === '$' ? 'c' : ''}">${esc(o[0] === '!' || o[0] === '~' || o[0] === '$' ? o.slice(1) : o)}</div>`).join('')}</div><div class="rvprompt"><span>${esc(rvPrompt(n))}</span><input id="rvin" autocomplete="off" spellcheck="false" aria-label="Command"></div>`;
    }
    if (s.tab === 'web') return `<div class="rvbar"><input id="rvurl" value="${esc(s.url)}" placeholder="${n.type === 'acs' || n.type === 'bio' || n.type === 'bms' ? 'http://' : 'Address, e.g. http://Web server or 8.8.8.8:443'}" aria-label="Address"><button class="btn sm pri" data-act="hands-rvgo">Go</button></div><div class="rvpage">${s.page || '<p class="muted" style="padding:24px">Type an address and press Go. The request is carried across the lab: ARP, switching, firewall policy, NAT.</p>'}</div>`;
    if (s.tab === 'net') return `<table class="hxt"><tbody>${[['Link', !l ? 'no cable' : l.down || n.off ? 'down' : 'up'], ['IP address', n.ip || addrs(lab, n).join(', ') || '(none)'], ['Subnet mask', n.mask || '-'], ['Default gateway', n.gw || '-'], ['DHCP', n.dhcp ? 'enabled' : 'static'], ['MAC', mac(n.id)], ['VLAN', l ? (l.vlan || 1) : '-'], ['Connected to', linksOf(lab, n).map(x => (nodeBy(lab, oth(x, n)) || {}).name).join(', ') || '-']].map(([a, b]) => `<tr><th>${a}</th><td>${esc(b)}</td></tr>`).join('')}</tbody></table>`;
    if (s.tab === 'panel') { const k = x => 30 + hash(n.id + x) % 60; return `<div class="rvpanel"><h3>${n.off ? '⏻ Offline' : n.ip ? '● Ready' : '⚠ No network'}</h3><p class="muted">${esc(n.ip || 'no IP address')} · ${esc(mac(n.id))}</p>${[['Black', k('k'), '#222'], ['Cyan', k('c'), '#0ea5e9'], ['Magenta', k('m'), '#d946ef'], ['Yellow', k('y'), '#eab308']].map(([a, v, c]) => `<div class="rvtoner"><span>${a}</span><i style="--w:${v}%;--c:${c}"></i><em>${v}%</em></div>`).join('')}<p>Pages printed: <b>${1200 + hash(n.id) % 900 + s.pages}</b></p><button class="btn sm" data-act="hands-rvprint">Print test page</button></div>`; }
    if (s.tab === 'live') {
      const viewers = lab.nodes.filter(x => role(x) === 'host' && x.id !== n.id); if (!s.viewer || !viewers.some(v => v.id === s.viewer)) s.viewer = (viewers[0] || {}).id || '';
      const v = nodeBy(lab, s.viewer), res = !v ? { ok: false, why: 'Add a viewer device (PC, laptop, server) to this lab' } : !n.ip ? { ok: false, why: 'Camera has no IP address (run DHCP or set one)' } : trace(lab, v.id, n.ip, 554);
      const scene = res.ok ? `<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="rvg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#31424f"/><stop offset="1" stop-color="#0f151b"/></linearGradient></defs><rect width="320" height="180" fill="url(#rvg)"/><rect y="118" width="320" height="62" fill="#18212a"/><rect x="214" y="36" width="64" height="84" fill="#223140" stroke="#3b4d5e"/><rect x="30" y="58" width="90" height="46" fill="#1d2a36" stroke="#344656"/><g><circle cy="92" r="8" fill="#9bb0c2"/><rect x="-7" y="100" width="14" height="36" rx="5" fill="#6f879c"/><animateTransform attributeName="transform" type="translate" values="40 0;250 6;40 0" dur="16s" repeatCount="indefinite"/></g><rect width="320" height="180" fill="url(#rvg)" opacity=".0"/></svg>` : `<div class="rvnosig"><b>NO SIGNAL</b><span>${esc(res.why)}</span></div>`;
      return `<div class="rvrow"><label>Viewing from <select data-rv="viewer">${viewers.map(x => `<option value="${x.id}" ${x.id === s.viewer ? 'selected' : ''}>${esc(x.name)}</option>`).join('') || '<option>(none)</option>'}</select></label><span class="muted">RTSP ${esc(n.ip || '?')}:554</span></div><div class="rvcam">${scene}<div class="rvhud tl">CAM · ${esc(n.name)}</div><div class="rvhud tr" id="rvclock">${new Date().toLocaleTimeString()}</div><div class="rvhud bl">${res.ok ? '<i class="rec">●</i> REC' : '○ OFFLINE'}</div><div class="rvhud br">1080p · H.265</div></div>${res.ok ? `<p class="muted">Stream path: ${esc(res.path.map(q => q.name).join(' → '))}</p>` : ''}`;
    }
    return '';
  }
  function rvHtml(lab, n) {
    const s = rvState(n), tabs = rvTabs(n); if (!tabs.some(t => t[0] === s.tab)) s.tab = tabs[0][0];
    const ip = addrs(lab, n)[0] || '';
    return `<div class="rvwin rv-${n.type}"><div class="rvtitle"><i></i><i></i><i></i><b>${T[n.type][0]} Remote view · ${esc(n.name)}${ip ? ' · ' + esc(ip) : ''}</b><button class="btn sm" data-act="hands-rvclose" aria-label="Close">✕</button></div><div class="hxtabs" role="tablist">${tabs.map(([k, t]) => `<button class="hxtab${s.tab === k ? ' on' : ''}" data-act="hands-rvtab" data-k="${k}">${t}</button>`).join('')}</div>${n.off ? '<div class="rvoff">⏻ This device is powered off or unplugged. Power it on from the inspector.</div>' : `<div class="rvbody">${rvBody(lab, n, s)}</div>`}</div>`;
  }
  function drawRv(focus) { const lab = cur(), d = $('#hxrv'), n = lab && nodeBy(lab, rvNode); if (!d) return; if (!n) { d.close(); return; } d.innerHTML = rvHtml(lab, n); const t = $('#rvterm'); if (t) t.scrollTop = t.scrollHeight; if (focus) { const i = $('#rvin') || $('#rvurl'); if (i) i.focus(); } }
  function openRv(id) {
    let d = $('#hxrv'); if (!d) { d = document.createElement('dialog'); d.id = 'hxrv'; d.className = 'hxdlg rvdlg'; document.body.appendChild(d); d.addEventListener('close', () => clearInterval(rvT)); }
    rvNode = id; drawRv(true); if (!d.open) d.showModal(); clearInterval(rvT); rvT = setInterval(() => { const c = $('#rvclock'); if (c) c.textContent = new Date().toLocaleTimeString(); }, 1000); drawRv(true);
  }
  function rvRun(line) {
    const lab = cur(), n = lab && nodeBy(lab, rvNode); if (!n) return; const s = rvState(n); line = line.trim(); if (!line) return;
    s.hist.push(line); s.hi = s.hist.length;
    if (line === 'clear' || line === 'cls') s.out = []; else { s.out.push('$' + rvPrompt(n) + line); let o; try { o = role(n) === 'host' ? rvHostCmd(lab, n, line) : rvNetCmd(lab, n, line); } catch (e) { o = '!error: ' + e.message; } String(o).split('\n').forEach(x => s.out.push(x)); }
    if (s.out.length > 300) s.out = s.out.slice(-300); drawRv(true);
  }
  document.addEventListener('keydown', e => {
    const t = e.target; if (!t || !t.id) return;
    if (t.id === 'rvin') { const lab = cur(), n = lab && nodeBy(lab, rvNode), s = n && rvState(n); if (e.key === 'Enter') { const v = t.value; rvRun(v); } else if (s && e.key === 'ArrowUp' && s.hist.length) { s.hi = Math.max(0, s.hi - 1); t.value = s.hist[s.hi] || ''; e.preventDefault(); } else if (s && e.key === 'ArrowDown') { s.hi = Math.min(s.hist.length, s.hi + 1); t.value = s.hist[s.hi] || ''; } }
    if (t.id === 'rvurl' && e.key === 'Enter') HANDS.act('hands-rvgo', {}, t, e);
  });
  document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.rv === 'viewer') { const lab = cur(), n = lab && nodeBy(lab, rvNode); if (n) { rvState(n).viewer = t.value; drawRv(); } } });

  // ---------- actions ----------
  HANDS.act = (a, d, t, e) => {
    const lab = cur();
    switch (a) {
      case 'hands-new': { const n = build(d.k); labs.unshift(n); persist(); HANDS.id = n.id; sel = null; connect = false; pend = null; selFlow = n.flows[0] ? n.flows[0].id : null; tab = n.flows.length ? 'traffic' : 'guide'; snap = null; stats = { flow: {}, node: {}, rule: {} }; render(); break; }
      case 'hands-open': HANDS.id = d.id; sel = null; connect = false; pend = null; snap = null; selFlow = (cur().flows || [])[0] ? cur().flows[0].id : null; render(); break;
      case 'hands-dup': { const o = labs.find(x => x.id === d.id); if (o) { const c = JSON.parse(JSON.stringify(o)); c.id = uid('h'); c.name += ' (copy)'; labs.unshift(c); persist(); render(); } break; }
      case 'hands-del': labs = labs.filter(x => x.id !== d.id); persist(); render(); break;
      case 'hands-back': clearInterval(timer); if (window.EMU_PAGE) { HANDS.id = null; render(); } else { HANDS.id = null; render(); } break;
      case 'hands-conn': connect = !connect; pend = null; HANDS.render(); break;
      case 'hands-run': running = !running; HANDS.render(); break;
      case 'hands-dhcp': { const r = runDhcp(lab); applyChange(`DHCP run: ${r.ok} of ${r.tot} clients received an address`, 'ip'); break; }
      case 'hands-clear': if (confirm('Remove every device from this lab?')) { lab.nodes = []; lab.links = []; lab.flows = []; sel = null; snap = null; persist(); HANDS.render(); } break;
      case 'hands-add': { const k = d.t, n = addNode(lab, k, 160 + Math.random() * 700 | 0, 120 + Math.random() * 400 | 0); n.x = Math.round(n.x / 10) * 10; n.y = Math.round(n.y / 10) * 10; sel = { t: 'n', id: n.id }; applyChange(`Added ${n.name}`, 'node', n.name); break; }
      case 'hands-delnode': { const n = sel && nodeBy(lab, sel.id); if (!n) break; lab.nodes = lab.nodes.filter(x => x.id !== n.id); lab.links = lab.links.filter(l => l.a !== n.id && l.b !== n.id); lab.flows = lab.flows.filter(f => f.src !== n.id && f.dstNode !== n.id); sel = null; applyChange(`Removed ${n.name}`, 'node', n.name); break; }
      case 'hands-dellink': { const l = sel && lab.links.find(x => x.id === sel.id); if (!l) break; lab.links = lab.links.filter(x => x !== l); sel = null; applyChange('Cable removed', 'link'); break; }
      case 'hands-ptog': setPanel(!panelOpen); break;
      case 'hands-tab': if (!panelOpen) setPanel(true); tab = d.k; document.querySelectorAll('.hxtab').forEach(b => b.classList.remove('flash')); drawPanel(); break;
      case 'hands-flow': if (e && e.target.closest('select,input,button')) break; selFlow = d.id; drawCanvas(); drawPanel(); break;
      case 'hands-backend': selFlow = d.id; tab = 'backend'; drawCanvas(); drawPanel(); break;
      case 'hands-addflow': { const h = lab.nodes.filter(n => role(n) === 'host'); if (!h.length) { toast('Add an end device first'); break; } lab.flows.push({ id: uid('f'), src: h[0].id, dst: '8.8.8.8', dstNode: '', port: '443', on: true }); selFlow = lab.flows.at(-1).id; applyChange('Traffic flow added', 'cfg'); break; }
      case 'hands-delflow': lab.flows = lab.flows.filter(f => f.id !== d.id); if (selFlow === d.id) selFlow = null; applyChange('Traffic flow removed', 'cfg'); break;
      case 'hands-addrule': { const n = sel && nodeBy(lab, sel.id); if (n && n.rules) { n.rules.push(R('allow', 'any', 'any', 'any')); applyChange(`${n.name}: policy #${n.rules.length} added (allow any)`, 'rule', n.name); } break; }
      case 'hands-delrule': { const n = sel && nodeBy(lab, sel.id); if (n && n.rules) { n.rules.splice(+d.i, 1); applyChange(`${n.name}: policy #${+d.i + 1} deleted`, 'rule', n.name); } break; }
      case 'hands-clearlog': lab.log = []; persist(); drawPanel(); break;
      case 'hands-int': openInternals(d.id); break;
      case 'hands-rv': openRv(d.id); break;
      case 'hands-rvclose': $('#hxrv').close(); break;
      case 'hands-rvtab': { const n = nodeBy(lab, rvNode); if (n) { rvState(n).tab = d.k; drawRv(true); } break; }
      case 'hands-rvgo': { const n = nodeBy(lab, rvNode), i = $('#rvurl'); if (n && i) { const s = rvState(n); s.url = i.value; s.page = rvBrowse(lab, n, i.value); drawRv(true); } break; }
      case 'hands-rvprint': { const n = nodeBy(lab, rvNode); if (n) { rvState(n).pages++; drawRv(); } break; }
      case 'hands-intclose': $('#hxdlg').close(); break;
      case 'hands-itab': itab = d.k; drawInternals(); break;
      case 'hands-boot': { const el = $('#hxboot'), ls = HANDS._boot || []; clearInterval(bootT); el.textContent = ''; let i = 0; bootT = setInterval(() => { if (i >= ls.length) { clearInterval(bootT); return; } el.textContent += ls[i++] + '\n'; }, 380); break; }
    }
  };
})();
