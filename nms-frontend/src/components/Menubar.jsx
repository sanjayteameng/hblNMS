import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import io from 'socket.io-client';
// import alarmSound from '../assets/rasta_down.mp3';
import alarmSound from '../assets/alarm.wav';
import {
  FaBars,
  FaCheck,
  FaUser,
  FaExclamationTriangle,
  FaBell,
  FaCheckCircle,
  FaList,
  FaTimesCircle,
  FaSyncAlt,
  FaVolumeMute,
  FaVolumeUp  
} from 'react-icons/fa';
import { X } from 'lucide-react';
import SupportModal from './SupportModal'; // Import the new component

import BottomPanel from './BottomPanel';
import { API_BASE_URL } from '../config';
import UserSettings from './UserSettings';
import ToolsSidebar from './ToolsSidebar';
import ToastProvider from './ToastProvider';
import { User, Settings, LogOut, Globe, Wifi } from 'react-feather';
import { motion, AnimatePresence } from 'framer-motion';




const Menubar = ({
  userName,
  privilegeLevel,
  userEmail = '',
  userRole = '',
  onLogout,
  onToggleTreeView,
  isSidebarVisible,
  onToggleBottomPanel,
  isBottomPanelVisible,
  setIsLoggedIn,
  setIsLoggingOut,
}) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isViewMenuOpen, setIsViewMenuOpen] = useState(false);
  const [isUserDetailsOpen, setIsUserDetailsOpen] = useState(false);
  const [isAppearanceMenuOpen, setIsAppearanceMenuOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });
  const [treeViewChecked, setTreeViewChecked] = useState(isSidebarVisible);
  const [isToolsMenuOpen, setIsToolsMenuOpen] = useState(false);
  const [isToolsSidebarOpen, setIsToolsSidebarOpen] = useState(false);
  const [activeTool, setActiveTool] = useState(null);
  const [activeAlarm, setActiveAlarm] = useState(false);
  const [isMuted, setIsMuted] = useState(() => {
    const saved = localStorage.getItem("isMuted");
    return saved ? JSON.parse(saved) : false; // default = unmuted
  });
  const toolsMenuRef = useRef(null);
  const dropdownRef = useRef(null);
  const userDetailsRef = useRef(null);
  const viewMenuRef = useRef(null);
  const appearanceMenuRef = useRef(null);
  const contextMenuRef = useRef(null);
  const userIconRef = useRef(null);
  const audioRef = useRef(null);

  const navigate = useNavigate();
  const [deviceStatusCounts, setDeviceStatusCounts] = useState({
    active: 0,
    inactive: 0,
    total: 0,
  });
  const [showDevices, setShowDevices] = useState(true);
  const [isContextMenuOpen, setIsContextMenuOpen] = useState(false);
  const [isUserSettingsOpen, setIsUserSettingsOpen] = useState(false);
  const userSettingsRef = useRef(null);
  const socketRef = useRef(null);
  const [isSupportModalOpen, setIsSupportModalOpen] = useState(false);

  // Check if the user is an admin based on localStorage
  const isAdmin = localStorage.getItem('isAdmin') === 'true' || localStorage.getItem('isAdmin') === '1';


  // Update handleClickOutside to include support modal
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        contextMenuRef.current &&
        !contextMenuRef.current.contains(event.target) &&
        userIconRef.current &&
        !userIconRef.current.contains(event.target)
      ) {
        setIsContextMenuOpen(false);
      }
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
      if (viewMenuRef.current && !viewMenuRef.current.contains(event.target)) {
        setIsViewMenuOpen(false);
        setIsAppearanceMenuOpen(false);
      }
      if (appearanceMenuRef.current && !appearanceMenuRef.current.contains(event.target)) {
        setIsAppearanceMenuOpen(false);
      }
      if (userDetailsRef.current && !userDetailsRef.current.contains(event.target)) {
        setIsUserDetailsOpen(false);
      }
      if (userSettingsRef.current && !userSettingsRef.current.contains(event.target)) {
        setIsUserSettingsOpen(false);
      }
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(event.target)) {
        setIsToolsMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside, true);
    };
  }, []);


  useEffect(() => {
    // Initialize Socket.IO connection
    socketRef.current = io(API_BASE_URL, {
      withCredentials: true,
    });

    socketRef.current.on('deviceStatusUpdate', (data) => {
      setDeviceStatusCounts({
        active: data.statusCounts.Active,
        inactive: data.statusCounts.Inactive,
        total: data.statusCounts.Total,
      });
    });

    socketRef.current.on('deviceStatusError', (error) => {
      console.error('Socket.IO device error:', error);
    });

    return () => {
      socketRef.current.disconnect();
    };
  }, []);




