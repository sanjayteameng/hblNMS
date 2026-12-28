import React, { useState, useEffect, useRef } from "react";
import { RefreshCw, X } from "lucide-react";
import { motion } from "framer-motion";
import { useSearchParams } from "react-router-dom";
import { API_BASE_URL } from '../../../../config';

const RstpStatus = () => {
  const [searchParams] = useSearchParams();
  const nodeId = searchParams.get("node");

 const [rstpData, setRstpData] = useState({
    rstpState: "",
    topologyChangeCount: "0",
    bridgeId: "",
    rootBridgeId: "",
    rootBridgePriority: "",
    ports: Array.from({ length: 8 }, (_, i) => ({
      port: i + 1,
      state: "Unknown",
    })),
  });

  const [nodeData, setNodeData] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [isMockMode, setIsMockMode] = useState(false);   // ← New state
  const [isAutoRefreshEnabled, setIsAutoRefreshEnabled] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const isFetching = useRef(false);
  const intervalRef = useRef(null);

  const fetchNodeDetails = async (nodeId) => {
    const res = await fetch(`${API_BASE_URL}/api/hierarchical-data/${nodeId}`, {
      credentials: "include",
    });
    if (!res.ok) throw new Error("Failed to fetch node details");
    return res.json();
  };

  const rstpStateMap = {
    "1": "ENABLE",
    "2": "DISABLE",
  };

  const portStateMap = {
      "0":"Disabled",
      "1":"Listening",
      "2":"Learning",
      "3":"Forwarded",
      "4":"Blocked",
      "5":"Discarded",
    // "1": "Discarding",
    // "2": "Learning",
    // "3": "Forwarding",
  };

  const pollRstpStatus = async (ip, community, deviceType) => {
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
          category: "rstp_status",
          oidKeys: [
            "RstpState", "Topology_Change_Count", "Bridge_ID",
            "RstpRootID", "RstpPriority",
            "RSTP_Port1_State", "RSTP_Port2_State", "RSTP_Port3_State",
            "RSTP_Port4_State", "RSTP_Port5_State", "RSTP_Port6_State",
            "RSTP_Port7_State", "RSTP_Port8_State",
          ],
        }),
      });

      if (!res.ok) throw new Error("Failed to fetch RSTP status");
      const data = await res.json();
      console.log("data...",data);
      if (data?.mockMode === 1) {
        setIsMockMode(true);
        // Reuse dummy data on refresh
        const mockPorts = Array.from({ length: 8 }, (_, i) => ({
          port: i + 1,
          state: i % 3 === 0 ? "Forwarded" : i % 3 === 1 ? "Blocked" : "Learning",
        }));
        setRstpData(prev => ({ ...prev, ports: mockPorts }));
        setLastUpdated(new Date());
      
      } 
      else {
        setIsMockMode(false);
        console.log("data...",data);
        const r = data.results || {};
        const updatedPorts = Array.from({ length: 8 }, (_, i) => ({
          port: i + 1,
          state: portStateMap[String(r[`RSTP_Port${i + 1}_State`])] || "Unknown",
        }));

       // console.log("rstpStateMap[String(r.RstpState)]...",rstpStateMap[String(r['RstpState'])]);
        setRstpData({
          rstpState: rstpStateMap[String(r['RstpState'])] || "Unknown",
          topologyChangeCount: r.Topology_Change_Count || "0",
          bridgeId: r.Bridge_ID || "4c:4d:3d:04:00:051",
          rootBridgeId: r.RstpRootID || "4c:4d:3d:04:00:051",
          rootBridgePriority: r.RstpPriority || "32768",
          ports: updatedPorts,
        });
        setLastUpdated(new Date());
      }
    } catch (err) {
      console.error("Failed to fetch RSTP Status:", err);
    } finally {
      setIsLoading(false);
    }
  };

  // Main Data Loading Effect
  useEffect(() => {
    if (!nodeId) return;

    const loadData = async () => {
      if (isFetching.current) return;
      isFetching.current = true;
      setIsLoading(true);

      try {
        const node = await fetchNodeDetails(nodeId);
        setNodeData(node);
         await pollRstpStatus(node.ip_address, node.community, node.device_model);
    
      } catch (err) {
        console.error(err);
      } finally {
        isFetching.current = false;
        setIsLoading(false);
      }
    };
    loadData();
    // Auto refresh only for real mode
    if (isAutoRefreshEnabled && !isMockMode) {
      intervalRef.current = setInterval(loadData, 20000); // 10 seconds
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [nodeId, isAutoRefreshEnabled]);

  const handleRefresh = async () => {
    if (!nodeId || isFetching.current) return;
    isFetching.current = true;
    setIsLoading(true);

    try {
      const node = await fetchNodeDetails(nodeId);
      setNodeData(node);
      await pollRstpStatus(node.ip_address, node.community, node.device_model);      
    } catch (err) {
      console.error("Refresh failed:", err);
    } finally {
      isFetching.current = false;
      setIsLoading(false);
    }
  };

  // const getStateColor = (state) => {
  //   return state === "Blocked"
  //     ? "text-orange-600 font-medium"
  //     : state === "Forwarding"
  //       ? "text-green-600 font-medium"
  //       : "text-gray-700";
  // };

  const getStateColor = (state) => {
  switch (state) {
    case "Forwarded":
      return "text-green-600 font-medium";

    case "Blocked":
      return "text-orange-600 font-medium";

    case "Learning":
      return "text-blue-600 font-medium";

    case "Listening":
      return "text-yellow-600 font-medium";

    case "Discarded":
      return "text-red-600 font-medium";

    case "Disabled":
      return "text-gray-500 font-medium";

    default:
      return "text-gray-700";
  }
};

  if (!nodeId) {
    return <div className="min-h-screen flex items-center justify-center text-red-600">No Node Selected</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h2 className="text-2xl font-semibold flex items-center gap-3">
              RSTP Status
              {isMockMode && (
                <span className="text-amber-600 text-sm font-medium bg-amber-100 px-3 py-0.5 rounded-full">
                  MOCK MODE
                </span>
              )}
            </h2>
          </div>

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
              disabled={isLoading}
              className="p-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 transition" >
              <RefreshCw size={20} className={isLoading ? "animate-spin" : ""} />
            </button>

            <button
              onClick={() => window.close()}
              className="p-2 bg-red-600 text-white rounded hover:bg-red-700 transition" >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Info Bar */}
        <div className="flex justify-between text-sm mb-6 text-gray-600 bg-white p-3 rounded-lg shadow-sm border border-gray-100">
          <p>
            <span className="font-medium">Source Station:</span>{" "}
            {nodeData?.name || `Node ${nodeId}`}
          </p>
          <p>
            <span className="font-medium">IP:</span>{" "}
            {nodeData?.ip_address || 'N/A'}
          </p>
          <p>
            <span className="font-medium">Last Updated:</span>{" "}
            {lastUpdated ? lastUpdated.toLocaleString() : 'Never'}
          </p>
        </div>

        {/* ================= MAIN CONTENT WITH LOADING ================= */}
        {isLoading ? (
          <div className="bg-white rounded-2xl shadow border border-gray-200 h-[320px] flex items-center justify-center">
            <div className="flex flex-col items-center gap-4">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
              <p className="text-gray-600 font-medium">Loading RSTP Status...</p>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-gray-400 rounded-lg p-6">
            {/* RSTP Information */}
            <div className="grid grid-cols-2 gap-x-2 gap-y-1 mb-6 text-sm">
              <div><span className="font-semibold">RSTP State :</span> <span className="font-mono">{rstpData.rstpState}</span></div>
              <div><span className="font-semibold">Topology change count :</span> <span className="font-mono">{rstpData.topologyChangeCount}</span></div>              
              <div><span className="font-semibold">Bridge ID :</span> <span className="font-mono">{rstpData.bridgeId}</span></div>
              <div><span className="font-semibold">Root Bridge ID :</span> <span className="font-mono">{rstpData.rootBridgeId}</span></div>              
              <div><span className="font-semibold">Root Bridge Priority :</span> <span className="font-mono">{rstpData.rootBridgePriority}</span></div>
            </div>

            {/* Ports Status Table */}
            <div className="w-full bg-white border border-gray-400 rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-teal-700 text-white">
                  <tr>
                    <th 
                      colSpan={2} 
                      className="px-6 py-3 text-center text-base font-semibold border-b border-gray-600"
                    >
                      PORT STATE ( Disabled/Listening/Learning/Forwarded/Blocked/Discarded )
                    </th>
                  </tr>
                  <tr>
                    <th className="bg-teal-600 px-6 py-3 text-left border-r border-gray-400 w-1/2">PORT</th>
                    <th className="bg-teal-600 px-6 py-3 text-left border-r border-gray-400 w-1/2">PORT</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: 4 }, (_, i) => (
                    <tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                      <td className="px-6 py-1.5 border-r border-gray-300">
                        Eth PORT{i + 1} :{" "}
                        <span className={`ml-8 font-medium ${getStateColor(rstpData.ports[i].state)}`}>
                          {rstpData.ports[i].state}
                        </span>
                      </td>
                      <td className="px-6 py-1.5">
                        Eth PORT{i + 5} :{" "}
                        <span className={`ml-8 font-medium ${getStateColor(rstpData.ports[i + 4].state)}`}>
                          {rstpData.ports[i + 4].state}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RstpStatus;
