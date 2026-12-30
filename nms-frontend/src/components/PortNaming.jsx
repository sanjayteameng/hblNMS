
import React, { useRef, useState, useEffect } from "react";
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
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Reset fields when a different device/modal is opened
  useEffect(() => {
    if (showModal) {
      setPorts(createInitialPorts());
      setIsEditing(false);
    }
  }, [showModal, nodeData?.id, portCount]);

  const handleChange = (port, value) => {
    setPorts((prev) => ({
      ...prev,
      [port]: value,
    }));
  };

  const handleSave = () => {
    setIsSaving(true);

    console.log("Port Configuration:", {
      nodeId: nodeData?.id,
      ports,
    });

    setIsSaving(false);
    closeModal();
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
              {nodeData.name || "Device"} · {portCount} Ports
            </p>
          </div>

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
            disabled={isEditing || isSaving}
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
