require("dotenv").config();
const express = require("express");
const cors = require("cors");
const ping = require("ping");
const { Pool } = require("pg");
const { promisify } = require("util");
const routes = require("./routes");
const path = require("path");
const { performance } = require("perf_hooks");
const http = require("http");
const { Server } = require("socket.io");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");
const os = require("os");
const fs = require("fs");
const moment = require("moment-timezone");
const rateLimit = require("express-rate-limit");
const logger = require("./logger");
const { logUserActivity } = require("./logActivity");
const cron = require('node-cron');
const { Client } = require("pg");
const nodemailer = require("nodemailer");
const crypto = require("crypto");


// Hardcoded array of allowed MAC addresses
const ALLOWED_MACS = ["anypc"];

// MAC Address Detection
function getServerMacAddress() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (
        iface.family === "IPv4" &&
        !iface.internal &&
        iface.mac &&
        iface.mac !== "00:00:00:00:00:00"
      ) {
        return iface.mac.toLowerCase();
      }
    }
  }
  return null;
}

// Constants for retry logic
// const PORT = 5000;
// const RETRY_INTERVAL = 10000; // 10 seconds
// const MAX_RETRIES = 5;

// Perform MAC check first
let isMacAuthorized = false;
const serverMac = getServerMacAddress();

if (ALLOWED_MACS.includes(serverMac) || ALLOWED_MACS.includes("anypc")) {
  isMacAuthorized = true;
} else {
  logger.error("Unauthorized PC detected", `MAC: ${serverMac || "None"}`);
  setInterval(() => {}, 1000); // Keep process alive
}

