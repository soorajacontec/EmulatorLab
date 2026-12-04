'use strict';
/* Guided labs + home landing page for Emulator Lab (unofficial training tool).
   Each lab is a list of steps; a step's check() reads live emulator state (device config, the Virtual
   Network, server rooms, pages visited) so progress ticks automatically while you work. */
(() => {
  const KEY = 'emu.labs', RECENT = 'emu.recent';
  let st = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
  st.p = st.p || {}; st.active = st.active || null;
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { } };
  const LABS = window.LABS = {};
  const read = k => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return []; } };
  const nets = () => read('emu.nets'), rooms = () => read('emu.rooms');
  const dev = id => !!(S && S.model === id && S.cfg);
  const DEFAULT_POL = ['LAN-to-Internet', 'Allow-Web-DMZ'];
  const hasUps = r => r.racks.some(k => k.items.some(i => i.cls === 'pwr' && i.wh));

  // check(ctx) -> boolean. ctx = { v: visited pages, f: flags, b: baselines }
  const DEFS = [
    { id: 'fw-policy', level: 'Beginner', title: 'First firewall policy', blurb: 'Allow LAN to the internet with NAT on a FortiGate 60F.', where: { model: '60F' }, steps: [
      { t: 'Open Firewall Policy', h: 'In the left menu choose Policy & Objects → Firewall Policy.', check: c => c.v.policies },
      { t: 'Create a policy that accepts traffic with NAT on', h: 'Click Create New. Pick a LAN interface as incoming, wan as outgoing, action ACCEPT, tick NAT, give it a new name and save.', check: c => dev('60F') && S.cfg.policies.some(p => !DEFAULT_POL.includes(p.name) && p.action === 'accept' && p.nat && p.status === 'enable') },
      { t: 'Look at FortiView Sessions', h: 'Dashboard → FortiView Sessions shows live sessions matched by your policies.', check: c => c.v.sessions },
      { t: 'Check Forward Traffic logs', h: 'Log & Report → Forward Traffic lists allowed and denied flows.', check: c => c.v.logs } ] },
    { id: 'vlans', level: 'Intermediate', title: 'VLANs and trunking', blurb: 'Segment a campus: create a VLAN and put a port in it.', where: { model: 'CS-1000-24T' }, steps: [
      { t: 'Open the VLANs page', h: 'Layer 2 → VLANs.', check: c => c.v.vlans },
      { t: 'Create VLAN 50 named STAFF', h: 'Use the add form on the VLANs page, or in the CLI: vlan 50 / name STAFF.', check: c => dev('CS-1000-24T') && S.cfg.vlans.some(v => v.id === 50 && /^staff$/i.test(v.name)) },
      { t: 'Put an access port in VLAN 50', h: 'Layer 2 → Ports: edit a non-uplink port, mode access, VLAN 50. CLI: interface Gi1/0/3 → switchport access vlan 50.', check: c => dev('CS-1000-24T') && S.cfg.interfaces.some(p => p.role !== 'uplink' && p.mode === 'access' && p.vlan === 50) },
      { t: 'Verify in the MAC table', h: 'Monitor → MAC Table shows which VLAN each learned address is in.', check: c => c.v.macs } ] },
    { id: 'home-net', level: 'Beginner', title: 'Build a home network', blurb: 'Start from the Home template, add a device and ping the internet.', where: { cat: 'lab' }, steps: [
      { t: 'Create a network from the Home template', h: 'Virtual Network tab → Home network card.', check: c => nets().length > (c.b.nets || 0) },
      { t: 'Add one more device (for example a TV)', h: 'Pick it in the left palette; it joins the topology.', check: c => { const n = nets()[0]; return !!n && c.f.n0 != null && n.nodes.length > c.f.n0; } },
      { t: 'Ping the internet from a device', h: 'Pick a source, choose a public destination such as 8.8.8.8 and press Ping.', check: c => !!c.f.ping } ] },
    { id: 'room-ups', level: 'Beginner', title: 'Survive a power cut', blurb: 'Build a server room with a UPS and ride out an outage.', where: { cat: 'room' }, steps: [
      { t: 'Create a blank server room', h: 'Server Room tab → Blank room.', check: c => rooms().length > (c.b.rooms || 0) },
      { t: 'Mount a UPS and a server', h: 'New equipment → UPS 2U and Rack server 1U.', check: c => { const r = rooms()[0]; return !!r && hasUps(r) && r.racks.some(k => k.items.some(i => i.cls === 'srv')); } },
      { t: 'Cut mains power and keep the rack up', h: 'Press Cut mains power. The rack should show "on UPS".', check: c => !!c.f.survived },
      { t: 'Restore mains power', h: 'Press Restore mains power so the UPS recharges.', check: c => !!c.f.survived && !!rooms()[0] && rooms()[0].grid === 'on' } ] },
    { id: 'vpn', level: 'Advanced', title: 'IPsec VPN tunnels', blurb: 'Harden a FortiGate tunnel and add a second site.', where: { model: '60F' }, steps: [
      { t: 'Open IPsec Tunnels', h: 'VPN → IPsec Tunnels.', check: c => c.v.vpn },
      { t: 'Replace the default pre-shared key', h: 'Edit HQ-to-Branch and set a key of at least 12 characters (not "changeme").', check: c => dev('60F') && S.cfg.vpn.some(v => v.psk && v.psk !== 'changeme' && v.psk.length >= 12) },
      { t: 'Add a second tunnel', h: 'Create a tunnel to another site (e.g. 203.0.113.77, subnet 172.20.0.0/16).', check: c => dev('60F') && S.cfg.vpn.length >= 2 },
      { t: 'Review System Events', h: 'Log & Report → System Events records the VPN changes.', check: c => c.v.events } ] },
    { id: 'fw-addr', level: 'Beginner', title: 'Address objects', blurb: 'Name a server once and reuse it in a firewall policy.', where: { model: '60F' }, steps: [
      { t: 'Open Addresses', h: 'Policy & Objects → Addresses.', check: c => c.v.addresses },
      { t: 'Create an address object', h: 'Create New: a name such as App-Server and a subnet or IP, e.g. 192.168.1.50/32.', check: c => dev('60F') && S.cfg.addresses.length > (c.b.addrs || 0) },
      { t: 'Use it in a new policy', h: 'Firewall Policy → Create New, pick your object as source or destination address, action ACCEPT.', check: c => dev('60F') && S.cfg.addresses.slice(c.b.addrs || 0).some(a => S.cfg.policies.some(p => !DEFAULT_POL.includes(p.name) && ((p.srcaddr || []).includes(a.name) || (p.dstaddr || []).includes(a.name)))) } ] },
    { id: 'fw-route', level: 'Intermediate', title: 'Static routing', blurb: 'Reach a remote network through a next-hop gateway.', where: { model: '60F' }, steps: [
      { t: 'Open Static Routes', h: 'Network → Static Routes.', check: c => c.v.routes },
      { t: 'Add a route to 10.50.0.0/16', h: 'Create New: destination 10.50.0.0/16, a gateway on the LAN side (e.g. 192.168.1.254) and the LAN interface.', check: c => dev('60F') && S.cfg.routes.length > (c.b.routes || 0) && S.cfg.routes.some(r => r.dst !== '0.0.0.0/0') },
      { t: 'Check the interfaces', h: 'Network → Interfaces: confirm the gateway sits in the same subnet as the interface you chose.', check: c => c.v.interfaces } ] },
    { id: 'fw-block', level: 'Intermediate', title: 'Block with a deny policy', blurb: 'Stop one flow while everything else keeps working.', where: { model: '60F' }, steps: [
      { t: 'Open Firewall Policy', h: 'Policy & Objects → Firewall Policy.', check: c => c.v.policies },
      { t: 'Create a DENY policy', h: 'Create New, give it a new name, action DENY, with logging on. Move it above LAN-to-Internet so it matches first.', check: c => dev('60F') && S.cfg.policies.some(p => !DEFAULT_POL.includes(p.name) && p.action === 'deny' && p.status === 'enable') },
      { t: 'Confirm in Forward Traffic', h: 'Log & Report → Forward Traffic lists the blocked flows.', check: c => c.v.logs } ] },
    { id: 'pa-policy', level: 'Beginner', title: 'Palo Alto security policy', blurb: 'Allow trust to untrust, then test the match.', where: { model: 'PA-440' }, steps: [
      { t: 'Open Security policies', h: 'Policies → Security.', check: c => c.v.policies },
      { t: 'Add a new rule that allows traffic', h: 'Create a rule with a new name, action allow, from trust to untrust.', check: c => dev('PA-440') && S.cfg.policies.some(p => !['Trust-to-Internet', 'Inbound-Web-DMZ'].includes(p.name) && p.action === 'accept' && p.status === 'enable') },
      { t: 'Run a Policy Match Test', h: 'Policies → Policy Match Test shows which rule a flow would hit.', check: c => c.v.tester },
      { t: 'Review the logs', h: 'Monitor → Traffic & System Logs.', check: c => c.v.logs } ] },
    { id: 'sw-port', level: 'Beginner', title: 'Switch ports and management', blurb: 'Shut an unused port and re-address the switch.', where: { model: 'CS-1000-24T' }, steps: [
      { t: 'Open Ports', h: 'Layer 2 → Ports.', check: c => c.v.interfaces },
      { t: 'Shut down an unused access port', h: 'Edit a non-uplink port and set it administratively down. CLI: interface Gi1/0/20 → shutdown.', check: c => dev('CS-1000-24T') && S.cfg.interfaces.some(p => p.role !== 'uplink' && p.status === 'down') },
      { t: 'Change the management IP', h: 'System → set a new management address, e.g. 192.168.10.2. CLI: interface vlan 1 / ip address …', check: c => dev('CS-1000-24T') && S.cfg.mgmt.ip !== '192.168.1.2' },
      { t: 'Check the dashboard', h: 'Monitor → Dashboard shows ports up and the management address.', check: c => c.v.dashboard && S.model === 'CS-1000-24T' } ] },
    { id: 'ent-net', level: 'Intermediate', title: 'Enterprise network failure', blurb: 'Build the Enterprise template, ping, then take a device down.', where: { cat: 'lab' }, steps: [
      { t: 'Create the Enterprise network', h: 'Virtual Network tab → Enterprise network card.', check: c => nets().length > (c.b.nets || 0) && /enterprise/i.test((nets()[0] || {}).name || '') },
      { t: 'Ping the internet from a host', h: 'Pick a user PC as source and 8.8.8.8 as destination.', check: c => !!c.f.ping },
      { t: 'Power off one device', h: 'Select a switch or firewall and switch it off in the inspector, then ping again to see the path break.', check: c => { const n = nets()[0]; return !!n && n.nodes.some(x => x.off); } } ] },
    { id: 'room-cool', level: 'Intermediate', title: 'Cooling failure drill', blurb: 'Fail the cooling and watch the room heat up.', where: { cat: 'room' }, steps: [
      { t: 'Create the Data-centre row', h: 'Server Room tab → Data-centre row.', check: c => rooms().length > (c.b.rooms || 0) && (rooms()[0] || { racks: [] }).racks.length >= 3 },
      { t: 'Fail the cooling', h: 'Press Fail cooling in the top bar.', check: c => !!rooms()[0] && rooms()[0].cool === 'fail' },
      { t: 'Wait until the room passes 32 °C', h: 'The temperature climbs a little every two seconds.', check: c => !!c.f.hot },
      { t: 'Restore cooling', h: 'Press Restore cooling and watch the temperature fall.', check: c => !!c.f.hot && !!rooms()[0] && rooms()[0].cool === 'ok' } ] },
    { id: 'fw-service', level: 'Beginner', title: 'Custom service object', blurb: 'Define a TCP service and allow only that port.', where: { model: '60F' }, steps: [
      { t: 'Open Services', h: 'Policy & Objects → Services.', check: c => c.v.services },
      { t: 'Create a custom service', h: 'Create New: a name such as App-8443, protocol TCP, port 8443.', check: c => dev('60F') && S.cfg.services.length > 11 },
      { t: 'Use it in a new policy', h: 'Firewall Policy → Create New, choose your service instead of ALL, action ACCEPT.', check: c => dev('60F') && S.cfg.services.slice(11).some(s => S.cfg.policies.some(p => !DEFAULT_POL.includes(p.name) && (p.service || []).includes(s.name))) } ] },
    { id: 'fw-users', level: 'Beginner', title: 'Users and groups', blurb: 'Add a local user for VPN access.', where: { model: '60F' }, steps: [
      { t: 'Open User Definition', h: 'User & Authentication → User Definition.', check: c => c.v.users },
      { t: 'Create a new user', h: 'Create New: a username (for example bkhan) and a group such as VPN-Users.', check: c => dev('60F') && S.cfg.users.length > 2 },
      { t: 'Review User Groups', h: 'User & Authentication → User Groups.', check: c => c.v.ugroups } ] },
    { id: 'fw-system', level: 'Beginner', title: 'Basic system setup', blurb: 'Set hostname and DNS like a real first-day install.', where: { model: '60F' }, steps: [
      { t: 'Open Settings', h: 'System → Settings.', check: c => c.v.settings },
      { t: 'Change the hostname', h: 'Set a new hostname such as BRANCH-FW and apply.', check: c => dev('60F') && S.cfg.hostname !== 'FGT-60F' },
      { t: 'Change the DNS servers', h: 'Network → DNS: use 1.1.1.1 and 8.8.8.8.', check: c => dev('60F') && S.cfg.dns1 !== '96.45.45.45' },
      { t: 'Open System Events', h: 'Log & Report → System Events records your changes.', check: c => c.v.events } ] },
    { id: 'fw-failover', level: 'Intermediate', title: 'WAN failover', blurb: 'Add a backup default route on wan2 and fail wan1.', where: { model: '60F' }, steps: [
      { t: 'Open Static Routes', h: 'Network → Static Routes.', check: c => c.v.routes },
      { t: 'Add a backup default route', h: 'Create New: 0.0.0.0/0, gateway 198.51.100.1, device wan2, distance 20 (higher than the primary 10).', check: c => dev('60F') && S.cfg.routes.filter(r => r.dst === '0.0.0.0/0').length >= 2 },
      { t: 'Shut down wan1', h: 'Network → Interfaces: edit wan1 and set status down to simulate an ISP outage.', check: c => dev('60F') && S.cfg.interfaces.some(i => i.name === 'wan1' && i.status === 'down') },
      { t: 'Review the Status dashboard', h: 'Dashboard → Status.', check: c => c.v.dashboard } ] },
    { id: 'fw-harden', level: 'Advanced', title: 'Harden the firewall', blurb: 'Change the admin password, close insecure access, log a deny.', where: { model: '60F' }, steps: [
      { t: 'Change the admin password', h: 'System → Administrators: set a new password for admin.', check: c => dev('60F') && S.cfg.admin.pass !== 'admin' },
      { t: 'Remove HTTP admin access from the LAN port', h: 'Network → Interfaces: edit internal1 and untick HTTP under administrative access.', check: c => dev('60F') && S.cfg.interfaces.some(i => i.role === 'lan' && !(i.access || []).includes('http') && (i.access || []).includes('https')) },
      { t: 'Add a logged DENY policy', h: 'Firewall Policy → Create New: action DENY, logging all, new name.', check: c => dev('60F') && S.cfg.policies.some(p => !DEFAULT_POL.includes(p.name) && p.action === 'deny' && p.log === 'all' && p.status === 'enable') },
      { t: 'Verify in Forward Traffic', h: 'Log & Report → Forward Traffic.', check: c => c.v.logs } ] },
    { id: 'sw-harden', level: 'Intermediate', title: 'Harden a switch', blurb: 'Set an enable password and shut unused ports.', where: { model: 'CS-1000-24T' }, steps: [
      { t: 'Open System settings', h: 'System → System.', check: c => c.v.settings },
      { t: 'Set an enable password', h: 'System page, or CLI: enable secret <password>.', check: c => dev('CS-1000-24T') && !!S.cfg.enablePass },
      { t: 'Shut down at least three unused ports', h: 'Layer 2 → Ports, or CLI: interface range … / shutdown.', check: c => dev('CS-1000-24T') && S.cfg.interfaces.filter(p => p.role !== 'uplink' && p.status === 'down').length >= 3 },
      { t: 'Check Event Log', h: 'Monitor → Event Log.', check: c => c.v.logs } ] },
    { id: 'sw-stp', level: 'Intermediate', title: 'Spanning tree root', blurb: 'Make this switch the root bridge.', where: { model: 'CS-1000-24T' }, steps: [
      { t: 'Open Spanning Tree', h: 'Layer 2 → Spanning Tree shows the mode and bridge priority.', check: c => c.v.stp },
      { t: 'Lower the STP priority to 4096', h: 'A lower priority wins the root election. CLI: spanning-tree vlan 1 priority 4096.', check: c => dev('CS-1000-24T') && S.cfg.stp.priority <= 4096 },
      { t: 'Review the dashboard', h: 'Monitor → Dashboard.', check: c => c.v.dashboard } ] },
    { id: 'sw-guest', level: 'Intermediate', title: 'Guest VLAN', blurb: 'Isolate guests in VLAN 60 on two ports.', where: { model: 'CS-1000-24T' }, steps: [
      { t: 'Create VLAN 60 named GUEST', h: 'Layer 2 → VLANs.', check: c => dev('CS-1000-24T') && S.cfg.vlans.some(v => v.id === 60 && /^guest$/i.test(v.name)) },
      { t: 'Put two access ports in VLAN 60', h: 'Layer 2 → Ports: mode access, VLAN 60 on two non-uplink ports.', check: c => dev('CS-1000-24T') && S.cfg.interfaces.filter(p => p.role !== 'uplink' && p.mode === 'access' && p.vlan === 60).length >= 2 },
      { t: 'Check the MAC table', h: 'Monitor → MAC Table.', check: c => c.v.macs } ] },
    { id: 'room-rack', level: 'Beginner', title: 'Fill a rack', blurb: 'Build a room with two racks and four devices.', where: { cat: 'room' }, steps: [
      { t: 'Create a blank server room', h: 'Server Room tab → Blank room.', check: c => rooms().length > (c.b.rooms || 0) },
      { t: 'Add a second rack', h: 'Press + Rack in the top bar.', check: c => !!rooms()[0] && rooms()[0].racks.length >= 2 },
      { t: 'Mount four pieces of equipment', h: 'Use New equipment to add servers, switches or a UPS.', check: c => !!rooms()[0] && rooms()[0].racks.reduce((n, k) => n + k.items.length, 0) >= 4 } ] },
  ];
  // practice labs for the troubleshooting cards (hidden from the guided-lab carousel)
  (window.TSHOOT || []).forEach((x, i) => { const L = (window.TSLABS || {})[i]; if (L && !L.lab) DEFS.push({ id: 'ts' + i, hidden: true, level: 'Troubleshooting', title: 'Fix: ' + x.t, blurb: L.scn || x.s, where: { model: L.model }, setup: L.setup, steps: L.steps }); });
  const tsLabId = i => { const L = (window.TSLABS || {})[i]; return L ? (L.lab || 'ts' + i) : ''; };
  const def = id => DEFS.find(d => d.id === id);
  const prog = id => (st.p[id] = st.p[id] || { done: [], v: {}, f: {}, b: {} });
  const pct = d => { const p = st.p[d.id]; return p ? Math.round(p.done.filter(Boolean).length / d.steps.length * 100) : 0; };
  const doneN = d => (st.p[d.id] ? st.p[d.id].done.filter(Boolean).length : 0);
  LABS.flag = k => { if (st.active) { prog(st.active).f[k] = 1; persist(); } };

  // ---------- recent devices ----------
  LABS.recent = id => { const r = (() => { try { return JSON.parse(localStorage.getItem(RECENT)) || []; } catch (e) { return []; } })().filter(x => x !== id); r.unshift(id); try { localStorage.setItem(RECENT, JSON.stringify(r.slice(0, 6))); } catch (e) { } };
  const recent = () => { try { return (JSON.parse(localStorage.getItem(RECENT)) || []).filter(id => MODELS[id]); } catch (e) { return []; } };

  // Animated brand mark: a chip whose "E" traces carry flowing current, with pulsing nodes and a blinking status LED.
  const LOGO = `<div class="lgbrand" aria-label="Emulator Lab"><svg class="lgmark" viewBox="0 0 72 72" role="img" aria-hidden="true">
    <defs><linearGradient id="lgg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--accent2)"/><stop offset="1" stop-color="var(--accent)"/></linearGradient></defs>
    <g class="lgpins" stroke="url(#lgg)" stroke-width="2.5" stroke-linecap="round">${[18, 30, 42, 54].map(v => `<path d="M${v} 5v7M${v} 60v7M5 ${v}h7M60 ${v}h7"/>`).join('')}</g>
    <rect class="lgchip" x="12" y="12" width="48" height="48" rx="10" fill="var(--panel)" stroke="url(#lgg)" stroke-width="3"/>
    <g class="lgtr" fill="none" stroke="url(#lgg)" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"><path d="M42 22H27v28h15"/><path d="M27 36h11"/></g>
    <g class="lgflow" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="2 12"><path d="M42 22H27v28h15"/><path d="M27 36h11"/></g>
    <circle class="lgn n1" cx="42" cy="22" r="3.4"/><circle class="lgn n2" cx="38" cy="36" r="3.4"/><circle class="lgn n3" cx="42" cy="50" r="3.4"/>
    <circle class="lgled" cx="52" cy="20" r="2.2"/></svg>
    <div class="lgtxt"><b>Network<span> Emulator Lab</span></b></div></div>`;
  // ---------- landing page ----------
  let q = '', selLab = null;
  const lvlCls = l => ({ Beginner: 'b', Intermediate: 'i', Advanced: 'a' }[l]);
  const devHits = () => { const s = q.trim().toLowerCase(); if (!s) return []; return Object.keys(MODELS).filter(id => `${MODELS[id].name} ${VENDORS[MODELS[id].v].label} ${MODELS[id].cls}`.toLowerCase().includes(s)).slice(0, 10); };
  LABS.landing = () => {
    const s = q.trim().toLowerCase(), list = DEFS.filter(d => !d.hidden && (!s || `${d.title} ${d.blurb} ${d.level}`.toLowerCase().includes(s))), hits = devHits(), rec = recent();
    const cnt = k => k === 'dev' ? Object.keys(MODELS).length : 0;
    app.innerHTML = `<div class="center lndx"><div class="lndh"><div>${LOGO}<h1>Welcome back 👋</h1><p class="muted">Pick a guided lab, or jump straight into a device.</p></div><div class="lsrch"><button class="lresume" data-act="labs-open" data-k="${rec[0] ? 'resume' : 'switch'}" title="${rec[0] ? esc(MODELS[rec[0]].name) : 'VLANs and trunks'}"><span>⏻</span><b>${rec[0] ? 'Resume last device' : 'Browse switches'}</b>${rec[0] ? `<small>${esc(MODELS[rec[0]].name)}</small>` : ''}</button><input id="lq" type="search" placeholder="Search devices or labs…" value="${esc(q)}" aria-label="Search devices or labs"></div></div>
    ${hits.length ? `<div class="lbl">Devices</div><div class="lrecent">${hits.map(id => `<button class="chip" data-act="labs-dev" data-id="${id}">${esc(MODELS[id].name)} <span class="muted">· ${esc(VENDORS[MODELS[id].v].label)}</span></button>`).join('')}</div>` : ''}
    <div class="lbl">Sandbox</div><div class="lgrid4"><a class="card lsb" href="network.html"><div class="lsi"><span>🕸</span></div><b>Virtual Network</b><span class="muted">Free-form topology</span></a><a class="card lsb" href="serverroom.html"><div class="lsi"><span>🗄</span></div><b>Server Room</b><span class="muted">Racks and power</span></a><a class="card lsb" href="handson.html"><div class="lsi"><span>🧪</span></div><b>Hands On Lab</b><span class="muted">Live traffic, backend, internals</span></a><a class="card lsb" href="draw.html"><div class="lsi"><span>✏</span></div><b>Draw</b><span class="muted">Network diagrams</span></a><a class="card lsb" href="devices.html"><div class="lsi"><span>🛡</span></div><b>All devices</b><span class="muted">${cnt('dev')} models, ${CATEGORIES.length - 4} types</span></a></div>
    <div class="lbl lbar"><span>Guided labs</span><span class="cplay" role="group" aria-label="Auto-scroll"><button class="${play.g ? 'on' : ''}" data-act="labs-play" data-k="g" title="Play slow auto-scroll" aria-label="Play">▶ Play</button><button class="${play.g ? '' : 'on'}" data-act="labs-stop" data-k="g" title="Stop auto-scroll" aria-label="Stop">■ Stop</button></span></div>${list.length ? `<div class="lcar"><button class="lnav l" data-act="labs-prev" aria-label="Previous lab">‹</button><div class="lgrid lscroll" id="lscroll" tabindex="0" aria-label="Guided labs, use left and right arrow keys">${list.map(d => { const n = doneN(d), full = n === d.steps.length; return `<div class="card lcard${st.active === d.id ? ' act' : ''}${d.id === selLab ? ' sel' : ''}" data-act="labs-sel" data-id="${d.id}"><span class="lvl ${lvlCls(d.level)}">${d.level}</span><h3>${esc(d.title)}</h3><p class="muted">${esc(d.blurb)}</p><div class="lsteps">${d.steps.map((x, k) => `<i class="${st.p[d.id] && st.p[d.id].done[k] ? 'y' : ''}"></i>`).join('')}</div><div class="lfoot"><span class="muted">${full ? '✔ Completed' : n ? `${n} / ${d.steps.length} steps` : 'Not started'}</span><span class="row"><button class="btn pri sm" data-act="labs-start" data-id="${d.id}">${n && !full ? 'Resume' : full ? 'Redo' : 'Start'}</button>${n ? `<button class="btn sm" data-act="labs-reset" data-id="${d.id}" title="Reset progress">↺</button>` : ''}</span></div></div>`; }).join('')}</div><button class="lnav r" data-act="labs-next" aria-label="Next lab">›</button></div>` : '<div class="card soon"><p class="muted">No labs match.</p></div>'}
    ${tshoot()}
    ${rec.length ? `<div class="lbl">Recently opened</div><div class="lgrid4 lrc">${rec.map(id => { const m = MODELS[id], vd = VENDORS[m.v], cat = CATEGORIES.find(c => c.key === vCat(m.v)) || {}; return `<button class="card lrcard" data-act="labs-dev" data-id="${id}" title="Power on ${esc(m.name)}"><span class="lri">${cat.icon || '🔷'}</span><span class="lrt"><b>${esc(m.name)}</b><span class="muted">${esc(vd.label)} · ${esc(m.cls)}</span><span class="muted">${m.ports.length} ports${parked(id) ? ' · saved config' : ''}</span></span><span class="lrp" aria-hidden="true">⏻</span></button>`; }).join('')}</div>` : ''}
    <div class="row" style="margin-top:22px"><button class="btn" data-act="theme">${theme() === 'dark' ? '☀' : '☾'}</button><span class="muted" style="font-size:12px">Unofficial training emulator — not affiliated with any vendor. Specs are approximate.</span></div></div>`;
    const el = $('#lq'); if (el) el.oninput = () => { q = el.value; const p = el.selectionStart; LABS.landing(); const n = $('#lq'); n.focus(); n.setSelectionRange(p, p); };
    carousel(list); tsInit(); autoScroll('g', 'lscroll'); autoScroll('t', 'tscroll');
    panel();
  };
  // ---------- slow auto-scroll (play / stop) for both carousels ----------
  const play = { g: !matchMedia('(prefers-reduced-motion: reduce)').matches, t: !matchMedia('(prefers-reduced-motion: reduce)').matches };
  function setPlay(k, on) { play[k] = on; document.querySelectorAll('.cplay button[data-k="' + k + '"]').forEach(b => b.classList.toggle('on', (b.dataset.act === 'labs-play') === on)); }
  function autoScroll(k, id) {
    const sc = $('#' + id); if (!sc) return;
    const box = sc.parentElement, SPEED = 32; let pos = sc.scrollLeft, last = performance.now(), hold = 0, hover = false, expect = pos;
    const pause = ms => { hold = performance.now() + ms; };
    ['pointerdown', 'wheel', 'keydown', 'touchstart', 'click'].forEach(ev => box.addEventListener(ev, () => pause(4000), { passive: true }));
    box.addEventListener('pointerenter', () => { hover = true; }); box.addEventListener('pointerleave', () => { hover = false; pause(800); });
    (function tick(now) {
      if (!document.body.contains(sc)) return;
      const dt = Math.min(64, now - last) / 1000; last = now;
      if (Math.abs(sc.scrollLeft - expect) > 2) pos = sc.scrollLeft;           // someone else moved it
      if (play[k] && !hover && now > hold) {
        if (sc.style.scrollSnapType !== 'none') sc.style.scrollSnapType = 'none';
        const max = sc.scrollWidth - sc.clientWidth;
        if (pos >= max - 1) { pos = 0; pause(1800); sc.scrollTo({ left: 0, behavior: 'smooth' }); expect = 0; }
        else { pos = Math.min(max, pos + SPEED * dt); sc.scrollLeft = pos; expect = sc.scrollLeft; }
      } else { pos = sc.scrollLeft; if (sc.style.scrollSnapType) sc.style.scrollSnapType = ''; }
      requestAnimationFrame(tick);
    })(last);
  }
  // a dedicated page (network.html, draw.html ...) starts straight in its own section
  if (window.EMU_PAGE) { homeView = 'catalog'; homeCat = window.EMU_PAGE; homeVendor = ''; homeQ = ''; homeLayer = ''; }
  // ---------- troubleshooting cards ----------
  let tsCat = '';
  const TSF = { Firewall: ['🛡', '#ef4444'], Routing: ['🧭', '#3b82f6'], VPN: ['🔒', '#8b5cf6'], Switching: ['🔀', '#0ea5e9'], Network: ['🌐', '#06b6d4'], 'Server room': ['🗄', '#d97706'], Security: ['🕵', '#f43f5e'], NAT: ['🔁', '#f59e0b'], 'Spanning Tree': ['🌳', '#22c55e'], Wireless: ['📶', '#6366f1'], DHCP: ['📇', '#14b8a6'], DNS: ['🔎', '#ec4899'], Authentication: ['🔑', '#eab308'], Logging: ['📜', '#64748b'], 'High Availability': ['♻', '#10b981'], Performance: ['⚡', '#f97316'], 'Palo Alto': ['🟠', '#fb923c'], FortiGate: ['🟢', '#4ade80'], Cisco: ['🔵', '#38bdf8'] };
  const tshoot = () => {
    const T = window.TSHOOT || [], s = q.trim().toLowerCase(), cats = [...new Set(T.map(x => x.c))];
    const list = T.filter(x => (!tsCat || x.c === tsCat) && (!s || `${x.t} ${x.s} ${x.w} ${x.c}`.toLowerCase().includes(s)));
    return `<div class="lbl lbar"><span>Troubleshooting · issue &amp; rectification <span class="muted">(${list.length} of ${T.length})</span></span><span class="cplay" role="group" aria-label="Auto-scroll"><button class="${play.t ? 'on' : ''}" data-act="labs-play" data-k="t" title="Play slow auto-scroll" aria-label="Play">▶ Play</button><button class="${play.t ? '' : 'on'}" data-act="labs-stop" data-k="t" title="Stop auto-scroll" aria-label="Stop">■ Stop</button></span></div>
    <div class="tsf" role="group" aria-label="Filter by topic"><button class="tsfc${tsCat ? '' : ' on'}" style="--c:#14b8a6" data-act="labs-tscat" data-k=""><i>✨</i>All<small>${T.length} cards</small></button>${cats.map(c => { const m = TSF[c] || ['🧩', '#64748b']; return `<button class="tsfc${tsCat === c ? ' on' : ''}" style="--c:${m[1]}" data-act="labs-tscat" data-k="${esc(c)}"><i>${m[0]}</i>${esc(c)}<small>${T.filter(x => x.c === c).length} cards</small></button>`; }).join('')}</div>
    ${list.length ? `<div class="lcar"><button class="lnav l" data-act="labs-tsprev" aria-label="Previous case">‹</button><div class="lgrid lscroll" id="tscroll" tabindex="0" aria-label="Troubleshooting cases, use left and right arrow keys">${list.map(x => `<div class="card lcard tscard" data-id="${T.indexOf(x)}" data-act="labs-tssel"><span class="lvl b">${esc(x.c)}</span><h3>${esc(x.t)}</h3><p class="muted">${esc(x.s)}</p><div class="lsteps">${x.f.map(() => '<i></i>').join('')}</div><div class="lfoot"><span class="muted">${x.f.length} fix steps</span><span class="row">${tsLabId(T.indexOf(x)) ? `<button class="btn pri sm" data-act="labs-start" data-id="${tsLabId(T.indexOf(x))}">▶ Practice</button>` : ''}<button class="btn sm" data-act="labs-tsinfo" data-id="${T.indexOf(x)}">Fix</button></span></div></div>`).join('')}</div><button class="lnav r" data-act="labs-tsnext" aria-label="Next case">›</button></div>` : '<div class="card soon"><p class="muted">No cases match.</p></div>'}`;
  };
  // Troubleshooting carousel: same centred / scaled / animated behaviour as the guided labs.
  let tsSel = null;
  const tsEls = () => Array.from(document.querySelectorAll('#tscroll .tscard'));
  function tsCentre(id, smooth) { const sc = $('#tscroll'), c = tsEls().find(x => x.dataset.id === id); if (!sc || !c) return; sc.scrollTo({ left: c.offsetLeft - (sc.clientWidth - c.offsetWidth) / 2, behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' }); }
  function tsMark(id) { tsSel = id; tsEls().forEach(x => x.classList.toggle('sel', x.dataset.id === id)); }
  function tsStep(dir) { const ids = tsEls().map(x => x.dataset.id), k = Math.max(0, Math.min(ids.length - 1, ids.indexOf(tsSel) + dir)); tsMark(ids[k]); tsCentre(ids[k], true); }
  function tsInit() {
    const sc = $('#tscroll'); if (!sc) return; const els = tsEls(); if (!els.length) return;
    if (!els.some(x => x.dataset.id === tsSel)) tsSel = els[0].dataset.id;
    tsMark(tsSel); tsCentre(tsSel, false);
    let raf = 0; sc.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const mid = sc.scrollLeft + sc.clientWidth / 2; let best = null, bd = 1e9; tsEls().forEach(c => { const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = c; } }); if (best && best.dataset.id !== tsSel) tsMark(best.dataset.id); }); }, { passive: true });
    sc.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); tsStep(e.key === 'ArrowRight' ? 1 : -1); } });
  }
  // Horizontal carousel: the card nearest the middle is the selected one (centred, larger, animated).
  const cardsEl = () => Array.from(document.querySelectorAll('#lscroll .lcard'));
  function centreOn(id, smooth) {
    const sc = $('#lscroll'), c = cardsEl().find(x => x.dataset.id === id); if (!sc || !c) return;
    const left = c.offsetLeft - (sc.clientWidth - c.offsetWidth) / 2;
    sc.scrollTo({ left, behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' });
  }
  function markSel(id) { selLab = id; cardsEl().forEach(x => x.classList.toggle('sel', x.dataset.id === id)); }
  function nearest() { const sc = $('#lscroll'); if (!sc) return null; const mid = sc.scrollLeft + sc.clientWidth / 2; let best = null, bd = 1e9; cardsEl().forEach(c => { const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = c; } }); return best && best.dataset.id; }
  function carousel(list) {
    const sc = $('#lscroll'); if (!sc) return;
    if (!list.some(d => d.id === selLab)) selLab = (list.find(d => d.id === st.active) || list[0]).id;
    markSel(selLab); centreOn(selLab, false);
    let raf = 0; sc.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const id = nearest(); if (id && id !== selLab) markSel(id); }); }, { passive: true });
    sc.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); } });
  }
  function step(dir) { const ids = cardsEl().map(x => x.dataset.id), k = Math.max(0, Math.min(ids.length - 1, ids.indexOf(selLab) + dir)); markSel(ids[k]); centreOn(ids[k], true); }

  // ---------- running a lab ----------
  function startLab(id) {
    const d = def(id), p = prog(id); st.active = id;
    if (!p.done.some(Boolean) || p.done.every(Boolean)) { st.p[id] = { done: d.steps.map(() => false), v: {}, f: {}, b: { nets: nets().length, rooms: rooms().length } }; }
    persist();
    if (d.where.model) { powerOn(d.where.model, false); if (d.setup) { d.setup(); S.base = JSON.parse(JSON.stringify(S.cfg)); save(); } st.p[id].b.routes = (S.cfg.routes || []).length; st.p[id].b.addrs = (S.cfg.addresses || []).length; authed = true; sessionStorage.setItem('fwemu.auth', '1'); page = 'dashboard'; render(); }
    else { S = { model: null }; save(); window.LAB && (LAB.id = null); window.ROOM && (ROOM.id = null); window.DRAW && (DRAW.id = null); homeView = 'catalog'; homeCat = d.where.cat; homeVendor = ''; homeQ = ''; render(); }
    panel();
  }
  function evaluate() {
    if (!st.active) return false; const d = def(st.active); if (!d) { st.active = null; return false; }
    const p = prog(d.id); if (!p.done.length) p.done = d.steps.map(() => false);
    if (S && S.model && authed && !booting) p.v[page] = 1;
    const ns = nets(), n0 = ns[0];
    if (d.id === 'home-net' && n0 && ns.length > (p.b.nets || 0) && p.f.n0 == null) p.f.n0 = n0.nodes.length;
    const r = rooms()[0]; if (d.id === 'room-cool' && r && r.cool === 'fail' && r.temp > 32) p.f.hot = 1; if (d.id === 'room-ups' && r && r.grid === 'off' && r.racks.some(k => k.powered && hasUps(k) && k.items.some(i => i.eff))) p.f.survived = 1;
    let ch = false; d.steps.forEach((s, k) => { let ok = false; try { ok = !!s.check({ v: p.v, f: p.f, b: p.b }); } catch (e) { } if (ok && !p.done[k]) { p.done[k] = true; ch = true; } });
    if (ch) { persist(); if (p.done.every(Boolean)) toast('🎉 Lab complete: ' + d.title); }
    return ch;
  }
  let hintOpen = false, minimised = false;
  function panel() {
    let el = document.getElementById('lab-panel');
    const d = st.active && def(st.active); if (!d) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('aside'); el.id = 'lab-panel'; el.setAttribute('aria-label', 'Guided lab'); document.body.appendChild(el); }
    const p = prog(d.id), cur = p.done.findIndex(x => !x), fin = cur < 0;
    el.className = minimised ? 'min' : '';
    el.innerHTML = `<div class="lph"><b>🧪 ${esc(d.title)}</b><span class="lpb"><button class="btn sm" data-act="labs-min" title="${minimised ? 'Expand' : 'Minimise'}" aria-label="${minimised ? 'Expand lab' : 'Minimise lab'}">${minimised ? '▴' : '▾'}</button><button class="btn sm" data-act="labs-exit" title="Exit lab" aria-label="Exit lab">✕</button></span></div>
      <div class="lpbar"><i style="width:${Math.round(p.done.filter(Boolean).length / d.steps.length * 100)}%"></i></div>
      ${minimised ? '' : `<ol class="lpl">${d.steps.map((s, k) => `<li class="${p.done[k] ? 'y' : k === cur ? 'now' : ''}"><span>${p.done[k] ? '✔' : k + 1}</span><div>${esc(s.t)}${k === cur && hintOpen ? `<div class="lph2">${esc(s.h)}</div>` : ''}</div></li>`).join('')}</ol>
      <div class="row">${fin ? '<b class="acc">All steps done 🎉</b>' : `<button class="btn sm" data-act="labs-hint">${hintOpen ? 'Hide hint' : 'Show hint'}</button><button class="btn sm" data-act="labs-skip" title="Mark the current step done">Skip step</button>`}<button class="btn sm" data-act="labs-home">${fin ? 'Back to labs' : 'Labs home'}</button></div>`}`;
  }
  setInterval(() => { if (!st.active) return; const ch = evaluate(); if (ch) panel(); else if (!document.getElementById('lab-panel')) panel(); }, 1000);

  // ---------- actions ----------
  LABS.act = (a, d) => {
    switch (a) {
      case 'labs-start': startLab(d.id); break;
      case 'labs-sel': markSel(d.id); centreOn(d.id, true); break;
      case 'labs-prev': step(-1); break;
      case 'labs-next': step(1); break;
      case 'labs-reset': delete st.p[d.id]; if (st.active === d.id) st.active = null; persist(); LABS.landing(); break;
      case 'labs-dev': powerOn(d.id, true); doBoot(); break;
      case 'labs-tsinfo': { const x = window.TSHOOT[+d.id]; let dl = document.getElementById('tsdlg'); if (!dl) { dl = document.createElement('dialog'); dl.id = 'tsdlg'; dl.addEventListener('click', e => { if (e.target === dl || e.target.dataset.x === 'close') dl.close(); }); document.body.appendChild(dl); }
        dl.innerHTML = `<div style="padding:18px"><span class="lvl b">${esc(x.c)}</span><h3 style="margin:6px 0 10px">${esc(x.t)}</h3><dl class="kv" style="grid-template-columns:1fr"><dt>Issue</dt><dd>${esc(x.s)}</dd><dt>Likely cause</dt><dd>${esc(x.w)}</dd><dt>Rectification</dt><dd><ol style="margin:2px 0 0;padding-left:18px">${x.f.map(y => `<li>${esc(y)}</li>`).join('')}</ol></dd></dl><div style="text-align:right;margin-top:14px"><button class="btn" data-x="close">Close</button></div></div>`; dl.showModal(); break; }
      case 'labs-tssel': tsMark(d.id); tsCentre(d.id, true); break;
      case 'labs-play': setPlay(d.k, true); break;
      case 'labs-stop': setPlay(d.k, false); break;
      case 'labs-tsprev': tsStep(-1); break;
      case 'labs-tsnext': tsStep(1); break;
      case 'labs-tscat': tsCat = d.k || ''; LABS.landing(); break;
      case 'labs-open': if (d.k === 'resume') { const r = recent()[0]; if (r) { powerOn(r, true); doBoot(); } break; } homeView = 'catalog'; homeCat = d.k; homeVendor = ''; homeQ = ''; localStorage.setItem('emu.cat', d.k); render(); break;
      case 'labs-hint': hintOpen = !hintOpen; panel(); break;
      case 'labs-min': minimised = !minimised; panel(); break;
      case 'labs-skip': { const p = prog(st.active), k = p.done.findIndex(x => !x); if (k >= 0) { p.done[k] = true; persist(); panel(); } break; }
      case 'labs-exit': st.active = null; persist(); panel(); break;
      case 'labs-home': { if (window.EMU_PAGE) { if (S && S.model) powerOff(); location.href = 'index.html'; break; } const was = st.active; if (S && S.model) powerOff(); window.LAB && (LAB.id = null); window.ROOM && (ROOM.id = null); window.DRAW && (DRAW.id = null); homeView = 'landing'; if (def(was) && prog(was).done.every(Boolean)) st.active = null; persist(); render(); break; }
      case 'labs-landing': if (window.EMU_PAGE) { location.href = 'index.html'; break; } homeView = 'landing'; window.LAB && (LAB.id = null); window.ROOM && (ROOM.id = null); window.DRAW && (DRAW.id = null); render(); break;
    }
  };
})();
