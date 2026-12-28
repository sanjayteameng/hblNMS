// // import React from 'react';

// // const OpticalLogicalEthPortStatus = () => {
// //   return <div>Optical logical Eth port status</div>;
// // };

// // export default OpticalLogicalEthPortStatus;

import React, { useState, useEffect, useRef } from "react";
import { RefreshCw, X } from "lucide-react";
import { motion } from "framer-motion";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from '../../../../config';

const OpticalLogicalEthPortStatus = () => {
  const [searchParams] = useSearchParams();
  const nodeId = searchParams.get("node");

  const [opticalData, setOpticalData] = useState({
    OPT1A: { LOS: "OFF", LOF: "OFF", LE: "ON", BER: "OFF" },
    OPT1B: { LOS: "OFF", LOF: "LOS_ON", LE: "OFF", BER: "OFF" },
    OPT2A: { LOS: "ON", LOF: "OFF", LE: "OFF", BER: "ON" },
    OPT2B: { LOS: "OFF", LOF: "OFF", LE: "OFF", BER: "OFF" },
  });

  const [nodeData, setNodeData] = useState(null);
  const [isAutoRefreshEnabled, setIsAutoRefreshEnabled] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [notification, setNotification] = useState(null);

  const isFetching = useRef(false);
  const intervalRef = useRef(null);

  // Show notification helper
  const showNotification = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchNodeDetails = async (nodeId) => {
    const res = await fetch(`${API_BASE_URL}/api/hierarchical-data/${nodeId}`, {
      credentials: "include",
    });
    if (!res.ok) throw new Error("Failed to fetch node details");
    return res.json();
  };

  const pollOpticalStatus = async (ip, community, deviceType, mockMode = 0) => {
    // ==================== MOCK MODE ====================
    if (mockMode === 1) {
      setOpticalData({
        OPT1A: { LOS: "OFF", LOF: "OFF", LE: "OFF", BER: "OFF" },
        OPT1B: { LOS: "OFF", LOF: "OFF", LE: "OFF", BER: "OFF" },
        OPT2A: { LOS: "OFF", LOF: "OFF", LE: "OFF", BER: "OFF" },
        OPT2B: { LOS: "OFF", LOF: "OFF", LE: "OFF", BER: "OFF" },
      });
      setIsLoading(false);
      return;
    }
    // ===================================================

    try {
      setIsLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ip,
          community,
          deviceType,
          category: "optical_logical_eth_status",
          oidKeys: [
            "OPT1A_LOS", "OPT1A_LOF", "OPT1A_LE", "OPT1A_BER",
            "OPT1B_LOS", "OPT1B_LOF", "OPT1B_LE", "OPT1B_BER",
            "OPT2A_LOS", "OPT2A_LOF", "OPT2A_LE", "OPT2A_BER",
            "OPT2B_LOS", "OPT2B_LOF", "OPT2B_LE", "OPT2B_BER",
          ],
        }),
      });

      if (!res.ok) throw new Error("Failed to fetch Optical status");

      const data = await res.json();
      const r = data.results || {};

