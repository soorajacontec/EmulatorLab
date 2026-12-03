'use strict';
/* pfSense (Netgate) vendor module for FW Emulator Lab.
   Unofficial training emulator - not affiliated with Netgate. Specs are approximate.
   Rules are evaluated on the interface where traffic ENTERS (WAN / LAN / OPTn tabs);
   first match wins, otherwise "Default deny rule IPv4". LAN ships with "Default allow LAN to any". */
(() => {
  const MODELS_PF = {
    'NG-2100': { name: 'Netgate 2100', cls: 'Desktop', ports: ['mvneta0', 'mvneta1', 'mvneta2'], wan: ['mvneta0'], lan: 'mvneta1', dmz: 'mvneta2', fw: '0.9 Gbps', ips: '150 Mbps', vpn: '250 Mbps', sess: '1 M', cpu: 2, ram: 4 },
    'NG-4200': { name: 'Netgate 4200', cls: 'Desktop', ports: seq('igc', 0, 3), wan: ['igc0'], lan: 'igc1', dmz: 'igc2', fw: '2.3 Gbps', ips: '500 Mbps', vpn: '1 Gbps', sess: '2 M', cpu: 4, ram: 8 },
    'NG-6100': { name: 'Netgate 6100', cls: '1U Branch', ports: [...seq('ix', 0, 3), ...seq('igc', 0, 3)], wan: ['igc0'], lan: 'igc1', dmz: 'igc2', fw: '9 Gbps', ips: '1.5 Gbps', vpn: '2.5 Gbps', sess: '4 M', cpu: 8, ram: 8 },
    'NG-8200': { name: 'Netgate 8200', cls: '1U Enterprise', ports: [...seq('ix', 0, 3), ...seq('igc', 0, 3)], wan: ['igc0'], lan: 'igc1', dmz: 'igc2', fw: '18 Gbps', ips: '3 Gbps', vpn: '5 Gbps', sess: '8 M', cpu: 8, ram: 16 },
    'NG-1100': { name: 'Netgate 1100', cls: 'Desktop', ports: ['mvneta0', 'mvneta1', 'mvneta2'], wan: ['mvneta0'], lan: 'mvneta1', dmz: 'mvneta2', fw: '0.9 Gbps', ips: '100 Mbps', vpn: '200 Mbps', sess: '500 K', cpu: 2, ram: 1 },
    'NG-2100MAX': { name: 'Netgate 2100 MAX', cls: 'Desktop', ports: ['mvneta0', 'mvneta1', 'mvneta2', 'mvneta3', 'mvneta4'], wan: ['mvneta0'], lan: 'mvneta1', dmz: 'mvneta2', fw: '0.9 Gbps', ips: '150 Mbps', vpn: '250 Mbps', sess: '1 M', cpu: 2, ram: 4 },
    'NG-5200': { name: 'Netgate 5200', cls: 'Desktop', ports: [...seq('igc', 0, 3), 'igb0'], wan: ['igc0'], lan: 'igc1', dmz: 'igc2', fw: '5 Gbps', ips: '1 Gbps', vpn: '2 Gbps', sess: '3 M', cpu: 4, ram: 8 },
    'NG-6100MAX': { name: 'Netgate 6100 MAX', cls: 'Desktop', ports: [...seq('ix', 0, 1), ...seq('igc', 0, 3), ...seq('igb', 0, 1)], wan: ['igc0'], lan: 'igc1', dmz: 'igc2', fw: '9 Gbps', ips: '1.5 Gbps', vpn: '2.5 Gbps', sess: '4 M', cpu: 8, ram: 16 },
    'NG-8300BASE': { name: 'Netgate 8300 BASE', cls: '1U Enterprise', ports: [...seq('ix', 0, 3), ...seq('igc', 0, 3)], wan: ['igc0'], lan: 'igc1', dmz: 'igc2', fw: '28 Gbps', ips: '5 Gbps', vpn: '8 Gbps', sess: '12 M', cpu: 16, ram: 32 },
    'NG-8300MAX': { name: 'Netgate 8300 MAX', cls: '1U Enterprise', ports: [...seq('ice', 0, 3), ...seq('ix', 0, 3), ...seq('igc', 0, 3)], wan: ['igc0'], lan: 'igc1', dmz: 'igc2', fw: '45 Gbps', ips: '8 Gbps', vpn: '12 Gbps', sess: '20 M', cpu: 24, ram: 64 },
    'PF-AWS': { name: 'pfSense Plus (AWS)', cls: 'Cloud', ports: seq('ena', 0, 2), wan: ['ena0'], lan: 'ena1', dmz: 'ena2', fw: 'Instance dependent', ips: 'Instance dependent', vpn: 'Instance dependent', sess: 'RAM dependent', cpu: 4, ram: 8 },
    'PF-AZURE': { name: 'pfSense Plus (Azure)', cls: 'Cloud', ports: seq('hn', 0, 2), wan: ['hn0'], lan: 'hn1', dmz: 'hn2', fw: 'Instance dependent', ips: 'Instance dependent', vpn: 'Instance dependent', sess: 'RAM dependent', cpu: 4, ram: 8 },
    'PF-PLUS': { name: 'pfSense Plus (x86-64 / hypervisor)', cls: 'Software', ports: seq('igb', 0, 3), wan: ['igb0'], lan: 'igb1', dmz: 'igb2', fw: 'Hardware dependent', ips: 'Hardware dependent', vpn: 'Hardware dependent', sess: 'RAM dependent', cpu: 4, ram: 8 },
    'NG-SG1000': { name: 'Netgate SG-1000', cls: 'Legacy Desktop', ports: ['cpsw0', 'cpsw1', 'cpsw2'], wan: ['cpsw0'], lan: 'cpsw1', dmz: 'cpsw2', fw: '0.1 Gbps', ips: '40 Mbps', vpn: '30 Mbps', sess: '100 K', cpu: 1, ram: 0.5 },
    'NG-SG1100': { name: 'Netgate SG-1100', cls: 'Legacy Desktop', ports: ['mvneta0', 'mvneta1', 'mvneta2'], wan: ['mvneta0'], lan: 'mvneta1', dmz: 'mvneta2', fw: '0.9 Gbps', ips: '100 Mbps', vpn: '200 Mbps', sess: '500 K', cpu: 2, ram: 1 },
    'NG-SG2100': { name: 'Netgate SG-2100', cls: 'Legacy Desktop', ports: ['mvneta0', 'mvneta1', 'mvneta2'], wan: ['mvneta0'], lan: 'mvneta1', dmz: 'mvneta2', fw: '0.9 Gbps', ips: '150 Mbps', vpn: '250 Mbps', sess: '1 M', cpu: 2, ram: 4 },
    'NG-SG3100': { name: 'Netgate SG-3100', cls: 'Legacy Desktop', ports: ['mvneta0', 'mvneta1', 'mvneta2', 'mvneta3'], wan: ['mvneta0'], lan: 'mvneta1', dmz: 'mvneta2', fw: '2 Gbps', ips: '250 Mbps', vpn: '500 Mbps', sess: '1 M', cpu: 2, ram: 2 },
    'NG-4100': { name: 'Netgate 4100', cls: 'Legacy Desktop', ports: seq('igb', 0, 3), wan: ['igb0'], lan: 'igb1', dmz: 'igb2', fw: '3.5 Gbps', ips: '500 Mbps', vpn: '1 Gbps', sess: '2 M', cpu: 4, ram: 8 },
    'NG-SG5100': { name: 'Netgate SG-5100', cls: 'Legacy Desktop', ports: seq('igb', 0, 3), wan: ['igb0'], lan: 'igb1', dmz: 'igb2', fw: '6 Gbps', ips: '1 Gbps', vpn: '1.5 Gbps', sess: '3 M', cpu: 4, ram: 8 },
    'NG-XG7100DT': { name: 'Netgate XG-7100 DT', cls: 'Legacy Desktop', ports: [...seq('ix', 0, 1), ...seq('igb', 0, 3)], wan: ['igb0'], lan: 'igb1', dmz: 'igb2', fw: '6 Gbps', ips: '1.5 Gbps', vpn: '2 Gbps', sess: '4 M', cpu: 8, ram: 8 },
    'NG-XG7100U': { name: 'Netgate XG-7100 1U', cls: 'Legacy 1U', ports: [...seq('ix', 0, 1), ...seq('igb', 0, 7)], wan: ['igb0'], lan: 'igb1', dmz: 'igb2', fw: '7 Gbps', ips: '2 Gbps', vpn: '2.5 Gbps', sess: '4 M', cpu: 8, ram: 8 },
    'NG-XG1537': { name: 'Netgate XG-1537 1U', cls: 'Legacy 1U', ports: [...seq('ix', 0, 3), ...seq('igb', 0, 3)], wan: ['igb0'], lan: 'igb1', dmz: 'igb2', fw: '10 Gbps', ips: '2 Gbps', vpn: '3 Gbps', sess: '5 M', cpu: 8, ram: 16 },
    'NG-XG1541': { name: 'Netgate XG-1541 1U', cls: 'Legacy 1U', ports: [...seq('ix', 0, 3), ...seq('igb', 0, 3)], wan: ['igb0'], lan: 'igb1', dmz: 'igb2', fw: '12 Gbps', ips: '2.5 Gbps', vpn: '4 Gbps', sess: '6 M', cpu: 16, ram: 32 },
    'PF-VM': { name: 'pfSense CE (VM)', cls: 'Virtual Machine', ports: seq('vtnet', 0, 3), wan: ['vtnet0'], lan: 'vtnet1', dmz: 'vtnet2', fw: 'Host dependent', ips: 'Host dependent', vpn: 'Host dependent', sess: 'RAM dependent', cpu: 2, ram: 4 },
  };

  function defaultPfConfig(id) {
    const m = MODELS[id];
    const ifaces = m.ports.map(p => ({ name: p, alias: '', zone: '', ip: '0.0.0.0', mask: '0.0.0.0', role: 'undefined', status: 'up', link: false, access: [], speed: 'autoselect', rx: 0, tx: 0 }));
    const set = (n, o) => Object.assign(ifaces.find(i => i.name === n) || {}, o);
    set(m.wan[0], { role: 'wan', zone: 'WAN', ip: '203.0.113.2', mask: '255.255.255.252', link: true, access: [], alias: 'WAN' });
    set(m.lan, { role: 'lan', zone: 'LAN', ip: '192.168.1.1', mask: '255.255.255.0', link: true, access: ['ping', 'https', 'ssh'], alias: 'LAN' });
    set(m.dmz, { role: 'dmz', zone: 'OPT1', ip: '10.10.10.1', mask: '255.255.255.0', link: true, access: ['ping'], alias: 'DMZ' });
    const pol = (id, name, intf, src, dst, svc, action, nat = false) => ({ id, name, srcintf: [intf], dstintf: ['any'], srcaddr: [src], dstaddr: [dst], service: svc, action, nat, status: 'enable', log: 'all', av: false, web: false, ips: false, ssl: 'none', hits: 0, bytes: 0 });
    return {
      hostname: 'pfSense', serial: id === 'PF-VM' ? 'N/A' : String(rnd(1e9, 9e9)) + String(rnd(100, 999)), timezone: 'Asia/Qatar', dns1: '1.1.1.1', dns2: '8.8.8.8', idle: 240, admin: { user: 'admin', pass: 'pfsense' },
      interfaces: ifaces,
      addresses: [
        { name: 'any', type: 'ipmask', value: '0.0.0.0/0' },
        { name: 'LAN net', type: 'ipmask', value: '192.168.1.0/24' },
        { name: 'OPT1 net', type: 'ipmask', value: '10.10.10.0/24' },
        { name: 'WebServer', type: 'ipmask', value: '10.10.10.10/32' },
        { name: 'google_dns', type: 'fqdn', value: 'dns.google' },
      ],
      services: [
        { name: 'any', proto: 'any', port: '', builtin: true }, { name: 'ICMP', proto: 'icmp', port: '', builtin: true },
        { name: 'HTTP', proto: 'tcp', port: '80' }, { name: 'HTTPS', proto: 'tcp', port: '443' }, { name: 'WebPorts', proto: 'tcp', port: '80,443' },
        { name: 'SSH', proto: 'tcp', port: '22' }, { name: 'DNS', proto: 'udp', port: '53' }, { name: 'MS RDP', proto: 'tcp', port: '3389' }, { name: 'NTP', proto: 'udp', port: '123' },
      ],
      routes: [{ id: 1, dst: '0.0.0.0/0', gw: '203.0.113.1', dev: m.wan[0], status: 'enable', distance: 1 }],
      policies: [
        pol(1, 'Default allow LAN to any rule', 'LAN', 'LAN net', 'any', ['any'], 'accept', true),
        pol(2, 'NAT Web server on OPT1', 'WAN', 'any', 'WebServer', ['WebPorts'], 'accept'),
      ],
      vpn: [{ name: 'HQ-to-Branch', remote: '198.51.100.50', local: m.wan[0], psk: 'changeme', subnet: '172.16.0.0/16', status: 'down' }],
      users: [{ name: 'jsmith', group: 'admins', status: 'enable' }, { name: 'alee', group: 'users', status: 'enable' }],
    };
  }

  const NAV_PF = [
    ['Status', [['dashboard', '◧', 'Dashboard'], ['logs', '▤', 'System Logs']]],
    ['Firewall', [['policies', '☰', 'Rules'], ['addresses', '◎', 'Aliases (hosts)'], ['services', '⚙', 'Aliases (ports)']]],
    ['Interfaces', [['interfaces', '⇄', 'Assignments'], ['zones', '▣', 'Interface groups']]],
    ['System', [['settings', '⚒', 'General Setup'], ['routes', '⤳', 'Routing'], ['users', '☺', 'User Manager']]],
    ['VPN', [['vpn', '⚿', 'IPsec']]],
    ['Diagnostics', [['tester', '⌖', 'Rule test'], ['cli', '>_', 'Console / Shell']]],
  ];

  // ---------- pfSense console menu + shell ----------
  const VER = () => V().fw.replace(' (emulated)', '');
  const ifOf = z => S.cfg.interfaces.find(i => i.zone === z) || {};
  const assigned = () => S.cfg.interfaces.filter(i => i.zone);
  const header = () => `*** Welcome to ${VER()} on ${S.cfg.hostname} ***\n\n` + assigned().map(i => ` ${(i.zone + ' (' + i.zone.toLowerCase() + ')').padEnd(16)}-> ${i.name.padEnd(10)} -> v4: ${cidrOf(i)}`).join('\n') + `

 0) Logout (SSH only)                  9) pfTop
 1) Assign Interfaces                 10) Filter Logs
 2) Set interface(s) IP address       11) Restart webConfigurator
 3) Reset webConfigurator password    12) PHP shell + pfSense tools
 4) Reset to factory defaults         13) Update from console
 5) Reboot system                     14) Enable Secure Shell (sshd)
 6) Halt system                       15) Restore recent configuration
 7) Ping host                         16) Restart PHP-FPM
 8) Shell
`;
  const SHELL_HELP = `Emulated shell commands:
  pfctl -sr         loaded filter rules        pfctl -si   filter status
  pfctl -ss         state table (sample)       netstat -rn routing table
  ifconfig          interfaces                 ping [-c n] <ip>
  tail /var/log/filter.log                     uname -a | uptime | hostname
  exit              back to the console menu`;
  const pfAddr = n => { if (n === 'any') return 'any'; const a = S.cfg.addresses.find(x => x.name === n); return a ? (a.type === 'fqdn' ? `<${n}>` : a.value) : n; };
  function pfRule(p) {
    const ifn = ifOf(p.srcintf[0]).name || p.srcintf[0];
    const svcs = p.service.map(n => S.cfg.services.find(s => s.name === n) || { proto: 'any' });
    return svcs.map(s => `${p.action === 'accept' ? 'pass' : 'block drop'} in ${p.log !== 'disable' ? 'log ' : ''}quick on ${ifn} inet${s.proto !== 'any' ? ' proto ' + s.proto : ''} from ${p.srcaddr.map(pfAddr).join(',')} to ${p.dstaddr.map(pfAddr).join(',')}${s.port ? ` port { ${s.port.replace(/,/g, ' ')} }` : ''}${s.proto === 'tcp' ? ' flags S/SA' : ''} keep state label "USER_RULE: ${p.name}"`).join('\n');
  }
  function ping(d, n = 3) {
    if (!validIP(d || '')) return `ping: cannot resolve ${d || ''}: Unknown host`;
    const r = routeLookup(d); if (!r) return `PING ${d} (${d}): 56 data bytes\nping: sendto: No route to host`;
    const own = S.cfg.interfaces.some(i => i.ip === d);
    return `PING ${d} (${d}): 56 data bytes\n` + Array.from({ length: n }, (_, i) => `64 bytes from ${d}: icmp_seq=${i} ttl=${own ? 64 : 57} time=${own ? '0.052' : (7 + Math.random() * 20).toFixed(3)} ms`).join('\n') + `\n\n--- ${d} ping statistics ---\n${n} packets transmitted, ${n} packets received, 0.0% packet loss`;
  }
  const reboot = () => { authed = false; sessionStorage.removeItem('fwemu.auth'); S.boot = Date.now(); save(); doBoot(); return ''; };
  // Multi-step menu prompts (e.g. option 2 asks several questions)
  function step(line) {
    const st = cli.step, v = line.trim(), c = S.cfg;
    const done = msg => { cli.step = null; return msg + '\n\n' + header(); };
    if (st.kind === 'ping') return done(ping(v));
    if (st.kind === 'confirm') { if (/^y/i.test(v)) { cli.step = null; return st.yes(); } return done('Cancelled.'); }
    if (st.kind === 'setip') {
      if (st.n === 1) { const i = assigned()[+v - 1]; if (!i) return done('Invalid interface.'); st.i = i; st.n = 2; return ''; }
      if (st.n === 2) { if (!validIP(v)) return 'Invalid IP address. Try again.'; st.ip = v; st.n = 3; return ''; }
      if (st.n === 3) { if (!/^\d+$/.test(v) || +v < 1 || +v > 32) return 'Invalid bit count. Enter 1-32.'; Object.assign(st.i, { ip: st.ip, mask: prefixMask(+v) }); if (st.i.zone === 'LAN') { const a = c.addresses.find(x => x.name === 'LAN net'); if (a) a.value = `${n2ip(ip2n(st.ip) & ip2n(prefixMask(+v)))}/${v}`; } addLog('event', 'config', `Console: ${st.i.zone} set to ${st.ip}/${v}`); save(); return done(`The IPv4 ${st.i.zone} address has been set to ${st.ip}/${v}\nYou can now access the webConfigurator by opening:\n    https://${st.ip}/`); }
    }
    return done('');
  }
  const stepPrompt = () => {
    const st = cli.step;
    if (st.kind === 'ping') return 'Enter a host name or IP address: ';
    if (st.kind === 'confirm') return 'Do you want to proceed? (y/n) ';
    if (st.n === 1) return 'Enter the number of the interface you wish to configure: ';
    if (st.n === 2) return `Enter the new ${st.i.zone} IPv4 address: `;
    return `Enter the new ${st.i.zone} IPv4 subnet bit count (1 to 32): `;
  };
  function menu(v) {
    const c = S.cfg;
    switch (v) {
      case '0': authed = false; sessionStorage.removeItem('fwemu.auth'); render(); return '';
      case '1': return 'Valid interfaces are:\n\n' + c.interfaces.map(i => `${i.name.padEnd(10)} ${i.link ? 'up' : 'down'}  ${i.zone ? '-> ' + i.zone : ''}`).join('\n') + '\n\n(Re-assign interfaces in Interfaces > Assignments.)\n\n' + header();
      case '2': cli.step = { kind: 'setip', n: 1 }; return 'Available interfaces:\n\n' + assigned().map((i, k) => `${k + 1} - ${i.zone} (${i.name} - static)`).join('\n');
      case '3': cli.step = { kind: 'confirm', yes: () => { c.admin.pass = 'pfsense'; save(); return 'The password for the webConfigurator has been reset.\n\n' + header(); } }; return 'The webConfigurator admin password will be reset to the default (pfsense).';
      case '4': cli.step = { kind: 'confirm', yes: () => { powerOn(S.model); authed = false; sessionStorage.removeItem('fwemu.auth'); render(); return ''; } }; return 'You are about to reset the firewall to factory defaults.';
      case '5': cli.step = { kind: 'confirm', yes: reboot }; return 'The system will reboot. This may take a few minutes.';
      case '6': return 'Halt is not emulated (use 5 to reboot).\n\n' + header();
      case '7': cli.step = { kind: 'ping' }; return '';
      case '8': cli.menu = 'shell'; return '';
      case '9': return `pfTop: Up State 1-${Math.min(15, S.flow.ses.at(-1))}/${S.flow.ses.at(-1)}\nPR    DIR SRC                   DEST                  STATE\n` + S.logs.filter(l => l.type === 'traffic' && l.action === 'accept').slice(0, 10).map(l => { const [src, , dst, proto] = l.msg.split(' '); return `${proto.padEnd(5)} in  ${src.padEnd(21)} ${dst.padEnd(21)} ESTABLISHED:ESTABLISHED`; }).join('\n') + '\n\n' + header();
      case '10': return filterLog() + '\n\n' + header();
      case '11': return 'Restarting webConfigurator... done.\n\n' + header();
      case '': return '';
      default: return /^\d+$/.test(v) && +v <= 16 ? 'Option not emulated.\n\n' + header() : 'Invalid option.\n\n' + header();
    }
  }
  const filterLog = () => S.logs.filter(l => l.type === 'traffic').slice(0, 15).map(l => `${l.t.slice(5)} ${String((ifOf(l.srcintf).name || l.srcintf)).padEnd(8)} ${l.action === 'accept' ? 'pass ' : 'block'}  ${l.msg}  (${typeof l.policy === 'string' && isNaN(l.policy) ? l.policy : 'USER_RULE ' + l.policy})`).join('\n') || 'No firewall log entries.';
  function shell(line) {
    const a = tokenize(line), j = a.join(' '), c = S.cfg;
    if (!a.length) return '';
    if (j === 'help' || j === '?') return SHELL_HELP;
    if (j === 'exit') { cli.menu = 'main'; return header(); }
    if (j === 'pfctl -sr') return `scrub on ${c.interfaces.find(i => i.role === 'wan').name} all fragment reassemble\nblock drop in log inet all label "Default deny rule IPv4"\nblock drop out log inet all label "Default deny rule IPv4"\n` + c.policies.filter(p => p.status === 'enable').map(pfRule).join('\n') + `\npass out inet all flags S/SA keep state allow-opts label "let out anything IPv4 from firewall host itself"`;
    if (j === 'pfctl -si') return `Status: Enabled for ${ago(S.boot)}           Debug: Urgent\n\nState Table                          Total             Rate\n  current entries                     ${S.flow.ses.at(-1)}\n  searches                         ${rnd(1e5, 9e5)}            ${rnd(50, 300)}/s\n  inserts                           ${rnd(1e4, 9e4)}             ${rnd(5, 40)}/s`;
    if (j === 'pfctl -ss') return S.logs.filter(l => l.type === 'traffic' && l.action === 'accept').slice(0, 12).map(l => { const [src, , dst, proto] = l.msg.split(' '); return `all ${proto} ${src} -> ${dst}       ESTABLISHED:ESTABLISHED`; }).join('\n') || 'No states.';
    if (j === 'pfctl -d') return 'pfctl: pf not disabled (emulator keeps the filter running).';
    if (j === 'netstat -rn') return 'Routing tables\n\nInternet:\nDestination        Gateway            Flags     Netif\n' + [...c.routes.filter(r => r.status === 'enable').map(r => `${(r.dst === '0.0.0.0/0' ? 'default' : r.dst).padEnd(19)}${r.gw.padEnd(19)}UGS       ${r.dev}`), ...c.interfaces.filter(i => i.link && i.ip !== '0.0.0.0').map(i => `${(n2ip(ip2n(i.ip) & ip2n(i.mask)) + '/' + maskPrefix(i.mask)).padEnd(19)}${'link#' + (c.interfaces.indexOf(i) + 1)}`.padEnd(38) + `U         ${i.name}`)].join('\n');
    if (j === 'ifconfig') return c.interfaces.map(i => `${i.name}: flags=${i.link && i.status === 'up' ? '8843<UP,BROADCAST,RUNNING,SIMPLEX,MULTICAST>' : '8802<BROADCAST,SIMPLEX,MULTICAST>'} mtu 1500\n\tdescription: ${i.zone || 'unassigned'}${i.ip !== '0.0.0.0' ? `\n\tinet ${i.ip} netmask 0x${(ip2n(i.mask) >>> 0).toString(16)} broadcast ${n2ip((ip2n(i.ip) | ~ip2n(i.mask)) >>> 0)}` : ''}\n\tmedia: Ethernet autoselect${i.link ? ' (1000baseT <full-duplex>)' : ''}\n\tstatus: ${i.link ? 'active' : 'no carrier'}`).join('\n');
    if (j === 'tail /var/log/filter.log' || j === 'clog /var/log/filter.log') return filterLog();
    if (j === 'uname -a') return `FreeBSD ${c.hostname}.home.arpa 14.0-CURRENT FreeBSD 14.0-CURRENT amd64`;
    if (j === 'uptime') return ` ${ts().slice(11, 16)}  up ${ago(S.boot)}, 1 user, load averages: ${(S.flow.cpu.at(-1) / 30).toFixed(2)}, 0.31, 0.27`;
    if (j === 'hostname') return `${c.hostname}.home.arpa`;
    if (a[0] === 'ping') return ping(a[a.length - 1], a[1] === '-c' ? Math.min(10, +a[2] || 3) : 3);
    return `${a[0]}: Command not found.`;
  }

  registerVendor('pf', {
    label: 'pfSense (Netgate)', fw: 'pfSense Plus 24.03-RELEASE (emulated)', zones: true, ingressOnly: true, noSecProfiles: true, allow: 'pass', deny: 'block',
    polTitle: 'Firewall / Rules', from: 'Interface', to: 'Dest. interface', inIf: 'Interface (rule tab)', outIf: 'Dest. interface',
    nat: 'Outbound NAT (automatic, on WAN)', av: '', web: '', ips: '', ssl: '', sslOpts: ['none'], logOpts: ['all', 'disable'],
    users: 'System / User Manager', settings: 'System / General Setup', mode: 'Router + stateful packet filter (pf)', short: n => n, ipsLabel: 'IPS (pkg)',
    anyAddr: 'any', anySvc: 'any', builtinSvc: [], namedRules: true, namedRoutes: false, idCol: '#', ruleWord: 'rules', newRule: 'Add firewall rule',
    secCol: 'Packages', secTags: ['', '', ''], logsTitle: 'Status / System Logs / Firewall', addRoute: 'Add',
    zoneCol: 'Assignment', zoneField: 'Interface assignment (WAN, LAN, OPT1 …)', defaultLogin: 'admin / pfsense',
    intrazone: null, defaultDeny: { ref: 'Default deny rule IPv4', reason: 'Default deny rule IPv4 (no pass rule on the ingress interface)' },
    implicitRows: () => [`<tr><td>-</td><td>Default deny rule IPv4</td><td>any</td><td>any</td><td>any</td><td>any</td><td>any</td><td><span class="tag bad">BLOCK</span></td><td colspan="5" class="muted">Hidden system rule · rules only match on the interface traffic enters</td></tr>`],
    models: MODELS_PF, defaultConfig: defaultPfConfig, nav: NAV_PF,
    titles: { dashboard: 'Status / Dashboard', interfaces: 'Interfaces / Assignments', zones: 'Interface assignments', routes: 'System / Routing / Static Routes', policies: 'Firewall / Rules', addresses: 'Firewall / Aliases / IP', services: 'Firewall / Aliases / Ports', tester: 'Diagnostics / Rule test', vpn: 'VPN / IPsec', users: 'System / User Manager', settings: 'System / General Setup', logs: 'Status / System Logs', cli: 'Console' },
    bootLines: m => [`${m.name} - booting`, 'Loading FreeBSD kernel ........ OK', 'Mounting filesystems .......... OK', 'Configuring ' + m.ports.length + ' interfaces ...... OK', 'Configuring firewall (pf) ..... OK', 'Starting DNS Resolver ......... OK', 'Starting webConfigurator ...... OK', 'Bootup complete', 'Login with admin / pfsense'],
    cli: {
      prompt: () => cli.step ? stepPrompt() : cli.menu === 'shell' ? `[${VER().replace(/^pfSense (Plus )?/, '')}][root@${S.cfg.hostname}.home.arpa]/root: ` : 'Enter an option: ',
      exec: line => line.trim() === 'clear' ? ($('#tout').textContent = '', '') : cli.step ? step(line) : cli.menu === 'shell' ? shell(line) : menu(line.trim()),
      banner: () => `${MODELS[S.model].name} - Serial: ${S.cfg.serial}\n\n${header()}`,
      reset() { cli.menu = 'main'; cli.step = null; },
    },
  });
})();
