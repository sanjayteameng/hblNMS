const express = require("express");
const router = express.Router();
const jwt = require("jsonwebtoken");
const moment = require("moment-timezone");
const bcrypt = require("bcryptjs");
const logger = require('./logger'); // Import Winston logger
const { Pool } = require('pg'); // PostgreSQL client
const { logUserActivity } = require("./logActivity");
const ExcelJS = require('exceljs');
const { PassThrough } = require('stream');

const fs = require('fs').promises; // For reading logo file
const path = require('path');
module.exports = (pool, io, authenticateToken, authorizePrivilege, restrictToAdmin) => {
  const { } = require('./snmp')(pool, io, logUserActivity, authorizePrivilege); // Pass pool instead of db
  const getIstTimestamp = () => moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss");

  // Database query wrappers for PostgreSQL
  const dbRunAsync = async (query, params) => {
    const result = await pool.query(query, params);
    return { rowCount: result.rowCount };
  };

  const dbGetAsync = async (query, params) => {
    const result = await pool.query(query, params);
    return result.rows[0] || null;
  };

  const dbAllAsync = async (query, params) => {
    const result = await pool.query(query, params);
    return result.rows;
  };

  // Transaction wrapper
  const withTransaction = async (callback) => {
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

  function generateIpAddresses(station_primary_id) {
    try {
      const id = parseInt(station_primary_id);
      const maxId = 254 * 128; // 32512
      if (isNaN(id) || id < 1 || id > maxId) {
        throw new Error(`Station Primary ID must be between 1 and ${maxId}`);
      }
      if (id === 255) {
        throw new Error("Station Primary ID 255 is not allowed.");
      }

      const primaryBase = '192.168.1.0';
      const secondaryBase = '192.168.128.0';

      let ipPartsPrimary = primaryBase.split('.');
      let ipPartsSecondary = secondaryBase.split('.');

      let thirdOctetIncrement = 0;
      let fourthOctet = id;

      if (id > 254) {
        const hex = id.toString(16).toUpperCase().padStart(4, '0');
        thirdOctetIncrement = parseInt(hex.slice(0, 2), 16);
        fourthOctet = parseInt(hex.slice(2, 4), 16);

        if (fourthOctet === 0 || fourthOctet === 255) {
          throw new Error("Station Primary ID generates an IP address ending in 0 or 255, which is not allowed.");
        }
      }

      ipPartsPrimary[2] = (parseInt(ipPartsPrimary[2]) + thirdOctetIncrement).toString();
      ipPartsPrimary[3] = fourthOctet.toString();
      ipPartsSecondary[2] = (parseInt(ipPartsSecondary[2]) + thirdOctetIncrement).toString();
      ipPartsSecondary[3] = fourthOctet.toString();

      const primary_ip = ipPartsPrimary.join('.');
      const secondary_ip = ipPartsSecondary.join('.');

      const isValidIP = (ip) => {
        return (
          /^(\d{1,3}\.){3}\d{1,3}$/.test(ip) &&
          ip.split(".").every((num) => parseInt(num) <= 255)
        );
      };

      if (!isValidIP(primary_ip) || !isValidIP(secondary_ip)) {
        throw new Error("Station Primary ID generates an invalid IP address.");
      }

      return { primary_ip, secondary_ip };
    } catch (error) {
      return { primary_ip: null, secondary_ip: null };
    }
  }


  router.get("/api/hierarchical-data", authenticateToken, async (req, res) => {
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    try {
      const query = "SELECT * FROM hierarchical_items WHERE type = $1";
      const rows = await dbAllAsync(query, ["device"]);
      res.json(rows);
    } catch (err) {
      logger.error(`Error fetching devices: ${err.message}`);
      res.status(500).json({ error: "Failed to fetch devices" });
    }
  });

  router.post("/api/hierarchical-data", authenticateToken, authorizePrivilege("HP"), async (req, res) => {
    //console.log(req.body);
    const {
      name,
      type,
      parent_id,
      description,
      ip_address,
      x_coordinate,
      y_coordinate,
      community,
      device_type,
      device_model,
      division_name,     
    } = req.body;

 console.log("hi.....................");
    console.log(req.body);

    if (!name || !type || !device_type) {
      return res.status(400).json({ error: "Name, type, and device_type are required" });
    }

    try {
      await withTransaction(async (client) => {
   
        const existingIp = await dbGetAsync(
            "SELECT id FROM hierarchical_items WHERE ip_address = $1 ",
            [ip_address]
          );
          if (existingIp) {
            throw new Error("IP already exists");
          }


        const existing = await dbGetAsync(
          "SELECT id, name, ip_address FROM hierarchical_items WHERE (name = $1 AND type = 'device') OR (ip_address = $2 AND ip_address IS NOT NULL) ",
          [name, ip_address]
        );

        if (existing) {
          if (existing.name === name) {
            throw new Error("A node with this name already exists");
          }
          if (existing.ip_address === ip_address) {
            throw new Error("A node with this IP address already exists");
          }
          // if (existing.station_primary_id === station_primary_id) {
          //   throw new Error("A node with this Station Primary ID already exists");
          // }
        }

        const insertQuery = `
          INSERT INTO hierarchical_items
          (name, type, parent_id, description, ip_address, x_coordinate, y_coordinate, community, device_type, device_model, division_name )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11 )
          RETURNING *
        `;
        const values = [
          name,
          type,
          parent_id || null,
          description || null,
          ip_address || null,
          x_coordinate || 0,
          y_coordinate || 0,
          community,
          device_type,
          device_model,
          division_name || null,
         
        ];

//         console.log(device_model);
//          console.log("hi.....................");
//         console.log(ip_address);

        const newNode = (await client.query(insertQuery, values)).rows[0];
 
        console.log(newNode);

       // ===== SEED connecting_tb (add this) =====
if (newNode.name && newNode.ip_address) {
  const exists = await client.query(
    `SELECT id FROM connecting_tb WHERE "Name" = $1 LIMIT 1`,
    [newNode.name]
  );
  if (exists.rowCount === 0) {
    await client.query(
      `INSERT INTO connecting_tb (
         "Name", "IpAddress",
         port1_device, port2_device, port3_device, port4_device,
         port5_device, port6_device, port7_device, port8_device,
         port1_no, port2_no, port3_no, port4_no,
         port5_no, port6_no, port7_no, port8_no
       ) VALUES (
         $1, $2,
         NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL,
         NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL
       )`,
      [newNode.name, newNode.ip_address]
    );
  }
}
// ===== end seed =====

        // const ioCount = device_type === "FNMUX FIELD UNIT" ? 64 : device_type === "FNMUX CENTRAL UNIT" ? 256 : 0;
        // if (ioCount > 0 && station_primary_id) {
        //   const insertAspectQuery = `
        //     INSERT INTO config_mapping_io_aspect_name
        //     ("Station_name", "Station_id", type, io_number, input_value, output_value)
        //     VALUES ($1, $2, $3, $4, $5, $6)
        //   `;
        //   const aspectPromises = [];
        //   for (let i = 1; i <= ioCount; i++) {
        //     aspectPromises.push(
        //       client.query(insertAspectQuery, [
        //         name,
        //         station_primary_id,
        //         station_mode,
        //         i,
        //         null,
        //         null,
        //       ])
        //     );
        //   }
        //   await Promise.all(aspectPromises);
        // }



        io.emit("nodeCreated", newNode);

  
// ===== Activity Log =====
await new Promise((resolve, reject) => {
  logUserActivity(pool)((req) => ({
    action: "CREATE_NODE",
    details: JSON.stringify({
      id: newNode.id,
      name: newNode.name,
      type: newNode.type,
      parent_id: newNode.parent_id,
      ip_address: newNode.ip_address,
      device_type: newNode.device_type,
      device_model: newNode.device_model,
      division_name: newNode.division_name,
      community: newNode.community,
      x_coordinate: newNode.x_coordinate,
      y_coordinate: newNode.y_coordinate,
      ipAddress: req.ip || req.connection?.remoteAddress,
      user_id: req.user?.id || req.user?.userId,
      username: req.user?.username,
    }),
  }))(req, res, (err) => {
    if (err) {
      logger.error(`Logging failed for CREATE_NODE: ${err.message}`);
      reject(err);
    } else {
      resolve();
    }
  });
});
     
        res.status(201).json(newNode);
      });
    } catch (err) {
      logger.error(`Error creating node or rasta: ${err.message}`);
      res.status(500).json({ error: "Failed to create node or rasta connections", details: err.message });
    }
  });

  router.get("/api/all-hierarchical-data", authenticateToken, async (req, res) => {
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    try {
      const rows = await dbAllAsync("SELECT * FROM hierarchical_items", []);
      res.json(rows);
    } catch (err) {
      logger.error(`Error fetching hierarchical data: ${err.message}`);
      res.status(500).json({ error: "Failed to fetch data" });
    }
  });

  router.patch("/api/hierarchical-data/:nodeId", authenticateToken, authorizePrivilege("HP"), async (req, res) => {
    const nodeId = parseInt(req.params.nodeId, 10);

 //console.log("nodeId..",nodeId);
    const {
      name,
     // type,
    //  parent_id,
     // description,
      //ip_address,
      station_ip,
      x_coordinate,
      y_coordinate,
      community,
      device_type,
      //device_type,
      model,
      division_name,
      // station_primary_id,
      // station_mode,
      // no_of_client_stations,
      // server_type,
      // standby_ip,
      // standby_id,
      // mapped,
      // mapped_to_node_id,
      // mapped_to_standby_id,
    } = req.body;

 console.log("1.............");
 console.log(req.body);
  console.log("2.............");

    let client;
    try {
      client = await pool.connect();
  
   // try {

       
      const currentNode = await dbGetAsync(
        "SELECT id, name, type, ip_address FROM hierarchical_items WHERE id = $1",
        [nodeId]
      );

      if (!currentNode) {
        logger.error(`PATCH failed: Node ID ${nodeId} not found`);
        return res.status(404).json({ error: "Node not found" });
      }


      const originalName = currentNode.name;
      const originalIpAddress = currentNode.ip_address;
     // const originalStationPrimaryId = currentNode.station_primary_id;
      const isDevice = currentNode.type === "device";
//      console.log("5.............");
//  console.log(originalName);
//  console.log(originalIpAddress);

//   console.log(nodeId);
//  console.log(name);

//   console.log(type);
//  console.log(ip_address);



      // if (name || ip_address) {
      //   const existing = await dbGetAsync(
      //     `SELECT id, name, ip_address
      //     FROM hierarchical_items
      //     WHERE (
      //       (name = $1 AND type = $2) OR
      //       (ip_address = $3 AND ip_address IS NOT NULL)
      //     )
      //     AND id != $4`,
      //     [
      //       name || originalName,
      //       type || currentNode.type,
      //       ip_address || originalIpAddress,
      //       nodeId
      //     ]
      //   );


      //   if (existing) {
      //     if (existing.name === name) {
      //       logger.error(`PATCH failed: Duplicate name ${name}`);
      //       return res.status(409).json({ message: "A node with this name already exists" });
      //     }

      //     if (existing.ip_address === ip_address) {
      //       logger.error(`PATCH failed: Duplicate ip_address ${ip_address}`);
      //       return res.status(409).json({ message: "A node with this IP address already exists" });
      //     }
      //   }
      // }


console.log(station_ip);
 console.log(x_coordinate);
 console.log(y_coordinate);
console.log(community);
console.log(model);
console.log(division_name);

console.log(originalName);
console.log(originalIpAddress);


      //   await client.query(
      // division_name,
      //         "UPDATE hierarchical_items SET ip_address = $1, x_coordinate = $2,  y_coordinate= $3,  community= $4, device_model= $5, division_name= $6, WHERE node_name = $7 AND ip_address = $8",
      //         [ip_address, x_coordinate, y_coordinate, community, model, division_name, originalName, originalIpAddress]
      //       );

//  await withTransaction(async (client) => {
        if(x_coordinate == undefined || y_coordinate == undefined)
        {

          await client.query(
          `UPDATE hierarchical_items
          SET ip_address = $1,     
          community = $2,
          device_model = $3,
          device_type = $4,
          division_name = $5,
          name = $6
          WHERE name = $7
          AND ip_address = $8`,
          [
          station_ip,  
          community,
          model,
          device_type,
          division_name,
          name,
          originalName,
          originalIpAddress
          ]
          );

        }
        else 
        {

           await client.query(
          `UPDATE hierarchical_items
          SET x_coordinate = $1,     
          y_coordinate = $2
          WHERE name = $3
          AND ip_address = $4`,
          [
          x_coordinate,  
          y_coordinate,          
          originalName,
          originalIpAddress
          ]
          );

        }
//  });


      // const updateFields = [];
      // const values = [];
      // let paramIndex = 1;

      // if (name !== undefined) {
      //   updateFields.push(`name = $${paramIndex++}`);
      //   values.push(name);
      // }
      // if (type !== undefined) {
      //   updateFields.push(`type = $${paramIndex++}`);
      //   values.push(type);
      // }
      
      // if (description !== undefined) {
      //   updateFields.push(`description = $${paramIndex++}`);
      //   values.push(description);
      // }
      // if (ip_address !== undefined) {
      //   updateFields.push(`ip_address = $${paramIndex++}`);
      //   values.push(ip_address);
      // }
      // if (x_coordinate !== undefined) {
      //   updateFields.push(`x_coordinate = $${paramIndex++}`);
      //   values.push(x_coordinate);
      // }
      // if (y_coordinate !== undefined) {
      //   updateFields.push(`y_coordinate = $${paramIndex++}`);
      //   values.push(y_coordinate);
      // }
      // if (community !== undefined) {
      //   updateFields.push(`community = $${paramIndex++}`);
      //   values.push(community);
      // }
      // if (device_type !== undefined) {
      //   updateFields.push(`device_type = $${paramIndex++}`);
      //   values.push(device_type);
      // }
      // if (device_model !== undefined) {
      //   updateFields.push(`device_model = $${paramIndex++}`);
      //   values.push(device_model);
      // }
      // if (division_name !== undefined) {
      //   updateFields.push(`division_name = $${paramIndex++}`);
      //   values.push(division_name);
      // }

      // if (updateFields.length === 0) {
      //   logger.warn(`PATCH warning: No fields to update for node ID ${nodeId}`);
      //   return res.status(400).json({ error: "No fields to update" });
      // }

      // const istTimestamp = getIstTimestamp();
      // updateFields.push(`updated_at = $${paramIndex++}`);
      // values.push(istTimestamp);
      // values.push(nodeId);
      // await withTransaction(async (client) => {
      //   const query = `UPDATE hierarchical_items SET ${updateFields.join(", ")} WHERE id = $${paramIndex}`;
      //   const result = await client.query(query, values);

      //   if (result.rowCount === 0) {
      //     logger.warn(`PATCH warning: No rows updated for node ID ${nodeId}. Current values may match request.`);
      //     const unchangedNode = await dbGetAsync("SELECT * FROM hierarchical_items WHERE id = $1", [nodeId]);
      //     return res.status(200).json({
      //       message: `Node ID ${nodeId} unchanged (no update needed)`,
      //       node: unchangedNode,
      //     });
      //   }

      //   if (isDevice) {
      //     if (ip_address !== undefined && ip_address !== originalIpAddress && originalIpAddress !== null) {
      //       await client.query(
      //         "UPDATE alarm_tb SET ip_address = $1 WHERE node_name = $2 AND ip_address = $3",
      //         [ip_address, originalName, originalIpAddress]
      //       );
      //     }

      //     if (name !== undefined && name !== originalName) {
      //       await client.query(
      //         "UPDATE alarm_tb SET node_name = $1 WHERE node_name = $2",
      //         [name, originalName]
      //       );
      //     }

         
      //   }

      //   const updatedNodeResult = await client.query("SELECT * FROM hierarchical_items WHERE id = $1", [nodeId]);
      //   const updatedNode = updatedNodeResult.rows[0];
        
      //   // Log the activitysssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssss
      //   // Detect if only x/y coordinates were updated — no other changes
      //     const onlyXYUpdated =
      //       Object.keys(req.body).every((key) =>
      //         ["x_coordinate", "y_coordinate"].includes(key)
      //       ) &&
      //       (req.body.x_coordinate !== undefined || req.body.y_coordinate !== undefined);

      //     // Skip logging if only coordinates changed
      //     if (!onlyXYUpdated) {
      //       await logUserActivity(pool)((req) => ({
      //         action: "UPDATE_NODE",
      //         details: {
      //           nodeId,
      //           originalName,
      //           ipAddress: req.ip || req.connection.remoteAddress,
      //           user_id: req.user?.id,
      //           username: req.user?.username,
      //           timestamp: istTimestamp,
      //         },
      //       }))(req, null, (err) => {
      //         if (err) {
      //           logger.error(`Logging failed for UPDATE_NODE on node ${nodeId}: ${err.message}`);
      //         }
      //       });
      //     }


      const updatedNodeResult = await client.query("SELECT * FROM hierarchical_items WHERE id = $1", [nodeId]);
      const updatedNode = updatedNodeResult.rows[0];
      io.emit("nodeUpdated", updatedNode);
      await new Promise((resolve, reject) => {
  logUserActivity(pool)((req) => ({
    action: "UPDATE_NODE",
    details: JSON.stringify({
      node_id: nodeId,
      original_name: originalName,
      original_ip: originalIpAddress,
      updated_name: updatedNode.name,
      updated_ip: updatedNode.ip_address,
      device_type: updatedNode.device_type,
      device_model: updatedNode.device_model,
      division_name: updatedNode.division_name,
      community: updatedNode.community,
      x_coordinate: updatedNode.x_coordinate,
      y_coordinate: updatedNode.y_coordinate,
      ipAddress: req.ip || req.connection?.remoteAddress,
      user_id: req.user?.id || req.user?.userId,
      username: req.user?.username,
    }),
  }))(req, res, (err) => {
    if (err) {
      logger.error(`Logging failed for UPDATE_NODE: ${err.message}`);
      reject(err);
    } else {
      resolve();
    }
  });
});
      res.status(200).json({
          message: `Node ID ${nodeId} updated successfully`,
          node: updatedNode,
        });

      //   io.emit("nodeUpdated", updatedNode);
      //   res.status(200).json({
      //     message: `Node ID ${nodeId} updated successfully`,
      //     node: updatedNode,
      //   });
      // });
    } catch (err) {
      logger.error(`PATCH error for node ID ${nodeId}: ${err.message}`);
      res.status(500).json({ error: "Server error while processing request", details: err.message });
    }
    finally {
       client.release();
    }

  });

// PATCH /api/hierarchical-data/:nodeId/port-names
router.patch(
  "/api/hierarchical-data/:nodeId/port-names",
  authenticateToken,
  authorizePrivilege("HP"),
  async (req, res) => {
    const nodeId = parseInt(req.params.nodeId, 10);
    const {
      input_name1, input_name2, input_name3, input_name4,
      input_name5, input_name6, input_name7, input_name8,
    } = req.body;

    if (!nodeId || isNaN(nodeId)) {
      return res.status(400).json({ error: "Invalid node ID" });
    }

    let client;
    try {
      client = await pool.connect();

      const current = await client.query(
        `SELECT id, name FROM hierarchical_items WHERE id = $1 AND type = 'device'`,
        [nodeId]
      );
      if (current.rowCount === 0) {
        return res.status(404).json({ error: "Device not found" });
      }

      const result = await client.query(
        `UPDATE hierarchical_items SET
          input_name1 = $1, input_name2 = $2, input_name3 = $3, input_name4 = $4,
          input_name5 = $5, input_name6 = $6, input_name7 = $7, input_name8 = $8,
          updated_at = CURRENT_TIMESTAMP
         WHERE id = $9
         RETURNING *`,
        [
          input_name1 ?? null,
          input_name2 ?? null,
          input_name3 ?? null,
          input_name4 ?? null,
          input_name5 ?? null,
          input_name6 ?? null,
          input_name7 ?? null,
          input_name8 ?? null,
          nodeId,
        ]
      );

      const updatedNode = result.rows[0];
      io.emit("nodeUpdated", updatedNode);

      // optional activity log
      await logUserActivity(pool)((req) => ({
        action: "UPDATE_PORT_NAMES",
        details: JSON.stringify({
          node_id: nodeId,
          node_name: current.rows[0].name,
          input_names: {
            input_name1, input_name2, input_name3, input_name4,
            input_name5, input_name6, input_name7, input_name8,
          },
          username: req.user?.username,
        }),
      }))(req, res, () => {});

      res.status(200).json({
        message: "Port names updated successfully",
        node: updatedNode,
      });
    } catch (err) {
      logger.error(`Error updating port names for node ${nodeId}: ${err.message}`);
      res.status(500).json({ error: "Failed to update port names", details: err.message });
    } finally {
      if (client) client.release();
    }
  }
);

// GET /api/hierarchical-data/:nodeId/port-mapping
// Returns current node outputs + all other devices with their input ports
router.get(
  "/api/hierarchical-data/:nodeId/port-mapping",
  authenticateToken,
  async (req, res) => {
    const nodeId = parseInt(req.params.nodeId, 10);

    if (!nodeId || isNaN(nodeId)) {
      return res.status(400).json({ error: "Invalid node ID" });
    }

    let client;
    try {
      client = await pool.connect();

      // 1. Current node (the one whose Port Mapping window is open)
      const currentResult = await client.query(
        `SELECT
           id, name, type, device_type, device_model,
           output_name1, output_name2, output_name3, output_name4,
           output_name5, output_name6, output_name7, output_name8
         FROM hierarchical_items
         WHERE id = $1 AND type = 'device'`,
        [nodeId]
      );

      if (currentResult.rowCount === 0) {
        return res.status(404).json({ error: "Device not found" });
      }

      const currentNode = currentResult.rows[0];

      // 2. All other devices (for Select Node dropdown)
      const remoteResult = await client.query(
        `SELECT
           id, name, device_type, device_model,
           input_name1, input_name2, input_name3, input_name4,
           input_name5, input_name6, input_name7, input_name8
         FROM hierarchical_items
         WHERE type = 'device' AND id != $1
         ORDER BY name`,
        [nodeId]
      );

      const allDevicesResult = await client.query(
  `SELECT id, name,
          output_name1, output_name2, output_name3, output_name4,
          output_name5, output_name6, output_name7, output_name8
   FROM hierarchical_items
   WHERE type = 'device'`
);
const allDevices = allDevicesResult.rows;

// key: "RemoteName||portLabel" → who uses it
const occupied = {};
for (const dev of allDevices) {
  for (let i = 1; i <= 8; i++) {
    const combo = dev[`output_name${i}`];
    if (!combo || String(combo).trim() === "") continue;
    const value = String(combo).trim();
    let matchedName = null;
    let portLabel = null;
    for (const other of allDevices) {
      const prefix = other.name + "-";
      if (value.startsWith(prefix)) {
        if (!matchedName || other.name.length > matchedName.length) {
          matchedName = other.name;
          portLabel = value.slice(prefix.length);
        }
      }
    }
    if (!matchedName || !portLabel) continue;
    occupied[`${matchedName}||${portLabel}`] = {
      nodeId: String(dev.id),
      nodeName: dev.name,
      localPort: i,
    };
  }
}

      // Build ports array from input_name1..8 (only non-empty)
      const remoteNodes = remoteResult.rows.map((row) => {
        const ports = [];
        for (let i = 1; i <= 8; i++) {
          const name = row[`input_name${i}`];
          if (name != null && String(name).trim() !== "") {
          ports.push({
  id: String(i),
  name: String(name).trim(),
  occupiedBy: (() => {
    const key = `${row.name}||${String(name).trim()}`;
    const used = occupied[key];
    if (used && String(used.nodeId) !== String(nodeId)) return used;
    return null;
  })(),
});
          }
        }
        return {
          id: row.id,
          name: row.name,
          device_type: row.device_type,
          device_model: row.device_model,
          ports,
        };
      });

      // 3. Parse existing output_name* → initial mappings for UI
      // Format expected: "NodeName-PortName" (e.g. "5022-hsc-1")
      const outputNames = [
        currentNode.output_name1,
        currentNode.output_name2,
        currentNode.output_name3,
        currentNode.output_name4,
        currentNode.output_name5,
        currentNode.output_name6,
        currentNode.output_name7,
        currentNode.output_name8,
      ];

      const mappings = outputNames.map((combo) => {
        if (!combo || String(combo).trim() === "") {
          return { nodeId: "", portId: "", combination: null };
        }

        const value = String(combo).trim();

        // Find remote node whose name is a prefix of the combination
        // Prefer longest matching name (handles names that might contain '-')
        let matchedNode = null;
        let portName = null;

        for (const node of remoteNodes) {
          const prefix = node.name + "-";
          if (value.startsWith(prefix)) {
            if (!matchedNode || node.name.length > matchedNode.name.length) {
              matchedNode = node;
              portName = value.slice(prefix.length);
            }
          }
        }

        if (!matchedNode || !portName) {
          // Could not parse → leave empty (UI shows nothing selected)
          return { nodeId: "", portId: "", combination: value };
        }

        const matchedPort = matchedNode.ports.find(
          (p) => p.name === portName
        );

        return {
          nodeId: String(matchedNode.id),
          portId: matchedPort ? matchedPort.id : "",
          combination: value,
        };
      });

      res.status(200).json({
        currentNode: {
          id: currentNode.id,
          name: currentNode.name,
          device_type: currentNode.device_type,
          device_model: currentNode.device_model,
          output_name1: currentNode.output_name1,
          output_name2: currentNode.output_name2,
          output_name3: currentNode.output_name3,
          output_name4: currentNode.output_name4,
          output_name5: currentNode.output_name5,
          output_name6: currentNode.output_name6,
          output_name7: currentNode.output_name7,
          output_name8: currentNode.output_name8,
        },
        remoteNodes,
        mappings, // index 0 = PORT 1, etc.
      });
    } catch (err) {
      logger.error(
        `Error fetching port-mapping for node ${nodeId}: ${err.message}`
      );
      res.status(500).json({
        error: "Failed to fetch port mapping data",
        details: err.message,
      });
    } finally {
      if (client) client.release();
    }
  }
);
// PATCH /api/hierarchical-data/:nodeId/port-mapping
// Body: { output_name1 ... output_name8 }  (unchanged – same as frontend)
// Also writes structured mapping into connecting_tb (portN_device / portN_no)
router.patch(
  "/api/hierarchical-data/:nodeId/port-mapping",
  authenticateToken,
  authorizePrivilege("HP"),
  async (req, res) => {
    const nodeId = parseInt(req.params.nodeId, 10);

    if (!nodeId || isNaN(nodeId)) {
      return res.status(400).json({ error: "Invalid node ID" });
    }

    const {
      output_name1 = null,
      output_name2 = null,
      output_name3 = null,
      output_name4 = null,
      output_name5 = null,
      output_name6 = null,
      output_name7 = null,
      output_name8 = null,
    } = req.body;
const force = req.body.force === true || req.body.force === "true";

    const normalize = (v) =>
      v == null || String(v).trim() === "" ? null : String(v).trim();

    const outputValues = [
      normalize(output_name1),
      normalize(output_name2),
      normalize(output_name3),
      normalize(output_name4),
      normalize(output_name5),
      normalize(output_name6),
      normalize(output_name7),
      normalize(output_name8),
    ];

    let client;
    try {
      client = await pool.connect();
      await client.query("BEGIN");

      // A: load name + ip_address (and confirm device)
      const current = await client.query(
        `SELECT id, name, ip_address
         FROM hierarchical_items
         WHERE id = $1 AND type = 'device'`,
        [nodeId]
      );

      if (current.rowCount === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "Device not found" });
      }

      const localName = current.rows[0].name;
      const localIp = current.rows[0].ip_address;

            // ---- conflict check (skip if force) ----
      if (!force) {
        const allDev = await client.query(
          `SELECT id, name,
                  output_name1, output_name2, output_name3, output_name4,
                  output_name5, output_name6, output_name7, output_name8
           FROM hierarchical_items
           WHERE type = 'device'`
        );
        const devices = allDev.rows;

        const occupied = {};
        for (const dev of devices) {
          if (String(dev.id) === String(nodeId)) continue; // ignore current node
          for (let i = 1; i <= 8; i++) {
            const combo = dev[`output_name${i}`];
            if (!combo || !String(combo).trim()) continue;
            const value = String(combo).trim();
            let matchedName = null;
            let portLabel = null;
            for (const other of devices) {
              const prefix = other.name + "-";
              if (value.startsWith(prefix)) {
                if (!matchedName || other.name.length > matchedName.length) {
                  matchedName = other.name;
                  portLabel = value.slice(prefix.length);
                }
              }
            }
            if (matchedName && portLabel) {
              occupied[`${matchedName}||${portLabel}`] = {
                nodeId: String(dev.id),
                nodeName: dev.name,
                localPort: i,
              };
            }
          }
        }

        const conflicts = [];
        for (let i = 0; i < 8; i++) {
          const combo = outputValues[i];
          if (!combo) continue;
          const value = String(combo).trim();
          let matchedName = null;
          let portLabel = null;
          for (const other of devices) {
            const prefix = other.name + "-";
            if (value.startsWith(prefix)) {
              if (!matchedName || other.name.length > matchedName.length) {
                matchedName = other.name;
                portLabel = value.slice(prefix.length);
              }
            }
          }
          if (!matchedName || !portLabel) continue;
          const used = occupied[`${matchedName}||${portLabel}`];
          if (used) {
            conflicts.push({
              localPort: i + 1,
              combination: value,
              usedBy: used,
            });
          }
        }

        if (conflicts.length > 0) {
          await client.query("ROLLBACK");
          return res.status(409).json({
            error: "Some ports are already mapped by other nodes",
            message:
              "This port is already mapped. Click Save again if you want to force map.",
            requiresForce: true,
            conflicts,
          });
        }
      }
      // C: keep existing product behavior – update hierarchical_items.output_name*
      const result = await client.query(
        `UPDATE hierarchical_items SET
           output_name1 = $1,
           output_name2 = $2,
           output_name3 = $3,
           output_name4 = $4,
           output_name5 = $5,
           output_name6 = $6,
           output_name7 = $7,
           output_name8 = $8,
           updated_at = CURRENT_TIMESTAMP
         WHERE id = $9
         RETURNING *`,
        [...outputValues, nodeId]
      );

      const updatedNode = result.rows[0];

      // D: load remote devices (name + input_name1..8) for parsing
      const remoteResult = await client.query(
        `SELECT
           id, name,
           input_name1, input_name2, input_name3, input_name4,
           input_name5, input_name6, input_name7, input_name8
         FROM hierarchical_items
         WHERE type = 'device' AND id != $1`,
        [nodeId]
      );
      const remoteNodes = remoteResult.rows;

      // Parse "RemoteName-PortLabel" → { deviceName, portNo }  (portNo = "1".."8")
      // Same idea as GET: prefer longest matching device name prefix
      const parseCombination = (combo) => {
        if (!combo) return { deviceName: null, portNo: null };

        const value = String(combo).trim();
        let matchedNode = null;
        let portLabel = null;

        for (const node of remoteNodes) {
          const prefix = node.name + "-";
          if (value.startsWith(prefix)) {
            if (!matchedNode || node.name.length > matchedNode.name.length) {
              matchedNode = node;
              portLabel = value.slice(prefix.length);
            }
          }
        }

        if (!matchedNode || portLabel == null || portLabel === "") {
          return { deviceName: null, portNo: null };
        }

        // Match port label against input_name1..8 → port index "1".."8"
        let portNo = null;
        for (let i = 1; i <= 8; i++) {
          const label = matchedNode[`input_name${i}`];
          if (
            label != null &&
            String(label).trim() !== "" &&
            String(label).trim() === portLabel
          ) {
            portNo = String(i);
            break;
          }
        }

        // Fallback: if label is literally "port1" / "1" etc., still try index
        if (!portNo) {
          const m = portLabel.match(/^(?:port)?(\d+)$/i);
          if (m) {
            const n = parseInt(m[1], 10);
            if (n >= 1 && n <= 8) portNo = String(n);
          }
        }

        return {
          deviceName: matchedNode.name,
          portNo,
        };
      };

      // Build port1_device..port8_no from the 8 combinations
      const portDevice = [];
      const portNo = [];
      for (let i = 0; i < 8; i++) {
        const { deviceName, portNo: pNo } = parseCombination(outputValues[i]);
        portDevice.push(deviceName);
        portNo.push(pNo);
      }

      // E: upsert connecting_tb for this local device (keyed by Name)
      // Schema: Name, IpAddress, port1_device..port8_device, port1_no..port8_no
      if (localName) {
        const existing = await client.query(
          `SELECT id FROM connecting_tb WHERE "Name" = $1 LIMIT 1`,
          [localName]
        );

        if (existing.rowCount === 0) {
          // Insert only when we have an IP if IpAddress is NOT NULL; use empty string only if you accept it
          const ipForInsert =
            localIp != null && String(localIp).trim() !== ""
              ? String(localIp).trim()
              : "";

          await client.query(
            `INSERT INTO connecting_tb (
               "Name", "IpAddress",
               port1_device, port2_device, port3_device, port4_device,
               port5_device, port6_device, port7_device, port8_device,
               port1_no, port2_no, port3_no, port4_no,
               port5_no, port6_no, port7_no, port8_no
             ) VALUES (
               $1, $2,
               $3, $4, $5, $6, $7, $8, $9, $10,
               $11, $12, $13, $14, $15, $16, $17, $18
             )`,
            [
              localName,
              ipForInsert,
              ...portDevice,
              ...portNo,
            ]
          );
        } else {
          await client.query(
            `UPDATE connecting_tb SET
               "IpAddress" = COALESCE(NULLIF($1, ''), "IpAddress"),
               port1_device = $2, port2_device = $3, port3_device = $4, port4_device = $5,
               port5_device = $6, port6_device = $7, port7_device = $8, port8_device = $9,
               port1_no = $10, port2_no = $11, port3_no = $12, port4_no = $13,
               port5_no = $14, port6_no = $15, port7_no = $16, port8_no = $17
             WHERE "Name" = $18`,
            [
              localIp != null ? String(localIp).trim() : "",
              ...portDevice,
              ...portNo,
              localName,
            ]
          );
        }
      }

      await client.query("COMMIT");

      // F: same emit + activity log as before
      io.emit("nodeUpdated", updatedNode);

      await logUserActivity(pool)((req) => ({
        action: "UPDATE_PORT_MAPPING",
        details: JSON.stringify({
          node_id: nodeId,
          node_name: localName,
          output_names: {
            output_name1: outputValues[0],
            output_name2: outputValues[1],
            output_name3: outputValues[2],
            output_name4: outputValues[3],
            output_name5: outputValues[4],
            output_name6: outputValues[5],
            output_name7: outputValues[6],
            output_name8: outputValues[7],
          },
          connecting_updated: true,
          username: req.user?.username,
        }),
      }))(req, res, () => {});

      res.status(200).json({
        message: "Port mapping updated successfully",
        node: updatedNode,
      });
    } catch (err) {
      if (client) {
        try {
          await client.query("ROLLBACK");
        } catch (_) {}
      }
      logger.error(
        `Error updating port mapping for node ${nodeId}: ${err.message}`
      );
      res.status(500).json({
        error: "Failed to update port mapping",
        details: err.message,
      });
    } finally {
      if (client) client.release();
    }
  }
);


