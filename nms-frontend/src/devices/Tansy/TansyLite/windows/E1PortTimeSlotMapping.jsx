import React, { useEffect, useRef, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { API_BASE_URL } from "../../../../config";

const STREAM_OPTIONS = Array.from({ length: 8 }, (_, i) => ({
  value: `Stream ${i + 1}`,
  label: `E1 Port${i + 1}`,
}));

function createEmptyRows() {
  return Array.from({ length: 32 }, (_, ts) => ({
    ts,
    mapping: "--",
  }));
}

const CARD_TYPE_MAP = {
  1: "Scada Eth",
  2: "4FXO-4FXS",
  3: "4 E&M",
  4: "4E&M QUAD",
  9: "V.35",
  10: "ETH",
  11: "FXO",
  12: "FXS",
  13: "E&M",
  14: "RS232",
  15: "No Card",
};

function formatSlotLabel(selectSlot) {
  if (selectSlot >= 1 && selectSlot <= 8) {
    return `E1_${selectSlot}`;
  }

  if (selectSlot >= 9 && selectSlot <= 16) {
    return `Slot${selectSlot - 8}`;
  }

  return "--";
}

function getCardTypeBySlotInfo(slotInfoValue) {
  const cardValue = Number(slotInfoValue);
  return CARD_TYPE_MAP[cardValue] || "N/A";
}

function formatMapping(selectSlot, destChannel, slotInfoCache) {
  const slotLabel = formatSlotLabel(selectSlot);
  const channelLabel = destChannel && destChannel !== "0" ? String(destChannel) : "--";

  if (selectSlot >= 1 && selectSlot <= 8) {
    return `${slotLabel} - N/A - ${channelLabel}`;
  }

  if (selectSlot >= 9 && selectSlot <= 16) {
    const slotNumber = selectSlot - 8;
    const cardType = getCardTypeBySlotInfo(slotInfoCache?.[`slot${slotNumber}_info`]);
    return `${slotLabel} - ${cardType} - ${channelLabel}`;
  }

  return `-- - -- - ${channelLabel}`;
}

const E1PortTimeSlotMapping = () => {
  const [searchParams] = useSearchParams();
  const nodeId = searchParams.get("node");

  const [selectedStream, setSelectedStream] = useState("Stream 1");
  const [nodeData, setNodeData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [notification, setNotification] = useState(null);
  const [rows, setRows] = useState(() => createEmptyRows());

  const isFetching = useRef(false);
  const notificationTimerRef = useRef(null);

  const showNotification = (message, type = "success") => {
    setNotification({ message, type });
    if (notificationTimerRef.current) {
      clearTimeout(notificationTimerRef.current);
    }
    notificationTimerRef.current = setTimeout(() => setNotification(null), 4000);
  };

  const fetchNodeDetails = async (id) => {
    const res = await fetch(`${API_BASE_URL}/api/hierarchical-data/${id}`, {
      credentials: "include",
    });

    if (!res.ok) {
      throw new Error("Failed to fetch node details");
    }

    return res.json();
  };

  const postSnmp = async (payload) => {
    const res = await fetch(`${API_BASE_URL}/api/snmp/set`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      throw new Error("SNMP request failed");
    }

    return res.json().catch(() => ({}));
  };

  const pollTimeSlotData = async (node) => {
      if (!node?.ip_address || !node?.community || !node?.device_model) {
        throw new Error("Invalid node data");
      }

    setIsLoading(true);

    try {
      const streamValue = Number(selectedStream.replace("Stream ", ""));
      if (!Number.isInteger(streamValue) || streamValue < 1 || streamValue > 8) {
        throw new Error("Please select a valid stream");
      }

      await postSnmp({
        ip: node.ip_address,
        community: node.community,
        deviceType: node.device_model,
        category: "timeslot_mapping",
        operations: [
          {
            oidKey: "select_stream",
            value: streamValue,
            type: "integer",
          },
        ],
      });

      const slotInfoRes = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ip: node.ip_address,
          community: node.community,
          deviceType: node.device_model,
          category: "timeslot_mapping",
          oidKeys: [
            "slot1_info",
            "slot2_info",
            "slot3_info",
            "slot4_info",
            "slot5_info",
            "slot6_info",
            "slot7_info",
            "slot8_info",
          ],
        }),
      });

      if (!slotInfoRes.ok) {
        throw new Error("Failed to fetch slot information");
      }

      const slotInfoData = await slotInfoRes.json();
      const slotInfoCache = slotInfoData.results || {};

      const loadedRows = [];

      for (let ts = 0; ts < 32; ts++) {
        await postSnmp({
          ip: node.ip_address,
          community: node.community,
          deviceType: node.device_model,
          category: "timeslot_mapping",
          operations: [
            {
              oidKey: "time_slot",
              value: ts,
              type: "integer",
            },
          ],
        });

        const getRes = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ip: node.ip_address,
            community: node.community,
            deviceType: node.device_model,
            category: "timeslot_mapping",
            oidKeys: ["select_slot", "dest_channel"],
          }),
        });

        if (!getRes.ok) {
          throw new Error("Failed to fetch time slot mapping");
        }

        const data = await getRes.json();
        const result = data.results || {};
        const selectSlot = Number(result.select_slot);
        const destChannel = result.dest_channel ? String(result.dest_channel) : "--";

        loadedRows.push({
          ts,
          mapping: formatMapping(selectSlot, destChannel, slotInfoCache),
        });
      }

      setRows(loadedRows);
    } finally {
      setIsLoading(false);
    }
  };

  const loadData = async () => {
    if (!nodeId || isFetching.current) return;

    isFetching.current = true;
    try {
      const node = await fetchNodeDetails(nodeId);
      setNodeData(node);
      await pollTimeSlotData(node);
    } catch (err) {
      console.error(err);
      showNotification(err?.message || "Failed to load time slot mapping", "error");
    } finally {
      isFetching.current = false;
    }
  };

  useEffect(() => {
    if (!nodeId) return;

    loadData();

    return () => {
      if (notificationTimerRef.current) {
        clearTimeout(notificationTimerRef.current);
      }
    };
  }, [nodeId, selectedStream]);

  const handleRefresh = async () => {
    if (isFetching.current) return;
    await loadData();
  };

  const groupedRows = [
    rows.slice(0, 8),
    rows.slice(8, 16),
    rows.slice(16, 24),
    rows.slice(24, 32),
  ];

  const loadingRow = (
    <tr>
      <td colSpan="8" className="bg-white px-4 py-10 text-center">
        <div className="flex flex-col items-center justify-center gap-3 text-slate-600">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-teal-700" />
          <div className="text-sm font-medium">Loading time slot mapping...</div>
          <div className="text-xs text-slate-500">Fetching stream and slot details from device</div>
        </div>
      </td>
    </tr>
  );

  return (
    <div className="w-full p-6 bg-gray-50 text-gray-800 shadow-md rounded-lg min-w-[1100px]">
      <style>{`
        ::-webkit-scrollbar { width: 8px; height: 8px; }
        ::-webkit-scrollbar-track { background: #edf2f7; border-radius: 4px; }
        ::-webkit-scrollbar-thumb { background: #cbd5e0; border-radius: 4px; }
      `}</style>

      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-semibold">E1 Port Time Slot Mapping Status</h2>

        <div className="flex items-center gap-4">
          <button
            onClick={handleRefresh}
            disabled={isLoading}
            className="p-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 transition"
          >
            <RefreshCw size={20} className={isLoading ? "animate-spin" : ""} />
          </button>

          <button
            onClick={() => window.close()}
            className="p-2 bg-red-600 text-white rounded hover:bg-red-700 transition"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {notification && (
        <div
          className={`mb-4 p-3 rounded-md ${notification.type === "error" ? "bg-red-100 text-red-800" : "bg-green-100 text-green-800"}`}
        >
          {notification.message}
        </div>
      )}

      <div className="flex justify-between text-sm mb-4 text-gray-600 bg-white p-3 rounded-lg shadow-sm">
        <p>
          <span className="font-medium">Source Station:</span> {nodeData?.name || `Node ${nodeId}`}
        </p>
        <p>
          <span className="font-medium">IP:</span> {nodeData?.ip_address || "N/A"}
        </p>
        <p>
          <span className="font-medium">Last Updated:</span> {new Date().toLocaleString()}
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50 px-4 py-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">
              E1 Time Slot Mapping
            </div>
            <div className="mt-1 text-sm text-slate-600">
              View-only mapping status for the selected stream
            </div>
          </div>

          <div className="flex items-center gap-3">
            <label className="text-xs font-medium text-slate-700">Source Stream</label>
            <select
              value={selectedStream}
              onChange={(e) => setSelectedStream(e.target.value)}
              className="h-10 min-w-[180px] cursor-pointer rounded-lg border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
            >
              {STREAM_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[650px]">
          <table className="w-full border-collapse text-sm">
            <thead className="sticky top-0 z-10 bg-teal-800 text-white">
              <tr>
                <th className="px-4 py-3 text-center border-r border-teal-700 font-semibold bg-teal-800">TS 0-7</th>
                <th className="px-3 py-3 text-center border-r border-teal-700 font-semibold">ST/SL - CARD - TS/PR</th>

                <th className="px-4 py-3 text-center border-r border-teal-700 font-semibold bg-teal-800">TS 8-15</th>
                <th className="px-3 py-3 text-center border-r border-teal-700 font-semibold">ST/SL - CARD - TS/PR</th>

                <th className="px-4 py-3 text-center border-r border-teal-700 font-semibold bg-teal-800">TS 16-23</th>
                <th className="px-3 py-3 text-center border-r border-teal-700 font-semibold">ST/SL - CARD - TS/PR</th>

                <th className="px-4 py-3 text-center border-r border-teal-700 font-semibold bg-teal-800">TS 24-31</th>
                <th className="px-3 py-3 text-center font-semibold">ST/SL - CARD - TS/PR</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                loadingRow
              ) : (
                groupedRows[0].map((_, idx) => (
                <tr
                  key={idx}
                  className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}
                >
                  <td className="px-2 py-1.5 text-center font-medium border-r border-slate-200 bg-teal-800">
                    <div className="flex h-[34px] items-center justify-center bg-teal-800 px-2 text-white shadow-sm">
                      {groupedRows[0][idx]?.ts ?? "--"}
                    </div>
                  </td>
                  <td className="px-2 py-1.5 text-center border-r border-slate-200">
                    <div className="flex h-[34px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-2 text-[12px] font-medium text-slate-800">
                      {groupedRows[0][idx]?.mapping ?? "--"}
                    </div>
                  </td>

                  <td className="px-2 py-1.5 text-center font-medium border-r border-slate-200 bg-teal-800">
                    <div className="flex h-[34px] items-center justify-center bg-teal-800 px-2 text-white shadow-sm">
                      {groupedRows[1][idx]?.ts ?? "--"}
                    </div>
                  </td>
                  <td className="px-2 py-1.5 text-center border-r border-slate-200">
                    <div className="flex h-[34px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-2 text-[12px] font-medium text-slate-800">
                      {groupedRows[1][idx]?.mapping ?? "--"}
                    </div>
                  </td>

                  <td className="px-2 py-1.5 text-center font-medium border-r border-slate-200 bg-teal-800">
                    <div className="flex h-[34px] items-center justify-center bg-teal-800 px-2 text-white shadow-sm">
                      {groupedRows[2][idx]?.ts ?? "--"}
                    </div>
                  </td>
                  <td className="px-2 py-1.5 text-center border-r border-slate-200">
                    <div className="flex h-[34px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-2 text-[12px] font-medium text-slate-800">
                      {groupedRows[2][idx]?.mapping ?? "--"}
                    </div>
                  </td>

                  <td className="px-2 py-1.5 text-center font-medium border-r border-slate-200 bg-teal-800">
                    <div className="flex h-[34px] items-center justify-center bg-teal-800 px-2 text-white shadow-sm">
                      {groupedRows[3][idx]?.ts ?? "--"}
                    </div>
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    <div className="flex h-[34px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-2 text-[12px] font-medium text-slate-800">
                      {groupedRows[3][idx]?.mapping ?? "--"}
                    </div>
                  </td>
                </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default E1PortTimeSlotMapping;
