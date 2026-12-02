'use strict';
/* Network appliance types for Emulator Lab: modem, bridge, gateway, repeater, hub, load balancer, IDS/IPS.
   Unofficial training emulator - not affiliated with any named vendor. Models, versions and outputs are
   approximate and for learning only; no vendor firmware or assets are included.

   One table-driven appliance engine: each TYPE below declares its settings, tables, status rows, a live
   tick and extra dashboard cards. The engine builds the web GUI pages and a simple command line
   (show / set / add / del / save / reboot) from that declaration. Vendors register with
   category = the type key, so the home page tabs pick them up automatically. */
(() => {
  const OUI = ['00:50:56', '3c:52:82', 'a4:bb:6d', '00:1b:21', 'f4:8e:38', '00:0c:29', 'b8:27:eb', 'd8:cb:8a'];
  const hex2 = () => rnd(0, 255).toString(16).padStart(2, '0');
  const newMac = () => `${pick(OUI)}:${hex2()}:${hex2()}:${hex2()}`;
  const rndIp = (net = '192.168.1.') => net + rnd(20, 240);
  const sel = (k, l, o, d) => ({ k, l, t: 'select', o, d }), txt = (k, l, d, x = {}) => Object.assign({ k, l, d }, x);
  const SP = () => TYPES[V().dtype];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const chg = m => { S.cfg.saved = false; addLog('event', 'config', m); };
  const fmtF = (f, v) => f.t === 'toggle' ? (v ? 'on' : 'off') : (v ?? '');

  // ---------- field validation / coercion ----------
  function validate(f, v) {
    if (f.t === 'toggle') return '';
    if (f.t === 'select') return (typeof f.o === 'function' ? f.o() : f.o).includes(v) ? '' : `${f.l}: choose one of ${(typeof f.o === 'function' ? f.o() : f.o).join(', ')}`;
    if (f.req && !String(v).trim()) return `${f.l} is required`;
    if (f.ip && ip2n(v) === null) return `${f.l}: invalid IPv4 address`;
    if (f.num) { const n = Number(v); if (!Number.isInteger(n) || n < f.num[0] || n > f.num[1]) return `${f.l}: enter a number ${f.num[0]}-${f.num[1]}`; }
    if (f.re && !f.re.test(String(v))) return `${f.l}: ${f.hint || 'invalid value'}`;
    return '';
  }
  const coerce = (f, v) => f.t === 'toggle' ? !!v : f.num ? Number(v) : v;
  const formFields = list => list.map(f => Object.assign({}, f, f.t === 'select' ? { o: typeof f.o === 'function' ? f.o() : f.o } : {}));

  // ---------- type declarations ----------
  const lastOf = a => a[a.length - 1];
  const memberList = txt => String(txt || '').split(',').map(s => s.trim()).filter(Boolean).map(s => { const [ip, port, w] = s.split(':'); return { addr: `${ip}:${port}`, ip, port, w: +w || 1 }; });
  const MEMBER_RE = /^\s*\d+\.\d+\.\d+\.\d+:\d+(:\d+)?\s*(,\s*\d+\.\d+\.\d+\.\d+:\d+(:\d+)?\s*)*$/;
  const sigAlerts = ['ET SCAN Nmap SYN scan', 'ET EXPLOIT Apache Log4j JNDI lookup', 'ET MALWARE Known C2 beacon', 'SQL injection attempt', 'SSH brute force attempt', 'ET POLICY outbound Tor traffic'];

  const TYPES = {
    modem: {
      noun: 'Modem', cfgTitle: 'Modem Settings', boot: ['Initializing line card ............ OK', 'Starting line training ........... OK'],
      globals: [sel('mode', 'Operating mode', ['bridge', 'router (PPPoE)'], 'bridge'), txt('vpivci', 'VPI/VCI', '8/35', { re: /^\d+\/\d+$/, hint: 'use VPI/VCI like 8/35' }), txt('pppUser', 'PPPoE username', 'user@isp.example'), txt('pppPass', 'PPPoE password', 'secret'), txt('mtu', 'MTU', '1492', { num: [576, 1500] }), sel('dhcp', 'DHCP server', ['enable', 'disable'], 'enable'), txt('lanIp', 'LAN IP address', '192.168.1.1', { ip: true })],
      tables: [],
      init(c, m) { const g = /GPON/i.test(m.line), d = /DOCSIS/i.test(m.line); c.line = { state: 'Showtime', snr: g ? -19.2 : d ? 38.5 : 11.5, atten: g ? 1.2 : 18.2, down: m.down, up: m.up, crc: 0, since: Date.now() }; },
      status(c, m) { const l = c.line, g = /GPON/i.test(m.line), d = /DOCSIS/i.test(m.line), r = c.mode.startsWith('router'); return [['Line state', l.state], ['Line type', m.line], ['Downstream rate', `${l.down.toFixed(1)} Mbps`], ['Upstream rate', `${l.up.toFixed(1)} Mbps`], [g ? 'Rx optical power' : d ? 'Downstream SNR' : 'SNR margin', `${l.snr.toFixed(1)} ${g ? 'dBm' : 'dB'}`], [g ? 'Optical loss' : 'Line attenuation', `${l.atten.toFixed(1)} dB`], ['CRC errors', l.crc], ['Line uptime', ago(l.since)], ['Mode', c.mode], ['WAN address', r ? (l.state === 'Showtime' ? '100.64.12.34 (PPPoE)' : '—') : 'bridged to LAN']]; },
      tick(c) { const l = c.line; if (l.state !== 'Showtime') return; l.snr = clamp(l.snr + rnd(-3, 3) / 10, -27, 45); l.atten = clamp(l.atten + rnd(-2, 2) / 10, 0, 60); if (Math.random() < .2) l.crc += rnd(1, 4); },
      actions: [['ap-retrain', 'Retrain line']],
      act(a, c) { if (a === 'ap-retrain') { c.line.since = Date.now(); c.line.state = 'Showtime'; addLog('event', 'system', 'Line retrained'); } },
      cli(a, c) { if (a[0].toLowerCase() === 'retrain') { this.act('ap-retrain', c); return 'Line retraining... Showtime.'; } },
    },
    bridge: {
      noun: 'Bridge', cfgTitle: 'Bridge Settings', boot: ['Creating bridge interface ........ OK', 'Starting spanning tree ........... OK'],
      globals: [txt('brName', 'Bridge name', 'br0', { re: /^[\w.-]{1,15}$/ }), sel('stp', 'Spanning tree', ['enable', 'disable'], 'enable'), txt('ageing', 'MAC ageing time (s)', '300', { num: [10, 1000000] }), sel('bmode', 'Bridge mode', ['transparent', 'wireless client (WDS)'], 'transparent'), txt('mgmtIp', 'Management IP', '192.168.1.5', { ip: true }), txt('mask', 'Subnet mask', '255.255.255.0', { ip: true }), txt('gw', 'Default gateway', '192.168.1.1', { ip: true })],
      tables: [{ id: 't1', name: 'filter', title: 'MAC Filters', coll: 'filters', key: 'mac', cols: [['MAC address', r => r.mac], ['Action', r => r.action], ['Comment', r => esc(r.comment)]], form: [txt('mac', 'MAC address', '', { req: true, re: /^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i, hint: 'use aa:bb:cc:dd:ee:ff' }), sel('action', 'Action', ['allow', 'block'], 'block'), txt('comment', 'Comment', '')], seed: () => [] }],
      init(c) { c.macs = []; },
      post(c, m) { c.macs = Array.from({ length: 5 }, () => ({ mac: newMac(), port: pick(m.ports) })); },
      status(c) { const f = c.interfaces.filter(p => p.link && p.status === 'up').length; return [['Bridge', c.brName], ['Mode', c.bmode], ['Spanning tree', c.stp], ['Forwarding ports', `${f} / ${c.interfaces.length}`], ['Learned MACs', c.macs.length], ['Ageing time', c.ageing + ' s'], ['Management IP', `${c.mgmtIp}/${maskPrefix(c.mask) ?? 24}`], ['Gateway', c.gw]]; },
      tick(c) { if (Math.random() < .3 && c.macs.length < 60) c.macs.push({ mac: newMac(), port: pick(c.interfaces).name }); if (c.macs.length > 3 && Math.random() < .12) c.macs.splice(rnd(0, c.macs.length - 1), 1); },
      extra(c) { return `<div class="card"><h3 style="margin-bottom:10px">Learned MAC addresses</h3>${tbl(['MAC address', 'Port', 'Filter'], c.macs.slice(0, 10).map(e => { const f = c.filters.find(x => x.mac.toLowerCase() === e.mac); return `<tr><td class="mono">${e.mac}</td><td>${esc(e.port)}</td><td>${f ? f.action : '—'}</td></tr>`; }))}</div>`; },
      show: { macs: c => c.macs.map(e => `${e.mac}  ${e.port}`).join('\n') || 'No entries' },
    },
    gateway: {
      noun: 'Gateway', cfgTitle: 'WAN / LAN Settings', boot: ['Initializing network stack ....... OK', 'Starting DHCP and NAT ............ OK'],
      globals: [sel('wanMode', 'WAN mode', ['static', 'dhcp', 'pppoe'], 'static'), txt('wanIp', 'WAN IP address', '203.0.113.10', { ip: true }), txt('wanMask', 'WAN subnet mask', '255.255.255.252', { ip: true }), txt('wanGw', 'WAN gateway', '203.0.113.9', { ip: true }), txt('lanIp', 'LAN IP address', '192.168.1.1', { ip: true }), txt('lanMask', 'LAN subnet mask', '255.255.255.0', { ip: true }), sel('dhcpOn', 'DHCP server', ['enable', 'disable'], 'enable'), txt('dhcpStart', 'DHCP pool start', '192.168.1.100', { ip: true }), txt('dhcpEnd', 'DHCP pool end', '192.168.1.199', { ip: true }), sel('nat', 'NAT', ['enable', 'disable'], 'enable'), sel('upnp', 'UPnP', ['disable', 'enable'], 'disable')],
      tables: [{ id: 't1', name: 'forward', title: 'Port Forwarding', coll: 'forwards', key: 'name', cols: [['Name', r => esc(r.name)], ['Protocol', r => r.proto], ['External port', r => r.ext], ['Internal host', r => r.ip], ['Internal port', r => r.int]], form: [txt('name', 'Name', '', { req: true, re: /^[\w.-]{1,32}$/ }), sel('proto', 'Protocol', ['tcp', 'udp', 'both'], 'tcp'), txt('ext', 'External port', '', { num: [1, 65535] }), txt('ip', 'Internal host IP', '', { ip: true }), txt('int', 'Internal port', '', { num: [1, 65535] })], seed: () => [{ name: 'web', proto: 'tcp', ext: 8080, ip: '192.168.1.20', int: 80 }] }],
      init(c) { c.leases = [['laptop', 100], ['phone', 101], ['printer', 102]].map(([n, h]) => ({ name: n, ip: '192.168.1.' + h, mac: newMac() })); },
      status(c) { return [['WAN mode', c.wanMode], ['WAN address', c.wanMode === 'static' ? `${c.wanIp}/${maskPrefix(c.wanMask) ?? 30}` : '198.51.100.77 (leased)'], ['WAN gateway', c.wanGw], ['LAN address', `${c.lanIp}/${maskPrefix(c.lanMask) ?? 24}`], ['DHCP server', c.dhcpOn === 'enable' ? `${c.dhcpStart} – ${c.dhcpEnd}` : 'disabled'], ['NAT', c.nat], ['Connected clients', c.leases.length], ['NAT sessions', lastOf(S.flow.ses)]]; },
      tick(c) { if (Math.random() < .1 && c.leases.length < 20) c.leases.push({ name: pick(['tablet', 'tv', 'console', 'camera', 'speaker']), ip: rndIp(), mac: newMac() }); if (Math.random() < .06 && c.leases.length > 1) c.leases.pop(); },
      extra(c) { return `<div class="card"><h3 style="margin-bottom:10px">DHCP leases</h3>${tbl(['Host', 'IP address', 'MAC address'], c.leases.slice(0, 10).map(l => `<tr><td>${esc(l.name)}</td><td class="mono">${l.ip}</td><td class="mono">${l.mac}</td></tr>`))}</div>`; },
      show: { leases: c => c.leases.map(l => `${l.ip.padEnd(16)}${l.mac}  ${l.name}`).join('\n') || 'No leases' },
    },
    repeater: {
      noun: 'Repeater', cfgTitle: 'Wireless Settings', boot: ['Scanning radio ................... OK', 'Associating to upstream AP ....... OK'],
      globals: [txt('upSsid', 'Upstream network (SSID)', 'HomeWiFi', { req: true }), sel('upBand', 'Upstream band', ['2.4 GHz', '5 GHz'], '2.4 GHz'), txt('upPass', 'Upstream password', 'password123', { re: /^.{8,63}$/, hint: '8-63 characters' }), sel('opMode', 'Operating mode', ['range extender', 'access point'], 'range extender'), txt('rpSsid', 'Extended network (SSID)', 'HomeWiFi_EXT', { req: true }), txt('rpPass', 'Extended password', 'password123', { re: /^.{8,63}$/, hint: '8-63 characters' }), sel('channel', 'Channel', ['auto', '1', '6', '11', '36', '40', '44', '48'], 'auto'), sel('txPower', 'Transmit power', ['low', 'medium', 'high'], 'high')],
      tables: [{ id: 't1', name: 'client', title: 'Connected Clients', coll: 'clients', key: 'mac', noAdd: true, noEdit: true, delLabel: 'Disconnect', cols: [['MAC address', r => r.mac], ['Name', r => esc(r.name)], ['Signal', r => r.rssi + ' dBm']], form: [], seed: () => [] }],
      init(c, m) { c.link = { rssi: -58, rate: m.rate || 150, since: Date.now() }; c.clients = ['phone', 'laptop', 'tv'].map(n => ({ mac: newMac(), name: n, rssi: rnd(-70, -40) })); },
      status(c) { const l = c.link, q = l.rssi > -60 ? 'excellent' : l.rssi > -70 ? 'good' : l.rssi > -80 ? 'fair' : 'poor'; return [['Upstream SSID', c.upSsid], ['Link state', l.rssi > -85 ? 'Connected' : 'Searching'], ['Signal (RSSI)', `${l.rssi} dBm (${q})`], ['Link rate', `${l.rate} Mbps`], ['Band / channel', `${c.upBand} / ${c.channel}`], ['Mode', c.opMode], ['Extended SSID', c.rpSsid], ['Clients', c.clients.length]]; },
      tick(c) { c.link.rssi = clamp(c.link.rssi + rnd(-2, 2), -90, -35); c.clients.forEach(x => x.rssi = clamp(x.rssi + rnd(-2, 2), -90, -30)); if (Math.random() < .08 && c.clients.length < 12) c.clients.push({ mac: newMac(), name: pick(['tablet', 'watch', 'speaker', 'camera']), rssi: rnd(-75, -45) }); },
    },
    hub: {
      noun: 'Hub', cfgTitle: 'Hub Settings', boot: ['Power-on self test ................ PASS', 'All ports share one collision domain'],
      globals: [sel('partition', 'Auto-partition (jabber protect)', ['auto', 'off'], 'auto')],
      tables: [{ id: 't1', name: 'port', title: 'Ports', coll: 'interfaces', key: 'name', noAdd: true, noDel: true, cols: [['Port', r => `<b>${esc(r.name)}</b>`], ['Link', r => r.link ? 'up' : 'down'], ['Admin', r => r.status], ['Speed', r => r.speed], ['Collisions', r => (S.cfg.pcoll[r.name] || 0)]], form: [sel('status', 'Port state', ['up', 'down'], 'up'), sel('speed', 'Speed (half duplex)', ['10', '100'], '10')] }],
      init(c) { c.coll = 0; c.util = 12; c.pcoll = {}; },
      status(c) { const act = c.interfaces.filter(p => p.link && p.status === 'up').length; return [['Collision domain', `Single — ${act} active port${act === 1 ? '' : 's'} share the bandwidth`], ['Duplex', 'Half duplex only'], ['Bus utilisation', c.util + ' %'], ['Total collisions', c.coll], ['Auto-partition', c.partition], ['Management', 'None (unmanaged repeating hub)']]; },
      tick(c) { const act = c.interfaces.filter(p => p.link && p.status === 'up'); c.util = clamp(c.util + rnd(-6, 7), 2, 98); if (act.length > 1) { const n = Math.floor(c.util / 12 * Math.random() * act.length); c.coll += n; for (let k = 0; k < n; k++) { const p = pick(act); c.pcoll[p.name] = (c.pcoll[p.name] || 0) + 1; } } },
      extra(c) { return `<div class="card"><h3 style="margin-bottom:10px">Bus utilisation</h3><div class="meter"><b style="width:${c.util}%"></b></div><p class="muted" style="margin-top:8px">Every frame is repeated out of every other port, so adding active hosts raises collisions.</p></div>`; },
    },
    loadbalancer: {
      noun: 'Load balancer', cfgTitle: 'Global Settings', boot: ['Initializing traffic engine ...... OK', 'Starting health monitors ......... OK'],
      globals: [sel('algorithm', 'Default algorithm', ['round-robin', 'least-connections', 'ip-hash', 'weighted'], 'round-robin'), sel('persist', 'Persistence', ['none', 'source-ip', 'cookie'], 'none'), txt('hcInterval', 'Health check interval (s)', '5', { num: [1, 300] }), txt('hcTimeout', 'Health check timeout (s)', '16', { num: [1, 900] }), sel('sslOffload', 'SSL offload', ['disable', 'enable'], 'disable'), txt('mgmtIp', 'Management IP', '192.168.1.245', { ip: true })],
      tables: [
        { id: 't1', name: 'vs', title: 'Virtual Servers', coll: 'vs', key: 'name', cols: [['Name', r => esc(r.name)], ['Address', r => `${r.vip}:${r.port}`], ['Protocol', r => r.proto], ['Pool', r => esc(r.pool)], ['Members up', r => { const p = (S.cfg.pools.find(x => x.name === r.pool)); const m = p ? memberList(p.members) : []; return `${m.filter(x => S.cfg.health[x.addr] !== false).length} / ${m.length}`; }]], form: [txt('name', 'Name', '', { req: true, re: /^[\w.-]{1,32}$/ }), txt('vip', 'Virtual IP', '', { ip: true }), txt('port', 'Port', '80', { num: [1, 65535] }), sel('proto', 'Protocol', ['tcp', 'udp', 'http', 'https'], 'http'), sel('pool', 'Pool', () => S.cfg.pools.map(p => p.name), '')], seed: () => [{ name: 'web-vs', vip: '192.168.1.100', port: 80, proto: 'http', pool: 'web-pool' }] },
        { id: 't2', name: 'pool', title: 'Pools', coll: 'pools', key: 'name', cols: [['Name', r => esc(r.name)], ['Members', r => esc(r.members)]], form: [txt('name', 'Name', '', { req: true, re: /^[\w.-]{1,32}$/ }), txt('members', 'Members (ip:port[:weight], comma separated)', '', { re: MEMBER_RE, hint: 'use 10.0.0.11:80,10.0.0.12:80' })], seed: () => [{ name: 'web-pool', members: '10.0.0.11:80,10.0.0.12:80,10.0.0.13:80' }] },
      ],
      init(c) { c.health = {}; c.conns = {}; },
      allMembers(c) { return c.pools.flatMap(p => memberList(p.members).map(m => Object.assign({ pool: p.name }, m))); },
      status(c) { const ms = this.allMembers(c), up = ms.filter(m => c.health[m.addr] !== false).length; return [['Algorithm', c.algorithm], ['Persistence', c.persist], ['SSL offload', c.sslOffload], ['Virtual servers', c.vs.length], ['Pool members up', `${up} / ${ms.length}`], ['Active connections', ms.reduce((n, m) => n + (c.health[m.addr] === false ? 0 : (c.conns[m.addr] || 0)), 0)], ['Health check', `every ${c.hcInterval}s, timeout ${c.hcTimeout}s`]]; },
      tick(c) { const ms = this.allMembers(c); ms.forEach(m => { c.conns[m.addr] = c.health[m.addr] === false ? 0 : clamp((c.conns[m.addr] || rnd(5, 40)) + rnd(-6, 7), 0, 900); }); if (ms.length && Math.random() < .05) { const m = pick(ms), down = c.health[m.addr] !== false; c.health[m.addr] = !down; addLog('event', 'monitor', `Pool ${m.pool} member ${m.addr} marked ${down ? 'DOWN (health check failed)' : 'UP'}`); } },
      extra(c) { return `<div class="card"><h3 style="margin-bottom:10px">Pool members</h3>${tbl(['Pool', 'Member', 'State', 'Connections'], this.allMembers(c).map(m => { const up = c.health[m.addr] !== false; return `<tr><td>${esc(m.pool)}</td><td class="mono">${m.addr}</td><td><span class="tag ${up ? 'ok' : 'bad'}">${up ? 'up' : 'down'}</span></td><td>${up ? c.conns[m.addr] || 0 : 0}</td></tr>`; }))}</div>`; },
      show: { members(c) { return this.allMembers(c).map(m => `${m.pool.padEnd(14)}${m.addr.padEnd(22)}${c.health[m.addr] === false ? 'down' : 'up  '}  conns ${c.conns[m.addr] || 0}`).join('\n') || 'No members'; } },
      post(c) { },
    },
    ids: {
      noun: 'IDS/IPS sensor', cfgTitle: 'Sensor Settings', alerts: true, boot: ['Loading rule set ................. OK', 'Starting packet capture .......... OK', 'Detection engine ready ........... OK'],
      globals: [sel('mode', 'Operating mode', ['IDS (passive)', 'IPS (inline)'], 'IDS (passive)'), sel('failOpen', 'Fail-open on sensor failure', ['enable', 'disable'], 'enable'), sel('sigSet', 'Signature set', ['ET Open', 'Snort Community', 'Vendor premium'], 'ET Open'), sel('autoUpdate', 'Automatic rule updates', ['enable', 'disable'], 'enable'), txt('homeNet', 'HOME_NET', '192.168.0.0/16', { req: true }), sel('logLevel', 'Log level', ['alert', 'info', 'debug'], 'alert')],
      tables: [{ id: 't1', name: 'rule', title: 'Rules', coll: 'rules', key: 'sid', cols: [['SID', r => r.sid], ['Name', r => esc(r.name)], ['Proto', r => r.proto], ['Source', r => esc(r.src)], ['Destination', r => esc(r.dst)], ['Action', r => `<span class="tag ${r.action === 'alert' ? 'warn' : r.action === 'pass' ? 'ok' : 'bad'}">${r.action}</span>`], ['Enabled', r => r.enabled ? 'yes' : 'no']], form: [txt('sid', 'SID', '', { num: [1000000, 9999999] }), txt('name', 'Rule name', '', { req: true }), sel('proto', 'Protocol', ['tcp', 'udp', 'icmp', 'ip'], 'tcp'), txt('src', 'Source', 'any', { req: true }), txt('dst', 'Destination', '$HOME_NET', { req: true }), sel('action', 'Action', ['alert', 'drop', 'reject', 'pass'], 'alert'), { k: 'enabled', l: 'Enabled', t: 'toggle', d: true }],
        seed: () => sigAlerts.map((n, i) => ({ sid: 1000001 + i, name: n, proto: i === 5 ? 'tcp' : i === 4 || i === 0 ? 'tcp' : 'tcp', src: i === 2 ? '$HOME_NET' : 'any', dst: i === 2 ? 'any' : '$HOME_NET', action: [1, 2].includes(i) ? 'drop' : 'alert', enabled: i !== 5 })) }],
      init(c, m) { c.alerts = []; c.stats = { alerts: 0, dropped: 0 }; if (m.ipsMode) c.mode = 'IPS (inline)'; },
      status(c, m) { const on = c.rules.filter(r => r.enabled).length, ips = c.mode.startsWith('IPS'); return [['Mode', c.mode], ['Fail-open', c.failOpen], ['Signature set', c.sigSet], ['Rules enabled', `${on} / ${c.rules.length}`], ['Alerts (total)', c.stats.alerts], [ips ? 'Packets dropped' : 'Would-drop (passive)', c.stats.dropped], ['Throughput', `${rnd(80, 940)} Mbps inspected`], ['HOME_NET', c.homeNet]]; },
      tick(c) { if (Math.random() > .4) return; const on = c.rules.filter(r => r.enabled && r.action !== 'pass'); if (!on.length) return; const r = pick(on), ips = c.mode.startsWith('IPS'), blocked = r.action === 'drop' || r.action === 'reject'; const al = { t: ts(), sid: r.sid, msg: r.name, src: `${pick(['198.51.100.', '203.0.113.', '45.33.32.'])}${rnd(2, 250)}`, dst: rndIp(), action: blocked ? (ips ? 'dropped' : 'would drop') : 'alert' }; c.alerts.unshift(al); if (c.alerts.length > 200) c.alerts.length = 200; c.stats.alerts++; if (blocked) c.stats.dropped++; addLog('event', 'ids', `[${r.sid}] ${r.name} ${al.src} -> ${al.dst} (${al.action})`); },
      extra(c) { return `<div class="card"><h3 style="margin-bottom:10px">Recent alerts</h3>${tbl(['Time', 'Rule', 'Source', 'Action'], c.alerts.slice(0, 6).map(a => `<tr><td class="mono">${a.t.slice(11)}</td><td style="white-space:normal">${esc(a.msg)}</td><td class="mono">${a.src}</td><td>${a.action}</td></tr>`), 'No alerts yet')}</div>`; },
      show: { alerts: c => c.alerts.slice(0, 20).map(a => `${a.t}  [${a.sid}] ${a.msg}  ${a.src} -> ${a.dst}  ${a.action}`).join('\n') || 'No alerts' },
      actions: [['ap-aclr', 'Clear alerts']],
      act(a, c) { if (a === 'ap-aclr') { c.alerts = []; c.stats = { alerts: 0, dropped: 0 }; addLog('event', 'ids', 'Alert history cleared'); } },
      cli(a, c) { if (a[0].toLowerCase() === 'clear' && /^alert/i.test(a[1] || '')) { this.act('ap-aclr', c); return 'Alert history cleared.'; } },
    },
  };


  // ---------- routers ----------
  const ifNet = p => { const n = ip2n(p.ip), pf = maskPrefix(p.mask); if (n === null || pf === null || p.ip === '0.0.0.0') return null; return { net: n2ip((n & (pf === 0 ? 0 : (0xFFFFFFFF << (32 - pf)) >>> 0)) >>> 0), pf }; };
  function routeTable(c) {
    const rows = [], conn = [];
    c.interfaces.forEach(p => { const x = ifNet(p); if (x && p.status === 'up' && p.link) { conn.push({ p, x }); rows.push({ proto: 'C', dst: `${x.net}/${x.pf}`, via: 'directly connected', dev: p.name, metric: 0, net: x.net, pf: x.pf }); } });
    c.routes.forEach(r => { const [n, pf] = r.dst.split('/'), g = conn.find(k => inNet(r.gw, k.x.net, k.x.pf)); if (g) rows.push({ proto: 'S', dst: r.dst, via: r.gw, dev: g.p.name, metric: r.metric, net: n, pf: +pf }); });
    if (c.ospf === 'enable') { const w = conn.find(k => k.p.role === 'wan') || conn[0]; if (w) { const nb = n2ip(ip2n(w.x.net) + (ip2n(w.p.ip) === ip2n(w.x.net) + 1 ? 2 : 1)); [['10.255.0.0/16', 20], ['172.20.0.0/16', 30]].forEach(([d, mt]) => { const [n, pf] = d.split('/'); rows.push({ proto: 'O', dst: d, via: nb, dev: w.p.name, metric: mt, net: n, pf: +pf }); }); } }
    return rows;
  }
  const lookup = (c, ip) => routeTable(c).filter(r => inNet(ip, r.net, r.pf)).sort((a, b) => b.pf - a.pf || a.metric - b.metric)[0] || null;
  const aclHit = (c, ip) => (c.acl || []).slice().sort((a, b) => a.seq - b.seq).find(e => ['ip', 'icmp'].includes(e.proto) && (e.dst === 'any' || e.dst === ip || (/\//.test(e.dst) && inNet(ip, e.dst.split('/')[0], +e.dst.split('/')[1]))));
  function routerPing(ip, c) {
    if (ip2n(ip) === null) return 'ping: bad address';
    if (c.interfaces.some(p => p.ip === ip)) return Array.from({ length: 4 }, (_, i) => `64 bytes from ${ip}: seq=${i} ttl=64 time=0.${rnd(1, 9)} ms`).join('\n');
    const h = aclHit(c, ip); if (h && h.action === 'deny') return `From ${c.hostname}: Destination host administratively prohibited (ACL seq ${h.seq})`;
    const r = lookup(c, ip); if (!r) return `ping: connect: Network is unreachable (no route to ${ip})`;
    return Array.from({ length: 4 }, (_, i) => `64 bytes from ${ip}: seq=${i} ttl=${r.proto === 'C' ? 64 : 61} time=${rnd(1, 9)}.${rnd(0, 9)} ms`).join('\n') + `\n(out ${r.dev}${r.proto === 'C' ? '' : ' via ' + r.via})`;
  }
  const rtText = c => 'Codes: C - connected, S - static, O - OSPF\n' + routeTable(c).sort((a, b) => b.pf - a.pf).map(r => `${r.proto}  ${r.dst.padEnd(20)}${r.proto === 'C' ? 'is directly connected' : `[${r.proto === 'O' ? 110 : 1}/${r.metric}] via ${r.via}`}, ${r.dev}`).join('\n');
  TYPES.router = {
    noun: 'Router', cfgTitle: 'Routing Settings', boot: ['Initializing forwarding plane ..... OK', 'Loading routing protocols ........ OK'],
    globals: [sel('ospf', 'OSPF', ['disable', 'enable'], 'disable'), txt('routerId', 'Router ID', '1.1.1.1', { ip: true }), sel('natOverload', 'NAT (PAT) on WAN', ['enable', 'disable'], 'enable'), sel('dhcpLan', 'DHCP server on LAN', ['enable', 'disable'], 'enable')],
    tables: [
      { id: 't1', name: 'interface', title: 'Interfaces', coll: 'interfaces', key: 'name', noAdd: true, noDel: true, cols: [['Interface', r => `<b>${esc(r.name)}</b>`], ['Role', r => r.role], ['IP address', r => r.ip === '0.0.0.0' ? '—' : `${r.ip}/${maskPrefix(r.mask)}`], ['Admin', r => r.status], ['Link', r => r.link ? 'up' : 'down']], form: [txt('alias', 'Description', ''), txt('ip', 'IP address', '0.0.0.0', { ip: true }), txt('mask', 'Subnet mask', '0.0.0.0', { ip: true, re: /^(255|254|252|248|240|224|192|128|0)\.(255|254|252|248|240|224|192|128|0)\.(255|254|252|248|240|224|192|128|0)\.(255|254|252|248|240|224|192|128|0)$/, hint: 'not a valid mask' }), sel('status', 'Admin state', ['up', 'down'], 'up')] },
      { id: 't2', name: 'route', title: 'Static Routes', coll: 'routes', key: 'dst', cols: [['Destination', r => r.dst], ['Gateway', r => r.gw], ['Metric', r => r.metric], ['Usable', r => routeTable(S.cfg).some(x => x.proto === 'S' && x.dst === r.dst) ? '<span class="tag ok">yes</span>' : '<span class="tag bad">gateway unreachable</span>']], form: [txt('dst', 'Destination (CIDR)', '', { req: true, re: /^\d+\.\d+\.\d+\.\d+\/\d{1,2}$/, hint: 'use 10.1.0.0/16' }), txt('gw', 'Gateway', '', { ip: true }), txt('metric', 'Metric', '1', { num: [1, 255] })], seed: () => [{ dst: '0.0.0.0/0', gw: '203.0.113.1', metric: 1 }], check: v => { const [n, pf] = v.dst.split('/'); return ip2n(n) === null || +pf > 32 ? 'Destination: invalid network' : ''; } },
      { id: 't3', name: 'acl', title: 'Access Lists', coll: 'acl', key: 'seq', cols: [['Seq', r => r.seq], ['Action', r => `<span class="tag ${r.action === 'permit' ? 'ok' : 'bad'}">${r.action}</span>`], ['Protocol', r => r.proto], ['Source', r => esc(r.src)], ['Destination', r => esc(r.dst)]], form: [txt('seq', 'Sequence', '', { num: [1, 9999] }), sel('action', 'Action', ['permit', 'deny'], 'deny'), sel('proto', 'Protocol', ['ip', 'icmp', 'tcp', 'udp'], 'icmp'), txt('src', 'Source', 'any', { req: true }), txt('dst', 'Destination (any, IP or CIDR)', 'any', { req: true })], seed: () => [{ seq: 100, action: 'permit', proto: 'ip', src: 'any', dst: 'any' }] },
    ],
    init(c) { const lans = [['192.168.1.1', '255.255.255.0'], ['10.10.10.1', '255.255.255.0'], ['172.16.0.1', '255.255.255.0'], ['172.17.0.1', '255.255.255.0']]; let li = 0; c.interfaces.forEach(p => { if (p.role === 'wan') { p.ip = '203.0.113.2'; p.mask = '255.255.255.252'; p.link = true; } else if (p.role === 'lan' && li < lans.length) { [p.ip, p.mask] = lans[li++]; if (li <= 2) p.link = true; } }); c.interfaces.filter(p => p.role === 'wan').slice(1).forEach(p => { p.ip = '0.0.0.0'; p.mask = '0.0.0.0'; p.link = false; }); },
    status(c) { const rt = routeTable(c), d = rt.find(r => r.pf === 0); return [['Routes in table', rt.length], ['Default route', d ? `via ${d.via} (${d.dev})` : 'not set'], ['OSPF', c.ospf === 'enable' ? `enabled, router-id ${c.routerId}, 1 neighbor FULL` : 'disabled'], ['NAT (PAT)', c.natOverload], ['Interfaces up', `${c.interfaces.filter(p => p.status === 'up' && p.link).length} / ${c.interfaces.length}`], ['Forwarding rate', `${rnd(40, 600)} Mbps`]]; },
    tick() { },
    extra(c) { return `<div class="card" style="grid-column:1/-1"><h3 style="margin-bottom:10px">Routing table</h3>${tbl(['Type', 'Destination', 'Next hop', 'Interface', 'Metric'], routeTable(c).sort((a, b) => b.pf - a.pf).map(r => `<tr><td>${r.proto}</td><td class="mono">${r.dst}</td><td class="mono">${r.via}</td><td>${esc(r.dev)}</td><td>${r.metric}</td></tr>`), 'No routes')}</div>`; },
    show: { route: c => rtText(c), routes: c => rtText(c), ip: c => rtText(c) },
    ping: routerPing,
    cli(a, c) { const w = a[0].toLowerCase(); if (w === 'traceroute' || w === 'tracert') { if (!a[1] || ip2n(a[1]) === null) return 'usage: traceroute <ip>'; const r = lookup(c, a[1]); if (!r) return `traceroute: no route to ${a[1]}`; const h = aclHit(c, a[1]); if (h && h.action === 'deny') return `1  ${r.proto === 'C' ? a[1] : r.via}  !A (blocked by ACL seq ${h.seq})`; return r.proto === 'C' ? `1  ${a[1]}  ${rnd(1, 4)} ms` : `1  ${r.via}  ${rnd(1, 4)} ms\n2  ${a[1]}  ${rnd(4, 12)} ms`; } },
  };

  // ---------- wireless (access points and controllers) ----------
  const CHANNELS = ['auto', '1', '6', '11', '36', '40', '44', '48', '149', '153'];
  TYPES.wireless = {
    noun: 'Wireless', cfgTitle: 'Wireless Settings', boot: ['Initializing radios ................ OK', 'Starting hostapd / WLAN services . OK'],
    globals: [sel('country', 'Regulatory domain', ['US', 'GB', 'DE', 'IN', 'QA', 'AE', 'JP'], 'US'), sel('bandSteer', 'Band steering', ['enable', 'disable'], 'enable'), sel('fastRoam', 'Fast roaming (802.11r)', ['disable', 'enable'], 'disable'), txt('mgmtIp', 'Management IP', '192.168.1.10', { ip: true }), txt('mgmtVlan', 'Management VLAN', '1', { num: [1, 4094] })],
    tables: [
      { id: 't1', name: 'ssid', title: 'SSIDs', coll: 'ssids', key: 'name', cols: [['SSID', r => esc(r.name)], ['Band', r => r.band], ['Security', r => r.security], ['VLAN', r => r.vlan], ['Hidden', r => r.hidden ? 'yes' : 'no'], ['State', r => r.enabled ? '<span class="tag ok">on</span>' : '<span class="tag bad">off</span>']], form: [txt('name', 'SSID', '', { req: true, re: /^.{1,32}$/, hint: '1-32 characters' }), sel('band', 'Band', ['both', '2.4 GHz', '5 GHz', '6 GHz'], 'both'), sel('security', 'Security', ['open', 'WPA2-PSK', 'WPA3-SAE', 'WPA2-Enterprise'], 'WPA2-PSK'), txt('pass', 'Passphrase', '', {}), txt('vlan', 'VLAN', '1', { num: [1, 4094] }), { k: 'hidden', l: 'Hidden SSID', t: 'toggle', d: false }, { k: 'enabled', l: 'Enabled', t: 'toggle', d: true }],
        seed: () => [{ name: 'Corp-WiFi', band: 'both', security: 'WPA2-PSK', pass: 'Passw0rd!', vlan: 10, hidden: false, enabled: true }, { name: 'Guest', band: 'both', security: 'open', pass: '', vlan: 99, hidden: false, enabled: true }],
        check: v => (v.security === 'WPA2-PSK' || v.security === 'WPA3-SAE') && !/^.{8,63}$/.test(v.pass || '') ? 'Passphrase: 8-63 characters required for WPA2-PSK / WPA3-SAE' : '' },
      { id: 't2', name: 'radio', title: 'Radios', coll: 'radios', key: 'name', noAdd: true, noDel: true, cols: [['Radio', r => `<b>${r.name}</b>`], ['Band', r => r.band], ['Channel', r => r.channel], ['Width', r => r.width], ['Tx power', r => r.power], ['Utilisation', r => `${(S.cfg.util || {})[r.name] ?? 0} %`], ['State', r => r.enabled ? '<span class="tag ok">on</span>' : '<span class="tag bad">off</span>']], form: [sel('channel', 'Channel', CHANNELS, 'auto'), sel('width', 'Channel width', ['20 MHz', '40 MHz', '80 MHz', '160 MHz'], '80 MHz'), sel('power', 'Transmit power', ['low', 'medium', 'high'], 'high'), { k: 'enabled', l: 'Enabled', t: 'toggle', d: true }],
        seed: m => (m.radios || []).map((b, i) => ({ name: 'radio' + i, band: b, channel: 'auto', width: b === '2.4 GHz' ? '20 MHz' : '80 MHz', power: 'high', enabled: true })) },
      { id: 't3', name: 'client', title: 'Clients', coll: 'clients', key: 'mac', noAdd: true, noEdit: true, delLabel: 'Disconnect', cols: [['MAC address', r => r.mac], ['Name', r => esc(r.name)], ['SSID', r => esc(r.ssid)], ['Band', r => r.band], ['Signal', r => r.rssi + ' dBm']], form: [], seed: () => [] },
    ],
    init(c, m) {
      c.util = {}; const ss = c.ssids.filter(x => x.enabled).map(x => x.name); c.clients = Array.from({ length: m.ctrl ? 8 : 4 }, () => ({ mac: newMac(), name: pick(['laptop', 'phone', 'tablet', 'tv', 'printer', 'watch']), ssid: pick(ss), band: pick(['2.4 GHz', '5 GHz']), rssi: rnd(-75, -42) }));
      if (m.ctrl) c.aps = ['AP-Lobby', 'AP-Floor1', 'AP-Floor2', 'AP-Warehouse'].map((n, i) => ({ name: n, ip: '192.168.1.' + (21 + i), mac: newMac(), clients: rnd(0, 12), up: true }));
    },
    status(c, m) { const r = c.radios.filter(x => x.enabled).length; return [['Regulatory domain', c.country], ['SSIDs enabled', `${c.ssids.filter(x => x.enabled).length} / ${c.ssids.length}`], [m.ctrl ? 'Managed APs up' : 'Radios on', m.ctrl ? `${c.aps.filter(a => a.up).length} / ${c.aps.length}` : `${r} / ${c.radios.length}`], ['Clients', c.clients.length], ['Avg signal', c.clients.length ? Math.round(c.clients.reduce((n, x) => n + x.rssi, 0) / c.clients.length) + ' dBm' : '—'], ['Band steering', c.bandSteer], ['Fast roaming', c.fastRoam], ['Management', `${c.mgmtIp} (VLAN ${c.mgmtVlan})`]]; },
    tick(c) {
      c.radios.forEach(r => { c.util[r.name] = r.enabled ? clamp((c.util[r.name] ?? rnd(5, 30)) + rnd(-5, 6), 1, 95) : 0; });
      c.clients.forEach(x => x.rssi = clamp(x.rssi + rnd(-2, 2), -92, -30)); const on = c.ssids.filter(x => x.enabled);
      if (on.length && Math.random() < .12 && c.clients.length < 40) c.clients.push({ mac: newMac(), name: pick(['laptop', 'phone', 'tablet', 'tv', 'camera']), ssid: pick(on).name, band: pick(['2.4 GHz', '5 GHz']), rssi: rnd(-78, -45) });
      if (c.clients.length > 1 && Math.random() < .08) c.clients.splice(rnd(0, c.clients.length - 1), 1);
      if (c.aps && Math.random() < .05) { const a = pick(c.aps); a.up = !a.up; addLog('event', 'wlan', `AP ${a.name} ${a.up ? 'joined the controller' : 'disconnected (heartbeat lost)'}`); }
      if (c.aps) c.aps.forEach(a => { a.clients = a.up ? clamp(a.clients + rnd(-2, 2), 0, 40) : 0; });
    },
    extra(c) { return (c.aps ? `<div class="card"><h3 style="margin-bottom:10px">Managed access points</h3>${tbl(['AP', 'IP address', 'Clients', 'State'], c.aps.map(a => `<tr><td>${esc(a.name)}</td><td class="mono">${a.ip}</td><td>${a.clients}</td><td><span class="tag ${a.up ? 'ok' : 'bad'}">${a.up ? 'joined' : 'down'}</span></td></tr>`))}</div>` : '') + `<div class="card"><h3 style="margin-bottom:10px">Connected clients</h3>${tbl(['Name', 'SSID', 'Band', 'Signal'], c.clients.slice(0, 8).map(x => `<tr><td>${esc(x.name)}</td><td>${esc(x.ssid)}</td><td>${x.band}</td><td>${x.rssi} dBm</td></tr>`), 'No clients')}</div>`; },
    show: { aps: c => (c.aps || []).map(a => `${a.name.padEnd(14)}${a.ip.padEnd(16)}clients ${String(a.clients).padEnd(4)}${a.up ? 'joined' : 'down'}`).join('\n') || 'This device does not manage access points.' },
  };

  // ---------- network TAPs ----------
  const TAP_SRC = ['A→B', 'B→A', 'both (aggregated)'];
  TYPES.tap = {
    noun: 'TAP', cfgTitle: 'TAP Settings', boot: ['Power-on self test ................ PASS', 'Network ports linked ............. OK', 'Monitor ports enabled ............ OK'],
    globals: [sel('tapMode', 'TAP mode', ['passive', 'aggregation', 'regeneration', 'filtering'], 'aggregation'), sel('speed', 'Link speed', ['10/100/1000', '10G', 'auto'], 'auto'), sel('lsp', 'Link-state propagation', ['enable', 'disable'], 'enable'), sel('failsafe', 'Behaviour on power loss', ['bypass (fail-open)', 'block (fail-closed)'], 'bypass (fail-open)'), sel('ratio', 'Optical split ratio (passive fibre)', ['50/50', '70/30', '90/10'], '70/30')],
    tables: [
      { id: 't1', name: 'monport', title: 'Monitor Ports', coll: 'monports', key: 'name', noAdd: true, noDel: true, cols: [['Monitor port', r => `<b>${r.name}</b>`], ['Traffic source', r => r.source], ['State', r => r.enabled ? '<span class="tag ok">enabled</span>' : '<span class="tag bad">disabled</span>'], ['Link', r => { const p = S.cfg.interfaces.find(i => i.name === r.name); return p && p.link && p.status === 'up' ? 'up' : 'down'; }]], form: [sel('source', 'Traffic source', TAP_SRC, 'both (aggregated)'), { k: 'enabled', l: 'Enabled', t: 'toggle', d: true }],
        seed: m => m.ports.filter(n => m.roles[n] === 'mon').map((n, i) => ({ name: n, source: m.ports.filter(x => m.roles[x] === 'mon').length > 1 ? TAP_SRC[i] : 'both (aggregated)', enabled: true })) },
      { id: 't2', name: 'filter', title: 'Filters', coll: 'filters', key: 'id', cols: [['ID', r => r.id], ['Action', r => `<span class="tag ${r.action === 'include' ? 'ok' : 'warn'}">${r.action}</span>`], ['Protocol', r => r.proto], ['VLAN', r => r.vlan], ['Source', r => esc(r.src)], ['Destination', r => esc(r.dst)]], form: [txt('id', 'Filter ID', '', { num: [1, 999] }), sel('action', 'Action', ['include', 'exclude'], 'include'), sel('proto', 'Protocol', ['any', 'tcp', 'udp', 'icmp'], 'any'), txt('vlan', 'VLAN (any or id)', 'any', { re: /^(any|\d{1,4})$/, hint: 'use any or a VLAN id' }), txt('src', 'Source (any, IP or CIDR)', 'any', { req: true }), txt('dst', 'Destination (any, IP or CIDR)', 'any', { req: true })], seed: () => [] },
    ],
    init(c, m) { c.tap = { ab: 120, ba: 60, frames: 0, mirrored: 0, dropped: 0 }; c.interfaces.forEach(p => { p.link = ['net', 'mon'].includes(p.role) || p.role === 'tapnet'; }); if (m.fiber) c.speed = '10G'; },
    capacity(c) { return c.speed === '10G' ? 10000 : 1000; },
    status(c, m) {
      const t = c.tap, lk = n => { const p = c.interfaces.find(i => i.name === n); return p && p.link && p.status === 'up' ? 'up' : 'down'; }, nets = c.interfaces.filter(p => p.role === 'tapnet').map(p => `${p.name} ${lk(p.name)}`).join(', '), mons = c.monports.map(r => `${r.name} ${r.enabled ? lk(r.name) : 'disabled'}`).join(', '), pas = c.tapMode === 'passive';
      return [['Mode', c.tapMode], ['Network ports', nets], ['Monitor ports', mons || '—'], ['A→B / B→A', `${t.ab} / ${t.ba} Mbps`], ['Frames inspected', t.frames.toLocaleString()], ['Frames mirrored', t.mirrored.toLocaleString()], ['Frames dropped (oversubscribed)', t.dropped.toLocaleString()], [pas ? 'Optical tap loss' : 'Link-state propagation', pas ? `${{ '50/50': 3.5, '70/30': 5.2, '90/10': 10.5 }[c.ratio]} dB on monitor leg` : c.lsp], ['Power-loss behaviour', c.failsafe]];
    },
    tick(c) {
      const t = c.tap, cap = this.capacity(c); t.ab = clamp(t.ab + rnd(-40, 45), 1, cap); t.ba = clamp(t.ba + rnd(-30, 35), 1, cap);
      const fr = Math.round((t.ab + t.ba) * rnd(80, 110)); t.frames += fr;
      const mons = c.monports.filter(r => r.enabled); if (!mons.length) return;
      if (c.tapMode === 'passive') { t.mirrored += fr; return; }
      let want = 0; mons.forEach(r => { want = r.source === 'A→B' ? t.ab : r.source === 'B→A' ? t.ba : t.ab + t.ba; if (c.tapMode === 'filtering' && c.filters.length) want = Math.round(want * 0.4); if (want > cap) { t.dropped += Math.round((want - cap) * rnd(80, 110)); want = cap; } t.mirrored += Math.round(want * rnd(80, 110)); });
    },
    extra(c) { const cap = this.capacity(c), t = c.tap; const bar = (l, v) => `<div class="row" style="justify-content:space-between;margin-top:8px"><span>${l}</span><b>${v} Mbps</b></div><div class="meter"><b style="width:${Math.min(100, Math.round(v / cap * 100))}%"></b></div>`; return `<div class="card"><h3>Traffic through the TAP</h3>${bar('Network A → B', t.ab)}${bar('Network B → A', t.ba)}<p class="muted" style="margin-top:10px">Aggregating both directions onto one ${cap >= 10000 ? '10G' : '1G'} monitor port drops frames once A→B + B→A exceeds ${cap} Mbps.</p></div>`; },
    show: { stats: c => `frames=${c.tap.frames} mirrored=${c.tap.mirrored} dropped=${c.tap.dropped} a2b=${c.tap.ab}Mbps b2a=${c.tap.ba}Mbps` },
    actions: [['ap-tclr', 'Reset counters']],
    act(a, c) { if (a === 'ap-tclr') { Object.assign(c.tap, { frames: 0, mirrored: 0, dropped: 0 }); addLog('event', 'system', 'TAP counters reset'); } },
    cli(a, c) { if (a[0].toLowerCase() === 'clear' && /^(stat|count)/i.test(a[1] || '')) { this.act('ap-tclr', c); return 'Counters reset.'; } },
  };

  // ---------- default configuration ----------
  function defaultApConfig(id) {
    const m = MODELS[id], vd = VENDORS[m.v], sp = TYPES[vd.dtype];
    const ifaces = m.ports.map((n, k) => ({ name: n, alias: '', role: m.roles[n] || 'lan', zone: '', ip: '0.0.0.0', mask: '0.0.0.0', status: 'up', link: k < Math.min(3, m.ports.length), access: [], speed: sp === TYPES.hub ? '10' : 'auto', rx: 0, tx: 0 }));
    const c = { hostname: vd.defHost, serial: vd.serial(), timezone: 'UTC', dns1: '1.1.1.1', dns2: '8.8.8.8', idle: 600, admin: { user: 'admin', pass: vd.pass }, enablePass: '', interfaces: ifaces, users: [{ name: 'admin', group: 'administrator', status: 'enable' }], policies: [], addresses: [], services: [], routes: [], vpn: [], saved: true };
    sp.globals.forEach(f => { c[f.k] = f.d; });
    sp.tables.forEach(t => { if (t.coll !== 'interfaces') c[t.coll] = t.seed ? t.seed(m) : []; });
    if (sp.init) sp.init(c, m); if (sp.post) sp.post(c, m); return c;
  }

  // ---------- web GUI ----------
  const kv = rows => `<dl class="kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
  const PG = {
    dashboard() {
      const m = MODELS[S.model], c = S.cfg, f = S.flow, sp = SP(), L = a => lastOf(a);
      const actions = (sp.actions || []).map(([a, l]) => `<button class="btn" data-act="${a}">${l}</button>`).join(' ');
      return `<h2>Dashboard</h2><div class="grid">
      <div class="card"><h3 style="margin-bottom:10px">System Information</h3><dl class="kv"><dt>Hostname</dt><dd>${esc(c.hostname)}</dd><dt>Model</dt><dd>${esc(m.name)}</dd><dt>Serial</dt><dd class="mono">${c.serial}</dd><dt>Firmware</dt><dd>${esc(V().fw)}</dd><dt>Uptime</dt><dd>${ago(S.boot)}</dd><dt>Config</dt><dd>${c.saved ? '<span class="tag ok">saved</span>' : '<span class="tag warn">unsaved changes</span>'}</dd></dl></div>
      <div class="card"><h3 style="margin-bottom:10px">${sp.noun} status</h3>${kv(sp.status(c, m))}${actions ? `<div class="row" style="margin-top:12px">${actions}</div>` : ''}</div>
      ${deviceView()}
      <div class="card"><h3>Resources</h3><div class="row" style="justify-content:space-between;margin-top:8px"><span>CPU</span><b>${L(f.cpu)}%</b></div>${spark(f.cpu)}<div class="row" style="justify-content:space-between"><span>Memory</span><b>${L(f.mem)}%</b></div><div class="meter"><b style="width:${L(f.mem)}%"></b></div></div>
      ${sp.extra ? sp.extra(c) : ''}
      <div class="card"><h3 style="margin-bottom:10px">Recent events</h3>${tbl(['Time', 'Message'], S.logs.slice(0, 6).map(l => `<tr><td class="mono">${l.t.slice(11)}</td><td style="white-space:normal">${esc(l.msg)}</td></tr>`))}</div></div>`;
    },
    config() {
      const sp = SP(), c = S.cfg;
      return `<h2>${sp.cfgTitle}</h2><div class="toolbar"><button class="btn pri" data-act="ap-cfg">Edit settings</button></div><div class="card">${kv(sp.globals.map(f => [f.l, f.k.toLowerCase().includes('pass') ? '••••••••' : fmtF(f, c[f.k])]))}</div>`;
    },
    alerts() {
      const c = S.cfg;
      return `<h2>Alerts</h2><div class="toolbar"><button class="btn" data-act="ap-aclr">Clear alerts</button><span class="muted">${c.stats.alerts} total · ${c.stats.dropped} blocked</span></div>${tbl(['Time', 'SID', 'Rule', 'Source', 'Destination', 'Action'], c.alerts.map(a => `<tr><td class="mono">${a.t}</td><td>${a.sid}</td><td style="white-space:normal">${esc(a.msg)}</td><td class="mono">${a.src}</td><td class="mono">${a.dst}</td><td>${a.action}</td></tr>`), 'No alerts yet — they appear as traffic matches enabled rules')}`;
    },
    logs() { return `<h2>Event Log</h2><div class="toolbar"><button class="btn" data-act="lg-clr">Clear</button></div>${tbl(['Time', 'Type', 'Message'], S.logs.map(l => `<tr><td class="mono">${l.t}</td><td>${l.sub || l.type}</td><td style="white-space:normal">${esc(l.msg)}</td></tr>`), 'No events')}`; },
  };
  ['t1', 't2', 't3'].forEach((id, i) => {
    PG[id] = () => {
      const t = SP().tables[i], rows = S.cfg[t.coll] || [], ka = esc;
      return `<h2>${t.title}</h2>${t.noAdd ? '' : `<div class="toolbar"><button class="btn pri" data-act="ap-add" data-t="${i}">+ Add</button></div>`}${tbl([...t.cols.map(c => c[0]), ''], rows.map(r => `<tr data-id="${ka(r[t.key])}"><td>${t.cols.map((c, j) => (j ? '</td><td>' : '') + c[1](r)).join('')}</td><td>${t.noEdit ? '' : `<button class="btn sm" data-act="ap-edit" data-t="${i}" data-k="${ka(r[t.key])}">Edit</button> `}${t.noDel ? '' : `<button class="btn sm bad" data-act="ap-del" data-t="${i}" data-k="${ka(r[t.key])}">${t.delLabel || 'Delete'}</button>`}</td></tr>`), 'No entries')}`;
    };
  });
  function cfgForm() {
    const sp = SP(), c = S.cfg;
    openForm(sp.cfgTitle, formFields(sp.globals), Object.fromEntries(sp.globals.map(f => [f.k, c[f.k]])), v => {
      for (const f of sp.globals) { const e = validate(f, v[f.k]); if (e) return e; }
      sp.globals.forEach(f => { c[f.k] = coerce(f, v[f.k]); }); chg('Settings changed');
    });
  }
  function rowForm(ti, key) {
    const t = SP().tables[ti], c = S.cfg, rows = c[t.coll], cur = key === undefined ? null : rows.find(r => String(r[t.key]) === String(key));
    const fields = formFields(t.form).map((f, j) => Object.assign(f, cur && f.k === t.key ? { ro: true } : {}));
    const vals = cur ? Object.assign({}, cur) : Object.fromEntries(t.form.map(f => [f.k, f.d ?? '']));
    openForm(cur ? `Edit ${t.title.replace(/s$/, '')}` : `Add ${t.title.replace(/s$/, '')}`, fields, vals, v => {
      for (const f of t.form) { const e = validate(f, v[f.k]); if (e) return e; }
      if (t.check) { const e = t.check(v); if (e) return e; }
      if (!cur && rows.some(r => String(r[t.key]) === String(v[t.key]))) return `${t.key} ${v[t.key]} already exists`;
      const row = Object.fromEntries(t.form.map(f => [f.k, coerce(f, v[f.k])]));
      if (cur) Object.assign(cur, row); else rows.push(row); chg(`${t.title}: ${cur ? 'changed' : 'added'} ${row[t.key]}`);
    });
  }
  function onAct(a, d) {
    const sp = SP(), c = S.cfg;
    if (a === 'ap-cfg') cfgForm();
    else if (a === 'ap-add') rowForm(+d.t);
    else if (a === 'ap-edit') rowForm(+d.t, d.k);
    else if (a === 'ap-del') { const t = sp.tables[+d.t]; confirmDel(`${t.delLabel || 'Delete'} ${d.k}?`, () => { c[t.coll] = c[t.coll].filter(r => String(r[t.key]) !== String(d.k)); c.saved = false; addLog('event', 'config', `${t.title}: removed ${d.k}`); }); }
    else if (sp.act) { sp.act(a, c); save(); renderPage(); }
  }

  // ---------- command line ----------
  const lines = rows => rows.map(([k, v]) => `${String(k).padEnd(24)}: ${v}`).join('\n');
  function tableText(t) { const rows = S.cfg[t.coll] || []; return rows.length ? rows.map(r => t.form.length ? [...(t.form.some(f => f.k === t.key) ? [] : [`${t.key}=${r[t.key]}`]), ...t.form.map(f => `${f.k}=${/pass/i.test(f.k) ? '********' : fmtF(f, r[f.k])}`)].join(' ') : t.cols.map(([h, fn]) => `${h}=${String(fn(r)).replace(/<[^>]+>/g, '')}`).join(' ')).join('\n') : 'No entries'; }
  function exec(line) {
    const a = tokenize(line.trim()); if (!a.length) return ''; const c = S.cfg, sp = SP(), w = a[0].toLowerCase(), m = MODELS[S.model];
    if (['exit', 'logout', 'quit'].includes(w)) { authed = false; sessionStorage.removeItem('fwemu.auth'); render(); return ''; }
    if (w === 'help' || w === '?') return `Commands:\n  show status | config | interfaces | log | version${Object.keys(sp.show || {}).map(k => ' | ' + k).join('')}${sp.tables.map(t => ' | ' + t.name + 's').join('')}\n  set <setting> <value>      settings: ${sp.globals.map(f => f.k).join(', ')}\n${sp.tables.filter(t => !t.noAdd).map(t => `  add ${t.name} ${t.form.map(f => f.k + '=…').join(' ')}\n`).join('')}${sp.tables.filter(t => !t.noDel).map(t => `  del ${t.name} <${t.key}>\n`).join('')}  save | reboot | ping <ip> | exit`;
    if (w === 'ping' && sp.ping) return a[1] ? sp.ping(a[1], c) : 'usage: ping <ip>';
    if (w === 'ping') { if (!a[1]) return 'usage: ping <ip>'; if (ip2n(a[1]) === null) return 'ping: bad address'; return Array.from({ length: 4 }, (_, i) => `64 bytes from ${a[1]}: seq=${i} ttl=64 time=${rnd(1, 9)}.${rnd(0, 9)} ms`).join('\n'); }
    if (w === 'save' || w === 'write') { c.saved = true; save(); return 'Configuration saved.'; }
    if (w === 'reboot' || w === 'reload') { if (!confirm('Reboot the device?')) return ''; powerOn(S.model, true); doBoot(); return ''; }
    if (w === 'show') {
      const k = (a[1] || '').toLowerCase();
      if (k === 'status') return lines(sp.status(c, m)); if (k === 'version') return `${m.name}\n${V().fw}\nSerial ${c.serial}\nUptime ${ago(S.boot)}`;
      if (k === 'config') return lines(sp.globals.map(f => [f.k, f.k.toLowerCase().includes('pass') ? '********' : fmtF(f, c[f.k])]));
      if (k === 'interfaces') return c.interfaces.map(p => `${p.name.padEnd(10)} ${p.role.padEnd(8)} ${p.status === 'down' ? 'disabled' : p.link ? 'up' : 'no link'}`).join('\n');
      if (k === 'log') return S.logs.slice(0, 15).map(l => `${l.t.slice(5)} ${l.msg}`).join('\n');
      if (sp.show && sp.show[k]) return sp.show[k].call(sp, c);
      const t = sp.tables.find(x => k === x.name + 's' || k === x.name || k === x.coll); if (t) return tableText(t); return k ? `Unknown: show ${k}` : 'usage: show status|config|interfaces|log|version';
    }
    if (w === 'set') {
      const f = sp.globals.find(x => x.k.toLowerCase() === (a[1] || '').toLowerCase()); if (!f) return `Unknown setting "${a[1] || ''}". Settings: ${sp.globals.map(x => x.k).join(', ')}`;
      const v = a.slice(2).join(' '); if (!v) return `usage: set ${f.k} <value>`; const e = validate(f, f.t === 'toggle' ? v : v); if (e) return e; c[f.k] = coerce(f, f.t === 'toggle' ? /^(1|on|yes|true)$/i.test(v) : v); chg(`${f.k} set to ${f.k.toLowerCase().includes('pass') ? '********' : v}`); return 'OK';
    }
    if (w === 'add') {
      const t = sp.tables.find(x => x.name === (a[1] || '').toLowerCase() && !x.noAdd); if (!t) return `usage: add <${sp.tables.filter(x => !x.noAdd).map(x => x.name).join('|') || 'n/a'}> key=value …`;
      const kvs = {}; a.slice(2).forEach(p => { const i = p.indexOf('='); if (i > 0) kvs[p.slice(0, i)] = p.slice(i + 1); });
      const vals = {}; for (const f of t.form) { vals[f.k] = f.t === 'toggle' ? (kvs[f.k] === undefined ? f.d : /^(1|on|yes|true)$/i.test(kvs[f.k])) : (kvs[f.k] ?? f.d ?? ''); const e = validate(f, vals[f.k]); if (e) return e; }
      if (t.check) { const e = t.check(vals); if (e) return e; }
      if (c[t.coll].some(r => String(r[t.key]) === String(vals[t.key]))) return `${t.key} ${vals[t.key]} already exists`;
      c[t.coll].push(Object.fromEntries(t.form.map(f => [f.k, coerce(f, vals[f.k])]))); chg(`${t.title}: added ${vals[t.key]}`); return 'OK';
    }
    if (w === 'del' || w === 'delete') {
      const t = sp.tables.find(x => x.name === (a[1] || '').toLowerCase() && !x.noDel); if (!t) return 'usage: del <table> <key>'; const n = c[t.coll].length; c[t.coll] = c[t.coll].filter(r => String(r[t.key]) !== String(a[2])); if (c[t.coll].length === n) return `${a[2] || ''}: not found`; chg(`${t.title}: removed ${a[2]}`); return 'OK';
    }
    if (sp.cli) { const r = sp.cli(a, c); if (r !== undefined) { save(); return r; } }
    return `Unknown command: ${a[0]}. Type "help".`;
  }

  // ---------- registration ----------
  const DEF = { zones: false, allow: 'permit', deny: 'deny', ruleWord: 'entries', polTitle: '', routes: 'Routing', users: 'Accounts', settings: 'System', mode: 'Appliance', anyAddr: 'any', anySvc: 'any', builtinSvc: [], sslOpts: [], logOpts: [], logsTitle: 'Event Log',
    noFlow: true, onAct, onTick() { const sp = SP(); if (S.cfg && sp && sp.tick) sp.tick(S.cfg); }, short: n => n, portGroup: i => ({ tapnet: 'NETWORK', wan: 'WAN', lan: 'LAN', uplink: 'UPLINK', mon: 'MONITOR', mgmt: 'MGMT', radio: 'RADIO' }[i.role] || 'PORTS'), portLabel: n => n.slice(0, 5).toUpperCase(), after: { logs() { } } };
  const PAL = (face, acc) => () => ({ face, face2: face, top: face, text: '#f4f6f8', sub: '#b5bec7', acc, ear: face });
  function pl(str) { const names = [], roles = {}; str.split(/\s+/).forEach(t => { const [n, r] = t.split(':'); names.push(n); roles[n] = r || 'lan'; }); return { names, roles }; }
  function reg(key, dtype, o) {
    const sp = TYPES[dtype], vd = Object.assign({}, DEF, o, { dtype, category: o.category || dtype });
    const tabs = sp.tables.map((t, i) => [t.id, '☰', t.title]);
    vd.nav = [['Monitor', [['dashboard', '◧', 'Dashboard'], ...(sp.alerts ? [['alerts', '⚠', 'Alerts']] : []), ['logs', '▤', 'Event Log']]], ['Configure', [['config', '⚙', sp.cfgTitle], ...tabs]], ['System', [['settings', '⚒', 'System'], ['users', '☺', 'Accounts'], ['cli', '>_', 'CLI Console']]]];
    vd.titles = Object.assign({ dashboard: 'Dashboard', config: sp.cfgTitle, ...(sp.alerts ? { alerts: 'Alerts' } : {}), logs: 'Event Log', settings: 'System', users: 'Accounts', cli: 'CLI Console' }, Object.fromEntries(sp.tables.map(t => [t.id, t.title])));
    vd.pages = PG; vd.defaultConfig = defaultApConfig;
    vd.models = Object.fromEntries(o.list.map(([id, name, cls, ports, x]) => { const p = pl(ports); return [id, Object.assign({ name, cls, ports: p.names, roles: p.roles, wan: p.names.filter(n => p.roles[n] === 'wan' || p.roles[n] === 'uplink'), fw: '', ips: '', vpn: '', sess: '', cpu: 1, ram: 1, specs: [] }, x)]; }));
    vd.bootLines = m => [`${o.label} ${m.name} — booting`, ...sp.boot, 'Loading configuration ............ OK', 'System ready. Login required.'];
    vd.cli = { prompt: () => o.prompt ? o.prompt() : `${S.cfg.hostname}${vd.ps || '#'} `, exec: line => line.trim() === 'clear' ? ($('#tout').textContent = '', '') : exec(line), banner: () => `${MODELS[S.model].name}\n${vd.fw}\n${sp.noun} console — type "help" for commands.\n`, reset() { }, help: () => exec('help') };
    vd.homeSpecs = m => m.specs;
    registerVendor(key, vd);
  }
  const base = { pass: 'admin', defaultLogin: 'admin / admin' };

  // modems
  reg('huawei-modem', 'modem', Object.assign({ label: 'Huawei ONT', fw: 'V5R020C10 (ONT firmware, emulated)', defHost: 'HG-ONT', serial: () => '48575443' + rnd(10000000, 99999999), palette: PAL('#2a2d31', '#cf0a2c'), list: [
    ['MD-HG8010H', 'HG8010H GPON ONT', 'Desktop', 'PON:wan LAN1:lan', { line: 'GPON', down: 2488, up: 1244, specs: [['Access', 'GPON'], ['Down / Up', '2.5 / 1.2 Gbps'], ['LAN ports', '1 × GbE'], ['Wi-Fi', 'No']] }],
    ['MD-HG8145V5', 'HG8145V5 GPON ONT', 'Desktop', 'PON:wan LAN1:lan LAN2:lan LAN3:lan LAN4:lan', { line: 'GPON', down: 2488, up: 1244, specs: [['Access', 'GPON'], ['Down / Up', '2.5 / 1.2 Gbps'], ['LAN ports', '4 × GbE'], ['Wi-Fi', 'Wi-Fi 5']] }],
  ] }, base));
  reg('tplink-modem', 'modem', Object.assign({ label: 'TP-Link', fw: '1.0.0 Build 20230511 (DSL modem, emulated)', defHost: 'TD-Modem', serial: () => '22' + rnd(10000000, 99999999), palette: PAL('#1c2024', '#4acbd6'), list: [
    ['MD-TD8817', 'TD-8817 ADSL2+ Modem', 'Desktop', 'DSL:wan LAN1:lan', { line: 'ADSL2+', down: 24, up: 1.2, specs: [['Access', 'ADSL2+'], ['Down / Up', '24 / 1.2 Mbps'], ['LAN ports', '1 × 10/100'], ['Wi-Fi', 'No']] }],
    ['MD-TDW9970', 'TD-W9970 VDSL2 Modem Router', 'Desktop', 'DSL:wan LAN1:lan LAN2:lan LAN3:lan LAN4:lan', { line: 'VDSL2', down: 100, up: 40, specs: [['Access', 'VDSL2/ADSL2+'], ['Down / Up', '100 / 40 Mbps'], ['LAN ports', '4 × GbE'], ['Wi-Fi', 'N300']] }],
  ] }, base));
  reg('arris-modem', 'modem', Object.assign({ label: 'ARRIS', fw: 'D31-AB-1.0.2 (DOCSIS firmware, emulated)', defHost: 'SB-Modem', serial: () => rnd(100000, 999999) + 'ZB' + rnd(100000, 999999), palette: PAL('#17191c', '#00a3e0'), list: [
    ['MD-SB6190', 'SURFboard SB6190', 'Desktop', 'COAX:wan LAN1:lan', { line: 'DOCSIS 3.0', down: 1400, up: 262, specs: [['Access', 'DOCSIS 3.0 (32×8)'], ['Down / Up', '1.4 Gbps / 262 Mbps'], ['LAN ports', '1 × GbE'], ['Wi-Fi', 'No']] }],
    ['MD-SB8200', 'SURFboard SB8200', 'Desktop', 'COAX:wan LAN1:lan LAN2:lan', { line: 'DOCSIS 3.1', down: 2000, up: 1000, specs: [['Access', 'DOCSIS 3.1'], ['Down / Up', '2 / 1 Gbps'], ['LAN ports', '2 × GbE'], ['Wi-Fi', 'No']] }],
  ] }, base));
  // bridges
  reg('ubnt-bridge', 'bridge', Object.assign({ label: 'Ubiquiti', fw: 'airOS 8.7.11 (emulated)', defHost: 'NanoBridge', serial: () => '24A43C' + rnd(100000, 999999), palette: PAL('#4a5560', '#0559c9'), list: [
    ['BR-NS5ACL', 'NanoStation 5AC Loco', 'Desktop', 'Radio:radio LAN:lan', { specs: [['Type', 'Wireless bridge'], ['Band', '5 GHz'], ['Throughput', '450+ Mbps'], ['Ports', '1 × GbE']] }],
    ['BR-LBE5AC', 'LiteBeam 5AC Gen2', 'Desktop', 'Radio:radio LAN:lan', { specs: [['Type', 'PtP bridge'], ['Band', '5 GHz'], ['Throughput', '450+ Mbps'], ['Ports', '1 × GbE']] }],
  ] }, base, { pass: 'ubnt', defaultLogin: 'admin / ubnt' }));
  reg('mikrotik-bridge', 'bridge', Object.assign({ label: 'MikroTik', fw: 'RouterOS 7.13 (emulated)', defHost: 'MikroTik', serial: () => 'HE' + rnd(100000000, 999999999), palette: PAL('#2b2f35', '#4d8bf5'), list: [
    ['BR-HAPLITE', 'hAP lite (bridge mode)', 'Desktop', 'ether1:lan ether2:lan ether3:lan ether4:lan', { specs: [['Type', 'L2 bridge'], ['Ports', '4 × 10/100'], ['Wi-Fi', '2.4 GHz'], ['CPU', 'MIPS 650 MHz']] }],
    ['BR-CAPAC', 'cAP ac (bridge mode)', 'Desktop', 'ether1:lan ether2:lan wlan1:radio wlan2:radio', { specs: [['Type', 'L2 bridge / AP'], ['Ports', '2 × GbE'], ['Wi-Fi', 'Dual-band ac'], ['CPU', 'ARM 4-core']] }],
  ] }, base, { pass: '', defaultLogin: 'admin / (blank)' }));
  // gateways
  reg('zyxel-gw', 'gateway', Object.assign({ label: 'Zyxel', fw: 'V5.50 (gateway firmware, emulated)', defHost: 'Zyxel-GW', serial: () => 'S' + rnd(10, 99) + 'F' + rnd(1000000, 9999999), palette: PAL('#202428', '#00a1e0'), list: [
    ['GW-VMG3625', 'VMG3625-T50B VDSL Gateway', 'Desktop', 'WAN:wan LAN1:lan LAN2:lan LAN3:lan LAN4:lan', { specs: [['Type', 'Residential gateway'], ['WAN', 'VDSL2 / Ethernet'], ['LAN', '4 × GbE'], ['Wi-Fi', 'Wi-Fi 5']] }],
    ['GW-EMG3525', 'EMG3525-T50B Gateway', 'Desktop', 'WAN:wan LAN1:lan LAN2:lan LAN3:lan LAN4:lan', { specs: [['Type', 'Residential gateway'], ['WAN', 'Ethernet'], ['LAN', '4 × GbE'], ['Wi-Fi', 'Wi-Fi 5']] }],
  ] }, base, { pass: '1234', defaultLogin: 'admin / 1234' }));
  reg('grandstream-gw', 'gateway', Object.assign({ label: 'Grandstream', fw: '1.0.43.8 (VoIP gateway, emulated)', defHost: 'GS-GW', serial: () => '00:0B:82:' + hex2().toUpperCase() + hex2().toUpperCase(), palette: PAL('#1b1e22', '#f26522'), list: [
    ['GW-HT802', 'HT802 VoIP Gateway (2 FXS)', 'Desktop', 'WAN:wan LAN:lan', { specs: [['Type', 'VoIP / ATA gateway'], ['Voice', '2 × FXS'], ['Ethernet', '2 × GbE'], ['Wi-Fi', 'No']] }],
    ['GW-GXW4104', 'GXW4104 FXO Gateway (4 FXO)', '1U Rack', 'WAN:wan LAN:lan', { specs: [['Type', 'FXO gateway'], ['Voice', '4 × FXO'], ['Ethernet', '2 × GbE'], ['Wi-Fi', 'No']] }],
  ] }, base));
  // repeaters
  reg('tplink-rep', 'repeater', Object.assign({ label: 'TP-Link', fw: '1.0.2 Build 20230301 (extender, emulated)', defHost: 'RE-Extender', serial: () => '22' + rnd(10000000, 99999999), palette: PAL('#3a3f46', '#4acbd6'), list: [
    ['RP-RE200', 'RE200 AC750 Range Extender', 'Desktop', 'Radio:radio LAN:lan', { rate: 433, specs: [['Standard', '802.11ac dual-band'], ['Speed', '750 Mbps'], ['Ethernet', '1 × 10/100'], ['Mode', 'Extender / AP']] }],
    ['RP-RE605X', 'RE605X AX1800 Range Extender', 'Desktop', 'Radio:radio LAN:lan', { rate: 1201, specs: [['Standard', 'Wi-Fi 6'], ['Speed', '1800 Mbps'], ['Ethernet', '1 × GbE'], ['Mode', 'Extender / AP']] }],
  ] }, base));
  reg('netgear-rep', 'repeater', Object.assign({ label: 'Netgear', fw: 'V1.0.4.26 (extender, emulated)', defHost: 'EX-Extender', serial: () => '4' + rnd(10, 99) + 'G' + rnd(1000000, 9999999), palette: PAL('#26292e', '#6e34c9'), list: [
    ['RP-EX3700', 'EX3700 AC750 WiFi Extender', 'Desktop', 'Radio:radio LAN:lan', { rate: 433, specs: [['Standard', '802.11ac dual-band'], ['Speed', '750 Mbps'], ['Ethernet', '1 × 10/100'], ['Mode', 'Extender / AP']] }],
    ['RP-EX6120', 'EX6120 AC1200 WiFi Extender', 'Desktop', 'Radio:radio LAN:lan', { rate: 867, specs: [['Standard', '802.11ac dual-band'], ['Speed', '1200 Mbps'], ['Ethernet', '1 × GbE'], ['Mode', 'Extender / AP']] }],
  ] }, base, { pass: 'password', defaultLogin: 'admin / password' }));
  // hubs
  const hubRow = n => [['Type', 'Repeating hub'], ['Ports', `${n} × 10/100`], ['Duplex', 'Half'], ['Management', 'None']];
  reg('netgear-hub', 'hub', Object.assign({ label: 'Netgear', fw: 'Unmanaged hub (emulated)', defHost: 'Hub', serial: () => 'HB' + rnd(1000000, 9999999), palette: PAL('#2a2d31', '#6e34c9'), list: [
    ['HB-EN108', 'EN108 8-port Ethernet Hub', 'Desktop', 'P1 P2 P3 P4 P5 P6 P7 P8', { specs: hubRow(8) }],
    ['HB-EN116', 'EN116 16-port Ethernet Hub', '1U Rack', 'P1 P2 P3 P4 P5 P6 P7 P8 P9 P10 P11 P12 P13 P14 P15 P16', { specs: hubRow(16) }],
  ] }, base));
  reg('dlink-hub', 'hub', Object.assign({ label: 'D-Link', fw: 'Unmanaged hub (emulated)', defHost: 'Hub', serial: () => 'DH' + rnd(1000000, 9999999), palette: PAL('#3a4047', '#00a1e4'), list: [
    ['HB-DE809', 'DE-809TX 8-port Hub', 'Desktop', 'P1 P2 P3 P4 P5 P6 P7 P8', { specs: hubRow(8) }],
    ['HB-DE824', 'DE-824TP 24-port Hub', '1U Rack', Array.from({ length: 24 }, (_, i) => 'P' + (i + 1)).join(' '), { specs: hubRow(24) }],
  ] }, base));
  // load balancers
  const lbRow = (t, c) => [['Type', t], ['Throughput', c], ['Algorithms', 'RR, LC, hash, weighted'], ['Health checks', 'TCP / HTTP']];
  reg('f5-lb', 'loadbalancer', Object.assign({ label: 'F5', fw: 'BIG-IP 17.1.1 (emulated)', defHost: 'bigip1', ps: '(tmos)#', serial: () => 'f5-' + hex2() + hex2() + '-' + hex2() + hex2(), palette: PAL('#1d2733', '#e4002b'), list: [
    ['LB-F5-I2600', 'BIG-IP i2600', '1U Rack', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:wan 1.4:wan', { specs: lbRow('Hardware ADC', '20 Gbps L4 / 10 Gbps L7') }],
    ['LB-F5-VE', 'BIG-IP VE (virtual)', 'Virtual Machine', 'MGMT:mgmt 1.1:lan 1.2:wan', { specs: lbRow('Virtual ADC', 'Host dependent') }],
  ] }, base, { pass: 'admin', defaultLogin: 'admin / admin' }));
  reg('kemp-lb', 'loadbalancer', Object.assign({ label: 'Kemp', fw: 'LoadMaster 7.2.60 (emulated)', defHost: 'lm-x15', serial: () => 'KM' + rnd(10000000, 99999999), palette: PAL('#14202e', '#00b5e2'), list: [
    ['LB-KEMP-X15', 'LoadMaster LM-X15', '1U Rack', 'eth0:wan eth1:lan', { specs: lbRow('Hardware ADC', '4 Gbps L7') }],
    ['LB-KEMP-X40', 'LoadMaster LM-X40', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', '10 Gbps L7') }],
  ] }, base, { pass: 'kemp', defaultLogin: 'bal / kemp' }));
  reg('haproxy-lb', 'loadbalancer', Object.assign({ label: 'HAProxy', fw: 'HAProxy 2.8.5 (emulated)', defHost: 'haproxy1', serial: () => 'N/A', palette: PAL('#1a2b3a', '#1f9bd7'), list: [
    ['LB-HAPROXY', 'HAProxy (virtual)', 'Virtual Machine', 'eth0:wan eth1:lan', { specs: lbRow('Software LB', 'Host dependent') }],
  ] }, base));
  // IDS / IPS
  const idsRow = (t, c) => [['Type', t], ['Inspection', c], ['Interfaces', 'Monitor / inline'], ['Rules', 'ET Open / vendor']];
  reg('suricata-ids', 'ids', Object.assign({ label: 'Suricata', fw: 'Suricata 7.0.2 (emulated)', defHost: 'suricata', serial: () => 'N/A', palette: PAL('#1d2b22', '#e8590c'), list: [
    ['ID-SURI-VM', 'Suricata Sensor (virtual)', 'Virtual Machine', 'mgmt0:mgmt mon0:mon', { specs: idsRow('Network IDS', 'Host dependent') }],
    ['ID-SURI-INL', 'Suricata Inline (IPS)', 'Virtual Machine', 'mgmt0:mgmt in0:lan out0:lan', { ipsMode: true, specs: idsRow('Inline IPS', 'Host dependent') }],
  ] }, base));
  reg('snort-ids', 'ids', Object.assign({ label: 'Snort', fw: 'Snort 3.1.78.0 (emulated)', defHost: 'snort', serial: () => 'N/A', palette: PAL('#2a2f45', '#f59f00'), list: [
    ['ID-SNORT-VM', 'Snort 3 Sensor (virtual)', 'Virtual Machine', 'mgmt0:mgmt mon0:mon', { specs: idsRow('Network IDS', 'Host dependent') }],
    ['ID-SNORT-INL', 'Snort 3 Inline (IPS)', 'Virtual Machine', 'mgmt0:mgmt in0:lan out0:lan', { ipsMode: true, specs: idsRow('Inline IPS', 'Host dependent') }],
  ] }, base));
  reg('tp-ips', 'ids', Object.assign({ label: 'TippingPoint', fw: 'TOS 6.3.1 (emulated)', defHost: 'tippingpoint', serial: () => '3' + rnd(100000000, 999999999), palette: PAL('#22262b', '#0a8f4e'), list: [
    ['ID-TP-TX1600', 'TippingPoint TX-1600 IPS', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '1.6 Gbps') }],
    ['ID-TP-TX7100', 'TippingPoint TX-7100 IPS', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan 3A:lan 3B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '7.1 Gbps') }],
  ] }, base));

  // routers
  const rtRow = (t, thr, ports) => [['Type', t], ['Ports', ports], ['Throughput', thr], ['Routing', 'Static, OSPF']];
  const stripAlpha = n => n.replace(/^[A-Za-z]+-?/, '');
  reg('cisco-rt', 'router', Object.assign({ label: 'Cisco', fw: 'Cisco IOS XE 17.9.4a (router, emulated)', defHost: 'Router', serial: () => 'FGL' + rnd(2200, 2499) + 'L' + rnd(100, 999), portLabel: stripAlpha, palette: PAL('#3d4a56', '#049fd9'), list: [
    ['RT-C1111', 'ISR 1111-4P', 'Desktop', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/1/0:lan Gi0/1/1:lan Gi0/1/2:lan Gi0/1/3:lan', { specs: rtRow('Branch router', '300 Mbps', '1 WAN + 4 LAN') }],
    ['RT-C4331', 'ISR 4331', '1U Rack', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan', { specs: rtRow('Branch router', '100–300 Mbps', '3 × GbE') }],
    ['RT-ASR1001X', 'ASR 1001-X', '1U Rack', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan', { specs: rtRow('Aggregation router', '2.5–20 Gbps', '4 × GbE + modules') }],
  ] }, base, { pass: 'cisco', defaultLogin: 'admin / cisco' }));
  reg('juniper-rt', 'router', Object.assign({ label: 'Juniper', fw: 'Junos 23.2R1.13 (emulated)', defHost: 'junos', prompt: () => `${S.cfg.admin.user}@${S.cfg.hostname}> `, serial: () => 'JN' + rnd(10000000, 99999999), portLabel: stripAlpha, palette: PAL('#2f3b34', '#84b135'), list: [
    ['RT-MX204', 'MX204 Router', '1U Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { specs: rtRow('Edge router', '400 Gbps', '4 × 10G (emulated)') }],
    ['RT-VMX', 'vMX (virtual)', 'Virtual Machine', 'ge-0/0/0:wan ge-0/0/1:lan ge-0/0/2:lan', { specs: rtRow('Virtual router', 'Host dependent', '3 × vNIC') }],
  ] }, base, { pass: 'juniper123', defaultLogin: 'admin / juniper123' }));
  reg('mikrotik-rt', 'router', Object.assign({ label: 'MikroTik', fw: 'RouterOS 7.13 (emulated)', defHost: 'MikroTik', prompt: () => `[admin@${S.cfg.hostname}] > `, serial: () => 'HE' + rnd(100000000, 999999999), portLabel: n => n.replace(/^ether/, '').slice(0, 5), palette: PAL('#2b2f35', '#4d8bf5'), list: [
    ['RT-HEX', 'hEX (RB750Gr3)', 'Desktop', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan', { specs: rtRow('SOHO router', '1 Gbps', '5 × GbE') }],
    ['RT-CCR2004', 'CCR2004-16G-2S+', '1U Rack', 'ether1:wan ether2:lan ether3:lan ether4:lan sfp1:lan', { specs: rtRow('Carrier-class router', '25 Gbps', '16 × GbE + 2 SFP+') }],
  ] }, base, { pass: '', defaultLogin: 'admin / (blank)' }));
  reg('tplink-rt', 'router', Object.assign({ label: 'TP-Link Omada', fw: '2.1.0 Build 20230712 (router, emulated)', defHost: 'ER-Router', serial: () => '22' + rnd(10000000, 99999999), palette: PAL('#1c2024', '#4acbd6'), list: [
    ['RT-ER605', 'ER605 Multi-WAN VPN Router', 'Desktop', 'WAN:wan LAN1:lan LAN2:lan LAN3:lan', { specs: rtRow('Multi-WAN router', '900 Mbps', '1 WAN + 3 LAN/WAN') }],
    ['RT-ER7206', 'ER7206 Multi-WAN VPN Router', '1U Rack', 'WAN1:wan WAN2:wan LAN1:lan LAN2:lan LAN3:lan LAN4:lan', { specs: rtRow('Multi-WAN router', '1 Gbps', '6 × GbE') }],
  ] }, base));
  reg('ubnt-rt', 'router', Object.assign({ label: 'Ubiquiti EdgeRouter', fw: 'EdgeOS v2.0.9 (emulated)', defHost: 'ubnt', prompt: () => `admin@${S.cfg.hostname}:~$ `, serial: () => 'FC' + rnd(1000000, 9999999), portLabel: n => n.replace(/^eth/, ''), palette: PAL('#3a4048', '#0559c9'), list: [
    ['RT-ERX', 'EdgeRouter X (ER-X)', 'Desktop', 'eth0:wan eth1:lan eth2:lan eth3:lan eth4:lan', { specs: rtRow('SOHO router', '1 Gbps', '5 × GbE') }],
    ['RT-ER4', 'EdgeRouter 4 (ER-4)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: rtRow('Branch router', '3.4 Gbps', '3 × GbE + SFP') }],
  ] }, base, { pass: 'ubnt', defaultLogin: 'ubnt / ubnt' }));
  // wireless
  const wlRow = (t, std, ports) => [['Type', t], ['Standard', std], ['Ports', ports], ['Mode', 'Standalone / managed']];
  reg('cisco-wl', 'wireless', Object.assign({ label: 'Cisco', fw: 'IOS XE 17.9.4 (wireless, emulated)', defHost: 'AP-Cisco', serial: () => 'FJC' + rnd(2200, 2499) + 'Q' + rnd(100, 999), palette: PAL('#3d4a56', '#049fd9'), list: [
    ['WL-C9115AXI', 'Catalyst 9115AXI Access Point', 'Desktop', 'Radio2G:radio Radio5G:radio LAN:lan', { radios: ['2.4 GHz', '5 GHz'], specs: wlRow('Access point', 'Wi-Fi 6 (802.11ax)', '1 × 2.5G mGig') }],
    ['WL-C9800L', 'Catalyst 9800-L Wireless Controller', '1U Rack', 'MGMT:mgmt Gi1:lan Gi2:lan Gi3:lan', { ctrl: true, radios: [], specs: [['Type', 'Wireless controller'], ['Capacity', '250 APs / 5000 clients'], ['Ports', '4 × GbE'], ['Mode', 'Controller']] }],
  ] }, base, { pass: 'cisco', defaultLogin: 'admin / cisco' }));
  reg('aruba-wl', 'wireless', Object.assign({ label: 'Aruba (HPE Networking)', fw: 'ArubaOS 8.10.0.7 (emulated)', defHost: 'AP-Aruba', serial: () => 'CN' + rnd(10, 99) + 'KK' + rnd(10000, 99999), palette: PAL('#2b3137', '#01a982'), list: [
    ['WL-AP515', 'AP-515 Instant Access Point', 'Desktop', 'Radio2G:radio Radio5G:radio E0:lan', { radios: ['2.4 GHz', '5 GHz'], specs: wlRow('Access point', 'Wi-Fi 6 (802.11ax)', '1 × 2.5G + 1 × GbE') }],
    ['WL-AP635', 'AP-635 Tri-band Access Point', 'Desktop', 'Radio2G:radio Radio5G:radio Radio6G:radio E0:lan', { radios: ['2.4 GHz', '5 GHz', '6 GHz'], specs: wlRow('Access point', 'Wi-Fi 6E', '1 × 5G smart rate') }],
    ['WL-7005', '7005 Mobility Controller', '1U Rack', 'MGMT:mgmt GE0:lan GE1:lan GE2:lan GE3:lan', { ctrl: true, radios: [], specs: [['Type', 'Mobility controller'], ['Capacity', '16 APs / 2000 clients'], ['Ports', '4 × GbE'], ['Mode', 'Controller']] }],
  ] }, base, { pass: 'aruba', defaultLogin: 'admin / aruba' }));
  reg('unifi-wl', 'wireless', Object.assign({ label: 'Ubiquiti UniFi', fw: 'UniFi OS 4.0.6 (emulated)', defHost: 'UAP', serial: () => '78' + hex2().toUpperCase() + hex2().toUpperCase() + rnd(1000, 9999), palette: PAL('#3a4048', '#0559c9'), list: [
    ['WL-U6LITE', 'UniFi 6 Lite (U6-Lite)', 'Desktop', 'Radio2G:radio Radio5G:radio LAN:lan', { radios: ['2.4 GHz', '5 GHz'], specs: wlRow('Access point', 'Wi-Fi 6', '1 × GbE PoE') }],
    ['WL-U6PRO', 'UniFi 6 Pro (U6-Pro)', 'Desktop', 'Radio2G:radio Radio5G:radio LAN:lan', { radios: ['2.4 GHz', '5 GHz'], specs: wlRow('Access point', 'Wi-Fi 6', '1 × GbE PoE') }],
  ] }, base, { pass: 'ubnt', defaultLogin: 'ubnt / ubnt' }));
  reg('omada-wl', 'wireless', Object.assign({ label: 'TP-Link Omada', fw: '5.13.30 (Omada, emulated)', defHost: 'EAP', serial: () => '22' + rnd(10000000, 99999999), palette: PAL('#1c2024', '#4acbd6'), list: [
    ['WL-EAP610', 'EAP610 AX1800 Access Point', 'Desktop', 'Radio2G:radio Radio5G:radio LAN:lan', { radios: ['2.4 GHz', '5 GHz'], specs: wlRow('Access point', 'Wi-Fi 6', '1 × GbE PoE') }],
    ['WL-EAP670', 'EAP670 AX5400 Access Point', 'Desktop', 'Radio2G:radio Radio5G:radio LAN:lan', { radios: ['2.4 GHz', '5 GHz'], specs: wlRow('Access point', 'Wi-Fi 6', '1 × 2.5G PoE') }],
    ['WL-OC200', 'OC200 Omada Cloud Controller', 'Desktop', 'LAN:lan', { ctrl: true, radios: [], specs: [['Type', 'Hardware controller'], ['Capacity', '100 APs'], ['Ports', '1 × 10/100'], ['Mode', 'Controller']] }],
  ] }, base));

  // WAPs (standalone access points; reuse the wireless engine)
  const wapRow = (std, ports) => [['Type', 'Standalone WAP'], ['Standard', std], ['Ports', ports], ['Mode', 'Standalone']];
  reg('cisco-wap', 'wireless', Object.assign({ category: 'wap', label: 'Cisco Business', fw: '10.4.1.0 (WAP firmware, emulated)', defHost: 'WAP-Cisco', serial: () => 'FOC' + rnd(2200, 2499) + 'W' + rnd(100, 999), palette: PAL('#3d4a56', '#049fd9'), list: [
    ['WP-WAP150', 'WAP150 Wireless-AC/N Dual Radio', 'Desktop', 'Radio2G:radio Radio5G:radio LAN:lan', { radios: ['2.4 GHz', '5 GHz'], specs: wapRow('Wi-Fi 5', '1 × GbE PoE') }],
    ['WP-CBW150AX', 'CBW150AX Wi-Fi 6 Access Point', 'Desktop', 'Radio2G:radio Radio5G:radio LAN:lan', { radios: ['2.4 GHz', '5 GHz'], specs: wapRow('Wi-Fi 6', '1 × 2.5G PoE') }],
  ] }, base, { pass: 'cisco', defaultLogin: 'cisco / cisco' }));
  reg('netgear-wap', 'wireless', Object.assign({ category: 'wap', label: 'Netgear', fw: '1.1.0.14 (WAP firmware, emulated)', defHost: 'WAP-Netgear', serial: () => '4' + rnd(10, 99) + 'W' + rnd(1000000, 9999999), palette: PAL('#26292e', '#6e34c9'), list: [
    ['WP-WAC104', 'WAC104 Dual-Band WiFi 5 WAP', 'Desktop', 'Radio2G:radio Radio5G:radio LAN:lan', { radios: ['2.4 GHz', '5 GHz'], specs: wapRow('Wi-Fi 5', '1 × GbE PoE') }],
    ['WP-WAX218', 'WAX218 Tri-band Wi-Fi 6 WAP', 'Desktop', 'Radio2G:radio Radio5G:radio LAN:lan', { radios: ['2.4 GHz', '5 GHz'], specs: wapRow('Wi-Fi 6', '1 × 2.5G PoE+') }],
  ] }, base, { pass: 'password', defaultLogin: 'admin / password' }));
  reg('dlink-wap', 'wireless', Object.assign({ category: 'wap', label: 'D-Link', fw: '1.20 (WAP firmware, emulated)', defHost: 'WAP-DLink', serial: () => 'R' + rnd(1, 9) + 'W' + rnd(1000000, 9999999), palette: PAL('#3a4047', '#00a1e4'), list: [
    ['WP-DAP2610', 'DAP-2610 AC1300 WAP', 'Desktop', 'Radio2G:radio Radio5G:radio LAN:lan', { radios: ['2.4 GHz', '5 GHz'], specs: wapRow('Wi-Fi 5', '1 × GbE PoE') }],
    ['WP-DAPX2850', 'DAP-X2850 AX3600 WAP', 'Desktop', 'Radio2G:radio Radio5G:radio LAN:lan', { radios: ['2.4 GHz', '5 GHz'], specs: wapRow('Wi-Fi 6', '1 × 2.5G PoE') }],
  ] }, base, { pass: '', defaultLogin: 'admin / (blank)' }));
  reg('ruckus-wap', 'wireless', Object.assign({ category: 'wap', label: 'Ruckus', fw: '6.1.2.0 (WAP firmware, emulated)', defHost: 'WAP-Ruckus', serial: () => rnd(100000000000, 999999999999).toString(), palette: PAL('#2a2d31', '#f58220'), list: [
    ['WP-R350', 'R350 Wi-Fi 6 Indoor WAP', 'Desktop', 'Radio2G:radio Radio5G:radio LAN:lan', { radios: ['2.4 GHz', '5 GHz'], specs: wapRow('Wi-Fi 6', '1 × GbE PoE') }],
    ['WP-R650', 'R650 Wi-Fi 6 Indoor WAP', 'Desktop', 'Radio2G:radio Radio5G:radio LAN:lan', { radios: ['2.4 GHz', '5 GHz'], specs: wapRow('Wi-Fi 6', '1 × 2.5G PoE+') }],
  ] }, base, { pass: 'super', defaultLogin: 'super / sp-admin' }));
  // TAPs
  const tapRow = (t, sp, mon) => [['Type', t], ['Speed', sp], ['Monitor ports', mon], ['Fail-safe', 'Bypass on power loss']];
  reg('gigamon-tap', 'tap', Object.assign({ label: 'Gigamon', fw: 'TAP firmware 2.1 (emulated)', defHost: 'gtap', serial: () => 'GT' + rnd(1000000, 9999999), palette: PAL('#1f2d3a', '#00a3e0'), list: [
    ['TP-GT-1GCU', 'G-TAP A Series 1G Copper', '1U Rack', 'NetA:tapnet NetB:tapnet MonA:mon MonB:mon', { specs: tapRow('Copper TAP', '10/100/1000', '2 × RJ45') }],
    ['TP-GT-10GFI', 'G-TAP A Series 10G Fibre', '1U Rack', 'NetA:tapnet NetB:tapnet MonA:mon MonB:mon', { fiber: true, specs: tapRow('Fibre TAP', '10G', '2 × SFP+') }],
  ] }, base));
  reg('garland-tap', 'tap', Object.assign({ label: 'Garland', fw: 'TAP firmware 1.4 (emulated)', defHost: 'garland-tap', serial: () => 'GL' + rnd(1000000, 9999999), palette: PAL('#2b2f35', '#e03131'), list: [
    ['TP-GL-1GAGG', 'Aggregator TAP 1G Copper', 'Desktop', 'NetA:tapnet NetB:tapnet Mon:mon', { specs: tapRow('Aggregating TAP', '10/100/1000', '1 × RJ45') }],
    ['TP-GL-10GREG', 'Regeneration TAP 10G Fibre', '1U Rack', 'NetA:tapnet NetB:tapnet MonA:mon MonB:mon', { fiber: true, specs: tapRow('Regeneration TAP', '10G', '2 × SFP+') }],
  ] }, base));
  reg('keysight-tap', 'tap', Object.assign({ label: 'Keysight (Ixia)', fw: 'Flex Tap 3.0 (emulated)', defHost: 'flextap', serial: () => 'IX' + rnd(1000000, 9999999), palette: PAL('#1d2733', '#ee0000'), list: [
    ['TP-KS-FLEX1G', 'Flex Tap 1G Copper', '1U Rack', 'NetA:tapnet NetB:tapnet MonA:mon MonB:mon', { specs: tapRow('Copper TAP', '10/100/1000', '2 × RJ45') }],
    ['TP-KS-FLEX10G', 'Flex Tap 10G Fibre', '1U Rack', 'NetA:tapnet NetB:tapnet MonA:mon MonB:mon', { fiber: true, specs: tapRow('Fibre TAP', '10G', '2 × SFP+') }],
  ] }, base));

  // Access points (cloud-managed / enterprise / outdoor; reuse the wireless engine)
  const apRow = (t, std, ports) => [['Type', t], ['Standard', std], ['Ports', ports], ['Mode', 'Cloud / controller or standalone']];
  const R2 = ['2.4 GHz', '5 GHz'];
  reg('meraki-ap', 'wireless', Object.assign({ category: 'ap', label: 'Cisco Meraki', fw: 'MR 30.7 (cloud-managed, emulated)', defHost: 'MR-AP', serial: () => 'Q2' + hex2().toUpperCase() + '-' + hex2().toUpperCase() + hex2().toUpperCase() + '-' + hex2().toUpperCase() + hex2().toUpperCase(), palette: PAL('#2f3a42', '#6abf4b'), list: [
    ['AP-MR36', 'MR36 Wi-Fi 6 Indoor AP', 'Desktop', 'Radio2G:radio Radio5G:radio LAN:lan', { radios: R2, specs: apRow('Indoor AP', 'Wi-Fi 6', '1 × 2.5G PoE') }],
    ['AP-MR46', 'MR46 Wi-Fi 6 Indoor AP', 'Desktop', 'Radio2G:radio Radio5G:radio LAN:lan', { radios: R2, specs: apRow('Indoor AP', 'Wi-Fi 6', '1 × 2.5G PoE') }],
    ['AP-MR76', 'MR76 Wi-Fi 6 Outdoor AP', 'Desktop', 'Radio2G:radio Radio5G:radio LAN:lan', { radios: R2, specs: apRow('Outdoor AP (IP67)', 'Wi-Fi 6', '1 × 2.5G PoE') }],
  ] }, base, { pass: 'meraki', defaultLogin: 'admin / meraki' }));
  reg('mist-ap', 'wireless', Object.assign({ category: 'ap', label: 'Juniper Mist', fw: 'Mist AP 0.14 (cloud-managed, emulated)', defHost: 'mist-ap', serial: () => 'A' + rnd(10000000000, 99999999999), palette: PAL('#25303a', '#00c389'), list: [
    ['AP-MIST-AP34', 'AP34 Wi-Fi 6 Indoor AP', 'Desktop', 'Radio2G:radio Radio5G:radio LAN:lan', { radios: R2, specs: apRow('Indoor AP', 'Wi-Fi 6', '1 × 2.5G PoE') }],
    ['AP-MIST-AP45', 'AP45 Wi-Fi 6E Indoor AP', 'Desktop', 'Radio2G:radio Radio5G:radio Radio6G:radio LAN:lan', { radios: ['2.4 GHz', '5 GHz', '6 GHz'], specs: apRow('Indoor AP', 'Wi-Fi 6E', '1 × 5G PoE') }],
  ] }, base, { pass: 'mist', defaultLogin: 'admin / mist' }));
  reg('huawei-ap', 'wireless', Object.assign({ category: 'ap', label: 'Huawei AirEngine', fw: 'V200R021C10 (AP firmware, emulated)', defHost: 'AP-Huawei', serial: () => '21' + rnd(100000000, 999999999) + 'AP', palette: PAL('#2a2d31', '#cf0a2c'), list: [
    ['AP-AE5761', 'AirEngine 5761-11 Wi-Fi 6 AP', 'Desktop', 'Radio2G:radio Radio5G:radio GE0:lan', { radios: R2, specs: apRow('Indoor AP', 'Wi-Fi 6', '1 × GbE PoE') }],
    ['AP-AE6760', 'AirEngine 6760-X1 Wi-Fi 6 AP', 'Desktop', 'Radio2G:radio Radio5G:radio GE0:lan', { radios: R2, specs: apRow('Indoor AP', 'Wi-Fi 6', '1 × 5G PoE') }],
  ] }, base, { pass: 'admin@huawei.com', defaultLogin: 'admin / admin@huawei.com' }));
  reg('ruijie-ap', 'wireless', Object.assign({ category: 'ap', label: 'Ruijie Reyee', fw: 'AP_3.0(1)B11P5 (emulated)', defHost: 'Ruijie-AP', serial: () => 'G1' + rnd(10, 99) + 'A' + rnd(100000, 999999), palette: PAL('#2f3a46', '#e60012'), list: [
    ['AP-RAP2260', 'RG-RAP2260 Wi-Fi 6 Ceiling AP', 'Desktop', 'Radio2G:radio Radio5G:radio LAN:lan', { radios: R2, specs: apRow('Ceiling AP', 'Wi-Fi 6', '1 × GbE PoE') }],
    ['AP-AP820', 'RG-AP820-L(V3) Wi-Fi 5 AP', 'Desktop', 'Radio2G:radio Radio5G:radio LAN:lan', { radios: R2, specs: apRow('Indoor AP', 'Wi-Fi 5', '1 × GbE PoE') }],
  ] }, base));
  reg('fortiap', 'wireless', Object.assign({ category: 'ap', label: 'Fortinet FortiAP', fw: 'FortiAP-OS 7.2.3 (emulated)', defHost: 'FortiAP', serial: () => 'FP' + rnd(100, 999) + 'F' + rnd(10000000, 99999999), palette: PAL('#1f2326', '#da291c'), list: [
    ['AP-FAP231F', 'FortiAP 231F Wi-Fi 6 AP', 'Desktop', 'Radio2G:radio Radio5G:radio LAN:lan', { radios: R2, specs: apRow('Indoor AP', 'Wi-Fi 6', '1 × 2.5G PoE') }],
    ['AP-FAP431F', 'FortiAP 431F Wi-Fi 6 AP', 'Desktop', 'Radio2G:radio Radio5G:radio LAN:lan', { radios: R2, specs: apRow('Indoor AP', 'Wi-Fi 6', '1 × 2.5G PoE') }],
    ['AP-FAP234G', 'FortiAP 234G Outdoor AP', 'Desktop', 'Radio2G:radio Radio5G:radio LAN:lan', { radios: R2, specs: apRow('Outdoor AP', 'Wi-Fi 6', '1 × 2.5G PoE') }],
  ] }, base, { pass: '', defaultLogin: 'admin / (blank)' }));
})();