router.delete(
  "/api/hierarchical-data/:nodeId",
  authenticateToken,
  async (req, res) => {
    const nodeId = req.params.nodeId;

    console.log("Delete request received for nodeId:", nodeId);

    const {
      userId,
      password,
      forceDelete = false,
    } = req.body;

    if (!nodeId) {
      return res.status(400).json({
        error: "Node ID is required for deletion",
      });
    }

    if (!userId || !password) {
      return res.status(400).json({
        error: "User ID and password are required",
      });
    }

    let client;

    try {
      client = await pool.connect();

      // ============================================================
      // START TRANSACTION
      // ============================================================
      await client.query("BEGIN");

      // ============================================================
      // VERIFY USER
      // ============================================================
      const userResult = await client.query(
        `
        SELECT
          "userId",
          password_hash,
          privilege_level
        FROM users
        WHERE "userId" = $1
          AND is_active = TRUE
        `,
        [userId]
      );

      const user = userResult.rows[0];

      if (!user) {
        await client.query("ROLLBACK");

        return res.status(401).json({
          error: "Invalid user ID",
        });
      }

      // Verify logged-in user
      if (
        req.user.userId !== userId &&
        req.user.username !== userId
      ) {
        await client.query("ROLLBACK");

        return res.status(403).json({
          error: "Invalid credentials.",
        });
      }

      // Verify password
      if (!(await bcrypt.compare(password, user.password_hash))) {
        await client.query("ROLLBACK");

        return res.status(401).json({
          error: "Invalid password",
        });
      }

      // Force delete privilege check
      if (
        forceDelete &&
        user.privilege_level === "LP"
      ) {
        await client.query("ROLLBACK");

        return res.status(403).json({
          error: "Force deletion requires higher privileges",
        });
      }

      // ============================================================
      // FETCH NODE DETAILS
      // ============================================================
      const nodeResult = await client.query(
        `
        SELECT
          id,
          name,
          type,
          ip_address
        FROM hierarchical_items
        WHERE id = $1
        `,
        [nodeId]
      );

      const node = nodeResult.rows[0];

      if (!node) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          error: "Node not found",
        });
      }

      const isDevice = node.type === "device";
      const nodeName = node.name;
      const nodeIpAddress = node.ip_address;

      console.log("Node details:", {
        nodeId,
        nodeName,
        nodeIpAddress,
        nodeType: node.type,
      });

      // ============================================================
      // ARCHIVE NODE ALARMS
      // unified_alarm_tb -> unified_alarm_tb_archive
      // ============================================================

      let archivedCount = 0;
      let deletedAlarmCount = 0;

      if (isDevice) {
        const alarmWhereClause = `
          WHERE "SourceName" = $1
        `;

        const alarmParams = [nodeName];

        // ----------------------------------------------------------
        // Count alarms
        // ----------------------------------------------------------
        const countQuery = `
          SELECT COUNT(*) AS count
          FROM unified_alarm_tb
          ${alarmWhereClause}
        `;

        const countResult = await client.query(
          countQuery,
          alarmParams
        );

        const recordsToMove = parseInt(
          countResult.rows[0].count,
          10
        );

        console.log(
          `Alarms found for node ${nodeName}:`,
          recordsToMove
        );

        if (recordsToMove > 0) {
          // --------------------------------------------------------
          // Archive alarms
          // --------------------------------------------------------
          const archiveQuery = `
            INSERT INTO unified_alarm_tb_archive (
              "id",
              "AlarmID",
              "AlarmLevel",
              "Status",
              "Category",
              "FirstReportTime",
              "LastReportTime",
              "SourceName",
              "Location",
              "Stn_Location_from",
              "Stn_Location_to",
              "IPAddress",
              "DeviceType",
              "AlarmStatus",
              "OperationStatus",
              "time_duration",
              archived_at
            )
            SELECT
              "id",
              "AlarmID",
              "AlarmLevel",
              "Status",
              "Category",
              "FirstReportTime",
              "LastReportTime",
              "SourceName",
              "Location",
              "Stn_Location_from",
              "Stn_Location_to",
              "IPAddress",
              "DeviceType",
              "AlarmStatus",
              "OperationStatus",
              "time_duration",
              $2
            FROM unified_alarm_tb
            ${alarmWhereClause}
          `;

          const archiveParams = [
            ...alarmParams,
            new Date().toISOString(),
          ];

          await client.query(
            archiveQuery,
            archiveParams
          );

          archivedCount = recordsToMove;

          console.log(
            `Archived ${archivedCount} alarms for node ${nodeName}`
          );

          // --------------------------------------------------------
          // Delete alarms from active table
          // --------------------------------------------------------
          const deleteAlarmQuery = `
            DELETE FROM unified_alarm_tb
            ${alarmWhereClause}
          `;

          const deleteAlarmResult = await client.query(
            deleteAlarmQuery,
            alarmParams
          );

          deletedAlarmCount =
            deleteAlarmResult.rowCount;

          console.log(
            `Deleted ${deletedAlarmCount} alarms from active table`
          );
        }
      }

      // ============================================================
      // DELETE NODE
      // ============================================================
      const deleteResult = await client.query(
        `
        DELETE FROM hierarchical_items
        WHERE id = $1
        `,
        [nodeId]
      );

      if (deleteResult.rowCount === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          error: "Node not found or already deleted",
        });
      }
      // ===== DELETE connecting_tb row  =====
