// import React from 'react';

// const SwitchRstpConfiguration = () => {
//   return <div>Switch RSTP Configuration   11111111100</div>;
// };

// export default SwitchRstpConfiguration;
import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RefreshCw, Save, Network, AlertCircle, Loader2, CheckCircle } from 'lucide-react';
import { API_BASE_URL } from '../../../../config';
import axios from 'axios';

const SwitchRstpConfiguration = () => {
  const [searchParams] = useSearchParams();
  const nodeId = searchParams.get("node");
  const [nodeDetails, setNodeDetails] = useState(null);   // ← New State

  const [isMockMode, setIsMockMode] = useState(false);

  const [config, setConfig] = useState({
    rstpState: 'enable',
    maxAge: '20',
    forwardDelay: '15',
    helloTime: '2',
    switchAgeTime: '300',
    bridgePriority: '32768',
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const isFetching = useRef(false);

  // ================= API Functions (unchanged) =================
  const fetchNodeDetails = async (nid) => {
    const res = await fetch(`${API_BASE_URL}/api/hierarchical-data/${nid}`, { credentials: 'include' });
    if (!res.ok) throw new Error('Failed to fetch node details');
    return res.json();
  };

  const fetchRstpConfig = async (ip, community, deviceType) => {
    const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ip,
        community: community || 'private',
        deviceType,
        category: 'rstp_info',
        oidKeys: ['RstpState', 'RstpMaxAge', 'RstpFwdDelay', 'RstpHelloTime', 'RstpAgeTime', 'RstpPriority'],
      }),
    });

    if (!res.ok) throw new Error('Failed to fetch RSTP configuration');
    const data = await res.json();
    console.log("data...", data);

     if (data?.mockMode === 1 ) {    
        setIsMockMode(true);    
         return {
          // autoNeg: Number(data.results?.auto_neg_port1 ?? (data?.mockMode ? 0 : 1)),
          rstpState: Number(data.results?.RstpState ?? (data?.RstpState ? 1 : 2)), //'enable',
          maxAge: data.results?.RstpMaxAge ?? '20',
          forwardDelay: data.results?.RstpFwdDelay ?? '15',
          helloTime: data.results?.RstpHelloTime ?? '2',
          switchAgeTime: data.results?.RstpAgeTime ?? '300',
          bridgePriority: data.results?.RstpPriority ?? '32768',
        };
      }

    return {
      rstpState: Number(data.results?.RstpState ?? (data?.RstpState ? 1 : 2)), //'enable',
      maxAge: data.results?.RstpMaxAge ?? '201',
      forwardDelay: data.results?.RstpFwdDelay ?? '151',
      helloTime: data.results?.RstpHelloTime ?? '21',
      switchAgeTime: data.results?.RstpAgeTime ?? '3001',
      bridgePriority: data.results?.RstpPriority ?? '327681',
    };
  };

  // Load Data
  useEffect(() => {
    if (!nodeId) {
      setError("No node ID provided (?node=...)");
      setLoading(false);
      return;
    }

    const loadConfig = async () => {
      if (isFetching.current) return;
      isFetching.current = true;
      setLoading(true);
      setError(null);

      try {
        const node = await fetchNodeDetails(nodeId);
        setNodeDetails(node); 
        const data = await fetchRstpConfig(node.ip_address, node.community, node.device_model);
        setConfig(data);
      } catch (err) {
        setIsMockMode(false);
        setError(err.message || "Failed to load configuration");
      } finally {
        setLoading(false);
        isFetching.current = false;
      }
    };

    loadConfig();
  }, [nodeId]);

  //  const setRstpConfig = async (ip, community, deviceType) => { //const setRstpConfig = async (newConfig) => {
   
  //   try {
  //       if (!ip || !ipv4Regex.test(ip)) {
  //         throw new Error("Invalid IP address");
  //       }

  //       if (!community) {
  //         throw new Error("Missing community string");
  //       }
  //         const payload = [
  //         {
  //           oidKey: 'RstpState',
  //           value: rstpState,
  //           type: 'integer',
  //         },
  //         {
  //           oidKey: 'RstpMaxAge',
  //           value: port.speed,
  //           type: 'integer',
  //         },
  //         {
  //           oidKey: 'RstpFwdDelay',
  //           value: port.duplex,
  //           type: 'integer',
  //         },
  //         {
  //           oidKey: 'RstpHelloTime',
  //           value: port.flow,
  //           type: 'integer',
  //         },
  //         {
  //           oidKey: 'RstpAgeTime',
  //           value: port.mode,
  //           type: 'integer',
  //         },
  //         {
  //           oidKey: 'RstpPriority',
  //           value: port.mode,
  //           type: 'integer',
  //         },
        
  //       ].filter(op => op.value !== null);

  //   //  console.log("payload",payload);

  //        await axios.post(`${API_BASE_URL}/api/snmp/set`,
  //         {
  //           ip: ip,
  //           community: community,
  //           deviceType: deviceType,
  //           category: 'rstp_info',
  //           operations: payload,
  //         },
  //         { withCredentials: true }
  //       );
   
  //     setSuccess("Configuration applied successfully!");
  //     setTimeout(() => setSuccess(null), 4000);
  //   } catch (err) {
  //     setError(err.message || "Failed to save configuration");
  //   } finally {
  //     setSaving(false);
  //   }
  // };
  
  const setRstpConfig = async (ip, community, deviceType, config) => {
    try {
      const payload = [
        {
          oidKey: "RstpState",
          value: Number(config.rstpState),
          type: "integer",
        },
        {
          oidKey: "RstpMaxAge",
          value: Number(config.maxAge),
          type: "integer",
        },
        {
          oidKey: "RstpFwdDelay",
          value: Number(config.forwardDelay),
          type: "integer",
        },
        {
          oidKey: "RstpHelloTime",
          value: Number(config.helloTime),
          type: "integer",
        },
        {
          oidKey: "RstpAgeTime",
          value: Number(config.switchAgeTime),
          type: "integer",
        },
        {
          oidKey: "RstpPriority",
          value: Number(config.bridgePriority),
          type: "integer",
        },
         // Apply all RSTP changes
        {
          oidKey: "RstpApplyChanges",
          value: 1,
          type: "integer",
        },
      ];

      await axios.post(
        `${API_BASE_URL}/api/snmp/set`,
        {
          ip,
          community,
          deviceType,
          category: "rstp_info",
          operations: payload,
        },
        {
          withCredentials: true,
        }
      );

      setSuccess("Configuration applied successfully!");
      setTimeout(() => setSuccess(null), 4000);
    } catch (err) {
      setError(err.response?.data?.message || err.message);
      throw err;
    }
  };
  const handleChange = (e) => {
    const { name, value } = e.target;
    setConfig(prev => ({ ...prev, [name]: value }));
  };

  const handleSave = async () => { 
    setSaving(true);
    setError(null);
    try {
       const node = await fetchNodeDetails(nodeId);
      setNodeDetails(node); 
      await setRstpConfig(node.ip_address, node.community, node.device_model,config); //await setRstpConfig(config);
      alert('Configuration saved successfully!');
      //onClose();
    } catch (err) {
      setError(err.message || 'Failed to save configuration');
    } finally {
      setSaving(false);
    } 
  };
  const handleRefresh = async () => { 

    if (!nodeId) {
      setError("No node ID provided (?node=...)");
      setLoading(false);
      return;
    }

    
    const loadConfig = async () => {
      if (isFetching.current) return;
      isFetching.current = true;
      setLoading(true);
      setError(null);

      try {
        const node = await fetchNodeDetails(nodeId);
        setNodeDetails(node); 
        const data = await fetchRstpConfig(node.ip_address, node.community, node.device_model);
        setConfig(data);
      } catch (err) {
        setIsMockMode(false);
        setError(err.message || "Failed to load configuration");
      } finally {
        setLoading(false);
        isFetching.current = false;
      }
    };

    loadConfig();
    // setLoading(true);
    // setError(null);
    // try {
    //   const freshConfig = await fetchRstpConfig();
    //   setConfig(freshConfig);
    // } catch (err) {
    //   setError(err.message);
    // } finally {
    //   setLoading(false);
    // }
    /* same as before */ 
  };

  if (!nodeId) {
    return <div className="min-h-screen flex items-center justify-center text-red-600">No Node Selected</div>;
  }

 return (
  <div className="min-h-screen bg-gray-50 p-6">
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            <Network className="text-blue-600" size={28} />
            RSTP Configuration
          </h1>

          <div className="mt-1 text-sm text-gray-600 space-y-0.5 flex gap-2">
                <div>Node: {nodeDetails?.name || nodeDetails?.hostname || nodeDetails?.device_name || `Node ${nodeId}`}</div>
                <div>IP: {nodeDetails?.ip_address || 'IP not available'}</div>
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

          {/* Save Button - Disabled during loading or saving */}
          <button
            onClick={handleSave}
            disabled={saving || loading}
            className="flex items-center gap-2 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-500 text-white rounded-lg text-sm font-medium shadow-sm disabled:cursor-not-allowed cursor-pointer"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            Save Configuration
          </button>
        </div>
      </div>

      {/* Messages */}
      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-center gap-2">
          <AlertCircle size={18} /> {error}
        </div>
      )}
      {success && (
        <div className="mb-4 p-4 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl flex items-center gap-2">
          <CheckCircle size={18} /> {success}
        </div>
      )}

      {/* MAIN CONTENT WITH FULL LOADING STATE */}
      {loading ? (
        <div className="bg-white rounded-2xl shadow border border-gray-200 h-[420px] flex items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            <p className="text-gray-600 font-medium">Loading RSTP configuration...</p>
          </div>
        </div>
      ) : (
        /* Compact Professional Table */
        <div className="bg-white rounded-2xl shadow border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-teal-700 text-white">
              <tr>
                <th className="px-6 py-3 text-left font-semibold w-52">Parameter</th>
                <th className="px-6 py-3 text-left font-semibold">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700">
              {/* RSTP State */}
              <tr className="hover:bg-blue-50 transition-colors bg-white">
                <td className="px-6 py-3 font-medium">RSTP State</td>
                <td className="px-6 py-3">
                  <select
                    name="rstpState"
                    value={config.rstpState}
                    onChange={handleChange}
                    className="w-32 border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    <option value="1">Enable</option>
                    <option value="2">Disable</option>
                  </select>
                </td>
              </tr>

              {/* Other Parameters */}
              {[
                { key: 'maxAge', label: 'Bridge Max Age', unit: 'seconds' },
                { key: 'forwardDelay', label: 'Forward Delay', unit: 'seconds' },
                { key: 'helloTime', label: 'Hello Time', unit: 'seconds' },
                { key: 'switchAgeTime', label: 'Switch Age Time', unit: 'seconds' },
              ].map(({ key, label, unit }, index) => (
                <tr
                  key={key}
                  className={`hover:bg-blue-50 transition-colors ${index % 2 === 0 ? 'bg-gray-50' : 'bg-white'}`}
                >
                  <td className="px-6 py-3 font-medium">{label}</td>
                  <td className="px-6 py-3 flex items-center gap-3">
                    <input
                      type="number"
                      name={key}
                      value={config[key]}
                      onChange={handleChange}
                      disabled={config.rstpState === 'disable'}
                      className="w-28 border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 outline-none"
                    />
                    <span className="text-gray-500 text-sm">{unit}</span>
                  </td>
                </tr>
              ))}

              {/* Bridge Priority */}
              <tr className="hover:bg-blue-50 transition-colors bg-gray-50">
                <td className="px-6 py-3 font-medium">Bridge Priority</td>
                <td className="px-6 py-3 flex items-center gap-3">
                  <input
                    type="number"
                    name="bridgePriority"
                    value={config.bridgePriority}
                    onChange={handleChange}
                    disabled={config.rstpState === 'disable'}
                    className="w-28 border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 outline-none"
                  />
                  <span className="text-gray-500 text-sm">(0 - 61440)</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  </div>
); 
};

export default SwitchRstpConfiguration;