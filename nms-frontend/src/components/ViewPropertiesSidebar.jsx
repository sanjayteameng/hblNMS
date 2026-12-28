import React, { useState } from 'react';

const ViewPropertiesSidebar = ({ selectedNode, isOpen, onClose }) => {
  const [sidebarWidth, setSidebarWidth] = useState(300); // Default width

  if (!isOpen) return null; // Hide sidebar when closed

  return (
<div
  className="top-0 right-0 h-full bg-gradient-to-b from-[#F9FAFB] to-[#EEF2F3] shadow-2xl transition-transform duration-300 absolute overflow-auto border-l border-gray-300"
  style={{ width: `${sidebarWidth}px` }}
>
  {/* Header */}
  <div className="flex justify-between items-center px-3 py-2 bg-[#003B44] shadow-md">
    <h2 className="font-semibold text-white text-sm tracking-wide">
      Node Properties
    </h2>
    <button
      onClick={onClose}
      className="bg-red-600 hover:bg-red-700 text-white font-bold rounded-full w-6 h-6 flex items-center justify-center text-xs shadow-sm transition-transform duration-200 hover:scale-110"
      title="Close"
    >
      ✕
    </button>
  </div>

  {/* Sidebar Content */}
  {selectedNode ? (
    <div className="p-4 space-y-3 text-sm">
      <div className="rounded-lg border border-gray-200 shadow-sm bg-white/80 p-3">
        <table className="w-full text-xs text-gray-800">
          <tbody>
            <tr className="border-b border-gray-200 hover:bg-gray-50">
              <td className="py-1.5 px-2 font-semibold text-gray-700">Name:</td>
              <td className="py-1.5 px-2">{selectedNode.name}</td>
            </tr>
            {/* <tr className="border-b border-gray-200 hover:bg-gray-50">
              <td className="py-1.5 px-2 font-semibold text-gray-700">ID:</td>
              <td className="py-1.5 px-2">{selectedNode.station_primary_id}</td>
            </tr> */}
            <tr className="border-b border-gray-200 hover:bg-gray-50">
              <td className="py-1.5 px-2 font-semibold text-gray-700">IP Address:</td>
              <td className="py-1.5 px-2 text-blue-700 font-medium">
                {selectedNode.ip_address || '—'}
              </td>
            </tr>
            {/* <tr className="border-b border-gray-200 hover:bg-gray-50">
              <td className="py-1.5 px-2 font-semibold text-gray-700">Secondary IP:</td>
              <td className="py-1.5 px-2 text-blue-700 font-medium">
                {selectedNode.secondary_ip || '—'}
              </td>
            </tr> */}
            <tr className="border-b border-gray-200 hover:bg-gray-50">
              <td className="py-1.5 px-2 font-semibold text-gray-700">Community:</td>
              <td className="py-1.5 px-2">{selectedNode.community}</td>
            </tr>
            <tr className="border-b border-gray-200 hover:bg-gray-50">
              <td className="py-1.5 px-2 font-semibold text-gray-700">Type:</td>
              <td className="py-1.5 px-2">
                {selectedNode.type}
                {/* <span className="text-gray-500">{selectedNode.type}</span>  */}
              </td>
            </tr>
            <tr className="border-b border-gray-200 hover:bg-gray-50">
              <td className="py-1.5 px-2 font-semibold text-gray-700">Model:</td>
              <td className="py-1.5 px-2">
                {selectedNode.model}
                {/* <span className="text-gray-500">{selectedNode.model}</span> */}
              </td>
            </tr>
            <tr className="hover:bg-gray-50">
              <td className="py-1.5 px-2 font-semibold text-gray-700">Division Name:</td>
              <td className="py-1.5 px-2">{selectedNode.division_name}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  ) : (
    <p className="p-4 text-gray-500 text-sm italic">
      Select a node to view properties
    </p>
  )}

  {/* Resizer */}
  <div
    className="absolute left-0 top-0 h-full w-2 bg-gray-300 hover:bg-gray-400 cursor-ew-resize transition-colors duration-150"
    onMouseDown={(e) => {
      e.preventDefault();
      const startX = e.clientX;
      const startWidth = sidebarWidth;

      const onMouseMove = (event) => {
        const newWidth = Math.max(200, startWidth - (event.clientX - startX));
        setSidebarWidth(newWidth);
      };

      const onMouseUp = () => {
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
      };

      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
    }}
  />
</div>

  );
};

export default ViewPropertiesSidebar;
