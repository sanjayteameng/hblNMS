// import React from 'react';

// const SwitchVlanConfiguration = () => {
//   return <div>Switch VLAN Configuration</div>;
// };

// export default SwitchVlanConfiguration;
import React, { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { RefreshCw, Network, Save, AlertCircle, Loader2, CheckCircle } from "lucide-react";
import { API_BASE_URL } from '../../../../config';
import axios from 'axios';

const SwitchVlanConfiguration = () => {
  const [searchParams] = useSearchParams();
  const nodeId = searchParams.get("node");

  const [vlanConfigs, setVlanConfigs] = useState([]);
  const [nodeDetails, setNodeDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [isMockMode, setIsMockMode] = useState(false);

  const isFetching = useRef(false);

  const ipv4Regex = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

  const initializeVlanConfigs = () => {
    return Array.from({ length: 10 }, (_, i) => ({
      row: i + 1,
      valueid: "000",
      vlan_port1: 1, vlan_port2: 1, vlan_port3: 1, vlan_port4: 1,
      vlan_port5: 1, vlan_port6: 1, vlan_port7: 1, vlan_port8: 1,
      vlan_port9: 1, vlan_port10: 1,
    }));
  };

  const checkResponse = async (res, context = "Request") => {
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`${context} failed: ${res.status} - ${text.slice(0, 200)}`);
    }
    return res.json();
  };

  const fetchNodeDetails = async (nodeId) => {
    const response = await axios.get(`${API_BASE_URL}/api/hierarchical-data/${nodeId}`, {
      withCredentials: true,
    });
    return response.data;
  };

  const setCurrentPort = async (ip, community, deviceType, portNumber) => {
    try {
      console.log("response...");
      const response = await axios.post(
        `${API_BASE_URL}/api/snmp/set`,
        {
          ip,
          community,
          deviceType,
          category: "vlan_configuration",
          operations: [{ oidKey: "VlanGroup", value: portNumber, type: "integer" }],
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

   // ================= AUTO SYMMETRIC LOGIC =================
  const updateSymmetricSelection = (configs, rowIndex, portIndex, newValue) => {
    const newConfigs = [...configs];
    const currentRow = newConfigs[rowIndex];
    const field = `vlan_port${portIndex + 1}`;

    // Update current cell
    currentRow[field] = newValue;

    // Auto update symmetric cell: Row = portIndex, Port = rowIndex
    if (rowIndex !== portIndex) {
      const symmetricRowIndex = portIndex;
      const symmetricPortField = `vlan_port${rowIndex + 1}`;
      newConfigs[symmetricRowIndex][symmetricPortField] = newValue;
    }

    // Recalculate ValueID for affected rows
    // [rowIndex, rowIndex !== portIndex ? portIndex : null].forEach(idx => {
    //   if (idx === null) return;
    //   const row = newConfigs[idx];
    //   const bits = Array.from({ length: 10 }, (_, i) => row[`vlan_port${i + 1}`]);
    //   row.valueid = bitsToHex(bits);
    // });
    [rowIndex, rowIndex !== portIndex ? portIndex : null].forEach(idx => {
      if (idx == null) return;
      newConfigs[idx].valueid = bitsToHex(idx, newConfigs[idx]);
    });

    return newConfigs;
  };

  const hexToBits = (hex) => {
    const num = parseInt(hex || "000", 16);

    return Array.from({ length: 10 }, (_, i) =>
      (num >> (i + 1)) & 1
    );
  };

  const decimalToBits = (value) => {
    const num = Number(value) || 0;

    return Array.from({ length: 10 }, (_, i) =>
      Number((num >> (i + 1)) & 1)
    );
  };
  const bitsToHex = (rowIndex, row) => {
    let value = 1; // bit0 always ON

    for (let i = 0; i < 10; i++) {
      if (row[`vlan_port${i + 1}`]) {
        value |= (1 << (i + 1));
      }
    }

    // Group's own port is always ON
    value |= (1 >> rowIndex);

    return value.toString(16).toUpperCase().padStart(3, "0");
  };

  // ================= FETCH =================
   const fetchVlanConfig = async (ip, community, deviceType) => {
    if (!ip || !ipv4Regex.test(ip)) throw new Error("Invalid IP address");
    if (!community) throw new Error("Missing community string");
    const updatedConfigs = [];
    const vlanConfig = {};

    for (let rowNum = 1; rowNum <= 10; rowNum++) {
      try {     
        // Set current VLAN/Port row
        await setCurrentPort(ip, community, deviceType, rowNum);
  
        // Optional: wait for the switch to update
      //  await new Promise(resolve => setTimeout(resolve, 200));

        // Get VLAN Group Members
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
            category: "vlan_configuration",
            oidKeys: ["VlanGroupMembers"],
          }),
        });


      const data = await checkResponse(res, `Port ${rowNum}`);
         console.log("data",data)
        if (data?.mockMode === 1) {
          setIsMockMode(true);
        }

      vlanConfig[`vlan_port${rowNum}`] = data.results?.VlanGroupMembers || "000";
      const valueid1 = (data.results?.VlanGroupMembers || "000").toUpperCase();
     // const bits = decimalToBits(config.valueid);

      const valueid = Number(valueid1)
          .toString(16)
          .toUpperCase()
          .padStart(3, "0");

          const bits = decimalToBits(valueid1);
     // const bits = hexToBits(data.results?.VlanGroupMembers || "000");
 
        updatedConfigs.push({
          row: rowNum,         
          valueid,
          vlan_port1: Number(data.results?.vlan_port1 ?? bits[0]),
          vlan_port2: Number(data.results?.vlan_port2 ?? bits[1]),
          vlan_port3: Number(data.results?.vlan_port3 ?? bits[2]),
          vlan_port4: Number(data.results?.vlan_port4 ?? bits[3]),
          vlan_port5: Number(data.results?.vlan_port5 ?? bits[4]),
          vlan_port6: Number(data.results?.vlan_port6 ?? bits[5]),
          vlan_port7: Number(data.results?.vlan_port7 ?? bits[6]),
          vlan_port8: Number(data.results?.vlan_port8 ?? bits[7]),
          vlan_port9: Number(data.results?.vlan_port7 ?? bits[8]),
          vlan_port10: Number(data.results?.vlan_port8 ?? bits[9]),
        });

      
      } catch (err) {
        console.error(err);

        updatedConfigs.push({
          row: rowNum,
          valueid: "000",
          vlan_port1: 0,
          vlan_port2: 0,
          vlan_port3: 0,
          vlan_port4: 0,
          vlan_port5: 0,
          vlan_port6: 0,
          vlan_port7: 0,
          vlan_port8: 0,
          vlan_port9: 0,
          vlan_port10: 0,
        });
      }
    }

    return updatedConfigs;
  }
  // ================= SAVE =================
  const saveVlanConfig = async (ip, community, deviceType) => {
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      for (const config of vlanConfigs) {
        await setCurrentPort(ip, community, deviceType, config.row);

        const vlanId = parseInt(
          String(config.valueid).replace(/^0x/i, ""),
          16
        );

          // console.log("Row:", config.row);
          // console.log("Hex:", config.valueid);
          // console.log("Decimal:", vlanId);

          await axios.post(
            `${API_BASE_URL}/api/snmp/set`,
            {
              ip,
              community,
              deviceType,
              category: "vlan_configuration",
              operations: [
                {
                  oidKey: "VlanGroupMembers",
                  value: vlanId,   // Integer32
                  type: "integer",
                },
              ],
            },
            { withCredentials: true }
          );

      }

      setSuccess("VLAN Configuration applied successfully!");
      setTimeout(() => setSuccess(null), 4000);
    } catch (err) {
      setError(err.message || "Failed to save VLAN configuration");
    } finally {
      setSaving(false);
    }
  };

  // ================= LOAD =================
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
        const data = await fetchVlanConfig(node.ip_address, node.community, node.device_model);
        setVlanConfigs(data);
      } catch (err) {
        console.error(err);
        setError(err.message || "Failed to load VLAN configuration");
        setVlanConfigs(initializeVlanConfigs());
      } finally {
        setLoading(false);
        isFetching.current = false;
      }
    };

    loadData();
  }, [nodeId]);

  // ================= HANDLER =================
   const handleToggle = (rowIndex, portIndex) => {
    setVlanConfigs(prev => {
      const currentValue = prev[rowIndex][`vlan_port${portIndex + 1}`];
      const newValue = currentValue === 1 ? 0 : 1;
      return updateSymmetricSelection(prev, rowIndex, portIndex, newValue);
    });
  };

  const handleRefresh = async () => {
    if (!nodeId || isFetching.current) return;
    if (isFetching.current) return;
      isFetching.current = true;
      setLoading(true);
      setError(null);
    // You can call the same loadData logic here
    try {
        const node = await fetchNodeDetails(nodeId);
        setNodeDetails(node);
        const data = await fetchVlanConfig(node.ip_address, node.community, node.device_model);
        setVlanConfigs(data);
      } catch (err) {
        console.error(err);
        setError(err.message || "Failed to load VLAN configuration");
        setVlanConfigs(initializeVlanConfigs());
      } finally {
        setLoading(false);
        isFetching.current = false;
      }
  
  };

  const handleSave = async () => {
    if (!nodeId) return;
    const node = await fetchNodeDetails(nodeId);
    await saveVlanConfig(node.ip_address, node.community, node.device_model);
  };

  if (!nodeId) return <div className="min-h-screen flex items-center justify-center bg-gray-100">No Node Selected</div>;

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
              <Network className="text-blue-600" size={28} />
              Switch VLAN Configuration
            </h1>
            <div className="mt-1 text-sm text-gray-600">
              Node: {nodeDetails?.name || nodeDetails?.hostname || `Node ${nodeId}`} | 
              IP: {nodeDetails?.ip_address || 'N/A'}
            </div>
          </div>

          <div className="flex gap-3">
            <button onClick={handleRefresh} disabled={saving || loading}
              className="p-1.5 rounded-md border border-green-600 bg-green-600 hover:bg-green-700 text-white disabled:opacity-50">
              <RefreshCw size={18} />
            </button>

            <button onClick={handleSave} disabled={saving || loading}
              className="flex items-center gap-2 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-500 text-white rounded-lg text-sm font-medium">
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              Apply Changes
            </button>
          </div>
        </div>

        {isMockMode && (
          <div className="bg-yellow-50 border border-orange-200 px-3 py-1 mb-4 text-xs font-medium text-yellow-800">
            Mock mode is active.
          </div>
        )}

        {error && <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-center gap-2"><AlertCircle size={18} /> {error}</div>}
        {success && <div className="mb-4 px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl flex items-center gap-2"><CheckCircle size={18} /> {success}</div>}

        {loading ? (
          <div className="bg-white rounded-2xl shadow h-[500px] flex items-center justify-center">
            <div className="flex flex-col items-center gap-4">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
              <p>Loading VLAN configuration...</p>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-teal-700 text-white">
                <tr>
                  <th className="px-4 py-2.5 text-left w-20">Group</th>
               
                  <th className="px-2 py-2.5 text-center">Port1</th>
                  <th className="px-2 py-2.5 text-center">Port2</th>
                  <th className="px-2 py-2.5 text-center">Port3</th>
                  <th className="px-2 py-2.5 text-center">Port4</th>
                  <th className="px-2 py-2.5 text-center">Port5</th>
                  <th className="px-2 py-2.5 text-center">Port6</th>
                  <th className="px-2 py-2.5 text-center">Port7</th>
                  <th className="px-2 py-2.5 text-center">Port8</th>
                  <th className="px-2 py-2.5 text-center">Port9</th>
                  <th className="px-2 py-2.5 text-center">Port10</th>
                  <th className="px-4 py-2.5 text-center">ValueID (Hex)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(vlanConfigs.length > 0 ? vlanConfigs : initializeVlanConfigs()).map((config, rowIndex) => (
                  <tr key={config.row} className={`hover:bg-blue-50 ${rowIndex % 2 === 0 ? "bg-white" : "bg-gray-100"}`}>
                    <td className="px-2 py-2 font-semibold border-r">Group {config.row}</td>
                   
                    {Array.from({ length: 10 }, (_, portIndex) => {
                      const field = `vlan_port${portIndex + 1}`;
                      return (
                         <td key={portIndex} className="px-3 py-2 text-center">
                            {rowIndex === portIndex ? (
                              <input
                                type="checkbox"
                                checked={1}
                                className="w-3.8 h-3.8 accent-teal-600 cursor-pointer"
                              />
                              // <span className="text-gray-500 font-bold">-</span>
                            ) : (
                              <input
                                type="checkbox"
                                checked={config[field] === 1}
                                onChange={() => handleToggle(rowIndex, portIndex)}
                                className="w-3.8 h-3.8 accent-teal-600 cursor-pointer"
                              />
                            )}
                          </td>                       
                      );
                    })}
                     <td className="px-3 py-2 text-center font-mono font-medium bg-gray-75">
                     
                     <input
                          type="text"
                          value= {`0x${config.valueid}`}
                       
                          className="w-20 text-center border rounded px-2 py-1 font-mono"
                        /> 
                      {/* 0x{config.valueid} */}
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
};

export default SwitchVlanConfiguration;