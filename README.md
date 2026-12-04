# EmulatorLab — Network Emulator Lab

A browser-based **network training emulator**. Power on virtual firewalls, switches, routers, access points, load balancers, IDS/IPS sensors, IP cameras, NVRs, access-control, biometric and building-management devices, log in, and practise with a vendor-style web GUI and CLI. Then wire devices together in the **Hands On Lab**, **Virtual Network** and **Server Room** sandboxes and watch traffic, backend working and configuration changes live.

It is plain HTML, CSS and JavaScript, with no build step and no dependencies. It works offline as an installable PWA.

> **Unofficial training tool.** EmulatorLab is not affiliated with, endorsed by, or connected to any vendor named in it (for example Fortinet, Palo Alto Networks, Sophos, Netgate, Cisco, Juniper, F5, Hikvision or HID). Product names are used only to identify the platforms being emulated, and all trademarks belong to their owners. No vendor firmware, logos or proprietary assets are included. Specifications, versions and outputs are approximate and for learning only.

## What's new

- **🧪 Hands On Lab** (`handson.html`): 14 prebuilt labs plus a blank one, with animated traffic flows, a backend working diagram, a background change log, a device internals (OS / firmware) preview, and **Remote View** to log in to any device (laptop terminal and browser, camera live view, switch console).
- **📹 Security and building devices:** IP cameras, NVR recorders, access control, biometric terminals and BMS controllers, each with its own front and rear device drawing.
- **Sandbox as separate pages:** `network.html`, `serverroom.html`, `draw.html`, `devices.html` and `handson.html`.
- **Many more models:** pfSense, Cisco ASA / Secure Firewall, Suricata, Snort, TippingPoint, F5, Kemp, HAProxy, and Cisco, Juniper, MikroTik, TP-Link Omada and Ubiquiti routers. The catalogue is now over 1,200 devices.
- **More endpoints and servers:** tablets, TVs, IoT, POS, kiosks, plus about 20 server types (web, database, DNS, DHCP, mail, AD, proxy, VPN, SIEM, hypervisor and more).
- **New device picker:** colourful tiles or a grouped sidebar, with a toggle to switch between them.
- **Live search:** gradient search bars that follow the light and dark theme, and suggestions with a device picture as you type.
- **Guided labs and troubleshooting cards** scroll slowly on their own, with Play and Stop buttons.
- **More Virtual Network samples:** small office, branch, campus, data centre, school and retail.
- **Zoom and best fit:** − / 100% / + / ⤢ Fit buttons on the Hands On Lab, Virtual Network, Draw and Server Room canvases, plus Ctrl + wheel zoom and drag-to-pan.
- **Hands On Lab panel toggle:** a ▾ Hide / ▴ Show button gives the canvas the full height; your choice is remembered.
- **⌂ Home button** after ← Back on every sandbox page.
- **About popup:** click the logo (home page or any device sidebar) for creator, contact and a short note about the app.
- **Shining Resume button** before the home search bar, and **glow-card topic filters** for troubleshooting cases (with live card counts).
- **Default logins fixed:** the credentials shown on every device's login screen now always work (ZKTeco, Suprema, Axis, Ubiquiti and others were wrong before).

Details for each are further down this page.

![Home page](docs/screenshots/home-landing.png)

![Device picker with tiles](docs/screenshots/device-picker.png)

![Troubleshooting topic filters](docs/screenshots/troubleshooting-filter.png)

![About popup](docs/screenshots/about-popup.png)

---

## Features

### Platforms (firewalls: Fortinet, Palo Alto, Sophos, pfSense, Cisco ASA)

