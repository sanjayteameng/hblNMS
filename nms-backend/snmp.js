const express = require('express');
const snmp = require('net-snmp');
const dgram = require('dgram');
const moment = require('moment-timezone');
const router = express.Router();
const logger = require('./logger'); // Import Winston logger

const MOCK_MODE = 0;

// Helper to create SNMP session
const createSnmpSession = (ip, community) => {
  return snmp.createSession(ip, community, {
    version: snmp.Version1,
    timeout: 1000,
  });
};

// Device type mapping
const deviceTypeMap = {
  '5022': 'Lan_5022',
  '5040': 'Lan_5040',
  '5080': 'Lan_5080',  
  'Tansy Lite': 'Tansy_Lite',
  'Tansy': 'Tansy',
};

// Helper to process varbind values
const processVarbindValue = (varbind, oidKey) => {
  if (snmp.isVarbindError(varbind)) {
    const varbindError = snmp.varbindError(varbind);
    logger.error(`Varbind error for ${oidKey}: ${varbindError}`);
    return varbindError.includes('NoSuchObject') ? '' : null;
  }

  switch (varbind.type) {
    case snmp.ObjectType.OctetString:
      return varbind.value.toString('utf8');
    case snmp.ObjectType.Integer:
    case snmp.ObjectType.Counter:
    case snmp.ObjectType.Gauge:
    case snmp.ObjectType.TimeTicks:
      const value = varbind.value.toString();
      return isFinite(Number(value)) ? value : '0';
    case snmp.ObjectType.IpAddress:
      return Array.isArray(varbind.value) ? varbind.value.join('.') : varbind.value;
    default:
      return varbind.value?.toString() || '';
  }
};

// Helper to validate and parse IP address
const parseIpAddress = (value, oidKey) => {
  if (typeof value !== 'string') {
    // logger.warn(`Invalid IP type for ${oidKey}: value=${value}, type=${typeof value}`);
    return { error: `Invalid IP address: ${value} (type: ${typeof value})` };
  }

  const ipRegex = /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/;
  if (!ipRegex.test(value)) {
    // logger.warn(`Invalid IP format for ${oidKey}: ${value}`);
    return { error: `Invalid IP address format: ${value}` };
  }

  const octets = value.split('.').map(Number);
  if (octets.length !== 4 || octets.some(part => isNaN(part) || part < 0 || part > 255)) {
    // logger.warn(`Invalid IP octets for ${oidKey}: ${value}`);
    return { error: `Invalid IP octets: ${value}` };
  }

  return { octets };
};

// Transaction helper for PostgreSQL
const withTransaction = async (pool, callback) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

// Get IST timestamp
const getIstTimestamp = () => {
  return moment().tz('Asia/Kolkata').format('YYYY-MM-DD HH:mm:ss');
};


