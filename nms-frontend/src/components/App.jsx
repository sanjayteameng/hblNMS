import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Routes,
  Route,
  Navigate,
  useNavigate,
  useLocation,
} from 'react-router-dom';
import Login from './Login';
import Menubar from './Menubar';
import TreeView from './TreeView';
import MainPanel from './MainPanel';
import BottomPanel from './BottomPanel';
import Sidebar from './Sidebar';
import Dashboard from './Dashboard';
import Register from './Register';
import axios from 'axios';
import Alarms from './Alarms';
import AdminPanel from './AdminPanel';
import ChangePassword from './ChangePassword';
import ToastProvider from './ToastProvider';

import SlotInfoCU from './SlotInfoCU';
import ResetPassword from './ResetPassword';

import { toast } from 'react-toastify';
import SlotInformationWindow from './SlotInformationWindow';
import { API_BASE_URL } from '../config';
import { io } from 'socket.io-client';
import ArchiveAlarms from './ArchiveAlarms';
import UserActivityLog from './UserActivityLog';
import SnmpTestForm from './SnmpTestForm';
import oid from './oid';

import Rstpconfig_5022 from './Rstpconfig_5022';
import Rstpconfig_5040 from './Rstpconfig_5040';
import Rstpconfig_5080 from './Rstpconfig_5080';

import PortMapping from './PortMapping';


import Datetimeconfig from './Datetimeconfig';


import Ethernetstatus from './Ethernetstatus_5022';
import Ethernetstatus_5040 from './Ethernetstatus_5040';
import Ethernetstatus_5080 from './Ethernetstatus_5080';
import TansyLiteE1PortStatus from '../devices/Tansy/TansyLite/windows/E1PortStatus';
import TansyLiteSwitchPortConfiguration from '../devices/Tansy/TansyLite/windows/SwitchPortConfiguration';
import TansyLiteSwitchRstpConfiguration from '../devices/Tansy/TansyLite/windows/SwitchRstpConfiguration';
import TansyLiteSwitchVlanConfiguration from '../devices/Tansy/TansyLite/windows/SwitchVlanConfiguration';
import TansyLiteSwitchQosConfiguration from '../devices/Tansy/TansyLite/windows/SwitchQosConfiguration';
import TansyLiteE1PortConfiguration from '../devices/Tansy/TansyLite/windows/E1PortConfiguration';
import TansyLiteSlotConfiguration from '../devices/Tansy/TansyLite/windows/SlotConfiguration';
import TansyLiteOpticalInterfaceConfiguration from '../devices/Tansy/TansyLite/windows/OpticalInterfaceConfiguration';
import TansyLiteClockConfiguration from '../devices/Tansy/TansyLite/windows/ClockConfiguration';
import TansyLiteTimeSlotMapping from '../devices/Tansy/TansyLite/windows/TimeSlotMapping';
import TansyLiteRtcConfiguration from '../devices/Tansy/TansyLite/windows/RtcConfiguration';
import TansyLiteRstpStatus from '../devices/Tansy/TansyLite/windows/RstpStatus';
import TansyLiteEthernetSwitchStatus from '../devices/Tansy/TansyLite/windows/EthernetSwitchStatus';
import TansyLiteEthernetCounters from '../devices/Tansy/TansyLite/windows/EthernetCounters';
import TansyLiteArpTable from '../devices/Tansy/TansyLite/windows/ArpTable';
import TansyLiteE1PortTimeSlotMapping from '../devices/Tansy/TansyLite/windows/E1PortTimeSlotMapping';
import TansyLiteSlotStatus from '../devices/Tansy/TansyLite/windows/SlotStatus';
import TansyLiteOpticalLogicalEthPortStatus from '../devices/Tansy/TansyLite/windows/OpticalLogicalEthPortStatus';
import TansyLiteLog from '../devices/Tansy/TansyLite/windows/Log';

import Ethoptcountertatus_5022 from './Ethoptcountertatus_5022';
import Ethoptcountertatus_5040 from './Ethoptcountertatus_5040';
import Ethoptcountertatus_5080 from './Ethoptcountertatus_5080';


import Rstpstatus_5022 from './Rstpstatus_5022';
import Rstpstatus_5040 from './Rstpstatus_5040';
import Rstpstatus_5080 from './Rstpstatus_5080';

