// import React from 'react';

// const RtcConfiguration = () => {
//   return <div>RTC Configuration</div>;
// };

// export default RtcConfiguration;
import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RefreshCw, Save, Network, AlertCircle, Loader2, CheckCircle, Clock } from 'lucide-react';
import { API_BASE_URL } from '../../../../config';
import axios from "axios";
import { toast } from "react-toastify";

const RtcConfiguration = () => {
  const [searchParams] = useSearchParams();
  const nodeId = searchParams.get("node");
  const [nodeDetails, setNodeDetails] = useState(null);   // ← New State
  const [deviceTime, setDeviceTime] = useState("");
  const [manualTime, setManualTime] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const isFetching = useRef(false);

  // ================= Parse SNMP Datetime =================
  const parseSnmpDatetime = (snmpString) => {
    if (!snmpString || snmpString.length < 6) return "Invalid datetime";

    const day = String(snmpString.charCodeAt(0)).padStart(2, "0");
    const month = String(snmpString.charCodeAt(1)).padStart(2, "0");
    const year = 2000 + snmpString.charCodeAt(2);

    const hour = String(snmpString.charCodeAt(3)).padStart(2, "0");
    const minute = String(snmpString.charCodeAt(4)).padStart(2, "0");
    const second = String(snmpString.charCodeAt(5)).padStart(2, "0");

    return `${day}/${month}/${year} ${hour}:${minute}:${second}`;
  };

  // ================= Fetch Device Time =================
  const fetchDeviceTime = async () => {
    if (!nodeId) return;

    if (isFetching.current) return;
    isFetching.current = true;
    setLoading(true);
    setError(null);

    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/snmp/get-data`,
        {
          ip: nodeData?.ip_address ,
          community: nodeData?.community,
          deviceType: nodeData?.model,
          category: "station_info",
          oidKeys: ["Datetime"],
        },
        { withCredentials: true }
      );

      const rawDatetime = res?.data?.results?.Datetime;
      const formatted = parseSnmpDatetime(rawDatetime);
      setDeviceTime(formatted || "N/A");
    } catch (err) {
      console.error(err);
      setError("Failed to fetch device time");
      toast.error("Failed to fetch device time");
    } finally {
      setLoading(false);
      isFetching.current = false;
    }
  };

  // ================= Set Manual Time =================
  const handleSetManualTime = async () => {
    if (!manualTime) {
      toast.error("Please select date and time");
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      await axios.post(
        `${API_BASE_URL}/api/snmp/set`,
        {
          ip: nodeData?.ip_address,
          community: nodeData?.community,
          deviceType: nodeData?.model,
          category: "station_info",
          operations: [
            { oidKey: "Datetime", value: manualTime, type: "datetime" },
          ],
        },
        { withCredentials: true }
      );

      setSuccess("Device time updated successfully!");
      toast.success("Device time updated successfully!");
      fetchDeviceTime(); // Refresh displayed time
    } catch (err) {
      console.error(err);
      setError("Failed to update device time");
      toast.error("Failed to update device time");
    } finally {
      setSaving(false);
    }
  };

  // Load data when component mounts
  // useEffect(() => {
  //   // if (nodeId) {
  //   // //  setNodeDetails(node);
  //   //  const node = await fetchNodeDetails(nodeId);
  //   //     setNodeDetails(node); 
  //   //   fetchDeviceTime();
  //   // } else {
  //   //   setError("No node ID provided (?node=...)");
  //   //   setLoading(false);
  //   // }

  //   try {
  //       const node = await fetchNodeDetails(nodeId);
  //       setNodeDetails(node); 
  //       fetchDeviceTime();
  //     } catch (err) {
  //       console.error(err);
  //       setError(err.message || "Failed to load E1 configuration");
  //      // setPorts(initializePorts());
  //     } finally {
  //       setLoading(false);
  //       isFetching.current = false;
  //     }
  // }, [nodeId]);
 const fetchNodeDetails = async (nid) => {
    const res = await fetch(`${API_BASE_URL}/api/hierarchical-data/${nid}`, { credentials: 'include' });
    if (!res.ok) throw new Error('Failed to fetch node details');
    return res.json();
  };

  useEffect(() => {
  if (!nodeId) {
    setError("No node ID provided");
    setLoading(false);
    return;
  }

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null); // Clear previous errors

      const node = await fetchNodeDetails(nodeId);
      setNodeDetails(node);

      if (typeof fetchDeviceTime === 'function') {
        fetchDeviceTime();
      }
    } catch (err) {
      console.error("Failed to fetch node details:", err);
      setError(err.message || "Failed to load configuration");
    } finally {
      setLoading(false);
      if (isFetching?.current !== undefined) {
        isFetching.current = false;
      }
    }
  };

  loadData();

  // Optional: Cleanup function if needed
  return () => {
    // You can put cleanup logic here if required
  };
}, [nodeId]); // Add other dependencies if needed (e.g., fetchNodeDetails, fetchDeviceTime)

  if (!nodeId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <p className="text-red-600 text-lg">No Node Selected. Please add ?node=ID in URL.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
              <Clock className="text-blue-600" size={28} />
              RTC Configuration
            </h1>
            {/* <p className="text-gray-600 text-sm">Node ID: {nodeId}</p> */}
            <div className="mt-1 text-sm text-gray-600 space-y-0.5">
              {loading ? (
                <div>Loading node details...</div>
              ) : nodeDetails ? (
                <>
                  <div>Node: {nodeDetails?.name || nodeDetails?.hostname || nodeDetails?.device_name || `Node ${nodeId}`}</div>
                  <div>IP: {nodeDetails?.ip_address || 'IP not available'}</div>
                </>
              ) : nodeId ? (
                <div>Node: {nodeId}</div>
              ) : (
                <div>Node: (not provided)</div>
              )}
            </div>

          </div>

          <button
            onClick={fetchDeviceTime}
            disabled={loading}
            className="inline-flex items-center px-6 py-2 rounded-md text-sm font-medium text-white bg-green-600 hover:bg-green-700 disabled:bg-green-400 transition"
            // className="flex items-center gap-2 px-5 py-2.5 bg-white border border-gray-300 hover:bg-gray-50 rounded-lg text-sm font-medium"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh Time
          </button>
        </div>

        {/* Messages */}
        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl flex gap-2">
            <AlertCircle size={20} /> {error}
          </div>
        )}
        {success && (
          <div className="mb-4 p-4 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl flex gap-2">
            <CheckCircle size={20} /> {success}
          </div>
        )}

        <div className="bg-white rounded-2xl shadow border border-gray-200 p-4">
          {/* Current Device Time */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-2xl p-2 text-center mb-4">
            <div className="text-sm text-gray-500 uppercase tracking-widest mb-2">Current Device Time</div>
            <div className="text-2xl font-mono font-semibold text-gray-900">
              {deviceTime || "— — —"}
            </div>
          </div>

          {/* Set Manual Time */}
          <div className="space-y-2">
            <h3 className="text-lg font-semibold text-gray-800">Set Manual Time</h3>
            
            <div className="flex gap-4 items-end">
              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Select Date & Time
                </label>
                <input
                  type="datetime-local"
                  value={manualTime}
                  onChange={(e) => setManualTime(e.target.value)}
                  className="w-full border border-gray-300 rounded-xl px-5 py-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <button
                onClick={handleSetManualTime}
                disabled={saving || !manualTime}
                className="px-8 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-medium flex items-center gap-2 disabled:opacity-60 transition"
              >
                {saving ? <Loader2 size={20} className="animate-spin" /> : <Save size={20} />}
                Set Time
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RtcConfiguration;