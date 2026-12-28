import React, { useEffect, useState, useRef } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { motion } from "framer-motion";
import { useSearchParams } from 'react-router-dom';
import { API_BASE_URL } from '../config';

const Ethernetstatus = () => {
  const [searchParams] = useSearchParams();
  const nodeId = searchParams.get('node');

  // ================= STATE =================
  const [portStatus, setPortStatus] = useState({
    eth_link1: null, eth_link2: null, eth_link3: null, eth_link4: null,
    eth_speed1: null, eth_speed2: null, eth_speed3: null, eth_speed4: null,
    eth_Operational_state1: null, eth_Operational_state2: null,
    eth_Operational_state3: null, eth_Operational_state4: null,
    eth_rstp_state1: null, eth_rstp_state2: null,
    eth_rstp_state3: null, eth_rstp_state4: null,
  });

  const [nodeData, setNodeData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isAutoRefreshEnabled, setIsAutoRefreshEnabled] = useState(true);
  const [notification, setNotification] = useState(null);

  const isFetching = useRef(false);

  // ================= HELPERS =================
  const ipv4Regex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

  const fetchNodeDetails = async (nodeId) => {
    const res = await fetch(`${API_BASE_URL}/api/hierarchical-data/${nodeId}`, {
      credentials: 'include'
    });
    if (!res.ok) throw new Error('Failed to fetch node details');
    return res.json();
  };

  const pollSnmpData = async (ip, community, deviceType) => {
    if (!ip || !ipv4Regex.test(ip)) throw new Error('Invalid IP address');
    if (!community) throw new Error('Missing community');

    const linkRes = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ip, community, deviceType,
        category: 'eth_link',
        oidKeys: ['eth_link1', 'eth_link2', 'eth_link3', 'eth_link4'],
      }),
    });
    const linkData = await linkRes.json();

    const speedRes = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ip, community, deviceType,
        category: 'eth_speed',
        oidKeys: ['eth_speed1', 'eth_speed2', 'eth_speed3', 'eth_speed4'],
      }),
    });
    const speedData = await speedRes.json();

    const operationalRes = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ip, community, deviceType,
        category: 'eth_operational',
        oidKeys: ['eth_operational1', 'eth_operational2', 'eth_operational3', 'eth_operational4'],
      }),
    });
    const operationalData = await operationalRes.json();

    const rstpRes = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ip, community, deviceType,
        category: 'rstp_port_info',
        oidKeys: ['state_port1', 'state_port2', 'state_port3', 'state_port4'],
      }),
    });
    const rstpData = await rstpRes.json();

    return {
      eth_link1: linkData.results?.eth_link1 === '1' ? 'up' : 'down',
      eth_link2: linkData.results?.eth_link2 === '1' ? 'up' : 'down',
      eth_link3: linkData.results?.eth_link3 === '1' ? 'up' : 'down',
      eth_link4: linkData.results?.eth_link4 === '1' ? 'up' : 'down',

      eth_speed1: speedData.results?.eth_speed1 === '1' ? 100 : 0,
      eth_speed2: speedData.results?.eth_speed2 === '1' ? 100 : 0,
      eth_speed3: speedData.results?.eth_speed3 === '1' ? 100 : 0,
      eth_speed4: speedData.results?.eth_speed4 === '1' ? 100 : 0,

      eth_Operational_state1: operationalData.results?.eth_operational1 === '1' ? 'up' : 'down',
      eth_Operational_state2: operationalData.results?.eth_operational2 === '1' ? 'up' : 'down',
      eth_Operational_state3: operationalData.results?.eth_operational3 === '1' ? 'up' : 'down',
      eth_Operational_state4: operationalData.results?.eth_operational4 === '1' ? 'up' : 'down',

      eth_rstp_state1: rstpData.results?.state_port1 === '1' ? 'Forwarding' : 'Discarding',
      eth_rstp_state2: rstpData.results?.state_port2 === '1' ? 'Forwarding' : 'Discarding',
      eth_rstp_state3: rstpData.results?.state_port3 === '1' ? 'Forwarding' : 'Discarding',
      eth_rstp_state4: rstpData.results?.state_port4 === '1' ? 'Forwarding' : 'Discarding',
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
  const handleRefresh = () => {
    if (isAutoRefreshEnabled) return;
    loadData();
  };

  // ================= UI HELPERS =================
  const getStatusDisplay = (status) => {
    if (status === 'up') return { text: 'Up', color: 'text-green-400' };
    if (status === 'down') return { text: 'Down', color: 'text-red-500' };
    return { text: '—', color: 'text-gray-500' };
  };

  const getOpticalFill = (status) => {
    if (status === 'up') return '#00FF00';
    if (status === 'down') return '#FF0000';
    return 'url(#silverGradient)';
  };

  const getOpticalStroke = (status) => {
    if (status === 'up') return '#16a34a';
    if (status === 'down') return '#dc2626';
    return '#555';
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

  // ================= SVG LED COMPONENT =================
  const SVGLED = ({ isOn, size = 12, color = 'green' }) => {
    const fillColor = isOn
      ? color === 'red' ? '#ff0000' : color === 'yellow' ? '#ffd700' : '#00ff00'
      : '#333333';

    const glowColor = isOn
      ? color === 'red' ? '#ff4444' : color === 'yellow' ? '#ffff66' : '#44ff44'
      : 'none';

    return (
      <svg width={size * 2} height={size * 2} viewBox="0 0 24 24"
        style={{ filter: isOn ? `drop-shadow(0 0 6px ${glowColor})` : 'none' }}>
        <circle cx="12" cy="12" r="10" fill={fillColor} stroke="#444" strokeWidth="2" />
        {isOn && <circle cx="12" cy="12" r="5" fill="rgba(255,255,255,0.6)" />}
      </svg>
    );
  };

  // ================= LED STATUS PANEL =================
  const LedStatus5022 = () => (
    <svg viewBox="0 0 1600 340" className="w-full h-auto">
      <defs>
        <clipPath id="ledClip">
          <rect x="0" y="0" width="1600" height="340" rx="12" ry="12" />
        </clipPath>
      </defs>
      <g clipPath="url(#ledClip)">
        <rect x="0" y="0" width="1600" height="340" fill="#d4d4d4" rx="10" ry="10" />

        {/* Main section boxes */}
        <rect x="214.5" y="125" width="604.5" height="170" fill="none" stroke="black" strokeWidth="3" />
        <rect x="520" y="125" width="299" height="170" fill="none" stroke="black" strokeWidth="3" />

        {/* SPEED label */}
        <text x="370" y="153" fontSize="26" fontWeight="bold" fontFamily="Arial" textAnchor="middle">SPEED</text>

        {/* SPEED top row - Yellow LEDs */}
        <g transform="translate(250, 155)"><SVGLED isOn={true} size={15} color="yellow" /></g>
        <g transform="translate(320.5, 155)"><SVGLED isOn={true} size={15} color="yellow" /></g>
        <g transform="translate(390, 155)"><SVGLED isOn={true} size={15} color="yellow" /></g>
        <g transform="translate(457.5, 155)"><SVGLED isOn={true} size={15} color="yellow" /></g>

        {/* SPEED bottom row */}
        <g transform="translate(250, 205)"><SVGLED isOn={true} size={15} color="green" /></g>
        <text x="263" y="255" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">OPT1</text>

        <g transform="translate(320.5, 205)"><SVGLED isOn={true} size={15} color="green" /></g>
        <text x="336.5" y="255" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">OPT2</text>

        <g transform="translate(390, 205)"><SVGLED isOn={true} size={15} color="green" /></g>
        <text x="410" y="255" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">COP1</text>

        <g transform="translate(457.5, 205)"><SVGLED isOn={true} size={15} color="green" /></g>
        <text x="475.5" y="255" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">COP2</text>

        <text x="373" y="277" fontSize="18" fontWeight="bold" fontFamily="Arial" textAnchor="middle">LINK STATE</text>

        {/* RB1–RB4 labels */}
        <text x="572" y="153" fontSize="21" fontWeight="bold" fontFamily="Arial" textAnchor="middle">RB1</text>
        <text x="637" y="153" fontSize="21" fontWeight="bold" fontFamily="Arial" textAnchor="middle">RB2</text>
        <text x="702" y="153" fontSize="21" fontWeight="bold" fontFamily="Arial" textAnchor="middle">RB3</text>
        <text x="767" y="153" fontSize="21" fontWeight="bold" fontFamily="Arial" textAnchor="middle">RB4</text>

        {/* BLOCK top row - Red LEDs */}
        <g transform="translate(562, 155)"><SVGLED isOn={true} size={15} color="red" /></g>
        <g transform="translate(627, 155)"><SVGLED isOn={true} size={15} color="red" /></g>
        <g transform="translate(692, 155)"><SVGLED isOn={true} size={15} color="red" /></g>
        <g transform="translate(757, 155)"><SVGLED isOn={true} size={15} color="red" /></g>

        {/* BLOCK bottom row */}
        <g transform="translate(562, 205)"><SVGLED isOn={true} size={15} color="yellow" /></g>
        <text x="575" y="255" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">OPT1</text>

        <g transform="translate(627, 205)"><SVGLED isOn={true} size={15} color="yellow" /></g>
        <text x="640" y="255" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">OPT2</text>

        <g transform="translate(692, 205)"><SVGLED isOn={true} size={15} color="yellow" /></g>
        <text x="710" y="255" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">COP1</text>

        <g transform="translate(757, 205)"><SVGLED isOn={true} size={15} color="yellow" /></g>
        <text x="775" y="255" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">COP2</text>

        <text x="669.5" y="277" fontSize="18" fontWeight="bold" fontFamily="Arial" textAnchor="middle">BLOCK STATE</text>

        {/* PWR */}
        <g transform="translate(123.5, 223)"><SVGLED isOn={true} size={16} color="green" /></g>
        <text x="135.5" y="275" fontSize="21" fontWeight="bold" fontFamily="Arial" textAnchor="middle">PWR</text>

        {/* RST */}
        <circle cx="1177" cy="223" r="23" fill="#3a3a3a" stroke="#1a1a1a" strokeWidth="4" />
        <circle cx="1177" cy="223" r="15" fill="#2a2a2a" />
        <text x="1177" y="275" fontSize="21" fontWeight="bold" fontFamily="Arial" textAnchor="middle" fill="black">RST</text>
      </g>
    </svg>
  );

  return (
    <div className="bg-gray-50 text-gray-800 min-h-screen pb-12">
      <div className="w-full max-w-6xl mx-auto px-6 pt-6">

        {/* ==================== MODERN HEADER ==================== */}
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-semibold">Ethernet Port Status</h2>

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

        {/* LED STATUS PANEL */}
        <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden shadow-md mb-10" style={{ padding: '10px' }}>
          <LedStatus5022 />
        </div>

        {/* MAIN DEVICE PANEL */}
        <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden mb-10">
          <svg viewBox="0 0 1400 340" className="w-full h-auto">
            {/* Your full SVG device panel code goes here */}
            <defs>
              <linearGradient id="panelGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#e8e8e8" />
                <stop offset="100%" stopColor="#c8c8c8" />
              </linearGradient>
              <linearGradient id="silverGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f8f9fa" />
                <stop offset="100%" stopColor="#868e96" />
              </linearGradient>
            </defs>

            <rect x="20" y="20" width="1360" height="300" fill="url(#panelGradient)" stroke="#999" strokeWidth="2" rx="8" />
            {/* ... Rest of your SVG content (Power section, Optical Ports, Copper Ports, Console, etc.) ... */}
            {/* Paste the rest of your original SVG here if needed */}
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

             {/* Dynamic Optical Ports */}
             {[0, 1].map((port) => {
               const baseX = 520 + port * 170;
               const status = port === 0 ? portStatus.eth_link1 : portStatus.eth_link2;
               return (
                 <g key={`sfp-${port}`} filter="url(#sfpShadow)">
                   <rect x={baseX - 50} y="120" width="120" height="100" rx="7"
                     fill={getOpticalFill(status)} stroke={getOpticalStroke(status)} strokeWidth="2.5"/>
                   <text x={baseX} y="98" fontSize="19" fill="#111" textAnchor="middle" fontWeight="bold">
                     OPTICAL {port + 1}
                   </text>
                 </g>
               );
             })}

             {/* Dynamic Copper Ports */}
             {[
               { label: 'COPPER 1', x: 880, statusKey: 'eth_link3' },
               { label: 'COPPER 2', x: 1020, statusKey: 'eth_link4' }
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
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-teal-700 text-white">
                  <th className="px-6 py-4 text-left font-semibold ">Port</th>
                  <th className="px-6 py-4 text-center font-semibold">Link Status</th>
                  <th className="px-6 py-4 text-center font-semibold ">Speed</th>
                  <th className="px-6 py-4 text-center font-semibold ">Operational Status</th>
                  <th className="px-6 py-4 text-center font-semibold ">RSTP State</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { name: "Port 1", sub: "Optical 1", link: portStatus.eth_link1, speed: portSpeeds.optical1, oper: portStatus.eth_Operational_state1, rstp: portStatus.eth_rstp_state1 },
                  { name: "Port 2", sub: "Optical 2", link: portStatus.eth_link2, speed: portSpeeds.optical2, oper: portStatus.eth_Operational_state2, rstp: portStatus.eth_rstp_state2 },
                  { name: "Port 3", sub: "Copper 1", link: portStatus.eth_link3, speed: portSpeeds.copper1, oper: portStatus.eth_Operational_state3, rstp: portStatus.eth_rstp_state3 },
                  { name: "Port 4", sub: "Copper 2", link: portStatus.eth_link4, speed: portSpeeds.copper2, oper: portStatus.eth_Operational_state4, rstp: portStatus.eth_rstp_state4 },
                ].map((port, idx) => {
                  const linkDisplay = getStatusDisplay(port.link);
                  const operDisplay = getStatusDisplay(port.oper);

                  return (
                    <tr key={idx} className="border-b border-gray-100 hover:bg-gray-50 transition">
                      <td className="px-6 py-2 font-medium text-gray-900 w-62">
                        {port.name} - ( {port.sub} )
                        {/* <div className="text-xs text-gray-500 mt-1">{port.sub}</div> */}
                      </td>
                      <td className={`px-2 py-2 text-center font-semibold ${linkDisplay.color}`}>
                        {linkDisplay.text}
                      </td>
                      <td className="px-2 py-2 text-center text-gray-700 font-mono">{port.speed}</td>
                      <td className={`px-2 py-2 text-center font-semibold ${operDisplay.color}`}>
                        {operDisplay.text}
                      </td>
                      <td className="px-2 py-2 text-center text-gray-700 font-mono">{port.rstp}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Ethernetstatus;

// import { useEffect, useState, useRef } from 'react';
// import { useSearchParams } from 'react-router-dom';
// import { API_BASE_URL } from '../config';

// const Ethernetstatus = () => {
//   const [searchParams] = useSearchParams();
//   const nodeId = searchParams.get('node');

//   // ================= STATE =================
//   const [portStatus, setPortStatus] = useState({
//     eth_link1: null,
//     eth_link2: null,
//     eth_link3: null,
//     eth_link4: null,
//     eth_speed1: null,
//     eth_speed2: null,
//     eth_speed3: null,
//     eth_speed4: null,
    
//     eth_Operational_state1: null,
//     eth_Operational_state2: null,
//     eth_Operational_state3: null,
//     eth_Operational_state4: null,
//     eth_rstp_state1: null,
//     eth_rstp_state2: null,
//     eth_rstp_state3: null,
//     eth_rstp_state4: null,
//   });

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
//     if (!ip || !ipv4Regex.test(ip)) {
//       throw new Error('Invalid IP address');
//     }
//     if (!community) {
//       throw new Error('Missing community');
//     }

//     const linkRes = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
//       method: 'POST',
//       credentials: 'include',
//       headers: { 'Content-Type': 'application/json' },
//       body: JSON.stringify({
//         ip,
//         community,
//         deviceType,
//         category: 'eth_link',
//         oidKeys: ['eth_link1', 'eth_link2', 'eth_link3', 'eth_link4'],
//       }),
//     });
//     const linkData = await linkRes.json();

//     console.log("linkData......");

//     console.log(linkData);

//     const speedRes = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
//       method: 'POST',
//       credentials: 'include',
//       headers: { 'Content-Type': 'application/json' },
//       body: JSON.stringify({
//         ip,
//         community,
//         deviceType,
//         category: 'eth_speed',
//         oidKeys: ['eth_speed1', 'eth_speed2', 'eth_speed3', 'eth_speed4'],
//       }),
//     });
//     const speedData = await speedRes.json();

//     console.log("speedData......");
//     console.log(speedData);

//      const operationalRes = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
//       method: 'POST',
//       credentials: 'include',
//       headers: { 'Content-Type': 'application/json' },
//       body: JSON.stringify({
//         ip,
//         community,
//         deviceType,
      
//         category: 'eth_operational',
//         oidKeys: ['eth_operational1', 'eth_operational2', 'eth_operational3', 'eth_operational4'],
//       }),
//     });
//     const operationalData = await operationalRes.json();

//     console.log("operationalData......");
//     console.log(operationalData);

//  const rstpRes = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
//       method: 'POST',
//       credentials: 'include',
//       headers: { 'Content-Type': 'application/json' },
//       body: JSON.stringify({
//         ip,
//         community,
//         deviceType,
//         category: 'rstp_port_info',
//         oidKeys: ['state_port1', 'state_port2', 'state_port3', 'state_port4'],
//       }),
//     });
//     const rstpData = await rstpRes.json();

//     console.log("rstpData......");
//     console.log(rstpData);

//     return {
//       eth_link1: linkData.results?.eth_link1 === '1' ? 'up' : 'down',
//       eth_link2: linkData.results?.eth_link2 === '1' ? 'up' : 'down',
//       eth_link3: linkData.results?.eth_link3 === '1' ? 'up' : 'down',
//       eth_link4: linkData.results?.eth_link4 === '1' ? 'up' : 'down',

//       eth_speed1: speedData.results?.eth_speed1 === '1' ? 100 : 0,
//       eth_speed2: speedData.results?.eth_speed2 === '1' ? 100 : 0,
//       eth_speed3: speedData.results?.eth_speed3 === '1' ? 100 : 0,
//       eth_speed4: speedData.results?.eth_speed4 === '1' ? 100 : 0,

//     eth_Operational_state1: operationalData.results?.eth_operational1 === '1' ? 'up' : 'down',
//     eth_Operational_state2: operationalData.results?.eth_operational2 === '1' ? 'up' : 'down',
//     eth_Operational_state3: operationalData.results?.eth_operational3 === '1' ? 'up' : 'down',
//     eth_Operational_state4: operationalData.results?.eth_operational4 === '1' ? 'up' : 'down',
//     eth_rstp_state1: rstpData.results?.state_port1 === '1' ? 'Forwarding' : 'Discarding',
//     eth_rstp_state2: rstpData.results?.state_port2 === '1' ? 'Forwarding' : 'Discarding',
//     eth_rstp_state3: rstpData.results?.state_port3 === '1' ? 'Forwarding' : 'Discarding',
//     eth_rstp_state4: rstpData.results?.state_port4 === '1' ? 'Forwarding' : 'Discarding',



//     };
//   };

//   // ================= EFFECT =================
//   useEffect(() => {
//     if (!nodeId || isFetching.current) return;
//     isFetching.current = true;

//     const fetchPortStatus = async () => {
//       try {
//         const node = await fetchNodeDetails(nodeId);
//         const status = await pollSnmpData(
//           node.ip_address,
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

//           eth_Operational_state1: null,
//           eth_Operational_state2: null,
//           eth_Operational_state3: null,
//           eth_Operational_state4: null,
//           eth_rstp_state1: null,
//           eth_rstp_state2: null,
//           eth_rstp_state3: null,
//           eth_rstp_state4: null,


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
//     optical1: portStatus.eth_speed1 !== null ? `${portStatus.eth_speed1} Mbps` : '—',
//     optical2: portStatus.eth_speed2 !== null ? `${portStatus.eth_speed2} Mbps` : '—',
//     copper1: portStatus.eth_speed3 !== null ? `${portStatus.eth_speed3} Mbps` : '—',
//     copper2: portStatus.eth_speed4 !== null ? `${portStatus.eth_speed4} Mbps` : '—',
//   };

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

//   // ────────────────────────────────────────────────
//   //    Inline SVGLED + LedStatus5022 components
//   // ────────────────────────────────────────────────

//   const SVGLED = ({
//     isOn,
//     size = 12,
//     onClick,
//     color = 'green',
//     opacity = 1,
//     blinking = false,
//   }) => {
//     const fillColor = isOn
//       ? color === 'red'
//         ? '#ff0000'
//         : color === 'yellow'
//         ? '#ffd700'
//         : '#00ff00'
//       : '#333333';

//     const glowColor = isOn
//       ? color === 'red'
//         ? '#ff4444'
//         : color === 'yellow'
//         ? '#ffff66'
//         : '#44ff44'
//       : 'none';

//     return (
//       <svg
//         width={size * 2}
//         height={size * 2}
//         viewBox="0 0 24 24"
//         style={{
//           filter: isOn ? `drop-shadow(0 0 6px ${glowColor})` : 'none',
//           cursor: onClick ? 'pointer' : 'default',
//           opacity,
//           animation: isOn && blinking ? 'blink 0.8s infinite alternate' : 'none',
//         }}
//       >
//         <circle cx="12" cy="12" r="10" fill={fillColor} stroke="#444" strokeWidth="2" onClick={onClick} />
//         {isOn && <circle cx="12" cy="12" r="5" fill="rgba(255, 255, 255, 0.6)" />}
//         <style jsx>{`
//           @keyframes blink {
//             from { opacity: 0.6; }
//             to { opacity: 1; }
//           }
//         `}</style>
//       </svg>
//     );
//   };

//   const LedStatus5022 = () => {
//     return (
//       <svg viewBox="0 0 1600 340" className="w-full h-auto       ">
//            {/* Clip to rounded corners – matches parent rounded-xl */}
//       <defs>
//         <clipPath id="ledClip">
//           <rect x="0" y="0" width="1600" height="340" rx="12" ry="12" />  {/* rx/ry matches rounded-xl */}
//         </clipPath>
//       </defs>

//         {/* Background */}
//          <g clipPath="url(#ledClip)">
//         <rect x="0" y="0" width="1600" height="340" fill="#d4d4d4"  rx="10" 
//   ry="10" />

//         {/* Black borders */}
//         {/* <rect x="0" y="0"   width="1600" height="15" fill="#1a1a1a" />
//         <rect x="0" y="325" width="1600" height="15" fill="#1a1a1a" />
//         <rect x="0" y="0"   width="15"   height="340" fill="#1a1a1a" />
//         <rect x="1585" y="0" width="15"  height="340" fill="#1a1a1a" /> */}

//         {/* Main section boxes */}
//         <rect x="214.5" y="125" width="604.5" height="170" fill="none" stroke="black" strokeWidth="3" />
//         <rect x="520"   y="125" width="299"   height="170" fill="none" stroke="black" strokeWidth="3" />

//         {/* SPEED label */}
//         <text x="370" y="153" fontSize="26" fontWeight="bold" fontFamily="Arial" textAnchor="middle">
//           SPEED
//         </text>

//         {/* SPEED top row - Yellow LEDs */}
//         <g transform="translate(250, 155)"><SVGLED isOn={true} size={15} color="yellow" /></g>
//         <g transform="translate(320.5, 155)"><SVGLED isOn={true} size={15} color="yellow" /></g>
//         <g transform="translate(390, 155)"><SVGLED isOn={true} size={15} color="yellow" /></g>
//         <g transform="translate(457.5, 155)"><SVGLED isOn={true} size={15} color="yellow" /></g>

//         {/* SPEED bottom row - Green LEDs + labels */}
//         <g transform="translate(250, 205)"><SVGLED isOn={true} size={15} color="green" /></g>
//         <text x="263" y="255" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">OPT1</text>

//         <g transform="translate(320.5, 205)"><SVGLED isOn={true} size={15} color="green" /></g>
//         <text x="336.5" y="255" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">OPT2</text>

//         <g transform="translate(390, 205)"><SVGLED isOn={true} size={15} color="green" /></g>
//         <text x="410" y="255" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">COP1</text>

//         <g transform="translate(457.5, 205)"><SVGLED isOn={true} size={15} color="green" /></g>
//         <text x="475.5" y="255" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">COP2</text>

//         <text x="373" y="277" fontSize="18" fontWeight="bold" fontFamily="Arial" textAnchor="middle">
//           LINK STATE
//         </text>

//         {/* RB1–RB4 labels */}
//         <text x="572" y="153" fontSize="21" fontWeight="bold" fontFamily="Arial" textAnchor="middle">RB1</text>
//         <text x="637" y="153" fontSize="21" fontWeight="bold" fontFamily="Arial" textAnchor="middle">RB2</text>
//         <text x="702" y="153" fontSize="21" fontWeight="bold" fontFamily="Arial" textAnchor="middle">RB3</text>
//         <text x="767" y="153" fontSize="21" fontWeight="bold" fontFamily="Arial" textAnchor="middle">RB4</text>

//         {/* BLOCK top row - Red LEDs */}
//         <g transform="translate(562, 155)"><SVGLED isOn={true} size={15} color="red" /></g>
//         <g transform="translate(627, 155)"><SVGLED isOn={true} size={15} color="red" /></g>
//         <g transform="translate(692, 155)"><SVGLED isOn={true} size={15} color="red" /></g>
//         <g transform="translate(757, 155)"><SVGLED isOn={true} size={15} color="red" /></g>

//         {/* BLOCK bottom row - Yellow LEDs + labels */}
//         <g transform="translate(562, 205)"><SVGLED isOn={true} size={15} color="yellow" /></g>
//         <text x="575" y="255" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">OPT1</text>

//         <g transform="translate(627, 205)"><SVGLED isOn={true} size={15} color="yellow" /></g>
//         <text x="640" y="255" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">OPT2</text>

//         <g transform="translate(692, 205)"><SVGLED isOn={true} size={15} color="yellow" /></g>
//         <text x="710" y="255" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">COP1</text>

//         <g transform="translate(757, 205)"><SVGLED isOn={true} size={15} color="yellow" /></g>
//         <text x="775" y="255" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">COP2</text>

//         <text x="669.5" y="277" fontSize="18" fontWeight="bold" fontFamily="Arial" textAnchor="middle">
//           BLOCK STATE
//         </text>

//         {/* PWR */}
//         <g transform="translate(123.5, 223)"><SVGLED isOn={true} size={16} color="green" /></g>
//         <text x="135.5" y="275" fontSize="21" fontWeight="bold" fontFamily="Arial" textAnchor="middle">PWR</text>

//         {/* RST */}
//         <circle cx="1177" cy="223" r="23" fill="#3a3a3a" stroke="#1a1a1a" strokeWidth="4" />
//         <circle cx="1177" cy="223" r="15" fill="#2a2a2a" />
//         <text x="1177" y="275" fontSize="21" fontWeight="bold" fontFamily="Arial" textAnchor="middle" fill="black">
//           RST
//         </text>
//         </g>
//       </svg>
//     );
//   };

//   return (
//     <div className=" bg-gray-50 text-white flex flex-col items-center pb-12">
//       <div className="w-full max-w-4xl mx-auto mt-8 px-4 flex flex-col gap-10">

//         {/* LED STATUS PANEL – now with matching dark container style */}
//        {/* LED STATUS PANEL – fixed version */}
// {/* LED STATUS PANEL – now truly matching */}
// <div 
//   className="
//     bg-gray-800 
//     rounded-xl 
//     border border-gray-700 
//     overflow-hidden
//     shadow-md             
//   "
//   style={{ padding: '10px',  }}   // ← THIS IS THE KEY: inner padding
// >
  
//   <LedStatus5022 />
// </div>

//         {/* MAIN DEVICE PANEL */}
//         <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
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
//             {[0, 1].map((port) => {
//               const baseX = 520 + port * 170;
//               const status = port === 0 ? portStatus.eth_link1 : portStatus.eth_link2;
//               return (
//                 <g key={`sfp-${port}`} filter="url(#sfpShadow)">
//                   <rect x={baseX - 50} y="120" width="120" height="100" rx="7"
//                     fill={getOpticalFill(status)} stroke={getOpticalStroke(status)} strokeWidth="2.5"/>
//                   <text x={baseX} y="98" fontSize="19" fill="#111" textAnchor="middle" fontWeight="bold">
//                     OPTICAL {port + 1}
//                   </text>
//                 </g>
//               );
//             })}

//             {/* Dynamic Copper Ports */}
//             {[
//               { label: 'COPPER 1', x: 880, statusKey: 'eth_link3' },
//               { label: 'COPPER 2', x: 1020, statusKey: 'eth_link4' }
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

//       {/* ==================== PORT STATUS TABLE ==================== */}
//       <div className="w-full max-w-4xl mx-auto mt-10 px-4 mb-10">
//         <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
//           <div className="overflow-x-auto">
//             <table className="w-full border-collapse text-sm">
//               <thead>
//                 <tr className="bg-gray-50 border-b border-gray-200">
//                   <th className="px-6 py-4 text-left font-semibold text-gray-700 min-w-[180px]">
//                     Port
//                   </th>
//                   <th className="px-6 py-4 text-center font-semibold text-gray-700 min-w-[110px]">
//                     Link Status
//                   </th>
//                   <th className="px-6 py-4 text-center font-semibold text-gray-700 min-w-[110px]">
//                     Speed
//                   </th>
//                   <th className="px-6 py-4 text-center font-semibold text-gray-700 min-w-[120px]">
//                     Operational Status
//                   </th>
//                   <th className="px-6 py-4 text-center font-semibold text-gray-700 min-w-[120px]">
//                     RSTP State
//                   </th>
//                 </tr>
//               </thead>

//               <tbody>
//                 {[
//                   { name: "Port 1", sub: "Optical 1", link: portStatus.eth_link1, speed: portSpeeds.optical1, oper: portStatus.eth_Operational_state1, rstp: portStatus.eth_rstp_state1 },
//                   { name: "Port 2", sub: "Optical 2", link: portStatus.eth_link2, speed: portSpeeds.optical2, oper: portStatus.eth_Operational_state2, rstp: portStatus.eth_rstp_state2 },
//                   { name: "Port 3", sub: "Copper 1", link: portStatus.eth_link3, speed: portSpeeds.copper1, oper: portStatus.eth_Operational_state3, rstp: portStatus.eth_rstp_state3 },
//                   { name: "Port 4", sub: "Copper 2", link: portStatus.eth_link4, speed: portSpeeds.copper2, oper: portStatus.eth_Operational_state4, rstp: portStatus.eth_rstp_state4 },
//                 ].map((port, idx) => {

//  //console.log(port.link);
//  //console.log(port.speed);
// // console.log(port.oper);
// // console.log(port.rstp);

//                   const linkDisplay = getStatusDisplay(port.link);
//                   const operDisplay = getStatusDisplay(port.oper);

//                   return (
//                     <tr key={idx} className="border-b border-gray-100 hover:bg-gray-50 transition">
//                       <td className="px-6 py-4 font-medium text-gray-900">
//                         {port.name}
//                         <div className="text-xs text-gray-500 mt-1">{port.sub}</div>
//                       </td>
//                       <td className={`px-6 py-4 text-center font-semibold ${linkDisplay.color}`}>
//                         {linkDisplay.text}
//                       </td>
//                       <td className="px-6 py-4 text-center text-gray-700 font-mono">
//                         {port.speed}
//                       </td>
//                       <td className={`px-6 py-4 text-center font-semibold ${operDisplay.color}`}>
//                         {operDisplay.text}
//                       </td>
//                        <td className="px-6 py-4 text-center text-gray-700 font-mono">
//                         {port.rstp}
//                       </td>
//                       {/* <td className="px-6 py-4 text-center font-semibold text-gray-800">
//                         {port.rstp === 'up' ? 'Forwarding' : 'Discarding'}
//                       </td> */}
//                     </tr>
//                   );
//                 })}
//               </tbody>
//             </table>
//           </div>
//         </div>
//       </div>

//       {/* ==================== ACTION BUTTONS ==================== */}
//       <div className="w-full max-w-4xl mx-auto mt-6 px-4 mb-8 flex justify-end gap-4">
//         <button
//           onClick={handleRefresh}
//           className="px-6 py-2 rounded-lg bg-green-600 text-white font-medium hover:bg-green-700 transition shadow"
//         >
//           Refresh
//         </button>

//         <button
//           onClick={() => window.close()}
//           className="px-6 py-2 rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 transition shadow"
//         >
//           Close
//         </button>
//       </div>
//     </div>
//   );
// };

// export default Ethernetstatus;