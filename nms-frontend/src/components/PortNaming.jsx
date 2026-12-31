import React, { useRef, useState, useEffect } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { API_BASE_URL } from '../config';
import Draggable from "react-draggable";
import { X, Pencil, Loader2 } from "lucide-react";

const PortNaming = ({
  showModal,
  closeModal,
  nodeData,
  portCount = 4,
}) => {
  const modalRef = useRef(null);

  const createInitialPorts = () =>
    Object.fromEntries(
      Array.from(
        { length: portCount },
        (_, index) => [`port${index + 1}`, ""]
      )
    );

  const [ports, setPorts] = useState(createInitialPorts);
  const [isLoading, setIsLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [hasExistingNames, setHasExistingNames] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

useEffect(() => {
  if (!showModal || !nodeData?.id) return;

  const loadPortNames = async () => {
    setIsLoading(true);

    try {
      const res = await axios.get(
        `${API_BASE_URL}/api/hierarchical-data/${nodeData.id}`,
        { withCredentials: true }
      );

      const data = res.data;

      const loaded = {};

      for (let i = 1; i <= portCount; i++) {
        loaded[`port${i}`] = data[`input_name${i}`] || "";
      }

      setPorts(loaded);

      // Check whether any port name already exists
      const hasNames = Object.values(loaded).some(
        (name) => name.trim() !== ""
      );

      setHasExistingNames(hasNames);

      // If names exist, lock fields.
      // Otherwise, keep fields editable.
      setIsEditing(!hasNames);

    } catch (err) {
      console.error("Failed to load port names:", err);
      toast.error("Failed to load port names");

      // If loading fails, allow initial configuration
      setPorts(createInitialPorts());
      setHasExistingNames(false);
      setIsEditing(true);

    } finally {
      setIsLoading(false);
    }
  };

  loadPortNames();

}, [showModal, nodeData?.id, portCount]);

  const handleChange = (port, value) => {
    setPorts((prev) => ({
      ...prev,
      [port]: value,
    }));
  };

 const handleSave = async () => {
  if (!nodeData?.id) {
    toast.error("Invalid node");
    return;
  }

  setIsSaving(true);
  try {
    const payload = {
      input_name1: ports.port1?.trim() || null,
      input_name2: ports.port2?.trim() || null,
      input_name3: ports.port3?.trim() || null,
      input_name4: ports.port4?.trim() || null,
      input_name5: portCount >= 5 ? (ports.port5?.trim() || null) : null,
      input_name6: portCount >= 6 ? (ports.port6?.trim() || null) : null,
      input_name7: portCount >= 7 ? (ports.port7?.trim() || null) : null,
      input_name8: portCount >= 8 ? (ports.port8?.trim() || null) : null,
    };

    await axios.patch(
      `${API_BASE_URL}/api/hierarchical-data/${nodeData.id}/port-names`,
      payload,
      { withCredentials: true }
    );

    toast.success("Port names saved successfully");
    setHasExistingNames(
  Object.values(ports).some(
    (name) => name.trim() !== ""
  )
);

// Lock fields after saving
setIsEditing(false);
  } catch (err) {
    console.error("Failed to save port names:", err);
    const msg =
      err.response?.data?.error ||
      err.response?.data?.message ||
      "Failed to save port names";
    toast.error(msg);
  } finally {
    setIsSaving(false);
  }
};
  if (!showModal || !nodeData) return null;

  return (
    <Draggable
      handle=".port-modal-header"
      cancel=".port-modal-body, .no-drag"
      bounds="body"
      nodeRef={modalRef}
    >
      <div
        ref={modalRef}
        className="fixed bg-white shadow-xl
        w-full max-w-[300px] border border-gray-200
        rounded-md z-[1000] overflow-hidden"
        style={{
          left: "50%",
          top: "100px",
          transform: "translateX(-50%)",
        }}
      >

        {/* Header */}
        <div
          className="port-modal-header flex justify-between
          items-center bg-[#117F8D] px-3 py-2
          cursor-move"
        >
          <div>
            <h2 className="text-[14px] font-semibold text-white">
              Port Naming Configuration
            </h2>

 <p className="text-[10px] text-white/80 mt-0.5">
  {nodeData.ip_address || "—"} · {nodeData.name || "Device"} · {portCount} Ports
</p>     </div>

          <button
            onClick={closeModal}
            className="no-drag p-1.5 rounded-sm
            bg-red-600 hover:bg-red-700 transition"
            title="Close"
            type="button"
          >
            <X size={14} className="text-white" />
          </button>
        </div>

        {/* Port Fields */}
       
{/* Port Fields */}
<div className="port-modal-body px-3 py-2">

  <div className="space-y-1.5">

    {Array.from(
      { length: portCount },
      (_, index) => index + 1
    ).map((num) => {
      const key = `port${num}`;

      return (
        <div
          key={key}
          className="flex items-center gap-2
          px-2 py-1 bg-gray-50
          border border-gray-200 rounded"
        >
          <label
            className="w-[58px] shrink-0
            text-[11px] font-semibold text-gray-600"
          >
            Port {num}
          </label>

          <input
            type="text"
            value={ports[key] || ""}
            readOnly={!isEditing}
            onChange={(e) =>
              handleChange(key, e.target.value)
            }
            placeholder="Enter port name"
            className={`flex-1 min-w-0 px-2 py-1
            text-[11px] rounded border outline-none
            transition ${
              isEditing
                ? "bg-white border-[#117F8D] focus:ring-1 focus:ring-[#117F8D]/20"
                : "bg-gray-100 border-gray-200 text-gray-600 cursor-default"
            }`}
          />
        </div>
      );
    })}

  </div>
</div>


        {/* Footer */}
        <div
          className="flex justify-end items-center gap-2
          px-3 py-2.5 bg-gray-50 border-t border-gray-200"
        >

          {/* Edit */}
          <button
            onClick={() => setIsEditing(true)}
              disabled={!hasExistingNames || isEditing || isSaving}
            className="flex items-center gap-1.5
            px-3 py-1.5 text-[11px] font-semibold
            text-[#117F8D] border border-[#117F8D]
            rounded-sm hover:bg-teal-50
            disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Pencil size={12} />
            Edit
          </button>

          {/* Cancel */}
          <button
            onClick={closeModal}
            disabled={isSaving}
            className="px-3 py-1.5 text-[11px]
            font-semibold text-white bg-red-600
            rounded-sm hover:bg-red-700
            disabled:opacity-50"
          >
            Cancel
          </button>

          {/* Save */}
          <button
            onClick={handleSave}
            disabled={!isEditing || isSaving}
            className="px-3 py-1.5 text-[11px]
            font-semibold text-white bg-blue-600
            rounded-sm hover:bg-blue-700
            disabled:opacity-50 flex items-center gap-1"
          >
            {isSaving && (
              <Loader2 size={12} className="animate-spin" />
            )}
            Save
          </button>

        </div>
      </div>
    </Draggable>
  );
};

export default PortNaming;

