import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RefreshCw, Save, Network, AlertCircle, Loader2, CheckCircle } from 'lucide-react';
import { API_BASE_URL } from '../../../../config';
import axios from 'axios';

const ClockConfiguration = () => {
  const [searchParams] = useSearchParams();
  const nodeId = searchParams.get("node");

  const [nodeDetails, setNodeDetails] = useState(null);
  const [isMockMode, setIsMockMode] = useState(false);   // ← New state

  const [config, setConfig] = useState({
    primaryClockSource: 'E1_PORT2',
    secondaryClockSource: 'E1_PORT2',
    slotPolarity: Array.from({ length: 8 }, () => 'Normal RE-CLOCK'),
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const isFetching = useRef(false);

  // ================= API Functions =================
  const fetchNodeDetails = async (nid) => {
    const res = await fetch(`${API_BASE_URL}/api/hierarchical-data/${nid}`, { credentials: 'include' });
    if (!res.ok) throw new Error('Failed to fetch node details');
    return res.json();
  };


const getClockSource = (value) => {
  if (value >= 1 && value <= 8) return `E1_PORT${value}`;
  if (value === 9) return 'Internal';
  return 'NULL';
};

const getPolarity = (value) => {
  switch (Number(value)) {
    case 1:
      return 'Normal';
    case 2:
      return 'Inverted';
    default:
      return 'Normal';
  }
};

  const fetchClockConfig = async (ip, community, deviceType) => {
    const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ip, community, deviceType,
        category: "clock_configuration",
        oidKeys: ["PrimaryClock", "SecondaryClock", 
                  "slot1_polarity", "slot2_polarity", "slot3_polarity", "slot4_polarity",
                  "slot5_polarity", "slot6_polarity", "slot7_polarity", "slot8_polarity"],
      }),
    });

    if (!res.ok) throw new Error('Failed to fetch Clock configuration');
    const data = await res.json();
    console.log("data", data.results);

    return {
  primaryClockSource: getClockSource(data.results?.PrimaryClock),
  secondaryClockSource: getClockSource(data.results?.SecondaryClock),

  slotPolarity: Array.from({ length: 8 }, (_, i) =>
    getPolarity(data.results?.[`slot${i + 1}_polarity`])
  ),
};
    // return {
    //   primaryClockSource: data.results?.PrimaryClock ?? 'NULL',
    //   secondaryClockSource: data.results?.SecondaryClock ?? 'NULL',
    //   slotPolarity: Array.from({ length: 8 }, (_, i) => 
    //     data.results?.[`slot${i+1}_polarity`] ?? 'Normal RE-CLOCK'
    //   ),
    // };
  };

  const getClockSourceValue = (source) => {
  if (source === "Internal") return 9;

  const match = source?.match(/^E1_PORT(\d+)$/);
  return match ? Number(match[1]) : 9;
};

