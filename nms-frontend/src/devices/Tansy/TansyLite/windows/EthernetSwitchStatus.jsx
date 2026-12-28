import React, { useState, useEffect, useRef } from "react";
import { RefreshCw, X } from "lucide-react";
import { motion } from "framer-motion";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from '../../../../config';

const EthernetSwitchStatus = () => {
  const [searchParams] = useSearchParams();
  const nodeId = searchParams.get("node");
  // ==================== STATES ====================
  const [ports, setPorts] = useState(
    Array.from({ length: 8 }, (_, i) => ({
      id: i + 1,
      port: `${i + 1}`,
      linkStatus: 0,
      speed: 0,
      portStatus: 0,
    }))
  );

  const [nodeData, setNodeData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isAutoRefreshEnabled, setIsAutoRefreshEnabled] = useState(true);
  const [notification, setNotification] = useState(null);
  const [isMockMode, setIsMockMode] = useState(false);
  const isFetching = useRef(false);
  const ipv4Regex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

  // ==================== FETCH NODE ====================
  const fetchNodeDetails = async (nodeId) => {
    const res = await fetch(`${API_BASE_URL}/api/hierarchical-data/${nodeId}`, {
      credentials: "include",
    });
    if (!res.ok) throw new Error("Failed to fetch node details");
    return res.json();
  };

  // ================== SET PORT ==================
  const setCurrentPort = async (ip, community, deviceType, portNumber) => {

    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/snmp/set`,
        {
          ip,
          community,
          deviceType,
          category: "Ethenet_port_configuration",
          operations: [{ oidKey: "EthPortNo", value: portNumber, type: "integer" }],
        },
        { withCredentials: true }
      );

      if (response.data.status !== "Success") throw new Error(`Failed to set port ${portNumber}`);
      await new Promise((resolve) => setTimeout(resolve, 300));
    } catch (err) {
      console.error(`Failed to set port ${portNumber}:`, err);
      throw err;
    }
  };

  // ================= API HELPERS =================
  const checkResponse = async (res, context = "Request") => {
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`${context} failed: ${res.status} - ${text.slice(0, 200)}`);
    }
    return res.json();
  };

//   const pollSnmpData = async (ip, community, deviceType) => {
//   if (!ip || !ipv4Regex.test(ip)) throw new Error("Invalid IP address");
//   if (!community) throw new Error("Missing community string");

//   const updatedPorts = [];
//   setLoading(true);

//   try {
//     for (let portNum = 1; portNum <= 8; portNum++) {
//       try {
//         await setCurrentPort(ip, community, deviceType, portNum);

//         const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
//           method: "POST",
//           credentials: "include",
//           headers: {
//             "Content-Type": "application/json",
//           },
//           body: JSON.stringify({
//             ip,
//             community,
//             deviceType,
//             category: "Ethenet_port_configuration",
//             oidKeys: [
//               "auto_neg_port1",
//               "speed_port1",          
//               "opmode_port1",
//             ],
//           }),
//         });
//         const data = await checkResponse(res, `SNMP Port Config - Port ${portNum}`);
//         //console.log(`Port ${portNum} Data:`, data);
//         if (data?.mockMode === 1) setIsMockMode(true);

//         updatedPorts.push({
//           port: portNum,
//           linkStatus: Number(data.results?.auto_neg_port1 || 0),
//           speed: Number(data.results?.speed_port1 || 0),
//           portStatus: Number(data.results?.opmode_port1 || 0),
//         });
//       } catch (err) {
//         console.error(`Failed to poll port ${portNum}:`, err);
//         // Continue with other ports instead of failing completely
//         updatedPorts.push({
//           port: portNum,
//           linkStatus: 0,
//           speed: 0,
//           portStatus: 0,
//         });
//       }
//     }

//     return updatedPorts;

//   } catch (err) {
//     console.error("Failed to poll SNMP data:", err);
//     setNotification({ type: "error", message: "Failed to fetch port data" });
//     return ports; // fallback
//   } finally {
//     setLoading(false);
//     isFetching.current = false;
//   }
// };

  // ==================== LOAD DATA ====================
  
  const pollSnmpData = async (ip, community, deviceType) => {
    if (!ip || !ipv4Regex.test(ip)) throw new Error("Invalid IP address");
    if (!community) throw new Error("Missing community string");

    setLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ip,
          community,
          deviceType,
          category: "Ethenet_port_status",
          oidKeys: [
            "EthPort1Link", "EthPort1Speed", //"EthPort1State",
            "EthPort2Link", "EthPort2Speed", //"EthPort2State",
            "EthPort3Link", "EthPort3Speed", //"EthPort3State",
            "EthPort4Link", "EthPort4Speed", //"EthPort4State",
            "EthPort5Link", "EthPort5Speed", //"EthPort5State",
            "EthPort6Link", "EthPort6Speed", //"EthPort6State",
            "EthPort7Link", "EthPort7Speed", //"EthPort7State",
            "EthPort8Link", "EthPort8Speed", //"EthPort8State",
          ],
        }),
      });

      const data = await checkResponse(res, "SNMP Ethernet Port Status");

      if (data?.mockMode === 1) {
        setIsMockMode(true);
      }

      console.log("data...",data);
      const updatedPorts = [];

      for (let portNum = 1; portNum <= 8; portNum++) {
        updatedPorts.push({
          port: portNum,
          linkStatus: Number(data.results?.[`EthPort${portNum}Link`] ?? 0),
          speed: Number(data.results?.[`EthPort${portNum}Speed`] ?? 0),
          portStatus: Number(data.results?.[`EthPort${portNum}State`] ?? 0),
        });
      }

      return updatedPorts;
    } catch (err) {
      console.error("Failed to poll SNMP data:", err);
      setNotification({
        type: "error",
        message: "Failed to fetch port data",
      });

      return ports; // fallback
    } finally {
      setLoading(false);
      isFetching.current = false;
    }
  };
  
  const loadData = async () => {
    if (!nodeId || isFetching.current) {
      setLoading(false);
      return;
    }

    isFetching.current = true;
    setIsLoading(true);

    try {
      const node = await fetchNodeDetails(nodeId);
      setNodeData(node);

      const updatedPorts = await pollSnmpData(
        node.ip_address,
        node.community,
        node.device_model
      );

      setPorts(updatedPorts);
      setNotification(null); // Clear previous error
    } catch (err) {
      console.error(err);
      setNotification({ type: "error", message: "Failed to load Ethernet port status" });
    } finally {
      isFetching.current = false;
      setIsLoading(false);
    }
  };

  // Auto Refresh Logic
  useEffect(() => {
    loadData();

    let interval;
    if (isAutoRefreshEnabled) {
      interval = setInterval(loadData, 5000);
    }

    return () => clearInterval(interval);
  }, [nodeId, isAutoRefreshEnabled]);

  const handleRefresh = () => {
    if (isAutoRefreshEnabled) return; // Don't allow manual if auto is on
    loadData();
  };

  // Helper Functions
  const getStatusText = (status) => (status === 1 ? "Up" : "Down");
  const getStatusColor = (status) =>
    status === 1 ? "text-green-600 bg-green-100" : "text-red-600 bg-red-100";

  const getSpeedText = (speed) => {
    switch (speed) {
      case 0: return "10 Mbps";
      case 1: return "100 Mbps";
      case 2: return "1000 Mbps";
      default: return "10 Mbps";
    }
  };

  return (
    <div className="w-full p-6 bg-gray-50 text-gray-800 shadow-md rounded-lg">
      <style>{`
        ::-webkit-scrollbar { width: 10px; height: 8px; }
        ::-webkit-scrollbar-track { background: #edf2f7; border-radius: 4px; }
        ::-webkit-scrollbar-thumb { background: #cbd5e0; border-radius: 4px; }
      `}</style>

      {/* Header with Controls */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-semibold">Ethernet Switch Port Status</h2>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium">Auto Refresh</label>
            <div
                            style={{
                              width: '60px',
                              height: '30px',
                              backgroundColor: isAutoRefreshEnabled ? '#22c55e' : '#d1d5db',
                              borderRadius: '15px',
                              position: 'relative',
                              cursor: 'pointer',
                              transition: 'background-color 0.3s',
                              display: 'flex',
                              alignItems: 'center',
                              padding: '2px',
                            }}
                            onClick={() => setIsAutoRefreshEnabled((prev) => !prev)}
                            title={isAutoRefreshEnabled ? 'Disable Auto-Refresh' : 'Enable Auto-Refresh'}
                          >
                            <motion.div
                              style={{
                                width: '26px',
                                height: '26px',
                                backgroundColor: 'white',
                                borderRadius: '50%',
                                boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                              }}
                              animate={{ x: isAutoRefreshEnabled ? 30 : 0 }}
                              transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                            />
                            <span
                              style={{
                                position: 'absolute',
                                left: isAutoRefreshEnabled ? '8px' : '28px',
                                color: isAutoRefreshEnabled ? 'white' : '#4b5563',
                                fontSize: '12px',
                                fontWeight: '600',
                              }}
                            >
                              {isAutoRefreshEnabled ? 'ON' : 'OFF'}
                            </span>
                          </div>
          </div>

          <button
            onClick={handleRefresh}
            disabled={isLoading || isAutoRefreshEnabled}
            className="p-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 transition"
          >
            <RefreshCw size={20} className={isLoading ? "animate-spin" : ""} />
          </button>

          <button
            onClick={() => window.close()}
            className="p-2 bg-red-600 text-white rounded hover:bg-red-700 transition"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* Notification */}
      {notification && (
        <div className={`mb-4 p-3 rounded-md ${notification.type === 'error' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
          {notification.message}
        </div>
      )}

      {/* Info Bar */}
      <div className="flex justify-between text-sm mb-4 text-gray-600 bg-white p-3 rounded-lg shadow-sm">
        {loading ? (
          <div className="flex items-center gap-2">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
            <span>Loading node details...</span>
          </div>
        ) : (
          <>
            <p><span className="font-medium">Source Station:</span>{" "}
              {nodeData?.name || `Node ${nodeId}`}
            </p>
            <p><span className="font-medium">IP:</span>{" "}
              {nodeData?.ip_address || "N/A"}
            </p>
            <p><span className="font-medium">Last Updated:</span>{" "}
              {new Date().toLocaleString()}
            </p>
          </>
        )}
      </div>
        

      {/* Table */}
     {loading ? (
      <div className="bg-white rounded-2xl shadow border border-gray-200 h-[500px] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="text-gray-600 font-medium">Loading port status...</p>
        </div>
      </div>
     ) : (
      <div className="bg-white rounded-lg shadow-sm border border-gray-500 overflow-hidden">
        <div className="overflow-x-auto max-h-[650px]">
          <table className="text-sm w-full">
            <thead className="bg-teal-700  text-white ">
              <tr>
                <th className="px-4 py-2 text-left font-semibold text-white-700 border-r w-20">Port</th>
                <th className="px-4 py-2 text-center font-semibold text-white-700 border-r">Link Status</th>
                <th className="px-4 py-2 text-center font-semibold text-white-700 border-r">Speed</th>
                {/* <th className="px-4 py-2 text-center font-semibold text-white-700 ">Administrative Status</th> */}
              </tr>
            </thead>
            <tbody>
              {ports.map((port, idx) => (
                <tr
                  key={port.port} 
                  className={`${idx % 2 === 0 ? "bg-white border-r border-gray-400" : "bg-gray-50 border-r border-gray-800"} hover:bg-gray-100 transition-colors`}
                >
                  <td className="px-2 py-1 font-medium border-r border-b border-gray-400 text-center">Port {port.port}</td>
                  <td className="px-2 py-1 text-center border-r border-b border-gray-400">
                    <span className={`inline-block px-6 py-1 rounded font-medium text-sm ${getStatusColor(port.linkStatus)}`}>
                      {getStatusText(port.linkStatus)}
                    </span>
                  </td>
                  <td className="px-2 py-1 text-center border-r  border-b  border-gray-400 font-medium">
                    {getSpeedText(port.speed)}
                  </td>
                  {/* <td className="px-2 py-1 text-center border-r  border-b  border-gray-400">
                    <span className={`inline-block px-6 py-1  rounded font-medium text-sm ${getStatusColor(port.portStatus)}`}>
                      {getStatusText(port.portStatus)}
                    </span>
                  </td> */}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
     )}
    </div>
  );
};

export default EthernetSwitchStatus;

// // import React, { useState, useEffect, useRef } from "react";
// // import { RefreshCw } from "lucide-react";
// // import { useSearchParams } from "react-router-dom";
// // import axios from "axios";
// // import { API_BASE_URL } from '../../../../config';

// import React, { useState, useEffect, useRef } from "react";
// import { RefreshCw } from "lucide-react";
// import { useSearchParams } from "react-router-dom";
// import axios from "axios";
// import { API_BASE_URL } from '../../../../config';

// const EthernetSwitchStatus = () => {
//   const [searchParams] = useSearchParams();
//   const nodeId = searchParams.get("node");

//   const [ports, setPorts] = useState(
//     Array.from({ length: 8 }, (_, i) => ({   // Changed to 8 ports
//       id: i + 1,
//       port: `${i + 1}`,
//       linkStatus: 0,
//       speed: 0,
//       portStatus: 0,
//     }))
//   );

//   const isFetching = useRef(false);

//   const ipv4Regex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

//   const fetchNodeDetails = async (nodeId) => {
//     const res = await fetch(`${API_BASE_URL}/api/hierarchical-data/${nodeId}`, {
//       credentials: "include",
//     });
//     if (!res.ok) throw new Error("Failed to fetch node details");
//     return res.json();
//   };

//   const pollSnmpData = async (ip, community, deviceType) => {
//     if (!ip || !ipv4Regex.test(ip)) throw new Error("Invalid IP address");
//     if (!community) throw new Error("Missing community string");
 
//     try {
//       const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
//         method: "POST",
//         credentials: "include",
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify({
//           ip,
//           community,
//           deviceType,
//           category: "Ethenet_port_configuration",
//           oidKeys: [
//             // Link Status (1-8)
//              "auto_neg_port1", "auto_neg_port2", "auto_neg_port3", "auto_neg_port4",
//             "auto_neg_port5", "auto_neg_port6", "auto_neg_port7", "auto_neg_port8",

//             // "Link_Status_1", "Link_Status_2", "Link_Status_3", "Link_Status_4",
//             // "Link_Status_5", "Link_Status_6", "Link_Status_7", "Link_Status_8",
//             // Speed Status (1-8)
//             "speed_port1", "speed_port2", "speed_port3", "speed_port4",
//             "speed_port5", "speed_port6", "speed_port7", "speed_port8",
//             // Port Status (1-8)
//             "opmode_port1", "opmode_port2", "opmode_port3", "opmode_port4",
//             "opmode_port5", "opmode_port6", "opmode_port7", "opmode_port8",
//           ],
//         }),
//       });

//       if (!res.ok) throw new Error("SNMP request failed");

//       const data = await res.json();
//        console.log("data",data);
//       const results = data.results || {};
//  console.log("results..",results);
//       const updatedPorts = Array.from({ length: 8 }, (_, i) => {
//         const portNum = i + 1;

//         // Convert string values to numbers
//         const linkStr = results[`auto_neg_port${portNum}`];
//         const speedStr = results[`speed_port${portNum}`];
//         const opmodeStr = results[`opmode_port${portNum}`];

//         return {
//           id: portNum,
//           port: `${portNum}`,
//           linkStatus: linkStr ? Number(linkStr) : 0,
//           speed: speedStr ? Number(speedStr) : 0,
//           portStatus: opmodeStr ? Number(opmodeStr) : 0,
//         };
        
//         // return {
//         //   id: portNum,
//         //   port: `${portNum}`,
//         //   linkStatus: results[`auto_neg_port${portNum}`] ?? 0,
//         //   speed: results[`speed_port${portNum}`] ?? 0,
//         //   portStatus: results[`opmode_port${portNum}`] ?? 0,
//         // };
//       });

//       return updatedPorts;
//     } catch (err) {
//       console.error("Failed to poll SNMP data:", err);
//       return ports; // Keep previous values on error
//     }
//   };

//   // Fetch + Polling
//   useEffect(() => {
//     if (!nodeId || isFetching.current) return;

//     const loadData = async () => {
//       if (isFetching.current) return;
//       isFetching.current = true;

//       try {
       
//         const node = await fetchNodeDetails(nodeId);        
//         const updatedPorts = await pollSnmpData(
//           node.ip_address,
//           node.community,
//           node.device_model
//         );
         
//         setPorts(updatedPorts);
//       } catch (err) {
//         console.error("Failed to load port status:", err);
//       } finally {
//         isFetching.current = false;
//       }
//     };

//     loadData();
//     const interval = setInterval(loadData, 5000);

//     return () => clearInterval(interval);
//   }, [nodeId]);

//   const handleRefresh = async () => {
//     if (!nodeId || isFetching.current) return;

//     isFetching.current = true;
//     try {
//       const node = await fetchNodeDetails(nodeId);
//       const updatedPorts = await pollSnmpData(
//         node.ip_address,
//         node.community,
//         node.device_model
//       );
//       setPorts(updatedPorts);
//     } catch (err) {
//       console.error("Refresh failed:", err);
//     } finally {
//       isFetching.current = false;
//     }
//   };

//   const getStatusText = (status) => (status === 1 ? "Up" : "Down");
//   const getStatusColor = (status) =>
//     status === 1 ? "text-green-600 bg-green-100" : "text-red-600 bg-red-100";

//   const getSpeedText = (speed) => {
//     switch (speed) {
//       case 1: return "100 Mbps";
//       case 2: return "1000 Mbps";
//       default: return "10 Mbps";
//     }
//   };

//   return (
//     <div className="w-full p-6 bg-gray-50 text-gray-800 shadow-md rounded-lg min-w-[800px]">
//       <style>{`
//         ::-webkit-scrollbar { width: 8px; height: 8px; }
//         ::-webkit-scrollbar-track { background: #edf2f7; border-radius: 4px; }
//         ::-webkit-scrollbar-thumb { background: #cbd5e0; border-radius: 4px; }
//       `}</style>

//       <h2 className="text-2xl font-semibold mb-6">Ethernet and Optical Ports Status</h2>

//       <div className="bg-black text-white px-4 py-3 flex items-center gap-3 text-sm font-bold uppercase tracking-wider rounded-t-lg">
//         <RefreshCw size={18} />
//         PORT STATUS
//       </div>

//       <div className="bg-white rounded-b-lg shadow-sm border border-gray-200 overflow-hidden">
//         <div className="overflow-x-auto max-h-[650px]">
//           <table className="w-full text-sm">
//             <thead className="bg-gray-100 sticky top-0 z-10">
//               <tr>
//                 <th className="px-4 py-3 text-left font-semibold text-gray-700 border-r w-20">Port</th>
//                 <th className="px-4 py-3 text-center font-semibold text-gray-700 border-r">Link Status</th>
//                 <th className="px-4 py-3 text-center font-semibold text-gray-700 border-r">Speed</th>
//                 <th className="px-4 py-3 text-center font-semibold text-gray-700">Port Status</th>
//               </tr>
//             </thead>
//             <tbody>
//               {ports.map((port, idx) => (
//                 <tr
//                   key={port.id}
//                   className={`${idx % 2 === 0 ? "bg-white" : "bg-gray-50"} hover:bg-gray-100 transition-colors`}
//                 >
//                   <td className="px-4 py-1.5 font-medium border-r text-center">Port {port.port}</td>

//                   <td className="px-4 py-1.5 text-center border-r">
//                     <span className={`inline-block px-6 py-1 rounded font-medium text-sm ${getStatusColor(port.linkStatus)}`}>
//                       {getStatusText(port.linkStatus)}
//                     </span>
//                   </td>

//                   <td className="px-4 py-1.5 text-center border-r font-medium">
//                     {getSpeedText(port.speed)}
//                   </td>

//                   <td className="px-4 py-1.5 text-center">
//                     <span className={`inline-block px-6 py-1 rounded font-medium text-sm ${getStatusColor(port.portStatus)}`}>
//                       {getStatusText(port.portStatus)}
//                     </span>
//                   </td>
//                 </tr>
//               ))}
//             </tbody>
//           </table>
//         </div>
//       </div>

//       <div className="mt-6 flex justify-end gap-4">
//         <button
//           onClick={handleRefresh}
//           disabled={isFetching.current}
//           className="inline-flex items-center px-6 py-2 rounded-md text-sm font-medium text-white bg-green-600 hover:bg-green-700 disabled:bg-green-400 transition"
//         >
//           <RefreshCw size={16} className="mr-2" />
//           Refresh
//         </button>

//         <button
//           onClick={() => window.close()}
//           className="px-6 py-2 rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 transition"
//         >
//           Close
//         </button>
//       </div>
//     </div>
//   );
// };

// export default EthernetSwitchStatus;

// const EthernetSwitchStatus = () => {
//   const [searchParams] = useSearchParams();
//   const nodeId = searchParams.get("node");
// console.log(nodeId);
//   const [ports, setPorts] = useState(
//     Array.from({ length: 10 }, (_, i) => ({
//       id: i + 1,
//       port: `${i + 1}`,
//       linkStatus: 0,     // 0 = Down, 1 = Up
//       speed: 0,          // 0=10, 1=100, 2=1000 Mbps
//       portStatus: 0,     // 0 = Down, 1 = Up
//     }))
//   );

//   const isFetching = useRef(false);

//   const ipv4Regex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

//   const fetchNodeDetails = async (nodeId) => {
//     const res = await fetch(`${API_BASE_URL}/api/hierarchical-data/${nodeId}`, {
//       credentials: "include",
//     });
//     if (!res.ok) throw new Error("Failed to fetch node details");
//     return res.json();
//   };

//   // Helper: Set current port via SNMP
//   const setCurrentPort = async (ip, community, deviceType, portNumber) => {
//     try {
//       await axios.post(
//         `${API_BASE_URL}/api/snmp/set_new`,
//         {
//           ip,
//           community,
//           deviceType,
//           category: "eth_port_status",
//           operations: [
//             {
//               oidKey: "Switch_Port_number",
//               value: portNumber,
//               type: "integer",
//             },
//           ],
//         },
//         { withCredentials: true }
//       );
//       await new Promise((resolve) => setTimeout(resolve, 300));
//     } catch (err) {
//       console.error(`Failed to set port ${portNumber}:`, err);
//     }
//   };

//   const pollSnmpData = async (ip, community, deviceType) => {
//     if (!ip || !ipv4Regex.test(ip)) throw new Error("Invalid IP address");
//     if (!community) throw new Error("Missing community string");

//     const updatedPorts = [];

//     for (let portNum = 1; portNum <= 10; portNum++) {
//       try {
//         await setCurrentPort(ip, community, deviceType, portNum);

//         const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
//           method: "POST",
//           credentials: "include",
//           headers: { "Content-Type": "application/json" },
//           body: JSON.stringify({
//             ip,
//             community,
//             deviceType,
//             category: "eth_port_status",           // ← Update category if needed
//             oidKeys: [
//               "Link_Status",      // 0 or 1
//               "Speed_Status",     // 0, 1, or 2
//               "Port_Status",      // 0 or 1
//             ],
//           }),
//         });

//         if (!res.ok) throw new Error(`SNMP request failed`);

//         const data = await res.json();

//         updatedPorts.push({
//           id: portNum,
//           port: `${portNum}`,
//           linkStatus: data.results?.Link_Status ?? 0,
//           speed: data.results?.Speed_Status ?? 0,
//           portStatus: data.results?.Port_Status ?? 0,
//         });
//       } catch (err) {
//         console.error(`Failed to fetch port ${portNum}:`, err);
//         // Keep previous value on error
//         updatedPorts.push(ports[portNum - 1]);
//       }
//     }

//     return updatedPorts;
//   };

//   // Fetch + Polling
//   useEffect(() => {
//     if (!nodeId || isFetching.current) return;

//     const loadData = async () => {
//       if (isFetching.current) return;
//       isFetching.current = true;

//       try {
//         const node = await fetchNodeDetails(nodeId);
//         const updatedPorts = await pollSnmpData(
//           node.ip_address,
//           node.community,
//           node.device_model
//         );
//         setPorts(updatedPorts);
//       } catch (err) {
//         console.error("Failed to load port status:", err);
//       } finally {
//         isFetching.current = false;
//       }
//     };

//     loadData();
//     const interval = setInterval(loadData, 5000); // Poll every 5 seconds

//     return () => clearInterval(interval);
//   }, [nodeId]);

//   const handleRefresh = async () => {
//     if (!nodeId || isFetching.current) return;

//     isFetching.current = true;
//     try {
//       const node = await fetchNodeDetails(nodeId);
//       const updatedPorts = await pollSnmpData(
//         node.ip_address,
//         node.community,
//         node.device_model
//       );
//       setPorts(updatedPorts);
//     } catch (err) {
//       console.error("Refresh failed:", err);
//     } finally {
//       isFetching.current = false;
//     }
//   };

//   // Helper functions for display
//   const getStatusText = (status) => (status === 1 ? "Up" : "Down");
//   const getStatusColor = (status) =>
//     status === 1 ? "text-green-600 bg-green-100" : "text-red-600 bg-red-100";

//   const getSpeedText = (speed) => {
//     switch (speed) {
//       case 1: return "100 Mbps";
//       case 2: return "1000 Mbps";
//       default: return "10 Mbps";
//     }
//   };

//   return (
//     <div className="w-full p-6 bg-gray-50 text-gray-800 shadow-md rounded-lg min-w-[800px]">
//       <style>{`
//         ::-webkit-scrollbar { width: 8px; height: 8px; }
//         ::-webkit-scrollbar-track { background: #edf2f7; border-radius: 4px; }
//         ::-webkit-scrollbar-thumb { background: #cbd5e0; border-radius: 4px; }
//       `}</style>

//       <h2 className="text-2xl font-semibold mb-6">Ethernet and Optical Ports Status </h2>

//       <div className="bg-black text-white px-4 py-3 flex items-center gap-3 text-sm font-bold uppercase tracking-wider rounded-t-lg">
//         <RefreshCw size={18} />
//         PORT STATUS
//       </div>

//       <div className="bg-white rounded-b-lg shadow-sm border border-gray-200 overflow-hidden">
//         <div className="overflow-x-auto max-h-[650px]">
//           <table className="w-full text-sm">
//             <thead className="bg-gray-100 sticky top-0 z-10">
//               <tr>
//                 <th className="px-4 py-3 text-left font-semibold text-gray-700 border-r w-20">Port</th>
//                 <th className="px-4 py-3 text-center font-semibold text-gray-700 border-r">Link Status</th>
//                 <th className="px-4 py-3 text-center font-semibold text-gray-700 border-r">Speed</th>
//                 <th className="px-4 py-3 text-center font-semibold text-gray-700">Port Status</th>
//               </tr>
//             </thead>
//             <tbody>
//               {ports.map((port, idx) => (
//                 <tr
//                   key={port.id}
//                   className={`${idx % 2 === 0 ? "bg-white" : "bg-gray-50"} hover:bg-gray-100 transition-colors`}
//                 >
//                   <td className="px-4 py-1.5 font-medium border-r text-center">Port {port.port}</td>

//                   <td className="px-4 py-1.5 text-center border-r">
//                     <span
//                       className={`inline-block px-6 py-1 rounded font-medium text-sm ${getStatusColor(port.linkStatus)}`}
//                     >
//                       {getStatusText(port.linkStatus)}
//                     </span>
//                   </td>

//                   <td className="px-4 py-1.5 text-center border-r font-medium">
//                     {getSpeedText(port.speed)}
//                   </td>

//                   <td className="px-4 py-1.5 text-center">
//                     <span
//                       className={`inline-block px-6 py-1 rounded font-medium text-sm ${getStatusColor(port.portStatus)}`}
//                     >
//                       {getStatusText(port.portStatus)}
//                     </span>
//                   </td>
//                 </tr>
//               ))}
//             </tbody>
//           </table>
//         </div>
//       </div>

//       <div className="mt-6 flex justify-end gap-4">
//         <button
//           onClick={handleRefresh}
//           disabled={isFetching.current}
//           className="inline-flex items-center px-6 py-2 rounded-md text-sm font-medium text-white bg-green-600 hover:bg-green-700 disabled:bg-green-400 transition"
//         >
//           <RefreshCw size={16} className="mr-2" />
//           Refresh
//         </button>

//         <button
//           onClick={() => window.close()}
//           className="px-6 py-2 rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 transition"
//         >
//           Close
//         </button>
//       </div>
//     </div>
//   );
// };

// export default EthernetSwitchStatus;