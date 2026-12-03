'use strict';
/* Palo Alto Networks (PAN-OS-style) vendor module for FW Emulator Lab.
   Unofficial training emulator - not affiliated with Palo Alto Networks. Specs are approximate.
   Zone-based: ethernet1/1 = untrust, ethernet1/2 = trust, ethernet1/3 = dmz. */
(() => {
  const MODELS_PAN = {
    'PA-440': { name: 'PA-440', cls: 'Desktop', ports: ['mgmt', ...seq('ethernet1/', 1, 8)], wan: ['ethernet1/1'], lan: 'ethernet1/2', dmz: 'ethernet1/3', fw: '3.0 Gbps', ips: '1.6 Gbps', vpn: '1.4 Gbps', sess: '200 K', cpu: 4, ram: 8 },
    'PA-460': { name: 'PA-460', cls: 'Desktop', ports: ['mgmt', ...seq('ethernet1/', 1, 8)], wan: ['ethernet1/1'], lan: 'ethernet1/2', dmz: 'ethernet1/3', fw: '5.0 Gbps', ips: '2.6 Gbps', vpn: '2.5 Gbps', sess: '400 K', cpu: 4, ram: 8 },
    'PA-1410': { name: 'PA-1410', cls: '1U Branch', ports: ['mgmt', 'ha1-a', 'ha1-b', ...seq('ethernet1/', 1, 16)], wan: ['ethernet1/1'], lan: 'ethernet1/2', dmz: 'ethernet1/3', fw: '9.6 Gbps', ips: '4.9 Gbps', vpn: '3.6 Gbps', sess: '1 M', cpu: 8, ram: 16 },
    'PA-3410': { name: 'PA-3410', cls: '1U Enterprise', ports: ['mgmt', 'ha1-a', 'ha1-b', ...seq('ethernet1/', 1, 20)], wan: ['ethernet1/1'], lan: 'ethernet1/2', dmz: 'ethernet1/3', fw: '18.5 Gbps', ips: '9.8 Gbps', vpn: '7.5 Gbps', sess: '1.4 M', cpu: 12, ram: 32 },
    'VM-50': { name: 'PA-VM (VM-50)', cls: 'Virtual Machine', ports: ['mgmt', ...seq('ethernet1/', 1, 4)], wan: ['ethernet1/1'], lan: 'ethernet1/2', dmz: 'ethernet1/3', fw: 'License dependent', ips: 'License dependent', vpn: 'License dependent', sess: '64 K', cpu: 2, ram: 6 },
  };

  // ---------- extended Palo Alto line-up (generated); ids already defined above are skipped, specs are approximate ----------
  (() => {
    const eth = n => seq('ethernet1/', 1, n), mk = (n, ha) => ['mgmt', ...(ha ? ['ha1-a', 'ha1-b'] : []), ...eth(n)];
    // id: [series, class, ports, ha?, fw, ips, vpn, sessions, cpu, ram, note]
    const T = {
      'PA-410': ['Branch & retail (PA-400/500)', 'Desktop', 8, 0, '2.0 Gbps', '1.0 Gbps', '0.9 Gbps', '100 K', 4, 8], 'PA-415': ['Branch & retail (PA-400/500)', 'Desktop', 8, 0, '2.4 Gbps', '1.2 Gbps', '1.1 Gbps', '150 K', 4, 8, 'PoE'], 'PA-415-5G': ['Branch & retail (PA-400/500)', 'Desktop', 8, 0, '2.4 Gbps', '1.2 Gbps', '1.1 Gbps', '150 K', 4, 8, '5G · PoE'],
      'PA-445': ['Branch & retail (PA-400/500)', 'Desktop', 8, 0, '3.2 Gbps', '1.7 Gbps', '1.5 Gbps', '250 K', 4, 8, 'PoE'], 'PA-450': ['Branch & retail (PA-400/500)', 'Desktop', 8, 0, '4.0 Gbps', '2.1 Gbps', '1.9 Gbps', '300 K', 4, 8], 'PA-455': ['Branch & retail (PA-400/500)', 'Desktop', 8, 0, '4.2 Gbps', '2.2 Gbps', '2.0 Gbps', '350 K', 4, 8, 'PoE'], 'PA-455-5G': ['Branch & retail (PA-400/500)', 'Desktop', 8, 0, '4.2 Gbps', '2.2 Gbps', '2.0 Gbps', '350 K', 4, 8, '5G · PoE'],
      'PA-501': ['Branch & retail (PA-400/500)', 'Desktop', 8, 0, '2.0 Gbps', '1.0 Gbps', '0.9 Gbps', '100 K', 4, 8], 'PA-505': ['Branch & retail (PA-400/500)', 'Desktop', 8, 0, '2.2 Gbps', '1.1 Gbps', '1.0 Gbps', '120 K', 4, 8], 'PA-510': ['Branch & retail (PA-400/500)', 'Desktop', 8, 0, '3.0 Gbps', '1.5 Gbps', '1.3 Gbps', '200 K', 4, 8], 'PA-520': ['Branch & retail (PA-400/500)', 'Desktop', 8, 0, '3.5 Gbps', '1.8 Gbps', '1.6 Gbps', '250 K', 4, 8], 'PA-520-5G': ['Branch & retail (PA-400/500)', 'Desktop', 8, 0, '3.5 Gbps', '1.8 Gbps', '1.6 Gbps', '250 K', 4, 8, '5G'],
      'PA-540': ['Branch & retail (PA-400/500)', 'Desktop', 8, 0, '4.2 Gbps', '2.2 Gbps', '2.0 Gbps', '350 K', 4, 8], 'PA-545-POE': ['Branch & retail (PA-400/500)', 'Desktop', 8, 0, '4.6 Gbps', '2.4 Gbps', '2.2 Gbps', '380 K', 4, 8, 'PoE'], 'PA-550': ['Branch & retail (PA-400/500)', 'Desktop', 8, 0, '5.0 Gbps', '2.6 Gbps', '2.5 Gbps', '400 K', 4, 8], 'PA-555-POE': ['Branch & retail (PA-400/500)', 'Desktop', 8, 0, '5.2 Gbps', '2.7 Gbps', '2.6 Gbps', '420 K', 4, 8, 'PoE'], 'PA-560': ['Branch & retail (PA-400/500)', 'Desktop', 8, 0, '5.5 Gbps', '2.8 Gbps', '2.7 Gbps', '450 K', 4, 8],
      'PA-1420': ['Campus & internet edge (PA-1400/3400)', '1U Branch', 16, 1, '13 Gbps', '7 Gbps', '5.5 Gbps', '1.5 M', 8, 16],
      'PA-3420': ['Campus & internet edge (PA-1400/3400)', '1U Enterprise', 20, 1, '22 Gbps', '12 Gbps', '9 Gbps', '1.8 M', 12, 32], 'PA-3430': ['Campus & internet edge (PA-1400/3400)', '1U Enterprise', 20, 1, '30 Gbps', '16 Gbps', '12 Gbps', '2.5 M', 16, 32], 'PA-3440': ['Campus & internet edge (PA-1400/3400)', '1U Enterprise', 20, 1, '38 Gbps', '20 Gbps', '15 Gbps', '3 M', 16, 64],
      'PA-5410': ['Data centre & hyperscale (PA-5400/5500/7500)', '2U Data Center', 24, 1, '60 Gbps', '30 Gbps', '22 Gbps', '4 M', 24, 64], 'PA-5420': ['Data centre & hyperscale (PA-5400/5500/7500)', '2U Data Center', 24, 1, '85 Gbps', '45 Gbps', '30 Gbps', '6 M', 32, 128], 'PA-5430': ['Data centre & hyperscale (PA-5400/5500/7500)', '2U Data Center', 24, 1, '110 Gbps', '60 Gbps', '40 Gbps', '8 M', 40, 128], 'PA-5440': ['Data centre & hyperscale (PA-5400/5500/7500)', '2U Data Center', 24, 1, '140 Gbps', '75 Gbps', '50 Gbps', '10 M', 48, 256], 'PA-5445': ['Data centre & hyperscale (PA-5400/5500/7500)', '2U Data Center', 24, 1, '160 Gbps', '85 Gbps', '60 Gbps', '12 M', 56, 256], 'PA-5450': ['Data centre & hyperscale (PA-5400/5500/7500)', '6U Chassis', 24, 1, '200 Gbps', '110 Gbps', '80 Gbps', '30 M', 64, 384],
      'PA-5510': ['Data centre & hyperscale (PA-5400/5500/7500)', '2U Data Center', 24, 1, '50 Gbps', '25 Gbps', '18 Gbps', '3 M', 24, 64], 'PA-5520': ['Data centre & hyperscale (PA-5400/5500/7500)', '2U Data Center', 24, 1, '70 Gbps', '35 Gbps', '25 Gbps', '5 M', 32, 128], 'PA-5530': ['Data centre & hyperscale (PA-5400/5500/7500)', '2U Data Center', 24, 1, '90 Gbps', '45 Gbps', '32 Gbps', '7 M', 40, 128], 'PA-5540': ['Data centre & hyperscale (PA-5400/5500/7500)', '2U Data Center', 24, 1, '120 Gbps', '60 Gbps', '42 Gbps', '9 M', 48, 256], 'PA-5550': ['Data centre & hyperscale (PA-5400/5500/7500)', '2U Data Center', 24, 1, '150 Gbps', '75 Gbps', '55 Gbps', '11 M', 56, 256],
      'PA-7500': ['Data centre & hyperscale (PA-5400/5500/7500)', '6U Chassis', 24, 1, '1.5 Tbps', '700 Gbps', '300 Gbps', '200 M', 128, 512],
      'PA-410R': ['Ruggedized (industrial / OT)', 'Rugged (DIN-rail)', 8, 0, '2.0 Gbps', '1.0 Gbps', '0.9 Gbps', '100 K', 4, 8, 'fanless'], 'PA-410R-5G': ['Ruggedized (industrial / OT)', 'Rugged (DIN-rail)', 8, 0, '2.0 Gbps', '1.0 Gbps', '0.9 Gbps', '100 K', 4, 8, '5G · fanless'], 'PA-450R': ['Ruggedized (industrial / OT)', 'Rugged (DIN-rail)', 8, 0, '4.0 Gbps', '2.1 Gbps', '1.9 Gbps', '300 K', 4, 8, 'fanless'], 'PA-450R-5G': ['Ruggedized (industrial / OT)', 'Rugged (DIN-rail)', 8, 0, '4.0 Gbps', '2.1 Gbps', '1.9 Gbps', '300 K', 4, 8, '5G · fanless'], 'PA-455R-5G': ['Ruggedized (industrial / OT)', 'Rugged (DIN-rail)', 8, 0, '4.2 Gbps', '2.2 Gbps', '2.0 Gbps', '350 K', 4, 8, '5G · fanless'],
      'PA-52R-5G': ['Ruggedized (industrial / OT)', 'Rugged (DIN-rail)', 6, 0, '1.5 Gbps', '0.8 Gbps', '0.7 Gbps', '80 K', 4, 8, '5G'], 'PA-54R-POE': ['Ruggedized (industrial / OT)', 'Rugged (DIN-rail)', 8, 0, '2.5 Gbps', '1.2 Gbps', '1.1 Gbps', '150 K', 4, 8, 'PoE'], 'PA-54R-POE-D-5G': ['Ruggedized (industrial / OT)', 'Rugged (DIN-rail)', 8, 0, '2.5 Gbps', '1.2 Gbps', '1.1 Gbps', '150 K', 4, 8, '5G · PoE · dual'], 'PA-56R-POE-5G': ['Ruggedized (industrial / OT)', 'Rugged (DIN-rail)', 8, 0, '3.0 Gbps', '1.5 Gbps', '1.3 Gbps', '200 K', 4, 8, '5G · PoE'],
      'PA-220': ['Legacy hardware', 'Desktop', 8, 0, '0.5 Gbps', '0.25 Gbps', '0.2 Gbps', '64 K', 2, 4], 'PA-220R': ['Legacy hardware', 'Rugged (DIN-rail)', 8, 0, '0.5 Gbps', '0.25 Gbps', '0.2 Gbps', '64 K', 2, 4, 'fanless'],
      'PA-820': ['Legacy hardware', '1U Branch', 8, 1, '0.94 Gbps', '0.6 Gbps', '0.5 Gbps', '128 K', 4, 8], 'PA-850': ['Legacy hardware', '1U Branch', 8, 1, '1.9 Gbps', '1.1 Gbps', '1.0 Gbps', '192 K', 4, 16],
      'PA-3220': ['Legacy hardware', '1U Enterprise', 12, 1, '5 Gbps', '2.2 Gbps', '2.0 Gbps', '1 M', 8, 32], 'PA-3250': ['Legacy hardware', '1U Enterprise', 12, 1, '8.5 Gbps', '4.0 Gbps', '3.5 Gbps', '2 M', 12, 64], 'PA-3260': ['Legacy hardware', '1U Enterprise', 12, 1, '10 Gbps', '5.0 Gbps', '4.5 Gbps', '3 M', 16, 64],
      'PA-5220': ['Legacy hardware', '3U Data Center', 20, 1, '15 Gbps', '7 Gbps', '5 Gbps', '4 M', 24, 128], 'PA-5250': ['Legacy hardware', '3U Data Center', 20, 1, '35 Gbps', '17 Gbps', '14 Gbps', '8 M', 32, 128], 'PA-5260': ['Legacy hardware', '3U Data Center', 20, 1, '62 Gbps', '30 Gbps', '25 Gbps', '32 M', 48, 256], 'PA-5280': ['Legacy hardware', '3U Data Center', 20, 1, '67 Gbps', '33 Gbps', '27 Gbps', '64 M', 64, 256],
      'PA-7050': ['Legacy hardware', '10U Chassis', 24, 1, '120 Gbps', '60 Gbps', '50 Gbps', '60 M', 96, 384], 'PA-7080': ['Legacy hardware', '13U Chassis', 24, 1, '200 Gbps', '100 Gbps', '80 Gbps', '100 M', 128, 512],
    };
    Object.keys(T).forEach(id => {
      if (MODELS_PAN[id]) return;
      const [series, cls, n, ha, fw, ips, vpn, sess, cpu, ram, note] = T[id];
      MODELS_PAN[id] = { name: id, cls, ports: mk(n, ha), wan: ['ethernet1/1'], lan: 'ethernet1/2', dmz: 'ethernet1/3', fw, ips, vpn, sess, cpu, ram, note: note || '', series };
    });
    // software firewalls
    const VMS = 'Software firewalls (VM / CN)', vm = (id, name, cpu, ram, sess, note) => { if (!MODELS_PAN[id]) MODELS_PAN[id] = { name, cls: 'Virtual Machine', ports: mk(4, 0), wan: ['ethernet1/1'], lan: 'ethernet1/2', dmz: 'ethernet1/3', fw: 'License dependent', ips: 'License dependent', vpn: 'License dependent', sess, cpu, ram, note: note || '', series: VMS }; };
    vm('VM-50-Lite', 'PA-VM (VM-50 Lite)', 1, 4.5, '50 K', 'lite'); vm('VM-100', 'PA-VM (VM-100)', 2, 6.5, '250 K'); vm('VM-200', 'PA-VM (VM-200)', 2, 6.5, '250 K'); vm('VM-300', 'PA-VM (VM-300)', 4, 9, '800 K'); vm('VM-500', 'PA-VM (VM-500)', 8, 16, '2 M'); vm('VM-700', 'PA-VM (VM-700)', 16, 56, '10 M'); vm('VM-1000-HV', 'PA-VM (VM-1000-HV)', 4, 9, '800 K', 'Hyper-V');
    [1, 2, 4, 8, 16, 32, 64].forEach(c => vm('VM-Flex-' + c, `PA-VM Flex (${c} vCPU)`, c, Math.max(4.5, c * 4), c * 120 + ' K', 'Flex'));
    [['ESXi', 'VMware ESXi / NSX'], ['Hyper-V', 'Microsoft Hyper-V'], ['Azure', 'Microsoft Azure'], ['KVM', 'Linux KVM'], ['Xen', 'Citrix XenServer'], ['AHV', 'Nutanix AHV'], ['AWS', 'Amazon Web Services'], ['GCP', 'Google Cloud Platform'], ['OCI', 'Oracle Cloud Infrastructure'], ['Alibaba', 'Alibaba Cloud']].forEach(([k, l]) => vm('VM-' + k, `PA-VM (${l})`, 4, 16, '800 K', k));
    if (!MODELS_PAN['CN-Series']) MODELS_PAN['CN-Series'] = { name: 'CN-Series', cls: 'Virtual Machine', ports: mk(4, 0), wan: ['ethernet1/1'], lan: 'ethernet1/2', dmz: 'ethernet1/3', fw: 'License dependent', ips: 'License dependent', vpn: 'License dependent', sess: 'Pod dependent', cpu: 4, ram: 8, note: 'Kubernetes · OpenShift · EKS · AKS · GKE', series: VMS };
    // the models defined at the top of the file get a series too
    Object.entries(MODELS_PAN).forEach(([id, m]) => { if (!m.series) m.series = /^VM/.test(id) ? VMS : /^PA-(4|5)\d\d$/.test(id) ? 'Branch & retail (PA-400/500)' : /^PA-(14|34)/.test(id) ? 'Campus & internet edge (PA-1400/3400)' : 'Other'; });
  })();

  function defaultPanConfig(id) {
    const m = MODELS[id];
    const ifaces = m.ports.map(p => ({ name: p, alias: '', zone: '', ip: '0.0.0.0', mask: '0.0.0.0', role: 'undefined', status: 'up', link: false, access: [], speed: 'auto', rx: 0, tx: 0 }));
    const set = (n, o) => Object.assign(ifaces.find(i => i.name === n) || {}, o);
    set('mgmt', { role: 'mgmt', ip: '192.168.0.1', mask: '255.255.255.0', link: true, access: ['ping', 'https', 'ssh'], alias: 'Management' });
    set(m.wan[0], { role: 'wan', zone: 'untrust', ip: '203.0.113.2', mask: '255.255.255.252', link: true, access: ['ping'], alias: 'ISP-1' });
    set(m.lan, { role: 'lan', zone: 'trust', ip: '192.168.1.1', mask: '255.255.255.0', link: true, access: ['ping', 'https', 'ssh'], alias: 'LAN' });
    set(m.dmz, { role: 'dmz', zone: 'dmz', ip: '10.10.10.1', mask: '255.255.255.0', link: true, access: ['ping'], alias: 'DMZ' });
    const any = (name, proto = 'any', port = '') => ({ name, proto, port, builtin: true });
    return {
      hostname: id === 'VM-50' ? 'PA-VM' : id, serial: '0' + rnd(13, 21) + '0' + String(rnd(1e10, 9e10)).slice(0, 11), timezone: 'Asia/Qatar', dns1: '1.1.1.1', dns2: '8.8.8.8', idle: 60, admin: { user: 'admin', pass: 'admin' },
      interfaces: ifaces,
      addresses: [
        { name: 'any', type: 'ipmask', value: '0.0.0.0/0' },
        { name: 'LAN-subnet', type: 'ipmask', value: '192.168.1.0/24' },
        { name: 'DMZ-subnet', type: 'ipmask', value: '10.10.10.0/24' },
        { name: 'Web-Server', type: 'ipmask', value: '10.10.10.10/32' },
        { name: 'google-dns', type: 'fqdn', value: 'dns.google' },
      ],
      services: [
        any('any'), Object.assign(any('application-default'), { desc: 'App ports' }), any('ping', 'icmp'), any('service-http', 'tcp', '80,8080'), any('service-https', 'tcp', '443'),
        { name: 'ssh', proto: 'tcp', port: '22' }, { name: 'dns', proto: 'udp', port: '53' }, { name: 'rdp', proto: 'tcp', port: '3389' }, { name: 'ntp', proto: 'udp', port: '123' },
      ],
      routes: [{ id: 1, name: 'default-route', dst: '0.0.0.0/0', gw: '203.0.113.1', dev: m.wan[0], status: 'enable', distance: 10 }],
      policies: [
        { id: 1, name: 'Trust-to-Internet', srcintf: ['trust'], dstintf: ['untrust'], srcaddr: ['LAN-subnet'], dstaddr: ['any'], service: ['application-default'], action: 'accept', nat: true, status: 'enable', log: 'all', av: true, web: true, ips: true, ssl: 'no-decrypt', hits: 0, bytes: 0 },
        { id: 2, name: 'Inbound-Web-DMZ', srcintf: ['untrust'], dstintf: ['dmz'], srcaddr: ['any'], dstaddr: ['Web-Server'], service: ['service-http', 'service-https'], action: 'accept', nat: false, status: 'enable', log: 'all', av: false, web: false, ips: true, ssl: 'no-decrypt', hits: 0, bytes: 0 },
      ],
      vpn: [{ name: 'HQ-to-Branch', remote: '198.51.100.50', local: m.wan[0], psk: 'changeme', subnet: '172.16.0.0/16', status: 'down' }],
      users: [{ name: 'jsmith', group: 'GP-Users', status: 'enable' }, { name: 'alee', group: 'GP-Users', status: 'enable' }],
    };
  }

  const NAV_PAN = [
    ['Dashboard', [['dashboard', '◧', 'Dashboard']]],
    ['Monitor', [['logs', '▤', 'Traffic & System Logs']]],
    ['Policies', [['policies', '☰', 'Security'], ['tester', '⌖', 'Policy Match Test']]],
    ['Objects', [['addresses', '◎', 'Addresses'], ['services', '⚙', 'Services']]],
    ['Network', [['interfaces', '⇄', 'Interfaces'], ['zones', '▣', 'Zones'], ['routes', '⤳', 'Virtual Routers'], ['vpn', '⚿', 'IPSec Tunnels']]],
    ['Device', [['settings', '⚒', 'Setup'], ['users', '☺', 'Local Users'], ['cli', '>_', 'CLI Console']]],
  ];

  // ---------- PAN-OS-style CLI ----------
  // Values may be single tokens or bracketed lists: from [ trust dmz ]
  function panTokens(line) { return tokenize(line.replace(/\[/g, ' [ ').replace(/\]/g, ' ] ')); }
  function panTake(a, i) { if (a[i] !== '[') return [[a[i]].filter(x => x !== undefined), i + 1]; const v = []; i++; while (i < a.length && a[i] !== ']') v.push(a[i++]); return [v, i + 1]; }
  const panList = v => v.length === 1 ? v[0] : `[ ${v.join(' ')} ]`;
  const panAct = a => a === 'accept' ? 'allow' : a;
  function panRuleBlock(p, ix) {
    return [`"${p.name}; index: ${ix}" {`, `        from ${panList(p.srcintf)};`, `        source ${panList(p.srcaddr)};`, `        to ${panList(p.dstintf)};`, `        destination ${panList(p.dstaddr)};`, `        application/service [ any/${p.service.join(' any/')} ];`, `        action ${panAct(p.action)};`, `        terminal yes;`, '}'].join('\n');
  }
  function panDump() {
    const c = S.cfg, L = [`set deviceconfig system hostname ${c.hostname}`, `set deviceconfig system dns-setting servers primary ${c.dns1}`, `set deviceconfig system dns-setting servers secondary ${c.dns2}`, `set deviceconfig system timezone ${c.timezone}`];
    c.interfaces.filter(i => i.name !== 'mgmt' && i.ip !== '0.0.0.0').forEach(i => L.push(`set network interface ethernet ${i.name} layer3 ip ${cidrOf(i)}`));
    zoneList().forEach(z => L.push(`set zone ${z} network layer3 ${panList(c.interfaces.filter(i => i.zone === z).map(i => i.name))}`));
    const vrIf = c.interfaces.filter(i => i.zone).map(i => i.name); if (vrIf.length) L.push(`set network virtual-router default interface ${panList(vrIf)}`);
    c.routes.forEach(r => L.push(`set network virtual-router default routing-table ip static-route ${r.name || 'route' + r.id} destination ${r.dst} nexthop ip-address ${r.gw} interface ${r.dev} metric ${r.distance}`));
    c.addresses.filter(a => a.name !== 'any').forEach(a => L.push(`set address ${a.name} ${a.type === 'ipmask' ? 'ip-netmask' : a.type === 'iprange' ? 'ip-range' : 'fqdn'} ${a.value}`));
    c.services.filter(s => !s.builtin && s.proto !== 'any').forEach(s => L.push(`set service ${s.name} protocol ${s.proto}${s.port ? ' port ' + s.port : ''}`));
    c.policies.forEach(p => { L.push(`set rulebase security rules ${p.name} from ${panList(p.srcintf)} to ${panList(p.dstintf)} source ${panList(p.srcaddr)} destination ${panList(p.dstaddr)} application any service ${panList(p.service)} action ${panAct(p.action)}`); if (p.status !== 'enable') L.push(`set rulebase security rules ${p.name} disabled yes`); });
    c.users.forEach(u => L.push(`set mgt-config users ${u.name} permissions role-based custom profile ${u.group}`));
    return L.join('\n');
  }
  const PAN_HELP_OP = `Operational mode commands:
    configure                     Enter configuration mode
    show system info              Platform, version and serial
    show system resources         CPU / memory / sessions
    show interface all            Interfaces, zones and addresses
    show routing route            Routing table (virtual-router default)
    show running security-policy  Security rules in effect
    show session info             Session table summary
    show log traffic              Last traffic log entries
    test security-policy-match from <zone> to <zone> source <ip> destination <ip> protocol <6|17|1> [destination-port <n>]
    ping host <ip>
    request restart system
    clear | exit`;
  const PAN_HELP_CFG = `Configuration mode commands:
    show [<path>]                                       Candidate config in set format
    set deviceconfig system hostname <name>
    set network interface ethernet <if> layer3 ip <ip/len>
    set zone <name> network layer3 [ <if> ... ]
    set address <name> ip-netmask <cidr> | ip-range <a-b> | fqdn <host>
    set service <name> protocol tcp|udp port <ports>
    set network virtual-router default routing-table ip static-route <name> destination <cidr> nexthop ip-address <ip> interface <if> [metric <n>]
    set rulebase security rules <name> from <z> to <z> source <a> destination <a> service <s> action allow|deny [disabled yes|no]
    move rulebase security rules <name> top|bottom|before <r>|after <r>
    delete rulebase security rules <name> | address <name> | service <name> | zone <name>
    delete network virtual-router default routing-table ip static-route <name>
    commit | run <operational cmd> | exit`;
  function execPanCli(line) {
    const a = panTokens(line); if (!a.length) return '';
    const j = a.join(' ').toLowerCase(), c = S.cfg;
    if (j === 'clear') { $('#tout').textContent = ''; return ''; }
    if (cli.cfg) {
      if (j === 'help' || j === '?') return PAN_HELP_CFG;
      if (j === 'exit' || j === 'quit') { cli.cfg = false; return cli.dirty ? 'Exiting configuration mode\nWarning: there are uncommitted changes. They remain in the candidate config.' : 'Exiting configuration mode'; }
      if (a[0] === 'run') return execPanOp(a.slice(1), line.replace(/^\s*run\s+/, ''));
      if (j === 'commit') { if (!cli.dirty) return 'There are no changes to commit.'; cli.dirty = false; addLog('event', 'general', `Commit job by ${c.admin.user} succeeded`); save(); return `Commit job ${rnd(10, 999)} is in progress. Use Ctrl+C to return to command prompt\n${'.'.repeat(20)}55%${'.'.repeat(10)}98%.....100%\nConfiguration committed successfully`; }
      if (a[0] === 'show') { const d = panDump(), f = a.slice(1).join(' '); return f ? d.split('\n').filter(l => l.startsWith('set ' + f)).join('\n') || 'No matching configuration' : d; }
      const r = a[0] === 'set' ? panSet(a.slice(1)) : a[0] === 'delete' ? panDelete(a.slice(1)) : a[0] === 'move' ? panMove(a.slice(1)) : `Unknown command: ${a[0]}\nType '?' for help.`;
      if (r === null) { cli.dirty = true; save(); return ''; } return r;
    }
    return execPanOp(a, line);
  }
  function execPanOp(a, line) {
    const j = a.join(' ').toLowerCase(), c = S.cfg, m = MODELS[S.model];
    if (j === 'help' || j === '?') return PAN_HELP_OP;
    if (j === 'configure') { cli.cfg = true; return 'Entering configuration mode\n[edit]'; }
    if (j === 'exit' || j === 'quit') { authed = false; sessionStorage.removeItem('fwemu.auth'); render(); return ''; }
    if (j === 'show system info') { const mg = c.interfaces.find(i => i.name === 'mgmt') || {}; const up = Math.floor((Date.now() - S.boot) / 1000); return [`hostname: ${c.hostname}`, `ip-address: ${mg.ip}`, `netmask: ${mg.mask}`, `default-gateway: `, `time: ${new Date().toString().slice(0, 24)}`, `uptime: ${Math.floor(up / 86400)} days, ${Math.floor(up % 86400 / 3600)}:${String(Math.floor(up % 3600 / 60)).padStart(2, '0')}:${String(up % 60).padStart(2, '0')}`, `family: ${m.name.startsWith('PA-VM') ? 'vm' : m.name.replace(/\D/g, '').slice(0, 1) + '00'}`, `model: ${m.name}`, `serial: ${c.serial}`, `sw-version: 11.1.4-h7`, `app-version: 8912-9120`, `threat-version: 8912-9120`, `vm-license: ${m.cls === 'Virtual Machine' ? 'VM-50' : 'none'}`, `operational-mode: normal`, `multi-vsys: off`].join('\n'); }
    if (j === 'show system resources') { const f = S.flow; return `top - ${ts().slice(11)} up ${ago(S.boot)}\nTasks: 212 total,   1 running, 211 sleeping\n%Cpu(s): ${f.cpu.at(-1)}.0 us,  1.2 sy,  0.0 ni, ${100 - f.cpu.at(-1) - 1}.8 id\nMiB Mem : ${m.ram * 1024}.0 total, ${Math.round(m.ram * 1024 * (1 - f.mem.at(-1) / 100))}.0 free\nSessions active: ${f.ses.at(-1)}`; }
    if (j === 'show interface all') {
      const ifs = c.interfaces.filter(i => i.name !== 'mgmt');
      return [`total configured hardware interfaces: ${ifs.length}`, '', 'name                id    speed/duplex/state            mac address', '-'.repeat(80), ...ifs.map((i, k) => `${i.name.padEnd(20)}${String(16 + k).padEnd(6)}${(i.link && i.status === 'up' ? '1000/full/up' : 'ukn/ukn/down(autoneg)').padEnd(30)}00:1b:17:00:01:${(16 + k).toString(16).padStart(2, '0')}`), '', `total configured logical interfaces: ${ifs.filter(i => i.zone).length}`, '', 'name                id    vsys zone             forwarding               address', '-'.repeat(90), ...ifs.filter(i => i.zone).map((i, k) => `${i.name.padEnd(20)}${String(16 + k).padEnd(6)}1    ${i.zone.padEnd(17)}vr:default               ${cidrOf(i)}`)].join('\n');
    }
    if (j === 'show routing route') {
      const L = ['flags: A:active, ?:loose, C:connect, H:host, S:static, ~:internal, R:rip, O:ospf, B:bgp', '', 'VIRTUAL ROUTER: default (id 1)', '  ==========', 'destination         nexthop          metric flags  interface', '-'.repeat(70)];
      c.routes.forEach(r => { const d = c.interfaces.find(i => i.name === r.dev); L.push(`${r.dst.padEnd(20)}${(r.gw || '').padEnd(17)}${String(r.distance).padEnd(7)}${(r.status === 'enable' && d && d.link && d.status === 'up' ? 'A S' : '  S').padEnd(7)}${r.dev}`); });
      c.interfaces.filter(i => i.zone && i.link && i.status === 'up' && i.ip !== '0.0.0.0').forEach(i => { L.push(`${(n2ip(ip2n(i.ip) & ip2n(i.mask)) + '/' + maskPrefix(i.mask)).padEnd(20)}${i.ip.padEnd(17)}${'0'.padEnd(7)}${'A C'.padEnd(7)}${i.name}`); L.push(`${(i.ip + '/32').padEnd(20)}${'0.0.0.0'.padEnd(17)}${'0'.padEnd(7)}${'A H'.padEnd(7)}${i.name}`); });
      return L.join('\n') + `\ntotal routes shown: ${L.length - 6}`;
    }
    if (j === 'show running security-policy') return c.policies.filter(p => p.status === 'enable').map((p, i) => panRuleBlock(p, i + 1)).join('\n\n') || 'No security rules';
    if (j === 'show session info') return `Number of sessions supported:       ${m.sess}\nNumber of active sessions:          ${S.flow.ses.at(-1)}\nNumber of active TCP sessions:      ${Math.round(S.flow.ses.at(-1) * .7)}\nNumber of active UDP sessions:      ${Math.round(S.flow.ses.at(-1) * .25)}\nSession table utilization:          ${Math.max(1, Math.round(S.flow.ses.at(-1) / 100))}%`;
    if (j === 'show log traffic') return S.logs.filter(l => l.type === 'traffic').slice(0, 15).map(l => `${l.t}  ${String(l.action === 'accept' ? 'allow' : 'deny').padEnd(6)} ${String(l.policy).padEnd(20)} ${(l.srcintf || '') + '->' + (l.dstintf || '')}  ${l.msg}`).join('\n') || 'No logs';
    if (a[0] === 'test' && a[1] === 'security-policy-match') {
      const o = {}; for (let i = 2; i < a.length; i += 2) o[a[i]] = a[i + 1];
      if (!o.from || !o.to || !validIP(o.source || '') || !validIP(o.destination || '')) return 'Usage: test security-policy-match from <zone> to <zone> source <ip> destination <ip> protocol <6|17|1> [destination-port <n>]';
      const proto = { 6: 'tcp', 17: 'udp', 1: 'icmp' }[o.protocol || '6']; if (!proto) return 'protocol must be 6, 17 or 1';
      const p = matchPolicy(o.from, o.to, { src: o.source, dst: o.destination, proto, port: +(o['destination-port'] || 0) });
      if (p) return panRuleBlock(p, c.policies.indexOf(p) + 1);
      return o.from === o.to ? `"intrazone-default; index: ${c.policies.length + 1}" {\n        from ${o.from};\n        to ${o.to};\n        action allow;\n}` : `"interzone-default; index: ${c.policies.length + 2}" {\n        from any;\n        to any;\n        action deny;\n}`;
    }
    if (a[0] === 'ping' && a[1] === 'host') { const d = a[2]; if (!validIP(d || '')) return 'Usage: ping host <ip>'; const rt = routeLookup(d); if (!rt) return `PING ${d} (${d}) 56(84) bytes of data.\nFrom ${c.interfaces.find(i => i.name === 'mgmt').ip} icmp_seq=1 Destination Host Unreachable\n\n--- ${d} ping statistics ---\n4 packets transmitted, 0 received, 100% packet loss`; const own = c.interfaces.some(i => i.ip === d); return `PING ${d} (${d}) 56(84) bytes of data.\n` + [1, 2, 3, 4].map(i => `64 bytes from ${d}: icmp_seq=${i} ttl=${own ? 64 : 54} time=${own ? '0.05' : (8 + Math.random() * 20).toFixed(1)} ms`).join('\n') + `\n\n--- ${d} ping statistics ---\n4 packets transmitted, 4 received, 0% packet loss`; }
    if (j === 'request restart system') { authed = false; sessionStorage.removeItem('fwemu.auth'); S.boot = Date.now(); save(); doBoot(); return ''; }
    if (j.startsWith('set ') || j.startsWith('delete ')) return `Invalid syntax.\n(Configuration commands require 'configure' mode.)`;
    return `Unknown command: ${line.trim().split(/\s+/)[0]}\nType '?' for help.`;
  }
  function panSet(a) {
    const c = S.cfg, k = a.join(' ');
    if (k.startsWith('deviceconfig system hostname ')) { if (!/^[\w.-]{1,31}$/.test(a[3] || '')) return 'Invalid hostname'; c.hostname = a[3]; return null; }
    if (a[0] === 'network' && a[1] === 'interface' && a[2] === 'ethernet' && a[4] === 'layer3' && a[5] === 'ip') {
      const i = c.interfaces.find(x => x.name === a[3]); if (!i || i.name === 'mgmt') return `Invalid interface ${a[3]}`;
      const [ip, len] = (a[6] || '').split('/'); if (!validIP(ip) || !/^\d+$/.test(len || '') || +len > 32) return 'Invalid IP, expected a.b.c.d/len';
      Object.assign(i, { ip, mask: prefixMask(+len) }); return null;
    }
    if (a[0] === 'zone' && a[2] === 'network' && a[3] === 'layer3') {
      if (!/^[\w.-]{1,31}$/.test(a[1] || '')) return 'Invalid zone name';
      const [v] = panTake(a, 4), bad = v.find(n => !c.interfaces.some(i => i.name === n && n !== 'mgmt')); if (bad) return `Invalid interface ${bad}`;
      v.forEach(n => c.interfaces.find(i => i.name === n).zone = a[1]); return null;
    }
    if (a[0] === 'address' && a[1]) {
      if (a[1] === 'any') return "'any' is a reserved name"; const t = { 'ip-netmask': 'ipmask', 'ip-range': 'iprange', fqdn: 'fqdn' }[a[2]], v = a[3];
      if (!t || !v) return 'Usage: set address <name> ip-netmask|ip-range|fqdn <value>';
      if (t === 'ipmask' && !validCidr(v)) return 'Invalid ip-netmask'; if (t === 'iprange' && !(v.split('-').length === 2 && v.split('-').every(validIP))) return 'Invalid ip-range';
      const o = c.addresses.find(x => x.name === a[1]); if (o) Object.assign(o, { type: t, value: v }); else c.addresses.push({ name: a[1], type: t, value: v }); return null;
    }
    if (a[0] === 'service' && a[1] && a[2] === 'protocol') {
      const proto = a[3], port = a[4] === 'port' ? a[5] : ''; if (!['tcp', 'udp'].includes(proto) || !/^[\d,-]+$/.test(port || '')) return 'Usage: set service <name> protocol tcp|udp port <ports>';
      const o = c.services.find(x => x.name === a[1]); if (o && o.builtin) return `${a[1]} is predefined`; if (o) Object.assign(o, { proto, port }); else c.services.push({ name: a[1], proto, port }); return null;
    }
    if (k.startsWith('network virtual-router default routing-table ip static-route ')) {
      const name = a[6]; if (!name) return 'Route name required'; const o = {}; for (let i = 7; i < a.length; i++) { if (a[i] === 'nexthop' && a[i + 1] === 'ip-address') { o.gw = a[i + 2]; i += 2; } else { o[a[i]] = a[i + 1]; i++; } }
      let r = c.routes.find(x => x.name === name); const isNew = !r;
      if (isNew) r = { id: Math.max(0, ...c.routes.map(x => x.id)) + 1, name, dst: '', gw: '', dev: '', status: 'enable', distance: 10 };
      if (o.destination !== undefined) { if (!validCidr(o.destination) || !o.destination.includes('/')) return 'Invalid destination'; r.dst = o.destination; }
      if (o.gw !== undefined) { if (!validIP(o.gw)) return 'Invalid nexthop'; r.gw = o.gw; }
      if (o.interface !== undefined) { if (!c.interfaces.some(i => i.name === o.interface)) return 'Invalid interface'; r.dev = o.interface; }
      if (o.metric !== undefined) r.distance = +o.metric || 10;
      if (!r.dst || !r.gw || !r.dev) return 'Incomplete route: destination, nexthop ip-address and interface are required';
      if (isNew) c.routes.push(r); return null;
    }
    if (k.startsWith('rulebase security rules ')) {
      const name = a[3]; if (!name) return 'Rule name required';
      let p = c.policies.find(x => x.name === name); const isNew = !p;
      if (isNew) p = { id: Math.max(0, ...c.policies.map(x => x.id)) + 1, name, srcintf: ['any'], dstintf: ['any'], srcaddr: ['any'], dstaddr: ['any'], service: ['application-default'], action: 'accept', nat: false, status: 'enable', log: 'all', av: false, web: false, ips: false, ssl: 'no-decrypt', hits: 0, bytes: 0 };
      const map = { from: 'srcintf', to: 'dstintf', source: 'srcaddr', destination: 'dstaddr', service: 'service' }, zones = ['any', ...zoneList()];
      const upd = {};
      for (let i = 4; i < a.length;) {
        const key = a[i]; const [v, ni] = panTake(a, i + 1); i = ni; if (!v.length) return `Missing value for ${key}`;
        if (map[key]) {
          if ((key === 'from' || key === 'to') && v.some(z => !zones.includes(z))) return `Invalid zone. Known zones: ${zones.join(', ')}`;
          if ((key === 'source' || key === 'destination') && v.some(x => !c.addresses.some(ad => ad.name === x))) return `Unknown address object. Create it with: set address <name> ip-netmask <cidr>`;
          if (key === 'service' && v.some(x => !c.services.some(s => s.name === x))) return `Unknown service object`;
          upd[map[key]] = v;
        } else if (key === 'action') { if (!['allow', 'deny', 'drop'].includes(v[0])) return 'action must be allow, deny or drop'; upd.action = v[0] === 'allow' ? 'accept' : 'deny'; }
        else if (key === 'disabled') upd.status = v[0] === 'yes' ? 'disable' : 'enable';
        else if (key === 'application' || key === 'description' || key === 'tag') { /* accepted, not modelled */ }
        else return `Unknown rule attribute '${key}'`;
      }
      Object.assign(p, upd); if (isNew) c.policies.push(p); addLog('event', 'config', `Security rule ${name} ${isNew ? 'created' : 'modified'} via CLI`); return null;
    }
    return `Invalid syntax.\nType '?' for help.`;
  }
  function panDelete(a) {
    const c = S.cfg, k = a.join(' ');
    const del = (arr, pred, what) => { const i = arr.findIndex(pred); if (i < 0) return `${what} not found`; arr.splice(i, 1); return null; };
    if (k.startsWith('rulebase security rules ')) return del(c.policies, p => p.name === a[3], 'Rule');
    if (a[0] === 'address') { if (c.policies.some(p => p.srcaddr.includes(a[1]) || p.dstaddr.includes(a[1]))) return `${a[1]} is referenced by a security rule`; if (a[1] === 'any') return 'Cannot delete predefined object'; return del(c.addresses, x => x.name === a[1], 'Address'); }
    if (a[0] === 'service') { const s = c.services.find(x => x.name === a[1]); if (s && s.builtin) return 'Cannot delete predefined service'; if (c.policies.some(p => p.service.includes(a[1]))) return `${a[1]} is referenced by a security rule`; return del(c.services, x => x.name === a[1], 'Service'); }
    if (a[0] === 'zone') { if (!zoneList().includes(a[1])) return 'Zone not found'; if (c.policies.some(p => p.srcintf.includes(a[1]) || p.dstintf.includes(a[1]))) return `${a[1]} is referenced by a security rule`; c.interfaces.forEach(i => { if (i.zone === a[1]) i.zone = ''; }); return null; }
    if (k.startsWith('network virtual-router default routing-table ip static-route ')) return del(c.routes, r => (r.name || 'route' + r.id) === a[6], 'Route');
    return `Invalid syntax.\nType '?' for help.`;
  }
  function panMove(a) {
    if (a.slice(0, 3).join(' ') !== 'rulebase security rules') return 'Usage: move rulebase security rules <name> top|bottom|before <r>|after <r>';
    const P = S.cfg.policies, i = P.findIndex(p => p.name === a[3]); if (i < 0) return 'Rule not found';
    const [r] = P.splice(i, 1), w = a[4];
    if (w === 'top') P.unshift(r); else if (w === 'bottom') P.push(r);
    else if (w === 'before' || w === 'after') { const t = P.findIndex(p => p.name === a[5]); if (t < 0) { P.splice(i, 0, r); return 'Target rule not found'; } P.splice(w === 'before' ? t : t + 1, 0, r); }
    else { P.splice(i, 0, r); return 'Specify top, bottom, before <rule> or after <rule>'; }
    return null;
  }

  registerVendor('pan', Object.assign({ label: 'Palo Alto Networks', fw: 'PAN-OS 11.1.4-h7 (emulated)', zones: true, allow: 'allow', polTitle: 'Security Policy', from: 'From zone', to: 'To zone', inIf: 'Source zone', outIf: 'Destination zone', nat: 'Source NAT (dynamic-ip-and-port)', av: 'Antivirus profile', web: 'URL filtering profile', ips: 'Vulnerability protection profile', ssl: 'Decryption', sslOpts: ['no-decrypt', 'ssl-forward-proxy', 'ssl-inbound-inspection'], logOpts: ['all', 'disable'], routes: 'Virtual Router', users: 'Local Users', settings: 'Device Setup', mode: 'vsys1 · Layer 3', short: n => n.replace('ethernet', 'e') }, {
    anyAddr: 'any', anySvc: 'application-default', builtinSvc: [], namedRules: true, namedRoutes: true, idCol: '#', ruleWord: 'rules', secCol: 'Profiles', secTags: ['AV', 'URL', 'Vuln'],
    logsTitle: 'Monitor · Logs', ipsLabel: 'Threat Prev.', addRoute: 'Add static route',
    intrazone: { ref: 'intrazone-default', reason: 'intrazone-default (allow)' }, defaultDeny: { ref: 'interzone-default', reason: 'interzone-default (deny)' },
    implicitRows: () => [`<tr><td>-</td><td>intrazone-default</td><td>any</td><td>(same zone)</td><td>any</td><td>any</td><td>any</td><td><span class="tag ok">ALLOW</span></td><td colspan="5" class="muted">Predefined · always after your rules</td></tr>`, `<tr><td>-</td><td>interzone-default</td><td>any</td><td>any</td><td>any</td><td>any</td><td>any</td><td><span class="tag bad">DENY</span></td><td colspan="5" class="muted">Predefined · always last</td></tr>`],
    models: MODELS_PAN, defaultConfig: defaultPanConfig, nav: NAV_PAN, titles: { routes: 'Virtual Router · default', policies: 'Security Policy Rules', tester: 'Security Policy Match', zones: 'Zones', vpn: 'IPSec Tunnels', users: 'Local Users', settings: 'Device Setup', logs: 'Monitor' },
    bootLines: m => ['Booting emulated platform ' + m.name, 'Loading PAN-OS kernel ........ OK', 'Starting management plane .... OK', 'Initializing dataplane (' + m.ports.length + ' ports) OK', 'Starting mgmtsrvr / devsrvr .. OK', 'Loading running-config ....... OK', 'Starting routed / ikemgr ..... OK', 'Auto-commit .................. OK', 'PAN-OS is ready.', 'Login with admin / admin'],
    cli: {
      prompt: () => `${S.cfg.admin.user}@${S.cfg.hostname}${cli.cfg ? '#' : '>'} `,
      exec: execPanCli,
      banner: () => `Last login: ${ts()} from 192.168.0.10\n\nNumber of failed attempts since last successful login: 0\n\n${MODELS[S.model].name} · ${V().fw}\nType 'help' or '?' for a command list.\n\n`,
      reset() { cli.cfg = false; cli.dirty = false; },
    },
  }));
})();
