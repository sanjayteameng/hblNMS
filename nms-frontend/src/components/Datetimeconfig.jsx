import React, { useState, useEffect } from "react";
import axios from "axios";
import Draggable from "react-draggable";
import { API_BASE_URL } from "../config";
import { toast } from "react-toastify";

const Datetimeconfig = ({ showModal, closeModal, nodeData }) => {
  const [deviceTime, setDeviceTime] = useState("");
  const [manualTime, setManualTime] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    if (showModal && nodeData) {
      fetchDeviceTime();
    }
  }, [showModal, nodeData]);

  const fetchDeviceTime = async () => {
    if (!nodeData?.ip_address) return;

    setLoading(true);
    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/snmp/get-data`,
        {
          ip: nodeData.ip_address,
          community: nodeData.community,
          deviceType: nodeData.model,
          category: "station_info",
          oidKeys: ["Datetime"],
        },
        { withCredentials: true }
      );
    const rawDatetime = res?.data?.results?.Datetime;

console.log("Raw SNMP Datetime:", rawDatetime);

// 2. Parse it
const formattedDatetime = parseSnmpDatetime(rawDatetime);

console.log("Formatted Datetime:", formattedDatetime);


    setDeviceTime(formattedDatetime || "");
      //setStatusMsg("📥 Device time fetched");
    } catch (err) {
      toast.error("Failed to fetch device time");
    } finally {
      setLoading(false);
    }
  };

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

  const handleSetManual = async () => {
    if (!manualTime) {
      toast.error("Please select date and time");
      return;
    }

    setLoading(true);
    try {
      await axios.post(
        `${API_BASE_URL}/api/snmp/set`,
        {
          ip: nodeData.ip_address,
          community: nodeData.community,
          deviceType: nodeData.model,
          category: "station_info",
          operations: [
            { oidKey: "Datetime", value: manualTime, type: "datetime" },
          ],
        },
        { withCredentials: true }
      );

      setStatusMsg("✅ Device time updated");
      fetchDeviceTime();
    } catch (err) {
      toast.error("Failed to set device time");
      setStatusMsg("❌ Failed to update time");
    } finally {
      setLoading(false);
    }
  };

  if (!showModal) return null;

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 pointer-events-none">
      <Draggable handle=".modal-header">
        
        <div className="pointer-events-auto bg-white rounded-xl w-[560px] border shadow-lg overflow-hidden">

          {/* Header */}
          <div className="modal-header bg-[#117F8D] px-5 py-3 flex justify-between items-center cursor-move">
            <h2 className="text-lg font-semibold text-white">
              Device Time Configuration
            </h2>
            <button
              onClick={closeModal}
              className="text-white text-2xl rounded-full w-8 h-8"
            >
              ×
            </button>
          </div>

          {/* Body */}
          <div className="p-6 space-y-6 text-sm">

            {/* Device Time */}
            {deviceTime && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
                <div className="text-xs text-gray-500 uppercase mb-1">
                  Current Device Time
                </div>
                <div className="text-2xl font-mono">
                  {deviceTime}
                </div>
              </div>
            )}

            {/* Manual Time */}
            {/* <div className="bg-gray-50 rounded-lg p-5 border">
              <h3 className="font-semibold mb-4">Set Date and Time</h3>

              <div className="space-y-3">
                <input
                  type="date"
                  className="w-full border rounded-lg px-3 py-2"
                  onChange={(e) => {
                    const t = manualTime.split("T")[1] || "00:00:00";
                    setManualTime(`${e.target.value}T${t}`);
                  }}
                />

                <input
                  type="time"
                  step="1"
                  className="w-full border rounded-lg px-3 py-2"
                  onChange={(e) => {
                    const d =
                      manualTime.split("T")[0] ||
                      new Date().toISOString().split("T")[0];
                    setManualTime(`${d}T${e.target.value}`);
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2 mt-4">
                <button
                  onClick={fetchDeviceTime}
                  className="bg-green-600 hover:bg-green-700 text-white rounded-md py-2"
                >
                  REFRESH
                </button>

                <button
                  onClick={handleSetManual}
                  disabled={loading}
                  className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-md py-2"
                >
                  {loading ? "Applying..." : "SET TIME"}
                </button>
              </div>
            </div> */}
            <div className="grid grid-cols-1 gap-2 mt-4">
                <button
                  onClick={fetchDeviceTime}
                  className="bg-green-600 hover:bg-green-700 text-white rounded-md py-2"
                >
                  REFRESH
                </button>
                </div>

            {statusMsg && (
              <div className="text-center text-sm font-medium bg-gray-100 border rounded-lg py-2">
                {statusMsg}
              </div>
            )}
          </div>
        </div>
      </Draggable>
    </div>
  );
};

export default Datetimeconfig;
