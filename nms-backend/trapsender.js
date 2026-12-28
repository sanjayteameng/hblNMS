const snmp = require('net-snmp');

// Configuration
const serverIp = '192.168.1.236';
const port = 162;
const community = 'public'; // Matches disableAuthorization: true

const trapOid1 = '1.3.6.1.2.1.48.0.1';
const varbindOid1 = '1.3.6.1.2.1.48.0.1';

const trapOid2 = '1.3.6.1.2.1.48.0.9';
const varbindOid2 = '1.3.6.1.2.1.48.0.10';

const trapOid3 = '1.3.6.1.2.1.48.0.5';
const varbindOid3 = '1.3.6.1.2.1.48.0.6';

const trapOid4 = '1.3.6.1.2.1.48.1.3';
const varbindOid4 = '1.3.6.1.2.1.48.1.3';

// ✅ New trap (Trap 5)
const trapOid5 = '1.3.6.1.2.1.48.1.6';
const varbindOid5 = '1.3.6.1.2.1.48.1.6';

const sourceIp = '192.168.1.154';
const trapCount = 100;
const delayMs = 0;

function sendTrap(
  alarmId1, status1,
  alarmId2, status2,
  alarmId3, status3,
  alarmId4, status4,
  alarmId5, status5 // Added 5th
) {
  return new Promise((resolve, reject) => {
    const session = snmp.createSession(serverIp, community, {
      sourceAddress: sourceIp,
      port: port,
      version: snmp.Version2c,
    });

    const varbinds1 = [{ oid: varbindOid1, type: snmp.ObjectType.OctetString, value: `${alarmId1}_${status1}` }];
    const varbinds2 = [{ oid: varbindOid2, type: snmp.ObjectType.OctetString, value: `${alarmId2}_${status2}` }];
    const varbinds3 = [{ oid: varbindOid3, type: snmp.ObjectType.OctetString, value: `${alarmId3}_${status3}` }];
    const varbinds4 = [{ oid: varbindOid4, type: snmp.ObjectType.OctetString, value: `${alarmId4}_${status4}` }];
    const varbinds5 = [{ oid: varbindOid5, type: snmp.ObjectType.OctetString, value: `${alarmId5}_${status5}` }];

    session.trap(trapOid1, varbinds1, (error) => {
      if (error) {
        console.error(`Error sending trap 1: ${error.message}`);
        reject(error);
      } else {
        console.log(`Sent trap 1: ${alarmId1}_${status1}`);
        resolve();
      }
    });

    session.trap(trapOid2, varbinds2, (error) => {
      if (error) {
        console.error(`Error sending trap 2: ${error.message}`);
        reject(error);
      } else {
        console.log(`Sent trap 2: ${alarmId2}_${status2}`);
        resolve();
      }
    });

    session.trap(trapOid3, varbinds3, (error) => {
      if (error) {
        console.error(`Error sending trap 3: ${error.message}`);
        reject(error);
      } else {
        console.log(`Sent trap 3: ${alarmId3}_${status3}`);
        resolve();
      }
    });

    session.trap(trapOid4, varbinds4, (error) => {
      if (error) {
        console.error(`Error sending trap 4: ${error.message}`);
        reject(error);
      } else {
        console.log(`Sent trap 4: ${alarmId4}_${status4}`);
        resolve();
      }
    });

    // ✅ New Trap 5
    session.trap(trapOid5, varbinds5, (error) => {
      if (error) {
        console.error(`Error sending trap 5: ${error.message}`);
        reject(error);
      } else {
        console.log(`Sent trap 5: ${alarmId5}_${status5}`);
        resolve();
      }
      session.close();
    });
  });
}

async function sendMultipleTraps() {
  const promises = [];

  for (let i = 1; i <= trapCount; i++) {
    const status1 = 'UP';
    const status2 = 'UP';
    const status3 = 'UP';
    const status4 = 'fail';
    const status5 = 'ON'; // Example for new trap

    const alarmId1 = `Input_${i}`;
    const alarmId2 = `connection_${i}`;
    const alarmId3 = `rastconn_${i}`;
    const alarmId4 = `slot_${i}`;
    const alarmId5 = `ForcePick_${i}`; // Example for new trap

    promises.push(
      sendTrap(alarmId1, status1, alarmId2, status2, alarmId3, status3, alarmId4, status4, alarmId5, status5)
    );
  }

  try {
    await Promise.all(promises);
    console.log(`✅ Finished sending ${trapCount} traps (with 5 OIDs each).`);
  } catch (error) {
    console.error(`Error sending traps: ${error.message}`);
  }
}

sendMultipleTraps().catch((error) => {
  console.error(`Error in trap simulation: ${error.message}`);
});
