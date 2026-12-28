const moment = require("moment-timezone");
const logger = require("./logger");

const getIstTimestamp = () =>
  moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss");

const ALLOWED_ACTIONS = [
  "CREATE_NODE",
  "LOGIN_SUCCESS",
  "LOGOUT_SUCCESS",
  "RESET_ADMIN_USERID",
  "RESET_ADMIN_PASSWORD",   
  "ALARM_DELETE",
  "ARCHIVE_ALARM_DELETE",
  "DELETE_NODE",
  "FORCE_DELETE_NODE",
  "CREATE_LOCATION",
  "CREATE_SUBLOCATION",
  "TELNET_ACCESS",
  "UPDATE_NODE",
  "REGISTER_USER",
  "RESET_USER_CREDENTIALS",
  "UPDATE_PRIVILEGE",
  "TOGGLE_USER_ACTIVE",
  "DELETE_USER",
  "START_ICMP_SCAN",
  "CANCEL_ICMP_SCAN",
  "LOGIN_INVALID_USER",
  "LOGIN_PASSWORD_MISMATCH",
  "FORCE_LOGIN",
  "ALARM_EXPORT",
  "ALARM_EXPORT_FAILED",
  "ARCHIVE_ALARM_EXPORT",
  "ARCHIVE_ALARM_EXPORT_EMPTY",
  "ARCHIVE_ALARM_EXPORT_FAILED",
  "USER_ACTIVITY_LOG_EXPORT",
  "USER_ACTIVITY_LOG_EXPORT_FAILED",
  "RESET_Node",
  "UPDATE_USERID",
  "UPDATE_PASSWORD",
  "RESET_Node",
   "SAVE_CONFIG_REQUEST",

];

const logUserActivity = (pool) => (getActionDetails) => {
  return async (req, socket, next) => {
    try {
      const user = req?.user || socket?.user || { id: null, username: "anonymous" };
      // Prioritize req for HTTP, fallback to socket for Socket.IO
      const ip_address = req
        ? req.headers["x-forwarded-for"]?.split(",")[0] ||
          req.ip ||
          req.connection?.remoteAddress ||
          "unknown"
        : socket?.handshake?.address || "unknown";

      const timestamp = getIstTimestamp();

      const actionDetails =
        typeof getActionDetails === "function"
          ? getActionDetails(req, socket)
          : { action: "UNKNOWN", details: {} };

      const { action, details, username: providedUsername } = actionDetails;

      if (action === "UNKNOWN" || !ALLOWED_ACTIONS.includes(action)) {
        // console.log(`Skipping log for invalid action: ${action}`);
        next && next();
        return;
      }

      const detailsString = JSON.stringify(details || {}, (key, value) =>
        value === undefined ? null : value
      );

      const userId = user ? user.id : null;
      const username = providedUsername || user.username || "anonymous";

      // Verify table existence
      const tableCheck = await pool.query(
        `SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'public' 
          AND table_name = 'user_activity_logs'
        ) AS table_exists`
      );

      if (!tableCheck.rows[0].table_exists) {
        logger.error("user_activity_logs table does not exist");
        next && next();
        return;
      }

      // Insert log entry
      await pool.query(
        `INSERT INTO user_activity_logs ("user_id", "username", "action_type", "details", "ip_address", "timestamp") 
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [userId, username, action, detailsString, ip_address, timestamp]
      );

      next && next();
    } catch (err) {
      const context = req
        ? `HTTP ${req.method} ${req.path}`
        : socket
        ? `Socket.IO ${socket.id}`
        : "Unknown context";
      logger.error(`Error in logUserActivity at ${context}: ${err.message}`);
      next && next(err); // Propagate error to callback
    }
  };
};

module.exports = { logUserActivity, getIstTimestamp };