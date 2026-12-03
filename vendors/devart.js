'use strict';
/* Device pictures for the security / building device types: IP cameras (dome, bullet, PTZ), NVR recorders,
   door controllers and readers, biometric terminals and BMS controllers. app.js calls DEVART.svg() from the
   device view; it returns null for every other category, which keeps the generic port-panel drawing.
   Drawings are original, simplified illustrations: not vendor artwork. */
window.DEVART = (() => {
  const W = 860, BAND = 56;
  const T = (x, y, s, o = '') => `<text x="${x}" y="${y}" ${o}>${s}</text>`;
  const led = (x, y, cls, lab, P, col) => `<circle cx="${x}" cy="${y}" r="4" class="led ${cls}"/>` + (lab ? T(x, y + 15, lab, `class="dgrp2" fill="${col || P.sub}" text-anchor="middle"`) : '');
  const screws = (x, y, n, gap, col = '#c9ced3') => Array.from({ length: n }, (_, k) => `<g><rect x="${x + k * gap}" y="${y}" width="${gap - 4}" height="18" rx="2" fill="#3a4047"/><circle cx="${x + k * gap + (gap - 4) / 2}" cy="${y + 9}" r="4.2" fill="${col}" stroke="#555"/><path d="M${x + k * gap + (gap - 4) / 2 - 2.5} ${y + 9}h5" stroke="#555" stroke-width="1"/></g>`).join('');
  const rj45 = (x, y, ledA) => `<rect x="${x}" y="${y}" width="40" height="34" rx="2" fill="url(#aMetal)" stroke="#2c3035"/><rect x="${x + 6}" y="${y + 6}" width="28" height="22" fill="#050607"/>${Array.from({ length: 8 }, (_, k) => `<rect x="${x + 9 + k * 2.8}" y="${y + 7}" width="1.3" height="5" fill="#c9a24a"/>`).join('')}<rect x="${x + 3}" y="${y + 29}" width="6" height="3" class="led ${ledA}"/><rect x="${x + 31}" y="${y + 29}" width="6" height="3" class="led led-stat"/>`;
  function frame(inner, H, m, c, P, label) {
    const defs = `<defs>
      <linearGradient id="aFace" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.face2}"/><stop offset="1" stop-color="${P.face}"/></linearGradient>
      <linearGradient id="aWhite" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f6f8"/><stop offset="1" stop-color="#c9d0d6"/></linearGradient>
      <linearGradient id="aGrey" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfe3e7"/><stop offset="1" stop-color="#aeb6bd"/></linearGradient>
      <linearGradient id="aMetal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3e7ea"/><stop offset=".5" stop-color="#a9b0b6"/><stop offset="1" stop-color="#7d848b"/></linearGradient>
      <radialGradient id="aDome" cx=".38" cy=".3" r=".9"><stop offset="0" stop-color="#4a5560"/><stop offset=".55" stop-color="#151a20"/><stop offset="1" stop-color="#05070a"/></radialGradient>
      <radialGradient id="aLens" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#5b7fa8"/><stop offset=".35" stop-color="#1b2c45"/><stop offset="1" stop-color="#03060b"/></radialGradient>
      <linearGradient id="aScr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16324f"/><stop offset="1" stop-color="#0a1626"/></linearGradient>
      <filter id="aSh" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="8" stdDeviation="7" flood-color="#000" flood-opacity=".5"/></filter></defs>`;
    const cap = `${T(W / 2, H - 38, esc(m.name), 'class="dmodel" text-anchor="middle" fill="currentColor"')}${T(W / 2, H - 20, `${esc(c.hostname)} · ${esc(label)}`, 'class="dhost" text-anchor="middle" fill="currentColor" opacity=".7"')}`;
    return `<svg viewBox="-4 -4 ${W + 8} ${H + BAND + 8}" role="img" aria-label="${esc(m.name)} front view">${defs}<g filter="url(#aSh)">${inner}</g>${cap}<text x="${W / 2}" y="${H + BAND - 6}" class="dflbl" text-anchor="middle">No network traffic is drawn for this device type.</text></svg>`;
  }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

  // ---------- cameras ----------
  function irRing(cx, cy, r, n, on) { return Array.from({ length: n }, (_, k) => { const a = k / n * Math.PI * 2; return `<circle cx="${(cx + Math.cos(a) * r).toFixed(1)}" cy="${(cy + Math.sin(a) * r).toFixed(1)}" r="3.2" fill="${on ? '#ff5a4d' : '#5a1f1b'}" opacity=".9"/>`; }).join(''); }
  function lens(cx, cy, r) { return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#0a0d11" stroke="#2c333b" stroke-width="3"/><circle cx="${cx}" cy="${cy}" r="${r * .68}" fill="url(#aLens)"/><circle cx="${cx}" cy="${cy}" r="${r * .32}" fill="#02040a"/><ellipse cx="${cx - r * .25}" cy="${cy - r * .3}" rx="${r * .2}" ry="${r * .11}" fill="#fff" opacity=".55" transform="rotate(-30 ${cx - r * .25} ${cy - r * .3})"/>`; }
  function camera(m, c, P) {
    const k = /ptz/i.test(m.cls + m.name) ? 'ptz' : /bullet/i.test(m.cls + m.name) ? 'bullet' : 'dome', H = 340, on = c.night !== 'day', rec = c.rec !== 'off';
    let g = '';
    if (k === 'dome') {
      g = `<ellipse cx="430" cy="262" rx="215" ry="30" fill="url(#aWhite)" stroke="#9aa3ab"/><rect x="215" y="240" width="430" height="22" fill="url(#aWhite)"/><ellipse cx="430" cy="240" rx="215" ry="30" fill="#e8ecef" stroke="#9aa3ab"/>
        <path d="M262 240A168 168 0 0 1 598 240Z" fill="url(#aDome)" stroke="#1b2128" stroke-width="3"/>
        <path d="M290 232A140 130 0 0 1 570 232Z" fill="#000" opacity=".35"/>
        ${lens(430, 178, 52)}${irRing(430, 178, 74, 12, on)}
        <path d="M300 150A150 120 0 0 1 400 82" fill="none" stroke="#fff" stroke-width="5" opacity=".18" stroke-linecap="round"/>
        <rect x="240" y="262" width="380" height="14" rx="3" fill="${P.acc}"/>${led(640, 251, 'led-pwr', '', P)}${led(618, 251, rec ? 'led-stat' : '', '', P)}`;
    } else if (k === 'bullet') {
      g = `<rect x="90" y="90" width="26" height="190" rx="4" fill="#9aa3ab" stroke="#6b737b"/><rect x="116" y="176" width="110" height="26" rx="5" fill="url(#aMetal)" stroke="#6b737b"/><circle cx="232" cy="189" r="20" fill="url(#aMetal)" stroke="#6b737b"/>
        <rect x="190" y="208" width="30" height="22" rx="4" fill="#2a2f35"/><path d="M190 222c-40 6-60 30-70 60" fill="none" stroke="#1c2024" stroke-width="7"/>
        <rect x="236" y="128" width="400" height="118" rx="46" fill="url(#aWhite)" stroke="#9aa3ab" stroke-width="2"/>
        <path d="M222 120H664L646 150H240Z" fill="${P.face}" stroke="#0c0d0f"/><rect x="236" y="176" width="360" height="9" fill="${P.acc}" opacity=".9"/>
        <ellipse cx="640" cy="187" rx="30" ry="62" fill="#14181d" stroke="#2c333b" stroke-width="3"/>${lens(646, 187, 36)}${irRing(646, 187, 52, 8, on).replace(/cx="(\d+(?:\.\d+)?)"/g, 'cx="$1"')}
        ${led(260, 232, 'led-pwr', '', P)}${led(282, 232, rec ? 'led-stat' : '', '', P)}`;
    } else {
      g = `<rect x="120" y="40" width="470" height="26" rx="5" fill="url(#aMetal)" stroke="#6b737b"/><rect x="86" y="20" width="34" height="260" rx="4" fill="#9aa3ab" stroke="#6b737b"/>
        <rect x="548" y="66" width="46" height="46" fill="url(#aMetal)" stroke="#6b737b"/>
        <rect x="470" y="112" width="200" height="110" rx="34" fill="url(#aWhite)" stroke="#9aa3ab" stroke-width="2"/><rect x="470" y="178" width="200" height="10" fill="${P.acc}"/>
        <path d="M468 222A102 102 0 0 0 672 222Z" fill="url(#aDome)" stroke="#1b2128" stroke-width="3"/>${lens(570, 258, 30)}${irRing(570, 258, 46, 10, on)}
        <path d="M490 232A80 70 0 0 0 510 270" fill="none" stroke="#fff" stroke-width="4" opacity=".18"/>${led(500, 150, 'led-pwr', '', P)}${led(520, 150, rec ? 'led-stat' : '', '', P)}`;
    }
    return frame(g, k === 'ptz' ? H + 70 : k === 'dome' ? H : H + 10, m, c, P, `${k === 'ptz' ? 'PTZ camera' : k === 'bullet' ? 'Bullet camera' : 'Dome camera'} · ${c.resolution}`);
  }

  // ---------- NVR ----------
  function nvr(m, c, P) {
    const bays = m.bays || 2, rack = /rack/i.test(m.cls), two = /2U/i.test(m.cls), H = (two ? 250 : rack ? 190 : 200) + 20, FT = 30, FH = two ? 170 : rack ? 110 : 120, FL = rack ? 40 : 60, FR = W - (rack ? 40 : 60);
    let g = `<rect x="${FL}" y="${FT}" width="${FR - FL}" height="${FH}" rx="${rack ? 3 : 10}" fill="url(#aFace)" stroke="#0c0d0f"/><rect x="${FL + 1}" y="${FT + 1}" width="${FR - FL - 2}" height="2" fill="#fff" opacity=".1"/>`;
    if (rack) g += [0, 1].map(s => { const x = s ? FR : FL - 28; return `<rect x="${x}" y="${FT}" width="28" height="${FH}" rx="2" fill="${P.face}" stroke="#0c0d0f"/><rect x="${x + 9}" y="${FT + 12}" width="10" height="16" rx="5" fill="#0a0b0c"/><rect x="${x + 9}" y="${FT + FH - 28}" width="10" height="16" rx="5" fill="#0a0b0c"/>`; }).join('');
    g += `<rect x="${FL + 14}" y="${FT + 16}" width="3" height="30" rx="1.5" fill="${P.acc}"/>${T(FL + 24, FT + 30, esc(m.name).slice(0, 30), `class="dmodel" fill="${P.text}"`)}${T(FL + 24, FT + 46, esc(c.hostname), `class="dhost" fill="${P.sub}"`)}${T(FL + 24, FT + FH - 14, `${m.ch || ''} CH · ${bays} bay${bays > 1 ? 's' : ''}`, `class="dgrp2" fill="${P.sub}"`)}`;
    const bx0 = FL + 250, bx1 = FR - 150, cols = Math.min(bays, bays > 8 ? 8 : bays <= 4 ? bays : 4), rows = Math.ceil(bays / cols), gw = (bx1 - bx0) / cols, gh = (FH - 24) / rows;
    for (let i = 0; i < bays; i++) {
      const x = bx0 + (i % cols) * gw + 3, y = FT + 12 + Math.floor(i / cols) * gh + 2, w = gw - 8, h = gh - 8, d = c.disks && c.disks[i];
      g += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#15181c" stroke="#3a4048"/><rect x="${x + 4}" y="${y + 4}" width="${w - 8}" height="${Math.max(6, h * .28)}" rx="2" fill="#23282e"/>${Array.from({ length: 6 }, (_, k) => `<rect x="${x + 8}" y="${y + h * .42 + k * 4}" width="${w - 16}" height="1.6" fill="#000" opacity=".55"/>`).join('')}<rect x="${x + w - 22}" y="${y + h - 12}" width="16" height="5" rx="2" fill="#9aa3ab"/><circle cx="${x + 9}" cy="${y + h - 9}" r="2.8" class="led ${d && d.state !== 'OK' ? '' : 'led-link'}"/><circle cx="${x + 19}" cy="${y + h - 9}" r="2.8" class="led ${d && d.used < 100 ? 'led-act' : ''}"/>`;
    }
    const rx = FR - 128;
    g += `<circle cx="${rx + 20}" cy="${FT + 34}" r="12" fill="#0a0b0c" stroke="#8d949b"/><path d="M${rx + 20} ${FT + 27}v8" stroke="#6ee7a0" stroke-width="2.2" stroke-linecap="round"/>${T(rx + 20, FT + 62, 'POWER', `class="dgrp2" fill="${P.sub}" text-anchor="middle"`)}${led(rx + 56, FT + 28, 'led-pwr', 'PWR', P)}${led(rx + 84, FT + 28, 'led-stat', 'REC', P)}${led(rx + 108, FT + 28, '', 'ALM', P)}
      <rect x="${rx + 12}" y="${FT + FH - 34}" width="28" height="12" rx="1.5" fill="url(#aMetal)"/><rect x="${rx + 15}" y="${FT + FH - 31}" width="22" height="4" fill="#050607"/>${T(rx + 26, FT + FH - 12, 'USB', `class="dgrp2" fill="${P.sub}" text-anchor="middle"`)}`;
    return frame(g, H + 20, m, c, P, `Network video recorder · ${bays} bay${bays > 1 ? 's' : ''}`);
  }

  // ---------- access control ----------
  function acs(m, c, P) {
    const isReader = /reader/i.test(m.cls), isPanel = /entry/i.test(m.cls), H = 360;
    let g;
    if (isReader) {
      const key = /keypad/i.test(m.name);
      g = `<rect x="360" y="24" width="140" height="${key ? 290 : 250}" rx="20" fill="#1c2024" stroke="#0c0d0f" stroke-width="2"/><rect x="372" y="36" width="116" height="14" rx="7" fill="#22c55e" opacity=".9"/>
        <rect x="384" y="70" width="92" height="64" rx="6" fill="#111418" stroke="#2c333b"/><path d="M412 116h36M412 108h28M412 100h20" stroke="#6b7580" stroke-width="2"/><path d="M468 94a18 18 0 0 1 0 22M474 88a26 26 0 0 1 0 34" fill="none" stroke="#6ee7a0" stroke-width="2.4" stroke-linecap="round"/>
        ${key ? Array.from({ length: 12 }, (_, k) => `<rect x="${384 + (k % 3) * 32}" y="${160 + Math.floor(k / 3) * 36}" width="28" height="28" rx="5" fill="#2a2f35" stroke="#444c55"/>`).join('') : ''}
        ${T(430, key ? 304 : 262, esc(P.label || ''), `class="dgrp2" fill="${P.sub}" text-anchor="middle"`)}<rect x="408" y="${key ? 292 : 252}" width="44" height="3" fill="${P.acc}"/>`;
    } else if (isPanel) {
      g = `<rect x="330" y="20" width="200" height="310" rx="16" fill="url(#aFace)" stroke="#0c0d0f" stroke-width="2"/><circle cx="430" cy="68" r="26" fill="#0a0d11" stroke="#3a4048" stroke-width="3"/>${lens(430, 68, 20)}
        <rect x="360" y="116" width="140" height="44" rx="6" fill="#111418"/>${Array.from({ length: 12 }, (_, k) => `<rect x="${372 + k * 10}" y="126" width="4" height="24" rx="2" fill="#2c333b"/>`).join('')}
        <circle cx="430" cy="214" r="26" fill="${P.acc}" stroke="#0c0d0f" stroke-width="3"/><path d="M420 218v-10a10 10 0 0 1 20 0v10M418 218h24" fill="none" stroke="#fff" stroke-width="3"/>
        <rect x="372" y="262" width="116" height="40" rx="6" fill="#111418" stroke="#2c333b"/><path d="M468 272a10 10 0 0 1 0 20" fill="none" stroke="#6ee7a0" stroke-width="2.4"/>${led(360, 40, 'led-pwr', '', P)}`;
    } else {
      const d = (c.doors || []).length || 1, lk = (c.doors || []).filter(x => x.locked).length;
      g = `<rect x="150" y="30" width="560" height="270" rx="12" fill="url(#aGrey)" stroke="#8a929a" stroke-width="2"/><rect x="164" y="44" width="532" height="38" rx="6" fill="#2a2f35"/>${T(180, 69, 'ACCESS CONTROLLER', `class="dmodel" fill="#e5e7eb"`)}<rect x="164" y="44" width="5" height="38" rx="2" fill="${P.acc}"/>${T(680, 69, esc(m.name).slice(0, 26), `class="dhost" fill="#9aa3ab" text-anchor="end"`)}
        ${led(200, 116, 'led-pwr', 'POWER', P, '#4b5560')}${led(262, 116, 'led-stat', 'NET', P, '#4b5560')}${led(324, 116, 'led-link', 'READER', P, '#4b5560')}${led(386, 116, lk === d ? 'led-link' : '', 'DOOR', P, '#4b5560')}
        <rect x="470" y="98" width="200" height="40" rx="4" fill="#cfd5db" stroke="#9aa3ab"/>${T(570, 123, `${lk}/${d} doors locked`, `class="dhost" fill="#2a2f35" text-anchor="middle"`)}
        ${T(166, 168, 'READER / LOCK / INPUT TERMINALS', `class="dgrp2" fill="#4b5560"`)}${screws(166, 176, 16, 31)}${screws(166, 224, 16, 31)}
        <rect x="170" y="260" width="22" height="26" rx="3" fill="#2a2f35"/>${T(181, 298, 'TAMPER', `class="dgrp2" fill="#4b5560" text-anchor="middle"`)}${rj45(600, 254, 'led-link')}${T(620, 298, 'LAN', `class="dgrp2" fill="#4b5560" text-anchor="middle"`)}`;
    }
    return frame(g, H + 20, m, c, P, isReader ? 'Card reader' : isPanel ? 'Entry panel' : `Door controller · ${c.reader}`);
  }

  // ---------- biometric ----------
  function bio(m, c, P) {
    const face = /face/i.test(c.mod || m.name), reader = /reader/i.test(m.cls), H = 380;
    let g;
    if (face) {
      g = `<rect x="290" y="14" width="280" height="330" rx="26" fill="url(#aFace)" stroke="#0c0d0f" stroke-width="2"/><circle cx="360" cy="40" r="8" fill="#050607" stroke="#2c333b"/><circle cx="430" cy="40" r="10" fill="url(#aLens)" stroke="#2c333b" stroke-width="2"/><circle cx="500" cy="40" r="8" fill="#050607" stroke="#2c333b"/>${irRing(430, 40, 24, 6, true).replace(/r="3.2"/g, 'r="2"')}
        <rect x="312" y="64" width="236" height="206" rx="10" fill="url(#aScr)" stroke="#05080c"/><ellipse cx="430" cy="146" rx="42" ry="52" fill="none" stroke="#6ee7a0" stroke-width="2.5" opacity=".9"/><path d="M360 262c0-44 30-62 70-62s70 18 70 62" fill="none" stroke="#6ee7a0" stroke-width="2.5" opacity=".9"/>
        ${[[330, 82, 1, 1], [530, 82, -1, 1], [330, 252, 1, -1], [530, 252, -1, -1]].map(([x, y, sx, sy]) => `<path d="M${x} ${y + 20 * sy}V${y}H${x + 20 * sx}" fill="none" stroke="#22c55e" stroke-width="3" stroke-linecap="round"/>`).join('')}
        <rect x="322" y="146" width="216" height="2.5" fill="#22c55e" opacity=".7"><animate attributeName="y" values="90;250;90" dur="3.2s" repeatCount="indefinite"/></rect>
        ${T(430, 262, c.mode && /card|PIN/.test(c.mode) ? 'Swipe card, then look at camera' : 'Look at the camera', `class="dgrp2" fill="#9dd6ff" text-anchor="middle"`)}
        <rect x="330" y="288" width="200" height="36" rx="8" fill="#111418"/><path d="M468 296a12 12 0 0 1 0 20" fill="none" stroke="#6ee7a0" stroke-width="2.4"/>${Array.from({ length: 9 }, (_, k) => `<rect x="${346 + k * 5}" y="${300}" width="2" height="12" fill="#2c333b"/>`).join('')}${led(512, 306, 'led-pwr', '', P)}`;
    } else if (reader) {
      g = `<rect x="350" y="20" width="160" height="320" rx="22" fill="url(#aFace)" stroke="#0c0d0f" stroke-width="2"/><rect x="368" y="36" width="124" height="12" rx="6" fill="#22c55e"/>
        <rect x="378" y="70" width="104" height="124" rx="20" fill="#0d1318" stroke="#2c333b"/><ellipse cx="430" cy="132" rx="30" ry="42" fill="none" stroke="#38bdf8" stroke-width="2" opacity=".9"/>${[0, 1, 2, 3, 4].map(k => `<path d="M${404 + k * 3} ${150 - k * 4}c0-14 ${6 + k} -26 ${26 - k * 2} -26" fill="none" stroke="#38bdf8" stroke-width="1.6" opacity=".7"/>`).join('')}
        <rect x="378" y="214" width="104" height="60" rx="8" fill="#111418" stroke="#2c333b"/><path d="M462 232a14 14 0 0 1 0 22" fill="none" stroke="#6ee7a0" stroke-width="2.4"/>${T(430, 302, 'IP65', `class="dgrp2" fill="${P.sub}" text-anchor="middle"`)}${led(398, 318, 'led-pwr', '', P)}`;
    } else {
      g = `<rect x="310" y="14" width="240" height="340" rx="24" fill="url(#aFace)" stroke="#0c0d0f" stroke-width="2"/><rect x="330" y="34" width="200" height="86" rx="8" fill="url(#aScr)" stroke="#05080c"/>${T(430, 80, '09:41', 'font-size="28" font-weight="700" fill="#e6f1ff" text-anchor="middle"')}${T(430, 104, 'Place finger', `class="dgrp2" fill="#9dd6ff" text-anchor="middle"`)}
        ${Array.from({ length: 12 }, (_, k) => `<rect x="${340 + (k % 3) * 62}" y="${136 + Math.floor(k / 3) * 34}" width="52" height="26" rx="6" fill="#2a2f35" stroke="#444c55"/>${T(366 + (k % 3) * 62, 154 + Math.floor(k / 3) * 34, k < 9 ? k + 1 : ['*', '0', '#'][k - 9], `class="dhost" fill="#d1d5db" text-anchor="middle"`)}`).join('')}
        <ellipse cx="430" cy="316" rx="42" ry="28" fill="#0d1318" stroke="${P.acc}" stroke-width="3"/>${[0, 1, 2, 3, 4].map(k => `<path d="M${410 + k * 1} ${326 - k * 1}c0-${12 - k} ${8 + k} -${16 - k} ${20 - k} -${16 - k}" fill="none" stroke="#38bdf8" stroke-width="1.5" opacity=".85"/>`).join('')}${led(522, 40, 'led-pwr', '', P)}`;
    }
    return frame(g, H + 56, m, c, P, `${c.mod || 'Fingerprint'} terminal`);
  }

  // ---------- BMS ----------
  function bms(m, c, P) {
    const room = /room|SE8000/i.test(m.name), H = 340;
    let g;
    if (room) {
      const z = (c.points || []).find(p => /^Zone-1/.test(p.name)), t = z ? z.val : c.setpoint;
      g = `<rect x="320" y="20" width="220" height="250" rx="24" fill="url(#aWhite)" stroke="#9aa3ab" stroke-width="2"/><rect x="342" y="44" width="176" height="130" rx="12" fill="#10161d" stroke="#2c333b"/>${T(430, 118, `${(+t).toFixed(1)}°`, 'font-size="44" font-weight="700" fill="#e6f7ff" text-anchor="middle"')}${T(430, 146, `Setpoint ${c.setpoint}°C · ${c.mode}`, `class="dgrp2" fill="#7dd3fc" text-anchor="middle"`)}${T(430, 70, 'ZONE 1', `class="dgrp2" fill="#9aa3ab" text-anchor="middle"`)}
        ${[[360, 'M0 6l8-12 8 12', 'up'], [430, 'M0 -6l8 12 8-12', 'down'], [500, 'M4 0h14M11 -7v14', 'mode']].map(([x, p]) => `<circle cx="${x}" cy="222" r="22" fill="#e6eaee" stroke="#9aa3ab"/><path d="${p}" transform="translate(${x - 8} 222)" fill="none" stroke="#4b5560" stroke-width="2.4" stroke-linecap="round"/>`).join('')}${led(530, 36, 'led-pwr', '', P)}`;
    } else {
      const lg = P.acc;
      g = `<rect x="80" y="54" width="700" height="12" fill="#b8bec5" stroke="#8a929a"/><rect x="80" y="274" width="700" height="12" fill="#b8bec5" stroke="#8a929a"/>
        <rect x="100" y="64" width="660" height="212" rx="8" fill="url(#aGrey)" stroke="#8a929a" stroke-width="2"/><rect x="100" y="64" width="660" height="40" rx="8" fill="#2a2f35"/>${screws(112, 70, 21, 31)}
        <rect x="100" y="236" width="660" height="40" rx="8" fill="#2a2f35"/>${screws(112, 247, 21, 31)}
        <rect x="124" y="118" width="12" height="104" fill="${lg}"/>${T(146, 146, esc(m.name).slice(0, 30), `class="dmodel" fill="#2a2f35"`)}${T(146, 168, esc(c.hostname) + ' · ' + esc(c.proto || ''), `class="dhost" fill="#4b5560"`)}${T(146, 196, `${(c.points || []).length} points · device ${c.devId || ''}`, `class="dgrp2" fill="#4b5560"`)}
        ${led(470, 142, 'led-pwr', 'POWER', P, '#4b5560')}${led(520, 142, 'led-stat', 'RUN', P, '#4b5560')}${led(570, 142, (c.points || []).some(p => p.val < p.lo || p.val > p.hi) ? '' : 'led-link', 'COMM', P, '#4b5560')}${led(620, 142, (c.points || []).some(p => p.val < p.lo || p.val > p.hi) ? 'led-stat' : '', 'ALARM', P, '#4b5560')}
        ${rj45(660, 120, 'led-link')}${rj45(660, 168, 'led-link')}`;
    }
    return frame(g, H + 20, m, c, P, room ? 'Room controller' : `Building controller · ${c.proto || ''}`);
  }


  // ---------- rear views ----------
  const macOf = c => { const h = (c.serial || 'X').split('').reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7); return Array.from({ length: 6 }, (_, k) => ((h >> (k * 3)) & 255).toString(16).padStart(2, '0')).join(':'); };
  const sticker = (x, y, m, c, w = 190) => `<rect x="${x}" y="${y}" width="${w}" height="52" rx="3" fill="#e9ecef"/>${T(x + 8, y + 15, esc(m.name).slice(0, 28), 'class="dhost" fill="#111" font-weight="700"')}${T(x + 8, y + 29, 'S/N ' + esc(c.serial || ''), 'class="dgrp2" fill="#333"')}${T(x + 8, y + 42, 'MAC ' + macOf(c), 'class="dgrp2" fill="#333"')}`;
  const rjP = (x, y) => `<rect x="${x}" y="${y}" width="22" height="26" rx="2" fill="#d9dde1" stroke="#7d848b"/><rect x="${x + 4}" y="${y + 3}" width="14" height="16" fill="#9fc4e8" opacity=".6"/>`;
  const hole = (x, y, r = 6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#0a0b0c" stroke="#7d848b"/>`;
  const reset = (x, y, P) => `<circle cx="${x}" cy="${y}" r="3.5" fill="#050607" stroke="#8d949b"/>${T(x, y + 16, 'RESET', `class="dgrp2" fill="${P.sub}" text-anchor="middle"`)}`;
  function frameBack(inner, H, m, c, P, note) {
    const defs = `<defs><linearGradient id="aFace" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.face2}"/><stop offset="1" stop-color="${P.face}"/></linearGradient><linearGradient id="aWhite" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f6f8"/><stop offset="1" stop-color="#c9d0d6"/></linearGradient><linearGradient id="aGrey" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfe3e7"/><stop offset="1" stop-color="#aeb6bd"/></linearGradient><linearGradient id="aMetal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3e7ea"/><stop offset=".5" stop-color="#a9b0b6"/><stop offset="1" stop-color="#7d848b"/></linearGradient><filter id="aSh" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="8" stdDeviation="7" flood-color="#000" flood-opacity=".5"/></filter></defs>`;
    return `<svg viewBox="-4 -4 ${W + 8} ${H + 8}" role="img" aria-label="${esc(m.name)} rear view">${defs}<g filter="url(#aSh)">${inner}</g>${T(W / 2, H - 4, esc(note), 'class="dgrp2" text-anchor="middle" fill="currentColor" opacity=".7"')}</svg>`;
  }
  const isApCat = (cat, m) => cat === 'ap' || cat === 'wap' || (cat === 'wireless' && !/controller|WLC/i.test(m.name) && !/rack|^\d+U/i.test(m.cls));
  function backCamera(m, c, P) {
    const k = /ptz/i.test(m.cls + m.name) ? 'ptz' : /bullet/i.test(m.cls + m.name) ? 'bullet' : 'dome', H = 360;
    const base = k === 'bullet' ? `<rect x="250" y="40" width="360" height="200" rx="46" fill="url(#aWhite)" stroke="#9aa3ab" stroke-width="2"/><path d="M236 34H624L606 66H254Z" fill="${P.face}"/>` : `<circle cx="430" cy="140" r="${k === 'ptz' ? 118 : 130}" fill="url(#aWhite)" stroke="#9aa3ab" stroke-width="2"/><circle cx="430" cy="140" r="${k === 'ptz' ? 96 : 108}" fill="none" stroke="#b8bec5"/>`;
    const slots = k === 'bullet' ? [[290, 90], [570, 90], [290, 200], [570, 200]] : [[430 - 86, 140 - 70], [430 + 86, 140 - 70], [430 - 86, 140 + 70], [430 + 86, 140 + 70]];
    return frameBack(`${base}${slots.map(([x, y]) => hole(x, y, 7)).join('')}${hole(430, k === 'bullet' ? 140 : 140, 14)}
      <path d="M430 154c0 70 -40 100 -120 118" fill="none" stroke="#1c2024" stroke-width="9" stroke-linecap="round"/><path d="M430 154c8 70 60 100 150 112" fill="none" stroke="#1c2024" stroke-width="7" stroke-linecap="round"/>
      <rect x="276" y="268" width="40" height="30" rx="3" fill="#d9dde1" stroke="#7d848b"/><rect x="282" y="274" width="28" height="18" fill="#050607"/>${T(296, 314, 'LAN / PoE', `class="dgrp2" fill="currentColor" text-anchor="middle"`)}
      <circle cx="590" cy="272" r="13" fill="#0a0b0c" stroke="#8d949b" stroke-width="2"/><circle cx="590" cy="272" r="4" fill="#c9a24a"/>${T(590, 314, 'DC 12V', `class="dgrp2" fill="currentColor" text-anchor="middle"`)}
      <rect x="${k === 'bullet' ? 470 : 470}" y="${k === 'bullet' ? 150 : 110}" width="70" height="26" rx="3" fill="#cfd5db" stroke="#9aa3ab"/>${T(505, k === 'bullet' ? 167 : 127, 'microSD', `class="dgrp2" fill="#333" text-anchor="middle"`)}${reset(360, k === 'bullet' ? 175 : 165, { sub: '#555' })}
      ${sticker(k === 'bullet' ? 300 : 330, 340 - 120 > 0 ? 200 : 200, m, c, 170)}`, H, m, c, P, `${k === 'ptz' ? 'PTZ' : k === 'bullet' ? 'Bullet' : 'Dome'} camera · rear / mounting side: cable pigtails, microSD slot, reset`);
  }
  function backNvr(m, c, P) {
    const rack = /rack/i.test(m.cls), two = /2U/i.test(m.cls), H = two ? 210 : rack ? 160 : 150, FL = rack ? 24 : 10, FR = W - FL, n = Math.max(1, (m.ports || []).length - 1), poe = Math.min(16, n);
    let g = `<rect x="${FL}" y="4" width="${FR - FL}" height="${H - 24}" rx="${rack ? 2 : 8}" fill="url(#aFace)" stroke="#0c0d0f"/>${rack ? [0, 1].map(s => `<rect x="${s ? FR : 0}" y="4" width="24" height="${H - 24}" rx="2" fill="${P.face}" stroke="#0c0d0f"/>`).join('') : ''}`;
    g += `<rect x="${FL + 14}" y="14" width="150" height="${H - 44}" rx="3" fill="#23272c" stroke="#0c0d0f"/><rect x="${FL + 24}" y="${(H - 24) / 2 - 10}" width="46" height="28" rx="2" fill="#0a0b0c" stroke="#8d949b"/><path d="M${FL + 36} ${(H - 24) / 2}h22" stroke="#8d949b"/>${T(FL + 120, (H - 24) / 2 + 8, 'AC IN', `class="dgrp2" fill="${P.sub}" text-anchor="middle"`)}`;
    const fx = FL + 220; g += rack ? [0, 1].map(k => `<circle cx="${fx + k * 70}" cy="${(H - 24) / 2 + 4}" r="26" fill="#0a0b0c" stroke="#3a3f45"/><circle cx="${fx + k * 70}" cy="${(H - 24) / 2 + 4}" r="5" fill="#3a3f45"/>`).join('') : Array.from({ length: 8 }, (_, k) => `<rect x="${fx + k * 12}" y="22" width="6" height="${H - 64}" rx="3" fill="#000" opacity=".5"/>`).join('');
    const jx = FL + 380, jy = 16;
    g += rjP(jx, jy) + T(jx + 11, jy + 40, 'LAN1', `class="dgrp2" fill="${P.sub}" text-anchor="middle"`);
    if (poe > 1 || /poe/i.test(m.name)) g += Array.from({ length: Math.min(poe, 16) }, (_, k) => rjP(jx + 36 + (k % 8) * 28, jy + Math.floor(k / 8) * 34)).join('') + T(jx + 36, jy + (poe > 8 ? 76 : 42) + 6, 'PoE CH1–' + poe, `class="dgrp2" fill="${P.sub}"`);
    const ioy = H - 78; g += `<rect x="${jx}" y="${ioy}" width="48" height="16" rx="2" fill="#1b1f23" stroke="#8d949b"/>${T(jx + 24, ioy + 28, 'HDMI', `class="dgrp2" fill="${P.sub}" text-anchor="middle"`)}<rect x="${jx + 60}" y="${ioy}" width="48" height="16" rx="2" fill="#1b1f23" stroke="#8d949b"/>${T(jx + 84, ioy + 28, 'VGA', `class="dgrp2" fill="${P.sub}" text-anchor="middle"`)}<rect x="${jx + 120}" y="${ioy}" width="28" height="12" rx="1.5" fill="url(#aMetal)"/><rect x="${jx + 152}" y="${ioy}" width="28" height="12" rx="1.5" fill="url(#aMetal)"/>${T(jx + 150, ioy + 28, 'USB', `class="dgrp2" fill="${P.sub}" text-anchor="middle"`)}`;
    g += screws(jx + 200, ioy - 2, 6, 24) + T(jx + 270, ioy + 28, 'RS-485 · ALARM IN / OUT', `class="dgrp2" fill="${P.sub}" text-anchor="middle"`) + sticker(FR - 214, 14, m, c, 190) + `<circle cx="${FR - 30}" cy="${H - 38}" r="4" fill="#8d949b"/>${T(FR - 40, H - 35, 'GND', `class="dgrp2" fill="${P.sub}" text-anchor="end"`)}`;
    return frameBack(g, H, m, c, P, 'Network video recorder · rear panel');
  }
  function backAcs(m, c, P) {
    const reader = /reader/i.test(m.cls), panel = /entry/i.test(m.cls), H = 340;
    let g;
    if (reader || panel) {
      g = `<rect x="${panel ? 330 : 360}" y="20" width="${panel ? 200 : 140}" height="${panel ? 290 : 260}" rx="${panel ? 16 : 20}" fill="#15181c" stroke="#0c0d0f" stroke-width="2"/>${[[390, 50], [470, 50], [390, 260], [470, 260]].map(([x, y]) => hole(panel ? x : x, y, 5)).join('')}
        ${['#dc2626', '#111111', '#16a34a', '#f8fafc', '#2563eb', '#eab308'].map((col, k) => `<path d="M${420 + k * 5} 190c0 40 ${-30 + k * 12} 70 ${-40 + k * 18} 110" fill="none" stroke="${col}" stroke-width="4" stroke-linecap="round"/>`).join('')}
        <rect x="${panel ? 360 : 380}" y="110" width="${panel ? 140 : 100}" height="40" rx="3" fill="#e9ecef"/>${T(panel ? 430 : 430, 134, esc(m.name).slice(0, 20), 'class="dgrp2" fill="#111" text-anchor="middle"')}`;
    } else {
      g = `<rect x="150" y="20" width="560" height="270" rx="12" fill="url(#aGrey)" stroke="#8a929a" stroke-width="2"/>${[[190, 56], [670, 56], [190, 254], [670, 254]].map(([x, y]) => hole(x, y, 8)).join('')}
        ${[260, 330, 400].map(x => `<ellipse cx="${x}" cy="270" rx="22" ry="9" fill="#9aa3ab" stroke="#6b737b"/>`).join('')}${T(330, 296, 'CABLE KNOCKOUTS', 'class="dgrp2" fill="#4b5560" text-anchor="middle"')}
        <rect x="560" y="60" width="120" height="34" rx="4" fill="#2a2f35"/>${T(620, 82, 'TAMPER SWITCH', 'class="dgrp2" fill="#e5e7eb" text-anchor="middle"')}${sticker(300, 130, m, c, 230)}${T(415, 202, 'Wall-mount enclosure · rear', 'class="dgrp2" fill="#4b5560" text-anchor="middle"')}`;
    }
    return frameBack(g, H, m, c, P, reader ? 'Card reader · potted rear with wire pigtail and mounting holes' : panel ? 'Entry panel · rear' : 'Door controller · wall-mount rear with cable knockouts and tamper switch');
  }
  function backBio(m, c, P) {
    const H = 360;
    return frameBack(`<rect x="320" y="14" width="220" height="320" rx="24" fill="#15181c" stroke="#0c0d0f" stroke-width="2"/>${[[360, 44], [500, 44], [360, 300], [500, 300]].map(([x, y]) => hole(x, y, 6)).join('')}
      <rect x="360" y="90" width="140" height="26" rx="4" fill="#23272c" stroke="#3a4048"/>${T(430, 108, 'WALL BRACKET SLOT', 'class="dgrp2" fill="#9aa3ab" text-anchor="middle"')}
      <path d="M430 120c0 50 -30 70 -60 120" fill="none" stroke="#2a2f35" stroke-width="12" stroke-linecap="round"/>${['#dc2626', '#111', '#16a34a', '#f8fafc', '#2563eb'].map((col, k) => `<path d="M370 240c-${6 + k * 3} 20 -${10 + k * 4} 36 -${12 + k * 5} 52" fill="none" stroke="${col}" stroke-width="3" stroke-linecap="round"/>`).join('')}
      <rect x="430" y="136" width="60" height="28" rx="3" fill="#d9dde1" stroke="#7d848b"/>${T(460, 180, 'LAN', 'class="dgrp2" fill="#9aa3ab" text-anchor="middle"')}<rect x="436" y="190" width="50" height="22" rx="3" fill="#1b1f23" stroke="#8d949b"/>${T(461, 226, 'USB / SD', 'class="dgrp2" fill="#9aa3ab" text-anchor="middle"')}
      <circle cx="400" cy="282" r="7" fill="#0a0b0c" stroke="#8d949b"/>${T(400, 270, 'TAMPER', 'class="dgrp2" fill="#9aa3ab" text-anchor="middle"')}${sticker(370, 250, m, c, 130)}`, H, m, c, P, `${c.mod || 'Fingerprint'} terminal · rear: mounting bracket, wiring pigtail, tamper switch`);
  }
  function backBms(m, c, P) {
    const room = /room|SE8000/i.test(m.name), H = 330;
    if (room) return frameBack(`<rect x="320" y="20" width="220" height="250" rx="24" fill="url(#aWhite)" stroke="#9aa3ab" stroke-width="2"/>${[[360, 56], [500, 56], [360, 234], [500, 234]].map(([x, y]) => hole(x, y, 6)).join('')}${screws(350, 130, 6, 26)}${T(430, 164, 'RS-485 · 24 V · INPUTS', 'class="dgrp2" fill="#4b5560" text-anchor="middle"')}${sticker(345, 184, m, c, 170)}`, H, m, c, P, 'Room controller · rear: wall plate and wiring terminals');
    return frameBack(`<rect x="80" y="54" width="700" height="12" fill="#b8bec5" stroke="#8a929a"/><rect x="80" y="274" width="700" height="12" fill="#b8bec5" stroke="#8a929a"/><rect x="100" y="64" width="660" height="212" rx="8" fill="url(#aGrey)" stroke="#8a929a" stroke-width="2"/>
      <rect x="150" y="204" width="560" height="26" rx="4" fill="#6b737b"/>${T(430, 222, 'DIN-RAIL CLIP (35 mm)', 'class="dgrp2" fill="#e5e7eb" text-anchor="middle"')}${sticker(150, 96, m, c, 250)}${T(430, 160, 'No fan: passive cooling through side vents', 'class="dgrp2" fill="#4b5560"')}${Array.from({ length: 12 }, (_, k) => `<rect x="${470 + k * 18}" y="96" width="8" height="70" rx="4" fill="#000" opacity=".25"/>`).join('')}`, H, m, c, P, 'Building controller · rear: DIN-rail clip and rating label');
  }
  function backAp(m, c, P) {
    const H = 330, lo = /outdoor/i.test(m.name + m.cls);
    return frameBack(`<rect x="250" y="30" width="360" height="250" rx="${lo ? 20 : 120}" fill="url(#aFace)" stroke="#0c0d0f" stroke-width="2"/>
      ${[[330, 70], [530, 70], [330, 240], [530, 240]].map(([x, y]) => `<path d="M${x - 14} ${y}a14 14 0 1 1 28 0v10h-28z" fill="#0a0b0c" stroke="#8d949b"/>`).join('')}
      <rect x="395" y="48" width="70" height="14" rx="4" fill="#0a0b0c" stroke="#8d949b"/>${T(430, 80, 'T-RAIL CLIPS · KEYHOLE SLOTS', `class="dgrp2" fill="${P.sub}" text-anchor="middle"`)}
      ${reset(470, 205, P)}<rect x="360" y="190" width="60" height="24" rx="3" fill="#1b1f23" stroke="#8d949b"/><circle cx="390" cy="202" r="5" fill="#0a0b0c"/>${T(390, 232, 'KENSINGTON', `class="dgrp2" fill="${P.sub}" text-anchor="middle"`)}
      ${sticker(335, 105, m, c, 190)}${T(430, 176, 'No fan · passive cooling · powered by PoE', `class="dgrp2" fill="${P.sub}" text-anchor="middle"`)}`, H, m, c, P, 'Access point · rear: ceiling / wall mounting plate');
  }
  function backRepeater(m, c, P) {
    const H = 330;
    return frameBack(`<rect x="300" y="20" width="260" height="250" rx="22" fill="url(#aWhite)" stroke="#9aa3ab" stroke-width="2"/><rect x="380" y="270" width="12" height="38" fill="#d4af37" stroke="#8a7220"/><rect x="468" y="270" width="12" height="38" fill="#d4af37" stroke="#8a7220"/><circle cx="430" cy="296" r="7" fill="#b89a2c" stroke="#8a7220"/>
      ${sticker(335, 70, m, c, 190)}${T(430, 160, 'Wall-plug extender: plugs straight into a socket', 'class="dgrp2" fill="#4b5560" text-anchor="middle"')}${reset(430, 200, { sub: '#4b5560' })}`, H, m, c, P, 'Wi-Fi extender · rear: mains plug pins (no separate power supply)');
  }
  const BACK = { camera: backCamera, nvr: backNvr, acs: backAcs, bio: backBio, bms: backBms, repeater: backRepeater };

  const KIND = { camera, nvr, acs, bio, bms };
  return { back(m, c, P, cat) { const f = isApCat(cat, m) ? backAp : BACK[cat]; if (!f) return null; try { return f(m, c, P); } catch (e) { return null; } }, svg(m, c, P, cat) { const f = KIND[cat]; if (!f) return null; try { return f(m, c, P); } catch (e) { return null; } } };
})();
