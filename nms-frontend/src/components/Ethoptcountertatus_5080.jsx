
import React, { useState, useEffect, useRef } from "react";
import { RefreshCw, X } from "lucide-react";
import { motion } from "framer-motion";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from '../config';

export default function Ethoptcountertatus_5040() {
  const [searchParams] = useSearchParams();
  const nodeId = searchParams.get("node");

  // ================== STATES ==================
  const [ports, setPorts] = useState([
    { id: 1, port: "1", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
    { id: 2, port: "2", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
    { id: 3, port: "3", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
    { id: 4, port: "4", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
  ]);

  const [nodeData, setNodeData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isAutoRefreshEnabled, setIsAutoRefreshEnabled] = useState(true);
  const [notification, setNotification] = useState(null);

  const isFetching = useRef(false);

  const ipv4Regex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

  // ================== FETCH NODE DETAILS ==================
  const fetchNodeDetails = async (nodeId) => {
    const res = await fetch(`${API_BASE_URL}/api/hierarchical-data/${nodeId}`, {
      credentials: "include",
    });
    if (!res.ok) throw new Error("Failed to fetch node details");
    return res.json();
  };

  // ================== SET CURRENT PORT ==================
  const setCurrentPort = async (ip, community, deviceType, portNumber) => {
    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/snmp/set_new`,
        {
          ip,
          community,
          deviceType,
          category: "eth_port_counters",
          operations: [
            {
              oidKey: "Switch_Port_number",
              value: portNumber,
              type: "integer",
            },
          ],
        },
        { withCredentials: true }
      );

      if (response.data.status !== "Success") {
        throw new Error(`Failed to set port ${portNumber}`);
      }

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

    for (let portNum = 1; portNum <= 4; portNum++) {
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
        updatedPorts.push(ports[portNum - 1]);
      }
    }
    return updatedPorts;
  };

  // ================== LOAD DATA ==================
  const loadData = async () => {
    if (!nodeId || isFetching.current) return;

    isFetching.current = true;
    setIsLoading(true);
    setNotification(null);

    try {
      const node = await fetchNodeDetails(nodeId);
      setNodeData(node);

      const updatedPorts = await pollSnmpData(
        node.ip_address,
        node.community,
        node.device_model
      );
      setPorts(updatedPorts);
    } catch (err) {
      console.error(err);
      setNotification({ type: "error", message: "Failed to load Ethernet counters. Please try again." });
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
                    width: '60px', height: '30px', backgroundColor: isAutoRefreshEnabled ? '#22c55e' : '#d1d5db',
                    borderRadius: '15px', position: 'relative', cursor: 'pointer'
                  }}
                  onClick={() => setIsAutoRefreshEnabled((prev) => !prev)}
                >
                  <motion.div
                    style={{ width: '26px', height: '26px', backgroundColor: 'white', borderRadius: '50%' }}
                    animate={{ x: isAutoRefreshEnabled ? 30 : 0 }}
                    transition={{ type: 'spring', stiffness: 300 }}
                  />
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
    
        </div>
  );
}


// import React, { useState } from "react";
// import { RefreshCw } from "lucide-react";

// export default function Ethoptcountertatus_5080() {
//   const [ports] = useState([
//     { id: 1, port: "1", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 2, port: "2", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 3, port: "3", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 4, port: "4", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 5, port: "5", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 6, port: "6", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 7, port: "7", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//     { id: 8, port: "8", inUnicast: "", inBroadcast: "", inMulticast: "", inPause: "", inUndersize: "", inOversize: "", inRxErr: "", inFCSErr: "" },
//   ]);

//   const rows = [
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
//     <div className="min-h-screen bg-white p-6 font-[Arial] text-sm">
//       {/* Main Window Container */}
//       <div 
//         className="w-[1200px] mx-auto bg-white border-2 border-gray-600"
//         style={{ fontFamily: '"Microsoft Sans Serif", Tahoma, Arial, sans-serif' }}
//       >
//         {/* Header - Classic Black Bar */}
//         <div className="bg-black text-white px-4 py-2 flex items-center gap-2 text-xs uppercase font-bold tracking-wider">
//           <RefreshCw className="w-4 h-4" />
//           Ethernet and Optical Ports Counter Status
//         </div>

//         {/* Table Area with Sunken Border */}
//         <div className="p-4 bg-gray-100">
//           <div className="border-2 border-t-gray-900 border-l-gray-700 border-b-gray-700 border-r-gray-100 bg-white">
//             <table className="w-full text-xs">
//               <thead>
//                 <tr className="bg-gray-300">
//                   <th className="px-4 py-2 text-left font-bold border-r-2 border-b-2 border-gray-700">
//                     Description
//                   </th>
//                   {ports.map((port) => (
//                     <th
//                       key={port.id}
//                       className="px-4 py-2 text-center font-bold border-r-2 border-b-2 border-gray-700"
//                     >
//                       Port {port.port}
//                     </th>
//                   ))}
//                 </tr>
//               </thead>
//               <tbody>
//                 {rows.map((row, idx) => (
//                   <tr
//                     key={row.key}
//                     className={idx % 2 === 0 ? "bg-white" : "bg-gray-100"}
//                   >
//                     <td className="px-4 py-2 font-bold border-r-2 border-gray-700">
//                       {row.label}
//                     </td>
//                     {ports.map((p) => (
//                       <td
//                         key={p.id}
//                         className="px-4 py-2 text-center border-r-2 border-gray-700"
//                       >
//                         <div className="bg-white border border-gray-500 px-3 py-1 min-w-24 font-mono text-xs">
//                           {p[row.key] || "-"}
//                         </div>
//                       </td>
//                     ))}
//                   </tr>
//                 ))}
//               </tbody>
//             </table>
//           </div>

//           {/* Footer - Exactly like RSTPStatus */}
//           {/* <div className="bg-gray-200 px-4 py-2 text-xs text-black flex justify-between border-t border-black">
//             <span>Total Ports: {ports.length}</span>
//             <span>Status: Active</span>
//           </div> */}
//         </div>
//       </div>

//       {/* Action Buttons - NOW OUTSIDE the main container, just like RSTPStatus */}
// <div className="w-full  px-85 py-10 flex justify-end gap-4 bg-white">
//         <button
//           className="px-4 py-1 border border-black bg-green-200 text-black text-xs hover:bg-green-600 hover:text-white transition"
//           onClick={() => window.location.reload()}
//         >
//           Refresh
//         </button>
//         <button
//           className="px-5 py-1.2 border border-black bg-red-200 text-black text-xs hover:bg-red-600 hover:text-white transition"
//           onClick={() => window.close()}
//         >
//           Close
//         </button>
//       </div>
//     </div>
//   );
// }