'use strict';
/* Network switch vendors for Emulator Lab: Cisco, Aruba, HP, D-Link, TP-Link, Ruijie.
   Unofficial training emulator - not affiliated with any of these vendors. Models, versions and
   outputs are approximate and for learning only; no vendor firmware or assets are included.

   One shared Layer-2 engine (ports, VLANs, trunks, MAC table, management IP) drives three CLI dialects:
     ios  - Cisco IOS family: Cisco, Ruijie, TP-Link (JetStream)
     pc   - ProCurve family:  HP, Aruba (AOS-S)
     dl   - D-Link DGS CLI
   Each vendor registers with category 'switch'; the home page picks them up automatically. */
(() => {
  // ---------- shared helpers ----------
  const OUI = ['00:50:56', '3c:52:82', 'a4:bb:6d', '00:1b:21', 'f4:8e:38', '00:0c:29', 'b8:27:eb', '00:e0:4c', '64:00:6a', 'd8:cb:8a'];
  const hex2 = () => rnd(0, 255).toString(16).padStart(2, '0');
  const newMac = () => `${pick(OUI)}:${hex2()}:${hex2()}:${hex2()}`;
  const fmtMac = (m, st) => { const h = m.replace(/:/g, ''); return st === 'dot' ? `${h.slice(0, 4)}.${h.slice(4, 8)}.${h.slice(8)}` : st === 'hp' ? `${h.slice(0, 6)}-${h.slice(6)}` : st === 'dash' ? m.toUpperCase().replace(/:/g, '-') : m.replace(/:/g, '-'); };
  const VD = () => V();
  const vids = () => S.cfg.vlans.map(v => v.id).sort((a, b) => a - b);
  const vlan = id => S.cfg.vlans.find(v => v.id === id);
  const ifc = n => S.cfg.interfaces.find(i => i.name === n);
  const tagList = p => p.mode === 'trunk' ? (p.allowed === 'all' ? vids() : p.allowed.filter(v => vids().includes(v))) : [];
  const untag = p => p.mode === 'trunk' ? p.native : p.vlan;
  const memb = id => ({ u: S.cfg.interfaces.filter(p => untag(p) === id), t: S.cfg.interfaces.filter(p => p.mode === 'trunk' && p.native !== id && tagList(p).includes(id)) });
  const oper = p => p.status === 'down' ? 'disabled' : p.link ? 'connected' : 'notconnect';
  const isUp = p => p.status === 'up' && p.link;
  const parseNums = s => { const out = []; for (const t of String(s).split(',')) { const m = /^\s*(\d+)(?:\s*-\s*(\d+))?\s*$/.exec(t); if (!m) return null; const a = +m[1], b = m[2] ? +m[2] : a; if (b < a || b - a > 4094) return null; for (let k = a; k <= b; k++) out.push(k); } return out; };
  const fmtNums = a => { const s = [...new Set(a)].sort((x, y) => x - y), r = []; for (let i = 0; i < s.length;) { let j = i; while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++; r.push(j > i ? `${s[i]}-${s[j]}` : `${s[i]}`); i = j + 1; } return r.join(','); };
  const chg = msg => { addLog('event', 'config', msg); termPush('cfg', { msg }); };
  const upN = () => S.cfg.interfaces.filter(isUp).length;
  const pre = (a, ...r) => r.some(w => a.toLowerCase().startsWith(w));

  function setAllowed(p, op, list) {
    const cur = p.allowed === 'all' ? vids() : [...p.allowed];
    if (op === 'all') p.allowed = 'all'; else if (op === 'none') p.allowed = []; else if (op === 'set') p.allowed = [...new Set(list)].sort((a, b) => a - b);
    else if (op === 'add') p.allowed = [...new Set([...cur, ...list])].sort((a, b) => a - b); else if (op === 'remove') p.allowed = cur.filter(v => !list.includes(v));
    else if (op === 'except') p.allowed = vids().filter(v => !list.includes(v));
  }
  function addVlan(id, name) { if (!vlan(id)) S.cfg.vlans.push({ id, name: name || (id === 1 ? VD().defVlan : 'VLAN' + String(id).padStart(4, '0')), status: 'active' }); }
  function delVlan(id) { S.cfg.vlans = S.cfg.vlans.filter(v => v.id !== id); S.cfg.interfaces.forEach(p => { if (p.vlan === id) p.vlan = 1; if (p.native === id) p.native = 1; }); S.cfg.macs = S.cfg.macs.filter(m => m.vlan !== id); }
  function setUntagged(p, id) { if (p.mode === 'trunk') p.native = id; else p.vlan = id; }
  function setTagged(p, id) { p.mode = 'trunk'; if (p.allowed !== 'all' && !p.allowed.includes(id)) setAllowed(p, 'add', [id]); }
  function dropFrom(p, id) { if (untag(p) === id) { if (p.mode === 'trunk') p.native = 1; else p.vlan = 1; } if (p.mode === 'trunk') setAllowed(p, 'remove', [id]); }
  const prefixOf = m => maskPrefix(m) ?? 24;
  function seedMacs(cfg) {
    const out = [];
    cfg.interfaces.filter(p => p.link).forEach(p => {
      if (p.mode === 'trunk') [1, 10, 20, 30].slice(0, 3).forEach(v => out.push({ mac: newMac(), vlan: v, port: p.name, type: 'dynamic' }));
      else for (let k = 0, n = rnd(1, 2); k < n; k++) out.push({ mac: newMac(), vlan: p.vlan, port: p.name, type: 'dynamic' });
    });
    return out;
  }
  // ---------- live console log (shown as a terminal window on the dashboard) ----------
  const TS = { m: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] };
  function stamp(style) {
    const d = new Date(), p2 = n => String(n).padStart(2, '0'), hms = `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
    return style === 'cisco' ? `*${TS.m[d.getMonth()]} ${String(d.getDate()).padStart(2)} ${hms}.${String(d.getMilliseconds()).padStart(3, '0')}:`
      : style === 'pc' ? `${p2(d.getMonth() + 1)}/${p2(d.getDate())}/${String(d.getFullYear()).slice(2)} ${hms}`
      : style === 'dl' ? `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${hms}`
      : `${TS.m[d.getMonth()]} ${p2(d.getDate())} ${d.getFullYear()} ${hms}`;
  }
  const logStyle = () => { const v = MODELS[S.model].v; return v === 'hp-sw' || v === 'aruba-sw' ? 'pc' : v === 'dlink-sw' ? 'dl' : v === 'tplink-sw' ? 'tp' : 'cisco'; };
  // one realistic-looking message per call, in the dialect of the vendor
  function logLine(kind, a = {}) {
    const st = logStyle(), t = stamp(st), P = a.port || 'Gi1/0/1';
    const T = {
      mac: { cisco: `%SW_MATM-6-MACFLAP_NOTIF: Learned host ${a.mac} on port ${P} in vlan ${a.vlan}`, pc: `I ${t} 00435 ports: MAC ${a.mac} learned on port ${P}, VLAN ${a.vlan}`, dl: `INFO(6) MAC ${a.mac} learned on port ${P} VLAN ${a.vlan}`, tp: `[INFO] MAC ${a.mac} learned on ${P}, VLAN ${a.vlan}` },
      stp: { cisco: `%SPANTREE-5-TOPOTRAP: Topology Change Trap for vlan ${a.vlan}`, pc: `I ${t} 00841 stp: topology change on port ${P}`, dl: `INFO(6) Topology changed, port ${P} forwarding`, tp: `[INFO] STP topology change detected on ${P}` },
      snmp: { cisco: '%SNMP-5-COLDSTART: SNMP poll from 192.168.1.50', pc: `I ${t} 00071 snmp: GET request from 192.168.1.50`, dl: 'INFO(6) SNMP GET from 192.168.1.50', tp: '[INFO] SNMP GET request from 192.168.1.50' },
      auth: { cisco: '%SEC_LOGIN-5-LOGIN_SUCCESS: Login Success [user: admin] [Source: 192.168.1.20] [localport: 22]', pc: `I ${t} 00157 mgr: admin logged in from 192.168.1.20`, dl: 'INFO(6) Successful login through Web (Username: admin, IP: 192.168.1.20)', tp: '[INFO] admin login from 192.168.1.20 (WEB)' },
      cpu: { cisco: `%SYS-6-CPUHOG: CPU ${a.cpu}%, memory ${a.mem}% used`, pc: `I ${t} 00600 system: CPU ${a.cpu}% memory ${a.mem}%`, dl: `INFO(6) CPU utilization ${a.cpu}%, memory ${a.mem}%`, tp: `[INFO] CPU ${a.cpu}% MEM ${a.mem}%` },
      poe: { cisco: `%ILPOWER-5-POWER_GRANTED: Interface ${P}: Power granted ${a.w} W`, pc: `I ${t} 00800 poe: port ${P} delivering ${a.w} W`, dl: `INFO(6) PoE port ${P} power ${a.w} W`, tp: `[INFO] PoE ${P}: ${a.w} W delivered` },
      cfg: { cisco: `%SYS-5-CONFIG_I: Configured from web by admin (${a.msg || 'change'})`, pc: `I ${t} 00157 mgr: configuration changed by admin (${a.msg || 'change'})`, dl: `INFO(6) Configuration changed by admin: ${a.msg || 'change'}`, tp: `[NOTICE] Configuration changed: ${a.msg || 'change'}` },
      boot: { cisco: `%SYS-5-RESTART: System restarted -- ${a.msg || ''}`, pc: `I ${t} 00061 system: ${a.msg || 'system started'}`, dl: `INFO(6) ${a.msg || 'System started'}`, tp: `[NOTICE] ${a.msg || 'System started'}` },
    };
    const body = T[kind][st];
    return st === 'cisco' ? `${t} ${body}` : st === 'tp' ? `${t} ${body}` : st === 'pc' ? body : `${t} ${body}`;
  }
  function termPush(kind, a) { if (!S || !S.cfg) return; S.term = S.term || []; S.term.push(logLine(kind, a)); if (S.term.length > 120) S.term.splice(0, S.term.length - 120); }
  function termSeed() {
    if (S.term && S.term.length) return;
    const m = MODELS[S.model]; S.term = [];
    termPush('boot', { msg: `${m.name} ready, ${m.ports.length} ports` }); termPush('cpu', { cpu: 14, mem: 36 });
    (S.cfg.macs || []).slice(0, 4).forEach(x => termPush('mac', { mac: x.mac, port: x.port, vlan: x.vlan })); termPush('auth'); termPush('snmp');
  }
  function termTick() {
    const c = S.cfg, r = Math.random(), live = c.interfaces.filter(isUp), p = live.length ? pick(live) : c.interfaces[0], mac = (c.macs || []).length ? pick(c.macs) : null;
    if (r < .34 && mac) termPush('mac', { mac: mac.mac, port: mac.port, vlan: mac.vlan });
    else if (r < .5) termPush('snmp');
    else if (r < .64) termPush('stp', { port: p.name, vlan: p.vlan || 1 });
    else if (r < .78) termPush('cpu', { cpu: S.flow.cpu[S.flow.cpu.length - 1], mem: S.flow.mem[S.flow.mem.length - 1] });
    else if (r < .9 && MODELS[S.model].poe && p.poe) termPush('poe', { port: p.name, w: (rnd(30, 150) / 10).toFixed(1) });
    else if (r < .95) termPush('auth');
  }
  function termCard() {
    termSeed(); const lines = S.term.slice(-16);
    return `<div class="card termcard" aria-label="Live console log"><div class="termbar"><i></i><i></i><i></i><span>${esc(S.cfg.hostname)} — console log</span><em>● live</em></div><div class="termlog">${lines.map(l => `<div title="${esc(l)}">${esc(l)}</div>`).join('')}<div><span class="termcur">█</span></div></div></div>`;
  }
  function onTick() {
    const c = S.cfg; if (!c.macs) return;
    termTick();
    const live = c.interfaces.filter(isUp), p = live.length && pick(live);
    if (p && Math.random() < .35 && c.macs.length < 120) c.macs.push({ mac: newMac(), vlan: p.mode === 'trunk' ? pick(vids()) : p.vlan, port: p.name, type: 'dynamic' });
    if (c.macs.length > 5 && Math.random() < .15) c.macs.splice(rnd(0, c.macs.length - 1), 1);
    if (Math.random() < .08) addLog('event', 'system', pick(['Port link flap damped', 'STP topology change notification received', 'Duplicate MAC address seen on a different port']));
    S.flow.ses[S.flow.ses.length - 1] = c.macs.length;
  }

  // ---------- models ----------
  const NM = {
    cisco: (i, n) => i <= n ? `GigabitEthernet1/0/${i}` : `GigabitEthernet1/1/${i - n}`,
    ruijie: i => `GigabitEthernet 0/${i}`,
    tplink: i => `gigabitEthernet 1/0/${i}`,
    num: i => String(i),
  };
  function mk(vk, nm, cls, n, up, o) {
    const ports = Array.from({ length: n + up }, (_, k) => NM[nm](k + 1, n));
    return Object.assign({ name: '', cls, ports, wan: ports.slice(n), pdesc: `${n} × GbE + ${up} uplink${up === 1 ? '' : 's'}`, poe: '', cap: '', l3: 'L2', fw: '', ips: '', vpn: '', sess: '', cpu: 1, ram: 1 }, o);
  }
  const models = (vk, nm, list) => Object.fromEntries(list.map(([id, name, cls, n, up, o]) => [id, mk(vk, nm, cls, n, up, Object.assign({ name }, o))]));

  // ---------- default configuration ----------
  function defaultSwConfig(id) {
    const m = MODELS[id], vd = VENDORS[m.v];
    const ifaces = m.ports.map((n, k) => {
      const upl = m.wan.includes(n), v = upl ? 1 : k < 8 ? 10 : k < 12 ? 20 : k < 16 ? 30 : 1;
      return { name: n, alias: '', role: upl ? 'uplink' : 'lan', zone: '', ip: '0.0.0.0', mask: '0.0.0.0', status: 'up', link: upl ? n === m.wan[0] : k < 6 || (k >= 8 && k < 10) || k === 12, access: [], speed: 'auto', mode: upl ? 'trunk' : 'access', vlan: v, native: 1, allowed: 'all', poe: !!m.poe && !upl, rx: 0, tx: 0 };
    });
    const cfg = {
      hostname: vd.defHost, serial: vd.serial(), timezone: 'UTC', dns1: '1.1.1.1', dns2: '8.8.8.8', idle: 600, admin: { user: 'admin', pass: vd.pass }, enablePass: '',
      interfaces: ifaces, vlans: [{ id: 1, name: vd.defVlan, status: 'active' }, { id: 10, name: 'USERS', status: 'active' }, { id: 20, name: 'VOICE', status: 'active' }, { id: 30, name: 'SERVERS', status: 'active' }],
      mgmt: { vlan: 1, ip: '192.168.1.2', mask: '255.255.255.0', gw: '192.168.1.1', shut: false }, stp: { mode: vd.stpMode, priority: 32768 }, saved: true,
      users: [{ name: 'admin', group: 'privilege 15', status: 'enable' }], policies: [], addresses: [], services: [], routes: [], vpn: [],
    };
    cfg.macs = seedMacs(cfg); return cfg;
  }

  // ---------- web GUI pages ----------
  const NAV_SW = [
    ['Monitor', [['dashboard', '◧', 'Dashboard'], ['logs', '▤', 'Event Log'], ['macs', '⌗', 'MAC Table']]],
    ['Layer 2', [['interfaces', '⇄', 'Ports'], ['vlans', '▦', 'VLANs']]],
    ['System', [['settings', '⚒', 'System'], ['users', '☺', 'Accounts'], ['cli', '>_', 'CLI Console']]],
  ];
  const portTag = p => `<span class="tag ${oper(p) === 'connected' ? 'ok' : oper(p) === 'disabled' ? 'bad' : ''}">${oper(p)}</span>`;
  const modeCell = p => p.mode === 'trunk' ? 'trunk' : 'access';
  const vlanCell = p => p.mode === 'trunk' ? `native ${p.native}` : p.vlan;
  const allowedCell = p => p.mode === 'trunk' ? (p.allowed === 'all' ? 'all' : fmtNums(p.allowed) || 'none') : '—';
  const PG = {
    dashboard() {
      const m = MODELS[S.model], c = S.cfg, f = S.flow, L = a => a[a.length - 1], g = c.mgmt;
      return `<h2>Dashboard</h2><div class="grid">
      <div class="card"><h3 style="margin-bottom:10px">System Information</h3><dl class="kv"><dt>Hostname</dt><dd>${esc(c.hostname)}</dd><dt>Model</dt><dd>${esc(m.name)}</dd><dt>Serial</dt><dd class="mono">${c.serial}</dd><dt>Firmware</dt><dd>${esc(VD().fw)}</dd><dt>Uptime</dt><dd>${ago(S.boot)}</dd>
      <dt>Management IP</dt><dd class="mono">${g.ip}/${prefixOf(g.mask)} (VLAN ${g.vlan})</dd><dt>Gateway</dt><dd class="mono">${g.gw || '—'}</dd><dt>Ports up</dt><dd>${upN()} / ${c.interfaces.length}</dd><dt>VLANs</dt><dd>${c.vlans.length}</dd><dt>Spanning tree</dt><dd>${esc(c.stp.mode)}</dd><dt>Config</dt><dd>${c.saved ? '<span class="tag ok">saved</span>' : '<span class="tag warn">unsaved changes</span>'}</dd></dl></div>
      ${termCard()}
      <div class="card"><h3>Resources</h3><div class="row" style="justify-content:space-between;margin-top:8px"><span>CPU</span><b>${L(f.cpu)}%</b></div>${spark(f.cpu)}<div class="row" style="justify-content:space-between"><span>Memory</span><b>${L(f.mem)}%</b></div><div class="meter"><b style="width:${L(f.mem)}%"></b></div><div class="row" style="justify-content:space-between"><span>MAC entries</span><b>${c.macs.length}</b></div><div class="row" style="justify-content:space-between"><span>Switching capacity</span><b>${esc(m.cap || '—')}</b></div></div>
      ${deviceView()}
      <div class="card"><h3 style="margin-bottom:10px">VLANs</h3>${tbl(['ID', 'Name', 'Untagged', 'Tagged'], c.vlans.map(v => { const x = memb(v.id); return `<tr><td>${v.id}</td><td>${esc(v.name)}</td><td>${x.u.length}</td><td>${x.t.length}</td></tr>`; }))}</div>
      <div class="card"><h3 style="margin-bottom:10px">Recent events</h3>${tbl(['Time', 'Message'], S.logs.slice(0, 6).map(l => `<tr><td class="mono">${l.t.slice(11)}</td><td style="white-space:normal">${esc(l.msg)}</td></tr>`))}</div></div>`;
    },
    interfaces() {
      return `<h2>Ports</h2>${tbl(['Port', 'Description', 'Mode', 'VLAN', 'Allowed VLANs', 'Admin', 'Link', 'Speed', 'PoE', 'RX / TX', ''], S.cfg.interfaces.map(i => `<tr data-n="${esc(i.name)}"><td><b>${esc(i.name)}</b></td><td>${esc(i.alias)}</td><td>${modeCell(i)}</td><td>${vlanCell(i)}</td><td>${allowedCell(i)}</td><td>${i.status === 'up' ? 'up' : 'down'}</td><td>${portTag(i)}</td><td>${esc(i.speed)}</td><td>${i.poe ? 'on' : '—'}</td><td class="mono">${bytesFmt(i.rx)} / ${bytesFmt(i.tx)}</td><td><button class="btn sm" data-act="sw-if" data-n="${esc(i.name)}">Edit</button></td></tr>`))}`;
    },
    vlans() {
      return `<h2>VLANs</h2><div class="toolbar"><button class="btn pri" data-act="sw-vadd">+ Create VLAN</button></div>${tbl(['VLAN ID', 'Name', 'Status', 'Untagged ports', 'Tagged ports', ''], S.cfg.vlans.slice().sort((a, b) => a.id - b.id).map(v => { const x = memb(v.id); return `<tr data-id="${v.id}"><td><b>${v.id}</b></td><td>${esc(v.name)}</td><td><span class="tag ok">${v.status}</span></td><td class="mono" style="white-space:normal">${x.u.map(p => esc(VD().short(p.name))).join(', ') || '—'}</td><td class="mono" style="white-space:normal">${x.t.map(p => esc(VD().short(p.name))).join(', ') || '—'}</td><td><button class="btn sm" data-act="sw-vedit" data-id="${v.id}">Edit</button> ${v.id === 1 ? '' : `<button class="btn sm bad" data-act="sw-vdel" data-id="${v.id}">Delete</button>`}</td></tr>`; }))}`;
    },
    macs() {
      const c = S.cfg, s = VD().macFmt;
      return `<h2>MAC Address Table</h2><div class="toolbar"><button class="btn" data-act="sw-mclr">Clear dynamic entries</button><span class="muted">${c.macs.length} entries</span></div>${tbl(['MAC address', 'VLAN', 'Port', 'Type'], c.macs.slice().sort((a, b) => a.vlan - b.vlan).map(e => `<tr><td class="mono">${fmtMac(e.mac, s)}</td><td>${e.vlan}</td><td>${esc(e.port)}</td><td>${e.type}</td></tr>`))}`;
    },
    stp() {
      const c = S.cfg, root = c.stp.priority <= 32768;
      return `<h2>Spanning Tree</h2><div class="toolbar"><button class="btn pri" data-act="sw-stp">Edit global settings</button></div>
      <div class="card" style="margin-bottom:14px"><dl class="kv"><dt>Mode</dt><dd>${esc(c.stp.mode.toUpperCase())}</dd><dt>Bridge priority</dt><dd>${c.stp.priority}</dd><dt>Root bridge</dt><dd>${root ? 'This switch' : 'Upstream device'}</dd><dt>Bridge MAC</dt><dd class="mono">${fmtMac('00:50:56:11:22:33', VD().macFmt)}</dd></dl></div>
      ${tbl(['Port', 'Role', 'State', 'Cost', 'Edge'], c.interfaces.map(p => { const up = p.link && p.status === 'up', upl = p.role === 'uplink'; return `<tr><td><b>${esc(p.name)}</b></td><td>${!up ? '—' : upl ? (root ? 'Designated' : 'Root') : 'Designated'}</td><td>${!up ? 'Disabled' : 'Forwarding'}</td><td>${upl ? 4 : 19}</td><td>${upl ? 'No' : 'Yes'}</td></tr>`; }))}`;
    },
    logs() {
      return `<h2>Event Log</h2><div class="toolbar"><button class="btn" data-act="lg-clr">Clear</button></div>${tbl(['Time', 'Type', 'Message'], S.logs.map(l => `<tr><td class="mono">${l.t}</td><td>${l.sub || l.type}</td><td style="white-space:normal">${esc(l.msg)}</td></tr>`), 'No events')}`;
    },
  };
  function ifForm(n) {
    const p = ifc(n);
    openForm(`Edit port ${p.name}`, [
      { k: 'alias', l: 'Description' }, { k: 'mode', l: 'Mode', t: 'select', o: ['access', 'trunk'] }, { k: 'vlan', l: 'Access VLAN' }, { k: 'native', l: 'Native (untagged) VLAN — trunk' },
      { k: 'allowed', l: 'Allowed VLANs — trunk (all or e.g. 10,20,30-35)' }, { k: 'status', l: 'Admin state', t: 'select', o: ['up', 'down'] }, { k: 'speed', l: 'Speed', t: 'select', o: ['auto', '10', '100', '1000'] },
    ], { alias: p.alias, mode: p.mode, vlan: p.vlan, native: p.native, allowed: p.allowed === 'all' ? 'all' : fmtNums(p.allowed), status: p.status, speed: p.speed }, v => {
      const va = +v.vlan, vn = +v.native; if (!vlan(va)) return `VLAN ${v.vlan} does not exist`; if (!vlan(vn)) return `VLAN ${v.native} does not exist`;
      let al = 'all'; if (v.allowed.toLowerCase() !== 'all') { al = parseNums(v.allowed); if (!al) return 'Allowed VLANs: use all or a list like 10,20,30-35'; }
      Object.assign(p, { alias: v.alias, mode: v.mode, vlan: va, native: vn, status: v.status, speed: v.speed }); p.allowed = al === 'all' ? 'all' : al;
      S.cfg.saved = false; chg(`Port ${p.name} reconfigured (${v.mode}${v.mode === 'trunk' ? ', native ' + vn : ', VLAN ' + va})`);
    });
  }
  function vlanForm(id) {
    const v = id ? vlan(id) : { id: '', name: '' };
    openForm(id ? `Edit VLAN ${id}` : 'Create VLAN', [{ k: 'id', l: 'VLAN ID (1-4094)', ro: !!id }, { k: 'name', l: 'Name' }], v, o => {
      const n = +o.id; if (!id) { if (!(n >= 1 && n <= 4094)) return 'VLAN ID must be 1-4094'; if (vlan(n)) return `VLAN ${n} already exists`; }
      if (o.name && !/^[\w.-]{1,32}$/.test(o.name)) return 'Name: letters, digits, . _ - (max 32)';
      if (id) vlan(id).name = o.name || vlan(id).name; else addVlan(n, o.name); S.cfg.saved = false; chg(`VLAN ${id || n} ${id ? 'renamed' : 'created'}`);
    });
  }
  function onAct(a, d, t) {
    switch (a) {
      case 'sw-if': ifForm(d.n); break;
      case 'sw-vadd': vlanForm(); break;
      case 'sw-vedit': vlanForm(+d.id); break;
      case 'sw-vdel': confirmDel(`Delete VLAN ${d.id}? Ports in it move to VLAN 1.`, () => { delVlan(+d.id); S.cfg.saved = false; chg(`VLAN ${d.id} deleted`); }); break;
      case 'sw-stp': openForm('Spanning Tree — global settings', [{ k: 'mode', l: 'Mode', t: 'select', o: ['stp', 'rstp', 'mst', 'pvst', 'rapid-pvst'] }, { k: 'priority', l: 'Bridge priority (0-61440, steps of 4096)' }], { mode: S.cfg.stp.mode, priority: S.cfg.stp.priority }, v => { const n = +v.priority; if (!(n >= 0 && n <= 61440 && n % 4096 === 0)) return 'Priority must be a multiple of 4096 (0-61440)'; S.cfg.stp = { mode: v.mode, priority: n }; S.cfg.saved = false; chg(`Spanning-tree ${v.mode}, priority ${n}`); }); break;
      case 'sw-mclr': S.cfg.macs = []; chg('Dynamic MAC entries cleared'); save(); renderPage(); break;
    }
  }

  // ---------- shared CLI bits ----------
  const sw = () => cli.sw || (cli.sw = { mode: 'user', ifs: [], vlan: 0 });
  const BAD = "% Invalid input detected at '^' marker.";
  const INC = '% Incomplete command.';
  function ping(ip, style) {
    const g = S.cfg.mgmt, ok = ip2n(ip) !== null && (ip === g.ip || inNet(ip, g.ip, prefixOf(g.mask)) || !!g.gw);
    if (ip2n(ip) === null) return `% Unrecognized host or address, or protocol not running.`;
    if (style === 'dl') return `Reply from ${ip}, time<10ms\n`.repeat(ok ? 4 : 0) + (ok ? '' : 'Request timed out.\n'.repeat(4)) + `Ping Statistics for ${ip}:\n  Packets: Sent =4, Received =${ok ? 4 : 0}, Lost =${ok ? 0 : 4}`;
    if (style === 'pc') return ok ? `${ip} is alive, time = ${rnd(1, 4)} ms` : `Request timed out.`;
    return `Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to ${ip}, timeout is 2 seconds:\n${ok ? '!!!!!' : '.....'}\nSuccess rate is ${ok ? 100 : 0} percent (${ok ? 5 : 0}/5)` + (ok ? `, round-trip min/avg/max = 1/${rnd(1, 3)}/${rnd(3, 9)} ms` : '');
  }
  const stpLine = () => `${S.cfg.stp.mode}, bridge priority ${S.cfg.stp.priority}`;

  // ---------- IOS-family dialect (Cisco, Ruijie, TP-Link) ----------
  const sh = n => n.replace(/^gigabitethernet\s*/i, 'Gi').replace(/^tengigabitethernet\s*/i, 'Te');
  function resolvePorts(tokens) {
    let t = tokens.slice(); if (t[0] && /^range$/i.test(t[0])) t.shift();
    const s = t.join('').replace(/\s/g, ''); if (!s) return null; const out = [];
    for (const item of s.split(',')) {
      const m = /^([A-Za-z]*)((?:\d+\/)*)(\d+)(?:-(\d+))?$/.exec(item); if (!m) return null;
      for (let k = +m[3]; k <= +(m[4] || m[3]); k++) { const p = S.cfg.interfaces.find(i => i.name.replace(/^[A-Za-z\s]+/, '') === m[2] + k); if (!p) return null; out.push(p); }
    }
    return out.length ? out : null;
  }
  function iosPrompt() {
    const st = sw(), h = S.cfg.hostname, s = { user: '>', priv: '#', config: '(config)#', vlan: '(config-vlan)#', ifvlan: '(config-if)#', if: st.ifs.length > 1 ? '(config-if-range)#' : '(config-if)#' }[st.mode];
    return h + s + ' ';
  }
  function iosRun(fl) {
    const c = S.cfg, L = [`Building configuration...`, '', `Current configuration : ${rnd(2400, 5200)} bytes`, '!', `version ${fl === 'ruijie' ? '12.5' : '15.2'}`, '!', `hostname ${c.hostname}`, '!'];
    if (c.enablePass) L.push(`enable secret 9 $9$${c.enablePass.length}xxxx`, '!');
    c.users.forEach(u => L.push(`username ${u.name} privilege ${/\d+/.exec(u.group)?.[0] || 15} secret 9 $9$xxxxxxxx`)); L.push('!');
    c.vlans.filter(v => v.id !== 1).forEach(v => L.push(`vlan ${v.id}`, ` name ${v.name}`, '!'));
    L.push(`spanning-tree mode ${c.stp.mode}`, '!');
    c.interfaces.forEach(p => {
      L.push(`interface ${p.name}`); if (p.alias) L.push(` description ${p.alias}`);
      if (fl === 'tplink') { if (p.mode === 'trunk') L.push(` switchport general allowed vlan ${p.allowed === 'all' ? '1-4094' : fmtNums(p.allowed)} tagged`); if (untag(p) !== 1) L.push(` switchport pvid ${untag(p)}`); }
      else if (p.mode === 'trunk') { L.push(' switchport mode trunk'); if (p.native !== 1) L.push(` switchport trunk native vlan ${p.native}`); if (p.allowed !== 'all') L.push(` switchport trunk allowed vlan ${fmtNums(p.allowed) || 'none'}`); }
      else { L.push(' switchport mode access'); if (p.vlan !== 1) L.push(` switchport access vlan ${p.vlan}`); }
      if (p.status === 'down') L.push(' shutdown'); L.push('!');
    });
    const g = c.mgmt; L.push(`interface Vlan${g.vlan}`, ` ip address ${g.ip} ${g.mask}`, ...(g.shut ? [' shutdown'] : []), '!');
    if (g.gw) L.push(`ip default-gateway ${g.gw}`); L.push('!', 'end'); return L.join('\n');
  }
  function iosVlanBrief() {
    return 'VLAN Name                             Status    Ports\n---- -------------------------------- --------- -------------------------------\n' + S.cfg.vlans.slice().sort((a, b) => a.id - b.id).map(v => { const x = memb(v.id).u.filter(p => p.mode !== 'trunk').map(p => sh(p.name)).join(', '); return `${String(v.id).padEnd(5)}${v.name.padEnd(33)}active    ${x}`; }).join('\n');
  }
  function iosShow(a, vd) {
    const c = S.cfg, s = vd.macFmt, w = a[1] || '';
    if (pre(w, 'ver')) return `${vd.fw.replace(' (emulated)', '')}\n${MODELS[S.model].name}\n${c.hostname} uptime is ${ago(S.boot)}\nSystem serial number: ${c.serial}\nConfiguration register is 0x2102`;
    if (pre(w, 'run', 'start', 'conf')) return iosRun(vd.flavor);
    if (pre(w, 'vl')) { if (a[2] && /^id$/i.test(a[2])) { const v = vlan(+a[3]); return v ? iosVlanBrief().split('\n').filter((l, i) => i < 2 || l.startsWith(String(v.id).padEnd(5))).join('\n') : `VLAN id ${a[3]} not found in current VLAN database`; } return iosVlanBrief(); }
    if (pre(w, 'int') && a[2] && pre(a[2], 'sta')) return 'Port         Name               Status       Vlan       Duplex  Speed Type\n' + c.interfaces.map(p => `${sh(p.name).padEnd(13)}${p.alias.slice(0, 18).padEnd(19)}${oper(p).padEnd(13)}${(p.mode === 'trunk' ? 'trunk' : String(p.vlan)).padEnd(11)}${(isUp(p) ? 'a-full' : 'auto').padEnd(8)}${(isUp(p) ? 'a-1000' : p.speed).padEnd(6)}10/100/1000BaseTX`).join('\n');
    if (pre(w, 'int') && a[2] && pre(a[2], 'tru')) { const t = c.interfaces.filter(p => p.mode === 'trunk'); return t.length ? 'Port        Mode             Encapsulation  Status        Native vlan\n' + t.map(p => `${sh(p.name).padEnd(12)}on               802.1q         ${(isUp(p) ? 'trunking' : 'not-trunking').padEnd(14)}${p.native}`).join('\n') + '\n\nPort        Vlans allowed on trunk\n' + t.map(p => `${sh(p.name).padEnd(12)}${p.allowed === 'all' ? '1-4094' : fmtNums(p.allowed) || 'none'}`).join('\n') : ''; }
    if (pre(w, 'mac')) return 'Vlan    Mac Address       Type        Ports\n----    -----------       --------    -----\n' + c.macs.map(e => `${String(e.vlan).padEnd(8)}${fmtMac(e.mac, s).padEnd(18)}DYNAMIC     ${sh(e.port)}`).join('\n') + `\nTotal Mac Addresses for this criterion: ${c.macs.length}`;
    if (pre(w, 'ip') && a[2] && pre(a[2], 'int')) return 'Interface              IP-Address      OK? Method Status                Protocol\n' + `Vlan${c.mgmt.vlan}`.padEnd(23) + `${c.mgmt.ip}`.padEnd(16) + `YES manual ${c.mgmt.shut ? 'administratively down' : 'up                   '} ${c.mgmt.shut ? 'down' : 'up'}\n` + c.interfaces.slice(0, 8).map(p => `${sh(p.name).padEnd(23)}${'unassigned'.padEnd(16)}YES unset  ${p.status === 'down' ? 'administratively down down' : isUp(p) ? 'up                    up' : 'down                  down'}`).join('\n');
    if (pre(w, 'span')) return `${c.stp.mode.toUpperCase()}\n  Root ID    Priority    ${c.stp.priority}\n             Address     ${fmtMac('00:50:56:11:22:33', s)}\n             This bridge is the root\n\nInterface           Role Sts Cost      Prio.Nbr Type\n` + c.interfaces.filter(isUp).map(p => `${sh(p.name).padEnd(20)}Desg FWD 4         128.${c.interfaces.indexOf(p) + 1}   P2p`).join('\n');
    if (pre(w, 'log')) return S.logs.slice(0, 15).map(l => `${l.t.slice(5)}: %${(l.sub || 'SYS').toUpperCase()}-6-EVENT: ${l.msg}`).join('\n');
    if (pre(w, 'clock')) return `${ts().slice(11)} ${c.timezone} ${ts().slice(0, 10)}`;
    if (pre(w, 'flash', 'inv')) return `NAME: "${MODELS[S.model].name}", DESCR: "${MODELS[S.model].name}"\nPID: ${S.model}, SN: ${c.serial}`;
    return w ? BAD : INC;
  }
  function iosCfg(a, no, st, vd) {
    const c = S.cfg, w = a[0].toLowerCase(), done = m => { c.saved = false; if (m) chg(m); return ''; };
    if (st.mode === 'config') {
      if (w === 'hostname') { if (!a[1] || !/^[\w.-]{1,63}$/.test(a[1])) return BAD; c.hostname = a[1]; return done(`Hostname changed to ${a[1]}`); }
      if (w === 'vlan' && pre('vlan', w)) { const ids = parseNums(a[1] || ''); if (!ids) return a[1] ? BAD : INC; if (ids.some(i => i < 1 || i > 4094)) return '% Invalid input: VLAN ID must be 1-4094.'; if (no) { if (ids.includes(1)) return '% Default VLAN 1 may not be deleted.'; ids.forEach(delVlan); return done(`VLAN ${a[1]} deleted`); } ids.forEach(i => addVlan(i)); if (ids.length === 1) { st.mode = 'vlan'; st.vlan = ids[0]; } return done(`VLAN ${a[1]} created`); }
      if (pre(w, 'int') && w.length >= 3) {
        if (/^vlan$/i.test(a[1] || '') || /^vlan\d+$/i.test(a[1] || '')) { const n = +((/\d+/.exec(a[1]) || [])[0] || a[2]); if (!(n >= 1 && n <= 4094)) return BAD; st.mode = 'ifvlan'; st.vlan = n; return ''; }
        const ps = resolvePorts(a.slice(1)); if (!ps) return a[1] ? BAD : INC; st.mode = 'if'; st.ifs = ps.map(p => p.name); return '';
      }
      if (w === 'enable' && a[1] && /^(secret|password)$/i.test(a[1])) { c.enablePass = no ? '' : a[a.length - 1]; return done('Enable password updated'); }
      if (w === 'username') { if (!a[1]) return INC; if (no) { c.users = c.users.filter(u => u.name !== a[1]); return done(`User ${a[1]} removed`); } const lv = a.indexOf('privilege'); if (!c.users.find(u => u.name === a[1])) c.users.push({ name: a[1], group: `privilege ${lv > 0 ? a[lv + 1] : 1}`, status: 'enable' }); return done(`User ${a[1]} configured`); }
      if (w === 'ip' && pre('default-gateway', a[1] || 'x')) { if (no) { c.mgmt.gw = ''; return done('Default gateway removed'); } if (ip2n(a[2]) === null) return BAD; c.mgmt.gw = a[2]; return done(`Default gateway ${a[2]}`); }
      if (w === 'spanning-tree') { if (/^mode$/i.test(a[1])) { if (!['pvst', 'rapid-pvst', 'mst', 'rstp', 'stp'].includes((a[2] || '').toLowerCase())) return BAD; c.stp.mode = a[2].toLowerCase(); return done(`STP mode ${a[2]}`); } if (/^(vlan|priority)$/i.test(a[1] || '')) { const n = +a[a.length - 1]; if (n >= 0 && n <= 61440 && n % 4096 === 0) c.stp.priority = n; else return '% Bridge Priority must be in increments of 4096.'; return done(`STP priority ${n}`); } return ''; }
      if (['ip', 'service', 'logging', 'clock', 'banner', 'snmp-server', 'ntp', 'line', 'aaa', 'lldp', 'cdp', 'errdisable', 'mac', 'no'].includes(w)) return '';
      return BAD;
    }
    if (st.mode === 'vlan') { if (w === 'name') { if (!a[1]) return INC; vlan(st.vlan).name = a[1]; return done(`VLAN ${st.vlan} named ${a[1]}`); } if (['state', 'remote-span', 'private-vlan'].includes(w)) return ''; return BAD; }
    if (st.mode === 'ifvlan') {
      const g = c.mgmt;
      if (w === 'ip' && /^addr/i.test(a[1] || '')) { if (no) { g.ip = '0.0.0.0'; return done(); } if (ip2n(a[2]) === null || maskPrefix(a[3] || '') === null) return BAD; Object.assign(g, { vlan: st.vlan, ip: a[2], mask: a[3] }); return done(`Vlan${st.vlan} address ${a[2]}`); }
      if (w === 'shutdown') { g.shut = !no; return done(`Vlan${st.vlan} ${no ? 'up' : 'administratively down'}`); } if (w === 'description') return ''; return BAD;
    }
    const ps = st.ifs.map(ifc).filter(Boolean), chk = (v, fn) => { if (!vlan(v)) return `% Access VLAN does not exist. Creating vlan ${v}`; return null; };
    if (w === 'shutdown') { ps.forEach(p => p.status = no ? 'up' : 'down'); return done(`Interface ${sh(ps[0].name)} ${no ? 'up' : 'administratively down'}`); }
    if (w === 'description') { ps.forEach(p => p.alias = no ? '' : a.slice(1).join(' ')); return done(); }
    if (w === 'speed') { ps.forEach(p => p.speed = no ? 'auto' : (a[1] || 'auto')); return done(); }
    if (['duplex', 'spanning-tree', 'storm-control', 'lldp', 'cdp', 'mls', 'power', 'poe', 'flowcontrol', 'mtu', 'ip', 'logging', 'port-security'].includes(w)) return '';
    if (pre(w, 'sw') && w.length >= 2 || w === 'switchport') {
      const k = (a[1] || '').toLowerCase();
      if (vd.flavor === 'tplink') {
        if (k === 'pvid') { const v = +a[2]; if (!vlan(v)) return `% VLAN ${a[2]} does not exist`; ps.forEach(p => setUntagged(p, v)); return done(`PVID ${v}`); }
        if (k === 'general' && /^allowed$/i.test(a[2] || '')) { const ids = parseNums(a[4] || ''), tg = (a[5] || 'tagged').toLowerCase(); if (!ids) return BAD; const miss = ids.find(i => !vlan(i)); if (miss) return `% VLAN ${miss} does not exist`; ps.forEach(p => { ids.forEach(i => no ? dropFrom(p, i) : tg === 'untagged' ? setUntagged(p, i) : setTagged(p, i)); }); return done(`Port VLAN membership changed (${a[4]} ${tg})`); }
        if (k === 'mode') { ps.forEach(p => p.mode = /trunk|general/i.test(a[2]) ? 'trunk' : 'access'); return done(); }
        return BAD;
      }
      if (k === 'mode') { const m = (a[2] || '').toLowerCase(); if (!['access', 'trunk', 'dynamic', 'general'].includes(m)) return a[2] ? BAD : INC; ps.forEach(p => p.mode = m === 'trunk' ? 'trunk' : 'access'); return done(); }
      if (k === 'access') { if (!/^vlan$/i.test(a[2] || '')) return BAD; if (no) { ps.forEach(p => p.vlan = 1); return done(); } const v = +a[3]; if (!(v >= 1 && v <= 4094)) return BAD; if (!vlan(v)) addVlan(v); ps.forEach(p => p.vlan = v); return done(`Access VLAN ${v} on ${sh(ps[0].name)}`); }
      if (k === 'trunk') {
        if (/^native$/i.test(a[2] || '')) { const v = +a[4]; if (no) { ps.forEach(p => p.native = 1); return done(); } if (!(v >= 1 && v <= 4094)) return BAD; ps.forEach(p => p.native = v); return done(`Native VLAN ${v}`); }
        if (/^allowed$/i.test(a[2] || '')) {
          let op = (a[4] || '').toLowerCase(), rest = a[5]; if (no && !['add', 'remove', 'except'].includes(op)) { ps.forEach(p => setAllowed(p, 'all')); return done(); }
          if (/^\d/.test(op)) { rest = op; op = 'set'; } else if (op === 'only') op = 'set'; else if (op === 'all' || op === 'none') rest = '1'; else if (!['add', 'remove', 'except'].includes(op)) return a[4] ? BAD : INC;
          const ids = parseNums(rest || ''); if (!ids) return INC; ps.forEach(p => setAllowed(p, op, ids)); return done(`Trunk allowed VLANs ${op} ${rest}`);
        }
        return BAD;
      }
      if (['nonegotiate', 'voice', 'port-security', 'protected', 'block', 'host'].includes(k)) return '';
      return BAD;
    }
    return BAD;
  }
  function iosExec(line, vd) {
    const st = sw(), a = tokenize(line.trim()); if (!a.length) return '';
    let no = false; if (/^no$/i.test(a[0]) && !['user', 'priv'].includes(st.mode)) { no = true; a.shift(); if (!a.length) return INC; }
    const w = a[0].toLowerCase(), cfgMode = ['config', 'if', 'vlan', 'ifvlan'].includes(st.mode);
    if (w === 'exit' || w === 'quit' || w === 'logout') { const up = { if: 'config', vlan: 'config', ifvlan: 'config', config: 'priv', priv: 'user' }; if (st.mode === 'user' || w === 'logout') { authed = false; sessionStorage.removeItem('fwemu.auth'); render(); return ''; } st.mode = up[st.mode]; return ''; }
    if (w === 'end' || (w === 'do' && cfgMode && !a[1])) { if (cfgMode) st.mode = 'priv'; return ''; }
    if (w === 'do' && cfgMode) { const keep = st.mode; st.mode = 'priv'; const r = iosExec(a.slice(1).join(' '), vd); st.mode = keep; return r; }
    if (cfgMode) return iosCfg(a, no, st, vd);
    if (w === 'enable' || (w === 'en' && st.mode === 'user')) { if (st.mode !== 'user') return ''; st.mode = 'priv'; return ''; }
    if (w === 'disable') { st.mode = 'user'; return ''; }
    if (w === 'show' || w === 'sh' || w === 'sho' || w === 'display') return iosShow(a, vd);
    if (w === 'ping') return a[1] ? ping(a[1], 'ios') : INC;
    if (w === 'terminal' || w === 'clear' && a[1] && pre(a[1], 'mac')) { if (w === 'clear') { S.cfg.macs = []; return ''; } return ''; }
    if (st.mode === 'user') return BAD;
    if (pre(w, 'conf') && w.length >= 4) { if (a[1] && !pre(a[1], 'ter')) return BAD; st.mode = 'config'; return 'Enter configuration commands, one per line.  End with CNTL/Z.'; }
    if (w === 'write' || w === 'wr' || (w === 'copy' && /^run/i.test(a[1] || '') && /^start/i.test(a[2] || ''))) { S.cfg.saved = true; save(); return `Building configuration...\n[OK]`; }
    if (w === 'reload' || w === 'reboot') { if (!confirm('Proceed with reload?')) return ''; powerOn(S.model, true); doBoot(); return ''; }
    if (w === 'erase' || (w === 'write' && /^erase/i.test(a[1] || ''))) { S.cfg.saved = false; return 'Erasing the nvram filesystem will remove all configuration files! Use "factory reset" in the GUI to wipe the lab.'; }
    return BAD;
  }
  function iosHelp(line) {
    const st = sw(), cm = { user: 'enable  exit  ping  show', priv: 'clear  configure  copy  disable  enable  exit  ping  reload  show  terminal  write', config: 'enable  end  exit  hostname  interface  ip  no  spanning-tree  username  vlan',
      if: 'description  end  exit  no  shutdown  speed  switchport', vlan: 'end  exit  name  no  state', ifvlan: 'description  end  exit  ip  no  shutdown' };
    return 'Exec commands:\n  ' + cm[st.mode].split(/\s{2}/).join('\n  ');
  }
  function iosComplete(v, vd) {
    const t = v.split(/\s+/); if (t.length > 1) return {}; const st = sw(), pool = iosHelp('').split('\n').slice(1).map(s => s.trim()), hit = pool.filter(c => c.startsWith(t[0].toLowerCase()));
    return hit.length === 1 ? { value: hit[0] + ' ' } : hit.length > 1 ? { list: hit.join('  ') } : {};
  }

  // ---------- ProCurve dialect (HP, Aruba AOS-S) ----------
  const pcNames = tokens => { const n = parseNums(tokens.join('').replace(/^(ethernet|eth|e)/i, '')); if (!n) return null; const out = n.map(k => ifc(String(k))); return out.every(Boolean) ? out : null; };
  function pcPrompt() {
    const st = sw(), h = S.cfg.hostname;
    return { oper: `${h}> `, mgr: `${h}# `, cfg: `${h}(config)# `, vlan: `${h}(vlan-${st.vlan})# `, eth: `${h}(eth-${fmtNums(st.ifs.map(Number))})# ` }[st.mode];
  }
  function pcShow(a, vd) {
    const c = S.cfg, w = (a[1] || '').toLowerCase(), s = vd.macFmt;
    if (pre(w, 'vlan')) {
      if (a[2] && /^\d+$/.test(a[2])) { const v = vlan(+a[2]); if (!v) return `VLAN ID ${a[2]} not found.`; const x = memb(v.id); return ` Status and Counters - VLAN Information - VLAN ${v.id}\n\n  VLAN ID : ${v.id}\n  Name : ${v.name}\n  Status : Port-based\n  Voice : No\n  Jumbo : No\n\n  Port Information Mode     Unknown VLAN Status\n  ---------------- -------- ------------ ----------\n` + [...x.u.map(p => [p, 'Untagged']), ...x.t.map(p => [p, 'Tagged'])].map(([p, m]) => `  ${p.name.padEnd(16)} ${m.padEnd(8)} Learn        ${isUp(p) ? 'Up' : 'Down'}`).join('\n'); }
      return ` Status and Counters - VLAN Information\n\n  Maximum VLANs to support : 256\n  Primary VLAN : DEFAULT_VLAN\n  Management VLAN :\n\n  VLAN ID Name                             | Status     Voice Jumbo\n  ------- -------------------------------- + ---------- ----- -----\n` + c.vlans.slice().sort((x, y) => x.id - y.id).map(v => `  ${String(v.id).padEnd(7)} ${v.name.padEnd(32)} | Port-based No    No`).join('\n');
    }
    if (pre(w, 'int') && (!a[2] || pre(a[2], 'br'))) return ' Status and Counters - Port Status\n\n                         | Intrusion                          MDI   Flow Bcast\n  Port   Type      | Alert     Enabled Status Mode       Mode  Ctrl Limit\n  ------ --------- + --------- ------- ------ ---------- ----- ---- ------\n' + c.interfaces.map(p => `  ${p.name.padEnd(6)} 10/100/1000T | No        ${p.status === 'up' ? 'Yes' : 'No '}     ${isUp(p) ? 'Up   ' : 'Down '}  ${isUp(p) ? '1000FDx   ' : '1000FDx   '} Auto  off  0`).join('\n');
    if (pre(w, 'mac')) return ` Status and Counters - Address Table${a[2] && /^vlan$/i.test(a[2]) ? ' - VLAN ' + a[3] : ''}\n\n  MAC Address   Port  VLAN\n  ------------- ----- ----\n` + c.macs.filter(e => !(a[2] && /^vlan$/i.test(a[2])) || e.vlan === +a[3]).map(e => `  ${fmtMac(e.mac, s)} ${e.port.padEnd(5)} ${e.vlan}`).join('\n');
    if (pre(w, 'run', 'conf')) {
      const L = [`; ${MODELS[S.model].name} Configuration Editor; Created on release ${vd.fw.split(' ')[0]}`, `hostname "${c.hostname}"`, `module 1 type ${MODELS[S.model].l3 === 'L3' ? 'j9' : 'j8'}xxx`];
      c.vlans.slice().sort((a, b) => a.id - b.id).forEach(v => { const x = memb(v.id); L.push(`vlan ${v.id}`, `   name "${v.name}"`); if (x.u.length) L.push(`   untagged ${fmtNums(x.u.map(p => +p.name))}`); if (x.t.length) L.push(`   tagged ${fmtNums(x.t.map(p => +p.name))}`); if (v.id === c.mgmt.vlan) L.push(`   ip address ${c.mgmt.ip} ${c.mgmt.mask}`); L.push('   exit'); });
      if (c.mgmt.gw) L.push(`ip default-gateway ${c.mgmt.gw}`); c.interfaces.forEach(p => { if (p.status === 'down' || p.alias) { L.push(`interface ${p.name}`); if (p.alias) L.push(`   name "${p.alias}"`); if (p.status === 'down') L.push('   disable'); L.push('   exit'); } }); L.push(`spanning-tree`); return L.join('\n');
    }
    if (pre(w, 'sys')) return ` Status and Counters - General System Information\n\n  System Name        : ${c.hostname}\n  Software revision  : ${vd.fw.split(' ')[0]}\n  ROM Version        : ${vd.rom}\n  Serial Number      : ${c.serial}\n  Up Time            : ${ago(S.boot)}\n  CPU Util (%)       : ${S.flow.cpu.at(-1)}\n  MAC Age Time (sec) : 300\n  Base MAC Addr      : ${fmtMac('00:50:56:11:22:33', s)}`;
    if (pre(w, 'ver')) return `${vd.fw.split(' ')[0]}\n${MODELS[S.model].name}`;
    if (pre(w, 'ip')) return ` Internet (IP) Service\n\n  IP Routing  : Disabled\n  Default Gateway : ${c.mgmt.gw}\n\n  VLAN : DEFAULT_VLAN\n  IP Config : Manual\n  IP Address : ${c.mgmt.ip}\n  Subnet Mask : ${c.mgmt.mask}`;
    if (pre(w, 'span')) return ` Multiple Spanning Tree (MST) Information\n\n  STP Enabled   : Yes\n  Mode          : ${c.stp.mode.toUpperCase()}\n  Priority      : ${c.stp.priority}`;
    if (pre(w, 'log')) return S.logs.slice(0, 15).map(l => `${l.t.slice(5)} ${(l.sub || 'system').padEnd(8)} ${l.msg}`).join('\n');
    return w ? 'Invalid input: ' + a[1] : 'Incomplete input';
  }
  function pcExec(line, vd) {
    const st = sw(), a = tokenize(line.trim()); if (!a.length) return '';
    let no = false; if (/^no$/i.test(a[0])) { no = true; a.shift(); if (!a.length) return 'Incomplete input'; }
    const w = a[0].toLowerCase(), done = m => { S.cfg.saved = false; if (m) chg(m); return ''; }, c = S.cfg;
    if (w === 'exit' || w === 'logout' || w === 'quit') { const up = { eth: 'cfg', vlan: 'cfg', cfg: 'mgr', mgr: 'oper' }; if (st.mode === 'oper' || w === 'logout') { authed = false; sessionStorage.removeItem('fwemu.auth'); render(); return ''; } st.mode = up[st.mode]; return ''; }
    if (w === 'end') { if (['cfg', 'vlan', 'eth'].includes(st.mode)) st.mode = 'mgr'; return ''; }
    if (w === 'show' || w === 'sho') return pcShow(a, vd);
    if (w === 'ping') return a[1] ? ping(a[1], 'pc') : 'Incomplete input';
    if (st.mode === 'oper') { if (w === 'enable') { st.mode = 'mgr'; return ''; } return 'Invalid input: ' + a[0]; }
    if (st.mode === 'mgr') {
      if (w === 'configure' || w === 'conf') { st.mode = 'cfg'; return ''; } if (w === 'disable') { st.mode = 'oper'; return ''; }
      if (w === 'write' && /^mem/i.test(a[1] || '') || w === 'save') { c.saved = true; save(); return ''; }
      if (w === 'reload' || w === 'boot') { if (!confirm('Device will be rebooted, do you want to continue?')) return ''; powerOn(S.model, true); doBoot(); return ''; }
      if (w === 'clear' && /^mac/i.test(a[1] || '')) { c.macs = []; return ''; } return 'Invalid input: ' + a[0];
    }
    if (st.mode === 'cfg') {
      if (w === 'hostname') { if (!a[1]) return 'Incomplete input'; c.hostname = a[1].replace(/"/g, ''); return done(`Hostname ${c.hostname}`); }
      if (w === 'vlan') { const n = +a[1]; if (!(n >= 1 && n <= 4094)) return 'Invalid input: ' + (a[1] || ''); if (no) { if (n === 1) return 'VLAN 1 is the default VLAN and cannot be removed.'; delVlan(n); return done(`VLAN ${n} deleted`); } addVlan(n); st.mode = 'vlan'; st.vlan = n; return done(`VLAN ${n} created`); }
      if (w === 'interface') { const ps = pcNames(a.slice(1)); if (!ps) return 'Invalid input: ' + (a[1] || ''); st.mode = 'eth'; st.ifs = ps.map(p => p.name); return ''; }
      if (w === 'ip' && /^default-gateway$/i.test(a[1] || '')) { if (no) { c.mgmt.gw = ''; return done(); } if (ip2n(a[2]) === null) return 'Invalid input: ' + (a[2] || ''); c.mgmt.gw = a[2]; return done(`Default gateway ${a[2]}`); }
      if (w === 'spanning-tree') { if (/^mode$/i.test(a[1] || '')) { c.stp.mode = (a[2] || 'rstp').toLowerCase(); return done(); } if (/^priority$/i.test(a[1] || '')) { c.stp.priority = (+a[2] || 8) * 4096; return done(); } return ''; }
      if (['password', 'snmp-server', 'logging', 'timesync', 'sntp', 'console', 'telnet-server', 'web-management', 'ip', 'lldp', 'loop-protect', 'max-vlans', 'time', 'banner'].includes(w)) return '';
      return 'Invalid input: ' + a[0];
    }
    if (st.mode === 'vlan') {
      const id = st.vlan;
      if (w === 'name') { if (!a[1]) return 'Incomplete input'; vlan(id).name = a.slice(1).join(' '); return done(`VLAN ${id} named ${vlan(id).name}`); }
      if (w === 'untagged' || w === 'tagged') { const ps = pcNames(a.slice(1)); if (!ps) return 'Invalid input: ' + (a[1] || ''); ps.forEach(p => no ? dropFrom(p, id) : w === 'untagged' ? setUntagged(p, id) : setTagged(p, id)); return done(`VLAN ${id} ${no ? 'removed from' : w} ports ${a.slice(1).join('')}`); }
      if (w === 'ip' && /^address$/i.test(a[1] || '')) { let ip = a[2], mask = a[3]; if (/\//.test(ip || '')) { const [i, p] = ip.split('/'); ip = i; mask = prefixMask(+p); } if (ip2n(ip) === null || maskPrefix(mask || '') === null) return 'Invalid input: ' + (a[2] || ''); Object.assign(c.mgmt, { vlan: id, ip, mask }); return done(`VLAN ${id} address ${ip}`); }
      if (['voice', 'jumbo', 'forbid', 'igmp', 'ip'].includes(w)) return ''; return 'Invalid input: ' + a[0];
    }
    const ps = st.ifs.map(ifc);
    if (w === 'disable' || w === 'enable') { ps.forEach(p => p.status = (w === 'enable') !== no ? 'up' : 'down'); return done(`Port ${st.ifs.join(',')} ${w}d`); }
    if (w === 'name') { ps.forEach(p => p.alias = no ? '' : a.slice(1).join(' ')); return done(); }
    if (['speed-duplex', 'flow-control', 'broadcast-limit', 'poe-allocate-by', 'power-over-ethernet', 'lacp', 'loop-protect', 'spanning-tree', 'qos', 'mdix-mode', 'rate-limit'].includes(w)) return '';
    return 'Invalid input: ' + a[0];
  }

  // ---------- D-Link dialect ----------
  const dlPorts = s => { const n = parseNums((s || '').replace(/^\d+:/, '').replace(/,\d+:/g, ',')); if (!n) return null; const out = n.map(k => ifc(String(k))); return out.every(Boolean) ? out : null; };
  const dlVlan = ref => /^\d+$/.test(ref) ? vlan(+ref) : S.cfg.vlans.find(v => v.name.toLowerCase() === String(ref).toLowerCase());
  function dlExec(line, vd) {
    const a = tokenize(line.trim()); if (!a.length) return ''; const c = S.cfg, s = vd.macFmt, w = a[0].toLowerCase(), k = (a[1] || '').toLowerCase(), done = m => { c.saved = false; if (m) chg(m); return 'Success.'; };
    const bad = 'Next possible completions:\nCommand: ' + a.join(' ') + '\nAvailable commands are listed with "?".';
    if (w === 'logout' || w === 'exit' || w === 'quit') { authed = false; sessionStorage.removeItem('fwemu.auth'); render(); return ''; }
    if (w === 'ping') return a[1] ? ping(a[1], 'dl') : 'Incomplete command.';
    if (w === 'save') { c.saved = true; save(); return 'Saving all configurations to NV-RAM... Done.'; }
    if (w === 'reboot' || w === 'reset') { if (!confirm('Are you sure you want to proceed with the system reboot? (y/n)')) return ''; powerOn(S.model, true); doBoot(); return ''; }
    if (w === 'show') {
      if (k === 'vlan') { const L = []; c.vlans.slice().sort((x, y) => x.id - y.id).forEach(v => { const x = memb(v.id); L.push(`VID             : ${v.id}${' '.repeat(10)}VLAN Name : ${v.name}`, `VLAN Type       : Static          Advertisement : Enabled`, `Member Ports    : ${fmtNums([...x.u, ...x.t].map(p => +p.name)) || '-'}`, `Static Ports    : ${fmtNums([...x.u, ...x.t].map(p => +p.name)) || '-'}`, `Untagged Ports  : ${fmtNums(x.u.map(p => +p.name)) || '-'}`, ''); }); return L.join('\n') + `Total Entries : ${c.vlans.length}`; }
      if (k === 'ports') return 'Port   State/       Settings             Connection           Address\n       MDI         Speed/Duplex/FlowCtrl Speed/Duplex/FlowCtrl Learning\n-----  ----------  -------------------- -------------------- ---------\n' + c.interfaces.map(p => `${p.name.padEnd(7)}${(p.status === 'up' ? 'Enabled' : 'Disabled').padEnd(12)}${'Auto/Disabled'.padEnd(21)}${(isUp(p) ? '1000M/Full/None' : 'Link Down').padEnd(21)}Enabled`).join('\n');
      if (k === 'fdb') return 'VID  VLAN Name                       MAC Address       Port Type\n---- -------------------------------- ----------------- ---- -------\n' + c.macs.map(e => `${String(e.vlan).padEnd(5)}${(vlan(e.vlan) || { name: '' }).name.padEnd(33)}${fmtMac(e.mac, s).padEnd(18)}${e.port.padEnd(5)}Dynamic`).join('\n') + `\n\nTotal Entries : ${c.macs.length}`;
      if (k === 'switch') return `Device Type        : ${MODELS[S.model].name}\nMAC Address        : ${fmtMac('00:50:56:11:22:33', s)}\nIP Address         : ${c.mgmt.ip} (Manual)\nVLAN Name          : ${(vlan(c.mgmt.vlan) || {}).name}\nSubnet Mask        : ${c.mgmt.mask}\nDefault Gateway    : ${c.mgmt.gw}\nSystem Name        : ${c.hostname}\nBoot PROM Version  : ${vd.rom}\nFirmware Version   : ${vd.fw.split(' ')[0]}\nSerial Number      : ${c.serial}\nSystem Up Time     : ${ago(S.boot)}\nSpanning Tree      : ${c.stp.mode}`;
      if (k === 'ipif') return `IP Interface : System\nVLAN Name    : ${(vlan(c.mgmt.vlan) || {}).name}\nInterface Admin State : Enabled\nIPv4 Address : ${c.mgmt.ip}/${prefixOf(c.mgmt.mask)} (MANUAL)`;
      if (k === 'log') return S.logs.slice(0, 15).map((l, i) => `${i + 1}  ${l.t}  ${l.msg}`).join('\n');
      if (k === 'config' || a.join(' ') === 'show config current_config') return `# ${MODELS[S.model].name} Configuration\n# Firmware: ${vd.fw.split(' ')[0]}\n\nconfig ipif System ipaddress ${c.mgmt.ip}/${prefixOf(c.mgmt.mask)}\n` + c.vlans.filter(v => v.id !== 1).map(v => { const x = memb(v.id); return `create vlan ${v.name} tag ${v.id}\n` + (x.u.length ? `config vlan ${v.name} add untagged ${fmtNums(x.u.map(p => +p.name))}\n` : '') + (x.t.length ? `config vlan ${v.name} add tagged ${fmtNums(x.t.map(p => +p.name))}\n` : ''); }).join('');
      return bad;
    }
    if (w === 'create' && k === 'vlan') { const ti = a.findIndex(x => /^tag$/i.test(x)), id = +a[ti + 1]; if (!a[2] || ti < 0 || !(id >= 1 && id <= 4094)) return 'Incomplete command. create vlan <vlan_name 32> {tag <vlanid 1-4094>}'; if (vlan(id)) return `Fail! VLAN ID ${id} already exists.`; if (dlVlan(a[2])) return `Fail! VLAN name ${a[2]} already exists.`; addVlan(id, a[2]); return done(`VLAN ${a[2]} (${id}) created`); }
    if (w === 'delete' && k === 'vlan') { const v = dlVlan(a[2]); if (!v) return 'Fail! VLAN does not exist.'; if (v.id === 1) return 'Fail! Default VLAN cannot be deleted.'; delVlan(v.id); return done(`VLAN ${v.name} deleted`); }
    if ((w === 'config' || w === 'configure') && k === 'vlan') {
      const v = dlVlan(a[2]); if (!v) return 'Fail! VLAN does not exist.'; const op = (a[3] || '').toLowerCase(), ty = (a[4] || '').toLowerCase();
      if (op === 'add' && (ty === 'tagged' || ty === 'untagged')) { const ps = dlPorts(a[5]); if (!ps) return 'Fail! Invalid port list.'; ps.forEach(p => ty === 'untagged' ? setUntagged(p, v.id) : setTagged(p, v.id)); return done(`VLAN ${v.name} add ${ty} ${a[5]}`); }
      if (op === 'delete') { const ps = dlPorts(a[4]); if (!ps) return 'Fail! Invalid port list.'; ps.forEach(p => dropFrom(p, v.id)); return done(`VLAN ${v.name} delete ports ${a[4]}`); }
      return 'Incomplete command. config vlan <vlan_name> {add [tagged|untagged] | delete} <portlist>';
    }
    if ((w === 'config' || w === 'configure') && k === 'ports') {
      const ps = a[2] && /^all$/i.test(a[2]) ? c.interfaces : dlPorts(a[2]); if (!ps) return 'Fail! Invalid port list.'; const rest = a.slice(3).map(x => x.toLowerCase());
      const i = rest.indexOf('state'); if (i >= 0) ps.forEach(p => p.status = rest[i + 1] === 'enable' ? 'up' : 'down'); const d = a.findIndex(x => /^description$/i.test(x)); if (d >= 0) ps.forEach(p => p.alias = a.slice(d + 1).join(' ').replace(/^"|"$/g, ''));
      return done(`Ports ${a[2]} configured`);
    }
    if ((w === 'config' || w === 'configure') && k === 'ipif') { const i = a.findIndex(x => /^ipaddress$/i.test(x)); if (i < 0) return bad; const [ip, p] = (a[i + 1] || '').split('/'); if (ip2n(ip) === null || !(+p >= 1 && +p <= 30)) return 'Fail! Invalid IP address.'; Object.assign(c.mgmt, { ip, mask: prefixMask(+p) }); const vi = a.findIndex(x => /^vlan$/i.test(x)); if (vi >= 0) { const v = dlVlan(a[vi + 1]); if (v) c.mgmt.vlan = v.id; } return done(`Management IP ${ip}/${p}`); }
    if ((w === 'config' || w === 'configure') && k === 'ipif' || (w === 'config' && /^(gateway|default)/i.test(k))) return bad;
    if (w === 'create' && k === 'iproute') { if (a[2] !== 'default' || ip2n(a[3]) === null) return bad; c.mgmt.gw = a[3]; return done(`Default route via ${a[3]}`); }
    if (w === 'config' && k === 'snmp' || w === 'enable' || w === 'disable' || w === 'config' && /^(stp|account|time|command_prompt)/.test(k)) { if (w === 'config' && k === 'command_prompt') c.hostname = a[2] || c.hostname; return 'Success.'; }
    if (w === 'clear' && /^fdb/.test(k)) { c.macs = []; return 'Success.'; }
    return bad;
  }

  // ---------- vendor registration ----------
  // ---------- vendor-style web UI skins ----------
  // Same switch engine, but each family gets its own menu tree, page names, header brand and colours
  // (colours/layout live in styles.css under body[data-skin=...]). Inspired by, not copied from, the real UIs.
  const G = (name, items) => [name, items];
  const SKINS = {
    catalyst: { brand: 'cisco', sub: 'Catalyst', home: 'dashboard',
      nav: [G('Dashboard', [['dashboard', '◧', 'Dashboard']]), G('Monitoring', [['macs', '⌗', 'Layer2 › MAC Address Table'], ['logs', '▤', 'Logs']]), G('Configuration', [['interfaces', '⇄', 'Interfaces'], ['vlans', '▦', 'Layer2 › VLAN'], ['stp', '⌥', 'Layer2 › Spanning Tree']]), G('Administration', [['settings', '⚒', 'Management'], ['users', '☺', 'User Administration'], ['cli', '>_', 'Command Line Interface']])],
      t: { dashboard: 'Dashboard', interfaces: 'Configuration › Interfaces › Ethernet', vlans: 'Configuration › Layer2 › VLAN', macs: 'Monitoring › Layer2 › MAC Address Table', stp: 'Configuration › Layer2 › Spanning Tree', logs: 'Monitoring › Logs', settings: 'Administration › Management', users: 'Administration › User Administration', cli: 'Administration › Command Line Interface' } },
    nexus: { brand: 'cisco', sub: 'Nexus', nav: [G('Overview', [['dashboard', '◧', 'Switch Overview']]), G('Fabric', [['interfaces', '⇄', 'Interfaces'], ['vlans', '▦', 'VLANs / VNIs'], ['stp', '⌥', 'Spanning Tree'], ['macs', '⌗', 'MAC / ARP']]), G('Operations', [['logs', '▤', 'Events'], ['settings', '⚒', 'Switch Settings'], ['users', '☺', 'Users & RBAC'], ['cli', '>_', 'Console']])],
      t: { dashboard: 'Switch Overview', interfaces: 'Fabric › Interfaces', vlans: 'Fabric › VLANs / VNIs', macs: 'Fabric › MAC / ARP', stp: 'Fabric › Spanning Tree', logs: 'Operations › Events', settings: 'Operations › Switch Settings', users: 'Operations › Users & RBAC', cli: 'Operations › Console' } },
    cbs: { brand: 'cisco', sub: 'Small Business', nav: [G('Status and Statistics', [['dashboard', '◧', 'System Summary'], ['logs', '▤', 'View Log']]), G('Administration', [['settings', '⚒', 'System Settings'], ['users', '☺', 'User Accounts'], ['cli', '>_', 'Console']]), G('Port Management', [['interfaces', '⇄', 'Port Settings']]), G('VLAN Management', [['vlans', '▦', 'Create VLAN']]), G('Spanning Tree', [['stp', '⌥', 'STP Status & Global Settings']]), G('MAC Address Tables', [['macs', '⌗', 'Dynamic Addresses']])],
      t: { dashboard: 'System Summary', interfaces: 'Port Settings', vlans: 'Create VLAN', macs: 'Dynamic Addresses', stp: 'STP Status and Global Settings', logs: 'View Log', settings: 'System Settings', users: 'User Accounts', cli: 'Console' } },
    meraki: { brand: 'meraki', sub: 'Switching', nav: [G('Monitor', [['dashboard', '◧', 'Switches'], ['interfaces', '⇄', 'Switch ports'], ['macs', '⌗', 'Switch clients'], ['logs', '▤', 'Event log']]), G('Configure', [['vlans', '▦', 'Routing & DHCP › VLANs'], ['stp', '⌥', 'Switch settings'], ['users', '☺', 'Administrators'], ['settings', '⚒', 'General'], ['cli', '>_', 'Tools']])],
      t: { dashboard: 'Switches › Overview', interfaces: 'Switch ports', vlans: 'Routing & DHCP', macs: 'Switch clients', stp: 'Switch settings', logs: 'Event log', settings: 'General', users: 'Administrators', cli: 'Tools' } },
    dlink: { brand: 'D-Link', sub: 'Smart Console', nav: [G('System', [['dashboard', '◧', 'Device Information'], ['settings', '⚒', 'System Settings'], ['users', '☺', 'User Accounts']]), G('L2 Features', [['vlans', '▦', '802.1Q VLAN'], ['stp', '⌥', 'Spanning Tree'], ['macs', '⌗', 'Forwarding & Filtering']]), G('Port', [['interfaces', '⇄', 'Port Settings']]), G('Monitoring', [['logs', '▤', 'System Log']]), G('Tools', [['cli', '>_', 'CLI']])],
      t: { dashboard: 'System › Device Information', interfaces: 'Port › Port Settings', vlans: 'L2 Features › 802.1Q VLAN', macs: 'L2 Features › Forwarding & Filtering', stp: 'L2 Features › Spanning Tree', logs: 'Monitoring › System Log', settings: 'System › System Settings', users: 'System › User Accounts', cli: 'Tools › CLI' } },
    tplink: { brand: 'tp-link', sub: 'JetStream', nav: [G('System', [['dashboard', '◧', 'System Info'], ['settings', '⚒', 'System Settings']]), G('Switching', [['interfaces', '⇄', 'Port Config']]), G('L2 Features', [['vlans', '▦', '802.1Q VLAN'], ['macs', '⌗', 'Address Table'], ['stp', '⌥', 'Spanning Tree']]), G('System Tools', [['logs', '▤', 'System Log'], ['users', '☺', 'User Management'], ['cli', '>_', 'CLI']])],
      t: { dashboard: 'System › System Info', interfaces: 'Switching › Port Config', vlans: 'L2 Features › 802.1Q VLAN', macs: 'L2 Features › Address Table', stp: 'L2 Features › Spanning Tree', logs: 'System Tools › System Log', settings: 'System › System Settings', users: 'System Tools › User Management', cli: 'System Tools › CLI' } },
    hp: { brand: 'hp', sub: 'ProCurve', nav: [G('Status', [['dashboard', '◧', 'Overview'], ['interfaces', '⇄', 'Port Status'], ['logs', '▤', 'Status Log']]), G('Configuration', [['vlans', '▦', 'VLAN Management'], ['stp', '⌥', 'Spanning Tree'], ['settings', '⚒', 'Device Information']]), G('Security', [['users', '☺', 'Device Passwords']]), G('Diagnostics', [['macs', '⌗', 'MAC Address Table']]), G('Support', [['cli', '>_', 'Command Line']])],
      t: { dashboard: 'Status › Overview', interfaces: 'Status › Port Status', vlans: 'Configuration › VLAN Management', macs: 'Diagnostics › MAC Address Table', stp: 'Configuration › Spanning Tree', logs: 'Status › Status Log', settings: 'Configuration › Device Information', users: 'Security › Device Passwords', cli: 'Support › Command Line' } },
    aruba: { brand: 'Aruba', sub: 'AOS-S', nav: [G('Monitoring', [['dashboard', '◧', 'Overview'], ['interfaces', '⇄', 'Ports'], ['logs', '▤', 'Events']]), G('Configuration', [['vlans', '▦', 'VLANs'], ['stp', '⌥', 'Spanning Tree'], ['macs', '⌗', 'MAC Table']]), G('Maintenance', [['settings', '⚒', 'System'], ['users', '☺', 'Accounts'], ['cli', '>_', 'CLI']])],
      t: { dashboard: 'Monitoring › Overview', interfaces: 'Monitoring › Ports', vlans: 'Configuration › VLANs', macs: 'Configuration › MAC Table', stp: 'Configuration › Spanning Tree', logs: 'Monitoring › Events', settings: 'Maintenance › System', users: 'Maintenance › Accounts', cli: 'Maintenance › CLI' } },
    ruijie: { brand: 'Ruijie', sub: 'Web Management', nav: [G('Overview', [['dashboard', '◧', 'Device Overview']]), G('Basics', [['interfaces', '⇄', 'Port Settings'], ['vlans', '▦', 'VLAN'], ['macs', '⌗', 'MAC Address']]), G('Advanced', [['stp', '⌥', 'STP']]), G('System', [['logs', '▤', 'Log'], ['settings', '⚒', 'Management'], ['users', '☺', 'Admin Account'], ['cli', '>_', 'CLI']])],
      t: { dashboard: 'Device Overview', interfaces: 'Basics › Port Settings', vlans: 'Basics › VLAN', macs: 'Basics › MAC Address', stp: 'Advanced › STP', logs: 'System › Log', settings: 'System › Management', users: 'System › Admin Account', cli: 'System › CLI' } },
  };
  const DEF_SKIN = { 'cisco-sw': 'catalyst', 'cisco-nx': 'nexus', 'meraki-sw': 'meraki', 'dlink-sw': 'dlink', 'tplink-sw': 'tplink', 'hp-sw': 'hp', 'aruba-sw': 'aruba', 'ruijie-sw': 'ruijie' };
  const skinOf = (key, id) => key === 'cisco-sw' && /^CS-(1000|1200|1300)/.test(id) ? 'cbs' : DEF_SKIN[key];
  const curSkin = key => { const m = S && S.model && MODELS[S.model]; return SKINS[(m && m.v === key && m.skin) || DEF_SKIN[key]] || SKINS.catalyst; };
  const DEF = { zones: false, allow: 'permit', deny: 'deny', ruleWord: 'entries', polTitle: 'VLANs', routes: 'Routing', users: 'Accounts', settings: 'System', mode: 'Layer 2 switching', anyAddr: 'any', anySvc: 'any', builtinSvc: [], sslOpts: [], logOpts: [], logsTitle: 'Event Log',
    category: 'switch', noFlow: true, after: { logs() { } }, nav: NAV_SW, pages: PG, onAct, onTick, short: n => n.replace(/^gigabitethernet\s*/i, 'Gi').replace(/^gigabitEthernet\s*/, 'Gi'),
    portGroup: i => i.role === 'uplink' ? 'UPLINK' : 'PORTS', portLabel: n => (n.match(/\d+$/) || [n])[0],
    titles: { dashboard: 'Dashboard', interfaces: 'Ports', vlans: 'VLANs', macs: 'MAC Address Table', logs: 'Event Log', settings: 'System', users: 'Accounts', cli: 'CLI Console' },
    homeSpecs: m => [['Ports', m.pdesc], ['PoE', m.poe || '—'], ['Switching', m.cap || '—'], ['Layer', m.l3]] };
  const boot = (name, rows) => m => [`${name} ${m.name} — booting`, ...rows, `Detected ${m.ports.length} switch ports ........ OK`, 'Loading configuration ............ OK', 'System ready. Login required.'];
  const mkCli = (fam, vd, banner) => ({
    prompt: () => fam === 'ios' ? iosPrompt() : fam === 'pc' ? pcPrompt() : `${MODELS[S.model].name.replace(/^D-Link\s*/, '')}:admin# `,
    exec: line => line.trim() === 'clear' ? ($('#tout').textContent = '', '') : fam === 'ios' ? iosExec(line, vd) : fam === 'pc' ? pcExec(line, vd) : dlExec(line, vd),
    banner: () => banner(), reset() { cli.sw = { mode: fam === 'pc' ? 'oper' : 'user', ifs: [], vlan: 0 }; if (fam === 'dl') cli.sw.mode = 'priv'; },
    help: fam === 'ios' ? iosHelp : fam === 'pc' ? () => 'Available commands: configure  disable  enable  exit  ping  reload  show  write memory' : () => 'Commands: show vlan | show ports | show fdb | show switch | show ipif | create vlan | config vlan | config ports | config ipif | delete vlan | save | reboot | ping',
    complete: fam === 'ios' ? v => iosComplete(v, vd) : undefined,
  });
  function reg(key, o) {
    const vd = Object.assign({}, DEF, o);
    vd.cli = mkCli(o.fam, vd, () => `${MODELS[S.model].name}\n${vd.fw}\n${o.motd}\n`);
    vd.models = models(key, o.nm, o.list); vd.defaultConfig = defaultSwConfig; vd.bootLines = boot(o.label, o.bootRows);
    Object.entries(vd.models).forEach(([id, m]) => { m.skin = skinOf(key, id); });
    vd.skin = DEF_SKIN[key];
    Object.defineProperty(vd, 'nav', { get: () => curSkin(key).nav, enumerable: true, configurable: true });
    Object.defineProperty(vd, 'titles', { get: () => Object.assign({}, DEF.titles, curSkin(key).t), enumerable: true, configurable: true });
    vd.brand = m => `<div class="skbrand"><b>${esc(curSkin(key).brand)}</b><span>${esc(m.name)}</span></div>`;
    vd.pages = Object.fromEntries(Object.entries(PG).map(([k, f]) => [k, () => f().replace(/<h2>[^<]*<\/h2>/, `<h2>${esc(curSkin(key).t[k] || k)}</h2>`)]));
    registerVendor(key, vd);
  }
  const PALETTE = (face, face2, top, acc) => () => ({ face, face2, top, text: '#f4f6f8', sub: '#b5bec7', acc, ear: face2 });

  // ---------- extended Cisco line-up (generated from model codes; specs are approximate) ----------
  // Rows are [id, name, class, access ports, uplinks, extras]. Chassis are modelled with a capped port count.
  const CISCO_EXTRA = (() => {
    const fmtCap = g => g >= 1000 ? (g / 1000).toFixed(g % 1000 ? 1 : 0) + ' Tbps' : Math.round(g) + ' Gbps';
    const POE = { P: 'PoE+ 30 W/port', FP: 'PoE+ full budget', U: 'UPOE 60 W/port', UX: 'UPOE 60 W/port', UXM: 'UPOE 60 W/port', UN: 'UPOE 60 W/port', UXG: 'UPOE 60 W/port', PXG: 'PoE+ 30 W/port', PB: 'PoE+ 30 W/port', H: 'UPOE+ 90 W/port', HX: 'UPOE+ 90 W/port', MGP: 'PoE+ mGig', LP: 'PoE+ low budget' };
    const UP = { '4G': [4, 1, 'SFP'], '4X': [4, 10, 'SFP+'], '4Y': [4, 25, 'SFP28'], '2X2G': [4, 6, '2 × SFP+ + 2 × SFP'], '2G': [2, 1, 'SFP'], '2X': [2, 10, 'SFP+'], '2XH': [2, 10, 'SFP+'], '2X2': [2, 10, 'SFP+'] };
    const out = { cs: [], nx: [], ms: [] };
    // code like "C9300L-48P-4X": series heading, ports from the number, PoE from the letters, uplinks from the suffix
    function cat(bucket, prefix, code, series, o = {}) {
      const m = /^[A-Z]*?(\d+[A-Z]*)-(\d+)([A-Z]*)(?:-(.+?))?(?:-[A-Z])?$/.exec(code); const n = o.n || (m ? +m[2] : 24), letters = o.letters != null ? o.letters : (m ? m[3] : ''), sfx = o.sfx != null ? o.sfx : (m ? (m[4] || '') : '');
      const mg = /X|M/.test(letters) && !/^S$/.test(letters), fiber = /^S$/.test(letters) || /^Y$/.test(letters), poe = POE[letters] || (letters === 'S' ? '' : '');
      const acc = fiber ? (letters === 'Y' ? 25 : 1) : mg ? 5 : 1, u = UP[sfx] || [o.up || 4, o.upS || 10, 'uplink'];
      const up = o.up || u[0], upS = o.upS || u[1], cls = o.cls || (n <= 12 ? 'Desktop' : '1U Rack');
      const nm = (o.name || 'Catalyst ' + code.replace(/^C(?=\d)/, '')), id = prefix + code.replace(/^C(?=\d)/, '');
      const accTxt = fiber ? (letters === 'Y' ? 'SFP28' : 'SFP') : mg ? 'mGig' : 'GbE';
      bucket.push([id, nm, cls, n, up, Object.assign({ series, cap: o.cap || fmtCap(2 * (n * acc + up * upS)), poe: o.poe != null ? o.poe : poe, l3: o.l3 || 'L3', pdesc: o.pdesc || `${n} × ${accTxt}${poe ? ' PoE' : ''} + ${up} × ${u[2] === 'uplink' ? upS + 'G' : u[2]}` }, o.x || {})]);
    }
    const S92 = 'Catalyst 9200 · branch & entry access', S93 = 'Catalyst 9300 · stackable access', S93X = 'Catalyst 9300X / 9350 · mGig & Silicon One', S94 = 'Catalyst 9400 · modular access', S95 = 'Catalyst 9500 / 9550 · fixed core', S96 = 'Catalyst 9600 / 9610 · modular core';
    ['24T', '48T', '24P', '48P', '24PXG', '48PXG', '24PB', '48PB'].forEach(v => cat(out.cs, 'CS-', 'C9200-' + v, S92, { sfx: '4G' }));
    ['24T-4G', '48T-4G', '24P-4G', '48P-4G', '24T-4X', '48T-4X', '24P-4X', '48P-4X', '24PXG-4X', '48PXG-4X'].forEach(v => cat(out.cs, 'CS-', 'C9200L-' + v, S92));
    [['12T-2X2G', 12], ['8P-2X2G', 8], ['12P-2X2G', 12], ['8UXG-2X', 8], ['8UXG-2XH', 8]].forEach(([v, n]) => cat(out.cs, 'CS-', 'C9200CX-' + v, S92, { cls: 'Compact fanless', n, l3: 'L3 (lite)' }));
    ['24T', '48T', '24P', '48P', '24U', '48U', '24UX', '48UXM', '48UN', '24H', '48H', '24UXB', '24S', '48S'].forEach(v => cat(out.cs, 'CS-', 'C9300-' + v, S93, { sfx: '4X' }));
    ['24T-4G', '48T-4G', '24P-4G', '48P-4G', '24T-4X', '48T-4X', '24P-4X', '48P-4X', '24UXG-4X', '48UXG-4X'].forEach(v => cat(out.cs, 'CS-', 'C9300L-' + v, S93));
    ['24U-4Y', '48U-4Y', '48UX-4Y'].forEach(v => cat(out.cs, 'CS-', 'C9300LM-' + v, S93, { cls: '1U Rack (shallow)' }));
    [['12Y', 12], ['24Y', 24]].forEach(([v, n]) => cat(out.cs, 'CS-', 'C9300X-' + v, S93X, { n, letters: 'Y', sfx: '', up: 4, upS: 100 }));
    ['24HX', '48HX', '48HXN', '48TX'].forEach(v => cat(out.cs, 'CS-', 'C9300X-' + v, S93X, { sfx: '', up: 4, upS: 25, letters: v.slice(2) }));
    ['24T', '48T', '24P', '48P', '24U', '48U', '24HX', '48HX'].forEach(v => cat(out.cs, 'CS-', 'C9350-' + v, S93X, { sfx: '', up: 4, upS: 25 }));
    [['C9404R', 4, 7], ['C9407R', 7, 11], ['C9410R', 10, 14]].forEach(([c, sl, ru]) => cat(out.cs, 'CS-', c, S94, { n: 96, up: 0, upS: 10, letters: 'P', cls: ru + 'U Chassis', cap: fmtCap(sl * 480), poe: 'UPOE+ (module dependent)', pdesc: `${sl}-slot chassis · modelled with 96 ports` }));
    [['C9500-12Q', 12, 40], ['C9500-24Q', 24, 40], ['C9500-40X', 40, 10], ['C9500-16X', 16, 10], ['C9500-24Y4C', 24, 25, 4, 100], ['C9500-48Y4C', 48, 25, 4, 100], ['C9500-32C', 32, 100], ['C9500-32QC', 32, 100], ['C9500X-28C8D', 28, 100, 8, 400], ['C9500X-60L4D', 60, 25, 4, 400], ['C9550-24Y4C', 24, 25, 4, 100], ['C9550-48Y4C', 48, 25, 4, 100], ['C9550-32C', 32, 100]].forEach(([c, n, sp, up = 0, us = 0]) => cat(out.cs, 'CS-', c, c.startsWith('C9550') ? S95 : S95, { n, up, upS: us, letters: '', sfx: '', cls: '1U Rack', cap: fmtCap(2 * (n * sp + up * us)), poe: '', pdesc: `${n} × ${sp}G${up ? ` + ${up} × ${us}G` : ''}` }));
    [['C9606R', 6, 18], ['C9610R', 10, 21]].forEach(([c, sl, ru]) => cat(out.cs, 'CS-', c, S96, { n: 96, up: 0, letters: '', sfx: '', cls: ru + 'U Chassis', cap: fmtCap(sl * 2000), poe: '', pdesc: `${sl}-slot core chassis · modelled with 96 ports` }));
    const S12 = 'Catalyst 1200 · small business L2', S13 = 'Catalyst 1300 · small business L3';
    ['8T-D', '8P-E-2G', '8FP-E-2G', '16T-2G', '16P-2G', '24T-4G', '24P-4G', '24FP-4G', '24T-4X', '24P-4X', '24FP-4X', '48T-4G', '48P-4G', '48T-4X', '48P-4X'].forEach(v => { const n = parseInt(v, 10), sf = (/(\dX|\dG)$/.exec(v) || [])[1] || '2G'; cat(out.cs, 'CS-', 'C1200-' + v, S12, { n, sfx: sf, letters: /FP/.test(v) ? 'FP' : /P/.test(v) ? 'P' : '', l3: 'L2', cls: n <= 8 ? 'Desktop' : '1U Rack' }); });
    ['8T-E-2G', '8P-E-2G', '8FP-2G', '8MGP-2X', '16T-2G', '16P-2G', '16FP-2G', '16XTS', '24T-4G', '24P-4G', '24FP-4G', '24T-4X', '24P-4X', '24FP-4X', '24MGP-4X', '24XTS', '24XS', '48T-4G', '48P-4G', '48FP-4G', '48T-4X', '48P-4X', '48FP-4X', '48MGP-4X', '48XT'].forEach(v => { const n = parseInt(v, 10), sf = (/-(\dX|\dG)$/.exec(v) || [])[1] || (/XTS|XS|XT/.test(v) ? '' : '2G'), lt = /MGP/.test(v) ? 'MGP' : /XTS|XS|XT/.test(v) ? 'X' : /FP/.test(v) ? 'FP' : /P/.test(v) ? 'P' : ''; cat(out.cs, 'CS-', 'C1300-' + v, S13, { n, sfx: sf, letters: lt, up: sf ? undefined : 4, upS: sf ? undefined : 10, cls: n <= 8 ? 'Desktop' : '1U Rack' }); });
    const SI = 'Industrial Ethernet · rugged / OT';
    [['IE-3100-4T2S-E', 4, 2], ['IE-3100-8T2C-E', 8, 2], ['IE-3100-8P2C-E', 8, 2, 'P'], ['IE-3100-18T2C-E', 18, 2], ['IE-3200-8T2S-E', 8, 2], ['IE-3200-8P2S-E', 8, 2, 'P'], ['IE-3300-8T2S-E', 8, 2], ['IE-3300-8P2S-E', 8, 2, 'P'], ['IE-3300-8U2X-E', 8, 2, 'U'], ['IE-3400-8T2S-E', 8, 2], ['IE-3400-8P2S-E', 8, 2, 'P'], ['IE-3400H-8FT-E', 8, 0], ['IE-9310-26S2C-A', 24, 2], ['IE-9310-26S2C-E', 24, 2], ['IE-9320-26S2C-A', 24, 2], ['IE-9320-26S2C-E', 24, 2], ['IE-9320-22P4S2X-A', 22, 6, 'P']].forEach(([c, n, up, l = '']) => cat(out.cs, 'CS-', c, SI, { name: 'Catalyst ' + c, n, up, upS: 1, letters: l, sfx: '', cls: /IE-93/.test(c) ? '1U Rack (rugged)' : 'Rugged (DIN-rail)', l3: /IE-3[34]/.test(c) ? 'L3' : 'L2/L3', cap: fmtCap(2 * (n + up * (/2X/.test(c) ? 4 : 1))) }));
    const SL = 'Legacy / end-of-sale';
    [['2960-X-48', 48, 4, '1U Rack'], ['2960-XR-24', 24, 4, '1U Rack'], ['2960-L-24', 24, 4, '1U Rack'], ['2960-CX-8', 8, 2, 'Compact fanless'], ['3650-48', 48, 4, '1U Rack'], ['3850-48', 48, 4, '1U Rack'], ['4500-E', 96, 0, '7U Chassis'], ['4500-X-32', 32, 0, '1U Rack'], ['6500-E', 96, 0, '9U Chassis'], ['6800', 96, 0, '9U Chassis']].forEach(([c, n, up, cls]) => cat(out.cs, 'CS-', 'C' + c, SL, { name: 'Catalyst ' + c.replace(/-(48|24|8|32)$/, m => /^(2960|3650|3850|4500-X)/.test(c) ? '-' + m.slice(1) : ''), n, up, upS: 10, letters: '', sfx: '', cls, l3: /^(2960-L|2960-X)/.test(c) ? 'L2/L3-lite' : 'L3', pdesc: /Chassis/.test(cls) ? `modular chassis · modelled with ${n} ports` : undefined }));
    // ---- Nexus + MDS (separate vendor) ----
    const SN9 = 'Nexus 9300 · fixed leaf & spine', SN95 = 'Nexus 9500 / 9800 · modular spine', SN3 = 'Nexus 3000 / 3550 · ultra-low latency', SM = 'MDS 9000 · Fibre Channel SAN';
    const nx = (id, name, series, n, sp, up = 0, us = 0, cls = '1U Rack', ex = {}) => out.nx.push([id, name, cls, n, up, Object.assign({ series, cap: fmtCap(2 * (n * sp + up * us)), l3: 'L3', pdesc: `${n} × ${sp}G${up ? ` + ${up} × ${us}G` : ''}` }, ex)]);
    [['N9K-C93180YC-FX3', 48, 25, 6, 100], ['N9K-C93180YC-FX3S', 48, 25, 6, 100], ['N9K-C93108TC-FX3P', 48, 10, 6, 100], ['N9K-C93108TC-FX3', 48, 10, 6, 100], ['N9K-C9348GC-FX3', 48, 1, 4, 25], ['N9K-C9348GC-FX3PH', 48, 1, 4, 25], ['N9K-C93240YC-FX2', 48, 25, 12, 100], ['N9K-C9336C-FX2', 36, 100], ['N9K-C9336C-FX2-E', 36, 100], ['N9K-C9364C-GX', 64, 100], ['N9K-C9316D-GX', 16, 400], ['N9K-C93600CD-GX', 28, 100, 8, 400], ['N9K-C9332D-GX2B', 32, 400], ['N9K-C9364D-GX2A', 64, 400], ['N9K-C9348D-GX2A', 48, 400], ['N9K-C9332E-H1', 32, 800], ['N9K-C9364E-H1', 64, 800], ['N9324C-SE1U', 24, 100], ['N9348Y2C6D-SE1U', 48, 25, 8, 100]].forEach(([c, n, sp, up, us]) => nx(c, 'Nexus ' + c.replace(/^N9K-C?/, '').replace(/^N/, ''), SN9, n, sp, up, us, '1U Rack', /SE1U/.test(c) ? { pdesc: `${n} × ${sp}G + integrated Hypershield DPU` } : {}));
    [['N9K-C9504', 4, 7], ['N9K-C9508', 8, 13], ['N9K-C9516', 16, 21], ['N9K-C9804', 4, 16], ['N9K-C9808', 8, 16]].forEach(([c, sl, ru]) => nx(c, 'Nexus ' + c.replace('N9K-C', ''), SN95, 64, 100, 0, 0, ru + 'U Chassis', { cap: fmtCap(sl * 3600), pdesc: `${sl}-slot chassis · modelled with 64 ports` }));
    [['N3K-C3548P-XL', 48, 10], ['N3K-C34180YC', 48, 25, 6, 100], ['N3K-C3432D-S', 32, 100], ['N3K-C3408-S', 8, 400], ['N3550-F', 24, 10]].forEach(([c, n, sp, up, us]) => nx(c, 'Nexus ' + c.replace(/^N3K-C/, '').replace(/^N/, ''), SN3, n, sp, up, us, '1U Rack', c === 'N3550-F' ? { l3: 'L1/L2 FPGA' } : {}));
    [['MDS 9132T', 32, 32], ['MDS 9148T', 48, 32], ['MDS 9124V', 24, 64], ['MDS 9148V', 48, 64], ['MDS 9396V', 96, 64]].forEach(([c, n, sp]) => nx('MDS-' + c.slice(4), c, SM, n, sp, 0, 0, '1U Rack', { l3: 'FC', pdesc: `${n} × ${sp}G Fibre Channel`, cap: fmtCap(n * sp * 2) }));
    [['MDS 9706', 6, 9], ['MDS 9710', 10, 14], ['MDS 9718', 18, 26]].forEach(([c, sl, ru]) => nx('MDS-' + c.slice(4), c, SM, 96, 32, 0, 0, ru + 'U Chassis', { l3: 'FC', pdesc: `director · ${sl} slots · modelled with 96 ports`, cap: fmtCap(sl * 1500) }));
    // ---- Meraki (separate vendor) ----
    const SM1 = 'Meraki MS130 · access', SM15 = 'Meraki MS150 · next-gen access', SM39 = 'Meraki MS390 · enterprise', SMC = 'Catalyst 9000-M · cloud-managed', SMA = 'Meraki MS400 · aggregation & core';
    const mr = (code, series, n, up, accS, upS, letters, cls, x = {}) => out.ms.push(['MS-' + code, code.startsWith('C') ? 'Catalyst ' + code.replace(/^C/, '') : 'Meraki ' + code, cls || (n <= 12 ? 'Desktop' : '1U Rack'), n, up, Object.assign({ series, cap: fmtCap(2 * (n * accS + up * upS)), poe: POE[letters] || '', l3: 'L3', pdesc: `${n} × ${accS > 1 ? 'mGig' : 'GbE'}${POE[letters] ? ' PoE' : ''} + ${up} × ${upS}G` }, x)]);
    [['MS130-8', 8, 1, ''], ['MS130-8P', 8, 1, 'P'], ['MS130-8X', 8, 5, 'P'], ['MS130-12X', 12, 5, 'P'], ['MS130-24', 24, 1, ''], ['MS130-24P', 24, 1, 'P'], ['MS130-24X', 24, 5, 'P'], ['MS130-48', 48, 1, ''], ['MS130-48P', 48, 1, 'P'], ['MS130-48X', 48, 5, 'P'], ['MS130R-8P', 8, 1, 'P']].forEach(([c, n, a, l]) => mr(c, SM1, n, c.includes('12X') ? 2 : n > 12 ? 4 : 2, a, c.includes('X') ? 10 : 1, l, c.includes('R-') ? 'Rugged (compact)' : undefined, { l3: 'L2/L3-lite' }));
    [['MS150-24T', 24, 1, ''], ['MS150-24P', 24, 1, 'P'], ['MS150-24X', 24, 5, 'U'], ['MS150-48T', 48, 1, ''], ['MS150-48P', 48, 1, 'P'], ['MS150-48X', 48, 5, 'U'], ['MS150-48LP', 48, 1, 'LP'], ['MS150-48FP', 48, 1, 'FP']].forEach(([c, n, a, l]) => mr(c, SM15, n, 4, a, 10, l, '1U Rack (shallow)'));
    ['24', '24P', '24U', '24UX', '48', '48P', '48U', '48UX', '48UX2'].forEach(v => mr('MS390-' + v, SM39, parseInt(v, 10), 4, /X/.test(v) ? 5 : 1, 10, v.replace(/^\d+/, '').replace(/2$/, '') || ''));
    ['C9200L-24P-4G-M', 'C9200L-48P-4G-M', 'C9200L-24P-4X-M', 'C9200L-48P-4X-M', 'C9300-24T-M', 'C9300-48T-M', 'C9300-24P-M', 'C9300-48P-M', 'C9300-24U-M', 'C9300-48U-M', 'C9300-24UX-M', 'C9300-48UXM-M', 'C9300-48UN-M', 'C9300X-24Y-M', 'C9300X-48HX-M', 'C9300X-48TX-M'].forEach(c => { const m = /^C(\d+X?L?)-(\d+)([A-Z]*)(?:-(4[GX]))?-M$/.exec(c), n = +m[2], l = m[3], mgx = /X|M|N/.test(l), fib = l === 'Y'; mr(c, SMC, n, 4, fib ? 25 : mgx ? 5 : 1, m[4] === '4G' ? 1 : m[4] === '4X' ? 10 : 25, fib ? '' : l.replace('M', '').replace('N', ''), '1U Rack', { name: 'Catalyst ' + c.replace(/^C/, '') }); });
    [['MS410-16', 16, 1], ['MS410-32', 32, 1], ['MS425-16', 16, 10], ['MS425-32', 32, 10], ['MS450-12', 12, 40]].forEach(([c, n, sp]) => mr(c, SMA, n, 0, sp, 0, '', '1U Rack', { pdesc: `${n} × ${sp}G ${sp === 1 ? 'SFP' : sp === 10 ? 'SFP+' : 'QSFP+'}` }));
    return out;
  })();
  // keep only models whose id or display name is not already defined
  const fresh = (rows, have) => { const seen = new Set(have.flatMap(r => [r[0], r[1]])); return rows.filter(r => { if (seen.has(r[0]) || seen.has(r[1])) return false; seen.add(r[0]); seen.add(r[1]); return true; }); };
  const CISCO_BASE = [
      ['CS-1000-24T', 'Catalyst 1000-24T-4G-L', 'Desktop', 24, 4, { series: 'Catalyst 1000 · entry', cap: '56 Gbps', pdesc: '24 × GbE + 4 SFP' }],
      ['CS-1000-24P', 'Catalyst 1000-24P-4G-L', '1U Rack', 24, 4, { series: 'Catalyst 1000 · entry', cap: '56 Gbps', poe: 'PoE+ 195 W', pdesc: '24 × GbE PoE+ + 4 SFP' }],
      ['CS-9200L-24T', 'Catalyst 9200L-24T-4G', '1U Rack', 24, 4, { series: 'Catalyst 9200 · branch & entry access', cap: '128 Gbps', l3: 'L3 (lite)', pdesc: '24 × GbE + 4 SFP' }],
      ['CS-9300-48P', 'Catalyst 9300-48P', '1U Rack', 48, 4, { cap: '480 Gbps', poe: 'PoE+ 437 W', l3: 'L3', pdesc: '48 × GbE PoE+ + 4 uplinks', series: 'Catalyst 9300 · stackable access' }],
  ];
  reg('cisco-sw', {
    label: 'Cisco', fam: 'ios', nm: 'cisco', flavor: 'cisco', fw: 'Cisco IOS Software [Cupertino], Catalyst L3 Switch Software, Version 17.9.4 (emulated)', rom: 'n/a', defHost: 'Switch', defVlan: 'default', stpMode: 'rapid-pvst', macFmt: 'dot', pass: 'cisco', defaultLogin: 'admin / cisco',
    serial: () => 'FOC' + rnd(2200, 2499) + 'X' + rnd(1000, 9999), motd: 'User Access Verification — type "enable", then "configure terminal". "?" lists commands.',
    palette: PALETTE('#46525d', '#667380', '#87949f', '#049fd9'),
    bootRows: ['Initializing flash ................. OK', 'Loading IOS image ................. OK', 'POST: CPU, memory, ports ......... PASS'],
    list: CISCO_BASE.concat(fresh(CISCO_EXTRA.cs, CISCO_BASE).map(r => (r[5].series ? r : r))),
  });
  reg('cisco-nx', {
    label: 'Cisco Nexus / MDS', fam: 'ios', nm: 'cisco', flavor: 'cisco', fw: 'Cisco Nexus Operating System (NX-OS) Software 10.3(4a) (emulated; IOS-style CLI)', rom: 'n/a', defHost: 'Nexus', defVlan: 'default', stpMode: 'rapid-pvst', macFmt: 'dot', pass: 'cisco', defaultLogin: 'admin / cisco',
    serial: () => 'FDO' + rnd(2200, 2499) + 'N' + rnd(1000, 9999), motd: 'Nexus emulation — IOS-style CLI: "enable", then "configure terminal".',
    palette: PALETTE('#2a3a4a', '#41566b', '#5a7088', '#049fd9'),
    bootRows: ['Initializing system ............... OK', 'Loading NX-OS image .............. OK', 'POST: ASIC, memory, ports ........ PASS'],
    list: fresh(CISCO_EXTRA.nx, []),
  });
  reg('meraki-sw', {
    label: 'Cisco Meraki', fam: 'ios', nm: 'cisco', flavor: 'cisco', fw: 'Meraki MS 17.2 (cloud-managed; emulated with a local IOS-style CLI)', rom: 'n/a', defHost: 'Meraki-MS', defVlan: 'default', stpMode: 'rapid-pvst', macFmt: 'dot', pass: 'meraki', defaultLogin: 'admin / meraki',
    serial: () => 'Q2' + String.fromCharCode(65 + rnd(0, 25)) + String.fromCharCode(65 + rnd(0, 25)) + '-' + rnd(1000, 9999) + '-' + rnd(1000, 9999), motd: 'Meraki switches are normally managed from the Dashboard; this emulation exposes a local CLI.',
    palette: PALETTE('#3a4a3a', '#55705a', '#76957a', '#67b346'),
    bootRows: ['Initializing system ............... OK', 'Contacting Dashboard ............. OK', 'Self test ........................ PASS'],
    list: fresh(CISCO_EXTRA.ms, []),
  });
  reg('aruba-sw', {
    label: 'Aruba (HPE Networking)', fam: 'pc', nm: 'num', fw: 'WC.16.11.0012 (AOS-S, emulated)', rom: 'WC.17.02.0003', defHost: 'Aruba-Switch', defVlan: 'DEFAULT_VLAN', stpMode: 'mstp', macFmt: 'hp', pass: 'aruba', defaultLogin: 'admin / aruba',
    serial: () => 'SG' + rnd(10, 99) + 'KN' + rnd(10000, 99999), motd: 'AOS-S CLI — type "enable" for manager mode, then "configure".',
    palette: PALETTE('#2b3137', '#434b53', '#5a646d', '#01a982'),
    bootRows: ['Initializing system ............... OK', 'Loading AOS-S image .............. OK', 'Self test ........................ PASS'],
    list: [
      ['AR-2540-24G', 'Aruba 2540 24G PoE+ 4SFP+', '1U Rack', 24, 4, { cap: '128 Gbps', poe: 'PoE+ 382 W', pdesc: '24 × GbE PoE+ + 4 SFP+' }],
      ['AR-2930F-24G', 'Aruba 2930F 24G 4SFP+', '1U Rack', 24, 4, { cap: '128 Gbps', l3: 'L3 (static)', pdesc: '24 × GbE + 4 SFP+' }],
      ['AR-2930F-48G', 'Aruba 2930F 48G PoE+ 4SFP+', '1U Rack', 48, 4, { cap: '176 Gbps', poe: 'PoE+ 740 W', l3: 'L3 (static)', pdesc: '48 × GbE PoE+ + 4 SFP+' }],
      ['AR-3810M-24G', 'Aruba 3810M 24G 1-slot', '1U Rack', 24, 1, { cap: '208 Gbps', l3: 'L3', pdesc: '24 × GbE + 1 module slot' }],
    ],
  });
  reg('hp-sw', {
    label: 'HP / HPE ProCurve', fam: 'pc', nm: 'num', fw: 'YA.16.10.0003 (ProCurve, emulated)', rom: 'YA.15.30', defHost: 'ProCurve', defVlan: 'DEFAULT_VLAN', stpMode: 'mstp', macFmt: 'hp', pass: 'hp', defaultLogin: 'admin / hp',
    serial: () => 'CN' + rnd(10, 99) + 'FK' + rnd(10000, 99999), motd: 'ProCurve CLI — type "enable" for manager mode, then "configure".',
    palette: PALETTE('#30343a', '#474c53', '#5e646c', '#0096d6'),
    bootRows: ['Initializing system ............... OK', 'Loading ProVision image .......... OK', 'Self test ........................ PASS'],
    list: [
      ['HP-2530-24G', 'HP 2530-24G', '1U Rack', 24, 4, { cap: '41.6 Gbps', pdesc: '24 × GbE + 4 SFP' }],
      ['HP-2530-48G', 'HP 2530-48G', '1U Rack', 48, 4, { cap: '104 Gbps', pdesc: '48 × GbE + 4 SFP' }],
      ['HP-2920-24G', 'HP 2920-24G', '1U Rack', 24, 4, { cap: '128 Gbps', l3: 'L3 (static)', pdesc: '24 × GbE + 4 SFP' }],
      ['HP-2920-48G', 'HP 2920-48G-PoE+', '1U Rack', 48, 4, { cap: '176 Gbps', poe: 'PoE+ 740 W', l3: 'L3 (static)', pdesc: '48 × GbE PoE+ + 4 SFP' }],
    ],
  });
  // ---------- extended D-Link line-up (generated; specs are approximate) ----------
  const DLINK_BASE = [
      ['DL-1210-10', 'DGS-1210-10', 'Desktop', 8, 2, { series: 'DGS-1210 · Smart Managed Plus', cap: '20 Gbps', pdesc: '8 × GbE + 2 SFP' }],
      ['DL-1210-28', 'DGS-1210-28', '1U Rack', 24, 4, { series: 'DGS-1210 · Smart Managed Plus', cap: '56 Gbps', pdesc: '24 × GbE + 4 SFP' }],
      ['DL-1210-52', 'DGS-1210-52', '1U Rack', 48, 4, { series: 'DGS-1210 · Smart Managed Plus', cap: '104 Gbps', pdesc: '48 × GbE + 4 SFP' }],
      ['DL-1510-28X', 'DGS-1510-28X', '1U Rack', 24, 4, { series: 'DGS-1510 · Stackable L2+', cap: '128 Gbps', l3: 'L3 (lite)', pdesc: '24 × GbE + 4 SFP+' }],
  ];
  const DLINK_EXTRA = (() => {
    const cap = g => g >= 1000 ? (g / 1000).toFixed(1).replace(/\.0$/, '') + ' Tbps' : Math.round(g) + ' Gbps';
    // [model, access ports, uplinks, uplink Gbps, PoE letter, layer, access Gbps]
    const T = {
      'DGS-1100 · Smart Managed': [['DGS-1100-05PDV2', 5, 0, 0, 'P'], ['DGS-1100-08V2', 8, 0, 0, ''], ['DGS-1100-08PV2', 8, 0, 0, 'P'], ['DGS-1100-10MPV2', 8, 2, 1, 'P'], ['DGS-1100-16V2', 16, 0, 0, ''], ['DGS-1100-24V2', 24, 0, 0, ''], ['DGS-1100-24PV2', 24, 0, 0, 'P'], ['DGS-1100-26MPV2', 24, 2, 1, 'P']],
      'DGS-1210 · Smart Managed Plus': [['DGS-1210-10P', 8, 2, 1, 'P'], ['DGS-1210-10MP', 8, 2, 1, 'P'], ['DGS-1210-16', 16, 0, 0, ''], ['DGS-1210-20', 16, 4, 1, ''], ['DGS-1210-24', 24, 0, 0, ''], ['DGS-1210-24P', 24, 0, 0, 'P'], ['DGS-1210-28P', 24, 4, 1, 'P'], ['DGS-1210-28MP', 24, 4, 1, 'P'], ['DGS-1210-28X', 24, 4, 10, ''], ['DGS-1210-28XMP', 24, 4, 10, 'P'], ['DGS-1210-48', 48, 4, 1, ''], ['DGS-1210-52MP', 48, 4, 1, 'P']],
      'DGS-1250 · Smart Managed (10G uplinks)': [['DGS-1250-28X', 24, 4, 10, ''], ['DGS-1250-28XMP', 24, 4, 10, 'P'], ['DGS-1250-52X', 48, 4, 10, ''], ['DGS-1250-52XMP', 48, 4, 10, 'P']],
      'DGS-1510 · Stackable L2+': [['DGS-1510-20', 16, 4, 1, '', 'L2+'], ['DGS-1510-28', 24, 4, 1, '', 'L2+'], ['DGS-1510-28P', 24, 4, 1, 'P', 'L2+'], ['DGS-1510-28XMP', 24, 4, 10, 'P', 'L2+'], ['DGS-1510-52', 48, 4, 1, '', 'L2+'], ['DGS-1510-52X', 48, 4, 10, '', 'L2+'], ['DGS-1510-52XMP', 48, 4, 10, 'P', 'L2+']],
      'DGS-1520 · Stackable L3 (10G)': [['DGS-1520-28', 24, 4, 10, '', 'L3'], ['DGS-1520-28MP', 24, 4, 10, 'P', 'L3'], ['DGS-1520-52', 48, 4, 10, '', 'L3'], ['DGS-1520-52MP', 48, 4, 10, 'P', 'L3']],
      'DGS-1530 · Stackable L2+': [['DGS-1530-28', 24, 4, 10, '', 'L2+'], ['DGS-1530-28P', 24, 4, 10, 'P', 'L2+'], ['DGS-1530-28S', 24, 4, 10, '', 'L2+'], ['DGS-1530-52', 48, 4, 10, '', 'L2+'], ['DGS-1530-52P', 48, 4, 10, 'P', 'L2+']],
      'DGS-3000 · Managed L2': [['DGS-3000-20L', 16, 4, 1, ''], ['DGS-3000-28L', 24, 4, 1, ''], ['DGS-3000-28X', 24, 4, 10, ''], ['DGS-3000-28XS', 24, 4, 10, ''], ['DGS-3000-28LP', 24, 4, 1, 'P'], ['DGS-3000-28XMP', 24, 4, 10, 'P'], ['DGS-3000-52L', 48, 4, 1, ''], ['DGS-3000-52X', 48, 4, 10, '']],
      'DGS-3130 · Stackable L3': [['DGS-3130-30TS', 24, 6, 10, '', 'L3'], ['DGS-3130-30S', 24, 6, 10, '', 'L3'], ['DGS-3130-54TS', 48, 6, 10, '', 'L3'], ['DGS-3130-54S', 48, 6, 10, '', 'L3'], ['DGS-3130-54PS', 48, 6, 10, 'P', 'L3']],
      'DGS-3630 · L3 Core / Aggregation': [['DGS-3630-28TC', 20, 8, 10, '', 'L3'], ['DGS-3630-28SC', 20, 8, 10, '', 'L3'], ['DGS-3630-28PC', 20, 8, 10, 'P', 'L3'], ['DGS-3630-52TC', 48, 4, 10, '', 'L3'], ['DGS-3630-52PC', 48, 4, 10, 'P', 'L3']],
      'DXS · 10G / 40G': [['DXS-1210-10TS', 8, 2, 10, '', 'L2+'], ['DXS-1210-12TC', 10, 2, 10, '', 'L2+'], ['DXS-1210-12SC', 10, 2, 10, '', 'L2+'], ['DXS-1210-16TC', 12, 4, 10, '', 'L2+'], ['DXS-1210-28T', 24, 4, 10, '', 'L2+'], ['DXS-1210-28S', 24, 4, 10, '', 'L2+'], ['DXS-3410-32XY', 32, 2, 100, '', 'L3'], ['DXS-3410-32SY', 32, 2, 100, '', 'L3'], ['DXS-3610-54T', 48, 6, 100, '', 'L3'], ['DXS-3610-54S', 48, 6, 100, '', 'L3']],
      'DES · Fast Ethernet': [['DES-1210-08P', 8, 0, 0, 'P', 'L2', .1], ['DES-1210-26', 24, 2, 1, '', 'L2', .1], ['DES-1210-28', 24, 4, 1, '', 'L2', .1], ['DES-1210-28P', 24, 4, 1, 'P', 'L2', .1], ['DES-1210-52', 48, 4, 1, '', 'L2', .1]],
      'DIS · Industrial': [['DIS-200G-12S', 10, 2, 1, '', 'L2'], ['DIS-200G-12PS', 10, 2, 1, 'P', 'L2'], ['DIS-200G-12SW', 10, 2, 1, '', 'L2'], ['DIS-300G-12SW', 10, 2, 1, '', 'L2+'], ['DIS-300G-12PSW', 10, 2, 1, 'P', 'L2+']],
      'DBS · Nuclias cloud-managed': [['DBS-2000-10MP', 8, 2, 1, 'P'], ['DBS-2000-28', 24, 4, 1, ''], ['DBS-2000-28P', 24, 4, 1, 'P'], ['DBS-2000-52', 48, 4, 1, ''], ['DBS-2000-52MP', 48, 4, 1, 'P']],
    };
    const out = [];
    Object.entries(T).forEach(([series, rows]) => rows.forEach(([m, n, up, us, pl, l3, acc0]) => {
      const acc = acc0 || (/^DXS/.test(m) ? 10 : 1), aTxt = acc < 1 ? 'FE' : acc >= 10 ? '10G' : 'GbE', uTxt = us >= 100 ? 'QSFP28/SFP28' : us >= 10 ? 'SFP+' : 'SFP';
      out.push(['DL-' + m, m, /^DIS/.test(m) ? 'Rugged (DIN-rail)' : n <= 10 ? 'Desktop' : '1U Rack', n, up, { series, cap: cap(2 * (n * acc + up * us)), poe: pl ? 'PoE' + (/MP|P/.test(m) ? '+' : '') : '', l3: l3 || 'L2', pdesc: `${n} × ${aTxt}${pl ? ' PoE' : ''}${up ? ` + ${up} × ${uTxt}` : ''}` }]);
    }));
    return out;
  })();
  reg('dlink-sw', {
    label: 'D-Link', fam: 'dl', nm: 'num', fw: '6.20.B012 (D-Link DGS firmware, emulated)', rom: '1.00.B002', defHost: 'D-Link', defVlan: 'default', stpMode: 'rstp', macFmt: 'dash', pass: 'admin', defaultLogin: 'admin / admin',
    serial: () => 'R' + rnd(1, 9) + 'N' + rnd(1000000, 9999999), motd: 'D-Link CLI — type "?" for the command list. "save" writes the configuration.',
    palette: PALETTE('#3a4047', '#545b63', '#6c747d', '#00a1e4'),
    bootRows: ['Power-on self test ................ PASS', 'Loading firmware ................. OK', 'Initializing ports ............... OK'],
    list: DLINK_BASE.concat(fresh(DLINK_EXTRA, DLINK_BASE)),
  });
  reg('tplink-sw', {
    label: 'TP-Link JetStream', fam: 'ios', nm: 'tplink', flavor: 'tplink', fw: 'TP-Link JetStream 1.0.0 Build 20230912 Rel.45012 (emulated)', rom: 'n/a', defHost: 'TL-Switch', defVlan: 'System-VLAN', stpMode: 'rstp', macFmt: 'dash', pass: 'admin', defaultLogin: 'admin / admin',
    serial: () => '22' + rnd(10000000, 99999999) + 'TP', motd: 'JetStream CLI — type "enable", then "configure". VLAN membership: "switchport general allowed vlan <id> tagged|untagged".',
    palette: PALETTE('#1c2024', '#2e343a', '#454c53', '#4acbd6'),
    bootRows: ['Initializing bootloader ........... OK', 'Loading JetStream image .......... OK', 'Initializing ports ............... OK'],
    list: [
      ['TP-SG2008', 'TL-SG2008', 'Desktop', 8, 0, { cap: '16 Gbps', pdesc: '8 × GbE' }],
      ['TP-SG2210P', 'TL-SG2210P', 'Desktop', 8, 2, { cap: '20 Gbps', poe: 'PoE+ 150 W', pdesc: '8 × GbE PoE+ + 2 SFP' }],
      ['TP-SG3428', 'TL-SG3428', '1U Rack', 24, 4, { cap: '56 Gbps', l3: 'L2+', pdesc: '24 × GbE + 4 SFP' }],
      ['TP-SG3452', 'TL-SG3452', '1U Rack', 48, 4, { cap: '104 Gbps', l3: 'L2+', pdesc: '48 × GbE + 4 SFP' }],
    ],
  });
  reg('ruijie-sw', {
    label: 'Ruijie', fam: 'ios', nm: 'ruijie', flavor: 'ruijie', fw: 'Ruijie Networks RGOS 12.5(4)B1006 (emulated)', rom: 'n/a', defHost: 'Ruijie', defVlan: 'VLAN0001', stpMode: 'rstp', macFmt: 'dot', pass: 'admin', defaultLogin: 'admin / admin',
    serial: () => 'G1' + rnd(10, 99) + 'Q' + rnd(100000, 999999), motd: 'Ruijie RGOS — type "enable", then "configure terminal".',
    palette: PALETTE('#2f3a46', '#475563', '#5f6f7f', '#e60012'),
    bootRows: ['Initializing bootloader ........... OK', 'Loading RGOS image ............... OK', 'Initializing ports ............... OK'],
    list: [
      ['RJ-S1960-24', 'RG-S1960-24GT4SFP', '1U Rack', 24, 4, { cap: '56 Gbps', pdesc: '24 × GbE + 4 SFP' }],
      ['RJ-S2910-24', 'RG-S2910-24GT4XS-E', '1U Rack', 24, 4, { cap: '128 Gbps', l3: 'L3 (lite)', pdesc: '24 × GbE + 4 SFP+' }],
      ['RJ-S5310-48', 'RG-S5310-48GT4XS-E', '1U Rack', 48, 4, { cap: '336 Gbps', l3: 'L3', pdesc: '48 × GbE + 4 SFP+' }],
      ['RJ-NBS3100', 'RG-NBS3100-24GT4SFP', '1U Rack', 24, 4, { cap: '56 Gbps', pdesc: '24 × GbE + 4 SFP' }],
    ],
  });
})();
