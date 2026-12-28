import React, { useState } from "react";
import { RefreshCw } from "lucide-react";

export default function Rstpstatus_5080() {
  const [ports, setPorts] = useState([
    { id: 1, port: "1", state: "", status: "", ingressCost: "", egressCost: "" },
    { id: 2, port: "2", state: "", status: "", ingressCost: "", egressCost: "" },
    { id: 3, port: "3", state: "", status: "", ingressCost: "", egressCost: "" },
    { id: 4, port: "4", state: "", status: "", ingressCost: "", egressCost: "" },
    { id: 5, port: "5", state: "", status: "", ingressCost: "", egressCost: "" },
    { id: 6, port: "6", state: "", status: "", ingressCost: "", egressCost: "" },
    { id: 7, port: "7", state: "", status: "", ingressCost: "", egressCost: "" },
    { id: 8, port: "8", state: "", status: "", ingressCost: "", egressCost: "" },
  ]);

  const rstpInfo = [
    { label: "RSTP State", key: "rstpState" },
    { label: "Topology Change Count", key: "topologyCount" },
    { label: "Bridge ID", key: "bridgeId" },
    { label: "Root Bridge ID", key: "rootBridgeId" },
    { label: "Root Bridge Priority", key: "rootBridgePriority" },
  ];

  return (
    <div className="min-h-screen bg-white p-6 font-[Arial] text-sm">
      <div className="w-[1200px] mx-auto border border-black bg-white shadow">  {/* ← Changed from 850px to 1200px */}
        
        {/* Header */}
        <div className="bg-black text-white px-4 py-2 flex items-center gap-2 tracking-wide text-xs uppercase">
          <RefreshCw className="w-4 h-4" />
          RSTP Status Monitor
        </div>

        {/* === GLOBAL RSTP 2 COLUMN TABLE === */}
        <div className="flex justify-center py-4">
          <table className="w-[50%] border border-black text-sm">
            <tbody>
              {rstpInfo.map((item) => (
                <tr key={item.key} className="border-b border-gray-700">
                  <td className="px-3 py-2 border-r border-gray-700 font-medium bg-gray-100 w-[55%]">
                    {item.label}
                  </td>
                  <td className="px-3 py-2 bg-white w-[45%] text-center">
                    <div className="bg-gray-100 border border-gray-400 py-1 text-xs select-none">
                      -
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* PORT TABLE */}
        <div className="overflow-x-auto p-4">
          <table className="w-full border border-black text-sm">
            <thead className="bg-gray-200 border-b border-black">
              <tr>
                <th className="px-3 py-2 font-semibold border-r border-black text-left">
                  Attribute
                </th>
                {ports.map((port) => (
                  <th
                    key={port.id}
                    className="px-3 py-2 font-semibold border-r border-black text-center"
                  >
                    Port {port.port}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {[
                { label: "State", key: "state" },
                { label: "Status", key: "status" },
                { label: "Ingress Cost", key: "ingressCost" },
                { label: "Egress Cost", key: "egressCost" },
              ].map((row) => (
                <tr key={row.key} className="border-b border-gray-900">
                  <td className="px-3 py-2 border-r border-gray-900 font-medium">
                    {row.label}
                  </td>
                  {ports.map((p) => (
                    <td
                      key={p.id}
                      className="px-3 py-2 border-r border-gray-900"
                    >
                      <div className="w-full bg-gray-100 border border-gray-400 px-2 py-1 text-center text-xs select-none">
                        {p[row.key] || "-"}
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="bg-gray-200 px-4 py-2 text-xs text-black flex justify-between border-t border-black">
          <span>Total Ports: {ports.length}</span>
          <span>RSTP Status: Active</span>
        </div>
        
      </div>
      
      {/* Action Buttons */}
      <div className="w-full  px-85 py-10 flex justify-end gap-4 bg-white">
        <button
          className="px-4 py-1 border border-black bg-green-200 text-black text-xs 
                     hover:bg-green-600 hover:text-white transition"
          onClick={() => window.location.reload()}
        >
          Refresh
        </button>

        <button
          className="px-5 py-1.2 border border-black bg-red-200 text-black text-xs 
                     hover:bg-red-600 hover:text-white transition"
          onClick={() => window.close()}
        >
          Close
        </button>
      </div>
    </div>
  );
}