| Vendor | Models | Depth |
|---|---|---|
| **Fortinet FortiGate** | 40F, 60F, 100F, 200F, 600F, VM64 | Highest fidelity: FortiOS 7.4-style CLI **and** web GUI |
| **Palo Alto Networks** | PA-440, PA-460, PA-1410, PA-3410, VM-50 | Zone-based rules, PAN-OS-style operational/configure CLI with `commit` |
| **Sophos Firewall** | XGS 87, 116, 136, 2100, 4300, Virtual | SFOS menu console, Device Console and Advanced Shell |
| **pfSense (Netgate)** | 2100, 4200, 6100, 8200, CE VM | Interface-tab rules, console menu 0–16, shell with `pfctl` |
| **Cisco ASA** | 5506-X, 5516-X, Secure Firewall 1120/3110, ASAv30 | Security levels, ACLs, IOS-style CLI and `packet-tracer` |

### Common to every platform

- **Power on and off:** each model card has an animated power button. Powering off keeps that model's configuration, and the next power-on resumes it.
- **Boot sequence and login:** each vendor has its own boot text and default credentials.
- **Policy engine:**
  - Routing: connected and static routes.
  - Policy matching on interfaces or zones, addresses, address groups, services and service groups.
  - NAT, and each vendor's implicit rules: implicit deny, intrazone/interzone defaults, ASA security levels.