const getPolarityValue = (polarity) =>
  polarity === "Inverted" ? 2 : 1;

  const saveClockConfig = async (ip, community, deviceType) => {
    // const payload = {
    //   ip, community, deviceType,
    //   category: "clock_configuration",
    //    values: {
    //     primary_clock_source: getClockSourceValue(config.primaryClockSource),
    //     secondary_clock_source: getClockSourceValue(config.secondaryClockSource),
    //   },
    //   // values: {
    //   //   primary_clock_source: config.primaryClockSource,
    //   //   secondary_clock_source: config.secondaryClockSource,
    //   // }
    // };

    // config.slotPolarity.forEach((val, i) => {
    //   payload.values[`slot${i + 1}_polarity`] = getPolarityValue(val);
    // });
    
    // config.slotPolarity.forEach((val, i) => {
    //   payload.values[`slot${i+1}_polarity`] = val;
    // });


    const getClockSourceValue = (source) => {
  if (source === 'Internal') return 9;

  const match = source?.match(/^E1_PORT(\d+)$/);
  return match ? Number(match[1]) : null;
};

const getPolarityValue = (polarity) =>
  polarity === 'Inverted' ? 2 : 1;

const clockOps = [
  {
    oidKey: 'PrimaryClock',
    value: getClockSourceValue(config.primaryClockSource),
    type: 'integer',
  },
  {
    oidKey: 'SecondaryClock',
    value: getClockSourceValue(config.secondaryClockSource),
    type: 'integer',
  },
  ...config.slotPolarity.map((polarity, index) => ({
    oidKey: `slot${index + 1}_polarity`,
    value: getPolarityValue(polarity),
    type: 'integer',
  })),
].filter(op => op.value !== null);


console.log("clockOps",clockOps);


    // const res = await fetch(`${API_BASE_URL}/api/snmp/set`, {
    //   method: "POST",
    //   credentials: "include",
    //   headers: { "Content-Type": "application/json" },
    //   body: JSON.stringify(payload),
    // });
 
     if (clockOps.length > 0) {
        await axios.post(`${API_BASE_URL}/api/snmp/set`,
          {
            ip: ip,
            community: community,
            deviceType: deviceType,
            category: 'clock_configuration',
            operations: clockOps,
          },
          { withCredentials: true }
        );
    }

    //if (!res.ok) throw new Error('Failed to save Clock configuration');
  };

  // Load Data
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
      setSuccess(null);

      try {
        const node = await fetchNodeDetails(nodeId);
        setNodeDetails(node);

        // === Mock Mode Handling ===
        if (node?.mockMode === 1) {
          setIsMockMode(true);
          const mockConfig = {
            primaryClockSource: 'NULL',
            secondaryClockSource: 'NULL',
            slotPolarity: Array.from({ length: 8 }, () => 'NULL'),
          };
          setConfig(mockConfig);
        } else {
          setIsMockMode(false);
          const data = await fetchClockConfig(node.ip_address, node.community, node.device_model);
          setConfig(data);
        }
      } catch (err) {
        console.error(err);
        setError(err.message || "Failed to load configuration");
      } finally {
        setLoading(false);
        isFetching.current = false;
      }
    };

    loadData();
  }, [nodeId]);

  const handleClockSourceChange = (field, value) => {
    setConfig(prev => ({ ...prev, [field]: value }));
  };

  const handlePolarityChange = (index, value) => {
    setConfig(prev => ({
      ...prev,
      slotPolarity: prev.slotPolarity.map((p, i) => i === index ? value : p)
    }));
  };

  const handleSave = async () => {
    if (!nodeDetails?.ip_address) {
      setError("Node IP not available");
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      if (isMockMode) {
        // Simulate save delay for mock mode
        await new Promise(resolve => setTimeout(resolve, 800));
        setSuccess("✅ Changes saved successfully (Mock Mode)");
      } else {
        await saveClockConfig(
          nodeDetails.ip_address,
          nodeDetails.community,
          nodeDetails.device_model
        );
        setSuccess("✅ Clock Configuration applied successfully!");
      }
      setTimeout(() => setSuccess(null), 4000);
    } catch (err) {
      console.error(err);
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

    if (node?.mockMode === 1) {
      setIsMockMode(true);

      setConfig({
        primaryClockSource: 'NULL',
        secondaryClockSource: 'NULL',
        slotPolarity: Array.from({ length: 8 }, () => 'NULL'),
      });
    } else {
      setIsMockMode(false);

      const data = await fetchClockConfig(
        node.ip_address,
        node.community,
        node.device_model
      );

      setConfig(data);
    }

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
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
              <Network className="text-blue-600" size={28} />
              Clock Configuration
              {isMockMode && (
                <span className="text-amber-600 text-sm font-medium bg-amber-100 px-3 py-0.5 rounded-full">
                  MOCK MODE
                </span>
              )}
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

            <button
              onClick={handleSave}
              disabled={saving || loading}
              className="flex items-center gap-2 px-5 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-600 text-white rounded-lg text-sm font-medium shadow-sm disabled:cursor-not-allowed"
            >
              {saving ?  <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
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

        {/* ================= MAIN CONTENT WITH LOADING ================= */}
        {loading ? (
          <div className="bg-white rounded-2xl shadow border border-gray-200 h-[520px] flex items-center justify-center">
            <div className="flex flex-col items-center gap-4">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
              <p className="text-gray-600 font-medium">Clock configuration...</p>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-teal-700 text-white sticky top-0">
                <tr>
                  <th className="px-6 py-2.5 text-left font-semibold w-64">Parameter</th>
                  <th className="px-6 py-2.5 text-left font-semibold">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-700">
                {/* Primary Clock */}
                <tr className="hover:bg-blue-25 bg-blue-50 border-l-2 border-blue-200">
                  <td className="px-6 py-1.5 font-semibold text-gray-900">Primary (First) Clock Source</td>
                  <td className="px-6 py-1.5">
                    <select
                      value={config.primaryClockSource}
                      onChange={(e) => handleClockSourceChange('primaryClockSource', e.target.value)}
                      className="w-42 border-1 border-blue-300 rounded-lg px-2 py-1.5 text-sm focus:ring-1 focus:ring-blue-400 font-medium"
                    >
                      <option value="Internal">Internal Clock</option>
                      {Array.from({ length: 8 }, (_, i) => (
                        <option key={i} value={`E1_PORT${i+1}`}>E1_PORT{i+1}</option>
                      ))}
                    </select>
                  </td>
                </tr>

                {/* Secondary Clock */}
                <tr className="hover:bg-blue-25 bg-indigo-50 border-l-2 border-indigo-200">
                  <td className="px-6 py-1.5 font-semibold text-gray-900">Secondary (Second) Clock Source</td>
                  <td className="px-6 py-1.5">
                    <select
                      value={config.secondaryClockSource}
                      onChange={(e) => handleClockSourceChange('secondaryClockSource', e.target.value)}
                      className="w-42 border-1 border-indigo-300 rounded-lg px-2 py-1.5 text-sm focus:ring-2 focus:ring-indigo-400 font-medium"
                    >
                      <option value="Internal">Internal Clock</option>
                      {Array.from({ length: 8 }, (_, i) => (
                        <option key={i} value={`E1_PORT${i+1}`}>E1_PORT{i+1}</option>
                      ))}
                    </select>
                  </td>
                </tr>

                {/* Slot Polarities */}
                {config.slotPolarity.map((polarity, index) => (
                  <tr
                    key={index}
                    className={`hover:bg-blue-50 transition-colors ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}
                  >
                    <td className="px-6 py-0.5 font-medium">Slot{index + 1} Clock Polarity</td>
                    <td className="px-6 py-0.5">
                      <select
                        value={polarity}
                        onChange={(e) => handlePolarityChange(index, e.target.value)}
                        className="w-42 border border-gray-300 rounded-lg px-2 py-1 text-sm focus:ring-2 focus:ring-blue-500"
                      >
                        {/* <option value="Normal RE-CLOCK">Normal RE-CLOCK</option>
                        <option value="Inverted RE-CLOCK">Inverted RE-CLOCK</option> */}
                        <option value="Normal">Normal</option>
                        <option value="Inverted">Inverted</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="px-6 py-3 bg-gray-50 border-t text-xs text-gray-500 italic">
              Note: If none of the above clocks are available, device works on Internal Clock.
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ClockConfiguration;  