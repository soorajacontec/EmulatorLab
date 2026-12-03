'use strict';
/* Cisco ASA vendor module for FW Emulator Lab.
   Unofficial training emulator - not affiliated with Cisco. Specs are approximate.
   Model: interfaces have a nameif + security-level. With no ACL on the ingress interface,
   higher -> lower level is permitted and lower -> higher is denied. Once an ACL is bound
   (access-group NAME in interface X) its ACEs decide, ending in an implicit deny.
   Each ACE is one policy entry whose name is the ACL name and srcintf is the bound nameif. */
(() => {
  const g = (p, a, b) => seq(p, a, b);
  const MODELS_ASA = {
    'ASA5506': { name: 'ASA 5506-X', cls: 'Desktop', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 8)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '750 Mbps', ips: 'N/A', vpn: '100 Mbps', sess: '20 K', cpu: 4, ram: 4 },
    'ASA5516': { name: 'ASA 5516-X', cls: '1U Branch', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 8)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '1.8 Gbps', ips: 'N/A', vpn: '250 Mbps', sess: '250 K', cpu: 8, ram: 8 },
    'FPR1120': { name: 'Secure Firewall 1120 (ASA)', cls: '1U Branch', ports: ['Management1/1', ...g('Ethernet1/', 1, 12)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '4.5 Gbps', ips: 'N/A', vpn: '1 Gbps', sess: '200 K', cpu: 8, ram: 16 },
    'FPR3110': { name: 'Secure Firewall 3110 (ASA)', cls: '1U Enterprise', ports: ['Management1/1', ...g('Ethernet1/', 1, 16)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '18 Gbps', ips: 'N/A', vpn: '6 Gbps', sess: '2 M', cpu: 16, ram: 32 },
    'CSF1210CE': { name: 'Secure Firewall 1210CE', cls: 'Desktop', ports: ['Management1/1', ...g('Ethernet1/', 1, 8)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '2.3 Gbps', ips: 'N/A', vpn: '1.2 Gbps', sess: '200 K', cpu: 4, ram: 8 },
    'CSF1210CP': { name: 'Secure Firewall 1210CP (PoE+)', cls: 'Desktop', ports: ['Management1/1', ...g('Ethernet1/', 1, 8)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '2.3 Gbps', ips: 'N/A', vpn: '1.2 Gbps', sess: '200 K', cpu: 4, ram: 8 },
    'CSF1220CX': { name: 'Secure Firewall 1220CX', cls: 'Desktop', ports: ['Management1/1', ...g('Ethernet1/', 1, 10)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '4 Gbps', ips: 'N/A', vpn: '2 Gbps', sess: '300 K', cpu: 4, ram: 8 },
    'CSF1230': { name: 'Secure Firewall 1230', cls: '1U Branch', ports: ['Management1/1', ...g('Ethernet1/', 1, 12)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '6 Gbps', ips: 'N/A', vpn: '3 Gbps', sess: '400 K', cpu: 8, ram: 16 },
    'CSF1240': { name: 'Secure Firewall 1240', cls: '1U Branch', ports: ['Management1/1', ...g('Ethernet1/', 1, 12)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '8 Gbps', ips: 'N/A', vpn: '4 Gbps', sess: '600 K', cpu: 8, ram: 16 },
    'CSF1250': { name: 'Secure Firewall 1250', cls: '1U Branch', ports: ['Management1/1', ...g('Ethernet1/', 1, 16)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '12 Gbps', ips: 'N/A', vpn: '5 Gbps', sess: '800 K', cpu: 8, ram: 32 },
    'FPR1010': { name: 'Firepower 1010', cls: 'Desktop', ports: ['Management1/1', ...g('Ethernet1/', 1, 8)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '2 Gbps', ips: 'N/A', vpn: '900 Mbps', sess: '100 K', cpu: 4, ram: 8 },
    'FPR1140': { name: 'Firepower 1140', cls: '1U Branch', ports: ['Management1/1', ...g('Ethernet1/', 1, 12)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '8 Gbps', ips: 'N/A', vpn: '2 Gbps', sess: '400 K', cpu: 8, ram: 16 },
    'FPR1150': { name: 'Firepower 1150', cls: '1U Branch', ports: ['Management1/1', ...g('Ethernet1/', 1, 12)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '12 Gbps', ips: 'N/A', vpn: '3 Gbps', sess: '600 K', cpu: 8, ram: 32 },
    'FPR2110': { name: 'Firepower 2110', cls: '1U Enterprise', ports: ['Management1/1', ...g('Ethernet1/', 1, 12)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '3 Gbps', ips: 'N/A', vpn: '750 Mbps', sess: '1 M', cpu: 12, ram: 32 },
    'FPR2120': { name: 'Firepower 2120', cls: '1U Enterprise', ports: ['Management1/1', ...g('Ethernet1/', 1, 12)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '6 Gbps', ips: 'N/A', vpn: '1.5 Gbps', sess: '1.5 M', cpu: 12, ram: 32 },
    'FPR2130': { name: 'Firepower 2130', cls: '1U Enterprise', ports: ['Management1/1', ...g('Ethernet1/', 1, 16)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '10 Gbps', ips: 'N/A', vpn: '2 Gbps', sess: '2 M', cpu: 16, ram: 64 },
    'FPR2140': { name: 'Firepower 2140', cls: '1U Enterprise', ports: ['Management1/1', ...g('Ethernet1/', 1, 16)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '20 Gbps', ips: 'N/A', vpn: '4 Gbps', sess: '3 M', cpu: 24, ram: 64 },
    'CSF3105': { name: 'Secure Firewall 3105', cls: '1U Enterprise', ports: ['Management1/1', ...g('Ethernet1/', 1, 12)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '10 Gbps', ips: 'N/A', vpn: '4 Gbps', sess: '1.5 M', cpu: 12, ram: 32 },
    'CSF3120': { name: 'Secure Firewall 3120', cls: '1U Enterprise', ports: ['Management1/1', ...g('Ethernet1/', 1, 16)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '22 Gbps', ips: 'N/A', vpn: '8 Gbps', sess: '2.5 M', cpu: 16, ram: 32 },
    'CSF3130': { name: 'Secure Firewall 3130', cls: '1U Enterprise', ports: ['Management1/1', ...g('Ethernet1/', 1, 16)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '40 Gbps', ips: 'N/A', vpn: '15 Gbps', sess: '3 M', cpu: 24, ram: 64 },
    'CSF3140': { name: 'Secure Firewall 3140', cls: '1U Enterprise', ports: ['Management1/1', ...g('Ethernet1/', 1, 16)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '55 Gbps', ips: 'N/A', vpn: '20 Gbps', sess: '4 M', cpu: 32, ram: 128 },
    'CSF4215': { name: 'Secure Firewall 4215', cls: '1U Data Center', ports: ['Management1/1', ...g('Ethernet1/', 1, 16)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '80 Gbps', ips: 'N/A', vpn: '30 Gbps', sess: '10 M', cpu: 32, ram: 128 },
    'CSF4225': { name: 'Secure Firewall 4225', cls: '1U Data Center', ports: ['Management1/1', ...g('Ethernet1/', 1, 16)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '120 Gbps', ips: 'N/A', vpn: '45 Gbps', sess: '15 M', cpu: 48, ram: 256 },
    'CSF4245': { name: 'Secure Firewall 4245', cls: '1U Data Center', ports: ['Management1/1', ...g('Ethernet1/', 1, 16)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '200 Gbps', ips: 'N/A', vpn: '80 Gbps', sess: '30 M', cpu: 64, ram: 512 },
    'FPR4112': { name: 'Firepower 4112', cls: '1U Data Center', ports: ['Management1/1', ...g('Ethernet1/', 1, 16)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '45 Gbps', ips: 'N/A', vpn: '15 Gbps', sess: '15 M', cpu: 24, ram: 128 },
    'FPR4115': { name: 'Firepower 4115', cls: '1U Data Center', ports: ['Management1/1', ...g('Ethernet1/', 1, 16)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '80 Gbps', ips: 'N/A', vpn: '30 Gbps', sess: '20 M', cpu: 32, ram: 192 },
    'FPR4125': { name: 'Firepower 4125', cls: '1U Data Center', ports: ['Management1/1', ...g('Ethernet1/', 1, 16)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '110 Gbps', ips: 'N/A', vpn: '40 Gbps', sess: '25 M', cpu: 48, ram: 256 },
    'FPR4145': { name: 'Firepower 4145', cls: '1U Data Center', ports: ['Management1/1', ...g('Ethernet1/', 1, 16)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '140 Gbps', ips: 'N/A', vpn: '50 Gbps', sess: '30 M', cpu: 64, ram: 384 },
    'FPR9300': { name: 'Firepower 9300 (3 modules)', cls: 'Modular Chassis', ports: ['Management1/1', ...g('Ethernet1/', 1, 24)], wan: ['Ethernet1/1'], lan: 'Ethernet1/2', dmz: 'Ethernet1/3', fw: '190 Gbps', ips: 'N/A', vpn: '75 Gbps', sess: '60 M', cpu: 96, ram: 768 },
    'MX67': { name: 'Meraki MX67', cls: 'Desktop', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 6)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '450 Mbps', ips: 'N/A', vpn: '300 Mbps', sess: '50 K', cpu: 2, ram: 2 },
    'MX67W': { name: 'Meraki MX67W (Wi-Fi)', cls: 'Desktop', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 6)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '450 Mbps', ips: 'N/A', vpn: '300 Mbps', sess: '50 K', cpu: 2, ram: 2 },
    'MX67C': { name: 'Meraki MX67C (LTE)', cls: 'Desktop', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 6)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '450 Mbps', ips: 'N/A', vpn: '300 Mbps', sess: '50 K', cpu: 2, ram: 2 },
    'MX68': { name: 'Meraki MX68', cls: 'Desktop', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 10)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '450 Mbps', ips: 'N/A', vpn: '300 Mbps', sess: '50 K', cpu: 2, ram: 2 },
    'MX68W': { name: 'Meraki MX68W (Wi-Fi, PoE+)', cls: 'Desktop', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 10)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '450 Mbps', ips: 'N/A', vpn: '300 Mbps', sess: '50 K', cpu: 2, ram: 2 },
    'MX68CW': { name: 'Meraki MX68CW (Wi-Fi, LTE, PoE+)', cls: 'Desktop', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 10)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '450 Mbps', ips: 'N/A', vpn: '300 Mbps', sess: '50 K', cpu: 2, ram: 2 },
    'MX75': { name: 'Meraki MX75', cls: 'Desktop', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 10)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '1 Gbps', ips: 'N/A', vpn: '750 Mbps', sess: '100 K', cpu: 4, ram: 4 },
    'MX85': { name: 'Meraki MX85', cls: '1U Branch', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 12)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '1 Gbps', ips: 'N/A', vpn: '1 Gbps', sess: '200 K', cpu: 4, ram: 8 },
    'MX95': { name: 'Meraki MX95', cls: '1U Branch', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 12)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '2 Gbps', ips: 'N/A', vpn: '1.5 Gbps', sess: '300 K', cpu: 8, ram: 8 },
    'MX105': { name: 'Meraki MX105', cls: '1U Branch', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 12)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '3 Gbps', ips: 'N/A', vpn: '2 Gbps', sess: '500 K', cpu: 8, ram: 16 },
    'MX250': { name: 'Meraki MX250', cls: '1U Enterprise', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 12)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '4 Gbps', ips: 'N/A', vpn: '2 Gbps', sess: '1 M', cpu: 8, ram: 16 },
    'MX450': { name: 'Meraki MX450', cls: '1U Enterprise', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 16)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '6 Gbps', ips: 'N/A', vpn: '3 Gbps', sess: '2 M', cpu: 16, ram: 32 },
    'MX64': { name: 'Meraki MX64 (legacy)', cls: 'Legacy Desktop', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 5)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '250 Mbps', ips: 'N/A', vpn: '200 Mbps', sess: '30 K', cpu: 2, ram: 1 },
    'MX64W': { name: 'Meraki MX64W (legacy)', cls: 'Legacy Desktop', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 5)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '250 Mbps', ips: 'N/A', vpn: '200 Mbps', sess: '30 K', cpu: 2, ram: 1 },
    'MX65': { name: 'Meraki MX65 (legacy)', cls: 'Legacy Desktop', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 12)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '250 Mbps', ips: 'N/A', vpn: '200 Mbps', sess: '30 K', cpu: 2, ram: 2 },
    'MX65W': { name: 'Meraki MX65W (legacy)', cls: 'Legacy Desktop', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 12)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '250 Mbps', ips: 'N/A', vpn: '200 Mbps', sess: '30 K', cpu: 2, ram: 2 },
    'MX84': { name: 'Meraki MX84 (legacy)', cls: 'Legacy 1U', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 12)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '500 Mbps', ips: 'N/A', vpn: '250 Mbps', sess: '100 K', cpu: 4, ram: 4 },
    'MX100': { name: 'Meraki MX100 (legacy)', cls: 'Legacy 1U', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 12)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '750 Mbps', ips: 'N/A', vpn: '500 Mbps', sess: '200 K', cpu: 4, ram: 8 },
    'C8110L': { name: 'Secure Router C8110L-G2-MX', cls: 'Desktop', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 8)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '1 Gbps', ips: 'N/A', vpn: '800 Mbps', sess: '100 K', cpu: 4, ram: 8 },
    'C8111': { name: 'Secure Router C8111-G2-MX', cls: 'Desktop', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 8)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '1.5 Gbps', ips: 'N/A', vpn: '1 Gbps', sess: '150 K', cpu: 4, ram: 8 },
    'C8121': { name: 'Secure Router C8121-G2-MX', cls: 'Desktop', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 8)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '2 Gbps', ips: 'N/A', vpn: '1.5 Gbps', sess: '200 K', cpu: 4, ram: 8 },
    'C8235': { name: 'Secure Router C8235-G2-MX', cls: '1U Branch', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 12)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '5 Gbps', ips: 'N/A', vpn: '3 Gbps', sess: '500 K', cpu: 8, ram: 16 },
    'C8355': { name: 'Secure Router C8355-G2-MX', cls: '1U Branch', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 12)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '8 Gbps', ips: 'N/A', vpn: '5 Gbps', sess: '1 M', cpu: 12, ram: 32 },
    'C8455': { name: 'Secure Router C8455-G2-MX', cls: '1U Enterprise', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 16)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '20 Gbps', ips: 'N/A', vpn: '12 Gbps', sess: '3 M', cpu: 24, ram: 64 },
    'ISA3000-4C': { name: 'Industrial ISA-3000-4C', cls: 'Industrial', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 6)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '1 Gbps', ips: 'N/A', vpn: '200 Mbps', sess: '50 K', cpu: 2, ram: 4 },
    'ISA3000-2C2F': { name: 'Industrial ISA-3000-2C2F', cls: 'Industrial', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 6)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '1 Gbps', ips: 'N/A', vpn: '200 Mbps', sess: '50 K', cpu: 2, ram: 4 },
    'FTDV': { name: 'Secure Firewall Threat Defense Virtual (FTDv)', cls: 'Virtual Machine', ports: ['Management0/0', ...g('GigabitEthernet0/', 0, 7)], wan: ['GigabitEthernet0/0'], lan: 'GigabitEthernet0/1', dmz: 'GigabitEthernet0/2', fw: 'Host dependent', ips: 'N/A', vpn: 'Host dependent', sess: 'RAM dependent', cpu: 4, ram: 8 },
    'ASAC': { name: 'Secure Firewall ASA Container (ASAc)', cls: 'Container', ports: ['Management0/0', ...g('GigabitEthernet0/', 0, 5)], wan: ['GigabitEthernet0/0'], lan: 'GigabitEthernet0/1', dmz: 'GigabitEthernet0/2', fw: 'Host dependent', ips: 'N/A', vpn: 'Host dependent', sess: 'RAM dependent', cpu: 2, ram: 4 },
    'VMX': { name: 'Meraki vMX (S / M / L)', cls: 'Virtual Machine', ports: ['Management0/0', ...g('GigabitEthernet0/', 0, 3)], wan: ['GigabitEthernet0/0'], lan: 'GigabitEthernet0/1', dmz: 'GigabitEthernet0/2', fw: 'Instance dependent', ips: 'N/A', vpn: 'Instance dependent', sess: 'RAM dependent', cpu: 2, ram: 4 },
    'ASA5506W': { name: 'ASA 5506W-X (Wi-Fi)', cls: 'Desktop', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 8)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '750 Mbps', ips: 'N/A', vpn: '100 Mbps', sess: '20 K', cpu: 4, ram: 4 },
    'ASA5506H': { name: 'ASA 5506H-X (Rugged)', cls: 'Desktop', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 4)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '750 Mbps', ips: 'N/A', vpn: '100 Mbps', sess: '20 K', cpu: 4, ram: 4 },
    'ASA5508': { name: 'ASA 5508-X', cls: '1U Branch', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 8)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '1 Gbps', ips: 'N/A', vpn: '175 Mbps', sess: '100 K', cpu: 8, ram: 8 },
    'ASA5525': { name: 'ASA 5525-X', cls: '1U Branch', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 8)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '2 Gbps', ips: 'N/A', vpn: '750 Mbps', sess: '500 K', cpu: 8, ram: 8 },
    'ASA5545': { name: 'ASA 5545-X', cls: '1U Branch', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 8)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '3 Gbps', ips: 'N/A', vpn: '1 Gbps', sess: '750 K', cpu: 8, ram: 12 },
    'ASA5555': { name: 'ASA 5555-X', cls: '1U Branch', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 8)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '4 Gbps', ips: 'N/A', vpn: '1.3 Gbps', sess: '1 M', cpu: 8, ram: 16 },
    'ASA5585-10': { name: 'ASA 5585-X SSP-10', cls: '2U Data Center', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 8)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '4 Gbps', ips: 'N/A', vpn: '1 Gbps', sess: '1 M', cpu: 8, ram: 12 },
    'ASA5585-20': { name: 'ASA 5585-X SSP-20', cls: '2U Data Center', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 8)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '10 Gbps', ips: 'N/A', vpn: '2 Gbps', sess: '2 M', cpu: 16, ram: 24 },
    'ASA5585-40': { name: 'ASA 5585-X SSP-40', cls: '2U Data Center', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 8)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '20 Gbps', ips: 'N/A', vpn: '3 Gbps', sess: '4 M', cpu: 24, ram: 36 },
    'ASA5585-60': { name: 'ASA 5585-X SSP-60', cls: '2U Data Center', ports: ['Management1/1', ...g('GigabitEthernet1/', 1, 8)], wan: ['GigabitEthernet1/1'], lan: 'GigabitEthernet1/2', dmz: 'GigabitEthernet1/3', fw: '40 Gbps', ips: 'N/A', vpn: '5 Gbps', sess: '10 M', cpu: 32, ram: 48 },
    'ASAv30': { name: 'ASAv30', cls: 'Virtual Machine', ports: ['Management0/0', ...g('GigabitEthernet0/', 0, 8)], wan: ['GigabitEthernet0/0'], lan: 'GigabitEthernet0/1', dmz: 'GigabitEthernet0/2', fw: '2 Gbps', ips: 'N/A', vpn: '1 Gbps', sess: '500 K', cpu: 4, ram: 8 },
  };
  const VERSION = '9.20(2)';

  function defaultAsaConfig(id) {
    const m = MODELS[id];
    const ifaces = m.ports.map(p => ({ name: p, alias: '', zone: '', level: 0, ip: '0.0.0.0', mask: '0.0.0.0', role: 'undefined', status: 'down', link: false, access: [], speed: 'auto', rx: 0, tx: 0 }));
    const set = (n, o) => Object.assign(ifaces.find(i => i.name === n) || {}, { status: 'up', link: true }, o);
    set(m.ports[0], { role: 'mgmt', zone: '', level: 100, ip: '192.168.45.1', mask: '255.255.255.0', access: ['https', 'ssh'], alias: 'management' });
    set(m.wan[0], { role: 'wan', zone: 'outside', level: 0, ip: '203.0.113.2', mask: '255.255.255.252', alias: 'ISP-1' });
    set(m.lan, { role: 'lan', zone: 'inside', level: 100, ip: '192.168.1.1', mask: '255.255.255.0', access: ['https', 'ssh'], alias: 'LAN' });
    set(m.dmz, { role: 'dmz', zone: 'dmz', level: 50, ip: '10.10.10.1', mask: '255.255.255.0', alias: 'DMZ' });
    return {
      hostname: 'ciscoasa', serial: 'JAD' + rnd(2000, 2599) + String.fromCharCode(65 + rnd(0, 25)) + rnd(100, 999), timezone: 'Asia/Qatar', dns1: '1.1.1.1', dns2: '8.8.8.8', idle: 5,
      admin: { user: 'admin', pass: 'admin' }, enablePass: '', sameSecInter: false, sameSecIntra: false,
      nat: [{ obj: 'INSIDE-NET', real: 'inside', mapped: 'outside' }],
      interfaces: ifaces,
      addresses: [
        { name: 'any', type: 'ipmask', value: '0.0.0.0/0' },
        { name: 'INSIDE-NET', type: 'ipmask', value: '192.168.1.0/24' },
        { name: 'DMZ-NET', type: 'ipmask', value: '10.10.10.0/24' },
        { name: 'WEB-SERVER', type: 'ipmask', value: '10.10.10.10/32' },
      ],
      services: [
        { name: 'ip', proto: 'any', port: '', builtin: true }, { name: 'icmp', proto: 'icmp', port: '', builtin: true },
        { name: 'www', proto: 'tcp', port: '80' }, { name: 'https', proto: 'tcp', port: '443' }, { name: 'ssh', proto: 'tcp', port: '22' },
        { name: 'ftp', proto: 'tcp', port: '21' }, { name: 'smtp', proto: 'tcp', port: '25' }, { name: 'domain', proto: 'udp', port: '53' }, { name: 'ntp', proto: 'udp', port: '123' },
      ],
      routes: [{ id: 1, dst: '0.0.0.0/0', gw: '203.0.113.1', dev: m.wan[0], status: 'enable', distance: 1 }],
      policies: [
        { id: 1, name: 'OUTSIDE_IN', srcintf: ['outside'], dstintf: ['any'], srcaddr: ['any'], dstaddr: ['WEB-SERVER'], service: ['www', 'https'], action: 'accept', nat: false, status: 'enable', log: 'all', av: false, web: false, ips: false, ssl: 'none', hits: 0, bytes: 0 },
      ],
      vpn: [{ name: 'HQ-to-Branch', remote: '198.51.100.50', local: m.wan[0], psk: 'changeme', subnet: '172.16.0.0/16', status: 'down' }],
      users: [{ name: 'jsmith', group: 'privilege 15', status: 'enable' }, { name: 'alee', group: 'privilege 1', status: 'enable' }],
    };
  }

  // ---------- security-level decision when no ACE matched ----------
  const byNif = n => S.cfg.interfaces.find(i => i.zone === n);
  const lvl = n => +((byNif(n) || {}).level || 0);
  const aclOn = n => S.cfg.policies.find(p => p.srcintf.includes(n));
  function fallback(from, to) {
    const deny = reason => ({ action: 'deny', reason, ref: 'implicit' }), allow = reason => ({ action: 'accept', reason, ref: 'implicit' });
    const acl = aclOn(from);
    if (acl) return deny(`implicit deny at end of access-list ${acl.name} (bound to ${from})`);
    if (from === to) return S.cfg.sameSecIntra ? allow('same-security-traffic permit intra-interface') : deny('hairpin denied (same-security-traffic permit intra-interface not configured)');
    const a = lvl(from), b = lvl(to);
    if (a > b) return allow(`implicit rule: security-level ${a} (${from}) -> ${b} (${to}), higher to lower permitted`);
    if (a === b) return S.cfg.sameSecInter ? allow(`same-security-traffic permit inter-interface (level ${a})`) : deny(`same security-level ${a} (same-security-traffic permit inter-interface not configured)`);
    return deny(`implicit rule: security-level ${a} (${from}) -> ${b} (${to}), lower to higher needs an ACL`);
  }

  // ---------- helpers: ACE <-> policy ----------
  const PORTS = { www: 80, http: 80, https: 443, ssh: 22, telnet: 23, ftp: 21, smtp: 25, domain: 53, ntp: 123, snmp: 161, ldap: 389, 'sqlnet': 1521 };
  const maskOf = len => prefixMask(+len);
  function addrTxt(n) {
    if (n === 'any') return 'any';
    if (S.cfg.addresses.some(a => a.name === n)) return `object ${n}`;
    const [ip, len = '32'] = n.split('/'); return len === '32' ? `host ${ip}` : `${ip} ${maskOf(len)}`;
  }
  function svcTxt(n) { // -> [proto, portPart]
    const s = S.cfg.services.find(x => x.name === n);
    if (s) { if (s.proto === 'any') return ['ip', '']; if (s.proto === 'icmp') return ['icmp', '']; const p = String(s.port).split(',')[0]; return [s.proto, PORTS[s.name] ? ` eq ${s.name}` : p.includes('-') ? ` range ${p.replace('-', ' ')}` : ` eq ${p}`]; }
    const m = /^(tcp|udp|icmp)(?:\/([\d-]+))?$/.exec(n); if (!m) return ['ip', ''];
    if (!m[2] || m[2] === '1-65535') return [m[1], ''];
    return [m[1], m[2].includes('-') ? ` range ${m[2].replace('-', ' ')}` : ` eq ${m[2]}`];
  }
  const aceLines = p => p.service.flatMap(sv => p.srcaddr.flatMap(sa => p.dstaddr.map(da => { const [pr, pp] = svcTxt(sv); return `access-list ${p.name} extended ${p.action === 'accept' ? 'permit' : 'deny'} ${pr} ${addrTxt(sa)} ${addrTxt(da)}${pp}${p.status !== 'enable' ? ' inactive' : ''}`; })));
  function parseAddr(a, i) { // returns [value, nextIndex] or [null, i, err]
    const t = a[i];
    if (t === 'any' || t === 'any4') return ['any', i + 1];
    if (t === 'host') return validIP(a[i + 1] || '') ? [a[i + 1] + '/32', i + 2] : [null, i, 'Invalid host address'];
    if (t === 'object' || t === 'object-group') return S.cfg.addresses.some(x => x.name === a[i + 1]) ? [a[i + 1], i + 2] : [null, i, `ERROR: specified object (${a[i + 1]}) does not exist`];
    if (validIP(t || '') && maskPrefix(a[i + 1] || '') !== null) return [`${n2ip(ip2n(t) & ip2n(a[i + 1]))}/${maskPrefix(a[i + 1])}`, i + 2];
    return [null, i, `ERROR: % Invalid input detected at '${t || ''}'`];
  }
  function parsePort(proto, a, i) {
    if (a[i] === 'eq') { const p = a[i + 1] || ''; const obj = S.cfg.services.find(s => s.name === p && s.proto === proto); if (obj) return [obj.name, i + 2]; const n = /^\d+$/.test(p) ? +p : PORTS[p]; return n ? [`${proto}/${n}`, i + 2] : [null, i, `ERROR: invalid port '${p}'`]; }
    if (a[i] === 'range') { const x = PORTS[a[i + 1]] || +a[i + 1], y = PORTS[a[i + 2]] || +a[i + 2]; return x && y ? [`${proto}/${x}-${y}`, i + 3] : [null, i, 'ERROR: invalid port range']; }
    return [proto, i];
  }

  // ---------- IOS-style token expansion ----------
  const ABBR = { sh: 'show', sho: 'show', run: 'running-config', 'run-config': 'running-config', conf: 'configure', config: 'configure', t: 'terminal', term: 'terminal', int: 'interface', inter: 'interface', wr: 'write', mem: 'memory', ver: 'version', br: 'brief', shut: 'shutdown', sec: 'security-level', 'sec-level': 'security-level', add: 'address', addr: 'address', en: 'enable', ena: 'enable', acc: 'access-list', 'access': 'access-list', 'acc-group': 'access-group', pack: 'packet-tracer', packet: 'packet-tracer', obj: 'object', net: 'network', ro: 'route', host: 'host', ext: 'extended', exte: 'extended', per: 'permit', perm: 'permit', name: 'nameif', ip: 'ip', inte: 'interface', ex: 'exit', clo: 'clock', cou: 'count', det: 'detailed', ena2: 'enable', dis: 'disable', rel: 'reload', cop: 'copy', 'start': 'startup-config', descr: 'description', desc: 'description' };
  const NAME_AFTER = ['hostname', 'nameif', 'description', 'access-group', 'access-list', 'object', 'network', 'interface'];
  function expand(line) {
    const out = [];
    tokenize(line).forEach(t => {
      const lt = t.toLowerCase(), prev = out[out.length - 1];
      const im = /^(g|gi|gig|gigabitethernet|e|et|eth|ethernet|m|ma|man|mgmt|management)(\d+\/\d+)$/i.exec(t);
      if (im) { // interface shorthand: g1/2, Gi0/1, e1/3, mgmt1/1
        const full = im[1][0].toLowerCase() === 'g' ? 'gigabitethernet' : im[1][0].toLowerCase() === 'e' ? 'ethernet' : 'management';
        const f = S.cfg.interfaces.find(i => i.name.toLowerCase() === full + im[2]); out.push(f ? f.name : t); return;
      }
      // names typed after these keywords keep their case and are never expanded
      if (NAME_AFTER.includes(prev) && !(prev === 'interface' && out[out.length - 2] !== 'in')) { if (prev !== 'interface') { out.push(t); return; } }
      out.push(ABBR[lt] || (/^[a-z-]+$/i.test(t) && lt === t.toLowerCase() && KEYWORDS.has(lt) ? lt : t));
    });
    return out;
  }
  const KEYWORDS = new Set(['show', 'running-config', 'configure', 'terminal', 'interface', 'access-list', 'access-group', 'extended', 'permit', 'deny', 'route', 'version', 'nameif', 'security-level', 'ip', 'address', 'shutdown', 'hostname', 'object', 'network', 'subnet', 'host', 'range', 'write', 'memory', 'packet-tracer', 'input', 'enable', 'disable', 'exit', 'end', 'reload', 'clock', 'conn', 'count', 'xlate', 'cpu', 'usage', 'ping', 'brief', 'same-security-traffic', 'inter-interface', 'intra-interface', 'clear', 'counters', 'nat', 'no', 'dynamic', 'description', 'any', 'eq', 'in', 'tcp', 'udp', 'icmp', 'logging', 'nameif', 'do', 'copy', 'startup-config', 'fqdn', 'remark', 'inactive', 'help']);

  // ---------- show commands ----------
  const H = () => S.cfg.hostname;
  function runCfg(section) {
    const c = S.cfg, L = [];
    const want = s => !section || section === s;
    if (!section) L.push(': Saved', ':', `: Serial Number: ${c.serial}`, `: Hardware:   ${MODELS[S.model].name}, ${MODELS[S.model].ram * 1024} MB RAM`, ':', `ASA Version ${VERSION}`, '!', `hostname ${c.hostname}`, `enable password ***** pbkdf2`, 'names', '!');
    if (want('interface')) c.interfaces.forEach(i => { L.push(`interface ${i.name}`); if (i.alias) L.push(` description ${i.alias}`); if (i.status !== 'up') L.push(' shutdown'); if (i.role === 'mgmt') L.push(' management-only', ` nameif management`, ` security-level ${i.level}`); else if (i.zone) L.push(` nameif ${i.zone}`, ` security-level ${i.level}`); else L.push(' no nameif', ' no security-level'); L.push(i.ip !== '0.0.0.0' ? ` ip address ${i.ip} ${i.mask}` : ' no ip address', '!'); });
    if (!section) { if (c.sameSecInter) L.push('same-security-traffic permit inter-interface'); if (c.sameSecIntra) L.push('same-security-traffic permit intra-interface'); }
    if (want('object')) c.addresses.filter(a => a.name !== 'any').forEach(a => L.push(`object network ${a.name}`, a.type === 'fqdn' ? ` fqdn ${a.value}` : a.type === 'iprange' ? ` range ${a.value.replace('-', ' ')}` : a.value.endsWith('/32') ? ` host ${a.value.split('/')[0]}` : ` subnet ${a.value.split('/')[0]} ${maskOf(a.value.split('/')[1] ?? 32)}`));
    if (want('access-list')) c.policies.forEach(p => L.push(...aceLines(p)));
    if (want('nat') || !section) c.nat.forEach(n => L.push(`object network ${n.obj}`, ` nat (${n.real},${n.mapped}) dynamic interface`));
    if (want('access-group')) [...new Set(c.policies.filter(p => p.srcintf[0]).map(p => `access-group ${p.name} in interface ${p.srcintf[0]}`))].forEach(x => L.push(x));
    if (want('route')) c.routes.forEach(r => { const nif = (c.interfaces.find(i => i.name === r.dev) || {}).zone || r.dev; const [n, len] = r.dst.split('/'); L.push(`route ${nif} ${n} ${maskOf(len)} ${r.gw} ${r.distance}`); });
    if (!section) L.push('timeout xlate 3:00:00', 'http server enable', 'http 192.168.1.0 255.255.255.0 inside', 'ssh 192.168.1.0 255.255.255.0 inside', 'ssh version 2', ': end');
    return L.join('\n');
  }
  function showCmd(a) {
    const c = S.cfg, j = a.join(' '), m = MODELS[S.model];
    if (j === 'show version') return `\nCisco Adaptive Security Appliance Software Version ${VERSION} (emulated)\nSSP Operating System Version 2.14(1)\nDevice Manager Version 7.20(2)\n\nCompiled on Wed 20-Dec-23 by builders\nSystem image file is "disk0:/asa9-20-2-smp-k8.bin"\nConfig file at boot was "startup-config"\n\n${c.hostname} up ${ago(S.boot)}\n\nHardware:   ${m.name}, ${m.ram * 1024} MB RAM, CPU ${m.cpu} cores\n\nLicensed features for this platform:\nMaximum Physical Interfaces       : Unlimited\nInside Hosts                      : Unlimited\nEncryption-3DES-AES               : Enabled\n\nSerial Number: ${c.serial}\nConfiguration register is 0x1`;
    if (j.startsWith('show running-config')) return runCfg(a[2]);
    if (j === 'show interface ip brief') return 'Interface                  IP-Address      OK? Method Status                Protocol\n' + c.interfaces.map(i => `${i.name.padEnd(27)}${(i.ip === '0.0.0.0' ? 'unassigned' : i.ip).padEnd(16)}YES ${i.ip === '0.0.0.0' ? 'unset ' : 'CONFIG'} ${(i.status !== 'up' ? 'administratively down' : i.link ? 'up' : 'down').padEnd(22)}${i.status === 'up' && i.link ? 'up' : 'down'}`).join('\n');
    if (j === 'show nameif') return 'Interface                Name                     Security\n' + c.interfaces.filter(i => i.zone || i.role === 'mgmt').map(i => `${i.name.padEnd(25)}${(i.role === 'mgmt' ? 'management' : i.zone).padEnd(25)}${String(i.level).padStart(3)}`).join('\n');
    if (j === 'show route') { const L = ['Codes: L - local, C - connected, S - static, * - candidate default', '', 'Gateway of last resort is ' + ((c.routes.find(r => r.dst === '0.0.0.0/0' && r.status === 'enable') || {}).gw || 'not set') + ' to network 0.0.0.0', '']; c.routes.filter(r => r.status === 'enable').forEach(r => { const [n, len] = r.dst.split('/'); L.push(`S${r.dst === '0.0.0.0/0' ? '*' : ' '}       ${n} ${maskOf(len)} [${r.distance}/0] via ${r.gw}, ${(c.interfaces.find(i => i.name === r.dev) || {}).zone || r.dev}`); }); c.interfaces.filter(i => i.link && i.status === 'up' && i.ip !== '0.0.0.0').forEach(i => { const nif = i.role === 'mgmt' ? 'management' : i.zone; L.push(`C        ${n2ip(ip2n(i.ip) & ip2n(i.mask))} ${i.mask} is directly connected, ${nif}`, `L        ${i.ip} 255.255.255.255 is directly connected, ${nif}`); }); return L.join('\n'); }
    if (j === 'show access-list') { const names = [...new Set(c.policies.map(p => p.name))]; return 'access-list cached ACL log flows: total 0, denied 0 (deny-flow-max 4096)\n            alert-interval 300\n' + names.map(n => { const ps = c.policies.filter(p => p.name === n); let k = 0; const lines = ps.flatMap(p => aceLines(p).map(l => `${l.replace(`access-list ${n} extended`, `access-list ${n} line ${++k} extended`)} (hitcnt=${p.hits}) 0x${(p.id * 2654435761 >>> 0).toString(16).slice(0, 8)}`)); return `access-list ${n}; ${lines.length} elements; name hash: 0x${(n.length * 99991 >>> 0).toString(16)}\n` + lines.join('\n'); }).join('\n'); }
    if (j === 'show conn count') return `${S.flow.ses.at(-1)} in use, ${Math.max(...S.flow.ses)} most used`;
    if (j === 'show xlate count') return `${Math.round(S.flow.ses.at(-1) * .6)} in use, ${Math.round(Math.max(...S.flow.ses) * .6)} most used`;
    if (j === 'show cpu usage') return `CPU utilization for 5 seconds = ${S.flow.cpu.at(-1)}%; 1 minute: ${S.flow.cpu.at(-5)}%; 5 minutes: ${S.flow.cpu[0]}%`;
    if (j === 'show memory') return `Free memory:        ${Math.round(m.ram * 1024 * (100 - S.flow.mem.at(-1)) / 100)} MB\nUsed memory:        ${Math.round(m.ram * 1024 * S.flow.mem.at(-1) / 100)} MB\n-------------------------------------\nTotal memory:       ${m.ram * 1024} MB`;
    if (j === 'show clock') return new Date().toTimeString().slice(0, 8) + ' UTC ' + new Date().toDateString();
    if (j === 'show nat') return c.nat.map((n, k) => `Auto NAT Policies (Section 2)\n${k + 1} (${n.real}) to (${n.mapped}) source dynamic ${n.obj} interface\n    translate_hits = ${rnd(100, 9000)}, untranslate_hits = ${rnd(10, 900)}`).join('\n') || 'No NAT policies.';
    if (j === 'show logging') return 'Syslog logging: enabled\n    Buffer logging: level informational\n\n' + S.logs.filter(l => l.type === 'traffic').slice(0, 15).map(l => { const [src, , dst, proto] = l.msg.split(' '); return l.action === 'accept' ? `%ASA-6-302013: Built ${l.srcintf === 'outside' ? 'inbound' : 'outbound'} ${proto.toUpperCase()} connection for ${l.srcintf}:${src} to ${l.dstintf}:${dst}` : `%ASA-4-106023: Deny ${proto} src ${l.srcintf}:${src} dst ${l.dstintf}:${dst} by access-group "${(aclOn(l.srcintf) || {}).name || 'implicit'}"`; }).join('\n');
    return null;
  }
  function ping(d) {
    if (!validIP(d || '')) return 'Usage: ping <ip>';
    const r = routeLookup(d); if (!r) return `Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to ${d}, timeout is 2 seconds:\n?????\nSuccess rate is 0 percent (0/5)`;
    return `Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to ${d}, timeout is 2 seconds:\n!!!!!\nSuccess rate is 100 percent (5/5), round-trip min/avg/max = 1/${rnd(2, 20)}/${rnd(21, 40)} ms`;
  }
  function packetTracer(a) {
    // packet-tracer input <nameif> tcp|udp <src> <sport> <dst> <dport> [detailed] | icmp <src> <type> <code> <dst>
    const nif = a[2], proto = a[3], c = S.cfg;
    const usage = 'Usage: packet-tracer input <nameif> tcp|udp <src-ip> <src-port> <dst-ip> <dst-port>\n       packet-tracer input <nameif> icmp <src-ip> 8 0 <dst-ip>';
    const ifc = byNif(nif); if (!ifc) return `ERROR: interface '${nif || ''}' not found. ${usage}`;
    let src, dst, port = 0, sport = 0;
    if (proto === 'icmp') { src = a[4]; dst = a[7]; } else if (proto === 'tcp' || proto === 'udp') { src = a[4]; sport = +a[5] || 0; dst = a[6]; port = /^\d+$/.test(a[7] || '') ? +a[7] : PORTS[a[7]]; } else return usage;
    if (!validIP(src || '') || !validIP(dst || '') || (proto !== 'icmp' && !port)) return usage;
    const r = evalFlow({ srcintf: ifc.name, src, dst, proto, port });
    const ph = []; let n = 0;
    const phase = (type, sub, res, cfg = '', info = '') => ph.push(`Phase: ${++n}\nType: ${type}\nSubtype: ${sub}\nResult: ${res}\nConfig:\n${cfg}\nAdditional Information:\n${info}\n`);
    const tail = (act, out, drop) => `Result:\ninput-interface: ${nif}\ninput-status: up\ninput-line-status: up\n${out ? `output-interface: ${out}\noutput-status: up\noutput-line-status: up\n` : ''}Action: ${act}${drop ? `\nDrop-reason: ${drop}` : ''}`;
    if (!r.route) { phase('ROUTE-LOOKUP', 'Resolve Egress Interface', 'DROP', '', `no route to ${dst}`); return ph.join('\n') + '\n' + tail('drop', null, '(no-route) No route to host'); }
    const out = r.toZone || (c.interfaces.find(i => i.name === r.egress) || {}).zone || r.egress;
    phase('ROUTE-LOOKUP', 'Resolve Egress Interface', 'ALLOW', '', `found next-hop ${r.route.gw || dst} using egress ifc  ${out}`);
    if (r.policy) phase('ACCESS-LIST', 'log', r.action === 'accept' ? 'ALLOW' : 'DROP', `access-group ${r.policy.name} in interface ${nif}\n${aceLines(r.policy)[0]}`, '');
    else phase('ACCESS-LIST', '', r.action === 'accept' ? 'ALLOW' : 'DROP', 'Implicit Rule', r.reason);
    if (r.action !== 'accept') return ph.join('\n') + '\n' + tail('drop', out, '(acl-drop) Flow is denied by configured rule');
    const nat = c.nat.find(x => x.real === nif && x.mapped === out && addrMatch([x.obj], src));
    if (nat) { const eg = c.interfaces.find(i => i.zone === out); phase('NAT', '', 'ALLOW', `object network ${nat.obj}\n nat (${nat.real},${nat.mapped}) dynamic interface`, `Dynamic translate ${src}/${sport} to ${eg.ip}/${sport}`); }
    phase('NAT', 'per-session', 'ALLOW', '', '');
    phase('IP-OPTIONS', '', 'ALLOW', '', '');
    phase('FLOW-CREATION', '', 'ALLOW', '', `New flow created with id ${rnd(1000, 99999)}, packet dispatched to next module`);
    return ph.join('\n') + '\n' + tail('allow', out);
  }

  // ---------- configuration commands ----------
  function cfgCmd(a, raw) {
    const c = S.cfg, j = a.join(' ');
    const neg = a[0] === 'no'; const b = neg ? a.slice(1) : a;
    if (b[0] === 'hostname' && !neg) { if (!/^[\w.-]{1,63}$/.test(b[1] || '')) return 'ERROR: invalid hostname'; c.hostname = b[1]; return null; }
    if (b[0] === 'interface' && !neg) { const i = c.interfaces.find(x => x.name.toLowerCase() === (b[1] || '').toLowerCase()); if (!i) return `ERROR: % Invalid input detected at '${b[1] || ''}' marker.`; cli.mode = 'if'; cli.ifn = i.name; return null; }
    if (b[0] === 'object' && b[1] === 'network') { if (!b[2]) return 'ERROR: object name required'; if (neg) { if (c.policies.some(p => p.srcaddr.includes(b[2]) || p.dstaddr.includes(b[2])) || c.nat.some(n => n.obj === b[2])) return `ERROR: unable to delete object (${b[2]}), object is being used.`; c.addresses = c.addresses.filter(x => x.name !== b[2]); return null; } if (!c.addresses.some(x => x.name === b[2])) c.addresses.push({ name: b[2], type: 'ipmask', value: '0.0.0.0/32' }); cli.mode = 'obj'; cli.obj = b[2]; return null; }
    if (b[0] === 'same-security-traffic' && b[1] === 'permit') { const k = b[2] === 'inter-interface' ? 'sameSecInter' : b[2] === 'intra-interface' ? 'sameSecIntra' : null; if (!k) return 'ERROR: specify inter-interface or intra-interface'; c[k] = !neg; return null; }
    if (b[0] === 'access-group') { const [, name, dir, kw, nif] = b; if (dir !== 'in' || kw !== 'interface' || !nif) return 'Usage: access-group <acl> in interface <nameif>'; if (!byNif(nif)) return `ERROR: '${nif}' is not a valid interface name`; const ps = c.policies.filter(p => p.name === name); if (!ps.length) return `ERROR: access-list <${name}> does not exist`; if (!neg) { const other = aclOn(nif); if (other && other.name !== name) c.policies.filter(p => p.name === other.name).forEach(p => p.srcintf = []); } ps.forEach(p => p.srcintf = neg ? [] : [nif]); return null; }
    if (b[0] === 'access-list') {
      const name = b[1]; if (!name) return 'ERROR: access-list name required';
      if (neg && b.length === 2) { c.policies = c.policies.filter(p => p.name !== name); return null; }
      if (b[2] === 'remark') return null;
      if (b[2] !== 'extended') return 'Only extended access-lists are emulated: access-list <name> extended permit|deny <proto> <src> <dst> [eq <port>]';
      const act = b[3]; if (act !== 'permit' && act !== 'deny') return `ERROR: % Invalid input detected at '${act || ''}'`;
      const proto = b[4]; if (!['ip', 'tcp', 'udp', 'icmp'].includes(proto)) return `ERROR: protocol must be ip, tcp, udp or icmp`;
      let i = 5, sa, da, sv, err;
      [sa, i, err] = parseAddr(b, i); if (!sa) return err;
      [da, i, err] = parseAddr(b, i); if (!da) return err;
      if (proto === 'tcp' || proto === 'udp') { [sv, i, err] = parsePort(proto, b, i); if (!sv) return err; } else sv = proto === 'ip' ? 'ip' : 'icmp';
      const inactive = b[i] === 'inactive';
      if (neg) { const ix = c.policies.findIndex(p => p.name === name && p.srcaddr[0] === sa && p.dstaddr[0] === da && p.service.includes(sv) && (p.action === 'accept') === (act === 'permit')); if (ix < 0) return 'ERROR: entry does not exist'; c.policies.splice(ix, 1); return null; }
      const bound = (c.policies.find(p => p.name === name) || {}).srcintf || [];
      const last = c.policies.map(p => p.name).lastIndexOf(name);
      const ace = { id: Math.max(0, ...c.policies.map(x => x.id)) + 1, name, srcintf: [...bound], dstintf: ['any'], srcaddr: [sa], dstaddr: [da], service: [sv], action: act === 'permit' ? 'accept' : 'deny', nat: false, status: inactive ? 'disable' : 'enable', log: 'all', av: false, web: false, ips: false, ssl: 'none', hits: 0, bytes: 0 };
      if (last >= 0) c.policies.splice(last + 1, 0, ace); else c.policies.push(ace);
      addLog('event', 'config', `%ASA-5-111008: User '${c.admin.user}' executed the 'access-list ${name}' command.`); return null;
    }
    if (b[0] === 'route') {
      const [, nif, net, mask, gw, dist] = b; const ifc = byNif(nif);
      if (!ifc || !validIP(net || '') || maskPrefix(mask || '') === null) return 'Usage: route <nameif> <network> <mask> <gateway> [distance]';
      const dst = `${net}/${maskPrefix(mask)}`;
      if (neg) { const n0 = c.routes.length; c.routes = c.routes.filter(r => !(r.dst === dst && r.dev === ifc.name && (!gw || r.gw === gw))); return n0 === c.routes.length ? 'ERROR: route does not exist' : null; }
      if (!validIP(gw || '')) return 'ERROR: invalid gateway';
      c.routes.push({ id: Math.max(0, ...c.routes.map(x => x.id)) + 1, dst, gw, dev: ifc.name, status: 'enable', distance: +dist || 1 }); return null;
    }
    return `ERROR: % Invalid input detected at '${raw.trim().split(/\s+/)[0]}' marker.`;
  }
  function ifCmd(a) {
    const i = S.cfg.interfaces.find(x => x.name === cli.ifn), neg = a[0] === 'no', b = neg ? a.slice(1) : a;
    if (b[0] === 'shutdown') { i.status = neg ? 'up' : 'down'; return null; }
    if (b[0] === 'nameif') { if (neg) { if (aclOn(i.zone)) return 'ERROR: nameif is referenced by an access-group'; i.zone = ''; return null; } if (!/^[\w.-]{1,48}$/.test(b[1] || '')) return 'ERROR: invalid nameif'; const old = i.zone; i.zone = b[1]; if (b[1] === 'inside') i.level = 100; else if (!old) i.level = 0; S.cfg.policies.forEach(p => { p.srcintf = p.srcintf.map(x => x === old ? b[1] : x); }); return b[1] === 'inside' ? 'INFO: Security level for "inside" set to 100 by default.' : `INFO: Security level for "${b[1]}" set to 0 by default.`; }
    if (b[0] === 'security-level') { const n = +b[1]; if (neg) { i.level = 0; return null; } if (!/^\d+$/.test(b[1] || '') || n > 100) return 'ERROR: security-level must be 0-100'; i.level = n; return null; }
    if (b[0] === 'ip' && b[1] === 'address') { if (neg) { i.ip = '0.0.0.0'; i.mask = '0.0.0.0'; return null; } if (!validIP(b[2] || '') || maskPrefix(b[3] || '') === null) return 'Usage: ip address <ip> <mask>'; i.ip = b[2]; i.mask = b[3]; return null; }
    if (b[0] === 'description') { i.alias = neg ? '' : b.slice(1).join(' '); return null; }
    if (b[0] === 'interface') return cfgCmd(a, a.join(' '));
    return `ERROR: % Invalid input detected at '${a[0]}' marker.`;
  }
  function objCmd(a) {
    const o = S.cfg.addresses.find(x => x.name === cli.obj);
    if (a[0] === 'host' && validIP(a[1] || '')) { Object.assign(o, { type: 'ipmask', value: a[1] + '/32' }); return null; }
    if (a[0] === 'subnet' && validIP(a[1] || '') && maskPrefix(a[2] || '') !== null) { Object.assign(o, { type: 'ipmask', value: `${n2ip(ip2n(a[1]) & ip2n(a[2]))}/${maskPrefix(a[2])}` }); return null; }
    if (a[0] === 'range' && validIP(a[1] || '') && validIP(a[2] || '')) { Object.assign(o, { type: 'iprange', value: `${a[1]}-${a[2]}` }); return null; }
    if (a[0] === 'fqdn' && a[1]) { Object.assign(o, { type: 'fqdn', value: a[1] }); return null; }
    if (a[0] === 'nat' && /^\(\w[\w.-]*,\w[\w.-]*\)$/.test(a[1] || '') && a[2] === 'dynamic' && a[3] === 'interface') { const [real, mapped] = a[1].slice(1, -1).split(','); S.cfg.nat = S.cfg.nat.filter(n => n.obj !== o.name); S.cfg.nat.push({ obj: o.name, real, mapped }); return null; }
    return 'Usage: host <ip> | subnet <ip> <mask> | range <a> <b> | fqdn <name> | nat (<real>,<mapped>) dynamic interface';
  }

  const HELP = {
    user: '  enable          Turn on privileged commands\n  ping            Send echo messages\n  show            Display system information (version, interface ip brief, route)\n  exit            Exit from the EXEC',
    priv: '  configure terminal          Enter configuration mode\n  show running-config [interface|object|access-list|access-group|nat|route]\n  show version | interface ip brief | nameif | route | access-list | nat\n  show conn count | xlate count | cpu usage | memory | logging | clock\n  packet-tracer input <nameif> tcp|udp <src> <sport> <dst> <dport>\n  packet-tracer input <nameif> icmp <src> 8 0 <dst>\n  clear access-list counters\n  ping <ip>  |  write memory  |  reload  |  disable  |  exit',
    config: '  hostname <name>\n  interface <name>                 (then: nameif, security-level, ip address, shutdown)\n  object network <name>            (then: host | subnet | range | fqdn | nat (in,out) dynamic interface)\n  access-list <acl> extended permit|deny ip|tcp|udp|icmp <src> <dst> [eq <port> | range <a> <b>]\n      <src>/<dst>: any | host <ip> | <ip> <mask> | object <name>\n  access-group <acl> in interface <nameif>\n  route <nameif> <net> <mask> <gateway> [distance]\n  same-security-traffic permit inter-interface | intra-interface\n  no <command>  |  show ...  |  exit  |  end',
  };
  function exec(line) {
    const raw = line, a = expand(line), j = a.join(' '), c = S.cfg;
    if (j === 'clear') { $('#tout').textContent = ''; return ''; }
    if (cli.mode === 'enpw') { cli.mode = (line === (c.enablePass || '')) ? 'priv' : 'user'; return cli.mode === 'priv' ? '' : 'Invalid password'; }
    if (!a.length) return '';
    if (j === '?' || j === 'help') return HELP[cli.mode === 'user' ? 'user' : cli.mode === 'priv' ? 'priv' : 'config'];
    if (a[0] === 'show' || (a[0] === 'do' && a[1] === 'show')) { const s = showCmd(a[0] === 'do' ? a.slice(1) : a); if (s !== null) { if (cli.mode === 'user' && !['show version', 'show interface ip brief', 'show route', 'show clock'].includes(j)) return 'ERROR: % Invalid input detected (use "enable" first)'; return s; } return `ERROR: % Invalid input detected at '${a[1] || ''}' marker.`; }
    if (a[0] === 'ping' && (cli.mode === 'user' || cli.mode === 'priv')) return ping(a[a.length - 1]);
    if (cli.mode === 'user') {
      if (j === 'enable') { cli.mode = 'enpw'; return ''; }
      if (j === 'exit' || j === 'quit' || j === 'logout') { authed = false; sessionStorage.removeItem('fwemu.auth'); render(); return ''; }
      return `ERROR: % Invalid input detected at '${a[0]}' marker.`;
    }
    if (cli.mode === 'priv') {
      if (j === 'configure terminal') { cli.mode = 'config'; return ''; }
      if (j === 'disable') { cli.mode = 'user'; return ''; }
      if (j === 'exit' || j === 'quit' || j === 'logout') { authed = false; sessionStorage.removeItem('fwemu.auth'); render(); return ''; }
      if (a[0] === 'packet-tracer' && a[1] === 'input') return packetTracer(a);
      if (j === 'write memory' || j === 'copy running-config startup-config') { addLog('event', 'config', `%ASA-5-111008: User '${c.admin.user}' executed the 'write memory' command.`); save(); return `Building configuration...\nCryptochecksum: ${Array.from({ length: 4 }, () => rnd(0x10000000, 0xffffffff).toString(16)).join(' ')}\n\n${rnd(6000, 12000)} bytes copied in 0.${rnd(100, 900)} secs\n[OK]`; }
      if (j === 'clear access-list counters') { c.policies.forEach(p => { p.hits = 0; p.bytes = 0; }); save(); return ''; }
      if (j === 'reload') { authed = false; sessionStorage.removeItem('fwemu.auth'); S.boot = Date.now(); save(); doBoot(); return ''; }
      return `ERROR: % Invalid input detected at '${a[0]}' marker.`;
    }
    // config modes
    if (j === 'end') { cli.mode = 'priv'; return ''; }
    if (j === 'exit') { cli.mode = cli.mode === 'config' ? 'priv' : 'config'; return ''; }
    const r = cli.mode === 'if' ? ifCmd(a) : cli.mode === 'obj' ? objCmd(a) : cfgCmd(a, raw);
    save(); return r || '';
  }

  registerVendor('asa', {
    label: 'Cisco ASA', fw: `ASA ${VERSION} (emulated)`, zones: true, ingressOnly: true, noSecProfiles: true, allow: 'permit', deny: 'deny', fallback,
    polTitle: 'Access Rules', from: 'Interface (in)', to: 'Destination', inIf: 'Interface (access-group in)', outIf: 'Destination',
    nat: 'NAT (configure object NAT in the CLI)', av: '', web: '', ips: '', ssl: '', sslOpts: ['none'], logOpts: ['all', 'disable'],
    users: 'Device Management · Users', settings: 'Device Setup', mode: 'Routed, single context', short: n => n.replace('GigabitEthernet', 'Gi').replace('Management', 'Mgmt').replace('Ethernet', 'Eth'), ipsLabel: 'IPS',
    anyAddr: 'any', anySvc: 'ip', builtinSvc: [], namedRules: false, namedRoutes: false, idCol: 'ID', ruleWord: 'ACEs', newRule: 'Add access rule (ACE)',
    secCol: 'Inspect', secTags: ['', '', ''], logsTitle: 'Monitoring · Logging', addRoute: 'Add',
    zoneCol: 'Nameif (security-level)', zoneTag: i => `${i.zone} (${i.level ?? 0})`, zoneField: 'nameif (e.g. inside, outside, dmz)', ifaceFields: [{ k: 'level', l: 'Security level (0-100)', t: 'number' }],
    defaultDeny: { ref: 'implicit', reason: 'implicit deny' },
    implicitRows: () => [`<tr><td>-</td><td>Implicit rules</td><td>each interface</td><td>any</td><td>any</td><td>any</td><td>ip</td><td><span class="tag">LEVEL</span></td><td colspan="5" class="muted">No ACL bound: higher → lower security-level permitted, lower → higher denied · ACL bound: implicit deny at its end</td></tr>`],
    models: MODELS_ASA, defaultConfig: defaultAsaConfig,
    nav: [
      ['Home', [['dashboard', '◧', 'Device Dashboard']]],
      ['Firewall', [['policies', '☰', 'Access Rules'], ['addresses', '◎', 'Network Objects'], ['services', '⚙', 'Service Objects']]],
      ['Device Setup', [['interfaces', '⇄', 'Interface Settings'], ['zones', '▣', 'Nameifs'], ['routes', '⤳', 'Static Routes'], ['settings', '⚒', 'Device Name/Password']]],
      ['Remote Access / VPN', [['vpn', '⚿', 'Site-to-Site VPN'], ['users', '☺', 'Users']]],
      ['Monitoring', [['logs', '▤', 'Logging'], ['tester', '⌖', 'Packet Tracer'], ['cli', '>_', 'CLI Console']]],
    ],
    titles: { dashboard: 'Device Dashboard', interfaces: 'Interface Settings', zones: 'Nameifs', routes: 'Static Routes', policies: 'Access Rules', addresses: 'Network Objects', services: 'Service Objects', tester: 'Packet Tracer', vpn: 'Site-to-Site VPN', users: 'Users', settings: 'Device Name/Password', logs: 'Logging', cli: 'CLI Console' },
    bootLines: m => ['Rom image verified correctly', `Cisco Systems ${m.name} - booting`, 'Launching BootLoader...', `Loading disk0:/asa9-20-2-smp-k8.bin ... OK`, 'Processor memory ' + m.ram * 1024 + ' MB', 'Initializing ' + m.ports.length + ' interfaces ... OK', `Cisco Adaptive Security Appliance Software Version ${VERSION}`, 'Reading from flash... !!', 'Login with admin / admin (enable password: blank)'],
    cli: {
      prompt: () => ({ user: `${H()}> `, enpw: 'Password: ', priv: `${H()}# `, config: `${H()}(config)# `, if: `${H()}(config-if)# `, obj: `${H()}(config-network-object)# ` })[cli.mode] || `${H()}> `,
      exec,
      banner: () => `Type help or '?' for a list of available commands.\n`,
      reset() { cli.mode = 'user'; cli.ifn = null; cli.obj = null; },
    },
  });
})();
