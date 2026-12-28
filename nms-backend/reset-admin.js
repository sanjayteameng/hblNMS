

// #!/usr/bin/env node
/**
 * 🔐 NMS Admin Account Reset Utility 
 * ---------------------------------------------------
 * - Master key protected
 * - Reset Admin UserID or Password
 * - Logs to DB (user_activity_logs)
 * - If DB logging fails, logs to activity_log.txt in exe directory
 */

const { Pool } = require("pg");
const bcrypt = require("bcryptjs");
const readline = require("readline");
const moment = require("moment-timezone");
const fs = require("fs");
const path = require("path");

// --- CONFIGURATION ---
const MASTER_KEY = "teamengineers";
const DB_CONFIG = {
  user: process.env.DB_USER || "postgres",
  host: process.env.DB_HOST || "localhost",
  database: process.env.DB_NAME || "reactnms",
  password: process.env.DB_PASS || "teamlink",
  port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 5432,
};

// --- Helper: Get IST timestamp ---
function getIstTimestamp() {
  return moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss");
}

// --- Helper: Write to local file log ---
function writeToFileLog(action, details = {}) {
  const timestamp = getIstTimestamp();
  const logDir = process.cwd(); // same folder where exe runs
  const logPath = path.join(logDir, "activity_log.txt");

  const logEntry = `[${timestamp}] ${action} - ${JSON.stringify(details)}\n`;

  try {
    fs.appendFileSync(logPath, logEntry, "utf8");
    console.log(`🧾 Local log written → ${logPath}`);
  } catch (err) {
    console.error("⚠️ Failed to write fallback log:", err.message);
  }
}

// --- Helper: Log user activity (DB + fallback) ---
async function logUserActivity(client, action, details = {}, username = "system") {
  const timestamp = getIstTimestamp();

  try {
    await client.query(
      `INSERT INTO user_activity_logs 
       ("user_id", "username", "action_type", "details", "ip_address", "timestamp")
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [null, username, action, JSON.stringify(details), "localhost", timestamp]
    );
    console.log(`🧾 Log recorded in DB: ${action}`);
  } catch (err) {
    console.error("⚠️ DB log failed, writing to local file...");
    writeToFileLog(action, details);
  }
}

// --- Hidden / normal input prompt ---
function prompt(question, hidden = false) {
  return new Promise((resolve) => {
    if (!hidden) {
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      rl.question(question, (answer) => {
        rl.close();
        resolve(answer.trim());
      });
    } else {
      const stdin = process.stdin;
      const stdout = process.stdout;
      let value = "";
      let resolved = false;

      const handler = (ch) => {
        if (resolved) return;
        ch = ch.toString("utf8");

        if (ch === "\n" || ch === "\r" || ch === "\u0004") {
          resolved = true;
          cleanup();
          stdout.write("\n");
          resolve(value.trim());
        } else if (ch === "\u0003") {
          process.exit();
        } else if (ch === "\b" || ch === "\x7f") {
          if (value.length > 0) {
            value = value.slice(0, -1);
            stdout.clearLine(0);
            stdout.cursorTo(0);
            stdout.write(question + "*".repeat(value.length));
          }
        } else {
          value += ch;
          stdout.write("*");
        }
      };

      const cleanup = () => {
        stdin.removeListener("data", handler);
        if (stdin.setRawMode) stdin.setRawMode(false);
        stdin.pause();
      };

      stdout.write(question);
      stdin.resume();
      if (stdin.setRawMode) stdin.setRawMode(true);
      stdin.on("data", handler);
      process.on("exit", cleanup);
    }
  });
}

// --- Main Application ---
async function main() {
  console.log("\n============================================");
  console.log(" 🔐  NMS Admin Account Reset Utility (v7)");
  console.log("============================================\n");

  // Step 1: Ask for master key
  const inputKey = await prompt("Enter master key: ", true);
  if (inputKey !== MASTER_KEY) {
    console.log("\n❌ Invalid master key. Access denied.\n");
    await prompt("Press Enter to exit...");
    return;
  }

  console.log("\n✅ Access granted.\n");

  // Step 2: DB connect
  const pool = new Pool(DB_CONFIG);
  const client = await pool.connect();

  try {
    while (true) {
      console.log("───────────── MENU ─────────────");
      console.log("1) Reset Admin UserID");
      console.log("2) Reset Admin Password");
      console.log("3) Exit Utility");
      console.log("────────────────────────────────\n");

      const option = await prompt("Select an option (1-3): ");
      console.log("");

      if (option === "1") {
        console.log("🧩 Resetting Admin UserID...");
        const newUserId = await prompt("Enter new Admin UserID: ", true);
        const confirmUserId = await prompt("Confirm Admin UserID: ", true);

        if (newUserId !== confirmUserId) {
          console.log("\n❌ UserIDs do not match.\n");
          continue;
        }

        await client.query(`UPDATE users SET "userId"=$1 WHERE is_admin=TRUE`, [newUserId]);
        console.log("\n✅ Admin UserID successfully updated.\n");

        await logUserActivity(client, "RESET_ADMIN_USERID", {
          changed_by: "System Utility",
          new_userid: newUserId,
        });

      } else if (option === "2") {
        console.log("🔑 Resetting Admin Password...");
        const newPassword = await prompt("Enter new password: ", true);
        const confirm = await prompt("Confirm new password: ", true);

        if (newPassword !== confirm) {
          console.log("\n❌ Passwords do not match.\n");
          continue;
        }

        if (newPassword.length < 6) {
          console.log("\n⚠️  Password too short (min 6 chars).\n");
          continue;
        }

        const hashed = await bcrypt.hash(newPassword, 10);
        await client.query(
          `UPDATE users 
           SET password_hash=$1, reset_token=NULL, reset_expires=NULL,
               updated_at=CURRENT_TIMESTAMP
           WHERE is_admin=TRUE`,
          [hashed]
        );

        console.log("\n✅ Admin password successfully reset.\n");

        await logUserActivity(client, "RESET_ADMIN_PASSWORD", {
          changed_by: "System Utility",
        });

      } else if (option === "3") {
        console.log("👋 Exiting NMS Reset Utility. Goodbye!\n");
        break;
      } else {
        console.log("⚠️  Invalid option. Please try again.\n");
      }
    }
  } catch (err) {
    console.error("💥 Error:", err.message || err);
  } finally {
    client.release();
    await pool.end();
  }
}

main();