module.exports = (pool, io, logUserActivity, authorizePrivilege, deviceCache) => {
  // SNMP GET endpoint
  router.post('/get-snmp-test', async (req, res) => {
    const { ip, community, oid } = req.body;

    if (!ip || !community || !oid) {
      logger.error(`Missing required parameters: ip=${ip}, community=${community}, oid=${oid}`);
      return res.status(400).json({
        error: 'Missing required parameters: ip, community, and oid are required',
      });
    }

    const session = createSnmpSession(ip, community);
    const results = {};
    let errorMessage = null;

    session.on('error', (error) => {
      logger.error(`SNMP session error for ${ip}: ${error.message}`);
      errorMessage = error.message;
      results['oid'] = '';
    });

    try {
      const varbinds = await new Promise((resolve, reject) => {
        session.get([oid], (error, varbinds) => {
          if (error) {
            reject(error);
          } else {
            resolve(varbinds);
          }
        });
      });

      const value = processVarbindValue(varbinds[0], oid);
      results['oid'] = value;
    } catch (error) {
      logger.error(`SNMP GET error for ${ip}, OID ${oid}: ${error.message}`);
      errorMessage = error.message;
      results['oid'] = '';
    }

    session.close();

    if (errorMessage) {
      return res.json({ results, error: errorMessage });
    }

    res.json({ results });
  });

  // SNMP SET endpoint
  router.post('/set-snmp-test', async (req, res) => {
    const { ip, community, oid, value, type } = req.body;

    if (!ip || !community || !oid || !value || !type) {
      logger.error(`Missing required parameters: ip=${ip}, community=${community}, oid=${oid}, value=${value}, type=${type}`);
      return res.status(400).json({
        error: 'Missing required parameters: ip, community, oid, value, and type are required',
      });
    }

    const session = createSnmpSession(ip, community);
    const results = {};
    let errorMessage = null;

    session.on('error', (error) => {
      logger.error(`SNMP session error for ${ip}: ${error.message}`);
      errorMessage = error.message;
      results['status'] = 'Failed';
    });

    try {
      const typeMap = {
        string: 4, // OCTET STRING
        integer: 2, // INTEGER
        octetString: 4, // OCTET STRING
        objectId: 6, // OBJECT IDENTIFIER
        ipAddress: 64, // IPAddress
        counter: 65, // Counter32
        gauge: 66, // Gauge32
        timeTicks: 67, // TimeTicks
      };

      if (!typeMap[type]) {
        throw new Error(`Unsupported SNMP data type: ${type}`);
      }

      const varbind = [
        {
          oid: oid,
          type: typeMap[type],
          value: type === 'integer' ? parseInt(value) : value,
        },
      ];

      await new Promise((resolve, reject) => {
        session.set(varbind, (error, varbinds) => {
          if (error) {
            reject(error);
          } else {
            resolve(varbinds);
          }
        });
      });

      results['status'] = 'Success';
      // logger.info(`SNMP SET successful for ${ip}, OID ${oid}: ${value} (${type})`);
    } catch (error) {
      logger.error(`SNMP SET error for ${ip}, OID ${oid}: ${error.message}`);
      errorMessage = error.message;
      results['status'] = 'Failed';
    }

    session.close();

    if (errorMessage) {
      return res.json({ results, error: errorMessage });
    }

    res.json({ results });
  });

  // GET data endpoint

  router.post('/get-data', async (req, res) => {
    const { ip, community, oidKeys, deviceType, category } = req.body;
    const oids = require('./oids.js');

    console.log("req.........");     
      

    if (!ip || !community || !oidKeys || !Array.isArray(oidKeys) || !deviceType || !category) {
      logger.error(
        `Missing required parameters: ip=${ip}, community=${community}, oidKeys=${JSON.stringify(oidKeys)}, deviceType=${deviceType}, category=${category}`
      );
      return res.status(400).json({
        error: 'Missing required parameters: ip, community, oidKeys (array), deviceType, and category are required',
      });
    }

    const mappedDeviceType = deviceTypeMap[deviceType];
    if (!mappedDeviceType || !oids[mappedDeviceType]) {
      logger.error(`Invalid deviceType: ${deviceType}`);
      return res.status(400).json({ error: `Invalid device type: ${deviceType}` });
    }

    if (!oids[mappedDeviceType][category]) {
      logger.error(`Invalid category: ${category} for deviceType: ${deviceType}`);
      return res.status(400).json({ error: `Invalid category: ${category}` });
    }

    if (MOCK_MODE === 1) {
      return res.json({
        results: {},
        failedOids: [],
        mockMode: MOCK_MODE,
      });
    }

    const oidsData = oids[mappedDeviceType][category];
    const results = {};
    const failedOids = [];

    const session = createSnmpSession(ip, community);

    session.on('error', (error) => {
      logger.error(`SNMP session error for ${ip}: ${error.message}`);
      failedOids.push({ oidKey: 'session', error: error.message });
      results['session'] = '';
    });

    for (const oidKey of oidKeys) {
      if (!oidsData[oidKey]) {
        // logger.warn(`Invalid oidKey: ${oidKey} for deviceType: ${deviceType}, category: ${category}`);
        failedOids.push({ oidKey, error: `Invalid OID key: ${oidKey}` });
        results[oidKey] = '';
        continue;
      }

      const oid = oidsData[oidKey];
      try {
        const varbinds = await new Promise((resolve, reject) => {
          session.get([oid], (error, varbinds) => {
            if (error) {
              reject(error);
            } else {
              resolve(varbinds);
            }
          });
        });

        const value = processVarbindValue(varbinds[0], oidKey);
        results[oidKey] = value;
      } catch (error) {
        logger.error(`SNMP GET error for ${ip}, ${oidKey} (${deviceType}, ${category}): ${error.message}`);
        failedOids.push({ oidKey, error: error.message });
        results[oidKey] = '';
      }
    }

    session.close();

    if (failedOids.length > 0) {
      // logger.warn(`Failed to fetch ${failedOids.length} OIDs for ${ip}: ${JSON.stringify(failedOids)}`);
    }

    res.json({ results, failedOids, mockMode: MOCK_MODE });
  });


  // SET endpoint
  router.post('/set', authorizePrivilege('HP'), async (req, res) => {
    const { ip, community, operations, deviceType, category } = req.body;
    const oids = require('./oids.js');

    if (!ip || !community || !operations || !Array.isArray(operations) || !deviceType || !category) {
      logger.error(`Invalid set parameters: ip=${ip}, community=${community}, operations=${JSON.stringify(operations)}, deviceType=${deviceType}, category=${category}`);
      return res.status(400).json({ error: 'Missing required parameters: ip, community, operations (array), deviceType, and category are required' });
    }

    const ipRegex = /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/;
    if (!ipRegex.test(ip)) {
      logger.error(`Invalid IP: ${ip}`);
      return res.status(400).json({ error: `Invalid IP: ${ip}` });
    }

    const mappedDeviceType = deviceTypeMap[deviceType];
    if (!mappedDeviceType || !oids[mappedDeviceType]) {
      logger.error(`Invalid deviceType: ${deviceType}`);
      return res.status(400).json({ error: `Invalid device type: ${deviceType}` });
    }

    if (!oids[mappedDeviceType][category]) {
      logger.error(`Invalid category: ${category} for deviceType: ${deviceType}`);
      return res.status(400).json({ error: `Invalid category: ${category}` });
    }

    const oidsData = oids[mappedDeviceType][category];
    const failedOids = [];

    const performSnmpSet = async (session, targetIp, ops, deviceType, category) => {
      for (const op of ops) {
        const { oidKey, value, type } = op;

        if (!oidsData[oidKey]) {
          // logger.warn(`Invalid oidKey: ${oidKey} for deviceType: ${deviceType}, category: ${category}`);
          failedOids.push({ oidKey, error: `Invalid OID key: ${oidKey}` });
          continue;
        }

        const oid = oidsData[oidKey];
        let varbind;

        try {
          switch (type.toLowerCase()) {
            case 'string':
              varbind = { oid, type: snmp.ObjectType.OctetString, value: Buffer.from(value) };
              break;
            case 'integer':
              const intValue = parseInt(value);
              if (isNaN(intValue)) {
                // logger.warn(`Invalid integer for ${oidKey}: ${value}`);
                failedOids.push({ oidKey, error: `Invalid integer value: ${value}` });
                continue;
              }
              varbind = { oid, type: snmp.ObjectType.Integer, value: intValue };
              break;
            case 'ipaddress':
              const ipResult = parseIpAddress(value, oidKey);
              if (ipResult.error) {
                failedOids.push({ oidKey, error: ipResult.error });
                continue;
              }
              varbind = { oid, type: snmp.ObjectType.IpAddress, value: value };
              break;
            default:
              // logger.warn(`Invalid SNMP data type: ${type} for ${oidKey}`);
              failedOids.push({ oidKey, error: `Invalid SNMP data type: ${type}` });
              continue;
          }

          const varbinds = await new Promise((resolve, reject) => {
            session.set([varbind], (error, varbinds) => {
              if (error) {
                reject(error);
              } else {
                resolve(varbinds);
              }
            });
          });

          if (snmp.isVarbindError(varbinds[0])) {
            const errorMsg = snmp.varbindError(varbinds[0]);
            logger.error(`SNMP SET varbind error for ${targetIp}, ${oidKey} (${deviceType}, ${category}): ${errorMsg}`);
            failedOids.push({ oidKey, error: errorMsg });
            continue;
          }
        } catch (error) {
          logger.error(`SNMP SET error for ${targetIp}, ${oidKey} (${deviceType}, ${category}): ${error.message}`);
          failedOids.push({ oidKey, error: error.message });
        }
      }
    };

    const session = createSnmpSession(ip, community, { timeout: 1500 });
    await performSnmpSet(session, ip, operations, deviceType, category);
    session.close();

    if (failedOids.length > 0) {
      // logger.warn(`Failed to set ${failedOids.length} OIDs: ${JSON.stringify(failedOids)}`);
      return res.status(500).json({ error: 'Some SNMP SET operations failed', failedOids });
    }

    res.json({ status: 'Success' });
  });


  router.post('/set_new', authorizePrivilege('HP'), async (req, res) => {
    const { ip, community, operations, deviceType, category } = req.body;

    //community = 'private';   // fallback to private if not provided


    console.log("snmp_set_new");
    const oids = require('./oids.js');

    if (!ip || !community || !operations || !Array.isArray(operations) || !deviceType || !category) {
      logger.error(`Invalid set parameters: ip=${ip}, community=${community}, operations=${JSON.stringify(operations)}, deviceType=${deviceType}, category=${category}`);
      return res.status(400).json({ error: 'Missing required parameters: ip, community, operations (array), deviceType, and category are required' });
    }

    const ipRegex = /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/;
    if (!ipRegex.test(ip)) {
      logger.error(`Invalid IP: ${ip}`);
      return res.status(400).json({ error: `Invalid IP: ${ip}` });
    }

    const mappedDeviceType = deviceTypeMap[deviceType];
    if (!mappedDeviceType || !oids[mappedDeviceType]) {
      logger.error(`Invalid deviceType: ${deviceType}`);
      return res.status(400).json({ error: `Invalid device type: ${deviceType}` });
    }

    if (!oids[mappedDeviceType][category]) {
      logger.error(`Invalid category: ${category} for deviceType: ${deviceType}`);
      return res.status(400).json({ error: `Invalid category: ${category}` });
    }

    const oidsData = oids[mappedDeviceType][category];
    const failedOids = [];

    const performSnmpSet = async (session, targetIp, ops, deviceType, category) => {
      for (const op of ops) {
        const { oidKey, value, type } = op;

        if (!oidsData[oidKey]) {
          // logger.warn(`Invalid oidKey: ${oidKey} for deviceType: ${deviceType}, category: ${category}`);
          failedOids.push({ oidKey, error: `Invalid OID key: ${oidKey}` });
          continue;
        }

        const oid = oidsData[oidKey];
        let varbind;

        try {
          switch (type.toLowerCase()) {
            case 'string':
              varbind = { oid, type: snmp.ObjectType.OctetString, value: Buffer.from(value) };
              break;
            case 'integer':
              const intValue = parseInt(value);
              if (isNaN(intValue)) {
                // logger.warn(`Invalid integer for ${oidKey}: ${value}`);
                failedOids.push({ oidKey, error: `Invalid integer value: ${value}` });
                continue;
              }
              varbind = { oid, type: snmp.ObjectType.Integer, value: intValue };
              break;
            case 'ipaddress':
              const ipResult = parseIpAddress(value, oidKey);
              if (ipResult.error) {
                failedOids.push({ oidKey, error: ipResult.error });
                continue;
              }
              varbind = { oid, type: snmp.ObjectType.IpAddress, value: value };
              break;
            default:
              // logger.warn(`Invalid SNMP data type: ${type} for ${oidKey}`);
              failedOids.push({ oidKey, error: `Invalid SNMP data type: ${type}` });
              continue;
          }

          const varbinds = await new Promise((resolve, reject) => {
            session.set([varbind], (error, varbinds) => {
              if (error) {
                reject(error);
              } else {
                resolve(varbinds);
              }
            });
          });

          if (snmp.isVarbindError(varbinds[0])) {
            const errorMsg = snmp.varbindError(varbinds[0]);
            logger.error(`SNMP SET varbind error for ${targetIp}, ${oidKey} (${deviceType}, ${category}): ${errorMsg}`);
            failedOids.push({ oidKey, error: errorMsg });
            continue;
          }
        } catch (error) {
          logger.error(`SNMP SET error for ${targetIp}, ${oidKey} (${deviceType}, ${category}): ${error.message}`);
          failedOids.push({ oidKey, error: error.message });
        }
      }
    };

    const session = createSnmpSession(ip, 'private', { timeout: 1500 });
    await performSnmpSet(session, ip, operations, deviceType, category);
    session.close();

    if (failedOids.length > 0) {
      // logger.warn(`Failed to set ${failedOids.length} OIDs: ${JSON.stringify(failedOids)}`);
      return res.status(500).json({ error: 'Some SNMP SET operations failed', failedOids });
    }

    res.json({ status: 'Success' });
  });


  router.post('/get-multi-ip-data', async (req, res) => {
    const { requests } = req.body;
  const oids = require('./oids.js');

    if (!requests || !Array.isArray(requests)) {
      logger.error(`Invalid requests parameter: ${JSON.stringify(requests)}`);
      return res.status(400).json({
        error: 'Missing or invalid requests parameter: must be an array',
      });
    }

    if (MOCK_MODE === 1) {
      return res.json({
        results: {},
        failedOids: [],
        mockMode: MOCK_MODE,
      });
    }

    const results = {};
    const failedOids = [];

    for (const request of requests) {
      const { ip, community, oidKey, deviceType, category } = request;

      if (!ip || !community || !oidKey || !deviceType || !category) {
        logger.error(
          `Missing required parameters for request: ip=${ip}, community=${community}, oidKey=${oidKey}, deviceType=${deviceType}, category=${category}`
        );
        failedOids.push({ oidKey, error: 'Missing required parameters' });
        results[`${ip}:${oidKey}`] = '';
        continue;
      }

      const mappedDeviceType = deviceTypeMap[deviceType];
      if (!mappedDeviceType || !oids[mappedDeviceType]) {
        logger.error(`Invalid deviceType: ${deviceType}`);
        failedOids.push({ oidKey, error: `Invalid device type: ${deviceType}` });
        results[`${ip}:${oidKey}`] = '';
        continue;
      }

      if (!oids[mappedDeviceType][category]) {
        logger.error(`Invalid category: ${category} for deviceType: ${deviceType}`);
        failedOids.push({ oidKey, error: `Invalid category: ${category}` });
        results[`${ip}:${oidKey}`] = '';
        continue;
      }

      const oidsData = oids[mappedDeviceType][category];
      if (!oidsData[oidKey]) {
        // logger.warn(`Invalid oidKey: ${oidKey} for deviceType: ${deviceType}, category: ${category}`);
        failedOids.push({ oidKey, error: `Invalid OID key: ${oidKey}` });
        results[`${ip}:${oidKey}`] = '';
        continue;
      }

      const oid = oidsData[oidKey];
      const session = createSnmpSession(ip, community);

      session.on('error', (error) => {
        logger.error(`SNMP session error for ${ip}: ${error.message}`);
        failedOids.push({ oidKey, error: error.message });
        results[`${ip}:${oidKey}`] = '';
      });

      try {
        const varbinds = await new Promise((resolve, reject) => {
          session.get([oid], (error, varbinds) => {
            if (error) {
              reject(error);
            } else {
              resolve(varbinds);
            }
          });
        });

        const value = processVarbindValue(varbinds[0], oidKey);
        results[`${ip}:${oidKey}`] = value;
        // console.log(`SNMP GET successful for ${ip}, ${oidKey} (${deviceType}, ${category}): ${value}`);
      } catch (error) {
        logger.error(`SNMP GET error for ${ip}, ${oidKey} (${deviceType}, ${category}): ${error.message}`);
        failedOids.push({ oidKey, error: error.message });
        results[`${ip}:${oidKey}`] = '';
      }

      session.close();
    }

    if (failedOids.length > 0) {
      // logger.warn(`Failed to fetch ${failedOids.length} OIDs: ${JSON.stringify(failedOids)}`);
    }

    res.json({ results, failedOids });
  });  




  // In-memory queue and batch insert worker
  
  const trapQueue = [];
  const BATCH_SIZE = 100;
  const BATCH_INTERVAL_MS = 200;

  function enqueueTrap(ip, varbinds, category, table, timestamp) {  
    trapQueue.push({ ip, varbinds, category, table, timestamp });
  }

  // async function handleTrapInsert({ ip, varbinds, category, table, timestamp }) {
  //   try {
  //     const { oid, value } = varbinds[0];
  //     if (!value) return;

  //     const parts = value.split('_');
  //     if (parts.length < 2) return;

  //     const AlarmID = parts.slice(0, -1).join('_');
  //     const Status = parts[parts.length - 1];
  //     const device = deviceCache.get(ip);

  //     const deviceName = device?.name ?? 'Unknown';
  //     const deviceType = device?.device_type ?? 'Unknown';
  //     const stationId = device?.station_primary_id ?? 'N/A';

  //     // ✅ Insert all available fields from cache
  //     await pool.query(
  //       `INSERT INTO ${table} 
  //         ("name", "type", "station_primary_id", "AlarmID", "Status", "FirstReportTime", "IPAddress")
  //        VALUES ($1, $2, $3, $4, $5, $6, $7)`,
  //       [deviceName, deviceType, stationId, AlarmID, Status, timestamp, ip]
  //     );
      
  //     // ✅ Construct the alarm object for socket emission
  //     const newAlarm = {
  //       id: `${category}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,

  //       node_name: deviceName,
  //       type: deviceType,
  //       station_id: stationId,
  //       alarm_id: AlarmID,
  //       status: Status,
  //       timestamp,
  //       ip_address: ip,
  //     };

  //     // if (Status.toLowerCase() === 'down' && (category === 'rasta' || category === 'optical')) {
  //     //   activeAlarm = true;
  //     //   io.emit('alarmFlag', { active: activeAlarm });
  //     // }
  //     // Emit logic
  //           if (category === 'io') {
  //             // Skip string parsing if not needed
  //             const thirdOctet = Number(ip.split('.', 3)[2]); // stops after 3 splits
  //             if (thirdOctet < 128) {
  //               io.emit('newAlarm', { category, alarm: newAlarm });
  //             }
  //           } else {
  //             io.emit('newAlarm', { category, alarm: newAlarm });
  //           }

  //     //  logger.debug(`Trap inserted into ${table}: AlarmID=${AlarmID}, Status=${Status}, IP=${ip}, Time=${timestamp}`);

  //   } catch (err) {
  //     logger.error(`Error in handleTrapInsert (Postgres): ${err.message}`);
  //   }
  // }


    // setInterval(async () => {
    //   if (trapQueue.length === 0) return;
    //   const batch = trapQueue.splice(0, BATCH_SIZE);
    //   for (const trap of batch) {
    //     await handleTrapInsert(trap);
    //   }
    // }, BATCH_INTERVAL_MS);

  // async function handleTrapInsert({ ip, varbinds, category, table, timestamp }) {
  //   try {
  //     const { value } = varbinds[0];
  //     if (!value) return;

  //     const parts = value.split('_');
  //     if (parts.length < 2) return;

  //     const AlarmID = parts.slice(0, -1).join('_');
  //     const AlarmStatus = parts[parts.length - 1];

  //     const device = deviceCache.get(ip);

  //     const SourceName = device?.name ?? 'Unknown';
  //     const DeviceType = device?.device_type ?? 'Unknown';
  //     const Location = device?.location ?? 'Unknown';
  //     const Stn_Location_to = device?.connected_to ?? 'Unknown';

  //     await pool.query(
  //       `INSERT INTO alarm_tb
  //         (
  //           "SourceName",
  //           "DeviceType",
  //           "AlarmID",
  //           "AlarmStatus",
  //           "Location",
  //           "Stn_Location_to",
  //           "IPAddress",
  //           "FirstReportTime"
  //         )
  //        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
  //       [
  //         SourceName,
  //         DeviceType,
  //         AlarmID,
  //         AlarmStatus,
  //         Location,
  //         Stn_Location_to,
  //         ip,
  //         timestamp
  //       ]
  //     );

  //     // 🔔 Socket payload (same structure as API)
  //     const newAlarm = {
  //       node_name: SourceName,
  //       model: DeviceType,
  //       port: AlarmID,
  //       port_status: AlarmStatus,
  //       connected_to: Stn_Location_to,
  //       nw_ring: Location,
  //       ip_address: ip,
  //       alarm_generated_time: timestamp,
  //     };

  //     // IO category filter
  //     if (category === 'io') {
  //       const thirdOctet = Number(ip.split('.', 3)[2]);
  //       if (thirdOctet < 128) {
  //         io.emit('newAlarm', { category, alarm: newAlarm });
  //       }
  //     } else {
  //       io.emit('newAlarm', { category, alarm: newAlarm });
  //     }

  //   } catch (err) {
  //     logger.error(`Error in handleTrapInsert (alarm_tb): ${err.message}`);
  //   }
  // }



  // async function handleTrapInsert({
  //   ip,
  //   portStatus,          // 1 = UP, 0 = DOWN
  //   portNumber,
  //   nodeName,
  //   location,
  //   stnInput,
  //   stnOutput,
  //   deviceType,
  //   timestamp
  // })

//this only for 5022 
  async function handleTrapInsert1({ ip, varbinds, category, table, timestamp }){
    const client = await pool.connect();

    try {
      const { oid, value } = varbinds[0];
  if (value === undefined || value === null) return;

  // Split OID
  const oidParts = oid.split('.');

  // Port number is the second last value before ".0"
  const portIndex = oidParts.length - 2;
  const portNumber = oidParts[portIndex]; // "1", "2", "3", "4"

  const AlarmID = `port${portNumber}`;
  const Status = value; // Integer: 0 or 1

  const device = deviceCache.get(ip);
  console.log("device",device);
  const deviceName = device?.name ?? 'Unknown';
  const nodeName = deviceName;
  const deviceType = device?.device_type ?? 'Unknown';
  const location = device?.location ?? 'N/A';
  const stnInput = 'input1';
  const stnOutput = 'stnOutput1';

  const now = timestamp || new Date();

  // Status mapping
  const portStatusText = Status === 1 ? 'UP' : 'DOWN';
  const alarmLevel = Status === 0 ? 'Critical' : 'Alive';

      console.log("varbinds",varbinds);

      // 1️⃣ Get last OPEN alarm
      const { rows } = await client.query(
        `SELECT *
        FROM alarm_tb
        WHERE "SourceName" = $1
          AND "AlarmID" = $2
          AND "AlarmStatus" = 'OPEN'
        ORDER BY "FirstReportTime" DESC
        LIMIT 1`,
        [nodeName, AlarmID]
      );

      const lastAlarm = rows[0];


      // 2️⃣ NO previous alarm → INSERT new
      if (!lastAlarm) {
        await client.query(
          `INSERT INTO alarm_tb
          ("AlarmID","AlarmLevel","AlarmName","FirstReportTime","LastReportTime",
          "SourceName","Location","Stn_Location_from","Stn_Location_to",
          "IPAddress","DeviceType","AlarmStatus","OperationStatus","time_duration")
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'OPEN','OPEN',0)`,
          [
            AlarmID,
            alarmLevel,
            portStatusText,
            now,
            now,
            nodeName,
            location,
            stnInput,
            stnOutput,
            ip,
            deviceType
          ]
        );

        if (portStatusText === 'DOWN') soundBeep();
        return;
      }
      
      // 3️⃣ SAME STATUS → DO NOTHING
      if (lastAlarm.AlarmName === portStatusText) {
        return;
      }

      // 4️⃣ STATUS CHANGED → CLOSE OLD + INSERT NEW
      const startTime = new Date(lastAlarm.FirstReportTime);
      const endTime = new Date(now);
      const durationSeconds = Math.floor((endTime - startTime) / 1000);

      // CLOSE old alarm
      await client.query(
        `UPDATE alarm_tb
        SET "AlarmStatus"='CLOSE',
            "LastReportTime"=$1,
            "time_duration"=$2
        WHERE "SourceName"=$3 and "AlarmID"=$4`,
        [now, durationSeconds, lastAlarm.SourceName,lastAlarm.AlarmID]
      );
      //console.log("lastAlarm.SNo",lastAlarm.SNo);
      //console.log("durationSeconds",durationSeconds);
      // INSERT new alarm
      await client.query(
        `INSERT INTO alarm_tb
        ("AlarmID","AlarmLevel","AlarmName","FirstReportTime","LastReportTime",
        "SourceName","Location","Stn_Location_from","Stn_Location_to",
        "IPAddress","DeviceType","AlarmStatus","OperationStatus","time_duration")
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'OPEN','OPEN',0)`,
        [
          AlarmID,
          alarmLevel,
          portStatusText,
          now,
          now,
          nodeName,
          location,
          stnInput,
          stnOutput,
          ip,
          deviceType
        ]
      );

      if (portStatusText === 'DOWN') soundBeep();

    } catch (err) {
      logger.error(`Alarm insert/update failed: ${err.message}`);
    } finally {
      client.release();
    }
  }


  // async function handleTrapInsert({ ip, varbinds, category, table, timestamp }){
  //   const client = await pool.connect();

  //   try {
  //     const { oid, value } = varbinds[0];
  //    if (value === undefined || value === null) return;

  //   // Split OID
  //   const oidParts = oid.split('.');

  //   // Port number is the second last value before ".0"
  //   const portIndex = oidParts.length - 2;
  //   const portNumber = oidParts[portIndex]; // "1", "2", "3", "4"

  //   const AlarmID = `port${portNumber}`;
  //   const Status = value; // Integer: 0 or 1

  //   const device = deviceCache.get(ip);
  //   const deviceName = device?.name ?? 'Unknown';
  //   const nodeName = deviceName;
  //   const deviceType = device?.device_type ?? 'Unknown';
  //   const location = device?.location ?? 'N/A';
  //   const stnInput = 'input1';
  //   const stnOutput = 'stnOutput1';

  //   const now = timestamp || new Date();
  //  console.log("Status.....",Status);
  //   // Status mapping
  //   // const portStatusText = Status === 1 ? 'UP' : 'DOWN';
  //   // const alarmLevel = Status === 0 ? 'Critical' : 'Alive';
  //    const portStatusText =  Status === 1 ? 'UP' : 'DOWN';
  //   const alarmLevel = "na" ;//Status === 0 ? 'Critical' : 'Alive';

  //     // 2️⃣ NO previous alarm → INSERT new
  //     //if (!lastAlarm) {
  //       await client.query(
  //         `INSERT INTO alarm_tb
  //         ("AlarmID","AlarmLevel","AlarmName","FirstReportTime","LastReportTime",
  //         "SourceName","Location","Stn_Location_from","Stn_Location_to",
  //         "IPAddress","DeviceType","AlarmStatus","OperationStatus","time_duration")
  //         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'OPEN','OPEN',0)`,
  //         [
  //           AlarmID,
  //           alarmLevel,
  //           portStatusText,
  //           now,
  //           now,
  //           nodeName,
  //           location,
  //           stnInput,
  //           stnOutput,
  //           ip,
  //           deviceType
  //         ]
  //       );

  //     //console.log("newAlarm..........1111111111");
  //     const newAlarm = {
  //       id: `${category}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,

  //       node_name: deviceName,
  //       model: deviceType,
  //       port: AlarmID,
  //       alarm_id: AlarmID,
  //       port_status: portStatusText,
  //       nw_ring:'N/A',
  //       alarm_generated_time: timestamp,
  //       ip_address: ip,
  //     };

  //     io.emit('newAlarm', { category, alarm: newAlarm });

  //     if (portStatusText === 'DOWN') soundBeep();

  //   } catch (err) {
  //     logger.error(`Alarm insert/update failed: ${err.message}`);
  //   } finally {
  //     client.release();
  //   }
  // }

  async function handleTrapInsert({ ip, varbinds, category, table, timestamp }) {
  const client = await pool.connect();

  try {
    const { oid, value } = varbinds[0];

    if (value === undefined || value === null) return;

    // -----------------------------
    // Port Number from OID
    // Example:
    // 1.3.6.1.2.1.48.0.42
    // -----------------------------
    const oidParts = oid.split(".");
    const portNumber = oidParts[oidParts.length - 1];

    // -----------------------------
    // Parse Trap Value
    // Example:
    // Opt1B_Up
    // Eth_P2_Link_Up
    // -----------------------------
    const parts = String(value).split("_");

    if (parts.length < 2) return;

    const Status = parts.pop(); // Up / Down
    const rawAlarmID = parts.join("_");

    // -----------------------------
    // Convert Trap Name -> AlarmID
    // -----------------------------
    let AlarmID = rawAlarmID;

    // Ethernet Ports
    const ethMatch = rawAlarmID.match(/^Eth_P(\d+)_Link$/i);
    if (ethMatch) {
      AlarmID = `Port${ethMatch[1]}`;
    }

    const e1Match = rawAlarmID.match(/^E1_P(\d+)_Link$/i);
    if (e1Match) {
      AlarmID = `Port${e1Match[1]}`; // or E1Port1, E1Port2...
    }


    // Optical Ports
    const opticalMap = {
      Opt1A: "Port1A",
      Opt1B: "Port1B",
      Opt2A: "Port2A",
      Opt2B: "Port2B",
      Opt3A: "Port3A",
      Opt3B: "Port3B",
      Opt4A: "Port4A",
      Opt4B: "Port4B",
    };

    if (opticalMap[rawAlarmID]) {
      AlarmID = opticalMap[rawAlarmID];
    }

    // console.log("Raw Alarm :", rawAlarmID);
    // console.log("AlarmID   :", AlarmID);
    // console.log("Status    :", Status);
    // console.log("Port No   :", portNumber);
    // console.log("category   :", category);
    // -----------------------------
    // Device Details
    // -----------------------------
    const device = deviceCache.get(ip);
    // Ethernet link changes for these models are alarmed by the SNMP poller
    // from eth_link transitions. Ignore matching traps to avoid duplicate rows.
    if (
      category === 'Ethernet' &&
      ['5022', '5040', '5080'].includes(String(device?.device_model || ''))
    ) return;
  //  console.log("device",device); 

    const deviceName = device?.name ?? "Unknown";
    const deviceType = device?.device_model ?? "Unknown";
    const location = device?.location ?? "N/A";

    const now = timestamp || new Date();

    // -----------------------------
    // Status Mapping
    // -----------------------------
    let portStatusText;

    switch (Status.toLowerCase()) {
      case "up":
        portStatusText = "UP";
        break;

      case "down":
        portStatusText = "DOWN";
        break;

      default:
        portStatusText = Status.toUpperCase();
    }

    // -----------------------------
    // Insert Alarm
    // -----------------------------
    await client.query(
      `UPDATE unified_alarm_tb
       SET "AlarmStatus" = 'CLOSED',
           "LastReportTime" = $1,
           "time_duration" = GREATEST(0, EXTRACT(EPOCH FROM ($1::timestamp - "FirstReportTime")))::TEXT
       WHERE "SourceName" = $2 AND "AlarmID" = $3 AND "AlarmStatus" = 'OPEN'`,
      [now, deviceName, AlarmID]
    );
    await client.query(
      `INSERT INTO unified_alarm_tb
      (
        "AlarmID", "AlarmLevel", "Status", "FirstReportTime", "LastReportTime", "SourceName", "Category",
        "Location", "Stn_Location_from", "Stn_Location_to", "IPAddress", "DeviceType", "AlarmStatus", "time_duration"
      )
      VALUES ($1,$2,$3,$4,$4,$5,$6,$7,'N/A','N/A',$8,$9,'OPEN','0')`,
      [
        AlarmID,
        portStatusText === 'DOWN' ? 'Critical' : 'Info',
        portStatusText,
        now,
        deviceName,
        category || 'Ethernet',
        location,
        ip,
        deviceType,
      ]
    );

    // -----------------------------
    // Send to Frontend
    // -----------------------------
    const newAlarm = {
      id: `${category}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,

      node_name: deviceName,
      model: deviceType,
      port: AlarmID,
      alarm_id: AlarmID,
      port_number: portNumber,
      port_status: portStatusText,
      location,
      category: category,
      nw_ring: "N/A",
      alarm_generated_time: now,
      ip_address: ip,
    };

    io.emit("newAlarm", {
      category,
      alarm: newAlarm,
    });

    // -----------------------------
    // Beep only for DOWN
    // -----------------------------
    if (portStatusText === "DOWN") {
      soundBeep();
    }

  } catch (err) {
    logger.error(`Alarm insert/update failed: ${err.message}`);
  } finally {
    client.release();
  }
}


  async function handleTrapInsert_test({ ip, varbinds, category, table, timestamp }){
    const client = await pool.connect();

    try {
      const { oid, value } = varbinds[0];
     if (value === undefined || value === null) return;

    // Split OID
    const oidParts = oid.split('.');

    // Port number is the second last value before ".0"
    const portIndex = oidParts.length - 2;
    const portNumber = oidParts[portIndex]; // "1", "2", "3", "4"

    const parts = value.split('_');
      if (parts.length < 2) return;

    const AlarmID = parts.slice(0, -1).join('_');
    const Status = parts[parts.length - 1];

console.log("AlarmID.",AlarmID);
console.log("Status.",Status);

   // const AlarmID = `port${portNumber}`;
   // const Status = value; // Integer: 0 or 1

    const device = deviceCache.get(ip);
    const deviceName = device?.name ?? 'Unknown';
    const nodeName = deviceName;
    const deviceType = device?.device_type ?? 'Unknown';
    const location = device?.location ?? 'N/A';
    const stnInput = 'input1';
    const stnOutput = 'stnOutput1';

    const now = timestamp || new Date();
   console.log("Status.....",Status);
    // Status mapping
    // const portStatusText = Status === 1 ? 'UP' : 'DOWN';
    // const alarmLevel = Status === 0 ? 'Critical' : 'Alive';
     const portStatusText =  Status === 1 ? 'UP' : 'DOWN';
   // const alarmLevel = "na" ;//Status === 0 ? 'Critical' : 'Alive';

      // 2️⃣ NO previous alarm → INSERT new

        await client.query(
          `INSERT INTO unified_alarm_tb
          ("AlarmID","AlarmLevel","Status","FirstReportTime","LastReportTime","SourceName","Category","Location","Stn_Location_from","Stn_Location_to","IPAddress","DeviceType","AlarmStatus","time_duration")
          VALUES ($1,'Info',$2,$3,$3,$4,$5,$6,'N/A','N/A',$7,$8,'OPEN','0')`,
          [
            AlarmID,
            portStatusText,
            now,
            nodeName,
            category || 'Ethernet',
            location,
            ip,
            deviceType,
          ]
        );

      //console.log("newAlarm..........1111111111");
      const newAlarm = {
        id: `${category}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,

        node_name: deviceName,
        model: deviceType,
        port: AlarmID,
        alarm_id: AlarmID,
        port_status: portStatusText,
        nw_ring:'N/A',
        alarm_generated_time: timestamp,
        ip_address: ip,
      };

      io.emit('newAlarm', { category, alarm: newAlarm });

      if (portStatusText === 'DOWN') soundBeep();

    } catch (err) {
      logger.error(`Alarm insert/update failed: ${err.message}`);
    } finally {
      client.release();
    }
  }



  setInterval(async () => {
    if (trapQueue.length === 0) return;
    const batch = trapQueue.splice(0, BATCH_SIZE);

    await Promise.all(batch.map(trap => handleTrapInsert(trap).catch(err => {
      logger.error(`Trap insert error: ${err.message}`);
    })));
  }, BATCH_INTERVAL_MS);


    const startTrapListener = () => {
      const options = { port: 162, disableAuthorization: true };
      const oidsData = require('./oids.js').Lan_5022 ; //field_unit;
      const oidsData2 = require('./oids.js').Tansy_Lite ; //field_unit;
    

    snmp.createReceiver(options, (error, msg) => {
      if (error) {
        logger.error("Trap error:", error);
        return;
      }

      try {
        const rinfo = msg.rinfo;
        const ip = rinfo.address;
        const pdu = msg.pdu;
        const processedVarbinds = [];

        // console.log(`\n🔔 SNMP Trap received from ${ip} at ${new Date().toLocaleString()}`);
        // console.log("PDU Type:", pdu.type);
        // console.log("Varbind Count:", pdu.varbinds?.length || 0);

        if (pdu.varbinds && Array.isArray(pdu.varbinds) && pdu.varbinds.length > 0) {
          const lastVarbind = pdu.varbinds[pdu.varbinds.length - 1];
          const oid = lastVarbind.oid;
          const type = snmp.ObjectType[lastVarbind.type];
          const value =
            lastVarbind.type === snmp.ObjectType.OctetString
              ? lastVarbind.value.toString("utf8")
              : lastVarbind.value;

          processedVarbinds.push({ oid, type, value });
          // console.log("📦 Varbind Data:", { oid, type, value });

          const timestamp = getIstTimestamp();
          let category = null;
          let table = null;
          
          table = 'unified_alarm_tb';

        //console.log("📦 Varbind Data....:", {ip, oid, type, value });

        if (Object.values(oidsData.Ethernet_traps || {}).includes(oid)) {
           //  console.log("📦 Varbind Data....:", {ip, oid, type, value });
             category = 'Ethernet';
          }
          else if ( Object.values(oidsData2.E1_traps || {}).includes(oid))
          {
             //console.log("📦 Varbind Data....1:", {ip, oid, type, value });
             category = "E1";          
          }
          else if ( Object.values(oidsData2.Optical_traps || {}).includes(oid))
          {
            // console.log("📦 Varbind Data....2:", {ip, oid, type, value });
             category = "Optical";           
          }
          else if ( Object.values(oidsData2.Ethernet_traps || {}).includes(oid))
          {
            // console.log("📦 Varbind Data....3:", {ip, oid, type, value });
            category = "Ethernet";
          }
  
          if (category) enqueueTrap(ip, processedVarbinds, category, table, timestamp);

          // if (
          //   Object.values(oidsData.rastaTrap || {}).includes(oid) ||
          //   Object.values(oidsData1.rastaTrap || {}).includes(oid)
          // ) {
          //   category = "rasta";
          //   table = "rasta_alarm_tb";
          // } else if (
          //   Object.values(oidsData.io_traps || {}).includes(oid) ||
          //   Object.values(oidsData1.io_traps || {}).includes(oid)
          // ) {
          //   category = "io";
          //   table = "alarm_tb";
          // } else if (
          //   Object.values(oidsData.optical_traps || {}).includes(oid) ||
          //   Object.values(oidsData1.optical_traps || {}).includes(oid)
          // ) {
          //   category = "optical";
          //   table = "optical_alarm_tb";
          // } else if (
          //   Object.values(oidsData.slot_status_traps || {}).includes(oid) ||
          //   Object.values(oidsData1.slot_status_traps || {}).includes(oid)
          // ) {
          //   category = "slotstatus";
          //   table = "slotstatus_tb";
          // } else if (
          //   Object.values(oidsData.forcepickupTrap || {}).includes(oid) ||
          //   Object.values(oidsData1.forcepickupTrap || {}).includes(oid)
          // ) {
          //   category = "forcepickup";
          //   table = "forcepickup_alarm_tb";
          // }

          // if (category && table) {
          //   // console.log(`✅ Categorized as "${category}", inserting into table "${table}"`);
          //   enqueueTrap(ip, processedVarbinds, category, table, timestamp);
          // } else {
          //   // console.log("⚠️ Unknown or Unmapped Trap OID:", oid);
          // }
        } else {
          // console.log("⚠️ No varbinds found in this trap.");
        }
      } catch (err) {
        logger.error("Error parsing trap:", err.message);
        // console.log("❌ Trap parsing error:", err);
      }
    });
  };

  const POLL_INTERVAL_MS = 10000;
  const POLL_CONCURRENCY = 50;
  const DEFAULT_COMMUNITY = 'public';
  let pollRunning = false;
  let pollTimer = null;
  const lastPortStatuses = new Map();

  function snmpGet(session, oidList) {
    return new Promise((resolve, reject) => {
      session.get(oidList, (error, varbinds) => (error ? reject(error) : resolve(varbinds)));
    });
  }

  function getPortStatusSnapshot() {
    const byNode = new Map();
    for (const [key, status] of lastPortStatuses) {
      const separator = key.indexOf(':');
      const nodeId = key.slice(0, separator);
      const portKey = key.slice(separator + 1);
      if (!byNode.has(nodeId)) byNode.set(nodeId, {});
      byNode.get(nodeId)[portKey] = status;
    }
    return [...byNode.entries()].map(([nodeId, portStatus]) => ({ nodeId, portStatus }));
  }

  io.on('connection', (socket) => {
    socket.on('requestPortStatusSnapshot', async () => {
      try {
        socket.emit('portStatusSnapshot', { devices: getPortStatusSnapshot() });
      } catch (err) {
        logger.error(`Could not load port status snapshot: ${err.message}`);
        socket.emit('portStatusError', { message: 'Could not load port status snapshot' });
      }
    });
  });

  async function pollDevice(device) {
    const mappedType = deviceTypeMap[String(device.device_model || '')];
    const deviceOids = require('./oids.js')[mappedType]?.eth_link;
    if (!deviceOids || !device.ip_address) return [];

    const oidToKey = new Map(Object.entries(deviceOids).map(([key, oid]) => [oid, key]));
    const session = createSnmpSession(device.ip_address, device.community || DEFAULT_COMMUNITY);
    session.on('error', (err) => logger.error(`SNMP session error for ${device.ip_address}: ${err.message}`));
    try {
      const varbinds = await snmpGet(session, [...oidToKey.keys()]);
      const statuses = [];
      for (const vb of varbinds || []) {
        const portKey = oidToKey.get(vb.oid);
        if (!portKey || snmp.isVarbindError(vb)) continue;
        const rawValue = Buffer.isBuffer(vb.value) ? vb.value.toString('utf8') : String(vb.value);
        const numericValue = Number(rawValue.trim());
        if (!Number.isFinite(numericValue)) continue;
        statuses.push({ node_id: device.id, port_key: portKey, status: numericValue === 1 ? 'up' : 'down' });
      }
      return statuses;
    } catch (err) {
      // logger.error(`Port status poll failed for ${device.name} (${device.ip_address}): ${err.message}`);
      return [];
    } finally {
      session.close();
    }
  }

  async function saveChangedPortStatuses(statuses) {
    const changes = statuses.filter(({ node_id, port_key, status }) =>
      lastPortStatuses.get(`${node_id}:${port_key}`) !== status
    );
    if (changes.length === 0) return;

    const client = await pool.connect();
    let insertedAlarmRows = [];
    try {
      await client.query('BEGIN');
      await client.query(`
        UPDATE unified_alarm_tb AS alarm
        SET "AlarmStatus" = 'CLOSED',
            "LastReportTime" = CURRENT_TIMESTAMP,
            "time_duration" = CASE
              WHEN alarm."Status" = 'DOWN' THEN GREATEST(0, EXTRACT(EPOCH FROM (
                CURRENT_TIMESTAMP - COALESCE(alarm."LastReportTime", alarm."FirstReportTime")
              )))::TEXT
              ELSE alarm."time_duration"
            END
        FROM jsonb_to_recordset($1::jsonb) AS incoming(node_id INTEGER, port_key TEXT, status TEXT)
        JOIN hierarchical_items AS device ON device.id = incoming.node_id
        WHERE alarm."SourceName" = device.name
          AND alarm."AlarmID" = 'Port' || substring(incoming.port_key FROM '[0-9]+$')
          AND alarm."AlarmStatus" = 'OPEN'
      `, [JSON.stringify(changes)]);
      const alarmResult = await client.query(`
        INSERT INTO unified_alarm_tb
        (
          "AlarmID", "AlarmLevel", "Status", "FirstReportTime", "LastReportTime", "SourceName", "Category",
          "Location", "Stn_Location_from", "Stn_Location_to", "IPAddress", "DeviceType", "AlarmStatus", "time_duration"
        )
        SELECT
          'Port' || substring(incoming.port_key FROM '[0-9]+$'),
          CASE WHEN incoming.status = 'down' THEN 'Critical' ELSE 'Info' END,
          upper(incoming.status),
          CASE
            WHEN incoming.status = 'up' AND previous_down."id" IS NULL
              THEN TIMESTAMP '0001-01-01 00:00:00'
            ELSE CURRENT_TIMESTAMP
          END,
          CASE
            WHEN incoming.status = 'up' AND previous_down."id" IS NULL
              THEN CURRENT_TIMESTAMP
            ELSE NULL
          END,
          device.name,
          'Ethernet',
          COALESCE(device.division_name, 'N/A'),
          'N/A',
          'N/A',
          COALESCE(device.ip_address, 'Unknown'),
          COALESCE(device.device_model, 'Unknown'),
          'OPEN',
          CASE
            WHEN incoming.status = 'up' AND previous_down."id" IS NOT NULL
              THEN previous_down."time_duration"
            ELSE 'N/A'
          END
        FROM jsonb_to_recordset($1::jsonb) AS incoming(node_id INTEGER, port_key TEXT, status TEXT)
        JOIN hierarchical_items AS device ON device.id = incoming.node_id
        LEFT JOIN LATERAL (
          SELECT prior."id", prior."time_duration"
          FROM unified_alarm_tb AS prior
          WHERE prior."SourceName" = device.name
            AND prior."AlarmID" = 'Port' || substring(incoming.port_key FROM '[0-9]+$')
            AND prior."Status" = 'DOWN'
            AND prior."AlarmStatus" = 'CLOSED'
          ORDER BY prior."LastReportTime" DESC NULLS LAST, prior."id" DESC
          LIMIT 1
        ) AS previous_down ON TRUE
        RETURNING "id", "SourceName", "AlarmID", "Status",
          CASE
            WHEN "FirstReportTime" = TIMESTAMP '0001-01-01 00:00:00' THEN NULL
            ELSE to_char("FirstReportTime", 'YYYY-MM-DD HH24:MI:SS')
          END AS "FirstReportTime",
          to_char("LastReportTime", 'YYYY-MM-DD HH24:MI:SS') AS "LastReportTime",
          "time_duration", "IPAddress", "DeviceType"
      `, [JSON.stringify(changes)]);
      insertedAlarmRows = alarmResult.rows;
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    const changedByNode = new Map();
    for (const change of changes) {
      lastPortStatuses.set(`${change.node_id}:${change.port_key}`, change.status);
      const nodeId = String(change.node_id);
      if (!changedByNode.has(nodeId)) changedByNode.set(nodeId, {});
      changedByNode.get(nodeId)[change.port_key] = change.status;
    }
    for (const [nodeId, portStatus] of changedByNode) {
      io.emit('portStatusUpdate', { nodeId, portStatus });
    }
    for (const alarm of insertedAlarmRows) {
      const portNumber = Number(String(alarm.AlarmID).match(/\d+$/)?.[0]) || null;
      io.emit('newAlarm', {
        category: 'Ethernet',
        alarm: {
          id: alarm.id,
          node_name: alarm.SourceName,
          model: alarm.DeviceType,
          port: alarm.AlarmID,
          alarm_id: alarm.AlarmID,
          port_number: portNumber,
          port_status: alarm.Status,
          category: 'Ethernet',
          alarm_generated_time: alarm.FirstReportTime,
          alarm_closed_time: alarm.LastReportTime,
          alarm_duration_time: alarm.time_duration,
          ip_address: alarm.IPAddress,
        },
      });
    }
  }

  async function pollAllDevices() {
    if (pollRunning) return;
    pollRunning = true;
    try {
      const { rows: devices } = await pool.query(`
        SELECT id, name, ip_address, community, device_model
        FROM hierarchical_items
        WHERE type = 'device' AND ip_address IS NOT NULL
          AND device_model IN ('5022', '5040', '5080')
        ORDER BY id
      `);
      const statuses = [];
      for (let i = 0; i < devices.length; i += POLL_CONCURRENCY) {
        const batch = await Promise.all(devices.slice(i, i + POLL_CONCURRENCY).map(pollDevice));
        statuses.push(...batch.flat());
      }
      await saveChangedPortStatuses(statuses);
    } catch (err) {
      logger.error(`Device port status polling error: ${err.message}`);
    } finally {
      pollRunning = false;
    }
  }

  async function startDevicePolling() {
    if (pollTimer) return pollTimer;
    const { rows } = await pool.query(`
      SELECT device.id AS node_id, alarm."AlarmID", alarm."Status"
      FROM unified_alarm_tb AS alarm
      JOIN hierarchical_items AS device ON device.name = alarm."SourceName"
      WHERE device.type = 'device'
        AND alarm."AlarmID" ~* '^Port[0-9]+$'
        AND alarm."Status" IN ('UP', 'DOWN')
        AND alarm."AlarmStatus" = 'OPEN'
      ORDER BY alarm."FirstReportTime" ASC, alarm."id" ASC
    `);
    for (const row of rows) {
      const portNumber = String(row.AlarmID).match(/\d+$/)?.[0];
      // pollDevice uses the eth_link object keys (eth_link1, eth_link2, ...)
      // as port_key, so startup must seed the Map with the exact same key.
      if (portNumber) lastPortStatuses.set(`${row.node_id}:eth_link${portNumber}`, row.Status.toLowerCase());
    }
    await pollAllDevices();
    pollTimer = setInterval(pollAllDevices, POLL_INTERVAL_MS);
    return pollTimer;
  }

  return { router, startTrapListener, startDevicePolling };
};
