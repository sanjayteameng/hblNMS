import React, { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { RefreshCw, Network, AlertCircle, Loader2 } from "lucide-react";
import { API_BASE_URL } from '../config';
// const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:YOUR_BACKEND_PORT"; // ← adjust this!

export default function Rstpstatus_5022() {
  const [searchParams] = useSearchParams();
  const nodeId = searchParams.get("node");

  // ================= STATE =================
  const [globalInfo, setGlobalInfo] = useState({
    bridgeId: null,
    rootBridgeId: null,
    rootBridgePriority: null,
  });

  const [ports, setPorts] = useState([
    { id: 1, port: "1", state: null, status: null, ingressCost: null, egressCost: null, topologyCount: null },
    { id: 2, port: "2", state: null, status: null, ingressCost: null, egressCost: null, topologyCount: null },
    { id: 3, port: "3", state: null, status: null, ingressCost: null, egressCost: null, topologyCount: null },
    { id: 4, port: "4", state: null, status: null, ingressCost: null, egressCost: null, topologyCount: null },
  ]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const isFetching = useRef(false);

  // ================= HELPERS =================
  const ipv4Regex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

  const checkResponse = async (res, context = "Request") => {
    if (!res.ok) {
      let text = "";
      try {
        text = await res.text();
      } catch {}
      throw new Error(`${context} failed: ${res.status} ${res.statusText} → ${text.slice(0, 250)}`);
    }

    const contentType = res.headers.get("content-type");
    if (!contentType?.includes("application/json")) {
      let text = "";
      try {
        text = await res.text();
      } catch {}
      throw new Error(`${context} did not return JSON. Got: ${contentType || "unknown"} → ${text.slice(0, 150)}`);
    }

    return res;
  };

  const fetchNodeDetails = async (nodeId) => {
    const res = await fetch(`${API_BASE_URL}/api/hierarchical-data/${nodeId}`, {
      credentials: "include",
    });
    await checkResponse(res, "Node details");
    return res.json();
  };

  const pollSnmpData = async (ip, community, deviceType) => {
    if (!ip || !ipv4Regex.test(ip)) throw new Error("Invalid IP address");
    if (!community) throw new Error("Missing SNMP community string");

    // ── Global ───────────────────────────────────────────────
    const globalRes = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ip,
        community,
        deviceType,
        category: "rstp_status",
        oidKeys: ["bridgeId", "rootBridgeId", "rootBridgePriority"],
      }),
    });
    await checkResponse(globalRes, "Global RSTP SNMP");
    const globalData = await globalRes.json();
    //     console.log("global data ...");
    // console.log(globalData);

    // ── Ports ────────────────────────────────────────────────
    const portRes = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ip,
        community,
        deviceType,
        category: "rstp_port_info",
        oidKeys: [
          "state_port1", "state_port2", "state_port3", "state_port4",
          "status_port1", "status_port2", "status_port3", "status_port4",
          "ingress_cost_port1", "ingress_cost_port2", "ingress_cost_port3", "ingress_cost_port4",
          "egress_cost_port1", "egress_cost_port2", "egress_cost_port3", "egress_cost_port4",
          "topologyCount_port1", "topologyCount_port2", "topologyCount_port3", "topologyCount_port4",
          
        ],
      }),
    });
    await checkResponse(portRes, "Per-port RSTP SNMP");
    const portData = await portRes.json();
  console.log("port data ...");
    console.log(portData);
    // ── Mapping functions ───────────────────────────────────
    const mapState = (val) => {
      switch (String(val)) {
        case "1": return "Disabled";
        case "2": return "Blocking";
        case "3": return "Listening";
        case "4": return "Learning";
        case "5": return "Forwarding";
        case "6": return "Discarding";
        default:  return val ?? "-";
      }
    };

    const mapRole = (val) => {
      switch (String(val)) {
        case "1": return "Disabled";
        case "2": return "Alternate";
        case "3": return "Root";
        case "4": return "Designated";
        case "5": return "Backup";
        default:  return val ?? "-";
      }
    };

    return {
      global: {
        bridgeId: globalData.results?.bridgeId ?? "-",
        rootBridgeId: globalData.results?.rootBridgeId ?? "-",
        rootBridgePriority: globalData.results?.rootBridgePriority ?? "-",
      },
      ports: ports.map((p, idx) => {
        const i = idx + 1;
        return {
          ...p,
          state: mapState(portData.results?.[`state_port${i}`]),
          status: mapRole(portData.results?.[`status_port${i}`]),
          ingressCost: portData.results?.[`ingress_cost_port${i}`] ?? "-",
          egressCost: portData.results?.[`egress_cost_port${i}`] ?? "-",
          topologyCount: portData.results?.[`topologyCount_port${i}`] ?? "0",
        };
      }),
    };
  };

  // ================= EFFECTS =================
  useEffect(() => {
    if (!nodeId) {
      setError("No node ID provided in URL (?node=...)");
      setLoading(false);
      return;
    }

    const fetchRstpStatus = async () => {
      if (isFetching.current) return;
      isFetching.current = true;
      setError(null);
      setLoading(true);

      try {
        const node = await fetchNodeDetails(nodeId);
        const { global, ports: updatedPorts } = await pollSnmpData(
          node.ip_address,
          node.community,
          node.device_model
        );

        setGlobalInfo(global);
        setPorts(updatedPorts);
      } catch (err) {
        console.error("RSTP fetch error:", err);
        setError(err.message || "Failed to load RSTP status");
        setGlobalInfo({ bridgeId: null, rootBridgeId: null, rootBridgePriority: null });
        setPorts(ports.map(p => ({ ...p, state: null, status: null, ingressCost: null, egressCost: null, topologyCount: null })));
      } finally {
        setLoading(false);
        isFetching.current = false;
      }
    };

    fetchRstpStatus();
    const interval = setInterval(fetchRstpStatus, 65000);

    return () => clearInterval(interval);
  }, [nodeId]);

  // ================= REFRESH HANDLER =================
  const handleRefresh = async () => {
    if (!nodeId || isFetching.current) return;
    setLoading(true);
    setError(null);

    try {
      const node = await fetchNodeDetails(nodeId);
      const { global, ports: updatedPorts } = await pollSnmpData(
        node.ip_address,
        node.community,
        node.device_model
      );
      setGlobalInfo(global);
      setPorts(updatedPorts);
    } catch (err) {
      setError(err.message || "Manual refresh failed");
    } finally {
      setLoading(false);
    }
  };

  // ================= STYLING HELPERS =================
  const getStateStyle = (state) => {
    const s = (state || "").toLowerCase();
    if (s === "forwarding")  return "bg-emerald-100 text-emerald-800 border-emerald-300 font-semibold";
    if (s === "learning")    return "bg-amber-100  text-amber-800 border-amber-300 font-semibold";
    if (s.includes("block") || s === "discarding") return "bg-rose-100 text-rose-800 border-rose-300 font-semibold";
    if (s === "disabled")    return "bg-gray-200 text-gray-600 border-gray-400";
    return "bg-gray-100 text-gray-600 border-gray-300";
  };

  const globalRstpInfo = [
    { label: "Bridge ID",          value: globalInfo.bridgeId ?? "-" },
    { label: "Root Bridge ID",     value: globalInfo.rootBridgeId ?? "-" },
    { label: "Root Bridge Priority", value: globalInfo.rootBridgePriority ?? "-" },
  ];

  const attributes = [
    { label: "State",                    key: "state"         },
    { label: "Role",                     key: "status"        },
    { label: "Ingress Cost",             key: "ingressCost"   },
    { label: "Egress Cost",              key: "egressCost"    },
    { label: "Topology Change Count",    key: "topologyCount" },
  ];

  // ================= RENDER =================
  if (!nodeId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 p-6">
        <div className="text-center max-w-md">
          <AlertCircle className="mx-auto text-red-500 mb-4" size={64} />
          <h2 className="text-2xl font-bold mb-2">No Node Selected</h2>
          <p className="text-gray-600">Please add ?node=ID to the URL</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6 text-gray-800" style={{ minWidth: "960px" }}>
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-3xl font-bold tracking-tight text-gray-900">
          RSTP Status Monitor {nodeId && `(Node: ${nodeId})`}
        </h2>

        <div className="flex gap-4">
          <button
            onClick={handleRefresh}
            disabled={loading}
            className="flex items-center gap-2 px-5 py-2.5 bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white rounded-lg shadow-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
            Refresh
          </button>

          <button
            onClick={() => window.close()}
            className="flex items-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg shadow-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
          >
            Close
          </button>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3 text-red-800">
          <AlertCircle size={20} className="mt-0.5 flex-shrink-0" />
          <div className="flex-1">
            <strong>Error:</strong> {error}
          </div>
        </div>
      )}

      {/* Protocol Banner */}
      <div className="bg-black text-white px-6 py-4 flex items-center gap-3 text-base font-bold uppercase tracking-wider rounded-t-xl shadow-md">
        <Network size={20} />
        Rapid Spanning Tree Protocol (RSTP) Status
      </div>

      {/* Main Content */}
      <div className="bg-white rounded-b-xl shadow border border-gray-200 overflow-hidden">
        <div className="p-8 space-y-12">

          {/* Global Info */}
          <section>
            <h3 className="text-xl font-semibold text-gray-800 mb-5 border-b pb-2">Global RSTP Information</h3>

            {loading && !error ? (
              <div className="flex items-center gap-3 text-gray-600">
                <Loader2 className="animate-spin" size={20} /> Loading global information...
              </div>
            ) : (
              <table className="w-full max-w-2xl text-sm border border-gray-200 rounded-lg overflow-hidden shadow-sm">
                <tbody className="divide-y divide-gray-100">
                  {globalRstpInfo.map((item, i) => (
                    <tr key={i} className={i % 2 ? "bg-gray-50" : "bg-white"}>
                      <td className="px-6 py-4 font-medium text-gray-700 w-1/2">{item.label}</td>
                      <td className="px-6 py-4">
                        <div className="inline-block bg-gray-100 border border-gray-300 px-4 py-2 rounded font-mono text-sm min-w-[220px] text-center shadow-inner">
                          {item.value}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          {/* Ports Table */}
          <section>
            <h3 className="text-xl font-semibold text-gray-800 mb-5 border-b pb-2">Per-Port RSTP Status</h3>

            {loading && !error ? (
              <div className="flex items-center gap-3 text-gray-600">
                <Loader2 className="animate-spin" size={20} /> Loading port status...
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border border-gray-200 rounded-lg shadow-sm">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="px-6 py-4 text-left font-semibold text-gray-700 border-r border-gray-200">Port</th>
                      {attributes.map(attr => (
                        <th key={attr.key} className="px-6 py-4 text-center font-semibold text-gray-700 border-r border-gray-200 last:border-r-0">
                          {attr.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {ports.map((port, idx) => (
                      <tr key={port.id} className={`${idx % 2 === 0 ? "bg-white" : "bg-gray-50"} hover:bg-gray-50 transition-colors`}>
                        <td className="px-6 py-4 font-medium text-gray-900 border-r border-gray-200">
                          Port {port.port}
                          {port.status === "Root" && (
                            <span className="ml-2 text-xs font-bold text-indigo-600">(Root)</span>
                          )}
                        </td>

                        {attributes.map(attr => (
                          <td key={attr.key} className="px-6 py-4 text-center border-r border-gray-200 last:border-r-0">
                            <div
                              className={`
                                inline-flex items-center justify-center px-4 py-1.5 min-w-[110px] text-xs font-medium rounded border shadow-sm
                                ${attr.key === "state" ? getStateStyle(port[attr.key]) :
                                  (attr.key === "topologyCount" && port[attr.key] !== "0" && port[attr.key] !== "-") ?
                                    "bg-amber-100 border-amber-300 text-amber-800 font-semibold" :
                                    "bg-gray-100 border-gray-300 text-gray-700"
                                }
                              `}
                            >
                              {port[attr.key] ?? "-"}
                            </div>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

        </div>
      </div>
    </div>
  );
}