- **Live traffic simulation:** traffic and event logs, session counters, and CPU, memory and session graphs.
- **Animated device view:** a front-panel drawing of the selected model with blinking port LEDs. Live flows are drawn as arcs between ingress and egress ports; denied flows stop with ✕. Zoom in, zoom out and Fit controls.
- **Policy tester:** trace a packet through routing and the rule base.
- **Footprints (👁 eye button):** an activity trail of your changes, commands and page visits, plus optional change markers on everything you added or edited.
- **AI help in every CLI:** ask shell-gpt or vity with `sgpt …`, `vity …` or `ai …` (see [AI assistants](#ai-assistants-shell-gpt-and-vity)).
- **Backup and restore:** save the configuration as JSON and load it back.
- **Light and dark themes**, responsive layout, and an installable offline PWA.

### Home page and guided labs

The home page opens on a landing page: a search box (devices and labs), **Guided labs**, a **Sandbox** row (Virtual Network, Server Room, All devices, resume last device) and recently opened devices. *All devices* opens the full catalog by type; the **← Home** button returns.

Each guided lab is a short list of steps. A floating panel tracks them and ticks each step automatically by reading the live emulator state (device config, Virtual Network, server rooms and pages visited). It has hints, a skip button and saves progress in your browser. Labs: First firewall policy, Address objects, Static routing, Block with a deny policy, Palo Alto security policy, VLANs and trunking, Switch ports and management, Build a home network, Enterprise network failure, Survive a power cut, Cooling failure drill, IPsec VPN tunnels. Add a lab by appending an entry to `DEFS` in `labs.js`.

### Draw and canvas controls

The **Draw** page makes network diagrams (device icons, coloured link types, SN / MAC / IP details, current-flow animation) and exports PDF (CAD sheet), SVG or PNG. Draw, the Server Room, Virtual Network and Hands On Lab all have **zoom out / reset / zoom in / Fit** buttons (Ctrl + wheel also zooms).

| Draw | Server Room |
|---|---|
| ![Draw with zoom controls](docs/screenshots/draw-zoom.png) | ![Server Room with zoom controls](docs/screenshots/serverroom-zoom.png) |

### Virtual Server Room

The **Server Room** tab builds a room of 19-inch racks (42U by default). Start from a *Small office* room, a *Data-centre row* or a blank rack, then:

- **Mount equipment:** *New equipment* (1U/2U/4U servers, blade chassis, storage, generic switches, firewalls, routers, load balancers, UPS, PDU, KVM, patch panels, cable managers, shelves, blanking panels) or *Existing devices* (any rack-mountable emulated model, which you can open in its own console). Click an empty U first to choose where it goes; edit rack, U position and power state in the inspector.
- **Watch the room:** each rack shows used U, power draw against its PDU capacity and temperature. The header shows room temperature, heat load against cooling capacity, mains status and alerts. One simulation tick is one minute of room time.
- **Break things:** cut mains power (racks with a UPS run on battery until it drains, others go down at once), fail the cooling (the room heats up and servers shut down at 45 °C), or overload a rack's PDU to trip its breaker.

Power, heat and battery numbers are simplified approximations. Rooms are saved in your browser.

### Virtual Network

The **Virtual Network** tab (first tab on the home page) is a topology builder. Start from a **Home** or **Enterprise** template, or a blank canvas, then:

- **Add devices:** pick *New devices* (PC, laptop, phone, Smart TV, console, printer, server, IP phone, plus generic home and enterprise network gear such as routers, switches, APs, firewalls, load balancers, IDS/IPS) or *Existing devices* (any emulated model from the other tabs).
- **Cable them:** click **🔗 Connect**, then click two devices. Drag devices to arrange them; select a cable or device to edit it in the inspector.
- **Configure:** end devices take a static IP or **DHCP**; routers, firewalls and gateways take an IP per interface, an optional DHCP server per interface and a default route.
- **Test:** the *Connectivity test* bar pings any IP and highlights the path hop by hop. Power a device off to see how the path changes.
- **Open the real console** of an existing device from the inspector.

The simulation covers connectivity only: Layer-2 forwarding through switches, APs and hubs, Layer-3 routing, DHCP and an Internet cloud. Firewall rules and ACLs set inside a device emulator are not applied to lab traffic. Networks are saved in your browser.

### Switches (Layer 2)

Open the **Switches** tab on the home page. Six vendors share one Layer-2 engine (ports, access/trunk modes, VLANs, MAC table, management IP, STP mode) with a vendor-style CLI and web GUI:

| Vendor | Example models | CLI dialect |
|---|---|---|
| Cisco | Catalyst 1000, 9200L, 9300 | IOS (`enable`, `configure terminal`, `switchport …`) |
| Aruba | 2540, 2930F, 3810M (AOS-S) | ProCurve (`vlan 10` → `untagged 1-4`) |
| HP / HPE | 2530, 2920 | ProCurve |
| D-Link | DGS-1210, DGS-1510 | `create vlan … tag …`, `config vlan … add untagged …` |
| TP-Link | TL-SG2008, SG2210P, SG3428, SG3452 | JetStream (`switchport general allowed vlan … untagged`) |
| Ruijie | RG-S1960, S2910, S5310, NBS3100 | RGOS (IOS-like) |

Add another vendor with `registerVendor(key, { category: 'switch', … })` — see `vendors/switches.js`.

### Other network devices

The home page also has tabs for **Access Points, WAPs, TAPs, Routers, Wireless, Modems, Bridges, Gateways, Repeaters, Hubs, Load Balancers, IDS/IPS, IP Cameras, NVR, Access Control, Biometric and BMS**. They share one table-driven appliance engine (`vendors/devices.js`): a web GUI with live status and device-specific tables, plus a simple CLI (`show`, `set`, `add`, `del`, `save`, `reboot`, `help`).

| Type | Vendors / examples | What you can practise |
|---|---|---|
| Router | Cisco, Juniper, MikroTik, TP-Link Omada, Ubiquiti EdgeRouter | Interface IPs, static routes, OSPF, ACLs; `ping` / `traceroute` follow the live routing table |
| Wireless | Cisco, Aruba, Ubiquiti UniFi, TP-Link Omada (APs and controllers) | SSIDs and security, radios and channels, clients, controller-managed APs |
| Access Point | Cisco Meraki, Juniper Mist, Huawei AirEngine, Ruijie Reyee, FortiAP | Cloud-managed, enterprise and outdoor APs: SSIDs, radios (incl. 6 GHz), channels, clients |
| WAP | Cisco Business, Netgear, D-Link, Ruckus | Standalone access point: SSIDs, radios, channels, clients |
| TAP | Gigamon, Garland, Keysight | Passive / aggregation / regeneration / filtering modes, monitor-port mapping, oversubscription drops |
| Modem | Huawei ONT, TP-Link DSL, ARRIS DOCSIS | Line sync, SNR/optical power, bridge vs PPPoE router mode, retrain |
| Bridge | Ubiquiti, MikroTik | STP, ageing, learned MACs, MAC filters |
| Gateway | Zyxel, Grandstream | WAN/LAN, DHCP pool and leases, NAT, port forwards |
| Repeater | TP-Link, Netgear | Upstream SSID, RSSI, extender vs AP mode, client list |
| Hub | Netgear, D-Link | One collision domain, utilisation, collision counters |
| Load balancer | F5, Kemp, HAProxy | Virtual servers, pools, algorithms, health checks that flap |
| IDS / IPS | Suricata, Snort, TippingPoint | IDS vs inline IPS, rules, live alerts, drop counters |

### Sandbox pages

Each Sandbox section also has its own page, so you can bookmark or share a direct link. Every page is the same app opened on that section, and **Home** returns to the landing page:

| Page | Opens |
|---|---|
| `network.html` | Virtual Network |
| `serverroom.html` | Server Room |
| `draw.html` | Draw (network diagrams) |
| `devices.html` | All devices |
| `handson.html` | Hands On Lab |

### Hands On Lab

Prebuilt and creatable labs where every device sits in one simulated network and you can watch what happens behind the scenes.

- **14 prebuilt labs and a blank one:** home internet, office firewall + NAT, VLANs and inter-VLAN routing, DMZ, guest Wi-Fi isolation, load-balanced web farm, inline IPS + TAP, CCTV camera network, access control + biometric, building management (BMS), 3-tier application, retail POS isolation, two-site WAN, smart-home IoT isolation.
- **Device palette:** hosts (PC, laptop, phone, printers, cameras, IoT, NVR, door controller, biometric, BMS), about 20 server types (web, database, DNS, DHCP, mail, AD, proxy, VPN, SIEM, hypervisor and more), Layer-2 and wireless devices, routers, firewalls, gateways, load balancers and the Internet cloud.
- **Connectivity traffic:** each flow is a source, destination and port. Green dots move along the path for delivered traffic; red dots stop at the device that blocks it.
- **Backend diagram:** for any flow, one card per device shows what it does with the packet (send, route, ARP, switch, policy, NAT, receive or drop) and a table of addresses and TTL per step.
- **Changes in the background:** editing an IP, VLAN, firewall rule, NAT setting, cable or power state adds a timeline entry with the background work and which flows flipped between delivered and failed.
- **Internals preview:** OS layers and flash layout, replayable boot sequence, processes, MAC / ARP / route / policy tables and a generated running config.
- **Canvas controls:** zoom out / in, reset to 100%, **Fit** to show every device, Ctrl + wheel to zoom and drag the background to pan. A **Hide / Show** button collapses the Traffic / Backend / Changes / Guide panel for a bigger canvas.
- **Remote View:** log in to any device. Hosts get a terminal (`ipconfig`, `ping`, `traceroute`, `arp`, `route`, `curl`, `telnet`, `dhclient`) and a browser that really travel the lab path; cameras get a live view; printers get a panel; network devices get a `show` console.

The model is simplified (hop-by-hop, source-IP-hash load balancing, no health checks). It is for learning, not a replacement for vendor simulators.

| Traffic flows | Backend working diagram |
|---|---|
| ![Hands On Lab traffic](docs/screenshots/handson-traffic.png) | ![Hands On Lab backend diagram](docs/screenshots/handson-backend.png) |

![Remote View of a PC in the Hands On Lab](docs/screenshots/handson-remote-view.png)

### Security and building devices

Five more device categories share the appliance engine in `vendors/devices.js`:

| Type | Vendors | Practise |
|---|---|---|
| IP Cameras | Hikvision, Dahua, Axis, UniFi Protect, Hanwha | Streams and codecs, motion zones, recording, ONVIF / RTSP |
| NVR / Recorders | Hikvision, Dahua, Axis, UniFi, Hanwha | Channels, disks and storage, retention, RAID |
| Access Control | HID, Hikvision, Paxton, Honeywell, Suprema | Doors, cardholders, schedules, granted / denied door events |
| Biometric | ZKTeco, Suprema, IDEMIA, Hikvision, HID | Enrolment, match threshold, liveness, spoof attempts |
| BMS | Johnson Controls, Honeywell, Schneider, Siemens, Tridium | BACnet / Modbus points, alarms, schedules, setpoints |

Their Device panel shows a drawing of the real device type (dome, bullet or PTZ camera, NVR with drive bays, door controller or reader, face or fingerprint terminal, DIN-rail or room controller) with a matching rear view. Access points and Wi-Fi extenders also have proper rear views. Drawings are original simplified illustrations (`vendors/devart.js`), not vendor artwork.

![Device drawings: cameras, NVR, door controller, face terminal and BMS controller](docs/screenshots/device-drawings.png)

![IP camera dashboard](docs/screenshots/device-camera-dashboard.png)

### Search

The device search box on the home page and in the lab palettes has a gradient outline that follows the light or dark theme. On the home page it suggests devices as you type, across every category: a thumbnail, vendor, form factor, port count and highlighted match. Use ↑ ↓ and Enter to power one on.

![Live search suggestions](docs/screenshots/search-suggestions.png)

### FortiGate highlights

**CLI (FortiOS-style)**
- `config` / `edit` / `set` / `unset` / `append` / `next` / `end` / `abort`. Edits are pending until `next`/`end`, and `edit 0` auto-numbers.
- Real-style validation and errors, for example `Attribute 'schedule' MUST be set.`, `entry not found in datasource`, subnet-overlap and in-use checks.
- `?` context help as you type, **Tab** completion, abbreviations (`get sys perf stat`) and `| grep [-f -i -v -c]`.
- `get system status`, `get router info routing-table all`, `diagnose debug flow` with live traces, `diagnose sniffer packet`, `diagnose sys session list`, `execute log display`, `execute ping`/`traceroute`, and more.

**Web GUI (FortiOS layout)**
- Firewall Policy with Interface Pair View or By Sequence, Implicit Deny, **Policy Lookup** and drag-to-reorder.
- Full-page edit forms with *Select Entries* pickers. The GUI and CLI share the same validation.
- Interfaces (port faceplate), DNS, Static Routes, Addresses and Address Groups, Services and Service Groups, IPsec Tunnels, Users and Groups, Administrators, Settings (11 colour themes), Forward Traffic and System Events logs, and FortiView Sessions.
- A docked **CLI Console** drawer.

| Dashboard and device view | Firewall Policy |
|---|---|
| ![FortiGate dashboard](docs/screenshots/fortigate-dashboard.png) | ![Firewall policy](docs/screenshots/fortigate-policy.png) |
| **Policy editor** | **CLI console** |
| ![Policy editor](docs/screenshots/fortigate-policy-edit.png) | ![CLI console](docs/screenshots/fortigate-cli.png) |

![Device faceplates](docs/screenshots/device-faceplates.png)

---

## Quick start

Any static web server works. Service workers need `http://localhost` or HTTPS, so serve the folder rather than opening `index.html` as a file.

```bash
git clone https://github.com/soorajacontec/EmulatorLab.git
cd EmulatorLab
python3 -m http.server 8180 --bind 127.0.0.1
```

Then open **http://localhost:8180** and press the ⏻ button on any model.

Other one-liners: `npx serve .` (Node.js) or `php -S 127.0.0.1:8180`.

### Default logins

| Platform | Username / password |
|---|---|
| FortiGate, Palo Alto, Sophos | `admin` / `admin` |
| pfSense | `admin` / `pfsense` |
| Cisco ASA | `admin` / `admin` (enable password: blank) |

### Things to try

```text
# FortiGate CLI (open with the >_ button)
get system status
config firewall policy
edit 0
set ?
diagnose debug flow filter addr 8.8.8.8
diagnose debug flow trace start 10
diagnose debug enable

# Palo Alto
show interface all
test security-policy-match from trust to untrust source 192.168.1.5 destination 8.8.8.8 protocol 6 destination-port 443
configure

# Cisco ASA
enable
packet-tracer input inside tcp 192.168.1.5 1025 8.8.8.8 443
show access-list
```

> After updating the files, do a hard refresh (Ctrl+Shift+R). The service worker caches the app for offline use.

---

## AI assistants (shell-gpt and vity)

Use the **✦ Ask AI** button in the top bar of any device, which opens a chat panel with tool choice, quick questions and Copy buttons, or type in any emulator CLI. Both ask a local AI terminal assistant for help: [shell-gpt](https://github.com/TheR1D/shell_gpt) (`sgpt`) or [vity](https://pypi.org/project/vity/). Your question is sent with the device type, the current prompt and your recent terminal output. The answer then comes back as the exact commands for *that* firewall.

```text
FGT-60F # sgpt how do I allow SSH from LAN to the DMZ web server?
FGT-60F # vity why did my last command fail?
ciscoasa# ai show me how to permit https to WEB-SERVER
ciscoasa# ai status          # bridge + installed tools
ciscoasa# ai use vity        # default tool for "ai"
```

Answers are **suggestions only**. Nothing is executed for you, so you still type the commands, which is the point of the training.

### Setup

1. Install and configure one or both tools (each needs its own API key or a local model such as Ollama):
   ```bash
   pipx install shell-gpt   # then run: sgpt "hello"   (asks for your OpenAI key on first run)
   pipx install vity        # then run: vity config    (choose provider / key)
   ```
2. Start the local bridge from the project folder, next to the web server:
   ```bash
   python3 tools/ai-bridge.py      # listens on http://127.0.0.1:8181
   ```
3. Open the emulator at `http://localhost:8180`, open a CLI and type `ai status`.

The browser can't run programs on your computer, so `tools/ai-bridge.py` (Python standard library only) passes questions to `sgpt` / `vity`. How it stays safe:
- It listens on `127.0.0.1` only.
- It only answers the emulator's own origin, so other websites can't use it.
- It can only run those two tools.
- Your question is passed as a single argument, never through a shell.

| Variable | Default | Purpose |
|---|---|---|
| `EMULAB_AI_PORT` | `8181` | Bridge port |
| `EMULAB_AI_ORIGINS` | – | Extra allowed origins, for example `https://<user>.github.io` |
| `EMULAB_SGPT_CMD` | `sgpt` | Command used for shell-gpt |
| `EMULAB_VITY_CMD` | `vity chat` | Command used for vity |
| `EMULAB_AI_TIMEOUT` | `120` | Seconds before a request is abandoned |

If the emulator runs on another host or port, point it at the bridge with `ai bridge http://127.0.0.1:8181`, and add the page's origin to `EMULAB_AI_ORIGINS`.

> **Privacy:** questions, plus your recent terminal output on that device, are sent to whatever AI provider `sgpt`/`vity` is configured to use. Use a local model if that matters to you.

## Project structure

```text
EmulatorLab/
├── index.html          # Entry page: loads the core, then one script per vendor
├── network.html, serverroom.html, draw.html, devices.html, handson.html   # Sandbox section pages (index.html + section key)
├── labs.js             # Landing page, guided labs, carousels
├── network.js, serverroom.js, draw.js, handson.js   # Sandbox sections
├── troubleshoot*.js    # Troubleshooting cards
├── app.js              # Core: UI shell, routing/policy engine, logs, device view, CLI terminal, vendor registry
├── styles.css          # Shared styles (light/dark), device view, power buttons
├── sw.js               # Service worker (offline cache; bump CACHE when files change)
├── manifest.json       # PWA manifest
├── icon*.png / icon.svg
├── tools/
│   └── ai-bridge.py    # Local bridge to shell-gpt / vity (optional)
├── vendors/
│   ├── fortinet.js     # FortiGate: models, defaults, FortiOS CLI schemas, web GUI
│   ├── paloalto.js     # Palo Alto: zones, PAN-OS CLI
│   ├── sophos.js       # Sophos Firewall: SFOS console
│   ├── pfsense.js      # pfSense: console menu + shell
│   ├── cisco-asa.js    # Cisco ASA: security levels, ACLs, IOS-style CLI
│   ├── devices.js      # Table-driven appliances: routers, APs, LBs, IDS/IPS, cameras, NVR, access control, biometric, BMS
│   └── devart.js       # Device drawings for the security and building types (front and rear)
└── docs/screenshots/   # Images used in this README
```

## Adding a vendor

Each brand is a self-contained file that registers itself with the core:

```js
(() => {
  registerVendor('myfw', {
    label: 'My Firewall',                 // heading on the model picker
    fw: 'MyOS 1.0 (emulated)',            // firmware string
    models: { 'MF-100': { name: 'MyFW 100', cls: 'Desktop', ports: [...], wan: ['eth0'], lan: 'eth1',
                          fw: '1 Gbps', ips: '…', vpn: '…', sess: '…', cpu: 2, ram: 4 } },
    defaultConfig: id => ({ /* hostname, interfaces, addresses, services, routes, policies, vpn, users */ }),
    nav: [['Group', [['dashboard', '◧', 'Dashboard'], /* … */]]],
    allow: 'accept', anyAddr: 'any', anySvc: 'any', defaultDeny: { ref: 0, reason: 'implicit deny' },
    implicitRows: () => [/* <tr> rows shown under the rule table */],
    bootLines: m => ['Booting…', 'Login with admin / admin'],
    cli: { prompt: () => 'myfw# ', exec: line => '…output…', banner: () => '' },
    // optional: zones, ingressOnly, fallback(), pages, after, topbar, onAct, onFlow, cli.help, cli.complete
  });
})();
```

Then add one `<script src="vendors/myfw.js">` line to `index.html` and the path to the cache list in `sw.js`. See `vendors/fortinet.js` for the full set of hooks: page overrides, CLI `?` help and Tab completion, and live-flow callbacks.

## Limitations

- This is a **training simulator**, not a packet-forwarding device. Traffic is simulated, and DB versions, MAC addresses and counters are placeholders.
- FortiGate has the deepest emulation. Other vendors cover core policy, routing and CLI workflows, but not every feature: VDOMs, SD-WAN, HA, dynamic routing and full NAT policies are not emulated yet.
- All state is stored in your browser (`localStorage`). Use **Backup** to keep configurations.

## Contributing

Issues and pull requests are welcome, especially more accurate command outputs, more models, and deeper GUI/CLI coverage for Palo Alto, Sophos, pfSense and ASA. Keep each vendor in its own file under `vendors/` and avoid adding vendor logos or copyrighted assets.

## License

Released under the [MIT License](LICENSE). The license covers this project's code only; vendor names and trademarks remain the property of their respective owners.


### FortiGate line-up

The Firewall tab lists the full FortiGate range grouped by series: entry-level (30–90), mid-range (100–900), high-end and data centre (1000–7000, including chassis), Rugged (FGR), and FortiGate-VM for hypervisors and clouds plus vCPU tiers. FortiWiFi, SSD (x1) and LTE/5G/DSL/SFP/PoE variants are included. Specifications are approximate.

### Palo Alto line-up

The full PA-400/500, PA-1400/3400, PA-5400/5500/7500, rugged (R), legacy (PA-200/800/3200/5200/7000) and software (VM-Series by size and platform, CN-Series) models are listed by series. Specifications are approximate.

### Cisco switch line-up

The Switches tab now lists Cisco in three groups, each split by series: **Cisco** (Catalyst 9200/9300/9300X/9350/9400/9500/9550/9600, 1200/1300, Industrial Ethernet and legacy 2960/3650/3850/4500/6500/6800), **Cisco Nexus / MDS** (Nexus 9300/9500/9800/3000/3550 and MDS Fibre Channel) and **Cisco Meraki** (MS130/150/390/400 and the Catalyst 9000-M cloud-managed SKUs). Models that were already listed are not duplicated. Specs are approximate. Notes: supervisor engines are not listed as separate devices; modular chassis are modelled with a capped port count (64-100 ports); Nexus, MDS and Meraki all use the same IOS-style CLI as the other Cisco switches rather than NX-OS or the Meraki Dashboard.

### Layer filter

Device categories also have a **Layer** filter (L1 physical, L2 data link, L3 network, L4–7 transport and application). Picking a layer lists every matching device across all categories, grouped by vendor with a category tag: hubs, repeaters and TAPs are L1; switches, bridges and access points L2 (L3-capable switches also L3); routers and gateways L3; firewalls and IDS/IPS L3 and L4–7; load balancers L4–7. Clicking a category tab clears the filter.

### D-Link switch line-up

D-Link now lists 87 switches by series: DGS-1100 Smart Managed, DGS-1210 Smart Managed Plus, DGS-1250, DGS-1510 and DGS-1530 stackable L2+, DGS-1520 and DGS-3130 stackable L3, DGS-3000 managed L2, DGS-3630 L3 core, DXS 10G/40G, DES Fast Ethernet, DIS industrial and DBS Nuclias cloud-managed. Specs are approximate, and unmanaged desktop switches are not included because they have no management interface to emulate.

### Vendor-style switch web UIs

Every switch family has its own web UI skin on top of the shared switch engine: Cisco Catalyst, Cisco Nexus, Cisco Business 1000/1200/1300, Meraki Dashboard, D-Link Smart Console, TP-Link JetStream, HP ProCurve, Aruba AOS-S and Ruijie. Each has its own menu tree and page names (for example *Configuration › Layer2 › VLAN* on Catalyst, *Port Settings* on Cisco Business, *Switch ports* on Meraki), header brand, colours and layout, for light and dark themes. A new **Spanning Tree** page (global mode and priority, per-port role and state) was added. These are vendor-*style* recreations for training; they are not pixel-exact copies of the real firmware pages, which have many more menus than this emulator models. Skins are defined in `SKINS` in `vendors/switches.js` and styled under `body[data-skin=...]` in `styles.css`.

### Live console log

On wide screens the switch dashboard shows a terminal window in the empty area beside the Resources card. It streams a running log in the vendor's own syslog style (Cisco `%FACILITY-SEV-MNEMONIC`, HP/Aruba, D-Link, TP-Link): learned MAC addresses, STP topology changes, SNMP polls, logins, CPU/memory, PoE, and config changes you make. Messages are simulated.

Firewall dashboards (FortiGate, Palo Alto, Sophos, pfSense, Cisco ASA) have the same terminal window, built from the device's own traffic and event logs and written in each vendor's native log format (FortiOS key=value, PAN-OS, SFOS, pfSense filterlog, ASA %ASA messages).

### Sophos line-up

The full XGS range (2nd-gen 2.5 GE and 1st-gen 1 GE desktops with their Wi-Fi "w" variants, 1U and 2U rackmounts), Sophos Firewall VM for hypervisors, public clouds and licence tiers, and the legacy XG and SG series, grouped by series. Specs are approximate.