import LedStatus5022 from './LedStatus5022';
import TansyFrontPanel from '../devices/Tansy/TansyLite/windows/TansyFrontPanel';

//import AspectStatusFU from './aspectStatusFU';
//import AspectStatusCU from './AspectStatusCU';

// ServerUnreachableModal Component
const ServerUnreachableModal = ({ isOpen, onRetry, isRetrying }) => {
  const modalRef = useRef(null);
  const [countdown, setCountdown] = useState(3);

  useEffect(() => {
    if (isOpen && !isRetrying) {
      const timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            onRetry();
            return 3;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [isOpen, isRetrying, onRetry]);

  useEffect(() => {
    if (isOpen && modalRef.current) {
      const focusableElements = modalRef.current.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      const firstFocusable = focusableElements[0];
      firstFocusable?.focus();

      const handleKeyDown = (e) => {
        if (e.key === 'Tab') {
          const lastFocusable = focusableElements[focusableElements.length - 1];
          if (e.shiftKey && document.activeElement === firstFocusable) {
            e.preventDefault();
            lastFocusable.focus();
          } else if (!e.shiftKey && document.activeElement === lastFocusable) {
            e.preventDefault();
            firstFocusable.focus();
          }
        }
      };

      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 flex items-center justify-center z-50 transition-opacity bg-white/80 duration-300"
      role="dialog"
      aria-labelledby="server-unreachable-title"
      aria-describedby="server-unreachable-message"
    >
      <div
        ref={modalRef}
        className="bg-gradient-to-br from-red-200 to-yellow p-6 rounded-xl shadow-2xl w-full max-w-sm mx-4 border border-gray-200"
      >
        <div className="flex items-center gap-3 mb-4">
          <svg
            className="w-6 h-6 text-yellow-500"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <h2
            id="server-unreachable-title"
            className="text-lg font-semibold text-gray-900"
          >
            Server Unreachable
          </h2>
        </div>
            <p
              id="server-unreachable-message"
              className="text-gray-600 font-semibold text-sm mb-3 leading-relaxed"
            >
              {isRetrying
                ? "Attempting to reconnect to the server..."
                : `Unable to reach the server. Retrying in ${countdown} seconds...`}
            </p>

            {/* Helper message */}
            <p className="text-xs text-gray-500 italic mb-6">
              Please check the NMS server station network connection or contact support if the issue persists.
            </p>

        <div className="flex justify-end gap-2">
          <button
            onClick={onRetry}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-white font-medium  transition-transform duration-200 ${
              isRetrying
                ? 'bg-blue-400 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700 cursor-pointer hover:scale-105'
            }`}
            disabled={isRetrying}
            aria-label="Retry connection"
          >
            {isRetrying ? (
              <>
                <svg
                  className="animate-spin h-5 w-5 mr-2"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 11-8 8h4l-3 3 3 3h-4a12 12 0 100-24z"
                  />
                </svg>
                Retrying...
              </>
            ) : (
              'Retry Now'
            )}
          </button>
          {/* <button
            onClick={() => setIsOpen(false)}
            className="px-4 py-2 rounded-lg bg-gray-300 text-black font-medium"
            aria-label="Dismiss modal"
          >
            Dismiss
          </button> */}
        </div>
      </div>
    </div>
  );
};

const App = () => {
  const [isLoggedIn, setIsLoggedIn] = useState(() => {
    return !!localStorage.getItem('username');
  });
  const [socket, setSocket] = useState(null);
  const [userName, setUserName] = useState('');
  const [privilegeLevel, setPrivilegeLevel] = useState(''); // New state for privilege_level

  const [mustChangePassword, setMustChangePassword] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const navigateRef = useRef(navigate);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [selectedLocationId, setSelectedLocationId] = useState(null);
  const [selectedLocationType, setSelectedLocationType] = useState(null);
  const [serverUnreachable, setServerUnreachable] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  const handleLocationSelect = useCallback((locationId, locationType) => {
    setSelectedLocationId(locationId);
    setSelectedLocationType(locationType);
  }, []);

  const [treeViewWidth, setTreeViewWidth] = useState(250);
  const [bottomPanelHeight, setBottomPanelHeight] = useState(300);
  const [isResizing, setIsResizing] = useState(null);
  const [isSidebarVisible, setIsSidebarVisible] = useState(true);
  const [isBottomPanelVisible, setIsBottomPanelVisible] = useState(true);
  const [isBottomPanelMinimized, setIsBottomPanelMinimized] = useState(false);
  const [isBottomPanelMaximized, setIsBottomPanelMaximized] = useState(false);

  const publicRoutes = [
    '/login',
    '/register',
    '/client-config',
//    '/rasta-status',


    '/rstpconfig-5022',
    '/rstpconfig-5040',
    '/rstpconfig-5080',

    '/port-mapping',

    '/ethernet-status',
    '/tansy-lite/e1-port-status',
    '/tansy-lite/switch/port-configuration',
    '/tansy-lite/switch/rstp-configuration',
    '/tansy-lite/switch/vlan-configuration',
    '/tansy-lite/switch/qos-configuration',
    '/tansy-lite/e1-port-configuration',
    '/tansy-lite/slot-configuration',
    '/tansy-lite/optical-interface-configuration',
    '/tansy-lite/clock-configuration',
    '/tansy-lite/time-slot-mapping',
    '/tansy-lite/rtc-configuration',
    '/tansy-lite/rstp-status',
    '/tansy-lite/ethernet-switch-status',
    '/tansy-lite/ethernet-counters',
    '/tansy-lite/arp-table',
    '/tansy-lite/e1-port-time-slot-mapping',
    '/tansy-lite/slot-status',
    '/tansy-lite/optical-logical-eth-port-status',
    '/tansy-lite/log',
    '/view-mapped-config',
    '/view-mapped-configCU',
    '/ethernetstatus-5022',
    '/ethernetstatus-5040',
    '/ethernetstatus-5080',

    '/ethoptcountertatus-5022',
    '/ethoptcountertatus-5040',
    '/ethoptcountertatus-5080',


    '/rstpstatus-5022',
    '/rstpstatus-5040',
    '/rstpstatus-5080',

    '/ledstatus-5022',
     
    '/slot-info',
    '/slot-info-cu',
    '/aspect-status-fu',
    '/aspect-status-cu',

    '/tansy-frontpanel',
    // '/reset-password/:token',    
  ];
  const MENUBAR_HEIGHT = 65;
  const shouldShowMenubar = isLoggedIn && !publicRoutes.includes(location.pathname);

  useEffect(() => {
    navigateRef.current = navigate;
  }, [navigate]);

  useEffect(() => {
    const storedUsername = localStorage.getItem('username');
    const storedPrivilegeLevel = localStorage.getItem('privilege_level'); // Retrieve privilege_level
    if (storedUsername && storedPrivilegeLevel) {
      setUserName(storedUsername);
      setPrivilegeLevel(storedPrivilegeLevel)
      setIsLoggedIn(true);
    }
  }, []);

  useEffect(() => {
    if (isLoggedIn && location.pathname === '/login') {
      if (mustChangePassword) {
        navigate('/change-password', { replace: true });
      } else {
        navigate('/home', { replace: true });
      }
    }
  }, [isLoggedIn, mustChangePassword, navigate, location.pathname]);

  useEffect(() => {
    const setupAxiosInterceptors = () => {
      const responseInterceptor = axios.interceptors.response.use(
        (response) => response,
        (error) => {
          if (error.response && error.response.status === 401) {
            if (!isLoggingOut) {
              setIsLoggedIn(false);
              setUserName('');
              localStorage.removeItem('username');
              if (navigateRef.current && location.pathname !== '/login') {
                navigateRef.current('/login?sessionExpired=true');
                console.info('SESSION EXPIRED, LOGGING OUT, PLEASE LOGIN AGAIN');
              }
            }
          }
          return Promise.reject(error);
        }
      );
      return () => {
        axios.interceptors.response.eject(responseInterceptor);
      };
    };
    setupAxiosInterceptors();
  }, [location.pathname, isLoggingOut]);
  // Socket.IO Privilege Change Listener
  useEffect(() => {
    if (socket && userName) {
      socket.on(`privilegeChanged:${userName}`, (data) => {
        toast.error(data.message, {
          position: 'top-center',
          autoClose: 5000,
          onClose: () => {
            setIsLoggedIn(false);
            setUserName('');
            localStorage.removeItem('username');
            navigate('/login?credentialChange=true');
          },
        });
      });

      return () => {
        socket.off(`privilegeChanged:${userName}`);
      };
    }
  }, [socket, userName, navigate]);

    useEffect(() => {
      const socketInstance = io(API_BASE_URL, {
        withCredentials: true,
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 3,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 3000,
        pingInterval: 5000,
        pingTimeout: 2000,
      });

      setSocket(socketInstance);

      let timeoutId;
      const handleConnectionIssue = () => {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => {
          setServerUnreachable(true);
          setIsRetrying(false);
        }, 3000); // Debounce for 3 seconds
      };

      socketInstance.on('connect', () => {
        clearTimeout(timeoutId);
        setServerUnreachable(false);
        setIsRetrying(false);
        // console.success('Server connection restored!');
      });

      socketInstance.on('connect_error', (error) => {
        console.error('Socket.IO connection error:', error.message);
        handleConnectionIssue();
      });

      socketInstance.on('disconnect', (reason) => {
        console.error('Socket.IO disconnected:', reason);
        handleConnectionIssue();
      });

      socketInstance.on('reconnect', () => {
        clearTimeout(timeoutId);
        setServerUnreachable(false);
        setIsRetrying(false);
      });

      socketInstance.on('reconnect_failed', () => {
        console.error('Socket.IO reconnection failed');
        setServerUnreachable(true);
        setIsRetrying(false);
        console.error('Server unreachable. Please check NMS Server Station Network or contact support .');
      });

      return () => {
        clearTimeout(timeoutId);
        socketInstance.disconnect();
      };
    }, []);
  // Periodic Health Check
    useEffect(() => {
      if (isRetrying) return;
      const intervalTime = serverUnreachable ? 3000 : 15000; // 3s if unreachable, 15s if stable
      const interval = setInterval(async () => {
        try {
          await axios.get(`${API_BASE_URL}/api/health`, { timeout: 3000 });
          if (serverUnreachable) {
            setServerUnreachable(false);
            setIsRetrying(false);
            // toast.success('Server connection restored!');
          }
        } catch (error) {
          console.error('Periodic health check failed:', error.message);
          setServerUnreachable(true);
        }
      }, intervalTime);
      return () => clearInterval(interval);
    }, [serverUnreachable, isRetrying]);


      useEffect(() => {
        const handleMouseMove = (e) => {
          if (isResizing === 'tree') {
            setTreeViewWidth(Math.max(150, e.clientX));
          } else if (isResizing === 'bottom') {
            const maxHeight = window.innerHeight - (shouldShowMenubar ? MENUBAR_HEIGHT : 0);
            setBottomPanelHeight(Math.max(150, Math.min(maxHeight, window.innerHeight - e.clientY)));
          }
        };

        const handleMouseUp = () => {
          setIsResizing(null);
        };

        if (isResizing) {
          document.addEventListener('mousemove', handleMouseMove);
          document.addEventListener('mouseup', handleMouseUp);
        }

        return () => {
          document.removeEventListener('mousemove', handleMouseMove);
          document.removeEventListener('mouseup', handleMouseUp);
        };
      }, [isResizing, shouldShowMenubar]);


      const handleRetry = useCallback(async () => {
  setIsRetrying(true);
  try {
    await axios.get(`${API_BASE_URL}/api/health`, { timeout: 3000 });
    setServerUnreachable(false);
    setIsRetrying(false);
    toast.success('Server connection restored!');
  } catch (error) {
    console.error('Failed to reconnect. Check network or contact support.:', error.message);
    setIsRetrying(false);
    // toast.error('Failed to reconnect. Check network or contact support.');
  }
  }, []);
  const handleLogin = (username, mustChangePasswordFlag, privilegeLevel) => {
    setUserName(username);
    setMustChangePassword(mustChangePasswordFlag);
    setPrivilegeLevel(privilegeLevel); // Fallback to empty string if undefined
    setIsLoggedIn(true);
    localStorage.setItem('username', username);
    localStorage.setItem('privilege_level', privilegeLevel);

    if (socket) {
      socket.connect();
    }
  };

  const handleToggleTreeView = () => {
    setIsSidebarVisible(!isSidebarVisible);
  };

  const handleToggleBottomPanel = () => {
    setIsBottomPanelVisible(!isBottomPanelVisible);
    setIsBottomPanelMinimized(false);
    setIsBottomPanelMaximized(false);
  };

  const handleMinimizeBottomPanel = () => {
    setIsBottomPanelMinimized((prev) => !prev);
    setIsBottomPanelMaximized(false);
  };

  const handleMaximizeBottomPanel = () => {
    setIsBottomPanelMaximized((prev) => !prev);
    setIsBottomPanelMinimized(false);
  };

  const appHandleCreateNodeFromSource = useCallback((position) => {
    mainPanelCreateNodeHandler.current(position);
  }, []);

  const mainPanelCreateNodeHandler = useRef(null);

  return (
    <div className="h-screen flex flex-col">
      <ToastProvider />
      <ServerUnreachableModal
        isOpen={serverUnreachable}
        onRetry={handleRetry}
        isRetrying={isRetrying}
      />
      {shouldShowMenubar && (
        <Menubar
          userName={userName}
          privilegeLevel={privilegeLevel}
          onToggleTreeView={handleToggleTreeView}
          isSidebarVisible={isSidebarVisible}
          onToggleBottomPanel={handleToggleBottomPanel}
          isBottomPanelVisible={isBottomPanelVisible}
          setIsLoggedIn={setIsLoggedIn}
          setIsLoggingOut={setIsLoggingOut}
        />
      )}
      <Routes>
        <Route
          path="/"
          element={<Navigate to={isLoggedIn ? '/home' : '/login'} replace />}
        />
        <Route
          path="/login"
          element={<Login onLogin={handleLogin} isLoggedIn={isLoggedIn} />}
        />
        {/* <Route path="/reset-password/:token" element={<ResetPassword />} /> */}

        <Route path="/register" element={<Register />} />
        <Route
          path="/home"
          element={
            isLoggedIn ? (
              <>
                <div className="flex flex-grow overflow-hidden">
                  <Sidebar
                    userName={userName}
                    onToggleTreeView={handleToggleTreeView}
                    onToggleBottomPanel={handleToggleBottomPanel}
                  />
                  <div
                    style={{
                      width: isSidebarVisible ? `${treeViewWidth}px` : '10px',
                      overflow: 'auto',
                    }}
                    className="bg-[#004D59] text-white"
                  >
                    {isSidebarVisible && (
                      <TreeView
                        onCreateNodeFromSource={appHandleCreateNodeFromSource}
                        userName={userName}
                        privilegeLevel={privilegeLevel}
                        onLocationSelect={handleLocationSelect}
                      />
                    )}
                  </div>
                  <div
                    className="w-2 cursor-ew-resize bg-gray-400"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setIsResizing('tree');
                    }}
                  />
                  <div className="flex-grow flex flex-col bg-gray-400">
                    <div className="flex-grow overflow-auto">
                      <MainPanel
                        onCreateNodeFromSource={appHandleCreateNodeFromSource}
                        ref={mainPanelCreateNodeHandler}
                        userName={userName}
                        privilegeLevel={privilegeLevel}                        
                        selectedLocationId={selectedLocationId}
                        selectedLocationType={selectedLocationType}
                      />
                    </div>
                    {isBottomPanelVisible && (
                      <>
                      <div
                        className="h-2 cursor-ns-resize"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setIsResizing('bottom');
                          if (isBottomPanelMaximized) {
                            setIsBottomPanelMaximized(false);
                            setBottomPanelHeight(window.innerHeight - (shouldShowMenubar ? MENUBAR_HEIGHT : 0));
                          }
                          if (isBottomPanelMinimized) setIsBottomPanelMinimized(false);
                        }}
                      />
                          <div
                            className="bg-gray-100 text-black"
                            style={{
                              height: isBottomPanelMaximized
                                ? `calc(100vh - ${shouldShowMenubar ? MENUBAR_HEIGHT : 0}px)`
                                : isBottomPanelMinimized
                                ? '30px'
                                : `${bottomPanelHeight}px`,
                            }}
                          >
                            <BottomPanel
                              onClose={handleToggleBottomPanel}
                              onMinimize={handleMinimizeBottomPanel}
                              onMaximize={handleMaximizeBottomPanel}
                              isMaximized={isBottomPanelMaximized}
                              userName={userName}
                              panelHeight={
                                isBottomPanelMaximized
                                  ? window.innerHeight - (shouldShowMenubar ? MENUBAR_HEIGHT : 0)
                                  : isBottomPanelMinimized
                                  ? 30
                                  : bottomPanelHeight
                              }
                          />
                          </div>
                      </>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          path="/dashboard"
          element={
            isLoggedIn ? <Dashboard userName={userName} /> : <Navigate to="/login" replace />
          }
        />
        <Route
          path="/Alarms"
          element={
            isLoggedIn ? <Alarms userName={userName}  privilegeLevel={privilegeLevel}  /> : <Navigate to="/login" replace />
          }
        />
        <Route
          path="/admin-panel"
          element={
            isLoggedIn ? <AdminPanel userName={userName} /> : <Navigate to="/login" replace />
          }
        />
        <Route
          path="/change-password"
          element={
            isLoggedIn ? (
              <ChangePassword userName={userName} setIsLoggedIn={setIsLoggedIn} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />




          <Route
          path="/rstpconfig-5022"
          element={
            isLoggedIn ? (
              <Rstpconfig_5022 userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        
        <Route
          path="/rstpconfig-5040"
          element={
            isLoggedIn ? (
              <Rstpconfig_5040 userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          path="/rstpconfig-5080"
          element={
            isLoggedIn ? (
              <Rstpconfig_5080 userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

          <Route
          path="/port-mapping"
          element={
            isLoggedIn ? (
              <PortMapping userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />



   {/* <Route
          path="/datetimeconfig-5022"
          element={
            isLoggedIn ? (
              <Datetimeconfig_5022 userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        
        <Route
          path="/datetimeconfig-5040"
          element={
            isLoggedIn ? (
              <Datetimeconfig_5040 userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          path="/datetimeconfig-5080"
          element={
            isLoggedIn ? (
              <Datetimeconfig_5080 userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />


 */}




        <Route
          path="/ethernetstatus-5022"
          element={
            isLoggedIn ? (
              <Ethernetstatus userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          path="/ethernetstatus-5040"
          element={
            isLoggedIn ? (
              <Ethernetstatus_5040 userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          path="/ethernetstatus-5080"
          element={
            isLoggedIn ? (
              <Ethernetstatus_5080 userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          path="/tansy-lite/e1-port-status"
          element={
            isLoggedIn ? (
              <TansyLiteE1PortStatus />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          path="/tansy-lite/switch/port-configuration"
          element={isLoggedIn ? <TansyLiteSwitchPortConfiguration /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/tansy-lite/switch/rstp-configuration"
          element={isLoggedIn ? <TansyLiteSwitchRstpConfiguration /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/tansy-lite/switch/vlan-configuration"
          element={isLoggedIn ? <TansyLiteSwitchVlanConfiguration /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/tansy-lite/switch/qos-configuration"
          element={isLoggedIn ? <TansyLiteSwitchQosConfiguration /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/tansy-lite/e1-port-configuration"
          element={isLoggedIn ? <TansyLiteE1PortConfiguration /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/tansy-lite/slot-configuration"
          element={isLoggedIn ? <TansyLiteSlotConfiguration /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/tansy-lite/optical-interface-configuration"
          element={isLoggedIn ? <TansyLiteOpticalInterfaceConfiguration /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/tansy-lite/clock-configuration"
          element={isLoggedIn ? <TansyLiteClockConfiguration /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/tansy-lite/time-slot-mapping"
          element={isLoggedIn ? <TansyLiteTimeSlotMapping /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/tansy-lite/rtc-configuration"
          element={isLoggedIn ? <TansyLiteRtcConfiguration /> : <Navigate to="/login" replace />}
        />

        <Route
          path="/tansy-lite/rstp-status"
          element={isLoggedIn ? <TansyLiteRstpStatus /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/tansy-lite/ethernet-switch-status"
          element={isLoggedIn ? <TansyLiteEthernetSwitchStatus /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/tansy-lite/ethernet-counters"
          element={isLoggedIn ? <TansyLiteEthernetCounters /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/tansy-lite/arp-table"
          element={isLoggedIn ? <TansyLiteArpTable /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/tansy-lite/e1-port-time-slot-mapping"
          element={isLoggedIn ? <TansyLiteE1PortTimeSlotMapping /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/tansy-lite/slot-status"
          element={isLoggedIn ? <TansyLiteSlotStatus /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/tansy-lite/optical-logical-eth-port-status"
          element={isLoggedIn ? <TansyLiteOpticalLogicalEthPortStatus /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/tansy-lite/log"
          element={isLoggedIn ? <TansyLiteLog /> : <Navigate to="/login" replace />}
        />

        <Route
          path="/ethoptcountertatus-5022"
          element={
            isLoggedIn ? (
              <Ethoptcountertatus_5022 userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        
        <Route
          path="/ethoptcountertatus-5040"
          element={
            isLoggedIn ? (
              <Ethoptcountertatus_5040 userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          path="/ethoptcountertatus-5080"
          element={
            isLoggedIn ? (
              <Ethoptcountertatus_5080 userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

          <Route
          path="/rstpstatus-5022"
          element={
            isLoggedIn ? (
              <Rstpstatus_5022 userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        
        <Route
          path="/rstpstatus-5040"
          element={
            isLoggedIn ? (
              <Rstpstatus_5040 userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          path="/rstpstatus-5080"
          element={
            isLoggedIn ? (
              <Rstpstatus_5080 userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

          <Route
          path="/ledstatus-5022"
          element={
            isLoggedIn ? (
              <LedStatus5022 userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        {/* <Route
          path="/client-config"
          element={
            isLoggedIn ? (
              <ClientConfigurationWindow userName={userName} privilegeLevel={privilegeLevel} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        /> */}
        {/* <Route
          path="/rasta-status"
          element={
            isLoggedIn ? (
               <RastaStatusWindow userName={userName} privilegeLevel={privilegeLevel} /> 
            ) : (
            <Navigate to="/login" replace />
            )
          }
        /> */}
        {/* <Route
          path="/ethernet-status"
          element={
            isLoggedIn ? (
              <EthernetStatusWindow userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        /> */}
        {/* <Route
          path="/view-mapped-config"
          element={
            isLoggedIn ? (
              <ViewMappedConfigWindow userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        /> */}
        {/* <Route
          path="/view-mapped-configCU"
          element={
            isLoggedIn ? (
              <ViewMappedConfigWindowCU userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        /> */}
        {/* <Route
          path="/io-mapping-status"
          element={
            isLoggedIn ? <IOMappingStatus userName={userName} /> : <Navigate to="/login" replace />
          }
        />
        <Route
          path="/io-mapping-statusCU"
          element={
            isLoggedIn ? <IOMappingStatusCU userName={userName} /> : <Navigate to="/login" replace />
          }
        />        
        <Route
          path="/config-mappingFU"
          element={
            isLoggedIn ? <ConfigMappingFU userName={userName} /> : <Navigate to="/login" replace />
          }
        />
        <Route
          path="/config-mappingCU"
          element={
            isLoggedIn ? <ConfigMappingCU userName={userName} /> : <Navigate to="/login" replace />
          }
        /> */}
        <Route
          path="/slot-info"
          element={
            isLoggedIn ? (
              <SlotInformationWindow userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/archive-alarms"
          element={
            isLoggedIn ? (
              <ArchiveAlarms userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        
        <Route
          path="/user-activity-log"
          element={
            isLoggedIn ? (
              <UserActivityLog userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/simulatorOID"
          element={
            isLoggedIn ? (
              <SnmpTestForm userName={userName}  privilegeLevel={privilegeLevel}  />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/slot-info-cu"
          element={
            isLoggedIn ? (
              <SlotInfoCU userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          path="/tansy-frontpanel"             
          element={
            isLoggedIn ? (
              <TansyFrontPanel userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        /> 
        
        {/* <Route
          path="/aspect-status-fu"
          element={
            isLoggedIn ? (
              <AspectStatusFU userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        /> */}
        {/* <Route
          path="/aspect-status-cu"
          element={
            isLoggedIn ? (
              <AspectStatusCU userName={userName} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />                 */}
      </Routes>

    </div>
  );
};

export default App;
