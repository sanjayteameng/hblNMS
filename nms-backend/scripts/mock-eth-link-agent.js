#!/usr/bin/env node
'use strict';

// Mock SNMP v1 Ethernet-link agent for testing the NMS port polling path.
// Copy this file to each PC and run: node mock-eth-link-agent.js

const snmp = require('net-snmp');
const readline = require('readline');
const os = require('os');

// One shared script selects its device model by the PC's IPv4 last octet.
// Change the model here if a PC is assigned a different NMS node model.
const SETTINGS = {
  community: 'public',
  port: 161,
  address: '0.0.0.0',
  modelByLastOctet: {
    '154': '5080',
    '208': '5022',
    '45': '5040',
  },
  // Edit these values to choose the initial link state for each simulated PC.
  // Keep exactly 8 entries for .154 and 4 entries for .208 and .45.
  portStatusByLastOctet: {
    '154': { port1: 'up', port2: 'down', port3: 'up', port4: 'down', port5: 'up', port6: 'down', port7: 'up', port8: 'down' },
    '208': { port1: 'up', port2: 'up', port3: 'up', port4: 'up' },
    '45': { port1: 'up', port2: 'up', port3: 'up', port4: 'up' },
  },
};

const MODEL_OIDS = {
  '5022': [
    '1.3.6.1.2.1.48.1.9.1.2.1.0',
    '1.3.6.1.2.1.48.1.9.1.2.2.0',
    '1.3.6.1.2.1.48.1.9.1.2.3.0',
    '1.3.6.1.2.1.48.1.9.1.2.4.0',
  ],
  '5040': [
    '1.3.6.1.2.1.48.1.9.1.2.1.0',
    '1.3.6.1.2.1.48.1.9.1.2.2.0',
    '1.3.6.1.2.1.48.1.9.1.2.3.0',
    '1.3.6.1.2.1.48.1.9.1.2.4.0',
  ],
  '5080': [
    '1.3.6.1.2.1.48.1.7.1.2.1.0',
    '1.3.6.1.2.1.48.1.7.1.2.2.0',
    '1.3.6.1.2.1.48.1.7.1.2.3.0',
    '1.3.6.1.2.1.48.1.7.1.2.4.0',
    '1.3.6.1.2.1.48.1.7.1.2.5.0',
    '1.3.6.1.2.1.48.1.7.1.2.6.0',
    '1.3.6.1.2.1.48.1.7.1.2.7.0',
    '1.3.6.1.2.1.48.1.7.1.2.8.0',
  ],
};

function readOptions() {
  const localAddresses = Object.values(os.networkInterfaces())
    .flatMap((interfaces) => interfaces || [])
    .filter((iface) => iface.family === 'IPv4' && !iface.internal)
    .map((iface) => iface.address);
  const matchedAddress = localAddresses.find((address) => SETTINGS.modelByLastOctet[address.split('.').pop()]);
  if (!matchedAddress) {
    throw new Error(`Could not match this PC's IPv4 address (${localAddresses.join(', ') || 'none'}) to .154, .208, or .45 in SETTINGS.modelByLastOctet.`);
  }
  const model = SETTINGS.modelByLastOctet[matchedAddress.split('.').pop()];
  const lastOctet = matchedAddress.split('.').pop();
  const configuredPorts = SETTINGS.portStatusByLastOctet[lastOctet];
  const portCount = MODEL_OIDS[model].length;
  const statuses = Array.from({ length: portCount }, (_, index) => configuredPorts?.[`port${index + 1}`]);
  if (statuses.some((status) => !['up', 'down'].includes(status))) {
    throw new Error(`Set port1 through port${portCount} to 'up' or 'down' in SETTINGS.portStatusByLastOctet for .${lastOctet}.`);
  }
  return {
    ...SETTINGS,
    model,
    matchedAddress,
    statuses,
  };
}

let options;
try {
  options = readOptions();
} catch (error) {
  console.error(error.message);
  console.error('Update SETTINGS.modelByLastOctet at the top of this script if this PC uses a different IP suffix.');
  process.exit(1);
}

const agent = snmp.createAgent({
  port: options.port,
  address: options.address,
  transport: 'udp4',
  accessControlModelType: snmp.AccessControlModelType.Simple,
}, (error, data) => {
  if (error) {
    console.error(`SNMP agent error: ${error.message}`);
    return;
  }
  const requested = data?.pdu?.varbinds?.map((vb) => vb.oid).join(', ');
  if (requested) console.log(`Received SNMP request for ${requested}`);
});

const authorizer = agent.getAuthorizer();
authorizer.addCommunity(String(options.community));

const mib = agent.getMib();
const portKeys = [];
MODEL_OIDS[options.model].forEach((instanceOid, index) => {
  const name = `eth_link${index + 1}`;
  const provider = {
    name,
    type: snmp.MibProviderType.Scalar,
    oid: instanceOid.replace(/\.0$/, ''),
    scalarType: snmp.ObjectType.Integer,
    maxAccess: snmp.MaxAccess['read-write'],
  };
  agent.registerProvider(provider);
  mib.setScalarValue(name, options.statuses[index] === 'up' ? 1 : 0);
  portKeys.push(name);
});

function showStatuses() {
  console.log(portKeys.map((key, index) => `${key}=${options.statuses[index]}`).join('  '));
}

console.log(`Mock ${options.model} SNMP agent for ${options.matchedAddress} listening on ${options.address}:${options.port} (community: ${options.community})`);
showStatuses();
console.log('Commands: set <port 1-N> <up|down> | show | quit');
console.log('Press Ctrl+C to stop.');

const input = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: Boolean(process.stdin.isTTY) });
input.on('line', (line) => {
  const [command, portText, statusText] = line.trim().toLowerCase().split(/\s+/);
  if (command === 'show') {
    showStatuses();
    return;
  }
  if (command === 'quit' || command === 'exit') {
    agent.close(() => process.exit(0));
    return;
  }
  if (command === 'set') {
    const portNumber = Number(portText);
    const status = statusText;
    if (!Number.isInteger(portNumber) || portNumber < 1 || portNumber > portKeys.length || !['up', 'down'].includes(status)) {
      console.log(`Usage: set <1-${portKeys.length}> <up|down>`);
      return;
    }
    options.statuses[portNumber - 1] = status;
    mib.setScalarValue(portKeys[portNumber - 1], status === 'up' ? 1 : 0);
    console.log(`${portKeys[portNumber - 1]} set to ${status}`);
    return;
  }
  if (command) console.log('Use: set <port> <up|down>, show, or quit');
});

input.on('SIGINT', () => agent.close(() => process.exit(0)));
