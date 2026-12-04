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
    // the account that really works is the one the login banner advertises: "user / password"; "(blank)" and "(...)" notes mean an empty password
    function loginOf(vd) { const [u, ...r] = String(vd.defaultLogin || 'admin / admin').split(' / '), pw = (r.join(' / ') || '').trim(); return { user: u.trim() || 'admin', pass: /^\(/.test(pw) ? '' : pw }; }
    const c = { hostname: vd.defHost, serial: vd.serial(), timezone: 'UTC', dns1: '1.1.1.1', dns2: '8.8.8.8', idle: 600, admin: loginOf(vd), enablePass: '', interfaces: ifaces, users: [{ name: loginOf(vd).user, group: 'administrator', status: 'enable' }], policies: [], addresses: [], services: [], routes: [], vpn: [], saved: true };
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
      const c = S.cfg, sp = SP();
      if (sp.alertPage) return `<h2>${sp.alertPage.title}</h2><div class="toolbar"><button class="btn" data-act="${sp.actions[sp.actions.length - 1][0]}">${sp.actions[sp.actions.length - 1][1]}</button></div>${tbl(sp.alertPage.head, c.alerts.map(sp.alertPage.row), sp.alertPage.empty)}`;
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

  // ---------- physical-security & building types: IP camera, access control, biometric, BMS ----------
  const tag = (ok, t) => `<span class="tag ${ok ? 'ok' : 'bad'}">${t}</span>`;
  const evTable = (head, rows, empty) => tbl(head, rows, empty);
  TYPES.camera = {
    noun: 'IP camera', cfgTitle: 'Video Settings', alertPage: { title: 'Motion events', head: ['Time', 'Event', 'Level', 'Clip'], row: a => `<tr><td class="mono">${a.t}</td><td>${esc(a.msg)}</td><td>${a.lvl}</td><td>${a.clip ? 'saved' : '-'}</td></tr>`, empty: 'No motion events yet' }, alerts: true, boot: ['Initializing image sensor ........ OK', 'Starting video encoder ........... OK', 'Starting ONVIF / RTSP services ... OK'],
    globals: [sel('resolution', 'Main stream resolution', ['1280x720', '1920x1080', '2560x1440', '3840x2160'], '1920x1080'), sel('codec', 'Video codec', ['H.264', 'H.265', 'MJPEG'], 'H.265'), txt('fps', 'Frame rate (fps)', '25', { num: [1, 60] }), txt('bitrate', 'Bitrate (kbps)', '4096', { num: [256, 32768] }), sel('night', 'Day / night mode', ['auto', 'day', 'night (IR on)'], 'auto'), sel('motion', 'Motion detection', ['enable', 'disable'], 'enable'), txt('sens', 'Motion sensitivity (1-100)', '60', { num: [1, 100] }), sel('onvif', 'ONVIF', ['enable', 'disable'], 'enable'), txt('rtspPort', 'RTSP port', '554', { num: [1, 65535] }), sel('rec', 'Recording', ['motion', 'continuous', 'off'], 'motion'), txt('nvr', 'NVR / VMS address', '192.168.1.50', { ip: true })],
    tables: [
      { id: 't1', name: 'stream', title: 'Streams', coll: 'streams', key: 'name', cols: [['Stream', r => esc(r.name)], ['Resolution', r => r.res], ['Codec', r => r.codec], ['Bitrate', r => r.kbps + ' kbps'], ['RTSP URL', r => `<span class="mono">${esc(r.url)}</span>`]], form: [txt('name', 'Name', '', { req: true, re: /^[\w.-]{1,24}$/ }), sel('res', 'Resolution', ['640x360', '1280x720', '1920x1080', '3840x2160'], '640x360'), sel('codec', 'Codec', ['H.264', 'H.265', 'MJPEG'], 'H.264'), txt('kbps', 'Bitrate (kbps)', '1024', { num: [64, 32768] }), txt('url', 'RTSP path', '/stream2', { req: true })], seed: () => [{ name: 'main', res: '1920x1080', codec: 'H.265', kbps: 4096, url: '/stream1' }, { name: 'sub', res: '640x360', codec: 'H.264', kbps: 512, url: '/stream2' }] },
      { id: 't2', name: 'zone', title: 'Motion Zones', coll: 'zones', key: 'name', cols: [['Zone', r => esc(r.name)], ['Area', r => r.area], ['Sensitivity', r => r.sens], ['Enabled', r => r.on ? 'yes' : 'no']], form: [txt('name', 'Zone name', '', { req: true, re: /^[\w .-]{1,24}$/ }), txt('area', 'Area (% of frame)', '50', { num: [1, 100] }), txt('sens', 'Sensitivity', '60', { num: [1, 100] }), { k: 'on', l: 'Enabled', t: 'toggle', d: true }], seed: () => [{ name: 'Entrance', area: 40, sens: 70, on: true }, { name: 'Parking', area: 55, sens: 50, on: true }] },
    ],
    init(c) { c.alerts = []; c.stat = { motion: 0, recs: 0, kbps: +c.bitrate, since: Date.now() }; },
    status(c) { const rec = c.rec !== 'off'; return [['Stream', `${c.resolution} @ ${c.fps} fps ${c.codec}`], ['Live bitrate', `${c.stat.kbps} kbps`], ['Day / night', c.night], ['Motion detection', c.motion === 'enable' ? `on (${c.stat.motion} events)` : 'off'], ['Recording', rec ? `${c.rec} · ${c.stat.recs} clips to ${c.nvr}` : 'off'], ['ONVIF / RTSP', c.onvif === 'enable' ? `on · rtsp://${c.mgmtIp || 'camera'}:${c.rtspPort}` : 'ONVIF off'], ['Uptime', Math.floor((Date.now() - c.stat.since) / 1000) + ' s']]; },
    tick(c) { c.stat.kbps = clamp(c.stat.kbps + rnd(-180, 180), Math.round(+c.bitrate * .5), Math.round(+c.bitrate * 1.3)); if (c.motion !== 'enable' || Math.random() > .15) return; const z = c.zones.filter(x => x.on); if (!z.length) return; const zn = pick(z), a = { t: ts(), msg: `Motion in zone "${zn.name}"`, lvl: rnd(20, 99), clip: c.rec !== 'off' }; c.alerts.unshift(a); if (c.alerts.length > 100) c.alerts.length = 100; c.stat.motion++; if (a.clip) c.stat.recs++; addLog('event', 'motion', `${a.msg} (level ${a.lvl})`); },
    extra(c) { return `<div class="card"><h3 style="margin-bottom:10px">Live view</h3><div style="height:120px;border-radius:8px;background:linear-gradient(135deg,#1c2733,#0d141c);display:flex;align-items:center;justify-content:center;color:#7a8a99;font-size:13px">● REC ${c.rec !== 'off' ? '' : '(off)'} · ${c.resolution} · ${c.codec} · ${c.night.split(' ')[0]}</div></div><div class="card"><h3 style="margin-bottom:10px">Recent motion events</h3>${evTable(['Time', 'Event', 'Level', 'Clip'], c.alerts.slice(0, 6).map(a => `<tr><td class="mono">${a.t.slice(11)}</td><td>${esc(a.msg)}</td><td>${a.lvl}</td><td>${a.clip ? 'saved' : '-'}</td></tr>`), 'No motion events yet')}</div>`; },
    show: { events: c => c.alerts.slice(0, 20).map(a => `${a.t}  ${a.msg}  level ${a.lvl}`).join('\n') || 'No events', streams: c => c.streams.map(s => `${s.name.padEnd(8)}${s.res.padEnd(11)}${s.codec.padEnd(7)}${s.kbps} kbps  rtsp://host:${c.rtspPort}${s.url}`).join('\n') },
    actions: [['ap-snap', 'Take snapshot'], ['ap-aclr', 'Clear events']],
    act(a, c) { if (a === 'ap-snap') addLog('event', 'video', `Snapshot saved (${c.resolution})`); if (a === 'ap-aclr') { c.alerts = []; c.stat.motion = 0; c.stat.recs = 0; addLog('event', 'video', 'Event history cleared'); } },
    cli(a, c) { const k = a[0].toLowerCase(); if (k === 'snapshot') { this.act('ap-snap', c); return `Snapshot saved (${c.resolution}).`; } if (k === 'clear') { this.act('ap-aclr', c); return 'Events cleared.'; } },
  };
  TYPES.acs = {
    noun: 'Access controller', cfgTitle: 'Controller Settings', alertPage: { title: 'Door events', head: ['Time', 'Door', 'Cardholder', 'Card', 'Result'], row: a => `<tr><td class="mono">${a.t}</td><td>${esc(a.door)}</td><td>${esc(a.who)}</td><td class="mono">${esc(a.card)}</td><td>${tag(a.ok, a.res)}</td></tr>`, empty: 'No door events yet' }, alerts: true, boot: ['Initializing reader bus ............ OK', 'Loading cardholder database ...... OK', 'Starting door supervision ........ OK'],
    globals: [sel('mode', 'Operating mode', ['online (server)', 'standalone'], 'online (server)'), sel('reader', 'Reader protocol', ['OSDP v2 (encrypted)', 'Wiegand 26-bit', 'Wiegand 34-bit'], 'OSDP v2 (encrypted)'), sel('lock', 'Lock failure mode', ['fail-secure', 'fail-safe'], 'fail-secure'), txt('openTime', 'Door unlock time (s)', '5', { num: [1, 600] }), txt('heldTime', 'Door-held-open alarm (s)', '30', { num: [5, 3600] }), sel('apb', 'Anti-passback', ['disable', 'soft', 'hard'], 'disable'), sel('fire', 'Fire alarm input', ['unlock all doors', 'ignore'], 'unlock all doors'), txt('server', 'Access server address', '192.168.1.60', { ip: true }), sel('tls', 'Server link encryption', ['TLS 1.2', 'TLS 1.3', 'none'], 'TLS 1.3')],
    tables: [
      { id: 't1', name: 'door', title: 'Doors', coll: 'doors', key: 'name', cols: [['Door', r => esc(r.name)], ['Reader', r => r.rdr], ['Schedule', r => esc(r.sched)], ['Lock', r => tag(r.locked, r.locked ? 'locked' : 'unlocked')]], form: [txt('name', 'Door name', '', { req: true, re: /^[\w .-]{1,24}$/ }), sel('rdr', 'Reader', ['Entry', 'Exit', 'Entry + Exit'], 'Entry'), txt('sched', 'Schedule', 'Office hours', { req: true }), { k: 'locked', l: 'Locked', t: 'toggle', d: true }], seed: () => [{ name: 'Main entrance', rdr: 'Entry + Exit', sched: 'Office hours', locked: true }, { name: 'Server room', rdr: 'Entry', sched: 'IT staff 24x7', locked: true }, { name: 'Warehouse', rdr: 'Entry', sched: 'Shift workers', locked: true }] },
      { id: 't2', name: 'holder', title: 'Cardholders', coll: 'holders', key: 'card', cols: [['Name', r => esc(r.name)], ['Card / PIN ID', r => `<span class="mono">${esc(r.card)}</span>`], ['Access group', r => esc(r.grp)], ['Enabled', r => r.on ? 'yes' : 'no']], form: [txt('name', 'Name', '', { req: true }), txt('card', 'Card number', '', { req: true, re: /^\d{4,10}$/, hint: '4-10 digits' }), txt('grp', 'Access group', 'Staff', { req: true }), { k: 'on', l: 'Enabled', t: 'toggle', d: true }], seed: () => [{ name: 'A. Morgan', card: '104522', grp: 'Staff', on: true }, { name: 'R. Patel', card: '104523', grp: 'IT staff', on: true }, { name: 'J. Lee (left company)', card: '104530', grp: 'Staff', on: false }] },
    ],
    init(c) { c.alerts = []; c.stat = { granted: 0, denied: 0 }; },
    status(c) { const lk = c.doors.filter(d => d.locked).length; return [['Mode', c.mode], ['Reader protocol', c.reader], ['Doors locked', `${lk} / ${c.doors.length}`], ['Cardholders active', `${c.holders.filter(h => h.on).length} / ${c.holders.length}`], ['Access granted', c.stat.granted], ['Access denied', c.stat.denied], ['Anti-passback', c.apb], ['Server link', c.mode.startsWith('online') ? `${c.server} (${c.tls})` : 'standalone']]; },
    tick(c) { if (Math.random() > .3 || !c.doors.length) return; const d = pick(c.doors), h = Math.random() < .12 ? { name: 'Unknown card', card: String(rnd(900000, 999999)), on: false, unk: true } : pick(c.holders); const ok = h.on && !h.unk && (h.grp !== 'Staff' || d.name !== 'Server room'); const why = ok ? 'granted' : h.unk ? 'denied: unknown card' : !h.on ? 'denied: card disabled' : 'denied: no access to this door'; const a = { t: ts(), door: d.name, who: h.name, card: h.card, res: why, ok }; c.alerts.unshift(a); if (c.alerts.length > 200) c.alerts.length = 200; ok ? c.stat.granted++ : c.stat.denied++; addLog('event', 'access', `${d.name}: ${h.name} (${h.card}) ${why}`); },
    extra(c) { return `<div class="card"><h3 style="margin-bottom:10px">Recent door events</h3>${evTable(['Time', 'Door', 'Cardholder', 'Result'], c.alerts.slice(0, 7).map(a => `<tr><td class="mono">${a.t.slice(11)}</td><td>${esc(a.door)}</td><td>${esc(a.who)}</td><td>${tag(a.ok, a.res)}</td></tr>`), 'No door events yet')}</div>`; },
    show: { events: c => c.alerts.slice(0, 20).map(a => `${a.t}  ${a.door.padEnd(16)}${a.who.padEnd(24)}${a.res}`).join('\n') || 'No events', doors: c => c.doors.map(d => `${d.name.padEnd(18)}${d.rdr.padEnd(14)}${d.locked ? 'locked' : 'UNLOCKED'}`).join('\n') },
    actions: [['ap-unlock', 'Unlock all doors (test)'], ['ap-lockall', 'Lock all doors'], ['ap-aclr', 'Clear events']],
    act(a, c) { if (a === 'ap-unlock' || a === 'ap-lockall') { const u = a === 'ap-unlock'; c.doors.forEach(d => d.locked = !u); addLog('event', 'access', u ? 'All doors unlocked (operator)' : 'All doors locked (operator)'); } if (a === 'ap-aclr') { c.alerts = []; c.stat = { granted: 0, denied: 0 }; addLog('event', 'access', 'Event history cleared'); } },
    cli(a, c) { const k = a[0].toLowerCase(); if (k === 'unlock' && a[1]) { const d = c.doors.find(x => x.name.toLowerCase().startsWith(a.slice(1).join(' ').toLowerCase())); if (!d) return 'No such door.'; d.locked = false; addLog('event', 'access', `${d.name} unlocked (CLI)`); return `${d.name} unlocked for ${c.openTime}s.`; } if (k === 'lock' && a[1]) { const d = c.doors.find(x => x.name.toLowerCase().startsWith(a.slice(1).join(' ').toLowerCase())); if (!d) return 'No such door.'; d.locked = true; return `${d.name} locked.`; } if (k === 'clear') { this.act('ap-aclr', c); return 'Events cleared.'; } },
  };
  TYPES.bio = {
    noun: 'Biometric terminal', cfgTitle: 'Biometric Settings', alertPage: { title: 'Verification events', head: ['Time', 'User', 'Score', 'Result'], row: a => `<tr><td class="mono">${a.t}</td><td>${esc(a.who)}</td><td>${a.score}</td><td>${tag(a.ok, a.res)}</td></tr>`, empty: 'No verifications yet' }, alerts: true, boot: ['Initializing sensor ............... OK', 'Loading template database ........ OK', 'Starting matching engine ......... OK'],
    globals: [sel('mode', 'Verification mode', ['1:N identification', '1:1 (card + biometric)', 'PIN + biometric'], '1:N identification'), txt('thr', 'Match threshold (1-100)', '60', { num: [1, 100] }), sel('liveness', 'Liveness / anti-spoof', ['enable', 'disable'], 'enable'), txt('tries', 'Failed attempts before lockout', '5', { num: [1, 20] }), txt('lockSec', 'Lockout time (s)', '60', { num: [5, 3600] }), sel('enc', 'Template encryption', ['AES-256', 'none'], 'AES-256'), sel('out', 'Output to controller', ['OSDP', 'Wiegand 26', 'TCP/IP'], 'OSDP'), sel('tamper', 'Tamper alarm', ['enable', 'disable'], 'enable'), txt('server', 'Management server', '192.168.1.60', { ip: true })],
    tables: [{ id: 't1', name: 'user', title: 'Enrolled Users', coll: 'users', key: 'uid', cols: [['User ID', r => r.uid], ['Name', r => esc(r.name)], ['Templates', r => r.tpl], ['Role', r => r.role], ['Enabled', r => r.on ? 'yes' : 'no']], form: [txt('uid', 'User ID', '', { num: [1, 99999] }), txt('name', 'Name', '', { req: true }), txt('tpl', 'Templates enrolled', '2', { num: [1, 10] }), sel('role', 'Role', ['user', 'admin'], 'user'), { k: 'on', l: 'Enabled', t: 'toggle', d: true }], seed: () => [{ uid: 1, name: 'A. Morgan', tpl: 2, role: 'admin', on: true }, { uid: 2, name: 'R. Patel', tpl: 3, role: 'user', on: true }, { uid: 3, name: 'S. Kim', tpl: 2, role: 'user', on: true }, { uid: 4, name: 'Contractor', tpl: 1, role: 'user', on: false }] }],
    init(c, m) { c.alerts = []; c.stat = { ok: 0, fail: 0, spoof: 0, lock: 0, tries: 0 }; c.mod = m.mod || 'Fingerprint'; },
    status(c) { const n = c.stat.ok + c.stat.fail, far = n ? (c.stat.fail / n * 100).toFixed(1) : '0.0'; return [['Modality', c.mod], ['Mode', c.mode], ['Match threshold', c.thr], ['Liveness', c.liveness], ['Matches', c.stat.ok], ['Rejected', `${c.stat.fail} (${far}%)`], ['Spoof attempts', c.stat.spoof], ['Templates stored', c.users.reduce((s, u) => s + (+u.tpl || 0), 0) + ' (' + c.enc + ')']]; },
    tick(c) { if (Math.random() > .3) return; const u = pick(c.users), spoof = c.liveness === 'enable' && Math.random() < .05; const score = spoof ? rnd(5, 30) : rnd(35, 99); const ok = !spoof && u.on && score >= +c.thr; const res = spoof ? 'rejected: liveness failed' : !u.on ? 'rejected: user disabled' : ok ? 'match' : 'rejected: low score'; const a = { t: ts(), who: u.name, score, res, ok }; c.alerts.unshift(a); if (c.alerts.length > 200) c.alerts.length = 200; spoof ? c.stat.spoof++ : 0; ok ? c.stat.ok++ : c.stat.fail++; addLog('event', 'bio', `${u.name} score ${score} ${res}`); },
    extra(c) { return `<div class="card"><h3 style="margin-bottom:10px">Recent verifications</h3>${evTable(['Time', 'User', 'Score', 'Result'], c.alerts.slice(0, 7).map(a => `<tr><td class="mono">${a.t.slice(11)}</td><td>${esc(a.who)}</td><td>${a.score}</td><td>${tag(a.ok, a.res)}</td></tr>`), 'No verifications yet')}</div>`; },
    show: { events: c => c.alerts.slice(0, 20).map(a => `${a.t}  ${a.who.padEnd(16)}score ${String(a.score).padEnd(4)}${a.res}`).join('\n') || 'No events' },
    actions: [['ap-aclr', 'Clear events']],
    act(a, c) { if (a === 'ap-aclr') { c.alerts = []; c.stat = { ok: 0, fail: 0, spoof: 0, lock: 0, tries: 0 }; addLog('event', 'bio', 'Event history cleared'); } },
    cli(a, c) { if (a[0].toLowerCase() === 'clear') { this.act('ap-aclr', c); return 'Events cleared.'; } },
  };
  TYPES.bms = {
    noun: 'BMS controller', cfgTitle: 'BMS Settings', alertPage: { title: 'Alarms', head: ['Time', 'Alarm'], row: a => `<tr><td class="mono">${a.t}</td><td>${esc(a.msg)}</td></tr>`, empty: 'No alarms' }, alerts: true, boot: ['Initializing field bus ............. OK', 'Starting BACnet / Modbus stack ... OK', 'Loading control sequences ........ OK'],
    globals: [sel('proto', 'Building protocol', ['BACnet/IP', 'Modbus TCP', 'BACnet/IP + Modbus TCP'], 'BACnet/IP'), txt('devId', 'BACnet device instance', '1001', { num: [0, 4194302] }), txt('bport', 'BACnet UDP port', '47808', { num: [1, 65535] }), txt('poll', 'Polling interval (s)', '5', { num: [1, 3600] }), txt('trend', 'Trend log interval (s)', '60', { num: [5, 86400] }), txt('setpoint', 'Zone temperature setpoint (°C)', '22', { num: [10, 35] }), sel('mode', 'HVAC mode', ['auto', 'heat', 'cool', 'off'], 'auto'), sel('bbmd', 'BBMD (BACnet broadcast)', ['disable', 'enable'], 'disable'), txt('mail', 'Alarm e-mail', 'facilities@example.com', { req: true })],
    tables: [
      { id: 't1', name: 'point', title: 'Points', coll: 'points', key: 'name', cols: [['Point', r => esc(r.name)], ['Object', r => r.obj], ['Value', r => `<b>${r.val}</b> ${r.unit}`], ['Alarm limits', r => r.lo + ' … ' + r.hi], ['State', r => tag(r.val >= r.lo && r.val <= r.hi, r.val >= r.lo && r.val <= r.hi ? 'normal' : 'ALARM')]], form: [txt('name', 'Point name', '', { req: true, re: /^[\w .-]{1,28}$/ }), sel('obj', 'Object type', ['AI', 'AV', 'BI', 'BO', 'AO'], 'AI'), txt('val', 'Present value', '0', { num: [-1000, 100000] }), txt('unit', 'Unit', '°C'), txt('lo', 'Low limit', '0', { num: [-1000, 100000] }), txt('hi', 'High limit', '100', { num: [-1000, 100000] })], seed: () => [{ name: 'Zone-1 temperature', obj: 'AI:1', val: 22, unit: '°C', lo: 18, hi: 26 }, { name: 'Supply air temperature', obj: 'AI:2', val: 14, unit: '°C', lo: 10, hi: 18 }, { name: 'Room humidity', obj: 'AI:3', val: 45, unit: '%RH', lo: 30, hi: 60 }, { name: 'CO2 level', obj: 'AI:4', val: 650, unit: 'ppm', lo: 400, hi: 1000 }, { name: 'AHU-1 fan speed', obj: 'AO:1', val: 60, unit: '%', lo: 0, hi: 100 }, { name: 'Chilled water supply', obj: 'AI:5', val: 7, unit: '°C', lo: 5, hi: 10 }, { name: 'Main electric power', obj: 'AI:6', val: 84, unit: 'kW', lo: 0, hi: 150 }] },
      { id: 't2', name: 'sched', title: 'Schedules', coll: 'scheds', key: 'name', cols: [['Schedule', r => esc(r.name)], ['Days', r => r.days], ['On', r => r.on], ['Off', r => r.off], ['Target', r => esc(r.target)]], form: [txt('name', 'Name', '', { req: true }), txt('days', 'Days', 'Mon-Fri', { req: true }), txt('on', 'On time', '07:00', { re: /^\d\d:\d\d$/, hint: 'HH:MM' }), txt('off', 'Off time', '19:00', { re: /^\d\d:\d\d$/, hint: 'HH:MM' }), txt('target', 'Target', 'AHU-1', { req: true })], seed: () => [{ name: 'Office HVAC', days: 'Mon-Fri', on: '06:30', off: '19:00', target: 'AHU-1' }, { name: 'Lighting', days: 'Mon-Sun', on: '07:00', off: '22:00', target: 'Lighting group A' }] },
    ],
    init(c) { c.alerts = []; c.stat = { alarms: 0 }; },
    status(c) { const bad = c.points.filter(p => p.val < p.lo || p.val > p.hi).length, z = c.points.find(p => /^Zone-1/.test(p.name)); return [['Protocol', c.proto], ['Device instance', c.devId], ['Points online', c.points.length], ['Points in alarm', bad], ['HVAC mode', c.mode], ['Zone temp / setpoint', `${z ? z.val : '-'} °C / ${c.setpoint} °C`], ['Schedules', c.scheds.length], ['Alarms raised', c.stat.alarms]]; },
    tick(c) { c.points.forEach(p => { const tgt = /^Zone-1/.test(p.name) ? (c.mode === 'off' ? 27 : +c.setpoint) : null; const step = Math.max(1, Math.round((p.hi - p.lo) / 40)); if (tgt !== null) p.val = Math.round((p.val + Math.sign(tgt - p.val) * .3 + rnd(-2, 2) / 10) * 10) / 10; else if (p.obj.startsWith('AI')) p.val = Math.round((p.val + rnd(-step, step) / 3) * 10) / 10; if (Math.random() < .01 && p.obj.startsWith('AI')) p.val = p.hi + step; if (p.val > p.hi + step * 3 || p.val < p.lo - step * 3) p.val = Math.round((p.lo + p.hi) / 2); const bad = p.val < p.lo || p.val > p.hi; if (bad && !p.al) { p.al = true; c.stat.alarms++; c.alerts.unshift({ t: ts(), msg: `${p.name} out of range (${p.val} ${p.unit})` }); addLog('event', 'alarm', `${p.name} out of range: ${p.val} ${p.unit}; e-mail to ${c.mail}`); } if (!bad) p.al = false; }); if (c.alerts.length > 100) c.alerts.length = 100; },
    extra(c) { return `<div class="card"><h3 style="margin-bottom:10px">Live points</h3>${evTable(['Point', 'Value', 'State'], c.points.map(p => { const ok = p.val >= p.lo && p.val <= p.hi; return `<tr><td>${esc(p.name)}</td><td><b>${p.val}</b> ${p.unit}</td><td>${tag(ok, ok ? 'normal' : 'ALARM')}</td></tr>`; }))}</div><div class="card"><h3 style="margin-bottom:10px">Recent alarms</h3>${evTable(['Time', 'Alarm'], c.alerts.slice(0, 5).map(a => `<tr><td class="mono">${a.t.slice(11)}</td><td>${esc(a.msg)}</td></tr>`), 'No alarms')}</div>`; },
    show: { points: c => c.points.map(p => `${p.obj.padEnd(7)}${p.name.padEnd(28)}${String(p.val).padStart(7)} ${p.unit}`).join('\n'), alarms: c => c.alerts.slice(0, 20).map(a => `${a.t}  ${a.msg}`).join('\n') || 'No alarms' },
    actions: [['ap-ack', 'Acknowledge alarms']],
    act(a, c) { if (a === 'ap-ack') { c.alerts = []; c.stat.alarms = 0; addLog('event', 'alarm', 'Alarms acknowledged'); } },
    cli(a, c) { if (a[0].toLowerCase() === 'ack') { this.act('ap-ack', c); return 'Alarms acknowledged.'; } if (a[0].toLowerCase() === 'write' && a.length >= 3) { const p = c.points.find(x => x.name.toLowerCase().includes(a[1].toLowerCase())); if (!p) return 'No such point.'; p.val = +a[2]; return `${p.name} = ${p.val} ${p.unit}`; } },
  };

  TYPES.nvr = {
    noun: 'NVR', cfgTitle: 'Recorder Settings', alerts: true, boot: ['Initializing storage controller .... OK', 'Mounting disk array ............... OK', 'Starting recording service ........ OK'],
    alertPage: { title: 'Recorder events', head: ['Time', 'Event'], row: a => `<tr><td class="mono">${a.t}</td><td>${esc(a.msg)}</td></tr>`, empty: 'No events yet' },
    globals: [sel('rec', 'Recording mode', ['continuous', 'motion', 'schedule'], 'continuous'), txt('keep', 'Retention (days)', '30', { num: [1, 365] }), sel('over', 'Overwrite when full', ['enable', 'disable'], 'enable'), sel('raid', 'Disk array', ['none', 'RAID 1', 'RAID 5', 'RAID 6'], 'none'), txt('ntp', 'NTP server', 'pool.ntp.org', { req: true }), sel('onvif', 'ONVIF camera discovery', ['enable', 'disable'], 'enable'), txt('camNet', 'Camera network', '192.168.1.0/24', { req: true })],
    tables: [
      { id: 't1', name: 'channel', title: 'Channels', coll: 'chans', key: 'ch', cols: [['Ch', r => r.ch], ['Camera', r => esc(r.name)], ['Address', r => `<span class="mono">${r.ip}</span>`], ['Stream', r => r.stream], ['State', r => tag(r.on, r.on ? 'recording' : 'offline')]], form: [txt('ch', 'Channel', '', { num: [1, 128] }), txt('name', 'Camera name', '', { req: true }), txt('ip', 'Camera IP', '', { ip: true }), sel('stream', 'Stream', ['main', 'sub'], 'main'), { k: 'on', l: 'Enabled', t: 'toggle', d: true }], seed: () => [1, 2, 3, 4].map(i => ({ ch: i, name: 'Camera ' + i, ip: '192.168.1.' + (100 + i), stream: 'main', on: true })) },
      { id: 't2', name: 'disk', title: 'Disks', coll: 'disks', key: 'bay', noAdd: true, noDel: true, cols: [['Bay', r => r.bay], ['Size', r => r.size + ' TB'], ['Used', r => r.used + ' %'], ['State', r => tag(r.state === 'OK', r.state)]], form: [], seed: () => [] },
    ],
    init(c, m) { c.alerts = []; c.disks = Array.from({ length: m.bays || 2 }, (_, i) => ({ bay: i + 1, size: m.hdd || 4, used: rnd(8, 40), state: 'OK' })); c.stat = { frames: 0 }; },
    status(c, m) { const on = c.chans.filter(x => x.on).length, used = c.disks.length ? Math.round(c.disks.reduce((s, d) => s + d.used, 0) / c.disks.length) : 0, cap = c.disks.reduce((s, d) => s + d.size, 0); return [['Channels', `${on} recording / ${c.chans.length} configured (max ${m.ch || '?'})`], ['Recording mode', c.rec], ['Storage', `${cap} TB raw · ${c.raid} · ${used}% used`], ['Retention target', c.keep + ' days'], ['Overwrite', c.over], ['ONVIF discovery', c.onvif], ['Camera network', c.camNet]]; },
    tick(c) { c.disks.forEach(d => { if (d.state === 'OK' && Math.random() < .3) d.used = Math.min(100, d.used + (Math.random() < .5 ? 1 : 0)); if (d.used >= 100 && c.over === 'enable') d.used = 60; }); if (Math.random() < .05) { const x = pick(c.chans); if (x) { x.on = !x.on; c.alerts.unshift({ t: ts(), msg: `Channel ${x.ch} (${x.name}) ${x.on ? 'back online' : 'lost video signal'}` }); addLog('event', 'recorder', c.alerts[0].msg); } } if (c.alerts.length > 100) c.alerts.length = 100; },
    extra(c) { return `<div class="card"><h3 style="margin-bottom:10px">Storage</h3>${tbl(['Bay', 'Size', 'Used', 'State'], c.disks.map(d => `<tr><td>${d.bay}</td><td>${d.size} TB</td><td><div style="height:8px;border-radius:5px;background:var(--line);width:140px"><div style="height:8px;border-radius:5px;background:${d.used > 85 ? '#ef4444' : '#22c55e'};width:${d.used}%"></div></div></td><td>${d.state}</td></tr>`))}</div>`; },
    show: { channels: c => c.chans.map(x => `${String(x.ch).padEnd(4)}${x.name.padEnd(20)}${x.ip.padEnd(16)}${x.on ? 'recording' : 'offline'}`).join('\n') || 'No channels' },
    actions: [['ap-aclr', 'Clear events']],
    act(a, c) { if (a === 'ap-aclr') { c.alerts = []; addLog('event', 'recorder', 'Event history cleared'); } },
    cli(a, c) { if (a[0].toLowerCase() === 'clear') { this.act('ap-aclr', c); return 'Events cleared.'; } },
  };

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
    ['LB-F5-R2600', 'BIG-IP r2600', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:wan 1.4:wan', { specs: lbRow('Hardware ADC (rSeries)', 'rSeries ADC (F5OS)') }],
    ['LB-F5-R2800', 'BIG-IP r2800', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:wan 1.4:wan', { specs: lbRow('Hardware ADC (rSeries)', 'rSeries ADC (F5OS)') }],
    ['LB-F5-R4600', 'BIG-IP r4600', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:wan 1.4:wan', { specs: lbRow('Hardware ADC (rSeries)', 'rSeries ADC (F5OS)') }],
    ['LB-F5-R4800', 'BIG-IP r4800', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:wan 1.4:wan', { specs: lbRow('Hardware ADC (rSeries)', 'rSeries ADC (F5OS)') }],
    ['LB-F5-R5600', 'BIG-IP r5600', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('Hardware ADC (rSeries)', 'rSeries ADC (F5OS)') }],
    ['LB-F5-R5800', 'BIG-IP r5800', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('Hardware ADC (rSeries)', 'rSeries ADC (F5OS)') }],
    ['LB-F5-R5900', 'BIG-IP r5900', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('Hardware ADC (rSeries)', 'rSeries ADC (F5OS)') }],
    ['LB-F5-R5920-DF', 'BIG-IP r5920-DF', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('Hardware ADC (rSeries)', 'rSeries ADC (F5OS) · FIPS HSM') }],
    ['LB-F5-R10600', 'BIG-IP r10600', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('Hardware ADC (rSeries)', 'rSeries ADC (F5OS)') }],
    ['LB-F5-R10800', 'BIG-IP r10800', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('Hardware ADC (rSeries)', 'rSeries ADC (F5OS)') }],
    ['LB-F5-R10900', 'BIG-IP r10900', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('Hardware ADC (rSeries)', 'rSeries ADC (F5OS)') }],
    ['LB-F5-R10920-DF', 'BIG-IP r10920-DF', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('Hardware ADC (rSeries)', 'rSeries ADC (F5OS) · FIPS HSM') }],
    ['LB-F5-R12600-DS', 'BIG-IP r12600-DS', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('Hardware ADC (rSeries)', 'rSeries ADC (F5OS) · dual socket') }],
    ['LB-F5-R12800-DS', 'BIG-IP r12800-DS', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('Hardware ADC (rSeries)', 'rSeries ADC (F5OS) · dual socket') }],
    ['LB-F5-R12900-DS', 'BIG-IP r12900-DS', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('Hardware ADC (rSeries)', 'rSeries ADC (F5OS) · dual socket') }],
    ['LB-F5-VELOS-CX410', 'VELOS CX410', 'Modular chassis', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('VELOS chassis', '4-slot chassis') }],
    ['LB-F5-VELOS-CX1610', 'VELOS CX1610', 'Modular chassis', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('VELOS chassis', '16-slot chassis') }],
    ['LB-F5-VELOS-BX110', 'VELOS BX110 blade', 'Chassis blade', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('VELOS blade', 'Bladed ADC') }],
    ['LB-F5-VELOS-BX520', 'VELOS BX520 blade', 'Chassis blade', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('VELOS blade', 'Bladed ADC') }],
    ['LB-F5-VE-25MBPS', 'BIG-IP VE 25Mbps', 'Virtual Machine', 'MGMT:mgmt 1.1:lan 1.2:wan', { specs: lbRow('Virtual ADC', '25Mbps licence · ESXi / KVM / Hyper-V / cloud') }],
    ['LB-F5-VE-200MBPS', 'BIG-IP VE 200Mbps', 'Virtual Machine', 'MGMT:mgmt 1.1:lan 1.2:wan', { specs: lbRow('Virtual ADC', '200Mbps licence · ESXi / KVM / Hyper-V / cloud') }],
    ['LB-F5-VE-1GBPS', 'BIG-IP VE 1Gbps', 'Virtual Machine', 'MGMT:mgmt 1.1:lan 1.2:wan', { specs: lbRow('Virtual ADC', '1Gbps licence · ESXi / KVM / Hyper-V / cloud') }],
    ['LB-F5-VE-3GBPS', 'BIG-IP VE 3Gbps', 'Virtual Machine', 'MGMT:mgmt 1.1:lan 1.2:wan', { specs: lbRow('Virtual ADC', '3Gbps licence · ESXi / KVM / Hyper-V / cloud') }],
    ['LB-F5-VE-5GBPS', 'BIG-IP VE 5Gbps', 'Virtual Machine', 'MGMT:mgmt 1.1:lan 1.2:wan', { specs: lbRow('Virtual ADC', '5Gbps licence · ESXi / KVM / Hyper-V / cloud') }],
    ['LB-F5-VE-10GBPS', 'BIG-IP VE 10Gbps', 'Virtual Machine', 'MGMT:mgmt 1.1:lan 1.2:wan', { specs: lbRow('Virtual ADC', '10Gbps licence · ESXi / KVM / Hyper-V / cloud') }],
    ['LB-F5-VE-25GBPS', 'BIG-IP VE 25Gbps', 'Virtual Machine', 'MGMT:mgmt 1.1:lan 1.2:wan', { specs: lbRow('Virtual ADC', '25Gbps licence · ESXi / KVM / Hyper-V / cloud') }],
    ['LB-F5-VE-40GBPS', 'BIG-IP VE 40Gbps', 'Virtual Machine', 'MGMT:mgmt 1.1:lan 1.2:wan', { specs: lbRow('Virtual ADC', '40Gbps licence · ESXi / KVM / Hyper-V / cloud') }],
    ['LB-F5-VE-100GBPS', 'BIG-IP VE 100Gbps', 'Virtual Machine', 'MGMT:mgmt 1.1:lan 1.2:wan', { specs: lbRow('Virtual ADC', '100Gbps licence · ESXi / KVM / Hyper-V / cloud') }],
    ['LB-F5-I2800', 'BIG-IP i2800 (legacy)', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:wan 1.4:wan', { specs: lbRow('Hardware ADC (iSeries)', 'End-of-sale') }],
    ['LB-F5-I4600', 'BIG-IP i4600 (legacy)', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:wan 1.4:wan', { specs: lbRow('Hardware ADC (iSeries)', 'End-of-sale') }],
    ['LB-F5-I4800', 'BIG-IP i4800 (legacy)', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:wan 1.4:wan', { specs: lbRow('Hardware ADC (iSeries)', 'End-of-sale') }],
    ['LB-F5-I5600', 'BIG-IP i5600 (legacy)', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('Hardware ADC (iSeries)', 'End-of-sale') }],
    ['LB-F5-I5800', 'BIG-IP i5800 (legacy)', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('Hardware ADC (iSeries)', 'End-of-sale') }],
    ['LB-F5-I7600', 'BIG-IP i7600 (legacy)', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('Hardware ADC (iSeries)', 'End-of-sale') }],
    ['LB-F5-I7800', 'BIG-IP i7800 (legacy)', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('Hardware ADC (iSeries)', 'End-of-sale') }],
    ['LB-F5-I10600', 'BIG-IP i10600 (legacy)', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('Hardware ADC (iSeries)', 'End-of-sale') }],
    ['LB-F5-I10800', 'BIG-IP i10800 (legacy)', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('Hardware ADC (iSeries)', 'End-of-sale') }],
    ['LB-F5-I11600', 'BIG-IP i11600 (legacy)', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('Hardware ADC (iSeries)', 'End-of-sale') }],
    ['LB-F5-I11800', 'BIG-IP i11800 (legacy)', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('Hardware ADC (iSeries)', 'End-of-sale') }],
    ['LB-F5-I15600', 'BIG-IP i15600 (legacy)', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('Hardware ADC (iSeries)', 'End-of-sale') }],
    ['LB-F5-I15800', 'BIG-IP i15800 (legacy)', 'Rack appliance', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('Hardware ADC (iSeries)', 'End-of-sale') }],
    ['LB-F5-VIPRION-C2200', 'VIPRION C2200 (legacy)', 'Chassis', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('VIPRION chassis', 'Blade chassis') }],
    ['LB-F5-VIPRION-C2400', 'VIPRION C2400 (legacy)', 'Chassis', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('VIPRION chassis', 'Blade chassis') }],
    ['LB-F5-VIPRION-C4480', 'VIPRION C4480 (legacy)', 'Chassis', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('VIPRION chassis', 'Blade chassis') }],
    ['LB-F5-VIPRION-C4800', 'VIPRION C4800 (legacy)', 'Chassis', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('VIPRION chassis', 'Blade chassis') }],
    ['LB-F5-VIPRION-B2100', 'VIPRION B2100 blade (legacy)', 'Chassis blade', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('VIPRION blade', 'Bladed ADC') }],
    ['LB-F5-VIPRION-B2150', 'VIPRION B2150 blade (legacy)', 'Chassis blade', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('VIPRION blade', 'Bladed ADC') }],
    ['LB-F5-VIPRION-B2250', 'VIPRION B2250 blade (legacy)', 'Chassis blade', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('VIPRION blade', 'Bladed ADC') }],
    ['LB-F5-VIPRION-B4300', 'VIPRION B4300 blade (legacy)', 'Chassis blade', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('VIPRION blade', 'Bladed ADC') }],
    ['LB-F5-VIPRION-B4450', 'VIPRION B4450 blade (legacy)', 'Chassis blade', 'MGMT:mgmt 1.1:lan 1.2:lan 1.3:lan 1.4:lan 1.5:wan 1.6:wan 1.7:wan 1.8:wan', { specs: lbRow('VIPRION blade', 'Bladed ADC') }],
  ] }, base, { pass: 'admin', defaultLogin: 'admin / admin' }));
  reg('kemp-lb', 'loadbalancer', Object.assign({ label: 'Kemp', fw: 'LoadMaster 7.2.60 (emulated)', defHost: 'lm-x15', serial: () => 'KM' + rnd(10000000, 99999999), palette: PAL('#14202e', '#00b5e2'), list: [
    ['LB-KEMP-X15', 'LoadMaster LM-X15', '1U Rack', 'eth0:wan eth1:lan', { specs: lbRow('Hardware ADC', '4 Gbps L7') }],
    ['LB-KEMP-X40', 'LoadMaster LM-X40', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', '10 Gbps L7') }],
    ['LB-KEMP-X1', 'LoadMaster LM-X1', '1U Rack', 'eth0:wan eth1:lan', { specs: lbRow('Hardware ADC', '1 Gbps') }],
    ['LB-KEMP-X3', 'LoadMaster LM-X3', '1U Rack', 'eth0:wan eth1:lan', { specs: lbRow('Hardware ADC', '3.4 Gbps') }],
    ['LB-KEMP-X3-NG', 'LoadMaster LM-X3-NG', '1U Rack', 'eth0:wan eth1:lan', { specs: lbRow('Hardware ADC', '3.4 Gbps') }],
    ['LB-KEMP-X15-NG', 'LoadMaster LM-X15-NG', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', '15 Gbps') }],
    ['LB-KEMP-X25', 'LoadMaster LM-X25', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', '25 Gbps') }],
    ['LB-KEMP-X25-NG', 'LoadMaster LM-X25-NG', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', '25 Gbps') }],
    ['LB-KEMP-X25MT-NG', 'LoadMaster LM-X25MT-NG (multi-tenant)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', '25 Gbps') }],
    ['LB-KEMP-X40-NG', 'LoadMaster LM-X40-NG', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', '35 Gbps') }],
    ['LB-KEMP-X40M-NG', 'LoadMaster LM-X40M-NG', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', '35 Gbps') }],
    ['LB-KEMP-XHC55-NG', 'LoadMaster LM-XHC55-NG', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', '55 Gbps') }],
    ['LB-KEMP-XHC75-NG', 'LoadMaster LM-XHC75-NG', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', '75 Gbps') }],
    ['LB-KEMP-XHC100-NG', 'LoadMaster LM-XHC100-NG', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', '90 Gbps') }],
    ['LB-KEMP-XHC-25G', 'LoadMaster LM-XHC-25G', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', '25 Gbps') }],
    ['LB-KEMP-XHC-40G', 'LoadMaster LM-XHC-40G', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', '40 Gbps') }],
    ['LB-KEMP-XHC-100G', 'LoadMaster LM-XHC-100G', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', '100 Gbps') }],
    ['LB-KEMP-VLM-200', 'Virtual LoadMaster VLM-200', 'Virtual Machine', 'eth0:wan eth1:lan', { specs: lbRow('Virtual ADC', 'Licence tier 200') }],
    ['LB-KEMP-VLM-500', 'Virtual LoadMaster VLM-500', 'Virtual Machine', 'eth0:wan eth1:lan', { specs: lbRow('Virtual ADC', 'Licence tier 500') }],
    ['LB-KEMP-VLM-2000', 'Virtual LoadMaster VLM-2000', 'Virtual Machine', 'eth0:wan eth1:lan', { specs: lbRow('Virtual ADC', 'Licence tier 2000') }],
    ['LB-KEMP-VLM-3000', 'Virtual LoadMaster VLM-3000', 'Virtual Machine', 'eth0:wan eth1:lan', { specs: lbRow('Virtual ADC', 'Licence tier 3000') }],
    ['LB-KEMP-VLM-5000', 'Virtual LoadMaster VLM-5000', 'Virtual Machine', 'eth0:wan eth1:lan', { specs: lbRow('Virtual ADC', 'Licence tier 5000') }],
    ['LB-KEMP-VLM-1G', 'Virtual LoadMaster VLM-1G', 'Virtual Machine', 'eth0:wan eth1:lan', { specs: lbRow('Virtual ADC', 'Licence tier 1G') }],
    ['LB-KEMP-VLM-5G', 'Virtual LoadMaster VLM-5G', 'Virtual Machine', 'eth0:wan eth1:lan', { specs: lbRow('Virtual ADC', 'Licence tier 5G') }],
    ['LB-KEMP-VLM-MAX', 'Virtual LoadMaster VLM-MAX', 'Virtual Machine', 'eth0:wan eth1:lan', { specs: lbRow('Virtual ADC', 'Licence tier MAX') }],
    ['LB-KEMP-VLM-GEO', 'Virtual LoadMaster VLM-GEO', 'Virtual Machine', 'eth0:wan eth1:lan', { specs: lbRow('Virtual ADC', 'GSLB edition') }],
    ['LB-KEMP-LMB-1G', 'LoadMaster Bare Metal LMB-1G', 'Bare metal (ISO)', 'eth0:wan eth1:lan', { specs: lbRow('Bare-metal ADC', 'Licence tier 1G') }],
    ['LB-KEMP-LMB-2G', 'LoadMaster Bare Metal LMB-2G', 'Bare metal (ISO)', 'eth0:wan eth1:lan', { specs: lbRow('Bare-metal ADC', 'Licence tier 2G') }],
    ['LB-KEMP-LMB-5G', 'LoadMaster Bare Metal LMB-5G', 'Bare metal (ISO)', 'eth0:wan eth1:lan', { specs: lbRow('Bare-metal ADC', 'Licence tier 5G') }],
    ['LB-KEMP-LMB-10G', 'LoadMaster Bare Metal LMB-10G', 'Bare metal (ISO)', 'eth0:wan eth1:lan', { specs: lbRow('Bare-metal ADC', 'Licence tier 10G') }],
    ['LB-KEMP-LMB-MAX', 'LoadMaster Bare Metal LMB-MAX', 'Bare metal (ISO)', 'eth0:wan eth1:lan', { specs: lbRow('Bare-metal ADC', 'Licence tier MAX') }],
    ['LB-KEMP-LM-2000', 'LoadMaster LM-2000 (legacy)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', 'End-of-sale') }],
    ['LB-KEMP-LM-2200', 'LoadMaster LM-2200 (legacy)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', 'End-of-sale') }],
    ['LB-KEMP-LM-2400', 'LoadMaster LM-2400 (legacy)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', 'End-of-sale') }],
    ['LB-KEMP-LM-2500', 'LoadMaster LM-2500 (legacy)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', 'End-of-sale') }],
    ['LB-KEMP-LM-2600', 'LoadMaster LM-2600 (legacy)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', 'End-of-sale') }],
    ['LB-KEMP-LM-3000', 'LoadMaster LM-3000 (legacy)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', 'End-of-sale') }],
    ['LB-KEMP-LM-3400', 'LoadMaster LM-3400 (legacy)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', 'End-of-sale') }],
    ['LB-KEMP-LM-3600', 'LoadMaster LM-3600 (legacy)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', 'End-of-sale') }],
    ['LB-KEMP-LM-4000', 'LoadMaster LM-4000 (legacy)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', 'End-of-sale') }],
    ['LB-KEMP-LM-5300', 'LoadMaster LM-5300 (legacy)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', 'End-of-sale') }],
    ['LB-KEMP-LM-5500', 'LoadMaster LM-5500 (legacy)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', 'End-of-sale') }],
    ['LB-KEMP-LM-5600', 'LoadMaster LM-5600 (legacy)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', 'End-of-sale') }],
    ['LB-KEMP-LM-8000', 'LoadMaster LM-8000 (legacy)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', 'End-of-sale') }],
    ['LB-KEMP-LM-8020', 'LoadMaster LM-8020 (legacy)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', 'End-of-sale') }],
    ['LB-KEMP-LM-EXCHANGE', 'LoadMaster LM-Exchange (legacy)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', 'End-of-sale') }],
    ['LB-KEMP-LM-GEO', 'LoadMaster LM-GEO (legacy)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', 'End-of-sale') }],
  ] }, base, { pass: 'kemp', defaultLogin: 'bal / kemp' }));
  reg('haproxy-lb', 'loadbalancer', Object.assign({ label: 'HAProxy', fw: 'HAProxy 2.8.5 (emulated)', defHost: 'haproxy1', serial: () => 'N/A', palette: PAL('#1a2b3a', '#1f9bd7'), list: [
    ['LB-HAPROXY', 'HAProxy (virtual)', 'Virtual Machine', 'eth0:wan eth1:lan', { specs: lbRow('Software LB', 'Host dependent') }],
    ['LB-ALOHA-ALB5300', 'ALOHA ALB5300', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', 'ALOHA appliance') }],
    ['LB-ALOHA-ALB5350', 'ALOHA ALB5350', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', 'ALOHA appliance') }],
    ['LB-ALOHA-ALB3200', 'ALOHA ALB3200 (legacy)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', 'ALOHA appliance') }],
    ['LB-ALOHA-ALB3350', 'ALOHA ALB3350 (legacy)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', 'ALOHA appliance') }],
    ['LB-ALOHA-ALB5200', 'ALOHA ALB5200 (legacy)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: lbRow('Hardware ADC', 'ALOHA appliance') }],
    ['LB-ALOHA-VA-VMWARE-VSPHERE', 'ALOHA Virtual (VMware vSphere)', 'Virtual Machine', 'eth0:wan eth1:lan', { specs: lbRow('Virtual ADC', 'ALOHA virtual appliance') }],
    ['LB-ALOHA-VA-MICROSOFT-HYPER-V', 'ALOHA Virtual (Microsoft Hyper-V)', 'Virtual Machine', 'eth0:wan eth1:lan', { specs: lbRow('Virtual ADC', 'ALOHA virtual appliance') }],
    ['LB-ALOHA-VA-LINUX-KVM', 'ALOHA Virtual (Linux KVM)', 'Virtual Machine', 'eth0:wan eth1:lan', { specs: lbRow('Virtual ADC', 'ALOHA virtual appliance') }],
    ['LB-HAPROXY-ENT', 'HAProxy Enterprise', 'Virtual Machine', 'eth0:wan eth1:lan', { specs: lbRow('Software LB', 'WAF, bot management, GSLB') }],
    ['LB-HAPROXY-COMM', 'HAProxy Community', 'Virtual Machine', 'eth0:wan eth1:lan', { specs: lbRow('Software LB', 'Open-source TCP/HTTP LB') }],
    ['LB-HAPROXY-K8S-ENT', 'HAProxy Kubernetes Ingress (Enterprise)', 'Virtual Machine', 'eth0:wan eth1:lan', { specs: lbRow('Software LB', 'Ingress controller') }],
    ['LB-HAPROXY-K8S-COMM', 'HAProxy Kubernetes Ingress (Community)', 'Virtual Machine', 'eth0:wan eth1:lan', { specs: lbRow('Software LB', 'Ingress controller') }],
    ['LB-HAPROXY-FUSION', 'HAProxy Fusion Control Plane', 'Software', 'eth0:wan eth1:lan', { specs: lbRow('Software LB', 'Central management') }],
  ] }, base));
  // IDS / IPS
  const idsRow = (t, c) => [['Type', t], ['Inspection', c], ['Interfaces', 'Monitor / inline'], ['Rules', 'ET Open / vendor']];
  reg('suricata-ids', 'ids', Object.assign({ label: 'Suricata', fw: 'Suricata 7.0.2 (emulated)', defHost: 'suricata', serial: () => 'N/A', palette: PAL('#1d2b22', '#e8590c'), list: [
    ['ID-SURI-VM', 'Suricata Sensor (virtual)', 'Virtual Machine', 'mgmt0:mgmt mon0:mon', { specs: idsRow('Network IDS', 'Host dependent') }],
    ['ID-SURI-INL', 'Suricata Inline (IPS)', 'Virtual Machine', 'mgmt0:mgmt in0:lan out0:lan', { ipsMode: true, specs: idsRow('Inline IPS', 'Host dependent') }],
    ['ID-SURI-8', 'Suricata 8.0 Sensor (virtual)', 'Virtual Machine', 'mgmt0:mgmt mon0:mon', { specs: idsRow('Network IDS', 'Host dependent') }],
    ['ID-SURI-8-INL', 'Suricata 8.0 Inline (IPS)', 'Virtual Machine', 'mgmt0:mgmt in0:lan out0:lan', { ipsMode: true, specs: idsRow('Inline IPS', 'Host dependent') }],
    ['ID-SURI-6', 'Suricata 6.0 Sensor (EOL)', 'Virtual Machine', 'mgmt0:mgmt mon0:mon', { specs: idsRow('Network IDS', 'Host dependent') }],
    ['ID-SURI-5', 'Suricata 5.0 Sensor (EOL)', 'Virtual Machine', 'mgmt0:mgmt mon0:mon', { specs: idsRow('Network IDS', 'Host dependent') }],
    ['ID-SURI-4', 'Suricata 4.0 Sensor (EOL)', 'Virtual Machine', 'mgmt0:mgmt mon0:mon', { specs: idsRow('Network IDS', 'Host dependent') }],
    ['ID-STAMUS-100-000', 'Stamus SYS-STS100-000 Probe', '1U Rack', 'mgmt0:mgmt mon0:mon', { specs: idsRow('Network probe (NDR)', '100 Mbps') }],
    ['ID-STAMUS-200-000', 'Stamus SYS-STS200-000 Probe', '1U Rack', 'mgmt0:mgmt mon0:mon mon1:mon', { specs: idsRow('Network probe (NDR)', '1 Gbps') }],
    ['ID-STAMUS-200-015', 'Stamus SYS-STS200-015 Probe', '1U Rack', 'mgmt0:mgmt mon0:mon mon1:mon', { specs: idsRow('Network probe (NDR)', '1 Gbps') }],
    ['ID-STAMUS-300-000', 'Stamus SYS-STS300-000 Probe', '1U Rack', 'mgmt0:mgmt mon0:mon mon1:mon', { specs: idsRow('Network probe (NDR)', '10 Gbps') }],
    ['ID-STAMUS-300-015', 'Stamus SYS-STS300-015 Probe', '1U Rack', 'mgmt0:mgmt mon0:mon mon1:mon', { specs: idsRow('Network probe (NDR)', '10 Gbps') }],
    ['ID-STAMUS-400-000', 'Stamus SYS-STS400-000 Probe', '1U Rack', 'mgmt0:mgmt mon0:mon mon1:mon mon2:mon mon3:mon', { specs: idsRow('Network probe (NDR)', '40 Gbps') }],
    ['ID-STAMUS-400-015', 'Stamus SYS-STS400-015 Probe', '1U Rack', 'mgmt0:mgmt mon0:mon mon1:mon mon2:mon mon3:mon', { specs: idsRow('Network probe (NDR)', '40 Gbps') }],
    ['ID-STAMUS-500-000', 'Stamus SYS-STS500-000 Central Server', '1U Rack', 'mgmt0:mgmt mon0:mon', { specs: idsRow('Central management', 'Scirius Enterprise') }],
    ['ID-STAMUS-500-015', 'Stamus SYS-STS500-015 Central Server', '1U Rack', 'mgmt0:mgmt mon0:mon', { specs: idsRow('Central management', 'Scirius Enterprise') }],
    ['ID-PKTOWL-1G', 'NEOX PacketOwl 1 Gbps', '1U Rack', 'mgmt0:mgmt mon0:mon mon1:mon', { specs: idsRow('NIDS / NDR', '1 Gbps') }],
    ['ID-PKTOWL-10G', 'NEOX PacketOwl 10 Gbps', '1U Rack', 'mgmt0:mgmt mon0:mon mon1:mon', { specs: idsRow('NIDS / NDR', '10 Gbps') }],
    ['ID-PKTOWL-40G', 'NEOX PacketOwl 40 Gbps', '1U Rack', 'mgmt0:mgmt mon0:mon mon1:mon mon2:mon mon3:mon', { specs: idsRow('NIDS / NDR', '40 Gbps') }],
    ['ID-PKTOWL-100G', 'NEOX PacketOwl 100 Gbps', '1U Rack', 'mgmt0:mgmt mon0:mon mon1:mon mon2:mon mon3:mon', { specs: idsRow('NIDS / NDR', '100 Gbps') }],
    ['ID-PKTOWL-VM2', 'NEOX PacketOwl Virtual NX-NSMPO-VM-2', 'Virtual Machine', 'mgmt0:mgmt mon0:mon', { specs: idsRow('NIDS / NDR', '2 Gbps') }],
    ['ID-PKTOWL-VM5', 'NEOX PacketOwl Virtual NX-NSMPO-VM-5', 'Virtual Machine', 'mgmt0:mgmt mon0:mon', { specs: idsRow('NIDS / NDR', '5 Gbps') }],
    ['ID-PKTOWL-VM10', 'NEOX PacketOwl Virtual NX-NSMPO-VM-10', 'Virtual Machine', 'mgmt0:mgmt mon0:mon', { specs: idsRow('NIDS / NDR', '10 Gbps') }],
    ['ID-SELKS', 'SELKS (Suricata + ELK + Scirius)', 'Virtual Machine', 'mgmt0:mgmt mon0:mon', { specs: idsRow('NSM distribution', 'Host dependent') }],
    ['ID-SECONION', 'Security Onion (Suricata)', 'Virtual Machine', 'mgmt0:mgmt mon0:mon mon1:mon', { specs: idsRow('NSM platform', 'Host dependent') }],
    ['ID-OPNSENSE', 'OPNsense Suricata IPS', 'Software', 'mgmt0:mgmt in0:lan out0:lan', { ipsMode: true, specs: idsRow('Inline IPS', 'Host dependent') }],
    ['ID-PFSENSE', 'pfSense Suricata package', 'Software', 'mgmt0:mgmt in0:lan out0:lan', { ipsMode: true, specs: idsRow('Inline IPS', 'Host dependent') }],
    ['ID-IPFIRE', 'IPFire Suricata IPS', 'Software', 'mgmt0:mgmt in0:lan out0:lan', { ipsMode: true, specs: idsRow('Inline IPS', 'Host dependent') }],
    ['ID-ENDIAN', 'Endian Firewall IPS (Suricata)', 'Software', 'mgmt0:mgmt in0:lan out0:lan', { ipsMode: true, specs: idsRow('Inline IPS', 'Host dependent') }],
    ['ID-AWSNFW', 'AWS Network Firewall (Suricata rules)', 'Cloud', 'mgmt0:mgmt in0:lan out0:lan', { ipsMode: true, specs: idsRow('Managed inline IPS', 'Auto-scaling') }],
    ['ID-GCPIDS', 'Google Cloud IDS / Cloud NGFW', 'Cloud', 'mgmt0:mgmt mon0:mon', { specs: idsRow('Managed IDS', 'Auto-scaling') }],
  ] }, base));
  reg('snort-ids', 'ids', Object.assign({ label: 'Snort', fw: 'Snort 3.1.78.0 (emulated)', defHost: 'snort', serial: () => 'N/A', palette: PAL('#2a2f45', '#f59f00'), list: [
    ['ID-SNORT-VM', 'Snort 3 Sensor (virtual)', 'Virtual Machine', 'mgmt0:mgmt mon0:mon', { specs: idsRow('Network IDS', 'Host dependent') }],
    ['ID-SNORT-INL', 'Snort 3 Inline (IPS)', 'Virtual Machine', 'mgmt0:mgmt in0:lan out0:lan', { ipsMode: true, specs: idsRow('Inline IPS', 'Host dependent') }],
    ['ID-SNORT2-VM', 'Snort 2.9.20 Sensor (EOL)', 'Virtual Machine', 'mgmt0:mgmt mon0:mon', { specs: idsRow('Network IDS', 'Host dependent') }],
    ['ID-SNORT2-INL', 'Snort 2.9.20 Inline (IPS, EOL)', 'Virtual Machine', 'mgmt0:mgmt in0:lan out0:lan', { ipsMode: true, specs: idsRow('Inline IPS', 'Host dependent') }],
    ['ID-SNORT2-OLD', 'Snort 2.9.19 and earlier (EOL)', 'Virtual Machine', 'mgmt0:mgmt mon0:mon', { specs: idsRow('Network IDS', 'Host dependent') }],
    ['ID-SNORT-3-13', 'Snort 3.13 Sensor (virtual)', 'Virtual Machine', 'mgmt0:mgmt mon0:mon', { specs: idsRow('Network IDS', 'Host dependent') }],
    ['ID-SNORT-3-12', 'Snort 3.12 Sensor (virtual)', 'Virtual Machine', 'mgmt0:mgmt mon0:mon', { specs: idsRow('Network IDS', 'Host dependent') }],
    ['ID-SN-CSF1210CE', 'Cisco Secure Firewall 1210CE (Snort 3)', 'Compact Desktop', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '2.3 Gbps') }],
    ['ID-SN-CSF1210CP', 'Cisco Secure Firewall 1210CP (Snort 3)', 'Compact Desktop', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '2.3 Gbps') }],
    ['ID-SN-CSF1220CX', 'Cisco Secure Firewall 1220CX (Snort 3)', 'Compact Desktop', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '4 Gbps') }],
    ['ID-SN-CSF1230', 'Cisco Secure Firewall 1230 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '6 Gbps') }],
    ['ID-SN-CSF1240', 'Cisco Secure Firewall 1240 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '8 Gbps') }],
    ['ID-SN-CSF1250', 'Cisco Secure Firewall 1250 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '12 Gbps') }],
    ['ID-SN-CSF3105', 'Cisco Secure Firewall 3105 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '10 Gbps') }],
    ['ID-SN-CSF3110', 'Cisco Secure Firewall 3110 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '17 Gbps') }],
    ['ID-SN-CSF3120', 'Cisco Secure Firewall 3120 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '22 Gbps') }],
    ['ID-SN-CSF3130', 'Cisco Secure Firewall 3130 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '40 Gbps') }],
    ['ID-SN-CSF3140', 'Cisco Secure Firewall 3140 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '55 Gbps') }],
    ['ID-SN-CSF4215', 'Cisco Secure Firewall 4215 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '80 Gbps') }],
    ['ID-SN-CSF4225', 'Cisco Secure Firewall 4225 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '120 Gbps') }],
    ['ID-SN-CSF4245', 'Cisco Secure Firewall 4245 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '200 Gbps') }],
    ['ID-SN-FPR1010', 'Cisco Firepower 1010 (Snort 3)', 'Desktop', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '2 Gbps') }],
    ['ID-SN-FPR1120', 'Cisco Firepower 1120 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '4.5 Gbps') }],
    ['ID-SN-FPR1140', 'Cisco Firepower 1140 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '8 Gbps') }],
    ['ID-SN-FPR1150', 'Cisco Firepower 1150 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '12 Gbps') }],
    ['ID-SN-FPR2110', 'Cisco Firepower 2110 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '3 Gbps') }],
    ['ID-SN-FPR2120', 'Cisco Firepower 2120 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '6 Gbps') }],
    ['ID-SN-FPR2130', 'Cisco Firepower 2130 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '10 Gbps') }],
    ['ID-SN-FPR2140', 'Cisco Firepower 2140 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '20 Gbps') }],
    ['ID-SN-FPR4112', 'Cisco Firepower 4112 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '45 Gbps') }],
    ['ID-SN-FPR4115', 'Cisco Firepower 4115 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '80 Gbps') }],
    ['ID-SN-FPR4125', 'Cisco Firepower 4125 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '110 Gbps') }],
    ['ID-SN-FPR4145', 'Cisco Firepower 4145 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '140 Gbps') }],
    ['ID-SN-FPR9300', 'Cisco Firepower 9300 chassis (Snort 3)', 'Modular Chassis', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '190 Gbps') }],
    ['ID-SN-ISA3000-4C', 'Cisco ISA-3000-4C (industrial) (Snort 3)', 'DIN Rail', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '1 Gbps') }],
    ['ID-SN-ISA3000-2C2F', 'Cisco ISA-3000-2C2F (industrial) (Snort 3)', 'DIN Rail', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '1 Gbps') }],
    ['ID-SN-MX67', 'Meraki MX67 (Snort 3)', 'Desktop', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '450 Mbps') }],
    ['ID-SN-MX68', 'Meraki MX68 (Snort 3)', 'Desktop', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '450 Mbps') }],
    ['ID-SN-MX75', 'Meraki MX75 (Snort 3)', 'Desktop', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '1 Gbps') }],
    ['ID-SN-C8110L', 'Meraki C8110L-G2-MX (Snort 3)', 'Desktop', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '1 Gbps') }],
    ['ID-SN-C8111', 'Meraki C8111-G2-MX (Snort 3)', 'Desktop', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '1.5 Gbps') }],
    ['ID-SN-C8121', 'Meraki C8121-G2-MX (Snort 3)', 'Desktop', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '2 Gbps') }],
    ['ID-SN-MX85', 'Meraki MX85 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '1 Gbps') }],
    ['ID-SN-MX95', 'Meraki MX95 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '2 Gbps') }],
    ['ID-SN-MX105', 'Meraki MX105 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '3 Gbps') }],
    ['ID-SN-MX250', 'Meraki MX250 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '4 Gbps') }],
    ['ID-SN-MX450', 'Meraki MX450 (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '6 Gbps') }],
    ['ID-SN-C8235', 'Meraki C8235-G2-MX (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '5 Gbps') }],
    ['ID-SN-C8355', 'Meraki C8355-G2-MX (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '8 Gbps') }],
    ['ID-SN-C8455', 'Meraki C8455-G2-MX (Snort 3)', '1U Rack', 'MGMT:mgmt 1/1:lan 1/2:lan 1/3:lan 1/4:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '20 Gbps') }],
    ['ID-SN-FTDV', 'Cisco FTDv (Snort 3)', 'Virtual Machine', 'mgmt0:mgmt in0:lan out0:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', 'Host dependent') }],
    ['ID-SN-VMX', 'Meraki vMX (Snort 3)', 'Virtual Machine', 'mgmt0:mgmt in0:lan out0:lan', { ipsMode: true, specs: idsRow('Inline IPS', 'Instance dependent') }],
    ['ID-SN-PFSENSE', 'pfSense Snort package', 'Software', 'mgmt0:mgmt in0:lan out0:lan', { ipsMode: true, specs: idsRow('Inline IPS', 'Host dependent') }],
    ['ID-SN-OPNSENSE', 'OPNsense Snort (legacy)', 'Software', 'mgmt0:mgmt in0:lan out0:lan', { ipsMode: true, specs: idsRow('Inline IPS', 'Host dependent') }],
    ['ID-SN-IPFIRE', 'IPFire Snort IPS', 'Software', 'mgmt0:mgmt in0:lan out0:lan', { ipsMode: true, specs: idsRow('Inline IPS', 'Host dependent') }],
    ['ID-SN-SMOOTH', 'Smoothwall Snort IPS', 'Software', 'mgmt0:mgmt in0:lan out0:lan', { ipsMode: true, specs: idsRow('Inline IPS', 'Host dependent') }],
    ['ID-SN-UNTANGLE', 'Untangle / Arista NG Firewall (Snort)', 'Software', 'mgmt0:mgmt in0:lan out0:lan', { ipsMode: true, specs: idsRow('Inline IPS', 'Host dependent') }],
    ['ID-SN-SECONION', 'Security Onion (legacy, Snort)', 'Virtual Machine', 'mgmt0:mgmt mon0:mon mon1:mon', { specs: idsRow('NSM platform', 'Host dependent') }],
  ] }, base));
  reg('tp-ips', 'ids', Object.assign({ label: 'TippingPoint', fw: 'TOS 6.3.1 (emulated)', defHost: 'tippingpoint', serial: () => '3' + rnd(100000000, 999999999), palette: PAL('#22262b', '#0a8f4e'), list: [
    ['ID-TP-TX1600', 'TippingPoint TX-1600 IPS', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '1.6 Gbps') }],
    ['ID-TP-TX7100', 'TippingPoint TX-7100 IPS', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan 3A:lan 3B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '7.1 Gbps') }],
    ['ID-TP-5600TXE', 'TippingPoint TPS 5600TXE', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan 3A:lan 3B:lan 4A:lan 4B:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '10 Gbps') }],
    ['ID-TP-8600TXE', 'TippingPoint TPS 8600TXE', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan 3A:lan 3B:lan 4A:lan 4B:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '40 Gbps') }],
    ['ID-TP-9200TXE', 'TippingPoint TPS 9200TXE', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan 3A:lan 3B:lan 4A:lan 4B:lan', { ipsMode: true, specs: idsRow('Inline NGIPS', '100 Gbps') }],
    ['ID-TP-1100TX', 'TippingPoint TPS 1100TX', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '1 Gbps (EOL)') }],
    ['ID-TP-5500TX', 'TippingPoint TPS 5500TX', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan 3A:lan 3B:lan 4A:lan 4B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '5 Gbps (EOL)') }],
    ['ID-TP-8200TX', 'TippingPoint TPS 8200TX', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan 3A:lan 3B:lan 4A:lan 4B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '40 Gbps') }],
    ['ID-TP-8400TX', 'TippingPoint TPS 8400TX', '2U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan 3A:lan 3B:lan 4A:lan 4B:lan 5A:lan 5B:lan 6A:lan 6B:lan 7A:lan 7B:lan 8A:lan 8B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '40 Gbps') }],
    ['ID-TP-440T', 'TippingPoint TPS 440T', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan 3A:lan 3B:lan 4A:lan 4B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '1 Gbps') }],
    ['ID-TP-2200T', 'TippingPoint TPS 2200T', '2U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan 3A:lan 3B:lan 4A:lan 4B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '2 Gbps') }],
    ['ID-TP-VTPS', 'TippingPoint vTPS Standard', 'Virtual Machine', 'MGMT:mgmt 1A:lan 1B:lan', { ipsMode: true, specs: idsRow('Virtual IPS', 'Host dependent') }],
    ['ID-TP-VTPS-T', 'TippingPoint vTPS Trial', 'Virtual Machine', 'MGMT:mgmt 1A:lan 1B:lan', { ipsMode: true, specs: idsRow('Virtual IPS (trial)', 'Host dependent') }],
    ['ID-TP-AWS', 'Trend Micro Cloud Network IPS (AWS)', 'Cloud', 'MGMT:mgmt 1A:lan 1B:lan', { ipsMode: true, specs: idsRow('Cloud IPS', 'Auto-scaling') }],
    ['ID-TP-AZURE', 'Trend Micro Cloud Network IPS (Azure)', 'Cloud', 'MGMT:mgmt 1A:lan 1B:lan', { ipsMode: true, specs: idsRow('Cloud IPS', 'Auto-scaling') }],
    ['ID-TP-SMS', 'TippingPoint SMS (appliance)', '1U Rack', 'MGMT:mgmt MON:mon', { specs: idsRow('Security Management System', 'Central policy') }],
    ['ID-TP-VSMS', 'TippingPoint vSMS (virtual)', 'Virtual Machine', 'MGMT:mgmt MON:mon', { specs: idsRow('Security Management System', 'Central policy') }],
    ['ID-TP-2600NX', 'TippingPoint 2600NX (EOL)', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan 3A:lan 3B:lan 4A:lan 4B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '2.6 Gbps') }],
    ['ID-TP-5200NX', 'TippingPoint 5200NX (EOL)', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan 3A:lan 3B:lan 4A:lan 4B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '5.2 Gbps') }],
    ['ID-TP-6200NX', 'TippingPoint 6200NX (EOL)', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan 3A:lan 3B:lan 4A:lan 4B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '6.2 Gbps') }],
    ['ID-TP-7100NX', 'TippingPoint 7100NX (EOL)', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan 3A:lan 3B:lan 4A:lan 4B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '7.1 Gbps') }],
    ['ID-TP-7500NX', 'TippingPoint 7500NX (EOL)', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan 3A:lan 3B:lan 4A:lan 4B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '7.5 Gbps') }],
    ['ID-TP-7540NX', 'TippingPoint 7540NX (EOL)', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan 3A:lan 3B:lan 4A:lan 4B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '7.5 Gbps') }],
    ['ID-TP-7600NX', 'TippingPoint 7600NX (EOL)', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan 3A:lan 3B:lan 4A:lan 4B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '7.6 Gbps') }],
    ['ID-TP-S10', 'TippingPoint S10 (legacy)', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '20 Mbps') }],
    ['ID-TP-S110', 'TippingPoint S110 (legacy)', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '100 Mbps') }],
    ['ID-TP-S330', 'TippingPoint S330 (legacy)', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '300 Mbps') }],
    ['ID-TP-S660N', 'TippingPoint S660N (legacy)', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '750 Mbps') }],
    ['ID-TP-S1400N', 'TippingPoint S1400N (legacy)', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '1.5 Gbps') }],
    ['ID-TP-S2500N', 'TippingPoint S2500N (legacy)', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '3 Gbps') }],
    ['ID-TP-S5100N', 'TippingPoint S5100N (legacy)', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '5 Gbps') }],
    ['ID-TP-S6100N', 'TippingPoint S6100N (legacy)', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan', { ipsMode: true, specs: idsRow('Inline IPS', '6 Gbps') }],
    ['ID-TP-NGFW', 'TippingPoint NGFW (legacy)', '1U Rack', 'MGMT:mgmt 1A:lan 1B:lan 2A:lan 2B:lan 3A:lan 3B:lan 4A:lan 4B:lan', { ipsMode: true, specs: idsRow('Legacy NGFW', 'Legacy') }],
  ] }, base));

  // routers
  const rtRow = (t, thr, ports) => [['Type', t], ['Ports', ports], ['Throughput', thr], ['Routing', 'Static, OSPF']];
  const stripAlpha = n => n.replace(/^[A-Za-z]+-?/, '');
  reg('cisco-rt', 'router', Object.assign({ label: 'Cisco', fw: 'Cisco IOS XE 17.9.4a (router, emulated)', defHost: 'Router', serial: () => 'FGL' + rnd(2200, 2499) + 'L' + rnd(100, 999), portLabel: stripAlpha, palette: PAL('#3d4a56', '#049fd9'), list: [
    ['RT-C1111', 'ISR 1111-4P', 'Desktop', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/1/0:lan Gi0/1/1:lan Gi0/1/2:lan Gi0/1/3:lan', { specs: rtRow('Branch router', '300 Mbps', '1 WAN + 4 LAN') }],
    ['RT-C4331', 'ISR 4331', '1U Rack', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan', { specs: rtRow('Branch router', '100–300 Mbps', '3 × GbE') }],
    ['RT-ASR1001X', 'ASR 1001-X', '1U Rack', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan', { specs: rtRow('Aggregation router', '2.5–20 Gbps', '4 × GbE + modules') }],
    ['RT-CSC82001N4T', 'Catalyst C8200-1N-4T', '1U Rack', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan', { series: 'Catalyst 8200 / 8300 (SD-WAN edge)', specs: rtRow('Branch / SD-WAN edge', 'Up to 1 Gbps', '4 × GbE + modules') }],
    ['RT-CSC8200L1N4T', 'Catalyst C8200L-1N-4T', '1U Rack', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan', { series: 'Catalyst 8200 / 8300 (SD-WAN edge)', specs: rtRow('Branch / SD-WAN edge', 'Up to 500 Mbps', '4 × GbE') }],
    ['RT-CSC83001N1S6T', 'Catalyst C8300-1N1S-6T', '1U Rack', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan Gi0/0/5:lan Gi0/0/6:lan', { series: 'Catalyst 8200 / 8300 (SD-WAN edge)', specs: rtRow('Branch / SD-WAN edge', 'Up to 2 Gbps', '6 × GbE') }],
    ['RT-CSC83001N1S4T2X', 'Catalyst C8300-1N1S-4T2X', '1U Rack', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan Gi0/0/5:lan Gi0/0/6:lan', { series: 'Catalyst 8200 / 8300 (SD-WAN edge)', specs: rtRow('Branch / SD-WAN edge', 'Up to 4 Gbps', '4 × GbE + 2 × 10G') }],
    ['RT-CSC83002N2S6T', 'Catalyst C8300-2N2S-6T', '2U Rack', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan Gi0/0/5:lan Gi0/0/6:lan', { series: 'Catalyst 8200 / 8300 (SD-WAN edge)', specs: rtRow('Branch / SD-WAN edge', 'Up to 4 Gbps', '6 × GbE') }],
    ['RT-CSC83002N2S4T2X', 'Catalyst C8300-2N2S-4T2X', '2U Rack', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan Gi0/0/5:lan Gi0/0/6:lan', { series: 'Catalyst 8200 / 8300 (SD-WAN edge)', specs: rtRow('Branch / SD-WAN edge', 'Up to 6 Gbps', '4 × GbE + 2 × 10G') }],
    ['RT-CSSR8200', 'Cisco 8200 Secure Router', '1U Rack', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan', { series: 'Secure Router 8000', specs: rtRow('Secure router', 'Model dependent', 'GbE + modules') }],
    ['RT-CSSR8300', 'Cisco 8300 Secure Router', '1U Rack', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan Gi0/0/5:lan Gi0/0/6:lan', { series: 'Secure Router 8000', specs: rtRow('Secure router', 'Model dependent', 'GbE + modules') }],
    ['RT-CSSR8400', 'Cisco 8400 Secure Router', '2U Rack', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan Gi0/0/5:lan Gi0/0/6:lan', { series: 'Secure Router 8000', specs: rtRow('Secure router', 'Model dependent', '10G modules') }],
    ['RT-CSSR8500', 'Cisco 8500 Secure Router', '2U Rack', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan Gi0/0/5:lan Gi0/0/6:lan', { series: 'Secure Router 8000', specs: rtRow('Secure router', 'Model dependent', '10G / 100G modules') }],
    ['RT-CSC1101', 'ISR 1101', 'Desktop', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan', { series: 'ISR 1000', specs: rtRow('Branch router', 'Up to 1 Gbps', '1 WAN + 4 LAN') }],
    ['RT-CSC1109', 'ISR 1109 (M2M / IoT)', 'Desktop', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan', { series: 'ISR 1000', specs: rtRow('Branch router', 'Up to 1 Gbps', '1 WAN + 4 LAN') }],
    ['RT-CSC1112', 'ISR 1112', 'Desktop', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan', { series: 'ISR 1000', specs: rtRow('Branch router', 'Up to 1 Gbps', '1 WAN + 4 LAN') }],
    ['RT-CSC1113', 'ISR 1113', 'Desktop', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan', { series: 'ISR 1000', specs: rtRow('Branch router', 'Up to 1 Gbps', '1 WAN + 4 LAN') }],
    ['RT-CSC1116', 'ISR 1116', 'Desktop', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan', { series: 'ISR 1000', specs: rtRow('Branch router', 'Up to 1 Gbps', '1 WAN + 4 LAN') }],
    ['RT-CSC1117', 'ISR 1117', 'Desktop', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan', { series: 'ISR 1000', specs: rtRow('Branch router', 'Up to 1 Gbps', '1 WAN + 4 LAN') }],
    ['RT-CSC1121', 'ISR 1121', 'Desktop', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan', { series: 'ISR 1000', specs: rtRow('Branch router', 'Up to 1 Gbps', '1 WAN + 4 LAN') }],
    ['RT-CSC1126', 'ISR 1126', 'Desktop', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan', { series: 'ISR 1000', specs: rtRow('Branch router', 'Up to 1 Gbps', '1 WAN + 4 LAN') }],
    ['RT-CSC1127', 'ISR 1127', 'Desktop', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan', { series: 'ISR 1000', specs: rtRow('Branch router', 'Up to 1 Gbps', '1 WAN + 4 LAN') }],
    ['RT-CSC1131', 'ISR 1131', 'Desktop', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan', { series: 'ISR 1000', specs: rtRow('Branch router', 'Up to 1 Gbps', '1 WAN + 4 LAN') }],
    ['RT-CSC1161', 'ISR 1161', 'Desktop', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan', { series: 'ISR 1000', specs: rtRow('Branch router', 'Up to 1 Gbps', '1 WAN + 4 LAN') }],
    ['RT-CSISR4221', 'ISR 4221 (legacy)', '1U Rack', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan', { series: 'ISR 4000', specs: rtRow('Branch router', '35–75 Mbps', '3 × GbE + modules') }],
    ['RT-CSISR4321', 'ISR 4321 (legacy)', '1U Rack', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan', { series: 'ISR 4000', specs: rtRow('Branch router', '50–100 Mbps', '3 × GbE + modules') }],
    ['RT-CSISR4351', 'ISR 4351 (legacy)', '1U Rack', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan', { series: 'ISR 4000', specs: rtRow('Branch router', '200–400 Mbps', '3 × GbE + modules') }],
    ['RT-CSISR4431', 'ISR 4431 (legacy)', '1U Rack', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan', { series: 'ISR 4000', specs: rtRow('Branch router', '500 Mbps–1 Gbps', '3 × GbE + modules') }],
    ['RT-CSISR4451', 'ISR 4451 (legacy)', '1U Rack', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan', { series: 'ISR 4000', specs: rtRow('Branch router', '1–2 Gbps', '3 × GbE + modules') }],
    ['RT-CSISR4461', 'ISR 4461 (legacy)', '1U Rack', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan', { series: 'ISR 4000', specs: rtRow('Branch router', '1.5–3 Gbps', '3 × GbE + modules') }],
    ['RT-CSC8500L8S4X', 'Catalyst C8500L-8S4X', '1U Rack', 'Te0/0/0:wan Te0/0/1:lan Te0/0/2:lan Te0/0/3:lan Te0/0/4:lan', { series: 'Catalyst 8500', specs: rtRow('WAN aggregation', 'Up to 20 Gbps', '10G / 100G uplinks') }],
    ['RT-CSC850012X', 'Catalyst C8500-12X', '1U Rack', 'Te0/0/0:wan Te0/0/1:lan Te0/0/2:lan Te0/0/3:lan Te0/0/4:lan', { series: 'Catalyst 8500', specs: rtRow('WAN aggregation', 'Up to 20 Gbps', '10G / 100G uplinks') }],
    ['RT-CSC850012X4QC', 'Catalyst C8500-12X4QC', '1U Rack', 'Te0/0/0:wan Te0/0/1:lan Te0/0/2:lan Te0/0/3:lan Te0/0/4:lan', { series: 'Catalyst 8500', specs: rtRow('WAN aggregation', 'Up to 40 Gbps', '10G / 100G uplinks') }],
    ['RT-CSC850020X6C', 'Catalyst C8500-20X6C', '1U Rack', 'Te0/0/0:wan Te0/0/1:lan Te0/0/2:lan Te0/0/3:lan Te0/0/4:lan', { series: 'Catalyst 8500', specs: rtRow('WAN aggregation', 'Up to 100 Gbps', '10G / 100G uplinks') }],
    ['RT-CSASR1001HX', 'ASR 1001-HX', '2U Rack', 'Te0/0/0:wan Te0/0/1:lan Te0/0/2:lan Te0/0/3:lan', { series: 'ASR 1000', specs: rtRow('Aggregation router', '10–200 Gbps', 'Modular') }],
    ['RT-CSASR1002X', 'ASR 1002-X', '2U Rack', 'Te0/0/0:wan Te0/0/1:lan Te0/0/2:lan Te0/0/3:lan', { series: 'ASR 1000', specs: rtRow('Aggregation router', '10–200 Gbps', 'Modular') }],
    ['RT-CSASR1002HX', 'ASR 1002-HX', '2U Rack', 'Te0/0/0:wan Te0/0/1:lan Te0/0/2:lan Te0/0/3:lan', { series: 'ASR 1000', specs: rtRow('Aggregation router', '10–200 Gbps', 'Modular') }],
    ['RT-CSASR1006X', 'ASR 1006-X', 'Rack chassis', 'Te0/0/0:wan Te0/0/1:lan Te0/0/2:lan Te0/0/3:lan', { series: 'ASR 1000', specs: rtRow('Aggregation router', '10–200 Gbps', 'Modular') }],
    ['RT-CSASR1009X', 'ASR 1009-X', 'Rack chassis', 'Te0/0/0:wan Te0/0/1:lan Te0/0/2:lan Te0/0/3:lan', { series: 'ASR 1000', specs: rtRow('Aggregation router', '10–200 Gbps', 'Modular') }],
    ['RT-CSASR1013', 'ASR 1013', 'Rack chassis', 'Te0/0/0:wan Te0/0/1:lan Te0/0/2:lan Te0/0/3:lan', { series: 'ASR 1000', specs: rtRow('Aggregation router', '10–200 Gbps', 'Modular') }],
    ['RT-CSASR9001', 'ASR 9001 (IOS XR)', 'Rack chassis', 'Te0/0/0/0:wan Te0/0/0/1:lan Te0/0/0/2:lan Te0/0/0/3:lan', { series: 'ASR 9000 (IOS XR)', specs: rtRow('Service-provider edge', 'Up to Tbps class', 'Modular line cards') }],
    ['RT-CSASR9901', 'ASR 9901 (IOS XR)', 'Rack chassis', 'Te0/0/0/0:wan Te0/0/0/1:lan Te0/0/0/2:lan Te0/0/0/3:lan', { series: 'ASR 9000 (IOS XR)', specs: rtRow('Service-provider edge', 'Up to Tbps class', 'Modular line cards') }],
    ['RT-CSASR9902', 'ASR 9902 (IOS XR)', 'Rack chassis', 'Te0/0/0/0:wan Te0/0/0/1:lan Te0/0/0/2:lan Te0/0/0/3:lan', { series: 'ASR 9000 (IOS XR)', specs: rtRow('Service-provider edge', 'Up to Tbps class', 'Modular line cards') }],
    ['RT-CSASR9903', 'ASR 9903 (IOS XR)', 'Rack chassis', 'Te0/0/0/0:wan Te0/0/0/1:lan Te0/0/0/2:lan Te0/0/0/3:lan', { series: 'ASR 9000 (IOS XR)', specs: rtRow('Service-provider edge', 'Up to Tbps class', 'Modular line cards') }],
    ['RT-CSASR9904', 'ASR 9904 (IOS XR)', 'Rack chassis', 'Te0/0/0/0:wan Te0/0/0/1:lan Te0/0/0/2:lan Te0/0/0/3:lan', { series: 'ASR 9000 (IOS XR)', specs: rtRow('Service-provider edge', 'Up to Tbps class', 'Modular line cards') }],
    ['RT-CSASR9906', 'ASR 9906 (IOS XR)', 'Rack chassis', 'Te0/0/0/0:wan Te0/0/0/1:lan Te0/0/0/2:lan Te0/0/0/3:lan', { series: 'ASR 9000 (IOS XR)', specs: rtRow('Service-provider edge', 'Up to Tbps class', 'Modular line cards') }],
    ['RT-CSASR9910', 'ASR 9910 (IOS XR)', 'Rack chassis', 'Te0/0/0/0:wan Te0/0/0/1:lan Te0/0/0/2:lan Te0/0/0/3:lan', { series: 'ASR 9000 (IOS XR)', specs: rtRow('Service-provider edge', 'Up to Tbps class', 'Modular line cards') }],
    ['RT-CSASR9912', 'ASR 9912 (IOS XR)', 'Rack chassis', 'Te0/0/0/0:wan Te0/0/0/1:lan Te0/0/0/2:lan Te0/0/0/3:lan', { series: 'ASR 9000 (IOS XR)', specs: rtRow('Service-provider edge', 'Up to Tbps class', 'Modular line cards') }],
    ['RT-CSASR9922', 'ASR 9922 (IOS XR)', 'Rack chassis', 'Te0/0/0/0:wan Te0/0/0/1:lan Te0/0/0/2:lan Te0/0/0/3:lan', { series: 'ASR 9000 (IOS XR)', specs: rtRow('Service-provider edge', 'Up to Tbps class', 'Modular line cards') }],
    ['RT-CSC8101', 'Cisco 8101 (fixed)', '1U / 2U Rack', 'Hu0/0/0/0:wan Hu0/0/0/1:lan Hu0/0/0/2:lan Hu0/0/0/3:lan', { series: 'Cisco 8000', specs: rtRow('SP core router', 'Up to 12.8 Tbps', 'Fixed 100G / 400G') }],
    ['RT-CSC8102', 'Cisco 8102 (fixed)', '1U / 2U Rack', 'Hu0/0/0/0:wan Hu0/0/0/1:lan Hu0/0/0/2:lan Hu0/0/0/3:lan', { series: 'Cisco 8000', specs: rtRow('SP core router', 'Up to 12.8 Tbps', 'Fixed 100G / 400G') }],
    ['RT-CSC8111', 'Cisco 8111 (fixed)', '1U / 2U Rack', 'Hu0/0/0/0:wan Hu0/0/0/1:lan Hu0/0/0/2:lan Hu0/0/0/3:lan', { series: 'Cisco 8000', specs: rtRow('SP core router', 'Up to 12.8 Tbps', 'Fixed 100G / 400G') }],
    ['RT-CSC8201', 'Cisco 8201 (fixed)', '1U / 2U Rack', 'Hu0/0/0/0:wan Hu0/0/0/1:lan Hu0/0/0/2:lan Hu0/0/0/3:lan', { series: 'Cisco 8000', specs: rtRow('SP core router', 'Up to 12.8 Tbps', 'Fixed 100G / 400G') }],
    ['RT-CSC8202', 'Cisco 8202 (fixed)', '1U / 2U Rack', 'Hu0/0/0/0:wan Hu0/0/0/1:lan Hu0/0/0/2:lan Hu0/0/0/3:lan', { series: 'Cisco 8000', specs: rtRow('SP core router', 'Up to 12.8 Tbps', 'Fixed 100G / 400G') }],
    ['RT-CSC8212', 'Cisco 8212 (fixed)', '1U / 2U Rack', 'Hu0/0/0/0:wan Hu0/0/0/1:lan Hu0/0/0/2:lan Hu0/0/0/3:lan', { series: 'Cisco 8000', specs: rtRow('SP core router', 'Up to 12.8 Tbps', 'Fixed 100G / 400G') }],
    ['RT-CSC8804', 'Cisco 8804 (modular)', 'Rack chassis', 'Hu0/0/0/0:wan Hu0/0/0/1:lan Hu0/0/0/2:lan Hu0/0/0/3:lan', { series: 'Cisco 8000', specs: rtRow('SP core router', 'Multi-Tbps', 'Modular line cards') }],
    ['RT-CSC8808', 'Cisco 8808 (modular)', 'Rack chassis', 'Hu0/0/0/0:wan Hu0/0/0/1:lan Hu0/0/0/2:lan Hu0/0/0/3:lan', { series: 'Cisco 8000', specs: rtRow('SP core router', 'Multi-Tbps', 'Modular line cards') }],
    ['RT-CSC8812', 'Cisco 8812 (modular)', 'Rack chassis', 'Hu0/0/0/0:wan Hu0/0/0/1:lan Hu0/0/0/2:lan Hu0/0/0/3:lan', { series: 'Cisco 8000', specs: rtRow('SP core router', 'Multi-Tbps', 'Modular line cards') }],
    ['RT-CSC8818', 'Cisco 8818 (modular)', 'Rack chassis', 'Hu0/0/0/0:wan Hu0/0/0/1:lan Hu0/0/0/2:lan Hu0/0/0/3:lan', { series: 'Cisco 8000', specs: rtRow('SP core router', 'Multi-Tbps', 'Modular line cards') }],
    ['RT-CSNCS540', 'NCS 540 series', 'Rack', 'Te0/0/0/0:wan Te0/0/0/1:lan Te0/0/0/2:lan Te0/0/0/3:lan', { series: 'NCS', specs: rtRow('Metro / SP router', 'Model dependent', '10G / 100G') }],
    ['RT-CSNCS560', 'NCS 560 series', 'Rack', 'Te0/0/0/0:wan Te0/0/0/1:lan Te0/0/0/2:lan Te0/0/0/3:lan', { series: 'NCS', specs: rtRow('Metro / SP router', 'Model dependent', '10G / 100G') }],
    ['RT-CSNCS5000', 'NCS 5000 series', 'Rack', 'Te0/0/0/0:wan Te0/0/0/1:lan Te0/0/0/2:lan Te0/0/0/3:lan', { series: 'NCS', specs: rtRow('Metro / SP router', 'Model dependent', '10G / 100G') }],
    ['RT-CSNCS5500', 'NCS 5500 series', 'Rack', 'Te0/0/0/0:wan Te0/0/0/1:lan Te0/0/0/2:lan Te0/0/0/3:lan', { series: 'NCS', specs: rtRow('Metro / SP router', 'Model dependent', '10G / 100G') }],
    ['RT-CSNCS5700', 'NCS 5700 series', 'Rack', 'Te0/0/0/0:wan Te0/0/0/1:lan Te0/0/0/2:lan Te0/0/0/3:lan', { series: 'NCS', specs: rtRow('Metro / SP router', 'Model dependent', '10G / 100G') }],
    ['RT-CSIR1101', 'Catalyst IR1101 (industrial)', 'DIN / Rugged', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan', { series: 'Industrial', specs: rtRow('Industrial router', 'Model dependent', 'Ruggedised') }],
    ['RT-CSIR1821', 'Catalyst IR1821 (industrial)', 'DIN / Rugged', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan', { series: 'Industrial', specs: rtRow('Industrial router', 'Model dependent', 'Ruggedised') }],
    ['RT-CSIR1831', 'Catalyst IR1831 (industrial)', 'DIN / Rugged', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan', { series: 'Industrial', specs: rtRow('Industrial router', 'Model dependent', 'Ruggedised') }],
    ['RT-CSIR1833', 'Catalyst IR1833 (industrial)', 'DIN / Rugged', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan', { series: 'Industrial', specs: rtRow('Industrial router', 'Model dependent', 'Ruggedised') }],
    ['RT-CSIR1835', 'Catalyst IR1835 (industrial)', 'DIN / Rugged', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan', { series: 'Industrial', specs: rtRow('Industrial router', 'Model dependent', 'Ruggedised') }],
    ['RT-CSIR8140H', 'Catalyst IR8140H (industrial)', 'DIN / Rugged', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan', { series: 'Industrial', specs: rtRow('Industrial router', 'Model dependent', 'Ruggedised') }],
    ['RT-CSIR8340', 'Catalyst IR8340 (industrial)', 'DIN / Rugged', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan Gi0/0/3:lan Gi0/0/4:lan', { series: 'Industrial', specs: rtRow('Industrial router', 'Model dependent', 'Ruggedised') }],
    ['RT-CSC8000V', 'Catalyst 8000V (virtual)', 'Virtual Machine', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan', { series: 'Virtual', specs: rtRow('Virtual router', 'Host dependent', 'VMware / KVM / Hyper-V / cloud') }],
    ['RT-CSLEG800', 'Cisco 800 Series (legacy)', 'Legacy', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan', { series: 'Legacy ISR', specs: rtRow('Legacy ISR / router', 'Legacy', 'Reference') }],
    ['RT-CSLEG900', 'Cisco 900 Series (legacy)', 'Legacy', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan', { series: 'Legacy ISR', specs: rtRow('Legacy ISR / router', 'Legacy', 'Reference') }],
    ['RT-CSLEG1800', 'Cisco 1800 Series (legacy)', 'Legacy', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan', { series: 'Legacy ISR', specs: rtRow('Legacy ISR / router', 'Legacy', 'Reference') }],
    ['RT-CSLEG1900', 'Cisco 1900 Series (legacy)', 'Legacy', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan', { series: 'Legacy ISR', specs: rtRow('Legacy ISR / router', 'Legacy', 'Reference') }],
    ['RT-CSLEG2800', 'Cisco 2800 Series (legacy)', 'Legacy', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan', { series: 'Legacy ISR', specs: rtRow('Legacy ISR / router', 'Legacy', 'Reference') }],
    ['RT-CSLEG2900', 'Cisco 2900 Series (legacy)', 'Legacy', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan', { series: 'Legacy ISR', specs: rtRow('Legacy ISR / router', 'Legacy', 'Reference') }],
    ['RT-CSLEG3800', 'Cisco 3800 Series (legacy)', 'Legacy', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan', { series: 'Legacy ISR', specs: rtRow('Legacy ISR / router', 'Legacy', 'Reference') }],
    ['RT-CSLEG3900', 'Cisco 3900 Series (legacy)', 'Legacy', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan', { series: 'Legacy ISR', specs: rtRow('Legacy ISR / router', 'Legacy', 'Reference') }],
    ['RT-CSLEG7200', 'Cisco 7200 Series (legacy)', 'Legacy', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan', { series: 'Legacy ISR', specs: rtRow('Legacy ISR / router', 'Legacy', 'Reference') }],
    ['RT-CSLEG7600', 'Cisco 7600 Series (legacy)', 'Legacy', 'Gi0/0/0:wan Gi0/0/1:lan Gi0/0/2:lan', { series: 'Legacy ISR', specs: rtRow('Legacy ISR / router', 'Legacy', 'Reference') }],
  ] }, base, { pass: 'cisco', defaultLogin: 'admin / cisco' }));
  reg('juniper-rt', 'router', Object.assign({ label: 'Juniper', fw: 'Junos 23.2R1.13 (emulated)', defHost: 'junos', prompt: () => `${S.cfg.admin.user}@${S.cfg.hostname}> `, serial: () => 'JN' + rnd(10000000, 99999999), portLabel: stripAlpha, palette: PAL('#2f3b34', '#84b135'), list: [
    ['RT-MX204', 'MX204 Router', '1U Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { specs: rtRow('Edge router', '400 Gbps', '4 × 10G (emulated)') }],
    ['RT-VMX', 'vMX (virtual)', 'Virtual Machine', 'ge-0/0/0:wan ge-0/0/1:lan ge-0/0/2:lan', { specs: rtRow('Virtual router', 'Host dependent', '3 × vNIC') }],
    ['RT-JNMX150', 'MX150 Router', '1U Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'MX Series', specs: rtRow('Edge router', 'Up to 20 Gbps', 'Fixed') }],
    ['RT-JNMX304', 'MX304 Router', '2U Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'MX Series', specs: rtRow('Edge router', 'Up to 4.8 Tbps', 'Fixed') }],
    ['RT-JNMX240', 'MX240 Router', 'Rack chassis', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'MX Series', specs: rtRow('Edge / core router', 'Multi-Tbps', 'Modular') }],
    ['RT-JNMX480', 'MX480 Router', 'Rack chassis', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'MX Series', specs: rtRow('Edge / core router', 'Multi-Tbps', 'Modular') }],
    ['RT-JNMX960', 'MX960 Router', 'Rack chassis', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'MX Series', specs: rtRow('Edge / core router', 'Multi-Tbps', 'Modular') }],
    ['RT-JNMX2008', 'MX2008 Router', 'Rack chassis', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'MX Series', specs: rtRow('Edge / core router', 'Multi-Tbps', 'Modular') }],
    ['RT-JNMX2010', 'MX2010 Router', 'Rack chassis', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'MX Series', specs: rtRow('Edge / core router', 'Multi-Tbps', 'Modular') }],
    ['RT-JNMX2020', 'MX2020 Router', 'Rack chassis', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'MX Series', specs: rtRow('Edge / core router', 'Multi-Tbps', 'Modular') }],
    ['RT-JNMX10003', 'MX10003 Router', 'Rack chassis', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'MX Series', specs: rtRow('Edge / core router', 'Multi-Tbps', 'Modular') }],
    ['RT-JNMX10004', 'MX10004 Router', 'Rack chassis', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'MX Series', specs: rtRow('Edge / core router', 'Multi-Tbps', 'Modular') }],
    ['RT-JNMX10008', 'MX10008 Router', 'Rack chassis', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'MX Series', specs: rtRow('Edge / core router', 'Multi-Tbps', 'Modular') }],
    ['RT-JNMX10016', 'MX10016 Router', 'Rack chassis', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'MX Series', specs: rtRow('Edge / core router', 'Multi-Tbps', 'Modular') }],
    ['RT-JNMX5', 'MX5 (legacy)', 'Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'MX Series', specs: rtRow('Edge router', 'Legacy', 'Fixed') }],
    ['RT-JNMX10', 'MX10 (legacy)', 'Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'MX Series', specs: rtRow('Edge router', 'Legacy', 'Fixed') }],
    ['RT-JNMX40', 'MX40 (legacy)', 'Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'MX Series', specs: rtRow('Edge router', 'Legacy', 'Fixed') }],
    ['RT-JNMX80', 'MX80 (legacy)', 'Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'MX Series', specs: rtRow('Edge router', 'Legacy', 'Fixed') }],
    ['RT-JNMX104', 'MX104 (legacy)', 'Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'MX Series', specs: rtRow('Edge router', 'Legacy', 'Fixed') }],
    ['RT-JNACX500', 'ACX500 Router', 'Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'ACX Series', specs: rtRow('Metro / access router', 'Model dependent', 'Fixed') }],
    ['RT-JNACX710', 'ACX710 Router', 'Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'ACX Series', specs: rtRow('Metro / access router', 'Model dependent', 'Fixed') }],
    ['RT-JNACX1100', 'ACX1100 Router', 'Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'ACX Series', specs: rtRow('Metro / access router', 'Model dependent', 'Fixed') }],
    ['RT-JNACX2100', 'ACX2100 Router', 'Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'ACX Series', specs: rtRow('Metro / access router', 'Model dependent', 'Fixed') }],
    ['RT-JNACX2200', 'ACX2200 Router', 'Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'ACX Series', specs: rtRow('Metro / access router', 'Model dependent', 'Fixed') }],
    ['RT-JNACX4000', 'ACX4000 Router', 'Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'ACX Series', specs: rtRow('Metro / access router', 'Model dependent', 'Fixed') }],
    ['RT-JNACX5048', 'ACX5048 Router', 'Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'ACX Series', specs: rtRow('Metro / access router', 'Model dependent', 'Fixed') }],
    ['RT-JNACX5096', 'ACX5096 Router', 'Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'ACX Series', specs: rtRow('Metro / access router', 'Model dependent', 'Fixed') }],
    ['RT-JNACX5448', 'ACX5448 Router', 'Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'ACX Series', specs: rtRow('Metro / access router', 'Model dependent', 'Fixed') }],
    ['RT-JNACX6360', 'ACX6360 Router', 'Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'ACX Series', specs: rtRow('Metro / access router', 'Model dependent', 'Fixed') }],
    ['RT-JNACX7024', 'ACX7024 Router', 'Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'ACX Series', specs: rtRow('Metro / access router', 'Model dependent', 'Fixed') }],
    ['RT-JNACX7024X', 'ACX7024X Router', 'Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'ACX Series', specs: rtRow('Metro / access router', 'Model dependent', 'Fixed') }],
    ['RT-JNACX710032C', 'ACX7100-32C Router', 'Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'ACX Series', specs: rtRow('Metro / access router', 'Model dependent', 'Fixed') }],
    ['RT-JNACX710048L', 'ACX7100-48L Router', 'Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'ACX Series', specs: rtRow('Metro / access router', 'Model dependent', 'Fixed') }],
    ['RT-JNACX7332', 'ACX7332 Router', 'Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'ACX Series', specs: rtRow('Metro / access router', 'Model dependent', 'Fixed') }],
    ['RT-JNACX7348', 'ACX7348 Router', 'Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'ACX Series', specs: rtRow('Metro / access router', 'Model dependent', 'Fixed') }],
    ['RT-JNACX7509', 'ACX7509 Router', 'Rack', 'xe-0/0/0:wan xe-0/0/1:lan xe-0/0/2:lan xe-0/0/3:lan', { series: 'ACX Series', specs: rtRow('Metro / access router', 'Model dependent', 'Fixed') }],
    ['RT-JNPTX1000', 'PTX1000 Router', 'Rack', 'et-0/0/0:wan et-0/0/1:lan et-0/0/2:lan et-0/0/3:lan', { series: 'PTX Series', specs: rtRow('Packet transport router', 'Multi-Tbps', '100G / 400G') }],
    ['RT-JNPTX3000', 'PTX3000 Router', 'Rack', 'et-0/0/0:wan et-0/0/1:lan et-0/0/2:lan et-0/0/3:lan', { series: 'PTX Series', specs: rtRow('Packet transport router', 'Multi-Tbps', '100G / 400G') }],
    ['RT-JNPTX5000', 'PTX5000 Router', 'Rack', 'et-0/0/0:wan et-0/0/1:lan et-0/0/2:lan et-0/0/3:lan', { series: 'PTX Series', specs: rtRow('Packet transport router', 'Multi-Tbps', '100G / 400G') }],
    ['RT-JNPTX1000136MR', 'PTX10001-36MR Router', 'Rack', 'et-0/0/0:wan et-0/0/1:lan et-0/0/2:lan et-0/0/3:lan', { series: 'PTX Series', specs: rtRow('Packet transport router', 'Multi-Tbps', '100G / 400G') }],
    ['RT-JNPTX1000236QDD', 'PTX10002-36QDD Router', 'Rack', 'et-0/0/0:wan et-0/0/1:lan et-0/0/2:lan et-0/0/3:lan', { series: 'PTX Series', specs: rtRow('Packet transport router', 'Multi-Tbps', '100G / 400G') }],
    ['RT-JNPTX10003', 'PTX10003 Router', 'Rack', 'et-0/0/0:wan et-0/0/1:lan et-0/0/2:lan et-0/0/3:lan', { series: 'PTX Series', specs: rtRow('Packet transport router', 'Multi-Tbps', '100G / 400G') }],
    ['RT-JNPTX10004', 'PTX10004 Router', 'Rack', 'et-0/0/0:wan et-0/0/1:lan et-0/0/2:lan et-0/0/3:lan', { series: 'PTX Series', specs: rtRow('Packet transport router', 'Multi-Tbps', '100G / 400G') }],
    ['RT-JNPTX10008', 'PTX10008 Router', 'Rack', 'et-0/0/0:wan et-0/0/1:lan et-0/0/2:lan et-0/0/3:lan', { series: 'PTX Series', specs: rtRow('Packet transport router', 'Multi-Tbps', '100G / 400G') }],
    ['RT-JNPTX10016', 'PTX10016 Router', 'Rack', 'et-0/0/0:wan et-0/0/1:lan et-0/0/2:lan et-0/0/3:lan', { series: 'PTX Series', specs: rtRow('Packet transport router', 'Multi-Tbps', '100G / 400G') }],
    ['RT-JNSSR120', 'SSR120 Session Smart Router', 'Desktop', 'ge-0/0/0:wan ge-0/0/1:lan ge-0/0/2:lan ge-0/0/3:lan ge-0/0/4:lan', { series: 'Branch / SD-WAN', specs: rtRow('SD-WAN branch router', 'Up to 1 Gbps', 'GbE') }],
    ['RT-JNSSR130', 'SSR130 Session Smart Router', 'Desktop', 'ge-0/0/0:wan ge-0/0/1:lan ge-0/0/2:lan ge-0/0/3:lan ge-0/0/4:lan', { series: 'Branch / SD-WAN', specs: rtRow('SD-WAN branch router', 'Up to 1 Gbps', 'GbE') }],
    ['RT-JNSSR140', 'SSR140 Session Smart Router', 'Desktop', 'ge-0/0/0:wan ge-0/0/1:lan ge-0/0/2:lan ge-0/0/3:lan ge-0/0/4:lan', { series: 'Branch / SD-WAN', specs: rtRow('SD-WAN branch router', 'Up to 1 Gbps', 'GbE') }],
    ['RT-JNSSR150', 'SSR150 Session Smart Router', 'Desktop', 'ge-0/0/0:wan ge-0/0/1:lan ge-0/0/2:lan ge-0/0/3:lan ge-0/0/4:lan', { series: 'Branch / SD-WAN', specs: rtRow('SD-WAN branch router', 'Up to 1 Gbps', 'GbE') }],
    ['RT-JNSRX300', 'SRX300 (router + firewall)', 'Desktop', 'ge-0/0/0:wan ge-0/0/1:lan ge-0/0/2:lan ge-0/0/3:lan ge-0/0/4:lan', { series: 'Branch / SD-WAN', specs: rtRow('Branch router / firewall', 'Up to 1 Gbps', 'GbE') }],
    ['RT-JNSRX320', 'SRX320 (router + firewall)', 'Desktop', 'ge-0/0/0:wan ge-0/0/1:lan ge-0/0/2:lan ge-0/0/3:lan ge-0/0/4:lan', { series: 'Branch / SD-WAN', specs: rtRow('Branch router / firewall', 'Up to 1 Gbps', 'GbE') }],
    ['RT-JNSRX340', 'SRX340 (router + firewall)', 'Desktop', 'ge-0/0/0:wan ge-0/0/1:lan ge-0/0/2:lan ge-0/0/3:lan ge-0/0/4:lan', { series: 'Branch / SD-WAN', specs: rtRow('Branch router / firewall', 'Up to 1 Gbps', 'GbE') }],
    ['RT-JNSRX345', 'SRX345 (router + firewall)', 'Desktop', 'ge-0/0/0:wan ge-0/0/1:lan ge-0/0/2:lan ge-0/0/3:lan ge-0/0/4:lan', { series: 'Branch / SD-WAN', specs: rtRow('Branch router / firewall', 'Up to 1 Gbps', 'GbE') }],
    ['RT-JNSRX380', 'SRX380 (router + firewall)', 'Desktop', 'ge-0/0/0:wan ge-0/0/1:lan ge-0/0/2:lan ge-0/0/3:lan ge-0/0/4:lan', { series: 'Branch / SD-WAN', specs: rtRow('Branch router / firewall', 'Up to 1 Gbps', 'GbE') }],
    ['RT-JNCRPD', 'cRPD (containerised)', 'Virtual Machine', 'ge-0/0/0:wan ge-0/0/1:lan ge-0/0/2:lan', { series: 'Virtual', specs: rtRow('Virtual router', 'Host dependent', 'vNIC') }],
    ['RT-JNVSRX', 'vSRX (virtual)', 'Virtual Machine', 'ge-0/0/0:wan ge-0/0/1:lan ge-0/0/2:lan', { series: 'Virtual', specs: rtRow('Virtual router', 'Host dependent', 'vNIC') }],
  ] }, base, { pass: 'juniper123', defaultLogin: 'admin / juniper123' }));
  reg('mikrotik-rt', 'router', Object.assign({ label: 'MikroTik', fw: 'RouterOS 7.13 (emulated)', defHost: 'MikroTik', prompt: () => `[admin@${S.cfg.hostname}] > `, serial: () => 'HE' + rnd(100000000, 999999999), portLabel: n => n.replace(/^ether/, '').slice(0, 5), palette: PAL('#2b2f35', '#4d8bf5'), list: [
    ['RT-HEX', 'hEX (RB750Gr3)', 'Desktop', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan', { specs: rtRow('SOHO router', '1 Gbps', '5 × GbE') }],
    ['RT-CCR2004', 'CCR2004-16G-2S+', '1U Rack', 'ether1:wan ether2:lan ether3:lan ether4:lan sfp1:lan', { specs: rtRow('Carrier-class router', '25 Gbps', '16 × GbE + 2 SFP+') }],
    ['RT-MTCCR200416G2SPC', 'CCR2004-16G-2S+PC', 'Desktop', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan ether6:lan ether7:lan ether8:lan sfp1:lan sfp2:lan', { series: 'CCR2004', specs: rtRow('Router', '25 Gbps', '16 × GbE + 2 SFP+') }],
    ['RT-MTCCR20041G12S2XS', 'CCR2004-1G-12S+2XS', '1U Rack', 'ether1:wan sfp1:lan sfp2:lan sfp3:lan sfp4:lan', { series: 'CCR2004', specs: rtRow('Router', 'Up to 100 Gbps', '1 × GbE + 12 SFP+ + 2 × 25G') }],
    ['RT-MTCCR20041G2XSPCIE', 'CCR2004-1G-2XS-PCIe', 'PCIe card', 'ether1:wan sfp1:lan sfp2:lan', { series: 'CCR2004', specs: rtRow('Router', 'Up to 50 Gbps', '1 × GbE + 2 × 25G') }],
    ['RT-MTCCR211612G4S', 'CCR2116-12G-4S+', '1U Rack', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan ether6:lan ether7:lan ether8:lan sfp1:lan sfp2:lan sfp3:lan sfp4:lan', { series: 'CCR2116', specs: rtRow('Router', 'Up to 50 Gbps', '12 × GbE + 4 SFP+') }],
    ['RT-MTCCR22161G12XS2XQ', 'CCR2216-1G-12XS-2XQ', '1U Rack', 'ether1:wan sfp1:lan sfp2:lan sfp3:lan sfp4:lan', { series: 'CCR2216', specs: rtRow('Router', 'Up to 200 Gbps', '12 × 25G + 2 × 100G') }],
    ['RT-MTCCR1009', 'CCR1009 (legacy)', '1U Rack', 'ether1:wan ether2:lan ether3:lan ether4:lan sfp1:lan sfp2:lan', { series: 'CCR1000 (legacy)', specs: rtRow('Router', 'Legacy', '8 × GbE + SFP+') }],
    ['RT-MTCCR1016', 'CCR1016 (legacy)', '1U Rack', 'ether1:wan ether2:lan ether3:lan ether4:lan sfp1:lan sfp2:lan', { series: 'CCR1000 (legacy)', specs: rtRow('Router', 'Legacy', '12 × GbE + SFP+') }],
    ['RT-MTCCR1036', 'CCR1036 (legacy)', '1U Rack', 'ether1:wan ether2:lan ether3:lan ether4:lan sfp1:lan sfp2:lan', { series: 'CCR1000 (legacy)', specs: rtRow('Router', 'Legacy', '12 × GbE + SFP+') }],
    ['RT-MTCCR1072', 'CCR1072 (legacy)', '1U Rack', 'ether1:wan ether2:lan ether3:lan ether4:lan sfp1:lan sfp2:lan', { series: 'CCR1000 (legacy)', specs: rtRow('Router', 'Legacy', '8 × SFP+') }],
    ['RT-MTRB5009UGSIN', 'RB5009UG+S+IN', 'Desktop', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan ether6:lan ether7:lan ether8:lan sfp1:lan', { series: 'RB5009', specs: rtRow('Router', 'Up to 10 Gbps', '7 × GbE + 2.5G + SFP+') }],
    ['RT-MTRB5009UPRSIN', 'RB5009UPr+S+IN (PoE+)', 'Desktop', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan ether6:lan ether7:lan ether8:lan sfp1:lan', { series: 'RB5009', specs: rtRow('Router', 'Up to 10 Gbps', 'PoE+ on ports') }],
    ['RT-MTRB4011IGSRM', 'RB4011iGS+RM', '1U Rack', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan ether6:lan ether7:lan ether8:lan sfp1:lan', { series: 'RB4011', specs: rtRow('Router', 'Up to 10 Gbps', '10 × GbE + SFP+') }],
    ['RT-MTRB4011IGS5HACQ2HNDIN', 'RB4011iGS+5HacQ2HnD-IN (Wi-Fi)', 'Desktop', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan ether6:lan ether7:lan ether8:lan sfp1:lan', { series: 'RB4011', specs: rtRow('Router', 'Up to 10 Gbps', '10 × GbE + SFP+, Wi-Fi') }],
    ['RT-MTRB1100AHX4', 'RB1100AHx4', '1U Rack', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan ether6:lan ether7:lan ether8:lan', { series: 'RB1100 / RB3011', specs: rtRow('Router', 'Up to 7 Gbps', '13 × GbE') }],
    ['RT-MTRB1100AHX4DUDE', 'RB1100AHx4 Dude Edition', '1U Rack', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan ether6:lan ether7:lan ether8:lan', { series: 'RB1100 / RB3011', specs: rtRow('Router', 'Up to 7 Gbps', '13 × GbE + SSD') }],
    ['RT-MTRB3011UIASRM', 'RB3011UiAS-RM', '1U Rack', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan ether6:lan ether7:lan ether8:lan sfp1:lan', { series: 'RB1100 / RB3011', specs: rtRow('Router', 'Up to 3 Gbps', '10 × GbE + SFP') }],
    ['RT-MTL009UIGSRM', 'L009UiGS-RM', '1U Rack', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan ether6:lan ether7:lan ether8:lan sfp1:lan', { series: 'L009', specs: rtRow('Router', 'Up to 3 Gbps', '8 × GbE + SFP') }],
    ['RT-MTL009UIGS2HAXDIN', 'L009UiGS-2HaxD-IN (Wi-Fi 6)', 'Desktop', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan ether6:lan ether7:lan ether8:lan sfp1:lan', { series: 'L009', specs: rtRow('Router', 'Up to 3 Gbps', '8 × GbE + SFP, Wi-Fi 6') }],
    ['RT-MTHEXE50UG', 'hEX refresh (E50UG)', 'Desktop', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan', { series: 'hEX', specs: rtRow('Router', 'Up to 3 Gbps', '5 × GbE') }],
    ['RT-MTHEXS', 'hEX S (RB760iGS)', 'Desktop', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan sfp1:lan', { series: 'hEX', specs: rtRow('Router', 'Up to 2 Gbps', '5 × GbE + SFP') }],
    ['RT-MTHEXPOE', 'hEX PoE (RB960PGS)', 'Desktop', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan sfp1:lan', { series: 'hEX', specs: rtRow('Router', 'Up to 2 Gbps', '5 × GbE PoE + SFP') }],
    ['RT-MTHEXLITE', 'hEX lite (RB750r2)', 'Desktop', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan', { series: 'hEX', specs: rtRow('Router', 'Up to 100 Mbps', '5 × FE') }],
    ['RT-MTHAPAX2', 'hAP ax2 (C52iG-5HaxD2HaxD)', 'Desktop', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan', { series: 'hAP', specs: rtRow('Router', 'Up to 1 Gbps', '5 × GbE, Wi-Fi 6') }],
    ['RT-MTHAPAX3', 'hAP ax3 (C53UiG+5HPaxD2HPaxD)', 'Desktop', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan', { series: 'hAP', specs: rtRow('Router', 'Up to 1 Gbps', '5 × GbE, Wi-Fi 6') }],
    ['RT-MTHAPAXLITE', 'hAP ax lite', 'Desktop', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan', { series: 'hAP', specs: rtRow('Router', 'Up to 1 Gbps', '5 × GbE, Wi-Fi 6') }],
    ['RT-MTHAPAC2', 'hAP ac2', 'Desktop', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan', { series: 'hAP', specs: rtRow('Router', 'Up to 1 Gbps', '5 × GbE, Wi-Fi 5') }],
    ['RT-MTHAPAC3', 'hAP ac3', 'Desktop', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan', { series: 'hAP', specs: rtRow('Router', 'Up to 1 Gbps', '5 × GbE, Wi-Fi 5') }],
    ['RT-MTPOWERBOX', 'PowerBox', 'Outdoor', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan', { series: 'Outdoor / rugged', specs: rtRow('Router', 'Up to 1 Gbps', '5 × GbE, weatherproof') }],
    ['RT-MTPOWERBOXPRO', 'PowerBox Pro', 'Outdoor', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan sfp1:lan', { series: 'Outdoor / rugged', specs: rtRow('Router', 'Up to 1 Gbps', '5 × GbE PoE + SFP') }],
    ['RT-MTNETPOWER', 'netPower', 'Outdoor', 'ether1:wan ether2:lan ether3:lan ether4:lan sfp1:lan sfp2:lan', { series: 'Outdoor / rugged', specs: rtRow('Router', 'Up to 10 Gbps', 'Rugged PoE') }],
    ['RT-MTCHATEAULTE', 'Chateau LTE / 5G Series', 'Desktop', 'ether1:wan ether2:lan ether3:lan ether4:lan ether5:lan', { series: 'Outdoor / rugged', specs: rtRow('Router', 'Up to 1 Gbps', '5 × GbE + LTE / 5G') }],
    ['RT-MTCHR', 'CHR (Cloud Hosted Router)', 'Virtual Machine', 'ether1:wan ether2:lan ether3:lan', { series: 'Virtual', specs: rtRow('Router', 'Host dependent', 'vNIC') }],
  ] }, base, { pass: '', defaultLogin: 'admin / (blank)' }));
  reg('tplink-rt', 'router', Object.assign({ label: 'TP-Link Omada', fw: '2.1.0 Build 20230712 (router, emulated)', defHost: 'ER-Router', serial: () => '22' + rnd(10000000, 99999999), palette: PAL('#1c2024', '#4acbd6'), list: [
    ['RT-ER605', 'ER605 Multi-WAN VPN Router', 'Desktop', 'WAN:wan LAN1:lan LAN2:lan LAN3:lan', { specs: rtRow('Multi-WAN router', '900 Mbps', '1 WAN + 3 LAN/WAN') }],
    ['RT-ER7206', 'ER7206 Multi-WAN VPN Router', '1U Rack', 'WAN1:wan WAN2:wan LAN1:lan LAN2:lan LAN3:lan LAN4:lan', { specs: rtRow('Multi-WAN router', '1 Gbps', '6 × GbE') }],
    ['RT-TLER707M2', 'ER707-M2 Multi-Gig VPN Router', 'Desktop', 'WAN:wan LAN1:lan LAN2:lan LAN3:lan LAN4:lan SFP:wan', { series: 'Omada VPN routers', specs: rtRow('VPN router', '2.5 Gbps', '2 × 2.5G, 4 × GbE, SFP') }],
    ['RT-TLER7212PC', 'ER7212PC 3-in-1 VPN Router + Controller', '1U Rack', 'WAN1:wan WAN2:wan LAN1:lan LAN2:lan LAN3:lan LAN4:lan', { series: 'Omada VPN routers', specs: rtRow('VPN router', '1 Gbps', 'Router + controller + 8-port PoE+ switch') }],
    ['RT-TLER7406', 'ER7406 Gigabit VPN Gateway', '1U Rack', 'WAN1:wan WAN2:wan LAN1:lan LAN2:lan LAN3:lan LAN4:lan', { series: 'Omada VPN routers', specs: rtRow('VPN router', '2 Gbps', '1U gigabit gateway') }],
    ['RT-TLER7412M2', 'ER7412-M2 Multi-Gig VPN Gateway', '1U Rack', 'WAN1:wan WAN2:wan LAN1:lan LAN2:lan LAN3:lan LAN4:lan', { series: 'Omada VPN routers', specs: rtRow('VPN router', 'Up to 5 Gbps', '2 × 2.5G, 10 × GbE') }],
    ['RT-TLER8411', 'ER8411 10G VPN Gateway', '1U Rack', 'WAN1:wan WAN2:wan LAN1:lan LAN2:lan LAN3:lan LAN4:lan', { series: 'Omada VPN routers', specs: rtRow('VPN router', 'Up to 10 Gbps', '2 × 10G SFP+, SFP, 8 × GbE, dual PSU') }],
  ] }, base));
  reg('ubnt-rt', 'router', Object.assign({ label: 'Ubiquiti EdgeRouter', fw: 'EdgeOS v2.0.9 (emulated)', defHost: 'ubnt', prompt: () => `admin@${S.cfg.hostname}:~$ `, serial: () => 'FC' + rnd(1000000, 9999999), portLabel: n => n.replace(/^eth/, ''), palette: PAL('#3a4048', '#0559c9'), list: [
    ['RT-ERX', 'EdgeRouter X (ER-X)', 'Desktop', 'eth0:wan eth1:lan eth2:lan eth3:lan eth4:lan', { specs: rtRow('SOHO router', '1 Gbps', '5 × GbE') }],
    ['RT-ER4', 'EdgeRouter 4 (ER-4)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan', { specs: rtRow('Branch router', '3.4 Gbps', '3 × GbE + SFP') }],
    ['RT-UBERXSFP', 'EdgeRouter X SFP (ER-X-SFP)', 'Desktop', 'eth0:wan eth1:lan eth2:lan eth3:lan eth4:lan eth5:lan', { series: 'EdgeRouter desktop', specs: rtRow('Router', '1 Gbps', '5 × GbE PoE + SFP') }],
    ['RT-UBER6P', 'EdgeRouter 6P (ER-6P)', 'Desktop', 'eth0:wan eth1:lan eth2:lan eth3:lan eth4:lan eth5:lan', { series: 'EdgeRouter desktop', specs: rtRow('Router', '~3 Gbps', '5 × GbE PoE + SFP') }],
    ['RT-UBER10X', 'EdgeRouter 10X (ER-10X)', 'Desktop', 'eth0:wan eth1:lan eth2:lan eth3:lan eth4:lan eth5:lan eth6:lan eth7:lan eth8:lan eth9:lan', { series: 'EdgeRouter desktop', specs: rtRow('Router', '~1 Gbps', '10 × GbE') }],
    ['RT-UBER12', 'EdgeRouter 12 (ER-12)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan eth4:lan eth5:lan eth6:lan eth7:lan eth8:lan eth9:lan eth10:lan eth11:lan', { series: 'EdgeRouter rackmount', specs: rtRow('Router', '~3 Gbps', '10 × GbE + 2 SFP') }],
    ['RT-UBER12P', 'EdgeRouter 12P (ER-12P)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan eth4:lan eth5:lan eth6:lan eth7:lan eth8:lan eth9:lan eth10:lan eth11:lan', { series: 'EdgeRouter rackmount', specs: rtRow('Router', '~3 Gbps', '10 × GbE PoE + 2 SFP') }],
    ['RT-UBER8XG', 'EdgeRouter Infinity (ER-8-XG)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan eth4:lan eth5:lan eth6:lan eth7:lan eth8:lan', { series: 'EdgeRouter rackmount', specs: rtRow('Router', '~10 Gbps', '8 × 10G SFP+ + GbE') }],
    ['RT-UBEPR6', 'EdgePoint R6 (EP-R6)', 'Outdoor', 'eth0:wan eth1:lan eth2:lan eth3:lan eth4:lan eth5:lan', { series: 'EdgePoint (outdoor)', specs: rtRow('Router', '~1 Gbps', '5 × GbE PoE + SFP, weatherproof') }],
    ['RT-UBEPR8', 'EdgePoint R8 (EP-R8)', 'Outdoor', 'eth0:wan eth1:lan eth2:lan eth3:lan eth4:lan eth5:lan eth6:lan eth7:lan', { series: 'EdgePoint (outdoor)', specs: rtRow('Router', '~3 Gbps', '6 × GbE PoE + 2 SFP+, weatherproof') }],
    ['RT-UBERLITE3', 'EdgeRouter Lite (ERLite-3, legacy)', 'Desktop', 'eth0:wan eth1:lan eth2:lan', { series: 'Legacy EdgeRouter', specs: rtRow('Router', 'Legacy', '3 × GbE') }],
    ['RT-UBERPOE5', 'EdgeRouter PoE (ERPoE-5, legacy)', 'Desktop', 'eth0:wan eth1:lan eth2:lan eth3:lan eth4:lan', { series: 'Legacy EdgeRouter', specs: rtRow('Router', 'Legacy', '5 × GbE PoE') }],
    ['RT-UBER8', 'EdgeRouter 8 (ER-8, legacy)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan eth4:lan eth5:lan eth6:lan eth7:lan', { series: 'Legacy EdgeRouter', specs: rtRow('Router', 'Legacy', '8 × GbE') }],
    ['RT-UBERPRO8', 'EdgeRouter Pro (ERPro-8, legacy)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan eth4:lan eth5:lan eth6:lan eth7:lan eth8:lan eth9:lan', { series: 'Legacy EdgeRouter', specs: rtRow('Router', 'Legacy', '8 × GbE + 2 SFP') }],
    ['RT-UBUISPR', 'UISP Router (UISP-R)', 'Desktop', 'eth0:wan eth1:lan eth2:lan eth3:lan eth4:lan eth5:lan eth6:lan eth7:lan eth8:lan', { series: 'UISP', specs: rtRow('Router', '~3.5 Gbps', '8 × GbE PoE + SFP') }],
    ['RT-UBUISPRPRO', 'UISP Router Pro (UISP-R-Pro)', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan eth4:lan eth5:lan eth6:lan eth7:lan eth8:lan eth9:lan eth10:lan eth11:lan eth12:lan', { series: 'UISP', specs: rtRow('Router', '~10 Gbps', '9 × GbE + 4 × 10G SFP+') }],
    ['RT-UBUISPCONSOLE', 'UISP Console', '1U Rack', 'eth0:wan eth1:lan eth2:lan eth3:lan eth4:lan eth5:lan eth6:lan eth7:lan eth8:lan eth9:lan eth10:lan eth11:lan eth12:lan', { series: 'UISP', specs: rtRow('Router', '~10 Gbps', 'Controller + 10G router') }],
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
  // IP cameras
  const camRow = (t, res, ext) => [['Type', t], ['Resolution', res], ['Features', ext], ['Protocols', 'ONVIF, RTSP']];
  const C1 = 'LAN:lan';
  reg('hik-cam', 'camera', Object.assign({ label: 'Hikvision', fw: 'V5.7.15 build 230101 (camera, emulated)', defHost: 'DS-Camera', serial: () => 'DS-' + rnd(1000000, 9999999) + 'WD', palette: PAL('#26292e', '#e60012'), list: [
    ['CAM-HIK-2CD2143', 'DS-2CD2143G2 4MP Dome', 'Dome', C1, { specs: camRow('Dome', '4 MP', 'IR 30 m, PoE') }],
    ['CAM-HIK-2CD2T47', 'DS-2CD2T47G2 4MP Bullet', 'Bullet', C1, { specs: camRow('Bullet', '4 MP', 'ColorVu, IR 60 m') }],
    ['CAM-HIK-2DE2A', 'DS-2DE2A404 PTZ', 'PTZ', C1, { specs: camRow('PTZ', '4 MP', '4x optical zoom') }],
  ] }, base, { pass: 'admin', defaultLogin: 'admin / admin' }));
  reg('dahua-cam', 'camera', Object.assign({ label: 'Dahua', fw: 'V2.800.0000000.0 (camera, emulated)', defHost: 'IPC-Camera', serial: () => rnd(1, 9) + 'K' + rnd(10000000, 99999999) + 'PAG', palette: PAL('#202428', '#e8590c'), list: [
    ['CAM-DAH-HDW2431', 'IPC-HDW2431T Eyeball', 'Dome', C1, { specs: camRow('Eyeball dome', '4 MP', 'IR 30 m, PoE') }],
    ['CAM-DAH-HFW5442', 'IPC-HFW5442T Bullet', 'Bullet', C1, { specs: camRow('Bullet', '4 MP', 'WizMind AI') }],
    ['CAM-DAH-SD49', 'SD49225 PTZ', 'PTZ', C1, { specs: camRow('PTZ', '2 MP', '25x optical zoom') }],
  ] }, base, { pass: 'admin', defaultLogin: 'admin / admin' }));
  reg('axis-cam', 'camera', Object.assign({ label: 'Axis', fw: 'AXIS OS 11.8 (camera, emulated)', defHost: 'axis-cam', serial: () => 'B8A44F' + rnd(100000, 999999), palette: PAL('#2b2f35', '#ffcb05'), list: [
    ['CAM-AXIS-P3265', 'AXIS P3265-LVE Dome', 'Dome', C1, { specs: camRow('Dome', '2 MP', 'Lightfinder, IK10') }],
    ['CAM-AXIS-M2036', 'AXIS M2036-LE Bullet', 'Bullet', C1, { specs: camRow('Bullet', '4 MP', 'OptimizedIR') }],
    ['CAM-AXIS-Q6135', 'AXIS Q6135-LE PTZ', 'PTZ', C1, { specs: camRow('PTZ', '2 MP', '32x optical zoom') }],
  ] }, base, { pass: 'root', defaultLogin: 'root / (blank)' }));
  reg('uvc-cam', 'camera', Object.assign({ label: 'Ubiquiti UniFi Protect', fw: 'UniFi Protect 4.0 (camera, emulated)', defHost: 'UVC-G4', serial: () => '70A741' + rnd(100000, 999999), palette: PAL('#3a4048', '#0559c9'), list: [
    ['CAM-UVC-G5-BULLET', 'UVC G5 Bullet', 'Bullet', C1, { specs: camRow('Bullet', '2K (5 MP)', 'PoE, local storage via NVR') }],
    ['CAM-UVC-G5-DOME', 'UVC G5 Dome', 'Dome', C1, { specs: camRow('Dome', '2K (5 MP)', 'PoE, IR') }],
    ['CAM-UVC-G4-PTZ', 'UVC G4 PTZ', 'PTZ', C1, { specs: camRow('PTZ', '4K', '22x digital zoom') }],
  ] }, base, { pass: 'ubnt', defaultLogin: 'ubnt / ubnt' }));
  reg('hanwha-cam', 'camera', Object.assign({ label: 'Hanwha Vision', fw: '2.20.00 (Wisenet, emulated)', defHost: 'Wisenet', serial: () => 'ZDK' + rnd(10000, 99999) + 'H' + rnd(100000, 999999), palette: PAL('#1d2733', '#f58220'), list: [
    ['CAM-HAN-QND', 'Wisenet Q QND-8080R Dome', 'Dome', C1, { specs: camRow('Dome', '5 MP', 'WiseStream III') }],
    ['CAM-HAN-XNO', 'Wisenet X XNO-8080R Bullet', 'Bullet', C1, { specs: camRow('Bullet', '5 MP', 'AI object detection') }],
  ] }, base, { pass: '', defaultLogin: 'admin / (blank)' }));
  // access control
  const acsRow = (t, d, ext) => [['Type', t], ['Doors', d], ['Readers', ext], ['Protocols', 'OSDP / Wiegand']];
  const A4 = 'LAN:lan RS485:lan';
  reg('hid-acs', 'acs', Object.assign({ label: 'HID', fw: 'VertX EVO 4.2 (controller, emulated)', defHost: 'HID-EVO', serial: () => 'V' + rnd(10000000, 99999999), palette: PAL('#1d2733', '#0a63c9'), list: [
    ['ACS-HID-EH400', 'HID EDGE EVO EH400', 'Door controller', A4, { specs: acsRow('IP door controller', '1', '2 readers (OSDP)') }],
    ['ACS-HID-V2000', 'HID VertX EVO V2000', 'Door controller', A4, { specs: acsRow('IP door controller', '2', '4 readers (OSDP)') }],
    ['ACS-HID-SIGNO', 'HID Signo 20 Reader', 'Reader', 'LAN:lan', { specs: acsRow('Smart card reader', '1', 'OSDP / Wiegand out') }],
  ] }, base, { pass: 'admin', defaultLogin: 'admin / admin' }));
  reg('hik-acs', 'acs', Object.assign({ label: 'Hikvision', fw: 'V3.2.1 (access, emulated)', defHost: 'DS-K2604', serial: () => 'DS-K' + rnd(1000000, 9999999), palette: PAL('#26292e', '#e60012'), list: [
    ['ACS-HIK-K2601', 'DS-K2601 1-Door Controller', 'Door controller', A4, { specs: acsRow('IP door controller', '1', '2 readers') }],
    ['ACS-HIK-K2604', 'DS-K2604 4-Door Controller', 'Door controller', A4, { specs: acsRow('IP door controller', '4', '8 readers') }],
  ] }, base, { pass: 'admin', defaultLogin: 'admin / admin' }));
  reg('paxton-acs', 'acs', Object.assign({ label: 'Paxton', fw: 'Net2 6.7 (controller, emulated)', defHost: 'Net2-Plus', serial: () => 'PX' + rnd(1000000, 9999999), palette: PAL('#2f3a42', '#c8102e'), list: [
    ['ACS-PAX-N2PLUS', 'Net2 plus Door Controller', 'Door controller', A4, { specs: acsRow('IP door controller', '1', '2 readers') }],
    ['ACS-PAX-N2ENT', 'Net2 Entry Panel', 'Entry panel', 'LAN:lan', { specs: acsRow('Video entry panel', '1', 'Built-in reader + camera') }],
  ] }, base, { pass: 'admin', defaultLogin: 'admin / admin' }));
  reg('honeywell-acs', 'acs', Object.assign({ label: 'Honeywell', fw: 'NetAXS-123 5.1 (emulated)', defHost: 'NetAXS', serial: () => 'NA' + rnd(1000000, 9999999), palette: PAL('#3a4048', '#e03131'), list: [
    ['ACS-HON-NETAXS', 'NetAXS-123 Controller', 'Door controller', A4, { specs: acsRow('IP door controller', '1-3', '6 readers') }],
    ['ACS-HON-PRO3200', 'Pro-Watch PW-6000', 'Door controller', A4, { specs: acsRow('Panel', '2', '4 readers') }],
  ] }, base, { pass: 'admin', defaultLogin: 'admin / admin' }));
  reg('suprema-acs', 'acs', Object.assign({ label: 'Suprema', fw: 'CoreStation 1.8 (emulated)', defHost: 'CoreStation', serial: () => 'CS' + rnd(100000000, 999999999), palette: PAL('#1c2024', '#00a1e0'), list: [
    ['ACS-SUP-CS40', 'CoreStation CS-40', 'Controller', A4, { specs: acsRow('Central controller', '4', '8 readers') }],
  ] }, base, { pass: 'admin', defaultLogin: 'admin / admin' }));
  // biometric devices
  const bioRow = (m, cap, ext) => [['Modality', m], ['Capacity', cap], ['Features', ext], ['Output', 'OSDP / Wiegand / TCP']];
  reg('zk-bio', 'bio', Object.assign({ label: 'ZKTeco', fw: 'Ver 8.0.4 (biometric, emulated)', defHost: 'ZK-Terminal', serial: () => 'CKP' + rnd(1000000, 9999999), palette: PAL('#202428', '#2ea44f'), list: [
    ['BIO-ZK-F18', 'ZKTeco F18 Fingerprint', 'Terminal', 'LAN:lan', { mod: 'Fingerprint', specs: bioRow('Fingerprint', '3,000 users', 'Wiegand, RS485') }],
    ['BIO-ZK-SF1000', 'ZKTeco SpeedFace-V5L', 'Terminal', 'LAN:lan', { mod: 'Face', specs: bioRow('Face + palm', '6,000 users', 'Visible-light, temp scan') }],
    ['BIO-ZK-PROFACE', 'ZKTeco ProFace X', 'Terminal', 'LAN:lan', { mod: 'Face', specs: bioRow('Face', '6,000 users', 'Wiegand, Wi-Fi') }],
  ] }, base, { pass: 'admin', defaultLogin: 'admin / 123456' }));
  reg('suprema-bio', 'bio', Object.assign({ label: 'Suprema', fw: 'BioStar 2 FW 1.9 (emulated)', defHost: 'BioStation', serial: () => 'S' + rnd(100000000, 999999999), palette: PAL('#1c2024', '#00a1e0'), list: [
    ['BIO-SUP-BS3', 'BioStation 3', 'Terminal', 'LAN:lan', { mod: 'Fingerprint', specs: bioRow('Fingerprint', '500,000 templates', 'Live finger detection') }],
    ['BIO-SUP-FS2', 'FaceStation 2', 'Terminal', 'LAN:lan', { mod: 'Face', specs: bioRow('Face', '30,000 users', 'Fake-face detection') }],
    ['BIO-SUP-BEPRO', 'BioEntry P2', 'Reader', 'LAN:lan', { mod: 'Fingerprint', specs: bioRow('Fingerprint', '100,000 templates', 'IP65 outdoor') }],
  ] }, base, { pass: 'admin', defaultLogin: 'admin / (blank)' }));
  reg('idemia-bio', 'bio', Object.assign({ label: 'IDEMIA', fw: 'MorphoWave 4.5 (emulated)', defHost: 'Morpho', serial: () => 'MW' + rnd(1000000, 9999999), palette: PAL('#2a2f45', '#7048e8'), list: [
    ['BIO-IDE-MWCOMPACT', 'MorphoWave Compact', 'Terminal', 'LAN:lan', { mod: 'Contactless fingerprint', specs: bioRow('Contactless 4-finger', '3,000 users', '1 s identification') }],
    ['BIO-IDE-VP', 'VisionPass SP', 'Terminal', 'LAN:lan', { mod: 'Face', specs: bioRow('Face', '10,000 users', '3D + IR') }],
  ] }, base, { pass: 'admin', defaultLogin: 'admin / admin' }));
  reg('hik-bio', 'bio', Object.assign({ label: 'Hikvision', fw: 'V2.1.5 (terminal, emulated)', defHost: 'DS-K1T', serial: () => 'DS-K1T' + rnd(100000, 999999), palette: PAL('#26292e', '#e60012'), list: [
    ['BIO-HIK-K1T341', 'DS-K1T341 Face Terminal', 'Terminal', 'LAN:lan', { mod: 'Face', specs: bioRow('Face', '3,000 faces', 'Mask detection') }],
    ['BIO-HIK-K1T804', 'DS-K1T804 Fingerprint', 'Terminal', 'LAN:lan', { mod: 'Fingerprint', specs: bioRow('Fingerprint', '3,000 fingerprints', 'Card + PIN') }],
  ] }, base, { pass: 'admin', defaultLogin: 'admin / admin' }));
  reg('hid-bio', 'bio', Object.assign({ label: 'HID', fw: 'iCLASS SE 3.1 (emulated)', defHost: 'HID-Bio', serial: () => 'HB' + rnd(10000000, 99999999), palette: PAL('#1d2733', '#0a63c9'), list: [
    ['BIO-HID-IRIS', 'HID iCLASS SE RB25F Fingerprint', 'Reader', 'LAN:lan', { mod: 'Fingerprint', specs: bioRow('Fingerprint + card', '25,000 templates', 'OSDP, multi-tech') }],
  ] }, base, { pass: 'admin', defaultLogin: 'admin / admin' }));
  // building management systems
  const bmsRow = (t, pts, ext) => [['Type', t], ['Points', pts], ['Protocols', ext], ['Standard', 'BACnet / Modbus']];
  const B1 = 'LAN:lan FIELD:lan';
  reg('jci-bms', 'bms', Object.assign({ label: 'Johnson Controls', fw: 'Metasys 12.0 (emulated)', defHost: 'NAE-55', serial: () => 'NAE' + rnd(1000000, 9999999), palette: PAL('#1d2733', '#5ba633'), list: [
    ['BMS-JCI-NAE55', 'Metasys NAE55 Network Engine', 'Controller', B1, { specs: bmsRow('Network automation engine', '2,500', 'BACnet/IP, N2, Modbus') }],
    ['BMS-JCI-SNE', 'Metasys SNE Supervisory Engine', 'Controller', B1, { specs: bmsRow('Supervisory engine', '10,000', 'BACnet/IP, MS/TP') }],
  ] }, base, { pass: 'admin', defaultLogin: 'admin / admin' }));
  reg('honeywell-bms', 'bms', Object.assign({ label: 'Honeywell', fw: 'WEBs-N4 4.10 (emulated)', defHost: 'Niagara', serial: () => 'HW' + rnd(10000000, 99999999), palette: PAL('#3a4048', '#e03131'), list: [
    ['BMS-HON-WEBS', 'WEBs-N4 JACE 8000', 'Controller', B1, { specs: bmsRow('Niagara supervisor (JACE)', '1,000', 'BACnet/IP, Modbus, LON') }],
    ['BMS-HON-EBI', 'Enterprise Buildings Integrator', 'Server', B1, { specs: bmsRow('BMS server', '50,000', 'BACnet/IP, OPC') }],
  ] }, base, { pass: 'admin', defaultLogin: 'admin / admin' }));
  reg('schneider-bms', 'bms', Object.assign({ label: 'Schneider Electric', fw: 'EcoStruxure Building 3.5 (emulated)', defHost: 'SE-Controller', serial: () => 'SE' + rnd(10000000, 99999999), palette: PAL('#1f3a2a', '#3dcd58'), list: [
    ['BMS-SE-AS-P', 'Automation Server AS-P', 'Controller', B1, { specs: bmsRow('Automation server', '5,000', 'BACnet/IP, Modbus TCP, LonWorks') }],
    ['BMS-SE-SPACE', 'SpaceLogic SE8000 Room Controller', 'Controller', 'LAN:lan', { specs: bmsRow('Room controller', '60', 'BACnet MS/TP / Modbus') }],
  ] }, base, { pass: 'admin', defaultLogin: 'admin / admin' }));
  reg('siemens-bms', 'bms', Object.assign({ label: 'Siemens', fw: 'Desigo CC 6.0 (emulated)', defHost: 'Desigo', serial: () => 'SI' + rnd(10000000, 99999999), palette: PAL('#1c2e35', '#009999'), list: [
    ['BMS-SIE-PXC', 'Desigo PXC4 Automation Station', 'Controller', B1, { specs: bmsRow('Automation station', '500', 'BACnet/IP, Modbus') }],
    ['BMS-SIE-PXC100', 'Desigo PXC100-E.D', 'Controller', B1, { specs: bmsRow('Automation station', '1,000', 'BACnet/IP') }],
  ] }, base, { pass: 'admin', defaultLogin: 'admin / admin' }));
  reg('tridium-bms', 'bms', Object.assign({ label: 'Tridium Niagara', fw: 'Niagara 4.13 (emulated)', defHost: 'JACE', serial: () => 'TR' + rnd(10000000, 99999999), palette: PAL('#25303a', '#f08c00'), list: [
    ['BMS-TRI-JACE8000', 'JACE 8000', 'Controller', B1, { specs: bmsRow('Niagara controller', '1,000', 'BACnet/IP, Modbus, LON') }],
  ] }, base, { pass: 'admin', defaultLogin: 'admin / admin' }));
  // network video recorders
  const nvrRow = (ch, bays, ext) => [['Channels', ch], ['Drive bays', bays], ['Features', ext], ['Protocols', 'ONVIF, RTSP']];
  const NV = (n) => 'LAN1:lan ' + Array.from({ length: n }, (_, i) => `POE${i + 1}:lan`).join(' ');
  reg('hik-nvr', 'nvr', Object.assign({ label: 'Hikvision', fw: 'V4.74 (NVR, emulated)', defHost: 'DS-NVR', serial: () => 'DS-' + rnd(1000000, 9999999) + 'NVR', palette: PAL('#26292e', '#e60012'), list: [
    ['NVR-HIK-7604', 'DS-7604NI-K1 (4-ch)', 'Desktop NVR', 'LAN1:lan', { bays: 1, ch: 4, hdd: 4, specs: nvrRow('4', '1', '4K, H.265+') }],
    ['NVR-HIK-7608', 'DS-7608NI-K2 (8-ch)', 'Desktop NVR', 'LAN1:lan', { bays: 2, ch: 8, hdd: 6, specs: nvrRow('8', '2', '4K, H.265+') }],
    ['NVR-HIK-7616', 'DS-7616NI-K2 (16-ch)', '1U Rack', 'LAN1:lan LAN2:lan', { bays: 2, ch: 16, hdd: 8, specs: nvrRow('16', '2', '4K, dual NIC') }],
    ['NVR-HIK-7732', 'DS-7732NI-K4 (32-ch)', '1U Rack', 'LAN1:lan LAN2:lan', { bays: 4, ch: 32, hdd: 8, specs: nvrRow('32', '4', '4K, RAID') }],
    ['NVR-HIK-9664', 'DS-9664NI-I8 (64-ch)', '2U Rack', 'LAN1:lan LAN2:lan', { bays: 8, ch: 64, hdd: 10, specs: nvrRow('64', '8', 'RAID, hot-swap') }],
  ] }, base, { pass: 'admin', defaultLogin: 'admin / admin' }));
  reg('dahua-nvr', 'nvr', Object.assign({ label: 'Dahua', fw: 'V4.002 (NVR, emulated)', defHost: 'Dahua-NVR', serial: () => rnd(1, 9) + 'K' + rnd(10000000, 99999999) + 'NVR', palette: PAL('#202428', '#e8590c'), list: [
    ['NVR-DAH-4104', 'NVR4104HS-4KS2 (4-ch)', 'Desktop NVR', 'LAN1:lan', { bays: 1, ch: 4, hdd: 4, specs: nvrRow('4', '1', '4K, Smart H.265+') }],
    ['NVR-DAH-4108', 'NVR4108HS-8P-4KS2 (8-ch PoE)', 'Desktop NVR', NV(8), { bays: 1, ch: 8, hdd: 6, specs: nvrRow('8', '1', '8 × PoE') }],
    ['NVR-DAH-5216', 'NVR5216-16P-I (16-ch AI)', '1U Rack', NV(16), { bays: 2, ch: 16, hdd: 8, specs: nvrRow('16', '2', 'AI, 16 × PoE') }],
    ['NVR-DAH-5864', 'NVR5864-I (64-ch AI)', '2U Rack', 'LAN1:lan LAN2:lan', { bays: 8, ch: 64, hdd: 10, specs: nvrRow('64', '8', 'AI, RAID') }],
  ] }, base, { pass: 'admin', defaultLogin: 'admin / admin' }));
  reg('axis-nvr', 'nvr', Object.assign({ label: 'Axis', fw: 'AXIS OS 11.8 (recorder, emulated)', defHost: 'axis-rec', serial: () => 'B8A44F' + rnd(100000, 999999), palette: PAL('#2b2f35', '#ffcb05'), list: [
    ['NVR-AXIS-S3008', 'AXIS S3008 Recorder (8-ch PoE)', 'Desktop NVR', NV(8), { bays: 1, ch: 8, hdd: 4, specs: nvrRow('8', '1', 'Built-in PoE switch') }],
    ['NVR-AXIS-S3016', 'AXIS S3016 Recorder (16-ch PoE)', '1U Rack', NV(16), { bays: 2, ch: 16, hdd: 8, specs: nvrRow('16', '2', 'Built-in PoE switch') }],
    ['NVR-AXIS-S1232', 'AXIS S1232 Tower Server', '2U Rack', 'LAN1:lan LAN2:lan', { bays: 4, ch: 64, hdd: 8, specs: nvrRow('64', '4', 'Camera Station') }],
  ] }, base, { pass: 'root', defaultLogin: 'root / (blank)' }));
  reg('unvr', 'nvr', Object.assign({ label: 'Ubiquiti UniFi Protect', fw: 'UniFi OS 3.2 (NVR, emulated)', defHost: 'UNVR', serial: () => '70A741' + rnd(100000, 999999), palette: PAL('#3a4048', '#0559c9'), list: [
    ['NVR-UNVR', 'UniFi UNVR (4-bay)', '1U Rack', 'LAN1:lan', { bays: 4, ch: 30, hdd: 8, specs: nvrRow('30', '4', '4 × 3.5" bays') }],
    ['NVR-UNVRPRO', 'UniFi UNVR Pro (7-bay)', '2U Rack', 'LAN1:lan LAN2:lan', { bays: 7, ch: 50, hdd: 10, specs: nvrRow('50', '7', '7 × 3.5" bays, 10G') }],
  ] }, base, { pass: 'ubnt', defaultLogin: 'ubnt / ubnt' }));
  reg('hanwha-nvr', 'nvr', Object.assign({ label: 'Hanwha Vision', fw: '2.20 (Wisenet NVR, emulated)', defHost: 'Wisenet-NVR', serial: () => 'ZDK' + rnd(10000, 99999) + 'N' + rnd(100000, 999999), palette: PAL('#1d2733', '#f58220'), list: [
    ['NVR-HAN-QRN', 'Wisenet QRN-810S (8-ch)', 'Desktop NVR', 'LAN1:lan', { bays: 2, ch: 8, hdd: 6, specs: nvrRow('8', '2', '4K, H.265') }],
    ['NVR-HAN-XRN', 'Wisenet XRN-420S (64-ch)', '2U Rack', 'LAN1:lan LAN2:lan', { bays: 8, ch: 64, hdd: 10, specs: nvrRow('64', '8', 'RAID') }],
  ] }, base, { pass: '', defaultLogin: 'admin / (blank)' }));
})();
