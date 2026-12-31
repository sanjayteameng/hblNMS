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

    if (!value) return;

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
    const parts = value.split("_");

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
      `INSERT INTO unified_alarm_tb
      (
        "Name",
        "AlarmID",
        "Status",
        "FirstReportTime",
        "IPAddress",
        "Category",
        "DeviceType",
        "archived_at"
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        deviceName,
        AlarmID,
        portStatusText,
        now,
        ip,
        category,
        deviceType,
        timestamp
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
          ("Name","AlarmID","Status","FirstReportTime","IPAddress","DeviceType","archived_at")
          VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [
            nodeName,
            AlarmID,
            portStatusText,
            now,
            ip,
            deviceType,
            timestamp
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
          
          category = "ethernet_status";
          table = "alarm_tb";

        //console.log("📦 Varbind Data....:", {ip, oid, type, value });

        if (Object.values(oidsData.Ethernet_traps || {}).includes(oid)) {
           //  console.log("📦 Varbind Data....:", {ip, oid, type, value });
             enqueueTrap(ip, processedVarbinds, category, table, timestamp);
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
  
          enqueueTrap(ip, processedVarbinds, category, table, timestamp);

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

  return { router, startTrapListener };


  
  // Paste inside the same module/function as startTrapListener, because it uses
  // snmp, logger, dbAllAsync, createSnmpSession, deviceTypeMap, deviceCache,
  // getIstTimestamp and handleTrapInsert1 from that scope.

  const POLL_INTERVAL_MS = 10000;
  const POLL_CONCURRENCY = 10;                 // devices polled at the same time
  const POLL_CATEGORIES = ['Ethernet_traps'];  // keys in oids.js that hold port status OIDs
  const DEFAULT_COMMUNITY = 'public';          // used if the table has no community column

  let pollRunning = false;

  function snmpGet(session, oidList) {
    return new Promise((resolve, reject) => {
      session.get(oidList, (error, varbinds) => (error ? reject(error) : resolve(varbinds)));
    });
  }

  async function pollDevice(device) {
    const { name, ip, device_type, device_model } = device;
    if (!ip) return;

    const oids = require('./oids.js');
    const mappedType = deviceTypeMap[device_model] || deviceTypeMap[device_type];
    if (!mappedType || !oids[mappedType]) {
      logger.error(`Poll skipped for ${name} (${ip}): no OIDs for ${device_type}/${device_model}`);
      return;
    }

    // handleTrapInsert1 reads the device details from deviceCache
    deviceCache.set(ip, { ...deviceCache.get(ip), name, device_type, device_model });

    const session = createSnmpSession(ip, device.community || DEFAULT_COMMUNITY);
    session.on('error', (err) => logger.error(`SNMP session error for ${ip}: ${err.message}`));

    try {
      for (const category of POLL_CATEGORIES) {
        const oidList = Object.values(oids[mappedType][category] || {});
        if (oidList.length === 0) continue;

        const varbinds = await snmpGet(session, oidList);

        // One call per OID, because handleTrapInsert1 only reads varbinds[0]
        for (const vb of varbinds) {
          if (snmp.isVarbindError(vb)) {
            logger.error(`Poll ${ip}: ${snmp.varbindError(vb)}`);
            continue;
          }
          const value = Number(Buffer.isBuffer(vb.value) ? vb.value.toString('utf8') : vb.value);
          if (Number.isNaN(value)) continue;

          await handleTrapInsert1({
            ip,
            varbinds: [{ oid: vb.oid, type: snmp.ObjectType[vb.type], value }],
            category,
            table: 'alarm_tb',
            timestamp: getIstTimestamp(),
          });
        }
      }
    } catch (err) {
      logger.error(`Poll failed for ${name} (${ip}): ${err.message}`);
    } finally {
      session.close();
    }
  }


  async function pollAllDevices() {
    if (pollRunning) return; // previous cycle is still busy, so skip this one
    pollRunning = true;
    try {
      const devices = await dbAllAsync(
        'SELECT * FROM hierarchical_items WHERE type = ?',
        ['device']
      );
      for (let i = 0; i < devices.length; i += POLL_CONCURRENCY) {
        await Promise.all(devices.slice(i, i + POLL_CONCURRENCY).map(pollDevice));
      }
    } catch (err) {
      logger.error(`Device polling error: ${err.message}`);
    } finally {
      pollRunning = false;
    }
  }

  function startDevicePolling() {
    pollAllDevices(); // first run immediately
    return setInterval(pollAllDevices, POLL_INTERVAL_MS);
  }
};
