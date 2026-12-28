import React, { useEffect, useState, useRef } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { motion } from "framer-motion";
import { useSearchParams } from 'react-router-dom';
import { API_BASE_URL } from '../config';

const Ethernetstatus_5040 = () => {
  const [searchParams] = useSearchParams();
  const nodeId = searchParams.get('node');

  // ================= STATE =================
  const [portStatus, setPortStatus] = useState({
    eth_link1: null,
    eth_link2: null,
    eth_link3: null,
    eth_link4: null,
    eth_speed1: null,
    eth_speed2: null,
    eth_speed3: null,
    eth_speed4: null,
  });

  const [nodeData, setNodeData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isAutoRefreshEnabled, setIsAutoRefreshEnabled] = useState(true);
  const [notification, setNotification] = useState(null);

  const isFetching = useRef(false);

  // ================= HELPERS =================
  const ipv4Regex =
    /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

  const fetchNodeDetails = async (nodeId) => {
    const res = await fetch(
      `${API_BASE_URL}/api/hierarchical-data/${nodeId}`,
      { credentials: 'include' }
    );
    if (!res.ok) throw new Error('Failed to fetch node details');
    return res.json();
  };

  const pollSnmpData = async (ip, community, deviceType) => {
    if (!ip || !ipv4Regex.test(ip)) throw new Error('Invalid IP address');
    if (!community) throw new Error('Missing community');

    // ---- LINK STATUS ----
    const linkRes = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ip,
        community,
        deviceType,
        category: 'eth_link',
        oidKeys: ['eth_link1', 'eth_link2', 'eth_link3', 'eth_link4'],
      }),
    });
    const linkData = await linkRes.json();

    // ---- SPEED ----
    const speedRes = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ip,
        community,
        deviceType,
        category: 'eth_speed',
        oidKeys: ['eth_speed1', 'eth_speed2', 'eth_speed3', 'eth_speed4'],
      }),
    });
    const speedData = await speedRes.json();

    return {
      eth_link1: linkData.results?.eth_link1 === '1' ? 'up' : 'down',
      eth_link2: linkData.results?.eth_link2 === '1' ? 'up' : 'down',
      eth_link3: linkData.results?.eth_link3 === '1' ? 'up' : 'down',
      eth_link4: linkData.results?.eth_link4 === '1' ? 'up' : 'down',

      eth_speed1: speedData.results?.eth_speed1 === '1' ? 100 : 0,
      eth_speed2: speedData.results?.eth_speed2 === '1' ? 100 : 0,
      eth_speed3: speedData.results?.eth_speed3 === '1' ? 100 : 0,
      eth_speed4: speedData.results?.eth_speed4 === '1' ? 100 : 0,
    };
  };

  // ================= LOAD DATA =================
  const loadData = async () => {
    if (!nodeId || isFetching.current) return;

    isFetching.current = true;
    setIsLoading(true);
    setNotification(null);

    try {
      const node = await fetchNodeDetails(nodeId);
      setNodeData(node);

      const status = await pollSnmpData(node.ip_address, node.community, node.device_model);
      setPortStatus(status);
    } catch (err) {
      console.error('Failed to fetch SNMP data', err);
      setNotification({ type: "error", message: "Failed to load port status. Please try again." });
    } finally {
      isFetching.current = false;
      setIsLoading(false);
    }
  };

  // Initial load + Auto Refresh
  useEffect(() => {
    loadData();

    let interval;
    if (isAutoRefreshEnabled) {
      interval = setInterval(loadData, 5000);
    }

    return () => clearInterval(interval);
  }, [nodeId, isAutoRefreshEnabled]);

  // Manual Refresh
  const handleRefresh = async () => {
    if (isAutoRefreshEnabled) return;
    await loadData();
  };

  const handleClose = () => window.history.back();

  // ================= UI HELPERS =================
  const getStatusDisplay = (status) => {
    if (status === 'up') return { text: 'Up', color: 'text-green-400' };
    if (status === 'down') return { text: 'Down', color: 'text-red-500' };
    return { text: '—', color: 'text-gray-500' };
  };

  const getCopperColors = (status) => {
    if (status === 'up') {
      return { outer: '#07D100', inner: '#00FF00', stroke: '#16a34a' };
    }
    if (status === 'down') {
      return { outer: '#ef4444', inner: '#FF0000', stroke: '#dc2626' };
    }
    return { outer: '#9a9a9a', inner: '#1a1a1a', stroke: '#1a1a1a' };
  };

  const portSpeeds = {
    optical1: portStatus.eth_speed1 !== null ? `${portStatus.eth_speed1} Mbps` : '—',
    optical2: portStatus.eth_speed2 !== null ? `${portStatus.eth_speed2} Mbps` : '—',
    copper1: portStatus.eth_speed3 !== null ? `${portStatus.eth_speed3} Mbps` : '—',
    copper2: portStatus.eth_speed4 !== null ? `${portStatus.eth_speed4} Mbps` : '—',
  };

  return (
    <div className="min-h-screen bg-gray-50 text-white flex flex-col items-center">
      <div className="w-full max-w-4xl mx-auto mt-8 px-4">

        {/* ==================== MODERN HEADER ==================== */}
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-semibold text-gray-800">Ethernet Port Status</h2>

          <div className="flex items-center gap-4">
            {/* Auto Refresh Toggle */}
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-gray-700">Auto Refresh</label>
              <div
                style={{
                  width: '60px', height: '30px',
                  backgroundColor: isAutoRefreshEnabled ? '#22c55e' : '#d1d5db',
                  borderRadius: '15px', position: 'relative', cursor: 'pointer'
                }}
                onClick={() => setIsAutoRefreshEnabled((prev) => !prev)}
              >
                <motion.div
                  style={{ width: '26px', height: '26px', backgroundColor: 'white', borderRadius: '50%' }}
                  animate={{ x: isAutoRefreshEnabled ? 32 : 2 }}
                  transition={{ type: 'spring', stiffness: 300 }}
                />
              </div>
            </div>

            <button
              onClick={handleRefresh}
              disabled={isLoading || isAutoRefreshEnabled}
              className="p-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition"
            >
              <RefreshCw size={20} className={isLoading ? "animate-spin" : ""} />
            </button>

            <button
              onClick={() => window.close()}
              className="p-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Notification */}
        {notification && (
          <div className={`mb-4 p-3 rounded-lg ${
            notification.type === 'error' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
          }`}>
            {notification.message}
          </div>
        )}

        {/* Info Bar */}
        <div className="flex justify-between text-sm mb-6 text-gray-600 bg-white p-4 rounded-lg border shadow-sm">
          <p><span className="font-medium">Source Station:</span> {nodeData?.name || `Node ${nodeId}`}</p>
          <p><span className="font-medium">IP:</span> {nodeData?.ip_address || 'N/A'}</p>
          <p><span className="font-medium">Last Updated:</span> {new Date().toLocaleString()}</p>
        </div>

        {/* ==================== BACK PANEL SVG ==================== */}
        <div className="bg-gray-800 rounded-xl p- border border-gray-700">
          <svg viewBox="0 0 1400 340" className="w-full h-auto">
            <defs>
              <linearGradient id="panelGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#e8e8e8" />
                <stop offset="100%" stopColor="#c8c8c8" />
              </linearGradient>
              <filter id="shadow">
                <feDropShadow dx="2" dy="2" stdDeviation="3" floodOpacity="0.3"/>
              </filter>
              <filter id="sfpShadow">
                <feDropShadow dx="2" dy="3" stdDeviation="3" floodOpacity="0.35"/>
              </filter>
              <linearGradient id="silverGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f8f9fa" />
                <stop offset="20%" stopColor="#e9ecef" />
                <stop offset="50%" stopColor="#dee2e6" />
                <stop offset="80%" stopColor="#adb5bd" />
                <stop offset="100%" stopColor="#868e96" />
              </linearGradient>
            </defs>

            <rect x="20" y="20" width="1360" height="300" fill="url(#panelGradient)" stroke="#999" strokeWidth="2" rx="8" />
            <text x="700" y="60" fontSize="22" fontWeight="600" fontFamily="Arial" textAnchor="middle" fill="#2a2a2a">
              Designed &amp; Manufactured with Pride in INDIA
            </text>

            {/* Power section */}
            <text x="140" y="95" fontSize="26" fontWeight="bold" textAnchor="middle" fill="#1a1a1a">110V DC</text>
            <text x="90" y="130" fontSize="28" fontWeight="bold" textAnchor="middle" fill="#1a1a1a">+</text>
            <text x="140" y="130" fontSize="28" fontWeight="bold" textAnchor="middle" fill="#1a1a1a">E</text>
            <text x="190" y="130" fontSize="28" fontWeight="bold" textAnchor="middle" fill="#1a1a1a">−</text>
            <rect x="80" y="150" width="120" height="80" fill="#d97449" stroke="#8b4513" strokeWidth="2" rx="4" />
            <rect x="95" y="165" width="25" height="25" fill="#2a2a2a" rx="2" />
            <rect x="130" y="165" width="25" height="25" fill="#2a2a2a" rx="2" />
            <rect x="165" y="165" width="25" height="25" fill="#2a2a2a" rx="2" />
            <circle cx="107.5" cy="210" r="10" fill="#5a3a2a" stroke="#2a2a2a" strokeWidth="1.5" />
            <circle cx="142.5" cy="210" r="10" fill="#5a3a2a" stroke="#2a2a2a" strokeWidth="1.5" />
            <circle cx="177.5" cy="210" r="10" fill="#5a3a2a" stroke="#2a2a2a" strokeWidth="1.5" />

            <text x="260" y="150" fontSize="20" fontWeight="bold" fill="#2a2a2a">
              <tspan x="260" dy="0">P</tspan><tspan x="260" dy="24">O</tspan><tspan x="260" dy="24">W</tspan>
              <tspan x="260" dy="24">E</tspan><tspan x="260" dy="24">R</tspan>
            </text>
            <rect x="310" y="130" width="90" height="90" fill="#3a3a3a" stroke="#1a1a1a" strokeWidth="2" rx="6" />
            <rect x="322" y="142" width="66" height="66" fill="#c73e3e" stroke="#1a1a1a" strokeWidth="2" rx="4" />
            <circle cx="355" cy="175" r="8" fill="#ffffff" opacity="0.3" />
            <text x="355" y="255" fontSize="18" fontWeight="bold" textAnchor="middle" fill="#2a2a2a">ON</text>

            {/* Dynamic Copper Ports */}
            {[
              { label: 'COPPER 1', x: 520, statusKey: 'eth_link1' },
              { label: 'COPPER 2', x: 690, statusKey: 'eth_link2' },
              { label: 'COPPER 3', x: 860, statusKey: 'eth_link3' },
              { label: 'COPPER 4', x: 1030, statusKey: 'eth_link4' }
            ].map((copper) => {
              const colors = getCopperColors(portStatus[copper.statusKey]);
              return (
                <g key={copper.label}>
                  <text x={copper.x} y="95" fontSize="18" fontWeight="bold" textAnchor="middle" fill="#2a2a2a">
                    {copper.label}
                  </text>
                  <circle cx={copper.x} cy="165" r="48" fill={colors.outer} stroke={colors.stroke} strokeWidth="3" />
                  <circle cx={copper.x} cy="165" r="45" fill={colors.inner} />
                </g>
              );
            })}

            {/* Console & RJ45 */}
            <text x="1190" y="95" fontSize="18" fontWeight="bold" textAnchor="middle" fill="#2a2a2a">CONSOLE</text>
            <text x="1190" y="115" fontSize="14" fill="#4a4a4a" textAnchor="middle">115200/8.N.1</text>
            <rect x="1145" y="140" width="90" height="70" fill="#8a8a8a" stroke="#4a4a4a" strokeWidth="2" rx="4" />
            <rect x="1152" y="147" width="76" height="56" fill="#2a2a2a" stroke="#1a1a1a" strokeWidth="1" rx="2" />
            <rect x="1160" y="155" width="60" height="8" fill="#d4af37" />
            <line x1="1165" y1="155" x2="1165" y2="163" stroke="#1a1a1a" strokeWidth="1" />
            <line x1="1172" y1="155" x2="1172" y2="163" stroke="#1a1a1a" strokeWidth="1" />
            <line x1="1179" y1="155" x2="1179" y2="163" stroke="#1a1a1a" strokeWidth="1" />
            <line x1="1186" y1="155" x2="1186" y2="163" stroke="#1a1a1a" strokeWidth="1" />
            <line x1="1193" y1="155" x2="1193" y2="163" stroke="#1a1a1a" strokeWidth="1" />
            <line x1="1200" y1="155" x2="1200" y2="163" stroke="#1a1a1a" strokeWidth="1" />
            <line x1="1207" y1="155" x2="1207" y2="163" stroke="#1a1a1a" strokeWidth="1" />
            <line x1="1214" y1="155" x2="1214" y2="163" stroke="#1a1a1a" strokeWidth="1" />
            <rect x="1165" y="175" width="50" height="20" fill="#1a1a1a" rx="2" />
          </svg>
        </div>

        {/* PORT STATUS TABLE */}
        <div className="w-full max-w-4xl mx-auto mt-10 px-4 mb-10">
          <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-teal-700 text-white">
                    <th className="px-6 py-4 text-left font-semibold "></th>
                    {[
                      { title: 'Port 1', sub: 'Copper 1' },
                      { title: 'Port 2', sub: 'Copper 2' },
                      { title: 'Port 3', sub: 'Copper 3' },
                      { title: 'Port 4', sub: 'Copper 4' },
                    ].map((p) => (
                      <th
                        key={p.title}
                        className="px-6 py-4 text-center font-semibold "
                      >
                        {p.title}
                        <div className="text-xs font-normal ">{p.sub}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {/* Link Status */}
                  <tr className="border-b border-gray-100 hover:bg-gray-50 transition">
                    <td className="px-6 py-4 font-medium text-gray-900">Link Status</td>
                    {[
                      portStatus.eth_link1,
                      portStatus.eth_link2,
                      portStatus.eth_link3,
                      portStatus.eth_link4
                    ].map((status, idx) => {
                      const display = getStatusDisplay(status);
                      return (
                        <td
                          key={idx}
                          className={`px-6 py-4 text-center font-semibold ${display.color}`}
                        >
                          {display.text}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Speed */}
                  <tr className="hover:bg-gray-50 transition">
                    <td className="px-6 py-4 font-medium text-gray-900">Speed</td>
                    <td className="px-6 py-4 text-center text-gray-700">{portSpeeds.optical1}</td>
                    <td className="px-6 py-4 text-center text-gray-700">{portSpeeds.optical2}</td>
                    <td className="px-6 py-4 text-center text-gray-700">{portSpeeds.copper1}</td>
                    <td className="px-6 py-4 text-center text-gray-700">{portSpeeds.copper2}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* ACTION BUTTONS */}
        {/* <div className="w-full max-w-4xl mx-auto mt-6 px-4 mb-8 flex justify-end gap-4">
          <button
            onClick={handleRefresh}
            className="px-6 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 transition shadow"
          >
            Refresh
          </button>
          <button
            onClick={handleClose}
            className="px-6 py-2 rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 transition shadow"
          >
            Close
          </button>
        </div> */}
      </div>
    </div>
  );
};

export default Ethernetstatus_5040;

// import { useEffect, useState, useRef } from 'react';
// import { useSearchParams } from 'react-router-dom';
// import { API_BASE_URL } from '../config';

// const Ethernetstatus_5040 = () => {
//   const [searchParams] = useSearchParams();
//   const nodeId = searchParams.get('node');

//   // ================= STATE =================
//   const [portStatus, setPortStatus] = useState({
//   eth_link1: null,
//   eth_link2: null,
//   eth_link3: null,
//   eth_link4: null,
//   eth_speed1: null,
//   eth_speed2: null,
//   eth_speed3: null,
//   eth_speed4: null,
// });


//   const isFetching = useRef(false);

//   // ================= HELPERS =================
//   const ipv4Regex =
//     /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

//   const fetchNodeDetails = async (nodeId) => {
//     const res = await fetch(
//       `${API_BASE_URL}/api/hierarchical-data/${nodeId}`,
//       { credentials: 'include' }
//     );
//     if (!res.ok) throw new Error('Failed to fetch node details');
//     return res.json();
//   };

//   const pollSnmpData = async (ip, community, deviceType) => {
//   if (!ip || !ipv4Regex.test(ip)) {
//     throw new Error('Invalid IP address');
//   }
//   if (!community) {
//     throw new Error('Missing community');
//   }

//   // ---- LINK STATUS ----
//   const linkRes = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
//     method: 'POST',
//     credentials: 'include',
//     headers: { 'Content-Type': 'application/json' },
//     body: JSON.stringify({
//       ip,
//       community,
//       deviceType,
//       category: 'eth_link',
//       oidKeys: ['eth_link1', 'eth_link2', 'eth_link3', 'eth_link4'],
//     }),
//   });

//   const linkData = await linkRes.json();

//   // ---- SPEED ----
//   const speedRes = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
//     method: 'POST',
//     credentials: 'include',
//     headers: { 'Content-Type': 'application/json' },
//     body: JSON.stringify({
//       ip,
//       community,
//       deviceType,
//       category: 'eth_speed',
//       oidKeys: ['eth_speed1', 'eth_speed2', 'eth_speed3', 'eth_speed4'],
//     }),
//   });

//   const speedData = await speedRes.json();

//   return {
//     eth_link1: linkData.results?.eth_link1 === '1' ? 'up' : 'down',
//     eth_link2: linkData.results?.eth_link2 === '1' ? 'up' : 'down',
//     eth_link3: linkData.results?.eth_link3 === '1' ? 'up' : 'down',
//     eth_link4: linkData.results?.eth_link4 === '1' ? 'up' : 'down',

//     eth_speed1: speedData.results?.eth_speed1 === '1' ? 100 : 0,
//     eth_speed2: speedData.results?.eth_speed2 === '1' ? 100 : 0,
//     eth_speed3: speedData.results?.eth_speed3 === '1' ? 100 : 0,
//     eth_speed4: speedData.results?.eth_speed4 === '1' ? 100 : 0,
//   };
// };


//   // ================= EFFECT =================
//   useEffect(() => {
//     if (!nodeId || isFetching.current) return;
//     isFetching.current = true;

//     const fetchPortStatus = async () => {
//       try {
//         const node = await fetchNodeDetails(nodeId);

//         const status = await pollSnmpData(
//           node.ip_address,     // ✅ CORRECT COLUMN
//           node.community,
//           node.device_model
//         );

//         setPortStatus(status);
//       } catch (err) {
//         console.error('Failed to fetch SNMP data', err);
//         setPortStatus({
//           eth_link1: null,
//           eth_link2: null,
//           eth_link3: null,
//           eth_link4: null,
//           eth_speed1: null,
//           eth_speed2: null,
//           eth_speed3: null,
//           eth_speed4: null,
//         });
//       } finally {
//         isFetching.current = false;
//       }
//     };

//     fetchPortStatus();
//     const interval = setInterval(fetchPortStatus, 5000);

//     return () => clearInterval(interval);
//   }, [nodeId]);

//   // ================= UI HELPERS =================
//   const getStatusDisplay = (status) => {
//     if (status === 'up') return { text: 'Up', color: 'text-green-400' };
//     if (status === 'down') return { text: 'Down', color: 'text-red-500' };
//     return { text: '—', color: 'text-gray-500' };
//   };

//   const getOpticalFill = (status) => {
//     if (status === 'up') return '#00FF00';
//     if (status === 'down') return '#FF0000';
//     return 'url(#silverGradient)';
//   };

//   const getOpticalStroke = (status) => {
//     if (status === 'up') return '#16a34a';
//     if (status === 'down') return '#dc2626';
//     return '#555';
//   };

//   const getCopperColors = (status) => {
//     if (status === 'up') {
//       return { outer: '#07D100', inner: '#00FF00', stroke: '#16a34a' };
//     }
//     if (status === 'down') {
//       return { outer: '#ef4444', inner: '#FF0000', stroke: '#dc2626' };
//     }
//     return { outer: '#9a9a9a', inner: '#1a1a1a', stroke: '#1a1a1a' };
//   };

//   const portSpeeds = {
//   optical1: portStatus.eth_speed1 !== null ? `${portStatus.eth_speed1} Mbps` : '—',
//   optical2: portStatus.eth_speed2 !== null ? `${portStatus.eth_speed2} Mbps` : '—',
//   copper1:  portStatus.eth_speed3 !== null ? `${portStatus.eth_speed3} Mbps` : '—',
//   copper2:  portStatus.eth_speed4 !== null ? `${portStatus.eth_speed4} Mbps` : '—',
// };


//   // ================= ACTIONS =================
//   const handleRefresh = async () => {
//     if (!nodeId || isFetching.current) return;
//     isFetching.current = true;

//     try {
//       const node = await fetchNodeDetails(nodeId);
//       const status = await pollSnmpData(
//         node.ip_address,
//         node.community,
//         node.device_model
//       );
//       setPortStatus(status);
//     } catch (err) {
//       console.error('Refresh failed', err);
//     } finally {
//       isFetching.current = false;
//     }
//   };

//   const handleClose = () => window.history.back();

//   return (
//     <div className="min-h-screen  text-white flex flex-col items-center">
//       {/* ==================== BACK PANEL SVG ==================== */}
//       <div className="w-full max-w-4xl mx-auto mt-8 px-4">
//         <div className="bg-gray-800 rounded-xl  p- border border-gray-700">
//           <svg viewBox="0 0 1400 340" className="w-full h-auto">
//             {/* === DEFS === */}
//             <defs>
//               <linearGradient id="panelGradient" x1="0%" y1="0%" x2="0%" y2="100%">
//                 <stop offset="0%" stopColor="#e8e8e8" />
//                 <stop offset="100%" stopColor="#c8c8c8" />
//               </linearGradient>
//               <filter id="shadow">
//                 <feDropShadow dx="2" dy="2" stdDeviation="3" floodOpacity="0.3"/>
//               </filter>
//               <filter id="sfpShadow">
//                 <feDropShadow dx="2" dy="3" stdDeviation="3" floodOpacity="0.35"/>
//               </filter>
//               <linearGradient id="silverGradient" x1="0%" y1="0%" x2="100%" y2="100%">
//                 <stop offset="0%" stopColor="#f8f9fa" />
//                 <stop offset="20%" stopColor="#e9ecef" />
//                 <stop offset="50%" stopColor="#dee2e6" />
//                 <stop offset="80%" stopColor="#adb5bd" />
//                 <stop offset="100%" stopColor="#868e96" />
//               </linearGradient>
//             </defs>

//             {/* Panel base */}
//             <rect x="20" y="20" width="1360" height="300" fill="url(#panelGradient)" stroke="#999" strokeWidth="2" rx="8" />
//             <text x="700" y="60" fontSize="22" fontWeight="600" fontFamily="Arial" textAnchor="middle" fill="#2a2a2a">
//               Designed &amp; Manufactured with Pride in INDIA
//             </text>

//             {/* Power section */}
//             <text x="140" y="95" fontSize="26" fontWeight="bold" textAnchor="middle" fill="#1a1a1a">110V DC</text>
//             <text x="90" y="130" fontSize="28" fontWeight="bold" textAnchor="middle" fill="#1a1a1a">+</text>
//             <text x="140" y="130" fontSize="28" fontWeight="bold" textAnchor="middle" fill="#1a1a1a">E</text>
//             <text x="190" y="130" fontSize="28" fontWeight="bold" textAnchor="middle" fill="#1a1a1a">−</text>
//             <rect x="80" y="150" width="120" height="80" fill="#d97449" stroke="#8b4513" strokeWidth="2" rx="4" />
//             <rect x="95" y="165" width="25" height="25" fill="#2a2a2a" rx="2" />
//             <rect x="130" y="165" width="25" height="25" fill="#2a2a2a" rx="2" />
//             <rect x="165" y="165" width="25" height="25" fill="#2a2a2a" rx="2" />
//             <circle cx="107.5" cy="210" r="10" fill="#5a3a2a" stroke="#2a2a2a" strokeWidth="1.5" />
//             <circle cx="142.5" cy="210" r="10" fill="#5a3a2a" stroke="#2a2a2a" strokeWidth="1.5" />
//             <circle cx="177.5" cy="210" r="10" fill="#5a3a2a" stroke="#2a2a2a" strokeWidth="1.5" />

//             <text x="260" y="150" fontSize="20" fontWeight="bold" fill="#2a2a2a">
//               <tspan x="260" dy="0">P</tspan><tspan x="260" dy="24">O</tspan><tspan x="260" dy="24">W</tspan>
//               <tspan x="260" dy="24">E</tspan><tspan x="260" dy="24">R</tspan>
//             </text>
//             <rect x="310" y="130" width="90" height="90" fill="#3a3a3a" stroke="#1a1a1a" strokeWidth="2" rx="6" />
//             <rect x="322" y="142" width="66" height="66" fill="#c73e3e" stroke="#1a1a1a" strokeWidth="2" rx="4" />
//             <circle cx="355" cy="175" r="8" fill="#ffffff" opacity="0.3" />
//             <text x="355" y="255" fontSize="18" fontWeight="bold" textAnchor="middle" fill="#2a2a2a">ON</text>

//             {/* Dynamic Optical Ports */}
//             {/* {[0, 1].map((port) => {
//               const baseX = 520 + port * 170;
//               const status = port === 0 ? portStatus.eth_link1 : portStatus.eth_link2;
//               // return (
//               //   <g key={`sfp-${port}`} filter="url(#sfpShadow)">
//               //     <rect x={baseX - 50} y="120" width="120" height="100" rx="7"
//               //       fill={getOpticalFill(status)} stroke={getOpticalStroke(status)} strokeWidth="2.5"/>
//               //     <text x={baseX} y="98" fontSize="19" fill="#111" textAnchor="middle" fontWeight="bold">
//               //       OPTICAL {port + 1}
//               //     </text>
//               //   </g>
//               // );
//             })} */}

//             {/* Dynamic Copper Ports */}
//             {[
//               { label: 'COPPER 1', x: 520, statusKey: 'eth_link1' },
//           { label: 'COPPER 2', x: 690, statusKey: 'eth_link2' },
//           { label: 'COPPER 3', x: 860, statusKey: 'eth_link3' },
//           { label: 'COPPER 4', x: 1030, statusKey: 'eth_link4' }
//             ].map((copper) => {
//               const colors = getCopperColors(portStatus[copper.statusKey]);
//               return (
//                 <g key={copper.label}>
//                   <text x={copper.x} y="95" fontSize="18" fontWeight="bold" textAnchor="middle" fill="#2a2a2a">
//                     {copper.label}
//                   </text>
//                   <circle cx={copper.x} cy="165" r="48" fill={colors.outer} stroke={colors.stroke} strokeWidth="3" />
//                   <circle cx={copper.x} cy="165" r="45" fill={colors.inner} />
//                 </g>
//               );
//             })}

//             {/* Console & RJ45 */}
//             <text x="1190" y="95" fontSize="18" fontWeight="bold" textAnchor="middle" fill="#2a2a2a">CONSOLE</text>
//             <text x="1190" y="115" fontSize="14" fill="#4a4a4a" textAnchor="middle">115200/8.N.1</text>
//             <rect x="1145" y="140" width="90" height="70" fill="#8a8a8a" stroke="#4a4a4a" strokeWidth="2" rx="4" />
//             <rect x="1152" y="147" width="76" height="56" fill="#2a2a2a" stroke="#1a1a1a" strokeWidth="1" rx="2" />
//             <rect x="1160" y="155" width="60" height="8" fill="#d4af37" />
//             <line x1="1165" y1="155" x2="1165" y2="163" stroke="#1a1a1a" strokeWidth="1" />
//             <line x1="1172" y1="155" x2="1172" y2="163" stroke="#1a1a1a" strokeWidth="1" />
//             <line x1="1179" y1="155" x2="1179" y2="163" stroke="#1a1a1a" strokeWidth="1" />
//             <line x1="1186" y1="155" x2="1186" y2="163" stroke="#1a1a1a" strokeWidth="1" />
//             <line x1="1193" y1="155" x2="1193" y2="163" stroke="#1a1a1a" strokeWidth="1" />
//             <line x1="1200" y1="155" x2="1200" y2="163" stroke="#1a1a1a" strokeWidth="1" />
//             <line x1="1207" y1="155" x2="1207" y2="163" stroke="#1a1a1a" strokeWidth="1" />
//             <line x1="1214" y1="155" x2="1214" y2="163" stroke="#1a1a1a" strokeWidth="1" />
//             <rect x="1165" y="175" width="50" height="20" fill="#1a1a1a" rx="2" />
//           </svg>
//         </div>
//       </div>

    
//      {/* ==================== PORT STATUS TABLE ==================== */}
// <div className="w-full max-w-4xl mx-auto mt-10 px-4 mb-10">
//   <div className="bg-white rounded-xl shadow-lg border border-gray-200">
   

//     <div className="overflow-x-auto">
//       <table className="w-full border-collapse text-sm">
//         <thead>
//           <tr className="bg-gray-50 border-b border-gray-200">
//             <th className="px-6 py-4 text-left font-semibold text-gray-700">
              
//             </th>

//             {[
//               { title: 'Port 1', sub: 'Copper 1' },
//               { title: 'Port 2', sub: 'Copper 2' },
//               { title: 'Port 3', sub: 'Copper 3' },
//               { title: 'Port 4', sub: 'Copper 4' },
//             ].map((p) => (
//               <th
//                 key={p.title}
//                 className="px-6 py-4 text-center font-semibold text-gray-700"
//               >
//                 {p.title}
//                 <div className="text-xs font-normal text-gray-500">
//                   {p.sub}
//                 </div>
//               </th>
//             ))}
//           </tr>
//         </thead>

//         <tbody>
//           {/* Link Status */}
//           <tr className="border-b border-gray-100 hover:bg-gray-50 transition">
//             <td className="px-6 py-4 font-medium text-gray-900">
//               Link Status
//             </td>

//             {[ 
//               portStatus.eth_link1,
//               portStatus.eth_link2,
//               portStatus.eth_link3,
//               portStatus.eth_link4
//             ].map((status, idx) => {
//               const display = getStatusDisplay(status);
//               return (
//                 <td
//                   key={idx}
//                   className={`px-6 py-4 text-center font-semibold ${display.color}`}
//                 >
//                   {display.text}
//                 </td>
//               );
//             })}
//           </tr>

//           {/* Speed */}
//           <tr className="hover:bg-gray-50 transition">
//             <td className="px-6 py-4 font-medium text-gray-900">
//               Speed
//             </td>
//             <td className="px-6 py-4 text-center text-gray-700">
//               {portSpeeds.optical1}
//             </td>
//             <td className="px-6 py-4 text-center text-gray-700">
//               {portSpeeds.optical2}
//             </td>
//             <td className="px-6 py-4 text-center text-gray-700">
//               {portSpeeds.copper1}
//             </td>
//             <td className="px-6 py-4 text-center text-gray-700">
//               {portSpeeds.copper2}
//             </td>
//           </tr>
//         </tbody>
//       </table>
//     </div>
//   </div>
// </div>
// {/* ==================== ACTION BUTTONS ==================== */}
// <div className="w-full max-w-4xl mx-auto mt-6 px-4 mb-8 flex justify-end gap-4">
  
//   {/* Refresh Button */}
//   <button
//     onClick={handleRefresh}
//     className="px-6 py-2 rounded-lg bg-blue-600 text-white font-medium
//                hover:bg-blue-700 transition shadow"
//   >
//     Refresh
//   </button>

//   {/* Close Button */}
//   <button
//     onClick={handleClose}
//     className="px-6 py-2 rounded-lg bg-red-600 text-white font-medium
//                hover:bg-red-700 transition shadow"
//   >
//     Close
//   </button>

// </div>


//     </div>
//   );
// };

// export default Ethernetstatus_5040;