// Acknowledge alarm


//   useEffect(() => {
//     localStorage.setItem("isMuted", JSON.stringify(isMuted));
//   }, [isMuted]);

  

//   useEffect(() => {
//   if (!socketRef.current) return;

//   // Receive the current flag
//   socketRef.current.on('alarmFlag', ({ active }) => {
//     setActiveAlarm(active);
//   });

//   return () => {
//     socketRef.current.off('alarmFlag');
//   };
//   }, []);

//   const acknowledgeAlarm = () => {
//     if(privilegeLevel === 'HP'){
//     if (socketRef.current) {
//       socketRef.current.emit('acknowledgeAlarm');
//     }  }else{
//       toast.warn('Requires High privileges to perform this action. Contact Admin.');
//     }

//   };

//   useEffect(() => {
//   if (!audioRef.current) return;

//   if (activeAlarm && !isMuted) {
//     audioRef.current.loop = true;
//     audioRef.current.play();
//   } else {
//     audioRef.current.pause();
//     audioRef.current.currentTime = 0;
//   }
// }, [activeAlarm, isMuted]);

//   const toggleSound = () => {
//     if (!audioRef.current) return;
//     setIsMuted(prev => {
//       if (!prev) {
//         audioRef.current.pause();
//         audioRef.current.currentTime = 0;
//       }
//       return !prev;
//     });
//   };


  //acknowledge alarms end







  useEffect(() => {
  const handleClickOutside = (event) => {
    // Close context menu if click is outside both the context menu and user icon
    if (
      contextMenuRef.current &&
      !contextMenuRef.current.contains(event.target) &&
      userIconRef.current &&
      !userIconRef.current.contains(event.target)
    ) {
      setIsContextMenuOpen(false);
    }

    // Close other menus if click is outside their respective refs
    if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
      setIsDropdownOpen(false);
    }
    if (viewMenuRef.current && !viewMenuRef.current.contains(event.target)) {
      setIsViewMenuOpen(false);
      setIsAppearanceMenuOpen(false);
    }
    if (appearanceMenuRef.current && !appearanceMenuRef.current.contains(event.target)) {
      setIsAppearanceMenuOpen(false);
    }
    if (userDetailsRef.current && !userDetailsRef.current.contains(event.target)) {
      setIsUserDetailsOpen(false);
    }
    if (userSettingsRef.current && !userSettingsRef.current.contains(event.target)) {
      setIsUserSettingsOpen(false);
    }
    if (toolsMenuRef.current && !toolsMenuRef.current.contains(event.target)) {
      setIsToolsMenuOpen(false);
    }
  };

  document.addEventListener('mousedown', handleClickOutside, true);
  return () => {
    document.removeEventListener('mousedown', handleClickOutside, true);
  };
}, []);

  const handleLogout = async (logoutReason = null) => {
    setIsLoggingOut(true);
    try {
      const response = await fetch(`${API_BASE_URL}/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await response.json();
  
      if (response.ok) {
        console.log('Logout successful:', data.message);
        setIsLoggedIn(false);
        localStorage.removeItem("isMuted");
        if (logoutReason === 'credentialChange') {
          // Show toast before navigation
          navigate('/login?credentialChange=true');
          toast.info('Credentials changed, Logged out due to security reasons...', {
            autoClose: 5000,
          
          });
        } else {
          toast.success('Logged out successfully', {
            autoClose: 2000,
          });

        }
      } else {
        console.error('Logout failed:', data.message);
        if (response.status === 400 && data.message === 'Not logged in') {
          setIsLoggedIn(false);
          localStorage.removeItem("isMuted");

          navigate('/login');
          toast.info('Session expired and you have been logged out.');

        } else {
          console.error('Logout failed: ' + data.message);
        }
      }
    } catch (error) {
      console.error('Error during logout:', error);
    } finally {
      setIsLoggingOut(false); // Reset logging out state
    }
  };

  const handleContextMenu = (event) => {
    event.preventDefault();
    setIsContextMenuOpen(true);
    setMenuPosition({ top: event.clientY + 5, left: event.clientX - 50 });
  };

  const closeUserSettings = () => {
    setIsUserSettingsOpen(false);
  };

  const location = useLocation();
  const isActive = (path) => location.pathname === path;
  const handleClick = () => {
    setShowDevices((prev) => !prev);
  };


  return (
    <div className="bg-[#117F8D] text-white font-medium p-1.5 flex items-center shadow-md relative" style={{ zIndex: 100 }}>
      <div className="flex space-x-5 ml-2">
        <button
          onClick={() => navigate('/dashboard')}
          className={`px-2 py-1 cursor-pointer transition-all hover:bg-[#005f6a] hover:text-white rounded-lg ${isActive('/dashboard') ? 'bg-white text-black font-bold' : 'text-white'}`}
        >
          Dashboard
        </button>
        <button
          onClick={() => navigate('/home')}
          className={`px-2 py-1 cursor-pointer transition-all hover:bg-[#005f6a] hover:text-white rounded-lg ${isActive('/home') ? 'bg-white text-black font-bold' : 'text-white'}`}
        >
          Topology
        </button>
        {/* Admin Panel button - Visible only to admins */}
        {isAdmin && (
          <button
            onClick={() => navigate('/admin-panel')}
            className={`px-2 py-1 cursor-pointer transition-all hover:bg-[#005f6a] hover:text-white rounded-lg ${isActive('/admin-panel') || isActive('/user-activity-log') || isActive('/archive-alarms') ? 'bg-white text-black font-bold' : 'text-white'}`}
          >
            Admin Panel
          </button>
        )}
        <button
          onClick={() => navigate('/Alarms')}
          className={`px-2 py-1 cursor-pointer transition-all hover:bg-[#005f6a] hover:text-white rounded-lg ${isActive('/Alarms') ? 'bg-white text-black font-bold' : 'text-white'}`}
        >
          Alarms
        </button>

        {/* <button
          onClick={() => navigate('/simulatorOID')}
          className={`px-2 py-1 cursor-pointer transition-all hover:bg-[#005f6a] hover:text-white rounded-lg ${isActive('/simulatorOID') ? 'bg-white text-black font-bold' : 'text-white'}`}

        >
          OID Simulator
        </button> */}

        <div ref={toolsMenuRef}>
          <button
            onClick={() => setIsToolsMenuOpen(!isToolsMenuOpen)}
            className="px-2 py-1 cursor-pointer transition-all hover:bg-[#005f6a] hover:text-white rounded-lg"
          >
            Tools
          </button>
          <AnimatePresence>
            {isToolsMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="absolute w-48 bg-white text-gray-700 border border-gray-200 rounded-lg shadow-xl z-50 mt-2 ml-1"
                style={{
                  top: toolsMenuRef.current?.getBoundingClientRect().bottom,
                  left: toolsMenuRef.current?.getBoundingClientRect().left,
                }}
              >
                <button
                  className="flex items-center w-full text-left px-2 py-2 hover:bg-gray-200 transition-colors duration-200 text-sm font-medium cursor-pointer"
                  onClick={() => {
                    setActiveTool('icmpScanner');
                    setIsToolsSidebarOpen(true);
                    setIsToolsMenuOpen(false);
                  }}
                >
                  <Globe size={14} className="mr-2" /> IP Scanner
                </button>
                <button
                  className="flex items-center w-full text-left px-2 py-2 hover:bg-gray-200 transition-colors duration-200 text-sm font-medium cursor-pointer"
                  onClick={() => {
                    setActiveTool('icmpPing');
                    setIsToolsSidebarOpen(true);
                    setIsToolsMenuOpen(false);
                  }}
                >
                  <Wifi size={14} className="mr-2" /> ICMP Ping
                </button>
              </motion.div>
            )}
          </AnimatePresence>


        </div>



        <button
          onClick={() => setIsSupportModalOpen(true)}
          className="px-2 py-1 cursor-pointer transition-all hover:bg-[#005f6a] hover:text-white rounded-lg"
        >
          Support
        </button>
      </div>


      <div className="ml-auto flex items-center space-x-4">
        <div className="flex items-center space-x-2">

      {/* {activeAlarm && (
        <div className="flex items-center space-x-2">
          <button
            onClick={acknowledgeAlarm}
            className="px-2 py-1 bg-red-600 text-white rounded hover:bg-red-700 transition cursor-pointer"
          >
            Acknowledge Alarm
          </button>
        </div>
      )} */}
      {/* Sound icon */}
          {/* <button
            onClick={toggleSound}
            className={`p-2 rounded transition ml-2 ${
              isMuted ? "bg-red-600 hover:bg-red-700 cursor-pointer" : "bg-black hover:bg-emerald-600 cursor-pointer"
            }`}
            title={isMuted ? "Enable sound" : "Mute sound"}
          >
            {isMuted ? <FaVolumeMute /> : <FaVolumeUp />}
          </button> */}




          <div className="p-2 bg-white/75 shadow-md rounded-md border border-gray-300 flex items-center space-x-2">
            <h3 className="text-sm font-semibold text-black">Devices</h3>
         
              <div className="flex space-x-1">
                <div className="flex items-center bg-red-600 text-white px-2 py-0.5 rounded-sm shadow text-xs hover:bg-red-700 transition cursor-pointer" title="Inactive Devices">
                  <FaTimesCircle className="mr-1 text-sm" />
                  <span>{deviceStatusCounts.inactive}</span>
                </div>
                <div className="flex items-center bg-green-600 text-white px-2 py-0.5 rounded-sm shadow text-xs hover:bg-green-700 transition cursor-pointer  " title="Active Devices">
                  <FaCheckCircle className="mr-1 text-sm" />
                  <span>{deviceStatusCounts.active}</span>
                </div>
                <div className="flex items-center bg-gray-800 text-white px-2 py-0.5 rounded-sm shadow text-xs hover:bg-gray-900 transition cursor-pointer" title="Total Devices">
                  <FaList className="mr-1 text-sm" />
                  <span>{deviceStatusCounts.total}</span>
                </div>
              </div>
          </div>

          <div className="relative">
            <button
              ref={userIconRef}
              onClick={() => setIsContextMenuOpen(!isContextMenuOpen)}
              onContextMenu={handleContextMenu}
              className="text-white p-2 rounded-full hover:bg-[#005f6a] cursor-pointer"
            >
              <FaUser size={20} />
            </button>
            {isContextMenuOpen && (
              <div
                ref={contextMenuRef}
                className="absolute bg-white text-gray-800 rounded-md shadow-lg border border-gray-200 z-50 p-2 w-48"
                style={{ top: '110%', left: '220%', transform: 'translateX(-50%)' }}
              >
                <button
                  onClick={() => {
                    setIsUserDetailsOpen(true);
                    setIsContextMenuOpen(false);
                  }}
                  className="w-full flex items-center text-left px-4 py-2 hover:bg-gray-100 rounded-md cursor-pointer text-sm"
                >
                  <User size={14} className="mr-2" /> User Info
                </button>
                <button
                  onClick={() => {
                    setIsUserSettingsOpen(true);
                    setIsContextMenuOpen(false);
                  }}
                  className="w-full flex items-center text-left px-4 py-2 hover:bg-gray-100 rounded-md cursor-pointer text-sm"
                >
                  <Settings size={14} className="mr-2" /> Profile
                </button>
                <button
                  className="w-full flex items-center text-left px-4 py-2 hover:bg-red-100 text-red-600 rounded-md cursor-pointer text-sm"
                  onClick={handleLogout}
                >
                  <LogOut size={14} className="mr-2" /> Logout
                </button>
              </div>
            )}

          </div>
        </div>

        <div className="text-lg font-semibold">Team Engineers</div>
      </div>

      {isUserDetailsOpen && (
        <div
          ref={userDetailsRef}
          className="absolute top-14 right-4 bg-white text-gray-800 rounded-md shadow-lg border border-gray-200 z-50 p-4 w-64"
        >
          <div className="flex items-center space-x-3 border-b pb-3">
            <div className="bg-gray-200 p-2 rounded-full">
              <FaUser className="text-gray-700" size={20} />
            </div>
            <div>
              <p className="font-semibold text-lg">{userName}</p>
              <p className="text-sm text-gray-500">{isAdmin ? 'Admin' : 'Normal User'}</p>
            </div>
          </div>
          <button
            className="w-full text-left text-sm text-gray-800 hover:bg-gray-100 py-2 px-3 rounded-md transition cursor-pointer "
            onClick={() => setIsUserDetailsOpen(false)}
          >
            Close
          </button>
        </div>
      )}

      {isUserSettingsOpen && (
        <div
          className="absolute top-14 right-4 bg-white text-gray-800 rounded-md shadow-lg border border-gray-200 z-50 p-4 w-auto"
          ref={userSettingsRef}
        >
          <UserSettings onLogout={handleLogout} onCloseSettings={closeUserSettings} />
        </div>
      )}
      <ToolsSidebar
        isOpen={isToolsSidebarOpen}
        onClose={() => setIsToolsSidebarOpen(false)}
        toolType={activeTool}
      />
      <audio ref={audioRef} src={alarmSound} />

        {isSupportModalOpen && <SupportModal onClose={() => setIsSupportModalOpen(false)} />}

    </div>
  );
};

export default Menubar;