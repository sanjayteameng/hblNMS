// import React from 'react';

// const E1PortConfiguration = () => {
//   return <div>E1 Port Configuration</div>;
// };

// export default E1PortConfiguration;


import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RefreshCw, Save, Network, AlertCircle, Loader2, CheckCircle } from 'lucide-react';
import { API_BASE_URL } from '../../../../config';
import axios from 'axios';

const E1PortConfiguration = () => {
  const [searchParams] = useSearchParams();
  const nodeId = searchParams.get("node");

  const [ports, setPorts] = useState([]);
  const [nodeDetails, setNodeDetails] = useState(null);   // ← New State
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const isFetching = useRef(false);
   const [isMockMode, setIsMockMode] = useState(false);

  // Initialize 8 E1 Ports (common for multiplexers)
  const initializePorts = () => {
    return Array.from({ length: 8 }, (_, i) => ({
      port: i + 1,
      framingType: 'PCM30',
      crc: 'Disabled',
      standbyPrimary: i === 0 ? 'None' : `E1 Port${i}`,
      standbySecondary: 'None',
    }));
  };

    const ipv4Regex =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

  // ================= API Helpers =================
  const fetchNodeDetails = async (nid) => {
    const res = await fetch(`${API_BASE_URL}/api/hierarchical-data/${nid}`, { credentials: 'include' });
    if (!res.ok) throw new Error('Failed to fetch node details');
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
          category: "E1_port_configuration",
          operations: [{ oidKey: "E1PortNo", value: portNumber, type: "integer" }],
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


//  const fetchE1Config = async (ip, community, deviceType) => {
//     if (!ip || !community) throw new Error("Missing IP or Community");

//     const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
//       method: "POST",
//       credentials: "include",
//       headers: { "Content-Type": "application/json" },
//       body: JSON.stringify({
//         ip,
//         community,
//         deviceType,
//         category: "E1_port_configuration",
//         oidKeys: [
//           // Add your actual OID keys here
//           "framing_port1", "framing_port2", "framing_port3", "framing_port4","framing_port5", "framing_port6", "framing_port7", "framing_port8",
//           "crc_port1", "crc_port2","crc_port3", "crc_port4","crc_port5", "crc_port6","crc_port7", "crc_port8", 
//           "standby_primary_port1", "standby_primary_port2", "standby_primary_port3", "standby_primary_port4","standby_primary_port5", "standby_primary_port6","standby_primary_port7", "standby_primary_port8",
//           "standby_secondary_port1", "standby_secondary_port2",  "standby_secondary_port3", "standby_secondary_port4",  "standby_secondary_port5", "standby_secondary_port6",  "standby_secondary_port7", "standby_secondary_port8", 
//         ],
//       }),
//     });

//     if (!res.ok) throw new Error('Failed to fetch E1 configuration');
//     const data = await res.json();

//      if (data?.mockMode === 1 ) {   
//         setIsMockMode(true);
    
//         return Array.from({ length: 8 }, (_, i) => {
//           const p = i + 1;
//           return {
//             port: p,
//             framingType: data.results?.[`framing_port${p}`] ?? 'PCM30',
//             crc: data.results?.[`crc_port${p}`] ?? 'Disabled',
//             standbyPrimary: data.results?.[`standby_primary_port${p}`] ?? 'None',
//             standbySecondary: data.results?.[`standby_secondary_port${p}`] ?? 'None',
//           };
//         });
//       }
//     // Map response to ports (adjust keys according to your backend)
//     return Array.from({ length: 8 }, (_, i) => {
//       const p = i + 1;
//       return {
//         port: p,
//         framingType: data.results?.[`framing_port${p}`] ?? 'PCM30',
//         crc: data.results?.[`crc_port${p}`] ?? 'Disabled',
//         standbyPrimary: data.results?.[`standby_primary_port${p}`] ?? 'None',
//         standbySecondary: data.results?.[`standby_secondary_port${p}`] ?? 'None',
//       };
//     });
//   };

const framingTypeMap = {
  1: "UNFRAME",
  2: "PCM31",
  3: "PCM30",
};

const crcMap = {
  0: "Disabled",
  1: "Enabled",
};

// standby: 1–8 = E1, others = Non
const getStandbyValue = (val) => {
  const num = Number(val);
  if (num >= 1 && num <= 8) return `E1 Port${num}`;
  return "Non";
};
// ================= E1 SNMP GET =================
const fetchE1Config = async (ip, community, deviceType) => {
  if (!ip || !ipv4Regex.test(ip)) {
    throw new Error("Invalid IP address");
  }

  if (!community) {
    throw new Error("Missing community string");
  }

  const updatedPorts = [];

  for (let portNum = 1; portNum <= 8; portNum++) {
    try {
   //   console.log("ip",ip, community, deviceType);
      // Select current E1 port
      await setCurrentPort(ip, community, deviceType, portNum);
//console.log("ip, community, deviceType, port.port",ip, community, deviceType,portNum );
      // Read configuration for selected port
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
          category: "E1_port_configuration",
          oidKeys: [
            "E1PCM",
            "E1CRC",
            "E1StdbyPri",
            "E1StdbySec",
          ],
        }),
      });

      
      if (!res.ok) {
        throw new Error(`Failed to fetch E1 configuration for port ${portNum}`);
      }

      const data = await res.json();
      console.log("data...",data);

      if (data?.mockMode === 1) {
        setIsMockMode(true);
      }

      updatedPorts.push({
        port: portNum,
        framingType:
          framingTypeMap[Number(data.results?.E1PCM)] ?? "PCM30",
        crc:
          crcMap[Number(data.results?.E1CRC)] ?? "Disabled",

        standbyPrimary:
          getStandbyValue(data.results?.E1StdbyPri),

        standbySecondary:
          getStandbyValue(data.results?.E1StdbySec),
      });
      // updatedPorts.push({
      //   port: portNum,
      //   framingType: data.results?.E1PCM ?? "PCM30",
      //   crc: data.results?.E1CRC ?? "Disabled",
      //   standbyPrimary: data.results?.E1StdbyPri ?? "None",
      //   standbySecondary: data.results?.E1StdbySec ?? "None",
      // });
    } catch (err) {
      console.error(`Failed to fetch E1 config for port ${portNum}:`, err);

      // Optional: add default values if a port fails
      updatedPorts.push({
        port: portNum,
        framingType: "PCM30",
        crc: "Disabled",
        standbyPrimary: "None",
        standbySecondary: "None",
      });
    }
  }

  return updatedPorts;
};

  // const saveE1Config = async (ip, community, deviceType) => {
  //   const payload = {
  //     ip,
  //     community,
  //     deviceType,
  //     category: "e1_port_configuration",
  //     values: {}
  //   };

  //   ports.forEach(port => {
  //     payload.values[`framing_port${port.port}`] = port.framingType;
  //     payload.values[`crc_port${port.port}`] = port.crc;
  //     payload.values[`standby_primary_port${port.port}`] = port.standbyPrimary;
  //     payload.values[`standby_secondary_port${port.port}`] = port.standbySecondary;
  //   });

  //   const res = await fetch(`${API_BASE_URL}/api/snmp/set`, {
  //     method: "POST",
  //     credentials: "include",
  //     headers: { "Content-Type": "application/json" },
  //     body: JSON.stringify(payload),
  //   });

  //   if (!res.ok) throw new Error('Failed to save E1 configuration');
  // };

  // Load Data
  const framingMap = {
    UNFRAME: 1,
    PCM31: 2,
    PCM30: 3,
  };

  const crcMap1 = {
    Disabled: 0,
    Enabled: 1,
  };

  // const standbyMap = (val) => {
  //   if (!val || val === "Non") return 0;
  //   const match = val.match(/^E(\d+)$/);
  //   return match ? Number(match[1]) : 0;
  // };

  const standbyMap = (val) => {
  if (!val || val === "Non") return 0;

    const match = String(val).match(/^E1 Port(\d+)$/);
    return match ? Number(match[1]) : 0;
  };


  const saveE1Config = async (ip, community, deviceType) => {
  if (!ip || !ipv4Regex.test(ip)) {
    throw new Error("Invalid IP address");
  }

  if (!community) {
    throw new Error("Missing community string");
  }

  for (const port of ports) {
    
    try {
      
      // Select the current E1 port
      await setCurrentPort(ip, community, deviceType, port.port);

      // const payload = {
      //   ip,
      //   community,
      //   deviceType,
      //   category: "E1_port_configuration",
      //   values: {
      //     E1PCM: port.framingType,
      //     E1CRC: port.crc,
      //     E1StdbyPri: port.standbyPrimary,
      //     E1StdbySec: port.standbySecondary,
      //   },
      // };

          const payload = [
          {
            oidKey: 'E1PCM',
            value: framingMap[port.framingType], //port.framingType,
            type: 'integer',
          },
          {
            oidKey: 'E1CRC',
            value:  crcMap1[port.crc], //port.crc,
            type: 'integer',
          },
          {
            oidKey: 'E1StdbyPri',
            value: standbyMap(port.standbyPrimary), //port.standbyPrimary,
            type: 'integer',
          },
          {
            oidKey: 'E1StdbySec',
            value: standbyMap(port.standbySecondary), //port.standbySecondary,
            type: 'integer',
          },    
        
        ].filter(op => op.value !== null);

console.log(payload);

 await axios.post(`${API_BASE_URL}/api/snmp/set`,
          {
            ip: ip,
            community: community,
            deviceType: deviceType,
            category: 'E1_port_configuration',
            operations: payload,
          },
          { withCredentials: true }
        );


      // const res = await fetch(`${API_BASE_URL}/api/snmp/set`, {
      //   method: "POST",
      //   credentials: "include",
      //   headers: {
      //     "Content-Type": "application/json",
      //   },
      //   body: JSON.stringify(payload),
      // });

      // if (!res.ok) {
      //   throw new Error(
      //     `Failed to save E1 configuration for port ${port.port}`
      //   );
      // }
    } catch (err) {
      console.error(
        `Failed to save configuration for port ${port.port}:`,
        err
      );
      throw err; // Remove this line if you want to continue with remaining ports
    }
  }
  };
  
  useEffect(() => {
    if (!nodeId) {
      setError("No node ID provided (?node=...)");
      setLoading(false);
      return;
    }

    const loadData = async () => {
      if (isFetching.current) return;
      isFetching.current = true;
      setLoading(true);
      setError(null);

      try {
        const node = await fetchNodeDetails(nodeId);
        setNodeDetails(node); 
        const data = await fetchE1Config(node.ip_address, node.community, node.device_model);
        setPorts(data);
      } catch (err) {
        console.error(err);
         setIsMockMode(false);
        setError(err.message || "Failed to load E1 configuration");
        setPorts(initializePorts());
      } finally {
        setLoading(false);
        isFetching.current = false;
      }
    };

    loadData();
  }, [nodeId]);

  const handleChange = (portIndex, field, value) => {
    setPorts(prev =>
      prev.map((p, idx) => idx === portIndex ? { ...p, [field]: value } : p)
    );
  };

  const handleSave = async () => {
    if (!nodeId || saving) return;
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const node = await fetchNodeDetails(nodeId);
      await saveE1Config(node.ip_address, node.community, node.device_model);
      setSuccess("E1 Configuration applied successfully!");
      setTimeout(() => setSuccess(null), 4000);
    } catch (err) {
      setError(err.message || "Failed to save configuration");
    } finally {
      setSaving(false);
    }
  };

  const handleRefresh = async () => {
  if (!nodeId || loading) return;

  setLoading(true);
  setError(null);
  setSuccess(null);

  try {
    const node = await fetchNodeDetails(nodeId);

    setNodeDetails(node);

    const data = await fetchE1Config(
      node.ip_address,
      node.community,
      node.device_model
    );

    setPorts(data);

    setSuccess("Configuration refreshed successfully!");
    setTimeout(() => setSuccess(null), 3000);
  } catch (err) {
    console.error(err);
    setError(err.message || "Failed to refresh configuration");
  } finally {
    setLoading(false);
  }
};


  if (!nodeId) {
    return <div className="min-h-screen flex items-center justify-center text-red-600">No Node Selected</div>;
  }

  return (
  <div className="min-h-screen bg-gray-50 p-6">
    <div className="max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            <Network className="text-blue-600" size={28} />
            E1 Port Configuration
          </h1>

          <div className="mt-1 text-sm text-gray-600 space-y-0.5 flex gap-2">
                <div>Node: {nodeDetails?.name || nodeDetails?.hostname || nodeDetails?.device_name || `Node ${nodeId}`}</div>
                <div>IP: {nodeDetails?.ip_address || 'IP not available'}</div>
          </div>
        </div>

        <div className="flex gap-3">
          {/* Refresh Button */}
           <button
            onClick={handleRefresh}
            disabled={saving || loading}
            className="p-1.5 rounded-md border border-green-600 bg-green-600 hover:bg-green-700 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw size={18} className={`text-white 'animate-spin' : ''}`} />
          </button>

          {/* Save Button */}
          <button
            onClick={handleSave}
            disabled={saving || loading}
            className="flex items-center gap-2 px-5 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-500 text-white rounded-lg text-sm font-medium shadow-sm disabled:cursor-not-allowed"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            Apply Changes
          </button>
        </div>
      </div>

      {/* Messages */}
      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-center gap-2">
          <AlertCircle size={20} /> {error}
        </div>
      )}
      {success && (
        <div className="mb-4 p-4 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl flex items-center gap-2">
          <CheckCircle size={20} /> {success}
        </div>
      )}

      {/* MAIN CONTENT WITH FULL LOADING STATE */}
      {loading ? (
        <div className="bg-white rounded-2xl shadow border border-gray-200 h-[520px] flex items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            <p className="text-gray-600 font-medium">Loading E1 port configuration...</p>
          </div>
        </div>
      ) : (
        /* Compact Table */
        <div className="bg-white rounded-2xl shadow border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-teal-700 text-white sticky top-0">
              <tr>
                <th className="px-4 py-2 text-left font-semibold w-20">Port</th>
                <th className="px-4 py-2 text-center font-semibold w-24">Framing Type</th>
                <th className="px-4 py-2 text-center font-semibold w-24">CRC</th>
                <th className="px-4 py-2 text-center font-semibold w-28">Standby Primary</th>
                <th className="px-4 py-2 text-center font-semibold w-28">Standby Secondary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {(ports.length > 0 ? ports : initializePorts()).map((port, index) => (
                <tr
                  key={port.port}
                  className={`hover:bg-blue-50 transition-colors ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}
                >
                  <td className="w-14 px-2 py-1.5 font-semibold text-gray-900 border-r border-gray-100">
                    E1 Port {port.port}
                  </td>

                  <td className="px-1 py-1 text-center">
                    <select
                      value={port.framingType}
                      onChange={(e) => handleChange(index, 'framingType', e.target.value)}
                      disabled={loading}
                      className="w-25 bg-white border border-gray-300 rounded-md px-3 py-1 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    >
                      <option value="UNFRAME">Unframe</option>
                      <option value="PCM31">PCM31</option>
                      <option value="PCM30">PCM30</option>
                      {/* <option value="CCS">CCS</option> */}
                    </select>
                  </td>

                  <td className="px-1 py-1 text-center">
                    <select
                      value={port.crc}
                      onChange={(e) => handleChange(index, 'crc', e.target.value)}
                      disabled={loading}
                      className="w-25 bg-white border border-gray-300 rounded-md px-3 py-1 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    >
                      <option value="Enabled">Enabled</option>
                      <option value="Disabled">Disabled</option>
                    </select>
                  </td>

                  <td className="px-1 py-1 text-center">
                    <select
                      value={port.standbyPrimary}
                      onChange={(e) => handleChange(index, 'standbyPrimary', e.target.value)}
                      disabled={loading}
                      className="w-27 bg-white border border-gray-300 rounded-md px-3 py-1 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    >
                      <option value="None">None</option>
                      {ports.map(p => (
                        p.port !== port.port && (
                          <option key={p.port} value={`E1 Port${p.port}`}>
                            E1 Port {p.port}
                          </option>
                        )
                      ))}
                    </select>
                  </td>

                  <td className="px-1 py-1 text-center">
                    <select
                      value={port.standbySecondary}
                      onChange={(e) => handleChange(index, 'standbySecondary', e.target.value)}
                      disabled={loading}
                      className="w-27 bg-white border border-gray-300 rounded-md px-3 py-1 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    >
                      <option value="None">None</option>
                      {ports.map(p => (
                        p.port !== port.port && (
                          <option key={p.port} value={`E1 Port${p.port}`}>
                            E1 Port {p.port}
                          </option>
                        )
                      ))}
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
  // return (
  //   <div className="min-h-screen bg-gray-50 p-6">
  //     <div className="max-w-7xl mx-auto">
  //       {/* Header */}
  //       <div className="flex justify-between items-center mb-6">
  //         <div>
  //           <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
  //             <Network className="text-blue-600" size={28} />
  //             E1 Port Configuration
  //           </h1>
  //           {/* <p className="text-gray-600 text-sm">Node ID: {nodeId}</p> */}
  //           <div className="mt-1 text-sm text-gray-600 space-y-0.5">
  //             {loading ? (
  //               <div>Loading node details...</div>
  //             ) : nodeDetails ? (
  //               <>
  //                 <div>Node: {nodeDetails?.name || nodeDetails?.hostname || nodeDetails?.device_name || `Node ${nodeId}`}</div>
  //                 <div>IP: {nodeDetails?.ip_address || 'IP not available'}</div>
  //               </>
  //             ) : nodeId ? (
  //               <div>Node: {nodeId}</div>
  //             ) : (
  //               <div>Node: (not provided)</div>
  //             )}
  //           </div>
  //         </div>

  //         <div className="flex gap-3">
  //           <button
  //             onClick={() => window.location.reload()}
  //              className="flex items-center gap-2 px-4 py-1.5 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm font-medium transition shadow-sm"
          
  //             // className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 hover:bg-gray-50 rounded-lg text-sm font-medium"
  //           >
  //             <RefreshCw size={16} />
  //             Refresh
  //           </button>

  //           <button
  //             onClick={handleSave}
  //             disabled={saving}
  //             className="flex items-center gap-2 px-5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium shadow-sm disabled:opacity-70"
  //           >
  //             {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
  //             Apply Changes
  //           </button>
  //         </div>
  //       </div>

  //       {/* Messages */}
  //       {error && (
  //         <div className="mb-4 p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-center gap-2">
  //           <AlertCircle size={20} /> {error}
  //         </div>
  //       )}
  //       {success && (
  //         <div className="mb-4 p-4 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl flex items-center gap-2">
  //           <CheckCircle size={20} /> {success}
  //         </div>
  //       )}

  //       {/* Compact Table */}
  //       <div className="bg-white rounded-2xl shadow border border-gray-200 overflow-hidden">
  //         <table className="w-full text-sm">
  //           <thead className="bg-teal-700 text-white sticky top-0">
  //             <tr>
  //               <th className="px-4 py-3 text-left font-semibold w-20">Port</th>
  //               <th className="px-4 py-3 text-center font-semibold w-24">Framing Type</th>
  //               <th className="px-4 py-3 text-center font-semibold w-24">CRC</th>
  //               <th className="px-4 py-3 text-center font-semibold w-28">Standby Primary</th>
  //               <th className="px-4 py-3 text-center font-semibold w-28">Standby Secondary</th>
  //             </tr>
  //           </thead>
  //           <tbody className="divide-y divide-gray-100 ">
  //             {/* {ports.map((port, index) => ( */}
  //              {(ports.length > 0 ? ports : initializePorts()).map((port, index) => (

  //               <tr 
  //                 key={port.port} 
  //                 className={`hover:bg-blue-50 transition-colors ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}
  //               >
  //                 <td className="w-14 px-2 py-1.5 font-semibold text-gray-900 border-r  border-gray-100">E1 Port {port.port}</td>

  //                 <td className="px-1 py-1.0 text-center">
  //                   <select
  //                     value={port.framingType}
  //                     onChange={(e) => handleChange(index, 'framingType', e.target.value)}
  //                      disabled={loading}
  //                      className="w-20 bg-white border border-gray-300 rounded-md px-3 py-1 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
  //                   >
  //                     <option value="PCM30">PCM30</option>
  //                     <option value="PCM31">PCM31</option>
  //                     <option value="CAS">CAS</option>
  //                     <option value="CCS">CCS</option>
  //                   </select>
  //                 </td>

  //                 <td className="px-1 py-1.0 text-center">
  //                   <select
  //                     value={port.crc}
  //                     onChange={(e) => handleChange(index, 'crc', e.target.value)}
  //                      disabled={loading}
  //                     className="w-22 bg-white border border-gray-300 rounded-md px-3 py-1 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
  //                   >
  //                     <option value="Enabled">Enabled</option>
  //                     <option value="Disabled">Disabled</option>
  //                   </select>
  //                 </td>

  //                 <td className="px-1 py-1.0 text-center">
  //                   <select
  //                     value={port.standbyPrimary}
  //                     onChange={(e) => handleChange(index, 'standbyPrimary', e.target.value)}
  //                      disabled={loading}
  //                     className="w-24 bg-white border border-gray-300 rounded-md px-3 py-1 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
  //                   >
  //                     <option value="None">None</option>
  //                     {ports.map(p => (
  //                       p.port !== port.port && <option key={p.port} value={`E1 Port${p.port}`}>E1 Port{p.port}</option>
  //                     ))}
  //                   </select>
  //                 </td>

  //                 <td className="px-1 py-1.0 text-center">
  //                   <select
  //                     value={port.standbySecondary}
  //                     onChange={(e) => handleChange(index, 'standbySecondary', e.target.value)}
  //                      disabled={loading}
  //                     className="w-24 bg-white border border-gray-300 rounded-md px-3 py-1 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
  //                   >
  //                     <option value="None">None</option>
  //                     {ports.map(p => (
  //                       p.port !== port.port && <option key={p.port} value={`E1 Port${p.port}`}>E1 Port{p.port}</option>
  //                     ))}
  //                   </select>
  //                 </td>
  //               </tr>
  //             ))}
  //           </tbody>
  //         </table>
  //       </div>
  //     </div>
  //   </div>
  // );
};

export default E1PortConfiguration;