console.log("r",r);

      setOpticalData({
        OPT1A: {
          LOS: r.OPT1A_LOS === '1' ? 'LOS_ON' : 'LOS_OFF', //'UP' : 'DOWN',
          LOF: r.OPT1A_LOF === '1' ? 'ON' : 'OFF',
          LE: r.OPT1A_LE === '1' ? 'ON' : 'OFF',
          BER: r.OPT1A_BER === '1' ? 'ON' : 'OFF',
        },
        OPT1B: {
          LOS: r.OPT1A_LOS === '1' ? 'LOS_ON' : 'LOS_OFF', // 'UP' : 'DOWN',
          LOF: r.OPT1A_LOF === '1' ? 'ON' : 'OFF',
          LE: r.OPT1A_LE === '1' ? 'ON' : 'OFF',
          BER: r.OPT1A_BER === '1' ? 'ON' : 'OFF',
        },
        OPT2A: {
         LOS: r.OPT1A_LOS === '1' ? 'LOS_ON' : 'LOS_OFF', // 'UP' : 'DOWN',
          LOF: r.OPT1A_LOF === '1' ? 'ON' : 'OFF',
          LE: r.OPT1A_LE === '1' ? 'ON' : 'OFF',
          BER: r.OPT1A_BER === '1' ? 'ON' : 'OFF',
        },
        OPT2B: {
         LOS: r.OPT1A_LOS === '1' ? 'LOS_ON' : 'LOS_OFF', // 'UP' : 'DOWN',
          LOF: r.OPT1A_LOF === '1' ? 'ON' : 'OFF',
          LE: r.OPT1A_LE === '1' ? 'ON' : 'OFF',
          BER: r.OPT1A_BER === '1' ? 'ON' : 'OFF',
        },
      });
    } catch (err) {
      console.error("Failed to fetch Optical & Logical Eth Ports Status:", err);
      showNotification("Failed to fetch optical port status", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const loadData = async () => {
    if (!nodeId || isFetching.current) return;

    isFetching.current = true;
    try {
      const node = await fetchNodeDetails(nodeId);
      setNodeData(node);

      await pollOpticalStatus(
        node.ip_address, 
        node.community, 
        node.device_model,
        node.mockMode || 0          // Pass mockMode
      );
    } catch (err) {
      console.error(err);
      showNotification("Failed to load node data", "error");
    } finally {
      isFetching.current = false;
    }
  };

  // Auto Refresh Logic
  useEffect(() => {
    if (!nodeId) return;

    loadData();

    if (isAutoRefreshEnabled) {
      intervalRef.current = setInterval(loadData, 8000);
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [nodeId, isAutoRefreshEnabled]);

  const handleRefresh = async () => {
    if (isFetching.current) return;
    await loadData();
  };

  const getStatusColor = (status) => {
    const s = String(status).toUpperCase();
    return s === "ON" || s === "LOS_ON" ? "text-red-600 font-medium" : "text-green-600 font-medium";
  };

  const ports = ["OPT1A", "OPT1B", "OPT2A", "OPT2B"];
  const parameters = ["LOS", "LOF", "LE", "BER"];

  return (
    <div className="w-full p-6 bg-gray-50 text-gray-400 shadow-md rounded-lg min-w-[600px]">
      <style>{`
        ::-webkit-scrollbar { width: 8px; height: 8px; }
        ::-webkit-scrollbar-track { background: #edf2f7; border-radius: 4px; }
        ::-webkit-scrollbar-thumb { background: #cbd5e0; border-radius: 4px; }
      `}</style>

      {/* Header */}
      <div className="text-2xl font-bold text-gray-900 flex items-center gap-3">
        <h2 className="text-2xl font-semibold">Optical & Logical Eth Ports Status</h2>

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

          <button
            onClick={handleRefresh}
            disabled={isLoading || isAutoRefreshEnabled}
            className="p-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 transition"
            title="Manual Refresh"
          >
            <RefreshCw size={20} className={isLoading ? "animate-spin" : ""} />
          </button>

          <button
            onClick={() => window.close()}
            className="p-2 bg-red-600 text-white rounded hover:bg-red-700 transition"
            title="Close"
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
      {/* <div className="flex justify-between text-sm mb-4 text-gray-600 bg-white p-3 rounded-lg shadow-sm">
        <p><span className="font-medium">Source Station:</span> {nodeData?.name || `Node ${nodeId}`}</p>
        <p><span className="font-medium">IP:</span> {nodeData?.ip_address || 'N/A'}</p>
        <p><span className="font-medium">Last Updated:</span> {new Date().toLocaleString()}</p>
      </div> */}

        <div className="mt-1 text-sm text-gray-600 space-y-0.5">
            {isLoading ? (
              <div className="flex items-center gap-2">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                {/* <span>Loading node details...</span> */}
              </div>
            ) : nodeData ? (
              <>
                <div>Node: {nodeData?.name || nodeData?.hostname || nodeData?.device_name || `Node ${nodeId}`}</div>
                <div>IP: {nodeData?.ip_address || 'IP not available'}</div>
              </>
            ) : nodeId ? (
              <div>Node: {nodeId}</div>
            ) : (
              <div>Node: (not provided)</div>
            )}
          </div>
      



      {/* ==================== LOADING STATE ==================== */}
      {isLoading ? (
        <div className="bg-white border border-gray-200 rounded-lg p-12 flex flex-col items-center justify-center min-h-[400px]">
          <RefreshCw size={48} className="animate-spin text-teal-600 mb-4" />
          <p className="text-lg font-medium text-gray-700">
            Optical Interface configuration...
          </p>
          <p className="text-sm text-gray-500 mt-2">Please wait while fetching latest status</p>
        </div>
      ) : (
        /* ==================== MAIN TABLE ==================== */
        <div className="bg-white border border-gray-400 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-teal-700 text-white sticky top-0">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold border-r border-gray-400 w-28">Parameter</th>
                  {ports.map((port) => (
                    <th key={port} className="px-4 py-3 text-center font-semibold border-r border-gray-400 last:border-r-0 w-24">
                      {port}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {parameters.map((param) => (
                  <tr key={param} className="border-b border-gray-400 hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-700 font-medium border-r border-gray-400">{param}</td>
                    {ports.map((port) => (
                      <td key={`${port}-${param}`} className="px-4 py-3 text-center border-r border-gray-400 last:border-r-0">
                        <span className={getStatusColor(opticalData[port][param])}>
                          {opticalData[port][param]}
                        </span>
                      </td>
                    ))}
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

export default OpticalLogicalEthPortStatus;


// import React, { useState, useEffect, useRef } from "react";
// import { RefreshCw, X } from "lucide-react";
// import { motion } from "framer-motion";
// import { useSearchParams } from "react-router-dom";
// import axios from "axios";
// import { API_BASE_URL } from '../../../../config';

// const OpticalLogicalEthPortStatus = () => {
//   const [searchParams] = useSearchParams();
//   const nodeId = searchParams.get("node");

//   const [opticalData, setOpticalData] = useState({
//     OPT1A: { LOS: "OFF", LOF: "OFF", LE: "ON", BER: "OFF" },
//     OPT1B: { LOS: "OFF", LOF: "LOS_ON", LE: "OFF", BER: "OFF" },
//     OPT2A: { LOS: "ON", LOF: "OFF", LE: "OFF", BER: "ON" },
//     OPT2B: { LOS: "OFF", LOF: "OFF", LE: "OFF", BER: "OFF" },
//   });

//   const [nodeData, setNodeData] = useState(null);
//   const [isAutoRefreshEnabled, setIsAutoRefreshEnabled] = useState(true);
//   const [isLoading, setIsLoading] = useState(false);
//   const [notification, setNotification] = useState(null);

//   const isFetching = useRef(false);
//   const intervalRef = useRef(null);

//   // Show notification helper
//   const showNotification = (message, type = 'success') => {
//     setNotification({ message, type });
//     setTimeout(() => setNotification(null), 4000);
//   };

//   const fetchNodeDetails = async (nodeId) => {
//     const res = await fetch(`${API_BASE_URL}/api/hierarchical-data/${nodeId}`, {
//       credentials: "include",
//     });
//     if (!res.ok) throw new Error("Failed to fetch node details");
//     return res.json();
//   };

//   const pollOpticalStatus = async (ip, community, deviceType) => {
//     try {
//       setIsLoading(true);
//       const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
//         method: "POST",
//         credentials: "include",
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify({
//           ip,
//           community,
//           deviceType,
//           category: "optical_logical_eth_status",
//           oidKeys: [
//             "OPT1A_LOS", "OPT1A_LOF", "OPT1A_LE", "OPT1A_BER",
//             "OPT1B_LOS", "OPT1B_LOF", "OPT1B_LE", "OPT1B_BER",
//             "OPT2A_LOS", "OPT2A_LOF", "OPT2A_LE", "OPT2A_BER",
//             "OPT2B_LOS", "OPT2B_LOF", "OPT2B_LE", "OPT2B_BER",
//           ],
//         }),
//       });

//       if (!res.ok) throw new Error("Failed to fetch Optical status");

//       const data = await res.json();
//       const r = data.results || {};

//       setOpticalData({
//         OPT1A: {
//           LOS: r.OPT1A_LOS ?? "OFF",
//           LOF: r.OPT1A_LOF ?? "OFF",
//           LE: r.OPT1A_LE ?? "OFF",
//           BER: r.OPT1A_BER ?? "OFF",
//         },
//         OPT1B: {
//           LOS: r.OPT1B_LOS ?? "OFF",
//           LOF: r.OPT1B_LOF ?? "OFF",
//           LE: r.OPT1B_LE ?? "OFF",
//           BER: r.OPT1B_BER ?? "OFF",
//         },
//         OPT2A: {
//           LOS: r.OPT2A_LOS ?? "OFF",
//           LOF: r.OPT2A_LOF ?? "OFF",
//           LOE: r.OPT2A_LE ?? "OFF",
//           BER: r.OPT2A_BER ?? "OFF",
//         },
//         OPT2B: {
//           LOS: r.OPT2B_LOS ?? "OFF",
//           LOF: r.OPT2B_LOF ?? "OFF",
//           LE: r.OPT2B_LE ?? "OFF",
//           BER: r.OPT2B_BER ?? "OFF",
//         },
//       });
//     } catch (err) {
//       console.error("Failed to fetch Optical & Logical Eth Ports Status:", err);
//       showNotification("Failed to fetch optical port status", "error");
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   const loadData = async () => {
//     if (!nodeId || isFetching.current) return;

//     isFetching.current = true;
//     try {
//       const node = await fetchNodeDetails(nodeId);
//       setNodeData(node);
//       await pollOpticalStatus(node.ip_address, node.community, node.device_model);
//       // showNotification("Data refreshed successfully");
//     } catch (err) {
//       console.error(err);
//       showNotification("Failed to load node data", "error");
//     } finally {
//       isFetching.current = false;
//     }
//   };

//   // Auto Refresh Logic
//   useEffect(() => {
//     if (!nodeId) return;

//     loadData();

//     if (isAutoRefreshEnabled) {
//       intervalRef.current = setInterval(loadData, 8000); // 8 seconds
//     }

//     return () => {
//       if (intervalRef.current) clearInterval(intervalRef.current);
//     };
//   }, [nodeId, isAutoRefreshEnabled]);

//   const handleRefresh = async () => {
//     if (isFetching.current) return;
//     await loadData();
//   };

//   const getStatusColor = (status) => {
//     const s = String(status).toUpperCase();
//     return s === "ON" || s === "LOS_ON" ? "text-red-600 font-medium" : "text-green-600 font-medium";
//   };

//   const ports = ["OPT1A", "OPT1B", "OPT2A", "OPT2B"];
//   const parameters = ["LOS", "LOF", "LE", "BER"];

//   return (
//     <div className="w-full p-6 bg-gray-50 text-gray-400 shadow-md rounded-lg min-w-[600px]">
//       <style>{`
//         ::-webkit-scrollbar { width: 8px; height: 8px; }
//         ::-webkit-scrollbar-track { background: #edf2f7; border-radius: 4px; }
//         ::-webkit-scrollbar-thumb { background: #cbd5e0; border-radius: 4px; }
//       `}</style>

//       {/* Enhanced Header */}
//       <div className="flex justify-between items-center mb-6">
//         <h2 className="text-2xl font-semibold">Optical & Logical Eth Ports Status</h2>

//         <div className="flex items-center gap-4">
//           {/* Auto Refresh Toggle */}
//           <div className="flex items-center gap-2">
//             <label className="text-sm font-medium">Auto Refresh</label>
//             <div
//               style={{
//                 width: '60px', height: '30px',
//                 backgroundColor: isAutoRefreshEnabled ? '#22c55e' : '#d1d5db',
//                 borderRadius: '15px', position: 'relative', cursor: 'pointer',
//                 transition: 'background-color 0.3s'
//               }}
//               onClick={() => setIsAutoRefreshEnabled((prev) => !prev)}
//             >
//               <motion.div
//                 style={{
//                   width: '26px', height: '26px', backgroundColor: 'white',
//                   borderRadius: '50%', boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
//                 }}
//                 animate={{ x: isAutoRefreshEnabled ? 30 : 0 }}
//                 transition={{ type: 'spring', stiffness: 300, damping: 20 }}
//               />
//             </div>
//           </div>

//           {/* Refresh Button */}
//           <button
//             onClick={handleRefresh}
//             disabled={isLoading || isAutoRefreshEnabled}
//             className="p-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 transition"
//             title="Manual Refresh"
//           >
//             <RefreshCw size={20} className={isLoading ? "animate-spin" : ""} />
//           </button>

//           {/* Close Button */}
//           <button
//             onClick={() => window.close()}
//             className="p-2 bg-red-600 text-white rounded hover:bg-red-700 transition"
//             title="Close"
//           >
//             <X size={20} />
//           </button>
//         </div>
//       </div>

//       {/* Notification */}
//       {notification && (
//         <div className={`mb-4 p-3 rounded-md ${notification.type === 'error' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
//           {notification.message}
//         </div>
//       )}

//       {/* Info Bar */}
//       <div className="flex justify-between text-sm mb-4 text-gray-600 bg-white p-3 rounded-lg shadow-sm">
//         <p><span className="font-medium">Source Station:</span> {nodeData?.name || `Node ${nodeId}`}</p>
//         <p><span className="font-medium">IP:</span> {nodeData?.ip_address || 'N/A'}</p>
//         <p><span className="font-medium">Last Updated:</span> {new Date().toLocaleString()}</p>
//       </div>

//       {/* Table Section */}
//       {/* <div className="bg-black text-white px-5 py-3 flex items-center gap-3 text-sm font-bold uppercase tracking-wider rounded-t-lg">
//         <RefreshCw size={18} />
//         OPTICAL & LOGICAL ETH PORTS STATUS
//       </div> */}

//       <div className="bg-white border border-gray-200 rounded-b-lg overflow-hidden">
//         <div className="overflow-x-auto border rounded-lg overflow-hidden">
//            <table className="w-full text-sm ">
//             <thead className="bg-teal-700 text-white sticky top-0 ">
//               <tr>
//                 <th className="px-4 py-2 text-left font-semibold border-r border-gray-400 w-24">Parameter</th>
//                 {ports.map((port) => (
//                   <th key={port} className="px-4 py-2 text-center font-semibold border-r border-gray-300 last:border-r-0  w-20">
//                     {port}
//                   </th>
//                 ))}
//               </tr>
//             </thead>
//             <tbody>
//               {parameters.map((param) => (
//                 <tr key={param} className="text-black border-b border-gray-400 ">
//                   <td className="px-4 py-2 font-medium border-r border-gray-400">{param}</td>
//                   {ports.map((port) => (
//                     <td key={`${port}-${param}`} className="px-4 py-2 text-center border-r border-gray-400 last:border-r-0">
//                       <span className={getStatusColor(opticalData[port][param])}>
//                         {opticalData[port][param]}
//                       </span>
//                     </td>
//                   ))}
//                 </tr>
//               ))}
//             </tbody>
//           </table> 
//         </div>
//       </div>
//     </div>
//   );
// };

// export default OpticalLogicalEthPortStatus;