if (isMacAuthorized) {
  const app = express();
  const server = http.createServer(app);
  const snmp = require("./snmp");

  // Load OIDs from JSON file
  const oidsData = require("./oids.js");
  app.locals.oidsData = oidsData;

  const JWT_SECRET =
    process.env.JWT_SECRET ||
    "afe9bafd9ffddae3bb2d4daefd22db22120fe296c407c9d00e775d42072c6c18a55ce8908104ea7d88ca4a7d90c1bd87d0ea5fba99dcf48764d76756fe80171b";

  const getIstTimestamp = () =>
    moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss");

  // Function to get the server's IP address
  function getServerIpAddress() {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name]) {
        if (iface.family === "IPv4" && !iface.internal) {
          return iface.address;
        }
      }
    }
    return "0.0.0.0";
  }

  const serverIp = getServerIpAddress();

  const io = new Server(server, {
      cors: {
        origin: [`http://${serverIp}:3000`],
        methods: ["GET", "POST", "PATCH", "DELETE"],
        credentials: true,
      },
  });

    // PostgreSQL Database setup
  async function createDatabaseIfNotExists() {
      const tempPool = new Pool({
        host: process.env.DB_HOST || "localhost",
        port: process.env.DB_PORT || 5432,
        user: process.env.DB_USER || "postgres",
        password: process.env.DB_PASSWORD || "teamlink",
        database: "postgres", // Connect to default 'postgres' database to check/create
        // connectionTimeoutMillis: 60000, // 60 seconds
        // idleTimeoutMillis: 60000,
        // max: 20, // Increase pool size for large queries        
      });

      try {
        const client = await tempPool.connect();
        try {
          const res = await client.query(
            "SELECT 1 FROM pg_database WHERE datname = $1",
            ["hblnms"]
          );
          if (res.rowCount === 0) {
            await client.query("CREATE DATABASE hblnms");
            // logger.info("Database 'reactnms' created successfully.");
          } else {
            // logger.info("Database 'reactnms' already exists.");
          }
        } finally {
          client.release();
        }
      } catch (err) {
        logger.error(`Error creating database: ${err.message}`);
        throw err;
      } finally {
        await tempPool.end();
      }
  }

    const path = require("path");
    const pgBinPath = path.join(__dirname, 'pgsql', 'bin');
    process.env.PATH = `${pgBinPath};${process.env.PATH}`; // So pg executables are found

    const pool = new Pool({
      host: "localhost",
      port: 5432,
      user: "postgres",
      password: "teamlink",
      database: "hblnms",
      // connectionTimeoutMillis: 60000, // 60 seconds
      // idleTimeoutMillis: 60000,
      // max: 20, // Increase pool size for large queries      
    });


  // Initialize database and tables
  (async () => {
    try {
      await createDatabaseIfNotExists();
      const client = await pool.connect();
      try {
        logger.info("Connected to DB/Server...");
        await initializeTables();
        // initiatePingProcess();
        // startPingLoop();
        const snmpModule = snmp(pool, io, logUserActivity, authorizePrivilege, deviceCache);
        app.use("/api/snmp", authenticateToken, snmpModule.router);
        snmpModule.startTrapListener();
      } finally {
        client.release();
      }
    } catch (err) {
      logger.error(`Error during database initialization: ${err.message}`);
      process.exit(1);
    }
  })();

    async function initializeTables() {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        //console.log("hierarchical_items");

  
  

  // Create users table
          // --- USERS TABLE ---
        await client.query(`
          CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            "userId" TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            full_name TEXT,
            email TEXT UNIQUE,
            role TEXT DEFAULT 'user',
            created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
            is_active BOOLEAN DEFAULT TRUE,
            privilege_level TEXT DEFAULT 'LP',
            is_admin BOOLEAN DEFAULT FALSE,
            reset_token TEXT,
            reset_expires BIGINT
          )
        `);

              
        await insertDefaultAdmin(client);


          // Create user_activity_logs table
      await client.query(`
        CREATE TABLE IF NOT EXISTS user_activity_logs (
          id SERIAL PRIMARY KEY,
          user_id TEXT, -- Corresponds to the 'userId' in the users table
          username TEXT NOT NULL,
          action_type TEXT NOT NULL,
          details TEXT,
          ip_address TEXT,
          timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
          )
      `);
        // Create hierarchical_items table
        await client.query(`
              CREATE TABLE IF NOT EXISTS hierarchical_items (
            "id" SERIAL PRIMARY KEY,
            "name" TEXT NOT NULL,
            "type" TEXT NOT NULL,
            "description" TEXT,
            "parent_id" INTEGER,
            "community" TEXT,
            "snmpversion" TEXT,
            "ip_address" TEXT,
            "x_coordinate" DOUBLE PRECISION,
            "y_coordinate" DOUBLE PRECISION,
            "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            "device_type" TEXT,
            "device_model" TEXT,
            "division_name" TEXT,
            CONSTRAINT unique_name_type UNIQUE ("name"),
            CONSTRAINT unique_ip_address UNIQUE ("ip_address")
            )
        `);


      await insertInitialRootLocation(client);



      await client.query(`
        CREATE TABLE IF NOT EXISTS aspect_tb (
          "id" SERIAL PRIMARY KEY,
          "Name" TEXT NOT NULL,
          "IpAddress" TEXT NOT NULL,
          "Type" TEXT NOT NULL,
          "model" TEXT NOT NULL,
          "input_name1" TEXT,
          "input_name2" TEXT,
          "input_name3" TEXT,
          "input_name4" TEXT,
          "input_name5" TEXT,
          "input_name6" TEXT,
          "input_name7" TEXT,
          "input_name8" TEXT,
          "output_name1" TEXT,
          "output_name2" TEXT,
          "output_name3" TEXT,
          "output_name4" TEXT,
          "output_name5" TEXT,
          "output_name6" TEXT,
          "output_name7" TEXT,
          "output_name8" TEXT
          )
      `);

      await client.query(`
        CREATE TABLE IF NOT EXISTS connecting_tb (
          "id" SERIAL PRIMARY KEY,
          "Name" TEXT NOT NULL,
          "IpAddress" TEXT NOT NULL,
          "AlarmName" TEXT NOT NULL,
          "port1_device" TEXT,
          "port2_device" TEXT,
          "port3_device" TEXT,
          "port4_device" TEXT,
          "port5_device" TEXT,
          "port6_device" TEXT,
          "port7_device" TEXT,
          "port8_device" TEXT,
          "port1_no" TEXT,
          "port2_no" TEXT,
          "port3_no" TEXT,
          "port4_no" TEXT,
          "port5_no" TEXT,
          "port6_no" TEXT,
          "port7_no" TEXT,
          "port8_no" TEXT
          )
      `);


        // Create alarm_log table
      await client.query(`
        CREATE TABLE IF NOT EXISTS alarm_tb (
          "id" SERIAL PRIMARY KEY,
          "AlarmID" TEXT NOT NULL,
          "AlarmLevel" TEXT NOT NULL,
          "AlarmName" TEXT NOT NULL,
          "FirstReportTime" TEXT NOT NULL,
          "LastReportTime" TEXT NOT NULL,
          "SourceName" TEXT NOT NULL,
          "Location" TEXT NOT NULL,
          "Stn_Location_from" TEXT NOT NULL,
          "Stn_Location_to" TEXT NOT NULL,
          "IPAddress" TEXT NOT NULL,
          "DeviceType" TEXT NOT NULL,
          "AlarmStatus" TEXT NOT NULL,
          "OperationStatus" TEXT NOT NULL,
          "time_duration" TEXT NOT NULL
          )
      `);

    // Create alarm_log table
      await client.query(`
        CREATE TABLE IF NOT EXISTS hourly_alarm_log (
          "id" SERIAL PRIMARY KEY,
          "AlarmID" TEXT NOT NULL,
          "AlarmLevel" TEXT NOT NULL,
          "AlarmName" TEXT NOT NULL,
          "FirstReportTime" TEXT NOT NULL,       
          "SourceName" TEXT NOT NULL,
          "Location" TEXT NOT NULL,
          "Stn_Location_from" TEXT NOT NULL,
          "Stn_Location_to" TEXT NOT NULL,
          "IPAddress" TEXT NOT NULL,
          "DeviceType" TEXT NOT NULL
          )
      `);

  await client.query(`CREATE EXTENSION IF NOT EXISTS timescaledb;`);

      // Create alarm_tb_archive table  //"SNo" SERIAL,
      await client.query(`
        CREATE TABLE IF NOT EXISTS alarm_tb_archive (
        
          "id" SERIAL,
          "AlarmID" TEXT NOT NULL,
          "AlarmLevel" TEXT NOT NULL,
          "AlarmName" TEXT NOT NULL,
          "FirstReportTime" TEXT NOT NULL,
          "LastReportTime" TEXT NOT NULL,
          "SourceName" TEXT NOT NULL,
          "Location" TEXT NOT NULL,
          "Stn_Location_from" TEXT NOT NULL,
          "Stn_Location_to" TEXT NOT NULL,
          "IPAddress" TEXT NOT NULL,
          "DeviceType" TEXT NOT NULL,
          "AlarmStatus" TEXT NOT NULL,
          "OperationStatus" TEXT NOT NULL,
          "time_duration" TEXT NOT NULL,
          "archived_at" TIMESTAMP NOT NULL,
          PRIMARY KEY ("id", "FirstReportTime")
        );
      `);

    await client.query(`
        CREATE TABLE IF NOT EXISTS unified_alarm_tb_archive (       
          "id" SERIAL ,
          "Name" TEXT NOT NULL, 
          "IPAddress" TEXT NOT NULL,
          "DeviceType" TEXT NOT NULL,        
          "AlarmID" TEXT NOT NULL,       
          "Status" TEXT NOT NULL,
          "Category" TEXT NOT NULL,
          "FirstReportTime" TIMESTAMP NOT NULL, 
          "archived_at" TIMESTAMP NOT NULL,
          PRIMARY KEY ("id", "FirstReportTime")         
        );
      `);

      await client.query(`
        CREATE TABLE IF NOT EXISTS unified_alarm_tb (
        "id" SERIAL ,
          "Name" TEXT NOT NULL, 
          "IPAddress" TEXT NOT NULL,
          "DeviceType" TEXT NOT NULL,        
          "AlarmID" TEXT NOT NULL,       
          "Status" TEXT NOT NULL,
          "Category" TEXT NOT NULL,
          "FirstReportTime" TIMESTAMP NOT NULL, 
          "archived_at" TIMESTAMP NOT NULL,
          PRIMARY KEY ("id", "FirstReportTime")         
        );
      `);




    
      await client.query(`
      SELECT create_hypertable(
        'unified_alarm_tb',
        'FirstReportTime',
        chunk_time_interval => INTERVAL '1 month',
        if_not_exists => TRUE
      );
      `);

      await client.query(`
      SELECT create_hypertable(
        'unified_alarm_tb_archive',
        'FirstReportTime',
        chunk_time_interval => INTERVAL '1 month',
        if_not_exists => TRUE
      );
      `);



      await client.query(`
        DO $$
        BEGIN
          IF NOT EXISTS (
            SELECT 1
            FROM pg_proc p
            JOIN pg_namespace n ON p.pronamespace = n.oid
            WHERE n.nspname = 'public'
              AND p.proname = 'archive_all_alarms'
          ) THEN

            EXECUTE $sql$
              CREATE PROCEDURE archive_all_alarms()
              LANGUAGE plpgsql
              AS $proc$
              DECLARE
                archived_count BIGINT := 0;
                total_count BIGINT;
                excess_count BIGINT;
                table_limit BIGINT := 100000;
              BEGIN

                -----------------------------------------------------------------
                -- UNIFIED ALARM TABLE
                -----------------------------------------------------------------
                RAISE NOTICE 'Starting archive process for unified_alarm_tb...';


                -----------------------------------------------------------------
                -- STEP 1: Archive alarms older than 365 days
                -----------------------------------------------------------------
                INSERT INTO unified_alarm_tb_archive (
                  "Name",
                  "IPAddress",
                  "DeviceType",
                  "AlarmID",
                  "Status",
                  "Category",
                  "FirstReportTime",
                  "archived_at"
                )
                SELECT
                  "Name",
                  "IPAddress",
                  "DeviceType",
                  "AlarmID",
                  "Status",
                  "Category",
                  "FirstReportTime",
                  NOW()
                FROM unified_alarm_tb
                WHERE "FirstReportTime" < NOW() - INTERVAL '365 days';

                GET DIAGNOSTICS archived_count = ROW_COUNT;


                DELETE FROM unified_alarm_tb
                WHERE "FirstReportTime" < NOW() - INTERVAL '365 days';


                RAISE NOTICE
                  'Archived % old alarms from unified_alarm_tb.',
                  archived_count;


                -----------------------------------------------------------------
                -- STEP 2: Check active table size
                -----------------------------------------------------------------
                SELECT COUNT(*)
                INTO total_count
                FROM unified_alarm_tb;


                -----------------------------------------------------------------
                -- STEP 3: Archive oldest records if limit is exceeded
                -----------------------------------------------------------------
                IF total_count > table_limit THEN

                  excess_count := total_count - table_limit;

                  RAISE NOTICE
                    'Table limit exceeded. Moving % oldest alarms.',
                    excess_count;


                  INSERT INTO unified_alarm_tb_archive (
                    "Name",
                    "IPAddress",
                    "DeviceType",
                    "AlarmID",
                    "Status",
                    "Category",
                    "FirstReportTime",
                    "archived_at"
                  )
                  SELECT
                    "Name",
                    "IPAddress",
                    "DeviceType",
                    "AlarmID",
                    "Status",
                    "Category",
                    "FirstReportTime",
                    NOW()
                  FROM unified_alarm_tb
                  ORDER BY "FirstReportTime" ASC
                  LIMIT excess_count;


                  DELETE FROM unified_alarm_tb
                  WHERE "id" IN (
                    SELECT "id"
                    FROM unified_alarm_tb
                    ORDER BY "FirstReportTime" ASC
                    LIMIT excess_count
                  );


                  RAISE NOTICE
                    'Archived % excess alarms from unified_alarm_tb.',
                    excess_count;

                END IF;


                -----------------------------------------------------------------
                -- COMPLETED
                -----------------------------------------------------------------
                RAISE NOTICE
                  'Completed archive_all_alarms() successfully.';

              END;
              $proc$;
            $sql$;

          END IF;
        END
        $$;
      `);

      await client.query(`
        DO $$
        BEGIN

          IF NOT EXISTS (
            SELECT 1
            FROM pg_proc p
            JOIN pg_namespace n ON p.pronamespace = n.oid
            WHERE n.nspname = 'public'
              AND p.proname = 'cleanup_archives'
          ) THEN

            EXECUTE $sql$
              CREATE PROCEDURE cleanup_archives()
              LANGUAGE plpgsql
              AS $proc$
              DECLARE
                deleted_count BIGINT;
              BEGIN

                -----------------------------------------------------------------
                -- DELETE OLD ARCHIVED ALARMS
                -----------------------------------------------------------------
                DELETE FROM unified_alarm_tb_archive
                WHERE "FirstReportTime" < NOW() - INTERVAL '2 years';


                GET DIAGNOSTICS deleted_count = ROW_COUNT;


                RAISE NOTICE
                  'Deleted % old rows from unified_alarm_tb_archive.',
                  deleted_count;


                RAISE NOTICE
                  'Completed cleanup_archives() successfully.';

              END;
              $proc$;

            $sql$;

          END IF;

        END
        $$;
      `);


  {
    
        // await client.query(`
        // SELECT create_hypertable(
        // 'forcepickup_alarm_tb_archive',
        // 'FirstReportTime',
        // chunk_time_interval => INTERVAL '1 month',
        // if_not_exists => TRUE
        // );
        // `);

      
        // await client.query(`
        // SELECT create_hypertable(
        //   'slotstatus_tb_archive',
        //   'FirstReportTime',
        //   chunk_time_interval => INTERVAL '1 month',
        //   if_not_exists => TRUE
        // );
        // `);

        // await client.query(`
        // SELECT create_hypertable(
        //   'status_tb_archive',
        //   'FirstReportTime',
        //   chunk_time_interval => INTERVAL '1 month',
        //   if_not_exists => TRUE
        // );
        // `);

      
        // Create indexes for performance
        // await client.query(`
        // CREATE INDEX IF NOT EXISTS idx_alarm_tb_first_report_time ON alarm_tb ("FirstReportTime");
        // CREATE INDEX IF NOT EXISTS idx_alarm_tb_ip_address ON alarm_tb ("IPAddress");

        // CREATE INDEX IF NOT EXISTS idx_optical_alarm_tb_first_report_time ON optical_alarm_tb ("FirstReportTime");
        // CREATE INDEX IF NOT EXISTS idx_optical_alarm_tb_ip_address ON optical_alarm_tb ("IPAddress");

        // CREATE INDEX IF NOT EXISTS idx_rasta_alarm_tb_first_report_time ON rasta_alarm_tb ("FirstReportTime");
        // CREATE INDEX IF NOT EXISTS idx_rasta_alarm_tb_ip_address ON rasta_alarm_tb ("IPAddress");

        // CREATE INDEX IF NOT EXISTS idx_slotstatus_tb_first_report_time ON slotstatus_tb ("FirstReportTime");
        // CREATE INDEX IF NOT EXISTS idx_slotstatus_tb_ip_address ON slotstatus_tb ("IPAddress");

        // CREATE INDEX IF NOT EXISTS idx_status_tb_first_report_time ON status_tb ("FirstReportTime");
        // CREATE INDEX IF NOT EXISTS idx_status_tb_ip_address ON status_tb ("IPAddress");

        // -- Indexes for archive tables
        // CREATE INDEX IF NOT EXISTS idx_alarm_tb_archive_first_report_time ON alarm_tb_archive ("FirstReportTime");
        // CREATE INDEX IF NOT EXISTS idx_alarm_tb_archive_ip_address ON alarm_tb_archive ("IPAddress");

        // CREATE INDEX IF NOT EXISTS idx_optical_alarm_tb_archive_first_report_time ON optical_alarm_tb_archive ("FirstReportTime");
        // CREATE INDEX IF NOT EXISTS idx_optical_alarm_tb_archive_ip_address ON optical_alarm_tb_archive ("IPAddress");

        // CREATE INDEX IF NOT EXISTS idx_rasta_alarm_tb_archive_first_report_time ON rasta_alarm_tb_archive ("FirstReportTime");
        // CREATE INDEX IF NOT EXISTS idx_rasta_alarm_tb_archive_ip_address ON rasta_alarm_tb_archive ("IPAddress");

        // CREATE INDEX IF NOT EXISTS idx_slotstatus_tb_archive_first_report_time ON slotstatus_tb_archive ("FirstReportTime");
        // CREATE INDEX IF NOT EXISTS idx_slotstatus_tb_archive_ip_address ON slotstatus_tb_archive ("IPAddress");

        // CREATE INDEX IF NOT EXISTS idx_status_tb_archive_first_report_time ON status_tb_archive ("FirstReportTime");
        // CREATE INDEX IF NOT EXISTS idx_status_tb_archive_ip_address ON status_tb_archive ("IPAddress");

        // CREATE INDEX IF NOT EXISTS idx_hierarchical_items_ip_address ON hierarchical_items ("ip_address");
        // `);

        // Create combined procedure only if it doesn’t exist
      //   await client.query(`
      // DO $$
      // BEGIN
      //   IF NOT EXISTS (
      //     SELECT 1
      //     FROM pg_proc p
      //     JOIN pg_namespace n ON p.pronamespace = n.oid
      //     WHERE n.nspname = 'public'
      //     AND p.proname = 'archive_all_alarms'
      //   ) THEN
      //     EXECUTE $sql$
      //       CREATE PROCEDURE archive_all_alarms()
      //       LANGUAGE plpgsql
      //       AS $proc$
      //       DECLARE
      //         archived_count INT := 0;
      //         total_count BIGINT;
      //         excess_count BIGINT;
      //         table_limit INT := 100000;
      //       BEGIN

      //         -----------------------------------------------------------------
      //         -- 1️⃣ OPTICAL ALARM TABLE
      //         -----------------------------------------------------------------
      //         RAISE NOTICE 'Archiving optical_alarm_tb...';

      //         INSERT INTO optical_alarm_tb_archive (
      //           "name",
      //           "type",
      //           "station_primary_id",
      //           "AlarmID",
      //           "Status",
      //           "FirstReportTime",
      //           "IPAddress",
      //           "archived_at"
      //         )
      //         SELECT
      //           NULL AS "name",
      //           NULL AS "type",
      //           NULL AS "station_primary_id",
      //           "AlarmID",
      //           "Status",
      //           "FirstReportTime",
      //           "IPAddress",
      //           NOW() AS "archived_at"
      //         FROM optical_alarm_tb
      //         WHERE "FirstReportTime" < NOW() - INTERVAL '365 days';

      //         GET DIAGNOSTICS archived_count = ROW_COUNT;

      //         DELETE FROM optical_alarm_tb
      //         WHERE "FirstReportTime" < NOW() - INTERVAL '365 days';

      //         RAISE NOTICE 'Archived % old optical alarms.', archived_count;

      //         SELECT COUNT(*) INTO total_count FROM optical_alarm_tb;
      //         IF total_count > table_limit THEN
      //           excess_count := total_count - table_limit;

      //           INSERT INTO optical_alarm_tb_archive (
      //             "name",
      //             "type",
      //             "station_primary_id",
      //             "AlarmID",
      //             "Status",
      //             "FirstReportTime",
      //             "IPAddress",
      //             "archived_at"
      //           )
      //           SELECT
      //             NULL AS "name",
      //             NULL AS "type",
      //             NULL AS "station_primary_id",
      //             "AlarmID",
      //             "Status",
      //             "FirstReportTime",
      //             "IPAddress",
      //             NOW() AS "archived_at"
      //           FROM optical_alarm_tb
      //           ORDER BY "FirstReportTime" ASC
      //           LIMIT excess_count;

      //           DELETE FROM optical_alarm_tb
      //           WHERE "SNo" IN (
      //             SELECT "SNo"
      //             FROM optical_alarm_tb
      //             ORDER BY "FirstReportTime" ASC
      //             LIMIT excess_count
      //           );

      //           RAISE NOTICE 'Archived % excess optical alarms.', excess_count;
      //         END IF;

      //         -----------------------------------------------------------------
      //         -- 2️⃣ ALARM_TB
      //         -----------------------------------------------------------------
      //         RAISE NOTICE 'Archiving alarm_tb...';

      //         INSERT INTO alarm_tb_archive (
      //           "name",
      //           "type",
      //           "station_primary_id",
      //           "AlarmID",
      //           "Status",
      //           "FirstReportTime",
      //           "IPAddress",
      //           "archived_at"
      //         )
      //         SELECT
      //           NULL AS "name",
      //           NULL AS "type",
      //           NULL AS "station_primary_id",
      //           "AlarmID",
      //           "Status",
      //           "FirstReportTime",
      //           "IPAddress",
      //           NOW() AS "archived_at"
      //         FROM alarm_tb
      //         WHERE "FirstReportTime" < NOW() - INTERVAL '365 days';

      //         GET DIAGNOSTICS archived_count = ROW_COUNT;

      //         DELETE FROM alarm_tb
      //         WHERE "FirstReportTime" < NOW() - INTERVAL '365 days';

      //         RAISE NOTICE 'Archived % old alarms from alarm_tb.', archived_count;

      //         SELECT COUNT(*) INTO total_count FROM alarm_tb;
      //         IF total_count > table_limit THEN
      //           excess_count := total_count - table_limit;

      //           INSERT INTO alarm_tb_archive (
      //             "name",
      //             "type",
      //             "station_primary_id",
      //             "AlarmID",
      //             "Status",
      //             "FirstReportTime",
      //             "IPAddress",
      //             "archived_at"
      //           )
      //           SELECT
      //             NULL AS "name",
      //             NULL AS "type",
      //             NULL AS "station_primary_id",
      //             "AlarmID",
      //             "Status",
      //             "FirstReportTime",
      //             "IPAddress",
      //             NOW() AS "archived_at"
      //           FROM alarm_tb
      //           ORDER BY "FirstReportTime" ASC
      //           LIMIT excess_count;

      //           DELETE FROM alarm_tb
      //           WHERE "SNo" IN (
      //             SELECT "SNo"
      //             FROM alarm_tb
      //             ORDER BY "FirstReportTime" ASC
      //             LIMIT excess_count
      //           );

      //           RAISE NOTICE 'Archived % excess alarms from alarm_tb.', excess_count;
      //         END IF;

      //         -----------------------------------------------------------------
      //         -- 3️⃣ RASTA_ALARM_TB
      //         -----------------------------------------------------------------
      //         RAISE NOTICE 'Archiving rasta_alarm_tb...';

      //         INSERT INTO rasta_alarm_tb_archive (
      //           "name",
      //           "type",
      //           "station_primary_id",
      //           "AlarmID",
      //           "Status",
      //           "FirstReportTime",
      //           "IPAddress",
      //           "archived_at"
      //         )
      //         SELECT
      //           NULL AS "name",
      //           NULL AS "type",
      //           NULL AS "station_primary_id",
      //           "AlarmID",
      //           "Status",
      //           "FirstReportTime",
      //           "IPAddress",
      //           NOW() AS "archived_at"
      //         FROM rasta_alarm_tb
      //         WHERE "FirstReportTime" < NOW() - INTERVAL '365 days';

      //         GET DIAGNOSTICS archived_count = ROW_COUNT;

      //         DELETE FROM rasta_alarm_tb
      //         WHERE "FirstReportTime" < NOW() - INTERVAL '365 days';

      //         RAISE NOTICE 'Archived % old alarms from rasta_alarm_tb.', archived_count;

      //         SELECT COUNT(*) INTO total_count FROM rasta_alarm_tb;
      //         IF total_count > table_limit THEN
      //           excess_count := total_count - table_limit;

      //           INSERT INTO rasta_alarm_tb_archive (
      //             "name",
      //             "type",
      //             "station_primary_id",
      //             "AlarmID",
      //             "Status",
      //             "FirstReportTime",
      //             "IPAddress",
      //             "archived_at"
      //           )
      //           SELECT
      //             NULL AS "name",
      //             NULL AS "type",
      //             NULL AS "station_primary_id",
      //             "AlarmID",
      //             "Status",
      //             "FirstReportTime",
      //             "IPAddress",
      //             NOW() AS "archived_at"
      //           FROM rasta_alarm_tb
      //           ORDER BY "FirstReportTime" ASC
      //           LIMIT excess_count;

      //           DELETE FROM rasta_alarm_tb
      //           WHERE "SNo" IN (
      //             SELECT "SNo"
      //             FROM rasta_alarm_tb
      //             ORDER BY "FirstReportTime" ASC
      //             LIMIT excess_count
      //           );

      //           RAISE NOTICE 'Archived % excess alarms from rasta_alarm_tb.', excess_count;
      //         END IF;

      //        -----------------------------------------------------------------
      //         -- 4️⃣ STATUS_TB
      //         -----------------------------------------------------------------
      //         RAISE NOTICE 'Archiving status_tb...';

      //         INSERT INTO status_tb_archive (
      //           "station_primary_id",
      //           "name",
      //           "type",
      //           "IPAddress",
      //           "AlarmID",
      //           "Status",
      //           "FirstReportTime",
      //           "archived_at"
      //         )
      //         SELECT
      //           "station_primary_id",
      //           "name",
      //           "type",
      //           "IPAddress",
      //           "AlarmID",
      //           "Status",
      //           "FirstReportTime",
      //           NOW() AS "archived_at"
      //         FROM status_tb
      //         WHERE "FirstReportTime" < NOW() - INTERVAL '365 days';

      //         GET DIAGNOSTICS archived_count = ROW_COUNT;

      //         DELETE FROM status_tb
      //         WHERE "FirstReportTime" < NOW() - INTERVAL '365 days';

      //         RAISE NOTICE 'Archived % old entries from status_tb.', archived_count;

      //         SELECT COUNT(*) INTO total_count FROM status_tb;
      //         IF total_count > table_limit THEN
      //           excess_count := total_count - table_limit;

      //           INSERT INTO status_tb_archive (
      //             "station_primary_id",
      //             "name",
      //             "type",
      //             "IPAddress",
      //             "AlarmID",
      //             "Status",
      //             "FirstReportTime",
      //             "archived_at"
      //           )
      //           SELECT
      //             "station_primary_id",
      //             "name",
      //             "type",
      //             "IPAddress",
      //             "AlarmID",
      //             "Status",
      //             "FirstReportTime",
      //             NOW() AS "archived_at"
      //           FROM status_tb
      //           ORDER BY "FirstReportTime" ASC
      //           LIMIT excess_count;

      //           DELETE FROM status_tb
      //           WHERE "SNo" IN (
      //             SELECT "SNo"
      //             FROM status_tb
      //             ORDER BY "FirstReportTime" ASC
      //             LIMIT excess_count
      //           );

      //           RAISE NOTICE 'Archived % excess entries from status_tb.', excess_count;
      //         END IF;

      //         -----------------------------------------------------------------
      //         -- 5️⃣ SLOTSTATUS_TB
      //         -----------------------------------------------------------------
      //         RAISE NOTICE 'Archiving slotstatus_tb...';

      //         INSERT INTO slotstatus_tb_archive (
      //           "AlarmID",
      //           "Status",
      //           "FirstReportTime",
      //           "IPAddress",
      //           "archived_at"
      //         )
      //         SELECT
      //           "AlarmID",
      //           "Status",
      //           "FirstReportTime",
      //           "IPAddress",
      //           NOW() AS "archived_at"
      //         FROM slotstatus_tb
      //         WHERE "FirstReportTime" < NOW() - INTERVAL '365 days';

      //         GET DIAGNOSTICS archived_count = ROW_COUNT;

      //         DELETE FROM slotstatus_tb
      //         WHERE "FirstReportTime" < NOW() - INTERVAL '365 days';

      //         RAISE NOTICE 'Archived % old entries from slotstatus_tb.', archived_count;

      //         SELECT COUNT(*) INTO total_count FROM slotstatus_tb;
      //         IF total_count > table_limit THEN
      //           excess_count := total_count - table_limit;

      //           INSERT INTO slotstatus_tb_archive (
      //             "AlarmID",
      //             "Status",
      //             "FirstReportTime",
      //             "IPAddress",
      //             "archived_at"
      //           )
      //           SELECT
      //             "AlarmID",
      //             "Status",
      //             "FirstReportTime",
      //             "IPAddress",
      //             NOW() AS "archived_at"
      //           FROM slotstatus_tb
      //           ORDER BY "FirstReportTime" ASC
      //           LIMIT excess_count;

      //           DELETE FROM slotstatus_tb
      //           WHERE "SNo" IN (
      //             SELECT "SNo"
      //             FROM slotstatus_tb
      //             ORDER BY "FirstReportTime" ASC
      //             LIMIT excess_count
      //           );

      //           RAISE NOTICE 'Archived % excess entries from slotstatus_tb.', excess_count;
      //         END IF;  

      //         RAISE NOTICE '✅ Completed archive_all_alarms() for all tables.';
      //       END;
      //       $proc$;
      //     $sql$;
      //   END IF;
      // END
      // $$;
      //  `);

        // Create cleanup procedure
      //   await client.query(`
      //    DO $$
      //      BEGIN
      //   IF NOT EXISTS (
      //     SELECT 1
      //     FROM pg_proc p
      //     JOIN pg_namespace n ON p.pronamespace = n.oid
      //     WHERE n.nspname = 'public'
      //     AND p.proname = 'cleanup_archives'
      //   ) THEN
      //     EXECUTE $sql$
      //       CREATE PROCEDURE cleanup_archives()
      //       LANGUAGE plpgsql
      //       AS $proc$
      //       DECLARE
      //         deleted_count INT;
      //       BEGIN
      //         -- Optical alarm archive
      //         DELETE FROM optical_alarm_tb_archive WHERE "FirstReportTime" < NOW() - INTERVAL '2 years';
      //         GET DIAGNOSTICS deleted_count = ROW_COUNT;
      //         RAISE NOTICE 'Deleted % rows from optical_alarm_tb_archive.', deleted_count;

      //         -- Alarm archive
      //         DELETE FROM alarm_tb_archive WHERE "FirstReportTime" < NOW() - INTERVAL '2 years';
      //         GET DIAGNOSTICS deleted_count = ROW_COUNT;
      //         RAISE NOTICE 'Deleted % rows from alarm_tb_archive.', deleted_count;

      //         -- Rasta alarm archive
      //         DELETE FROM rasta_alarm_tb_archive WHERE "FirstReportTime" < NOW() - INTERVAL '2 years';
      //         GET DIAGNOSTICS deleted_count = ROW_COUNT;
      //         RAISE NOTICE 'Deleted % rows from rasta_alarm_tb_archive.', deleted_count;

      //         -- Status archive
      //         DELETE FROM status_tb_archive WHERE "FirstReportTime" < NOW() - INTERVAL '2 years';
      //         GET DIAGNOSTICS deleted_count = ROW_COUNT;
      //         RAISE NOTICE 'Deleted % rows from status_tb_archive.', deleted_count;

      //         -- Slotstatus archive
      //         DELETE FROM slotstatus_tb_archive WHERE "FirstReportTime" < NOW() - INTERVAL '2 years';
      //         GET DIAGNOSTICS deleted_count = ROW_COUNT;
      //         RAISE NOTICE 'Deleted % rows from slotstatus_tb_archive.', deleted_count;

      //         RAISE NOTICE '✅ Completed cleanup_archives() for all archive tables.';
      //       END;
      //       $proc$;
      //     $sql$;
      //   END IF;
      // END $$;
      // `);
        }
        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK");
        logger.error(`Error initializing tables: ${err.message}`);
        throw err;
      } finally {
        client.release();
      }
    }


      async function insertDefaultAdmin(client) {
      const DEFAULT_USER_ID = "production";
      const DEFAULT_PASSWORD = "engineers";
      const DEFAULT_NAME = "Production Admin";

      try {
        // Check if the default admin already exists
        const check = await client.query(
          `SELECT id FROM users WHERE "userId" = $1`,
          [DEFAULT_USER_ID]
        );

        if (check.rowCount > 0) {
          return; // already exists
        }

        const hashedPassword = await bcrypt.hash(DEFAULT_PASSWORD, 10);

        await client.query(
          `INSERT INTO users 
            ("userId", password_hash, full_name, privilege_level, is_admin, is_active)
          VALUES ($1, $2, $3, 'HP', TRUE, TRUE)`,
          [DEFAULT_USER_ID, hashedPassword, DEFAULT_NAME]
        );

        logger.info(`Default admin user '${DEFAULT_USER_ID}' created successfully.`);
      } catch (err) {
        logger.error(`Error inserting default admin: ${err.message}`);
        throw err;
      }
    }
  // const cron = require("node-cron");
  // const { Client } = require("pg");

  // Schedule alarm archiving and cleanup every 5 minutes
  cron.schedule("*/5 * * * *", async () => {

  const client = new Client({
    host: process.env.DB_HOST || "localhost",
    port: process.env.DB_PORT || 5432,
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD || "teamlink",
    database: "hblnms",
  });

  try {

    await client.connect();

    logger.info("🕒 Starting alarm archiving job...");


    // ------------------------------------------------------------
    // 1. Archive alarms from unified_alarm_tb
    // ------------------------------------------------------------

    logger.info("→ Running archive_all_alarms()...");

    await client.query("CALL archive_all_alarms();");

    logger.info("✅ archive_all_alarms() completed");


    // ------------------------------------------------------------
    // 2. Delete old records from unified_alarm_tb_archive
    // ------------------------------------------------------------

    logger.info("→ Running cleanup_archives()...");

    await client.query("CALL cleanup_archives();");

    logger.info("✅ cleanup_archives() completed");


    logger.info(
      "🎯 Alarm archiving and cleanup job completed successfully."
    );

  } catch (error) {

    logger.error(
      `💥 Alarm archiving job failed: ${error.message}`
    );

  } finally {

    await client.end();

  }

  }, {
  scheduled: true,
  timezone: "Asia/Kolkata"
  });


  logger.info(
  "🕒 Alarm archiving job scheduled to run every 5 minutes."
  );


  // Schedule the optical alarm archiving job every 5 minutes
  // cron.schedule("*/5 * * * *", async () => {
  //   const client = new Client({
  //     host: process.env.DB_HOST || "localhost",
  //     port: process.env.DB_PORT || 5432,
  //     user: process.env.DB_USER || "postgres",
  //     password: process.env.DB_PASSWORD || "teamlink",
  //     database: "reactnms",
  //   });

  //   try {
  //     await client.connect();
  //     logger.info("🕒 Starting combined alarm archiving job...");

  //     // 1️⃣ Call the combined archiving procedure
  //     logger.info("→ Running archive_all_alarms() ...");
  //     await client.query("CALL archive_all_alarms()");
  //     logger.info("✅ Completed archive_all_alarms()");

  //     // 2️⃣ Call the cleanup procedure to remove 2+ year old records
  //     logger.info("→ Running cleanup_archives() ...");
  //     await client.query("CALL cleanup_archives()");
  //     logger.info("✅ Completed cleanup_archives()");

  //     logger.info("🎯 Alarm archiving and cleanup job completed successfully.");
  //   } catch (error) {
  //     logger.error(`💥 Error in alarm archiving job: ${error.message}`);
  //   } finally {
  //     await client.end();
  //   }
  // });



