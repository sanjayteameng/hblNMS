import React from 'react';
import { FaProjectDiagram, FaBell, FaFileAlt } from 'react-icons/fa';

const Sidebar = ({ onToggleTreeView, onToggleBottomPanel }) => {
  return (
    <div className="w-10 bg-gray-700 text-white flex flex-col items-center py-2">
      <button
        className="mb-4 p-1 hover:bg-red-500 rounded cursor-pointer"
        onClick={onToggleTreeView}
        title="Treeview"
      >
        <FaProjectDiagram size={16} />
      </button>
      <button
        className="mb-4 p-1 hover:bg-red-500 rounded cursor-pointer"
        onClick={onToggleBottomPanel} // Toggle Bottom Panel
        title="Alarm Panel"
      >
        <FaBell size={16} />
      </button>
      {/* <button className="p-1 hover:bg-gray-600 rounded" title="Files">
        <FaFileAlt size={16} />
      </button> */}
    </div>
  );
};

export default Sidebar;
