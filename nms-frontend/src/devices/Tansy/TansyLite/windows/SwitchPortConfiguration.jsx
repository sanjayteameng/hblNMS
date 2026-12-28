import React, { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { RefreshCw, Network, Save, AlertCircle, Loader2, CheckCircle } from "lucide-react";
import { API_BASE_URL } from '../../../../config';
import axios from 'axios';
import { toast } from 'react-toastify';


const SwitchPortConfiguration = () => {
  const [searchParams] = useSearchParams();
  const nodeId = searchParams.get("node");

  // ================= STATE =================
  const [ports, setPorts] = useState([]);
  const [nodeDetails, setNodeDetails] = useState(null);   // ← New State
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [isMockMode, setIsMockMode] = useState(false);

  const isFetching = useRef(false);

  const ipv4Regex =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
  // ================= INITIAL PORTS =================
  const initializePorts = () => {
    return Array.from({ length: 8 }, (_, i) => ({
      port: i + 1,
      autoNeg: 1,
      speed: 2,
      duplex: 0,
      flow: 1,
      mode: 1,
    }));
  };

  // ================= API HELPERS =================
  const checkResponse = async (res, context = "Request") => {
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`${context} failed: ${res.status} - ${text.slice(0, 200)}`);
    }
    return res.json();
  };

  const fetchNodeDetails = async (nodeId) => {
    
    // const res = await fetch(`${API_BASE_URL}/api/hierarchical-data/${nodeId}`, {
    //   credentials: "include",
    // });
    const response = await axios.get(`${API_BASE_URL}/api/hierarchical-data/${nodeId}`, {
            withCredentials: true,
    });
    console.log("response.....",response.data);
    return response.data;
    //await checkResponse(res, "Node details");
    //return res.json();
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



  // ================= SNMP GET =================
  // ================= SNMP GET =================
const fetchPortConfig = async (ip, community, deviceType) => {

  //  console.log(`ip ${ip} `);   
  //  console.log(`community ${community} `);   
  //  console.log(`deviceType ${deviceType} `);

  if (!ip || !ipv4Regex.test(ip)) {
    throw new Error("Invalid IP address");
  }
  if (!community) {
    throw new Error("Missing community string");
  }
  //console.log(`deviceType ${deviceType} `);
  const updatedPorts = [];

  for (let portNum = 1; portNum <= 8; portNum++) {
    try {
      // Select the current port on the device
      await setCurrentPort(ip, community, deviceType, portNum);

      // Read configuration for the selected port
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
          category: "Ethenet_port_configuration",
          oidKeys: [
            "auto_neg_port1",
            "speed_port1",
            "duplex_port1",
            "flow_port1",
            "opmode_port1",
          ],
        }),
      });

      const data = await checkResponse(
        res,
        `SNMP Port Config - Port ${portNum}`
      );

      console.log(`Port ${portNum} Data:`, data);

      // Handle mock mode
      if (data?.mockMode === 1) {
        setIsMockMode(true);
      }

      updatedPorts.push({
        port: portNum,
        autoNeg: Number(data.results?.auto_neg_port1 ?? (data?.mockMode ? 0 : 1)),
        speed: Number(data.results?.speed_port1 ?? (data?.mockMode ? 0 : 2)),
        duplex: Number(data.results?.duplex_port1 ?? (data?.mockMode ? 0 : 0)),
        flow: Number(data.results?.flow_port1 ?? (data?.mockMode ? 0 : 1)),
        mode: Number(data.results?.opmode_port1 ?? (data?.mockMode ? 0 : 1)),
      });
    } catch (err) {
      console.error(`Failed to fetch config for port ${portNum}:`, err);

      // Optional: push default/error values instead of stopping
      updatedPorts.push({
        port: portNum,
        autoNeg: 0,
        speed: 0,
        duplex: 0,
        flow: 0,
        mode: 0,
      });
    }
  }

  return updatedPorts;
};
  
  // ================= SNMP SET =================
  const savePortConfig = async (ip, community, deviceType) => {
  setSaving(true);
  setError(null);
  setSuccess(null);

  try {
    if (!ip || !ipv4Regex.test(ip)) {
      throw new Error("Invalid IP address");
    }

    if (!community) {
      throw new Error("Missing community string");
    }

    // Configure one port at a time
    for (const port of ports) {
      // Select the current port
      await setCurrentPort(ip, community, deviceType, port.port);
    //console.log("deviceType",deviceType);
    
        const payload = [
          {
            oidKey: 'auto_neg_port1',
            value: port.autoNeg,
            type: 'integer',
          },
          {
            oidKey: 'speed_port1',
            value: port.speed,
            type: 'integer',
          },
          {
            oidKey: 'duplex_port1',
            value: port.duplex,
            type: 'integer',
          },
          {
            oidKey: 'flow_port1',
            value: port.flow,
            type: 'integer',
          },
        {
            oidKey: 'opmode_port1',
            value: port.mode,
            type: 'integer',
          },
        
        ].filter(op => op.value !== null);

    //  console.log("payload",payload);

      await axios.post(`${API_BASE_URL}/api/snmp/set`,
          {
            ip: ip,
            community: community,
            deviceType: deviceType,
            category: 'Ethenet_port_configuration',
            operations: payload,
          },
          { withCredentials: true }
        );
    }

    setSuccess("Configuration applied successfully!");
    setTimeout(() => setSuccess(null), 4000);
  } catch (err) {
    setError(err.message || "Failed to save configuration");
  } finally {
    setSaving(false);
  }
};

  // ================= FETCH DATA =================
  useEffect(() => {
    if (!nodeId) {
      setError("No node ID provided (?node=...)");
      (false);setLoading
      return;
    }

    const loadData = async () => {
      if (isFetching.current) return;
      isFetching.current = true;
      setLoading(true);
      setError(null);

      try {
       
        const node = await fetchNodeDetails(nodeId);  
        setNodeDetails(node);                    // ← Save node details        
        const portData = await fetchPortConfig(
          node.ip_address,
          node.community,
          node.device_model
        );
       
        setPorts(portData);
      } catch (err) {
        console.error(err);
        setError(err.message || "Failed to load port configuration");
        setIsMockMode(false);
        setPorts(initializePorts());
      } finally {
        setLoading(false);        
        isFetching.current = false;
      }
    };

    loadData();
 //   const interval = setInterval(loadData, 10000); // Auto refresh every 10s

  //  return () => clearInterval(interval);
  }, [nodeId]);

  // ================= HANDLERS =================
  const handleChange = (portIndex, field, value) => {
    setPorts(prev =>
      prev.map((p, idx) =>
        idx === portIndex ? { ...p, [field]: Number(value) } : p
      )
    );
  };

  const handleRefresh = async () => {

    if (!nodeId || isFetching.current) return;
    setLoading(true);
    setError(null);

       const loadData = async () => {
      if (isFetching.current) return;
      isFetching.current = true;
      setLoading(true);
      setError(null);

      try {
       
        const node = await fetchNodeDetails(nodeId);  
        setNodeDetails(node);                    // ← Save node details        
        const portData = await fetchPortConfig(
          node.ip_address,
          node.community,
          node.device_model
        );
       
        setPorts(portData);
      } catch (err) {
        console.error(err);
        setError(err.message || "Failed to load port configuration");
        setIsMockMode(false);
        setPorts(initializePorts());
      } finally {
        setLoading(false);        
        isFetching.current = false;
      }
    };

    loadData();
  };

  const handleSave = async () => {
    if (!nodeId) return;
    const node = await fetchNodeDetails(nodeId);
    await savePortConfig(node.ip_address, node.community, node.device_model);
  };

  // ================= RENDER =================
  if (!nodeId) {
    return <div className="min-h-screen flex items-center justify-center bg-gray-100">No Node Selected</div>;
  }

  return (
  <div className="min-h-screen bg-gray-50 p-6">
    <div className="max-w-7xl mx-auto">
      {/* Header - Always visible */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            <Network className="text-blue-600" size={28} />
            Switch Port Configuration
          </h1>

          <div className="mt-1 text-sm text-gray-600 space-y-0.5">
         
              <div className="flex items-center gap-2">
              
                <div>Node: {nodeDetails?.name || nodeDetails?.hostname || nodeDetails?.device_name || `Node ${nodeId}`}</div>
                <div>IP: {nodeDetails?.ip_address || 'IP not available'}</div>
                </div>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={handleRefresh}
            disabled={saving || loading}
            className="p-1.5 rounded-md border border-green-600 bg-green-600 hover:bg-green-700 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw size={18} className={`text-white 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={handleSave}
            disabled={saving || loading}
           className="flex items-center gap-2 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-600 text-white rounded-lg text-sm font-medium shadow-sm disabled:cursor-not-allowed cursor-pointer"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            Apply Changes
          </button>
        </div>
      </div>

      {/* Mock Mode Banner */}
      {isMockMode && (
        <div className="sticky top-0 z-10 bg-yellow-50 border-b border-orange-200 px-3 py-1 shadow-sm flex items-center gap-1 mb-4" aria-live="polite">
          <p className="text-[11px] font-medium text-yellow-800">
            Mock mode is active. Showing static values.
          </p>
        </div>
      )}

      {/* Messages */}
      {error && (
        <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-center gap-2 text-sm">
          <AlertCircle size={18} /> {error}
        </div>
      )}
      {success && (
        <div className="mb-4 px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl flex items-center gap-2 text-sm">
          <CheckCircle size={18} /> {success}
        </div>
      )}

      {/* MAIN CONTENT WITH FULL LOADING OVERLAY */}
      {loading ? (
        <div className="bg-white rounded-2xl shadow border border-gray-200 h-[500px] flex items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            <p className="text-gray-600 font-medium">Loading port configuration...</p>
          </div>
        </div>
      ) : (
        /* Compact Professional Table */
        <div className="bg-white rounded-2xl shadow border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-teal-700 text-white">
              <tr>
                <th className="px-5 py-3.5 text-left font-semibold w-20">Port</th>
                <th className="px-4 py-3.5 text-center font-semibold">Auto Neg</th>
                <th className="px-4 py-3.5 text-center font-semibold">Speed</th>
                <th className="px-4 py-3.5 text-center font-semibold">Duplex</th>
                <th className="px-4 py-3.5 text-center font-semibold">Flow Ctrl</th>
                <th className="px-4 py-3.5 text-center font-semibold">Mode</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {(ports.length > 0 ? ports : initializePorts()).map((port, index) => (
                <tr
                  key={port.port}
                  className={`hover:bg-blue-50 transition-colors ${index % 2 === 0 ? "bg-white" : "bg-gray-50"}`}
                >
                  <td className="px-5 py-1.5 font-semibold text-gray-900 border-r border-gray-100">
                    Port {port.port}
                  </td>

                  <td className="px-1 py-1 text-center">
                    <select
                      value={port.autoNeg}
                      onChange={(e) => handleChange(index, "autoNeg", e.target.value)}
                      disabled={loading}
                      className="w-22 bg-white border border-gray-300 rounded-md px-3 py-1 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    >
                      <option value={0}>Disable</option>
                      <option value={1}>Enable</option>
                    </select>
                  </td>

                  <td className="px-1 py-1 text-center">
                    <select
                      value={port.speed}
                      onChange={(e) => handleChange(index, "speed", e.target.value)}
                      disabled={loading}
                      className="w-24 bg-white border border-gray-300 rounded-md px-3 py-1 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    >
                      <option value={0}>10Mbps</option>
                      <option value={1}>100Mbps</option>
                      <option value={2}>1Gbps</option>
                    </select>
                  </td>

                  <td className="px-1 py-1 text-center">
                    <select
                      value={port.duplex}
                      onChange={(e) => handleChange(index, "duplex", e.target.value)}
                      disabled={loading}
                      className="w-20 bg-white border border-gray-300 rounded-md px-3 py-1 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    >
                      <option value={0}>Full</option>
                      <option value={1}>Half</option>
                    </select>
                  </td>

                  <td className="px-1 py-1 text-center">
                    <select
                      value={port.flow}
                      onChange={(e) => handleChange(index, "flow", e.target.value)}
                      disabled={loading}
                      className="w-20 bg-white border border-gray-300 rounded-md px-3 py-1 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    >
                      <option value={0}>Disable</option>
                      <option value={1}>Enable</option>
                    </select>
                  </td>

                  <td className="px-1 py-1 text-center">
                    <select
                      value={port.mode}
                      onChange={(e) => handleChange(index, "mode", e.target.value)}
                      disabled={loading}
                      className="w-18 bg-white border border-gray-300 rounded-md px-3 py-1 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    >
                      <option value={0}>Off</option>
                      <option value={1}>On</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  </div>
);
//  return (
//     <div className="min-h-screen bg-gray-50 p-6">
//       <div className="max-w-7xl mx-auto">
//         {/* Header */}
//         <div className="flex justify-between items-center mb-6">
//           <div>
//             <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
//               <Network className="text-blue-600" size={28} />
//               Switch Port Configuration
//             </h1>
//             {/* <p className="text-gray-600 text-sm">Node: {nodeId}</p> */}

//             {/* <p className="text-gray-600 text-sm mt-1">
//               <span className="font-medium">
//                 {nodeDetails?.name || nodeDetails?.hostname || nodeDetails?.device_name || `Node ${nodeId}`}
//               </span>
//               {' '}
//               <span className="text-gray-500">
//                 ({nodeDetails?.ip_address || 'IP not available'})
//               </span>
//             </p> */}
            
//             <div className="mt-1 text-sm text-gray-600 space-y-0.5">
//             {/* {isLoading ? (
//             <div className="col-span-2 flex items-center justify-center h-32">
//               <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
//             </div>
//           ) : ( */}
//               {loading ? (
//                 // <div>Loading node details...</div>
//                 <div className="col-span-2 flex items-center justify-center h-32">
//               <div className="animate-spin rounded-full h-2 w-2 border-b-2 border-blue-600"></div>
//             </div>
//               ) : nodeDetails ? (
//                 <>
//                   <div>Node: {nodeDetails?.name || nodeDetails?.hostname || nodeDetails?.device_name || `Node ${nodeId}`}</div>
//                   <div>IP: {nodeDetails?.ip_address || 'IP not available'}</div>
//                 </>
//               ) : nodeId ? (
//                 <div>Node: {nodeId}</div>
//               ) : (
//                 <div>Node: (not provided)</div>
//               )}
//             </div>


//           </div>

//           <div className="flex gap-3">
//             <button
//               onClick={() => window.location.reload()}
//               className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm font-medium transition shadow-sm"
//               // className="flex items-center gap-2 px-4 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 rounded-lg text-sm font-medium shadow-sm disabled:opacity-70"
//             >
//               <RefreshCw size={16} />
//               Refresh
//             </button>

//             <button
//               onClick={handleSave}
//               disabled={saving}
//               className="flex items-center gap-2 px-5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium shadow-sm disabled:opacity-70"
//             >
//               {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
//               Apply Changes
//             </button>
//           </div>
//         </div>

//         <div >
//         {isMockMode && (
//           <div className="sticky top-0 z-10 bg-yellow-50 border-b border-orange-200 px-3 py-1 shadow-sm flex items-center gap-1" aria-live="polite">
//             <p className="text-[11px] font-medium text-yellow-800">
//               Mock mode is active. Showing static values.
//             </p>
//           </div>
//         )}
//       </div>

//         {/* Messages */}
//         {error && (
//           <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-center gap-2 text-sm">
//             <AlertCircle size={18} /> {error}
//           </div>
//         )}
//         {success && (
//           <div className="mb-4 px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl flex items-center gap-2 text-sm">
//             <CheckCircle size={18} /> {success}
//           </div>
//         )}

//         {/* Compact Professional Table */}
//         <div className="bg-white rounded-2xl shadow border border-gray-200 overflow-hidden">
//           <table className="w-full text-sm">
//             <thead className="bg-teal-700 text-white">
//               <tr>
//                 <th className="px-5 py-3.5 text-left font-semibold w-20 ">Port</th>
//                 <th className="px-4 py-3.5 text-center font-semibold">Auto Neg</th>
//                 <th className="px-4 py-3.5 text-center font-semibold">Speed</th>
//                 <th className="px-4 py-3.5 text-center font-semibold">Duplex</th>
//                 <th className="px-4 py-3.5 text-center font-semibold">Flow Ctrl</th>
//                 <th className="px-4 py-3.5 text-center font-semibold">Mode</th>
//               </tr>
//             </thead>
//             <tbody className="divide-y divide-gray-100">
//               {/* {ports.map((port, index) => ( */}
//               {(ports.length > 0 ? ports : initializePorts()).map((port, index) => (
//                 <tr 
//                   key={port.port} 
//                   className={`hover:bg-blue-50 transition-colors ${index % 2 === 0 ? "bg-white" : "bg-gray-50"}`}
//                 >
//                   <td className="px-5 py-1.5 font-semibold text-gray-900 border-r border-gray-100">
//                     Port {port.port}
//                   </td>

//                   <td className="px-1 py-0.0 text-center">
//                     <select
//                       value={port.autoNeg}
//                       onChange={(e) => handleChange(index, "autoNeg", e.target.value)}
//                       disabled={loading}
//                       className="w-22 bg-white border border-gray-300 rounded-md px-3 py-1 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
//                     >
//                       <option value={0}>Disable</option>
//                       <option value={1}>Enable</option>
//                     </select>
//                   </td>

//                   <td className="px-1 py-0.0 text-center">
//                     <select
//                       value={port.speed}
//                       onChange={(e) => handleChange(index, "speed", e.target.value)}
//                       disabled={loading}
//                       className="w-24 bg-white border border-gray-300 rounded-md px-3 py-1 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
//                     >
//                       <option value={0}>10Mbps</option>
//                       <option value={1}>100Mbps</option>
//                       <option value={2}>1Gbps</option>
//                     </select>
//                   </td>

//                   <td className="px-1 py-0.0 text-center">
//                     <select
//                       value={port.duplex}
//                       onChange={(e) => handleChange(index, "duplex", e.target.value)}
//                       disabled={loading}
//                       className="w-20 bg-white border border-gray-300 rounded-md px-3 py-1 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
//                     >
//                       <option value={0}>Full</option>
//                       <option value={1}>Half</option>
//                     </select>
//                   </td>

//                   <td className="px-1 py-0.0 text-center">
//                     <select
//                       value={port.flow}
//                       onChange={(e) => handleChange(index, "flow", e.target.value)}
//                       disabled={loading}
//                       className="w-20 bg-white border border-gray-300 rounded-md px-3 py-1 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
//                     >
//                       <option value={0}>Disable</option>
//                       <option value={1}>Enable</option>
//                     </select>
//                   </td>

//                   <td className="px-1 py-0.0 text-center">
//                     <select
//                       value={port.mode}
//                       onChange={(e) => handleChange(index, "mode", e.target.value)}
//                       disabled={loading}
//                       className="w-18 bg-white border border-gray-300 rounded-md px-3 py-1 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
//                     >
//                       <option value={0}>Off</option>
//                       <option value={1}>On</option>
//                     </select>
//                   </td>
//                 </tr>
//               ))}
//             </tbody>
//           </table>
//         </div>
//       </div>
//     </div>
//   );
};

export default SwitchPortConfiguration;