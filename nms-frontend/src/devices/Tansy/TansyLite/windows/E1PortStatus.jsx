import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from '../../../../config';
import { X, RefreshCw } from 'lucide-react';
import io from 'socket.io-client';
import usePingCheck from '../../../../components/usePingCheck';
import { toast } from 'react-toastify';
import { motion } from 'framer-motion';

const E1PortStatus = () => {
  const [searchParams] = useSearchParams();
  const nodeId = searchParams.get("node");

  const [nodeData, setNodeData] = useState(null);
  const [isMockMode, setIsMockMode] = useState(false);
  const [physicalPorts, setPhysicalPorts] = useState([]);
  const [dxcStatuses, setDxcStatuses] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [isLoading, setIsLoading] = useState(false);
  const [notification, setNotification] = useState(null);
  const isFetching = useRef(false);
  const [isPinging, setIsPinging] = useState(false);
  const [socket, setSocket] = useState(null);
  const [isAutoRefreshEnabled, setIsAutoRefreshEnabled] = useState(true);

  const logger = {
    info: (msg) => console.log(`[INFO] ${new Date().toISOString()} - ${msg}`),
    error: (msg) => console.error(`[ERROR] ${new Date().toISOString()} - ${msg}`),
  };

  const physicalOidKeys = [
    'e1Port1Link', 'e1Port2Link', 'e1Port3Link', 'e1Port4Link',
    'e1Port5Link', 'e1Port6Link', 'e1Port7Link', 'e1Port8Link',
  ];

  const dxcFixedOidKeys = [
    'dxcPort1Link',
    'e1Port1AIS',
    'e1Port1RALM',
    'e1Port1LOF',
  ];

  const ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

  // Socket Connection
  useEffect(() => {
    const newSocket = io(API_BASE_URL, {
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    newSocket.on('connect', () => logger.info('Socket.IO connected'));
    newSocket.on('connect_error', (error) => logger.error('Socket.IO error:', error));

    setSocket(newSocket);

    return () => newSocket.disconnect();
  }, []);

  const { checkIps } = usePingCheck(socket);

  // Auto Refresh
  useEffect(() => {
    if (!isAutoRefreshEnabled || !nodeData || !socket || isMockMode) return;

    const interval = setInterval(async () => {
      try {
        const isReachable = await checkIps(nodeData.ip_address);
        if (isReachable) {
          fetchData();
        }
      } catch (err) {
        logger.error('Auto-Refresh error:', err);
      }
    }, 20000);

    return () => clearInterval(interval);
  }, [isAutoRefreshEnabled, nodeData, socket, isMockMode]);

  const fetchNodeDetails = async (id) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/hierarchical-data/${id}`, {
        withCredentials: true,
      });
      console.log("response.data",response.data);
      return response.data;
    } catch (err) {
      logger.error('Error fetching node details:', err);
      setNotification({ message: 'Failed to fetch node details', type: 'error' });
      return null;
    }
  };

  const performSnmpGetStatus = async (ip, community, deviceType, oidKeys, category) => {
    if (!ip || !ipv4Regex.test(ip)) {
      setNotification({ message: 'Invalid or missing IP address.', type: 'error' });
      return null;
    }
    if (!community) {
      setNotification({ message: 'Missing SNMP community string.', type: 'error' });
      return null;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ip,
          community,
          deviceType,
          category,
          oidKeys,
        }),
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`HTTP ${res.status}: ${errorText || 'Bad Request'}`);
      }

      const data = await res.json();
      console.log(`[SNMP ${category}] Response:`, data);

      return data;
    } catch (err) {
      logger.error(`SNMP GET error for ${category}:`, err);
      setNotification({ message: `SNMP error for ${category}: ${err.message}`, type: 'error' });
      return null;
    }
  };


  const setCurrentPort = async (ip, community, deviceType, portNum) => {
    try {

     
      // await axios.post(`${API_BASE_URL}/api/snmp/set`, {
      //   ip,
      //   community,
      //   deviceType,
      //   oid: 'DxcE1PortNo',
      //   value: portNum,
      //   category: 'dxcStatus',
      // }, { withCredentials: true });

      await axios.post(
      `${API_BASE_URL}/api/snmp/set`,
      {
       ip: ip,
            community: community,
            deviceType: deviceType,
        category: 'dxcStatus',
        operations: [
          {
            oidKey: 'DxcE1PortNo',
            value: portNum,
            type: 'integer',
          },
        ],
      },
      { withCredentials: true }
    );
      await new Promise(resolve => setTimeout(resolve, 400));
    } catch (err) {
      logger.error(`Failed to set current port ${portNum}:`, err);
      throw err;
    }
  };

  const generateMockData = () => {
    const mockPhysical = Array.from({ length: 8 }, (_, i) => ({
      link: i % 3 === 0 ? 'UP' : 'DOWN',
    }));

    const mockDxc = Array.from({ length: 8 }, (_, i) => ({
      port: i + 1,
      LINK: i % 4 === 0 ? 'UP' : 'DOWN',
      AIS: i % 5 === 0 ? 'ON' : 'OFF',
      RALM: i % 3 === 0 ? 'ON' : 'OFF',
      LOF: i % 6 === 0 ? 'ON' : 'OFF',
    }));

    setPhysicalPorts(mockPhysical);
    setDxcStatuses(mockDxc);
  };

  const fetchData = async () => {
    if (!nodeId) return;
    setIsLoading(true);
    setNotification(null);

    try {
      const node = await fetchNodeDetails(nodeId);
      if (!node) throw new Error('Node details not found');

      setNodeData(node);

      const physicalResults = await performSnmpGetStatus(
        node.ip_address,
        node.community,
        node.device_model,
        physicalOidKeys,
        'E1_pot_Status'
      );
      

      if (physicalResults?.mockMode === 1 || physicalResults?.mockMode === true) {
       
       console.log("physicalResults",physicalResults.mockMode );
        setIsMockMode(true);
        generateMockData();
        return;
      }
      else{
      //console.log("physicalResults....",physicalResults );
      setIsMockMode(false);

      setPhysicalPorts(
        physicalOidKeys.map((key) => ({
          link: physicalResults?.results?.[key] === '0' ? 'UP' : 'DOWN',  // ← add .results
        }))
      );

      const updatedDxc = [];
      for (let portNum = 1; portNum <= 8; portNum++) {
        try {
          await setCurrentPort(node.ip_address, node.community, node.device_model, portNum);

          const dxcResults = await performSnmpGetStatus(
            node.ip_address,
            node.community,
            node.device_model,
            dxcFixedOidKeys,
            'dxcStatus'
          );


          updatedDxc.push({
            port: portNum,
            LINK: dxcResults?.results?.['dxcPort1Link'] === '0' ? 'UP' : 'DOWN',   // 0 = UP
            AIS:  dxcResults?.results?.['e1Port1AIS']   === '1' ? 'ON' : 'OFF',    // 1 = ON (keep)
            RALM: dxcResults?.results?.['e1Port1RALM']  === '1' ? 'ON' : 'OFF',    // 1 = ON (keep)
            LOF:  dxcResults?.results?.['e1Port1LOF']   === '1' ? 'ON' : 'OFF',    // 1 = ON (keep)
          });

         // console.log(updatedDxc);

        } catch (err) {
          logger.error(`Failed to fetch DXC port ${portNum}:`, err);
          updatedDxc.push({
            port: portNum,
            LINK: 'DOWN',
            AIS: 'OFF',
            RALM: 'OFF',
            LOF: 'OFF',
          });
        }
      }
      setDxcStatuses(updatedDxc);
    }
    } catch (err) {
      logger.error('Error fetching data:', err);
      setNotification({ message: err.message || 'Failed to fetch data', type: 'error' });
    } finally {
      setIsLoading(false);
      isFetching.current = false;
    }
  };

  const handleRefresh = async () => {
    if (isFetching.current || isPinging || !nodeId) return;

    setIsPinging(true);
    setIsLoading(true);

    try {
      const isReachable = await checkIps(nodeData?.ip_address);
      if (!isReachable) {
        toast.error('Device unreachable !! Please check device connectivity');
        return;
      }

      isFetching.current = true;
      await fetchData();
    } catch (err) {
      logger.error('Refresh error:', err);
    } finally {
      setIsPinging(false);
      setIsLoading(false);
      isFetching.current = false;
    }
  };

  // Initial Fetch
  useEffect(() => {
    if (!nodeId || isFetching.current) return;

    isFetching.current = true;
    document.title = `E1 Port Status`;
    fetchData();
  }, [nodeId]);

  // Filtered Data
  const filteredPhysicalPorts = useMemo(() => {
    return physicalPorts.filter((_, index) => {
      const portNum = index + 1;
      return searchTerm === '' || `Port ${portNum}`.toLowerCase().includes(searchTerm.toLowerCase());
    });
  }, [physicalPorts, searchTerm]);

  const filteredDxcStatuses = useMemo(() => {
    return dxcStatuses.filter((port) => {
      return searchTerm === '' || `Port ${port.port}`.toLowerCase().includes(searchTerm.toLowerCase());
    });
  }, [dxcStatuses, searchTerm]);

  return (
    <div className="p-4 shadow-xl rounded-2xl font-sans relative min-h-screen bg-gray-50">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4 z-20 relative">
        <div className="flex items-center gap-3">
          <h2 className="text-2xl font-semibold">E1 Port Status</h2>
          {isMockMode && (
            <span className="px-3 py-1 text-xs font-bold bg-orange-100 text-orange-700 rounded-full border border-orange-300">
              MOCK MODE
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          {/* Auto Refresh Toggle */}
          <div
            style={{
              width: '60px',
              height: '30px',
              backgroundColor: isAutoRefreshEnabled ? '#22c55e' : '#d1d5db',
              borderRadius: '15px',
              position: 'relative',
              cursor: 'pointer',
              transition: 'background-color 0.3s',
              display: 'flex',
              alignItems: 'center',
              padding: '2px',
            }}
            onClick={() => setIsAutoRefreshEnabled((prev) => !prev)}
            title={isAutoRefreshEnabled ? 'Disable Auto-Refresh' : 'Enable Auto-Refresh'}
          >
            <motion.div
              style={{
                width: '26px',
                height: '26px',
                backgroundColor: 'white',
                borderRadius: '50%',
                boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
              }}
              animate={{ x: isAutoRefreshEnabled ? 30 : 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 20 }}
            />
            <span
              style={{
                position: 'absolute',
                left: isAutoRefreshEnabled ? '8px' : '28px',
                color: isAutoRefreshEnabled ? 'white' : '#4b5563',
                fontSize: '12px',
                fontWeight: '600',
              }}
            >
              {isAutoRefreshEnabled ? 'ON' : 'OFF'}
            </span>
          </div>

          <button
            onClick={handleRefresh}
            disabled={isAutoRefreshEnabled || isPinging || isFetching.current}
            className="p-1.5 rounded-md border border-green-600 bg-green-600 hover:bg-green-700 transition-colors disabled:opacity-50"
          >
            <RefreshCw size={18} className={`text-white ${isLoading || isPinging ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={() => window.close()}
            disabled={isLoading}
            className="p-1.5 rounded-md border border-red-600 bg-red-600 hover:bg-red-700 transition-colors"
          >
            <X size={18} className="text-white" />
          </button>

          <label className="ml-5 font-medium text-gray-600">Status:</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            disabled={isLoading}
            className="border border-gray-200 rounded-lg px-3 py-1 bg-white focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option>All</option>
            <option>ON</option>
            <option>OFF</option>
          </select>
        </div>
      </div>

      {/* Loading Overlay */}
      {isLoading && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl px-10 py-8 shadow-2xl flex flex-col items-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
            <p className="text-lg font-semibold text-gray-800">
              {isMockMode ? 'Loading Mock Data...' : 'Loading E1 Port Status...'}
            </p>
            <p className="text-gray-600 text-sm mt-1">Please wait</p>
          </div>
        </div>
      )}

      {!isLoading && (
        <>
          {notification && (
            <div className={`mb-4 p-3 rounded-md ${
              notification.type === 'success' ? 'bg-green-100 text-green-800' :
              notification.type === 'warning' ? 'bg-yellow-100 text-yellow-800' :
              'bg-red-100 text-red-800'
            }`}>
              {notification.message}
            </div>
          )}

          {/* Node Info */}
          <div className="flex flex-col sm:flex-row justify-between mb-6 text-sm text-gray-600 bg-white p-4 rounded-lg border border-gray-200">
            <p><span className="font-medium">Source Station:</span> {nodeData?.name || `Node ${nodeId}`}</p>
            <p><span className="font-medium">Station IP:</span> {nodeData?.ip_address || 'N/A'}</p>
            <p><span className="font-medium">Last Updated:</span> {new Date().toLocaleString()}</p>
          </div>

          {/* Tables */}
          <div className="space-y-6">
            {/* E1 Link Status */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-400 overflow-hidden">
              <h2 className="text-lg font-bold px-4 py-2 border-b flex items-center gap-2">
                E1 Link Status
                {isMockMode && <span className="text-orange-500 text-sm">● Mock</span>}
              </h2>
              <table className="text-sm w-full">
                <thead className="bg-teal-700 text-white">
                  <tr>
                    <th className="px-4 py-2 border-r w-28"></th>
                    {[...Array(8)].map((_, i) => (
                      <th key={i} className="px-4 py-2 text-center border-r">Port {i + 1}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="px-4 py-2 font-semibold border-r text-center bg-gray-50">LINK</td>
                    {physicalPorts.map((port, idx) => (
                      <td
                        key={idx}
                        className={`px-4 py-2 font-medium border-r border-b border-gray-400 text-center ${
                          port.link === 'UP' ? 'text-green-600' : 'text-red-600'
                        }`}
                      >
                        {port.link}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>

            {/* DXC E1 Streams Status */}
            <div className="bg-white border border-gray-400 rounded-lg overflow-hidden">
              <h2 className="text-lg font-bold px-4 py-2 border-b flex items-center gap-2">
                DXC E1 Streams Status
                {isMockMode && <span className="text-orange-500 text-sm">● Mock</span>}
              </h2>
              <table className="w-full text-sm">
                <thead className="bg-teal-700 text-white sticky top-0">
                  <tr>
                    <th className="px-4 py-2 border-r w-28"></th>
                    {[...Array(8)].map((_, i) => (
                      <th key={i} className="px-4 py-2 text-center border-r">Port {i + 1}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {['LINK', 'AIS', 'RALM', 'LOF'].map((signal) => (
                    <tr key={signal}>
                      <td className="px-4 py-2 font-medium border-r border-b border-gray-400 text-center bg-gray-50">
                        {signal}
                      </td>
                      {dxcStatuses.map((port, idx) => (
                        <td
                          key={idx}
                          className={`px-4 py-2 font-medium border-r border-b border-gray-400 text-center ${
                            port[signal] === 'ON' || port[signal] === 'UP' ? 'text-green-600' : 'text-red-600'
                          }`}
                        >
                          {port[signal]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default E1PortStatus;