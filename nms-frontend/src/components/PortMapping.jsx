
import React, { useState } from "react";

import { useMemo } from "react";

const PortMapping = ({
  portCount: portCountFromProps, // optional prop (may be undefined)
  nodes = [],
  initialMappings = [],
  onSave,
  onClose
}) => {
  // Read from URL: /port-mapping?node=...&portCount=4|8
  const params = new URLSearchParams(window.location.search);
  const portCountFromUrl = Number(params.get("portCount")) || 4;

  // Prefer prop if provided, otherwise URL, otherwise 4
  const portCount = portCountFromProps ?? portCountFromUrl;

  const [mappings, setMappings] = useState(() =>
    Array.from({ length: portCount }, (_, index) => ({
      nodeId: initialMappings[index]?.nodeId || "",
      portId: initialMappings[index]?.portId || ""
    }))
  );
  
  const getNode = (nodeId) =>
    nodes.find(node => String(node.id) === String(nodeId));

  const handleNodeChange = (index, nodeId) => {
    setMappings(prev =>
      prev.map((item, i) =>
        i === index ? { nodeId, portId: "" } : item
      )
    );
  };

  const handlePortChange = (index, portId) => {
    setMappings(prev =>
      prev.map((item, i) =>
        i === index ? { ...item, portId } : item
      )
    );
  };

  const handleSave = () => {
    const result = mappings.map((mapping, index) => {
      const node = getNode(mapping.nodeId);

      const port = node?.ports?.find(p =>
        String(typeof p === "object" ? p.id : p) ===
        String(mapping.portId)
      );

      return {
        localPort: `PORT ${index + 1}`,
        nodeId: mapping.nodeId,
        nodeName: node?.name || null,
        portId: mapping.portId,
        portName: port
          ? typeof port === "object" ? port.name : port
          : null
      };
    });

    onSave?.(result);
  };

  const mappedCount = mappings.filter(
    m => m.nodeId && m.portId
  ).length;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center  p-4">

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
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Configure node-to-port connections
              </p>
            </div>
          </div>

          {/* <button
            onClick={onClose}
            className="rounded-md p-1 text-xl leading-none text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            ×
          </button> */}
        </div>

        {/* Body */}
        <div className="px-4 py-4">

         <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">

  {mappings.map((mapping, index) => {
    const selectedNode = getNode(mapping.nodeId);
    const availablePorts = selectedNode?.ports || [];

    const selectedPort = availablePorts.find(p =>
      String(typeof p === "object" ? p.id : p) ===
      String(mapping.portId)
    );

    const portName = selectedPort
      ? typeof selectedPort === "object"
        ? selectedPort.name
        : selectedPort
      : "";

    const isMapped = Boolean(mapping.nodeId && mapping.portId);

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

        <div className="mb-3">
          <label className="mb-1 block text-[9px] font-semibold tracking-wide text-slate-500">
            SELECT NODE
          </label>

          <select
            value={mapping.nodeId}
            onChange={e => handleNodeChange(index, e.target.value)}
            className="h-8 w-full min-w-0 rounded-md border border-slate-300 bg-white px-1.5 text-[10px] text-slate-700 outline-none focus:border-[#117F8D] focus:ring-2 focus:ring-[#117F8D]/10"
          >
            <option value="">Select node</option>

            {nodes.map(node => (
              <option key={node.id} value={node.id}>
                {node.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[9px] font-semibold tracking-wide text-slate-500">
            SELECT PORT
          </label>

          <select
            value={mapping.portId}
            disabled={!mapping.nodeId}
            onChange={e => handlePortChange(index, e.target.value)}
            className="h-8 w-full min-w-0 rounded-md border border-slate-300 bg-white px-1.5 text-[10px] text-slate-700 outline-none focus:border-[#117F8D] focus:ring-2 focus:ring-[#117F8D]/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
          >
            <option value="">Select port</option>

            {availablePorts.map(port => {
              const id = typeof port === "object" ? port.id : port;
              const name = typeof port === "object" ? port.name : port;

              return (
                <option key={id} value={id}>
                  {name}
                </option>
              );
            })}
          </select>
        </div>

        <div className="mt-3 flex min-h-[22px] items-center justify-center gap-1.5 border-t border-slate-200 pt-2">
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
              isMapped ? "bg-emerald-500" : "bg-slate-300"
            }`}
          />

          <span
            title={isMapped ? `${selectedNode?.name} / ${portName}` : "Not mapped"}
            className={`truncate text-[9px] font-medium ${
              isMapped ? "text-emerald-700" : "text-slate-400"
            }`}
          >
            {isMapped
              ? `${selectedNode?.name} / ${portName}`
              : "Not mapped"}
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
              onClick={onClose}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100"
            >
              Cancel
            </button>

            <button
              onClick={handleSave}
              className="rounded-md bg-[#117F8D] px-4 py-2 text-[11px] font-semibold text-white shadow-sm transition hover:bg-[#0d6874] active:scale-[0.98]"
            >
              Save Configuration
            </button>

          </div>
        </div>

      </div>
    </div>
  );
};

export default PortMapping;
