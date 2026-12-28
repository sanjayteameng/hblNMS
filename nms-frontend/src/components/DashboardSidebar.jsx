import React, { memo } from 'react';
import {  FaUser,  FaUserFriends,  FaUserCog,  FaBell,  FaChartLine,} from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';

const DashboardSidebar = memo(() => {
    const navigate = useNavigate();

  return (
   <div className="w-10 bg-gray-700 text-white flex flex-col items-center py-2 relative ">
      {/* Admin Panel */}
      <Tooltip text="Admin Panel">
        <button className="mb-0 p-1 hover:bg-red-500 rounded cursor-pointer" onClick={() => navigate('/admin-panel')}>
          <FaUser size={16} />
        </button>
      </Tooltip>

      {/* User Activity Log*/}
      <Tooltip text="User Activity Log">
        <button 
        className="mb-0 p-1 hover:bg-red-500 rounded cursor-pointer"  onClick={() => navigate('/user-activity-log')}>
          <FaChartLine size={16} />
        </button>
      </Tooltip>

      {/* Archive Alarms */}
      <Tooltip text="Archive Alarms ">
        <button 
        className="mb-0 p-1 hover:bg-red-500 rounded cursor-pointer" onClick={() => navigate('/archive-alarms')}>
          <FaBell size={16} />
        </button>
      </Tooltip>



    </div>
  );
});


// Tooltip Component
const Tooltip = ({ text, children }) => {
  return (
    <div className="group relative mb-4 flex items-center">
      {children}
      <span className="absolute left-10 top-1/2 -translate-y-1/2 scale-0 transition-transform group-hover:scale-100 bg-black text-white text-xs py-1 px-2 rounded-md shadow-md whitespace-nowrap z-10">
        {text}
      </span>
    </div>
  );
};

export default DashboardSidebar;
