'use strict';
/* Troubleshooting use-case cards: issue -> diagnosis -> rectification. Rendered by labs.js on the home page. */
window.TSHOOT = [
  { c: 'Firewall', t: 'LAN users cannot reach the internet', s: 'Pings to 8.8.8.8 fail from every LAN PC; the firewall itself can ping out.', w: 'No accept policy from LAN to WAN, or NAT is off so private addresses leave the WAN port.', f: ['Open Firewall Policy and look for a LAN → WAN rule.', 'Create or enable it with action ACCEPT and NAT on.', 'Check Forward Traffic logs for the flow.'] },
  { c: 'Firewall', t: 'A new allow policy never matches', s: 'You added an ACCEPT rule but traffic is still denied.', w: 'Policies match top-down. An earlier deny, or the implicit deny, is hit first.', f: ['Open the policy list and find the first rule matching the flow.', 'Move your rule above it.', 'Confirm with Policy Tester / Policy Match Test.'] },
  { c: 'Firewall', t: 'Published web server unreachable from outside', s: 'Internet clients time out on the public IP for the DMZ web server.', w: 'Missing inbound policy or port-forward, or the service list excludes HTTP/HTTPS.', f: ['Create a WAN → DMZ policy to the server address object.', 'Allow only HTTP and HTTPS services.', 'Verify the server\'s default gateway is the firewall DMZ address.'] },
  { c: 'Firewall', t: 'Policy blocks too much after a deny rule', s: 'Everyone in the LAN lost access after a "block social media" rule.', w: 'The deny uses source "all" or destination "all" instead of a specific object.', f: ['Edit the rule and restrict the source/destination address objects.', 'Re-test an unrelated flow.', 'Review logs to confirm only the intended flow is denied.'] },
  { c: 'Firewall', t: 'Policy references a deleted address object', s: 'Edit or delete fails with "object in use".', w: 'The address is referenced by a policy or address group.', f: ['Find policies and groups that use the object.', 'Replace it with another object or remove it there first.', 'Then delete the unused object.'] },
  { c: 'Routing', t: 'Remote subnet 10.50.0.0/16 unreachable', s: 'Pings to 10.50.x.x leave via the default route and are lost.', w: 'No static route for the remote network.', f: ['Add a static route: 10.50.0.0/16 via the next-hop on the LAN side.', 'Make sure the gateway is in an interface subnet.', 'Ping again and check the route table.'] },
  { c: 'Routing', t: 'Route exists but traffic still fails', s: 'The static route is listed, yet the destination does not answer.', w: 'Wrong outgoing interface, gateway in the wrong subnet, or the route is disabled.', f: ['Check the route status is enabled.', 'Verify the gateway is reachable on the chosen interface.', 'Check the return path: the remote device needs a route back.'] },
  { c: 'Routing', t: 'Asymmetric routing drops sessions', s: 'TCP sessions start then reset; one direction is seen by the firewall only.', w: 'Reply traffic returns via a different path or gateway.', f: ['Trace both directions and compare gateways.', 'Fix the return route or default gateway on the server.', 'Avoid two default routes with the same distance.'] },
  { c: 'Routing', t: 'WAN failover does not trigger', s: 'wan1 is down but users stay offline.', w: 'No backup default route, or its distance is equal/lower than the primary.', f: ['Add a second 0.0.0.0/0 route via wan2.', 'Give it a higher distance (e.g. 20 vs 10).', 'Allow LAN → wan2 in the policy and enable NAT.'] },
  { c: 'VPN', t: 'IPsec tunnel stays down', s: 'Tunnel status is down and logs show negotiation failures.', w: 'Pre-shared key, remote gateway or proposals do not match on both ends.', f: ['Check the remote gateway IP and local WAN interface.', 'Set the same strong PSK on both sides (not "changeme").', 'Match phase 1/2 proposals and subnets, then bring the tunnel up.'] },
  { c: 'VPN', t: 'Tunnel up but no traffic passes', s: 'Phase 1 is established; pings across the tunnel fail.', w: 'Missing policy or route for the tunnel subnets, or mismatched selectors.', f: ['Add policies LAN → tunnel and tunnel → LAN.', 'Add a route to the remote subnet via the tunnel.', 'Confirm both ends list mirrored local/remote subnets.'] },
  { c: 'VPN', t: 'VPN user cannot log in', s: 'Remote user is rejected with an authentication error.', w: 'User disabled, not in the VPN group, or wrong password.', f: ['Open Users and check the account is enabled.', 'Make sure it belongs to the group used by the VPN/policy.', 'Reset the password and retry.'] },
  { c: 'Switching', t: 'Two PCs on the same VLAN cannot talk', s: 'Hosts on VLAN 10 on different switches do not ping each other.', w: 'The trunk between the switches does not allow VLAN 10, or ports are in the wrong VLAN.', f: ['Check each access port is in VLAN 10.', 'Make the uplink a trunk and allow VLAN 10.', 'Verify MACs appear in the MAC table on both sides.'] },
  { c: 'Switching', t: 'Port is up but a host has no link', s: 'LED is off for a port you expected to be active.', w: 'Port is administratively shut down, or nothing is connected.', f: ['Check Ports page for status "disabled".', 'CLI: interface <port> → no shutdown.', 'Check cable/host and speed/duplex.'] },
  { c: 'Switching', t: 'Cannot reach the switch management IP', s: 'Web GUI and SSH to the switch time out.', w: 'Management VLAN/IP wrong, mgmt interface shut, or your PC is in another subnet.', f: ['Verify the management IP, mask and gateway.', 'Make sure the management VLAN interface is not shut.', 'Place your PC in the same subnet or add a route.'] },
  { c: 'Switching', t: 'Wrong switch becomes the STP root', s: 'An access switch is root and traffic takes a long path.', w: 'Default priorities tie and the lowest MAC wins.', f: ['Set a low priority (4096) on the core switch.', 'Set a higher priority on access switches.', 'Confirm "Root bridge: This switch" on the core.'] },
  { c: 'Switching', t: 'Voice and data share one broadcast domain', s: 'IP phones get data-VLAN addresses and sound choppy.', w: 'Phone ports left in the default VLAN with no voice VLAN.', f: ['Create a VOICE VLAN (e.g. 20).', 'Put phone ports in it, or tag it on the trunk.', 'Keep PCs in the data VLAN.'] },
  { c: 'Switching', t: 'Switch config lost after a reboot', s: 'VLANs and port settings vanish when the switch restarts.', w: 'Running config was never saved to startup.', f: ['CLI: write memory / copy running-config startup-config.', 'Check the "unsaved changes" indicator is cleared.', 'Back up the config.'] },
  { c: 'Network', t: 'Host gets a 169.254.x.x address', s: 'A PC shows an APIPA address and has no connectivity.', w: 'No DHCP server reachable, or the DHCP pool is exhausted.', f: ['Run DHCP in the Virtual Network builder.', 'Confirm a DHCP server/gateway is on that VLAN.', 'Enlarge the pool or release old leases.'] },
  { c: 'Network', t: 'Two devices share the same IP', s: 'Intermittent connectivity; ARP flaps between two MACs.', w: 'Duplicate static address.', f: ['Identify both devices from the MAC table.', 'Assign a unique address to one of them.', 'Reserve static addresses outside the DHCP pool.'] },
  { c: 'Network', t: 'Name resolves but sites do not open', s: 'ping 8.8.8.8 works, ping google.com fails.', w: 'DNS servers are wrong or unreachable.', f: ['Set valid DNS servers (e.g. 1.1.1.1 and 8.8.8.8).', 'Allow DNS (UDP/TCP 53) in the policy.', 'Test again by name.'] },
  { c: 'Network', t: 'Internet down after one device powers off', s: 'Whole building offline after a single device fails.', w: 'A single point of failure in the path (core switch, firewall or modem).', f: ['Use Virtual Network to find the device in every path.', 'Add a redundant link or second device.', 'Re-test by powering the primary off.'] },
  { c: 'Server room', t: 'Racks shut down in a power cut', s: 'Mains fails and servers go dark immediately.', w: 'No UPS in the rack or its battery is empty.', f: ['Mount a UPS in each rack.', 'Size it for the total load.', 'Restore mains so the battery recharges.'] },
  { c: 'Server room', t: 'Room temperature keeps climbing', s: 'Temperature passes 32 °C and devices throttle.', w: 'Cooling has failed or is undersized for the heat load.', f: ['Restore cooling.', 'Move or remove heat-heavy equipment.', 'Add cooling capacity and keep blanking panels in place.'] },
  { c: 'Security', t: 'Admin page reachable from the internet', s: 'HTTP/HTTPS admin answers on the WAN address.', w: 'Administrative access is enabled on a WAN interface.', f: ['Remove HTTP/HTTPS/SSH from WAN interface access.', 'Use a VPN or management network instead.', 'Change default passwords.'] },
];