// // Schedule node-cron task to run archive_oldest_alarm every hour
// cron.schedule('0 * * * *', async () => {
//   const client = await pool.connect();
//   try {
//     logger.info('Running node-cron task to archive oldest alarm...');
//     await client.query('CALL archive_oldest_alarm();');
//     logger.info('node-cron task completed: Archived oldest alarm if count > 500.');
//   } catch (err) {
//     logger.error(`node-cron task error: ${err.message}`);
//   } finally {
//     client.release();
//   }
// }, {
//   scheduled: true,
//   timezone: 'Asia/Kolkata' // Match your IST timezone
// });
// logger.info('node-cron task scheduled to run every hour at minute 0.');


  
  // async function initializeDeviceCatalog(client) {
  //   try {
  //     const result = await client.query(
  //       "SELECT id FROM device_catalog WHERE name = 'Mux' AND parent_id IS NULL"
  //     );
  //     if (result.rows.length === 0) {
  //       const insertMux = await client.query(
  //         "INSERT INTO device_catalog (name, parent_id) VALUES ('Mux', NULL) RETURNING id"
  //       );
  //       const muxId = insertMux.rows[0].id;
  //       await client.query(
  //         "INSERT INTO device_catalog (name, parent_id) VALUES ('FNMUX CENTRAL UNIT', $1)",
  //         [muxId]
  //       );
  //       await client.query(
  //         "INSERT INTO device_catalog (name, parent_id) VALUES ('FNMUX FIELD UNIT', $1)",
  //         [muxId]
  //       );
  //     } else {
  //       const muxId = result.rows[0].id;
  //       const countResult = await client.query(
  //         "SELECT COUNT(*) as count FROM device_catalog WHERE parent_id = $1",
  //         [muxId]
  //       );
  //       if (parseInt(countResult.rows[0].count) === 0) {
  //         await client.query(
  //           "INSERT INTO device_catalog (name, parent_id) VALUES ('FNMUX CENTRAL UNIT', $1)",
  //           [muxId]
  //         );
  //         await client.query(
  //           "INSERT INTO device_catalog (name, parent_id) VALUES ('FNMUX FIELD UNIT', $1)",
  //           [muxId]
  //         );
  //       }
  //     }
  //   } catch (err) {
  //     logger.error(`Error initializing device catalog: ${err.message}`);
  //     throw err;
  //   }
  // }

  async function insertInitialRootLocation(client) {
    const rootLocationName = "root";
    const checkRootQuery =
      "SELECT COUNT(*) as count FROM hierarchical_items WHERE name = $1 AND type = $2";
    const insertRootQuery = `
      INSERT INTO hierarchical_items (name, type, description)
      VALUES ($1, $2, $3)
      ON CONFLICT ON CONSTRAINT unique_name_type
      DO NOTHING
      RETURNING id, name, type, description
    `;
    const verifyRootQuery =
      "SELECT id, name, type, description FROM hierarchical_items WHERE name = $1 AND type = $2";

    try {
      // Check if root location exists
      // logger.info("Checking for existing 'root' location...");
      const result = await client.query(checkRootQuery, [
        rootLocationName,
        "location",
      ]);
      const count = parseInt(result.rows[0].count, 10);
      // logger.info(`Found ${count} 'root' location(s) in hierarchical_items.`);

      if (count === 0) {
        // logger.info("Inserting 'root' location...");
        const rootValues = [
          rootLocationName,
          "location",
          "Initial root location",
        ];
        const insertResult = await client.query(insertRootQuery, rootValues);
        if (insertResult.rowCount > 0) {
          // logger.info(
          //   `Successfully inserted 'root' location: ${JSON.stringify(
          //     insertResult.rows[0]
          //   )}`
          // );
        } else {
          // logger.warn(
          //   "'root' location insertion skipped due to conflict or no action taken."
          // );
        }
      } else {
        // logger.info("Initial 'root' location already exists, skipping insertion.");
      }

      // Verify the root location exists
      // logger.info("Verifying 'root' location presence...");
      const verifyResult = await client.query(verifyRootQuery, [
        rootLocationName,
        "location",
      ]);
      if (verifyResult.rowCount > 0) {
        // logger.info(
        //   `'root' location verified: ${JSON.stringify(verifyResult.rows[0])}`
        // );
      } else {
        logger.error(
          "'root' location not found after attempted insertion or check."
        );
        throw new Error("'root' location not found in hierarchical_items.");
      }
    } catch (err) {
      logger.error(`Error in insertInitialRootLocation: ${err.message}`, {
        stack: err.stack,
      });
      throw err; // Re-throw to ensure the transaction rolls back
    }
  }

  const externals = {
    GLOBAL_PING_RESULTS: [],
    IS_PINGING_IN_PROGRESS: false,
  };


  // Check if there is an active network interface
  function isNicActive() {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name]) {
        if (
          iface.family === 'IPv4' &&
          !iface.internal &&
          iface.address &&
          iface.mac &&
          iface.mac !== '00:00:00:00:00:00'
        ) {
          return true; // Valid NIC detected
        }
      }
    }
    logger.warn('No active NIC detected.');
    return false;
  }

  // Promisify database methods (not needed for pg, using async/await directly)
  const dbAllAsync = async (query, params = []) => {
    const result = await pool.query(query, params);
    return result.rows;
  };

  const dbRunAsync = async (query, params = []) => {
    await pool.query(query, params);
  };

  const dbGetAsync = async (query, params = []) => {
    const result = await pool.query(query, params);
    return result.rows[0] || null;
  };

  // Middleware
  app.use(
    cors({
      origin: [`http://${serverIp}:3000`],
      credentials: true,
    })
  );
  
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  app.use(cookieParser());

  const ACTIVE_TOKENS = {};

  // Authentication Middleware
  const authenticateToken = (req, res, next) => {
    const token = req.cookies.authToken;
    if (!token) {
      return res.status(401).json({ message: "No token provided." });
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
      if (err) {
        logger.error("Token verification error:", err.message);
        return res.status(401).json({ message: "Invalid or expired token." });
      }
      const userId = user.id;
      if (!ACTIVE_TOKENS[userId] || ACTIVE_TOKENS[userId] !== token) {
        return res.status(401).json({ message: "Session Expired." });
      }
      req.user = user;
      next();
    });
  };

  // Privilege Authorization Middleware
  const authorizePrivilege = (requiredPrivilege) => {
    return (req, res, next) => {
      if (!req.user || !req.user.privilege_level) {
        return res.status(401).json({ message: "Unauthorized: User information not found." });
      }
      const userPrivilege = req.user.privilege_level;
      if (userPrivilege === requiredPrivilege) {
        next();
      } else {
        return res.status(403).json({
          message: `Requires High privileges to perform this action. Contact Admin`,
        });
      }
    };
  };

  app.get('/api/health', async (req, res) => {
    try {
      //await pool.query('SELECT 1 AS test');
      const interfaces = os.networkInterfaces();
      const isNetworkActive = Object.values(interfaces).some((ifaces) =>
        ifaces.some((iface) => iface.family === 'IPv4' && !iface.internal && iface.address)
      );
      if (!isNetworkActive) {
        return res.status(503).json({ status: 'error', message: 'Network interface down' });
      }
      res.status(200).json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
      });
    } catch (error) {
      logger.error('Health check failed:', error.message);
      res.status(503).json({ status: 'error', message: 'Service unavailable', issues: ['database'] });
    }
  });

  // app.get('/api/nodeNames', authenticateToken, async (req, res) => {
  //   try {
  //     const nodeNames = await dbAllAsync("SELECT DISTINCT name FROM hierarchical_items WHERE type = 'device'");
  //     res.status(200).json(nodeNames.map(row => row.name));
  //   } catch (error) {
  //     logger.error(`Error fetching node names: ${error.message}`);
  //     res.status(500).json({ message: 'Failed to fetch node names' });
  //   }
  // });

  app.get('/api/nodeNames', authenticateToken, async (req, res) => {
  try {
   
    // Adjust the column name according to your real table structure
    // Common column names: model, device_model, type, device_type, etc.
    const rows = await dbAllAsync(`
      SELECT DISTINCT 
        name, 
        device_model,
        device_type             
      FROM hierarchical_items 
      WHERE type = 'device'
      ORDER BY name
    `);

   // console.log("rows..........",rows);
    // Return array of objects instead of plain strings
    res.status(200).json(
      rows.map(row => ({
        name: row.name,
        device_model: (row.device_model || '').toString().trim() // e.g. "neon5600", "5022", "tansylite"
        // device_type: row.device_type || ''
      }))
    );
  } catch (error) {
    logger.error(`Error fetching node names: ${error.message}`);
    res.status(500).json({ message: 'Failed to fetch node names' });
  }
});


  app.post("/login", async (req, res) => {
    const { username, password, forceLogin } = req.body;
    const clientIp = req.ip || req.connection.remoteAddress || "unknown";

    try {
      const userResult = await pool.query(
        `SELECT id, "userId", password_hash, role, privilege_level, is_admin, is_active 
        FROM users 
        WHERE "userId" = $1`,
        [username]
      );
      const user = userResult.rows[0];

      if (!user || !user.is_active) {
        await logUserActivity(pool)(() => ({
          action: "LOGIN_INVALID_USER",
          details: {
            attempted_username: username || "unknown",
            client_ip: clientIp,
            user_exists: !!user,
            is_active: user ? user.is_active : false,
          },
          username: username || "unknown",
        }))(req, res, () => {});
        return res.status(401).json({ message: "Invalid UserID or password" });
      }

      const passwordMatch = await bcrypt.compare(password, user.password_hash);
      if (!passwordMatch) {
        await logUserActivity(pool)(() => ({
          action: "LOGIN_PASSWORD_MISMATCH",
          details: {
            username: username,
            client_ip: clientIp,
            user_id: user.id,
          },
          username: username,
        }))(req, res, () => {});
        return res.status(401).json({ message: "Invalid UserID or password" });
      }

      const userId = user.id;
      const payload = {
        id: userId,
        username: user.userId,
        role: user.role,
        privilege_level: user.privilege_level,
        is_admin: user.is_admin,
      };

      const token = req.cookies.authToken;
      let loginDetails = {
        username: user.userId,
        client_ip: clientIp,
        user_id: user.id,
      };

      if (ACTIVE_TOKENS[userId]) {
        try {
          jwt.verify(ACTIVE_TOKENS[userId], JWT_SECRET);
          if (token && ACTIVE_TOKENS[userId] === token) {
            loginDetails.session = "Re-authenticated";
            res.cookie("authToken", token, {
              httpOnly: true,
              secure: false,
              sameSite: "lax",
            });
          } else if (forceLogin) {
            delete ACTIVE_TOKENS[userId];
            loginDetails.session = "Force login - existing session cleared";
          } else {
            await logUserActivity(pool)(() => ({
              action: "FORCE_LOGIN",
              details: {
                username: user.userId,
                client_ip: clientIp,
                user_id: user.id,
                reason: "User already logged in from another session",
              },
              username: user.userId,
            }))(req, res, () => {});

            if (token) res.clearCookie("authToken");
            return res.status(409).json({
              message: "User is already logged in from another session.",
              alreadyLoggedIn: true,
            });
          }
        } catch (err) {
          delete ACTIVE_TOKENS[userId];
          loginDetails.session = "Invalid token cleared";
        }
      } else {
        loginDetails.session = "New session";
      }

      if (!loginDetails.session?.includes("Re-authenticated")) {
        const newToken = jwt.sign(payload, JWT_SECRET);
        ACTIVE_TOKENS[userId] = newToken;
        res.cookie("authToken", newToken, {
          httpOnly: true,
          secure: false,
          sameSite: "lax",
        });
      }

      await logUserActivity(pool)(() => ({
        action: "LOGIN_SUCCESS",
        details: loginDetails,
        username: user.userId,
      }))(req, res, () => {});

      return res.status(200).json({ message: "Login successful", user: payload });
    } catch (error) {
      logger.error(`Login error for username: ${username}:`, error.message);
      return res.status(500).json({ message: "Login failed", error: error.message });
    }
  });


  app.post("/register", async (req, res) => {
    const { userId, password, name } = req.body;

    if (!userId || !password || !name) {
      return res.status(400).json({ message: "UserID, password, and name are required" });
    }

    try {
      // Check if a *real* admin exists (ignore system default "production")
      const adminExistsResult = await pool.query(
        `SELECT "id" FROM users WHERE "is_admin" = TRUE AND "userId" != 'production' LIMIT 1`
      );
      const adminExists = adminExistsResult.rows[0];

      // Count total users
      const userCountResult = await pool.query(`SELECT COUNT(*) as count FROM users`);
      const userCount = parseInt(userCountResult.rows[0].count, 10);

      if (!adminExists) {
        const hashedPassword = await bcrypt.hash(password, 10);
        const insertAdminResult = await pool.query(
          `INSERT INTO users ("userId", "password_hash", "full_name", "privilege_level", "is_admin") 
          VALUES ($1, $2, $3, $4, $5) 
          RETURNING *`,
          [userId, hashedPassword, name, "HP", true]
        );
        const newAdmin = insertAdminResult.rows[0];

        await logUserActivity(pool)(() => ({
          action: req.body.source
            ? `REGISTER_USER_${req.body.source.toUpperCase()}`
            : "REGISTER_USER",
          details: {
            userId: newAdmin.userId,
            full_name: newAdmin.full_name,
            is_admin: true,
            source: req.body.source || null,
          },
          username: newAdmin.userId,
        }))(req, res, () => {});

        return res.status(201).json({ message: "Admin registered successfully!", user: newAdmin });
      }

      if (userCount >= 10) {
        return res.status(403).json({ message: "Maximum user limit reached!" });
      }

      // Check for existing user
      const existingUserResult = await pool.query(
        `SELECT * FROM users WHERE "userId" = $1`,
        [userId]
      );
      if (existingUserResult.rows[0]) {
        return res.status(409).json({ message: "UserID already taken" });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const newUserResult = await pool.query(
        `INSERT INTO users ("userId", "password_hash", "full_name", "privilege_level", "is_admin") 
        VALUES ($1, $2, $3, $4, $5) 
        RETURNING *`,
        [userId, hashedPassword, name, "LP", false]
      );
      const newUser = newUserResult.rows[0];

      await logUserActivity(pool)(() => ({
        action: req.body.source
          ? `REGISTER_USER_${req.body.source.toUpperCase()}`
          : "REGISTER_USER",
        details: {
          userId: newUser.userId,
          full_name: newUser.full_name,
          is_admin: false,
          source: req.body.source || null,
        },
        username: newUser.userId,
      }))(req, res, () => {});

      return res.status(201).json({ message: "User registered successfully!", user: newUser });
    } catch (error) {
      logger.error("Registration error:", error.message);
      return res.status(500).json({ message: "Server error during registration" });
    }
  });

  app.post("/logout", async (req, res, next) => {
    const token = req.cookies.authToken;
    let userId = null;
    let username = "unknown";
    let decoded = null;

    if (token) {
      try {
        decoded = jwt.verify(token, JWT_SECRET);
        userId = decoded.id;
        username = decoded.username;
      } catch (err) {
        logger.error("Token verification error:", err.message);
      }
    }

    const isCredentialChange = req.body?.reason === 'credentialChange';

    try {
        //  DO NOT LOG ANYTHING for credential changes
        if (isCredentialChange) {
            // console.log(`🔄 Credential Change Logout - No LOGOUT_SUCCESS logged for user: ${username}`);
        } 
        else {
            // Only log for normal user logout
            await logUserActivity(pool)(() => ({
                action: "LOGOUT_SUCCESS",
                details: { 
                    username, 
                    userId: userId || null,
                    reason: "Normal logout"
                },
                username,
            }))(req, res, () => {});
        }
    } catch (err) {
        logger.error("Error logging logout activity:", err.message);
    }

    if (userId && ACTIVE_TOKENS[userId]) {
      delete ACTIVE_TOKENS[userId];
    }
    res.clearCookie("authToken");

    return res.status(200).json({ message: "Logged out successfully." });
  });
  

  app.get("/api/check-admin", async (req, res) => {
    try {
      // Ignore the system default admin "production"
      const admin = await dbGetAsync(
        `SELECT id FROM users WHERE is_admin = TRUE AND "userId" != 'production' LIMIT 1`
      );
      res.status(200).json({ adminExists: !!admin });
    } catch (error) {
      logger.error("Error checking admin:", error.message);
      res.status(500).json({ message: "Server error" });
    }
  });

  app.get("/api/server-ip", (req, res) => {
    const serverIp = getServerIpAddress();
    res.status(200).json({ ip: serverIp });
  });

  const restrictToAdmin = (req, res, next) => {
    if (!req.user || !req.user.is_admin) {
      return res.status(403).json({ message: "Access restricted to admin users only" });
    }
    next();
  };

  const protectedRoutes = express.Router();
  protectedRoutes.use(authenticateToken);

  protectedRoutes.post("/update-userID", async (req, res) => {
    const userId = req.user?.id;
    if (!userId) {
      logger.error("No user ID from token");
      return res.status(401).json({ message: "Unauthorized: No user ID found" });
    }
    const { currentUserID, newUserID } = req.body;
    if (!currentUserID || !newUserID) {
      return res.status(400).json({ message: "Current and new UserID are required" });
    }
    try {
      const user = await dbGetAsync(`SELECT "userId" FROM users WHERE id = $1`, [userId]);
      if (!user) return res.status(404).json({ message: "User not found" });
      if (user.userId !== currentUserID) return res.status(401).json({ message: "Incorrect current UserID" });
      const existingUser = await dbGetAsync(`SELECT * FROM users WHERE "userId" = $1`, [newUserID]);
      if (existingUser) return res.status(409).json({ message: "UserID already taken" });
      await dbRunAsync(`UPDATE users SET "userId" = $1 WHERE id = $2`, [newUserID, userId]);
        // === Log Activity BEFORE clearing token ===
        await logUserActivity(pool)(() => ({
            action: "UPDATE_USERID",
            details: {
                old_userId: currentUserID,
                new_userId: newUserID,
                user_id: userId,
            },
            username: currentUserID,   // Use old username for logging
        }))(req, res, () => {});
      delete ACTIVE_TOKENS[userId];
      res.clearCookie("authToken");
      return res.status(200).json({ message: "UserID updated successfully, Logged out for security reasons..." });
    } catch (error) {
      logger.error("Error updating UserID:", error.message);
      return res.status(500).json({ message: "Failed to update UserID", error: error.message });
    }
  });

  protectedRoutes.post("/update-password", async (req, res) => {
    const userId = req.user?.id;
    if (!userId) {
      logger.error("No user ID from token");
      return res.status(401).json({ message: "Unauthorized: No user ID found" });
    }

    const { currentPassword, newPassword, confirmNewPassword } = req.body;
    if (!currentPassword || !newPassword || !confirmNewPassword)
      return res.status(400).json({ message: "All password fields are required" });
    if (newPassword !== confirmNewPassword)
      return res.status(400).json({ message: "New passwords do not match" });
    if (newPassword.length < 5)
      return res.status(400).json({ message: "New password must be at least 5 characters" });
    if (currentPassword === newPassword)
      return res.status(400).json({ message: "New password must differ from current" });

    try {
      const user = await dbGetAsync("SELECT password_hash FROM users WHERE id = $1", [userId]);
      if (!user) return res.status(404).json({ message: "User not found" });

      const passwordMatch = await bcrypt.compare(currentPassword, user.password_hash);
      if (!passwordMatch)
        return res.status(401).json({ message: "Incorrect current password" });

      const hashedNewPassword = await bcrypt.hash(newPassword, 10);
      await dbRunAsync("UPDATE users SET password_hash = $1 WHERE id = $2", [hashedNewPassword, userId]);
  // === Log Activity BEFORE clearing token ===
        await logUserActivity(pool)(() => ({
            action: "UPDATE_PASSWORD",
            details: {
                user_id: userId,
                username: req.user?.username,
            },
            username: user.userId,
        }))(req, res, () => {});
      delete ACTIVE_TOKENS[userId];
      res.clearCookie("authToken");
      return res.status(200).json({ message: "Password updated successfully, Logging out for security reasons..." });
    } catch (error) {
      logger.error("Error updating password:", error.message);
      return res.status(500).json({ message: "Failed to update password", error: error.message });
    }
  });

  protectedRoutes.use("/admin", restrictToAdmin);

  protectedRoutes.get("/admin/users", async (req, res) => {
    try {
      const users = await dbAllAsync(
        `SELECT id, "userId", full_name, privilege_level, is_admin, is_active FROM users`
      );
      res.status(200).json(users);
    } catch (error) {
      logger.error("Error fetching users:", error.message);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  protectedRoutes.post("/admin/reset-user", async (req, res) => {
    const { userId, newUserId, newPassword, adminPassword } = req.body;
    const adminId = req.user.id;

    if (!userId || (!newUserId && !newPassword) || !adminPassword) {
      return res.status(400).json({ message: "User ID, at least one field to reset, and admin password are required" });
    }

    try {
      const admin = await dbGetAsync("SELECT password_hash FROM users WHERE id = $1", [adminId]);
      const passwordMatch = await bcrypt.compare(adminPassword, admin.password_hash);
      if (!passwordMatch) return res.status(401).json({ message: "Incorrect admin password" });

      const user = await dbGetAsync("SELECT id, \"userId\" FROM users WHERE id = $1", [userId]);
      if (!user) return res.status(404).json({ message: "User not found" });

      const updates = [];
      const values = [];
      let details = [];

      if (newUserId) {
        const existingUser = await dbGetAsync(`SELECT id FROM users WHERE "userId" = $1`, [newUserId]);
        if (existingUser && existingUser.id !== userId) {
          return res.status(409).json({ message: "New UserID already taken" });
        }
        updates.push(`"userId" = $1`);
        values.push(newUserId);
        details.push(`"UserID" changed to ${newUserId}`);
      }

      if (newPassword) {
        const hashedPassword = await bcrypt.hash(newPassword, 10);
        updates.push("password_hash = $" + (values.length + 1));
        values.push(hashedPassword);
        details.push("Password reset");
      }

      if (updates.length === 0)
        return res.status(400).json({ message: "No changes specified" });

      const istTimestamp = getIstTimestamp();
      updates.push(`updated_at = $${values.length + 1}`);
      values.push(istTimestamp);
      values.push(userId);

      await dbRunAsync(`UPDATE users SET ${updates.join(", ")} WHERE id = $${values.length}`, values);
      delete ACTIVE_TOKENS[userId];

      await logUserActivity(pool)(() => ({
        action: "RESET_USER_CREDENTIALS",
        details: {
          target_user_id: userId,
          target_userId: user.userId,
          changes: details.join("; "),
          admin_id: adminId,
          admin_userId: req.user.username,
        },
        username: req.user.username,
      }))(req, null, (err) => {
        if (err) logger.error(`Failed to log RESET_USER_CREDENTIALS: ${err.message}`);
      });

      res.status(200).json({ message: "User credentials reset successfully" });
    } catch (error) {
      logger.error("Error resetting user:", error.message);
      res.status(500).json({ message: "Failed to reset user credentials" });
    }
  });

  // PATCH /admin/toggle-user-active/:userId
  protectedRoutes.patch("/admin/toggle-user-active/:userId", async (req, res) => {
    const { userId } = req.params;
    const { adminPassword } = req.body;
    const adminId = req.user.id;

    if (!adminPassword) {
      return res.status(400).json({ message: "Admin password is required" });
    }

    try {
      // Verify admin password
      const admin = await dbGetAsync(
        `SELECT "password_hash" FROM users WHERE "id" = $1 AND "is_admin" = TRUE`,
        [adminId]
      );
      if (!admin) {
        return res.status(401).json({ message: "Admin not found" });
      }
      const passwordMatch = await bcrypt.compare(adminPassword, admin.password_hash);
      if (!passwordMatch) {
        return res.status(401).json({ message: "Incorrect admin password" });
      }

      // Verify target user exists
      const user = await dbGetAsync(
        `SELECT "is_active", "userId" FROM users WHERE "id" = $1`,
        [userId]
      );
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const newStatus = !user.is_active;
      await dbRunAsync(
        `UPDATE users SET "is_active" = $1 WHERE "id" = $2`,
        [newStatus, userId]
      );

      // Log the activity
      await logUserActivity(pool)(() => ({
        action: "TOGGLE_USER_ACTIVE",
        details: {
          target_user_id: userId,
          target_userId: user.userId,
          new_status: newStatus ? "active" : "inactive",
          admin_id: adminId,
          admin_userId: req.user.username,
        },
        username: req.user.username, // Admin's username
      }))(req, null, (err) => {
        if (err) {
          logger.error(`Failed to log TOGGLE_USER_ACTIVE: ${err.message}`);
        }
      });

      if (!newStatus) {
        delete ACTIVE_TOKENS[userId];
      }

      res.status(200).json({
        message: `User ${newStatus ? "activated" : "deactivated"} successfully`,
      });
    } catch (error) {
      logger.error("Error toggling user status:", error.message);
      res.status(500).json({ message: "Failed to toggle user status" });
    }
  });

  // DELETE /admin/delete-user
  protectedRoutes.delete("/admin/delete-user", async (req, res) => {
    const { userId, adminPassword } = req.body;
    const token = req.cookies.authToken;

    if (!token) {
      return res.status(401).json({ message: "No token provided." });
    }

    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      if (!decoded.is_admin) {
        return res.status(403).json({ message: "Unauthorized: Admin access required." });
      }

      if (userId === decoded.id) {
        return res.status(400).json({ message: "You cannot delete yourself." });
      }

      // Verify admin password
      const admin = await dbGetAsync(
        `SELECT "password_hash" FROM users WHERE "id" = $1 AND "is_admin" = TRUE`,
        [decoded.id]
      );
      if (!admin) {
        return res.status(401).json({ message: "Unauthorized: Admin not found." });
      }
      const passwordMatch = await bcrypt.compare(adminPassword, admin.password_hash);
      if (!passwordMatch) {
        return res.status(401).json({ message: "Incorrect admin password" });
      }

      // Check if user exists
      const userToDelete = await dbGetAsync(
        `SELECT "id", "is_admin", "userId" FROM users WHERE "id" = $1`,
        [userId]
      );
      if (!userToDelete) {
        return res.status(404).json({ message: "User not found." });
      }

      // Prevent deletion of the last admin
      const adminCount = await dbGetAsync(
        `SELECT COUNT(*) as count FROM users WHERE "is_admin" = TRUE`
      );
      if (userToDelete.is_admin && adminCount.count <= 1) {
        return res.status(400).json({ message: "Cannot delete the last admin user." });
      }

      // Delete the user
      await dbRunAsync(`DELETE FROM users WHERE "id" = $1`, [userId]);

      // Log the activity
      await logUserActivity(pool)(() => ({
        action: "DELETE_USER",
        details: {
          target_user_id: userId,
          target_userId: userToDelete.userId,
          admin_id: decoded.id,
          admin_userId: decoded.username,
        },
        username: decoded.username, // Admin's username
      }))(req, null, (err) => {
        if (err) {
          logger.error(`Failed to log DELETE_USER: ${err.message}`);
        }
      });

      // Clear any active tokens for the deleted user
      if (ACTIVE_TOKENS[userId]) {
        delete ACTIVE_TOKENS[userId];
      }

      return res.status(200).json({ message: "User deleted successfully." });
    } catch (error) {
      logger.error("Error deleting user:", error.message);
      if (error.name === "JsonWebTokenError") {
        return res.status(401).json({ message: "Invalid token." });
      }
      return res.status(500).json({ message: "Server error during user deletion." });
    }
  });

  // PATCH /admin/update-privilege/:userId
  protectedRoutes.patch("/admin/update-privilege/:userId", async (req, res) => {
  const { userId } = req.params;
  const { privilegeLevel, adminPassword } = req.body;
  const adminId = req.user.id;

  if (!privilegeLevel || !["LP", "HP"].includes(privilegeLevel)) {
    return res.status(400).json({ message: "Valid privilege level (LP or HP) is required" });
  }
  if (!adminPassword) {
    return res.status(400).json({ message: "Admin password is required" });
  }

  try {
    // Verify admin password
    const admin = await dbGetAsync(
      `SELECT "password_hash" FROM users WHERE "id" = $1 AND "is_admin" = TRUE`,
      [adminId]
    );
    if (!admin) {
      return res.status(401).json({ message: "Admin not found" });
    }
    const passwordMatch = await bcrypt.compare(adminPassword, admin.password_hash);
    if (!passwordMatch) {
      return res.status(401).json({ message: "Incorrect admin password" });
    }

    // Verify target user exists
    const user = await dbGetAsync(
      `SELECT "privilege_level", "userId" FROM users WHERE "id" = $1`,
      [userId]
    );
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (user.privilege_level === privilegeLevel) {
      return res.status(400).json({ message: "Privilege level is already set to this value" });
    }

    await dbRunAsync(
      `UPDATE users SET "privilege_level" = $1 WHERE "id" = $2`,
      [privilegeLevel, userId]
    );

    // Log the activity
    await logUserActivity(pool)(() => ({
      action: "UPDATE_PRIVILEGE",
      details: {
        target_user_id: userId,
        target_userId: user.userId,
        new_privilege_level: privilegeLevel,
        admin_id: adminId,
        admin_userId: req.user.username,
      },
      username: req.user.username, // Admin's username
    }))(req, null, (err) => {
      if (err) {
        logger.error(`Failed to log UPDATE_PRIVILEGE: ${err.message}`);
      }
    });

    // Emit Socket.IO event to notify the affected user
    io.emit(`privilegeChanged:${userId}`, {
      message: `Your privilege level has been updated to ${privilegeLevel}. You will be logged out.`,
      privilegeLevel,
    });

    // Invalidate the user's token to force logout
    delete ACTIVE_TOKENS[userId];

    res.status(200).json({
      message: `User privilege level updated to ${privilegeLevel} successfully`,
    });
  } catch (error) {
    logger.error("Error updating privilege level:", error.message);
    res.status(500).json({ message: "Failed to update privilege level" });
  }
  });

  app.use("/", routes(pool, io, authenticateToken, authorizePrivilege));
  app.use("/api", protectedRoutes);


  
  function isValidIP(ip) {
    return (
      /^(\d{1,3}\.){3}\d{1,3}$/.test(ip) &&
      ip.split(".").every((num) => parseInt(num) <= 255)
    );
  }

  function ipToNumber(ip) {
    return ip.split(".").reduce((acc, octet) => (acc << 8) + parseInt(octet), 0);
  }

  function numberToIp(num) {
    return [
      (num >>> 24) & 255,
      (num >>> 16) & 255,
      (num >>> 8) & 255,
      num & 255,
    ].join(".");
  }

  async function scanIpRange(fromIp, toIp, socket, operationId) {
    try {
      const start = ipToNumber(fromIp);
      const end = ipToNumber(toIp);
      if (start > end) {
        socket.emit("icmpError", { message: "From IP must be less than To IP" });
        return;
      }

      const ipList = [];
      for (let ipNum = start; ipNum <= end; ipNum++) {
        ipList.push(numberToIp(ipNum));
      }

      const batchSize = 50;
      for (let i = 0; i < ipList.length; i += batchSize) {
        if (!activeOperations.has(operationId)) {
          socket.emit("icmpScanUpdate", { message: "Scan cancelled" });
          return;
        }

        const batch = ipList.slice(i, i + batchSize);
        const pingPromises = batch.map((ip) =>
          ping.promise.probe(ip, { timeout: 1 }).then((result) => ({
            ip,
            status: result.alive ? "Alive" : "Unreachable",
            latency: result.alive ? result.time : null,
          }))
        );
        const batchResults = await Promise.all(pingPromises);
        socket.emit("icmpScanBatchUpdate", batchResults);
      }
      socket.emit("icmpScanComplete");
    } catch (error) {
      logger.error("ICMP Scan Error:", error.message);
      socket.emit("icmpError", { message: error.message });
    } finally {
      activeOperations.delete(operationId);
    }
  }

  async function pingIp(ipAddress, count, socket, operationId) {
    for (let i = 0; i < count; i++) {
      if (!activeOperations.has(operationId)) {
        socket.emit("icmpPingUpdate", { message: "Ping cancelled" });
        return;
      }

      try {
        const result = await ping.promise.probe(ipAddress, { timeout: 1 });
        socket.emit("icmpPingUpdate", {
          ip: ipAddress,
          status: result.alive ? "Alive" : "Unreachable",
          latency: result.alive ? result.time : null,
          attempt: i + 1,
        });
        await new Promise((resolve) => setTimeout(resolve, 1000));
      } catch (error) {
        socket.emit("icmpPingUpdate", {
          ip: ipAddress,
          status: "Error",
          error: error.message,
          attempt: i + 1,
        });
      }
    }
    socket.emit("icmpPingComplete");
    activeOperations.delete(operationId);
  }


  // Initialize maps for status tracking
  const activeOperations = new Map(); // Map to track ongoing operations per socket
  const resultHistory = new Map(); // Map<deviceId, { primary: string[], secondary: string[] }> for sliding window
  const confirmedStatus = new Map(); // Map<deviceId, { primary: string, secondary: string }> for confirmed statuses
  const deviceCache = new Map();

  // Function to update history and check for stable status
  function updateHistoryAndCheck(deviceId, ipType, newStatus) {
    if (!resultHistory.has(deviceId)) {
      resultHistory.set(deviceId, { primary: [], secondary: [] });
    }
    const history = resultHistory.get(deviceId)[ipType];

    // Normal case: sliding window of 5
    history.push(newStatus);
    if (history.length > 5) history.shift();

    // Only act if all 5 are same
    if (history.length === 5 && history.every(s => s === history[0])) {
      const stableStatus = history[0];
      const confirmed = confirmedStatus.get(deviceId)?.[ipType];
      if (confirmed !== stableStatus) {
        // Update confirmed
        if (!confirmedStatus.has(deviceId)) confirmedStatus.set(deviceId, {});
        confirmedStatus.get(deviceId)[ipType] = stableStatus;
        return stableStatus; // Tell caller to insert
      }
    }
    return null; // No insert
  }

  // Ping a device (primary and secondary IPs)
  // async function pingDevice(ipAddress, secondaryIp, deviceName, deviceId, stationPrimaryId, community) {
  //   const snmp = require("net-snmp");
  //   const SNMP_OID = "1.3.6.1.2.1.1.1.0"; // universal sysDescr.0
  //   const COMMUNITY = community || "public";
  //   const TIMEOUT = 500;

  //   const isValidIP = (ip) =>
  //     ip && /^(\d{1,3}\.){3}\d{1,3}$/.test(ip) && ip.split(".").every((n) => +n <= 255);

  //   const checkSnmp = async (ip) => {
  //     if (!isValidIP(ip)) return { alive: false, status: "Invalid IP" };

  //     return new Promise((resolve) => {
  //       try {
  //         const session = snmp.createSession(ip, COMMUNITY, { timeout: TIMEOUT, retries: 1 });
  //         let closed = false;

  //         const safeClose = () => {
  //           if (!closed) {
  //             closed = true;
  //             session.close();
  //           }
  //         };

  //         session.on("error", () => {
  //           safeClose();
  //           resolve({ alive: false, status: "Unreachable" });
  //         });

  //         session.get([SNMP_OID], (error, varbinds) => {
  //           safeClose();

  //           if (error || !varbinds || varbinds.length === 0 || snmp.isVarbindError(varbinds[0])) {
  //             resolve({ alive: false, status: "Unreachable" });
  //           } else {
  //             const value = varbinds[0].value;

  //             // Alive if value exists (integer, string, or anything non-null)
  //             const alive = value !== null && value !== undefined && value !== "";
  //             resolve({ alive, status: alive ? "Alive" : "Unreachable" });
  //           }
  //         });
  //       } catch (e) {
  //         resolve({ alive: false, status: "Unreachable" });
  //       }
  //     });
  //   };

  //   const primaryResult = await checkSnmp(ipAddress);
  //   const secondaryResult = secondaryIp ? await checkSnmp(secondaryIp) : { alive: true, status: "Alive" };
  //   const bothAlive = primaryResult.alive && secondaryResult.alive;

  //   return {
  //     id: deviceId,
  //     station_primary_id: stationPrimaryId,
  //     name: deviceName,
  //     primary: { ip: ipAddress, status: primaryResult.status },
  //     secondary: secondaryIp ? { ip: secondaryIp, status: secondaryResult.status } : null,
  //     bothAlive,
  //   };
  // }
  async function pingDevice(ipAddress, deviceName, deviceId, deviceType, retries = 2) {
    const timeout = 1; // seconds
    const retryDelay = 50; // ms

    const isValid = isValidIP(ipAddress);
    if (!isValid) {
      return {
        id: deviceId,
        name: deviceName,
        type: deviceType,
        ip: ipAddress,
        status: "Invalid IP"
      };
    }

    let alive = false;

    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        const result = await ping.promise.probe(ipAddress, { timeout });

        if (result.alive) {
          alive = true;
          break;
        }

        if (attempt < retries) {
          await new Promise(r => setTimeout(r, retryDelay));
        }

      } catch (err) {

         console.log("pingDevice.............1");
        if (attempt < retries) {
          await new Promise(r => setTimeout(r, retryDelay));
        }
      }
    }

    return {
      id: deviceId,
      name: deviceName,
      type: deviceType,
      ip: ipAddress,
      status: alive ? "Alive" : "Unreachable"
    };
  }

  // Perform pings in batches
  // async function performDevicePing(devices, batchSize = 50) { 
  //   const pingResults = [];
  //   for (let i = 0; i < devices.length; i += batchSize) {
  //     const batch = devices.slice(i, i + batchSize);
  //     const batchPingPromises = batch.map((device) =>
  //       pingDevice(device.primary_ip, device.secondary_ip, device.name, device.id, device.station_primary_id, device.community)
  //     );
  //     const batchResults = await Promise.allSettled(batchPingPromises);
  //     const processedBatchResults = batchResults
  //       .filter((result) => result.status === 'fulfilled')
  //       .map((result) => result.value);
  //     pingResults.push(...processedBatchResults);
  //   }
  //   return pingResults;
  // }


    async function performDevicePing(devices, batchSize = 50) {
    const pingResults = [];

    for (let i = 0; i < devices.length; i += batchSize) {

     // console.log(devices);
      const batch = devices.slice(i, i + batchSize);

      const batchPromises = batch.map(device =>
        pingDevice(device.ip_address, device.name, device.id, device.device_type)
      );

      const batchResults = await Promise.allSettled(batchPromises);


     /// console.log(batchResults);
      for (const result of batchResults) {
        if (result.status === "fulfilled") {
          pingResults.push(result.value);
        }
      }
    }

   // console.log("performDevicePing.............");
    return pingResults;
  }


  // Main function to initiate the ping process
  async function initiatePingProcess() {

  //  console.log("initiatePingProcess.....");
    const start = performance.now();
 //   console.log("initiatePingProcess.....1");

    // if (!isNicActive()) {
    //    console.log("isNicActive.....");
    //   // logger.warn('Skipping ping process: No active NIC detected.');
    //   io.emit('deviceStatusError', { error: 'No active NIC detected' });
    //   return;
    // }
    // try {
    //       if (externals.IS_PINGING_IN_PROGRESS) return;
    //       externals.IS_PINGING_IN_PROGRESS = true;
    //       //const start = performance.now();
    //   } catch (error) {
    //     console.log(error.message);
    //       logger.error(' Error:', error.message);
    //       //io.emit('deviceStatusError', { error: error.message });
    //     } 

    try {
      // Check if hierarchical_items table exists
      const tableCheck = await pool.query(
        `SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_name = 'hierarchical_items'
        )`
      );
      if (!tableCheck.rows[0].exists) {
        logger.error('hierarchical_items table does not exist. Skipping ping process.');
        io.emit('deviceStatusError', { error: 'hierarchical_items table not found' });
        return;
      }

     // externals.GLOBAL_PING_RESULTS = [];
      // Fetch devices from hierarchical_items
      const devicesResult = await pool.query(
        `SELECT id, name, ip_address, device_type, device_model
        FROM hierarchical_items 
        WHERE type = 'device' AND ip_address IS NOT NULL`
      );
      const devices = devicesResult.rows;

      // ✅ Update in-memory cache (used by SNMP trap handler)
      deviceCache.clear();
      for (const row of devices) {
        if (row.ip_address) deviceCache.set(row.ip_address, row);      
      }
//console.log("pingResults.....");
      const pingResults = await performDevicePing(devices, 50);
//console.log("pingResults.....after");
      // Store DB insert queries
      // const statusInsertQueries = [];

      // for (const result of pingResults) {
      //   const { id, name, ip, status } = result;

      //   // Get device_type for logs/alarms
      //   const device = devices.find((d) => d.id === id);
      //   const deviceType = device?.device_type ?? 'Unknown';      
      // }

      // Execute all insert queries in a transaction
     /// const client = await pool.connect();
      // try {
      //   await client.query('BEGIN');
      //   for (const query of statusInsertQueries) {
      //     await client.query(query);
      //   }
      //   await client.query('COMMIT');
      // } catch (error) {
      //   await client.query('ROLLBACK');
      //   logger.error(`Error inserting status records: ${error.message}`);
      //   io.emit('deviceStatusError', { error: `Failed to insert status records: ${error.message}` });
      // } finally {
      //   client.release();
      // }


//console.log(pingResults);
      // Update global emit data (always send live data to frontend)
      externals.GLOBAL_PING_RESULTS = pingResults.map((r) => ({
        id: r.id,
        name: r.name,
        ip_address: r.ip,
        //secondary_ip: r.secondary ? r.secondary.ip : null,
        status: r.status,
        //secondary_status: r.secondary ? r.secondary.status : null,
       // bothAlive: r.bothAlive,
        // status: r.status ? 'Alive' : 'Unreachable',
      }));

      //const activeDevices = pingResults.filter((r) => r.bothAlive);
      const activeCount = pingResults.filter((r) => r.status === "Alive").length;
      const statusData = {
        pingResults: externals.GLOBAL_PING_RESULTS,
        statusCounts: {
          Active: activeCount,
          Inactive: pingResults.length - activeCount,
          Total: devices.length,
        },
        timestamp: new Date().toISOString(),
      };
    //console.log("test...........statusData ");
    //  console.log(statusData);
      io.emit('deviceStatusUpdate', statusData);
//console.log("done..........1");
    } catch (error) {
      logger.error('Ping Process Error:', error.message);
      io.emit('deviceStatusError', { error: error.message });
    } finally {
      externals.IS_PINGING_IN_PROGRESS = false;
      const duration = (performance.now() - start).toFixed(2);
       logger.debug(`Ping process duration: ${duration}ms`);
    }
  }


  // Start the ping loop
  async function startPingLoop() {
    while (true) {
      await initiatePingProcess();
      await new Promise((resolve) => setTimeout(resolve, 5000)); // Wait 5 seconds after completion
    }
  }

  // Start the ping loop
  startPingLoop().catch((error) => logger.error('Ping Loop Error:', error.message));


  io.use((socket, next) => {
    // Extract token from auth object or cookie header
    const token =
      socket.handshake.auth.token ||
      socket.handshake.headers.cookie?.match(/authToken=([^;]+)/)?.[1];
    // logger.info(
    //   `Socket.IO connection attempt. Token: ${token || "none"}, Socket ID: ${
    //     socket.id
    //   }`
    // );

    if (!token) {
      // logger.warn(
      //   `No token provided for Socket.IO connection (Socket ID: ${socket.id})`
      // );
      socket.user = null; // Treat as anonymous
      return next();
    }

    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      const userId = decoded.id;

      if (!ACTIVE_TOKENS[userId] || ACTIVE_TOKENS[userId] !== token) {
        // logger.warn(
        //   `Invalid or expired token for user ID: ${userId}, Socket ID: ${socket.id}`
        // );
        socket.user = null;
        return next();
      }

      // logger.info(
      //   `Socket.IO authentication successful for user: ${decoded.username}, ID: ${userId}`
      // );
      socket.user = decoded; // Attach user object (id, username, etc.)
      next();
    } catch (err) {
      logger.error(
        `Socket.IO token verification error (Socket ID: ${socket.id}): ${err.message}`
      );
      socket.user = null;
      return next();
    }
  });

  io.on("connection", (socket) => {
    const socketId = socket.id;

    if (externals.GLOBAL_PING_RESULTS.length > 0) {
      const activeDevices = externals.GLOBAL_PING_RESULTS.filter(
        (result) => result.status === "Alive"
      );
      socket.emit("deviceStatusUpdate", {
        pingResults: externals.GLOBAL_PING_RESULTS,
        statusCounts: {
          Active: activeDevices.length,
          Inactive: externals.GLOBAL_PING_RESULTS.length - activeDevices.length,
          Total: externals.GLOBAL_PING_RESULTS.length,
        },
        timestamp: new Date().toISOString(),
      });
    }


    // Socket.IO event handlers
    socket.on("startIcmpScan", async ({ fromIp, toIp }) => {
      if (isValidIP(fromIp) && isValidIP(toIp)) {
        const operationId = `${socket.id}-scan-${Date.now()}`; // Use socket.id for consistency
        activeOperations.set(operationId, { type: "scan", socket });
        scanIpRange(fromIp, toIp, socket, operationId);

        // Log the ICMP scan action
        await logUserActivity(pool)(() => ({
          action: "START_ICMP_SCAN",
          details: {
            from_ip: fromIp,
            to_ip: toIp,
            user_id: socket.user?.id || null,
            username: socket.user?.username || "anonymous",
          },
          username: socket.user?.username || "anonymous",
        }))(null, socket, (err) => {
          if (err) {
            logger.error(`Failed to log START_ICMP_SCAN: ${err.message}`);
          }
        });
      } else {
        socket.emit("icmpError", { message: "Invalid IP address format" });
      }
    });

    socket.on("cancelIcmpScan", async () => {
      // Cancel all scan operations for this socket
      for (const [operationId, operation] of activeOperations) {
        if (operation.socket === socket && operation.type === "scan") {
          activeOperations.delete(operationId);
        }
      }

      // Log the cancel action
      await logUserActivity(pool)(() => ({
        action: "CANCEL_ICMP_SCAN",
        details: {
          user_id: socket.user?.id || null,
          username: socket.user?.username || "anonymous",
        },
        username: socket.user?.username || "anonymous",
      }))(null, socket, (err) => {
        if (err) {
          logger.error(`Failed to log CANCEL_ICMP_SCAN: ${err.message}`);
        }
      });

      socket.emit("icmpScanUpdate", { message: "Scan cancelled" });
    });

    socket.on("startIcmpPing", ({ ipAddress, count }) => {
      if (isValidIP(ipAddress) && count > 0 && count <= 20) {
        const operationId = `${socketId}-ping-${Date.now()}`;
        activeOperations.set(operationId, { type: "ping", socket });
        pingIp(ipAddress, count, socket, operationId);
      } else {
        socket.emit("icmpError", { message: "Invalid IP address or count" });
      }
    });


    socket.on("cancelIcmpPing", () => {
      for (const [operationId, operation] of activeOperations) {
        if (operation.socket === socket && operation.type === "ping") {
          activeOperations.delete(operationId);
        }
      }
      socket.emit("icmpPingUpdate", { message: "Ping cancelled" });
    });

    socket.on("disconnect", () => {
      for (const [operationId, operation] of activeOperations) {
        if (operation.socket === socket) {
          activeOperations.delete(operationId);
        }
      }
    });
  });

  app.use(express.static(path.join(__dirname, '..', 'nms-frontend', 'dist')));

  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'nms-frontend', 'dist', 'index.html'));
  });

  server.listen(5000, "0.0.0.0", () => {
    // logger.info(`Access at ${getServerIpAddress()}:5000`);
  });

  process.on("SIGINT", async () => {
    // logger.info("Closing database connection...");
    await pool.end();
    // logger.info("Database connection closed.");
    server.close(() => {
      logger.info("Server/DB connection closed.");
      process.exit(0);
    });
  });

}