if (nodeName) {
  await client.query(
    `DELETE FROM connecting_tb WHERE "Name" = $1`,
    [nodeName]
  );
}

      // ============================================================
      // COMMIT TRANSACTION
      // ============================================================
      await client.query("COMMIT");

      console.log(
        `Node ${nodeId} deleted successfully`
      );

      // ============================================================
      // BROADCAST NODE DELETED
      // ============================================================
      io.emit("nodeDeleted", {
        nodeId,
      });

      // ============================================================
      // LOG USER ACTIVITY
      // ============================================================
      await new Promise((resolve, reject) => {
        logUserActivity(pool)((req) => ({
          action: forceDelete
            ? "FORCE_DELETE_NODE"
            : "DELETE_NODE",

          details: JSON.stringify({
            node_id: nodeId,
            node_name: nodeName,
            node_type: node.type,
            ip_address: nodeIpAddress || null,

            archived_alarm_count: archivedCount,
            deleted_alarm_count: deletedAlarmCount,

            deleted_by: req.user?.username,
            force_delete: forceDelete,

            ipAddress:
              req.ip ||
              req.connection?.remoteAddress,

            user_id:
              req.user?.id ||
              req.user?.userId,

            username: req.user?.username,
          }),
        }))(req, res, (err) => {
          if (err) {
            logger.error(
              `Logging failed for DELETE_NODE: ${err.message}`
            );

            reject(err);
          } else {
            resolve();
          }
        });
      });

      // ============================================================
      // BROADCAST UPDATED ALARMS
      // ============================================================
      // await Promise.all([
      //   broadcastAlarms("optical"),
      //   broadcastAlarms("rasta"),
      //   broadcastAlarms("io"),
      //   broadcastAlarms("slotstatus"),
      //   broadcastAlarms("health"),
      //   broadcastAlarms("forcepickup"),
      // ]);

      // ============================================================
      // SUCCESS RESPONSE
      // ============================================================
      return res.status(200).json({
        message: `Node deleted successfully. ${archivedCount} alarms archived and ${deletedAlarmCount} alarms removed from active alarms.`,

        nodeId,

        archivedAlarmCount: archivedCount,

        deletedAlarmCount: deletedAlarmCount,
      });

    } catch (err) {
      // ============================================================
      // ROLLBACK
      // ============================================================
      if (client) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          logger.error(
            `Rollback failed: ${rollbackError.message}`
          );
        }
      }

      // Foreign key dependency
      if (err.code === "23503") {
        return res.status(409).json({
          error:
            "Cannot delete node due to dependent records",
        });
      }

      logger.error(
        `Error deleting node: ${err.message}`
      );

      return res.status(500).json({
        error:
          "Server error while processing deletion",
        details: err.message,
      });

    } finally {
      if (client) {
        client.release();
      }
    }
  }
);


  router.get("/api/locations", authenticateToken, async (req, res) => {
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    try {
      const rows = await dbAllAsync(
        "SELECT id, name FROM hierarchical_items WHERE type = $1",
        ["location"]
      );
      res.json(rows);
    } catch (err) {
      logger.error(`Error fetching locations: ${err.message}`);
      res.status(500).json({ error: "Failed to fetch locations" });
    }
  });

  router.post("/api/locations", authenticateToken, authorizePrivilege("HP"), async (req, res) => {
    const { name, type, parent_id } = req.body;

    if (!name || !type) {
      return res.status(400).json({ error: "Name and type are required" });
    }

    if (type !== 'location') {
      return res.status(400).json({ error: "Type must be 'location'" });
    }

    try {
      await withTransaction(async (client) => {
        const existing = await dbGetAsync(
          "SELECT id, name FROM hierarchical_items WHERE name = $1 AND type IN ('location') AND parent_id = $2",
          [name, parent_id || null]
        );

        if (existing) {
          throw new Error(`A ${type} with this name already exists under the same parent`);
        }

        const insertQuery = `
          INSERT INTO hierarchical_items (name, type, parent_id)
          VALUES ($1, $2, $3)
          RETURNING *
        `;
        const values = [name, type, parent_id || null];

        const newLocation = (await client.query(insertQuery, values)).rows[0];

        // Log the activity
        await logUserActivity(pool)((req) => ({
          action: "CREATE_LOCATION",
          details: {
            name,
            type,
            parent_id: parent_id || null,
            ipAddress: req.ip || req.connection.remoteAddress,
            user_id: req.user?.id,
            username: req.user?.username,
            timestamp: getIstTimestamp(),
          },
        }))(req, null, (err) => {
          if (err) {
            logger.error(`Logging failed for CREATE_LOCATION: ${err.message}`);
          }
      });

        io.emit("nodeCreated", newLocation);
        res.status(201).json(newLocation);
      });
    } catch (err) {
      logger.error(`Error creating location: ${err.message}`);
      res.status(500).json({ error: "Failed to create location", details: err.message });
    }
  });

  router.get("/api/alarm-log", authenticateToken, async (req, res) => {
  const { startDate, endDate, node_name, device_model, alarmType, timeAggregation } = req.query;

  // Values that exist in the Category column
  const allowedTypes = ["Optical", "Ethernet", "E1"];

  if (!alarmType || !allowedTypes.includes(alarmType)) {
    return res.status(400).json({
      error: `Invalid or missing alarmType. Allowed: ${allowedTypes.join(", ")}`,
    });
  }

  const validAggregations = ["daily", "weekly", "monthly", "custom"];
  if (!timeAggregation || !validAggregations.includes(timeAggregation)) {
    return res.status(400).json({ error: "Invalid or missing timeAggregation parameter" });
  }

  if (!startDate || !endDate) {
    return res.status(400).json({ error: "startDate and endDate are required" });
  }

  const diffDays = (new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24);
  if (timeAggregation === "custom" && diffDays > 31) {
    return res.status(400).json({ error: "Custom date range cannot exceed 31 days" });
  }

  let client;
  let query; // declare outside so we can log it on error

  try {
    client = await pool.connect();

    // FirstReportTime is already timestamp → no cast needed
    let groupByClause = "";
    if (timeAggregation === "daily") {
      groupByClause = `TO_CHAR("FirstReportTime", 'HH24:00')`;
    } else if (timeAggregation === "weekly" || timeAggregation === "custom") {
      groupByClause = `TO_CHAR("FirstReportTime", 'YYYY-MM-DD')`;
    } else if (timeAggregation === "monthly") {
      groupByClause = `TO_CHAR("FirstReportTime", 'DD')`;
    }

    const statusUp = ["up"];
    const statusDown = ["down"];

    query = `
      SELECT 
        ${groupByClause} AS time_period,
        SUM(CASE WHEN LOWER(TRIM("Status")) IN (${statusUp.map((_, i) => `$${i + 1}`).join(", ")}) THEN 1 ELSE 0 END) AS up_count,
        SUM(CASE WHEN LOWER(TRIM("Status")) IN (${statusDown.map((_, i) => `$${statusUp.length + i + 1}`).join(", ")}) THEN 1 ELSE 0 END) AS down_count
      FROM unified_alarm_tb
    `;

    const params = [];
    const conditions = [];

    // Filter by Category (this is the correct column)
    conditions.push(`"Category" = $${statusUp.length + statusDown.length + 1}`);
    params.push(alarmType);

    // Date range
    conditions.push(
      `"FirstReportTime" BETWEEN $${statusUp.length + statusDown.length + 2} AND $${statusUp.length + statusDown.length + 3}`
    );
    params.push(startDate, endDate);

    // Optional node filter
    if (node_name && node_name !== "All Nodes") {
      conditions.push(`"IPAddress" = $${statusUp.length + statusDown.length + conditions.length + 1}`);
      params.push(node_name);
    }

    // Optional DeviceType filter
    if (device_model && device_model !== "All") {
      conditions.push(`"DeviceType" = $${statusUp.length + statusDown.length + conditions.length + 1}`);
      params.push(device_model);
    }

    if (conditions.length > 0) {
      query += " WHERE " + conditions.join(" AND ");
    }

    query += ` GROUP BY ${groupByClause} ORDER BY MIN("FirstReportTime") ASC`;

    // Prepend status values for the placeholders
    const statusParams = [...statusUp, ...statusDown];
    params.unshift(...statusParams);

    const result = await client.query(query, params);
    const rows = result.rows;

    // ---------- Format response (same shape as before) ----------
    let labels = [];
    let upData = [];
    let downData = [];

    if (timeAggregation === "daily") {
      labels = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, "0")}:00`);
      const dataMap = {};
      rows.forEach((row) => {
        dataMap[row.time_period] = {
          up: parseInt(row.up_count, 10) || 0,
          down: parseInt(row.down_count, 10) || 0,
        };
      });
      labels.forEach((label) => {
        const data = dataMap[label] || { up: 0, down: 0 };
        upData.push(data.up);
        downData.push(data.down);
      });
    } else if (timeAggregation === "weekly" || timeAggregation === "custom") {
      labels = rows.map((row) => row.time_period);
      upData = rows.map((row) => parseInt(row.up_count, 10) || 0);
      downData = rows.map((row) => parseInt(row.down_count, 10) || 0);
    } else if (timeAggregation === "monthly") {
      labels = Array.from({ length: 31 }, (_, i) => `${i + 1}`);
      const dataMap = {};
      rows.forEach((row) => {
        dataMap[row.time_period] = {
          up: parseInt(row.up_count, 10) || 0,
          down: parseInt(row.down_count, 10) || 0,
        };
      });
      labels.forEach((label) => {
        const data = dataMap[label] || { up: 0, down: 0 };
        upData.push(data.up);
        downData.push(data.down);
      });
    }

    res.json({
      labels,
      datasets: [
        {
          label: "Up Alarms",
          data: upData,
          backgroundColor: "#5CB338",
          hoverBackgroundColor: "#3E8E41",
          borderWidth: 1,
          borderColor: "#fff",
        },
        {
          label: "Down Alarms",
          data: downData,
          backgroundColor: "#E52020",
          hoverBackgroundColor: "#B91C1C",
          borderWidth: 1,
          borderColor: "#fff",
        },
      ],
    });
  } catch (err) {
    console.error("=== FULL ERROR ===");
    console.error(err);
    console.error("Message:", err.message);
    if (query) console.error("Query that failed:", query);

    logger.error(`Error fetching aggregated alarms from unified_alarm_tb: ${err.message}`);
    res.status(500).json({
      error: "Failed to fetch aggregated alarms from unified_alarm_tb",
      details: err.message,
    });
  } finally {
    if (client) client.release();
  }
});

  
  // router.get("/api/alarm-log", authenticateToken, async (req, res) => {
  //   const { status, startDate, endDate, node_name, device_model, alarmType, timeAggregation } = req.query;

  //   // Map alarmType to the corresponding table
  //   const tableMap = {
  //     optical: 'optical_alarm_tb',
  //     rasta: 'rasta_alarm_tb',
  //     io: 'alarm_tb',
  //     slot: 'slotstatus_tb',
  //     icmp: 'status_tb',
  //     forcepickup: 'forcepickup_alarm_tb',

  //   };
    

  //   // Validate alarmType
  //   if (!alarmType || !tableMap[alarmType]) {
  //     return res.status(400).json({ error: 'Invalid or missing alarmType parameter' });
  //   }

  //   const table = tableMap[alarmType];

  //   // Validate timeAggregation
  //   const validAggregations = ['daily', 'weekly', 'monthly', 'custom'];
  //   if (!timeAggregation || !validAggregations.includes(timeAggregation)) {
  //     return res.status(400).json({ error: 'Invalid or missing timeAggregation parameter' });
  //   }

  //   // Validate date parameters
  //   if (!startDate || !endDate) {
  //     return res.status(400).json({ error: 'startDate and endDate are required' });
  //   }

  //   // Enforce 31-day limit for custom range
  //   const diffDays = (new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24);
  //   if (timeAggregation === 'custom' && diffDays > 31) {
  //     return res.status(400).json({ error: 'Custom date range cannot exceed 31 days' });
  //   }

  //   let client;
  //   try {
  //     // Connect to PostgreSQL
  //     client = await pool.connect();

  //     // Build the SQL query for aggregated counts
  //     let query;
  //     const params = [];
  //     let groupByClause = '';

  //     // Adjust GROUP BY based on timeAggregation for PostgreSQL
  //     if (timeAggregation === 'daily') {
  //       groupByClause = `TO_CHAR("FirstReportTime", 'HH24:00')`;
  //     } else if (timeAggregation === 'weekly' || timeAggregation === 'custom') {
  //       groupByClause = `TO_CHAR("FirstReportTime", 'YYYY-MM-DD')`;
  //     } else if (timeAggregation === 'monthly') {
  //       groupByClause = `TO_CHAR("FirstReportTime", 'DD')`;
  //     }

  //     // Handle status values
  //     let statusUp = [];
  //     let statusDown = [];

  //     if (alarmType === 'io') {
  //       statusUp = ['up', 'on'];
  //       statusDown = ['down', 'off'];
  //     } else if (alarmType === 'slot') {
  //       statusUp = ['pass'];
  //       statusDown = ['fail'];
  //     } else if (alarmType === 'icmp') {
  //       statusUp = ['alive'];
  //       statusDown = ['unreachable'];
  //     } else if (alarmType === 'forcepickup') {
  //       statusUp = ['on'];
  //       statusDown = ['off'];
  //     } else {
  //       statusUp = ['up'];
  //       statusDown = ['down'];
  //     }

  //     // Build the query with PostgreSQL placeholders
  //     query = `
  //       SELECT 
  //         ${groupByClause} AS time_period,
  //         SUM(CASE WHEN LOWER(TRIM("Status")) IN (${statusUp.map((_, i) => `$${i + 1}`).join(', ')}) THEN 1 ELSE 0 END) AS up_count,
  //         SUM(CASE WHEN LOWER(TRIM("Status")) IN (${statusDown.map((_, i) => `$${statusUp.length + i + 1}`).join(', ')}) THEN 1 ELSE 0 END) AS down_count
  //       FROM ${table}
  //     `;

  //     let conditions = [];
  //     if (startDate && endDate) {
  //       conditions.push(`"FirstReportTime" BETWEEN $${statusUp.length + statusDown.length + 1} AND $${statusUp.length + statusDown.length + 2}`);
  //       params.push(startDate, endDate);
  //     }
  //     if (node_name && node_name !== "All Nodes") {
  //       conditions.push(`"IPAddress" = $${statusUp.length + statusDown.length + conditions.length + 1}`);
  //       params.push(node_name);
  //     }

  //     if (conditions.length > 0) {
  //       query += " WHERE " + conditions.join(" AND ");
  //     }

  //     query += ` GROUP BY ${groupByClause} ORDER BY MIN("FirstReportTime") ASC`;

  //     // Add status values to params
  //     const statusParams = [...statusUp, ...statusDown];
  //     params.unshift(...statusParams);

  //     // Execute the query
  //     const result = await client.query(query, params);
  //     const rows = result.rows;

  //     // Format the response to include labels and counts
  //     let labels = [];
  //     let upData = [];
  //     let downData = [];

  //     if (timeAggregation === 'daily') {
  //       // Generate 24-hour labels
  //       labels = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`);
  //       const dataMap = {};
  //       rows.forEach(row => {
  //         dataMap[row.time_period] = { up: parseInt(row.up_count, 10), down: parseInt(row.down_count, 10) };
  //       });
  //       labels.forEach(label => {
  //         const data = dataMap[label] || { up: 0, down: 0 };
  //         upData.push(data.up);
  //         downData.push(data.down);
  //       });
  //     } else if (timeAggregation === 'weekly' || timeAggregation === 'custom') {
  //       labels = rows.map(row => row.time_period);
  //       upData = rows.map(row => parseInt(row.up_count, 10));
  //       downData = rows.map(row => parseInt(row.down_count, 10));
  //     } else if (timeAggregation === 'monthly') {
  //       // Generate labels for days of the month (1 to 31)
  //       labels = Array.from({ length: 31 }, (_, i) => `${i + 1}`);
  //       const dataMap = {};
  //       rows.forEach(row => {
  //         dataMap[row.time_period] = { up: parseInt(row.up_count, 10), down: parseInt(row.down_count, 10) };
  //       });
  //       labels.forEach(label => {
  //         const data = dataMap[label] || { up: 0, down: 0 };
  //         upData.push(data.up);
  //         downData.push(data.down);
  //       });
  //     }

  //     res.json({
  //       labels,
  //       datasets: [
  //         {
  //           label: 'Up Alarms',
  //           data: upData,
  //           backgroundColor: '#5CB338',
  //           hoverBackgroundColor: '#3E8E41',
  //           borderWidth: 1,
  //           borderColor: '#fff',
  //         },
  //         {
  //           label: 'Down Alarms',
  //           data: downData,
  //           backgroundColor: '#E52020',
  //           hoverBackgroundColor: '#B91C1C',
  //           borderWidth: 1,
  //           borderColor: '#fff',
  //         },
  //       ],
  //     });
  //   } catch (err) {
  //     logger.error(`Error fetching aggregated alarms from ${table}: ${err.message}`);
  //     res.status(500).json({ error: `Failed to fetch aggregated alarms from ${table}` });
  //   } finally {
  //     if (client) client.release();
  //   }
  // });

  router.get("/api/hierarchical-data/:id", authenticateToken, async (req, res) => {  
    const nodeId = req.params.id;
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");   
    try {
      const row = await dbGetAsync("SELECT * FROM hierarchical_items WHERE id = $1", [nodeId]);
      if (!row) {
        return res.status(404).json({ error: `Node with ID ${nodeId} not found` });
      }
      res.json(row);
    } catch (err) {
      logger.error(`Error fetching node with ID ${nodeId}: ${err.message}`);
      res.status(500).json({ error: "Failed to fetch node" });
    }
  });

  router.get("/api/hierarchical-data/check-mapped-clients/:stationPrimaryId", authenticateToken, async (req, res) => {
    const stationPrimaryId = req.params.stationPrimaryId;

    if (!stationPrimaryId) {
      return res.status(400).json({ error: "Station Primary ID is required" });
    }

    try {
      const mappedClients = await dbAllAsync(
        "SELECT id, name FROM hierarchical_items WHERE (mapped_to_node_id = $1 OR mapped_to_standby_id = $2)",
        [stationPrimaryId, stationPrimaryId]
      );

      if (mappedClients.length > 0) {
        const clientNames = mappedClients.map(client => client.name).join(', ');
        return res.status(200).json({
          hasMappedClients: true,
          clientNames,
        });
      }

      return res.status(200).json({
        hasMappedClients: false,
        clientNames: '',
      });
    } catch (err) {
      logger.error(`Error checking mapped clients for stationPrimaryId ${stationPrimaryId}: ${err.message}`);
      return res.status(500).json({ error: "Server error while checking mapped clients", details: err.message });
    }
  });
  
//     router.get('/api/archivednodeNames', authenticateToken, async (req, res) => {
//       try {

//          const query = `
//         SELECT DISTINCT "Name" FROM unified_alarm_tb_archive WHERE "Name" IS NOT NULL
//           ORDER BY "Name"
//         `;
//         console.log("query..", query);
//         const nodeNames = await dbAllAsync(query, []);        
//         res.status(200).json(nodeNames.map(row => row.SourceName));
//  console.log("nodeNames..", nodeNames);
//       } catch (error) {
//         logger.error(`Error fetching node names: ${error.message}`);
//         res.status(500).json({ message: 'Failed to fetch node names' });
//       }
//     });

    router.get('/api/archivednodeNames', authenticateToken, async (req, res) => {
      try {
        const query = `
          SELECT DISTINCT 
            "SourceName",
            "DeviceType" AS device_model
          FROM unified_alarm_tb_archive 
          WHERE "SourceName" IS NOT NULL
          ORDER BY "SourceName"
        `;

        //console.log("query..", query);

        const rows = await dbAllAsync(query, []);

        // Return array of objects so frontend can show model + use it for category dropdown
        const result = rows.map(row => ({
          name: row.SourceName,
          device_model: (row.device_model || '').toString().trim().toLowerCase()
        }));

        console.log("nodeNames..", result);

        res.status(200).json(result);

      } catch (error) {
        logger.error(`Error fetching archived node names: ${error.message}`);
        res.status(500).json({ message: 'Failed to fetch node names' });
      }
    });

    router.get('/api/alarms/ethernet', authenticateToken, async (req, res) => {
    const requestedLimit = Number.parseInt(req.query.limit, 10) || 1000;
    const limit = Math.min(Math.max(requestedLimit, 1), 1000);
    let client;
    try {
      client = await pool.connect();
      const [alarmsResult, countResult] = await Promise.all([
        client.query(`
          SELECT
            alarm."id",
            "SourceName" AS node_name,
            "DeviceType" AS model,
            "AlarmID" AS port,
            "Status" AS port_status,
            CASE
              WHEN peer_device.name IS NULL THEN 'N/A'
              ELSE peer_device.name || CASE
                WHEN NULLIF(port_connection.peer_port, '') IS NULL THEN ''
                ELSE ' — ' || COALESCE(
                  CASE port_connection.peer_port
                    WHEN '1' THEN NULLIF(BTRIM(peer_device.input_name1), '')
                    WHEN '2' THEN NULLIF(BTRIM(peer_device.input_name2), '')
                    WHEN '3' THEN NULLIF(BTRIM(peer_device.input_name3), '')
                    WHEN '4' THEN NULLIF(BTRIM(peer_device.input_name4), '')
                    WHEN '5' THEN NULLIF(BTRIM(peer_device.input_name5), '')
                    WHEN '6' THEN NULLIF(BTRIM(peer_device.input_name6), '')
                    WHEN '7' THEN NULLIF(BTRIM(peer_device.input_name7), '')
                    WHEN '8' THEN NULLIF(BTRIM(peer_device.input_name8), '')
                  END,
                  'Port ' || port_connection.peer_port
                )
              END
            END AS connected_to,
            COALESCE(location.name, 'N/A') AS nw_ring,
            "IPAddress" AS ip_address,
            CASE
              WHEN alarm."Status" = 'UP'
                AND alarm."FirstReportTime" = TIMESTAMP '0001-01-01 00:00:00'
                THEN NULL::text
              WHEN alarm."Status" = 'UP' AND previous_down."LastReportTime" IS NOT NULL
                THEN COALESCE(
                  to_char(previous_up."LastReportTime", 'YYYY-MM-DD HH24:MI:SS'),
                  to_char(previous_down."FirstReportTime", 'YYYY-MM-DD HH24:MI:SS')
                )
              WHEN alarm."Status" = 'DOWN'
                AND alarm."time_duration" = 'N/A'
                AND alarm."LastReportTime" IS NOT NULL
                THEN to_char(alarm."LastReportTime", 'YYYY-MM-DD HH24:MI:SS')
              ELSE to_char(alarm."FirstReportTime", 'YYYY-MM-DD HH24:MI:SS')
            END AS alarm_generated_time,
            CASE
              WHEN alarm."Status" = 'UP'
                AND alarm."FirstReportTime" = TIMESTAMP '0001-01-01 00:00:00'
                THEN to_char(alarm."LastReportTime", 'YYYY-MM-DD HH24:MI:SS')
              WHEN alarm."Status" = 'UP' AND previous_down."LastReportTime" IS NOT NULL
                THEN to_char(previous_down."LastReportTime", 'YYYY-MM-DD HH24:MI:SS')
              ELSE NULL::text
            END AS alarm_closed_time,
            CASE
              WHEN alarm."Status" = 'UP' AND alarm."time_duration" = 'N/A'
                THEN previous_down."time_duration"
              ELSE alarm."time_duration"
            END AS alarm_duration_time
          FROM unified_alarm_tb AS alarm
          LEFT JOIN hierarchical_items AS device
            ON device.name = alarm."SourceName" AND device.type = 'device'
          LEFT JOIN hierarchical_items AS location
            ON location.id = device.parent_id AND location.type = 'location'
          LEFT JOIN LATERAL (
            SELECT connection_row.*
            FROM connecting_tb AS connection_row
            WHERE connection_row."Name" = alarm."SourceName"
            ORDER BY connection_row.id DESC
            LIMIT 1
          ) AS connection ON TRUE
          LEFT JOIN LATERAL (
            SELECT
              CASE substring(alarm."AlarmID" FROM '^Port([1-8])$')
                WHEN '1' THEN connection.port1_device
                WHEN '2' THEN connection.port2_device
                WHEN '3' THEN connection.port3_device
                WHEN '4' THEN connection.port4_device
                WHEN '5' THEN connection.port5_device
                WHEN '6' THEN connection.port6_device
                WHEN '7' THEN connection.port7_device
                WHEN '8' THEN connection.port8_device
              END AS peer_device,
              CASE substring(alarm."AlarmID" FROM '^Port([1-8])$')
                WHEN '1' THEN connection.port1_no
                WHEN '2' THEN connection.port2_no
                WHEN '3' THEN connection.port3_no
                WHEN '4' THEN connection.port4_no
                WHEN '5' THEN connection.port5_no
                WHEN '6' THEN connection.port6_no
                WHEN '7' THEN connection.port7_no
                WHEN '8' THEN connection.port8_no
              END AS peer_port
          ) AS port_connection ON TRUE
          LEFT JOIN hierarchical_items AS peer_device
            ON peer_device.name = port_connection.peer_device AND peer_device.type = 'device'
          LEFT JOIN LATERAL (
            SELECT prior."FirstReportTime", prior."LastReportTime", prior."time_duration"
            FROM unified_alarm_tb AS prior
            WHERE prior."SourceName" = alarm."SourceName"
              AND prior."AlarmID" = alarm."AlarmID"
              AND prior."Category" = alarm."Category"
              AND prior."Status" = 'DOWN'
              AND prior."AlarmStatus" = 'CLOSED'
              AND prior."LastReportTime" <= alarm."FirstReportTime"
            ORDER BY prior."LastReportTime" DESC, prior."id" DESC
            LIMIT 1
          ) AS previous_down ON TRUE
          LEFT JOIN LATERAL (
            SELECT prior."LastReportTime"
            FROM unified_alarm_tb AS prior
            WHERE prior."SourceName" = alarm."SourceName"
              AND prior."AlarmID" = alarm."AlarmID"
              AND prior."Category" = alarm."Category"
              AND prior."Status" = 'UP'
              AND prior."AlarmStatus" = 'CLOSED'
              AND prior."LastReportTime" <= alarm."FirstReportTime"
            ORDER BY prior."LastReportTime" DESC, prior."id" DESC
            LIMIT 1
          ) AS previous_up ON TRUE
          WHERE alarm."Category" = 'Ethernet' AND alarm."AlarmStatus" = 'OPEN'
          ORDER BY CASE
            WHEN alarm."Status" = 'UP'
              AND alarm."FirstReportTime" = TIMESTAMP '0001-01-01 00:00:00'
              THEN alarm."LastReportTime"
            WHEN alarm."Status" = 'DOWN'
              AND alarm."time_duration" = 'N/A'
              AND alarm."LastReportTime" IS NOT NULL
              THEN alarm."LastReportTime"
            ELSE alarm."FirstReportTime"
          END DESC, alarm."id" DESC
          LIMIT $1
        `, [limit]),
        client.query(`
          SELECT COUNT(*) AS total
          FROM unified_alarm_tb
          WHERE "Category" = 'Ethernet' AND "AlarmStatus" = 'OPEN'
        `),
      ]);
      res.status(200).json({ alarms: alarmsResult.rows, total: Number(countResult.rows[0].total) });
    } catch (error) {
      logger.error(`Error fetching open Ethernet alarms: ${error.message}`);
      res.status(500).json({ message: 'Failed to fetch alarms', error: error.message });
    } finally {
      client?.release();
    }
    });


    async function fetchCategorizedAlarms(category, limit = 1000, page = 1) {
    const offset = (page - 1) * limit;   
    const tableMap = {
      optical: 'optical_alarm_tb',
      rasta: 'rasta_alarm_tb',
      io: 'alarm_tb',
      slotstatus: 'slotstatus_tb',
      health: 'status_tb',
      forcepickup: 'forcepickup_alarm_tb',
    };

    if (!tableMap[category]) {
      throw new Error(`Invalid category: ${category}`);
    }

    const tableName = tableMap[category];
    //tableName= "alarm_tb"; // Force to use alarm_tb for Ethernet alarms

    const query = `
      SELECT
        "id",
        "AlarmID",
        "AlarmLevel",
        "AlarmName",
        "FirstReportTime",
        "LastReportTime",
        "SourceName",
        "Location",
        "Stn_Location_from",
        "Stn_Location_to",
        "IPAddress",
        "DeviceType",
        "AlarmStatus",
        "OperationStatus",
        "time_duration"
      FROM ${tableName}
      ORDER BY id ASC 
    `;

    const countQuery = `
      SELECT COUNT(*) AS total
      FROM ${tableName}
    `;
    //console.log(tableName);
    //  ORDER BY "FirstReportTime" DESC
    //   LIMIT $1 OFFSET $2
    const client = await pool.connect();
    try {

      const countResult = await client.query(countQuery);
      const alarmsResult = await client.query(query); //, [limit, offset]);

      const totalAlarms = Number(countResult.rows[0].total);

    // //   // 🔹 PRINT RAW ALARM DATA FROM DB
    // console.log("Alarm rows from DB:", alarmsResult.rows);

    // // 🔹 OPTIONAL: print each alarm nicely
    // alarmsResult.rows.forEach((alarm, index) => {
    //   console.log(`Alarm ${index + 1}:`, alarm);
    // });

    //  console.log("test");
      return {
        alarms: alarmsResult.rows.map(alarm => ({
          id: alarm.id,
          node_name: alarm.SourceName || 'Unknown',
          model: alarm.DeviceType || 'Unknown',
          port: alarm.AlarmID || 'Unknown',
          port_status: alarm.AlarmName || 'Unknown',
          connected_to: alarm.Stn_Location_to || 'Unknown',
          nw_ring: alarm.Location || 'Unknown',
          ip_address: alarm.IPAddress || 'Unknown',
          alarm_generated_time: alarm.FirstReportTime,
          alarm_closed_time: alarm.LastReportTime,
          alarm_duration_time: alarm.time_duration,
        })),      
        total: totalAlarms,
        //page,
        //pages: Math.ceil(totalAlarms / limit),
      };

      console.log("test.........done");
    } finally {
      client.release();
    }


      
    }


    // async function fetchCategorizedAlarms(category, limit = 1000, page = 1) {
    //   const offset = (page - 1) * limit;

    //   const query = `
    //     SELECT
    //       "id",
    //       "Name",
    //       "DeviceType",

    //       "IPAddress",
    //       "Category",
    //       "AlarmID",
    //       "Status",
    //       "FirstReportTime"
    //     FROM unified_alarm_tb
    //     ORDER BY id ASC
    //     LIMIT $1 OFFSET $2
    //   `;

    //   const countQuery = `
    //     SELECT COUNT(*) AS total
    //     FROM unified_alarm_tb
    //   `;

    //   const client = await pool.connect();


    //   try {
    //     const [countResult, alarmsResult] = await Promise.all([
    //       client.query(countQuery),
    //       client.query(query, [limit, offset]),
    //     ]);
    //    // console.log("alarmsResult",alarmsResult)
      
    //     return {
    //       alarms: alarmsResult.rows.map(alarm => ({
    //         id: alarm.id,
    //         node_name: alarm.Name || "Unknown",
    //         model: alarm.DeviceType || "Unknown",
    //       // nw_ring: alarm.Location || "Unknown",
    //         ip_address: alarm.IPAddress || "Unknown",
    //         category: alarm.Category || "Unknown",
    //         port: alarm.AlarmID || "Unknown",
    //         port_status: alarm.Status || "Unknown",
    //         alarm_generated_time: alarm.FirstReportTime,
    //       })),
    //       total: Number(countResult.rows[0].total),
    //     };
    //   } finally {
    //     client.release();
    //   }
    // }

    async function broadcastAlarms(category, limit = 1000, page = 1) {
      try {
        const alarmData = await fetchCategorizedAlarms(category, limit, page);
        io.emit('categorizedAlarmDataUpdate', { category, data: alarmData });
      } catch (error) {
        logger.error(`Error broadcasting ${category} alarms: ${error.message}`);
        io.emit('alarmError', { error: error.message });
      }
    }


    // router.get('/api/alarmspage', authenticateToken, async (req, res) => {
    // const { nodeName, fromDate, toDate, page = 1, pageSize = 100 } = req.query;

    // try {
    // // Validation
    // if (fromDate && toDate && new Date(toDate) < new Date(fromDate)) {
    //   return res.status(400).json({ message: 'toDate must be after fromDate' });
    // }

    // const pageNum = parseInt(page, 10);
    // const pageSizeNum = parseInt(pageSize, 10);

    // if (isNaN(pageNum) || pageNum < 1 || isNaN(pageSizeNum) || pageSizeNum < 1) {
    //   return res.status(400).json({ message: 'Invalid page or pageSize' });
    // }

    // const tableName = 'alarm_tb';
    // const client = await pool.connect();

    // // Build WHERE clause dynamically
    // let baseQuery = `FROM ${tableName} WHERE 1=1`;
    // const params = [];
    // let paramIndex = 1;

    // if (nodeName) {
    //   // Adjust column name if it's not "SourceName" — e.g. change to "name" if needed
    //   baseQuery += ` AND "SourceName" = $${paramIndex++}`;
    //   params.push(nodeName);
    // }

    // if (fromDate && toDate) {
    //   baseQuery += ` AND "FirstReportTime" BETWEEN $${paramIndex++} AND $${paramIndex++}`;
    //   params.push(fromDate, toDate);
    // }


    // // Main query - select the real columns from your table
    // const query = `
    //   SELECT
    //     "id",
    //     "AlarmID"         AS alarm_id,
    //     "AlarmLevel"      AS alarm_level,
    //     "AlarmName"       AS alarm_name,
    //     "FirstReportTime" AS timestamp,
    //     "SourceName"      AS node_name,
    //     "Location"        AS location,
    //     "IPAddress"       AS ip_address,
    //     "DeviceType"      AS device_type,
    //     "AlarmName"     AS status
    //   ${baseQuery}
    //   ORDER BY "FirstReportTime" DESC, "id" DESC
    //   LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    // `;

    // const countQuery = `
    //   SELECT COUNT(*) as total
    //   ${baseQuery}
    // `;

    // console.log("query..........");
    // console.log(query);

    // const queryParams = [...params, pageSizeNum, (pageNum - 1) * pageSizeNum];
    // const countParams = [...params];

    // const alarmsResult = await client.query(query, queryParams);
    // const countResult = await client.query(countQuery, countParams);

    // const totalAlarms = parseInt(countResult.rows[0].total, 10);
    // const totalPages = Math.ceil(totalAlarms / pageSizeNum);

    // // Format response
    // const alarms = alarmsResult.rows.map(row => ({
    //   id: row.id,
    //   alarm_id: row.alarm_id,
    //   alarm_level: row.alarm_level,
    //   alarm_name: row.alarm_name,
    //   timestamp: row.timestamp,
    //   node_name: row.node_name || 'Unknown',
    //   location: row.location || 'N/A',
    //   ip_address: row.ip_address || 'N/A',
    //   device_type: row.device_type || 'Unknown',
    //   status: row.status,
    // }));
    // console.log("alarms..........");
    // console.log(alarms);

    // client.release();

    // return res.status(200).json({
    //   alarms,
    //   total: totalAlarms,
    //   page: pageNum,
    //   pageSize: pageSizeNum,
    //   totalPages,
    // });

    // } catch (error) {
    // console.error('Error fetching alarms:', error);
    // return res.status(500).json({ 
    //   message: 'Failed to fetch alarms', 
    //   error: error.message 
    // });
    // }
    // });

    router.get('/api/alarmspage', authenticateToken, async (req, res) => {
        const {
        nodeName, 
        fromDate, 
        toDate, 
        page = 1, 
        pageSize = 100 
      } = req.query;

      try {
        // Validation
        if (fromDate && toDate && new Date(toDate) < new Date(fromDate)) {
          return res.status(400).json({ message: 'toDate must be after fromDate' });
        }

        const pageNum = parseInt(page, 10);
        const pageSizeNum = parseInt(pageSize, 10);

        if (isNaN(pageNum) || pageNum < 1 || isNaN(pageSizeNum) || pageSizeNum < 1) {
          return res.status(400).json({ message: 'Invalid page or pageSize' });
        }

        const client = await pool.connect();

        let baseQuery = `
          FROM unified_alarm_tb AS alarm
          LEFT JOIN hierarchical_items AS device
            ON device.name = alarm."SourceName" AND device.type = 'device'
          LEFT JOIN hierarchical_items AS location
            ON location.id = device.parent_id AND location.type = 'location'
          LEFT JOIN LATERAL (
            SELECT connection_row.*
            FROM connecting_tb AS connection_row
            WHERE connection_row."Name" = alarm."SourceName"
            ORDER BY connection_row.id DESC
            LIMIT 1
          ) AS connection ON TRUE
          LEFT JOIN LATERAL (
            SELECT
              CASE substring(alarm."AlarmID" FROM '^Port([1-8])$')
                WHEN '1' THEN connection.port1_device WHEN '2' THEN connection.port2_device
                WHEN '3' THEN connection.port3_device WHEN '4' THEN connection.port4_device
                WHEN '5' THEN connection.port5_device WHEN '6' THEN connection.port6_device
                WHEN '7' THEN connection.port7_device WHEN '8' THEN connection.port8_device
              END AS peer_device,
              CASE substring(alarm."AlarmID" FROM '^Port([1-8])$')
                WHEN '1' THEN connection.port1_no WHEN '2' THEN connection.port2_no
                WHEN '3' THEN connection.port3_no WHEN '4' THEN connection.port4_no
                WHEN '5' THEN connection.port5_no WHEN '6' THEN connection.port6_no
                WHEN '7' THEN connection.port7_no WHEN '8' THEN connection.port8_no
              END AS peer_port
          ) AS port_connection ON TRUE
          LEFT JOIN hierarchical_items AS peer_device
            ON peer_device.name = port_connection.peer_device AND peer_device.type = 'device'
          LEFT JOIN LATERAL (
            SELECT prior."FirstReportTime", prior."LastReportTime", prior."time_duration"
            FROM unified_alarm_tb AS prior
            WHERE prior."SourceName" = alarm."SourceName"
              AND prior."AlarmID" = alarm."AlarmID"
              AND prior."Category" = alarm."Category"
              AND prior."Status" = 'DOWN'
              AND prior."AlarmStatus" = 'CLOSED'
              AND prior."LastReportTime" <= alarm."FirstReportTime"
            ORDER BY prior."LastReportTime" DESC, prior."id" DESC
            LIMIT 1
          ) AS previous_down ON TRUE
          LEFT JOIN LATERAL (
            SELECT prior."LastReportTime"
            FROM unified_alarm_tb AS prior
            WHERE prior."SourceName" = alarm."SourceName"
              AND prior."AlarmID" = alarm."AlarmID"
              AND prior."Category" = alarm."Category"
              AND prior."Status" = 'UP'
              AND prior."AlarmStatus" = 'CLOSED'
              AND prior."LastReportTime" <= alarm."FirstReportTime"
            ORDER BY prior."LastReportTime" DESC, prior."id" DESC
            LIMIT 1
          ) AS previous_up ON TRUE
          WHERE alarm."Category" = 'Ethernet'
        `;
        const params = [];
        let paramIndex = 1;

        // Node filter
        if (nodeName) {
          baseQuery += ` AND alarm."SourceName" = $${paramIndex++}`;
          params.push(nodeName);
        }

        // Date range filter
        if (fromDate && toDate) {
          baseQuery += ` AND GREATEST(
            NULLIF(alarm."FirstReportTime", TIMESTAMP '0001-01-01 00:00:00'),
            alarm."LastReportTime"
          ) BETWEEN $${paramIndex++} AND $${paramIndex++}`;
          params.push(fromDate, toDate);
        }

        // Main SELECT
        const query = `
          SELECT
            alarm."id",
            alarm."SourceName" AS node_name,
            alarm."IPAddress" AS ip_address,
            alarm."DeviceType" AS model,
            alarm."AlarmID" AS alarm_id,
            alarm."Status" AS status,
            alarm."Category" AS category,
            alarm."FirstReportTime" AS timestamp,
            CASE
              WHEN alarm."FirstReportTime" = TIMESTAMP '0001-01-01 00:00:00' THEN NULL
              WHEN alarm."AlarmStatus" = 'OPEN' AND alarm."Status" = 'UP'
                AND previous_down."LastReportTime" IS NOT NULL
                THEN COALESCE(
                  to_char(previous_up."LastReportTime", 'YYYY-MM-DD HH24:MI:SS'),
                  to_char(previous_down."FirstReportTime", 'YYYY-MM-DD HH24:MI:SS')
                )
              ELSE to_char(alarm."FirstReportTime", 'YYYY-MM-DD HH24:MI:SS')
            END AS alarm_generated_time,
            CASE
              WHEN alarm."AlarmStatus" = 'OPEN' AND alarm."Status" = 'UP'
                AND previous_down."LastReportTime" IS NOT NULL
                THEN to_char(previous_down."LastReportTime", 'YYYY-MM-DD HH24:MI:SS')
              ELSE to_char(alarm."LastReportTime", 'YYYY-MM-DD HH24:MI:SS')
            END AS alarm_closed_time,
            alarm."time_duration" AS alarm_duration_time,
            CASE
              WHEN peer_device.name IS NULL THEN 'N/A'
              ELSE peer_device.name || CASE
                WHEN NULLIF(port_connection.peer_port, '') IS NULL THEN ''
                ELSE ' — ' || COALESCE(
                  CASE port_connection.peer_port
                    WHEN '1' THEN NULLIF(BTRIM(peer_device.input_name1), '')
                    WHEN '2' THEN NULLIF(BTRIM(peer_device.input_name2), '')
                    WHEN '3' THEN NULLIF(BTRIM(peer_device.input_name3), '')
                    WHEN '4' THEN NULLIF(BTRIM(peer_device.input_name4), '')
                    WHEN '5' THEN NULLIF(BTRIM(peer_device.input_name5), '')
                    WHEN '6' THEN NULLIF(BTRIM(peer_device.input_name6), '')
                    WHEN '7' THEN NULLIF(BTRIM(peer_device.input_name7), '')
                    WHEN '8' THEN NULLIF(BTRIM(peer_device.input_name8), '')
                  END,
                  'Port ' || port_connection.peer_port
                )
              END
            END AS connected_to,
            COALESCE(location.name, 'N/A') AS nw_ring,
            GREATEST(
              NULLIF(alarm."FirstReportTime", TIMESTAMP '0001-01-01 00:00:00'),
              alarm."LastReportTime"
            ) AS latest_timestamp
          ${baseQuery}
          ORDER BY latest_timestamp DESC NULLS LAST, alarm."id" DESC
          LIMIT $${paramIndex++} OFFSET $${paramIndex++}
        `;

        const countQuery = `
          SELECT COUNT(*) as total
          ${baseQuery}
        `;

        const queryParams = [...params, pageSizeNum, (pageNum - 1) * pageSizeNum];
        const countParams = [...params];

        const alarmsResult = await client.query(query, queryParams);
        const countResult = await client.query(countQuery, countParams);

        const totalAlarms = parseInt(countResult.rows[0].total, 10);
        const totalPages = Math.ceil(totalAlarms / pageSizeNum);

        // Format for frontend
        const alarms = alarmsResult.rows.map(row => ({
          id: row.id,
          node_name: row.node_name || 'Unknown',
          ip_address: row.ip_address || 'N/A',
          model: row.model || 'Unknown',
          alarm_id: row.alarm_id || 'N/A',
          status: row.status || 'N/A',
          category: row.category || 'N/A',
          timestamp: row.timestamp,
          alarm_generated_time: row.alarm_generated_time,
          alarm_closed_time: row.alarm_closed_time,
          alarm_duration_time: row.alarm_duration_time,
          connected_to: row.connected_to || 'N/A',
          nw_ring: row.nw_ring || 'N/A',
          latest_timestamp: row.latest_timestamp,
        }));

        client.release();

        return res.status(200).json({
          alarms,
          total: totalAlarms,
          page: pageNum,
          pageSize: pageSizeNum,
          totalPages,
        });

      } catch (error) {
        console.error('Error fetching alarms:', error);
        return res.status(500).json({ 
          message: 'Failed to fetch alarms', 
          error: error.message 
        });
      }
    });


    router.get('/api/alarms/export', authenticateToken, async (req, res) => {
    const { nodeName, fromDate, toDate, proceed = 'false' } = req.query;

    const MAX_ALARM_LIMIT = 10000;
    const MAX_MONTHS = 3;

    const clientIp = req.ip || req.connection.remoteAddress || 'unknown';
    let client;

    try {
      client = await pool.connect();

      // ------------------ VALIDATE DATE RANGE ------------------
      if (fromDate && toDate) {
        const from = new Date(fromDate);
        const to = new Date(toDate);

        if (to < from) {
          return res.status(400).json({ message: 'toDate must be after fromDate' });
        }

        const threeMonthsAgo = new Date(to);
        threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - MAX_MONTHS);
        if (from < threeMonthsAgo) {
          return res.status(400).json({
            message: `Export Date range cannot exceed ${MAX_MONTHS} months (90 Days).`,
          });
        }
      }

      // ------------------ BUILD WHERE CLAUSE ------------------
      let whereClause = ` WHERE alarm."Category" = 'Ethernet'`;
      const params = [];
      let paramIndex = 1;

      if (nodeName) {
        whereClause += ` AND alarm."SourceName" = $${paramIndex++}`;
        params.push(nodeName);
      }

      if (fromDate && toDate) {
        whereClause += ` AND GREATEST(
          NULLIF(alarm."FirstReportTime", TIMESTAMP '0001-01-01 00:00:00'),
          alarm."LastReportTime"
        ) BETWEEN $${paramIndex++} AND $${paramIndex++}`;
        params.push(fromDate, toDate);
      }

      // ------------------ COUNT TOTAL ------------------
      const countQuery = `SELECT COUNT(*) AS count FROM unified_alarm_tb AS alarm ${whereClause}`;
      const countRes = await client.query(countQuery, params);
      const alarmCount = parseInt(countRes.rows[0].count, 10);

      if (alarmCount > MAX_ALARM_LIMIT && proceed !== 'true') {
        return res.status(400).json({
          message: `Export exceeds the maximum limit of ${MAX_ALARM_LIMIT} alarms.`,
          totalCount: alarmCount,
          limitExceeded: true,
        });
      }

      // ------------------ FETCH DATA ------------------
      let query = `
        SELECT
          alarm."id",
          alarm."SourceName" AS node_name,
          alarm."DeviceType" AS model,
          alarm."IPAddress" AS ip_address,
          alarm."Category" AS category,
          alarm."AlarmID" AS alarm_id,
          alarm."Status" AS status,
          alarm."FirstReportTime" AS timestamp,
          CASE
            WHEN alarm."FirstReportTime" = TIMESTAMP '0001-01-01 00:00:00' THEN NULL
            WHEN alarm."AlarmStatus" = 'OPEN' AND alarm."Status" = 'UP'
              AND previous_down."LastReportTime" IS NOT NULL
              THEN COALESCE(
                to_char(previous_up."LastReportTime", 'YYYY-MM-DD HH24:MI:SS'),
                to_char(previous_down."FirstReportTime", 'YYYY-MM-DD HH24:MI:SS')
              )
            ELSE to_char(alarm."FirstReportTime", 'YYYY-MM-DD HH24:MI:SS')
          END AS alarm_generated_time,
          CASE
            WHEN alarm."AlarmStatus" = 'OPEN' AND alarm."Status" = 'UP'
              AND previous_down."LastReportTime" IS NOT NULL
              THEN to_char(previous_down."LastReportTime", 'YYYY-MM-DD HH24:MI:SS')
            ELSE to_char(alarm."LastReportTime", 'YYYY-MM-DD HH24:MI:SS')
          END AS alarm_closed_time,
          alarm."time_duration" AS alarm_duration_time,
          CASE
            WHEN peer_device.name IS NULL THEN 'N/A'
            ELSE peer_device.name || CASE
              WHEN NULLIF(port_connection.peer_port, '') IS NULL THEN ''
              ELSE ' — ' || COALESCE(
                CASE port_connection.peer_port
                  WHEN '1' THEN NULLIF(BTRIM(peer_device.input_name1), '')
                  WHEN '2' THEN NULLIF(BTRIM(peer_device.input_name2), '')
                  WHEN '3' THEN NULLIF(BTRIM(peer_device.input_name3), '')
                  WHEN '4' THEN NULLIF(BTRIM(peer_device.input_name4), '')
                  WHEN '5' THEN NULLIF(BTRIM(peer_device.input_name5), '')
                  WHEN '6' THEN NULLIF(BTRIM(peer_device.input_name6), '')
                  WHEN '7' THEN NULLIF(BTRIM(peer_device.input_name7), '')
                  WHEN '8' THEN NULLIF(BTRIM(peer_device.input_name8), '')
                END,
                'Port ' || port_connection.peer_port
              )
            END
          END AS connected_to,
          COALESCE(location.name, 'N/A') AS nw_ring,
          GREATEST(
            NULLIF(alarm."FirstReportTime", TIMESTAMP '0001-01-01 00:00:00'),
            alarm."LastReportTime"
          ) AS latest_timestamp
        FROM unified_alarm_tb AS alarm
        LEFT JOIN hierarchical_items AS device
          ON device.name = alarm."SourceName" AND device.type = 'device'
        LEFT JOIN hierarchical_items AS location
          ON location.id = device.parent_id AND location.type = 'location'
        LEFT JOIN LATERAL (
          SELECT connection_row.*
          FROM connecting_tb AS connection_row
          WHERE connection_row."Name" = alarm."SourceName"
          ORDER BY connection_row.id DESC
          LIMIT 1
        ) AS connection ON TRUE
        LEFT JOIN LATERAL (
          SELECT
            CASE substring(alarm."AlarmID" FROM '^Port([1-8])$')
              WHEN '1' THEN connection.port1_device WHEN '2' THEN connection.port2_device
              WHEN '3' THEN connection.port3_device WHEN '4' THEN connection.port4_device
              WHEN '5' THEN connection.port5_device WHEN '6' THEN connection.port6_device
              WHEN '7' THEN connection.port7_device WHEN '8' THEN connection.port8_device
            END AS peer_device,
            CASE substring(alarm."AlarmID" FROM '^Port([1-8])$')
              WHEN '1' THEN connection.port1_no WHEN '2' THEN connection.port2_no
              WHEN '3' THEN connection.port3_no WHEN '4' THEN connection.port4_no
              WHEN '5' THEN connection.port5_no WHEN '6' THEN connection.port6_no
              WHEN '7' THEN connection.port7_no WHEN '8' THEN connection.port8_no
            END AS peer_port
        ) AS port_connection ON TRUE
        LEFT JOIN hierarchical_items AS peer_device
          ON peer_device.name = port_connection.peer_device AND peer_device.type = 'device'
        LEFT JOIN LATERAL (
          SELECT prior."FirstReportTime", prior."LastReportTime", prior."time_duration"
          FROM unified_alarm_tb AS prior
          WHERE prior."SourceName" = alarm."SourceName"
            AND prior."AlarmID" = alarm."AlarmID"
            AND prior."Category" = alarm."Category"
            AND prior."Status" = 'DOWN'
            AND prior."AlarmStatus" = 'CLOSED'
            AND prior."LastReportTime" <= alarm."FirstReportTime"
          ORDER BY prior."LastReportTime" DESC, prior."id" DESC
          LIMIT 1
        ) AS previous_down ON TRUE
        LEFT JOIN LATERAL (
          SELECT prior."LastReportTime"
          FROM unified_alarm_tb AS prior
          WHERE prior."SourceName" = alarm."SourceName"
            AND prior."AlarmID" = alarm."AlarmID"
            AND prior."Category" = alarm."Category"
            AND prior."Status" = 'UP'
            AND prior."AlarmStatus" = 'CLOSED'
            AND prior."LastReportTime" <= alarm."FirstReportTime"
          ORDER BY prior."LastReportTime" DESC, prior."id" DESC
          LIMIT 1
        ) AS previous_up ON TRUE
        ${whereClause}
        ORDER BY GREATEST(
          NULLIF(alarm."FirstReportTime", TIMESTAMP '0001-01-01 00:00:00'),
          alarm."LastReportTime"
        ) DESC NULLS LAST, alarm."id" DESC
      `;

      if (proceed === 'true') {
        query += ` LIMIT ${MAX_ALARM_LIMIT}`;
      }

      const alarmsResult = await client.query(query, params);

      const allAlarms = alarmsResult.rows.map((row) => ({
        id: row.id,
        node_name: row.node_name || 'Unknown',
        model: row.model || 'Unknown',
        ip_address: row.ip_address || 'N/A',
        category: row.category || 'N/A',
        alarm_id: row.alarm_id || 'N/A',
        status: row.status || 'N/A',
        timestamp: row.timestamp,
        alarm_generated_time: row.alarm_generated_time,
        alarm_closed_time: row.alarm_closed_time,
        alarm_duration_time: row.alarm_duration_time,
        connected_to: row.connected_to || 'N/A',
        nw_ring: row.nw_ring || 'N/A',
        latest_timestamp: row.latest_timestamp,
      }));

      // ------------------ LOG ACTIVITY ------------------
      await logUserActivity(client)(() => ({
        action: 'ALARM_EXPORT',
        details: JSON.stringify({
          table: 'unified_alarm_tb',
          node_name: nodeName || 'All Nodes',
          category: 'Ethernet',
          from_date: fromDate || null,
          to_date: toDate || null,
          exported_count: allAlarms.length,
          total_count: alarmCount,
          client_ip: clientIp,
          user_id: req.user?.id,
          username: req.user?.username,
          timestamp: new Date().toISOString(),
        }),
        username: req.user?.username,
      }))(req, res, (err) => {
        if (err) logger.error(`Failed to log ALARM_EXPORT: ${err.message}`);
      });

      // ------------------ SEND RESPONSE ------------------
      res.status(200).json({
        alarms: allAlarms,
        totalCount: alarmCount,
        exportedCount: allAlarms.length,
      });

    } catch (error) {
      logger.error(`Error exporting alarms: ${error.message}`);
      res.status(500).json({
        message: 'Failed to export alarms',
        error: error.message,
      });
    } finally {
      if (client) client.release();
    }
    });
    // router.get('/api/alarms/:category/export', authenticateToken, async (req, res) => {
    //   const { category } = req.params;
    //   const { nodeName, fromDate, toDate, proceed = 'false' } = req.query;

    //   const MAX_ALARM_LIMIT = 10000;
    //   const MAX_MONTHS = 3;

    //   const tableMap = {
    //     optical: 'optical_alarm_tb',
    //     rasta: 'rasta_alarm_tb',
    //     io: 'alarm_tb',
    //     slotstatus: 'slotstatus_tb',
    //     health: 'status_tb',
    //     forcepickup: 'forcepickup_alarm_tb',
    //     all: 'all',
    //   };

    //   if (!tableMap[category]) {
    //     logger.error(`Invalid category: ${category}`);
    //     return res.status(400).json({ message: 'Invalid category' });
    //   }

    //   const clientIp = req.ip || req.connection.remoteAddress || 'unknown';
    //   let client;

    //   try {
    //     client = await pool.connect();

    //     // ------------------ VALIDATE DATE RANGE ------------------
    //     if (fromDate && toDate) {
    //       const from = new Date(fromDate);
    //       const to = new Date(toDate);

    //       if (to < from) {
    //         logger.error(`Invalid date range: fromDate=${fromDate}, toDate=${toDate}`);
    //         return res.status(400).json({ message: 'toDate must be after fromDate' });
    //       }

    //       const threeMonthsAgo = new Date(to);
    //       threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - MAX_MONTHS);
    //       if (from < threeMonthsAgo) {
    //         return res.status(400).json({
    //           message: `Export Date range cannot exceed ${MAX_MONTHS} months (90 Days).`,
    //         });
    //       }
    //     }

    //     let allAlarms = [];
    //     let alarmCount = 0;

    //     // ------------------ EXPORT ALL CATEGORIES ------------------
    //     if (category === 'all') {
    //       const categories = ['optical', 'rasta', 'io', 'slotstatus', 'health', 'forcepickup'];
    //       const categoryDisplayMap = {
    //         optical: 'Optical',
    //         rasta: 'Rasta',
    //         io: 'IO',
    //         slotstatus: 'Slot',
    //         health: 'Health',
    //         forcepickup: 'ForcePickup',
    //       };

    //       // Count total alarms across all tables
    //       const countPromises = categories.map(async (cat) => {
    //         let countQuery = `SELECT COUNT(*) AS count FROM ${tableMap[cat]} WHERE 1=1`;
    //         const params = [];
    //         let paramIndex = 1;

    //         if (nodeName) {
    //           countQuery += ` AND name = $${paramIndex++}`;
    //           params.push(nodeName);
    //         }
    //         if (fromDate && toDate) {
    //           countQuery += ` AND "FirstReportTime" BETWEEN $${paramIndex++} AND $${paramIndex++}`;
    //           params.push(fromDate, toDate);
    //         }

    //         const countRes = await client.query(countQuery, params);
    //         return parseInt(countRes.rows[0].count, 10);
    //       });

    //       const counts = await Promise.all(countPromises);
    //       alarmCount = counts.reduce((sum, c) => sum + c, 0);

    //       if (alarmCount > MAX_ALARM_LIMIT && proceed !== 'true') {
    //         return res.status(400).json({
    //           message: `Export exceeds the maximum limit of ${MAX_ALARM_LIMIT} alarms.`,
    //           totalCount: alarmCount,
    //           limitExceeded: true,
    //         });
    //       }

    //       // Fetch alarms if within limit or user confirmed proceed
    //       const results = await Promise.all(
    //         categories.map(async (cat) => {
    //           let query = `
    //             SELECT 
    //               "SNo" AS id, 
    //               name AS node_name, 
    //               type, 
    //               "station_primary_id", 
    //               "IPAddress" AS ip_address, 
    //               "AlarmID" AS alarm_id, 
    //               "Status" AS status, 
    //               "FirstReportTime" AS timestamp
    //             FROM ${tableMap[cat]}
    //           `;
    //           const params = [];
    //           let paramIndex = 1;

    //           if (nodeName) {
    //             query += ` WHERE name = $${paramIndex++}`;
    //             params.push(nodeName);
    //           }
    //           if (fromDate && toDate) {
    //             query += params.length
    //               ? ` AND "FirstReportTime" BETWEEN $${paramIndex++} AND $${paramIndex++}`
    //               : ` WHERE "FirstReportTime" BETWEEN $${paramIndex++} AND $${paramIndex++}`;
    //             params.push(fromDate, toDate);
    //           }

    //           if (proceed === 'true') {
    //             query += ` LIMIT ${MAX_ALARM_LIMIT}`;
    //           }

    //           const alarmsResult = await client.query(query, params);
    //           return alarmsResult.rows.map((alarm) => ({
    //             id: alarm.id,
    //             node_name: alarm.node_name || 'Unknown',
    //             type: alarm.type || 'Unknown',
    //             station_id: alarm.station_primary_id || 'N/A',
    //             alarm_id: alarm.alarm_id,
    //             timestamp: alarm.timestamp,
    //             status: alarm.status || 'N/A',
    //             ip_address: alarm.ip_address,
    //             category: categoryDisplayMap[cat],
    //           }));
    //         })
    //       );

    //       allAlarms = results.flat().slice(0, MAX_ALARM_LIMIT);
    //     }

    //     // ------------------ EXPORT SINGLE CATEGORY ------------------
    //     else {
    //       // Count query first
    //       let countQuery = `SELECT COUNT(*) AS count FROM ${tableMap[category]} WHERE 1=1`;
    //       const countParams = [];
    //       let countParamIndex = 1;

    //       if (nodeName) {
    //         countQuery += ` AND name = $${countParamIndex++}`;
    //         countParams.push(nodeName);
    //       }
    //       if (fromDate && toDate) {
    //         countQuery += ` AND "FirstReportTime" BETWEEN $${countParamIndex++} AND $${countParamIndex++}`;
    //         countParams.push(fromDate, toDate);
    //       }

    //       const countRes = await client.query(countQuery, countParams);
    //       alarmCount = parseInt(countRes.rows[0].count, 10);

    //       if (alarmCount > MAX_ALARM_LIMIT && proceed !== 'true') {
    //         return res.status(400).json({
    //           message: `Export exceeds the maximum limit of ${MAX_ALARM_LIMIT} alarms.`,
    //           totalCount: alarmCount,
    //           limitExceeded: true,
    //         });
    //       }

    //       // Fetch alarm data
    //       let query = `
    //         SELECT 
    //           "SNo" AS id, 
    //           name AS node_name, 
    //           type, 
    //           "station_primary_id", 
    //           "IPAddress" AS ip_address, 
    //           "AlarmID" AS alarm_id, 
    //           "Status" AS status, 
    //           "FirstReportTime" AS timestamp
    //         FROM ${tableMap[category]}
    //       `;
    //       const params = [];
    //       let paramIndex = 1;

    //       if (nodeName) {
    //         query += ` WHERE name = $${paramIndex++}`;
    //         params.push(nodeName);
    //       }
    //       if (fromDate && toDate) {
    //         query += params.length
    //           ? ` AND "FirstReportTime" BETWEEN $${paramIndex++} AND $${paramIndex++}`
    //           : ` WHERE "FirstReportTime" BETWEEN $${paramIndex++} AND $${paramIndex++}`;
    //         params.push(fromDate, toDate);
    //       }

    //       if (proceed === 'true') {
    //         query += ` LIMIT ${MAX_ALARM_LIMIT}`;
    //       }

    //       const alarmsResult = await client.query(query, params);
    //       const displayName =
    //         category === 'forcepickup'
    //           ? 'ForcePickup'
    //           : category === 'health'
    //           ? 'Health'
    //           : category.charAt(0).toUpperCase() + category.slice(1);

    //       allAlarms = alarmsResult.rows.map((alarm) => ({
    //         id: alarm.id,
    //         node_name: alarm.node_name || 'Unknown',
    //         type: alarm.type || 'Unknown',
    //         station_id: alarm.station_primary_id || 'N/A',
    //         alarm_id: alarm.alarm_id,
    //         timestamp: alarm.timestamp,
    //         status: alarm.status || 'N/A',
    //         ip_address: alarm.ip_address,
    //         category: displayName,
    //       }));
    //     }

    //     // ------------------ LOG EXPORT ACTIVITY ------------------
    //     await logUserActivity(client)(() => ({
    //       action: 'ALARM_EXPORT',
    //       details: JSON.stringify({
    //         category:
    //           category === 'all'
    //             ? 'All'
    //             : category === 'forcepickup'
    //             ? 'ForcePickup'
    //             : category.charAt(0).toUpperCase() + category.slice(1),
    //         node_name: nodeName || 'All Nodes',
    //         from_date: fromDate || null,
    //         to_date: toDate || null,
    //         exported_count: allAlarms.length,
    //         total_count: alarmCount,
    //         client_ip: clientIp,
    //         user_id: req.user?.id,
    //         username: req.user?.username,
    //         timestamp: new Date().toISOString(),
    //       }),
    //       username: req.user?.username,
    //     }))(req, res, (err) => {
    //       if (err) logger.error(`Failed to log ALARM_EXPORT: ${err.message}`);
    //     });

    //     // ------------------ SEND RESPONSE ------------------
    //     res.status(200).json({
    //       alarms: allAlarms,
    //       totalCount: alarmCount,
    //       exportedCount: allAlarms.length,
    //     });
    //   } catch (error) {
    //     logger.error(`Error exporting ${category} alarms: ${error.message}`);
    //     res.status(500).json({ message: 'Failed to export alarms', error: error.message });
    //   } finally {
    //     if (client) client.release();
    //   }
    // });

    // router.delete('/api/alarms', authenticateToken, authorizePrivilege('HP'), async (req, res) => {
     
    // const { nodeName, fromDate, toDate, userId, password } = req.body;

    // const adminId = req.user.id;

    // const client = await pool.connect();

    // try {
    //   // 1. Validate user credentials
    //   const userResult = await client.query(
    //     'SELECT id, password_hash FROM users WHERE "userId" = $1 AND is_active = TRUE',
    //     [userId]
    //   );

    //   if (userResult.rowCount === 0) {
    //     return res.status(401).json({ message: 'Invalid user ID' });
    //   }

    //   const user = userResult.rows[0];
    //   const passwordMatch = await bcrypt.compare(password, user.password_hash);
    //   if (!passwordMatch) {
    //     return res.status(401).json({ message: 'Incorrect password' });
    //   }

    //   // 2. Validate date range
    //   if (fromDate && toDate && new Date(toDate) < new Date(fromDate)) {
    //     return res.status(400).json({ message: 'toDate must be after fromDate' });
    //   }

    //   // We only work with one table now
    //   const srcTable    = 'alarm_tb';
    //   const archiveTable = 'alarm_tb_archive';

    //   // 3. Build dynamic WHERE clause
    //   let whereClause = '';
    //   const params = [];
    //   let paramIndex = 1;

    //   if (nodeName) {
    //     whereClause += (whereClause ? ' AND' : ' WHERE') + ` "SourceName" = $${paramIndex++}`;
    //     params.push(nodeName);
    //   }

    //   if (fromDate && toDate) {
    //     whereClause +=
    //       (whereClause ? ' AND' : ' WHERE') +
    //       ` "FirstReportTime" BETWEEN $${paramIndex++} AND $${paramIndex++}`;
    //     params.push(fromDate, toDate);
    //   }

    //   // 4. Count / fetch records that will be archived (for logging/response)
    //   const countQuery = `SELECT COUNT(*) FROM ${srcTable} ${whereClause}`;
    //     console.log("countQuery  ",countQuery);
    //     console.log("params  ",params);
    //   const countResult = await client.query(countQuery, params);
    //   const recordsToMove = parseInt(countResult.rows[0].count, 10);


      
    //   let archivedCount = 0;
    //   let deletedCount = 0;

    //   if (recordsToMove > 0) {
    //     // 5. Archive selected records
    //     // const archiveQuery = `
    //     //   INSERT INTO ${archiveTable} 
    //     //     ("station_primary_id", name, type, "IPAddress", "AlarmID", "Status", "FirstReportTime", archived_at)
    //     //   SELECT 
    //     //     "station_primary_id", name, type, "IPAddress", "AlarmID", "Status", "FirstReportTime", $${paramIndex}
    //     //   FROM ${srcTable}
    //     //   ${whereClause}
    //     // `;

    //     //    -- current timestamp
    //   const archiveQuery = `
    // INSERT INTO alarm_tb_archive (
    // "AlarmID","AlarmLevel","AlarmName","FirstReportTime","LastReportTime","SourceName","Location","Stn_Location_from","Stn_Location_to","IPAddress",
    // "DeviceType","AlarmStatus","OperationStatus","time_duration",
    // archived_at
    // )
    // SELECT
    // "AlarmID","AlarmLevel","AlarmName","FirstReportTime","LastReportTime","SourceName","Location","Stn_Location_from","Stn_Location_to","IPAddress",
    // "DeviceType","AlarmStatus","OperationStatus","time_duration",
    // $${paramIndex}      
    // FROM alarm_tb
    // ${whereClause}
    // `;
    // console.log("archiveQuery..   ",archiveQuery);


    //     const archiveParams = [...params, new Date().toISOString()];
    //     await client.query(archiveQuery, archiveParams);
    //     archivedCount = recordsToMove;
    // console.log("archivedCount..   ",archivedCount);

    //     // 6. Delete from source table
    //     const deleteQuery = `DELETE FROM ${srcTable} ${whereClause}`;
    //     const deleteResult = await client.query(deleteQuery, params);
    //     deletedCount = deleteResult.rowCount;
    //     console.log("deletedCount..   ",deletedCount);
    //   }

    //   // 7. Broadcast update (only for alarm_tb related alarms)
    //   await broadcastAlarms('io');   // ← or remove if not needed, or use a generic 'alarms' event

    //   // 8. Log user activity
    //   await logUserActivity(client)(() => ({
    //     action: 'ALARM_DELETE',
    //     details: {
    //       category: 'alarm_tb',           // or just 'alarms'
    //       node_name: nodeName || 'All',
    //       from_date: fromDate || null,
    //       to_date: toDate || null,
    //       archived_count: archivedCount,
    //       deleted_count: deletedCount,
    //       deleted_by: req.user.username,
    //     },
    //     username: req.user.username,
    //   }))(req, res, () => {});

    //   // 9. Success response
    //   res.status(200).json({
    //     message: `${archivedCount} alarms archived and ${deletedCount} alarms deleted successfully`,
    //     deletedCount: deletedCount,
    //   });
    // } catch (error) {
    //   logger.error(`Error archiving/deleting alarms: ${error.message}`);
    //   res.status(500).json({
    //     message: 'Failed to archive/delete alarms',
    //     error: error.message,
    //   });
    // } finally {
    //   client.release();
    // }
    // }
    // );

  router.delete('/api/alarms', authenticateToken, authorizePrivilege('HP'), async (req, res) => {
    const { nodeName, category, fromDate, toDate, userId, password } = req.body;

    const client = await pool.connect();

    try {
      // 1. Validate user credentials
      const userResult = await client.query(
        'SELECT id, password_hash FROM users WHERE "userId" = $1 AND is_active = TRUE',
        [userId]
      );

      if (userResult.rowCount === 0) {
        return res.status(401).json({ message: 'Invalid user ID' });
      }

      const user = userResult.rows[0];
      const passwordMatch = await bcrypt.compare(password, user.password_hash);
      if (!passwordMatch) {
        return res.status(401).json({ message: 'Incorrect password' });
      }

      // 2. Validate date range
      if (!fromDate || !toDate) {
        return res.status(400).json({ message: 'fromDate and toDate are required' });
      }
      if (new Date(toDate) < new Date(fromDate)) {
        return res.status(400).json({ message: 'toDate must be after fromDate' });
      }

      // 3. Table names
      const srcTable = 'unified_alarm_tb';
      const archiveTable = 'unified_alarm_tb_archive';   // create this table if it doesn't exist

      // 4. Build dynamic WHERE clause
      let whereClause = ` WHERE GREATEST(
        NULLIF("FirstReportTime", TIMESTAMP '0001-01-01 00:00:00'),
        "LastReportTime"
      ) BETWEEN $1 AND $2`;
      const params = [fromDate, toDate];
      let paramIndex = 3;

      if (nodeName) {
        whereClause += ` AND "SourceName" = $${paramIndex++}`;
        params.push(nodeName);
      }

      if (category) {
        whereClause += ` AND "Category" ILIKE $${paramIndex++}`;
        params.push(category);
      }

      // 5. Count records that will be moved
      const countQuery = `SELECT COUNT(*) FROM ${srcTable} ${whereClause}`;
      const countResult = await client.query(countQuery, params);
      const recordsToMove = parseInt(countResult.rows[0].count, 10);

      let archivedCount = 0;
      let deletedCount = 0;

      if (recordsToMove > 0) {
        // 6. Archive the records
        const archiveQuery = `
          INSERT INTO ${archiveTable} (
            "id",
            "AlarmID",
            "AlarmLevel",
            "Status",
            "Category",
            "FirstReportTime",
            "LastReportTime",
            "SourceName",
            "Location",
            "Stn_Location_from",
            "Stn_Location_to",
            "IPAddress",
            "DeviceType",
            "AlarmStatus",
            "OperationStatus",
            "time_duration",
            archived_at
          )
          SELECT
            "id",
            "AlarmID",
            "AlarmLevel",
            "Status",
            "Category",
            "FirstReportTime",
            "LastReportTime",
            "SourceName",
            "Location",
            "Stn_Location_from",
            "Stn_Location_to",
            "IPAddress",
            "DeviceType",
            "AlarmStatus",
            "OperationStatus",
            "time_duration",
            $${paramIndex}
          FROM ${srcTable}
          ${whereClause}
        `;

        const archiveParams = [...params, new Date().toISOString()];
        await client.query(archiveQuery, archiveParams);
        archivedCount = recordsToMove;

        // 7. Delete from source table
        const deleteQuery = `DELETE FROM ${srcTable} ${whereClause}`;
        const deleteResult = await client.query(deleteQuery, params);
        deletedCount = deleteResult.rowCount;
      }

      // 8. Optional broadcast
      await broadcastAlarms('alarms');

      // 9. Log user activity
      await logUserActivity(client)(() => ({
        action: 'ALARM_DELETE',
        details: {
          table: 'unified_alarm_tb',
          node_name: nodeName || 'All',
          category: category || 'All',
          from_date: fromDate,
          to_date: toDate,
          archived_count: archivedCount,
          deleted_count: deletedCount,
          deleted_by: req.user.username,
        },
        username: req.user.username,
      }))(req, res, () => {});

      // 10. Success response
      res.status(200).json({
        message: `${archivedCount} alarms archived and ${deletedCount} alarms deleted successfully`,
        deletedCount,
      });

    } catch (error) {
      logger.error(`Error archiving/deleting alarms: ${error.message}`);
      res.status(500).json({
        message: 'Failed to archive/delete alarms',
        error: error.message,
      });
    } finally {
      client.release();
    }
  });

    router.delete('/api/archive-alarms', authenticateToken, async (req, res) => {
      const { category } = req.params;
      const { name, fromDate, toDate, userId, password } = req.body;

      console.log('delete.......');
      let client;
      try {
        client = await pool.connect();

        // ✅ Validate credentials
        const userRes = await client.query(
          'SELECT id, password_hash FROM users WHERE "userId" = $1 AND is_active = TRUE',
          [userId]
        );
        if (userRes.rowCount === 0) return res.status(401).json({ message: 'Invalid user ID' });
        const valid = await bcrypt.compare(password, userRes.rows[0].password_hash);
        if (!valid) return res.status(401).json({ message: 'Incorrect password' });

        if (fromDate && toDate && new Date(toDate) < new Date(fromDate))
          return res.status(400).json({ message: 'toDate must be after fromDate' });

        // const categories = category === 'all'
        //   ? ['optical', 'rasta', 'io', 'slotstatus', 'health', 'forcepickup']
        //   : [category.toLowerCase()];

        // if (categories.some(cat => !tableMap[cat]))
        //   return res.status(400).json({ message: 'Invalid category' });

        let totalDeletedCount = 0;
        await client.query('BEGIN');

        try {
          // for (const cat of categories) {
            // const table = tableMap[cat];
            // let delQuery = `DELETE FROM ${table} WHERE 1=1`;
            let delQuery = `DELETE FROM unified_alarm_tb_archive WHERE 1=1`;
            
            const params = [];
            let idx = 1;

            if (name) { delQuery += ` AND LOWER("SourceName") = LOWER($${idx++})`; params.push(name); }
            if (fromDate && toDate) {
              delQuery += ` AND COALESCE(
                NULLIF("FirstReportTime", TIMESTAMP '0001-01-01 00:00:00'), "LastReportTime"
              ) BETWEEN $${idx++} AND $${idx++}`;
              params.push(fromDate, toDate);
            }

            const resDel = await client.query(delQuery, params);
            totalDeletedCount += resDel.rowCount;
        //  }

          await client.query('COMMIT');

          await logUserActivity(client)(() => ({
            action: 'ARCHIVE_ALARM_DELETE',
            details: {
              category,
              node_name: name || 'All',
              from_date: fromDate || null,
              to_date: toDate || null,
              deleted_count: totalDeletedCount,
              deleted_by: req.user.username,
            },
            username: req.user.username,
          }))(req, res, () => {});

          res.status(200).json({
            message: totalDeletedCount > 0
              ? `${totalDeletedCount} archived alarms deleted`
              : 'No alarms matched',
            deletedCount: totalDeletedCount,
          });
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        }
      } catch (error) {
        logger.error(`Error deleting archived alarms: ${error.message}`);
        res.status(500).json({ message: 'Failed to delete', error: error.message });
      } finally {
        if (client) client.release();
      }
    });

    
    router.get('/api/archive-alarms/export', authenticateToken, async (req, res) => {
    const { nodeName, category, fromDate, toDate, proceed = 'false' } = req.query;

    const MAX_ALARM_LIMIT = 10000;
    const MAX_MONTHS = 3;

    const clientIp = req.ip || 'unknown';
    let client;

    try {
      client = await pool.connect();

      // ========== Validate Date Range ==========
      if (fromDate && toDate) {
        const from = new Date(fromDate);
        const to = new Date(toDate);

        if (to < from) {
          return res.status(400).json({ message: 'toDate must be after fromDate' });
        }

        const threeMonthsAgo = new Date(to);
        threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - MAX_MONTHS);

        if (from < threeMonthsAgo) {
          return res.status(400).json({
            message: `Export Date range cannot exceed ${MAX_MONTHS} months (90 Days).`,
          });
        }
      }

      const table = 'unified_alarm_tb_archive';

      // ========== Build WHERE clause ==========
      let whereClause = ` WHERE 1=1`;
      const params = [];
      let idx = 1;

      if (nodeName) {
        whereClause += ` AND "SourceName" = $${idx++}`;
        params.push(nodeName);
      }

      if (category) {
        whereClause += ` AND "Category" ILIKE $${idx++}`;
        params.push(category);
      }

      if (fromDate && toDate) {
        whereClause += ` AND COALESCE(
          NULLIF("FirstReportTime", TIMESTAMP '0001-01-01 00:00:00'), "LastReportTime"
        ) BETWEEN $${idx++} AND $${idx++}`;
        params.push(fromDate, toDate);
      }

      // ========== Count total ==========
      const countQuery = `SELECT COUNT(*) AS count FROM ${table} ${whereClause}`;
      const countResult = await client.query(countQuery, params);
      const alarmCount = parseInt(countResult.rows[0].count, 10);

      // ========== Check limit ==========
      if (alarmCount > MAX_ALARM_LIMIT && proceed !== 'true') {
        return res.status(400).json({
          message: `Export exceeds the maximum limit of ${MAX_ALARM_LIMIT} alarms.`,
          totalCount: alarmCount,
          limitExceeded: true,
        });
      }

      // ========== Fetch data ==========
      // let query = `
      //   SELECT 
      //     "AlarmID",
      //     "AlarmName",
      //     "FirstReportTime",
      //     "SourceName",
      //     "Location",
      //     "IPAddress",
      //     "DeviceType",
      //     "Category",
      //     "archived_at"
      //   FROM ${table}
      //   ${whereClause}
      //   ORDER BY "FirstReportTime" DESC
      // `;
       let query = `
      SELECT
        "id",
        "SourceName"      AS node_name,
        "DeviceType"      AS model,       
        "IPAddress"       AS ip_address,      
        "Category"        AS category,
        "AlarmID"         AS alarm_id,
        "Status"          AS status,
        "FirstReportTime" AS timestamp,
        "archived_at"
      FROM unified_alarm_tb_archive
      ${whereClause}
      ORDER BY "FirstReportTime" DESC, "id" DESC
    `;

      if (proceed === 'true') {
        query += ` LIMIT ${MAX_ALARM_LIMIT}`;
      }

      const alarmsResult = await client.query(query, params);

      const allAlarms = alarmsResult.rows.map((a) => ({
        node_name: a.node_name || 'Unknown',
        model: a.model || 'Unknown',
        alarm_id: a.alarm_id || 'N/A',
        status: a.status || 'N/A',
        timestamp: a.timestamp,
        ip_address: a.ip_address || 'N/A',
        // location: a.Location || 'N/A',
        category: a.category || 'N/A',
        archived_at: a.archived_at,
      }));

      // ========== Log activity ==========
      await logUserActivity(client)(() => ({
        action: 'ARCHIVE_ALARM_EXPORT',
        details: JSON.stringify({
          node_name: nodeName || 'All Nodes',
          category: category || 'All',
          from_date: fromDate || null,
          to_date: toDate || null,
          exported_count: allAlarms.length,
          total_count: alarmCount,
          client_ip: clientIp,
          username: req.user?.username,
          timestamp: new Date().toISOString(),
        }),
        username: req.user?.username,
      }))(req, res, () => {});

      // ========== Response ==========
      res.status(200).json({
        alarms: allAlarms,
        totalCount: alarmCount,
        exportedCount: allAlarms.length,
      });

    } catch (err) {
      logger.error(`Export failed: ${err.message}`);
      res.status(500).json({
        message: 'Export failed',
        error: err.message,
      });
    } finally {
      if (client) client.release();
    }
      });

      