/* Hands-on practice labs for the cards above, keyed by card index. A lab either names an existing guided lab
   ({ lab: id }) or breaks a fresh device config (setup) and lists steps whose check() detects the fix. */
(() => {
  const F = '60F', SW = 'CS-1000-24T';
  const dev = m => !!(typeof S !== 'undefined' && S && S.model === m && S.cfg);
  const pol = n => S.cfg.policies.find(p => p.name === n);
  const addPol = (o, top) => { const base = S.cfg.policies[0], id = Math.max(0, ...S.cfg.policies.map(p => p.id)) + 1; const p = Object.assign({}, base, { id, status: 'enable', action: 'accept' }, o); top ? S.cfg.policies.unshift(p) : S.cfg.policies.push(p); };
  const mine = p => !['LAN-to-Internet', 'Allow-Web-DMZ', 'Block-All-Temp', 'Block-Social', 'App-Access'].includes(p.name);
  const nonUp = () => S.cfg.interfaces.filter(p => p.role !== 'uplink');
  const ups = () => S.cfg.interfaces.filter(p => p.role === 'uplink');
  const priv = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/;
  const view = (t, h, pg) => ({ t, h, check: c => c.v[pg] });
  window.TSLABS = {
    0: { model: F, setup: () => { const p = pol('LAN-to-Internet'); p.status = 'disable'; p.nat = false; }, steps: [
      view('Open Firewall Policy', 'Policy & Objects → Firewall Policy.', 'policies'),
      { t: 'Enable the LAN → WAN policy', h: 'Edit LAN-to-Internet and set status Enabled.', check: () => dev(F) && pol('LAN-to-Internet') && pol('LAN-to-Internet').status === 'enable' },
      { t: 'Turn NAT back on', h: 'Same policy: tick NAT so private addresses are translated.', check: () => dev(F) && pol('LAN-to-Internet') && pol('LAN-to-Internet').nat === true } ] },
    1: { model: F, setup: () => addPol({ name: 'Block-All-Temp', action: 'deny', srcaddr: ['all'], dstaddr: ['all'], service: ['ALL'] }, true), steps: [
      view('Open Firewall Policy', 'Policy & Objects → Firewall Policy. Note the first rule.', 'policies'),
      { t: 'Create a new allow policy', h: 'Create New with your own name, LAN → wan1, action ACCEPT.', check: () => dev(F) && S.cfg.policies.some(p => mine(p) && p.action === 'accept') },
      { t: 'Make it match first', h: 'Move your rule above Block-All-Temp, or disable / delete the temporary deny.', check: () => { if (!dev(F)) return false; const P = S.cfg.policies, d = P.findIndex(p => p.name === 'Block-All-Temp'), a = P.findIndex(p => mine(p) && p.action === 'accept'); return a >= 0 && (d < 0 || P[d].status !== 'enable' || a < d); } } ] },
    2: { model: F, setup: () => { S.cfg.policies = S.cfg.policies.filter(p => p.name !== 'Allow-Web-DMZ'); }, steps: [
      { t: 'Create an inbound policy to the web server', h: 'wan1 → dmz, destination Web-Server, action ACCEPT.', check: () => dev(F) && S.cfg.policies.some(p => p.action === 'accept' && p.status === 'enable' && (p.srcintf || []).includes('wan1') && (p.dstaddr || []).includes('Web-Server')) },
      { t: 'Allow only HTTP and HTTPS', h: 'Choose the HTTP and HTTPS services instead of ALL.', check: () => dev(F) && S.cfg.policies.some(p => (p.dstaddr || []).includes('Web-Server') && !(p.service || []).includes('ALL') && ((p.service || []).includes('HTTP') || (p.service || []).includes('HTTPS'))) } ] },
    3: { model: F, setup: () => addPol({ name: 'Block-Social', action: 'deny', srcaddr: ['all'], dstaddr: ['all'], service: ['ALL'] }, true), steps: [
      view('Open Firewall Policy', 'Policy & Objects → Firewall Policy: spot the over-broad deny.', 'policies'),
      { t: 'Narrow the deny rule', h: 'Edit Block-Social so the source or destination is a specific object (e.g. LAN-subnet → google-dns), or disable it.', check: () => { if (!dev(F)) return false; const p = pol('Block-Social'); return !p || p.status !== 'enable' || !((p.srcaddr || []).includes('all') && (p.dstaddr || []).includes('all')); } },
      view('Confirm in Forward Traffic', 'Log & Report → Forward Traffic.', 'logs') ] },
    4: { model: F, setup: () => { S.cfg.addresses.push({ name: 'App-Server', type: 'ipmask', value: '192.168.1.50/32' }); addPol({ name: 'App-Access', dstaddr: ['App-Server'] }); }, steps: [
      { t: 'Try to delete App-Server and read the error', h: 'Policy & Objects → Addresses → delete App-Server. It is in use.', check: c => c.v.addresses },
      { t: 'Remove the reference, then the object', h: 'Edit policy App-Access to use another destination (or delete it), then delete App-Server.', check: () => dev(F) && !S.cfg.addresses.some(a => a.name === 'App-Server') && !S.cfg.policies.some(p => (p.dstaddr || []).concat(p.srcaddr || []).includes('App-Server')) } ] },
    5: { model: F, setup: () => {}, steps: [
      view('Open Static Routes', 'Network → Static Routes: only the default route exists.', 'routes'),
      { t: 'Add a route to 10.50.0.0/16', h: 'Gateway on the LAN side, e.g. 192.168.1.254, device internal1.', check: () => dev(F) && S.cfg.routes.some(r => r.dst === '10.50.0.0/16' && r.status !== 'disable') } ] },
    6: { model: F, setup: () => { S.cfg.routes.push({ id: 2, dst: '10.50.0.0/16', gw: '172.31.9.1', dev: 'internal1', status: 'disable', distance: 10 }); }, steps: [
      view('Open Static Routes', 'Network → Static Routes.', 'routes'),
      { t: 'Enable the route', h: 'Edit the 10.50.0.0/16 route and set status Enabled.', check: () => dev(F) && S.cfg.routes.some(r => r.dst === '10.50.0.0/16' && r.status !== 'disable') },
      { t: 'Fix the gateway', h: '172.31.9.1 is not in the LAN subnet. Use a gateway such as 192.168.1.254.', check: () => dev(F) && S.cfg.routes.some(r => r.dst === '10.50.0.0/16' && /^192\.168\.1\./.test(r.gw)) } ] },
    7: { model: F, setup: () => { S.cfg.routes.push({ id: 2, dst: '0.0.0.0/0', gw: '198.51.100.1', dev: 'wan2', status: 'enable', distance: 10 }); }, steps: [
      view('Open Static Routes', 'Two default routes share distance 10 — traffic can leave on either WAN.', 'routes'),
      { t: 'Break the tie', h: 'Give the wan2 default route a higher distance (e.g. 20) so wan1 is preferred.', check: () => { if (!dev(F)) return false; const d = S.cfg.routes.filter(r => r.dst === '0.0.0.0/0'); return d.length >= 2 && new Set(d.map(r => +r.distance)).size === d.length; } } ] },
    8: { model: F, setup: () => { S.cfg.interfaces.find(i => i.name === 'wan1').status = 'down'; }, steps: [
      view('Open Static Routes', 'wan1 is down and there is no backup route.', 'routes'),
      { t: 'Add a backup default route on wan2', h: '0.0.0.0/0 via 198.51.100.1, device wan2, distance 20.', check: () => dev(F) && S.cfg.routes.some(r => r.dst === '0.0.0.0/0' && r.dev === 'wan2' && +r.distance > 10) },
      { t: 'Allow LAN → wan2 with NAT', h: 'Create a policy internal1 → wan2, ACCEPT, NAT on.', check: () => dev(F) && S.cfg.policies.some(p => p.action === 'accept' && p.nat && p.status === 'enable' && (p.dstintf || []).includes('wan2')) } ] },
    9: { model: F, setup: () => { Object.assign(S.cfg.vpn[0], { remote: '198.51.100.99', psk: 'changeme' }); }, steps: [
      view('Open IPsec Tunnels', 'VPN → IPsec Tunnels: HQ-to-Branch is down.', 'vpn'),
      { t: 'Correct the remote gateway', h: 'The peer is 198.51.100.50.', check: () => dev(F) && S.cfg.vpn[0].remote === '198.51.100.50' },
      { t: 'Set a strong pre-shared key', h: 'At least 12 characters, not "changeme".', check: () => dev(F) && S.cfg.vpn[0].psk && S.cfg.vpn[0].psk !== 'changeme' && S.cfg.vpn[0].psk.length >= 12 } ] },
    10: { model: F, setup: () => { Object.assign(S.cfg.vpn[0], { psk: 'Str0ng-Shared-Key', status: 'up' }); }, steps: [
      { t: 'Add an address for the remote subnet', h: 'Addresses → Create New: Branch-LAN, 172.16.0.0/16.', check: () => dev(F) && S.cfg.addresses.some(a => a.value === '172.16.0.0/16') },
      { t: 'Allow traffic to it', h: 'Firewall Policy: LAN-subnet → Branch-LAN, ACCEPT.', check: () => dev(F) && S.cfg.policies.some(p => p.action === 'accept' && p.status === 'enable' && (p.dstaddr || []).some(n => (S.cfg.addresses.find(a => a.name === n) || {}).value === '172.16.0.0/16')) },
      { t: 'Route the subnet', h: 'Static Routes: 172.16.0.0/16 toward the tunnel / peer.', check: () => dev(F) && S.cfg.routes.some(r => r.dst === '172.16.0.0/16') } ] },
    11: { model: F, setup: () => { Object.assign(S.cfg.users[0], { status: 'disable', group: 'Guests' }); }, steps: [
      view('Open User Definition', 'User & Authentication → User Definition: jsmith cannot log in.', 'users'),
      { t: 'Enable jsmith', h: 'Edit the user and set status Enabled.', check: () => dev(F) && S.cfg.users[0].status === 'enable' },
      { t: 'Put jsmith in VPN-Users', h: 'Change the group back to VPN-Users.', check: () => dev(F) && S.cfg.users[0].group === 'VPN-Users' } ] },
    12: { model: SW, setup: () => { ups().forEach(p => { p.mode = 'access'; p.vlan = 1; }); nonUp()[1].vlan = 20; }, steps: [
      view('Open Ports', 'Layer 2 → Ports: compare modes and VLANs.', 'interfaces'),
      { t: 'Put the second access port back in VLAN 10', h: 'Edit the second non-uplink port: access, VLAN 10.', check: () => dev(SW) && nonUp()[1].vlan === 10 },
      { t: 'Make the uplinks trunks', h: 'Set every uplink port to mode trunk.', check: () => dev(SW) && ups().every(p => p.mode === 'trunk') } ] },
    13: { model: SW, setup: () => { nonUp()[2].status = 'down'; }, steps: [
      view('Open Ports', 'Layer 2 → Ports: find the disabled port.', 'interfaces'),
      { t: 'Bring the third access port up', h: 'Edit it and set status up. CLI: no shutdown.', check: () => dev(SW) && nonUp()[2].status === 'up' } ] },
    14: { model: SW, setup: () => { Object.assign(S.cfg.mgmt, { ip: '10.99.99.2', shut: true }); }, steps: [
      { t: 'Open System', h: 'System → System shows the management settings.', check: c => c.v.settings },
      { t: 'Restore the management IP', h: 'Use an address in 192.168.1.0/24, e.g. 192.168.1.2.', check: () => dev(SW) && /^192\.168\.1\./.test(S.cfg.mgmt.ip) },
      { t: 'Un-shut the management interface', h: 'CLI: interface vlan 1 → no shutdown.', check: () => dev(SW) && !S.cfg.mgmt.shut } ] },
    15: { model: SW, setup: () => { S.cfg.stp.priority = 61440; }, steps: [
      view('Open Spanning Tree', 'Layer 2 → Spanning Tree: priority is 61440.', 'stp'),
      { t: 'Make this switch the root', h: 'Set the bridge priority to 4096.', check: () => dev(SW) && S.cfg.stp.priority <= 4096 } ] },
    16: { model: SW, setup: () => { S.cfg.vlans = S.cfg.vlans.filter(v => v.id !== 20); S.cfg.interfaces.forEach(p => { if (p.vlan === 20) p.vlan = 1; }); }, steps: [
      { t: 'Create VLAN 20 named VOICE', h: 'Layer 2 → VLANs.', check: () => dev(SW) && S.cfg.vlans.some(v => v.id === 20) },
      { t: 'Put two phone ports in VLAN 20', h: 'Layer 2 → Ports: access mode, VLAN 20.', check: () => dev(SW) && nonUp().filter(p => p.vlan === 20 && p.mode === 'access').length >= 2 } ] },
    17: { model: SW, setup: () => { S.cfg.vlans.push({ id: 99, name: 'NEW-VLAN', status: 'active' }); S.cfg.saved = false; }, steps: [
      { t: 'Save the running config', h: 'CLI: write memory (or copy running-config startup-config). The GUI shows unsaved changes.', check: () => dev(SW) && S.cfg.saved === true } ] },
    18: { lab: 'home-net' }, 21: { lab: 'ent-net' }, 22: { lab: 'room-ups' }, 23: { lab: 'room-cool' },
    19: { model: F, setup: () => { S.cfg.interfaces.find(i => i.name === 'dmz').ip = S.cfg.interfaces.find(i => i.role === 'lan').ip; }, steps: [
      view('Open Interfaces', 'Network → Interfaces: dmz and the LAN port use the same address.', 'interfaces'),
      { t: 'Give dmz its own address', h: 'Set dmz back to 10.10.10.1/24.', check: () => dev(F) && S.cfg.interfaces.find(i => i.name === 'dmz').ip !== S.cfg.interfaces.find(i => i.role === 'lan').ip } ] },
    20: { model: F, setup: () => { S.cfg.dns1 = '10.255.255.1'; S.cfg.dns2 = '10.255.255.2'; }, steps: [
      view('Open DNS', 'Network → DNS.', 'dns'),
      { t: 'Use public DNS servers', h: 'Primary 1.1.1.1, secondary 8.8.8.8.', check: () => dev(F) && S.cfg.dns1 && S.cfg.dns2 && !priv.test(S.cfg.dns1) && !priv.test(S.cfg.dns2) } ] },
    24: { model: F, setup: () => { Object.assign(S.cfg.interfaces.find(i => i.name === 'wan1'), { access: ['ping', 'fgfm', 'https', 'http', 'ssh'] }); }, steps: [
      view('Open Interfaces', 'Network → Interfaces: wan1 allows admin protocols.', 'interfaces'),
      { t: 'Remove HTTP, HTTPS and SSH from wan1', h: 'Edit wan1 and untick administrative access, keep ping if you like.', check: () => dev(F) && !S.cfg.interfaces.find(i => i.name === 'wan1').access.some(a => ['http', 'https', 'ssh'].includes(a)) } ] },
  };
})();
