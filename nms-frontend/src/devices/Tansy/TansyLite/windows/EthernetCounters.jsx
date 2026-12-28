// import React from 'react';

// const EthernetCounters = () => {
//   return <div>Ethernet Counters aaaaaaaaaaaaaaaaaaaa </div>;
// };

// export default EthernetCounters;

import React, { useState, useEffect, useRef } from "react";
import { RefreshCw, X } from "lucide-react";
import { motion } from "framer-motion";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from '../../../../config';

const EthernetCounters = () => {
  const [searchParams] = useSearchParams();
  const nodeId = searchParams.get("node");

  // ================== STATES ==================
  const [ports, setPorts] = useState([
   { id: 1, port: "1", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
    { id: 2, port: "2", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
    { id: 3, port: "3", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
    { id: 4, port: "4", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
    { id: 5, port: "5", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
    { id: 6, port: "6", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
    { id: 7, port: "7", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
    { id: 8, port: "8", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
    { id: 9, port: "9", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
    { id: 10, port: "10", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },

  ]);

  const [nodeData, setNodeData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isAutoRefreshEnabled, setIsAutoRefreshEnabled] = useState(true);
  const [notification, setNotification] = useState(null);
  const [statusFilter, setStatusFilter] = useState("All");

  const isFetching = useRef(false);

  const ipv4Regex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

  // ================== FETCH NODE DETAILS ==================
  // const fetchNodeDetails = async (nodeId) => {
  //   const res = await fetch(`${API_BASE_URL}/api/hierarchical-data/${nodeId}`, {
  //     credentials: "include",
  //   });
  //   if (!res.ok) throw new Error("Failed to fetch node details");
  //   return res.json();
  // };

  const fetchNodeDetails = async (nodeId) => {   
    const response = await axios.get(`${API_BASE_URL}/api/hierarchical-data/${nodeId}`, {
            withCredentials: true,
    });
   // console.log("response.....",response.data);
    return response.data;
    //await checkResponse(res, "Node details");
    //return res.json();
  };

  // ================== SET PORT ==================
  const setCurrentPort = async (ip, community, deviceType, portNumber) => {
    try {
      // const response = await axios.post(
      //   `${API_BASE_URL}/api/snmp/set`,
      //   {
      //     ip,
      //     community,
      //     deviceType,
      //     category: "eth_port_counters",
      //     operations: [{ oidKey: "Switch_Port_number", value: portNumber, type: "integer" }],
      //   },
      //   { withCredentials: true }
      // );

//console.log("setCurrentPort.....",ip, community, deviceType, portNumber);
       const response = await axios.post(
        `${API_BASE_URL}/api/snmp/set`,
        {
          ip,
          community,
          deviceType,
          category: "eth_port_counters",
          operations: [{ oidKey: "Switch_Port_number", value: portNumber, type: "integer" }],
        },
        { withCredentials: true }
      );

      //console.log("response.....",response);

      if (response.data.status !== "Success") throw new Error(`Failed to set port ${portNumber}`);
      await new Promise((resolve) => setTimeout(resolve, 300));
    } catch (err) {
      console.error(`Failed to set port ${portNumber}:`, err);
      throw err;
    }
  };

  // ================== POLL SNMP DATA ==================
  const pollSnmpData = async (ip, community, deviceType) => {
    if (!ip || !ipv4Regex.test(ip)) throw new Error("Invalid IP address");
    if (!community) throw new Error("Missing community string");

    const updatedPorts = [];

    for (let portNum = 1; portNum <= 8; portNum++) {
      try {
        await setCurrentPort(ip, community, deviceType, portNum);

        const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ip,
            community,
            deviceType,
            category: "eth_port_counters",
            oidKeys: [
              "Unicast_port1", "Broadcast_port1", "Multicast_port1", "Pause_port1",
              "Undersize_port1", "Oversize_port1", "RxErr_port1", "FCSErr_port1",
            ],
          }),
        });

        if (!res.ok) throw new Error(`SNMP request failed: ${res.status}`);

        const data = await res.json();
console.log("data.....",data);
        updatedPorts.push({
          id: portNum,
          port: `${portNum}`,
          inUnicast: data.results?.Unicast_port1 ?? "",
          inBroadcast: data.results?.Broadcast_port1 ?? "",
          inMulticast: data.results?.Multicast_port1 ?? "",
          inPause: data.results?.Pause_port1 ?? "",
          inUndersize: data.results?.Undersize_port1 ?? "",
          inOversize: data.results?.Oversize_port1 ?? "",
          inRxErr: data.results?.RxErr_port1 ?? "",
          inFCSErr: data.results?.FCSErr_port1 ?? "",
        });
      } catch (err) {
        console.error(`Failed to fetch port ${portNum}:`, err);
        updatedPorts.push(ports[portNum - 1] || { id: portNum, port: `${portNum}`, ...Array(8).fill("") });
      }
    }
    return updatedPorts;
  };

  // ================== LOAD DATA ==================
  const loadData = async () => {
    if (!nodeId || isFetching.current) return;

    isFetching.current = true;
    setIsLoading(true);

    try {
      const node = await fetchNodeDetails(nodeId);
      setNodeData(node);

      const updatedPorts = await pollSnmpData(node.ip_address, node.community, node.device_model);
      setPorts(updatedPorts);
    } catch (err) {
      console.error(err);
      setNotification({ type: "error", message: "Failed to load data" });
    } finally {
      isFetching.current = false;
      setIsLoading(false);
    }
  };

  // Initial load + Auto Refresh
  useEffect(() => {
    loadData();
    let interval;
    if (isAutoRefreshEnabled) {
      interval = setInterval(loadData, 5000);
    }
    return () => clearInterval(interval);
  }, [nodeId, isAutoRefreshEnabled]);

  // Manual Refresh
  const handleRefresh = () => {
    if (isAutoRefreshEnabled) return;
    loadData();
  };

  const counters = [
    { label: "In Unicast", key: "inUnicast" },
    { label: "In Broadcast", key: "inBroadcast" },
    { label: "In Multicast", key: "inMulticast" },
    { label: "In Pause", key: "inPause" },
    { label: "In Undersize", key: "inUndersize" },
    { label: "In Oversize", key: "inOversize" },
    { label: "In RxErr", key: "inRxErr" },
    { label: "In FCSErr", key: "inFCSErr" },
  ];

  return (
    <div className="w-full p-6 bg-gray-50 text-gray-800 shadow-md rounded-lg" style={{ minWidth: "900px" }}>
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-semibold">Ethernet and Optical Ports Counter Status</h2>

        <div className="flex items-center gap-4">
          {/* Auto Refresh Toggle */}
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

          <button onClick={handleRefresh} disabled={isLoading || isAutoRefreshEnabled} className="p-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50">
            <RefreshCw size={20} className={isLoading ? "animate-spin" : ""} />
          </button>

          <button onClick={() => window.close()} className="p-2 bg-red-600 text-white rounded hover:bg-red-700">
            <X size={20} />
          </button>
        </div>
      </div>

      {/* Notification */}
      {notification && (
        <div className={`mb-4 p-3 rounded ${notification.type === 'error' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
          {notification.message}
        </div>
      )}

      {/* Info Bar */}
      <div className="flex justify-between text-sm mb-4 text-gray-600">
        <p><span className="font-medium">Source Station:</span> {nodeData?.name || `Node ${nodeId}`}</p>
        <p><span className="font-medium">IP:</span> {nodeData?.ip_address || 'N/A'}</p>
        <p><span className="font-medium">Last Updated:</span> {new Date().toLocaleString()}</p>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg shadow border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-teal-700 text-white">
            <tr>
              <th className="px-6 py-1 text-left border-r border-gray-400">Port</th>
              {counters.map((c) => (
                <th key={c.key} className="px-2 py-2 text-center border-r border-gray-400">{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {ports.map((port, idx) => (
              <tr   key={port.id} className= {idx % 2 === 0 ? "bg-white border-r border-gray-400" : "bg-gray-50 border-r border-gray-400 " }>
                <td className="px-6 py-1 font-medium border-r border-gray-400 ">Port {port.port}</td>
                {counters.map((counter) => (
                  <td key={counter.key} className="px-4 py-1.5 text-center font-mono border-r border-gray-400 ">
                    {port[counter.key] || "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* <div className="mt-6 flex justify-end gap-4">
        <button onClick={handleRefresh} disabled={isLoading} className="px-6 py-2 bg-green-600 text-white rounded hover:bg-green-700">
          Refresh Now
        </button>
        <button onClick={() => window.close()} className="px-6 py-2 bg-red-600 text-white rounded hover:bg-red-700">
          Close
        </button>
      </div> */}
    </div>
  );
};

export default EthernetCounters;

// import React, { useState, useEffect, useRef } from "react";
// import { RefreshCw } from "lucide-react";
// import { useSearchParams } from "react-router-dom";
// import axios from "axios"; // ← Make sure axios is installed and imported
// import { API_BASE_URL } from '../../../../config';

// //export default function Ethoptcountertatus_5022() {
//  const EthernetCounters = () => { 
//   const [searchParams] = useSearchParams();
//   const nodeId = searchParams.get("node");
//   const [isLoading, setIsLoading] = useState(false);
//   const [ports, setPorts] = useState([
//     { id: 1, port: "1", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 2, port: "2", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 3, port: "3", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 4, port: "4", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 5, port: "5", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 6, port: "6", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 7, port: "7", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 8, port: "8", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 9, port: "9", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 10, port: "10", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },

//   ]);

//   const isFetching = useRef(false);

//   // IPv4 validation
//   const ipv4Regex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

//   const fetchNodeDetails = async (nodeId) => {
//     const res = await fetch(`${API_BASE_URL}/api/hierarchical-data/${nodeId}`, {
//       credentials: "include",
//     });
//     if (!res.ok) throw new Error("Failed to fetch node details");
//     return res.json();
//   };

//   // Helper: Set the current port index via SNMP SET
//   const setCurrentPort = async (ip, community, deviceType, portNumber) => {
//     try {
//       const response = await axios.post(
//         `${API_BASE_URL}/api/snmp/set_new`,
//         {
//           ip,
//           community,
//           deviceType,
//           category: "eth_port_counters",
//           operations: [
//             {
//               oidKey: "Switch_Port_number", // or directly use OID if your backend supports it
//               value: portNumber,
//               type: "integer",
//             },
//           ],
//         },
//         { withCredentials: true }
//       );

//       if (response.data.status !== "Success") {
//         throw new Error(`Failed to set port ${portNumber}`);
//       }

//       // Optional: small delay to let the switch process the set
//       await new Promise((resolve) => setTimeout(resolve, 300));
//     } catch (err) {
//       console.error(`Failed to set port ${portNumber}:`, err);
//       throw err; // rethrow to stop polling if critical
//     }
//   };

//   const pollSnmpData = async (ip, community, deviceType) => {
//     if (!ip || !ipv4Regex.test(ip)) {
//       throw new Error("Invalid IP address");
//     }
//     if (!community) {
//       throw new Error("Missing community string");
//     }

//     const updatedPorts = [];

//     // Fetch counters for each port one by one
//     for (let portNum = 1; portNum <= 10; portNum++) {
//       try {
//         // Step 1: Set the current port
//         await setCurrentPort(ip, community, deviceType, portNum);

//         // Step 2: Read all counters for this port
//         const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
//           method: "POST",
//           credentials: "include",
//           headers: { "Content-Type": "application/json" },
//           body: JSON.stringify({
//             ip,
//             community,
//             deviceType,
//             category: "eth_port_counters",
//             oidKeys: [
//               "Unicast_port1",
//               "Broadcast_port1",
//               "Multicast_port1",
//               "Pause_port1",
//               "Undersize_port1",
//               "Oversize_port1",
//               "RxErr_port1",
//               "FCSErr_port1",
//             ], // Your backend should return the same OIDs regardless of selected port
//           }),
//         });

//         if (!res.ok) {
//           throw new Error(`SNMP request failed: ${res.status}`);
//         }

//         const data = await res.json();
//         console.log(`Counters for Port ${portNum}:`, data);

//         // Map the results (assuming backend returns counters for the currently selected port)
//         updatedPorts.push({
//           id: portNum,
//           port: `${portNum}`,
//           inUnicast: data.results?.Unicast_port1 ?? "",
//           inBroadcast: data.results?.Broadcast_port1 ?? "",
//           inMulticast: data.results?.Multicast_port1 ?? "",
//           inPause: data.results?.Pause_port1 ?? "",
//           inUndersize: data.results?.Undersize_port1 ?? "",
//           inOversize: data.results?.Oversize_port1 ?? "",
//           inRxErr: data.results?.RxErr_port1 ?? "",
//           inFCSErr: data.results?.FCSErr_port1 ?? "",
//         });
//       } catch (err) {
//         console.error(`Failed to fetch port ${portNum} counters:`, err);
//         // Push empty values or keep previous
//         updatedPorts.push(ports[portNum - 1]);
//       }
//     }

//     return updatedPorts;
//   };

//   // Fetch data (initial + polling)
//   useEffect(() => {
//     if (!nodeId || isFetching.current) return;

//     const loadData = async () => {
//       if (isFetching.current) return;
//       isFetching.current = true;

//       try {
//         const node = await fetchNodeDetails(nodeId);
//         const updatedPorts = await pollSnmpData(
//           node.ip_address,
//           node.community, // ← fallback to private if missing
//           node.device_model
//         );
//         setPorts(updatedPorts);
//       } catch (err) {
//         console.error("Failed to load Ethernet/Optical counters:", err);
//       } finally {
//         isFetching.current = false;
//       }
//     };

//     loadData(); // initial load
//     const interval = setInterval(loadData, 5000); // every 5s

//     return () => clearInterval(interval);
//   }, [nodeId]);

//   // Manual refresh button handler
//   const handleRefresh = async () => {
//     if (!nodeId || isFetching.current) return;

//     isFetching.current = true;
//     try {
//       const node = await fetchNodeDetails(nodeId);
//       const updatedPorts = await pollSnmpData(
//         node.ip_address,
//         node.community ,
//         node.device_model
//       );
//       setPorts(updatedPorts);
//     } catch (err) {
//       console.error("Manual refresh failed:", err);
//     } finally {
//       isFetching.current = false;
//     }
//   };

//   const counters = [
//     { label: "In Unicast", key: "inUnicast" },
//     { label: "In Broadcast", key: "inBroadcast" },
//     { label: "In Multicast", key: "inMulticast" },
//     { label: "In Pause", key: "inPause" },
//     { label: "In Undersize", key: "inUndersize" },
//     { label: "In Oversize", key: "inOversize" },
//     { label: "In RxErr", key: "inRxErr" },
//     { label: "In FCSErr", key: "inFCSErr" },
//   ];

//   return (
//     <div className="w-213 p-6 bg-gray-50 text-gray-800 shadow-md rounded-lg " style={{ minWidth: "800px" }}>


//     <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
//       <h2 className="text-xl text-center font-bold text-gray-800 mb-2"></h2>
//       <div className="flex items-center gap-2">

//            {/* Sliding Toggle Button */}
//           <div
//             style={{
//               width: '60px',
//               height: '30px',
//               backgroundColor: isAutoRefreshEnabled
//                 ? '#22c55e'
//                 : '#d1d5db',
//               borderRadius: '15px',
//               position: 'relative',
//               cursor: 'pointer',
//               transition: 'background-color 0.3s',
//               display: 'flex',
//               alignItems: 'center',
//               padding: '2px',
//             }}
//             onClick={() => setIsAutoRefreshEnabled((prev) => !prev)}
//             title={
//               isAutoRefreshEnabled
//                 ? 'Disable Auto-Refresh'
//                 : 'Enable Auto-Refresh'
//             }
//           >
//             <motion.div
//               style={{
//                 width: '26px',
//                 height: '26px',
//                 backgroundColor: 'white',
//                 borderRadius: '50%',
//                 boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
//               }}
//               animate={{
//                 x: isAutoRefreshEnabled ? 30 : 0,
//               }}
//               transition={{
//                 type: 'spring',
//                 stiffness: 300,
//                 damping: 20,
//               }}
//             />
//             <span
//               style={{
//                 position: 'absolute',
//                 left: isAutoRefreshEnabled ? '8px' : '28px',
//                 color: isAutoRefreshEnabled ? 'white' : '#4b5563',
//                 fontSize: '12px',
//                 fontWeight: '600',
//               }}
//             >
//               {isAutoRefreshEnabled ? 'ON' : 'OFF'}
//             </span>
//           </div>
          
//         <button
//           onClick={handleRefresh}
//           className="p-1.5 rounded-md border border-green-600 bg-green-600 hover:bg-green-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-green-600"
//           aria-label="Refresh configuration"
//           title="Refresh configuration"
//           disabled={isAutoRefreshEnabled || isPinging || isFetching.current}
//         >
//           <RefreshCw
//               size={18}
//               className={`text-white bg-green-600 p-0.5 rounded shadow-sm ${
//                 isLoading || isPinging
//                   ? 'animate-spin'
//                   : ''
//               }`}
//             />
//         </button>
//         <button
//           onClick={() => window.close()}
//           className="p-1.5 rounded-md border border-red-600 bg-red-600 hover:bg-red-700 transition-colors cursor-pointer"
//           aria-label="Close window"
//           title="Close window"
//           disabled={isLoading}
//         >
//           <X size={18} className="text-white bg-red-600 p-0.5 rounded shadow-sm" />
//         </button>
//         <label className="mr-0 ml-5 font-medium text-gray-600">Status:</label>
//         <select
//           value={statusFilter}
//           onChange={(e) => setStatusFilter(e.target.value)}
//           className="border border-gray-200 rounded-lg px-3 py-1 bg-white focus:outline-none focus:ring-2 focus:ring-blue-400 transition shadow-sm"
//           disabled={isLoading}
//         >
//           <option>All</option>
//           <option>ON</option>
//           <option>OFF</option>
//         </select>
//       </div>
//     </div>
//     {notification && (
//       <div
//         className={`mb-4 p-3 rounded-md ${
//           notification.type === 'success'
//             ? 'bg-green-100 text-green-800'
//             : notification.type === 'warning'
//             ? 'bg-yellow-100 text-yellow-800'
//             : 'bg-red-100 text-red-800'
//         }`}
//       >
//         {notification.message}
//       </div>
//     )}
//     <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
//       <div className="flex items-center w-full sm:w-auto">
//       </div>
//     </div>
//     <div className="flex flex-col sm:flex-row justify-between mb-4 text-sm text-gray-600">
//       <p>
//         <span className="font-medium">Source Station:</span> {nodeData?.name || `Node ${nodeId}`}
//       </p>
//         <p>
//           <span className="font-medium">Station Ip:</span>
//           {nodeData ? ` ${nodeData.ip_address}` : 'N/A'}
//         </p>
//       <p>
//         <span className="font-medium">Last Updated:</span> {new Date().toLocaleString()}
//       </p>
//     </div>

//       {/* Custom Scrollbar Styling */}
//       <style>{`
//         ::-webkit-scrollbar {
//           width: 8px;
//           height: 8px;
//         }
//         ::-webkit-scrollbar-track {
//           background: #edf2f7;
//           border-radius: 4px;
//         }
//         ::-webkit-scrollbar-thumb {
//           background: #cbd5e0;
//           border-radius: 4px;
//         }
//         ::-webkit-scrollbar-thumb:hover {
//           background: #a0aec0;
//         }
//       `}</style>

//       {/* Title */}
//       <h2 className="text-2xl font-semibold mb-6 ">Ethernet and Optical Ports Counter Status </h2>

//       {/* Header Bar emerald*/}
//       <div className="bg-teal-700 text-white px-4 py-3 flex items-center gap-3 text-sm font-bold uppercase tracking-wider rounded-t-lg">
//         <RefreshCw size={18} />
//         Ethernet and Optical Ports Counter Status
//       </div>

//       {/* Table Container */}
//       <div className="bg-white rounded-b-lg shadow-sm border border-gray-200 overflow-hidden border-r border-gray-400 ">
//         <div className="overflow-x-auto max-h-[600px]">
//           <table className="w-200 text-sm">
//             <thead className="bg-gray-100 sticky top-0 z-10">
//               <tr  className="border-b border-gray-400" >
//                 <th className="px-6 py-0 text-left font-semibold text-gray-700 border-r border-gray-400">
//                   Port
//                 </th>
//                 {counters.map((counter) => (
//                   <th
//                     key={counter.key}
//                     className="px-1 py-1 text-center font-semibold text-gray-700 border-r border-gray-400 last:border-r-0"
//                   >
//                     {counter.label}
//                   </th>
//                 ))}
//               </tr>
//             </thead>
//             {/* <tbody className="divide-y divide-gray-200">
//   {ports.map((port, idx) => (
//     <tr
//       key={port.id}
//       className={`
//         ${idx % 2 === 0 ? "bg-white" : "bg-gray-50"} 
//         hover:bg-gray-100 transition-colors
//         border-b border-gray-800 last:border-b-0
//       `}
//     >
//       <td className="px-6 py-4 font-medium text-gray-800 border-r border-gray-800">
//         Port {port.port}
//       </td>
//       {counters.map((counter) => (
//         <td
//           key={counter.key}
//           className="px-4 py-4 text-center border-r border-gray-800 last:border-r-0"
//         >
//           <div className="inline-block   px-4 py-1 min-w-[70px] rounded font-mono text-xs font-medium">
//             {port[counter.key] || "—"}
//           </div>
//         </td>
//       ))}
//     </tr>
//   ))}
// </tbody> */}
//              <tbody>
//               {ports.map((port, idx) => (
//                 <tr
//                   key={port.id}
//                   className={`${idx % 2 === 0 ? "bg-white" : "bg-gray-50"} hover:bg-gray-100 transition border-b border-gray-400 last:border-b-0 `}
//                 >
//                   <td className="px-4 py-1 font-medium text-gray-800 border-r border-gray-400">
//                     Port {port.port}
//                   </td>
//                   {counters.map((counter) => (
//                     <td
//                       key={counter.key}
//                       className="px-1 py-1 text-center border-r border-gray-400 last:border-r-0"
//                     >
//                       {/* <div className="inline-block bg-gray-100 border border-gray-400 px-1 py-0.5 min-w-16 font-mono text-xs rounded"> */}
//                            <div className="inline-block " >
//                            {port[counter.key] || "—"}
//                       </div>
//                     </td>
//                   ))}
//                 </tr>
//               ))}
//             </tbody> 
//           </table>
//         </div>
//       </div>

//       {/* Action Buttons */}
//       <div className="mt-6 flex justify-end gap-4">
//         <button
//           onClick={handleRefresh}
//           disabled={isFetching.current}
//           className="inline-flex items-center px-6 py-2 rounded-md text-sm font-medium text-white bg-green-600 hover:bg-green-700 disabled:bg-green-400 disabled:cursor-not-allowed transition-colors duration-150 shadow-sm"
//         >
//           <RefreshCw size={16} className="mr-2" />
//           Refresh
//         </button>

//         <button
//           onClick={() => window.close()}
//           className="px-6 py-2 rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 transition shadow"
//         >
//           Close
//         </button>
//       </div>
//     </div>
//   );
// } 

// export default EthernetCounters;

// // import React from 'react';

// // const EthernetCounters = () => {
// //   return <div>Ethernet Counters aaaaaaaaaaaaaaaaaaaa </div>;
// // };

// // export default EthernetCounters;


// import React, { useState, useEffect, useRef } from "react";
// import { RefreshCw } from "lucide-react";
// import { useSearchParams } from "react-router-dom";
// import axios from "axios"; // ← Make sure axios is installed and imported
// import { API_BASE_URL } from '../../../../config';

// //export default function Ethoptcountertatus_5022() {
//  const EthernetCounters = () => { 
//   const [searchParams] = useSearchParams();
//   const nodeId = searchParams.get("node");

//   const [ports, setPorts] = useState([
//     { id: 1, port: "1", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 2, port: "2", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 3, port: "3", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 4, port: "4", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 5, port: "5", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 6, port: "6", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 7, port: "7", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 8, port: "8", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 9, port: "9", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 10, port: "10", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },

//   ]);

//   const isFetching = useRef(false);

//   // IPv4 validation
//   const ipv4Regex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

//   const fetchNodeDetails = async (nodeId) => {
//     const res = await fetch(`${API_BASE_URL}/api/hierarchical-data/${nodeId}`, {
//       credentials: "include",
//     });
//     if (!res.ok) throw new Error("Failed to fetch node details");
//     return res.json();
//   };

//   // Helper: Set the current port index via SNMP SET
//   const setCurrentPort = async (ip, community, deviceType, portNumber) => {
//     try {
//       const response = await axios.post(
//         `${API_BASE_URL}/api/snmp/set_new`,
//         {
//           ip,
//           community,
//           deviceType,
//           category: "eth_port_counters",
//           operations: [
//             {
//               oidKey: "Switch_Port_number", // or directly use OID if your backend supports it
//               value: portNumber,
//               type: "integer",
//             },
//           ],
//         },
//         { withCredentials: true }
//       );

//       if (response.data.status !== "Success") {
//         throw new Error(`Failed to set port ${portNumber}`);
//       }

//       // Optional: small delay to let the switch process the set
//       await new Promise((resolve) => setTimeout(resolve, 300));
//     } catch (err) {
//       console.error(`Failed to set port ${portNumber}:`, err);
//       throw err; // rethrow to stop polling if critical
//     }
//   };

//   const pollSnmpData = async (ip, community, deviceType) => {
//     if (!ip || !ipv4Regex.test(ip)) {
//       throw new Error("Invalid IP address");
//     }
//     if (!community) {
//       throw new Error("Missing community string");
//     }

//     const updatedPorts = [];

//     // Fetch counters for each port one by one
//     for (let portNum = 1; portNum <= 10; portNum++) {
//       try {
//         // Step 1: Set the current port
//         await setCurrentPort(ip, community, deviceType, portNum);

//         // Step 2: Read all counters for this port
//         const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
//           method: "POST",
//           credentials: "include",
//           headers: { "Content-Type": "application/json" },
//           body: JSON.stringify({
//             ip,
//             community,
//             deviceType,
//             category: "eth_port_counters",
//             oidKeys: [
//               "Unicast_port1",
//               "Broadcast_port1",
//               "Multicast_port1",
//               "Pause_port1",
//               "Undersize_port1",
//               "Oversize_port1",
//               "RxErr_port1",
//               "FCSErr_port1",
//             ], // Your backend should return the same OIDs regardless of selected port
//           }),
//         });

//         if (!res.ok) {
//           throw new Error(`SNMP request failed: ${res.status}`);
//         }

//         const data = await res.json();
//         console.log(`Counters for Port ${portNum}:`, data);

//         // Map the results (assuming backend returns counters for the currently selected port)
//         updatedPorts.push({
//           id: portNum,
//           port: `${portNum}`,
//           inUnicast: data.results?.Unicast_port1 ?? "",
//           inBroadcast: data.results?.Broadcast_port1 ?? "",
//           inMulticast: data.results?.Multicast_port1 ?? "",
//           inPause: data.results?.Pause_port1 ?? "",
//           inUndersize: data.results?.Undersize_port1 ?? "",
//           inOversize: data.results?.Oversize_port1 ?? "",
//           inRxErr: data.results?.RxErr_port1 ?? "",
//           inFCSErr: data.results?.FCSErr_port1 ?? "",
//         });
//       } catch (err) {
//         console.error(`Failed to fetch port ${portNum} counters:`, err);
//         // Push empty values or keep previous
//         updatedPorts.push(ports[portNum - 1]);
//       }
//     }

//     return updatedPorts;
//   };

//   // Fetch data (initial + polling)
//   useEffect(() => {
//     if (!nodeId || isFetching.current) return;

//     const loadData = async () => {
//       if (isFetching.current) return;
//       isFetching.current = true;

//       try {
//         const node = await fetchNodeDetails(nodeId);
//         const updatedPorts = await pollSnmpData(
//           node.ip_address,
//           node.community, // ← fallback to private if missing
//           node.device_model
//         );
//         setPorts(updatedPorts);
//       } catch (err) {
//         console.error("Failed to load Ethernet/Optical counters:", err);
//       } finally {
//         isFetching.current = false;
//       }
//     };

//     loadData(); // initial load
//     const interval = setInterval(loadData, 5000); // every 5s

//     return () => clearInterval(interval);
//   }, [nodeId]);

//   // Manual refresh button handler
//   const handleRefresh = async () => {
//     if (!nodeId || isFetching.current) return;

//     isFetching.current = true;
//     try {
//       const node = await fetchNodeDetails(nodeId);
//       const updatedPorts = await pollSnmpData(
//         node.ip_address,
//         node.community ,
//         node.device_model
//       );
//       setPorts(updatedPorts);
//     } catch (err) {
//       console.error("Manual refresh failed:", err);
//     } finally {
//       isFetching.current = false;
//     }
//   };

//   const counters = [
//     { label: "In Unicast", key: "inUnicast" },
//     { label: "In Broadcast", key: "inBroadcast" },
//     { label: "In Multicast", key: "inMulticast" },
//     { label: "In Pause", key: "inPause" },
//     { label: "In Undersize", key: "inUndersize" },
//     { label: "In Oversize", key: "inOversize" },
//     { label: "In RxErr", key: "inRxErr" },
//     { label: "In FCSErr", key: "inFCSErr" },
//   ];

//   return (
//     <div className="w-full p-6 bg-gray-50 text-gray-800 shadow-md rounded-lg" style={{ minWidth: "800px" }}>
//       {/* Custom Scrollbar Styling */}
//       <style>{`
//         ::-webkit-scrollbar {
//           width: 8px;
//           height: 8px;
//         }
//         ::-webkit-scrollbar-track {
//           background: #edf2f7;
//           border-radius: 4px;
//         }
//         ::-webkit-scrollbar-thumb {
//           background: #cbd5e0;
//           border-radius: 4px;
//         }
//         ::-webkit-scrollbar-thumb:hover {
//           background: #a0aec0;
//         }
//       `}</style>

//       {/* Title */}
//       <h2 className="text-2xl font-semibold mb-6">Ethernet and Optical Ports Counter Status </h2>

//       {/* Header Bar */}
//       <div className="bg-black text-white px-4 py-3 flex items-center gap-3 text-sm font-bold uppercase tracking-wider rounded-t-lg">
//         <RefreshCw size={18} />
//         Ethernet and Optical Ports Counter Status
//       </div>

//       {/* Table Container */}
//       <div className="bg-white rounded-b-lg shadow-sm border border-gray-200 overflow-hidden">
//         <div className="overflow-x-auto max-h-[600px]">
//           <table className="w-full text-sm">
//             <thead className="bg-gray-100 sticky top-0 z-10">
//               <tr>
//                 <th className="px-6 py-3 text-left font-semibold text-gray-700 border-r border-gray-300">
//                   Port
//                 </th>
//                 {counters.map((counter) => (
//                   <th
//                     key={counter.key}
//                     className="px-6 py-3 text-center font-semibold text-gray-700 border-r border-gray-300 last:border-r-0"
//                   >
//                     {counter.label}
//                   </th>
//                 ))}
//               </tr>
//             </thead>
//             <tbody>
//               {ports.map((port, idx) => (
//                 <tr
//                   key={port.id}
//                   className={`${idx % 2 === 0 ? "bg-white" : "bg-gray-50"} hover:bg-gray-100 transition`}
//                 >
//                   <td className="px-6 py-3 font-medium text-gray-800 border-r border-gray-200">
//                     Port {port.port}
//                   </td>
//                   {counters.map((counter) => (
//                     <td
//                       key={counter.key}
//                       className="px-6 py-3 text-center border-r border-gray-200 last:border-r-0"
//                     >
//                       <div className="inline-block bg-gray-100 border border-gray-400 px-4 py-1.5 min-w-28 font-mono text-xs rounded">
//                         {port[counter.key] || "—"}
//                       </div>
//                     </td>
//                   ))}
//                 </tr>
//               ))}
//             </tbody>
//           </table>
//         </div>
//       </div>

//       {/* Action Buttons */}
//       <div className="mt-6 flex justify-end gap-4">
//         <button
//           onClick={handleRefresh}
//           disabled={isFetching.current}
//           className="inline-flex items-center px-6 py-2 rounded-md text-sm font-medium text-white bg-green-600 hover:bg-green-700 disabled:bg-green-400 disabled:cursor-not-allowed transition-colors duration-150 shadow-sm"
//         >
//           <RefreshCw size={16} className="mr-2" />
//           Refresh
//         </button>

//         <button
//           onClick={() => window.close()}
//           className="px-6 py-2 rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 transition shadow"
//         >
//           Close
//         </button>
//       </div>
//     </div>
//   );
// } 

// export default EthernetCounters;
