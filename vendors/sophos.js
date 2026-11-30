'use strict';
/* Sophos Firewall (SFOS-style) vendor module for FW Emulator Lab.
   Unofficial training emulator - not affiliated with Sophos. Specs are approximate.
   Zone-based with SFOS defaults: Port1 = LAN (172.16.16.16/24), Port2 = WAN, Port3 = DMZ.
   Like the real product, firewall rules are configured in the web admin; the console is the
   SFOS menu (Device Console + Advanced Shell) for diagnostics. */
(() => {
  const MODELS_SFOS = {
    'XGS 87': { name: 'Sophos XGS 87', cls: 'Desktop', ports: seq('Port', 1, 5), wan: ['Port2'], lan: 'Port1', dmz: 'Port3', fw: '3.8 Gbps', ips: '1.1 Gbps', vpn: '3.0 Gbps', sess: '1.3 M', cpu: 4, ram: 4 },
    'XGS 116': { name: 'Sophos XGS 116', cls: 'Desktop', ports: seq('Port', 1, 9), wan: ['Port2'], lan: 'Port1', dmz: 'Port3', fw: '7.7 Gbps', ips: '2.0 Gbps', vpn: '4.7 Gbps', sess: '3.3 M', cpu: 4, ram: 8 },
    'XGS 136': { name: 'Sophos XGS 136', cls: 'Desktop', ports: seq('Port', 1, 12), wan: ['Port2'], lan: 'Port1', dmz: 'Port3', fw: '11.5 Gbps', ips: '3.2 Gbps', vpn: '6.4 Gbps', sess: '6.6 M', cpu: 4, ram: 8 },
    'XGS 2100': { name: 'Sophos XGS 2100', cls: '1U Branch', ports: ['MGMT', ...seq('Port', 1, 10)], wan: ['Port2'], lan: 'Port1', dmz: 'Port3', fw: '30 Gbps', ips: '6.5 Gbps', vpn: '15 Gbps', sess: '7 M', cpu: 6, ram: 8 },
    'XGS 4300': { name: 'Sophos XGS 4300', cls: '1U Enterprise', ports: ['MGMT', ...seq('Port', 1, 16)], wan: ['Port2'], lan: 'Port1', dmz: 'Port3', fw: '75 Gbps', ips: '17 Gbps', vpn: '50 Gbps', sess: '13 M', cpu: 12, ram: 32 },
    'SFV': { name: 'Sophos Firewall Virtual', cls: 'Virtual Machine', ports: ['PortA', 'PortB', 'PortC', 'PortD'], wan: ['PortB'], lan: 'PortA', dmz: 'PortC', fw: 'License dependent', ips: 'License dependent', vpn: 'License dependent', sess: 'RAM dependent', cpu: 2, ram: 4 },
  };

  function defaultSfosConfig(id) {
    const m = MODELS[id];
    const ifaces = m.ports.map(p => ({ name: p, alias: '', zone: '', ip: '0.0.0.0', mask: '0.0.0.0', role: 'undefined', status: 'up', link: false, access: [], speed: 'auto', rx: 0, tx: 0 }));
    const set = (n, o) => Object.assign(ifaces.find(i => i.name === n) || {}, o);
    set('MGMT', { role: 'mgmt', ip: '192.168.0.1', mask: '255.255.255.0', link: true, access: ['ping', 'https', 'ssh'], alias: 'Management' });
    set(m.lan, { role: 'lan', zone: 'LAN', ip: '172.16.16.16', mask: '255.255.255.0', link: true, access: ['ping', 'https', 'ssh'], alias: 'LAN' });
    set(m.wan[0], { role: 'wan', zone: 'WAN', ip: '203.0.113.2', mask: '255.255.255.252', link: true, access: ['ping'], alias: 'ISP-1' });
    set(m.dmz, { role: 'dmz', zone: 'DMZ', ip: '10.10.10.1', mask: '255.255.255.0', link: true, access: ['ping'], alias: 'DMZ' });
    return {
      hostname: id.replace(/\s/g, ''), serial: 'X' + String(rnd(1e14, 9e14)).slice(0, 14), timezone: 'Asia/Qatar', dns1: '1.1.1.1', dns2: '8.8.8.8', idle: 10, admin: { user: 'admin', pass: 'admin' },
      interfaces: ifaces,
      addresses: [
        { name: 'Any', type: 'ipmask', value: '0.0.0.0/0' },
        { name: 'LAN-subnet', type: 'ipmask', value: '172.16.16.0/24' },
        { name: 'DMZ-subnet', type: 'ipmask', value: '10.10.10.0/24' },
        { name: 'Web-Server', type: 'ipmask', value: '10.10.10.10/32' },
        { name: 'google-dns', type: 'fqdn', value: 'dns.google' },
      ],
      services: [
        { name: 'Any', proto: 'any', port: '', builtin: true }, { name: 'Ping', proto: 'icmp', port: '', builtin: true },
        { name: 'HTTP', proto: 'tcp', port: '80' }, { name: 'HTTPS', proto: 'tcp', port: '443' }, { name: 'SSH', proto: 'tcp', port: '22' },
        { name: 'DNS', proto: 'udp', port: '53' }, { name: 'RDP', proto: 'tcp', port: '3389' }, { name: 'NTP', proto: 'udp', port: '123' },
      ],
      routes: [{ id: 1, dst: '0.0.0.0/0', gw: '203.0.113.1', dev: m.wan[0], status: 'enable', distance: 1 }],
      policies: [
        { id: 1, name: 'Default LAN to WAN', srcintf: ['LAN'], dstintf: ['WAN'], srcaddr: ['LAN-subnet'], dstaddr: ['Any'], service: ['Any'], action: 'accept', nat: true, status: 'enable', log: 'all', av: true, web: true, ips: true, ssl: 'do-not-decrypt', hits: 0, bytes: 0 },
        { id: 2, name: 'WAN to DMZ web', srcintf: ['WAN'], dstintf: ['DMZ'], srcaddr: ['Any'], dstaddr: ['Web-Server'], service: ['HTTP', 'HTTPS'], action: 'accept', nat: false, status: 'enable', log: 'all', av: false, web: false, ips: true, ssl: 'do-not-decrypt', hits: 0, bytes: 0 },
      ],
      vpn: [{ name: 'HQ-to-Branch', remote: '198.51.100.50', local: m.wan[0], psk: 'changeme', subnet: '172.20.0.0/16', status: 'down' }],
      users: [{ name: 'jsmith', group: 'Open Group', status: 'enable' }, { name: 'alee', group: 'Open Group', status: 'enable' }],
    };
  }

  const NAV_SFOS = [
    ['Monitor & analyze', [['dashboard', '◧', 'Control center'], ['logs', '▤', 'Log viewer'], ['tester', '⌖', 'Policy test']]],
    ['Protect', [['policies', '☰', 'Rules and policies']]],
    ['Configure', [['vpn', '⚿', 'Site-to-site VPN'], ['interfaces', '⇄', 'Network'], ['zones', '▣', 'Zones'], ['routes', '⤳', 'Routing'], ['users', '☺', 'Authentication']]],
    ['System', [['addresses', '◎', 'Hosts and services'], ['services', '⚙', 'Services'], ['settings', '⚒', 'Administration'], ['cli', '>_', 'Console']]],
  ];

  // ---------- SFOS-style console: main menu -> Device Console / Advanced Shell ----------
  const MENU = `Sophos Firewall
================
Main Menu

    1.  Network Configuration
    2.  System Configuration
    3.  Route Configuration
    4.  Device Console
    5.  Device Management (Advanced Shell)
    6.  VPN Management
    7.  Shutdown/Reboot Device
    0.  Exit
`;
  const CONSOLE_HELP = `Device Console commands:
  system diagnostics show version-info
  system diagnostics show cpu | memory
  system diagnostics utilities route lookup <ip>
  show date
  show firewall-rules                  (read-only; edit rules in the web admin)
  drop-packet-capture                  recent dropped packets
  ping <ip> | traceroute <ip>
  exit                                 back to the main menu`;
  const SHELL_HELP = `Advanced Shell (emulated subset):
  ifconfig | ip route | conntrack -C | uptime | hostname | ping <ip> | exit`;
  const ver = () => V().fw.replace(' (emulated)', '');
  const ruleOut = p => `#${S.cfg.policies.indexOf(p) + 1} ${p.name}  [${p.status === 'enable' ? 'on' : 'off'}]\n    ${p.srcintf.join(',')} -> ${p.dstintf.join(',')}  src ${p.srcaddr.join(',')}  dst ${p.dstaddr.join(',')}  svc ${p.service.join(',')}  ${p.action === 'accept' ? 'ACCEPT' : 'DROP'}${p.nat ? '  MASQ' : ''}`;
  function pingOut(d, n = 4) {
    if (!validIP(d || '')) return 'ping: usage: ping <ip>';
    const rt = routeLookup(d); if (!rt) return `PING ${d} (${d}): 56 data bytes\nping: sendto: Network is unreachable`;
    const own = S.cfg.interfaces.some(i => i.ip === d);
    return `PING ${d} (${d}): 56 data bytes\n` + Array.from({ length: n }, (_, i) => `64 bytes from ${d}: seq=${i} ttl=${own ? 64 : 56} time=${own ? '0.071' : (8 + Math.random() * 20).toFixed(3)} ms`).join('\n') + `\n\n--- ${d} ping statistics ---\n${n} packets transmitted, ${n} packets received, 0% packet loss`;
  }
  function mainMenu(c) {
    const cfg = S.cfg;
    switch (c) {
      case '1': return 'Network Configuration\n\n' + cfg.interfaces.map(i => `  ${i.name.padEnd(8)} ${(i.zone || (i.name === 'MGMT' ? 'MGMT' : '-')).padEnd(6)} ${cidrOf(i).padEnd(20)} ${i.link && i.status === 'up' ? 'Connected' : 'Disconnected'}`).join('\n') + '\n\n(Change interface IPs in the web admin: Configure > Network)\n\n' + MENU;
      case '2': return `System Configuration\n\n  Hostname   : ${cfg.hostname}\n  Serial     : ${cfg.serial}\n  Firmware   : ${ver()}\n  Timezone   : ${cfg.timezone}\n  DNS        : ${cfg.dns1}, ${cfg.dns2}\n\n` + MENU;
      case '3': return 'Route Configuration\n\n' + cfg.routes.map(r => `  ${r.dst.padEnd(18)} via ${String(r.gw).padEnd(16)} dev ${r.dev}  distance ${r.distance}  ${r.status === 'enable' ? 'enabled' : 'disabled'}`).join('\n') + '\n\n' + MENU;
      case '4': cli.menu = 'console'; return 'Sophos Firewall Device Console. Type "?" for help.';
      case '5': cli.menu = 'shell'; return `Sophos Firewall Advanced Shell (emulated)\nType "help" for available commands.`;
      case '6': return 'VPN Management\n\n' + cfg.vpn.map(v => `  ${v.name.padEnd(16)} ${v.remote.padEnd(16)} ${v.subnet.padEnd(18)} ${v.status}`).join('\n') + '\n\n' + MENU;
      case '7': authed = false; sessionStorage.removeItem('fwemu.auth'); S.boot = Date.now(); save(); doBoot(); return '';
      case '0': authed = false; sessionStorage.removeItem('fwemu.auth'); render(); return '';
      case '': return '';
      default: return 'Invalid menu number. Select 0-7.\n\n' + MENU;
    }
  }
  function deviceConsole(line) {
    const a = tokenize(line), j = a.join(' ').toLowerCase(), cfg = S.cfg, f = S.flow, m = MODELS[S.model];
    if (!a.length) return '';
    if (j === '?' || j === 'help') return CONSOLE_HELP;
    if (j === 'exit' || j === 'quit') { cli.menu = 'main'; return MENU; }
    if (j === 'system diagnostics show version-info') return `Firmware Version   ${ver()}\nModel              ${m.name}\nSerial Number      ${cfg.serial}\nHot Fix version    N/A\nUptime             ${ago(S.boot)}`;
    if (j === 'system diagnostics show cpu') return `CPU usage\n  user    ${f.cpu.at(-1)}%\n  system  2%\n  idle    ${Math.max(0, 98 - f.cpu.at(-1))}%`;
    if (j === 'system diagnostics show memory') return `Memory: ${m.ram * 1024} MB total, ${Math.round(m.ram * 1024 * f.mem.at(-1) / 100)} MB used (${f.mem.at(-1)}%)`;
    if (j.startsWith('system diagnostics utilities route lookup')) { const d = a[5]; if (!validIP(d || '')) return 'Usage: system diagnostics utilities route lookup <ip>'; const r = routeLookup(d); return r ? `${d} via ${r.gw || 'directly connected'} dev ${r.dev} (${r.type})` : `${d}: no route to host`; }
    if (j === 'show date') return new Date().toString();
    if (j === 'show firewall-rules') return cfg.policies.map(ruleOut).join('\n') + '\n#0 Default drop  [on]\n    any -> any  DROP';
    if (j === 'drop-packet-capture') return S.logs.filter(l => l.type === 'traffic' && l.action === 'deny').slice(0, 15).map(l => `${l.t} ${l.srcintf || '-'} -> ${l.dstintf || '-'}  ${l.msg}  fw_rule=${l.policy} reason=firewall`).join('\n') || 'No dropped packets captured yet. (Use Log viewer > Generate traffic)';
    if (a[0] === 'ping') return pingOut(a[1]);
    if (a[0] === 'traceroute') { const d = a[1]; if (!validIP(d || '')) return 'Usage: traceroute <ip>'; const r = routeLookup(d); if (!r) return 'traceroute: network unreachable'; return `traceroute to ${d}, 30 hops max\n 1  ${r.gw || d}  ${(1 + Math.random()).toFixed(3)} ms\n` + (r.gw ? ` 2  ${d}  ${(9 + Math.random() * 15).toFixed(3)} ms` : ''); }
    return `Invalid command: ${a[0]}\nType "?" for help.`;
  }
  function advShell(line) {
    const a = tokenize(line), j = a.join(' '), cfg = S.cfg;
    if (!a.length) return '';
    if (j === 'help') return SHELL_HELP;
    if (j === 'exit' || j === 'logout') { cli.menu = 'main'; return MENU; }
    if (j === 'ifconfig') return cfg.interfaces.filter(i => i.ip !== '0.0.0.0').map(i => `${i.name.padEnd(10)}Link encap:Ethernet\n          inet addr:${i.ip}  Mask:${i.mask}\n          ${i.link && i.status === 'up' ? 'UP BROADCAST RUNNING' : 'BROADCAST'} MULTICAST  MTU:1500\n          RX bytes:${i.rx}  TX bytes:${i.tx}`).join('\n\n');
    if (j === 'ip route') return [...cfg.routes.filter(r => r.status === 'enable').map(r => `${r.dst === '0.0.0.0/0' ? 'default' : r.dst} via ${r.gw} dev ${r.dev} metric ${r.distance}`), ...cfg.interfaces.filter(i => i.link && i.ip !== '0.0.0.0').map(i => `${n2ip(ip2n(i.ip) & ip2n(i.mask))}/${maskPrefix(i.mask)} dev ${i.name} proto kernel scope link src ${i.ip}`)].join('\n');
    if (j === 'conntrack -C') return String(S.flow.ses.at(-1));
    if (j === 'uptime') return ` ${ts().slice(11)} up ${ago(S.boot)},  load average: ${(S.flow.cpu.at(-1) / 25).toFixed(2)}, 0.42, 0.37`;
    if (j === 'hostname') return cfg.hostname;
    if (a[0] === 'ping') return pingOut(a[a.length - 1]);
    return `-sh: ${a[0]}: command not found`;
  }

  registerVendor('sfos', {
    label: 'Sophos Firewall', fw: 'SFOS 21.0.1 MR-1-Build 272 (emulated)', zones: true, allow: 'accept', deny: 'drop',
    polTitle: 'Firewall rules', from: 'Source zones', to: 'Destination zones', inIf: 'Source zones', outIf: 'Destination zones',
    nat: 'Linked NAT rule (MASQ)', av: 'Scan for malware', web: 'Web policy', ips: 'Intrusion prevention (IPS)', ssl: 'TLS inspection',
    sslOpts: ['do-not-decrypt', 'decrypt'], logOpts: ['all', 'disable'], users: 'Authentication', settings: 'Administration',
    mode: 'Gateway mode', short: n => n.replace('Port', 'P'), ipsLabel: 'Threat Prot.',
    anyAddr: 'Any', anySvc: 'Any', builtinSvc: [], namedRules: true, namedRoutes: false, idCol: '#', ruleWord: 'rules', newRule: 'Add firewall rule',
    secCol: 'Protection', secTags: ['AV', 'Web', 'IPS'], logsTitle: 'Log viewer', addRoute: 'Add',
    intrazone: null, defaultDeny: { ref: 0, reason: 'default drop (firewall rule ID 0)' },
    implicitRows: () => [`<tr><td>0</td><td>Default drop</td><td>Any</td><td>Any</td><td>Any</td><td>Any</td><td>Any</td><td><span class="tag bad">DROP</span></td><td colspan="5" class="muted">Always last · traffic within a zone also needs a rule</td></tr>`],
    models: MODELS_SFOS, defaultConfig: defaultSfosConfig, nav: NAV_SFOS,
    titles: { dashboard: 'Control center', policies: 'Rules and policies', tester: 'Policy test', routes: 'Routing · Static routes', interfaces: 'Network · Interfaces', vpn: 'Site-to-site VPN · IPsec', users: 'Authentication · Users', settings: 'Administration', logs: 'Log viewer', addresses: 'Hosts and services · IP host', services: 'Hosts and services · Services', cli: 'Console' },
    bootLines: m => ['Booting emulated platform ' + m.name, 'Loading SFOS kernel .......... OK', 'Mounting configuration DB ... OK', 'Initializing ' + m.ports.length + ' ports .......... OK', 'Starting garner / csc ........ OK', 'Starting IPS / AV engines .... OK', 'Starting web admin console .. OK', 'Sophos Firewall is ready.', 'Login with admin / admin'],
    cli: {
      prompt: () => cli.menu === 'console' ? 'console> ' : cli.menu === 'shell' ? `${S.cfg.hostname}_SFOS ${ver().split(' ')[1]} # ` : 'Select Menu Number [0-7]: ',
      exec: line => line.trim() === 'clear' ? ($('#tout').textContent = '', '') : cli.menu === 'console' ? deviceConsole(line) : cli.menu === 'shell' ? advShell(line) : mainMenu(line.trim()),
      banner: () => `${MODELS[S.model].name} · ${V().fw}\n\n${MENU}`,
      reset() { cli.menu = 'main'; },
    },
  });
})();