// router.get('/api/archive-alarms/export', authenticateToken, async (req, res) => {
    //   const { category } = req.params;
    //   const { nodeName, fromDate, toDate, proceed = 'false' } = req.query;

    //   const MAX_ALARM_LIMIT = 10000;
    //   const MAX_MONTHS = 3;

    //   const clientIp = req.ip || 'unknown';
    //   let client;

    //   try {
    //     client = await pool.connect();

    //     // ✅ Validate date range and limit duration
    //     if (fromDate && toDate) {
    //       const from = new Date(fromDate);
    //       const to = new Date(toDate);

    //       if (to < from) {
    //         return res.status(400).json({ message: 'toDate must be after fromDate' });
    //       }

    //       const threeMonthsAgo = new Date(to);
    //       threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - MAX_MONTHS);

    //       if (from < threeMonthsAgo) {
    //         return res.status(400).json({
    //               message: `Export Date range cannot exceed ${MAX_MONTHS} months (90 Days).`,
    //         });
    //       }
    //     }

    //     let allAlarms = [];
    //     let alarmCount = 0;

    //     // if (category === 'all') {
    //     //   const categories = ['optical', 'rasta', 'io', 'slotstatus', 'health', 'forcepickup'];
    //     //   const categoryDisplayMap = {
    //     //     optical: 'Optical',
    //     //     rasta: 'Rasta',
    //     //     io: 'IO',
    //     //     slotstatus: 'Slot',
    //     //     health: 'Health',
    //     //     forcepickup: 'ForcePickup',
    //     //   };

    //     //   // ✅ Count alarms in all categories
    //     //   const countPromises = categories.map(async (cat) => {
    //     //     const table = tableMap[cat];
    //     //     let countQuery = `SELECT COUNT(*) AS count FROM ${table} WHERE 1=1`;
    //     //     const params = [];
    //     //     let idx = 1;

    //     //     if (nodeName) {
    //     //       countQuery += ` AND LOWER(name) = LOWER($${idx++})`;
    //     //       params.push(nodeName);
    //     //     }
    //     //     if (fromDate && toDate) {
    //     //       countQuery += ` AND "FirstReportTime" BETWEEN $${idx++} AND $${idx++}`;
    //     //       params.push(fromDate, toDate);
    //     //     }

    //     //     const result = await client.query(countQuery, params);
    //     //     return parseInt(result.rows[0].count, 10);
    //     //   });

    //     //   const counts = await Promise.all(countPromises);
    //     //   alarmCount = counts.reduce((a, b) => a + b, 0);

    //     //   // ✅ Enforce max limit unless proceed=true
    //     //   if (alarmCount > MAX_ALARM_LIMIT && proceed !== 'true') {
    //     //     return res.status(400).json({
    //     //       message: `Export exceeds the maximum limit of ${MAX_ALARM_LIMIT} alarms.`,
    //     //       totalCount: alarmCount,
    //     //       limitExceeded: true,
    //     //     });
    //     //   }

    //     //   // ✅ Fetch all alarms with optional limit
    //     //   const results = await Promise.all(
    //     //     categories.map(async (cat) => {
    //     //       const table = tableMap[cat];
    //     //       let query = `
    //     //         SELECT 
    //     //           "SNo", name AS node_name, type, "station_primary_id",
    //     //           "IPAddress" AS ip_address, "AlarmID" AS alarm_id, "Status" AS status,
    //     //           "FirstReportTime" AS timestamp, archived_at
    //     //         FROM ${table} WHERE 1=1
    //     //       `;
    //     //       const params = [];
    //     //       let idx = 1;

    //     //       if (nodeName) {
    //     //         query += ` AND LOWER(name) = LOWER($${idx++})`;
    //     //         params.push(nodeName);
    //     //       }
    //     //       if (fromDate && toDate) {
    //     //         query += ` AND "FirstReportTime" BETWEEN $${idx++} AND $${idx++}`;
    //     //         params.push(fromDate, toDate);
    //     //       }

    //     //       query += ` ORDER BY "FirstReportTime" DESC`;
    //     //       if (proceed !== 'true') query += ` LIMIT ${MAX_ALARM_LIMIT}`;

    //     //       const alarms = await client.query(query, params);
    //     //       return alarms.rows.map(a => ({
    //     //         id: a.SNo,
    //     //         node_name: a.node_name || 'Unknown',
    //     //         type: a.type || 'Unknown',
    //     //         station_id: a.station_primary_id || 'N/A',
    //     //         alarm_id: a.alarm_id,
    //     //         status: a.status,
    //     //         timestamp: a.timestamp,
    //     //         ip_address: a.ip_address,
    //     //         archived_at: a.archived_at,
    //     //         category: categoryDisplayMap[cat],
    //     //       }));
    //     //     })
    //     //   );

    //     //   allAlarms = results.flat();
    //     // } else 

    //       {
    //      // const table = tableMap[category];

    //   //   console.log("/api/archive-alarms/export..........");
    //       // ✅ Count alarms in selected category
    //       let countQuery = `SELECT COUNT(*) AS count FROM alarm_tb_archive WHERE 1=1`;
    //       const countParams = [];
    //       let idx = 1;

    //       if (nodeName) {
    //         countQuery += ` AND LOWER('SourceName') = LOWER($${idx++})`;
    //         countParams.push(nodeName);
    //       }
    //       if (fromDate && toDate) {
    //         countQuery += ` AND "FirstReportTime" BETWEEN $${idx++} AND $${idx++}`;
    //         countParams.push(fromDate, toDate);
    //       }

    //       const countResult = await client.query(countQuery, countParams);
    //       alarmCount = parseInt(countResult.rows[0].count, 10);

    //       // ✅ Enforce max limit unless proceed=true
    //       if (alarmCount > MAX_ALARM_LIMIT && proceed !== 'true') {
    //         return res.status(400).json({
    //           message: `Export exceeds the maximum limit of ${MAX_ALARM_LIMIT} alarms.`,
    //           totalCount: alarmCount,
    //           limitExceeded: true,
    //         });
    //       }

    //       // ✅ Fetch alarms from selected category
    //       // let query = `
    //       //   SELECT 
    //       //     "SNo", name AS node_name, type, "station_primary_id",
    //       //     "IPAddress" AS ip_address, "AlarmID" AS alarm_id, "Status" AS status,
    //       //     "FirstReportTime" AS timestamp, archived_at
    //       //   FROM ${table} WHERE 1=1
    //       // `;

    //       const table = "alarm_tb_archive";

    //        let query = `
    //         SELECT 
    //          "AlarmID","AlarmName","FirstReportTime","SourceName","Location","IPAddress",
    //          "DeviceType","archived_at"
    //         FROM ${table} WHERE 1=1
    //       `;
    //       const queryParams = [];
    //       let queryIdx = 1;

    //       if (nodeName) {
    //         // query += ` AND LOWER('SourceName') = LOWER($${queryIdx++})`;
    //            query += ` AND "SourceName" = $${queryIdx++}`;
    //         queryParams.push(nodeName);
    //       }
    //       if (fromDate && toDate) {
    //         query += ` AND "FirstReportTime" BETWEEN $${queryIdx++} AND $${queryIdx++}`;
    //         queryParams.push(fromDate, toDate);
    //       }

    //       query += ` ORDER BY "FirstReportTime" DESC`;
    //       if (proceed !== 'true') query += ` LIMIT ${MAX_ALARM_LIMIT}`;

    //       const alarmsResult = await client.query(query, queryParams);
    //        //console.log("alarmsResult..",alarmsResult);
    //       allAlarms = alarmsResult.rows.map(a => ({
    //        // id: a.SNo,
    //         node_name: a.SourceName || 'Unknown',
    //         model: a.DeviceType || 'Unknown',
    //        // station_id: a.station_primary_id || 'N/A',
    //         alarm_id: a.AlarmID,
    //         status: a.AlarmName,
    //         timestamp: a.FirstReportTime,
    //         ip_address: a.IPAddress,
    //         archived_at: a.archived_at,
    //         location: a.Location,
    //         // category:
    //         //   category === 'forcepickup'
    //         //     ? 'ForcePickup'
    //         //     : category.charAt(0).toUpperCase() + category.slice(1),
    //       }));
    //     }
    //    // console.log("alarmsResult...........",allAlarms);

    //     // ✅ Log successful export
    //     await logUserActivity(client)(() => ({
    //       action: 'ARCHIVE_ALARM_EXPORT',
    //       details: JSON.stringify({
    //         category,
    //         node_name: nodeName || 'All Nodes',
    //         from_date: fromDate || null,
    //         to_date: toDate || null,
    //         exported_count: allAlarms.length,
    //         client_ip: clientIp,
    //         username: req.user?.username,
    //         timestamp: new Date().toISOString(),
    //       }),
    //       username: req.user?.username,
    //     }))(req, res, () => {});

    //     res.status(200).json({ alarms: allAlarms, totalCount: alarmCount });
    //   } catch (err) {
    //     logger.error(`Export failed for ${category}: ${err.message}`);
    //     res.status(500).json({ message: 'Export failed', error: err.message });
    //   } finally {
    //     if (client) client.release();
    //   }
    // });
   
    // router.get('/api/archive-alarms', authenticateToken, async (req, res) => {
    //   const { category } = req.params;
    //   const { nodeName, fromDate, toDate, page = 1, pageSize = 100 } = req.query;


    //   let client;
    //   try {
    //     client = await pool.connect();

    //     if (fromDate && toDate && new Date(toDate) < new Date(fromDate)) {
    //       return res.status(400).json({ message: 'toDate must be after fromDate' });
    //     }

    //     const pageNum = parseInt(page, 10);
    //     const pageSizeNum = parseInt(pageSize, 10);
    //     if (isNaN(pageNum) || pageNum < 1 || isNaN(pageSizeNum) || pageSizeNum < 1) {
    //       return res.status(400).json({ message: 'Invalid page or pageSize' });
    //     }

    //     let allAlarms = [];
    //     let totalRecords = 0;
    //     let totalPages = 1;

    //     console.log("alarm_tb_archive ....");
       
    //       const table = "alarm_tb_archive";//tableMap[category];
    //       let query = `
    //         SELECT 
    //          "AlarmID","AlarmName","FirstReportTime","SourceName","Location","IPAddress",
    //          "DeviceType","archived_at"
    //         FROM ${table} WHERE 1=1
    //       `;
    //       let countQuery = `SELECT COUNT(*) FROM ${table} WHERE 1=1`;
    //       const params = [], countParams = [];
    //       let idx = 1;

    //       if (nodeName) {
    //         query += ` AND LOWER("SourceName") = LOWER($${idx})`;
    //         countQuery += ` AND LOWER("SourceName") = LOWER($${idx++})`;
    //         params.push(nodeName); countParams.push(nodeName);
    //       }
    //       if (fromDate && toDate) {
    //         query += ` AND "FirstReportTime" BETWEEN $${idx} AND $${idx + 1}`;
    //         countQuery += ` AND "FirstReportTime" BETWEEN $${idx++} AND $${idx++}`;
    //         params.push(fromDate, toDate); countParams.push(fromDate, toDate);
    //       }

    //       const countResult = await client.query(countQuery, countParams);
    //       totalRecords = parseInt(countResult.rows[0].count, 10);

    //       query += ` ORDER BY "FirstReportTime" DESC LIMIT $${idx++} OFFSET $${idx}`;
    //       params.push(pageSizeNum, (pageNum - 1) * pageSizeNum);

    //       const alarmsResult = await client.query(query, params);
    //       //console.log("alarmsResult.....",alarmsResult);
    //       allAlarms = alarmsResult.rows.map(a => ({
    //        // id: a.SNo,
    //         node_name: a.SourceName || 'Unknown',
    //         model: a.DeviceType || 'Unknown',
    //        // station_id: a.station_primary_id || 'N/A',
    //         alarm_id: a.AlarmID,
    //         status: a.AlarmName,
    //         location: a.Location,
    //         timestamp: a.FirstReportTime,
    //         ip_address: a.IPAddress,
    //         archived_at: a.archived_at,
          
    //       }));
    //       totalPages = Math.ceil(totalRecords / pageSizeNum);
    //    // }

    //     res.status(200).json({ alarms: allAlarms, totalRecords, page: pageNum, pageSize: pageSizeNum, totalPages });
    //   } catch (err) {
    //     logger.error(`Error fetching archived ${category} alarms: ${err.message}`);
    //     res.status(500).json({ error: `Failed to fetch archived ${category} alarms`, details: err.message });
    //   } finally {
    //     if (client) client.release();
    //   }
    // });
   
    router.get('/api/archive-alarms', authenticateToken, async (req, res) => {
      const { 
        nodeName, 
        category, 
        fromDate, 
        toDate, 
        page = 1, 
        pageSize = 100,
        sortBy = 'timestamp',
        sortOrder = 'DESC'
      } = req.query;

      let client;

      try {
        client = await pool.connect();

        // Validation
        if (fromDate && toDate && new Date(toDate) < new Date(fromDate)) {
          return res.status(400).json({ message: 'toDate must be after fromDate' });
        }

        const pageNum = parseInt(page, 10);
        const pageSizeNum = parseInt(pageSize, 10);

        if (isNaN(pageNum) || pageNum < 1 || isNaN(pageSizeNum) || pageSizeNum < 1) {
          return res.status(400).json({ message: 'Invalid page or pageSize' });
        }

        // Use the correct archive table
        // Change this if your archive table has a different name
        const table = 'unified_alarm_tb_archive';   // or 'alarm_tb_archive' if you still use the old one

        // Build WHERE clause
        let whereClause = ` WHERE 1=1`;
        const params = [];
        let paramIndex = 1;

        if (nodeName) {
          whereClause += ` AND "SourceName" = $${paramIndex++}`;
          params.push(nodeName);
        }

        if (category) {
          whereClause += ` AND "Category" ILIKE $${paramIndex++}`;
          params.push(category);
        }

        if (fromDate && toDate) {
          whereClause += ` AND COALESCE(
            NULLIF("FirstReportTime", TIMESTAMP '0001-01-01 00:00:00'), "LastReportTime"
          ) BETWEEN $${paramIndex++} AND $${paramIndex++}`;
          params.push(fromDate, toDate);
        }

        // Count total
        const countQuery = `SELECT COUNT(*) AS count FROM ${table} ${whereClause}`;
        const countResult = await client.query(countQuery, params);
        const totalRecords = parseInt(countResult.rows[0].count, 10);
        const totalPages = Math.ceil(totalRecords / pageSizeNum) || 1;

        // Main query
        const query = `
          SELECT
            "id",
            "SourceName"      AS node_name,
            "DeviceType"      AS model,           
            "IPAddress"       AS ip_address,           
            "Category"        AS category,
            "AlarmID"         AS alarm_id,
            "Status"          AS status,
            "FirstReportTime" AS timestamp,
            "archived_at"
          FROM ${table}
          ${whereClause}
          ORDER BY "FirstReportTime" DESC, "id" DESC
          LIMIT $${paramIndex++} OFFSET $${paramIndex}
        `;

        const queryParams = [...params, pageSizeNum, (pageNum - 1) * pageSizeNum];
        const alarmsResult = await client.query(query, queryParams);

        const alarms = alarmsResult.rows.map((row) => ({
          id: row.id,
          node_name: row.node_name || 'Unknown',
          model: row.model || 'Unknown',         
          ip_address: row.ip_address || 'N/A',         
          category: row.category || 'N/A',
          alarm_id: row.alarm_id || 'N/A',
          status: row.status || 'N/A',
          timestamp: row.timestamp,
          archived_at: row.archived_at,
        }));

        res.status(200).json({
          alarms,
          totalRecords,
          page: pageNum,
          pageSize: pageSizeNum,
          totalPages,
        });

      } catch (err) {
        logger.error(`Error fetching archived alarms: ${err.message}`);
        res.status(500).json({
          message: 'Failed to fetch archived alarms',
          error: err.message,
        });
      } finally {
        if (client) client.release();
      }
    });

    router.post("/api/telnet", authenticateToken, async (req, res) => {
      const { nodeId, ipType } = req.body;

      // Validate required fields
      if (!nodeId || !ipType || !["primary", "secondary"].includes(ipType)) {
        logger.error(
          `Invalid request: nodeId and ipType (primary/secondary) are required`
        );
        return res.status(400).json({
          error: "nodeId and ipType (primary or secondary) are required",
        });
      }

      try {
        // Fetch node details (Postgres uses $1 instead of ?)
        const node = await dbGetAsync(
          "SELECT name, primary_ip, secondary_ip, station_primary_id FROM hierarchical_items WHERE id = $1",
          [nodeId]
        );

        if (!node) {
          logger.error(`Node not found for ID: ${nodeId}`);
          return res.status(404).json({ error: "Node not found" });
        }

        const ipAddress =
          ipType === "primary" ? node.primary_ip : node.secondary_ip;

        if (!ipAddress) {
          logger.error(
            `No ${ipType} IP address available for node ID: ${nodeId}`
          );
          return res
            .status(400)
            .json({ error: `No ${ipType} IP address available for this node` });
        }

        // Log Telnet activity using logUserActivity
        await new Promise((resolve, reject) => {
          const logDetails = {
            node_name: node.name,
            ip_type: ipType,
            ip_address: ipAddress,
            station_primary_id: node.station_primary_id || null,
            user_id: req.user?.id,
            username: req.user?.username,
          };

          logUserActivity(pool)((req) => ({
            action: "TELNET_ACCESS",
            details: JSON.stringify(logDetails),
          }))(req, res, (err) => {
            if (err) {
              logger.error(
                `Failed to log Telnet activity for node ID ${nodeId}: ${err.message}`
              );
              reject(err);
            } else {
              resolve();
            }
          });
        });

        res.status(200).json({ message: "Telnet activity logged successfully" });
      } catch (err) {
        logger.error(
          `Error logging Telnet activity for node ID ${nodeId}: ${err.message}`
        );
        res
          .status(500)
          .json({ error: "Failed to log Telnet activity", details: err.message });
      }
    });

    // POST /api/log-activity
    router.post(  "/api/log-activity",
    (req, res, next) => {
      // Check for session-based authentication FIRST
      if (req.session && req.session.user) {
        req.user = {
          id: req.session.user.id,
          username: req.session.user.username,
        };
        next();
        return;
      }

      // Fallback to username from request body (for cases without session)
      if (req.body.username) {
        req.user = {
          id: null,
          username: req.body.username,
        };
        next();
      } else {
        req.user = { id: null, username: "anonymous" };
        next();
      }
    },
    logUserActivity(pool)((req, socket) => ({
      action: req.body.actionType,
      details: req.body.details,
      username: req.user.username,
    })),
    async (req, res) => {
      res.status(200).json({ message: "Activity logged" });
    }
    );

    // GET /api/user-activity-logs
    router.get("/api/user-activity-logs", authenticateToken, async (req, res) => {
    const {
      startDate,
      endDate,
      username,
      actionType,
      page = 1,
      pageSize = 50,
    } = req.query;

    // Build WHERE clause and parameters
    let whereClause = "WHERE 1=1";
    const params = [];
    let paramIndex = 1;

    if (startDate) {
      whereClause += ` AND "timestamp"::date >= $${paramIndex++}`;
      params.push(startDate);
    }
    if (endDate) {
      whereClause += ` AND "timestamp"::date <= $${paramIndex++}`;
      params.push(endDate);
    }
    if (username) {
      whereClause += ` AND "username" = $${paramIndex++}`;
      params.push(username);
    }
    if (actionType) {
      whereClause += ` AND LOWER("action_type") = LOWER($${paramIndex++})`;
      params.push(actionType);
    }

    try {
      // Get all counts with one query
      const countQuery = `
        SELECT
          COUNT(*) AS total,
          COUNT(*) FILTER (WHERE "timestamp"::date = CURRENT_DATE) AS today,
          COUNT(*) FILTER (WHERE "timestamp" >= CURRENT_DATE - INTERVAL '7 days') AS week,
          COUNT(*) FILTER (WHERE "timestamp" >= CURRENT_DATE - INTERVAL '30 days') AS month
        FROM user_activity_logs
        ${whereClause}
      `;
      const countResult = await pool.query(countQuery, params);
      const { total, today, week, month } = countResult.rows[0];
      const totalLogs = parseInt(total, 10) || 0;
      const todayLogs = parseInt(today, 10) || 0;
      const weekLogs = parseInt(week, 10) || 0;
      const monthLogs = parseInt(month, 10) || 0;

      // Get paginated log data
      const logsQuery = `
        SELECT "id", "user_id", "username", "action_type", "details", "ip_address", "timestamp"
        FROM user_activity_logs
        ${whereClause}
        ORDER BY "timestamp" DESC
        LIMIT $${paramIndex++} OFFSET $${paramIndex++}
      `;
      const logsParams = [...params, parseInt(pageSize), (parseInt(page) - 1) * parseInt(pageSize)];
      const logsResult = await pool.query(logsQuery, logsParams);
      const logs = logsResult.rows;

      // Get activity trends for the last 24 hours
      const joinConditions = whereClause.replace("WHERE 1=1", "");
      const trendQuery = `
        SELECT
          hour_series.hour AS time,
          COUNT(ual."id") AS count
        FROM
          generate_series(
            date_trunc('hour', NOW() - INTERVAL '23 hours'),
            date_trunc('hour', NOW()),
            '1 hour'
          ) AS hour_series(hour)
        LEFT JOIN
          user_activity_logs ual ON date_trunc('hour', ual."timestamp") = hour_series.hour
          ${joinConditions}
        GROUP BY
          hour_series.hour
        ORDER BY
          hour_series.hour ASC
      `;
      const trendResult = await pool.query(trendQuery, params);
      const last24Hours = trendResult.rows.map((row) => ({
        time: new Date(row.time).toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        count: parseInt(row.count, 10) || 0,
      }));

      // Send final response
      res.status(200).json({
        logs,
        total: totalLogs,
        todayCount: todayLogs,
        weekCount: weekLogs,
        monthCount: monthLogs,
        activityTrends: last24Hours,
        page: parseInt(page),
        pageSize: parseInt(pageSize),
        totalPages: Math.ceil(totalLogs / pageSize),
      });
    } catch (err) {
      logger.error("Error fetching user activity logs:", err.message);
      res.status(500).json({ error: "Failed to fetch logs" });
    }
    });

    // GET /api/user-activity-logs/export
    router.get("/api/user-activity-logs/export", authenticateToken, async (req, res) => {
    const {
      startDate,
      endDate,
      username,
      actionType,
      page = 1,
      pageSize = 50,
      format = "excel", // Default to excel, allow "pdf"
    } = req.query;

    let whereClause = "WHERE 1=1";
    const params = [];
    let paramIndex = 1;

    if (startDate) {
      whereClause += ` AND "timestamp"::date >= $${paramIndex++}`;
      params.push(startDate);
    }
    if (endDate) {
      whereClause += ` AND "timestamp"::date <= $${paramIndex++}`;
      params.push(endDate);
    }
    if (username) {
      whereClause += ` AND "username" = $${paramIndex++}`;
      params.push(username);
    }
    if (actionType) {
      whereClause += ` AND LOWER("action_type") = LOWER($${paramIndex++})`;
      params.push(actionType);
    }

    const query = `
      SELECT "id", "user_id", "username", "action_type", "details", "ip_address", "timestamp"
      FROM user_activity_logs
      ${whereClause}
      ORDER BY "timestamp" DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;
    const queryParams = [...params, parseInt(pageSize), (parseInt(page) - 1) * parseInt(pageSize)];

    try {
      const logsResult = await pool.query(query, queryParams);
      const logs = logsResult.rows;

      // Log the export activity
      const clientIp = req.ip || req.connection.remoteAddress || "unknown";
      await logUserActivity(pool)((req) => ({
        action: "USER_ACTIVITY_LOG_EXPORT",
        details: {
          exported_count: logs.length,
          start_date: startDate || null,
          end_date: endDate || null,
          username_filter: username || null,
          action_type_filter: actionType || null,
          page: parseInt(page),
          page_size: parseInt(pageSize),
          format: format,
          client_ip: clientIp,
          username: req.user?.username,
          timestamp: getIstTimestamp(),
        },
        username: req.user?.username,
      }))(req, null, (err) => {
        if (err) {
          throw err; // Will be caught in the catch block
        }
      });

      if (format.toLowerCase() === "pdf") {
        // Generate PDF
        const doc = new PDFDocument({ margin: 50 });
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename=user_activity_logs_${getIstTimestamp()}.pdf`
        );
        doc.pipe(res);

        // PDF Title
        doc.fontSize(20).text("User Activity Logs", { align: "center" });
        doc.moveDown();

        // Table Headers
        const tableTop = 100;
        const colWidths = {
          id: 50,
          user_id: 80,
          username: 100,
          action_type: 100,
          details: 150,
          ip_address: 80,
          timestamp: 100,
        };
        let x = 50;
        doc.fontSize(10).font("Helvetica-Bold");
        Object.keys(colWidths).forEach((key) => {
          doc.text(key.replace("_", " ").toUpperCase(), x, tableTop, {
            width: colWidths[key],
            align: "left",
          });
          x += colWidths[key];
        });
        doc.moveDown();

        // Table Rows
        doc.font("Helvetica");
        let y = tableTop + 20;
        logs.forEach((log) => {
          x = 50;
          Object.keys(colWidths).forEach((key) => {
            const value = log[key] ? log[key].toString().substring(0, 20) : "-";
            doc.text(value, x, y, { width: colWidths[key], align: "left" });
            x += colWidths[key];
          });
          y += 20;
          if (y > 700) {
            doc.addPage();
            y = 50;
            x = 50;
            doc.font("Helvetica-Bold");
            Object.keys(colWidths).forEach((key) => {
              doc.text(key.replace("_", " ").toUpperCase(), x, y, {
                width: colWidths[key],
                align: "left",
              });
              x += colWidths[key];
            });
            doc.moveDown();
            y += 20;
            doc.font("Helvetica");
          }
        });

        doc.end();
      } else {
        // Excel (JSON) export
        res.status(200).json({ logs });
      }
    } catch (err) {
      // Log the failure
      const clientIp = req.ip || req.connection.remoteAddress || "unknown";
      await logUserActivity(pool)((req) => ({
        action: "USER_ACTIVITY_LOG_EXPORT_FAILED",
        details: {
          start_date: startDate || null,
          end_date: endDate || null,
          username_filter: username || null,
          action_type_filter: actionType || null,
          page: parseInt(page),
          page_size: parseInt(pageSize),
          format: format,
          error_type: err.name || "unknown",
          error_message: err.message,
          client_ip: clientIp,
          user_id: req.user?.id,
          username: req.user?.username,
          timestamp: getIstTimestamp(),
        },
        username: req.user?.username,
      }))(req, null, (err) => {
        if (err) {
          logger.error(`Failed to log USER_ACTIVITY_LOG_EXPORT_FAILED: ${err.message}`);
        }
      });

      logger.error("Error exporting user activity logs:", err.message);
      res.status(500).json({ error: "Failed to export logs" });
    }
    });


    return router;
    };
