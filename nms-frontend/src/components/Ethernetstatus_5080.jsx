import React, { useEffect, useState, useRef } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { motion } from "framer-motion";
import { useSearchParams } from 'react-router-dom';
import { API_BASE_URL } from '../config';

const Ethernetstatus_5080 = () => {
  const [searchParams] = useSearchParams();
  const nodeId = searchParams.get('node');

  // ================= STATE =================
  const [portStatus, setPortStatus] = useState({
    eth_link1: null, eth_link2: null, eth_link3: null, eth_link4: null,
    eth_link5: null, eth_link6: null, eth_link7: null, eth_link8: null,

    eth_speed1: null, eth_speed2: null, eth_speed3: null, eth_speed4: null,
    eth_speed5: null, eth_speed6: null, eth_speed7: null, eth_speed8: null,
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
        ip, community, deviceType,
        category: 'eth_link',
        oidKeys: ['eth_link1','eth_link2','eth_link3','eth_link4','eth_link5','eth_link6','eth_link7','eth_link8'],
      }),
    });
    const linkData = await linkRes.json();

    // ---- SPEED ----
    const speedRes = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ip, community, deviceType,
        category: 'eth_speed',
        oidKeys: ['eth_speed1','eth_speed2','eth_speed3','eth_speed4','eth_speed5','eth_speed6','eth_speed7','eth_speed8'],
      }),
    });
    const speedData = await speedRes.json();

    return {
      eth_link1: linkData.results?.eth_link1 === '1' ? 'up' : 'down',
      eth_link2: linkData.results?.eth_link2 === '1' ? 'up' : 'down',
      eth_link3: linkData.results?.eth_link3 === '1' ? 'up' : 'down',
      eth_link4: linkData.results?.eth_link4 === '1' ? 'up' : 'down',
      eth_link5: linkData.results?.eth_link5 === '1' ? 'up' : 'down',
      eth_link6: linkData.results?.eth_link6 === '1' ? 'up' : 'down',
      eth_link7: linkData.results?.eth_link7 === '1' ? 'up' : 'down',
      eth_link8: linkData.results?.eth_link8 === '1' ? 'up' : 'down',

      eth_speed1: speedData.results?.eth_speed1 === '1' ? 100 : 0,
      eth_speed2: speedData.results?.eth_speed2 === '1' ? 100 : 0,
      eth_speed3: speedData.results?.eth_speed3 === '1' ? 100 : 0,
      eth_speed4: speedData.results?.eth_speed4 === '1' ? 100 : 0,
      eth_speed5: speedData.results?.eth_speed5 === '1' ? 100 : 0,
      eth_speed6: speedData.results?.eth_speed6 === '1' ? 100 : 0,
      eth_speed7: speedData.results?.eth_speed7 === '1' ? 100 : 0,
      eth_speed8: speedData.results?.eth_speed8 === '1' ? 100 : 0,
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
    copper1: portStatus.eth_speed1 !== null ? `${portStatus.eth_speed1} Mbps` : '—',
    copper2: portStatus.eth_speed2 !== null ? `${portStatus.eth_speed2} Mbps` : '—',
    copper3: portStatus.eth_speed3 !== null ? `${portStatus.eth_speed3} Mbps` : '—',
    copper4: portStatus.eth_speed4 !== null ? `${portStatus.eth_speed4} Mbps` : '—',
    copper5: portStatus.eth_speed5 !== null ? `${portStatus.eth_speed5} Mbps` : '—',
    copper6: portStatus.eth_speed6 !== null ? `${portStatus.eth_speed6} Mbps` : '—',
    copper7: portStatus.eth_speed7 !== null ? `${portStatus.eth_speed7} Mbps` : '—',
    copper8: portStatus.eth_speed8 !== null ? `${portStatus.eth_speed8} Mbps` : '—',
  };

  return (
    <div className="min-h-screen bg-gray-50 text-white flex flex-col items-center pb-12">
      <div className="w-full max-w-6xl mx-auto mt-8 px-4">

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

        {/* ==================== YOUR ORIGINAL CONTENT (Unchanged) ==================== */}

        {/* BACK PANEL SVG */}
        <div className="bg-gray-800 rounded-xl p- border border-gray-700 shadow-2xl">
          <svg viewBox="0 0 1600 380" className="w-full h-auto">
            <defs>
              <linearGradient id="panelGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#e8e8e8" />
                <stop offset="100%" stopColor="#c8c8c8" />
              </linearGradient>
            </defs>

            <rect x="20" y="20" width="1560" height="340" fill="url(#panelGradient)" stroke="#999" strokeWidth="2" rx="10" />

            <text x="800" y="60" fontSize="24" fontWeight="600" fontFamily="Arial" textAnchor="middle" fill="#2a2a2a">
              Designed &amp; Manufactured with Pride in INDIA
            </text>

            {/* Power Section */}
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

            {/* 8 Copper Ports */}
            {[
              { label: 'COPPER 1', x: 520, key: 'eth_link1' },
              { label: 'COPPER 2', x: 640, key: 'eth_link2' },
              { label: 'COPPER 3', x: 760, key: 'eth_link3' },
              { label: 'COPPER 4', x: 880, key: 'eth_link4' },
              { label: 'COPPER 5', x: 1000, key: 'eth_link5' },
              { label: 'COPPER 6', x: 1120, key: 'eth_link6' },
              { label: 'COPPER 7', x: 1240, key: 'eth_link7' },
              { label: 'COPPER 8', x: 1360, key: 'eth_link8' },
            ].map((port) => {
              const colors = getCopperColors(portStatus[port.key]);
              return (
                <g key={port.label}>
                  <text x={port.x} y="100" fontSize="18" fontWeight="bold" textAnchor="middle" fill="#2a2a2a">
                    {port.label}
                  </text>
                  <circle cx={port.x} cy="190" r="48" fill={colors.outer} stroke={colors.stroke} strokeWidth="3" />
                  <circle cx={port.x} cy="190" r="45" fill={colors.inner} />
                </g>
              );
            })}

            {/* Console Port */}
            <text x="1500" y="110" fontSize="18" fontWeight="bold" textAnchor="middle" fill="#2a2a2a">CONSOLE</text>
            <text x="1500" y="130" fontSize="14" fill="#4a4a4a" textAnchor="middle">115200/8.N.1</text>
            <rect x="1455" y="150" width="90" height="70" fill="#8a8a8a" stroke="#4a4a4a" strokeWidth="2" rx="4" />
            <rect x="1462" y="157" width="76" height="56" fill="#2a2a2a" rx="2" />
            <rect x="1470" y="165" width="60" height="8" fill="#d4af37" />
            {[1475, 1482, 1489, 1496, 1503, 1510, 1517, 1524].map(pinX => (
              <line key={pinX} x1={pinX} y1="165" x2={pinX} y2="173" stroke="#1a1a1a" strokeWidth="1" />
            ))}
            <rect x="1475" y="185" width="50" height="20" fill="#1a1a1a" rx="2" />
          </svg>
        </div>

        {/* PORT STATUS TABLE */}
        <div className="w-full max-w-6xl mx-auto mt-10 px-4 mb-10">
          <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-teal-700 text-white">
                    <th className="px-6 py-4 text-left font-semibold "></th>
                    {[
                      'Copper 1', 'Copper 2', 'Copper 3', 'Copper 4',
                      'Copper 5', 'Copper 6', 'Copper 7', 'Copper 8'
                    ].map((label, i) => (
                      <th key={i} className="px-6 py-4 text-center font-semibold ">
                        Port {i + 1}
                        <div className="text-xs font-normal ">{label}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {/* Link Status Row */}
                  <tr className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-6 py-4 font-medium text-gray-900">Link Status</td>
                    {['eth_link1','eth_link2','eth_link3','eth_link4','eth_link5','eth_link6','eth_link7','eth_link8'].map((key, idx) => {
                      const display = getStatusDisplay(portStatus[key]);
                      return (
                        <td key={idx} className={`px-6 py-4 text-center font-semibold ${display.color}`}>
                          {display.text}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Speed Row */}
                  <tr className="hover:bg-gray-50 transition">
                    <td className="px-6 py-4 font-medium text-gray-900">Speed</td>
                    <td className="px-6 py-4 text-center text-gray-700">{portSpeeds.copper1}</td>
                    <td className="px-6 py-4 text-center text-gray-700">{portSpeeds.copper2}</td>
                    <td className="px-6 py-4 text-center text-gray-700">{portSpeeds.copper3}</td>
                    <td className="px-6 py-4 text-center text-gray-700">{portSpeeds.copper4}</td>
                    <td className="px-6 py-4 text-center text-gray-700">{portSpeeds.copper5}</td>
                    <td className="px-6 py-4 text-center text-gray-700">{portSpeeds.copper6}</td>
                    <td className="px-6 py-4 text-center text-gray-700">{portSpeeds.copper7}</td>
                    <td className="px-6 py-4 text-center text-gray-700">{portSpeeds.copper8}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        {/* <div className="w-full max-w-6xl mx-auto mt-6 px-4 mb-8 flex justify-end gap-4">
          <button
            onClick={handleRefresh}
            className="px-6 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 transition shadow"
          >
            Refresh
          </button>
          <button
            onClick={() => window.close()}
            className="px-6 py-2 rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 transition shadow"
          >
            Close
          </button>
        </div> */}
      </div>
    </div>
  );
};

export default Ethernetstatus_5080;
// import { useEffect, useState, useRef } from 'react';
// import { useSearchParams } from 'react-router-dom';
// import { API_BASE_URL } from '../config';

// const Ethernetstatus_5080 = () => {
//   const [searchParams] = useSearchParams();
//   const nodeId = searchParams.get('node');

//   // ================= STATE =================
//   const [portStatus, setPortStatus] = useState({
//   eth_link1: null,
//   eth_link2: null,
//   eth_link3: null,
//   eth_link4: null,
//    eth_link5: null,
//   eth_link6: null,
//   eth_link7: null,
//   eth_link8: null,

//   eth_speed1: null,
//   eth_speed2: null,
//   eth_speed3: null,
//   eth_speed4: null,
//     eth_speed5: null,
//   eth_speed6: null,
//   eth_speed7: null,
//   eth_speed8: null,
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
//       oidKeys: ['eth_link1', 'eth_link2', 'eth_link3', 'eth_link4', 'eth_link5', 'eth_link6', 'eth_link7', 'eth_link8'],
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
//       oidKeys: ['eth_speed1', 'eth_speed2', 'eth_speed3', 'eth_speed4','eth_speed5', 'eth_speed6', 'eth_speed7', 'eth_speed8'],
//     }),
//   });

//   const speedData = await speedRes.json();

//   return {
//     eth_link1: linkData.results?.eth_link1 === '1' ? 'up' : 'down',
//     eth_link2: linkData.results?.eth_link2 === '1' ? 'up' : 'down',
//     eth_link3: linkData.results?.eth_link3 === '1' ? 'up' : 'down',
//     eth_link4: linkData.results?.eth_link4 === '1' ? 'up' : 'down',

//     eth_link5: linkData.results?.eth_link5 === '1' ? 'up' : 'down',
//     eth_link6: linkData.results?.eth_link6 === '1' ? 'up' : 'down',
//     eth_link7: linkData.results?.eth_link7 === '1' ? 'up' : 'down',
//     eth_link8: linkData.results?.eth_link8 === '1' ? 'up' : 'down',

//     eth_speed1: speedData.results?.eth_speed1 === '1' ? 100 : 0,
//     eth_speed2: speedData.results?.eth_speed2 === '1' ? 100 : 0,
//     eth_speed3: speedData.results?.eth_speed3 === '1' ? 100 : 0,
//     eth_speed4: speedData.results?.eth_speed4 === '1' ? 100 : 0,
//     eth_speed5: speedData.results?.eth_speed5 === '1' ? 100 : 0,
//     eth_speed6: speedData.results?.eth_speed6 === '1' ? 100 : 0,
//     eth_speed7: speedData.results?.eth_speed7 === '1' ? 100 : 0,
//     eth_speed8: speedData.results?.eth_speed8 === '1' ? 100 : 0,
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

//           eth_link5: null,
//           eth_link6: null,
//           eth_link7: null,
//           eth_link8: null,

//           eth_speed1: null,
//           eth_speed2: null,
//           eth_speed3: null,
//           eth_speed4: null,

//           eth_speed5: null,
//           eth_speed6: null,
//           eth_speed7: null,
//           eth_speed8: null,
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
//   copper1: portStatus.eth_speed1 !== null ? `${portStatus.eth_speed1} Mbps` : '—',
//   copper2: portStatus.eth_speed2 !== null ? `${portStatus.eth_speed2} Mbps` : '—',
//   copper3:  portStatus.eth_speed3 !== null ? `${portStatus.eth_speed3} Mbps` : '—',
//   copper4:  portStatus.eth_speed4 !== null ? `${portStatus.eth_speed4} Mbps` : '—',

//   copper5: portStatus.eth_speed1 !== null ? `${portStatus.eth_speed5} Mbps` : '—',
//   copper6: portStatus.eth_speed2 !== null ? `${portStatus.eth_speed6} Mbps` : '—',
//   copper7:  portStatus.eth_speed3 !== null ? `${portStatus.eth_speed7} Mbps` : '—',
//   copper8:  portStatus.eth_speed4 !== null ? `${portStatus.eth_speed8} Mbps` : '—',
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
//    <div className="min-h-screen text-white flex flex-col items-center ">
//       {/* ==================== BACK PANEL SVG ==================== */}
//       <div className="w-full max-w-6xl mx-auto mt-8 px-4">
//         <div className="bg-gray-800 rounded-xl p- border border-gray-700 shadow-2xl">
//           <svg viewBox="0 0 1600 380" className="w-full h-auto">
//             <defs>
//               <linearGradient id="panelGradient" x1="0%" y1="0%" x2="0%" y2="100%">
//                 <stop offset="0%" stopColor="#e8e8e8" />
//                 <stop offset="100%" stopColor="#c8c8c8" />
//               </linearGradient>
//               <filter id="shadow">
//                 <feDropShadow dx="2" dy="2" stdDeviation="3" floodOpacity="0.3"/>
//               </filter>
//             </defs>

//             {/* Panel base */}
//             <rect x="20" y="20" width="1560" height="340" fill="url(#panelGradient)" stroke="#999" strokeWidth="2" rx="10" />

//             <text x="800" y="60" fontSize="24" fontWeight="600" fontFamily="Arial" textAnchor="middle" fill="#2a2a2a">
//               Designed &amp; Manufactured with Pride in INDIA
//             </text>

//             {/* Power Section */}
//                   <text x="140" y="95" fontSize="26" fontWeight="bold" textAnchor="middle" fill="#1a1a1a">110V DC</text>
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

//             {/* 8 Copper Ports - Evenly Spaced */}
//             {[
//               { label: 'COPPER 1', x: 520, key: 'eth_link1' },
//               { label: 'COPPER 2', x: 640, key: 'eth_link2' },
//               { label: 'COPPER 3', x: 760, key: 'eth_link3' },
//               { label: 'COPPER 4', x: 880, key: 'eth_link4' },
//               { label: 'COPPER 5', x: 1000, key: 'eth_link5' },
//               { label: 'COPPER 6', x: 1120, key: 'eth_link6' },
//               { label: 'COPPER 7', x: 1240, key: 'eth_link7' },
//               { label: 'COPPER 8', x: 1360, key: 'eth_link8' },
//             ].map((port) => {
//               const colors = getCopperColors(portStatus[port.key]);
//               return (
//                 <g key={port.label}>
//                   <text x={port.x} y="100" fontSize="18" fontWeight="bold" textAnchor="middle" fill="#2a2a2a">
//                     {port.label}
//                   </text>
//                   <circle cx={port.x} cy="190" r="48" fill={colors.outer} stroke={colors.stroke} strokeWidth="3" />
//                   <circle cx={port.x} cy="190" r="45" fill={colors.inner} />
//                 </g>
//               );
//             })}

//             {/* Console Port */}
//             <text x="1500" y="110" fontSize="18" fontWeight="bold" textAnchor="middle" fill="#2a2a2a">CONSOLE</text>
//             <text x="1500" y="130" fontSize="14" fill="#4a4a4a" textAnchor="middle">115200/8.N.1</text>
//             <rect x="1455" y="150" width="90" height="70" fill="#8a8a8a" stroke="#4a4a4a" strokeWidth="2" rx="4" />
//             <rect x="1462" y="157" width="76" height="56" fill="#2a2a2a" rx="2" />
//             <rect x="1470" y="165" width="60" height="8" fill="#d4af37" />
//             {/* Pins */}
//             {[1475, 1482, 1489, 1496, 1503, 1510, 1517, 1524].map(pinX => (
//               <line key={pinX} x1={pinX} y1="165" x2={pinX} y2="173" stroke="#1a1a1a" strokeWidth="1" />
//             ))}
//             <rect x="1475" y="185" width="50" height="20" fill="#1a1a1a" rx="2" />
//           </svg>
//         </div>
//       </div>

//       {/* ==================== PORT STATUS TABLE (8 Ports) ==================== */}
//       <div className="w-full max-w-6xl mx-auto mt-10 px-4 mb-10">
//         <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
//           <div className="overflow-x-auto">
//             <table className="w-full border-collapse text-sm">
//               <thead>
//                 <tr className="bg-gray-50 border-b border-gray-200">
//                   <th className="px-6 py-4 text-left font-semibold text-gray-700"></th>
//                   {[
//                     'Copper 1', 'Copper 2', 'Copper 3', 'Copper 4',
//                     'Copper 5', 'Copper 6', 'Copper 7', 'Copper 8'
//                   ].map((label, i) => (
//                     <th key={i} className="px-6 py-4 text-center font-semibold text-gray-700">
//                       Port {i + 1}
//                       <div className="text-xs font-normal text-gray-500">{label}</div>
//                     </th>
//                   ))}
//                 </tr>
//               </thead>
//               <tbody>
//                 {/* Link Status Row */}
//                 <tr className="border-b border-gray-100 hover:bg-gray-50">
//                   <td className="px-6 py-4 font-medium text-gray-900">Link Status</td>
//                   {//['copper1','copper2','copper3','copper4','copper5','copper6','copper7','copper8'].                  
//                   ['eth_link1','eth_link2','eth_link3','eth_link4','eth_link5','eth_link6','eth_link7','eth_link8'].map((key, idx) => {
//                     const display = getStatusDisplay(portStatus[key]);
//                     return (
//                       <td key={idx} className={`px-6 py-4 text-center font-semibold ${display.color}`}>
//                         {display.text}
//                       </td>
//                     );
//                   })}
//                 </tr>
//                 {/* Speed Row */}
//                  <tr className="hover:bg-gray-50 transition">
//             <td className="px-6 py-4 font-medium text-gray-900">
//               Speed
//             </td>
//             <td className="px-6 py-4 text-center text-gray-700">
//               {portSpeeds.copper1}
//             </td>
//             <td className="px-6 py-4 text-center text-gray-700">
//               {portSpeeds.copper2}
//             </td>
//             <td className="px-6 py-4 text-center text-gray-700">
//               {portSpeeds.copper3}
//             </td>
//             <td className="px-6 py-4 text-center text-gray-700">
//               {portSpeeds.copper4}
//             </td>

//                <td className="px-6 py-4 text-center text-gray-700">
//               {portSpeeds.copper5}
//             </td>
//             <td className="px-6 py-4 text-center text-gray-700">
//               {portSpeeds.copper6}
//             </td>
//             <td className="px-6 py-4 text-center text-gray-700">
//               {portSpeeds.copper7}
//             </td>
//             <td className="px-6 py-4 text-center text-gray-700">
//               {portSpeeds.copper8}
//             </td>
//           </tr>
//                 {/* <tr className="hover:bg-gray-50">
//                   <td className="px-6 py-4 font-medium text-gray-900">Speed</td>
//                   {['copper1','copper2','copper3','copper4','copper5','copper6','copper7','copper8'].map((key) => (
//                     <td key={key} className="px-6 py-4 text-center text-gray-700">
//                       {portSpeeds[key]}
//                     </td>
//                   ))}
//                 </tr> */}
//               </tbody>
//             </table>
//           </div>
//         </div>
//       </div>

//       {/* ==================== ACTION BUTTONS ==================== */}
//       <div className="w-full max-w-6xl mx-auto mt-6 px-4 mb-8 flex justify-end gap-4">
//         <button
//           onClick={handleRefresh}
//           className="px-6 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 transition shadow"
//         >
//           Refresh
//         </button>
//         <button
//           onClick={handleClose}
//           className="px-6 py-2 rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 transition shadow"
//         >
//           Close
//         </button>
//       </div>
//     </div>
//   );
// };


// export default Ethernetstatus_5080;