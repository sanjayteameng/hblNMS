// import React from 'react';

// const ArpTable = () => {
//   return <div>ARP Table</div>;
// };

// export default ArpTable;

import React, { useState, useEffect, useRef } from "react";
import { RefreshCw, Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from '../../../../config';

const ArpTable = () => {
  const [searchParams] = useSearchParams();
  const nodeId = searchParams.get("node");

  const [arpEntries, setArpEntries] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(false);

  const isFetching = useRef(false);
  const pageSize = 25;

  const fetchNodeDetails = async (nodeId) => {
    const res = await fetch(`${API_BASE_URL}/api/hierarchical-data/${nodeId}`, {
      credentials: "include",
    });
    if (!res.ok) throw new Error("Failed to fetch node details");
    return res.json();
  };

  const pollArpTable = async (ip, community, deviceType, page = 1) => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ip,
          community,
          deviceType,
          category: "arp_table",
          oidKeys: ["ARP_Table_Data"],
          page,           // ← Send page number
          pageSize,       // ← Send page size
        }),
      });

      if (!res.ok) throw new Error("Failed to fetch ARP Table");

      const data = await res.json();
      const result = data.results?.ARP_Table_Data || [];
      const total = data.results?.total || result.length;

      const updatedEntries = result.map((entry, index) => ({
        sno: (page - 1) * pageSize + index + 1,
        type: entry.type || "",
        ttl: entry.ttl || "",
        macAddress: entry.mac || "",
        ipAddress: entry.ip || "",
      }));

      setArpEntries(updatedEntries);
      setCurrentPage(page);
      setTotalPages(Math.ceil(total / pageSize) || 1);
    } catch (err) {
      console.error("Failed to fetch ARP Table:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!nodeId || isFetching.current) return;

    const loadData = async () => {
      if (isFetching.current) return;
      isFetching.current = true;

      try {
        const node = await fetchNodeDetails(nodeId);
        await pollArpTable(node.ip_address, node.community, node.device_model, 1);
      } catch (err) {
        console.error(err);
      } finally {
        isFetching.current = false;
      }
    };

    loadData();
    const interval = setInterval(() => {
      if (!isLoading) {
        loadData();
      }
    }, 20000); // Poll every 20 seconds

    return () => clearInterval(interval);
  }, [nodeId]);

  const handleRefresh = async () => {
    if (!nodeId || isFetching.current) return;
    isFetching.current = true;

    try {
      const node = await fetchNodeDetails(nodeId);
      await pollArpTable(node.ip_address, node.community, node.device_model, 1);
    } catch (err) {
      console.error("Refresh failed:", err);
    } finally {
      isFetching.current = false;
    }
  };

  const goToNextPage = async () => {
    if (currentPage >= totalPages) return;
    const node = await fetchNodeDetails(nodeId);
    await pollArpTable(node.ip_address, node.community, node.device_model, currentPage + 1);
  };

  const goToPrevPage = async () => {
    if (currentPage <= 1) return;
    const node = await fetchNodeDetails(nodeId);
    await pollArpTable(node.ip_address, node.community, node.device_model, currentPage - 1);
  };

  return (
    <div className="w-full p-6 bg-gray-50 text-gray-800 shadow-md rounded-lg min-w-[1100px]">
      <style>{`
        ::-webkit-scrollbar { width: 8px; height: 8px; }
        ::-webkit-scrollbar-track { background: #edf2f7; border-radius: 4px; }
        ::-webkit-scrollbar-thumb { background: #cbd5e0; border-radius: 4px; }
      `}</style>

      <h2 className="text-2xl font-semibold mb-6">ARP Table Display</h2>

      <div className="bg-black text-white px-5 py-3 flex items-center justify-between text-sm font-bold uppercase tracking-wider rounded-t-lg">
        <div className="flex items-center gap-3">
          <RefreshCw size={18} />
          ARP TABLE DISPLAY
        </div>
        <div className="text-xs font-normal">
          Page {currentPage} of {totalPages}
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-b-lg overflow-hidden relative">
        {isLoading && (
          <div className="absolute inset-0 bg-white/70 flex items-center justify-center z-20">
            <div className="flex flex-col items-center">
              <Loader2 size={32} className="animate-spin text-blue-600 mb-2" />
              <p className="text-sm text-gray-600 font-medium">Fetching ARP Table...</p>
            </div>
          </div>
        )}

        <div className="overflow-x-auto max-h-[620px]">
          <table className="w-full text-sm">
            <thead className="bg-gray-100 sticky top-0 z-10">
              <tr>
                <th className="px-4 py-3 text-center border-r w-12">SNO</th>
                <th className="px-6 py-3 text-center border-r">TYPE</th>
                <th className="px-6 py-3 text-center border-r">TTL</th>
                <th className="px-8 py-3 text-center border-r">MAC ADDRESS</th>
                <th className="px-8 py-3 text-center">IP ADDRESS</th>
              </tr>
            </thead>
            <tbody>
              {arpEntries.length > 0 ? (
                arpEntries.map((entry) => (
                  <tr key={entry.sno} className="hover:bg-gray-50 border-b border-gray-100 last:border-b-0">
                    <td className="px-4 py-2.5 text-center border-r font-medium">{entry.sno}</td>
                    <td className="px-6 py-2.5 text-center border-r font-medium">
                      <span className={entry.type.toLowerCase() === "static" ? "text-blue-600" : entry.type.toLowerCase() === "dynamic" ? "text-emerald-600" : ""}>
                        {entry.type || "—"}
                      </span>
                    </td>
                    <td className="px-6 py-2.5 text-center border-r font-mono">{entry.ttl || "—"}</td>
                    <td className="px-8 py-2.5 text-center border-r font-mono text-sm">{entry.macAddress || "—"}</td>
                    <td className="px-8 py-2.5 text-center font-mono text-sm">{entry.ipAddress || "—"}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="text-center py-12 text-gray-500">
                    No ARP entries found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination Controls */}
      <div className="flex items-center justify-between mt-4 px-2">
        <button
          onClick={goToPrevPage}
          disabled={currentPage === 1 || isLoading}
          className="inline-flex items-center px-4 py-2 rounded-md text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
        >
          <ChevronLeft size={18} className="mr-1" />
          Previous
        </button>

        <div className="text-sm text-gray-600">
          Showing {(currentPage - 1) * pageSize + 1} to {Math.min(currentPage * pageSize, arpEntries.length + (currentPage - 1) * pageSize)} entries
        </div>

        <button
          onClick={goToNextPage}
          disabled={currentPage === totalPages || isLoading}
          className="inline-flex items-center px-4 py-2 rounded-md text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
        >
          Next
          <ChevronRight size={18} className="ml-1" />
        </button>
      </div>

      {/* Action Buttons */}
      <div className="mt-6 flex justify-end gap-4">
        <button
          onClick={handleRefresh}
          disabled={isLoading}
          className="inline-flex items-center px-6 py-2 rounded-md text-sm font-medium text-white bg-green-600 hover:bg-green-700 disabled:bg-green-400 disabled:cursor-not-allowed transition"
        >
          {isLoading ? (
            <Loader2 size={16} className="mr-2 animate-spin" />
          ) : (
            <RefreshCw size={16} className="mr-2" />
          )}
          {isLoading ? "Refreshing..." : "Refresh"}
        </button>

        <button
          onClick={() => window.close()}
          className="px-6 py-2 rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 transition"
        >
          Close
        </button>
      </div>
    </div>
  );
};

export default ArpTable;

// import React, { useState, useEffect, useRef } from "react";
// import { RefreshCw } from "lucide-react";
// import { useSearchParams } from "react-router-dom";
// import axios from "axios";
// import { API_BASE_URL } from '../../../../config';

// const ArpTable = () => {
//   const [searchParams] = useSearchParams();
//   const nodeId = searchParams.get("node");

//   const [arpEntries, setArpEntries] = useState(
//     Array.from({ length: 25 }, (_, i) => ({
//       sno: i + 1,
//       type: "",
//       ttl: "",
//       macAddress: "",
//       ipAddress: "",
//     }))
//   );

//   const isFetching = useRef(false);

//   const fetchNodeDetails = async (nodeId) => {
//     const res = await fetch(`${API_BASE_URL}/api/hierarchical-data/${nodeId}`, {
//       credentials: "include",
//     });
//     if (!res.ok) throw new Error("Failed to fetch node details");
//     return res.json();
//   };

//   const pollArpTable = async (ip, community, deviceType) => {
//     try {
//       const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
//         method: "POST",
//         credentials: "include",
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify({
//           ip,
//           community,
//           deviceType,
//           category: "arp_table",                    // ← Update as per your backend
//           oidKeys: ["ARP_Table_Data"],              // Single OID as requested
//         }),
//       });

//       if (!res.ok) throw new Error("Failed to fetch ARP Table");

//       const data = await res.json();
//       const result = data.results?.ARP_Table_Data || [];

//       // Map the received data (assuming array of objects)
//       const updatedEntries = Array.from({ length: 25 }, (_, i) => {
//         const entry = result[i] || {};
//         return {
//           sno: i + 1,
//           type: entry.type || "",
//           ttl: entry.ttl || "",
//           macAddress: entry.mac || "",
//           ipAddress: entry.ip || "",
//         };
//       });

//       setArpEntries(updatedEntries);
//     } catch (err) {
//       console.error("Failed to fetch ARP Table:", err);
//     }
//   };

//   useEffect(() => {
//     if (!nodeId || isFetching.current) return;

//     const loadData = async () => {
//       if (isFetching.current) return;
//       isFetching.current = true;

//       try {
//         const node = await fetchNodeDetails(nodeId);
//         await pollArpTable(node.ip_address, node.community, node.device_model);
//       } catch (err) {
//         console.error(err);
//       } finally {
//         isFetching.current = false;
//       }
//     };

//     loadData();
//     const interval = setInterval(loadData, 15000); // Poll every 15 seconds

//     return () => clearInterval(interval);
//   }, [nodeId]);

//   const handleRefresh = async () => {
//     if (!nodeId || isFetching.current) return;
//     isFetching.current = true;

//     try {
//       const node = await fetchNodeDetails(nodeId);
//       await pollArpTable(node.ip_address, node.community, node.device_model);
//     } catch (err) {
//       console.error("Refresh failed:", err);
//     } finally {
//       isFetching.current = false;
//     }
//   };

//   return (
//     <div className="w-full p-6 bg-gray-50 text-gray-800 shadow-md rounded-lg min-w-[1100px]">
//       <style>{`
//         ::-webkit-scrollbar { width: 8px; height: 8px; }
//         ::-webkit-scrollbar-track { background: #edf2f7; border-radius: 4px; }
//         ::-webkit-scrollbar-thumb { background: #cbd5e0; border-radius: 4px; }
//       `}</style>

//       <h2 className="text-2xl font-semibold mb-6">ARP Table Display</h2>

//       <div className="bg-black text-white px-5 py-3 flex items-center gap-3 text-sm font-bold uppercase tracking-wider rounded-t-lg">
//         <RefreshCw size={18} />
//         ARP TABLE DISPLAY
//       </div>

//       <div className="bg-white border border-gray-200 rounded-b-lg overflow-hidden">
//         <div className="overflow-x-auto max-h-[650px]">
//           <table className="w-full text-sm">
//             <thead className="bg-gray-100 sticky top-0 z-10">
//               <tr>
//                 <th className="px-4 py-3 text-center border-r w-12">SNO</th>
//                 <th className="px-6 py-3 text-center border-r">TYPE</th>
//                 <th className="px-6 py-3 text-center border-r">TTL</th>
//                 <th className="px-8 py-3 text-center border-r">MAC ADDRESS</th>
//                 <th className="px-8 py-3 text-center">IP ADDRESS</th>
//               </tr>
//             </thead>
//             <tbody>
//               {arpEntries.map((entry) => (
//                 <tr
//                   key={entry.sno}
//                   className="hover:bg-gray-50 border-b border-gray-100 last:border-b-0"
//                 >
//                   <td className="px-4 py-2.5 text-center border-r font-medium">
//                     {entry.sno}
//                   </td>
//                   <td className="px-6 py-2.5 text-center border-r font-medium">
//                     <span
//                       className={
//                         entry.type.toLowerCase() === "static"
//                           ? "text-blue-600"
//                           : entry.type.toLowerCase() === "dynamic"
//                           ? "text-emerald-600"
//                           : "text-gray-700"
//                       }
//                     >
//                       {entry.type || "—"}
//                     </span>
//                   </td>
//                   <td className="px-6 py-2.5 text-center border-r font-mono">
//                     {entry.ttl || "—"}
//                   </td>
//                   <td className="px-8 py-2.5 text-center border-r font-mono text-sm">
//                     {entry.macAddress || "—"}
//                   </td>
//                   <td className="px-8 py-2.5 text-center font-mono text-sm">
//                     {entry.ipAddress || "—"}
//                   </td>
//                 </tr>
//               ))}
//             </tbody>
//           </table>
//         </div>
//       </div>

//       {/* Action Buttons */}
//       <div className="mt-6 flex justify-end gap-4">
//         <button
//           onClick={handleRefresh}
//           disabled={isFetching.current}
//           className="inline-flex items-center px-6 py-2 rounded-md text-sm font-medium text-white bg-green-600 hover:bg-green-700 disabled:bg-green-400 transition"
//         >
//           <RefreshCw size={16} className="mr-2" />
//           Refresh
//         </button>

//         <button
//           onClick={() => window.close()}
//           className="px-6 py-2 rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 transition"
//         >
//           Close
//         </button>
//       </div>
//     </div>
//   );
// };

// export default ArpTable;