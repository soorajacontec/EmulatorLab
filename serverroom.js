'use strict';
/* Virtual Server Room for Emulator Lab: build a room of 19" racks, mount existing emulated devices and
   new generic equipment (servers, storage, UPS, patch panels ...) and watch power, heat and cooling.
   Unofficial training tool. Power draw, heat and battery figures are simplified approximations.
   One simulation tick represents one minute of room time. */
(() => {
  const KEY = 'emu.rooms';
  const loadRooms = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  let rooms = loadRooms();
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(rooms)); } catch (e) { } };
  const ROOM = window.ROOM = { id: null };
  const UH = 22;                                              // pixel height of one rack unit

  // ---------- equipment catalogue: [key, label, icon, height U, watts, class, extra] ----------
  const E = (key, label, icon, h, w, cls, x = {}) => Object.assign({ key, label, icon, h, w, cls }, x);
  const EQUIP = {
    'Servers & storage': [E('srv1', 'Rack server 1U', '🖥', 1, 350, 'srv'), E('srv2', 'Rack server 2U', '🖥', 2, 550, 'srv'), E('srv4', 'Rack server 4U', '🖥', 4, 1100, 'srv'), E('blade', 'Blade chassis 10U', '🗄', 10, 3500, 'srv'), E('storage', 'Storage array 2U', '💾', 2, 600, 'sto')],
    'Network (generic)': [E('sw24', 'Switch 24-port', '🔀', 1, 120, 'net'), E('sw48', 'Switch 48-port', '🔀', 1, 250, 'net'), E('fw', 'Firewall', '🛡', 1, 220, 'net'), E('rt', 'Router', '🧭', 1, 180, 'net'), E('lb', 'Load balancer', '⚖', 1, 260, 'net')],
    'Power & access': [E('ups', 'UPS 2U (500 Wh)', '🔋', 2, 60, 'pwr', { wh: 500 }), E('ups3', 'UPS 3U (900 Wh)', '🔋', 3, 90, 'pwr', { wh: 900 }), E('pdu', 'Rack PDU', '🔌', 1, 15, 'pwr'), E('kvm', 'KVM console', '⌨', 1, 40, 'net')],
    'Passive': [E('patch', 'Patch panel 24-port', '▦', 1, 0, 'pas'), E('cable', 'Cable manager', '≡', 1, 0, 'pas'), E('shelf', 'Shelf', '▬', 1, 0, 'pas'), E('blank', 'Blanking panel', '▭', 1, 0, 'pas')],
  };
  const EQ_FLAT = Object.values(EQUIP).flat();
  const WATTS = { firewall: 200, router: 180, loadbalancer: 260, ids: 220, switch: 150, wireless: 150, gateway: 40, modem: 15, bridge: 20, camera: 12, nvr: 70, acs: 25, bio: 15, bms: 60 };
  const catOf = id => (VENDORS[MODELS[id].v].category || 'firewall');
  const catIcon = k => (CATEGORIES.find(c => c.key === k) || {}).icon || '🔷';
  const modelWatts = id => { const c = catOf(id); return c === 'switch' && MODELS[id].ports.length > 30 ? 300 : (WATTS[c] ?? 30); };
  const rackable = id => MODELS[id].cls !== 'Virtual Machine';
  const cur = () => rooms.find(r => r.id === ROOM.id);
  const rackOf = (room, itemId) => room.racks.find(r => r.items.some(i => i.id === itemId));
  const itemBy = (room, id) => { for (const r of room.racks) { const i = r.items.find(x => x.id === id); if (i) return i; } return null; };
  const isUps = i => i.cls === 'pwr' && !!i.wh;
  const seqId = (room, p) => p + (room.seq = (room.seq || 0) + 1);

  // ---------- placement ----------
  const fits = (rack, u, h, ignore) => u >= 1 && u + h - 1 <= rack.u && !rack.items.some(i => i.id !== ignore && !(u + h - 1 < i.u || u > i.u + i.h - 1));
  function firstFit(rack, h, from = 1) { for (let u = from; u + h - 1 <= rack.u; u++) if (fits(rack, u, h)) return u; for (let u = 1; u < from && u + h - 1 <= rack.u; u++) if (fits(rack, u, h)) return u; return 0; }
  function mount(room, rack, spec, u) {
    const at = u && fits(rack, u, spec.h) ? u : firstFit(rack, spec.h); if (!at) return null;
    const base = spec.name, same = room.racks.flatMap(r => r.items).filter(i => i.base === base).length;
    const it = Object.assign({}, spec, { id: seqId(room, 'i'), base, name: same ? `${base} ${same + 1}` : base, u: at, on: true, eff: true, load: rnd(20, 60), temp: 24, bat: 100 });
    rack.items.push(it); return it;
  }
  const specGen = key => { const g = EQ_FLAT.find(x => x.key === key); return { key, name: g.label, icon: g.icon, h: g.h, w: g.w, cls: g.cls, wh: g.wh || 0, model: null }; };
  const specModel = id => ({ key: 'model', name: MODELS[id].name, icon: catIcon(catOf(id)), h: 1, w: modelWatts(id), cls: 'net', wh: 0, model: id });
  const newRack = (room, name, u = 42) => ({ id: seqId(room, 'r'), name, u, pdu: 5, items: [], tripped: false, powered: true, temp: 24 });

  // ---------- simulation (one tick = one minute) ----------
  const draw = i => (i.eff ? i.w * (i.cls === 'pas' ? 0 : isUps(i) ? 1 : 0.55 + 0.45 * i.load / 100) : 0);
  const nominal = rack => rack.items.filter(i => i.on && !isUps(i)).reduce((s, i) => s + (i.cls === 'pas' ? 0 : i.w * (0.55 + 0.45 * i.load / 100)), 0);
  function raise(room, lvl, msg) { room.alerts = room.alerts || []; room.alerts.unshift({ t: ts().slice(11), lvl, msg }); if (room.alerts.length > 40) room.alerts.length = 40; }
  function step(room) {
    const prev = room.prev || (room.prev = {}), coolOn = room.cool !== 'fail', capKW = coolOn ? room.coolKW : 0;
    room.racks.forEach(r => {
      const ups = r.items.filter(isUps), nom = nominal(r), kw = nom / 1000;
      if (kw > r.pdu && !r.tripped) { r.tripped = true; raise(room, 'crit', `${r.name}: PDU overloaded (${kw.toFixed(1)} kW > ${r.pdu} kW) — breaker tripped`); }
      let powered = !r.tripped;
      if (room.grid === 'off') {
        const have = ups.reduce((n, u) => n + u.bat / 100 * u.wh, 0);
        if (ups.length && have > 0 && !r.tripped) { const drain = nom / 60; ups.forEach(u => { u.bat = Math.max(0, u.bat - drain / ups.length / u.wh * 100); }); powered = ups.some(u => u.bat > 0.5); if (!prev['b' + r.id]) { prev['b' + r.id] = 1; raise(room, 'warn', `${r.name}: on UPS battery`); } if (!powered) raise(room, 'crit', `${r.name}: UPS battery depleted — rack is down`); }
        else powered = false;
      } else { ups.forEach(u => { u.bat = Math.min(100, u.bat + 5); }); delete prev['b' + r.id]; }
      if (prev['p' + r.id] === true && !powered && room.grid === 'off' && !ups.length) raise(room, 'crit', `${r.name}: lost power (no UPS)`);
      prev['p' + r.id] = powered; r.powered = powered;
      r.items.forEach(i => { i.eff = i.on && powered; if (i.eff) i.load = Math.max(5, Math.min(100, i.load + rnd(-8, 8))); });
    });
    const heat = room.racks.reduce((s, r) => s + r.items.reduce((a, i) => a + draw(i), 0), 0) / 1000;
    const target = room.ambient + 0.35 * heat + (heat > capKW ? (heat - capKW) * 5 + (capKW === 0 ? 8 : 0) : 0);
    room.temp = Math.round((room.temp + (target - room.temp) * 0.3 + (Math.random() - .5) * .2) * 10) / 10; room.heat = Math.round(heat * 100) / 100;
    room.racks.forEach(r => {
      const kw = r.items.reduce((a, i) => a + draw(i), 0) / 1000; r.temp = Math.round((room.temp + kw * 1.4) * 10) / 10;
      r.items.forEach(i => { i.temp = Math.round((r.temp + (i.eff ? 6 * i.load / 100 : 0)) * 10) / 10; if (i.on && i.temp > 45 && i.cls !== 'pas' && i.cls !== 'pwr') { i.on = false; i.eff = false; raise(room, 'crit', `${r.name} · ${i.name}: thermal shutdown at ${i.temp} °C`); } });
    });
    const st = room.temp > 40 ? 'crit' : room.temp > 32 ? 'warn' : 'ok'; if (prev.temp !== st) { if (st !== 'ok') raise(room, st, `Room temperature ${st === 'crit' ? 'critical' : 'high'}: ${room.temp} °C`); else if (prev.temp) raise(room, 'info', `Room temperature back to normal (${room.temp} °C)`); prev.temp = st; }
  }
  setInterval(() => { if (!ROOM.id || S.model) return; const room = cur(); if (!room) return; step(room); persist(); const v = $('#rmdyn'); if (v) { v.innerHTML = dynamic(room); } }, 2000);

  // ---------- templates ----------
  const firstModel = cat => Object.keys(MODELS).find(id => catOf(id) === cat && rackable(id));
  const modelOr = (id, cat) => MODELS[id] ? id : firstModel(cat);
  function build(kind) {
    const room = { id: 'room' + Date.now().toString(36), name: kind === 'small' ? 'Small office server room' : kind === 'dc' ? 'Data-centre row' : 'New server room', racks: [], seq: 0, grid: 'on', cool: 'ok', coolKW: kind === 'dc' ? 12 : 4, ambient: 22, temp: 23, heat: 0, alerts: [], created: Date.now() };
    const M = (rack, spec, u) => mount(room, rack, spec, u), G = k => specGen(k);
    if (kind === 'small') {
      const r = newRack(room, 'Rack 1'); room.racks.push(r); r.pdu = 3;
      M(r, G('ups'), 1); M(r, G('srv2'), 4); M(r, G('srv1'), 6); M(r, G('storage'), 8); M(r, G('shelf'), 11); M(r, G('cable'), 38); M(r, specModel(modelOr('CS-1000-24T', 'switch')), 39); M(r, G('patch'), 40); M(r, specModel(firstModel('firewall')), 41); M(r, G('blank'), 42);
    } else if (kind === 'dc') {
      const a = newRack(room, 'Rack A · network'), b = newRack(room, 'Rack B · compute'), c = newRack(room, 'Rack C · storage & power'); room.racks.push(a, b, c); b.pdu = 8; c.pdu = 8;
      M(a, specModel(modelOr('CS-9300-48P', 'switch')), 41); M(a, specModel(modelOr('CS-9300-48P', 'switch')), 40); M(a, specModel(firstModel('firewall')), 39); M(a, specModel(modelOr('LB-F5-I2600', 'loadbalancer')), 38); M(a, G('patch'), 36); M(a, G('patch'), 35); M(a, G('cable'), 37); M(a, G('ups3'), 1);
      for (let u = 1; u <= 8; u++) M(b, G('srv1'), u); M(b, G('srv2'), 9); M(b, G('srv2'), 11); M(b, G('srv4'), 13); M(b, G('kvm'), 41); M(b, G('ups'), 38);
      M(c, G('storage'), 1); M(c, G('storage'), 3); M(c, G('blade'), 5); M(c, G('ups3'), 15); M(c, G('ups'), 18);
    } else room.racks.push(newRack(room, 'Rack 1'));
    for (let k = 0; k < 4; k++) step(room); return room;
  }

  // ---------- home tab ----------
  ROOM.count = () => rooms.length;
  ROOM.homeBody = () => {
    const card = (k, ico, t, d) => `<button class="mcard labnew" data-act="room-new" data-k="${k}"><div class="lico">${ico}</div><h3>${t}</h3><div class="muted">${d}</div></button>`;
    return `<div class="models labtop">${card('small', '🏢', 'Small office room', '1 rack: UPS, servers, NAS, switch and firewall')}${card('dc', '🏭', 'Data-centre row', '3 racks: network, compute and storage with UPS and cooling')}${card('blank', '➕', 'Blank room', 'One empty 42U rack: mount your own equipment')}</div>
    <h2 class="vendor-h" style="margin-top:24px">Your server rooms <span class="muted">· ${rooms.length}</span></h2>
    ${rooms.length ? `<div class="models">${rooms.map(r => `<div class="mcard"><h3>${esc(r.name)}</h3><div class="muted">${r.racks.length} rack${r.racks.length === 1 ? '' : 's'} · ${r.racks.reduce((n, k) => n + k.items.length, 0)} devices · ${r.heat ?? 0} kW</div><div class="row" style="margin-top:12px"><button class="btn pri" data-act="room-open" data-id="${r.id}">Open</button><button class="btn" data-act="room-dup" data-id="${r.id}">Duplicate</button><button class="btn bad" data-act="room-del" data-id="${r.id}">Delete</button></div></div>`).join('')}</div>` : '<div class="soon card"><p class="muted">No server rooms yet. Pick a template above to start.</p></div>'}`;
  };

  // ---------- editor ----------
  let sel = { r: null, i: null, u: 0 }, palTab = 'new', palCat = 'switch', palQ = '';
  const tcls = t => t > 40 ? 'crit' : t > 32 ? 'warn' : 'ok';
  function palette() {
    if (palTab === 'new') return Object.entries(EQUIP).map(([g, list]) => `<div class="palg">${g}</div><div class="palgrid">${list.map(x => `<button class="pit" data-act="room-add" data-g="${x.key}" title="${x.label} · ${x.h}U · ${x.w} W"><span>${x.icon}</span>${x.label}</button>`).join('')}</div>`).join('');
    const q = palQ.trim().toLowerCase(), list = Object.keys(MODELS).filter(id => rackable(id) && catOf(id) === palCat && (!q || `${MODELS[id].name} ${VENDORS[MODELS[id].v].label}`.toLowerCase().includes(q)));
    return `<select id="palcat" aria-label="Device category">${CATEGORIES.filter(c => !['lab', 'room'].includes(c.key) && Object.keys(MODELS).some(id => rackable(id) && catOf(id) === c.key)).map(c => `<option value="${c.key}" ${c.key === palCat ? 'selected' : ''}>${c.icon} ${c.label}</option>`).join('')}</select><input id="palq" type="search" placeholder="Search models…" value="${esc(palQ)}" style="margin-top:6px"><div class="pallist">${list.map(id => `<button class="pit wide" data-act="room-addm" data-m="${id}"><span>${catIcon(palCat)}</span><b>${esc(MODELS[id].name)}</b><em>${esc(VENDORS[MODELS[id].v].label)} · 1U · ${modelWatts(id)} W</em></button>`).join('') || '<p class="muted">No models match.</p>'}</div>`;
  }
  function rackHtml(room, r) {
    const used = r.items.reduce((n, i) => n + i.h, 0), kw = r.items.reduce((a, i) => a + draw(i), 0) / 1000, open = !r.powered;
    const slots = Array.from({ length: r.u }, (_, k) => k + 1).filter(u => !r.items.some(i => u >= i.u && u <= i.u + i.h - 1)).map(u => `<div class="slot${sel.r === r.id && sel.u === u ? ' tgt' : ''}" style="bottom:${(u - 1) * UH}px" data-act="room-slot" data-r="${r.id}" data-u="${u}" title="Empty U${u}"></div>`).join('');
    const items = r.items.map(i => { const on = i.eff, cs = on ? 'st-ok' : i.on ? 'st-down' : 'st-off';
      return `<div class="eq k-${i.cls} ${cs}${sel.i === i.id ? ' sel' : ''}" style="bottom:${(i.u - 1) * UH}px;height:${i.h * UH - 2}px" data-act="room-sel" data-i="${i.id}" title="${esc(i.name)} · ${i.h}U · ${Math.round(draw(i))} W · ${i.temp} °C"><span class="eqled ${on ? 'on' : ''}"></span><span class="eqi">${i.icon}</span><span class="eqn">${esc(i.name)}</span>${isUps(i) ? `<span class="eqb"><i style="width:${Math.round(i.bat)}%"></i></span>` : i.cls === 'srv' || i.cls === 'sto' ? `<span class="eqbay">${'<i></i>'.repeat(Math.min(8, i.h * 4))}</span>` : ''}${i.model ? '<span class="eqx" title="Existing emulated device">●</span>' : ''}</div>`; }).join('');
    const nums = Array.from({ length: r.u }, (_, k) => `<span style="bottom:${k * UH}px">${k + 1}</span>`).join('');
    return `<div class="rack${sel.r === r.id && !sel.i ? ' sel' : ''}${open ? ' dead' : ''}"><div class="rkhead" data-act="room-selrack" data-r="${r.id}"><b>${esc(r.name)}</b><span class="tag ${r.tripped ? 'bad' : r.powered ? 'ok' : 'warn'}">${r.tripped ? 'breaker tripped' : r.powered ? (room.grid === 'off' ? 'on UPS' : 'powered') : 'no power'}</span></div>
      <div class="rkstat"><span>${used}/${r.u}U</span><span>${kw.toFixed(2)}/${r.pdu} kW</span><span class="${tcls(r.temp)}">${r.temp} °C</span></div>
      <div class="rkbody" style="height:${r.u * UH}px"><div class="rknum">${nums}</div><div class="rkin">${slots}${items}</div></div></div>`;
  }
  function dynamic(room) {
    const kw = room.heat, cap = room.cool === 'fail' ? 0 : room.coolKW, pct = cap ? Math.min(100, Math.round(kw / cap * 100)) : 100, total = room.racks.reduce((n, r) => n + r.items.length, 0);
    return `<div class="rmcards"><div class="card rmc"><span class="muted">Room temperature</span><b class="${tcls(room.temp)}">${room.temp} °C</b><span class="muted">ambient ${room.ambient} °C</span></div>
      <div class="card rmc"><span class="muted">Heat load / cooling</span><b>${kw.toFixed(2)} / ${room.cool === 'fail' ? '0 (failed)' : room.coolKW} kW</b><div class="meter"><b style="width:${pct}%;${pct > 100 || !cap ? 'background:#ef4444' : pct > 85 ? 'background:#f59e0b' : ''}"></b></div></div>
      <div class="card rmc"><span class="muted">Mains power</span><b>${room.grid === 'on' ? 'On' : '<span class="crit">OUTAGE</span>'}</b><span class="muted">${total} devices in ${room.racks.length} rack${room.racks.length === 1 ? '' : 's'}</span></div>
      <div class="card rmc alerts"><span class="muted">Alerts</span>${(room.alerts || []).slice(0, 4).map(a => `<div class="al ${a.lvl}"><code>${a.t}</code> ${esc(a.msg)}</div>`).join('') || '<div class="muted">All systems normal</div>'}</div></div>
      <div class="rkrow">${room.racks.map(r => rackHtml(room, r)).join('')}</div>`;
  }
  const fl = (l, k, v, extra = '') => `<label class="f"><span>${l}</span><input type="text" data-k="${k}" value="${esc(v)}" ${extra}></label>`;
  function inspector(room) {
    const rk = room.racks.find(r => r.id === sel.r), it = sel.i && itemBy(room, sel.i);
    if (it) { const r = rackOf(room, it.id); return `<h3>${it.icon} ${esc(it.base)}</h3>${fl('Name', 'name', it.name)}
      <label class="f"><span>Rack</span><select data-k="rack">${room.racks.map(x => `<option value="${x.id}" ${x.id === r.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>${fl(`Bottom position (U) — ${it.h}U tall`, 'u', it.u)}
      <label class="chk"><input type="checkbox" data-k="on" ${it.on ? 'checked' : ''}>Powered on</label><dl class="kv"><dt>Draw</dt><dd>${Math.round(draw(it))} W (rated ${it.w} W)</dd><dt>Temperature</dt><dd>${it.temp} °C</dd><dt>State</dt><dd>${it.eff ? 'running' : it.on ? 'no power' : 'off'}</dd>${isUps(it) ? `<dt>Battery</dt><dd>${Math.round(it.bat)} %</dd>` : ''}</dl>
      <div class="row">${it.model ? '<button class="btn pri" data-act="room-console">Open console</button>' : ''}<button class="btn bad" data-act="room-del">Remove</button></div>${it.model ? '<p class="muted" style="margin-top:8px">Opens the device\'s own emulator.</p>' : ''}`; }
    if (rk) return `<h3>${esc(rk.name)}</h3>${fl('Name', 'rname', rk.name)}${fl('PDU capacity (kW)', 'pdu', rk.pdu)}${fl('Height (U)', 'ru', rk.u)}<dl class="kv"><dt>Used</dt><dd>${rk.items.reduce((n, i) => n + i.h, 0)} / ${rk.u} U</dd><dt>Breaker</dt><dd>${rk.tripped ? '<span class="tag bad">tripped</span>' : 'ok'}</dd></dl>
      <div class="row">${rk.tripped ? '<button class="btn pri" data-act="room-reset">Reset breaker</button>' : ''}<button class="btn bad" data-act="room-delrack">Delete rack</button></div><p class="muted" style="margin-top:8px">Click an empty U to choose where the next device is mounted.</p>`;
    return '<p class="muted">Select a rack header or a device to edit it. Click an empty U slot, then pick equipment on the left to mount it there.</p>';
  }
  ROOM.render = () => {
    const room = cur(); if (!room) { ROOM.id = null; return render(); } if (!sel.r || !room.racks.some(r => r.id === sel.r)) sel = { r: room.racks[0] && room.racks[0].id, i: null, u: 0 };
    app.innerHTML = `<div class="labx rmx"><div class="labbar"><button class="btn" data-act="room-back">← Back</button><button class="btn" data-act="labs-landing" title="Go to the home page">⌂ Home</button><span class="grow"></span>
      <label class="rmin">Cooling kW <input id="rmcool" type="text" value="${room.coolKW}" size="3"></label><label class="rmin">Ambient °C <input id="rmamb" type="text" value="${room.ambient}" size="3"></label>
      <button class="btn" data-act="room-addrack">+ Rack</button><button class="btn ${room.grid === 'off' ? 'bad' : ''}" data-act="room-grid">${room.grid === 'on' ? '⚡ Cut mains power' : '⚡ Restore mains power'}</button><button class="btn ${room.cool === 'fail' ? 'bad' : ''}" data-act="room-cool">${room.cool === 'fail' ? '❄ Restore cooling' : '❄ Fail cooling'}</button><button class="btn" data-act="theme">${theme() === 'dark' ? '☀' : '☾'}</button></div>
      <div class="labbody"><aside class="labpal"><div class="row"><button class="chip ${palTab === 'new' ? 'on' : ''}" data-act="room-pal" data-t="new">New equipment</button><button class="chip ${palTab === 'old' ? 'on' : ''}" data-act="room-pal" data-t="old">Existing devices</button></div><div id="palbody">${palette()}</div></aside>
      <section class="labmain rmmain"><div id="rmdyn">${dynamic(room)}</div><p class="muted">1 simulation tick = 1 minute of room time. Heat above cooling capacity raises temperature; servers shut down at 45 °C.</p></section><aside class="labins" id="ins">${inspector(room)}</aside></div></div>`;
    bind(room);
    const zst = ROOM.zst || (ROOM.zst = { z: 1 }), applyZ = () => { const v = $('#rmdyn'); if (v) v.style.zoom = zst.z; };
    const fitZ = () => { const v = $('#rmdyn'), m = document.querySelector('.rmmain'); if (!v || !m) return 1; const avail = Math.max(260, innerHeight - v.getBoundingClientRect().top - 90); let best = .3; for (let z = 1.5; z >= .3; z -= .05) { v.style.zoom = z; if (v.scrollWidth * z <= m.clientWidth + 2 && v.getBoundingClientRect().height <= avail) { best = z; break; } } v.style.zoom = zst.z; return Math.round(best * 100) / 100; };
    zoomBar(document.querySelector('.labx'), zst, applyZ, fitZ, .3, 2); applyZ();
  };
  const redrawIns = () => { const i = $('#ins'); if (i) i.innerHTML = inspector(cur()); };
  const redrawDyn = () => { const v = $('#rmdyn'); if (v) v.innerHTML = dynamic(cur()); };
  function bindPal() {
    const pc = $('#palcat'); if (pc) pc.onchange = () => { palCat = pc.value; $('#palbody').innerHTML = palette(); bindPal(); };
    const q = $('#palq'); if (q) q.oninput = () => { palQ = q.value; const p = q.selectionStart; $('#palbody').innerHTML = palette(); const n = $('#palq'); n.focus(); n.setSelectionRange(p, p); bindPal(); };
  }
  function bind(room) {
    $('#rmcool').onchange = e => { const v = +e.target.value; if (!(v >= 0 && v <= 500)) { toast('Cooling: 0-500 kW'); e.target.value = room.coolKW; return; } room.coolKW = v; persist(); redrawDyn(); };
    $('#rmamb').onchange = e => { const v = +e.target.value; if (!(v >= 5 && v <= 40)) { toast('Ambient: 5-40 °C'); e.target.value = room.ambient; return; } room.ambient = v; persist(); };
    bindPal();
    $('#ins').onchange = e => {
      const el = e.target, k = el.dataset.k; if (!k) return; const rk = room.racks.find(r => r.id === sel.r), it = sel.i && itemBy(room, sel.i), v = el.type === 'checkbox' ? el.checked : el.value.trim();
      if (it) {
        const r = rackOf(room, it.id);
        if (k === 'name') it.name = v || it.name; else if (k === 'on') { it.on = v; step(room); }
        else if (k === 'u' || k === 'rack') { const dest = room.racks.find(x => x.id === (k === 'rack' ? v : r.id)), u = k === 'u' ? +v : it.u; if (!Number.isInteger(u) || !fits(dest, u, it.h, it.id)) { toast(`U${u} in ${dest.name} is occupied or out of range`); redrawIns(); return; } r.items = r.items.filter(x => x !== it); dest.items.push(it); it.u = u; }
      } else if (rk) {
        if (k === 'rname') rk.name = v || rk.name; else if (k === 'pdu') { const n = +v; if (!(n > 0 && n <= 100)) { toast('PDU capacity: 0-100 kW'); redrawIns(); return; } rk.pdu = n; }
        else if (k === 'ru') { const n = +v, top = Math.max(0, ...rk.items.map(i => i.u + i.h - 1)); if (!Number.isInteger(n) || n < Math.max(1, top) || n > 60) { toast(`Height must be ${Math.max(1, top)}-60 U`); redrawIns(); return; } rk.u = n; }
      }
      persist(); redrawDyn(); redrawIns();
    };
  }

  // ---------- actions ----------
  ROOM.act = (a, d) => {
    const room = cur(); const refresh = () => { persist(); redrawDyn(); redrawIns(); };
    switch (a) {
      case 'room-new': { const r = build(d.k); rooms.unshift(r); persist(); ROOM.id = r.id; sel = { r: null, i: null, u: 0 }; render(); break; }
      case 'room-open': ROOM.id = d.id; sel = { r: null, i: null, u: 0 }; render(); break;
      case 'room-dup': { const c = JSON.parse(JSON.stringify(rooms.find(r => r.id === d.id))); c.id = 'room' + Date.now().toString(36); c.name += ' (copy)'; rooms.unshift(c); persist(); renderHome(); break; }
      case 'room-del': if (confirm('Delete this server room?')) { rooms = rooms.filter(r => r.id !== d.id); persist(); renderHome(); } break;
      case 'room-back': ROOM.id = null; render(); break;
      case 'room-pal': palTab = d.t; $('#palbody').innerHTML = palette(); document.querySelectorAll('.labpal .chip').forEach(c => c.classList.toggle('on', c.dataset.t === palTab)); bindPal(); break;
      case 'room-addrack': room.racks.push(newRack(room, `Rack ${room.racks.length + 1}`)); sel = { r: room.racks.at(-1).id, i: null, u: 0 }; persist(); ROOM.render(); break;
      case 'room-grid': room.grid = room.grid === 'on' ? 'off' : 'on'; raise(room, room.grid === 'off' ? 'crit' : 'info', room.grid === 'off' ? 'Mains power outage' : 'Mains power restored'); if (room.grid === 'on') room.racks.forEach(r => { r.items.forEach(i => { if (i.eff === false && i.on) i.eff = true; }); }); persist(); ROOM.render(); break;
      case 'room-cool': room.cool = room.cool === 'fail' ? 'ok' : 'fail'; raise(room, room.cool === 'fail' ? 'crit' : 'info', room.cool === 'fail' ? 'Cooling system failure' : 'Cooling restored'); persist(); ROOM.render(); break;
      case 'room-slot': sel = { r: d.r, i: null, u: +d.u }; redrawDyn(); redrawIns(); break;
      case 'room-selrack': sel = { r: d.r, i: null, u: 0 }; redrawDyn(); redrawIns(); break;
      case 'room-sel': { const r = rackOf(room, d.i); sel = { r: r.id, i: d.i, u: 0 }; redrawDyn(); redrawIns(); break; }
      case 'room-add': case 'room-addm': {
        const rack = room.racks.find(r => r.id === sel.r) || room.racks[0], spec = a === 'room-add' ? specGen(d.g) : specModel(d.m);
        const it = mount(room, rack, spec, sel.r === rack.id ? sel.u : 0); if (!it) { toast(`No free ${spec.h}U space in ${rack.name}`); break; }
        step(room); sel = { r: rack.id, i: it.id, u: 0 }; persist(); redrawDyn(); redrawIns(); break;
      }
      case 'room-console': { const it = sel.i && itemBy(room, sel.i); if (it && it.model) { persist(); ROOM.id = null; powerOn(it.model, true); authed = false; sessionStorage.removeItem('fwemu.auth'); doBoot(); } break; }
      case 'room-reset': { const r = room.racks.find(x => x.id === sel.r); if (r) { r.tripped = false; raise(room, 'info', `${r.name}: breaker reset`); step(room); refresh(); } break; }
      case 'room-delrack': { if (room.racks.length < 2) { toast('A room needs at least one rack'); break; } const r = room.racks.find(x => x.id === sel.r); if (r && confirm(`Delete ${r.name} and its ${r.items.length} devices?`)) { room.racks = room.racks.filter(x => x !== r); sel = { r: room.racks[0].id, i: null, u: 0 }; persist(); ROOM.render(); } break; }
    }
  };
  // 'room-del' is used both on the home page (data-id) and by the inspector (remove selected item)
  const baseAct = ROOM.act;
  ROOM.act = (a, d, t, e) => {
    if (a === 'room-del' && !d.id) { const room = cur(), it = sel.i && itemBy(room, sel.i); if (!it) return; const r = rackOf(room, it.id); r.items = r.items.filter(x => x !== it); sel = { r: r.id, i: null, u: 0 }; step(room); persist(); redrawDyn(); redrawIns(); return; }
    return baseAct(a, d, t, e);
  };
})();
