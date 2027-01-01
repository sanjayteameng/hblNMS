import React, { useState, useEffect } from "react";
import { API_BASE_URL } from '../config';
import { toast } from "react-toastify";
import { RefreshCw } from "lucide-react";

const PortMapping = ({
  currentNodeId: currentNodeIdProp,
  portCount: portCountFromProps,
  onSave,
  onClose,
}) => {
  const params = new URLSearchParams(window.location.search);
  const nodeIdFromUrl = params.get("node") || params.get("nodeId");
  const portCountFromUrl = Number(params.get("portCount")) || 4;

  // Popup: URL wins; modal: prop wins
  const currentNodeId =
    currentNodeIdProp != null && currentNodeIdProp !== ""
      ? String(currentNodeIdProp)
      : nodeIdFromUrl
        ? String(nodeIdFromUrl)
        : null;

  const portCount = portCountFromProps ?? portCountFromUrl;
  const apiBase = API_BASE_URL; // same as MainPanel

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [currentNode, setCurrentNode] = useState(null);
  const [remoteNodes, setRemoteNodes] = useState([]);
  const [mappings, setMappings] = useState(() =>
    Array.from({ length: portCount }, () => ({ nodeId: "", portId: "" }))
  );

  const [forceSave, setForceSave] = useState(false);
const [conflictMsg, setConflictMsg] = useState(null);

  useEffect(() => {
    console.log("PortMapping currentNodeId =", currentNodeId); // debug

    if (!currentNodeId) {
      setError("No node selected");
      setLoading(false);
      return;
    }

    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      setForceSave(false);
setConflictMsg(null);
      try {
        const url = `${apiBase}/api/hierarchical-data/${currentNodeId}/port-mapping`;
        console.log("Fetching", url);

        const res = await fetch(url, {
          method: "GET",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || `Failed to load (${res.status})`);
        }

        const data = await res.json();
        console.log("port-mapping response", data); // debug – check remoteNodes

        if (cancelled) return;

        setCurrentNode(data.currentNode);
        setRemoteNodes(Array.isArray(data.remoteNodes) ? data.remoteNodes : []);

        const initial = Array.from({ length: portCount }, (_, i) => {
          const m = data.mappings?.[i];
          return {
            nodeId: m?.nodeId != null ? String(m.nodeId) : "",
            portId: m?.portId != null ? String(m.portId) : "",
          };
        });
        setMappings(initial);
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setError(err.message || "Failed to load port mapping");
          setRemoteNodes([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [currentNodeId, portCount, apiBase])

  const handleRefresh = async () => {
  setRefreshing(true);

  try {
    const res = await fetch(
      `${apiBase}/api/hierarchical-data/${currentNodeId}/port-mapping`,
      {
        method: "GET",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      }
    );

    if (!res.ok) {
      throw new Error("Failed to refresh port mapping");
    }

    const data = await res.json();

    setCurrentNode(data.currentNode);
    setRemoteNodes(Array.isArray(data.remoteNodes) ? data.remoteNodes : []);

    const initial = Array.from({ length: portCount }, (_, i) => {
      const m = data.mappings?.[i];

      return {
        nodeId: m?.nodeId != null ? String(m.nodeId) : "",
        portId: m?.portId != null ? String(m.portId) : "",
      };
    });

    setMappings(initial);
    setForceSave(false);
    setConflictMsg(null);
    setError(null);

    toast.success("Port mapping refreshed successfully");
  } catch (err) {
    toast.error(err.message || "Failed to refresh port mapping");
  } finally {
    setRefreshing(false);
  }
};
  // ---------- Helpers ----------
  const getNode = (nodeId) =>
    remoteNodes.find((n) => String(n.id) === String(nodeId));

  
  const handleNodeChange = (index, nodeId) => {
    setForceSave(false);
setConflictMsg(null);
    setMappings((prev) =>
      prev.map((item, i) =>
        i === index ? { nodeId, portId: "" } : item
      )
    );
  };

  const handlePortChange = (index, portId) => {
    setForceSave(false);
setConflictMsg(null);
    setMappings((prev) =>
      prev.map((item, i) =>
        i === index ? { ...item, portId } : item
      )
    );
  };

  // Build combination string: "5022-hsc-1"
  const getCombination = (mapping) => {
    if (!mapping.nodeId || !mapping.portId) return null;
    const node = getNode(mapping.nodeId);
    if (!node) return null;
    const port = node.ports?.find(
      (p) => String(p.id) === String(mapping.portId)
    );
    if (!port) return null;
    return `${node.name}-${port.name}`;
  };

  // ---------- Save ----------
const handleSave = async () => {
  if (!currentNodeId) return;

  // Check whether a node is selected but its port is not selected
  const incompleteMapping = mappings.some(
    (m) => m.nodeId && !m.portId
  );

  if (incompleteMapping) {
    toast.warning("Please select a port");
    return;
  }

    setSaving(true);
    setError(null);

    try {
      // Build output_name1 ... output_name8
      const body = {
        output_name1: null,
        output_name2: null,
        output_name3: null,
        output_name4: null,
        output_name5: null,
        output_name6: null,
        output_name7: null,
        output_name8: null,
        force: forceSave,
      };

      mappings.forEach((m, index) => {
        const key = `output_name${index + 1}`;
        body[key] = getCombination(m); // null if incomplete
      });

      const res = await fetch(
        `${apiBase}/api/hierarchical-data/${currentNodeId}/port-mapping`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );

    if (res.status === 409) {
  const data = await res.json().catch(() => ({}));
  setConflictMsg(
    data.message ||
      "This port is already mapped on another node. Click Save again to force map."
  );
  setForceSave(true);
  setSaving(false);
  return;
}

if (!res.ok) {
  const data = await res.json().catch(() => ({}));
  throw new Error(data.error || `Save failed (${res.status})`);
}

// on success:
setForceSave(false);
setConflictMsg(null);

      const result = await res.json();
      toast.success("Configuration saved successfully");

      // Optional: still call parent onSave with a nice array
      const summary = mappings.map((m, index) => {
        const node = getNode(m.nodeId);
        const port = node?.ports?.find(
          (p) => String(p.id) === String(m.portId)
        );
        return {
          localPort: `PORT ${index + 1}`,
          nodeId: m.nodeId,
          nodeName: node?.name || null,
          portId: m.portId,
          portName: port?.name || null,
          combination: getCombination(m),
        };
      });

      onSave?.(summary, result.node);
      // Parent can close the modal in onSave or you can call onClose() here
    } catch (err) {
      setError(err.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const mappedCount = mappings.filter((m) => m.nodeId && m.portId).length;

  // ---------- Render ----------
  if (loading) {
    return (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/30">
        <div className="rounded-xl bg-white px-8 py-6 shadow-lg text-sm text-slate-600">
          Loading port mapping…
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 ">
      <div className="w-full max-w-[1080px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_8px_30px_rgba(15,23,42,0.12)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#117F8D]/10 text-[#117F8D]">
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.8"
                  d="M8 7h12m0 0-3-3m3 3-3 3M16 17H4m0 0 3 3m-3-3 3-3"
                />
              </svg>
            </div>
            <div>

              <h2 className="text-[15px] font-semibold text-slate-800">
                Port Mapping
                {currentNode?.name ? (
                  <span className="ml-2 font-normal text-slate-500">
                    – {currentNode.name}
                  </span>
                ) : null}
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Configure node-to-port connections
              </p>
            </div>
          </div>
 <button
  type="button"
  onClick={handleRefresh}
  disabled={refreshing}
  title="Refresh port mapping"
  className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-[#117F8D] disabled:opacity-50"
>
  <RefreshCw
    size={16}
    className={refreshing ? "animate-spin" : ""}
  />
</button>
        </div>

        {/* Error */}
        {error && (
          <div className="mx-4 mt-3 rounded-md bg-red-50 px-3 py-2 text-[11px] text-red-700">
            {error}
          </div>
        )}
        {conflictMsg && (
  <div className="mx-4 mt-3 rounded-md bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
    {conflictMsg}
  </div>
)}

        {/* Body */}
        <div className="px-4 py-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {mappings.map((mapping, index) => {
             const selectedNode = getNode(mapping.nodeId);

// Ports already used by the same remote node on OTHER local ports
const usedPortIds = new Set(
  mappings
    .filter(
      (m, i) =>
        i !== index &&
        String(m.nodeId) === String(mapping.nodeId) &&
        m.portId
    )
    .map((m) => String(m.portId))
);

// Hide used ports; keep current selection visible if already set
const availablePorts = (selectedNode?.ports || []).filter(
  (p) =>
    !usedPortIds.has(String(p.id)) ||
    String(p.id) === String(mapping.portId)
);

const selectedPort = availablePorts.find(
  (p) => String(p.id) === String(mapping.portId)
);
              const portName = selectedPort?.name || "";
              const combination = getCombination(mapping);
              const isMapped = Boolean(combination);

              return (
                <div
                  key={index}
                  className="min-w-0 rounded-lg border border-slate-200 bg-white p-3 transition-all hover:border-[#117F8D]/50 hover:shadow-sm"
                >
                  <div className="mb-3 flex items-center justify-center gap-1.5">
                    <span className="rounded bg-[#117F8D]/10 px-1.5 py-0.5 text-[9px] font-bold text-[#117F8D]">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="text-[11px] font-semibold tracking-wide text-slate-700">
                      PORT {index + 1}
                    </span>
                  </div>

                  {/* Select Node – all other nodes */}
                  <div className="mb-3">
                    <label className="mb-1 block text-[9px] font-semibold tracking-wide text-slate-500">
                      SELECT NODE
                    </label>
                    <select
                      value={mapping.nodeId}
                      onChange={(e) =>
                        handleNodeChange(index, e.target.value)
                      }
                      className="h-8 w-full min-w-0 rounded-md border border-slate-300 bg-white px-1.5 text-[10px] text-slate-700 outline-none focus:border-[#117F8D] focus:ring-2 focus:ring-[#117F8D]/10"
                    >
                      <option value="">Select node</option>
                      {remoteNodes.map((node) => (
                        <option key={node.id} value={node.id}>
                          {node.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Select Port – ports of selected node */}
                  <div>
                    <label className="mb-1 block text-[9px] font-semibold tracking-wide text-slate-500">
                      SELECT PORT
                    </label>
                    <select
                      value={mapping.portId}
                      disabled={!mapping.nodeId}
                      onChange={(e) =>
                        handlePortChange(index, e.target.value)
                      }
                      className="h-8 w-full min-w-0 rounded-md border border-slate-300 bg-white px-1.5 text-[10px] text-slate-700 outline-none focus:border-[#117F8D] focus:ring-2 focus:ring-[#117F8D]/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                    >
                      <option value="">Select port</option>
                      {availablePorts.map((port) => (
                        <option key={port.id} value={port.id}>
                          {port.name}
                           {/* {port.occupiedBy
      ? ` (used by ${port.occupiedBy.nodeName} PORT ${port.occupiedBy.localPort})`
      : ""} */}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Status – shows combination e.g. 5022-hsc-1 */}
                  <div className="mt-3 flex min-h-[22px] items-center justify-center gap-1.5 border-t border-slate-200 pt-2">
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        isMapped ? "bg-emerald-500" : "bg-slate-300"
                      }`}
                    />
                    <span
                      title={
                        isMapped
                          ? combination
                          : "Not mapped"
                      }
                      className={`truncate text-[9px] font-medium ${
                        isMapped ? "text-emerald-700" : "text-slate-400"
                      }`}
                    >
                      {isMapped ? combination : "Not mapped"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-5 py-3">
          <span className="text-[10px] font-medium text-slate-500">
            <span className="font-semibold text-[#117F8D]">
              {mappedCount}/{portCount}
            </span>{" "}
            ports mapped
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.close()}
              disabled={saving}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="rounded-md bg-[#117F8D] px-4 py-2 text-[11px] font-semibold text-white shadow-sm transition hover:bg-[#0d6874] active:scale-[0.98] disabled:opacity-50"
            >
              {saving
  ? "Saving…"
  : forceSave
    ? "Force Save"
    : "Save Configuration"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PortMapping;