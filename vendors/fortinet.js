'use strict';
/* Fortinet FortiGate (FortiOS 7.4-style) vendor module for FW Emulator Lab.
   Unofficial training emulator - not affiliated with Fortinet. Specs are approximate.

   CLI design: every "config <path>" table is described by a schema (attributes, types,
   defaults, datasources, required fields). Edits work on a copy that is committed on
   next/end and discarded on abort, like FortiOS. "?" and Tab use the same schemas. */
(() => {
  const MODELS_FGT = {
    '40F': { name: 'FortiGate 40F', cls: 'Desktop', ports: ['wan', 'dmz', 'internal1', 'internal2', 'internal3'], wan: ['wan'], lan: 'internal1', fw: '5 Gbps', ips: '1.4 Gbps', vpn: '4.4 Gbps', sess: '700 K', cpu: 4, ram: 4, hw: 'soc' },
    '60F': { name: 'FortiGate 60F', cls: 'Desktop', ports: ['wan1', 'wan2', 'dmz', ...seq('internal', 1, 7)], wan: ['wan1', 'wan2'], lan: 'internal1', fw: '10 Gbps', ips: '1.4 Gbps', vpn: '6.5 Gbps', sess: '700 K', cpu: 4, ram: 4, hw: 'soc' },
    '100F': { name: 'FortiGate 100F', cls: '1U Branch', ports: ['wan1', 'wan2', 'dmz', 'mgmt', 'ha1', 'ha2', ...seq('port', 1, 16)], wan: ['wan1', 'wan2'], lan: 'port1', fw: '20 Gbps', ips: '2.6 Gbps', vpn: '11.5 Gbps', sess: '1.5 M', cpu: 8, ram: 8, hw: 'soc' },
    '200F': { name: 'FortiGate 200F', cls: '1U Campus', ports: ['mgmt', 'ha', ...seq('port', 1, 16)], wan: ['port1'], lan: 'port2', fw: '27 Gbps', ips: '5 Gbps', vpn: '13 Gbps', sess: '3 M', cpu: 8, ram: 16, hw: 'x86' },
    '600F': { name: 'FortiGate 600F', cls: '1U Enterprise', ports: ['mgmt', 'ha1', 'ha2', ...seq('port', 1, 22)], wan: ['port1'], lan: 'port2', fw: '36 Gbps', ips: '7 Gbps', vpn: '20 Gbps', sess: '4 M', cpu: 16, ram: 32, hw: 'x86' },
    'VM64': { name: 'FortiGate-VM64', cls: 'Virtual Machine', ports: seq('port', 1, 4), wan: ['port1'], lan: 'port2', fw: 'License dependent', ips: 'License dependent', vpn: 'License dependent', sess: 'RAM dependent', cpu: 2, ram: 4, hw: 'vm' },
  };

  // ---------- extended FortiGate line-up (generated) ----------
  // Every model is its own entry; ids already defined above are skipped. Specifications are approximate.
  // Families are keyed by base code; the "x1" SSD variants (31G, 61F, 121G ...) reuse the base family.
  (() => {
    const small = n => ({ ports: ['wan', ...seq('lan', 1, n)], wan: ['wan'], lan: 'lan1' });
    const mid = n => ({ ports: ['wan1', 'wan2', 'dmz', ...seq('internal', 1, n)], wan: ['wan1', 'wan2'], lan: 'internal1' });
    const big = n => ({ ports: ['mgmt', 'ha1', 'ha2', ...seq('port', 1, n)], wan: ['port1'], lan: 'port2' });
    //        code     class              ports       fw          ips         vpn         sessions  cpu ram hw
    const F = {
      '30G':   ['Desktop',         small(4),  '4 Gbps',   '0.9 Gbps', '3.5 Gbps', '700 K',  2,  2,  'soc'],
      '50G':   ['Desktop',         small(4),  '5 Gbps',   '1.1 Gbps', '3.9 Gbps', '700 K',  2,  4,  'soc'],
      '60G':   ['Desktop',         mid(7),    '10 Gbps',  '1.4 Gbps', '6.5 Gbps', '700 K',  4,  4,  'soc'],
      '70F':   ['Desktop',         mid(7),    '10 Gbps',  '1.4 Gbps', '6.1 Gbps', '1.5 M',  4,  4,  'soc'],
      '70G':   ['Desktop',         mid(7),    '12 Gbps',  '1.6 Gbps', '7.5 Gbps', '1.5 M',  4,  4,  'soc'],
      '80F':   ['Desktop',         mid(6),    '10 Gbps',  '1.4 Gbps', '6.5 Gbps', '1.5 M',  4,  4,  'soc'],
      '90G':   ['Desktop',         mid(8),    '28 Gbps',  '3.1 Gbps', '13 Gbps',  '2 M',    8,  8,  'soc'],
      '120G':  ['1U Branch',       mid(12),   '32 Gbps',  '5 Gbps',   '13 Gbps',  '3 M',    8,  8,  'soc'],
      '200G':  ['1U Campus',       big(16),   '39 Gbps',  '9 Gbps',   '17 Gbps',  '3 M',    8,  16, 'x86'],
      '400F':  ['1U Campus',       big(18),   '78 Gbps',  '13 Gbps',  '55 Gbps',  '6 M',    16, 32, 'x86'],
      '400G':  ['1U Campus',       big(18),   '80 Gbps',  '15 Gbps',  '55 Gbps',  '6 M',    16, 32, 'x86'],
      '700G':  ['1U Enterprise',   big(22),   '164 Gbps', '27 Gbps',  '55 Gbps',  '8 M',    32, 64, 'x86'],
      '900G':  ['1U Enterprise',   big(24),   '200 Gbps', '30 Gbps',  '55 Gbps',  '8 M',    32, 64, 'x86'],
      '1000F': ['2U Data Center',  big(24),   '198 Gbps', '13 Gbps',  '55 Gbps',  '7.5 M',  32, 64, 'x86'],
      '1200G': ['2U Data Center',  big(24),   '200 Gbps', '25 Gbps',  '60 Gbps',  '11 M',   48, 96, 'x86'],
      '1800F': ['2U Data Center',  big(24),   '198 Gbps', '24 Gbps',  '55 Gbps',  '11 M',   64, 128, 'x86'],
      '2600F': ['2U Data Center',  big(24),   '198 Gbps', '23 Gbps',  '60 Gbps',  '16 M',   64, 128, 'x86'],
      '3000F': ['2U Data Center',  big(24),   '400 Gbps', '31 Gbps',  '180 Gbps', '25 M',   64, 128, 'x86'],
      '3000G': ['2U Data Center',  big(24),   '400 Gbps', '35 Gbps',  '200 Gbps', '25 M',   64, 128, 'x86'],
      '3200F': ['2U Data Center',  big(24),   '800 Gbps', '60 Gbps',  '240 Gbps', '50 M',   96, 192, 'x86'],
      '3500F': ['2U Data Center',  big(24),   '1 Tbps',   '63 Gbps',  '300 Gbps', '50 M',   96, 192, 'x86'],
      '3500G': ['2U Data Center',  big(24),   '1 Tbps',   '70 Gbps',  '300 Gbps', '50 M',   96, 192, 'x86'],
      '3700F': ['2U Data Center',  big(24),   '3 Tbps',   '100 Gbps', '400 Gbps', '100 M',  128, 256, 'x86'],
      '3800G': ['2U Data Center',  big(24),   '3 Tbps',   '110 Gbps', '400 Gbps', '100 M',  128, 256, 'x86'],
      '4200F': ['4U Data Center',  big(24),   '800 Gbps', '60 Gbps',  '240 Gbps', '50 M',   96, 192, 'x86'],
      '4400F': ['4U Data Center',  big(24),   '1 Tbps',   '95 Gbps',  '300 Gbps', '100 M',  128, 256, 'x86'],
      '4800F': ['4U Data Center',  big(24),   '4 Tbps',   '150 Gbps', '600 Gbps', '200 M',  192, 384, 'x86'],
      '6001F': ['6U Chassis',      big(24),   '70 Gbps',  '12 Gbps',  '60 Gbps',  '20 M',   64, 128, 'x86'],
      '6300F': ['6U Chassis',      big(24),   '240 Gbps', '45 Gbps',  '200 Gbps', '40 M',   96, 192, 'x86'],
      '6500F': ['6U Chassis',      big(24),   '450 Gbps', '75 Gbps',  '350 Gbps', '60 M',   128, 256, 'x86'],
      '7081F': ['8U Chassis',      big(24),   '1.5 Tbps', '100 Gbps', '500 Gbps', '150 M',  192, 384, 'x86'],
      '7121F': ['12U Chassis',     big(24),   '3 Tbps',   '150 Gbps', '800 Gbps', '300 M',  256, 512, 'x86'],
    };
    const SERIES = { branch: 'Entry-level & branch (30–90)', mid: 'Mid-range & campus (100–900)', high: 'High-end & data centre (1000–7000)', rugged: 'Rugged (industrial / OT)', vm: 'Virtual & cloud (VM)' };
    const seriesOf = id => /^VM|^ARM/.test(id) ? SERIES.vm : /^FGR-/.test(id) ? SERIES.rugged : (n => n < 100 ? SERIES.branch : n < 1000 ? SERIES.mid : SERIES.high)(parseInt(id.replace(/^FWF-/, ''), 10));
    function addHw(id) {
      if (MODELS_FGT[id]) return;                                           // already defined: ignore
      const mt = /^(FWF-|FGR-)?(\d{2,4})([FG])(.*)$/.exec(id); if (!mt) return;
      const [, px, digits, gen, suf] = mt, base = (digits.length >= 2 && digits.endsWith('1') ? digits.slice(0, -1) + '0' : digits) + gen, f = F[base] || F[digits + gen] || (e => e && [e.cls, { ports: e.ports, wan: e.wan, lan: e.lan }, e.fw, e.ips, e.vpn, e.sess, e.cpu, e.ram, e.hw])(MODELS_FGT[base] || MODELS_FGT[digits + gen]); if (!f) return;
      const [cls, pl, fw, ips, vpn, sess, cpu, ram, hw] = f, ports = [...pl.ports], wan = [...pl.wan];
      const add = (n, w) => { ports.push(n); if (w) wan.push(n); };
      if (/-(3G4G|5G)/.test(suf)) add('modem', true); if (/-DUAL/.test(suf)) { add('modem2', true); } if (/-DSL/.test(suf)) add('dsl', true); if (/-SFP/.test(suf)) add('sfp1', true);
      const label = px === 'FWF-' ? 'FortiWiFi' : px === 'FGR-' ? 'FortiGate Rugged' : 'FortiGate', note = [digits.endsWith('1') && digits.length >= 2 ? 'SSD' : '', /POE/.test(suf) ? 'PoE' : '', /BYPASS/.test(suf) ? 'bypass' : '', /3G4G/.test(suf) ? 'LTE' : /5G/.test(suf) ? '5G' : '', /DSL/.test(suf) ? 'DSL' : '', /SFP/.test(suf) ? 'SFP' : '', px === 'FWF-' ? 'Wi-Fi' : ''].filter(Boolean).join(' · ');
      MODELS_FGT[id] = { name: `${label}${px === 'FGR-' ? '-' : ' '}${id.replace(/^(FWF-|FGR-)/, '')}`, cls: px === 'FGR-' ? 'Rugged (DIN-rail)' : cls, ports, wan, lan: pl.lan, fw, ips, vpn, sess, cpu, ram, hw, note, wifi: px === 'FWF-' };
    }
    const VMT = { '01': [1, 2], '02': [2, 4], '04': [4, 8], '08': [8, 16], '16': [16, 32], '32': [32, 64], 'UL': [32, 64] };
    function addVm(id) {
      if (MODELS_FGT[id]) return; const t = /^VM(01|02|04|08|16|32|UL)V?$/.exec(id), [c, r] = t ? VMT[t[1]] : [2, 4];
      MODELS_FGT[id] = { name: `FortiGate-${id}`, cls: 'Virtual Machine', ports: seq('port', 1, 4), wan: ['port1'], lan: 'port2', fw: 'License dependent', ips: 'License dependent', vpn: 'License dependent', sess: 'RAM dependent', cpu: c, ram: r, hw: 'vm', note: t ? `${t[1] === 'UL' ? 'unlimited' : c} vCPU` : '' };
    }
    ['30G', '31G', 'FWF-30G', 'FWF-31G', '40F-3G4G', 'FWF-40F', 'FWF-40F-3G4G', '50G', '51G', '50G-5G', '51G-5G', '50G-DSL', '50G-SFP', 'FWF-50G', 'FWF-51G', 'FWF-50G-5G', 'FWF-50G-DSL', 'FWF-50G-SFP', '60F', '61F', 'FWF-60F', 'FWF-61F',
      '70F', '71F', '70G', '71G', 'FWF-70G', 'FWF-71G', '80F', '81F', '80F-POE', '81F-POE', '80F-BYPASS', 'FWF-80F-2R', 'FWF-81F-2R', 'FWF-81F-2R-POE', 'FWF-81F-2R-3G4G-POE', '90G', '91G',
      '100F', '101F', '120G', '121G', '200F', '201F', '200G', '201G', '400F', '401F', '400G', '401G', '600F', '601F', '700G', '701G', '900G', '901G',
      '1000F', '1001F', '1200G', '1800F', '1801F', '2600F', '2601F', '3000F', '3001F', '3000G', '3001G', '3200F', '3201F', '3500F', '3501F', '3500G', '3501G', '3700F', '3701F', '3800G',
      '4200F', '4201F', '4400F', '4401F', '4800F', '4801F', '6001F', '6300F', '6301F', '6500F', '6501F', '7081F', '7121F',
      'FGR-50G-5G', 'FGR-60F', 'FGR-60F-3G4G', 'FGR-60G-5G', 'FGR-70F', 'FGR-70F-3G4G', 'FGR-70G-5G-DUAL'].forEach(addHw);
    ['VM64-HV', 'VM64-KVM', 'VM64-XEN', 'VM64-SVM', 'VM64-AWS', 'ARM64-AWS', 'VM64-AZURE', 'ARM64-AZURE', 'VM64-GCP', 'ARM64-GCP', 'VM64-OPC', 'ARM64-OPC', 'VM64-IBM', 'VM64-ALI',
      'VM01', 'VM01V', 'VM02', 'VM02V', 'VM04', 'VM04V', 'VM08', 'VM08V', 'VM16', 'VM16V', 'VM32', 'VM32V', 'VMUL', 'VMULV'].forEach(addVm);
    Object.keys(MODELS_FGT).forEach(id => { MODELS_FGT[id].series = seriesOf(id); });
  })();
  const VER = 'v7.4.4', BUILD = '2662', BDATE = '240514';

  function defaultConfig(id) {
    const m = MODELS[id];
    const ifaces = m.ports.map(p => ({ name: p, alias: '', ip: '0.0.0.0', mask: '0.0.0.0', role: 'undefined', status: 'up', link: false, access: ['ping'], speed: 'auto', rx: 0, tx: 0 }));
    const set = (n, o) => Object.assign(ifaces.find(i => i.name === n) || {}, o);
    set(m.wan[0], { role: 'wan', ip: '203.0.113.2', mask: '255.255.255.252', link: true, access: ['ping', 'fgfm'], alias: 'ISP-1' });
    if (m.wan[1]) set(m.wan[1], { role: 'wan', ip: '198.51.100.2', mask: '255.255.255.252', link: false, access: ['ping', 'fgfm'], alias: 'ISP-2' });
    set(m.lan, { role: 'lan', ip: '192.168.1.99', mask: '255.255.255.0', link: true, access: ['ping', 'https', 'ssh', 'http', 'fgfm'], alias: 'LAN' });
    const dmz = ifaces.find(i => i.name === 'dmz'); if (dmz) Object.assign(dmz, { role: 'dmz', ip: '10.10.10.1', mask: '255.255.255.0', link: true, access: ['ping'] });
    const mg = ifaces.find(i => i.name === 'mgmt'); if (mg) Object.assign(mg, { role: 'lan', ip: '192.168.0.1', mask: '255.255.255.0', link: true, access: ['ping', 'https', 'ssh'] });
    const serial = 'FGT' + id.replace(/\W/g, '').padEnd(4, 'X').slice(0, 4) + 'TK' + rnd(21000000, 24999999);
    return {
      hostname: 'FGT-' + id, serial, timezone: 'Asia/Qatar', dns1: '96.45.45.45', dns2: '96.45.46.46', idle: 5, admin: { user: 'admin', pass: 'admin' },
      interfaces: ifaces,
      addresses: [
        { name: 'all', type: 'ipmask', value: '0.0.0.0/0' },
        { name: 'LAN-subnet', type: 'ipmask', value: '192.168.1.0/24' },
        { name: 'DMZ-subnet', type: 'ipmask', value: '10.10.10.0/24' },
        { name: 'Web-Server', type: 'ipmask', value: '10.10.10.10/32' },
        { name: 'google-dns', type: 'fqdn', value: 'dns.google' },
      ],
      services: [
        { name: 'ALL', proto: 'any', port: '', cat: 'General' }, { name: 'PING', proto: 'icmp', port: '', cat: 'Network Services', icmp: 8 },
        { name: 'HTTP', proto: 'tcp', port: '80', cat: 'Web Access' }, { name: 'HTTPS', proto: 'tcp', port: '443', cat: 'Web Access' },
        { name: 'SSH', proto: 'tcp', port: '22', cat: 'Remote Access' }, { name: 'DNS', proto: 'tcp', port: '53', udpPort: '53', cat: 'Network Services' },
        { name: 'SMTP', proto: 'tcp', port: '25', cat: 'Email' }, { name: 'FTP', proto: 'tcp', port: '21', cat: 'File Access' },
        { name: 'RDP', proto: 'tcp', port: '3389', cat: 'Remote Access' }, { name: 'NTP', proto: 'tcp', port: '123', udpPort: '123', cat: 'Network Services' },
        { name: 'Web Access', proto: 'group', members: ['HTTP', 'HTTPS'], port: 'HTTP HTTPS' },
      ],
      routes: [{ id: 1, dst: '0.0.0.0/0', gw: '203.0.113.1', dev: m.wan[0], status: 'enable', distance: 10 }],
      policies: [
        { id: 1, name: 'LAN-to-Internet', srcintf: [m.lan], dstintf: [m.wan[0]], srcaddr: ['LAN-subnet'], dstaddr: ['all'], service: ['ALL'], schedule: 'always', action: 'accept', nat: true, status: 'enable', log: 'all', av: true, web: false, ips: true, ssl: 'certificate-inspection', hits: 0, bytes: 0 },
        { id: 2, name: 'Allow-Web-DMZ', srcintf: [m.wan[0]], dstintf: [dmz ? 'dmz' : m.lan], srcaddr: ['all'], dstaddr: ['Web-Server'], service: ['HTTP', 'HTTPS'], schedule: 'always', action: 'accept', nat: false, status: 'enable', log: 'all', av: false, web: false, ips: true, ssl: 'no-inspection', hits: 0, bytes: 0 },
      ],
      vpn: [{ name: 'HQ-to-Branch', remote: '198.51.100.50', local: m.wan[0], psk: 'changeme', subnet: '172.16.0.0/16', status: 'down' }],
      users: [{ name: 'jsmith', group: 'VPN-Users', status: 'enable' }, { name: 'alee', group: 'VPN-Users', status: 'enable' }],
    };
  }

  const NAV_FGT = [
    ['Dashboard', [['dashboard', '◧', 'Status'], ['sessions', '⇆', 'FortiView Sessions']]],
    ['Network', [['interfaces', '⇄', 'Interfaces'], ['dns', '◍', 'DNS'], ['routes', '⤳', 'Static Routes']]],
    ['Policy & Objects', [['policies', '☰', 'Firewall Policy'], ['addresses', '◎', 'Addresses'], ['services', '⚙', 'Services']]],
    ['VPN', [['vpn', '⚿', 'IPsec Tunnels']]],
    ['User & Authentication', [['users', '☺', 'User Definition'], ['ugroups', '⚇', 'User Groups']]],
    ['System', [['admins', '⚑', 'Administrators'], ['settings', '⚒', 'Settings']]],
    ['Log & Report', [['logs', '▤', 'Forward Traffic'], ['events', '▥', 'System Events']]],
  ];

  // =====================================================================
  //  Helpers
  // =====================================================================
  const hex = n => Array.from({ length: n }, () => (Math.random() * 16 | 0).toString(16)).join('');
  const uuid = () => `${hex(8)}-${hex(4)}-51ef-${hex(4)}-${hex(12)}`;
  const q = v => `"${v}"`;
  const encOf = s => 'ENC ' + btoa(unescape(encodeURIComponent('FGT' + String(s) + 'x7'))).replace(/=+$/, '').split('').reverse().join('');
  const PROTO = { tcp: 6, udp: 17, icmp: 1 };
  const fgtName = () => MODELS[S.model].name.replace(' ', '-');
  const ifc = n => S.cfg.interfaces.find(i => i.name === n);
  const cidr2 = v => { const [ip, len = '32'] = String(v).split('/'); return `${ip} ${prefixMask(+len)}`; };
  const isEmpty = v => v === '' || v === undefined || v === null || (Array.isArray(v) && !v.length);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const clone = o => JSON.parse(JSON.stringify(o));
  const macOf = (seed) => { const n = (typeof seed === 'number' ? seed : String(seed).split('').reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)) >>> 0; return '04:d5:90:' + [n >>> 16 & 255, n >>> 8 & 255, n & 255].map(x => x.toString(16).padStart(2, '0')).join(':'); };
  function tok(line) { const out = []; const re = /"([^"]*)"|'([^']*)'|(\S+)/g; let m; while ((m = re.exec(line))) out.push(m[1] ?? m[2] ?? m[3]); return out; }
  function parseIpMask(v) {
    if (!v.length) return null;
    if (v[0].includes('/')) { const [ip, len] = v[0].split('/'); if (!validIP(ip) || !/^\d+$/.test(len) || +len > 32 || v.length > 1) return null; return { ip, len: +len }; }
    if (!validIP(v[0])) return null;
    if (v[1] === undefined) return { ip: v[0], len: 32 };
    const len = maskPrefix(v[1]); if (len === null || v.length > 2) return null; return { ip: v[0], len };
  }
  // Parse a log message "src -> dst:port proto" back into parts.
  const flowOf = l => { const m = /^(\S+) -> (\S+?):(\S+) (\w+)/.exec(l.msg || ''); return m ? { src: m[1], dst: m[2], port: m[3] === '-' ? 0 : +m[3], proto: m[4] } : null; };
  const natPort = p => ((p + 10000 - 1024) % 64511) + 1024;
  const col = (s, w) => s.length >= w ? s + ' ' : s.padEnd(w);
  const sportOf = l => 1024 + (String(l.t + l.msg).split('').reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 5) % 60000);

  const ERR = {
    parse: t => `command parse error before '${t}'\nCommand fail. Return code -61`,
    ambig: t => `ambiguous command before '${t}'\nCommand fail. Return code -61`,
    value: t => `value parse error before '${t}'\nCommand fail. Return code -651`,
    ds: t => `entry not found in datasource\n\nvalue parse error before '${t}'\nCommand fail. Return code -3`,
    must: a => `Attribute '${a}' MUST be set.\nCommand fail. Return code -56`,
    used: n => `The entry is used by other ${n} entries\nCommand fail. Return code -23`,
    unknown: () => `Unknown action 0\nCommand fail. Return code -1`,
    notfound: () => `entry not found in datasource\nCommand fail. Return code -3`,
  };

  // =====================================================================
  //  Schemas for "config" tables
  // =====================================================================
  const EN = { enable: 'Enable setting.', disable: 'Disable setting.' };
  const ifDs = () => S.cfg.interfaces.map(i => [i.name, i.ip !== '0.0.0.0' ? `static: ${i.ip} ${i.mask}` : 'physical']);
  const addrDs = v => S.cfg.addresses.filter(a => a.name !== (v && v.name)).map(a => [a.name, a.type === 'group' ? 'address group' : `${a.type}: ${a.value}`]);
  const svcDs = v => S.cfg.services.filter(s => s.name !== (v && v.name)).map(s => [s.name, s.proto === 'group' ? 'service group' : 'custom service']);
  const utmOn = v => v['utm-status'] === 'enable';
  const PROP = 'aes128-sha256 aes256-sha256 aes128gcm-prfsha256 aes256gcm-prfsha384 chacha20poly1305-prfsha256';
  const CATS = ['General', 'Web Access', 'File Access', 'Email', 'Network Services', 'Authentication', 'Remote Access', 'Tunneling', 'VoIP, Messaging & Other Applications', 'Uncategorized'];
  const portsOk = s => s.split(/\s+/).filter(Boolean).every(r => /^\d+(-\d+)?(:\d+(-\d+)?)?$/.test(r) && r.split(/[-:]/).every(n => +n >= 0 && +n <= 65535));
  function refsAddr(name) { return S.cfg.policies.filter(p => p.srcaddr.includes(name) || p.dstaddr.includes(name)).length + S.cfg.addresses.filter(a => a.type === 'group' && a.value.split(' ').includes(name)).length; }
  function refsSvc(name) { return S.cfg.policies.filter(p => p.service.includes(name)).length + S.cfg.services.filter(s => s.proto === 'group' && (s.members || []).includes(name)).length; }
  function overlap(val, name) {
    const [ip, len] = val.split('/'); if (ip === '0.0.0.0') return null;
    const o = S.cfg.interfaces.find(i => i.name !== name && i.ip !== '0.0.0.0' && (inNet(ip, i.ip, Math.min(+len, maskPrefix(i.mask)))));
    return o ? `subnets overlap between '${name}' with primary IP of '${o.name}'\nobject set operator error, -54 discard the setting\nCommand fail. Return code -54` : null;
  }

  const POLICY = {
    path: 'firewall policy', help: 'Configure IPv4/IPv6 policies.', kind: 'table', key: 'policyid', int: true, movable: true, purgeable: true,
    attrs: {
      name: { t: 'string', max: 35, help: 'Policy name.', check: (s, v) => s && S.cfg.policies.some(p => p.name === s && p.id !== v.policyid) ? `Policy name "${s}" is already used by another policy.\nvalue parse error before '${s}'\nCommand fail. Return code -651` : null },
      uuid: { t: 'string', ro: true, always: true, bare: true, help: 'Universally Unique Identifier (UUID; automatically assigned but can be manually reset).' },
      srcintf: { t: 'list', help: 'Incoming (ingress) interface.', ds: () => [['any', 'any'], ...ifDs()] },
      dstintf: { t: 'list', help: 'Outgoing (egress) interface.', ds: () => [['any', 'any'], ...ifDs()] },
      action: { t: 'option', def: 'deny', help: 'Policy action (accept/deny/ipsec).', opts: { accept: 'Allows session that match the firewall policy.', deny: 'Blocks sessions that match the firewall policy.', ipsec: 'Firewall policy becomes a policy-based IPsec VPN policy.' } },
      srcaddr: { t: 'list', help: 'Source IPv4 address and address group names.', ds: addrDs },
      dstaddr: { t: 'list', help: 'Destination IPv4 address and address group names.', ds: addrDs },
      schedule: { t: 'string', help: 'Schedule name.', ds: () => [['always', 'recurring'], ['none', 'recurring'], ['default-darrp-optimize', 'recurring']] },
      service: { t: 'list', help: 'Service and service group names.', ds: svcDs },
      'utm-status': { t: 'option', def: 'disable', help: 'Enable to add one or more security profiles (AV, IPS, etc.) to the firewall policy.', opts: EN },
      'inspection-mode': { t: 'option', def: 'flow', help: 'Policy inspection mode (Flow/proxy). Default is Flow mode.', opts: { flow: 'Flow based inspection.', proxy: 'Proxy based inspection.' } },
      'ssl-ssh-profile': { t: 'string', def: 'no-inspection', when: utmOn, help: 'Name of an existing SSL SSH profile.', ds: () => ['certificate-inspection', 'custom-deep-inspection', 'deep-inspection', 'no-inspection'].map(x => [x, '']) },
      'av-profile': { t: 'string', when: utmOn, help: 'Name of an existing Antivirus profile.', ds: () => ['default', 'g-default', 'wifi-default'].map(x => [x, '']) },
      'webfilter-profile': { t: 'string', when: utmOn, help: 'Name of an existing Web filter profile.', ds: () => ['default', 'g-default', 'monitor-all', 'wifi-default'].map(x => [x, '']) },
      'ips-sensor': { t: 'string', when: utmOn, help: 'Name of an existing IPS sensor.', ds: () => ['all_default', 'all_default_pass', 'default', 'g-default', 'high_security', 'protect_client', 'protect_email_server', 'protect_http_server'].map(x => [x, '']) },
      'application-list': { t: 'string', when: utmOn, help: 'Name of an existing Application list.', ds: () => ['block-high-risk', 'default', 'g-default', 'sniffer-profile', 'wifi-default'].map(x => [x, '']) },
      logtraffic: { t: 'option', def: 'utm', help: 'Enable or disable logging. Log all sessions or security profile sessions.', opts: { all: 'Log all sessions accepted or denied by this policy.', utm: 'Log traffic that has a security profile applied to it.', disable: 'Disable all logging for this policy.' } },
      nat: { t: 'option', def: 'disable', when: v => v.action === 'accept', help: 'Enable/disable source NAT.', opts: EN },
      status: { t: 'option', def: 'enable', help: 'Enable or disable this policy.', opts: EN },
      comments: { t: 'string', max: 1023, help: 'Comment.' },
    },
    required: ['srcintf', 'dstintf', 'srcaddr', 'dstaddr', 'schedule', 'service'],
    list: () => S.cfg.policies, keyOf: p => p.id,
    view: p => ({
      policyid: p.id, name: p.name || '', uuid: p.uuid || (p.uuid = uuid()), srcintf: [...p.srcintf], dstintf: [...p.dstintf], action: p.action,
      srcaddr: [...p.srcaddr], dstaddr: [...p.dstaddr], schedule: p.schedule ?? 'always', service: [...p.service],
      'utm-status': (p.av || p.web || p.ips) ? 'enable' : (p.utm || 'disable'), 'inspection-mode': p.insp || 'flow', 'ssl-ssh-profile': p.ssl || 'no-inspection',
      'av-profile': p.av ? (p.avp || 'default') : '', 'webfilter-profile': p.web ? (p.webp || 'default') : '', 'ips-sensor': p.ips ? (p.ipsp || 'default') : '', 'application-list': p.appl || '',
      logtraffic: p.log || 'utm', nat: p.nat ? 'enable' : 'disable', status: p.status, comments: p.comments || '',
    }),
    blank: k => ({ policyid: k, name: '', uuid: uuid(), srcintf: [], dstintf: [], action: 'deny', srcaddr: [], dstaddr: [], schedule: '', service: [], 'utm-status': 'disable', 'inspection-mode': 'flow', 'ssl-ssh-profile': 'no-inspection', 'av-profile': '', 'webfilter-profile': '', 'ips-sensor': '', 'application-list': '', logtraffic: 'utm', nat: 'disable', status: 'enable', comments: '' }),
    save(v, p) {
      const u = v['utm-status'] === 'enable', t = p || { id: v.policyid, hits: 0, bytes: 0 };
      Object.assign(t, { name: v.name, uuid: v.uuid, srcintf: v.srcintf, dstintf: v.dstintf, action: v.action, srcaddr: v.srcaddr, dstaddr: v.dstaddr, schedule: v.schedule, service: v.service, utm: v['utm-status'], insp: v['inspection-mode'], ssl: v['ssl-ssh-profile'], avp: v['av-profile'], webp: v['webfilter-profile'], ipsp: v['ips-sensor'], appl: v['application-list'], av: u && !!v['av-profile'], web: u && !!v['webfilter-profile'], ips: u && !!v['ips-sensor'], log: v.logtraffic, nat: v.nat === 'enable', status: v.status, comments: v.comments });
      if (!p) S.cfg.policies.push(t);
    },
    del: p => { S.cfg.policies.splice(S.cfg.policies.indexOf(p), 1); },
    purge: () => { S.cfg.policies.length = 0; },
  };

  const ACCESS = { ping: 'PING access.', https: 'HTTPS access.', ssh: 'SSH access.', snmp: 'SNMP access.', http: 'HTTP access.', telnet: 'TELNET access.', fgfm: 'FortiManager access.', 'radius-acct': 'RADIUS accounting access.', 'probe-response': 'Probe access.', fabric: 'Security Fabric access.', ftm: 'FTM access.' };
  const IFACE = {
    path: 'system interface', help: 'Configure interfaces.', kind: 'table', key: 'name', fixed: true,
    attrs: {
      vdom: { t: 'string', ro: true, always: true, help: 'Interface is in this virtual domain (VDOM).' },
      mode: { t: 'option', def: 'static', help: 'Addressing mode (static, DHCP, PPPoE).', opts: { static: 'Static setting.', dhcp: 'External DHCP client mode.', pppoe: 'External PPPoE mode.' } },
      ip: { t: 'ipmask', def: '0.0.0.0/0', when: v => v.mode === 'static', help: 'Interface IPv4 address and subnet mask, syntax: X.X.X.X/24.', check: (val, v) => overlap(val, v.name) },
      allowaccess: { t: 'flags', help: 'Permitted types of management access to this interface.', opts: ACCESS },
      status: { t: 'option', def: 'up', help: 'Bring the interface up or shut the interface down.', opts: { up: 'Bring the interface up.', down: 'Shut the interface down.' } },
      type: { t: 'string', ro: true, always: true, bare: true, help: 'Interface type.' },
      alias: { t: 'string', max: 25, help: 'Alias will be displayed with the interface name to make it easier to distinguish.' },
      description: { t: 'string', max: 255, help: 'Description.' },
      role: { t: 'option', def: 'undefined', help: 'Interface role.', opts: { lan: 'Connected to local network of endpoints.', wan: 'Connected to Internet.', dmz: 'Connected to server zone.', undefined: 'Interface has no specific role.' } },
      speed: { t: 'option', def: 'auto', help: 'Interface speed. The default setting and the options available depend on the interface hardware.', opts: { auto: 'Automatically adjust speed.', '10full': '10M full-duplex.', '10half': '10M half-duplex.', '100full': '100M full-duplex.', '100half': '100M half-duplex.', '1000full': '1000M full-duplex.', '1000auto': '1000M auto adjust.' } },
      'snmp-index': { t: 'int', ro: true, always: true, help: 'Permanent SNMP Index of the interface.' },
    },
    list: () => S.cfg.interfaces, keyOf: i => i.name,
    view: i => ({ name: i.name, vdom: 'root', mode: i.mode || 'static', ip: i.ip === '0.0.0.0' ? '0.0.0.0/0' : `${i.ip}/${maskPrefix(i.mask)}`, allowaccess: [...i.access], status: i.status, type: 'physical', alias: i.alias || '', description: i.desc || '', role: i.role, speed: (!i.speed || i.speed === '1000full') ? 'auto' : i.speed, 'snmp-index': S.cfg.interfaces.indexOf(i) + 1 }),
    save(v, i) { const [ip, len] = v.ip.split('/'); Object.assign(i, { mode: v.mode, ip, mask: ip === '0.0.0.0' ? '0.0.0.0' : prefixMask(+len), access: v.allowaccess, status: v.status, alias: v.alias, desc: v.description, role: v.role, speed: v.speed }); },
  };

  const ADDRESS = {
    path: 'firewall address', help: 'Configure IPv4 addresses.', kind: 'table', key: 'name', max: 79, renamable: true,
    attrs: {
      uuid: { t: 'string', ro: true, always: true, bare: true, help: 'Universally Unique Identifier (UUID; automatically assigned but can be manually reset).' },
      type: { t: 'option', def: 'ipmask', help: 'Type of address.', opts: { ipmask: 'Standard IPv4 address with subnet mask.', iprange: 'Range of IPv4 addresses between two specified addresses (inclusive).', fqdn: 'Fully Qualified Domain Name address.' } },
      subnet: { t: 'ipmask', net: true, def: '0.0.0.0/0', when: v => v.type === 'ipmask', help: 'IP address and subnet mask of address.' },
      'start-ip': { t: 'ip', def: '0.0.0.0', when: v => v.type === 'iprange', help: 'First IP address (inclusive) in the range for the address.' },
      'end-ip': { t: 'ip', def: '0.0.0.0', when: v => v.type === 'iprange', help: 'Final IP address (inclusive) in the range for the address.' },
      fqdn: { t: 'string', max: 255, when: v => v.type === 'fqdn', help: 'Fully Qualified Domain Name address.' },
      'associated-interface': { t: 'string', help: 'Network interface associated with address.', ds: ifDs },
      comment: { t: 'string', max: 255, help: 'Comment.' },
    },
    check: v => v.type === 'fqdn' && !v.fqdn ? ERR.must('fqdn') : v.type === 'iprange' && ip2n(v['start-ip']) > ip2n(v['end-ip']) ? `end-ip must be greater than or equal to start-ip\nCommand fail. Return code -651` : null,
    list: () => S.cfg.addresses.filter(a => a.type !== 'group'), keyOf: a => a.name,
    view: a => ({ name: a.name, uuid: a.uuid || (a.uuid = uuid()), type: a.type, subnet: a.type === 'ipmask' ? (a.value.includes('/') ? a.value : a.value + '/32') : '0.0.0.0/0', 'start-ip': a.type === 'iprange' ? a.value.split('-')[0] : '0.0.0.0', 'end-ip': a.type === 'iprange' ? a.value.split('-')[1] : '0.0.0.0', fqdn: a.type === 'fqdn' ? a.value : '', 'associated-interface': a.iface || '', comment: a.comment || '' }),
    blank: k => ({ name: k, uuid: uuid(), type: 'ipmask', subnet: '0.0.0.0/0', 'start-ip': '0.0.0.0', 'end-ip': '0.0.0.0', fqdn: '', 'associated-interface': '', comment: '' }),
    save(v, a) { const t = a || {}; Object.assign(t, { name: v.name, uuid: v.uuid, type: v.type, value: v.type === 'ipmask' ? v.subnet : v.type === 'iprange' ? `${v['start-ip']}-${v['end-ip']}` : v.fqdn, iface: v['associated-interface'], comment: v.comment }); if (!a) S.cfg.addresses.push(t); },
    del: a => { const n = refsAddr(a.name); if (n) return ERR.used(n); S.cfg.addresses.splice(S.cfg.addresses.indexOf(a), 1); },
    rename: (a, nn) => renameAddr(a, nn),
  };
  function renameAddr(a, nn) {
    const old = a.name; a.name = nn;
    S.cfg.policies.forEach(p => { p.srcaddr = p.srcaddr.map(x => x === old ? nn : x); p.dstaddr = p.dstaddr.map(x => x === old ? nn : x); });
    S.cfg.addresses.filter(g => g.type === 'group').forEach(g => { g.value = g.value.split(' ').map(x => x === old ? nn : x).join(' '); });
  }
  const ADDRGRP = {
    path: 'firewall addrgrp', help: 'Configure IPv4 address groups.', kind: 'table', key: 'name', max: 79, renamable: true,
    attrs: {
      uuid: { t: 'string', ro: true, always: true, bare: true, help: 'Universally Unique Identifier (UUID; automatically assigned but can be manually reset).' },
      member: { t: 'list', help: 'Address objects contained within the group.', ds: addrDs },
      comment: { t: 'string', max: 255, help: 'Comment.' },
    },
    required: ['member'],
    list: () => S.cfg.addresses.filter(a => a.type === 'group'), keyOf: a => a.name,
    view: a => ({ name: a.name, uuid: a.uuid || (a.uuid = uuid()), member: a.value.split(' ').filter(Boolean), comment: a.comment || '' }),
    blank: k => ({ name: k, uuid: uuid(), member: [], comment: '' }),
    save(v, a) { const t = a || {}; Object.assign(t, { name: v.name, uuid: v.uuid, type: 'group', value: v.member.join(' '), comment: v.comment }); if (!a) S.cfg.addresses.push(t); },
    del: a => { const n = refsAddr(a.name); if (n) return ERR.used(n); S.cfg.addresses.splice(S.cfg.addresses.indexOf(a), 1); },
    rename: (a, nn) => renameAddr(a, nn),
  };

  const SVC = {
    path: 'firewall service custom', help: 'Configure custom services.', kind: 'table', key: 'name', max: 79, renamable: true,
    attrs: {
      category: { t: 'string', help: 'Service category.', ds: () => CATS.map(c => [c, '']) },
      protocol: { t: 'option', def: 'TCP/UDP/UDP-Lite/SCTP', help: 'Protocol type based on IANA numbers.', opts: { 'TCP/UDP/UDP-Lite/SCTP': 'TCP, UDP, UDP-Lite and SCTP.', ICMP: 'ICMP.', IP: 'IP.' } },
      'tcp-portrange': { t: 'string', when: v => v.protocol === 'TCP/UDP/UDP-Lite/SCTP', help: 'Multiple TCP port ranges.', check: s => portsOk(s) ? null : ERR.value(s) },
      'udp-portrange': { t: 'string', when: v => v.protocol === 'TCP/UDP/UDP-Lite/SCTP', help: 'Multiple UDP port ranges.', check: s => portsOk(s) ? null : ERR.value(s) },
      icmptype: { t: 'int', min: 0, max: 255, when: v => v.protocol === 'ICMP', help: 'ICMP type.' },
      'protocol-number': { t: 'int', def: 0, min: 0, max: 254, when: v => v.protocol === 'IP', help: 'IP protocol number.' },
      comment: { t: 'string', max: 255, help: 'Comment.' },
    },
    check: v => v.protocol === 'TCP/UDP/UDP-Lite/SCTP' && !v['tcp-portrange'] && !v['udp-portrange'] ? ERR.must('tcp-portrange') : null,
    list: () => S.cfg.services.filter(s => s.proto !== 'group'), keyOf: s => s.name,
    view: s => ({ name: s.name, category: s.cat || '', protocol: s.proto === 'any' ? 'IP' : s.proto === 'icmp' ? 'ICMP' : 'TCP/UDP/UDP-Lite/SCTP', 'tcp-portrange': s.proto === 'tcp' ? String(s.port).replace(/,/g, ' ') : '', 'udp-portrange': s.proto === 'udp' ? String(s.port).replace(/,/g, ' ') : (s.udpPort || ''), icmptype: s.icmp ?? '', 'protocol-number': s.pnum || 0, comment: s.comment || '' }),
    blank: k => ({ name: k, category: '', protocol: 'TCP/UDP/UDP-Lite/SCTP', 'tcp-portrange': '', 'udp-portrange': '', icmptype: '', 'protocol-number': 0, comment: '' }),
    save(v, s) {
      const t = s || {}; const base = { name: v.name, cat: v.category, comment: v.comment, udpPort: undefined, icmp: undefined, pnum: undefined };
      if (v.protocol === 'IP') Object.assign(t, base, { proto: 'any', port: '', pnum: v['protocol-number'] || undefined });
      else if (v.protocol === 'ICMP') Object.assign(t, base, { proto: 'icmp', port: '', icmp: v.icmptype === '' ? undefined : v.icmptype });
      else if (v['tcp-portrange']) Object.assign(t, base, { proto: 'tcp', port: v['tcp-portrange'], udpPort: v['udp-portrange'] || undefined });
      else Object.assign(t, base, { proto: 'udp', port: v['udp-portrange'] });
      if (!s) S.cfg.services.push(t);
    },
    del: s => { const n = refsSvc(s.name); if (n) return ERR.used(n); S.cfg.services.splice(S.cfg.services.indexOf(s), 1); },
    rename: (s, nn) => renameSvc(s, nn),
  };
  function renameSvc(s, nn) {
    const old = s.name; s.name = nn;
    S.cfg.policies.forEach(p => { p.service = p.service.map(x => x === old ? nn : x); });
    S.cfg.services.filter(g => g.proto === 'group').forEach(g => { g.members = g.members.map(x => x === old ? nn : x); g.port = g.members.join(' '); });
  }
  const SVCGRP = {
    path: 'firewall service group', help: 'Configure service groups.', kind: 'table', key: 'name', max: 79, renamable: true,
    attrs: { member: { t: 'list', help: 'Service objects contained within the group.', ds: svcDs }, comment: { t: 'string', max: 255, help: 'Comment.' } },
    required: ['member'],
    list: () => S.cfg.services.filter(s => s.proto === 'group'), keyOf: s => s.name,
    view: s => ({ name: s.name, member: [...(s.members || [])], comment: s.comment || '' }),
    blank: k => ({ name: k, member: [], comment: '' }),
    save(v, s) { const t = s || {}; Object.assign(t, { name: v.name, proto: 'group', members: v.member, port: v.member.join(' '), comment: v.comment }); if (!s) S.cfg.services.push(t); },
    del: s => { const n = refsSvc(s.name); if (n) return ERR.used(n); S.cfg.services.splice(S.cfg.services.indexOf(s), 1); },
    rename: (s, nn) => renameSvc(s, nn),
  };

  const STATIC = {
    path: 'router static', help: 'Configure IPv4 static routing tables.', kind: 'table', key: 'seq-num', int: true, purgeable: true,
    attrs: {
      status: { t: 'option', def: 'enable', help: 'Enable/disable this static route.', opts: EN },
      dst: { t: 'ipmask', net: true, def: '0.0.0.0/0', help: 'Destination IP and mask for this route.' },
      gateway: { t: 'ip', def: '0.0.0.0', help: 'Gateway IP for this route.' },
      distance: { t: 'int', def: 10, min: 1, max: 255, help: 'Administrative distance (1 - 255).' },
      priority: { t: 'int', def: 1, min: 1, max: 65535, help: 'Administrative priority (1 - 65535).' },
      device: { t: 'string', help: 'Gateway out interface or tunnel.', ds: ifDs },
      comment: { t: 'string', max: 255, help: 'Optional comments.' },
    },
    required: ['device'],
    list: () => S.cfg.routes, keyOf: r => r.id,
    view: r => ({ 'seq-num': r.id, status: r.status, dst: r.dst, gateway: r.gw || '0.0.0.0', distance: +r.distance || 10, priority: r.priority ?? 1, device: r.dev || '', comment: r.comment || '' }),
    blank: k => ({ 'seq-num': k, status: 'enable', dst: '0.0.0.0/0', gateway: '0.0.0.0', distance: 10, priority: 1, device: '', comment: '' }),
    save(v, r) { const t = r || { id: v['seq-num'] }; Object.assign(t, { status: v.status, dst: v.dst, gw: v.gateway, distance: v.distance, priority: v.priority, dev: v.device, comment: v.comment }); if (!r) S.cfg.routes.push(t); },
    del: r => { S.cfg.routes.splice(S.cfg.routes.indexOf(r), 1); },
    purge: () => { S.cfg.routes.length = 0; },
  };

  const GLOBAL = {
    path: 'system global', help: 'Configure global attributes.', kind: 'single',
    attrs: {
      'admin-https-redirect': { t: 'option', def: 'enable', help: 'Enable/disable redirection of HTTP administration access to HTTPS.', opts: EN },
      'admin-sport': { t: 'int', def: 443, min: 1, max: 65535, help: 'Administrative access port for HTTPS. (1 - 65535, default = 443).' },
      'admin-ssh-port': { t: 'int', def: 22, min: 1, max: 65535, help: 'Administrative access port for SSH. (1 - 65535, default = 22).' },
      admintimeout: { t: 'int', def: 5, min: 1, max: 480, help: 'Number of minutes before an idle administrator session times out (1 - 480 minutes (8 hours), default = 5).' },
      alias: { t: 'string', always: true, max: 35, help: 'Alias for your FortiGate unit.' },
      'gui-theme': { t: 'option', def: 'jade', help: 'Color scheme for the administration GUI.', opts: { jade: 'Jade theme.', neutrino: 'Neutrino theme.', mariner: 'Mariner theme.', graphite: 'Graphite theme.', melongene: 'Melongene theme.', 'jet-stream': 'Jet Stream theme.', security: 'Security Fabric theme.', retro: 'Retro theme.', 'dark-matter': 'Dark Matter theme.', onyx: 'Onyx theme.', eclipse: 'Eclipse theme.' } },
      hostname: { t: 'string', always: true, max: 35, help: 'FortiGate unit\'s hostname. Most models will truncate names longer than 24 characters.', check: s => /^[\w.-]+$/.test(s) ? null : ERR.value(s) },
      timezone: { t: 'string', always: true, help: 'Timezone database name. Enter ? to view the list of timezone.' },
    },
    view: () => { const c = S.cfg; return { 'admin-https-redirect': c.httpsRedirect || 'enable', 'admin-sport': c.sport ?? 443, 'admin-ssh-port': c.sshport ?? 22, admintimeout: c.idle, alias: c.alias ?? fgtName(), 'gui-theme': c.theme || 'jade', hostname: c.hostname, timezone: c.timezone }; },
    save(v) { Object.assign(S.cfg, { httpsRedirect: v['admin-https-redirect'], sport: v['admin-sport'], sshport: v['admin-ssh-port'], idle: v.admintimeout, alias: v.alias, theme: v['gui-theme'], hostname: v.hostname, timezone: v.timezone }); },
  };
  const DNS = {
    path: 'system dns', help: 'Configure DNS.', kind: 'single',
    attrs: {
      primary: { t: 'ip', always: true, def: '0.0.0.0', help: 'Primary DNS server IP address.' },
      secondary: { t: 'ip', always: true, def: '0.0.0.0', help: 'Secondary DNS server IP address.' },
      protocol: { t: 'option', def: 'cleartext', help: 'DNS transport protocols.', opts: { cleartext: 'DNS over UDP/53, DNS over TCP/53.', dot: 'DNS over TLS/853.', doh: 'DNS over HTTPS/443.' } },
    },
    view: () => ({ primary: S.cfg.dns1, secondary: S.cfg.dns2, protocol: S.cfg.dnsProto || 'cleartext' }),
    save(v) { Object.assign(S.cfg, { dns1: v.primary, dns2: v.secondary, dnsProto: v.protocol }); },
  };
  const admins = () => [S.cfg.admin, ...(S.cfg.admins || [])];
  const ADMIN = {
    path: 'system admin', help: 'Configure admin users.', kind: 'table', key: 'name', max: 64,
    attrs: {
      trusthost1: { t: 'ipmask', net: true, def: '0.0.0.0/0', help: 'Any IPv4 address or subnet address and netmask from which the administrator can connect to the FortiGate unit. Default allows access from any IPv4 address.' },
      accprofile: { t: 'string', help: 'Access profile for this administrator.', ds: () => [['super_admin', ''], ['prof_admin', '']] },
      vdom: { t: 'string', ro: true, always: true, help: 'Virtual domain(s) that the administrator can access.' },
      password: { t: 'pass', help: 'Admin user password.' },
      comments: { t: 'string', max: 255, help: 'Comment.' },
    },
    required: ['accprofile'],
    list: admins, keyOf: a => a.user,
    view: a => ({ name: a.user, trusthost1: a.trust || '0.0.0.0/0', accprofile: a.prof || 'super_admin', vdom: 'root', password: a.pass, comments: a.comments || '' }),
    blank: k => ({ name: k, trusthost1: '0.0.0.0/0', accprofile: '', vdom: 'root', password: '', comments: '' }),
    save(v, a) { const t = a || {}; Object.assign(t, { user: v.name, trust: v.trusthost1, prof: v.accprofile, pass: v.password, comments: v.comments }); if (!a) (S.cfg.admins = S.cfg.admins || []).push(t); },
    del: a => { if (a === S.cfg.admin) return `Cannot delete the logged-in administrator.\nCommand fail. Return code -37`; S.cfg.admins.splice(S.cfg.admins.indexOf(a), 1); },
  };
  const ULOCAL = {
    path: 'user local', help: 'Configure local users.', kind: 'table', key: 'name', max: 64,
    attrs: {
      status: { t: 'option', def: 'enable', help: 'Enable/disable allowing the local user to authenticate with the FortiGate unit.', opts: EN },
      type: { t: 'option', def: 'password', help: 'Authentication method.', opts: { password: 'Password authentication.', radius: 'RADIUS server authentication.', tacacs_plus: 'TACACS+ server authentication.', ldap: 'LDAP server authentication.' } },
      passwd: { t: 'pass', when: v => v.type === 'password', help: 'User\'s password.' },
      'two-factor': { t: 'option', def: 'disable', help: 'Enable/disable two-factor authentication.', opts: { disable: 'disable', fortitoken: 'FortiToken', email: 'Email authentication code.', sms: 'SMS authentication code.' } },
      'email-to': { t: 'string', max: 63, help: 'Two-factor recipient\'s email address.' },
    },
    list: () => S.cfg.users, keyOf: u => u.name,
    view: u => ({ name: u.name, status: u.status, type: u.type || 'password', passwd: u.pass || '', 'two-factor': u.tf || 'disable', 'email-to': u.email || '' }),
    blank: k => ({ name: k, status: 'enable', type: 'password', passwd: '', 'two-factor': 'disable', 'email-to': '' }),
    save(v, u) { const t = u || { group: '' }; Object.assign(t, { name: v.name, status: v.status, type: v.type, pass: v.passwd, tf: v['two-factor'], email: v['email-to'] }); if (!u) S.cfg.users.push(t); },
    del: u => { S.cfg.users.splice(S.cfg.users.indexOf(u), 1); },
  };
  const ugroups = () => [...new Set([...(S.cfg.ugroups || []), ...S.cfg.users.map(u => u.group).filter(Boolean)])];
  const UGROUP = {
    path: 'user group', help: 'Configure user groups.', kind: 'table', key: 'name', max: 35,
    attrs: {
      'group-type': { t: 'option', def: 'firewall', help: 'Set the group to be for firewall authentication, FSSO, RSSO, or guest users.', opts: { firewall: 'Firewall.', 'fsso-service': 'Fortinet Single Sign-On Service.', rsso: 'RADIUS based Single Sign-On Service.', guest: 'Guest.' } },
      member: { t: 'list', help: 'Names of users, peers, LDAP severs, RADIUS servers or external idp servers to add to the user group.', ds: () => S.cfg.users.map(u => [u.name, 'local user']) },
    },
    list: () => ugroups().map(name => ({ name })), keyOf: g => g.name,
    view: g => ({ name: g.name, 'group-type': 'firewall', member: S.cfg.users.filter(u => u.group === g.name).map(u => u.name) }),
    blank: k => ({ name: k, 'group-type': 'firewall', member: [] }),
    save(v) { S.cfg.ugroups = [...new Set([...(S.cfg.ugroups || []), v.name])]; S.cfg.users.forEach(u => { if (v.member.includes(u.name)) u.group = v.name; else if (u.group === v.name) u.group = ''; }); },
    del: g => { S.cfg.ugroups = (S.cfg.ugroups || []).filter(x => x !== g.name); S.cfg.users.forEach(u => { if (u.group === g.name) u.group = ''; }); },
  };
  const P1 = {
    path: 'vpn ipsec phase1-interface', help: 'Configure VPN remote gateway.', kind: 'table', key: 'name', max: 15,
    attrs: {
      interface: { t: 'string', help: 'Local physical, aggregate, or VLAN outgoing interface.', ds: ifDs },
      'ike-version': { t: 'option', def: '1', help: 'IKE protocol version.', opts: { 1: 'Use IKEv1 protocol.', 2: 'Use IKEv2 protocol.' } },
      peertype: { t: 'option', def: 'peer', help: 'Accept this peer type.', opts: { any: 'Accept any peer ID.', one: 'Accept this peer identity.', dialup: 'Accept peer ID in dialup group.', peer: 'Accept this peer certificate.', peergrp: 'Accept this peer certificate group.' } },
      'net-device': { t: 'option', def: 'disable', help: 'Enable/disable kernel device creation.', opts: EN },
      proposal: { t: 'string', def: PROP, always: true, bare: true, help: 'Phase1 proposal.' },
      'remote-gw': { t: 'ip', help: 'Remote VPN gateway.' },
      psksecret: { t: 'pass', help: 'Pre-shared secret for PSK authentication (ASCII string or hexadecimal encoded with a leading 0x).' },
    },
    required: ['interface', 'remote-gw', 'psksecret'],
    list: () => S.cfg.vpn, keyOf: v => v.name,
    view: v => ({ name: v.name, interface: v.local, 'ike-version': String(v.ike || '1'), peertype: v.peertype || 'any', 'net-device': v.netdev || 'disable', proposal: v.prop || PROP, 'remote-gw': v.remote, psksecret: v.psk }),
    blank: k => ({ name: k, interface: '', 'ike-version': '1', peertype: 'peer', 'net-device': 'disable', proposal: PROP, 'remote-gw': '', psksecret: '' }),
    save(v, t0) { const t = t0 || { status: 'down', subnet: '0.0.0.0/0' }; Object.assign(t, { name: v.name, local: v.interface, ike: v['ike-version'], peertype: v.peertype, netdev: v['net-device'], prop: v.proposal, remote: v['remote-gw'], psk: v.psksecret }); if (!t0) S.cfg.vpn.push(t); },
    del: v => { S.cfg.vpn.splice(S.cfg.vpn.indexOf(v), 1); },
  };
  const P2 = {
    path: 'vpn ipsec phase2-interface', help: 'Configure VPN autokey tunnel.', kind: 'table', key: 'name', max: 35,
    attrs: {
      phase1name: { t: 'string', help: 'Phase 1 determines the options required for phase 2.', ds: () => S.cfg.vpn.map(v => [v.name, 'phase1-interface']) },
      proposal: { t: 'string', def: 'aes128-sha1 aes256-sha1 aes128-sha256 aes256-sha256 aes128gcm aes256gcm chacha20poly1305', bare: true, help: 'Phase2 proposal.' },
      'src-subnet': { t: 'ipmask', net: true, def: '0.0.0.0/0', help: 'Local subnet of the IPsec tunnel.' },
      'dst-subnet': { t: 'ipmask', net: true, def: '0.0.0.0/0', help: 'Remote subnet of the IPsec tunnel.' },
    },
    required: ['phase1name'],
    list: () => S.cfg.vpn.filter(v => !v.p2del).map(v => ({ name: v.p2name || v.name, _v: v })), keyOf: m => m.name,
    view: m => ({ name: m.name, phase1name: m._v.name, proposal: m._v.p2prop || 'aes128-sha1 aes256-sha1 aes128-sha256 aes256-sha256 aes128gcm aes256gcm chacha20poly1305', 'src-subnet': m._v.p2src || '0.0.0.0/0', 'dst-subnet': m._v.subnet || '0.0.0.0/0' }),
    blank: k => ({ name: k, phase1name: '', proposal: 'aes128-sha1 aes256-sha1 aes128-sha256 aes256-sha256 aes128gcm aes256gcm chacha20poly1305', 'src-subnet': '0.0.0.0/0', 'dst-subnet': '0.0.0.0/0' }),
    save(v) { const t = S.cfg.vpn.find(x => x.name === v.phase1name); Object.assign(t, { p2name: v.name, p2prop: v.proposal, p2src: v['src-subnet'], subnet: v['dst-subnet'], p2del: false }); },
    del: m => { m._v.p2del = true; },
  };
  // Order matters: it is the order "show" prints a full configuration in.
  const SCHEMAS = [GLOBAL, IFACE, DNS, ADMIN, ADDRESS, ADDRGRP, SVC, SVCGRP, ULOCAL, UGROUP, P1, P2, POLICY, STATIC];
  const SCH = Object.fromEntries(SCHEMAS.map(s => [s.path, s]));
  const keyFmt = (sch, k) => sch.int ? String(k) : q(k);
  const visible = (a, v) => !a.when || a.when(v);

  // ---------- formatting ----------
  function fmt(a, v) {
    switch (a.t) {
      case 'string': return a.bare ? String(v) : q(v);
      case 'list': return v.map(q).join(' ');
      case 'flags': return v.join(' ');
      case 'ipmask': return cidr2(v);
      case 'pass': return encOf(v);
      default: return String(v);
    }
  }
  function setLines(sch, v, full) {
    return Object.entries(sch.attrs).filter(([k, a]) => visible(a, v) && (full ? !(isEmpty(v[k]) && a.t !== 'string') : (a.always ? !isEmpty(v[k]) : (!isEmpty(v[k]) && !same(v[k], a.def)))))
      .map(([k, a]) => `set ${k} ${isEmpty(v[k]) ? '""' : fmt(a, v[k])}`);
  }
  function showSch(sch, key, full) {
    if (sch.kind === 'single') return [`config ${sch.path}`, ...setLines(sch, sch.view(), full).map(l => '    ' + l), 'end'].join('\n');
    const items = sch.list().filter(m => key === undefined || String(sch.keyOf(m)) === String(key));
    if (key !== undefined && !items.length) return ERR.notfound();
    return [`config ${sch.path}`, ...items.flatMap(m => { const v = sch.view(m); return [`    edit ${keyFmt(sch, sch.keyOf(m))}`, ...setLines(sch, v, full).map(l => '        ' + l), '    next']; }), 'end'].join('\n');
  }
  function getLines(sch, v, key) {
    const rows = [...(key ? [[sch.key, String(v[sch.key] ?? key)]] : []), ...Object.entries(sch.attrs).filter(([, a]) => visible(a, v)).map(([k, a]) => [k, isEmpty(v[k]) ? '' : a.t === 'pass' ? '*' : a.t === 'ipmask' ? cidr2(v[k]) : a.t === 'list' ? v[k].map(q).join(' ') : Array.isArray(v[k]) ? v[k].join(' ') : String(v[k])])];
    const w = Math.max(...rows.map(r => r[0].length)) + 1;
    return rows.map(([k, x]) => `${k.padEnd(w)}: ${x}`).join('\n');
  }
  function showAll(full) {
    const head = `#config-version=${fgtName().replace('FortiGate-', 'FG')}-${VER.slice(1)}-FW-build${BUILD}-${BDATE}:opmode=0:vdom=0:user=${S.cfg.admin.user}\n#conf_file_ver=${(ip2n(S.cfg.serial.length + '.0.0.1') % 99991) + 300000}\n#buildno=${BUILD}\n#global_vdom=1`;
    return head + '\n' + SCHEMAS.map(s => showSch(s, undefined, full)).join('\n');
  }

  // =====================================================================
  //  Session state
  // =====================================================================
  const fresh = () => ({ sch: null, edit: null, single: null, confirm: null, tab: null, pingOpt: { count: 5, size: 56, src: 'auto', timeout: 2, ttl: 64 }, sesf: {}, logf: { cat: '0', lines: 10 }, dbg: { on: false, fn: false, ts: false, count: 0, f: {}, tid: 0 } });
  const st = () => cli.fgt || (cli.fgt = fresh());

  // =====================================================================
  //  Config-mode commands (inside "config <path>")
  // =====================================================================
  function attrByPrefix(sch, v, t) {
    const keys = Object.keys(sch.attrs).filter(k => visible(sch.attrs[k], v));
    if (keys.includes(t)) return { k: t };
    const m = keys.filter(k => k.startsWith(t));
    return m.length === 1 ? { k: m[0] } : m.length ? { err: ERR.ambig(t) } : { err: ERR.parse(t) };
  }
  function setAttr(sch, v, k, vals, mode) {
    const a = sch.attrs[k];
    if (a.ro) return ERR.parse(k);
    if (mode === 'unset') { v[k] = clone(a.def ?? (a.t === 'list' || a.t === 'flags' ? [] : a.t === 'int' ? '' : '')); return null; }
    if (!vals.length) return ERR.value('');
    if (mode !== 'set' && a.t !== 'list' && a.t !== 'flags') return ERR.parse(k);
    switch (a.t) {
      case 'string': {
        const s = vals.join(' ');
        if (a.ds && !a.ds(v).some(([n]) => n === s)) return ERR.ds(s);
        if (a.max && s.length > a.max) return ERR.value(s);
        const e = a.check && a.check(s, v); if (e) return e; v[k] = s; return null;
      }
      case 'int': { const s = vals[0]; if (vals.length > 1) return ERR.parse(vals[1]); if (!/^\d+$/.test(s) || (a.min !== undefined && +s < a.min) || (a.max !== undefined && +s > a.max)) return ERR.value(s); v[k] = +s; return null; }
      case 'option': {
        if (vals.length > 1) return ERR.parse(vals[1]);
        const keys = Object.keys(a.opts), m = keys.includes(vals[0]) ? [vals[0]] : keys.filter(o => o.startsWith(vals[0]));
        if (m.length !== 1) return ERR.parse(vals[0]); v[k] = m[0]; return null;
      }
      case 'ip': { if (vals.length > 1) return ERR.parse(vals[1]); if (!validIP(vals[0])) return ERR.value(vals[0]); v[k] = vals[0]; return null; }
      case 'ipmask': {
        const p = parseIpMask(vals); if (!p) return ERR.value(vals.join(' '));
        const ip = a.net ? n2ip(ip2n(p.ip) & ip2n(prefixMask(p.len))) : p.ip, val = `${ip}/${p.len}`;
        const e = a.check && a.check(val, v); if (e) return e; v[k] = val; return null;
      }
      case 'list': case 'flags': {
        const allowed = a.t === 'flags' ? Object.keys(a.opts) : a.ds(v).map(([n]) => n);
        const bad = vals.find(x => !allowed.includes(x)); if (bad !== undefined) return a.t === 'flags' ? ERR.parse(bad) : ERR.ds(bad);
        const cur = v[k] || [];
        v[k] = [...new Set(mode === 'append' ? [...cur, ...vals] : mode === 'unselect' ? cur.filter(x => !vals.includes(x)) : vals)];
        return null;
      }
      case 'pass': v[k] = vals[0]; return null;
    }
    return ERR.parse(k);
  }
  function validate(sch, v) {
    for (const k of sch.required || []) if (visible(sch.attrs[k], v) && isEmpty(v[k])) return ERR.must(k);
    return sch.check ? sch.check(v) : null;
  }
  function commitEdit() {
    const s = st(), e = s.edit; const err = validate(s.sch, e.v); if (err) return err;
    if (e.isNew && s.sch.int && e.key === 0) { e.v[s.sch.key] = Math.max(0, ...s.sch.list().map(s.sch.keyOf)) + 1; }
    s.sch.save(e.v, e.orig); addLog('event', 'config', `Object attribute configured by ${S.cfg.admin.user} via ssh: ${s.sch.path} ${e.isNew ? 'added' : 'edited'} ${e.v[s.sch.key] ?? e.v.name}`); save(); s.edit = null; return null;
  }
  const TABLE_CMDS = sch => Object.assign({ clone: 'Clone table entry.', delete: 'Delete table entry.', edit: 'Create new table entry or edit existing one.', end: 'End and save last config.', get: 'Get dynamic and system information.' }, sch.movable ? { move: 'Move table entry.' } : {}, sch.purgeable ? { purge: 'Clear all table entries.' } : {}, sch.renamable ? { rename: 'Rename table entry.' } : {}, { show: 'Show configuration.' });
  const EDIT_CMDS = { set: 'Modify value.', unset: 'Restore default value.', append: 'Append values to a list attribute.', select: 'Clear all values and select new values.', unselect: 'Remove values from a list attribute.', get: 'Get dynamic and system information.', show: 'Show configuration.', next: 'Configure next table entry.', abort: 'End and discard last config.', end: 'End and save last config.' };
  const SINGLE_CMDS = { set: 'Modify value.', unset: 'Restore default value.', get: 'Get dynamic and system information.', show: 'Show configuration.', abort: 'End and discard last config.', end: 'End and save last config.' };
  function pickCmd(cmds, t) { const ks = Object.keys(cmds); if (ks.includes(t)) return { c: t }; const m = ks.filter(k => k.startsWith(t)); return m.length === 1 ? { c: m[0] } : m.length ? { err: ERR.ambig(t) } : { err: ERR.parse(t) }; }

  function inEdit(a) {
    const s = st(), e = s.edit || s.single, sch = s.sch, v = e.v;
    const { c, err } = pickCmd(s.edit ? EDIT_CMDS : SINGLE_CMDS, a[0]); if (err) return err;
    if (['set', 'unset', 'append', 'select', 'unselect'].includes(c)) {
      if (!a[1]) return ERR.parse('');
      const r = attrByPrefix(sch, v, a[1]); if (r.err) return r.err;
      return setAttr(sch, v, r.k, a.slice(2), c === 'select' ? 'set' : c) || '';
    }
    if (c === 'get') return getLines(sch, v, s.edit ? e.key : null);
    if (c === 'show') return s.edit ? [`config ${sch.path}`, `    edit ${keyFmt(sch, e.key)}`, ...setLines(sch, v, a[1] === 'full-configuration').map(l => '        ' + l), '    next', 'end'].join('\n') : [`config ${sch.path}`, ...setLines(sch, v, a[1] === 'full-configuration').map(l => '    ' + l), 'end'].join('\n');
    if (c === 'abort') { s.edit = null; s.single = null; s.sch = null; return ''; }
    if (c === 'next') { return commitEdit() || ''; }
    if (c === 'end') {
      if (s.edit) { const r = commitEdit(); if (r) return r; }
      else { const r = validate(sch, v); if (r) return r; sch.save(v); addLog('event', 'config', `Object attribute configured by ${S.cfg.admin.user} via ssh: ${sch.path}`); save(); s.single = null; }
      s.sch = null; return '';
    }
    return ERR.parse(a[0]);
  }
  function inTable(a) {
    const s = st(), sch = s.sch, find = k => sch.list().find(m => String(sch.keyOf(m)) === String(k));
    const { c, err } = pickCmd(TABLE_CMDS(sch), a[0]); if (err) return err;
    if (c === 'end') { s.sch = null; return ''; }
    if (c === 'show') return showSch(sch, a[1] && a[1] !== 'full-configuration' ? a[1] : undefined, a[1] === 'full-configuration');
    if (c === 'get') { if (a[1]) { const m = find(a[1]); return m ? getLines(sch, sch.view(m), sch.keyOf(m)) : ERR.notfound(); } return sch.list().map(m => `== [ ${sch.keyOf(m)} ]\n${sch.key}: ${sch.keyOf(m)}`).join('\n'); }
    if (c === 'edit') {
      const k = a[1]; if (k === undefined) return ERR.parse('');
      if (sch.int && !/^\d+$/.test(k)) return ERR.value(k);
      if (sch.max && k.length > sch.max) return ERR.value(k);
      const m = find(k);
      if (m) { s.edit = { key: sch.int ? +k : k, orig: m, v: clone(sch.view(m)), isNew: false }; return ''; }
      if (sch.fixed || !sch.blank) return ERR.notfound();
      s.edit = { key: sch.int ? +k : k, orig: null, v: sch.blank(sch.int ? +k : k), isNew: true };
      return sch.int && +k === 0 ? '' : `new entry '${k}' added`;
    }
    if (c === 'delete') { const m = find(a[1]); if (!m || sch.fixed || !sch.del) return ERR.notfound(); const r = sch.del(m); if (r) return r; save(); return ''; }
    if (c === 'purge') { s.confirm = { fn: () => { sch.purge(); save(); return ''; } }; return 'This operation will clear all table!\nDo you want to continue? (y/n)'; }
    if (c === 'move') {
      const [, x, where, y] = a; const L = sch.list(), i = L.findIndex(m => String(sch.keyOf(m)) === x), j = L.findIndex(m => String(sch.keyOf(m)) === y);
      if (!['before', 'after'].includes(where)) return ERR.parse(where || ''); if (i < 0 || j < 0) return ERR.notfound();
      const [m] = L.splice(i, 1); const jj = L.indexOf(sch.list().find(mm => String(sch.keyOf(mm)) === y)); L.splice(where === 'before' ? jj : jj + 1, 0, m); save(); return '';
    }
    if (c === 'rename') { const [, x, to, y] = a; if (to !== 'to' || !y) return ERR.parse(to || ''); const m = find(x); if (!m) return ERR.notfound(); if (find(y)) return `The new name is already in use.\nCommand fail. Return code -15`; sch.rename(m, y); save(); return ''; }
    if (c === 'clone') {
      const [, x, to, y] = a; if (to !== 'to' || y === undefined) return ERR.parse(to || ''); const m = find(x); if (!m) return ERR.notfound(); if (find(y)) return `entry '${y}' already exists\nCommand fail. Return code -15`;
      if (sch.int && !/^\d+$/.test(y)) return ERR.value(y);
      const v = clone(sch.view(m)); v[sch.key] = sch.int ? +y : y; if ('uuid' in v) v.uuid = uuid(); if (sch.key === 'name' || sch.key === 'policyid') { if ('name' in v && sch.key !== 'name') v.name = v.name ? v.name + '_clone' : ''; else v.name = y; }
      sch.save(v, null); save(); return '';
    }
    return ERR.parse(a[0]);
  }

  // =====================================================================
  //  get / diagnose / execute
  // =====================================================================
  function sysStatus() {
    const m = MODELS[S.model], c = S.cfg, d = new Date();
    const db = (a, b) => `${a}.${String(b).padStart(5, '0')}(${new Date(d - rnd(1, 6) * 864e5).toISOString().slice(0, 16).replace('T', ' ')})`;
    return [`Version: ${fgtName()} ${VER},build${BUILD},${BDATE} (GA.F)`, 'First GA patch build date: 230509', 'Security Level: 2', 'Firmware Signature: certified', `Virus-DB: ${db(92, 4512)}`, `Extended DB: ${db(92, 4512)}`, `AV AI/ML Model: ${db(2, 17321)}`, `IPS-DB: ${db(28, 911)}`, 'IPS-ETDB: 0.00000(2001-01-01 00:00)', `APP-DB: ${db(28, 911)}`, `FMWP-DB: ${db(24, 92)}`, `IPS Malicious URL Database: ${db(5, 95)}`, 'IoT-Detect: 0.00000(2022-08-17 17:31)', 'OT-Detect-DB: 0.00000(2001-01-01 00:00)', 'OT-Patch-DB: 0.00000(2001-01-01 00:00)', 'OT-Threat-DB: 6.00741(2015-12-01 02:30)', `IPS Engine: 7.00517(2024-04-09 14:53)`, `Serial-Number: ${c.serial}`, m.hw === 'vm' ? 'License Status: Valid' : 'BIOS version: 05000029', m.hw === 'vm' ? `VM Resources: ${m.cpu} CPU/${m.cpu} allowed, ${m.ram * 1024 - 33} MB RAM` : 'System Part-Number: P24282-05', 'Log hard disk: Not available', `Hostname: ${c.hostname}`, 'Private Encryption: Disable', 'Operation Mode: NAT', 'Current virtual domain: root', 'Max number of virtual domains: 10', 'Virtual domains status: 1 in NAT mode, 0 in TP mode', 'Virtual domain configuration: disable', 'FIPS-CC mode: disable', 'Current HA mode: standalone', `Branch point: ${BUILD}`, 'Release Version Information: GA', `System time: ${d.toString().slice(0, 24)}`, 'Last reboot reason: warm reboot'].join('\n');
  }
  function perfStatus() {
    const f = S.flow, m = MODELS[S.model], tot = m.ram * 1024 * 1000 - 18000, used = Math.round(tot * f.mem.at(-1) / 100), cpu = f.cpu.at(-1);
    const up = Math.floor((Date.now() - S.boot) / 1000);
    return [`CPU states: ${Math.round(cpu * .6)}% user ${Math.round(cpu * .3)}% system 0% nice ${Math.max(0, 100 - cpu)}% idle 0% iowait 0% irq ${Math.round(cpu * .1)}% softirq`, ...Array.from({ length: m.cpu }, (_, i) => `CPU${i} states: ${Math.max(0, Math.round(cpu * .6) + rnd(-3, 3))}% user ${Math.round(cpu * .3)}% system 0% nice ${Math.max(0, 100 - cpu + rnd(-3, 3))}% idle 0% iowait 0% irq 0% softirq`), `Memory: ${tot}k total, ${used}k used (${f.mem.at(-1)}.0%), ${tot - used - Math.round(tot * .1)}k free (${(90 - f.mem.at(-1)).toFixed(1)}%), ${Math.round(tot * .1)}k freeable (10.0%)`, `Average network usage: ${f.bw.at(-1) * 37} / ${f.bw.at(-1) * 21} kbps in 1 minute, ${f.bw.at(-2) * 35} / ${f.bw.at(-2) * 20} kbps in 10 minutes, ${f.bw[0] * 33} / ${f.bw[0] * 19} kbps in 30 minutes`, `Maximal network usage: ${Math.max(...f.bw) * 51} / ${Math.max(...f.bw) * 30} kbps in 1 minute, ${Math.max(...f.bw) * 60} / ${Math.max(...f.bw) * 33} kbps in 10 minutes, ${Math.max(...f.bw) * 66} / ${Math.max(...f.bw) * 40} kbps in 30 minutes`, `Average sessions: ${f.ses.at(-1)} sessions in 1 minute, ${f.ses.at(-5) || f.ses[0]} sessions in 10 minutes, ${f.ses[0]} sessions in 30 minutes`, `Maximal sessions: ${Math.max(...f.ses)} sessions in 1 minute, ${Math.max(...f.ses) + 3} sessions in 10 minutes, ${Math.max(...f.ses) + 5} sessions in 30 minutes`, `Average session setup rate: 0 sessions per second in last 1 minute, 0 sessions per second in last 10 minutes, 0 sessions per second in last 30 minutes`, `Maximal session setup rate: ${rnd(1, 9)} sessions per second in last 1 minute, ${rnd(5, 15)} sessions per second in last 10 minutes, ${rnd(9, 25)} sessions per second in last 30 minutes`, `Average NPU sessions: 0 sessions in last 1 minute, 0 sessions in last 10 minutes, 0 sessions in last 30 minutes`, 'Virus caught: 0 total in 1 minute', 'IPS attacks blocked: 0 total in 1 minute', `Uptime: ${Math.floor(up / 86400)} days,  ${Math.floor(up % 86400 / 3600)} hours,  ${Math.floor(up % 3600 / 60)} minutes`].join('\n');
  }
  const ifMode = i => i.mode || 'static';
  function getSysIface(args) {
    if ((args[0] || '').startsWith('phy')) {
      return '== [onboard]\n' + S.cfg.interfaces.map(i => `        ==[${i.name}]\n                mode: ${ifMode(i)}\n                ip: ${i.ip} ${i.mask}\n                ipv6: ::/0\n                status: ${i.status === 'up' && i.link ? 'up' : 'down'}\n                speed: ${i.link && i.status === 'up' ? '1000Mbps (Duplex: full)' : 'n/a'}\n                FEC: none\n                FEC_cap: none`).join('\n');
    }
    return S.cfg.interfaces.map(i => `== [ ${i.name} ]\nname: ${i.name}   mode: ${ifMode(i)}    ip: ${i.ip} ${i.mask}   status: ${i.status}    netbios-forward: disable    type: physical   ring-rx: 0   ring-tx: 0   netflow-sampler: disable    sflow-sampler: disable    src-check: enable    explicit-web-proxy: disable    explicit-ftp-proxy: disable    proxy-captive-portal: disable    mtu-override: disable    wccp: disable    drop-overlapped-fragment: disable    drop-fragment: disable    `).join('\n');
  }
  function rtTable(db) {
    const c = S.cfg, L = ['Codes: K - kernel, C - connected, S - static, R - RIP, B - BGP', '       O - OSPF, IA - OSPF inter area', '       N1 - OSPF NSSA external type 1, N2 - OSPF NSSA external type 2', '       E1 - OSPF external type 1, E2 - OSPF external type 2', '       i - IS-IS, L1 - IS-IS level-1, L2 - IS-IS level-2, ia - IS-IS inter area', '       V - BGP VPNv4', '       * - candidate default', ''];
    if (db) L.splice(7, 0, '', '       > - selected route, * - FIB route, p - stale info');
    L.push('Routing table for VRF=0');
    const up = d => { const i = ifc(d); return i && i.link && i.status === 'up'; };
    const st = c.routes.filter(r => r.status === 'enable' && (db || up(r.dev)));
    const best = {}; st.forEach(r => { if (up(r.dev) && (!best[r.dst] || r.distance < best[r.dst].distance)) best[r.dst] = r; });
    st.forEach(r => { const sel = best[r.dst] === r; if (!db && !sel) return; L.push(`${db ? `S    ${sel ? '*>' : '  '} ` : 'S'.padEnd(r.dst === '0.0.0.0/0' ? 1 : 8)}${!db && r.dst === '0.0.0.0/0' ? '*      ' : ''}${r.dst} [${r.distance}/0] via ${r.gw}, ${r.dev}${up(r.dev) ? '' : ' inactive'}, [${r.priority ?? 1}/0]`); });
    c.interfaces.filter(i => i.link && i.status === 'up' && i.ip !== '0.0.0.0').sort((a, b) => ip2n(a.ip) - ip2n(b.ip)).forEach(i => L.push(`${db ? 'C    *> ' : 'C       '}${n2ip(ip2n(i.ip) & ip2n(i.mask))}/${maskPrefix(i.mask)} is directly connected, ${i.name}`));
    return L.join('\n');
  }
  function arpRows() {
    const rows = [], seen = new Set();
    S.cfg.routes.filter(r => r.status === 'enable' && validIP(r.gw || '') && r.gw !== '0.0.0.0').forEach(r => { const i = ifc(r.dev); if (i && i.link && !seen.has(r.gw)) { seen.add(r.gw); rows.push([r.gw, rnd(0, 3), macOf(r.gw).replace('04:d5:90', '00:09:0f'), r.dev]); } });
    S.logs.filter(l => l.type === 'traffic').slice(0, 30).forEach(l => { const f = flowOf(l); if (f && !seen.has(f.src) && l.srcintf && ifc(l.srcintf)) { const i = ifc(l.srcintf); if (i.ip !== '0.0.0.0' && inNet(f.src, i.ip, maskPrefix(i.mask))) { seen.add(f.src); rows.push([f.src, rnd(0, 9), macOf(f.src).replace('04:d5:90', '3c:52:82'), l.srcintf]); } } });
    return rows;
  }
  function hwStatus() {
    const m = MODELS[S.model];
    const cpu = m.hw === 'vm' ? 'Intel(R) Xeon(R) CPU @ 2.20GHz' : m.hw === 'x86' ? 'Intel(R) Xeon(R) CPU D-2146NT @ 2.30GHz' : 'ARMv8';
    return [`Model name: ${fgtName()}`, m.hw === 'vm' ? null : `ASIC version: ${m.hw === 'soc' ? 'SOC4' : 'NP6XLITE'}`, `CPU: ${cpu}`, `Number of CPUs: ${m.cpu}`, `RAM: ${m.ram * 1024 - 120} MB`, m.hw === 'soc' ? 'EMMC: 3662 MB(MLC) Ref: 2.0' : null, `Hard disk: ${m.hw === 'x86' ? '480 GB' : 'not available'}`, 'USB Flash: not available', `Network Card chipset: ${m.hw === 'vm' ? 'Intel(R) Gigabit Ethernet Network Driver (rev.0000)' : 'FortiASIC NP6XLITE Adapter (rev.)'}`].filter(Boolean).join('\n');
  }
  function sessions(sf = st().sesf) {
    return S.logs.filter(l => l.type === 'traffic' && l.action === 'accept').slice(0, 40).map(l => ({ l, f: flowOf(l) })).filter(({ f, l }) => f && (!sf.src || f.src === sf.src) && (!sf.dst || f.dst === sf.dst) && (!sf.dport || f.port === +sf.dport) && (!sf.policy || String(l.policy) === sf.policy) && (!sf.proto || PROTO[f.proto] === +sf.proto));
  }
  function sessionList() {
    const out = ['PROTO   EXPIRE SOURCE           SOURCE-NAT       DESTINATION      DESTINATION-NAT'];
    sessions().forEach(({ l, f }) => { const p = S.cfg.policies.find(x => x.id === l.policy); const eg = ifc(l.dstintf) || {}; const sp = sportOf(l); out.push(`${col(f.proto, 8)}${col(String(f.proto === 'udp' ? rnd(100, 180) : rnd(3000, 3600)), 7)}${col(f.src + ':' + sp, 17)}${col(p && p.nat ? `${eg.ip}:${natPort(sp)}` : '-', 17)}${col(f.dst + ':' + f.port, 17)}-`); });
    return out.join('\n');
  }
  function sessionVerbose() {
    const ss = sessions(); if (!ss.length) return 'total session 0';
    return ss.slice(0, 10).map(({ l, f }, k) => {
      const p = S.cfg.policies.find(x => x.id === l.policy) || {}, ing = ifc(l.srcintf) || {}, eg = ifc(l.dstintf) || {}, sp = sportOf(l), nat = p.nat;
      const rt = routeLookup(f.dst) || {};
      return [`session info: proto=${PROTO[f.proto]} proto_state=${f.proto === 'tcp' ? '01' : '00'} duration=${rnd(1, 300)} expire=${f.proto === 'udp' ? rnd(100, 180) : rnd(3000, 3599)} timeout=${f.proto === 'udp' ? 180 : 3600} flags=00000000 socktype=0 sockport=0 av_idx=0 use=3`, 'origin-shaper=', 'reply-shaper=', 'per_ip_shaper=', 'class_id=0 ha_id=0 policy_dir=0 tunnel=/ vlan_cos=0/255', `state=log may_dirty${p.av || p.ips ? ' ndr' : ''} f00`, `statistic(bytes/packets/allow_err): org=${l.bytes >> 2}/${rnd(5, 40)}/1 reply=${l.bytes}/${rnd(5, 40)}/1 tuples=2`, `tx speed(Bps/kbps): ${rnd(50, 900)}/${rnd(0, 7)} rx speed(Bps/kbps): ${rnd(100, 9000)}/${rnd(0, 70)}`, `orgin->sink: org pre->post, reply pre->post dev=${S.cfg.interfaces.indexOf(ing) + 3}->${S.cfg.interfaces.indexOf(eg) + 3}/${S.cfg.interfaces.indexOf(eg) + 3}->${S.cfg.interfaces.indexOf(ing) + 3} gwy=${rt.gw || f.dst}/${f.src}`, `hook=${nat ? 'post' : 'pre'} dir=org act=${nat ? 'snat' : 'noop'} ${f.src}:${sp}->${f.dst}:${f.port}(${nat ? eg.ip + ':' + (natPort(sp)) : '0.0.0.0:0'})`, `hook=pre dir=reply act=${nat ? 'dnat' : 'noop'} ${f.dst}:${f.port}->${nat ? eg.ip + ':' + (natPort(sp)) : f.src + ':' + sp}(${nat ? f.src + ':' + sp : '0.0.0.0:0'})`, 'pos/(before,after) 0/(0,0), 0/(0,0)', `misc=0 policy_id=${l.policy} pol_uuid_idx=${560 + l.policy} auth_info=0 chk_client_info=0 vd=0`, `serial=${(0x1a2b0 + k * 7919).toString(16).padStart(8, '0')} tos=ff/ff app_list=0 app=0 url_cat=0`, 'rpdb_link_id=00000000 ngfwid=n/a', 'npu_state=0x000001 no_offload', 'no_ofld_reason:  disabled-by-policy non-npu-intf'].join('\n');
    }).join('\n\n') + `\ntotal session ${ss.length}`;
  }
  function pingOut(args) {
    const o = st().pingOpt, d = args[0];
    if (!d) return ERR.parse('');
    if (!validIP(d)) return `Unable to resolve hostname.`;
    const rt = routeLookup(d), own = S.cfg.interfaces.some(i => i.ip === d && i.link);
    const head = `PING ${d} (${d}): ${o.size} data bytes`;
    if (!rt && !own) return `${head}\n\n--- ${d} ping statistics ---\n${o.count} packets transmitted, 0 packets received, 100% packet loss`;
    const ts2 = Array.from({ length: o.count }, () => own ? 0.04 + Math.random() * .05 : 8 + Math.random() * 15);
    return `${head}\n` + ts2.map((t, i) => `${o.size + 8} bytes from ${d}: icmp_seq=${i} ttl=${own ? 255 : 117} time=${t.toFixed(1)} ms`).join('\n') + `\n\n--- ${d} ping statistics ---\n${o.count} packets transmitted, ${o.count} packets received, 0% packet loss\nround-trip min/avg/max = ${Math.min(...ts2).toFixed(1)}/${(ts2.reduce((a, b) => a + b, 0) / ts2.length).toFixed(1)}/${Math.max(...ts2).toFixed(1)} ms`;
  }
  function pingOptions(args) {
    const o = st().pingOpt, [k, v] = args;
    const ks = ['data-size', 'repeat-count', 'reset', 'source', 'timeout', 'ttl', 'view-settings'], m = ks.filter(x => x.startsWith(k || ''));
    if (!k || m.length !== 1) return ERR.parse(k || '');
    switch (m[0]) {
      case 'view-settings': return `Ping Options:\n   Repeat Count: ${o.count}\n   Data Size: ${o.size}\n   Timeout: ${o.timeout}\n   Interval: 1\n   TTL: ${o.ttl}\n   TOS: 0\n   DF bit: unset\n   Source Address: ${o.src}\n   Pattern: \n   Pattern Size in Bytes: 0\n   Validate Reply: no`;
      case 'reset': st().pingOpt = fresh().pingOpt; return '';
      case 'repeat-count': if (!/^\d+$/.test(v || '') || +v < 1 || +v > 10000) return ERR.value(v || ''); o.count = Math.min(+v, 50); return '';
      case 'data-size': if (!/^\d+$/.test(v || '') || +v > 65507) return ERR.value(v || ''); o.size = +v; return '';
      case 'timeout': if (!/^\d+$/.test(v || '')) return ERR.value(v || ''); o.timeout = +v; return '';
      case 'ttl': if (!/^\d+$/.test(v || '') || +v > 255) return ERR.value(v || ''); o.ttl = +v; return '';
      case 'source': if (v === 'auto') { o.src = 'auto'; return ''; } if (!validIP(v || '') || !S.cfg.interfaces.some(i => i.ip === v)) return `Invalid source address.\nCommand fail. Return code -1`; o.src = v; return '';
    }
  }
  function traceroute(args) {
    const d = args[0]; if (!d) return ERR.parse(''); if (!validIP(d)) return 'traceroute: unknown host';
    const rt = routeLookup(d), hdr = `traceroute to ${d} (${d}), 32 hops max, 3 probe packets per hop, 84 byte packets`;
    if (!rt) return hdr + '\n 1  * * *\n 2  * * *\n 3  * * *';
    const t = () => (Math.random() * 2 + .2).toFixed(3) + ' ms';
    if (!rt.gw) return `${hdr}\n 1  ${d}  ${t()}  ${t()}  ${t()}`;
    return `${hdr}\n 1  ${rt.gw}  ${t()}  ${t()}  ${t()}\n 2  * * *\n 3  100.64.${rnd(0, 255)}.${rnd(1, 254)}  ${(5 + Math.random() * 3).toFixed(3)} ms  ${(5 + Math.random() * 3).toFixed(3)} ms  ${(5 + Math.random() * 3).toFixed(3)} ms\n 4  ${d}  ${(9 + Math.random() * 6).toFixed(3)} ms  ${(9 + Math.random() * 6).toFixed(3)} ms  ${(9 + Math.random() * 6).toFixed(3)} ms`;
  }
  function logLine(l, n) {
    const d = l.t.slice(0, 10), t = l.t.slice(11), base = `${n}: date=${d} time=${t} eventtime=${Date.parse(l.t.replace(' ', 'T') + 'Z')}000000 tz="+0300"`;
    if (l.type !== 'traffic') return `${base} logid="0100032001" type="event" subtype="${l.sub === 'user' ? 'system' : l.sub}" level="information" vd="root" logdesc="${l.sub === 'user' ? 'Admin login' : l.sub === 'config' ? 'Object attribute configured' : 'System event'}" user="${S.cfg.admin.user}" ui="ssh" msg="${l.msg}"`;
    const f = flowOf(l) || {}, si = ifc(l.srcintf) || {}, di = ifc(l.dstintf) || {}, p = S.cfg.policies.find(x => x.id === l.policy), sp = sportOf(l), nat = p && p.nat && l.action === 'accept';
    return `${base} logid="0000000013" type="traffic" subtype="forward" level="notice" vd="root" srcip=${f.src} srcport=${sp} srcintf="${l.srcintf}" srcintfrole="${si.role || 'undefined'}" dstip=${f.dst} dstport=${f.port} dstintf="${l.dstintf}" dstintfrole="${di.role || 'undefined'}" srccountry="Reserved" dstcountry="United States" sessionid=${(sp * 37) % 999999} proto=${PROTO[f.proto]} action="${l.action === 'accept' ? 'close' : 'deny'}" policyid=${l.policy} policytype="policy" poluuid="${p ? p.uuid || '' : ''}" service="${(l.svc || f.proto).toUpperCase()}" trandisp="${nat ? 'snat' : 'noop'}"${nat ? ` transip=${di.ip} transport=${natPort(sp)}` : ''} duration=${rnd(1, 120)} sentbyte=${l.bytes >> 2} rcvdbyte=${l.bytes} sentpkt=${rnd(3, 40)} rcvdpkt=${rnd(3, 40)} appcat="unscanned"`;
  }
  function logDisplay() {
    const lf = st().logf, want = lf.cat === '0' ? 'traffic' : 'event';
    const L = S.logs.filter(l => (l.type === 'traffic') === (want === 'traffic'));
    const shown = L.slice(0, lf.lines);
    return `${L.length} logs found.\n${shown.length} logs returned.\n\n` + shown.map((l, i) => logLine(l, i + 1)).join('\n\n');
  }
  function logFilter(args) {
    const lf = st().logf, [k, v] = args;
    if (k === 'category') { if (!['0', '1'].includes(v)) return `Available categories:\n 0: traffic\n 1: event\n(emulator supports 0 and 1)`; lf.cat = v; return ''; }
    if (k === 'view-lines') { if (!/^\d+$/.test(v || '') || +v < 5 || +v > 1000) return ERR.value(v || ''); lf.lines = +v; return ''; }
    if (k === 'reset') { st().logf = fresh().logf; return ''; }
    if (k === 'dump' || !k) return `category: ${lf.cat === '0' ? 'traffic' : 'event'}\ndevice: memory\nstart-line: 1\nview-lines: ${lf.lines}\nmax-checklines: 0\nHA member: \nlog search mode: on-demand\npre-fetch-pages: 2\nFilter:`;
    return ERR.parse(k);
  }

  // ---------- diagnose debug flow ----------
  function dbgMatch(f) {
    const ff = st().dbg.f;
    if (ff.addr && f.src !== ff.addr && f.dst !== ff.addr) return false;
    if (ff.saddr && f.src !== ff.saddr) return false;
    if (ff.daddr && f.dst !== ff.daddr) return false;
    if (ff.port && f.port !== +ff.port && f.sport !== +ff.port) return false;
    if (ff.dport && f.port !== +ff.dport) return false;
    if (ff.proto && PROTO[f.proto] !== +ff.proto) return false;
    return true;
  }
  function onFlow(f, r) {
    const s = cli.fgt; if (!s || !s.dbg.on || s.dbg.count <= 0) return;
    f = Object.assign({ sport: rnd(1024, 65000) }, f);
    if (!dbgMatch(f)) return;
    const d = s.dbg, id = 20085, tid = ++d.tid, L = [];
    const line = (fn, ln, msg) => L.push(`${d.ts ? ts() + ' ' : ''}id=${id} trace_id=${tid}${d.fn ? ` func=${fn} line=${ln}` : ''} msg="${msg}"`);
    const pn = PROTO[f.proto], sp = f.proto === 'icmp' ? 2048 + tid : f.sport, dp = f.proto === 'icmp' ? 2048 + tid : f.port;
    line('print_pkt_detail', 5939, `vd-root:0 received a packet(proto=${pn}, ${f.src}:${sp}->${f.dst}:${dp}) tun_id=0.0.0.0 from ${r.ingress || 'unknown'}. ${f.proto === 'tcp' ? `flag [S], seq ${rnd(1e8, 4e9)}, ack 0, win 64240` : f.proto === 'icmp' ? `type=8, code=0, id=${dp}, seq=0.` : ''}`.trim());
    line('init_ip_session_common', 6120, `allocate a new session-${rnd(0x10000, 0xfffff).toString(16).padStart(8, '0')}, tun_id=0.0.0.0`);
    if (!r.route) { line('ip_route_input_slow', 1690, `no route to host ${f.dst}, drop`); return cliPrint(L.join('\n')) && d.count--; }
    line('__vf_ip_route_input_rcu', 1990, `find a route: flag=04000000 gw-${r.route.gw || f.dst} via ${r.egress}`);
    line('__iprope_tree_check', 524, `gnum-100004, use addr/intf hash, len=${S.cfg.policies.length}`);
    if (r.action === 'accept') {
      const p = r.policy, eg = ifc(r.egress) || {};
      line('fw_forward_handler', 997, `Allowed by Policy-${p ? p.id : 0}:${p && p.nat ? ' SNAT' : ''}`);
      if (p && (p.av || p.web || p.ips)) line('ids_receive', 412, 'send to ips');
      if (p && p.nat) line('__ip_session_run_tuple', 3517, `SNAT ${f.src}->${eg.ip}:${natPort(sp)}`);
    } else line('fw_forward_handler', 852, `Denied by forward policy check (policy ${r.policy ? r.policy.id : 0})`);
    if (cliPrint(L.join('\n'))) d.count--;
  }
  function debugCmd(args) {
    const d = st().dbg, j = args.join(' ');
    if (j === 'enable') { d.on = true; return ''; }
    if (j === 'disable') { d.on = false; return ''; }
    if (j === 'reset') { st().dbg = fresh().dbg; return ''; }
    if (j === 'info') return `debug output:           ${d.on ? 'enable' : 'disable'}\nconsole timestamp:      ${d.ts ? 'enable' : 'disable'}\nconsole no user log message:    disable\nflow debug output:      ${d.count > 0 ? 'enable' : 'disable'} (${d.count} remaining)\nflow show function-name: ${d.fn ? 'enable' : 'disable'}\nflow filter: ${Object.entries(d.f).map(([k, v]) => `${k}=${v}`).join(' ') || 'none'}`;
    if (args[0] === 'console' && args[1] === 'timestamp') { if (!['enable', 'disable'].includes(args[2])) return ERR.parse(args[2] || ''); d.ts = args[2] === 'enable'; return ''; }
    if (args[0] === 'flow') {
      const b = args.slice(1);
      if (b[0] === 'filter') {
        if (b[1] === 'clear') { d.f = {}; return ''; }
        if (!b[1]) return `vf: any\nproto: ${d.f.proto || 'any'}\nHost addr: ${d.f.addr || 'any'}\nHost saddr: ${d.f.saddr || 'any'}\nHost daddr: ${d.f.daddr || 'any'}\nport: ${d.f.port || 'any'}\nsport: any\ndport: ${d.f.dport || 'any'}`;
        if (['addr', 'saddr', 'daddr'].includes(b[1])) { if (!validIP(b[2] || '')) return ERR.value(b[2] || ''); d.f[b[1]] = b[2]; return ''; }
        if (['port', 'dport', 'proto'].includes(b[1])) { if (!/^\d+$/.test(b[2] || '')) return ERR.value(b[2] || ''); d.f[b[1]] = b[2]; return ''; }
        return ERR.parse(b[1]);
      }
      if (b[0] === 'show' && b[1] === 'function-name') { if (!['enable', 'disable'].includes(b[2])) return ERR.parse(b[2] || ''); d.fn = b[2] === 'enable'; return `show function name`; }
      if (b[0] === 'show' && b[1] === 'iprope') return '';
      if (b[0] === 'trace' && b[1] === 'start') { const n = b[2] === undefined ? 10 : +b[2]; if (!(n > 0)) return ERR.value(b[2]); d.count = Math.min(n, 1000); return ''; }
      if (b[0] === 'trace' && b[1] === 'stop') { d.count = 0; return ''; }
      return ERR.parse(b[0] || '');
    }
    return ERR.parse(args[0] || '');
  }
  function sniffer(args) {
    const [ifn = 'any', filt = 'none', verb = '1', cnt = '0'] = args;
    if (ifn !== 'any' && !ifc(ifn)) return `interface ${ifn} not found`;
    if (!/^[1-6]$/.test(verb)) return ERR.value(verb);
    const fl = filt.toLowerCase().split(/\s+/), host = fl.includes('host') ? fl[fl.indexOf('host') + 1] : null, port = fl.includes('port') ? +fl[fl.indexOf('port') + 1] : null;
    const pr = ['tcp', 'udp', 'icmp'].find(p => fl.includes(p));
    const lim = +cnt || 20, rows = [];
    let t0 = Math.random() * 3;
    const tsx = () => (t0 += Math.random() * .05).toFixed(6);
    S.logs.filter(l => l.type === 'traffic').slice(0, 60).reverse().forEach(l => {
      const f = flowOf(l); if (!f || rows.length >= lim) return;
      if (host && f.src !== host && f.dst !== host) return; if (port && f.port !== port) return; if (pr && f.proto !== pr) return;
      if (ifn !== 'any' && l.srcintf !== ifn && l.dstintf !== ifn) return;
      const sp = sportOf(l), p = S.cfg.policies.find(x => x.id === l.policy), eg = ifc(l.dstintf) || {}, nsrc = p && p.nat ? eg.ip : f.src, nsp = p && p.nat ? natPort(sp) : sp;
      const fmt1 = (i, dir, a, b, flag) => `${tsx()} ${+verb >= 4 ? `${i} ${dir} ` : ''}${a} -> ${b}: ${flag}`;
      const seq = rnd(1e8, 4e9);
      const flag = f.proto === 'tcp' ? `syn ${seq} ` : f.proto === 'icmp' ? `icmp: echo request` : `udp ${rnd(30, 120)}`;
      if (ifn === 'any' || ifn === l.srcintf) rows.push(fmt1(l.srcintf, 'in', `${f.src}.${sp}`, `${f.dst}.${f.port}`, flag));
      if (l.action !== 'accept') return;
      if (ifn === 'any' || ifn === l.dstintf) rows.push(fmt1(l.dstintf, 'out', `${nsrc}.${nsp}`, `${f.dst}.${f.port}`, flag));
      const back = f.proto === 'tcp' ? `syn ${rnd(1e8, 4e9)} ack ${seq + 1} ` : f.proto === 'icmp' ? 'icmp: echo reply' : `udp ${rnd(30, 400)}`;
      if (ifn === 'any' || ifn === l.dstintf) rows.push(fmt1(l.dstintf, 'in', `${f.dst}.${f.port}`, `${nsrc}.${nsp}`, back));
      if (ifn === 'any' || ifn === l.srcintf) rows.push(fmt1(l.srcintf, 'out', `${f.dst}.${f.port}`, `${f.src}.${sp}`, back));
    });
    const out = rows.slice(0, lim);
    return `interfaces=[${ifn}]\nfilters=[${filt}]\n${out.join('\n')}${out.length ? '\n' : ''}${out.length} packets received by filter\n0 packets dropped by kernel`;
  }
  function nicInfo(args) {
    const i = ifc(args[0] || ''); if (!args[0]) return 'Available interfaces:\n' + S.cfg.interfaces.map(x => x.name).join('\n'); if (!i) return `Interface ${args[0]} is not found`;
    const up = i.link && i.status === 'up', mac = macOf(i.name + S.cfg.serial);
    return [`Description     :${MODELS[S.model].hw === 'vm' ? 'Intel(R) Gigabit Ethernet Network Driver' : 'FortiASIC NP6XLITE Adapter'}`, `Driver Name     :${MODELS[S.model].hw === 'vm' ? 'igb' : 'FortiASIC NP6XLITE Driver'}`, `Board           :${MODELS[S.model].name.split(' ').pop()}`, `lif id          :${S.cfg.interfaces.indexOf(i)}`, 'lif oid         :' + (65 + S.cfg.interfaces.indexOf(i)), 'netdev oid      :' + (65 + S.cfg.interfaces.indexOf(i)), 'Current_HWaddr   ' + mac, 'Permanent_HWaddr ' + mac, '========== Link Status ==========', `Admin           :${i.status}`, `netdev status   :${up ? 'up' : 'down'}`, 'autonego_setting:1', 'link_setting    :1', 'speed_setting   :1000', 'duplex_setting  :0', `Speed           :${up ? 1000 : 'Unknown'}`, `Duplex          :${up ? 'Full' : 'Unknown'}`, `link_status     :${up ? 'Up' : 'Down'}`, '============ Counters ===========', `Rx Pkts         :${Math.round(i.rx / 700)}`, `Rx Bytes        :${i.rx}`, `Tx Pkts         :${Math.round(i.tx / 700)}`, `Tx Bytes        :${i.tx}`, 'Host Rx Pkts    :' + Math.round(i.rx / 9000), 'Host Tx Pkts    :' + Math.round(i.tx / 9000), 'Host Tx dropped :0'].join('\n');
  }
  function iprope(args) {
    if (args[0] && args[0] !== '100004') return `group ${args[0]} not found`;
    return S.cfg.policies.filter(p => p.status === 'enable').map(p => {
      const rng = n => { const a = S.cfg.addresses.find(x => x.name === n); if (!a || a.type === 'fqdn' || a.type === 'group') return n; if (a.type === 'iprange') return a.value; const [b, l = 32] = a.value.split('/'); const s = ip2n(b) & ip2n(prefixMask(+l)); return `${n2ip(s)}-${n2ip((s | ~ip2n(prefixMask(+l))) >>> 0)}`; };
      return [`policy index=${p.id} uuid_idx=${560 + p.id} action=${p.action}`, `flag (${p.nat ? '8050108' : '8010008'}): ${p.nat ? 'redir nat ' : ''}master use_src pol_stats`, 'cos_fwd=255  cos_rev=255', `group=00100004 av=${p.av ? '00004e20' : '00000000'} au=00000000 split=00000000`, `host=${p.srcintf.length} chk_client_info=0x0 app_list=0 ips_view=${p.ips ? 1 : 0}`, 'misc=0 dd_type=0 dd_mode=0', `zone(${p.srcintf.length}): ${p.srcintf.map(n => n === 'any' ? 0 : S.cfg.interfaces.findIndex(i => i.name === n) + 3).join(' ')} -> zone(${p.dstintf.length}): ${p.dstintf.map(n => n === 'any' ? 0 : S.cfg.interfaces.findIndex(i => i.name === n) + 3).join(' ')}`, `source(${p.srcaddr.length}): ${p.srcaddr.map(rng).join(', ')}, uuid_idx=${600 + p.id}`, `dest(${p.dstaddr.length}): ${p.dstaddr.map(rng).join(', ')}, uuid_idx=${640 + p.id}`, `service(${p.service.length}):`, ...p.service.map(n => { const s = S.cfg.services.find(x => x.name === n) || {}; return `\t[${PROTO[s.proto] || 0}:0x0:0/(0,65535)->(${s.port ? String(s.port).split(/[\s,-]/)[0] : 0},${s.port ? String(s.port).split(/[\s,]/)[0].split('-').pop() : 65535})] helper:auto`; }), ...(p.nat ? ['nat(1):', `\t[${(ifc(p.dstintf[0]) || {}).ip || '0.0.0.0'}-${(ifc(p.dstintf[0]) || {}).ip || '0.0.0.0'}]`] : [])].join('\n');
    }).join('\n\n');
  }
  function sysTop() {
    const f = S.flow, m = MODELS[S.model], up = Math.floor((Date.now() - S.boot) / 1000), cpu = f.cpu.at(-1);
    const procs = [['newcli', 'R', .9, .5], ['httpsd', 'S', .3, 1.4], ['ipsengine', 'S <', .2 + cpu / 40, 3.1], ['miglogd', 'S', .1, 1.1], ['wad', 'S', .1, 2.2], ['forticron', 'S', 0, .7], ['updated', 'S', 0, .9], ['cmdbsvr', 'S', 0, 1.8], ['scanunitd', 'S <', 0, 2.6], ['sshd', 'S', 0, .2]];
    return `Run Time:  ${Math.floor(up / 86400)} days, ${Math.floor(up % 86400 / 3600)} hours and ${Math.floor(up % 3600 / 60)} minutes\n${Math.round(cpu * .6)}U, 0N, ${Math.round(cpu * .3)}S, ${100 - cpu}I, 0WA, 0HI, ${Math.round(cpu * .1)}SI, 0ST; ${m.ram * 1024 - 120}T, ${Math.round((m.ram * 1024 - 120) * (100 - f.mem.at(-1)) / 100)}F\n` + procs.map(([n, s2, c, mm], i) => `${n.padStart(19)} ${String(100 + i * 37 + rnd(0, 30)).padStart(10)}      ${s2.padEnd(4)}  ${c.toFixed(1).padStart(4)}     ${mm.toFixed(1).padStart(4)}  ${i % m.cpu}`).join('\n');
  }
  function vpnSummary() { return S.cfg.vpn.map(v => `'${v.name}' ${v.remote}:0  selectors(total,up): 1/${v.status === 'up' ? 1 : 0}  rx(pkt,err): ${v.status === 'up' ? rnd(100, 9000) : 0}/0  tx(pkt,err): ${v.status === 'up' ? rnd(100, 9000) : 0}/0`).join('\n') || ''; }
  function ikeList() {
    return S.cfg.vpn.filter(v => v.status === 'up').map(v => { const i = ifc(v.local) || {}; return `vd: root/0\nname: ${v.name}\nversion: ${v.ike || 1}\ninterface: ${v.local} ${S.cfg.interfaces.indexOf(i) + 3}\naddr: ${i.ip}:500 -> ${v.remote}:500\ntun_id: ${v.remote}/::${v.remote}\nremote_location: 0.0.0.0\nnetwork-id: 0\ncreated: ${rnd(30, 3000)}s ago\nIKE SA: created 1/1  established 1/1  time 10/10/10 ms\nIPsec SA: created 1/1  established 1/1  time 0/0/0 ms\n\n  id/spi: ${rnd(1, 99)} ${hex(16)}/${hex(16)}\n  direction: initiator\n  status: established ${rnd(30, 3000)}-${rnd(30, 3000)}s ago = 10ms\n  proposal: aes128-sha256\n  child: no\n  SK_ei: ${hex(16)}-${hex(16)}\n  lifetime/rekey: 86400/${rnd(80000, 86000)}\n  DPD sent/recv: 00000000/00000000`; }).join('\n\n');
  }
  function tunnelUpDown(up, args) {
    const name = args[0]; const v = S.cfg.vpn.find(x => x.name === name || x.p2name === name); if (!v) return `${name || ''}: tunnel not found\nCommand fail. Return code -1`;
    v.status = up ? 'up' : 'down'; addLog('event', 'vpn', `IPsec tunnel ${v.name} ${up ? 'up' : 'down'}`); save(); return '';
  }
  function confirmThen(msg, fn) { st().confirm = { fn }; return msg + '\nDo you want to continue? (y/n)'; }
  const logout = () => { authed = false; sessionStorage.removeItem('fwemu.auth'); render(); return ''; };

  // =====================================================================
  //  Top-level command tree (with "?" descriptions)
  // =====================================================================
  const WORD = {
    system: 'Configure system.', firewall: 'Configure firewall.', router: 'Configure router.', user: 'Configure user.', vpn: 'Configure VPN.', ipsec: 'Configure IPsec.', service: 'Configure service.',
  };
  function node(desc) { return { desc, kids: {} }; }
  function addPath(root, words, leaf) {
    let n = root; words.forEach((w, i) => { n.kids[w] = n.kids[w] || node(i === words.length - 1 ? leaf.desc : (WORD[w] || '')); n = n.kids[w]; });
    Object.assign(n, leaf, { kids: Object.assign(n.kids, leaf.kids || {}) });
  }
  const TREE = node('');
  (function build() {
    const cfg = node('Configure object.'), show = node('Show configuration.'), get = node('Get dynamic and system information.'), diag = node('Diagnose facility.'), exe = node('Execute static commands.');
    TREE.kids = { config: cfg, get, show, diagnose: diag, execute: exe, exit: { desc: 'Exit the CLI.', run: () => logout() } };
    const full = node('Show full configuration.'); show.kids['full-configuration'] = full;
    show.run = a => a.length ? ERR.parse(a[0]) : showAll(false);
    full.run = a => a.length ? ERR.parse(a[0]) : showAll(true);
    SCHEMAS.forEach(sch => {
      const w = sch.path.split(' ');
      addPath(cfg, w, { desc: sch.help, run: a => { if (a.length) return ERR.parse(a[0]); st().sch = sch; if (sch.kind === 'single') st().single = { v: clone(sch.view()) }; return ''; } });
      addPath(show, w, { desc: sch.help, arg: sch.kind === 'table' ? (sch.int ? '<id>' : '<name>') : null, run: a => showSch(sch, sch.kind === 'table' ? a[0] : undefined, false) });
      addPath(full, w, { desc: sch.help, arg: sch.kind === 'table' ? (sch.int ? '<id>' : '<name>') : null, run: a => showSch(sch, sch.kind === 'table' ? a[0] : undefined, true) });
      addPath(get, w, { desc: sch.help, arg: sch.kind === 'table' ? (sch.int ? '<id>' : '<name>') : null, run: a => { if (sch.kind === 'single') return getLines(sch, sch.view()); if (a[0]) { const m = sch.list().find(x => String(sch.keyOf(x)) === a[0]); return m ? getLines(sch, sch.view(m), sch.keyOf(m)) : ERR.notfound(); } return sch.list().map(m => `== [ ${sch.keyOf(m)} ]\n${sch.key}: ${sch.keyOf(m)}`).join('\n'); } });
    });
    const G = (p, desc, run, arg) => addPath(get, p.split(' '), { desc, run, arg });
    G('system status', 'System status.', () => sysStatus());
    G('system performance status', 'System performance status.', () => perfStatus());
    G('system performance top', 'System top processes.', () => sysTop());
    G('system interface', 'Configure interfaces.', a => getSysIface(a));
    G('system interface physical', 'Physical interface status.', () => getSysIface(['physical']));
    G('system arp', 'ARP table.', () => 'Address           Age(min)   Hardware Addr      Interface\n' + arpRows().map(([ip, age, mac, i]) => `${ip.padEnd(18)}${String(age).padEnd(11)}${mac}  ${i}`).join('\n'));
    G('system session list', 'Session list.', () => sessionList());
    G('system ha status', 'HA status.', () => `HA Health Status: OK\nModel: ${fgtName()}\nMode: standalone\nGroup: 0\nDebug: 0\nCluster Uptime: ${ago(S.boot)}\nCluster state change time: ${ts()}\nConfiguration Status:\n    ${S.cfg.serial}(updated 1 seconds ago): in-sync\nSystem Usage stats:\n    ${S.cfg.serial}(updated 1 seconds ago):\n        sessions=${S.flow.ses.at(-1)}, average-cpu-user/nice/system/idle=${S.flow.cpu.at(-1)}%/0%/0%/${100 - S.flow.cpu.at(-1)}%, memory=${S.flow.mem.at(-1)}%\nnumber of vcluster: 1\nvcluster 1: standalone 0.0.0.0\nPrimary: ${S.cfg.hostname}, ${S.cfg.serial}, HA cluster index = 0\nAll Clusters:\n    0: ${S.cfg.hostname}, ${S.cfg.serial}`);
    G('hardware status', 'Hardware status.', () => hwStatus());
    G('router info routing-table all', 'Show all routing table entries.', () => rtTable(false));
    G('router info routing-table database', 'Show routing information base.', () => rtTable(true));
    G('vpn ipsec tunnel summary', 'Summary of IPsec tunnels.', () => vpnSummary());
    const D = (p, desc, run, arg) => addPath(diag, p.split(' '), { desc, run, arg });
    D('sys top', 'Show top processes information.', () => sysTop(), '<delay>');
    D('sys session stat', 'Show session statistics.', () => { const n = S.flow.ses.at(-1); return `misc info:       session_count=${n} setup_rate=${rnd(0, 9)} exp_count=0 clash=0\n        memory_tension_drop=0 ephemeral=0/65536 removeable=0\ndelete=0, flush=0, dev_down=0/0 ses_walkers=0\nTCP sessions:\n         ${Math.round(n * .7)} in ESTABLISHED state\n         ${rnd(0, 3)} in SYN_SENT state\n         ${rnd(0, 5)} in TIME_WAIT state\nfirewall error stat:\nerror1=00000000\nerror2=00000000\nerror3=00000000\nerror4=00000000\ntt=00000000\ncont=00000000\nids_recv=00000000\nurl_recv=00000000\nav_recv=00000000\nfqdn_count=00000001\nfqdn6_count=00000000\nglobal: ses_limit=0 ses6_limit=0 rt_limit=0 rt6_limit=0`; });
    D('sys session list', 'List sessions.', () => sessionVerbose());
    D('sys session filter', 'Setup session filter.', a => { const sf = st().sesf; if (!a.length) return `session filter:\n\tvd: any\n\tproto: ${sf.proto || 'any'}\n\tsource ip: ${sf.src || 'any'}\n\tdest ip: ${sf.dst || 'any'}\n\tdest port: ${sf.dport || 'any'}\n\tpolicy id: ${sf.policy || 'any'}`; if (a[0] === 'clear') { st().sesf = {}; return ''; } const k = { src: 'src', dst: 'dst', dport: 'dport', policy: 'policy', proto: 'proto' }[a[0]]; if (!k) return ERR.parse(a[0]); if (a[1] === undefined) return ERR.value(''); if ((k === 'src' || k === 'dst') && !validIP(a[1])) return ERR.value(a[1]); sf[k] = a[1]; return ''; }, '<filter>');
    D('sys session clear', 'Clear sessions.', () => { S.flow.ses.push(1); save(); return ''; });
    ['enable', 'disable', 'reset', 'info'].forEach(w => D(`debug ${w}`, { enable: 'Enable debug output.', disable: 'Disable debug output.', reset: 'Reset all debug level to default.', info: 'Show active debug level settings.' }[w], () => debugCmd([w])));
    D('debug console timestamp', 'Enable/disable timestamp in debug output.', a => debugCmd(['console', 'timestamp', ...a]), 'enable|disable');
    D('debug flow filter', 'Trace packet filter.', a => debugCmd(['flow', 'filter', ...a]), 'addr|saddr|daddr|port|dport|proto|clear');
    D('debug flow show function-name', 'Show function name.', a => debugCmd(['flow', 'show', 'function-name', ...a]), 'enable|disable');
    D('debug flow show iprope', 'Show trace of firewall policy lookup.', a => debugCmd(['flow', 'show', 'iprope', ...a]), 'enable|disable');
    D('debug flow trace start', 'Start trace.', a => debugCmd(['flow', 'trace', 'start', ...a]), '<count>');
    D('debug flow trace stop', 'Stop trace.', () => debugCmd(['flow', 'trace', 'stop']));
    D('sniffer packet', 'Sniff packet.', a => sniffer(a), "<interface> '<filter>' <verbose> <count>");
    D('hardware deviceinfo nic', 'Display NIC information.', a => nicInfo(a), '<interface>');
    D('ip arp list', 'List ARP table.', () => arpRows().map(([ip, age, mac, i], k) => `index=${S.cfg.interfaces.findIndex(x => x.name === i) + 3} ifname=${i} ${ip} ${mac} state=00000002 use=${rnd(10, 900)} confirm=${rnd(10, 900)} update=${rnd(10, 900)} ref=${k + 2}`).join('\n'));
    D('firewall iprope list', 'List firewall policy.', a => iprope(a), '<group>');
    D('vpn tunnel list', 'List all tunnels.', () => S.cfg.vpn.map(v => `list all ipsec tunnel in vd 0\n------------------------------------------------------\nname=${v.name} ver=${v.ike || 1} serial=1 ${(ifc(v.local) || {}).ip}:0->${v.remote}:0 tun_id=${v.remote}\nbound_if=${S.cfg.interfaces.findIndex(i => i.name === v.local) + 3} lgwy=static/1 tun=intf mode=auto/1 encap=none/552 options[0228]=npu frag-rfc  run_state=0 role=primary accept_traffic=1 overlay_id=0\nproxyid_num=1 child_num=0 refcnt=${v.status === 'up' ? 5 : 3} ilast=${rnd(0, 40)} olast=${rnd(0, 40)} ad=/0\nstat: rxp=${v.status === 'up' ? rnd(100, 900) : 0} txp=${v.status === 'up' ? rnd(100, 900) : 0} rxb=${v.status === 'up' ? rnd(9e4, 9e5) : 0} txb=${v.status === 'up' ? rnd(9e4, 9e5) : 0}\nproxyid=${v.p2name || v.name} proto=0 sa=${v.status === 'up' ? 1 : 0} ref=2 serial=1\n  src: 0:${(v.p2src || '0.0.0.0/0').replace('/', '/' + '').split('/')[0]}/${prefixMask(+(v.p2src || '0.0.0.0/0').split('/')[1])}:0\n  dst: 0:${(v.subnet || '0.0.0.0/0').split('/')[0]}/${prefixMask(+(v.subnet || '0.0.0.0/0').split('/')[1])}:0`).join('\n'));
    D('vpn tunnel up', 'Activate a phase 2 tunnel.', a => tunnelUpDown(true, a), '<phase2> [phase1]');
    D('vpn tunnel down', 'Shut down a phase 2 tunnel.', a => tunnelUpDown(false, a), '<phase2> [phase1]');
    D('vpn ike gateway list', 'List gateways.', () => ikeList());
    const E = (p, desc, run, arg) => addPath(exe, p.split(' '), { desc, run, arg });
    E('ping', 'PING command.', a => pingOut(a), '<host>');
    E('ping-options', 'Set ping options.', a => pingOptions(a), 'source|repeat-count|data-size|timeout|ttl|view-settings|reset');
    E('traceroute', 'Traceroute {IP|hostname}.', a => traceroute(a), '<host>');
    E('reboot', 'Reboot the FortiGate.', () => confirmThen('This operation will reboot the system !', () => { authed = false; sessionStorage.removeItem('fwemu.auth'); S.boot = Date.now(); addLog('event', 'system', 'User admin rebooted the device from ssh'); save(); doBoot(); return ''; }));
    E('shutdown', 'Shut down the FortiGate.', () => confirmThen('This operation will shutdown the system !', () => { authed = false; sessionStorage.removeItem('fwemu.auth'); S.boot = Date.now(); save(); doBoot(); return 'System is shutting down...'; }));
    E('factoryreset', 'Reset to factory default.', () => confirmThen('This operation will reset the system to factory default!', () => { powerOn(S.model); authed = false; sessionStorage.removeItem('fwemu.auth'); render(); return ''; }));
    E('date', 'Get/set system date.', a => a.length ? (/^\d{4}-\d{2}-\d{2}$/.test(a[0]) ? '' : ERR.value(a[0])) : `current date is: ${ts().slice(0, 10)}`, '<yyyy-mm-dd>');
    E('time', 'Get/set system time.', a => a.length ? (/^\d{1,2}:\d{2}(:\d{2})?$/.test(a[0]) ? '' : ERR.value(a[0])) : `current time is: ${ts().slice(11)}\nlast ntp sync:${new Date(Date.now() - 6e5).toString().slice(0, 24)}`, '<hh:mm:ss>');
    E('log display', 'Display filtered logs.', () => logDisplay());
    E('log filter', 'Filter logs.', a => logFilter(a), 'category|view-lines|reset|dump');
    E('log delete-all', 'Delete all local logs.', () => confirmThen('This operation will clear all log data!', () => { S.logs = []; save(); return ''; }));
    E('update-now', 'Update now.', () => 'Updating... (emulator: FortiGuard is not reachable, no updates applied)');
  })();

  function walk(tokens) {
    let n = TREE, i = 0;
    while (i < tokens.length && n.kids && Object.keys(n.kids).length) {
      const t = tokens[i].toLowerCase(), ks = Object.keys(n.kids);
      let m = ks.filter(k => k === t); if (!m.length) m = ks.filter(k => k.startsWith(t));
      if (m.length === 1) { n = n.kids[m[0]]; i++; continue; }
      if (m.length > 1) return { n, i, err: ERR.ambig(tokens[i]) };
      break;
    }
    return { n, i };
  }

  // =====================================================================
  //  Output filters:  <cmd> | grep [-i] [-v] [-f] [-c] <pattern>
  // =====================================================================
  function grep(out, args) {
    let i = 0, ci = false, inv = false, ctx = false, cnt = false;
    while (args[i] && args[i].startsWith('-')) { const f = args[i++]; ci ||= f.includes('i'); inv ||= f.includes('v'); ctx ||= f.includes('f'); cnt ||= f.includes('c'); }
    const pat = args.slice(i).join(' '); if (!pat) return 'grep: missing pattern';
    let re; try { re = new RegExp(pat, ci ? 'i' : ''); } catch (e) { re = new RegExp(pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), ci ? 'i' : ''); }
    const lines = out.split('\n'), hit = l => re.test(l) !== inv;
    if (cnt) return String(lines.filter(hit).length);
    if (!ctx) return lines.filter(hit).join('\n');
    // -f: print the whole config block (edit ... next) around each match
    const res = []; let head = null, block = null, any = false, headPrinted = false;
    const flush = () => { if (block && block.some(hit)) { if (head && !headPrinted) { res.push(head); headPrinted = true; } res.push(...block); any = true; } block = null; };
    for (const l of lines) {
      if (/^config /.test(l)) { head = l; headPrinted = false; continue; }
      if (/^\s+edit /.test(l)) { block = [l]; continue; }
      if (block) { block.push(l); if (/^\s+next$/.test(l)) flush(); continue; }
      if (l === 'end') { if (headPrinted) res.push('end'); continue; }
      if (hit(l)) { if (head && !headPrinted && /^\s+set /.test(l)) { res.push(head); headPrinted = true; } res.push(l); any = true; }
    }
    return any ? res.join('\n') : '';
  }

  // =====================================================================
  //  Entry points: exec, prompt, ? help, Tab completion
  // =====================================================================
  function exec(line) {
    const s = st();
    if (s.confirm) { const c = s.confirm; s.confirm = null; return /^y/i.test(line.trim()) ? c.fn() : ''; }
    if (line.trim() === 'clear') { $('#tout').textContent = ''; return ''; }
    const pipe = line.indexOf(' | ');
    if (pipe >= 0) { const [cmd, ...rest] = line.split(' | '); const g = tok(rest.join(' | ')); const out = exec(cmd); return g[0] === 'grep' ? grep(out, g.slice(1)) : ERR.parse(g[0] || '|'); }
    const a = tok(line); if (!a.length) return '';
    if (s.edit || s.single) return inEdit(a);
    if (s.sch) return inTable(a);
    const w = walk(a); if (w.err) return w.err;
    if (w.i === 0) return ERR.unknown();
    if (w.n.run) return w.n.run(a.slice(w.i)) ?? '';
    return ERR.parse(a[w.i] ?? a[a.length - 1]);
  }
  function prompt() {
    const s = st(), h = S.cfg.hostname;
    if (s.confirm) return '';
    if (s.edit) return `${h} (${s.edit.key}) # `;
    if (s.sch) return `${h} (${s.sch.path.split(' ').pop()}) # `;
    return `${h} # `;
  }
  // Candidate words for the token being typed: [[word, description], ...]
  function candidates(before) {
    const s = st();
    const fmtList = o => Object.entries(o).map(([k, d]) => [k, d]);
    if (s.edit || s.single) {
      const cmds = s.edit ? EDIT_CMDS : SINGLE_CMDS, sch = s.sch, v = (s.edit || s.single).v;
      if (!before.length) return fmtList(cmds);
      const c = pickCmd(cmds, before[0]).c; if (!c) return [];
      const visibleAttrs = Object.entries(sch.attrs).filter(([, a]) => visible(a, v) && !a.ro && (c === 'set' || c === 'unset' || a.t === 'list' || a.t === 'flags'));
      if (before.length === 1) return c === 'show' ? [['full-configuration', 'Show full configuration.']] : ['set', 'unset', 'append', 'select', 'unselect'].includes(c) ? visibleAttrs.map(([k, a]) => [k, a.help]) : [];
      if (c === 'unset') return [];
      const r = attrByPrefix(sch, v, before[1]); if (r.err) return []; const a = sch.attrs[r.k];
      if (a.t === 'option') return before.length === 2 ? fmtList(a.opts) : [];
      if (a.t === 'flags') return fmtList(a.opts);
      if (a.ds) return a.ds(v).map(([n, d]) => [n, d]);
      return [[{ string: '<string>', int: '<integer>', ip: '<class_ip>', ipmask: '<class_ip&net_netmask>', pass: '<password>' }[a.t] || '<value>', { string: 'please input string value', int: `please input integer value${a.min !== undefined ? ` (${a.min}-${a.max})` : ''}`, ip: 'please input IP address', ipmask: 'please input ip address and netmask', pass: 'please input password value' }[a.t] || '']];
    }
    if (s.sch) {
      const sch = s.sch, cmds = TABLE_CMDS(sch);
      if (!before.length) return fmtList(cmds);
      const c = pickCmd(cmds, before[0]).c; if (!c) return [];
      const keys = sch.list().map(m => [String(sch.keyOf(m)), '']);
      if (['edit', 'delete', 'rename', 'clone', 'move', 'get', 'show'].includes(c) && before.length === 1) return [[sch.int ? '<id>' : '<name>', sch.int ? 'please input integer value' : 'please input string value'], ...keys];
      if (c === 'move' && before.length === 2) return [['before', 'Place the entry before the target.'], ['after', 'Place the entry after the target.']];
      if (c === 'move' && before.length === 3) return keys;
      if ((c === 'rename' || c === 'clone') && before.length === 2) return [['to', '']];
      return [];
    }
    const w = walk(before); if (w.err || w.i < before.length) return [];
    const out = Object.entries(w.n.kids || {}).map(([k, n]) => [k, n.desc]);
    if (w.n.arg) out.push([w.n.arg, '']);
    if (w.n.run && w.n !== TREE) out.push(['<Enter>', '']);
    return out;
  }
  function splitInput(value) { const endsSpace = /\s$/.test(value) || value === ''; const t = tok(value); const partial = endsSpace ? '' : (t.pop() || ''); return { before: t, partial, endsSpace }; }
  function help(value) {
    if (value.includes(' | ')) return '<pattern>    grep pattern';
    const { before, partial } = splitInput(value);
    const c = candidates(before).filter(([w]) => w.startsWith('<') || w.startsWith(partial));
    if (!c.length) return ERR.parse(partial || before[before.length - 1] || '');
    const wd = Math.max(...c.map(([w]) => w.length)) + 4;
    return c.map(([w, d]) => d ? `${w.padEnd(wd)}${d}` : w).join('\n');
  }
  function complete(value) {
    const s = st();
    if (s.tab && s.tab.shown === value) { s.tab.i = (s.tab.i + 1) % s.tab.list.length; const nv = s.tab.base + s.tab.list[s.tab.i]; s.tab.shown = nv; return { value: nv }; }
    const { before, partial } = splitInput(value);
    const list = candidates(before).map(([w]) => w).filter(w => !w.startsWith('<') && w.startsWith(partial));
    if (!list.length) return {};
    const base = value.slice(0, value.length - partial.length);
    const needQ = w => /\s/.test(w) ? `"${w}"` : w;
    if (list.length === 1) { s.tab = null; return { value: base + needQ(list[0]) + ' ' }; }
    const common = list.reduce((p, w) => { let i = 0; while (i < p.length && p[i] === w[i]) i++; return p.slice(0, i); });
    if (common.length > partial.length) { s.tab = null; return { value: base + common }; }
    s.tab = { base, list: list.map(needQ), i: 0, shown: base + needQ(list[0]) }; return { value: s.tab.shown };
  }

  // =====================================================================
  //  Web GUI (FortiOS 7.4-style layout). Forms save through the same
  //  schemas as the CLI, so GUI and CLI always agree.
  // =====================================================================
  const UI = { sel: {}, collapsed: {}, view: 'pair', q: {}, form: null, pick: null, hit: null };
  const cleanErr = e => String(e).split('\n').filter(l => l.trim() && !/^Command fail/.test(l)).join(' ');
  const chip = (t, ic = '▣') => `<span class="fchip ro"><i>${ic}</i>${esc(t)}</span>`;
  const chips = (arr, ic) => arr.map(x => chip(x, ic)).join('');
  const actCell = a => a === 'accept' ? '<span class="fact ok">✔ ACCEPT</span>' : a === 'ipsec' ? '<span class="fact">IPsec</span>' : '<span class="fact bad">⊘ DENY</span>';
  const onOff = (on, a = 'Enabled', b = 'Disabled') => on ? `<span class="fok">✔ ${a}</span>` : `<span class="fno">⊘ ${b}</span>`;
  const logCell = l => ({ all: 'All', utm: 'Security Events', disable: 'Disabled' })[l || 'utm'];
  const ifRefs = n => S.cfg.policies.filter(p => p.srcintf.includes(n) || p.dstintf.includes(n)).length + S.cfg.routes.filter(r => r.dev === n).length + S.cfg.vpn.filter(v => v.local === n).length;
  const ifLabel = i => i.alias ? `${i.name} (${i.alias})` : i.name;
  const addrDetail = a => a.type === 'group' ? a.value.split(' ').join(', ') : a.type === 'ipmask' ? (a.value.includes('/') ? a.value : a.value + '/32') : a.type === 'iprange' ? a.value.replace('-', ' - ') : a.value;
  const svcDetail = s => s.proto === 'group' ? (s.members || []).join(', ') : s.proto === 'any' ? 'ANY' : s.proto === 'icmp' ? `ICMP${s.icmp !== undefined ? '/' + s.icmp : ''}` : [s.proto === 'tcp' ? `TCP/${String(s.port).replace(/[ ,]+/g, ' ')}` : `UDP/${s.port}`, s.udpPort ? `UDP/${s.udpPort}` : null].filter(Boolean).join(' ');
  const grpRow = (label, n, key, cols) => `<tr class="fgrp" data-act="fgt-grp" data-g="${esc(key)}"><td colspan="${cols}">${UI.collapsed[key] ? '▸' : '▾'} ${label} <span class="muted">(${n})</span></td></tr>`;
  const ftable = (head, rows) => `<div class="tbl-wrap ftbl"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.join('') : `<tr><td colspan="${head.length}" class="muted">No results</td></tr>`}</tbody></table></div>`;
  const selRow = (k, id, cells, cls = '') => `<tr class="${cls} ${String(UI.sel[k]) === String(id) ? 'sel' : ''}" data-act="fgt-sel" data-k="${k}" data-id="${esc(id)}">${cells}</tr>`;
  const qMatch = (k, o) => { const q = (UI.q[k] || '').toLowerCase(); return !q || JSON.stringify(o).toLowerCase().includes(q); };
  function toolbar(k, opts = {}) {
    const nw = opts.noNew ? '' : opts.newMenu
      ? `<span class="fdd"><button class="btn sm pri" data-act="fgt-dd">＋ Create New ▾</button><span class="fddm">${opts.newMenu.map(([f, l]) => `<a data-act="fgt-new" data-f="${f}">${l}</a>`).join('')}</span></span>`
      : `<button class="btn sm pri" data-act="fgt-new" data-f="${opts.form}">＋ Create New</button>`;
    return `<div class="ftool">${nw}<button class="btn sm" data-act="fgt-edit" data-k="${k}">✎ Edit</button>${opts.noDel ? '' : `<button class="btn sm" data-act="fgt-del" data-k="${k}">🗑 Delete</button>`}${opts.extra || ''}<span class="grow"></span>${opts.right || ''}<input class="fsearch" type="text" placeholder="Search" data-q="${k}" value="${esc(UI.q[k] || '')}" aria-label="Search"></div>`;
  }
  function faceplate() {
    return `<div class="fface">${S.cfg.interfaces.map(i => `<div class="fport ${i.link && i.status === 'up' ? 'up' : ''} ${i.role === 'wan' ? 'wan' : ''}" title="${esc(ifLabel(i))} ${i.ip}"><i></i>${esc(i.name.replace('internal', '').replace('port', '') || i.name)}</div>`).join('')}</div>`;
  }

  // ---------- list → form mapping ----------
  const LISTS = {
    policies: { find: k => S.cfg.policies.find(p => String(p.id) === k), form: () => 'policy', del: POLICY },
    interfaces: { find: k => ifc(k), form: () => 'iface' },
    addresses: { find: k => S.cfg.addresses.find(a => a.name === k), form: a => a.type === 'group' ? 'addrgrp' : 'address', del: a => a.type === 'group' ? ADDRGRP : ADDRESS },
    services: { find: k => S.cfg.services.find(s => s.name === k), form: s => s.proto === 'group' ? 'svcgrp' : 'service', del: s => s.proto === 'group' ? SVCGRP : SVC },
    routes: { find: k => S.cfg.routes.find(r => String(r.id) === k), form: () => 'route', del: STATIC },
    vpn: { find: k => S.cfg.vpn.find(v => v.name === k), form: () => 'vpn', del: P1 },
    users: { find: k => S.cfg.users.find(u => u.name === k), form: () => 'user', del: ULOCAL },
    ugroups: { find: k => ugroups().includes(k) ? { name: k } : null, form: () => 'ugroup', del: UGROUP },
    admins: { find: k => admins().find(a => a.user === k), form: () => 'admin', del: ADMIN },
  };

  // ---------- form definitions ----------
  const ACC_OPTS = [['https', 'HTTPS'], ['http', 'HTTP'], ['ping', 'PING'], ['fgfm', 'FMG-Access'], ['ssh', 'SSH'], ['snmp', 'SNMP'], ['ftm', 'FTM'], ['radius-acct', 'RADIUS Accounting'], ['fabric', 'Security Fabric Connection'], ['probe-response', 'Probe Response']];
  const THEMES = [['jade', 'Jade'], ['neutrino', 'Neutrino'], ['mariner', 'Mariner'], ['graphite', 'Graphite'], ['melongene', 'Melongene'], ['jet-stream', 'Jet Stream'], ['security', 'Security Fabric'], ['retro', 'Retro'], ['dark-matter', 'Dark Matter'], ['onyx', 'Onyx'], ['eclipse', 'Eclipse']];
  const FORMS = {
    policy: {
      sch: POLICY, page: 'policies', title: n => n ? 'New Policy' : 'Edit Policy',
      sections: [
        [null, [{ k: 'name', l: 'Name', t: 'text' }, { k: 'srcintf', l: 'Incoming Interface', t: 'multi', ic: '⇄' }, { k: 'dstintf', l: 'Outgoing Interface', t: 'multi', ic: '⇄' }, { k: 'srcaddr', l: 'Source', t: 'multi' }, { k: 'dstaddr', l: 'Destination', t: 'multi' }, { k: 'schedule', l: 'Schedule', t: 'select' }, { k: 'service', l: 'Service', t: 'multi', ic: '⚙' }, { k: 'action', l: 'Action', t: 'seg', opts: [['accept', '✔ ACCEPT'], ['deny', '⊘ DENY']] }]],
        [null, [{ k: 'inspection-mode', l: 'Inspection Mode', t: 'seg', opts: [['flow', 'Flow-based'], ['proxy', 'Proxy-based']] }], v => v.action === 'accept'],
        ['Firewall / Network Options', [{ k: 'nat', l: 'NAT', t: 'toggle' }, { l: 'IP Pool Configuration', t: 'ro', fmt: () => 'Use Outgoing Interface Address', when: v => v.nat === 'enable' }], v => v.action === 'accept'],
        ['Security Profiles', [{ k: 'av-profile', l: 'AntiVirus', t: 'profile' }, { k: 'webfilter-profile', l: 'Web Filter', t: 'profile' }, { k: 'application-list', l: 'Application Control', t: 'profile' }, { k: 'ips-sensor', l: 'IPS', t: 'profile' }, { k: 'ssl-ssh-profile', l: 'SSL Inspection', t: 'select' }], v => v.action === 'accept'],
        ['Logging Options', [{ k: 'logtraffic', l: v => v.action === 'accept' ? 'Log Allowed Traffic' : 'Log Violation Traffic', t: 'seg', opts: [['utm', 'Security Events'], ['all', 'All Sessions'], ['disable', 'Disabled']] }]],
        [null, [{ k: 'comments', l: 'Comments', t: 'textarea' }, { k: 'status', l: 'Enable this policy', t: 'toggle' }]],
      ],
      blank: () => Object.assign(POLICY.blank(0), { schedule: 'always', action: 'accept', nat: 'enable', 'ssl-ssh-profile': 'no-inspection', logtraffic: 'utm' }),
      validate: v => { if (!v.name) return 'Name is required.'; v['utm-status'] = ['av-profile', 'webfilter-profile', 'application-list', 'ips-sensor'].some(k => v[k]) ? 'enable' : 'disable'; return validate(POLICY, v); },
    },
    iface: {
      sch: IFACE, page: 'interfaces', title: () => 'Edit Interface',
      sections: [
        [null, [{ k: 'name', l: 'Name', t: 'ro' }, { k: 'alias', l: 'Alias', t: 'text' }, { l: 'Type', t: 'ro', fmt: () => 'Physical Interface' }, { k: 'role', l: 'Role', t: 'select', opts: [['lan', 'LAN'], ['wan', 'WAN'], ['dmz', 'DMZ'], ['undefined', 'Undefined']] }]],
        ['Address', [{ k: 'mode', l: 'Addressing mode', t: 'seg', opts: [['static', 'Manual'], ['dhcp', 'DHCP'], ['pppoe', 'PPPoE']] }, { k: 'ip', l: 'IP/Netmask', t: 'ipmask', when: v => v.mode === 'static' }]],
        ['Administrative Access', [{ k: 'allowaccess', l: 'IPv4', t: 'checks', opts: ACC_OPTS }]],
        [null, [{ k: 'description', l: 'Comments', t: 'textarea' }, { k: 'status', l: 'Interface state', t: 'seg', opts: [['up', 'Enabled'], ['down', 'Disabled']] }]],
        ['Emulator', [{ k: '__link', l: 'Cable connected (simulated link)', t: 'toggle', on: true, off: false }]],
      ],
      load: (v, m) => { v.__link = !!m.link; },
      save: (v, m) => { IFACE.save(v, m); m.link = v.__link; },
    },
    address: {
      sch: ADDRESS, page: 'addresses', title: n => n ? 'New Address' : 'Edit Address',
      sections: [[null, [{ k: 'name', l: 'Name', t: 'key' }, { k: 'type', l: 'Type', t: 'select', opts: [['ipmask', 'Subnet'], ['iprange', 'IP Range'], ['fqdn', 'FQDN']] }, { k: 'subnet', l: 'IP/Netmask', t: 'ipmask', when: v => v.type === 'ipmask' }, { k: 'start-ip', l: 'Start IP', t: 'ip', when: v => v.type === 'iprange' }, { k: 'end-ip', l: 'End IP', t: 'ip', when: v => v.type === 'iprange' }, { k: 'fqdn', l: 'FQDN', t: 'text', when: v => v.type === 'fqdn' }, { k: 'associated-interface', l: 'Interface', t: 'select', blank: 'any' }, { k: 'comment', l: 'Comments', t: 'textarea' }]]],
    },
    addrgrp: {
      sch: ADDRGRP, page: 'addresses', title: n => n ? 'New Address Group' : 'Edit Address Group',
      sections: [[null, [{ k: 'name', l: 'Group name', t: 'key' }, { k: 'member', l: 'Members', t: 'multi' }, { k: 'comment', l: 'Comments', t: 'textarea' }]]],
    },
    service: {
      sch: SVC, page: 'services', title: n => n ? 'New Service' : 'Edit Service',
      sections: [[null, [{ k: 'name', l: 'Name', t: 'key' }, { k: 'category', l: 'Category', t: 'select', blank: 'Uncategorized' }, { k: 'protocol', l: 'Protocol Type', t: 'select', opts: [['TCP/UDP/UDP-Lite/SCTP', 'TCP/UDP/UDP-Lite/SCTP'], ['ICMP', 'ICMP'], ['IP', 'IP']] }]],
        ['Destination Port', [{ k: 'tcp-portrange', l: 'TCP', t: 'text', ph: 'e.g. 80 8080-8090' }, { k: 'udp-portrange', l: 'UDP', t: 'text', ph: 'e.g. 53' }], v => v.protocol === 'TCP/UDP/UDP-Lite/SCTP'],
        [null, [{ k: 'icmptype', l: 'Type', t: 'int', when: v => v.protocol === 'ICMP' }, { k: 'protocol-number', l: 'Protocol Number', t: 'int', when: v => v.protocol === 'IP' }, { k: 'comment', l: 'Comments', t: 'textarea' }]]],
    },
    svcgrp: {
      sch: SVCGRP, page: 'services', title: n => n ? 'New Service Group' : 'Edit Service Group',
      sections: [[null, [{ k: 'name', l: 'Name', t: 'key' }, { k: 'member', l: 'Members', t: 'multi', ic: '⚙' }, { k: 'comment', l: 'Comments', t: 'textarea' }]]],
    },
    route: {
      sch: STATIC, page: 'routes', title: n => n ? 'New Static Route' : 'Edit Static Route',
      sections: [[null, [{ k: 'dst', l: 'Destination', t: 'ipmask' }, { k: 'device', l: 'Interface', t: 'select', blank: '' }, { k: 'gateway', l: 'Gateway Address', t: 'ip' }, { k: 'distance', l: 'Administrative Distance', t: 'int' }, { k: 'comment', l: 'Comments', t: 'textarea' }, { k: 'status', l: 'Status', t: 'seg', opts: [['enable', 'Enabled'], ['disable', 'Disabled']] }]], ['Advanced Options', [{ k: 'priority', l: 'Priority', t: 'int' }]]],
    },
    vpn: {
      sch: P1, page: 'vpn', title: n => n ? 'New IPsec Tunnel' : 'Edit IPsec Tunnel',
      sections: [[null, [{ k: 'name', l: 'Name', t: 'key', max: 15 }]],
        ['Network', [{ l: 'Remote Gateway', t: 'ro', fmt: () => 'Static IP Address' }, { k: 'remote-gw', l: 'IP Address', t: 'ip' }, { k: 'interface', l: 'Interface', t: 'select', blank: '' }]],
        ['Authentication', [{ l: 'Method', t: 'ro', fmt: () => 'Pre-shared Key' }, { k: 'psksecret', l: 'Pre-shared Key', t: 'pass' }, { k: 'ike-version', l: 'IKE Version', t: 'seg', opts: [['1', '1'], ['2', '2']] }]],
        ['Phase 2 Selectors', [{ k: '__p2', l: 'Name', t: 'text', custom: true }, { k: '__src', l: 'Local Address', t: 'ipmask', custom: true }, { k: '__dst', l: 'Remote Address', t: 'ipmask', custom: true }]]],
      load: (v, m) => { v.__p2 = m ? (m.p2name || m.name) : ''; v.__src = m ? (m.p2src || '0.0.0.0/0') : '0.0.0.0/0'; v.__dst = m ? (m.subnet || '0.0.0.0/0') : '0.0.0.0/0'; v.peertype = 'any'; },
      validate: v => { const p = s => { const t = parseIpMask(ipTokens(s)); return t ? `${n2ip(ip2n(t.ip) & ip2n(prefixMask(t.len)))}/${t.len}` : null; }; const a = p(v.__src || '0.0.0.0/0'), b = p(v.__dst || '0.0.0.0/0'); if (!a) return 'Local Address: invalid subnet'; if (!b) return 'Remote Address: invalid subnet'; v.__src = a; v.__dst = b; return validate(P1, v); },
      save: (v, m) => { P1.save(v, m); P2.save({ name: v.__p2 || v.name, phase1name: v.name, proposal: (m && m.p2prop) || P2.blank('').proposal, 'src-subnet': v.__src, 'dst-subnet': v.__dst }); },
    },
    user: {
      sch: ULOCAL, page: 'users', title: n => n ? 'New User' : 'Edit User',
      sections: [[null, [{ k: 'name', l: 'User Name', t: 'key' }, { k: 'status', l: 'User Account Status', t: 'seg', opts: [['enable', 'Enabled'], ['disable', 'Disabled']] }, { l: 'User Type', t: 'ro', fmt: () => 'Local User' }, { k: 'passwd', l: 'Password', t: 'pass' }, { k: '__grp', l: 'User Group', t: 'select', custom: true }, { k: 'two-factor', l: 'Two-factor Authentication', t: 'select', opts: [['disable', 'Disabled'], ['fortitoken', 'FortiToken'], ['email', 'Email based'], ['sms', 'SMS based']] }, { k: 'email-to', l: 'Email Address', t: 'text' }]]],
      load: (v, m) => { v.__grp = m ? m.group || '' : ''; },
      selectOpts: { __grp: () => [['', 'None'], ...ugroups().map(g => [g, g])] },
      save: (v, m) => { ULOCAL.save(v, m); const u = S.cfg.users.find(x => x.name === v.name); if (u) u.group = v.__grp; },
    },
    ugroup: {
      sch: UGROUP, page: 'ugroups', title: n => n ? 'New User Group' : 'Edit User Group',
      sections: [[null, [{ k: 'name', l: 'Name', t: 'key', max: 35 }, { l: 'Type', t: 'ro', fmt: () => 'Firewall' }, { k: 'member', l: 'Members', t: 'multi', ic: '☺' }]]],
    },
    admin: {
      sch: ADMIN, page: 'admins', title: n => n ? 'New Administrator' : 'Edit Administrator',
      sections: [[null, [{ k: 'name', l: 'Username', t: 'key', max: 64 }, { l: 'Type', t: 'ro', fmt: () => 'Local User' }, { k: 'password', l: 'Password', t: 'pass' }, { k: 'accprofile', l: 'Administrator Profile', t: 'select' }, { k: 'trusthost1', l: 'Trusted Host 1', t: 'ipmask' }, { k: 'comments', l: 'Comments', t: 'textarea' }]]],
      validate: v => !v.password ? 'Password is required.' : validate(ADMIN, v),
    },
    dns: {
      sch: DNS, page: 'dns', singleton: true, title: () => 'DNS Settings',
      sections: [[null, [{ k: 'primary', l: 'Primary DNS Server', t: 'ip' }, { k: 'secondary', l: 'Secondary DNS Server', t: 'ip' }, { k: 'protocol', l: 'DNS Protocols', t: 'seg', opts: [['cleartext', 'DNS (UDP/53)'], ['dot', 'TLS (TCP/853)'], ['doh', 'HTTPS (TCP/443)']] }]]],
    },
    settings: {
      sch: GLOBAL, page: 'settings', singleton: true, title: () => 'Settings',
      sections: [['System Settings', [{ k: 'hostname', l: 'Host name', t: 'text' }, { k: 'alias', l: 'Alias', t: 'text' }]], ['System Time', [{ k: 'timezone', l: 'Time Zone', t: 'text' }]],
        ['Administration Settings', [{ k: 'admin-sport', l: 'HTTPS port', t: 'int' }, { k: 'admin-https-redirect', l: 'Redirect to HTTPS', t: 'toggle' }, { k: 'admin-ssh-port', l: 'SSH port', t: 'int' }, { k: 'admintimeout', l: 'Idle timeout', t: 'int', hint: 'Minutes (1 - 480)' }]],
        ['View Settings', [{ k: 'gui-theme', l: 'Theme', t: 'theme' }]],
        ['Configuration', [{ l: 'Backup / Restore', t: 'html', html: () => `<button type="button" class="btn sm" data-act="cfg-dl">⬇ Backup</button> <label class="btn sm" style="cursor:pointer">⬆ Restore<input type="file" accept=".json" id="fgt-rest" hidden></label> <button type="button" class="btn sm" data-act="factory">Factory reset</button> <button type="button" class="btn sm" data-act="chmodel">Change model…</button>` }]]],
    },
  };
  const ipTokens = raw => { raw = raw.trim(); if (raw.includes('/')) { const [a, b] = raw.split('/'); return b.includes('.') ? [a, b] : [raw]; } return raw.split(/\s+/); };
  const allFields = d => d.sections.flatMap(([, fs]) => fs);
  const fdef = (d, k) => allFields(d).find(f => f.k === k);
  const labelOf = (d, k, v) => { const f = fdef(d, k); return f ? (typeof f.l === 'function' ? f.l(v) : f.l) : k; };

  function openF(fname, m) {
    const d = FORMS[fname], sch = d.sch;
    const v = d.singleton ? clone(sch.view()) : m ? clone(sch.view(m)) : (d.blank ? d.blank() : sch.blank(sch.int ? 0 : ''));
    if (d.load) d.load(v, m);
    UI.form = { fname, d, v, orig: m || null, isNew: !m && !d.singleton, page: d.page, err: '', raw: {}, origKey: m && !d.singleton ? sch.keyOf(m) : null };
    UI.pick = null;
    if (page !== d.page) { page = d.page; render(); } else renderPage();
    const el = $('#page'); if (el) el.scrollTop = 0;
  }
  function syncRaw() { const F = UI.form; if (!F) return; $$('[data-fk]').forEach(i => { F.raw[i.dataset.fk] = i.value; }); }
  function ipmaskShow(val) { if (!val) return ''; const [ip, len = '32'] = String(val).split('/'); return `${ip}/${prefixMask(+len)}`; }
  function field(f, v, F) {
    const a = F.d.sch && F.d.sch.attrs[f.k], val = v[f.k], raw = F.raw[f.k];
    const lab = typeof f.l === 'function' ? f.l(v) : f.l;
    const txt = shown => `<input type="${f.t === 'pass' ? 'password' : 'text'}" data-fk="${f.k}" value="${esc(raw ?? shown)}" placeholder="${esc(f.ph || '')}"${f.max ? ` maxlength="${f.max}"` : ''} aria-label="${esc(lab)}">`;
    let w;
    switch (f.t) {
      case 'key': w = txt(val ?? ''); break;
      case 'ro': w = `<span class="fro">${esc(f.fmt ? f.fmt(v) : val)}</span>`; break;
      case 'html': w = f.html(v); break;
      case 'text': case 'int': case 'ip': case 'pass': w = txt(val ?? ''); break;
      case 'ipmask': w = txt(ipmaskShow(val)); break;
      case 'textarea': w = `<textarea data-fk="${f.k}" rows="3" maxlength="1023" aria-label="${esc(lab)}">${esc(raw ?? val ?? '')}</textarea>`; break;
      case 'select': {
        const opts = (F.d.selectOpts && F.d.selectOpts[f.k]) ? F.d.selectOpts[f.k]() : f.opts || (a.ds ? a.ds(v).map(([n]) => [n, n]) : Object.keys(a.opts).map(o => [o, o]));
        w = `<select data-fs="${f.k}" aria-label="${esc(lab)}">${(f.blank !== undefined ? [['', f.blank]] : []).concat(opts).map(([o, l]) => `<option value="${esc(o)}" ${String(val) === String(o) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`; break;
      }
      case 'seg': w = `<span class="fseg" role="group" aria-label="${esc(lab)}">${f.opts.map(([o, l]) => `<button type="button" class="${String(val) === o ? 'on' : ''}" aria-pressed="${String(val) === o}" data-act="fgt-seg" data-k="${f.k}" data-v="${esc(o)}">${l}</button>`).join('')}</span>`; break;
      case 'theme': w = `<span class="fthemes">${THEMES.map(([o, l]) => `<button type="button" class="${val === o ? 'on' : ''}" data-act="fgt-seg" data-k="${f.k}" data-v="${o}" title="${l}"><i data-t="${o}"></i>${l}</button>`).join('')}</span>`; break;
      case 'toggle': { const on = f.on ?? 'enable'; w = `<button type="button" class="fsw ${val === on ? 'on' : ''}" aria-pressed="${val === on}" aria-label="${esc(lab)}" data-act="fgt-tog" data-k="${f.k}"><i></i></button>`; break; }
      case 'checks': w = `<span class="fchecks">${f.opts.map(([o, l]) => `<label class="chk"><input type="checkbox" data-fc="${f.k}" value="${o}" ${(val || []).includes(o) ? 'checked' : ''}>${l}</label>`).join('')}</span>`; break;
      case 'multi': w = `<span class="fchips">${(val || []).map(x => `<span class="fchip"><i>${f.ic || '▣'}</i>${esc(x)}<button type="button" data-act="fgt-unpick" data-k="${f.k}" data-v="${esc(x)}" aria-label="Remove ${esc(x)}">×</button></span>`).join('')}<button type="button" class="fadd" data-act="fgt-pick" data-k="${f.k}" aria-label="Add ${esc(lab)}">＋</button></span>`; break;
      case 'profile': { const on = !!val, opts = a.ds(v).map(([n]) => n); w = `<button type="button" class="fsw ${on ? 'on' : ''}" aria-pressed="${on}" aria-label="${esc(lab)}" data-act="fgt-prof" data-k="${f.k}"><i></i></button>${on ? ` <select data-fs="${f.k}" class="fprofsel">${opts.map(o => `<option ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>` : ''}`; break; }
    }
    return `<div class="frow"><label class="flab">${esc(lab)}</label><div class="fw">${w}${f.hint ? `<div class="fhint">${f.hint}</div>` : ''}</div></div>`;
  }
  function pickHtml() {
    const F = UI.form, k = UI.pick, cur = F.v[k] || [], ents = F.d.sch.attrs[k].ds(F.v);
    return `<div class="fslide" role="dialog" aria-label="Select Entries"><div class="fslh"><b>Select Entries</b><span class="grow"></span><button class="btn sm" data-act="fgt-pickx">Close</button></div><input type="text" class="fslq" id="fgt-slq" placeholder="Search" aria-label="Search entries"><div class="fsll">${ents.map(([n, desc]) => `<a class="${cur.includes(n) ? 'on' : ''}" data-act="fgt-pickv" data-v="${esc(n)}"><span class="fck">${cur.includes(n) ? '✔' : ''}</span><span>${esc(n)}<small>${esc(desc || '')}</small></span></a>`).join('')}</div></div>`;
  }
  function formHtml() {
    const F = UI.form, d = F.d, v = F.v;
    const secs = d.sections.filter(([, , w]) => !w || w(v)).map(([h, fields]) => { const rows = fields.filter(f => !f.when || f.when(v)).map(f => field(f, v, F)).join(''); return rows ? `<section class="fsec">${h ? `<h4>${h}</h4>` : ''}${rows}</section>` : ''; }).join('');
    return `<div class="fform"><div class="fbread">${esc(TITLES()[d.page] || '')} ›</div><h2>${esc(d.title(F.isNew))}</h2>${F.err ? `<div class="ferr" role="alert">⚠ ${esc(F.err)}</div>` : ''}<form id="fgt-f" onsubmit="return false">${secs}<div class="fbtns"><button class="btn pri" data-act="fgt-ok">${d.singleton ? 'Apply' : 'OK'}</button>${d.singleton ? '' : '<button class="btn" type="button" data-act="fgt-cancel">Cancel</button>'}</div></form></div>${UI.pick ? pickHtml() : ''}`;
  }
  function rerenderForm() { syncRaw(); const y = ($('#page') || {}).scrollTop; renderPage(); if ($('#page')) $('#page').scrollTop = y; }
  function submitForm() {
    syncRaw();
    const F = UI.form, d = F.d, sch = d.sch, v = F.v;
    const fail = msg => { F.err = msg; rerenderForm(); const e = $('.ferr'); if (e) e.scrollIntoView({ block: 'center' }); };
    const fields = d.sections.filter(([, , w]) => !w || w(v)).flatMap(([, fs]) => fs.filter(f => f.k && (!f.when || f.when(v))));
    for (const f of fields) {
      if (!['key', 'text', 'int', 'ip', 'ipmask', 'textarea', 'pass'].includes(f.t) || !(f.k in F.raw)) continue;
      const raw = F.raw[f.k].trim(), lab = labelOf(d, f.k, v);
      if (f.t === 'key') { if (!raw) return fail(`${lab} is required.`); if (/["\\]/.test(raw) || raw.length > (f.max || 79)) return fail(`${lab}: invalid name.`); v[f.k] = raw; continue; }
      const a = sch && sch.attrs[f.k];
      if (!a || f.custom) { v[f.k] = raw; continue; }
      if (raw === '') { v[f.k] = clone(a.def ?? (a.t === 'int' ? '' : '')); continue; }
      if (/portrange$/.test(f.k)) F.raw[f.k] = raw.replace(/,/g, ' ');
      const e = setAttr(sch, v, f.k, f.t === 'ipmask' ? ipTokens(raw) : [/portrange$/.test(f.k) ? raw.replace(/,/g, ' ').replace(/\s+/g, ' ') : raw], 'set');
      if (e) return fail(`${lab}: ${cleanErr(e)}`);
    }
    if (!d.singleton && !sch.int && F.isNew && sch.list().some(m => sch.keyOf(m) === v.name)) return fail(`"${v.name}" already exists.`);
    const e = d.validate ? d.validate(v, F) : validate(sch, v);
    if (e) return fail(cleanErr(e).replace(/Attribute '([^']+)' MUST be set\./, (m0, k) => `${labelOf(d, k, v)} is required.`));
    if (!d.singleton && sch.int && F.isNew) v[sch.key] = Math.max(0, ...sch.list().map(sch.keyOf)) + 1;
    let renameTo = null;
    if (!F.isNew && !d.singleton && !sch.int && F.origKey !== v.name) {
      if (!sch.rename) return fail('This entry cannot be renamed.');
      if (sch.list().some(m => sch.keyOf(m) === v.name)) return fail(`"${v.name}" already exists.`);
      renameTo = v.name; v.name = F.origKey;
    }
    const r = d.save ? d.save(v, F.orig, F) : d.singleton ? sch.save(v) : sch.save(v, F.orig); if (r) return fail(cleanErr(r));
    if (renameTo) sch.rename(sch.list().find(m => sch.keyOf(m) === F.origKey), renameTo);
    addLog('event', 'config', `Object attribute configured by ${S.cfg.admin.user} via GUI: ${d.title(F.isNew)}${v.name ? ' ' + (renameTo || v.name) : ''}`); save();
    if (!d.singleton && sch.int && F.isNew) UI.sel[d.page] = v[sch.key]; else if (!d.singleton) UI.sel[d.page] = renameTo || v.name || v[sch.key];
    UI.form = null; UI.pick = null; toast(d.singleton ? 'Configuration changes applied' : 'Configuration saved'); if (d.singleton) render(); else renderPage();
  }

  // ---------- pages ----------
  const PAGES_FGT = {
    dashboard() {
      const m = MODELS[S.model], c = S.cfg, f = S.flow, wan = c.interfaces.find(i => i.role === 'wan' && i.ip !== '0.0.0.0');
      const w = (t, body) => `<div class="card fwid"><div class="fwh">${t}</div>${body}</div>`;
      const kv = rows => `<dl class="kv">${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`;
      const lic = ['FortiCare Support', 'Firmware & General Updates', 'Intrusion Prevention', 'AntiVirus', 'Web Filtering', 'FortiToken'].map(n => `<div class="flic"><span class="fdot"></span>${n}<span class="grow"></span><span class="muted">Emulated</span></div>`).join('');
      const top = [...c.policies].sort((a, b) => b.bytes - a.bytes).slice(0, 5);
      return `<h2>Status</h2><div class="fdash">
        ${w('System Information', kv([['Hostname', esc(c.hostname)], ['Serial Number', c.serial], ['Firmware', `${VER} build${BUILD} (GA)`], ['Mode', 'NAT'], ['System Time', new Date().toLocaleString()], ['Uptime', ago(S.boot)], ['WAN IP', wan ? wan.ip : 'Unknown']]))}
        ${w('Licenses', lic)}
        ${m.hw === 'vm' ? w('Virtual Machine', kv([['License', 'VM64 (emulated)'], ['Allocated vCPUs', `${m.cpu} / ${m.cpu}`], ['Allocated RAM', `${m.ram} GiB`]])) : ''}
        ${w(`CPU <b>${f.cpu.at(-1)}%</b>`, spark(f.cpu))}
        ${w(`Memory <b>${f.mem.at(-1)}%</b>`, spark(f.mem))}
        ${w(`Sessions <b>${f.ses.at(-1)}</b>`, spark(f.ses, Math.max(...f.ses, 60)))}
        ${w('Administrators', `<div class="fbig">1 <small>HTTPS</small> 0 <small>FortiExplorer</small></div>${admins().map(a => `<div>${esc(a.user)} <span class="muted">${esc(a.prof || 'super_admin')}</span></div>`).join('')}`)}
        ${w('Security Fabric', `<div class="muted">Standalone · ${esc(c.hostname)}</div>${faceplate()}`)}
        ${w('Top Policies by Bytes', top.length ? top.map(p => `<div class="frowkv"><span>${p.id} · ${esc(p.name)}</span><b>${bytesFmt(p.bytes)}</b></div>`).join('') : '<span class="muted">No traffic yet</span>')}
        ${fwTermCard()}
      </div><div style="margin-top:12px">${deviceView()}</div>`;
    },
    sessions() {
      const ss = sessions({});
      return `<h2>FortiView Sessions</h2><div class="ftool"><button class="btn sm" data-act="lg-gen">Generate traffic</button><span class="grow"></span><input class="fsearch" type="text" placeholder="Search" data-q="sessions" value="${esc(UI.q.sessions || '')}" aria-label="Search"></div>` + ftable(['Source', 'Destination', 'Protocol', 'Source Interface', 'Destination Interface', 'Policy ID', 'Bytes'], ss.filter(x => qMatch('sessions', x.f)).map(({ l, f }) => `<tr><td class="mono">${f.src}:${sportOf(l)}</td><td class="mono">${f.dst}:${f.port}</td><td>${f.proto.toUpperCase()}</td><td>${esc(l.srcintf)}</td><td>${esc(l.dstintf)}</td><td>${l.policy}</td><td>${bytesFmt(l.bytes)}</td></tr>`));
    },
    interfaces() {
      if (UI.form && UI.form.page === 'interfaces') return formHtml();
      const rows = S.cfg.interfaces.filter(i => qMatch('interfaces', i)).map(i => { const up = i.link && i.status === 'up'; return selRow('interfaces', i.name, `<td><span class="${up ? 'fup' : 'fdown'}" title="${up ? 'Up' : 'Down'}">${up ? '▲' : '▼'}</span> ${esc(ifLabel(i))}</td><td>⇄ Physical Interface</td><td></td><td class="mono">${i.ip}/${i.mask}</td><td>${i.access.map(x => (ACC_OPTS.find(o => o[0] === x) || [0, x])[1]).join(' ')}</td><td>${i.role === 'lan' ? '0' : ''}</td><td>${ifRefs(i.name)}</td>`, i.status !== 'up' ? 'dis' : ''); });
      return `<h2>Interfaces</h2>${faceplate()}${toolbar('interfaces', { noNew: true, noDel: true })}${ftable(['Name', 'Type', 'Members', 'IP/Netmask', 'Administrative Access', 'DHCP Clients', 'Ref.'], [grpRow('Physical Interface', rows.length, 'if-phys', 7), ...(UI.collapsed['if-phys'] ? [] : rows)])}`;
    },
    dns() { if (!UI.form || UI.form.page !== 'dns') openFormSilent('dns'); return formHtml(); },
    routes() {
      if (UI.form && UI.form.page === 'routes') return formHtml();
      return `<h2>Static Routes</h2>${toolbar('routes', { form: 'route' })}${ftable(['Destination', 'Gateway IP', 'Interface', 'Status', 'Comments'], S.cfg.routes.filter(r => qMatch('routes', r)).map(r => selRow('routes', r.id, `<td class="mono">${r.dst}</td><td class="mono">${r.gw || '0.0.0.0'}</td><td>⇄ ${esc(r.dev)}</td><td>${onOff(r.status === 'enable')}</td><td>${esc(r.comment || '')}</td>`, r.status !== 'enable' ? 'dis' : '')))}`;
    },
    policies() {
      if (UI.form && UI.form.page === 'policies') return formHtml();
      const pair = UI.view === 'pair', P = S.cfg.policies.filter(p => qMatch('policies', POLICY.view(p)));
      const prof = p => { const v = POLICY.view(p); if (v['utm-status'] !== 'enable') return '<span class="muted">—</span>'; return [['ssl-ssh-profile', 'SSL'], ['av-profile', 'AV'], ['webfilter-profile', 'WEB'], ['application-list', 'APP'], ['ips-sensor', 'IPS']].filter(([k]) => v[k]).map(([k, t]) => `<span class="fprof" title="${esc(v[k])}"><b>${t}</b>${esc(v[k])}</span>`).join(''); };
      const cols = pair ? ['ID', 'Name', 'Source', 'Destination', 'Schedule', 'Service', 'Action', 'NAT', 'Security Profiles', 'Log', 'Bytes', 'Hit Count'] : ['ID', 'Name', 'From', 'To', 'Source', 'Destination', 'Schedule', 'Service', 'Action', 'NAT', 'Security Profiles', 'Log', 'Bytes', 'Hit Count'];
      const row = p => selRow('policies', p.id, `<td>${p.id}</td><td>${esc(p.name || '')}</td>${pair ? '' : `<td>${chips(p.srcintf, '⇄')}</td><td>${chips(p.dstintf, '⇄')}</td>`}<td>${chips(p.srcaddr)}</td><td>${chips(p.dstaddr)}</td><td>${chip(p.schedule ?? 'always', '◷')}</td><td>${chips(p.service, '⚙')}</td><td>${actCell(p.action)}</td><td>${p.action === 'accept' ? onOff(p.nat) : ''}</td><td>${prof(p)}</td><td>${logCell(p.log)}</td><td>${bytesFmt(p.bytes)}</td><td>${p.hits}</td>`, `fpol ${p.status !== 'enable' ? 'dis' : ''} ${UI.hit === p.id ? 'hit' : ''}`).replace('<tr ', `<tr draggable="true" `);
      const rows = [];
      if (pair) {
        const groups = new Map(); P.forEach(p => { const k = `${p.srcintf.join(', ')} → ${p.dstintf.join(', ')}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); });
        groups.forEach((ps, k) => { rows.push(grpRow(esc(k), ps.length, k, cols.length)); if (!UI.collapsed[k]) ps.forEach(p => rows.push(row(p))); });
      } else P.forEach(p => rows.push(row(p)));
      rows.push(grpRow('Implicit', 1, '__implicit', cols.length));
      if (!UI.collapsed.__implicit) rows.push(`<tr class="fpol ${UI.hit === 0 ? 'hit' : ''}"><td>0</td><td>Implicit Deny</td>${pair ? '' : '<td>⇄ any</td><td>⇄ any</td>'}<td>${chip('all')}</td><td>${chip('all')}</td><td>${chip('always', '◷')}</td><td>${chip('ALL', '⚙')}</td><td>${actCell('deny')}</td><td></td><td></td><td>Disabled</td><td>${bytesFmt(0)}</td><td>0</td></tr>`);
      const views = `<span class="fseg sm"><button type="button" class="${pair ? 'on' : ''}" data-act="fgt-view" data-v="pair">Interface Pair View</button><button type="button" class="${pair ? '' : 'on'}" data-act="fgt-view" data-v="seq">By Sequence</button></span>`;
      return `<h2>Firewall Policy</h2>${toolbar('policies', { form: 'policy', extra: '<button class="btn sm" data-act="fgt-lookup">⌕ Policy Lookup</button>', right: views })}${ftable(cols, rows)}<p class="muted fnote">Drag a policy row onto another to move it before that policy. Double-click a row to edit.</p>`;
    },
    addresses() {
      if (UI.form && UI.form.page === 'addresses') return formHtml();
      const A = S.cfg.addresses.filter(a => a.type !== 'group' && qMatch('addresses', a)), G = S.cfg.addresses.filter(a => a.type === 'group' && qMatch('addresses', a));
      const r = a => selRow('addresses', a.name, `<td>${a.type === 'group' ? '▤' : '▣'} ${esc(a.name)}</td><td class="mono">${esc(addrDetail(a))}</td><td>${esc(a.iface || 'any')}</td><td>${a.type === 'group' ? 'Address Group' : 'Address'}</td><td>${refsAddr(a.name)}</td>`);
      return `<h2>Addresses</h2>${toolbar('addresses', { newMenu: [['address', 'Address'], ['addrgrp', 'Address Group']] })}${ftable(['Name', 'Details', 'Interface', 'Type', 'Ref.'], [grpRow('Address', A.length, 'a-addr', 5), ...(UI.collapsed['a-addr'] ? [] : A.map(r)), grpRow('Address Group', G.length, 'a-grp', 5), ...(UI.collapsed['a-grp'] ? [] : G.map(r))])}`;
    },
    services() {
      if (UI.form && UI.form.page === 'services') return formHtml();
      const A = S.cfg.services.filter(s => s.proto !== 'group' && qMatch('services', s)), G = S.cfg.services.filter(s => s.proto === 'group' && qMatch('services', s));
      const r = s => selRow('services', s.name, `<td>⚙ ${esc(s.name)}</td><td class="mono">${esc(svcDetail(s))}</td><td>${s.proto === 'group' ? '' : '0.0.0.0/0'}</td><td>${esc(s.cat || (s.proto === 'group' ? '' : 'Uncategorized'))}</td><td>${refsSvc(s.name)}</td>`);
      return `<h2>Services</h2>${toolbar('services', { newMenu: [['service', 'Service'], ['svcgrp', 'Service Group']] })}${ftable(['Name', 'Details', 'IP/FQDN', 'Category', 'Ref.'], [grpRow('Service', A.length, 's-svc', 5), ...(UI.collapsed['s-svc'] ? [] : A.map(r)), grpRow('Service Group', G.length, 's-grp', 5), ...(UI.collapsed['s-grp'] ? [] : G.map(r))])}`;
    },
    vpn() {
      if (UI.form && UI.form.page === 'vpn') return formHtml();
      return `<h2>IPsec Tunnels</h2>${toolbar('vpn', { form: 'vpn', extra: '<button class="btn sm" data-act="fgt-vpnup">▲ Bring Up</button><button class="btn sm" data-act="fgt-vpndown">▼ Bring Down</button>' })}${ftable(['Tunnel Name', 'Template', 'Interface Binding', 'Remote Gateway', 'Status', 'Ref.'], S.cfg.vpn.filter(v => qMatch('vpn', v)).map(v => selRow('vpn', v.name, `<td>⚿ ${esc(v.name)}</td><td>Custom</td><td>⇄ ${esc(v.local)}</td><td class="mono">${esc(v.remote)}</td><td>${v.status === 'up' ? '<span class="fok">▲ Up</span>' : '<span class="fno">▼ Down</span>'}</td><td>${S.cfg.policies.filter(p => p.srcintf.includes(v.name) || p.dstintf.includes(v.name)).length}</td>`)))}`;
    },
    users() {
      if (UI.form && UI.form.page === 'users') return formHtml();
      return `<h2>User Definition</h2>${toolbar('users', { form: 'user' })}${ftable(['User Name', 'Type', 'Two-factor Authentication', 'Groups', 'Status', 'Ref.'], S.cfg.users.filter(u => qMatch('users', u)).map(u => selRow('users', u.name, `<td>☺ ${esc(u.name)}</td><td>LOCAL</td><td>${u.tf && u.tf !== 'disable' ? esc(u.tf) : '<span class="muted">Disabled</span>'}</td><td>${u.group ? chip(u.group, '⚇') : ''}</td><td>${onOff(u.status === 'enable')}</td><td>${u.group ? 1 : 0}</td>`, u.status !== 'enable' ? 'dis' : '')))}`;
    },
    ugroups() {
      if (UI.form && UI.form.page === 'ugroups') return formHtml();
      return `<h2>User Groups</h2>${toolbar('ugroups', { form: 'ugroup' })}${ftable(['Group Name', 'Group Type', 'Members', 'Ref.'], ugroups().filter(g => qMatch('ugroups', g)).map(g => selRow('ugroups', g, `<td>⚇ ${esc(g)}</td><td>Firewall</td><td>${chips(S.cfg.users.filter(u => u.group === g).map(u => u.name), '☺')}</td><td>0</td>`)))}`;
    },
    admins() {
      if (UI.form && UI.form.page === 'admins') return formHtml();
      return `<h2>Administrators</h2>${toolbar('admins', { form: 'admin' })}${ftable(['Name', 'Trusted Hosts', 'Profile', 'Type', 'Two-factor Authentication'], admins().filter(a => qMatch('admins', a.user)).map(a => selRow('admins', a.user, `<td>⚑ ${esc(a.user)}</td><td class="mono">${a.trust && a.trust !== '0.0.0.0/0' ? esc(a.trust) : '0.0.0.0/0'}</td><td>${esc(a.prof || 'super_admin')}</td><td>Local User</td><td class="muted">Disabled</td>`)))}`;
    },
    settings() { if (!UI.form || UI.form.page !== 'settings') openFormSilent('settings'); return formHtml(); },
    logs() {
      const L = S.logs.filter(l => l.type === 'traffic' && qMatch('logs', l));
      return `<h2>Forward Traffic</h2><div class="ftool"><button class="btn sm" data-act="lg-gen">Generate traffic</button><button class="btn sm" data-act="lg-clr">Clear logs</button><span class="grow"></span><input class="fsearch" type="text" placeholder="Search" data-q="logs" value="${esc(UI.q.logs || '')}" aria-label="Search"></div>${ftable(['Date/Time', 'Source', 'Destination', 'Service', 'Result', 'Policy ID', 'Source Interface', 'Destination Interface'], L.slice(0, 200).map((l, i) => { const f = flowOf(l) || {}; return `<tr data-act="fgt-logdet" data-i="${S.logs.indexOf(l)}" class="fclick"><td class="mono">${l.t}</td><td class="mono">${f.src}</td><td class="mono">${f.dst}${f.port ? ':' + f.port : ''}</td><td>${esc((l.svc || f.proto || '').toUpperCase())}</td><td>${l.action === 'accept' ? `<span class="fok">✔ Accept (${bytesFmt(l.bytes)})</span>` : '<span class="fno">✖ Deny: policy violation</span>'}</td><td>${l.policy}</td><td>${esc(l.srcintf || '')}</td><td>${esc(l.dstintf || '')}</td></tr>`; }))}<p class="muted fnote">Click a log entry to see its raw log fields.</p>`;
    },
    events() {
      const L = S.logs.filter(l => l.type !== 'traffic' && qMatch('events', l));
      return `<h2>System Events</h2><div class="ftool"><span class="grow"></span><input class="fsearch" type="text" placeholder="Search" data-q="events" value="${esc(UI.q.events || '')}" aria-label="Search"></div>${ftable(['Date/Time', 'Level', 'User', 'Log Description', 'Message'], L.slice(0, 200).map(l => `<tr data-act="fgt-logdet" data-i="${S.logs.indexOf(l)}" class="fclick"><td class="mono">${l.t}</td><td>${l.sub === 'user' && /fail/i.test(l.msg) ? '<span class="fno">Alert</span>' : 'Information'}</td><td>${esc(S.cfg.admin.user)}</td><td>${l.sub === 'user' ? 'Admin login' : l.sub === 'config' ? 'Object attribute configured' : l.sub === 'vpn' ? 'IPsec tunnel status' : 'System event'}</td><td style="white-space:normal">${esc(l.msg)}</td></tr>`))}`;
    },
  };
  function openFormSilent(fname) { const d = FORMS[fname]; const v = clone(d.sch.view()); UI.form = { fname, d, v, orig: null, isNew: false, page: d.page, err: '', raw: {}, origKey: null }; }
  const AFTER_FGT = { settings() { }, logs() { } };

  // ---------- Policy Lookup ----------
  function lookupDlg() {
    const dlg = $('#dlg'), ifs = S.cfg.interfaces.filter(i => i.ip !== '0.0.0.0');
    dlg.innerHTML = `<form method="dialog" id="fgt-lk"><h3>Policy Lookup</h3>
      <label class="f"><span>Incoming Interface</span><select name="ifc">${ifs.map(i => `<option value="${esc(i.name)}">${esc(ifLabel(i))}</option>`).join('')}</select></label>
      <label class="f"><span>Protocol</span><select name="proto"><option value="tcp">TCP</option><option value="udp">UDP</option><option value="icmp">ICMP</option></select></label>
      <label class="f"><span>Source</span><input type="text" name="src" value="${esc(n2ip((ip2n((ifs.find(i => i.role === 'lan') || ifs[0] || { ip: '192.168.1.1' }).ip) & 0xFFFFFF00) + 50))}"></label>
      <label class="f"><span>Source Port</span><input type="text" name="sport" value="" placeholder="optional"></label>
      <label class="f"><span>Destination</span><input type="text" name="dst" value="8.8.8.8"></label>
      <label class="f"><span>Destination Port</span><input type="text" name="port" value="443"></label>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn" data-act="fgt-dlgx">Cancel</button><button class="btn pri">Search</button></div></form>`;
    $('#fgt-lk').onsubmit = e => {
      e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
      if (!validIP(f.src) || !validIP(f.dst)) return toast('Enter valid source and destination IPv4 addresses');
      const r = evalFlow({ srcintf: f.ifc, src: f.src, dst: f.dst, proto: f.proto, port: +f.port || 0 });
      dlg.close();
      if (!r.route) { UI.hit = null; renderPage(); return toast('No route to destination'); }
      UI.hit = r.policy ? r.policy.id : 0; UI.sel.policies = UI.hit; if (r.policy) Object.keys(UI.collapsed).forEach(k => delete UI.collapsed[k]);
      renderPage(); const el = $('tr.hit'); if (el) el.scrollIntoView({ block: 'center' });
      toast(r.policy ? `Matched policy ID ${r.policy.id} (${r.policy.name || 'unnamed'})` : 'Matched Implicit Deny (policy 0)');
    };
    dlg.showModal();
  }
  function logDetail(i) {
    const l = S.logs[i]; if (!l) return; const dlg = $('#dlg');
    const raw = logLine(l, 1).replace(/^1: /, ''), pairs = raw.match(/(\w+)=("[^"]*"|\S+)/g) || [];
    dlg.innerHTML = `<form method="dialog"><h3>Log Details</h3><dl class="kv">${pairs.map(p => { const [k, ...v] = p.split('='); return `<dt>${esc(k)}</dt><dd class="mono">${esc(v.join('=').replace(/^"|"$/g, ''))}</dd>`; }).join('')}</dl><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn pri">Close</button></div></form>`;
    dlg.showModal();
  }

  // ---------- CLI console drawer ----------
  function toggleCli(force) {
    let d = document.getElementById('fgt-cli');
    if (!d) { d = document.createElement('div'); d.id = 'fgt-cli'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'CLI Console'); document.body.appendChild(d); }
    const open = force ?? !d.classList.contains('open');
    if (open) { d.innerHTML = `<div class="fclih"><b>CLI Console</b><span class="muted">${esc(S.cfg.hostname)}</span><span class="grow"></span><button class="btn sm" data-act="fgt-cli-clear">Clear</button><button class="btn sm" data-act="fgt-cli" aria-label="Close CLI console">✕</button></div><div class="term" id="term"></div>`; d.classList.add('open'); startCli(); }
    else { d.classList.remove('open'); d.innerHTML = ''; cli.fgt = fresh(); }
  }
  setInterval(() => { const d = document.getElementById('fgt-cli'); if (d && d.classList.contains('open') && (document.body.dataset.vendor !== 'fgt' || document.body.dataset.authed !== '1')) toggleCli(false); }, 800);

  // ---------- actions ----------
  const isFgt = () => document.body.dataset.vendor === 'fgt';
  function onAct(a, d, t) {
    const F = UI.form;
    switch (a) {
      case 'fgt-sel': UI.sel[d.k] = d.id; $$(`tr[data-k="${d.k}"]`).forEach(r => r.classList.toggle('sel', r.dataset.id === d.id)); break;
      case 'fgt-new': closeMenus(); openF(d.f, null); break;
      case 'fgt-edit': case 'fgt-del': {
        const L = LISTS[d.k], id = UI.sel[d.k], m = id !== undefined ? L.find(String(id)) : null;
        if (!m) return toast('Select an entry first');
        if (a === 'fgt-edit') return openF(L.form(m), d.k === 'ugroups' ? UGROUP.list().find(g => g.name === m.name) : m);
        if (!confirm(`Delete the selected entry?`)) return;
        const sch = typeof L.del === 'function' && !L.del.path ? L.del(m) : L.del;
        const r = sch.del(d.k === 'ugroups' ? { name: m.name } : m); if (r) return toast(cleanErr(r).replace('The entry is used by other', 'Cannot delete: referenced by'));
        delete UI.sel[d.k]; addLog('event', 'config', `Object deleted by ${S.cfg.admin.user} via GUI: ${sch.path} ${id}`); save(); renderPage(); toast('Deleted'); break;
      }
      case 'fgt-ok': submitForm(); break;
      case 'fgt-cancel': UI.form = null; UI.pick = null; renderPage(); break;
      case 'fgt-seg': if (!F) return; syncRaw(); F.v[d.k] = d.v; rerenderForm(); if (d.k === 'gui-theme') document.body.dataset.fgtTheme = d.v; break;
      case 'fgt-tog': { if (!F) return; syncRaw(); const f = fdef(F.d, d.k), on = f.on ?? 'enable', off = f.off ?? 'disable'; F.v[d.k] = F.v[d.k] === on ? off : on; rerenderForm(); break; }
      case 'fgt-prof': { if (!F) return; syncRaw(); const ds = F.d.sch.attrs[d.k].ds(F.v).map(([n]) => n); F.v[d.k] = F.v[d.k] ? '' : (ds.includes('default') ? 'default' : ds[0]); rerenderForm(); break; }
      case 'fgt-pick': if (!F) return; syncRaw(); UI.pick = d.k; rerenderForm(); setTimeout(() => $('#fgt-slq') && $('#fgt-slq').focus(), 0); break;
      case 'fgt-pickx': UI.pick = null; rerenderForm(); break;
      case 'fgt-pickv': { if (!F || !UI.pick) return; syncRaw(); const k = UI.pick, cur = F.v[k] || []; const q0 = ($('#fgt-slq') || {}).value || ''; F.v[k] = cur.includes(d.v) ? cur.filter(x => x !== d.v) : [...cur, d.v]; rerenderForm(); const qi = $('#fgt-slq'); if (qi) { qi.value = q0; filterSlide(q0); } break; }
      case 'fgt-unpick': if (!F) return; syncRaw(); F.v[d.k] = (F.v[d.k] || []).filter(x => x !== d.v); rerenderForm(); break;
      case 'fgt-grp': UI.collapsed[d.g] = !UI.collapsed[d.g]; renderPage(); break;
      case 'fgt-view': UI.view = d.v; renderPage(); break;
      case 'fgt-lookup': lookupDlg(); break;
      case 'fgt-dlgx': $('#dlg').close(); break;
      case 'fgt-logdet': logDetail(+d.i); break;
      case 'fgt-cli': closeMenus(); toggleCli(); break;
      case 'fgt-cli-clear': { const o = $('#tout'); if (o) o.textContent = ''; break; }
      case 'fgt-dd': { const p = t.closest('.fdd'), was = p.classList.contains('open'); closeMenus(); p.classList.toggle('open', !was); break; }
      case 'fgt-shutdown': closeMenus(); if (confirm('Shut down the emulated FortiGate?')) { authed = false; sessionStorage.removeItem('fwemu.auth'); S.boot = Date.now(); addLog('event', 'system', 'User admin shutdown the device from GUI'); save(); doBoot(); } break;
      case 'fgt-vpnup': case 'fgt-vpndown': { const v = S.cfg.vpn.find(x => x.name === UI.sel.vpn); if (!v) return toast('Select a tunnel first'); v.status = a === 'fgt-vpnup' ? 'up' : 'down'; addLog('event', 'vpn', `IPsec tunnel ${v.name} ${v.status}`); save(); renderPage(); break; }
    }
  }
  function closeMenus() { $$('.fdd.open').forEach(x => x.classList.remove('open')); }
  function filterSlide(q) { $$('.fsll a').forEach(x => { x.style.display = x.textContent.toLowerCase().includes(q.toLowerCase()) ? '' : 'none'; }); }
  document.addEventListener('click', e => { if (isFgt() && (!e.target.closest('.fdd') || e.target.closest('.fddm a'))) setTimeout(closeMenus, 0); }, true);
  document.addEventListener('input', e => {
    if (!isFgt()) return; const t = e.target;
    if (t.matches('.fsearch')) { UI.q[t.dataset.q] = t.value; const pos = t.selectionStart; renderPage(); const n = $(`.fsearch[data-q="${t.dataset.q}"]`); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
    if (t.id === 'fgt-slq') filterSlide(t.value);
  });
  document.addEventListener('change', e => {
    if (!isFgt()) return; const t = e.target, F = UI.form;
    if (t.dataset.fs && F) { syncRaw(); const a = F.d.sch && F.d.sch.attrs[t.dataset.fs]; F.v[t.dataset.fs] = a && a.t === 'int' ? +t.value : t.value; rerenderForm(); }
    if (t.dataset.fc && F) { const k = t.dataset.fc, cur = F.v[k] || []; F.v[k] = t.checked ? [...new Set([...cur, t.value])] : cur.filter(x => x !== t.value); }
    if (t.id === 'fgt-rest') {
      const file = t.files[0]; if (!file) return; const r = new FileReader();
      r.onload = () => { try { const dd = JSON.parse(r.result); if (!dd.model || !MODELS[dd.model] || !dd.cfg || !Array.isArray(dd.cfg.interfaces)) throw 0; S = Object.assign({ flow: { cpu: [20], mem: [35], ses: [40], bw: [10] }, logs: [], boot: Date.now() }, dd); UI.form = null; save(); toast('Configuration restored'); render(); } catch (x) { toast('Invalid backup file'); } };
      r.readAsText(file);
    }
  });
  document.addEventListener('dblclick', e => { if (!isFgt()) return; const tr = e.target.closest('tr[data-act="fgt-sel"]'); if (tr) { UI.sel[tr.dataset.k] = tr.dataset.id; onAct('fgt-edit', { k: tr.dataset.k }, tr); } });
  let dragId = null;
  document.addEventListener('dragstart', e => { const tr = isFgt() && e.target.closest && e.target.closest('tr.fpol[data-id]'); if (tr) { dragId = +tr.dataset.id; e.dataTransfer.effectAllowed = 'move'; } });
  document.addEventListener('dragover', e => { if (dragId !== null && e.target.closest && e.target.closest('tr.fpol[data-id]')) e.preventDefault(); });
  document.addEventListener('drop', e => {
    const tr = dragId !== null && e.target.closest && e.target.closest('tr.fpol[data-id]'); if (!tr) return; e.preventDefault();
    const P = S.cfg.policies, to = +tr.dataset.id, from = dragId; dragId = null; if (from === to) return;
    const i = P.findIndex(p => p.id === from); const [m] = P.splice(i, 1); P.splice(P.findIndex(p => p.id === to), 0, m);
    addLog('event', 'config', `Policy ${from} moved before ${to} by ${S.cfg.admin.user} via GUI`); save(); renderPage(); toast(`Policy ${from} moved before policy ${to}`);
  });
  document.addEventListener('dragend', () => { dragId = null; });

  function topbar() {
    if (UI.form && UI.form.page !== page) { UI.form = null; UI.pick = null; }
    document.body.dataset.fgtTheme = S.cfg.theme || 'jade';
    return `<button class="btn sm fgt-ico" data-act="fgt-cli" title="CLI Console" aria-label="Open CLI Console">&gt;_</button>
      <span class="fdd"><button class="btn sm" data-act="fgt-dd" aria-haspopup="true">👤 ${esc(S.cfg.admin.user)} ▾</button><span class="fddm right">
        <a data-act="cfg-dl">⬇ Backup configuration</a><label class="fmi">⬆ Restore configuration<input type="file" accept=".json" id="fgt-rest" hidden></label>
        <a data-act="reboot">↻ Reboot</a><a data-act="fgt-shutdown">⏻ Shut down</a><a data-act="theme">◐ ${theme() === 'dark' ? 'Light' : 'Dark'} mode</a><a data-act="logout">⇥ Logout</a></span></span>`;
  }

  const FGT_CSS = `
body[data-vendor="fgt"]{--side:#24323a;--side-text:#c9d4d9;--side-act:#34474f;--accent:#2f8f5b;--accent2:#45b97c}
body[data-vendor="fgt"][data-fgt-theme="neutrino"]{--side:#e9ecee;--side-text:#2b3437;--side-act:#d3dadd;--accent:#2f8f5b;--accent2:#45b97c}
body[data-vendor="fgt"][data-fgt-theme="mariner"]{--side:#1c3550;--side-text:#c7d5e4;--side-act:#2b4a6b;--accent:#2a73b8;--accent2:#4d9be0}
body[data-vendor="fgt"][data-fgt-theme="graphite"]{--side:#2b2b2b;--side-text:#d0d0d0;--side-act:#444;--accent:#6b7a86;--accent2:#93a3ae}
body[data-vendor="fgt"][data-fgt-theme="melongene"]{--side:#3a2340;--side-text:#dccbe0;--side-act:#56355e;--accent:#8e4fa3;--accent2:#b47cc7}
body[data-vendor="fgt"][data-fgt-theme="jet-stream"]{--side:#0f4552;--side-text:#c4e2e8;--side-act:#1b6373;--accent:#1f9aa8;--accent2:#3fc3cf}
body[data-vendor="fgt"][data-fgt-theme="security"]{--side:#222b36;--side-text:#cfd6de;--side-act:#36414f;--accent:#d2541f;--accent2:#f07a43}
body[data-vendor="fgt"][data-fgt-theme="retro"]{--side:#4e4032;--side-text:#eadfce;--side-act:#6a5845;--accent:#b7752b;--accent2:#d99a4f}
body[data-vendor="fgt"][data-fgt-theme="dark-matter"]{--side:#0e1316;--side-text:#b9c4c9;--side-act:#1f292e;--accent:#2f8f5b;--accent2:#45b97c}
body[data-vendor="fgt"][data-fgt-theme="onyx"]{--side:#050505;--side-text:#d6d6d6;--side-act:#222;--accent:#5d6d78;--accent2:#9aa9b3}
body[data-vendor="fgt"][data-fgt-theme="eclipse"]{--side:#1b1d3a;--side-text:#cdd0f0;--side-act:#2d3160;--accent:#5560c9;--accent2:#7f88e6}
.fthemes i[data-t="jade"]{background:#24323a}.fthemes i[data-t="neutrino"]{background:#e9ecee}.fthemes i[data-t="mariner"]{background:#1c3550}.fthemes i[data-t="graphite"]{background:#2b2b2b}.fthemes i[data-t="melongene"]{background:#3a2340}.fthemes i[data-t="jet-stream"]{background:#0f4552}.fthemes i[data-t="security"]{background:#d2541f}.fthemes i[data-t="retro"]{background:#4e4032}.fthemes i[data-t="dark-matter"]{background:#0e1316}.fthemes i[data-t="onyx"]{background:#050505}.fthemes i[data-t="eclipse"]{background:#1b1d3a}
body[data-vendor="fgt"] .top>[data-act="theme"],body[data-vendor="fgt"] .top>[data-act="logout"]{display:none}
body[data-vendor="fgt"] .side{padding:8px 6px} body[data-vendor="fgt"] .nav a{padding:7px 10px 7px 18px;font-size:13.5px;border-radius:4px}
body[data-vendor="fgt"] .nav-g{text-transform:none;letter-spacing:0;font-size:13.5px;opacity:1;font-weight:600;padding:9px 10px;color:var(--side-text)}
body[data-vendor="fgt"] .nav a.act{box-shadow:inset 3px 0 var(--accent2)}
body[data-vendor="fgt"] .top{padding:6px 14px} body[data-vendor="fgt"] .page{padding:14px 18px}
body[data-vendor="fgt"] .page h2{font-size:18px;font-weight:600;margin-bottom:10px}
.fgt-ico{font-family:var(--mono);font-weight:700}
.fdd{position:relative;display:inline-block}.fddm{display:none;position:absolute;top:calc(100% + 4px);left:0;min-width:200px;background:var(--panel);border:1px solid var(--line);border-radius:8px;box-shadow:0 10px 30px rgba(0,0,0,.2);z-index:50;padding:4px}
.fddm.right{left:auto;right:0}.fdd.open .fddm{display:block}
.fddm a,.fddm .fmi{display:block;padding:8px 12px;border-radius:6px;cursor:pointer;color:inherit;text-decoration:none;white-space:nowrap}.fddm a:hover,.fddm .fmi:hover{background:var(--panel2)}
.ftool{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:10px}
.ftool .btn.sm{border-radius:4px}.fsearch{max-width:240px;min-height:32px!important;padding:5px 10px!important;border-radius:4px!important}
.ftbl{border-radius:4px}.ftbl table{font-size:13px}.ftbl th{text-transform:none;letter-spacing:0;font-size:12.5px;color:var(--text);font-weight:600}
.ftbl td,.ftbl th{padding:6px 10px}.ftbl tbody tr[data-act]{cursor:pointer}
.ftbl tr.sel td{background:color-mix(in srgb,var(--accent2) 18%,transparent)} .ftbl tr.hit td{box-shadow:inset 0 0 0 9999px color-mix(in srgb,#f5c542 25%,transparent)}
.ftbl tr.dis td{opacity:.5}.fgrp td{background:var(--panel2);font-weight:600;cursor:pointer;user-select:none}
.fchip{display:inline-flex;align-items:center;gap:4px;padding:1px 8px;margin:1px 3px 1px 0;border:1px solid var(--line);border-radius:4px;background:var(--panel2);font-size:12.5px;white-space:nowrap}
.fchip i{font-style:normal;opacity:.6;font-size:11px}.fchip button{border:0;background:none;cursor:pointer;padding:0 0 0 4px;font-size:14px;line-height:1;color:var(--muted)}
.fact{font-weight:700;font-size:12px}.fact.ok,.fok{color:var(--ok)}.fact.bad,.fno{color:var(--bad)}
.fprof{display:inline-flex;gap:4px;align-items:center;border:1px solid var(--line);border-radius:4px;padding:0 6px;margin-right:3px;font-size:11.5px}.fprof b{color:var(--accent);font-size:10.5px}
.fup{color:var(--ok);font-size:10px}.fdown{color:var(--bad);font-size:10px}.fnote{font-size:12px;margin-top:8px}.fclick{cursor:pointer}
.fface{display:flex;flex-wrap:wrap;gap:4px;background:#2a2f33;padding:10px;border-radius:6px;margin:6px 0 12px;width:max-content;max-width:100%}
.fport{width:40px;text-align:center;font-size:10px;color:#cfd6da}.fport i{display:block;height:20px;border-radius:2px;background:#59626a;margin-bottom:2px;border:1px solid #1a1d20}
.fport.up i{background:#3fa66a}.fport.wan i{box-shadow:inset 0 -4px #e0a030}
.fdash{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(300px,1fr))}.fwid{padding:12px;border-radius:6px}.fwh{font-weight:600;margin-bottom:8px;display:flex;gap:8px;justify-content:space-between}
.flic{display:flex;align-items:center;gap:8px;padding:3px 0}.fdot{width:9px;height:9px;border-radius:50%;background:var(--ok)}.fbig{font-size:22px;font-weight:600;margin-bottom:6px}.fbig small{font-size:12px;color:var(--muted);font-weight:400;margin-right:8px}
.frowkv{display:flex;justify-content:space-between;gap:8px;padding:3px 0;border-bottom:1px dashed var(--line)}
.fform{max-width:900px}.fbread{font-size:12px;color:var(--muted)}.fsec{border-top:1px solid var(--line);padding-top:6px;margin-top:6px}.fsec:first-child{border-top:0}
.fsec h4{margin:8px 0 6px;font-size:14px}.frow{display:grid;grid-template-columns:220px minmax(0,1fr);gap:12px;align-items:center;padding:5px 0}
.flab{font-size:13px;color:var(--muted)}.fw input[type=text],.fw input[type=password],.fw select,.fw textarea{max-width:420px;border-radius:4px;min-height:34px;padding:6px 10px}
.fro{color:var(--muted)}.fhint{font-size:12px;color:var(--muted);margin-top:3px}
.fseg{display:inline-flex;border:1px solid var(--line);border-radius:4px;overflow:hidden;flex-wrap:wrap}.fseg button{border:0;background:var(--panel);padding:6px 12px;cursor:pointer;border-right:1px solid var(--line)}
.fseg button:last-child{border-right:0}.fseg button.on{background:var(--accent);color:#fff;font-weight:600}.fseg.sm button{padding:4px 10px;font-size:12.5px}
.fsw{width:42px;height:22px;border-radius:22px;border:0;background:#9aa5ad;position:relative;cursor:pointer;vertical-align:middle;padding:0}
.fsw i{position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:left .15s}.fsw.on{background:var(--accent)}.fsw.on i{left:23px}
.fw select.fprofsel{max-width:220px;margin-left:8px}.fchecks{display:flex;flex-wrap:wrap;gap:2px 4px}
.fchips{display:flex;flex-wrap:wrap;gap:4px;align-items:center;max-width:520px;border:1px solid var(--line);border-radius:4px;padding:5px;min-height:34px;background:var(--panel2)}
.fadd{border:1px dashed var(--accent);background:none;color:var(--accent);border-radius:4px;cursor:pointer;width:28px;height:24px}
.fthemes{display:flex;flex-wrap:wrap;gap:6px}.fthemes button{display:flex;align-items:center;gap:6px;border:1px solid var(--line);background:var(--panel);border-radius:4px;padding:4px 8px;cursor:pointer;font-size:12.5px}
.fthemes button.on{outline:2px solid var(--accent)}.fthemes i{width:14px;height:14px;border-radius:3px;border:1px solid rgba(0,0,0,.2)}
.ferr{background:color-mix(in srgb,var(--bad) 12%,transparent);color:var(--bad);border:1px solid color-mix(in srgb,var(--bad) 40%,transparent);padding:8px 12px;border-radius:4px;margin:8px 0}
.fbtns{display:flex;gap:8px;margin:18px 0 8px;padding-left:232px}.fbtns .btn{border-radius:4px;min-width:90px}
.fslide{position:fixed;top:0;right:0;bottom:0;width:min(360px,92vw);background:var(--panel);border-left:1px solid var(--line);box-shadow:-10px 0 30px rgba(0,0,0,.2);z-index:40;display:flex;flex-direction:column}
.fslh{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--line)}.fslq{margin:10px 12px;width:auto!important;border-radius:4px!important}
.fsll{overflow:auto;flex:1;padding:0 6px 12px}.fsll a{display:flex;gap:8px;padding:7px 8px;border-radius:4px;cursor:pointer}.fsll a:hover{background:var(--panel2)}.fsll a.on{background:color-mix(in srgb,var(--accent2) 15%,transparent)}
.fsll small{display:block;color:var(--muted);font-size:11.5px}.fck{width:16px;color:var(--accent);font-weight:700}
#fgt-cli{display:none}
body[data-vendor="fgt"][data-authed="1"] #fgt-cli.open{display:flex;flex-direction:column;position:fixed;right:14px;bottom:14px;width:min(820px,calc(100vw - 28px));height:min(480px,70vh);z-index:45;border-radius:8px;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.45);background:#05080f}
#fgt-cli .fclih{display:flex;align-items:center;gap:10px;padding:6px 10px;background:#1b2328;color:#e5ecef}#fgt-cli .fclih .btn{background:#2a343a;color:#e5ecef;border-color:#3a464d}
#fgt-cli .term{flex:1;height:auto;min-height:0;border-radius:0}
@media(max-width:820px){.frow{grid-template-columns:1fr;gap:4px}.fbtns{padding-left:0}.fsearch{max-width:none;flex:1}}
`;
  (function () { const s = document.createElement('style'); s.id = 'fgt-css'; s.textContent = FGT_CSS; document.head.appendChild(s); })();

  registerVendor('fgt', {
    label: 'Fortinet FortiGate', fw: `${VER},build${BUILD} (emulated)`, zones: false, allow: 'accept', polTitle: 'Firewall Policy', from: 'From', to: 'To', inIf: 'Incoming interface', outIf: 'Outgoing interface', nat: 'NAT', av: 'Antivirus', web: 'Web filter', ips: 'IPS', ssl: 'SSL inspection', sslOpts: ['no-inspection', 'certificate-inspection', 'deep-inspection'], logOpts: ['all', 'utm', 'disable'], routes: 'Static Routes', users: 'Users', settings: 'System Settings', mode: 'NAT / Proxy-less flow', short: n => n.replace('internal', 'int').replace('port', 'p'),
    anyAddr: 'all', anySvc: 'ALL', builtinSvc: ['ALL', 'PING'], namedRules: false, namedRoutes: false, idCol: 'ID', ruleWord: 'policies', secCol: 'Security', secTags: ['AV', 'Web', 'IPS'],
    logsTitle: 'Logs', addRoute: 'Create New', intrazone: null, defaultDeny: { ref: 0, reason: 'implicit deny (policy 0)' },
    implicitRows: () => [`<tr><td>0</td><td>Implicit Deny</td><td>any</td><td>any</td><td>all</td><td>all</td><td>ALL</td><td><span class="tag bad">DENY</span></td><td colspan="5" class="muted">Always last</td></tr>`],
    models: MODELS_FGT, defaultConfig, nav: NAV_FGT, onFlow, pages: PAGES_FGT, after: AFTER_FGT, topbar, onAct,
    titles: { dashboard: 'Status', sessions: 'FortiView Sessions', interfaces: 'Interfaces', dns: 'DNS', routes: 'Static Routes', policies: 'Firewall Policy', addresses: 'Addresses', services: 'Services', vpn: 'IPsec Tunnels', users: 'User Definition', ugroups: 'User Groups', admins: 'Administrators', settings: 'Settings', logs: 'Forward Traffic', events: 'System Events' },
    bootLines: m => ['System is starting...', `Serial number is ${S.cfg.serial}`, '', 'Reading boot image... OK', 'Loading kernel ............................ OK', `Initializing ${m.ports.length} network interfaces ......... OK`, 'Starting system maintenance ............... OK', `${m.name.replace(' ', '-')} login: admin`, 'Login with admin / admin'],
    cli: {
      prompt, exec, help, complete,
      banner: () => `${S.cfg.hostname} login: ${S.cfg.admin.user}\nPassword: ${'*'.repeat(8)}\nWelcome!\n\n`,
      reset() { cli.fgt = fresh(); },
    },
  });
})();
