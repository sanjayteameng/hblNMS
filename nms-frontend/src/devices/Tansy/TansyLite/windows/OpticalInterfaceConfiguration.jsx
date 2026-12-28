import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RefreshCw, Save, Network, AlertCircle, Loader2, CheckCircle } from 'lucide-react';
import { API_BASE_URL } from '../../../../config';
import axios from "axios";

const OpticalInterfaceConfiguration = () => {
  const [searchParams] = useSearchParams();
  const nodeId = searchParams.get("node");
  const [nodeDetails, setNodeDetails] = useState(null);
  const [isMockMode, setIsMockMode] = useState(false);
  const [config, setConfig] = useState({
    dxcToEiMappings: Array.from({ length: 8 }, (_, i) => ({
      id: i + 1,
      dxcRx: `DXC Stream ${i + 1}`,
      mappedEiTx: 81 + i,                    // Default: E1 streams
    })),
    eiToDxcMappings: Array.from({ length: 8 }, (_, i) => ({
      id: i + 1,
      eiRx: `E1 Stream ${i + 1}`,
      mappedDxcTx: 81 + i,
    })),
    deviceMode: 'Slave',
    deviceAddress: '2',
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [mappingError, setMappingError] = useState({ dxc: null, ei: null });
  const isFetching = useRef(false);

  // ================= Mapping Labels =================
  const getStreamLabel = (num) => {
    if (num === 0) {
        return "Not Mapped";
    }
    if (num >= 81 && num <= 88) {
      return `E1 Stream ${num - 80}`;
    }
    return `Opt Stream ${num}`;
  };

  const checkDuplicates = (mappings, field) => {
  const seen = new Set();
  const duplicates = [];

  mappings.forEach((m) => {
    const val = Number(m[field]);
    // Ignore empty values and 255
    if (val === 0 || val === "" || val === null || val === undefined) {
      return;
    }
    if (seen.has(val)) {
      duplicates.push(val);
    } else {
      seen.add(val);
    }
  });
  return duplicates.length > 0 ? `Duplicate value(s) detected: ${[...new Set(duplicates)].join(", ")}`: null;
};

  const validateMappings = () => {
    const dxcErr = checkDuplicates(config.dxcToEiMappings, 'mappedEiTx');
    const eiErr = checkDuplicates(config.eiToDxcMappings, 'mappedDxcTx');
    setMappingError({ dxc: dxcErr, ei: eiErr });
    return !dxcErr && !eiErr;
  };

  // ================= API HELPERS =================
  const fetchNodeDetails = async (nid) => {
    const response = await axios.get(
      `${API_BASE_URL}/api/hierarchical-data/${nid}`,
      { withCredentials: true }
    );
    return response.data;
  };

  const fetchOpticalConfig = async (ip, community, deviceType) => {
    const response = await axios.post(`${API_BASE_URL}/api/snmp/get-data`, {
      ip,
      community,
      deviceType,
      category: "optical_interface_configuration",
      oidKeys: [
        "DxcStream1", "DxcStream2", "DxcStream3", "DxcStream4",
        "DxcStream5", "DxcStream6", "DxcStream7", "DxcStream8",
        "E1Stream1", "E1Stream2", "E1Stream3", "E1Stream4",
        "E1Stream5", "E1Stream6", "E1Stream7", "E1Stream8",
        "DeviceMode", "DeviceAddr",
      ],
    }, { withCredentials: true });

    const data = response.data;
    const results = data.results || {};
    if (data?.mockMode === 1) {
      setIsMockMode(true);
      const dummyConfig = {
        dxcToEiMappings: Array.from({ length: 8 }, (_, i) => ({
          id: i + 1,
          dxcRx: `DXC Stream ${i + 1}`,
          mappedEiTx: 81 + ((i + 2) % 8),
        })),
        eiToDxcMappings: Array.from({ length: 8 }, (_, i) => ({
          id: i + 1,
          eiRx: `E1 Stream ${i + 1}`,
          mappedDxcTx: 81 + ((i + 3) % 8),
        })),
        deviceMode: 'Slave',
        deviceAddress: '3',
      };
      setConfig(dummyConfig);
      return dummyConfig;
    } else {
      setIsMockMode(false);
      return {
        dxcToEiMappings: Array.from({ length: 8 }, (_, i) => {
          const streamNum = i + 1;
           const value = Number(results[`DxcStream${streamNum}`]);
          return {
            id: streamNum,
            dxcRx: `DXC Stream ${streamNum}`,
           // mappedEiTx: Number(results[`DxcStream${streamNum}`]) || 81 + i, 
            mappedEiTx: value === 255 ? 0 : (value || 81 + i),
          };
        }),
        eiToDxcMappings: Array.from({ length: 8 }, (_, i) => {
          const streamNum = i + 1;
          const value = Number(results[`E1Stream${streamNum}`]);
          return {
            id: streamNum,
            eiRx: `E1 Stream ${streamNum}`,
            mappedDxcTx: value === 255 ? 0 : (value || 81 + i), //mappedDxcTx: Number(results[`E1Stream${streamNum}`]) || 81 + i,
          };
        }),
        deviceMode: results.DeviceMode === "1" ? "Master" : "Slave",
        deviceAddress: results.DeviceAddr ?? "--",
      };
    }
  };

  const saveOpticalConfig = async (ip, community, deviceType) => {
    const operations = [];
    const deviceModeMap = { Master: 1, Slave: 2 };
    // Device Mode & Address
    operations.push({
      oidKey: "DeviceMode",
      value: deviceModeMap[config.deviceMode],
      type: "integer",
    });
    operations.push({
      oidKey: "DeviceAddr",
      value: Number(config.deviceAddress),
      type: "integer",
    });
    // DXC RX → EI TX
    config.dxcToEiMappings.forEach((m) => {
      operations.push({
        oidKey: `DxcStream${m.id}`,
        value: m.mappedEiTx === 0 ? 255 : m.mappedEiTx,
        type: "integer",
      });
    });
    // EI RX → DXC TX
    config.eiToDxcMappings.forEach((m) => {
      operations.push({
        oidKey: `E1Stream${m.id}`,
       value: m.mappedDxcTx === 0 ? 255 : m.mappedDxcTx,
        type: "integer",
      });
    });
    const response = await axios.post(
      `${API_BASE_URL}/api/snmp/set`,
      { ip, community, deviceType, category: "optical_interface_configuration", operations },
      { withCredentials: true }
    );
    if (response.data?.status !== "Success") {
      throw new Error(response.data?.message || "Failed to save configuration");
    }
    return response.data;
  };

  // ================= Load Data =================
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
        const optData = await fetchOpticalConfig( node.ip_address, node.community, node.device_model );
        if (!isMockMode) {
          setConfig(optData);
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
  // Validate mappings on change
  useEffect(() => {
    validateMappings();
  }, [config.dxcToEiMappings, config.eiToDxcMappings]);

  // ================= Handlers =================
  const handleDxcToEiChange = (index, value) => {
    const num = Number(value);
    if (isNaN(num) || !((num >= 1 && num <= 88) || num === 0)) {
     return;
    }
    setConfig(prev => ({
      ...prev,
      dxcToEiMappings: prev.dxcToEiMappings.map((m, i) =>
        i === index ? { ...m, mappedEiTx: num } : m
      )
    }));
  };

  const handleEiToDxcChange = (index, value) => {
    const num = Number(value);
    if (isNaN(num) || !((num >= 1 && num <= 88) || num === 0)) {
     return;
    }
    setConfig(prev => ({
      ...prev,
      eiToDxcMappings: prev.eiToDxcMappings.map((m, i) =>
        i === index ? { ...m, mappedDxcTx: num } : m
      )
    }));
  };

  const handleDeviceChange = (field, value) => {
    setConfig(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    if (!validateMappings()) {
      setError("Cannot save: Duplicate mappings detected");
      return;
    }
    if (!nodeDetails?.ip_address) {
      setError("Node IP not available");
      return;
    }
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      if (isMockMode) {
        await new Promise(resolve => setTimeout(resolve, 800));
        setSuccess("✅ Changes saved successfully (Mock Mode)");
      } else {
        await saveOpticalConfig( nodeDetails.ip_address, nodeDetails.community, nodeDetails.device_model);
        setSuccess("✅ Configuration applied successfully");
      }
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
      const optData = await fetchOpticalConfig( node.ip_address, node.community, node.device_model );
      if (optData && !isMockMode) { setConfig(optData); }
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
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
              <Network className="text-blue-600" size={28} /> Optical Interface Configuration
              {isMockMode && (
                <span className="text-amber-600 text-sm font-medium bg-amber-100 px-3 py-0.5 rounded-full"> MOCK MODE </span>
              )}
            </h1>
            <div className="mt-1 text-sm text-gray-600 flex gap-4">
              <div>Node: {nodeDetails?.name || nodeDetails?.hostname || nodeDetails?.device_name || `Node ${nodeId}`}</div>
              <div>IP: {nodeDetails?.ip_address || 'N/A'}</div>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleRefresh}
              disabled={saving || loading}
              className="p-2.5 rounded-lg border border-green-600 bg-green-600 hover:bg-green-700 text-white disabled:opacity-50" >
              <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              onClick={handleSave}
              disabled={saving || loading || !!mappingError.dxc || !!mappingError.ei}
              className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-600 text-white rounded-lg text-sm font-medium shadow-sm disabled:cursor-not-allowed" >
              {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
              Apply Changes
            </button>
          </div>
        </div>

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

        {loading ? (
          <div className="bg-white rounded-2xl shadow border border-gray-200 h-[520px] flex items-center justify-center">
            <div className="flex flex-col items-center gap-4">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
              <p className="text-gray-600 font-medium">Loading Optical Interface configuration...</p>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow border border-gray-200 overflow-hidden">
            <div className="flex">
              <div className="flex-1 p-1">
                <h2 className="px-12 py-3 bg-teal-700 text-center text-white font-semibold rounded-t-2xl"> DXC RX Stream → Mapped EI TX Stream </h2>
                <table className="w-full text-sm">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="px-4 py-1 text-left w-8">#</th>
                      <th className="px-2 py-1 text-left">DXC RX Stream</th>
                      <th className="px-2 py-1 text-left">Mapped Value (1-88)</th>
                      <th className="px-2 py-1 text-left">Target Stream</th>
                    </tr>
                  </thead>
                  <tbody>
                    {config.dxcToEiMappings.map((item, index) => (
                      <tr key={index} className={`hover:bg-blue-50 ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                        <td className="px-2 py-1 font-medium text-center">{item.id}</td>
                        <td className="px-2 py-1 font-medium">{item.dxcRx}</td>
                        <td className="px-2 py-1">
                          <input
                            type="number"
                            min="0"
                            max="88"
                            value={item.mappedEiTx}
                            onChange={(e) => handleDxcToEiChange(index, e.target.value)}
                            className="w-28 border border-gray-300 rounded-lg px-3 py-1 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                          />
                        </td>
                        <td className="px-2 py-1 text-sm text-gray-600 font-medium">
                          {getStreamLabel(item.mappedEiTx)}
                        </td>
                      </tr>
                    ))}
                  </tbody>       
                </table>
                  {mappingError.dxc && (
                  <div className="mb-4 p-3 bg-amber-50 border border-amber-300 text-amber-700 rounded-lg text-sm"> ⚠️ {mappingError.dxc}</div>
                )}
              </div>

              {/* EI RX → DXC TX */}
              <div className="flex-1 p-1">
                <h2 className="px-12 py-3 bg-teal-700 text-center text-white font-semibold rounded-t-2xl"> EI RX Stream → Mapped DXC TX Stream </h2>
                <table className="w-full text-sm">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="px-4 py-1 text-left w-8">#</th>
                      <th className="px-2 py-1 text-left">E1 RX Stream</th>
                      <th className="px-2 py-1 text-left">Mapped Value (1-88)</th>
                      <th className="px-2 py-1 text-left">Target Stream</th>
                    </tr>
                  </thead>
                  <tbody>
                    {config.eiToDxcMappings.map((item, index) => (
                      <tr key={index} className={`hover:bg-blue-50 ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                        <td className="px-2 py-1 font-medium text-center">{item.id}</td>
                        <td className="px-2 py-1 font-medium">{item.eiRx}</td>
                        <td className="px-2 py-1">
                          <input
                            type="number"
                             min="0"
                             max="88"
                            value={item.mappedDxcTx}
                            onChange={(e) => handleEiToDxcChange(index, e.target.value)}
                            className="w-28 border border-gray-300 rounded-lg px-3 py-1 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                          />
                        </td>
                        <td className="px-2 py-1 text-sm text-gray-600 font-medium">
                          {getStreamLabel(item.mappedDxcTx)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                 {mappingError.ei && (
                  <div className="mb-4 p-3 bg-amber-50 border border-amber-300 text-amber-700 rounded-lg text-sm"> ⚠️ {mappingError.ei}</div>
                )}
              </div>
            </div>

            {/* Device Settings */}
            <div className="border-t bg-gray-50 py-4 px-4">
              <h3 className="text-lg font-semibold mb-4">Device Settings</h3>
              <div className="flex items-center gap-10">
                <div className="flex items-center gap-3">
                  <label className="text-sm font-medium text-gray-700">Device Mode</label>
                  <select
                    value={config.deviceMode}
                    onChange={(e) => handleDeviceChange('deviceMode', e.target.value)}
                    className="border border-gray-300 rounded-lg px-4 py-1 text-sm focus:ring-2 focus:ring-blue-500" >
                    <option value="Master">Master</option>
                    <option value="Slave">Slave</option>
                  </select>
                </div>

                <div className="flex items-center gap-1">
                  <label className="text-sm font-medium text-gray-700">Device Address</label>
                  <input
                    type="number"
                    value={config.deviceAddress}
                    onChange={(e) => handleDeviceChange('deviceAddress', e.target.value)}
                    className="w-24 border border-gray-300 rounded-lg px-4 py-1 text-sm focus:ring-2 focus:ring-blue-500"
                    min="1"
                    max="255"
                  />
                </div>
              </div>
            </div>
             <div className="mb-4 py-2 px-4 bg-amber-100 border border-amber-600 text-amber-900 rounded-lg text-sm">
                  <strong>Note:</strong> Values <strong>1–80</strong> represent Optical E1 Ports,
                  values <strong>81–88</strong> represent Physical E1 Ports, and
                  <strong> 0</strong> indicates <strong>Not Mapped (Clear Mapping)</strong>.
            </div>              
          </div>
        )}
      </div>
    </div>
  );
};

export default OpticalInterfaceConfiguration;
